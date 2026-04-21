package com.hgi.healtharchive.domain.bundle.service;

import com.hgi.healtharchive.domain.bundle.OverrideLog;
import com.hgi.healtharchive.domain.bundle.OverrideLogRepository;
import com.hgi.healtharchive.domain.bundle.event.audit.OverrideLogged;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

@Service
public class OverrideLogService {

    private final OverrideLogRepository repo;
    private final ApplicationEventPublisher publisher;

    public OverrideLogService(OverrideLogRepository repo, ApplicationEventPublisher publisher) {
        this.repo = repo;
        this.publisher = publisher;
    }

    /**
     * 记录人工 override 操作，发布 OverrideLogged 事件。
     *
     * @param personaKey       参保人 key（用于事件 payload，不存 entity）
     * @param bundleInstanceId 目标 bundle instance id（null 表示 Plan 级 override）
     * @param stepInstanceId   目标 step instance id（null 表示 bundle 级）
     * @param overrideType     操作类型，如 MANUAL_CLOSE / MANUAL_SKIP / ROLLBACK
     * @param operatorId       操作人 key
     * @param operatorRole     操作人角色，如 DOCTOR / ADMIN
     * @param reasonCode       原因码（可为 null）
     * @param reasonText       原因描述
     * @param targetStatusAfter 操作后的目标状态
     */
    @Transactional
    public OverrideLog record(String personaKey,
                              Long bundleInstanceId, Long stepInstanceId,
                              String overrideType, String operatorId, String operatorRole,
                              String reasonCode, String reasonText,
                              String targetStatusAfter) {
        OverrideLog log = OverrideLog.builder()
                .bundleInstanceId(bundleInstanceId)
                .stepInstanceId(stepInstanceId)
                .overrideType(overrideType)
                .operatorId(operatorId)
                .operatorRole(operatorRole)
                .reasonCode(reasonCode)
                .reasonText(reasonText)
                .targetStatusAfter(targetStatusAfter)
                .build();
        OverrideLog saved = repo.save(log);

        // targetType / targetId 语义：step 优先，其次 bundle
        String targetType = stepInstanceId != null ? "STEP_INSTANCE" : "BUNDLE_INSTANCE";
        Long targetId = stepInstanceId != null ? stepInstanceId : bundleInstanceId;

        publisher.publishEvent(new OverrideLogged(
                saved.getOverrideId(), personaKey, targetType, targetId,
                overrideType, operatorId, Instant.now()));

        return saved;
    }
}
