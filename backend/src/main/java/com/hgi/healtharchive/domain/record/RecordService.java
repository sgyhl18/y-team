package com.hgi.healtharchive.domain.record;

import com.hgi.healtharchive.common.PageUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.stereotype.Service;
import java.util.LinkedHashMap;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class RecordService {

    private final MedicalVisitRecordRepository medicalRepo;
    private final LtcServiceRecordRepository ltcRepo;
    private final LtcMonthlyQuotaRepository quotaRepo;
    private final PhysicalExamReportRepository examRepo;

    public Map<String, Object> getMedicalRecords(String personaKey, int page, int size) {
        LocalDate sixMonthsAgo = LocalDate.now().minusMonths(6);
        Page<MedicalVisitRecord> records = medicalRepo.findByPersonaKeyOrderByVisitDateDesc(
                personaKey,
                PageUtil.ofMobile(page, size)
        );
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("summary", Map.of(
                "total", medicalRepo.sumTotalByPersonaKeyAndDateAfter(personaKey, sixMonthsAgo),
                "pool", medicalRepo.sumPoolByPersonaKeyAndDateAfter(personaKey, sixMonthsAgo),
                "account", medicalRepo.sumAccountByPersonaKeyAndDateAfter(personaKey, sixMonthsAgo),
                "cash", medicalRepo.sumCashByPersonaKeyAndDateAfter(personaKey, sixMonthsAgo)
        ));
        response.put("records", records.getContent());
        response.put("totalElements", records.getTotalElements());
        response.put("totalPages", records.getTotalPages());
        response.put("currentPage", records.getNumber() + 1);
        response.put("hasMore", !records.isLast());
        return response;
    }

    public Map<String, Object> getLtcRecords(String personaKey, int page, int size) {
        Page<LtcServiceRecord> records = ltcRepo.findByPersonaKeyOrderByServiceDateDesc(
                personaKey,
                PageUtil.ofMobile(page, size)
        );
        Optional<LtcMonthlyQuota> quota = quotaRepo.findTopByPersonaKeyOrderByYearMonthDesc(personaKey);
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("quota", quota.map(q -> Map.of(
                "totalSessions", q.getTotalSessions(),
                "usedSessions", q.getUsedSessions(),
                "remainingSessions", q.getTotalSessions() - q.getUsedSessions(),
                "personalPaidTotal", q.getPersonalPaidTotal()
        )).orElse(Map.of()));
        response.put("records", records.getContent());
        response.put("totalElements", records.getTotalElements());
        response.put("totalPages", records.getTotalPages());
        response.put("currentPage", records.getNumber() + 1);
        response.put("hasMore", !records.isLast());
        return response;
    }

    public Map<String, Object> getExamReports(String personaKey, int page, int size) {
        Page<PhysicalExamReport> reports = examRepo.findByPersonaKeyOrderByExamDateDesc(
                personaKey,
                PageUtil.ofMobile(page, size)
        );
        Map<String, Object> response = new LinkedHashMap<>();
        response.put("records", reports.getContent());
        response.put("totalElements", reports.getTotalElements());
        response.put("totalPages", reports.getTotalPages());
        response.put("currentPage", reports.getNumber() + 1);
        response.put("hasMore", !reports.isLast());
        return response;
    }
}
