package com.hgi.healtharchive.domain.ltcarchive;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

/**
 * 档案文档仓储。
 */
public interface LtcArchiveDocumentRepository extends JpaRepository<LtcArchiveDocument, Long> {

    /**
     * 查询档案下所有文档。
     */
    Page<LtcArchiveDocument> findByArchiveId(Long archiveId, Pageable pageable);

    /**
     * 查询档案下指定类型文档。
     */
    Page<LtcArchiveDocument> findByArchiveIdAndDocType(Long archiveId, String docType, Pageable pageable);

    /**
     * 按 refId 去重校验。
     */
    boolean existsByArchiveIdAndDocTypeAndDocRefId(Long archiveId, String docType, Long docRefId);

    /**
     * refId 为空时按 storageKey 去重。
     */
    boolean existsByArchiveIdAndDocTypeAndStorageKey(Long archiveId, String docType, String storageKey);
}
