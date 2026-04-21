package com.hgi.healtharchive.domain.admin;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface AdminCityLtcConfigRepository extends JpaRepository<AdminCityLtcConfig, Long> {
    Optional<AdminCityLtcConfig> findByCityCode(String cityCode);
}
