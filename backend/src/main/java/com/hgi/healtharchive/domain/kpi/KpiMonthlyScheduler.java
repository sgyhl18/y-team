package com.hgi.healtharchive.domain.kpi;

import com.hgi.healtharchive.domain.admin.DoctorProfile;
import com.hgi.healtharchive.domain.admin.DoctorProfileRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.YearMonth;
import java.util.List;

@Component
@RequiredArgsConstructor
@Slf4j
public class KpiMonthlyScheduler {

    private final KpiCalculationService kpiService;
    private final ShadowSettlementService settlementService;
    private final DoctorProfileRepository doctorRepo;

    @Scheduled(cron = "0 7 3 1 * *")
    public void monthlyKpiCalculation() {
        String lastMonth = YearMonth.now().minusMonths(1).toString();
        log.info("[KpiScheduler] Starting monthly KPI calculation for period {}", lastMonth);

        List<DoctorProfile> doctors = doctorRepo.findAll();
        int success = 0;
        int failed = 0;
        for (DoctorProfile doctor : doctors) {
            try {
                kpiService.calculate(doctor.getDoctorKey(), lastMonth);
                settlementService.calculateSettlement(doctor.getDoctorKey(), lastMonth);
                success++;
            } catch (Exception e) {
                failed++;
                log.error("[KpiScheduler] Failed for {}: {}", doctor.getDoctorKey(), e.getMessage());
            }
        }
        log.info("[KpiScheduler] Completed: {} success, {} failed", success, failed);
    }
}
