package com.hgi.healtharchive.domain.homevisit;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ServiceCheckinReviewRepository extends JpaRepository<ServiceCheckinReview, String> {
    List<ServiceCheckinReview> findByStatusOrderBySubmittedAtAsc(String status);
}
