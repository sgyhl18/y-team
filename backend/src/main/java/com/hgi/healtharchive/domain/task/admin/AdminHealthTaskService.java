package com.hgi.healtharchive.domain.task.admin;

import com.hgi.healtharchive.domain.task.ProfileTask;
import com.hgi.healtharchive.domain.task.ProfileTaskRepository;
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
 * S5 补缺 A · profile_tasks 管理员侧全量查询。
 * 参保人端 {@code HealthService.getManagementTasks} 仅查单人 VISIBLE,
 * 管理员需要按 status/taskType/personaKey/doctorKey 横向过滤 + 分页。
 */
@Service
@RequiredArgsConstructor
public class AdminHealthTaskService {

    private final ProfileTaskRepository repository;

    @Transactional(readOnly = true)
    public Page<AdminHealthTaskDto> search(
            String personaKey, String doctorKey, String taskType,
            Boolean completed, String displayStatus, String sourceType,
            Pageable pageable) {
        Specification<ProfileTask> spec = buildSpec(
                personaKey, doctorKey, taskType, completed, displayStatus, sourceType);
        return repository.findAll(spec, pageable).map(AdminHealthTaskDto::from);
    }

    private Specification<ProfileTask> buildSpec(
            String personaKey, String doctorKey, String taskType,
            Boolean completed, String displayStatus, String sourceType) {
        return (root, query, cb) -> {
            List<Predicate> preds = new ArrayList<>();
            if (personaKey != null && !personaKey.isBlank()) {
                preds.add(cb.equal(root.get("personaKey"), personaKey));
            }
            if (doctorKey != null && !doctorKey.isBlank()) {
                preds.add(cb.equal(root.get("doctorKey"), doctorKey));
            }
            if (taskType != null && !taskType.isBlank()) {
                preds.add(cb.equal(root.get("taskType"), taskType));
            }
            if (completed != null) {
                preds.add(cb.equal(root.get("completed"), completed));
            }
            if (displayStatus != null && !displayStatus.isBlank()) {
                preds.add(cb.equal(root.get("displayStatus"), displayStatus));
            }
            if (sourceType != null && !sourceType.isBlank()) {
                preds.add(cb.equal(root.get("sourceType"), sourceType));
            }
            return preds.isEmpty() ? null : cb.and(preds.toArray(new Predicate[0]));
        };
    }
}
