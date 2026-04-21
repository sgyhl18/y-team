# 家医 KPI 规则规范

**前端接口**：`frontend/doctor/api.ts → DoctorKpiSummary / DeductionItem`
**管理页面**：家医端"我的绩效"页 + 管理端"KPI 团队总览 / 扣分点明细"
**后端端点**：`/doctor/{doctorId}/kpi-summary`（GET）、`/admin/kpi/team-overview`（GET）

> ⚠️ **拍板时间**：2026-04-18 芹芹拍板（开发落地版）。
> ⚠️ **硬性约束**：五维权重 A:30 / B:25 / C:20 / D:15 / E:10 = 100，不得自行修改。
> ⚠️ **区别于长护 KPI**：长护照护师 KPI 见 `12-ltc-kpi-rules.md`（b1:60 / b2:20 / b3:10 / b4:10 签收/证据/准时/好评四维），**两套互不通用**。

---

## 一、最终拍板结论（直接按这个做）

### KPI 五维结构（总分 100）

| 维度 | 权重 | 核心内容 |
|---|---|---|
| A. 结果与关键检查 | 30 | 关键检查完成 + 结果可评估率 + 部分 PDC |
| B. Care Gap 闭环 | 25 | Gap 关闭率 / 逾期关闭 |
| C. 任务时效 | 20 | 首响 / 按时完成 |
| D. 随访质量 | 15 | 随访完整性 / 异常处理 |
| E. 居民满意度 | 10 | 抽样满意度 + 投诉扣分 |

---

## 二、各维度详细规则（开发可直接实现）

### A. 结果与关键检查（30 分）

#### 当前阶段（必须按此实现）

> ⚠️ 不直接用"控制率"，先用"检查完成 + 可评估率"

#### 评分构成

```text
A 分 = 关键检查完成率（20 分） + 结果可评估率（10 分）
```

#### 数据来源

* 检验数据（LIS / 医保结算）
* 项目示例：
  * DM：HbA1c、肾功、眼底
  * HTN：血压记录、肾功
  * LIPID：LDL

#### PDC 纳入规则（必须做）

```text
HTN/CHD/LIPID：PDC ≥ 0.8 = 好
DM：PDC ≥ 0.7 = 好
PDC < 0.6 = 差（告警）
```

👉 PDC 计入 A 维度，占 **10 分中的一部分**

---

### B. Care Gap 闭环（25 分）

#### 评分公式

```text
B 分 = Gap 关闭率 × 20 分 + 逾期 Gap 关闭率 × 5 分
```

#### 数据来源

* CareGap 引擎输出

#### 必须区分

* OPEN
* CLOSED
* OVERDUE

---

### C. 任务时效（20 分）

#### 评分构成

```text
C 分 = 首响及时率（10 分） + 任务按时完成率（10 分）
```

#### 数据来源

* 工单系统 / Workflow

#### 指标定义

* 首响：首次响应 ≤ SLA（如 24h）
* 完成：任务在 due 时间内完成

---

### D. 随访质量（15 分）

#### 评分构成

```text
D 分 = 随访完整率（10 分） + 异常处理闭环率（5 分）
```

#### 数据来源（必须结构化）

随访记录必须有字段：

* 是否完成
* 是否填写关键字段
* 是否有异常
* 异常是否处理

---

### E. 居民满意度（10 分）

> ⚠️ 当前系统没有前端 → 按以下方案实现

#### 第一阶段（立即上线方案）

**数据来源三部分**：

1. **短信抽样满意度（主）**
2. **投诉数据（扣分）**
3. **任务响应行为（辅助）**

#### 满意度评分公式

```text
满意度得分 =
  (满意人数 / 抽样人数) × 10 分
  - 投诉扣分
```

#### 抽样规则（必须实现）

* 每个医生每月抽样 ≥ 10% 服务对象
* 最少样本数 ≥ 20 人

#### 短信模板（开发用）

```text
本次家庭医生服务是否满意？
回复 1 满意
回复 2 一般
回复 3 不满意
```

#### 投诉扣分规则

| 类型 | 扣分 |
|---|---|
| 一般投诉 | -1 |
| 严重投诉 | -3 |
| 经核实违规 | -5 ~ -10 |

---

## 三、扣分与加分机制

### 1. 扣分规则（必须实现）

#### 一级扣分（-2 ~ -5）

* 任务超时
* 随访记录缺失
* 异常未处理

#### 二级扣分（-5 ~ -10）

* 虚假随访
* 错误关闭 Gap
* 应转诊未转诊

#### 否决项（直接判不合格）

* 数据造假
* 虚假服务
* 严重投诉

---

### 2. 加分规则（简单实现）

```text
总加分 ≤ 5 分
```

加分项：

* 高危人群管理优秀 +1 ~ +3
* 专项任务完成 +1 ~ +2

---

## 四、数据要求（开发必须对齐）

### 必须已有数据

* 检验数据（LIS）
* 任务 / 工单数据
* CareGap 结果

---

### 必须新增数据（重点）

#### 1. 满意度数据

新增表：

```text
doctor_satisfaction_feedback
```

字段：

* `residentId`
* `doctorId`
* `score`（1 / 2 / 3）
* `timestamp`

---

#### 2. 随访质量结构化字段

必须新增：

* `followupCompleted`
* `followupCompleteFields`
* `hasAbnormal`
* `abnormalHandled`

---

## 五、DTO 结构（开发对接）

KPI 输出：

```ts
interface DoctorKpiSummary {
  doctorId: string
  period: string
  totalScore: number

  aOutcomeScore: number
  bCareGapScore: number
  cTimelinessScore: number
  dFollowupScore: number
  eSatisfactionScore: number

  bonusPoints: number
  deductionTotal: number

  closureRate: number
  onTimeRate: number
}
```

> 📌 **扣分明细结构**（`DeductionItem`）保留 `s51-w2-3 task spec` 里已有定义（`id / reason / points / occurredAt`），
> 但上层 KPI DTO 的字段名以本文档为准（**替换原 `b1SopCompletion / b2TaskResponse...` 为 `aOutcomeScore / bCareGapScore...`**）。

---

## 六、实施顺序（必须按阶段做）

### 第一阶段（本周可上线）

* 保留现有五维结构
* 替换权重为：**30 / 25 / 20 / 15 / 10**
* 接入 PDC 规则
* 加入 Gap 关闭率
* 加入任务时效

---

### 第二阶段（2 周内）

* 上线短信满意度
* 补随访结构化字段

---

### 第三阶段（后续）

* 引入结果指标（控制率）
* KPI 接入支付

---

## 七、反面视角论证与局限性

1. 当前方案是"可落地版本"，不是最终监管标准版本
2. 满意度目前用抽样，存在一定偏差
3. 结果指标未直接用"控制率"，是阶段性折中
4. 后续必须引入更完整数据（否则 KPI 会被质疑）

---

## 一句话给开发

👉 **按五维 KPI 结构实现（30 / 25 / 20 / 15 / 10），结果用"检查完成 + PDC"，满意度用短信抽样 + 投诉扣分，其余全部按现有引擎和工单数据计算。**

---

## 附录：与原 s51-w2-3 task spec 的差异（必读）

`Backlog/codex-tasks/s51-w2-3-kpi-realdata-doctor-admin.md` 里的权重 25/30/20/15/10 和维度名 `b1SopCompletion / b2TaskResponse...` **过时**，以本文档为准覆盖。

| task spec 旧字段 | 本文档新字段 | 权重旧 → 新 |
|---|---|---|
| b1SopCompletion | aOutcomeScore | 25 → **30** |
| b2TaskResponse | **c**TimelinessScore（维度换序） | 30 → 20 |
| b3CareGapClosure | **b**CareGapScore（维度换序） | 20 → 25 |
| b4FollowupQuality | dFollowupScore | 15 → 15 |
| b5ResidentSatisfaction | eSatisfactionScore | 10 → 10 |

**更关键的变化**：原 b1 "SOP 完成"维度被**A 结果与关键检查**替代（检查完成率 + 可评估率 + PDC），不再考核 SOP 本身。
