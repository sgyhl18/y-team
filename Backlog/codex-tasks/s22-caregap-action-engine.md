# S22: CareGap 执行引擎 — 从识别到行动

> **日期**: 2026-04-10 | **状态**: 待执行
> **类型**: 后端实现（中风险，涉及状态机+定时任务+消息）
> **前置**: S19 完成（StageTransitionService 可用）、S18 完成（系统消息管道可用）
> **目标**: 让 auto_actions_json 从死配置变活——逾期检测 + 自动建任务 + 发提醒 + 升级主管

---

## Context

**现状**：
- 52 条 CareGap 规则在 `care_gap_defs` 表中，其中 29 条配有 `auto_actions_json`（V25:25 + V40:1 + V44:3）
- `OverdueScheduler` 每天 02:03 调用 `CareGapAdminFacade.checkOverdue()`，但底层 `LocalEngineBridge.checkAndTransitionOverdue()` 抛 `IllegalStateException`
- `AdminCareGapService.dispatchGapToDoctor()` 已有完整的"派单"链路（CareGap → FollowupTask → ProfileTask），但只支持手动触发
- `SystemNotificationService` 已有 `notify()` / `notifyDoctor()` / `notifyBoth()` 方法
- 没有任何代码读取 `auto_actions_json` 并执行动作

**芹芹确认的业务决策**：
1. **逾期立即触发**：DUE→OVERDUE 后立即执行 OVERDUE 类 auto_actions
2. **CREATE_WORK_ORDER 走现有派单链路**（方案 B）：不扩展 WorkOrderType 枚举，复用 FollowupTask + ProfileTask
3. **REMIND 分级双发**：DUE 轻提醒（医生必发+患者建议发），OVERDUE 强提醒（医生+患者必发）
4. **升级主管 ESCALATE_SUPERVISOR**：OVERDUE >30天，升级到 doctor_team_leader，fallback admin:{institutionCode}
5. **范围**：29 条有动作规则 + 修正 V47 事件型 8 条 include_in_denominator=FALSE
6. **推到 S23+**：PUSH_NOTIFICATION 模板引擎

---

## 执行计划（6 项）

---

### S22-A: CareGapActionService — 核心执行器（新建）

**新文件**: `backend/src/main/java/com/hgi/healtharchive/domain/caregap/CareGapActionService.java`

**职责**: 解析 `auto_actions_json` 并执行动作。被 `checkAndTransitionOverdue` 和 DUE 通知逻辑调用。

**核心方法**：

```java
@Service
@RequiredArgsConstructor
@Slf4j
public class CareGapActionService {

    private final AdminCareGapService gapService;
    private final SystemNotificationService notificationService;
    private final CareGapDefRepository defRepo;
    // ...

    /**
     * 执行指定触发时机的所有动作
     * @param instance  缺口实例
     * @param trigger   "DUE" 或 "OVERDUE"
     */
    public void executeActions(CareGapInstance instance, String trigger) {
        CareGapDef def = defRepo.findByGapCode(instance.getGapCode()).orElse(null);
        if (def == null || def.getAutoActionsJson() == null) return;

        List<AutoAction> actions = parseActions(def.getAutoActionsJson());
        for (AutoAction action : actions) {
            if (!trigger.equals(action.trigger)) continue;
            try {
                switch (action.action) {
                    case "CREATE_WORK_ORDER" -> handleCreateTask(instance, action, def);
                    case "REMIND"            -> handleRemind(instance, trigger, def);
                    default -> log.warn("Unknown action type: {}", action.action);
                }
            } catch (Exception e) {
                log.error("Action execution failed for {} / {}: {}",
                    instance.getGapCode(), action.action, e.getMessage());
            }
        }
    }
}
```

**handleCreateTask**：调用 `AdminCareGapService.dispatchGapToDoctor()` 的**改良版**（见 S22-B），自动解析 doctorKey：

```java
private void handleCreateTask(CareGapInstance instance, AutoAction action, CareGapDef def) {
    // 自动解析医生
    String doctorKey = notificationService.resolveDoctor(instance.getPersonaKey());
    if (doctorKey == null) doctorKey = "doc_main"; // fallback

    // 复用现有派单链路
    gapService.autoDispatchGapToDoctor(instance.getId(), doctorKey, action.workOrderType);

    // 通知医生
    String patientName = notificationService.getPatientName(instance.getPersonaKey());
    notificationService.notify(doctorKey,
        patientName + "的「" + def.getGapName() + "」已逾期，系统已自动派发任务，请及时处理");
}
```

**handleRemind**：根据触发阶段分级发送：

```java
private void handleRemind(CareGapInstance instance, String trigger, CareGapDef def) {
    String patientName = notificationService.getPatientName(instance.getPersonaKey());
    String gapName = def.getGapName();

    if ("DUE".equals(trigger)) {
        // 轻提醒：医生必发 + 患者建议发
        notificationService.notifyBoth(
            instance.getPersonaKey(),
            "您有一项健康任务：「" + gapName + "」即将到期，请尽快完成",
            patientName + "的「" + gapName + "」即将到期，请安排处理"
        );
    } else {
        // 强提醒：医生+患者必发
        notificationService.notifyBoth(
            instance.getPersonaKey(),
            "您有一项健康任务：「" + gapName + "」已逾期，请尽快完成",
            patientName + "的「" + gapName + "」已逾期，请尽快处理"
        );
    }
}
```

**AutoAction 内部结构**（解析 JSON）：

```java
record AutoAction(String trigger, String action, String workOrderType, String template) {}

private List<AutoAction> parseActions(String json) {
    if (json == null || json.isBlank() || "{}".equals(json.trim())) {
        return List.of();
    }
    // Jackson ObjectMapper 解析 JSON 数组
    // ...
}
```

---

### S22-B: AdminCareGapService 扩展自动派单方法

**文件**: `backend/src/main/java/com/hgi/healtharchive/domain/caregap/AdminCareGapService.java`

**改动**: 新增 `autoDispatchGapToDoctor()` 方法，基于现有 `dispatchGapToDoctor()`（line 112-172），但：

1. 接受 `doctorKey` 和 `workOrderType` 参数（而非从 request body 读取）
2. 根据 `workOrderType` 动态设置任务属性（而非硬编码"上传血压数据"）

```java
@Transactional
public Map<String, Object> autoDispatchGapToDoctor(Long instanceId, String doctorKey, String workOrderType) {
    CareGapInstance inst = instanceRepo.findById(instanceId)
            .orElseThrow(() -> new RuntimeException("Instance not found: " + instanceId));

    if (!"DUE".equals(inst.getStatus()) && !"OVERDUE".equals(inst.getStatus())) {
        return Map.of("skipped", true, "reason", "status=" + inst.getStatus());
    }

    // 检查是否已有活跃的 FollowupTask 绑定此 instance，避免重复派单
    if (followupTaskRepo.findByCareGapInstanceId(inst.getId()).stream()
            .anyMatch(ft -> "pending".equals(ft.getStatus()))) {
        return Map.of("skipped", true, "reason", "已有待办任务");
    }

    // 工单类型 → 任务属性映射
    TaskMapping mapping = TASK_TYPE_MAP.getOrDefault(workOrderType, DEFAULT_MAPPING);

    FollowupTask ft = new FollowupTask();
    ft.setPatientKey(inst.getPersonaKey());
    ft.setDoctorKey(doctorKey);
    ft.setTaskNo("G" + LocalDate.now().format(DateTimeFormatter.ofPattern("yyyyMMdd"))
            + ThreadLocalRandom.current().nextInt(100, 999));
    ft.setTaskType(mapping.taskColor);       // "红"/"黄"/"蓝"
    ft.setDiseaseName(inst.getGapName());
    ft.setTriggerSource("CareGap自动派发");
    ft.setDueDate(inst.getDueDate() != null ? inst.getDueDate() : LocalDate.now().plusDays(7));
    ft.setStatus("pending");
    ft.setPushToPatient(true);
    ft.setReason("CareGap " + inst.getGapCode() + " " + inst.getStatus());
    ft.setCareGapInstanceId(inst.getId());
    ft = followupTaskRepo.save(ft);

    ProfileTask pt = new ProfileTask();
    pt.setPersonaKey(inst.getPersonaKey());
    pt.setTitle(mapping.taskTitle);
    pt.setDescription(mapping.taskDescription);
    pt.setHgiBoost(mapping.hgiBoost);
    pt.setPriority(mapping.priority);
    pt.setActionType(mapping.actionType);
    pt.setActionLabel(mapping.actionLabel);
    pt.setTaskType(mapping.taskType);
    pt.setCompleted(false);
    pt.setSourceType("caregap_auto");
    pt.setSourceId(ft.getId());
    pt.setDoctorKey(doctorKey);
    pt.setCareGapInstanceId(inst.getId());
    pt.setTriggersRecalc(mapping.triggersRecalc);
    pt.setTaskSemanticType(mapping.semanticType);
    pt.setDisplayStatus("VISIBLE");
    pt.setDisplayPriority(5);
    pt.setUnlockPoints(mapping.unlockPoints);
    pt = profileTaskRepo.save(pt);

    ft.setPatientTaskId(pt.getId());
    followupTaskRepo.save(ft);

    return Map.of(
        "instanceId", instanceId,
        "followupTaskId", ft.getId(),
        "profileTaskId", pt.getId(),
        "gapCode", inst.getGapCode(),
        "workOrderType", workOrderType
    );
}
```

**工单类型映射表**（静态常量，需芹芹确认后写死）：

```java
// ⚠️ 以下映射由芹芹确认，不可自行修改
private static final Map<String, TaskMapping> TASK_TYPE_MAP = Map.of(
    "WO_FU_HTN",      new TaskMapping("高血压随访", "完成血压测量并记录", "红", "high",
                                       "blood_pressure", "去测量", "MONITORING", "MONITORING",
                                       "FULL_H_RECALC", 2, 10),
    "WO_FU_DM",       new TaskMapping("糖尿病随访", "完成血糖检测并记录", "红", "high",
                                       "blood_glucose", "去检测", "MONITORING", "MONITORING",
                                       "FULL_H_RECALC", 2, 10),
    "WO_FU_COMBINED", new TaskMapping("综合慢病随访", "完成血压和血糖综合检测", "红", "high",
                                       "combined_vital", "去检查", "FOLLOWUP", "FOLLOWUP",
                                       "FULL_H_RECALC", 3, 15),
    "WO_MED_REVIEW",  new TaskMapping("用药方案复查", "请前往签约医生处进行用药方案评估", "黄", "medium",
                                       "med_review", "去复查", "MED_REVIEW", "MED_REVIEW",
                                       null, 2, 10),
    "WO_LAB_RECALL",  new TaskMapping("检验项目催办", "您有待完成的检验项目，请尽快前往检测", "黄", "medium",
                                       "lab_recall", "去检验", "SCREENING", "SCREENING",
                                       null, 2, 8),
    "WO_EDU",         new TaskMapping("健康教育", "请完成本期健康教育课程", "蓝", "low",
                                       "health_edu", "去学习", "EDUCATION", "EDUCATION",
                                       null, 1, 5),
    "WO_FU_COMBO",    new TaskMapping("转诊回转随访", "转诊后需完成回转随访确认", "红", "high",
                                       "referral_followup", "去随访", "FOLLOWUP", "FOLLOWUP",
                                       null, 2, 10)
);

record TaskMapping(String taskTitle, String taskDescription, String taskColor, String priority,
                   String actionType, String actionLabel, String taskType, String semanticType,
                   String triggersRecalc, int hgiBoost, int unlockPoints) {}
```

**⚠️ 注意**：`TASK_TYPE_MAP` 的内容（任务标题、描述、颜色、积分等）涉及业务规则。以上是基于现有 `dispatchGapToDoctor()` 硬编码逻辑（"上传血压数据"）推导的合理默认值，**实际文案可能需要芹芹确认**。但映射结构本身（7 种工单类型 → 7 种任务配置）已确认。

---

### S22-C: 逾期检测实现 — 替换 LocalEngineBridge.checkAndTransitionOverdue()

**文件**: `backend/src/main/java/com/hgi/healtharchive/domain/caregap/CareGapAdminFacade.java`

**改动**: `checkOverdue()` 方法不再调用 `LocalEngineBridge`，改为本地实现：

```java
// 原（line 68-70）
public int checkOverdue() {
    return localEngineBridge().checkAndTransitionOverdue();
}

// 改为
public int checkOverdue() {
    return overdueTransitionService.checkAndTransitionOverdue();
}
```

**新文件**: `backend/src/main/java/com/hgi/healtharchive/domain/caregap/OverdueTransitionService.java`

```java
@Service
@RequiredArgsConstructor
@Slf4j
public class OverdueTransitionService {

    private final CareGapInstanceRepository instanceRepo;
    private final CareGapDefRepository defRepo;
    private final CareGapActionService actionService;

    @Transactional
    public int checkAndTransitionOverdue() {
        List<CareGapInstance> dueInstances = instanceRepo.findByStatus("DUE");
        int transitioned = 0;
        LocalDate today = LocalDate.now();

        for (CareGapInstance inst : dueInstances) {
            CareGapDef def = defRepo.findByGapCode(inst.getGapCode()).orElse(null);
            if (def == null) continue;

            int overdueThresholdDays = parseOverdueThreshold(def.getScheduleJson());
            LocalDate overdueDate = inst.getDueDate().plusDays(overdueThresholdDays);

            if (!today.isBefore(overdueDate)) {
                inst.setStatus("OVERDUE");
                instanceRepo.save(inst);
                transitioned++;

                // 逾期当天立即触发 OVERDUE 动作（芹芹 2026-04-10 确认）
                try {
                    actionService.executeActions(inst, "OVERDUE");
                } catch (Exception e) {
                    log.error("Auto action execution failed after overdue transition for {}: {}",
                        inst.getGapCode(), e.getMessage());
                }
            }
        }

        log.info("Overdue sweep: {} instances transitioned DUE -> OVERDUE", transitioned);
        return transitioned;
    }

    private int parseOverdueThreshold(String scheduleJson) {
        // 解析 scheduleJson 中的 overdue_threshold_days，默认 14 天
        if (scheduleJson == null || scheduleJson.isBlank()) return 14;
        try {
            var node = new ObjectMapper().readTree(scheduleJson);
            return node.has("overdue_threshold_days")
                ? node.get("overdue_threshold_days").asInt(14) : 14;
        } catch (Exception e) {
            return 14;
        }
    }
}
```

**同时改 OverdueScheduler**（line 15-19）：DUE 到期的 REMIND 也在定时任务中处理：

```java
@Scheduled(cron = "0 3 2 * * *")
public void dailyOverdueSweep() {
    log.info("[OverdueScheduler] Starting daily sweep...");

    // 1. DUE 到期提醒（触发 DUE 类 auto_actions）
    int reminded = facade.remindDueGaps();
    log.info("[OverdueScheduler] DUE reminders sent: {}", reminded);

    // 2. DUE → OVERDUE 转换（触发 OVERDUE 类 auto_actions）
    int transitioned = facade.checkOverdue();
    log.info("[OverdueScheduler] Overdue transitions: {}", transitioned);

    // 3. 超30天升级主管
    int escalated = facade.escalateLongOverdue();
    log.info("[OverdueScheduler] Escalated to supervisor: {}", escalated);
}
```

---

### S22-D: DUE 到期提醒 + 超30天升级主管

**文件**: `backend/src/main/java/com/hgi/healtharchive/domain/caregap/CareGapAdminFacade.java`

**新增两个方法**：

```java
/**
 * 扫描所有 DUE 实例，对到期的执行 DUE 类 auto_actions（REMIND）
 */
public int remindDueGaps() {
    return dueReminderService.sendDueReminders();
}

/**
 * 扫描所有 OVERDUE > 30天未处理的，升级主管
 */
public int escalateLongOverdue() {
    return escalationService.escalateLongOverdue();
}
```

**新文件**: `backend/src/main/java/com/hgi/healtharchive/domain/caregap/DueReminderService.java`

```java
@Service
@RequiredArgsConstructor
@Slf4j
public class DueReminderService {

    private final CareGapInstanceRepository instanceRepo;
    private final CareGapDefRepository defRepo;
    private final CareGapActionService actionService;

    @Transactional(readOnly = true)
    public int sendDueReminders() {
        List<CareGapInstance> dueInstances = instanceRepo.findByStatus("DUE");
        int reminded = 0;
        LocalDate today = LocalDate.now();

        for (CareGapInstance inst : dueInstances) {
            CareGapDef def = defRepo.findByGapCode(inst.getGapCode()).orElse(null);
            if (def == null) continue;

            // 只在 due_date 当天触发 DUE 类动作（避免重复）
            if (today.equals(inst.getDueDate())) {
                actionService.executeActions(inst, "DUE");
                reminded++;
            }
        }
        return reminded;
    }
}
```

**新文件**: `backend/src/main/java/com/hgi/healtharchive/domain/caregap/EscalationService.java`

```java
@Service
@RequiredArgsConstructor
@Slf4j
public class EscalationService {

    private final CareGapInstanceRepository instanceRepo;
    private final SystemNotificationService notificationService;
    private final HealthProfileRepository healthProfileRepo;

    private static final int ESCALATION_THRESHOLD_DAYS = 30;

    @Transactional(readOnly = true)
    public int escalateLongOverdue() {
        List<CareGapInstance> overdueInstances = instanceRepo.findByStatus("OVERDUE");
        int escalated = 0;
        LocalDate threshold = LocalDate.now().minusDays(ESCALATION_THRESHOLD_DAYS);

        for (CareGapInstance inst : overdueInstances) {
            // 逾期超过30天：due_date + overdue_threshold 已过 > 30天
            // 简化判断：updatedAt（转为OVERDUE的时间）距今超过30天
            if (inst.getUpdatedAt() != null
                && inst.getUpdatedAt().toLocalDate().isBefore(threshold)) {

                String patientName = notificationService.getPatientName(inst.getPersonaKey());
                String teamName = inst.getTeamName();

                // 升级到团队负责人（doctor_team_leader）
                // fallback: admin:{institutionCode}
                String supervisorKey = resolveSupervisor(inst.getPersonaKey(), teamName);
                if (supervisorKey != null) {
                    notificationService.notify(supervisorKey,
                        "【升级通知】" + patientName + "的「" + inst.getGapName()
                        + "」已逾期超过30天未处理，请督促跟进");
                    escalated++;
                }
            }
        }
        return escalated;
    }

    private String resolveSupervisor(String personaKey, String teamName) {
        // 1. 尝试查找团队负责人（当前没有 team_leader 字段，fallback）
        // 2. fallback: admin:default
        // TODO: 当引入 doctor_team_leader 角色后，优先走 team leader
        String institutionCode = healthProfileRepo.findByPersonaKey(personaKey)
            .map(hp -> hp.getInstitutionCode())
            .filter(code -> code != null && !code.isBlank())
            .orElse("default");
        return "admin:" + institutionCode;
    }
}
```

**⚠️ 注意**：当前系统没有 `doctor_team_leader` 角色。S22 阶段升级目标先 fallback 到 `admin:{institutionCode}`（与 S21-B 的管理端接收人一致）。后续引入团队角色后再优化。

---

### S22-E: 联合关闭逻辑（COMBO_CHRONIC_MGMT 关多 gap）

**文件**: `backend/src/main/java/com/hgi/healtharchive/domain/caregap/CareGapActionService.java`（追加方法）

现有 `COMBO_CHRONIC_MGMT` 规则的 `schedule_json` 包含 `"closes_gap_codes":["HTN_BP_MEAS_Q3","DM_FPG_MEAS"]`。

当 COMBO_CHRONIC_MGMT 的工单完成后（通过 TaskCompletionFacade 链路），需要同时尝试关闭关联的 gap：

```java
/**
 * 联合关闭：一个工单完成可关闭多个 gap
 * 被 TaskCompletionFacade gap re-eval 成功后调用
 */
public void tryCloseRelatedGaps(CareGapInstance closedInstance) {
    CareGapDef def = defRepo.findByGapCode(closedInstance.getGapCode()).orElse(null);
    if (def == null) return;

    List<String> closesGapCodes = parseClosesGapCodes(def.getScheduleJson());
    if (closesGapCodes.isEmpty()) return;

    for (String relatedGapCode : closesGapCodes) {
        List<CareGapInstance> relatedInstances = instanceRepo
            .findByPersonaKeyAndGapCodeAndStatusIn(
                closedInstance.getPersonaKey(), relatedGapCode, List.of("DUE", "OVERDUE"));

        for (CareGapInstance related : relatedInstances) {
            related.setStatus("CLOSED");
            related.setClosedConditionKey("COMBO_JOINT_CLOSE");
            instanceRepo.save(related);
            log.info("Joint close: {} closed via {}", relatedGapCode, closedInstance.getGapCode());
        }
    }
}
```

**CareGapInstanceRepository 需新增查询**：

```java
List<CareGapInstance> findByPersonaKeyAndGapCodeAndStatusIn(
    String personaKey, String gapCode, Collection<String> statuses);
```

**TaskCompletionFacade 改动**（line 82-95）：在 gap 关闭成功后，尝试联合关闭：

```java
// 现有 gap re-eval 逻辑后追加
if (gapResult != null && gapResult.closed() && task.getCareGapInstanceId() != null) {
    try {
        CareGapInstance closedInst = instanceRepo.findById(task.getCareGapInstanceId()).orElse(null);
        if (closedInst != null) {
            actionService.tryCloseRelatedGaps(closedInst);
        }
    } catch (Exception e) {
        log.warn("Joint close failed for instance {}: {}", task.getCareGapInstanceId(), e.getMessage());
    }
}
```

---

### S22-F: Flyway V67 — 修正 V47 事件型规则分母标记

**新文件**: `backend/src/main/resources/db/migration/V67__caregap_event_denominator_fix.sql`

```sql
-- S22-F: 事件型规则不计入 Gap 关闭率分母（芹芹 2026-04-10 确认第③条边界）
UPDATE care_gap_defs
SET include_in_denominator = FALSE
WHERE trigger_mode = 'EVENT_SCAN';
-- 影响 8 条规则：POST_ACS_CARDIAC_REHAB, POST_ACS_LIPID_RECHECK_4_8W,
-- HF_POST_DISCHARGE_30D, AF_POST_EVENT_FOLLOWUP, CREATININE_ABNORMAL_REPEAT,
-- HYPERKALEMIA_72H_ACTION, COPD_POST_EXAC_FOLLOWUP, ASTHMA_POST_ED_FOLLOWUP
```

**同步 data.sql**（如 H2 profile 有 V47 规则的话需同步）：检查 data.sql 是否有 V47 规则，如无则不需要改。

---

## 执行依赖关系

```
S22-A (CareGapActionService 核心) ──→ S22-B (autoDispatch 扩展)
                                  ──→ S22-C (逾期检测实现)
                                  ──→ S22-D (DUE提醒 + 升级主管)
                                  ──→ S22-E (联合关闭)
S22-F (V67 migration) ── 独立，可并行
```

实际执行顺序建议：
1. **先做 S22-A + S22-B**（核心动作执行器 + 派单扩展）
2. **再做 S22-C**（逾期检测，依赖 S22-A）
3. **再做 S22-D**（DUE 提醒 + 升级，依赖 S22-A）
4. **S22-E**（联合关闭，依赖 S22-A）
5. **S22-F**（独立 migration，任何时候都可以做）

---

## 不做（明确排除）

| 项 | 原因 |
|---|---|
| PUSH_NOTIFICATION 模板引擎 | 只有 1 条规则用到，推 S23+ |
| V46/V47 空动作规则配置动作 | 本阶段只实现消费逻辑，不扩规则库 |
| 替换 LocalEngineBridge 全部 28 方法 | 只替换 checkAndTransitionOverdue 1 个调用链 |
| WorkOrderType 枚举扩展 | 走现有 FollowupTask+ProfileTask 链路 |
| doctor_team_leader 角色模型 | 升级主管先 fallback 到 admin:{institutionCode} |
| Gap re-evaluation（reEvaluateGapAfterTaskCompletion 实现） | 已有 try-catch 降级（line 86-94），S22 不改 |

---

## 文件改动清单

| # | 任务 | 文件 | 改动 | 新/改 |
|---|---|---|---|---|
| 1 | S22-A | `CareGapActionService.java` | 核心执行器：解析 auto_actions_json + 执行 CREATE_TASK/REMIND | 新建 |
| 2 | S22-B | `AdminCareGapService.java` | 新增 autoDispatchGapToDoctor() + TASK_TYPE_MAP | 改 |
| 3 | S22-B | `FollowupTaskRepository.java` | 新增 findByCareGapInstanceId() 查询 | 改 |
| 4 | S22-C | `OverdueTransitionService.java` | 逾期检测：DUE→OVERDUE + 立即触发动作 | 新建 |
| 5 | S22-C | `CareGapAdminFacade.java` | checkOverdue() 改调 OverdueTransitionService | 改 |
| 6 | S22-C | `OverdueScheduler.java` | 扩展为 3 段：DUE 提醒 + 逾期转换 + 升级主管 | 改 |
| 7 | S22-D | `DueReminderService.java` | DUE 到期日发送 REMIND 动作 | 新建 |
| 8 | S22-D | `EscalationService.java` | OVERDUE >30天升级主管 | 新建 |
| 9 | S22-D | `CareGapAdminFacade.java` | 新增 remindDueGaps() + escalateLongOverdue() | 改 |
| 10 | S22-E | `CareGapActionService.java` | 追加 tryCloseRelatedGaps() 联合关闭 | 改 |
| 11 | S22-E | `CareGapInstanceRepository.java` | 新增 findByPersonaKeyAndGapCodeAndStatusIn() | 改 |
| 12 | S22-E | `TaskCompletionFacade.java` | gap 关闭后尝试联合关闭 | 改 |
| 13 | S22-F | `V67__caregap_event_denominator_fix.sql` | 事件型规则 include_in_denominator=FALSE | 新建 |

---

## 预期效果

| 指标 | S19 后 | S22 后 |
|---|---|---|
| L2 数据真实性 | ~73% | ~73%（S22 不改数据来源） |
| L3 业务闭环 | ~56% | **~65%** |
| auto_actions 可执行 | 0/29 | **29/29** |
| 逾期检测 | 抛异常 | **每天自动** |
| 升级主管 | 无 | **>30天自动升级** |
| 联合关闭 | 无 | **COMBO 一单关多 gap** |
| V47 分母修正 | 8 条 TRUE | **8 条 FALSE** |

---

## 验证

```bash
# 1. 编译
cd /Users/qq.huang/COPY-practice && mvn compile -pl shared-domain,backend -q

# 2. 启动 H2
mvn spring-boot:run -pl backend -Dspring-boot.run.profiles=h2 &
sleep 8

# 3. 登录
ADMIN_TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13900139000","password":"admin123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

# 4. 验证逾期检测不再抛异常
curl -s -X POST http://localhost:8080/api/v1/admin/caregap/check-overdue \
  -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "
import sys,json; d=json.load(sys.stdin); print('transitioned:', d.get('data', d))
"

# 5. 验证 gap 实例列表（应有种子数据的 li_father HTN_BP_CTRL）
curl -s http://localhost:8080/api/v1/admin/caregap/instances \
  -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "
import sys,json; data=json.load(sys.stdin).get('data', [])
for i in data:
    print(f\"{i.get('gapCode'):30s} {i.get('status'):10s} {i.get('personaKey')}\")
"

# 6. 验证 V47 规则 include_in_denominator 已修正
curl -s http://localhost:8080/api/v1/admin/caregap/defs \
  -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "
import sys,json; defs=json.load(sys.stdin).get('data', [])
event_rules = [d for d in defs if d.get('triggerMode') == 'EVENT_SCAN']
for r in event_rules:
    print(f\"{r.get('gapCode'):35s} include_in_denom={r.get('includeInDenominator')}\")
"

# 7. 验证系统消息（检查 messages 表是否有 REMIND/通知消息）
curl -s http://localhost:8080/api/v1/messages/system:doc_main \
  -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "
import sys,json; msgs=json.load(sys.stdin).get('data', {}).get('messages', [])
for m in msgs[-5:]:
    print(f\"[{m.get('createdAt','')}] {m.get('content','')[:60]}\")
"

# 8. 前端 build 回归
cd /Users/qq.huang/COPY-practice/frontend && npx vite build --mode shanghai

# 9. 四端登录回归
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

### S22 Walk-through（芹芹人工验证）

#### 逾期检测

| # | 检查项 | 预期 |
|---|---|---|
| 1 | 管理端 → CareGap 管理 → "逾期检测"按钮 | 不报错，返回转换数量 |
| 2 | 种子 li_father 的 HTN_BP_CTRL（DUE, due=2026-07-01） | 未到期→保持 DUE |
| 3 | 手动修改种子 due_date 为过去日期后重新检测 | 转为 OVERDUE + 收到系统消息 |

#### 自动建任务

| # | 检查项 | 预期 |
|---|---|---|
| 1 | 逾期检测触发后，医生端出现新的随访任务 | FollowupTask 状态=pending |
| 2 | 参保人端出现新的健康任务 | ProfileTask 与 FollowupTask 绑定 |
| 3 | 任务标题根据工单类型不同（非统一"上传血压数据"） | WO_FU_HTN→"高血压随访"，WO_LAB_RECALL→"检验项目催办" |

#### 提醒消息

| # | 检查项 | 预期 |
|---|---|---|
| 1 | DUE 到期日 → 系统消息 | 医生收到"即将到期"，患者收到"请尽快完成" |
| 2 | OVERDUE 转换日 → 系统消息 | 医生收到"已逾期"，患者收到"已逾期" |
| 3 | 不重复发送（同一 instance 不重复触发同类消息） | 第二天不再重复 |

#### 升级主管

| # | 检查项 | 预期 |
|---|---|---|
| 1 | OVERDUE 超过 30 天的 instance | admin:default 收到"升级通知" |
| 2 | OVERDUE 不到 30 天的 instance | 不触发升级 |

#### 联合关闭

| # | 检查项 | 预期 |
|---|---|---|
| 1 | COMBO_CHRONIC_MGMT 任务完成 | 同时关闭 HTN_BP_MEAS_Q3 和 DM_FPG_MEAS |
| 2 | 单独 HTN 任务完成 | 不联合关闭其他 gap |

#### V47 分母修正

| # | 检查项 | 预期 |
|---|---|---|
| 1 | 管理端 → CareGap 规则列表 → 筛选事件型 | 8 条规则 include_in_denominator = false |
