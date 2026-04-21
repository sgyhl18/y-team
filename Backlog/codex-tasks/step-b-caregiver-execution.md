# Step B: 照护师执行层 + P08/P08c/P09/P10 接真实数据

## Context

Step A（9e27a30e + 043244ba）完成了**计划层**：ltc_service_items 目录 + ltc_sop_templates + CaregiverService 返回 actions 元数据 + P06/P07/P08b 接入。

Step B 的核心是**执行层**：新建 `visit_action_execution` 表记录"实际做了什么"，让 P09/P10 签退页展示**执行事实**而非从计划推导。同时接入 P08 临床护理和 P08c 康复训练。

这是 EPIC-B 四端数据流闭环（B-001 管道验证）的照护师端组件。

---

## 架构约束（继承 Step A 反馈）

1. `care_plan_actions` = 计划层 | `visit_action_execution` = 执行层，两层分离
2. `getVisitDetail()` **不再膨胀**——只返回 visit 基础信息 + actions 元数据
3. P09/P10 必须从执行表读数据，不从 plan actions 倒推
4. rolesJson 用 `safeParseRoles()`，不裸调 JSON.parse
5. visitDetail 提升到 App.tsx 统一管理，子页面不重复请求

---

## Phase 1: 后端（不影响现有前端）

### B-1a. 新建 visit_action_execution 表

**新建**：`backend/src/main/resources/db/migration/V55__visit_action_execution.sql`

> 现有最高 migration 是 V54。H2 模式下 ddl-auto 自动创建，Flyway 仅用于 MySQL 生产。

```sql
CREATE TABLE visit_action_execution (
  id                  BIGINT AUTO_INCREMENT PRIMARY KEY,
  visit_id            BIGINT       NOT NULL,       -- FK → home_visit_records.id
  action_id           BIGINT       NOT NULL,       -- FK → care_plan_actions.id
  service_code        VARCHAR(20),                  -- 冗余自 care_plan_actions（P09/P10 直接用）
  action_name         VARCHAR(100) NOT NULL,        -- 冗余（避免跨表 join）
  status              VARCHAR(20)  NOT NULL DEFAULT 'not_started',  -- not_started|started|completed|skipped
  started_at          DATETIME,
  completed_at        DATETIME,
  actual_duration_sec INT,
  structured_data     TEXT,         -- JSON: 类型特定（BP={sbp,dbp}, 血糖={glucValue}, 康复={vas,rom,mmt}）
  evidence_json       TEXT,         -- JSON array: [{type,url,label}]
  caregiver_note      VARCHAR(500),
  created_at          DATETIME DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_vae_visit (visit_id),
  INDEX idx_vae_action (action_id)
);
```

**设计要点**：
- `service_code` 和 `action_name` **冗余存储**：P09/P10 直接读执行表，不用回查 care_plan_actions
- `structured_data` 是灵活 JSON，每种 structuredType 存不同 payload
- `status` 四态：`not_started` → `started` → `completed`（正常流）或 `skipped`（跳过）

### B-1b. 新建 VisitActionExecution 实体

**新建**：`backend/src/main/java/com/hgi/healtharchive/domain/homevisit/VisitActionExecution.java`

按现有 CarePlanAction.java 惯例：`@Data @Entity @Table`, `@Id @GeneratedValue(IDENTITY)`, 字段对应上面 DDL。

### B-1c. 新建 VisitActionExecutionRepository

**新建**：`backend/src/main/java/com/hgi/healtharchive/domain/homevisit/VisitActionExecutionRepository.java`

```java
List<VisitActionExecution> findByVisitIdOrderByIdAsc(Long visitId);
Optional<VisitActionExecution> findByVisitIdAndActionId(Long visitId, Long actionId);
```

### B-1d. CaregiverService 新增 4 个方法

**改**：`backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverService.java`

新增注入：`private final VisitActionExecutionRepository executionRepo;`

| 方法 | 说明 |
|------|------|
| `startActionExecution(visitId, actionId)` | 创建执行行 status=started，冗余 serviceCode/actionName |
| `completeActionExecution(executionId, structuredData, evidenceJson, note, durationSec)` | 更新 status=completed + 各字段 |
| `getVisitExecutions(visitId)` | 返回该 visit 所有执行记录，用 serviceItemRepo 补充 category/plannedDuration |
| `skipActionExecution(visitId, actionId, reason)` | 创建 status=skipped 行 |

**注意**：getVisitExecutions 是**独立端点**，不在 getVisitDetail 里塞（约束 #2）。

### B-1e. CaregiverController 新增 4 个端点

**改**：`backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverController.java`

| Method | Path | Body | 说明 |
|--------|------|------|------|
| POST | `/visits/{visitId}/executions` | `{actionId}` | 开始执行 |
| PATCH | `/executions/{executionId}/complete` | `{structuredData, evidenceJson, note, durationSec}` | 完成执行 |
| GET | `/visits/{visitId}/executions` | -- | 获取执行列表 |
| POST | `/visits/{visitId}/executions/skip` | `{actionId, reason}` | 跳过 |

### B-1f. data.sql 追加执行种子

**改**：`backend/src/main/resources/data.sql`

为昨天已完成的 li_father visit（status='completed'）追加 3 条执行记录（翻身拍背/血压监测/口腔清洁都 completed），P09/P10 立刻有数据展示。

**验证**：`curl GET /api/v1/caregiver/visits/{yesterdayVisitId}/executions` → 返回 3 条 completed 执行记录

---

## Phase 2: 前端 API + visitDetail 状态提升

### B-2a. api.ts 新增 ActionExecution 接口 + 4 个 API 函数

**改**：`frontend/caregiver/api.ts`

```typescript
export interface ActionExecution {
  id: number;
  visitId: number;
  actionId: number;
  serviceCode: string | null;
  actionName: string;
  status: 'not_started' | 'started' | 'completed' | 'skipped';
  startedAt: string | null;
  completedAt: string | null;
  actualDurationSec: number | null;
  structuredData: string | null;   // JSON string
  evidenceJson: string | null;     // JSON string
  caregiverNote: string | null;
  category?: string;
  plannedDuration?: number;
}

export const startExecution = (visitId: number, actionId: number) =>
  caregiverRequest<ActionExecution>(`/caregiver/visits/${visitId}/executions`, {
    method: 'POST', body: JSON.stringify({ actionId })
  });

export const completeExecution = (executionId: number, body: {
  structuredData?: string; evidenceJson?: string; note?: string; durationSec?: number;
}) => caregiverRequest<ActionExecution>(`/caregiver/executions/${executionId}/complete`, {
    method: 'PATCH', body: JSON.stringify(body)
  });

export const getVisitExecutions = (visitId: number) =>
  caregiverRequest<ActionExecution[]>(`/caregiver/visits/${visitId}/executions`);

export const skipExecution = (visitId: number, actionId: number, reason: string) =>
  caregiverRequest<ActionExecution>(`/caregiver/visits/${visitId}/executions/skip`, {
    method: 'POST', body: JSON.stringify({ actionId, reason })
  });
```

新增辅助：`parseStructuredData(json: string | null): Record<string, unknown> | null`

### B-2b. App.tsx 状态提升

**改**：`frontend/caregiver/App.tsx`

App.tsx 使用 `renderPage()` switch（line 84-131）。添加：

```typescript
const [visitDetail, setVisitDetail] = useState<VisitRecord | null>(null);
const [visitExecutions, setVisitExecutions] = useState<ActionExecution[]>([]);

const loadVisitData = useCallback(async (orderId: string) => {
  try {
    const [detail, execs] = await Promise.all([
      getVisitDetail(Number(orderId)),
      getVisitExecutions(Number(orderId)),
    ]);
    setVisitDetail(detail);
    setVisitExecutions(execs);
  } catch { /* fallback mode */ }
}, []);

const refreshExecutions = useCallback(async () => {
  if (!selectedOrderId) return;
  try {
    setVisitExecutions(await getVisitExecutions(Number(selectedOrderId)));
  } catch {}
}, [selectedOrderId]);
```

导航到 SERVICE_CONTROL 时调 `loadVisitData(orderId)`。

所有服务项子页面（P06/P07/P08/P08b/P08c/P09/P10）接收 `visitDetail` + `visitExecutions` + `refreshExecutions` 作为 props。

---

## Phase 3: 逐页接入

### B-3a. P06_ServiceControl — 用提升后的 state + startExecution

**改**：`frontend/caregiver/pages/P06_ServiceControl.tsx`

- **删除**内部 `useEffect` 调 `getVisitDetail()`（line ~238-243）
- 从 `visitDetail` prop 派生 order/items
- 从 `visitExecutions` 派生各 item 的执行状态
- 点击"开始"调 `startExecution(visitId, actionId)` + `refreshExecutions()`
- 保留 MOCK_ORDER fallback

### B-3b. P07_ServiceItemLife — 同步改用提升 state

**改**：`frontend/caregiver/pages/P07_ServiceItemLife.tsx`

- **删除**内部 `useEffect` 调 `getVisitDetail()`（line ~123-163）
- 从 props 派生当前 item
- 完成时调 `completeExecution(execution.id, {structuredData, durationSec})` + `refreshExecutions()`

### B-3c. P08_ServiceItemClinical — 接入真实数据

**改**：`frontend/caregiver/pages/P08_ServiceItemClinical.tsx`

- 添加 props：visitDetail, visitExecutions, refreshExecutions, orderId, itemId
- 从 `visitDetail?.actions` 中找当前 action
- `needOrder`/`needConsent` 驱动医嘱/同意书区域显示（医嘱详情本轮用 placeholder）
- 提交观察记录时调 `completeExecution(execution.id, {structuredData: JSON.stringify({...}), note, durationSec})`
- 保留 MOCK_ITEM fallback

### B-3d. P08b_ServiceItemBP — 同步改用提升 state

**改**：`frontend/caregiver/pages/P08b_ServiceItemBP.tsx`

- **删除**内部 `useEffect` 调 `getVisitDetail()`
- 从 props 派生，与 Step A 逻辑一致
- `patientAge` 仍为临时 fallback（标记 TODO）

### B-3e. P08c_ServiceItemRehab — 接入真实数据

**改**：`frontend/caregiver/pages/P08c_ServiceItemRehab.tsx`

- 添加 props：visitDetail, visitExecutions, refreshExecutions, orderId, itemId
- ROM_JOINTS / MMT_MUSCLES / FUNC_TESTS **保留为前端常量**（专业评估框架，不从后端取）
- SOP 步骤从 `parseSopSteps(action.sopStepsJson)` 取，fallback 到现有常量
- 提交训练记录时调 `completeExecution()`，structuredData 含 `{vas, romValues, mmtGrades, funcResults}`

### B-3f. P09_CheckOut — 显示执行事实（核心页）

**改**：`frontend/caregiver/pages/P09_CheckOut.tsx`

- **删除** `COMPLETED_ITEMS` 常量
- **从 `visitExecutions` 派生完成列表**：
  ```typescript
  visitExecutions
    .filter(e => e.status === 'completed')
    .map(e => ({
      name: e.actionName,
      duration: formatDuration(e.actualDurationSec),
      startTime: formatTime(e.startedAt),
      endTime: formatTime(e.completedAt),
      evidence: JSON.parse(e.evidenceJson || '[]').length,
    }))
  ```
- 汇总卡片：总项数、总时长、总证据数都从执行记录算
- 签退确认仍调现有 `completeVisit()`，executionJson 填执行摘要快照
- MOCK fallback 当 visitExecutions 为空时

### B-3g. P10_OrderComplete — 显示执行事实

**改**：`frontend/caregiver/pages/P10_OrderComplete.tsx`

- **删除** `COMPLETED_ITEMS` 常量
- 同 P09 从 `visitExecutions` 派生
- `CAREGIVER_SERVICE_PREFILL` AI 评语保留（辅助文案，非执行事实）
- 收入估算保留 mock（计费不在 scope）

---

## 涉及文件（16 个）

| # | 文件 | 操作 |
|---|------|------|
| 1 | `backend/.../db/migration/V55__visit_action_execution.sql` | **新建** |
| 2 | `backend/.../homevisit/VisitActionExecution.java` | **新建** |
| 3 | `backend/.../homevisit/VisitActionExecutionRepository.java` | **新建** |
| 4 | `backend/.../homevisit/CaregiverService.java` | 改：+executionRepo, +4方法 |
| 5 | `backend/.../homevisit/CaregiverController.java` | 改：+4端点 |
| 6 | `backend/src/main/resources/data.sql` | 改：+执行种子 |
| 7 | `frontend/caregiver/api.ts` | 改：+ActionExecution, +4函数, +parseStructuredData |
| 8 | `frontend/caregiver/App.tsx` | 改：状态提升 visitDetail+visitExecutions+props |
| 9 | `frontend/caregiver/pages/P06_ServiceControl.tsx` | 改：用提升 state + startExecution |
| 10 | `frontend/caregiver/pages/P07_ServiceItemLife.tsx` | 改：用提升 state + completeExecution |
| 11 | `frontend/caregiver/pages/P08_ServiceItemClinical.tsx` | 改：接真实数据 |
| 12 | `frontend/caregiver/pages/P08b_ServiceItemBP.tsx` | 改：用提升 state |
| 13 | `frontend/caregiver/pages/P08c_ServiceItemRehab.tsx` | 改：接真实数据 |
| 14 | `frontend/caregiver/pages/P09_CheckOut.tsx` | 改：执行事实替代 MOCK |
| 15 | `frontend/caregiver/pages/P10_OrderComplete.tsx` | 改：执行事实替代 MOCK |
| 16 | `Backlog/mock_registry.md` | 改：更新打通率（可选） |

---

## 实施顺序（依赖感知）

```
Phase 1（后端，无前端影响）:
  B-1a DDL → B-1b Entity → B-1c Repo → B-1d Service → B-1e Controller → B-1f Seed
  验证: curl GET /executions

Phase 2（前端基础设施）:
  B-2a api.ts → B-2b App.tsx 状态提升
  验证: console.log 确认数据加载

Phase 3（逐页，可并行）:
  B-3a P06 + B-3b P07 + B-3d P08b（状态提升适配）
  B-3c P08 + B-3e P08c（新页面接入）
  B-3f P09 + B-3g P10（执行事实显示）

Phase 4: E2E 验证
```

---

## 验证清单

| # | 测试项 | 通过标准 |
|---|--------|----------|
| 1 | `GET /caregiver/visits/{id}` | 元数据不变，无回归 |
| 2 | `POST /visits/{id}/executions` + `GET /visits/{id}/executions` | 创建 started 行，可查到 |
| 3 | `PATCH /executions/{id}/complete` | status→completed, structuredData 持久化 |
| 4 | P06 点击开始 | 调 startExecution，状态刷新 |
| 5 | P07 完成返回 | structuredData 写入，P06 状态更新 |
| 6 | P08 临床观察提交 | structuredData 含 clinical payload |
| 7 | P08c 康复训练提交 | structuredData 含 ROM/MMT/VAS |
| 8 | P09 签退页 | 展示执行事实（非 MOCK），项数/时长/证据正确 |
| 9 | P10 完成页 | 展示执行事实（非 MOCK） |
| 10 | 后端停掉 | 所有页面降级到 MOCK 正常展示 |
| 11 | `mvn compile` + `npx vite build` | 通过 |

---

## 红线约束

1. `getVisitDetail()` **不加任何字段**——执行数据走独立端点 `/executions`
2. P09/P10 **只读 visitExecutions**，不从 `visitDetail.actions` 推导
3. ROM_JOINTS / MMT_MUSCLES / FUNC_TESTS 保留为前端常量，不迁后端
4. 所有 rolesJson 显示必须走 `safeParseRoles()`

---

## 预期效果

| 页面 | 改前 | 改后 |
|------|------|------|
| P06 ServiceControl | HYBRID（各自取数） | HYBRID（统一 state） |
| P07 ServiceItemLife | HYBRID（各自取数） | HYBRID（统一 state + 写执行） |
| P08 ServiceItemClinical | MOCK_ONLY | HYBRID |
| P08b ServiceItemBP | HYBRID（各自取数） | HYBRID（统一 state） |
| P08c ServiceItemRehab | MOCK_ONLY | HYBRID |
| P09 CheckOut | MOCK_ONLY | HYBRID（执行事实） |
| P10 OrderComplete | MOCK_ONLY | HYBRID（执行事实） |

**打通率预计**：62% → 66%（+4 页 MOCK_ONLY → HYBRID，P06/P07/P08b 从分散取数改为统一 state 不计新增）
