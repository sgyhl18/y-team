package com.hgi.healtharchive.domain.resident;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.List;

public interface ResidentSettlementRepository extends JpaRepository<ResidentSettlement, Long> {
    List<ResidentSettlement> findByPersonaKeyOrderBySetlTimeDesc(String personaKey);

    @Query("SELECT COALESCE(SUM(r.cashPay), 0) FROM ResidentSettlement r WHERE r.personaKey = :personaKey AND YEAR(r.setlTime) = (SELECT COALESCE(MAX(YEAR(r2.setlTime)), YEAR(CURRENT_DATE)) FROM ResidentSettlement r2 WHERE r2.personaKey = :personaKey)")
    BigDecimal sumCashPayLatestYear(@Param("personaKey") String personaKey);
}
