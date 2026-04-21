package com.hgi.healtharchive.domain.admin;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SupervisingDoctorRepository extends JpaRepository<SupervisingDoctor, Long> {
    List<SupervisingDoctor> findAllByOrderBySortOrderAsc();
}
