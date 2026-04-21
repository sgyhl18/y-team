# Backend 可运行交付说明

本目录说明医保局交付版 backend 的推荐部署方式。

## 目录结构

- `backend/lib/health-archive.jar`
  Spring Boot 可运行包
- `backend/config/application.yml`
  医保局交付专用 `remote-only` 配置模板
- `backend/bin/start-backend.sh`
  启动脚本

前端静态产物另见：

- `frontend/index.html`
- `frontend/admin.html`
- `frontend/doctor.html`
- `frontend/caregiver.html`
- `frontend/bin/start-frontend.sh`

## 部署前必须完成

1. 填写可信专区规则服务参数

- `HGI_RULE_ENGINE_BASE_URL`
- `HGI_RULE_ENGINE_API_KEY`
- 如有需要：
  - `HGI_RULE_ENGINE_CONNECT_TIMEOUT_MS`
  - `HGI_RULE_ENGINE_READ_TIMEOUT_MS`

2. 准备 backend 自身运行依赖

- MySQL
- Redis
- JWT secret

3. 修改 `backend/config/application.yml`

建议优先通过环境变量覆盖占位值，而不是手改 jar 内配置。

## 启动方式

```bash
cd backend
chmod +x bin/start-backend.sh
export HGI_RULE_ENGINE_BASE_URL=http://trusted-zone-rule-engine:8090
export HGI_RULE_ENGINE_API_KEY=replace-me
./bin/start-backend.sh
```

## 验收建议

至少验证以下 5 项：

1. 前端静态页面可访问
2. 管理员登录
3. `POST /api/v1/admin/pipeline/{persona}/run-full`
4. `GET /api/v1/health/{persona}/management-tasks`
5. `GET /api/v1/admin/pathway/{persona}/enrollments`

## 安全边界

- 此运行包不包含 `rule-engine` 源码
- 此运行包不包含 `rule-engine-service` 源码
- 此运行包不包含 `backend-local-bridge`
- backend 只能通过 HTTP 调用医保局可信专区内的规则服务
