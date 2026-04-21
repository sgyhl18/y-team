package com.hgi.healtharchive.domain.insurance;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ProductCoverageRepository extends JpaRepository<ProductCoverage, Long> {
    List<ProductCoverage> findByProductIdOrderBySortOrderAsc(Long productId);
    void deleteByProductId(Long productId);
}
