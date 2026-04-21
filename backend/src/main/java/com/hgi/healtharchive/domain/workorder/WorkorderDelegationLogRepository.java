package com.hgi.healtharchive.domain.workorder;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface WorkorderDelegationLogRepository extends JpaRepository<WorkorderDelegationLog, Long> {
    @Query("select l from WorkorderDelegationLog l where l.workorderId = :workorderId order by l.createdAt asc, l.id asc")
    List<WorkorderDelegationLog> findHistoryChain(@Param("workorderId") Long workorderId);
}
