# CARE GAP 引擎实施计划

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 按《CARE GAP规则引擎.docx》完整重建 CARE GAP 引擎：后端25条规则 + 状态机 + REST API，前端完整规则编辑器 + 看板升级

**Architecture:** 前后端并行开发。后端 Spring Boot 新建 `domain/caregap/` 包，Flyway V24/V25 建表+seed，GapEvaluationService 实现引擎核心；前端 admin 升级 MedRulesPage + MedCareGapPage，api.ts 定义接口契约。

**Tech Stack:** Spring Boot 3 + JPA + MySQL 8 + Flyway（后端）；React 18 + TypeScript + Tailwind + Recharts（前端）

**Important paths:**
- Backend base package: `com.hgi.healtharchive`
- Server context: `/api/v1` → Controller `@RequestMapping("/admin/caregap")` → frontend path `/admin/caregap/...`
- Migrations: `backend/src/main/resources/db/migration/`
- Latest migration: V23. Next: V24, V25.
- Existing entity: `domain/med/CareGapInstance.java` + `care_gap_instances` table
- Frontend admin: `frontend/admin/`
- API contract: `frontend/admin/api.ts`

---

## ═══ BACKEND STREAM ═══

---

### Task 1: Flyway V24 — 创建 3 张新表

**Files:**
- Create: `backend/src/main/resources/db/migration/V24__caregap_engine_tables.sql`

**Step 1: 创建 SQL 文件**

```sql
-- =============================================================================
-- V24: CARE GAP 引擎核心表
-- =============================================================================

-- 规则定义（25条 GapDef）
CREATE TABLE care_gap_defs (
    id                      BIGINT AUTO_INCREMENT PRIMARY KEY,
    gap_code                VARCHAR(64)  NOT NULL UNIQUE COMMENT 'e.g. HTN_BP_CTRL',
    gap_name                VARCHAR(128) NOT NULL,
    gap_type                VARCHAR(20)  NOT NULL COMMENT 'PROCESS/SCREENING/OUTCOME/CLOSURE',
    disease_category        VARCHAR(20)  NOT NULL COMMENT 'HTN/DM/COMBO',
    schedule_mode           VARCHAR(30)  NOT NULL COMMENT 'ROLLING/CALENDAR/EVENT_TRIGGERED',
    schedule_json           TEXT         COMMENT '{"interval_days":90,"overdue_threshold_days":14}',
    eligibility_json        TEXT         COMMENT '[{"field":"age","op":"gte","value":18}]',
    close_conditions_json   TEXT         COMMENT '[{"type":"WORK_ORDER_DONE","work_order_type":"WO_FU_HTN"}]',
    auto_actions_json       TEXT         COMMENT '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER"}]',
    kpi_contribution        DECIMAL(3,2) NOT NULL DEFAULT 1.00,
    threshold_profile_code  VARCHAR(64)  COMMENT 'FK to care_gap_threshold_profiles.profile_code',
    enabled                 BOOLEAN      NOT NULL DEFAULT TRUE,
    version                 INT          NOT NULL DEFAULT 1,
    created_at              TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    updated_at              TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 阈值 profile（13个）
CREATE TABLE care_gap_threshold_profiles (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    profile_code    VARCHAR(64)  NOT NULL UNIQUE,
    profile_name    VARCHAR(128) NOT NULL,
    thresholds_json TEXT         NOT NULL COMMENT '{"systolic_target":130,"diastolic_target":80}',
    created_at      TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

-- 字段映射（35个）
CREATE TABLE care_gap_field_mappings (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    field_key    VARCHAR(64)  NOT NULL UNIQUE,
    source_type  VARCHAR(20)  NOT NULL COMMENT 'LIS/FORM/UPLOAD/MANUAL',
    display_name VARCHAR(128) NOT NULL,
    unit         VARCHAR(32),
    description  TEXT
);
```

**Step 2: 验证文件已创建**

```bash
ls backend/src/main/resources/db/migration/V24*
```
预期输出：`V24__caregap_engine_tables.sql`

**Step 3: 启动后端确认迁移成功**

```bash
cd backend && ~/LAB/apache-maven-3.9.9/bin/mvn spring-boot:run -q 2>&1 | grep -E "V24|error|Error" | head -20
```
预期：看到 `V24__caregap_engine_tables.sql` migrated successfully，无 error。

**Step 4: 停止后端（Ctrl+C），commit**

```bash
git add backend/src/main/resources/db/migration/V24__caregap_engine_tables.sql
git commit -m "feat(backend): add V24 care gap engine tables"
```

---

### Task 2: Flyway V25 — 扩展实例表 + Seed 数据

**Files:**
- Create: `backend/src/main/resources/db/migration/V25__caregap_seed_and_alter.sql`

**Step 1: 创建 V25 SQL 文件**

```sql
-- =============================================================================
-- V25: 扩展 care_gap_instances + seed 25 规则 + 13 阈值 profile + 35 字段映射
-- =============================================================================

-- 1. 扩展现有 care_gap_instances 表
ALTER TABLE care_gap_instances
    ADD COLUMN anchor_date          DATE        COMMENT '计划锚点日期',
    ADD COLUMN evidence_json        TEXT        COMMENT '上传证据列表 JSON',
    ADD COLUMN exempt_reason        VARCHAR(255) COMMENT '豁免原因',
    ADD COLUMN exempt_by            VARCHAR(64) COMMENT '豁免操作人',
    ADD COLUMN closed_condition_key VARCHAR(64) COMMENT '触发关闭的条件 key',
    ADD COLUMN team_name            VARCHAR(100) COMMENT '负责团队';

-- 更新现有 status 值对齐新状态机
UPDATE care_gap_instances SET status = 'DUE'    WHERE status = 'normal';
UPDATE care_gap_instances SET status = 'OVERDUE' WHERE status = 'overdue';
UPDATE care_gap_instances SET status = 'CLOSED'  WHERE status = 'closed';

-- 2. Seed 13 个阈值 Profile
INSERT INTO care_gap_threshold_profiles (profile_code, profile_name, thresholds_json) VALUES
('BP_CONTROL_DEFAULT',     '血压控制-标准',     '{"systolic_target":130,"diastolic_target":80,"unit":"mmHg"}'),
('BP_CONTROL_ELDERLY',     '血压控制-老年',     '{"systolic_target":140,"diastolic_target":90,"unit":"mmHg"}'),
('BP_CONTROL_DM',          '血压控制-糖尿病',   '{"systolic_target":130,"diastolic_target":80,"unit":"mmHg"}'),
('DM_HBA1C_STANDARD',      '糖化血红蛋白-标准', '{"hba1c_target":7.0,"unit":"%"}'),
('DM_HBA1C_ELDERLY',       '糖化血红蛋白-老年', '{"hba1c_target":8.0,"unit":"%"}'),
('DM_HBA1C_STRICT',        '糖化血红蛋白-严格', '{"hba1c_target":6.5,"unit":"%"}'),
('DM_FPG_STANDARD',        '空腹血糖-标准',     '{"fpg_target_min":4.4,"fpg_target_max":7.0,"unit":"mmol/L"}'),
('DM_LDL_STANDARD',        'LDL胆固醇-标准',   '{"ldl_target":1.8,"unit":"mmol/L"}'),
('DM_LDL_HIGH_RISK',       'LDL胆固醇-高危',   '{"ldl_target":1.4,"unit":"mmol/L"}'),
('RENAL_GFR_MONITOR',      '肾功能GFR监测',    '{"gfr_threshold":60,"creatinine_threshold_male":104,"creatinine_threshold_female":84,"unit":"mL/min/1.73m2"}'),
('BMI_STANDARD',           'BMI标准范围',       '{"bmi_min":18.5,"bmi_max":24.0,"unit":"kg/m2"}'),
('SMOKING_CESSATION',      '戒烟评估',          '{"target":"cessation","assessment_tool":"Fagerstrom"}'),
('FOOT_EXAM_STANDARD',     '足部检查标准',      '{"monofilament_sites":10,"minimum_pass":8}');

-- 3. Seed 35 个字段映射
INSERT INTO care_gap_field_mappings (field_key, source_type, display_name, unit, description) VALUES
('last_bp_systolic',    'LIS',    '最近收缩压',     'mmHg',       '最近一次血压记录的收缩压值'),
('last_bp_diastolic',   'LIS',    '最近舒张压',     'mmHg',       '最近一次血压记录的舒张压值'),
('last_bp_date',        'LIS',    '最近血压日期',   NULL,         '最近一次血压测量日期'),
('last_hba1c',          'LIS',    '最近糖化血红蛋白','%',          '最近一次HbA1c检测值'),
('last_hba1c_date',     'LIS',    'HbA1c检测日期', NULL,         '最近一次HbA1c检测日期'),
('last_fpg',            'LIS',    '最近空腹血糖',   'mmol/L',     '最近一次空腹血糖值'),
('last_fpg_date',       'LIS',    '空腹血糖日期',   NULL,         '最近一次空腹血糖测量日期'),
('last_ldl',            'LIS',    '最近LDL胆固醇',  'mmol/L',     '最近一次LDL-C检测值'),
('last_ldl_date',       'LIS',    'LDL检测日期',   NULL,         '最近一次LDL-C检测日期'),
('last_creatinine',     'LIS',    '最近肌酐',       'μmol/L',    '最近一次肌酐检测值'),
('last_gfr',            'LIS',    '估算GFR',        'mL/min',     'eGFR估算值'),
('last_urine_acr',      'LIS',    '尿白蛋白/肌酐比','mg/g',       '最近一次尿ACR值'),
('foot_exam_date',      'FORM',   '足部检查日期',   NULL,         '最近一次足部检查完成日期'),
('eye_exam_date',       'FORM',   '眼底检查日期',   NULL,         '最近一次眼底检查完成日期'),
('smoking_status',      'FORM',   '吸烟状态',       NULL,         'never/former/current'),
('smoking_counsel_date','FORM',   '戒烟宣教日期',   NULL,         '最近一次戒烟宣教日期'),
('diet_assess_date',    'FORM',   '饮食评估日期',   NULL,         '最近一次饮食评估日期'),
('exercise_counsel_date','FORM',  '运动宣教日期',   NULL,         '最近一次运动宣教日期'),
('lifestyle_counsel_date','FORM', '生活方式宣教日期',NULL,        '最近一次综合生活方式宣教日期'),
('dm_edu_date',         'FORM',   '糖尿病教育日期', NULL,         '最近一次糖尿病自我管理教育日期'),
('med_review_date',     'FORM',   '用药复查日期',   NULL,         '最近一次用药复查日期'),
('insulin_review_date', 'FORM',   '胰岛素方案复查', NULL,         '最近一次胰岛素方案审核日期'),
('cardio_risk_date',    'FORM',   '心血管风险评估', NULL,         '最近一次心血管风险综合评估日期'),
('combined_visit_date', 'FORM',   '综合随访日期',   NULL,         '最近一次高血压+糖尿病综合随访日期'),
('antihyp_adherence',   'FORM',   '降压药依从性',   NULL,         'good/fair/poor'),
('dm_med_adherence',    'FORM',   '降糖药依从性',   NULL,         'good/fair/poor'),
('last_antihyp_meds',   'MANUAL', '当前降压药列表', NULL,         '当前使用的降压药物名称列表'),
('last_dm_meds',        'MANUAL', '当前降糖药列表', NULL,         '当前使用的降糖药物名称列表'),
('bp_measure_q3_done',  'FORM',   '季度血压测量完成',NULL,        '本季度是否完成血压测量'),
('bp_measure_q1_done',  'FORM',   '年度血压测量完成',NULL,        '本年度是否完成年度血压评估'),
('renal_monitor_date',  'LIS',    '肾功能监测日期', NULL,         '最近一次肾功能全套检测日期'),
('lab_recall_done',     'FORM',   '检验召回完成',   NULL,         '是否完成检验召回任务'),
('referral_status',     'MANUAL', '转诊状态',       NULL,         'pending/accepted/closed'),
('doc_upload_date',     'UPLOAD', '文件上传日期',   NULL,         '最近一次证明文件上传日期'),
('bmi_value',           'FORM',   'BMI值',          'kg/m2',      '最近一次BMI测量值');

-- 4. Seed 25 条规则定义
-- HTN × 10
INSERT INTO care_gap_defs (gap_code, gap_name, gap_type, disease_category, schedule_mode, schedule_json, eligibility_json, close_conditions_json, auto_actions_json, kpi_contribution, threshold_profile_code) VALUES
('HTN_BP_CTRL',       '血压达标管理',         'OUTCOME',   'HTN', 'ROLLING',
 '{"interval_days":90,"overdue_threshold_days":14}',
 '[{"field":"diagnosis","op":"contains","value":"HTN"}]',
 '[{"type":"THRESHOLD_MET","field":"last_bp_systolic","threshold_profile":"BP_CONTROL_DEFAULT"},{"type":"MANUAL_CLOSE"}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_HTN"}]',
 1.5, 'BP_CONTROL_DEFAULT'),

('HTN_BP_MEAS_Q3',    '季度血压测量',         'PROCESS',   'HTN', 'CALENDAR',
 '{"period":"QUARTER","overdue_threshold_days":7}',
 '[{"field":"diagnosis","op":"contains","value":"HTN"}]',
 '[{"type":"FORM_FIELD_PRESENT","field":"bp_measure_q3_done"},{"type":"LAB_RESULT_EXISTS","field":"last_bp_systolic","within_days":90}]',
 '[{"trigger":"DUE","action":"REMIND"},{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_HTN"}]',
 1.0, NULL),

('HTN_BP_MEAS_Q1',    '年度血压综合评估',     'SCREENING', 'HTN', 'CALENDAR',
 '{"period":"YEAR","overdue_threshold_days":30}',
 '[{"field":"diagnosis","op":"contains","value":"HTN"}]',
 '[{"type":"FORM_FIELD_PRESENT","field":"bp_measure_q1_done"},{"type":"WORK_ORDER_DONE","work_order_type":"WO_FU_HTN"}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_HTN"}]',
 1.0, NULL),

('HTN_ANTIHYP_REVIEW','降压方案审查',         'PROCESS',   'HTN', 'ROLLING',
 '{"interval_days":180,"overdue_threshold_days":21}',
 '[{"field":"diagnosis","op":"contains","value":"HTN"},{"field":"last_antihyp_meds","op":"not_empty"}]',
 '[{"type":"FORM_FIELD_PRESENT","field":"med_review_date","within_days":180},{"type":"WORK_ORDER_DONE","work_order_type":"WO_MED_REVIEW"}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_MED_REVIEW"}]',
 1.0, NULL),

('HTN_ANTIHYP_ADHERE','降压药依从性评估',     'PROCESS',   'HTN', 'ROLLING',
 '{"interval_days":90,"overdue_threshold_days":14}',
 '[{"field":"diagnosis","op":"contains","value":"HTN"},{"field":"last_antihyp_meds","op":"not_empty"}]',
 '[{"type":"FORM_FIELD_PRESENT","field":"antihyp_adherence","within_days":90}]',
 '[{"trigger":"OVERDUE","action":"REMIND"}]',
 0.8, NULL),

('HTN_LIFESTYLE',     '生活方式干预宣教',     'PROCESS',   'HTN', 'ROLLING',
 '{"interval_days":180,"overdue_threshold_days":30}',
 '[{"field":"diagnosis","op":"contains","value":"HTN"}]',
 '[{"type":"FORM_FIELD_PRESENT","field":"lifestyle_counsel_date","within_days":180},{"type":"WORK_ORDER_DONE","work_order_type":"WO_EDU"}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_EDU"}]',
 0.8, NULL),

('HTN_DIET_ASSESS',   '饮食评估',             'SCREENING', 'HTN', 'ROLLING',
 '{"interval_days":365,"overdue_threshold_days":30}',
 '[{"field":"diagnosis","op":"contains","value":"HTN"}]',
 '[{"type":"FORM_FIELD_PRESENT","field":"diet_assess_date","within_days":365}]',
 '[{"trigger":"OVERDUE","action":"REMIND"}]',
 0.6, NULL),

('HTN_SMOKE_SCREEN',  '吸烟状态筛查',         'SCREENING', 'HTN', 'ROLLING',
 '{"interval_days":365,"overdue_threshold_days":30}',
 '[{"field":"diagnosis","op":"contains","value":"HTN"}]',
 '[{"type":"FORM_FIELD_PRESENT","field":"smoking_status","within_days":365},{"type":"FORM_FIELD_PRESENT","field":"smoking_counsel_date","within_days":365}]',
 '[{"trigger":"OVERDUE","action":"REMIND"}]',
 0.6, NULL),

('HTN_RENAL_MONITOR', '肾功能监测',           'SCREENING', 'HTN', 'ROLLING',
 '{"interval_days":365,"overdue_threshold_days":30}',
 '[{"field":"diagnosis","op":"contains","value":"HTN"}]',
 '[{"type":"LAB_RESULT_EXISTS","field":"last_creatinine","within_days":365},{"type":"LAB_RESULT_EXISTS","field":"last_urine_acr","within_days":365}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_LAB_RECALL"}]',
 1.0, 'RENAL_GFR_MONITOR'),

('HTN_CARDIO_RISK',   '心血管风险综合评估',   'SCREENING', 'HTN', 'ROLLING',
 '{"interval_days":365,"overdue_threshold_days":30}',
 '[{"field":"diagnosis","op":"contains","value":"HTN"},{"field":"age","op":"gte","value":40}]',
 '[{"type":"FORM_FIELD_PRESENT","field":"cardio_risk_date","within_days":365}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_HTN"}]',
 1.0, NULL),

-- DM × 14
('DM_HBA1C_CTRL',     '糖化血红蛋白达标',     'OUTCOME',   'DM', 'ROLLING',
 '{"interval_days":90,"overdue_threshold_days":14}',
 '[{"field":"diagnosis","op":"contains","value":"DM"}]',
 '[{"type":"THRESHOLD_MET","field":"last_hba1c","threshold_profile":"DM_HBA1C_STANDARD"},{"type":"MANUAL_CLOSE"}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_DM"}]',
 1.5, 'DM_HBA1C_STANDARD'),

('DM_HBA1C_Q3',       '季度糖化血红蛋白检测', 'SCREENING', 'DM', 'CALENDAR',
 '{"period":"QUARTER","overdue_threshold_days":14}',
 '[{"field":"diagnosis","op":"contains","value":"DM"}]',
 '[{"type":"LAB_RESULT_EXISTS","field":"last_hba1c","within_days":90}]',
 '[{"trigger":"DUE","action":"REMIND"},{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_LAB_RECALL"}]',
 1.0, NULL),

('DM_HBA1C_Q1',       '年度HbA1c综合评估',    'SCREENING', 'DM', 'CALENDAR',
 '{"period":"YEAR","overdue_threshold_days":30}',
 '[{"field":"diagnosis","op":"contains","value":"DM"}]',
 '[{"type":"LAB_RESULT_EXISTS","field":"last_hba1c","within_days":365}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_DM"}]',
 1.0, NULL),

('DM_FPG_MEAS',       '空腹血糖监测',         'PROCESS',   'DM', 'ROLLING',
 '{"interval_days":30,"overdue_threshold_days":7}',
 '[{"field":"diagnosis","op":"contains","value":"DM"}]',
 '[{"type":"LAB_RESULT_EXISTS","field":"last_fpg","within_days":30},{"type":"FORM_FIELD_PRESENT","field":"last_fpg_date","within_days":30}]',
 '[{"trigger":"OVERDUE","action":"REMIND"}]',
 0.8, 'DM_FPG_STANDARD'),

('DM_INSULIN_REVIEW', '胰岛素方案复查',        'PROCESS',   'DM', 'ROLLING',
 '{"interval_days":90,"overdue_threshold_days":14}',
 '[{"field":"diagnosis","op":"contains","value":"DM"},{"field":"last_dm_meds","op":"contains","value":"胰岛素"}]',
 '[{"type":"FORM_FIELD_PRESENT","field":"insulin_review_date","within_days":90},{"type":"WORK_ORDER_DONE","work_order_type":"WO_MED_REVIEW"}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_MED_REVIEW"}]',
 1.0, NULL),

('DM_MED_ADHERE',     '降糖药依从性评估',     'PROCESS',   'DM', 'ROLLING',
 '{"interval_days":90,"overdue_threshold_days":14}',
 '[{"field":"diagnosis","op":"contains","value":"DM"},{"field":"last_dm_meds","op":"not_empty"}]',
 '[{"type":"FORM_FIELD_PRESENT","field":"dm_med_adherence","within_days":90}]',
 '[{"trigger":"OVERDUE","action":"REMIND"}]',
 0.8, NULL),

('DM_FOOT_EXAM',      '足部检查',             'SCREENING', 'DM', 'ROLLING',
 '{"interval_days":365,"overdue_threshold_days":30}',
 '[{"field":"diagnosis","op":"contains","value":"DM"}]',
 '[{"type":"FORM_FIELD_PRESENT","field":"foot_exam_date","within_days":365}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_DM"}]',
 1.0, 'FOOT_EXAM_STANDARD'),

('DM_EYE_EXAM',       '眼底检查',             'SCREENING', 'DM', 'ROLLING',
 '{"interval_days":365,"overdue_threshold_days":30}',
 '[{"field":"diagnosis","op":"contains","value":"DM"}]',
 '[{"type":"FORM_FIELD_PRESENT","field":"eye_exam_date","within_days":365},{"type":"DOC_UPLOADED","doc_type":"eye_exam_report"}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_DM"}]',
 1.0, NULL),

('DM_RENAL_FUNC',     '肾功能检测',           'SCREENING', 'DM', 'ROLLING',
 '{"interval_days":365,"overdue_threshold_days":30}',
 '[{"field":"diagnosis","op":"contains","value":"DM"}]',
 '[{"type":"LAB_RESULT_EXISTS","field":"last_creatinine","within_days":365},{"type":"LAB_RESULT_EXISTS","field":"last_urine_acr","within_days":365}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_LAB_RECALL"}]',
 1.0, 'RENAL_GFR_MONITOR'),

('DM_LDL_CTRL',       'LDL胆固醇达标',        'OUTCOME',   'DM', 'ROLLING',
 '{"interval_days":180,"overdue_threshold_days":21}',
 '[{"field":"diagnosis","op":"contains","value":"DM"}]',
 '[{"type":"THRESHOLD_MET","field":"last_ldl","threshold_profile":"DM_LDL_STANDARD"},{"type":"MANUAL_CLOSE"}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_DM"}]',
 1.2, 'DM_LDL_STANDARD'),

('DM_BP_CTRL',        '糖尿病血压达标',        'OUTCOME',   'DM', 'ROLLING',
 '{"interval_days":90,"overdue_threshold_days":14}',
 '[{"field":"diagnosis","op":"contains","value":"DM"}]',
 '[{"type":"THRESHOLD_MET","field":"last_bp_systolic","threshold_profile":"BP_CONTROL_DM"},{"type":"MANUAL_CLOSE"}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_DM"}]',
 1.2, 'BP_CONTROL_DM'),

('DM_DIET_COUNSEL',   '糖尿病饮食宣教',        'PROCESS',   'DM', 'ROLLING',
 '{"interval_days":180,"overdue_threshold_days":30}',
 '[{"field":"diagnosis","op":"contains","value":"DM"}]',
 '[{"type":"FORM_FIELD_PRESENT","field":"diet_assess_date","within_days":180},{"type":"WORK_ORDER_DONE","work_order_type":"WO_EDU"}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_EDU"}]',
 0.8, NULL),

('DM_EXERCISE',       '运动处方执行',          'PROCESS',   'DM', 'ROLLING',
 '{"interval_days":90,"overdue_threshold_days":14}',
 '[{"field":"diagnosis","op":"contains","value":"DM"}]',
 '[{"type":"FORM_FIELD_PRESENT","field":"exercise_counsel_date","within_days":90}]',
 '[{"trigger":"OVERDUE","action":"REMIND"}]',
 0.6, NULL),

('DM_EDU',            '糖尿病自我管理教育',    'CLOSURE',   'DM', 'ROLLING',
 '{"interval_days":365,"overdue_threshold_days":30}',
 '[{"field":"diagnosis","op":"contains","value":"DM"}]',
 '[{"type":"FORM_FIELD_PRESENT","field":"dm_edu_date","within_days":365},{"type":"WORK_ORDER_DONE","work_order_type":"WO_EDU"}]',
 '[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_EDU"}]',
 1.0, NULL),

-- COMBO × 1
('COMBO_CHRONIC_MGMT','高血压+糖尿病综合管理', 'PROCESS',  'COMBO', 'ROLLING',
 '{"interval_days":90,"overdue_threshold_days":14,"closes_gap_codes":["HTN_BP_MEAS_Q3","DM_FPG_MEAS"]}',
 '[{"field":"diagnosis","op":"contains","value":"HTN"},{"field":"diagnosis","op":"contains","value":"DM"}]',
 '[{"type":"WORK_ORDER_DONE","work_order_type":"WO_FU_COMBINED"},{"type":"MANUAL_CLOSE"}]',
 '[{"trigger":"DUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_COMBINED"}]',
 2.0, NULL);
```

**Step 2: 启动后端验证 V25 成功**

```bash
cd backend && ~/LAB/apache-maven-3.9.9/bin/mvn spring-boot:run -q 2>&1 | grep -E "V25|error|Error" | head -20
```
预期：V25 migrated successfully。

**Step 3: 停止后端，commit**

```bash
git add backend/src/main/resources/db/migration/V25__caregap_seed_and_alter.sql
git commit -m "feat(backend): V25 seed 25 gap rules, 13 profiles, 35 field mappings"
```

---

### Task 3: 后端实体类 + Repository

**Files:**
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/caregap/CareGapDef.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/caregap/CareGapThresholdProfile.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/caregap/CareGapFieldMapping.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/caregap/CareGapDefRepository.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/caregap/CareGapThresholdProfileRepository.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/caregap/CareGapFieldMappingRepository.java`
- Modify: `backend/src/main/java/com/hgi/healtharchive/domain/med/CareGapInstance.java`

**Step 1: 创建 CareGapDef.java**

```java
package com.hgi.healtharchive.domain.caregap;

import jakarta.persistence.*;
import lombok.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "care_gap_defs")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class CareGapDef {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "gap_code", nullable = false, unique = true, length = 64)
    private String gapCode;

    @Column(name = "gap_name", nullable = false, length = 128)
    private String gapName;

    @Column(name = "gap_type", nullable = false, length = 20)
    private String gapType;

    @Column(name = "disease_category", nullable = false, length = 20)
    private String diseaseCategory;

    @Column(name = "schedule_mode", nullable = false, length = 30)
    private String scheduleMode;

    @Column(name = "schedule_json", columnDefinition = "TEXT")
    private String scheduleJson;

    @Column(name = "eligibility_json", columnDefinition = "TEXT")
    private String eligibilityJson;

    @Column(name = "close_conditions_json", columnDefinition = "TEXT")
    private String closeConditionsJson;

    @Column(name = "auto_actions_json", columnDefinition = "TEXT")
    private String autoActionsJson;

    @Column(name = "kpi_contribution", precision = 3, scale = 2)
    private BigDecimal kpiContribution;

    @Column(name = "threshold_profile_code", length = 64)
    private String thresholdProfileCode;

    @Column(name = "enabled")
    private Boolean enabled;

    @Column(name = "version")
    private Integer version;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @PrePersist void onCreate() { createdAt = updatedAt = LocalDateTime.now(); }
    @PreUpdate  void onUpdate() { updatedAt = LocalDateTime.now(); }
}
```

**Step 2: 创建 CareGapThresholdProfile.java**

```java
package com.hgi.healtharchive.domain.caregap;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "care_gap_threshold_profiles")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class CareGapThresholdProfile {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "profile_code", nullable = false, unique = true, length = 64)
    private String profileCode;

    @Column(name = "profile_name", nullable = false, length = 128)
    private String profileName;

    @Column(name = "thresholds_json", columnDefinition = "TEXT", nullable = false)
    private String thresholdsJson;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @PrePersist void onCreate() { createdAt = LocalDateTime.now(); }
}
```

**Step 3: 创建 CareGapFieldMapping.java**

```java
package com.hgi.healtharchive.domain.caregap;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "care_gap_field_mappings")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class CareGapFieldMapping {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "field_key", nullable = false, unique = true, length = 64)
    private String fieldKey;

    @Column(name = "source_type", nullable = false, length = 20)
    private String sourceType;

    @Column(name = "display_name", nullable = false, length = 128)
    private String displayName;

    @Column(name = "unit", length = 32)
    private String unit;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;
}
```

**Step 4: 创建 3 个 Repository**

```java
// CareGapDefRepository.java
package com.hgi.healtharchive.domain.caregap;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface CareGapDefRepository extends JpaRepository<CareGapDef, Long> {
    List<CareGapDef> findByEnabledTrueOrderByDiseaseCategoryAscGapCodeAsc();
    List<CareGapDef> findByDiseaseCategoryOrderByGapCode(String diseaseCategory);
    Optional<CareGapDef> findByGapCode(String gapCode);
}

// CareGapThresholdProfileRepository.java
package com.hgi.healtharchive.domain.caregap;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
public interface CareGapThresholdProfileRepository extends JpaRepository<CareGapThresholdProfile, Long> {
    Optional<CareGapThresholdProfile> findByProfileCode(String profileCode);
}

// CareGapFieldMappingRepository.java
package com.hgi.healtharchive.domain.caregap;
import org.springframework.data.jpa.repository.JpaRepository;
public interface CareGapFieldMappingRepository extends JpaRepository<CareGapFieldMapping, Long> {}
```

**Step 5: 扩展现有 CareGapInstance.java**（在现有字段后追加）

```java
// 在 domain/med/CareGapInstance.java 中，在 updatedAt 字段后追加：

    @Column(name = "anchor_date")
    private LocalDate anchorDate;

    @Column(name = "evidence_json", columnDefinition = "TEXT")
    private String evidenceJson;

    @Column(name = "exempt_reason", length = 255)
    private String exemptReason;

    @Column(name = "exempt_by", length = 64)
    private String exemptBy;

    @Column(name = "closed_condition_key", length = 64)
    private String closedConditionKey;

    @Column(name = "team_name", length = 100)
    private String teamName;
```

**Step 6: 启动后端确认无编译错误**

```bash
cd backend && ~/LAB/apache-maven-3.9.9/bin/mvn compile -q 2>&1 | grep -E "ERROR|error:" | head -20
```
预期：无输出（0错误）。

**Step 7: Commit**

```bash
git add backend/src/main/java/com/hgi/healtharchive/domain/caregap/
git add backend/src/main/java/com/hgi/healtharchive/domain/med/CareGapInstance.java
git commit -m "feat(backend): add CareGapDef/Profile/FieldMapping entities and repos"
```

---

### Task 4: DTOs + AdminCareGapController 基础端点

**Files:**
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/caregap/CareGapDefDto.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/caregap/CareGapThresholdProfileDto.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/caregap/CareGapFieldMappingDto.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/caregap/CareGapInstanceDto.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/caregap/CareGapSummaryDto.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/caregap/AdminCareGapController.java`
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/caregap/AdminCareGapService.java`

**Step 1: 创建 DTOs**

```java
// CareGapDefDto.java
package com.hgi.healtharchive.domain.caregap;
import lombok.*;
import java.math.BigDecimal;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class CareGapDefDto {
    private Long id;
    private String gapCode;
    private String gapName;
    private String gapType;
    private String diseaseCategory;
    private String scheduleMode;
    private String scheduleJson;
    private String eligibilityJson;
    private String closeConditionsJson;
    private String autoActionsJson;
    private BigDecimal kpiContribution;
    private String thresholdProfileCode;
    private Boolean enabled;
    private Integer version;

    public static CareGapDefDto from(CareGapDef e) {
        return CareGapDefDto.builder()
            .id(e.getId()).gapCode(e.getGapCode()).gapName(e.getGapName())
            .gapType(e.getGapType()).diseaseCategory(e.getDiseaseCategory())
            .scheduleMode(e.getScheduleMode()).scheduleJson(e.getScheduleJson())
            .eligibilityJson(e.getEligibilityJson())
            .closeConditionsJson(e.getCloseConditionsJson())
            .autoActionsJson(e.getAutoActionsJson())
            .kpiContribution(e.getKpiContribution())
            .thresholdProfileCode(e.getThresholdProfileCode())
            .enabled(e.getEnabled()).version(e.getVersion())
            .build();
    }
}

// CareGapThresholdProfileDto.java
package com.hgi.healtharchive.domain.caregap;
import lombok.*;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class CareGapThresholdProfileDto {
    private Long id;
    private String profileCode;
    private String profileName;
    private String thresholdsJson;

    public static CareGapThresholdProfileDto from(CareGapThresholdProfile e) {
        return CareGapThresholdProfileDto.builder()
            .id(e.getId()).profileCode(e.getProfileCode())
            .profileName(e.getProfileName()).thresholdsJson(e.getThresholdsJson())
            .build();
    }
}

// CareGapFieldMappingDto.java
package com.hgi.healtharchive.domain.caregap;
import lombok.*;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class CareGapFieldMappingDto {
    private Long id;
    private String fieldKey;
    private String sourceType;
    private String displayName;
    private String unit;
    private String description;

    public static CareGapFieldMappingDto from(CareGapFieldMapping e) {
        return CareGapFieldMappingDto.builder()
            .id(e.getId()).fieldKey(e.getFieldKey()).sourceType(e.getSourceType())
            .displayName(e.getDisplayName()).unit(e.getUnit()).description(e.getDescription())
            .build();
    }
}

// CareGapInstanceDto.java
package com.hgi.healtharchive.domain.caregap;
import com.hgi.healtharchive.domain.med.CareGapInstance;
import lombok.*;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class CareGapInstanceDto {
    private Long id;
    private String gapCode;
    private String gapName;
    private String personaKey;
    private String patientName;
    private String dueDate;
    private String anchorDate;
    private String status;
    private String riskLevel;
    private String teamName;
    private String evidenceJson;
    private String exemptReason;
    private String closedConditionKey;

    public static CareGapInstanceDto from(CareGapInstance e) {
        return CareGapInstanceDto.builder()
            .id(e.getId()).gapCode(e.getGapCode()).gapName(e.getGapName())
            .personaKey(e.getPersonaKey()).patientName(e.getPatientName())
            .dueDate(e.getDueDate() != null ? e.getDueDate().toString() : null)
            .anchorDate(e.getAnchorDate() != null ? e.getAnchorDate().toString() : null)
            .status(e.getStatus()).riskLevel(e.getRiskLevel())
            .teamName(e.getTeamName()).evidenceJson(e.getEvidenceJson())
            .exemptReason(e.getExemptReason()).closedConditionKey(e.getClosedConditionKey())
            .build();
    }
}

// CareGapSummaryDto.java
package com.hgi.healtharchive.domain.caregap;
import lombok.*;
import java.util.List;

@Data @Builder @NoArgsConstructor @AllArgsConstructor
public class CareGapSummaryDto {
    private long total;
    private long due;
    private long overdue;
    private long closedThisMonth;
    private double closeRate;
    private List<ByGapCode> byGapCode;

    @Data @Builder @NoArgsConstructor @AllArgsConstructor
    public static class ByGapCode {
        private String gapCode;
        private String gapName;
        private long total;
        private long overdue;
        private long closed;
    }
}
```

**Step 2: 创建 AdminCareGapService.java**

```java
package com.hgi.healtharchive.domain.caregap;

import com.hgi.healtharchive.domain.med.CareGapInstance;
import com.hgi.healtharchive.domain.med.CareGapInstanceRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import java.time.LocalDate;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AdminCareGapService {

    private final CareGapDefRepository defRepo;
    private final CareGapThresholdProfileRepository profileRepo;
    private final CareGapFieldMappingRepository fieldMappingRepo;
    private final CareGapInstanceRepository instanceRepo;

    public List<CareGapDefDto> getDefs(String diseaseCategory) {
        if (diseaseCategory != null && !diseaseCategory.isBlank()) {
            return defRepo.findByDiseaseCategoryOrderByGapCode(diseaseCategory)
                .stream().map(CareGapDefDto::from).collect(Collectors.toList());
        }
        return defRepo.findByEnabledTrueOrderByDiseaseCategoryAscGapCodeAsc()
            .stream().map(CareGapDefDto::from).collect(Collectors.toList());
    }

    public CareGapDefDto getDefByCode(String gapCode) {
        return defRepo.findByGapCode(gapCode).map(CareGapDefDto::from)
            .orElseThrow(() -> new RuntimeException("Gap def not found: " + gapCode));
    }

    public CareGapDefDto updateDef(String gapCode, CareGapDefDto dto) {
        CareGapDef def = defRepo.findByGapCode(gapCode)
            .orElseThrow(() -> new RuntimeException("Gap def not found: " + gapCode));
        if (dto.getGapName()               != null) def.setGapName(dto.getGapName());
        if (dto.getEnabled()               != null) def.setEnabled(dto.getEnabled());
        if (dto.getScheduleJson()          != null) def.setScheduleJson(dto.getScheduleJson());
        if (dto.getEligibilityJson()       != null) def.setEligibilityJson(dto.getEligibilityJson());
        if (dto.getCloseConditionsJson()   != null) def.setCloseConditionsJson(dto.getCloseConditionsJson());
        if (dto.getAutoActionsJson()       != null) def.setAutoActionsJson(dto.getAutoActionsJson());
        if (dto.getThresholdProfileCode()  != null) def.setThresholdProfileCode(dto.getThresholdProfileCode());
        def.setVersion(def.getVersion() + 1);
        return CareGapDefDto.from(defRepo.save(def));
    }

    public List<CareGapThresholdProfileDto> getProfiles() {
        return profileRepo.findAll().stream().map(CareGapThresholdProfileDto::from).collect(Collectors.toList());
    }

    public List<CareGapFieldMappingDto> getFieldMappings() {
        return fieldMappingRepo.findAll().stream().map(CareGapFieldMappingDto::from).collect(Collectors.toList());
    }

    public List<CareGapInstanceDto> getInstances(String status, String gapCode) {
        return instanceRepo.findAll().stream()
            .filter(i -> status == null || status.isBlank() || status.equalsIgnoreCase(i.getStatus()))
            .filter(i -> gapCode == null || gapCode.isBlank() || gapCode.equalsIgnoreCase(i.getGapCode()))
            .map(CareGapInstanceDto::from)
            .collect(Collectors.toList());
    }

    public CareGapSummaryDto getSummary() {
        List<CareGapInstance> all = instanceRepo.findAll();
        long total    = all.size();
        long due      = all.stream().filter(i -> "DUE".equals(i.getStatus())).count();
        long overdue  = all.stream().filter(i -> "OVERDUE".equals(i.getStatus())).count();
        long closed   = all.stream().filter(i -> "CLOSED".equals(i.getStatus())).count();
        double closeRate = total > 0 ? Math.round(closed * 100.0 / total) : 0;

        LocalDate monthStart = LocalDate.now().withDayOfMonth(1);
        long closedThisMonth = all.stream()
            .filter(i -> "CLOSED".equals(i.getStatus()))
            .filter(i -> i.getUpdatedAt() != null && !i.getUpdatedAt().toLocalDate().isBefore(monthStart))
            .count();

        List<CareGapSummaryDto.ByGapCode> byGapCode = all.stream()
            .collect(Collectors.groupingBy(i -> i.getGapCode() != null ? i.getGapCode() : "UNKNOWN"))
            .entrySet().stream()
            .map(e -> CareGapSummaryDto.ByGapCode.builder()
                .gapCode(e.getKey())
                .gapName(e.getValue().get(0).getGapName())
                .total(e.getValue().size())
                .overdue(e.getValue().stream().filter(i -> "OVERDUE".equals(i.getStatus())).count())
                .closed(e.getValue().stream().filter(i -> "CLOSED".equals(i.getStatus())).count())
                .build())
            .collect(Collectors.toList());

        return CareGapSummaryDto.builder()
            .total(total).due(due).overdue(overdue)
            .closedThisMonth(closedThisMonth).closeRate(closeRate)
            .byGapCode(byGapCode).build();
    }
}
```

**Step 3: 创建 AdminCareGapController.java**

```java
package com.hgi.healtharchive.domain.caregap;

import com.hgi.healtharchive.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/admin/caregap")
@RequiredArgsConstructor
public class AdminCareGapController {

    private final AdminCareGapService service;

    @GetMapping("/defs")
    public ApiResponse<List<CareGapDefDto>> getDefs(
            @RequestParam(required = false) String diseaseCategory) {
        return ApiResponse.ok(service.getDefs(diseaseCategory));
    }

    @GetMapping("/defs/{gapCode}")
    public ApiResponse<CareGapDefDto> getDef(@PathVariable String gapCode) {
        return ApiResponse.ok(service.getDefByCode(gapCode));
    }

    @PutMapping("/defs/{gapCode}")
    public ApiResponse<CareGapDefDto> updateDef(
            @PathVariable String gapCode, @RequestBody CareGapDefDto dto) {
        return ApiResponse.ok(service.updateDef(gapCode, dto));
    }

    @GetMapping("/profiles")
    public ApiResponse<List<CareGapThresholdProfileDto>> getProfiles() {
        return ApiResponse.ok(service.getProfiles());
    }

    @GetMapping("/field-mappings")
    public ApiResponse<List<CareGapFieldMappingDto>> getFieldMappings() {
        return ApiResponse.ok(service.getFieldMappings());
    }

    @GetMapping("/instances")
    public ApiResponse<List<CareGapInstanceDto>> getInstances(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String gapCode) {
        return ApiResponse.ok(service.getInstances(status, gapCode));
    }

    @GetMapping("/summary")
    public ApiResponse<CareGapSummaryDto> getSummary() {
        return ApiResponse.ok(service.getSummary());
    }
}
```

**Step 4: 启动后端，验证端点**

```bash
cd backend && ~/LAB/apache-maven-3.9.9/bin/mvn spring-boot:run -q &
sleep 15
curl -s http://localhost:8080/api/v1/admin/caregap/defs | python3 -m json.tool | head -30
curl -s http://localhost:8080/api/v1/admin/caregap/profiles | python3 -m json.tool | head -20
```
预期：返回 25 条规则、13 个 profile 的 JSON 数据，code=200。

**Step 5: Commit**

```bash
git add backend/src/main/java/com/hgi/healtharchive/domain/caregap/
git commit -m "feat(backend): AdminCareGapController with defs/profiles/instances endpoints"
```

---

### Task 5: GapInstanceService — 实例状态操作

**Files:**
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/caregap/GapInstanceService.java`
- Modify: `backend/src/main/java/com/hgi/healtharchive/domain/caregap/AdminCareGapController.java`

**Step 1: 创建 GapInstanceService.java**

```java
package com.hgi.healtharchive.domain.caregap;

import com.hgi.healtharchive.domain.med.CareGapInstance;
import com.hgi.healtharchive.domain.med.CareGapInstanceRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import java.time.LocalDateTime;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class GapInstanceService {

    private final CareGapInstanceRepository instanceRepo;

    public CareGapInstanceDto closeInstance(Long id, Map<String, String> body) {
        CareGapInstance inst = instanceRepo.findById(id)
            .orElseThrow(() -> new RuntimeException("Instance not found: " + id));
        inst.setStatus("CLOSED");
        inst.setClosedConditionKey("MANUAL_CLOSE");
        if (body.containsKey("note")) {
            inst.setEvidenceJson("{\"note\":\"" + body.get("note") + "\"}");
        }
        return CareGapInstanceDto.from(instanceRepo.save(inst));
    }

    public CareGapInstanceDto exemptInstance(Long id, Map<String, String> body) {
        CareGapInstance inst = instanceRepo.findById(id)
            .orElseThrow(() -> new RuntimeException("Instance not found: " + id));
        inst.setStatus("EXEMPT");
        inst.setExemptReason(body.getOrDefault("reason", "管理员豁免"));
        inst.setExemptBy(body.getOrDefault("operator", "admin"));
        return CareGapInstanceDto.from(instanceRepo.save(inst));
    }

    public CareGapInstanceDto addEvidence(Long id, Map<String, String> body) {
        CareGapInstance inst = instanceRepo.findById(id)
            .orElseThrow(() -> new RuntimeException("Instance not found: " + id));
        String existing = inst.getEvidenceJson() != null ? inst.getEvidenceJson() : "[]";
        // Simple append — in production would use ObjectMapper
        String newEvidence = "[{\"type\":\"" + body.getOrDefault("type","doc") +
            "\",\"url\":\"" + body.getOrDefault("url","") +
            "\",\"uploadedAt\":\"" + LocalDateTime.now() + "\"}]";
        inst.setEvidenceJson(newEvidence);
        return CareGapInstanceDto.from(instanceRepo.save(inst));
    }
}
```

**Step 2: 在 AdminCareGapController 追加 3 个端点**

在 getSummary() 方法后追加：

```java
    private final GapInstanceService instanceService;

    @PostMapping("/instances/{id}/close")
    public ApiResponse<CareGapInstanceDto> closeInstance(
            @PathVariable Long id, @RequestBody(required = false) java.util.Map<String, String> body) {
        return ApiResponse.ok(instanceService.closeInstance(id, body != null ? body : java.util.Map.of()));
    }

    @PostMapping("/instances/{id}/exempt")
    public ApiResponse<CareGapInstanceDto> exemptInstance(
            @PathVariable Long id, @RequestBody(required = false) java.util.Map<String, String> body) {
        return ApiResponse.ok(instanceService.exemptInstance(id, body != null ? body : java.util.Map.of()));
    }

    @PostMapping("/instances/{id}/evidence")
    public ApiResponse<CareGapInstanceDto> addEvidence(
            @PathVariable Long id, @RequestBody java.util.Map<String, String> body) {
        return ApiResponse.ok(instanceService.addEvidence(id, body));
    }
```

**注意：** `AdminCareGapController` 需要同时注入 `GapInstanceService`。将 `AdminCareGapService service` 旁边加 `GapInstanceService instanceService`（`@RequiredArgsConstructor` 自动注入）。

**Step 3: 编译验证**

```bash
cd backend && ~/LAB/apache-maven-3.9.9/bin/mvn compile -q 2>&1 | grep -E "ERROR|error:" | head -20
```
预期：无输出。

**Step 4: Commit**

```bash
git add backend/src/main/java/com/hgi/healtharchive/domain/caregap/
git commit -m "feat(backend): GapInstanceService close/exempt/evidence operations"
```

---

### Task 6: GapEvaluationService — 引擎核心

**Files:**
- Create: `backend/src/main/java/com/hgi/healtharchive/domain/caregap/GapEvaluationService.java`
- Modify: `backend/src/main/java/com/hgi/healtharchive/domain/caregap/AdminCareGapController.java`

**Goal:** POST /admin/caregap/evaluate 对 mock 居民数据跑规则评估，生成实例。

**Step 1: 创建 GapEvaluationService.java**

```java
package com.hgi.healtharchive.domain.caregap;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.hgi.healtharchive.domain.med.CareGapInstance;
import com.hgi.healtharchive.domain.med.CareGapInstanceRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import java.time.LocalDate;
import java.util.*;

@Slf4j
@Service
@RequiredArgsConstructor
public class GapEvaluationService {

    private final CareGapDefRepository defRepo;
    private final CareGapInstanceRepository instanceRepo;
    private final ObjectMapper objectMapper;

    // Mock residents for evaluation
    private static final List<Map<String, Object>> MOCK_RESIDENTS = List.of(
        Map.of("personaKey","li_father","name","李大爷","age",78,"diagnosis","HTN,DM","team","张医生团队"),
        Map.of("personaKey","li_mother","name","李阿姨","age",72,"diagnosis","HTN","team","张医生团队"),
        Map.of("personaKey","li_main","name","李先生","age",45,"diagnosis","HTN","team","李文博团队"),
        Map.of("personaKey","li_wife","name","李太太","age",43,"diagnosis","DM","team","李文博团队")
    );

    public int evaluateAll() {
        List<CareGapDef> defs = defRepo.findByEnabledTrueOrderByDiseaseCategoryAscGapCodeAsc();
        int created = 0;
        for (Map<String, Object> resident : MOCK_RESIDENTS) {
            for (CareGapDef def : defs) {
                if (!isEligible(resident, def)) continue;
                String personaKey = (String) resident.get("personaKey");
                String gapCode = def.getGapCode();
                boolean exists = instanceRepo.findAll().stream()
                    .anyMatch(i -> personaKey.equals(i.getPersonaKey())
                               && gapCode.equals(i.getGapCode())
                               && !"CLOSED".equals(i.getStatus())
                               && !"EXEMPT".equals(i.getStatus()));
                if (exists) continue;
                CareGapInstance inst = CareGapInstance.builder()
                    .gapCode(gapCode)
                    .gapName(def.getGapName())
                    .personaKey(personaKey)
                    .patientName((String) resident.get("name"))
                    .dueDate(computeDueDate(def))
                    .anchorDate(LocalDate.now())
                    .status("DUE")
                    .riskLevel("R2")
                    .teamName((String) resident.get("team"))
                    .build();
                instanceRepo.save(inst);
                created++;
            }
        }
        log.info("GapEvaluation: created {} new instances", created);
        return created;
    }

    private boolean isEligible(Map<String, Object> resident, CareGapDef def) {
        String eligJson = def.getEligibilityJson();
        if (eligJson == null || eligJson.isBlank()) return true;
        try {
            List<Map<String, Object>> conditions = objectMapper.readValue(
                eligJson, new TypeReference<>() {});
            String diagnosis = (String) resident.getOrDefault("diagnosis", "");
            int age = (int) resident.getOrDefault("age", 0);
            for (Map<String, Object> cond : conditions) {
                String field = (String) cond.get("field");
                String op    = (String) cond.get("op");
                Object value = cond.get("value");
                if ("diagnosis".equals(field) && "contains".equals(op)) {
                    if (!diagnosis.contains((String) value)) return false;
                } else if ("age".equals(field) && "gte".equals(op)) {
                    int threshold = value instanceof Integer ? (Integer) value
                                  : Integer.parseInt(value.toString());
                    if (age < threshold) return false;
                }
            }
            return true;
        } catch (Exception e) {
            log.warn("Failed to parse eligibility for {}: {}", def.getGapCode(), e.getMessage());
            return true;
        }
    }

    private LocalDate computeDueDate(CareGapDef def) {
        try {
            Map<String, Object> schedule = objectMapper.readValue(
                def.getScheduleJson() != null ? def.getScheduleJson() : "{}",
                new TypeReference<>() {});
            int intervalDays = schedule.containsKey("interval_days")
                ? ((Number) schedule.get("interval_days")).intValue() : 90;
            return LocalDate.now().plusDays(intervalDays);
        } catch (Exception e) {
            return LocalDate.now().plusDays(90);
        }
    }
}
```

**Step 2: 在 AdminCareGapController 追加 /evaluate 端点**

```java
    private final GapEvaluationService evaluationService;

    @PostMapping("/evaluate")
    public ApiResponse<Map<String, Integer>> evaluate() {
        int created = evaluationService.evaluateAll();
        return ApiResponse.ok(Map.of("created", created));
    }
```

**Step 3: 验证**

```bash
cd backend && ~/LAB/apache-maven-3.9.9/bin/mvn spring-boot:run -q &
sleep 15
# 触发评估
curl -s -X POST http://localhost:8080/api/v1/admin/caregap/evaluate \
  -H "Content-Type: application/json" | python3 -m json.tool
# 查看生成的实例
curl -s http://localhost:8080/api/v1/admin/caregap/instances | python3 -m json.tool | head -50
```
预期：evaluate 返回 `{"created": N}`（N>0），instances 返回居民对应的 gap 实例列表。

**Step 4: Commit**

```bash
git add backend/src/main/java/com/hgi/healtharchive/domain/caregap/
git commit -m "feat(backend): GapEvaluationService - eligibility check + instance generation"
```

---

## ═══ FRONTEND STREAM ═══

（可在后端 Task 3 完成、接口契约确定后并行执行）

---

### Task 7: api.ts — TypeScript 接口契约 + API 函数

**Files:**
- Modify: `frontend/admin/api.ts`

**Step 1: 在 api.ts 末尾追加 CARE GAP 接口类型和 API 函数**

在文件末尾追加：

```typescript
// ─── CARE GAP Engine ─────────────────────────────────────────────────────────

export interface CareGapDef {
  id: number;
  gapCode: string;
  gapName: string;
  gapType: 'PROCESS' | 'SCREENING' | 'OUTCOME' | 'CLOSURE';
  diseaseCategory: 'HTN' | 'DM' | 'COMBO';
  scheduleMode: 'ROLLING' | 'CALENDAR' | 'EVENT_TRIGGERED';
  scheduleJson: string;
  eligibilityJson: string;
  closeConditionsJson: string;
  autoActionsJson: string;
  kpiContribution: number;
  thresholdProfileCode: string | null;
  enabled: boolean;
  version: number;
}

export interface CareGapThresholdProfile {
  id: number;
  profileCode: string;
  profileName: string;
  thresholdsJson: string;
}

export interface CareGapFieldMapping {
  id: number;
  fieldKey: string;
  sourceType: 'LIS' | 'FORM' | 'UPLOAD' | 'MANUAL';
  displayName: string;
  unit: string | null;
  description: string | null;
}

export interface CareGapInstance {
  id: number;
  gapCode: string;
  gapName: string;
  personaKey: string;
  patientName: string;
  dueDate: string;
  anchorDate: string | null;
  status: 'DUE' | 'OVERDUE' | 'CLOSED' | 'EXEMPT';
  riskLevel: string;
  teamName: string | null;
  evidenceJson: string | null;
  exemptReason: string | null;
  closedConditionKey: string | null;
}

export interface CareGapSummary {
  total: number;
  due: number;
  overdue: number;
  closedThisMonth: number;
  closeRate: number;
  byGapCode: Array<{
    gapCode: string;
    gapName: string;
    total: number;
    overdue: number;
    closed: number;
  }>;
}

// Mock fallback data
const MOCK_CAREGAP_DEFS: CareGapDef[] = [
  { id:1, gapCode:'HTN_BP_CTRL', gapName:'血压达标管理', gapType:'OUTCOME', diseaseCategory:'HTN',
    scheduleMode:'ROLLING', scheduleJson:'{"interval_days":90,"overdue_threshold_days":14}',
    eligibilityJson:'[{"field":"diagnosis","op":"contains","value":"HTN"}]',
    closeConditionsJson:'[{"type":"THRESHOLD_MET","field":"last_bp_systolic","threshold_profile":"BP_CONTROL_DEFAULT"}]',
    autoActionsJson:'[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_HTN"}]',
    kpiContribution:1.5, thresholdProfileCode:'BP_CONTROL_DEFAULT', enabled:true, version:1 },
  { id:2, gapCode:'DM_HBA1C_CTRL', gapName:'糖化血红蛋白达标', gapType:'OUTCOME', diseaseCategory:'DM',
    scheduleMode:'ROLLING', scheduleJson:'{"interval_days":90,"overdue_threshold_days":14}',
    eligibilityJson:'[{"field":"diagnosis","op":"contains","value":"DM"}]',
    closeConditionsJson:'[{"type":"THRESHOLD_MET","field":"last_hba1c","threshold_profile":"DM_HBA1C_STANDARD"}]',
    autoActionsJson:'[{"trigger":"OVERDUE","action":"CREATE_WORK_ORDER","work_order_type":"WO_FU_DM"}]',
    kpiContribution:1.5, thresholdProfileCode:'DM_HBA1C_STANDARD', enabled:true, version:1 },
];

const MOCK_CAREGAP_PROFILES: CareGapThresholdProfile[] = [
  { id:1, profileCode:'BP_CONTROL_DEFAULT', profileName:'血压控制-标准', thresholdsJson:'{"systolic_target":130,"diastolic_target":80}' },
  { id:2, profileCode:'DM_HBA1C_STANDARD',  profileName:'糖化血红蛋白-标准', thresholdsJson:'{"hba1c_target":7.0}' },
];

const MOCK_CAREGAP_INSTANCES: CareGapInstance[] = [
  { id:1, gapCode:'HTN_BP_CTRL', gapName:'血压达标管理', personaKey:'li_father', patientName:'李大爷',
    dueDate:'2026-03-15', anchorDate:'2026-01-15', status:'OVERDUE', riskLevel:'R3',
    teamName:'张医生团队', evidenceJson:null, exemptReason:null, closedConditionKey:null },
  { id:2, gapCode:'DM_HBA1C_Q3', gapName:'季度糖化血红蛋白检测', personaKey:'li_father', patientName:'李大爷',
    dueDate:'2026-03-30', anchorDate:'2025-12-31', status:'DUE', riskLevel:'R2',
    teamName:'张医生团队', evidenceJson:null, exemptReason:null, closedConditionKey:null },
  { id:3, gapCode:'HTN_BP_MEAS_Q3', gapName:'季度血压测量', personaKey:'li_mother', patientName:'李阿姨',
    dueDate:'2026-02-28', anchorDate:'2025-11-30', status:'OVERDUE', riskLevel:'R2',
    teamName:'张医生团队', evidenceJson:null, exemptReason:null, closedConditionKey:null },
  { id:4, gapCode:'HTN_RENAL_MONITOR', gapName:'肾功能监测', personaKey:'li_main', patientName:'李先生',
    dueDate:'2026-06-01', anchorDate:'2025-06-01', status:'DUE', riskLevel:'R1',
    teamName:'李文博团队', evidenceJson:null, exemptReason:null, closedConditionKey:null },
];

const MOCK_CAREGAP_SUMMARY: CareGapSummary = {
  total:4, due:2, overdue:2, closedThisMonth:1, closeRate:25,
  byGapCode:[
    { gapCode:'HTN_BP_CTRL', gapName:'血压达标管理', total:1, overdue:1, closed:0 },
    { gapCode:'DM_HBA1C_Q3', gapName:'季度糖化血红蛋白检测', total:1, overdue:0, closed:0 },
    { gapCode:'HTN_BP_MEAS_Q3', gapName:'季度血压测量', total:1, overdue:1, closed:0 },
    { gapCode:'HTN_RENAL_MONITOR', gapName:'肾功能监测', total:1, overdue:0, closed:0 },
  ],
};

export async function getCareGapDefs(diseaseCategory?: string): Promise<CareGapDef[]> {
  const q = diseaseCategory ? `?diseaseCategory=${diseaseCategory}` : '';
  return adminRequest<CareGapDef[]>(`/admin/caregap/defs${q}`).catch(() => MOCK_CAREGAP_DEFS);
}

export async function getCareGapDef(gapCode: string): Promise<CareGapDef> {
  return adminRequest<CareGapDef>(`/admin/caregap/defs/${gapCode}`)
    .catch(() => MOCK_CAREGAP_DEFS.find(d => d.gapCode === gapCode) ?? MOCK_CAREGAP_DEFS[0]);
}

export async function updateCareGapDef(gapCode: string, dto: Partial<CareGapDef>): Promise<CareGapDef> {
  return adminRequest<CareGapDef>(`/admin/caregap/defs/${gapCode}`, {
    method: 'PUT', body: JSON.stringify(dto),
  });
}

export async function getCareGapProfiles(): Promise<CareGapThresholdProfile[]> {
  return adminRequest<CareGapThresholdProfile[]>('/admin/caregap/profiles').catch(() => MOCK_CAREGAP_PROFILES);
}

export async function getCareGapFieldMappings(): Promise<CareGapFieldMapping[]> {
  return adminRequest<CareGapFieldMapping[]>('/admin/caregap/field-mappings').catch(() => []);
}

export async function getCareGapInstances(status?: string, gapCode?: string): Promise<CareGapInstance[]> {
  const params = new URLSearchParams();
  if (status) params.append('status', status);
  if (gapCode) params.append('gapCode', gapCode);
  const q = params.toString() ? `?${params}` : '';
  return adminRequest<CareGapInstance[]>(`/admin/caregap/instances${q}`).catch(() => MOCK_CAREGAP_INSTANCES);
}

export async function getCareGapSummary(): Promise<CareGapSummary> {
  return adminRequest<CareGapSummary>('/admin/caregap/summary').catch(() => MOCK_CAREGAP_SUMMARY);
}

export async function closeCareGapInstance(id: number, note?: string): Promise<CareGapInstance> {
  return adminRequest<CareGapInstance>(`/admin/caregap/instances/${id}/close`, {
    method: 'POST', body: JSON.stringify({ note: note ?? '' }),
  });
}

export async function exemptCareGapInstance(id: number, reason: string, operator?: string): Promise<CareGapInstance> {
  return adminRequest<CareGapInstance>(`/admin/caregap/instances/${id}/exempt`, {
    method: 'POST', body: JSON.stringify({ reason, operator: operator ?? 'admin' }),
  });
}

export async function addCareGapEvidence(id: number, type: string, url: string): Promise<CareGapInstance> {
  return adminRequest<CareGapInstance>(`/admin/caregap/instances/${id}/evidence`, {
    method: 'POST', body: JSON.stringify({ type, url }),
  });
}

export async function triggerCareGapEvaluate(): Promise<{ created: number }> {
  return adminRequest<{ created: number }>('/admin/caregap/evaluate', { method: 'POST' });
}
```

**Step 2: 确认 TypeScript 无报错**

```bash
cd frontend && npx tsc --noEmit 2>&1 | head -30
```
预期：无报错或只有与本次无关的现有报错。

**Step 3: Commit**

```bash
git add frontend/admin/api.ts
git commit -m "feat(frontend): add CareGap API types and functions to api.ts"
```

---

### Task 8: MedRulesPage 升级 — 完整 GapDef 编辑器

**Files:**
- Modify: `frontend/admin/pages/MedRulesPage.tsx`

**Goal:** 将现有 mock 规则编辑器替换为从 `/admin/caregap/defs` 加载的真实 25 条规则，编辑器支持完整 GapDef 字段。

**Step 1: 阅读现有文件（必须先读）**

```bash
wc -l frontend/admin/pages/MedRulesPage.tsx
```
阅读并理解现有组件结构（当前约1033行）。

**Step 2: 替换数据加载逻辑**

找到现有的 `useState` + mock rules 数据，替换为：

```typescript
import {
  getCareGapDefs, updateCareGapDef, getCareGapProfiles,
  CareGapDef, CareGapThresholdProfile, triggerCareGapEvaluate
} from '../api';

// 替换现有 state
const [rules, setRules] = useState<CareGapDef[]>([]);
const [profiles, setProfiles] = useState<CareGapThresholdProfile[]>([]);
const [loading, setLoading] = useState(true);

useEffect(() => {
  Promise.all([getCareGapDefs(), getCareGapProfiles()])
    .then(([defs, profs]) => { setRules(defs); setProfiles(profs); })
    .finally(() => setLoading(false));
}, []);
```

**Step 3: 替换分类 Tab**

将现有 CARE_GAP/KPI/SOP 三类 Tab 替换为：
```
'全部' | 'HTN（高血压）' | 'DM（糖尿病）' | 'COMBO（合并）'
```

过滤逻辑：
```typescript
const filtered = rules.filter(r => {
  if (activeTab === '全部') return true;
  if (activeTab.startsWith('HTN')) return r.diseaseCategory === 'HTN';
  if (activeTab.startsWith('DM'))  return r.diseaseCategory === 'DM';
  return r.diseaseCategory === 'COMBO';
}).filter(r => !search || r.gapName.includes(search) || r.gapCode.includes(search));
```

**Step 4: 替换规则列表卡片展示**

每张规则卡片显示：
```
[diseaseCategory badge] [gapType badge] gap_code
gap_name
scheduleMode · kpiContribution分
[enabled toggle] [编辑按钮]
```

gapType badge 颜色：
- OUTCOME → red/100
- PROCESS → blue/100
- SCREENING → amber/100
- CLOSURE → green/100

diseaseCategory badge：
- HTN → rose
- DM → sky
- COMBO → purple

**Step 5: 升级编辑器抽屉（EditorDrawer）**

保留5个Tab标签，但修改内容：

**Tab "基本信息"：**
```tsx
<div className="space-y-4">
  <div>
    <label className="text-xs font-bold text-slate-500">规则代码</label>
    <p className="text-sm font-mono text-slate-800">{selectedRule.gapCode}</p>
  </div>
  <div>
    <label className="text-xs font-bold text-slate-500">规则名称</label>
    <input value={form.gapName} onChange={e => setForm({...form, gapName: e.target.value})}
      className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm" />
  </div>
  <div className="grid grid-cols-2 gap-3">
    <div>
      <label className="text-xs font-bold text-slate-500">规则类型</label>
      <p className="text-sm text-slate-700">{selectedRule.gapType}</p>
    </div>
    <div>
      <label className="text-xs font-bold text-slate-500">疾病分类</label>
      <p className="text-sm text-slate-700">{selectedRule.diseaseCategory}</p>
    </div>
  </div>
  <div className="flex items-center justify-between">
    <label className="text-xs font-bold text-slate-500">启用状态</label>
    <button onClick={() => setForm({...form, enabled: !form.enabled})}
      className={`w-12 h-6 rounded-full transition-colors ${form.enabled ? 'bg-emerald-500' : 'bg-slate-300'}`}>
      <div className={`w-5 h-5 bg-white rounded-full shadow transition-transform mx-0.5 ${form.enabled ? 'translate-x-6' : ''}`} />
    </button>
  </div>
</div>
```

**Tab "频次配置"：**
```tsx
<div className="space-y-4">
  <div>
    <label className="text-xs font-bold text-slate-500">调度模式</label>
    <select value={scheduleObj.scheduleMode}
      onChange={e => setForm({...form, scheduleMode: e.target.value})}
      className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm">
      <option value="ROLLING">ROLLING（滚动锚点）</option>
      <option value="CALENDAR">CALENDAR（自然周期）</option>
      <option value="EVENT_TRIGGERED">EVENT_TRIGGERED（事件触发）</option>
    </select>
  </div>
  <div>
    <label className="text-xs font-bold text-slate-500">间隔天数 / 周期</label>
    <textarea value={form.scheduleJson}
      onChange={e => setForm({...form, scheduleJson: e.target.value})}
      rows={3}
      className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono" />
  </div>
  <div>
    <label className="text-xs font-bold text-slate-500">阈值 Profile</label>
    <select value={form.thresholdProfileCode ?? ''}
      onChange={e => setForm({...form, thresholdProfileCode: e.target.value || null})}
      className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm">
      <option value="">（无）</option>
      {profiles.map(p => (
        <option key={p.profileCode} value={p.profileCode}>{p.profileName}</option>
      ))}
    </select>
  </div>
</div>
```

**Tab "适用人群"：**
```tsx
<div className="space-y-3">
  <p className="text-xs text-slate-400">适用人群条件（JSON 格式，每条件独立一行）</p>
  <textarea value={form.eligibilityJson}
    onChange={e => setForm({...form, eligibilityJson: e.target.value})}
    rows={6}
    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono" />
  <div className="bg-slate-50 rounded-lg p-3 text-xs text-slate-500">
    <p className="font-bold mb-1">字段说明：</p>
    <p>diagnosis → 疾病诊断（contains HTN / DM）</p>
    <p>age → 年龄（gte / lte / eq）</p>
  </div>
</div>
```

**Tab "关闭条件"：**
```tsx
<div className="space-y-3">
  <p className="text-xs text-slate-400">关闭条件（JSON 数组，任一条件满足即关闭）</p>
  <textarea value={form.closeConditionsJson}
    onChange={e => setForm({...form, closeConditionsJson: e.target.value})}
    rows={8}
    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono" />
  <div className="bg-slate-50 rounded-lg p-3 text-xs text-slate-500">
    <p className="font-bold mb-1">条件类型：</p>
    <p>THRESHOLD_MET · WORK_ORDER_DONE · FORM_FIELD_PRESENT</p>
    <p>LAB_RESULT_EXISTS · DOC_UPLOADED · MANUAL_CLOSE</p>
  </div>
</div>
```

**Tab "影响范围"（原自动动作）：**
```tsx
<div className="space-y-3">
  <p className="text-xs text-slate-400">自动动作（触发条件 → 执行动作）</p>
  <textarea value={form.autoActionsJson}
    onChange={e => setForm({...form, autoActionsJson: e.target.value})}
    rows={6}
    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono" />
  <div className="mt-3">
    <p className="text-xs font-bold text-slate-500 mb-1">KPI 贡献权重</p>
    <input type="number" step="0.1" min="0" max="3"
      value={form.kpiContribution}
      onChange={e => setForm({...form, kpiContribution: parseFloat(e.target.value)})}
      className="w-24 border border-slate-200 rounded-lg px-3 py-2 text-sm" />
  </div>
</div>
```

**Step 6: 保存按钮调用真实 API**

```typescript
const handleSave = async () => {
  setSaving(true);
  try {
    await updateCareGapDef(selectedRule.gapCode, form);
    const updated = await getCareGapDefs();
    setRules(updated);
    showToast('规则已更新');
    setDrawerOpen(false);
  } catch (e) {
    showToast('保存失败：' + (e as Error).message);
  } finally {
    setSaving(false);
  }
};
```

**Step 7: 新增「触发评估」按钮**

在页面顶部工具栏右侧追加：

```tsx
<button
  onClick={async () => {
    try {
      const res = await triggerCareGapEvaluate();
      showToast(`评估完成，新增 ${res.created} 个实例`);
    } catch { showToast('触发评估失败'); }
  }}
  className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-bold"
>
  触发评估
</button>
```

**Step 8: 验证**

```bash
cd frontend && npm run dev &
# 访问 http://localhost:3000，进入管理端，点击「医疗规则配置」
# 验证：规则列表显示25条，Tab 切换 HTN/DM/COMBO 过滤正确，编辑保存调用 API
```

**Step 9: Commit**

```bash
git add frontend/admin/pages/MedRulesPage.tsx
git commit -m "feat(frontend): upgrade MedRulesPage with real API and complete GapDef editor"
```

---

### Task 9: MedCareGapPage 升级 — 完整看板

**Files:**
- Modify: `frontend/admin/pages/MedCareGapPage.tsx`

**Goal:** 从 `/admin/caregap/summary` + `/admin/caregap/instances` 加载真实数据，支持状态机操作。

**Step 1: 阅读现有文件（必须先读）**

```bash
wc -l frontend/admin/pages/MedCareGapPage.tsx
```
阅读并理解现有组件结构（当前约681行）。

**Step 2: 替换数据加载**

```typescript
import {
  getCareGapSummary, getCareGapInstances, closeCareGapInstance,
  exemptCareGapInstance, addCareGapEvidence,
  CareGapSummary, CareGapInstance
} from '../api';

const [summary, setSummary]     = useState<CareGapSummary | null>(null);
const [instances, setInstances] = useState<CareGapInstance[]>([]);
const [loading, setLoading]     = useState(true);

const reload = async () => {
  setLoading(true);
  const [s, i] = await Promise.all([getCareGapSummary(), getCareGapInstances()]);
  setSummary(s); setInstances(i);
  setLoading(false);
};

useEffect(() => { reload(); }, []);
```

**Step 3: 升级 KPI 卡片（4张）**

```tsx
const kpiCards = summary ? [
  { label: '总实例', value: summary.total, color: 'slate' },
  { label: '待处理 DUE', value: summary.due, color: 'blue' },
  { label: '逾期 OVERDUE', value: summary.overdue, color: 'red' },
  { label: '本月关闭率', value: `${summary.closeRate}%`, color: 'emerald' },
] : [];
```

**Step 4: 升级柱状图数据**

```typescript
// 使用 summary.byGapCode 作为图表数据
const chartData = (summary?.byGapCode ?? []).map(g => ({
  name: g.gapName.length > 8 ? g.gapName.slice(0, 8) + '…' : g.gapName,
  逾期: g.overdue,
  已关闭: g.closed,
  待处理: g.total - g.overdue - g.closed,
}));
```

**Step 5: 升级实例表格**

增加列：gapCode / anchorDate / closedConditionKey / teamName

状态 badge 颜色：
- DUE → blue
- OVERDUE → red
- CLOSED → emerald
- EXEMPT → slate

**Step 6: 状态操作按钮（操作列）**

```tsx
// 每行末尾操作列
<div className="flex gap-1">
  {(inst.status === 'DUE' || inst.status === 'OVERDUE') && (
    <>
      <button
        onClick={() => setCloseModal({ open: true, instanceId: inst.id })}
        className="px-2 py-1 text-[10px] bg-emerald-100 text-emerald-700 rounded font-bold"
      >关闭</button>
      <button
        onClick={() => setExemptModal({ open: true, instanceId: inst.id })}
        className="px-2 py-1 text-[10px] bg-slate-100 text-slate-600 rounded font-bold"
      >豁免</button>
      <button
        onClick={() => setEvidenceModal({ open: true, instanceId: inst.id })}
        className="px-2 py-1 text-[10px] bg-indigo-100 text-indigo-700 rounded font-bold"
      >证据</button>
    </>
  )}
</div>
```

**Step 7: 关闭 Modal**

```tsx
{closeModal.open && (
  <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center">
    <div className="bg-white rounded-2xl p-6 w-80 shadow-xl">
      <h3 className="font-bold text-slate-800 mb-4">确认关闭</h3>
      <textarea
        value={closeNote}
        onChange={e => setCloseNote(e.target.value)}
        placeholder="关闭备注（可选）"
        rows={3}
        className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm mb-4"
      />
      <div className="flex gap-3">
        <button
          onClick={async () => {
            await closeCareGapInstance(closeModal.instanceId!, closeNote);
            setCloseModal({ open: false, instanceId: null });
            setCloseNote('');
            await reload();
          }}
          className="flex-1 py-2 bg-emerald-600 text-white rounded-lg font-bold text-sm"
        >确认关闭</button>
        <button onClick={() => setCloseModal({ open: false, instanceId: null })}
          className="flex-1 py-2 bg-slate-100 text-slate-600 rounded-lg font-bold text-sm">
          取消
        </button>
      </div>
    </div>
  </div>
)}
```

**Step 8: 豁免 Modal**（同关闭 Modal 结构，改为 exemptCareGapInstance 调用，增加原因必填校验）

**Step 9: 证据上传 Modal**（同结构，调用 addCareGapEvidence，有 type 下拉 + url 输入）

**Step 10: 新增「筛选」功能**

顶部筛选栏：
- status 下拉（全部/DUE/OVERDUE/CLOSED/EXEMPT）
- gapCode 文本搜索

```typescript
const filtered = instances
  .filter(i => !statusFilter || i.status === statusFilter)
  .filter(i => !gapFilter || i.gapCode.includes(gapFilter) || i.gapName.includes(gapFilter));
```

**Step 11: 验证**

```bash
# 访问管理端 → CARE GAP 看板
# 验证：KPI卡显示真实数字，图表显示按 gapCode 分组
# 验证：点击「关闭」弹窗，确认后实例状态变为 CLOSED，列表刷新
# 验证：筛选 status=OVERDUE 只显示逾期实例
```

**Step 12: Commit**

```bash
git add frontend/admin/pages/MedCareGapPage.tsx
git commit -m "feat(frontend): upgrade MedCareGapPage with real API, state machine actions, filters"
```

---

## 完成后验证

```bash
# 后端运行
cd backend && ~/LAB/apache-maven-3.9.9/bin/mvn spring-boot:run -q &

# 前端运行
cd frontend && npm run dev &

# 完整流程测试：
# 1. 管理端登录
# 2. 进入「医疗规则配置」→ 看到25条规则 → 点击 HTN Tab → 看10条 → 编辑 HTN_BP_CTRL → 修改名称 → 保存
# 3. 点击「触发评估」→ toast 显示新增实例数
# 4. 进入「CARE GAP 看板」→ KPI卡数字正确 → 筛选 OVERDUE → 关闭一条实例 → 列表刷新
```
