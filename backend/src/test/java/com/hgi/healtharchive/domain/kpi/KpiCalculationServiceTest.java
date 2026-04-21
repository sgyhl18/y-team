package com.hgi.healtharchive.domain.kpi;

import com.hgi.healtharchive.domain.caregap.CareGapDef;
import com.hgi.healtharchive.domain.caregap.CareGapDefRepository;
import com.hgi.healtharchive.domain.cfe.CfeFeatureResultRepository;
import com.hgi.healtharchive.domain.followup.DoctorSettlementRepository;
import com.hgi.healtharchive.domain.followup.FollowupTaskRepository;
import com.hgi.healtharchive.domain.med.CareGapInstance;
import com.hgi.healtharchive.domain.med.CareGapInstanceRepository;
import com.hgi.healtharchive.domain.profile.HealthProfile;
import com.hgi.healtharchive.domain.profile.HealthProfileRepository;
import com.hgi.healtharchive.domain.record.MedicalVisitRecordRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class KpiCalculationServiceTest {

    @Mock
    private KpiMetricRepository metricRepo;
    @Mock
    private KpiScoreRepository scoreRepo;
    @Mock
    private KpiScoreItemRepository scoreItemRepo;
    @Mock
    private FollowupTaskRepository followupTaskRepo;
    @Mock
    private CareGapInstanceRepository gapRepo;
    @Mock
    private CareGapDefRepository gapDefRepo;
    @Mock
    private HealthProfileRepository healthProfileRepo;
    @Mock
    private DoctorSettlementRepository doctorSettlementRepo;
    @Mock
    private CfeFeatureResultRepository cfeRepo;
    @Mock
    private MedicalVisitRecordRepository medicalVisitRecordRepo;

    private KpiCalculationService service;

    @BeforeEach
    void setUp() {
        service = new KpiCalculationService(
                metricRepo,
                scoreRepo,
                scoreItemRepo,
                followupTaskRepo,
                gapRepo,
                gapDefRepo,
                healthProfileRepo,
                doctorSettlementRepo,
                cfeRepo,
                medicalVisitRecordRepo
        );

        when(scoreRepo.findByDoctorKeyAndPeriodMonth("doc_main", "2026-04")).thenReturn(Optional.empty());
        when(scoreRepo.save(any(KpiScore.class))).thenAnswer(invocation -> {
            KpiScore score = invocation.getArgument(0);
            if (score.getId() == null) {
                score.setId(1L);
            }
            return score;
        });
        when(scoreItemRepo.save(any(KpiScoreItem.class))).thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void calculateUsesFiveMetricsWhoseWeightsSumToOneHundred() {
        when(metricRepo.findByEnabledTrueOrderByIdAsc()).thenReturn(allMetrics());
        when(healthProfileRepo.findByDoctorKey("doc_main")).thenReturn(List.of());
        when(gapDefRepo.findByIncludeInDenominatorTrue()).thenReturn(List.of());
        when(doctorSettlementRepo.countByDoctorKeyAndPeriodMonth("doc_main", "2026-04")).thenReturn(0L);
        when(doctorSettlementRepo.countEvidenceCompleteByDoctorKeyAndPeriodMonth("doc_main", "2026-04")).thenReturn(0L);

        KpiScore score = service.calculate("doc_main", "2026-04");

        int totalWeight = allMetrics().stream().mapToInt(KpiMetric::getWeight).sum();
        assertEquals(100, totalWeight);
        assertEquals(new BigDecimal("70.0"), score.getRawScore());
        assertEquals(82, score.getActiveWeight());
        assertEquals("85.4", score.getTotalScore().toPlainString());
    }

    @Test
    void b2DenominatorExcludesExemptAndWaivedInstances() {
        when(metricRepo.findByEnabledTrueOrderByIdAsc()).thenReturn(List.of(metric("b2", 30)));

        HealthProfile profile = new HealthProfile();
        profile.setPersonaKey("li_father");
        profile.setDoctorKey("doc_main");
        when(healthProfileRepo.findByDoctorKey("doc_main")).thenReturn(List.of(profile));

        CareGapDef def = CareGapDef.builder().gapCode("HTN_BP_CTRL").includeInDenominator(true).build();
        when(gapDefRepo.findByIncludeInDenominatorTrue()).thenReturn(List.of(def));

        LocalDate due = LocalDate.of(2026, 4, 10);
        LocalDateTime closedAt = LocalDateTime.of(2026, 4, 12, 10, 0);
        when(gapRepo.findByPersonaKey("li_father")).thenReturn(List.of(
                gap("HTN_BP_CTRL", "DUE", due, null),
                gap("HTN_BP_CTRL", "CLOSED", due, closedAt),
                gap("HTN_BP_CTRL", "WAIVED", due, null),
                gap("HTN_BP_CTRL", "EXEMPT", due, null)
        ));
        service.calculate("doc_main", "2026-04");

        ArgumentCaptor<KpiScoreItem> captor = ArgumentCaptor.forClass(KpiScoreItem.class);
        org.mockito.Mockito.verify(scoreItemRepo).save(captor.capture());
        KpiScoreItem item = captor.getValue();

        assertEquals("b2", item.getMetricCode());
        assertEquals(1, item.getNumerator());
        assertEquals(2, item.getDenominator());
        assertEquals("0.50", item.getRawRate().toPlainString());
        assertEquals("15.0", item.getWeightedScore().toPlainString());
    }

    @Test
    void b5LeavesReadmitRateNullWhenNoInpatientData() {
        when(metricRepo.findByEnabledTrueOrderByIdAsc()).thenReturn(List.of(metric("b5", 10)));

        HealthProfile profile = new HealthProfile();
        profile.setPersonaKey("li_father");
        profile.setDoctorKey("doc_main");
        when(healthProfileRepo.findByDoctorKey("doc_main")).thenReturn(List.of(profile));
        when(cfeRepo.findByPersonaKey("li_father")).thenReturn(List.of());
        when(medicalVisitRecordRepo.findByPersonaKeyOrderByVisitDateDesc("li_father")).thenReturn(List.of());

        service.calculate("doc_main", "2026-04");

        ArgumentCaptor<KpiScoreItem> captor = ArgumentCaptor.forClass(KpiScoreItem.class);
        org.mockito.Mockito.verify(scoreItemRepo).save(captor.capture());
        KpiScoreItem item = captor.getValue();

        assertEquals("b5", item.getMetricCode());
        assertEquals(0, item.getNumerator());
        assertEquals(10, item.getDenominator());
        assertTrue(item.getDetailJson().contains("\"readmitRate\":null"));
        assertTrue(item.getDetailJson().contains("\"status\":\"SUSPENDED\""));
    }

    private List<KpiMetric> allMetrics() {
        List<KpiMetric> metrics = new ArrayList<>();
        metrics.add(metric("b1", 25));
        metrics.add(metric("b2", 30));
        metrics.add(metric("b3", 20));
        metrics.add(metric("b4", 15));
        metrics.add(metric("b5", 10));
        return metrics;
    }

    private KpiMetric metric(String code, int weight) {
        KpiMetric metric = new KpiMetric();
        metric.setId((long) weight);
        metric.setMetricCode(code);
        metric.setMetricName(code);
        metric.setWeight(weight);
        metric.setFormulaType("RATIO");
        metric.setEnabled(true);
        metric.setVersion(1);
        return metric;
    }

    private CareGapInstance gap(String gapCode, String status, LocalDate dueDate, LocalDateTime updatedAt) {
        CareGapInstance instance = new CareGapInstance();
        instance.setGapCode(gapCode);
        instance.setGapName(gapCode);
        instance.setPersonaKey("li_father");
        instance.setPatientName("李大爷");
        instance.setStatus(status);
        instance.setRiskLevel("中");
        instance.setDueDate(dueDate);
        instance.setUpdatedAt(updatedAt);
        return instance;
    }
}
