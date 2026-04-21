package com.hgi.healtharchive.domain.hgi;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.YearMonth;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Component
@RequiredArgsConstructor
@Slf4j
public class HgiSnapshotScheduler {

    private final HgiScoreRepository scoreRepository;
    private final HgiScoreHistoryRepository historyRepository;

    @Scheduled(cron = "0 0 3 1 * *")
    @Transactional
    public void monthlySnapshot() {
        runForMonth(YearMonth.now().minusMonths(1).toString());
    }

    @Transactional
    public Map<String, Object> runNow() {
        return runForMonth(YearMonth.now().minusMonths(1).toString());
    }

    @Transactional
    public Map<String, Object> runForMonth(String snapshotMonth) {
        List<HgiScore> scores = scoreRepository.findAll();
        int created = 0;
        int skipped = 0;
        for (HgiScore score : scores) {
            if (historyRepository.existsByPersonaKeyAndSnapshotMonth(score.getPersonaKey(), snapshotMonth)) {
                skipped++;
                continue;
            }
            HgiScoreHistory history = new HgiScoreHistory();
            history.setPersonaKey(score.getPersonaKey());
            history.setSnapshotMonth(snapshotMonth);
            history.setHScore(toDecimal(score.getHScore()));
            history.setPScore(toDecimal(score.getPScore()));
            history.setRTier(toRTier(score.getRiskLevel()));
            history.setHgiTotal(toDecimal(score.getTotalScore()));
            history.setLayerCode(score.getLayerCode());
            history.setCalculatedAt(score.getCalculatedAt());
            historyRepository.save(history);
            created++;
        }
        log.info("[HgiSnapshotScheduler] Snapshot {}: created={}, skipped={}", snapshotMonth, created, skipped);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("snapshotMonth", snapshotMonth);
        result.put("created", created);
        result.put("skipped", skipped);
        return result;
    }

    private BigDecimal toDecimal(Integer value) {
        return value == null ? null : BigDecimal.valueOf(value);
    }

    private String toRTier(String riskLevel) {
        if (riskLevel == null || riskLevel.isBlank()) {
            return null;
        }
        return switch (riskLevel.trim().toUpperCase()) {
            case "LOW" -> "R1";
            case "MEDIUM" -> "R2";
            case "HIGH" -> "R3";
            default -> riskLevel.length() <= 5 ? riskLevel : riskLevel.substring(0, 5);
        };
    }
}
