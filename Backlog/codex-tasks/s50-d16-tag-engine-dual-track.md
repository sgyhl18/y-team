# S50-L3-5 · D-16 / P-07 / P-22 人群标签双轨计算引擎

> **决策依据**: `brainstorm-decisions.md` D-16 + P-07/P-22 + 原则 P6(双轨计算)
> **规则文档**: `frontend/rules/04-population-stratification.md:128-173`
> **执行人**: Codex

---

## 1. 背景

D-16 决策:
- 标签计算引擎在后端,按 7 条规则实现
- **双轨制**: 实时事件触发 + 每日夜间全量
- **保障侧事件必须纳入**(Claude 初稿盲点): `POLICY_BOUND / BENEFIT_UNLOCKED / CLAIM_SETTLED`
- 标签变动写入 `user_tag_change_log`,append-only

---

## 2. 数据库设计

### 2.1 Migration V103

```sql
-- D-16: 标签变动 append-only 审计表
CREATE TABLE user_tag_change_log (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    persona_key     VARCHAR(64) NOT NULL,
    change_type     VARCHAR(16) NOT NULL,       -- ADDED | REMOVED
    tag_value       VARCHAR(64) NOT NULL,       -- 如 'high_risk_unvisited' / 'annual_oop_high'
    trigger_source  VARCHAR(32) NOT NULL,       -- NIGHTLY_BATCH | EVENT_VITAL_RECORDED | EVENT_POLICY_BOUND 等
    trigger_payload JSON NULL,                   -- 触发事件的原始 payload,便于追溯
    computed_at     DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),

    INDEX idx_utcl_persona_time (persona_key, computed_at),
    INDEX idx_utcl_source (trigger_source, computed_at)
);

-- users 表增加 tags 列(JSON 数组)
ALTER TABLE users
    ADD COLUMN IF NOT EXISTS tags JSON NULL;
```

### 2.2 Seed

```sql
-- D-16 seed: 李大爷和王大妈的当前标签 + 历史变动
UPDATE users SET tags = JSON_ARRAY('high_risk', 'unvisited_30d', 'fall_recent') WHERE username = 'li_father';
UPDATE users SET tags = JSON_ARRAY('chronic', 'annual_oop_high') WHERE username = 'li_mother';

INSERT INTO user_tag_change_log
  (persona_key, change_type, tag_value, trigger_source, trigger_payload, computed_at)
VALUES
  ('li_father', 'ADDED', 'fall_recent', 'EVENT_INCIDENT_REPORTED',
   JSON_OBJECT('incident_id', 501, 'type', 'fall'), '2026-04-10 16:20:00'),
  ('li_father', 'ADDED', 'unvisited_30d', 'NIGHTLY_BATCH', NULL, '2026-04-12 03:05:00'),
  ('li_mother', 'ADDED', 'annual_oop_high', 'EVENT_CLAIM_SETTLED',
   JSON_OBJECT('claim_id', 1203, 'amount', 11200), '2026-04-02 11:30:00');
```

---

## 3. Service: TagEngineService

```java
@Service
@RequiredArgsConstructor
public class TagEngineService {
    private final UserRepository userRepo;
    private final UserTagChangeLogRepository logRepo;

    /**
     * D-16 规则: 7 条标签识别(依据 04-population-stratification.md:128-173)
     */
    public List<String> computeTags(String personaKey) {
        List<String> tags = new ArrayList<>();
        UserProfile profile = profileService.getProfile(personaKey);

        // 规则 1: high_risk_unvisited(R3 + 未随访 > 30 天)
        if ("R3".equals(profile.getRTier()) && daysSince(profile.getLastFollowup()) > 30) {
            tags.add("high_risk_unvisited");
        }
        // 规则 2: abnormal_7d(近 7 天有异常指标)
        if (vitalService.hasAbnormalIn(personaKey, Duration.ofDays(7))) {
            tags.add("abnormal_7d");
        }
        // 规则 3: annual_oop_high(年度自付 > 10000)
        if (claimService.getAnnualOopAmount(personaKey) > 10000) {
            tags.add("annual_oop_high");
        }
        // 规则 4: solo_living(独居,通过 emergency_contacts 数量判断)
        if (profile.getEmergencyContacts() == null || profile.getEmergencyContacts().isEmpty()) {
            tags.add("solo_living");
        }
        // 规则 5: chronic(专病队列成员)
        if (diseaseQueueService.isInAnyQueue(personaKey)) {
            tags.add("chronic");
        }
        // 规则 6: ltc_eligible(长护险资格)
        if (ltcService.isEligible(personaKey)) {
            tags.add("ltc_eligible");
        }
        // 规则 7: pending_renewal(保单即将到期 30 天内)
        if (policyService.hasPolicyExpiringWithin(personaKey, Duration.ofDays(30))) {
            tags.add("pending_renewal");
        }

        return tags;
    }

    @Transactional
    public void applyTagsWithLog(String personaKey, List<String> newTags, String triggerSource, String triggerPayloadJson) {
        User user = userRepo.findByUsername(personaKey).orElseThrow();
        List<String> oldTags = user.getTags() == null ? new ArrayList<>() : user.getTags();

        // 差集计算
        Set<String> added = new HashSet<>(newTags); added.removeAll(oldTags);
        Set<String> removed = new HashSet<>(oldTags); removed.removeAll(newTags);

        // 写 log
        for (String tag : added) {
            logRepo.save(buildLog(personaKey, "ADDED", tag, triggerSource, triggerPayloadJson));
        }
        for (String tag : removed) {
            logRepo.save(buildLog(personaKey, "REMOVED", tag, triggerSource, triggerPayloadJson));
        }

        // 更新 users.tags
        user.setTags(newTags);
        userRepo.save(user);
    }
}
```

---

## 4. 事件监听器(P6 事件轨)

```java
@Component
@RequiredArgsConstructor
public class TagRecomputeEventListener {
    private final TagEngineService tagEngine;

    // 健康侧事件
    @EventListener @Async
    public void onVitalRecorded(VitalRecordedEvent e) { recompute(e.getPersonaKey(), "EVENT_VITAL_RECORDED", e); }

    @EventListener @Async
    public void onFollowupCompleted(FollowupCompletedEvent e) { recompute(e.getPersonaKey(), "EVENT_FOLLOWUP_DONE", e); }

    // 保障侧事件(Claude 初稿盲点,P-07/P-22 决策补充)
    @EventListener @Async
    public void onPolicyBound(PolicyBoundEvent e) { recompute(e.getPersonaKey(), "EVENT_POLICY_BOUND", e); }

    @EventListener @Async
    public void onBenefitUnlocked(BenefitUnlockedEvent e) { recompute(e.getPersonaKey(), "EVENT_BENEFIT_UNLOCKED", e); }

    @EventListener @Async
    public void onClaimSettled(ClaimSettledEvent e) { recompute(e.getPersonaKey(), "EVENT_CLAIM_SETTLED", e); }

    // 照护侧事件
    @EventListener @Async
    public void onIncidentReported(IncidentReportedEvent e) { recompute(e.getPersonaKey(), "EVENT_INCIDENT_REPORTED", e); }

    private void recompute(String personaKey, String source, Object payload) {
        List<String> newTags = tagEngine.computeTags(personaKey);
        tagEngine.applyTagsWithLog(personaKey, newTags, source, toJson(payload));
    }
}
```

---

## 5. 夜间全量重算(P6 定时轨)

```java
@Component
@RequiredArgsConstructor
public class TagNightlyScheduler {
    private final TagEngineService tagEngine;
    private final UserRepository userRepo;

    @Scheduled(cron = "0 0 3 * * *")  // 每日 03:00
    public void recomputeAllTags() {
        log.info("Starting nightly tag recompute");
        userRepo.findAllActive().forEach(user -> {
            List<String> newTags = tagEngine.computeTags(user.getUsername());
            tagEngine.applyTagsWithLog(user.getUsername(), newTags, "NIGHTLY_BATCH", null);
        });
        log.info("Nightly tag recompute done");
    }
}
```

---

## 6. 前端对接

**不需要改动**:
- `DoctorResident.tags` 字段已存在,后端返回的 `users.tags` JSON 数组直接对应
- `P5_ResidentList.tsx` 的 `mapApiToResident` 已渲染 tags

**可选**(后续 Sprint):
- 管理端新增"标签变动日志"页面,展示 `user_tag_change_log`

---

## 7. 验收

- [ ] V103 migration 成功
- [ ] Seed 加载后 li_father.tags = ['high_risk', 'unvisited_30d', 'fall_recent']
- [ ] 模拟触发 `VitalRecordedEvent` → tags 自动刷新,log 增加 1 条
- [ ] 夜间 scheduler 手动触发 → 所有用户的 tags 和 log 更新
- [ ] log 含 trigger_payload 字段,可追溯触发源

## 8. 工作量: 8h
