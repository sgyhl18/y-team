# S7A: P22 团队面板 + P23 团队名片 → HYBRID

## Context

S6 完成后，纯 MOCK 剩余 6 页（医生端 3 + 管理端 3）。
S7A 目标：**2 个医生端团队页面 MOCK_ONLY → HYBRID**。

| 页面 | 功能 | 难度 | 策略 |
|---|---|---|---|
| P22 TeamPanel | 团队管理面板（成员列表+绩效+在线状态） | 中 | 复用 team_compositions + 4 成员表，新增 GET /doctor/team 聚合端点 |
| P23 TeamCard | 团队对外名片（签约二维码+成员简介+服务标签） | 低 | 复用 P22 同一端点数据 |

完成后 MOCK_ONLY: 6 → 4，医生端 MOCK_ONLY: 3 → 1（仅剩 P14 BatchBlue）。

### HYBRID 真实/假值边界（必须清楚）

| 字段 | P22 | P23 | 数据来源 |
|---|---|---|---|
| 成员身份（姓名/角色/机构/专长） | **真实** | **真实** | team_compositions + 4 成员表 |
| 团队名 / teamSize | **真实** | **真实** | doctor_profiles.name 拼接 |
| 在线状态 | fallback | N/A | 无在线状态系统 |
| 成员 stats（今日任务/已完成/签约居民） | fallback | N/A | 需按成员聚合，超出 S7A 范围 |
| 团队绩效卡（94分/92%/¥4.2k） | fallback | N/A | 无团队级聚合绩效 |
| 成员简介 bio | N/A | fallback | 4 成员表均无 bio 列 |
| SERVICES 标签 | N/A | fallback | 配置数据 |
| 二维码 / 联系电话 | N/A | fallback | 无后端电话归属 |

---

## 架构约束

1. **HYBRID 模式不变**：try API → catch console.warn('[HYBRID fallback] ...') → 保留原 hardcoded 数据
2. **不删任何 mock 数据**：hardcoded 数据保留在组件内作为 fallback
3. **零新表**：复用 V27 的 pharmacists / supervising_doctors / care_workers / team_compositions + doctor_profiles
4. **doctor/api.ts 统一入口**
5. **data.sql 补种子**：H2 不跑 Flyway，V27 种子需同步到 data.sql

---

## Phase 1: data.sql 补充团队成员种子

**修改**：`backend/src/main/resources/data.sql`

> V27 migration 有种子，但 H2 ddl-auto=create-drop 不跑 Flyway。必须在 data.sql 补齐。
> **重要**：doctor_profiles 的 INSERT 已存在于 data.sql（约 line 5733），必须确认 pharmacists/supervising_doctors/care_workers 的 INSERT 放在 doctor_profiles 之后。

在 data.sql 末尾追加：

```sql
-- === 团队成员种子（对齐 V27__doctor_team_members.sql）===
-- ⚠️ DEMO SEED: 这些是演示团队，真实环境由管理员通过 /admin/team/ 端点管理

-- pharmacists: 药师
INSERT INTO pharmacists (id, name, title, hospital, specialty, phone, status, sort_order) VALUES
(1, '王文博', '主管药师', '杨浦区XX社区卫生服务中心', '用药审查 · 药物依从性 · 处方核查', '13800001002', 'active', 1),
(2, '李晓燕', '临床药师', '杨浦区XX社区卫生服务中心', '慢病用药 · 药物相互作用', '13800001003', 'active', 2);

-- supervising_doctors: 专科协作医生
INSERT INTO supervising_doctors (id, name, title, hospital, specialty, phone, status, sort_order) VALUES
(1, '李志远', '心内科主任医师', 'XX市第一医院', '高血压 · 冠心病 · 心律失常', '13800002001', 'active', 1),
(2, '赵教授', '内分泌科副主任', 'XX市第一医院', '糖尿病 · 甲状腺疾病', '13800002002', 'active', 2);

-- care_workers: 照护师
INSERT INTO care_workers (id, name, cert_type, cert_level, phone, status, sort_order) VALUES
(1, '陈慧敏', '养老护理员', '高级', '13800003001', 'active', 1),
(2, '刘晓红', '养老护理员', '中级', '13800003002', 'active', 2);

-- team_compositions: 团队组合
-- doctor_profiles 种子中 doc_main 的 id 由自增确定，用子查询关联
-- FALLBACK: 如果子查询返回 NULL（doctor_profiles 未插入），用 COALESCE 兜底到 1
INSERT INTO team_compositions (id, doctor_id, pharmacist_id, care_worker_id, supervisor_id, is_active) VALUES
(1, COALESCE((SELECT id FROM doctor_profiles WHERE doctor_key = 'doc_main'), 1), 1, 1, 1, TRUE);
```

**人名对齐**：
- P22 mock "王药师" → 种子 "王文博"
- P22 mock "陈照护师" → 种子 "陈慧敏"  
- P22 mock "李主任" → 种子 "李志远"
- P22 mock "刘护士" → **无对应实体**（社区护士不在现有 4 表中，不新建表）
- API 返回 4 人（不含护士），mock 5 人——HYBRID 以 API 为准

---

## Phase 2: 后端 — GET /doctor/team 聚合端点

### S7A-2a. TeamCompositionRepository 新增查询

**修改**：`backend/src/main/java/com/hgi/healtharchive/domain/admin/TeamCompositionRepository.java`

新增：

```java
Optional<TeamComposition> findByDoctorIdAndIsActiveTrue(Long doctorId);
```

### S7A-2b. DoctorService 新增团队聚合方法

**修改**：`backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorService.java`

注入 `TeamCompositionRepository`、`PharmacistRepository`、`SupervisingDoctorRepository`、`CareWorkerRepository`（4 个 Repository 来自 admin 包）。

新增方法：

```java
/** P22/P23: 获取当前医生的团队成员聚合信息 */
public Map<String, Object> getTeamInfo(String doctorKey) {
    Map<String, Object> result = new LinkedHashMap<>();
    
    // 获取医生自身信息
    DoctorProfile doc = doctorProfileRepository.findByDoctorKey(doctorKey)
        .orElse(null);
    if (doc == null) return result;
    
    // 获取团队组合
    TeamComposition team = teamCompositionRepository.findByDoctorIdAndIsActiveTrue(doc.getId())
        .orElse(null);
    
    // 构建成员列表
    List<Map<String, Object>> members = new ArrayList<>();
    
    // 1. 医生自身（团队长）
    Map<String, Object> docMember = new LinkedHashMap<>();
    docMember.put("id", "doc_" + doc.getId());
    docMember.put("name", doc.getName());
    docMember.put("role", "家庭医生");
    docMember.put("type", "团队长");
    docMember.put("institution", "杨浦区XX社区卫生服务中心"); // TODO: doctor_profiles 补 institution 列
    docMember.put("specialty", doc.getSpecialty());
    docMember.put("phone", doc.getPhone());
    docMember.put("isMe", true);
    members.add(docMember);
    
    if (team != null) {
        // 2. 专科协作医生
        if (team.getSupervisorId() != null) {
            supervisingDoctorRepository.findById(team.getSupervisorId()).ifPresent(s -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("id", "sup_" + s.getId());
                m.put("name", s.getName());
                m.put("role", "专科协作医生");
                m.put("type", s.getSpecialty() != null ? s.getSpecialty().split(" · ")[0] : "专科");
                m.put("institution", s.getHospital());
                m.put("specialty", s.getSpecialty());
                m.put("phone", s.getPhone());
                m.put("isMe", false);
                members.add(m);
            });
        }
        
        // 3. 药师
        if (team.getPharmacistId() != null) {
            pharmacistRepository.findById(team.getPharmacistId()).ifPresent(p -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("id", "pha_" + p.getId());
                m.put("name", p.getName());
                m.put("role", "临床药师");
                m.put("type", "药师服务");
                m.put("institution", p.getHospital());
                m.put("specialty", p.getSpecialty());
                m.put("phone", p.getPhone());
                m.put("isMe", false);
                members.add(m);
            });
        }
        
        // 4. 照护师
        if (team.getCareWorkerId() != null) {
            careWorkerRepository.findById(team.getCareWorkerId()).ifPresent(c -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("id", "cw_" + c.getId());
                m.put("name", c.getName());
                m.put("role", "长护险照护师");
                m.put("type", "居家照护");
                m.put("institution", "XX照护服务机构"); // care_workers 表无 hospital 列
                m.put("specialty", c.getCertType() + " · " + c.getCertLevel());
                m.put("phone", c.getPhone());
                m.put("isMe", false);
                members.add(m);
            });
        }
    }
    
    result.put("members", members);
    result.put("teamSize", members.size());
    result.put("teamName", doc.getName() + "家庭医生团队");
    result.put("institution", "杨浦区XX社区卫生服务中心");
    
    return result;
}
```

### S7A-2c. DoctorController 新增端点

**修改**：`backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorController.java`

新增：

```java
@GetMapping("/team")
public ApiResponse<Map<String, Object>> getTeam(Authentication auth) {
    return ApiResponse.ok(doctorService.getTeamInfo(doctorKey(auth)));
}
```

### S7A-2d. DoctorService.getDoctorProfile() 修复 teamSize 硬编码

**修改**：`backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorService.java`

将 line 202 附近的 `m.put("teamSize", 5);` 改为动态查询：

```java
// 替换 hardcoded teamSize（原注释: // TODO: team_compositions 聚合）
TeamComposition tc = teamCompositionRepository.findByDoctorIdAndIsActiveTrue(doc.getId()).orElse(null);
int teamSize = 1; // 至少有医生自己
if (tc != null) {
    if (tc.getSupervisorId() != null) teamSize++;
    if (tc.getPharmacistId() != null) teamSize++;
    if (tc.getCareWorkerId() != null) teamSize++;
}
m.put("teamSize", teamSize);
```

---

## Phase 3: 前端 API 层

### S7A-3a. `frontend/doctor/api.ts` 新增团队 API

```typescript
// === P22/P23 团队信息 ===
export interface TeamMember {
  id: string;
  name: string;
  role: string;        // 家庭医生 / 专科协作医生 / 临床药师 / 长护险照护师
  type: string;        // 团队长 / 心内科 / 药师服务 / 居家照护
  institution: string;
  specialty: string;
  phone: string;
  isMe: boolean;
}

export interface TeamInfo {
  members: TeamMember[];
  teamSize: number;
  teamName: string;      // "张建国家庭医生团队"
  institution: string;
}

export const getDoctorTeam = (): Promise<TeamInfo> =>
  req<TeamInfo>('/doctor/team');
```

---

## Phase 4: 前端页面 HYBRID 接入

### S7A-4a. P22_TeamPanel.tsx — HYBRID 改造

1. `import { getDoctorTeam, type TeamInfo } from '../api';`
2. 新增 `import { useEffect, useState } from 'react';`（当前只 import React + useState）
3. 新增 state + useEffect：

```typescript
const [apiTeam, setApiTeam] = useState<TeamInfo | null>(null);

useEffect(() => {
  getDoctorTeam()
    .then(data => {
      if (data.members && data.members.length > 0) setApiTeam(data);
    })
    .catch(() => {
      console.warn('[HYBRID fallback] P22 TeamPanel using hardcoded members');
    });
}, []);
```

4. 渲染逻辑合并——API 成员映射到现有 members 结构：

```typescript
const displayMembers = apiTeam
  ? apiTeam.members.map((m, i) => ({
      id: m.id,
      name: m.name,
      role: m.role,
      type: m.type,
      institution: m.institution,
      specialty: m.specialty || '',
      icon: m.isMe ? Stethoscope : m.role.includes('药') ? Pill : m.role.includes('照护') ? Heart : m.role.includes('专科') ? Activity : User,
      color: m.isMe ? 'blue' : ['purple', 'emerald', 'amber', 'pink'][i - 1] || 'pink',
      status: 'online' as const,  // 无在线状态系统，默认 online（HYBRID fallback）
      stats: { todayTasks: 0, completedTasks: 0, activeResidents: 0 }, // HYBRID fallback: 无按成员聚合
      isMe: m.isMe,
    }))
  : members;

const teamSize = apiTeam?.teamSize ?? 5;
```

5. 将 StatCard 的硬编码 `"5"` 改为 `teamSize.toString()`
6. 列表渲染从 `members.map(...)` 改为 `displayMembers.map(...)`
7. **保持 hardcoded 的部分**（代码注释标注 `// HYBRID fallback`）：
   - 团队绩效卡（94分/92%/¥4.2k）
   - 在线状态（online/busy/service/offline）
   - 成员 stats（todayTasks/completedTasks/activeResidents）
   - "今日在线" 统计（"3"）
   - "签约居民" 统计（"156"）

### S7A-4b. P23_TeamCard.tsx — HYBRID 改造

1. `import { getDoctorTeam, type TeamInfo } from '../api';`
2. 新增 state + useEffect：

```typescript
const [apiTeam, setApiTeam] = useState<TeamInfo | null>(null);

useEffect(() => {
  getDoctorTeam()
    .then(data => {
      if (data.members && data.members.length > 0) setApiTeam(data);
    })
    .catch(() => {
      console.warn('[HYBRID fallback] P23 TeamCard using hardcoded members');
    });
}, []);
```

3. 渲染逻辑合并——API 成员映射到 MEMBERS 结构：

```typescript
const GRAD_CYCLE = [
  'from-blue-500 to-blue-700',
  'from-emerald-500 to-teal-600',
  'from-amber-500 to-orange-500',
  'from-pink-500 to-rose-500',
  'from-purple-500 to-violet-600',
];
const BADGE_CYCLE = [
  'bg-blue-100 text-blue-700',
  'bg-emerald-100 text-emerald-700',
  'bg-amber-100 text-amber-700',
  'bg-pink-100 text-pink-700',
  'bg-purple-100 text-purple-700',
];

const displayMembers = apiTeam
  ? apiTeam.members.map((m, i) => ({
      initial: m.name[0],
      name: m.name,
      title: m.role + (m.type !== m.role ? ' · ' + m.type : ''),
      institution: m.institution,
      tags: m.specialty ? m.specialty.split(' · ') : [],
      bio: '',  // API 无 bio 字段——前端可用 specialty 替代显示
      grad: GRAD_CYCLE[i % GRAD_CYCLE.length],
      badge: BADGE_CYCLE[i % BADGE_CYCLE.length],
    }))
  : MEMBERS;

const teamName = apiTeam?.teamName ?? '张建国家庭医生团队';
const teamInstitution = apiTeam?.institution ?? 'XX社区卫生服务中心';
```

4. 名片顶部的 `张建国家庭医生团队` → `teamName`，`XX社区卫生服务中心` → `teamInstitution`
5. 成员列表 `MEMBERS.map(...)` → `displayMembers.map(...)`
6. `{MEMBERS.length} 人` → `{displayMembers.length} 人`
7. **保持 hardcoded 的部分**：
   - SERVICES 标签（配置数据）
   - 二维码 / 联系电话
   - 底部操作按钮（发送名片/复制链接）

---

## 验证清单

### 编译验证
```bash
cd /Users/qq.huang/COPY-practice && mvn compile -pl shared-domain,backend -q
cd frontend && npx vite build --mode shanghai
```

### API Smoke Test
```bash
# P22/P23 团队信息
curl -s --noproxy '*' http://127.0.0.1:8080/api/v1/doctor/team \
  -H "Authorization: Bearer test" | python3 -m json.tool
# 预期：返回 members 数组（4人：张建国+李志远+王文博+陈慧敏），teamSize=4，teamName="张建国家庭医生团队"
# 每个成员有 id/name/role/type/institution/specialty/phone/isMe 字段

# 确认 /doctor/me 的 teamSize 动态化
curl -s --noproxy '*' http://127.0.0.1:8080/api/v1/doctor/me \
  -H "Authorization: Bearer test" | python3 -m json.tool | grep teamSize
# 预期：teamSize = 4（非硬编码 5）

# 确认种子数据完整
curl -s --noproxy '*' http://127.0.0.1:8080/api/v1/admin/team/pharmacists \
  -H "Authorization: Bearer test" | python3 -m json.tool
# 预期：2 条药师记录（王文博+李晓燕）

curl -s --noproxy '*' http://127.0.0.1:8080/api/v1/admin/team/supervisors \
  -H "Authorization: Bearer test" | python3 -m json.tool
# 预期：2 条专科医生记录（李志远+赵教授）

curl -s --noproxy '*' http://127.0.0.1:8080/api/v1/admin/team/care-workers \
  -H "Authorization: Bearer test" | python3 -m json.tool
# 预期：2 条照护师记录（陈慧敏+刘晓红）

curl -s --noproxy '*' http://127.0.0.1:8080/api/v1/admin/team/compositions \
  -H "Authorization: Bearer test" | python3 -m json.tool
# 预期：1 条团队组合（doctor_id=doc_main 的 id, pharmacist=1, care_worker=1, supervisor=1）
```

### 功能验证（浏览器）
1. 医生端 → P22 团队管理 → 看到 4 位真实成员（张建国/李志远/王文博/陈慧敏），mock 的"刘护士"不再出现
2. 医生端 → P23 团队名片 → 团队名"张建国家庭医生团队"来自 API，4 成员展示
3. 后端停掉 → P22 fallback 回 5 人 mock → P23 fallback 回 5 人 MEMBERS → 不白屏

### 预期结果
- `GET /doctor/team` 返回 4 成员聚合信息
- `GET /doctor/me` teamSize=4（动态）
- P22/P23 前端用真实成员身份渲染
- 后端停掉时 fallback 正常

---

## 文件清单（预计 6 个文件）

| 操作 | 文件 |
|------|------|
| 修改 | `backend/src/main/resources/data.sql` — +pharmacists/supervising_doctors/care_workers/team_compositions 种子 |
| 修改 | `backend/src/main/java/com/.../admin/TeamCompositionRepository.java` — +findByDoctorIdAndIsActiveTrue |
| 修改 | `backend/src/main/java/com/.../followup/DoctorService.java` — +getTeamInfo() +teamSize 动态化 +注入 4 个 Repository |
| 修改 | `backend/src/main/java/com/.../followup/DoctorController.java` — +GET /team |
| 修改 | `frontend/doctor/api.ts` — +TeamMember/TeamInfo 类型 + getDoctorTeam() |
| 修改 | `frontend/doctor/pages/P22_TeamPanel.tsx` — HYBRID |
| 修改 | `frontend/doctor/pages/P23_TeamCard.tsx` — HYBRID |

---

## 风险提示

1. **data.sql team_compositions 子查询**（中风险）：`COALESCE((SELECT id FROM doctor_profiles WHERE doctor_key = 'doc_main'), 1)` 带 fallback。如果 doctor_profiles INSERT 在 team_compositions 之后执行，子查询返回 NULL，COALESCE 兜底到 1。验证方法：启动后 curl `/admin/team/compositions` 检查 doctor_id。
2. **社区护士无对应实体**（低风险）：P22 mock 5 人，API 返回 4 人。差异可接受——护士角色在现有表结构中无对应。如需补充，可后续新建 `community_nurses` 表。
3. **P23 bio 为空**（低风险）：4 成员表均无 bio 列。前端可判断 `bio === ''` 时隐藏简介行或显示 specialty 替代。
4. **DoctorService 注入 4 个 admin Repository**（低风险）：跨包引用。Spring 自动扫描无问题（都在 `com.hgi.healtharchive.domain` 下），但会增加 DoctorService 的依赖数。可接受——聚合端点的本质就是跨表 JOIN。

---

## 定位声明

- **P22 团队面板**：HYBRID 聚合视图。成员身份真实，stats/状态 fallback。
- **P23 团队名片**：HYBRID 聚合视图。团队名/成员/标签真实，bio/电话/二维码 fallback。

与 S1–S6 保持一致的 HYBRID 过渡策略。
