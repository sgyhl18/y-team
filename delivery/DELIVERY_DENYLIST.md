# 医保局交付禁止清单

以下内容禁止外发。

## 规则引擎与共享领域

- `rule-engine/**`
  原因：包含规则实现、编排逻辑、端口设计、算法代码
- `rule-engine-service/**`
  原因：包含可信专区规则服务实现，不属于医保局应用交付包
- `shared-domain/**`
  原因：包含实体关系、字段语义、内部数据结构，不适合整体外发
- `backend-local-bridge/**`
  原因：属于内部 local/dev bridge，实现了本地规则引擎桥接，不允许进入医保局 remote-only 交付包
- `admin-frontend/**`
  原因：与 `frontend/admin.html` 构成交付入口重复，易造成管理端部署混淆，不再对外交付

## 内部测试与过程文件

- `Backlog/**`
  原因：包含 harness、handoff、截图、调试脚本、测试报告
- `tests/**`
  原因：包含内部测试逻辑和验证边界
- `Backlog/test-docs/HANDOFF.md`
  原因：包含内部协作过程与演进记录

## 规则资料与内部知识资产

- `docs/**`
  原因：包含规则文档、研究资料、培训资料、路线图、汇报材料
- `frontend/rules/**`
  原因：直接暴露规则语义和产品判定逻辑
- `frontend/docs/**`
  原因：包含算法说明和内部设计资料

## backend 内部适配与实现细节

- `backend/src/main/java/**`
  原因：当前 backend 仍包含 adapter、配置和内部实现细节，不应整体外发
- `backend/src/test/**`
  原因：测试逻辑不属于对外交付范围
- `backend/src/main/resources/application-dev.yml`
  原因：开发配置不属于医保局交付版
- `backend/src/main/resources/application-h2.yml`
  原因：H2 本地开发配置不属于医保局交付版

## 产物与环境垃圾

- `**/node_modules/**`
- `**/target/**`
- `**/.DS_Store`
- `**/*.log`
- `deliverable/**`
  原因：交付包由脚本生成，不应反向把旧产物再次打入仓库包

## 内部工具与个人环境

- `.claude/**`
- `.superpowers/**`
- `.worktrees/**`
- `.vscode/**`
- `.git/**`

## 特别提醒

以下内容即使看起来“不是规则引擎”，也默认禁止整体外发：

- `shared-domain`
- `rule-engine-service`
- `backend-local-bridge`
- `backend/src/main/java`
- 任意 adapter 实现
- 任意 harness 脚本
- 任意 rulebook、研究文档、培训文档
