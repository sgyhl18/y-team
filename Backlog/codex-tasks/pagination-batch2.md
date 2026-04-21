# 分页 Batch 2：8 个中风险列表（Codex 独立执行）

> **日期**: 2026-04-16
> **前置**: Batch 1 已完成（commit `430326ee`），PageUtil / Pagination / usePaginatedQuery 已就绪
> **规范**: `docs/plans/2026-04-16-pagination-standard.md` v1.2
> **模式**: 完全复制 Batch 1 的改法，不引入新模式

---

## ⚠️ 关键约束

1. **复用 Batch 1 基础设施**——不要重建 PageUtil / Pagination / usePaginatedQuery
2. **后端用 `PageUtil.ofAdmin(page, size, sortField, direction)`**——管理端接口
3. **家医端用 `PageUtil.of(page, size)` 或 `PageUtil.ofMobile(page, size)`**——移动端接口
4. **page 参数从 1 开始**——PageUtil 内部转 0-based
5. **LTC 列表不加默认时间窗**（长护业务跨周期）
6. **家医端 3 个接口不加默认时间窗**（任务/患者/CareGap 需全量可见）
7. **不改 Batch 1 已改的 5 个接口**

---

## 8 个接口改造清单

### 管理端 LTC（5 个）

#### L1: `/admin/ltc/orders` — 长护派单

**文件**:
- `backend/.../ltc/AdminLtcCenterController.java` — `orders()` 方法
- `backend/.../ltc/AdminLtcCenterService.java` — 对应 Service 方法
- `frontend/admin/pages/LtcOrdersPage.tsx`

**后端改法**（和 Batch 1 一致）:
```java
// Controller: 改前
@GetMapping("/orders")
public ApiResponse<List<LtcDispatchOrderDto>> orders(...) { ... }

// Controller: 改后
@GetMapping("/orders")
public ApiResponse<Page<LtcDispatchOrderDto>> orders(
        @RequestParam(defaultValue = "1") int page,
        @RequestParam(defaultValue = "100") int size,
        Authentication auth) {
    return ApiResponse.ok(ltcCenterService.getOrders(PageUtil.ofAdmin(page, size, "createdAt", Sort.Direction.DESC), auth));
}
```

**Service 改法**: `List<T>` → `Page<T>`，用 Repository 的 `findAll(Pageable)` 或 `findByXxx(xxx, Pageable)`。

**前端改法**: 引入 `usePaginatedQuery` + `<Pagination>` 组件，和 Batch 1 页面一致。

---

#### L2: `/admin/ltc/fulfillment` — 长护履约

同 L1 模式。Controller `fulfillment()` → 加 page/size → Service 改 Page 返回。

#### L3: `/admin/ltc/incidents` — 事件报告

同 L1 模式。Controller `incidents()` → 加 page/size。

#### L4: `/admin/ltc/review` — 质控审核

同 L1 模式。Controller `review()` → 加 page/size。

#### L5: `/admin/ltc/kpi` — 绩效结算

同 L1 模式。Controller `kpi()` → 加 page/size。

---

### 家医端（3 个）

#### D1: `/doctor/residents` — 家医端患者列表

**文件**:
- `backend/.../followup/DoctorController.java` — `getResidents()` 方法
- `backend/.../followup/DoctorService.java`
- `frontend/doctor/pages/P5_ResidentList.tsx`

**后端改法**:
```java
// 改前
@GetMapping("/residents")
public ApiResponse<List<Map<String, Object>>> getResidents(
        @RequestParam(required = false) String keyword, Authentication auth) {
    return ApiResponse.ok(doctorService.getResidents(doctorKey(auth), keyword));
}

// 改后
@GetMapping("/residents")
public ApiResponse<Page<Map<String, Object>>> getResidents(
        @RequestParam(required = false) String keyword,
        @RequestParam(defaultValue = "1") int page,
        @RequestParam(defaultValue = "20") int size,
        Authentication auth) {
    return ApiResponse.ok(doctorService.getResidents(doctorKey(auth), keyword, PageUtil.of(page, size)));
}
```

**注意**: 家医端用 `PageUtil.of()`（默认 size=20，上限 100），不是 `ofAdmin`。

**前端**: 家医端当前可能没有分页组件，需要在 `frontend/doctor/` 下新增或复用 admin 的 Pagination 组件。如果家医端是移动端上拉加载模式，则不用 Pagination 组件，改成"加载更多"按钮。

**⚠️ 判断**: 检查 `P5_ResidentList.tsx` 当前是表格还是卡片列表：
- 如果是**表格**（PC 风格）→ 用 Pagination 组件
- 如果是**卡片列表**（移动风格）→ 用"加载更多"按钮

#### D2: `/doctor/tasks` — 家医端任务列表

**文件**:
- `backend/.../followup/DoctorController.java` — `getTasks()` 方法
- `frontend/doctor/pages/P2_TaskCenter.tsx`

同 D1 模式。`PageUtil.of(page, size)`。

#### D3: `/doctor/caregaps` — 家医端 CareGap

**文件**:
- `backend/.../followup/DoctorController.java` — `getCareGaps()` 方法
- `frontend/doctor/pages/P24_CareGapList.tsx`

同 D1 模式。

---

## 统一验证步骤

### Step 1: 后端编译 + 测试
```bash
mvn compile -pl shared-domain,backend -q
mvn test -pl backend -q
```

### Step 2: 前端构建
```bash
cd frontend && npx vite build --mode shanghai
```

### Step 3: 手测（建议）
- 管理端：打开长护派单/履约/事件/审核/KPI 5 个页面 → 翻页有效
- 家医端：打开患者列表/任务中心/CareGap → 翻页或加载更多有效

---

## 提交规范

```
feat(pagination): batch2 — 8 mid-risk list endpoints paginated

LTC admin (5): orders/fulfillment/incidents/review/kpi
Doctor (3): residents/tasks/caregaps

Uses existing PageUtil.ofAdmin for admin, PageUtil.of for doctor.
No new infrastructure — reuses Batch 1 Pagination component + usePaginatedQuery.

Co-Authored-By: Codex <noreply@openai.com>
```
