package com.hgi.healtharchive.domain.ltc;

import com.hgi.healtharchive.domain.health.ChronicDiseaseRepository;
import com.hgi.healtharchive.domain.homevisit.IncidentReport;
import com.hgi.healtharchive.domain.homevisit.IncidentReportRepository;
import com.hgi.healtharchive.domain.profile.HealthProfileRepository;
import com.hgi.healtharchive.domain.record.LtcServiceRecord;
import com.hgi.healtharchive.domain.record.LtcServiceRecordRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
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
    private final HealthProfileRepository healthProfileRepository;
    private final ChronicDiseaseRepository chronicDiseaseRepository;
    private final IncidentReportRepository incidentReportRepository;

    public Page<LtcApplicationDto> getApplications(String status, Pageable pageable) {
        Page<LtcApplication> list = (status != null && !status.isBlank())
                ? applicationRepo.findByStatusOrderByApplyDateDesc(status, pageable)
                : applicationRepo.findAllByOrderByApplyDateDesc(pageable);
        return list.map(a -> {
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
        });
    }

    public Map<String, Object> getApplicationSummary() {
        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("total", applicationRepo.count());
        summary.put("pendingCount", applicationRepo.countByStatus("pending"));
        summary.put("supplementCount", applicationRepo.countByStatus("supplement"));
        summary.put("assessingCount", applicationRepo.countByStatus("assessing"));
        summary.put("approvedCount", applicationRepo.countByStatus("approved"));
        return summary;
    }

    public List<LtcAssessmentDto> getAssessments(String status) {
        List<LtcAssessment> list = (status != null && !status.isBlank())
                ? assessmentRepo.findByStatus(status)
                : assessmentRepo.findAllByOrderByScheduledDateAsc();
        return list.stream().map(a -> {
            var profile = healthProfileRepository.findByPersonaKey(a.getPersonaKey()).orElse(null);
            LtcAssessmentDto dto = new LtcAssessmentDto();
            dto.setId(String.valueOf(a.getId()));
            dto.setPersonaKey(a.getPersonaKey());
            dto.setPatientName(a.getPatientName());
            dto.setAssessorName(a.getAssessorName());
            dto.setScheduledDate(a.getScheduledDate() != null ? a.getScheduledDate().toString() : null);
            dto.setActualDate(a.getActualDate() != null ? a.getActualDate().toString() : null);
            dto.setLtcLevelResult(a.getLtcLevelResult());
            dto.setStatus(a.getStatus());
            dto.setAddress(profile != null ? profile.getAddress() : null);
            dto.setDisabilityDesc(null);
            dto.setPrimaryDiseases(chronicDiseaseRepository.findByPersonaKey(a.getPersonaKey()).stream()
                    .map(d -> d.getDiseaseName())
                    .filter(name -> name != null && !name.isBlank())
                    .distinct()
                    .limit(3)
                    .toList());
            dto.setAdlScore(null);
            return dto;
        }).collect(Collectors.toList());
    }

    public Page<LtcAssessmentDto> getAssessments(String status, Pageable pageable) {
        Page<LtcAssessment> list = (status != null && !status.isBlank())
                ? assessmentRepo.findByStatusOrderByCreatedAtDesc(status, pageable)
                : assessmentRepo.findAllByOrderByCreatedAtDesc(pageable);
        return list.map(a -> {
            var profile = healthProfileRepository.findByPersonaKey(a.getPersonaKey()).orElse(null);
            LtcAssessmentDto dto = new LtcAssessmentDto();
            dto.setId(String.valueOf(a.getId()));
            dto.setPersonaKey(a.getPersonaKey());
            dto.setPatientName(a.getPatientName());
            dto.setAssessorName(a.getAssessorName());
            dto.setScheduledDate(a.getScheduledDate() != null ? a.getScheduledDate().toString() : null);
            dto.setActualDate(a.getActualDate() != null ? a.getActualDate().toString() : null);
            dto.setLtcLevelResult(a.getLtcLevelResult());
            dto.setStatus(a.getStatus());
            dto.setAddress(profile != null ? profile.getAddress() : null);
            dto.setDisabilityDesc(null);
            dto.setPrimaryDiseases(chronicDiseaseRepository.findByPersonaKey(a.getPersonaKey()).stream()
                    .map(d -> d.getDiseaseName())
                    .filter(name -> name != null && !name.isBlank())
                    .distinct()
                    .limit(3)
                    .toList());
            dto.setAdlScore(null);
            return dto;
        });
    }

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

    public Page<LtcBenefitEnrollmentDto> getBenefits(String status, Pageable pageable) {
        Page<LtcBenefitEnrollment> list = (status != null && !status.isBlank())
                ? benefitRepo.findByStatusOrderByCreatedAtDesc(status, pageable)
                : benefitRepo.findAllByOrderByCreatedAtDesc(pageable);
        return list.map(b -> {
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
        });
    }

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

    public Page<LtcCarePlanItemDto> getCarePlanItems(String personaKey, Pageable pageable) {
        Page<LtcCarePlanItem> list = (personaKey != null && !personaKey.isBlank())
                ? carePlanRepo.findByPersonaKeyOrderByCreatedAtDescCategoryAsc(personaKey, pageable)
                : carePlanRepo.findAllByOrderByCreatedAtDesc(pageable);
        return list.map(c -> {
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
        });
    }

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

    public Page<LtcDispatchOrderDto> getOrders(String status, Pageable pageable) {
        Page<LtcDispatchOrder> list = (status != null && !status.isBlank())
                ? orderRepo.findByStatusOrderByServiceDateDesc(status, pageable)
                : orderRepo.findAllByOrderByServiceDateDesc(pageable);
        return list.map(o -> {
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
        });
    }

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

    public Page<LtcFulfillmentDto> getFulfillment(String personaKey, Pageable pageable) {
        Page<LtcServiceRecord> list = (personaKey != null && !personaKey.isBlank())
                ? serviceRecordRepo.findByPersonaKeyOrderByServiceDateDesc(personaKey, pageable)
                : serviceRecordRepo.findAllByOrderByServiceDateDesc(pageable);
        return list.map(r -> {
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
        });
    }

    public List<IncidentReport> getIncidents(Integer limit) {
        List<IncidentReport> reports = (limit == null || limit <= 0 || limit >= 20)
                ? incidentReportRepository.findTop20ByOrderByIncidentTimeDesc()
                : incidentReportRepository.findAllByOrderByIncidentTimeDesc().stream()
                .sorted(Comparator.comparing(IncidentReport::getIncidentTime, Comparator.nullsLast(Comparator.reverseOrder())))
                .limit(limit)
                .toList();
        return reports;
    }

    public Page<IncidentReport> getIncidents(Pageable pageable) {
        return incidentReportRepository.findAllByOrderByIncidentTimeDesc(pageable);
    }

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

    public Page<LtcReviewCaseDto> getReviewCases(String result, Pageable pageable) {
        Page<LtcReviewCase> list = (result != null && !result.isBlank())
                ? reviewRepo.findByResultOrderByCreatedAtDesc(result, pageable)
                : reviewRepo.findAllByOrderByCreatedAtDesc(pageable);
        return list.map(r -> {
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
        });
    }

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

    public Page<LtcCaregiverKpiDto> getKpi(String period, Pageable pageable) {
        Page<LtcCaregiverKpi> list = (period != null && !period.isBlank())
                ? kpiRepo.findByPeriodOrderByCaregiverNameAsc(period, pageable)
                : kpiRepo.findAllByOrderByPeriodDescCaregiverNameAsc(pageable);
        return list.map(k -> {
            LtcCaregiverKpiDto dto = new LtcCaregiverKpiDto();
            dto.setId(String.valueOf(k.getId()));
            dto.setCaregiverName(k.getCaregiverName());
            dto.setPeriod(k.getPeriod());
            dto.setServiceCount(k.getServiceCount());
            dto.setScore(k.getScore());
            dto.setPayoutAmount(k.getPayoutAmount());
            dto.setStatus(k.getStatus());
            return dto;
        });
    }
}
