package com.hgi.healtharchive.domain.admin;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface AnnualPaymentParamsRepository extends JpaRepository<AnnualPaymentParams, Long> {
    Optional<AnnualPaymentParams> findByYearAndRegionKey(int year, String regionKey);
}
