package com.hgi.healtharchive.domain.recommendation;

import com.hgi.healtharchive.integration.ruleengine.local.LocalEngineBridge;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

@Component
@RequiredArgsConstructor
public class ServiceRulesFacade {

    private final ObjectProvider<LocalEngineBridge> localEngineBridgeProvider;
    private final ServiceRecommendationRuleRepository ruleRepo;

    public List<ServiceRecommendationRule> getRecommendations(String personaKey) {
        return localEngineBridge().getRecommendations(personaKey);
    }

    public List<ServiceRecommendationRule> getByScenario(String scenario, String condition) {
        List<ServiceRecommendationRule> rules =
                ruleRepo.findByTriggerScenarioAndActiveTrueOrderByPriorityAsc(scenario);

        if (condition != null && !condition.isBlank()) {
            final String cond = condition.trim();
            rules = rules.stream()
                    .filter(r -> r.getTriggerCondition() == null
                            || r.getTriggerCondition().isBlank()
                            || cond.equals(r.getTriggerCondition()))
                    .toList();
        }
        return rules;
    }

    public List<ServiceRecommendationRule> listAll() {
        return ruleRepo.findAllByOrderByTriggerScenarioAscPriorityAsc();
    }

    public ServiceRecommendationRule create(ServiceRecommendationRule rule) {
        rule.setId(null);
        rule.setCreatedAt(LocalDateTime.now());
        return ruleRepo.save(rule);
    }

    public ResponseEntity<ServiceRecommendationRule> update(Long id, ServiceRecommendationRule body) {
        return ruleRepo.findById(id).map(existing -> {
            existing.setTriggerScenario(body.getTriggerScenario());
            existing.setTriggerCondition(body.getTriggerCondition());
            existing.setServiceName(body.getServiceName());
            existing.setServiceType(body.getServiceType());
            existing.setShortDesc(body.getShortDesc());
            existing.setDetailDesc(body.getDetailDesc());
            existing.setPriceHint(body.getPriceHint());
            existing.setLinkUrl(body.getLinkUrl());
            existing.setInternalPage(body.getInternalPage());
            existing.setPriority(body.getPriority());
            existing.setActive(body.getActive());
            if (body.getSocialProofCount() != null) existing.setSocialProofCount(body.getSocialProofCount());
            if (body.getAvgRating() != null) existing.setAvgRating(body.getAvgRating());
            return ResponseEntity.ok(ruleRepo.save(existing));
        }).orElse(ResponseEntity.notFound().build());
    }

    public ResponseEntity<Map<String, Object>> toggle(Long id) {
        return ruleRepo.findById(id).map(rule -> {
            rule.setActive(!rule.getActive());
            ruleRepo.save(rule);
            return ResponseEntity.ok(Map.<String, Object>of("id", id, "active", rule.getActive()));
        }).orElse(ResponseEntity.notFound().build());
    }

    public ResponseEntity<Void> delete(Long id) {
        if (!ruleRepo.existsById(id)) return ResponseEntity.notFound().build();
        ruleRepo.deleteById(id);
        return ResponseEntity.noContent().build();
    }

    private LocalEngineBridge localEngineBridge() {
        return localEngineBridgeProvider.getObject();
    }
}
