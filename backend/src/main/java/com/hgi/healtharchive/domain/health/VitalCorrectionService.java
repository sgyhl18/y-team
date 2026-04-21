package com.hgi.healtharchive.domain.health;

import com.hgi.healtharchive.infrastructure.event.DomainEvent;
import lombok.RequiredArgsConstructor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

@Service
@RequiredArgsConstructor
public class VitalCorrectionService {

    private final VitalMeasurementRepository vitalMeasurementRepository;
    private final VitalCorrectionLogRepository vitalCorrectionLogRepository;
    private final ApplicationEventPublisher eventPublisher;

    @Transactional
    public VitalCorrectionLog correctVital(Long vitalId,
                                           BigDecimal value1,
                                           BigDecimal value2,
                                           String reason,
                                           String correctorId,
                                           String correctorRole) {
        if (reason == null || reason.isBlank()) {
            throw new IllegalArgumentException("更正原因必填");
        }
        VitalMeasurement vital = vitalMeasurementRepository.findById(vitalId)
                .orElseThrow(() -> new IllegalArgumentException("Vital not found: " + vitalId));
        if (vital.getRecorderId() != null
                && !vital.getRecorderId().equals(correctorId)
                && !"SENIOR_DOCTOR".equals(correctorRole)) {
            throw new IllegalStateException("只有原录入医生或上级医师可更正");
        }

        VitalCorrectionLog log = vitalCorrectionLogRepository.save(VitalCorrectionLog.builder()
                .vitalId(vitalId)
                .correctionType("AMENDMENT")
                .originalValue1(vital.getValue1())
                .originalValue2(vital.getValue2())
                .correctedValue1(value1)
                .correctedValue2(value2)
                .reason(reason)
                .correctorId(correctorId)
                .correctorRole(correctorRole == null ? "RECORDING_DOCTOR" : correctorRole)
                .build());

        vital.setValue1(value1);
        vital.setValue2(value2);
        vital.setCorrectionVersion((vital.getCorrectionVersion() == null ? 0 : vital.getCorrectionVersion()) + 1);
        vital.setIsCorrected(true);
        vitalMeasurementRepository.save(vital);

        eventPublisher.publishEvent(new VitalCorrectedEvent(vital.getPersonaKey(), "VITAL_CORRECTED", null, vitalId));
        return log;
    }

    public List<VitalCorrectionLog> getCorrectionHistory(Long vitalId) {
        return vitalCorrectionLogRepository.findByVitalIdOrderByCreatedAtAsc(vitalId);
    }

    public static class VitalCorrectedEvent extends DomainEvent {
        private final Long vitalId;

        public VitalCorrectedEvent(String personaKey, String triggerSource, String chainId, Long vitalId) {
            super(personaKey, triggerSource, chainId);
            this.vitalId = vitalId;
        }

        public Long getVitalId() {
            return vitalId;
        }
    }
}

