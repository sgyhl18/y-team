# S31: 后端硬编码消灭 — 让后端每个数字都能解释来源

> **日期**: 2026-04-11 | **前置**: S30 (`a9645c39`)
> **目标**: 后端返回的数据必须来自 DB 或规则引擎。无数据源的字段返回结构化空值（非 null 对象），前端走 EmptyView。
> **核心原则**: 宁可返回"暂无数据"，不编造看起来合理的假值。每个数字都要能解释来源。

---

## 任务清单

### S31-A: 预算参数真实化（AdminEnrolleeService）

**当前**：`annualBudget=4000, prepaid=3600, prepaidRate=0.9, performanceHold=400`

**改为**：
1. 注入 `AnnualPaymentParamsRepository` + `MedContractRepository`
2. 签约人数 = `medContractRepo.countByDoctorKeyAndStatus(doctorKey, "active")`（只算有效签约）
3. `annualBudget = params.getBaseCapitationFee() × 签约人数`
4. `prepaidRate = params.getPrepayRatio()`
5. `prepaid = annualBudget × prepaidRate`，`performanceHold = annualBudget × (1 - prepaidRate)`
6. params 查不到 → 预算区块所有字段返回 null（结构保留）

| # | 文件 | 改动 |
|---|---|---|
| 1 | `backend/.../admin/AdminEnrolleeService.java:298-306` | 替换 4 个硬编码，查 annual_payment_params + 签约人数 |

### S31-B: 照护师 activeOrders 真实化（LtcDispatchService）

**当前**：`"activeOrders", 0`

**改为**：
1. V71 migration：`ltc_caregivers` 新增 `caregiver_key` 列
2. 查 `HomeVisitRepository`：`countByCaregiverKeyAndStatusIn(key, List.of("scheduled", "in_progress"))`（**白名单**，非排除法）
3. `caregiver_key` 为空则返回 0（向后兼容）

| # | 文件 | 改动 |
|---|---|---|
| 2 | `backend/.../db/migration/V71__ltc_caregiver_key.sql` | ALTER TABLE + UPDATE |
| 3 | `backend/.../ltcdispatch/LtcCaregiver.java` | 新增 `caregiverKey` 字段 |
| 4 | `backend/.../ltcdispatch/LtcDispatchService.java` | 注入 HomeVisitRepository，查真实 activeOrders |

### S31-C: 合约信息真实化（AdminEnrolleeService）

**当前**：`contractId="CON-"+key, status="active", faceAuthPassed=true, authorizations=[假数据]`

**改为**：
- 有数据源（`med_contracts`）→ 查真实值
- 无数据源（faceAuth/authorizations/servicePackage）→ **结构保留 + 值为 null**

```java
// 正确：结构存在，值为空
Map<String, Object> contract = new LinkedHashMap<>();
contract.put("id", realContract != null ? realContract.getId() : null);
contract.put("status", realContract != null ? realContract.getStatus() : null);
contract.put("contractDate", realContract != null ? realContract.getContractDate() : null);

// 错误：不允许 contract = null（前端会 crash）
```

| # | 文件 | 改动 |
|---|---|---|
| 5 | `backend/.../admin/AdminEnrolleeService.java:351-363` | contract 从 DB 读；无数据源字段结构保留值为 null |

### S31-D: 保单 healthTasks 真实化（PolicyController）

**当前**：`"healthTasks", List.of()` 永远空

**改为**：
- 注入 `ProfileTaskRepository`
- 查询条件（三重过滤）：
  1. `personaKey = key`
  2. `completed = false`（只要当前有效任务）
  3. `category LIKE 'HEALTH%'`（只要健康类任务，排除 SERVICE_CONFIRMATION 等）
- `upgradeReward` 保持 null（无数据源）

| # | 文件 | 改动 |
|---|---|---|
| 6 | `backend/.../hgi/PolicyController.java:97` | 注入 ProfileTaskRepository，三重过滤查真实任务 |

### S31-E: 标注 + 日志升级 + null 配套

| # | 修复项 | 文件 | 改动 |
|---|---|---|---|
| 7 | **Scheduler/Service fallback 升 ERROR** | `FollowupScheduler.java:50`, `CareGapActionService.java:78` | `log.error("MONITOR: no doctor for patient {}, falling back to doc_main", key)` |
| 8 | **Controller fallback 保持 WARN** | `DoctorController.java:45`, `CaregiverController.java:46` | `log.warn("No auth context, using default key")` |
| 9 | **Shadow 结算加注释** | `ShadowSettlementService.java:49-54` | 注释说明 SHADOW 模式金额=0 是设计意图 |
| 10 | **默认 period 修正** | `DoctorController.java:61` | `"2024-02"` → `YearMonth.now().toString()` |
| 11 | **AdminEnrolleeService 杂项** | 多处 | `missingDataCount:3` → 查实际缺失；`insuranceRegion` → 从 profile 读；`primaryClinic` → 从 profile 读 |
| 12 | **前端 null→EmptyView 配套** | 涉及的 3-4 个前端页面 | 确认管理端 enrollee detail / policy detail 页面对 null 字段走 EmptyView 而非 crash |

---

## null 策略规则

> 后端返回 null 时，前端必须遵循：
> - **不报错**（不 throw、不 console.error）
> - **不隐藏**（区块仍然渲染）
> - **显示"暂无数据"**（走已有的 EmptyView 或内联灰色文案）
> - 结构体永远返回 `{field: null}` 而非 `null`

此规则已有基础设施支撑（`shared/StateViews.tsx` 的 EmptyView）。S31 只需确认涉及页面正确消费 null。

---

## 不做

| 项 | 原因 |
|---|---|
| TaskValueController / ProductOpsController 重写 | 100% 模拟数据，需完整聚合引擎 |
| 人脸认证集成 | 外部系统 |
| 服务包 / 授权记录系统 | 需产品定义 |
| Map→DTO 重构 | 不影响数据诚实度 |
| 风险系数精算 | 用现有 R0-R3 静态系数，后续接精算模型 |

---

## 依赖关系

```
S31-A (#1 预算) ── 独立
S31-B (#2→#3→#4 activeOrders) ── 内部顺序
S31-C (#5 合约) ── 独立
S31-D (#6 healthTasks) ── 独立
S31-E (#7-12 标注+配套) ── 独立
```

---

## 关键文件

```
backend/.../admin/AdminEnrolleeService.java           — #1 预算 + #5 合约 + #11 杂项
backend/.../admin/AnnualPaymentParamsRepository.java   — #1 注入
backend/.../ltcdispatch/LtcDispatchService.java        — #4 activeOrders
backend/.../ltcdispatch/LtcCaregiver.java              — #3 新增字段
backend/.../hgi/PolicyController.java                  — #6 healthTasks
backend/.../followup/FollowupScheduler.java            — #7 ERROR 日志
backend/.../caregap/CareGapActionService.java          — #7 ERROR 日志
backend/.../kpi/ShadowSettlementService.java           — #9 注释
backend/.../followup/DoctorController.java             — #10 默认 period
backend/src/main/resources/db/migration/V71__*.sql     — #2 新 migration
frontend/admin/pages/ (enrollee/policy detail)         — #12 null→EmptyView
```

---

## 验证

```bash
# 后端编译 + 测试
cd backend && mvn compile -q && mvn test -q

# H2 启动验证 V71 migration
./start_sh.sh --skip-build

# 回归测试
python3 Backlog/test-harness/s29_smoke_test.py
python3 Backlog/test-harness/s29_caregap_regression.py
python3 Backlog/test-harness/s29_kpi_regression.py

# 前端构建
cd frontend && npx vite build --mode shanghai
```

### Walk-through

| # | 检查项 | 预期 |
|---|---|---|
| 1 | `mvn test -q` | ALL GREEN |
| 2 | V71 migration | H2 启动无报错 |
| 3 | s29 全套回归 | ALL PASS |
| 4 | enrollee detail 预算区 | 值来自 DB（`annual_payment_params` × 签约人数）或显示"暂无数据" |
| 5 | enrollee detail 合约区 | 来自 `med_contracts` 或全 null 结构（不 crash） |
| 6 | ltc dispatch 照护师列表 | activeOrders 反映 scheduled+in_progress 工单数 |
| 7 | policy detail healthTasks | 返回未完成的健康类任务 |
| 8 | 后端日志 | Scheduler/CareGapAction fallback 为 ERROR 级别 |
| 9 | 前端 enrollee detail null 场景 | 显示"暂无数据"而非白屏 |
| 10 | `npx vite build` | 0 errors |
