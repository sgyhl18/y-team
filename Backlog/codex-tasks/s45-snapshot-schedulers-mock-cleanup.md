# S45: 快照调度器 + Mock 清理 + 模拟页隐藏

> **日期**: 2026-04-12 | **状态**: 待执行
> **类型**: 后端补全 + 前端清理（低风险，不改核心业务逻辑）
> **前置**: S44 完成（事件总线就位）、S43 完成（hgi_score_history + feature_snapshots 表已建）
> **对应台账**: D4-07 + D4-08 + D1-05 + D1-06 + D1-02（部分）
> **目标**: 补齐两个月度快照调度器；清除确认死亡的 Mock 代码；隐藏/标注模拟页面；修复 MOCK_UPGRADE_PROGRESS
> **核心原则**: 清理优先于新增；只删确认死亡的代码；模拟页隐藏遵循试点四原则（宁错勿假）

---

## 现状盘点（基于代码实查）

### D4-07/08：快照调度器

| 资产 | 状态 |
|---|---|
| `hgi_score_history` 表 + Entity + Repository | ✅ S43 已建（V96），Repository 从未被注入 |
| `feature_snapshots` 表 + Entity + Repository | ✅ S43 已建（V97），Repository 从未被注入 |
| `HgiSnapshotScheduler` | **不存在** |
| `FeatureSnapshotScheduler` | **不存在** |
| 已有调度器模式参考 | `KpiMonthlyScheduler`（每月1日 03:07）、`OverdueScheduler`（每日 02:03）、`FollowupScheduler`（每日 08:00） |

### D1-05：scoreDelta

| 资产 | 状态 |
|---|---|
| 后端 `RealDataAggregator.buildScoreDelta()` | ✅ 已真实化（取最近两条 hgi_scores diff） |
| 前端 `MOCK_CONTEXTUAL_SUMMARY` | 仅做类型参考，API 优先调用，不阻塞 |
| `ContextualSummaryService` 注释 | **过时**：写着 "TODO returns (0,0)" 但实际已集成 |
| **`MOCK_UPGRADE_PROGRESS`** | **完全假数据**，`getUpgradeProgress()` 直接返回 mock 字典，零 API 调用 |
| `GuaranteeTabV2.tsx` patchDeltaMap | 硬编码 |

### D1-06：模拟页面

| 类别 | 数量 | 现状 |
|---|---|---|
| 工伤模块 `wc-*` | 17 页 | 已 `[PILOT-HIDDEN]`（Layout.tsx 注释掉），**无需再处理** |
| 分析页 | 4 页 | `product-operations` / `task-value-analysis` / `capitation-risk` / `renewal-incentive`，标记 `simulated` 但仍可导航 |
| 中央管控页 | 3 页 | `CityManagementPage` / `OperationalDrilldownPage` / `ProjectOverviewPage`，显示 `DataLevelBadge level="simulated"` 但仍可导航 |

**需处理**：4 + 3 = **7 页**

### D1-02：admin/api.ts Mock 常量

| 类别 | 数量 | 说明 |
|---|---|---|
| 完全死代码（声明后从未引用） | 2 | `MOCK_SERVICE_STATS`、`MOCK_PAYMENT_FORECAST` |
| 死导出（exported getter 无人 import） | 10 | `getPatientsMock` 等，底层常量仍被内部 fallback 使用 |
| 唯一被页面直接 import 的 | 1 | `getMedWorkOrdersMock` → `MedMonitoringPage.tsx` |
| 内部 fallback 使用 | ~33 | API 调用失败时兜底 |

---

## 执行计划（5步）

### S45-A: `HgiSnapshotScheduler` — 每月1日 03:00

**业务口径定义（先定义，再写代码）**：
- 采用**运营口径**：每月1日凌晨 03:00，将当前 `hgi_scores` 表中的值原样复制到 `hgi_score_history`，标记为"上月"快照
- 前提假设：`hgi_scores` 在月末最后一次重算后到月初跑批前，不会被覆盖刷新（当前 H2/试点期满足此假设）
- 非严格月末口径：不追溯某一截止时刻的"真正月末值"
- 后续若出现月末异步重算冲突，需改为在月末 23:59 固化快照（本期不做）
- 趋势分析使用方必须知情：本表反映的是"每月1日凌晨 03:00 观察到的值"，非"严格月末值"

**新建文件**：`domain/hgi/HgiSnapshotScheduler.java`

```java
@Component
@RequiredArgsConstructor
@Slf4j
public class HgiSnapshotScheduler {

    private final HgiScoreRepository scoreRepo;
    private final HgiScoreHistoryRepository historyRepo;

    /**
     * 每月1日03:00，从 hgi_scores 复制当前值到 hgi_score_history。
     * 幂等：同一 persona+month 有 UNIQUE KEY，重复运行不会出错。
     */
    @Scheduled(cron = "0 0 3 1 * *")
    @Transactional
    public void monthlySnapshot() {
        String month = YearMonth.now().minusMonths(1).toString(); // 快照上月
        List<HgiScore> scores = scoreRepo.findAll();
        int created = 0, skipped = 0;

        for (HgiScore s : scores) {
            if (historyRepo.existsByPersonaKeyAndSnapshotMonth(s.getPersonaKey(), month)) {
                skipped++;
                continue;
            }
            HgiScoreHistory h = new HgiScoreHistory();
            h.setPersonaKey(s.getPersonaKey());
            h.setSnapshotMonth(month);
            h.setHScore(s.getHScore());
            h.setPScore(s.getPScore());
            h.setRTier(s.getRTier());
            h.setHgiTotal(s.getHgiTotal());
            h.setLayerCode(s.getLayerCode());
            // h_dimensions_json / p_breakdown_json: 当前 hgi_scores 表无此字段，留 null
            historyRepo.save(h);
            created++;
        }
        log.info("HGI snapshot for {}: created={}, skipped(duplicate)={}", month, created, skipped);
    }
}
```

**HgiScoreHistoryRepository 补查询**：
- `existsByPersonaKeyAndSnapshotMonth(String, String)` — 幂等检查

**验证**：
- 手动调用 scheduler 方法 → hgi_score_history 有5条记录（5 persona）
- 再次调用 → skipped=5, created=0（幂等）

---

### S45-B: `FeatureSnapshotScheduler` — 每月1日 04:00

**新建文件**：`domain/agent/FeatureSnapshotScheduler.java`

**四域特征提取**（按 `00-infrastructure-blueprint.md` §G2 设计）：

| feature_domain | 数据源 | 提取的特征 |
|---|---|---|
| `clinical` | health_profiles, chronic_diseases, cfe_feature_results, hgi_scores | 慢病数量、H分各维度、CFE特征、R分层 |
| `cost` | claims（S43已建，当前种子数据） | 近3/6/12月费用均值、费用增长率、药占比 |
| `behavior` | followup_tasks, medical_visit_records, care_gap_instances | 就诊频率、任务完成率、Gap关闭率 |
| `medication` | medication_records | 用药数量、PDC依从率 |

**四域 features_json 固定 key 约定（本期必须落地，避免后续月度对比不可比）**：

每个 domain 必须输出以下固定 key，即使值为 null 也要输出，禁止按数据有无增删 key。

```
clinical:
  - chronicDiseaseCount       慢病数量
  - hScore / pScore           H/P 分总分
  - rTier / layerCode         R 分层 + 人群分层 code
  - m1Score / m2Score         H 分 M1/M2 维度得分
  - m3PdcScore / m3CheckScore 患病人群 M3 用药依从 / 检查依从
  - m4Score                   健康人群 M4 预防筛查
  - cfeFeatureCount           CFE 命中特征数

cost:
  - claimCount3m / claimCount6m / claimCount12m     近 N 月就诊笔数
  - totalAmount3m / totalAmount6m / totalAmount12m  近 N 月总费用
  - avgAmountPerVisit         单次均费
  - drugAmountRatio           药占比
  - growthRate6mVs6m          近 6 月 vs 前 6 月费用增长率

behavior:
  - visitCount6m              近 6 月就诊次数
  - followupTaskTotal         随访任务总数
  - followupCompletionRate    任务完成率
  - careGapOpenCount          未关闭 Gap 数
  - careGapCloseRate          Gap 关闭率

medication:
  - medicationCount           在服药品数
  - pdcAvg                    平均 PDC
  - pdcBelowThresholdCount    PDC<0.8 的药品数
```

**⚠️ 数据稀疏性声明（必须在代码注释和启动日志中体现）**：`cost` 域当前基于 claims 种子数据（S43 仅 15 条），**本期仅具备结构验证价值，不具备运营分析价值**。`buildCostFeatures()` 方法头注释必须明确标注，scheduler 启动日志必须打印一行 `cost domain features based on seed claims only, structure validation only`，避免后续运营方误读。

**扩展预留**：`scoreRepo.findAll()` / `profileRepo.findAllPersonaKeys()` 等全量查询在当前 persona 规模（5 条）下可行。必须在方法头加 `// TODO: 数据量增长后改为分页遍历（pageSize=500）` 注释，避免后续踩坑时无迹可循。

```java
@Component
@RequiredArgsConstructor
@Slf4j
public class FeatureSnapshotScheduler {

    private final HealthProfileRepository profileRepo;
    private final ChronicDiseaseRepository diseaseRepo;
    private final HgiScoreRepository scoreRepo;
    private final ClaimRepository claimRepo;
    private final FollowupTaskRepository taskRepo;
    private final MedicationRecordRepository medRepo;
    private final FeatureSnapshotRepository snapshotRepo;
    private final ObjectMapper objectMapper;

    @Scheduled(cron = "0 0 4 1 * *")
    @Transactional
    public void monthlyFeatureExtraction() {
        String month = YearMonth.now().minusMonths(1).toString();
        List<String> personaKeys = profileRepo.findAllPersonaKeys();
        int created = 0;

        for (String pk : personaKeys) {
            created += extractDomain(pk, month, "clinical", buildClinicalFeatures(pk));
            created += extractDomain(pk, month, "cost", buildCostFeatures(pk));
            created += extractDomain(pk, month, "behavior", buildBehaviorFeatures(pk));
            created += extractDomain(pk, month, "medication", buildMedicationFeatures(pk));
        }
        log.info("Feature snapshot for {}: created={} domain-records", month, created);
    }

    private int extractDomain(String pk, String month, String domain, Map<String, Object> features) {
        if (snapshotRepo.existsByPersonaKeyAndSnapshotMonthAndFeatureDomain(pk, month, domain)) {
            return 0; // 幂等
        }
        FeatureSnapshot fs = new FeatureSnapshot();
        fs.setPersonaKey(pk);
        fs.setSnapshotMonth(month);
        fs.setSnapshotAt(LocalDateTime.now());
        fs.setFeatureDomain(domain);
        fs.setFeaturesJson(toJson(features));
        snapshotRepo.save(fs);
        return 1;
    }

    // buildClinicalFeatures / buildCostFeatures / buildBehaviorFeatures / buildMedicationFeatures
    // 每个返回 Map<String, Object>，从对应 Repository 查询聚合
}
```

**FeatureSnapshotRepository 补查询**：
- `existsByPersonaKeyAndSnapshotMonthAndFeatureDomain(String, String, String)` — 幂等
- `HealthProfileRepository` 补 `findAllPersonaKeys()` — 获取所有 persona

**关键约束**：
- 特征提取不需要完美，先提取能拿到的字段，缺失的返回 null
- claims 表当前只有种子数据，cost 域特征会比较稀疏——这是预期行为
- 每个域的 features_json 结构遵循固定 key 约定（与 S43 附录风格一致）

**验证**：
- 手动调用 → feature_snapshots 有 5×4=20 条记录
- 再次调用 → 0 新增（幂等）

---

### S45-C: D1-05 修复 — MOCK_UPGRADE_PROGRESS → 真实 API 或移除

**问题分析**：
- `MOCK_UPGRADE_PROGRESS`（frontend/api.ts ~L1411-1491）是完全假数据
- `getUpgradeProgress()` 直接从 mock 字典返回，零 API 调用
- 被 `GuaranteeTabV2.tsx` 消费，展示保障升级进度

**方案选择**：

升级进度依赖保险产品推荐引擎（当前不存在完整后端实现），无法真实化。按试点四原则"宁错勿假"：

1. **移除 `MOCK_UPGRADE_PROGRESS` 常量**
2. **`getUpgradeProgress()` 返回空对象** `{}`
3. **`GuaranteeTabV2.tsx` 中升级进度区域**：判断数据为空时隐藏该区块，显示占位文案"保障升级建议正在接入中"
4. **清理 `ContextualSummaryService.java` 过时注释**（L15，"TODO returns (0,0)" 已不准确）

**改动文件**：
- `frontend/api.ts` — 删除 `MOCK_UPGRADE_PROGRESS`，`getUpgradeProgress()` 返回 `{}`
- `frontend/components/GuaranteeTabV2.tsx` — 空数据时隐藏升级进度区块
- `backend/.../ContextualSummaryService.java` — 删除过时 TODO 注释

**验证**：保障 Tab 不白屏，升级进度区块优雅隐藏。

---

### S45-D: D1-06 模拟页面隐藏/标注（7页）

**已处理**：17 个 `wc-*` 工伤页面已在 Layout.tsx 中注释（PILOT-HIDDEN）。

**待处理**（4 分析页 + 3 中央管控页）：

#### 方案：导航栏隐藏 + 路由保留（一致 PILOT-HIDDEN 模式）

**`Layout.tsx`**：将以下 4 个分析页的 sidebar 入口注释掉或加条件隐藏：
- `product-operations`
- `task-value-analysis`
- `capitation-risk`
- `renewal-incentive`

**`central/` 3页**：这3页已有 `DataLevelBadge level="simulated"`，额外处理：
- 在页面顶部加显眼横幅 `SimulatedDataBanner`（S26-2 已建立此组件），统一文案："本页面数据为模拟演示，不代表真实运营数据"
- 如果这3页有独立的 sidebar 入口，同样加 `[PILOT-HIDDEN]` 注释

**改动文件**：
- `frontend/admin/components/Layout.tsx` — 隐藏4个分析页 sidebar 入口
- `frontend/admin/pages/central/CityManagementPage.tsx` — 加 `SimulatedDataBanner`
- `frontend/admin/pages/central/OperationalDrilldownPage.tsx` — 加 `SimulatedDataBanner`
- `frontend/admin/pages/central/ProjectOverviewPage.tsx` — 加 `SimulatedDataBanner`

**验证**：管理端 sidebar 不再显示4个分析页入口；3个中央管控页有模拟数据横幅。

---

### S45-E: D1-02 admin/api.ts 死代码清除（第一轮）

**本期只删确认死亡的代码**，不动内部 fallback 使用的 MOCK 常量。

#### 第一类：完全死代码（声明后无任何引用）— 直接删除

| 常量 | 行号 | 原因 |
|---|---|---|
| `MOCK_SERVICE_STATS` | ~L2170 | grep 确认：除声明外零引用 |
| `MOCK_PAYMENT_FORECAST` | ~L2202 | grep 确认：除声明外零引用 |

#### 第二类：死导出函数（exported 但无页面 import）— 删除 export 函数，保留底层常量

| 死导出函数 | 底层常量保留？ |
|---|---|
| `getPatientsMock()` | 是（内部 fallback 使用） |
| `getLtcCaregiversMock()` | 是 |
| `getMedContractsMock()` | 是 |
| `getMedChronicMock()` | 是 |
| `getMedKpiMock()` | 是（L412 fallback） |
| `getEnrolleesMock()` | 是 |
| `getDoctorsMock()` | 是 |
| `getPharmacistsMock()` | 是 |
| `getSupervisorsMock()` | 是 |
| `getCareWorkersMock()` | 是 |

#### 第三类：唯一被页面直接 import 的 — 本期**不动**，留给 B 档

| 函数 | 消费页面 | 处理 |
|---|---|---|
| `getMedWorkOrdersMock()` | `MedMonitoringPage.tsx` L285 | **S45-E 不改**。真实 API 改造已放入 B 档（验收口径 #9），理由：该项是"页面真实化改造"而非"清理"，工作量和风险明显高于删死代码，不应混在低风险清理 Sprint 的必须项中 |

**执行方式**：
1. 先 grep 每个常量的所有引用，确认无遗漏
2. 逐个删除，每删3个编译一次
3. 不改 `MedMonitoringPage`（B 档再做）

**验证**：
- `npx vite build --mode shanghai` 无报错
- 管理端各页面功能不变
- admin/api.ts 减少 ~80-100 行死代码

---

## 本期明确不做

| 不做 | 原因 | 留给哪个阶段 |
|---|---|---|
| D1-01 Dashboard 200+ 硬编码数据点 | 工作量大（需 AdminStatsService 多表聚合），单独 Sprint | S46 或 S47 |
| D1-03 照护师端 85+ mock 对象 | 工作量大（15 文件 19 常量），需逐页改造 | S46 或 S47 |
| admin/api.ts 33 个内部 fallback MOCK 清除 | 依赖后端 API 完善度，逐步推进 | 随各页面真实化逐步清除 |
| D1-04 参保人端 MOCK_UPGRADE_PROGRESS 以外的 mock | 仅剩1个 active mock，已在 S45-C 处理 | — |
| D1-07 照护师统计持久化 | 当前按需计算已满足需求，历史趋势非 P1 | 运营化后期 |
| D1-08 incident→通知→工单 | **已确认完整实现**（CaregiverController L298→WorkOrderService.createIncidentOrder），无缺口 | ✅ 关闭 |

---

## 产出物清单

| 类型 | 文件 | 数量 |
|---|---|---|
| Java 新建 | HgiSnapshotScheduler, FeatureSnapshotScheduler | 2 |
| Java 修改 | HgiScoreHistoryRepository(+1查询), FeatureSnapshotRepository(+1查询), HealthProfileRepository(+1查询), ContextualSummaryService(删注释) | 4 |
| 前端修改 | api.ts(删MOCK+死导出), GuaranteeTabV2.tsx(空数据隐藏), Layout.tsx(隐藏4页), 3个central页面(加Banner) | ~7 |
| **合计** | | ~13 个文件变更（不含 B 档 MedMonitoringPage） |

---

## 验证清单

```bash
# 1. 后端编译+测试
mvn compile -pl shared-domain,backend -q
cd backend && mvn test -q

# 2. 前端构建
cd frontend && npx vite build --mode shanghai

# 3. H2 启动
mvn spring-boot:run -Dspring-boot.run.profiles=h2

# 4. 快照调度器验证
# 手动触发 HgiSnapshotScheduler.monthlySnapshot()
# → SELECT count(*) FROM hgi_score_history; -- 5条
# 手动触发 FeatureSnapshotScheduler.monthlyFeatureExtraction()
# → SELECT count(*) FROM feature_snapshots; -- 20条（5 persona × 4 domain）
# 再次触发两个 → 0 新增（幂等）

# 5. 前端验证
# 管理端 sidebar → 4个分析页不可见
# 中央管控3页 → 有"模拟数据"横幅
# 保障Tab → 升级进度区块优雅隐藏
# MedMonitoring页 → 工单数据来自API
```

---

## 验收口径

### A档（必须完成）

1. ✅ `HgiSnapshotScheduler` 存在，cron `0 0 3 1 * *`，幂等，手动触发产出5条记录
2. ✅ `FeatureSnapshotScheduler` 存在，cron `0 0 4 1 * *`，幂等，手动触发产出20条记录
3. ✅ `MOCK_UPGRADE_PROGRESS` 已删除，保障Tab不白屏
4. ✅ 4个分析页 sidebar 入口已隐藏
5. ✅ 3个中央管控页有 `SimulatedDataBanner`
6. ✅ `MOCK_SERVICE_STATS` + `MOCK_PAYMENT_FORECAST` 已删除
7. ✅ 10个死导出函数已删除
8. ✅ `mvn compile` + `mvn test` + `vite build` 全绿

### B档（加分项）

9. ⬜ `MedMonitoringPage` 改为真实 API 调用
10. ⬜ FeatureSnapshotScheduler 四域特征 JSON 结构有文档注释
11. ⬜ `ContextualSummaryService` 过时注释已清理

---

## D1/D4 台账状态更新（S45 后预期）

| 台账项 | S45 前 | S45 后 |
|---|---|---|
| D4-07 HgiSnapshotScheduler | ❌ 不存在 | ✅ 完成 |
| D4-08 FeatureSnapshotScheduler | ❌ 不存在 | ✅ 完成 |
| D1-05 scoreDelta | 后端真实/前端mock残留 | ✅ 清理完成 |
| D1-06 模拟页标注/隐藏 | 17/24 已隐藏 | ✅ 24/24 全部处理 |
| D1-02 MOCK清除 | 46个常量 | ~34个（删2死代码+10死导出） |
| D1-08 incident→通知→工单 | ✅ 已完成 | ✅ 确认关闭 |
| D4 P1 完成度 | D4-05/07/08 未完成 | 仅剩 D4-05（decision_feedback前端，P2） |
