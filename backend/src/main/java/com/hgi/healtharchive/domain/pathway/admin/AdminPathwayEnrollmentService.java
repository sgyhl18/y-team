package com.hgi.healtharchive.domain.pathway.admin;

import com.hgi.healtharchive.domain.pathway.PathwayEnrollment;
import com.hgi.healtharchive.domain.pathway.PathwayEnrollmentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;

/**
 * S5 补缺 B · pathway_enrollment 管理员侧全量查询。
 * 参保人端 {@code HealthService.getDiseasePathway} 仅查单人 ACTIVE;
 * 管理员需要按 status/pathwayCode/personaKey 过滤 + 分页横向扫。
 */
@Service
@RequiredArgsConstructor
public class AdminPathwayEnrollmentService {

    private final PathwayEnrollmentRepository repository;

    @Transactional(readOnly = true)
    public Page<AdminPathwayEnrollmentDto> search(
            String personaKey, String pathwayCode, String status, String currentStageCode,
            Pageable pageable) {
        Specification<PathwayEnrollment> spec = buildSpec(
                personaKey, pathwayCode, status, currentStageCode);
        return repository.findAll(spec, pageable).map(AdminPathwayEnrollmentDto::from);
    }

    private Specification<PathwayEnrollment> buildSpec(
            String personaKey, String pathwayCode, String status, String currentStageCode) {
        return (root, query, cb) -> {
            List<Predicate> preds = new ArrayList<>();
            if (personaKey != null && !personaKey.isBlank()) {
                preds.add(cb.equal(root.get("personaKey"), personaKey));
            }
            if (pathwayCode != null && !pathwayCode.isBlank()) {
                preds.add(cb.equal(root.get("pathwayCode"), pathwayCode));
            }
            if (status != null && !status.isBlank()) {
                preds.add(cb.equal(root.get("status"), status));
            }
            if (currentStageCode != null && !currentStageCode.isBlank()) {
                preds.add(cb.equal(root.get("currentStageCode"), currentStageCode));
            }
            return preds.isEmpty() ? null : cb.and(preds.toArray(new Predicate[0]));
        };
    }
}
