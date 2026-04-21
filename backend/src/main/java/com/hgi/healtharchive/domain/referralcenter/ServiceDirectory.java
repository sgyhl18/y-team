package com.hgi.healtharchive.domain.referralcenter;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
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

    // V2.2 规则10: fast-track 服务目录（红通匹配优先级）
    @Column(name = "is_fast_track", nullable = false)
    private Boolean isFastTrack = false;

    @Column(name = "fast_track_priority", nullable = false)
    private Integer fastTrackPriority = 100;

    // V2.2.1-rev S53: Pilot 摘要填写要求配置字段（B3 决策，可运营）
    @Column(name = "pilot_summary_required", nullable = false)
    private Boolean pilotSummaryRequired = false;

    @Column(name = "is_active")
    private Boolean isActive = true;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();
}
