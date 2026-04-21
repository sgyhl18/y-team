# 医保局交付版骨架

本目录用于定义“对外交付版”的固定边界，目标是：

- 不直接外发整个研发仓库
- 不外发 `rule-engine` 源码
- 不外发测试 harness、handoff、内部规则文档、研究资料、内部脚本
- 通过可重复脚本生成一个稳定的 `deliverable/medical-bureau/` 目录

## 交付原则

1. 研发仓库不是交付包
2. 默认拒绝，显式允许
3. `shared-domain` 不默认外发
4. 医保局交付版 backend 必须锁定为 `remote-only`
5. `rule-engine` 只能以医保局可信专区私有服务形式接入
6. 任何新目录想进入交付包，都必须先进入 allowlist

## 目录说明

- `DELIVERY_ALLOWLIST.md`
  交付包允许包含的目录、文件和说明
- `DELIVERY_DENYLIST.md`
  禁止外发的目录、文件和原因
- `scripts/build-deliverable.sh`
  生成 `deliverable/medical-bureau/` 的脚本

## 当前策略

当前脚本默认只复制：

- 四端前端静态产物
- `backend` 的 remote-only 可运行 jar、启动脚本和配置模板
- 一份交付说明和后续人工补件说明

当前脚本默认不复制：

- `rule-engine/`
- `rule-engine-service/`
- `shared-domain/`
- `backend-local-bridge/`
- `Backlog/`
- `docs/`
- `frontend/rules/`
- `frontend/docs/`
- `tests/`
- 各类 `target/`、`node_modules/`

## 重要提醒

生成的交付版是“安全边界骨架”，不是最终生产发布物。

当前项目已经确定采用第 2 种方式：

1. 私有服务方式
   backend 通过 HTTP 调用医保局可信专区内的 `rule-engine-service`

因此，医保局交付包里不应再出现：

- 本地 local bridge
- 规则引擎源码
- 可信专区规则服务源码

在这一边界下，仍不应把当前研发仓库整体交付给外部单位。
