package com.hgi.healtharchive.domain.admin;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface AdminCityConfigRepository extends JpaRepository<AdminCityConfig, Long> {
    List<AdminCityConfig> findAllByOrderByIdAsc();
    java.util.Optional<AdminCityConfig> findByCode(String code);
}
