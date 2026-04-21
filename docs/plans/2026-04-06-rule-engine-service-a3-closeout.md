# A3 收口说明

## 结论

A3 可以收口。

当前已经完成三条关键边界的建立：

1. `backend` 与本地规则实现的调用边界  
2. `backend` 与 trusted-zone `rule-engine-service` 的远程调用边界  
3. 规则计算与业务落库责任边界  

其中第 3 条的当前口径保持不变：

- trusted-zone `rule-engine-service` 负责规则计算
- `backend` 仍是正式业务落库与审计责任方
- 当前 `rule-engine-service` 自带 H2 写入仅用于 A3 本地验证，不代表最终生产落库责任迁移

## 当前状态

### 1. trusted-zone real-mode 最小闭环已通

`rule-engine-service@8091` 在 `mode=real` 下已打通：

- `CFE`
- `stratification`
- `careGap`
- `pathway assignment`
- `task generation`

已验证 `li_father` 最小 HTN 场景：

- `HTN_PRESENT`
- `mainLayer=L2`
- `eligible_gaps=[HTN_BP_CTRL]`
- `primaryPathwayCode=PW_HTN`
- `taskGeneration.generated=3`

### 2. run-full 已变为五段真实链

`POST /internal/rule-engine/pipeline/{persona}/run-full`

当前返回真实五段结果：

- `cfe`
- `stratification`
- `careGap`
- `pathway`
- `taskGeneration`

不再存在 A3 中期的 `taskGeneration` 零值占位。

### 3. backend remote 模式已联调通过

已验证临时 backend：

- `backend@8081`
- `profile=h2`
- `hgi.rule-engine.mode=remote`
- `hgi.rule-engine.base-url=http://127.0.0.1:8091`

实测可通过 backend admin 入口返回 trusted-zone 真实结果：

- `POST /admin/pipeline/li_father/run-full`
- `POST /admin/caregap/li_father/evaluate`
- `POST /admin/pathway/li_father/assign`
- `POST /admin/pathway/li_father/generate-tasks`

这说明：

- remote client 配置正确
- 请求头透传链已成立
- backend 不再依赖本地规则实现才能完成最小联调

### 4. 幂等性已做最小验证

已对 `li_father` 连续重复调用验证：

- `careGap` 第二次调用 `created_instances=[]`
- `pathway` 第二次调用 `newlyEnrolled=0`
- `tasks.generate` 第二次调用 `generated=0` 且 `skippedDedup=3`
- `run-full` 第二次调用保持上述幂等行为

## A3 范围内已确认的限制

### 1. trusted-zone seed 仍是最小覆盖

当前 `rule-engine-service` 自带 H2 seed 主要覆盖：

- `li_father`
- 单路径 HTN 场景

尚未覆盖：

- `li_main`
- `li_mother`
- `li_wife`
- `li_child`
- `DM/CHD/COPD`
- `combo`
- `healthy-base`

因此当前结论是：

- 架构链路已通
- 不等于 trusted-zone 本地验证库已具备全场景种子

### 2. 当前 DTO 仍是过渡态

`RemoteRuleEngineClient` 当前仍直接消费共享结果结构和 `Map`。

这对 A3 联调足够，但如果进入更严格的对外交付或内外网隔离阶段，A4 之后应继续收紧为更明确的 remote DTO。

### 3. 生产责任边界还没有进入切流状态

当前 remote 联调只是证明：

- backend 可以调 trusted-zone 真实规则服务

但还没有完成：

- 正式环境切流
- 正式异常治理
- 正式落库一致性验证

这些都属于 A4。

## A3 验收结论

A3 达成。

更准确地说，A3 已完成：

- `RuleEngineClient` 抽象
- `local/remote` 双实现
- trusted-zone `rule-engine-service` skeleton
- real-mode 最小真实闭环
- backend remote 联调

所以 A3 的后续不应继续以“大扩 seed”为主，而应转入 A4。

## A4 入口

A4 的目标不再是“链路能不能通”，而是验证：

1. `backend(remote)` 调 trusted-zone 服务后的落库是否一致  
2. 重复调用时幂等是否稳定  
3. trusted-zone 不可达、超时、5xx 时 backend 的行为是否可控  

一句话：

> A3 已完成“边界建立与最小闭环打通”，A4 应进入“真实 remote 调用下的落库、幂等、异常治理验证”。
