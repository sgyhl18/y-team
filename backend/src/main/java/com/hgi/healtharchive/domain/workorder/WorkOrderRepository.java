package com.hgi.healtharchive.domain.workorder;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.time.LocalDateTime;
import java.util.List;

public interface WorkOrderRepository extends JpaRepository<WorkOrder, Long> {
    List<WorkOrder> findByPersonaKeyOrderBySubmittedAtDesc(String personaKey);
    List<WorkOrder> findAllByOrderBySubmittedAtDesc();
    List<WorkOrder> findByTypeOrderBySubmittedAtDesc(WorkOrderType type);
    List<WorkOrder> findByStatusOrderBySubmittedAtDesc(WorkOrderStatus status);
    List<WorkOrder> findByTypeAndStatusOrderBySubmittedAtDesc(WorkOrderType type, WorkOrderStatus status);
    List<WorkOrder> findByAssigneeIdOrderBySubmittedAtDesc(String assigneeId);
    Page<WorkOrder> findBySubmittedAtGreaterThanEqualOrderBySubmittedAtDesc(LocalDateTime from, Pageable pageable);
    Page<WorkOrder> findByTypeAndSubmittedAtGreaterThanEqualOrderBySubmittedAtDesc(WorkOrderType type, LocalDateTime from, Pageable pageable);
    Page<WorkOrder> findByStatusAndSubmittedAtGreaterThanEqualOrderBySubmittedAtDesc(WorkOrderStatus status, LocalDateTime from, Pageable pageable);
    Page<WorkOrder> findByTypeAndStatusAndSubmittedAtGreaterThanEqualOrderBySubmittedAtDesc(
            WorkOrderType type, WorkOrderStatus status, LocalDateTime from, Pageable pageable);
    Page<WorkOrder> findByTypeOrderBySubmittedAtDesc(WorkOrderType type, Pageable pageable);
    Page<WorkOrder> findByStatusOrderBySubmittedAtDesc(WorkOrderStatus status, Pageable pageable);
    Page<WorkOrder> findByTypeAndStatusOrderBySubmittedAtDesc(WorkOrderType type, WorkOrderStatus status, Pageable pageable);
    long countBySubmittedAtGreaterThanEqual(LocalDateTime from);
    long countBySubmittedAtGreaterThanEqualAndStatus(LocalDateTime from, WorkOrderStatus status);
    long countByStatus(WorkOrderStatus status);
}
