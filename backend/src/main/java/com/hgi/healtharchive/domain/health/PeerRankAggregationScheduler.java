package com.hgi.healtharchive.domain.health;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
@Slf4j
public class PeerRankAggregationScheduler {
    private final PeerRankService peerRankService;

    @Scheduled(cron = "0 0 3 * * *")
    public void aggregateAllBuckets() {
        peerRankService.aggregateAllBuckets();
        log.info("[PeerRankAggregationScheduler] peer-rank snapshots refreshed");
    }
}
