# S50-L3-10 · P-09 已解锁权益历史表

> **决策依据**: `brainstorm-decisions.md` P-09 + 原则 P2
> **执行人**: Codex

---

## 1. 背景

P-09 决策:
- **持久化历史 + audit trail**
- 新建 `unlocked_benefits` 表,记录解锁时间 / 触发源 / 过期时间 / 使用时间
- FK 到 `benefit_items` 关联
- **不做快照** — 权益是合同责任必须可追溯

---

## 2. 数据库设计

### 2.1 Migration V105

```sql
CREATE TABLE unlocked_benefits (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    user_id         VARCHAR(64) NOT NULL,
    benefit_id      BIGINT NOT NULL,              -- FK to benefit_items
    unlocked_at     DATETIME(6) NOT NULL,
    trigger_source  VARCHAR(32) NOT NULL,         -- POLICY_BOUND | HGI_MILESTONE | MANUAL | CLAIM_SETTLED
    trigger_payload JSON NULL,                    -- {"policy_id": 1001, "milestone": "first_year"} 等
    expires_at      DATETIME(6) NULL,             -- 过期时间,NULL = 永久
    used_at         DATETIME(6) NULL,             -- 使用时间,NULL = 未使用
    used_order_id   BIGINT NULL,                  -- 使用此权益产生的订单 ID
    status          VARCHAR(16) NOT NULL,         -- ACTIVE | USED | EXPIRED | REVOKED

    CONSTRAINT fk_ub_benefit FOREIGN KEY (benefit_id) REFERENCES benefit_items(id),
    INDEX idx_ub_user_status (user_id, status),
    INDEX idx_ub_user_unlock (user_id, unlocked_at),
    INDEX idx_ub_expires (expires_at)
);
```

### 2.2 Seed

```sql
-- P-09 seed: 每 persona 的权益历史
INSERT INTO unlocked_benefits
  (user_id, benefit_id, unlocked_at, trigger_source, trigger_payload, expires_at, used_at, used_order_id, status)
VALUES
  -- 李先生: 2 个 active 权益
  ('li_main', 101, '2026-01-15 10:00:00', 'POLICY_BOUND',
   JSON_OBJECT('policy_id', 2001, 'product_code', 'HGI_BASIC'),
   '2027-01-15 00:00:00', NULL, NULL, 'ACTIVE'),
  ('li_main', 102, '2026-03-01 14:30:00', 'HGI_MILESTONE',
   JSON_OBJECT('milestone', 'first_followup_complete'),
   '2026-06-01 00:00:00', NULL, NULL, 'ACTIVE'),

  -- 李大爷: 1 active + 1 used + 1 expired
  ('li_father', 201, '2025-06-01 09:00:00', 'POLICY_BOUND',
   JSON_OBJECT('policy_id', 2002, 'product_code', 'LTC_L3'),
   '2026-06-01 00:00:00', NULL, NULL, 'ACTIVE'),
  ('li_father', 202, '2026-01-20 11:00:00', 'MANUAL',
   JSON_OBJECT('operator', 'zhang_doctor', 'reason', '长护照护年度福利'),
   '2026-02-20 00:00:00', '2026-02-15 16:20:00', 3001, 'USED'),
  ('li_father', 203, '2025-12-10 08:00:00', 'CLAIM_SETTLED',
   JSON_OBJECT('claim_id', 4001, 'amount', 500),
   '2026-03-10 00:00:00', NULL, NULL, 'EXPIRED'),

  -- 王大妈: 1 active
  ('li_mother', 301, '2026-02-01 15:00:00', 'HGI_MILESTONE',
   JSON_OBJECT('milestone', 'hba1c_in_range'),
   '2026-05-01 00:00:00', NULL, NULL, 'ACTIVE');
```

---

## 3. Entity

```java
@Entity
@Table(name = "unlocked_benefits")
@Getter @NoArgsConstructor @AllArgsConstructor @Builder
public class UnlockedBenefit {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private String userId;
    private Long benefitId;
    private LocalDateTime unlockedAt;
    private String triggerSource;
    @Column(columnDefinition = "JSON")
    private String triggerPayload;
    private LocalDateTime expiresAt;
    private LocalDateTime usedAt;
    private Long usedOrderId;
    private String status;   // ACTIVE | USED | EXPIRED | REVOKED

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "benefit_id", insertable = false, updatable = false)
    private BenefitItem benefit;
}
```

---

## 4. Service

```java
@Service
@RequiredArgsConstructor
public class UnlockedBenefitService {
    private final UnlockedBenefitRepository repo;
    private final ApplicationEventPublisher eventPublisher;

    /**
     * 解锁新权益
     */
    @Transactional
    public UnlockedBenefit unlock(String userId, Long benefitId, String triggerSource, Object triggerPayload, LocalDateTime expiresAt) {
        UnlockedBenefit ub = UnlockedBenefit.builder()
            .userId(userId)
            .benefitId(benefitId)
            .unlockedAt(LocalDateTime.now())
            .triggerSource(triggerSource)
            .triggerPayload(toJson(triggerPayload))
            .expiresAt(expiresAt)
            .status("ACTIVE")
            .build();
        ub = repo.save(ub);

        // 发事件触发 P/HGI 重算(P6 双轨事件)
        eventPublisher.publishEvent(new BenefitUnlockedEvent(userId, benefitId));

        return ub;
    }

    /**
     * 使用权益(标记为 USED,关联订单)
     */
    @Transactional
    public UnlockedBenefit markAsUsed(Long unlockedBenefitId, Long orderId) {
        UnlockedBenefit ub = repo.findById(unlockedBenefitId).orElseThrow();
        if (!"ACTIVE".equals(ub.getStatus())) {
            throw new BusinessException("BENEFIT_NOT_ACTIVE", "权益状态不可使用: " + ub.getStatus());
        }
        ub.setUsedAt(LocalDateTime.now());
        ub.setUsedOrderId(orderId);
        ub.setStatus("USED");
        return repo.save(ub);
    }

    /**
     * 定时清理过期权益
     */
    @Scheduled(cron = "0 0 1 * * *")  // 每日 01:00
    public void expireOldBenefits() {
        repo.findAllActiveExpiredBefore(LocalDateTime.now()).forEach(ub -> {
            ub.setStatus("EXPIRED");
            repo.save(ub);
        });
    }

    public List<UnlockedBenefit> getActiveByUser(String userId) {
        return repo.findByUserIdAndStatusOrderByUnlockedAtDesc(userId, "ACTIVE");
    }

    public List<UnlockedBenefit> getHistoryByUser(String userId) {
        return repo.findByUserIdOrderByUnlockedAtDesc(userId);
    }
}
```

---

## 5. Controller

```java
@GetMapping("/health/{personaKey}/benefits/active")
public List<UnlockedBenefit> getActive(@PathVariable String personaKey) {
    return service.getActiveByUser(personaKey);
}

@GetMapping("/health/{personaKey}/benefits/history")
public List<UnlockedBenefit> getHistory(@PathVariable String personaKey) {
    return service.getHistoryByUser(personaKey);
}
```

---

## 6. 前端对接

- `components/subpages/MyPoliciesPage.tsx` 或新增 `BenefitsHistoryPage.tsx`:
  - 按 status 分 Tab: 可使用 / 已使用 / 已过期
  - 每条展示 benefit name / 解锁时间 / 过期时间 / 触发源(友好标签)
  - 点击 active 权益 → 跳转使用入口

---

## 7. 验收

- [ ] V105 migration 成功
- [ ] Seed 加载后李大爷有 3 条记录(1 active + 1 used + 1 expired)
- [ ] markAsUsed 非 ACTIVE → 抛 BusinessException
- [ ] 01:00 scheduler 自动清理过期
- [ ] GET /active 和 /history 返回正确

## 8. 工作量: 4h
