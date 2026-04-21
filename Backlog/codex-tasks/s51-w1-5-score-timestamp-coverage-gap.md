# S51-W1-5 · P-07/P-22 算分时间显示 + P-20 年度保障缺口接真实数据

> **决策依据**: `brainstorm-decisions.md` P-07/P-22（双轨制）+ `question-list-v2.md` P-20（B类）
> **规则文档**: `frontend/rules/06-insurance-products.md`，`frontend/rules/15-service-recommendation.md`
> **执行人**: Codex
> **范围**: 后端 2 处 + 前端 2 处

---

## 1. 大白话背景

**P-07/P-22 现状问题**：首页 HGI 分数旁边没有时间戳，用户不知道这个分数是今天算的还是上周的。系统每天凌晨 03:00 自动重算，特定事件（血压录入、理赔结算等）会实时触发重算——但用户完全不知道这个机制，也看不到"分数上次是什么时候更新的"。

**P-07/P-22 修复目标**：后端 `/overview/{key}` 在返回数据中增加 `computedAt` 字段（来自 `hgi_snapshots.computed_at`）。前端在分数区域下方展示 "上次更新: 04/13 03:00"，并加一行小注 "每日 03:00 自动更新，体检/用药/理赔事件实时触发"。

**P-20 现状问题**：首页"年度保障行动"已经调用 `getInsuranceRecs()` 展示产品推荐，但展示的是静态推荐列表，没有明确告诉用户"你有几个保障缺口还没覆盖"。用户看不出紧迫感，也不知道缺口数量是怎么来的。

**P-20 修复目标**：后端 `/health/{key}/insurance-recs` 在返回推荐列表的同时，附带 `uncoveredGapCount: number`（基于用户当前已绑定保单 vs `insurance_products` 产品库的推荐缺口数量）。前端在"年度保障行动"标题旁边显示 "尚未覆盖 X 项" 橙色数字徽章。

---

## 2. 后端改动

### 2.1 `OverviewController` / `OverviewService` — 增加 `computedAt`

```java
// OverviewResponse 新增字段
private String computedAt;  // ISO 8601，来自 hgi_snapshots.computed_at 最新记录

// OverviewService.java 中查询逻辑:
HgiSnapshot latest = hgiSnapshotRepo
    .findTopByPersonaKeyOrderByComputedAtDesc(personaKey)
    .orElse(null);
response.setComputedAt(
    latest != null ? latest.getComputedAt().toString() : null
);
```

**无快照时**：返回 `computedAt: null`，前端不展示时间行。

### 2.2 `InsuranceRecsController` — 增加 `uncoveredGapCount`

当前 `/health/{key}/insurance-recs` 只返回 `List<InsuranceRec>`，改为返回包装对象：

```java
// 新 DTO
// 注意：口径是「责任缺口数」而非「未绑定产品数」
// 同一责任缺口可能对应多款可选产品，不应重复计数
public record InsuranceRecsResponse(
    List<InsuranceRec> recs,
    List<String> uncoveredGaps,   // 未覆盖责任描述列表（= gapDesc 去重），便于前端 tooltip 展示
    int uncoveredGapCount         // = uncoveredGaps.size()，便于前端直接渲染数字
)

// Service 逻辑:
// 按 gapDesc 收集未覆盖责任描述，distinct() 确保同一缺口只计一次
List<String> uncoveredGaps = recs.stream()
    .filter(rec -> !userHasBoundProduct(personaKey, rec.getProductCode()))
    .map(InsuranceRec::getGapDesc)
    .filter(Objects::nonNull)
    .distinct()   // 同一 gapDesc 对应多款产品时只计一次缺口
    .toList();
return new InsuranceRecsResponse(recs, uncoveredGaps, uncoveredGaps.size());
```

**无 user_policies 记录时**：所有推荐条目均视为未覆盖，`uncoveredGaps = recs.stream().map(...gapDesc...).distinct().toList()`。

---

## 3. 前端改动

### 3.1 `frontend/api.ts`

**OverviewData 新增 computedAt**（与 W1-1、W1-3 同步扩展）：
```typescript
export interface OverviewData {
  hScore: number;
  pScore: number;
  total: number;
  label: string;
  tasks: TaskData[];
  populationLayer?: string;       // W1-1
  recentIncidents?: string[];     // W1-3
  computedAt?: string;            // W1-5 新增: ISO 8601 算分时间
}
```

**InsuranceRec 接口改为 InsuranceRecsData（包装对象）**：
```typescript
export interface InsuranceRecsData {
  recs: InsuranceRec[];
  uncoveredGaps: string[];   // 未覆盖责任描述数组（gapDesc 去重），供 tooltip/详情展示
  uncoveredGapCount: number; // = uncoveredGaps.length，直接渲染数字
}

export const getInsuranceRecs = async (key: string): Promise<InsuranceRecsData> => {
  try {
    return await request<InsuranceRecsData>(`/health/${key}/insurance-recs`);
  } catch {
    const recs = MOCK_INS_RECS_BY_PERSONA[key] ?? [];
    // fallback：按 gapDesc 去重计算未覆盖责任，与后端口径保持一致
    const uncoveredGaps = [...new Set(recs.map(r => r.gapDesc).filter(Boolean))] as string[];
    return { recs, uncoveredGaps, uncoveredGapCount: uncoveredGaps.length };
  }
};
```

> ⚠️ 同步更新所有使用 `insRecs` 的地方：`insRecs` → `insRecsData.recs`，新增 `insRecsData.uncoveredGapCount` 和 `insRecsData.uncoveredGaps`。

### 3.2 `frontend/components/OverviewTabV2.tsx`

**改动 1：显示算分时间（P-07/P-22）**

在 HGI 英雄区分数下方（大约 560-570 行，同龄对比面板上方），新增：

```tsx
{apiScores?.computedAt && (
  <div className="flex items-center gap-1 mb-2">
    <span className="text-[8px] text-slate-500 font-bold">
      上次更新: {new Date(apiScores.computedAt).toLocaleString('zh-CN', {
        month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit'
      })}
    </span>
    <span className="text-[7px] text-slate-600 bg-slate-700/40 px-1.5 py-0.5 rounded-full font-bold">
      每日03:00批量更新，体检/用药/理赔等事件可提前刷新
    </span>
  </div>
)}
```

**改动 2：保障缺口徽章（P-20）**

在"年度保障行动"标题旁（大约 943-950 行）增加未覆盖数量：

```tsx
{/* 修改前 */}
<span className="text-[9px] font-black text-indigo-400 uppercase tracking-widest">年度保障行动</span>

{/* 修改后 */}
<span className="text-[9px] font-black text-indigo-400 uppercase tracking-widest">年度保障行动</span>
{insRecsData.uncoveredGapCount > 0 && (
  <span className="text-[8px] font-black bg-orange-100 text-orange-600 px-1.5 py-0.5 rounded-full ml-1">
    尚未覆盖 {insRecsData.uncoveredGapCount} 项
  </span>
)}
```

同时将组件中所有 `insRecs` 引用替换为 `insRecsData.recs`，state 类型从 `InsuranceRec[]` 改为 `InsuranceRecsData`：
```typescript
const [insRecsData, setInsRecsData] = useState<InsuranceRecsData>({ recs: [], uncoveredGapCount: 0 });
// ...
getInsuranceRecs(persona).then(setInsRecsData).catch(() => setInsRecError(true));
```

---

## 4. 验收

- [ ] `GET /overview/li_main` 返回 `computedAt` 字段（非 null，ISO 8601）
- [ ] 首页分数区域显示 "上次更新: 04/13 03:00 · 每日03:00 · 事件实时触发"
- [ ] 无快照数据时时间行不渲染（`computedAt: null` 时不显示）
- [ ] `GET /health/li_father/insurance-recs` 返回 `{ recs: [...], uncoveredGaps: ["未覆盖住院风险", ...], uncoveredGapCount: 2 }`
- [ ] `uncoveredGapCount` 按责任缺口去重计算，同一 gapDesc 不重复计数（非产品数量）
- [ ] "年度保障行动" 标题旁显示橙色 "尚未覆盖 X 项" 徽章
- [ ] 用户已绑定所有产品时 `uncoveredGapCount = 0`，徽章不显示
- [ ] 前端 `InsuranceRec[]` → `InsuranceRecsData` 类型变更无编译报错

## 5. 工作量: 4h
