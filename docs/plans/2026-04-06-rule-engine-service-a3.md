# Phase A3: RuleEngineClient + Remote Adapter + Trusted-Zone Service Skeleton

## 目标

A3 的目标不是一次性完成规则引擎外部化，而是把 V1 方案拆成可执行、可回退、可验收的实施步骤。

本阶段必须达成的结果：

1. backend 不再直接依赖具体规则引擎实现类
2. backend 内出现统一的 `RuleEngineClient`
3. backend 同时支持 `local` / `remote` 两种规则调用模式
4. `remote` 模式的契约、鉴权、幂等字段和异常语义被明确
5. 形成一个最小可运行的 `rule-engine-service` skeleton 设计

本阶段不要求：

- 立即删除本地 `rule-engine` 模块依赖
- 立即完成可信专区正式部署
- 立即把所有 admin 配置接口迁移到远程服务

---

## A3 总体路径

### Step 1：抽象 backend 侧规则能力客户端

新增统一接口：

- `RuleEngineClient`

在 backend 中替代以下直接依赖：

- `PipelineService`
- `CfeFeatureService`
- `StratificationService`
- `GapEvaluationService`
- `PathwayAssignmentService`
- `PathwayTaskGenerator`

### Step 2：保留本地实现

新增：

- `LocalRuleEngineClient`

它只是把当前本地调用收口到一个地方，不改变行为。

### Step 3：定义远程契约

新增：

- `RemoteRuleEngineClient`
- 远程请求/响应 DTO
- 统一 headers 规则
- 统一超时/重试/异常映射策略

### Step 4：定义 trusted-zone 服务骨架

输出 `rule-engine-service` 的骨架结构和 V1 控制器设计，不急着全部实现。

### Step 5：切换入口

把 backend 现有 controller / facade 改为依赖 `RuleEngineClient`，为后续切到 `remote` 做准备。

---

## Step 1：RuleEngineClient 抽象

### 目标

让 backend 依赖“规则能力接口”，而不是依赖本地 engine service。

### 建议目录

`backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/`

### 建议文件

1. `RuleEngineClient.java`
2. `RuleEngineModeProperties.java`
3. `RuleEngineClientConfig.java`

### `RuleEngineClient` 方法建议

```java
public interface RuleEngineClient {
    RuleEnginePipelineResponse runFull(String personaKey, RuleEngineRequestContext ctx);
    CfeIdentityResponse evaluateIdentity(String personaKey, RuleEngineRequestContext ctx);
    CfeClinicalResponse evaluateClinical(String personaKey, RuleEngineRequestContext ctx);
    StratificationResponse stratify(String personaKey, RuleEngineRequestContext ctx);
    CareGapEvaluateResponse evaluateCareGap(String personaKey, RuleEngineRequestContext ctx);
    PathwayAssignResponse assignPathway(String personaKey, RuleEngineRequestContext ctx);
    TaskGenerateResponse generateTasks(String personaKey, RuleEngineRequestContext ctx);
}
```

### `RuleEngineRequestContext` 必须字段

- `requestId`
- `traceId`
- `ruleVersion`
- `operator`
- `timeoutMs`

### 原因

- `requestId`
  用于幂等和重试识别
- `traceId`
  用于跨服务链路追踪
- `ruleVersion`
  用于版本治理与回放
- `operator`
  用于审计
- `timeoutMs`
  用于远程调用治理

### 本步验收

- backend 新增 `RuleEngineClient` 接口
- 不改现有业务行为
- 编译通过

---

## Step 2：LocalRuleEngineClient

### 目标

先做本地代理实现，把“直接调用具体 service”的逻辑收口。

### 建议文件

`LocalRuleEngineClient.java`

### 依赖方式

`LocalRuleEngineClient` 可以继续注入当前本地服务：

- `PipelineService`
- `CfeFeatureService`
- `StratificationService`
- `GapEvaluationService`
- `PathwayAssignmentService`
- `PathwayTaskGenerator`

但这些依赖只允许存在于这一个类中。

### 关键要求

1. 只做映射，不做额外业务判断
2. 对外统一返回远程兼容的 response DTO
3. 不在 controller 层保留“双写式临时逻辑”

### 本步验收

- backend 仍跑 `local`
- 原 harness 全绿
- 规则调用集中在 `LocalRuleEngineClient`

---

## Step 3：切换入口到 RuleEngineClient

### 目标

把现有 backend 入口统一切到 `RuleEngineClient`，而不是直接绑本地实现。

### 优先改造入口

1. `PipelineController`
2. `CfeController`
3. `HgiController` 中的 `stratify`
4. `AdminCareGapController` 的单人 `evaluate`
5. `PathwayController` 的 `assign` / `generateTasks`

### 原则

- controller 不再知道本地或远程
- controller 只负责组装 `RuleEngineRequestContext`
- request context 中的 `operator` 可先从当前登录用户/系统固定值构造

### 本步验收

- 以上入口全部走 `RuleEngineClient`
- `local` 模式下功能不变
- 编译通过，harness 全绿

---

## Step 4：RemoteRuleEngineClient

### 目标

在 backend 内完成远程调用实现，但初期不必连真实规则服务，可先对接 mock。

### 建议文件

1. `RemoteRuleEngineClient.java`
2. `RuleEngineHttpProperties.java`
3. `RuleEngineRemoteException.java`
4. `RuleEngineResponseMapper.java`

### HTTP 约定

建议先用 Spring 自带客户端，保持简单：

- `RestClient` 或 `WebClient`

不建议 A3 一开始就引入复杂 RPC。

### 远程请求头约定

每次请求都带：

- `X-Request-Id`
- `X-Trace-Id`
- `X-Rule-Version`
- `X-Operator`
- `X-Internal-Api-Key`

### 异常映射建议

1. `4xx`
   - 视为契约错误或调用错误
   - backend 不重试

2. `5xx`
   - 视为规则服务内部错误
   - backend 可按配置做有限重试

3. 超时
   - backend 记录 `requestId/traceId`
   - 由调用方决定是否降级或提示稍后重试

### 幂等原则

`runFull`、`assign`、`generateTasks` 都必须按如下原则处理：

- backend 生成幂等键
- 相同 `requestId + personaKey + operation + ruleVersion` 的重复请求，不应产生重复副作用
- A3 阶段至少先把幂等键放入远程请求头与日志
- 真正的幂等落库由 backend 负责

### 本步验收

- backend 支持 `remote` 配置
- backend 能对接 mock 规则服务跑通 smoke test

---

## Step 5：配置开关

### 目标

让 `local` / `remote` 两种模式可控切换。

### 建议配置

在 backend 配置中新增：

```yaml
hgi:
  rule-engine:
    mode: local
    base-url: http://127.0.0.1:8090
    api-key: change-me
    connect-timeout-ms: 2000
    read-timeout-ms: 10000
```

### 规则

- `local`
  调用本地 `LocalRuleEngineClient`
- `remote`
  调用 `RemoteRuleEngineClient`

### 本步验收

- 同一套 controller 无需改动即可切模式
- 配置切换清晰

---

## Step 6：trusted-zone rule-engine-service skeleton

### 目标

定义一个最小可运行的规则服务骨架，为后续真正独立部署做准备。

### 建议服务结构

1. `controller`
   - V1 七个内部接口

2. `application`
   - `RuleEngineFacade`

3. `mapper`
   - 内部结果到外发 DTO 的映射

4. `engine`
   - 复用现有 `rule-engine`

5. `adapter`
   - 数据读取 adapter

6. `config`
   - 内部鉴权、超时、日志、trace

### 初版 controller 建议

- `RuleEnginePipelineController`
- `RuleEngineCfeController`
- `RuleEngineStratificationController`
- `RuleEngineCareGapController`
- `RuleEnginePathwayController`
- `RuleEngineTaskController`

### 数据访问原则

trusted-zone 服务在 A3 设计上必须遵守：

1. 直接读取局内数据
2. 优先只读权限
3. 不写业务主表

### A3 交付物

A3 不一定要把服务完全实现，但至少要输出：

- 服务目录结构
- 控制器命名
- DTO 列表
- 配置项列表
- 调用链说明

---

## Step 7：backend 落库边界

### 目标

把“规则服务只算，backend 落库”写成实现约束，而不是只停留在文档上。

### A3 要明确的落库表

- `profile_tasks`
- `pathway_enrollment`
- `care_gap_instance`
- `hgi_score`

### 设计原则

1. 规则服务返回结果 DTO
2. backend 根据 DTO 执行持久化
3. backend 负责事务边界
4. backend 负责幂等去重
5. backend 负责审计字段

### 推荐附加字段

backend 写库时建议补：

- `request_id`
- `trace_id`
- `rule_version`
- `operator`
- `generated_at`

如果暂时不改主表结构，至少要保证日志与审计表中可追踪。

---

## Step 8：验证方案

### A3 最低验收基线

1. `local` 模式
   - 原有 harness 全绿

2. `remote` 模式
   - mock 规则服务 smoke test 通过

3. controller 层
   - 不再直接依赖具体引擎实现类

4. 文档层
   - trusted-zone 架构说明完整
   - DTO / headers / 配置 / 幂等口径完整

### 现有回归基线

- `pipeline` 30/30
- `bf05` 180/180
- `bf06` 359/359
- `P0` 3/3

### A3 完成判断

当以下条件满足时，A3 可以视为完成：

1. backend 已切到 `RuleEngineClient`
2. `LocalRuleEngineClient` 可正常工作
3. `RemoteRuleEngineClient` 可对接 mock / stub
4. trusted-zone 服务 skeleton 已定义
5. `local` 回归全绿

---

## 风险点

### 风险 1：controller 改造时出现双入口

避免方式：

- 只保留 `RuleEngineClient` 一条调用路径
- 不做 controller 内 `if local else remote` 手工分叉

### 风险 2：DTO 直接复用内部模型

避免方式：

- A3 必须单独定义 remote response DTO
- 禁止把 entity / repository model 直接序列化外发

### 风险 3：run-full 重复调用导致重复副作用

避免方式：

- backend 负责幂等键生成
- backend 负责落库去重
- 远程请求中带全量追踪字段

### 风险 4：把数据读写都塞进规则服务

避免方式：

- trusted-zone 服务只读数据
- backend 负责写库

---

## 建议执行顺序

### A3-1

- 新增 `RuleEngineClient`
- 新增 request/response DTO
- 新增 `LocalRuleEngineClient`

### A3-2

- 改 `PipelineController / CfeController / HgiController / AdminCareGapController / PathwayController`
- 全部切到 `RuleEngineClient`

### A3-3

- 新增 `RemoteRuleEngineClient`
- 新增配置开关
- 对接 mock 服务

### A3-4

- 输出 `rule-engine-service` skeleton 文档/结构
- 明确 trusted-zone 部署与数据路径

### A3-5

- 跑全量回归
- 准备 A4：真实 trusted-zone service implementation

---

## A3 结论

A3 的本质不是“把规则引擎拆出来”这么简单，而是建立三条真正可落地的边界：

1. backend 与规则实现的调用边界
2. backend 与 trusted-zone 规则服务的远程边界
3. 规则计算与业务落库的职责边界

如果 A3 做对，后续 A4 才能平稳进入真实服务部署，而不会在数据路径、写库责任和接口契约上反复返工。
