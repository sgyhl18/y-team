package com.hgi.healtharchive.domain.specialistsummary;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hgi.healtharchive.domain.crossend.Referral;
import com.hgi.healtharchive.domain.crossend.ReferralRepository;
import com.hgi.healtharchive.domain.referralcenter.FollowupAutoCreateService;
import com.hgi.healtharchive.domain.referralcenter.ReferralStatus;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * V2.2.1-rev S53: 专家摘要填写核心业务。
 *
 * 设计原则（对应 s53 v1.1 规划）：
 *   1. 高风险 1 修复: 本服务**不修改** closeReferral 的业务闭环逻辑
 *      摘要填写完整仅设置 specialist_summary_complete 标记，进 KPI 追踪
 *   2. 高风险 2 修复: token 校验通过 SpecialistSummaryTokenService 原子 consume
 *   3. 中风险 2 修复: followupPlan 通过 SpecialistFollowupPlanValidator schema 校验
 *   4. B4 代填: source = PROXY_BY_COORDINATOR 时审计抽检率翻倍（记录到日志，具体抽检逻辑在 KPI 层）
 *   5. B5 修改权限: 允许覆盖修改，旧值通过 log 留痕
 *
 * 状态流转（规则 4 串行状态）：
 *   - 允许填写的状态：SCHEDULED / IN_PROGRESS / SPECIALIST_DONE / REFERRING_BACK
 *   - 若当前为 SCHEDULED/IN_PROGRESS 且填写成功，自动推进到 SPECIALIST_DONE +
 *     specialist_report_received_at=now + 触发 FollowupAutoCreateService.evaluate
 *   - 若当前已经 SPECIALIST_DONE 或之后，仅写入摘要字段（修订模式）
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class SpecialistSummaryService {

    private final ReferralRepository referralRepository;
    private final SpecialistSummaryTokenService tokenService;
    private final SpecialistFollowupPlanValidator followupPlanValidator;
    private final FollowupAutoCreateService followupAutoCreateService;
    private final ObjectMapper objectMapper;

    // V2.2.1-rev 字段白名单
    private static final Set<String> ALLOWED_VISIT_TYPES = Set.of(
        "OUTPATIENT_INITIAL",
        "OUTPATIENT_FOLLOWUP",
        "EXAM_EVALUATION",
        "PROCEDURE",
        "REMOTE_CONSULT",
        "OTHER"
    );

    private static final Set<String> ALLOWED_KEY_FINDINGS = Set.of(
        "CONFIRMED",
        "RED_FLAG_RULED_OUT",
        "NEEDS_FURTHER_EXAM",
        "NEEDS_MEDICATION_ADJUST",
        "NO_FINDING"
    );

    private static final Set<String> ALLOWED_SOURCES = Set.of(
        "HIS_IFRAME",
        "GRYBY_WEB",
        "PROXY_BY_COORDINATOR"
    );

    // 允许填写摘要的状态集合（不包括 CLOSED，闭环后不可改）
    private static final Set<String> ALLOWED_FILL_STATUSES = Set.of(
        ReferralStatus.SCHEDULED,
        ReferralStatus.IN_PROGRESS,
        ReferralStatus.SPECIALIST_DONE,
        ReferralStatus.REFERRING_BACK
    );

    private static final int MAX_NOTE_LENGTH = 500;

    /**
     * 填写摘要（iframe 入口调用）。走 token 原子 consume，一次性 token 用完即失效。
     *
     * @param token token 字符串
     * @param request 填写请求
     * @param clientIp 客户端 IP（审计用）
     * @param userAgent 客户端 UA（审计用）
     * @return 更新后的 Referral
     */
    @Transactional
    public Referral fillSummary(String token, FillSummaryRequest request, String clientIp, String userAgent) {
        // 1. Token 原子 consume — 一次性语义
        SpecialistSummaryToken tokenRecord = tokenService.consumeAndGet(token, clientIp, userAgent);

        // 2. 查 referral
        Referral referral = referralRepository.findById(tokenRecord.getReferralId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "工单不存在: " + tokenRecord.getReferralId()));

        // 3. 状态校验（规则 4 串行状态）
        if (!ALLOWED_FILL_STATUSES.contains(referral.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "工单 " + referral.getReferralNo() + " 当前状态「" + referral.getStatus()
                    + "」不允许填写摘要");
        }

        // 4. 字段白名单校验
        validateFields(request);
        followupPlanValidator.validate(request.getFollowupPlan());

        // 5. 修订模式留痕（B5）
        boolean isModification = referral.getSpecialistSummaryFilledAt() != null;
        if (isModification) {
            log.info("Summary modification: referral={} by={} prev_visit_type={} prev_source={}",
                    referral.getReferralNo(),
                    tokenRecord.getSpecialistId(),
                    referral.getSpecialistSummaryVisitType(),
                    referral.getSpecialistSummarySource());
        }

        // 6. 写入摘要字段
        writeSummaryFields(referral, tokenRecord, request);

        // 7. 自动推进状态（若尚未 SPECIALIST_DONE）
        boolean shouldTriggerFollowup = false;
        if (ReferralStatus.SCHEDULED.equals(referral.getStatus())
                || ReferralStatus.IN_PROGRESS.equals(referral.getStatus())) {
            referral.setStatus(ReferralStatus.SPECIALIST_DONE);
            if (referral.getSpecialistReportReceivedAt() == null) {
                referral.setSpecialistReportReceivedAt(LocalDateTime.now());
            }
            shouldTriggerFollowup = true;
        }

        referral.setUpdatedAt(LocalDateTime.now());
        Referral saved = referralRepository.save(referral);

        // 8. 触发自动派单（保持 S52 规则 11 行为，不阻塞主流程）
        if (shouldTriggerFollowup) {
            try {
                followupAutoCreateService.evaluate(saved);
                saved = referralRepository.save(saved);
            } catch (Exception e) {
                // 派单失败不阻塞摘要填写本身
                log.error("Followup auto-create failed after summary fill for referral {}: {}",
                        saved.getReferralNo(), e.getMessage());
            }
        }

        // B4 代填抽检提示
        if ("PROXY_BY_COORDINATOR".equals(saved.getSpecialistSummarySource())) {
            log.warn("PROXY_FILL audit flag: referral={} filledBy={} — 审计抽检率翻倍",
                    saved.getReferralNo(), saved.getSpecialistSummaryFilledBy());
        }

        log.info("Summary filled referral={} specialist={} source={} isModification={}",
                saved.getReferralNo(), tokenRecord.getSpecialistId(),
                saved.getSpecialistSummarySource(), isModification);

        return saved;
    }

    // ─── 内部辅助 ────────────────────────────────────────────────

    private void validateFields(FillSummaryRequest request) {
        if (request == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "请求体不能为空");
        }

        // visit_type
        String visitType = normalizeEnum(request.getVisitType());
        if (visitType == null || !ALLOWED_VISIT_TYPES.contains(visitType)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "visitType 非法，必须为 " + String.join("/", ALLOWED_VISIT_TYPES) + " 之一");
        }
        request.setVisitType(visitType);

        // key_findings 多选校验（允许空数组，但如果有值必须都在白名单）
        List<String> findings = request.getKeyFindings();
        if (findings == null || findings.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "keyFindings 至少选一项");
        }
        if (findings.size() > ALLOWED_KEY_FINDINGS.size()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "keyFindings 数量超限");
        }
        for (String f : findings) {
            String upper = normalizeEnum(f);
            if (upper == null || !ALLOWED_KEY_FINDINGS.contains(upper)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "keyFindings 非法值: " + f);
            }
        }

        // note 长度
        if (request.getNote() != null && request.getNote().length() > MAX_NOTE_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "note 超过 " + MAX_NOTE_LENGTH + " 字");
        }

        // source 白名单（null 时默认为 HIS_IFRAME）
        if (request.getSource() == null || request.getSource().isBlank()) {
            request.setSource("HIS_IFRAME");
        } else {
            String upper = normalizeEnum(request.getSource());
            if (upper == null || !ALLOWED_SOURCES.contains(upper)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "source 非法，必须为 " + String.join("/", ALLOWED_SOURCES) + " 之一");
            }
            request.setSource(upper);
        }
    }

    private void writeSummaryFields(Referral referral, SpecialistSummaryToken tokenRecord,
                                     FillSummaryRequest request) {
        referral.setSpecialistSummaryVisitType(request.getVisitType());

        // key_findings 序列化为 JSON 字符串存 TEXT 字段
        try {
            referral.setSpecialistSummaryKeyFindings(
                    objectMapper.writeValueAsString(request.getKeyFindings()));
        } catch (JsonProcessingException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,
                    "keyFindings 序列化失败", e);
        }

        // followup_plan 序列化为 JSON 字符串存 TEXT 字段
        if (request.getFollowupPlan() != null) {
            try {
                referral.setSpecialistSummaryFollowupPlan(
                        objectMapper.writeValueAsString(request.getFollowupPlan()));
            } catch (JsonProcessingException e) {
                throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,
                        "followupPlan 序列化失败", e);
            }
        }

        referral.setSpecialistSummaryNote(request.getNote());
        referral.setSpecialistSummaryFilledAt(LocalDateTime.now());
        referral.setSpecialistSummaryFilledBy(tokenRecord.getSpecialistId());
        referral.setSpecialistSummarySource(request.getSource());

        // specialist_summary_complete = 三字段（visit_type + key_findings + followup_plan）是否齐全
        boolean complete = referral.getSpecialistSummaryVisitType() != null
                        && referral.getSpecialistSummaryKeyFindings() != null
                        && referral.getSpecialistSummaryFollowupPlan() != null;
        referral.setSpecialistSummaryComplete(complete);
    }

    private static String normalizeEnum(String value) {
        if (value == null || value.isBlank()) return null;
        return value.trim().toUpperCase(Locale.ROOT);
    }
}
