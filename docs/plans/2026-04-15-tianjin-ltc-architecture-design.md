# 天津长护险数字化系统 — 架构设计文档

> **日期**: 2026-04-15
> **版本**: v2.1（工程可执行性修订）
> **状态**: 全部审批完成，v2.1 修订已合并
> **输入**: 差距分析 V3 (`docs/plans/2026-04-15-tianjin-ltc-gap-analysis.md`) + 天津需求 4.1 + 接口标准 v1.0.7
> **范围**: 现有四端（管理端/医生端/照护师端/参保人端）全保留 + 新增长护专员监管层（ltc-admin）+ CSB 接口对接
> **定位**: 我方作为长护险经办服务方，系统同时服务医保监管（长护专员）、护理机构（照护师端）、评估机构（医生端）、参保人。长护专员是监管叠加层，不替代运营主干

---

## Section 1: 架构总览（A' 方案）

### 1.1 方案定义

**Plan A'**: 同仓库开发 + 业务领域硬隔离 + 技术边界硬隔离 + 天津独立构建产物

核心原则：
- 影响收敛到 LTC 边界内，避免对现有慢病/上海交付路径产生业务回归风险
- 新增代码在独立 package 中，现有代码只做最小改动
- 所有外部依赖（视频/CSB/存储/短信）通过 Gateway 抽象，Mock 先行

### 1.2 后端包结构（6+1）

```
com.hgi.healtharchive.domain/
├── ltc/                    # 现有 — 保留，作为"上海口径"LTC
├── ltcconfig/              # 现有 — 保留
├── ltcdispatch/            # 现有 — 保留
│
├── ltcsupervision/         # 新建 — 视频监督 + 标注 + 回溯（A1+A2）
├── ltcvideo/               # 新建 — 视频接入/存储/回放技术层
├── ltcarchive/             # 新建 — 全周期档案主模型（B1）
├── ltcplan/                # 新建 — 建议书 + 草案审核 + 调整工作流（B2）
├── ltcinstitution/         # 新建 — 机构端能力（评估机构 + 服务机构）
│
└── ltcshared/              # 新建 — 共享 DTO/枚举/接口/Gateway 定义
    ├── LtcAuthScope.java
    ├── LtcRole.java        # 6 角色枚举
    ├── VideoGateway.java
    ├── CoreSystemGateway.java
    ├── ObjectStorageGateway.java
    └── NotificationGateway.java
```

**明确排除**：`ltcsettlement` 包不创建。费用结算不属于交付范围（2026-04-15 芹芹确认）。

### 1.3 前端结构

```
frontend/
├── ltc-admin/              # 新建 — 天津长护专员端独立入口
│   ├── index.html
│   ├── main.tsx
│   ├── App.tsx
│   └── pages/
│       ├── supervision/    # 视频监督
│       ├── archive/        # 全周期档案
│       ├── plan/           # 计划审核
│       └── institution/    # 机构端视图
├── admin/                  # 现有 — 管理端，天津部署全保留（机构经办/派单/配置）
├── doctor/                 # 现有 — 医生端（评估师），天津部署全保留
├── caregiver/              # 现有 — 照护师端，天津部署全保留
└── ...                     # 参保人端，天津部署全保留
```

### 1.4 缺口三分类

| 类别 | 缺口项 | 开发策略 |
|---|---|---|
| **第一类：视频系统**（全新） | A1 实时视频监督 + A2 视频存储回溯 | 独立技术栈选型（TRTC/声网），ltcvideo + ltcsupervision 包 |
| **第二类：外部接口**（全新） | A3 CSB 接口（~40个，不含14个结算） | CoreSystemGateway Mock→Real，ltcshared 定义 |
| **第三类：内部改造** | B1-B7 + C1-C5 | 复用+扩展现有 LTC 模块，新包承接新领域 |

### 1.5 开发节奏

```
W1-W2: 公共基建（Section 2）+ 现有模块小幅改造（Section 3）
W3-W4: ltcarchive（全周期档案）+ ltcplan（计划审核工作流）
W5-W6: ltcsupervision + ltcvideo（视频系统技术选型+骨架）
W7-W8: ltcinstitution（机构端）+ 权限体系完整联调
W9-W10: CSB 接口 Mock 层 + 集成测试
W11-W12: 视频系统联调 + E2E 演示准备
```

---

## Section 2: 公共基建改造

### 2.1 认证与权限

#### 2.1.1 角色体系

6 个天津 LTC 角色，与现有 4 角色（ADMIN/DOCTOR/CAREGIVER/INSURED）并行：

| 角色常量 | 中文 | 终端 | 说明 |
|---|---|---|---|
| `ROLE_LTC_SPECIALIST` | 长护专员 | PC | 全业务流程经办 |
| `ROLE_LTC_SUPERVISOR` | 长护专员管理岗 | PC | 任务指派/培训考核/监督 |
| `ROLE_LTC_SYS_ADMIN` | 管理员 | PC | 角色增删/全量数据/参数配置 |
| `ROLE_LTC_ASSESS_ORG` | 定点评估机构 | PC | 本机构视频查看（机构间隔离） |
| `ROLE_LTC_CARE_ORG` | 定点长护服务机构 | — | 草案提交/反馈接收 |
| `ROLE_LTC_ASSESSOR` | 评估人员 | 便携终端 | 发起视频/上传材料 |

#### 2.1.2 机构级数据隔离

`users` 表新增两个字段：

```sql
ALTER TABLE users ADD COLUMN org_type VARCHAR(20) DEFAULT NULL;
-- ASSESS_ORG / CARE_ORG / null(非机构角色)

ALTER TABLE users ADD COLUMN org_key VARCHAR(64) DEFAULT NULL;
-- 具体机构标识
```

**双字段理由**：单 `institutionKey` 无法区分评估机构和服务机构。org_type 标识机构类型，org_key 标识具体机构。非机构角色（专员/管理岗/管理员/评估人员）两字段均为 null。

#### 2.1.3 LtcAuthScope 封装

新增 `ltcshared/LtcAuthScope.java`，替代控制器中散落的 `auth.getDetails().get(...)` 调用：

```java
public class LtcAuthScope {
    private final String userKey;
    private final String role;        // ROLE_LTC_SPECIALIST 等
    private final String orgType;     // ASSESS_ORG / CARE_ORG / null
    private final String orgKey;      // 具体机构 key / null

    public static LtcAuthScope from(Authentication auth) { ... }

    public boolean isInstitutionUser() { return orgType != null; }
    public void requireRole(String... roles) { ... }
}
```

**数据行级过滤职责链**：Controller 提取 LtcAuthScope → Service 方法接收 scope 参数做 org 过滤 → Repository 方法接收 orgKey 参数。

#### 2.1.4 JWT 扩展

`JwtTokenProvider` 创建 token 时新增两个 claim：`orgType` 和 `orgKey`（仅 LTC 角色用户有值）。

`JwtAuthFilter` 解析时将 `orgType`/`orgKey` 写入 details map。

`MdcContextFilter` 新增 `orgKey` MDC 字段（共 5 字段：requestId/clientIp/userKey/userType/orgKey）。

#### 2.1.5 SecurityConfig 天津 profile

```java
@Profile("tianjin")
@Configuration
public class TianjinSecurityConfig {
    // 路由扩展（只做加法）：
    //   新增 /ltc/** 路由安全配置（LTC 6 角色鉴权）
    //   现有 /admin/** /doctor/** /caregiver/** /health/** /crossend/** 全部保留不动
}
```

**核心原则：只做加法，不做减法。** 天津 profile 在现有四端路由之上叠加 `/ltc/**` 路由，不关闭任何现有端点。

**理由**：我方是长护险经办服务方，系统串联所有服务流程：
- admin端（经办团队派单/配置）→ doctor端（评估师上门评估）→ caregiver端（护理员服务履约）→ patient端（参保人确认/触达转化）
- ltc-admin端（长护专员监管审核）是**叠加在运营主干之上的监管层**
- 关掉现有端点 = 断掉运营主干 = 无法进行参保人和照护师端的后续运营

**业务模型**：
```
满足医保基金监管需求（长护专员模块）→ 前置条件
        ↓
参保人端 + 照护师端日常运营          → 运营基础
        ↓
补充护理服务包触达和转化              → 商业收入
```

### 2.2 项目隔离

#### 2.2.1 数据标记

利用现有 `event_log.tags_json` 字段，天津项目产生的所有事件打标：

```json
{"project": "TIANJIN_LTC"}
```

不新增 `project_code` 列——复用现有 JSON 字段，避免 schema 变更扩散。

#### 2.2.2 Migration 策略

> **v2.1 修订**：原设计使用 `T` 前缀命名天津专属 migration，但 Flyway 默认只识别一套 versioned 前缀（`V`），`T` 前缀不会被执行。改为全部使用 `V` 序列 + 目录隔离。

| 变更类型 | 文件位置 | 命名 | 示例 |
|---|---|---|---|
| 共享 schema 改动（users 加字段等） | `db/migration/` | V 序列（续号，当前已到 V120） | `V121__users_add_org_fields.sql` |
| 天津专属表 | `db/migration/tianjin/` | V 序列（从 V130 起编，留 V121-V129 给共享改动） | `V130__ltc_archive_tables.sql` |
| 天津种子数据 | `db/migration/tianjin/` | V 序列 | `V131__tianjin_seed_users.sql` |

**Flyway 配置**：

```yaml
# application.yml（默认）
spring:
  flyway:
    locations: classpath:db/migration

# application-tianjin.yml（天津 profile 同时扫描两个目录）
spring:
  flyway:
    locations: classpath:db/migration,classpath:db/migration/tianjin
```

非天津 profile 不扫描 `tianjin/` 目录，天津专属表不会创建。

**验收标准**：
- 默认 profile 启动：只执行 V1-V121，天津表不存在
- tianjin profile 启动：V1-V121 + V130-V137 都执行
- 两个 profile 分别启动：flyway_schema_history 无冲突
- 重复启动 tianjin profile：幂等，不重复执行

#### 2.2.3 账号初始化

天津 profile 下通过 `V131__tianjin_seed_users.sql` 种入初始账号，层次：

```
管理员（1个）→ 管理员创建管理岗 → 管理岗创建专员 → 管理员注册机构账号
评估人员账号由评估机构管理
```

不使用 `UserSeeder.java`——天津用户通过 migration 种子管理，与现有上海种子完全隔离。

### 2.3 事件与存储

#### 2.3.1 事件前缀隔离

天津 LTC 事件类型统一使用 `ltc_` 前缀：

```java
LtcArchiveCreated, LtcPlanSubmitted, LtcVideoSessionStarted, ...
```

现有 Spring Event 总线（`DomainEvent` + `AsyncExecutor` + `EventChainGuard`）直接复用，不需改造。

#### 2.3.2 ObjectStorageGateway

> **v2.1 修订**：原设计使用 `byte[]` 签名，视频文件（几十 MB~数百 MB）会整个加载到内存，并发回放时 OOM。改为流式接口 + presigned URL，支持浏览器直接播放和断点续传。

```java
public interface ObjectStorageGateway {
    /** 上传文件（流式，不加载到内存） */
    String upload(String bucket, String objectKey, InputStream content, long size);

    /** 下载文件（流式） */
    InputStream download(String bucket, String objectKey);

    /** 生成带签名的临时访问 URL（推荐用于视频回放，浏览器直接播放） */
    String generatePresignedUrl(String bucket, String objectKey, Duration ttl);

    /** 删除文件 */
    void delete(String bucket, String objectKey);

    /** 获取文件元数据 */
    ObjectMetadata getMetadata(String bucket, String objectKey);

    @Data
    class ObjectMetadata {
        private long size;
        private String contentType;
        private Instant lastModified;
        private String etag;
    }
}
```

- **Mock 实现**：写本地磁盘（`target/ltc-storage/`），`generatePresignedUrl` 返回 `http://localhost:8080/mock-storage/{bucket}/{key}`
- **Real 实现**：对接 MinIO/阿里 OSS，`generatePresignedUrl` 返回带签名的真实 URL
- **切换方式**：`@ConditionalOnProperty(name = "ltc.gateway.object-storage.mode")`，与其他 Gateway 统一（见 6.3）

视频文件和档案附件共用此 Gateway，通过 bucket 区分（`ltc-video` / `ltc-archive`）。

**视频回放 API 设计**：不返回视频流，返回 presigned URL：

```java
@GetMapping("/{id}/playback-url")
public PlaybackUrl getPlaybackUrl(@PathVariable Long id) {
    VideoSession session = sessionRepository.findById(id).orElseThrow();
    String url = objectStorage.generatePresignedUrl(
        session.getStorageBucket(), session.getRecordingKey(), Duration.ofHours(2));
    return new PlaybackUrl(url, Instant.now().plus(2, ChronoUnit.HOURS), session.getDurationSeconds());
}
```

#### 2.3.3 NotificationGateway

```java
public interface NotificationGateway {
    void sendSms(String phone, String templateCode, Map<String, String> params);
    void sendSystemMessage(String userKey, String title, String body);
}
```

- **Mock 实现**：日志输出 + 写入 `system_notifications` 表（复用现有）
- **Real 实现**：对接短信网关（阿里云/腾讯云 SMS）

### 2.4 包依赖规则（ArchUnit）

```java
@ArchTest
static final ArchRule ltcDomainIsolation = noClasses()
    .that().resideInAnyPackage(
        "..ltcsupervision..", "..ltcvideo..", "..ltcarchive..",
        "..ltcplan..", "..ltcinstitution..", "..ltcshared..")
    .should().dependOnClassesThat()
    .resideInAnyPackage(
        "..health..", "..profile..", "..insurance..",
        "..pathway..", "..referralcenter..", "..caregap..");
```

**规则含义**：6+1 个新 LTC 包禁止 import 非 LTC 业务域。允许 import `common.*`、`domain.auth.*`、`domain.admin.AdminCityLtcConfig*`。

现有 LTC 包（ltc/ltcconfig/ltcdispatch）暂不纳入此规则，因为已有对 health/profile 的硬耦合（见 Section 3 耦合治理）。

### 2.5 改动清单汇总

#### 修改现有文件（6 个）

| 文件 | 改动 |
|---|---|
| `User.java` | +orgType, +orgKey 字段 |
| `JwtTokenProvider.java` | token 创建时写入 orgType/orgKey claim |
| `JwtAuthFilter.java` | 解析时读 orgType/orgKey 写入 details map |
| `MdcContextFilter.java` | +orgKey MDC 字段 |
| `SecurityConfig.java` | 不改——天津用独立 TianjinSecurityConfig |
| `application.yml` | 新增 tianjin profile 相关配置 |

#### 新建文件（9 个）

| 文件 | 说明 |
|---|---|
| `ltcshared/LtcAuthScope.java` | 认证上下文封装 |
| `ltcshared/LtcRole.java` | 6 角色枚举 |
| `ltcshared/VideoGateway.java` | 视频接入抽象 |
| `ltcshared/CoreSystemGateway.java` | CSB 接口抽象 |
| `ltcshared/ObjectStorageGateway.java` | 对象存储抽象 |
| `ltcshared/NotificationGateway.java` | 通知推送抽象 |
| `TianjinSecurityConfig.java` | 天津 profile 路由扩展（加 /ltc/**，不减现有路由） |
| `application-tianjin.yml` | 天津 profile 配置 |
| `V121__users_add_org_fields.sql` | users 表加 org_type/org_key |

---

## Section 3: 现有 LTC 模块改造边界与执行约束

> **状态**: 已审批（含开发约束、执行顺序、测试策略）

### 3.1 耦合现状（4 个热点文件）

| 文件 | 跨域依赖 | 耦合性质 |
|---|---|---|
| `AdminLtcCenterService.java` | import HealthProfileRepository, ChronicDiseaseRepository, IncidentReportRepository | **出向读耦合**：取地址/取疾病名/取事故报告，均为单次读，无事务耦合 |
| `LtcDispatchService.java` | import UserRepository, HomeVisitRepository | **出向写耦合**：assignVisit() 写 HomeVisitRecord、读 User 状态 |
| 外部 `CaregiverService.java` | import LtcServiceItemRepo, LtcSopTemplateRepo, LtcCaregiverKpiRepo | **入向耦合**：照护师端读 LTC 配置 |
| 外部 `DoctorService.java` + `HgiFacade.java` | import LtcRiskAssessmentRepository | **入向只读**：医生端查风险评估 |

**天津口径处理原则**：
- 出向耦合：**保留不动**。天津部署时共享表存在，种子数据充足，不影响功能
- 入向耦合：**保留不动**。天津部署保留 /doctor/**、/caregiver/** 路由，照护师端和医生端正常运行，入向读取 LTC 配置是合理业务需求

### 3.2 后端三包逐文件改造判定

#### `domain/ltc/`（28 文件）

| 改造类型 | 文件 | 说明 |
|---|---|---|
| **微调**（2个） | `AdminLtcRiskAssessmentController` | 加 `LtcAuthScope` 参数支持天津角色调用 |
| | `LtcRiskAssessmentService` | 加方法重载接受 `assessedBy` 来源区分 |
| **加字段**（2个） | `LtcApplication.java` | +sourceSystem（数据来源标识）+specialistKey+supervisorKey |
| | `LtcAssessment.java` | +specialistKey+supervisorKey（管理岗→专员指派链） |
| **不动**（24个） | 其余 14 Entity/DTO + 8 Repository + Controller + Service | 天津新能力在新包中实现 |

#### `domain/ltcconfig/`（29 文件）

| 改造类型 | 文件 | 说明 |
|---|---|---|
| **加字段**（1个） | `LtcServiceItem.java` | +tianjinMappingCode（映射天津核心系统服务项目编码） |
| **不动**（28个） | 其余全部 | 配置体系天津直接复用，是最大复用资产 |

#### `domain/ltcdispatch/`（4 文件）

| 改造类型 | 文件 | 说明 |
|---|---|---|
| **加字段**（1个） | `LtcCaregiver.java` | +orgKey（照护师归属机构，支持机构级隔离） |
| **加方法**（1个） | `LtcCaregiverRepository.java` | +findByOrgKey(String orgKey) |
| **不动**（2个） | Controller + Service | 天津派单由新包处理 |

#### 非 LTC 包中的 LTC 文件（8 文件）

| 改造类型 | 文件 | 说明 |
|---|---|---|
| **迁移包**（4个） | `LtcServiceRecord` + Repo, `LtcMonthlyQuota` + Repo | 从 `domain/record` 搬到 `domain/ltc`（历史错放） |
| **不动**（4个） | `AdminCityLtcConfig` + Repo, `ResidentLtcDetail` + Repo | 天津不依赖这些表 |

### 3.3 Entity 改造四原则（硬规则）

1. **不改变原语义字段** — 现有字段的含义、类型、约束不变
2. **新增字段标注天津用途** — 用注释标明 `// 天津：专员指派` 
3. **所有新字段 nullable** — 兼容上海（上海数据中这些字段为 null）
4. **不影响现有查询** — 禁止写 `WHERE specialistKey IS NOT NULL` 这种会过滤掉上海数据的条件

### 3.4 前端 16 页面改造判定

| 类型 | 页面 | 说明 |
|---|---|---|
| **直接复用**（5个） | RiskRulesPage, KpiRulesPage, ServiceItemsPage, SopTemplatesPage, PlanTemplatesPage | 挂到 ltc-admin 路由，天津 LTC_SYS_ADMIN 直接使用 |
| **微调复用**（3个） | CaregiversPage(+orgKey筛选), KpiPage(+机构维度聚合), ReviewPage(+视频标注关联) | 小幅修改后复用 |
| **重构级新建**（3个） | ApplicationsPage, AssessmentPage, CarePlansPage | 在 ltc-admin 中全新实现（见 3.5 禁止复用清单） |
| **部分复用**（1个） | FulfillmentPage | 证据审核 Tab 复用，实时监控 Tab 替换为视频监控 |
| **不用**（4个） | BenefitsPage, DispatchPage, OrdersPage, VirtualTeamsPage | 天津不需要 |

### 3.5 三个"重构级新建"页面的禁止复用清单

| 页面 | 禁止复用的旧逻辑 | 必须全新实现的核心逻辑 |
|---|---|---|
| **ApplicationsPage** | 旧 status 筛选（待受理/评估中/…）、手动派单 modal、assessorName 直接指定 | 核心系统拉取→管理岗指派→专员确认→责任绑定，全新状态机 |
| **AssessmentPage** | 旧 ADL 面板、SLA 倒计时、证据上传区 | 视频监督入口+画面标注面板+监督表模板+追溯查看+评估人员视频通话，全新交互 |
| **CarePlansPage** | 旧 draft→published→active 状态流、generatePlanItems() 自动生成 | 建议书接收→机构草案提交→专员审核(合规性/匹配性/可执行性)→退回重提→调整申请，全新工作流 |

**禁止**：copy 旧页面文件后改接口。**允许**：引用共享 UI 组件（表格/Badge/分页器等纯展示组件）。

### 3.6 前端路由与 API 隔离

```
ltc-admin/
├── api.ts              # 独立 API 层，对应天津专属后端端点
├── router.tsx          # 独立路由树，不引用 admin/App.tsx 路由
├── pages/              # 全新页面 + 复用页面的 thin wrapper（API adapter 注入）
└── components/         # 天津专属业务组件
    # 允许从 admin/components/ 引用纯 UI 组件
    # 禁止从 admin/pages/ 引用业务逻辑组件
```

### 3.7 开发四阶段顺序（依赖驱动，禁止跳序）

#### 第一阶段：权限与隔离底座

| 步骤 | 内容 | 验收标准 |
|---|---|---|
| 1 | Auth 扩展（orgType/orgKey + LtcAuthScope） | 6 角色 JWT 可签发/解析 |
| 2 | TianjinSecurityConfig（路由扩展） | tianjin profile 下 /ltc/** 可访问 + /admin/**、/doctor/**、/caregiver/**、/health/** 全部正常 |
| 3 | ArchUnit 规则 | 新 LTC 包 import 非 LTC 业务域编译报错 |
| 4 | V121 migration + V130-V131 种子 | 天津表创建成功 + 6 种角色账号可登录 |

**门禁**：第一阶段全部通过后才能开始第二阶段。

#### 第二阶段：评估+档案闭环（天津验收核心）

| 步骤 | 内容 | 验收标准 |
|---|---|---|
| 5 | ltcarchive（档案主模型+编号+事件驱动归集） | 创建档案→分配编号→自动归集 |
| 6 | ltcsupervision（评估任务+管理岗指派+专员确认） | 任务指派→专员接收→责任绑定→状态流转 |
| 7 | ltcvideo（Mock 骨架：分屏布局+假视频流+标注 CRUD） | 分屏 1/4/9 路切换正常 + 标注 CRUD + 预录制视频播放。**不含 SDK 集成**，真实 SDK（TRTC/Agora）在第四阶段 |
| 8 | 电子监督记录（标准表单+报告生成） | 监督表填写→签名→报告 PDF |

#### 第三阶段：计划管理闭环

| 步骤 | 内容 | 验收标准 |
|---|---|---|
| 9 | ltcplan — 建议书接收 | 建议书文档创建+专员端查阅+时间留痕 |
| 10 | ltcplan — 机构草案提交+审核 | 机构端提交→专员审核→通过/退回 |
| 11 | ltcplan — 退回重提+调整申请 | 2工作日时效+超期预警+调整工作流 |
| 12 | 效果监督（月度报告+抽查+考核） | 月度汇总→机构端反馈→整改跟踪 |

#### 第四阶段：外围能力

| 步骤 | 内容 | 验收标准 |
|---|---|---|
| 13 | NotificationGateway（Mock→Real） | 短信/系统消息可发送 |
| 14 | ObjectStorageGateway（Mock→Real） | 文件上传/下载/删除正常 |
| 15 | CSB 接口（分批，按 5.1→5.2→5.3→5.4→5.6→5.7→5.8→5.9） | Mock 先行，每批接口独立可测 |

### 3.8 Repository orgKey 隔离三层防线

**第一层：命名规约**
- 机构隔离查询方法必须以 `ByOrgKey` 结尾：`findByStatusAndOrgKey(status, orgKey)`
- 全局查询方法名中不含 `ByOrgKey`：`findAllByStatus(status)`
- 机构角色调用 `findAllByStatus`（无 orgKey）= **代码缺陷**

**第二层：LtcAuthScope 强制检查**
```java
// Service 层调用 repo 前必须执行
if (scope.isInstitutionUser()) {
    scope.requireOrgKey();  // orgKey 为 null 时抛 403
    return repo.findByStatusAndOrgKey(status, scope.getOrgKey());
} else {
    scope.requireGlobalRole();
    return repo.findAllByStatus(status);
}
```

**第三层：Code Review checklist**
- [ ] 每个 Controller→Service→Repository 调用链是否区分机构/全局角色
- [ ] 机构角色查询是否经过 orgKey 过滤
- [ ] 全局角色查询是否未意外传入 orgKey=null 导致空结果

### 3.9 测试策略（三类必测）

#### 类型一：权限测试（6 角色 x 每端点）

```
每个新端点至少 6 条测试：
- SPECIALIST 可访问 → 200 + 全量数据
- ASSESS_ORG 只看本机构数据 → 200 + orgKey=ORG_A 的数据
- CARE_ORG 只看本机构数据 → 200 + orgKey=ORG_B 的数据
- SYS_ADMIN 看全量 → 200 + 全量数据
- SUPERVISOR 可指派 → 200
- ASSESSOR 只能上传 → 非上传端点返回 403
```

#### 类型二：orgKey 隔离测试

```
Setup: 种两个机构 ORG_A/ORG_B，各 3 条数据
Assert: ORG_A 登录 → 3 条; ORG_B 登录 → 3 条; SPECIALIST → 6 条
断言: 任何机构角色看到非本机构数据 = 测试失败
```

#### 类型三：Profile 隔离测试

```
- @ActiveProfiles("tianjin") 启动 → /ltc/** 可访问 + /admin/** /doctor/** /caregiver/** 均正常
- 默认 profile 启动 → tianjin/ migration 未执行（检查 flyway_schema_history）+ /ltc/** 返回 404
- 两个 profile 分别启动 → 种子数据 ID 不冲突
```

### 3.10 P0 风险控制措施

| P0 风险 | 控制措施 |
|---|---|
| 数据行级隔离执行不一致 | Repository 命名规约 + LtcAuthScope 强制 + Code Review checklist + orgKey 隔离测试 |
| 新 LTC 包误调用旧业务域 | ArchUnit 编译期规则 + CI 集成 |
| 前端 ltc-admin 错用旧逻辑 | 禁止复用清单（3.5）+ 独立路由/API（3.6）+ Code Review 逐页面核查。注意：admin/doctor/caregiver/patient 端正常运行不受影响 |

### 3.11 种子数据 ID 隔离

| 环境 | ID 段 | 说明 |
|---|---|---|
| 上海（data.sql） | 1 – 9999 | 现有种子数据不变 |
| 天津（V131 seed） | 10000+ | 天津种子从 10000 起编 |

避免两个 profile 的种子 ID 冲突导致启动失败。

### 3.12 改造总量评估

| 维度 | 数量 |
|---|---|
| 现有后端文件修改 | ~8 个（2 微调 + 4 加字段 + 2 迁移包） |
| 现有后端文件不动 | ~53 个 |
| 现有前端 thin wrapper 复用 | 5 个配置页面（API adapter 注入） |
| 现有前端微调复用 | 3 个 |
| 现有前端重构新建 | 3 个（全新实现，禁止 copy） |
| 新建后端包 | 6 个 + 各自 CRUD 文件 |
| 新建前端页面 | ltc-admin 入口 + ~8 个新页面 |

---

## Section 4: 新建 LTC 包内部设计

> **状态**: 已审批（含 Event 一致性 / 状态机封装 / 查询性能 / 数据隔离 四项执行约束）

所有新表放 `db/migration/tianjin/`（V130+ 序列），遵循 V102 schema 惯例（VARCHAR(64) persona_key, BIGINT AUTO_INCREMENT PK, 无外键约束）。

### 4.0 全局执行约束（适用所有新包）

#### 4.0.1 Event 一致性机制

所有跨包归档事件必须使用 `@TransactionalEventListener(phase = AFTER_COMMIT)`，确保业务事务提交后再触发归档写入。配合 Spring Retry（3 次指数退避）处理瞬时失败。

**禁止**使用 `@EventListener`（同步）或 `@Async @EventListener`（无保障）处理归档类事件。

#### 4.0.2 状态机封装

4 个有状态机的 Entity（SupervisionTask / PlanDraft / VideoSession / RectificationOrder）必须：
- 用领域方法封装状态变更（如 `task.accept()`, `draft.approve()`）
- status 字段用 `@Setter(AccessLevel.NONE)` 禁止生成 setter
- 每次状态变更在领域方法内同步产生审计事件

**禁止** `task.setStatus("COMPLETED")` 或直接 Repository update status。

#### 4.0.3 查询性能规则

- 所有列表 API 必须分页（默认 page=0, size=20, 最大 100）
- 禁止 JPQL join 大表（Entity 不定义关联关系，只用 BIGINT FK）
- 前端拼装：详情页分多次请求，不在后端嵌套组装

#### 4.0.4 数据隔离

新包 Repository 复用 Section 3.8 的三层防线（命名规约 + LtcAuthScope 强制 + Review checklist）。

**ltcarchive 的间接过滤**：ltc_archive 表无 orgKey——机构用户通过 video/plan 间接访问档案，不直接查 archive 端点。

| 角色 | 访问路径 | orgKey 过滤点 |
|---|---|---|
| ASSESS_ORG | 查本机构视频 → 视频关联 archive_no → 查档案 | `ltc_video_session.org_key` |
| CARE_ORG | 查本机构草案 → 草案关联 archive_no → 查档案 | `ltc_plan_draft.org_key` |
| SPECIALIST | 查自己负责的档案 | `ltc_archive.specialist_key` |
| SUPERVISOR / SYS_ADMIN | 查全量 | 无过滤 |

> **v2.1 补充**：档案 API 存在越权风险——`GET /ltc/archives/{archiveNo}` 暴露了按编号直查的入口，如果 Controller 不做硬角色封禁，机构角色可绕过间接路径。下表为强制执行的角色访问矩阵。

#### 档案角色访问矩阵（Controller 层硬检查，不可绕过）

| 操作 | SPECIALIST | SUPERVISOR | SYS_ADMIN | ASSESS_ORG | CARE_ORG |
|---|---|---|---|---|---|
| 列表查询 `/ltc/archives` | ✅ 本人负责 | ✅ 全量 | ✅ 全量 | ✅ 本机构（间接） | ✅ 本机构（间接） |
| 详情查看 `/ltc/archives/{no}` | ✅ 本人负责 | ✅ 全量 | ✅ 全量 | ❌ 403 禁止 | ❌ 403 禁止 |
| 文档列表 `/ltc/archives/{no}/documents` | ✅ | ✅ | ✅ | ❌ 403 禁止 | ❌ 403 禁止 |
| 手动上传 `/ltc/archives/{no}/documents/upload` | ✅ | ✅ | ✅ | ❌ 403 禁止 | ❌ 403 禁止 |
| 审计日志 `/ltc/archives/{no}/events` | ❌ 禁止 | ✅ | ✅ | ❌ 禁止 | ❌ 禁止 |
| PDF 导出 `/ltc/archives/{no}/export` | ❌ 禁止 | ❌ 禁止 | ✅ 仅管理员 | ❌ 禁止 | ❌ 禁止 |

**机构角色的合法访问路径**（不经过 archive 端点）：
- ASSESS_ORG → `GET /ltc/institution/assess/videos?archiveNo=xxx`（通过视频间接查档案关联资料）
- CARE_ORG → `GET /ltc/institution/care/drafts?archiveNo=xxx`（通过草案间接查档案关联资料）

**Controller 层实现要点**：

```java
@GetMapping("/{archiveNo}")
public ArchiveDetail getDetail(@PathVariable String archiveNo) {
    LtcAuthScope scope = LtcAuthScope.from(auth);
    // 硬规则：机构角色不可直查档案详情
    if (scope.isInstitutionUser()) {
        throw new ResponseStatusException(HttpStatus.FORBIDDEN,
            "机构角色请通过视频/草案页面间接访问档案");
    }
    // 专员只能查自己负责的
    if (scope.hasRole(LtcRole.SPECIALIST)) {
        return archiveService.getDetailBySpecialist(archiveNo, scope.getUserKey());
    }
    // SUPERVISOR / SYS_ADMIN 查全量
    scope.requireGlobalRole();
    return archiveService.getDetail(archiveNo);
}

@PostMapping("/{archiveNo}/export")
public String export(@PathVariable String archiveNo) {
    LtcAuthScope scope = LtcAuthScope.from(auth);
    scope.requireRole(LtcRole.LTC_SYS_ADMIN);  // 仅管理员
    return archiveService.generateEncryptedPdf(archiveNo);
}
```

**后续优化预留**：如果列表过滤性能不足（万级档案 + 间接 JOIN 查询慢），可在 archive 表加冗余 `org_type`/`org_key` 字段做索引优化，但这是性能优化手段，不是权限模型的核心。

### 4.1 ltcshared — 共享层（第一阶段）

Section 2 已定义 6 个文件（LtcAuthScope / LtcRole / 4 个 Gateway），补充共享枚举：

```java
public enum LtcDocType {
    BASIC_INFO,           // 参保人员基本信息
    APPLY_MATERIAL,       // 失能评估申请材料
    BASIC_FORM,           // 《基本情况表》
    SUPERVISION_FORM,     // 《现场监督表》
    ASSESSMENT_RESULT,    // 失能评估结论
    SUGGESTION_LETTER,    // 《护理服务建议书》
    CARE_PLAN,            // 护理服务计划（含调整记录）
    SERVICE_RECORD,       // 服务执行记录
    INSPECTION_RESULT     // 监督抽查结果
}

public enum LtcTaskStatus {
    ASSIGNED, ACCEPTED, IN_PROGRESS, COMPLETED, RETURNED
}

public enum LtcPlanDraftStatus {
    SUBMITTED, UNDER_REVIEW, APPROVED, REJECTED, RESUBMITTED
}
```

**包依赖规则**：ltcshared 被其他 5 个新包依赖，自身只依赖 `common.*` 和 `domain.auth.*`。

### 4.2 ltcarchive — 全周期档案（第二阶段 Step 5）

对应缺口 B1，天津需求（五）全部 6 款。

**数据模型（V132，3 张表）**

```sql
CREATE TABLE ltc_archive (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    archive_no      VARCHAR(32)  NOT NULL UNIQUE,   -- TJ-LTC-YYYYMMDD-NNNN
    persona_key     VARCHAR(64)  NOT NULL,
    patient_name    VARCHAR(100) NOT NULL,
    id_card_masked  VARCHAR(22),                     -- 脱敏身份证号
    specialist_key  VARCHAR(64)  NOT NULL,
    status          VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE',
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_archive_persona (persona_key),
    INDEX idx_archive_specialist (specialist_key)
);

CREATE TABLE ltc_archive_document (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    archive_id      BIGINT       NOT NULL,
    doc_type        VARCHAR(30)  NOT NULL,            -- LtcDocType 枚举值
    doc_title       VARCHAR(200),
    doc_ref_id      BIGINT,                           -- 来源记录 ID（可选）
    doc_ref_table   VARCHAR(64),                      -- 来源表名（可选）
    storage_key     VARCHAR(256),                     -- ObjectStorageGateway key
    is_scan         BOOLEAN      NOT NULL DEFAULT FALSE,
    uploaded_by     VARCHAR(64),
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    UNIQUE idx_doc_dedup (archive_id, doc_type, doc_ref_id),  -- 防重复归档
    INDEX idx_doc_archive_type (archive_id, doc_type)          -- 复合索引
);

CREATE TABLE ltc_archive_event (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    archive_id      BIGINT       NOT NULL,
    event_type      VARCHAR(50)  NOT NULL,
    event_detail    TEXT,
    operator_key    VARCHAR(64)  NOT NULL,
    operator_name   VARCHAR(100),
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_event_archive (archive_id)
);
```

**核心逻辑**

| 功能 | 实现方式 |
|---|---|
| 档案自动建立 | 专员接收任务 → `LtcArchiveCreatedEvent` → ArchiveService 创建行+分配编号 |
| 编号规则 | `TJ-LTC-{YYYYMMDD}-{4位序号}`，日序列表 + 悲观锁分配（见下方） |
| 数据自动归集 | 各包完成操作 → Spring Event(AFTER_COMMIT) → ArchiveService 监听 → 插入 document 行 |
| 去重保护 | UNIQUE(archive_id, doc_type, doc_ref_id) 防 Event 重试导致重复 |
| 扫描件双轨 | is_scan=true，storage_key 指向 ObjectStorageGateway |
| 加密导出 | PDF 模板+密码加密，ObjectStorageGateway 临时存储后返回下载链接 |

> **v2.1 补充**：原设计使用 `当日 MAX+1` 分配编号，在批量指派/多专员并发接单/事务重试场景下会撞号。改为日序列表 + 悲观锁。

**档案编号并发安全方案**

辅助表（包含在 V132 migration 中）：

```sql
CREATE TABLE ltc_archive_sequence (
    seq_date    DATE NOT NULL PRIMARY KEY,
    seq_value   INT  NOT NULL DEFAULT 0,
    updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

分配逻辑：

```java
@Transactional(isolation = Isolation.READ_COMMITTED)
public String allocateArchiveNo(LocalDate date) {
    String dateStr = date.format(DateTimeFormatter.BASIC_ISO_DATE);

    // 悲观锁：SELECT FOR UPDATE，同一天的并发请求排队
    Integer seq = jdbcTemplate.queryForObject(
        "SELECT seq_value FROM ltc_archive_sequence WHERE seq_date = ? FOR UPDATE",
        Integer.class, date);

    if (seq == null) {
        jdbcTemplate.update(
            "INSERT INTO ltc_archive_sequence (seq_date, seq_value) VALUES (?, 1)", date);
        return "TJ-LTC-" + dateStr + "-0001";
    }

    jdbcTemplate.update(
        "UPDATE ltc_archive_sequence SET seq_value = seq_value + 1 WHERE seq_date = ?", date);
    return "TJ-LTC-" + dateStr + "-" + String.format("%04d", seq + 1);
}
```

**验收标准**：
- 并发测试：10 线程同时创建档案，无撞号失败
- 日期切换测试：23:59:59 和 00:00:01 创建的档案序号正确分属不同日期
- 性能测试：批量创建 100 档案耗时 < 5 秒

**API 端点**

```
GET    /ltc/archives                              — 列表（分页，支持 archiveNo/name/idCard 搜索）
GET    /ltc/archives/{archiveNo}                  — 详情
GET    /ltc/archives/{archiveNo}/documents        — 文档列表（分页，docType 过滤）
POST   /ltc/archives/{archiveNo}/documents/upload — 手动上传扫描件
GET    /ltc/archives/{archiveNo}/events           — 审计日志（分页）
POST   /ltc/archives/{archiveNo}/export           — 加密 PDF 导出
```

### 4.3 ltcsupervision — 评估监督（第二阶段 Step 6）

对应缺口 B7 + B3 + B4。覆盖需求（一）+（三）。

**数据模型（V133，3 张表）**

```sql
CREATE TABLE ltc_supervision_task (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    archive_no      VARCHAR(32)  NOT NULL,
    persona_key     VARCHAR(64)  NOT NULL,
    patient_name    VARCHAR(100) NOT NULL,
    assessment_id   BIGINT,
    supervisor_key  VARCHAR(64),                      -- 管理岗（指派人）
    specialist_key  VARCHAR(64)  NOT NULL,            -- 专员（执行人）
    status          VARCHAR(20)  NOT NULL DEFAULT 'ASSIGNED',
    assigned_at     DATETIME(6)  NOT NULL,
    accepted_at     DATETIME(6),
    sla_deadline    DATETIME(6),
    completed_at    DATETIME(6),
    source_system   VARCHAR(20)  DEFAULT 'LOCAL',
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_task_specialist (specialist_key, status),
    INDEX idx_task_archive (archive_no)
);

CREATE TABLE ltc_supervision_record (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    task_id         BIGINT       NOT NULL,
    form_type       VARCHAR(30)  NOT NULL,            -- BASIC_FORM / SUPERVISION_FORM
    form_data_json  TEXT         NOT NULL,
    signature_url   VARCHAR(256),
    submitted_by    VARCHAR(64)  NOT NULL,
    submitted_at    DATETIME(6)  NOT NULL,
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_record_task (task_id)
);

CREATE TABLE ltc_supervision_report (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    task_id         BIGINT       NOT NULL,
    archive_no      VARCHAR(32)  NOT NULL,
    report_pdf_key  VARCHAR(256),
    issues_json     TEXT,
    video_ref_ids   TEXT,
    generated_at    DATETIME(6)  NOT NULL,
    generated_by    VARCHAR(64)  NOT NULL,
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_report_archive (archive_no)
);
```

**状态机（领域方法封装）**

```
ASSIGNED → accept() → ACCEPTED → start() → IN_PROGRESS → complete() → COMPLETED
                                                         → returnTask() → RETURNED
```

每个领域方法验证前置状态，记录时间戳，产生 archive_event。

**API 端点**

```
POST   /ltc/supervision/tasks                      — 管理岗创建指派
GET    /ltc/supervision/tasks                      — 列表（分页，status/specialist 过滤）
PATCH  /ltc/supervision/tasks/{id}/accept           — 专员接收
PATCH  /ltc/supervision/tasks/{id}/start            — 开始监督
POST   /ltc/supervision/tasks/{id}/records          — 提交监督记录
POST   /ltc/supervision/tasks/{id}/report           — 生成报告
PATCH  /ltc/supervision/tasks/{id}/complete         — 完成
```

### 4.4 ltcvideo — 视频技术层（第二阶段 Step 7）

对应缺口 A1 + A2。覆盖需求（二）+（四）。

**数据模型（V134，3 张表）**

```sql
CREATE TABLE ltc_video_session (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    session_code    VARCHAR(64)  NOT NULL UNIQUE,
    assessment_id   BIGINT,
    archive_no      VARCHAR(32),
    assessor_key    VARCHAR(64)  NOT NULL,
    specialist_key  VARCHAR(64)  NOT NULL,
    org_key         VARCHAR(64),                      -- 评估机构（机构隔离关键字段）
    status          VARCHAR(20)  NOT NULL DEFAULT 'WAITING',
    started_at      DATETIME(6),
    ended_at        DATETIME(6),
    recording_key   VARCHAR(256),
    storage_bucket  VARCHAR(64)  DEFAULT 'ltc-video',
    duration_seconds INT,
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_session_specialist (specialist_key, status),
    INDEX idx_session_org (org_key),
    INDEX idx_session_archive (archive_no)
);

CREATE TABLE ltc_video_annotation (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    session_id      BIGINT       NOT NULL,
    timestamp_ms    BIGINT       NOT NULL,
    content         VARCHAR(500) NOT NULL,
    category        VARCHAR(20)  NOT NULL DEFAULT 'NOTE',  -- NOTE/VIOLATION/ISSUE
    annotated_by    VARCHAR(64)  NOT NULL,
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_annotation_session (session_id)
);

CREATE TABLE ltc_video_download_log (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    session_id      BIGINT       NOT NULL,
    downloaded_by   VARCHAR(64)  NOT NULL,
    download_purpose VARCHAR(200),
    ip_address      VARCHAR(45),
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_download_session (session_id)
);
```

**视频状态机（领域方法封装）**

```
WAITING → start() → LIVE → end() → ENDED → archive() → ARCHIVED
```

**视频存储生命周期**

| 阶段 | 存储位置 | 保留时长 |
|---|---|---|
| LIVE | 媒体服务器缓存 | 实时 |
| ENDED | ObjectStorageGateway 热存储（ltc-video bucket） | 不少于 24h（需求原文） |
| ARCHIVED | ObjectStorageGateway 冷存储（ltc-video-archive bucket） | 长期（需求原文：云端长期存储） |

ENDED → ARCHIVED 时 recording_key 更新为冷存储路径。定时任务扫描超 24h 仍为 ENDED 的 session 发告警。

**VideoGateway 交互**

```
评估人员 → VideoGateway.createRoom() → 系统返回 token → 双方 joinRoom()
    → 双向视频（专员 PC 多路分屏） → 专员添加标注(annotation)
    → endRoom() → 录制文件 → ObjectStorageGateway.upload()
    → 触发 LtcVideoEndedEvent(AFTER_COMMIT) → ArchiveService 归档
```

Mock 实现：生成假 roomId/token，前端播放预录制测试视频，验证分屏布局和标注功能。

**API 端点**

```
POST   /ltc/video/sessions                          — 发起视频
POST   /ltc/video/sessions/{id}/join                — 加入房间
GET    /ltc/video/sessions?status=LIVE               — 当前直播（多路监控）
POST   /ltc/video/sessions/{id}/annotations          — 添加标注
PATCH  /ltc/video/sessions/{id}/end                  — 结束
GET    /ltc/video/sessions                           — 历史检索（分页）
GET    /ltc/video/sessions/{id}/annotations           — 标注列表
GET    /ltc/video/sessions/{id}/playback-url          — 回放地址
POST   /ltc/video/sessions/{id}/download              — 下载（审计日志）
```

### 4.5 ltcplan — 护理计划管理（第三阶段 Step 9-11）

对应缺口 B2。覆盖需求（六）全部 3 大款。

**数据模型（V135，4 张表）**

```sql
CREATE TABLE ltc_suggestion_letter (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    archive_no      VARCHAR(32)  NOT NULL,
    persona_key     VARCHAR(64)  NOT NULL,
    expert_name     VARCHAR(100) NOT NULL,
    expert_org_key  VARCHAR(64),
    content_json    TEXT         NOT NULL,
    received_by     VARCHAR(64),
    received_at     DATETIME(6),
    status          VARCHAR(20)  NOT NULL DEFAULT 'PENDING',
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_letter_archive (archive_no)
);

CREATE TABLE ltc_plan_draft (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    archive_no      VARCHAR(32)  NOT NULL,
    persona_key     VARCHAR(64)  NOT NULL,
    org_key         VARCHAR(64)  NOT NULL,
    draft_version   INT          NOT NULL DEFAULT 1,
    plan_data_json  TEXT         NOT NULL,
    status          VARCHAR(20)  NOT NULL DEFAULT 'SUBMITTED',
    submitted_at    DATETIME(6)  NOT NULL,
    resubmit_deadline DATETIME(6),
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE idx_draft_version (archive_no, draft_version),     -- 版本唯一
    INDEX idx_draft_org (org_key, status)
);

CREATE TABLE ltc_plan_review (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    draft_id        BIGINT       NOT NULL,
    reviewer_key    VARCHAR(64)  NOT NULL,
    compliance_ok   BOOLEAN,
    match_ok        BOOLEAN,
    feasibility_ok  BOOLEAN,
    review_opinion  TEXT,
    signature_url   VARCHAR(256),
    result          VARCHAR(20)  NOT NULL,
    reject_reason   TEXT,
    reviewed_at     DATETIME(6)  NOT NULL,
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_review_draft (draft_id)
);

CREATE TABLE ltc_plan_adjustment (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    archive_no      VARCHAR(32)  NOT NULL,
    persona_key     VARCHAR(64)  NOT NULL,
    org_key         VARCHAR(64)  NOT NULL,
    reason          VARCHAR(500) NOT NULL,
    supporting_docs_json TEXT,
    adjusted_plan_json   TEXT     NOT NULL,
    status          VARCHAR(20)  NOT NULL DEFAULT 'SUBMITTED',
    submitted_at    DATETIME(6)  NOT NULL,
    review_deadline DATETIME(6),
    reviewed_at     DATETIME(6),
    reviewer_key    VARCHAR(64),
    review_opinion  TEXT,
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_adj_archive (archive_no),
    INDEX idx_adj_org (org_key, status)
);
```

**计划审核状态机（领域方法封装）**

```
SUBMITTED → startReview() → UNDER_REVIEW
    → approve() → APPROVED → 触发 LtcPlanApprovedEvent → 生成正式计划 + 推送 + 归档
    → reject(reason) → REJECTED → 设置 resubmit_deadline(+2工作日)
        → resubmit(newData) → RESUBMITTED(version+1) → startReview() → ...
```

**SLA 时效**：机构重提 2 工作日 + 专员审核调整 2 工作日，定时任务扫描超期发预警。

**API 端点**

```
-- 评估专家/机构
POST   /ltc/plan/suggestion-letters                  — 提交建议书
-- 服务机构
POST   /ltc/plan/drafts                              — 提交草案
POST   /ltc/plan/drafts/{id}/resubmit               — 重新提交
POST   /ltc/plan/adjustments                          — 提交调整申请
-- 专员
PATCH  /ltc/plan/suggestion-letters/{id}/acknowledge — 确认接收
GET    /ltc/plan/drafts?status=SUBMITTED              — 待审核（分页）
POST   /ltc/plan/drafts/{id}/review                   — 审核
GET    /ltc/plan/adjustments?status=SUBMITTED          — 待审核调整（分页）
POST   /ltc/plan/adjustments/{id}/review               — 调整审核
```

### 4.6 ltcinstitution — 机构端能力（第三阶段末尾）

对应缺口 B5（机构端）+ B6（效果监督闭环）。

**数据模型（V136，2 张表）**

```sql
CREATE TABLE ltc_institution (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    org_key         VARCHAR(64)  NOT NULL UNIQUE,     -- ASSESS-120-001 / CARE-120-001
    org_type        VARCHAR(20)  NOT NULL,            -- ASSESS_ORG / CARE_ORG
    name            VARCHAR(200) NOT NULL,
    address         VARCHAR(500),
    contact_phone   VARCHAR(20),
    license_no      VARCHAR(64),
    status          VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE',
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE ltc_rectification_order (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    org_key         VARCHAR(64)  NOT NULL,
    inspection_id   BIGINT,
    issue_summary   TEXT         NOT NULL,
    deadline        DATETIME(6)  NOT NULL,
    status          VARCHAR(20)  NOT NULL DEFAULT 'PENDING',
    feedback_json   TEXT,
    feedback_at     DATETIME(6),
    verified_by     VARCHAR(64),
    verified_at     DATETIME(6),
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_rect_org (org_key, status),
    INDEX idx_rect_deadline (deadline, status)
);
```

**org_key 生成规则**：`ASSESS-{3位区号}-{3位序号}` / `CARE-{3位区号}-{3位序号}`，SYS_ADMIN 注册时分配。

**机构数据来源分类（source_type）**

ltc_institution 表增加 `source_type` 字段：

| source_type | 含义 | 数据流向 |
|---|---|---|
| `INTERNAL` | 使用我方系统的机构 | 运营数据在本地 DB，通过 admin→doctor→caregiver 流程产生，ltc-admin 直接读取 |
| `EXTERNAL` | 不用我方系统的机构 | 运营数据通过 CSB 接口从天津核心业务系统拉取，缓存到本地供专员审核 |

**长护专员监管覆盖所有机构**（不论 INTERNAL/EXTERNAL），专员在 ltc-admin 看到的审核界面一致。差异仅在数据入口：
- INTERNAL 机构：草案直接写入 `ltc_plan_draft`，视频通过 VideoGateway 产生
- EXTERNAL 机构：草案和评估数据通过 CoreSystemGateway 查询接口同步到本地表

```sql
-- ltc_institution 表增加字段
source_type     VARCHAR(10)  NOT NULL DEFAULT 'INTERNAL',  -- INTERNAL / EXTERNAL
```

**API 端点**

```
-- 评估机构端
GET    /ltc/institution/assess/videos                — 本机构视频（分页，orgKey 强制过滤）
GET    /ltc/institution/assess/videos/{id}/playback  — 回放
POST   /ltc/institution/assess/videos/{id}/download  — 下载（审计）
-- 服务机构端
GET    /ltc/institution/care/drafts                  — 本机构草案（分页）
POST   /ltc/institution/care/drafts                  — 提交草案（转发 ltcplan）
GET    /ltc/institution/care/inspections             — 抽查结果
GET    /ltc/institution/care/rectifications           — 整改工单
PATCH  /ltc/institution/care/rectifications/{id}/feedback — 提交整改反馈
-- 管理员
POST   /ltc/institution/registry                     — 注册机构
GET    /ltc/institution/registry                     — 机构列表
PATCH  /ltc/institution/registry/{orgKey}            — 更新信息
```

### 4.7 包间依赖关系

```
ltcshared ←── ltcarchive
    ↑              ↑ (AFTER_COMMIT Event: 归档)
    │              │
    ├── ltcsupervision ──→ ltcvideo (视频 session)
    │              │
    │              ↓ (AFTER_COMMIT Event: 监督完成)
    ├── ltcplan ───→ ltcarchive (审核通过→归档)
    │       ↑
    │       │ (草案提交)
    └── ltcinstitution ──→ ltcplan (转发)
                   └──→ ltcvideo (视频查看)
```

**规则**：禁止循环依赖；禁止直接 import 对方 Repository，必须通过 Service 接口或 Spring Event(AFTER_COMMIT)。

### 4.8 新表总览

| Migration | 表名 | 所属包 | 量级 |
|---|---|---|---|
| V132 | ltc_archive | ltcarchive | 万级 |
| V132 | ltc_archive_document | ltcarchive | 十万级 |
| V132 | ltc_archive_event | ltcarchive | 十万级 |
| V133 | ltc_supervision_task | ltcsupervision | 万级 |
| V133 | ltc_supervision_record | ltcsupervision | 万级 |
| V133 | ltc_supervision_report | ltcsupervision | 万级 |
| V134 | ltc_video_session | ltcvideo | 万级 |
| V134 | ltc_video_annotation | ltcvideo | 十万级 |
| V134 | ltc_video_download_log | ltcvideo | 千级 |
| V135 | ltc_suggestion_letter | ltcplan | 万级 |
| V135 | ltc_plan_draft | ltcplan | 万级 |
| V135 | ltc_plan_review | ltcplan | 万级 |
| V135 | ltc_plan_adjustment | ltcplan | 千级 |
| V136 | ltc_institution | ltcinstitution | 百级 |
| V136 | ltc_rectification_order | ltcinstitution | 千级 |

共 **15 张新表**（+ 2 张辅助表：ltc_archive_sequence / ltc_ab_delegation），7 个天津专属 migration 文件（V130-V137，均在 `db/migration/tianjin/` 目录）。

---

## Section 5: 前端 ltc-admin 架构

> **定位**：ltc-admin 是**纯监管叠加层**，供长护专员/管理岗/管理员使用。日常运营（派单/评估/服务履约/参保人触达）走现有四端（admin/doctor/caregiver/patient），天津部署时全保留。ltc-admin 不承载运营功能，不替代现有端点。

### 5.1 入口文件结构

在现有多页面模式（`admin.html` / `doctor.html` / `caregiver.html`）基础上**新增**第五个入口：

```
frontend/
├── ltc-admin.html                  # 新增 HTML 入口（与 admin.html 同级）
├── ltc-admin/
│   ├── main.tsx                    # bootReactApp('ltc-admin-root', () => import('./App'))
│   ├── App.tsx                     # useHashRoute 页面切换（URL hash 路由，无 React Router）
│   ├── api.ts                      # 独立 API 层（token key: hgi_ltc_admin_token）
│   ├── components/
│   │   ├── LtcLayout.tsx           # 左侧导航+顶栏（独立于 admin/Layout）
│   │   └── ...shared UI imports    # 从 admin/components/ 引用纯 UI 组件
│   └── pages/
│       ├── supervision/            # 评估监督
│       ├── video/                  # 视频监控
│       ├── archive/                # 全周期档案
│       ├── plan/                   # 计划审核
│       ├── institution/            # 机构端视图
│       ├── config/                 # 配置页（复用 admin 配置页的 re-export）
│       └── system/                 # 用户管理/操作日志/机构注册
└── vite.config.ts                  # 加一行: 'ltc-admin': path.resolve(__dirname, 'ltc-admin.html')
```

**Vite 构建配置变更**（唯一改动）：

```ts
// vite.config.ts → build.rollupOptions.input
{
  main:        path.resolve(__dirname, 'index.html'),
  admin:       path.resolve(__dirname, 'admin.html'),
  doctor:      path.resolve(__dirname, 'doctor.html'),
  caregiver:   path.resolve(__dirname, 'caregiver.html'),
  preview:     path.resolve(__dirname, 'preview.html'),
  'ltc-admin': path.resolve(__dirname, 'ltc-admin.html'),  // 新增
}
```

### 5.2 页面清单与路由

#### URL Hash 路由方案

现有 admin 用 `useState` 页面切换，刷新丢失状态、无法深链接、浏览器后退无效。ltc-admin 天然是多角色多流程系统，改用 URL hash 路由：

```ts
// ltc-admin/hooks/useHashRoute.ts（~30 行，零依赖）
function useHashRoute(defaultPage: string) {
    const [page, setPage] = useState(() => {
        const hash = window.location.hash.slice(1);  // '#supervision-tasks' → 'supervision-tasks'
        return hash || defaultPage;
    });

    useEffect(() => {
        const onHash = () => setPage(window.location.hash.slice(1) || defaultPage);
        window.addEventListener('hashchange', onHash);
        return () => window.removeEventListener('hashchange', onHash);
    }, [defaultPage]);

    const navigate = useCallback((key: string) => {
        window.location.hash = key;
    }, []);

    return [page, navigate] as const;
}
```

**收益**：刷新保留页面、可深链接分享（`/ltc-admin.html#plan-review`）、浏览器后退正常、零依赖无框架引入。

按角色分区，用 `useHashRoute` 管理当前页面 key：

#### 专员工作台（SPECIALIST 默认视图）

| 页面 key | 页面组件 | 来源 | 说明 |
|---|---|---|---|
| `dashboard` | LtcDashboardPage | **新建** | 今日任务/待处理/SLA 预警概览 |
| `supervision-tasks` | LtcSupervisionTasksPage | **新建** | 监督任务列表+接收+开始+完成 |
| `video-monitor` | LtcVideoMonitorPage | **新建** | 多路实时视频分屏+标注面板 |
| `video-history` | LtcVideoHistoryPage | **新建** | 历史视频检索+回放+标注联动 |
| `supervision-forms` | LtcSupervisionFormsPage | **新建** | 基本情况表+现场监督表填写 |
| `archives` | LtcArchivesPage | **新建** | 全周期档案查询+详情+导出 |
| `plan-review` | LtcPlanReviewPage | **新建** | 建议书查阅+草案审核+退回+调整审核 |
| `inspection` | LtcInspectionPage | **新建** | 服务执行抽查+效果监督+月度报告 |
| `evidence-review` | LtcEvidenceReviewPage | **微调复用** admin/LtcReviewPage | 违规规则码复用+视频标注关联 |

#### 管理岗视图（SUPERVISOR）

| 页面 key | 页面组件 | 来源 | 说明 |
|---|---|---|---|
| `task-dispatch` | LtcTaskDispatchPage | **新建** | 向专员指派任务+工作量均衡视图 |
| `specialist-kpi` | LtcSpecialistKpiPage | **新建** | 专员绩效+培训考核 |
| `violation-handling` | LtcViolationPage | **新建** | 违规问题处理+舆情 |

#### 管理员视图（SYS_ADMIN）

| 页面 key | 页面组件 | 来源 | 说明 |
|---|---|---|---|
| `user-management` | LtcUserManagementPage | **新建** | 专员/管理岗增删+机构账号管理 |
| `institution-registry` | LtcInstitutionRegistryPage | **新建** | 机构注册+信息维护 |
| `operation-logs` | LtcOperationLogsPage | **新建** | 操作日志查询 |
| `risk-rules` | LtcRiskRulesPage | **直接复用** admin/LtcRiskRulesPage | 风险规则配置 |
| `kpi-rules` | LtcKpiRulesPage | **直接复用** admin/LtcKpiRulesPage | KPI 规则配置 |
| `service-items` | LtcServiceItemsPage | **直接复用** admin/LtcServiceItemsPage | 服务项目管理 |
| `sop-templates` | LtcSopTemplatesPage | **直接复用** admin/LtcSopTemplatesPage | SOP 模板管理 |
| `plan-templates` | LtcPlanTemplatesPage | **直接复用** admin/LtcPlanTemplatesPage | 计划模板配置 |
| `caregivers` | LtcCaregiversPage | **微调复用** admin/LtcCaregiversPage | +orgKey 筛选 |
| `caregiver-kpi` | LtcCaregiverKpiPage | **微调复用** admin/LtcKpiPage | +机构维度聚合 |

#### 机构端视图（ASSESS_ORG / CARE_ORG）

| 页面 key | 页面组件 | 来源 | 说明 |
|---|---|---|---|
| `org-videos` | LtcOrgVideosPage | **新建** | 本机构视频查看/检索/下载（评估机构） |
| `org-drafts` | LtcOrgDraftsPage | **新建** | 草案提交/审核反馈/抽查结果（服务机构） |
| `org-rectifications` | LtcOrgRectificationsPage | **新建** | 整改工单反馈（服务机构） |

**页面总计**：~23 个页面 key。其中新建 15 个，直接复用 5 个，微调复用 3 个。

### 5.3 导航结构（LtcLayout 侧边栏）

根据登录角色动态渲染导航组：

```
专员：  工作台 | 评估监督 | 视频监控 | 档案管理 | 计划审核 | 效果监督
管理岗：任务指派 | 专员绩效 | 违规处理 | (+ 专员全部菜单)
管理员：用户管理 | 机构管理 | 操作日志 | 系统配置(5个配置页) | 照护师管理
机构：  本机构视频 / 草案管理 / 整改反馈（按 orgType 区分显示）
```

**角色判断**：`LtcAuthScope.role` 从 JWT 解析，`LtcLayout` 根据 role 值决定显示哪些导航组。

### 5.4 API 层设计

`ltc-admin/api.ts` 复用 `admin/api.ts` 的 `adminRequest` / `adminRequestEnvelope` 模式，但独立维护：

```ts
// ltc-admin/api.ts
const LTC_TOKEN_KEY = 'hgi_ltc_admin_token';   // 独立 token key，不与 admin 冲突

async function ltcRequest<T>(path: string, options?: RequestInit): Promise<T> {
    // 同 adminRequest 模式，路径前缀为 /api/v1/ltc/...
}

// === 档案 ===
export const getArchives = (params: ArchiveQuery) => ltcRequest<Page<Archive>>('/ltc/archives?' + qs(params));
export const getArchiveDetail = (no: string) => ltcRequest<Archive>(`/ltc/archives/${no}`);
export const getArchiveDocuments = (no: string, params: PageQuery) => ltcRequest<Page<ArchiveDoc>>(...);

// === 视频 ===
export const getLiveSessions = () => ltcRequest<VideoSession[]>('/ltc/video/sessions?status=LIVE');
export const createVideoSession = (body: CreateSession) => ltcRequest<VideoSession>('/ltc/video/sessions', { method: 'POST', body: JSON.stringify(body) });

// === 监督 ===
export const getSupervisionTasks = (params: TaskQuery) => ltcRequest<Page<Task>>('/ltc/supervision/tasks?' + qs(params));

// === 计划 ===
export const getPendingDrafts = () => ltcRequest<Page<PlanDraft>>('/ltc/plan/drafts?status=SUBMITTED');
export const reviewDraft = (id: number, body: ReviewBody) => ltcRequest<PlanReview>(`/ltc/plan/drafts/${id}/review`, { method: 'POST', body: JSON.stringify(body) });

// ... 其余端点按 Section 4 API 清单逐一对应
```

**禁止**：从 `admin/api.ts` import 任何函数。ltc-admin 的 API 层完全独立。

### 5.5 组件共享策略

| 类别 | 来源 | 示例 |
|---|---|---|
| **纯 UI 组件** | 从 `admin/components/` import | 表格、Badge、状态标签、分页器、Modal 框架 |
| **业务逻辑组件** | 在 `ltc-admin/components/` 新建 | 视频分屏面板、标注时间轴、监督表模板、审核三维校验面板 |
| **复用页面** | 在 `ltc-admin/pages/config/` **thin wrapper** | 见 5.5.1 |

#### 5.5.1 配置页复用：Thin Wrapper + API Adapter（非直接 re-export）

5 个管理员配置页（RiskRules / KpiRules / ServiceItems / SopTemplates / PlanTemplates）不能直接 re-export。原因：这些页面内部调用 `admin/api.ts` 的函数，而 `admin/api.ts` 使用 `hgi_admin_token`。ltc-admin 使用独立 token key `hgi_ltc_admin_token`，直接 re-export 会导致 401 鉴权失败。

**正确方案**：将配置页重构为接受 API 函数作为 props 的纯组件，ltc-admin wrapper 注入 ltc-admin/api.ts 的函数：

```tsx
// 1. admin/pages/LtcRiskRulesPage.tsx 重构：提取纯组件
export function RiskRulesContent({ fetchRules, updateRule }: RiskRulesApi) { ... }
export default function LtcRiskRulesPage() {
    return <RiskRulesContent fetchRules={adminApi.getRiskRules} updateRule={adminApi.updateRiskRule} />;
}

// 2. ltc-admin/pages/config/LtcRiskRulesPage.tsx — thin wrapper
import { RiskRulesContent } from '../../../admin/pages/LtcRiskRulesPage';
import { getRiskRules, updateRiskRule } from '../../api';
export default function LtcRiskRulesPage() {
    return <RiskRulesContent fetchRules={getRiskRules} updateRule={updateRiskRule} />;
}
```

**工作量**：每个配置页 ~20 分钟重构（提取 props 接口 + 写 wrapper），5 页共 ~2h。比完全重写（5 x 4h）节省 90%。

### 5.6 评估人员便携端

天津需求要求评估人员在**便携终端**操作（发起视频通话+上传材料）。

**方案**：不单独建 App，而是在 `ltc-admin` 中用响应式布局 + 角色判断实现。

当 `role = ROLE_LTC_ASSESSOR` 登录时：
- LtcLayout 切换为移动端布局（底部导航栏替代侧边栏）
- 只显示 2 个页面：发起视频 + 上传材料
- API 走同一套 `ltc-admin/api.ts`
- 视频功能依赖设备摄像头（WebRTC getUserMedia）

**理由**：评估人员功能极简（只有 2 个操作），不值得独立入口。响应式布局成本远低于新建第六个 HTML entry。

### 5.8 视频页面状态管理

视频监控是 ltc-admin 最复杂的前端模块（多路实时流+标注时间轴+分屏布局）。状态管理通过独立 hooks 实现，不混入页面组件：

```ts
// ltc-admin/hooks/useVideoSessions.ts — 管理多路视频 session
function useVideoSessions() {
    const [sessions, setSessions] = useState<VideoSession[]>([]);
    const [activeSessions, setActiveSessions] = useState<Set<string>>(new Set());
    // 轮询 /ltc/video/sessions?status=LIVE
    // 管理分屏布局（1/4/9路切换）
    // 处理 session 生命周期（join/end/archive）
    return { sessions, activeSessions, joinSession, endSession, layoutMode, setLayoutMode };
}

// ltc-admin/hooks/useAnnotationTimeline.ts — 管理标注时间轴
function useAnnotationTimeline(sessionId: number) {
    const [annotations, setAnnotations] = useState<Annotation[]>([]);
    // CRUD 标注
    // 时间轴定位（标注↔视频进度联动）
    // 违规分类统计
    return { annotations, addAnnotation, seekToAnnotation, violationStats };
}
```

**设计原则**：
- 视频 session 管理和标注管理解耦，两个 hook 各自维护独立状态
- 页面组件（LtcVideoMonitorPage / LtcVideoHistoryPage）只负责布局和 hook 组合
- Phase 2 期间 hooks 操作 Mock 数据（假 session + 预录制视频），Phase 4 切换 Real SDK 时 hooks 内部逻辑变更，页面组件不变

---

## Section 6: CSB 接口适配层 + 剩余缺口

### 6.1 CoreSystemGateway 方法分组

天津接口标准 v1.0.7 共 54 个接口，去除 14 个结算（5.5 节不做），剩余 **40 个接口**需实现。

按模块分组为 CoreSystemGateway 的方法：

#### 5.1 待遇资格确认书（14 个接口）

```java
public interface CoreSystemGateway {
    // --- 5.1 待遇资格确认书（14个） ---
    BenefitCertDetail getBenefitCertDetail(String certId);           // 详情查看
    PersonInfo getPersonInfo(String personId);                        // 获取人员信息
    BenefitCert issueBenefitCert(IssueCertRequest req);              // 开具
    BenefitCert continueBenefitCert(String certId);                  // 接续
    void cancelContinuation(String certId);                           // 取消接续
    SettlementResult settleDischarge(String certId);                  // 出院结算
    void revokeBenefitCert(String certId);                            // 撤销
    byte[] downloadRegistrationForm(String certId);                   // 登记表下载
    String uploadAttachment(String certId, byte[] file);              // 上传附件
    Page<BenefitCert> downloadBenefitCertPage(PageQuery query);      // 下载分页数据
    BenefitCert supplementIssue1(SupplementRequest req);             // 补充开具-1
    BenefitCert supplementIssue2(SupplementRequest req);             // 补充开具-2
    BenefitCert supplementIssue3(SupplementRequest req);             // 补充开具-3
    BenefitCert supplementIssue4(SupplementRequest req);             // 补充开具-4

    // --- 5.2 服务计划及护理服务（9个） ---
    ServicePlan issueServicePlan(ServicePlanRequest req);            // 服务计划开具
    byte[] downloadServicePlan(String planId);                        // 服务计划下载
    void changeServiceFrequency(String planId, FreqChangeReq req);   // 变更频次
    Page<CareRecord> downloadInstitutionRecords(InstitutionQuery q); // 入住机构记录下载
    void uploadInstitutionRecord(CareRecord record);                 // 入住机构记录上传
    void uploadHomeVisitRecord(CareRecord record);                   // 机构上门记录上传
    Page<CareRecord> downloadHomeVisitRecords(HomeVisitQuery q);     // 机构上门记录下载
    CareRecordDetail downloadHomeVisitDetail(String recordId);       // 机构上门记录详情
    ServicePlan supplementIssuePlan(SupplementPlanReq req);          // 补开服务计划

    // --- 5.3 护理人员管理（6个） ---
    Page<NurseInfo> downloadNurseList(NurseQuery query);             // 护理人员下载
    Page<NurseInfo> downloadPublicPoolNurses(NurseQuery query);      // 公共池下载
    void transferNurseIn(String nurseId, String orgId);              // 转入
    NurseInfo addNurse(NurseCreateRequest req);                      // 新增
    void updateNurse(String nurseId, NurseUpdateRequest req);        // 变更
    void transferNurseOut(String nurseId);                            // 转出

    // --- 5.4 服务项目管理（1个） ---
    List<ServiceItemInfo> downloadServiceItems();                     // 服务项目信息下载

    // --- 5.6 票号段备案（3个） ---
    Page<InvoiceSegment> downloadInvoiceSegments(PageQuery query);   // 下载列表
    void uploadInvoiceSegment(InvoiceSegmentReq req);                // 上传
    void voidInvoiceSegment(String segmentId);                        // 作废

    // --- 5.7 Token获取（1个） ---
    String acquireToken(TokenRequest req);                            // 机构端获取token

    // --- 5.8 字典管理（1个） ---
    List<DictEntry> downloadDictionary();                             // 下载字典列表

    // --- 5.9 公共接口（5个） ---
    CurrentUser getCurrentUserInfo();                                 // 当前用户信息
    List<String> uploadMultipleFiles(List<byte[]> files);            // 多文件上传
    List<Region> getProvincesCitiesDistricts();                      // 省市区地址
    List<Street> getStreetList(String districtCode);                 // 街道列表
    List<District> getTianjinDistricts();                             // 天津行政区
}
```

### 6.2 CSB 协议适配器

天津核心业务系统使用 CSB（Cloud Service Bus）协议，本质是 POST JSON + Token 认证。

#### CsbTokenManager（线程安全 Token 管理）

```java
@Component
@Profile("tianjin")
public class CsbTokenManager {
    private final RestTemplate restTemplate;
    private final String tokenUrl;         // application-tianjin.yml → csb.token-url
    private final String clientId;
    private final String clientSecret;
    private final ReentrantLock refreshLock = new ReentrantLock();
    private volatile String cachedToken;
    private volatile Instant tokenExpiry;

    public String getToken() {
        if (cachedToken != null && Instant.now().isBefore(tokenExpiry.minusSeconds(30))) {
            return cachedToken;  // 有效且距过期>30s，直接返回
        }
        refreshLock.lock();
        try {
            // double-check：其他线程可能已刷新
            if (cachedToken != null && Instant.now().isBefore(tokenExpiry.minusSeconds(30))) {
                return cachedToken;
            }
            // 调 5.7 Token 接口
            TokenResponse resp = restTemplate.postForObject(tokenUrl, new TokenRequest(clientId, clientSecret), TokenResponse.class);
            cachedToken = resp.getAccessToken();
            tokenExpiry = Instant.now().plusSeconds(resp.getExpiresIn());
            return cachedToken;
        } finally {
            refreshLock.unlock();
        }
    }

    public void invalidate() {
        cachedToken = null;  // 401 时调用，强制下次刷新
    }
}
```

#### CsbCoreSystemGateway（含 401 自动重试）

```java
@Component
@Profile("tianjin")
public class CsbCoreSystemGateway implements CoreSystemGateway {

    private final String csbBaseUrl;      // 从 application-tianjin.yml 读取
    private final RestTemplate restTemplate;
    private final CsbTokenManager tokenManager;

    // 所有方法统一走 CSB POST JSON
    private <T> T csbPost(String interfaceCode, Object request, Class<T> responseType) {
        try {
            return doPost(interfaceCode, request, responseType);
        } catch (HttpClientErrorException.Unauthorized e) {
            // 401 → invalidate token → 重试一次
            tokenManager.invalidate();
            return doPost(interfaceCode, request, responseType);
        }
    }

    private <T> T doPost(String interfaceCode, Object request, Class<T> responseType) {
        HttpHeaders headers = new HttpHeaders();
        headers.set("Authorization", "Bearer " + tokenManager.getToken());
        headers.setContentType(MediaType.APPLICATION_JSON);
        // CSB 协议：POST to csbBaseUrl/{interfaceCode}
        ResponseEntity<CsbResponse<T>> resp = restTemplate.exchange(...);
        return resp.getBody().getData();
    }
}
```

### 6.3 Mock/Real 统一切换机制

> **v2.1 修订**：原设计使用 `@Profile("!tianjin")` 控制 Mock 注入，但这与"天津开发阶段也可用 Mock"矛盾——`!tianjin` 已将天津 profile 排除，天津 profile 下无法注入 Mock。改为 `@ConditionalOnProperty` 统一驱动，所有 4 个 Gateway 使用相同模式。

**统一注解模式**（适用于 CoreSystem / Video / ObjectStorage / Notification 全部 4 个 Gateway）：

```java
// Mock 实现 — 默认注入（matchIfMissing=true）
@Component
@ConditionalOnProperty(
    name = "ltc.gateway.csb.mode",
    havingValue = "mock",
    matchIfMissing = true   // 未配置时默认 Mock
)
public class MockCoreSystemGateway implements CoreSystemGateway {
    // 所有方法返回静态 Mock 数据
    // Mock 数据来源：种子数据（V131 中种入的参保人/机构信息）
}

// Real 实现 — 仅在显式配置 mode=real 时注入
@Component
@ConditionalOnProperty(
    name = "ltc.gateway.csb.mode",
    havingValue = "real"
)
@Profile("tianjin")   // Real 只在天津 profile 下有意义
public class CsbCoreSystemGateway implements CoreSystemGateway {
    // CSB 协议实现（见 6.2）
}
```

**统一配置**：

```yaml
# application.yml（默认，所有环境）— 不配置 = Mock（matchIfMissing=true）
# 无需显式声明

# application-tianjin.yml（天津开发环境）— 显式 Mock，便于意图表达
ltc:
  gateway:
    csb:            { mode: mock }
    video:          { mode: mock }
    object-storage: { mode: mock }
    notification:   { mode: mock }

# application-tianjin-prod.yml（天津生产环境）— 切换 Real
ltc:
  gateway:
    csb:            { mode: real }
    video:          { mode: trtc }        # 或 agora
    object-storage: { mode: minio }       # 或 aliyun-oss
    notification:   { mode: aliyun-sms }  # 或 tencent-sms
```

**验收标准**：
- 默认启动：4 个 Gateway 全部注入 Mock（matchIfMissing=true）
- tianjin profile + 未配置 mode：注入 Mock
- tianjin profile + mode=mock：注入 Mock
- tianjin profile + mode=real：注入 Real 实现
- 所有 4 个 Gateway 遵循相同模式，无特例

### 6.4 CSB 降级机制

CSB 接口对接属于第四阶段（W10-W12），第一至三阶段（W1-W9）完全使用 Mock 本地运行。即使在生产环境（第四阶段），CSB 不可用时本地监督工作流不中断：

| 接口类型 | CSB 可用 | CSB 不可用（降级） |
|---|---|---|
| **查询类**（下载人员信息/字典/服务项目） | 实时调用 | 返回本地缓存数据（定时同步） |
| **提交类**（上传记录/开具确认书） | 实时提交 | 本地保存 + 标记 `sync_status=PENDING`，恢复后自动重试 |

**实现要点**：
- 查询类接口增加本地缓存表（`ltc_csb_cache`），定时同步刷新
- 提交类接口记录 `sync_status` 字段（SYNCED / PENDING / FAILED），后台定时扫描重试
- CsbCoreSystemGateway 捕获连接超时/5xx，自动降级到缓存/队列模式
- 系统管理员可在操作日志页查看 CSB 同步状态

### 6.5 Mock DTO 对齐规则

MockCoreSystemGateway 返回的 DTO 必须与接口标准 v1.0.7 定义的字段结构一致，禁止自行编造字段。

**执行方式**：
- 每个 CSB DTO 类（如 `BenefitCertDetail`、`PersonInfo`）头部注释标注对应接口标准章节号
- Mock 数据的字段名、类型、枚举值必须与 v1.0.7 PDF 中的定义逐字段对齐
- 联调切换 Real 时，DTO 无需修改——只有 Gateway 实现切换

### 6.6 接口分批交付计划

| 批次 | 模块 | 接口数 | 优先级 | 依赖 |
|---|---|---|---|---|
| 批次 1 | 5.7 Token + 5.8 字典 + 5.9 公共 | 7 | 最先 | 无（基础能力） |
| 批次 2 | 5.1 待遇资格确认书 | 14 | 高 | Token 就绪 |
| 批次 3 | 5.2 服务计划及护理服务 | 9 | 高 | 待遇确认书就绪 |
| 批次 4 | 5.3 护理人员管理 | 6 | 中 | Token 就绪 |
| 批次 5 | 5.4 服务项目 + 5.6 票号段 | 4 | 低 | Token 就绪 |

每批次独立可测，Mock 先行，联调环境就绪后逐批切换为 Real。

### 6.7 AB 岗补位权限（缺口 A5）

天津需求（八）4："支持 AB 岗补位权限功能"。

**数据模型**

```sql
-- V137__ltc_ab_delegation.sql（db/migration/tianjin/）
CREATE TABLE ltc_ab_delegation (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    from_user_key   VARCHAR(64)  NOT NULL,           -- A 岗（委托人）
    to_user_key     VARCHAR(64)  NOT NULL,            -- B 岗（接管人）
    reason          VARCHAR(200) NOT NULL,            -- 请假/离职/其他
    delegated_roles TEXT         NOT NULL,            -- 委托的角色列表（JSON array）
    status          VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE',  -- ACTIVE / REVOKED / EXPIRED
    start_at        DATETIME(6)  NOT NULL,
    end_at          DATETIME(6),                      -- null = 无限期（离职场景）
    revoked_at      DATETIME(6),
    revoked_by      VARCHAR(64),
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_deleg_from (from_user_key, status),
    INDEX idx_deleg_to (to_user_key, status)
);
```

**实现逻辑**：
- B 岗登录时，`LtcAuthScope.from(auth)` 检查 `ltc_ab_delegation` 表是否有 ACTIVE 记录指向自己
- 如有，临时获得 A 岗的角色权限 + 档案访问权
- 档案操作记录中标注"代办"（operator_key = B, delegation_id = x）
- 管理员可随时收回（REVOKED），到期自动过期（EXPIRED）

**放在第三阶段末尾开发**（Section 3.7 Step 12 之后）——AB 岗是运营完善功能，不阻塞核心闭环。

### 6.8 非功能需求（缺口 D1-D4）

| 缺口 | 天津需求 | 实现方式 | 阶段 |
|---|---|---|---|
| D1 日常运维 | 运行监控+故障响应+备份+日志审查 | Spring Boot Actuator + 运维 SOP 文档 + MySQL 定时备份脚本 | 贯穿 |
| D2 软件升级 | 变更方案+测试验证+业务连续 | Flyway baseline 策略 + 灰度发布 SOP（已有框架） | 贯穿 |
| D3 培训支持 | 操作培训+操作手册+培训视频+交流群 | 非代码交付物，由项目团队编写 | 上线前 |
| D4 预留接口 | 医保平台/人社/卫健系统互联互通 | CoreSystemGateway 接口层已预留扩展点，新增 Gateway 即可 | 架构已支持 |

D1-D4 不产生新的代码包，通过运维 SOP + 培训材料 + 架构预留解决。

### 6.9 明确不在交付范围内的项

| 项 | 原因 |
|---|---|
| 费用结算引擎（A4） | 芹芹确认不做（2026-04-15） |
| 14 个 CSB 结算接口（5.5 节） | 同上 |
| `ltcsettlement` 包 | 不创建 |
| 多城市多租户 | 当前是单城市 profile 隔离，非 tenant 架构 |
| 消息队列基础设施 | Spring Event + AFTER_COMMIT 足够，不引入 Kafka/RabbitMQ |

---

## 交付总览

### 系统全景（天津部署）

```
运营主干（现有四端，全保留）                    监管叠加层（新增）
──────────────────────────                    ─────────────────
admin端（经办团队）                             ltc-admin端（长护专员/管理岗/管理员）
  ├ 派单/机构配置/KPI/规则                        ├ 视频监督/标注/回溯
  └ → 产生运营数据                                ├ 档案管理（双路归集）
doctor端（评估师）                                 ├ 计划审核（建议书/草案/退回/调整）
  ├ 上门评估/视频通话                              ├ 效果监督/抽查/月度报告
  └ → 评估结论入档                                 └ 机构端视图（评估机构视频/服务机构草案）
caregiver端（护理员）                                        ↕
  ├ 签到/服务/证据采集                             CSB 接口层（40 个，对接天津核心业务系统）
  └ → 履约数据入档                                   ├ 内部机构(INTERNAL)：本地DB直接读
patient端（参保人）                                    └ 外部机构(EXTERNAL)：CSB拉取→缓存
  ├ 确认服务/触达转化
  └ → 补充护理服务包收入
```

### 代码交付物

| 类别 | 数量 |
|---|---|
| 新建后端包 | 6 个（ltcshared/archive/supervision/video/plan/institution） |
| 新建数据库表 | 17 张（V130-V137，含 archive_sequence + ab_delegation） |
| 新建前端入口 | 1 个（ltc-admin.html，与现有四端并列） |
| 新建前端页面 | ~15 个（纯监管页面） |
| 复用前端页面 | 8 个（5 thin wrapper + 3 微调） |
| 现有四端 | 全保留，不做减法 |
| 修改现有后端文件 | ~8 个 |
| CSB 接口适配 | 40 个（5 批次分批交付） |
| Gateway 接口 | 4 个（Video/CoreSystem/ObjectStorage/Notification） |

### 开发阶段总览

| 阶段 | 周期 | 核心产出 | 验收标准 |
|---|---|---|---|
| 第一阶段：权限底座 | W1-W2 | 6 角色 + orgKey 隔离 + ArchUnit + 种子 | 天津 profile 启动 + **现有四端正常** + ltc-admin 角色登录 |
| 第二阶段：评估档案闭环 | W3-W6 | 档案+监督+视频+表单 | 管理岗指派→专员监督→视频标注→报告→归档 |
| 第三阶段：计划管理闭环 | W7-W9 | 建议书+审核+调整+效果监督+AB岗 | 建议书→草案→审核→退回→调整→月度报告 |
| 第四阶段：外围能力 | W10-W12 | Gateway Real 实现 + CSB 接口 5 批次 | Mock→Real 切换 + 联调通过 + **EXTERNAL 机构数据可审核** |

### 设计文档完成状态

| Section | 主题 | 状态 |
|---|---|---|
| 1 | 架构总览（A'方案） | 已审批 |
| 2 | 公共基建改造 | 已审批 |
| 3 | 现有模块改造边界+执行约束 | 已审批 |
| 4 | 新建包内部设计+执行约束 | 已审批 |
| 5 | 前端 ltc-admin 架构 | 已审批（含 hash 路由 / config wrapper / 视频 hooks） |
| 6 | CSB 接口+剩余缺口+交付总览 | 已审批（含 TokenManager / 降级机制 / DTO 对齐规则） |

---

## 修订日志

| 版本 | 日期 | 修订内容 |
|---|---|---|
| v1.0 | 2026-04-15 | Section 1-6 初稿 |
| v1.1 | 2026-04-15 | Section 5-6 审核反馈（hash 路由 / config wrapper / CSB TokenManager / 降级 / DTO 对齐） |
| v1.2 | 2026-04-15 | 架构定位修正（四端全保留 + ltc-admin 纯监管叠加 + 机构双数据源 INTERNAL/EXTERNAL） |
| **v2.1** | **2026-04-15** | **工程可执行性修订（团队审查反馈）**：① Flyway 命名 T→V + 目录隔离（2.2.2）② Gateway Mock/Real `@Profile`→`@ConditionalOnProperty` 统一 4 Gateway（6.3）③ ObjectStorageGateway `byte[]`→流式 + presigned URL（2.3.2）④ 档案角色访问矩阵 + Controller 硬检查（4.0.4）⑤ 档案编号日序列表 + 悲观锁（4.2）|
