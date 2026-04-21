package com.hgi.healtharchive.domain.workorder;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;

@Service
@RequiredArgsConstructor
public class WorkorderDelegationService {

    private static final int MAX_HOP_COUNT = 3;

    private final WorkOrderRepository workOrderRepository;
    private final WorkorderDelegationLogRepository delegationLogRepository;

    @Transactional
    public WorkorderDelegationLog delegate(Long workorderId,
                                           String toAssignee,
                                           String mode,
                                           String reason,
                                           String operatorId) {
        WorkOrder workOrder = workOrderRepository.findById(workorderId)
                .orElseThrow(() -> new IllegalArgumentException("WorkOrder not found: " + workorderId));
        int currentHop = workOrder.getCurrentHopCount() == null ? 0 : workOrder.getCurrentHopCount();
        int nextHop = currentHop + 1;
        if (nextHop > MAX_HOP_COUNT) {
            throw new IllegalStateException("WORKORDER_DELEGATION_HOP_LIMIT");
        }
        String fromAssignee = workOrder.getAssigneeId();
        workOrder.setAssigneeId(toAssignee);
        workOrder.setCurrentHopCount(nextHop);
        workOrderRepository.save(workOrder);

        return delegationLogRepository.saveAndFlush(WorkorderDelegationLog.builder()
                .workorderId(workorderId)
                .fromAssignee(fromAssignee)
                .toAssignee(toAssignee)
                .mode(mode == null || mode.isBlank() ? "delegate" : mode)
                .reason(reason)
                .operatorId(operatorId == null || operatorId.isBlank() ? "system" : operatorId)
                .hopNumber(nextHop)
                .build());
    }

    public List<WorkorderDelegationLog> getHistory(Long workorderId) {
        List<WorkorderDelegationLog> history = delegationLogRepository.findHistoryChain(workorderId);
        if (!history.isEmpty()) {
            return history;
        }
        return delegationLogRepository.findAll().stream()
                .filter(log -> workorderId.equals(log.getWorkorderId()))
                .sorted(Comparator.comparing(WorkorderDelegationLog::getCreatedAt).thenComparing(WorkorderDelegationLog::getId))
                .toList();
    }
}
