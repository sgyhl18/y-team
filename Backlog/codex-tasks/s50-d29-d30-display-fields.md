# S50-L3-7 · D-29 / D-30 任务展示字段个性化

> **决策依据**: `brainstorm-decisions.md` D-29/D-30
> **执行人**: Codex

---

## 1. 背景

D-29/D-30 决策:
- 任务数据模型加字段 `displayFieldsJson`
- 只定义"显示哪些字段",**不存静态值**
- 展示时**实时取最近数据**(避免过期)
- **不搞动态条件判断**

---

## 2. 数据库设计

### 2.1 Migration

```sql
-- D-29/D-30: pathway_tasks 增加展示字段配置列
ALTER TABLE pathway_tasks
    ADD COLUMN IF NOT EXISTS display_fields_json JSON NULL
    COMMENT '按 taskType 配置展示的字段集,前端 lazy load';
```

### 2.2 Seed 数据(按 taskType 5 个样例)

```sql
-- MONITORING: 血压监测任务
UPDATE pathway_tasks SET display_fields_json = JSON_ARRAY(
    'latest_bp_3', 'max_bp_7d', 'min_bp_7d', 'abnormal_count_30d', 'last_medication_taken'
) WHERE task_type = 'MONITORING' AND target_metric = 'blood_pressure';

-- MONITORING: 血糖监测任务
UPDATE pathway_tasks SET display_fields_json = JSON_ARRAY(
    'latest_bg_3', 'hba1c_latest', 'hba1c_trend', 'abnormal_count_30d', 'last_medication_pdc'
) WHERE task_type = 'MONITORING' AND target_metric = 'blood_glucose';

-- ASSESSMENT: 评估任务
UPDATE pathway_tasks SET display_fields_json = JSON_ARRAY(
    'adl_barthel_current', 'adl_change_90d', 'fall_events_90d', 'cognitive_status'
) WHERE task_type = 'ASSESSMENT';

-- LAB: 检验任务
UPDATE pathway_tasks SET display_fields_json = JSON_ARRAY(
    'last_lab_name', 'last_lab_date', 'last_lab_result', 'next_due_date'
) WHERE task_type = 'LAB';

-- FOLLOWUP: 随访任务
UPDATE pathway_tasks SET display_fields_json = JSON_ARRAY(
    'last_followup_date', 'last_followup_note', 'gap_count_overdue', 'caregap_history'
) WHERE task_type = 'FOLLOWUP';
```

---

## 3. Entity

```java
// 已有 PathwayTask entity 添加字段
@Column(name = "display_fields_json", columnDefinition = "JSON")
@Convert(converter = StringListJsonConverter.class)
private List<String> displayFields;
```

---

## 4. Service

```java
@Service
@RequiredArgsConstructor
public class TaskDisplayService {

    /**
     * 按任务的 displayFieldsJson 实时加载各字段的最新值
     */
    public Map<String, Object> loadDisplayData(Long taskId, String personaKey) {
        PathwayTask task = taskRepo.findById(taskId).orElseThrow();
        List<String> fields = task.getDisplayFields();
        if (fields == null || fields.isEmpty()) return Collections.emptyMap();

        Map<String, Object> result = new LinkedHashMap<>();
        for (String field : fields) {
            result.put(field, resolveField(field, personaKey));
        }
        return result;
    }

    private Object resolveField(String field, String personaKey) {
        switch (field) {
            case "latest_bp_3": return vitalService.getLatest(personaKey, "blood_pressure", 3);
            case "max_bp_7d": return vitalService.getMaxInWindow(personaKey, "blood_pressure", Duration.ofDays(7));
            case "min_bp_7d": return vitalService.getMinInWindow(personaKey, "blood_pressure", Duration.ofDays(7));
            case "abnormal_count_30d": return vitalService.countAbnormal(personaKey, Duration.ofDays(30));
            case "last_medication_taken": return medicationService.getLastTaken(personaKey);
            case "hba1c_latest": return labService.getLatest(personaKey, "HBA1C");
            case "hba1c_trend": return labService.getTrend(personaKey, "HBA1C", 4);
            case "last_medication_pdc": return medicationService.getPdc30d(personaKey);
            case "adl_barthel_current": return assessmentService.getLatestAdl(personaKey);
            case "adl_change_90d": return assessmentService.getAdlChange(personaKey, Duration.ofDays(90));
            case "fall_events_90d": return incidentService.countByType(personaKey, "fall", Duration.ofDays(90));
            case "cognitive_status": return assessmentService.getLatestCognitive(personaKey);
            case "last_lab_name":
            case "last_lab_date":
            case "last_lab_result": return labService.getLatestLab(personaKey);  // 返回 3 个字段
            case "next_due_date": return taskService.getNextDueDate(personaKey);
            case "last_followup_date": return followupService.getLatestDate(personaKey);
            case "last_followup_note": return followupService.getLatestNote(personaKey);
            case "gap_count_overdue": return careGapService.countOverdue(personaKey);
            case "caregap_history": return careGapService.getHistory(personaKey, 5);
            default:
                log.warn("Unknown display field: {}", field);
                return null;
        }
    }
}
```

---

## 5. Controller

```java
@GetMapping("/tasks/{taskId}/display-data")
public Map<String, Object> getDisplayData(@PathVariable Long taskId, @RequestParam String personaKey) {
    return displayService.loadDisplayData(taskId, personaKey);
}
```

---

## 6. 前端对接

- `doctor/pages/P3_TaskDetail.tsx`:
  - 进入任务详情时调用 `GET /tasks/{id}/display-data?personaKey=...`
  - 按返回的 key/value pair 渲染字段
  - 字段 label 维护在前端 const `DISPLAY_FIELD_LABELS`

```tsx
const DISPLAY_FIELD_LABELS: Record<string, string> = {
  latest_bp_3: '最近 3 次血压',
  max_bp_7d: '近 7 天最高',
  min_bp_7d: '近 7 天最低',
  abnormal_count_30d: '近 30 天异常次数',
  last_medication_taken: '最后服药时间',
  hba1c_latest: '最新 HbA1c',
  hba1c_trend: 'HbA1c 趋势',
  // ...
};
```

---

## 7. 验收

- [ ] Seed 加载后 MONITORING/ASSESSMENT/LAB/FOLLOWUP 各有 displayFields 配置
- [ ] GET /tasks/{id}/display-data 返回字段实时值
- [ ] 未知字段返回 null 并 log warning
- [ ] 前端按字段顺序渲染(用 `LinkedHashMap` 保证顺序)

## 8. 工作量: 3h
