package com.hgi.healtharchive.domain.homevisit;

import com.hgi.healtharchive.domain.auth.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Component
@RequiredArgsConstructor
@Slf4j
public class CaregiverAvailabilityScheduler {

    private final UserRepository userRepository;

    @Scheduled(cron = "0 */30 * * * *")
    @Transactional
    public void autoResumePausedCaregivers() {
        int updated = userRepository.resumeExpiredPauses(LocalDateTime.now());
        if (updated > 0) {
            log.info("Auto-resumed {} caregivers with expired pause", updated);
        }
    }
}
