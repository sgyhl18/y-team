# 天津长护险 Phase 2：档案 + 监督 + 视频骨架 — 实施计划（v2）

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.
>
> **v2 修订**：基于团队评审反馈（2026-04-15），修正 13 处硬伤/缺失。

**Goal:** 落地天津 LTC 三大后端业务包（ltcarchive / ltcsupervision / ltcvideo）+ 2 个 Gateway 接口及 Mock 实现 + 共享枚举，实现"创建档案→监督指派→视频标注→监督报告→自动归档"完整闭环。

**Architecture:** 三个新包各自独立。Phase 2 采用**同步归档调用**打通主链路（supervision/video 直接调用 archiveService），Phase 3 再抽为 AFTER_COMMIT 事件解耦。ltcshared 新增共享枚举和 Gateway 接口。所有新表放 `db/migration/tianjin/`（V132-V134），遵循 COLLATE + COMMENT 编码规范。

**Tech Stack:** Spring Boot 3 + JPA + Flyway + MySQL 8 + PDFBox 3.0.2 + JUnit 5

**前置条件:** Phase 1 门禁 4/4 通过（commit `5823a291`）。Phase 1 已在 ltcshared 包创建以下类（本计划直接引用，不再重复创建）：
- `LtcRole.java` — 6 角色枚举（SPECIALIST / SUPERVISOR / SYS_ADMIN / ASSESS_ORG / CARE_ORG / ASSESSOR）
- `LtcAuthScope.java` — 认证上下文（from(auth) / requireRole / hasRole / isInstitutionUser / requireOrgKey / requireGlobalRole）
- `TianjinSecurityConfig.java` — @Profile("tianjin") 安全链
- `LtcHealthController.java` — /ltc/health 健康检查端点

**对应架构设计文档:** Section 4.1-4.4 + Section 2.3.2-2.3.3 + Section 3.7 Step 5-8

**编码规范（全计划适用）：**
1. 所有 `CREATE TABLE` 语句末尾必须加 `DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
2. 所有 POJO 类、枚举类、常数类的每个字段必须加注释（`/** ... */` 或行尾 `// ...`）

---

## Phase 2 门禁

5 个验收条件（全部通过才能进入 Phase 3）：

1. 档案创建+编号分配：调用 API 创建档案 → 返回 `TJ-LTC-YYYYMMDD-NNNN` 格式编号，**并发 20 线程无撞号**（有对应 JUnit 测试）
2. 监督任务全状态流转：ASSIGNED → ACCEPTED → IN_PROGRESS → COMPLETED，每步产生 archive_event
3. 视频 Mock 骨架：创建 session（创建即 LIVE）→ join → 添加标注(create/list) → end → 回放 URL 返回
4. 监督报告生成：提交监督记录 → 生成报告 PDF（**英文占位**，MockObjectStorage 写本地磁盘）→ archive_document 自动归集
5. 权限隔离验证：specialist 查非本人档案→403，机构角色直查档案→403，supervisor 查事件→200

---

## Task 1: ltcshared — 共享枚举

**Files:**
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcshared/LtcDocType.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcshared/LtcTaskStatus.java`

**Step 1: LtcDocType 枚举**

```java
package com.hgi.healtharchive.domain.ltcshared;

/**
 * 天津 LTC 档案文档类型。
 * 对应架构设计 Section 4.1。
 */
public enum LtcDocType {
    /** 参保人员基本信息 */
    BASIC_INFO,
    /** 失能评估申请材料 */
    APPLY_MATERIAL,
    /** 基本情况表 */
    BASIC_FORM,
    /** 现场监督表 */
    SUPERVISION_FORM,
    /** 失能评估结论 */
    ASSESSMENT_RESULT,
    /** 护理服务建议书 */
    SUGGESTION_LETTER,
    /** 护理服务计划（含调整记录） */
    CARE_PLAN,
    /** 服务执行记录 */
    SERVICE_RECORD,
    /** 监督抽查结果 */
    INSPECTION_RESULT
}
```

**Step 2: LtcTaskStatus 枚举**

```java
package com.hgi.healtharchive.domain.ltcshared;

/**
 * 天津 LTC 监督任务状态。
 * 状态机: ASSIGNED → ACCEPTED → IN_PROGRESS → COMPLETED / RETURNED
 */
public enum LtcTaskStatus {
    /** 已指派（管理岗创建） */
    ASSIGNED,
    /** 已接收（专员确认） */
    ACCEPTED,
    /** 进行中（开始监督） */
    IN_PROGRESS,
    /** 已完成 */
    COMPLETED,
    /** 已退回 */
    RETURNED
}
```

**Step 3: Commit**

```bash
git add backend/src/main/java/com/hgi/healtharchive/domain/ltcshared/LtcDocType.java \
       backend/src/main/java/com/hgi/healtharchive/domain/ltcshared/LtcTaskStatus.java
git commit -m "feat(tianjin): add LtcDocType and LtcTaskStatus shared enums"
```

---

## Task 2: ltcshared — ObjectStorageGateway 接口 + Mock

**Files:**
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcshared/ObjectStorageGateway.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcshared/MockObjectStorageGateway.java`

**Step 1: Gateway 接口**

```java
package com.hgi.healtharchive.domain.ltcshared;

import java.io.InputStream;
import java.time.Duration;
import java.time.Instant;

/**
 * 对象存储抽象（视频录制 + 档案附件共用）。
 * Mock: 本地磁盘; Real: MinIO / 阿里 OSS。
 * 设计文档: Section 2.3.2 (v2.1)
 */
public interface ObjectStorageGateway {

    /** 上传文件（流式，不加载到内存） */
    String upload(String bucket, String objectKey, InputStream content, long size);

    /** 下载文件（流式） */
    InputStream download(String bucket, String objectKey);

    /** 生成带签名的临时访问 URL（视频回放用，浏览器直接播放） */
    String generatePresignedUrl(String bucket, String objectKey, Duration ttl);

    /** 删除文件 */
    void delete(String bucket, String objectKey);

    /** 获取文件元数据 */
    ObjectMetadata getMetadata(String bucket, String objectKey);

    /** 对象存储元数据 */
    class ObjectMetadata {
        /** 文件大小（字节） */
        private long size;
        /** MIME 类型 */
        private String contentType;
        /** 最后修改时间 */
        private Instant lastModified;
        /** ETag 校验值 */
        private String etag;

        public ObjectMetadata() {}

        public ObjectMetadata(long size, String contentType, Instant lastModified, String etag) {
            this.size = size;
            this.contentType = contentType;
            this.lastModified = lastModified;
            this.etag = etag;
        }

        public long getSize() { return size; }
        public void setSize(long size) { this.size = size; }
        public String getContentType() { return contentType; }
        public void setContentType(String contentType) { this.contentType = contentType; }
        public Instant getLastModified() { return lastModified; }
        public void setLastModified(Instant lastModified) { this.lastModified = lastModified; }
        public String getEtag() { return etag; }
        public void setEtag(String etag) { this.etag = etag; }
    }
}
```

**Step 2: Mock 实现**

```java
package com.hgi.healtharchive.domain.ltcshared;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.io.*;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;

/**
 * Mock 对象存储：写本地磁盘 target/ltc-storage/。
 * generatePresignedUrl 返回 mock URL（实际不可下载，仅占位）。
 */
@Component
@ConditionalOnProperty(
    name = "ltc.gateway.object-storage.mode",
    havingValue = "mock",
    matchIfMissing = true
)
public class MockObjectStorageGateway implements ObjectStorageGateway {

    private static final Logger log = LoggerFactory.getLogger(MockObjectStorageGateway.class);
    /** Mock 存储根目录 */
    private static final Path STORAGE_ROOT = Path.of("target/ltc-storage");

    @Override
    public String upload(String bucket, String objectKey, InputStream content, long size) {
        try {
            Path target = STORAGE_ROOT.resolve(bucket).resolve(objectKey);
            Files.createDirectories(target.getParent());
            try (OutputStream os = Files.newOutputStream(target)) {
                content.transferTo(os);
            }
            log.info("[MockObjectStorage] uploaded {}/{} ({} bytes)", bucket, objectKey, size);
            return objectKey;
        } catch (IOException e) {
            throw new UncheckedIOException("Mock upload failed", e);
        }
    }

    @Override
    public InputStream download(String bucket, String objectKey) {
        try {
            Path target = STORAGE_ROOT.resolve(bucket).resolve(objectKey);
            return Files.newInputStream(target);
        } catch (IOException e) {
            throw new UncheckedIOException("Mock download failed", e);
        }
    }

    @Override
    public String generatePresignedUrl(String bucket, String objectKey, Duration ttl) {
        String url = "http://localhost:8080/mock-storage/" + bucket + "/" + objectKey
                + "?expires=" + Instant.now().plus(ttl).getEpochSecond();
        log.info("[MockObjectStorage] presigned URL: {}", url);
        return url;
    }

    @Override
    public void delete(String bucket, String objectKey) {
        try {
            Path target = STORAGE_ROOT.resolve(bucket).resolve(objectKey);
            Files.deleteIfExists(target);
            log.info("[MockObjectStorage] deleted {}/{}", bucket, objectKey);
        } catch (IOException e) {
            log.warn("[MockObjectStorage] delete failed: {}/{}", bucket, objectKey, e);
        }
    }

    @Override
    public ObjectMetadata getMetadata(String bucket, String objectKey) {
        try {
            Path target = STORAGE_ROOT.resolve(bucket).resolve(objectKey);
            if (!Files.exists(target)) return null;
            return new ObjectMetadata(
                Files.size(target),
                Files.probeContentType(target),
                Files.getLastModifiedTime(target).toInstant(),
                "mock-etag-" + objectKey.hashCode()
            );
        } catch (IOException e) {
            return null;
        }
    }
}
```

**Step 3: Commit**

```bash
git add backend/src/main/java/com/hgi/healtharchive/domain/ltcshared/ObjectStorageGateway.java \
       backend/src/main/java/com/hgi/healtharchive/domain/ltcshared/MockObjectStorageGateway.java
git commit -m "feat(tianjin): add ObjectStorageGateway interface + Mock implementation"
```

---

## Task 3: ltcshared — VideoGateway 接口 + Mock

**Files:**
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcshared/VideoGateway.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcshared/MockVideoGateway.java`

**Step 1: Gateway 接口**

```java
package com.hgi.healtharchive.domain.ltcshared;

/**
 * 视频接入抽象（评估人员↔专员实时视频通话）。
 * Mock: 返回假 roomId/token; Real: TRTC / Agora SDK。
 * 设计文档: Section 4.4
 */
public interface VideoGateway {

    /** 创建视频房间，返回 roomId */
    String createRoom(String sessionCode);

    /** 生成加入房间的 token（每个参与者独立 token） */
    String generateJoinToken(String roomId, String userId);

    /** 关闭房间并触发录制归档 */
    void closeRoom(String roomId);

    /** 查询房间状态 */
    RoomStatus getRoomStatus(String roomId);

    /** 房间状态 */
    enum RoomStatus {
        /** 等待中 */
        WAITING,
        /** 直播中 */
        LIVE,
        /** 已结束 */
        ENDED,
        /** 未找到 */
        NOT_FOUND
    }
}
```

**Step 2: Mock 实现**

```java
package com.hgi.healtharchive.domain.ltcshared;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Mock 视频网关：内存管理房间状态，生成假 token。
 * 前端使用预录制测试视频，不依赖真实 SDK。
 */
@Component
@ConditionalOnProperty(
    name = "ltc.gateway.video.mode",
    havingValue = "mock",
    matchIfMissing = true
)
public class MockVideoGateway implements VideoGateway {

    private static final Logger log = LoggerFactory.getLogger(MockVideoGateway.class);
    /** 内存房间状态 */
    private final Map<String, RoomStatus> rooms = new ConcurrentHashMap<>();

    @Override
    public String createRoom(String sessionCode) {
        String roomId = "mock-room-" + UUID.randomUUID().toString().substring(0, 8);
        rooms.put(roomId, RoomStatus.WAITING);
        log.info("[MockVideoGateway] created room {} for session {}", roomId, sessionCode);
        return roomId;
    }

    @Override
    public String generateJoinToken(String roomId, String userId) {
        // 纯函数：不改变房间状态，状态变更由 createRoom/closeRoom 驱动
        String token = "mock-token-" + userId + "-" + roomId;
        log.info("[MockVideoGateway] join token for user {} in room {}", userId, roomId);
        return token;
    }

    @Override
    public void closeRoom(String roomId) {
        rooms.put(roomId, RoomStatus.ENDED);
        log.info("[MockVideoGateway] closed room {}", roomId);
    }

    @Override
    public RoomStatus getRoomStatus(String roomId) {
        return rooms.getOrDefault(roomId, RoomStatus.NOT_FOUND);
    }
}
```

**Step 3: Commit**

```bash
git add backend/src/main/java/com/hgi/healtharchive/domain/ltcshared/VideoGateway.java \
       backend/src/main/java/com/hgi/healtharchive/domain/ltcshared/MockVideoGateway.java
git commit -m "feat(tianjin): add VideoGateway interface + Mock implementation"
```

---

## Task 4: V132 — ltcarchive 数据库表

**Files:**
- Create: `backend/src/main/resources/db/migration/tianjin/V132__ltc_archive_tables.sql`

**Step 1: 编写 migration**

```sql
-- V132__ltc_archive_tables.sql
-- 天津全周期档案：档案主表 + 文档表 + 事件表 + 编号序列表
-- 设计文档: Section 4.2

-- 档案主表
CREATE TABLE ltc_archive (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '主键',
    archive_no      VARCHAR(32)  NOT NULL UNIQUE              COMMENT '档案编号 TJ-LTC-YYYYMMDD-NNNN',
    persona_key     VARCHAR(64)  NOT NULL                     COMMENT '参保人标识',
    patient_name    VARCHAR(100) NOT NULL                     COMMENT '参保人姓名',
    id_card_masked  VARCHAR(22)  DEFAULT NULL                 COMMENT '脱敏身份证号',
    specialist_key  VARCHAR(64)  NOT NULL                     COMMENT '责任专员标识',
    status          VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE'    COMMENT '状态: ACTIVE / CLOSED',
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_archive_persona (persona_key),
    INDEX idx_archive_specialist (specialist_key)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 档案文档表（归集的各类文件）
CREATE TABLE ltc_archive_document (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '主键',
    archive_id      BIGINT       NOT NULL                     COMMENT '所属档案ID',
    doc_type        VARCHAR(30)  NOT NULL                     COMMENT 'LtcDocType 枚举值',
    doc_title       VARCHAR(200) DEFAULT NULL                 COMMENT '文档标题',
    doc_ref_id      BIGINT       DEFAULT NULL                 COMMENT '来源记录ID（可选）',
    doc_ref_table   VARCHAR(64)  DEFAULT NULL                 COMMENT '来源表名（可选）',
    storage_key     VARCHAR(256) DEFAULT NULL                 COMMENT 'ObjectStorageGateway key',
    is_scan         BOOLEAN      NOT NULL DEFAULT FALSE       COMMENT '是否扫描件',
    uploaded_by     VARCHAR(64)  DEFAULT NULL                 COMMENT '上传人标识',
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    -- 注意: MySQL 唯一索引对 NULL 不严格去重，refId=null 场景由业务层 storageKey 去重
    UNIQUE idx_doc_dedup (archive_id, doc_type, doc_ref_id),
    INDEX idx_doc_archive_type (archive_id, doc_type),
    INDEX idx_doc_storage (archive_id, doc_type, storage_key)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 档案事件表（审计日志）
CREATE TABLE ltc_archive_event (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '主键',
    archive_id      BIGINT       NOT NULL                     COMMENT '所属档案ID',
    event_type      VARCHAR(50)  NOT NULL                     COMMENT '事件类型',
    event_detail    TEXT         DEFAULT NULL                  COMMENT '事件详情JSON',
    operator_key    VARCHAR(64)  NOT NULL                     COMMENT '操作人标识',
    operator_name   VARCHAR(100) DEFAULT NULL                 COMMENT '操作人姓名',
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_event_archive (archive_id)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 档案编号序列表（悲观锁防并发撞号）
CREATE TABLE ltc_archive_sequence (
    seq_date    DATE NOT NULL PRIMARY KEY                     COMMENT '日期',
    seq_value   INT  NOT NULL DEFAULT 0                       COMMENT '当日已分配序号',
    updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

**Step 2: 验证**

```bash
cd backend && ./mvnw spring-boot:run -Dspring-boot.run.profiles=tianjin,dev
# 预期：V132 执行成功，4 张表创建
# 按 Ctrl+C 停止
```

**Step 3: Commit**

```bash
git add backend/src/main/resources/db/migration/tianjin/V132__ltc_archive_tables.sql
git commit -m "feat(tianjin): V132 ltcarchive 4 tables (archive + document + event + sequence)"
```

---

## Task 5: ltcarchive — Entity + Repository

**Files:**
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcarchive/LtcArchive.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcarchive/LtcArchiveDocument.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcarchive/LtcArchiveEvent.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcarchive/LtcArchiveRepository.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcarchive/LtcArchiveDocumentRepository.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcarchive/LtcArchiveEventRepository.java`

**Step 1: LtcArchive Entity**

```java
package com.hgi.healtharchive.domain.ltcarchive;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * 天津长护险全周期档案主实体。
 * 一人一档，编号格式 TJ-LTC-YYYYMMDD-NNNN。
 */
@Entity
@Table(name = "ltc_archive")
@Data
@NoArgsConstructor
public class LtcArchive {

    /** 主键 */
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** 档案编号 TJ-LTC-YYYYMMDD-NNNN */
    @Column(name = "archive_no", nullable = false, unique = true, length = 32)
    private String archiveNo;

    /** 参保人标识 */
    @Column(name = "persona_key", nullable = false, length = 64)
    private String personaKey;

    /** 参保人姓名 */
    @Column(name = "patient_name", nullable = false, length = 100)
    private String patientName;

    /** 脱敏身份证号 */
    @Column(name = "id_card_masked", length = 22)
    private String idCardMasked;

    /** 责任专员标识 */
    @Column(name = "specialist_key", nullable = false, length = 64)
    private String specialistKey;

    /** 状态: ACTIVE / CLOSED */
    @Column(nullable = false, length = 20)
    private String status = "ACTIVE";

    /** 创建时间 */
    @Column(name = "created_at")
    private LocalDateTime createdAt;

    /** 更新时间 */
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}
```

**Step 2: LtcArchiveDocument Entity**

```java
package com.hgi.healtharchive.domain.ltcarchive;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * 档案文档（归集的各类业务文件）。
 * 去重策略：refId != null 时按 (archive_id, doc_type, doc_ref_id) 数据库唯一索引；
 * refId == null 时按 (archive_id, doc_type, storage_key) 业务层判断（MySQL 唯一索引对 NULL 不严格去重）。
 */
@Entity
@Table(name = "ltc_archive_document")
@Data
@NoArgsConstructor
public class LtcArchiveDocument {

    /** 主键 */
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** 所属档案ID */
    @Column(name = "archive_id", nullable = false)
    private Long archiveId;

    /** LtcDocType 枚举值 */
    @Column(name = "doc_type", nullable = false, length = 30)
    private String docType;

    /** 文档标题 */
    @Column(name = "doc_title", length = 200)
    private String docTitle;

    /** 来源记录ID（可选） */
    @Column(name = "doc_ref_id")
    private Long docRefId;

    /** 来源表名（可选） */
    @Column(name = "doc_ref_table", length = 64)
    private String docRefTable;

    /** ObjectStorageGateway key */
    @Column(name = "storage_key", length = 256)
    private String storageKey;

    /** 是否扫描件 */
    @Column(name = "is_scan", nullable = false)
    private Boolean isScan = false;

    /** 上传人标识 */
    @Column(name = "uploaded_by", length = 64)
    private String uploadedBy;

    /** 创建时间 */
    @Column(name = "created_at")
    private LocalDateTime createdAt;
}
```

**Step 3: LtcArchiveEvent Entity**

```java
package com.hgi.healtharchive.domain.ltcarchive;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * 档案审计事件（不可修改、只追加）。
 */
@Entity
@Table(name = "ltc_archive_event")
@Data
@NoArgsConstructor
public class LtcArchiveEvent {

    /** 主键 */
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** 所属档案ID */
    @Column(name = "archive_id", nullable = false)
    private Long archiveId;

    /** 事件类型 */
    @Column(name = "event_type", nullable = false, length = 50)
    private String eventType;

    /** 事件详情JSON */
    @Column(name = "event_detail", columnDefinition = "TEXT")
    private String eventDetail;

    /** 操作人标识 */
    @Column(name = "operator_key", nullable = false, length = 64)
    private String operatorKey;

    /** 操作人姓名 */
    @Column(name = "operator_name", length = 100)
    private String operatorName;

    /** 创建时间 */
    @Column(name = "created_at")
    private LocalDateTime createdAt;
}
```

**Step 4: Repository 接口**

```java
// LtcArchiveRepository.java
package com.hgi.healtharchive.domain.ltcarchive;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface LtcArchiveRepository extends JpaRepository<LtcArchive, Long> {
    Optional<LtcArchive> findByArchiveNo(String archiveNo);
    Page<LtcArchive> findBySpecialistKey(String specialistKey, Pageable pageable);
    Page<LtcArchive> findByPatientNameContaining(String name, Pageable pageable);
}
```

```java
// LtcArchiveDocumentRepository.java
package com.hgi.healtharchive.domain.ltcarchive;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LtcArchiveDocumentRepository extends JpaRepository<LtcArchiveDocument, Long> {
    Page<LtcArchiveDocument> findByArchiveId(Long archiveId, Pageable pageable);
    Page<LtcArchiveDocument> findByArchiveIdAndDocType(Long archiveId, String docType, Pageable pageable);
    boolean existsByArchiveIdAndDocTypeAndDocRefId(Long archiveId, String docType, Long docRefId);
    /** refId 为 null 时按 storageKey 去重（MySQL 唯一索引对 NULL 不严格去重） */
    boolean existsByArchiveIdAndDocTypeAndStorageKey(Long archiveId, String docType, String storageKey);
}
```

```java
// LtcArchiveEventRepository.java
package com.hgi.healtharchive.domain.ltcarchive;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LtcArchiveEventRepository extends JpaRepository<LtcArchiveEvent, Long> {
    Page<LtcArchiveEvent> findByArchiveIdOrderByCreatedAtDesc(Long archiveId, Pageable pageable);
}
```

**Step 5: Commit**

```bash
git add backend/src/main/java/com/hgi/healtharchive/domain/ltcarchive/
git commit -m "feat(tianjin): ltcarchive Entity + Repository (3 entities, 3 repos)"
```

---

## Task 6: ltcarchive — ArchiveService + 编号分配 + Controller

**Files:**
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcarchive/LtcArchiveService.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcarchive/LtcArchiveController.java`

**Step 1: LtcArchiveService**

```java
package com.hgi.healtharchive.domain.ltcarchive;

import com.hgi.healtharchive.domain.ltcshared.LtcAuthScope;
import com.hgi.healtharchive.domain.ltcshared.LtcDocType;
import com.hgi.healtharchive.domain.ltcshared.LtcRole;
import com.hgi.healtharchive.domain.ltcshared.ObjectStorageGateway;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.io.InputStream;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;

/**
 * 天津全周期档案核心服务。
 * 职责：创建档案 + 分配编号（悲观锁） + 文档归集 + 审计事件 + 加密导出。
 */
@Service
@RequiredArgsConstructor
public class LtcArchiveService {

    private final LtcArchiveRepository archiveRepository;
    private final LtcArchiveDocumentRepository documentRepository;
    private final LtcArchiveEventRepository eventRepository;
    private final JdbcTemplate jdbcTemplate;
    private final ObjectStorageGateway objectStorage;

    /**
     * 创建档案并分配编号。
     */
    @Transactional
    public LtcArchive createArchive(String personaKey, String patientName,
                                     String idCardMasked, String specialistKey) {
        String archiveNo = allocateArchiveNo(LocalDate.now());

        LtcArchive archive = new LtcArchive();
        archive.setArchiveNo(archiveNo);
        archive.setPersonaKey(personaKey);
        archive.setPatientName(patientName);
        archive.setIdCardMasked(idCardMasked);
        archive.setSpecialistKey(specialistKey);
        archive.setStatus("ACTIVE");
        archive.setCreatedAt(LocalDateTime.now());
        archive.setUpdatedAt(LocalDateTime.now());
        archive = archiveRepository.save(archive);

        recordEvent(archive.getId(), "ARCHIVE_CREATED",
                "{\"archiveNo\":\"" + archiveNo + "\"}", specialistKey, null);

        return archive;
    }

    /**
     * 档案编号分配（INSERT ON DUPLICATE KEY 原子操作，无首日并发竞争）。
     * 格式: TJ-LTC-YYYYMMDD-NNNN
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public String allocateArchiveNo(LocalDate date) {
        String dateStr = date.format(DateTimeFormatter.BASIC_ISO_DATE);

        // 原子操作：首次 INSERT seq_value=1；重复时 +1。无论是否首条记录都安全。
        jdbcTemplate.update(
            "INSERT INTO ltc_archive_sequence (seq_date, seq_value) VALUES (?, 1) "
            + "ON DUPLICATE KEY UPDATE seq_value = seq_value + 1",
            java.sql.Date.valueOf(date));

        // SELECT FOR UPDATE 取最终值
        Integer seq = jdbcTemplate.query(
            "SELECT seq_value FROM ltc_archive_sequence WHERE seq_date = ? FOR UPDATE",
            rs -> rs.next() ? rs.getInt("seq_value") : null,
            java.sql.Date.valueOf(date));

        return "TJ-LTC-" + dateStr + "-" + String.format("%04d", seq);
    }


    /** 按权限获取档案列表 */
    public Page<LtcArchive> listArchives(LtcAuthScope scope, Pageable pageable) {
        if (scope.hasRole(LtcRole.ROLE_LTC_SPECIALIST)) {
            return archiveRepository.findBySpecialistKey(scope.getUserKey(), pageable);
        }
        scope.requireGlobalRole();
        return archiveRepository.findAll(pageable);
    }

    /** 按权限获取档案详情 */
    public LtcArchive getDetail(String archiveNo, LtcAuthScope scope) {
        if (scope.isInstitutionUser()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                "机构角色请通过视频/草案页面间接访问档案");
        }
        LtcArchive archive = archiveRepository.findByArchiveNo(archiveNo)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "档案不存在"));
        if (scope.hasRole(LtcRole.ROLE_LTC_SPECIALIST)
                && !archive.getSpecialistKey().equals(scope.getUserKey())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "非本人负责的档案");
        }
        return archive;
    }

    /** 获取档案文档列表 */
    public Page<LtcArchiveDocument> listDocuments(Long archiveId, String docType, Pageable pageable) {
        if (docType != null && !docType.isBlank()) {
            return documentRepository.findByArchiveIdAndDocType(archiveId, docType, pageable);
        }
        return documentRepository.findByArchiveId(archiveId, pageable);
    }

    /**
     * 归集文档（业务层去重）。
     * - refId != null: 按 (archive_id, doc_type, doc_ref_id) 去重
     * - refId == null: 按 (archive_id, doc_type, storage_key) 去重（MySQL 唯一索引对 NULL 不严格去重）
     */
    @Transactional
    public void collectDocument(Long archiveId, LtcDocType docType, String title,
                                 Long refId, String refTable, String storageKey,
                                 boolean isScan, String uploadedBy) {
        if (refId != null && documentRepository.existsByArchiveIdAndDocTypeAndDocRefId(
                archiveId, docType.name(), refId)) {
            return; // 有 refId 时按 refId 去重
        }
        if (refId == null && storageKey != null
                && documentRepository.existsByArchiveIdAndDocTypeAndStorageKey(
                    archiveId, docType.name(), storageKey)) {
            return; // 无 refId 时按 storageKey 去重
        }
        LtcArchiveDocument doc = new LtcArchiveDocument();
        doc.setArchiveId(archiveId);
        doc.setDocType(docType.name());
        doc.setDocTitle(title);
        doc.setDocRefId(refId);
        doc.setDocRefTable(refTable);
        doc.setStorageKey(storageKey);
        doc.setIsScan(isScan);
        doc.setUploadedBy(uploadedBy);
        doc.setCreatedAt(LocalDateTime.now());
        documentRepository.save(doc);

        recordEvent(archiveId, "DOCUMENT_COLLECTED",
            "{\"docType\":\"" + docType + "\",\"title\":\"" + title + "\"}",
            uploadedBy, null);
    }

    /** 手动上传扫描件 */
    @Transactional
    public LtcArchiveDocument uploadScan(Long archiveId, LtcDocType docType,
                                          String title, InputStream content,
                                          long size, String uploadedBy) {
        String storageKey = "archive/" + archiveId + "/" + docType + "-" + System.currentTimeMillis();
        objectStorage.upload("ltc-archive", storageKey, content, size);
        LtcArchiveDocument doc = new LtcArchiveDocument();
        doc.setArchiveId(archiveId);
        doc.setDocType(docType.name());
        doc.setDocTitle(title);
        doc.setStorageKey(storageKey);
        doc.setIsScan(true);
        doc.setUploadedBy(uploadedBy);
        doc.setCreatedAt(LocalDateTime.now());
        return documentRepository.save(doc);
    }

    /** 获取审计事件列表 */
    public Page<LtcArchiveEvent> listEvents(Long archiveId, Pageable pageable) {
        return eventRepository.findByArchiveIdOrderByCreatedAtDesc(archiveId, pageable);
    }

    /** 记录审计事件 */
    @Transactional
    public void recordEvent(Long archiveId, String eventType, String detail,
                             String operatorKey, String operatorName) {
        LtcArchiveEvent event = new LtcArchiveEvent();
        event.setArchiveId(archiveId);
        event.setEventType(eventType);
        event.setEventDetail(detail);
        event.setOperatorKey(operatorKey);
        event.setOperatorName(operatorName);
        event.setCreatedAt(LocalDateTime.now());
        eventRepository.save(event);
    }
}
```

**Step 2: LtcArchiveController**

```java
package com.hgi.healtharchive.domain.ltcarchive;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.domain.ltcshared.LtcAuthScope;
import com.hgi.healtharchive.domain.ltcshared.LtcDocType;
import com.hgi.healtharchive.domain.ltcshared.LtcRole;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Map;

/**
 * 档案 API — 角色访问矩阵（硬检查）见架构设计 Section 4.0.4。
 */
@RestController
@RequestMapping("/ltc/archives")
@RequiredArgsConstructor
public class LtcArchiveController {

    private final LtcArchiveService archiveService;

    /** 创建档案（专员/管理岗/管理员） */
    @PostMapping
    public ApiResponse<LtcArchive> create(@RequestBody Map<String, String> body,
                                           Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        scope.requireRole(LtcRole.ROLE_LTC_SPECIALIST, LtcRole.ROLE_LTC_SUPERVISOR, LtcRole.ROLE_LTC_SYS_ADMIN);
        LtcArchive archive = archiveService.createArchive(
            body.get("personaKey"), body.get("patientName"),
            body.get("idCardMasked"), scope.getUserKey());
        return ApiResponse.ok(archive);
    }

    /** 列表查询（分页） */
    @GetMapping
    public ApiResponse<Page<LtcArchive>> list(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        if (scope.isInstitutionUser()) {
            scope.requireOrgKey();
            // 机构角色不直接查档案列表，返回空
            return ApiResponse.ok(Page.empty());
        }
        return ApiResponse.ok(archiveService.listArchives(scope, PageRequest.of(page, Math.min(size, 100))));
    }

    /** 详情查看（机构角色 403） */
    @GetMapping("/{archiveNo}")
    public ApiResponse<LtcArchive> detail(@PathVariable String archiveNo,
                                           Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        return ApiResponse.ok(archiveService.getDetail(archiveNo, scope));
    }

    /** 文档列表 */
    @GetMapping("/{archiveNo}/documents")
    public ApiResponse<Page<LtcArchiveDocument>> documents(
            @PathVariable String archiveNo,
            @RequestParam(required = false) String docType,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        if (scope.isInstitutionUser()) {
            throw new org.springframework.web.server.ResponseStatusException(
                org.springframework.http.HttpStatus.FORBIDDEN, "机构角色不可直查档案文档");
        }
        LtcArchive archive = archiveService.getDetail(archiveNo, scope);
        return ApiResponse.ok(archiveService.listDocuments(archive.getId(), docType,
            PageRequest.of(page, Math.min(size, 100))));
    }

    /** 手动上传扫描件 */
    @PostMapping("/{archiveNo}/documents/upload")
    public ApiResponse<LtcArchiveDocument> upload(
            @PathVariable String archiveNo,
            @RequestParam("file") MultipartFile file,
            @RequestParam("docType") String docType,
            @RequestParam(value = "title", required = false) String title,
            Authentication auth) throws IOException {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        if (scope.isInstitutionUser()) {
            throw new org.springframework.web.server.ResponseStatusException(
                org.springframework.http.HttpStatus.FORBIDDEN, "机构角色不可上传档案文件");
        }
        scope.requireRole(LtcRole.ROLE_LTC_SPECIALIST, LtcRole.ROLE_LTC_SUPERVISOR, LtcRole.ROLE_LTC_SYS_ADMIN);
        LtcArchive archive = archiveService.getDetail(archiveNo, scope);
        LtcArchiveDocument doc = archiveService.uploadScan(
            archive.getId(), LtcDocType.valueOf(docType),
            title != null ? title : file.getOriginalFilename(),
            file.getInputStream(), file.getSize(), scope.getUserKey());
        return ApiResponse.ok(doc);
    }

    /** 审计日志（仅 SUPERVISOR / SYS_ADMIN） */
    @GetMapping("/{archiveNo}/events")
    public ApiResponse<Page<LtcArchiveEvent>> events(
            @PathVariable String archiveNo,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        scope.requireRole(LtcRole.ROLE_LTC_SUPERVISOR, LtcRole.ROLE_LTC_SYS_ADMIN);
        LtcArchive archive = archiveService.getDetail(archiveNo, scope);
        return ApiResponse.ok(archiveService.listEvents(archive.getId(),
            PageRequest.of(page, Math.min(size, 100))));
    }
}
```

**Step 3: 验证**

```bash
cd backend && ./mvnw compile
# 预期：编译成功
```

**Step 4: Commit**

```bash
git add backend/src/main/java/com/hgi/healtharchive/domain/ltcarchive/LtcArchiveService.java \
       backend/src/main/java/com/hgi/healtharchive/domain/ltcarchive/LtcArchiveController.java
git commit -m "feat(tianjin): ltcarchive Service + Controller with role access matrix"
```

---

## Task 7: V133 — ltcsupervision 数据库表

**Files:**
- Create: `backend/src/main/resources/db/migration/tianjin/V133__ltc_supervision_tables.sql`

**Step 1: 编写 migration**

```sql
-- V133__ltc_supervision_tables.sql
-- 天津评估监督：任务表 + 记录表 + 报告表
-- 设计文档: Section 4.3

-- 监督任务表
CREATE TABLE ltc_supervision_task (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '主键',
    archive_no      VARCHAR(32)  NOT NULL                     COMMENT '关联档案编号',
    persona_key     VARCHAR(64)  NOT NULL                     COMMENT '参保人标识',
    patient_name    VARCHAR(100) NOT NULL                     COMMENT '参保人姓名',
    assessment_id   BIGINT       DEFAULT NULL                 COMMENT '关联评估ID',
    supervisor_key  VARCHAR(64)  DEFAULT NULL                 COMMENT '管理岗标识（指派人）',
    specialist_key  VARCHAR(64)  NOT NULL                     COMMENT '专员标识（执行人）',
    status          VARCHAR(20)  NOT NULL DEFAULT 'ASSIGNED'  COMMENT 'LtcTaskStatus 枚举',
    assigned_at     DATETIME(6)  NOT NULL                     COMMENT '指派时间',
    accepted_at     DATETIME(6)  DEFAULT NULL                 COMMENT '接收时间',
    sla_deadline    DATETIME(6)  DEFAULT NULL                 COMMENT 'SLA 截止时间',
    completed_at    DATETIME(6)  DEFAULT NULL                 COMMENT '完成时间',
    source_system   VARCHAR(20)  DEFAULT 'LOCAL'              COMMENT '数据来源: LOCAL / CSB',
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_task_specialist (specialist_key, status),
    INDEX idx_task_archive (archive_no)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 监督记录表（基本情况表 / 现场监督表）
CREATE TABLE ltc_supervision_record (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '主键',
    task_id         BIGINT       NOT NULL                     COMMENT '所属任务ID',
    form_type       VARCHAR(30)  NOT NULL                     COMMENT 'BASIC_FORM / SUPERVISION_FORM',
    form_data_json  TEXT         NOT NULL                     COMMENT '表单数据JSON',
    signature_url   VARCHAR(256) DEFAULT NULL                 COMMENT '签名文件URL',
    submitted_by    VARCHAR(64)  NOT NULL                     COMMENT '提交人标识',
    submitted_at    DATETIME(6)  NOT NULL                     COMMENT '提交时间',
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_record_task (task_id)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 监督报告表
CREATE TABLE ltc_supervision_report (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '主键',
    task_id         BIGINT       NOT NULL                     COMMENT '所属任务ID',
    archive_no      VARCHAR(32)  NOT NULL                     COMMENT '关联档案编号',
    report_pdf_key  VARCHAR(256) DEFAULT NULL                 COMMENT '报告PDF存储key',
    issues_json     TEXT         DEFAULT NULL                 COMMENT '问题列表JSON',
    video_ref_ids   TEXT         DEFAULT NULL                 COMMENT '关联视频ID列表',
    generated_at    DATETIME(6)  NOT NULL                     COMMENT '生成时间',
    generated_by    VARCHAR(64)  NOT NULL                     COMMENT '生成人标识',
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_report_archive (archive_no)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

**Step 2: Commit**

```bash
git add backend/src/main/resources/db/migration/tianjin/V133__ltc_supervision_tables.sql
git commit -m "feat(tianjin): V133 ltcsupervision 3 tables (task + record + report)"
```

---

## Task 8: ltcsupervision — Entity + Repository + 状态机

**Files:**
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcsupervision/LtcSupervisionTask.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcsupervision/LtcSupervisionRecord.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcsupervision/LtcSupervisionReport.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcsupervision/LtcSupervisionTaskRepository.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcsupervision/LtcSupervisionRecordRepository.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcsupervision/LtcSupervisionReportRepository.java`

**Step 1: LtcSupervisionTask Entity（含领域方法状态机）**

```java
package com.hgi.healtharchive.domain.ltcsupervision;

import com.hgi.healtharchive.domain.ltcshared.LtcTaskStatus;
import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.AccessLevel;

import java.time.LocalDateTime;

/**
 * 监督任务实体。
 * 状态机: ASSIGNED → accept() → ACCEPTED → start() → IN_PROGRESS → complete()/returnTask() → COMPLETED/RETURNED
 * status 字段禁止 setter，只通过领域方法变更。
 */
@Entity
@Table(name = "ltc_supervision_task")
@Data
@NoArgsConstructor
public class LtcSupervisionTask {

    /** 主键 */
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** 关联档案编号 */
    @Column(name = "archive_no", nullable = false, length = 32)
    private String archiveNo;

    /** 参保人标识 */
    @Column(name = "persona_key", nullable = false, length = 64)
    private String personaKey;

    /** 参保人姓名 */
    @Column(name = "patient_name", nullable = false, length = 100)
    private String patientName;

    /** 关联评估ID */
    @Column(name = "assessment_id")
    private Long assessmentId;

    /** 管理岗标识（指派人） */
    @Column(name = "supervisor_key", length = 64)
    private String supervisorKey;

    /** 专员标识（执行人） */
    @Column(name = "specialist_key", nullable = false, length = 64)
    private String specialistKey;

    /** 任务状态（禁止直接 set，通过领域方法变更） */
    @Setter(AccessLevel.NONE)
    @Column(nullable = false, length = 20)
    private String status = LtcTaskStatus.ASSIGNED.name();

    /** 指派时间 */
    @Column(name = "assigned_at", nullable = false)
    private LocalDateTime assignedAt;

    /** 接收时间 */
    @Column(name = "accepted_at")
    private LocalDateTime acceptedAt;

    /** SLA 截止时间 */
    @Column(name = "sla_deadline")
    private LocalDateTime slaDeadline;

    /** 完成时间 */
    @Column(name = "completed_at")
    private LocalDateTime completedAt;

    /** 数据来源 */
    @Column(name = "source_system", length = 20)
    private String sourceSystem = "LOCAL";

    /** 创建时间 */
    @Column(name = "created_at")
    private LocalDateTime createdAt;

    /** 更新时间 */
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    // === 领域方法（状态机） ===

    /** 专员接收任务 */
    public void accept() {
        requireStatus(LtcTaskStatus.ASSIGNED, "accept");
        this.status = LtcTaskStatus.ACCEPTED.name();
        this.acceptedAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
    }

    /** 开始监督 */
    public void start() {
        requireStatus(LtcTaskStatus.ACCEPTED, "start");
        this.status = LtcTaskStatus.IN_PROGRESS.name();
        this.updatedAt = LocalDateTime.now();
    }

    /** 完成监督 */
    public void complete() {
        requireStatus(LtcTaskStatus.IN_PROGRESS, "complete");
        this.status = LtcTaskStatus.COMPLETED.name();
        this.completedAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
    }

    /** 退回任务 */
    public void returnTask() {
        requireStatus(LtcTaskStatus.IN_PROGRESS, "return");
        this.status = LtcTaskStatus.RETURNED.name();
        this.updatedAt = LocalDateTime.now();
    }

    private void requireStatus(LtcTaskStatus expected, String action) {
        if (!this.status.equals(expected.name())) {
            throw new IllegalStateException(
                "Cannot " + action + " task: current status=" + status + ", expected=" + expected);
        }
    }
}
```

**Step 2: LtcSupervisionRecord Entity**

```java
package com.hgi.healtharchive.domain.ltcsupervision;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * 监督记录（基本情况表 / 现场监督表）。
 */
@Entity
@Table(name = "ltc_supervision_record")
@Data
@NoArgsConstructor
public class LtcSupervisionRecord {

    /** 主键 */
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** 所属任务ID */
    @Column(name = "task_id", nullable = false)
    private Long taskId;

    /** 表单类型: BASIC_FORM / SUPERVISION_FORM */
    @Column(name = "form_type", nullable = false, length = 30)
    private String formType;

    /** 表单数据JSON */
    @Column(name = "form_data_json", nullable = false, columnDefinition = "TEXT")
    private String formDataJson;

    /** 签名文件URL */
    @Column(name = "signature_url", length = 256)
    private String signatureUrl;

    /** 提交人标识 */
    @Column(name = "submitted_by", nullable = false, length = 64)
    private String submittedBy;

    /** 提交时间 */
    @Column(name = "submitted_at", nullable = false)
    private LocalDateTime submittedAt;

    /** 创建时间 */
    @Column(name = "created_at")
    private LocalDateTime createdAt;
}
```

**Step 3: LtcSupervisionReport Entity**

```java
package com.hgi.healtharchive.domain.ltcsupervision;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * 监督报告（PDF 生成后存 ObjectStorageGateway）。
 */
@Entity
@Table(name = "ltc_supervision_report")
@Data
@NoArgsConstructor
public class LtcSupervisionReport {

    /** 主键 */
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** 所属任务ID */
    @Column(name = "task_id", nullable = false)
    private Long taskId;

    /** 关联档案编号 */
    @Column(name = "archive_no", nullable = false, length = 32)
    private String archiveNo;

    /** 报告PDF存储key */
    @Column(name = "report_pdf_key", length = 256)
    private String reportPdfKey;

    /** 问题列表JSON */
    @Column(name = "issues_json", columnDefinition = "TEXT")
    private String issuesJson;

    /** 关联视频ID列表 */
    @Column(name = "video_ref_ids", columnDefinition = "TEXT")
    private String videoRefIds;

    /** 生成时间 */
    @Column(name = "generated_at", nullable = false)
    private LocalDateTime generatedAt;

    /** 生成人标识 */
    @Column(name = "generated_by", nullable = false, length = 64)
    private String generatedBy;

    /** 创建时间 */
    @Column(name = "created_at")
    private LocalDateTime createdAt;
}
```

**Step 4: Repository 接口**

```java
// LtcSupervisionTaskRepository.java
package com.hgi.healtharchive.domain.ltcsupervision;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LtcSupervisionTaskRepository extends JpaRepository<LtcSupervisionTask, Long> {
    Page<LtcSupervisionTask> findBySpecialistKeyAndStatus(String specialistKey, String status, Pageable pageable);
    Page<LtcSupervisionTask> findBySpecialistKey(String specialistKey, Pageable pageable);
    Page<LtcSupervisionTask> findByArchiveNo(String archiveNo, Pageable pageable);
}
```

```java
// LtcSupervisionRecordRepository.java
package com.hgi.healtharchive.domain.ltcsupervision;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LtcSupervisionRecordRepository extends JpaRepository<LtcSupervisionRecord, Long> {
    List<LtcSupervisionRecord> findByTaskId(Long taskId);
}
```

```java
// LtcSupervisionReportRepository.java
package com.hgi.healtharchive.domain.ltcsupervision;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface LtcSupervisionReportRepository extends JpaRepository<LtcSupervisionReport, Long> {
    Optional<LtcSupervisionReport> findByTaskId(Long taskId);
}
```

**Step 5: Commit**

```bash
git add backend/src/main/java/com/hgi/healtharchive/domain/ltcsupervision/
git commit -m "feat(tianjin): ltcsupervision Entity + Repository + state machine (3 entities, 3 repos)"
```

---

## Task 9: ltcsupervision — Service + Controller

**Files:**
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcsupervision/LtcSupervisionService.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcsupervision/LtcSupervisionController.java`

**Step 1: LtcSupervisionService**

```java
package com.hgi.healtharchive.domain.ltcsupervision;

import com.hgi.healtharchive.domain.ltcarchive.LtcArchiveService;
import com.hgi.healtharchive.domain.ltcshared.*;
import lombok.RequiredArgsConstructor;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.time.LocalDateTime;
import java.util.List;

/**
 * 监督任务核心服务：指派 → 接收 → 开始 → 提交记录 → 生成报告 → 完成。
 */
@Service
@RequiredArgsConstructor
public class LtcSupervisionService {

    private final LtcSupervisionTaskRepository taskRepository;
    private final LtcSupervisionRecordRepository recordRepository;
    private final LtcSupervisionReportRepository reportRepository;
    private final LtcArchiveService archiveService;
    private final ObjectStorageGateway objectStorage;

    /** 管理岗创建指派任务 */
    @Transactional
    public LtcSupervisionTask createTask(String archiveNo, String personaKey,
                                          String patientName, String specialistKey,
                                          String supervisorKey) {
        LtcSupervisionTask task = new LtcSupervisionTask();
        task.setArchiveNo(archiveNo);
        task.setPersonaKey(personaKey);
        task.setPatientName(patientName);
        task.setSpecialistKey(specialistKey);
        task.setSupervisorKey(supervisorKey);
        task.setAssignedAt(LocalDateTime.now());
        task.setCreatedAt(LocalDateTime.now());
        task.setUpdatedAt(LocalDateTime.now());
        task = taskRepository.save(task);

        archiveService.recordEvent(findArchiveId(archiveNo), "TASK_ASSIGNED",
            "{\"taskId\":" + task.getId() + ",\"specialist\":\"" + specialistKey + "\"}",
            supervisorKey, null);

        return task;
    }

    /** 专员接收任务 */
    @Transactional
    public LtcSupervisionTask acceptTask(Long taskId, String specialistKey) {
        LtcSupervisionTask task = getTask(taskId);
        verifySpecialist(task, specialistKey);
        task.accept();
        task = taskRepository.save(task);

        archiveService.recordEvent(findArchiveId(task.getArchiveNo()), "TASK_ACCEPTED",
            "{\"taskId\":" + taskId + "}", specialistKey, null);

        return task;
    }

    /** 开始监督 */
    @Transactional
    public LtcSupervisionTask startTask(Long taskId, String specialistKey) {
        LtcSupervisionTask task = getTask(taskId);
        verifySpecialist(task, specialistKey);
        task.start();
        task = taskRepository.save(task);

        archiveService.recordEvent(findArchiveId(task.getArchiveNo()), "TASK_STARTED",
            "{\"taskId\":" + taskId + "}", specialistKey, null);

        return task;
    }

    /** 提交监督记录 */
    @Transactional
    public LtcSupervisionRecord submitRecord(Long taskId, String formType,
                                              String formDataJson, String signatureUrl,
                                              String submittedBy) {
        LtcSupervisionTask task = getTask(taskId);
        if (!"IN_PROGRESS".equals(task.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "任务未在进行中");
        }

        LtcSupervisionRecord record = new LtcSupervisionRecord();
        record.setTaskId(taskId);
        record.setFormType(formType);
        record.setFormDataJson(formDataJson);
        record.setSignatureUrl(signatureUrl);
        record.setSubmittedBy(submittedBy);
        record.setSubmittedAt(LocalDateTime.now());
        record.setCreatedAt(LocalDateTime.now());
        record = recordRepository.save(record);

        // 归集到档案
        LtcDocType docType = "BASIC_FORM".equals(formType) ? LtcDocType.BASIC_FORM : LtcDocType.SUPERVISION_FORM;
        archiveService.collectDocument(findArchiveId(task.getArchiveNo()), docType,
            formType + " - 任务#" + taskId, record.getId(),
            "ltc_supervision_record", null, false, submittedBy);

        return record;
    }

    /** 生成监督报告（PDF） */
    @Transactional
    public LtcSupervisionReport generateReport(Long taskId, String issuesJson,
                                                String videoRefIds, String generatedBy) {
        LtcSupervisionTask task = getTask(taskId);
        List<LtcSupervisionRecord> records = recordRepository.findByTaskId(taskId);

        // 生成简单 PDF
        String pdfKey = "reports/supervision-" + taskId + "-" + System.currentTimeMillis() + ".pdf";
        byte[] pdfBytes = generatePdfBytes(task, records, issuesJson);
        objectStorage.upload("ltc-archive", pdfKey,
            new ByteArrayInputStream(pdfBytes), pdfBytes.length);

        LtcSupervisionReport report = new LtcSupervisionReport();
        report.setTaskId(taskId);
        report.setArchiveNo(task.getArchiveNo());
        report.setReportPdfKey(pdfKey);
        report.setIssuesJson(issuesJson);
        report.setVideoRefIds(videoRefIds);
        report.setGeneratedAt(LocalDateTime.now());
        report.setGeneratedBy(generatedBy);
        report.setCreatedAt(LocalDateTime.now());
        report = reportRepository.save(report);

        // 归集到档案
        archiveService.collectDocument(findArchiveId(task.getArchiveNo()),
            LtcDocType.SUPERVISION_FORM, "监督报告 - 任务#" + taskId,
            report.getId(), "ltc_supervision_report", pdfKey, false, generatedBy);

        return report;
    }

    /** 完成任务 */
    @Transactional
    public LtcSupervisionTask completeTask(Long taskId, String specialistKey) {
        LtcSupervisionTask task = getTask(taskId);
        verifySpecialist(task, specialistKey);
        task.complete();
        task = taskRepository.save(task);

        archiveService.recordEvent(findArchiveId(task.getArchiveNo()), "TASK_COMPLETED",
            "{\"taskId\":" + taskId + "}", specialistKey, null);

        return task;
    }

    /** 查询任务列表 */
    public Page<LtcSupervisionTask> listTasks(LtcAuthScope scope, String status, Pageable pageable) {
        if (scope.hasRole(LtcRole.ROLE_LTC_SPECIALIST)) {
            if (status != null) {
                return taskRepository.findBySpecialistKeyAndStatus(scope.getUserKey(), status, pageable);
            }
            return taskRepository.findBySpecialistKey(scope.getUserKey(), pageable);
        }
        scope.requireGlobalRole();
        return taskRepository.findAll(pageable);
    }

    /** 查询任务的监督记录 */
    public List<LtcSupervisionRecord> listRecords(Long taskId) {
        return recordRepository.findByTaskId(taskId);
    }

    // === 私有方法 ===

    private LtcSupervisionTask getTask(Long taskId) {
        return taskRepository.findById(taskId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "任务不存在"));
    }

    private void verifySpecialist(LtcSupervisionTask task, String specialistKey) {
        if (!task.getSpecialistKey().equals(specialistKey)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "非本人负责的任务");
        }
    }

    private Long findArchiveId(String archiveNo) {
        // 使用 archiveService.getDetail 的简化路径（内部调用，构造一个全局 scope）
        // 实际这里直接查 repository 更干净，但需要注入 LtcArchiveRepository
        // 为保持包隔离（supervision 不直接依赖 archive repository），通过 service 方法间接获取
        return archiveService.getArchiveIdByNo(archiveNo);
    }

    /**
     * 生成 PDF 报告（Phase 2 英文占位，PDFBox Helvetica 不支持中文）。
     * Phase 3 需引入可嵌入中文字体方案。
     */
    private byte[] generatePdfBytes(LtcSupervisionTask task,
                                     List<LtcSupervisionRecord> records,
                                     String issuesJson) {
        try (PDDocument doc = new PDDocument()) {
            PDPage page = new PDPage();
            doc.addPage(page);
            try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                cs.beginText();
                cs.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD), 14);
                cs.newLineAtOffset(50, 750);
                cs.showText("Supervision Report - Task #" + task.getId());
                cs.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 10);
                cs.newLineAtOffset(0, -20);
                cs.showText("Archive: " + task.getArchiveNo());
                cs.newLineAtOffset(0, -15);
                // 英文占位：中文内容需 Phase 3 字体方案支持
                cs.showText("Patient Key: " + task.getPersonaKey());
                cs.newLineAtOffset(0, -15);
                cs.showText("Specialist: " + task.getSpecialistKey());
                cs.newLineAtOffset(0, -15);
                cs.showText("Records: " + records.size());
                cs.newLineAtOffset(0, -15);
                cs.showText("Status: " + task.getStatus());
                cs.endText();
            }
            ByteArrayOutputStream baos = new ByteArrayOutputStream();
            doc.save(baos);
            return baos.toByteArray();
        } catch (Exception e) {
            throw new RuntimeException("PDF generation failed", e);
        }
    }
}
```

**Step 2: 在 LtcArchiveService 中增加 getArchiveIdByNo 方法**

在 `LtcArchiveService.java` 末尾（`recordEvent` 方法后）添加：

```java
/** 通过档案编号获取档案ID（供其他包调用） */
public Long getArchiveIdByNo(String archiveNo) {
    return archiveRepository.findByArchiveNo(archiveNo)
        .map(LtcArchive::getId)
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
            "档案不存在: " + archiveNo));
}
```

**Step 3: LtcSupervisionController**

```java
package com.hgi.healtharchive.domain.ltcsupervision;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.domain.ltcshared.LtcAuthScope;
import com.hgi.healtharchive.domain.ltcshared.LtcRole;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * 监督任务 API。
 */
@RestController
@RequestMapping("/ltc/supervision/tasks")
@RequiredArgsConstructor
public class LtcSupervisionController {

    private final LtcSupervisionService supervisionService;

    /** 管理岗创建指派任务 */
    @PostMapping
    public ApiResponse<LtcSupervisionTask> create(@RequestBody Map<String, String> body,
                                                    Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        scope.requireRole(LtcRole.ROLE_LTC_SUPERVISOR, LtcRole.ROLE_LTC_SYS_ADMIN);
        LtcSupervisionTask task = supervisionService.createTask(
            body.get("archiveNo"), body.get("personaKey"),
            body.get("patientName"), body.get("specialistKey"),
            scope.getUserKey());
        return ApiResponse.ok(task);
    }

    /** 任务列表 */
    @GetMapping
    public ApiResponse<Page<LtcSupervisionTask>> list(
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        return ApiResponse.ok(supervisionService.listTasks(scope, status,
            PageRequest.of(page, Math.min(size, 100))));
    }

    /** 专员接收 */
    @PatchMapping("/{id}/accept")
    public ApiResponse<LtcSupervisionTask> accept(@PathVariable Long id, Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        scope.requireRole(LtcRole.ROLE_LTC_SPECIALIST);
        return ApiResponse.ok(supervisionService.acceptTask(id, scope.getUserKey()));
    }

    /** 开始监督 */
    @PatchMapping("/{id}/start")
    public ApiResponse<LtcSupervisionTask> start(@PathVariable Long id, Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        scope.requireRole(LtcRole.ROLE_LTC_SPECIALIST);
        return ApiResponse.ok(supervisionService.startTask(id, scope.getUserKey()));
    }

    /** 提交监督记录 */
    @PostMapping("/{id}/records")
    public ApiResponse<LtcSupervisionRecord> submitRecord(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        scope.requireRole(LtcRole.ROLE_LTC_SPECIALIST);
        return ApiResponse.ok(supervisionService.submitRecord(id,
            body.get("formType"), body.get("formDataJson"),
            body.get("signatureUrl"), scope.getUserKey()));
    }

    /** 查看监督记录 */
    @GetMapping("/{id}/records")
    public ApiResponse<List<LtcSupervisionRecord>> records(@PathVariable Long id,
                                                            Authentication auth) {
        LtcAuthScope.from(auth); // 验证已认证
        return ApiResponse.ok(supervisionService.listRecords(id));
    }

    /** 生成报告 */
    @PostMapping("/{id}/report")
    public ApiResponse<LtcSupervisionReport> generateReport(
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        scope.requireRole(LtcRole.ROLE_LTC_SPECIALIST, LtcRole.ROLE_LTC_SUPERVISOR);
        return ApiResponse.ok(supervisionService.generateReport(id,
            body.get("issuesJson"), body.get("videoRefIds"), scope.getUserKey()));
    }

    /** 完成任务 */
    @PatchMapping("/{id}/complete")
    public ApiResponse<LtcSupervisionTask> complete(@PathVariable Long id, Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        scope.requireRole(LtcRole.ROLE_LTC_SPECIALIST);
        return ApiResponse.ok(supervisionService.completeTask(id, scope.getUserKey()));
    }
}
```

**Step 4: 验证**

```bash
cd backend && ./mvnw compile
# 预期：编译成功
```

**Step 5: Commit**

```bash
git add backend/src/main/java/com/hgi/healtharchive/domain/ltcsupervision/LtcSupervisionService.java \
       backend/src/main/java/com/hgi/healtharchive/domain/ltcsupervision/LtcSupervisionController.java \
       backend/src/main/java/com/hgi/healtharchive/domain/ltcarchive/LtcArchiveService.java
git commit -m "feat(tianjin): ltcsupervision Service + Controller + report PDF generation"
```

---

## Task 10: V134 — ltcvideo 数据库表

**Files:**
- Create: `backend/src/main/resources/db/migration/tianjin/V134__ltc_video_tables.sql`

**Step 1: 编写 migration**

```sql
-- V134__ltc_video_tables.sql
-- 天津视频系统：会话表 + 标注表 + 下载日志表
-- 设计文档: Section 4.4

-- 视频会话表
CREATE TABLE ltc_video_session (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '主键',
    session_code    VARCHAR(64)  NOT NULL UNIQUE              COMMENT '会话编码',
    assessment_id   BIGINT       DEFAULT NULL                 COMMENT '关联评估ID',
    archive_no      VARCHAR(32)  DEFAULT NULL                 COMMENT '关联档案编号',
    assessor_key    VARCHAR(64)  NOT NULL                     COMMENT '评估人员标识',
    specialist_key  VARCHAR(64)  NOT NULL                     COMMENT '专员标识',
    org_key         VARCHAR(64)  DEFAULT NULL                 COMMENT '评估机构标识（机构隔离）',
    status          VARCHAR(20)  NOT NULL DEFAULT 'WAITING'   COMMENT 'WAITING / LIVE / ENDED / ARCHIVED',
    room_id         VARCHAR(64)  DEFAULT NULL                 COMMENT 'VideoGateway 房间ID',
    started_at      DATETIME(6)  DEFAULT NULL                 COMMENT '开始时间',
    ended_at        DATETIME(6)  DEFAULT NULL                 COMMENT '结束时间',
    recording_key   VARCHAR(256) DEFAULT NULL                 COMMENT '录制文件存储key',
    storage_bucket  VARCHAR(64)  DEFAULT 'ltc-video'          COMMENT '存储桶',
    duration_seconds INT         DEFAULT NULL                 COMMENT '时长（秒）',
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_session_specialist (specialist_key, status),
    INDEX idx_session_org (org_key),
    INDEX idx_session_archive (archive_no)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 视频标注表
CREATE TABLE ltc_video_annotation (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '主键',
    session_id      BIGINT       NOT NULL                     COMMENT '所属会话ID',
    timestamp_ms    BIGINT       NOT NULL                     COMMENT '视频时间戳（毫秒）',
    content         VARCHAR(500) NOT NULL                     COMMENT '标注内容',
    category        VARCHAR(20)  NOT NULL DEFAULT 'NOTE'      COMMENT '分类: NOTE / VIOLATION / ISSUE',
    annotated_by    VARCHAR(64)  NOT NULL                     COMMENT '标注人标识',
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_annotation_session (session_id)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 视频下载日志表（审计）
CREATE TABLE ltc_video_download_log (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY COMMENT '主键',
    session_id      BIGINT       NOT NULL                     COMMENT '所属会话ID',
    downloaded_by   VARCHAR(64)  NOT NULL                     COMMENT '下载人标识',
    download_purpose VARCHAR(200) DEFAULT NULL                COMMENT '下载用途',
    ip_address      VARCHAR(45)  DEFAULT NULL                 COMMENT '下载IP',
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_download_session (session_id)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

**Step 2: Commit**

```bash
git add backend/src/main/resources/db/migration/tianjin/V134__ltc_video_tables.sql
git commit -m "feat(tianjin): V134 ltcvideo 3 tables (session + annotation + download_log)"
```

---

## Task 11: ltcvideo — Entity + Repository + 状态机

**Files:**
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcvideo/LtcVideoSession.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcvideo/LtcVideoAnnotation.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcvideo/LtcVideoDownloadLog.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcvideo/LtcVideoSessionRepository.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcvideo/LtcVideoAnnotationRepository.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcvideo/LtcVideoDownloadLogRepository.java`

**Step 1: LtcVideoSession Entity（含领域方法状态机）**

```java
package com.hgi.healtharchive.domain.ltcvideo;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Duration;
import java.time.LocalDateTime;

/**
 * 视频会话实体。
 * 状态机: 创建即 LIVE（Phase 2 无 WAITING）→ end() → ENDED → archive() → ARCHIVED
 * Phase 2 中 ENDED 仅作瞬时过渡；Phase 3 接 Real 录制后 ENDED 才有持久意义。
 */
@Entity
@Table(name = "ltc_video_session")
@Data
@NoArgsConstructor
public class LtcVideoSession {

    /** 主键 */
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** 会话编码 */
    @Column(name = "session_code", nullable = false, unique = true, length = 64)
    private String sessionCode;

    /** 关联评估ID */
    @Column(name = "assessment_id")
    private Long assessmentId;

    /** 关联档案编号 */
    @Column(name = "archive_no", length = 32)
    private String archiveNo;

    /** 评估人员标识 */
    @Column(name = "assessor_key", nullable = false, length = 64)
    private String assessorKey;

    /** 专员标识 */
    @Column(name = "specialist_key", nullable = false, length = 64)
    private String specialistKey;

    /** 评估机构标识（机构隔离） */
    @Column(name = "org_key", length = 64)
    private String orgKey;

    /** 状态（禁止直接 set） */
    @Setter(AccessLevel.NONE)
    @Column(nullable = false, length = 20)
    private String status = "WAITING";

    /** VideoGateway 房间ID */
    @Column(name = "room_id", length = 64)
    private String roomId;

    /** 开始时间 */
    @Column(name = "started_at")
    private LocalDateTime startedAt;

    /** 结束时间 */
    @Column(name = "ended_at")
    private LocalDateTime endedAt;

    /** 录制文件存储key */
    @Column(name = "recording_key", length = 256)
    private String recordingKey;

    /** 存储桶 */
    @Column(name = "storage_bucket", length = 64)
    private String storageBucket = "ltc-video";

    /** 时长（秒） */
    @Column(name = "duration_seconds")
    private Integer durationSeconds;

    /** 创建时间 */
    @Column(name = "created_at")
    private LocalDateTime createdAt;

    /** 更新时间 */
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    // === 领域方法（状态机） ===

    /** 开始视频 */
    public void start(String roomId) {
        requireStatus("WAITING", "start");
        this.status = "LIVE";
        this.roomId = roomId;
        this.startedAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
    }

    /** 结束视频（Phase 2 中 ENDED 仅作瞬时过渡，endSession 会立即 archive） */
    public void end() {
        requireStatus("LIVE", "end");
        this.status = "ENDED";
        this.endedAt = LocalDateTime.now();
        if (this.startedAt != null) {
            this.durationSeconds = (int) Duration.between(this.startedAt, this.endedAt).getSeconds();
        }
        this.updatedAt = LocalDateTime.now();
    }

    /** 归档（Phase 3 接 Real 录制后，end→archive 之间会有等待录制完成的间隔） */
    public void archive(String recordingKey) {
        requireStatus("ENDED", "archive");
        this.status = "ARCHIVED";
        this.recordingKey = recordingKey;
        this.updatedAt = LocalDateTime.now();
    }

    private void requireStatus(String expected, String action) {
        if (!this.status.equals(expected)) {
            throw new IllegalStateException(
                "Cannot " + action + " session: current=" + status + ", expected=" + expected);
        }
    }
}
```

**Step 2: LtcVideoAnnotation Entity**

```java
package com.hgi.healtharchive.domain.ltcvideo;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * 视频标注（时间轴上的备注/违规/问题标记）。
 */
@Entity
@Table(name = "ltc_video_annotation")
@Data
@NoArgsConstructor
public class LtcVideoAnnotation {

    /** 主键 */
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** 所属会话ID */
    @Column(name = "session_id", nullable = false)
    private Long sessionId;

    /** 视频时间戳（毫秒） */
    @Column(name = "timestamp_ms", nullable = false)
    private Long timestampMs;

    /** 标注内容 */
    @Column(nullable = false, length = 500)
    private String content;

    /** 分类: NOTE / VIOLATION / ISSUE */
    @Column(nullable = false, length = 20)
    private String category = "NOTE";

    /** 标注人标识 */
    @Column(name = "annotated_by", nullable = false, length = 64)
    private String annotatedBy;

    /** 创建时间 */
    @Column(name = "created_at")
    private LocalDateTime createdAt;
}
```

**Step 3: LtcVideoDownloadLog Entity**

```java
package com.hgi.healtharchive.domain.ltcvideo;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * 视频下载审计日志。
 */
@Entity
@Table(name = "ltc_video_download_log")
@Data
@NoArgsConstructor
public class LtcVideoDownloadLog {

    /** 主键 */
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** 所属会话ID */
    @Column(name = "session_id", nullable = false)
    private Long sessionId;

    /** 下载人标识 */
    @Column(name = "downloaded_by", nullable = false, length = 64)
    private String downloadedBy;

    /** 下载用途 */
    @Column(name = "download_purpose", length = 200)
    private String downloadPurpose;

    /** 下载IP */
    @Column(name = "ip_address", length = 45)
    private String ipAddress;

    /** 创建时间 */
    @Column(name = "created_at")
    private LocalDateTime createdAt;
}
```

**Step 4: Repository 接口**

```java
// LtcVideoSessionRepository.java
package com.hgi.healtharchive.domain.ltcvideo;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface LtcVideoSessionRepository extends JpaRepository<LtcVideoSession, Long> {
    Optional<LtcVideoSession> findBySessionCode(String sessionCode);
    List<LtcVideoSession> findByStatus(String status);
    Page<LtcVideoSession> findBySpecialistKey(String specialistKey, Pageable pageable);
    Page<LtcVideoSession> findByOrgKey(String orgKey, Pageable pageable);
    Page<LtcVideoSession> findByArchiveNo(String archiveNo, Pageable pageable);
}
```

```java
// LtcVideoAnnotationRepository.java
package com.hgi.healtharchive.domain.ltcvideo;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LtcVideoAnnotationRepository extends JpaRepository<LtcVideoAnnotation, Long> {
    List<LtcVideoAnnotation> findBySessionIdOrderByTimestampMs(Long sessionId);
}
```

```java
// LtcVideoDownloadLogRepository.java
package com.hgi.healtharchive.domain.ltcvideo;

import org.springframework.data.jpa.repository.JpaRepository;

public interface LtcVideoDownloadLogRepository extends JpaRepository<LtcVideoDownloadLog, Long> {
}
```

**Step 5: Commit**

```bash
git add backend/src/main/java/com/hgi/healtharchive/domain/ltcvideo/
git commit -m "feat(tianjin): ltcvideo Entity + Repository + state machine (3 entities, 3 repos)"
```

---

## Task 12: ltcvideo — Service + Controller

**Files:**
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcvideo/LtcVideoService.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/ltcvideo/LtcVideoController.java`

**Step 1: LtcVideoService**

```java
package com.hgi.healtharchive.domain.ltcvideo;

import com.hgi.healtharchive.domain.ltcarchive.LtcArchiveService;
import com.hgi.healtharchive.domain.ltcshared.*;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * 视频核心服务：创建会话 → 加入 → 标注 → 结束 → 归档 → 回放。
 */
@Service
@RequiredArgsConstructor
public class LtcVideoService {

    private final LtcVideoSessionRepository sessionRepository;
    private final LtcVideoAnnotationRepository annotationRepository;
    private final LtcVideoDownloadLogRepository downloadLogRepository;
    private final VideoGateway videoGateway;
    private final ObjectStorageGateway objectStorage;
    private final LtcArchiveService archiveService;

    /** 创建视频会话（Phase 2: 创建即 LIVE，无 WAITING 等待阶段） */
    @Transactional
    public LtcVideoSession createSession(String archiveNo, String assessorKey,
                                          String specialistKey, String orgKey) {
        String sessionCode = "VID-" + UUID.randomUUID().toString().substring(0, 12).toUpperCase();
        String roomId = videoGateway.createRoom(sessionCode);

        LtcVideoSession session = new LtcVideoSession();
        session.setSessionCode(sessionCode);
        session.setArchiveNo(archiveNo);
        session.setAssessorKey(assessorKey);
        session.setSpecialistKey(specialistKey);
        session.setOrgKey(orgKey);
        session.start(roomId); // 创建即开始 → LIVE
        session.setCreatedAt(LocalDateTime.now());
        session = sessionRepository.save(session);

        if (archiveNo != null) {
            archiveService.recordEvent(archiveService.getArchiveIdByNo(archiveNo),
                "VIDEO_STARTED", "{\"sessionId\":" + session.getId() + "}", specialistKey, null);
        }

        return session;
    }

    /** 加入视频房间 */
    public Map<String, String> joinSession(Long sessionId, String userKey) {
        LtcVideoSession session = getSession(sessionId);
        if (!"LIVE".equals(session.getStatus())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "会话未在直播中");
        }
        String token = videoGateway.generateJoinToken(session.getRoomId(), userKey);
        return Map.of("roomId", session.getRoomId(), "joinToken", token);
    }

    /** 结束视频 */
    @Transactional
    public LtcVideoSession endSession(Long sessionId, String operatorKey) {
        LtcVideoSession session = getSession(sessionId);
        session.end();
        videoGateway.closeRoom(session.getRoomId());

        // Mock 归档（生成 Mock 录制 key）
        String recordingKey = "recordings/" + session.getSessionCode() + ".mp4";
        session.archive(recordingKey);
        session = sessionRepository.save(session);

        if (session.getArchiveNo() != null) {
            archiveService.collectDocument(
                archiveService.getArchiveIdByNo(session.getArchiveNo()),
                LtcDocType.SUPERVISION_FORM,
                "视频录制 - " + session.getSessionCode(),
                session.getId(), "ltc_video_session", recordingKey,
                false, operatorKey);
        }

        return session;
    }

    /** 添加标注 */
    @Transactional
    public LtcVideoAnnotation addAnnotation(Long sessionId, Long timestampMs,
                                              String content, String category,
                                              String annotatedBy) {
        getSession(sessionId); // 验证存在
        LtcVideoAnnotation annotation = new LtcVideoAnnotation();
        annotation.setSessionId(sessionId);
        annotation.setTimestampMs(timestampMs);
        annotation.setContent(content);
        annotation.setCategory(category != null ? category : "NOTE");
        annotation.setAnnotatedBy(annotatedBy);
        annotation.setCreatedAt(LocalDateTime.now());
        return annotationRepository.save(annotation);
    }

    /** 获取标注列表 */
    public List<LtcVideoAnnotation> listAnnotations(Long sessionId) {
        return annotationRepository.findBySessionIdOrderByTimestampMs(sessionId);
    }

    /** 获取当前直播会话 */
    public List<LtcVideoSession> getLiveSessions() {
        return sessionRepository.findByStatus("LIVE");
    }

    /** 历史检索（分页） */
    public Page<LtcVideoSession> listSessions(LtcAuthScope scope, Pageable pageable) {
        if (scope.isInstitutionUser()) {
            scope.requireOrgKey();
            return sessionRepository.findByOrgKey(scope.getOrgKey(), pageable);
        }
        if (scope.hasRole(LtcRole.ROLE_LTC_SPECIALIST)) {
            return sessionRepository.findBySpecialistKey(scope.getUserKey(), pageable);
        }
        scope.requireGlobalRole();
        return sessionRepository.findAll(pageable);
    }

    /** 获取回放 URL */
    public Map<String, Object> getPlaybackUrl(Long sessionId) {
        LtcVideoSession session = getSession(sessionId);
        if (session.getRecordingKey() == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "录制文件不存在");
        }
        String url = objectStorage.generatePresignedUrl(
            session.getStorageBucket(), session.getRecordingKey(), Duration.ofHours(2));
        return Map.of(
            "url", url,
            "durationSeconds", session.getDurationSeconds() != null ? session.getDurationSeconds() : 0
        );
    }

    /** 记录下载日志 */
    @Transactional
    public void logDownload(Long sessionId, String downloadedBy,
                             String purpose, String ipAddress) {
        getSession(sessionId); // 验证存在
        LtcVideoDownloadLog log = new LtcVideoDownloadLog();
        log.setSessionId(sessionId);
        log.setDownloadedBy(downloadedBy);
        log.setDownloadPurpose(purpose);
        log.setIpAddress(ipAddress);
        log.setCreatedAt(LocalDateTime.now());
        downloadLogRepository.save(log);
    }

    private LtcVideoSession getSession(Long sessionId) {
        return sessionRepository.findById(sessionId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "视频会话不存在"));
    }
}
```

**Step 2: LtcVideoController**

```java
package com.hgi.healtharchive.domain.ltcvideo;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.domain.ltcshared.LtcAuthScope;
import com.hgi.healtharchive.domain.ltcshared.LtcRole;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * 视频 API。
 */
@RestController
@RequestMapping("/ltc/video/sessions")
@RequiredArgsConstructor
public class LtcVideoController {

    private final LtcVideoService videoService;

    /** 发起视频 */
    @PostMapping
    public ApiResponse<LtcVideoSession> create(@RequestBody Map<String, String> body,
                                                Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        scope.requireRole(LtcRole.ROLE_LTC_SPECIALIST, LtcRole.ROLE_LTC_ASSESSOR);
        return ApiResponse.ok(videoService.createSession(
            body.get("archiveNo"), body.getOrDefault("assessorKey", scope.getUserKey()),
            scope.hasRole(LtcRole.ROLE_LTC_SPECIALIST) ? scope.getUserKey() : body.get("specialistKey"),
            scope.getOrgKey()));
    }

    /** 加入房间 */
    @PostMapping("/{id}/join")
    public ApiResponse<Map<String, String>> join(@PathVariable Long id, Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        return ApiResponse.ok(videoService.joinSession(id, scope.getUserKey()));
    }

    /** 当前直播 */
    @GetMapping(params = "status=LIVE")
    public ApiResponse<List<LtcVideoSession>> live(Authentication auth) {
        LtcAuthScope.from(auth);
        return ApiResponse.ok(videoService.getLiveSessions());
    }

    /** 历史检索 */
    @GetMapping
    public ApiResponse<Page<LtcVideoSession>> list(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        return ApiResponse.ok(videoService.listSessions(scope, PageRequest.of(page, Math.min(size, 100))));
    }

    /** 添加标注 */
    @PostMapping("/{id}/annotations")
    public ApiResponse<LtcVideoAnnotation> annotate(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body,
            Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        scope.requireRole(LtcRole.ROLE_LTC_SPECIALIST, LtcRole.ROLE_LTC_SUPERVISOR);
        return ApiResponse.ok(videoService.addAnnotation(id,
            ((Number) body.get("timestampMs")).longValue(),
            (String) body.get("content"),
            (String) body.get("category"),
            scope.getUserKey()));
    }

    /** 标注列表 */
    @GetMapping("/{id}/annotations")
    public ApiResponse<List<LtcVideoAnnotation>> annotations(@PathVariable Long id,
                                                              Authentication auth) {
        LtcAuthScope.from(auth);
        return ApiResponse.ok(videoService.listAnnotations(id));
    }

    /** 结束视频 */
    @PatchMapping("/{id}/end")
    public ApiResponse<LtcVideoSession> end(@PathVariable Long id, Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        scope.requireRole(LtcRole.ROLE_LTC_SPECIALIST, LtcRole.ROLE_LTC_ASSESSOR);
        return ApiResponse.ok(videoService.endSession(id, scope.getUserKey()));
    }

    /** 回放地址 */
    @GetMapping("/{id}/playback-url")
    public ApiResponse<Map<String, Object>> playbackUrl(@PathVariable Long id,
                                                         Authentication auth) {
        LtcAuthScope.from(auth);
        return ApiResponse.ok(videoService.getPlaybackUrl(id));
    }

    /** 申请下载（记录审计日志 + 返回签名 URL，非流式下载代理） */
    @PostMapping("/{id}/request-download")
    public ApiResponse<Map<String, Object>> requestDownload(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, String> body,
            HttpServletRequest request,
            Authentication auth) {
        LtcAuthScope scope = LtcAuthScope.from(auth);
        videoService.logDownload(id, scope.getUserKey(),
            body != null ? body.get("purpose") : null,
            request.getRemoteAddr());
        return ApiResponse.ok(videoService.getPlaybackUrl(id));
    }
}
```

**Step 3: 验证**

```bash
cd backend && ./mvnw compile
# 预期：编译成功
```

**Step 4: Commit**

```bash
git add backend/src/main/java/com/hgi/healtharchive/domain/ltcvideo/LtcVideoService.java \
       backend/src/main/java/com/hgi/healtharchive/domain/ltcvideo/LtcVideoController.java
git commit -m "feat(tianjin): ltcvideo Service + Controller with Mock video gateway"
```

---

## Task 13: ArchUnit 包隔离验证 + 全量编译

**目的**：确认三个新包（ltcarchive / ltcsupervision / ltcvideo）遵守包隔离规则。

**Step 1: 运行 ArchUnit 测试**

```bash
cd backend && ./mvnw test -pl . -Dtest=LtcPackageIsolationTest
# 预期：BUILD SUCCESS（三个新包只依赖 ltcshared + common + auth，不依赖非 LTC 业务域）
```

**Step 2: 全量测试**

```bash
cd backend && ./mvnw test
# 预期：所有测试通过
```

**Step 3: Commit（仅当有修复）**

如 ArchUnit 或编译报错需修复，修复后 commit。

---

## Task 13.5: 档案编号并发安全测试

**Files:**
- Create: `backend/src/test/java/com/hgi/healtharchive/domain/ltcarchive/LtcArchiveNoConcurrencyTest.java`

**Step 1: 并发测试**

```java
package com.hgi.healtharchive.domain.ltcarchive;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDate;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import static org.junit.jupiter.api.Assertions.assertEquals;

/**
 * 验证门禁 #1：并发 20 线程分配档案编号无撞号。
 */
@SpringBootTest
@ActiveProfiles({"tianjin", "test"})
class LtcArchiveNoConcurrencyTest {

    @Autowired
    private LtcArchiveService archiveService;

    @Test
    void concurrentAllocateArchiveNo_noDuplicate() throws InterruptedException {
        int threadCount = 20;
        ExecutorService pool = Executors.newFixedThreadPool(threadCount);
        CountDownLatch latch = new CountDownLatch(threadCount);
        Set<String> results = Collections.synchronizedSet(new HashSet<>());

        LocalDate today = LocalDate.now();
        for (int i = 0; i < threadCount; i++) {
            pool.submit(() -> {
                try {
                    String no = archiveService.allocateArchiveNo(today);
                    results.add(no);
                } finally {
                    latch.countDown();
                }
            });
        }
        latch.await();
        pool.shutdown();

        // 20 线程应产出 20 个唯一编号
        assertEquals(threadCount, results.size(),
            "Expected " + threadCount + " unique archive numbers, got " + results.size() + ": " + results);
    }
}
```

**Step 2: 运行测试**

```bash
cd backend && ./mvnw test -pl . -Dtest=LtcArchiveNoConcurrencyTest -Dspring-boot.run.profiles=tianjin,test
# 预期：PASS — 20 个唯一编号
```

**Step 3: Commit**

```bash
git add backend/src/test/java/com/hgi/healtharchive/domain/ltcarchive/LtcArchiveNoConcurrencyTest.java
git commit -m "test(tianjin): archive number concurrent allocation test (20 threads)"
```

---

## Task 14: 端到端验证 — tianjin profile 启动 + API 调用链

**前提：OrbStack 开启（MySQL 环境）**

> **API 基础路径说明**：项目 `application.yml` 配置了 `server.servlet.context-path: /api/v1`，
> 因此所有 curl 地址均为 `http://localhost:8080/api/v1/ltc/...`。Controller 中不包含 `/api/v1` 前缀。

### Step 1: 启动

```bash
cd backend && ./mvnw spring-boot:run -Dspring-boot.run.profiles=tianjin,dev &
# 预期：V121 + V130-V134 全部执行成功
# 日志: Successfully applied X migrations
```

### Step 2: 登录获取 token + 统一身份变量

```bash
# 管理岗登录
SUPERVISOR_TOKEN=$(curl -s --noproxy '*' -X POST http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"02200010002","password":"ltc123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['accessToken'])")

# 专员登录（user_key = ltc_specialist_01，全链路统一使用此身份）
SPECIALIST_TOKEN=$(curl -s --noproxy '*' -X POST http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"02200010003","password":"ltc123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['accessToken'])")

# 统一身份变量（避免硬编码 user_key）
SPECIALIST_KEY="ltc_specialist_01"
```

### Step 3: 创建档案

```bash
ARCHIVE=$(curl -s --noproxy '*' -X POST http://localhost:8080/api/v1/ltc/archives \
  -H "Authorization: Bearer $SPECIALIST_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"personaKey":"test_patient_01","patientName":"测试患者","idCardMasked":"120***1234"}')
echo $ARCHIVE | python3 -m json.tool
# 预期：返回 archiveNo 格式 TJ-LTC-YYYYMMDD-0001
ARCHIVE_NO=$(echo $ARCHIVE | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['archiveNo'])")
```

### Step 4: 创建监督任务

```bash
TASK=$(curl -s --noproxy '*' -X POST http://localhost:8080/api/v1/ltc/supervision/tasks \
  -H "Authorization: Bearer $SUPERVISOR_TOKEN" \
  -H 'Content-Type: application/json' \
  -d "{\"archiveNo\":\"$ARCHIVE_NO\",\"personaKey\":\"test_patient_01\",\"patientName\":\"test_patient\",\"specialistKey\":\"$SPECIALIST_KEY\"}")
echo $TASK | python3 -m json.tool
TASK_ID=$(echo $TASK | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['id'])")
```

### Step 5: 任务状态流转

```bash
# 接收
curl -s --noproxy '*' -X PATCH "http://localhost:8080/api/v1/ltc/supervision/tasks/$TASK_ID/accept" \
  -H "Authorization: Bearer $SPECIALIST_TOKEN" | python3 -m json.tool

# 开始
curl -s --noproxy '*' -X PATCH "http://localhost:8080/api/v1/ltc/supervision/tasks/$TASK_ID/start" \
  -H "Authorization: Bearer $SPECIALIST_TOKEN" | python3 -m json.tool
```

### Step 6: 创建视频会话 + 标注

```bash
VIDEO=$(curl -s --noproxy '*' -X POST http://localhost:8080/api/v1/ltc/video/sessions \
  -H "Authorization: Bearer $SPECIALIST_TOKEN" \
  -H 'Content-Type: application/json' \
  -d "{\"archiveNo\":\"$ARCHIVE_NO\"}")
echo $VIDEO | python3 -m json.tool
VIDEO_ID=$(echo $VIDEO | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['id'])")

# 添加标注
curl -s --noproxy '*' -X POST "http://localhost:8080/api/v1/ltc/video/sessions/$VIDEO_ID/annotations" \
  -H "Authorization: Bearer $SPECIALIST_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"timestampMs":30000,"content":"评估人员操作规范","category":"NOTE"}' | python3 -m json.tool

# 结束视频
curl -s --noproxy '*' -X PATCH "http://localhost:8080/api/v1/ltc/video/sessions/$VIDEO_ID/end" \
  -H "Authorization: Bearer $SPECIALIST_TOKEN" | python3 -m json.tool
```

### Step 7: 提交监督记录 + 生成报告

```bash
# 提交基本情况表
curl -s --noproxy '*' -X POST "http://localhost:8080/api/v1/ltc/supervision/tasks/$TASK_ID/records" \
  -H "Authorization: Bearer $SPECIALIST_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"formType":"BASIC_FORM","formDataJson":"{\"patientMobility\":\"limited\",\"livingCondition\":\"alone\"}"}' | python3 -m json.tool

# 生成报告
curl -s --noproxy '*' -X POST "http://localhost:8080/api/v1/ltc/supervision/tasks/$TASK_ID/report" \
  -H "Authorization: Bearer $SPECIALIST_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"issuesJson":"[]","videoRefIds":"[]"}' | python3 -m json.tool
```

### Step 8: 完成任务

```bash
curl -s --noproxy '*' -X PATCH "http://localhost:8080/api/v1/ltc/supervision/tasks/$TASK_ID/complete" \
  -H "Authorization: Bearer $SPECIALIST_TOKEN" | python3 -m json.tool
```

### Step 9: 验证档案自动归集

```bash
# 查看档案文档（应有多条自动归集的记录）
curl -s --noproxy '*' "http://localhost:8080/api/v1/ltc/archives/$ARCHIVE_NO/documents?page=0&size=20" \
  -H "Authorization: Bearer $SPECIALIST_TOKEN" | python3 -m json.tool

# 查看审计事件
curl -s --noproxy '*' "http://localhost:8080/api/v1/ltc/archives/$ARCHIVE_NO/events?page=0&size=20" \
  -H "Authorization: Bearer $SUPERVISOR_TOKEN" | python3 -m json.tool
```

### Step 10: 验证权限隔离（门禁 #5）

```bash
# 评估机构角色登录
ASSESS_TOKEN=$(curl -s --noproxy '*' -X POST http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"02200010004","password":"ltc123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['accessToken'])")

# 测试 1: 机构角色直查档案详情 → 403
curl -s --noproxy '*' -o /dev/null -w "%{http_code}" \
  "http://localhost:8080/api/v1/ltc/archives/$ARCHIVE_NO" \
  -H "Authorization: Bearer $ASSESS_TOKEN"
# 预期：403

# 测试 2: 机构角色查档案文档 → 403
curl -s --noproxy '*' -o /dev/null -w "%{http_code}" \
  "http://localhost:8080/api/v1/ltc/archives/$ARCHIVE_NO/documents" \
  -H "Authorization: Bearer $ASSESS_TOKEN"
# 预期：403

# 测试 3: supervisor 查审计事件 → 200
curl -s --noproxy '*' -o /dev/null -w "%{http_code}" \
  "http://localhost:8080/api/v1/ltc/archives/$ARCHIVE_NO/events" \
  -H "Authorization: Bearer $SUPERVISOR_TOKEN"
# 预期：200

# 测试 4: 未认证访问 → 401 或 403
curl -s --noproxy '*' -o /dev/null -w "%{http_code}" \
  "http://localhost:8080/api/v1/ltc/archives/$ARCHIVE_NO"
# 预期：401 或 403
```

停止后端：`kill %1`

---

## Task 15: 最终门禁检查 + Phase 2 完成 Commit

### 门禁核对表

| # | 验收条件 | 验证出处 |
|---|---|---|
| 1 | 档案创建+编号分配（**并发 20 线程无撞号**） | Task 13.5 JUnit + Task 14 Step 3 |
| 2 | 监督任务全状态流转 + archive_event | Task 14 Step 4-8 |
| 3 | 视频 Mock 骨架（创建即 LIVE）+ 标注 create/list + 回放 URL | Task 14 Step 6 |
| 4 | 监督报告 PDF（英文占位）+ archive_document 自动归集 | Task 14 Step 7+9 |
| 5 | 权限隔离（机构 403 / supervisor 200 / 未认证 401） | Task 14 Step 10 |

### 全量测试

```bash
cd backend && ./mvnw test
# 预期：所有测试通过
```

### 打标 Commit

```bash
git commit --allow-empty -m "milestone(tianjin): Phase 2 complete — archive + supervision + video mock skeleton"
```

---

## Phase 2 文件清单总览

### 新建文件（25+ 个）

| 包 | 文件 | 说明 |
|---|---|---|
| ltcshared | LtcDocType.java | 9 种文档类型枚举 |
| ltcshared | LtcTaskStatus.java | 5 种任务状态枚举 |
| ltcshared | ObjectStorageGateway.java | 对象存储接口 |
| ltcshared | MockObjectStorageGateway.java | Mock 写本地磁盘 |
| ltcshared | VideoGateway.java | 视频接入接口 |
| ltcshared | MockVideoGateway.java | Mock 内存房间 |
| ltcarchive | LtcArchive.java | 档案主实体 |
| ltcarchive | LtcArchiveDocument.java | 档案文档实体 |
| ltcarchive | LtcArchiveEvent.java | 档案事件实体 |
| ltcarchive | LtcArchiveRepository.java | |
| ltcarchive | LtcArchiveDocumentRepository.java | |
| ltcarchive | LtcArchiveEventRepository.java | |
| ltcarchive | LtcArchiveService.java | 编号分配+归集+导出 |
| ltcarchive | LtcArchiveController.java | 6 端点+角色矩阵 |
| ltcsupervision | LtcSupervisionTask.java | 任务实体+状态机 |
| ltcsupervision | LtcSupervisionRecord.java | 监督记录实体 |
| ltcsupervision | LtcSupervisionReport.java | 报告实体 |
| ltcsupervision | 3 Repository | |
| ltcsupervision | LtcSupervisionService.java | 指派→报告全流程 |
| ltcsupervision | LtcSupervisionController.java | 7 端点 |
| ltcvideo | LtcVideoSession.java | 会话实体+状态机 |
| ltcvideo | LtcVideoAnnotation.java | 标注实体 |
| ltcvideo | LtcVideoDownloadLog.java | 下载日志实体 |
| ltcvideo | 3 Repository | |
| ltcvideo | LtcVideoService.java | 会话+标注+回放 |
| ltcvideo | LtcVideoController.java | 9 端点 |

### Migration 文件（3 个）

| 文件 | 表数 | 说明 |
|---|---|---|
| V132__ltc_archive_tables.sql | 4 | archive + document + event + sequence |
| V133__ltc_supervision_tables.sql | 3 | task + record + report |
| V134__ltc_video_tables.sql | 3 | session + annotation + download_log |

### 测试文件（1 个）

| 文件 | 说明 |
|---|---|
| LtcArchiveNoConcurrencyTest.java | 并发 20 线程编号分配测试 |

### 修改文件（1 个）

| 文件 | 改动 |
|---|---|
| LtcArchiveService.java | +getArchiveIdByNo() 方法（供 supervision/video 调用） |

---

## 后续 Phase 计划索引

| Phase | 计划文件（待创建） | 核心内容 | 前置条件 |
|---|---|---|---|
| **Phase 3** | `2026-04-XX-tianjin-phase3-plan-management.md` | ltcplan + ltcinstitution + AB 岗 | Phase 2 门禁通过 |
| **Phase 4** | `2026-04-XX-tianjin-phase4-external-integration.md` | Gateway Real 实现 + CSB 5 批次 + ltc-admin 前端 | Phase 3 完成 |
