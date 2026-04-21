# 规则引擎服务化 V1 方案

## 目标

本方案的目标不是继续做“模块内解耦”，而是把当前仓库内的 `rule-engine` 从“同仓库源码依赖”提升为“独立私有服务”。

目标边界：

- 医保局交付物中不包含 `rule-engine` 源码
- 医保局交付物中不包含 `shared-domain` 全量源码
- 四端与 backend 可以独立交付
- 规则引擎以服务形式部署在医保局可信专区，仅通过 API 暴露能力
- 迁移过程尽量平滑，先保留本地直连，再切远程调用

非目标：

- 本阶段不改规则算法
- 本阶段不重写现有 DTO 语义
- 本阶段不直接做全量微服务拆分
- 本阶段不处理所有 admin 配置类读写接口

---

## 当前状态

截至 A2.4：

- `rule-engine/` 已独立为 Maven 模块
- `shared-domain/` 已独立为 Maven 模块
- `rule-engine` 业务层已实现 `0 Repository` 直连
- `backend` 仍以本地模块方式直接调用规则引擎
- 现有调试/业务入口已经覆盖：
  - `CFE evaluate`
  - `CFE clinical evaluate`
  - `Stratify`
  - `CareGap evaluate`
  - `Pathway assign`
  - `Task generate`
  - `Pipeline run-full`

这意味着：

- 代码内边界已经基本成型
- 但部署边界还没有建立
- 现在仍不能把整个仓库直接交付外部

---

## 推荐路线

推荐路线：**规则引擎私有服务化**，不推荐对外交付私有 jar。

原因：

- `jar` 虽不直接暴露源码，但仍暴露类结构、包结构、接口形态和依赖关系
- `jar` 会把医保局部署与我方发布节奏强绑定
- `jar` 的二次传播和逆向风险更高
- 私有服务更容易做鉴权、审计、灰度和版本切换

最终形态建议：

1. 医保局环境
   - 四端前端
   - backend 接入层
   - 对外部署说明与 API 文档

2. 医保局可信专区
   - `rule-engine-service`
   - 直接读取局内数据
   - 执行规则计算
   - 由我方控制规则版本和发布流程

3. 调用方式
   - backend 通过 HTTP/JSON 调用 `rule-engine-service`

---

## 目标架构

### 逻辑结构

1. `frontend/admin/doctor/caregiver/patient`
   只调用 backend，不直接接触规则引擎

2. `backend`
   负责认证、聚合、页面后端、对外 API、非规则业务壳层，以及业务主表落库

3. `rule-engine-service`
   负责 CFE、分层、CareGap、Pathway、Task、Pipeline 编排与计算，不直接写业务主表

4. `shared-domain`
   不再作为对外交付源码，而是只保留在内部服务端实现里

### 调用链

`四端 -> backend（医保局） -> rule-engine-service（医保局可信专区） -> 局内数据库`

而不是：

`四端 -> backend -> 本地源码 rule-engine`

### 数据路径原则

V1 必须遵守“数据不出域”原则：

- backend 不把整包规则输入数据搬运到我方环境
- rule-engine-service 在医保局可信专区内直接读取局内数据
- 规则服务输出结果 DTO 给 backend
- backend 负责审计、写库和对外接口返回

这意味着本方案明确不采用以下模式：

- `backend（医保局） -> 我方远程规则服务 -> 传输敏感医疗数据`

该模式会导致：

- 数据出域风险
- 契约过宽
- backend 被迫承担半个规则引擎的预处理职责
- 合规与审计复杂度显著增加

---

## V1 服务边界

V1 只服务化“判定与生成”能力，不服务化后台配置类管理页面。

### V1 必须外露的能力

1. `POST /internal/rule-engine/pipeline/{personaKey}/run-full`
   - 用途：一键跑全链路
   - 对应当前：`PipelineService.runFull`

2. `POST /internal/rule-engine/cfe/{personaKey}/evaluate-identity`
   - 用途：触发疾病识别
   - 对应当前：`CfeFeatureService.evaluateDiseaseIdentity`

3. `POST /internal/rule-engine/cfe/{personaKey}/evaluate-clinical`
   - 用途：触发临床状态识别
   - 对应当前：`CfeFeatureService.evaluateClinicalState`

4. `POST /internal/rule-engine/stratification/{personaKey}/evaluate`
   - 用途：触发分层
   - 对应当前：`StratificationService.stratify`

5. `POST /internal/rule-engine/caregap/{personaKey}/evaluate`
   - 用途：触发单人 gap 评估
   - 对应当前：`GapEvaluationService.evaluateForPersona`

6. `POST /internal/rule-engine/pathway/{personaKey}/assign`
   - 用途：触发路径分配
   - 对应当前：`PathwayAssignmentService.assignPathways`

7. `POST /internal/rule-engine/tasks/{personaKey}/generate`
   - 用途：触发任务生成
   - 对应当前：`PathwayTaskGenerator.generateTasks`

### V1 明确职责

#### rule-engine-service 负责

- 读取局内数据
- 执行规则
- 返回结果 DTO

#### backend 负责

- 接口接入
- 调用规则服务
- 幂等控制
- 审计留痕
- 业务主表落库

#### V1 不允许

- 规则服务直接写 `profile_tasks`
- 规则服务直接写 `pathway_enrollment`
- 规则服务直接写 `care_gap_instance`
- 规则服务直接写 `hgi_score`

这些表统一由 backend 写入。

### V1 暂不服务化的能力

- `CareGap defs/profiles/field-mappings` 这类后台配置管理
- 各类 admin 只读报表聚合
- 与规则无关的居民档案、积分、服务记录、页面装饰数据

原因：

- 这些接口是“后台运营配置/报表”性质
- 优先级低于先把核心规则执行链路隔离出去

---

## DTO 边界原则

这是服务化能否安全落地的关键。

### 原则 1：不直接暴露内部实体

禁止把以下类型直接作为跨服务 DTO：

- JPA Entity
- Repository 查询对象
- 带完整字段语义的内部 domain model

包括但不限于：

- `ProfileTask`
- `PathwayEnrollment`
- `CareGapInstance`
- `HealthProfile`
- `HgiScore`

原因：

- 会泄露内部字段语义
- 会把数据库结构绑定进服务契约
- 后续难以演进

### 原则 2：V1 可接受“现有结果 DTO 映射后外发”

V1 可以在服务边界外发“结果型 DTO”，但必须是映射后的 response model。

建议 V1 定义以下响应对象：

1. `RuleEnginePipelineResponse`
   - `personaKey`
   - `diseaseIdentity`
   - `clinicalState`
   - `stratification`
   - `careGapSummary`
   - `pathwaySummary`
   - `taskSummary`

2. `CfeIdentityResponse`
   - `personaKey`
   - `features`

3. `CfeClinicalResponse`
   - `personaKey`
   - `clinicalFeatures`

4. `StratificationResponse`
   - `personaKey`
   - `mainLayer`
   - `confidence`
   - `diseaseProgramTags`
   - `specialSupportFlags`
   - `supportingFlags`

5. `CareGapEvaluateResponse`
   - `personaKey`
   - `eligibleGaps`
   - `pipelineCfeDiseases`
   - `fallbackCount`

6. `PathwayAssignResponse`
   - `personaKey`
   - `primaryPathwayCode`
   - `enrollments`
   - `created`
   - `activated`

7. `TaskGenerateResponse`
   - `personaKey`
   - `generated`
   - `visibleCount`
   - `mergedCount`
   - `suppressedCount`
   - `tasks`

### 原则 3：shared-domain 不作为外发契约

即使某些 record/DTO 目前定义在 `shared-domain`，V1 也不应默认直接对外交付该模块源码。

正确做法是：

- 在 `rule-engine-service` 内部继续使用 `shared-domain`
- 在服务边界上定义一层“外发 DTO”

---

## backend 侧改造方案

### V1 的 backend 角色

backend 不再直接依赖规则实现细节，而是只依赖一个“规则能力客户端”。

建议新增一个接口：

`backend/src/main/java/.../ruleengine/RuleEngineClient.java`

建议方法：

- `runFull(String personaKey)`
- `evaluateIdentity(String personaKey)`
- `evaluateClinical(String personaKey)`
- `stratify(String personaKey)`
- `evaluateCareGap(String personaKey)`
- `assignPathway(String personaKey)`
- `generateTasks(String personaKey)`

建议所有请求都带统一控制字段：

- `requestId`
- `traceId`
- `ruleVersion`
- `operator`
- `timeoutMs`

原因：

- 便于审计
- 便于链路追踪
- 便于规则版本回放
- 便于超时治理

### 双实现策略

为了降低切换风险，建议保留双实现：

1. `LocalRuleEngineClient`
   - 当前实现
   - 直接调用本地 `PipelineService/CfeFeatureService/...`

2. `RemoteRuleEngineClient`
   - 新实现
   - 通过 HTTP 调用医保局可信专区内的 `rule-engine-service`

### 切换方式

建议加配置开关：

`hgi.rule-engine.mode=local|remote`

以及：

- `hgi.rule-engine.base-url`
- `hgi.rule-engine.api-key` 或内部 token
- `hgi.rule-engine.connect-timeout`
- `hgi.rule-engine.read-timeout`

这样迁移顺序可以是：

1. 先保留 `local`
2. 开发 `remote`
3. 测试环境切 `remote`
4. 稳定后再去掉本地源码依赖

---

## rule-engine-service 侧改造方案

### 新服务形态

建议新建一个独立仓库或独立部署单元：

- 仓库名建议：`hgi-rule-engine-service`

V1 可以先简单一些：

- Spring Boot
- 暴露内部 REST API
- 继续复用现有 `rule-engine + shared-domain + 必要 persistence adapter`
- 部署位置为医保局可信专区
- 对局内数据库使用只读访问或受控数据访问账号

### 服务内部结构建议

1. `api`
   - 外发 request/response DTO

2. `application`
   - orchestration / use-case facade

3. `engine`
   - 复用现有 `rule-engine` 业务逻辑

4. `adapter`
   - JPA / DB / outbound adapters

### 数据访问原则

V1 推荐数据访问方式：

1. `rule-engine-service` 直接连接医保局局内数据库或只读副本
2. 优先使用只读账号读取规则输入数据
3. 计算结果不由规则服务直接持久化到业务主表

这样可以保证：

- 数据原位计算
- 数据不出域
- 写权限集中在 backend
- 审计链清晰

### 为什么不直接把现有 backend 改名

不建议直接把当前 backend 强行改造成 rule-engine-service，因为当前 backend 混有：

- 认证
- 四端页面后端
- admin 业务壳层
- 非规则聚合逻辑

更稳的方式是：

- 复制最小规则执行链到独立服务
- backend 退化成消费方

---

## V1 API 草案

### 1. run-full

`POST /internal/rule-engine/pipeline/{personaKey}/run-full`

请求头建议：

- `X-Request-Id`
- `X-Trace-Id`
- `X-Rule-Version`
- `X-Operator`

响应：

```json
{
  "personaKey": "li_main",
  "diseaseIdentity": {"HTN_PRESENT": false, "DM_PRESENT": false},
  "clinicalState": {"HTN_CONTROLLED": false},
  "stratification": {
    "mainLayer": "L0",
    "confidence": "HIGH",
    "diseaseProgramTags": [],
    "specialSupportFlags": [],
    "supportingFlags": []
  },
  "careGap": {
    "eligibleGaps": [],
    "pipelineCfeDiseases": []
  },
  "pathway": {
    "primaryPathwayCode": null,
    "enrollments": []
  },
  "taskGeneration": {
    "generated": 1,
    "visibleCount": 1,
    "mergedCount": 0,
    "suppressedCount": 0
  }
}
```

幂等要求：

- 相同 `requestId + personaKey + ruleVersion + operation` 在窗口期内应视为同一次请求
- backend 负责幂等键生成与重试控制
- rule-engine-service 至少要能识别并返回同一逻辑结果，避免重复生成任务的副作用扩散到写库层

### 2. assign

`POST /internal/rule-engine/pathway/{personaKey}/assign`

### 3. generate

`POST /internal/rule-engine/tasks/{personaKey}/generate`

### 4. 鉴权

V1 建议先使用：

- 内网访问控制
- 固定 `X-Internal-Api-Key`

后续再升级成：

- mTLS
- 内部 JWT
- service mesh 身份鉴别

---

## 数据与安全边界

### 数据路径结论

最终推荐的数据路径是：

`四端 -> backend（医保局） -> rule-engine-service（可信专区） -> 局内数据库 -> backend 落库`

而不是：

`四端 -> backend -> 我方远程规则服务`

### 外部单位可见

- 四端代码
- backend 接入层
- API 文档
- 部署说明

### 外部单位不可见

- 规则源码
- 规则模板
- shared-domain 全量设计
- 测试 harness
- 研究文档
- 内部调试链路

### 高风险泄露点

以下内容即使不是 `rule-engine/` 目录，也应视为敏感：

1. `shared-domain`
   - 实体结构和字段语义

2. `frontend/rules`
   - 直接暴露规则语义

3. `docs/*rule*`
   - 直接暴露制度与算法映射

4. `Backlog/*harness*`
   - 直接暴露验证逻辑和预期

---

## 落库责任

这是 V1 能否真正落地的关键。

### backend 负责落库

backend 负责将规则服务返回结果写入业务主表，包括但不限于：

- `profile_tasks`
- `pathway_enrollment`
- `care_gap_instance`
- `hgi_score`

### rule-engine-service 不负责落库

rule-engine-service 只做：

- 读取数据
- 规则计算
- 返回 DTO

不直接写业务主表。

### 为什么必须这样

1. 审计更清晰
   - 谁触发、谁落库、谁写入，可追溯

2. 权限更收敛
   - 规则服务无需拿业务主表写权限

3. 系统主控权更清晰
   - backend 是系统主控层
   - 规则服务是计算能力层

4. 后续切换更稳
   - 规则版本变化不直接影响数据库写逻辑审计边界

---

## 迁移步骤

### Phase 1：接口抽象

1. 在 backend 引入 `RuleEngineClient`
2. 保持 `LocalRuleEngineClient` 可用
3. 让现有 controller 改为依赖 `RuleEngineClient` 而不是直接依赖具体 engine service

验收：

- 功能不变
- harness 全绿

### Phase 2：远程客户端

1. 新增 `RemoteRuleEngineClient`
2. 定义 `remote` 模式配置
3. 在本地用 mock server 或空壳服务打通 HTTP 契约
4. 明确请求头中的 `requestId/traceId/ruleVersion/operator`

验收：

- backend 在 `remote` 模式可跑通 smoke test

### Phase 3：独立服务

1. 新建 `rule-engine-service`
2. 搬运最小必要模块
3. 暴露 7 个 V1 内部接口
4. 接通局内数据源，只读读取规则输入数据

验收：

- backend `remote` 调真实服务跑通 `run-full`

### Phase 4：切流

1. 测试环境切到 `remote`
2. 回归 harness
3. 验证 backend 落库链路
4. 稳定后移除 backend 对本地 `rule-engine` 的强依赖

验收：

- `pipeline/bf05/bf06/P0` 全绿
- backend 仓库不再需要 `rule-engine` 源码参与对外交付

---

## 交付策略建议

### 对医保局交付

建议只交：

- 四端前端
- backend 接入层或部署包
- API 契约文档
- 环境配置说明

### 对规则引擎

建议部署在医保局可信专区，由我方控制版本：

- 可信专区服务地址
- 我方主导版本发布
- 我方维护规则版本与审计策略

### 不建议

1. 不建议直接交整个研发仓库
2. 不建议外发 `rule-engine` 私有 jar
3. 不建议外发 `shared-domain` 全量源码
4. 不建议将敏感规则输入数据传输到我方远程环境

---

## V1 结论

当前最合理的下一步不是继续做仓库内模块细抠，而是：

1. 先在 backend 抽出 `RuleEngineClient`
2. 再实现 `RemoteRuleEngineClient`
3. 再把规则引擎拉成部署在医保局可信专区的独立私有服务
4. 明确 backend 落库责任与幂等审计边界

这样能同时满足：

- 对外交付不泄露规则源码
- 数据不出域
- 现有功能迁移风险可控
- 后续规则演进仍由我方掌控

如果这个方向确认，下一步实施文档应当是：

`Phase A3: RuleEngineClient + Remote Adapter + Service Skeleton`
