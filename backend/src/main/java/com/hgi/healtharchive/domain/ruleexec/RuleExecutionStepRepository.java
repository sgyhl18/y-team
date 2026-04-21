package com.hgi.healtharchive.domain.ruleexec;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface RuleExecutionStepRepository extends JpaRepository<RuleExecutionStep, Long> {
    List<RuleExecutionStep> findByTraceIdRefOrderByIdAsc(Long traceIdRef);
}
