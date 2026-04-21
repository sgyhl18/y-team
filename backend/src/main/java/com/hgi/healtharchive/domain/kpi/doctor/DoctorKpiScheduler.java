package com.hgi.healtharchive.domain.kpi.doctor;

import com.hgi.healtharchive.domain.admin.DoctorProfile;
import com.hgi.healtharchive.domain.admin.DoctorProfileRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.YearMonth;
import java.util.List;

/**
 * 家医 KPI 月度 Scheduler — 每月 1 号 02:00 跑上月所有 active=true 家医的 KPI。
 *
 * 规则源：frontend/rules/18-doctor-kpi-rules.md（Q-final-2 二组 Q7 确认：每月 1 号 02:00）。
 * 不和长护 KpiMonthlyScheduler 冲突（数据通过 kpi_scores.doctorKey 前缀天然隔离）。
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class DoctorKpiScheduler {

    private final DoctorKpiCalculationService kpiService;
    private final DoctorProfileRepository doctorProfileRepo;

    @Scheduled(cron = "0 0 2 1 * *")
    public void runMonthly() {
        YearMonth lastMonth = YearMonth.now().minusMonths(1);
        runForPeriod(lastMonth.toString());
    }

    /** 手动触发（管理端 / 单测用）— 返回本次 KPI 计算成功的家医数 */
    public int runForPeriod(String periodMonth) {
        List<DoctorProfile> activeDoctors = doctorProfileRepo.findAll().stream()
                .filter(DoctorProfile::isActive)
                .toList();

        int success = 0;
        for (DoctorProfile doctor : activeDoctors) {
            try {
                kpiService.calculate(doctor.getDoctorKey(), periodMonth);
                success++;
            } catch (Exception e) {
                log.error("Doctor KPI calc failed: doctor={} period={} err={}",
                        doctor.getDoctorKey(), periodMonth, e.getMessage(), e);
            }
        }
        log.info("Doctor KPI batch done: period={} total={} success={}",
                periodMonth, activeDoctors.size(), success);
        return success;
    }
}
