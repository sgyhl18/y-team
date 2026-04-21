# Codex 执行计划：批次 A/B/C — 打通数据库，保留 MOCK 兜底

> **原则**：不删任何 MOCK 数据，不改 UI 结构。只确保后端有种子数据 → API 返回真实数据 → 前端 fallback 自动被真实数据替代。
> **仓库**：`/Users/qq.huang/COPY-practice`

---

## 批次 A：照护师端 P01-P06 种子数据补全

### 问题分析

照护师前端（P01/P03/P06）已经调了 API（`getTodayVisits`/`getVisitDetail`），但 fallback 到 MOCK_ORDERS 因为：
1. `home_visit_records` 只有 2 行（都是 `li_father`），且 visit_date 用的是 `CURDATE()`，只有今天的会出现
2. `care_plans` 只有 1 行（`li_father`）
3. `care_plan_actions` 只有 5 行
4. 前端 mock 有 4 个客户（王奶奶/张大爷/李阿姨/刘工伤），后端只有 li_father

### 任务 A1：data.sql 补充照护师种子数据

**文件**：`backend/src/main/resources/data.sql`

在文件末尾（hgi_scores INSERT 块之后）追加：

```sql
-- ═══ 照护师端种子数据 ═══

-- care_plans: 给 li_mother 也加一个照护计划
INSERT INTO care_plans (persona_key, caregiver_key, care_level, plan_status, start_date, plan_type)
VALUES ('li_mother', 'cg_main', 'L3', 'ACTIVE', '2026-03-01', 'LTCI');

-- care_plan_actions: li_mother 的照护项目（3项）
INSERT INTO care_plan_actions (care_plan_id, action_name, action_category, frequency, duration_minutes, requires_evidence)
VALUES
  ((SELECT MAX(id) FROM care_plans WHERE persona_key = 'li_mother'), '血糖监测', '健康监测', '每日1次', 15, true),
  ((SELECT MAX(id) FROM care_plans WHERE persona_key = 'li_mother'), '口腔清洁', '生活照料', '每日2次', 10, false),
  ((SELECT MAX(id) FROM care_plans WHERE persona_key = 'li_mother'), '服药提醒', '健康监测', '每日3次', 5, false);

-- home_visit_records: 多天工单（覆盖今天+过去7天）
-- li_father 今天的工单
INSERT INTO home_visit_records (persona_key, caregiver_key, visit_date, scheduled_time, status, visit_type, care_plan_id)
VALUES
  ('li_father', 'cg_main', CURRENT_DATE, '08:30', 'SCHEDULED', 'REGULAR',
    (SELECT id FROM care_plans WHERE persona_key = 'li_father' LIMIT 1)),
  ('li_father', 'cg_main', CURRENT_DATE, '14:00', 'SCHEDULED', 'REGULAR',
    (SELECT id FROM care_plans WHERE persona_key = 'li_father' LIMIT 1));

-- li_mother 今天的工单
INSERT INTO home_visit_records (persona_key, caregiver_key, visit_date, scheduled_time, status, visit_type, care_plan_id)
VALUES
  ('li_mother', 'cg_main', CURRENT_DATE, '10:00', 'SCHEDULED', 'REGULAR',
    (SELECT MAX(id) FROM care_plans WHERE persona_key = 'li_mother'));

-- li_father 过去几天（让周视图有数据）
INSERT INTO home_visit_records (persona_key, caregiver_key, visit_date, scheduled_time, status, visit_type, check_in_time, check_out_time, care_plan_id)
VALUES
  ('li_father', 'cg_main', CURRENT_DATE - 1, '08:30', 'COMPLETED', 'REGULAR',
    CURRENT_TIMESTAMP - 1, CURRENT_TIMESTAMP - 1,
    (SELECT id FROM care_plans WHERE persona_key = 'li_father' LIMIT 1)),
  ('li_father', 'cg_main', CURRENT_DATE - 2, '08:30', 'COMPLETED', 'REGULAR',
    CURRENT_TIMESTAMP - 2, CURRENT_TIMESTAMP - 2,
    (SELECT id FROM care_plans WHERE persona_key = 'li_father' LIMIT 1)),
  ('li_mother', 'cg_main', CURRENT_DATE - 1, '10:00', 'COMPLETED', 'REGULAR',
    CURRENT_TIMESTAMP - 1, CURRENT_TIMESTAMP - 1,
    (SELECT MAX(id) FROM care_plans WHERE persona_key = 'li_mother'));
```

**注意**：
- 检查 `care_plans` 表的列名是否准确（可能是 `level` 而非 `care_level`，`type` 而非 `plan_type`）。先读 V8__followup_and_homevisit.sql 确认 DDL。
- 检查 `home_visit_records` 表的列名是否准确。先读 V8 确认。
- H2 语法：`CURRENT_DATE - 1` 和 `CURRENT_TIMESTAMP - 1` 可能需要写成 `DATEADD('DAY', -1, CURRENT_DATE)` 和 `DATEADD('DAY', -1, CURRENT_TIMESTAMP)`。
- 子查询 `SELECT MAX(id) FROM care_plans WHERE persona_key = 'li_mother'` 需要确保 data.sql 中 care_plans 的 li_mother 行先插入。

**验证**：
1. `cd backend && mvn compile` 编译通过
2. 启动后端后 `curl localhost:8080/api/v1/caregiver/visits -H "Authorization: Bearer $TOKEN"` 返回 ≥2 条今天工单
3. `curl localhost:8080/api/v1/caregiver/visits/week -H "Authorization: Bearer $TOKEN"` 返回 ≥5 条本周工单
4. `curl localhost:8080/api/v1/caregiver/clients -H "Authorization: Bearer $TOKEN"` 返回 ≥2 个客户

### 任务 A2（可选）：确认 P01 visitToOrder mapper 字段映射

**文件**：`frontend/caregiver/pages/P01_TodayTab.tsx`

读 `visitToOrder` 函数（约 line 239-273），确认它能正确映射后端返回的字段。如果有字段缺失导致页面空白，补上默认值。

**重点检查**：
- `clientName`：后端 `getVisitDetail` 是否返回 `patientName`？mapper 是否读这个字段？
- `items` 数组：后端返回的 care_plan_actions 结构是否与前端 `OrderItem` 类型匹配？
- `riskLevel`：后端可能不返回这个字段，确认 mapper 有默认值

**不改逻辑**，只确认映射正确。如果映射有问题，补 fallback 默认值（如 `riskLevel: v.riskLevel ?? '蓝'`）。

---

## 批次 B：参保人端 RecordsTab 种子数据补全

### 问题分析

RecordsTab 已经调了 3 个 API（`getMedicalRecords`/`getLtcRecords`/`getExamReports`），fallback 逻辑是 `apiData ?? mockData`。

当前种子数据状态：
- `medical_visit_records`：li_father 2行、li_mother 2行 ✓（API 会返回数据）
- `physical_exam_reports`：li_father 0行、li_mother 0行 ✗（API 返回空 → fallback 到 mock）
- LTC records：需确认是否有 `ltc_service_records` 种子

### 任务 B1：data.sql 补充体检报告 + LTC 记录种子

**文件**：`backend/src/main/resources/data.sql`

追加：

```sql
-- ═══ RecordsTab 种子：体检报告 ═══
INSERT INTO physical_exam_reports (persona_key, report_date, hospital_name, summary, abnormal_count, report_type)
VALUES
  ('li_father', '2026-01-15', '杨浦区中心医院', '老年综合体检：血压偏高(152/96)，空腹血糖正常，LDL 3.8mmol/L偏高，肝肾功能正常', 2, '年度体检'),
  ('li_father', '2025-07-20', '杨浦区中心医院', '半年度随访体检：血压控制尚可(138/88)，颈动脉超声未见新增斑块', 1, '随访体检'),
  ('li_mother', '2026-02-10', '社区卫生服务中心', '慢病综合体检：HbA1c 9.2%(未达标)，血压152/94偏高，眼底检查未见视网膜病变', 2, '年度体检'),
  ('li_mother', '2025-08-15', '社区卫生服务中心', '半年度随访：HbA1c 8.5%(改善中)，足部检查正常', 1, '随访体检');
```

**注意**：
- 先读 `PhysicalExamReport` 实体类确认列名（可能是 `exam_date` 而非 `report_date`，`source` 而非 `hospital_name`）
- 或者读现有的 data.sql 中 bf01_* 的 physical_exam_reports INSERT 语句（约 line 143-161）确认列名
- 确保列名与实际 DDL 一致

**LTC 记录**：先检查 `RecordService.getLtcRecords()` 查询的是哪张表。如果是 `ltc_service_records`，检查是否有种子数据。如果没有，补充：

```sql
-- ═══ RecordsTab 种子：LTC 服务记录 ═══
-- （仅当 ltc_service_records 表为空时添加）
INSERT INTO ltc_service_records (persona_key, service_date, service_name, caregiver_name, fund_amount, self_pay_amount, is_in_benefit)
VALUES
  ('li_father', '2026-03-28', '生活照料-沐浴', '陈慧敏', 80, 20, true),
  ('li_father', '2026-03-25', '医疗护理-血压监测', '陈慧敏', 60, 0, true),
  ('li_father', '2026-03-20', '生活照料-翻身', '陈慧敏', 50, 10, true);
```

**注意**：先确认表名和列名。LTC 记录表可能在 V22__ltc_center_tables.sql 中定义。

### 任务 B2：确认 RecordService 返回结构匹配前端类型

**文件**：`backend/src/main/java/com/hgi/healtharchive/domain/record/RecordService.java`

读 `getMedicalRecords`、`getLtcRecords`、`getExamReports` 的返回 Map 结构，对照前端 `api.ts` 中的 `MedicalRecordData`、`LtcRecordData`、`ExamReportData` 类型定义。

**如果后端返回的字段名与前端类型不匹配**（如后端返回 `visit_date` 但前端期望 `date`），需要在 Service 的 map 构建中调整 key 名，或在前端 API 函数中加映射。

**不改 RecordsTab.tsx 的 UI 或 fallback 逻辑**。

**验证**：
1. `cd backend && mvn compile` 编译通过
2. 启动后 `curl localhost:8080/api/v1/records/li_father/medical -H "Authorization: Bearer $TOKEN"` 返回 2 条就诊记录
3. `curl localhost:8080/api/v1/records/li_father/exams -H "Authorization: Bearer $TOKEN"` 返回 2 条体检报告（新增种子）
4. 前端 RecordsTab 显示 li_father 时"就医记录"和"体检报告"用真实数据

---

## 批次 C：参保人端 DiseasePathwayPage 里程碑进度对接

### 问题分析

DiseasePathwayPage 的架构与其他页面不同：
- **MOCK_PATHWAY / MOCK_PATHWAY_LI_MOTHER 是永久结构基座**（路径名、里程碑、步骤、奖励全部来自 mock）
- API 只提供 **步骤完成状态** overlay（`progressMap[stepId] = { completed, completedAt }`）
- 后端 `getMilestoneProgress` 的工作方式：查 `ProfileTask` 表，匹配 `step.taskCode == task.actionType && task.completed`

因此打通思路不是"替换 mock"而是"让 API overlay 真实生效"。

### 任务 C1：确认 MOCK step.id 与后端 MilestoneStep.id 的映射关系

**文件**：`frontend/components/subpages/DiseasePathwayPage.tsx`

读 `MOCK_PATHWAY.milestones[*].steps[*].id` 的值列表。例如可能是 `"s1_1"`, `"s1_2"`, `"s2_1"` 等。

**文件**：后端 `AdminDiseaseService.getMilestoneProgress`

读该方法的实现（约 line 242-274），确认它返回的 `stepId` 字段来源。是从 `MilestoneStep` 表的 `id` 列？还是 `step_code` 列？

**关键问题**：前端 mock 的 step ID（如 `"s1_1"`）是否与后端 milestone_step 表的 step_code 匹配？如果不匹配，`progressMap["s1_1"]` 永远查不到后端数据，overlay 就失效。

**如果不匹配**：需要在后端 `getMilestoneProgress` 的返回中把 `stepId` 改为与前端一致的值，或者在前端 mock 中把 step.id 改为后端实际使用的 step_code。

### 任务 C2：补充 profile_tasks 种子数据（让部分步骤显示已完成）

**文件**：`backend/src/main/resources/data.sql`

当前 `profile_tasks` 有 5 行种子（line 5483），但可能没有与 pathway step 匹配的 `actionType`。

确认映射后，补充 1-2 条已完成的 profile_tasks，让 li_father 的路径页显示部分步骤已完成：

```sql
-- ═══ DiseasePathwayPage 种子：让 li_father 路径有完成进度 ═══
INSERT INTO profile_tasks
  (persona_key, title, description, action_type, completed, completed_at, source_type, display_status, display_priority)
VALUES
  ('li_father', '首次血压评估', '完成首次血压基线评估', '<STEP_CODE_HERE>', true, '2026-03-15 10:00:00', 'pathway', 'VISIBLE', 5),
  ('li_father', '用药依从确认', '确认降压药按时服用', '<STEP_CODE_HERE>', true, '2026-03-20 14:30:00', 'pathway', 'VISIBLE', 5);
```

其中 `<STEP_CODE_HERE>` 需要替换为实际的 step code（取决于任务 C1 的映射结果）。

### 任务 C3（可选）：li_mother 也补 1-2 条完成步骤

与 C2 相同，给 li_mother 的糖尿病路径补 1-2 条已完成步骤。

**验证**：
1. `cd backend && mvn compile` 编译通过
2. 启动后 `curl localhost:8080/api/v1/health/li_father/milestone-progress -H "Authorization: Bearer $TOKEN"` 返回 ≥2 条 `{ stepId, completed: true, completedAt: ... }`
3. 前端 DiseasePathwayPage 打开 li_father 时，前 1-2 个步骤显示绿色✓已完成状态
4. 其余步骤仍显示 mock 定义的 IN_PROGRESS / PENDING 状态

---

## 涉及的全部文件

### 批次 A（照护师种子）
| 文件 | 操作 |
|------|------|
| `backend/src/main/resources/data.sql` | 追加 care_plans + care_plan_actions + home_visit_records |
| `frontend/caregiver/pages/P01_TodayTab.tsx` | 确认 visitToOrder mapper（可能不需要改） |

### 批次 B（参保人记录种子）
| 文件 | 操作 |
|------|------|
| `backend/src/main/resources/data.sql` | 追加 physical_exam_reports + ltc_service_records |
| `backend/.../record/RecordService.java` | 确认返回结构匹配前端类型（可能不需要改） |

### 批次 C（路径里程碑种子）
| 文件 | 操作 |
|------|------|
| `backend/src/main/resources/data.sql` | 追加匹配 step code 的 profile_tasks |
| `frontend/.../DiseasePathwayPage.tsx` | 确认 step.id 映射（可能不需要改） |
| `backend/.../disease/AdminDiseaseService.java` | 确认 getMilestoneProgress 返回的 stepId 格式 |

---

## 执行顺序

```
A1 (照护师种子)  ← 无依赖，先做
B1 (体检+LTC种子) ← 无依赖，可与 A 并行
B2 (确认字段映射)  ← 依赖 B1
C1 (确认step映射)  ← 无依赖，可与 A/B 并行
C2 (路径种子)      ← 依赖 C1
```

建议顺序：**A1 → B1 → C1 → B2 → C2 → A2**

每个种子任务完成后都运行 `cd backend && mvn compile` 确认 SQL 语法正确。

---

## 验收标准

| # | 验证 |
|---|------|
| 1 | `cd backend && mvn compile` 编译通过 |
| 2 | `npx vite build --mode shanghai` 编译通过（不应有前端改动，但确认一下） |
| 3 | 照护师 P01 今日工单显示 ≥2 条真实工单（li_father + li_mother） |
| 4 | 照护师 P12 客户列表显示 ≥2 个客户 |
| 5 | 参保人 RecordsTab li_father "体检报告"显示 2 条真实记录 |
| 6 | 参保人 RecordsTab li_mother "就医记录"显示 2 条真实记录 |
| 7 | 参保人 DiseasePathwayPage li_father 有 ≥1 个步骤显示已完成 |
| 8 | 所有页面在后端未启动时仍显示 MOCK 数据（演示兜底不受影响） |
