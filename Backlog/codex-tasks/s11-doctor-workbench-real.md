# S11: 医生工作台 P1 优先队列卡片真实化

> **日期**: 2026-04-10 | **修订**: v2（核实字段后纠偏）
> **类型**: Codex 独立执行
> **评分**: 8/10
> **前置**: S9-CX-A 已完成（DoctorService KPI 真实化），followup_tasks 种子已有 5 行
> **目标**: P1 Workbench 的红/黄任务卡片从 followup_tasks 真实数据生成

---

## 问题

`frontend/doctor/pages/P1_Workbench.tsx:96-163` 有两张硬编码的任务卡片：
- 红卡："王大爷 · 高血压 / 连续3天收缩压>160mmHg / 剩余1.5h"
- 黄卡："李阿姨 · 糖尿病 / 季度随访截止日期临近 / 剩余24h"

这些应该从 `followup_tasks` 表按优先级动态生成。

---

## ⚠️ 已核实的字段真相

**`followup_tasks` 表真实字段**（无 title / description / priority）：

| 字段 | 类型 | 说明 |
|---|---|---|
| `taskType` | String(5) | 值为 **中文**：`'红'` / `'黄'` / `'蓝'` |
| `diseaseName` | String | 如 `'高血压'`、`'2型糖尿病'` |
| `reason` | TEXT | 如 `'连续3天收缩压>160mmHg'` |
| `dueDate` | LocalDate | 截止日 |
| `patientKey` | String | 患者 key |
| `status` | String | `'pending'` / `'completed'` |

**没有的字段**: title, description, priority — 必须从现有字段派生。

---

## 执行计划

### Step 1: 后端 — 新增优先队列端点

**文件**: `backend/.../followup/DoctorController.java`

新增端点：`GET /doctor/tasks/priority`

```java
@GetMapping("/tasks/priority")
public ApiResponse<?> getPriorityQueue() {
    return ApiResponse.ok(doctorService.getPriorityTasks(doctorKey()));
}
```

**文件**: `backend/.../followup/DoctorService.java`

新增方法 `getPriorityTasks(String doctorKey)`：

```java
public List<Map<String, Object>> getPriorityTasks(String doctorKey) {
    // 查询该医生所有 pending 任务，按 taskType 优先级 + dueDate 排序
    List<FollowupTask> tasks = followupTaskRepo
        .findByDoctorKeyAndStatusOrderByDueDateAsc(doctorKey, "pending");
    
    // 按 taskType 排序：红 > 黄 > 蓝
    tasks.sort(Comparator.comparingInt(t -> taskTypePriority((FollowupTask) t)).reversed()
        .thenComparing(t -> ((FollowupTask) t).getDueDate()));
    
    return tasks.stream().limit(5).map(t -> {
        Map<String, Object> card = new LinkedHashMap<>();
        card.put("taskId", t.getId());
        card.put("patientKey", t.getPatientKey());
        card.put("patientName", getPatientName(t.getPatientKey())); // 从 health_profiles 查
        card.put("taskType", t.getTaskType());   // "红" / "黄" / "蓝"
        card.put("diseaseName", t.getDiseaseName());
        card.put("reason", t.getReason());
        card.put("dueDate", t.getDueDate());
        card.put("taskNo", t.getTaskNo());
        // 计算剩余时间（demo 口径：截止日当天 17:00）
        long hoursLeft = ChronoUnit.HOURS.between(LocalDateTime.now(), 
            t.getDueDate().atTime(17, 0));
        card.put("remainingHours", Math.max(0, hoursLeft));
        card.put("urgencyLabel", hoursLeft <= 2 ? "紧急" : hoursLeft <= 24 ? "今日" : "本周");
        return card;
    }).toList();
}

private int taskTypePriority(FollowupTask t) {
    return switch (t.getTaskType()) {
        case "红" -> 3;
        case "黄" -> 2;
        case "蓝" -> 1;
        default -> 0;
    };
}
```

> **注意**: `remainingHours` 基于 demo 口径"截止日 17:00"计算，非真实 SLA。

**新增 Repository 方法**:
- `FollowupTaskRepository.findByDoctorKeyAndStatusOrderByDueDateAsc(String doctorKey, String status)`

### Step 2: 前端 — P1 Workbench 接真实数据

**文件**: `frontend/doctor/api.ts`

新增 API 函数：

```typescript
export async function getDoctorPriorityTasks(): Promise<PriorityTask[]> {
  return req('/doctor/tasks/priority');
}

export interface PriorityTask {
  taskId: number;
  patientKey: string;
  patientName: string;
  taskType: '红' | '黄' | '蓝';   // 中文，不是 red/yellow/blue
  diseaseName: string;              // 替代 title
  reason: string;                   // 替代 description
  dueDate: string;
  taskNo: string;
  remainingHours: number;
  urgencyLabel: string;
}
```

**文件**: `frontend/doctor/pages/P1_Workbench.tsx`

- 在 `useEffect` 中调 `getDoctorPriorityTasks()`
- 用返回的任务列表渲染卡片，替换硬编码的红/黄卡
- taskType 映射颜色：`'红'` → red-500，`'黄'` → amber-500，`'蓝'` → blue-500
- 卡片标题用 `patientName + ' · ' + diseaseName`
- 卡片描述用 `reason`
- 保留 `DOCTOR_TASK_AI` 的 AI 摘要（按 patientKey 匹配）
- fallback：API 失败时保留当前硬编码卡片

### Step 3: 种子数据确认

当前 followup_tasks 种子（5 行，3 pending + 2 completed）已足够 P1 展示。
无需额外补数据——3 条 pending 任务（1红+2黄）正好展示优先队列效果。

---

## 做前确认清单

- [x] `followup_tasks` 实际字段：无 title/description/priority，用 diseaseName/reason/taskType 派生
- [x] `taskType` 真实取值：`'红'` / `'黄'` / `'蓝'`（中文）
- [x] `doctorKey()` 取值方式：与现有 DoctorController 一致（当前硬编码 `"doc_main"`）

---

## 验证

```bash
# 1. 编译
cd /Users/qq.huang/COPY-practice && mvn compile -pl shared-domain,backend -q

# 2. 启动 H2 + 获取 token
mvn spring-boot:run -pl backend -Dspring-boot.run.profiles=h2 &
sleep 8
TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13700137000","password":"doctor123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

# 3. 验证优先队列
curl -s http://localhost:8080/api/v1/doctor/tasks/priority \
  -H "Authorization: Bearer $TOKEN" | python3 -m json.tool
# 预期：返回 3 条 pending 任务，红排最前

# 4. 前端 build
cd /Users/qq.huang/COPY-practice/frontend && npx vite build --mode shanghai
```

---

## 不做

- AI 摘要生成（保留现有 `DOCTOR_TASK_AI` 静态配置）
- "更新于 09:30" 动态时间戳（P3 级，需 WebSocket/轮询）
- 快速操作网格（已是静态导航，无需改）
