package com.hgi.healtharchive.domain.bundle;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ActionBundleTriggerMapRepository extends JpaRepository<ActionBundleTriggerMap, Long> {
    List<ActionBundleTriggerMap> findByEnabledTrueOrderByPriorityDesc();
}
