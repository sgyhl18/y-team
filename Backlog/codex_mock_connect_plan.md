# Codex 执行计划：前端打通真实 API（保留 MOCK 兜底）

> 原则：**不删任何 MOCK 数据**，只在每个页面加 API 调用，API 成功时用真实数据，失败时 fallback 到现有 MOCK。
> 仓库：`/Users/qq.huang/COPY-practice`（GRYBY 四端系统）

---

## 任务 1：医生端 P3_TaskDetail — 调 getDoctorTasks 取真实任务

**文件**：`frontend/doctor/pages/P3_TaskDetail.tsx`

**现状**：L27-41 整个 `task` 对象是 inline 硬编码，不调任何 API。

**改法**：

1. 加 imports：
```tsx
import { useState, useEffect } from 'react';
import { getDoctorTasks, mapTaskStatus, dueDateToTime, ApiTask } from '../api';
```

2. 现有硬编码 `task` 对象改为 MOCK 常量（保留，兜底用）：
```tsx
const MOCK_TASK = {
  id: 't1', no: 'T20240225001', risk: '红' as RiskLevel,
  title: '血压持续异常预警', reason: '连续3天收缩压 > 160mmHg',
  triggerSource: '系统规则 (HGI算法)', deadline: '2024-02-26 18:00',
  status: '待处理',
  metrics: [
    { date: '02-25 09:00', val: '168/102', status: '高' },
    { date: '02-24 20:00', val: '162/98', status: '高' },
    { date: '02-24 08:30', val: '165/100', status: '高' },
  ]
};
```

3. 组件内加 state + useEffect：
```tsx
const [task, setTask] = useState(MOCK_TASK);

useEffect(() => {
  if (!taskId) return;
  getDoctorTasks()
    .then(tasks => {
      const found = tasks.find(t => String(t.id) === taskId);
      if (found) {
        setTask({
          id: String(found.id),
          no: found.taskNo ?? ('T' + String(found.id).padStart(3, '0')),
          risk: (found.taskType ?? '红') as RiskLevel,
          title: found.templateName ?? (found.diseaseName + '预警'),
          reason: found.reason ?? found.diseaseName,
          triggerSource: found.triggerSource ?? '系统规则',
          deadline: found.dueDate,
          status: mapTaskStatus(found.status),
          metrics: MOCK_TASK.metrics,  // 暂用 mock metrics，后续可对接 vitals API
        });
      }
    })
    .catch(() => {/* 保留 MOCK_TASK */});
}, [taskId]);
```

**注意**：
- `metrics` 数组暂时保留 MOCK（后端 task API 不返回 vitals 历史，需要单独调 getPatientVitals，这是第二步的事）
- 不改 UI 结构，只改数据源
- 确保 `import React, { useState, useEffect } from 'react'` 在文件顶部

**验证**：`npx vite build --mode shanghai` 编译通过

---

## 任务 2：医生端 P6_ResidentProfile — 调 getDoctorPatient 取真实档案

**文件**：`frontend/doctor/pages/P6_ResidentProfile.tsx`

**现状**：完全无 API 调用。硬编码文字如"年度总费用 ¥12,500"、"当前在用 3 种"、"最近报告：2024-01-15 生化全套"。

**改法**：

1. 加 imports：
```tsx
import React, { useState, useEffect } from 'react';
import { getDoctorPatient, ApiPatient, getDoctorTasks, ApiTask, mapTaskStatus, dueDateToTime } from '../api';
```

同时需要一个 personaKey 映射（和 P11 一样），因为 App.tsx 传入的 residentId 可能是 'r1'/'r2' 等 mock ID：
```tsx
const PERSONA_MAP: Record<string, string> = {
  r1: 'li_father', r2: 'li_mother', r3: 'li_wife', r4: 'li_main', r5: 'li_child',
};
```

2. 组件内加 state：
```tsx
const personaKey = PERSONA_MAP[residentId ?? ''] ?? residentId ?? 'li_father';

const [patient, setPatient] = useState<ApiPatient | null>(null);
const [tasks, setTasks] = useState<{id: string; risk: string; title: string; time: string}[]>([
  { id: 't1', risk: '红', title: '血压异常干预', time: '剩余 1.5h' },
  { id: 't2', risk: '黄', title: '季度随访', time: '剩余 2天' },
]);

useEffect(() => {
  getDoctorPatient(personaKey).then(setPatient).catch(() => {});
  getDoctorTasks().then(apiTasks => {
    const mine = apiTasks
      .filter(t => t.patientKey === personaKey && t.status !== 'completed')
      .slice(0, 4)
      .map(t => ({
        id: String(t.id),
        risk: t.taskType ?? '黄',
        title: t.templateName ?? (t.diseaseName + '随访'),
        time: '剩余 ' + dueDateToTime(t.dueDate),
      }));
    if (mine.length > 0) setTasks(mine);
  }).catch(() => {});
}, [personaKey]);
```

3. 用 `patient` 数据替换硬编码文字（但保留 MOCK 兜底）：

**医保就医看板按钮**（约 L145-157 的 subtitle）：
```tsx
<div className="text-[9px] text-slate-400">
  {patient ? `${patient.insuranceType ?? '职工医保'} · ${patient.diseases?.length ?? 0} 种慢病` : '年度总费用 ¥12,500，自付 ¥3,200'}
</div>
```

**用药清单按钮**（约 L161-173 的 subtitle）：
```tsx
<div className="text-[9px] text-slate-400">
  {patient?.diseases ? `${patient.diseases.map(d => d.diseaseName).join('、')}相关用药` : '当前在用 3 种，近90天购药 0 次'}
</div>
```

**检验检查报告按钮**（约 L177-190 的 subtitle）：保留原文不改（后端没有 exam report summary API）

4. **本周待办模块**（L98-124）用 `tasks` state 替换硬编码：
```tsx
<div className="flex gap-3 overflow-x-auto no-scrollbar">
  {tasks.map(t => (
    <div
      key={t.id}
      onClick={() => onNavigate(PageId.TASK_DETAIL, { taskId: t.id })}
      className="min-w-[140px] bg-white p-3 rounded-2xl border border-slate-100 shadow-sm"
    >
      <div className={`px-1.5 py-0.5 text-[8px] font-black rounded w-fit mb-2 ${
        t.risk === '红' ? 'bg-red-100 text-red-600' :
        t.risk === '黄' ? 'bg-amber-100 text-amber-600' :
        'bg-blue-100 text-blue-600'
      }`}>{t.risk}级</div>
      <div className="text-[10px] font-black text-slate-800 mb-1">{t.title}</div>
      <div className="text-[9px] text-slate-400">{t.time}</div>
    </div>
  ))}
</div>
```

**验证**：`npx vite build --mode shanghai` 编译通过

---

## 任务 3：医生端 P5_ResidentList — 优化 fallback 逻辑

**文件**：`frontend/doctor/pages/P5_ResidentList.tsx`

**现状**：已调 `getDoctorResidents()` API，但有 `FALLBACK_RESIDENTS` 数组。API 返回空数组时用 fallback。

**改法**（极小改动）：

找到 API 调用的 `.then()` 回调，**去掉 `if (mapped.length > 0)` 条件判断**，直接 setResidents：

改前：`if (data.length > 0) setResidents(data);`
改后：`setResidents(data.length > 0 ? data : FALLBACK_RESIDENTS);`

即：API 成功但返回空 → 仍显示 fallback（因为数据库种子只有 li_* 家族有 teamName）。API 成功且有数据 → 用真实数据。API 失败 → catch 里保持 fallback。

**如果代码已经是这个逻辑就不用改**。请先读文件确认。

**验证**：`npx vite build --mode shanghai` 编译通过

---

## 任务 4：参保人端 BloodPressurePage — vitals 有数据时不用 MOCK_7D/30D

**文件**：`frontend/components/subpages/BloodPressurePage.tsx`

**现状**：调 `getVitals(persona, 'blood_pressure')` 获取数据，但 `vitals.length === 0` 时用 `MOCK_7D`/`MOCK_30D`。

**改法**（极小改动）：

现在 data.sql 给 li_father 种了 BP vitals 数据，所以 API 应该会返回真实数据。只需确保 fallback 逻辑不会在有数据时仍用 mock。

找到 vitals 数据处理逻辑，确认是 `vitals.length === 0` 才 fallback（应该已经是这样）。**如果已经是这个逻辑就不用改。**

**验证**：`npx vite build --mode shanghai` 编译通过

---

## 任务 5：参保人端 BloodGlucosePage — 同理

**文件**：`frontend/components/subpages/BloodGlucosePage.tsx`

**与任务 4 相同逻辑**：确认 API 返回有数据时不会 fallback 到 `MOCK_DATA`。data.sql 给 li_mother 种了 BG vitals 数据。

**验证**：`npx vite build --mode shanghai` 编译通过

---

## 任务 6：医生端 P12_ResidentCosts — 新建后端端点 + 前端对接

**文件（后端新建）**：在 `DoctorController.java` 加端点，`DoctorService.java` 加方法

**文件（前端改）**：`frontend/doctor/pages/P12_ResidentCosts.tsx` + `frontend/doctor/api.ts`

### 6a. 后端 — DoctorService 加 getPatientCosts 方法

**文件**：`backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorService.java`

加依赖注入（已有 `residentSettlementRepository`、`vitalMeasurementRepository`）。

新增方法：
```java
public Map<String, Object> getPatientCosts(String patientKey) {
    Map<String, Object> result = new LinkedHashMap<>();
    
    // 从 annual_insurance_stats 取费用汇总
    // annualInsuranceStatsRepository 需要注入
    // 如果没有这个 repo，就用 residentSettlementRepository
    
    BigDecimal totalCost = residentSettlementRepository.sumCashPayLatestYear(patientKey);
    result.put("annualTotal", totalCost);
    
    // 从 medical_visit_records 取就诊记录
    var visits = medicalVisitRecordRepository.findByPersonaKeyOrderByVisitDateDesc(patientKey);
    result.put("visits", visits.stream().limit(10).map(v -> {
        Map<String, Object> vm = new LinkedHashMap<>();
        vm.put("id", v.getId());
        vm.put("visitDate", v.getVisitDate() != null ? v.getVisitDate().toString() : null);
        vm.put("hospitalName", v.getHospitalName());
        vm.put("department", v.getDepartment());
        vm.put("visitType", v.getVisitType());
        vm.put("totalAmount", v.getTotalAmount());
        vm.put("selfPayAmount", v.getSelfPayAmount());
        vm.put("reimbursedAmount", v.getReimbursedAmount());
        vm.put("diagnosisName", v.getDiagnosisName());
        return vm;
    }).collect(Collectors.toList()));
    
    return result;
}
```

**注意**：
- 需要注入 `MedicalVisitRecordRepository`（检查是否已有这个 Repository，它对应 `medical_visit_records` 表）
- 如果 `MedicalVisitRecordRepository` 没有 `findByPersonaKeyOrderByVisitDateDesc` 方法，需要加
- data.sql 已有 `medical_visit_records` 种子数据（li_father 等都有）

### 6b. 后端 — DoctorController 加端点

**文件**：`backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorController.java`

```java
@GetMapping("/patients/{key}/costs")
public ApiResponse<Map<String, Object>> getPatientCosts(@PathVariable String key) {
    return ApiResponse.ok(doctorService.getPatientCosts(key));
}
```

### 6c. 前端 — api.ts 加函数

**文件**：`frontend/doctor/api.ts`

```typescript
export interface PatientCostData {
  annualTotal: number;
  visits: {
    id: number;
    visitDate: string;
    hospitalName: string;
    department: string;
    visitType: string;
    totalAmount: number;
    selfPayAmount: number;
    reimbursedAmount: number;
    diagnosisName: string;
  }[];
}

export async function getPatientCosts(key: string): Promise<PatientCostData> {
  return req<PatientCostData>(`/doctor/patients/${key}/costs`);
}
```

### 6d. 前端 — P12_ResidentCosts 对接

**文件**：`frontend/doctor/pages/P12_ResidentCosts.tsx`

**改法**：与 P11 模式相同 — 加 PERSONA_MAP、useState、useEffect，API 成功时用真实数据，失败时保留现有硬编码显示。

1. 加 imports：
```tsx
import React, { useState, useEffect } from 'react';
import { getPatientCosts, PatientCostData } from '../api';
```

2. 现有硬编码数据保留为初始 state（兜底演示）

3. 加 useEffect 拉取真实数据：
```tsx
const PERSONA_MAP: Record<string, string> = {
  r1: 'li_father', r2: 'li_mother', r3: 'li_wife', r4: 'li_main', r5: 'li_child',
};

// 组件内
const personaKey = PERSONA_MAP[residentId ?? ''] ?? residentId ?? 'li_father';
const [costData, setCostData] = useState<PatientCostData | null>(null);

useEffect(() => {
  getPatientCosts(personaKey).then(setCostData).catch(() => {});
}, [personaKey]);
```

4. 页面展示逻辑：`costData` 存在时用真实数据渲染费用总览和就诊记录列表，不存在时保留现有硬编码 UI。

**注意**：P12 接收的 props 是 `onNavigate` 没有 `residentId`。需要：
- 要么从 App.tsx 传入 residentId（推荐，参照 P11 的改法：`<ResidentCosts residentId={selectedResidentId} onNavigate={navigateTo} />`）
- 同时修改 P12 的 interface 加 `residentId?: string | null`

**验证**：
1. `cd backend && mvn compile -pl backend` 编译通过
2. `npx vite build --mode shanghai` 编译通过

---

## 任务 7：医生端 P13_ResidentMeds — 新建后端端点 + 前端对接

**文件（后端）**：同上 DoctorService + DoctorController
**文件（前端）**：`frontend/doctor/pages/P13_ResidentMeds.tsx` + `frontend/doctor/api.ts`

### 7a. 后端 — DoctorService 加 getPatientMeds

```java
public List<Map<String, Object>> getPatientMeds(String patientKey) {
    var meds = medicationRecordRepository.findByPersonaKeyOrderByStartDateDesc(patientKey);
    return meds.stream().map(m -> {
        Map<String, Object> vm = new LinkedHashMap<>();
        vm.put("id", m.getId());
        vm.put("drugName", m.getDrugName());
        vm.put("dosage", m.getDosage());
        vm.put("frequency", m.getFrequency());
        vm.put("startDate", m.getStartDate() != null ? m.getStartDate().toString() : null);
        vm.put("source", m.getSource());
        vm.put("category", m.getCategory());
        return vm;
    }).collect(Collectors.toList());
}
```

**注意**：
- 需要注入 `MedicationRecordRepository`（对应 `medication_records` 表）
- 如果没有 `findByPersonaKeyOrderByStartDateDesc`，需要加
- data.sql 已有 `medication_records` 种子数据

### 7b. 后端端点

```java
@GetMapping("/patients/{key}/medications")
public ApiResponse<List<Map<String, Object>>> getPatientMeds(@PathVariable String key) {
    return ApiResponse.ok(doctorService.getPatientMeds(key));
}
```

### 7c. 前端 api.ts

```typescript
export interface PatientMedication {
  id: number;
  drugName: string;
  dosage: string;
  frequency: string;
  startDate: string;
  source: string;
  category: string;
}

export async function getPatientMeds(key: string): Promise<PatientMedication[]> {
  return req<PatientMedication[]>(`/doctor/patients/${key}/medications`);
}
```

### 7d. P13_ResidentMeds 对接

与 P12 相同模式：加 PERSONA_MAP + useState + useEffect，API 成功时渲染真实用药列表，失败时保留现有 3 条硬编码用药。

**同样需要**从 App.tsx 传入 residentId prop。修改 App.tsx L238：
```tsx
case PageId.RESIDENT_MEDS: return <ResidentMeds residentId={selectedResidentId} onNavigate={navigateTo} />;
```

**验证**：同任务 6

---

## 任务 8：App.tsx 传 residentId 给 P12/P13

**文件**：`frontend/doctor/App.tsx`

**改法**（2 行）：

L237（RESIDENT_COSTS）：
```tsx
// 改前
case PageId.RESIDENT_COSTS: return <ResidentCosts onNavigate={navigateTo} />;
// 改后
case PageId.RESIDENT_COSTS: return <ResidentCosts residentId={selectedResidentId} onNavigate={navigateTo} />;
```

L238（RESIDENT_MEDS）：
```tsx
// 改前
case PageId.RESIDENT_MEDS: return <ResidentMeds onNavigate={navigateTo} />;
// 改后
case PageId.RESIDENT_MEDS: return <ResidentMeds residentId={selectedResidentId} onNavigate={navigateTo} />;
```

---

## 执行顺序（依赖感知）

```
任务 8 (App.tsx props)      ← 任务 6/7 依赖
任务 1 (P3 TaskDetail)      ← 无依赖
任务 2 (P6 ResidentProfile) ← 无依赖
任务 3 (P5 ResidentList)    ← 无依赖，可能不需要改
任务 4 (BloodPressurePage)  ← 无依赖，可能不需要改
任务 5 (BloodGlucosePage)   ← 无依赖，可能不需要改
任务 6 (P12 Costs)          ← 依赖任务 8 + 后端新端点
任务 7 (P13 Meds)           ← 依赖任务 8 + 后端新端点
```

**建议执行顺序**：8 → 1 → 2 → 3 → 4 → 5 → 6 → 7

---

## 涉及的全部文件

### 前端（改）
| 文件 | 任务 | 操作 |
|------|------|------|
| `frontend/doctor/App.tsx` | 8 | 改 2 行 — P12/P13 传 residentId |
| `frontend/doctor/pages/P3_TaskDetail.tsx` | 1 | 加 API 调用 + state |
| `frontend/doctor/pages/P6_ResidentProfile.tsx` | 2 | 加 API 调用 + state |
| `frontend/doctor/pages/P5_ResidentList.tsx` | 3 | 确认/优化 fallback |
| `frontend/doctor/pages/P12_ResidentCosts.tsx` | 6 | 加 API 调用 + state |
| `frontend/doctor/pages/P13_ResidentMeds.tsx` | 7 | 加 API 调用 + state |
| `frontend/doctor/api.ts` | 6,7 | 加 getPatientCosts, getPatientMeds |
| `frontend/components/subpages/BloodPressurePage.tsx` | 4 | 确认 fallback 逻辑 |
| `frontend/components/subpages/BloodGlucosePage.tsx` | 5 | 确认 fallback 逻辑 |

### 后端（改）
| 文件 | 任务 | 操作 |
|------|------|------|
| `backend/.../followup/DoctorService.java` | 6,7 | 加 getPatientCosts, getPatientMeds |
| `backend/.../followup/DoctorController.java` | 6,7 | 加 2 个 GET 端点 |

### 后端（可能需要改）
| 文件 | 条件 |
|------|------|
| `MedicalVisitRecordRepository.java` | 如果没有 findByPersonaKeyOrderByVisitDateDesc 方法 |
| `MedicationRecordRepository.java` | 如果没有 findByPersonaKeyOrderByStartDateDesc 方法 |

---

## 验收标准

| # | 验证 |
|---|------|
| 1 | `npx vite build --mode shanghai` 编译通过（0 TS error） |
| 2 | `cd backend && mvn compile` 编译通过 |
| 3 | P3 打开后显示真实任务标题和状态（如果 followup_tasks 表有数据） |
| 4 | P6 打开后"本周待办"显示真实任务卡片 |
| 5 | P6 打开后用药/费用 subtitle 显示真实疾病名（如"高血压、脑卒中相关用药"） |
| 6 | P12 打开后显示真实就诊记录（来自 medical_visit_records 种子） |
| 7 | P13 打开后显示真实用药列表（来自 medication_records 种子） |
| 8 | 所有页面在后端未启动时仍显示 MOCK 数据（演示兜底） |
