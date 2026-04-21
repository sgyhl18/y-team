# S18: L3 通知闭环（分两批执行）

> **日期**: 2026-04-10 | **状态**: 待 S17 完成后执行
> **类型**: Codex 执行（分 2 个 Task，第一批有串行依赖）
> **前置**: S17 完成
> **目标**: 疏通医生端系统消息管道 + 补齐 5 条通知断链（L3）+ 前端 fallback 清理（L2）

---

## Context

S17 后预估状态：L2 ~65% / L3 ~48% / L4 ~15%。

**核心问题**：系统很多操作"做了但没人知道"——
- Scheduler 每天 8:00 自动生成随访任务，但医生无通知
- 患者确认了服务、提交了问卷、转诊状态变了，医生侧零反馈
- 这些断链让四端协作变成了单向操作

**关键发现**：医生端系统消息管道不通——
- `MessageRepository.findLatestPerConversation` 用 `LIKE 'doc_main:%'` 前缀匹配
- `system:doc_main` 不以 `doc_main:` 开头，**消息写入但医生端无法读取**
- 前端 P7 MessageList 无系统消息渲染逻辑

**策略**：先修管道（S18-0），再补通知（S18-A~E），最后清理前端（S18-F~H）。

**防通知风暴原则**：同一业务动作只发一条系统消息。

---

## 不做（推到 S19+）

| 项 | 原因 |
|---|---|
| Pathway 阶段推进 | 需芹芹定义转换规则 |
| 审批→结算联动 | 需芹芹定义费率表 |
| quality_scores 动态计算 | 种子数据够演示，运行时计算需定义口径 |
| MedWorkOrders / RenewalWorkorders | 需新后端子系统 |
| AI 患者摘要动态生成 | 已记入 managed-agents 待办 |

---

## 第一批：管道疏通 + L3 通知闭环

### S18-0: 医生端系统消息管道疏通（前置条件）

**不做这个，A~E 全白写。**

#### 1. `MessageRepository.java` — SQL 增加系统消息匹配

**文件**: `backend/src/main/java/com/hgi/healtharchive/domain/followup/MessageRepository.java` (line 12-23)

**现状**: `WHERE m.conversation_key LIKE CONCAT(:doctorKey, ':%')` — 只匹配 `doc_main:*`

**改为**:
```java
@Query(value = """
    SELECT m.* FROM messages m
    INNER JOIN (
        SELECT conversation_key, MAX(created_at) AS max_at
        FROM messages
        GROUP BY conversation_key
    ) latest
    ON m.conversation_key = latest.conversation_key AND m.created_at = latest.max_at
    WHERE m.conversation_key LIKE CONCAT(:doctorKey, ':%')
       OR m.conversation_key = CONCAT('system:', :doctorKey)
    ORDER BY m.created_at DESC
    """, nativeQuery = true)
List<Message> findLatestPerConversation(@Param("doctorKey") String doctorKey);
```

> 增加 `OR m.conversation_key = CONCAT('system:', :doctorKey)` — 精确匹配系统消息，不用 LIKE 避免误匹配。

#### 2. `MessageService.java` — 系统消息的 residentKey 处理

**文件**: `backend/src/main/java/com/hgi/healtharchive/domain/followup/MessageService.java` (line 25-38)

**现状**: 假设双方对话模型，对 `system:doc_main` 消息推断出 residentKey=`system`。

**改动**: 在 stream.map 中加特判：

```java
return latestMessages.stream().map(message -> {
    Map<String, Object> conversation = new LinkedHashMap<>();
    conversation.put("conversationKey", message.getConversationKey());

    // 系统消息特殊处理
    boolean isSystem = "SYSTEM".equals(message.getSenderType());
    conversation.put("residentKey", isSystem ? "system" :
        (doctorKey.equals(message.getReceiverKey())
            ? message.getSenderKey() : message.getReceiverKey()));
    conversation.put("residentName", isSystem ? "系统通知" : null);
    conversation.put("isSystem", isSystem);

    conversation.put("lastMessage", message.getContent());
    conversation.put("lastMessageAt", message.getCreatedAt());
    conversation.put("unreadCount", messageRepository.countByConversationKeyAndReceiverKeyAndStatus(
            message.getConversationKey(), doctorKey, "SENT"));
    return conversation;
}).collect(Collectors.toList());
```

#### 3. `P7_MessageList.tsx` — 系统消息渲染

**文件**: `frontend/doctor/pages/P7_MessageList.tsx`

**改动**:
1. `RESIDENT_NAMES` 增加 `system: '系统通知'`，同步修正名字（王大爷→李大爷，李阿姨→王兰）
2. 渲染时对 `residentKey === 'system'` 做差异化样式（蓝色铃铛图标、无风险色标）
3. 点击系统消息不进入聊天窗口，而是展开显示内容
4. `FALLBACK_CHATS` 名字同步修正

---

### S18-A: Scheduler 生成任务 → 医生端通知

**文件**: `backend/src/main/java/com/hgi/healtharchive/domain/followup/FollowupScheduler.java`

**改动**: 注入 `MessageRepository`，在 `followupTaskRepository.save(task)` (line 54) 之后：

```java
if (task.getDoctorKey() != null) {
    String patientName = healthProfileRepository.findByPersonaKey(patientKey)
        .map(hp -> hp.getName()).orElse(patientKey);

    Message msg = new Message();
    msg.setConversationKey("system:" + task.getDoctorKey());
    msg.setSenderType("SYSTEM");
    msg.setSenderKey("system");
    msg.setReceiverKey(task.getDoctorKey());
    msg.setMessageType("SYSTEM");
    msg.setContent("新随访任务：" + rule.getDiseaseName() + "（" + patientName + "），请及时处理");
    msg.setStatus("SENT");
    msg.setCreatedAt(LocalDateTime.now());
    messageRepository.save(msg);
}
```

---

### S18-B: 患者确认服务 → 医生端通知

**文件**: `backend/src/main/java/com/hgi/healtharchive/domain/crossend/CrossEndService.java` → `confirmServiceCompletion()` (line 278-294)

**改动**: 注入 `MessageRepository` + `HealthProfileRepository`。在 return 前：

```java
if (sc.getDoctorKey() != null) {
    String patientName = healthProfileRepo.findByPersonaKey(sc.getPatientKey())
        .map(hp -> hp.getName()).orElse("患者");
    createSystemMessage(sc.getDoctorKey(), patientName + "已确认服务记录");
}
```

---

### S18-C: 转诊状态变更 → 双端通知

**文件**: `backend/src/main/java/com/hgi/healtharchive/domain/crossend/CrossEndService.java` → `updateReferral()` (line 235-242)

**改动**: 在 `referralRepo.save(ref)` 后：

```java
// 通知患者（业务化文案）
if (ref.getPatientKey() != null && status != null) {
    String statusText = switch (status) {
        case "accepted"  -> "您的转诊申请已被" + (ref.getTargetName() != null ? ref.getTargetName() : "接诊方") + "接收";
        case "completed" -> "您在" + (ref.getTargetInstitution() != null ? ref.getTargetInstitution() : "转诊机构") + "的就诊已完成";
        case "cancelled" -> "您的转诊申请已取消";
        default -> "您的转诊状态已更新为：" + status;
    };
    createSystemMessage(ref.getPatientKey(), statusText);
}

// 通知医生
if (ref.getDoctorKey() != null && status != null) {
    String patientName = healthProfileRepo.findByPersonaKey(ref.getPatientKey())
        .map(hp -> hp.getName()).orElse("患者");
    createSystemMessage(ref.getDoctorKey(),
        patientName + "转诊" + (status.equals("accepted") ? "已被接收" :
        status.equals("completed") ? "已完成" : "状态更新：" + status));
}
```

---

### S18-D: 随访问卷提交 → 医生端通知

**文件**: `backend/src/main/java/com/hgi/healtharchive/domain/crossend/CrossEndService.java` → `submitFollowupAnswer()` (line 246-266)

**改动**: 在 `profileTaskRepo.save(pt)` 后：

```java
if (pt.getSourceId() != null) {
    followupTaskRepo.findById(pt.getSourceId()).ifPresent(ft -> {
        if (ft.getDoctorKey() != null) {
            String patientName = healthProfileRepo.findByPersonaKey(personaKey)
                .map(hp -> hp.getName()).orElse("患者");
            createSystemMessage(ft.getDoctorKey(),
                patientName + "已提交" + (ft.getDiseaseName() != null ? ft.getDiseaseName() : "") + "随访问卷，请查看");
        }
    });
}
```

---

### S18-E: 创建转诊 → 医生确认消息

**文件**: `backend/src/main/java/com/hgi/healtharchive/domain/crossend/CrossEndService.java` → `createReferral()` (line 186-226)

**改动**: 在 return 前：

```java
if (doctorKey != null) {
    String patientName = healthProfileRepo.findByPersonaKey(patientKey)
        .map(hp -> hp.getName()).orElse("患者");
    String target = targetName != null ? targetName :
        (targetInstitution != null ? targetInstitution : "转诊目标");
    createSystemMessage(doctorKey,
        "已为" + patientName + "创建转诊至" + target + "（" + ref.getReferralNo() + "）");
}
```

---

### CrossEndService 公共方法（B/C/D/E 共用）

注入新依赖并抽取公共方法：

```java
private final MessageRepository messageRepo;
private final HealthProfileRepository healthProfileRepo;

private void createSystemMessage(String receiverKey, String content) {
    Message msg = new Message();
    msg.setConversationKey("system:" + receiverKey);
    msg.setSenderType("SYSTEM");
    msg.setSenderKey("system");
    msg.setReceiverKey(receiverKey);
    msg.setMessageType("SYSTEM");
    msg.setContent(content);
    msg.setStatus("SENT");
    msg.setCreatedAt(LocalDateTime.now());
    messageRepo.save(msg);
}
```

---

## 第二批：L2 前端清理（独立于第一批）

### S18-F: P2 TaskCenter 清理 MOCK_TASKS 初始化

**文件**: `frontend/doctor/pages/P2_TaskCenter.tsx`
- `useState(MOCK_TASKS)` → `useState<Task[]>([])`
- API 成功用真数据，失败 fallback MOCK_TASKS
- 加 loading/空状态

### S18-G: P22 TeamPanel 清理 hardcoded stats（最低优先级）

**文件**: `frontend/doctor/pages/P22_TeamPanel.tsx`
- stats 字段 API 可能不返回
- 保留 hardcoded + `// TODO: from API` 注释

### S18-H: P1 + P7 + aiPersonaConfig 名字修正

**文件**:
- `frontend/doctor/pages/P1_Workbench.tsx` — FALLBACK 名字：王大爷→李大爷，李阿姨→王兰
- `frontend/shared/aiPersonaConfig.ts` — r1~r5 内容对齐种子数据姓名/年龄
- 删除 `PRIORITY_AI_RESIDENT_MAP` 中 `li_child: 'r5'`（10岁儿童不等于68岁冠心病）

> P7 名字修正已包含在 S18-0 中，不重复。

---

## 执行依赖关系

```
S18-0 (管道疏通) ──→ S18-A (Scheduler通知)
                 ──→ S18-B (服务确认通知)
                 ──→ S18-C (转诊状态通知)
                 ──→ S18-D (问卷提交通知)
                 ──→ S18-E (创建转诊确认)

S18-F (P2 TaskCenter)  ──┐
S18-G (P22 TeamPanel)   ──┼── 独立，可并行
S18-H (名字修正)        ──┘
```

**Codex 分组建议**：
- **Task 1 — 管道 + 通知**（串行）: S18-0 → S18-A + S18-B/C/D/E
  - S18-0 改 `MessageRepository.java` + `MessageService.java` + `P7_MessageList.tsx`
  - S18-A 改 `FollowupScheduler.java`
  - S18-B/C/D/E 统一改 `CrossEndService.java`
- **Task 2 — 前端清理**: S18-F + S18-G + S18-H

---

## 预期效果

| 指标 | S17 后 | S18 后 |
|---|---|---|
| L2 数据真实化 | ~65% | **~70%** |
| L3 业务闭环 | ~48% | **~60%** |

---

## 文件改动清单

| # | 任务 | 文件 | 改动 | 层 | 批次 |
|---|---|---|---|---|---|
| 0 | S18-0 | `MessageRepository.java` | SQL 增加 `OR system:doctorKey` | L3 基础 | 1 |
| 0 | S18-0 | `MessageService.java` | 系统消息 residentKey 特判 | L3 基础 | 1 |
| 0 | S18-0 | `P7_MessageList.tsx` | 系统通知渲染 + 名字修正 | L3 基础 | 1 |
| 1 | S18-A | `FollowupScheduler.java` | 注入 MessageRepo，生成任务后通知医生 | L3 | 1 |
| 2 | S18-B | `CrossEndService.java` | confirmServiceCompletion 后通知医生 | L3 | 1 |
| 3 | S18-C | `CrossEndService.java` | updateReferral 后双端通知 | L3 | 1 |
| 4 | S18-D | `CrossEndService.java` | submitFollowupAnswer 后通知医生 | L3 | 1 |
| 5 | S18-E | `CrossEndService.java` | createReferral 后确认消息给医生 | L3 | 1 |
| 6 | S18-F | `P2_TaskCenter.tsx` | 清理 MOCK_TASKS 初始化 | L2 | 2 |
| 7 | S18-G | `P22_TeamPanel.tsx` | 清理 hardcoded stats | L2 | 2 |
| 8 | S18-H | `P1_Workbench.tsx` + `aiPersonaConfig.ts` | 名字对齐种子数据 | L2 | 2 |

---

## 验证

```bash
# 1. 编译
cd /Users/qq.huang/COPY-practice && mvn compile -pl shared-domain,backend -q

# 2. 启动 H2
mvn spring-boot:run -pl backend -Dspring-boot.run.profiles=h2 &
sleep 8

# 3. 登录
DOC_TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13700137000","password":"doctor123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

PAT_TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13800138000","password":"demo123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

# 4. S18-0 验证：医生端能看到系统消息
curl -s "http://localhost:8080/api/v1/doctor/conversations" \
  -H "Authorization: Bearer $DOC_TOKEN" | python3 -c "
import sys,json
convs = json.load(sys.stdin).get('data', [])
for c in convs:
    print(c.get('residentKey','?'), '|', c.get('lastMessage','')[:50], '|', c.get('isSystem', False))
"

# 5. S18-E 验证：创建转诊 → 双端通知
curl -s -X POST http://localhost:8080/api/v1/doctor/crossend/referrals \
  -H "Authorization: Bearer $DOC_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"patientKey":"li_father","mode":"internal","targetName":"李志远","targetRole":"心内科主任","urgency":"normal","reason":"血压控制不佳"}' | python3 -c "
import sys,json; d=json.load(sys.stdin).get('data',{}); print('referral:', d.get('id'), d.get('status'))
"

# 查医生系统通知
curl -s "http://localhost:8080/api/v1/doctor/conversations" \
  -H "Authorization: Bearer $DOC_TOKEN" | python3 -c "
import sys,json
convs = json.load(sys.stdin).get('data', [])
system_convs = [c for c in convs if c.get('isSystem')]
print('system conversations:', len(system_convs))
for c in system_convs:
    print('  ', c.get('lastMessage','')[:60])
"

# 6. 前端 build
cd /Users/qq.huang/COPY-practice/frontend && npx vite build --mode shanghai

# 7. 四端登录回归
cd /Users/qq.huang/COPY-practice
for CRED in '{"phone":"13900139000","password":"admin123"}' \
            '{"phone":"13700137000","password":"doctor123"}' \
            '{"phone":"13600136000","password":"care123"}' \
            '{"phone":"13800138000","password":"demo123"}'; do
  echo "--- Login: $CRED ---"
  curl -s http://localhost:8080/api/v1/auth/login \
    -H 'Content-Type: application/json' -d "$CRED" | python3 -c "
import sys,json; d=json.load(sys.stdin).get('data',{}); print('name:', d.get('name'), '| role:', d.get('role'))
"
done
```
