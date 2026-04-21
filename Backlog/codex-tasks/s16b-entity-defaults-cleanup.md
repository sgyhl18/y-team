# S16b: Entity 默认值清理 — 去除 5 个实体的硬编码 key

> **日期**: 2026-04-10 | **修订**: v1（字段+创建路径已核实）
> **类型**: Codex 独立执行
> **评分**: 8.5/10（改动机械，双重保护，风险低）
> **前置**: **S16a 已完成 + S16c 已完成**（Service 层必须先显式传入正确 key，否则删默认值会导致空字段）
> **目标**: 去除 5 个实体中 `"doc_main"` / `"cg_main"` 的 Java 字段默认值，确保 key 必须由调用方显式传入

---

## 🚨 执行前提（硬约束）

> **S16c 必须先完成。** S16c 确保所有 Service 层创建实体时显式传入正确的 userKey（从 JWT 解析）。
> 在那之前删 Java 默认值不会导致编译失败，但会导致**运行时空字段**——因为 DB DEFAULT 仍在，但 Java 侧会传 null 给 Hibernate。

---

## ⚠️ 已核实的状态

### 5 个实体的默认值双重保护

| 实体 | 字段 | Java 默认值 | DB DEFAULT | NOT NULL | Java 创建点 | 全部显式 set? |
|---|---|---|---|---|---|---|
| `FollowupTask` | `doctorKey` | `= "doc_main"` | `DEFAULT 'doc_main'` (V8:18) | YES | 4 处 | YES |
| `Referral` | `doctorKey` | `= "doc_main"` | `DEFAULT 'doc_main'` (V13:30) | YES | 1 处 | YES |
| `ServiceCompletion` | `doctorKey` | `= "doc_main"` | `DEFAULT 'doc_main'` (V13:54) | YES | 2 处 | YES |
| `HomeVisitRecord` | `caregiverKey` | `= "cg_main"` | `DEFAULT 'cg_main'` (V8:60) | YES | 0（种子） | N/A |
| `CarePlan` | `caregiverKey` | `= "cg_main"` | `DEFAULT 'cg_main'` (V8:37) | **NO**（nullable） | 0（种子） | N/A |

### Java 创建路径明细（S16c 需确保这些全部传真实 key）

| 实体 | 创建位置 | 是否显式 setDoctorKey/setCaregiverKey |
|---|---|---|
| FollowupTask | `CrossEndService.java:37` | YES — `task.setDoctorKey(doctorKey)` 参数传入 |
| FollowupTask | `FollowupScheduler.java:43` | YES — 但硬编码 `"doc_main"`（S16c 需改） |
| FollowupTask | `DoctorService.java:389` | YES — `task.setDoctorKey(doctorKey)` 参数传入 |
| FollowupTask | `AdminCareGapService.java:123` | YES — 从请求体取，默认 `"doc_main"`（S16c 需改） |
| Referral | `CrossEndService.java:185` | YES — `ref.setDoctorKey(doctorKey)` 参数传入 |
| ServiceCompletion | `CrossEndService.java:101` | YES — `sc.setDoctorKey(doctorKey)` 参数传入 |
| ServiceCompletion | `CaregiverService.java:115` | YES — 设为 caregiverKey（语义重载，见注意） |

> **注意**: `CaregiverService.java:118` 中 `sc.setDoctorKey(r.getCaregiverKey())` 把 `doctorKey` 字段设为照护师的 key。
> 这是有意为之（照护师发起的 ServiceCompletion），但字段名语义不准确。本次不改字段名（改名是 schema migration，超出范围）。

---

## 执行计划

### Step 1: 去除 Java 字段默认值（5 个文件）

> 每个文件改一行。改完后立即编译，确认无报错。

#### 1.1 FollowupTask.java（line 21）

**文件**: `backend/.../followup/FollowupTask.java`

```java
// 原
private String doctorKey = "doc_main";

// 改为
private String doctorKey;
```

#### 1.2 Referral.java（line 23）

**文件**: `backend/.../crossend/Referral.java`

```java
// 原
private String doctorKey = "doc_main";

// 改为
private String doctorKey;
```

#### 1.3 ServiceCompletion.java（line 25）

**文件**: `backend/.../crossend/ServiceCompletion.java`

```java
// 原
private String doctorKey = "doc_main";

// 改为
private String doctorKey;
```

#### 1.4 HomeVisitRecord.java（line 24）

**文件**: `backend/.../homevisit/HomeVisitRecord.java`

```java
// 原
private String caregiverKey = "cg_main";

// 改为
private String caregiverKey;
```

#### 1.5 CarePlan.java（line 30）

**文件**: `backend/.../homevisit/CarePlan.java`

```java
// 原
private String caregiverKey = "cg_main";

// 改为
private String caregiverKey;
```

### Step 2: 编译验证

```bash
cd /Users/qq.huang/COPY-practice && mvn compile -pl shared-domain,backend -q
```

> 应该直接通过——所有创建路径都显式 set 了 key，去掉默认值不影响编译。

### 不做: DB DEFAULT 暂不清理

DB 层的 `DEFAULT 'doc_main'` / `DEFAULT 'cg_main'` **本次不动**。原因：

1. Flyway migration 是不可逆的，需要新建 `V{n}__remove_key_defaults.sql`
2. DB DEFAULT 作为**最后防线**，即使 Java 侧意外传 null，也不会违反 NOT NULL 约束
3. 等 S16c 全部完成、多用户稳定运行后，再通过单独的 migration 清理 DB DEFAULT

---

## 文件改动清单

| # | 文件 | 改动 | 影响 |
|---|---|---|---|
| 1 | `followup/FollowupTask.java:21` | 删 `= "doc_main"` | 无（4 处创建都显式 set） |
| 2 | `crossend/Referral.java:23` | 删 `= "doc_main"` | 无（1 处创建显式 set） |
| 3 | `crossend/ServiceCompletion.java:25` | 删 `= "doc_main"` | 无（2 处创建都显式 set） |
| 4 | `homevisit/HomeVisitRecord.java:24` | 删 `= "cg_main"` | 无（无 Java 创建路径） |
| 5 | `homevisit/CarePlan.java:30` | 删 `= "cg_main"` | 无（无 Java 创建路径） |

---

## 验证

```bash
# 1. 编译
cd /Users/qq.huang/COPY-practice && mvn compile -pl shared-domain,backend -q

# 2. 启动 H2（验证种子数据加载正常——DB DEFAULT 兜底）
mvn spring-boot:run -pl backend -Dspring-boot.run.profiles=h2 &
sleep 8

# 3. 验证 FollowupTask 种子正常加载
TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13700137000","password":"doctor123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

curl -s http://localhost:8080/api/v1/doctor/tasks/stats \
  -H "Authorization: Bearer $TOKEN" | python3 -c "
import sys,json
d=json.load(sys.stdin)['data']
print('total tasks:', d.get('total', 'N/A'))
print('completed:', d.get('completed', 'N/A'))
"
# 预期：有任务数据（种子中 doctor_key='doc_main' 由 DB DEFAULT 生效）

# 4. 验证 HomeVisitRecord 种子正常加载
CG_TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13600136000","password":"care123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

curl -s http://localhost:8080/api/v1/caregiver/visits \
  -H "Authorization: Bearer $CG_TOKEN" | python3 -c "
import sys,json
d=json.load(sys.stdin)['data']
print('visit count:', len(d) if isinstance(d, list) else 'N/A')
"
# 预期：有访视记录

# 5. 前端 build（无改动但确认不破坏）
cd /Users/qq.huang/COPY-practice/frontend && npx vite build --mode shanghai
```

---

## 交接提醒

> **HomeVisitRecord 和 CarePlan 当前无 Java 创建路径（只有种子数据），但删除默认值后：**
> **以后任何新增代码 `new HomeVisitRecord()` 或 `new CarePlan()` 时必须显式 `setCaregiverKey()`，不得依赖默认值。**
> 这两个实体的 DB DEFAULT 仍在兜底，但 Java 侧不再有默认值保护。

---

## 不做

- DB 层 `DEFAULT 'doc_main'` / `DEFAULT 'cg_main'` 清理（保留作为安全网，等多用户稳定后再做）
- `ServiceCompletion.doctorKey` 字段重命名（改名需 schema migration，超出范围）
- `CarePlan.caregiverKey` 加 NOT NULL 约束（需确认是否有合法的 null 场景）
