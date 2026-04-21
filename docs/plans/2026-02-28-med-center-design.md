# 医疗服务管理中心 设计文档 v1.0

**日期：** 2026-02-28
**范围：** MVP A版 — 签约+HTN/DM慢病+工单+Care Gap+KPI

---

## 目标

在现有 admin-frontend 上扩展医疗服务管理中心，覆盖：签约台账、慢病名册、医疗工单、Care Gap看板、履约监控、KPI绩效、医疗规则配置 共 7 个新页面。

## 架构

沿用现有 `App.tsx + Sidebar(PageId) + pages/` 模式，不引入路由库。Sidebar 改为两段式分组（基础管理 / 医疗服务中心）。api.ts 扩展新类型和函数，后端未就绪时自动 fallback 到 mock 数据。

## 技术栈

React 18 + TypeScript + Tailwind CSS + Recharts + lucide-react，与现有栈完全一致。

---

## 页面列表

| PageId | 中文名 | 核心交互 |
|--------|--------|----------|
| `med-contracts` | 签约台账 | 列表+筛选+状态徽章+详情面板 |
| `med-chronic` | 慢病名册 | HTN/DM Tab+风险颜色+Care Gap进度+批量生单 |
| `med-workorders` | 医疗工单 | 列表+类型Tab+侧拉详情抽屉 |
| `med-caregap` | Care Gap看板 | 指标卡+逾期列表+关闭趋势图 |
| `med-monitoring` | 履约监控 | 今日看板+SLA进度条+异常告警列表 |
| `med-kpi` | KPI绩效 | 团队/个人切换+指标卡+下钻表格 |
| `med-rules` | 医疗规则配置 | Care Gap规则CRUD+KPI口径切换+工单SOP |

## API 策略

- 复用现有：`/admin/patients`、`/admin/doctors`、`/admin/stats/overview`
- 新增接口均在 `api.ts` 添加对应函数，后端未就绪时 catch 后返回 mock 数据
- 新接口前缀：`/admin/med/...`

## 并发开发分组

- **主线程**：Sidebar分组 + App.tsx扩展 + api.ts类型定义
- **Agent 1**：MedContracts + MedChronic
- **Agent 2**：MedWorkOrders（列表+抽屉）
- **Agent 3**：MedCareGap + MedMonitoring
- **Agent 4**：MedKPI + MedRules
