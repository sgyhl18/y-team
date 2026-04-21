package com.hgi.healtharchive.domain.resident;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ResidentSettlementDetailRepository extends JpaRepository<ResidentSettlementDetail, Long> {
    List<ResidentSettlementDetail> findByMdtrtIdIn(List<String> mdtrtIds);
    List<ResidentSettlementDetail> findByMdtrtId(String mdtrtId);
}
