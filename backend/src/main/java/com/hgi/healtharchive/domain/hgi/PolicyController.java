package com.hgi.healtharchive.domain.hgi;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.domain.task.ProfileTask;
import com.hgi.healtharchive.domain.task.ProfileTaskRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("/policies")
@RequiredArgsConstructor
public class PolicyController {

    private static final Set<String> HEALTH_TASK_TYPES = Set.of(
            "MONITORING", "ASSESSMENT", "SCREENING", "LAB", "FOLLOWUP", "EDUCATION", "EXERCISE");

    private final MemberPolicyRepository policyRepo;
    private final CommercialProductRepository productRepo;
    private final ProfileTaskRepository profileTaskRepository;

    /** Returns all active commercial products, each annotated with whether the member holds it. */
    @GetMapping("/{key}")
    public ApiResponse<List<Map<String, Object>>> getMyPolicies(@PathVariable String key) {
        List<MemberPolicy> held = policyRepo.findByPersonaKeyAndActiveTrue(key);
        Set<String> heldCodes = new HashSet<>();
        for (MemberPolicy p : held) heldCodes.add(p.getProductCode());

        List<CommercialProduct> allProducts = productRepo.findByActiveOrderById(true);
        List<Map<String, Object>> result = new ArrayList<>();
        for (CommercialProduct p : allProducts) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("productCode",   p.getProductCode());
            item.put("productName",   p.getProductName());
            item.put("productType",   p.getProductType());
            item.put("annualPremium", p.getAnnualPremium());
            item.put("description",   p.getDescription() != null ? p.getDescription() : "");
            item.put("held",          heldCodes.contains(p.getProductCode()));
            result.add(item);
        }
        return ApiResponse.ok(result);
    }

    /** Mark a product as held by this member (upsert). */
    @PostMapping("/{key}/{productCode}")
    public ApiResponse<Void> addPolicy(@PathVariable String key,
                                       @PathVariable String productCode) {
        policyRepo.findByPersonaKeyAndProductCode(key, productCode).ifPresentOrElse(
            p -> { p.setActive(true); policyRepo.save(p); },
            () -> {
                MemberPolicy p = new MemberPolicy();
                p.setPersonaKey(key);
                p.setProductCode(productCode);
                p.setActive(true);
                p.setCreatedAt(LocalDateTime.now());
                policyRepo.save(p);
            }
        );
        return ApiResponse.ok(null);
    }

    /** Mark a product as no longer held (soft delete). */
    @DeleteMapping("/{key}/{productCode}")
    public ApiResponse<Void> removePolicy(@PathVariable String key,
                                          @PathVariable String productCode) {
        policyRepo.findByPersonaKeyAndProductCode(key, productCode).ifPresent(p -> {
            p.setActive(false);
            policyRepo.save(p);
        });
        return ApiResponse.ok(null);
    }

    @GetMapping("/{key}/{productCode}/detail")
    public ApiResponse<Map<String, Object>> getPolicyDetail(@PathVariable String key,
                                                            @PathVariable String productCode) {
        MemberPolicy policy = policyRepo.findByPersonaKeyAndProductCode(key, productCode)
            .filter(p -> Boolean.TRUE.equals(p.getActive()))
            .orElseThrow(() -> new IllegalArgumentException("Policy not found: " + key + "/" + productCode));
        CommercialProduct product = productRepo.findByActiveOrderById(true).stream()
            .filter(p -> productCode.equals(p.getProductCode()))
            .findFirst()
            .orElse(null);

        List<Map<String, Object>> healthTasks = profileTaskRepository
                .findByPersonaKeyAndCompletedFalseOrderByPriorityDesc(key).stream()
                .filter(task -> isHealthTask(task.getTaskType()))
                .sorted(Comparator.comparing(ProfileTask::getId, Comparator.nullsLast(Comparator.naturalOrder())))
                .map(this::toHealthTask)
                .toList();

        LocalDateTime createdAt = policy.getCreatedAt();
        var detail = new LinkedHashMap<String, Object>();
        detail.put("productCode", product != null ? product.getProductCode() : policy.getProductCode());
        detail.put("productName", product != null ? product.getProductName() : policy.getProductCode());
        detail.put("productType", product != null ? product.getProductType() : null);
        detail.put("annualPremium", product != null ? product.getAnnualPremium() : null);
        detail.put("description", product != null && product.getDescription() != null ? product.getDescription() : "");
        detail.put("policyNo", policy.getPolicyNo() != null ? policy.getPolicyNo() : "");
        detail.put("insurer", policy.getInsurerName() != null ? policy.getInsurerName() : "");
        detail.put("policyStatus", "保障中");
        detail.put("startDate", createdAt != null ? createdAt.toLocalDate().toString() : null);
        detail.put("endDate", createdAt != null ? createdAt.toLocalDate().plusYears(1).minusDays(1).toString() : null);
        detail.put("daysUntilExpiry", createdAt != null
            ? java.time.temporal.ChronoUnit.DAYS.between(
                java.time.LocalDate.now(),
                createdAt.toLocalDate().plusYears(1).minusDays(1))
            : null);
        detail.put("healthTasks", healthTasks);
        detail.put("upgradeReward", null);
        return ApiResponse.ok(detail);
    }

    private Map<String, Object> toHealthTask(ProfileTask task) {
        Map<String, Object> item = new LinkedHashMap<>();
        item.put("label", task.getTitle() != null ? task.getTitle() : "健康任务");
        item.put("status", "pending");
        item.put("detail", task.getDescription() != null && !task.getDescription().isBlank()
                ? task.getDescription()
                : "待完成");
        return item;
    }

    private boolean isHealthTask(String taskType) {
        return taskType != null && HEALTH_TASK_TYPES.contains(taskType.toUpperCase(Locale.ROOT));
    }
}
