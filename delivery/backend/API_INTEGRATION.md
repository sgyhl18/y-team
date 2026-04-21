# 对外 API 对接说明

本文档面向医保局实施、联调与运维人员，说明本交付包在 `remote-only` 模式下的最小对接接口。

## 1. 基本约定

- backend 上下文前缀：`/api/v1`
- 登录成功后，后续受保护接口需带：
  - `Authorization: Bearer <accessToken>`
- 大多数接口返回统一结构：

```json
{
  "code": 200,
  "msg": "success",
  "data": {}
}
```

例外：

- `/admin/pipeline/**`
- `/admin/pathway/**`

这两组接口当前返回 `ResponseEntity<Map<String,Object>>`，外层通常仍包含 `code/data`，但 `run-full` 会直接返回 pipeline 结果对象。

## 2. 认证接口

### 2.1 管理员登录

- 方法：`POST`
- 路径：`/api/v1/auth/login`
- 鉴权：无

请求体：

```json
{
  "phone": "13900139000",
  "password": "admin123"
}
```

成功响应示例：

```json
{
  "code": 200,
  "msg": "success",
  "data": {
    "accessToken": "<jwt>",
    "tokenType": "Bearer",
    "personaKey": "admin",
    "name": "系统管理员",
    "role": "ROLE_ADMIN"
  }
}
```

## 3. 规则联调最小接口

### 3.1 一键运行全链路

- 方法：`POST`
- 路径：`/api/v1/admin/pipeline/{personaKey}/run-full`
- 角色：`ROLE_ADMIN`

用途：

- 触发 CFE
- 人群分层
- care gap
- pathway
- 任务生成
- 在 `remote` 模式下把可信专区规则服务结果回写到 backend 本地业务表

成功响应关键字段：

- `personaKey`
- `cfe`
- `stratification`
- `careGap`
- `pathway`
- `taskGeneration`

### 3.2 读取居民端行动计划

- 方法：`GET`
- 路径：`/api/v1/health/{personaKey}/management-tasks`
- 角色：任意已登录用户

用途：

- 居民端“健康/行动计划”页面读取当前可见任务

成功响应关键字段：

- `data[]`
  - `id`
  - `title`
  - `taskType`
  - `pathwayCode`
  - `displayStatus`
  - `completed`

### 3.3 读取路径入组结果

- 方法：`GET`
- 路径：`/api/v1/admin/pathway/{personaKey}/enrollments`
- 角色：`ROLE_ADMIN`

用途：

- 管理端查看当前 active pathway enrollment

成功响应关键字段：

- `data[]`
  - `pathwayCode`
  - `status`
  - `currentStageCode`

### 3.4 读取 care gap 实例

- 方法：`GET`
- 路径：`/api/v1/admin/caregap/instances`
- 角色：`ROLE_ADMIN`

可选查询参数：

- `status`
- `gapCode`

用途：

- 管理端查看已生成的 care gap instance

## 4. 推荐最小联调顺序

建议按以下顺序联调：

1. `POST /api/v1/auth/login`
2. `POST /api/v1/admin/pipeline/li_father/run-full`
3. `GET /api/v1/health/li_father/management-tasks`
4. `GET /api/v1/admin/pathway/li_father/enrollments`
5. `GET /api/v1/admin/caregap/instances`

## 5. 关键错误码

当 backend 调用医保局可信专区规则服务失败时，返回的主要错误码如下：

- `5021`
  - 含义：可信专区规则服务鉴权失败
- `5022`
  - 含义：可信专区规则服务拒绝请求
- `5023`
  - 含义：可信专区规则服务内部失败
- `5031`
  - 含义：可信专区规则服务不可达
- `5041`
  - 含义：可信专区规则服务请求超时

## 6. 说明边界

本文档仅覆盖医保局交付包联调所需的最小接口，不等同于 backend 全量接口清单。
