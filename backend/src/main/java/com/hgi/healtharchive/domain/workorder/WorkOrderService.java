package com.hgi.healtharchive.domain.workorder;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hgi.healtharchive.common.PageUtil;
import com.hgi.healtharchive.domain.audit.HealthEventLogService;
import com.hgi.healtharchive.domain.audit.HealthEventType;
import com.hgi.healtharchive.domain.followup.SystemNotificationService;
import com.hgi.healtharchive.domain.profile.HealthProfile;
import com.hgi.healtharchive.domain.profile.HealthProfileRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class WorkOrderService {

    private static final Map<WorkOrderStatus, EnumSet<WorkOrderStatus>> ALLOWED_TRANSITIONS = new EnumMap<>(WorkOrderStatus.class);

    static {
        ALLOWED_TRANSITIONS.put(WorkOrderStatus.PENDING_ACCEPT, EnumSet.of(WorkOrderStatus.IN_PROGRESS, WorkOrderStatus.CLOSED));
        ALLOWED_TRANSITIONS.put(WorkOrderStatus.IN_PROGRESS, EnumSet.of(WorkOrderStatus.PENDING_QC, WorkOrderStatus.CLOSED));
        ALLOWED_TRANSITIONS.put(WorkOrderStatus.PENDING_QC, EnumSet.of(WorkOrderStatus.DONE, WorkOrderStatus.REJECTED));
        ALLOWED_TRANSITIONS.put(WorkOrderStatus.DONE, EnumSet.noneOf(WorkOrderStatus.class));
        ALLOWED_TRANSITIONS.put(WorkOrderStatus.REJECTED, EnumSet.noneOf(WorkOrderStatus.class));
        ALLOWED_TRANSITIONS.put(WorkOrderStatus.CLOSED, EnumSet.noneOf(WorkOrderStatus.class));
    }

    private final WorkOrderRepository workOrderRepository;
    private final WorkOrderLogRepository workOrderLogRepository;
    private final HealthProfileRepository healthProfileRepository;
    private final ObjectMapper objectMapper;
    private final SystemNotificationService notificationService;
    private final HealthEventLogService healthEventLogService;
    private final WorkorderDelegationLogRepository delegationLogRepository;

    @Transactional
    public WorkOrderDto submit(String personaKey, WorkOrderRequest req) {
        String year = LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy"));
        String seq = String.format("%04d", (int)(Math.random() * 9000) + 1000);
        String orderNo = "WO-" + year + "-" + seq;

        String materialsJson = "[]";
        if (req.getMaterials() != null && !req.getMaterials().isEmpty()) {
            try {
                materialsJson = objectMapper.writeValueAsString(req.getMaterials());
            } catch (JsonProcessingException ignored) {}
        }

        WorkOrder wo = WorkOrder.builder()
                .orderNo(orderNo)
                .personaKey(personaKey)
                .type(WorkOrderType.valueOf(req.getType()))
                .title(req.getTitle())
                .status(WorkOrderStatus.PENDING_ACCEPT)
                .materialsJson(materialsJson)
                .build();
        wo = workOrderRepository.save(wo);

        workOrderLogRepository.save(WorkOrderLog.builder()
                .workOrderId(wo.getId())
                .operator("系统")
                .action("工单创建")
                .note("参保人自主提交")
                .build());

        recordWorkOrderCreated(wo, personaKey, "参保人自主提交");

        return toDto(wo, List.of());
    }

    @Transactional
    public WorkOrderDto createIncidentOrder(Long incidentId, String clientName, String incidentType) {
        String orderNo = "WO-INC-" + incidentId;
        // Prefer the primary li_* demo household before falling back to any same-name persona.
        String personaKey = healthProfileRepository
                .findFirstByNameAndPersonaKeyStartingWithOrderByIdAsc(clientName, "li_")
                .or(() -> healthProfileRepository.findFirstByNameOrderByIdAsc(clientName))
                .map(HealthProfile::getPersonaKey)
                .orElse(null);
        WorkOrder wo = WorkOrder.builder()
                .orderNo(orderNo)
                .personaKey(personaKey)
                .type(WorkOrderType.incident)
                .title("事件报告：" + incidentType + " · " + clientName)
                .status(WorkOrderStatus.PENDING_ACCEPT)
                .materialsJson("{\"incidentId\":" + incidentId + "}")
                .build();
        wo = workOrderRepository.save(wo);

        workOrderLogRepository.save(WorkOrderLog.builder()
                .workOrderId(wo.getId())
                .operator("系统")
                .action("事件工单创建")
                .note("照护师提交事件报告")
                .build());

        if (personaKey != null && !personaKey.isBlank()) {
            String patientName = notificationService.getPatientName(personaKey);
            notificationService.notify(personaKey, "照护师已为您提交事件报告，工单" + wo.getOrderNo() + "已创建");
            notificationService.notifyDoctor(personaKey,
                    patientName + "发生" + incidentType + "事件，工单" + wo.getOrderNo() + "已创建，请关注");
            notificationService.notify("admin:default",
                    "事件工单" + wo.getOrderNo() + "已创建：" + incidentType + "·" + clientName);
        }

        recordWorkOrderCreated(wo, "system", "事件报告自动建单");

        List<WorkOrderLog> logs = workOrderLogRepository.findByWorkOrderIdOrderByCreatedAtAsc(wo.getId());
        return toDto(wo, logs);
    }

    public List<WorkOrderDto> getByPersona(String personaKey) {
        return workOrderRepository.findByPersonaKeyOrderBySubmittedAtDesc(personaKey)
                .stream().map(wo -> {
                    List<WorkOrderLog> logs = workOrderLogRepository
                            .findByWorkOrderIdOrderByCreatedAtAsc(wo.getId());
                    return toDto(wo, logs);
                }).collect(Collectors.toList());
    }

    public Page<WorkOrderDto> getAll(String type, String status, int page, int size, String dateRange) {
        boolean hasType   = type   != null && !type.isBlank();
        boolean hasStatus = status != null && !status.isBlank();
        boolean allRange = "all".equalsIgnoreCase(dateRange);
        Pageable pageable = PageUtil.ofAdmin(page, size, "submittedAt", Sort.Direction.DESC);
        LocalDateTime from = LocalDateTime.now().minusDays(90);
        Page<WorkOrder> result;

        if (hasType && hasStatus) {
            WorkOrderType workOrderType = WorkOrderType.valueOf(type);
            WorkOrderStatus workOrderStatus = WorkOrderStatus.valueOf(status);
            result = allRange
                    ? workOrderRepository.findByTypeAndStatusOrderBySubmittedAtDesc(workOrderType, workOrderStatus, pageable)
                    : workOrderRepository.findByTypeAndStatusAndSubmittedAtGreaterThanEqualOrderBySubmittedAtDesc(
                            workOrderType, workOrderStatus, from, pageable);
        } else if (hasType) {
            WorkOrderType workOrderType = WorkOrderType.valueOf(type);
            result = allRange
                    ? workOrderRepository.findByTypeOrderBySubmittedAtDesc(workOrderType, pageable)
                    : workOrderRepository.findByTypeAndSubmittedAtGreaterThanEqualOrderBySubmittedAtDesc(workOrderType, from, pageable);
        } else if (hasStatus) {
            WorkOrderStatus workOrderStatus = WorkOrderStatus.valueOf(status);
            result = allRange
                    ? workOrderRepository.findByStatusOrderBySubmittedAtDesc(workOrderStatus, pageable)
                    : workOrderRepository.findByStatusAndSubmittedAtGreaterThanEqualOrderBySubmittedAtDesc(workOrderStatus, from, pageable);
        } else {
            result = allRange
                    ? workOrderRepository.findAll(pageable)
                    : workOrderRepository.findBySubmittedAtGreaterThanEqualOrderBySubmittedAtDesc(from, pageable);
        }

        return result.map(wo -> {
            List<WorkOrderLog> logs = workOrderLogRepository
                    .findByWorkOrderIdOrderByCreatedAtAsc(wo.getId());
            return toDto(wo, logs);
        });
    }

    public List<WorkOrderDto> getAll(String type, String status) {
        return getAll(type, status, 1, 100, "all").getContent();
    }

    public Map<String, Object> getSummary(String dateRange) {
        boolean allRange = "all".equalsIgnoreCase(dateRange);
        LocalDateTime from = LocalDateTime.now().minusDays(90);
        long total = allRange ? workOrderRepository.count() : workOrderRepository.countBySubmittedAtGreaterThanEqual(from);
        long pending = allRange
                ? workOrderRepository.countByStatus(WorkOrderStatus.PENDING_ACCEPT)
                : workOrderRepository.countBySubmittedAtGreaterThanEqualAndStatus(from, WorkOrderStatus.PENDING_ACCEPT);
        long inProgress = allRange
                ? workOrderRepository.countByStatus(WorkOrderStatus.IN_PROGRESS)
                : workOrderRepository.countBySubmittedAtGreaterThanEqualAndStatus(from, WorkOrderStatus.IN_PROGRESS);
        long closed = allRange
                ? workOrderRepository.countByStatus(WorkOrderStatus.CLOSED)
                : workOrderRepository.countBySubmittedAtGreaterThanEqualAndStatus(from, WorkOrderStatus.CLOSED);

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("total", total);
        summary.put("pendingCount", pending);
        summary.put("inProgressCount", inProgress);
        summary.put("closedCount", closed);
        summary.put("dateRange", allRange ? "all" : "90d");
        return summary;
    }

    @Transactional
    public WorkOrderDto transition(Long id, String newStatus, String note, String operator) {
        WorkOrder wo = workOrderRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("WorkOrder not found: " + id));
        String oldStatus = wo.getStatus() != null ? wo.getStatus().name() : null;
        wo.setStatus(WorkOrderStatus.valueOf(newStatus));
        workOrderRepository.save(wo);

        String actionLabel = switch (newStatus) {
            case "reviewing" -> "开始审核";
            case "approved"  -> "审核通过";
            case "rejected"  -> "已驳回";
            case "notified"  -> "已告知参保人";
            default          -> newStatus;
        };

        workOrderLogRepository.save(WorkOrderLog.builder()
                .workOrderId(id)
                .operator(operator != null && !operator.isBlank() ? operator : "管理员")
                .action(actionLabel)
                .note(note)
                .build());

        sendTransitionNotification(wo, oldStatus, newStatus);
        if (isResolvedStatus(newStatus)) {
            recordWorkOrderResolved(wo, operator, newStatus, note);
        }

        List<WorkOrderLog> logs = workOrderLogRepository.findByWorkOrderIdOrderByCreatedAtAsc(id);
        return toDto(wo, logs);
    }

    @Transactional
    public WorkOrderDto patch(Long id, String newStatus, String note, String operator) {
        WorkOrder wo = workOrderRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("WorkOrder not found: " + id));
        WorkOrderStatus current = canonicalize(wo.getStatus());
        WorkOrderStatus target = parseModernStatus(newStatus);

        if (!ALLOWED_TRANSITIONS.getOrDefault(current, EnumSet.noneOf(WorkOrderStatus.class)).contains(target)) {
            throw new IllegalArgumentException("非法状态变更: " + current + " → " + target);
        }

        wo.setStatus(target);
        workOrderRepository.save(wo);

        workOrderLogRepository.save(WorkOrderLog.builder()
                .workOrderId(id)
                .operator(operator != null && !operator.isBlank() ? operator : "管理员")
                .action(actionLabel(target))
                .note(note)
                .build());

        sendTransitionNotification(wo, current.name(), target.name());
        if (isResolvedStatus(target.name())) {
            recordWorkOrderResolved(wo, operator, target.name(), note);
        }

        List<WorkOrderLog> logs = workOrderLogRepository.findByWorkOrderIdOrderByCreatedAtAsc(id);
        return toDto(wo, logs);
    }

    private void sendTransitionNotification(WorkOrder wo, String oldStatus, String newStatus) {
        if (newStatus == null) {
            return;
        }
        if (wo.getPersonaKey() == null || wo.getPersonaKey().isBlank()) {
            return;
        }

        String title = switch (newStatus) {
            case "PENDING_ACCEPT" -> "您的工单已创建";
            case "IN_PROGRESS" -> "您的工单正在处理中";
            case "PENDING_QC" -> "您的工单已提交质控审核";
            case "DONE" -> "您的工单已处理完成";
            case "REJECTED" -> "您的工单已被驳回";
            case "CLOSED" -> "您的工单已关闭";
            case "reviewing" -> "您的工单正在审核中";
            case "approved" -> "您的工单已审核通过";
            case "rejected" -> "您的工单已被驳回";
            case "notified" -> "您的工单处理结果已通知";
            default -> null;
        };
        if (title == null) {
            return;
        }

        notificationService.notify(wo.getPersonaKey(), title + "：" + wo.getTitle());
    }

    private WorkOrderStatus canonicalize(WorkOrderStatus status) {
        if (status == null) {
            return WorkOrderStatus.PENDING_ACCEPT;
        }
        return switch (status) {
            case pending -> WorkOrderStatus.PENDING_ACCEPT;
            case reviewing -> WorkOrderStatus.IN_PROGRESS;
            case approved -> WorkOrderStatus.DONE;
            case rejected -> WorkOrderStatus.REJECTED;
            case notified -> WorkOrderStatus.CLOSED;
            default -> status;
        };
    }

    private WorkOrderStatus parseModernStatus(String rawStatus) {
        if (rawStatus == null || rawStatus.isBlank()) {
            throw new IllegalArgumentException("状态不能为空");
        }
        return switch (rawStatus) {
            case "NEW", "PENDING_ACCEPT" -> WorkOrderStatus.PENDING_ACCEPT;
            case "IN_PROGRESS" -> WorkOrderStatus.IN_PROGRESS;
            case "PENDING_QC" -> WorkOrderStatus.PENDING_QC;
            case "COMPLETED", "DONE" -> WorkOrderStatus.DONE;
            case "CANCELLED", "CLOSED" -> WorkOrderStatus.CLOSED;
            case "REJECTED" -> WorkOrderStatus.REJECTED;
            default -> throw new IllegalArgumentException("未知工单状态: " + rawStatus);
        };
    }

    private String actionLabel(WorkOrderStatus status) {
        return switch (status) {
            case PENDING_ACCEPT -> "工单创建";
            case IN_PROGRESS -> "开始处理";
            case PENDING_QC -> "提交质控";
            case DONE -> "工单完成";
            case REJECTED -> "工单驳回";
            case CLOSED -> "工单关闭";
            default -> status.name();
        };
    }

    private boolean isResolvedStatus(String status) {
        return "DONE".equals(status) || "CLOSED".equals(status) || "approved".equals(status) || "notified".equals(status);
    }

    private void recordWorkOrderCreated(WorkOrder workOrder, String actorKey, String origin) {
        Map<String, Object> context = new LinkedHashMap<>();
        context.put("workorderId", workOrder.getId());
        context.put("category", workOrder.getType() != null ? workOrder.getType().name() : null);
        context.put("priority", workOrder.getStatus() != null ? workOrder.getStatus().name() : null);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("status", workOrder.getStatus() != null ? workOrder.getStatus().name() : null);
        result.put("origin", origin);
        healthEventLogService.logAgentEvent(
                workOrder.getPersonaKey(),
                HealthEventType.WORKORDER_CREATED,
                "workorder",
                workOrder.getId() != null ? String.valueOf(workOrder.getId()) : null,
                actorKey,
                "work_order",
                workOrder.getId() != null ? String.valueOf(workOrder.getId()) : null,
                "工单已创建",
                context,
                result,
                null
        );
    }

    private void recordWorkOrderResolved(WorkOrder workOrder, String actorKey, String resolution, String note) {
        Map<String, Object> context = new LinkedHashMap<>();
        context.put("workorderId", workOrder.getId());
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("resolution", resolution);
        result.put("note", note);
        result.put("resolvedAt", LocalDateTime.now().toString());
        healthEventLogService.logAgentEvent(
                workOrder.getPersonaKey(),
                HealthEventType.WORKORDER_RESOLVED,
                "workorder",
                workOrder.getId() != null ? String.valueOf(workOrder.getId()) : null,
                actorKey != null && !actorKey.isBlank() ? actorKey : "system",
                "work_order",
                workOrder.getId() != null ? String.valueOf(workOrder.getId()) : null,
                "工单已结案",
                context,
                result,
                null
        );
    }

    private WorkOrderDto toDto(WorkOrder wo, List<WorkOrderLog> logs) {
        String personaName = healthProfileRepository.findByPersonaKey(wo.getPersonaKey())
                .map(HealthProfile::getName).orElse(wo.getPersonaKey());
        String phone = healthProfileRepository.findByPersonaKey(wo.getPersonaKey())
                .map(p -> p.getPhone() != null ? p.getPhone() : "---").orElse("---");
        List<WorkOrderDto.WorkorderDelegationLogDto> delegationHistory = delegationLogRepository.findHistoryChain(wo.getId()).stream()
                .map(l -> WorkOrderDto.WorkorderDelegationLogDto.builder()
                        .id(l.getId())
                        .fromAssignee(l.getFromAssignee())
                        .toAssignee(l.getToAssignee())
                        .mode(l.getMode())
                        .reason(l.getReason())
                        .operatorId(l.getOperatorId())
                        .hopNumber(l.getHopNumber())
                        .createdAt(l.getCreatedAt())
                        .build())
                .collect(Collectors.toList());

        return WorkOrderDto.builder()
                .id(wo.getId())
                .orderNo(wo.getOrderNo())
                .personaKey(wo.getPersonaKey())
                .personaName(personaName)
                .phone(phone)
                .type(wo.getType().name())
                .title(wo.getTitle())
                .status(wo.getStatus().name())
                .assigneeId(wo.getAssigneeId())
                .currentHopCount(wo.getCurrentHopCount())
                .materialsJson(wo.getMaterialsJson())
                .submittedAt(wo.getSubmittedAt())
                .delegationHistory(delegationHistory)
                .logs(logs.stream().map(l -> WorkOrderDto.LogDto.builder()
                        .operator(l.getOperator())
                        .action(l.getAction())
                        .note(l.getNote())
                        .createdAt(l.getCreatedAt())
                        .build()).collect(Collectors.toList()))
                .build();
    }
}
