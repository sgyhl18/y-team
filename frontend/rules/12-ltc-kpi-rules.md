# 长护 KPI 规则规范

**前端接口**：`frontend/admin/api.ts → LtcKpiRuleConfig / LtcKpiSamplingPolicyConfig`
**管理页面**：`frontend/admin/pages/LtcKpiRulesPage.tsx`
**后端端点**：`/admin/ltc/config/kpi/rules`（GET/PUT）、`/admin/ltc/config/kpi/sampling`（GET/PUT）

> ⚠️ KPI 评分体系是服务质量考核的核心，修改权重前必须对照本文档。基础项总分须始终等于 100 分。

---

## 一、基础评分规则（BASE，总分 100）

每次服务按以下 4 项基础规则评分：

| id | 规则名称 | 分值 | 触发条件 |
|---|---|---|---|
| `b1` | 完成并签收 | **60** | 服务完成且客户电子签收确认 |
| `b2` | 证据全部通过 | **20** | 所有必要证据（照片/GPS/签名）均上传且审核通过 |
| `b3` | 准时到达 | **10** | 实际到达时间在预约时间 ±10 分钟内 |
| `b4` | 客户好评/质控通过 | **10** | 客户主动好评 或 质控抽检通过 |

**约束**：4 项 score 之和必须 = 100。修改分值须同步更新 `b1+b2+b3+b4 = 100` 的校验。

---

## 二、扣分规则（DEDUCTION）

在基础分之上按条件扣减（delta 为负数）：

| id | 规则名称 | delta | 触发条件 |
|---|---|---|---|
| `d1` | 迟到 10–30 分钟 | −5 | 实际到达比预约晚 10–30 分钟 |
| `d2` | 迟到 >30 分钟 | −10 | 实际到达比预约晚超过 30 分钟 |
| `d3` | 证据缺失 | −10 | 有必要证据未上传或被标记为无效 |
| `d4` | 质控 REJECT | −30 | 质控审核员判定服务不合格 |
| `d5` | 客户投诉 | −20 | 经核实的客户有效投诉 |
| `d6` | SOP 步骤缺失 | −10 | 必要 SOP 步骤未完成或标记跳过 |

**规则**：同一服务可触发多条扣分规则，累计扣减（服务分下限为 0）。

---

## 三、加分规则（BONUS）

额外奖励表现优秀的照护师（delta 为正数）：

| id | 规则名称 | delta | 触发条件 |
|---|---|---|---|
| `bns1` | RED级服务无异常完成 | +5 | RED 风险等级客户服务全部通过，无投诉/质控问题 |
| `bns2` | 主动上报不良事件 | +3 | 照护师主动上报服务过程中的风险或异常事件 |

---

## 四、质控抽检率配置（Sampling Policy）

按客户风险颜色设定不同的服务质控抽检比例：

| 颜色 | 抽检率 | 含义 |
|---|---|---|
| BLUE | **10%** | 低风险客户，每 10 次服务约抽检 1 次 |
| YELLOW | **20%** | 中风险客户，每 5 次服务约抽检 1 次 |
| RED | **30%** | 高风险客户，每 3 次服务约抽检 1 次 |

---

## 五、KPI 聚合维度

照护师绩效报告按以下维度聚合：

| 维度 | 说明 |
|---|---|
| 服务完成率 | 已完成服务 / 计划服务总数 |
| 平均服务评分 | 所有服务的 (BASE + BONUS - DEDUCTION) 均值 |
| 质控通过率 | 质控抽检通过次数 / 总抽检次数 |
| RED 级完成率 | RED 风险客户无异常完成次数 / RED 服务总次数 |

---

## 六、规则 ruleType 枚举

| ruleType | 含义 |
|---|---|
| `BASE` | 基础评分规则（4条） |
| `DEDUCTION` | 扣分规则（6条） |
| `BONUS` | 加分规则（2条） |

API 端点使用 `ruleType` 参数筛选：`getLtcKpiRulesConfig('BASE' | 'DEDUCTION' | 'BONUS')`

---

## 七、Mock 数据位置

KPI 规则 Mock 数据**硬编码在页面文件内**（`LtcKpiRulesPage.tsx` 顶部常量）：

```typescript
const BASE_RULES_INIT: ScoringRule[]       // b1–b4（总分100）
const DEDUCTION_RULES_INIT: AdjustmentRule[] // d1–d6
const BONUS_RULES_INIT: AdjustmentRule[]   // bns1–bns2
const SAMPLING_INIT: SamplingPolicy[]      // BLUE:10% / YELLOW:20% / RED:30%
```
