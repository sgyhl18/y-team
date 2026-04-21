# S12: 管理端 6 个 Promise.resolve → 真实 API

> **日期**: 2026-04-10 | **修订**: v2（核实 DTO 后纠偏）
> **类型**: Codex 独立执行
> **评分**: 8/10
> **前置**: 后端已有对应表和实体，只需接线
> **目标**: 消灭 admin/api.ts 中 6 个 Promise.resolve(MOCK_*) 函数

---

## 问题

`frontend/admin/api.ts` 中 6 个 API 函数直接返回 `Promise.resolve(MOCK_*)`，从不打后端。

---

## ⚠️ 已核实的关键风险

### getDoctors() — DTO 结构不匹配

**前端 `DoctorProfile` interface**: id, doctorKey, name, phone, department, title, specialty, serviceArea, bio, active, **signedPatientCount**, createdAt
**后端 `AdminStatsService.getDoctorStats()`**: doctorKey, name, title, department, **totalTasks, completed, completionRate, overdue, referrals, confirmedServices, breakdown**

> 这两个是完全不同的数据结构。getDoctorStats 返回的是**统计数据**，前端要的是**个人档案**。
> 需要新增一个返回 DoctorProfile 列表的端点，而非复用 getDoctorStats()。

### getMedKpi() — 前端注释说 DTO 不兼容导致 .toFixed() crash

必须先对比真实返回结构，做 normalize 后再接。

---

## 红线规则

> **前端不要直接信任后端 DTO 原样结构，统一在 admin/api.ts 做 normalize。**
> - 数字转 `Number(...)`
> - 空值兜底 `?? 0`
> - 字段名映射（如后端 camelCase vs 前端期望）

---

## 执行计划（按稳定性排序）

### 第一批（最稳，直接接）

#### 1. getMedContracts() → 真实 API

**现状**: `Promise.resolve(MOCK_MED_CONTRACTS)` (~L2174)
**后端**: `GET /admin/med/contracts` — AdminMedCenterController
**改动**:
```typescript
export async function getMedContracts() {
  return adminRequest('/admin/med/contracts')
    .then(normalize)
    .catch(() => MOCK_MED_CONTRACTS);
}
```

#### 2. getMedChronic() → 真实 API

**现状**: `Promise.resolve(MOCK_MED_CHRONIC)` (~L2178)
**后端**: `GET /admin/med/chronic` — AdminMedCenterController
**改动**: 同上模式

### 第二批（需做 DTO 兼容）

#### 3. getMedKpi() → 真实 API + normalize

**现状**: 注释说 `后端 DTO 不兼容，adminRequest 导致 .toFixed() crash`
**改动**:
1. 先读 `AdminMedCenterService` 返回结构
2. 在前端 normalize 函数中做类型转换：
```typescript
function normalizeMedKpi(raw: any[]): MedKpiTeamStat[] {
  return raw.map(item => ({
    ...item,
    followupRate: Number(item.followupRate ?? 0),
    visitRate: Number(item.visitRate ?? 0),
    confirmRate: Number(item.confirmRate ?? 0),
    // ... 其他数字字段都显式 Number()
  }));
}
```
3. `adminRequest('/admin/med/kpi').then(normalizeMedKpi).catch(() => MOCK_MED_KPI)`

#### 4. getDoctors() → 新端点

**现状**: `Promise.resolve(MOCK_DOCTORS)` (~L1960)
**后端**: `GET /admin/doctors` 返回**统计数据**，不是个人档案。

**需新增端点**: `GET /admin/team/doctors`

```java
// AdminTeamController.java（已有此文件）
@GetMapping("/admin/team/doctors")
public ApiResponse<?> getDoctorProfiles() {
    return ApiResponse.ok(doctorProfileRepo.findAll());
}
```

**前端改动**:
```typescript
export async function getDoctors(): Promise<DoctorProfile[]> {
  return adminRequest('/admin/team/doctors')
    .then((list: any[]) => list.map(d => ({
      ...d,
      signedPatientCount: d.signedPatientCount ?? 0,  // 后端无此字段，兜底 0
    })))
    .catch(() => MOCK_DOCTORS);
}
```

### 第三批（补最小端点）

#### 5. getPharmacists() → 新端点

**现状**: `Promise.resolve(MOCK_PHARMACISTS)` (~L3622)
**需新增端点**:
```java
@GetMapping("/admin/team/pharmacists")
public ApiResponse<?> getPharmacists() {
    return ApiResponse.ok(pharmacistRepo.findAll());
}
```
**种子**: pharmacists 表已有 2 行 ✓
**前端**: `adminRequest('/admin/team/pharmacists').catch(() => MOCK_PHARMACISTS)`

> 注意：确认 Pharmacist 实体没有关联对象导致序列化问题。如有，用投影或 DTO 返回。

#### 6. getSupervisors() → 新端点

**现状**: `Promise.resolve(MOCK_SUPERVISORS)` (~L3636)
**需新增端点**:
```java
@GetMapping("/admin/team/supervisors")
public ApiResponse<?> getSupervisors() {
    return ApiResponse.ok(supervisingDoctorRepo.findAll());
}
```
**种子**: supervising_doctors 表已有 2 行 ✓

### 种子数据检查

- `med_contracts` — 检查 data.sql 是否有种子，无则补 2-3 行
- `med_team_kpi` — 检查是否有种子
- `pharmacists` — ✅ 已有 2 行
- `supervising_doctors` — ✅ 已有 2 行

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
  -d '{"phone":"13900139000","password":"admin123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

# 3. 逐个验证（按执行顺序）
curl -s http://localhost:8080/api/v1/admin/med/contracts -H "Authorization: Bearer $TOKEN" | python3 -m json.tool
curl -s http://localhost:8080/api/v1/admin/med/chronic -H "Authorization: Bearer $TOKEN" | python3 -m json.tool
curl -s http://localhost:8080/api/v1/admin/med/kpi -H "Authorization: Bearer $TOKEN" | python3 -m json.tool
curl -s http://localhost:8080/api/v1/admin/team/doctors -H "Authorization: Bearer $TOKEN" | python3 -m json.tool
curl -s http://localhost:8080/api/v1/admin/team/pharmacists -H "Authorization: Bearer $TOKEN" | python3 -m json.tool
curl -s http://localhost:8080/api/v1/admin/team/supervisors -H "Authorization: Bearer $TOKEN" | python3 -m json.tool

# 4. 前端 build
cd /Users/qq.huang/COPY-practice/frontend && npx vite build --mode shanghai
```

---

## 不做

- `getCareWorkers()` — 已通过 getDoctorTeam() 返回
- `getRenewalWorkorders()` — 无后端基础设施（P3）
- `getEnrolleeDetail()` — demo persona 部分 mock，保留
- 删除 MOCK 常量本身（保留为 fallback）
