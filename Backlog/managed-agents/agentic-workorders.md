# Agentic Workorders

## 目标

将管理端当前“AI 智能预警”占位替换为真实的 Agentic 工单能力，避免虚增工单统计，同时保留后续接入空间。

## 触发规则

- 连续异常生命体征
  - 例如血压、血糖连续多日超过阈值
- 关键任务长期未完成
  - 例如 CareGap 长期逾期、随访连续缺失
- 服务履约异常
  - 例如 GPS 异常、证据链缺失、频繁改期
- 高风险组合事件
  - 例如高风险评分上升 + 活跃 CareGap + 最近未随访

## 数据源

- `vital_records`
- `care_gap_instances`
- `followup_tasks` / `profile_tasks`
- `doctor_settlements` / 履约证据
- `hgi_scores`
- `incident_reports`

## 预警输出结构

- `id`
- `triggeredBy`
- `personaKey`
- `patientName`
- `patientSummary`
- `urgency`
- `recommendedAction`
- `recommendedOwner`
- `createdAt`
- `sourceFacts`

## 推荐动作

- 自动生成随访工单
- 转人工审核
- 提醒责任医生
- 触发 CareGap 重评
- 触发转诊建议

## 自动派单逻辑

- 默认只生成“建议单”，不直接入正式工单池
- 高风险且规则置信度足够时，允许自动创建 `PENDING_ACCEPT` 工单
- 所有自动派单必须记录：
  - 触发规则
  - 事实依据
  - 推荐理由
  - 最终执行人

## UI 约束

- 未接入真实数据前，管理端只显示“AI 智能预警（即将上线）”
- 不得再把 AI 假工单计入总数、待接单数或加急数
- 上线后需在页面上明确区分：
  - 规则触发建议
  - 人工确认工单

## 验收标准

- 工单来源可追溯
- 触发事实可解释
- 不新增静态 mock 预警项
- 统计口径不再混入假数据
