# B-001 Task B: gryby-engine 侧改动

> **仓库**: gryby-engine
> **前置**: 需要先 `mvn install` shared-domain（来自 gryby-team 仓库）
> **验证**: `mvn compile -pl rule-engine,rule-engine-service,backend-local-bridge` 通过

---

## 背景

B-001 是"高血压血压监测 CareGap 端到端"故事。本任务只涉及 gryby-engine 仓库（rule-engine / rule-engine-service / backend-local-bridge）。backend/frontend 侧的改动在 Task A（COPY-practice 仓库）中完成。

**核心改动**: 实现 THRESHOLD_MET 关闭条件判定 + 暴露 autoCloseForPersona remote 端点。

---

## Step 1: GapEvaluationService 实现 evaluateThresholdMet

**文件**: `rule-engine/src/main/java/com/hgi/healtharchive/domain/caregap/engine/GapEvaluationService.java`

找到 `evaluateThresholdMet` stub 方法（当前应该是 `return false;`），替换为：

```java
private boolean evaluateThresholdMet(Map<String, Object> cond, PersonaClinicalContext ctx) {
    String field = (String) cond.get("field");
    String profileCode = (String) cond.get("threshold_profile");
    if (field == null || profileCode == null) return false;

    CareGapThresholdProfile profile = careGapPort
        .findThresholdProfileByCode(profileCode).orElse(null);
    if (profile == null) {
        log.warn("Threshold profile not found: {}", profileCode);
        return false;
    }

    Map<String, Object> thresholds;
    try {
        thresholds = objectMapper.readValue(profile.getThresholdsJson(),
            new TypeReference<Map<String, Object>>() {});
    } catch (Exception e) {
        log.warn("Failed to parse thresholds: {}", profileCode);
        return false;
    }

    List<VitalMeasurement> vitals = clinicalDataPort.findVitalsByPersonaDesc(ctx.personaKey());

    // ── 血压阈值 ──
    if ("last_bp_systolic".equals(field)) {
        Number sysTarget = (Number) thresholds.get("systolic_target");
        Number diaTarget = (Number) thresholds.get("diastolic_target");
        if (sysTarget == null) return false;

        VitalMeasurement latest = vitals.stream()
            .filter(v -> "blood_pressure".equals(v.getMetricType()))
            .findFirst().orElse(null);
        if (latest == null || latest.getValue1() == null) return false;

        boolean met = latest.getValue1().intValue() < sysTarget.intValue()
            && (diaTarget == null || latest.getValue2() == null
                || latest.getValue2().intValue() < diaTarget.intValue());

        log.info("THRESHOLD_MET [{}] bp={}/{} target<{}/{} → {}",
            ctx.personaKey(),
            latest.getValue1().intValue(),
            latest.getValue2() != null ? latest.getValue2().intValue() : "?",
            sysTarget, diaTarget, met);
        return met;
    }

    // ── HbA1c 阈值（预留给 DM 规则）──
    if ("last_hba1c".equals(field)) {
        Number target = (Number) thresholds.get("hba1c_target");
        if (target == null) return false;
        VitalMeasurement latest = vitals.stream()
            .filter(v -> "blood_glucose".equals(v.getMetricType()))
            .findFirst().orElse(null);
        if (latest == null || latest.getValue1() == null) return false;
        return latest.getValue1().doubleValue() < target.doubleValue();
    }

    log.debug("THRESHOLD_MET: unsupported field '{}'", field);
    return false;
}
```

**需要的 imports**:
```java
import com.hgi.healtharchive.domain.health.VitalMeasurement;
import com.hgi.healtharchive.domain.caregap.CareGapThresholdProfile;
import com.fasterxml.jackson.core.type.TypeReference;
```

**注意**:
- 先 read GapEvaluationService.java 确认：
  - `careGapPort` 的变量名和类型（可能叫 `careGapPort` 或其他名称）
  - `clinicalDataPort` 的变量名（可能叫 `clinicalData` 或 `clinicalDataPort`）
  - `findVitalsByPersonaDesc` 方法是否存在于 ClinicalDataPort 中，如果不存在，找一个类似的方法（如 `findVitalMeasurements(personaKey)` 按日期降序）
  - `PersonaClinicalContext` 的 `personaKey()` 方法名（可能是 getter `getPersonaKey()`）
  - 已有的 `objectMapper` 字段或需要注入
- `evaluateThresholdMet` 的签名（参数类型）必须与现有 stub 一致
- close_conditions_json 中 THRESHOLD_MET 类型的格式是：`{"type":"THRESHOLD_MET","profile":"BP_CONTROL_DEFAULT"}` — 但 evaluateThresholdMet 接收的 cond Map 可能包含的 key 不同。请先 read evaluateCloseConditions 方法看它怎么提取 cond 并传给 evaluateThresholdMet 的。

---

## Step 2: GapEvaluationService 加 autoCloseForPersona 方法

在同一文件中加公共方法：

```java
/**
 * 对指定人物的所有 DUE/OVERDUE 缺口实例检查关闭条件。
 * 返回每个被关闭实例的 {gapCode, instanceId, closedCondition}。
 */
public List<Map<String, String>> autoCloseForPersona(String personaKey) {
    List<CareGapInstance> open = careGapPort.findInstancesByPersona(personaKey).stream()
        .filter(i -> "DUE".equals(i.getStatus()) || "OVERDUE".equals(i.getStatus()))
        .toList();
    List<Map<String, String>> closedList = new ArrayList<>();
    for (CareGapInstance inst : open) {
        String matched = evaluateCloseConditions(inst);
        if (matched != null) {
            inst.setStatus("CLOSED");
            inst.setClosedConditionKey(matched);
            careGapPort.saveInstance(inst);
            closedList.add(Map.of(
                "gapCode", inst.getGapCode(),
                "instanceId", String.valueOf(inst.getId()),
                "closedCondition", matched
            ));
            log.info("Auto-closed gap {} for {} (condition: {})",
                inst.getGapCode(), personaKey, matched);
        }
    }
    return closedList;
}
```

**注意**:
- 确认 `careGapPort.findInstancesByPersona(personaKey)` 方法存在。如果不存在，找类似方法或在 CareGapPort 中无法加（Port 在 shared-domain，这边改不了）。如果 Port 中没有这个方法，用现有的查询方法替代。
- 确认 `evaluateCloseConditions(inst)` 方法存在并返回匹配的 condition key（String）或 null。
- 确认 `careGapPort.saveInstance(inst)` 存在。如果不存在，找类似的持久化方法。
- 如果 CareGapPort 缺少必要的方法，在注释中标注 "// TODO: 需要 Task A 在 CareGapPort 中加此方法"，先保证编译通过。

---

## Step 3: rule-engine-service 暴露 remote 端点

### 3a. TrustedZoneCareGapRuntime 接口

**文件**: `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/runtime/TrustedZoneCareGapRuntime.java`

新增方法：
```java
Map<String, Object> autoCloseForPersona(String personaKey, RuleEngineInvocationContext context);
```

### 3b. RealTrustedZoneCareGapRuntime 实现

**文件**: `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/runtime/RealTrustedZoneCareGapRuntime.java`

```java
@Override
public Map<String, Object> autoCloseForPersona(String personaKey, RuleEngineInvocationContext context) {
    var closed = gapEvaluationService.autoCloseForPersona(personaKey);
    return Map.of("personaKey", personaKey, "closedCount", closed.size(), "closed", closed);
}
```

### 3c. NotReadyTrustedZoneCareGapRuntime stub

**文件**: `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/runtime/NotReadyTrustedZoneCareGapRuntime.java`

```java
@Override
public Map<String, Object> autoCloseForPersona(String personaKey, RuleEngineInvocationContext context) {
    return Map.of("personaKey", personaKey, "closedCount", 0, "closed", List.of());
}
```

### 3d. RuleEngineFacade 接口

**文件**: `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/facade/RuleEngineFacade.java`

```java
Map<String, Object> autoCloseForPersona(String personaKey, RuleEngineInvocationContext context);
```

### 3e. RealRuleEngineFacade 实现

**文件**: `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/facade/RealRuleEngineFacade.java`

```java
@Override
public Map<String, Object> autoCloseForPersona(String personaKey, RuleEngineInvocationContext context) {
    return careGapRuntime.autoCloseForPersona(personaKey, context);
}
```

**注意**: 确认 `careGapRuntime` 变量名——可能叫 `trustedZoneCareGapRuntime` 或其他名称。先 read 文件。

### 3f. RuleEngineController 端点

**文件**: `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/api/RuleEngineController.java`

在现有端点之后加：
```java
@PostMapping("/caregap/{personaKey}/auto-close")
public Map<String, Object> autoCloseForPersona(
        @PathVariable String personaKey, HttpServletRequest request) {
    return facade.autoCloseForPersona(personaKey, contextResolver.resolve(request));
}
```

**注意**: 确认 `contextResolver` 变量名和 `resolve` 方法。先 read 文件看现有端点怎么获取 context 的。

---

## Step 4: backend-local-bridge 加 autoCloseForPersona

### 4a. LocalEngineBridge 接口

**文件**: 这个接口在 shared-domain 中（COPY-practice 仓库），由 Task A 添加。如果 Task A 还没跑，这一步会编译报错。可以先跳过，或在 LocalEngineBridgeImpl 中加 `@Override` 注解等 Task A 完成后自然对齐。

### 4b. LocalEngineBridgeImpl

**文件**: `backend-local-bridge/src/main/java/com/hgi/healtharchive/integration/ruleengine/local/LocalEngineBridgeImpl.java`

```java
@Override
public int autoCloseForPersona(String personaKey) {
    return gapEvaluationService.autoCloseForPersona(personaKey).size();
}
```

**注意**: 如果 LocalEngineBridge 接口还没加这个方法（Task A 未完成），先不加 `@Override`，写成普通 public 方法，编译能过就行。

---

## 验证

1. `mvn compile -pl rule-engine` 通过
2. `mvn compile -pl rule-engine-service` 通过
3. `mvn compile -pl backend-local-bridge` 通过（可能需 Task A 先 mvn install shared-domain）
4. 如果可以启动 rule-engine-service：`POST /internal/rule-engine/caregap/li_father/auto-close` 返回 `{"personaKey":"li_father","closedCount":0,"closed":[]}`（因为没有 seed 数据，应返回空）

---

## 涉及文件清单

| 文件 | 操作 |
|------|------|
| `rule-engine/.../caregap/engine/GapEvaluationService.java` | 改：实现 evaluateThresholdMet + 新增 autoCloseForPersona |
| `rule-engine-service/.../runtime/TrustedZoneCareGapRuntime.java` | 改：加 autoCloseForPersona 签名 |
| `rule-engine-service/.../runtime/RealTrustedZoneCareGapRuntime.java` | 改：实现 autoCloseForPersona |
| `rule-engine-service/.../runtime/NotReadyTrustedZoneCareGapRuntime.java` | 改：加 stub |
| `rule-engine-service/.../facade/RuleEngineFacade.java` | 改：加 autoCloseForPersona 签名 |
| `rule-engine-service/.../facade/RealRuleEngineFacade.java` | 改：实现 autoCloseForPersona |
| `rule-engine-service/.../api/RuleEngineController.java` | 改：加 /caregap/{personaKey}/auto-close 端点 |
| `backend-local-bridge/.../local/LocalEngineBridgeImpl.java` | 改：加 autoCloseForPersona |

---

## 依赖关系

```
Task A (COPY-practice)          Task B (gryby-engine)
────────────────────            ────────────────────
CareGapPort 加方法签名    ←──   GapEvaluationService 调用 Port
RuleEngineClient 加方法   ←──   RuleEngineController 暴露端点
shared-domain mvn install  →    backend-local-bridge 编译依赖
```

**两个任务可以并行开发**，但最终集成测试需要：
1. Task A 先 `mvn install -pl shared-domain`
2. Task B 编译时引用更新后的 shared-domain
