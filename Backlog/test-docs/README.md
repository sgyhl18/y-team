# E2E Testing Documentation Index

> 本文件夹管理所有端到端测试的计划、脚本、结果和复盘文档。
> 每条 E2E 测试一个子文件夹 + 一个总结文档，方便回溯。

---

## 文件夹结构

```
Backlog/test-docs/
  README.md                          ← 本文件（总索引）
  BF-01_algorithm-harness.md         ← H/P分算法 Harness 完整复盘
  (future) BF-02_r-score.md          ← R分算法验证
  (future) BF-03_caregap-engine.md   ← CareGap 引擎功能测试
  ...
```

## 测试脚本和产出物

```
Backlog/
  h_score_calculator.py              ← Python v1.6 H分精算脚本（真理源）
  p_score_calculator.py              ← Python v1.5 P分精算脚本（真理源）
  expanded_generator.py              ← 55 人 Persona 生成器（SQL + JSON）
  expanded_baselines.json            ← 65 人基准值（10原始 + 55扩展）
  expanded_data.sql                  ← 55 人 H2 seed 数据
  harness_run.py                     ← Harness 自动阅卷脚本
  harness_report.json                ← 最新一次运行报告（65/65 PASS）
```

---

## E2E 测试清单

| # | 测试名 | 模式 | 状态 | 文档 |
|---|--------|------|------|------|
| BF-01 | H/P分算法 Harness | A: Algorithm | 65/65 ALL GREEN | [BF-01](BF-01_algorithm-harness.md) |
| BF-02 | R分算法验证 | A: Algorithm | Pending | — |
| BF-03 | CareGap 引擎 | A/B: Mixed | Pending | — |
| BF-04 | 人群分层 L0-L5 | A: Algorithm | Pending | — |
| BF-05 | 健康路径任务 | B: Feature | Pending | — |
| ... | （其他 E2E 测试待补充） | | | |

> 测试模式说明：A=Algorithm Harness, B=Feature AutoResearch, C=Experience Loop
> 参见 `/e2e` skill 的三种验证模式定义

---

## 四步验证通用流程

每条算法类 E2E 测试必须走完以下四步：

1. **基准定义**（人工把关）— Python 精算脚本 + 核心 persona 基准集
2. **Harness 脚本**（自动阅卷）— 插数据 → 调 API → 对比 → pass/fail
3. **AutoResearch 循环**（自动改作业）— 跑 harness → 诊断 → 修 Java → 重跑 → 全绿
4. **扩展验证**（防过拟合）— 10人→65人→200人→随机模糊

详细方法论和复盘经验见各测试文档。

---

## 如何快速 Catch Up

回到某条测试时，按以下顺序阅读：

1. 本 README（整体进度）
2. 对应测试文档（计划、步骤、Bug 清单、教训）
3. `harness_report.json`（最新结果数据）
4. 相关脚本源码（如需深入）

## 更新日志

| 日期 | 事项 |
|------|------|
| 2026-04-01 | BF-01 完成 Step ③ 扩展验证，65/65 ALL GREEN |
