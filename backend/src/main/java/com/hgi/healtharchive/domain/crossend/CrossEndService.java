package com.hgi.healtharchive.domain.crossend;

import com.hgi.healtharchive.domain.referralcenter.FastTrackRoutingService;
import com.hgi.healtharchive.domain.referralcenter.ReferralStatus;
import com.hgi.healtharchive.domain.referralcenter.ServiceDirectory;
import com.hgi.healtharchive.domain.followup.FollowupTask;
import com.hgi.healtharchive.domain.followup.FollowupTaskRepository;
import com.hgi.healtharchive.domain.followup.SystemNotificationService;
import com.hgi.healtharchive.domain.task.ProfileTask;
import com.hgi.healtharchive.domain.task.ProfileTaskRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ThreadLocalRandom;

@Service
@RequiredArgsConstructor
@Slf4j
public class CrossEndService {

    private final FollowupTaskRepository followupTaskRepo;
    private final ProfileTaskRepository profileTaskRepo;
    private final ReferralRepository referralRepo;
    private final ServiceCompletionRepository completionRepo;
    private final SystemNotificationService notificationService;
    private final FastTrackRoutingService fastTrackRoutingService;

    // ─── Followup dispatch ──────────────────────────────────────────────────

    public Map<String, Object> dispatchFollowup(String doctorKey, Map<String, Object> req) {
        String patientKey   = (String) req.get("patientKey");
        String visitType    = (String) req.get("visitType");
        String templateName = (String) req.get("templateName");
        String deadline     = (String) req.get("deadline");
        boolean pushToPatient = Boolean.TRUE.equals(req.get("pushToPatient"));
        String note         = (String) req.getOrDefault("note", null);

        FollowupTask task = new FollowupTask();
        task.setPatientKey(patientKey);
        task.setDoctorKey(doctorKey);
        task.setTaskNo(generateNo("F"));
        task.setTaskType("黄");
        task.setVisitType(visitType);
        task.setTemplateName(templateName);
        task.setDiseaseName(templateName);
        task.setTriggerSource("医生发起");
        task.setPushToPatient(pushToPatient);
        task.setCallNote(note);
        task.setDueDate(parseDate(deadline));
        task.setStatus("pending");
        task = followupTaskRepo.save(task);

        Long profileTaskId = null;
        if (pushToPatient) {
            ProfileTask pt = new ProfileTask();
            pt.setPersonaKey(patientKey);
            pt.setTitle(templateName != null ? templateName : "随访问卷");
            pt.setDescription("您的家医发起了随访，请配合完成问卷");
            pt.setHgiBoost(2);
            pt.setPriority("high");
            pt.setActionType("followup_questionnaire");
            pt.setActionLabel("去填写");
            pt.setCompleted(false);
            pt.setSourceType("doctor_followup");
            pt.setSourceId(task.getId());
            pt.setDoctorKey(doctorKey);
            pt = profileTaskRepo.save(pt);
            profileTaskId = pt.getId();

            FollowupTask saved = followupTaskRepo.findById(task.getId()).orElse(task);
            saved.setPatientTaskId(profileTaskId);
            followupTaskRepo.save(saved);
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("followupTaskId", task.getId());
        res.put("profileTaskId", profileTaskId);
        return res;
    }

    // ─── Red task complete + patient service confirmation ───────────────────

    public Map<String, Object> completeTask(Long taskId, String doctorKey, Map<String, Object> req) {
        FollowupTask task = followupTaskRepo.findById(taskId)
                .orElseThrow(() -> new IllegalArgumentException("Task not found: " + taskId));

        task.setStatus("completed");
        followupTaskRepo.save(task);

        String verificationMethod = (String) req.getOrDefault("verificationMethod", "phone");
        String serviceNote        = (String) req.getOrDefault("serviceNote", null);
        String evidenceJson       = (String) req.getOrDefault("evidenceJson", null);
        String locationJson       = (String) req.getOrDefault("locationJson", null);

        @SuppressWarnings("unchecked")
        List<String> checklistItems = (List<String>) req.getOrDefault("checklistItems", List.of());
        @SuppressWarnings("unchecked")
        List<String> interventions  = (List<String>) req.getOrDefault("interventions", List.of());

        String summary = buildSummary(checklistItems, interventions, serviceNote);

        ServiceCompletion sc = new ServiceCompletion();
        sc.setFollowupTaskId(taskId);
        sc.setPatientKey(task.getPatientKey());
        sc.setDoctorKey(doctorKey);
        sc.setServiceSummary(summary);
        sc.setVerificationMethod(verificationMethod);
        sc.setEvidenceJson(evidenceJson);
        sc.setLocationJson(locationJson);
        sc.setStatus("pending_patient_confirmation");
        sc = completionRepo.save(sc);

        ProfileTask pt = new ProfileTask();
        pt.setPersonaKey(task.getPatientKey());
        pt.setTitle("服务待确认");
        pt.setDescription("您的家医已完成服务，请确认此次服务记录");
        pt.setHgiBoost(1);
        pt.setPriority("high");
        pt.setActionType("care_confirm");
        pt.setActionLabel("去确认");
        pt.setCompleted(false);
        pt.setSourceType("service_completion");
        pt.setSourceId(sc.getId());
        pt.setDoctorKey(doctorKey);
        pt = profileTaskRepo.save(pt);

        sc.setPatientTaskId(pt.getId());
        completionRepo.save(sc);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("completionId", sc.getId());
        res.put("profileTaskId", pt.getId());
        res.put("status", sc.getStatus());
        return res;
    }

    // ─── Yellow task: dispatch metric-upload task to patient ────────────────

    public Map<String, Object> dispatchMetricUpload(Long taskId, String doctorKey, Map<String, Object> req) {
        String patientKey        = (String) req.getOrDefault("patientKey", null);
        if (patientKey == null || patientKey.isBlank()) {
            FollowupTask t = followupTaskRepo.findById(taskId).orElse(null);
            if (t == null) {
                log.warn("dispatchMetricUpload: task {} not found and request missing patientKey", taskId);
                throw new IllegalArgumentException("无法确定 patientKey：请在请求中提供 patientKey 或确保任务 " + taskId + " 存在");
            }
            patientKey = t.getPatientKey();
            if (patientKey == null || patientKey.isBlank()) {
                log.warn("dispatchMetricUpload: task {} has blank patientKey", taskId);
                throw new IllegalArgumentException("任务 " + taskId + " 的 patientKey 为空");
            }
        }
        String metricType        = (String) req.getOrDefault("metricType", "blood_pressure");
        String deadline          = (String) req.get("deadline");
        String instruction       = (String) req.getOrDefault("instruction", null);

        String actionType = "blood_pressure".equals(metricType) ? "blood_pressure" : "blood_glucose";
        String title      = "blood_pressure".equals(metricType) ? "上传血压数据" : "上传血糖数据";

        ProfileTask pt = new ProfileTask();
        pt.setPersonaKey(patientKey);
        pt.setTitle(title);
        pt.setDescription(instruction != null ? instruction : "请按要求上传最新指标数据，家医将跟进分析");
        pt.setHgiBoost(2);
        pt.setPriority("high");
        pt.setActionType(actionType);
        pt.setActionLabel("去测量");
        pt.setCompleted(false);
        pt.setSourceType("doctor_dispatch");
        pt.setSourceId(taskId);
        pt.setDoctorKey(doctorKey);
        if (deadline != null) {
            pt.setDeadlineTime(parseDateTime(deadline));
        }
        pt = profileTaskRepo.save(pt);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("patientProfileTaskId", pt.getId());
        res.put("deadline", deadline);
        return res;
    }

    // ─── Referrals ──────────────────────────────────────────────────────────

    public Referral createReferral(String doctorKey, Map<String, Object> req) {
        String patientKey        = (String) req.get("patientKey");
        String mode              = (String) req.getOrDefault("mode", "internal");
        String targetName        = (String) req.getOrDefault("targetName", null);
        String targetRole        = (String) req.getOrDefault("targetRole", null);
        String targetInstitution = (String) req.getOrDefault("targetInstitution", null);
        String targetDepartment  = (String) req.getOrDefault("targetDepartment", null);
        String suggestedSpecialistName = (String) req.getOrDefault("suggestedSpecialistName", null);
        String legacyUrgency     = (String) req.getOrDefault("urgency", null);
        String reason            = (String) req.getOrDefault("reason", null);

        // V2.2 规则9 + B2: 紧急度与红旗两个独立字段（兼容旧 urgency）
        String urgencyLevel = normalizeUrgencyLevel((String) req.get("urgencyLevel"), legacyUrgency);
        Boolean isRedFlag   = Boolean.TRUE.equals(req.get("isRedFlag"));

        // V2.2 规则5 + B4: consult_mode 守卫（拒绝 HYBRID）
        String consultMode  = normalizeConsultMode((String) req.get("consultMode"));

        Referral ref = new Referral();
        ref.setReferralNo(generateNo("R"));
        ref.setPatientKey(patientKey);
        ref.setDoctorKey(doctorKey);
        ref.setMode(mode);
        ref.setTargetName(targetName);
        ref.setTargetRole(targetRole);
        ref.setTargetInstitution(targetInstitution);
        ref.setTargetDepartment(targetDepartment);
        ref.setSuggestedSpecialistName(suggestedSpecialistName);
        ref.setUrgency(mapUrgencyLevelToLegacy(urgencyLevel));  // 同步写 legacy 字段
        ref.setUrgencyLevel(urgencyLevel);
        ref.setIsRedFlag(isRedFlag);
        ref.setConsultMode(consultMode);
        ref.setConsultSlaHours(consultSlaHoursFor(consultMode));
        ref.setReason(reason);

        // V2.2 B2 车道判定（锁死）：CRITICAL 或红旗 → 红通；URGENT → 黄色；ROUTINE → 绿色
        if (Boolean.TRUE.equals(isRedFlag) || "CRITICAL".equals(urgencyLevel)) {
            ref.setLane("RED");
            ref.setStatus(ReferralStatus.FAST_TRACKED);

            // V2.2 规则10: 红通自动匹配 fast-track 服务线（跳审核不跳匹配）
            ServiceDirectory fastTrackSvc = fastTrackRoutingService.match(ref).orElse(null);
            if (fastTrackSvc != null) {
                ref.setTargetServiceId(fastTrackSvc.getId());
                if (ref.getTargetInstitution() == null || ref.getTargetInstitution().isBlank()) {
                    ref.setTargetInstitution(fastTrackSvc.getHospitalName());
                }
                log.info("Referral fast-track auto-matched to service {} ({})",
                        fastTrackSvc.getServiceCode(), fastTrackSvc.getServiceName());
            }
        } else if ("URGENT".equals(urgencyLevel)) {
            ref.setLane("YELLOW");
            ref.setStatus(ReferralStatus.PENDING);
        } else {  // ROUTINE
            ref.setLane("GREEN");
            ref.setStatus(ReferralStatus.PENDING);
        }
        ref = referralRepo.save(ref);

        ProfileTask pt = new ProfileTask();
        pt.setPersonaKey(patientKey);
        pt.setTitle("转诊状态更新");
        pt.setDescription("您的家医已为您安排转诊，请查看最新进展");
        pt.setHgiBoost(1);
        pt.setPriority("normal");
        pt.setActionType("referral_update");
        pt.setActionLabel("查看进展");
        pt.setCompleted(false);
        pt.setSourceType("referral");
        pt.setSourceId(ref.getId());
        pt.setDoctorKey(doctorKey);
        pt = profileTaskRepo.save(pt);

        ref.setPatientTaskId(pt.getId());
        ref = referralRepo.save(ref);

        if (Boolean.TRUE.equals(isRedFlag)) {
            notificationService.notify("coordinator_default",
                    "紧急转诊工单 " + ref.getReferralNo() + " (红旗标记) 已自动进入快速通道");
        }

        if (doctorKey != null && !doctorKey.isBlank()) {
            String patientName = notificationService.getPatientName(patientKey);
            String target = targetName != null && !targetName.isBlank()
                    ? targetName
                    : (targetInstitution != null && !targetInstitution.isBlank() ? targetInstitution : "转诊目标");
            notificationService.notify(doctorKey, "已为" + patientName + "创建转诊至" + target + "（" + ref.getReferralNo() + "）");
        }

        return ref;
    }

    public List<Referral> getDoctorReferrals(String doctorKey, String patientKey) {
        if (patientKey != null && !patientKey.isBlank()) {
            return referralRepo.findByDoctorKeyAndPatientKeyOrderByCreatedAtDesc(doctorKey, patientKey);
        }
        return referralRepo.findByDoctorKeyOrderByCreatedAtDesc(doctorKey);
    }

    public Referral updateReferral(Long id, String status, String note) {
        Referral ref = referralRepo.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Referral not found: " + id));
        String oldStatus = ref.getStatus();
        if (status != null) ref.setStatus(status);
        if (note != null) ref.setResponseNote(note);
        ref.setUpdatedAt(LocalDateTime.now());
        ref = referralRepo.save(ref);

        if (status != null && !status.equals(oldStatus)) {
            if (ref.getPatientKey() != null && !ref.getPatientKey().isBlank()) {
                String statusText = switch (status) {
                    case "accepted" -> "您的转诊申请已被" + (ref.getTargetName() != null && !ref.getTargetName().isBlank()
                            ? ref.getTargetName() : "接诊方") + "接收";
                    case "completed" -> "您在" + (ref.getTargetInstitution() != null && !ref.getTargetInstitution().isBlank()
                            ? ref.getTargetInstitution() : "转诊机构") + "的就诊已完成";
                    case "cancelled" -> "您的转诊申请已取消";
                    default -> "您的转诊状态已更新为：" + status;
                };
                notificationService.notify(ref.getPatientKey(), statusText);
            }
            if (ref.getDoctorKey() != null && !ref.getDoctorKey().isBlank()) {
                String patientName = notificationService.getPatientName(ref.getPatientKey());
                String doctorText = switch (status) {
                    case "accepted" -> patientName + "转诊已被接收";
                    case "completed" -> patientName + "转诊已完成";
                    case "cancelled" -> patientName + "转诊已取消";
                    default -> patientName + "转诊状态更新：" + status;
                };
                notificationService.notify(ref.getDoctorKey(), doctorText);
            }
        }

        return ref;
    }

    // ─── Patient submits questionnaire answer ───────────────────────────────

    public Map<String, Object> submitFollowupAnswer(Long profileTaskId, String personaKey, String answersJson) {
        ProfileTask pt = profileTaskRepo.findById(profileTaskId)
                .orElseThrow(() -> new IllegalArgumentException("ProfileTask not found: " + profileTaskId));
        if (personaKey == null || personaKey.isBlank() || !personaKey.equals(pt.getPersonaKey())) {
            throw new IllegalArgumentException("ProfileTask does not belong to this patient");
        }

        // Store the answers on the linked FollowupTask (if exists)
        if (pt.getSourceId() != null) {
            followupTaskRepo.findById(pt.getSourceId()).ifPresent(ft -> {
                ft.setAnswerJson(answersJson);
                followupTaskRepo.save(ft);
            });
        }

        // Mark the profile task as completed
        pt.setCompleted(true);
        profileTaskRepo.save(pt);

        if (pt.getSourceId() != null) {
            String patientName = notificationService.getPatientName(personaKey);
            followupTaskRepo.findById(pt.getSourceId()).ifPresent(ft -> {
                if (ft.getDoctorKey() == null || ft.getDoctorKey().isBlank()) {
                    return;
                }
                String msg = patientName + "已提交" + (ft.getDiseaseName() != null ? ft.getDiseaseName() : "") + "随访问卷，请查看";
                notificationService.notify(ft.getDoctorKey(), msg);
            });
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("profileTaskId", profileTaskId);
        res.put("status", "submitted");
        return res;
    }

    // ─── Patient-side queries ────────────────────────────────────────────────

    public List<Referral> getPatientReferrals(String patientKey) {
        return referralRepo.findByPatientKeyOrderByCreatedAtDesc(patientKey);
    }

    public Referral acknowledgeReferral(Long id, String patientKey) {
        Referral ref = referralRepo.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Referral not found: " + id));
        if (patientKey == null || patientKey.isBlank() || !patientKey.equals(ref.getPatientKey())) {
            throw new IllegalArgumentException("Referral does not belong to this patient");
        }
        ref.setNextStepAcknowledged(true);
        LocalDateTime now = LocalDateTime.now();
        ref.setNextStepAcknowledgedAt(now);
        ref.setUpdatedAt(now);
        return referralRepo.save(ref);
    }

    public List<ServiceCompletion> getPendingServiceCompletions(String patientKey) {
        return completionRepo.findByPatientKeyAndPatientConfirmedFalseOrderByCreatedAtDesc(patientKey);
    }

    public ServiceCompletion confirmServiceCompletion(Long id, String patientKey) {
        ServiceCompletion sc = completionRepo.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("ServiceCompletion not found: " + id));
        if (patientKey == null || patientKey.isBlank() || !patientKey.equals(sc.getPatientKey())) {
            throw new IllegalArgumentException("ServiceCompletion does not belong to this patient");
        }
        sc.setPatientConfirmed(true);
        sc.setPatientConfirmTime(LocalDateTime.now());
        sc.setStatus("confirmed");
        sc = completionRepo.save(sc);

        // Mark the patient's profile task as completed
        if (sc.getPatientTaskId() != null) {
            profileTaskRepo.findById(sc.getPatientTaskId()).ifPresent(pt -> {
                pt.setCompleted(true);
                profileTaskRepo.save(pt);
            });
        }
        if (sc.getDoctorKey() != null && !sc.getDoctorKey().isBlank()) {
            String patientName = notificationService.getPatientName(sc.getPatientKey());
            notificationService.notify(sc.getDoctorKey(), patientName + "已确认服务记录");
        }
        return sc;
    }

    // ─── Helpers ─────────────────────────────────────────────────────────────

    private String generateNo(String prefix) {
        String date = LocalDate.now().format(DateTimeFormatter.ofPattern("yyyyMMdd"));
        int seq = ThreadLocalRandom.current().nextInt(100, 999);
        return prefix + date + seq;
    }

    private LocalDate parseDate(String s) {
        if (s == null || s.isBlank()) return LocalDate.now().plusDays(7);
        try {
            return LocalDate.parse(s.substring(0, 10), DateTimeFormatter.ofPattern("yyyy-MM-dd"));
        } catch (Exception e) {
            return LocalDate.now().plusDays(7);
        }
    }

    private LocalDateTime parseDateTime(String s) {
        if (s == null || s.isBlank()) return LocalDateTime.now().plusDays(7);
        try {
            return LocalDateTime.parse(s.replace(" ", "T"));
        } catch (Exception e) {
            try {
                return LocalDate.parse(s.substring(0, 10)).atStartOfDay();
            } catch (Exception ex) {
                return LocalDateTime.now().plusDays(7);
            }
        }
    }

    private String buildSummary(List<String> checklist, List<String> interventions, String note) {
        StringBuilder sb = new StringBuilder();
        if (!checklist.isEmpty()) {
            sb.append("核查项：").append(String.join("、", checklist)).append("。");
        }
        if (!interventions.isEmpty()) {
            sb.append("干预措施：").append(String.join("、", interventions)).append("。");
        }
        if (note != null && !note.isBlank()) {
            sb.append(note);
        }
        return sb.toString();
    }

    // ─── V2.2 规则 9 + B2/B4 helpers ────────────────────────────────────────

    private static final Set<String> ALLOWED_URGENCY_LEVELS = Set.of("ROUTINE", "URGENT", "CRITICAL");
    private static final Set<String> ALLOWED_CONSULT_MODES  = Set.of("OFFLINE", "REMOTE", "ADVICE");

    /** V2.2 规则9: 读 urgency_level（优先）或回退 legacy urgency（normal/urgent/routine）。 */
    private static String normalizeUrgencyLevel(String urgencyLevel, String legacyUrgency) {
        if (urgencyLevel != null && !urgencyLevel.isBlank()) {
            String upper = urgencyLevel.toUpperCase(Locale.ROOT);
            if (!ALLOWED_URGENCY_LEVELS.contains(upper)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "urgencyLevel 必须为 ROUTINE / URGENT / CRITICAL 之一");
            }
            return upper;
        }
        if (legacyUrgency == null || legacyUrgency.isBlank()) return "ROUTINE";
        return "urgent".equalsIgnoreCase(legacyUrgency) ? "URGENT" : "ROUTINE";
    }

    /** V2.2 B4: consult_mode 三选一，任何 HYBRID 或非法值一律 reject。 */
    private static String normalizeConsultMode(String consultMode) {
        if (consultMode == null || consultMode.isBlank()) return "OFFLINE";
        String upper = consultMode.toUpperCase(Locale.ROOT);
        if (!ALLOWED_CONSULT_MODES.contains(upper)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "consult_mode 必须为 OFFLINE / REMOTE / ADVICE 之一，禁止 HYBRID");
        }
        return upper;
    }

    /** V2.2: 新 urgency_level → legacy urgency 字段（用于 S51 旧逻辑/展示兼容期）。 */
    private static String mapUrgencyLevelToLegacy(String urgencyLevel) {
        return ("URGENT".equals(urgencyLevel) || "CRITICAL".equals(urgencyLevel)) ? "urgent" : "normal";
    }

    /** V2.2 规则5: consult_mode 对应的 SLA 小时数（OFFLINE 由车道决定，返回 null）。 */
    private static Integer consultSlaHoursFor(String consultMode) {
        if ("REMOTE".equals(consultMode)) return 24;
        if ("ADVICE".equals(consultMode)) return 48;
        return null;
    }
}
