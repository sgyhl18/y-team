# 管理端侧边栏 IA 重设计文档 v1.0
> 日期：2026-03-01

---

## 一、背景与目标

现有管理端侧边栏存在三类问题：
1. **结构混乱**：44 个条目横跨 12 个分组，命名沿用研发内部编号（P0运营、P1扩展），分组逻辑不统一
2. **概念重复**：patients vs enrollees、工单两个入口、长护派单两个入口
3. **前后端不对齐**：家医服务中心 8 个页面全为 mock，长护全链路管控几乎无后端

**设计原则：**
- 按 5 个业务域分组，子页面按业务流程自上而下排序
- 旧页面降级而非删除（保留为子入口或工具入口）
- 本次设计分三批交付：第一批纯前端重组，第二批补家医后端，第三批补长护后端

---

## 二、新侧边栏结构（41 个条目，原 44 个）

### 参保人中心（3项）

| PageId | 标签 | 变化 |
|--------|------|------|
| `enrollees` | 参保人档案 | 主入口，保持不变 |
| `patients` | HGI评分工具 | 降级，小字/工具标签 |
| `appointments` | 预约管理 | 保持不变 |

### 家医服务中心（9项）— 按业务流程排序

| # | PageId | 标签 | 流程节点 | 变化 |
|---|--------|------|----------|------|
| 1 | `doctor-teams` | 家医团队管理 | 建团队 | 原 doctor-teams |
| 2 | `med-contracts` | 签约台账 | 定待遇 | 原位置调整 |
| 3 | `med-chronic` | 慢病名册 | 建档管病 | 原位置调整 |
| 4 | `med-workorders` | 医疗工单 | 走流程 | 合并旧 workorder |
| 5 | `med-caregap` | Care Gap看板 | 识缺口 | 原位置调整 |
| 6 | `message-push` | 消息推送 | 触达执行 | 从 P0运营 移入 |
| 7 | `med-monitoring` | 履约监控 | 管质量 | 原位置调整 |
| 8 | `med-kpi-stats` | KPI绩效 | 结算考核 | 原位置调整 |
| 9 | `med-rules` | 医疗规则 | 规则配置 | 原位置调整 |

**合并**：旧 `workorder`（P0运营→工单系统）并入 `med-workorders`，sidebar 删除 `workorder` 条目。

### 长护服务中心（10项）— 按业务流程排序

| # | PageId | 标签 | 流程节点 | 变化 |
|---|--------|------|----------|------|
| 1 | `ltc-caregivers` | 照护团队管理 | 建团队 | **新增**（补 CaregiverController 空缺） |
| 2 | `ltc-benefits` | 待遇管理 | 定待遇 | 顺序调整 |
| 3 | `ltc-applications` | 申请单管理 | 走流程 | 顺序调整 |
| 4 | `ltc-assessment` | 评估管理 | 走流程 | 顺序调整 |
| 5 | `ltc-care-plans` | 护理计划 | 走流程 | 顺序调整 |
| 6 | `ltc-virtual-teams` | 虚拟团队 | 走流程 | 顺序调整 |
| 7 | `ltc-orders` | 履约订单派单 | 执行 | 合并 ltc-dispatch |
| 8 | `ltc-fulfillment` | 履约监控 | 管质量 | 顺序调整 |
| 9 | `ltc-review` | 质控审核 | 管质量 | 顺序调整 |
| 10 | `ltc-kpi` | 绩效结算 | 结算 | 顺序调整 |

**合并**：旧 `ltc-dispatch`（长护派单）并入 `ltc-orders`，sidebar 删除 `ltc-dispatch` 条目。

### 运营看板（4项）

| PageId | 标签 | 变化 |
|--------|------|------|
| `dashboard` | 控制台总览 | 从无名分组移入 |
| `service-dashboard` | 服务驾驶舱 | 从医保驾驶舱移入 |
| `payment-ledger` | 人头费台账 | 从医保驾驶舱移入 |
| `report` | 数据报表 | 从 P1扩展 移入 |

### 项目产品配置（4项）— 新独立分组

> 城市实例专用配置，区别于平台配置的全局产品库。

| PageId | 标签 | 变化 |
|--------|------|------|
| `project-insurance` | 项目保险产品 | 原 `products`，改 pageId |
| `project-services` | 项目服务包 | **新增**（前后端都需新建） |
| `insurance-rules` | 触达规则 | 从平台配置移入此分组 |
| `audience-tags` | 人群标签库 | 从平台配置移入此分组 |

**分组逻辑**：保险产品库（平台配置）= 全局总目录；项目保险产品（项目产品配置）= 本城市启用的产品清单及本地参数。

### 平台配置（11项）— 原"系统配置"更名

| PageId | 标签 | 变化 |
|--------|------|------|
| `insurance-products` | 保险产品库 | 全局总目录，保持 |
| `service-rules` | 服务推荐规则 | 保持 |
| `pathway-tasks` | 健康任务库 | 保持 |
| `ltc-service-items` | 服务项目库 | 长护配置子组 |
| `ltc-sop-templates` | SOP模板库 | 长护配置子组 |
| `ltc-risk-rules` | 风险规则库 | 长护配置子组 |
| `ltc-plan-templates` | 照护方案规则 | 长护配置子组 |
| `ltc-kpi-rules` | KPI规则配置 | 长护配置子组 |
| `data-integration` | 数据接口台账 | 系统集成子组 |
| `device-manage` | 设备管理 | 系统集成子组 |
| `city-config` | 多城市配置 | 系统集成子组 |

---

## 三、前后端对齐现状

### 对齐状态汇总

```
✅ 已对齐（有前端有后端）
   参保人CRUD(patients) / 预约管理 / 家医团队管理 / 运营看板3个页面
   项目保险产品 / 触达规则 / 人群标签 / 保险产品库 / 服务推荐规则 / 健康任务库

⚠️ 部分对齐（后端骨架存在但不完整，或有后端无前端）
   医疗工单（AdminWorkOrderController 存在，工单类型未全覆盖）
   照护团队管理（CaregiverController 已实现，前端页面待新建）
   长护申请/派单/监控（AdminLtcDispatchController + PatientVisitController 部分覆盖）

❌ 全 mock（前端有页面，后端尚未实现）
   参保人档案详情(EnrolleeProfilePage)
   家医服务中心：签约/慢病/Care Gap/消息推送/履约监控/KPI绩效/医疗规则（7个）
   长护：待遇/评估/护理计划/虚拟团队/质控审核/绩效结算（6个）
   项目服务包（前后端双缺）/ 长护平台配置5项 / 数据报表/设备/数据接口
```

### 后端 Controller 覆盖率

| Controller | 对应前端 | 状态 |
|-----------|----------|------|
| AdminController | dashboard, appointments | ✅ |
| AdminDashboardController | service-dashboard, payment-ledger | ✅ |
| AdminPatientController | patients（HGI评分工具） | ✅ |
| AdminTeamController | doctor-teams | ✅ |
| AdminWorkOrderController | med-workorders（部分） | ⚠️ |
| AdminLtcDispatchController | ltc-orders（部分） | ⚠️ |
| CaregiverController | ltc-caregivers（待新建前端） | ⚠️ |
| PatientVisitController | ltc-fulfillment（部分） | ⚠️ |
| CommercialProductController | project-insurance | ✅ |
| InsuranceAdminController | insurance-products, insurance-rules, audience-tags, pathway-tasks | ✅ |
| ServiceRulesController | service-rules | ✅ |
| HgiController | patients（评分计算） | ✅ |
| PolicyController | insurance-products（补充） | ✅ |
| DoctorController (followup) | 无管理端覆盖 | ❌ 家医任务在医生端，管理端缺监控视图 |
| MedicalAnalysisController | 无管理端 | — 患者端功能，无需管理 |
| MedicalChatController | 无管理端 | — 患者端功能，无需管理 |
| ProfileController | 无管理端 | — 患者端自管理 |
| RecordController | 无管理端 | — 患者端自查 |
| WeeklyReportController | 无管理端 | — 患者端功能 |
| AppointmentController | appointments | ✅ |
| TaskController | pathway-tasks（配置端）| ✅ |

---

## 四、交付分批计划

### 第一批：侧边栏重组（纯前端，2-3天）

**改动文件：**
- `admin/components/Layout.tsx`：重写 `NAV_GROUPS`，5个分组，子项排序调整，添加平台配置子组分割线
- `admin/App.tsx`：
  - 新增 `AdminPage` 类型值：`'project-insurance' | 'project-services' | 'ltc-caregivers'`
  - 删除：`'workorder' | 'ltc-dispatch'`（功能并入 med-workorders 和 ltc-orders）
  - renderPage switch 对应调整
- `admin/pages/LtcCaregiversPage.tsx`：新建骨架页（对接 CaregiverController）
- `admin/pages/ProjectServicesPage.tsx`：新建占位页

**零破坏性**：旧 `WorkOrderPage`、`LtcDispatchPage` 保留代码，仅从路由中降级，逻辑迁移到 med-workorders。

### 第二批：家医服务中心后端（中等，2-3周）

**新增后端接口（`/admin/med/` 前缀）：**
- `MedContractController`：签约台账 CRUD
- `MedChronicController`：慢病名册 + 指标管理
- `MedCareGapController`：Care Gap 规则引擎 + 实例查询
- `MedMonitoringController`：履约完成率聚合
- `MedKpiController`：KPI 计算 + 团队绩效
- `MedRuleController`：医疗规则 CRUD

**前端**：现有 mock 函数替换为真实 API 调用，数据结构保持一致（api.ts 类型不变）。

### 第三批：长护全链路后端（较大，3-4周）

**新增后端接口：**
- `LtcBenefitsController`：待遇标准管理
- `LtcAssessmentController`：评估记录 + 等级判定
- `LtcCarePlanController`：护理计划 CRUD
- `LtcVirtualTeamController`：虚拟团队管理
- `LtcReviewController`：质控审核工作流
- `LtcKpiController`：照护师绩效结算

**前端**：现有 mock 替换，`ltc-caregivers` 页面对接 `CaregiverController`。

---

## 五、PageId 变更对照表

| 原 PageId | 新 PageId | 处理方式 |
|-----------|-----------|----------|
| `workorder` | — | 删除（合并进 med-workorders） |
| `ltc-dispatch` | — | 删除（合并进 ltc-orders） |
| `products` | `project-insurance` | 改名 + 移组 |
| — | `project-services` | 新增 |
| — | `ltc-caregivers` | 新增 |
| `city-config` | `city-config` | 移入平台配置→系统集成 |

---

*设计文档版本：v1.0 | 2026-03-01*
