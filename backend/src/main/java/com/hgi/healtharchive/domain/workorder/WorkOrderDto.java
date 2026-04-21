package com.hgi.healtharchive.domain.workorder;

import lombok.Builder;
import lombok.Data;
import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
public class WorkOrderDto {
    private Long id;
    private String orderNo;
    private String personaKey;
    private String personaName;
    private String phone;
    private String type;
    private String title;
    private String status;
    private String assigneeId;
    private Integer currentHopCount;
    private String materialsJson;
    private LocalDateTime submittedAt;
    private List<WorkorderDelegationLogDto> delegationHistory;
    private List<LogDto> logs;

    @Data
    @Builder
    public static class LogDto {
        private String operator;
        private String action;
        private String note;
        private LocalDateTime createdAt;
    }

    @Data
    @Builder
    public static class WorkorderDelegationLogDto {
        private Long id;
        private String fromAssignee;
        private String toAssignee;
        private String mode;
        private String reason;
        private String operatorId;
        private Integer hopNumber;
        private LocalDateTime createdAt;
    }
}
