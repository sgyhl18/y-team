package com.hgi.healtharchive.domain.ruleexec;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface BusinessIdempotencyRepository extends JpaRepository<BusinessIdempotencyRecord, Long> {
    Optional<BusinessIdempotencyRecord> findByDomainTypeAndBusinessKeyAndKeyVersion(
            String domainType, String businessKey, Integer keyVersion);
    List<BusinessIdempotencyRecord> findByTargetRefOrderByUpdatedAtDesc(String targetRef);
    List<BusinessIdempotencyRecord> findByTargetRefAndDomainTypeOrderByUpdatedAtDesc(String targetRef, String domainType);
    List<BusinessIdempotencyRecord> findBySourceTraceIdOrderByUpdatedAtDesc(Long sourceTraceId);
    List<BusinessIdempotencyRecord> findByTargetRefAndDomainTypeAndSourceTraceIdOrderByUpdatedAtDesc(
            String targetRef, String domainType, Long sourceTraceId);
}
