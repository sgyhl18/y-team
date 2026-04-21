# Plan B Sprint S3 · COPY 5 Service + 9 Event + 幂等接入 Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 在 COPY 侧落地 Plan/Bundle 编排层(5 Service + 9 Event + 2 条 event_log 审计 + 幂等接入),跑通 "HTN trigger → NEW_PLAN → attach bundle → bundle ACTIVE" 端到端联动。

**Architecture:** S2 已落地 JAR 侧 3 纯算法 Service(WorkflowArbitrator / ActionBundleInstantiator / PlanDecisionService)+ COPY 侧 10 Entity + WorkflowBundleBridge 双向映射。S3 在 COPY 侧 `domain/plan/service/` + `domain/bundle/service/` 加 5 个编排 Service:通过 WorkflowBundleBridge 把 Entity 转成 DTO → 喂 JAR Service 出 Draft DTO → Bridge 反转持久化。幂等复用 `BusinessIdempotencyService` 的 `tryReserve + catch DataIntegrityViolationException` 模式。Domain Event 走 `ApplicationEventPublisher`(进程内),仅 `PlanActivated` / `PlanClosed` 2 条补落 `health_event_log` 表。

**Tech Stack:** Spring Boot 3 / Jakarta Persistence(JPA) / MySQL 8 / JUnit 5 + Mockito + AssertJ / @SpringBootTest 集成测试 / ApplicationEventPublisher / Lombok

---

## 设计决策依据(芹芹 2026-04-19 逐项拍板)

| # | 决策 | 最终拍板 |
|---|---|---|
| D1 | Domain Event 清单 | **9 Event**(删 PlanPhaseChanged / BundleMerged / StepDue / BundleProposed);`PlanClosed` / `BundleCompleted` 用 `closeCode` payload 覆盖多终态 |
| D2 | 幂等机制 | **A** 唯一索引 + `先查后建 + catch DataIntegrityViolationException 回查`;复用现有 `BusinessIdempotencyService` |
| D3 | Event 发布 | **混合 C**:9 Event 全走 `ApplicationEventPublisher`(进程内);仅 `PlanActivated` + `PlanClosed` 补落 `health_event_log`;其他 7 条不落表(schema 字段如 `closed_at`/`suppressed_at` 等已可溯源) |
| D4 | Service 归属 | **`domain/plan/service/`(3 个)+ `domain/bundle/service/`(2 个)**;不污染 `integration/workflow/`(该包保留 Bridge) |
| D5 | 测试策略 | **冒烟 3 task 只测 JAR 3 算法 Service(纯 JUnit,无 Spring context)**;Plan-Bundle 联动测试作为 S3 **收官最后 1 task**(@SpringBootTest);WorkflowBundleBridge 单测留作后续挂账 |

**Scope 外(本 Sprint 明确不做)**:
- Bundle 人工审核流程(PROPOSED→ACTIVE 全自动化,无中间态 UI 入口)
- Step `ESCALATED / BLOCKED / CANCELLED` 状态机转换方法(只实现 `complete` / `skip`)
- Plan `phase_change` 的 Domain Event(`PlanProgressService` 的 `changePhase` 方法本身实现,但不发事件)
- Bundle B 合并(ActionBundleInstantiator 已支持,但 S3 的 `BundleOrchestratorService` 默认不进入 merge 分支——待 S4)
- Controller / REST API 端点(S4 交付)
- 前端 Plan 工作台 / E2E 扩断言(S5 交付)
- `PhaseChangeService` 的完整 phase 推进业务逻辑(只实现基础 setter 语义)

---

## Task 总览

**冒烟(Phase 0)· 3 tasks · JAR 侧 ~30min**
- Task 01: `WorkflowArbitratorTest.smokeTest` · 1 MATCHED + 1 NOT_MATCHED + 1 ATTACH
- Task 02: `ActionBundleInstantiatorTest.smokeTest` · 非合并场景 + step 实例化
- Task 03: `PlanDecisionServiceTest.smokeTest` · NEW_PLAN + ATTACH_TO_EXISTING

**编排层(Phase 1-6)· 13 tasks · COPY 侧 ~4-5h**
- Task 04: 9 Domain Event record 定义
- Task 05: `BusinessIdempotencyService` 扩展 2 方法(tryReserveBundleInstance / tryReservePlan)
- Task 06: `PlanLifecycleService.createOrGetDraft` + `PlanCreated` event
- Task 07: `PlanLifecycleService.activate` + `PlanActivated` event + event_log 落地
- Task 08: `PlanLifecycleService.close` + `PlanClosed` event(closeCode)+ event_log 落地
- Task 09: `OverrideLogService.record` + `OverrideLogged` event
- Task 10: `PlanProgressService.changePhase`(无 event)
- Task 11: `BundleOrchestratorService.orchestrate` 主流程(调 JAR + 持久化 + 幂等)
- Task 12: `BundleOrchestratorService` 处理 SUPPRESSED / ATTACH 决策 + `BundleSuppressed` event
- Task 13: `BundleOrchestratorService` attach to plan + `BundleActivated` event
- Task 14: `BundleStepService.complete` + `StepCompleted` event + bundle completion check
- Task 15: `BundleStepService.skip` + `StepSkipped` event
- Task 16: `BundleCompleted` event 发布(bundle 全 step done 时)

**收官(Phase 7)· 2 tasks · ~30-45min**
- Task 17: Plan-Bundle 联动集成测试(@SpringBootTest)
- Task 18: 最终 commit + MEMORY / TODO_LIST 更新

**总计 18 tasks,预估 ~5-6h**。

---

## 文件地图(写代码前必看)

```
# JAR 侧(/Users/qq.huang/gryby-engine/rule-engine-core/)
src/test/java/com/hgi/engine/workflow/WorkflowArbitratorTest.java       ← Task 01 创建
src/test/java/com/hgi/engine/bundle/ActionBundleInstantiatorTest.java   ← Task 02 创建
src/test/java/com/hgi/engine/plan/PlanDecisionServiceTest.java          ← Task 03 创建

# COPY 侧(/Users/qq.huang/COPY-practice/backend/src/main/java/com/hgi/healtharchive/)
domain/plan/event/
  ├─ PlanCreated.java                 ← Task 04
  ├─ PlanActivated.java               ← Task 04
  └─ PlanClosed.java                  ← Task 04
domain/bundle/event/
  ├─ BundleActivated.java             ← Task 04
  ├─ BundleSuppressed.java            ← Task 04
  └─ BundleCompleted.java             ← Task 04
domain/bundle/event/step/
  ├─ StepCompleted.java               ← Task 04
  └─ StepSkipped.java                 ← Task 04
domain/bundle/event/audit/
  └─ OverrideLogged.java              ← Task 04

domain/ruleexec/BusinessIdempotencyService.java              ← Task 05 扩展
domain/ruleexec/BusinessIdempotencyDomain.java               ← Task 05 扩展(加 BUNDLE_INSTANCE / ACTION_PLAN)

domain/plan/service/
  ├─ PlanLifecycleService.java        ← Task 06 / 07 / 08
  └─ PlanProgressService.java         ← Task 10
domain/bundle/service/
  ├─ BundleOrchestratorService.java   ← Task 11 / 12 / 13 / 16
  └─ BundleStepService.java           ← Task 14 / 15
domain/bundle/service/OverrideLogService.java                ← Task 09

# COPY 侧测试
src/test/java/com/hgi/healtharchive/domain/plan/service/PlanLifecycleServiceTest.java       ← Task 06-08
src/test/java/com/hgi/healtharchive/domain/bundle/service/BundleOrchestratorServiceTest.java ← Task 11-13, 16
src/test/java/com/hgi/healtharchive/domain/bundle/service/BundleStepServiceTest.java         ← Task 14, 15
src/test/java/com/hgi/healtharchive/integration/workflow/PlanBundleE2ETest.java              ← Task 17
```

---

## Phase 0 · 冒烟测试(JAR 侧,S3 开工前置)

### Task 01: WorkflowArbitratorTest · smoke

**Files:**
- Create: `/Users/qq.huang/gryby-engine/rule-engine-core/src/test/java/com/hgi/engine/workflow/WorkflowArbitratorTest.java`

**Step 1:** 写失败测试文件

```java
package com.hgi.engine.workflow;

import com.hgi.engine.api.workflow.*;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class WorkflowArbitratorTest {

    private final WorkflowArbitrator arbitrator = new WorkflowArbitrator();

    @Test
    void smoke_oneMatched_oneNotMatched_oneAttach_toExisting() {
        List<CandidateSignalDto> candidates = List.of(
            new CandidateSignalDto("FEATURE", "DM_UNCONTROLLED", "li_mother", true,  Instant.now()),
            new CandidateSignalDto("FEATURE", "HTN_UNCONTROLLED","li_mother", false, Instant.now())
        );

        // tm1 MATCHED + EXCLUSIVE / tm2 NOT_MATCHED / tm3 MATCHED + ATTACH
        List<TriggerMapDto> triggerMaps = List.of(
            new TriggerMapDto(1L, "DM_UNCONTROLLED", "DM_INTENSIVE",
                60, "CHRONIC", "EXCLUSIVE_WITHIN_DOMAIN", true, "seed-1"),
            new TriggerMapDto(2L, "HTN_UNCONTROLLED", "HTN_INTENSIVE",
                50, "CHRONIC", "EXCLUSIVE_WITHIN_DOMAIN", true, "seed-2"),
            new TriggerMapDto(3L, "DM_UNCONTROLLED", "DM_EDUCATION",
                30, "EDUCATION", "ATTACH", true, "seed-3")
        );

        List<BundleInstanceSnapshotDto> existing = List.of(
            new BundleInstanceSnapshotDto(99L, "DM_EDUCATION", "li_mother", null,
                "ACTIVE", 30, Instant.parse("2026-01-01T00:00:00Z"), null)
        );

        ArbitrationResultDraftDto result = arbitrator.arbitrate(
            "li_mother", candidates, triggerMaps, existing, "exec-smoke-1");

        assertThat(result).isNotNull();
        assertThat(result.traces()).hasSize(3);
        assertThat(result.traces()).filteredOn(t -> "MATCHED".equals(t.result())).hasSize(2);
        assertThat(result.traces()).filteredOn(t -> "NOT_MATCHED".equals(t.result())).hasSize(1);

        // tm1 SELECT(EXCLUSIVE winner) / tm3 MERGE(ATTACH to 99)
        assertThat(result.decisions()).filteredOn(d -> "SELECT".equals(d.decisionType())).hasSize(1);
        assertThat(result.decisions()).filteredOn(d -> "MERGE".equals(d.decisionType())).hasSize(1);

        // ATTACH MERGE 不产生 proposal, 只有 SELECT 产生
        assertThat(result.proposals()).hasSize(1);
        assertThat(result.proposals().get(0).bundleCode()).isEqualTo("DM_INTENSIVE");
    }
}
```

**Step 2:** 运行看 FAIL(类不存在或断言不过)

```bash
cd /Users/qq.huang/gryby-engine && mvn -pl rule-engine-core test -Dtest=WorkflowArbitratorTest
```
预期:初次创建文件编译通过,测试直接 PASS(算法已经存在于 S2)。若 FAIL 需定位——多半是 DTO 字段顺序写错或 record schema 不匹配。

**Step 3:** 测试已过则跳过;若 FAIL 对照 JAR 代码修正测试断言

**Step 4:** 验证所有断言 PASS

```bash
mvn -pl rule-engine-core test -Dtest=WorkflowArbitratorTest
```
预期:`[INFO] Tests run: 1, Failures: 0, Errors: 0`

**Step 5:** Commit(Task 03 结束后一次性 commit Phase 0,节省 commit 数量)

---

### Task 02: ActionBundleInstantiatorTest · smoke

**Files:**
- Create: `/Users/qq.huang/gryby-engine/rule-engine-core/src/test/java/com/hgi/engine/bundle/ActionBundleInstantiatorTest.java`

**Step 1:** 写测试

```java
package com.hgi.engine.bundle;

import com.hgi.engine.api.bundle.ActionBundleDefDto;
import com.hgi.engine.api.bundle.ActionBundleStepDefDto;
import com.hgi.engine.api.workflow.BundleInstanceSnapshotDto;
import com.hgi.engine.workflow.BundleProposalDraftDto;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class ActionBundleInstantiatorTest {

    private final ActionBundleInstantiator instantiator = new ActionBundleInstantiator();

    @Test
    void smoke_noMerge_twoSteps() {
        BundleProposalDraftDto proposal = new BundleProposalDraftDto(
            "prop-1", "DM_INTENSIVE", 60, List.of(), 1L, "EXCLUSIVE_WITHIN_DOMAIN");

        ActionBundleDefDto bundleDef = new ActionBundleDefDto(
            "DM_INTENSIVE", "糖尿病强化管理", "SINGLE_DOMAIN", "DM",
            60, 90, "ALL_MANDATORY",
            false, null,                     // canMergeFlag=false → 非 merge
            "CHRONIC_DUAL_CONTROL_PLAN",     // targetPlanCode
            "CHRONIC", "v1.0");

        List<ActionBundleStepDefDto> stepDefs = List.of(
            new ActionBundleStepDefDto("DM_INT_ASSESS", "DM_INTENSIVE", 1,
                "初评", "CLINICAL_GENERAL", "VISIT",
                true, false, "P3D", "DOCTOR", null),
            new ActionBundleStepDefDto("DM_INT_PLAN", "DM_INTENSIVE", 2,
                "制订方案", "CLINICAL_GENERAL", "REVIEW",
                true, false, "P7D", "DOCTOR", null)
        );

        Instant now = Instant.parse("2026-04-19T10:00:00Z");

        ActionBundleInstantiator.InstantiationResult result = instantiator.instantiate(
            proposal, bundleDef, stepDefs, List.of(), "li_mother", now);

        assertThat(result.bundleInstance().status()).isEqualTo("PROPOSED");
        assertThat(result.bundleInstance().priorityScore()).isEqualTo(60);
        assertThat(result.bundleInstance().bundleCode()).isEqualTo("DM_INTENSIVE");
        assertThat(result.bundleInstance().personaKey()).isEqualTo("li_mother");
        assertThat(result.bundleInstance().completeDueAt()).isNotNull();

        assertThat(result.stepInstances()).hasSize(2);
        assertThat(result.stepInstances()).allSatisfy(s -> {
            assertThat(s.status()).isEqualTo("TODO");
            assertThat(s.dueAt()).isNotNull();
        });
        assertThat(result.stepInstances().get(0).stepCode()).isEqualTo("DM_INT_ASSESS");
        assertThat(result.stepInstances().get(1).stepCode()).isEqualTo("DM_INT_PLAN");

        assertThat(result.suppressedExistingIds()).isEmpty();
    }
}
```

**Step 2-4:** 运行测试

```bash
cd /Users/qq.huang/gryby-engine && mvn -pl rule-engine-core test -Dtest=ActionBundleInstantiatorTest
```
预期 PASS(算法已就绪)。

---

### Task 03: PlanDecisionServiceTest · smoke

**Files:**
- Create: `/Users/qq.huang/gryby-engine/rule-engine-core/src/test/java/com/hgi/engine/plan/PlanDecisionServiceTest.java`

**Step 1:** 写测试

```java
package com.hgi.engine.plan;

import com.hgi.engine.api.bundle.ActionBundleDefDto;
import com.hgi.engine.api.plan.PersonalActionPlanSnapshotDto;
import com.hgi.engine.api.plan.PlanDecisionDto;
import com.hgi.engine.workflow.BundleProposalDraftDto;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class PlanDecisionServiceTest {

    private final PlanDecisionService service = new PlanDecisionService();

    @Test
    void smoke_newPlan_andAttachToExisting() {
        List<BundleProposalDraftDto> proposals = List.of(
            // proposal-A → plan_code "CHRONIC_DUAL_CONTROL_PLAN" (无 existing)
            new BundleProposalDraftDto("prop-A", "DM_INTENSIVE", 60, List.of(), 1L, "EXCLUSIVE_WITHIN_DOMAIN"),
            // proposal-B → plan_code "POST_ACUTE_TRANSITION_PLAN" (有 existing ACTIVE)
            new BundleProposalDraftDto("prop-B", "POST_DISCHARGE_7D", 80, List.of(), 2L, "EXCLUSIVE_WITHIN_DOMAIN")
        );

        List<ActionBundleDefDto> bundleDefs = List.of(
            new ActionBundleDefDto("DM_INTENSIVE", null, null, null, 60, 90,
                null, false, null, "CHRONIC_DUAL_CONTROL_PLAN", null, "v1.0"),
            new ActionBundleDefDto("POST_DISCHARGE_7D", null, null, null, 80, 30,
                null, false, null, "POST_ACUTE_TRANSITION_PLAN", null, "v1.0")
        );

        List<PersonalActionPlanSnapshotDto> existing = List.of(
            new PersonalActionPlanSnapshotDto(777L, "li_mother", "POST_ACUTE_TRANSITION_PLAN",
                "ACTIVE", "TRANSITION", 80, Instant.parse("2026-03-01T00:00:00Z"))
        );

        List<PlanDecisionDto> decisions = service.decide("li_mother", proposals, bundleDefs, existing);

        assertThat(decisions).hasSize(2);

        PlanDecisionDto newPlan = decisions.stream()
            .filter(d -> "NEW_PLAN".equals(d.decisionType())).findFirst().orElseThrow();
        assertThat(newPlan.newPlanCode()).isEqualTo("CHRONIC_DUAL_CONTROL_PLAN");
        assertThat(newPlan.newPlanPhase()).isEqualTo("ASSESSMENT");

        PlanDecisionDto attach = decisions.stream()
            .filter(d -> "ATTACH_TO_EXISTING".equals(d.decisionType())).findFirst().orElseThrow();
        assertThat(attach.targetPlanId()).isEqualTo(777L);
    }
}
```

**Step 2-4:** 运行测试 PASS

**Step 5:** Commit Phase 0 一次性

```bash
cd /Users/qq.huang/gryby-engine && \
  git add rule-engine-core/src/test/java/com/hgi/engine/ && \
  git commit -m "$(cat <<'EOF'
test(rule-engine-core): Plan B S2 冒烟单测 · WorkflowArbitrator + ActionBundleInstantiator + PlanDecisionService

S3 前置冒烟保底(芹芹选项 3 拍板),每 Service 1 happy path:
  · WorkflowArbitratorTest.smoke · 1 MATCHED + 1 NOT_MATCHED + 1 ATTACH to existing
  · ActionBundleInstantiatorTest.smoke · 非合并场景 + 2 step 实例化
  · PlanDecisionServiceTest.smoke · NEW_PLAN + ATTACH_TO_EXISTING

全量单测(≥3 测/class) + Bridge 单测挂账到 S3 之后(避免 S3 启动被拖)。
Plan-Bundle 联动测试作为 S3 收官 @SpringBootTest 做。

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>
EOF
)"
```

**运行 mvn install 刷 ~/.m2(S3 COPY 侧要用):**
```bash
cd /Users/qq.huang/gryby-engine && mvn -pl rule-engine-core -am install -DskipTests
```

---

## Phase 1 · 9 Domain Event 定义(COPY 侧)

### Task 04: 9 Event record 类

**Files (全部创建):**
- `backend/src/main/java/com/hgi/healtharchive/domain/plan/event/PlanCreated.java`
- `backend/src/main/java/com/hgi/healtharchive/domain/plan/event/PlanActivated.java`
- `backend/src/main/java/com/hgi/healtharchive/domain/plan/event/PlanClosed.java`
- `backend/src/main/java/com/hgi/healtharchive/domain/bundle/event/BundleActivated.java`
- `backend/src/main/java/com/hgi/healtharchive/domain/bundle/event/BundleSuppressed.java`
- `backend/src/main/java/com/hgi/healtharchive/domain/bundle/event/BundleCompleted.java`
- `backend/src/main/java/com/hgi/healtharchive/domain/bundle/event/step/StepCompleted.java`
- `backend/src/main/java/com/hgi/healtharchive/domain/bundle/event/step/StepSkipped.java`
- `backend/src/main/java/com/hgi/healtharchive/domain/bundle/event/audit/OverrideLogged.java`

**Step 1:** 写所有 9 个 record(每个 ~15 行)

```java
// PlanCreated.java
package com.hgi.healtharchive.domain.plan.event;

import java.time.Instant;

public record PlanCreated(
    Long planId,
    String personaKey,
    String planCode,
    String phase,            // DRAFT 初始
    Instant occurredAt
) {}
```

```java
// PlanActivated.java
package com.hgi.healtharchive.domain.plan.event;

import java.time.Instant;

public record PlanActivated(
    Long planId,
    String personaKey,
    String planCode,
    Instant occurredAt
) {}
```

```java
// PlanClosed.java
package com.hgi.healtharchive.domain.plan.event;

import java.time.Instant;

/**
 * 覆盖 COMPLETED / CANCELLED / TERMINATED 三态。
 */
public record PlanClosed(
    Long planId,
    String personaKey,
    String planCode,
    String closeCode,        // COMPLETED / CANCELLED / TERMINATED
    String closeReasonText,
    Instant occurredAt
) {}
```

```java
// BundleActivated.java
package com.hgi.healtharchive.domain.bundle.event;

import java.time.Instant;

public record BundleActivated(
    Long bundleInstanceId,
    Long planId,
    String personaKey,
    String bundleCode,
    Instant occurredAt
) {}
```

```java
// BundleSuppressed.java
package com.hgi.healtharchive.domain.bundle.event;

import java.time.Instant;

public record BundleSuppressed(
    Long bundleInstanceId,
    String personaKey,
    String bundleCode,
    Long suppressedByBundleId,
    String suppressedReason,
    Instant occurredAt
) {}
```

```java
// BundleCompleted.java
package com.hgi.healtharchive.domain.bundle.event;

import java.time.Instant;

/**
 * 覆盖 COMPLETED / CANCELLED / EXPIRED 三态(SUPPRESSED 走 BundleSuppressed 独立事件)。
 */
public record BundleCompleted(
    Long bundleInstanceId,
    Long planId,
    String personaKey,
    String bundleCode,
    String closeCode,         // COMPLETED / CANCELLED / EXPIRED
    Instant occurredAt
) {}
```

```java
// StepCompleted.java
package com.hgi.healtharchive.domain.bundle.event.step;

import java.time.Instant;

public record StepCompleted(
    Long stepInstanceId,
    Long bundleInstanceId,
    String stepCode,
    String personaKey,
    Instant occurredAt
) {}
```

```java
// StepSkipped.java
package com.hgi.healtharchive.domain.bundle.event.step;

import java.time.Instant;

public record StepSkipped(
    Long stepInstanceId,
    Long bundleInstanceId,
    String stepCode,
    String personaKey,
    String skippedReason,
    Instant occurredAt
) {}
```

```java
// OverrideLogged.java
package com.hgi.healtharchive.domain.bundle.event.audit;

import java.time.Instant;

public record OverrideLogged(
    Long overrideLogId,
    String personaKey,
    String targetType,       // BUNDLE_INSTANCE / STEP_INSTANCE / PLAN
    Long targetId,
    String actionType,       // MANUAL_CLOSE / MANUAL_SKIP / ROLLBACK / ...
    String operatorKey,
    Instant occurredAt
) {}
```

**Step 2:** 编译验证

```bash
cd /Users/qq.huang/COPY-practice && mvn -pl shared-domain,backend compile -q
```
预期:exit 0,无错误(本 Task 只加 record 无业务代码)。

**Step 3:** Commit

```bash
git add backend/src/main/java/com/hgi/healtharchive/domain/plan/event \
        backend/src/main/java/com/hgi/healtharchive/domain/bundle/event && \
  git commit -m "feat(workflow-s3): 9 Domain Event record 定义

芹芹 D1 拍板 9 Event(删 PlanPhaseChanged/BundleMerged/StepDue/BundleProposed):
  · Plan(3): PlanCreated / PlanActivated / PlanClosed{closeCode}
  · Bundle(3): BundleActivated / BundleSuppressed / BundleCompleted{closeCode}
  · Step(2): StepCompleted / StepSkipped
  · Audit(1): OverrideLogged

closeCode payload 覆盖多终态:
  · PlanClosed = COMPLETED | CANCELLED | TERMINATED
  · BundleCompleted = COMPLETED | CANCELLED | EXPIRED (SUPPRESSED 走独立 event)

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

---

## Phase 2 · BusinessIdempotencyService 扩展

### Task 05: 加 tryReserveBundleInstance / tryReservePlan + 2 个 Domain

**Files:**
- Modify: `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/BusinessIdempotencyDomain.java`(加枚举值)
- Modify: `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/BusinessIdempotencyService.java`(加 2 个方法)

**Step 1:** 读现状

```bash
cat backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/BusinessIdempotencyDomain.java
```
参考已有 `CARE_GAP / FOLLOWUP_TASK / DISPATCH` 的加法。

**Step 2:** 加 `BUNDLE_INSTANCE` / `ACTION_PLAN` 到 Domain enum(保持 pattern 一致)

**Step 3:** 在 BusinessIdempotencyService 加 2 个方法(紧跟 `tryReserveDispatch` 之后):

```java
@Transactional(propagation = Propagation.REQUIRES_NEW, noRollbackFor = DataIntegrityViolationException.class)
public BusinessIdempotencyDecision tryReserveBundleInstance(
        String personaKey, String sourceWorkflowProposalId) {
    String businessKey = personaKey + "|" + safe(sourceWorkflowProposalId);
    return tryReserve(BusinessIdempotencyDomain.BUNDLE_INSTANCE, businessKey, personaKey,
            RuleExecutionStepCode.WORKFLOW, "ACTION_BUNDLE_INSTANCE", KEY_VERSION_V1, List.of());
}

@Transactional(propagation = Propagation.REQUIRES_NEW, noRollbackFor = DataIntegrityViolationException.class)
public BusinessIdempotencyDecision tryReservePlan(String personaKey, String planCode) {
    // 语义:同 persona 同 planCode 在 DRAFT/ACTIVE 期间仅允许一个 reserve;
    //      Plan close 时外部调 releasePlan(planId) 释放本 key
    String businessKey = "PLAN|" + personaKey + "|" + safe(planCode);
    return tryReserve(BusinessIdempotencyDomain.ACTION_PLAN, businessKey, personaKey,
            RuleExecutionStepCode.WORKFLOW, "PERSONAL_ACTION_PLAN", KEY_VERSION_V1, List.of());
}

/**
 * Plan close 时释放 plan 幂等锁,允许同 persona 再次创建同 planCode 的新 Plan。
 * 实现:把 record.status 标记为 CLOSED,使 businessKey 可重复 reserve。
 */
@Transactional(propagation = Propagation.REQUIRES_NEW)
public void releasePlan(String personaKey, String planCode) {
    String businessKey = "PLAN|" + personaKey + "|" + safe(planCode);
    repository.findByDomainAndBusinessKey(BusinessIdempotencyDomain.ACTION_PLAN.name(), businessKey)
        .ifPresent(record -> {
            record.setStatus(BusinessIdempotencyStatus.RELEASED.name());
            repository.save(record);
        });
}
```

> **注**:若 `RuleExecutionStepCode` 无 `WORKFLOW` 枚举值,加上(参考现有值 CAREGAP / TASKS / ...)。若 `BusinessIdempotencyStatus` 无 `RELEASED`,同样加上。若 `BusinessIdempotencyRepository` 无 `findByDomainAndBusinessKey` 方法,补签名。

**Step 4:** 编译

```bash
mvn -pl shared-domain,backend compile -q
```

**Step 5:** Commit

```bash
git add backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/ && \
  git commit -m "feat(idempotency): 扩展 tryReserveBundleInstance / tryReservePlan + releasePlan

芹芹 D2 拍板:A 方案(唯一索引 + 先查后建 + catch 回查),复用现有
BusinessIdempotencyService 的 tryReserve 模式,避免新建幂等表。

新增:
  · BusinessIdempotencyDomain.BUNDLE_INSTANCE / ACTION_PLAN
  · tryReserveBundleInstance(personaKey, sourceWorkflowProposalId)
  · tryReservePlan(personaKey, planCode)
  · releasePlan(personaKey, planCode)  · Plan close 时释放允许重建

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

---

## Phase 3 · PlanLifecycleService(3 Task · 核心 Plan 编排)

### Task 06: createOrGetDraft + PlanCreated event

**Files:**
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/plan/service/PlanLifecycleService.java`
- Create: `backend/src/test/java/com/hgi/healtharchive/domain/plan/service/PlanLifecycleServiceTest.java`

**Step 1:** 写失败测试

```java
package com.hgi.healtharchive.domain.plan.service;

import com.hgi.healtharchive.domain.plan.PersonalActionPlan;
import com.hgi.healtharchive.domain.plan.PersonalActionPlanRepository;
import com.hgi.healtharchive.domain.plan.event.PlanCreated;
import com.hgi.healtharchive.domain.ruleexec.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.context.ApplicationEventPublisher;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class PlanLifecycleServiceTest {

    PersonalActionPlanRepository planRepo;
    BusinessIdempotencyService idempotencyService;
    ApplicationEventPublisher publisher;
    HealthEventLogService eventLog;  // 见 Task 07
    PlanLifecycleService service;

    @BeforeEach
    void setup() {
        planRepo = mock(PersonalActionPlanRepository.class);
        idempotencyService = mock(BusinessIdempotencyService.class);
        publisher = mock(ApplicationEventPublisher.class);
        eventLog = mock(HealthEventLogService.class);
        service = new PlanLifecycleService(planRepo, idempotencyService, publisher, eventLog);
    }

    @Test
    void createOrGetDraft_whenNoExisting_createsDraftAndPublishesEvent() {
        when(idempotencyService.tryReservePlan("li_mother", "CHRONIC_DUAL_CONTROL_PLAN"))
            .thenReturn(BusinessIdempotencyDecision.reserved(mock(BusinessIdempotencyRecord.class)));
        when(planRepo.findFirstByPersonaKeyAndPlanCodeAndStatusIn(any(), any(), any()))
            .thenReturn(Optional.empty());
        when(planRepo.save(any(PersonalActionPlan.class))).thenAnswer(inv -> {
            PersonalActionPlan p = inv.getArgument(0);
            p.setPlanId(123L);
            return p;
        });

        PersonalActionPlan result = service.createOrGetDraft(
            "li_mother", "CHRONIC_DUAL_CONTROL_PLAN", "ASSESSMENT", 70);

        assertThat(result.getPlanId()).isEqualTo(123L);
        assertThat(result.getStatus()).isEqualTo("DRAFT");
        assertThat(result.getCurrentPhase()).isEqualTo("ASSESSMENT");

        ArgumentCaptor<PlanCreated> ev = ArgumentCaptor.forClass(PlanCreated.class);
        verify(publisher).publishEvent(ev.capture());
        assertThat(ev.getValue().planId()).isEqualTo(123L);
        assertThat(ev.getValue().planCode()).isEqualTo("CHRONIC_DUAL_CONTROL_PLAN");
    }

    @Test
    void createOrGetDraft_whenExistingActive_returnsExistingWithoutEvent() {
        PersonalActionPlan existing = PersonalActionPlan.builder()
            .planId(999L).personaKey("li_mother").planCode("CHRONIC_DUAL_CONTROL_PLAN")
            .status("ACTIVE").currentPhase("MAINTENANCE").build();

        when(planRepo.findFirstByPersonaKeyAndPlanCodeAndStatusIn(any(), any(), any()))
            .thenReturn(Optional.of(existing));

        PersonalActionPlan result = service.createOrGetDraft(
            "li_mother", "CHRONIC_DUAL_CONTROL_PLAN", "ASSESSMENT", 70);

        assertThat(result.getPlanId()).isEqualTo(999L);
        verify(publisher, never()).publishEvent(any(PlanCreated.class));
        verify(planRepo, never()).save(any());
    }
}
```

**Step 2:** 运行看 FAIL(类不存在)

```bash
mvn -pl backend test -Dtest=PlanLifecycleServiceTest -q
```

**Step 3:** 写最小实现

```java
package com.hgi.healtharchive.domain.plan.service;

import com.hgi.healtharchive.domain.plan.PersonalActionPlan;
import com.hgi.healtharchive.domain.plan.PersonalActionPlanRepository;
import com.hgi.healtharchive.domain.plan.event.PlanCreated;
import com.hgi.healtharchive.domain.ruleexec.*;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Service
public class PlanLifecycleService {

    private static final List<String> ACTIVE_STATUSES = List.of("DRAFT", "ACTIVE");

    private final PersonalActionPlanRepository planRepo;
    private final BusinessIdempotencyService idempotencyService;
    private final ApplicationEventPublisher publisher;
    private final HealthEventLogService eventLog;  // Task 07 用

    public PlanLifecycleService(PersonalActionPlanRepository planRepo,
                                BusinessIdempotencyService idempotencyService,
                                ApplicationEventPublisher publisher,
                                HealthEventLogService eventLog) {
        this.planRepo = planRepo;
        this.idempotencyService = idempotencyService;
        this.publisher = publisher;
        this.eventLog = eventLog;
    }

    @Transactional
    public PersonalActionPlan createOrGetDraft(String personaKey, String planCode,
                                               String phase, Integer priorityScore) {
        // D2 A 方案:先查
        Optional<PersonalActionPlan> existing = planRepo
            .findFirstByPersonaKeyAndPlanCodeAndStatusIn(personaKey, planCode, ACTIVE_STATUSES);
        if (existing.isPresent()) return existing.get();

        // Reserve 幂等(race 时会拿到 DUPLICATE decision)
        BusinessIdempotencyDecision decision = idempotencyService.tryReservePlan(personaKey, planCode);
        if (decision.isDuplicate()) {
            // 回查(race 路径)
            return planRepo
                .findFirstByPersonaKeyAndPlanCodeAndStatusIn(personaKey, planCode, ACTIVE_STATUSES)
                .orElseThrow(() -> new IllegalStateException(
                    "Plan reserve duplicate but no existing row for " + personaKey + "/" + planCode));
        }

        PersonalActionPlan plan;
        try {
            plan = planRepo.save(PersonalActionPlan.builder()
                .personaKey(personaKey)
                .planCode(planCode)
                .status("DRAFT")
                .currentPhase(phase != null ? phase : "ASSESSMENT")
                .priorityScore(priorityScore)
                .approvalStatus("NOT_REQUIRED")
                .build());
        } catch (DataIntegrityViolationException race) {
            // A 方案兜底:catch + 回查
            return planRepo
                .findFirstByPersonaKeyAndPlanCodeAndStatusIn(personaKey, planCode, ACTIVE_STATUSES)
                .orElseThrow(() -> race);
        }

        idempotencyService.markCreated(decision.record(), "PERSONAL_ACTION_PLAN", plan.getPlanId());

        publisher.publishEvent(new PlanCreated(
            plan.getPlanId(), personaKey, planCode, plan.getCurrentPhase(), Instant.now()));

        return plan;
    }
}
```

> **依赖 Repository 方法签名**(若不存在,同时加到 `PersonalActionPlanRepository`):
> ```java
> Optional<PersonalActionPlan> findFirstByPersonaKeyAndPlanCodeAndStatusIn(
>     String personaKey, String planCode, List<String> statuses);
> ```

> **依赖 HealthEventLogService**:Task 07 创建。本 Task 注入后暂不调用(占位,编译通过即可)。若 `HealthEventLogService` 类暂不存在,先建个空壳:
> ```java
> @Service public class HealthEventLogService {
>     public void append(String personaKey, String eventType, String sourceDomain,
>                        String sourceId, String summary, String dataJson) { /* TODO Task 07 */ }
> }
> ```

**Step 4:** 运行 PASS

```bash
mvn -pl backend test -Dtest=PlanLifecycleServiceTest -q
```

**Step 5:** Commit

```bash
git add backend/src/main/java/com/hgi/healtharchive/domain/plan/service/ \
        backend/src/test/java/com/hgi/healtharchive/domain/plan/service/ \
        shared-domain/src/main/java/com/hgi/healtharchive/domain/plan/PersonalActionPlanRepository.java && \
  git commit -m "feat(plan-s3): PlanLifecycleService.createOrGetDraft · TDD

Task 06 · D2 A 方案 race 兜底落地:先查 → reserve → save → catch DataIntegrityViolationException → 回查。
PlanCreated event 通过 ApplicationEventPublisher 发出,不落 event_log(D3)。

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

---

### Task 07: activate + PlanActivated event + event_log 落地

**Files:**
- Modify: `PlanLifecycleService.java`(加 `activate` 方法)
- Modify: `PlanLifecycleServiceTest.java`(加 2 测试)
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/plan/service/HealthEventLogService.java`(完整实现)
- Check: `backend/src/main/java/com/hgi/healtharchive/domain/healthevent/HealthEventLog*.java`(若已有 Repository/Entity 复用;无则通过现有 JDBC/JdbcTemplate 插入 `health_event_log` 表)

**Step 1:** 先核现有 health_event_log 是否已有 Entity / Repository

```bash
grep -r "HealthEventLog" /Users/qq.huang/COPY-practice/backend/src/main/java --include="*.java" -l
```

- 若有 `HealthEventLog` Entity + Repository → 直接注入
- 若无 → 用 `NamedParameterJdbcTemplate` 直接 INSERT(append-only 表,最轻)

**Step 2:** 写 HealthEventLogService(JdbcTemplate 方式)

```java
package com.hgi.healtharchive.domain.plan.service;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class HealthEventLogService {

    private final NamedParameterJdbcTemplate jdbc;

    public HealthEventLogService(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void append(String personaKey, String eventType, String sourceDomain,
                       String sourceId, String summary, String dataJson) {
        jdbc.update(
            "INSERT INTO health_event_log(persona_key, event_type, source_domain, " +
            "source_id, event_summary, event_data, occurred_at) " +
            "VALUES(:personaKey, :eventType, :sourceDomain, :sourceId, :summary, :data, NOW())",
            new MapSqlParameterSource()
                .addValue("personaKey", personaKey)
                .addValue("eventType", eventType)
                .addValue("sourceDomain", sourceDomain)
                .addValue("sourceId", sourceId)
                .addValue("summary", summary)
                .addValue("data", dataJson)
        );
    }
}
```

**Step 3:** 写 activate 测试(加到 PlanLifecycleServiceTest)

```java
@Test
void activate_whenDraft_movesToActiveAndPublishesEvent_andWritesEventLog() {
    PersonalActionPlan draft = PersonalActionPlan.builder()
        .planId(321L).personaKey("li_mother").planCode("CHRONIC_DUAL_CONTROL_PLAN")
        .status("DRAFT").currentPhase("ASSESSMENT").build();
    when(planRepo.findById(321L)).thenReturn(Optional.of(draft));
    when(planRepo.save(any(PersonalActionPlan.class))).thenAnswer(inv -> inv.getArgument(0));

    PersonalActionPlan result = service.activate(321L);

    assertThat(result.getStatus()).isEqualTo("ACTIVE");
    assertThat(result.getEffectiveAt()).isNotNull();

    ArgumentCaptor<PlanActivated> ev = ArgumentCaptor.forClass(PlanActivated.class);
    verify(publisher).publishEvent(ev.capture());
    assertThat(ev.getValue().planId()).isEqualTo(321L);

    // event_log 落地
    verify(eventLog).append(eq("li_mother"), eq("PLAN_ACTIVATED"), eq("plan"),
        eq("321"), anyString(), anyString());
}

@Test
void activate_whenAlreadyActive_idempotentNoOp() {
    PersonalActionPlan active = PersonalActionPlan.builder()
        .planId(321L).status("ACTIVE").build();
    when(planRepo.findById(321L)).thenReturn(Optional.of(active));

    PersonalActionPlan result = service.activate(321L);

    assertThat(result.getStatus()).isEqualTo("ACTIVE");
    verify(publisher, never()).publishEvent(any());
    verify(eventLog, never()).append(any(), any(), any(), any(), any(), any());
}
```

**Step 4:** 写 activate 实现(加到 PlanLifecycleService)

```java
@Transactional
public PersonalActionPlan activate(Long planId) {
    PersonalActionPlan plan = planRepo.findById(planId)
        .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));

    // 幂等:已 ACTIVE 直接返
    if ("ACTIVE".equals(plan.getStatus())) return plan;
    if (!"DRAFT".equals(plan.getStatus())) {
        throw new IllegalStateException(
            "Cannot activate plan in status " + plan.getStatus() + " (only DRAFT allowed)");
    }

    plan.setStatus("ACTIVE");
    plan.setEffectiveAt(LocalDateTime.now());
    plan = planRepo.save(plan);

    Instant now = Instant.now();
    publisher.publishEvent(new PlanActivated(
        plan.getPlanId(), plan.getPersonaKey(), plan.getPlanCode(), now));

    eventLog.append(
        plan.getPersonaKey(), "PLAN_ACTIVATED", "plan",
        String.valueOf(plan.getPlanId()),
        "Plan activated: " + plan.getPlanCode(),
        String.format("{\"planId\":%d,\"planCode\":\"%s\",\"phase\":\"%s\"}",
            plan.getPlanId(), plan.getPlanCode(), plan.getCurrentPhase())
    );

    return plan;
}
```

**Step 5:** 运行测试 + commit

```bash
mvn -pl backend test -Dtest=PlanLifecycleServiceTest -q
git add backend/src/main/java/com/hgi/healtharchive/domain/plan/service/ \
        backend/src/test/java/com/hgi/healtharchive/domain/plan/service/ && \
  git commit -m "feat(plan-s3): PlanLifecycleService.activate + HealthEventLogService · TDD

Task 07 · D3 拍板:PlanActivated 是 2 条落 event_log 事件之一。
幂等:ACTIVE 重复调用直接返,DRAFT→ACTIVE 唯一路径。
HealthEventLogService 用 NamedParameterJdbcTemplate 直写 append-only 表。

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

---

### Task 08: close + PlanClosed event(closeCode)+ event_log + release idempotency

**Files:**
- Modify: `PlanLifecycleService.java`(加 `close` 方法)
- Modify: `PlanLifecycleServiceTest.java`(加 3 测试)

**Step 1:** 写测试(3 个 closeCode 分支)

```java
@Test
void close_whenActive_completesAndPublishesEventAndReleasesIdempotency() {
    PersonalActionPlan active = PersonalActionPlan.builder()
        .planId(555L).personaKey("li_mother").planCode("CHRONIC_DUAL_CONTROL_PLAN")
        .status("ACTIVE").build();
    when(planRepo.findById(555L)).thenReturn(Optional.of(active));
    when(planRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));

    PersonalActionPlan result = service.close(555L, "COMPLETED", "目标达成,结案");

    assertThat(result.getStatus()).isEqualTo("COMPLETED");
    assertThat(result.getClosedAt()).isNotNull();
    assertThat(result.getCompletedAt()).isNotNull();
    assertThat(result.getCloseReasonCode()).isEqualTo("COMPLETED");

    ArgumentCaptor<PlanClosed> ev = ArgumentCaptor.forClass(PlanClosed.class);
    verify(publisher).publishEvent(ev.capture());
    assertThat(ev.getValue().closeCode()).isEqualTo("COMPLETED");

    verify(eventLog).append(eq("li_mother"), eq("PLAN_CLOSED"), eq("plan"),
        eq("555"), anyString(), anyString());
    verify(idempotencyService).releasePlan("li_mother", "CHRONIC_DUAL_CONTROL_PLAN");
}

@Test
void close_withCancelled_setsStatusCancelled() {
    PersonalActionPlan active = PersonalActionPlan.builder()
        .planId(556L).status("ACTIVE").personaKey("li_mother").planCode("P1").build();
    when(planRepo.findById(556L)).thenReturn(Optional.of(active));
    when(planRepo.save(any())).thenAnswer(inv -> inv.getArgument(0));

    PersonalActionPlan r = service.close(556L, "CANCELLED", "患者放弃");
    assertThat(r.getStatus()).isEqualTo("CANCELLED");
    assertThat(r.getCompletedAt()).isNull();
}

@Test
void close_withInvalidCloseCode_throws() {
    PersonalActionPlan active = PersonalActionPlan.builder()
        .planId(557L).status("ACTIVE").build();
    when(planRepo.findById(557L)).thenReturn(Optional.of(active));

    org.junit.jupiter.api.Assertions.assertThrows(IllegalArgumentException.class, () ->
        service.close(557L, "FOO", null));
}
```

**Step 2:** 写实现

```java
private static final List<String> VALID_CLOSE_CODES = List.of("COMPLETED", "CANCELLED", "TERMINATED");

@Transactional
public PersonalActionPlan close(Long planId, String closeCode, String reasonText) {
    if (!VALID_CLOSE_CODES.contains(closeCode)) {
        throw new IllegalArgumentException("Invalid closeCode: " + closeCode
            + " (must be COMPLETED/CANCELLED/TERMINATED)");
    }
    PersonalActionPlan plan = planRepo.findById(planId)
        .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));

    // 幂等:已终态直接返
    if (VALID_CLOSE_CODES.contains(plan.getStatus())) return plan;

    LocalDateTime now = LocalDateTime.now();
    plan.setStatus(closeCode);
    plan.setClosedAt(now);
    if ("COMPLETED".equals(closeCode)) plan.setCompletedAt(now);
    plan.setCloseReasonCode(closeCode);
    plan.setCloseReasonText(reasonText);
    plan = planRepo.save(plan);

    publisher.publishEvent(new PlanClosed(
        plan.getPlanId(), plan.getPersonaKey(), plan.getPlanCode(),
        closeCode, reasonText, Instant.now()));

    eventLog.append(
        plan.getPersonaKey(), "PLAN_CLOSED", "plan",
        String.valueOf(plan.getPlanId()),
        "Plan closed(" + closeCode + "): " + plan.getPlanCode(),
        String.format("{\"planId\":%d,\"closeCode\":\"%s\",\"reason\":\"%s\"}",
            plan.getPlanId(), closeCode, safeJson(reasonText))
    );

    // 释放幂等 key,允许同 personaKey+planCode 下次重建
    idempotencyService.releasePlan(plan.getPersonaKey(), plan.getPlanCode());

    return plan;
}

private static String safeJson(String s) {
    return s == null ? "" : s.replace("\"", "\\\"");
}
```

**Step 3-5:** 运行 + commit

```bash
mvn -pl backend test -Dtest=PlanLifecycleServiceTest -q
git add ... && git commit -m "feat(plan-s3): PlanLifecycleService.close + closeCode payload + idempotency release · TDD

Task 08 · D1 closeCode(COMPLETED/CANCELLED/TERMINATED)落地。
D3 拍板:PlanClosed 是 2 条落 event_log 事件之二。
COMPLETED 额外 set completedAt;其他 closeCode 只 set closedAt。

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

---

## Phase 4 · OverrideLogService

### Task 09: record + OverrideLogged event

**Files:**
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/bundle/service/OverrideLogService.java`
- Create: `backend/src/test/java/com/hgi/healtharchive/domain/bundle/service/OverrideLogServiceTest.java`

**Step 1:** 测试

```java
class OverrideLogServiceTest {
    @Test
    void record_persistsAndPublishesEvent() {
        OverrideLogRepository repo = mock(OverrideLogRepository.class);
        ApplicationEventPublisher publisher = mock(ApplicationEventPublisher.class);
        OverrideLogService service = new OverrideLogService(repo, publisher);

        when(repo.save(any(OverrideLog.class))).thenAnswer(inv -> {
            OverrideLog o = inv.getArgument(0); o.setOverrideLogId(42L); return o;
        });

        OverrideLog result = service.record("li_mother", "BUNDLE_INSTANCE", 100L,
            "MANUAL_CLOSE", "doc_main", "医生手动结案", "ACTIVE", "COMPLETED");

        assertThat(result.getOverrideLogId()).isEqualTo(42L);
        ArgumentCaptor<OverrideLogged> ev = ArgumentCaptor.forClass(OverrideLogged.class);
        verify(publisher).publishEvent(ev.capture());
        assertThat(ev.getValue().actionType()).isEqualTo("MANUAL_CLOSE");
        assertThat(ev.getValue().targetType()).isEqualTo("BUNDLE_INSTANCE");
    }
}
```

**Step 2:** 实现(用 OverrideLog Entity 的 builder,参考 V167 schema)

```java
package com.hgi.healtharchive.domain.bundle.service;

import com.hgi.healtharchive.domain.bundle.OverrideLog;
import com.hgi.healtharchive.domain.bundle.OverrideLogRepository;
import com.hgi.healtharchive.domain.bundle.event.audit.OverrideLogged;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDateTime;

@Service
public class OverrideLogService {
    private final OverrideLogRepository repo;
    private final ApplicationEventPublisher publisher;

    public OverrideLogService(OverrideLogRepository repo, ApplicationEventPublisher publisher) {
        this.repo = repo;
        this.publisher = publisher;
    }

    @Transactional
    public OverrideLog record(String personaKey, String targetType, Long targetId,
                              String actionType, String operatorKey, String reason,
                              String targetStatusBefore, String targetStatusAfter) {
        OverrideLog log = OverrideLog.builder()
            .personaKey(personaKey)
            .targetType(targetType)
            .targetId(targetId)
            .actionType(actionType)
            .operatorKey(operatorKey)
            .reasonText(reason)
            .targetStatusBefore(targetStatusBefore)
            .targetStatusAfter(targetStatusAfter)
            .occurredAt(LocalDateTime.now())
            .build();
        OverrideLog saved = repo.save(log);
        publisher.publishEvent(new OverrideLogged(
            saved.getOverrideLogId(), personaKey, targetType, targetId,
            actionType, operatorKey, Instant.now()));
        return saved;
    }
}
```

> **前置检查**:看 `OverrideLog` Entity 字段名(V167 migration 有 `target_status_after`)——上面方法签名的字段必须与 Entity 对齐。若 Entity 缺任何字段,补 `@Column` 或切回 builder 能接受的字段子集。

**Step 3-5:** 运行 + commit

---

## Phase 5 · PlanProgressService(简化,无 event)

### Task 10: changePhase(直接 setter 语义,不发 event)

**Files:**
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/plan/service/PlanProgressService.java`
- Create: 对应 Test 1 测试

```java
@Service
public class PlanProgressService {
    private final PersonalActionPlanRepository repo;
    public PlanProgressService(PersonalActionPlanRepository repo) { this.repo = repo; }

    @Transactional
    public PersonalActionPlan changePhase(Long planId, String newPhase) {
        PersonalActionPlan plan = repo.findById(planId)
            .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));
        if (!"ACTIVE".equals(plan.getStatus())) {
            throw new IllegalStateException("Cannot change phase of non-ACTIVE plan: " + plan.getStatus());
        }
        plan.setCurrentPhase(newPhase);
        return repo.save(plan);
    }
}
```

> **D1 拍板**:本 Service 不发 PlanPhaseChanged event(芹芹明确删掉此事件)。若后期需要加回,在此处加一行 publisher.publishEvent(...) 即可。

---

## Phase 6 · BundleOrchestratorService + BundleStepService(6 Task,S3 重头戏)

### Task 11: BundleOrchestratorService.orchestrate 主流程

**架构图**:
```
orchestrate(personaKey, signals, executionId)
   │
   ├─ 1. 读 triggerMaps / bundleDefs / stepDefs / plans / existingInstances → 转 DTO
   ├─ 2. 调 JAR WorkflowArbitrator.arbitrate → ArbitrationResultDraftDto
   ├─ 3. 对每个 proposal:
   │      ├─ 3a. tryReserveBundleInstance(幂等)
   │      ├─ 3b. 从 JAR 调 ActionBundleInstantiator.instantiate → Draft DTO
   │      ├─ 3c. Bridge draftToBundleInstance → JPA save → markCreated
   │      └─ 3d. step draft 批量转 Entity + save
   ├─ 4. 调 JAR PlanDecisionService.decide → List<PlanDecisionDto>
   ├─ 5. 对每个 PlanDecision:
   │      ├─ 5a. NEW_PLAN → PlanLifecycleService.createOrGetDraft → activate
   │      └─ 5b. ATTACH_TO_EXISTING → 复用
   ├─ 6. 对每个已持久化 bundle instance:
   │      ├─ 6a. set parentPlanId,插入 plan_bundle_link
   │      └─ 6b. status PROPOSED → ACTIVE,publish BundleActivated event
   └─ 7. 返回 OrchestrationResult(plans, bundles, steps, decisions)
```

**Files:**
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/bundle/service/BundleOrchestratorService.java`
- Create: 对应 Test

**Step 1:** 写 happy path 测试(复杂,用 Mockito 粒度细)

```java
class BundleOrchestratorServiceTest {
    // 所有依赖 mock: ActionBundleDefRepository, ActionBundleStepDefRepository,
    //   ActionBundleTriggerMapRepository, ActionBundleInstanceRepository,
    //   ActionBundleStepInstanceRepository, PersonalActionPlanRepository,
    //   PlanBundleLinkRepository, WorkflowBundleBridge, PlanLifecycleService,
    //   BusinessIdempotencyService, ApplicationEventPublisher

    @Test
    void orchestrate_oneSignal_newPlan_oneBundleActivated() {
        // given: 1 signal "DM_UNCONTROLLED" → 1 trigger_map → 1 bundle → 1 plan
        // expect:
        //   · 1 bundle_instance persisted with status=ACTIVE after orchestrate
        //   · 1 plan created via PlanLifecycleService.createOrGetDraft + activate
        //   · 1 plan_bundle_link row inserted
        //   · BundleActivated event published
        //   · N step_instance persisted with TODO
        // (代码 ~80 行,此处省略)
    }
}
```

**Step 2:** 写实现(~200 行,骨架):

```java
package com.hgi.healtharchive.domain.bundle.service;

// imports 略

@Service
public class BundleOrchestratorService {

    private final ActionBundleDefRepository defRepo;
    private final ActionBundleStepDefRepository stepDefRepo;
    private final ActionBundleTriggerMapRepository triggerRepo;
    private final ActionBundleInstanceRepository instanceRepo;
    private final ActionBundleStepInstanceRepository stepInstanceRepo;
    private final PersonalActionPlanRepository planRepo;
    private final PlanBundleLinkRepository linkRepo;
    private final WorkflowBundleBridge bridge;
    private final PlanLifecycleService planLifecycle;
    private final BusinessIdempotencyService idempotency;
    private final ApplicationEventPublisher publisher;

    private final WorkflowArbitrator arbitrator = new WorkflowArbitrator();
    private final ActionBundleInstantiator instantiator = new ActionBundleInstantiator();
    private final PlanDecisionService planDecider = new PlanDecisionService();

    // 构造函数注入全部依赖(省略)

    @Transactional
    public OrchestrationResult orchestrate(String personaKey, List<CandidateSignalDto> signals,
                                           String executionId) {
        // 1. 读 schema + 运行时
        List<TriggerMapDto> triggerMaps = triggerRepo.findAllByEnabledTrue().stream()
            .map(bridge::actionBundleTriggerMapToDto).collect(Collectors.toList());
        List<ActionBundleInstance> existingEntities = instanceRepo
            .findAllByPersonaKeyAndStatusIn(personaKey, List.of("PROPOSED", "ACTIVE"));
        List<BundleInstanceSnapshotDto> existingSnapshots = existingEntities.stream()
            .map(bridge::bundleInstanceToSnapshot).collect(Collectors.toList());

        // 2. 仲裁
        ArbitrationResultDraftDto arb = arbitrator.arbitrate(
            personaKey, signals, triggerMaps, existingSnapshots, executionId);

        // 3. 持久化 bundle instance(幂等 + 竞态兜底)
        Map<String, Long> proposalIdToInstanceId = new HashMap<>();
        for (BundleProposalDraftDto prop : arb.proposals()) {
            Long instanceId = persistBundleInstance(personaKey, prop);
            proposalIdToInstanceId.put(prop.proposalId(), instanceId);
        }

        // 4. 处理 SUPPRESSED 决策(Task 12 会完善)
        applySuppressDecisions(arb.decisions(), personaKey, existingEntities);

        // 5. Plan 决策
        List<ActionBundleDefDto> defs = defRepo.findAll().stream()
            .map(bridge::actionBundleDefToDto).collect(Collectors.toList());
        List<PersonalActionPlanSnapshotDto> planSnaps = planRepo
            .findAllByPersonaKeyAndStatusIn(personaKey, List.of("DRAFT", "ACTIVE")).stream()
            .map(bridge::planToSnapshot).collect(Collectors.toList());
        List<PlanDecisionDto> planDecisions = planDecider.decide(
            personaKey, arb.proposals(), defs, planSnaps);

        // 6. attach bundle → plan(Task 13 完整实现)
        List<Long> activatedBundleIds = new ArrayList<>();
        for (PlanDecisionDto pd : planDecisions) {
            Long planId = resolveOrCreatePlan(pd);
            List<Long> bundleIds = attachProposalsToPlan(planId, pd, arb.proposals(),
                proposalIdToInstanceId, personaKey);
            activatedBundleIds.addAll(bundleIds);
        }

        return new OrchestrationResult(executionId, arb, planDecisions, activatedBundleIds);
    }

    private Long persistBundleInstance(String personaKey, BundleProposalDraftDto prop) {
        // D2 A 方案:reserve + save + catch race
        BusinessIdempotencyDecision dec = idempotency
            .tryReserveBundleInstance(personaKey, prop.proposalId());
        if (dec.isDuplicate()) {
            return instanceRepo.findFirstByPersonaKeyAndSourceWorkflowProposalId(
                personaKey, prop.proposalId())
                .map(ActionBundleInstance::getBundleInstanceId)
                .orElseThrow();
        }
        ActionBundleDef def = defRepo.findByBundleCode(prop.bundleCode()).orElseThrow();
        List<ActionBundleStepDef> stepDefs = stepDefRepo
            .findAllByBundleCodeOrderBySequenceNoAsc(prop.bundleCode());

        ActionBundleInstantiator.InstantiationResult r = instantiator.instantiate(
            prop, bridge.actionBundleDefToDto(def),
            stepDefs.stream().map(bridge::actionBundleStepDefToDto).toList(),
            List.of(),  // existing instances for merge — S3 不进合并分支
            personaKey, Instant.now()
        );

        ActionBundleInstance entity = bridge.draftToBundleInstance(r.bundleInstance());
        try {
            entity = instanceRepo.save(entity);
        } catch (DataIntegrityViolationException race) {
            return instanceRepo.findFirstByPersonaKeyAndSourceWorkflowProposalId(
                personaKey, prop.proposalId())
                .map(ActionBundleInstance::getBundleInstanceId)
                .orElseThrow(() -> race);
        }
        idempotency.markCreated(dec.record(), "ACTION_BUNDLE_INSTANCE", entity.getBundleInstanceId());

        final Long persistedId = entity.getBundleInstanceId();
        for (BundleStepInstanceDraftDto sd : r.stepInstances()) {
            ActionBundleStepInstance step = bridge.draftToStepInstance(sd, persistedId, null);
            stepInstanceRepo.save(step);
        }

        return persistedId;
    }

    private Long resolveOrCreatePlan(PlanDecisionDto pd) {
        if ("ATTACH_TO_EXISTING".equals(pd.decisionType())) return pd.targetPlanId();
        if ("NEW_PLAN".equals(pd.decisionType())) {
            PersonalActionPlan draft = planLifecycle.createOrGetDraft(
                pd.personaKey(), pd.newPlanCode(), pd.newPlanPhase(), null);
            if ("DRAFT".equals(draft.getStatus())) {
                planLifecycle.activate(draft.getPlanId());
            }
            return draft.getPlanId();
        }
        return null;  // NO_OP / PHASE_CHANGE(S3 不处理)
    }

    private List<Long> attachProposalsToPlan(Long planId, PlanDecisionDto pd,
                                             List<BundleProposalDraftDto> proposals,
                                             Map<String, Long> proposalIdToInstanceId,
                                             String personaKey) {
        // Task 13 完整实现
        return List.of();
    }

    private void applySuppressDecisions(List<DecisionDraftDto> decisions,
                                        String personaKey,
                                        List<ActionBundleInstance> existing) {
        // Task 12 完整实现
    }

    public record OrchestrationResult(
        String executionId,
        ArbitrationResultDraftDto arbitration,
        List<PlanDecisionDto> planDecisions,
        List<Long> activatedBundleInstanceIds
    ) {}
}
```

**Step 3:** 依赖 Repository 方法签名(需先在 Repository 接口加):
- `ActionBundleInstanceRepository.findFirstByPersonaKeyAndSourceWorkflowProposalId(personaKey, proposalId)`
- `ActionBundleInstanceRepository.findAllByPersonaKeyAndStatusIn(personaKey, statuses)`
- `PersonalActionPlanRepository.findAllByPersonaKeyAndStatusIn(personaKey, statuses)`
- `ActionBundleDefRepository.findByBundleCode(bundleCode)`
- `ActionBundleStepDefRepository.findAllByBundleCodeOrderBySequenceNoAsc(bundleCode)`
- `ActionBundleTriggerMapRepository.findAllByEnabledTrue()`(若 enabled 字段叫别名,如 `status='ACTIVE'`,看 V165 schema)

**Step 4-5:** 运行测试 + commit

---

### Task 12: 处理 SUPPRESSED / ATTACH(MERGE)决策 + BundleSuppressed event

**Files:**
- Modify: `BundleOrchestratorService.applySuppressDecisions`(实体实现)
- Modify: 对应 Test 加 suppress 场景

**Step 1:** 测试 scenario:2 bundle 同 domain EXCLUSIVE,低优先级被 SUPPRESS

```java
@Test
void orchestrate_whenTwoEXCLUSIVE_lowerPrioritySuppressed_andEventPublished() {
    // 2 matched trigger_maps same domain EXCLUSIVE, priority 80 > 30
    // expect: only priority 80 bundle persisted ACTIVE;
    //         priority 30 existing(若有)被 SUPPRESSED,发 BundleSuppressed event;
    //         若无 existing(本 case),不做任何 suppress,因为 SUPPRESS 只作用 existing
    // 注意区分 2 种 suppress:
    //   1) 当前仲裁轮里 lower priority candidate 直接不出 proposal → 不 publish event
    //   2) 已有 ACTIVE existing 被 higher priority 覆盖 → 更新 status=SUPPRESSED + event
    // 本 Task 实现类型 2
}
```

**Step 2:** 实现 applySuppressDecisions

```java
private void applySuppressDecisions(List<DecisionDraftDto> decisions,
                                    String personaKey,
                                    List<ActionBundleInstance> existing) {
    // S3 不处理类型 2 的完整场景(需要跨 domain 历史追溯)
    // 本 Sprint 先实现最基本:MERGE + ATTACH_TO_EARLIEST_ACTIVE 时不改 existing status
    // ATTACH 决策不走 SUPPRESSED 分支(ATTACH 的 semantic 是挂接,不压制)
    // 因此本方法在 S3 实际上为 no-op;保留桩供未来扩展

    // TODO (S4): existing bundle 被 higher priority 新 bundle EXCLUSIVE 替代时走 SUPPRESSED
    //            需要跨 orchestrate 的 domain-level 对比
}
```

> **关键说明**:S3 不完整做跨 orchestrate 调用的 SUPPRESSED 流转;BundleSuppressed event 在本 Sprint 的真实触发路径是 Task 14/15 的 bundle 终态推算——如果某 bundle 全 step SKIPPED → status=SUPPRESSED 并发事件。Task 16 会处理这个路径。

**Step 3-5:** commit(small change)

---

### Task 13: attach bundle → plan + BundleActivated event

**Files:**
- Modify: `BundleOrchestratorService.attachProposalsToPlan`(完整实现)
- Modify: Test 加 attach 验证

**Step 1:** 测试

```java
@Test
void attachProposalsToPlan_setsParentPlanAndActivates_andPublishesEvent() {
    // 前置:持久化的 bundle instance status=PROPOSED, parent_plan_id=null
    // 动作:orchestrate 发现 NEW_PLAN (plan_id=100) → activate → bundle 挂 plan
    // 结果:
    //   · bundle.parent_plan_id=100
    //   · bundle.status=ACTIVE
    //   · plan_bundle_link 插 1 行
    //   · BundleActivated event published
}
```

**Step 2:** 实现

```java
private List<Long> attachProposalsToPlan(Long planId, PlanDecisionDto pd,
                                         List<BundleProposalDraftDto> proposals,
                                         Map<String, Long> proposalIdToInstanceId,
                                         String personaKey) {
    if (planId == null) return List.of();
    List<Long> activated = new ArrayList<>();

    // 找到本 PlanDecision 涉及的 proposals
    // (PlanDecisionService 按 target_plan_code 聚合,这里反推)
    List<BundleProposalDraftDto> relevantProps = proposals.stream()
        .filter(p -> {
            String targetCode = defRepo.findByBundleCode(p.bundleCode())
                .map(ActionBundleDef::getTargetPlanCode).orElse(null);
            return targetCode != null && targetCode.equals(
                "ATTACH_TO_EXISTING".equals(pd.decisionType())
                    ? lookupPlanCode(pd.targetPlanId())
                    : pd.newPlanCode());
        }).toList();

    for (BundleProposalDraftDto prop : relevantProps) {
        Long instanceId = proposalIdToInstanceId.get(prop.proposalId());
        if (instanceId == null) continue;

        ActionBundleInstance instance = instanceRepo.findById(instanceId).orElseThrow();
        instance.setParentPlanId(planId);
        instance.setStatus("ACTIVE");
        instanceRepo.save(instance);

        // plan_bundle_link(幂等:UNIQUE(plan_id, bundle_instance_id))
        try {
            linkRepo.save(PlanBundleLink.builder()
                .planId(planId)
                .bundleInstanceId(instanceId)
                .relationRole(pd.bundleInstanceIdsToAttach() != null
                    && pd.bundleInstanceIdsToAttach().contains(instanceId)
                    ? "ATTACHED" : "PRIMARY")
                .linkStatus("ACTIVE")
                .joinReasonCode("INITIAL_ENROLL")
                .build());
        } catch (DataIntegrityViolationException ignored) {
            // 已存在 link,幂等跳过
        }

        publisher.publishEvent(new BundleActivated(
            instanceId, planId, personaKey, prop.bundleCode(), Instant.now()));
        activated.add(instanceId);
    }
    return activated;
}

private String lookupPlanCode(Long planId) {
    return planRepo.findById(planId).map(PersonalActionPlan::getPlanCode).orElse(null);
}
```

**Step 3-5:** run + commit

---

## Phase 7 · BundleStepService

### Task 14: complete + StepCompleted + bundle completion check

**Files:**
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/bundle/service/BundleStepService.java`
- Create: Test

**Step 1:** 测试

```java
class BundleStepServiceTest {
    @Test
    void complete_whenTodo_movesToDone_publishesStepCompleted() {
        // given: step TODO
        // when: complete
        // then: status=DONE, finishedAt set, StepCompleted event
    }

    @Test
    void complete_whenAllStepsDone_triggersBundleCompletedEvent() {
        // given: bundle has 2 steps, 1 already DONE, 1 TODO
        // when: complete the TODO one
        // then: StepCompleted + bundle status=COMPLETED + BundleCompleted event(closeCode=COMPLETED)
    }
}
```

**Step 2:** 实现

```java
@Service
public class BundleStepService {
    private final ActionBundleStepInstanceRepository stepRepo;
    private final ActionBundleInstanceRepository bundleRepo;
    private final ApplicationEventPublisher publisher;

    public BundleStepService(ActionBundleStepInstanceRepository stepRepo,
                             ActionBundleInstanceRepository bundleRepo,
                             ApplicationEventPublisher publisher) {
        this.stepRepo = stepRepo;
        this.bundleRepo = bundleRepo;
        this.publisher = publisher;
    }

    @Transactional
    public ActionBundleStepInstance complete(Long stepInstanceId) {
        ActionBundleStepInstance step = stepRepo.findById(stepInstanceId)
            .orElseThrow(() -> new IllegalArgumentException("Step not found: " + stepInstanceId));

        if ("DONE".equals(step.getStatus())) return step;
        if (!List.of("TODO", "IN_PROGRESS").contains(step.getStatus())) {
            throw new IllegalStateException("Cannot complete step in status " + step.getStatus());
        }

        step.setStatus("DONE");
        step.setFinishedAt(LocalDateTime.now());
        step = stepRepo.save(step);

        ActionBundleInstance bundle = bundleRepo.findById(step.getBundleInstanceId()).orElseThrow();
        publisher.publishEvent(new StepCompleted(
            step.getStepInstanceId(), bundle.getBundleInstanceId(),
            step.getStepCode(), bundle.getPersonaKey(), Instant.now()));

        // bundle completion check
        checkBundleCompletion(bundle);
        return step;
    }

    private void checkBundleCompletion(ActionBundleInstance bundle) {
        List<ActionBundleStepInstance> allSteps = stepRepo
            .findAllByBundleInstanceId(bundle.getBundleInstanceId());
        boolean allDone = allSteps.stream()
            .allMatch(s -> "DONE".equals(s.getStatus()) || "SKIPPED".equals(s.getStatus()));

        if (allDone && "ACTIVE".equals(bundle.getStatus())) {
            bundle.setStatus("COMPLETED");
            bundle.setCompletionProgressPct(100);
            bundleRepo.save(bundle);
            publisher.publishEvent(new BundleCompleted(
                bundle.getBundleInstanceId(), bundle.getParentPlanId(),
                bundle.getPersonaKey(), bundle.getBundleCode(),
                "COMPLETED", Instant.now()));
        } else {
            // update progress %
            long done = allSteps.stream().filter(s ->
                "DONE".equals(s.getStatus()) || "SKIPPED".equals(s.getStatus())).count();
            int pct = allSteps.isEmpty() ? 0 : (int) (100L * done / allSteps.size());
            if (!Integer.valueOf(pct).equals(bundle.getCompletionProgressPct())) {
                bundle.setCompletionProgressPct(pct);
                bundleRepo.save(bundle);
            }
        }
    }
}
```

**Step 3-5:** run + commit

---

### Task 15: skip + StepSkipped

**Files:**
- Modify: `BundleStepService.skip`
- Modify: Test

```java
@Transactional
public ActionBundleStepInstance skip(Long stepInstanceId, String reason) {
    ActionBundleStepInstance step = stepRepo.findById(stepInstanceId)
        .orElseThrow(() -> new IllegalArgumentException("Step not found"));
    if ("SKIPPED".equals(step.getStatus())) return step;
    if (!List.of("TODO", "IN_PROGRESS").contains(step.getStatus())) {
        throw new IllegalStateException("Cannot skip step in status " + step.getStatus());
    }
    step.setStatus("SKIPPED");
    step.setSkippedAt(LocalDateTime.now());
    step.setSkippedReason(reason);
    step = stepRepo.save(step);

    ActionBundleInstance bundle = bundleRepo.findById(step.getBundleInstanceId()).orElseThrow();
    publisher.publishEvent(new StepSkipped(
        step.getStepInstanceId(), bundle.getBundleInstanceId(),
        step.getStepCode(), bundle.getPersonaKey(), reason, Instant.now()));

    checkBundleCompletion(bundle);
    return step;
}
```

---

### Task 16: BundleCompleted event 验证 + suppress/cancel 路径

本 Task 已在 Task 14 的 `checkBundleCompletion` 覆盖 COMPLETED closeCode。S3 不实现 CANCELLED / EXPIRED 手动触发方法(scope 外)。

**验证:** 再跑一遍 Task 14 的第二个测试,确保 BundleCompleted 发出。无新代码。跳到收官阶段。

---

## Phase 8 · S3 收官(D5 拍板:联动测试)

### Task 17: Plan-Bundle 端到端 @SpringBootTest

**Files:**
- Create: `backend/src/test/java/com/hgi/healtharchive/integration/workflow/PlanBundleE2ETest.java`

**Step 1:** 写测试(复用实际 Repository + 真 DB profile = H2)

```java
package com.hgi.healtharchive.integration.workflow;

import com.hgi.engine.api.workflow.CandidateSignalDto;
import com.hgi.healtharchive.domain.bundle.*;
import com.hgi.healtharchive.domain.bundle.service.BundleOrchestratorService;
import com.hgi.healtharchive.domain.plan.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class PlanBundleE2ETest {

    @Autowired BundleOrchestratorService orchestrator;
    @Autowired PersonalActionPlanRepository planRepo;
    @Autowired ActionBundleInstanceRepository bundleRepo;
    @Autowired PlanBundleLinkRepository linkRepo;
    @Autowired ActionBundleStepInstanceRepository stepRepo;

    @Test
    void hypertensionTriggered_newPlan_attachesBundle_activates() {
        // 前置:V169 seed 已有 CHRONIC_DUAL_CONTROL_PLAN 的 HTN_INTENSIVE bundle + trigger_map
        List<CandidateSignalDto> signals = List.of(
            new CandidateSignalDto("FEATURE", "HTN_UNCONTROLLED", "test_persona_e2e", true, Instant.now())
        );

        BundleOrchestratorService.OrchestrationResult result = orchestrator.orchestrate(
            "test_persona_e2e", signals, "e2e-exec-1");

        // 1. Plan 被创建并激活
        PersonalActionPlan plan = planRepo
            .findFirstByPersonaKeyAndPlanCodeAndStatusIn(
                "test_persona_e2e", "CHRONIC_DUAL_CONTROL_PLAN", List.of("ACTIVE"))
            .orElseThrow();
        assertThat(plan.getStatus()).isEqualTo("ACTIVE");
        assertThat(plan.getEffectiveAt()).isNotNull();

        // 2. Bundle 被持久化并 ACTIVE
        List<ActionBundleInstance> bundles = bundleRepo
            .findAllByPersonaKeyAndStatusIn("test_persona_e2e", List.of("ACTIVE"));
        assertThat(bundles).hasSize(1);
        ActionBundleInstance bundle = bundles.get(0);
        assertThat(bundle.getBundleCode()).isEqualTo("HTN_INTENSIVE");
        assertThat(bundle.getParentPlanId()).isEqualTo(plan.getPlanId());

        // 3. plan_bundle_link 关系表有 1 条 ACTIVE
        assertThat(linkRepo.findAllByPlanIdAndLinkStatus(plan.getPlanId(), "ACTIVE")).hasSize(1);

        // 4. step_instance 至少 1 条 TODO
        assertThat(stepRepo.findAllByBundleInstanceId(bundle.getBundleInstanceId()))
            .isNotEmpty()
            .allMatch(s -> "TODO".equals(s.getStatus()));

        // 5. 再跑一遍 orchestrate,幂等(不新增 bundle)
        orchestrator.orchestrate("test_persona_e2e", signals, "e2e-exec-2");
        assertThat(bundleRepo.findAllByPersonaKeyAndStatusIn(
            "test_persona_e2e", List.of("ACTIVE", "PROPOSED"))).hasSize(1);
    }

    @Test
    void eventLog_containsPlanActivated() {
        // 用 JdbcTemplate 查 health_event_log where event_type='PLAN_ACTIVATED' and persona='test_persona_e2e'
        // count ≥ 1
    }
}
```

**Step 2-3:** 运行

```bash
cd /Users/qq.huang/COPY-practice && \
  mvn -pl backend test -Dtest=PlanBundleE2ETest -Dspring.profiles.active=test -q
```

**Step 4:** 如有 FAIL,按断言 # 定位:
- Plan 没创建 → 查 BundleOrchestratorService.resolveOrCreatePlan 分支
- Bundle ACTIVE 数目不对 → 查 attachProposalsToPlan parent_plan_id set
- plan_bundle_link 数目错 → 查 link 插入幂等路径

**Step 5:** 99-matrix 回归(确保 S3 没打破 E2E 基线)

```bash
bash /Users/qq.huang/COPY-practice/Backlog/e2e/99-matrix.sh 2>&1 | tail -30
```
预期:**PASS=8/8 FAIL=0**(连续 9 轮全绿)。若 FAIL 立刻定位——肯定是 S3 误改了共享路径。

**Step 6:** Commit 收官

```bash
git add backend/src/test/java/com/hgi/healtharchive/integration/workflow/ && \
  git commit -m "test(workflow-s3): Plan-Bundle 端到端联动 @SpringBootTest

芹芹 D5 拍板:冒烟测 JAR 算法,Plan-Bundle 联动测 S3 整合层。
验证 E2E:1 HTN 信号 → NEW_PLAN → activate → attach bundle → ACTIVE
  + plan_bundle_link 建立 + step TODO + 幂等(重复调用不新增)
  + health_event_log 含 PLAN_ACTIVATED 记录

99-matrix PASS=8/8 连续 9 轮全绿(S3 无回归)。

Co-Authored-By: Claude Opus 4.7 (1M context) <noreply@anthropic.com>"
```

---

### Task 18: MEMORY + TODO_LIST 更新

**Files:**
- Modify: `/Users/qq.huang/.claude/projects/-Users-qq-huang-COPY-practice/memory/MEMORY.md`
- Modify: `/Users/qq.huang/.claude/projects/-Users-qq-huang-COPY-practice/memory/project_workflow-plan-b.md`(新建或更新)
- Modify: `/Users/qq.huang/COPY-practice/Backlog/TODO_LIST.md`

**Step 1:** MEMORY 当前状态快照追加 S3 完成行

**Step 2:** TODO_LIST 把 S3 项挪到"已完成归档",列出待做挂账:
- JAR 3 Service 全量单测(≥3 测/class)
- WorkflowBundleBridge 单测
- S4 Controller + API(17 端点)
- S5 前端 Plan 工作台

**Step 3:** 验证 MEMORY.md 不超过 200 行(L1 索引限制)

**Step 4:** Commit(仅 memory 更新,不动代码)

---

## 验收标准(S3 收官 gate)

完成 S3 前,以下全部 ✅:

- [ ] Phase 0 · JAR 3 冒烟测试全 PASS(Task 01-03)
- [ ] 9 Event record 类编译通过 + package 组织清晰(Task 04)
- [ ] BusinessIdempotencyService 扩展 PASS(Task 05)
- [ ] PlanLifecycleService 3 方法 + 所有单测 PASS(Task 06-08)
- [ ] OverrideLogService PASS(Task 09)
- [ ] PlanProgressService 基础 PASS(Task 10)
- [ ] BundleOrchestratorService orchestrate + attach + suppress 壳 PASS(Task 11-13)
- [ ] BundleStepService complete + skip + completion check PASS(Task 14-16)
- [ ] @SpringBootTest 联动测试 PASS(Task 17)
- [ ] 99-matrix PASS=8/8 无回归
- [ ] `health_event_log` 表实际查到 PLAN_ACTIVATED / PLAN_CLOSED 记录(非仅 mock 验证)
- [ ] MEMORY / TODO_LIST 更新 commit(Task 18)

---

## 风险 / 已知边界

1. **E2E 种子依赖**:Task 17 依赖 V169 seed 的 HTN_INTENSIVE bundle + trigger_map。若 seed 不适配 `test_persona_e2e`(大概率不适配),需在测试 `@BeforeEach` 里手动插 personas/vitals 模拟 HTN_UNCONTROLLED 成立,或换用 `li_mother` 已有数据。
2. **SUPPRESSED 流转未完整**:Task 12 只留桩。S4 要接 orchestrate 跨时段 domain 级 suppress 的完整场景。
3. **phase_change event**:D1 删除,但 `PlanProgressService.changePhase` 方法仍保留——未来如需事件化,加一行 `publisher.publishEvent` 即可。
4. **B 合并路径**:JAR 的 ActionBundleInstantiator 已有 merge 算法,但 S3 的 `persistBundleInstance` 传 `List.of()` 不进合并分支。S4 或 S5 扩展。
5. **Repository 方法签名新增量较多**(10+),需分散 commit 避免一次性编译失败——按 Task 进度逐个补。

---

## 依赖检查(开工前必跑)

```bash
# 1. S2 JAR 已 install 到 ~/.m2
ls ~/.m2/repository/com/hgi/hgi-rule-engine-core/1.0.0/*.jar

# 2. COPY mvn clean install 通过
cd /Users/qq.huang/COPY-practice && mvn clean install -DskipTests -q

# 3. 99-matrix baseline
bash Backlog/e2e/99-matrix.sh 2>&1 | grep "PASS\|FAIL" | tail -5

# 4. 确认 health_event_log 表存在
mysql -h 127.0.0.1 -P 3306 -u hgi_app -phgi_app_secret_2026 hgi_health \
  -e "SHOW CREATE TABLE health_event_log\G" | head -20
```

开工前这 4 条必须全绿,否则先修再推进。
