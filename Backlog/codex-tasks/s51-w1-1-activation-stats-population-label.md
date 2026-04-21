# S51-W1-1 · P-02 激活页统计修正 + P-03/A 亚健康分层标签

> **决策依据**: `question-list-v2.md` P-02(B类) + P-03(A类)
> **规则文档**: `frontend/rules/04-population-stratification.md`
> **执行人**: Codex
> **范围**: 纯前端 + 后端小改(1个字段 + 1个接口)

---

## 1. 大白话背景

**P-02 现状问题**：激活页显示 "已有 38,412 名参保人激活，**平均等待 1.2 分钟**"。"平均等待 1.2 分钟"是完全假的硬编码数字，对用户没有意义，应删除。激活人数改为从后端读取真实完成激活的用户数，而不是 cityConfig 静态值。

**P-02 修复目标**：删除"平均等待 1.2 分钟"文案。已激活人数从 `GET /api/v1/stats/enrollment-count` 读取真实数字（统计口径：已完成实名激活流程）。

**P-03 现状问题**：激活后首页显示的标签是 "亚健康"，这是泛称。后端规则引擎已按 L0~L5 六层规则（`04-population-stratification.md`）完成了分层，有具体层级标识，但前端没有展示对应分层名称。

**P-03 修复目标**：`GET /overview/{key}` 返回数据中增加 `populationLayer` 字段（如 "L1"），前端 OverviewTabV2 映射为中文名称显示。

---

## 2. 后端改动

### 2.1 新接口: `GET /api/v1/stats/enrollment-count`

**统计口径**：已完成实名激活流程的用户数（不是账户状态 ACTIVE，避免口径混用）。

```java
@GetMapping("/api/v1/stats/enrollment-count")
public EnrollmentCountResponse getEnrollmentCount() {
    // 使用 activation_completed_at 字段口径，而不是 status=ACTIVE
    // 原因：ACTIVE 可能包含"注册但未激活"，口径不准
    long count = userRepository.countByActivationCompletedAtIsNotNull();
    return new EnrollmentCountResponse(count);
}

public record EnrollmentCountResponse(long activeCount) {}
```

> **重要**：口径必须是 `activation_completed_at IS NOT NULL`，不能用 `status = 'ACTIVE'`。否则业务层问"为什么数据库显示 10 万但页面只有 7 万"时无法解释。

### 2.2 OverviewController: 增加 `populationLayer` 字段

在 `GET /overview/{personaKey}` 返回的 JSON 中增加：
- `populationLayer: String` — L0/L1/L2/L3/L4/L5，来自规则引擎分层结果

**查询优先级**（不得用 HGI 分数反推）：
1. 优先读 `users.population_layer` 列（若该列存在）
2. 没有则查最新分层快照表（`population_stratification_snapshots` 或 `user_tags`）
3. 仍没有则返回 `null`
4. **禁止**用 `hgiScore >= 85 → L0/L1` 这类分数区间猜测 — HGI 分数和人群分层是两套独立模型，反推在概念上是错的

```java
// OverviewService.java
String populationLayer = null;
// 1. 先查 users.population_layer
if (user.getPopulationLayer() != null) {
    populationLayer = user.getPopulationLayer();
}
// 2. 再查快照/标签
if (populationLayer == null) {
    populationLayer = tagRepo.findLatestLayerByPersonaKey(personaKey).orElse(null);
}
// 3. null 返回前端，前端 fallback 到旧 label
response.setPopulationLayer(populationLayer);
```

---

## 3. 前端改动

### 3.1 `frontend/api.ts`

```typescript
export interface EnrollmentCountData {
  activeCount: number;
}
export const getEnrollmentCount = (): Promise<EnrollmentCountData> =>
  request<EnrollmentCountData>('/stats/enrollment-count');

// OverviewData 增加字段
export interface OverviewData {
  hScore: number;
  pScore: number;
  total: number;
  label: string;
  tasks: TaskData[];
  populationLayer?: string;      // 新增: L0/L1/L2/L3/L4/L5, null 则 fallback 到 label
  recentIncidents?: { type: string; occurredAt: string }[];  // W1-3 同步扩展
  computedAt?: string;           // W1-5 同步扩展
}
```

### 3.2 `frontend/components/AuthFlow.tsx`

在组件内新增 state 和 effect，优先读真实 count，失败时 fallback 到 cityConfig 静态值：

```tsx
const [enrollmentCount, setEnrollmentCount] = useState<number>(cityConfig.activationCount);

useEffect(() => {
  getEnrollmentCount()
    .then(d => setEnrollmentCount(d.activeCount))
    .catch(() => { /* 保持 cityConfig 静态值作为 fallback */ });
}, []);
```

**修改 line ~213（删除"平均等待"）**:
```tsx
// 删除前:
已有 X 名参保人激活，平均等待 1.2 分钟

// 改为:
已有 <span className="font-black text-indigo-900">{enrollmentCount.toLocaleString()}</span> 名参保人完成激活
```

同步修改 `AuthFlow.tsx:91` 顶部 badge（同一 state）。

### 3.3 `frontend/components/OverviewTabV2.tsx`

**L0~L5 中文名映射**（参照 `04-population-stratification.md`）:
```tsx
const POPULATION_LAYER_LABEL: Record<string, string> = {
  L0: '健康活跃',
  L1: '风险潜伏',
  L2: '慢病管理',
  L3: '功能受限',
  L4: '失能风险',
  L5: '重度失能',
};
```

显示逻辑（有 populationLayer 用分层名，没有 fallback 到旧 label）：
```tsx
const layerLabel = apiScores?.populationLayer
  ? POPULATION_LAYER_LABEL[apiScores.populationLayer] ?? apiScores.populationLayer
  : scores.label;
```

---

## 4. 验收

- [ ] 激活页不再显示"平均等待 1.2 分钟"
- [ ] 激活人数从 `/stats/enrollment-count` 读取（口径：activation_completed_at IS NOT NULL）
- [ ] API 失败时 fallback 到 cityConfig 静态值，页面不白屏
- [ ] `GET /overview/li_main` 返回包含 `populationLayer` 字段（如 "L1"）
- [ ] OverviewTabV2 显示分层中文名（如"风险潜伏"）而不是"亚健康"
- [ ] populationLayer 为 null 时 fallback 到旧 label，页面不崩溃

## 5. 工作量: 3h
