package com.hgi.healtharchive.domain.followup;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.hgi.healtharchive.domain.admin.CareWorkerRepository;
import com.hgi.healtharchive.domain.admin.DoctorProfileRepository;
import com.hgi.healtharchive.domain.admin.PharmacistRepository;
import com.hgi.healtharchive.domain.admin.SupervisingDoctorRepository;
import com.hgi.healtharchive.domain.admin.TeamCompositionRepository;
import com.hgi.healtharchive.domain.caregap.CareGapActionService;
import com.hgi.healtharchive.domain.health.ChronicDiseaseRepository;
import com.hgi.healtharchive.domain.health.VitalMeasurementRepository;
import com.hgi.healtharchive.domain.hgi.MedicationRecordRepository;
import com.hgi.healtharchive.domain.ltc.LtcRiskAssessmentRepository;
import com.hgi.healtharchive.domain.med.CareGapInstance;
import com.hgi.healtharchive.domain.med.CareGapInstanceRepository;
import com.hgi.healtharchive.domain.profile.HealthProfile;
import com.hgi.healtharchive.domain.profile.HealthProfileRepository;
import com.hgi.healtharchive.domain.record.MedicalVisitRecordRepository;
import com.hgi.healtharchive.domain.resident.ResidentSettlementRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class DoctorServiceCareGapTest {

    @Mock private FollowupTaskRepository followupTaskRepository;
    @Mock private FollowupRuleRepository followupRuleRepository;
    @Mock private HealthProfileRepository healthProfileRepository;
    @Mock private ChronicDiseaseRepository chronicDiseaseRepository;
    @Mock private ResidentSettlementRepository residentSettlementRepository;
    @Mock private VitalMeasurementRepository vitalMeasurementRepository;
    @Mock private MedicalVisitRecordRepository medicalVisitRecordRepository;
    @Mock private MedicationRecordRepository medicationRecordRepository;
    @Mock private DoctorProfileRepository doctorProfileRepository;
    @Mock private TeamCompositionRepository teamCompositionRepository;
    @Mock private PharmacistRepository pharmacistRepository;
    @Mock private SupervisingDoctorRepository supervisingDoctorRepository;
    @Mock private CareWorkerRepository careWorkerRepository;
    @Mock private DoctorSettlementRepository doctorSettlementRepository;
    @Mock private DoctorQualityScoreRepository doctorQualityScoreRepository;
    @Mock private CareGapInstanceRepository careGapInstanceRepository;
    @Mock private LtcRiskAssessmentRepository ltcRiskAssessmentRepository;
    @Mock private CareGapActionService careGapActionService;
    @Mock private ReminderDeliveryLogRepository reminderDeliveryLogRepository;

    private DoctorService doctorService;

    @BeforeEach
    void setUp() {
        doctorService = new DoctorService(
                followupTaskRepository,
                followupRuleRepository,
                healthProfileRepository,
                chronicDiseaseRepository,
                residentSettlementRepository,
                vitalMeasurementRepository,
                medicalVisitRecordRepository,
                medicationRecordRepository,
                doctorProfileRepository,
                teamCompositionRepository,
                pharmacistRepository,
                supervisingDoctorRepository,
                careWorkerRepository,
                doctorSettlementRepository,
                doctorQualityScoreRepository,
                careGapInstanceRepository,
                ltcRiskAssessmentRepository,
                new ObjectMapper(),
                careGapActionService,
                reminderDeliveryLogRepository
        );
    }

    @Test
    void getCareGapsSortsOverdueFirstThenDueDateAscending() {
        HealthProfile overduePatient = new HealthProfile();
        overduePatient.setPersonaKey("li_father");
        overduePatient.setDoctorKey("doc_main");

        HealthProfile duePatient = new HealthProfile();
        duePatient.setPersonaKey("li_mother");
        duePatient.setDoctorKey("doc_main");

        when(healthProfileRepository.findByDoctorKey("doc_main")).thenReturn(List.of(overduePatient, duePatient));
        when(careGapInstanceRepository.findByPersonaKey("li_father")).thenReturn(List.of(
                gap(3L, "HTN_A", "OVERDUE", LocalDate.of(2026, 4, 20), "li_father")
        ));
        when(careGapInstanceRepository.findByPersonaKey("li_mother")).thenReturn(List.of(
                gap(2L, "DM_B", "DUE", LocalDate.of(2026, 4, 18), "li_mother"),
                gap(1L, "DM_A", "DUE", LocalDate.of(2026, 4, 15), "li_mother")
        ));

        List<com.hgi.healtharchive.domain.caregap.CareGapInstanceDto> results = doctorService.getCareGaps("doc_main");

        assertEquals(3, results.size());
        assertEquals(3L, results.get(0).getId());
        assertEquals("OVERDUE", results.get(0).getStatus());
        assertEquals(1L, results.get(1).getId());
        assertEquals("2026-04-15", results.get(1).getDueDate());
        assertEquals(2L, results.get(2).getId());
        assertEquals("2026-04-18", results.get(2).getDueDate());
    }

    private CareGapInstance gap(Long id, String gapCode, String status, LocalDate dueDate, String personaKey) {
        CareGapInstance instance = new CareGapInstance();
        instance.setId(id);
        instance.setGapCode(gapCode);
        instance.setGapName(gapCode);
        instance.setPersonaKey(personaKey);
        instance.setPatientName(personaKey);
        instance.setStatus(status);
        instance.setRiskLevel("中");
        instance.setDueDate(dueDate);
        return instance;
    }
}
