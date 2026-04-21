# Admin LTC Backend Implementation Plan (Batch 3)

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build real backend APIs for 8 LTC admin pages (applications/assessment/benefits/care-plans/orders/fulfillment/review/kpi), replacing all mock data, and wire ltc-caregivers frontend to the existing endpoint.

**Architecture:** New `domain/ltc/` package with 7 entities + V22 SQL migration. New `AdminLtcCenterController` at `/admin/ltc/` (alongside existing `AdminLtcDispatchController`). `ltc-fulfillment` page reuses existing `LtcServiceRecord` entity. Frontend: update `admin/api.ts` + wire `LtcCaregiversPage.tsx` to real API.

**Tech Stack:** Spring Boot 3 + JPA + MySQL 8 + Flyway V22 + Lombok + `ApiResponse<T>`

**Code conventions (from existing codebase):**
- Controllers: `@RestController @RequiredArgsConstructor @RequestMapping("/admin/ltc")`
- Entities: `@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder` + `@PrePersist/@PreUpdate`
- No try/catch in controllers — `GlobalExceptionHandler` handles errors
- Base package: `com.hgi.healtharchive`
- Maven: `~/LAB/apache-maven-3.9.9/bin/mvn`

**Existing LTC assets (do NOT recreate):**
- `domain/ltcdispatch/LtcCaregiver.java` + `LtcCaregiverRepository` + `GET /admin/ltc/caregivers`
- `domain/record/LtcServiceRecord.java` + `LtcServiceRecordRepository` (for fulfillment)
- `domain/record/LtcMonthlyQuota.java` + `LtcMonthlyQuotaRepository`

**Parallel execution:**
- Phase 1 parallel: Agent-A (V22 SQL) + Agent-B (7 Entity + 7 Repository)
- Phase 2 serial: Agent-C (Service + DTOs + Controller)
- Phase 3 serial: Agent-D (Frontend wiring: api.ts + LtcCaregiversPage)
- Phase 4: Team-lead verify (`mvn compile`)

---

## Task 1 (Agent-A): Flyway V22 Migration

**File:** `backend/src/main/resources/db/migration/V22__ltc_center_tables.sql`

```sql
-- =============================================================================
-- V22: 长护服务管理中心数据表
-- =============================================================================

-- 长护申请单
CREATE TABLE ltc_applications (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key     VARCHAR(50)  NOT NULL,
    patient_name    VARCHAR(100) NOT NULL,
    apply_date      DATE         NOT NULL,
    status          VARCHAR(20)  NOT NULL DEFAULT '待受理',
    materials_ok    BOOLEAN      NOT NULL DEFAULT FALSE,
    assessor_name   VARCHAR(50),
    notes           VARCHAR(500),
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 评估任务
CREATE TABLE ltc_assessments (
    id               BIGINT AUTO_INCREMENT PRIMARY KEY,
    application_id   BIGINT       NOT NULL,
    persona_key      VARCHAR(50)  NOT NULL,
    patient_name     VARCHAR(100) NOT NULL,
    assessor_name    VARCHAR(50),
    scheduled_date   DATE,
    actual_date      DATE,
    ltc_level_result VARCHAR(5),
    status           VARCHAR(20)  NOT NULL DEFAULT '待派评',
    created_at       TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 待遇登记
CREATE TABLE ltc_benefit_enrollments (
    id               BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key      VARCHAR(50)  NOT NULL,
    patient_name     VARCHAR(100) NOT NULL,
    ltc_level        VARCHAR(5)   NOT NULL,
    benefit_standard INT          NOT NULL DEFAULT 0,
    status           VARCHAR(20)  NOT NULL DEFAULT '有效',
    effective_date   DATE,
    next_assess_date DATE,
    caregiver_name   VARCHAR(50),
    created_at       TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at       TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 护理计划项目
CREATE TABLE ltc_care_plan_items (
    id               BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key      VARCHAR(50)  NOT NULL,
    patient_name     VARCHAR(100) NOT NULL,
    service_code     VARCHAR(20)  NOT NULL,
    service_name     VARCHAR(100) NOT NULL,
    category         VARCHAR(20)  NOT NULL,
    frequency        VARCHAR(50),
    responsible_role VARCHAR(50),
    monthly_count    INT          NOT NULL DEFAULT 0,
    unit_cost        DECIMAL(8,2) NOT NULL DEFAULT 0,
    created_at       TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

-- 派单订单
CREATE TABLE ltc_dispatch_orders (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key     VARCHAR(50)  NOT NULL,
    patient_name    VARCHAR(100) NOT NULL,
    service_type    VARCHAR(50)  NOT NULL,
    service_date    DATE         NOT NULL,
    caregiver_name  VARCHAR(50),
    status          VARCHAR(20)  NOT NULL DEFAULT '待派',
    notes           VARCHAR(300),
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 质控审核
CREATE TABLE ltc_review_cases (
    id             BIGINT AUTO_INCREMENT PRIMARY KEY,
    order_id       BIGINT       NOT NULL,
    persona_key    VARCHAR(50)  NOT NULL,
    patient_name   VARCHAR(100) NOT NULL,
    caregiver_name VARCHAR(50),
    reviewer_name  VARCHAR(50),
    evidence_type  VARCHAR(20)  NOT NULL,
    result         VARCHAR(20)  NOT NULL DEFAULT '待审',
    review_date    DATE,
    notes          VARCHAR(300),
    created_at     TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at     TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 照护师绩效
CREATE TABLE ltc_caregiver_kpi (
    id             BIGINT AUTO_INCREMENT PRIMARY KEY,
    caregiver_name VARCHAR(50)  NOT NULL,
    period         VARCHAR(7)   NOT NULL,
    service_count  INT          NOT NULL DEFAULT 0,
    score          DECIMAL(5,1) NOT NULL DEFAULT 0,
    payout_amount  DECIMAL(10,2) NOT NULL DEFAULT 0,
    status         VARCHAR(20)  NOT NULL DEFAULT '待结算',
    created_at     TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

-- ─── 演示数据 ───────────────────────────────────────────────────────────────

INSERT INTO ltc_applications (persona_key, patient_name, apply_date, status, materials_ok, assessor_name, notes) VALUES
('li_father', '李建国', '2025-05-10', '已通过', TRUE, '王评估员', '失能等级4级，材料齐全'),
('li_mother', '王秀英', '2026-01-20', '评估中', TRUE, '张评估员', '慢病合并轻度失能，评估中'),
('u_demo1',   '赵大爷', '2026-02-01', '待受理', FALSE, NULL, NULL),
('u_demo2',   '钱阿姨', '2026-01-05', '已驳回', TRUE, '李评估员', '未达到申请标准');

INSERT INTO ltc_assessments (application_id, persona_key, patient_name, assessor_name, scheduled_date, actual_date, ltc_level_result, status) VALUES
(1, 'li_father', '李建国', '王评估员', '2025-05-20', '2025-05-22', 'L4', '已完成'),
(2, 'li_mother', '王秀英', '张评估员', '2026-02-10', NULL, NULL, '评估中');

INSERT INTO ltc_benefit_enrollments (persona_key, patient_name, ltc_level, benefit_standard, status, effective_date, next_assess_date, caregiver_name) VALUES
('li_father', '李建国', 'L4', 3200, '有效',  '2025-06-01', '2026-06-01', '陈照护师'),
('li_mother', '王秀英', 'L2', 1200, '待复评','2025-08-01', '2026-02-28', '李护工');

INSERT INTO ltc_care_plan_items (persona_key, patient_name, service_code, service_name, category, frequency, responsible_role, monthly_count, unit_cost) VALUES
('li_father', '李建国', 'S001', '晨间护理',   '生活照护', '每日1次', '照护师', 28, 25.00),
('li_father', '李建国', 'S002', '协助进食',   '生活照护', '三餐', '照护师', 84, 12.00),
('li_father', '李建国', 'S011', '压疮预防护理','临床护理', '每日1次', '护士',  28, 35.00),
('li_father', '李建国', 'S021', '关节活动训练','康复训练', '隔日1次', '康复师', 14, 45.00),
('li_mother', '王秀英', 'S001', '晨间护理',   '生活照护', '每日1次', '照护师', 28, 25.00),
('li_mother', '王秀英', 'S004', '协助沐浴',   '生活照护', '每周2次', '照护师',  8, 30.00);

INSERT INTO ltc_dispatch_orders (persona_key, patient_name, service_type, service_date, caregiver_name, status, notes) VALUES
('li_father', '李建国', '晨间护理',   '2026-03-01', '陈照护师', '已完成', NULL),
('li_father', '李建国', '协助进食',   '2026-03-01', '陈照护师', '已完成', NULL),
('li_father', '李建国', '压疮预防护理','2026-03-02', '王阿姨',  '进行中', NULL),
('li_father', '李建国', '关节活动训练','2026-03-03', NULL,      '待派',   NULL),
('li_mother', '王秀英', '晨间护理',   '2026-03-01', '李护工',  '已完成', NULL),
('li_mother', '王秀英', '协助沐浴',   '2026-03-02', '李护工',  '待派',   NULL);

INSERT INTO ltc_review_cases (order_id, persona_key, patient_name, caregiver_name, reviewer_name, evidence_type, result, review_date, notes) VALUES
(1, 'li_father', '李建国', '陈照护师', '质控员A', 'GPS',  '通过',   '2026-03-01', NULL),
(2, 'li_father', '李建国', '陈照护师', '质控员A', '照片', '通过',   '2026-03-01', NULL),
(5, 'li_mother', '王秀英', '李护工',   '质控员B', 'GPS',  '待审',   NULL, NULL),
(3, 'li_father', '李建国', '王阿姨',   '质控员A', '录音', '待补',   NULL, '录音文件缺失');

INSERT INTO ltc_caregiver_kpi (caregiver_name, period, service_count, score, payout_amount, status) VALUES
('陈照护师', '2026-02', 68, 92.5, 4250.00, '已结算'),
('李护工',   '2026-02', 45, 85.0, 2800.00, '已结算'),
('王阿姨',   '2026-02', 52, 78.5, 3100.00, '待结算'),
('张护理',   '2026-02', 38, 88.0, 2400.00, '待结算');
```

**验证：**
```bash
ls /Users/qq.huang/GRYBY/backend/src/main/resources/db/migration/V22__ltc_center_tables.sql
```

---

## Task 2 (Agent-B): 7 Entity + 7 Repository

**Base package:** `backend/src/main/java/com/hgi/healtharchive/domain/ltc/`

```bash
mkdir -p /Users/qq.huang/GRYBY/backend/src/main/java/com/hgi/healtharchive/domain/ltc
```

### LtcApplication.java

```java
package com.hgi.healtharchive.domain.ltc;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "ltc_applications")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcApplication {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @Column(name = "patient_name", nullable = false, length = 100)
    private String patientName;

    @Column(name = "apply_date", nullable = false)
    private LocalDate applyDate;

    @Column(name = "status", nullable = false, length = 20)
    private String status;

    @Column(name = "materials_ok", nullable = false)
    private Boolean materialsOk;

    @Column(name = "assessor_name", length = 50)
    private String assessorName;

    @Column(name = "notes", length = 500)
    private String notes;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist void onCreate() { createdAt = updatedAt = LocalDateTime.now(); }
    @PreUpdate  void onUpdate() { updatedAt = LocalDateTime.now(); }
}
```

### LtcApplicationRepository.java

```java
package com.hgi.healtharchive.domain.ltc;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LtcApplicationRepository extends JpaRepository<LtcApplication, Long> {
    List<LtcApplication> findAllByOrderByApplyDateDesc();
    List<LtcApplication> findByStatus(String status);
}
```

### LtcAssessment.java

```java
package com.hgi.healtharchive.domain.ltc;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "ltc_assessments")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcAssessment {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "application_id", nullable = false)
    private Long applicationId;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @Column(name = "patient_name", nullable = false, length = 100)
    private String patientName;

    @Column(name = "assessor_name", length = 50)
    private String assessorName;

    @Column(name = "scheduled_date")
    private LocalDate scheduledDate;

    @Column(name = "actual_date")
    private LocalDate actualDate;

    @Column(name = "ltc_level_result", length = 5)
    private String ltcLevelResult;

    @Column(name = "status", nullable = false, length = 20)
    private String status;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist void onCreate() { createdAt = updatedAt = LocalDateTime.now(); }
    @PreUpdate  void onUpdate() { updatedAt = LocalDateTime.now(); }
}
```

### LtcAssessmentRepository.java

```java
package com.hgi.healtharchive.domain.ltc;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LtcAssessmentRepository extends JpaRepository<LtcAssessment, Long> {
    List<LtcAssessment> findAllByOrderByScheduledDateAsc();
    List<LtcAssessment> findByStatus(String status);
}
```

### LtcBenefitEnrollment.java

```java
package com.hgi.healtharchive.domain.ltc;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "ltc_benefit_enrollments")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcBenefitEnrollment {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @Column(name = "patient_name", nullable = false, length = 100)
    private String patientName;

    @Column(name = "ltc_level", nullable = false, length = 5)
    private String ltcLevel;

    @Column(name = "benefit_standard", nullable = false)
    private Integer benefitStandard;

    @Column(name = "status", nullable = false, length = 20)
    private String status;

    @Column(name = "effective_date")
    private LocalDate effectiveDate;

    @Column(name = "next_assess_date")
    private LocalDate nextAssessDate;

    @Column(name = "caregiver_name", length = 50)
    private String caregiverName;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist void onCreate() { createdAt = updatedAt = LocalDateTime.now(); }
    @PreUpdate  void onUpdate() { updatedAt = LocalDateTime.now(); }
}
```

### LtcBenefitEnrollmentRepository.java

```java
package com.hgi.healtharchive.domain.ltc;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LtcBenefitEnrollmentRepository extends JpaRepository<LtcBenefitEnrollment, Long> {
    List<LtcBenefitEnrollment> findAllByOrderByEffectiveDateDesc();
    List<LtcBenefitEnrollment> findByStatus(String status);
}
```

### LtcCarePlanItem.java

```java
package com.hgi.healtharchive.domain.ltc;

import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "ltc_care_plan_items")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcCarePlanItem {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @Column(name = "patient_name", nullable = false, length = 100)
    private String patientName;

    @Column(name = "service_code", nullable = false, length = 20)
    private String serviceCode;

    @Column(name = "service_name", nullable = false, length = 100)
    private String serviceName;

    @Column(name = "category", nullable = false, length = 20)
    private String category;

    @Column(name = "frequency", length = 50)
    private String frequency;

    @Column(name = "responsible_role", length = 50)
    private String responsibleRole;

    @Column(name = "monthly_count", nullable = false)
    private Integer monthlyCount;

    @Column(name = "unit_cost", nullable = false, precision = 8, scale = 2)
    private BigDecimal unitCost;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @PrePersist void onCreate() { createdAt = LocalDateTime.now(); }
}
```

### LtcCarePlanItemRepository.java

```java
package com.hgi.healtharchive.domain.ltc;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LtcCarePlanItemRepository extends JpaRepository<LtcCarePlanItem, Long> {
    List<LtcCarePlanItem> findByPersonaKeyOrderByCategoryAsc(String personaKey);
    List<LtcCarePlanItem> findAllByOrderByPersonaKeyAscCategoryAsc();
}
```

### LtcDispatchOrder.java

```java
package com.hgi.healtharchive.domain.ltc;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "ltc_dispatch_orders")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcDispatchOrder {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @Column(name = "patient_name", nullable = false, length = 100)
    private String patientName;

    @Column(name = "service_type", nullable = false, length = 50)
    private String serviceType;

    @Column(name = "service_date", nullable = false)
    private LocalDate serviceDate;

    @Column(name = "caregiver_name", length = 50)
    private String caregiverName;

    @Column(name = "status", nullable = false, length = 20)
    private String status;

    @Column(name = "notes", length = 300)
    private String notes;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist void onCreate() { createdAt = updatedAt = LocalDateTime.now(); }
    @PreUpdate  void onUpdate() { updatedAt = LocalDateTime.now(); }
}
```

### LtcDispatchOrderRepository.java

```java
package com.hgi.healtharchive.domain.ltc;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LtcDispatchOrderRepository extends JpaRepository<LtcDispatchOrder, Long> {
    List<LtcDispatchOrder> findAllByOrderByServiceDateDesc();
    List<LtcDispatchOrder> findByStatus(String status);
    List<LtcDispatchOrder> findByPersonaKey(String personaKey);
}
```

### LtcReviewCase.java

```java
package com.hgi.healtharchive.domain.ltc;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "ltc_review_cases")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcReviewCase {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "order_id", nullable = false)
    private Long orderId;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @Column(name = "patient_name", nullable = false, length = 100)
    private String patientName;

    @Column(name = "caregiver_name", length = 50)
    private String caregiverName;

    @Column(name = "reviewer_name", length = 50)
    private String reviewerName;

    @Column(name = "evidence_type", nullable = false, length = 20)
    private String evidenceType;

    @Column(name = "result", nullable = false, length = 20)
    private String result;

    @Column(name = "review_date")
    private LocalDate reviewDate;

    @Column(name = "notes", length = 300)
    private String notes;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist void onCreate() { createdAt = updatedAt = LocalDateTime.now(); }
    @PreUpdate  void onUpdate() { updatedAt = LocalDateTime.now(); }
}
```

### LtcReviewCaseRepository.java

```java
package com.hgi.healtharchive.domain.ltc;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LtcReviewCaseRepository extends JpaRepository<LtcReviewCase, Long> {
    List<LtcReviewCase> findAllByOrderByCreatedAtDesc();
    List<LtcReviewCase> findByResult(String result);
}
```

### LtcCaregiverKpi.java

```java
package com.hgi.healtharchive.domain.ltc;

import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "ltc_caregiver_kpi")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcCaregiverKpi {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "caregiver_name", nullable = false, length = 50)
    private String caregiverName;

    @Column(name = "period", nullable = false, length = 7)
    private String period;

    @Column(name = "service_count", nullable = false)
    private Integer serviceCount;

    @Column(name = "score", nullable = false, precision = 5, scale = 1)
    private BigDecimal score;

    @Column(name = "payout_amount", nullable = false, precision = 10, scale = 2)
    private BigDecimal payoutAmount;

    @Column(name = "status", nullable = false, length = 20)
    private String status;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @PrePersist void onCreate() { createdAt = LocalDateTime.now(); }
}
```

### LtcCaregiverKpiRepository.java

```java
package com.hgi.healtharchive.domain.ltc;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LtcCaregiverKpiRepository extends JpaRepository<LtcCaregiverKpi, Long> {
    List<LtcCaregiverKpi> findByPeriodOrderByCaregiverNameAsc(String period);
    List<LtcCaregiverKpi> findAllByOrderByPeriodDescCaregiverNameAsc();
}
```

**Verify:**
```bash
ls /Users/qq.huang/GRYBY/backend/src/main/java/com/hgi/healtharchive/domain/ltc/
# Expected: 14 files (7 entity + 7 repo)
```

---

## Task 3 (Agent-C): Service + DTOs + Controller

Wait for Task 1 and Task 2 to complete first.

**Base package:** `backend/src/main/java/com/hgi/healtharchive/domain/ltc/`

### Step 1: Read existing files for context

```bash
# Confirm LtcServiceRecord fields
head -60 /Users/qq.huang/GRYBY/backend/src/main/java/com/hgi/healtharchive/domain/record/LtcServiceRecord.java
# Confirm ApiResponse package
find /Users/qq.huang/GRYBY/backend/src/main/java -name "ApiResponse.java"
```

### Step 2: Create 8 DTO files

**LtcApplicationDto.java**
```java
package com.hgi.healtharchive.domain.ltc;
import lombok.Data;

@Data
public class LtcApplicationDto {
    private String id, personaKey, patientName, applyDate;
    private String status, assessorName, notes;
    private Boolean materialsOk;
}
```

**LtcAssessmentDto.java**
```java
package com.hgi.healtharchive.domain.ltc;
import lombok.Data;

@Data
public class LtcAssessmentDto {
    private String id, personaKey, patientName, assessorName;
    private String scheduledDate, actualDate, ltcLevelResult, status;
}
```

**LtcBenefitEnrollmentDto.java**
```java
package com.hgi.healtharchive.domain.ltc;
import lombok.Data;

@Data
public class LtcBenefitEnrollmentDto {
    private String id, personaKey, patientName, ltcLevel;
    private Integer benefitStandard;
    private String status, effectiveDate, nextAssessDate, caregiverName;
}
```

**LtcCarePlanItemDto.java**
```java
package com.hgi.healtharchive.domain.ltc;
import lombok.Data;
import java.math.BigDecimal;

@Data
public class LtcCarePlanItemDto {
    private String id, personaKey, patientName, serviceCode, serviceName;
    private String category, frequency, responsibleRole;
    private Integer monthlyCount;
    private BigDecimal unitCost;
}
```

**LtcDispatchOrderDto.java**
```java
package com.hgi.healtharchive.domain.ltc;
import lombok.Data;

@Data
public class LtcDispatchOrderDto {
    private String id, personaKey, patientName, serviceType;
    private String serviceDate, caregiverName, status, notes;
}
```

**LtcFulfillmentDto.java** (wraps existing LtcServiceRecord)
```java
package com.hgi.healtharchive.domain.ltc;
import lombok.Data;
import java.math.BigDecimal;

@Data
public class LtcFulfillmentDto {
    private String id, personaKey, serviceDate, serviceType, caregiverName, status;
    private Integer durationHours;
    private BigDecimal fundPaid, personalPaid;
}
```

**LtcReviewCaseDto.java**
```java
package com.hgi.healtharchive.domain.ltc;
import lombok.Data;

@Data
public class LtcReviewCaseDto {
    private String id, personaKey, patientName, caregiverName;
    private String reviewerName, evidenceType, result, reviewDate, notes;
}
```

**LtcCaregiverKpiDto.java**
```java
package com.hgi.healtharchive.domain.ltc;
import lombok.Data;
import java.math.BigDecimal;

@Data
public class LtcCaregiverKpiDto {
    private String id, caregiverName, period, status;
    private Integer serviceCount;
    private BigDecimal score, payoutAmount;
}
```

### Step 3: Create AdminLtcCenterService.java

```java
package com.hgi.healtharchive.domain.ltc;

import com.hgi.healtharchive.domain.record.LtcServiceRecord;
import com.hgi.healtharchive.domain.record.LtcServiceRecordRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AdminLtcCenterService {

    private final LtcApplicationRepository applicationRepo;
    private final LtcAssessmentRepository assessmentRepo;
    private final LtcBenefitEnrollmentRepository benefitRepo;
    private final LtcCarePlanItemRepository carePlanRepo;
    private final LtcDispatchOrderRepository orderRepo;
    private final LtcReviewCaseRepository reviewRepo;
    private final LtcCaregiverKpiRepository kpiRepo;
    private final LtcServiceRecordRepository serviceRecordRepo;

    // ── Applications ────────────────────────────────────────────────────────

    public List<LtcApplicationDto> getApplications(String status) {
        List<LtcApplication> list = (status != null && !status.isBlank())
                ? applicationRepo.findByStatus(status)
                : applicationRepo.findAllByOrderByApplyDateDesc();
        return list.stream().map(a -> {
            LtcApplicationDto dto = new LtcApplicationDto();
            dto.setId(String.valueOf(a.getId()));
            dto.setPersonaKey(a.getPersonaKey());
            dto.setPatientName(a.getPatientName());
            dto.setApplyDate(a.getApplyDate() != null ? a.getApplyDate().toString() : null);
            dto.setStatus(a.getStatus());
            dto.setMaterialsOk(a.getMaterialsOk());
            dto.setAssessorName(a.getAssessorName());
            dto.setNotes(a.getNotes());
            return dto;
        }).collect(Collectors.toList());
    }

    // ── Assessments ─────────────────────────────────────────────────────────

    public List<LtcAssessmentDto> getAssessments(String status) {
        List<LtcAssessment> list = (status != null && !status.isBlank())
                ? assessmentRepo.findByStatus(status)
                : assessmentRepo.findAllByOrderByScheduledDateAsc();
        return list.stream().map(a -> {
            LtcAssessmentDto dto = new LtcAssessmentDto();
            dto.setId(String.valueOf(a.getId()));
            dto.setPersonaKey(a.getPersonaKey());
            dto.setPatientName(a.getPatientName());
            dto.setAssessorName(a.getAssessorName());
            dto.setScheduledDate(a.getScheduledDate() != null ? a.getScheduledDate().toString() : null);
            dto.setActualDate(a.getActualDate() != null ? a.getActualDate().toString() : null);
            dto.setLtcLevelResult(a.getLtcLevelResult());
            dto.setStatus(a.getStatus());
            return dto;
        }).collect(Collectors.toList());
    }

    // ── Benefits ─────────────────────────────────────────────────────────────

    public List<LtcBenefitEnrollmentDto> getBenefits(String status) {
        List<LtcBenefitEnrollment> list = (status != null && !status.isBlank())
                ? benefitRepo.findByStatus(status)
                : benefitRepo.findAllByOrderByEffectiveDateDesc();
        return list.stream().map(b -> {
            LtcBenefitEnrollmentDto dto = new LtcBenefitEnrollmentDto();
            dto.setId(String.valueOf(b.getId()));
            dto.setPersonaKey(b.getPersonaKey());
            dto.setPatientName(b.getPatientName());
            dto.setLtcLevel(b.getLtcLevel());
            dto.setBenefitStandard(b.getBenefitStandard());
            dto.setStatus(b.getStatus());
            dto.setEffectiveDate(b.getEffectiveDate() != null ? b.getEffectiveDate().toString() : null);
            dto.setNextAssessDate(b.getNextAssessDate() != null ? b.getNextAssessDate().toString() : null);
            dto.setCaregiverName(b.getCaregiverName());
            return dto;
        }).collect(Collectors.toList());
    }

    // ── Care Plans ────────────────────────────────────────────────────────────

    public List<LtcCarePlanItemDto> getCarePlanItems(String personaKey) {
        List<LtcCarePlanItem> list = (personaKey != null && !personaKey.isBlank())
                ? carePlanRepo.findByPersonaKeyOrderByCategoryAsc(personaKey)
                : carePlanRepo.findAllByOrderByPersonaKeyAscCategoryAsc();
        return list.stream().map(c -> {
            LtcCarePlanItemDto dto = new LtcCarePlanItemDto();
            dto.setId(String.valueOf(c.getId()));
            dto.setPersonaKey(c.getPersonaKey());
            dto.setPatientName(c.getPatientName());
            dto.setServiceCode(c.getServiceCode());
            dto.setServiceName(c.getServiceName());
            dto.setCategory(c.getCategory());
            dto.setFrequency(c.getFrequency());
            dto.setResponsibleRole(c.getResponsibleRole());
            dto.setMonthlyCount(c.getMonthlyCount());
            dto.setUnitCost(c.getUnitCost());
            return dto;
        }).collect(Collectors.toList());
    }

    // ── Orders ────────────────────────────────────────────────────────────────

    public List<LtcDispatchOrderDto> getOrders(String status) {
        List<LtcDispatchOrder> list = (status != null && !status.isBlank())
                ? orderRepo.findByStatus(status)
                : orderRepo.findAllByOrderByServiceDateDesc();
        return list.stream().map(o -> {
            LtcDispatchOrderDto dto = new LtcDispatchOrderDto();
            dto.setId(String.valueOf(o.getId()));
            dto.setPersonaKey(o.getPersonaKey());
            dto.setPatientName(o.getPatientName());
            dto.setServiceType(o.getServiceType());
            dto.setServiceDate(o.getServiceDate() != null ? o.getServiceDate().toString() : null);
            dto.setCaregiverName(o.getCaregiverName());
            dto.setStatus(o.getStatus());
            dto.setNotes(o.getNotes());
            return dto;
        }).collect(Collectors.toList());
    }

    // ── Fulfillment (reuse LtcServiceRecord) ─────────────────────────────────

    public List<LtcFulfillmentDto> getFulfillment(String personaKey) {
        List<LtcServiceRecord> list = (personaKey != null && !personaKey.isBlank())
                ? serviceRecordRepo.findByPersonaKeyOrderByServiceDateDesc(personaKey)
                : serviceRecordRepo.findAll();
        return list.stream().map(r -> {
            LtcFulfillmentDto dto = new LtcFulfillmentDto();
            dto.setId(String.valueOf(r.getId()));
            dto.setPersonaKey(r.getPersonaKey());
            dto.setServiceDate(r.getServiceDate() != null ? r.getServiceDate().toString() : null);
            dto.setServiceType(r.getServiceType());
            dto.setCaregiverName(r.getCaregiverName());
            dto.setStatus(r.getStatus());
            dto.setDurationHours(r.getDurationHours());
            dto.setFundPaid(r.getFundPaid());
            dto.setPersonalPaid(r.getPersonalPaid());
            return dto;
        }).collect(Collectors.toList());
    }

    // ── Review ────────────────────────────────────────────────────────────────

    public List<LtcReviewCaseDto> getReviewCases(String result) {
        List<LtcReviewCase> list = (result != null && !result.isBlank())
                ? reviewRepo.findByResult(result)
                : reviewRepo.findAllByOrderByCreatedAtDesc();
        return list.stream().map(r -> {
            LtcReviewCaseDto dto = new LtcReviewCaseDto();
            dto.setId(String.valueOf(r.getId()));
            dto.setPersonaKey(r.getPersonaKey());
            dto.setPatientName(r.getPatientName());
            dto.setCaregiverName(r.getCaregiverName());
            dto.setReviewerName(r.getReviewerName());
            dto.setEvidenceType(r.getEvidenceType());
            dto.setResult(r.getResult());
            dto.setReviewDate(r.getReviewDate() != null ? r.getReviewDate().toString() : null);
            dto.setNotes(r.getNotes());
            return dto;
        }).collect(Collectors.toList());
    }

    // ── KPI ──────────────────────────────────────────────────────────────────

    public List<LtcCaregiverKpiDto> getKpi(String period) {
        List<LtcCaregiverKpi> list = (period != null && !period.isBlank())
                ? kpiRepo.findByPeriodOrderByCaregiverNameAsc(period)
                : kpiRepo.findAllByOrderByPeriodDescCaregiverNameAsc();
        return list.stream().map(k -> {
            LtcCaregiverKpiDto dto = new LtcCaregiverKpiDto();
            dto.setId(String.valueOf(k.getId()));
            dto.setCaregiverName(k.getCaregiverName());
            dto.setPeriod(k.getPeriod());
            dto.setServiceCount(k.getServiceCount());
            dto.setScore(k.getScore());
            dto.setPayoutAmount(k.getPayoutAmount());
            dto.setStatus(k.getStatus());
            return dto;
        }).collect(Collectors.toList());
    }
}
```

### Step 4: Create AdminLtcCenterController.java

First confirm ApiResponse package:
```bash
find /Users/qq.huang/GRYBY/backend/src/main/java -name "ApiResponse.java"
# Expected: .../common/ApiResponse.java
```

```java
package com.hgi.healtharchive.domain.ltc;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/admin/ltc")
@RequiredArgsConstructor
public class AdminLtcCenterController {

    private final AdminLtcCenterService service;

    @GetMapping("/applications")
    public ApiResponse<List<LtcApplicationDto>> applications(
            @RequestParam(required = false) String status) {
        return ApiResponse.ok(service.getApplications(status));
    }

    @GetMapping("/assessments")
    public ApiResponse<List<LtcAssessmentDto>> assessments(
            @RequestParam(required = false) String status) {
        return ApiResponse.ok(service.getAssessments(status));
    }

    @GetMapping("/benefits")
    public ApiResponse<List<LtcBenefitEnrollmentDto>> benefits(
            @RequestParam(required = false) String status) {
        return ApiResponse.ok(service.getBenefits(status));
    }

    @GetMapping("/care-plans")
    public ApiResponse<List<LtcCarePlanItemDto>> carePlans(
            @RequestParam(required = false) String personaKey) {
        return ApiResponse.ok(service.getCarePlanItems(personaKey));
    }

    @GetMapping("/orders")
    public ApiResponse<List<LtcDispatchOrderDto>> orders(
            @RequestParam(required = false) String status) {
        return ApiResponse.ok(service.getOrders(status));
    }

    @GetMapping("/fulfillment")
    public ApiResponse<List<LtcFulfillmentDto>> fulfillment(
            @RequestParam(required = false) String personaKey) {
        return ApiResponse.ok(service.getFulfillment(personaKey));
    }

    @GetMapping("/review")
    public ApiResponse<List<LtcReviewCaseDto>> review(
            @RequestParam(required = false) String result) {
        return ApiResponse.ok(service.getReviewCases(result));
    }

    @GetMapping("/kpi")
    public ApiResponse<List<LtcCaregiverKpiDto>> kpi(
            @RequestParam(required = false) String period) {
        return ApiResponse.ok(service.getKpi(period));
    }
}
```

### Step 5: Compile

```bash
cd /Users/qq.huang/GRYBY/backend
~/LAB/apache-maven-3.9.9/bin/mvn compile -q 2>&1 | tail -20
```

Expected: `BUILD SUCCESS`

---

## Task 4 (Agent-D): Frontend Wiring

**Files:**
- Modify: `frontend/admin/api.ts`
- Modify: `frontend/admin/pages/LtcCaregiversPage.tsx`

### Step 1: Read current api.ts to find where to add

```bash
grep -n "getLtcCaregivers\|LtcCaregiverItem\|admin/ltc" /Users/qq.huang/GRYBY/frontend/admin/api.ts
```

### Step 2: Add new API types and functions to api.ts

Find the existing `LtcCaregiverItem` and `getLtcCaregivers` in api.ts and add after them:

```typescript
// ── LTC Center API types ──────────────────────────────────────────────────

export interface LtcApplicationItem {
  id: string; personaKey: string; patientName: string; applyDate: string;
  status: string; materialsOk: boolean; assessorName: string | null; notes: string | null;
}

export interface LtcAssessmentItem {
  id: string; personaKey: string; patientName: string; assessorName: string | null;
  scheduledDate: string | null; actualDate: string | null;
  ltcLevelResult: string | null; status: string;
}

export interface LtcBenefitEnrollmentItem {
  id: string; personaKey: string; patientName: string; ltcLevel: string;
  benefitStandard: number; status: string; effectiveDate: string | null;
  nextAssessDate: string | null; caregiverName: string | null;
}

export interface LtcCarePlanItemType {
  id: string; personaKey: string; patientName: string;
  serviceCode: string; serviceName: string; category: string;
  frequency: string | null; responsibleRole: string | null;
  monthlyCount: number; unitCost: number;
}

export interface LtcDispatchOrderItem {
  id: string; personaKey: string; patientName: string; serviceType: string;
  serviceDate: string; caregiverName: string | null; status: string; notes: string | null;
}

export interface LtcFulfillmentItem {
  id: string; personaKey: string; serviceDate: string; serviceType: string;
  caregiverName: string; status: string; durationHours: number;
  fundPaid: number; personalPaid: number;
}

export interface LtcReviewCaseItem {
  id: string; personaKey: string; patientName: string; caregiverName: string | null;
  reviewerName: string | null; evidenceType: string; result: string;
  reviewDate: string | null; notes: string | null;
}

export interface LtcKpiItem {
  id: string; caregiverName: string; period: string;
  serviceCount: number; score: number; payoutAmount: number; status: string;
}

// ── LTC Center API functions ──────────────────────────────────────────────

export const getLtcApplications = (status?: string): Promise<LtcApplicationItem[]> =>
  adminRequest<LtcApplicationItem[]>(`/admin/ltc/applications${status ? `?status=${encodeURIComponent(status)}` : ''}`);

export const getLtcAssessments = (status?: string): Promise<LtcAssessmentItem[]> =>
  adminRequest<LtcAssessmentItem[]>(`/admin/ltc/assessments${status ? `?status=${encodeURIComponent(status)}` : ''}`);

export const getLtcBenefits = (status?: string): Promise<LtcBenefitEnrollmentItem[]> =>
  adminRequest<LtcBenefitEnrollmentItem[]>(`/admin/ltc/benefits${status ? `?status=${encodeURIComponent(status)}` : ''}`);

export const getLtcCarePlans = (personaKey?: string): Promise<LtcCarePlanItemType[]> =>
  adminRequest<LtcCarePlanItemType[]>(`/admin/ltc/care-plans${personaKey ? `?personaKey=${encodeURIComponent(personaKey)}` : ''}`);

export const getLtcOrders = (status?: string): Promise<LtcDispatchOrderItem[]> =>
  adminRequest<LtcDispatchOrderItem[]>(`/admin/ltc/orders${status ? `?status=${encodeURIComponent(status)}` : ''}`);

export const getLtcFulfillment = (personaKey?: string): Promise<LtcFulfillmentItem[]> =>
  adminRequest<LtcFulfillmentItem[]>(`/admin/ltc/fulfillment${personaKey ? `?personaKey=${encodeURIComponent(personaKey)}` : ''}`);

export const getLtcReview = (result?: string): Promise<LtcReviewCaseItem[]> =>
  adminRequest<LtcReviewCaseItem[]>(`/admin/ltc/review${result ? `?result=${encodeURIComponent(result)}` : ''}`);

export const getLtcKpi = (period?: string): Promise<LtcKpiItem[]> =>
  adminRequest<LtcKpiItem[]>(`/admin/ltc/kpi${period ? `?period=${encodeURIComponent(period)}` : ''}`);
```

### Step 3: Wire LtcCaregiversPage.tsx to real API

Read the current file first:
```bash
head -50 /Users/qq.huang/GRYBY/frontend/admin/pages/LtcCaregiversPage.tsx
```

The existing `MOCK_CAREGIVERS` array should be replaced with a `useEffect` + `useState` API call pattern. Follow this pattern (used elsewhere in the admin frontend):

```typescript
// At the top of the component (after the MOCK_ data is removed):
import { getLtcCaregivers, LtcCaregiverItem } from '../api';

// Inside the component:
const [caregivers, setCaregivers] = React.useState<LtcCaregiverItem[]>([]);
const [loading, setLoading] = React.useState(true);

React.useEffect(() => {
  getLtcCaregivers()
    .then(setCaregivers)
    .catch(() => setCaregivers([])) // falls back to empty on error
    .finally(() => setLoading(false));
}, []);
```

Replace references to `MOCK_CAREGIVERS` with `caregivers`.
For stat cards, update to use `caregivers` (same filter logic).
Keep the table rendering the same — just change the data source.

### Step 4: TypeScript check

```bash
cd /Users/qq.huang/GRYBY/frontend
npx tsc --noEmit 2>&1 | head -20
```

Expected: no output (no errors).

---

## Task 5: Verify

```bash
# 1. Confirm all new files
ls /Users/qq.huang/GRYBY/backend/src/main/java/com/hgi/healtharchive/domain/ltc/
# Expected: 14 entity/repo + 8 DTO + Service + Controller = 24 files

ls /Users/qq.huang/GRYBY/backend/src/main/resources/db/migration/V22*
# Expected: V22__ltc_center_tables.sql

# 2. Compile
cd /Users/qq.huang/GRYBY/backend
~/LAB/apache-maven-3.9.9/bin/mvn compile -q 2>&1 | tail -5
# Expected: BUILD SUCCESS

# 3. TypeScript
cd /Users/qq.huang/GRYBY/frontend
npx tsc --noEmit 2>&1 | head -10
# Expected: no output
```

---

## Parallel Execution Plan

| Phase | Agent | Tasks | Parallel? |
|-------|-------|-------|-----------|
| 1 | agent-sql | Task 1 (V22 SQL) | YES, with agent-entity |
| 1 | agent-entity | Task 2 (14 Entity/Repo files) | YES, with agent-sql |
| 2 | agent-service | Task 3 (Service + DTOs + Controller) | After Phase 1 |
| 3 | agent-frontend | Task 4 (api.ts + LtcCaregiversPage) | After Phase 1 (independent from Phase 2) |
| 4 | team-lead | Task 5 (compile + tsc verify) | After Phase 2+3 |

Note: Phase 3 (frontend) can start as soon as Phase 1 is done (doesn't need the Service/Controller code).
