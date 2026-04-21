package com.hgi.healtharchive.domain.plan;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CarePlanDefRepository extends JpaRepository<CarePlanDef, String> {
    List<CarePlanDef> findByEnabledTrue();
}
