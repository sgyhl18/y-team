package com.hgi.healtharchive.domain.followup;

import com.hgi.healtharchive.infrastructure.event.CareGapStatusChangedEvent;
import com.hgi.healtharchive.infrastructure.event.PathwayStageChangedEvent;
import com.hgi.healtharchive.infrastructure.push.PushNotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.util.Map;

@Component
@RequiredArgsConstructor
public class NotificationEventListener {

    private final SystemNotificationService notificationService;
    private final PushNotificationService pushNotificationService;

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onCareGapStatusChanged(CareGapStatusChangedEvent event) {
        if (!"CLOSED".equals(event.getNewStatus())) {
            return;
        }
        String patientName = notificationService.getPatientName(event.getPersonaKey());
        String gapType = event.getTaskSemanticType() != null && !event.getTaskSemanticType().isBlank()
                ? event.getTaskSemanticType()
                : "照护缺口";
        String taskTitle = event.getTaskTitle() != null ? event.getTaskTitle() : gapType;
        String doctorKey = event.getDoctorKey();
        if (doctorKey == null || doctorKey.isBlank()) {
            doctorKey = notificationService.resolveDoctor(event.getPersonaKey());
        }
        if (doctorKey == null || doctorKey.isBlank()) {
            return;
        }
        Message message = notificationService.notifyAndGet(
                doctorKey,
                patientName + "已完成「" + taskTitle + "」（" + gapType + "），照护缺口已关闭"
        );
        pushIfPresent(doctorKey, message);
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onPathwayChanged(PathwayStageChangedEvent event) {
        String patientName = notificationService.getPatientName(event.getPersonaKey());
        String doctorKey = notificationService.resolveDoctor(event.getPersonaKey());
        if (doctorKey != null && !doctorKey.isBlank()) {
            Message doctorMessage = notificationService.notifyAndGet(
                    doctorKey,
                    patientName + "的" + event.getPathwayName() + "已推进至「" + event.getNewStageName() + "」"
            );
            pushIfPresent(doctorKey, doctorMessage);
        }
        Message patientMessage = notificationService.notifyAndGet(
                event.getPersonaKey(),
                event.getPathwayName() + "健康管理阶段更新为「" + event.getNewStageName() + "」"
        );
        pushIfPresent(event.getPersonaKey(), patientMessage);
    }

    private void pushIfPresent(String receiverKey, Message message) {
        if (message == null) {
            return;
        }
        Map<String, Object> payload = notificationService.pushPayload(message);
        if (!payload.isEmpty()) {
            pushNotificationService.pushToUser(receiverKey, payload);
        }
    }
}
