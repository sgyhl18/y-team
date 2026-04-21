# S51-W3-4 · M-42 APP 消息中心去重 + M-45 派单时间冲突校验

> **决策依据**: `brainstorm-decisions.md` 第四部分 M-42 + M-45
> **执行人**: Codex
> **范围**: 后端 2 处 + 前端 2 处

---

## 1. 大白话背景

**M-42 现状问题**：APP 推送和提醒没有集中的消息中心——参保人和家医收到通知只能在各端顶部看一次，没有可查历史，也没有去重机制（同一提醒被连续推送 3 次，用户收到 3 条一样的消息）。

**M-42 修复目标**：新建 `app_messages` 表，所有推送落库后在消息中心可查。去重规则：同一 `(recipient_key, sender, topic)` 24 小时内只保留最新一条（旧条直接覆盖，非追加）。消息保留 90 天后自动过期。

**M-45 现状问题**：照护师派单没有时间冲突检测——同一照护师可能同一时间段被派两个服务，照护师只能在服务现场才发现冲突，运营效率极差。

**M-45 修复目标**：派单接口在执行前检查目标照护师在该时间段是否已有进行中工单，有冲突返回 `409 Conflict`，前端提示运营人员手动换人，不自动解决。

---

## 2. 后端改动

### 2.1 APP 消息中心（M-42）

**Flyway Migration（版本号连续递增）**：

```sql
CREATE TABLE app_messages (
    id              VARCHAR(36) PRIMARY KEY,
    recipient_key   VARCHAR(100) NOT NULL,
    sender          VARCHAR(100) NOT NULL,   -- 发送方标识（系统/家医/care_gap）
    topic           VARCHAR(100) NOT NULL,   -- 消息主题（task_reminder / care_gap_alert / ...）
    body            TEXT NOT NULL,
    created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at      DATETIME NOT NULL,       -- = created_at + 90 天，到期自动不展示
    read_at         DATETIME NULL,

    -- 去重口径：同日去重（按自然日边界，非滚动 24 小时）
    -- 含义：同一 (recipient_key, sender, topic) 同一日历天最多 1 条，覆盖而非追加
    -- ⚠️ 跨日边界注意：23:59 和 00:01 属于不同天，会产生两条记录——这是可接受的业务行为
    UNIQUE KEY uk_app_messages_dedup (recipient_key, sender, topic, DATE(created_at)),
    INDEX idx_app_messages_recipient (recipient_key, expires_at)
);
```

**消息写入服务（去重逻辑）**：

```java
// AppMessageService.java
public void upsertMessage(String recipientKey, String sender, String topic, String body) {
    // 同一 (recipient, sender, topic) 当天有记录 → 更新 body 和 created_at
    // 无记录 → 新建
    // 用 INSERT ... ON DUPLICATE KEY UPDATE 实现原子 upsert
    messageRepository.upsert(
        UUID.randomUUID().toString(),
        recipientKey,
        sender,
        topic,
        body,
        LocalDateTime.now(),
        LocalDateTime.now().plusDays(90)  // 90 天保留
    );
}
```

```sql
-- upsert 实现（JPA native query）
INSERT INTO app_messages (id, recipient_key, sender, topic, body, created_at, expires_at)
VALUES (:id, :recipientKey, :sender, :topic, :body, :createdAt, :expiresAt)
ON DUPLICATE KEY UPDATE
  id = VALUES(id),
  body = VALUES(body),
  created_at = VALUES(created_at),
  expires_at = VALUES(expires_at),
  -- 仅在 body 内容变化时重置为未读；内容相同的重复推送保留原已读状态
  -- 原理：body 引用表中旧值，VALUES(body) 引用本次插入的新值
  read_at = IF(body = VALUES(body), read_at, NULL);
```

**API 端点**：

```java
// GET /health/{personaKey}/messages?unreadOnly=false
// 返回未过期消息，按 created_at 降序
@GetMapping("/{personaKey}/messages")
public ApiResponse<List<AppMessage>> getMessages(
    @PathVariable String personaKey,
    @RequestParam(defaultValue = "false") boolean unreadOnly
) {
    List<AppMessage> messages = messageRepository.findActiveMessages(
        personaKey, LocalDateTime.now(), unreadOnly
    );
    return ApiResponse.ok(messages);
}

// PATCH /health/{personaKey}/messages/{messageId}/read
@PatchMapping("/{personaKey}/messages/{messageId}/read")
public ApiResponse<Void> markRead(
    @PathVariable String personaKey,
    @PathVariable String messageId
) {
    messageRepository.markRead(personaKey, messageId, LocalDateTime.now());
    return ApiResponse.ok(null);
}
```

**将现有推送服务接入消息中心**：在 `pushService.sendAppPush()` 后，调用 `appMessageService.upsertMessage()` 落库：

```java
// PushService.java — 现有发送方法末尾追加
appMessageService.upsertMessage(personaKey, "system", topic, message);
```

### 2.2 派单时间冲突校验（M-45）

在现有派单接口中加入冲突检测：

```java
// DispatchService.java or 派单 Controller
@PostMapping("/admin/dispatch")  // 或现有派单端点
public ApiResponse<Void> dispatch(
    @RequestBody DispatchRequest req  // { caregiverId, visitId, scheduledAt, durationMinutes }
) {
    // 检查 caregiverId 在 [scheduledAt, scheduledAt + durationMinutes] 是否有冲突
    // 冲突状态范围：ASSIGNED（已派未开始）/ PENDING_CHECKIN（待签到）/ IN_SERVICE（服务中）
    // 三者均为"已占用但未结束"，必须全部纳入，否则会出现已派单但未签到的重叠派单
    boolean hasConflict = visitRecordRepository.hasTimeConflict(
        req.getCaregiverId(),
        req.getScheduledAt(),
        req.getScheduledAt().plusMinutes(req.getDurationMinutes())
        // Repository SQL 条件：status IN ('ASSIGNED','PENDING_CHECKIN','IN_SERVICE')
        //   AND scheduled_end > :newStart AND scheduled_start < :newEnd
    );

    if (hasConflict) {
        // 返回冲突详情，前端用于提示运营换人
        String conflictingVisitId = visitRecordRepository.findConflictingVisitId(
            req.getCaregiverId(), req.getScheduledAt(), req.getScheduledAt().plusMinutes(req.getDurationMinutes())
        );
        throw new ConflictException(
            Map.of("conflict", true, "conflictingVisitId", conflictingVisitId)
        );
    }

    // 无冲突 → 正常派单
    dispatchService.assignVisit(req.getCaregiverId(), req.getVisitId(), req.getScheduledAt());
    return ApiResponse.ok(null);
}
```

```java
// ConflictException.java（HTTP 409）
@ResponseStatus(HttpStatus.CONFLICT)
public class ConflictException extends RuntimeException {
    private final Map<String, Object> details;
    // ... constructor
}
```

---

## 3. 前端改动

### 3.1 消息中心页面（M-42）

在参保人端和家医端分别增加消息中心入口和页面：

```tsx
// AppMessageCenter.tsx（复用结构，两端共用）
export default function AppMessageCenter({ personaKey }: { personaKey: string }) {
  const [messages, setMessages] = useState<AppMessageData[]>([]);
  const [unreadOnly, setUnreadOnly] = useState(false);

  useEffect(() => {
    getAppMessages(personaKey, unreadOnly).then(setMessages).catch(() => {});
  }, [personaKey, unreadOnly]);

  const handleMarkRead = async (messageId: string) => {
    await markMessageRead(personaKey, messageId);
    setMessages(prev => prev.map(m =>
      m.id === messageId ? { ...m, readAt: new Date().toISOString() } : m
    ));
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs font-black text-white">消息中心</p>
        <label className="flex items-center gap-1 text-[9px] text-slate-400">
          <input
            type="checkbox"
            checked={unreadOnly}
            onChange={e => setUnreadOnly(e.target.checked)}
            className="accent-blue-400"
          />
          只看未读
        </label>
      </div>

      {messages.length === 0 && (
        <p className="text-[10px] text-slate-500 text-center py-6">暂无消息</p>
      )}

      {messages.map(msg => (
        <div
          key={msg.id}
          onClick={() => !msg.readAt && handleMarkRead(msg.id)}
          className={`p-3 rounded-xl cursor-pointer ${
            msg.readAt ? 'bg-white/3' : 'bg-white/8 border border-blue-500/20'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <p className={`text-[10px] leading-relaxed ${msg.readAt ? 'text-slate-400' : 'text-white'}`}>
              {msg.body}
            </p>
            {!msg.readAt && (
              <span className="w-1.5 h-1.5 bg-blue-400 rounded-full mt-1 shrink-0" />
            )}
          </div>
          <p className="text-[8px] text-slate-500 mt-1">
            {formatAsMonthDay(msg.createdAt)}  {/* 复用 W1-2 的 formatAsMonthDay */}
          </p>
        </div>
      ))}
    </div>
  );
}
```

### 3.2 派单冲突提示（M-45）

在派单 UI 处处理 409 响应：

```tsx
const handleDispatch = async (caregiverId: string) => {
  try {
    await dispatchVisit({ caregiverId, visitId, scheduledAt, durationMinutes });
    onSuccess();
  } catch (error: any) {
    if (error.status === 409) {
      // 展示冲突提示，不自动处理
      setConflictWarning({
        show: true,
        conflictingVisitId: error.details?.conflictingVisitId,
      });
    } else {
      setError('派单失败，请重试');
    }
  }
};

{conflictWarning.show && (
  <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl mt-3">
    <p className="text-xs font-black text-amber-300">时间冲突</p>
    <p className="text-[9px] text-slate-300 mt-1">
      该照护师在此时段已有服务（{conflictWarning.conflictingVisitId}），请更换照护师。
    </p>
    <button
      onClick={() => setConflictWarning({ show: false })}
      className="mt-2 text-[9px] text-slate-400 underline"
    >
      重新选择
    </button>
  </div>
)}
```

---

## 4. api.ts 扩展

```typescript
export interface AppMessageData {
  id: string;
  sender: string;
  topic: string;
  body: string;
  createdAt: string;    // ISO 8601
  expiresAt: string;    // ISO 8601
  readAt: string | null;
}

export const getAppMessages = (personaKey: string, unreadOnly = false): Promise<AppMessageData[]> =>
  request<AppMessageData[]>(`/health/${personaKey}/messages?unreadOnly=${unreadOnly}`);

export const markMessageRead = (personaKey: string, messageId: string): Promise<void> =>
  request<void>(`/health/${personaKey}/messages/${messageId}/read`, { method: 'PATCH' });
```

---

## 5. 验收

- [ ] `app_messages` 表存在，含 UNIQUE KEY 去重约束
- [ ] 同一 `(recipient_key, sender, topic)` 24 小时内重复推送只保留最新条（旧条 body 被覆盖）
- [ ] 过期消息（`expires_at < now`）不出现在消息中心列表
- [ ] 点击消息后 `read_at` 被填充，未读蓝点消失
- [ ] "只看未读"筛选器有效
- [ ] 派单时间冲突返回 409，响应体含 `conflictingVisitId`
- [ ] 冲突检测覆盖 `ASSIGNED / PENDING_CHECKIN / IN_SERVICE` 三种状态（已派未结束均纳入）
- [ ] 前端显示冲突提示，不自动更换照护师（等待人工选择）
- [ ] 无冲突时派单正常执行

## 6. 工作量: 5h
