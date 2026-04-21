# S51-W2-2 · D-26 PDC 用药来源透明化 + D-13 任务自动升级与提醒

> **决策依据**: `brainstorm-decisions.md` 第二部分 D-26 + 第三部分 D-13
> **规则文档**: `frontend/rules/01-hgi-h-score.md`（M3_PDC 定义）、`frontend/rules/17-message-push.md`（推送模板）
> **执行人**: Codex
> **范围**: 后端 2 个改动 + 前端 2 处改动

---

## 1. 大白话背景

**D-26 现状问题**：家医端居民档案"用药清单"显示药品名称，但每条数据从哪里来完全不透明——可能是处方系统同步的，可能是家医代录的，也可能是参保人自己报的。PDC（用药依从率）是 CMS Star Rating 核心指标，定义是"处方天数覆盖/观察天数"，但现在用户自报数据和客观处方数据混在一起，导致 PDC 分值可信度存疑。

**D-26 修复目标**：用药清单每条记录增加数据来源标签（`结算 | 配药 | 医生补充 | 用户自报`）。自报数据**仅作补充展示**，不影响 PDC 分值计算（PDC 只算处方+配药+结算的客观数据）。

**D-13 现状问题**：任务到了 `DUE` 截止日期后，没有自动升级机制——仍然停在"待完成"状态，家医看不出哪些是真正逾期的。"一键提醒"只发 APP 推送，如果参保人 30 分钟没看 APP，提醒就石沉大海。

**D-13 修复目标**：后端定时器每小时检查一次，`DUE` 且已超截止日期 → 自动升级为 `OVERDUE`（无需人工审批）。一键提醒：APP 推送优先，30 分钟无回执自动 SMS fallback。

---

## 2. 后端改动

### 2.1 用药来源字段（D-26）

**`GET /health/{personaKey}/medications`** 返回的每条记录增加 `source` 字段：

```java
// MedicationRecord DTO 新增字段
// 来源枚举（值与前端展示标签对应，Codex 确认现有 medication 相关表的实际字段名）
public enum MedSource {
    SETTLEMENT,    // 结算: 医保结算记录 → 最可信
    DISPENSED,     // 配药: 药房配药记录
    DOCTOR_ENTRY,  // 医生补充: 家医代录
    USER_REPORT    // 用户自报: 参保人手动添加
}

private MedSource source;

// PDC 计算只采用 SETTLEMENT + DISPENSED（客观数据）
// DOCTOR_ENTRY 和 USER_REPORT 均不进入 PDC 分子/分母，仅作展示
// ⚠️ 特别注意：DOCTOR_ENTRY 也必须排除 —— 代录数据与处方记录是两回事，混入会虚高 PDC 值
```

**PDC 分值查询接口**（已有或新增 `GET /health/{personaKey}/pdc-score`）：
```java
// 返回时附带数据来源说明
public record PdcScoreResponse(
    double pdcRatio,              // 处方覆盖率 0.0-1.0
    List<String> includedSources, // 实际参与计算的来源枚举列表
    String calculationNote        // "计算口径：结算+配药客观记录，不含医生代录和用户自报"
)
```

### 2.2 任务自动升级 + 提醒 Fallback（D-13）

**定时升级（已有 Scheduler 骨架，在 HgiSnapshotScheduler 同文件或新建）**：

```java
// TaskAutoUpgradeScheduler.java
@Scheduled(cron = "0 5 * * * *")   // 每小时第 5 分钟执行，避开整点峰值
public void autoUpgradeOverdueTasks() {
    LocalDateTime now = LocalDateTime.now();
    // 找到所有 DUE 且 due_date < now 的任务
    List<PathwayTask> overdue = taskRepo.findByStatusAndDueDateBefore("DUE", now);
    overdue.forEach(task -> {
        task.setStatus("OVERDUE");
        task.setUpdatedAt(now);
        taskRepo.save(task);
        // 发布事件供 NotificationService 消费
        eventPublisher.publishEvent(new TaskOverdueEvent(task));
    });
    log.info("Auto-upgraded {} tasks to OVERDUE", overdue.size());
}
```

**一键提醒 + SMS fallback**

> ⚠️ **设计变更**：放弃 Redis 扫描方案——Redis key 无持久化保证，推送链路断电即丢失，运营无法追查已发/未发状态。  
> 改为 **`reminder_delivery_log` 数据库表**记录推送状态，Scheduler 查表驱动 fallback。

**Flyway Migration（版本号 Codex 确认后连续递增）**：

```sql
CREATE TABLE reminder_delivery_log (
    id              VARCHAR(36) PRIMARY KEY,
    task_id         VARCHAR(36) NOT NULL,
    persona_key     VARCHAR(100) NOT NULL,
    channel         VARCHAR(20) NOT NULL,        -- 'APP' | 'SMS'
    sent_at         DATETIME NOT NULL,
    acknowledged_at DATETIME,                    -- APP 回执时间，NULL = 未读
    created_at      DATETIME DEFAULT NOW(),
    INDEX idx_reminder_pending (channel, sent_at, acknowledged_at)
);
```

```java
// TaskReminderService.java
public void sendReminder(String taskId, String personaKey) {
    // Step 1: APP 推送（复用 S44 Spring Event Bus 骨架）
    pushService.sendAppPush(personaKey, buildReminderPayload(taskId));

    // Step 2: 落库记录（P2 只增审计原则 — append-only）
    reminderLogRepo.save(ReminderDeliveryLog.builder()
        .id(UUID.randomUUID().toString())
        .taskId(taskId)
        .personaKey(personaKey)
        .channel("APP")
        .sentAt(LocalDateTime.now())
        .build()
    );
}

// 每 5 分钟查表，找超过 30 分钟未 ack 的 APP 推送 → SMS fallback
@Scheduled(cron = "0 */5 * * * *")
public void checkAndFallbackToSms() {
    LocalDateTime cutoff = LocalDateTime.now().minusMinutes(30);
    List<ReminderDeliveryLog> pending = reminderLogRepo
        .findByChannelAndSentAtBeforeAndAcknowledgedAtIsNull("APP", cutoff);

    pending.forEach(log -> {
        smsService.send(log.getPersonaKey(), buildSmsPayload(log.getTaskId()));
        // 追加一条 SMS 记录（不修改原 APP 记录，保持只增审计）
        reminderLogRepo.save(ReminderDeliveryLog.builder()
            .id(UUID.randomUUID().toString())
            .taskId(log.getTaskId())
            .personaKey(log.getPersonaKey())
            .channel("SMS")
            .sentAt(LocalDateTime.now())
            .build()
        );
    });
}
```

**APP 回执接口**（参保人端 APP 打开任务详情时调用）：
```java
// POST /tasks/{taskId}/reminder-ack
// 将对应 APP 推送记录的 acknowledged_at 设为当前时间
reminderLogRepo.findLatestAppLogByTaskId(taskId)
    .ifPresent(log -> { log.setAcknowledgedAt(LocalDateTime.now()); reminderLogRepo.save(log); });
```

---

## 3. 前端改动

### 3.1 `frontend/doctor/components/ResidentMeds.tsx`（D-26）

在用药清单每行右侧增加数据来源 badge：

```tsx
const SOURCE_LABELS: Record<string, { label: string; cls: string }> = {
  SETTLEMENT:   { label: '结算',    cls: 'bg-emerald-500/20 text-emerald-300' },
  DISPENSED:    { label: '配药',    cls: 'bg-blue-500/20 text-blue-300' },
  DOCTOR_ENTRY: { label: '医生补充', cls: 'bg-amber-500/20 text-amber-300' },
  USER_REPORT:  { label: '用户自报', cls: 'bg-slate-500/20 text-slate-400' },
};

{/* 每行末尾 */}
{med.source && SOURCE_LABELS[med.source] && (
  <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded ml-2 ${SOURCE_LABELS[med.source].cls}`}>
    {SOURCE_LABELS[med.source].label}
  </span>
)}
{(med.source === 'USER_REPORT' || med.source === 'DOCTOR_ENTRY') && (
  <span className="text-[8px] text-slate-500 ml-1">仅展示</span>
)}
```

PDC 区域增加口径说明：

```tsx
{pdcData?.calculationNote && (
  <p className="text-[8px] text-slate-500 mt-1">{pdcData.calculationNote}</p>
)}
```

### 3.2 家医端任务列表 — OVERDUE 视觉区分（D-13）

在任务状态 badge 处增加 `OVERDUE` 样式（不同于 `DUE`）：

```tsx
// 扩展现有状态映射
const STATUS_CONFIG = {
  DUE:      { label: '待完成', cls: 'bg-amber-500/20 text-amber-300' },
  OVERDUE:  { label: '已逾期', cls: 'bg-red-500/30 text-red-300 animate-pulse' },  // 红色闪烁
  COMPLETED:{ label: '已完成', cls: 'bg-emerald-500/20 text-emerald-300' },
  PENDING:  { label: '待开始', cls: 'bg-slate-500/20 text-slate-400' },
};
```

"一键提醒"按钮点击后显示发送状态：

```tsx
const [reminderState, setReminderState] = useState<'idle'|'sending'|'sent'>('idle');

const handleRemind = async () => {
  setReminderState('sending');
  try {
    await sendTaskReminder(taskId);
    setReminderState('sent');
    // 3 秒后恢复
    setTimeout(() => setReminderState('idle'), 3000);
  } catch {
    setReminderState('idle');
  }
};

{/* 按钮文案 */}
{ reminderState === 'idle' && '一键提醒' }
{ reminderState === 'sending' && '发送中...' }
{ reminderState === 'sent' && '已发送 · 30分钟未回执自动短信' }
```

---

## 4. api.ts 扩展

```typescript
// 用药来源枚举
export type MedSource = 'SETTLEMENT' | 'DISPENSED' | 'DOCTOR_ENTRY' | 'USER_REPORT';

export interface MedicationRecord {
  medicationName: string;
  dosage: string;
  frequency: string;
  source?: MedSource;        // D-26 新增
  startDate: string;
  endDate?: string;
}

export interface PdcScoreData {
  pdcRatio: number;
  includedSources: MedSource[];
  calculationNote: string;
}

export const getPdcScore = (personaKey: string): Promise<PdcScoreData> =>
  request<PdcScoreData>(`/health/${personaKey}/pdc-score`);

// 任务提醒
export const sendTaskReminder = (taskId: string): Promise<void> =>
  request<void>(`/tasks/${taskId}/remind`, { method: 'POST' });
```

---

## 5. 验收

- [ ] `li_father` 用药清单中，结算来源药品显示绿色"结算"标签
- [ ] 用户自报来源药品显示灰色"用户自报"+ "仅展示"说明
- [ ] 医生代录来源药品显示"医生补充"+ "仅展示"说明
- [ ] PDC 分数下方显示计算口径说明："计算口径：结算+配药客观记录，不含医生代录和用户自报"
- [ ] `DUE` 状态且超截止日期的任务，1 小时内自动升级为 `OVERDUE`
- [ ] `OVERDUE` 任务在家医端任务列表显示红色"已逾期"标签
- [ ] "一键提醒"点击后按钮变为"已发送 · 30分钟未回执自动短信"
- [ ] `reminder_delivery_log` 表存在（Flyway migration 执行成功）
- [ ] 一键提醒后 `reminder_delivery_log` 新增一条 `channel='APP'` 记录
- [ ] APP 推送 30 分钟无回执后，Scheduler 自动追加 `channel='SMS'` 记录并发送短信（日志可见）
- [ ] `reminder_delivery_log` 历史记录不被修改（APP 记录不被覆盖，仅追加 SMS 记录）
- [ ] 未配置 `source` 字段的旧数据不报错（`?.source` 可选链）

## 6. 工作量: 5h
