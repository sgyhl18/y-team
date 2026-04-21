package com.hgi.healtharchive.domain.ltcarchive;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * 天津长护险全周期档案主实体。
 * 一人一档，编号格式 TJ-LTC-YYYYMMDD-NNNN。
 */
@Entity
@Table(name = "ltc_archive")
@Data
@NoArgsConstructor
public class LtcArchive {

    /** 主键。 */
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** 档案编号 TJ-LTC-YYYYMMDD-NNNN。 */
    @Column(name = "archive_no", nullable = false, unique = true, length = 32)
    private String archiveNo;

    /** 参保人标识。 */
    @Column(name = "persona_key", nullable = false, length = 64)
    private String personaKey;

    /** 参保人姓名。 */
    @Column(name = "patient_name", nullable = false, length = 100)
    private String patientName;

    /** 脱敏身份证号。 */
    @Column(name = "id_card_masked", length = 22)
    private String idCardMasked;

    /** 责任专员标识。 */
    @Column(name = "specialist_key", nullable = false, length = 64)
    private String specialistKey;

    /** 状态: ACTIVE / CLOSED。 */
    @Column(nullable = false, length = 20)
    private String status = "ACTIVE";

    /** 创建时间。 */
    @Column(name = "created_at")
    private LocalDateTime createdAt;

    /** 更新时间。 */
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}
