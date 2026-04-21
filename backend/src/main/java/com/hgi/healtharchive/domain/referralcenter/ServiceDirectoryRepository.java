package com.hgi.healtharchive.domain.referralcenter;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ServiceDirectoryRepository extends JpaRepository<ServiceDirectory, Long> {
    List<ServiceDirectory> findByIsActiveTrueOrderByDepartmentAscServiceNameAsc();
    List<ServiceDirectory> findByDepartmentAndIsActiveTrueOrderByServiceNameAsc(String department);
    Optional<ServiceDirectory> findByServiceCode(String serviceCode);

    // V2.2 规则10: fast-track 服务线匹配（按科室 + 优先级排序）
    List<ServiceDirectory> findByIsFastTrackTrueAndDepartmentAndIsActiveTrueOrderByFastTrackPriorityAsc(String department);

    // V2.2 规则10: 全部 fast-track 服务（兜底列表）
    List<ServiceDirectory> findByIsFastTrackTrueAndIsActiveTrueOrderByFastTrackPriorityAsc();
}
