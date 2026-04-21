package com.hgi.healtharchive.domain.ltcconfig;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface LtcServiceItemRepository extends JpaRepository<LtcServiceItem, Long> {
    List<LtcServiceItem> findAllByOrderByCodeAsc();
    List<LtcServiceItem> findByCategory(String category);
    List<LtcServiceItem> findByStatus(String status);
    Optional<LtcServiceItem> findByCode(String code);
}
