package com.hgi.healtharchive.domain.lab;

import jakarta.persistence.*;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * 统一检验结果实体。2026-04-17 波 3 第一轮 BUG-10 auto-close 新建。
 *
 * 业务边界：所有"化验值"（LDL/HbA1c/TC 等）都落此表，无论数据源是医保/卫健/HIS/LIS/体检。
 * 规则引擎的 LAB_VALUE 类 close condition 只读此表，不读 medical_visit_records.lab_value
 * 或 physical_exam_reports 等零散字段，确保未来接入真实 LIS 时规则层不动。
 *
 * 对应 FHIR Observation 资源的最小子集。
 */
@Entity
@Table(name = "lab_results")
@Data
public class LabResult {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "person_key", nullable = false, length = 50)
    private String personKey;

    @Column(name = "metric_code", nullable = false, length = 32)
    private String metricCode;

    @Column(name = "metric_name", length = 64)
    private String metricName;

    @Column(name = "loinc_code", length = 20)
    private String loincCode;

    @Column(name = "result_value", nullable = false, precision = 10, scale = 3)
    private BigDecimal resultValue;

    @Column(name = "result_unit", length = 20)
    private String resultUnit;

    @Column(name = "measured_at", nullable = false)
    private LocalDateTime measuredAt;

    @Column(name = "reported_at")
    private LocalDateTime reportedAt;

    @Column(name = "abnormal_flag", length = 4)
    private String abnormalFlag;

    @Column(name = "status", nullable = false, length = 15)
    private String status = "ACTIVE";

    @Column(name = "source_type", nullable = false, length = 20)
    private String sourceType = "SEED";

    @Column(name = "source_record_id", length = 100)
    private String sourceRecordId;

    @Column(name = "raw_payload", columnDefinition = "TEXT")
    private String rawPayload;

    @Column(name = "created_at")
    private LocalDateTime createdAt;
}
