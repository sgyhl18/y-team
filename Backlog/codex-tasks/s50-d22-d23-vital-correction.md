# S50-L3-2 · D-22 / D-23 代录更正审计 + Care Gap 自动重算

> **决策依据**: `brainstorm-decisions.md` D-22 / D-23 + 原则 P2 + P3
> **HIPAA**: §164.526 Right to Amend(修改必须留痕)
> **执行人**: Codex

---

## 1. 背景

医生代录生命体征后,如果发现录错(如把 130/80 写成 310/80),必须支持"更正"而不是"删除"。删除是不合规的,HIPAA 要求留痕。

D-22 决策:
- 代录 → 异步同步 Care Gap(5-10 秒可接受,**不自动生成工单**)
- 参保人**只读**代录数据
- 原录入医生和上级医师**可更正**,**必须留痕**

D-23 决策:
- 代录异常值**自动触发 Care Gap 重算**(可自动 DUE / CLOSED / OVERDUE)
- **"严重高风险提示 / 转诊建议"保留医生确认**(P3 human-in-the-loop)

---

## 2. 数据库设计

### 2.1 Migration V100

```sql
-- D-22/D-23: 代录数据更正 append-only 审计表
CREATE TABLE vital_correction_log (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    vital_id        BIGINT NOT NULL,               -- 关联 vitals 表
    correction_type VARCHAR(16) NOT NULL,          -- 'AMENDMENT' | 'ANNOTATION' (只允许修正或加注释,禁止 DELETE)
    original_value1 DECIMAL(10,2) NULL,            -- 原值 1 (例: 收缩压)
    original_value2 DECIMAL(10,2) NULL,            -- 原值 2 (例: 舒张压)
    corrected_value1 DECIMAL(10,2) NULL,
    corrected_value2 DECIMAL(10,2) NULL,
    reason          TEXT NOT NULL,                  -- 更正原因(强制)
    corrector_id    VARCHAR(64) NOT NULL,           -- 更正发起人
    corrector_role  VARCHAR(16) NOT NULL,           -- 'RECORDING_DOCTOR' | 'SENIOR_DOCTOR'
    created_at      DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),

    CONSTRAINT fk_vcl_vital FOREIGN KEY (vital_id) REFERENCES vitals(id),
    INDEX idx_vcl_vital (vital_id, created_at)
);

-- vitals 表增加字段: 当前有效值指针 + 更正版本
ALTER TABLE vitals
    ADD COLUMN IF NOT EXISTS correction_version INT NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS is_corrected BOOLEAN NOT NULL DEFAULT FALSE;
```

### 2.2 Seed

```sql
-- D-22 seed: 1 条示例更正(李大爷血压录错 310 改 130)
INSERT INTO vital_correction_log
  (vital_id, correction_type, original_value1, original_value2, corrected_value1, corrected_value2,
   reason, corrector_id, corrector_role, created_at)
VALUES
  (501, 'AMENDMENT', 310, 80, 130, 80,
   '原录入时数字输入错误,实际为 130/80。经与患者确认更正', 'zhang_doctor', 'RECORDING_DOCTOR', '2026-04-05 10:30:00');

UPDATE vitals SET value1 = 130, value2 = 80, correction_version = 1, is_corrected = TRUE WHERE id = 501;
```

---

## 3. Entity

```java
@Entity
@Table(name = "vital_correction_log")
@Getter @NoArgsConstructor @AllArgsConstructor @Builder
public class VitalCorrectionLog {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long vitalId;
    private String correctionType;   // AMENDMENT | ANNOTATION
    private BigDecimal originalValue1;
    private BigDecimal originalValue2;
    private BigDecimal correctedValue1;
    private BigDecimal correctedValue2;
    private String reason;
    private String correctorId;
    private String correctorRole;   // RECORDING_DOCTOR | SENIOR_DOCTOR
    private LocalDateTime createdAt;

    @PrePersist void prePersist() { if (createdAt == null) createdAt = LocalDateTime.now(); }
}
```

---

## 4. Service

```java
@Service
@RequiredArgsConstructor
public class VitalCorrectionService {
    private final VitalRepository vitalRepo;
    private final VitalCorrectionLogRepository logRepo;
    private final ApplicationEventPublisher eventPublisher;

    @Transactional
    public VitalCorrectionLog correctVital(
        Long vitalId,
        BigDecimal correctedValue1,
        BigDecimal correctedValue2,
        String reason,
        String correctorId,
        String correctorRole
    ) {
        Vital vital = vitalRepo.findById(vitalId).orElseThrow();

        // 权限校验: 只有原录入医生 或 上级医师可更正
        if (!correctorId.equals(vital.getRecorderId()) && !"SENIOR_DOCTOR".equals(correctorRole)) {
            throw new ForbiddenException("只有原录入医生或上级医师可更正");
        }
        if (reason == null || reason.trim().isEmpty()) {
            throw new BadRequestException("更正原因必填");
        }

        // 1. 写 log (append-only)
        VitalCorrectionLog log = logRepo.save(VitalCorrectionLog.builder()
            .vitalId(vitalId)
            .correctionType("AMENDMENT")
            .originalValue1(vital.getValue1())
            .originalValue2(vital.getValue2())
            .correctedValue1(correctedValue1)
            .correctedValue2(correctedValue2)
            .reason(reason)
            .correctorId(correctorId)
            .correctorRole(correctorRole)
            .build());

        // 2. 更新 vitals 表当前值
        vital.setValue1(correctedValue1);
        vital.setValue2(correctedValue2);
        vital.setCorrectionVersion(vital.getCorrectionVersion() + 1);
        vital.setIsCorrected(true);
        vitalRepo.save(vital);

        // 3. 发送 VITAL_CORRECTED 事件,触发 Care Gap 重算(D-23)
        // P3: Care Gap 状态机可自动变,但不自动生成"转诊建议"工单
        eventPublisher.publishEvent(new VitalCorrectedEvent(vitalId, vital.getMetricType(), vital.getValue1()));

        return log;
    }

    public List<VitalCorrectionLog> getCorrectionHistory(Long vitalId) {
        return logRepo.findByVitalIdOrderByCreatedAtAsc(vitalId);
    }
}
```

---

## 5. Care Gap 事件监听器(D-23)

```java
@Component
@RequiredArgsConstructor
public class VitalCorrectedListener {
    private final CareGapEngineService careGapService;

    @Async
    @EventListener
    public void onVitalCorrected(VitalCorrectedEvent event) {
        // 异步触发 Care Gap 重算,按 closeConditionsJson 已有阈值判断
        // P3: 这里只做状态变更(DUE→CLOSED / DUE→OVERDUE),
        //     不自动发送"建议转诊"推送给参保人,那需要医生确认
        careGapService.recomputeForVital(event.getVitalId());
    }
}
```

---

## 6. Controller

```java
@PutMapping("/doctor/vitals/{vitalId}")
public VitalCorrectionLog correctVital(
    @PathVariable Long vitalId,
    @RequestBody VitalCorrectionRequest req,
    @AuthenticationPrincipal UserDetails operator
) {
    return correctionService.correctVital(
        vitalId,
        req.getValue1(),
        req.getValue2(),
        req.getReason(),
        operator.getUsername(),
        req.getRole()  // RECORDING_DOCTOR | SENIOR_DOCTOR
    );
}

@GetMapping("/doctor/vitals/{vitalId}/correction-history")
public List<VitalCorrectionLog> getHistory(@PathVariable Long vitalId) {
    return correctionService.getCorrectionHistory(vitalId);
}
```

---

## 7. 前端对接点

- 家医端 `P11_IndicatorTrends.tsx` 指标卡片增加"更正"按钮
- 点击后弹出更正表单(新值 + 原因必填)
- 调用 `PUT /doctor/vitals/{id}`
- 指标详情页增加"更正历史" Tab,调用 `GET /doctor/vitals/{id}/correction-history`
- 参保人端显示更正后的值(只读),**不显示**"更正"按钮(P1 参保人只读)

---

## 8. 验收标准

- [ ] V100 migration 成功
- [ ] Seed 加载后 vital 501 显示 value1=130,correction_version=1,is_corrected=TRUE
- [ ] 非原录入医生 + 非上级 尝试更正 → 403
- [ ] 更正无 reason → 400
- [ ] 更正成功后 Care Gap 异步重算,log 为 DEBUG 级别可观测
- [ ] 参保人端接口不返回"更正"操作入口

---

## 9. 工作量: 5h
