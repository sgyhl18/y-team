# Backend Remote-Only 交付约束

医保局交付版 backend 必须锁定为 `remote-only`。

## 强制要求

- `hgi.rule-engine.mode` 只能是 `remote`
- 规则引擎调用目标只能是医保局可信专区内的 `rule-engine-service`
- 不允许把 `backend-local-bridge`、`rule-engine`、`rule-engine-service` 源码放进交付包
- 不允许通过修改交付包配置把 backend 切回 `local`

## 交付包中对应文件

- `backend/src/main/resources/application.yml`
  已由脚本替换成医保局交付专用模板
- `delivery/application-medical-bureau.yml.template`
  保留同一份模板，便于对照与二次落地

## 部署前必填参数

- `hgi.rule-engine.base-url`
- `hgi.rule-engine.api-key`
- 如可信专区有统一网关，还应同步确认超时、证书、代理和白名单策略
