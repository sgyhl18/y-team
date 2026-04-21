package com.hgi.healtharchive.domain.resident;

import jakarta.persistence.*;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "resident_settlements")
@Data
public class ResidentSettlement {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", nullable = false, length = 50)
    private String personaKey;

    @Column(name = "mdtrt_id", length = 30)
    private String mdtrtId;

    @Column(name = "setl_id", length = 30)
    private String setlId;

    @Column(name = "setl_time")
    private LocalDateTime setlTime;

    @Column(name = "med_mdtrt_type", length = 5)
    private String medMdtrtType;

    @Column(name = "med_type", length = 10)
    private String medType;

    @Column(name = "fixmedins_name", length = 100)
    private String fixmedinsName;

    @Column(name = "hosp_lv", length = 5)
    private String hospLv;

    @Column(name = "bgn_date")
    private LocalDate bgnDate;

    @Column(name = "end_date")
    private LocalDate endDate;

    @Column(name = "medfee_sumamt")
    private BigDecimal medfeeSumamt = BigDecimal.ZERO;

    @Column(name = "hifp_pay")
    private BigDecimal hifpPay = BigDecimal.ZERO;

    @Column(name = "fund_pay_sum")
    private BigDecimal fundPaySum = BigDecimal.ZERO;

    @Column(name = "psn_part_lump_sum")
    private BigDecimal psnPartLumpSum = BigDecimal.ZERO;

    @Column(name = "acct_pay")
    private BigDecimal acctPay = BigDecimal.ZERO;

    @Column(name = "cash_pay")
    private BigDecimal cashPay = BigDecimal.ZERO;

    @Column(name = "refd_setl_flag", columnDefinition = "TINYINT")
    private Integer refdSetlFlag = 0;

    @Column(name = "dise_codg", length = 20)
    private String diseCodg;

    @Column(name = "dise_name", length = 100)
    private String diseName;
}
