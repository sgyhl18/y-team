# S5A: 消息 + 步数 MOCK_ONLY → HYBRID

## Context

S4（`d9305e22`）完成 P17 legacy mock id 清理。
S5 拆分为两批：
- **S5A（本轮）**：消息模块（3 页）+ 步数（1 页）
- **S5B（下一轮）**：年度账单（1 页）+ InBody（1 页，独立 inbody_results 表）

| 模块 | 解锁页面 | 端 |
|---|---|---|
| 消息 | PatientChatPage + P7 MessageList + P10 ChatWindow | 参保人 + 医生 |
| 步数 | StepsDetailPage | 参保人 |

完成后 MOCK_ONLY: 15 → 11，API 打通率 90% → 93%。

> **定位说明**：本轮是"HYBRID 接口化"——建立数据模型 + API 端点 + 种子演示数据，
> **不是**真实数据对接。微信步数/即时通讯均为未来真实数据源。

---

## 架构约束

1. **HYBRID 模式不变**：try API → catch console.warn('[HYBRID fallback] ...') → 保留原 hardcoded 数据
2. **不删任何 mock 数据**：hardcoded 数据保留在组件内作为 fallback
3. **消息表必须有 conversation_key**：P7 列表页按对话聚合需要此字段
4. **会话归属约束**：sender_key 必须是 conversation_key 的两端之一，MessageService 层校验
5. **步数已有种子**：V2 migration 已有 li_main 5 条 steps 数据 + getVitals API 已通

---

## Phase 1: 后端 — 消息模块（V60）

### S5A-1a. 新建 messages 表

**新建**：`backend/src/main/resources/db/migration/V60__messages.sql`

```sql
CREATE TABLE messages (
  id                BIGINT AUTO_INCREMENT PRIMARY KEY,
  conversation_key  VARCHAR(100) NOT NULL,  -- 'doc_main:li_father' 格式
  sender_type       VARCHAR(10)  NOT NULL,  -- DOCTOR / PATIENT
  sender_key        VARCHAR(50)  NOT NULL,  -- doc_main / li_father
  receiver_key      VARCHAR(50)  NOT NULL,
  message_type      VARCHAR(20)  NOT NULL DEFAULT 'TEXT',  -- TEXT / SYSTEM / TASK
  content           TEXT         NOT NULL,
  task_id           BIGINT,                 -- 关联 followup_tasks.id（可选）
  status            VARCHAR(20)  NOT NULL DEFAULT 'SENT',  -- SENT / DELIVERED / READ
  read_at           DATETIME,
  created_at        DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_messages_conv ON messages(conversation_key, created_at);
CREATE INDEX idx_messages_receiver ON messages(receiver_key, status);
```

### S5A-1b. Message 实体 + Repository

**新建**：`backend/src/main/java/com/hgi/healtharchive/domain/followup/Message.java`

```java
@Entity
@Table(name = "messages")
@Getter @Setter @NoArgsConstructor
public class Message {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String conversationKey;
    private String senderType;    // DOCTOR / PATIENT
    private String senderKey;
    private String receiverKey;
    private String messageType;   // TEXT / SYSTEM / TASK
    private String content;
    private Long taskId;
    private String status;        // SENT / DELIVERED / READ
    private LocalDateTime readAt;
    private LocalDateTime createdAt;
}
```

**新建**：`backend/src/main/java/com/hgi/healtharchive/domain/followup/MessageRepository.java`

```java
public interface MessageRepository extends JpaRepository<Message, Long> {
    /** 单个对话的消息列表 */
    List<Message> findByConversationKeyOrderByCreatedAtAsc(String conversationKey);

    /** 医生的对话列表（按对话分组取最新一条） — 用 native query */
    @Query(value = "SELECT m.* FROM messages m INNER JOIN " +
        "(SELECT conversation_key, MAX(created_at) as max_at FROM messages GROUP BY conversation_key) latest " +
        "ON m.conversation_key = latest.conversation_key AND m.created_at = latest.max_at " +
        "WHERE m.conversation_key LIKE CONCAT(:doctorKey, ':%') " +
        "ORDER BY m.created_at DESC", nativeQuery = true)
    List<Message> findLatestPerConversation(@Param("doctorKey") String doctorKey);

    /** 统计未读数 */
    long countByReceiverKeyAndStatus(String receiverKey, String status);

    /** 按对话统计未读数 */
    long countByConversationKeyAndReceiverKeyAndStatus(String conversationKey, String receiverKey, String status);
}
```

### S5A-1c. MessageService（含会话归属校验）

**新建**：`backend/src/main/java/com/hgi/healtharchive/domain/followup/MessageService.java`

```java
@Service
@RequiredArgsConstructor
public class MessageService {
    private final MessageRepository messageRepo;

    /** 获取对话消息列表 */
    public List<Map<String, Object>> getConversation(String conversationKey) {
        return messageRepo.findByConversationKeyOrderByCreatedAtAsc(conversationKey)
            .stream().map(this::mapMessage).collect(Collectors.toList());
    }

    /** 获取医生的对话列表（P7） */
    public List<Map<String, Object>> getDoctorConversations(String doctorKey) {
        List<Message> latest = messageRepo.findLatestPerConversation(doctorKey);
        return latest.stream().map(m -> {
            Map<String, Object> conv = new LinkedHashMap<>();
            conv.put("conversationKey", m.getConversationKey());
            conv.put("residentKey", m.getReceiverKey().equals(doctorKey) ? m.getSenderKey() : m.getReceiverKey());
            conv.put("lastMessage", m.getContent());
            conv.put("lastMessageAt", m.getCreatedAt());
            conv.put("unreadCount", messageRepo.countByConversationKeyAndReceiverKeyAndStatus(
                m.getConversationKey(), doctorKey, "SENT"));
            return conv;
        }).collect(Collectors.toList());
    }

    /** 发送消息（含会话归属校验） */
    public Map<String, Object> sendMessage(String conversationKey, String senderType,
                                           String senderKey, String receiverKey,
                                           String content, String messageType) {
        // 会话归属校验：sender_key 必须是 conversation_key 的两端之一
        String[] parts = conversationKey.split(":", 2);
        if (parts.length != 2 || (!senderKey.equals(parts[0]) && !senderKey.equals(parts[1]))) {
            throw new IllegalArgumentException("sender_key must be one of the conversation participants");
        }

        Message msg = new Message();
        msg.setConversationKey(conversationKey);
        msg.setSenderType(senderType);
        msg.setSenderKey(senderKey);
        msg.setReceiverKey(receiverKey);
        msg.setContent(content);
        msg.setMessageType(messageType != null ? messageType : "TEXT");
        msg.setStatus("SENT");
        msg.setCreatedAt(LocalDateTime.now());
        return mapMessage(messageRepo.save(msg));
    }

    /** 标记已读 */
    public void markRead(String conversationKey, String readerKey) {
        List<Message> unread = messageRepo.findByConversationKeyOrderByCreatedAtAsc(conversationKey)
            .stream().filter(m -> m.getReceiverKey().equals(readerKey) && "SENT".equals(m.getStatus()))
            .collect(Collectors.toList());
        unread.forEach(m -> { m.setStatus("READ"); m.setReadAt(LocalDateTime.now()); });
        messageRepo.saveAll(unread);
    }

    private Map<String, Object> mapMessage(Message m) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", m.getId());
        map.put("conversationKey", m.getConversationKey());
        map.put("senderType", m.getSenderType());
        map.put("senderKey", m.getSenderKey());
        map.put("receiverKey", m.getReceiverKey());
        map.put("messageType", m.getMessageType());
        map.put("content", m.getContent());
        map.put("taskId", m.getTaskId());
        map.put("status", m.getStatus());
        map.put("readAt", m.getReadAt());
        map.put("createdAt", m.getCreatedAt());
        return map;
    }
}
```

### S5A-1d. MessageController

**新建**：`backend/src/main/java/com/hgi/healtharchive/domain/followup/MessageController.java`

```java
@RestController
@RequestMapping("/messages")
@RequiredArgsConstructor
public class MessageController {

    private final MessageService messageService;

    /** 获取对话消息列表 — 参保人和医生共用 */
    @GetMapping("/{conversationKey}")
    public ApiResponse<List<Map<String, Object>>> getConversation(
            @PathVariable String conversationKey) {
        return ApiResponse.ok(messageService.getConversation(conversationKey));
    }

    /** 发送消息 */
    @PostMapping("/{conversationKey}")
    public ApiResponse<Map<String, Object>> sendMessage(
            @PathVariable String conversationKey,
            @RequestBody Map<String, String> body) {
        return ApiResponse.ok(messageService.sendMessage(
            conversationKey,
            body.get("senderType"),
            body.get("senderKey"),
            body.get("receiverKey"),
            body.get("content"),
            body.getOrDefault("messageType", "TEXT")
        ));
    }

    /** 标记对话已读 */
    @PatchMapping("/{conversationKey}/read")
    public ApiResponse<Void> markRead(
            @PathVariable String conversationKey,
            @RequestParam String readerKey) {
        messageService.markRead(conversationKey, readerKey);
        return ApiResponse.ok(null);
    }
}
```

**医生端对话列表**在 DoctorController 中新增：

```java
@GetMapping("/conversations")
public ApiResponse<List<Map<String, Object>>> getConversations(Authentication auth) {
    return ApiResponse.ok(messageService.getDoctorConversations(doctorKey(auth)));
}
```

**注意**：DoctorController 需注入 MessageService，加到构造函数参数。

### S5A-1e. 消息种子数据

在 `data.sql` 末尾追加：

```sql
-- === messages (demo conversations) ===
-- ⚠️ DEMO SEED: 未来真实来源 = 即时通讯服务（WebSocket）
INSERT INTO messages (conversation_key, sender_type, sender_key, receiver_key, message_type, content, status, created_at) VALUES
('doc_main:li_father', 'DOCTOR', 'doc_main', 'li_father', 'TEXT', '您好！我是您的家庭医生张建国，请问有什么可以帮助您的？', 'READ', '2024-02-25 09:00:00'),
('doc_main:li_father', 'DOCTOR', 'doc_main', 'li_father', 'TEXT', '注意到您近期血压偏高，建议按时服药，饮食清淡，减少食盐摄入。如有不适请及时联系我。', 'READ', '2024-02-25 09:01:00'),
('doc_main:li_father', 'PATIENT', 'li_father', 'doc_main', 'TEXT', '医生，我刚才量血压165，头有点晕，要紧吗？', 'SENT', '2024-02-25 10:25:00'),
('doc_main:li_father', 'DOCTOR', 'doc_main', 'li_father', 'TEXT', '王大爷，您先坐下休息，深呼吸。刚才有没有吃过降压药？', 'READ', '2024-02-25 10:26:00'),
('doc_main:li_father', 'PATIENT', 'li_father', 'doc_main', 'TEXT', '还没吃，今天早上忘了。', 'SENT', '2024-02-25 10:27:00'),
('doc_main:li_father', 'DOCTOR', 'doc_main', 'li_father', 'TASK', '请上传明日空腹血糖数值', 'READ', '2024-02-25 10:28:00'),
('doc_main:li_mother', 'DOCTOR', 'doc_main', 'li_mother', 'TEXT', '王大妈您好，您上次的血糖检测结果偏高，建议近期控制饮食。', 'READ', '2024-02-24 14:00:00'),
('doc_main:li_mother', 'PATIENT', 'li_mother', 'doc_main', 'TEXT', '好的，明天早上我空腹测。', 'READ', '2024-02-24 14:05:00'),
('doc_main:li_main', 'DOCTOR', 'doc_main', 'li_main', 'TEXT', '李先生您好，您的体检报告已出，各项指标正常，注意保持锻炼。', 'READ', '2024-02-20 11:00:00'),
('doc_main:li_main', 'PATIENT', 'li_main', 'doc_main', 'TEXT', '谢谢医生的提醒。', 'READ', '2024-02-20 11:10:00');
```

### S5A-1f. 步数种子数据补充

V2 migration 已有 li_main 5 条 steps 种子（2/16-2/20）。StepsDetailPage 需要 7D + 30D 数据。
在 `data.sql` 追加 li_main 补到 30 天：

```sql
-- === 步数扩展种子 ===
-- ⚠️ DEMO SEED: 未来真实来源 = 微信运动 API
-- li_main 补充到 30 天（V2 已有 2/16-2/20 共 5 条）
INSERT INTO vital_measurements (persona_key, metric_type, value1, value2, unit, source, measured_at) VALUES
('li_main', 'steps', 4200, NULL, '步', '微信运动', '2026-02-15 23:59:00'),
('li_main', 'steps', 11200, NULL, '步', '微信运动', '2026-02-14 23:59:00'),
('li_main', 'steps', 6800, NULL, '步', '微信运动', '2026-02-13 23:59:00'),
('li_main', 'steps', 9500, NULL, '步', '微信运动', '2026-02-12 23:59:00'),
('li_main', 'steps', 3200, NULL, '步', '微信运动', '2026-02-11 23:59:00'),
('li_main', 'steps', 7400, NULL, '步', '微信运动', '2026-02-10 23:59:00'),
('li_main', 'steps', 8800, NULL, '步', '微信运动', '2026-02-09 23:59:00'),
('li_main', 'steps', 5100, NULL, '步', '微信运动', '2026-02-08 23:59:00'),
('li_main', 'steps', 10300, NULL, '步', '微信运动', '2026-02-07 23:59:00'),
('li_main', 'steps', 6100, NULL, '步', '微信运动', '2026-02-06 23:59:00'),
('li_main', 'steps', 7900, NULL, '步', '微信运动', '2026-02-05 23:59:00'),
('li_main', 'steps', 4500, NULL, '步', '微信运动', '2026-02-04 23:59:00'),
('li_main', 'steps', 8600, NULL, '步', '微信运动', '2026-02-03 23:59:00'),
('li_main', 'steps', 9200, NULL, '步', '微信运动', '2026-02-02 23:59:00'),
('li_main', 'steps', 5800, NULL, '步', '微信运动', '2026-02-01 23:59:00'),
('li_main', 'steps', 7200, NULL, '步', '微信运动', '2026-01-31 23:59:00'),
('li_main', 'steps', 6500, NULL, '步', '微信运动', '2026-01-30 23:59:00'),
('li_main', 'steps', 8100, NULL, '步', '微信运动', '2026-01-29 23:59:00'),
('li_main', 'steps', 4800, NULL, '步', '微信运动', '2026-01-28 23:59:00'),
('li_main', 'steps', 9700, NULL, '步', '微信运动', '2026-01-27 23:59:00'),
('li_main', 'steps', 5500, NULL, '步', '微信运动', '2026-01-26 23:59:00'),
('li_main', 'steps', 7000, NULL, '步', '微信运动', '2026-01-25 23:59:00'),
('li_main', 'steps', 8400, NULL, '步', '微信运动', '2026-01-24 23:59:00'),
('li_main', 'steps', 6200, NULL, '步', '微信运动', '2026-01-23 23:59:00'),
('li_main', 'steps', 10100, NULL, '步', '微信运动', '2026-01-22 23:59:00');
```

---

## Phase 2: 前端 API 层

### S5A-2a. `frontend/api.ts` 新增消息类型和函数

```typescript
// === 消息 ===
export interface MessageItem {
  id: number;
  conversationKey: string;
  senderType: 'DOCTOR' | 'PATIENT';
  senderKey: string;
  receiverKey: string;
  messageType: 'TEXT' | 'SYSTEM' | 'TASK';
  content: string;
  taskId: number | null;
  status: 'SENT' | 'DELIVERED' | 'READ';
  readAt: string | null;
  createdAt: string;
}

export const getConversation = (conversationKey: string): Promise<MessageItem[]> =>
  request<MessageItem[]>(`/messages/${conversationKey}`);

export const postMessage = (conversationKey: string, body: {
  senderType: string; senderKey: string; receiverKey: string; content: string; messageType?: string;
}): Promise<MessageItem> =>
  request<MessageItem>(`/messages/${conversationKey}`, { method: 'POST', body: JSON.stringify(body) });

export const markConversationRead = (conversationKey: string, readerKey: string): Promise<void> =>
  request<void>(`/messages/${conversationKey}/read?readerKey=${readerKey}`, { method: 'PATCH' });
```

### S5A-2b. `frontend/doctor/api.ts` 新增医生对话列表

```typescript
export interface DoctorConversation {
  conversationKey: string;
  residentKey: string;
  lastMessage: string;
  lastMessageAt: string;
  unreadCount: number;
}

export function getDoctorConversations(): Promise<DoctorConversation[]> {
  return doctorRequest('/doctor/conversations');
}
```

---

## Phase 3: 前端页面 HYBRID 接入

### S5A-3a. PatientChatPage.tsx — HYBRID 改造

1. `import { getConversation, postMessage, type MessageItem } from '../../api';`
2. `persona` prop 需要传入（当前缺失）：改 Props 增加 `persona: string`
3. `conversationKey = 'doc_main:' + persona`
4. useEffect 调 `getConversation(conversationKey)` → 映射到 Message[] 格式
5. sendMessage 改为调 `postMessage()`，不再用 setTimeout 模拟回复
6. 保留 hardcoded 初始消息作为 fallback
7. doctor 名称可从消息的 senderKey 推断，fallback 仍用"张建国 医生"
8. **注意**：需要上游 App.tsx 传 persona prop

### S5A-3b. P7_MessageList.tsx — HYBRID 改造

1. `import { getDoctorConversations, type DoctorConversation } from '../api';`
2. useEffect 调 API，catch 时 fallback 到 hardcoded `chats`
3. 将 API 返回的 `residentKey` 映射到显示名称（需要一个简单的 key→name 映射，或调 `/doctor/patients/{key}`）
4. `unreadCount` 直接从 API 返回
5. 保留 hardcoded `chats` 作为 fallback
6. risk level 仍 hardcoded（属于居民档案，不在消息表中）

### S5A-3c. P10_ChatWindow.tsx — HYBRID 改造

1. `import { getConversation, postMessage, type MessageItem } from '../../api';`（注意：从参保人 api.ts import，因消息端点在 `/messages/` 不在 `/doctor/`）
2. `conversationKey = 'doc_main:' + residentId`
3. useEffect 调 `getConversation(conversationKey)` → 映射 senderType 到 sent/received
4. 发送按钮实际调 `postMessage()`
5. TASK 类型消息渲染为任务卡片（已有 UI）
6. 保留 hardcoded messages 作为 fallback

### S5A-3d. StepsDetailPage.tsx — HYBRID 改造

1. `import { getVitals, type VitalData } from '../../api';`
2. useEffect 调 `getVitals(persona, 'steps')`
3. 将 API 返回的 VitalData[] 映射到 `{ day: string; steps: number }[]`
4. 7D = 最近 7 条，30D = 最近 30 条
5. GOAL 常量保留（8000 步/天）
6. 保留 MOCK_7D / MOCK_30D 作为 fallback
7. **注意**：li_wife 的授权门禁逻辑保留不变

---

## 验证清单

### 编译验证
```bash
cd backend && mvn compile -pl shared-domain,backend -q
cd frontend && npx vite build --mode shanghai
```

### API Smoke Test
```bash
# 消息 — 获取对话
curl -s --noproxy '*' http://127.0.0.1:8080/api/v1/messages/doc_main:li_father \
  -H "Authorization: Bearer test" | python3 -m json.tool | head -20

# 消息 — 医生对话列表
curl -s --noproxy '*' http://127.0.0.1:8080/api/v1/doctor/conversations \
  -H "Authorization: Bearer test" | python3 -m json.tool

# 消息 — 发送
curl -s --noproxy '*' http://127.0.0.1:8080/api/v1/messages/doc_main:li_father \
  -H "Authorization: Bearer test" -H "Content-Type: application/json" \
  -d '{"senderType":"PATIENT","senderKey":"li_father","receiverKey":"doc_main","content":"test"}' \
  | python3 -m json.tool

# 消息 — 发送校验（应失败：sender_key 不属于对话）
curl -s --noproxy '*' http://127.0.0.1:8080/api/v1/messages/doc_main:li_father \
  -H "Authorization: Bearer test" -H "Content-Type: application/json" \
  -d '{"senderType":"PATIENT","senderKey":"li_mother","receiverKey":"doc_main","content":"hacked"}' \
  | python3 -m json.tool
# 预期：400 Bad Request

# 步数
curl -s --noproxy '*' http://127.0.0.1:8080/api/v1/health/li_main/vitals/steps \
  -H "Authorization: Bearer test" | python3 -m json.tool | head -20
```

### 预期结果
- `GET /messages/doc_main:li_father` 返回 6 条消息
- `GET /doctor/conversations` 返回 3 个对话（li_father/li_mother/li_main）
- `POST /messages/{key}` 合法 sender 返回新消息（含 id + createdAt）
- `POST /messages/{key}` 非法 sender 返回 400
- `GET /health/li_main/vitals/steps` 返回 30 条步数数据
- 4 个前端页面用真实数据渲染
- 后端停掉时，4 页 fallback 到 hardcoded 数据并打印 warn

---

## 文件清单（预计 12-14 个文件）

| 操作 | 文件 |
|------|------|
| 新建 | `backend/src/main/resources/db/migration/V60__messages.sql` |
| 新建 | `backend/src/main/java/com/.../followup/Message.java` |
| 新建 | `backend/src/main/java/com/.../followup/MessageRepository.java` |
| 新建 | `backend/src/main/java/com/.../followup/MessageService.java` |
| 新建 | `backend/src/main/java/com/.../followup/MessageController.java` |
| 修改 | `backend/src/main/java/com/.../followup/DoctorController.java` — +MessageService 注入 + GET /conversations |
| 修改 | `backend/src/main/resources/data.sql` — 追加消息种子 + 步数扩展种子 |
| 修改 | `frontend/api.ts` — 新增消息类型和函数 |
| 修改 | `frontend/doctor/api.ts` — 新增 getDoctorConversations |
| 修改 | `frontend/components/subpages/PatientChatPage.tsx` — HYBRID |
| 修改 | `frontend/components/subpages/StepsDetailPage.tsx` — HYBRID |
| 修改 | `frontend/doctor/pages/P7_MessageList.tsx` — HYBRID |
| 修改 | `frontend/doctor/pages/P10_ChatWindow.tsx` — HYBRID |

---

## 风险提示

1. **data.sql 级联风险**（高风险）：消息 + 步数种子行数多，任何一条 SQL 错误后续行全丢。必须 curl 验证每个模块。
2. **conversation_key 格式约定**：统一 `{doctorKey}:{patientKey}`，前端两端都要用同一格式拼接。
3. **PatientChatPage 缺 persona prop**：当前 Props 没有 persona，需要从 App.tsx 传入。检查路由链路。
4. **P10 消息来源跨端**：doctor/api.ts 和 frontend/api.ts 的消息端点是同一个 `/messages/{key}`，但 base URL 不同（doctor 用 doctorRequest）。应直接从 `../../api` import（相对路径跨端引用），或在 doctor/api.ts re-export。推荐后者。
5. **会话归属校验**：MessageService.sendMessage 校验 sender_key 必须是 conversation_key 的两端之一，否则抛 IllegalArgumentException → 返回 400。

---

## 定位声明

本轮 S5A 是 **HYBRID 接口化**——建立消息数据模型 + API 端点 + 种子演示数据 + 步数种子扩展。
**不等于**真实通讯对接完成。未来真实化需要：
- 消息 ← 即时通讯服务（WebSocket）
- 步数 ← 微信运动 API

与 S1–S4 保持一致的 HYBRID 过渡策略。

---

## S5B 预告（下一轮）

| 模块 | 改动 | 解锁页面 |
|---|---|---|
| 年度账单 | V61 ALTER annual_insurance_stats + 实体扩展 + endpoint + AnnualBillPage HYBRID | AnnualBillPage |
| InBody | V62 新建 `inbody_results` 表（一行=一次检测完整结果）+ 实体 + endpoint + InbodyPage HYBRID | InbodyPage |

S5B 完成后 MOCK_ONLY: 11 → 9，API 打通率 93% → 94%。
