package com.hgi.healtharchive.domain.agent;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDateTime;

@Entity
@Table(name = "decision_feedback")
@Data
public class DecisionFeedback {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "decision_type", nullable = false)
    private String decisionType;

    @Column(name = "decision_id", nullable = false)
    private String decisionId;

    @Column(name = "persona_key")
    private String personaKey;

    @Column(name = "actor_key", nullable = false)
    private String actorKey;

    @Column(name = "actor_role", nullable = false)
    private String actorRole;

    @Column(name = "strategy_code")
    private String strategyCode;

    @Column(name = "agent_suggestion")
    private String agentSuggestion;

    @Column(name = "actual_decision", nullable = false)
    private String actualDecision;

    private Boolean accepted;

    @Column(name = "rejection_reason")
    private String rejectionReason;

    @Column(name = "decided_at")
    private LocalDateTime decidedAt;
}
