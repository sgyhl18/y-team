package com.hgi.healtharchive.domain.health;

import com.hgi.healtharchive.domain.benefit.BenefitService;
import com.hgi.healtharchive.domain.hgi.HgiScoreRepository;
import com.hgi.healtharchive.domain.insurance.PathwayHealthTask;
import com.hgi.healtharchive.domain.insurance.PathwayHealthTaskRepository;
import com.hgi.healtharchive.domain.med.CareGapInstanceRepository;
import com.hgi.healtharchive.domain.task.ProfileTask;
import com.hgi.healtharchive.domain.task.ProfileTaskRepository;
import com.hgi.healtharchive.infrastructure.event.EventChainGuard;
import com.hgi.healtharchive.infrastructure.event.TaskCompletedEvent;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineClient;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineRequestContextFactory;
import com.hgi.healtharchive.integration.ruleengine.RuleEngineResultApplier;
import com.hgi.healtharchive.integration.ruleengine.local.LocalEngineBridge;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.Map;
import java.util.UUID;

@Slf4j
@Component
@RequiredArgsConstructor
public class TaskCompletionFacade {

    private final PathwayHealthTaskRepository taskRepo;
    private final ProfileTaskRepository profileTaskRepo;
    private final BenefitService benefitService;
    private final ObjectProvider<LocalEngineBridge> localEngineBridgeProvider;
    private final RuleEngineClient ruleEngineClient;
    private final RuleEngineRequestContextFactory contextFactory;
    private final RuleEngineResultApplier resultApplier;
    private final HgiScoreRepository hgiScoreRepository;
    private final CareGapInstanceRepository careGapInstanceRepository;
    private final ApplicationEventPublisher eventPublisher;

    @Transactional
    public ResponseEntity<TaskCompletionResult> completeTask(String personaKey, Long taskId) {
        return completeTask(personaKey, taskId, "MANUAL", null);
    }

    @Transactional
    public ResponseEntity<TaskCompletionResult> completeTask(String personaKey, Long taskId, String triggerSource, String chainId) {
        String effectiveChainId = chainId != null && !chainId.isBlank() ? chainId : UUID.randomUUID().toString();
        EventChainGuard.enter(effectiveChainId);
        try {
            ProfileTask profileTask = profileTaskRepo.findById(taskId).orElse(null);

            if (profileTask != null && personaKey.equals(profileTask.getPersonaKey())) {
                return ResponseEntity.ok(completeProfileTask(personaKey, profileTask, triggerSource, effectiveChainId));
            }

            PathwayHealthTask task = taskRepo.findById(taskId)
                    .orElseThrow(() -> new ResponseStatusException(
                            HttpStatus.NOT_FOUND, "Task not found: " + taskId));

            int points = task.getUnlockPoints() != null ? task.getUnlockPoints() : 0;
            if (points > 0) {
                benefitService.grantBenefit(personaKey, "TASK", "TASK_" + taskId,
                        "POINTS", BigDecimal.valueOf(points),
                        "\u5b8c\u6210\u5065\u5eb7\u4efb\u52a1\uff1a" + task.getTaskName(),
                        null, "system");
            }

            TaskCompletionResult result = new TaskCompletionResult();
            result.setTaskId(taskId);
            result.setTaskName(task.getTaskName());
            result.setPointsEarned(points);
            result.setMessage(points > 0
                    ? "\u4efb\u52a1\u5b8c\u6210\uff0c\u5df2\u83b7\u5f97 " + points + " \u79ef\u5206"
                    : "\u4efb\u52a1\u5b8c\u6210");
            return ResponseEntity.ok(result);
        } finally {
            EventChainGuard.exit(effectiveChainId);
        }
    }

    private TaskCompletionResult completeProfileTask(String personaKey, ProfileTask task, String triggerSource, String chainId) {
        task.setCompleted(true);
        profileTaskRepo.save(task);

        int points = task.getUnlockPoints() != null ? task.getUnlockPoints() : 0;
        if (points > 0) {
            benefitService.grantBenefit(personaKey, "TASK", "TASK_" + task.getId(),
                    "POINTS", BigDecimal.valueOf(points),
                    "完成健康任务：" + task.getTitle(), null, "system");
        }

        eventPublisher.publishEvent(new TaskCompletedEvent(
                personaKey,
                triggerSource,
                chainId,
                task.getId(),
                task.getTaskType(),
                task.getCareGapInstanceId(),
                task.getTriggersRecalc(),
                task.getDoctorKey(),
                task.getTitle(),
                task.getTaskSemanticType(),
                task.getClinicalContextKey()
        ));

        TaskCompletionResult result = new TaskCompletionResult();
        result.setTaskId(task.getId());
        result.setTaskName(task.getTitle());
        result.setPointsEarned(points);
        boolean gapClosed = isGapClosed(task.getCareGapInstanceId());
        result.setGapClosed(gapClosed);
        result.setGapReEvalReason(gapClosed ? "TASK_COMPLETED" : null);
        result.setNewHScore(loadLatestHScore(personaKey));
        result.setMessage(buildMessage(points, gapClosed, result.getNewHScore()));
        return result;
    }

    public Double tryRecalculateHgi(String personaKey) {
        try {
            var ctx = contextFactory.internal("task-completion-recalc-" + personaKey);
            Map<String, Object> remoteResult = ruleEngineClient.recalculateHgi(personaKey, ctx);
            Integer hScore = resultApplier.applyHgiRecalcResult(personaKey, remoteResult);
            if (hScore != null) {
                log.info("H-score recalculated via remote engine for {}: {}", personaKey, hScore);
                return hScore.doubleValue();
            }
        } catch (Exception e) {
            log.debug("Remote H-score recalc not available for {}: {}", personaKey, e.getMessage());
        }

        try {
            var scoreResult = localEngineBridge().recalculateHgi(personaKey);
            if (scoreResult != null && scoreResult.getHScore() != null) {
                log.info("H-score recalculated via local bridge for {}: {}", personaKey, scoreResult.getHScore());
                return scoreResult.getHScore().doubleValue();
            }
        } catch (Exception e) {
            log.warn("H-score recalc failed for {} (neither remote nor local available): {}", personaKey, e.getMessage());
        }

        return null;
    }

    private String buildMessage(int points, boolean gapClosed, Double newHScore) {
        StringBuilder sb = new StringBuilder("任务完成");
        if (points > 0) {
            sb.append("，已获得 ").append(points).append(" 积分");
        }
        if (gapClosed) {
            sb.append("，照护缺口已关闭");
        }
        if (newHScore != null) {
            sb.append("，健康分已更新: ").append(String.format("%.1f", newHScore));
        }
        return sb.toString();
    }

    private Double loadLatestHScore(String personaKey) {
        return hgiScoreRepository.findTopByPersonaKeyOrderByCalculatedAtDesc(personaKey)
                .map(score -> score.getHScore() != null ? score.getHScore().doubleValue() : null)
                .orElse(null);
    }

    private boolean isGapClosed(Long gapInstanceId) {
        if (gapInstanceId == null) {
            return false;
        }
        return careGapInstanceRepository.findById(gapInstanceId)
                .map(instance -> "CLOSED".equals(instance.getStatus()))
                .orElse(false);
    }

    private LocalEngineBridge localEngineBridge() {
        return localEngineBridgeProvider.getObject();
    }
}
