# 管理员操作手册

> 适用角色：SUPER_ADMIN、PLATFORM_ADMIN、CITY_ADMIN、OPERATION_MANAGER、MEDICAL_ADMIN、LTC_MANAGER、LTC_STAFF、LTC_ASSESSMENT_ADMIN、LTC_SERVICE_ADMIN、LTC_ASSESSOR、LTC_QUALITY_AUDITOR、DATA_ANALYST、SERVICE_STAFF、WC_CASE_MANAGER
> 入口：`http://localhost:3000/admin.html`（PC 端为主）
> 认证方式：JWT Bearer Token + 基于角色的权限控制

---

## 一、系统概述

管理后台是 HGI 健康档案平台的运营管理中心，提供参保人管理、家医服务管理、转诊管理、长护险全生命周期管理、运营看板、产品配置、平台配置、系统集成及引擎调试等功能。系统采用左侧导航栏 + 主内容区的经典后台布局，共 70+ 页面。

---

## 二、角色权限矩阵

### 全局管理角色

| 角色 | 层级 | 数据范围 | 核心权限 |
|------|------|----------|----------|
| SUPER_ADMIN | L1 | 全局 | 全部功能 + 角色管理 |
| PLATFORM_ADMIN | L2 | 全局 | 平台配置（产品、规则、引擎），无用户管理 |
| CITY_ADMIN | L3 | 单城市 | 单城市全部管理 |
| OPERATION_MANAGER | L3 | 全局 | 运营看板、权益发放、产品运营 |
| MEDICAL_ADMIN | L3 | 全局 | 家医服务管理、Care Gap、专病队列 |
| WC_CASE_MANAGER | L3 | 全局 | 工伤康复全生命周期 |
| DATA_ANALYST | L4 | 全局 | 只读报表和看板 |
| SERVICE_STAFF | L4 | 全局 | 参保人记录查询、问题处理（只读） |

### 长护险机构角色

| 角色 | 层级 | 机构类型 | 数据范围 |
|------|------|----------|----------|
| LTC_MANAGER | L3 | 全局（NULL） | 所有机构 |
| LTC_STAFF | L4 | 全局（NULL） | 所有机构（受限写入） |
| LTC_ASSESSMENT_ADMIN | L3 | ASSESSMENT | 本机构 |
| LTC_SERVICE_ADMIN | L3 | SERVICE | 本机构 |
| LTC_ASSESSOR | L4 | ASSESSMENT | 个人任务 |
| LTC_QUALITY_AUDITOR | L4 | 全局（NULL） | 所有质控数据 |

---

## 三、导航结构（10 大模块）

| 模块 | 页面数 | 核心功能 |
|------|--------|----------|
| 参保人中心 | 2 | 参保人档案、预约管理 |
| 家医服务中心 | 9 | 团队管理、签约、工单、Care Gap、监控、KPI、规则、专病队列 |
| 转诊与连续照护中心 | 3 | 转诊工单、服务目录、统计 |
| 长护服务中心 | 10 | 照护团队、待遇、申请、评估、计划、虚拟团队、派单、履约、质控、结算 |
| 运营看板 | 3 | 人头费台账、风险调节、权益发放 |
| 项目产品配置 | 4 | 保险产品、服务包、触达规则、人群标签 |
| 平台配置 | 5 | 产品库、服务推荐规则、健康任务、HGI 评估、激励体系 |
| 长护配置 | 5 | 服务项目、SOP 模板、风险规则、照护方案、KPI 规则 |
| 系统集成 | 2 | 数据接口、多城市配置 |
| 引擎调试 | 3 | 5 引擎全景、Workflow 管理、Orchestrate 工具台 |

---

## 四、长护险全生命周期管理（核心业务流程）

### 总览

```
申请受理 → 评估管理 → 风险评定与护理计划 → 方案审核与团队组建 → 派单与履约执行 → 质控审核 → 绩效结算
```

---

### 阶段 1：申请受理

**操作角色**：LTC_STAFF、LTC_MANAGER
**页面**：`ltc-applications`（申请单管理）

**操作步骤：**

1. **查看申请列表**：
   - API：`GET /admin/ltc/applications`
   - 按状态筛选：`pending` / `supplement` / `assessing` / `approved` / `rejected`
   - 查看摘要统计：`GET /admin/ltc/applications/summary`

2. **审核申请**：
   - 规则引擎自动检查资格（`LTC_RISK_ASSESSMENT` 规则）
   - 创建申请记录，状态 `PENDING_REVIEW`，启动 48 小时 SLA 倒计时
   - 系统发送短信通知参保人

3. **处理决定**：
   - **受理**：状态变为 `ACCEPTED`，指派评估机构
   - **退回补充材料**：状态变为 `supplement`，通知参保人
   - **拒绝**：状态变为 `REJECTED`，记录原因

---

### 阶段 2：评估管理

**操作角色**：LTC_ASSESSMENT_ADMIN、LTC_ASSESSOR
**页面**：`ltc-assessment`（评估管理）

**操作步骤：**

1. **查看已受理申请**：筛选状态 `ACCEPTED`
2. **指派评估员**：
   - 选择评估机构内的评估员
   - 申请状态变为 `ASSIGNED`
   - API：`GET /admin/ltc/assessments`

3. **评估员上门评估**：
   - 评估员接受任务 → 状态 `IN_PROGRESS`
   - 进行 ADL（日常生活活动能力）评定
   - **等级判定标准**：

| ADL 分数 | 等级 |
|----------|------|
| ≥ 50 | 轻度 |
| 30 - 49 | 中度 |
| < 30 | 重度 |

   - 结合 5 项硬触发条件综合评定
   - 保存评估结果，自动生成护理计划草稿

---

### 阶段 3：风险评定与护理计划

**操作角色**：LTC_MANAGER、LTC_STAFF
**页面**：`ltc-care-plans`、`ltc-risk-rules`、`ltc-plan-templates`

**风险评定（六维度模型）：**

| 维度 | 说明 | 满分 |
|------|------|------|
| 跌倒风险 | fall | 6 |
| 误吸风险 | aspiration | 6 |
| 压疮风险 | pressure ulcer | 6 |
| 临床不稳定 | clinical | 6 |
| 管路风险 | tube | 4 |
| 行为/认知 | behavioral/cognitive | 4 |

**5 项硬触发条件（HT1-HT5）：**

| 触发器 | 条件 | 过期时间 |
|--------|------|----------|
| HT1 | 近期跌倒致骨折/颅脑损伤（30 天内） | 14 天 |
| HT2 | 误吸性肺炎/严重窒息（90 天内） | 14 天 |
| HT3 | III 期以上压疮或快速恶化 | 30 天 |
| HT4 | 生命体征严重不稳定 | 7 天 |
| HT5 | 独居 + ADL 严重依赖（Barthel ≤ 20） + 无可靠照护者 | 30 天 |

**风险等级判定：**
| 总分/条件 | 颜色 | 对应服务等级 |
|-----------|------|-------------|
| ≥ 12 或硬触发 | RED | L4_强化照护 |
| 6 - 11 | YELLOW | L3_标准照护 |
| 0 - 5 | BLUE | L2_基础照护 |

**操作步骤：**

1. **查看风险评定**：API：`GET /admin/ltc/risk-assessment/{personaKey}`
2. **人工覆写风险颜色**：
   - API：`POST /admin/ltc/risk-assessment/{id}/override`
   - 限制：RED 不可直接降为 BLUE（跨两级）
   - 覆写有过期时间，到期自动恢复
3. **护理计划生成**：
   - R 级约束检查（R0: 禁止上门、R1: 限制上门、R2: 正常）
   - 匹配服务项目库（S001-S036）
   - 匹配 SOP 模板
   - 生成草稿计划（状态 `DRAFT`）

---

### 阶段 4：方案审核与团队组建

**操作角色**：LTC_MANAGER、LTC_SERVICE_ADMIN
**页面**：`ltc-virtual-teams`、`ltc-benefits`

**操作步骤：**

1. **专员审核护理计划**：
   - 查看计划详情及 R 级约束警告
   - 调整后批准 → 状态 `APPROVED`
   - 通知参保人家属

2. **家属确认**：
   - 家属查看简化版计划
   - 确认 → 状态 `CONFIRMED`
   - 自动生成周期性派单订单（状态 `PENDING_DISPATCH`）

3. **虚拟团队组建**：
   - 查看草稿团队（状态 `DRAFT`）
   - 激活团队 → 状态 `ACTIVE`
   - 成员锁定，角色分为：主责（Primary）、备份（Backup）、专科（Specialist）
   - 短信通知团队成员

4. **待遇登记**：
   - 记录 LTC 等级、待遇标准、生效日期、下次评估日期、指定照护员
   - API：`GET /admin/ltc/benefits`

---

### 阶段 5：派单与履约执行

**操作角色**：LTC_STAFF、LTC_SERVICE_ADMIN
**页面**：`ltc-orders`、`ltc-fulfillment`、`ltc-dispatch`

**派单操作：**

1. **查看待派订单**：筛选状态 `PENDING_DISPATCH`
   - API：`GET /admin/ltc/orders`

2. **手动/批量派单**：
   - 生成上门服务：`POST /admin/ltc/dispatch/generate`
   - 指派护理员：`POST /admin/ltc/visits/{visitId}/assign`
   - 生成签到令牌：`POST /admin/ltc/visits/{visitId}/checkin-token`（1 小时有效期）
   - 订单状态变为 `ASSIGNED`

3. **护理员执行服务**（详见护理员 SOP）

4. **签到审核**：
   - 审核签到：`PATCH /admin/ltc/checkin-reviews/{reviewId}`
   - 通过（APPROVED）/ 驳回（REJECTED）

5. **履约监控**：
   - API：`GET /admin/ltc/fulfillment`
   - 查看服务记录（日期、类型、护理员、时长、基金支付、个人支付）
   - 月度额度追踪（总量、已用、剩余）

---

### 阶段 6：质控审核

**操作角色**：LTC_QUALITY_AUDITOR、LTC_MANAGER
**页面**：`ltc-review`

**5 项质控规则（系统自动检查）：**

| 规则 | 检查内容 |
|------|----------|
| GPS 精度 | 签到/签退位置偏差 < 50m |
| 照片完整性 | 服务前后照片必须存在 |
| 录音完整性 | 关键步骤必须有录音 |
| SOP 完成度 | 所有必选 SOP 步骤 100% 完成 |
| 体征合理性 | 血压/血糖在正常范围 |

**审核操作步骤：**

1. **查看待审核订单**（状态 `PENDING_REVIEW`）：
   - API：`GET /admin/ltc/review`
   - 系统自动运行 5 项质控规则，显示通过/警告/失败标记

2. **检查详情**：
   - 服务记录、GPS 轨迹、证据文件
   - 服务时长合规性（需 ≥ 计划时长的 80%）

3. **审核决定**：

| 结果 | 后续动作 |
|------|----------|
| **通过** | 状态变为 `COMPLETED`，触发 KPI 计算，通知护理员和参保人 |
| **要求补充** | 状态变为 `PENDING_SUPPLEMENT`，设 24 小时截止，通知护理员上传缺失证据 |
| **驳回** | 状态变为 `REJECTED`，KPI 扣 10 分，冻结服务费，通知 LTC 管理员 |

4. **补充审核流程**：
   - 护理员查看待补充订单（含倒计时）
   - 护理员上传补充证据 → 状态回到 `PENDING_REVIEW`
   - 审核员重新审核

---

### 阶段 7：绩效结算

**操作角色**：LTC_MANAGER、LTC_SERVICE_ADMIN
**页面**：`ltc-kpi`、`ltc-kpi-rules`

**KPI 评分规则：**

| 项目 | 分值 |
|------|------|
| 基础分 | 100 分 |
| 超时扣分 | -10 分/次 |
| 投诉扣分 | -20 分/次 |
| 缺失文档扣分 | -5 分/次 |
| 驳回扣分 | -10 分/次 |
| 锦旗加分 | +10 分/次 |
| 表扬加分 | +5 分/次 |

**操作步骤：**

1. **查看 KPI 数据**：
   - 护理员 KPI 列表：API：`GET /admin/ltc/kpi`
   - KPI 规则配置：API：`GET /admin/ltc/config/kpi/rules`

2. **KPI 申诉处理**：
   - 护理员发起申诉（状态 `PENDING_REVIEW`）
   - 管理员审核：
     - **通过**：恢复 KPI 分数，解冻服务费
     - **驳回**：维持原 KPI 分数

3. **月度结算**：
   - 查看待结算批次：按月聚合，显示总额 - 冻结金额
   - 创建结算批次：按服务机构聚合月度记录，计算应付净额
   - 确认支付 → 批次状态 `PAID`，个人记录 `SETTLED`
   - 通知护理员

---

## 五、家医服务中心管理

**操作角色**：MEDICAL_ADMIN
**页面组**：`doctor-teams`、`med-contracts`、`med-workorders`、`med-caregap`、`med-monitoring`、`med-kpi-stats`、`med-rules`、`disease-queue`、`disease-milestone`

**核心操作：**

| 页面 | 功能 |
|------|------|
| 家医团队管理 | 团队创建、成员配置（家医+专科+药师+长护） |
| 签约台账 | 签约关系管理、签约率统计 |
| 医疗工单 | 任务分配与跟踪 |
| Care Gap 看板 | Care Gap 统计与监控 |
| 履约监控 | 服务履行跟踪 |
| KPI 绩效 | 家医 KPI 五维度评分管理 |
| 医疗规则 | 规则配置（种子数据） |
| 专病队列 | 专病患者分组管理 |
| 里程碑进展 | 疾病路径里程碑跟踪 |

---

## 六、转诊与连续照护管理

**操作角色**：MEDICAL_ADMIN、OPERATION_MANAGER
**页面组**：`referral-workqueue`、`referral-services`、`referral-stats`

| 页面 | 功能 |
|------|------|
| 转诊工单 | 转诊请求管理，按通道（红/黄/绿）分类 |
| 服务目录 | 医疗服务目录维护 |
| 转诊统计 | 转诊数据分析 |

---

## 七、运营看板

**操作角色**：OPERATION_MANAGER、DATA_ANALYST
**页面组**：`payment-ledger`、`capitation-risk`、`benefit-grants`

| 页面 | 功能 |
|------|------|
| 人头费台账 | 按人头付费的台账管理 |
| 签约人头费风险调节 | 风险调节系数计算（模拟数据） |
| 权益发放台账 | 权益发放记录管理 |

---

## 八、配置管理

### 项目产品配置

| 页面 | 功能 |
|------|------|
| 项目保险产品 | 项目级保险产品配置 |
| 项目服务包 | 服务包定义 |
| 触达规则 | 居民触达规则配置 |
| 人群标签库 | 人群标签定义与管理 |

### 平台配置

| 页面 | 功能 |
|------|------|
| 保险产品库 | 全平台保险产品主库 |
| 服务推荐规则 | 个性化推荐规则（7 个场景） |
| 健康任务库 | 健康管理任务定义（4 路径 12 任务） |
| HGI 评估与激励 | HGI 评分算法配置（M1-M4 模块） |
| 激励体系配置 | 激励规则与权益配置 |

### 长护配置

| 页面 | 功能 |
|------|------|
| 服务项目库 | 长护服务项目定义（S001-S036） |
| SOP 模板库 | 服务 SOP 标准流程模板 |
| 风险规则库 | 风险评定规则（6 维度 + 5 硬触发） |
| 照护方案规则 | 护理计划模板与附加规则 |
| KPI 规则配置 | KPI 评分规则与抽样策略 |

---

## 九、系统集成

| 页面 | 功能 |
|------|------|
| 数据接口台账 | 外部数据接口注册与管理 |
| 多城市配置 | 上海/北京/益阳多城市参数差异化配置 |

---

## 十、引擎调试

| 页面 | 功能 |
|------|------|
| 5 引擎全景 | CFE → 分层 → Care Gap → 路径 → 任务引擎全链路视图 |
| Workflow 管理 | 工作流实例管理 |
| Orchestrate 工具台 | 引擎编排调试工具 |

**5 引擎流水线**：
```
CFE（理赔特征提取） → 分层引擎（L0-L5 人群分层） → Care Gap 引擎 → 路径引擎 → 任务引擎
```

---

## 十一、工伤康复管理（试点隐藏）

> 当前版本此模块在导航中隐藏（`[PILOT-HIDDEN]`），包含完整但未开放的功能：工伤档案、申请管理、评估、随访、派单、KPI、团队、待遇、照护计划、虚拟团队、履约、审核等。

---

## 十二、注意事项

- 所有管理操作均受角色权限控制，数据范围与角色层级绑定
- LTC 全生命周期涉及多个角色协作，需严格按流程操作
- 质控审核的 5 项规则为系统自动检查，人工审核在此基础上判断
- KPI 结算按月度批次处理，支持护理员申诉
- 多城市配置需注意参数差异化（医保政策差异）
- 引擎调试仅用于开发/测试环境，生产环境建议关闭
