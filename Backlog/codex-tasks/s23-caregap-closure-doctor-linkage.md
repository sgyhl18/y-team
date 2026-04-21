# S23: CareGap 闭环补全 + 医生 ID 直连

> **日期**: 2026-04-10 | **状态**: 待执行（S22 之后）
> **类型**: 后端实现（中风险，涉及状态变更+数据库 schema 改动）
> **前置**: S22 完成（CareGapActionService 可用、OverdueTransitionService 可用）
> **目标**: 管理端 CareGap 操作不再报错 + 任务完成可自动关 gap + 医生通知准确送达

---

## Context

**S22 后的残留问题**：

### 问题 A：管理端 CareGap 操作全部报错

S22 解决了逾期检测和自动建任务，但管理员在 MedCareGapPage 上的**手动操作**仍全部经过 `LocalEngineBridge` → 抛 `IllegalStateException`：

| 操作 | 当前调用链 | 失败表现 |
|---|---|---|
| 关闭 gap | Facade → `bridge.closeCareGapInstance()` | 500 错误，前端假装成功后刷新还原 |
| 豁免 gap | Facade → `bridge.exemptCareGapInstance()` | 同上 |
| 上传证据 | Facade → `bridge.addCareGapEvidence()` | **无声数据丢失**（前端吞掉错误显示"已上传"） |
| 豁免(waiver) | Facade → `bridge.waiveCareGapInstance()` | 500（无前端调用者，死代码） |
| 批量评估 | Facade → `bridge.evaluateAllCareGaps()` | 500 错误 |
| 批量自动关闭 | Facade → `bridge.autoCloseEligibleCareGaps()` | 500 错误 |
| 重评触发器 | Facade → `bridge.reEvaluatePendingTriggers()` | 500（无前端调用者） |

### 问题 B：任务完成后 gap 永远不关闭

`TaskCompletionFacade.completeProfileTask()` line 86-94 调用 `bridge.reEvaluateGapAfterTaskCompletion()`，try-catch 吞掉异常。结果：患者完成任务 → gap 状态永远停在 DUE/OVERDUE → 闭环断裂。

### 问题 C：66% 居民的医生通知发给错误的人

- `health_profiles` 只有 `doctor_name`（字符串），没有 `doctor_key`
- `doctor_profiles` 只有 1 条（张建国/doc_main），但种子数据有 3 个医生
- `SystemNotificationService.resolveDoctor()` 做姓名匹配 → 王德辉/李慧芳的 33+33 个居民全部 fallback 到 doc_main
- 重名风险：两个医生同名会导致 `NonUniqueResultException`

---

## 执行计划（4 项）

---

### S23-A: CareGap 实例操作本地实现（close / exempt / waiver / evidence）

**改动文件**: `backend/.../domain/caregap/CareGapAdminFacade.java`

**策略**: 这 4 个操作不涉及规则评估，只是数据库状态变更。不需要引擎，直接在 Facade 里实现。

```java
// ---- 关闭 gap ----
// 原（line 52-54）
public CareGapInstanceDto closeInstance(Long id, Map<String, String> body) {
    return localEngineBridge().closeCareGapInstance(id, body);
}

// 改为：直接操作数据库
public CareGapInstanceDto closeInstance(Long id, Map<String, String> body) {
    return service.closeInstance(id, body);
}

// ---- 豁免 gap ----
// 原（line 56-58）
public CareGapInstanceDto exemptInstance(Long id, Map<String, String> body) {
    return localEngineBridge().exemptCareGapInstance(id, body);
}

// 改为
public CareGapInstanceDto exemptInstance(Long id, Map<String, String> body) {
    return service.exemptInstance(id, body);
}

// ---- waiver ----
// 原（line 60-62）
public CareGapInstanceDto waiverInstance(Long id, Map<String, String> body) {
    return localEngineBridge().waiveCareGapInstance(id, body);
}

// 改为
public CareGapInstanceDto waiverInstance(Long id, Map<String, String> body) {
    return service.waiverInstance(id, body);
}

// ---- 上传证据 ----
// 原（line 64-66）
public CareGapInstanceDto addEvidence(Long id, Map<String, String> body) {
    return localEngineBridge().addCareGapEvidence(id, body);
}

// 改为
public CareGapInstanceDto addEvidence(Long id, Map<String, String> body) {
    return service.addEvidence(id, body);
}
```

**新增方法到 `AdminCareGapService.java`**：

```java
@Transactional
public CareGapInstanceDto closeInstance(Long id, Map<String, String> body) {
    CareGapInstance inst = instanceRepo.findById(id)
        .orElseThrow(() -> new RuntimeException("Instance not found: " + id));

    if (!"DUE".equals(inst.getStatus()) && !"OVERDUE".equals(inst.getStatus())) {
        throw new IllegalStateException("只能关闭 DUE/OVERDUE 状态的缺口，当前状态：" + inst.getStatus());
    }

    inst.setStatus("CLOSED");
    inst.setClosedConditionKey(body.getOrDefault("conditionKey", "MANUAL_CLOSE"));
    instanceRepo.save(inst);

    // 通知医生
    String patientName = notificationService.getPatientName(inst.getPersonaKey());
    notificationService.notifyDoctor(inst.getPersonaKey(),
        patientName + "的「" + inst.getGapName() + "」已关闭（" + inst.getClosedConditionKey() + "）");

    return CareGapInstanceDto.from(inst);
}

@Transactional
public CareGapInstanceDto exemptInstance(Long id, Map<String, String> body) {
    CareGapInstance inst = instanceRepo.findById(id)
        .orElseThrow(() -> new RuntimeException("Instance not found: " + id));

    if (!"DUE".equals(inst.getStatus()) && !"OVERDUE".equals(inst.getStatus())) {
        throw new IllegalStateException("只能豁免 DUE/OVERDUE 状态的缺口");
    }

    inst.setStatus("EXEMPT");
    inst.setExemptReason(body.getOrDefault("reason", ""));
    inst.setExemptBy(body.getOrDefault("operator", "admin"));
    instanceRepo.save(inst);

    return CareGapInstanceDto.from(inst);
}

@Transactional
public CareGapInstanceDto waiverInstance(Long id, Map<String, String> body) {
    CareGapInstance inst = instanceRepo.findById(id)
        .orElseThrow(() -> new RuntimeException("Instance not found: " + id));

    if (!"DUE".equals(inst.getStatus()) && !"OVERDUE".equals(inst.getStatus())) {
        throw new IllegalStateException("只能豁免(waiver) DUE/OVERDUE 状态的缺口");
    }

    inst.setStatus("WAIVED");
    inst.setWaiverType(body.getOrDefault("waiverType", "OTHER"));
    inst.setWaiverReason(body.getOrDefault("reason", ""));
    inst.setWaiverBy(body.getOrDefault("operator", "admin"));
    String expiryStr = body.get("expiryDate");
    if (expiryStr != null && !expiryStr.isBlank()) {
        inst.setWaiverExpiryDate(LocalDate.parse(expiryStr));
    }
    instanceRepo.save(inst);

    return CareGapInstanceDto.from(inst);
}

@Transactional
public CareGapInstanceDto addEvidence(Long id, Map<String, String> body) {
    CareGapInstance inst = instanceRepo.findById(id)
        .orElseThrow(() -> new RuntimeException("Instance not found: " + id));

    // 追加证据到 evidence_json（JSON 数组）
    String existingEvidence = inst.getEvidenceJson();
    String newEntry = body.getOrDefault("evidence", "{}");

    if (existingEvidence == null || existingEvidence.isBlank() || "null".equals(existingEvidence)) {
        inst.setEvidenceJson("[" + newEntry + "]");
    } else {
        // 追加到现有数组末尾
        String trimmed = existingEvidence.trim();
        if (trimmed.endsWith("]")) {
            inst.setEvidenceJson(trimmed.substring(0, trimmed.length() - 1) + "," + newEntry + "]");
        } else {
            inst.setEvidenceJson("[" + trimmed + "," + newEntry + "]");
        }
    }
    instanceRepo.save(inst);

    return CareGapInstanceDto.from(inst);
}
```

**AdminCareGapService 需注入 `SystemNotificationService`**（当前未注入）。

**⚠️ 注意**：这些操作是纯数据库 CRUD，**不涉及业务规则评估**。关闭条件（`closedConditionKey`）由前端传入或默认 `MANUAL_CLOSE`，不做 close_conditions_json 的自动评估——那是引擎的职责。

---

### S23-B: 任务完成后 gap 自动关闭（reEvaluateGapAfterTaskCompletion 本地实现）

**改动文件**: `backend/.../domain/health/TaskCompletionFacade.java`

**现状**（line 82-95）：调用 `localEngineBridge().reEvaluateGapAfterTaskCompletion()` → 抛 ISE → catch 里打 WARN → gap 不关闭。

**策略**：不需要完整的规则引擎评估。任务完成 = 该 gap 的服务已执行，直接关闭即可。

```java
// 原（line 82-95）
LocalEngineBridge.TaskGapReEvalResult gapResult = null;
if (task.getCareGapInstanceId() != null) {
    String semanticType = task.getTaskSemanticType() != null ? task.getTaskSemanticType() : "OTHER";
    try {
        gapResult = localEngineBridge().reEvaluateGapAfterTaskCompletion(
                task.getCareGapInstanceId(), semanticType);
        log.info("Gap re-eval for task {}: closed={}, reason={}", task.getId(),
                gapResult.closed(), gapResult.reason());
    } catch (Exception e) {
        log.warn("Gap re-eval unavailable for task {} (local bridge not loaded): {}",
                task.getId(), e.getMessage());
    }
}

// 改为：本地实现关闭逻辑
LocalEngineBridge.TaskGapReEvalResult gapResult = null;
if (task.getCareGapInstanceId() != null) {
    gapResult = reEvaluateGapLocally(task);
}
```

**新增私有方法**：

```java
private LocalEngineBridge.TaskGapReEvalResult reEvaluateGapLocally(ProfileTask task) {
    try {
        CareGapInstance inst = instanceRepo.findById(task.getCareGapInstanceId()).orElse(null);
        if (inst == null) {
            return new LocalEngineBridge.TaskGapReEvalResult(false, "instance_not_found");
        }

        // 只关闭 DUE/OVERDUE 状态的 gap
        if (!"DUE".equals(inst.getStatus()) && !"OVERDUE".equals(inst.getStatus())) {
            return new LocalEngineBridge.TaskGapReEvalResult(false, "status_not_applicable:" + inst.getStatus());
        }

        // 任务完成 → gap 关闭
        inst.setStatus("CLOSED");
        inst.setClosedConditionKey("TASK_COMPLETED:" + task.getTaskSemanticType());
        instanceRepo.save(inst);

        log.info("Gap {} closed via task completion (task={}, semantic={})",
            inst.getGapCode(), task.getId(), task.getTaskSemanticType());

        // 联合关闭（S22-E 的 tryCloseRelatedGaps）
        try {
            actionService.tryCloseRelatedGaps(inst);
        } catch (Exception e) {
            log.warn("Joint close failed after task completion for {}: {}", inst.getGapCode(), e.getMessage());
        }

        return new LocalEngineBridge.TaskGapReEvalResult(true, "TASK_COMPLETED");
    } catch (Exception e) {
        log.warn("Local gap re-eval failed for task {}: {}", task.getId(), e.getMessage());
        return new LocalEngineBridge.TaskGapReEvalResult(false, "error:" + e.getMessage());
    }
}
```

**TaskCompletionFacade 需新增注入**：
- `CareGapInstanceRepository instanceRepo`（从 shared-domain）
- `CareGapActionService actionService`（S22 新建的，用于联合关闭）

**⚠️ 关键决策**：任务完成 = gap 关闭。这是**最简闭环逻辑**——不做 close_conditions_json 的全量评估（那需要检验结果、表单字段等数据源，超出当前能力）。如果后续需要更精细的关闭条件判断，在 S24+ 引入规则引擎评估。

---

### S23-C: 批量操作本地实现（evaluateAll / autoClose / reEvaluateTriggers）

**改动文件**: `backend/.../domain/caregap/CareGapAdminFacade.java`

这 3 个方法当前都委托给 `LocalEngineBridge`，但在试点阶段可以提供简化的本地实现：

```java
// ---- 批量评估：改为逐人调用远程引擎 ----
// 原（line 72-74）
public int evaluateAll() {
    return localEngineBridge().evaluateAllCareGaps();
}

// 改为：获取所有有慢病的居民，逐个调用已有的 evaluatePersona（走远程引擎）
public int evaluateAll() {
    return service.evaluateAllViaRemote(ruleEngineClient, properties, resultApplier);
}

// ---- 批量自动关闭 ----
// 原（line 84-86）
public int autoClose() {
    return localEngineBridge().autoCloseEligibleCareGaps();
}

// 改为
public int autoClose() {
    return service.autoCloseEligible();
}

// ---- 重评触发器 ----
// 原（line 92-94）
public int reEvaluateTriggers() {
    return localEngineBridge().reEvaluatePendingTriggers();
}

// 改为
public int reEvaluateTriggers() {
    return service.reEvaluatePendingTriggers();
}
```

**AdminCareGapService 新增方法**：

```java
/**
 * 批量评估：获取所有慢病居民，逐个走远程引擎评估
 * 注意：这是 O(n) 的远程调用，试点规模（~100人）可接受，大规模需批量 API
 */
@Transactional
public int evaluateAllViaRemote(RuleEngineClient client, RuleEngineModeProperties props,
                                 RuleEngineResultApplier applier) {
    if (!props.isRemote()) {
        log.warn("evaluateAll requires remote engine mode");
        return 0;
    }

    List<String> personaKeys = instanceRepo.findAll().stream()
        .map(CareGapInstance::getPersonaKey)
        .distinct()
        .toList();

    int created = 0;
    for (String key : personaKeys) {
        try {
            RuleEngineRequestContext ctx = RuleEngineRequestContext.internal("batch-eval-" + key);
            Map<String, Object> result = client.evaluateCareGap(key, ctx);
            applier.applyCareGapResult(key, result);
            created++;
        } catch (Exception e) {
            log.warn("Batch eval failed for {}: {}", key, e.getMessage());
        }
    }
    return created;
}

/**
 * 批量自动关闭：扫描所有 DUE/OVERDUE 实例，检查是否已有完成的关联任务
 */
@Transactional
public int autoCloseEligible() {
    List<CareGapInstance> activeInstances = instanceRepo.findByStatus("DUE");
    activeInstances.addAll(instanceRepo.findByStatus("OVERDUE"));

    int closed = 0;
    for (CareGapInstance inst : activeInstances) {
        // 检查是否有已完成的关联任务
        List<FollowupTask> tasks = followupTaskRepo.findByCareGapInstanceId(inst.getId());
        boolean hasCompletedTask = tasks.stream().anyMatch(t -> "completed".equals(t.getStatus()));

        if (hasCompletedTask) {
            inst.setStatus("CLOSED");
            inst.setClosedConditionKey("AUTO_CLOSE_TASK_DONE");
            instanceRepo.save(inst);
            closed++;
        }
    }
    return closed;
}

/**
 * 重评触发器：当前简化为空操作（EVENT_SCAN 类规则的触发需要外部事件源）
 * 完整实现需要 S24+ 的事件总线
 */
public int reEvaluatePendingTriggers() {
    log.info("reEvaluatePendingTriggers: no-op in current phase (needs event bus, S24+)");
    return 0;
}
```

---

### S23-D: 医生 ID 直连（doctor_key 加到 health_profiles）

**分 3 步**：V67 migration + 实体改动 + resolveDoctor 重构

#### S23-D1: Flyway V68 Migration

> **注意**：V67 已被 S22-F 占用（事件型规则分母修正），所以这里用 V68。如果 S22 还未执行，需要协调版本号。

**新文件**: `backend/src/main/resources/db/migration/V68__doctor_key_on_health_profiles.sql`

```sql
-- S23-D: 医生 ID 直连 —— 从姓名匹配改为 doctor_key 外键

-- 1. 补种 2 个缺失的医生 profile
INSERT IGNORE INTO doctor_profiles (doctor_key, name, phone, department, title, specialty, service_area, active)
VALUES
  ('doc_li_huifang', '李慧芳', '13700137001', '全科医学科', '副主任医师', '慢病管理', '益阳市赫山区龙岭', true),
  ('doc_wang_dehui', '王德辉', '13700137002', '全科医学科', '主治医师', '老年医学', '益阳市赫山区兰溪', true);

-- 2. health_profiles 加 doctor_key 列
ALTER TABLE health_profiles ADD COLUMN doctor_key VARCHAR(50) DEFAULT NULL COMMENT '签约医生 key（FK to doctor_profiles.doctor_key）';
CREATE INDEX idx_hp_doctor_key ON health_profiles(doctor_key);

-- 3. 回填 doctor_key（基于现有 doctor_name → doctor_profiles.name 匹配）
UPDATE health_profiles hp
  JOIN doctor_profiles dp ON hp.doctor_name = dp.name
SET hp.doctor_key = dp.doctor_key
WHERE hp.doctor_name IS NOT NULL AND hp.doctor_name != '';
```

**预期回填结果**：
- 张建国 → doc_main（34 个益阳居民 + 5 个 li_* 家庭 = 39 人）
- 李慧芳 → doc_li_huifang（33 个益阳居民）
- 王德辉 → doc_wang_dehui（33 个益阳居民）
- 共 105 人全部有 doctor_key

#### S23-D2: HealthProfile 实体加 doctorKey

**文件**: `shared-domain/.../domain/profile/HealthProfile.java`

```java
// 在 doctorName 字段下方新增
@Column(name = "doctor_key", length = 50)
private String doctorKey;
```

#### S23-D3: resolveDoctor 重构

**文件**: `backend/.../domain/followup/SystemNotificationService.java`

```java
// 原（line 56-66）：姓名匹配链
public String resolveDoctor(String personaKey) {
    return healthProfileRepository.findByPersonaKey(personaKey)
            .map(HealthProfile::getDoctorName)
            .filter(name -> name != null && !name.isBlank())
            .flatMap(doctorProfileRepository::findByName)
            .map(profile -> profile.getDoctorKey())
            .orElseGet(() -> {
                log.warn("Unable to resolve doctor for personaKey={}", personaKey);
                return null;
            });
}

// 改为：优先用 doctor_key 直连，fallback 到姓名匹配（向后兼容）
public String resolveDoctor(String personaKey) {
    return healthProfileRepository.findByPersonaKey(personaKey)
            .flatMap(hp -> {
                // 1. 优先直连
                if (hp.getDoctorKey() != null && !hp.getDoctorKey().isBlank()) {
                    return Optional.of(hp.getDoctorKey());
                }
                // 2. fallback: 姓名匹配（兼容未回填的数据）
                if (hp.getDoctorName() != null && !hp.getDoctorName().isBlank()) {
                    return doctorProfileRepository.findByName(hp.getDoctorName())
                            .map(dp -> dp.getDoctorKey());
                }
                return Optional.empty();
            })
            .orElseGet(() -> {
                log.warn("Unable to resolve doctor for personaKey={}", personaKey);
                return null;
            });
}
```

#### S23-D4: data.sql H2 种子同步

**文件**: `backend/src/main/resources/data.sql`

在 doctor_profiles INSERT 后追加 2 个新医生：

```sql
INSERT INTO doctor_profiles (doctor_key, name, phone, department, title, specialty, service_area, bio, active)
VALUES ('doc_li_huifang', '李慧芳', '13700137001', '全科医学科', '副主任医师', '慢病管理', '益阳市赫山区龙岭', '社区全科医疗10年经验', true);
INSERT INTO doctor_profiles (doctor_key, name, phone, department, title, specialty, service_area, bio, active)
VALUES ('doc_wang_dehui', '王德辉', '13700137002', '全科医学科', '主治医师', '老年医学', '益阳市赫山区兰溪', '老年健康管理专长', true);
```

在 li_* 家庭 UPDATE 后追加 doctor_key：

```sql
UPDATE health_profiles SET doctor_key = 'doc_main'
WHERE persona_key IN ('li_main', 'li_father', 'li_mother', 'li_wife', 'li_child');
```

#### S23-D5: HealthProfileRepository 加查询

**文件**: `shared-domain/.../domain/profile/HealthProfileRepository.java`

```java
List<HealthProfile> findByDoctorKey(String doctorKey);
```

---

## 执行依赖关系

```
S23-A (close/exempt/waiver/evidence) ──┐
S23-B (任务完成关 gap)                ──┼── A/B/C 独立可并行
S23-C (批量操作)                      ──┘
S23-D (医生 ID 直连)                  ── 独立，可并行
```

所有 4 项独立，可完全并行。

---

## 不做（明确排除）

| 项 | 原因 |
|---|---|
| close_conditions_json 自动评估 | 需要检验结果、表单字段等数据源，引擎职责 |
| evaluateCareGap 本地实现 | 已有远程引擎路径（RuleEngineClient），不需本地 |
| autoCloseForPersona 本地实现 | 已有远程引擎路径（HealthService.recordVital 调用） |
| doctor_profiles 全量补种（所有益阳医生） | 只补 2 个缺失医生（李慧芳/王德辉） |
| doctor_name 列删除 | 保留向后兼容，display 用途 |
| KPI 计算 / 影子结算 | S24 |

---

## 文件改动清单

| # | 任务 | 文件 | 改动 | 新/改 |
|---|---|---|---|---|
| 1 | S23-A | `CareGapAdminFacade.java` | close/exempt/waiver/evidence 4 个方法改调 service | 改 |
| 2 | S23-A | `AdminCareGapService.java` | 新增 closeInstance/exemptInstance/waiverInstance/addEvidence 4 个方法 + 注入 SystemNotificationService | 改 |
| 3 | S23-B | `TaskCompletionFacade.java` | reEvaluateGapAfterTaskCompletion 改为本地实现 + 注入 instanceRepo/actionService | 改 |
| 4 | S23-C | `CareGapAdminFacade.java` | evaluateAll/autoClose/reEvaluateTriggers 改调 service | 改(同#1) |
| 5 | S23-C | `AdminCareGapService.java` | 新增 evaluateAllViaRemote/autoCloseEligible/reEvaluatePendingTriggers | 改(同#2) |
| 6 | S23-D1 | `V68__doctor_key_on_health_profiles.sql` | 补种 2 医生 + ALTER TABLE + 回填 doctor_key | 新建 |
| 7 | S23-D2 | `HealthProfile.java` | 新增 doctorKey 字段 | 改 |
| 8 | S23-D3 | `SystemNotificationService.java` | resolveDoctor() 优先 doctorKey 直连 | 改 |
| 9 | S23-D4 | `data.sql` | 追加 2 个医生 + li_* 家庭 doctor_key | 改 |
| 10 | S23-D5 | `HealthProfileRepository.java` | 新增 findByDoctorKey() | 改 |

---

## 预期效果

| 指标 | S22 后 | S23 后 |
|---|---|---|
| L3 业务闭环 | ~65% | **~72%** |
| CareGap 管理端操作 | 8 个报错 | **0 个报错** |
| 任务完成→gap 关闭 | 断裂（try-catch 吞掉） | **自动关闭** |
| 医生通知准确率 | ~37%（39/105 走对人） | **~100%（105/105 直连）** |
| LocalEngineBridge 活跃抛 ISE 方法数 | 9 个 | **0 个** |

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

# 4. 验证 gap 关闭不再报错
# 先获取一个 DUE 实例 ID
INSTANCE_ID=$(curl -s "http://localhost:8080/api/v1/admin/caregap/instances?status=DUE" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "
import sys,json; data=json.load(sys.stdin).get('data', [])
print(data[0]['id'] if data else 'NONE')
")
echo "Testing close on instance: $INSTANCE_ID"

curl -s -X POST "http://localhost:8080/api/v1/admin/caregap/instances/$INSTANCE_ID/close" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"conditionKey":"MANUAL_CLOSE"}' | python3 -c "
import sys,json; d=json.load(sys.stdin)
data = d.get('data', d)
print('status:', data.get('status'), '| closedCondition:', data.get('closedConditionKey'))
"

# 5. 验证医生 ID 直连
# 检查 health_profiles 是否有 doctor_key
curl -s "http://localhost:8080/api/v1/admin/enrollees" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "
import sys,json; data=json.load(sys.stdin).get('data', [])
for e in data[:10]:
    print(f\"{e.get('personaKey','?'):20s} doctor_name={e.get('doctorName','?'):10s}\")
"

# 6. 验证 3 个医生都有 doctor_profiles
curl -s "http://localhost:8080/api/v1/admin/doctors" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "
import sys,json; data=json.load(sys.stdin).get('data', [])
for d in data:
    print(f\"{d.get('doctorKey','?'):20s} {d.get('name','?')}\")
"

# 7. 前端 build 回归
cd /Users/qq.huang/COPY-practice/frontend && npx vite build --mode shanghai

# 8. 四端登录回归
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

### S23 Walk-through（芹芹人工验证）

#### CareGap 操作（管理端）

| # | 检查项 | 预期 |
|---|---|---|
| 1 | CareGap 管理 → 选一个 DUE 实例 → 点"关闭" | 成功关闭，状态变 CLOSED，刷新后仍为 CLOSED |
| 2 | 选一个 DUE 实例 → 点"豁免" | 成功豁免，状态变 EXEMPT |
| 3 | 选一个 DUE 实例 → 上传证据 | 成功保存，刷新后证据仍在 |
| 4 | 选一个已 CLOSED 的实例 → 点"关闭" | 提示"只能关闭 DUE/OVERDUE 状态"，不允许重复关闭 |
| 5 | 点"批量评估" | 不报 500（远程引擎未连时返回 0） |

#### 任务完成闭环

| # | 检查项 | 预期 |
|---|---|---|
| 1 | 参保人端完成一个绑定了 careGapInstanceId 的任务 | 任务标记完成 + 对应 gap 自动变 CLOSED |
| 2 | 管理端查看该 gap | closedConditionKey = "TASK_COMPLETED:{semanticType}" |
| 3 | 医生端收到通知 | "[患者名]已完成「XX」，照护缺口已关闭" |

#### 医生直连

| # | 检查项 | 预期 |
|---|---|---|
| 1 | 管理端 → 医生列表 | 显示 3 个医生（张建国/李慧芳/王德辉），而非只有 1 个 |
| 2 | 选一个李慧芳的居民 → 触发通知 | 通知发到 doc_li_huifang，不是 doc_main |
| 3 | 选一个王德辉的居民 → 触发通知 | 通知发到 doc_wang_dehui，不是 doc_main |
| 4 | li_father 触发通知 | 通知发到 doc_main（正确） |
