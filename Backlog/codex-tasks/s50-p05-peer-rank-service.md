# S50-L3-8 · P-05 同龄 HGI 占比聚合服务

> **决策依据**: `brainstorm-decisions.md` P-05
> **执行人**: Codex

---

## 1. 背景

P-05 决策:
- 新增 `GET /api/v1/health/{userId}/peer-rank?gender=M&ageGroup=60-69`
- 返回 `{ bucketCode, percentile, sampleSize, updatedAt }` 4 字段缺一不可
- 固定 12 桶: `{M, F} × {5-14, 15-24, 25-44, 45-59, 60-74, 75+}`
- 样本 < 50 时前端显示"样本不足,仅供参考"
- 缓存 1 小时

---

## 2. 数据库设计

### 2.1 Migration(仅快照表,无需 seed,定时任务填充)

```sql
-- P-05: peer rank 聚合快照表,供查询使用
-- 每小时刷新一次,避免每次 query 都做全量聚合
CREATE TABLE peer_rank_snapshots (
    bucket_code     VARCHAR(16) NOT NULL PRIMARY KEY,  -- 'M_60-74' / 'F_25-44'
    sample_size     INT NOT NULL,
    hgi_p10         INT NOT NULL,    -- 10% 分位
    hgi_p25         INT NOT NULL,
    hgi_p50         INT NOT NULL,
    hgi_p75         INT NOT NULL,
    hgi_p90         INT NOT NULL,
    hgi_distribution JSON NOT NULL,  -- 完整分布数组,支持精确百分位查询
    updated_at      DATETIME(6) NOT NULL
);
```

### 2.2 Seed(初始快照,后续由 scheduler 刷新)

```sql
INSERT INTO peer_rank_snapshots
  (bucket_code, sample_size, hgi_p10, hgi_p25, hgi_p50, hgi_p75, hgi_p90, hgi_distribution, updated_at)
VALUES
  ('M_25-44', 1820, 62, 72, 80, 86, 92,
   JSON_OBJECT('bins', JSON_ARRAY(30, 40, 50, 60, 70, 80, 90, 100),
               'counts', JSON_ARRAY(15, 45, 120, 280, 520, 580, 200, 60)),
   '2026-04-13 03:00:00'),
  ('F_25-44', 1964, 66, 75, 82, 88, 93,
   JSON_OBJECT('bins', JSON_ARRAY(30, 40, 50, 60, 70, 80, 90, 100),
               'counts', JSON_ARRAY(10, 30, 95, 245, 510, 650, 310, 114)),
   '2026-04-13 03:00:00'),
  ('M_60-74', 2103, 48, 58, 68, 76, 84,
   JSON_OBJECT('bins', JSON_ARRAY(30, 40, 50, 60, 70, 80, 90, 100),
               'counts', JSON_ARRAY(45, 180, 430, 600, 540, 260, 40, 8)),
   '2026-04-13 03:00:00'),
  ('F_60-74', 2291, 52, 62, 72, 80, 87,
   JSON_OBJECT('bins', JSON_ARRAY(30, 40, 50, 60, 70, 80, 90, 100),
               'counts', JSON_ARRAY(30, 140, 380, 640, 630, 340, 115, 16)),
   '2026-04-13 03:00:00'),
  ('M_5-14', 32, 78, 84, 90, 94, 97,
   JSON_OBJECT('bins', JSON_ARRAY(60, 70, 80, 90, 100),
               'counts', JSON_ARRAY(0, 1, 8, 18, 5)),
   '2026-04-13 03:00:00');  -- 样本不足场景(32 < 50)
```

---

## 3. Service

```java
@Service
@RequiredArgsConstructor
public class PeerRankService {
    private final PeerRankSnapshotRepository snapshotRepo;
    private final HgiScoreRepository scoreRepo;
    private final UserRepository userRepo;

    @Cacheable(value = "peer-rank", key = "#personaKey")
    public PeerRankResponse getPeerRank(String personaKey) {
        User user = userRepo.findByUsername(personaKey).orElseThrow();
        String bucketCode = buildBucketCode(user.getGender(), user.getAgeDays());
        Integer userHgi = scoreRepo.findLatestHgiByPersonaKey(personaKey).orElse(0);

        PeerRankSnapshot snapshot = snapshotRepo.findById(bucketCode)
            .orElseThrow(() -> new NotFoundException("No snapshot for bucket: " + bucketCode));

        int percentile = calculatePercentile(userHgi, snapshot.getHgiDistribution());

        return PeerRankResponse.builder()
            .bucketCode(bucketCode)
            .percentile(percentile)
            .sampleSize(snapshot.getSampleSize())
            .updatedAt(snapshot.getUpdatedAt())
            .build();
    }

    /**
     * 按 brainstorm-decisions.md P-05: 固定 12 桶
     */
    public String buildBucketCode(String gender, long ageDays) {
        int ageYears = (int) (ageDays / 365);
        String ageGroup;
        if (ageYears <= 14) ageGroup = "5-14";
        else if (ageYears <= 24) ageGroup = "15-24";
        else if (ageYears <= 44) ageGroup = "25-44";
        else if (ageYears <= 59) ageGroup = "45-59";
        else if (ageYears <= 74) ageGroup = "60-74";
        else ageGroup = "75+";
        return gender.toUpperCase() + "_" + ageGroup;
    }

    /**
     * 从分布 bins/counts 计算百分位
     */
    private int calculatePercentile(int userValue, JsonNode distribution) {
        // 实现略: 按 bins 累积 counts 到 userValue,返回 cumulativeCount / totalCount * 100
        return 0;  // placeholder
    }
}
```

---

## 4. 夜间聚合任务

```java
@Component
@RequiredArgsConstructor
public class PeerRankAggregationScheduler {
    private final UserRepository userRepo;
    private final HgiScoreRepository scoreRepo;
    private final PeerRankSnapshotRepository snapshotRepo;

    @Scheduled(cron = "0 0 3 * * *")  // 每日 03:00
    public void aggregateAllBuckets() {
        String[] genders = {"M", "F"};
        String[] ageGroups = {"5-14", "15-24", "25-44", "45-59", "60-74", "75+"};

        for (String g : genders) {
            for (String a : ageGroups) {
                aggregateBucket(g + "_" + a);
            }
        }
    }

    private void aggregateBucket(String bucketCode) {
        // SELECT hgi_score FROM hgi_scores JOIN users ... WHERE gender=? AND age_in_years BETWEEN ? AND ?
        List<Integer> hgis = scoreRepo.findHgiScoresForBucket(bucketCode);
        if (hgis.isEmpty()) return;

        int p10 = percentile(hgis, 10);
        int p25 = percentile(hgis, 25);
        int p50 = percentile(hgis, 50);
        int p75 = percentile(hgis, 75);
        int p90 = percentile(hgis, 90);

        ObjectNode distribution = buildDistribution(hgis);

        snapshotRepo.save(PeerRankSnapshot.builder()
            .bucketCode(bucketCode)
            .sampleSize(hgis.size())
            .hgiP10(p10).hgiP25(p25).hgiP50(p50).hgiP75(p75).hgiP90(p90)
            .hgiDistribution(distribution)
            .updatedAt(LocalDateTime.now())
            .build());
    }
}
```

---

## 5. Controller

```java
@GetMapping("/api/v1/health/{personaKey}/peer-rank")
public PeerRankResponse getPeerRank(@PathVariable String personaKey) {
    return peerRankService.getPeerRank(personaKey);
}
```

---

## 6. 前端对接

**不需要改动**(前端已就绪,api.ts 已有 getPeerRank + 样本不足标注逻辑)。删除 MOCK_PEER_RANK 后直接走真实接口。

---

## 7. 验收

- [ ] 5 个 seed bucket 加载成功
- [ ] GET /api/v1/health/li_main/peer-rank 返回 bucketCode=M_25-44, sampleSize=1820
- [ ] GET /api/v1/health/li_child/peer-rank 返回 sampleSize=32(样本不足场景)
- [ ] 夜间 scheduler 手动触发成功,updated_at 刷新
- [ ] 缓存 1 小时,连续两次 GET 只查一次 DB

## 8. 工作量: 5h
