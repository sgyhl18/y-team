# A4 验证清单

## 目标

验证 `backend(remote)` 调 trusted-zone `rule-engine-service` 后：

- 结果是否正确
- 落库是否一致
- 幂等是否稳定
- 异常是否可治理

## 范围

本阶段优先验证三类能力，不先做大规模 seed 扩展：

1. 落库一致性
2. 幂等一致性
3. 异常治理

## 环境基线

- `rule-engine-service@8091`
  - `mode=real`
- `backend@8081`
  - `profile=h2`
  - `hgi.rule-engine.mode=remote`
  - `hgi.rule-engine.base-url=http://127.0.0.1:8091`

建议仍以 `li_father` 为首个验证 persona，再补 2 到 3 个代表性 persona。

## A4-1 落库一致性

### 核心问题

当 backend 通过 remote 调 trusted-zone 服务后，业务主表是否按预期落库。

### 重点表

- `profile_tasks`
- `pathway_enrollment`
- `pathway_enrollment_history`
- `care_gap_instances`
- `hgi_scores`

### 验证项

1. `POST /admin/pipeline/{persona}/run-full`
   - 核 `care_gap_instances`
   - 核 `pathway_enrollment`
   - 核 `profile_tasks`

2. `POST /admin/caregap/{persona}/evaluate`
   - 只新增 care gap 实例

3. `POST /admin/pathway/{persona}/assign`
   - 只新增/更新 pathway enrollment 与 history

4. `POST /admin/pathway/{persona}/generate-tasks`
   - 只新增/更新 `profile_tasks`

### 完成标准

- remote 模式下 backend 落库结果与 local 模式语义一致
- 没有“服务算出了结果但 backend 没落库”现象
- 没有“backend 重复写入不该写的表”现象

## A4-2 幂等一致性

### 核心问题

重复调用同一入口时，系统是否保持稳定，不重复造对象。

### 验证项

1. 重复 `run-full`
   - `care_gap_instances` 不重复新增 active instance
   - `pathway_enrollment` 不重复新增 enrollment
   - `profile_tasks` 不重复新增相同 template 的未完成任务

2. 重复 `generate-tasks`
   - `generated=0`
   - `skippedDedup > 0`

3. 重复 `assign`
   - `newlyEnrolled=0`

### 完成标准

- 幂等行为稳定
- 返回值与数据库状态一致
- remote 模式与 local 模式行为不漂移

## A4-3 异常治理

### 核心问题

trusted-zone 服务异常时，backend 是否返回可理解、可治理的结果，而不是挂死或脏写。

### 优先验证的异常

1. trusted-zone 不可达
   - `8091` 服务关闭

2. trusted-zone 超时
   - 人工制造慢响应或极短 timeout

3. trusted-zone 5xx
   - 服务内部抛错

4. 认证失败
   - 错误 `X-Internal-Api-Key`

### 验证项

- backend 返回码是否合理
- 错误信息是否能区分：
  - 不可达
  - 超时
  - 远端 5xx
  - 认证失败
- 异常时 backend 不应出现半落库

### 完成标准

- 异常可识别
- 错误可归因
- 无脏写

## A4-4 最小扩场景

不做大扩 seed，只补最小代表场景：

1. 健康人群 1 个
2. 慢病单路径 1 个
3. 多路径或 combo 1 个

目标不是扩量，而是验证：

> remote 真实链不是只对 `li_father` 成立

## A4 输出物

A4 完成后应至少产出：

1. 一份验证结果文档
2. 一份异常行为表
3. 一份切流建议

## A4 完成判断

当以下条件满足时，A4 可以视为完成：

1. backend remote 落库一致性已验证
2. 幂等一致性已验证
3. 异常治理已验证
4. 至少 2 到 3 个代表场景跑通

一句话：

> A4 的重点不是继续证明“规则能算”，而是证明“remote 真实链在 backend 主流程里可稳定运行、可稳定落库、可稳定失败”。
