# A4 第一轮发现

## 2026-04-06 更新：P0 回写层已补齐

A4 的 P0 缺口已经完成第一版修复。

当前 `backend(remote@8081)` 在调用 trusted-zone `rule-engine-service(real@8091)` 后，已经会把 remote 结果回写到 backend 自己拥有的业务表：

- `profile_tasks`
- `pathway_enrollment`
- `pathway_enrollment_history`
- `care_gap_instances`

### 已验证结果

对 `li_father` 执行：

- `POST /admin/pipeline/li_father/run-full`

随后通过 backend 自己的读接口验证：

- `GET /health/li_father/management-tasks`
  - 已不再返回旧的 `H2_STOPGAP/PW_STROKE`
  - 现返回 3 条 trusted-zone `PW_HTN / V01` 真实任务
- `GET /admin/pathway/li_father/enrollments`
  - 已返回 `PW_HTN`
  - `currentStageCode = PW_HTN_MAINTENANCE`
- `GET /admin/caregap/instances`
  - 已出现 `HTN_BP_CTRL`

### 当前实现边界

backend 现已新增第一版结果应用层：

- [RuleEngineResultApplier.java](/Users/qq.huang/COPY-practice/backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/RuleEngineResultApplier.java)

并接入：

- [PipelineController.java](/Users/qq.huang/COPY-practice/backend/src/main/java/com/hgi/healtharchive/domain/pipeline/PipelineController.java)
- [AdminCareGapController.java](/Users/qq.huang/COPY-practice/backend/src/main/java/com/hgi/healtharchive/domain/caregap/AdminCareGapController.java)
- [PathwayController.java](/Users/qq.huang/COPY-practice/backend/src/main/java/com/hgi/healtharchive/domain/pathway/PathwayController.java)

### 现阶段结论

一句话：

> A4 已从“只会 remote 计算，不会本地落库”推进到“remote 计算 + backend 本地回写”可用阶段。

下一步重点不再是补 P0 回写，而是：

- 完善回写字段覆盖度
- 校验重复调用/异常回滚
- 扩到 2 到 3 个代表性 persona

## 2026-04-06 更新：幂等与异常治理第一轮已验证

在 P0 回写层落地后，又补跑了 A4 第二轮验证，当前得到两个新结论：

### 1. 幂等一致性已通过第一轮

对 `li_father` 连续执行：

- 两次 `POST /admin/pipeline/li_father/run-full`
- 一次 `POST /admin/pathway/li_father/assign`
- 一次 `POST /admin/pathway/li_father/generate-tasks`

验证结果：

- `pathway.newlyEnrolled = 0`
- `taskGeneration.generated = 0`
- `taskGeneration.skippedDedup = 3`
- backend 读回仍稳定为：
  - 3 条 `PW_HTN/V01` 任务
  - 1 条 `PW_HTN` active enrollment
  - 1 条 `HTN_BP_CTRL` active care gap instance

说明当前 remote 模式下的 backend 回写层没有重复造对象。

### 2. 异常治理已通过第一轮

#### 认证失败

启动错误 API key 的 backend 实例 `8082` 后，调用：

- `POST /admin/pipeline/li_father/run-full`

返回：

- HTTP `502`
- body: `{"code":5021,"msg":"Trusted-zone rule-engine authentication failed"}`

#### trusted-zone 不可达

启动错误 base-url 的 backend 实例 `8083` 后，调用：

- `POST /admin/pipeline/li_father/run-full`

返回：

- HTTP `503`
- body: `{"code":5031,"msg":"Trusted-zone rule-engine service is unavailable"}`

#### trusted-zone 内部 5xx

在正常 `8081 -> 8091` 链上，对不存在 persona 调用：

- `POST /admin/pipeline/no_such_persona/run-full`

返回：

- HTTP `502`
- body: `{"code":5023,"msg":"Trusted-zone rule-engine failed internally"}`

### 3. 当前 A4 状态

一句话：

> A4 现在已经从“只证明 remote 能通”推进到“remote 能稳定落库、稳定幂等、并能区分主要失败类型”的阶段。

当前剩余重点是：

- 超时场景验证
- 半落库/事务边界验证
- 扩到 2 到 3 个代表性 persona

## 2026-04-06 更新：timeout 与事务边界第一轮已验证

### 1. timeout 已被单独识别

为了验证 read timeout，临时启动了一个慢响应 upstream：

- `127.0.0.1:8094`
- 固定延迟 3 秒后才返回 `{}` JSON

再启动一个超短超时的 backend 实例：

- `backend@8085`
- `connect-timeout-ms=1000`
- `read-timeout-ms=1000`
- `base-url=http://127.0.0.1:8094`

对它调用：

- `POST /admin/pipeline/li_father/run-full`

返回：

- HTTP `504`
- body: `{"code":5041,"msg":"Trusted-zone rule-engine request timed out"}`

这说明 backend 已能把“慢响应超时”与“不可达”区分开。

### 2. 事务边界已通过第一轮

为了验证“远端成功、回写中途失败”时 backend 不会半落库，给 `RuleEngineResultApplier` 增加了仅用于 A4 验证的 debug failpoint：

- `hgi.rule-engine.debug.fail-after-stage`

并启动测试实例：

- `backend@8084`
- `fail-after-stage=pathway`

对 `8084` 调用：

- `POST /admin/pipeline/li_father/run-full`

返回：

- HTTP `500`

随后立即读取 backend 本地状态：

- `GET /health/li_father/management-tasks`
  - 仍是旧的 `H2_STOPGAP / PW_STROKE`
- `GET /admin/pathway/li_father/enrollments`
  - 仍是旧的 `PW_STROKE`
- `GET /admin/caregap/instances`
  - 仍为空

这说明 `RuleEngineResultApplier.applyPipelineResult()` 的事务边界当前是有效的：

> 当 careGap/pathway/task 回写链中途抛错时，前面已经写入的变更会整体回滚，不会留下半落库状态。

### 3. 当前 A4 状态

一句话：

> A4 现在已经覆盖了落库一致性、幂等一致性、认证失败、不可达、远端 5xx、timeout，以及回写中途失败无半落库。

剩余主要工作已经收缩到：

- 2 到 3 个代表性 persona 的最小扩场景
- 是否需要把 debug failpoint 保留为长期回归手段

## 2026-04-06 更新：最小扩场景已完成

A4 最后一块“最小扩场景”现在也已经补齐。当前 trusted-zone `real` + backend `remote` 不再只对 `li_father` 成立。

### 场景 1：健康人群 `li_main`

trusted-zone 直连结果：

- `mainLayer = L0`
- `eligible_gaps = []`
- `enrollments = []`
- `taskGeneration.tasks = []`

backend `8081` 读回结果：

- `POST /admin/pipeline/li_main/run-full` 正常
- `GET /health/li_main/management-tasks` 返回空数组
- `GET /admin/pathway/li_main/enrollments` 返回空数组

为保证这个场景成立，额外收紧了一处 backend 读逻辑：

- [HealthService.java](/Users/qq.huang/COPY-practice/backend/src/main/java/com/hgi/healtharchive/domain/health/HealthService.java)

现在当 `VISIBLE` 为空时，只回退到“没有 `displayStatus` 的 legacy 任务”，不再把 `SUPPRESSED` 任务误当成可见任务返回。

### 场景 2：慢病单路径 `li_father`

此前已验证通过：

- `PW_HTN`
- 3 条 `PW_HTN / V01` 任务
- 1 条 `HTN_BP_CTRL`

当前仍作为 A4 的单路径基线场景。

### 场景 3：多路径 / combo `li_mother`

trusted-zone 直连结果：

- `HTN_PRESENT = true`
- `DM_PRESENT = true`
- `primaryPathwayCode = PW_HTN`
- `secondaryPathwayCodes = [PW_DM]`
- `totalActive = 2`
- `taskGeneration.visibleCount = 6`
- 6 条任务都带 `displayBundleCode = CARDIOMETABOLIC_COMBO`

backend `8081` 读回结果：

- `GET /health/li_mother/management-tasks`
  - 返回 6 条 `COMBO_PATHWAY` 任务
- `GET /admin/pathway/li_mother/enrollments`
  - 返回 `PW_HTN + PW_DM`
- `GET /admin/caregap/instances`
  - 返回 `HTN_BP_CTRL`

### 当前 A4 最终结论

一句话：

> A4 已完成。当前系统已经证明 `backend(remote)` 在 trusted-zone `real` 模式下，可以对健康人群、慢病单路径、多路径/combo 三类代表场景稳定运行、稳定落库、稳定幂等、并能稳定失败。

## 切流建议

当前建议可以进入“小流量切换准备”，但不建议直接全量切。

### 建议顺序

1. 先保留 `local/remote` 双模式开关
2. 先选择少量 admin/pipeline 入口或少量 persona 做灰度
3. 继续保留 A4 的异常码分级：
   - `5021` 认证失败
   - `5023` 远端内部失败
   - `5031` 服务不可达
   - `5041` 请求超时
4. 保留 `RuleEngineResultApplier` 的事务边界
5. 将 debug failpoint 仅保留在非生产验证环境

### 进入 A5 前的建议基线

如果后续要进入切流/交付阶段，建议把当前基线定为：

- `8081(remote)` 仍作为验证入口
- trusted-zone 种子至少保留：
  - `li_main`
  - `li_father`
  - `li_mother`
- A4 findings 作为切流前验收底稿

## 结论

A4 第一轮验证已经确认一个核心缺口：

> 当前 `backend(remote)` 虽然可以成功调用 trusted-zone `rule-engine-service`，但并不会把返回结果回写到 backend 自己拥有的业务表。

这意味着：

- remote 计算链已经通
- backend 读接口看到的仍然是本地旧数据或空数据
- A4 的主任务已经收敛为“结果回写/落库层”的设计与实现

## 验证环境

- trusted-zone service:
  - `rule-engine-service@8091`
  - `mode=real`
- backend:
  - `backend@8081`
  - `profile=h2`
  - `hgi.rule-engine.mode=remote`
  - `hgi.rule-engine.base-url=http://127.0.0.1:8091`

## 已验证的 remote 入口

通过 backend admin 入口实测，remote 调用是成功的：

- `POST /admin/pipeline/li_father/run-full`
- `POST /admin/caregap/li_father/evaluate`
- `POST /admin/pathway/li_father/assign`
- `POST /admin/pathway/li_father/generate-tasks`

这些接口都返回了 trusted-zone `real` 计算结果。

## 关键证据

### 1. pipeline remote 返回的是 trusted-zone 新链结果

`POST /admin/pipeline/li_father/run-full`

返回：

- `careGap.eligible_gaps = [HTN_BP_CTRL]`
- `pathway.primaryPathwayCode = PW_HTN`
- `taskGeneration` 为 3 条 `PW_HTN/V01` 任务

这说明 backend 已经真实调用到了 `8091`。

### 2. backend 自己的读接口仍看到旧数据

#### 居民端任务读取

`GET /health/li_father/management-tasks`

返回的不是 remote 生成的 `PW_HTN/V01` 任务，而是本地旧种子：

- `卒中康复随访`
- `generationSource = H2_STOPGAP`
- `stageCode = PW_STROKE_MAINTENANCE`

这说明：

- trusted-zone 生成的新任务并没有写回 backend 的 `profile_tasks`

#### pathway 读取

`GET /admin/pathway/li_father/enrollments`

返回的不是 remote 结果里的 `PW_HTN`，而是本地旧种子：

- `pathwayCode = PW_STROKE`
- `entryReasonJson.source = H2_STOPGAP`

这说明：

- trusted-zone 返回的 `PW_HTN` enrollment 并没有写回 backend 的 `pathway_enrollment`

#### care gap 读取

`GET /admin/caregap/instances`

返回空数组。

但 remote `caregap.evaluate` 明明已经识别出 `HTN_BP_CTRL`。

这说明：

- trusted-zone 的 care gap 结果也没有写回 backend 的 `care_gap_instances`

## 代码层根因

当前 backend admin 入口只是“转发 remote 结果”，没有任何结果应用层：

- [PipelineController.java](/Users/qq.huang/COPY-practice/backend/src/main/java/com/hgi/healtharchive/domain/pipeline/PipelineController.java)
  - 直接 `return ruleEngineClient.runFull(...)`
- [AdminCareGapController.java](/Users/qq.huang/COPY-practice/backend/src/main/java/com/hgi/healtharchive/domain/caregap/AdminCareGapController.java)
  - 直接 `return ruleEngineClient.evaluateCareGap(...)`
- [PathwayController.java](/Users/qq.huang/COPY-practice/backend/src/main/java/com/hgi/healtharchive/domain/pathway/PathwayController.java)
  - 直接 `return ruleEngineClient.assignPathway(...)`
  - 直接 `return ruleEngineClient.generateTasks(...)`

当前 backend 中不存在一个“remote 结果应用器”来负责：

- 将 `careGap` 结果写入 `care_gap_instances`
- 将 `pathway` 结果写入 `pathway_enrollment` / `pathway_enrollment_history`
- 将 `taskGeneration` 结果写入 `profile_tasks`

所以现在的真实状态是：

> `backend(remote)` 只是“计算代理”，还不是“remote 计算 + backend 正式落库”的完整主流程。

## A4 下一步收敛

A4 接下来不该再优先扩 seed，而应优先实现一个 backend 侧结果应用层。

建议的最小形态：

- `RuleEngineResultApplier`
- 或拆分为：
  - `CareGapResultApplier`
  - `PathwayResultApplier`
  - `TaskGenerationResultApplier`

### 责任边界

这个层的职责应当非常明确：

- 输入：trusted-zone remote DTO / result
- 输出：backend 业务主表写入
- 要求：
  - 幂等
  - 可审计
  - 不重复造对象

## A4 当前阶段结论

一句话：

> A4 第一轮已经证明，当前系统缺的不是 remote 规则能力，而是 backend 对 remote 结果的正式回写层；这是进入真实切流前必须补上的 P0 缺口。
