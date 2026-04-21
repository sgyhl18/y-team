# Admin LTC Config Backend Implementation Plan (Batch 4)

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 为长护配置五个管理页面（服务目录、SOP模板、风险规则、护理计划模板、KPI规则）实现后端API。

**Architecture:** 新建 `domain/ltcconfig/` 包，V23 迁移 9 张表（含 JSON 列存储嵌套数据），`AdminLtcConfigController` 挂载在 `/admin/ltc/config`，9 个 GET 端点。

**Tech Stack:** Spring Boot 3 + JPA + MySQL 8 + Flyway V23 + Lombok + `ApiResponse<T>`

**Code conventions:** 同前几个 Batch，`@RestController @RequiredArgsConstructor`，`ApiResponse.ok(data)`，package `com.hgi.healtharchive.domain.ltcconfig`

**并行分工：**
- Phase 1 并行：Agent-A（V23 SQL）+ Agent-B（Entity + Repository）
- Phase 2 串行：Agent-C（Service + DTO + Controller）
- Phase 3：验证（mvn compile）

---

## Task 1（Agent-A）：Flyway V23 迁移文件

**File:** `backend/src/main/resources/db/migration/V23__ltc_config_tables.sql`

```sql
-- =============================================================================
-- V23: 长护配置管理数据表
-- =============================================================================

-- 服务项目库
CREATE TABLE ltc_service_items (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    code          VARCHAR(20)  NOT NULL UNIQUE,
    name          VARCHAR(100) NOT NULL,
    category      VARCHAR(20)  NOT NULL,
    roles_json    TEXT,
    min_duration  INT          NOT NULL DEFAULT 30,
    payer         VARCHAR(20)  NOT NULL DEFAULT '长护基金',
    need_order    BOOLEAN      NOT NULL DEFAULT FALSE,
    need_consent  BOOLEAN      NOT NULL DEFAULT FALSE,
    version       VARCHAR(10)  NOT NULL DEFAULT 'v1',
    status        VARCHAR(10)  NOT NULL DEFAULT '发布',
    created_at    TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

-- SOP模板
CREATE TABLE ltc_sop_templates (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    code        VARCHAR(20)  NOT NULL UNIQUE,
    name        VARCHAR(100) NOT NULL,
    role        VARCHAR(20)  NOT NULL,
    version     VARCHAR(10)  NOT NULL DEFAULT 'v1.0',
    steps_json  TEXT,
    updated_at  DATE,
    created_at  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

-- 风险规则：硬触发
CREATE TABLE ltc_risk_hard_triggers (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    condition_text VARCHAR(300) NOT NULL,
    trigger_color VARCHAR(10)  NOT NULL DEFAULT 'RED',
    validity_days INT          NOT NULL DEFAULT 14,
    enabled       BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

-- 风险规则：评分域（含因子 JSON）
CREATE TABLE ltc_risk_score_domains (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    label        VARCHAR(50)  NOT NULL,
    domain_key   VARCHAR(30)  NOT NULL UNIQUE,
    max_score    INT          NOT NULL DEFAULT 6,
    factors_json TEXT,
    created_at   TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

-- 风险规则：评分阈值（单行配置）
CREATE TABLE ltc_risk_threshold_config (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    red_min     INT NOT NULL DEFAULT 12,
    yellow_min  INT NOT NULL DEFAULT 6,
    yellow_max  INT NOT NULL DEFAULT 11,
    updated_at  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 护理计划基础模板
CREATE TABLE ltc_plan_base_templates (
    id                 BIGINT AUTO_INCREMENT PRIMARY KEY,
    code               VARCHAR(30)  NOT NULL UNIQUE,
    name               VARCHAR(100) NOT NULL,
    level_badge        VARCHAR(10)  NOT NULL,
    mode_badge         VARCHAR(10)  NOT NULL,
    cognitive_tag      VARCHAR(50),
    min_freq           VARCHAR(20),
    default_duration   VARCHAR(20),
    mandatory_modules  TEXT,
    notes              VARCHAR(300),
    version            VARCHAR(10)  NOT NULL DEFAULT 'v2.1',
    active             BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at         TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

-- 护理计划 ADD-ON 规则
CREATE TABLE ltc_plan_addon_rules (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    code         VARCHAR(30)  NOT NULL UNIQUE,
    name         VARCHAR(100) NOT NULL,
    trigger_expr VARCHAR(100) NOT NULL,
    evidence     VARCHAR(200),
    adds_json    TEXT,
    configs_json TEXT,
    active       BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at   TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

-- KPI规则（基础/扣分/加分合并一张表）
CREATE TABLE ltc_kpi_rules (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    rule_type   VARCHAR(20)  NOT NULL,
    name        VARCHAR(100) NOT NULL,
    score       INT          NOT NULL DEFAULT 0,
    delta       INT          NOT NULL DEFAULT 0,
    description VARCHAR(300),
    enabled     BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

-- KPI抽检策略
CREATE TABLE ltc_kpi_sampling_policies (
    id                 BIGINT AUTO_INCREMENT PRIMARY KEY,
    color              VARCHAR(10)  NOT NULL UNIQUE,
    rate               INT          NOT NULL DEFAULT 10,
    by_credit_enabled  BOOLEAN      NOT NULL DEFAULT FALSE,
    by_payer_enabled   BOOLEAN      NOT NULL DEFAULT FALSE
);

-- ─── 演示数据 ──────────────────────────────────────────────────────────────

INSERT INTO ltc_service_items (code, name, category, roles_json, min_duration, payer, need_order, need_consent, version, status) VALUES
('S001','Morning care','daily_care','["CARE"]',30,'fund',FALSE,FALSE,'v2','published'),
('S002','Assist feeding','daily_care','["CARE"]',20,'fund',FALSE,FALSE,'v2','published'),
('S003','Assist dressing','daily_care','["CARE"]',15,'fund',FALSE,FALSE,'v1','published'),
('S004','Assist bathing','daily_care','["CARE"]',30,'fund',FALSE,TRUE,'v2','published'),
('S005','Oral care','daily_care','["CARE","NURSE"]',15,'fund',FALSE,FALSE,'v1','published'),
('S011','Pressure ulcer prevention','clinical','["NURSE"]',30,'fund',TRUE,FALSE,'v2','published'),
('S012','Wound dressing','clinical','["NURSE"]',20,'fund',TRUE,FALSE,'v2','published'),
('S013','Vital signs monitoring','clinical','["NURSE"]',15,'fund',FALSE,FALSE,'v1','published'),
('S021','Joint mobility training','rehab','["PT"]',45,'fund',FALSE,FALSE,'v2','published'),
('S022','Balance training','rehab','["PT","OT"]',45,'fund',FALSE,FALSE,'v1','published');

INSERT INTO ltc_sop_templates (code, name, role, version, steps_json, updated_at) VALUES
('SOP-001','Morning care SOP','caregiver','v2.1',
 '[{"stepNo":1,"description":"Verify identity and consent","mandatory":true,"evidenceType":"GPS+signature","riskHint":""},{"stepNo":2,"description":"Prepare supplies and protective equipment","mandatory":true,"evidenceType":"none","riskHint":""},{"stepNo":3,"description":"Perform morning care in order","mandatory":true,"evidenceType":"photo","riskHint":"Fall risk"},{"stepNo":4,"description":"Record and sign off","mandatory":true,"evidenceType":"GPS+signature","riskHint":""}]',
 '2026-01-15'),
('SOP-002','Pressure ulcer prevention SOP','nurse','v2.0',
 '[{"stepNo":1,"description":"Assess skin condition","mandatory":true,"evidenceType":"photo","riskHint":"Infection risk"},{"stepNo":2,"description":"Clean and apply dressing","mandatory":true,"evidenceType":"photo","riskHint":""},{"stepNo":3,"description":"Reposition patient","mandatory":true,"evidenceType":"none","riskHint":"Fall risk"},{"stepNo":4,"description":"Document findings","mandatory":true,"evidenceType":"audio","riskHint":""}]',
 '2026-01-20'),
('SOP-003','Joint mobility training SOP','physio','v1.5',
 '[{"stepNo":1,"description":"Review care plan and contraindications","mandatory":true,"evidenceType":"none","riskHint":""},{"stepNo":2,"description":"Warm-up exercises","mandatory":true,"evidenceType":"none","riskHint":"Injury risk"},{"stepNo":3,"description":"Perform joint mobility sequence","mandatory":true,"evidenceType":"photo","riskHint":""},{"stepNo":4,"description":"Cool-down and record","mandatory":true,"evidenceType":"GPS+signature","riskHint":""}]',
 '2025-12-10');

INSERT INTO ltc_risk_hard_triggers (condition_text, trigger_color, validity_days, enabled) VALUES
('New pressure ulcer Stage 3 or above', 'RED', 14, TRUE),
('Fall with fracture confirmed', 'RED', 30, TRUE),
('Aspiration pneumonia hospitalization', 'RED', 14, TRUE),
('Sudden consciousness loss', 'RED', 7, TRUE),
('Caregiver refusal after 3 alerts', 'RED', 7, TRUE);

INSERT INTO ltc_risk_score_domains (label, domain_key, max_score, factors_json) VALUES
('Fall Risk',   'fall_score',     6, '[{"name":"Balance impairment","weight":2,"description":"Unable to stand independently"},{"name":"History of falls","weight":2,"description":"Fall in past 3 months"},{"name":"Environmental hazard","weight":2,"description":"Wet floor, poor lighting etc"}]'),
('Aspiration',  'asp_score',      6, '[{"name":"Dysphagia severity","weight":3,"description":"Cannot swallow safely"},{"name":"Consciousness level","weight":2,"description":"GCS<14"},{"name":"Positioning compliance","weight":1,"description":"Refuses upright positioning"}]'),
('Pressure Injury','pu_score',    4, '[{"name":"Braden score","weight":2,"description":"Score ≤12 is high risk"},{"name":"Moisture exposure","weight":2,"description":"Incontinence or wound drainage"}]');

INSERT INTO ltc_risk_threshold_config (red_min, yellow_min, yellow_max) VALUES (12, 6, 11);

INSERT INTO ltc_plan_base_templates (code, name, level_badge, mode_badge, cognitive_tag, min_freq, default_duration, mandatory_modules, notes, version) VALUES
('BASE_HOME_L23','L2/L3 Home Base Plan','L2/L3','Home',NULL,'3x/week','60min/session','["F01","F03","F04","F05"]',NULL,'v2.1'),
('BASE_HOME_L4', 'L4 Home Base Plan',   'L4',    'Home',NULL,'5x/week','90min/session','["F01","F03","F04","F05","F07","F08"]',NULL,'v2.1'),
('BASE_HOME_L56','L5/L6 Home Base Plan','L5/L6', 'Home',NULL,'7x/week','180min/session','["F01","F03","F04","F05","F07","F08","F09","F10"]',NULL,'v2.1');

INSERT INTO ltc_plan_addon_rules (code, name, trigger_expr, evidence, adds_json, configs_json) VALUES
('ADDON_FALL_RED','Fall Risk RED Add-on','fall_score = RED',
 'National LTC Standard §4.2',
 '["Anti-fall mat","Side rail check","PT assessment"]',
 '[{"label":"PT frequency","type":"select","value":"2x/week","options":["1x/week","2x/week","daily"]}]'),
('ADDON_PI_RED','Pressure Injury RED Add-on','pu_score = RED',
 'NPUAP/EPUAP Guidelines 2024',
 '["Stage assessment","Dressing change protocol","Repositioning schedule"]',
 '[{"label":"Reposition interval","type":"select","value":"2h","options":["1h","2h","4h"]}]'),
('ADDON_DEMENTIA','Dementia Care Add-on','cognitive_tag IN (mci,dementia_early,dementia_late)',
 'Internal protocol v1.3',
 '["Reality orientation","Cognitive exercises","Family education"]',
 '[{"label":"Session type","type":"select","value":"group","options":["individual","group"]}]');

INSERT INTO ltc_kpi_rules (rule_type, name, score, delta, description, enabled) VALUES
('BASE','Service completion rate',60,0,'Score based on % of planned services completed on time',TRUE),
('BASE','Evidence compliance',20,0,'Score based on GPS/photo/audio evidence submission rate',TRUE),
('BASE','User satisfaction',10,0,'Score from client/family satisfaction survey',TRUE),
('BASE','Punctuality rate',10,0,'Score based on on-time arrival rate',TRUE),
('DEDUCTION','Late arrival >30min',0,-10,'Each occurrence deducts 10 points',TRUE),
('DEDUCTION','Missing evidence',0,-15,'Each missing mandatory evidence item deducts 15 points',TRUE),
('DEDUCTION','Complaint substantiated',0,-20,'Each substantiated complaint deducts 20 points',TRUE),
('DEDUCTION','Unauthorized absence',0,-30,'Deducts 30 points per incident',TRUE),
('BONUS','Perfect attendance',0,5,'Full month without absence earns bonus 5 points',TRUE),
('BONUS','Top satisfaction score',0,3,'Rating ≥4.9 earns bonus 3 points',TRUE);

INSERT INTO ltc_kpi_sampling_policies (color, rate, by_credit_enabled, by_payer_enabled) VALUES
('BLUE',  10, FALSE, FALSE),
('YELLOW',20, TRUE,  FALSE),
('RED',   30, TRUE,  TRUE);
```

---

## Task 2（Agent-B）：9 Entity + 9 Repository

**Package:** `backend/src/main/java/com/hgi/healtharchive/domain/ltcconfig/`

```bash
mkdir -p /Users/qq.huang/GRYBY/backend/src/main/java/com/hgi/healtharchive/domain/ltcconfig
```

### LtcServiceItem.java
```java
package com.hgi.healtharchive.domain.ltcconfig;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity @Table(name = "ltc_service_items")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcServiceItem {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "code", nullable = false, unique = true, length = 20)
    private String code;
    @Column(name = "name", nullable = false, length = 100)
    private String name;
    @Column(name = "category", nullable = false, length = 20)
    private String category;
    @Column(name = "roles_json", columnDefinition = "TEXT")
    private String rolesJson;
    @Column(name = "min_duration", nullable = false)
    private Integer minDuration;
    @Column(name = "payer", nullable = false, length = 20)
    private String payer;
    @Column(name = "need_order", nullable = false)
    private Boolean needOrder;
    @Column(name = "need_consent", nullable = false)
    private Boolean needConsent;
    @Column(name = "version", nullable = false, length = 10)
    private String version;
    @Column(name = "status", nullable = false, length = 10)
    private String status;
    @Column(name = "created_at")
    private LocalDateTime createdAt;
    @PrePersist void onCreate() { createdAt = LocalDateTime.now(); }
}
```

### LtcServiceItemRepository.java
```java
package com.hgi.healtharchive.domain.ltcconfig;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LtcServiceItemRepository extends JpaRepository<LtcServiceItem, Long> {
    List<LtcServiceItem> findAllByOrderByCodeAsc();
    List<LtcServiceItem> findByCategory(String category);
    List<LtcServiceItem> findByStatus(String status);
}
```

### LtcSopTemplate.java
```java
package com.hgi.healtharchive.domain.ltcconfig;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity @Table(name = "ltc_sop_templates")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcSopTemplate {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "code", nullable = false, unique = true, length = 20)
    private String code;
    @Column(name = "name", nullable = false, length = 100)
    private String name;
    @Column(name = "role", nullable = false, length = 20)
    private String role;
    @Column(name = "version", nullable = false, length = 10)
    private String version;
    @Column(name = "steps_json", columnDefinition = "TEXT")
    private String stepsJson;
    @Column(name = "updated_at")
    private LocalDate updatedAt;
    @Column(name = "created_at")
    private LocalDateTime createdAt;
    @PrePersist void onCreate() { createdAt = LocalDateTime.now(); }
}
```

### LtcSopTemplateRepository.java
```java
package com.hgi.healtharchive.domain.ltcconfig;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LtcSopTemplateRepository extends JpaRepository<LtcSopTemplate, Long> {
    List<LtcSopTemplate> findAllByOrderByCodeAsc();
    List<LtcSopTemplate> findByRole(String role);
}
```

### LtcRiskHardTrigger.java
```java
package com.hgi.healtharchive.domain.ltcconfig;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity @Table(name = "ltc_risk_hard_triggers")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcRiskHardTrigger {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "condition_text", nullable = false, length = 300)
    private String conditionText;
    @Column(name = "trigger_color", nullable = false, length = 10)
    private String triggerColor;
    @Column(name = "validity_days", nullable = false)
    private Integer validityDays;
    @Column(name = "enabled", nullable = false)
    private Boolean enabled;
    @Column(name = "created_at")
    private LocalDateTime createdAt;
    @PrePersist void onCreate() { createdAt = LocalDateTime.now(); }
}
```

### LtcRiskHardTriggerRepository.java
```java
package com.hgi.healtharchive.domain.ltcconfig;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LtcRiskHardTriggerRepository extends JpaRepository<LtcRiskHardTrigger, Long> {
    List<LtcRiskHardTrigger> findAllByOrderByIdAsc();
}
```

### LtcRiskScoreDomain.java
```java
package com.hgi.healtharchive.domain.ltcconfig;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity @Table(name = "ltc_risk_score_domains")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcRiskScoreDomain {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "label", nullable = false, length = 50)
    private String label;
    @Column(name = "domain_key", nullable = false, unique = true, length = 30)
    private String domainKey;
    @Column(name = "max_score", nullable = false)
    private Integer maxScore;
    @Column(name = "factors_json", columnDefinition = "TEXT")
    private String factorsJson;
    @Column(name = "created_at")
    private LocalDateTime createdAt;
    @PrePersist void onCreate() { createdAt = LocalDateTime.now(); }
}
```

### LtcRiskScoreDomainRepository.java
```java
package com.hgi.healtharchive.domain.ltcconfig;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LtcRiskScoreDomainRepository extends JpaRepository<LtcRiskScoreDomain, Long> {
    List<LtcRiskScoreDomain> findAllByOrderByIdAsc();
}
```

### LtcRiskThresholdConfig.java
```java
package com.hgi.healtharchive.domain.ltcconfig;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity @Table(name = "ltc_risk_threshold_config")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcRiskThresholdConfig {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "red_min", nullable = false)
    private Integer redMin;
    @Column(name = "yellow_min", nullable = false)
    private Integer yellowMin;
    @Column(name = "yellow_max", nullable = false)
    private Integer yellowMax;
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}
```

### LtcRiskThresholdConfigRepository.java
```java
package com.hgi.healtharchive.domain.ltcconfig;

import org.springframework.data.jpa.repository.JpaRepository;

public interface LtcRiskThresholdConfigRepository extends JpaRepository<LtcRiskThresholdConfig, Long> {
}
```

### LtcPlanBaseTemplate.java
```java
package com.hgi.healtharchive.domain.ltcconfig;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity @Table(name = "ltc_plan_base_templates")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcPlanBaseTemplate {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "code", nullable = false, unique = true, length = 30)
    private String code;
    @Column(name = "name", nullable = false, length = 100)
    private String name;
    @Column(name = "level_badge", nullable = false, length = 10)
    private String levelBadge;
    @Column(name = "mode_badge", nullable = false, length = 10)
    private String modeBadge;
    @Column(name = "cognitive_tag", length = 50)
    private String cognitiveTag;
    @Column(name = "min_freq", length = 20)
    private String minFreq;
    @Column(name = "default_duration", length = 20)
    private String defaultDuration;
    @Column(name = "mandatory_modules", columnDefinition = "TEXT")
    private String mandatoryModules;
    @Column(name = "notes", length = 300)
    private String notes;
    @Column(name = "version", nullable = false, length = 10)
    private String version;
    @Column(name = "active", nullable = false)
    private Boolean active;
    @Column(name = "created_at")
    private LocalDateTime createdAt;
    @PrePersist void onCreate() { createdAt = LocalDateTime.now(); }
}
```

### LtcPlanBaseTemplateRepository.java
```java
package com.hgi.healtharchive.domain.ltcconfig;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LtcPlanBaseTemplateRepository extends JpaRepository<LtcPlanBaseTemplate, Long> {
    List<LtcPlanBaseTemplate> findAllByOrderByCodeAsc();
    List<LtcPlanBaseTemplate> findByActive(Boolean active);
}
```

### LtcPlanAddonRule.java
```java
package com.hgi.healtharchive.domain.ltcconfig;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity @Table(name = "ltc_plan_addon_rules")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcPlanAddonRule {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "code", nullable = false, unique = true, length = 30)
    private String code;
    @Column(name = "name", nullable = false, length = 100)
    private String name;
    @Column(name = "trigger_expr", nullable = false, length = 100)
    private String triggerExpr;
    @Column(name = "evidence", length = 200)
    private String evidence;
    @Column(name = "adds_json", columnDefinition = "TEXT")
    private String addsJson;
    @Column(name = "configs_json", columnDefinition = "TEXT")
    private String configsJson;
    @Column(name = "active", nullable = false)
    private Boolean active;
    @Column(name = "created_at")
    private LocalDateTime createdAt;
    @PrePersist void onCreate() { createdAt = LocalDateTime.now(); }
}
```

### LtcPlanAddonRuleRepository.java
```java
package com.hgi.healtharchive.domain.ltcconfig;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LtcPlanAddonRuleRepository extends JpaRepository<LtcPlanAddonRule, Long> {
    List<LtcPlanAddonRule> findAllByOrderByCodeAsc();
    List<LtcPlanAddonRule> findByActive(Boolean active);
}
```

### LtcKpiRule.java
```java
package com.hgi.healtharchive.domain.ltcconfig;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity @Table(name = "ltc_kpi_rules")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcKpiRule {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "rule_type", nullable = false, length = 20)
    private String ruleType;
    @Column(name = "name", nullable = false, length = 100)
    private String name;
    @Column(name = "score", nullable = false)
    private Integer score;
    @Column(name = "delta", nullable = false)
    private Integer delta;
    @Column(name = "description", length = 300)
    private String description;
    @Column(name = "enabled", nullable = false)
    private Boolean enabled;
    @Column(name = "created_at")
    private LocalDateTime createdAt;
    @PrePersist void onCreate() { createdAt = LocalDateTime.now(); }
}
```

### LtcKpiRuleRepository.java
```java
package com.hgi.healtharchive.domain.ltcconfig;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LtcKpiRuleRepository extends JpaRepository<LtcKpiRule, Long> {
    List<LtcKpiRule> findAllByOrderByRuleTypeAscIdAsc();
    List<LtcKpiRule> findByRuleType(String ruleType);
}
```

### LtcKpiSamplingPolicy.java
```java
package com.hgi.healtharchive.domain.ltcconfig;

import jakarta.persistence.*;
import lombok.*;

@Entity @Table(name = "ltc_kpi_sampling_policies")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class LtcKpiSamplingPolicy {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "color", nullable = false, unique = true, length = 10)
    private String color;
    @Column(name = "rate", nullable = false)
    private Integer rate;
    @Column(name = "by_credit_enabled", nullable = false)
    private Boolean byCreditEnabled;
    @Column(name = "by_payer_enabled", nullable = false)
    private Boolean byPayerEnabled;
}
```

### LtcKpiSamplingPolicyRepository.java
```java
package com.hgi.healtharchive.domain.ltcconfig;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LtcKpiSamplingPolicyRepository extends JpaRepository<LtcKpiSamplingPolicy, Long> {
    List<LtcKpiSamplingPolicy> findAllByOrderByColorAsc();
}
```

**验证：**
```bash
ls /Users/qq.huang/GRYBY/backend/src/main/java/com/hgi/healtharchive/domain/ltcconfig/ | wc -l
# 预期：18（9 Entity + 9 Repository）
```

---

## Task 3（Agent-C）：Service + DTO + Controller

等 Task 1+2 完成后执行。

**文件：** `domain/ltcconfig/` 下创建：
- 9 个 DTO
- `AdminLtcConfigService.java`
- `AdminLtcConfigController.java`

### 9 个 DTO

**LtcServiceItemDto.java**
```java
package com.hgi.healtharchive.domain.ltcconfig;
import lombok.Data;
import java.util.List;

@Data
public class LtcServiceItemDto {
    private String id, code, name, category, payer, version, status;
    private List<String> roles;
    private Integer minDuration;
    private Boolean needOrder, needConsent;
}
```

**LtcSopTemplateDto.java**
```java
package com.hgi.healtharchive.domain.ltcconfig;
import lombok.Data;

@Data
public class LtcSopTemplateDto {
    private String id, code, name, role, version, updatedAt, stepsJson;
}
```

**LtcRiskHardTriggerDto.java**
```java
package com.hgi.healtharchive.domain.ltcconfig;
import lombok.Data;

@Data
public class LtcRiskHardTriggerDto {
    private String id, conditionText, triggerColor;
    private Integer validityDays;
    private Boolean enabled;
}
```

**LtcRiskScoreDomainDto.java**
```java
package com.hgi.healtharchive.domain.ltcconfig;
import lombok.Data;

@Data
public class LtcRiskScoreDomainDto {
    private String id, label, domainKey, factorsJson;
    private Integer maxScore;
}
```

**LtcRiskThresholdConfigDto.java**
```java
package com.hgi.healtharchive.domain.ltcconfig;
import lombok.Data;

@Data
public class LtcRiskThresholdConfigDto {
    private Integer redMin, yellowMin, yellowMax;
}
```

**LtcPlanBaseTemplateDto.java**
```java
package com.hgi.healtharchive.domain.ltcconfig;
import lombok.Data;
import java.util.List;

@Data
public class LtcPlanBaseTemplateDto {
    private String id, code, name, levelBadge, modeBadge;
    private String cognitiveTag, minFreq, defaultDuration, notes, version;
    private List<String> mandatoryModules;
    private Boolean active;
}
```

**LtcPlanAddonRuleDto.java**
```java
package com.hgi.healtharchive.domain.ltcconfig;
import lombok.Data;

@Data
public class LtcPlanAddonRuleDto {
    private String id, code, name, triggerExpr, evidence;
    private String addsJson, configsJson;
    private Boolean active;
}
```

**LtcKpiRuleDto.java**
```java
package com.hgi.healtharchive.domain.ltcconfig;
import lombok.Data;

@Data
public class LtcKpiRuleDto {
    private String id, ruleType, name, description;
    private Integer score, delta;
    private Boolean enabled;
}
```

**LtcKpiSamplingPolicyDto.java**
```java
package com.hgi.healtharchive.domain.ltcconfig;
import lombok.Data;

@Data
public class LtcKpiSamplingPolicyDto {
    private String id, color;
    private Integer rate;
    private Boolean byCreditEnabled, byPayerEnabled;
}
```

### AdminLtcConfigService.java

```java
package com.hgi.healtharchive.domain.ltcconfig;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AdminLtcConfigService {

    private final LtcServiceItemRepository serviceItemRepo;
    private final LtcSopTemplateRepository sopTemplateRepo;
    private final LtcRiskHardTriggerRepository hardTriggerRepo;
    private final LtcRiskScoreDomainRepository scoreDomainRepo;
    private final LtcRiskThresholdConfigRepository thresholdRepo;
    private final LtcPlanBaseTemplateRepository planBaseRepo;
    private final LtcPlanAddonRuleRepository planAddonRepo;
    private final LtcKpiRuleRepository kpiRuleRepo;
    private final LtcKpiSamplingPolicyRepository samplingRepo;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private List<String> parseJsonArray(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return List.of();
        }
    }

    // ── Service Items ──────────────────────────────────────────────────────

    public List<LtcServiceItemDto> getServiceItems(String category) {
        List<LtcServiceItem> list = (category != null && !category.isBlank())
                ? serviceItemRepo.findByCategory(category)
                : serviceItemRepo.findAllByOrderByCodeAsc();
        return list.stream().map(s -> {
            LtcServiceItemDto dto = new LtcServiceItemDto();
            dto.setId(String.valueOf(s.getId()));
            dto.setCode(s.getCode());
            dto.setName(s.getName());
            dto.setCategory(s.getCategory());
            dto.setRoles(parseJsonArray(s.getRolesJson()));
            dto.setMinDuration(s.getMinDuration());
            dto.setPayer(s.getPayer());
            dto.setNeedOrder(s.getNeedOrder());
            dto.setNeedConsent(s.getNeedConsent());
            dto.setVersion(s.getVersion());
            dto.setStatus(s.getStatus());
            return dto;
        }).collect(Collectors.toList());
    }

    // ── SOP Templates ──────────────────────────────────────────────────────

    public List<LtcSopTemplateDto> getSopTemplates() {
        return sopTemplateRepo.findAllByOrderByCodeAsc().stream().map(t -> {
            LtcSopTemplateDto dto = new LtcSopTemplateDto();
            dto.setId(String.valueOf(t.getId()));
            dto.setCode(t.getCode());
            dto.setName(t.getName());
            dto.setRole(t.getRole());
            dto.setVersion(t.getVersion());
            dto.setUpdatedAt(t.getUpdatedAt() != null ? t.getUpdatedAt().toString() : null);
            dto.setStepsJson(t.getStepsJson());
            return dto;
        }).collect(Collectors.toList());
    }

    // ── Risk Rules ─────────────────────────────────────────────────────────

    public List<LtcRiskHardTriggerDto> getHardTriggers() {
        return hardTriggerRepo.findAllByOrderByIdAsc().stream().map(t -> {
            LtcRiskHardTriggerDto dto = new LtcRiskHardTriggerDto();
            dto.setId(String.valueOf(t.getId()));
            dto.setConditionText(t.getConditionText());
            dto.setTriggerColor(t.getTriggerColor());
            dto.setValidityDays(t.getValidityDays());
            dto.setEnabled(t.getEnabled());
            return dto;
        }).collect(Collectors.toList());
    }

    public List<LtcRiskScoreDomainDto> getScoreDomains() {
        return scoreDomainRepo.findAllByOrderByIdAsc().stream().map(d -> {
            LtcRiskScoreDomainDto dto = new LtcRiskScoreDomainDto();
            dto.setId(String.valueOf(d.getId()));
            dto.setLabel(d.getLabel());
            dto.setDomainKey(d.getDomainKey());
            dto.setMaxScore(d.getMaxScore());
            dto.setFactorsJson(d.getFactorsJson());
            return dto;
        }).collect(Collectors.toList());
    }

    public LtcRiskThresholdConfigDto getThresholdConfig() {
        return thresholdRepo.findAll().stream().findFirst().map(c -> {
            LtcRiskThresholdConfigDto dto = new LtcRiskThresholdConfigDto();
            dto.setRedMin(c.getRedMin());
            dto.setYellowMin(c.getYellowMin());
            dto.setYellowMax(c.getYellowMax());
            return dto;
        }).orElseGet(() -> {
            LtcRiskThresholdConfigDto dto = new LtcRiskThresholdConfigDto();
            dto.setRedMin(12); dto.setYellowMin(6); dto.setYellowMax(11);
            return dto;
        });
    }

    // ── Plan Templates ─────────────────────────────────────────────────────

    public List<LtcPlanBaseTemplateDto> getPlanBaseTemplates() {
        return planBaseRepo.findAllByOrderByCodeAsc().stream().map(t -> {
            LtcPlanBaseTemplateDto dto = new LtcPlanBaseTemplateDto();
            dto.setId(String.valueOf(t.getId()));
            dto.setCode(t.getCode());
            dto.setName(t.getName());
            dto.setLevelBadge(t.getLevelBadge());
            dto.setModeBadge(t.getModeBadge());
            dto.setCognitiveTag(t.getCognitiveTag());
            dto.setMinFreq(t.getMinFreq());
            dto.setDefaultDuration(t.getDefaultDuration());
            dto.setMandatoryModules(parseJsonArray(t.getMandatoryModules()));
            dto.setNotes(t.getNotes());
            dto.setVersion(t.getVersion());
            dto.setActive(t.getActive());
            return dto;
        }).collect(Collectors.toList());
    }

    public List<LtcPlanAddonRuleDto> getPlanAddonRules() {
        return planAddonRepo.findAllByOrderByCodeAsc().stream().map(r -> {
            LtcPlanAddonRuleDto dto = new LtcPlanAddonRuleDto();
            dto.setId(String.valueOf(r.getId()));
            dto.setCode(r.getCode());
            dto.setName(r.getName());
            dto.setTriggerExpr(r.getTriggerExpr());
            dto.setEvidence(r.getEvidence());
            dto.setAddsJson(r.getAddsJson());
            dto.setConfigsJson(r.getConfigsJson());
            dto.setActive(r.getActive());
            return dto;
        }).collect(Collectors.toList());
    }

    // ── KPI Rules ──────────────────────────────────────────────────────────

    public List<LtcKpiRuleDto> getKpiRules(String ruleType) {
        List<LtcKpiRule> list = (ruleType != null && !ruleType.isBlank())
                ? kpiRuleRepo.findByRuleType(ruleType)
                : kpiRuleRepo.findAllByOrderByRuleTypeAscIdAsc();
        return list.stream().map(r -> {
            LtcKpiRuleDto dto = new LtcKpiRuleDto();
            dto.setId(String.valueOf(r.getId()));
            dto.setRuleType(r.getRuleType());
            dto.setName(r.getName());
            dto.setScore(r.getScore());
            dto.setDelta(r.getDelta());
            dto.setDescription(r.getDescription());
            dto.setEnabled(r.getEnabled());
            return dto;
        }).collect(Collectors.toList());
    }

    public List<LtcKpiSamplingPolicyDto> getSamplingPolicies() {
        return samplingRepo.findAllByOrderByColorAsc().stream().map(p -> {
            LtcKpiSamplingPolicyDto dto = new LtcKpiSamplingPolicyDto();
            dto.setId(String.valueOf(p.getId()));
            dto.setColor(p.getColor());
            dto.setRate(p.getRate());
            dto.setByCreditEnabled(p.getByCreditEnabled());
            dto.setByPayerEnabled(p.getByPayerEnabled());
            return dto;
        }).collect(Collectors.toList());
    }
}
```

### AdminLtcConfigController.java

先确认 ApiResponse 包路径：
```bash
find /Users/qq.huang/GRYBY/backend/src/main/java -name "ApiResponse.java"
```

```java
package com.hgi.healtharchive.domain.ltcconfig;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/admin/ltc/config")
@RequiredArgsConstructor
public class AdminLtcConfigController {

    private final AdminLtcConfigService service;

    @GetMapping("/service-items")
    public ApiResponse<List<LtcServiceItemDto>> serviceItems(
            @RequestParam(required = false) String category) {
        return ApiResponse.ok(service.getServiceItems(category));
    }

    @GetMapping("/sop-templates")
    public ApiResponse<List<LtcSopTemplateDto>> sopTemplates() {
        return ApiResponse.ok(service.getSopTemplates());
    }

    @GetMapping("/risk/hard-triggers")
    public ApiResponse<List<LtcRiskHardTriggerDto>> hardTriggers() {
        return ApiResponse.ok(service.getHardTriggers());
    }

    @GetMapping("/risk/score-domains")
    public ApiResponse<List<LtcRiskScoreDomainDto>> scoreDomains() {
        return ApiResponse.ok(service.getScoreDomains());
    }

    @GetMapping("/risk/threshold")
    public ApiResponse<LtcRiskThresholdConfigDto> threshold() {
        return ApiResponse.ok(service.getThresholdConfig());
    }

    @GetMapping("/plan/base-templates")
    public ApiResponse<List<LtcPlanBaseTemplateDto>> planBaseTemplates() {
        return ApiResponse.ok(service.getPlanBaseTemplates());
    }

    @GetMapping("/plan/addon-rules")
    public ApiResponse<List<LtcPlanAddonRuleDto>> planAddonRules() {
        return ApiResponse.ok(service.getPlanAddonRules());
    }

    @GetMapping("/kpi/rules")
    public ApiResponse<List<LtcKpiRuleDto>> kpiRules(
            @RequestParam(required = false) String ruleType) {
        return ApiResponse.ok(service.getKpiRules(ruleType));
    }

    @GetMapping("/kpi/sampling")
    public ApiResponse<List<LtcKpiSamplingPolicyDto>> kpiSampling() {
        return ApiResponse.ok(service.getSamplingPolicies());
    }
}
```

### 编译验证

```bash
cd /Users/qq.huang/GRYBY/backend
~/LAB/apache-maven-3.9.9/bin/mvn compile -q 2>&1 | tail -10
```

预期：`BUILD SUCCESS`

---

## 并行分工

| 阶段 | Agent | 任务 | 可并行 |
|------|-------|------|--------|
| Phase 1 | agent-sql | Task 1 (V23 SQL) | ✅ 与 agent-entity 并行 |
| Phase 1 | agent-entity | Task 2 (18 Entity/Repo) | ✅ 与 agent-sql 并行 |
| Phase 2 | agent-service | Task 3 (Service+DTO+Controller) | 等 Phase 1 完成 |
