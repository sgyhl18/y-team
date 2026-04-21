package com.hgi.healtharchive.domain.hgi;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

public interface AnnualInsuranceStatRepository extends JpaRepository<AnnualInsuranceStat, Long> {

    Optional<AnnualInsuranceStat> findTopByPersonaKeyOrderByStatYearDesc(String personaKey);

    Optional<AnnualInsuranceStat> findByPersonaKeyAndStatYear(String personaKey, Integer statYear);

    List<AnnualInsuranceStat> findByPersonaKeyOrderByStatYearDesc(String personaKey);

    @Query("SELECT COALESCE(SUM(COALESCE(a.poolPaid, 0) + COALESCE(a.accountPaid, 0) + COALESCE(a.commercialPaid, 0) + COALESCE(a.cashPaid, 0)), 0) FROM AnnualInsuranceStat a")
    BigDecimal sumTotalExpense();

    @Query("SELECT COALESCE(SUM(a.poolPaid), 0) FROM AnnualInsuranceStat a")
    BigDecimal sumFundPayment();

    @Query("SELECT COALESCE(SUM(a.cashPaid), 0) FROM AnnualInsuranceStat a")
    BigDecimal sumPersonalExpense();

    @Query("SELECT COUNT(a) FROM AnnualInsuranceStat a WHERE COALESCE(a.oopAbovePi, 0) > 0")
    long countHighCostPatients();
}
