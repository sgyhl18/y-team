# S51-W1-4 · P-32/P-33/A 健康行动数据接入 + P-35 服务清单状态

> **决策依据**: `question-list-v2.md` P-32(A类) + P-33(A类) + P-35(B类)
> **规则文档**: `frontend/rules/07-pathway-tasks.md`（优先级），`frontend/rules/09-disease-queue.md`（专病路径），`frontend/rules/12-ltc-kpi-rules.md`（b1 评分）
> **执行人**: Codex
> **范围**: 后端 2 个接口 + 前端 3 处改动

---

## 1. 大白话背景

**P-32 现状问题（专病管理路径）**：点开"专病管理路径"看到的是 `MOCK_PATHWAY` 硬编码数据——"高血压3级管理 · 入组里程碑完成 · 30天随访中"。真实用户的疾病队列由规则引擎生成，每人不同，但前端不管是谁打开都显示同一份假数据。

**P-32 修复目标**：`DiseasePathwayPage.tsx` 改为调用 `GET /health/{key}/disease-pathway`，读取用户真实入组的疾病队列和当前里程碑进度。

**P-33 现状问题（优先任务）**：首页"优先完成任务"区域的任务已经从 `getOverview()` 真实 API 获取，但后端返回的任务列表**没有按 priority 排序**，高优任务不在列表前面。

**P-33 修复目标**：后端 `/overview/{key}` 返回的 `tasks` 数组按 `priority` 排序（high → normal → low），前端不做额外排序。

**P-35 现状问题（服务清单）**：HealthTab.tsx "三、服务清单" 里的勾选框只是静态 HTML（`<div className="w-3 h-3 border border-gray-200 rounded">`），点击没有反应，状态不保存。用户不知道某项任务是"还没做"（待办）还是"不需要做"。

**P-35 修复目标**：勾选框可点击，勾选状态本地保存（localStorage 兜底，后端 API 真实持久化）。未勾选项显示"待办"标签，已勾选变成"已完成"绿色样式。后端新增 `PATCH /health/{key}/service-checklist/{itemId}` 接口保存状态。

---

## 2. 后端改动

### 2.1 `GET /health/{personaKey}/disease-pathway`

返回用户当前**所有**活跃的疾病路径（`disease_queue_entries` 表）。一个用户可以同时入组多个专病路径（如高血压 + 糖尿病），返回数组而非单对象。

```java
@GetMapping("/health/{personaKey}/disease-pathway")
public List<DiseasePathwayResponse> getDiseasePathway(@PathVariable String personaKey) {
    // 查当前所有活跃的 disease_queue_entry（一用户可同时入组多个专病路径）
    List<DiseaseQueueEntry> entries = queueRepo.findActivesByPersonaKey(personaKey);

    if (entries.isEmpty()) return List.of();  // 前端收到空数组 → 显示"暂无专病管理计划"

    return entries.stream().map(entry -> {
        List<MilestoneStatus> milestones = milestoneRepo.findByQueueEntryId(entry.getId());
        return DiseasePathwayResponse.builder()
            .diseaseCode(entry.getDiseaseCode())
            .diseaseName(entry.getDiseaseName())
            .tier(entry.getTier())
            .enrolledDate(entry.getEnrolledDate())
            .progressPercent(entry.getProgressPercent())
            .currentMilestoneName(entry.getCurrentMilestoneName())
            .milestones(milestones)
            .build();
    }).toList();
}
```

**无数据 fallback**：返回 `[]`，前端显示"暂无专病管理计划"。

### 2.2 服务清单双接口（P-35）

> **原则**：服务清单状态影响 b1 SOP 完成评分（`12-ltc-kpi-rules.md`），必须后端持久化为唯一真相。localStorage 仅用于离线缓存 + 失败回滚，不作为主存储。

**`GET /health/{personaKey}/service-checklist`** — 加载当前状态

```java
@GetMapping("/health/{personaKey}/service-checklist")
public Map<String, String> getChecklist(@PathVariable String personaKey) {
    // 返回 itemId → "PENDING" | "COMPLETED" 的 Map
    // 读 ltc_care_plans 表，无记录的 itemId 默认 PENDING
    return sopItemRepo.findByPersonaKey(personaKey).stream()
        .collect(Collectors.toMap(
            SopItem::getItemId,
            item -> item.getCompleted() ? "COMPLETED" : "PENDING"
        ));
}
```

**`PATCH /health/{personaKey}/service-checklist/{itemId}`** — 更新单项状态

```java
@PatchMapping("/health/{personaKey}/service-checklist/{itemId}")
public void updateChecklistItem(
    @PathVariable String personaKey,
    @PathVariable String itemId,
    @RequestBody ChecklistUpdateRequest req  // { "status": "COMPLETED" | "PENDING" }
) {
    // 更新 ltc_care_plans 表对应 SOP item，记录 updated_at
    sopItemRepo.updateStatus(personaKey, itemId, "COMPLETED".equals(req.getStatus()));
}
```

### 2.3 后端 `OverviewService` 排序修正（P-33）

```java
// OverviewService.java 中 tasks 排序（复合排序键：priority → dueAt → createdAt）
// 原因：同优先级多任务时单字段排序不稳定，会在两次请求间发生位置抖动
tasks.sort(Comparator
    .<TaskData, Integer>comparing(t -> switch (t.getPriority()) {
        case "high"   -> 0;
        case "normal" -> 1;
        case "low"    -> 2;
        default       -> 3;
    })
    .thenComparing(t -> t.getDueAt() != null ? t.getDueAt() : LocalDateTime.MAX)
    .thenComparing(TaskData::getCreatedAt)
);
```

---

## 3. 前端改动

### 3.1 `frontend/api.ts` — 新增类型和接口

```typescript
// P-32: 专病路径
export interface DiseasePathwayData {
  diseaseCode: string | null;
  diseaseName: string;
  tier: string;
  enrolledDate: string;
  progressPercent: number;
  currentMilestoneName: string;
  milestones: {
    id: string;
    name: string;
    status: 'COMPLETED' | 'IN_PROGRESS' | 'UPCOMING';
    completedDate: string | null;
  }[];
}

// Mock 返回数组（与后端返回结构保持一致）
const MOCK_DISEASE_PATHWAY: DiseasePathwayData[] = [{
  diseaseCode: 'HTN',
  diseaseName: '高血压管理',
  tier: 'QUEUE',
  enrolledDate: '2026-02-01',
  progressPercent: 55,
  currentMilestoneName: '30天随访',
  milestones: [
    { id: 'MS_01', name: '入组评估', status: 'COMPLETED', completedDate: '2026-02-05' },
    { id: 'MS_02', name: '30天随访', status: 'IN_PROGRESS', completedDate: null },
  ],
}];

export const getDiseasePathway = async (personaKey: string): Promise<DiseasePathwayData[]> => {
  try {
    return await request<DiseasePathwayData[]>(`/health/${personaKey}/disease-pathway`);
  } catch {
    return MOCK_DISEASE_PATHWAY;
  }
};

// P-35: 服务清单更新
export const updateServiceChecklistItem = (personaKey: string, itemId: string, checked: boolean) =>
  request<void>(`/health/${personaKey}/service-checklist/${itemId}`, {
    method: 'PATCH',
    body: JSON.stringify({ checked }),
  });
```

### 3.2 `frontend/components/subpages/DiseasePathwayPage.tsx`

**删除 `MOCK_PATHWAY` 硬编码常量**，改为：

```typescript
const [pathways, setPathways] = useState<DiseasePathwayData[]>([]);
const [loading, setLoading] = useState(true);

useEffect(() => {
  getDiseasePathway(personaKey ?? 'li_main')
    .then(setPathways)
    .finally(() => setLoading(false));
}, [personaKey]);
```

渲染逻辑基于 `pathways` 数组驱动：`pathways.length === 0` 时显示 `<EmptyView text="暂无专病管理计划" />`；多条时逐条渲染（map）。

### 3.3 `frontend/components/HealthTab.tsx` — 服务清单（P-35）

> **设计原则**：后端 `GET /service-checklist` 是唯一真相（P1），localStorage 仅用于：
> (a) 网络加载期间的乐观 UI 初始值；
> (b) PATCH 失败时的乐观更新回滚。

**在 HealthTab 顶部增加状态和数据获取**：

```typescript
// checklist 状态：后端返回 Map<itemId, "PENDING"|"COMPLETED">
type ChecklistStatus = 'PENDING' | 'COMPLETED';
const LS_KEY = `hgi_checklist_${persona}`;

// 初始值：先读 localStorage 作为乐观初始值，后端返回后覆盖
const [checklistState, setChecklistState] = useState<Record<string, ChecklistStatus>>(() => {
  try {
    const saved = localStorage.getItem(LS_KEY);
    return saved ? JSON.parse(saved) : {};
  } catch { return {}; }
});

// 页面加载时从后端加载真实状态
useEffect(() => {
  getServiceChecklist(persona)
    .then(state => {
      setChecklistState(state);
      localStorage.setItem(LS_KEY, JSON.stringify(state));  // 更新本地缓存
    })
    .catch(() => { /* 保持 localStorage 离线缓存值 */ });
}, [persona]);

const toggleChecklistItem = (itemId: string) => {
  const prev = checklistState[itemId] ?? 'PENDING';
  const next: ChecklistStatus = prev === 'COMPLETED' ? 'PENDING' : 'COMPLETED';
  // 乐观更新 UI
  const newState = { ...checklistState, [itemId]: next };
  setChecklistState(newState);
  localStorage.setItem(LS_KEY, JSON.stringify(newState));
  // 写入后端；失败时回滚
  updateServiceChecklistItem(persona, itemId, next).catch(() => {
    setChecklistState(prev => ({ ...prev, [itemId]: prev as ChecklistStatus }));
  });
};
```

**api.ts 新增**：

```typescript
// 加载清单当前状态
export const getServiceChecklist = (personaKey: string): Promise<Record<string, 'PENDING' | 'COMPLETED'>> =>
  request<Record<string, string>>(`/health/${personaKey}/service-checklist`) as any;

// 更新单项（状态改为枚举而非 boolean）
export const updateServiceChecklistItem = (
  personaKey: string,
  itemId: string,
  status: 'PENDING' | 'COMPLETED'
) =>
  request<void>(`/health/${personaKey}/service-checklist/${itemId}`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
```

**勾选框 UI 替换**（每个 `<div className="w-3 h-3 border border-gray-200 rounded">` 改为可点击的 checkbox）：

```tsx
// 改前: <div className="w-3 h-3 border border-gray-200 rounded"></div>
// 改后:
<button
  onClick={() => toggleChecklistItem('skin_check_location')}
  className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-colors ${
    checklistState['skin_check_location'] === 'COMPLETED'
      ? 'bg-emerald-500 border-emerald-500'
      : 'border-gray-300'
  }`}
>
  {checklistState['skin_check_location'] === 'COMPLETED' && <Check size={10} className="text-white" />}
</button>
```

**"待办"标签**：在每个服务模块标题行右侧加状态 badge：
- 全部已 COMPLETED → 绿色"已完成"
- 有任意 PENDING → 橙色"待办"（影响 b1 KPI 扣分，参照 `12-ltc-kpi-rules.md`）

```tsx
{/* 模块标题行右侧 */}
<span className={`text-[9px] font-black px-2 py-0.5 rounded-full ${
  isModuleComplete('skin_check', checklistState)
    ? 'bg-emerald-50 text-emerald-600'
    : 'bg-orange-50 text-orange-600'
}`}>
  {isModuleComplete('skin_check', checklistState) ? '已完成' : '待办'}
</span>
```

其中 `isModuleComplete` 判断逻辑：
```typescript
const isModuleComplete = (prefix: string, state: Record<string, ChecklistStatus>) =>
  MODULE_ITEMS[prefix].every(itemId => state[itemId] === 'COMPLETED');
```

**Service item IDs（固定常量，不可修改）**：
- 皮肤检查: `skin_check_location`, `skin_check_status`, `skin_check_signature`
- 家医随访: `doctor_visit_assessment`, `doctor_visit_medication`, `doctor_visit_family_edu`

```typescript
const MODULE_ITEMS: Record<string, string[]> = {
  skin_check: ['skin_check_location', 'skin_check_status', 'skin_check_signature'],
  doctor_visit: ['doctor_visit_assessment', 'doctor_visit_medication', 'doctor_visit_family_edu'],
};
```

---

## 4. 验收

- [ ] `li_father` 专病路径显示真实 DB 数据（非 MOCK_PATHWAY），多个入组路径时逐条渲染
- [ ] `li_main`（健康人群）打开专病路径显示"暂无专病管理计划"（后端返回空数组）
- [ ] 首页任务列表 `priority: 'high'` 的任务排在最前；同优先级任务按 dueAt 再按 createdAt 排序，不发生抖动
- [ ] `GET /health/{key}/service-checklist` 返回 `{ "skin_check_location": "PENDING", ... }` 格式
- [ ] 服务清单勾选框可点击，点击后样式变绿（COMPLETED），再次点击变回灰（PENDING）
- [ ] 刷新页面后，先显示 localStorage 缓存值（减少闪烁），后端数据返回后覆盖为准确值
- [ ] PATCH 接口请求体为 `{ "status": "COMPLETED" | "PENDING" }`，不使用 boolean
- [ ] PATCH 失败时 UI 回滚到上一状态，不静默丢失
- [ ] 模块级"待办/已完成"标签随勾选状态实时更新

## 5. 工作量: 6h

> P-35 由 localStorage 主存储改为后端枚举 + 离线 fallback，新增 GET 接口，工作量增加约 1h。
