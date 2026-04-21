package com.hgi.healtharchive.domain.bundle;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ActionBundleStepDefRepository extends JpaRepository<ActionBundleStepDef, String> {
    List<ActionBundleStepDef> findByBundleCodeOrderBySequenceNoAsc(String bundleCode);
}
