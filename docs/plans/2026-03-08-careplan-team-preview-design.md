# 护理计划 → 虚拟团队 → 照护计划书 Design Doc

## Goal
实现护理计划发布后建立执行团队、生成完整照护计划书预览并发送给参保家庭的完整业务流程。

## State Machine
```
draft(编辑服务项目)
  → [发布计划] → published(待组团队)
  → [建立执行团队] → 虚拟团队页(预填角色需求)
  → [完成返回] → published+virtualTeam(解锁预览)
  → [预览照护计划书] → PlanLetterModal
  → [发送至参保人APP] → active(已发送)
```

## Data Flow
localStorage key: `gryby_ltc_virtual_team_ctx` — 护理计划 → 虚拟团队
localStorage key: `gryby_ltc_team_result` — 虚拟团队 → 护理计划

## Architecture
- 前端 localStorage 跨页传参，无需后端改动
- LtcCarePlansPage 内嵌 PlanLetterModal（复用 LtcPlanTemplatesPage 设计但注入真实数据）
- LtcVirtualTeamsPage 新增 onNavigate prop 和 localStorage 读写
- App.tsx 仅需1行改动

## PlanStatus Extension
新增 `published` 状态（已发布·待组团队），介于 draft 和 active 之间。

## requiredRoles Derivation
- items 含 CARE/CARE+FD → primaryCare + backupCare（必填）
- items 含 NURSE → nurse（必填）
- items 含 PT → ptot（选填）
- FD/CARE+FD → familyDoctor 自动填入"张建国"

## VirtualTeamResult Interface
```ts
interface VirtualTeamResult {
  primaryCare: string;
  backupCare: string;
  nurse: string;
  ptot?: string;
  familyDoctor: string;
  confirmedAt: string;
}
```
