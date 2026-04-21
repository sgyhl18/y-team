package com.hgi.healtharchive.domain.benefit;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class UnlockedBenefitService {

    private final UnlockedBenefitRepository unlockedBenefitRepository;
    private final ObjectMapper objectMapper;
    private final ApplicationEventPublisher eventPublisher;

    @Transactional
    public UnlockedBenefit unlock(String userId,
                                  Long benefitId,
                                  String triggerSource,
                                  Object triggerPayload,
                                  LocalDateTime expiresAt) {
        UnlockedBenefit saved = unlockedBenefitRepository.save(UnlockedBenefit.builder()
                .userId(userId)
                .benefitId(benefitId)
                .unlockedAt(LocalDateTime.now())
                .triggerSource(triggerSource)
                .triggerPayloadJson(writeJson(triggerPayload))
                .expiresAt(expiresAt)
                .status("ACTIVE")
                .build());
        eventPublisher.publishEvent(saved);
        return saved;
    }

    @Transactional
    public UnlockedBenefit markAsUsed(Long unlockedBenefitId, Long orderId) {
        UnlockedBenefit unlockedBenefit = unlockedBenefitRepository.findById(unlockedBenefitId)
                .orElseThrow(() -> new IllegalArgumentException("Unlocked benefit not found: " + unlockedBenefitId));
        if (!"ACTIVE".equals(unlockedBenefit.getStatus())) {
            throw new IllegalStateException("BENEFIT_NOT_ACTIVE");
        }
        unlockedBenefit.setUsedAt(LocalDateTime.now());
        unlockedBenefit.setUsedOrderId(orderId);
        unlockedBenefit.setStatus("USED");
        return unlockedBenefitRepository.save(unlockedBenefit);
    }

    @Scheduled(cron = "0 0 1 * * *")
    @Transactional
    public void expireOldBenefits() {
        unlockedBenefitRepository.findByStatusAndExpiresAtBefore("ACTIVE", LocalDateTime.now())
                .forEach(benefit -> {
                    benefit.setStatus("EXPIRED");
                    unlockedBenefitRepository.save(benefit);
                });
    }

    public List<UnlockedBenefit> getActiveByUser(String userId) {
        return unlockedBenefitRepository.findByUserIdAndStatusOrderByUnlockedAtDesc(userId, "ACTIVE");
    }

    public List<UnlockedBenefit> getHistoryByUser(String userId) {
        return unlockedBenefitRepository.findByUserIdOrderByUnlockedAtDesc(userId);
    }

    private String writeJson(Object value) {
        if (value == null) {
            return null;
        }
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException e) {
            throw new IllegalArgumentException(e);
        }
    }
}
