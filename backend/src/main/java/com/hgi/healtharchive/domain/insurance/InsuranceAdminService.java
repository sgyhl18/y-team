package com.hgi.healtharchive.domain.insurance;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class InsuranceAdminService {

    private final InsuranceProductRepository productRepo;
    private final ProductCoverageRepository coverageRepo;
    private final ProductHealthTaskRepository taskRepo;
    private final ProductRewardRepository rewardRepo;
    private final ProductUpgradeRepository upgradeRepo;
    private final ProductFaqRepository faqRepo;
    private final AudienceRuleRepository ruleRepo;
    private final AudienceTagRepository tagRepo;
    private final PathwayHealthTaskRepository pathwayTaskRepo;

    // ── DTO ──────────────────────────────────────────────────────────────────

    public record ProductFullDto(
            Long id, String productCode, String name, String badge, String themeColor,
            String priceLabel, java.math.BigDecimal priceMin, String tagline,
            String description, Boolean enabled, Integer sortOrder,
            String insuranceCompany, String ageRange, String coveragePeriod,
            String healthMgmtServices, String rateTableJson, String drugCatalogName,
            String productType,
            List<ProductCoverage> coverages,
            List<ProductHealthTask> tasks,
            List<ProductReward> rewards,
            List<ProductUpgrade> upgrades,
            List<ProductFaq> faqs
    ) {}

    private ProductFullDto toFullDto(InsuranceProduct p) {
        Long pid = p.getId();
        return new ProductFullDto(
                p.getId(), p.getProductCode(), p.getName(), p.getBadge(), p.getThemeColor(),
                p.getPriceLabel(), p.getPriceMin(), p.getTagline(),
                p.getDescription(), p.getEnabled(), p.getSortOrder(),
                p.getInsuranceCompany(), p.getAgeRange(), p.getCoveragePeriod(),
                p.getHealthMgmtServices(), p.getRateTableJson(), p.getDrugCatalogName(),
                p.getProductType(),
                coverageRepo.findByProductIdOrderBySortOrderAsc(pid),
                taskRepo.findByProductIdOrderBySortOrderAsc(pid),
                rewardRepo.findByProductIdOrderBySortOrderAsc(pid),
                upgradeRepo.findByProductIdOrderBySortOrderAsc(pid),
                faqRepo.findByProductIdOrderBySortOrderAsc(pid)
        );
    }

    // ── Products ─────────────────────────────────────────────────────────────

    public List<ProductFullDto> getAllProducts() {
        return productRepo.findAllByOrderBySortOrderAsc().stream()
                .map(this::toFullDto)
                .collect(Collectors.toList());
    }

    public ProductFullDto getProduct(Long id) {
        InsuranceProduct p = productRepo.findById(id)
                .orElseThrow(() -> new RuntimeException("Product not found: " + id));
        return toFullDto(p);
    }

    public InsuranceProduct createProduct(InsuranceProduct product) {
        return productRepo.save(product);
    }

    public InsuranceProduct updateProduct(Long id, InsuranceProduct update) {
        InsuranceProduct p = productRepo.findById(id)
                .orElseThrow(() -> new RuntimeException("Product not found: " + id));
        p.setProductCode(update.getProductCode());
        p.setName(update.getName());
        p.setBadge(update.getBadge());
        p.setThemeColor(update.getThemeColor());
        p.setPriceLabel(update.getPriceLabel());
        p.setPriceMin(update.getPriceMin());
        p.setTagline(update.getTagline());
        p.setDescription(update.getDescription());
        p.setEnabled(update.getEnabled());
        p.setSortOrder(update.getSortOrder());
        p.setInsuranceCompany(update.getInsuranceCompany());
        p.setAgeRange(update.getAgeRange());
        p.setCoveragePeriod(update.getCoveragePeriod());
        p.setHealthMgmtServices(update.getHealthMgmtServices());
        p.setRateTableJson(update.getRateTableJson());
        p.setDrugCatalogName(update.getDrugCatalogName());
        p.setProductType(update.getProductType());
        return productRepo.save(p);
    }

    @Transactional
    public void deleteProduct(Long id) {
        coverageRepo.deleteByProductId(id);
        taskRepo.deleteByProductId(id);
        rewardRepo.deleteByProductId(id);
        upgradeRepo.deleteByProductId(id);
        faqRepo.deleteByProductId(id);
        productRepo.deleteById(id);
    }

    // ── Coverages ─────────────────────────────────────────────────────────────

    public ProductCoverage addCoverage(Long productId, ProductCoverage coverage) {
        coverage.setProductId(productId);
        return coverageRepo.save(coverage);
    }

    public void deleteCoverage(Long id) {
        coverageRepo.deleteById(id);
    }

    // ── Tasks ─────────────────────────────────────────────────────────────────

    public ProductHealthTask addTask(Long productId, ProductHealthTask task) {
        task.setProductId(productId);
        return taskRepo.save(task);
    }

    public void deleteTask(Long id) {
        taskRepo.deleteById(id);
    }

    // ── Rewards ──────────────────────────────────────────────────────────────

    public ProductReward addReward(Long productId, ProductReward reward) {
        reward.setProductId(productId);
        return rewardRepo.save(reward);
    }

    public void deleteReward(Long id) {
        rewardRepo.deleteById(id);
    }

    // ── Upgrades ─────────────────────────────────────────────────────────────

    public ProductUpgrade addUpgrade(Long productId, ProductUpgrade upgrade) {
        upgrade.setProductId(productId);
        return upgradeRepo.save(upgrade);
    }

    public void deleteUpgrade(Long id) {
        upgradeRepo.deleteById(id);
    }

    // ── FAQs ─────────────────────────────────────────────────────────────────

    public ProductFaq addFaq(Long productId, ProductFaq faq) {
        faq.setProductId(productId);
        return faqRepo.save(faq);
    }

    public void deleteFaq(Long id) {
        faqRepo.deleteById(id);
    }

    // ── Audience Rules ────────────────────────────────────────────────────────

    public List<AudienceRule> getAllRules() {
        return ruleRepo.findAllByOrderByPriorityAsc();
    }

    public AudienceRule createRule(AudienceRule rule) {
        return ruleRepo.save(rule);
    }

    public AudienceRule updateRule(Long id, AudienceRule update) {
        AudienceRule r = ruleRepo.findById(id)
                .orElseThrow(() -> new RuntimeException("Rule not found: " + id));
        r.setRuleName(update.getRuleName());
        r.setDescription(update.getDescription());
        r.setConditionsJson(update.getConditionsJson());
        r.setProductCodes(update.getProductCodes());
        r.setPriority(update.getPriority());
        r.setEnabled(update.getEnabled());
        return ruleRepo.save(r);
    }

    public void deleteRule(Long id) {
        ruleRepo.deleteById(id);
    }

    public AudienceRule toggleRule(Long id) {
        AudienceRule r = ruleRepo.findById(id)
                .orElseThrow(() -> new RuntimeException("Rule not found: " + id));
        r.setEnabled(r.getEnabled() == null || !r.getEnabled());
        return ruleRepo.save(r);
    }

    // ── Audience Tags ─────────────────────────────────────────────────────────

    public List<AudienceTag> getAllTags() {
        return tagRepo.findAllByOrderBySortOrderAscLabelAsc();
    }

    public AudienceTag createTag(AudienceTag tag) {
        if (tag.getValue() == null || tag.getValue().isBlank()) {
            throw new IllegalArgumentException("标签值不能为空");
        }
        if (tag.getLabel() == null || tag.getLabel().isBlank()) {
            throw new IllegalArgumentException("标签名称不能为空");
        }
        if (tagRepo.existsByValue(tag.getValue().trim())) {
            throw new IllegalArgumentException("标签值已存在: " + tag.getValue());
        }
        tag.setValue(tag.getValue().trim());
        tag.setLabel(tag.getLabel().trim());
        return tagRepo.save(tag);
    }

    public void deleteTag(Long id) {
        tagRepo.deleteById(id);
    }

    // ── Pathway Health Tasks ──────────────────────────────────────────────────

    public List<PathwayHealthTask> getAllPathwayTasks() {
        return pathwayTaskRepo.findAllByOrderByLayerCodeAscPathwayCodeAscSortOrderAsc();
    }

    public List<PathwayHealthTask> getPathwayTasksByPathway(String pathwayCode) {
        return pathwayTaskRepo.findByPathwayCodeOrderBySortOrderAsc(pathwayCode);
    }

    public PathwayHealthTask createPathwayTask(PathwayHealthTask task) {
        return pathwayTaskRepo.save(task);
    }

    public PathwayHealthTask updatePathwayTask(Long id, PathwayHealthTask update) {
        PathwayHealthTask t = pathwayTaskRepo.findById(id)
                .orElseThrow(() -> new RuntimeException("Task not found: " + id));
        t.setPathwayCode(update.getPathwayCode());
        t.setPathwayLabel(update.getPathwayLabel());
        t.setLayerCode(update.getLayerCode());
        t.setTaskName(update.getTaskName());
        t.setTaskType(update.getTaskType());
        t.setFrequency(update.getFrequency());
        t.setTriggerCondition(update.getTriggerCondition());
        t.setUnlockBenefit(update.getUnlockBenefit());
        t.setUnlockPoints(update.getUnlockPoints());
        t.setHealthMeaning(update.getHealthMeaning());
        t.setServiceLevel(update.getServiceLevel());
        t.setSortOrder(update.getSortOrder());
        return pathwayTaskRepo.save(t);
    }

    public void deletePathwayTask(Long id) {
        pathwayTaskRepo.deleteById(id);
    }
}
