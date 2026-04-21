package com.hgi.healtharchive.domain.insurance;

import com.hgi.healtharchive.common.ApiResponse;
import com.hgi.healtharchive.domain.insurance.InsuranceAdminService.ProductFullDto;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/admin/insurance")
@RequiredArgsConstructor
public class InsuranceAdminController {

    private final InsuranceAdminService service;

    // ── Products ─────────────────────────────────────────────────────────────

    @GetMapping("/products")
    public ApiResponse<List<ProductFullDto>> getAllProducts() {
        return ApiResponse.ok(service.getAllProducts());
    }

    @GetMapping("/products/all")
    public ApiResponse<List<ProductFullDto>> getAllProductsForPlatform() {
        return ApiResponse.ok(service.getAllProducts());
    }

    @GetMapping("/products/{id}")
    public ApiResponse<ProductFullDto> getProduct(@PathVariable Long id) {
        return ApiResponse.ok(service.getProduct(id));
    }

    @PostMapping("/products")
    public ApiResponse<InsuranceProduct> createProduct(@RequestBody InsuranceProduct product) {
        return ApiResponse.ok(service.createProduct(product));
    }

    @PutMapping("/products/{id}")
    public ApiResponse<InsuranceProduct> updateProduct(@PathVariable Long id,
                                                       @RequestBody InsuranceProduct product) {
        return ApiResponse.ok(service.updateProduct(id, product));
    }

    @DeleteMapping("/products/{id}")
    public ApiResponse<Void> deleteProduct(@PathVariable Long id) {
        service.deleteProduct(id);
        return ApiResponse.ok(null);
    }

    // ── Coverages ─────────────────────────────────────────────────────────────

    @PostMapping("/products/{productId}/coverages")
    public ApiResponse<ProductCoverage> addCoverage(@PathVariable Long productId,
                                                    @RequestBody ProductCoverage coverage) {
        return ApiResponse.ok(service.addCoverage(productId, coverage));
    }

    @DeleteMapping("/products/{productId}/coverages/{id}")
    public ApiResponse<Void> deleteCoverage(@PathVariable Long productId, @PathVariable Long id) {
        service.deleteCoverage(id);
        return ApiResponse.ok(null);
    }

    // ── Tasks ─────────────────────────────────────────────────────────────────

    @PostMapping("/products/{productId}/tasks")
    public ApiResponse<ProductHealthTask> addTask(@PathVariable Long productId,
                                                  @RequestBody ProductHealthTask task) {
        return ApiResponse.ok(service.addTask(productId, task));
    }

    @DeleteMapping("/products/{productId}/tasks/{id}")
    public ApiResponse<Void> deleteTask(@PathVariable Long productId, @PathVariable Long id) {
        service.deleteTask(id);
        return ApiResponse.ok(null);
    }

    // ── Rewards ──────────────────────────────────────────────────────────────

    @PostMapping("/products/{productId}/rewards")
    public ApiResponse<ProductReward> addReward(@PathVariable Long productId,
                                                @RequestBody ProductReward reward) {
        return ApiResponse.ok(service.addReward(productId, reward));
    }

    @DeleteMapping("/products/{productId}/rewards/{id}")
    public ApiResponse<Void> deleteReward(@PathVariable Long productId, @PathVariable Long id) {
        service.deleteReward(id);
        return ApiResponse.ok(null);
    }

    // ── Upgrades ─────────────────────────────────────────────────────────────

    @PostMapping("/products/{productId}/upgrades")
    public ApiResponse<ProductUpgrade> addUpgrade(@PathVariable Long productId,
                                                  @RequestBody ProductUpgrade upgrade) {
        return ApiResponse.ok(service.addUpgrade(productId, upgrade));
    }

    @DeleteMapping("/products/{productId}/upgrades/{id}")
    public ApiResponse<Void> deleteUpgrade(@PathVariable Long productId, @PathVariable Long id) {
        service.deleteUpgrade(id);
        return ApiResponse.ok(null);
    }

    // ── FAQs ─────────────────────────────────────────────────────────────────

    @PostMapping("/products/{productId}/faqs")
    public ApiResponse<ProductFaq> addFaq(@PathVariable Long productId,
                                          @RequestBody ProductFaq faq) {
        return ApiResponse.ok(service.addFaq(productId, faq));
    }

    @DeleteMapping("/products/{productId}/faqs/{id}")
    public ApiResponse<Void> deleteFaq(@PathVariable Long productId, @PathVariable Long id) {
        service.deleteFaq(id);
        return ApiResponse.ok(null);
    }

    // ── Audience Rules ────────────────────────────────────────────────────────

    @GetMapping("/rules")
    public ApiResponse<List<AudienceRule>> getAllRules() {
        return ApiResponse.ok(service.getAllRules());
    }

    @PostMapping("/rules")
    public ApiResponse<AudienceRule> createRule(@RequestBody AudienceRule rule) {
        return ApiResponse.ok(service.createRule(rule));
    }

    @PutMapping("/rules/{id}")
    public ApiResponse<AudienceRule> updateRule(@PathVariable Long id,
                                                @RequestBody AudienceRule rule) {
        return ApiResponse.ok(service.updateRule(id, rule));
    }

    @DeleteMapping("/rules/{id}")
    public ApiResponse<Void> deleteRule(@PathVariable Long id) {
        service.deleteRule(id);
        return ApiResponse.ok(null);
    }

    @PatchMapping("/rules/{id}/toggle")
    public ApiResponse<AudienceRule> toggleRule(@PathVariable Long id) {
        return ApiResponse.ok(service.toggleRule(id));
    }

    // ── Audience Tags ─────────────────────────────────────────────────────────

    @GetMapping("/tags")
    public ApiResponse<List<AudienceTag>> getAllTags() {
        return ApiResponse.ok(service.getAllTags());
    }

    @PostMapping("/tags")
    public ApiResponse<AudienceTag> createTag(@RequestBody AudienceTag tag) {
        return ApiResponse.ok(service.createTag(tag));
    }

    @DeleteMapping("/tags/{id}")
    public ApiResponse<Void> deleteTag(@PathVariable Long id) {
        service.deleteTag(id);
        return ApiResponse.ok(null);
    }

    // ── Pathway Health Tasks ──────────────────────────────────────────────────

    @GetMapping("/pathway-tasks")
    public ApiResponse<List<PathwayHealthTask>> getAllPathwayTasks() {
        return ApiResponse.ok(service.getAllPathwayTasks());
    }

    @PostMapping("/pathway-tasks")
    public ApiResponse<PathwayHealthTask> createPathwayTask(@RequestBody PathwayHealthTask task) {
        return ApiResponse.ok(service.createPathwayTask(task));
    }

    @PutMapping("/pathway-tasks/{id}")
    public ApiResponse<PathwayHealthTask> updatePathwayTask(@PathVariable Long id,
                                                            @RequestBody PathwayHealthTask task) {
        return ApiResponse.ok(service.updatePathwayTask(id, task));
    }

    @DeleteMapping("/pathway-tasks/{id}")
    public ApiResponse<Void> deletePathwayTask(@PathVariable Long id) {
        service.deletePathwayTask(id);
        return ApiResponse.ok(null);
    }
}
