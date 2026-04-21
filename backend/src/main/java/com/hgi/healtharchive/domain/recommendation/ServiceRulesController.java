package com.hgi.healtharchive.domain.recommendation;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@RestController
@RequiredArgsConstructor
public class ServiceRulesController {

    private final ServiceRulesFacade facade;

    // ── Patient-facing: personalized recommendations ──────────────────────

    @GetMapping("/health/{personaKey}/recommendations")
    public List<ServiceRecommendationRule> getRecommendations(@PathVariable String personaKey) {
        return facade.getRecommendations(personaKey);
    }

    // ── Patient-facing: fetch active rules for a scenario ─────────────────

    @GetMapping("/service-rules")
    public List<ServiceRecommendationRule> getByScenario(
            @RequestParam String scenario,
            @RequestParam(required = false) String condition) {
        return facade.getByScenario(scenario, condition);
    }

    // ── Admin CRUD ─────────────────────────────────────────────────────────

    @GetMapping("/admin/service-rules")
    public List<ServiceRecommendationRule> listAll() {
        return facade.listAll();
    }

    @PostMapping("/admin/service-rules")
    public ServiceRecommendationRule create(@RequestBody ServiceRecommendationRule rule) {
        return facade.create(rule);
    }

    @PutMapping("/admin/service-rules/{id}")
    public ResponseEntity<ServiceRecommendationRule> update(
            @PathVariable Long id, @RequestBody ServiceRecommendationRule body) {
        return facade.update(id, body);
    }

    @PatchMapping("/admin/service-rules/{id}/toggle")
    public ResponseEntity<Map<String, Object>> toggle(@PathVariable Long id) {
        return facade.toggle(id);
    }

    @DeleteMapping("/admin/service-rules/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        return facade.delete(id);
    }
}
