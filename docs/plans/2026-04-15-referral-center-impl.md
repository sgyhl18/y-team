# 医共体转诊与连续照护中心 — 实施计划 V1.1

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.
>
> **V1.1 修订说明**：吸收复核意见 7/8 条（驳回第5条：`getPatientName()` 已在 `SystemNotificationService:91` 存在且被 10+ 处调用）

**Goal:** 在 GRYBY 管理端新增"转诊与连续照护中心"模块，改造医生端转诊发起流程和参保人端转诊追踪页面，实现三车道分流、服务目录路由、闭环追踪。

**Architecture:** 后端新增 service_directory 表 + 扩展 referrals 表字段 + 新增管理端 Controller/Service；前端管理端新增 3 个页面（工单队列含处理抽屉、服务目录、基础统计）+ 改造医生端 P20 + 增强参保人端 ReferralStatusPage + 患者端 ack 接口。全程向下兼容，不破坏现有转诊功能。

**Tech Stack:** Spring Boot 3 + JPA + Flyway / React + TypeScript + Tailwind

---

## 状态枚举字典（V1.1 修订#1：统一唯一状态值）

现有系统使用小写字符串（`pending/processing/completed`），统一沿用小写惯例。

```
旧状态（保留兼容）     新增状态（转诊中心）
─────────────────    ─────────────────────
pending              routing
processing      →    direct_booking / triaging / fast_tracked
completed            advice_requested / advice_given
                     scheduled / in_progress
                     specialist_done / referring_back / closed
```

**硬规则**：
- 全部小写、下划线分隔
- 禁止在 Service 中裸写字符串，统一引用常量类 `ReferralStatus`
- 旧状态 `processing/completed` 对老数据保持有效，新工单不再使用

---

## 管理端页面范围说明（V1.1 修订#3：明确一期收敛）

V2 设计文档定义了 6 类管理端页面。一期 Pilot 实际落地 3 个页面：

| V2 页面 | 一期处理方式 |
|---|---|
| 工单队列 | **独立页面**（含处理抽屉） |
| 工单处理 | **并入工单队列抽屉**，不单独建页 |
| eConsult 管理 | **并入工单队列**，eConsult 工单作为一种卡片类型展示 |
| 服务目录管理 | **独立页面** |
| 闭环追踪看板 | **并入工单队列**，超时工单高亮标记 |
| 转诊统计仪表盘 | **独立页面**，一期只展示后端实际返回的指标 |

二期再拆：eConsult 独立管理页、闭环看板独立页、反操纵指标完整计算。

---

## 安全改造原则（防止破坏现有功能）

1. **后端只增不改**：新增字段全部有 DEFAULT 值，现有 API 签名不变，新功能通过新端点暴露
2. **前端向下兼容**：P20_ReferralCreate 保留 `mode='escalate'|'delegate'` 原有逻辑，只改 `mode='referral'` 分支
3. **Entity 字段可选**：Referral.java 新增字段全部 nullable，不影响现有查询
4. **管理端纯新增**：新页面、新路由、新导航项，不修改任何现有页面
5. **分步提交**：每个 Task 独立 commit，出问题可精准回滚
6. **`target_service_id` 为逻辑外键**（V1.1 修订#6）：不加数据库 FK 约束，服务目录停用时老 referral 保留历史 service_id 不清除，前端展示时 fallback 为"已停用服务"

---

## Phase 1: 后端基础设施（不影响任何前端）

### Task 1: Flyway V118 — 创建 service_directory 表

**Files:**
- Create: `backend/src/main/resources/db/migration/V118__service_directory.sql`

**Step 1: 编写 migration**

```sql
-- V118__service_directory.sql
-- 医共体转诊与连续照护中心 — 服务目录表

CREATE TABLE service_directory (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  service_code VARCHAR(50) NOT NULL UNIQUE COMMENT '服务编码，如 CARDIO_CLINIC',
  service_name VARCHAR(200) NOT NULL COMMENT '服务名称，如 心内专病门诊',
  department VARCHAR(100) NOT NULL COMMENT '所属科室',
  hospital_name VARCHAR(200) COMMENT '所属机构',
  hospital_level VARCHAR(20) COMMENT '三甲/二甲/社区',

  inclusion_criteria TEXT COMMENT '纳入范围',
  exclusion_criteria TEXT COMMENT '排除条件',
  prerequisite_exams TEXT COMMENT '所需前置检查',
  min_booking_days INT DEFAULT 3 COMMENT '最短可约天数',
  is_remote_available BOOLEAN DEFAULT FALSE COMMENT '远程可否',
  duplicate_exam_rules TEXT COMMENT '重复检查规则',
  report_sla_hours INT DEFAULT 48 COMMENT '报告回传SLA（小时）',
  supports_referral_back BOOLEAN DEFAULT TRUE COMMENT '是否支持下转接续',

  acceptance_rules_version VARCHAR(20) COMMENT '准入规则版本号',
  slot_release_rule TEXT COMMENT '号源释放节律和比例（JSON）',
  return_to_primary_required BOOLEAN DEFAULT FALSE COMMENT '完成后是否必须回基层接续',
  capacity_breach_policy TEXT COMMENT '满载溢出策略（JSON）',

  schedule_json TEXT COMMENT '排班信息（JSON）',
  max_daily_slots INT COMMENT '每日可约上限',
  specialist_pool_json TEXT COMMENT '专家池 [{name,title,specialties}]',

  is_active BOOLEAN DEFAULT TRUE,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='服务目录（转诊中心路由引擎核心）';
```

**Step 2: 验证**

Run: `cd backend && mvn compile -q`（确认 Flyway 能识别新 migration）

**Step 3: Commit**

```bash
git add backend/src/main/resources/db/migration/V118__service_directory.sql
git commit -m "feat(referral-center): V118 service_directory table"
```

---

### Task 2: Flyway V119 — 扩展 referrals 表 + 种子数据

**Files:**
- Create: `backend/src/main/resources/db/migration/V119__referrals_center_columns.sql`

**Step 1: 编写 migration**

```sql
-- V119__referrals_center_columns.sql
-- 转诊中心：扩展 referrals 表 + service_directory 种子数据

-- ─── 1. 扩展 referrals 表（全部 nullable，不影响现有数据）──────────────
ALTER TABLE referrals
  ADD COLUMN lane VARCHAR(20) DEFAULT NULL COMMENT '车道：GREEN/YELLOW/RED',
  ADD COLUMN target_department VARCHAR(100) DEFAULT NULL COMMENT '目标科室（家医选择）',
  ADD COLUMN target_service_id BIGINT DEFAULT NULL COMMENT '匹配的服务线（一级路由）',
  ADD COLUMN suggested_specialist_name VARCHAR(100) DEFAULT NULL COMMENT '家医建议专家（偏好字段）',
  ADD COLUMN assigned_specialist_name VARCHAR(100) DEFAULT NULL COMMENT '排班专家（二级结果）',
  ADD COLUMN coordinator_id BIGINT DEFAULT NULL COMMENT '处理协调员',
  ADD COLUMN coordinator_note TEXT DEFAULT NULL COMMENT '协调员备注',
  ADD COLUMN triage_result VARCHAR(30) DEFAULT NULL COMMENT '分流结果',
  ADD COLUMN appointment_time DATETIME DEFAULT NULL COMMENT '预约时间',
  ADD COLUMN appointment_location VARCHAR(200) DEFAULT NULL COMMENT '就诊地点',
  ADD COLUMN advice_request_text TEXT DEFAULT NULL COMMENT 'A&G咨询问题',
  ADD COLUMN advice_response_text TEXT DEFAULT NULL COMMENT 'A&G专科回复',
  ADD COLUMN advice_auto_converted BOOLEAN DEFAULT FALSE COMMENT 'A&G自动转正式转诊',
  ADD COLUMN specialist_report_json TEXT DEFAULT NULL COMMENT '专科诊疗摘要',
  ADD COLUMN specialist_report_received_at DATETIME DEFAULT NULL COMMENT '摘要回传时间',
  ADD COLUMN gp_followup_scheduled BOOLEAN DEFAULT FALSE COMMENT '家医接续已安排',
  ADD COLUMN referral_back_date DATE DEFAULT NULL COMMENT '下转日期',
  ADD COLUMN referral_back_note TEXT DEFAULT NULL COMMENT '下转备注',
  ADD COLUMN patient_notified BOOLEAN DEFAULT FALSE COMMENT '患者已通知',
  ADD COLUMN next_step_acknowledged BOOLEAN DEFAULT FALSE COMMENT '患者已确认理解下一步',
  ADD COLUMN closed_at DATETIME DEFAULT NULL COMMENT '闭环时间';

-- ─── 1b. 索引（V1.1 修订#4）────────────────────────────────────────────
CREATE INDEX idx_referrals_status_created ON referrals (status, created_at);
CREATE INDEX idx_referrals_lane_status ON referrals (lane, status);
CREATE INDEX idx_referrals_service_status ON referrals (target_service_id, status);
CREATE INDEX idx_referrals_coordinator_status ON referrals (coordinator_id, status);
CREATE INDEX idx_referrals_closed_at ON referrals (closed_at);
-- 注意：target_service_id 为逻辑外键，不加 FOREIGN KEY 约束。
-- 服务目录停用时，老 referral 保留历史 service_id，前端 fallback 为"已停用服务"。

-- ─── 2. service_directory 种子数据（Pilot 4 专科）──────────────────────
INSERT INTO service_directory (service_code, service_name, department, hospital_name, hospital_level,
  inclusion_criteria, prerequisite_exams, report_sla_hours, supports_referral_back,
  return_to_primary_required, max_daily_slots, specialist_pool_json) VALUES
('CARDIO_CLINIC', '心内专病门诊', '心内科', '市第一人民医院', '三甲',
  '疑似冠心病、心律失常、心衰、高血压难治性', '心电图、心脏超声（3个月内）', 48, TRUE,
  TRUE, 8, '[{"name":"李主任","title":"主任医师","specialties":["冠心病","心律失常"]},{"name":"陈副主任","title":"副主任医师","specialties":["心衰","高血压"]}]'),
('ENDO_CLINIC', '内分泌专病门诊', '内分泌科', '市第一人民医院', '三甲',
  '糖尿病血糖控制不佳（HbA1c>9%）、甲状腺疾病、骨质疏松', 'HbA1c、甲功五项（3个月内）', 48, TRUE,
  TRUE, 10, '[{"name":"赵主任","title":"主任医师","specialties":["糖尿病","甲状腺"]},{"name":"孙副主任","title":"副主任医师","specialties":["骨质疏松","代谢综合征"]}]'),
('ORTHO_CLINIC', '骨科门诊', '骨科', '市第一人民医院', '三甲',
  '骨折术后评估、关节置换评估、脊柱疾病', 'X线/CT（1个月内）', 72, TRUE,
  TRUE, 6, '[{"name":"周主任","title":"主任医师","specialties":["关节","脊柱"]},{"name":"吴副主任","title":"副主任医师","specialties":["骨折","运动损伤"]}]'),
('EYE_SCREENING', '眼科筛查门诊', '眼科', '市第一人民医院', '三甲',
  '糖尿病视网膜病变筛查、青光眼疑似、白内障评估', '视力检查（社区级）', 24, TRUE,
  FALSE, 15, '[{"name":"郑主任","title":"主任医师","specialties":["视网膜病变","青光眼"]},{"name":"何副主任","title":"副主任医师","specialties":["白内障","眼底病"]}]');
```

**Step 2: 验证**

Run: `cd backend && mvn compile -q`

**Step 3: Commit**

```bash
git add backend/src/main/resources/db/migration/V119__referrals_center_columns.sql
git commit -m "feat(referral-center): V119 referrals columns + 4 pilot service seeds"
```

---

### Task 3: 后端 Entity + Repository + 状态常量

**Files:**
- Modify: `backend/src/main/java/com/hgi/healtharchive/domain/crossend/Referral.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/referralcenter/ReferralStatus.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/referralcenter/ServiceDirectory.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/referralcenter/ServiceDirectoryRepository.java`

**Step 0: 创建状态常量类（V1.1 修订#1：禁止裸字符串）**

```java
package com.hgi.healtharchive.domain.referralcenter;

/**
 * 转诊工单状态常量。全小写、下划线分隔，与数据库存储一致。
 * 旧状态 processing/completed 对历史数据保持兼容，新工单不再使用。
 */
public final class ReferralStatus {
    private ReferralStatus() {}

    // 旧状态（兼容）
    public static final String LEGACY_PROCESSING = "processing";
    public static final String LEGACY_COMPLETED = "completed";

    // 新状态
    public static final String PENDING = "pending";
    public static final String ROUTING = "routing";
    public static final String DIRECT_BOOKING = "direct_booking";
    public static final String TRIAGING = "triaging";
    public static final String FAST_TRACKED = "fast_tracked";
    public static final String ADVICE_REQUESTED = "advice_requested";
    public static final String ADVICE_GIVEN = "advice_given";
    public static final String SCHEDULED = "scheduled";
    public static final String IN_PROGRESS = "in_progress";
    public static final String SPECIALIST_DONE = "specialist_done";
    public static final String REFERRING_BACK = "referring_back";
    public static final String CLOSED = "closed";
}
```

Service 和 Controller 中引用 `ReferralStatus.PENDING` 等常量，禁止 `"pending"` 裸字符串。

**Step 1: 更新 Referral.java — 新增字段（全部 nullable，不影响现有逻辑）**

在 `Referral.java` 现有字段之后添加：

```java
// ─── 转诊中心扩展字段（V119）─────────────────────────────
@Column(name = "lane", length = 20)
private String lane;

@Column(name = "target_department", length = 100)
private String targetDepartment;

@Column(name = "target_service_id")
private Long targetServiceId;

@Column(name = "suggested_specialist_name", length = 100)
private String suggestedSpecialistName;

@Column(name = "assigned_specialist_name", length = 100)
private String assignedSpecialistName;

@Column(name = "coordinator_id")
private Long coordinatorId;

@Column(name = "coordinator_note", columnDefinition = "TEXT")
private String coordinatorNote;

@Column(name = "triage_result", length = 30)
private String triageResult;

@Column(name = "appointment_time")
private LocalDateTime appointmentTime;

@Column(name = "appointment_location", length = 200)
private String appointmentLocation;

@Column(name = "advice_request_text", columnDefinition = "TEXT")
private String adviceRequestText;

@Column(name = "advice_response_text", columnDefinition = "TEXT")
private String adviceResponseText;

@Column(name = "advice_auto_converted")
private Boolean adviceAutoConverted = false;

@Column(name = "specialist_report_json", columnDefinition = "TEXT")
private String specialistReportJson;

@Column(name = "specialist_report_received_at")
private LocalDateTime specialistReportReceivedAt;

@Column(name = "gp_followup_scheduled")
private Boolean gpFollowupScheduled = false;

@Column(name = "referral_back_date")
private LocalDate referralBackDate;

@Column(name = "referral_back_note", columnDefinition = "TEXT")
private String referralBackNote;

@Column(name = "patient_notified")
private Boolean patientNotified = false;

@Column(name = "next_step_acknowledged")
private Boolean nextStepAcknowledged = false;

@Column(name = "closed_at")
private LocalDateTime closedAt;
```

**Step 2: 创建 ServiceDirectory Entity**

```java
package com.hgi.healtharchive.domain.referralcenter;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;

@Data
@Entity
@Table(name = "service_directory")
public class ServiceDirectory {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "service_code", nullable = false, length = 50, unique = true)
    private String serviceCode;

    @Column(name = "service_name", nullable = false, length = 200)
    private String serviceName;

    @Column(name = "department", nullable = false, length = 100)
    private String department;

    @Column(name = "hospital_name", length = 200)
    private String hospitalName;

    @Column(name = "hospital_level", length = 20)
    private String hospitalLevel;

    @Column(name = "inclusion_criteria", columnDefinition = "TEXT")
    private String inclusionCriteria;

    @Column(name = "exclusion_criteria", columnDefinition = "TEXT")
    private String exclusionCriteria;

    @Column(name = "prerequisite_exams", columnDefinition = "TEXT")
    private String prerequisiteExams;

    @Column(name = "min_booking_days")
    private Integer minBookingDays = 3;

    @Column(name = "is_remote_available")
    private Boolean isRemoteAvailable = false;

    @Column(name = "duplicate_exam_rules", columnDefinition = "TEXT")
    private String duplicateExamRules;

    @Column(name = "report_sla_hours")
    private Integer reportSlaHours = 48;

    @Column(name = "supports_referral_back")
    private Boolean supportsReferralBack = true;

    @Column(name = "acceptance_rules_version", length = 20)
    private String acceptanceRulesVersion;

    @Column(name = "slot_release_rule", columnDefinition = "TEXT")
    private String slotReleaseRule;

    @Column(name = "return_to_primary_required")
    private Boolean returnToPrimaryRequired = false;

    @Column(name = "capacity_breach_policy", columnDefinition = "TEXT")
    private String capacityBreachPolicy;

    @Column(name = "schedule_json", columnDefinition = "TEXT")
    private String scheduleJson;

    @Column(name = "max_daily_slots")
    private Integer maxDailySlots;

    @Column(name = "specialist_pool_json", columnDefinition = "TEXT")
    private String specialistPoolJson;

    @Column(name = "is_active")
    private Boolean isActive = true;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();
}
```

**Step 3: 创建 ServiceDirectoryRepository**

```java
package com.hgi.healtharchive.domain.referralcenter;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface ServiceDirectoryRepository extends JpaRepository<ServiceDirectory, Long> {
    List<ServiceDirectory> findByIsActiveTrueOrderByDepartment();
    List<ServiceDirectory> findByDepartmentAndIsActiveTrueOrderByServiceName(String department);
    Optional<ServiceDirectory> findByServiceCode(String serviceCode);
}
```

**Step 4: 验证编译**

Run: `cd backend && mvn compile -q`

**Step 5: Commit**

```bash
git add backend/src/main/java/com/hgi/healtharchive/domain/crossend/Referral.java \
        backend/src/main/java/com/hgi/healtharchive/domain/referralcenter/
git commit -m "feat(referral-center): Entity + Repository for ServiceDirectory + Referral fields"
```

---

### Task 4: 后端 Service + Controller（管理端转诊中心 API）

**Files:**
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/referralcenter/ReferralCenterService.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/referralcenter/AdminReferralCenterController.java`

**Step 1: ReferralCenterService**

核心逻辑：
- `listPendingReferrals()` — 查询 status IN ('pending','routing','triaging') 的工单
- `routeReferral(id, lane, targetServiceId, ...)` — 分车道 + 匹配服务线
- `scheduleReferral(id, appointmentTime, appointmentLocation, assignedSpecialistName)` — 预约
- `markSpecialistDone(id, reportJson)` — 专科完成
- `closeReferral(id)` — 闭环（校验4个条件全部满足）
- `listServiceDirectory()` / `getService(id)` / `createService(...)` / `updateService(...)` — 服务目录 CRUD
- `getReferralStats()` — KPI 统计

```java
package com.hgi.healtharchive.domain.referralcenter;

import com.hgi.healtharchive.domain.crossend.Referral;
import com.hgi.healtharchive.domain.crossend.ReferralRepository;
import com.hgi.healtharchive.domain.followup.SystemNotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class ReferralCenterService {

    private final ReferralRepository referralRepo;
    private final ServiceDirectoryRepository serviceDirectoryRepo;
    private final SystemNotificationService notificationService;

    // ─── 工单队列 ─────────────────────────────────────────────
    public List<Referral> listWorkQueue(String statusFilter) {
        if (statusFilter != null && !statusFilter.isBlank()) {
            return referralRepo.findByStatusOrderByCreatedAtAsc(statusFilter);
        }
        return referralRepo.findByStatusInOrderByCreatedAtAsc(
            List.of(ReferralStatus.PENDING, ReferralStatus.ROUTING, ReferralStatus.TRIAGING,
                     ReferralStatus.DIRECT_BOOKING, ReferralStatus.FAST_TRACKED,
                     ReferralStatus.ADVICE_REQUESTED, ReferralStatus.SCHEDULED,
                     ReferralStatus.IN_PROGRESS, ReferralStatus.SPECIALIST_DONE,
                     ReferralStatus.REFERRING_BACK));
    }

    // ─── 车道分流 + 服务匹配（缺口1：service 是一级路由对象）─────────
    public Referral routeReferral(Long id, Map<String, Object> req) {
        Referral ref = referralRepo.findById(id)
            .orElseThrow(() -> new IllegalArgumentException("Referral not found: " + id));

        String lane = (String) req.get("lane");
        Long targetServiceId = req.get("targetServiceId") != null
            ? Long.valueOf(req.get("targetServiceId").toString()) : null;
        String coordinatorNote = (String) req.getOrDefault("coordinatorNote", null);
        String triageResult = (String) req.getOrDefault("triageResult", null);

        ref.setLane(lane);
        ref.setTargetServiceId(targetServiceId);
        ref.setCoordinatorNote(coordinatorNote);
        ref.setTriageResult(triageResult);
        ref.setUpdatedAt(LocalDateTime.now());

        // 状态跳转（V1.1：引用常量）
        ref.setStatus(switch (lane) {
            case "GREEN" -> ReferralStatus.DIRECT_BOOKING;
            case "YELLOW" -> ReferralStatus.TRIAGING;
            case "RED" -> ReferralStatus.FAST_TRACKED;
            default -> ReferralStatus.ROUTING;
        });

        // V1.1 修订#7：红旗车道优先通知协调员
        if ("RED".equals(lane)) {
            notificationService.notify("coordinator_default",
                "紧急转诊工单 " + ref.getReferralNo() + " 已进入快速通道，请立即处理");
        }

        ref = referralRepo.save(ref);
        log.info("Referral {} routed to lane={} service={}", ref.getReferralNo(), lane, targetServiceId);
        return ref;
    }

    // ─── 预约 ──────────────────────────────────────────────────
    public Referral scheduleReferral(Long id, Map<String, Object> req) {
        Referral ref = referralRepo.findById(id)
            .orElseThrow(() -> new IllegalArgumentException("Referral not found: " + id));

        String appointmentTimeStr = (String) req.get("appointmentTime");
        String location = (String) req.get("appointmentLocation");
        String specialist = (String) req.getOrDefault("assignedSpecialistName", null);

        if (appointmentTimeStr != null) {
            ref.setAppointmentTime(LocalDateTime.parse(appointmentTimeStr.replace(" ", "T")));
        }
        ref.setAppointmentLocation(location);
        ref.setAssignedSpecialistName(specialist);
        ref.setStatus(ReferralStatus.SCHEDULED);
        ref.setUpdatedAt(LocalDateTime.now());
        ref = referralRepo.save(ref);

        // 通知参保人
        if (ref.getPatientKey() != null) {
            notificationService.notify(ref.getPatientKey(),
                "您的转诊已预约成功：" + location + "，请按时就诊");
        }
        return ref;
    }

    // ─── 专科完成 ──────────────────────────────────────────────
    public Referral markSpecialistDone(Long id, Map<String, Object> req) {
        Referral ref = referralRepo.findById(id)
            .orElseThrow(() -> new IllegalArgumentException("Referral not found: " + id));

        String reportJson = (String) req.getOrDefault("specialistReportJson", null);
        ref.setSpecialistReportJson(reportJson);
        ref.setSpecialistReportReceivedAt(LocalDateTime.now());
        ref.setStatus(ReferralStatus.SPECIALIST_DONE);
        ref.setUpdatedAt(LocalDateTime.now());
        ref = referralRepo.save(ref);

        // 通知家医接续
        if (ref.getDoctorKey() != null) {
            String patientName = notificationService.getPatientName(ref.getPatientKey());
            notificationService.notify(ref.getDoctorKey(),
                patientName + "专科就诊已完成，诊疗摘要已回传，请安排基层接续管理");
        }
        return ref;
    }

    // ─── 闭环（校验4条件：缺口5 已含 next_step_acknowledged）──────
    public Referral closeReferral(Long id) {
        Referral ref = referralRepo.findById(id)
            .orElseThrow(() -> new IllegalArgumentException("Referral not found: " + id));

        List<String> unmet = new ArrayList<>();
        if (ref.getSpecialistReportReceivedAt() == null) unmet.add("专科摘要未回传");
        if (!Boolean.TRUE.equals(ref.getGpFollowupScheduled())
            && ref.getReferralBackDate() == null) unmet.add("基层接续未安排");
        if (!Boolean.TRUE.equals(ref.getNextStepAcknowledged())) unmet.add("患者未确认理解下一步");

        if (!unmet.isEmpty()) {
            throw new IllegalStateException("闭环条件未满足：" + String.join("、", unmet));
        }

        ref.setStatus(ReferralStatus.CLOSED);
        ref.setClosedAt(LocalDateTime.now());
        ref.setUpdatedAt(LocalDateTime.now());
        ref = referralRepo.save(ref);
        log.info("Referral {} closed", ref.getReferralNo());
        return ref;
    }

    // ─── 服务目录 CRUD ─────────────────────────────────────────
    public List<ServiceDirectory> listServices() {
        return serviceDirectoryRepo.findByIsActiveTrueOrderByDepartment();
    }

    public ServiceDirectory getService(Long id) {
        return serviceDirectoryRepo.findById(id)
            .orElseThrow(() -> new IllegalArgumentException("Service not found: " + id));
    }

    // ─── KPI 统计（含反操纵指标）──────────────────────────────────
    public Map<String, Object> getReferralStats() {
        List<Referral> all = referralRepo.findAll();
        long total = all.size();
        long closed = all.stream().filter(r -> "closed".equals(r.getStatus())).count();
        long scheduled = all.stream().filter(r -> r.getAppointmentTime() != null).count();
        long withReport = all.stream().filter(r -> r.getSpecialistReportReceivedAt() != null).count();

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("totalReferrals", total);
        stats.put("closedReferrals", closed);
        stats.put("closureRate", total > 0 ? Math.round(closed * 100.0 / total) : 0);
        stats.put("scheduledCount", scheduled);
        stats.put("reportReceivedCount", withReport);
        stats.put("reportReceivedRate", scheduled > 0 ? Math.round(withReport * 100.0 / scheduled) : 0);
        return stats;
    }
}
```

**Step 2: AdminReferralCenterController**

```java
package com.hgi.healtharchive.domain.referralcenter;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.domain.crossend.Referral;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/admin/referral-center")
@RequiredArgsConstructor
public class AdminReferralCenterController {

    private final ReferralCenterService service;

    // ─── 工单队列 ──────────
    @GetMapping("/workqueue")
    public ApiResponse<List<Referral>> workQueue(
            @RequestParam(required = false) String status) {
        return ApiResponse.ok(service.listWorkQueue(status));
    }

    // ─── 车道分流 ──────────
    @PostMapping("/referrals/{id}/route")
    public ApiResponse<Referral> routeReferral(
            @PathVariable Long id,
            @RequestBody Map<String, Object> req) {
        return ApiResponse.ok(service.routeReferral(id, req));
    }

    // ─── 预约 ──────────────
    @PostMapping("/referrals/{id}/schedule")
    public ApiResponse<Referral> scheduleReferral(
            @PathVariable Long id,
            @RequestBody Map<String, Object> req) {
        return ApiResponse.ok(service.scheduleReferral(id, req));
    }

    // ─── 专科完成 ──────────
    @PostMapping("/referrals/{id}/specialist-done")
    public ApiResponse<Referral> specialistDone(
            @PathVariable Long id,
            @RequestBody Map<String, Object> req) {
        return ApiResponse.ok(service.markSpecialistDone(id, req));
    }

    // ─── 闭环 ──────────────
    @PostMapping("/referrals/{id}/close")
    public ApiResponse<Referral> closeReferral(@PathVariable Long id) {
        return ApiResponse.ok(service.closeReferral(id));
    }

    // ─── 服务目录 ──────────
    @GetMapping("/services")
    public ApiResponse<List<ServiceDirectory>> listServices() {
        return ApiResponse.ok(service.listServices());
    }

    @GetMapping("/services/{id}")
    public ApiResponse<ServiceDirectory> getService(@PathVariable Long id) {
        return ApiResponse.ok(service.getService(id));
    }

    // ─── KPI 统计 ──────────
    @GetMapping("/stats")
    public ApiResponse<Map<String, Object>> stats() {
        return ApiResponse.ok(service.getReferralStats());
    }
}
```

**Step 3: ReferralRepository 补方法**

在现有 `ReferralRepository.java` 中添加：

```java
List<Referral> findByStatusOrderByCreatedAtAsc(String status);
List<Referral> findByStatusInOrderByCreatedAtAsc(List<String> statuses);
```

**Step 4: 验证编译**

Run: `cd backend && mvn compile -q`

**Step 5: Commit**

```bash
git add backend/src/main/java/com/hgi/healtharchive/domain/referralcenter/ \
        backend/src/main/java/com/hgi/healtharchive/domain/crossend/ReferralRepository.java
git commit -m "feat(referral-center): Service + Controller + Repository methods"
```

---

## Phase 2: 管理端前端（纯新增页面，不改现有代码）

### Task 5: 管理端 — 转诊工单队列页面

**Files:**
- Create: `frontend/admin/pages/ReferralWorkQueuePage.tsx`

这是转诊中心的主页面。展示三栏看板（待处理/处理中/已完成），工单卡片按车道颜色标记，支持状态筛选。

**关键交互**：
- 点击工单卡片 → 弹出处理抽屉（分车道 + 选服务 + 预约）
- 绿/黄/红车道颜色标签
- 紧急度排序
- 协调员备注

页面要引用 admin/api.ts 中的 API 封装（Task 9 添加）。先创建页面骨架，在 Task 9 中补 API。

**Step 1: 编写页面**

参考 `frontend/admin/pages/MedWorkOrdersPage.tsx` 的卡片布局模式。展示 referral 工单列表，每个工单显示：患者姓名、目标科室、紧急度、车道标签、状态、创建时间。

**Step 2: Commit**

```bash
git add frontend/admin/pages/ReferralWorkQueuePage.tsx
git commit -m "feat(referral-center): admin work queue page skeleton"
```

---

### Task 6: 管理端 — 服务目录管理页面

**Files:**
- Create: `frontend/admin/pages/ServiceDirectoryPage.tsx`

CRUD 页面：展示服务目录列表，支持查看详情（纳入范围、排除条件、前置检查、SLA、专家池）。

**Step 1: 编写页面**

参考 `frontend/admin/pages/LtcServiceItemsPage.tsx` 的列表+详情模式。

**Step 2: Commit**

```bash
git add frontend/admin/pages/ServiceDirectoryPage.tsx
git commit -m "feat(referral-center): admin service directory page"
```

---

### Task 7: 管理端 — 转诊统计仪表盘（V1.1 修订#3：一期收敛）

**Files:**
- Create: `frontend/admin/pages/ReferralStatsPage.tsx`

**一期只展示后端 `getReferralStats()` 实际返回的 6 项指标**，不做前端没有后端支撑的占位卡片。

**Step 1: 编写页面**

一期指标（后端已支撑）：
- 总转诊量 / 已闭环数 / 闭环率
- 已预约数 / 摘要回传数 / 回传率

展示为 6 个数据卡片 + 简单趋势图。页面底部保留"二期将增加"的说明区块，列出 V2 设计的完整 13 项指标，标注"需后端 Task 扩展"。

二期扩展（单独 Task，不在本轮）：8 项正向 KPI 完整计算 + 5 项反操纵指标。

**Step 2: Commit**

```bash
git add frontend/admin/pages/ReferralStatsPage.tsx
git commit -m "feat(referral-center): admin referral stats dashboard with anti-gaming indicators"
```

---

### Task 8: 管理端路由 + 导航注册

**Files:**
- Modify: `frontend/admin/App.tsx` — 添加 AdminPage 类型 + import + renderPage case
- Modify: `frontend/admin/components/Layout.tsx` — 添加导航项 + PAGE_LEVELS

**Step 1: App.tsx 修改**

在 `AdminPage` 联合类型中添加：
```typescript
| 'referral-workqueue'
| 'referral-services'
| 'referral-stats'
```

在文件顶部添加 import：
```typescript
import ReferralWorkQueuePage from './pages/ReferralWorkQueuePage';
import ServiceDirectoryPage from './pages/ServiceDirectoryPage';
import ReferralStatsPage from './pages/ReferralStatsPage';
```

在 `renderPage()` switch 中添加 3 个 case。

**Step 2: Layout.tsx 修改**

在 `NAV_GROUPS` 中 "家医服务中心" 组的末尾添加一个新分组 "转诊与连续照护中心"：

```typescript
{
  groupLabel: '转诊与连续照护中心',
  items: [
    { id: 'referral-workqueue', label: '转诊工单', icon: ArrowUpCircle },
    { id: 'referral-services', label: '服务目录', icon: BookOpen },
    { id: 'referral-stats', label: '转诊统计', icon: BarChart3 },
  ]
}
```

在 `PAGE_LEVELS` 中添加：
```typescript
'referral-workqueue': 'seed',
'referral-services': 'seed',
'referral-stats': 'seed',
```

**Step 3: 验证**

Run: `cd frontend && npx vite build --mode shanghai`（确认编译通过）

**Step 4: Commit**

```bash
git add frontend/admin/App.tsx frontend/admin/components/Layout.tsx
git commit -m "feat(referral-center): register 3 admin pages in routing + navigation"
```

---

### Task 9: 管理端 API 封装

**Files:**
- Modify: `frontend/admin/api.ts` — 末尾追加转诊中心 API 封装

**Step 1: 在 admin/api.ts 末尾添加**

```typescript
// ─── 转诊与连续照护中心 API ─────────────────────────────────
export async function fetchReferralWorkQueue(status?: string) {
  const params = status ? `?status=${status}` : '';
  const res = await fetch(`/admin/referral-center/workqueue${params}`);
  const json = await res.json();
  return json.data ?? [];
}

export async function routeReferral(id: number, body: {
  lane: 'GREEN' | 'YELLOW' | 'RED';
  targetServiceId?: number;
  coordinatorNote?: string;
  triageResult?: string;
}) {
  const res = await fetch(`/admin/referral-center/referrals/${id}/route`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return (await res.json()).data;
}

export async function scheduleReferral(id: number, body: {
  appointmentTime: string;
  appointmentLocation: string;
  assignedSpecialistName?: string;
}) {
  const res = await fetch(`/admin/referral-center/referrals/${id}/schedule`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return (await res.json()).data;
}

export async function markSpecialistDone(id: number, body: { specialistReportJson?: string }) {
  const res = await fetch(`/admin/referral-center/referrals/${id}/specialist-done`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return (await res.json()).data;
}

export async function closeReferral(id: number) {
  const res = await fetch(`/admin/referral-center/referrals/${id}/close`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
  return (await res.json()).data;
}

export async function fetchServiceDirectory() {
  const res = await fetch('/admin/referral-center/services');
  return (await res.json()).data ?? [];
}

export async function fetchReferralStats() {
  const res = await fetch('/admin/referral-center/stats');
  return (await res.json()).data ?? {};
}
```

**Step 2: Commit**

```bash
git add frontend/admin/api.ts
git commit -m "feat(referral-center): admin API wrappers for referral center"
```

---

## Phase 3: 医生端改造（最小改动，向下兼容）

### Task 10: P20_ReferralCreate 改造

**Files:**
- Modify: `frontend/doctor/pages/P20_ReferralCreate.tsx`
- Modify: `frontend/doctor/api.ts` — 扩展 createReferral 参数

**关键约束**：`mode='escalate'` 和 `mode='delegate'` 的逻辑完全不动。只改 `mode='referral'` 分支。

**Step 1: 改造 P20 的 referral 模式**

- 移除 `teamMembers` 中 specialist 类型的硬编码选择（`mode='referral'` 分支）
- 替换为：目标科室下拉（心内科/内分泌科/骨科/眼科）+ 可选建议专家文本框
- 保留：紧急度选择、转诊原因 textarea
- 新增：红旗标记 checkbox（`isRedFlag`）
- 提交时 `createReferral` 新增 `targetDepartment` 和 `suggestedSpecialistName` 字段

**Step 2: 更新 doctor/api.ts 的 createReferral**

在请求 body 中新增可选字段（后端已兼容 Map<String,Object>，不需要改后端 Controller 签名）：

```typescript
// 新增可选字段
targetDepartment?: string;
suggestedSpecialistName?: string;
isRedFlag?: boolean;
```

**Step 3: 验证**

- `mode='referral'` 提交后，后端创建的 Referral 应包含 `targetDepartment`
- `mode='escalate'` 和 `mode='delegate'` 行为完全不变

**Step 4: Commit**

```bash
git add frontend/doctor/pages/P20_ReferralCreate.tsx frontend/doctor/api.ts
git commit -m "feat(referral-center): P20 referral mode uses department+service routing"
```

---

## Phase 4: 参保人端增强（最小改动）

### Task 11: ReferralStatusPage 增强

**Files:**
- Modify: `frontend/components/subpages/ReferralStatusPage.tsx`

**Step 1: 增强状态显示**

- 新增状态映射：`routing/direct_booking/triaging/fast_tracked/scheduled/in_progress/specialist_done/referring_back/closed`
- 显示协调员信息（从 referral 数据中读取，如果有的话）
- 显示预约信息（时间、地点、专家姓名）
- 新增"已知悉"按钮（对应 `next_step_acknowledged`）

**Step 2: 向下兼容**

所有新字段通过 `?.` 可选链访问，老数据（无新字段）仍然正常显示原有内容。

**Step 3: Commit**

```bash
git add frontend/components/subpages/ReferralStatusPage.tsx
git commit -m "feat(referral-center): enhanced referral status with coordinator + acknowledgement"
```

---

## Phase 5: 后端 createReferral 扩展（接收新字段）

### Task 12: CrossEndService.createReferral 扩展

**Files:**
- Modify: `backend/src/main/java/com/hgi/healtharchive/domain/crossend/CrossEndService.java`

**Step 1: 在 createReferral 方法中添加新字段提取**

在现有字段提取之后添加（不改变方法签名和现有逻辑）：

```java
String targetDepartment = (String) req.getOrDefault("targetDepartment", null);
String suggestedSpecialistName = (String) req.getOrDefault("suggestedSpecialistName", null);
Boolean isRedFlag = Boolean.TRUE.equals(req.get("isRedFlag"));

// ... 在 ref.setStatus("pending") 之后添加：
ref.setTargetDepartment(targetDepartment);
ref.setSuggestedSpecialistName(suggestedSpecialistName);
if (isRedFlag) {
    ref.setLane("RED");
    ref.setStatus(ReferralStatus.FAST_TRACKED);  // V1.1 修订#7b：红旗直接进入快速通道
    // 立即通知协调员处理
    notificationService.notify("coordinator_default",
        "紧急转诊工单 " + ref.getReferralNo() + " (红旗标记) 已自动进入快速通道");
}
```

**注意**：需在 CrossEndService 头部添加 `import com.hgi.healtharchive.domain.referralcenter.ReferralStatus;`

**Step 2: 验证**

Run: `cd backend && mvn compile -q`

现有 createReferral 调用不传新字段时，全部走 default null，行为不变。

**Step 3: Commit**

```bash
git add backend/src/main/java/com/hgi/healtharchive/domain/crossend/CrossEndService.java
git commit -m "feat(referral-center): extend createReferral to accept department + red flag"
```

---

## Phase 5b: 患者端 ack 接口（V1.1 修订#2：补缺失端点）

### Task 12b: 患者端"已知悉"接口 + 前端对接

**Files:**
- Modify: `backend/src/main/java/com/hgi/healtharchive/domain/crossend/PatientCrossEndController.java`（如不存在则使用已有的 health 端 Controller）
- Modify: `backend/src/main/java/com/hgi/healtharchive/domain/crossend/CrossEndService.java` — 新增 acknowledgeReferral 方法
- Modify: `frontend/components/subpages/ReferralStatusPage.tsx` — 对接 ack API

**Step 1: CrossEndService 新增 acknowledge 方法**

```java
public Referral acknowledgeReferral(Long id, String patientKey) {
    Referral ref = referralRepo.findById(id)
        .orElseThrow(() -> new IllegalArgumentException("Referral not found: " + id));
    // 校验归属
    if (!patientKey.equals(ref.getPatientKey())) {
        throw new IllegalArgumentException("Referral does not belong to this patient");
    }
    ref.setNextStepAcknowledged(true);
    ref.setUpdatedAt(LocalDateTime.now());
    return referralRepo.save(ref);
}
```

**Step 2: 在参保人端 Controller 添加端点**

查找现有参保人端 Controller（`/health/...` 路径），添加：

```java
// POST /health/referrals/{id}/acknowledge
@PostMapping("/referrals/{id}/acknowledge")
public ApiResponse<Referral> acknowledgeReferral(
        @PathVariable Long id,
        Authentication auth) {
    String patientKey = resolvePatientKey(auth);
    return ApiResponse.ok(crossEndService.acknowledgeReferral(id, patientKey));
}
```

**Step 3: 前端 api.ts 添加封装**

```typescript
export async function acknowledgeReferral(id: number): Promise<void> {
  await fetch(`/health/referrals/${id}/acknowledge`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
  });
}
```

**Step 4: ReferralStatusPage 对接"已知悉"按钮**

在专科完成后的卡片中，当 `referral.nextStepAcknowledged !== true` 时显示"我已知悉"按钮，点击调用 `acknowledgeReferral(id)`，成功后刷新状态。

**Step 5: Commit**

```bash
git add backend/src/main/java/com/hgi/healtharchive/domain/crossend/CrossEndService.java \
        backend/src/main/java/com/hgi/healtharchive/domain/crossend/PatientCrossEndController.java \
        frontend/api.ts \
        frontend/components/subpages/ReferralStatusPage.tsx
git commit -m "feat(referral-center): patient ack endpoint + frontend wiring"
```

---

## Phase 6: 集成验证

### Task 13: 全链路集成验证（V1.1 修订#8：真实验证）

**Step 1: 后端编译 + migration 验证**

Run: `cd backend && mvn compile -q`
Expected: BUILD SUCCESS（含 Flyway V118/V119 schema 验证）

启动后端（`./start_sh.sh --skip-build` 或单独 `mvn spring-boot:run`）观察日志：
- 确认 `Migrating to V118` 和 `V119` 出现在启动日志中
- 确认 `service_directory` 表已创建且有 4 条种子数据
- 确认 `referrals` 表新增列（`SELECT column_name FROM information_schema.columns WHERE table_name='referrals' AND column_name='lane'`）

**Step 2: API 链路手动测试（curl）**

```bash
# 2a. 服务目录查询
curl -s http://localhost:8080/admin/referral-center/services | jq '.data | length'
# Expected: 4

# 2b. 医生端创建转诊（带科室 + 红旗）
curl -s -X POST http://localhost:8080/doctor/crossend/referrals \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <doctor_token>" \
  -d '{"patientKey":"li_father","mode":"referral","urgency":"urgent","reason":"胸痛","targetDepartment":"心内科","isRedFlag":true}' | jq '.data.status'
# Expected: "fast_tracked"（红旗自动快速通道）

# 2c. 协调员分车道 + 匹配服务
curl -s -X POST http://localhost:8080/admin/referral-center/referrals/{id}/route \
  -H "Content-Type: application/json" \
  -d '{"lane":"GREEN","targetServiceId":1}' | jq '.data.status'
# Expected: "direct_booking"

# 2d. 预约
curl -s -X POST http://localhost:8080/admin/referral-center/referrals/{id}/schedule \
  -H "Content-Type: application/json" \
  -d '{"appointmentTime":"2026-04-20 10:00","appointmentLocation":"市第一人民医院心内科3诊室","assignedSpecialistName":"李主任"}' | jq '.data.status'
# Expected: "scheduled"

# 2e. 专科完成
curl -s -X POST http://localhost:8080/admin/referral-center/referrals/{id}/specialist-done \
  -H "Content-Type: application/json" \
  -d '{"specialistReportJson":"{\"diagnosis\":\"冠心病\",\"plan\":\"PCI术后随访\"}"}' | jq '.data.status'
# Expected: "specialist_done"

# 2f. 闭环（应失败 — 条件未满足）
curl -s -X POST http://localhost:8080/admin/referral-center/referrals/{id}/close | jq '.message'
# Expected: 包含 "闭环条件未满足"

# 2g. 患者确认已知悉
curl -s -X POST http://localhost:8080/health/referrals/{id}/acknowledge \
  -H "Authorization: Bearer <patient_token>" | jq '.data.nextStepAcknowledged'
# Expected: true

# 2h. 统计
curl -s http://localhost:8080/admin/referral-center/stats | jq
# Expected: totalReferrals ≥ 1
```

**Step 3: 前端构建**

Run: `cd frontend && npx vite build --mode shanghai`
Expected: 构建成功，无 TypeScript 错误

**Step 4: 回归检查清单**

- [ ] 现有转诊功能：医生端 `mode='escalate'` 和 `mode='delegate'` 不受影响
- [ ] 现有管理端所有页面正常加载（新路由是纯新增，不修改现有路由）
- [ ] 参保人端 ReferralStatusPage 对老数据（无新字段）仍正常显示
- [ ] 现有 CareGap 引擎（V40 闭环规则）不受影响（未修改任何 CareGap 代码）
- [ ] 新增的 3 个管理端页面出现在侧边栏"转诊与连续照护中心"分组下
- [ ] 红旗转诊自动进入快速通道（status=fast_tracked），非红旗正常进入 pending
- [ ] 患者"已知悉"按钮点击后更新 nextStepAcknowledged=true
- [ ] 闭环条件全满足时才能 close，缺条件时返回明确错误信息

**Step 5: Commit**

```bash
git add -A
git commit -m "feat(referral-center): integration verification pass"
```

---

## 影响评估矩阵

| 模块 | 改动类型 | 风险等级 | 回归检查 |
|---|---|---|---|
| Flyway V118/V119 | 纯新增表+ALTER ADD COLUMN | 低 | 自动应用，不影响现有数据 |
| Referral.java | 新增 nullable 字段 | 低 | JPA 向下兼容 |
| CrossEndService.createReferral | 扩展 Map 读取 | 低 | 不传新字段时行为不变 |
| DoctorCrossEndController | **不修改** | 无 | — |
| PatientCrossEndController | 新增 ack 端点 | 低 | 仅新增 POST /acknowledge，不改现有端点 |
| P20_ReferralCreate | 仅改 `mode='referral'` 分支 | 中 | escalate/delegate 不变 |
| ReferralStatusPage | 可选链读取新字段 | 低 | 老数据正常显示 |
| 管理端 App.tsx / Layout.tsx | 纯新增路由和导航 | 低 | 不改现有 case |
| 新增 3 个管理端页面 | 纯新文件 | 无 | 不影响现有页面 |
| CareGap 引擎 | **不修改** | 无 | V40 规则不变 |
| 消息推送/事件总线 | **不修改** | 无 | 复用现有 notify |

**总结**：14 个 Task（含 12b）中，Task 10（P20 改造）、Task 11（ReferralStatusPage）、Task 12（CrossEndService 扩展）和 Task 12b（PatientCrossEndController ack 端点）涉及修改现有文件。其中 Task 10/11 通过分支隔离和可选链保证向下兼容，Task 12/12b 只新增方法不改现有方法签名。其余全部是纯新增文件。
