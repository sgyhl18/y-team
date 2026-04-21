package com.hgi.healtharchive.domain.insurance;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ProductUpgradeRepository extends JpaRepository<ProductUpgrade, Long> {
    List<ProductUpgrade> findByProductIdOrderBySortOrderAsc(Long productId);
    void deleteByProductId(Long productId);
}
