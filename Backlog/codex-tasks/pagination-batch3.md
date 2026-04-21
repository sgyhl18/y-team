# 分页 Batch 3：档案"加载更多" + 剩余 LTC（Codex 独立执行）

> **日期**: 2026-04-16
> **前置**: Batch 1 (`430326ee`) + Batch 2 (`9d8ea39a`) 已完成
> **规范**: `docs/plans/2026-04-16-pagination-standard.md` v1.2

---

## ⚠️ 关键约束

1. 复用 Batch 1/2 基础设施（PageUtil / Pagination / usePaginatedQuery）
2. **档案页不做标准分页**——用"加载更多"按钮（cursor-based 逐步加载）
3. 不改 Batch 1/2 已改的 13 个接口
4. 剩余 LTC 列表（assessments / benefits / carePlans）用 `PageUtil.ofAdmin`

---

## Part A：参保人档案页"加载更多"（3 个数据源）

### 背景

参保人端 `ArchiveTab` 当前在 `useArchiveData.ts` 中一次加载全部事件（医疗 + 长护 + 体检 + 转诊 + 健康分析）。数据量小时没问题，但生产上一个参保人可能有 100+ 条记录。

**不做标准分页**——档案页是"故事流"不是表格。改成"首次加载最近 N 条，点按钮加载更早的"。

### A1: 后端 — 医疗记录分页

**文件**: `backend/.../record/RecordService.java` + `backend/.../record/MedicalVisitRecordRepository.java`

**当前**:
```java
public Map<String, Object> getMedicalRecords(String personaKey) {
    List<MedicalVisitRecord> records = medicalRepo.findByPersonaKeyOrderByVisitDateDesc(personaKey);
    // ... 返回全量
}
```

**改后**: 加 `page` / `size` 参数，默认 size=10（移动端）

```java
public Map<String, Object> getMedicalRecords(String personaKey, int page, int size) {
    Pageable pageable = PageUtil.ofMobile(page, size);
    Page<MedicalVisitRecord> records = medicalRepo.findByPersonaKeyOrderByVisitDateDesc(personaKey, pageable);
    // summary 仍用全量 COUNT（不分页）
    return Map.of(
        "summary", Map.of(...),  // 不变
        "records", records.getContent(),
        "totalElements", records.getTotalElements(),
        "totalPages", records.getTotalPages(),
        "currentPage", records.getNumber() + 1,  // 返回 1-based
        "hasMore", !records.isLast()
    );
}
```

**Controller**: `RecordController.java` 的 `medical()` 方法加 `@RequestParam page/size`

**Repository**: 加方法签名
```java
Page<MedicalVisitRecord> findByPersonaKeyOrderByVisitDateDesc(String personaKey, Pageable pageable);
```

### A2: 后端 — 长护记录分页

同 A1 模式。`RecordService.getLtcRecords()` 加 page/size。

**Repository**:
```java
Page<LtcServiceRecord> findByPersonaKeyOrderByServiceDateDesc(String personaKey, Pageable pageable);
```

### A3: 后端 — 体检报告分页

同 A1 模式。`RecordService.getExamReports()` 加 page/size。

**Repository**:
```java
Page<PhysicalExamReport> findByPersonaKeyOrderByExamDateDesc(String personaKey, Pageable pageable);
```

### A4: 前端 — useArchiveData 改成渐进加载

**文件**: `frontend/components/archive/useArchiveData.ts`

**当前**: `Promise.all([getMedicalRecords(persona), ...])` 一次加载全部。

**改后**:
1. 首次加载：每个数据源取第 1 页（size=10）
2. 返回 `hasMore` 标记
3. 暴露 `loadMore()` 函数——调用时加载下一页，合并到已有事件中
4. 章节重新构建（每次 loadMore 后重算）

**关键接口变更**:

```typescript
// api.ts 改动
export const getMedicalRecords = (key: string, page = 1, size = 10): Promise<MedicalRecordsResponse> =>
  request<MedicalRecordsResponse>(`/records/${key}/medical?page=${page}&size=${size}`);

export const getLtcRecords = (key: string, page = 1, size = 10): Promise<LtcRecordsResponse> =>
  request<LtcRecordsResponse>(`/records/${key}/ltc?page=${page}&size=${size}`);

export const getExamReports = (key: string, page = 1, size = 10): Promise<ExamReportData[]> =>
  request<ExamReportData[]>(`/records/${key}/exams?page=${page}&size=${size}`);
```

**注意**: `getPatientReferrals` 和 `getHealthAnalysis` 数据量不大（转诊通常 < 10 条，健康分析是单条），**不需要分页**。

### A5: 前端 — "加载更多"按钮

**文件**: `frontend/components/ArchiveTab.tsx`

在章节列表底部加一个"加载更早记录"按钮：

```tsx
{hasMore && (
  <button
    onClick={loadMore}
    disabled={loadingMore}
    className="w-full py-3 bg-white border border-gray-200 rounded-2xl text-sm font-bold text-gray-500 mt-4"
  >
    {loadingMore ? '加载中...' : '加载更早记录'}
  </button>
)}
```

`useArchiveData` 返回值新增:
```typescript
hasMore: boolean;
loadMore: () => void;
loadingMore: boolean;
```

---

## Part B：剩余 LTC 管理端列表（3 个）

### B1: `/admin/ltc/assessments` — 评估管理

**文件**:
- `backend/.../ltc/AdminLtcCenterController.java` — `assessments()` 方法
- `backend/.../ltc/AdminLtcCenterService.java`
- `frontend/admin/pages/LtcAssessmentPage.tsx`

**改法**: 和 Batch 2 的 LTC 列表完全一致。`PageUtil.ofAdmin(page, size, "createdAt", DESC)`。前端接 Pagination 组件。

### B2: `/admin/ltc/benefits` — 待遇管理

同 B1 模式。

### B3: `/admin/ltc/carePlans` — 护理计划

同 B1 模式。

---

## 统一验证

```bash
# 后端
mvn compile -pl shared-domain,backend -q
mvn test -pl backend -q

# 前端
cd frontend && npx vite build --mode shanghai
```

**手测建议**:
- 参保人端 → 李大爷 → 档案 tab → 滚到底部 → 看到"加载更早记录"按钮 → 点击 → 新事件追加
- 管理端 → 长护评估/待遇/护理计划 3 个页面 → 翻页正常

---

## 提交规范

```
feat(pagination): batch3 — archive load-more + remaining ltc lists

Part A: Patient archive tab progressive loading
- Backend: medical/ltc/exam records endpoints accept page/size params
- Frontend: useArchiveData returns hasMore + loadMore()
- "加载更早记录" button at bottom of archive tab

Part B: Admin LTC remaining lists (3)
- assessments/benefits/carePlans → Page<T> with PageUtil.ofAdmin

Co-Authored-By: Codex <noreply@openai.com>
```

---

## ⚠️ 关于 mock fallback

`useArchiveData.ts` 里有 mock fallback 数据（`MOCK_MEDICAL` / `MOCK_LTC` / `MOCK_EXAM`）。改分页后：
- Mock fallback **仍然保留**（API 失败时兜底）
- Mock 数据不走分页（量小，直接全量展示）
- `hasMore` 在 mock 模式下为 `false`
