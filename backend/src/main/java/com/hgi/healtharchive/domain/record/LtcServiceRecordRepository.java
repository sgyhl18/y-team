package com.hgi.healtharchive.domain.record;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.math.BigDecimal;
import java.util.List;

public interface LtcServiceRecordRepository extends JpaRepository<LtcServiceRecord, Long> {
    List<LtcServiceRecord> findByPersonaKeyOrderByServiceDateDesc(String personaKey);
    Page<LtcServiceRecord> findAllByOrderByServiceDateDesc(Pageable pageable);
    Page<LtcServiceRecord> findByPersonaKeyOrderByServiceDateDesc(String personaKey, Pageable pageable);

    @Query("SELECT COALESCE(SUM(COALESCE(r.fundPaid, 0) + COALESCE(r.personalPaid, 0)), 0) FROM LtcServiceRecord r")
    BigDecimal sumTotalCareExpense();

    @Query("SELECT COALESCE(SUM(r.fundPaid), 0) FROM LtcServiceRecord r")
    BigDecimal sumLtcFundPayment();
}
