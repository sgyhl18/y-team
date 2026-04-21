package com.hgi.healtharchive.domain.referralcenter;

import com.hgi.healtharchive.domain.crossend.Referral;
import com.hgi.healtharchive.domain.followup.FollowupTask;
import com.hgi.healtharchive.domain.followup.FollowupTaskRepository;
import com.hgi.healtharchive.domain.followup.SystemNotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Optional;
import java.util.concurrent.ThreadLocalRandom;

/**
 * V2.2 规则11: 专科完成后，家医接续有条件自动派单。
 *
 * 核心原则（来自 Backlog/codex-tasks/s52-referral-rules-v22.md）：
 *   - 仅对"需要基层接续管理"的病例自动派家医任务
 *   - 对仍由专科持续管理的路径，仅做信息回传和通知，不派单
 *   - SLA：7 天内基层随访
 *
 * 触发条件（任一满足即派单）：
 *   a) 对应的 service_directory.return_to_primary_required = true
 *   b) referral.followup_required = true（家医发起时手工设置）
 *   c) referral.gpFollowupScheduled = true（协调员在 markSpecialistDone 时勾选）
 *
 * 不触发场景：
 *   - 上面三条都未满足 → 视为专科持续管理，仅通知家医，不派单
 *   - 已有 followup_task_id → 防重入
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class FollowupAutoCreateService {

    private final ServiceDirectoryRepository serviceDirectoryRepository;
    private final FollowupTaskRepository followupTaskRepository;
    private final SystemNotificationService notificationService;

    private static final int FOLLOWUP_SLA_DAYS = 7;

    /**
     * 评估是否需要自动派单，若需要则创建 FollowupTask 并返回。
     * @param referral 已经 markSpecialistDone 的工单
     * @return 创建的 FollowupTask；未触发则返回 empty
     */
    public Optional<FollowupTask> evaluate(Referral referral) {
        // 防重入：已经派过单就不再派
        if (referral.getFollowupTaskId() != null) {
            log.info("Referral {} already has followup_task_id={}, skip auto-create",
                    referral.getReferralNo(), referral.getFollowupTaskId());
            return Optional.empty();
        }

        if (!shouldAutoCreate(referral)) {
            log.info("Referral {} no basic-care continuation required, skip auto-create (specialist continues care)",
                    referral.getReferralNo());
            return Optional.empty();
        }

        FollowupTask task = buildFollowupTask(referral);
        task = followupTaskRepository.save(task);

        // 反向写回 referral.followup_task_id — 由调用方 save referral
        referral.setFollowupTaskId(task.getId());
        referral.setFollowupRequired(true);

        if (referral.getDoctorKey() != null && !referral.getDoctorKey().isBlank()) {
            String patientName = notificationService.getPatientName(referral.getPatientKey());
            notificationService.notify(referral.getDoctorKey(),
                    "【V2.2 自动派单】" + patientName + " 专科已完成，请于 7 天内完成基层接续随访（任务号 " + task.getTaskNo() + "）");
        }
        log.info("Referral {} auto-created followup_task {} for basic-care continuation",
                referral.getReferralNo(), task.getTaskNo());
        return Optional.of(task);
    }

    /** 判定三条触发条件是否任一满足。 */
    private boolean shouldAutoCreate(Referral referral) {
        // 条件 a: 服务目录配置 return_to_primary_required
        if (referral.getTargetServiceId() != null) {
            Optional<ServiceDirectory> service = serviceDirectoryRepository.findById(referral.getTargetServiceId());
            if (service.isPresent() && Boolean.TRUE.equals(service.get().getReturnToPrimaryRequired())) {
                return true;
            }
        }
        // 条件 b: 家医发起时手工勾选 followup_required
        if (Boolean.TRUE.equals(referral.getFollowupRequired())) {
            return true;
        }
        // 条件 c: 协调员在 markSpecialistDone 勾选 gpFollowupScheduled
        if (Boolean.TRUE.equals(referral.getGpFollowupScheduled())) {
            return true;
        }
        return false;
    }

    private FollowupTask buildFollowupTask(Referral referral) {
        FollowupTask task = new FollowupTask();
        task.setPatientKey(referral.getPatientKey());
        task.setDoctorKey(referral.getDoctorKey());
        task.setDueDate(LocalDate.now().plusDays(FOLLOWUP_SLA_DAYS));
        task.setStatus("pending");
        task.setCreatedAt(LocalDateTime.now());
        task.setTaskNo(generateTaskNo());
        task.setTaskType("黄");
        task.setReason("专科转诊完成后基层接续随访（V2.2 规则11 自动派单）");
        task.setTriggerSource("V2.2 规则11 自动派单");
        task.setVisitType("随访");
        task.setTemplateName("转诊接续随访");
        task.setDiseaseName(referral.getTargetDepartment());
        task.setPushToPatient(false);
        task.setSourceTraceId(referral.getId());  // 反向溯源到 referral
        return task;
    }

    private static String generateTaskNo() {
        return "F" + LocalDateTime.now().format(java.time.format.DateTimeFormatter.ofPattern("yyMMddHHmmss"))
                + ThreadLocalRandom.current().nextInt(100, 999);
    }
}
