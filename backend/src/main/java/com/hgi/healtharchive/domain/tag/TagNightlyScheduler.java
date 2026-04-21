package com.hgi.healtharchive.domain.tag;

import com.hgi.healtharchive.domain.auth.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
@Slf4j
public class TagNightlyScheduler {

    private final TagEngineService tagEngineService;
    private final UserRepository userRepository;

    @Scheduled(cron = "0 0 3 * * *")
    public void recomputeAllTags() {
        log.info("Starting nightly tag recompute");
        userRepository.findByActiveTrue().forEach(user -> {
            if (user.getUserKey() != null && !user.getUserKey().isBlank()) {
                tagEngineService.applyTagsWithLog(
                        user.getUserKey(),
                        tagEngineService.computeTags(user.getUserKey()),
                        "NIGHTLY_BATCH",
                        null
                );
            }
        });
        log.info("Nightly tag recompute done");
    }
}
