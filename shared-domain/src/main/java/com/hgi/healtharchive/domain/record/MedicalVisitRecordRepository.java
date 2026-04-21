package com.hgi.healtharchive.domain.record;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public interface MedicalVisitRecordRepository extends JpaRepository<MedicalVisitRecord, Long> {
    List<MedicalVisitRecord> findByPersonaKeyOrderByVisitDateDesc(String personaKey);
    Page<MedicalVisitRecord> findByPersonaKeyOrderByVisitDateDesc(String personaKey, Pageable pageable);

    @Query("SELECT COALESCE(SUM(r.totalCost),0) FROM MedicalVisitRecord r WHERE r.personaKey=:key AND r.visitDate >= :from")
    BigDecimal sumTotalByPersonaKeyAndDateAfter(@Param("key") String key, @Param("from") LocalDate from);

    @Query("SELECT COALESCE(SUM(r.poolPaid),0) FROM MedicalVisitRecord r WHERE r.personaKey=:key AND r.visitDate >= :from")
    BigDecimal sumPoolByPersonaKeyAndDateAfter(@Param("key") String key, @Param("from") LocalDate from);

    @Query("SELECT COALESCE(SUM(r.accountPaid),0) FROM MedicalVisitRecord r WHERE r.personaKey=:key AND r.visitDate >= :from")
    BigDecimal sumAccountByPersonaKeyAndDateAfter(@Param("key") String key, @Param("from") LocalDate from);

    @Query("SELECT COALESCE(SUM(r.cashPaid),0) FROM MedicalVisitRecord r WHERE r.personaKey=:key AND r.visitDate >= :from")
    BigDecimal sumCashByPersonaKeyAndDateAfter(@Param("key") String key, @Param("from") LocalDate from);

    List<MedicalVisitRecord> findByPersonaKeyAndVisitDateAfterOrderByVisitDateDesc(String personaKey, LocalDate after);
}
