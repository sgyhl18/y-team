package com.hgi.healtharchive.domain.admin;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface DoctorProfileRepository extends JpaRepository<DoctorProfile, Long> {
    Optional<DoctorProfile> findByDoctorKey(String doctorKey);
    Optional<DoctorProfile> findByPhone(String phone);
    Optional<DoctorProfile> findByName(String name);
}
