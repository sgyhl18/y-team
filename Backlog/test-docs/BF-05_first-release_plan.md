# BF-05 首发版技术方案

> **范围**: HTN / DM / CHD / COPD 四路径
> **不含**: STROKE / CANCER / LTC（第二批）
> **前置条件**: P1 验证全绿（75人×5引擎 0 结构性异常）

---

## 现状分析

### 已有基础

| 组件 | 状态 | 文件 |
|------|------|------|
| PathwayTaskGenerator | 可用 — stageCode 感知 + COMBO 去重 + 双路径模板加载 | PathwayTaskGenerator.java |
| TaskCompletionController | 可用 — 完成→积分→Gap重评→条件H分重算 | TaskCompletionController.java |
| GapInstanceService.reEvaluateAfterTaskCompletion | 可用 — 行为任务直接关闭/临床任务需证据 | GapInstanceService.java |
| ServiceRecommendationEvaluator | 可用 — 但未接入 pipeline | ServiceRecommendationEvaluator.java |

### 已识别的 4 项修订需求（芹芹要求）

1. **任务生成必须吃 stageCode** — 已实现 `stageAllowsTaskType()`，但需要验证 ENROLLED 阶段是否过度限制
2. **COMBO 主容器去重** — 已实现，但 COMBO stage 选择用 `findFirst()` 而非更高优先级
3. **完成触发 Gap 重评估** — 已实现，但仅在 TaskCompletionController 路径有效
4. **H分重算范围控制** — 已实现 `triggersRecalc` 标记，但需验证标记类型覆盖合理性

---

## BF-05 首发版：6 项工程任务

### Task 1: 合并双重任务完成端点

**问题**: 存在两个 task complete 端点：
- `POST /health/{key}/tasks/{id}/complete`（TaskCompletionController — 有 gap 重评 + H分重算）
- `POST /tasks/{key}/{id}/complete`（TaskController — 仅设 completed=true）

前端如果调了错的端点，所有 BF-05 增值逻辑失效。

**修复**: 将 TaskController 的 complete 端点 redirect/delegate 到 TaskCompletionController，或直接删除旧端点。确保前端只有一条路径。

**验证**: 调用任意端点完成任务后，确认 gap 重评估和 H分重算都被触发。

---

### Task 2: COMBO stage 选择升级

**问题**: COMBO 阶段从 `enrollments.stream().findFirst()` 取，不保证选到更严重的那个。

**修复**: 改为按 stage severity 排序取最高：
```
ENROLLED < STABLE < INTENSIFIED < SECONDARY_PREVENTION < ...
```
选最高阶段作为 COMBO 任务的 stageCode，确保不遗漏高强度任务。

**影响**: 仅影响 HTN+DM 共存人群（COMBO 触发条件）。

---

### Task 3: ENROLLED 阶段任务类型白名单验证

**问题**: `stageAllowsTaskType()` 对 ENROLLED 阶段只允许 MONITORING/EDUCATION/随访/预防/早筛。这可能导致新入组患者收不到关键初始评估任务（如 ASSESSMENT、检验）。

**分析**:
- CHD 入组后（PW_CHD_ENROLLED）需要初始血脂检测 — 当前被过滤
- COPD 入组后需要初始肺功能评估 — 当前被过滤

**修复方案**: 为 ENROLLED 阶段增加 `INITIAL_ASSESSMENT` 语义类型，或将 ENROLLED 白名单扩展到包含评估和检验。具体方案需结合审阅报告调整。

---

### Task 4: 任务完成 → Gap 重评估证据模式对齐

**问题**: 严格证据模式（structured evidence）的 gap 在任务完成后不会自动关闭，需要外部结构化数据写入。这在真实环境中合理，但在演示/E2E 环境中导致 gap 永远不关闭。

**修复**: 
- 不改变生产逻辑（严格模式保持不动）
- 对 CHD/COPD 新模板标记合适的 gap 关闭模式：
  - 行为任务（教育、用药依从复核）→ `BEHAVIORAL` → 完成即关
  - 检验任务（血脂、肺功能）→ `ANY_VERIFIED_EVIDENCE` → 完成即关
  - 不使用 `STRICT_STRUCTURED` 模式（当前缺结构化数据源）

---

### Task 5: H分重算范围控制验证

**现状**: `RECALC_TYPES` 集合包含 MONITORING/LAB/FOLLOWUP/SCREENING/随访/检验/早筛/用药依从。

**验证要点**:
- 完成一个"教育"任务不应触发 H分重算（EDUCATION 不在 RECALC_TYPES 中 ✓）
- 完成一个"用药依从"任务应触发重算（在 RECALC_TYPES 中 ✓）
- 重算后 H 分是否真的变化取决于底层临床数据（checks/screenings/medications）是否更新

**修复**: 无代码修改。仅需 harness 验证 RECALC_TYPES 覆盖合理性。在缺乏外部临床数据更新的场景下，重算结果不变是**正确行为**。

---

### Task 6: 推荐引擎接入 pipeline

**现状**: `ServiceRecommendationEvaluator` 未接入 `PipelineController.run-full`。

**修复**: 在 pipeline 第 5 步（任务生成）之后增加第 6 步：
```java
// Step 6: service recommendations
List<ServiceRecommendationRule> recs = recEvaluator.evaluateForPersona(personaKey);
result.put("recommendations", Map.of("matched", recs.size(), "rules", recs));
```

**影响**: 仅影响调试端点输出，不影响任务生成逻辑。

---

## Harness 验证计划

### 测试矩阵（4路径 × 3场景 = 12 断言组）

| 路径 | 场景 | 验证要点 |
|------|------|----------|
| PW_HTN | ENROLLED 阶段 | 白名单任务类型正确，初始评估不被过滤 |
| PW_HTN | INTENSIFIED 阶段 | 全类型任务生成，包含用药复核 |
| PW_HTN | 完成→重评 | 完成检验任务→gap关闭+H分重算触发 |
| PW_DM | ENROLLED 阶段 | 同上 |
| PW_DM | INTENSIFIED 阶段 | HbA1c 监测任务生成 |
| PW_DM | 完成→重评 | 完成 HbA1c 任务→DM gap 关闭 |
| PW_CHD | ENROLLED 阶段 | 血脂检测任务在 ENROLLED 阶段可用 |
| PW_CHD | SECONDARY_PREVENTION | 二级预防全套任务 |
| PW_CHD | 完成→重评 | 完成他汀复核→CHD gap 关闭 |
| PW_COPD | ENROLLED 阶段 | 肺功能评估在 ENROLLED 阶段可用 |
| PW_COPD | STABLE 阶段 | 吸入装置+症状问卷 |
| PW_COPD | 完成→重评 | 完成肺功能评估→COPD gap 关闭 |

### COMBO 专项（3 断言）

| 场景 | 验证要点 |
|------|----------|
| HTN+DM COMBO | COMBO 主容器 stage = max(HTN_stage, DM_stage) |
| HTN+DM COMBO | 重复任务类型被去重，不叠加 |
| HTN+DM+CHD 三路径 | 总任务数 ≤ 20（不爆炸） |

### 完成闭环专项（4 断言）

| 场景 | 验证要点 |
|------|----------|
| 完成行为任务 | gap 直接关闭 |
| 完成检验任务 | gap 关闭（ANY_VERIFIED_EVIDENCE 模式） |
| 完成教育任务 | H分不重算（EDUCATION 不在 RECALC_TYPES） |
| 完成检验任务 | H分重算被触发（LAB 在 RECALC_TYPES） |

**总计**: 12 + 3 + 4 = **19 断言**

---

## 实施顺序

1. Task 1（合并端点）→ Task 2（COMBO stage）→ Task 3（ENROLLED 白名单）
2. Task 4（Gap 证据模式）→ Task 5（H分范围验证）→ Task 6（推荐接入）
3. Harness 19 断言全绿
4. Anomaly monitor 6 指标（含新增的任务强度 + gap 重评率）跑 75 人验证

---

## 不做的事（明确边界）

- 不做 stage 自动转换（当前 stage 是静态的，阶段转换需要后续 BF-04 V3）
- 不做 STROKE/CANCER/LTC 路径任务（第二批）
- 不做 H分实质变化（缺乏外部临床数据更新）
- 不做 workflow orchestration（完整工作流编排是 BF-06）
