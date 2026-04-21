package com.hgi.healtharchive.domain.disease;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/admin/disease")
@RequiredArgsConstructor
public class AdminDiseaseController {

    private final AdminDiseaseService service;

    /**
     * GET /admin/disease/rulebooks
     * 获取所有病种规则手册
     */
    @GetMapping("/rulebooks")
    public ApiResponse<List<DiseaseRulebookDto>> getRulebooks() {
        return ApiResponse.ok(service.getDiseaseRulebooks());
    }

    /**
     * GET /admin/disease/rulebooks/{diseaseCode}
     * 获取单个病种规则手册
     */
    @GetMapping("/rulebooks/{diseaseCode}")
    public ApiResponse<DiseaseRulebookDto> getRulebook(@PathVariable String diseaseCode) {
        return ApiResponse.ok(service.getDiseaseRulebook(diseaseCode));
    }

    /**
     * GET /admin/disease/benefits
     * 获取权益库
     */
    @GetMapping("/benefits")
    public ApiResponse<List<BenefitItemDto>> getBenefits() {
        return ApiResponse.ok(service.getBenefitItems());
    }

    /**
     * POST /admin/disease/benefits
     * 保存权益项
     */
    @PostMapping("/benefits")
    public ApiResponse<BenefitItemDto> saveBenefit(@RequestBody BenefitItemDto dto) {
        return ApiResponse.ok(service.saveBenefitItem(dto));
    }

    /**
     * GET /admin/disease/rewards
     * 获取奖励策略
     */
    @GetMapping("/rewards")
    public ApiResponse<List<RewardStrategyDto>> getRewards() {
        return ApiResponse.ok(service.getRewardStrategies());
    }

    @GetMapping("/reward-strategies")
    public ApiResponse<List<RewardStrategyDto>> getRewardStrategies() {
        return ApiResponse.ok(service.getRewardStrategies());
    }

    /**
     * POST /admin/disease/rewards
     * 保存奖励策略
     */
    @PostMapping("/rewards")
    public ApiResponse<RewardStrategyDto> saveReward(@RequestBody RewardStrategyDto dto) {
        return ApiResponse.ok(service.saveRewardStrategy(dto));
    }

    @PostMapping("/reward-strategies")
    public ApiResponse<RewardStrategyDto> saveRewardStrategy(@RequestBody RewardStrategyDto dto) {
        return ApiResponse.ok(service.saveRewardStrategy(dto));
    }

    /**
     * GET /admin/disease/matrix
     * 获取权益矩阵
     */
    @GetMapping("/matrix")
    public ApiResponse<List<BenefitMatrixDto>> getMatrix() {
        return ApiResponse.ok(service.getBenefitMatrix());
    }

    @GetMapping("/benefit-matrix")
    public ApiResponse<List<BenefitMatrixDto>> getBenefitMatrix() {
        return ApiResponse.ok(service.getBenefitMatrix());
    }

    /**
     * PUT /admin/disease/queues/{ruleCode}
     * 更新队列规则
     */
    @PutMapping("/queues/{ruleCode}")
    public ApiResponse<DiseaseQueueRuleDto> updateQueueRule(
            @PathVariable String ruleCode,
            @RequestBody DiseaseQueueRuleDto dto) {
        return ApiResponse.ok(service.updateDiseaseQueueRule(ruleCode, dto));
    }

    /**
     * POST /admin/disease/milestones
     * 创建/更新里程碑模板
     */
    @PostMapping("/milestones")
    public ApiResponse<MilestoneTemplateDto> saveMilestone(@RequestBody MilestoneTemplateDto dto) {
        return ApiResponse.ok(service.saveMilestoneTemplate(dto));
    }

    /**
     * POST /admin/disease/evidence
     * 创建/更新证据规则
     */
    @PostMapping("/evidence")
    public ApiResponse<EvidenceRuleDto> saveEvidence(@RequestBody EvidenceRuleDto dto) {
        return ApiResponse.ok(service.saveEvidenceRule(dto));
    }

    /**
     * PUT /admin/disease/benefits/{code}
     * 更新权益项
     */
    @PutMapping("/benefits/{code}")
    public ApiResponse<BenefitItemDto> updateBenefit(
            @PathVariable String code,
            @RequestBody BenefitItemDto dto) {
        return ApiResponse.ok(service.updateBenefitItem(code, dto));
    }

    /**
     * PUT /admin/disease/rewards/{code}
     * 更新奖励策略
     */
    @PutMapping("/rewards/{code}")
    public ApiResponse<RewardStrategyDto> updateReward(
            @PathVariable String code,
            @RequestBody RewardStrategyDto dto) {
        return ApiResponse.ok(service.updateRewardStrategy(code, dto));
    }

    @PutMapping("/reward-strategies/{code}")
    public ApiResponse<RewardStrategyDto> updateRewardStrategy(
            @PathVariable String code,
            @RequestBody RewardStrategyDto dto) {
        return ApiResponse.ok(service.updateRewardStrategy(code, dto));
    }
}
