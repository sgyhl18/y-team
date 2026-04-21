# S14: DoctorService institution 字段 + 工单种子

> **日期**: 2026-04-10 | **修订**: v2（核实字段和枚举后纠偏）
> **类型**: Codex 独立执行
> **评分**: 7.5/10
> **前置**: V14 doctor_profiles 表已有，V7 work_orders 表已有
> **目标**: 消灭 DoctorService 中 3 处 "杨浦区XX" 硬编码 + 补工单种子数据

---

## ⚠️ 已核实的字段真相

### DoctorProfile 实体（真实字段）

| 字段 | 类型 | 说明 |
|---|---|---|
| doctorKey | String(50) | unique |
| name | String(50) | |
| phone | String(20) | |
| department | String(50) | |
| title | String(50) | |
| specialty | String(100) | |
| serviceArea | String(100) | |
| bio | String(500) | |
| active | boolean | |

> **确认：没有 `institution` 字段，需要通过 migration 添加。**

### WorkOrder 枚举（真实值）

**WorkOrderType**: `chronic`, `ltc`, `prescription`, `report_upload`, `insurance_consult`
**WorkOrderStatus**: `pending`, `reviewing`, `approved`, `rejected`, `notified`

> 原方案写的 `FOLLOWUP / REFERRAL / ASSESSMENT / SERVICE` 全部不存在！种子数据必须用真实枚举值。

---

## Part A: institution 字段真实化

### Step 1: Flyway migration — 添加 institution 列

> **⚠️ 先确认当前最高 migration 版本号再命名文件。当前应为 V65，所以用 V66。**

**新建**: `backend/.../resources/db/migration/V66__doctor_profiles_add_institution.sql`

```sql
ALTER TABLE doctor_profiles ADD COLUMN institution VARCHAR(100) DEFAULT '社区卫生服务中心';
```

### Step 2: DoctorProfile 实体添加字段

**文件**: `backend/src/main/java/com/hgi/healtharchive/domain/admin/DoctorProfile.java`

```java
@Column(length = 100)
private String institution;
```

加 getter/setter（或确认有 @Data/@Getter）。

### Step 3: data.sql 补种子

```sql
-- 在 doctor_profiles INSERT 后添加 UPDATE（H2 模式下 Flyway 不生效，需 data.sql 设值）
UPDATE doctor_profiles SET institution = '杨浦区殷行社区卫生服务中心' WHERE doctor_key = 'doc_main';
```

### Step 4: DoctorService 读取真实值

**文件**: `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorService.java`

```java
// L218: getDoctorProfile() — 替换硬编码
DoctorProfile profile = doctorProfileRepo.findByDoctorKey(doctorKey).orElse(null);
result.put("institution", profile != null && profile.getInstitution() != null 
    ? profile.getInstitution() : "社区卫生服务中心");

// L287, L343: getTeamInfo() — 同理替换
// L331: care worker institution 暂留硬编码（care_workers 表无 institution 字段）
```

---

## Part B: 工单种子数据

### 执行

**文件**: `backend/src/main/resources/data.sql`

补 5 条代表性工单种子，**使用真实枚举值**：

```sql
INSERT INTO work_orders (order_no, persona_key, type, title, status, materials_json, submitted_at, updated_at) VALUES
('WO-2026-001', 'li_father', 'chronic', '高血压慢病管理工单', 'approved', '{}', '2026-04-01 10:00:00', '2026-04-02 14:00:00'),
('WO-2026-002', 'li_mother', 'chronic', '糖尿病慢病管理工单', 'approved', '{}', '2026-04-03 09:00:00', '2026-04-04 16:00:00'),
('WO-2026-003', 'li_father', 'prescription', '高血压用药续方', 'pending', '{}', '2026-04-08 11:00:00', '2026-04-08 11:00:00'),
('WO-2026-004', 'li_mother', 'ltc', '长护险评估申请', 'reviewing', '{}', '2026-04-09 08:00:00', '2026-04-09 08:00:00'),
('WO-2026-005', 'li_father', 'report_upload', '体检报告上传确认', 'pending', '{}', '2026-04-10 07:00:00', '2026-04-10 07:00:00');
```

---

## 做前确认清单

- [x] DoctorProfile 实体路径：`backend/.../domain/admin/DoctorProfile.java`
- [x] 无 institution 字段，需 V66 migration 添加
- [x] WorkOrderType 合法值：`chronic, ltc, prescription, report_upload, insurance_consult`
- [x] WorkOrderStatus 合法值：`pending, reviewing, approved, rejected, notified`
- [x] materials_json 字段类型：TEXT（可存 `'{}'`）

---

## 验证

```bash
# 1. 编译
cd /Users/qq.huang/COPY-practice && mvn compile -pl shared-domain,backend -q

# 2. 启动 H2
mvn spring-boot:run -pl backend -Dspring-boot.run.profiles=h2 &
sleep 8

# 3. 验证 institution
TOKEN_DOC=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13700137000","password":"doctor123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

curl -s http://localhost:8080/api/v1/doctor/me \
  -H "Authorization: Bearer $TOKEN_DOC" | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['institution'])"
# 预期："杨浦区殷行社区卫生服务中心"

# 4. 验证工单
TOKEN_ADMIN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13900139000","password":"admin123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

curl -s http://localhost:8080/api/v1/admin/dashboard/service-stats \
  -H "Authorization: Bearer $TOKEN_ADMIN" | python3 -c "
import sys,json
d=json.load(sys.stdin)['data']
wo = d.get('workOrdersByStatus', d.get('workOrders', {}))
print('workOrders:', wo)
"
# 预期：total=5，pending=2，reviewing=1，approved=2

# 5. 前端 build
cd /Users/qq.huang/COPY-practice/frontend && npx vite build --mode shanghai
```

---

## 不做

- `teamOnlineToday`（需在线状态系统，P3）
- care_workers 的 institution 字段（需确认实体结构）
