package com.hgi.healtharchive.domain.workorder;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface WorkOrderLogRepository extends JpaRepository<WorkOrderLog, Long> {
    List<WorkOrderLog> findByWorkOrderIdOrderByCreatedAtAsc(Long workOrderId);
}
