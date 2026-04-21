package com.hgi.healtharchive.domain.bundle;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ActionBundleDefRepository extends JpaRepository<ActionBundleDef, String> {
    List<ActionBundleDef> findByEnabledTrue();
}
