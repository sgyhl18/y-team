package com.hgi.healtharchive.domain.referralcenter;

import com.hgi.healtharchive.domain.crossend.Referral;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

/**
 * V2.2 规则10: 红色通道 fast-track 服务匹配。
 *
 * 核心原则（来自 Backlog/codex-tasks/s52-referral-rules-v22.md）：
 *   - 红通跳过常规临床审核，但不跳过服务匹配
 *   - 默认按预配置的 fast-track 服务目录匹配，不固定某家医院
 *   - 一期算法：按 target_department + is_fast_track=TRUE 筛选，按 fast_track_priority 排序取首选
 *   - 容量/号源检查留待 V2.3（对接真实排班后），一期仅按目录优先级
 *   - 若目标科室无匹配，回退到全部 fast-track 服务列表的首条（跨科兜底）
 *   - 全部失败返回 empty，由调用方走协调员人工分配
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class FastTrackRoutingService {

    private final ServiceDirectoryRepository serviceDirectoryRepository;

    /**
     * 为红通工单匹配 fast-track 服务线。
     * @param referral 待匹配的转诊工单（必须已经确定为红色车道）
     * @return 匹配到的服务（Optional.empty 表示全部兜底失败，需协调员人工分配）
     */
    public Optional<ServiceDirectory> match(Referral referral) {
        String department = referral.getTargetDepartment();

        // Step 1: 按科室精确匹配
        if (department != null && !department.isBlank()) {
            List<ServiceDirectory> byDept = serviceDirectoryRepository
                    .findByIsFastTrackTrueAndDepartmentAndIsActiveTrueOrderByFastTrackPriorityAsc(department);
            if (!byDept.isEmpty()) {
                ServiceDirectory matched = byDept.get(0);
                log.info("Referral {} fast-track matched by department: service={} priority={}",
                        referral.getReferralNo(), matched.getServiceCode(), matched.getFastTrackPriority());
                return Optional.of(matched);
            }
        }

        // Step 2: 跨科兜底 — 全部 fast-track 列表的首条
        List<ServiceDirectory> allFastTrack = serviceDirectoryRepository
                .findByIsFastTrackTrueAndIsActiveTrueOrderByFastTrackPriorityAsc();
        if (!allFastTrack.isEmpty()) {
            ServiceDirectory fallback = allFastTrack.get(0);
            log.warn("Referral {} fast-track dept='{}' no match, fallback to global first: service={}",
                    referral.getReferralNo(), department, fallback.getServiceCode());
            return Optional.of(fallback);
        }

        // Step 3: 全部失败 — 协调员人工兜底
        log.error("Referral {} fast-track FULL MISS — no fast_track service configured, needs manual routing",
                referral.getReferralNo());
        return Optional.empty();
    }
}
