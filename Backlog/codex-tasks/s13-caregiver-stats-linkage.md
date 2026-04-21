# S13: 照护师执行完成 → KPI 统计联动

> **日期**: 2026-04-10 | **修订**: v2（采纳芹芹"不自动完成 visit"的反馈）
> **类型**: Codex 独立执行
> **评分**: 6.5→8/10（改用方案 B）
> **前置**: S9-CX-B（照护师 6 KPI 真实化），visit_action_execution 表已有
> **目标**: 照护师 KPI 在执行项全完成后立即反映变化，但不破坏 P09 签退流程

---

## 问题

L3 断点 #2：`completeActionExecution()` 只改 visit_action_execution 状态，
但 `GET /caregiver/me` 的 `completedOrders` 从 `home_visit_records WHERE status='completed'` 聚合。
visit 状态只有在 P09 签退时调 `CaregiverService.complete()` 才会变为 `completed`。

如果照护师完成了所有执行项但还没签退，KPI 不会动。

---

## ⚠️ 为什么不自动完成 visit

原方案在 `completeExecution()` 里自动把 visit 置为 `completed`，有三个风险：

1. **绕过 P09 签退语义** — `complete()` 还写 `executionJson`、`caregiverNote`，自动完成会导致这些字段为空
2. **skip 不等于可结案** — 关键服务项被 skip 时可能需要人工备注
3. **与 E2E 测试 S1 流程冲突** — S1 验证了"完成执行→签退→确认"的完整链路

---

## 采纳方案：改 KPI 统计口径（方案 B）

> **不动 visit 状态，改 KPI 查询逻辑**：
> `completedOrders` = visit.status='completed' **OR** 该 visit 的所有 execution 都是 completed/skipped

这样 KPI 实时反映执行完成度，又不破坏签退流程。

---

## 执行计划

### Step 1: 新增 Repository 查询方法

**文件**: `backend/.../homevisit/HomeVisitRepository.java`

```java
// 查"所有 execution 都完成或跳过"的 visit 数量
@Query("""
    SELECT COUNT(DISTINCT v.id) FROM HomeVisitRecord v
    WHERE v.caregiverKey = :cgKey
    AND v.status != 'completed'
    AND NOT EXISTS (
        SELECT 1 FROM VisitActionExecution e
        WHERE e.visitId = v.id
        AND e.status NOT IN ('completed', 'skipped')
    )
    AND EXISTS (
        SELECT 1 FROM VisitActionExecution e2
        WHERE e2.visitId = v.id
    )
    """)
long countReadyToCompleteVisits(@Param("cgKey") String caregiverKey);
```

### Step 2: 修改 CaregiverController KPI 统计

**文件**: `backend/.../homevisit/CaregiverController.java`

修改 `completedOrders` 计算（S9-CX-B 改过的位置）：

```java
// 原来：只算 status='completed' 的 visit
long completed = homeVisitRepo.countByCaregiverKeyAndStatus(cgKey, "completed");

// 改为：status='completed' + 执行项全完成但未签退的
long completed = homeVisitRepo.countByCaregiverKeyAndStatus(cgKey, "completed");
long readyToComplete = homeVisitRepo.countReadyToCompleteVisits(cgKey);
long effectiveCompleted = completed + readyToComplete;
```

`serviceCompletionRate` 同步用 `effectiveCompleted` 计算。

### Step 3: 前端无改动

KPI 统计口径的变化完全在后端，前端 `GET /caregiver/me` 返回结构不变。

---

## 已核实的字段

| 实体 | 字段 | 真实名 |
|---|---|---|
| VisitActionExecution | visit 外键 | `visitId`（Long，非 relationship） |
| VisitActionExecution | 状态值 | `"started"` / `"completed"` / `"skipped"` |
| HomeVisitRecord | 状态值 | `"scheduled"` / `"checked_in"` / `"completed"` / `"patient_confirmed"` |
| CaregiverService | visit 完成方法 | `complete(Long id, String executionJson, String note)` |

---

## 验证

```bash
# 1. 编译
cd /Users/qq.huang/COPY-practice && mvn compile -pl shared-domain,backend -q

# 2. 启动 H2
mvn spring-boot:run -pl backend -Dspring-boot.run.profiles=h2 &
sleep 8
TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13800000001","password":"care123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

# 3. 查看当前 KPI
curl -s http://localhost:8080/api/v1/caregiver/me \
  -H "Authorization: Bearer $TOKEN" | python3 -c "
import sys,json
d=json.load(sys.stdin)['data']
print('completedOrders:', d['summaryKpi']['completedOrders'])
print('serviceCompletionRate:', d['summaryKpi']['serviceCompletionRate'])
"

# 4. 种子中 visit_action_execution 有 3 条 completed 的（li_father visit）
#    如果该 visit 还未签退（status != completed），readyToComplete 应 = 1
#    effectiveCompleted 应比原来的 completedOrders 多 1

# 5. 前端 build（无改动但确认不破坏）
cd /Users/qq.huang/COPY-practice/frontend && npx vite build --mode shanghai
```

---

## 不做

- 自动把 visit.status 改为 completed（保留 P09 签退流程）
- 照护师绩效规则 A-G（等芹芹给规则）
- 月度统计报表
