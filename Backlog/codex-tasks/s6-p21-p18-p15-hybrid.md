# S6: P21 通知预览 + P18 检验报告 + P15 任务追踪 → HYBRID

## Context

S5A+S5B 完成后，参保人端+照护师端 MOCK 归零。纯 MOCK 剩余 9 页（医生端 6 + 管理端 3）。
S6 目标：**3 个低/中难度医生端页面 MOCK_ONLY → HYBRID**。

| 页面 | 功能 | 难度 | 策略 |
|---|---|---|---|
| P21 ResidentNotifyPreview | 居民端通知预览 | 低 | 复用 followup_tasks 已有数据，聚合为推送记录视图 |
| P18 LabReports | 检验报告查看 | 中 | 新建 lab_reports + lab_report_findings 2 表 |
| P15 TaskTracking | 医生下发任务追踪 | 低 | 复用 followup_tasks，新增 `push_to_patient=true` 过滤查询 |

完成后 MOCK_ONLY: 9 → 6，医生端 MOCK_ONLY: 6 → 3。

> **定位说明**：P21/P15 是 followup_tasks 的不同视图投影；P18 是"HYBRID 接口化"——建立数据模型 + API 端点 + 种子。

---

## 架构约束

1. **HYBRID 模式不变**：try API → catch console.warn('[HYBRID fallback] ...') → 保留原 hardcoded 数据
2. **不删任何 mock 数据**：hardcoded 数据保留在组件内作为 fallback
3. **P21/P15 复用 followup_tasks**：不新建表，利用现有字段（push_to_patient / status / due_date / patient_key）
4. **P18 新建 2 表**：lab_reports（报告头）+ lab_report_findings（检验明细项），保持"一报告多指标"结构
5. **doctor/api.ts 统一入口**：3 个页面的 API 函数都写在 `frontend/doctor/api.ts`

---

## Phase 1: 后端 — P21 通知预览 API（零新表）

### S6-1a. DoctorService 新增推送记录方法

**修改**：`backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorService.java`

新增方法：

```java
/** P21: 获取已推送到居民端的通知列表 */
public List<Map<String, Object>> getPushNotifications(String doctorKey) {
    // 取 push_to_patient=true 的 followup_tasks 作为"已推送通知"
    List<FollowupTask> tasks = followupTaskRepository.findByDoctorKeyAndPushToPatientTrueOrderByCreatedAtDesc(doctorKey);
    return tasks.stream().map(t -> {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", t.getId());
        m.put("type", mapNotifyType(t));
        m.put("title", buildNotifyTitle(t));
        m.put("desc", t.getReason());
        m.put("time", formatRelativeTime(t.getCreatedAt()));
        m.put("status", "completed".equals(t.getStatus()) ? "confirmed" : "pending");
        m.put("patientKey", t.getPatientKey());
        // enrich patient name
        healthProfileRepository.findByPersonaKey(t.getPatientKey()).ifPresent(p ->
            m.put("patientName", p.getName()));
        // detail fields for expanded view
        Map<String, Object> detail = new LinkedHashMap<>();
        detail.put("taskType", t.getTaskType());
        detail.put("templateName", t.getTemplateName());
        detail.put("deadline", t.getDueDate().toString());
        detail.put("triggerSource", t.getTriggerSource());
        detail.put("visitType", t.getVisitType());
        m.put("detail", detail);
        return m;
    }).collect(Collectors.toList());
}

private String mapNotifyType(FollowupTask t) {
    if ("phone".equals(t.getVisitType()) || "home".equals(t.getVisitType())) return "followup";
    return "task";
}

private String buildNotifyTitle(FollowupTask t) {
    if ("红".equals(t.getTaskType())) return t.getDiseaseName() + "异常预警通知";
    if ("黄".equals(t.getTaskType())) return t.getDiseaseName() + "随访服务通知";
    return t.getTemplateName() != null ? t.getTemplateName() : "健康任务通知";
}

private String formatRelativeTime(LocalDateTime dt) {
    if (dt == null) return "";
    long minutes = java.time.Duration.between(dt, LocalDateTime.now()).toMinutes();
    if (minutes < 1) return "刚刚";
    if (minutes < 60) return minutes + "分钟前";
    long hours = minutes / 60;
    if (hours < 24) return hours + "小时前";
    long days = hours / 24;
    return days + "天前";
}
```

### S6-1b. FollowupTaskRepository 新增查询

**修改**：`backend/src/main/java/com/hgi/healtharchive/domain/followup/FollowupTaskRepository.java`

新增：

```java
List<FollowupTask> findByDoctorKeyAndPushToPatientTrueOrderByCreatedAtDesc(String doctorKey);
```

### S6-1c. DoctorController 新增端点

**修改**：`backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorController.java`

新增：

```java
@GetMapping("/notifications")
public ApiResponse<List<Map<String, Object>>> getNotifications(Authentication auth) {
    return ApiResponse.ok(doctorService.getPushNotifications(doctorKey(auth)));
}
```

---

## Phase 2: 后端 — P15 任务追踪 API（零新表）

### S6-2a. DoctorService 新增任务追踪方法

**修改**：`backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorService.java`

> **followup_tasks.status 实际取值**：`pending`（默认）/ `called`（已电话）/ `completed`（已完成）。
> 逾期判定需涵盖 pending + called 两种未完成状态。

新增方法：

```java
/** P15: 获取医生下发的任务追踪列表（含居民端完成状态） */
public List<Map<String, Object>> getTaskTracking(String doctorKey) {
    List<FollowupTask> tasks = followupTaskRepository.findByDoctorKeyOrderByDueDateAsc(doctorKey);
    LocalDate today = LocalDate.now();
    return tasks.stream().map(t -> {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", t.getId());
        m.put("patientKey", t.getPatientKey());
        m.put("type", t.getDiseaseName());
        m.put("time", t.getCreatedAt().toLocalDate().toString());
        m.put("deadline", t.getDueDate().toString());
        // status 口径：completed→已完成；pending/called + 逾期→已逾期；pending/called 未逾期→进行中
        boolean isDone = "completed".equals(t.getStatus());
        boolean overdue = !isDone && t.getDueDate().isBefore(today);
        m.put("status", isDone ? "已完成" : overdue ? "已逾期" : "进行中");
        m.put("reminders", 0); // 提醒次数，暂不持久化
        m.put("taskType", t.getTaskType());
        // enrich patient name
        healthProfileRepository.findByPersonaKey(t.getPatientKey()).ifPresent(p ->
            m.put("name", p.getName()));
        return m;
    }).collect(Collectors.toList());
}
```

### S6-2b. DoctorController 新增端点

**修改**：`backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorController.java`

新增：

```java
@GetMapping("/task-tracking")
public ApiResponse<List<Map<String, Object>>> getTaskTracking(Authentication auth) {
    return ApiResponse.ok(doctorService.getTaskTracking(doctorKey(auth)));
}
```

---

## Phase 3: 后端 — P18 检验报告（V63 新表）

### S6-3a. 新建 lab_reports + lab_report_findings 表

**新建**：`backend/src/main/resources/db/migration/V63__lab_reports.sql`

```sql
-- 检验报告（一行 = 一份报告）
-- ⚠️ DEMO SEED: 未来真实来源 = 卫健委 HIS 接口 / 医生手动上传
CREATE TABLE lab_reports (
  id            BIGINT AUTO_INCREMENT PRIMARY KEY,
  persona_key   VARCHAR(50)  NOT NULL,
  report_date   DATE         NOT NULL,
  report_type   VARCHAR(100) NOT NULL,     -- 血常规 + 生化全套 / 24小时动态血压监测 / 心电图
  hospital      VARCHAR(200) NOT NULL,
  source        VARCHAR(20)  NOT NULL DEFAULT 'his',  -- his / manual
  status        VARCHAR(20)  NOT NULL DEFAULT 'normal', -- normal / abnormal
  summary       VARCHAR(500),
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_lab_report_persona ON lab_reports(persona_key, report_date DESC);

-- 检验报告明细项（一行 = 一个检验指标）
CREATE TABLE lab_report_findings (
  id            BIGINT AUTO_INCREMENT PRIMARY KEY,
  report_id     BIGINT       NOT NULL,
  item_name     VARCHAR(100) NOT NULL,     -- 空腹血糖 / 总胆固醇 / ...
  item_value    VARCHAR(50)  NOT NULL,     -- 8.2 mmol/L
  ref_range     VARCHAR(50),               -- 3.9–6.1
  abnormal      BOOLEAN      NOT NULL DEFAULT FALSE,
  FOREIGN KEY (report_id) REFERENCES lab_reports(id)
);

CREATE INDEX idx_finding_report ON lab_report_findings(report_id);
```

### S6-3b. LabReport 实体

**新建**：`shared-domain/src/main/java/com/hgi/healtharchive/domain/health/LabReport.java`

```java
package com.hgi.healtharchive.domain.health;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import lombok.NoArgsConstructor;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Entity
@Table(name = "lab_reports")
@Getter @Setter @NoArgsConstructor
public class LabReport {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persona_key", length = 50, nullable = false)
    private String personaKey;

    @Column(name = "report_date", nullable = false)
    private LocalDate reportDate;

    @Column(name = "report_type", length = 100, nullable = false)
    private String reportType;

    @Column(length = 200, nullable = false)
    private String hospital;

    @Column(length = 20, nullable = false)
    private String source;      // his / manual

    @Column(length = 20, nullable = false)
    private String status;      // normal / abnormal

    @Column(length = 500)
    private String summary;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @OneToMany(mappedBy = "report", cascade = CascadeType.ALL, fetch = FetchType.EAGER)
    private List<LabReportFinding> findings;
}
```

### S6-3c. LabReportFinding 实体

**新建**：`shared-domain/src/main/java/com/hgi/healtharchive/domain/health/LabReportFinding.java`

```java
package com.hgi.healtharchive.domain.health;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "lab_report_findings")
@Getter @Setter @NoArgsConstructor
public class LabReportFinding {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "report_id", nullable = false)
    private LabReport report;

    @Column(name = "item_name", length = 100, nullable = false)
    private String itemName;

    @Column(name = "item_value", length = 50, nullable = false)
    private String itemValue;

    @Column(name = "ref_range", length = 50)
    private String refRange;

    @Column(nullable = false)
    private Boolean abnormal = false;
}
```

### S6-3d. LabReportRepository

**新建**：`shared-domain/src/main/java/com/hgi/healtharchive/domain/health/LabReportRepository.java`

```java
package com.hgi.healtharchive.domain.health;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface LabReportRepository extends JpaRepository<LabReport, Long> {
    List<LabReport> findByPersonaKeyOrderByReportDateDesc(String personaKey);
}
```

### S6-3e. HealthService 新增检验报告方法

**修改**：`backend/src/main/java/com/hgi/healtharchive/domain/health/HealthService.java`

注入 `LabReportRepository`，新增方法：

```java
/** P18: 检验报告列表（含明细项） */
public List<Map<String, Object>> getLabReports(String personaKey) {
    return labReportRepository.findByPersonaKeyOrderByReportDateDesc(personaKey)
        .stream().map(r -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", r.getId());
            m.put("date", r.getReportDate().toString());
            m.put("type", r.getReportType());
            m.put("hospital", r.getHospital());
            m.put("source", r.getSource());
            m.put("status", r.getStatus());
            m.put("summary", r.getSummary());
            List<Map<String, Object>> findings = (r.getFindings() != null ? r.getFindings() : List.<LabReportFinding>of())
                .stream().map(f -> {
                    Map<String, Object> fm = new LinkedHashMap<>();
                    fm.put("name", f.getItemName());
                    fm.put("value", f.getItemValue());
                    fm.put("ref", f.getRefRange());
                    fm.put("abnormal", f.getAbnormal());
                    return fm;
                }).collect(java.util.stream.Collectors.toList());
            m.put("findings", findings);
            return m;
        }).collect(java.util.stream.Collectors.toList());
}
```

### S6-3f. HealthController 新增端点

**修改**：`backend/src/main/java/com/hgi/healtharchive/domain/health/HealthController.java`

新增：

```java
@GetMapping("/{key}/lab-reports")
public ApiResponse<List<Map<String, Object>>> labReports(@PathVariable String key) {
    return ApiResponse.ok(healthService.getLabReports(key));
}
```

### S6-3g. 检验报告种子数据

在 `data.sql` 末尾追加（与 P18 mock 数据对齐）：

```sql
-- === 检验报告 ===
-- ⚠️ DEMO SEED: 未来真实来源 = 卫健委 HIS 接口 + 医生手动上传
-- 使用显式 ID 避免自增不确定性（H2 ddl-auto=create-drop 每次重建，但显式 ID 更稳）
-- li_father: 3 份报告（与前端 mock 对齐）
INSERT INTO lab_reports (id, persona_key, report_date, report_type, hospital, source, status, summary) VALUES
(1001, 'li_father', '2024-02-20', '血常规 + 生化全套', '安化县XX医院', 'his', 'abnormal', '空腹血糖 8.2↑  总胆固醇 5.8↑  其余正常'),
(1002, 'li_father', '2024-01-15', '24小时动态血压监测', '安化县XX卫生院', 'manual', 'abnormal', '血压控制欠佳，最高收缩压 172/106 mmHg'),
(1003, 'li_father', '2023-11-08', '心电图', '安化县XX医院', 'his', 'normal', '窦性心律，未见明显异常');

-- li_mother: 2 份报告
INSERT INTO lab_reports (id, persona_key, report_date, report_type, hospital, source, status, summary) VALUES
(1004, 'li_mother', '2024-02-18', '糖化血红蛋白 + 血脂全套', '安化县XX医院', 'his', 'abnormal', 'HbA1c 8.1%↑  LDL 4.2↑'),
(1005, 'li_mother', '2024-01-10', '尿常规 + 肾功能', '安化县XX卫生院', 'his', 'normal', '未见明显异常');

-- lab_report_findings（使用显式 report_id=1001~1005 对应上面的报告）
-- 报告 1001: 血常规 + 生化全套（li_father）— 定量指标，有参考范围
INSERT INTO lab_report_findings (report_id, item_name, item_value, ref_range, abnormal) VALUES
(1001, '空腹血糖', '8.2 mmol/L', '3.9–6.1', true),
(1001, '总胆固醇', '5.8 mmol/L', '<5.2', true),
(1001, '低密度脂蛋白', '3.8 mmol/L', '<3.4', true),
(1001, '白细胞', '6.2 ×10⁹/L', '4–10', false),
(1001, '血红蛋白', '128 g/L', '130–175', false);

-- 报告 1002: 24小时动态血压监测（li_father）— 动态监测类，多时段汇总值
INSERT INTO lab_report_findings (report_id, item_name, item_value, ref_range, abnormal) VALUES
(1002, '白昼平均BP', '158/96 mmHg', '<135/85', true),
(1002, '夜间平均BP', '145/88 mmHg', '<120/70', true),
(1002, '最高BP', '172/106 mmHg', '<140/90', true);

-- 报告 1003: 心电图（li_father）— 定性结论型，value 是文字描述，ref 可为"—"
INSERT INTO lab_report_findings (report_id, item_name, item_value, ref_range, abnormal) VALUES
(1003, '心率', '72 次/分', '60–100', false),
(1003, 'PR间期', '160 ms', '120–200', false),
(1003, '结论', '大致正常', '—', false);

-- 报告 1004: 糖化血红蛋白 + 血脂全套（li_mother）— 定量指标
INSERT INTO lab_report_findings (report_id, item_name, item_value, ref_range, abnormal) VALUES
(1004, '糖化血红蛋白', '8.1%', '<7.0%', true),
(1004, 'LDL-C', '4.2 mmol/L', '<2.6', true),
(1004, '总胆固醇', '5.5 mmol/L', '<5.2', true),
(1004, '甘油三酯', '1.8 mmol/L', '<1.7', false);

-- 报告 1005: 尿常规 + 肾功能（li_mother）— 混合型（定性+定量）
INSERT INTO lab_report_findings (report_id, item_name, item_value, ref_range, abnormal) VALUES
(1005, '尿蛋白', '阴性', '阴性', false),
(1005, '肌酐', '68 μmol/L', '45–84', false),
(1005, 'eGFR', '92 mL/min', '>90', false);
```

**ID 策略**：lab_reports 使用 1001-1005 显式 ID，避免自增不确定性。lab_report_findings 的 report_id 对应 1001-1005。这比依赖自增从 1 开始更稳。

**检验报告类型覆盖**：种子数据刻意覆盖了 3 种常见报告格式：
- **定量指标型**（血常规/生化全套/血脂）：数值 + 参考范围 + 异常标记
- **动态监测型**（24小时动态血压）：多时段汇总值
- **定性结论型**（心电图/尿常规）：文字结论，ref 可为"—"

`item_value VARCHAR(50)` 统一存格式化后的字符串（如 "8.2 mmol/L"、"阴性"、"大致正常"），不做数值拆分。这对 demo 足够；未来 HIS 真实接口接入时，可扩展 `item_value_numeric DECIMAL` + `item_unit VARCHAR(20)` 列做结构化存储。

**同步 H2 DDL**：H2 用 `ddl-auto=create-drop` 模式，JPA 会自动从 Entity 生成表结构，无需手工写 CREATE TABLE。但显式 ID 需要确认 H2 的 `IDENTITY` 策略允许手动指定 ID（H2 的 AUTO_INCREMENT 允许手动指定，不会冲突）。验证方法：启动后 curl 检查 API 是否返回数据。

---

## Phase 4: 前端 API 层

### S6-4a. `frontend/doctor/api.ts` 新增 3 个 API 函数

```typescript
// === P21 通知预览 ===
export interface PushNotification {
  id: number;
  type: string;       // followup / task
  title: string;
  desc: string;
  time: string;       // 相对时间: "刚刚" / "5分钟前"
  status: string;     // pending / confirmed
  patientKey: string;
  patientName?: string;
  detail: {
    taskType: string;
    templateName: string;
    deadline: string;
    triggerSource: string;
    visitType: string;
  };
}

export const getDoctorNotifications = (): Promise<PushNotification[]> =>
  req<PushNotification[]>('/doctor/notifications');

// === P15 任务追踪 ===
export interface TrackedTask {
  id: number;
  patientKey: string;
  name: string;        // 患者姓名
  type: string;        // 疾病名 / 任务类型
  time: string;        // 下发日期
  deadline: string;    // 截止日期
  status: string;      // 进行中 / 已逾期 / 已完成
  reminders: number;
  taskType: string;    // 红 / 黄
}

export const getDoctorTaskTracking = (): Promise<TrackedTask[]> =>
  req<TrackedTask[]>('/doctor/task-tracking');

// === P18 检验报告 ===
export interface LabReportFinding {
  name: string;
  value: string;
  ref: string;
  abnormal: boolean;
}

export interface LabReport {
  id: number;
  date: string;
  type: string;
  hospital: string;
  source: string;      // his / manual
  status: string;      // normal / abnormal
  summary: string;
  findings: LabReportFinding[];
}

export const getPatientLabReports = (key: string): Promise<LabReport[]> =>
  req<LabReport[]>(`/health/${key}/lab-reports`);
```

**注意**：P18 的 `getPatientLabReports` 走 `/health/{key}/lab-reports`（非 `/doctor/` 前缀），因为检验报告属于患者健康档案域。但 doctor/api.ts 的 `req()` base URL 包含 `/api/v1`，HealthController 的 `@RequestMapping("/health")` 路径拼接后是 `/api/v1/health/{key}/lab-reports`，所以 `req('/health/...')` 可以直接调通。

---

## Phase 5: 前端页面 HYBRID 接入

### S6-5a. P21_ResidentNotifyPreview.tsx — HYBRID 改造

1. `import { getDoctorNotifications, type PushNotification } from '../api';`
2. 新增 state：`const [apiNotifications, setApiNotifications] = useState<PushNotification[] | null>(null);`
3. 新增 useEffect：

```typescript
useEffect(() => {
  getDoctorNotifications()
    .then(data => {
      if (data.length > 0) setApiNotifications(data);
    })
    .catch(() => {
      console.warn('[HYBRID fallback] P21 ResidentNotifyPreview using hardcoded notifications');
    });
}, []);
```

4. 渲染逻辑合并：

```typescript
// 医生视角数据
const displayNotifications = apiNotifications
  ? apiNotifications.map(n => ({
      id: n.id.toString(),
      type: n.type as NotifyType,
      title: n.title,
      desc: n.desc,
      time: n.time,
      status: n.status,
      detail: {
        service: n.detail.templateName,
        doctor: '张建国 家庭医生',  // demo 固定
        summary: n.desc,
        suggestion: '',
        taskType: n.detail.taskType,
        deadline: n.detail.deadline,
        instruction: n.desc,
      },
    }))
  : notifications;  // 保留原 hardcoded 数据

// 推送统计
const totalCount = displayNotifications.length;
const pendingCount = displayNotifications.filter(n => n.status === 'pending').length;
const confirmedCount = totalCount - pendingCount;
```

5. 在医生视角概览卡的 `3`/`2`/`0` 数字改为动态：`totalCount`/`pendingCount`/`confirmedCount`
6. 推送明细区域用 `displayNotifications` 替代硬编码 `notifications`
7. **居民端预览保持 hardcoded**：居民端预览是模拟 UI，不需要接 API（它是展示给医生看"居民会看到什么样的界面"，静态即可）
8. `serviceFlow` 保持 hardcoded（是流程时间轴，不是数据驱动的）

### S6-5b. P18_LabReports.tsx — HYBRID 改造

1. `import { getPatientLabReports, type LabReport as LabReportData } from '../api';`
2. 需要 residentId → personaKey 映射。从 P11 复制 `RESIDENT_PERSONA_MAP`（已存在于 P11_IndicatorTrends.tsx）：

```typescript
const RESIDENT_PERSONA_MAP: Record<string, string> = {
  r1: 'li_father', r2: 'li_mother', r3: 'li_wife', r4: 'li_main', r5: 'li_child',
};
```

3. 新增 state + useEffect：

```typescript
const [apiReports, setApiReports] = useState<typeof reports | null>(null);
const personaKey = RESIDENT_PERSONA_MAP[residentId ?? ''] ?? residentId ?? 'li_father';

useEffect(() => {
  getPatientLabReports(personaKey)
    .then(data => {
      if (data.length > 0) {
        setApiReports(data.map(r => ({
          id: r.id.toString(),
          date: r.date,
          type: r.type,
          hospital: r.hospital,
          source: r.source,
          status: r.status,
          summary: r.summary,
          findings: r.findings,
        })));
      }
    })
    .catch(() => {
      console.warn('[HYBRID fallback] P18 LabReports using hardcoded reports');
    });
}, [personaKey]);
```

4. 渲染逻辑：`const displayReports = apiReports ?? reports;`
5. `filtered` 改用 `displayReports` 作为源：

```typescript
const filtered = displayReports.filter(r => {
  if (sourceTab === 'HIS接口') return r.source === 'his';
  if (sourceTab === '手动上传') return r.source === 'manual';
  return true;
});
```

6. **上传功能保持模拟**：上传抽屉的 `handleUpload` 仍走 setTimeout 模拟，不需要后端。
7. 保留原 `reports` 数组作为 fallback。

### S6-5c. P15_TaskTracking.tsx — HYBRID 改造

1. `import { getDoctorTaskTracking, type TrackedTask } from '../api';`
2. 新增 state + useEffect：

```typescript
const [apiTasks, setApiTasks] = useState<typeof tasks | null>(null);
const [loading, setLoading] = useState(true);

useEffect(() => {
  getDoctorTaskTracking()
    .then(data => {
      if (data.length > 0) {
        setApiTasks(data.map(t => ({
          id: t.id.toString(),
          name: t.name,
          type: t.type,
          time: t.time,
          deadline: t.deadline,
          status: t.status,
          reminders: t.reminders,
        })));
      }
    })
    .catch(() => {
      console.warn('[HYBRID fallback] P15 TaskTracking using hardcoded tasks');
    })
    .finally(() => setLoading(false));
}, []);
```

3. 渲染逻辑：`const displayTasks = apiTasks ?? tasks;`
4. 列表渲染从 `tasks.map(...)` 改为 `displayTasks.map(...)`
5. 保留原 `tasks` 数组作为 fallback。
6. 需要 `import { useState, useEffect } from 'react';`（当前只 import React，没有 hooks）

---

## 验证清单

### 编译验证
```bash
cd /Users/qq.huang/COPY-practice && mvn compile -pl shared-domain,backend -q
cd frontend && npx vite build --mode shanghai
```

### API Smoke Test
```bash
# P21 通知预览
curl -s --noproxy '*' http://127.0.0.1:8080/api/v1/doctor/notifications \
  -H "Authorization: Bearer test" | python3 -m json.tool
# 预期：返回 push_to_patient=true 的 followup_tasks（至少 2 条：li_father 红 + li_mother 黄）

# P15 任务追踪
curl -s --noproxy '*' http://127.0.0.1:8080/api/v1/doctor/task-tracking \
  -H "Authorization: Bearer test" | python3 -m json.tool
# 预期：返回 3 条 followup_tasks 含 status/deadline/name

# P18 检验报告 — li_father（3 份报告）
curl -s --noproxy '*' http://127.0.0.1:8080/api/v1/health/li_father/lab-reports \
  -H "Authorization: Bearer test" | python3 -m json.tool
# 预期：3 条报告，findings 数组非空

# P18 检验报告 — li_mother（2 份报告）
curl -s --noproxy '*' http://127.0.0.1:8080/api/v1/health/li_mother/lab-reports \
  -H "Authorization: Bearer test" | python3 -m json.tool
# 预期：2 条报告

# P18 检验报告 — li_main（无数据）
curl -s --noproxy '*' http://127.0.0.1:8080/api/v1/health/li_main/lab-reports \
  -H "Authorization: Bearer test" | python3 -m json.tool
# 预期：空数组 []
```

### 功能验证（浏览器）
1. 医生端 → 居民通知预览（P21）→ 医生视角看到推送统计和通知列表 → 居民端预览仍正常
2. 医生端 → 任务追踪（P15）→ 看到下发任务列表含逾期状态
3. 医生端 → 居民档案 → 检验报告（P18）→ li_father 3 份报告，展开看明细指标
4. 医生端 → 检验报告 → 切换来源 tab（全部/HIS接口/手动上传）过滤正常
5. 后端停掉 → P21/P15/P18 fallback 到 mock → 不白屏

### 预期结果
- `GET /doctor/notifications` 返回 followup_tasks 中 push_to_patient=true 的记录
- `GET /doctor/task-tracking` 返回所有 followup_tasks 含计算后的 status
- `GET /health/li_father/lab-reports` 返回 3 条含 findings
- 3 个前端页面用真实数据渲染
- 后端停掉时 fallback 正常

---

## 文件清单（预计 12-14 个文件）

| 操作 | 文件 |
|------|------|
| 新建 | `backend/src/main/resources/db/migration/V63__lab_reports.sql` |
| 新建 | `shared-domain/src/main/java/com/.../health/LabReport.java` |
| 新建 | `shared-domain/src/main/java/com/.../health/LabReportFinding.java` |
| 新建 | `shared-domain/src/main/java/com/.../health/LabReportRepository.java` |
| 修改 | `backend/src/main/java/com/.../followup/DoctorService.java` — +getPushNotifications() +getTaskTracking() +3个helper |
| 修改 | `backend/src/main/java/com/.../followup/DoctorController.java` — +GET /notifications +GET /task-tracking |
| 修改 | `backend/src/main/java/com/.../followup/FollowupTaskRepository.java` — +findByDoctorKeyAndPushToPatientTrue... |
| 修改 | `backend/src/main/java/com/.../health/HealthService.java` — +getLabReports() +注入 LabReportRepository |
| 修改 | `backend/src/main/java/com/.../health/HealthController.java` — +GET /{key}/lab-reports |
| 修改 | `backend/src/main/resources/data.sql` — lab_reports + lab_report_findings 种子 |
| 修改 | `frontend/doctor/api.ts` — +PushNotification +TrackedTask +LabReport 类型 + 3 函数 |
| 修改 | `frontend/doctor/pages/P21_ResidentNotifyPreview.tsx` — HYBRID |
| 修改 | `frontend/doctor/pages/P18_LabReports.tsx` — HYBRID |
| 修改 | `frontend/doctor/pages/P15_TaskTracking.tsx` — HYBRID |

---

## 风险提示

1. **~~data.sql report_id 硬编码~~**（已修复）：改为显式 ID 1001-1005，不再依赖自增。H2 的 AUTO_INCREMENT 允许手动指定 ID。
2. **LabReportFinding @ManyToOne 序列化循环**（中风险）：`LabReport.findings` 是 `@OneToMany`，`LabReportFinding.report` 是 `@ManyToOne`。Service 手工 map 为 `Map<String, Object>` 避免了 Jackson 循环引用，但如果有人误用 `ApiResponse.ok(repository.findAll())` 直接返回实体会栈溢出。保持 Service 层手工映射即可。
3. **P21 居民端预览保持 hardcoded**：居民端预览区域是模拟 UI（给医生看效果），不需要接 API。只有医生视角的推送统计和通知列表接 API。
4. **P15 reminders 字段**：后端暂返回 0，因为没有持久化"提醒次数"。前端显示 "一键提醒" 按钮仍可用，但不计数。这是 HYBRID 的合理妥协。
5. **FollowupTask push_to_patient 种子**：现有 3 条 followup_tasks 种子中只有 2 条 push_to_patient=true（li_father 红 + li_mother 黄）。P21 API 会返回 2 条通知，而 mock 有 3 条。这是合理差异，fallback 仍在。
6. **P21 相对时间 `formatRelativeTime`**：后端实时计算"刚刚/几分钟前"，种子 createdAt 是固定日期，demo 时距离会越来越远。这是演示型口径，不影响功能。
7. **P15 status 口径**：followup_tasks.status 有 3 个值（pending/called/completed）。逾期判定 = 非 completed + dueDate < today，涵盖 pending 和 called 两种未完成状态。
8. **检验报告 item_value 存格式化字符串**：不做数值拆分（如 "8.2 mmol/L" 整体存储）。对 demo 足够，未来 HIS 接入可扩展结构化列。

---

## 定位声明

- **P21 通知预览**：HYBRID 聚合视图。真实数据来源 = followup_tasks 中的推送记录
- **P18 检验报告**：HYBRID 接口化。真实数据来源 = 卫健委 HIS 接口 + 医生手动上传（未来）
- **P15 任务追踪**：HYBRID 聚合视图。真实数据来源 = followup_tasks 全量任务列表

与 S1–S5B 保持一致的 HYBRID 过渡策略。
