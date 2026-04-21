package com.hgi.healtharchive.domain.followup;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface ReminderDeliveryLogRepository extends JpaRepository<ReminderDeliveryLog, Long> {
    List<ReminderDeliveryLog> findByChannelAndSentAtBeforeAndAcknowledgedAtIsNull(String channel, LocalDateTime sentAt);
    Optional<ReminderDeliveryLog> findTopByTaskIdAndChannelOrderBySentAtDesc(Long taskId, String channel);
    long countByTaskId(Long taskId);
}
