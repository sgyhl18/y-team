package com.hgi.healtharchive.domain.ltc;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LtcDispatchOrderRepository extends JpaRepository<LtcDispatchOrder, Long> {
    List<LtcDispatchOrder> findAllByOrderByServiceDateDesc();
    List<LtcDispatchOrder> findByStatus(String status);
    List<LtcDispatchOrder> findByPersonaKey(String personaKey);
    Page<LtcDispatchOrder> findAllByOrderByServiceDateDesc(Pageable pageable);
    Page<LtcDispatchOrder> findByStatusOrderByServiceDateDesc(String status, Pageable pageable);
}
