# B-001 Task A: COPY-practice 侧改动

> **仓库**: COPY-practice (本仓库)
> **前置**: 无，可独立执行
> **验证**: `mvn compile -pl shared-domain,backend` 通过 + 前端 `npx vite build --mode shanghai` 通过

---

## 背景

B-001 是"高血压血压监测 CareGap 端到端"故事。本任务只涉及 COPY-practice 仓库（shared-domain + backend + frontend）。引擎侧（rule-engine / rule-engine-service）的改动在 Task B（gryby-engine 仓库）中完成。

**目标人物**: `li_father`（77岁，高血压+脑卒中，R3）
**目标规则**: `HTN_BP_CTRL`（OUTCOME 型，血压达标管理）

**重要架构约束**: A5 分仓后，backend 不直接调引擎逻辑。所有引擎调用走 RuleEngineClient（remote HTTP）。本任务中 HealthService 调用 ruleEngineClient.autoCloseForPersona()，该方法的远程实现在 Task B 中添加。

---

## Step 1: data.sql — Seed 数据

**文件**: `backend/src/main/resources/data.sql`

在 care_gap_defs INSERT 块之后追加（找到 care_gap_instances 相关 INSERT 附近）：

```sql
-- ═══ B-001: threshold profiles (H2 only) ═══
INSERT INTO care_gap_threshold_profiles (profile_code, profile_name, thresholds_json) VALUES
('BP_CONTROL_DEFAULT', '血压控制-标准', '{"systolic_target":140,"diastolic_target":90,"unit":"mmHg"}'),
('BP_CONTROL_DM',      '血压控制-糖尿病', '{"systolic_target":130,"diastolic_target":80,"unit":"mmHg"}');

-- ═══ B-001: DUE instance for li_father ═══
INSERT INTO care_gap_instances
  (gap_code, gap_name, persona_key, patient_name, due_date, anchor_date, status, risk_level, team_name)
VALUES
  ('HTN_BP_CTRL', '血压达标管理', 'li_father', '李大爷', '2026-07-01', '2026-04-01', 'DUE', 'R3', 'team_default');
```

**注意**:
- 先确认 `care_gap_threshold_profiles` 表的 CREATE TABLE 是否已在 data.sql 中（H2 ddl-auto 模式下可能由 JPA 自动建）。如果 data.sql 中没有建表语句，检查是否有对应的 JPA Entity `CareGapThresholdProfile`。如果 Entity 存在则 H2 会自动建表，直接 INSERT 即可。
- 如果 `care_gap_threshold_profiles` 表不存在也没有 Entity，需要在 data.sql 顶部加 CREATE TABLE：
```sql
CREATE TABLE IF NOT EXISTS care_gap_threshold_profiles (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    profile_code VARCHAR(50) NOT NULL UNIQUE,
    profile_name VARCHAR(100),
    thresholds_json TEXT
);
```

**验证**: 启动后 `GET /api/v1/admin/caregap/instances?status=DUE` 返回包含 li_father 的 HTN_BP_CTRL 实例。

---

## Step 2: CareGapPort + JpaCareGapAdapter 加 threshold profile 查询

### 2a. CareGapPort 接口

**文件**: `shared-domain/src/main/java/com/hgi/healtharchive/domain/port/CareGapPort.java`

新增方法签名：
```java
Optional<CareGapThresholdProfile> findThresholdProfileByCode(String profileCode);
```

需要 import `com.hgi.healtharchive.domain.caregap.CareGapThresholdProfile`。如果这个类不存在，在 `shared-domain/src/main/java/com/hgi/healtharchive/domain/caregap/` 下创建：

```java
package com.hgi.healtharchive.domain.caregap;

import jakarta.persistence.*;
import lombok.Data;

@Entity
@Table(name = "care_gap_threshold_profiles")
@Data
public class CareGapThresholdProfile {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "profile_code", nullable = false, unique = true)
    private String profileCode;

    @Column(name = "profile_name")
    private String profileName;

    @Column(name = "thresholds_json", columnDefinition = "TEXT")
    private String thresholdsJson;
}
```

### 2b. JpaCareGapAdapter 实现

**文件**: `backend/src/main/java/com/hgi/healtharchive/domain/port/adapter/JpaCareGapAdapter.java`

1. 注入 `CareGapThresholdProfileRepository`（如果不存在则创建，见下方）
2. 实现方法：
```java
@Override
public Optional<CareGapThresholdProfile> findThresholdProfileByCode(String profileCode) {
    return profileRepo.findByProfileCode(profileCode);
}
```

### 2c. CareGapThresholdProfileRepository

如果不存在，在 `backend/src/main/java/com/hgi/healtharchive/domain/caregap/` 下创建：

```java
package com.hgi.healtharchive.domain.caregap;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface CareGapThresholdProfileRepository extends JpaRepository<CareGapThresholdProfile, Long> {
    Optional<CareGapThresholdProfile> findByProfileCode(String profileCode);
}
```

---

## Step 3: 管理端派发 API

### 3a. FollowupTask 加 care_gap_instance_id 字段

**文件**: `backend/src/main/java/com/hgi/healtharchive/domain/followup/FollowupTask.java`

添加字段：
```java
@Column(name = "care_gap_instance_id")
private Long careGapInstanceId;
```

### 3b. AdminCareGapService 加 dispatchGapToDoctor

**文件**: `backend/src/main/java/com/hgi/healtharchive/domain/caregap/AdminCareGapService.java`

需要注入 `FollowupTaskRepository` 和 `ProfileTaskRepository`（如果还没注入的话）。

```java
@Transactional
public Map<String, Object> dispatchGapToDoctor(Long instanceId, Map<String, Object> body) {
    CareGapInstance inst = instanceRepo.findById(instanceId)
        .orElseThrow(() -> new RuntimeException("Instance not found: " + instanceId));

    if (!"DUE".equals(inst.getStatus()) && !"OVERDUE".equals(inst.getStatus()))
        throw new IllegalStateException("只能派发 DUE/OVERDUE 状态的缺口");

    String doctorKey = (String) body.getOrDefault("doctorKey", "doc_main");

    // 1) 创建医生端随访任务
    FollowupTask ft = new FollowupTask();
    ft.setPatientKey(inst.getPersonaKey());
    ft.setDoctorKey(doctorKey);
    ft.setTaskNo("G" + java.time.LocalDate.now().format(java.time.format.DateTimeFormatter.ofPattern("yyyyMMdd"))
                  + java.util.concurrent.ThreadLocalRandom.current().nextInt(100, 999));
    ft.setTaskType("红");
    ft.setDiseaseName(inst.getGapName());
    ft.setTriggerSource("缺口派发");
    ft.setDueDate(inst.getDueDate());
    ft.setStatus("pending");
    ft.setPushToPatient(true);
    ft.setReason("CareGap " + inst.getGapCode() + " " + inst.getStatus());
    ft.setCareGapInstanceId(inst.getId());
    ft = followupTaskRepo.save(ft);

    // 2) 创建参保人端任务
    ProfileTask pt = new ProfileTask();
    pt.setPersonaKey(inst.getPersonaKey());
    pt.setTitle("上传血压数据");
    pt.setDescription("医保管理中心发起血压达标管理，请完成血压测量并上传数据");
    pt.setHgiBoost(2);
    pt.setPriority("high");
    pt.setActionType("blood_pressure");
    pt.setActionLabel("去测量");
    pt.setCompleted(false);
    pt.setSourceType("caregap_dispatch");
    pt.setSourceId(ft.getId());
    pt.setDoctorKey(doctorKey);
    pt.setCareGapInstanceId(inst.getId());
    pt.setTriggersRecalc("FULL_H_RECALC");
    pt.setTaskSemanticType("MONITORING");
    pt.setDisplayStatus("VISIBLE");
    pt.setDisplayPriority(5);
    pt.setUnlockPoints(10);
    pt = profileTaskRepo.save(pt);

    ft.setPatientTaskId(pt.getId());
    followupTaskRepo.save(ft);

    return Map.of(
        "instanceId", instanceId,
        "followupTaskId", ft.getId(),
        "profileTaskId", pt.getId(),
        "gapCode", inst.getGapCode(),
        "patientKey", inst.getPersonaKey()
    );
}
```

**注意**: 上面用到的 setter 方法名必须与实际 Entity 字段一致。请先 read FollowupTask.java 和 ProfileTask.java 确认字段名，特别是 `patientKey` vs `personaKey`、`pushToPatient` 是否存在等。不存在的字段直接跳过，不要自行加。

### 3c. CareGapAdminFacade 转发

**文件**: `backend/src/main/java/com/hgi/healtharchive/domain/caregap/CareGapAdminFacade.java`

```java
public Map<String, Object> dispatchInstance(Long id, Map<String, Object> body) {
    return service.dispatchGapToDoctor(id, body);
}
```

### 3d. AdminCareGapController 端点

**文件**: `backend/src/main/java/com/hgi/healtharchive/domain/caregap/AdminCareGapController.java`

在现有端点之后加：
```java
@PostMapping("/instances/{id}/dispatch")
public ApiResponse<java.util.Map<String, Object>> dispatchInstance(
        @PathVariable Long id,
        @RequestBody(required = false) java.util.Map<String, Object> body) {
    return ApiResponse.ok(facade.dispatchInstance(id, body != null ? body : java.util.Map.of()));
}
```

### 3e. 前端 admin api

**文件**: `frontend/admin/api.ts`

```typescript
export async function dispatchCareGapInstance(
  id: number, body: { doctorKey?: string } = {}
) {
  return adminRequest<{
    instanceId: number; followupTaskId: number;
    profileTaskId: number; gapCode: string; patientKey: string;
  }>(`/admin/caregap/instances/${id}/dispatch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
}
```

### 3f. 前端 MedCareGapPage 派发按钮

**文件**: `frontend/admin/pages/MedCareGapPage.tsx`

在实例表格操作列（找到现有的"关闭"/"豁免"等按钮附近），对 DUE/OVERDUE 状态的实例加"派发"按钮：

```tsx
{(inst.status === 'DUE' || inst.status === 'OVERDUE') && (
  <button onClick={async () => {
    try {
      const r = await dispatchCareGapInstance(inst.id);
      alert(`已派发：随访#${r.followupTaskId}，患者任务#${r.profileTaskId}`);
      loadInstances();
    } catch (e: any) { alert(e.message || '派发失败'); }
  }}
    className="px-2 py-1 text-[10px] font-bold bg-blue-100 text-blue-700 rounded hover:bg-blue-200">
    派发
  </button>
)}
```

在文件顶部加 import: `import { dispatchCareGapInstance } from '../api';`
（如果已有从 `'../api'` 的 import，直接在解构中加 `dispatchCareGapInstance`）

---

## Step 4: 医生端缺口标识

### 4a. DoctorService 返回 triggerSource

**文件**: `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorService.java`

找到 `getTasks` 方法中构建 task map 的位置，添加：
```java
m.put("triggerSource", t.getTriggerSource());
m.put("isGapTask", "缺口派发".equals(t.getTriggerSource()));
```

**注意**: 先 read 文件确认 getTasks 的具体实现方式。如果是直接返回 Entity 而不是 Map，则改为在 FollowupTask Entity 上加 `@Transient` 字段或在 DTO 中加。

### 4b. 前端 P2_TaskCenter 加 badge

**文件**: `frontend/doctor/pages/P2_TaskCenter.tsx`

在任务卡片标题旁加：
```tsx
{task.isGapTask && (
  <span className="ml-1 px-1.5 py-0.5 text-[10px] bg-red-100 text-red-700 rounded-full font-bold">缺口</span>
)}
```

---

## Step 5: RuleEngineClient 接口 + ResultApplier

### 5a. RuleEngineClient 加方法签名

**文件**: `shared-domain/src/main/java/com/hgi/healtharchive/integration/ruleengine/RuleEngineClient.java`

```java
Map<String, Object> autoCloseForPersona(String personaKey, RuleEngineRequestContext context);
```

**注意**: 先 read 文件确认现有方法签名的参数类型。如果用的不是 `RuleEngineRequestContext` 而是其他 context 类，保持一致。

### 5b. RuleEngineResultApplier 加 applyCareGapAutoCloseResult

**文件**: `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/RuleEngineResultApplier.java`

```java
/**
 * 将 remote 引擎返回的 auto-close 结果落库到本地 care_gap_instances。
 */
public int applyCareGapAutoCloseResult(String personaKey, Map<String, Object> result) {
    @SuppressWarnings("unchecked")
    List<Map<String, String>> closed = (List<Map<String, String>>) result.getOrDefault("closed", List.of());
    int count = 0;
    for (Map<String, String> item : closed) {
        String gapCode = item.get("gapCode");
        String condition = item.get("closedCondition");
        careGapInstanceRepo.findByPersonaKeyAndGapCodeAndStatusIn(personaKey, gapCode, List.of("DUE", "OVERDUE"))
            .ifPresent(inst -> {
                inst.setStatus("CLOSED");
                inst.setClosedConditionKey(condition);
                careGapInstanceRepo.save(inst);
            });
        count++;
    }
    return count;
}
```

**注意**: 需确认 `CareGapInstanceRepository` 有 `findByPersonaKeyAndGapCodeAndStatusIn` 方法。如果没有，在 Repository 接口中加：
```java
Optional<CareGapInstance> findByPersonaKeyAndGapCodeAndStatusIn(String personaKey, String gapCode, List<String> statuses);
```

### 5c. RuleEngineResultApplier 设 careGapInstanceId（pipeline 路径）

在 `applyTaskGenerationResult` 方法中，找到 `task.setTaskSemanticType(...)` 之后加：
```java
if (gt.careGapInstanceId() != null) {
    task.setCareGapInstanceId(gt.careGapInstanceId());
}
```

**注意**: 先检查 `TaskGenerationResult.GeneratedTask` record 是否有 `careGapInstanceId` 字段。如果没有，在 `shared-domain/.../pathway/TaskGenerationResult.java` 的 GeneratedTask record 末尾加 `Long careGapInstanceId`。

---

## Step 6: HealthService.recordVital 增强

**文件**: `backend/src/main/java/com/hgi/healtharchive/domain/health/HealthService.java`

### 6a. 新增依赖注入

在类的字段中加（@RequiredArgsConstructor 自动处理）：
```java
private final RuleEngineClient ruleEngineClient;
private final RuleEngineResultApplier resultApplier;
private final TaskCompletionFacade taskCompletionFacade;
```

加 imports:
```java
import com.hgi.healtharchive.integration.ruleengine.RuleEngineClient;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineResultApplier;
```

**注意**: 先 read HealthService.java 确认哪些已注入。如果 TaskCompletionFacade 已注入就不用重复。同样确认 RuleEngineClient 的 import 路径。

### 6b. 改造 recordVital 方法

在 `VitalMeasurement saved = ...save(measurement)` 之后，return 之前，加：

```java
// ── B-001: 录入后通过 remote 引擎判定缺口是否可关闭 ──
try {
    var ctx = /* 构造 RuleEngineRequestContext，参照现有调用方式 */;
    Map<String, Object> closeResult = ruleEngineClient.autoCloseForPersona(personaKey, ctx);
    int closedCount = ((Number) closeResult.getOrDefault("closedCount", 0)).intValue();
    if (closedCount > 0) {
        resultApplier.applyCareGapAutoCloseResult(personaKey, closeResult);
        log.info("Vital录入后 remote 引擎关闭 {} 个缺口 for {}", closedCount, personaKey);
    }
} catch (Exception e) {
    log.warn("缺口远程自动关闭失败 for {}: {}", personaKey, e.getMessage());
}

// ── B-001: 自动完成关联的 blood_pressure 任务 ──
if ("blood_pressure".equals(measurement.getMetricType())) {
    profileTaskRepository.findByPersonaKeyAndCompletedFalseOrderByPriorityDesc(personaKey).stream()
        .filter(t -> "blood_pressure".equals(t.getActionType()) && t.getCareGapInstanceId() != null)
        .findFirst()
        .ifPresent(bpTask -> {
            try {
                taskCompletionFacade.completeTask(personaKey, bpTask.getId());
                log.info("自动完成BP任务 {} for {}", bpTask.getId(), personaKey);
            } catch (Exception e) {
                log.warn("自动完成BP任务失败: {}", e.getMessage());
            }
        });
}
```

**重要**: `RuleEngineRequestContext` 的构造方式请参照 HealthService 或同包中其他已有的 ruleEngineClient 调用。可能是 `new RuleEngineRequestContext(requestId)` 或有工厂方法。如果找不到现有用法，用 `null` 作为 context 参数，并在 RuleEngineClient 实现中处理 null。

**确认 profileTaskRepository**: 如果 HealthService 中没有注入 ProfileTaskRepository，需要加。或者用已有的 taskRepository（检查变量名）。方法 `findByPersonaKeyAndCompletedFalseOrderByPriorityDesc` 如果不存在需要加到 Repository 接口。

---

## Step 7: 前端血压页缺口关闭反馈

**文件**: `frontend/components/subpages/BloodPressurePage.tsx`

在录入成功回调中，加缺口关闭检测：

```typescript
// 录入成功后，检查是否有缺口被关闭
const tasks = await getManagementTasks(persona);
const closedGap = tasks.find(t => t.actionType === 'blood_pressure' && t.completed);
if (closedGap) {
  setGapClosedMessage('血压达标 — 照护缺口已关闭，健康分已更新');
}
```

在 state 中加：
```typescript
const [gapClosedMessage, setGapClosedMessage] = useState<string | null>(null);
```

在 JSX 中加绿色 banner：
```tsx
{gapClosedMessage && (
  <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 mb-4">
    <p className="text-sm font-bold text-emerald-700">{gapClosedMessage}</p>
  </div>
)}
```

**注意**: 先 read 文件确认 `getManagementTasks` 的 import 路径和参数格式。可能是 `getManagementTasks(personaKey)` 或通过 api.ts 的其他函数。

---

## 验证

1. `mvn compile -pl shared-domain,backend` 通过（0 error）
2. `cd frontend && npx vite build --mode shanghai` 通过
3. H2 模式启动后端：`mvn spring-boot:run -Dspring-boot.run.profiles=h2`
4. `GET /api/v1/admin/caregap/instances?status=DUE` 返回 li_father HTN_BP_CTRL
5. `POST /api/v1/admin/caregap/instances/{id}/dispatch` 返回 followupTaskId + profileTaskId

---

## 涉及文件清单

| 文件 | 操作 |
|------|------|
| `shared-domain/.../domain/caregap/CareGapThresholdProfile.java` | 新建（如不存在） |
| `shared-domain/.../domain/port/CareGapPort.java` | 改：加 findThresholdProfileByCode |
| `shared-domain/.../integration/ruleengine/RuleEngineClient.java` | 改：加 autoCloseForPersona |
| `shared-domain/.../domain/pathway/TaskGenerationResult.java` | 改：GeneratedTask 加 careGapInstanceId |
| `backend/.../domain/caregap/CareGapThresholdProfileRepository.java` | 新建（如不存在） |
| `backend/.../domain/port/adapter/JpaCareGapAdapter.java` | 改：实现 findThresholdProfileByCode |
| `backend/.../domain/caregap/AdminCareGapService.java` | 改：加 dispatchGapToDoctor |
| `backend/.../domain/caregap/CareGapAdminFacade.java` | 改：加 dispatchInstance |
| `backend/.../domain/caregap/AdminCareGapController.java` | 改：加 dispatch 端点 |
| `backend/.../domain/followup/FollowupTask.java` | 改：加 careGapInstanceId 字段 |
| `backend/.../domain/followup/DoctorService.java` | 改：task map 加 triggerSource |
| `backend/.../domain/health/HealthService.java` | 改：recordVital 增强 |
| `backend/.../integration/ruleengine/RuleEngineResultApplier.java` | 改：加 applyCareGapAutoCloseResult + careGapInstanceId |
| `backend/src/main/resources/data.sql` | 改：追加 seed |
| `frontend/admin/api.ts` | 改：加 dispatchCareGapInstance |
| `frontend/admin/pages/MedCareGapPage.tsx` | 改：加派发按钮 |
| `frontend/doctor/pages/P2_TaskCenter.tsx` | 改：加缺口 badge |
| `frontend/components/subpages/BloodPressurePage.tsx` | 改：加关闭反馈 |
