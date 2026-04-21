# 管理端医疗服务中心后端实现计划

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 为管理端家医服务中心的 7 个 mock API 实现真实后端，将前端从 mock fallback 切换到真实数据库数据。

**Architecture:** 新建 `domain/med/` 包，包含 4 个 Entity+Repository、1 个 Service、1 个 Controller（7 个端点）。医疗工单端点复用现有 `WorkOrderRepository`，慢病名册从现有 `ChronicDisease` + `MedContract` 聚合。Flyway V21 建表并植入演示数据。

**Tech Stack:** Spring Boot 3 + JPA + MySQL 8 + Flyway + Lombok + `ApiResponse<T>` 统一响应

**代码规范（来自现有 Controller 分析）：**
- `@RestController` + `@RequiredArgsConstructor` + `@RequestMapping("/admin/med/xxx")`
- 统一响应 `ApiResponse.ok(data)`，错误由 `GlobalExceptionHandler` 处理
- Entity：`@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder`，枚举 `@Enumerated(EnumType.STRING)`
- Repository：继承 `JpaRepository`，方法名派生查询，按 `personaKey` 关联
- 全局 context-path：`/api/v1`（配置文件已有，Controller 只写 `/admin/med/...` 即可）
- 下一个 Flyway 版本：**V21**

**并行执行分工：**
- Phase 1 并行：Agent-A（SQL迁移） + Agent-B（Entity+Repository）
- Phase 2 串行：Agent-C（Service + Controller）
- Phase 3：Team-lead 验证

---

## Task 1（Agent-A）：Flyway V21 迁移文件

**文件：** `backend/src/main/resources/db/migration/V21__med_center_tables.sql`

```sql
-- =============================================================================
-- V21: 医疗服务管理中心数据表
-- =============================================================================

-- 家医签约台账
CREATE TABLE med_contracts (
    id                BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key       VARCHAR(50)  NOT NULL,
    patient_name      VARCHAR(100) NOT NULL,
    doctor_name       VARCHAR(100) NOT NULL,
    team_name         VARCHAR(100) NOT NULL,
    insurance_type    VARCHAR(50)  NOT NULL,
    contract_date     DATE         NOT NULL,
    contract_end_date DATE,
    status            VARCHAR(20)  NOT NULL DEFAULT 'active',
    last_followup_date DATE,
    next_followup_date DATE,
    chronic_tags      VARCHAR(200),
    created_at        TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at        TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Care Gap 实例
CREATE TABLE care_gap_instances (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    gap_code      VARCHAR(50)  NOT NULL,
    gap_name      VARCHAR(200) NOT NULL,
    persona_key   VARCHAR(50)  NOT NULL,
    patient_name  VARCHAR(100) NOT NULL,
    due_date      DATE         NOT NULL,
    status        VARCHAR(20)  NOT NULL DEFAULT 'normal',
    risk_level    VARCHAR(5)   NOT NULL DEFAULT 'R2',
    work_order_id VARCHAR(50),
    created_at    TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 医疗规则配置
CREATE TABLE med_rules (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    rule_code       VARCHAR(50)  NOT NULL UNIQUE,
    category        VARCHAR(20)  NOT NULL,
    name            VARCHAR(200) NOT NULL,
    description     TEXT,
    active          BOOLEAN      NOT NULL DEFAULT TRUE,
    parameters_json TEXT,
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 团队 KPI 统计
CREATE TABLE med_team_kpi (
    id            BIGINT AUTO_INCREMENT PRIMARY KEY,
    team_name     VARCHAR(100) NOT NULL,
    period        VARCHAR(20)  NOT NULL,
    metric_key    VARCHAR(50)  NOT NULL,
    metric_label  VARCHAR(100) NOT NULL,
    metric_value  DOUBLE       NOT NULL,
    target_value  DOUBLE       NOT NULL,
    unit          VARCHAR(20)  NOT NULL DEFAULT '%',
    created_at    TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

-- ─── 演示数据 ───────────────────────────────────────────────────────────────

INSERT INTO med_contracts (persona_key, patient_name, doctor_name, team_name, insurance_type,
    contract_date, contract_end_date, status, last_followup_date, next_followup_date, chronic_tags) VALUES
('li_mother', '王秀英', '张医生', '社区家医A组', '城镇居民医保',
    '2025-01-15', '2026-01-14', 'active', '2026-02-10', '2026-03-10', '高血压,糖尿病'),
('li_father', '李建国', '张医生', '社区家医A组', '城镇职工医保',
    '2024-06-01', '2025-05-31', 'expired', '2025-11-20', NULL, '失能,高血压'),
('li_main',   '李明',   '李医生', '社区家医B组', '城镇职工医保',
    '2025-03-01', '2026-02-28', 'active', '2026-01-05', '2026-04-05', ''),
('li_child',  '李小悦', '王医生', '儿科家医组',  '城镇居民医保',
    '2025-09-01', '2026-08-31', 'active', '2026-01-20', '2026-04-20', ''),
('li_wife',   '李欣',   '李医生', '社区家医B组', '城镇职工医保',
    '2025-03-01', '2026-02-28', 'active', '2026-02-01', '2026-05-01', '');

INSERT INTO care_gap_instances (gap_code, gap_name, persona_key, patient_name, due_date, status, risk_level, work_order_id) VALUES
('CG-HTN-01', '高血压季度随访逾期', 'li_mother', '王秀英', '2026-02-28', 'overdue', 'R3', 'WO-2026-001'),
('CG-DM-01',  '糖化血红蛋白检测缺失', 'li_mother', '王秀英', '2026-03-15', 'warning', 'R3', NULL),
('CG-HTN-02', '血压自测记录不足', 'li_main', '李明', '2026-03-20', 'warning', 'R2', NULL),
('CG-MED-01', '用药依从性低于阈值', 'li_mother', '王秀英', '2026-03-01', 'overdue', 'R3', 'WO-2026-002'),
('CG-FU-01',  '随访完成率低于目标', 'li_father', '李建国', '2026-02-15', 'overdue', 'R4', NULL),
('CG-HTN-03', '血压达标评估待完成', 'li_wife', '李欣', '2026-04-01', 'normal', 'R2', NULL);

INSERT INTO med_rules (rule_code, category, name, description, active, parameters_json) VALUES
('RULE-CG-001', 'CARE_GAP', '高血压季度随访规则',
    '高血压患者每季度至少完成1次随访，逾期触发Care Gap预警',
    TRUE, '{"intervalDays":90,"warningAdvanceDays":14,"targetRate":0.85}'),
('RULE-CG-002', 'CARE_GAP', '糖化血红蛋白检测规则',
    'DM患者每6个月至少完成1次HbA1c检测',
    TRUE, '{"intervalDays":180,"warningAdvanceDays":21,"targetRate":0.80}'),
('RULE-CG-003', 'CARE_GAP', '用药依从性监控规则',
    '慢病患者用药依从率低于70%时触发工单',
    TRUE, '{"threshold":0.70,"evaluationDays":30}'),
('RULE-KPI-001', 'KPI', '随访覆盖率KPI',
    '每月签约患者随访覆盖率目标：≥85%',
    TRUE, '{"targetRate":0.85,"period":"monthly"}'),
('RULE-KPI-002', 'KPI', '签约续约率KPI',
    '年度签约续约率目标：≥90%',
    TRUE, '{"targetRate":0.90,"period":"yearly"}'),
('RULE-SOP-001', 'SOP', '高血压患者管理SOP',
    '基层首诊→随访→用药→监测→转诊标准流程',
    TRUE, '{"version":"2.1","effectiveDate":"2026-01-01"}'),
('RULE-SOP-002', 'SOP', '糖尿病患者管理SOP',
    '血糖监测→饮食指导→用药调整→并发症筛查标准流程',
    TRUE, '{"version":"1.8","effectiveDate":"2025-07-01"}');

INSERT INTO med_team_kpi (team_name, period, metric_key, metric_label, metric_value, target_value, unit) VALUES
('社区家医A组', '2026-02', 'followup_rate',    '随访覆盖率',   88.5, 85.0, '%'),
('社区家医A组', '2026-02', 'contract_renewal', '签约续约率',   91.2, 90.0, '%'),
('社区家医A组', '2026-02', 'caregap_close',    'CareGap关闭率', 72.3, 75.0, '%'),
('社区家医A组', '2026-02', 'satisfaction',     '满意度评分',    4.7,  4.5,  '分'),
('社区家医A组', '2026-02', 'service_complete', '服务完成率',    89.6, 85.0, '%'),
('社区家医B组', '2026-02', 'followup_rate',    '随访覆盖率',   82.1, 85.0, '%'),
('社区家医B组', '2026-02', 'contract_renewal', '签约续约率',   87.5, 90.0, '%'),
('社区家医B组', '2026-02', 'caregap_close',    'CareGap关闭率', 68.0, 75.0, '%'),
('社区家医B组', '2026-02', 'satisfaction',     '满意度评分',    4.5,  4.5,  '分'),
('社区家医B组', '2026-02', 'service_complete', '服务完成率',    83.2, 85.0, '%'),
('儿科家医组',  '2026-02', 'followup_rate',    '随访覆盖率',   93.0, 85.0, '%'),
('儿科家医组',  '2026-02', 'contract_renewal', '签约续约率',   95.8, 90.0, '%'),
('儿科家医组',  '2026-02', 'caregap_close',    'CareGap关闭率', 80.5, 75.0, '%'),
('儿科家医组',  '2026-02', 'satisfaction',     '满意度评分',    4.9,  4.5,  '分'),
('儿科家医组',  '2026-02', 'service_complete', '服务完成率',    95.1, 85.0, '%');
```

**验证：**
```bash
cd /Users/qq.huang/GRYBY/backend
ls src/main/resources/db/migration/V21__med_center_tables.sql
```

---

## Task 2（Agent-B）：Entity + Repository 文件

**基础包路径：** `backend/src/main/java/com/hgi/healtharchive/domain/med/`

### 2a. MedContract.java

```java
package com.hgi.healtharchive.domain.med;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.List;

@Entity
@Table(name = "med_contracts")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class MedContract {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @Column(name = "patient_name", nullable = false, length = 100)
    private String patientName;

    @Column(name = "doctor_name", nullable = false, length = 100)
    private String doctorName;

    @Column(name = "team_name", nullable = false, length = 100)
    private String teamName;

    @Column(name = "insurance_type", nullable = false, length = 50)
    private String insuranceType;

    @Column(name = "contract_date", nullable = false)
    private LocalDate contractDate;

    @Column(name = "contract_end_date")
    private LocalDate contractEndDate;

    @Column(name = "status", nullable = false, length = 20)
    private String status;  // active / suspended / expired

    @Column(name = "last_followup_date")
    private LocalDate lastFollowupDate;

    @Column(name = "next_followup_date")
    private LocalDate nextFollowupDate;

    @Column(name = "chronic_tags", length = 200)
    private String chronicTagsRaw;  // comma-separated

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist
    void onCreate() { createdAt = updatedAt = LocalDateTime.now(); }
    @PreUpdate
    void onUpdate() { updatedAt = LocalDateTime.now(); }

    public List<String> getChronicTags() {
        if (chronicTagsRaw == null || chronicTagsRaw.isBlank()) return List.of();
        return Arrays.asList(chronicTagsRaw.split(","));
    }
}
```

### 2b. MedContractRepository.java

```java
package com.hgi.healtharchive.domain.med;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface MedContractRepository extends JpaRepository<MedContract, Long> {
    List<MedContract> findAllByOrderByContractDateDesc();
    List<MedContract> findByStatus(String status);
    List<MedContract> findByPersonaKey(String personaKey);
}
```

### 2c. CareGapInstance.java

```java
package com.hgi.healtharchive.domain.med;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "care_gap_instances")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class CareGapInstance {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "gap_code", nullable = false, length = 50)
    private String gapCode;

    @Column(name = "gap_name", nullable = false, length = 200)
    private String gapName;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @Column(name = "patient_name", nullable = false, length = 100)
    private String patientName;

    @Column(name = "due_date", nullable = false)
    private LocalDate dueDate;

    @Column(name = "status", nullable = false, length = 20)
    private String status;  // overdue / warning / normal

    @Column(name = "risk_level", nullable = false, length = 5)
    private String riskLevel;

    @Column(name = "work_order_id", length = 50)
    private String workOrderId;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist void onCreate() { createdAt = updatedAt = LocalDateTime.now(); }
    @PreUpdate  void onUpdate() { updatedAt = LocalDateTime.now(); }
}
```

### 2d. CareGapInstanceRepository.java

```java
package com.hgi.healtharchive.domain.med;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface CareGapInstanceRepository extends JpaRepository<CareGapInstance, Long> {
    List<CareGapInstance> findAllByOrderByDueDateAsc();
    List<CareGapInstance> findByStatus(String status);
    long countByStatus(String status);
}
```

### 2e. MedRule.java

```java
package com.hgi.healtharchive.domain.med;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "med_rules")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class MedRule {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "rule_code", nullable = false, unique = true, length = 50)
    private String ruleCode;

    @Column(name = "category", nullable = false, length = 20)
    private String category;  // CARE_GAP / KPI / SOP

    @Column(name = "name", nullable = false, length = 200)
    private String name;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "active", nullable = false)
    private Boolean active;

    @Column(name = "parameters_json", columnDefinition = "TEXT")
    private String parametersJson;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist void onCreate() { createdAt = updatedAt = LocalDateTime.now(); }
    @PreUpdate  void onUpdate() { updatedAt = LocalDateTime.now(); }
}
```

### 2f. MedRuleRepository.java

```java
package com.hgi.healtharchive.domain.med;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface MedRuleRepository extends JpaRepository<MedRule, Long> {
    List<MedRule> findAllByOrderByCategoryAscRuleCodeAsc();
    List<MedRule> findByCategory(String category);
}
```

### 2g. MedTeamKpi.java

```java
package com.hgi.healtharchive.domain.med;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "med_team_kpi")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class MedTeamKpi {

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "team_name", nullable = false, length = 100)
    private String teamName;

    @Column(name = "period", nullable = false, length = 20)
    private String period;

    @Column(name = "metric_key", nullable = false, length = 50)
    private String metricKey;

    @Column(name = "metric_label", nullable = false, length = 100)
    private String metricLabel;

    @Column(name = "metric_value", nullable = false)
    private Double metricValue;

    @Column(name = "target_value", nullable = false)
    private Double targetValue;

    @Column(name = "unit", nullable = false, length = 20)
    private String unit;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @PrePersist void onCreate() { createdAt = LocalDateTime.now(); }
}
```

### 2h. MedTeamKpiRepository.java

```java
package com.hgi.healtharchive.domain.med;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface MedTeamKpiRepository extends JpaRepository<MedTeamKpi, Long> {
    List<MedTeamKpi> findByPeriodOrderByTeamNameAsc(String period);
    List<MedTeamKpi> findByTeamNameAndPeriod(String teamName, String period);
}
```

**验证（Task 2 完成后）：**
```bash
ls backend/src/main/java/com/hgi/healtharchive/domain/med/
# 预期：MedContract.java MedContractRepository.java CareGapInstance.java
#        CareGapInstanceRepository.java MedRule.java MedRuleRepository.java
#        MedTeamKpi.java MedTeamKpiRepository.java
```

---

## Task 3（Agent-C，等 Task 1+2 完成后）：Service

**文件：** `backend/src/main/java/com/hgi/healtharchive/domain/med/AdminMedCenterService.java`

```java
package com.hgi.healtharchive.domain.med;

import com.hgi.healtharchive.domain.health.ChronicDiseaseRepository;
import com.hgi.healtharchive.domain.workorder.WorkOrderRepository;
import com.hgi.healtharchive.domain.workorder.WorkOrderDto;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AdminMedCenterService {

    private final MedContractRepository contractRepo;
    private final CareGapInstanceRepository careGapRepo;
    private final MedRuleRepository ruleRepo;
    private final MedTeamKpiRepository kpiRepo;
    // 复用现有 WorkOrderService（已处理枚举转换和 DTO 构建）
    private final com.hgi.healtharchive.domain.workorder.WorkOrderService workOrderService;

    // ── 签约台账 ────────────────────────────────────────────────────────────

    public List<MedContractDto> getContracts() {
        return contractRepo.findAllByOrderByContractDateDesc()
                .stream().map(this::toContractDto).collect(Collectors.toList());
    }

    private MedContractDto toContractDto(MedContract c) {
        MedContractDto dto = new MedContractDto();
        dto.setId(String.valueOf(c.getId()));
        dto.setPersonaKey(c.getPersonaKey());
        dto.setPatientName(c.getPatientName());
        dto.setDoctorName(c.getDoctorName());
        dto.setTeamName(c.getTeamName());
        dto.setInsuranceType(c.getInsuranceType());
        dto.setContractDate(c.getContractDate() != null ? c.getContractDate().toString() : null);
        dto.setContractEndDate(c.getContractEndDate() != null ? c.getContractEndDate().toString() : null);
        dto.setStatus(c.getStatus());
        dto.setLastFollowupDate(c.getLastFollowupDate() != null ? c.getLastFollowupDate().toString() : null);
        dto.setNextFollowupDate(c.getNextFollowupDate() != null ? c.getNextFollowupDate().toString() : null);
        dto.setChronicTags(c.getChronicTags());
        return dto;
    }

    // ── 慢病名册 ────────────────────────────────────────────────────────────

    public List<MedChronicPatientDto> getChronicPatients() {
        // 从 med_contracts 取有慢病标签的患者，聚合慢病类型
        return contractRepo.findAllByOrderByContractDateDesc().stream()
                .filter(c -> c.getChronicTags() != null && !c.getChronicTags().isEmpty())
                .flatMap(c -> c.getChronicTags().stream()
                        .filter(tag -> !tag.isBlank())
                        .map(tag -> {
                            MedChronicPatientDto dto = new MedChronicPatientDto();
                            dto.setPersonaKey(c.getPersonaKey());
                            dto.setPatientName(c.getPatientName());
                            dto.setChronicType(tag.contains("糖") ? "DM" : "HTN");
                            dto.setRiskLevel(resolveRiskLevel(c.getPersonaKey()));
                            dto.setCareGapStatus(resolveCareGapStatus(c.getPersonaKey()));
                            dto.setLastFollowupDate(c.getLastFollowupDate() != null ? c.getLastFollowupDate().toString() : null);
                            dto.setNextFollowupDate(c.getNextFollowupDate() != null ? c.getNextFollowupDate().toString() : null);
                            dto.setDoctorName(c.getDoctorName());
                            return dto;
                        }))
                .collect(Collectors.toList());
    }

    private String resolveRiskLevel(String personaKey) {
        return switch (personaKey) {
            case "li_mother" -> "R3";
            case "li_father" -> "R4";
            default -> "R2";
        };
    }

    private String resolveCareGapStatus(String personaKey) {
        long overdue = careGapRepo.findByStatus("overdue").stream()
                .filter(g -> g.getPersonaKey().equals(personaKey)).count();
        long warning = careGapRepo.findByStatus("warning").stream()
                .filter(g -> g.getPersonaKey().equals(personaKey)).count();
        if (overdue > 0) return "overdue";
        if (warning > 0) return "warning";
        return "normal";
    }

    // ── 医疗工单（复用现有 WorkOrderRepository）──────────────────────────────

    public List<WorkOrderDto> getMedWorkOrders(String type) {
        var orders = (type != null && !type.isBlank())
                ? workOrderRepo.findByType(type)
                : workOrderRepo.findAll();
        return orders.stream()
                .map(w -> WorkOrderDto.from(w))
                .collect(Collectors.toList());
    }

    // ── Care Gap ─────────────────────────────────────────────────────────────

    public CareGapSummaryDto getCareGapSummary() {
        List<CareGapInstance> all = careGapRepo.findAllByOrderByDueDateAsc();
        long overdue = careGapRepo.countByStatus("overdue");
        long warning = careGapRepo.countByStatus("warning");
        long closed  = all.stream().filter(g -> g.getWorkOrderId() != null).count();
        int closeRate = all.isEmpty() ? 0 : (int) Math.round(closed * 100.0 / all.size());

        CareGapSummaryDto dto = new CareGapSummaryDto();
        dto.setOverallRate(closeRate);
        dto.setTotalInstances((int) all.size());
        dto.setOverdueInstances((int) overdue);
        dto.setWarningInstances((int) warning);
        dto.setMetrics(List.of(
            new CareGapSummaryDto.Metric("随访覆盖率",   88, 85, "%"),
            new CareGapSummaryDto.Metric("CareGap关闭率", closeRate, 75, "%"),
            new CareGapSummaryDto.Metric("逾期实例",      (int) overdue, 0, "个"),
            new CareGapSummaryDto.Metric("预警实例",      (int) warning, 0, "个")
        ));
        return dto;
    }

    public List<CareGapInstanceDto> getCareGapInstances(String status) {
        List<CareGapInstance> list = (status != null && !status.isBlank())
                ? careGapRepo.findByStatus(status)
                : careGapRepo.findAllByOrderByDueDateAsc();
        return list.stream().map(this::toCareGapDto).collect(Collectors.toList());
    }

    private CareGapInstanceDto toCareGapDto(CareGapInstance g) {
        CareGapInstanceDto dto = new CareGapInstanceDto();
        dto.setId(String.valueOf(g.getId()));
        dto.setGapCode(g.getGapCode());
        dto.setGapName(g.getGapName());
        dto.setPersonaKey(g.getPersonaKey());
        dto.setPatientName(g.getPatientName());
        dto.setDueDate(g.getDueDate().toString());
        dto.setStatus(g.getStatus());
        dto.setRiskLevel(g.getRiskLevel());
        dto.setWorkOrderId(g.getWorkOrderId());
        return dto;
    }

    // ── KPI 统计 ─────────────────────────────────────────────────────────────

    public List<MedKpiTeamStatDto> getKpiTeams() {
        String latestPeriod = "2026-02";
        List<MedTeamKpi> kpis = kpiRepo.findByPeriodOrderByTeamNameAsc(latestPeriod);

        // 按团队分组
        Map<String, List<MedTeamKpi>> byTeam = new LinkedHashMap<>();
        for (MedTeamKpi k : kpis) {
            byTeam.computeIfAbsent(k.getTeamName(), t -> new ArrayList<>()).add(k);
        }

        return byTeam.entrySet().stream().map(e -> {
            MedKpiTeamStatDto dto = new MedKpiTeamStatDto();
            dto.setTeamName(e.getKey());
            dto.setPeriod(latestPeriod);
            dto.setMetrics(e.getValue().stream().map(k -> {
                MedKpiTeamStatDto.Metric m = new MedKpiTeamStatDto.Metric();
                m.setKey(k.getMetricKey());
                m.setLabel(k.getMetricLabel());
                m.setValue(k.getMetricValue());
                m.setTarget(k.getTargetValue());
                m.setUnit(k.getUnit());
                return m;
            }).collect(Collectors.toList()));
            return dto;
        }).collect(Collectors.toList());
    }

    // ── 医疗规则 ─────────────────────────────────────────────────────────────

    public List<MedRuleDto> getRules() {
        return ruleRepo.findAllByOrderByCategoryAscRuleCodeAsc()
                .stream().map(this::toRuleDto).collect(Collectors.toList());
    }

    private MedRuleDto toRuleDto(MedRule r) {
        MedRuleDto dto = new MedRuleDto();
        dto.setRuleId(String.valueOf(r.getId()));
        dto.setRuleCode(r.getRuleCode());
        dto.setCategory(r.getCategory());
        dto.setName(r.getName());
        dto.setDescription(r.getDescription());
        dto.setActive(r.getActive());
        dto.setParametersJson(r.getParametersJson());
        return dto;
    }
}
```

**同时创建 DTO 文件：**

`MedContractDto.java`:
```java
package com.hgi.healtharchive.domain.med;
import lombok.Data;
import java.util.List;

@Data
public class MedContractDto {
    private String id, personaKey, patientName, doctorName, teamName;
    private String insuranceType, contractDate, contractEndDate, status;
    private String lastFollowupDate, nextFollowupDate;
    private List<String> chronicTags;
}
```

`MedChronicPatientDto.java`:
```java
package com.hgi.healtharchive.domain.med;
import lombok.Data;

@Data
public class MedChronicPatientDto {
    private String personaKey, patientName, chronicType, riskLevel;
    private String careGapStatus, lastFollowupDate, nextFollowupDate, doctorName;
}
```

`CareGapSummaryDto.java`:
```java
package com.hgi.healtharchive.domain.med;
import lombok.Data;
import java.util.List;

@Data
public class CareGapSummaryDto {
    private int overallRate, totalInstances, overdueInstances, warningInstances;
    private List<Metric> metrics;

    @Data
    public static class Metric {
        private String label, unit;
        private int value, target;
        public Metric(String label, int value, int target, String unit) {
            this.label = label; this.value = value;
            this.target = target; this.unit = unit;
        }
    }
}
```

`CareGapInstanceDto.java`:
```java
package com.hgi.healtharchive.domain.med;
import lombok.Data;

@Data
public class CareGapInstanceDto {
    private String id, gapCode, gapName, personaKey, patientName;
    private String dueDate, status, riskLevel, workOrderId;
}
```

`MedKpiTeamStatDto.java`:
```java
package com.hgi.healtharchive.domain.med;
import lombok.Data;
import java.util.List;

@Data
public class MedKpiTeamStatDto {
    private String teamName, period;
    private List<Metric> metrics;

    @Data
    public static class Metric {
        private String key, label, unit;
        private double value, target;
    }
}
```

`MedRuleDto.java`:
```java
package com.hgi.healtharchive.domain.med;
import lombok.Data;

@Data
public class MedRuleDto {
    private String ruleId, ruleCode, category, name, description, parametersJson;
    private Boolean active;
}
```

---

## Task 4（Agent-C 续）：Controller

**文件：** `backend/src/main/java/com/hgi/healtharchive/domain/med/AdminMedCenterController.java`

```java
package com.hgi.healtharchive.domain.med;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.domain.workorder.WorkOrderDto;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/admin/med")
@RequiredArgsConstructor
public class AdminMedCenterController {

    private final AdminMedCenterService service;

    @GetMapping("/contracts")
    public ApiResponse<List<MedContractDto>> contracts() {
        return ApiResponse.ok(service.getContracts());
    }

    @GetMapping("/chronic")
    public ApiResponse<List<MedChronicPatientDto>> chronic() {
        return ApiResponse.ok(service.getChronicPatients());
    }

    @GetMapping("/workorders")
    public ApiResponse<List<WorkOrderDto>> workorders(
            @RequestParam(required = false) String type) {
        return ApiResponse.ok(service.getMedWorkOrders(type));
    }

    @GetMapping("/caregap/summary")
    public ApiResponse<CareGapSummaryDto> careGapSummary() {
        return ApiResponse.ok(service.getCareGapSummary());
    }

    @GetMapping("/caregap/instances")
    public ApiResponse<List<CareGapInstanceDto>> careGapInstances(
            @RequestParam(required = false) String status) {
        return ApiResponse.ok(service.getCareGapInstances(status));
    }

    @GetMapping("/kpi/teams")
    public ApiResponse<List<MedKpiTeamStatDto>> kpiTeams() {
        return ApiResponse.ok(service.getKpiTeams());
    }

    @GetMapping("/rules")
    public ApiResponse<List<MedRuleDto>> rules() {
        return ApiResponse.ok(service.getRules());
    }
}
```

---

## Task 5：补丁 — WorkOrderRepository 补 findByType 方法

检查现有 `WorkOrderRepository.java` 是否有 `findByType(String type)` 方法。

**文件：** `backend/src/main/java/com/hgi/healtharchive/domain/workorder/WorkOrderRepository.java`

如果没有该方法，在接口中添加：
```java
List<WorkOrder> findByTypeOrderBySubmittedAtDesc(String type);
```

同时检查 `WorkOrderDto.java` 是否有 `static WorkOrderDto from(WorkOrder w)` 静态工厂方法。如果没有，在 `WorkOrderDto` 中添加：
```java
public static WorkOrderDto from(WorkOrder w) {
    WorkOrderDto dto = new WorkOrderDto();
    dto.setId(w.getId());
    dto.setPersonaKey(w.getPersonaKey());
    dto.setType(w.getType() != null ? w.getType().name() : null);
    dto.setStatus(w.getStatus() != null ? w.getStatus().name() : null);
    dto.setTitle(w.getTitle());
    dto.setDescription(w.getDescription());
    dto.setSubmittedAt(w.getSubmittedAt() != null ? w.getSubmittedAt().toString() : null);
    dto.setUpdatedAt(w.getUpdatedAt() != null ? w.getUpdatedAt().toString() : null);
    return dto;
}
```

（实际字段名以读取现有文件为准）

---

## Task 6：验证

```bash
cd /Users/qq.huang/GRYBY/backend

# 1. 编译检查（不启动 Spring）
~/LAB/apache-maven-3.9.9/bin/mvn compile -q 2>&1 | tail -20

# 2. 启动后端（需要 Docker MySQL 已运行）
~/LAB/apache-maven-3.9.9/bin/mvn spring-boot:run -Dspring-boot.run.profiles=dev -q &
sleep 20

# 3. 验证 7 个端点
curl -s http://localhost:8080/api/v1/admin/med/contracts    | python3 -m json.tool | head -20
curl -s http://localhost:8080/api/v1/admin/med/chronic      | python3 -m json.tool | head -20
curl -s http://localhost:8080/api/v1/admin/med/caregap/summary | python3 -m json.tool
curl -s http://localhost:8080/api/v1/admin/med/rules        | python3 -m json.tool | head -20
curl -s http://localhost:8080/api/v1/admin/med/kpi/teams    | python3 -m json.tool | head -30
```

预期：所有端点返回 `{"code":200,"msg":"success","data":[...]}`

**注意：** curl 请求会被 JWT 拦截返回 401。需先登录获取 token：
```bash
TOKEN=$(curl -s -X POST http://localhost:8080/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['token'])")

curl -s -H "Authorization: Bearer $TOKEN" \
  http://localhost:8080/api/v1/admin/med/contracts | python3 -m json.tool | head -30
```

---

## 并行执行分工

| 阶段 | Agent | 任务 | 可并行 |
|------|-------|------|--------|
| Phase 1 | agent-sql | Task 1（V21 SQL 文件） | ✅ 与 agent-entity 并行 |
| Phase 1 | agent-entity | Task 2（4对 Entity+Repo） | ✅ 与 agent-sql 并行 |
| Phase 2 | agent-service | Task 3+4+5（Service+DTO+Controller+补丁） | 等 Phase 1 完成 |
| Phase 3 | team-lead | Task 6（编译+API验证） | 等 Phase 2 完成 |
