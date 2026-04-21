package com.hgi.healtharchive.domain.ltcarchive;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

/**
 * 档案主表仓储。
 */
public interface LtcArchiveRepository extends JpaRepository<LtcArchive, Long> {

    /**
     * 按档案编号查询。
     */
    Optional<LtcArchive> findByArchiveNo(String archiveNo);

    /**
     * 按专员查询分页列表。
     */
    Page<LtcArchive> findBySpecialistKey(String specialistKey, Pageable pageable);

    /**
     * 按患者姓名模糊查询。
     */
    Page<LtcArchive> findByPatientNameContaining(String name, Pageable pageable);
}
