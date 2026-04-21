package com.hgi.healtharchive.domain.ltcdispatch;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LtcCaregiverRepository extends JpaRepository<LtcCaregiver, Long> {
    List<LtcCaregiver> findByAvailableTrue();
    java.util.Optional<LtcCaregiver> findTopByNameOrderByIdDesc(String name);
}
