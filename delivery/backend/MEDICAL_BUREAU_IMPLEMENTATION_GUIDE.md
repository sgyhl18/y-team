# 医保局实施说明

本文档面向医保局实施、运维与联调人员，说明如何使用本交付包部署四端与 backend，并对接医保局可信专区规则服务。

## 1. 交付包边界

本交付包包含：

- 四端前端静态产物
- backend 可运行 jar
- backend `remote-only` 配置模板
- backend 启动脚本

本交付包不包含：

- `rule-engine` 源码
- `rule-engine-service` 源码
- `backend-local-bridge`
- backend Java 源码
- 内部测试脚本、handoff、研究资料、规则文档

## 2. 系统部署边界

部署关系如下：

1. 医保局应用区部署：
   - 四端前端静态资源
   - backend
2. 医保局可信专区部署：
   - `rule-engine-service`
3. backend 只能通过 HTTP 调用可信专区规则服务

backend 不允许切换到 `local` 模式。

## 3. backend 部署目录

交付包中的 backend 目录结构：

- `backend/lib/health-archive.jar`
- `backend/config/application.yml`
- `backend/bin/start-backend.sh`
- `backend/DEPLOYMENT.md`

交付包中的前端目录结构：

- `frontend/index.html`
- `frontend/admin.html`
- `frontend/doctor.html`
- `frontend/caregiver.html`
- `frontend/assets/**`
- `frontend/bin/start-frontend.sh`
- `frontend/DEPLOYMENT.md`

## 4. 部署前准备

请在部署前准备以下条件：

1. 数据库与缓存
   - MySQL
   - Redis
2. 前端静态托管能力
   - Nginx / Apache / Python `http.server` 任一即可
3. backend 运行参数
   - JWT secret
   - MySQL URL / 用户 / 密码
   - Redis host / port
4. 可信专区规则服务参数
   - `HGI_RULE_ENGINE_BASE_URL`
   - `HGI_RULE_ENGINE_API_KEY`

## 5. 配置方式

推荐通过环境变量覆盖 backend 配置，而不是直接修改 jar 内部内容。

关键参数：

- `SPRING_PROFILES_ACTIVE`
- `JWT_SECRET`
- `MYSQL_URL`
- `MYSQL_USER`
- `MYSQL_PASSWORD`
- `REDIS_HOST`
- `REDIS_PORT`
- `HGI_RULE_ENGINE_BASE_URL`
- `HGI_RULE_ENGINE_API_KEY`
- `HGI_RULE_ENGINE_CONNECT_TIMEOUT_MS`
- `HGI_RULE_ENGINE_READ_TIMEOUT_MS`

## 6. 前端启动步骤

示例：

```bash
cd frontend
chmod +x bin/start-frontend.sh
FRONTEND_PORT=3000 ./bin/start-frontend.sh
```

启动后访问：

- `http://localhost:3000/`
- `http://localhost:3000/admin.html`
- `http://localhost:3000/doctor.html`
- `http://localhost:3000/caregiver.html`

管理端统一使用 `frontend/admin.html`，不再使用独立 `admin-frontend`。

## 7. backend 启动步骤

示例：

```bash
cd backend
chmod +x bin/start-backend.sh

export SPRING_PROFILES_ACTIVE=dev
export JWT_SECRET=replace-me
export MYSQL_URL='jdbc:mysql://<mysql-host>:3306/hgi_health_archive?useUnicode=true&characterEncoding=UTF-8&serverTimezone=Asia/Shanghai&useSSL=false&allowPublicKeyRetrieval=true'
export MYSQL_USER=hgi_app
export MYSQL_PASSWORD=replace-me
export REDIS_HOST=<redis-host>
export REDIS_PORT=6379
export HGI_RULE_ENGINE_BASE_URL=http://<trusted-zone-rule-engine>:8090
export HGI_RULE_ENGINE_API_KEY=replace-me

./bin/start-backend.sh
```

## 8. 联调验收步骤

建议至少验证以下顺序：

1. backend 启动成功
2. 管理员登录成功
3. 管理端 `run-full` 调用成功
4. 居民端任务读取成功
5. 管理端路径与 care gap 查询成功

最小接口建议：

1. `POST /api/v1/auth/login`
2. `POST /api/v1/admin/pipeline/li_father/run-full`
3. `GET /api/v1/health/li_father/management-tasks`
4. `GET /api/v1/admin/pathway/li_father/enrollments`
5. `GET /api/v1/admin/caregap/instances`

## 9. 常见问题定位

### 8.1 backend 能启动，但 `run-full` 失败

优先检查：

- `HGI_RULE_ENGINE_BASE_URL` 是否可达
- `HGI_RULE_ENGINE_API_KEY` 是否正确
- 可信专区网络白名单是否已放通

### 8.2 登录成功，但管理端无任务数据

优先检查：

- 可信专区规则服务是否已部署
- backend 是否确实使用 `remote` 模式
- 可信专区数据源、规则服务 seed、persona 数据是否完整
- 前端是否访问 `frontend/admin.html` 而不是历史独立管理端入口

### 8.3 backend 启动时报数据库或 Redis 错误

优先检查：

- `MYSQL_URL / MYSQL_USER / MYSQL_PASSWORD`
- `REDIS_HOST / REDIS_PORT`
- 对应基础设施是否已开放访问

### 9.4 前端页面能打开但样式或静态资源异常

优先检查：

- 是否从 `frontend/` 目录根部做静态托管
- `assets/` 与各 HTML 页面是否保持同级
- `index.css` 是否随交付包一起部署

## 10. 交付后变更边界

医保局环境可调整：

- backend 运行配置
- 可信专区规则服务地址
- API key
- 基础设施地址

医保局环境不应调整：

- backend `local/remote` 模式边界
- 交付包内容边界
- 规则引擎源码交付范围

## 11. 结论

本交付包的正确使用方式是：

- 医保局部署四端与 backend
- backend 以 `remote-only` 方式调用医保局可信专区规则服务
- 不在医保局应用区暴露规则引擎源码
