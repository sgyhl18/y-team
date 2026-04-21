# CARE GAP 引擎设计文档

**日期：** 2026-03-02
**状态：** 已批准，待实现
**方案：** C — 前后端并行开发，按文档全量重建

---

## 背景

GRYBY 平台现有 CARE GAP 功能仅有基础 UI 框架（MedCareGapPage、MedRulesPage），缺乏真实规则引擎支撑。本次按《CARE GAP规则引擎.docx》完整重建：25条规则、13个阈值 profile、35个字段映射、完整状态机。

---

## 整体架构

```
┌─────────────────────────────────────────────────────┐
│                   Frontend (Admin)                   │
│                                                      │
│  MedRulesPage ──── 规则编辑器（完整 GapDef 5-tab）    │
│  MedCareGapPage ── 看板（实例列表 + 状态机操作）       │
│         │                                            │
│    admin/api.ts（TypeScript 接口契约）                │
└─────────────────────┬───────────────────────────────┘
                      │ HTTP
┌─────────────────────▼───────────────────────────────┐
│                  Backend (Spring Boot)               │
│                                                      │
│  /admin/caregap/defs       ← GapDef CRUD            │
│  /admin/caregap/instances  ← 实例查询 + 状态操作      │
│  /admin/caregap/profiles   ← 阈值 profile 管理        │
│  /admin/caregap/evaluate   ← 触发规则评估（手动）      │
│  /admin/caregap/summary    ← 看板聚合数据             │
│                                                      │
│  GapEvaluationService  ← 引擎核心（25条规则）         │
│  GapStateService       ← 状态机（DUE/OVERDUE/etc）   │
└─────────────────────┬───────────────────────────────┘
                      │ JPA
┌─────────────────────▼───────────────────────────────┐
│                    Database (MySQL)                  │
│                                                      │
│  care_gap_defs                (25条规则定义)          │
│  care_gap_threshold_profiles  (13个阈值 profile)      │
│  care_gap_field_mappings      (35个字段映射)          │
│  care_gap_instances           (已有V21，扩展字段)     │
└─────────────────────────────────────────────────────┘
```

---

## 数据模型

### 新增表（Flyway V24）

```sql
-- 规则定义
CREATE TABLE care_gap_defs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  gap_code VARCHAR(64) NOT NULL UNIQUE,
  gap_name VARCHAR(128) NOT NULL,
  gap_type ENUM('PROCESS','SCREENING','OUTCOME','CLOSURE') NOT NULL,
  disease_category ENUM('HTN','DM','COMBO') NOT NULL,
  schedule_mode ENUM('ROLLING','CALENDAR','EVENT_TRIGGERED') NOT NULL,
  schedule_json TEXT,
  eligibility_json TEXT,
  close_conditions_json TEXT,
  auto_actions_json TEXT,
  kpi_contribution DECIMAL(3,2) DEFAULT 1.0,
  threshold_profile_code VARCHAR(64),
  enabled BOOLEAN DEFAULT TRUE,
  version INT DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 阈值 profile
CREATE TABLE care_gap_threshold_profiles (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  profile_code VARCHAR(64) NOT NULL UNIQUE,
  profile_name VARCHAR(128) NOT NULL,
  thresholds_json TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 字段映射
CREATE TABLE care_gap_field_mappings (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  field_key VARCHAR(64) NOT NULL UNIQUE,
  source_type ENUM('LIS','FORM','UPLOAD','MANUAL') NOT NULL,
  display_name VARCHAR(128) NOT NULL,
  unit VARCHAR(32),
  description TEXT
);
```

### 扩展已有表（Flyway V25）

```sql
ALTER TABLE care_gap_instances
  ADD COLUMN gap_code VARCHAR(64),
  ADD COLUMN anchor_date DATE,
  ADD COLUMN evidence_json TEXT,
  ADD COLUMN exempt_reason TEXT,
  ADD COLUMN exempt_by VARCHAR(64),
  ADD COLUMN closed_condition_key VARCHAR(64);
```

V25 同时 seed：25条规则定义 + 13个阈值 profile 初始数据。

---

## 规则体系（源自文档）

### 25条 GapDef 分布
- **HTN × 10**：BP_CTRL / BP_MEAS_Q3 / BP_MEAS_Q1 / ANTIHYP_REVIEW / ANTIHYP_ADHERENCE / LIFESTYLE_COUNSEL / DIET_ASSESS / SMOKE_SCREEN / RENAL_MONITOR / CARDIO_RISK_ASSESS
- **DM × 14**：HBA1C_CTRL / HBA1C_Q3 / HBA1C_Q1 / FPG_MEAS / INSULIN_REVIEW / DM_MED_ADHERENCE / FOOT_EXAM / EYE_EXAM / RENAL_FUNCTION / LDL_CTRL / BP_DM_CTRL / DIET_DM / EXERCISE_DM / DM_EDU
- **COMBO × 1**：COMBINED_CHRONIC_MGMT

### 状态机
```
NEW → DUE → OVERDUE → CLOSED
              ↓
           EXEMPT
```
- `DUE`：当前周期到期，需处理
- `OVERDUE`：超期未处理（dueDate + overdue_threshold_days）
- `CLOSED`：满足任一关闭条件
- `EXEMPT`：管理员手动豁免

### 关闭条件类型（MVP 实现）
| 类型 | 实现状态 |
|------|---------|
| WORK_ORDER_DONE | ✅ 精确实现 |
| FORM_FIELD_PRESENT | ✅ 精确实现 |
| LAB_RESULT_EXISTS | ✅ 精确实现 |
| DOC_UPLOADED | ✅ 精确实现 |
| THRESHOLD_MET | ✅ 精确实现 |
| REFERRAL_CLOSED | 简化（检查工单状态） |
| MANUAL_CLOSE | ✅ 精确实现 |

---

## 后端引擎设计

### 包结构
```
backend/src/main/java/.../domain/caregap/
  ├── entity/
  │   ├── CareGapDef.java
  │   ├── CareGapThresholdProfile.java
  │   ├── CareGapFieldMapping.java
  │   └── CareGapInstance.java (扩展已有)
  ├── repository/
  │   ├── CareGapDefRepository.java
  │   ├── CareGapThresholdProfileRepository.java
  │   └── CareGapFieldMappingRepository.java
  ├── service/
  │   ├── GapDefService.java
  │   ├── GapEvaluationService.java   ← 引擎核心
  │   ├── GapStateService.java        ← 状态机
  │   └── GapInstanceService.java
  ├── dto/
  │   ├── GapDefDto.java
  │   ├── GapInstanceDto.java
  │   ├── GapSummaryDto.java
  │   └── GapEvaluateRequest.java
  └── controller/
      └── AdminCareGapController.java
```

### REST API
```
GET  /admin/caregap/defs              规则列表
GET  /admin/caregap/defs/{code}       规则详情
PUT  /admin/caregap/defs/{code}       更新规则
GET  /admin/caregap/profiles          阈值 profile 列表
GET  /admin/caregap/instances         实例列表（?status=&gapCode=&team=）
POST /admin/caregap/instances/{id}/close    手动关闭
POST /admin/caregap/instances/{id}/exempt   豁免
POST /admin/caregap/instances/{id}/evidence 上传证据
POST /admin/caregap/evaluate          手动触发全量评估
GET  /admin/caregap/summary           看板聚合
```

### MVP 简化原则
- `evaluateEligibility`：支持 `age_range`、`diagnosis` 两类条件，其余返回 true
- `computeSchedule`：ROLLING 精确计算，CALENDAR/EVENT_TRIGGERED 简化为固定间隔
- `triggerAutoActions`：CREATE_WORK_ORDER 生成占位工单，其余类型 log

---

## 前端设计

### MedRulesPage 升级
现有 5-tab 编辑器结构保留，内容按文档精确化：
- **基本信息**：gap_code / gap_name / gap_type / disease_category / enabled
- **适用人群**：eligibility_json 可视化编辑（条件列表，支持 age_range / diagnosis / insurance_type）
- **频次配置**：schedule_mode 选择 + schedule_json（interval_days / anchor_event / overdue_threshold_days）
- **关闭条件**：close_conditions_json 列表（类型 + 参数，支持增删）
- **自动动作**：auto_actions_json（action_type + 触发条件 + 工单类型）
- **阈值关联**：threshold_profile_code 下拉选择（13个 profile）

新增功能：
- "触发评估"按钮 → POST /admin/caregap/evaluate
- 规则 enable/disable 开关
- 版本历史（展示 version 字段，rollback 简化）

### MedCareGapPage 升级
- **KPI 卡**：总实例数 / DUE / OVERDUE / 本月关闭率（来自 /admin/caregap/summary）
- **趋势图**：按 gapCode 分组的柱状图（Recharts，现有保留升级）
- **实例表**：新增 gapCode / anchorDate / closedConditionKey 列
- **状态操作**：关闭 / 豁免 / 上传证据 Modal（POST 真实 API）
- **筛选**：status + gapCode + team + disease_category

---

## 接口契约（TypeScript）

```typescript
// admin/api.ts 新增

export interface CareGapDef {
  id: number;
  gapCode: string;
  gapName: string;
  gapType: 'PROCESS' | 'SCREENING' | 'OUTCOME' | 'CLOSURE';
  diseaseCategory: 'HTN' | 'DM' | 'COMBO';
  scheduleMode: 'ROLLING' | 'CALENDAR' | 'EVENT_TRIGGERED';
  scheduleJson: string;          // JSON string
  eligibilityJson: string;       // JSON string
  closeConditionsJson: string;   // JSON string
  autoActionsJson: string;       // JSON string
  kpiContribution: number;
  thresholdProfileCode: string;
  enabled: boolean;
  version: number;
}

export interface CareGapInstance {
  id: number;
  residentId: string;
  residentName: string;
  gapCode: string;
  gapName: string;
  status: 'DUE' | 'OVERDUE' | 'CLOSED' | 'EXEMPT';
  dueDate: string;
  anchorDate: string;
  teamName: string;
  evidenceJson: string;
  exemptReason?: string;
  closedConditionKey?: string;
  closedAt?: string;
}

export interface CareGapSummary {
  total: number;
  due: number;
  overdue: number;
  closedThisMonth: number;
  closeRate: number;
  byGapCode: Array<{ gapCode: string; gapName: string; total: number; overdue: number; closed: number; }>;
}

export interface CareGapThresholdProfile {
  profileCode: string;
  profileName: string;
  thresholdsJson: string;
}
```

---

## 实现优先级

| 优先级 | 工作项 | 负责方 |
|--------|--------|--------|
| P0 | Flyway V24/V25（建表+seed数据） | 后端 |
| P0 | AdminCareGapController + 基础 CRUD | 后端 |
| P0 | admin/api.ts 接口契约定义 | 前端 |
| P1 | GapEvaluationService 核心 | 后端 |
| P1 | MedRulesPage 编辑器升级 | 前端 |
| P1 | MedCareGapPage 看板升级 | 前端 |
| P2 | GapStateService 状态机 | 后端 |
| P2 | 前后端联调 | 双端 |
