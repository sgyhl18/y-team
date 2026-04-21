package com.hgi.healtharchive.domain.followup;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface AppMessageRepository extends JpaRepository<AppMessage, String> {

    Optional<AppMessage> findByRecipientKeyAndSenderAndTopicAndDedupDate(String recipientKey, String sender, String topic, LocalDate dedupDate);

    @Query("""
        select m from AppMessage m
        where m.recipientKey = :recipientKey
          and m.expiresAt > :now
          and (:unreadOnly = false or m.readAt is null)
        order by m.createdAt desc
        """)
    List<AppMessage> findActiveMessages(@Param("recipientKey") String recipientKey,
                                        @Param("now") LocalDateTime now,
                                        @Param("unreadOnly") boolean unreadOnly);

    @Modifying
    @Query("""
        update AppMessage m
        set m.readAt = :readAt
        where m.id = :id
          and m.recipientKey = :recipientKey
        """)
    int markRead(@Param("recipientKey") String recipientKey,
                 @Param("id") String id,
                 @Param("readAt") LocalDateTime readAt);
}
