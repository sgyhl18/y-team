# S5: 消息 + 步数 + 年度账单 + InBody MOCK_ONLY → HYBRID

## Context

S4（`d9305e22`）完成 P17 legacy mock id 清理。
S5 目标：**4 个模块，解锁 6 页 MOCK_ONLY → HYBRID**。

| 模块 | 解锁页面 | 端 |
|---|---|---|
| 消息 | PatientChatPage + P7 MessageList + P10 ChatWindow | 参保人 + 医生 |
| 步数 | StepsDetailPage | 参保人 |
| 年度账单 | AnnualBillPage | 参保人 |
| InBody | InbodyPage | 参保人 |

完成后 MOCK_ONLY: 15 → 9，API 打通率 90% → 94%。

> **定位说明**：本轮是"HYBRID 接口化"——建立数据模型 + API 端点 + 种子演示数据，
> **不是**真实数据对接。微信步数/InBody设备/中银保信商保接口均为未来真实数据源。

---

## 架构约束

1. **HYBRID 模式不变**：try API → catch console.warn('[HYBRID fallback] ...') → 保留原 hardcoded 数据
2. **不删任何 mock 数据**：hardcoded 数据保留在组件内作为 fallback
3. **金额统一用分**：后端存分(int)，前端 `formatYuan(fen)` 展示元
4. **消息表必须有 conversation_key**：P7 列表页按对话聚合需要此字段
5. **InBody 走 vital_measurements**：和血压血糖同表，metricType 区分
6. **步数已有种子**：V2 migration 已有 li_main 5条 steps 数据 + getVitals API 已通

---

## Phase 1: 后端 — 消息模块（V60）

### S5-1a. 新建 messages 表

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

### S5-1b. Message 实体 + Repository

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

### S5-1c. MessageService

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

    /** 发送消息 */
    public Map<String, Object> sendMessage(String conversationKey, String senderType,
                                           String senderKey, String receiverKey,
                                           String content, String messageType) {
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

    private Map<String, Object> mapMessage(Message m) { ... }  // 标准字段映射
}
```

### S5-1d. MessageController

在 **新建** `backend/src/main/java/com/hgi/healtharchive/domain/followup/MessageController.java`:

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

### S5-1e. 消息种子数据

在 `data.sql` 末尾追加：

```sql
-- === messages (demo conversations) ===
-- ⚠️ DEMO SEED: 未来真实来源 = 即时通讯服务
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

---

## Phase 2: 后端 — 年度账单扩展（V61）

### S5-2a. 扩展 annual_insurance_stats 表

**新建**：`backend/src/main/resources/db/migration/V61__annual_bill_fields.sql`

```sql
-- 年度账单明细字段扩展
-- ⚠️ 未来真实来源: 医保结算系统(pool/account) + 中银保信(commercial)
ALTER TABLE annual_insurance_stats ADD COLUMN pool_paid INT DEFAULT 0;
ALTER TABLE annual_insurance_stats ADD COLUMN account_paid INT DEFAULT 0;
ALTER TABLE annual_insurance_stats ADD COLUMN commercial_paid INT DEFAULT 0;
ALTER TABLE annual_insurance_stats ADD COLUMN cash_paid INT DEFAULT 0;

-- 更新 li_* 家庭 5 人的分项金额（2025年数据，单位：分）
-- 公式: total = pool_paid + account_paid + commercial_paid + cash_paid
-- cash_paid = (op_oop + ip_oop) - account_paid - commercial_paid
UPDATE annual_insurance_stats SET
  pool_paid = (op_total_cost + ip_total_cost) - oop_total,
  account_paid = GREATEST(oop_within_pi, 0),
  commercial_paid = 0,
  cash_paid = oop_total - oop_within_pi
WHERE persona_key = 'li_main' AND stat_year = 2025;

UPDATE annual_insurance_stats SET
  pool_paid = (op_total_cost + ip_total_cost) - oop_total,
  account_paid = GREATEST(oop_within_pi, 0),
  commercial_paid = 0,
  cash_paid = oop_total - oop_within_pi
WHERE persona_key = 'li_father' AND stat_year = 2025;

UPDATE annual_insurance_stats SET
  pool_paid = (op_total_cost + ip_total_cost) - oop_total,
  account_paid = GREATEST(oop_within_pi, 0),
  commercial_paid = 250000,  -- 王大妈有商保，赔付 ¥2500
  cash_paid = GREATEST(oop_total - oop_within_pi - 250000, 0)
WHERE persona_key = 'li_mother' AND stat_year = 2025;

UPDATE annual_insurance_stats SET
  pool_paid = (op_total_cost + ip_total_cost) - oop_total,
  account_paid = GREATEST(oop_within_pi, 0),
  commercial_paid = 0,
  cash_paid = oop_total - oop_within_pi
WHERE persona_key = 'li_wife' AND stat_year = 2025;

UPDATE annual_insurance_stats SET
  pool_paid = (op_total_cost + ip_total_cost) - oop_total,
  account_paid = GREATEST(oop_within_pi, 0),
  commercial_paid = 0,
  cash_paid = oop_total - oop_within_pi
WHERE persona_key = 'li_child' AND stat_year = 2025;
```

### S5-2b. AnnualInsuranceStat 实体扩展

在 `AnnualInsuranceStat.java` 中新增 4 个字段：

```java
private Integer poolPaid;        // 统筹基金支付（分）
private Integer accountPaid;     // 个人账户支付（分）
private Integer commercialPaid;  // 商保支付（分）— 未来来源：中银保信
private Integer cashPaid;        // 个人现金支付（分）
```

### S5-2c. HealthService 新增年度账单方法

在 `HealthService.java` 中新增：

```java
/** 年度账单 */
public Map<String, Object> getAnnualBill(String personaKey, Integer year) {
    AnnualInsuranceStat stat = annualStatRepo
        .findByPersonaKeyAndStatYear(personaKey, year)
        .orElseThrow(() -> new RuntimeException("Annual stat not found"));
    Map<String, Object> result = new LinkedHashMap<>();
    int total = safeInt(stat.getOpTotalCost()) + safeInt(stat.getIpTotalCost());
    result.put("year", stat.getStatYear());
    result.put("totalCost", total);
    result.put("poolPaid", safeInt(stat.getPoolPaid()));
    result.put("accountPaid", safeInt(stat.getAccountPaid()));
    result.put("commercialPaid", safeInt(stat.getCommercialPaid()));
    result.put("cashPaid", safeInt(stat.getCashPaid()));
    result.put("visits", safeInt(stat.getOpVisits()));
    result.put("admissions", safeInt(stat.getAdmissions()));
    return result;
}
```

### S5-2d. HealthController 新增端点

```java
@GetMapping("/{key}/annual-bill")
public ApiResponse<Map<String, Object>> annualBill(
        @PathVariable String key,
        @RequestParam(defaultValue = "2025") Integer year) {
    return ApiResponse.ok(healthService.getAnnualBill(key, year));
}
```

---

## Phase 3: 后端 — InBody 种子数据

### S5-3a. InBody 种子数据

InBody 数据走 `vital_measurements` 表，使用以下 metricType：
- `body_weight` — value1=体重(kg), value2=null
- `body_fat` — value1=体脂率(%), value2=null
- `bmi` — value1=BMI值, value2=null
- `muscle_mass` — value1=骨骼肌(kg), value2=null
- `visceral_fat` — value1=内脏脂肪等级, value2=null
- `bmr` — value1=基础代谢(kcal), value2=null

在 `data.sql` 末尾追加：

```sql
-- === InBody measurements ===
-- ⚠️ DEMO SEED: 未来真实来源 = InBody 设备网关接口
-- li_main 2025-01-15 检测
INSERT INTO vital_measurements (persona_key, metric_type, value1, value2, unit, source, measured_at) VALUES
('li_main', 'body_weight', 75.5, NULL, 'kg', 'InBody570', '2025-01-15 10:00:00'),
('li_main', 'body_fat', 22.8, NULL, '%', 'InBody570', '2025-01-15 10:00:00'),
('li_main', 'bmi', 24.1, NULL, 'kg/m²', 'InBody570', '2025-01-15 10:00:00'),
('li_main', 'muscle_mass', 32.4, NULL, 'kg', 'InBody570', '2025-01-15 10:00:00'),
('li_main', 'visceral_fat', 8, NULL, '级', 'InBody570', '2025-01-15 10:00:00'),
('li_main', 'bmr', 1680, NULL, 'kcal', 'InBody570', '2025-01-15 10:00:00'),
-- li_main 2024-10-20 检测（历史对比）
('li_main', 'body_weight', 77.2, NULL, 'kg', 'InBody570', '2024-10-20 10:00:00'),
('li_main', 'body_fat', 24.5, NULL, '%', 'InBody570', '2024-10-20 10:00:00'),
('li_main', 'bmi', 24.7, NULL, 'kg/m²', 'InBody570', '2024-10-20 10:00:00'),
('li_main', 'muscle_mass', 31.8, NULL, 'kg', 'InBody570', '2024-10-20 10:00:00'),
('li_main', 'visceral_fat', 9, NULL, '级', 'InBody570', '2024-10-20 10:00:00'),
('li_main', 'bmr', 1650, NULL, 'kcal', 'InBody570', '2024-10-20 10:00:00'),
-- li_mother 2025-01-10 检测
('li_mother', 'body_weight', 62.0, NULL, 'kg', 'InBody570', '2025-01-10 10:00:00'),
('li_mother', 'body_fat', 31.2, NULL, '%', 'InBody570', '2025-01-10 10:00:00'),
('li_mother', 'bmi', 25.8, NULL, 'kg/m²', 'InBody570', '2025-01-10 10:00:00'),
('li_mother', 'muscle_mass', 22.1, NULL, 'kg', 'InBody570', '2025-01-10 10:00:00'),
('li_mother', 'visceral_fat', 10, NULL, '级', 'InBody570', '2025-01-10 10:00:00'),
('li_mother', 'bmr', 1320, NULL, 'kcal', 'InBody570', '2025-01-10 10:00:00'),
-- li_wife 2025-02-05 + 2024-11-10 两次检测
('li_wife', 'body_weight', 56.0, NULL, 'kg', 'InBody570', '2025-02-05 10:00:00'),
('li_wife', 'body_fat', 25.3, NULL, '%', 'InBody570', '2025-02-05 10:00:00'),
('li_wife', 'bmi', 21.5, NULL, 'kg/m²', 'InBody570', '2025-02-05 10:00:00'),
('li_wife', 'muscle_mass', 24.6, NULL, 'kg', 'InBody570', '2025-02-05 10:00:00'),
('li_wife', 'visceral_fat', 5, NULL, '级', 'InBody570', '2025-02-05 10:00:00'),
('li_wife', 'bmr', 1380, NULL, 'kcal', 'InBody570', '2025-02-05 10:00:00'),
('li_wife', 'body_weight', 57.2, NULL, 'kg', 'InBody570', '2024-11-10 10:00:00'),
('li_wife', 'body_fat', 26.1, NULL, '%', 'InBody570', '2024-11-10 10:00:00'),
('li_wife', 'bmi', 22.0, NULL, 'kg/m²', 'InBody570', '2024-11-10 10:00:00'),
('li_wife', 'muscle_mass', 24.2, NULL, 'kg', 'InBody570', '2024-11-10 10:00:00'),
('li_wife', 'visceral_fat', 5, NULL, '级', 'InBody570', '2024-11-10 10:00:00'),
('li_wife', 'bmr', 1360, NULL, 'kcal', 'InBody570', '2024-11-10 10:00:00');
-- li_father: 无 InBody 数据（触发空状态页面）
-- li_child: 1 条（单次检测）
INSERT INTO vital_measurements (persona_key, metric_type, value1, value2, unit, source, measured_at) VALUES
('li_child', 'body_weight', 35.0, NULL, 'kg', 'InBody570', '2025-01-20 10:00:00'),
('li_child', 'bmi', 17.2, NULL, 'kg/m²', 'InBody570', '2025-01-20 10:00:00'),
('li_child', 'body_fat', 15.0, NULL, '%', 'InBody570', '2025-01-20 10:00:00'),
('li_child', 'muscle_mass', 14.5, NULL, 'kg', 'InBody570', '2025-01-20 10:00:00');
```

**注意**：li_father 不插入 InBody 数据 → 触发 InbodyPage 空状态。

### S5-3b. 步数种子数据补充

V2 migration 已有 li_main 5 条 steps 种子。但 StepsDetailPage 需要 7 天 + 30 天数据。
在 `data.sql` 追加更多 li_main steps 种子（补到 30 天）+ 其他 persona：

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

## Phase 4: 前端 API 层

### S5-4a. `frontend/api.ts` 新增消息和年度账单类型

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

export interface ConversationSummary {
  conversationKey: string;
  residentKey: string;
  lastMessage: string;
  lastMessageAt: string;
  unreadCount: number;
}

export const getConversation = (conversationKey: string): Promise<MessageItem[]> =>
  request<MessageItem[]>(`/messages/${conversationKey}`);

export const postMessage = (conversationKey: string, body: {
  senderType: string; senderKey: string; receiverKey: string; content: string; messageType?: string;
}): Promise<MessageItem> =>
  request<MessageItem>(`/messages/${conversationKey}`, { method: 'POST', body: JSON.stringify(body) });

export const markConversationRead = (conversationKey: string, readerKey: string): Promise<void> =>
  request<void>(`/messages/${conversationKey}/read?readerKey=${readerKey}`, { method: 'PATCH' });

// === 年度账单 ===
export interface AnnualBillResponse {
  year: number;
  totalCost: number;    // 分
  poolPaid: number;     // 统筹基金（分）
  accountPaid: number;  // 个人账户（分）
  commercialPaid: number; // 商保（分）— 未来来源：中银保信
  cashPaid: number;     // 个人现金（分）
  visits: number;
  admissions: number;
}

export const getAnnualBill = (key: string, year = 2025): Promise<AnnualBillResponse> =>
  request<AnnualBillResponse>(`/health/${key}/annual-bill?year=${year}`);
```

### S5-4b. `frontend/doctor/api.ts` 新增医生对话列表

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

## Phase 5: 前端页面 HYBRID 接入

### S5-5a. PatientChatPage.tsx — HYBRID 改造

1. `import { getConversation, postMessage, type MessageItem } from '../../api';`
2. `persona` prop 需要传入（当前缺失）：改 Props 增加 `persona: PersonaKey`
3. `conversationKey = 'doc_main:' + persona`
4. useEffect 调 `getConversation(conversationKey)` → 映射到 Message[] 格式
5. sendMessage 改为调 `postMessage()`，不再用 setTimeout 模拟回复
6. 保留 hardcoded 初始消息作为 fallback
7. doctor 名称可从消息的 senderKey 推断，fallback 仍用"张建国 医生"

### S5-5b. P7_MessageList.tsx — HYBRID 改造

1. `import { getDoctorConversations, type DoctorConversation } from '../api';`
2. useEffect 调 API，catch 时 fallback 到 hardcoded `chats`
3. 将 API 返回的 `residentKey` 映射到显示名称（需要一个简单的 key→name 映射，或调 `/doctor/patients/{key}`）
4. `unreadCount` 直接从 API 返回
5. 保留 hardcoded `chats` 作为 fallback
6. risk level 仍 hardcoded（属于居民档案，不在消息表中）

### S5-5c. P10_ChatWindow.tsx — HYBRID 改造

1. `import { getConversation, postMessage, type MessageItem } from '../../api';`（注意：从参保人 api.ts import，或在 doctor/api.ts re-export）
2. `conversationKey = 'doc_main:' + residentId`
3. useEffect 调 `getConversation(conversationKey)` → 映射 senderType 到 sent/received
4. 发送按钮实际调 `postMessage()`
5. TASK 类型消息渲染为任务卡片（已有 UI）
6. 保留 hardcoded messages 作为 fallback

### S5-5d. StepsDetailPage.tsx — HYBRID 改造

1. `import { getVitals, type VitalData } from '../../api';`
2. useEffect 调 `getVitals(persona, 'steps')`
3. 将 API 返回的 VitalData[] 映射到 `{ day: string; steps: number }[]`
4. 7D = 最近 7 条，30D = 最近 30 条
5. GOAL 常量保留（8000 步/天）
6. 保留 MOCK_7D / MOCK_30D 作为 fallback
7. **注意**：li_wife 的授权门禁逻辑保留不变

### S5-5e. AnnualBillPage.tsx — HYBRID 改造

1. `import { getAnnualBill, formatYuan, type AnnualBillResponse } from '../../api';`
2. useEffect 调 `getAnnualBill(persona, selectedYear)`
3. 映射 API 返回到 ANNUAL_DATA 格式
4. **金额单位**：API 返回分，formatYuan 展示元。hardcoded ANNUAL_DATA 用元 → 保持不变作为 fallback
5. 月度明细 MONTHLY_MOCK 仍保留 hardcoded（API 不返回月度明细）
6. 保留 ANNUAL_DATA 作为 fallback

### S5-5f. InbodyPage.tsx — HYBRID 改造

1. `import { getVitals, type VitalData } from '../../api';`
2. useEffect 并行调 6 个 metricType 的 getVitals：
   ```typescript
   const metrics = ['body_weight', 'body_fat', 'bmi', 'muscle_mass', 'visceral_fat', 'bmr'];
   const results = await Promise.all(metrics.map(m => getVitals(persona, m).catch(() => [])));
   ```
3. 按 `measuredAt` 分组成"检测日期"，重组为 InbodyResult 格式
4. 保留 MOCK_RESULTS 作为 fallback
5. li_father 无数据 → API 返回空数组 → 触发空状态（与 mock 行为一致）

---

## 验证清单

### 编译验证
```bash
cd backend && mvn package -pl shared-domain,backend -DskipTests -q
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

# 年度账单
curl -s --noproxy '*' http://127.0.0.1:8080/api/v1/health/li_father/annual-bill?year=2025 \
  -H "Authorization: Bearer test" | python3 -m json.tool

# 步数
curl -s --noproxy '*' http://127.0.0.1:8080/api/v1/health/li_main/vitals/steps \
  -H "Authorization: Bearer test" | python3 -m json.tool | head -20

# InBody (body_weight)
curl -s --noproxy '*' http://127.0.0.1:8080/api/v1/health/li_main/vitals/body_weight \
  -H "Authorization: Bearer test" | python3 -m json.tool
```

### 预期结果
- `GET /messages/doc_main:li_father` 返回 6 条消息
- `GET /doctor/conversations` 返回 3 个对话（li_father/li_mother/li_main）
- `POST /messages/{key}` 返回新消息（含 id + createdAt）
- `GET /health/li_father/annual-bill` 返回含 poolPaid/accountPaid/commercialPaid/cashPaid 的完整账单
- `GET /health/li_main/vitals/steps` 返回 30 条步数数据
- `GET /health/li_main/vitals/body_weight` 返回 2 条体重数据
- 6 个前端页面用真实数据渲染
- 后端停掉时，6 页 fallback 到 hardcoded 数据并打印 warn

---

## 文件清单（预计 15-18 个文件）

| 操作 | 文件 |
|------|------|
| 新建 | `backend/src/main/resources/db/migration/V60__messages.sql` |
| 新建 | `backend/src/main/resources/db/migration/V61__annual_bill_fields.sql` |
| 新建 | `backend/src/main/java/com/.../followup/Message.java` |
| 新建 | `backend/src/main/java/com/.../followup/MessageRepository.java` |
| 新建 | `backend/src/main/java/com/.../followup/MessageService.java` |
| 新建 | `backend/src/main/java/com/.../followup/MessageController.java` |
| 修改 | `shared-domain/src/main/java/com/.../hgi/AnnualInsuranceStat.java` — +4 字段 |
| 修改 | `backend/src/main/java/com/.../health/HealthService.java` — +getAnnualBill() |
| 修改 | `backend/src/main/java/com/.../health/HealthController.java` — +GET /annual-bill |
| 修改 | `backend/src/main/java/com/.../followup/DoctorController.java` — +GET /conversations |
| 修改 | `backend/src/main/resources/data.sql` — 追加消息/步数/InBody 种子 |
| 修改 | `frontend/api.ts` — 新增消息/年度账单类型和函数 |
| 修改 | `frontend/doctor/api.ts` — 新增 getDoctorConversations |
| 修改 | `frontend/components/subpages/PatientChatPage.tsx` — HYBRID |
| 修改 | `frontend/components/subpages/StepsDetailPage.tsx` — HYBRID |
| 修改 | `frontend/components/subpages/AnnualBillPage.tsx` — HYBRID |
| 修改 | `frontend/components/subpages/InbodyPage.tsx` — HYBRID |
| 修改 | `frontend/doctor/pages/P7_MessageList.tsx` — HYBRID |
| 修改 | `frontend/doctor/pages/P10_ChatWindow.tsx` — HYBRID |
| 修改 | `Backlog/test-docs/HANDOFF.md` — 追加 S5 完成记录 |

---

## 风险提示

1. **data.sql 级联风险**（高风险）：消息 + 步数 + InBody 种子行数多，任何一条 SQL 错误后续行全丢。必须 curl 验证每个模块。
2. **conversation_key 格式约定**：统一 `{doctorKey}:{patientKey}`，前端两端都要用同一格式拼接。
3. **annual_insurance_stats ALTER TABLE**：H2 可能对 ALTER 后的 UPDATE 行为不同于 MySQL。先 ALTER 再 UPDATE，不能在同一 statement。
4. **InBody 6 次 getVitals 并行**：Promise.all 6 个请求，如果后端慢可能有延迟。加 loading 态。
5. **PatientChatPage 缺 persona prop**：当前 Props 没有 persona，需要从 App.tsx 传入。检查路由。
6. **P10 消息来源跨端**：doctor/api.ts 和 frontend/api.ts 的 message 端点是同一个 `/messages/{key}`，但 base URL 不同（doctor 用 doctorRequest）。需要从参保人 api.ts import 或在 doctor/api.ts 中 re-export。

---

## 定位声明

本轮 S5 是 **HYBRID 接口化**——建立消息/账单/设备数据模型 + API 端点 + 种子演示数据。
**不等于**真实通讯/结算/设备对接完成。未来真实化需要：
- 消息 ← 即时通讯服务（WebSocket）
- 步数 ← 微信运动 API
- 年度账单 ← 医保结算系统 + 中银保信商保接口
- InBody ← InBody 设备网关

与 S1–S4 保持一致的 HYBRID 过渡策略。
