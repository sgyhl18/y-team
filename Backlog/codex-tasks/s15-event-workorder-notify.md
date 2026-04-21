# S15: 事件报告→工单 + 工单→患者通知

> **日期**: 2026-04-10 | **修订**: v2（核实实体字段后纠偏）
> **类型**: Codex 独立执行
> **评分**: 6.5→7.5/10（收紧字段、分步执行）
> **前置**: S14（工单种子），messages 表已有（V60）
> **目标**: 修复 L3 断点 #5（事件报告死胡同）和 #7（工单状态无通知）

---

## ⚠️ 已核实的实体字段

### IncidentReport（真实字段）

| 字段 | 类型 | 说明 |
|---|---|---|
| `caregiverKey` | String(50) | 照护师 key |
| `clientName` | String(50) | 客户姓名 |
| `incidentType` | String(50) | 事件类型（非 `type`） |
| `severity` | String(20) | |
| `description` | TEXT | |
| `needSupport` | boolean | |

> **没有 `patientKey`**。要关联工单到患者，需通过 `clientName` 反查或用 `caregiverKey` 关联。

### WorkOrder（真实枚举）

**WorkOrderType**: `chronic, ltc, prescription, report_upload, insurance_consult`
> 没有 `SERVICE` 或 `INCIDENT` 类型。需要新增枚举值或复用现有值。

### Message（真实字段）

| 字段 | 说明 |
|---|---|
| `conversationKey` | String(100) |
| `senderType` | String(10) — 注意：有 senderType，不只是 senderKey |
| `senderKey` | String(50) |
| `receiverKey` | String(50) |
| `messageType` | String(20)，默认 `"TEXT"` |
| `content` | TEXT |
| `status` | String(20)，默认 `"SENT"` |
| `createdAt` | LocalDateTime |

> 没有 `sentAt`，用 `createdAt`。

---

## Part A: 事件报告 → 自动生成工单（先做）

### 枚举值选择

IncidentReport 没有 patientKey，工单类型没有 INCIDENT。
**最稳做法**：用现有的 `WorkOrderType.ltc`（长护相关），title 中标明是事件报告。

或者更好：**新增枚举值 `incident`**。

```java
// WorkOrderType.java — 新增一个值
public enum WorkOrderType {
    chronic, ltc, prescription, report_upload, insurance_consult, incident
}
```

对应 Flyway：工单 type 字段是 VARCHAR(20)，不需要 migration，enum 扩展即可。

### 执行

**文件**: `backend/.../homevisit/CaregiverController.java`（事件报告提交在 Controller 层）

在事件报告保存后，增加工单创建：

```java
// 事件报告提交后，自动生成工单
WorkOrder wo = new WorkOrder();
wo.setOrderNo("WO-INC-" + savedReport.getId());
// IncidentReport 没有 patientKey，用 caregiverKey 的关联 visit 反查
// 或直接留空/用 clientName 做标题
wo.setPersonaKey("");  // 如果无法确定 patientKey，留空
wo.setType(WorkOrderType.incident);
wo.setTitle("事件报告：" + savedReport.getIncidentType() + " — " + savedReport.getClientName());
wo.setStatus(WorkOrderStatus.pending);
wo.setMaterialsJson("{\"incidentId\":" + savedReport.getId() + "}");
workOrderRepo.save(wo);
```

**需注入**: `WorkOrderRepository`

---

## Part B: 工单状态变更 → 患者消息（核实模型后再做）

### 前提检查

工单的 `personaKey` 在 Part A 中可能为空（因为 IncidentReport 没有 patientKey）。
所以消息发送必须先检查 `personaKey` 是否非空。

**文件**: `backend/.../workorder/WorkOrderService.java`

在状态更新方法中（找到 `updateStatus` 或类似方法），末尾增加：

```java
// 工单终态时给患者发消息
if (workOrder.getPersonaKey() != null && !workOrder.getPersonaKey().isBlank()
    && ("approved".equals(newStatus) || "rejected".equals(newStatus))) {
    Message msg = new Message();
    msg.setConversationKey("system:" + workOrder.getPersonaKey());
    msg.setSenderType("SYSTEM");
    msg.setSenderKey("system");
    msg.setReceiverKey(workOrder.getPersonaKey());
    msg.setMessageType("SYSTEM");
    msg.setContent(buildStatusMessage(workOrder, newStatus));
    msg.setStatus("SENT");
    msg.setCreatedAt(LocalDateTime.now());
    messageRepo.save(msg);
}
```

**辅助方法**:
```java
private String buildStatusMessage(WorkOrder wo, String status) {
    if ("approved".equals(status)) {
        return "您的" + wo.getTitle() + "已审批通过。";
    } else if ("rejected".equals(status)) {
        return "您的" + wo.getTitle() + "未通过审核，请联系社区服务中心了解详情。";
    }
    return "您的" + wo.getTitle() + "状态已更新。";
}
```

**需注入**: `MessageRepository`

> **注意**: 用 `approved/rejected` 而非 `completed`，因为 WorkOrderStatus 枚举没有 `completed`。

### 患者端是否能看到

消息写入 messages 表后，参保人端通过 `GET /messages` 或按 conversation 查询能读到。
现有 `MessageService.getConversations()` 按 `receiverKey` 查询，`SYSTEM` 类型消息会出现在列表中。

---

## 执行顺序建议

1. **先做 Part A**（事件报告→工单）— 字段明确，风险低
2. **Part B 做前先确认**：WorkOrderService 中更新状态的方法名和签名（可能是 `updateStatus(Long id, String status)` 或 `updateOrderStatus` 等）

---

## 验证

```bash
# 1. 编译
cd /Users/qq.huang/COPY-practice && mvn compile -pl shared-domain,backend -q

# 2. 启动 H2
mvn spring-boot:run -pl backend -Dspring-boot.run.profiles=h2 &
sleep 8

# Part A 验证
CG_TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13800000001","password":"care123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

# 3. 提交事件报告
curl -s -X POST http://localhost:8080/api/v1/caregiver/incidents \
  -H "Authorization: Bearer $CG_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"clientName":"王奶奶","incidentType":"跌倒","severity":"high","description":"上门时发现","needSupport":true}' \
  | python3 -m json.tool

# 4. 验证工单已生成
ADMIN_TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13900139000","password":"admin123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

curl -s http://localhost:8080/api/v1/admin/workorders \
  -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "
import sys,json
data = json.load(sys.stdin)['data']
for w in (data if isinstance(data, list) else []):
    print(w.get('orderNo',''), w.get('title',''), w.get('type',''))
"
# 预期：有 WO-INC-* 的 incident 类型工单

# 5. 前端 build
cd /Users/qq.huang/COPY-practice/frontend && npx vite build --mode shanghai
```

---

## 不做

- 事件报告 → 督导介入（需督导角色）
- 实时推送（需 WebSocket/SSE）
- IncidentReport 添加 patientKey 反查（需业务确认映射规则）
