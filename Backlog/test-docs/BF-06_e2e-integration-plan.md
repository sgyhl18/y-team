# BF-06 E2E Integration Test Plan

> **Author**: Claude (plan) + Codex (execution)
> **Date**: 2026-04-05
> **Mode**: Mixed — Mode A (Harness) for cross-engine consistency + Mode B (Feature) for API contract + Mode C (Experience) for前端展示合理性
> **Predecessor**: BF-01~05 ALL GREEN, V54 Task Curation Layer completed

---

## 目标

BF-01~05 是逐引擎独立验证，各自绿了，但从未在**统一人群**上跑过完整端到端。BF-06 要回答一个问题：

> **从 CFE 到任务卡片，整条管道对每种人群类型是否端到端正确？**

---

## Phase 1: 扩量回归（Mode A — 最高优先级）

### 1.1 用 ah_* 30人跑 pipeline_harness + bf05_harness

目前 `pipeline_harness.py` 只跑 bf01~bf04 人物，`bf05_harness.py` 只跑 bf05_* 8 人。
BF-06 第一步：**让这两个 harness 对 ah_001~ah_030 也跑一遍**。

**具体工作**：
1. 在 `pipeline_harness.py` 里加 `ah_*` 人群支持（已有 `--persona-prefix` 参数）
2. 在 `bf05_harness.py` 里加 `--extended` flag，跑 ah_001~ah_030 的：
   - K 断言（任务数 ≤ 15）
   - L 断言（可见 ≤ 8）
   - A 断言（curated counts reconcile）
3. 收集结果：per-persona 的 `{cfe, strat, caregap, pathway, taskGen}` 全量 JSON 快照

**预期产出**：
- `bf06_pipeline_report.json` — 30 人 × 5 引擎快照
- PASS/FAIL 汇总

**验收标准**：
- pipeline_harness 30/30 4-way 一致
- bf05 扩量断言（K+L+A）30/30 通过
- 如果 FAIL，进 AutoResearch 循环修

### 1.2 P0 Contract + Anomaly 全量扫描

```bash
python3 Backlog/test-harness/p0_contract_test.py
python3 Backlog/test-harness/anomaly_monitor.py --prefix ah_0
```

**验收标准**：
- 3 个 P0 contract 全绿
- 6 个 anomaly indicator 无 CRITICAL

---

## Phase 2: 端到端链路断言（Mode A+B — 核心）

### 2.1 新建 bf06_harness.py — 跨引擎链路断言

不重复各引擎内部断言（BF-01~05 已覆盖），只做**跨层语义一致性**断言：

| 断言 | 名称 | 验证内容 |
|------|------|---------|
| A | CFE→Strat 一致 | `*_PRESENT` 为 true 的病种 ⊆ strat 的 diseaseProgramTags |
| B | CFE→Pathway 一致 | `*_PRESENT` 为 true → 对应 PW_* 已 ACTIVE 入组 |
| C | Strat→Task 一致 | mainLayer=L0 → 只有 HEALTHY_BASE 任务；L2+ → 有 PATHWAY 任务 |
| D | CareGap→Task 联动 | 有 eligible_gaps 的人物 → 至少有 1 个关联 care_gap_instance_id 的任务 |
| E | Pathway→Task 覆盖 | 每个 ACTIVE enrollment → 至少 1 个任务（或被 COMBO 合并） |
| F | Task Curation 一致 | visibleCount + mergedCount + suppressedCount = len(tasks) |
| G | Completion 闭环 | 完成一个 VISIBLE 任务 → pointsEarned ≥ 0 + 任务标记 completed=true |
| H | management-tasks 端点 | 返回数量 = visibleCount（或 fallback 全量） |
| I | 健康人群全链路 | L0人物: CFE全false → strat=L0 → 0 enrollment → HEALTHY_BASE tasks → management-tasks 有内容 |
| J | 多路径人群全链路 | ≥3 pathway人物: COMBO标记存在 → visible≤8 → merged>0 → 完成不批量关gap |

**人群**：
- 5 li_* 核心 + 8 bf05_* + 30 ah_* = 43 人
- 断言 J 重点测 ah_* 中多路径人物

### 2.2 新建 bf06_* 边界人物（6人）

| persona_key | 设计目的 | 预期 |
|-------------|---------|------|
| `bf06_healthy_full` | 完全健康(L0)，无任何ICD | CFE全false, L0, 0 enrollment, HEALTHY_BASE only |
| `bf06_single_htn` | 单纯HTN(L2), STABLE | PW_HTN only, 2-3 VISIBLE tasks, 无COMBO |
| `bf06_triple_combo` | HTN+DM+CHD(L3), INTENSIFIED | CARDIOMETABOLIC_COMBO, visible≤8, merged>0 |
| `bf06_quad_path` | HTN+DM+CHD+COPD(L4) | 4路径, 测爆炸上限, visible≤8 |
| `bf06_sparse_chronic` | 有ICD但无labs/visits/meds | 不应掉到L0（P0 contract #3） |
| `bf06_completion` | HTN(L2), 有gap关联任务 | 完成→gap关闭→H分重算→积分发放 全链路 |

**data.sql 追加**：需要在 `INSERT INTO health_profiles` + `INSERT INTO enrollee_icd_records` + 相关表中追加这 6 人的 seed 数据。

---

## Phase 3: 扩量压测（Mode A — 第四步验证）

### 3.1 用 expanded_generator 扩到 200 人

```bash
python3 Backlog/expanded_generator.py --count 200 --prefix bf06_
```

对 200 人跑 bf06_harness，重点看：
- **max visible tasks per person**（P95 ≤ 8）
- **max raw tasks per person**（P95 ≤ 15）
- **COMBO merge hit rate**（多路径人中 merged > 0 的比例）
- **zero-task personas**（应该 = 0，每人都应有任务）

### 3.2 统计报告

输出 `bf06_expansion_report.json`：
```json
{
  "total_personas": 200,
  "pass": 198,
  "fail": 2,
  "stats": {
    "max_visible": 7,
    "p95_visible": 6,
    "max_raw": 14,
    "p95_raw": 10,
    "combo_merge_rate": 0.35,
    "zero_task_count": 0
  }
}
```

---

## Phase 4: 前端展示走查（Mode C — 最后）

### 4.1 5 核心人物前端走查

对 li_father(R3), li_mother(R2), li_main(健康), li_wife(健康), li_child(健康) 各做：
- 健康Tab 是否显示正确任务卡（management-tasks）
- 卡片数量 ≤ 8
- 完成任务交互是否正常
- 积分/权益展示

### 4.2 管理端全景页走查

在 `http://localhost:3000/admin.html` → 引擎调试 → 5引擎全景：
- 选择不同 persona 运行
- 确认 5 层输出链路可视化正确

---

## 执行分工

| Phase | 执行者 | 产出 |
|-------|--------|------|
| Phase 1 | Codex | pipeline 30/30 + P0/anomaly 全绿 |
| Phase 2 | Codex | bf06_harness.py + 6 bf06_* personas + 43人全绿 |
| Phase 3 | Codex | 200人扩量报告 |
| Phase 4 | 芹芹（人工） | 前端走查记录 |
| Review | Claude | 代码审查 + HANDOFF 更新 |

---

## AutoResearch 修复策略（如果 FAIL）

1. 跑 harness → 收集 FAIL 列表
2. 分类：EXTRA（不该有的输出）vs MISSING（该有但没有）
3. 找系统性根因（阈值/枚举/条件方向）
4. 改 Java → **重启后端** → 重跑
5. 重复直到 ALL GREEN

---

## 文件清单（Codex 需要创建/修改）

| 文件 | 操作 |
|------|------|
| `Backlog/bf06_harness.py` | 新建 — 10 断言 |
| `backend/src/main/resources/data.sql` | 追加 — 6 bf06_* 人物 seed |
| `Backlog/pipeline_harness.py` | 修改 — 支持 ah_* 前缀 |
| `Backlog/bf05_harness.py` | 修改 — 加 `--extended` flag |
| `Backlog/expanded_generator.py` | 修改 — 支持 bf06_ 前缀 |
| `Backlog/test-docs/HANDOFF.md` | 追加 — 执行记录 |
| `Backlog/test-docs/README.md` | 更新 — BF-06 状态 |
