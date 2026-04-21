# Mock 数据台账 — GRYBY 四端系统

> **创建日期**: 2026-04-07 | **更新**: 2026-04-09 v10
> **目的**: 追踪所有前端 Mock 数据，推动系统真实性建设
> **原则**: 不删 MOCK 影响演示，优先打通 API + 补种子数据

---

## 总览 v10（2026-04-09，S8A+S8B 管理端 MOCK 3→1 后）

| 端 | API 已打通 | 其中 REAL | 其中 HYBRID | 纯 MOCK（无API） | 合计 |
|---|---|---|---|---|---|
| 参保人端 | **33** | 19 | **14** | **0** | 33 |
| 医生端 | **26** | 9 | **17** | **0** | 26 |
| 照护师端 | 17 | 0 | 17 | 0 | 17 |
| 管理端 | **~79** | ~62 | **17** | **1** | ~80 |
| **合计** | **~155** | ~90 | **65** | **1** | **~156** |

**API 打通率：155/156 ≈ 99%**（v9: 98% → v10: 99%）
> 其中 REAL（无 fallback）~90 处 · HYBRID（API + fallback 兜底）65 处

**纯 MOCK 占比：1/156 < 1%**（v5: 19 → v6: 17 → v7: 15 → v8: 9 → v9: 3 → v10: 1）

**🎉 四端中三端 MOCK 归零 + 管理端仅剩 1 页 MOCK_ONLY（WcBenefitsPage，暂缓）**

**本轮变化（v9→v10）：**
- S8A：管理端 MilestoneTrackerPage MOCK_ONLY → HYBRID
  - 新增 `GET /admin/milestones/tracker` 聚合端点（实例驱动）
  - PathwayAdminFacade 聚合 pathway_enrollment + profile_tasks(source_type='pathway') + milestone_templates/steps + health_profiles
  - data.sql 补 milestone_templates(HTN 3 + DM 3) + milestone_steps(DM 6步) + li_mother 2条 pathway profile_tasks
  - `resolveDiseaseCode()` 过渡桥：PW_STROKE enrollment 兼容 HTN 实例步骤
  - MilestoneTrackerPage 列表走真实 API，drawer DISEASE_MILESTONES + 证据表格保留 fallback
  - ⚠️ 过渡方案：种子仅 3 患者 × 2 病种（vs mock 31人×14病种）
- S8B：管理端 CityConfigPage MOCK_ONLY → HYBRID（demo-only API 化）
  - 新增 `GET /admin/city-configs` 端点，AdminCityConfigService 硬编码 3 城市配置
  - 配置值与前端 CityConfigPage CITIES 常量 100% 一致
  - ⚠️ demo-only：真实配置源仍为 frontend/shared/city-configs/*.ts
  - MOCK_SYNC_LOGS 保留 mock（无后端同步机制）
- WcBenefitsPage 暂缓 — WC 子系统无后端基础设施，标记为「暂缓」

**前轮变化（v7→v8）：**
- S5A：消息模块 + 步数 MOCK_ONLY → HYBRID
- S5B：年度账单 + InBody + 医生代录 → HYBRID，参保人端 MOCK 归零

**前轮变化（v6→v7）：**
- S3：医生端 P9 绩效统计 + P17 结算明细 MOCK_ONLY → HYBRID
- S4：P17 legacy mock id 清理，净删 85 行

---

## 历史变更记录

<details>
<summary>v9（2026-04-09）S6+S7A+S7B 医生端 MOCK 归零</summary>

- S6：医生端 P21 通知预览 + P18 检验报告 + P15 任务追踪 MOCK_ONLY → HYBRID
- V63 lab_reports 表 + 3 个投影端点
- S7A：医生端 P22 团队面板 + P23 团队名片 HYBRID
- GET /doctor/team 聚合端点 + team_compositions 种子
- S7B：医生端 P14 批量蓝 HYBRID（POST /doctor/batch-notify）
- 医生端 MOCK_ONLY 归零 — 第三个全覆盖端

</details>

<details>
<summary>v8（2026-04-09）S5A+S5B 消息/步数/账单/InBody/医生代录</summary>

- S5A：消息模块 + 步数 MOCK_ONLY → HYBRID（V60 messages + 30天步数种子）
- S5B：年度账单 + InBody + 医生代录 → HYBRID（V61+V62）
- 参保人端 MOCK_ONLY 归零

</details>

<details>
<summary>v7（2026-04-09）S3 医生端 P9/P17 HYBRID + S4 P17 清理</summary>

- S3：医生端 P9 绩效统计 + P17 结算明细 MOCK_ONLY → HYBRID
- V59 doctor_settlements + doctor_quality_scores 2 表
- S4：P17 legacy mock id (s1/s2/s3/s4) 清理，净删 85 行

</details>

<details>
<summary>v6（2026-04-09）S2 照护师 P14/P15 HYBRID，照护师端 MOCK 归零</summary>

- S2：照护师 P14 个人中心 + P15 绩效详情 MOCK_ONLY → HYBRID
- V58__caregiver_profiles.sql + CaregiverProfile 实体 + GET /caregiver/me
- 照护师端全 17 页 MOCK_ONLY 归零，成为第一个纯 HYBRID+ 端

</details>

<details>
<summary>v5（2026-04-08）Step B 执行层 + Step C 三页 HYBRID</summary>

- Step B：照护师 P07/P08/P08b/P08c/P09/P10 共 6 页 MOCK_ONLY → HYBRID
- Step C：管理端 AppointmentsPage + 医生端 P8 MeHome + 照护师 P11 IncidentReport → HYBRID
- 修复：doctor_profiles 种子补入 data.sql

</details>

<details>
<summary>v4（2026-04-08）6 bug 修复 + vitals API + followup 种子</summary>

| Commit | 内容 | 影响 |
|---|---|---|
| `5de6cd3b` | 删 api.ts L1 MOCK | 参保人端开始用真实 score |
| `6ec9dc32` | 医生端 P3/P5/P6/P12/P13 接真实 API | 医生端 5 页 HARDCODE → REAL |
| `013cf8b8` | B-001 care gap 端到端管道 | 22 张表种子 + dispatch/autoClose/recalc |
| `c34d4345` | P11/P2/BloodPressure 接 API | 医生端 2 页 + 参保人 1 页 |
| `6dac9e1d` | 照护师+体检+LTC+路径种子 | 照护师/RecordsTab/PathwayPage 数据生效 |
| `e9f95f9a` | 5bug修复+P3 vitals API+followup种子 | P3真实血压血糖+3条医生任务 |

</details>

---

## 参保人端 — 详细现状（33 处）

### api.ts MOCK_ 常量（已删 5 / 剩 7）

| 常量 | 状态 |
|---|---|
| ~~`MOCK_SCORE_EXPLAIN`~~ / ~~`MOCK_TASKS`~~ / ~~`MOCK_SCORES`~~ / ~~`MOCK_POINT_ACCOUNTS`~~ / ~~`MOCK_MEMBER_GRANTS`~~ | **已删** |
| `MOCK_UPGRADE_PROGRESS` / `MOCK_POLICY_DETAIL_MAP` / `MOCK_LTC_ASSESSMENT` | L3 保留（无后端） |
| `MOCK_HELD_POLICIES` / `MOCK_INS_RECS` / `MOCK_CONTEXTUAL_SUMMARY` / `MOCK_WEEKLY_REPORT` | L2 兜底 |

### 页面/组件级

| # | 组件 | 状态 | 说明 |
|---|------|------|------|
| 1 | HealthTab | HYBRID | API已通，personaData fallback 不触发 |
| 2 | GuaranteeTabV2 | HYBRID | API已通，仍导入 MOCK_LTC_ASSESSMENT |
| 3 | RecordsTab | HYBRID | 种子已补，就医/体检/LTC 三类数据生效 |
| 4 | OverviewTabV2 | HYBRID | 导入 MOCK_INS_RECS |
| 5 | ContextualBriefCard | HYBRID | 导入 MOCK_CONTEXTUAL_SUMMARY |
| 6 | MineTab | **REAL** | |
| 7 | BloodPressurePage | HYBRID | 种子生效，MOCK_7D/30D 不触发 |
| 8 | BloodGlucosePage | HYBRID | 种子生效，MOCK_DATA 不触发 |
| 9 | DiseasePathwayPage | HYBRID | 种子生效 |
| 10 | ReferralStatusPage | HYBRID | API有，需有转诊记录才生效 |
| 11 | CareConfirmationPage | HYBRID | API有，种子可能不足 |
| 12 | StepsDetailPage | **HYBRID** | ✅ S5A getVitals(key,'steps') + 30 天种子 |
| 13 | InbodyPage | **HYBRID** | ✅ S5B getInbodyResults() + inbody_results 独立表 |
| 14 | AnnualBillPage | **HYBRID** | ✅ S5B getAnnualBill() + 4 列种子 |
| 15 | PatientChatPage | **HYBRID** | ✅ S5A getConversation() + 10 条消息种子 |
| 16-33 | 其余 18 页 | **REAL** | ManualEntry/OnlineRx/Upload/Followup/Appointment/等 |

**REAL: 19 | HYBRID: 14 | MOCK_ONLY: 0** 🎉

---

## 医生端 — 详细现状（26 页）

| 页面 | 状态 | 说明 |
|------|------|------|
| P1 Workbench | HYBRID | stats API真实，任务卡片hardcoded |
| P2 TaskCenter | HYBRID | getDoctorTasks()，MOCK_TASKS fallback |
| **P3 TaskDetail** | **REAL** | vitals API 真实血压/血糖，fallback首条 |
| P4 TaskRedProcess | **REAL** | 写入API（completeTask） |
| P5 ResidentList | HYBRID | getDoctorResidents() + FALLBACK |
| P6 ResidentProfile | HYBRID | patient API真实，tasks FALLBACK |
| P7 MessageList | **HYBRID** | ✅ S5A getDoctorConversations() + 消息种子 fallback |
| P8 MeHome | HYBRID | getDoctorMe() + hardcoded KPI fallback |
| P9 PerformanceStats | HYBRID | getDoctorPerformance() + hardcoded records/qualityDimensions fallback |
| P10 ChatWindow | **HYBRID** | ✅ S5A getConversation() + postMessage() + fallback |
| P11 IndicatorTrends | **REAL** | getPatientVitals() + ✅ S5B 新增"医生代录"底部抽屉 |
| P12 ResidentCosts | HYBRID | /patients/{key}/costs |
| P13 ResidentMeds | HYBRID | /patients/{key}/medications |
| P14 BatchBlue | **HYBRID** | ✅ S7B postBatchNotify() + getDoctorResidents() + categoryToTags TRANSITIONAL |
| P15 TaskTracking | **HYBRID** | ✅ S6 getDoctorTaskTracking() + followup_tasks 投影 |
| P16 TaskYellowProcess | **REAL** | 写入API（dispatchUpload） |
| P17 SettlementDetail | HYBRID | getDoctorSettlement() + DEFAULT_RECORD fallback |
| P18 LabReports | **HYBRID** | ✅ S6 getPatientLabReports() + V63 lab_reports 4条种子 |
| P19 FollowupCreate | **REAL** | 写入API（dispatchFollowup） |
| P20 ReferralCreate | **REAL** | 写入API（createReferral） |
| P21 ResidentNotifyPreview | **HYBRID** | ✅ S6 getDoctorNotifications() + followup_tasks 投影 |
| P22 TeamPanel | **HYBRID** | ✅ S7A getDoctorTeam() + team_compositions 聚合 |
| P23 TeamCard | **HYBRID** | ✅ S7A getDoctorTeam() + 动态 teamName/institution |
| PatientViewPage | **REAL** | |
| TaskListPage | **REAL** | |
| P_LtcAssessment | NO_DATA | localStorage |

**REAL: 9 | HYBRID: 17 | MOCK_ONLY: 0** 🎉

---

## 照护师端 — 详细现状（17 页）

| 页面 | 状态 | 说明 |
|------|------|------|
| P01 TodayTab | HYBRID | getTodayVisits() 种子生效 |
| P02 OrderList | HYBRID | getWeekVisits() 种子生效 |
| P03 OrderDetail | HYBRID | getVisitDetail() + 空数组守卫 |
| P04 CheckIn | HYBRID | getVisitDetail() |
| P05 ClientVerify | HYBRID | getVisitDetail() |
| P06 ServiceControl | HYBRID | getVisitDetail() + getCaregiverCarePlan() + visitExecutions |
| P07 ServiceItemLife | HYBRID | completeExecution/skipExecution API + MOCK_ORDER fallback |
| P08 ServiceItemClinical | HYBRID | completeExecution API + MOCK_ITEM fallback |
| P08b ServiceItemBP | HYBRID | completeExecution API + MOCK_ITEM fallback |
| P08c ServiceItemRehab | HYBRID | completeExecution API + MOCK_ITEM fallback |
| P09 CheckOut | HYBRID | completeVisit API + visitExecutions display + COMPLETED_ITEMS fallback |
| P10 OrderComplete | HYBRID | visitExecutions display + COMPLETED_ITEMS fallback |
| P11 IncidentReport | HYBRID | submitIncidentReport API + localStorage fallback |
| P12 ClientList | HYBRID | getCaregiverClients() |
| P13 ClientProfile | HYBRID | getCaregiverClients() |
| P14 MeHome | HYBRID | getCaregiverMe() profile + summaryKpi + hardcoded menu fallback |
| P15 Performance | HYBRID | getCaregiverMe() performanceKpi + INCOME/KPI/DEDUCTIONS mock 明细 |

**REAL: 0 | HYBRID: 17 | MOCK_ONLY: 0** 🎉

---

## 管理端 — 摘要（~80 页）

| 状态 | 数量 | 代表页面 |
|---|---|---|
| **REAL** | ~62 | 大部分管理页已接真实API |
| HYBRID | **17** | DashboardPage, ScoringPage, DiseaseQueuePage, LtcDispatch/Benefits/Fulfillment/Applications/Assessment, MedRulesPage, PaymentLedgerPage, MedChronicPage, MedKpiStatsPage, IncentiveSystemPage, LtcServiceItemsPage, AppointmentsPage, **MilestoneTrackerPage**(S8A), **CityConfigPage**(S8B) |
| MOCK_ONLY | **1** | WcBenefitsPage（暂缓 — WC 子系统无后端基础设施） |

---

## 数据库种子覆盖（30 张表）

| 表 | li_father | li_mother | li_main |
|---|---|---|---|
| health_profiles | 1 | 1 | 1 |
| chronic_diseases | 2 | 2 | 0 |
| **vital_measurements** | **6BP+3BG** | **4BP+4BG** | **30 steps** |
| medication_records | 1 | 2 | 0 |
| medical_visit_records | 2 | 2 | 0 |
| annual_insurance_stats | 1 | 1 | 1 |
| physical_exam_reports | 2 | 2 | 0 |
| hgi_scores | 1 | 1 | 1 |
| profile_tasks | 3+**2 pathway** | 1+**2 pathway** | 1 |
| care_gap_instances | 1(DUE) | 0 | 0 |
| care_gap_threshold_profiles | 3 profiles | - | - |
| pathway_enrollment | 1 | 2 | 0 |
| **milestone_templates** (S8A) | HTN 3 + DM 3 | — | — |
| milestone_steps | 6 HTN | **6 DM** | 0 |
| care_plans | 1 | 1 | 0 |
| care_plan_actions | 4 | 3 | 0 |
| home_visit_records | 4 | 2 | 0 |
| ltc_service_records | 3 | 0 | 0 |
| ltc_monthly_quotas | 1 | 0 | 0 |
| followup_tasks | 2(红+黄) | 1(黄) | 0 |
| visit_action_execution | 3(completed) | 0 | 0 |
| doctor_profiles (doc_main) | 1 | - | - |
| incident_reports | 运行时写入 | - | - |
| appointments | 8 | 8 | 6 |
| caregiver_profiles (cg_main) | 1 | - | - |
| doctor_settlements (doc_main) | 6 | - | - |
| doctor_quality_scores (doc_main) | 4 | - | - |
| **messages** | **6 条** | **2 条** | **2 条** |
| **inbody_results** | 0（空状态） | **1 条** | **2 条** |
| **lab_reports** (S6) | **2 条** | **2 条** | 0 |
| **pharmacists** (S7A) | 2 条 | - | - |
| **supervising_doctors** (S7A) | 2 条 | - | - |
| **care_workers** (S7A) | 2 条 | - | - |
| **team_compositions** (S7A) | 1 条 (doc_main) | - | - |

---

## 下一步打通策略 — ROI 排序

### ~~Tier 1: 照护师服务项 API~~ ✅ Step B 完成
### ~~照护师个人/绩效~~ ✅ S2 完成（照护师端 MOCK 归零）
### ~~消息/步数/账单/InBody~~ ✅ S5A+S5B 完成（参保人端 MOCK 归零）

### Tier 1: S5 收尾 — 2 个 WARN 修复

| 项目 | 改动 | 影响 |
|---|---|---|
| **P11 医生代录范围校验** | SBP 60-260, DBP 40-180, BG 1-35 校验 + 超范围提示 | 防止演示时录入极端值 |
| **P11 心率 tab 隐藏代录按钮** | `metric !== 'heart_rate'` 条件渲染代录按钮 | 避免心率代录无种子对比数据的困惑 |

### Tier 2: 提升 HYBRID → REAL（去掉 fallback，打通率直接涨）

| 业务线 | 改动 | 解锁页面 | 效果 |
|---|---|---|---|
| **照护师端 17 页去 MOCK fallback** | 种子+执行API+档案API全通，前端去 MOCK 初始化 | 17 页 HYBRID→REAL | 打通率不变但质量升级 |
| **医生端 P1/P2/P5/P6/P8 去 MOCK fallback** | followup 种子+doctor_profiles 已有 | 5 页 HYBRID→REAL | 质量升级 |
| **参保人端 5 核心组件去 fallback** | HealthTab/RecordsTab/BloodPressure/BloodGlucose/Pathway 种子已生效 | 5 处 HYBRID→REAL | 质量升级 |

> ⚠️ **风险**：去掉 fallback 后 API 挂掉 = 白屏，影响演示。建议先保 HYBRID。

### ~~Tier 3: 医生端 6 页~~ ✅ S6+S7A+S7B 完成（医生端 MOCK 归零）

### ~~Tier 3: 管理端 3 页~~ ✅ S8A+S8B 完成（管理端 MOCK 3→1）

| 页面 | 状态 | 说明 |
|---|---|---|
| ~~MilestoneTrackerPage~~ | ✅ S8A HYBRID | 实例驱动聚合（pathway_enrollment + profile_tasks），过渡方案 |
| ~~CityConfigPage~~ | ✅ S8B HYBRID | demo-only API 化，配置值 100% 一致 |
| **WcBenefitsPage** | **暂缓** | WC 子系统无后端基础设施（~15 数据类型无表无端点） |

---

## 统计

| 指标 | 数值 | 说明 |
|------|------|------|
| **API 打通率** | **155/156 ≈ 99%** | 有后端端点、能正常返回数据 |
| 　├ REAL | ~90 处 (58%) | API 直连，无 fallback |
| 　└ HYBRID | 65 处 (42%) | API 直连 + hardcoded fallback 兜底 |
| **纯 MOCK** | **1/156 < 1%** | 完全无后端端点 |

**纯 MOCK 趋势：v4: 28 → v5: 19 → v6: 17 → v7: 15 → v8: 9 → v9: 3 → v10: 1**
**🎉 四端中三端 MOCK 归零，管理端仅剩 WcBenefitsPage（暂缓）**
**API 打通率 99%，纯 MOCK 仅剩 1 页（WcBenefitsPage — WC 子系统无后端）**
