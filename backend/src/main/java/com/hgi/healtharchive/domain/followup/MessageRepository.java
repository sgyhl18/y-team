package com.hgi.healtharchive.domain.followup;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface MessageRepository extends JpaRepository<Message, Long> {
    List<Message> findByConversationKeyOrderByCreatedAtAsc(String conversationKey);

    @Query(value = """
        SELECT m.* FROM messages m
        WHERE m.conversation_key LIKE CONCAT(:doctorKey, ':%')
          AND m.id = (
            SELECT m2.id
            FROM messages m2
            WHERE m2.conversation_key = m.conversation_key
            ORDER BY m2.created_at DESC, m2.id DESC
            LIMIT 1
          )
        ORDER BY m.created_at DESC, m.id DESC
        """, nativeQuery = true)
    List<Message> findLatestPerConversation(@Param("doctorKey") String doctorKey);

    @Query(value = """
        SELECT m.* FROM messages m
        WHERE m.conversation_key = :conversationKey
        ORDER BY m.created_at DESC, m.id DESC
        LIMIT 1
        """, nativeQuery = true)
    Message findLatestByConversationKey(@Param("conversationKey") String conversationKey);

    long countByReceiverKeyAndStatus(String receiverKey, String status);

    long countByConversationKeyAndReceiverKeyAndStatus(String conversationKey, String receiverKey, String status);
}
