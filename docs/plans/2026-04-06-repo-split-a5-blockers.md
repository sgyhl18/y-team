# A5 Repo Split Blockers

## Current State

The runtime boundary is already proven:

- `backend` can run in `remote` mode and call `rule-engine-service`
- `rule-engine-service` can run in trusted-zone `real` mode
- backend writeback, idempotency, and failure handling are already validated in A4

What is **not** finished yet is source-level repository separation.

## What Was Cut In This Iteration

Two backend API surfaces no longer expose engine-owned DTOs:

- `/hgi/{key}/stratify`
  - switched from `com.hgi.healtharchive.domain.hgi.engine.StratificationResult`
  - to backend-owned `RuleEngineStratificationResult`
- `/cfe/{personaKey}/snapshot`
  - switched from `com.hgi.healtharchive.domain.cfe.engine.CfeSnapshot`
  - to backend-owned `RuleEngineCfeSnapshot`

This removes two public backend API contracts that previously leaked rule-engine record types across the split boundary.

## Remaining Hard Blockers

### 1. backend still depends on `hgi-rule-engine`

`backend/pom.xml` still has:

- `com.hgi:hgi-rule-engine`

This cannot be removed until backend stops compiling against engine services and engine-side DTOs.

### 2. backend still injects engine services directly

Direct engine service imports still exist in backend controllers/services:

- `domain/cfe/CfeController`
- `domain/caregap/AdminCareGapController`
- `domain/caregap/OverdueScheduler`
- `domain/pathway/PathwayController`
- `domain/recommendation/ServiceRulesController`
- `domain/hgi/HgiBatchController`
- `domain/hgi/HgiController`
- `domain/health/TaskCompletionController`
- `domain/admin/AdminService`
- `integration/ruleengine/LocalRuleEngineClient`

These are the main compile-time blockers preventing a clean four-end/backend repo from living without rule-engine source.

### 3. backend still has local-mode engine coupling

`LocalRuleEngineClient` still imports:

- `PipelineService`
- `CfeFeatureService`
- `StratificationService`
- `GapEvaluationService`
- `PathwayAssignmentService`
- `PathwayTaskGenerator`

This is expected for local fallback, but it means the backend repo cannot yet stand alone.

To fully split repos, local-mode needs one of these outcomes:

- move to a separate dev-only bridge module, or
- keep local-mode only in an internal/private repo, while the external backend repo keeps remote-only support

### 4. rule-engine-service still depends on shared-domain internals

`rule-engine-service` still compiles against:

- `hgi-shared-domain`
- `hgi-rule-engine`

This is acceptable for the private rule-engine repo, but it means `shared-domain` cannot be shipped wholesale to external parties. It still carries rule semantics through entities, repositories, and field meaning.

## Recommended Next Cut Order

### Slice A

Stop exposing backend APIs that return engine-owned types.

Status:

- `stratify` cut
- `cfe snapshot` cut

Next candidates:

- any remaining controller method returning engine-owned classes

### Slice B

Replace direct controller/service injections of engine services with backend-owned application facades.

Recommended order:

1. `PathwayController`
2. `AdminCareGapController`
3. `CfeController`
4. `HgiController` batch/admin entrypoints

Goal:

- controllers depend on backend-owned facades or `RuleEngineClient`
- only one internal bridge layer knows about local engine services

### Slice C

Move or isolate `LocalRuleEngineClient`.

Target end-state:

- external/backend repo keeps `RuleEngineClient` + `RemoteRuleEngineClient`
- private rule repo keeps local engine bridge and trusted-zone service implementation

### Slice D

Remove `hgi-rule-engine` dependency from `backend/pom.xml`.

This is the milestone that marks true source-level separation.

## Definition Of “Can Fully Split”

The repos can be considered fully split only when:

1. `backend` no longer depends on `hgi-rule-engine`
2. backend public APIs no longer expose engine-owned DTOs
3. backend controllers/services no longer inject engine services directly
4. rule-engine and trusted-zone code live in a separate private repo
5. external deliverable contains only four-end code, backend shell, remote client, docs, and deployment files
