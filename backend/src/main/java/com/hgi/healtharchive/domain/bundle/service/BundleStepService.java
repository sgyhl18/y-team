package com.hgi.healtharchive.domain.bundle.service;

import com.hgi.healtharchive.domain.bundle.ActionBundleInstance;
import com.hgi.healtharchive.domain.bundle.ActionBundleInstanceRepository;
import com.hgi.healtharchive.domain.bundle.ActionBundleStepInstance;
import com.hgi.healtharchive.domain.bundle.ActionBundleStepInstanceRepository;
import com.hgi.healtharchive.domain.bundle.event.BundleCompleted;
import com.hgi.healtharchive.domain.bundle.event.step.StepCompleted;
import com.hgi.healtharchive.domain.bundle.event.step.StepSkipped;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;

/**
 * Plan B S3 · Step 生命周期 + bundle 进度推算。
 *
 * 职责:
 *   · complete(stepId)  TODO/IN_PROGRESS → DONE,发 StepCompleted
 *   · skip(stepId, reason)  TODO/IN_PROGRESS → SKIPPED,发 StepSkipped
 *   · 两个方法共用 checkBundleCompletion:全步终态 → bundle COMPLETED + BundleCompleted(closeCode=COMPLETED)
 *     未全终态则刷 completion_progress_pct
 */
@Service
public class BundleStepService {

    private static final List<String> EDITABLE_STEP_STATES = List.of("TODO", "IN_PROGRESS");
    private static final List<String> TERMINAL_STEP_STATES = List.of("DONE", "SKIPPED");

    private final ActionBundleStepInstanceRepository stepRepo;
    private final ActionBundleInstanceRepository bundleRepo;
    private final ApplicationEventPublisher publisher;

    public BundleStepService(ActionBundleStepInstanceRepository stepRepo,
                             ActionBundleInstanceRepository bundleRepo,
                             ApplicationEventPublisher publisher) {
        this.stepRepo = stepRepo;
        this.bundleRepo = bundleRepo;
        this.publisher = publisher;
    }

    @Transactional
    public ActionBundleStepInstance complete(Long stepInstanceId) {
        ActionBundleStepInstance step = stepRepo.findById(stepInstanceId)
                .orElseThrow(() -> new IllegalArgumentException("Step not found: " + stepInstanceId));

        if ("DONE".equals(step.getStatus())) return step;  // 幂等
        if (!EDITABLE_STEP_STATES.contains(step.getStatus())) {
            throw new IllegalStateException(
                    "Cannot complete step in status " + step.getStatus());
        }

        step.setStatus("DONE");
        step.setFinishedAt(LocalDateTime.now());
        step = stepRepo.save(step);

        final ActionBundleStepInstance savedStep = step;
        ActionBundleInstance bundle = bundleRepo.findById(savedStep.getBundleInstanceId())
                .orElseThrow(() -> new IllegalStateException(
                        "Bundle not found for step: " + savedStep.getStepInstanceId()));

        publisher.publishEvent(new StepCompleted(
                step.getStepInstanceId(), bundle.getBundleInstanceId(),
                step.getStepCode(), bundle.getPersonaKey(), Instant.now()));

        checkBundleCompletion(bundle);
        return step;
    }

    @Transactional
    public ActionBundleStepInstance skip(Long stepInstanceId, String reason) {
        ActionBundleStepInstance step = stepRepo.findById(stepInstanceId)
                .orElseThrow(() -> new IllegalArgumentException("Step not found: " + stepInstanceId));

        if ("SKIPPED".equals(step.getStatus())) return step;  // 幂等
        if (!EDITABLE_STEP_STATES.contains(step.getStatus())) {
            throw new IllegalStateException(
                    "Cannot skip step in status " + step.getStatus());
        }

        step.setStatus("SKIPPED");
        step.setSkippedAt(LocalDateTime.now());
        step.setSkippedReason(reason);
        step = stepRepo.save(step);

        final ActionBundleStepInstance savedStep = step;
        ActionBundleInstance bundle = bundleRepo.findById(savedStep.getBundleInstanceId())
                .orElseThrow(() -> new IllegalStateException(
                        "Bundle not found for step: " + savedStep.getStepInstanceId()));

        publisher.publishEvent(new StepSkipped(
                step.getStepInstanceId(), bundle.getBundleInstanceId(),
                step.getStepCode(), bundle.getPersonaKey(), reason, Instant.now()));

        checkBundleCompletion(bundle);
        return step;
    }

    /**
     * 全步终态 → bundle COMPLETED + BundleCompleted(closeCode=COMPLETED);
     * 否则更新 completion_progress_pct。
     */
    private void checkBundleCompletion(ActionBundleInstance bundle) {
        List<ActionBundleStepInstance> allSteps = stepRepo
                .findByBundleInstanceIdOrderByStepCodeAsc(bundle.getBundleInstanceId());

        long terminalCount = allSteps.stream()
                .filter(s -> TERMINAL_STEP_STATES.contains(s.getStatus()))
                .count();
        int pct = allSteps.isEmpty() ? 0 : (int) (100L * terminalCount / allSteps.size());
        boolean allTerminal = !allSteps.isEmpty() && terminalCount == allSteps.size();

        if (allTerminal && "ACTIVE".equals(bundle.getStatus())) {
            bundle.setStatus("COMPLETED");
            bundle.setCompletionProgressPct(100);
            bundleRepo.save(bundle);
            publisher.publishEvent(new BundleCompleted(
                    bundle.getBundleInstanceId(), bundle.getParentPlanId(),
                    bundle.getPersonaKey(), bundle.getBundleCode(),
                    "COMPLETED", Instant.now()));
        } else if (!Integer.valueOf(pct).equals(bundle.getCompletionProgressPct())) {
            bundle.setCompletionProgressPct(pct);
            bundleRepo.save(bundle);
        }
    }
}
