# 天津长护险架构设计文档 — 关键问题总结

> **分析日期**: 2026-04-15  
> **源文档**: 差距分析 V3 + 架构设计文档  
> **评估结论**: ✅ 方向正确，约 70% 合理，但存在 5 个**设计级阻塞点**需要先修复

---

## 执行摘要

整体架构方向是正确的：
- ✅ 保留现有四端，ltc-admin 作为纯监管叠加层
- ✅ Gateway 抽象合理，外部依赖解耦
- ✅ 事件驱动归档，状态机封装
- ✅ 分阶段开发节奏清晰

但存在 **5 个设计级阻塞点**，不修复会导致：
- Migration 根本跑不起来
- 开发阶段无法用 Mock 联调
- 档案访问越权风险
- 并发撞号事故
- 视频播放 OOM

**建议**：先补 v2.1 版本，修复这 5 个问题后再进入开发。

---

## 🔴 P0 — 设计级阻塞（必须修复才能开发）

### 问题 1: Flyway Migration 命名方案不可执行

#### 现状设计

文档 2.2.2 节要求：
```
共享 schema → V 前缀（V120__users_add_org_fields.sql）
天津专属表 → T 前缀（T001__ltc_archive_tables.sql）
配置 → spring.flyway.locations 同时扫描两个目录
```

#### 核心矛盾

Flyway 默认只认**一套** versioned migration 前缀，文档没有说明如何同时兼容 `V` 和 `T`。

**最可能结果**：
- 天津专属 migration 根本不执行
- 或破坏现有 V 体系

#### 影响范围

- T001-T008 共 8 个天津专属 migration（16 张新表）
- V120（users 表加字段）需要在两个 profile 下都能执行

#### 修复方案（二选一）

**方案 A**：天津专属仍用 V 序号，通过目录隔离（推荐）

```
db/migration/V120__users_add_org_fields.sql        # 共享，所有 profile
db/migration/tianjin/V121__ltc_archive.sql         # 天津专属
db/migration/tianjin/V122__ltc_supervision.sql     # 天津专属
db/migration/tianjin/V123__ltc_video.sql           # 天津专属
db/migration/tianjin/V124__ltc_plan.sql            # 天津专属
db/migration/tianjin/V125__ltc_institution.sql     # 天津专属
db/migration/tianjin/V126__ltc_ab_delegation.sql   # 天津专属
db/migration/tianjin/V127__ltc_csb_cache.sql       # 天津专属
```

配置：
```yaml
# application.yml（默认）
spring:
  flyway:
    locations: classpath:db/migration

# application-tianjin.yml
spring:
  flyway:
    locations: classpath:db/migration,classpath:db/migration/tianjin
```

**方案 B**：引入两套 Flyway 实例

```java
@Configuration
public class MultiFlywayConfig {
    @Bean @Primary
    public Flyway flyway(DataSource ds) {
        return Flyway.configure()
            .locations("classpath:db/migration")
            .load(ds);
    }
    
    @Bean @Profile("tianjin")
    public Flyway tianjinFlyway(DataSource ds) {
        return Flyway.configure()
            .locations("classpath:db/migration/tianjin")
            .table("flyway_tianjin_history")  // 独立历史表
            .load(ds);
    }
}
```

#### 验收标准

- [ ] 默认 profile 启动：只执行 V120，天津表不存在
- [ ] tianjin profile 启动：V120 + V121-V127 都执行
- [ ] 两个 profile 分别启动：flyway_schema_history 无冲突
- [ ] 重复启动 tianjin profile：幂等，不重复执行

#### 预估工时

4 小时（修改 migration 文件名 + 配置 + 测试）

---

### 问题 2: CSB Mock/Real 切换机制自相矛盾

#### 现状设计

文档 6.3 节：
```java
@Component
@Profile("!tianjin")   // ← 排除天津 profile
public class MockCoreSystemGateway implements CoreSystemGateway {
    // 所有方法返回静态 Mock 数据
}
```

但 6.4 节又说：
> "即使在 tianjin profile 下，开发阶段也可通过 `application-tianjin-dev.yml` 覆盖为 Mock 实现"

#### 核心矛盾

`!tianjin` 已经把天津 profile 全排除了，后面又说天津 profile 下可用 Mock，无法同时成立。

#### 影响范围

- 第 4 阶段之前的所有开发（W1-W9）都需要在 tianjin profile 下用 Mock
- 如果照文档实现，tianjin profile 只能用 Real，无法联调
- CoreSystemGateway 不是唯一问题，其他 Gateway（Video/ObjectStorage/Notification）也会遇到

#### 修复方案

改用 property 驱动：

```java
// ltcshared/CoreSystemGateway.java（保持不变）
public interface CoreSystemGateway {
    // ... 40 个接口方法
}

// ltcshared/MockCoreSystemGateway.java
@Component
@ConditionalOnProperty(
    name = "ltc.gateway.csb.mode", 
    havingValue = "mock", 
    matchIfMissing = true  // 默认 Mock
)
public class MockCoreSystemGateway implements CoreSystemGateway {
    // 所有方法返回静态 Mock 数据
}

// ltcshared/CsbCoreSystemGateway.java
@Component
@ConditionalOnProperty(
    name = "ltc.gateway.csb.mode", 
    havingValue = "real"
)
@Profile("tianjin")  // Real 只在天津 profile 下有效
public class CsbCoreSystemGateway implements CoreSystemGateway {
    // CSB 协议实现
}
```

配置：
```yaml
# application.yml（默认，开发阶段）
ltc:
  gateway:
    csb:
      mode: mock  # 不配置也行，matchIfMissing=true

# application-tianjin-dev.yml（天津开发环境）
ltc:
  gateway:
    csb:
      mode: mock  # 显式声明 Mock

# application-tianjin-prod.yml（天津生产环境）
ltc:
  gateway:
    csb:
      mode: real
```

同样适用于其他 Gateway：
```yaml
ltc:
  gateway:
    video:
      mode: mock  # mock / trtc / agora
    object-storage:
      mode: mock  # mock / minio / aliyun-oss
    notification:
      mode: mock  # mock / aliyun-sms / tencent-sms
```

#### 验收标准

- [ ] 默认启动：注入 Mock（matchIfMissing=true）
- [ ] tianjin profile + 未配置 mode：注入 Mock
- [ ] tianjin profile + mode=mock：注入 Mock
- [ ] tianjin profile + mode=real：注入 CsbCoreSystemGateway
- [ ] 所有 Gateway（Video/ObjectStorage/Notification）统一使用此模式

#### 预估工时

2 小时（修改 @ConditionalOnProperty + 配置 + 测试）

---

### 问题 3: 档案访问隔离模型有权限泄漏风险

#### 现状设计

文档 4.0.4 节说明：
```
ltc_archive 表：无 orgKey
访问路径：机构用户通过 video/plan 间接访问档案，不直接查 archive 端点
```

但同时定义了通用 API（4.2 节）：
```
GET    /ltc/archives              — 列表（分页）
GET    /ltc/archives/{archiveNo}  — 详情
GET    /ltc/archives/{archiveNo}/documents  — 文档列表
POST   /ltc/archives/{archiveNo}/export    — 导出
```

#### 核心矛盾

- 表设计刻意不存 orgKey，想通过"间接访问"实现隔离
- 但 API 暴露了直接按 archiveNo 查详情的入口
- 如果控制器没有非常硬的角色封禁，机构角色会绕过间接路径

#### 影响范围

- 评估机构（ASSESS_ORG）可能查到其他机构的档案
- 服务机构（CARE_ORG）可能越权访问非本机构参保人档案
- 后续新增查询/导出/搜索功能时容易遗漏权限检查
- 审计日志无法追踪"谁通过什么路径访问了档案"

#### 修复方案（三选一）

**方案 A**：在 archive 表加冗余字段（最简单）

```sql
ALTER TABLE ltc_archive ADD COLUMN org_type VARCHAR(20);
ALTER TABLE ltc_archive ADD COLUMN org_key VARCHAR(64);
ALTER TABLE ltc_archive ADD INDEX idx_archive_org (org_type, org_key);

-- 创建档案时从关联表复制
INSERT INTO ltc_archive (archive_no, org_type, org_key, ...)
SELECT ..., v.org_type, v.org_key, ...
FROM ltc_supervision_task t
JOIN ltc_video_session v ON t.assessment_id = v.assessment_id
WHERE t.id = ?;
```

Repository 层：
```java
// 机构角色自动过滤
Page<LtcArchive> findByOrgTypeAndOrgKey(String orgType, String orgKey, Pageable pageable);

// 全局角色查全量
Page<LtcArchive> findAll(Pageable pageable);
```

Service 层：
```java
public Page<LtcArchive> queryArchives(LtcAuthScope scope, ArchiveQuery query) {
    if (scope.isInstitutionUser()) {
        scope.requireOrgKey();
        return repository.findByOrgTypeAndOrgKey(
            scope.getOrgType(), 
            scope.getOrgKey(), 
            query.toPageable()
        );
    } else {
        scope.requireGlobalRole();
        return repository.findAll(query.toPageable());
    }
}
```

**方案 B**：硬编码角色访问矩阵（无需改表）

```java
@RestController
@RequestMapping("/ltc/archives")
public class LtcArchiveController {
    
    @GetMapping
    public Page<ArchiveListItem> list(ArchiveQuery query) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        
        // 列表页：机构角色只能看本机构相关的档案
        if (scope.isInstitutionUser()) {
            scope.requireOrgKey();
            // 通过 orgKey 过滤关联的 video/plan，再反查 archive
            return archiveService.findByOrgKey(scope.getOrgKey(), query);
        }
        
        // 全局角色可查全量
        scope.requireGlobalRole();
        return archiveService.findAll(query);
    }
    
    @GetMapping("/{archiveNo}")
    public ArchiveDetail getDetail(@PathVariable String archiveNo) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        
        // 详情页：硬规则 — 只有专员/管理员可直查
        scope.requireGlobalRole();  // 机构角色抛 403
        
        // 机构角色必须通过间接路径：
        // ASSESS_ORG → /ltc/institution/assess/videos?archiveNo=xxx
        // CARE_ORG → /ltc/institution/care/drafts?archiveNo=xxx
        return archiveService.getDetail(archiveNo);
    }
    
    @PostMapping("/{archiveNo}/export")
    public String export(@PathVariable String archiveNo) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        
        // 导出：只有管理员可操作
        scope.requireRole(LtcRole.LTC_SYS_ADMIN);
        
        return archiveService.generateEncryptedPdf(archiveNo);
    }
}
```

在文档中补充**角色访问矩阵**：

| 操作 | SPECIALIST | SUPERVISOR | SYS_ADMIN | ASSESS_ORG | CARE_ORG |
|---|---|---|---|---|---|
| 列表查询 | ✅ 全量 | ✅ 全量 | ✅ 全量 | ✅ 本机构 | ✅ 本机构 |
| 详情查看 | ✅ 全量 | ✅ 全量 | ✅ 全量 | ❌ 禁止 | ❌ 禁止 |
| 文档下载 | ✅ 全量 | ✅ 全量 | ✅ 全量 | ⚠️ 间接 | ⚠️ 间接 |
| PDF 导出 | ❌ 禁止 | ❌ 禁止 | ✅ 允许 | ❌ 禁止 | ❌ 禁止 |

**方案 C**：建访问裁剪表（复杂度高，不推荐）

```sql
CREATE TABLE ltc_archive_access (
    archive_id BIGINT NOT NULL,
    org_key VARCHAR(64) NOT NULL,
    access_type VARCHAR(20) NOT NULL,  -- READ/EXPORT
    granted_by VARCHAR(64),
    granted_at TIMESTAMP,
    PRIMARY KEY (archive_id, org_key, access_type)
);

-- 归档事件触发时自动写入访问权限
INSERT INTO ltc_archive_access (archive_id, org_key, access_type)
SELECT ?, v.org_key, 'READ'
FROM ltc_video_session v
WHERE v.assessment_id = ?;
```

#### 验收标准

- [ ] 机构角色调用 `/ltc/archives/{archiveNo}` 返回 403
- [ ] 机构角色通过 `/ltc/institution/assess/videos?archiveNo=xxx` 间接访问成功
- [ ] 专员/管理员可直查所有档案
- [ ] 新增查询/导出功能时不遗漏权限检查
- [ ] 审计日志记录所有访问操作

#### 预估工时

- 方案 A：4 小时（加字段 + 数据迁移 + Repository）
- 方案 B：6 小时（控制器权限检查 + 文档 + 测试）
- 方案 C：10 小时（建表 + 事件触发 + 查询逻辑）

**推荐**：方案 A（简单直接）

---

## 🟡 P1 — 高风险问题（建议修复）

### 问题 4: 档案编号生成规则有并发撞号风险

#### 现状设计

文档 4.2 节：
```
编号规则：TJ-LTC-{YYYYMMDD}-{4位序号}
生成方式：当日 MAX + 1
```

实现思路：
```java
String today = LocalDate.now().format(DateTimeFormatter.BASIC_ISO_DATE);
int max = repository.findMaxNoByDate("TJ-LTC-" + today);
String newNo = "TJ-LTC-" + today + "-" + String.format("%04d", max + 1);
```

#### 核心问题

**并发场景**：
- 管理岗批量指派任务（一次指派 100 个）
- 多个专员同时接收任务（事件并发触发）
- AFTER_COMMIT + Retry 失败重试

**风险**：
- 数据库唯一键 `UNIQUE(archive_no)` 只能让你失败，不能保证成功
- 高并发下会随机抛 `DuplicateKeyException`
- 事务重试时会反复撞号，最终导致任务创建失败

#### 修复方案（三选一）

**方案 A**：独立的日序列表 + 悲观锁（推荐）

```sql
CREATE TABLE ltc_archive_sequence (
    seq_date DATE NOT NULL PRIMARY KEY,
    seq_value INT NOT NULL DEFAULT 0,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

Service 实现：
```java
@Transactional(isolation = Isolation.READ_COMMITTED)
public String allocateArchiveNo(LocalDate date) {
    String dateStr = date.format(DateTimeFormatter.BASIC_ISO_DATE);
    
    // 悲观锁：SELECT FOR UPDATE
    Integer seq = jdbcTemplate.queryForObject(
        "SELECT seq_value FROM ltc_archive_sequence WHERE seq_date = ? FOR UPDATE",
        Integer.class, date
    );
    
    if (seq == null) {
        // 首次创建
        jdbcTemplate.update(
            "INSERT INTO ltc_archive_sequence (seq_date, seq_value) VALUES (?, 1)",
            date
        );
        return "TJ-LTC-" + dateStr + "-0001";
    }
    
    // 更新序号
    jdbcTemplate.update(
        "UPDATE ltc_archive_sequence SET seq_value = seq_value + 1 WHERE seq_date = ?",
        date
    );
    
    return "TJ-LTC-" + dateStr + "-" + String.format("%04d", seq + 1);
}
```

**方案 B**：数据库 Sequence + Date Bucket

MySQL 8.0+ 支持 Sequence：
```sql
CREATE SEQUENCE ltc_archive_seq START WITH 1 INCREMENT BY 1;
```

应用层分配：
```java
public String allocateArchiveNo(LocalDate date) {
    // 全局序号
    long globalSeq = sequenceRepository.nextValue();
    
    // 按日期分桶：取模后作为当日序号
    int dailySeq = (int) (globalSeq % 10000);
    
    // 防止跨日重置
    LocalDate lastDate = repository.findLatestDate();
    if (!date.equals(lastDate)) {
        dailySeq = 1;  // 新的一天，重置
    }
    
    return "TJ-LTC-" + date.format(BASIC_ISO_DATE) + "-" + String.format("%04d", dailySeq);
}
```

**问题**：全球序号可能会溢出，需要定期重置策略。

**方案 C**：乐观重试策略

```java
@Transactional
public String allocateArchiveNo(LocalDate date) {
    String prefix = "TJ-LTC-" + date.format(DateTimeFormatter.BASIC_ISO_DATE);
    
    for (int i = 0; i < 3; i++) {  // 最多重试 3 次
        int max = repository.findMaxNoByDate(prefix);
        String newNo = prefix + "-" + String.format("%04d", max + 1);
        
        try {
            LtcArchive archive = new LtcArchive();
            archive.setArchiveNo(newNo);
            // ... 其他字段
            repository.save(archive);
            return newNo;  // 成功
        } catch (DuplicateKeyException e) {
            // 重试
            log.warn("档案编号冲突: {}, 重试 {}/3", newNo, i + 1);
        }
    }
    
    throw new ConcurrentAllocationException("档案编号分配失败，已达最大重试次数");
}
```

#### 验收标准

- [ ] 并发测试：10 个线程同时创建档案，无撞号失败
- [ ] 日期切换测试：23:59:59 和 00:00:01 创建的档案序号正确
- [ ] 重试测试：唯一键冲突后能自动重试成功
- [ ] 性能测试：批量创建 100 个档案耗时 < 5 秒

#### 预估工时

- 方案 A：4 小时（建表 + Service + 测试）
- 方案 B：6 小时（Sequence + 分桶逻辑 + 边界情况）
- 方案 C：3 小时（重试逻辑 + 测试）

**推荐**：方案 A（最可靠）

---

### 问题 5: 对象存储抽象不适合大文件

#### 现状设计

文档 2.3.2 节：
```java
public interface ObjectStorageGateway {
    String upload(String bucket, String objectKey, byte[] data);
    byte[] download(String bucket, String objectKey);
    void delete(String bucket, String objectKey);
}
```

#### 核心问题

**视频文件特点**：
- 单个文件几十 MB 到数百 MB
- 需要支持断点续传
- 需要支持浏览器直接播放
- 并发回放场景常见

**`byte[]` 的问题**：
- 把整个文件加载到内存，并发时会 OOM
- 无法支持范围请求（HTTP 206）
- 无法生成带时效的访问 URL
- 无法支持浏览器直接播放（需要代理转发，占用带宽）

#### 影响范围

- 视频回放接口会占用大量内存
- 并发 10 路回放可能占用数 GB 内存
- 无法利用 CDN 加速
- 服务器带宽成为瓶颈

#### 修复方案

**重构 Gateway 接口**：

```java
public interface ObjectStorageGateway {
    
    /**
     * 上传文件（流式）
     * @return 文件的唯一标识符（objectKey）
     */
    String upload(String bucket, String objectKey, InputStream content, long size);
    
    /**
     * 下载文件（流式）
     */
    InputStream download(String bucket, String objectKey);
    
    /**
     * 生成带签名的访问 URL（推荐）
     * @param URL 有效期
     * @return URL，如 https://cdn.example.com/videos/xxx?signature=yyy&expires=zzz
     */
    String generatePresignedUrl(String bucket, String objectKey, Duration ttl);
    
    /**
     * 删除文件
     */
    void delete(String bucket, String objectKey);
    
    /**
     * 获取文件元数据
     */
    ObjectMetadata getMetadata(String bucket, String objectKey);
    
    /**
     * 文件元数据
     */
    @Data
    class ObjectMetadata {
        private long size;
        private String contentType;
        private Instant lastModified;
        private String etag;
    }
}
```

**Mock 实现**：
```java
@Component
@ConditionalOnProperty(name = "ltc.gateway.object-storage.mode", havingValue = "mock", matchIfMissing = true)
public class MockObjectStorageGateway implements ObjectStorageGateway {
    
    private final Path storageDir = Paths.get("target/ltc-storage");
    
    @Override
    public String upload(String bucket, String objectKey, InputStream content, long size) {
        Path file = storageDir.resolve(bucket).resolve(objectKey);
        Files.createDirectories(file.getParent());
        Files.copy(content, file, StandardCopyOption.REPLACE_EXISTING);
        return objectKey;
    }
    
    @Override
    public String generatePresignedUrl(String bucket, String objectKey, Duration ttl) {
        // Mock 返回本地 URL
        return "http://localhost:8080/mock-storage/" + bucket + "/" + objectKey;
    }
    
    @Override
    public InputStream download(String bucket, String objectKey) {
        Path file = storageDir.resolve(bucket).resolve(objectKey);
        return Files.newInputStream(file);
    }
    
    // ... 其他方法
}
```

**MinIO 实现**：
```java
@Component
@ConditionalOnProperty(name = "ltc.gateway.object-storage.mode", havingValue = "minio")
public class MinioObjectStorageGateway implements ObjectStorageGateway {
    
    private final MinioClient minioClient;
    
    @Override
    public String generatePresignedUrl(String bucket, String objectKey, Duration ttl) {
        return minioClient.getPresignedObjectUrl(
            GetPresignedObjectUrlArgs.builder()
                .bucket(bucket)
                .object(objectKey)
                .expiry((int) ttl.getSeconds())
                .method(Method.GET)
                .build()
        );
    }
    
    @Override
    public InputStream download(String bucket, String objectKey) {
        return minioClient.getObject(
            GetObjectArgs.builder()
                .bucket(bucket)
                .object(objectKey)
                .build()
        );
    }
    
    // ... 其他方法
}
```

**视频回放 API 改为**：
```java
@RestController
@RequestMapping("/ltc/video/sessions")
public class LtcVideoController {
    
    @GetMapping("/{id}/playback-url")
    public PlaybackUrl getPlaybackUrl(@PathVariable Long id) {
        VideoSession session = sessionRepository.findById(id)
            .orElseThrow();
        
        // 不直接返回视频流，而是签名 URL
        String url = objectStorage.generatePresignedUrl(
            session.getStorageBucket(), 
            session.getRecordingKey(), 
            Duration.ofHours(2)  // 2 小时有效
        );
        
        return new PlaybackUrl(
            url,
            Instant.now().plus(2, ChronoUnit.HOURS),
            session.getDurationSeconds()
        );
    }
    
    @GetMapping("/{id}/download")
    public void download(@PathVariable Long id, HttpServletResponse response) {
        VideoSession session = sessionRepository.findById(id)
            .orElseThrow();
        
        // 记录下载日志
        downloadLogService.record(session.getId(), ...);
        
        // 流式下载
        try (InputStream in = objectStorage.download(
                session.getStorageBucket(), 
                session.getRecordingKey()
            )) {
            response.setContentType("video/mp4");
            response.setHeader("Content-Disposition", 
                "attachment; filename=\"" + session.getSessionCode() + ".mp4\"");
            in.transferTo(response.getOutputStream());
        }
    }
    
    @Data
    @AllArgsConstructor
    static class PlaybackUrl {
        private String url;
        private Instant expiresAt;
        private Integer durationSeconds;
    }
}
```

**配置**：
```yaml
# application-tianjin-dev.yml
ltc:
  gateway:
    object-storage:
      mode: mock  # 本地文件系统

# application-tianjin-prod.yml
ltc:
  gateway:
    object-storage:
      mode: minio  # 或 aliyun-oss
      minio:
        endpoint: https://minio.example.com
        access-key: ${MINIO_ACCESS_KEY}
        secret-key: ${MINIO_SECRET_KEY}
```

#### 验收标准

- [ ] 上传 100MB 测试视频不 OOM
- [ ] 生成签名 URL 可直接在浏览器播放
- [ ] 并发 10 路回放内存占用稳定
- [ ] 支持断点续传（HTTP 206）
- [ ] 下载时记录审计日志

#### 预估工时

6 小时（重构接口 + Mock 实现 + MinIO 实现 + 视频播放器适配）

---

## ✅ 设计亮点（值得保留）

以下设计决策是正确的，建议保留：

### 1. 架构定位清晰

- ltc-admin 是纯监管叠加层，不替代现有四端
- 现有四端（admin/doctor/caregiver/patient）天津部署时全保留
- 只做加法，不做减法（2.1.5 节）

### 2. Gateway 抽象合理

- VideoGateway：视频接入/存储/回放
- CoreSystemGateway：CSB 接口
- ObjectStorageGateway：对象存储
- NotificationGateway：短信/系统消息

外部依赖完全解耦，Mock 先行，Real 后续替换。

### 3. 事件驱动归档

```java
@TransactionalEventListener(phase = AFTER_COMMIT)
+ Spring Retry（3 次指数退避）
```

确保业务事务提交后再触发归档写入，防止半归档状态。

### 4. 状态机封装

```java
// 禁止直接 setStatus
@Setter(AccessLevel.NONE)
private String status;

// 强制用领域方法
public void accept() { 
    if (!"ASSIGNED".equals(this.status)) throw new IllegalStateException();
    this.status = "ACCEPTED";
    this.acceptedAt = LocalDateTime.now();
    publishEvent(new TaskAcceptedEvent(this));
}
```

### 5. 分阶段开发

W1-W12 循序渐进，每阶段有明确验收标准：
- 第一阶段：权限底座
- 第二阶段：评估档案闭环
- 第三阶段：计划管理闭环
- 第四阶段：外围能力

### 6. CSB 降级机制

- 查询类：本地缓存
- 提交类：队列 + 重试
- 外部依赖不影响核心流程

### 7. 配置页 Thin Wrapper

避免重复代码，只注入 API adapter：
```tsx
<RiskRulesContent 
  fetchRules={getRiskRules}  // ltc-admin 的 API
  updateRule={updateRule}
/>
```

---

## 📋 可执行修订清单

### P0 — 开发前必须修复（阻塞）

| # | 问题 | 修复方案 | 责任人 | 预估工时 | 验收标准 |
|---|---|---|---|---|---|
| 1 | Flyway T 前缀不可执行 | 改用 V 序号 + 目录隔离（方案 A） | 后端 Lead | 4h | tianjin profile 启动成功 |
| 2 | CSB Mock/Real 矛盾 | 改用 `@ConditionalOnProperty` | 后端 Lead | 2h | tianjin profile 能注入 Mock |
| 3 | 档案访问权限泄漏 | 加冗余字段（方案 A） | 后端 + DBA | 4h | 机构角色直查返回 403 |

**小计**：10 小时，约 1.5 个工作日

### P1 — 第一阶段修复（W1-W2）

| # | 问题 | 修复方案 | 责任人 | 预估工时 | 验收标准 |
|---|---|---|---|---|---|
| 4 | 档案编号并发风险 | 日序列表悲观锁（方案 A） | 后端 | 4h | 并发测试无撞号 |
| 5 | 对象存储不适合大文件 | 改流式 + presigned URL | 后端 | 6h | 100MB 视频不 OOM |

**小计**：10 小时，约 1.5 个工作日

### P2 — 后续优化（W3+）

| # | 优化项 | 说明 | 预估工时 |
|---|---|---|---|
| 6 | 前端 hash 路由改为 History API | URL 更美观，支持浏览器前进后退 | 4h |
| 7 | 配置页 Thin Wrapper 工作量验证 | 抽样重构一个复杂页面 | 4h |
| 8 | AB 岗权限撤销流程完善 | A 岗销户后 B 岗权限自动失效 | 6h |
| 9 | 非功能需求补充量化指标 | 备份频率、故障响应时间等 | 2h |

**小计**：16 小时，约 2 个工作日

---

## 🎯 总体评估

### 方向正确性：✅

- 保留现有四端，叠加监管层
- Gateway 隔离外部依赖
- 事件驱动归档，状态机封装
- 分阶段开发节奏清晰

### 可落地性：⚠️ 70%

**5 个设计级阻塞点不修复，会导致**：
- Migration 根本跑不起来
- 开发阶段无法用 Mock 联调
- 档案访问越权风险
- 并发撞号事故
- 视频播放 OOM

### 建议

1. **立即修复 P0 问题**（1.5 个工作日）
2. **发布架构设计 v2.1 版本**
3. **再进入开发**，按照 Section 3.7 的四阶段顺序执行
4. **每个 P0 问题修复后**，写一条启动/集成测试用例作为门禁

---

## 附录：详细代码示例

### A. Flyway 配置完整示例

**目录结构**：
```
db/migration/
├── V120__users_add_org_fields.sql           # 共享，所有 profile
└── tianjin/
    ├── V121__ltc_archive_tables.sql         # 天津专属
    ├── V122__ltc_supervision_tables.sql
    ├── V123__ltc_video_tables.sql
    ├── V124__ltc_plan_tables.sql
    ├── V125__ltc_institution_tables.sql
    ├── V126__ltc_ab_delegation_table.sql
    └── V127__ltc_csb_cache_table.sql
```

**配置文件**：
```yaml
# application.yml
spring:
  flyway:
    locations: classpath:db/migration
    enabled: true

# application-tianjin.yml
spring:
  flyway:
    locations: classpath:db/migration,classpath:db/migration/tianjin
```

**验证脚本**：
```bash
# 默认 profile
./gradlew bootRun
# 预期：只执行 V120，天津表不存在

# 天津 profile
./gradlew bootRun --args='--spring.profiles.active=tianjin'
# 预期：V120 + V121-V127 都执行

# 检查表
mysql -u root -p -e "USE hgi; SHOW TABLES LIKE 'ltc_%';"
```

### B. Gateway 统一切换机制

**所有 Gateway 统一配置**：
```yaml
ltc:
  gateway:
    csb:
      mode: mock              # mock / real
    video:
      mode: mock              # mock / trtc / agora
    object-storage:
      mode: mock              # mock / minio / aliyun-oss
    notification:
      mode: mock              # mock / aliyun-sms / tencent-sms
```

**所有 Gateway 统一注解**：
```java
@Component
@ConditionalOnProperty(name = "ltc.gateway.xxx.mode", havingValue = "mock", matchIfMissing = true)
public class MockXxxGateway implements XxxGateway { ... }

@Component
@ConditionalOnProperty(name = "ltc.gateway.xxx.mode", havingValue = "real")
public class RealXxxGateway implements XxxGateway { ... }
```

### C. 档案访问权限检查

**LtcAuthScope 扩展**：
```java
public class LtcAuthScope {
    // ... 现有字段
    
    public void requireArchiveAccess(String archiveNo) {
        if (isInstitutionUser()) {
            throw new ForbiddenException("机构角色不能直接访问档案，请通过视频/草案页面间接访问");
        }
        requireGlobalRole();
    }
    
    public void requireArchiveExport() {
        if (!role.equals(LtcRole.LTC_SYS_ADMIN)) {
            throw new ForbiddenException("只有管理员可以导出档案");
        }
    }
}
```

**控制器使用**：
```java
@GetMapping("/{archiveNo}")
public ArchiveDetail getArchive(@PathVariable String archiveNo) {
    LtcAuthScope scope = LtcAuthScope.from(auth);
    scope.requireArchiveAccess(archiveNo);  // 硬检查
    return archiveService.getDetail(archiveNo);
}

@PostMapping("/{archiveNo}/export")
public String exportArchive(@PathVariable String archiveNo) {
    LtcAuthScope scope = LtcAuthScope.from(auth);
    scope.requireArchiveExport();  // 硬检查
    return archiveService.exportPdf(archiveNo);
}
```

---

**文档版本**：v1.0  
**最后更新**：2026-04-15  
**下次评审**：P0 问题修复后
