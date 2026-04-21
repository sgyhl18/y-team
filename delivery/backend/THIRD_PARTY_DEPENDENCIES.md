# 第三方依赖清单

本文档列出当前医保局交付包所依赖的主要第三方软件、运行时与开源库，供实施、合规与运维使用。

## 1. 基础运行环境

### backend

- Java 21
- MySQL 8
- Redis 6+

### 前端静态运行

- 任意静态文件服务器
  - 如 Nginx / Apache / Python `http.server`

### 前端重新构建时

- Node.js 20+
- npm 10+

## 2. backend 主要框架与库

来源：`pom.xml`、`backend/pom.xml`

- Spring Boot `3.2.3`
- Spring Web
- Spring Data JPA
- Spring Security
- Spring Data Redis
- Spring Validation
- Hibernate ORM `6.4.4.Final`
- MySQL Connector/J
- Flyway MySQL
- JJWT `0.12.5`
  - `jjwt-api`
  - `jjwt-impl`
  - `jjwt-jackson`
- SpringDoc OpenAPI `2.3.0`
- Apache PDFBox `3.0.2`
- H2 Database
  - 仅用于本地/测试场景
- Lombok
  - 编译期依赖

## 3. 前端主要框架与库

来源：`frontend/package.json`

- React `19.2.3`
- React DOM `19.2.3`
- Vite `6.2.0`
- TypeScript `5.8.2`
- `@vitejs/plugin-react` `5.0.0`
- `framer-motion` `12.34.3`
- `lucide-react` `0.563.0`
- `recharts` `3.7.0`

## 4. 外部基础设施依赖

本交付包运行时还依赖以下外部系统：

- MySQL 数据库
- Redis
- 医保局可信专区 `rule-engine-service`

其中：

- `rule-engine-service` 不包含在本交付包内
- backend 必须以 `remote-only` 模式调用该服务

## 5. 不在交付包中的内部模块

以下模块不在当前交付包中：

- `rule-engine`
- `rule-engine-service` 源码
- `backend-local-bridge`
- `shared-domain` 源码

## 6. 说明

本清单用于交付说明与依赖核对，不替代正式的开源许可证审计报告。
