# 多城市部署架构设计文档 v1.0
> 个人医保云 · 管理端多租户改造方案
> 日期：2026-03-01

---

## 一、背景与约束

个人医保云将与多个地市医保局合作。核心约束：

- **数据不出域**：每个城市的参保人数据（含医保结算、健康档案、PII）必须存储在该城市域内的服务器上
- **差异化配置**：各城市有不同的医护人员、产品、规则、医保待遇配置
- **跨城市总览**：项目负责人需要看到所有城市的汇总指标和运营摘要

---

## 二、架构决策

### 排除方案

| 方案 | 排除原因 |
|------|---------|
| A. 单实例共享数据库（SaaS） | 违反数据不出域：所有城市数据物理上存于同一服务器 |
| C方案-中央代理模式 | 数据流经中央层，违反数据不出域合规要求 |

### 选定方案：同代码库 + 私有化部署 + 中央控制台

**一套代码，两种部署形态，靠环境变量区分。**

---

## 三、部署拓扑

```
┌─────────────────────────────────────────────────────────────┐
│  项目负责人（超管）                                            │
│  中央控制台 (VITE_MODE=central)                              │
│  → 聚合数据库（只存KPI指标 + 运营摘要，无任何PII）            │
└───────────────────┬─────────────────────────────────────────┘
                    ↑ 每日定时推送聚合数据（无PII）
        ┌───────────┼───────────┐
        ↓           ↓           ↓
  ┌──────────┐ ┌──────────┐ ┌──────────┐
  │ 上海实例  │ │ 杭州实例  │ │ 武汉实例  │
  │city mode │ │city mode │ │city mode │
  │ 上海DB   │ │ 杭州DB   │ │ 武汉DB   │
  └──────────┘ └──────────┘ └──────────┘
   部署在上海     部署在杭州     部署在武汉
   医保局服务器   医保局服务器   医保局服务器
```

| 环境变量 | 城市实例 | 中央控制台 |
|---------|---------|----------|
| `VITE_MODE` | `city` | `central` |
| `DEPLOYMENT_MODE`（后端） | `city` | `central` |
| 数据库 | 城市本地 DB（含全量数据） | 聚合 DB（仅汇总数字） |
| 可见数据范围 | 本城市全量数据 | 各城市 KPI + 运营摘要 |

---

## 四、前端设计

### 4.1 城市实例（City Mode）— 现有 admin 小幅改造

现有 40+ 页面**全部保留不动**，只需两处改动：

**改动一：Header 显示城市标识**

```
[HGI 健康保障平台]  📍 上海市 · 医保局
```

城市名从环境变量 `VITE_CITY_NAME` 读取，无需数据库查询。

**改动二：补全 CityConfigPage**

现有 P1扩展 → 城市配置（已有占位页）填充以下内容：

| Tab | 字段 |
|-----|------|
| 基本信息 | 城市名、行政区代码、医保局联系人 |
| 数据同步 | 中央控制台 API 地址、API Key、同步频率（默认每日凌晨 2 点） |
| 同步日志 | 最近 30 次推送记录（时间 / 状态 / 数据量） |

### 4.2 中央控制台（Central Mode）— 全新 Nav + 页面

`VITE_MODE=central` 时，`App.tsx` 渲染 `<CentralLayout>`，侧边栏和路由完全独立：

```
┌─────────────────────────┐
│  HGI · 总部控制台        │
├─────────────────────────┤
│  项目总览               │  ← 城市卡片 Grid（状态/KPI快照）
│  跨城市 KPI 看板         │  ← 5项指标横向对比 + 趋势图
│  运营摘要下钻            │  ← 选城市 → 工单/预警聚合数
├─────────────────────────┤
│  城市项目管理            │  ← 注册/配置城市实例
│  系统设置               │
└─────────────────────────┘
```

**页面说明：**

| 页面 | 核心内容 |
|------|---------|
| 项目总览 | 每城市一张卡片：在线状态、最后同步时间、签约人数、今日服务完成率 |
| 跨城市 KPI 看板 | 签约有效率 / 随访覆盖率 / Care Gap关闭率 / 服务完成率 / 活跃参保人比例，城市横向对比 + 30/90天趋势 |
| 运营摘要下钻 | 选择城市 → 工单类型分布、预警数量、Care Gap关闭率分布（聚合数字，无PII） |
| 城市项目管理 | 新增城市实例、配置 API endpoint 和 API Key、查看接入状态 |

**说明**：若需查看城市内具体工单详情，通过「进入城市管理端」跳转至该城市实例（新标签页），此为合规边界内最深下钻。

---

## 五、数据同步设计

### 5.1 同步机制

城市后端通过定时任务（每日凌晨 2:00）计算当日指标并 POST 到中央：

```
城市后端 → POST https://central.hgi.com/api/sync/daily-metrics
Header: X-City-Api-Key: {api_key}
```

### 5.2 同步 Payload（无 PII）

```json
{
  "cityCode": "SH",
  "reportDate": "2026-03-01",

  "kpi": {
    "enrolleeCount": 1847,
    "activeRate": 0.64,
    "contractValidRate": 0.88,
    "followupCoverageRate": 0.81,
    "careGapCloseRate": 0.723,
    "serviceCompletionRate": 0.896,
    "ltcServiceCount": 1240
  },

  "operationalSummary": {
    "openWorkorders": 23,
    "workordersByType": { "followup": 12, "referral": 5, "ltc": 6 },
    "criticalAlerts": 3,
    "warningAlerts": 11
  },

  "trend": {
    "dailyActiveUsers": [620, 635, 641],
    "serviceCompletion": [0.88, 0.91, 0.90]
  }
}
```

---

## 六、后端设计

### 6.1 模式切换

```yaml
# 城市实例 application.yml
deployment:
  mode: city
  central-api-url: https://central.hgi.com/api/sync
  central-api-key: ${CENTRAL_API_KEY}
  sync-cron: "0 0 2 * * ?"

# 中央控制台 application.yml
deployment:
  mode: central
```

用 `@ConditionalOnProperty(name="deployment.mode", havingValue="city")` 控制哪些 Bean 在哪种模式下激活。

### 6.2 新增模块（城市后端）

| 组件 | 职责 |
|------|------|
| `DailyMetricsAggregator` | 定时计算 KPI、运营摘要 |
| `CentralSyncJob` | 定时 POST 到中央 API |
| `SyncLogRepository` | 记录每次同步状态供 CityConfigPage 展示 |

### 6.3 新增模块（中央后端）

| 组件 | 职责 |
|------|------|
| `CityProjectController` | 城市注册、API Key 管理 |
| `MetricsSyncController` | 接收城市推送，写入聚合 DB |
| `DashboardController` | 为中央控制台前端提供查询 API |

### 6.4 新增数据库表（仅中央 DB）

| 表 | 字段 | 用途 |
|----|------|------|
| `city_projects` | city_code, name, region, api_endpoint, api_key_hash, status, last_sync_at | 城市实例注册 |
| `daily_metrics` | city_code, report_date, metric_name, metric_value | KPI 时序快照 |
| `operational_snapshots` | city_code, report_date, open_workorders, critical_alerts, ... | 运营摘要 |

**城市 DB 零改动**，不新增任何字段或表。

---

## 七、鉴权设计

| 接口方向 | 鉴权方式 |
|---------|---------|
| 城市管理员 → 城市实例 | 现有 Bearer Token（不变） |
| 城市实例 → 中央推送 | API Key（`X-City-Api-Key` Header） |
| 超管 → 中央控制台 | 独立账号体系（`central_users` 表，独立登录页） |

---

## 八、改造范围总结

| 模块 | 改动量 | 说明 |
|------|--------|------|
| 城市前端 (`admin/`) | 小 | Header+城市标识、补全 CityConfigPage |
| 城市后端 (`backend/`) | 中 | 新增 DailyMetricsAggregator + CentralSyncJob |
| 中央前端（新建） | 中 | 5 个新页面 + CentralLayout |
| 中央后端（新建） | 中 | 3 个 Controller + 聚合 DB schema |
| 现有城市 DB | **零改动** | 完全不动 |

---

*设计文档版本：v1.0 | 2026-03-01*
