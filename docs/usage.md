# HGI 健康保障档案系统 · 启动与使用说明

---

## 一键启动（推荐）

```bash
cd /Users/qq.huang/GRYBY
./start.sh
```

脚本自动完成：检测 Java → 启动 Docker（MySQL + Redis）→ 构建并启动后端 → 启动前端。

---

## 手动启动

### 后端

**前置依赖：**
- Java 21+
- MySQL 8（或用 H2 内存数据库做 Demo）
- Redis（可选，未启动时部分功能降级）
- Maven 3.9+（或使用 `~/LAB/apache-maven-3.9.9/bin/mvn`）

```bash
cd /Users/qq.huang/GRYBY/backend

# 用 MySQL（需 Docker 已启动）
docker compose up -d
mvn spring-boot:run -Dspring-boot.run.profiles=dev

# 用 H2 内存数据库（Demo 模式，无需 Docker）
mvn spring-boot:run -Dspring-boot.run.profiles=h2
```

后端启动后监听：`http://localhost:8080`

---

### 前端

**前置依赖：** Node.js 20+

```bash
cd /Users/qq.huang/GRYBY/frontend
npm install      # 首次运行需安装依赖
npm run dev      # 启动开发服务器（默认端口 3000）
```

---

## 前端入口页面

开发服务器启动后，访问以下地址：

| 地址 | 说明 | Persona |
|------|------|---------|
| `http://localhost:3000` | 参保人端（H5/小程序模拟） | li_main（李先生） |
| `http://localhost:3000/admin.html` | 管理端（运营后台） | — |
| `http://localhost:3000/doctor.html` | 家医工作站 | 张医生 |
| `http://localhost:3000/caregiver.html` | 照护师 App | 陈照护师 |

---

## 管理端模式说明（admin.html）

管理端通过 `VITE_MODE` 环境变量区分两种部署形态：

| 模式 | 启动命令 | 说明 |
|------|---------|------|
| **城市模式**（默认） | `npm run dev` 或 `npx vite --mode city` | 单城市运营管理，含医疗服务中心、长护、驾驶舱等全部页面 |
| **中央控制台** | `npx vite --mode central` | 跨城市总览，项目负责人使用 |

### 城市模式（`--mode city`）

读取 `frontend/.env.city`，侧边栏显示城市标识：

```
VITE_MODE=city
VITE_CITY_NAME=上海市     # 显示在侧边栏顶部：📍 上海市 · 医保局
VITE_CITY_CODE=SH         # 城市代码（备用）
```

### 中央控制台（`--mode central`）

读取 `frontend/.env.central`，整个侧边栏替换为总部控制台导航：

```
VITE_MODE=central
```

中央控制台包含：
- **项目总览** — 各城市实例状态卡片（在线/异常/离线）
- **跨城市 KPI 看板** — 5 项指标横向对比 + 趋势
- **运营摘要下钻** — 选城市查看工单/预警聚合数（无 PII）
- **城市项目管理** — 新增/配置城市实例、API Key 管理

---

## 前端环境变量参考

| 变量 | 适用模式 | 说明 | 示例 |
|------|---------|------|------|
| `VITE_MODE` | 所有 | 部署形态：`city`（城市实例）或 `central`（总部控制台） | `city` |
| `VITE_CITY_NAME` | city | 城市名称，显示在侧边栏顶部 | `上海市` |
| `VITE_CITY_CODE` | city | 城市代码（两位大写字母） | `SH` |

修改方式：直接编辑 `frontend/.env.city` 或 `frontend/.env.central`，保存后 Vite 热重载自动生效。

---

## 后端配置参考

配置文件位置：`backend/src/main/resources/`

### `application.yml`（通用）

| 配置项 | 默认值 | 说明 |
|--------|--------|------|
| `server.port` | `8080` | API 服务端口 |
| `server.servlet.context-path` | `/api/v1` | 所有 API 路径前缀 |
| `spring.profiles.active` | `dev` | 激活的 Profile |

### `application-dev.yml`（MySQL 模式）

| 配置项 | 默认值 | 说明 |
|--------|--------|------|
| `spring.datasource.url` | `jdbc:mysql://localhost:3306/hgi_health_archive` | MySQL 连接地址 |
| `spring.datasource.username` | `hgi_app` | 数据库用户名 |
| `spring.datasource.password` | `${MYSQL_PASSWORD}` | 数据库密码（通过环境变量或本地未提交配置注入） |
| `spring.data.redis.host` | `localhost` | Redis 地址 |
| `spring.data.redis.port` | `6379` | Redis 端口 |
| `hgi.jwt.access-token-ttl` | `86400` | JWT 有效期（秒，默认 24 小时） |
| `anthropic.api-key` | `${ANTHROPIC_API_KEY:}` | 可选外部 AI Key，默认留空 |
| `anthropic.base-url` | `${ANTHROPIC_BASE_URL:https://api.anthropic.com}` | 可选 AI Provider 地址，默认不使用代理 |

### `application-h2.yml`（H2 内存数据库，无需 Docker）

Demo 演示专用，重启后数据清空，无需额外配置。

### `application-prod.yml`（生产骨架）

- `spring.sql.init.mode: never`
- `spring.jpa.hibernate.ddl-auto: validate`
- `springdoc.swagger-ui.enabled: false`
- `hgi.cors.allowed-origin-patterns` 必须显式配置为生产域名/内网地址
- `summary.narrative.provider` 默认建议 `template`

### AI 模块说明

- S47 起默认不再通过任何公网代理启用 AI。
- `MedicalAssistantPage` / 报告解读在未配置 provider 时会返回明确的“未启用”提示，不再假装可用。
- 如需重新启用外部模型，先看 [ai-integration.md](/Users/qq.huang/COPY-practice/docs/ai-integration.md)。

---

## 访问地址汇总

| 地址 | 说明 |
|------|------|
| `http://localhost:3000` | 参保人端 |
| `http://localhost:3000/admin.html` | 管理端（城市模式） |
| `http://localhost:3000/doctor.html` | 家医工作站 |
| `http://localhost:3000/caregiver.html` | 照护师 App |
| `http://localhost:8080/api/v1/swagger-ui.html` | 后端 API 文档 |
| `http://localhost:8080/actuator/health` | 后端健康检查 |

---

## 演示账户

| 端 | 账号 | 密码 | 说明 |
|----|------|------|------|
| 参保人端 | `13800138000` | `demo123` | 李先生（主账户） |
| 管理端 | `admin` | `admin123` | 管理员 |
| 家医端 | `doctor001` | `demo123` | 张医生 |

---

## Persona 说明（参保人端演示数据）

| persona_key | 姓名 | 状态 | 演示重点 |
|-------------|------|------|---------|
| `li_main` | 李先生 | 38岁，健康中青年 | 主产品逻辑、AI就医助手 |
| `li_mother` | 李母（王X英） | 65岁，高血压+糖尿病 | 慢病全周期运营、险种阶梯 |
| `li_father` | 李父 | 70岁，失能 | 长护全链路 |
| `li_child` | 李小孩 | 12岁，学生 | 健康任务、学平险升级 |
| `li_wife` | 李太太 | — | 家庭管理 |

---

## 停止服务

```bash
# 如果用 start.sh 启动：按 Ctrl+C 即可（自动清理所有进程和 Docker）

# 手动停止
kill $(cat /tmp/hgi_backend.pid)
kill $(cat /tmp/hgi_frontend.pid)
docker compose -f /Users/qq.huang/GRYBY/backend/docker-compose.yml down
```
