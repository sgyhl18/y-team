package com.hgi.healtharchive.domain.admin;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AdminCityInsurancePlanRepository extends JpaRepository<AdminCityInsurancePlan, Long> {
    List<AdminCityInsurancePlan> findByCityCodeOrderBySortOrderAscIdAsc(String cityCode);
    void deleteByCityCode(String cityCode);
}
