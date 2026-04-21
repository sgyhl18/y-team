package com.hgi.healtharchive.domain.kpi;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class ShadowSettlementService {

    private final KpiScoreRepository scoreRepo;
    private final SettlementCalculationRepository settlementRepo;

    @Transactional
    public SettlementCalculation calculateSettlement(String doctorKey, String periodMonth) {
        KpiScore kpiScore = scoreRepo.findByDoctorKeyAndPeriodMonth(doctorKey, periodMonth)
                .orElseThrow(() -> new RuntimeException("KPI score not found for " + doctorKey + " / " + periodMonth));

        settlementRepo.findByDoctorKeyAndPeriodMonth(doctorKey, periodMonth)
                .ifPresent(existing -> {
                    settlementRepo.delete(existing);
                    settlementRepo.flush();
                });

        List<KpiScore> allScores = scoreRepo.findByPeriodMonthOrderByTotalScoreDesc(periodMonth);
        int rank = 1;
        for (KpiScore candidate : allScores) {
            if (doctorKey.equals(candidate.getDoctorKey())) {
                break;
            }
            rank++;
        }

        SettlementCalculation calc = new SettlementCalculation();
        calc.setDoctorKey(doctorKey);
        calc.setPeriodMonth(periodMonth);
        calc.setKpiScoreId(kpiScore.getId());
        calc.setKpiTotalScore(kpiScore.getTotalScore());
        calc.setScoreTier(determineTier(kpiScore.getTotalScore().doubleValue()));
        calc.setRankInPeriod(rank);
        calc.setTotalDoctors(allScores.size());
        int activeWeight = kpiScore.getActiveWeight() != null ? kpiScore.getActiveWeight() : 100;
        calc.setMaturityLabel(activeWeight >= 85 ? "HIGH" : activeWeight >= 70 ? "MEDIUM" : "LOW");
        // SHADOW 模式只输出档位/排名，不输出任何金额，0 是设计结果不是缺失数据。
        calc.setBaseAmount(0);
        calc.setPerformancePool(0);
        calc.setPerformanceRatio(BigDecimal.ZERO.setScale(4));
        calc.setSettlementAmount(0);
        calc.setSettlementMode("SHADOW");
        calc.setCalculatedAt(LocalDateTime.now());
        return settlementRepo.save(calc);
    }

    private String determineTier(double totalScore) {
        if (totalScore >= 85) return "A";
        if (totalScore >= 70) return "B";
        if (totalScore >= 55) return "C";
        return "D";
    }
}
