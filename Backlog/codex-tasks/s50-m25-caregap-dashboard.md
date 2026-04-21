# S50-L3-9 · M-25 Care Gap 看板三维聚合

> **决策依据**: `brainstorm-decisions.md` M-25
> **执行人**: Codex

---

## 1. 背景

M-25 决策:
- 按 `(diseaseCategory, gapType, colorStatus)` **三维聚合**
- Redis 缓存 **15 分钟**
- 支持"最近 1 小时"**手动强制刷新**

---

## 2. 数据库设计

### 2.1 物化视图(MySQL 实现为定时刷新表)

```sql
-- M-25: Care Gap 看板聚合表(定时刷新)
CREATE TABLE care_gap_dashboard_snapshot (
    id                BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    disease_category  VARCHAR(32) NOT NULL,       -- HTN / DM / CHD / STROKE / COPD / MIXED
    gap_type          VARCHAR(32) NOT NULL,       -- LAB / FOLLOWUP / ASSESSMENT / MEDICATION 等
    color_status      VARCHAR(8) NOT NULL,        -- RED | YELLOW | BLUE | GREEN
    instance_count    INT NOT NULL,
    unique_users      INT NOT NULL,
    avg_age_days      INT NOT NULL,               -- 实例平均年龄(从 due_date 起)
    snapshot_at       DATETIME(6) NOT NULL,

    UNIQUE KEY uk_cgds (disease_category, gap_type, color_status, snapshot_at),
    INDEX idx_cgds_time (snapshot_at)
);
```

### 2.2 Seed(演示数据,运营看板有内容)

```sql
INSERT INTO care_gap_dashboard_snapshot
  (disease_category, gap_type, color_status, instance_count, unique_users, avg_age_days, snapshot_at)
VALUES
  ('HTN', 'FOLLOWUP', 'RED', 48, 42, 18, '2026-04-14 03:00:00'),
  ('HTN', 'FOLLOWUP', 'YELLOW', 152, 140, 8, '2026-04-14 03:00:00'),
  ('HTN', 'LAB', 'RED', 23, 22, 25, '2026-04-14 03:00:00'),
  ('DM', 'LAB', 'RED', 67, 58, 32, '2026-04-14 03:00:00'),
  ('DM', 'LAB', 'YELLOW', 180, 165, 12, '2026-04-14 03:00:00'),
  ('DM', 'FOLLOWUP', 'RED', 34, 31, 20, '2026-04-14 03:00:00'),
  ('CHD', 'MEDICATION', 'RED', 12, 12, 14, '2026-04-14 03:00:00'),
  ('STROKE', 'ASSESSMENT', 'RED', 8, 8, 45, '2026-04-14 03:00:00'),
  ('STROKE', 'FOLLOWUP', 'YELLOW', 25, 23, 10, '2026-04-14 03:00:00'),
  ('COPD', 'FOLLOWUP', 'BLUE', 60, 55, 5, '2026-04-14 03:00:00');
```

---

## 3. Service

```java
@Service
@RequiredArgsConstructor
public class CareGapDashboardService {
    private final CareGapDashboardSnapshotRepository repo;
    private final CareGapInstanceRepository instanceRepo;
    private final CacheManager cacheManager;

    @Cacheable(value = "caregap-dashboard", key = "'latest'")
    public CareGapDashboardResponse getLatest() {
        LocalDateTime latest = repo.findLatestSnapshotTime().orElse(null);
        if (latest == null) {
            throw new NotFoundException("No snapshot available");
        }
        List<CareGapDashboardSnapshot> snapshots = repo.findAllBySnapshotAt(latest);
        return buildResponse(snapshots);
    }

    /**
     * M-25: 手动强制刷新("最近 1 小时"按钮)
     */
    @CacheEvict(value = "caregap-dashboard", allEntries = true)
    @Transactional
    public CareGapDashboardResponse forceRefresh() {
        aggregateNow();
        return getLatest();
    }

    private void aggregateNow() {
        LocalDateTime now = LocalDateTime.now();
        List<Object[]> rows = instanceRepo.aggregateByDimensions();  // GROUP BY diseaseCategory, gapType, colorStatus
        for (Object[] row : rows) {
            CareGapDashboardSnapshot snap = CareGapDashboardSnapshot.builder()
                .diseaseCategory((String) row[0])
                .gapType((String) row[1])
                .colorStatus((String) row[2])
                .instanceCount(((Number) row[3]).intValue())
                .uniqueUsers(((Number) row[4]).intValue())
                .avgAgeDays(((Number) row[5]).intValue())
                .snapshotAt(now)
                .build();
            repo.save(snap);
        }
    }

    private CareGapDashboardResponse buildResponse(List<CareGapDashboardSnapshot> snapshots) {
        // 组装三维分组 + 小计
        // ...
    }
}
```

### Repository 自定义查询

```java
public interface CareGapInstanceRepository extends JpaRepository<CareGapInstance, Long> {
    @Query("""
        SELECT c.diseaseCategory, c.gapType, c.colorStatus,
               COUNT(c), COUNT(DISTINCT c.personaKey),
               AVG(DATEDIFF(CURRENT_DATE, c.dueDate))
        FROM CareGapInstance c
        WHERE c.colorStatus != 'CLOSED'
        GROUP BY c.diseaseCategory, c.gapType, c.colorStatus
    """)
    List<Object[]> aggregateByDimensions();
}
```

---

## 4. 定时刷新

```java
@Scheduled(cron = "0 */15 * * * *")  // 每 15 分钟
public void scheduledAggregate() {
    dashboardService.aggregateNow();
    // 清 Redis 缓存让下次 query 拉最新
    cacheManager.getCache("caregap-dashboard").clear();
}
```

---

## 5. Controller

```java
@GetMapping("/admin/care-gap/dashboard")
public CareGapDashboardResponse getDashboard() {
    return dashboardService.getLatest();
}

@PostMapping("/admin/care-gap/dashboard/refresh")
public CareGapDashboardResponse forceRefresh() {
    return dashboardService.forceRefresh();
}
```

---

## 6. 前端对接

- `admin/pages/CareGapDashboardPage.tsx`:
  - 展示三维矩阵(disease × gap × color)
  - 点击每个格子展开 drill-down(显示具体居民列表)
  - 右上角"刷新"按钮 → `POST /admin/care-gap/dashboard/refresh`

---

## 7. 验收

- [ ] Seed 加载后有 10 个聚合快照
- [ ] GET /dashboard 返回分组数据
- [ ] POST /refresh 后数据更新,缓存清空
- [ ] 15 分钟 scheduler 自动刷新
- [ ] 并发 query 走 Redis cache(ES log 观察)

## 8. 工作量: 4h
