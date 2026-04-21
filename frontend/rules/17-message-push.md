# 消息推送规则规范

**管理页面**：`frontend/admin/pages/MessagePushPage.tsx`（3 Tab：短信模板/触发规则/推送历史）
**后端端点**：（暂无独立端点，待实现）

> ⚠️ 短信模板变量格式必须严格使用 `${varName}`，不得使用 `{{varName}}` 或 `%varName%` 等其他格式。

---

## 一、触发事件 TriggerEvent（8种）

| event | 中文名称 | 典型触发条件 |
|---|---|---|
| `workorder_approved` | 工单审核通过 | 工单状态变更为「已通过」 |
| `workorder_rejected` | 工单审核驳回 | 工单状态变更为「已驳回」 |
| `ltc_dispatch` | 长护工单派发 | 长护工单状态变更为「已派单」 |
| `appointment_confirmed` | 预约确认 | 预约状态变更为「已确认」 |
| `score_drop` | HGI 评分下降 | HGI 综合分下降 ≥ 5 分 |
| `task_reminder` | 任务待办提醒 | 健康路径任务临近截止 |
| `chronic_followup_due` | 慢病随访到期 | 距上次门慢特就诊 ≥ 60 天 |
| `ltc_monthly_report` | 长护月度报告 | 每月生成长护服务月报 |

---

## 二、短信模板 SmsTemplate

```typescript
interface SmsTemplate {
  id: string;
  name: string;            // 模板名称
  content: string;         // 模板内容，变量用 ${varName} 占位
  variables: string[];     // 变量名列表（用于校验和表单展示）
  usageCount: number;      // 历史使用次数
  lastUsed: string;        // 最后使用日期
}
```

### 变量格式规范

- **正确**：`${varName}`
- **错误**：`{{varName}}`、`%varName%`、`[varName]`

---

## 三、当前 5 条短信模板

### t1 — 工单通过告知

```
【HGI健康档案】您的${applicationType}申请（工单号：${orderId}）已审核通过，请登录App查看详情。
```
变量：`applicationType`、`orderId`

### t2 — 工单驳回补件

```
【HGI健康档案】您的${applicationType}申请因材料不完整被驳回，原因：${rejectReason}。请重新提交。
```
变量：`applicationType`、`rejectReason`

### t3 — 长护派单通知

```
【HGI健康档案】${caregiverName}将于${scheduledTime}上门提供${serviceType}服务，如需更改请提前联系。
```
变量：`caregiverName`、`scheduledTime`、`serviceType`

### t4 — 慢病随访提醒

```
【HGI健康档案】${patientName}，您已超过${daysSince}天未完成门慢特随访，建议本周到定点机构就诊，保持管理依从性。
```
变量：`patientName`、`daysSince`

### t5 — 预约确认通知

```
【HGI健康档案】您已成功预约${hospitalName}${department}，就诊时间：${appointmentDate} ${appointmentTime}，请按时就诊。
```
变量：`hospitalName`、`department`、`appointmentDate`、`appointmentTime`

---

## 四、触发规则 TriggerRule

```typescript
interface TriggerRule {
  id: string;
  event: TriggerEvent;     // 触发事件
  templateId: string;      // 关联 SmsTemplate.id
  condition: string;       // 触发条件描述（自由文本）
  enabled: boolean;        // 是否启用
  firedCount: number;      // 历史触发次数
}
```

### 当前 6 条触发规则

| id | event | templateId | 条件 | 状态 |
|---|---|---|---|---|
| r1 | workorder_approved | t1 | 工单状态 → 已通过 | 启用 |
| r2 | workorder_rejected | t2 | 工单状态 → 已驳回 | 启用 |
| r3 | ltc_dispatch | t3 | 长护工单状态 → 已派单 | 启用 |
| r4 | chronic_followup_due | t4 | 距上次门慢特就诊 ≥ 60 天 | 启用 |
| r5 | appointment_confirmed | t5 | 预约状态 → 已确认 | 启用 |
| r6 | score_drop | t4 | HGI 综合分下降 ≥ 5 分 | **停用** |

---

## 五、推送日志 PushLog

```typescript
interface PushLog {
  id: string;
  time: string;           // 发送时间
  recipient: string;      // 接收人姓名
  phone: string;          // 手机号（脱敏）
  templateName: string;   // 使用的模板名称
  content: string;        // 实际发送内容
  status: 'success' | 'failed' | 'pending';
}
```

---

## 六、三 Tab 职责分工

| Tab | 功能 |
|---|---|
| 短信模板 | 展示和编辑所有模板；点击编辑按钮打开 Modal 修改 content 和 variables |
| 触发规则 | 展示所有 TriggerRule；支持开关 toggle 启用/停用；显示 firedCount 和 condition |
| 推送历史 | 展示历史推送记录；支持按 recipient/templateName 搜索 |

---

## 七、禁止行为

- ❌ 不得修改变量占位符格式（必须是 `${varName}`，修改后需同步后端模板渲染逻辑）
- ❌ 不得删除已启用的触发规则（只能 toggle 停用，不能删除，防止影响正在运行的推送）
- ❌ 添加新的 TriggerEvent 类型须后端同步支持对应的事件监听
- ❌ 短信内容不得包含外链 URL（运营商审核限制）
