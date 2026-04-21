package com.hgi.healtharchive.domain.resident;

import jakarta.persistence.*;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "resident_settlement_details")
@Data
public class ResidentSettlementDetail {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "mdtrt_id", length = 30)
    private String mdtrtId;

    @Column(name = "setl_id", length = 30)
    private String setlId;

    @Column(name = "feedetl_sn", length = 40)
    private String feedetlSn;

    @Column(name = "fee_ocur_time")
    private LocalDateTime feeOcurTime;

    @Column(name = "hilist_code", length = 30)
    private String hilistCode;

    @Column(name = "hilist_name", length = 200)
    private String hilistName;

    @Column(name = "chgitm_type", length = 5)
    private String chgitmType;

    @Column(name = "list_type", length = 5)
    private String listType;

    @Column(name = "det_item_fee_sumamt")
    private BigDecimal detItemFeeSumamt = BigDecimal.ZERO;

    @Column(name = "prod_name", length = 100)
    private String prodName;

    @Column(length = 50)
    private String spec;

    @Column(name = "bilg_dept_name", length = 50)
    private String bilgDeptName;
}
