# 医共体转诊与连续照护中心 — 系统设计文档 V2.1

> 日期：2026-04-15
> 状态：设计已确认，进入实施规划
> 评审历程：V1→V2（吸收7条修改）→V2.1（补6个运营缺口）
> V2.1 变更：服务优先硬规则 / 分诊权限三层 / A&G制度阀门 / 可运营目录 / 患者确认闭环 / 反操纵KPI

---

## 1. 背景与需求

### 1.1 政府反馈（2026-04-14 汇报会）

上海政府方面明确要求：**家庭医生不应直接将患者转给某个上级专家**，而应上转到一个"转诊中心"，由医共体内的专职人员进行上转和下转。

该角色的定位：
- 由医共体组织，熟悉医共体内所有专家情况
- 对内：分级诊疗的中枢环节（比家医更懂患者该找哪个专家最对口）
- 对外：帮参保人预约挂号的便捷服务
- 家医遇到需要上转的情况，交给转诊中心承接

### 1.2 政策依据

- **国家卫健委 2024 年通知**（《关于加强首诊和转诊服务 提升医疗服务连续性的通知》）：对超出本机构能力、或适合下级机构接续治疗的患者，经知情同意后，应把转诊需求上传到本机构负责转诊服务的职能部门
- **县域医共体 2024 版监测指标**：医共体内外转诊规范顺畅、做好跟踪接续、信息互通和结果互认共享

### 1.3 核心定位

**名称**：医共体转诊与连续照护中心
**不是**：专家派单中心 / 控量闸门 / 审批机构
**是**：医共体内部的服务协同部门，把转诊做成一条端到端的服务链

---

## 2. 国际经验与设计原则

### 2.1 四国模式调研摘要

| 国家/机构 | 模式 | 核心启示 | 已知陷阱 |
|---|---|---|---|
| **NHS e-RS + RMC** | 电子转诊 + 独立管理中心 | referral/booking/triage/A&G/directory 放在同一条数字链路 | RMC 容易增加 bureaucracy、削弱基层自主、让 referral 在流程中丢失 |
| **VA RCT** | 转诊协调团队 | 维护准确服务目录、院内/远程/社区选项一起呈现 | 局部试点好，全系统铺开后等待时间未明显改善 |
| **Kaiser Permanente** | 保险+医疗一体化 | EHR 自动路由、病历随转、专科结果自动回传 | 依赖高度信息化和一体化组织 |
| **UCSF eReferral** | 专科先看资料 | 补齐前置检查→再决定是否线下面诊 | 需要专科端配合，流程设计精细 |
| **澳大利亚 HealthPathways** | 本地化路径门户 | 病种级转诊路径 + 本地资源映射，96% GP 注册 | 是决策支持工具，非执行角色 |

### 2.2 七条设计原则（V1 review 后确立）

| # | 原则 | 来源 | 反面模式 |
|---|---|---|---|
| P1 | **先匹配服务，再匹配医生** | 国际共识 | 直接抢某个专家个人号 |
| P2 | **三条车道分流** | NHS direct booking | 所有人先排协调员 |
| P3 | **eConsult 是选项，不是门槛** | NHS A&G framework | 先卡住再说 |
| P4 | **服务目录 > 专家名册** | NHS/VA directory of services | 只管理专家姓名 |
| P5 | **闭环 = 可审计证据链** | CareGap 引擎一致性 | 单纯状态跳转 |
| P6 | **KPI = 转对转快能回接得住** | 国际 KPI 共识 | 把"少转"设为第一目标 |
| P7 | **Pilot 先行** | 国际铺开教训 | 全专科全人群全路径一次性上线 |

### 2.3 两条红线

1. **禁止把协调员做成审批员/拦截员** — 会伤害家医积极性
2. **禁止把成功定义成"转诊量下降"** — 会逼出推诿、假闭环和形式主义

---

## 3. 系统设计

### 3.1 角色定义与权限边界（V2.1 缺口2 修复）

#### 三层权限体系

| 层级 | 角色 | 权限范围 | 禁止行为 |
|---|---|---|---|
| **L1 临床决策** | 家庭医生 | 临床判断 + 发起转诊 + 红旗初筛 + 建议科室/专家 | — |
| **L2 流程执行** | 转诊协调员 | 路径执行、资料补齐、容量匹配、预约协调、闭环追踪、服务目录维护 | 不得改写家医核心临床结论 |
| **L3 轻临床分诊** | 有临床资质的分诊者（可选配置） | 在预设规则范围内做路径分流/补资料/转remote consult | 不得充当拒诊裁判；REJECTED 必须附理由回传家医 |

**硬约束**：L2 协调员不具备临床判断权。黄色车道分诊操作中，如果涉及临床路径变更（如 REJECTED 或 REDIRECTED），必须由 L3 角色操作，且系统强制要求填写理由并自动通知家医。

#### 转诊协调员核心职责

隶属医共体转诊中心，在管理端操作。

1. 接收家医转诊请求，快速分类进入对应车道
2. **匹配目标服务线**（一级路由对象），由服务线排班到具体医生（二级结果）
3. 为患者预约并通知（参保人端可见协调员和进度）
4. 追踪转诊进度直至可审计闭环
5. 专科完成后安排下转回社区，通知家医接续管理
6. 维护服务目录和转诊质量统计

### 3.2 三条车道流程设计

```
家庭医生发起转诊请求
        │
        ▼
┌───────────────────────────────────┐
│        路由判断（自动 + 协调员）      │
│   基于：紧急度 / 红旗条件 / 路径复杂度  │
└───────────────────────────────────┘
        │                │               │
   🟢 绿色车道        🟡 黄色车道       🔴 红色车道
   标准可预约          复杂路径          急危重/红旗
        │                │               │
  直接预约服务      轻临床分流         直达上级服务
  (direct booking)   (triage)        不进普通队列
        │                │               │
        │         ┌──────┴──────┐         │
        │         │  线下转诊    │         │
        │         │  远程会诊    │         │
        │         │  eConsult   │         │
        │         │  无需转诊    │         │
        │         └─────────────┘         │
        ▼                ▼               ▼
┌───────────────────────────────────┐
│    统一闭环追踪（CareGap 联动）      │
│  专科完成 → 摘要回传 → 基层接续       │
│  → 患者知道下一步 → CLOSED           │
└───────────────────────────────────┘
```

### 3.3 eConsult / Advice & Guidance（V2.1 缺口3 修复：制度阀门）

- 家医可选"先问专科意见"路线（referral mode = `ADVICE_GUIDANCE`）
- 专科先看资料，可能：补前置检查 / 给出管理建议 / 建议线下就诊
- 如果专科建议线下就诊 → 系统自动转正式转诊，不让家医重复填单
- **硬排除**：疑癌、卒中、危急值、明显需线下专科介入的情况不走 A&G

#### 三条制度红线（防止 A&G 变隐形门槛）

1. **A&G 使用率不得作为单独考核目标** — 不生成"A&G使用率"考核报表
2. **不得要求家医"未先走 A&G 就不得正式转诊"** — 系统中 A&G 是 optional 单选框，不是 required 前置步骤
3. **红旗/疑癌/神经急症/急性恶化自动豁免** — 系统检测到红旗标记时，A&G 选项自动置灰不可选

> 依据：NHS A&G Operational Delivery Framework 2025/26 明确 A&G 不能替代应有的急重症转诊，不应阻断后续必要 referral。英国 GP 端最强烈的反对之一就是 A&G 不应变成正式 referral 的前置门槛。

### 3.4 状态机（V2 三车道版）

```
                    ┌── 🟢 DIRECT_BOOKING ──→ SCHEDULED
                    │
PENDING ──→ ROUTING ├── 🟡 TRIAGING ──→ APPROVED ──→ SCHEDULED
                    │                  ├──→ REMOTE_CONSULT
                    │                  ├──→ ADVICE_GIVEN (无需转诊)
                    │                  └──→ REDIRECTED (改路径)
                    │
                    └── 🔴 FAST_TRACK ──→ SCHEDULED

SCHEDULED ──→ IN_PROGRESS ──→ SPECIALIST_DONE ──→ REFERRING_BACK ──→ CLOSED

CLOSED 条件（全部满足）：
  ✅ specialist_report_received
  ✅ gp_followup_scheduled OR referral_back_completed
  ✅ patient_notified
  ✅ next_step_acknowledged (V2.1: 患者/家属已确认理解下一步)
```

> **V2.1 缺口5 修复**：`patient_notified`（系统已推送）与 `next_step_acknowledged`（患者/家属已确认理解）是两个独立字段。对老人/慢病/多病共存人群，推送消息 ≠ 理解交接。`next_step_acknowledged` 可由以下方式触发：患者在参保人端点击"已知悉"、家属电话确认后协调员标记、基层随访中确认。

---

## 4. 数据模型

### 4.1 新增表：service_directory（服务目录）

```sql
CREATE TABLE service_directory (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  service_code VARCHAR(50) NOT NULL UNIQUE,    -- 如 CARDIO_CLINIC, ENDO_CHECK
  service_name VARCHAR(200) NOT NULL,          -- 心内专病门诊
  department VARCHAR(100) NOT NULL,            -- 所属科室
  hospital_name VARCHAR(200),                  -- 所属机构
  hospital_level VARCHAR(20),                  -- 三甲/二甲/社区
  
  -- 路由质量核心字段（P4 原则）
  inclusion_criteria TEXT,                     -- 纳入范围
  exclusion_criteria TEXT,                     -- 排除条件
  prerequisite_exams TEXT,                     -- 所需前置检查
  min_booking_days INT DEFAULT 3,             -- 最短可约天数
  is_remote_available BOOLEAN DEFAULT FALSE,   -- 远程可否
  duplicate_exam_rules TEXT,                   -- 重复检查规则
  report_sla_hours INT DEFAULT 48,            -- 报告回传 SLA（小时）
  supports_referral_back BOOLEAN DEFAULT TRUE, -- 是否支持下转接续
  
  -- V2.1 缺口4：可运营目录（从静态信息表升级为路由引擎）
  acceptance_rules_version VARCHAR(20),        -- 准入规则版本号（变更时递增）
  slot_release_rule TEXT,                      -- 号源释放节律和比例（JSON）
  return_to_primary_required BOOLEAN DEFAULT FALSE, -- 完成后是否必须回基层接续
  capacity_breach_policy TEXT,                 -- 满载时溢出策略（JSON: 备选服务线ID列表+规则）
  
  -- 排班与容量
  schedule_json TEXT,                          -- 排班信息（JSON）
  max_daily_slots INT,                         -- 每日可约上限
  
  -- 专家池（一个服务对应多个专家）
  specialist_pool_json TEXT,                   -- [{id, name, title, specialties}]
  
  is_active BOOLEAN DEFAULT TRUE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

### 4.2 扩展 referrals 表

```sql
ALTER TABLE referrals ADD COLUMN (
  -- 车道分流
  lane VARCHAR(20) DEFAULT 'ROUTING',          -- GREEN/YELLOW/RED
  
  -- 服务匹配（P1 原则：先服务后医生；V2.1 缺口1：服务是一级路由对象）
  target_department VARCHAR(100),              -- 目标科室（家医选择）
  target_service_id BIGINT,                    -- 匹配的服务线（FK → service_directory）★一级路由决策字段
  suggested_specialist_name VARCHAR(100),      -- 家医建议专家（纯偏好字段，不参与路由决策）
  assigned_specialist_name VARCHAR(100),       -- 最终排班专家（二级结果字段，由服务线排班产生）
  
  -- 协调员处理
  coordinator_id BIGINT,                       -- 处理协调员（FK → users）
  coordinator_note TEXT,                        -- 协调员备注
  triage_result VARCHAR(30),                   -- DIRECT_BOOKING/APPROVED/REMOTE_CONSULT/ADVICE_GIVEN/REDIRECTED/FAST_TRACKED
  
  -- 预约信息
  appointment_time DATETIME,
  appointment_location VARCHAR(200),
  
  -- eConsult / A&G
  advice_request_text TEXT,                    -- 向专科咨询的问题
  advice_response_text TEXT,                   -- 专科回复
  advice_auto_converted BOOLEAN DEFAULT FALSE, -- 是否由 A&G 自动转为正式转诊
  
  -- 闭环追踪（P5 原则）
  specialist_report_json TEXT,                 -- 专科诊疗摘要
  specialist_report_received_at DATETIME,      -- 摘要回传时间
  gp_followup_scheduled BOOLEAN DEFAULT FALSE, -- 家医接续是否已安排
  referral_back_date DATE,                     -- 下转日期
  referral_back_note TEXT,                     -- 下转备注
  patient_notified BOOLEAN DEFAULT FALSE,      -- 患者是否已通知下一步
  next_step_acknowledged BOOLEAN DEFAULT FALSE, -- V2.1: 患者/家属已确认理解下一步
  closed_at DATETIME                           -- 闭环时间
);
```

### 4.3 referrals.status 枚举扩展

```
PENDING           -- 家医已提交
ROUTING           -- 车道分类中
DIRECT_BOOKING    -- 绿色车道直接预约
TRIAGING          -- 黄色车道临床分流
FAST_TRACKED      -- 红色车道快速通道
ADVICE_REQUESTED  -- eConsult 已发出
ADVICE_GIVEN      -- 专科已回复（无需转诊）
SCHEDULED         -- 已预约
IN_PROGRESS       -- 就诊中
SPECIALIST_DONE   -- 专科完成
REFERRING_BACK    -- 下转中
CLOSED            -- 闭环完成
```

---

## 5. 前端改造

### 5.1 管理端 — 转诊中心工作台（新增模块）

| 页面 | 功能 |
|---|---|
| **工单队列** | 按车道颜色 + 紧急度排序，待处理/处理中/已完成三栏视图 |
| **工单处理** | 查看家医请求 → 车道分类 → 匹配服务 → 预约 → 备注 |
| **eConsult 管理** | A&G 请求列表，专科回复追踪，自动转换标记 |
| **服务目录管理** | CRUD 服务线信息（含纳入/排除/前置检查/SLA） |
| **闭环追踪看板** | 超时预警（摘要未回传 / 基层未接续 / 患者未通知） |
| **转诊统计仪表盘** | 核心 KPI 可视化（见 5.4） |

### 5.2 医生端 — P20_ReferralCreate 改造

**移除**：直接选择具体专家的下拉框
**改为**：
- 目标科室（必选，下拉）
- 紧急程度（必选：常规 / 优先 / 紧急 / 危急）
- 转诊原因 + 临床摘要（必填）
- 建议专家（可选，偏好字段）
- 前置选项：是否先走 eConsult / A&G
- 红旗标记（系统自动检测 + 医生可手动标记）
- 附件（检查报告等）

**提交后**：状态变为 `PENDING`，进入转诊中心工单队列

### 5.3 参保人端 — ReferralStatusPage 增强

- 显示协调员姓名和联系方式
- 状态展示更细粒度：`等待安排` → `正在匹配服务` → `已预约（时间/地点/医生）` → `就诊完成` → `报告已回传` → `已回转社区`
- 消息推送：协调员操作关键节点推送通知

### 5.4 KPI 指标体系（P6 原则）

**核心目标**：转对、转快、能回、接得住

| 指标 | 定义 | 目标值 |
|---|---|---|
| 分层预约达标率 | 按紧急度在时限内预约成功的比例 | > 90% |
| 错误路由率 | 转诊后被专科退回或重新路由的比例 | < 5% |
| 重复检查率 | 专科重复开具已有检查的比例 | < 10% |
| 专科摘要回传率 | 48 小时内回传诊疗摘要的比例 | > 85% |
| 基层接续率 | 7/14 天内家医完成接续管理的比例 | > 80% |
| 下转完成率 | 专科完成后成功下转回社区的比例 | > 70% |
| 患者体验 | 参保人对转诊服务的满意度 | > 4.0/5.0 |
| 县域内解决率 | 在医共体内部完成的转诊比例 | > 85% |

#### 反操纵指标（V2.1 缺口6：镜像监控）

| 指标 | 定义 | 预警阈值 |
|---|---|---|
| 协调员人工改路由率 | 协调员覆盖系统推荐路由的比例 | > 30% 需审查 |
| A&G 转正式转诊率 | A&G 后 7 天内被转为正式 referral 的比例 | > 60% 说明 A&G 无效 |
| 预约未到诊率 | 预约成功但患者未到诊的比例 | > 15% 需排查原因 |
| 无接续关单率 | 专科完成后 14 天内无基层接续但被关单的比例 | > 10% 疑似假闭环 |
| 热门专科集中度 | 单个专家接收转诊占该科室总量的比例 | > 50% 疑似资源寻租 |

> 统计仪表盘必须同时展示正向 KPI 和反操纵指标，不能只看正向。

---

## 6. 与现有系统的整合

### 6.1 CareGap 引擎

V40 已有的 `COMBO_CLOSURE_POST_REF`（上转回转闭环）规则无需修改核心逻辑。V2 状态机使闭环检测更精准：
- 触发点：`SPECIALIST_DONE` 时启动闭环倒计时
- 关闭条件对齐：`specialist_report_received` + `gp_followup_scheduled` + `patient_notified`
- 超时升级：与现有 CareGap 逾期机制联动

### 6.2 消息推送（S44 事件总线）

复用 Spring Event 事件总线，新增事件：
- `REFERRAL_ROUTED` — 工单已分车道
- `REFERRAL_SCHEDULED` — 已预约成功
- `REFERRAL_SPECIALIST_DONE` — 专科完成
- `REFERRAL_CLOSED` — 闭环完成

### 6.3 Navigator / HMO 绿通

现有 HMO 规则中的预约时限、Navigator、48 小时回传、7 天随访，直接沿用到转诊中心 KPI 体系。

---

## 7. Pilot 策略（P7 原则）

### 7.1 首批 4-6 个专科

| 专科 | 理由 | Mock 数据对接 |
|---|---|---|
| 心内科 | 高频，与李大爷（R3）场景直接关联 | 已有心内科李主任 |
| 内分泌科 | 高频，与王大妈（R2 糖尿病）场景直接关联 | 需新增 Mock |
| 骨科 | 高频，路径清晰 | 需新增 Mock |
| 眼科 | 糖尿病并发症筛查（与 CareGap 联动） | 需新增 Mock |
| 消化科 | 高频 | 可选 |
| 康复科 | 下转接续的典型场景（与李大爷卒中康复关联） | 可选 |

### 7.2 不做的事（Pilot 阶段）

- 不做跨医共体转诊
- 不做与外部 HIS 系统的实时对接
- 不做智能路由算法（先靠协调员人工判断）
- 不做患者选择就诊时间（先由协调员代为预约）

---

## 8. 国际参考文献

1. [NHS e-Referral Service](https://digital.nhs.uk/services/e-referral-service)
2. [NHS RMC](https://www.midlandsandlancashirecsu.nhs.uk/our-expertise/referral-management-centre/)
3. [NHS A&G Framework 2025/26](https://www.england.nhs.uk/wp-content/uploads/2025/04/advice-and-guidance-operational-delivery-framework-for-integrated-care-boards-for-2025-26.pdf)
4. [VA Referral Coordination Initiative](https://www.va.gov/louisville-health-care/stories/referral-coordination-initiative-rci/)
5. [VA Community Care Coordination](https://www.va.gov/COMMUNITYCARE/providers/Care-Coordination.asp)
6. [Kaiser Permanente Referrals](https://getcurex.com/faq/how-does-kaiser-permanente-handle-specialist-referrals)
7. [HealthPathways Australia](https://thephn.com.au/what-we-do/digital-health/healthpathways)
8. [BMC: RMC Effectiveness Study](https://bmcprimcare.biomedcentral.com/track/pdf/10.1186/s12875-016-0434-y)
9. [VA OIG Referral Report](https://www.vaoig.gov/reports/review/additional-actions-needed-fully-implement-and-assess-impact-patient-referral)
10. [CMS ACO Care Coordination Toolkit](https://www.cms.gov/priorities/innovation/files/x/aco-carecoordination-toolkit.pdf)
11. [国家卫健委：加强首诊和转诊服务通知](https://www.nhc.gov.cn/yzygj/c100068/202411/d85d3ba36c43460fa67deb333f52203b.shtml)
