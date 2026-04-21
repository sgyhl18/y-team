package com.hgi.healtharchive.domain.appointment;

import com.hgi.healtharchive.domain.audit.HealthEventLogService;
import com.hgi.healtharchive.domain.audit.HealthEventType;
import com.hgi.healtharchive.domain.followup.Message;
import com.hgi.healtharchive.domain.followup.MessageRepository;
import com.hgi.healtharchive.domain.followup.SystemNotificationService;
import com.hgi.healtharchive.domain.task.ProfileTask;
import com.hgi.healtharchive.domain.task.ProfileTaskRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;

@Service
@RequiredArgsConstructor
public class AppointmentService {

    private final AppointmentRepository appointmentRepository;
    private final MessageRepository messageRepository;
    private final ProfileTaskRepository profileTaskRepository;
    private final SystemNotificationService notificationService;
    private final HealthEventLogService healthEventLogService;

    public Appointment create(String personaKey, AppointmentRequest req) {
        LocalDate apptDate = req.getAppointmentDate() != null ? req.getAppointmentDate() : LocalDate.now().plusDays(1);
        String apptTime = req.getAppointmentTime() != null ? req.getAppointmentTime() : "09:00";

        Appointment appt = new Appointment();
        appt.setPersonaKey(personaKey);
        appt.setHospitalName(req.getHospitalName() != null ? req.getHospitalName() : "待确认医院");
        appt.setDepartment(req.getDepartment() != null ? req.getDepartment() : "全科");
        appt.setAppointmentDate(apptDate);
        appt.setAppointmentTime(apptTime);
        appt.setPatientName(req.getPatientName() != null ? req.getPatientName() : personaKey);
        appt.setAppointmentType(req.getAppointmentType() != null ? req.getAppointmentType() : "FOLLOWUP");
        appt.setAppointmentTypeName(req.getAppointmentTypeName() != null ? req.getAppointmentTypeName() : "复诊预约");
        appt.setSourceType(req.getSourceType() != null ? req.getSourceType() : "self");
        appt.setStatus("confirmed");
        appt.setCreatedAt(LocalDateTime.now());
        appt.setAppointmentNo(generateNo(apptDate));
        Appointment saved = appointmentRepository.save(appt);

        if (personaKey != null && !personaKey.isBlank()) {
            Message message = new Message();
            message.setConversationKey("system:" + personaKey);
            message.setSenderType("SYSTEM");
            message.setSenderKey("system");
            message.setReceiverKey(personaKey);
            message.setMessageType("SYSTEM");
            message.setContent("您有一个预约："
                    + (appt.getHospitalName() != null ? appt.getHospitalName() : "医疗机构")
                    + " " + appt.getDepartment() + "，时间 " + apptDate + " " + apptTime);
            message.setStatus("SENT");
            message.setCreatedAt(LocalDateTime.now());
            messageRepository.save(message);

            ProfileTask task = new ProfileTask();
            task.setPersonaKey(personaKey);
            task.setTitle("预约提醒：" + appt.getHospitalName());
            task.setDescription(appt.getDepartment() + "，" + apptDate + " " + apptTime);
            task.setHgiBoost(1);
            task.setPriority("normal");
            task.setActionType("appointment_reminder");
            task.setActionLabel("查看预约");
            task.setCompleted(false);
            task.setSourceType("appointment");
            task.setSourceId(saved.getId());
            task.setPathwayCode(saved.getAppointmentType());
            task.setSourceRuleCode(saved.getSourceType());
            profileTaskRepository.save(task);

            notificationService.notifyDoctor(
                    personaKey,
                    notificationService.getPatientName(personaKey) + "已预约"
                            + appt.getHospitalName() + appt.getDepartment()
                            + "（" + apptDate + " " + apptTime + "）");
        }

        Map<String, Object> context = new LinkedHashMap<>();
        context.put("appointmentId", saved.getId());
        context.put("appointmentType", saved.getAppointmentType());
        context.put("appointmentTypeName", saved.getAppointmentTypeName());
        context.put("sourceType", saved.getSourceType());
        context.put("hospitalName", saved.getHospitalName());
        context.put("department", saved.getDepartment());
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("scheduledAt", apptDate + "T" + apptTime);
        result.put("providerKey", saved.getHospitalName());
        result.put("status", saved.getStatus());
        healthEventLogService.logAgentEvent(
                personaKey,
                HealthEventType.APPOINTMENT_CREATED,
                "appointment",
                saved.getId() != null ? String.valueOf(saved.getId()) : null,
                personaKey,
                "appointment",
                saved.getId() != null ? String.valueOf(saved.getId()) : null,
                "预约已创建",
                context,
                result,
                null
        );

        return saved;
    }

    public List<Appointment> list(String personaKey) {
        return appointmentRepository.findByPersonaKeyOrderByCreatedAtDesc(personaKey);
    }

    private String generateNo(LocalDate date) {
        String dateStr = date.format(DateTimeFormatter.ofPattern("yyyyMMdd"));
        int seq = ThreadLocalRandom.current().nextInt(1, 999);
        return String.format("YPU-%s-%03d", dateStr, seq);
    }
}
