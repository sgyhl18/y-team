# 通知规则引擎 PRD

## 目标
- 将当前硬编码通知升级为可配置、可审计、可去重的规则驱动机制
- 保持与未来统一 `rule_def` 架构兼容，避免二次迁移

## 范围
- 首期只覆盖站内系统消息
- 触发事件包含：`GAP_CLOSED`、`INCIDENT_CREATED`、`STAGE_ADVANCED`、`REFERRAL_CREATED`、`FOLLOWUP_DUE`
- 不包含短信、微信模板消息投递执行器

## 数据模型

### `notification_rules`
| 列 | 类型 | 说明 |
|---|---|---|
| id | BIGINT PK | 主键 |
| rule_code | VARCHAR(50) | 规则编码，如 `NR_GAP_CLOSED` |
| trigger_event | VARCHAR(50) | 触发事件 |
| condition_expr | TEXT | JSON 条件表达式 |
| receiver_type | VARCHAR(20) | `DOCTOR` / `PATIENT` / `ADMIN` / `CAREGIVER` |
| receiver_resolve | VARCHAR(50) | `FROM_PERSONA_DOCTOR` / `FROM_PERSONA_KEY` / `ADMIN:{institutionCode}` |
| template | TEXT | 消息模板 |
| enabled | BOOLEAN | 是否启用 |
| priority | INT | 优先级 |
| cooldown_minutes | INT | 最小发送间隔 |
| dedup_key | VARCHAR(100) | 去重键模板 |
| created_at | DATETIME | 创建时间 |
| updated_at | DATETIME | 更新时间 |

### `notification_dispatch_logs`
| 列 | 类型 | 说明 |
|---|---|---|
| id | BIGINT PK | 主键 |
| rule_code | VARCHAR(50) | 命中的规则 |
| trigger_event | VARCHAR(50) | 触发事件 |
| receiver_key | VARCHAR(50) | 接收者 |
| dedup_key | VARCHAR(100) | 渲染后的去重键 |
| content | TEXT | 实际发送内容 |
| sent_at | DATETIME | 发送时间 |
| status | VARCHAR(20) | `SENT` / `SKIPPED_DEDUP` / `SKIPPED_COOLDOWN` |
| event_context_json | TEXT | 原始事件上下文 |

## 运行机制
1. 业务事件产生 `trigger_event + event_context`
2. `NotificationRuleEngine` 加载所有启用的 `notification_rules`
3. 逐条评估 `condition_expr`
4. 命中后渲染 `dedup_key`
5. 查 24 小时内是否已发送相同 `dedup_key`
6. 检查 `cooldown_minutes`
7. 解析 receiver
8. 渲染 template
9. 调用 `SystemNotificationService.notify()`
10. 写 `notification_dispatch_logs`

## 条件表达式
- 结构：JSON
- 首期只支持等值、包含、枚举、布尔
- 示例：
```json
{
  "gap_type": ["HTN_MED_REVIEW", "DM_LAB"],
  "severity": ["中", "高"],
  "onTime": true
}
```

## receiver 解析
- `FROM_PERSONA_KEY`：直接使用 `event_context.personaKey`
- `FROM_PERSONA_DOCTOR`：`personaKey -> HealthProfile.doctorName -> doctor_profiles.doctorKey`
- `ADMIN:{institutionCode}`：拼接为 `admin:{institutionCode}`，缺省 `admin:default`

## 去重与频控
- 去重窗口默认 24h
- `dedup_key` 使用模板渲染，例如 `{personaKey}:{rule_code}:{bizDate}`
- `cooldown_minutes` 控制同一 receiver 的频次

## 与 `care_gap_rules.escalation_actions` 的关系
- `care_gap_rules` 当前已定义 `PUSH_NOTIFICATION + template`
- S22 可将其迁入 `notification_rules`
- 首期迁移策略：业务保留原字段，新增同步脚本将其映射到 `notification_rules`

## 与统一 rule_def 的兼容
- `trigger_event` 对齐未来 `event_type`
- `condition_expr` 对齐未来 `condition_json`
- `template + receiver_resolve` 可迁入未来 `rule_action`，`action_type = NOTIFY`

## 演进路线
1. S21：独立 `notification_rules`
2. S22：引入 `event_log + rule_def`
3. S23：通知、KPI、风控共用统一规则抽象
