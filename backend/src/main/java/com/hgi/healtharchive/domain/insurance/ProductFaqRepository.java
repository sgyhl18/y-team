package com.hgi.healtharchive.domain.insurance;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ProductFaqRepository extends JpaRepository<ProductFaq, Long> {
    List<ProductFaq> findByProductIdOrderBySortOrderAsc(Long productId);
    void deleteByProductId(Long productId);
}
