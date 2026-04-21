package com.hgi.healtharchive.domain.insurance;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ProductRewardRepository extends JpaRepository<ProductReward, Long> {
    List<ProductReward> findByProductIdOrderBySortOrderAsc(Long productId);
    void deleteByProductId(Long productId);
}
