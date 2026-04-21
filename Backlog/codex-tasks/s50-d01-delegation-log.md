# S50-L3-1 · D-01 工单转派审计日志

> **决策依据**: `brainstorm-decisions.md` 第二部分 D-01 + 原则 P2(Append-Only Audit)
> **覆盖问题**: question-list-v2.md D-01 派任务转派
> **Claude 前端现状**: `doctor/pages/P20_ReferralCreate.tsx` + `doctor/api.ts:582-609` 已就绪,等后端接
> **执行人**: Codex

---

## 1. 背景

现状:`workorders` 表有 `assignee_id` 当前责任人字段,但每次转派只是 UPDATE,**没有历史追溯**。这违反 HIPAA §164.312(c)(1) integrity audit 要求。

目标:新增 `workorder_delegation_log` append-only 审计表,每次转派 UPDATE+INSERT 事务执行,支持 3 跳限制。

---

## 2. 数据库设计

### 2.1 Migration V99

文件: `backend/src/main/resources/db/migration/V99__workorder_delegation_log.sql`

```sql
-- D-01: 工单转派 append-only 审计表
-- 依据: brainstorm-decisions.md D-01 + 原则 P2
CREATE TABLE workorder_delegation_log (
    id              BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    workorder_id    BIGINT       NOT NULL,
    from_assignee   VARCHAR(64)  NULL,           -- 原责任人 personaKey / username,初次创建时为 NULL
    to_assignee     VARCHAR(64)  NOT NULL,       -- 新责任人
    mode            VARCHAR(32)  NOT NULL,       -- 'referral' | 'delegate' | 'escalate' | 'referral_intra_team'
    reason          TEXT         NULL,           -- 转派原因
    operator_id     VARCHAR(64)  NOT NULL,       -- 发起转派的操作员(用户或系统)
    hop_number      INT          NOT NULL,       -- 第几跳(1-3),超过 3 需督导介入
    created_at      DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),

    CONSTRAINT fk_wdl_workorder FOREIGN KEY (workorder_id) REFERENCES workorders(id),
    INDEX idx_wdl_workorder_created (workorder_id, created_at),
    INDEX idx_wdl_to_assignee (to_assignee, created_at)
);

-- workorders 表补字段(如果没有)
ALTER TABLE workorders
    ADD COLUMN IF NOT EXISTS current_hop_count INT NOT NULL DEFAULT 0 COMMENT 'D-01: 当前转派跳数,max 3';
```

### 2.2 Seed 数据(`data.sql` 或单独 seed 文件)

```sql
-- D-01 seed: 2 条示例转派历史,展示完整链路
INSERT INTO workorder_delegation_log
  (workorder_id, from_assignee, to_assignee, mode, reason, operator_id, hop_number, created_at)
VALUES
  -- 场景 1: li_father 脑卒中任务,从 zhang_doctor 转派给 team_panel
  (1001, 'zhang_doctor', 'wang_doctor', 'delegate', '团队内转派,更熟悉脑卒中康复', 'zhang_doctor', 1, '2026-03-10 14:30:00'),
  (1001, 'wang_doctor', 'li_senior_doctor', 'escalate', '血压异常升级处置', 'wang_doctor', 2, '2026-03-12 09:15:00'),

  -- 场景 2: li_mother 糖尿病任务,首次派单
  (1002, NULL, 'zhang_doctor', 'referral', '系统派单', 'system', 1, '2026-04-01 08:00:00');

UPDATE workorders SET current_hop_count = 2 WHERE id = 1001;
UPDATE workorders SET current_hop_count = 1 WHERE id = 1002;
```

---

## 3. JPA Entity

文件: `backend/src/main/java/com/gryby/doctor/entity/WorkorderDelegationLog.java`

```java
@Entity
@Table(name = "workorder_delegation_log")
@Getter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class WorkorderDelegationLog {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "workorder_id", nullable = false)
    private Long workorderId;

    @Column(name = "from_assignee", length = 64)
    private String fromAssignee;  // nullable (首次创建)

    @Column(name = "to_assignee", length = 64, nullable = false)
    private String toAssignee;

    @Column(length = 32, nullable = false)
    private String mode;  // referral / delegate / escalate / referral_intra_team

    @Column(columnDefinition = "TEXT")
    private String reason;

    @Column(name = "operator_id", length = 64, nullable = false)
    private String operatorId;

    @Column(name = "hop_number", nullable = false)
    private Integer hopNumber;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    public void prePersist() {
        if (createdAt == null) createdAt = LocalDateTime.now();
    }
}
```

---

## 4. Repository

```java
public interface WorkorderDelegationLogRepository extends JpaRepository<WorkorderDelegationLog, Long> {
    List<WorkorderDelegationLog> findByWorkorderIdOrderByCreatedAtAsc(Long workorderId);

    @Query("SELECT MAX(l.hopNumber) FROM WorkorderDelegationLog l WHERE l.workorderId = :workorderId")
    Integer findMaxHopNumber(@Param("workorderId") Long workorderId);
}
```

---

## 5. Service 实现

```java
@Service
@RequiredArgsConstructor
@Slf4j
public class WorkorderDelegationService {
    private final WorkorderRepository workorderRepo;
    private final WorkorderDelegationLogRepository logRepo;

    private static final int MAX_HOP_COUNT = 3;  // D-01 决策: 最多 3 跳

    @Transactional
    public WorkorderDelegationLog delegate(
        Long workorderId,
        String fromAssignee,   // 可 null (首次创建)
        String toAssignee,
        String mode,
        String reason,
        String operatorId
    ) {
        Workorder wo = workorderRepo.findById(workorderId)
            .orElseThrow(() -> new NotFoundException("Workorder not found: " + workorderId));

        int currentHop = wo.getCurrentHopCount() == null ? 0 : wo.getCurrentHopCount();
        int nextHop = currentHop + 1;

        if (nextHop > MAX_HOP_COUNT) {
            throw new BusinessException(
                "WORKORDER_DELEGATION_HOP_LIMIT",
                "该工单已转派 " + currentHop + " 次,达到上限。需督导介入。"
            );
        }

        // 1. UPDATE workorders.assignee_id + current_hop_count
        wo.setAssigneeId(toAssignee);
        wo.setCurrentHopCount(nextHop);
        workorderRepo.save(wo);

        // 2. INSERT log
        WorkorderDelegationLog log = WorkorderDelegationLog.builder()
            .workorderId(workorderId)
            .fromAssignee(fromAssignee)
            .toAssignee(toAssignee)
            .mode(mode)
            .reason(reason)
            .operatorId(operatorId)
            .hopNumber(nextHop)
            .build();

        return logRepo.save(log);
    }

    public List<WorkorderDelegationLog> getHistoryChain(Long workorderId) {
        return logRepo.findByWorkorderIdOrderByCreatedAtAsc(workorderId);
    }
}
```

---

## 6. Controller 改造

修改 `DoctorCrossendController.createReferral()`:

```java
@PostMapping("/crossend/referrals")
@Transactional
public ResponseEntity<ReferralResponse> createReferral(
    @RequestBody CreateReferralReq req,
    @AuthenticationPrincipal UserDetails operator
) {
    // 调用 service
    WorkorderDelegationLog log = delegationService.delegate(
        req.getWorkorderId(),
        req.getFromAssignee(),   // 可从 workorder 当前 assignee 推断
        req.getTargetName(),
        req.getMode(),
        req.getReason(),
        operator.getUsername()
    );

    // 返回新工单 + 转派链路
    return ResponseEntity.ok(ReferralResponse.builder()
        .workorderId(log.getWorkorderId())
        .currentAssignee(log.getToAssignee())
        .hopNumber(log.getHopNumber())
        .delegationHistory(delegationService.getHistoryChain(log.getWorkorderId()))
        .build());
}
```

---

## 7. 前端对接点

**不需要改动**(前端已就绪):
- `doctor/api.ts` 的 `createReferral()` 直接调用 `/doctor/crossend/referrals`
- 返回的 `delegationHistory` 字段可以在 `P20_ReferralCreate.tsx` 成功弹窗里展示转派链路

**可选 UX 增强**(后续 Sprint):
- 在任务详情页加"转派历史"区块,调用 `GET /workorders/{id}/delegation-history`

---

## 8. 测试

### 8.1 Unit Test

```java
@Test
public void testDelegate_MaxHopLimit() {
    // Given: workorder 已转派 3 次
    // When: 第 4 次转派
    // Then: 抛 BusinessException "WORKORDER_DELEGATION_HOP_LIMIT"
}

@Test
public void testDelegate_TransactionRollback() {
    // Given: INSERT log 抛异常
    // When: UPDATE workorder 也应回滚
    // Then: workorder.assignee_id 未变更
}
```

### 8.2 Integration Test

```java
@SpringBootTest
public void testCreateReferral_Endpoint() {
    // POST /doctor/crossend/referrals 带 mode=delegate
    // 验证 workorders 表 assignee_id 更新
    // 验证 workorder_delegation_log 新增 1 条记录
    // 验证响应含 delegationHistory 数组
}
```

---

## 9. 验收标准

- [ ] V99 migration 执行成功,表结构符合设计
- [ ] Seed 数据加载后,GET /workorders/1001/delegation-history 返回 2 条历史
- [ ] 第 4 次转派返回 HTTP 400 + 错误码 `WORKORDER_DELEGATION_HOP_LIMIT`
- [ ] 事务回滚测试通过
- [ ] 前端转派成功后刷新任务列表正常

---

## 10. 风险与注意事项

- **`fromAssignee` nullable**: 首次创建工单时为 NULL,不是转派场景。Log 表为什么记录首次创建?因为这样能追溯完整生命周期,和 git log 一样有初始 commit
- **hop_number 计数方式**: 从 1 开始(第 1 跳),不是从 0
- **事务边界**: UPDATE + INSERT 必须在同一事务,任一失败全回滚
- **并发写**: 如果两个医生同时转派同一工单,需要乐观锁(`@Version` 字段或 SELECT FOR UPDATE)

---

## 11. 工作量估算

| 任务 | 预估 |
|---|---|
| V99 migration + seed | 0.5h |
| Entity + Repository | 0.5h |
| Service + 3 跳校验 | 1.5h |
| Controller 改造 | 0.5h |
| Unit + Integration test | 1h |
| **合计** | **4h** |
