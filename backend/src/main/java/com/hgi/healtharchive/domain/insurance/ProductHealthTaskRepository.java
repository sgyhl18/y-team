package com.hgi.healtharchive.domain.insurance;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ProductHealthTaskRepository extends JpaRepository<ProductHealthTask, Long> {
    List<ProductHealthTask> findByProductIdOrderBySortOrderAsc(Long productId);
    void deleteByProductId(Long productId);
}
