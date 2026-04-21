# S10: 管理端 Dashboard 8 核心指标真实化

> **日期**: 2026-04-10 | **修订**: v2（核实实体字段和已有代码后纠偏）
> **类型**: Codex 独立执行
> **评分**: 8.5/10（后端已全部就绪，只需前端接线）
> **前置**: S9 已完成（AdminDashboardService 已有全部查询）
> **目标**: DashboardPage 的 OVERVIEW_METRICS 后 4 项用后端已返回但未消费的数据覆盖

---

## ⚠️ 已核实的真实状态

### 后端已全部就绪

`AdminDashboardService.getServiceStats()` **已经返回** 以下 12 个统计字段：

| 字段 | 来源 | 前端已消费? |
|---|---|---|
| `totalExpense` | `annualInsuranceStatRepo.sumTotalExpense()` | ✅ 已覆盖 |
| `fundPayment` | `annualInsuranceStatRepo.sumFundPayment()` | ✅ 已覆盖 |
| `personalExpense` | `annualInsuranceStatRepo.sumPersonalExpense()` | ✅ 已覆盖 |
| `careExpense` | `ltcServiceRecordRepo.sumTotalCareExpense()` | ✅ 已覆盖 |
| `ltcFundPayment` | `ltcServiceRecordRepo.sumLtcFundPayment()` | ✅ 已覆盖 |
| `highCostCount` | `annualInsuranceStatRepo.countHighCostPatients()` | ✅ 已覆盖 |
| `keyPopulation` | `hgiScoreRepo.countDistinctKeyPopulation()` | ✅ 已覆盖 |
| `followupCompletionRate` | followup tasks 计算 | ✅ 已覆盖 |
| `avgHgiScore` | `hgiScoreRepo.avgLatestTotalScore()` | ❌ 未消费 |
| `homeVisitCount` | `homeVisitRepo.countByVisitDateBetween()` | ❌ 未消费 |
| `activePatients` | `profileRepo.count()` | ❌ 未消费 |
| `insuranceCoverage` | `memberPolicyRepo.countDistinctActivePersonaKeys() / count` | ❌ 未消费 |

> **关键发现**：后端无需任何改动。所有 Repository 方法已存在且已被调用。问题纯粹在前端——4 个后端返回的字段没有对应的 OVERVIEW_METRICS 卡片。

### 前端 OVERVIEW_METRICS 实际结构

| Index | key | label | 数据来源 |
|---|---|---|---|
| 0 | `totalExpense` | 医疗费用总额 | ✅ liveStats 覆盖 |
| 1 | `fundPayment` | 基金支付总额 | ✅ liveStats 覆盖 |
| 2 | `personalExpense` | 个人自付总额 | ✅ liveStats 覆盖 |
| 3 | `careExpense` | 照护护理费用总额 | ✅ liveStats 覆盖 |
| 4 | `ltcFundPayment` | 长护基金支付总额 | ✅ liveStats 覆盖 |
| 5 | `highCostCount` | 高额费用人数 | ✅ liveStats 覆盖 |
| 6 | `keyPopulation` | 重点人群规模 | ✅ liveStats 覆盖 |
| 7 | `followupCompletionRate` | 随访按期完成率 | ✅ liveStats 覆盖 |
| 8 | `primaryCareRate` | 基层就诊占比 | ❌ 硬编码，无后端 |
| 9 | `abnormalInstitutionCount` | 异常机构数 | ❌ 硬编码，无后端 |

> 前端 overlay 在 `DashboardPage.tsx:2593-2627`，用 `overrides[metric.key]` 按 key 匹配覆盖。

### TypeScript 接口已声明但未使用的字段

`ServiceDashboardStats` 接口（`admin/api.ts:1866`）已声明 `avgHgiScore?`、`homeVisitCount?`、`activePatients?`、`insuranceCoverage?`，但 overlay 没用它们。

---

## 执行计划

### 唯一改动：前端 — 扩展 OVERVIEW_METRICS + overlay

**后端零改动。**

#### Step 1: 扩展 OVERVIEW_METRICS 数组

**文件**: `frontend/admin/pages/DashboardPage.tsx`

在 `OVERVIEW_METRICS` 数组（约 line 139-150）中，将 index 8-9 替换为有后端数据的指标：

```typescript
// 替换 index 8-9（原 primaryCareRate / abnormalInstitutionCount 无后端支撑）
// 改为后端已返回但未消费的 4 个字段中选 2 个最有业务价值的
{ key: 'avgHgiScore', label: '平均 HGI 得分', value: '—', icon: ..., color: ... },
{ key: 'homeVisitCount', label: '本月上门服务', value: '—', icon: ..., color: ... },
```

或者保留 10 项，新增 4 项变成 12 项（如果 UI 空间允许）：

```typescript
// 追加
{ key: 'avgHgiScore', label: '平均HGI得分', value: '—', ... },
{ key: 'homeVisitCount', label: '本月上门服务', value: '—', ... },
{ key: 'activePatients', label: '活跃管理人数', value: '—', ... },
{ key: 'insuranceCoverage', label: '参保覆盖率', value: '—', ... },
```

> **选择方案时注意**：OVERVIEW_METRICS 的 grid 布局（当前是 `grid-cols-5`），12 项需要调整为 `grid-cols-4` 或 `grid-cols-6`。如果保持 10 项，替换 index 8-9 最简单。

#### Step 2: 扩展 overlay 逻辑

**文件**: `frontend/admin/pages/DashboardPage.tsx`

在 `overrides` 对象（约 line 2600-2610）中增加：

```typescript
const overrides: Record<string, string | number | undefined> = {
  // ... 已有 8 项 ...
  avgHgiScore:       liveStats.avgHgiScore?.toFixed(1),
  homeVisitCount:    liveStats.homeVisitCount?.toLocaleString(),
  activePatients:    liveStats.activePatients?.toLocaleString(),
  insuranceCoverage: liveStats.insuranceCoverage?.toFixed(1),
};
```

> 注意：`insuranceCoverage` 是百分比（0-100），overlay 时需要加 `%` 后缀或在 MetricData 中标记 suffix。

---

## 不需要做的事（原方案误判）

| 原方案说 | 实际 |
|---|---|
| "新增 `sumTotalExpense()` Repository 方法" | ✅ 已存在 |
| "新增 `avgTotalScore()` Repository 方法" | ✅ 已存在（名为 `avgLatestTotalScore()`） |
| "新增 `countByVisitDateBetween()`" | ✅ 已存在 |
| "新增 `countDistinctPersonaKey()`" | ✅ 已存在（名为 `countDistinctActivePersonaKeys()`） |
| "扩展后端 AdminDashboardService" | ✅ 已全部返回，无需改动 |
| "种子数据补全" | ✅ annual_insurance_stats / hgi_scores / member_policies 已有种子 |

---

## 验证

```bash
# 1. 前端 build（本次只改前端）
cd /Users/qq.huang/COPY-practice/frontend && npx vite build --mode shanghai

# 2. 启动 H2（验证后端数据正常返回）
cd /Users/qq.huang/COPY-practice && mvn spring-boot:run -pl backend -Dspring-boot.run.profiles=h2 &
sleep 8
TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13900139000","password":"admin123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

# 3. 确认后端已返回 4 个未消费字段
curl -s http://localhost:8080/api/v1/admin/dashboard/service-stats \
  -H "Authorization: Bearer $TOKEN" | python3 -c "
import sys,json
d=json.load(sys.stdin)['data']
for k in ['avgHgiScore','homeVisitCount','activePatients','insuranceCoverage']:
    print(f'{k}: {d.get(k, \"MISSING\")}')
"
# 预期：4 个字段都有值，不是 MISSING
```

---

## 不做

- `primaryCareRate`（需门诊数据分类基础设施，后端无此字段）
- `abnormalInstitutionCount`（需机构异常检测逻辑，后端无此字段）
- Dashboard 的 REGION_DATA / ORG_COST_DATA / EVENT_TREND 等 P3 级数据
- 满意度指标（无评价系统基础设施）
