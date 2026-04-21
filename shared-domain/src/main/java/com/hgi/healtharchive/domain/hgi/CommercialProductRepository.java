package com.hgi.healtharchive.domain.hgi;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CommercialProductRepository extends JpaRepository<CommercialProduct, Long> {

    List<CommercialProduct> findByActiveOrderById(boolean active);
}
