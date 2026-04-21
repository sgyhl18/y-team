package com.hgi.healtharchive.domain.ltc;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LtcReviewCaseRepository extends JpaRepository<LtcReviewCase, Long> {
    List<LtcReviewCase> findAllByOrderByCreatedAtDesc();
    List<LtcReviewCase> findByResult(String result);
    Page<LtcReviewCase> findAllByOrderByCreatedAtDesc(Pageable pageable);
    Page<LtcReviewCase> findByResultOrderByCreatedAtDesc(String result, Pageable pageable);
}
