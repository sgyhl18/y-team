# 家庭医生操作手册

> 适用角色：家庭医生（Family Doctor / MEDICAL_DOCTOR）
> 入口：`http://localhost:3000/doctor.html`（移动端为主）
> 认证方式：JWT Bearer Token（`userKey` 关联医生身份）

---

## 一、系统概述

家庭医生端是 HGI 平台面向社区签约医生的移动端应用，核心功能包括任务处理、居民管理、随访创建、转诊发起、Care Gap 管理、LTC 评估、工作流管理及绩效查看。系统采用任务驱动的工作模式，任务按优先级以红/黄/蓝三色标记。

---

## 二、主页导航（5 大标签）

| 标签 | 图标 | 默认页面 | 功能 |
|------|------|----------|------|
| **工作台** | 🔧 | P1_Workbench | 今日概览、任务统计、优先任务队列 |
| **队列** | 👥 | P5_ResidentList | 签约居民列表、健康画像 |
| **消息** | 💬 | P7_MessageList | 居民对话、系统通知 |
| **绩效** | 📊 | P9_PerformanceStats | KPI 统计、结算明细 |
| **我的** | 👤 | P8_MeHome | 个人信息、团队面板 |

---

## 三、核心操作流程

### 流程 1：任务处理（日常工作核心）

```
任务到达（3种来源） → 按优先级排列 → 处理 → 关闭
```

**任务来源：**

| 来源 | 优先级 | 颜色 | 说明 |
|------|--------|------|------|
| Care Gap 引擎 | 紧急 | 红（Red） | 异常指标、护理员上报 |
| 慢病随访计划 | 标准 | 黄（Yellow） | 定期随访任务 |
| 通知推送 | 常规 | 蓝（Blue） | 健康宣教、批量通知 |

**操作步骤：**

1. **查看工作台**（P1_Workbench）：
   - 今日待办 / 逾期 / 已完成统计
   - Top 5 优先任务列表
   - API：`GET /doctor/tasks/stats`、`GET /doctor/tasks/priority`

2. **进入任务中心**（P2_TaskCenter）：
   - 按状态筛选：待办 / 已联系 / 已完成
   - API：`GET /doctor/tasks?status=&page=&size=`

3. **查看任务详情**（P3_TaskDetail）：
   - 查看完整任务信息、活动日志
   - 自动路由：
     - `triggerSource === 'LTC_ASSESSMENT'` → 跳转 LTC 评估页
     - `triggerSource === 'CAREGAP_FOLLOWUP'` → 跳转随访创建页

---

### 流程 2：红色任务处理（紧急/异常）

**操作步骤：**

1. 点击红色任务 → 进入 P4_TaskRedProcess
2. **选择核实方式**（电话/上门/远程）
3. **完成核查清单**（逐项勾选）
4. **记录干预措施**
5. **上传证据**（GPS 定位/照片/录音）
6. **提交完成**：
   - API：`POST /doctor/crossend/tasks/{id}/complete`
   - 系统创建 `ServiceCompletion` 记录
   - 自动推送服务确认请求到参保人端

---

### 流程 3：黄色任务处理（随访）

**操作步骤：**

1. 点击黄色任务 → 进入 P16_TaskYellowProcess
2. **派发指标上传任务**给参保人：
   - 选择指标类型（血压/血糖）
   - 设定截止时间
   - API：`POST /doctor/crossend/tasks/{id}/dispatch-upload`
3. 参保人在其端完成指标录入后，任务自动关闭

---

### 流程 4：创建随访

**操作步骤：**

1. 从居民档案或任务触发 → 进入 P19_FollowupCreate
2. **填写随访信息**：
   - 选择就诊类型
   - 选择模板名称
   - 设定截止时间
   - 可选：推送问卷至居民端（`pushToPatient` 标记）
3. **提交**：API：`POST /doctor/crossend/followup/dispatch`
4. 系统创建黄色随访任务

---

### 流程 5：创建转诊

**操作步骤：**

1. 从居民档案进入 → P20_ReferralCreate
2. **选择转诊模式**：

| 模式 | 说明 |
|------|------|
| 转诊（referral） | 标准转诊至专科 |
| 升级（escalate） | 病情升级处理 |
| 委托（delegate） | 委托其他医生处理 |

3. **填写转诊信息**：
   - 目标机构 / 科室 / 医生
   - 紧急程度：常规 / 紧急 / 危急
   - 是否红旗标记
   - 咨询方式：线下 / 远程 / 建议
   - 转诊原因
4. **提交**：API：`POST /doctor/crossend/referrals`
5. **自动通道分配**：
   - 危急 + 红旗 → 红色通道（自动匹配快速通道）
   - 紧急 → 黄色通道
   - 常规 → 绿色通道
6. 同步推送通知到参保人

---

### 流程 6：Care Gap 管理

**操作步骤：**

1. **进入 Care Gap 列表**（P24_CareGapList）
2. 查看待关闭的 Care Gap：
   - 按"逾期优先 → 到期日"排序
   - 显示：Gap 编码、名称、状态、风险等级、团队、豁免信息
   - API：`GET /doctor/care-gaps?page=&size=`
3. **处理 Care Gap**：
   - 联系居民 → 创建随访或通知
   - 文档化处理结果 → 关闭 Gap

---

### 流程 7：批量通知

**操作步骤：**

1. **进入批量通知页**（P14_BatchBlue）
2. **选择通知对象**：勾选多个签约居民
3. **配置通知内容**：
   - 选择规则 ID / 名称
   - 选择渠道（APP）
   - 编写模板内容
4. **发送**：API：`POST /doctor/batch-notify`
5. 系统为每个居民创建蓝色通知任务

---

### 流程 8：居民管理

```
居民列表 → 居民画像 → 趋势/费用/用药/检验 → 创建随访/转诊
```

**操作步骤：**

1. **浏览签约居民**（P5_ResidentList）：
   - 关键词搜索
   - 每张卡片显示：姓名、性别、年龄、风险颜色（红/黄/蓝）、慢病标签、最新血压/血糖、末次随访日期、年度费用、Care Gap 逾期数、LTC 硬触发数
   - API：`GET /doctor/residents?keyword=&page=&size=`

2. **查看居民画像**（P6_ResidentProfile）：
   - 基本信息、保险类型
   - 慢性病列表（含 ICD 编码和严重程度）
   - API：`GET /doctor/patients/{key}`

3. **查看子页面**：

| 子页面 | 内容 | API |
|--------|------|-----|
| 指标趋势（P11） | 血压/血糖时间序列 | `GET /health/{key}/vitals/{metric}` |
| 费用查看（P12） | 年度费用、近 10 次就诊明细 | `GET /doctor/patients/{key}/costs` |
| 用药管理（P13） | 药品列表、PDC 依从性评分 | `GET /doctor/patients/{key}/medications` |
| 检验报告（P18） | 检验报告历史 | `GET /health/{key}/lab-reports` |

---

### 流程 9：LTC 失能评估

**操作步骤：**

1. 接收管理员派发的 LTC 评估任务（通过 localStorage 传入）
2. **进入评估页**（P_LtcAssessment）
3. 查看申请人信息、主要失能描述
4. **进行 ADL 评估**：
   - 日常生活活动能力评分
   - 等级判定标准：
     - ADL ≥ 50 → 轻度
     - ADL 30-49 → 中度
     - ADL < 30 → 重度
   - 结合 5 项硬触发条件综合评定
5. **提交评估报告**

---

### 流程 10：工作流管理

**操作步骤：**

1. **查看个人行动方案**（P25_WorkflowManagement）：
   - 方案列表 → 方案详情 → 捆绑包 → 步骤
   - API：`GET /doctor/workflow/plans`
2. **管理步骤**：
   - 完成步骤：`POST /doctor/workflow/steps/{stepId}/complete`
   - 跳过步骤（需填写原因）：`POST /doctor/workflow/steps/{stepId}/skip`
3. **管理捆绑包**：
   - 强制关闭捆绑包（需填写原因）：`POST /doctor/workflow/bundles/{bundleId}/override-close`
4. **推进方案阶段**：
   - 更改方案阶段（需填写原因文本）：`POST /doctor/workflow/plans/{planId}/phase`
5. 所有写操作记录操作人和原因到审计日志

---

### 流程 11：消息与沟通

**操作步骤：**

1. **消息列表**（P7_MessageList）：
   - 查看所有对话（居民 + 系统通知）
   - 显示最后消息、时间戳、未读数
   - API：`GET /doctor/conversations`

2. **聊天窗口**（P10_ChatWindow）：
   - 与居民一对一聊天
   - 顶部显示居民信息栏

3. **任务跟踪**（P15_TaskTracking）：
   - 跟踪所有派发任务的完成状态
   - 查看提醒次数
   - 发送催办提醒：`POST /doctor/tasks/{id}/remind`

---

### 流程 12：绩效查看

**操作步骤：**

1. **绩效统计**（P9_PerformanceStats）：
   - 月度收入（已结算/待结算）
   - 质量评分 / 等级
   - API：`GET /doctor/performance?month=`

2. **KPI 五维度评分**：

| 维度 | 权重 | 说明 |
|------|------|------|
| A - 结果/检查 | 30% | 产出与质量检查 |
| B - Care Gap 关闭率 | 25% | Care Gap 处理效率 |
| C - 及时性 | 20% | 任务响应时效 |
| D - 随访质量 | 15% | 随访记录质量 |
| E - 满意度 | 10% | 居民满意度 |

3. **结算明细**（P17_SettlementDetail）：
   - 单条结算记录明细
   - 任务编号、类型、金额、质量评分、审计结果、证据

---

### 流程 13：个人与团队

**操作步骤：**

1. **我的主页**（P8_MeHome）：
   - 个人信息：姓名、职称、科室、专业、服务区域、机构
   - 关键指标：月收入、收入增长、关闭率、及时率、质控通过率
   - API：`GET /doctor/me`

2. **团队面板**（P22_TeamPanel）：
   - 查看团队成员：家庭医生（队长）、专科协作医生、临床药师、长护照护师
   - 显示角色、机构、专业、联系方式
   - API：`GET /doctor/team`

---

## 四、跨端任务接收机制

| localStorage Key | 来源 | 任务类型 | 自动路由 |
|------------------|------|----------|----------|
| `gryby_pending_incidents` | 护理员端（异常上报） | 红色任务 | 任务详情页 |
| `gryby_ltc_assessment_task` | 管理端（长护评估） | 黄色任务 | LTC 评估页 |
| `gryby_followup_task` | 管理端（慢病随访） | 黄色任务 | 随访创建页 |

---

## 五、体征修正操作

医生可修正已记录的体征数据，操作留有完整审计轨迹：

- **修正体征**：`PUT /doctor/vitals/{vitalId}`（需提供修正原因和新值）
- **查看修正历史**：`GET /doctor/vitals/{vitalId}/correction-history`
