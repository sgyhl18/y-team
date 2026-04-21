# S8: 管理端 3 页 MOCK_ONLY → HYBRID

> **目标**: 处理最后 3 个纯 MOCK 页面，全系统 MOCK_ONLY 归零（或标记暂缓）
> **日期**: 2026-04-09
> **前置**: S7A（医生团队 P22/P23）+ S7B（P14 批量蓝）已完成

---

## 数据模型关键认知（芹芹 Review 后修正）

> ⚠️ **milestone_steps 是模板表，不是实例表**
>
> | 表 | 角色 | 有 persona_key？ | 有 completed？ |
> |---|---|---|---|
> | `milestone_templates` | 里程碑定义（per disease） | ❌ | ❌ |
> | `milestone_steps` | 步骤定义（per milestone） | ❌ | ❌ |
> | `pathway_enrollment` | 入组记录（per persona） | ✅ | ✅ status |
> | **`profile_tasks`** | **步骤执行实例（per persona per step）** | ✅ | ✅ completed |
>
> **profile_tasks 就是 pathway_step_instance**，通过 `source_type='pathway'` + `action_type` 匹配 milestone step code。
>
> 当前种子：
> - pathway_enrollment: 3 条（li_father×1, li_mother×2）
> - profile_tasks(pathway): **仅 2 条**（li_father HTN_S01 + HTN_S02，均 completed）
> - li_mother: **0 条**步骤实例

---

## 现状分析

| 页面 | 文件 | 行数 | 后端表 | 后端端点 | HYBRID 难度 |
|---|---|---|---|---|---|
| **MilestoneTrackerPage** | `admin/pages/MilestoneTrackerPage.tsx` | 1817 | ✅ 实例层已有（profile_tasks + pathway_enrollment） | ✅ PathwayController 已有 per-persona 端点 | **中** — 需 1 个聚合端点 + 补种子 |
| **CityConfigPage** | `admin/pages/CityConfigPage.tsx` | 374 | ❌ 无 | ❌ 无 | **低** — demo-only API 化 |
| **WcBenefitsPage** | `admin/pages/wc/WcBenefitsPage.tsx` | 621 | ❌ 无 | ❌ 无 | **高** — 整个 WC 模块无后端 |

## 决策：拆为 S8A + S8B + WcBenefits 暂缓

---

### S8A: MilestoneTrackerPage HYBRID（本批执行）

> **定位：过渡方案**
> 本轮把页面从纯 MOCK 升级为"实例驱动 HYBRID"。
> 后续升级路径：补全 pathway_step_instance 完整实例层 + evidence 表。

**策略**: 新增 `GET /admin/milestones/tracker` 聚合端点，从**实例表** `profile_tasks` + `pathway_enrollment` 聚合真实执行数据

**核心数据流**:
```
pathway_enrollment (persona enrolled in pathway)
        ↓ JOIN
profile_tasks WHERE source_type='pathway' (per-persona step execution)
        ↓ JOIN
milestone_steps (step definitions: name, deadline_days)
        ↓ JOIN
health_profiles (persona name)
        ↓
聚合 API 返回
```

**聚合算法（实例驱动，非模板推导）**:
1. 查 `pathway_enrollment WHERE status='ACTIVE'` → 得到入组 persona 列表
2. 对每个 enrollment，查 `profile_tasks WHERE persona_key=? AND source_type='pathway'` → 得到实际执行记录
3. completed = profile_tasks WHERE completed=true → 完成步骤列表
4. current step = milestone_steps 定义中，**排除已完成的 action_type**，取 step_order 最小的
5. deadlineDays = enrollment.enrolled_at + step.deadline_days - now()
6. status = 全部完成→COMPLETED, deadlineDays<0→OVERDUE, deadlineDays≤7→NEAR_DEADLINE, else IN_PROGRESS

**vs 错误算法（v1 计划）**:
```diff
- milestone_steps WHERE completed_at IS NULL  ← 模板表没有 completed_at！
+ profile_tasks WHERE source_type='pathway' AND completed=true  ← 实例表
```

#### 真实/Fallback 边界（修正版）

| 字段 | 来源 | 说明 |
|---|---|---|
| 患者列表（name, personaKey） | ✅ 真实 | pathway_enrollment JOIN health_profiles |
| 入组日期（enrolledDate） | ✅ 真实 | pathway_enrollment.enrolled_at |
| diseaseCode | ✅ 真实 | pathway_enrollment.pathway_code → 映射 disease（PW_HTN→HTN） |
| 完成步骤列表（completedSteps） | ✅ 真实 | profile_tasks WHERE completed=true，action_type 即 step code |
| 当前步骤（currentStepId/Name） | ✅ 真实 | milestone_steps 定义排除已完成，取最小 step_order |
| deadlineDays | ✅ 真实 | enrolled_at + deadline_days - now() |
| status | ✅ 真实 | 由 deadlineDays + completedSteps 计算 |
| 证据验收状态（evidenceStatus） | ⚠️ Fallback | 无 evidence_verifications 表 |
| 每病种里程碑定义（drawer） | ⚠️ Fallback | 前端 DISEASE_MILESTONES 1346 行保留 |
| populationTag / tier | ⚠️ Fallback | 后端无 population_tags 表 |
| diseaseName / diseaseColor | ⚠️ Fallback | 前端映射表（pathwayCode→disease 颜色） |

**HYBRID 范围**:
- ✅ 列表页患者数据（入组人、病种、已完成步骤、当前步骤、剩余天数、状态）→ **真实 API**
- ⚠️ 详情 drawer 里程碑定义 → **保留前端 DISEASE_MILESTONES**
- ⚠️ 证据双轨验收 → **保留前端 mock**
- ⚠️ 31 条 MOCK_PATIENTS 完整保留为 fallback

#### Phase 1: 补种子数据

> **这是 S8A 成败关键** — API 一接上，如果只返回 1-2 个患者，页面会"真了但空了"。

**当前种子盘点**:
- pathway_enrollment: li_father(STROKE), li_mother(DM+HTN) = 3 条
- profile_tasks(pathway): li_father(HTN_S01+S02) = 2 条
- milestone_steps(template): HTN 6步 = 6 条

**需补种子** (data.sql):
1. **li_mother 补 2 条 profile_tasks**（pathway 类型）:
   - `('li_mother', 'DM_S01', '完成糖尿病首次评估问卷', ..., true, 'pathway')` — DM 第1步已完成
   - `('li_mother', 'HTN_S01', '完成首次评估问卷', ..., true, 'pathway')` — HTN 第1步已完成
2. **milestone_steps 补 DM 模板**（目前只有 HTN 6 步）:
   - DM_S01 ~ DM_S06（参照 MilestoneTrackerPage.tsx 中 DISEASE_MILESTONES.DM 定义）
3. **可选**: 补 li_main 的 HEALTHY 路径 enrollment + 1 条 profile_task

**补完后种子**:
- pathway_enrollment: 3 条（不变）
- profile_tasks(pathway): 4-5 条
- milestone_steps(template): 12+ 条（HTN 6 + DM 6+）
- 页面返回 3 个患者，跨 2-3 病种

#### Phase 2: 后端聚合端点

**文件**: `backend/.../pathway/PathwayController.java`

新增端点:
```
GET /admin/milestones/tracker?diseaseCode=&status=
```

返回:
```json
[{
  "id": 1,
  "name": "李大爷",
  "personaKey": "li_father",
  "pathwayCode": "PW_STROKE",
  "diseaseCode": "HTN",
  "enrolledDate": "2026-01-15",
  "currentStepId": "HTN_S03",
  "currentStepName": "30天内出现降压药购药记录",
  "deadlineDays": 12,
  "completedSteps": ["HTN_S01", "HTN_S02"],
  "totalSteps": 6,
  "status": "IN_PROGRESS"
}]
```

**Service 方法**: `PathwayService.getMilestoneTrackerSummary(diseaseCode, status)`

```java
// 伪代码
List<PathwayEnrollment> enrollments = enrollmentRepo.findByStatus("ACTIVE");
for (enrollment : enrollments) {
    String name = healthProfileRepo.findByPersonaKey(enrollment.personaKey).getName();
    
    // 实例层：真实完成了什么
    List<ProfileTask> pathwayTasks = profileTaskRepo
        .findByPersonaKeyAndSourceType(enrollment.personaKey, "pathway");
    List<String> completedStepCodes = pathwayTasks.stream()
        .filter(t -> t.isCompleted())
        .map(t -> t.getActionType())  // action_type = step code
        .toList();
    
    // 模板层：应该做什么（用于找"当前步骤"）
    String diseaseCode = pathwayCodeToDisease(enrollment.pathwayCode);
    List<MilestoneStep> allSteps = milestoneStepRepo
        .findByDiseaseCode(diseaseCode);  // 需要 JOIN milestone_templates
    
    // 当前步骤 = 未完成中 step_order 最小的
    MilestoneStep currentStep = allSteps.stream()
        .filter(s -> !completedStepCodes.contains(s.getStepId()))
        .min(Comparator.comparing(MilestoneStep::getStepOrder))
        .orElse(null);
    
    // 剩余天数 = enrolled_at + deadline_days - now
    int deadlineDays = currentStep != null
        ? (int) ChronoUnit.DAYS.between(LocalDate.now(),
            enrollment.enrolledAt.toLocalDate().plusDays(currentStep.getDeadlineDays()))
        : 0;
    
    // 状态
    String status = currentStep == null ? "COMPLETED"
        : deadlineDays < 0 ? "OVERDUE"
        : deadlineDays <= 7 ? "NEAR_DEADLINE"
        : "IN_PROGRESS";
}
```

**pathwayCode→diseaseCode 映射**:
```java
// PW_HTN → HTN, PW_DM → DM, PW_STROKE → STROKE, PW_CHD → CHD, etc.
private String pathwayCodeToDisease(String pathwayCode) {
    return pathwayCode.replace("PW_", "");
}
```

**需要新增 Repository 方法**:
- `ProfileTaskRepository.findByPersonaKeyAndSourceType(String personaKey, String sourceType)`
- 或者通过 `action_type LIKE '%_S%'` + `source_type = 'pathway'` 筛选

#### Phase 3: 前端 api.ts 接口

**文件**: `frontend/admin/api.ts`

```typescript
export interface MilestoneTrackerRecord {
  id: number;
  name: string;
  personaKey: string;
  pathwayCode: string;
  diseaseCode: string;
  enrolledDate: string;
  currentStepId: string | null;   // null = all completed
  currentStepName: string | null;
  deadlineDays: number;
  completedSteps: string[];
  totalSteps: number;
  status: 'IN_PROGRESS' | 'NEAR_DEADLINE' | 'OVERDUE' | 'COMPLETED';
}

export async function getMilestoneTracker(
  diseaseCode?: string,
  status?: string,
): Promise<MilestoneTrackerRecord[]> {
  const params = new URLSearchParams();
  if (diseaseCode && diseaseCode !== 'ALL') params.set('diseaseCode', diseaseCode);
  if (status && status !== 'ALL') params.set('status', status);
  const qs = params.toString() ? `?${params}` : '';
  return adminRequest<MilestoneTrackerRecord[]>(`/admin/milestones/tracker${qs}`);
}
```

#### Phase 4: 前端 HYBRID 改造

**文件**: `frontend/admin/pages/MilestoneTrackerPage.tsx`

改动范围:
1. 新增 `apiPatients` state + useEffect 调 `getMilestoneTracker()`
2. `displayPatients = apiPatients.length > 0 ? apiPatients.map(convertApiToMock) : MOCK_PATIENTS`
3. `convertApiToMock()` 函数：从 API record 映射到现有 `MilestonePatientRecord` 格式
   - diseaseColor: 从 DISEASE_COLOR_LOOKUP[diseaseCode] 查
   - currentMilestoneId/Name: 从 milestone_steps 模板推导（或后端直接返回）
   - evidenceStatus: fallback 为空数组（API 不返回证据）
   - populationTag / tier: fallback 为 'QUEUE'
4. **完整保留**: DISEASE_MILESTONES（drawer 内里程碑定义 1346 行）
5. **完整保留**: 31 条 MOCK_PATIENTS 作为 fallback
6. **完整保留**: 证据双轨验收表格
7. catch 内 `console.warn('[HYBRID fallback] MilestoneTracker using hardcoded patients')`
8. stats 计算改为基于 `displayPatients`
9. 搜索/筛选 useMemo 基于 `displayPatients`

**不改**:
- drawer 内里程碑展示逻辑
- 证据双轨验收表格
- 病种颜色/状态配置常量
- DISEASE_FILTERS / STATUS_FILTERS

#### Phase 5: 验证

```bash
# 1. 端点返回数据
curl -s http://localhost:8080/api/v1/admin/milestones/tracker \
  -H "Authorization: Bearer $TOKEN" | jq '.code, (.data | length)'
# 期望: 200, 3（li_father×1 + li_mother×2 enrollment）

# 2. 返回字段包含真实执行数据
curl -s http://localhost:8080/api/v1/admin/milestones/tracker \
  -H "Authorization: Bearer $TOKEN" | jq '.data[0] | {name, completedSteps, currentStepId, status}'
# 期望: li_father 有 completedSteps: ["HTN_S01","HTN_S02"], status: "IN_PROGRESS"

# 3. 病种筛选（用 pathway_code 映射）
curl -s "http://localhost:8080/api/v1/admin/milestones/tracker?diseaseCode=HTN" \
  -H "Authorization: Bearer $TOKEN" | jq '.data | length'

# 4. 前端编译
cd frontend && npx vite build --mode shanghai 2>&1 | tail -5
```

#### 文件清单（S8A）

| # | 文件 | 改动 |
|---|---|---|
| 1 | `backend/.../pathway/PathwayController.java` | +`GET /admin/milestones/tracker` |
| 2 | `backend/.../pathway/PathwayService.java` | +`getMilestoneTrackerSummary()` 实例驱动聚合 |
| 3 | `backend/.../domain/ProfileTaskRepository.java` | +`findByPersonaKeyAndSourceType()` |
| 4 | `backend/src/main/resources/data.sql` | +li_mother 2条 pathway profile_tasks + DM milestone_steps 模板 |
| 5 | `frontend/admin/api.ts` | +`MilestoneTrackerRecord` + `getMilestoneTracker()` |
| 6 | `frontend/admin/pages/MilestoneTrackerPage.tsx` | HYBRID: useEffect + displayPatients + convertApiToMock + fallback |
| 7 | `Backlog/test-docs/HANDOFF.md` | 更新 |

#### ⚠️ 已知限制（过渡方案）

> **S8A 做完后，系统处于"半实例"状态：**
>
> | 能力 | 状态 | 说明 |
> |---|---|---|
> | 列表展示真实入组人 | ✅ | pathway_enrollment 驱动 |
> | 展示真实完成步骤 | ✅ | profile_tasks 驱动 |
> | 展示真实当前步骤 | ✅ | 模板排除已完成 = 当前 |
> | 证据验收追踪 | ❌ | 无 evidence 表 |
> | 支付/质控闭环 | ❌ | 需完整实例层 |
> | 覆盖 14 病种 | ❌ | 种子仅 HTN+DM+STROKE |
>
> **后续升级路径（非 S8 范围）：**
> 1. 补全所有病种 milestone_steps 模板（当前只有 HTN）
> 2. TaskEngine 生成 profile_tasks 时标记 `source_type='pathway'` + 正确 action_type
> 3. 新增 evidence_verifications 表（per-step 证据验收）
> 4. MilestoneTrackerPage 证据列从 fallback 升级为真实 API

---

### S8B: CityConfigPage HYBRID（本批执行）

> **定位：demo-only API 化**
> 后端返回硬编码 JSON，不是配置系统真实化。
> **真实配置源仍以 frontend/shared/city-configs 为准。**

**策略**: 不建新表。后端用 `GET /admin/city-configs` 返回当前已知城市列表（硬编码），前端用 API 数据渲染，fallback 到现有 CITIES 常量。

#### Phase 1: 后端端点

**文件**: 新建 `backend/.../admin/AdminCityConfigController.java`

```java
@RestController
@RequestMapping("/api/v1/admin/city-configs")
public class AdminCityConfigController {

    @GetMapping
    public ApiResponse<List<Map<String, Object>>> getCityConfigs() {
        // demo-only: 返回硬编码 3 城市配置
        // 真实配置源: frontend/shared/city-configs/*.ts
        return ApiResponse.ok(AdminCityConfigService.getAll());
    }
}
```

**Service**: `AdminCityConfigService.getAll()` — 静态方法返回 3 城市 Map 列表

DTO 结构与前端 CITIES 常量完全一致:
```json
{
  "code": "SH",
  "name": "上海市（杨浦区）",
  "province": "上海",
  "enabled": true,
  "insurance": [
    { "name": "职工医保（在职）", "poolingRatio": 85, "accountRatio": 12, "deductible": 1500, "maxCap": 560000 }
  ],
  "ltc": { "levels": ["L1","L2","L3","L4","L5","L6"], "dailyBenefit": 65, "agencyFee": 2600 },
  "chronicDiseases": ["2型糖尿病", "高血压", ...],
  "productCatalog": ["华夏百万医疗险", ...]
}
```

**⚠️ 在代码注释和 HANDOFF 中必须标注：**
```
// DEMO ONLY: 后端硬编码配置，仅用于管理端页面 API 化
// 真实配置源: frontend/shared/city-configs/*.ts（Vite --mode 选择）
// 生产环境应走 config store (nacos/apollo/etcd)
```

#### Phase 2: 前端 HYBRID

**文件**: `frontend/admin/pages/CityConfigPage.tsx`

1. `import { adminRequest } from '../api'`
2. 新增 `apiCities` state + useEffect 调 `/admin/city-configs`
3. `displayCities = apiCities ?? CITIES`
4. catch 内 `console.warn('[HYBRID fallback] CityConfig using hardcoded cities')`
5. 同步日志（MOCK_SYNC_LOGS）保留 mock — 无后端同步机制

#### Phase 3: 验证

```bash
curl -s http://localhost:8080/api/v1/admin/city-configs \
  -H "Authorization: Bearer $TOKEN" | jq '.code, (.data | length)'
# 期望: 200, 3
```

#### 文件清单（S8B）

| # | 文件 | 改动 |
|---|---|---|
| 1 | 新建 `backend/.../admin/AdminCityConfigController.java` | GET /admin/city-configs |
| 2 | 新建 `backend/.../admin/AdminCityConfigService.java` | 硬编码 3 城市 + demo-only 注释 |
| 3 | `frontend/admin/api.ts` | +`getAdminCityConfigs()` |
| 4 | `frontend/admin/pages/CityConfigPage.tsx` | HYBRID: useEffect + displayCities + fallback |
| 5 | `Backlog/test-docs/HANDOFF.md` | 更新 + demo-only 标注 |

---

### WcBenefitsPage — 暂缓（不执行）

**原因**:
1. 后端零基础 — 无表、无实体、无端点（WC 整个模块不存在）
2. `wc-api.ts` 855 行包含 ~15 个独立数据类型，建表工作量 = 新建一个子系统
3. ROI 极低 — WC 是补充演示模块，不是核心路径
4. 即使建表也无真实数据可填充

**建议**: WcBenefitsPage 保持 MOCK_ONLY，在 mock_registry 中标记为「暂缓 — 需 WC 子系统后端基础设施」。

---

## 执行顺序

```
S8A（MilestoneTracker HYBRID — 实例驱动）
  ↓ 审核通过
S8B（CityConfig HYBRID — demo-only API 化）
  ↓ 审核通过
mock_registry v10 更新
```

S8A 先做因为**数据模型正确性最关键**，需要验证实例驱动聚合跑通。
S8B 简单，可以在 S8A 验证通过后快速执行。

## 预期结果

| 指标 | 当前（v9） | S8A+S8B 后 |
|---|---|---|
| 纯 MOCK 页面 | 3 | **1**（仅 WcBenefitsPage） |
| 管理端 MOCK | 3 | **1** |
| API 打通率 | 98% | **~99%** |

---

## 风险提示

1. **S8A 种子薄**: 补完后仍只有 3 个患者跨 3 个病种（vs mock 31人14病种）。API 返回数据量远小于 mock。前端 fallback 切换时视觉跳变明显 — 这是预期行为。
2. **S8A pathwayCode→diseaseCode 映射**: `PW_STROKE` 的 li_father 实际 milestone_steps 只有 HTN 模板。需要确认 STROKE 是否复用 HTN 模板或需要独立模板。如果不匹配，该 enrollment 会返回空步骤。
3. **S8A profile_tasks.source_type**: 现有种子用 `'pathway'`（小写），Service 查询时大小写必须一致。
4. **S8B 配置一致性**: 后端硬编码值必须与 `frontend/shared/city-configs/shanghai.ts` 完全一致，否则管理端显示值与运行时不同。
5. **H2 环境**: 不走 Flyway，走 ddl-auto + data.sql。新端点查 data.sql 种子。
