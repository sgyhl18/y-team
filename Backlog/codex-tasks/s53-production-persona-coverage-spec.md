# 生产级 Persona 数据补齐规格 — 三高+ASCVD 覆盖清单

> **状态**：规格草案 v1 — 芹芹审后进入批 1 执行
> **日期**：2026-04-17
> **背景**：E2E 波 3 第一轮发现今天所有修复都是为 li_father/li_mother **patch specific**，其他 persona（bf01_* 系列）跑 pipeline 全部 `populationLayer=null, gap=0`。芹芹拍板生产上线前必须覆盖三高+ASCVD 8 类典型人群。
> **目标**：规则引擎对真实三高人群"像真正医保医生团队面对所有典型病人一样正常工作"。

---

## 一、总体覆盖矩阵

| # | 病种类型 | 临床代表 | persona_key | 状态 |
|---|---|---|---|---|
| 1 | HTN 单病 | 社区轻度高血压 | `bf01_zhou`（周大爷） | ⚠️ 补数据 |
| 2 | DM 单病 | 2 型糖尿病初诊 | `bf01_wu`（吴阿姨） | ⚠️ 补数据 |
| 3 | **高血脂单病** | 体检发现 LDL 高 | `chen_lipid`（陈先生，52 男） | 🆕 新建 |
| 4 | HTN + DM | 三高最常见组合 | `li_mother`（王大妈） | ✅ 已可用 |
| 5 | **三高俱全** | HTN+DM+高血脂 | `liu_h3`（刘阿姨，61 女） | 🆕 新建 |
| 6A | CHD 单病 | 冠心病稳定期 | `bf01_zhao`（赵师傅） | ⚠️ 补数据 |
| 6B | CBVD | 脑卒中后遗症 | `li_father`（李大爷） | ✅ 已可用 |
| 7 | **三高 + CHD** | 最高危 ASCVD | `zhao_ascvd`（赵叔，67 男） | 🆕 新建 |

---

## 二、执行批次

| 批次 | 范围 | 工作量 | 产物 |
|---|---|---|---|
| 批 2.5（本规格，今天）| 写此规格 | 30-45 分钟 | 本文档 + 芹芹审通过 |
| **批 1（下次）** | 补旧 3 persona 数据 | **30-45 分钟** | V140 migration，E2E 可测 5 persona |
| **批 2（再下次）** | 新建 3 persona | **1-1.5 小时** | V141-V143 migration（分新建 + 完整 seed）|
| **批 3（配套）** | 多 persona E2E 验证脚本 | 30-45 分钟 | `99-multi-persona-matrix.sh` + 覆盖报告 |

---

## 三、数据密度标准（每 persona 必有的 4 类）

### 3.1 就诊（medical_visit_records）
- **最低**：2+1 口径达标（12 月内 ≥2 次门诊 OR ≥1 次住院）
- **建议**：6-12 次（真实三高人群一年 4-8 次门诊 + 1-2 次住院或急诊 + 2-3 次化验特病门诊）
- **字段必填**：`persona_key`、`visit_date`、`hospital_name`、`department`、`visit_type`（`outpatient`/`inpatient`/`chronic_special`/`emergency`）、`diagnosis`、`icd_code`、`total_cost`/`pool_paid`/`account_paid`/`cash_paid`

### 3.2 检验（lab_results，V135 新表）
- **每个指标最低**：2-3 条（支持"连续 2 次"VITAL 判断和最新值 LAB_VALUE）
- **核心指标清单**（按病种）：
  - HTN：`systolic_bp` / `diastolic_bp` 3 条（存在 vital_measurements 表）
  - DM：`hba1c` 2-3 条 + `fpg`（空腹血糖）2 条
  - 高血脂：`ldl` 2-3 条 + `tc`（总胆固醇）2 条 + `hdl` 1-2 条 + `tg`（甘油三酯）1-2 条
  - CHD：加 `lipid_panel` 占位记录（LAB_PRESENT 支持）
- **字段必填**：`person_key`、`metric_code`、`metric_name`、`result_value`、`result_unit`、`measured_at`、`abnormal_flag`、`status='ACTIVE'`、`source_type='SEED'`

### 3.3 用药（medication_records）
- **每个病种**：2-3 种药（符合临床指南）
- **字段必填**：`persona_key`、`icd_code`、`disease_name`、`drug_name`、`start_date`、`end_date`（12 月内持续）、`days_supply`、`days_covered`（PDC 计算依据）、`pdc_ratio`、`is_mandatory`

### 3.4 随访完成（followup_tasks）
- **最低**：2-3 条 `status='completed'`（支持 FORM_FIELD_PRESENT auto-close）
- **字段必填**：`patient_key`、`doctor_key`、`disease_name`、`due_date`、`status`、`task_no`、`task_type`、`template_name`、`created_at`

---

## 四、每 persona 详细卡

---

### 📋 Persona 1: `bf01_zhou` — 周大爷（HTN 单病）

**现状**：
- ✅ `health_profiles`（职工医保，1964 年生，男，60 岁）
- ✅ `chronic_diseases` I10 高血压 mild
- ✅ 4 条 `chronic_special` 就诊（2025-10~2026-03）
- ✅ `medication_records` PDC=0.90（但 drug_name/start_date/end_date 缺）
- ❌ `lab_results`（**0 条**）
- ❌ `followup_tasks completed`（**0 条**）

**补齐项**：
| 表 | 新增条数 | 内容 |
|---|---|---|
| `medical_visit_records` | +2 条 | 加 2 次 outpatient 让 icd_code 密度足（现有的 chronic_special 没 icd_code 字段） |
| `lab_results` | +3 条 BP | `systolic_bp` 135/140/138（边缘偏高），`diastolic_bp` 85/88/86，measured_at 覆盖近 3 月 |
| `medication_records` | 更新现有 1 条 | 加 drug_name="氨氯地平片", start_date=2025-07-01, end_date=2026-06-30, days_supply=365, days_covered=330 |
| `followup_tasks` | +2 条 completed | template_name="bp_control_quarterly"、"antihyp_adherence_review"，近 6 月 |

**预期验证断言**：
- `populationLayer` = **L2**（慢病稳定，HTN+PDC=0.90>0.8）
- `riskLevel` = **R1 or R2**
- `gap 数` = **5-8 条** 全 HTN 类（HTN_BP_MEAS_Q1/Q3, HTN_BP_CTRL, HTN_ANTIHYP_ADHERE, HTN_RENAL_MONITOR, HTN_LIFESTYLE, HTN_DIET_ASSESS, HTN_SMOKE_SCREEN）
- `auto-close` ≥ 1 条（通过 FORM_FIELD_PRESENT `bp_control_quarterly` 关 `HTN_BP_CTRL` 类）
- PDC(HTN) ≈ 0.90

---

### 📋 Persona 2: `bf01_wu` — 吴阿姨（DM 单病）

**现状**：
- ✅ `health_profiles`（居民医保，1968 年生，女，58 岁）
- ✅ `chronic_diseases` E11 2 型糖尿病 moderate
- ✅ 2 条 `chronic_special` 就诊
- ⚠️ `medication_records` PDC=0.548（依从性偏差），缺 drug_name/日期
- ❌ `lab_results`（0 条）
- ❌ `followup_tasks completed`（0 条）

**补齐项**：
| 表 | 新增条数 | 内容 |
|---|---|---|
| `medical_visit_records` | +3 条 | 加 2 次 outpatient + 1 次 chronic_special 带 icd_code="E11"，覆盖近 12 月 |
| `lab_results` | +5 条 | HbA1c 3 条（7.2 / 7.5 / 7.8，**偏高未达标**，测试 DM_UNCONTROLLED feature）+ FPG（空腹血糖）2 条（7.8 / 8.2） |
| `medication_records` | 更新现有 1 条 + 新增 1 | 二甲双胍（PDC 0.548 保留，demo 低依从性）+ 新增"格列美脲" |
| `followup_tasks` | +2 条 completed | "hba1c_q3_check"、"dm_foot_exam"，近 6 月 |

**预期验证断言**：
- `populationLayer` = **L3**（慢病控制差，HbA1c 未达标 + PDC<0.8）
- `riskLevel` = **R2**
- `gap 数` = **10-15 条** 全 DM 类（HBA1C、LDL、FOOT、EYE、MED_ADHERE、肾筛查...）
- `auto-close` = **0 条**（HbA1c 7.8 不达标 <7.0，foot exam 任务没 completed）
- PDC(DM) ≈ 0.55（低依从性明确暴露，MED_ADHERENCE_LOW feature 应激活）

---

### 📋 Persona 3: `bf01_zhao` — 赵师傅（CHD 单病）

**现状**：
- ✅ `health_profiles`（职工医保，1971 年生，男，55 岁）
- ✅ `chronic_diseases` I25 冠心病 moderate
- ✅ 1 条 emergency 就诊（2026-01-15）
- ⚠️ `medication_records` PDC=0.0（**完全未用药**，不合理）
- ❌ `lab_results`（0 条）
- ❌ `followup_tasks completed`（0 条）

**补齐项**：
| 表 | 新增条数 | 内容 |
|---|---|---|
| `medical_visit_records` | +4 条 | 2 次 outpatient 心内科 + 1 次 chronic_special + 1 次 inpatient（2025 年底支架术后复查）带 icd_code="I25" |
| `lab_results` | +4 条 | LDL 3 条（2.1 / 1.9 / 1.7，最近 1.7 **达标** <1.8） + lipid_panel 占位 1 条 |
| `medication_records` | 重建 PDC=0 问题 | 阿司匹林 / 阿托伐他汀（他汀）两条，PDC 0.85 符合 CHD 二级预防 |
| `followup_tasks` | +3 条 completed | "antiplatelet_review_record" / "statin_therapy_record" / "lipid_panel_check"，近 6 月 |

**预期验证断言**：
- `populationLayer` = **L2**（CHD 稳定管理）或 **L3**（视 UNSTABLE_CODES）
- `riskLevel` = **R2**
- `gap 数` = **8-12 条** CHD/ASCVD 类（ASCVD_ANTIPLATELET_REVIEW、ASCVD_LDL_CONTROL、ASCVD_STATIN_THERAPY、ASCVD_LIPID_ANNUAL、POST_ACS_*）
- `auto-close` = **至少 3 条**（抗血小板/他汀/LDL 三条都达标）
- PDC(CHD) ≈ 0.85

---

### 📋 Persona 4: `chen_lipid` — 陈先生（纯高血脂，🆕 新建）

**临床画像**（按芹芹拍板）：
- **基本**：52 岁男，职工医保，销售行业
- **病史**：3 年前体检发现 LDL 持续偏高，暂无 HTN/DM/CHD 诊断
- **生活**：久坐、应酬多、BMI 偏高
- **管理**：社区医生建议生活方式干预 + 他汀治疗
- **复查**：最近一年规律复查血脂 2-3 次

**数据清单**：
| 表 | 条数 | 内容 |
|---|---|---|
| `health_profiles` | 1 条 | persona_key=chen_lipid, name="陈先生"（建议完整名可用"陈建明"符合 52 岁男常见名）, phone=13800138021, birth_date=1974-03-10, gender=男, insurance_type=职工医保, insurance_id=310110197403101234, doctor_name=张建国, team_name=张建国家庭医生团队 |
| `chronic_diseases` | 1 条 | 高脂血症（ICD `E78.5`），mild |
| `medical_visit_records` | 4 条 | 2025-09（年度体检发现）+ 2025-12（复查 + 建议他汀）+ 2026-02（社区复诊）+ 2026-03（血脂复查），全 outpatient，icd_code="E78" |
| `lab_results` | 8 条 | LDL 3 条（2.8 / 2.3 / 1.9，他汀起效逐步下降）+ TC 3 条（5.8 / 5.2 / 4.7）+ HDL 1 条（1.2）+ TG 1 条（2.0） |
| `medication_records` | 1 条 | 阿托伐他汀钙片 20mg qd，start=2025-12-15, end=2026-06-30, days_supply=198, days_covered=165, pdc=0.83 |
| `followup_tasks` | 2 条 completed | "statin_therapy_record"、"lipid_panel_check"，近 6 月 |

**预期验证断言**：
- `populationLayer` = **L1** 或 **L2**（亚健康风险/慢病稳定，有 LIPID_PRESENT 但 PDC 0.83 达标）
- `riskLevel` = **R1**（52 岁男，纯血脂，pred_cost 不高）
- `gap 数` = **3-6 条** 血脂类（ASCVD_LDL_CONTROL、ASCVD_LIPID_ANNUAL、ASCVD_STATIN_THERAPY、LIFESTYLE）
- `auto-close` = **至少 2 条**（最近 LDL 1.9 < 2.6 达标 + statin_therapy_record 任务完成）
- PDC(LIPID) ≈ 0.83

**CFE feature 覆盖点**：DYSLIPIDEMIA_CONFIRMED、LDL_NOT_AT_GOAL_SECONDARY（需查 LDL 2.3 是否进此阈值）

---

### 📋 Persona 5: `liu_h3` — 刘阿姨（三高俱全，🆕 新建）

**临床画像**（按芹芹拍板）：
- **基本**：61 岁女，居民医保或职工医保（建议职工医保，退休前教师）
- **病史**：5 年前 HTN、3 年前 DM、近 2 年 LDL 持续偏高
- **管理**：社区签约，**依从性一般**（"时好时坏"）
- **复查**：最近一年多次门诊复诊、抽血、调药

**数据清单**：
| 表 | 条数 | 内容 |
|---|---|---|
| `health_profiles` | 1 条 | persona_key=liu_h3, name="刘阿姨"（可用"刘秀珍"符合 61 女常见名）, phone=13800138022, birth_date=1965-08-22, gender=女, insurance_type=职工医保, insurance_id=310110196508221234, doctor_name=张建国 |
| `chronic_diseases` | 3 条 | I10 高血压 moderate + E11 2 型糖尿病 moderate + E78.5 高脂血症 mild |
| `medical_visit_records` | 10 条 | 覆盖近 12 月，含 2 次 inpatient（2025-10 血糖控制调整住院 + 2026-02 血压波动）+ 5 次 outpatient 心内科/内分泌/全科 + 3 次 chronic_special。icd_code 混合 E11/I10/E78 |
| `lab_results` | 12 条 | HbA1c 3 条（7.8 / 7.5 / 7.3，**部分控制差**）+ LDL 3 条（3.1 / 2.6 / 2.2）+ TC 2 条 + FPG 2 条 + BP（vital）3 组 |
| `medication_records` | 5 条 | HTN：氨氯地平 PDC 0.75 + 缬沙坦 PDC 0.70；DM：二甲双胍 PDC 0.65 + 格列美脲 PDC 0.70；LIPID：阿托伐他汀 PDC 0.60 |
| `followup_tasks` | 3 条 completed | "hba1c_q3_check" + "bp_control_quarterly" + "statin_therapy_record"，近 6 月 |

**预期验证断言**：
- `populationLayer` = **L3**（慢病控制差 + MULTIMORBIDITY_HIGH：3 种慢病共存）
- `riskLevel` = **R2**
- `gap 数` = **25-35 条**（三高叠加，DM 14 + HTN 7 + LIPID 4 + COMBO 等）
- `auto-close` = **2-3 条**（LDL 最新 2.2 达标 < 2.6、部分 followup 完成）
- PDC 多桶：HTN 0.72 / DM 0.67 / LIPID 0.60 — **MED_ADHERENCE_LOW** feature 激活

**关键验证点**：
1. **多病共存** MULTIMORBIDITY_HIGH feature 触发
2. **联合规则** BP_CONTROL_DM（DM 合并 HTN，严控 BP <130/80）激活
3. **多桶 PDC** 各病各自独立算（本质是 CMS PDC 按治疗类分组的测试，但 drug_class 今天按 ICD 简化）

---

### 📋 Persona 6: `zhao_ascvd` — 赵叔（三高 + CHD 最高危，🆕 新建）

**临床画像**（按芹芹拍板）：
- **基本**：67 岁男，职工医保，退休公务员
- **病史**：3 年前支架（PCI）后、HTN 10 年、DM 7 年、高血脂 5 年
- **长期用药**：阿司匹林 + 他汀 + 降压 + 降糖
- **管理**：需二级预防长期管理
- **复查**：最近一年门诊 / 血脂 / 糖化 / 方案复核完整

**数据清单**：
| 表 | 条数 | 内容 |
|---|---|---|
| `health_profiles` | 1 条 | persona_key=zhao_ascvd, name="赵叔"（可用"赵国栋"符合 67 男退休公务员）, phone=13800138023, birth_date=1959-05-18, gender=男, insurance_type=职工医保, insurance_id=310110195905181234, doctor_name=张建国 |
| `chronic_diseases` | 4 条 | I25 冠心病 severe + I10 高血压 moderate + E11 2 型糖尿病 moderate + E78.5 高脂血症 moderate |
| `medical_visit_records` | 12 条 | 含 1 次 inpatient（2025-10 支架术后复查）+ 6 次 outpatient 心内/内分泌/全科 + 3 次 chronic_special + 2 次体检门诊。icd 混 I25/I10/E11/E78 |
| `lab_results` | 12 条 | HbA1c 3 条（6.8 / 6.5 / 6.7 **达标**）+ LDL 3 条（1.8 / 1.6 / 1.5 **达标**）+ TC 2 条 + lipid_panel 占位 1 条 + FPG 2 条 + 空腹血糖（肝功能附带）1 条 |
| `medication_records` | 6 条 | CHD 二级预防：阿司匹林肠溶 100mg PDC 0.92 + 阿托伐他汀 40mg PDC 0.88；HTN：氨氯地平 + 缬沙坦 PDC 平均 0.85；DM：二甲双胍 + 格列美脲 PDC 平均 0.80 |
| `followup_tasks` | 4 条 completed | "antiplatelet_review_record" + "statin_therapy_record" + "hba1c_q3_check" + "bp_control_quarterly"，近 6 月 |

**预期验证断言**：
- `populationLayer` = **L3** 或 **L4**（视 L4 定义——CVD 身份算 L4 的话就 L4；按当前代码是 L3 因为慢病+多病共存）
- `riskLevel` = **R2** 或 **R3**（67 男，既往 ACS/PCI, is_high_risk_disease=1 硬 R3）
- `gap 数` = **20-30 条**（ASCVD 4 + CHD 相关 4 + DM 14 + HTN 7 + LIPID 3 + COMBO）
- `auto-close` = **至少 6 条**（抗血小板/他汀/LDL 达标/HbA1c 达标/BP 达标/ASCVD_LIPID_ANNUAL 全通）
- PDC 各桶都 ≥ 0.8，**完全符合二级预防依从标准**
- CFE feature 覆盖点：**ASCVD_CONFIRMED**、**PCI_CABG_HISTORY**、**MULTIMORBIDITY_HIGH**、**DYSLIPIDEMIA_CONFIRMED**、**DM_CONTROLLED**（HbA1c 达标）、**HTN_CONTROLLED**

**关键验证点**：
1. **ASCVD 二级预防完整链路** — 抗血小板/他汀/LDL/血脂全套全通
2. **三高全控 + CHD 后期稳定** — populationLayer 应稳定在 L3，不应漂到 L4 急性期
3. **PDC 多桶全达标** — 代表系统"高危但管理好"的最理想患者
4. **gap 数最多但 CLOSED 比例最高** — 演示"系统能发现问题、也能自动确认达标"

---

## 五、横向验证矩阵（一张图看覆盖）

| persona | L | R | gap 预期 | auto-close 预期 | PDC 桶 | 核心 CFE feature |
|---|---|---|---|---|---|---|
| bf01_zhou HTN | L2 | R1 | 5-8 | ≥1 | HTN 0.90 | HTN_PRESENT + HTN_CONTROLLED |
| bf01_wu DM | L3 | R2 | 10-15 | 0 | DM 0.55 | DM_PRESENT + MED_ADHERENCE_LOW + DM_UNCONTROLLED |
| bf01_zhao CHD | L2 | R2 | 8-12 | ≥3 | CHD 0.85 | CHD_PRESENT + CHD_SECONDARY_PREVENTION |
| li_mother HTN+DM | L3 | R2 | 21 ✓ | 1 ✓ | — | 已验 ✓ |
| li_father CBVD | L5 | R3 | 11 ✓ | 3 ✓ | — | 已验 ✓ |
| **chen_lipid** LIPID | L1-L2 | R1 | 3-6 | ≥2 | LIPID 0.83 | DYSLIPIDEMIA_CONFIRMED + LDL_NOT_AT_GOAL |
| **liu_h3** 三高 | L3 | R2 | 25-35 | 2-3 | HTN 0.72/DM 0.67/LIPID 0.60 | MULTIMORBIDITY_HIGH + MED_ADHERENCE_LOW + DM_UNCONTROLLED |
| **zhao_ascvd** 三高+CHD | L3-L4 | R3 | 20-30 | ≥6 | 各 ≥0.8 | ASCVD_CONFIRMED + PCI_CABG_HISTORY + DM_CONTROLLED + HTN_CONTROLLED |

---

## 六、执行顺序（下次 session）

### 批 1（下次优先）— 补旧 3 persona
- 写 `V140__bf01_zhou_wu_zhao_data_enrichment.sql`
  - medical_visit_records +2/+3/+4 条
  - lab_results +3/+5/+4 条
  - medication_records 更新 + 新增
  - followup_tasks +2/+2/+3 条 completed
- **工作量**：30-45 分钟
- **验证**：跑 pipeline 看 3 persona 的 populationLayer / gap 数 / auto-close 是否符合上表预期

### 批 2（下次完整 session）— 新建 3 persona
- 写 `V141__persona_chen_lipid.sql`
- 写 `V142__persona_liu_h3_triple.sql`
- 写 `V143__persona_zhao_ascvd_max.sql`
- 每个 migration 含 health_profiles + chronic_diseases + 4 张数据表
- **工作量**：1-1.5 小时（新 persona 需完整画像）
- **验证**：同批 1

### 批 3（配套）— 多 persona E2E 脚本
- `Backlog/e2e/99-multi-persona-matrix.sh`
- 对 8 persona 跑 15 步简化验证（非完整 30 步 lifecycle）
- 产出 `Backlog/e2e/multi-persona-matrix-report.md`
- **工作量**：30-45 分钟

---

## 七、需要芹芹最终审的点

审过后即可进入批 1 执行。

1. **数据密度**是否合理（我按临床惯常做了估算，密度可能略高/低于真实医保）
2. **预期 populationLayer/riskLevel**是否和你对业务的判断一致（特别是 zhao_ascvd 到底是 L3 还是 L4）
3. **3 个新 persona 的姓名**（我建议了全名"陈建明/刘秀珍/赵国栋"，你拍板）
4. **persona_key 命名**（`chen_lipid` / `liu_h3` / `zhao_ascvd`，是否接受这种临床特征后缀？还是走 `bf02_chen` 延续 bf 系列编号？）
5. **PDC 数值**是否合理（我按临床"良好 0.85-0.90 / 一般 0.65-0.75 / 差 0.55"三档设的）
6. **CFE feature 覆盖**是否完整（有 `DYSLIPIDEMIA_CONFIRMED` / `ASCVD_CONFIRMED` / `PCI_CABG_HISTORY` / `MULTIMORBIDITY_HIGH` 这些 feature 定义吗？如果 V127 seed 里没有，这些 persona 对应的 feature 就算不出）

---

## 八、风险 / 工作外延

- **V127 CFE feature 定义** 可能没有完整覆盖所有病种（特别是 LIPID/ASCVD/PCI_CABG 子类），做 persona 时可能发现需要扩展 CFE feature_def
- **doctor_profiles** 里签约医生现在都是 `doc_main` 张建国，新 persona 全签同一医生合理（符合"社区签约家医"模型）
- **mapTierToRisk R4 命名**的决策（之前留待你拍）可能影响 gap 的 riskLevel 字段，建议一起拍了
- **drug_class CMS PDC 标准化**（PDC 专项待你拍 A/B/C）如果下轮做，会用到 liu_h3/zhao_ascvd 的多桶 PDC 数据做验证

---

# 规格 v2 升级 — 芹芹 2026-04-17 审核后补 3 层增强

## v2 变更说明

芹芹审 v1 后给 7.5/10，指出 3 个关键风险：
1. **没有"预期结果定义"** — v1 散文式断言不可机器读
2. **时间序列设计不明确** — 数据 measured_at 没精确到天
3. **多病种 PDC 分桶未验证** — V127 的 MED_ADHERENCE 是 7 病合并，会遮蔽

v2 补 3 层：机器读的 `expected_profiles.json` / 相对基准日时间轴 / V127 PDC 拆桶专项。

---

## v2-A 时间轴规范（强制）

### TEST_BASE_DATE 机制

**禁止** seed 里写死绝对日期（如 `'2026-03-15 10:00:00'`）。seed 必须用"相对基准日"语法：

| 语法 | MySQL | H2 MODE=MySQL | 语义 |
|---|---|---|---|
| **推荐** | `CURRENT_DATE - INTERVAL 15 DAY` | ✅ 支持 | 15 天前的日期 |
| 时间戳版 | `CURRENT_TIMESTAMP - INTERVAL 15 DAY` | ✅ 支持 | 15 天前的当前时刻 |

**TEST_BASE_DATE = Migration 应用那一刻的 `CURRENT_DATE`**。

因为 Flyway migration 只跑一次（schema_history 记录），应用时的 `CURRENT_DATE` 被锚定成数据的时间基准——之后不会变。E2E 每次重启 H2 跑新 migration 时，基准日自动更新为"当时今天"——保证任何时候跑 E2E，窗口期都不过期。

### 每条数据的 `days_ago` 标注

每 persona 详细卡的数据清单必须加 `days_ago` 列，对应 `CURRENT_DATE - INTERVAL {days_ago} DAY`：

```
visit 1: days_ago=15  → 2 周前的就诊
lab 1:   days_ago=10  → 10 天前的化验（窗口内，最新）
lab 2:   days_ago=40  → 40 天前的化验（同 90 天窗口，支撑连续 2 次判断）
lab 3:   days_ago=180 → 窗口外（不参与连续判断）
```

### 关键保证

每 persona 的 lab 时间分布必须保证：
- **最新 2 条在 windowDays 内** — 支持 VITAL_THRESHOLD 连续 2 次判断
- **最新 1 条在 365 天内** — 支持 LAB_VALUE（默认 365 窗口）
- **follow-up completed 在 within_days 内** — 支持 FORM_FIELD_PRESENT

不满足时间分布约束的 seed 等于无效数据，不能进 migration。

---

## v2-B PDC 必须按 ICD 分桶（V127 拆桶专项）

### 当前缺陷

V127 的 `MED_ADHERENCE_GOOD` 定义：
```json
{"type":"PDC_CHECK","params":{"icdPrefixes":["E10","E11","I10","I20","I25","J44","I50"],"operator":">=","threshold":0.8}}
```
**7 种病的药合并算 PDC 平均值**。

**问题**：
- HTN（I10）PDC=0.90 + COPD（J44）PDC=0.50 → 平均 0.70
- 规则判断"达标"用 ≥0.8，平均 0.70 说"不达标"——但 HTN 实际达标了，**HTN 的努力被 COPD 的差遮蔽**
- 反方向同理：HTN 不达标被 DM 的好遮蔽

### 本轮必修（批 2.7 新增）

**新 migration V144（批 2.7）**：将 `MED_ADHERENCE_GOOD` / `MED_ADHERENCE_LOW` **按 ICD 拆成 7 条独立 feature**：
- `MED_ADHERENCE_GOOD_HTN`（只查 I10 药 PDC）
- `MED_ADHERENCE_GOOD_DM`（E10/E11）
- `MED_ADHERENCE_GOOD_CHD`（I20/I25）
- `MED_ADHERENCE_GOOD_COPD`（J44）
- `MED_ADHERENCE_GOOD_HF`（I50）
- （对称 LOW 版本 5 条）

顺便加一条**聚合 feature** `MED_ADHERENCE_ANY_LOW`（任一病 PDC < 0.6）作为下游联合判断的触发点。

### 本轮验证范围

**先验证 HTN 桶**（bf01_zhou / liu_h3 / zhao_ascvd 都有 HTN 药），断言：
- `MED_ADHERENCE_GOOD_HTN` 对 zhou（0.90）/zhao_ascvd（0.85）应 TRUE
- `MED_ADHERENCE_GOOD_HTN` 对 liu_h3（0.72）应 FALSE
- **不应受 DM/LIPID 桶的值影响**

其他桶（DM/CHD/COPD 等）留下一轮验证。

### 执行顺序调整

```
批 1（下次）：补旧 3 persona 数据（V140）
批 2.7（紧接批 1）：V127 PDC 拆桶 migration（V144）
批 2（再下次）：新建 3 persona（V141-V143）
批 3（配套）：多 persona E2E + expected_profiles.json 验证
```

---

## v2-C expected_profiles.json 机器读断言源

独立文件 `Backlog/e2e/expected_profiles.json` 作为**多 persona 验证脚本**（批 3）的唯一断言源。格式见该文件。

验证脚本伪代码：
```
for persona in [8 persona]:
    run pipeline
    actual = fetch score-explain + evaluate + pdc_per_icd
    expected = load expected_profiles.json[persona]
    diff(actual, expected) → report mismatch
```

---

## v2 每 persona 时间轴精确表（覆盖 6 个补齐对象）

### bf01_zhou（HTN 单病）时间分布

| 数据类 | index | days_ago | 内容 |
|---|---|---|---|
| visit | 1 | 10 | outpatient / 社区卫生中心 / icd=I10 / cost=180 |
| visit | 2 | 50 | outpatient / 社区卫生中心 / icd=I10 / cost=160 |
| lab BP | 1 | 10 | systolic_bp=135, diastolic_bp=88, abnormal_flag=H |
| lab BP | 2 | 40 | systolic_bp=140, diastolic_bp=90, abnormal_flag=H |
| lab BP | 3 | 180 | systolic_bp=138, diastolic_bp=85 |
| medication | 1 update | - | drug_name=氨氯地平片 5mg qd, start=365天前, end=180天后, days_supply=365, days_covered=330, pdc=0.90 |
| followup | 1 | 30 | template=bp_control_quarterly, status=completed |
| followup | 2 | 90 | template=antihyp_adherence_review, status=completed |

### bf01_wu（DM 单病）时间分布

| 数据类 | index | days_ago | 内容 |
|---|---|---|---|
| visit | 1 | 15 | outpatient / 社区卫生中心 / icd=E11 |
| visit | 2 | 55 | outpatient / 社区卫生中心 / icd=E11 |
| visit | 3 | 100 | chronic_special / icd=E11 |
| lab HbA1c | 1 | 12 | hba1c=7.2, abnormal_flag=H（>7.0 目标）|
| lab HbA1c | 2 | 45 | hba1c=7.5, abnormal_flag=H |
| lab HbA1c | 3 | 180 | hba1c=7.8 |
| lab FPG | 1 | 12 | fpg=7.8 |
| lab FPG | 2 | 45 | fpg=8.2 |
| medication | 1 update | - | 二甲双胍 500mg bid, PDC=0.55（低依从）|
| medication | 2 new | - | 格列美脲 2mg qd, PDC=0.60 |
| followup | 1 | 35 | template=hba1c_q3_check, status=completed |
| followup | 2 | 90 | template=dm_foot_exam, status=completed |

### bf01_zhao（CHD 单病）时间分布

| 数据类 | index | days_ago | 内容 |
|---|---|---|---|
| visit | 1 | 20 | outpatient / 心内科 / icd=I25 |
| visit | 2 | 60 | outpatient / 心内科 / icd=I25 |
| visit | 3 | 120 | chronic_special / icd=I25 |
| visit | 4 | 200 | inpatient / 心内科 / icd=I25（支架术后复查）|
| lab LDL | 1 | 15 | ldl=1.7, abnormal_flag=N（<1.8 达标）|
| lab LDL | 2 | 45 | ldl=1.9 |
| lab LDL | 3 | 120 | ldl=2.1 |
| lab lipid_panel | 1 | 15 | 占位记录 |
| medication | 1 rebuild | - | 阿司匹林肠溶 100mg qd, PDC=0.85 |
| medication | 2 new | - | 阿托伐他汀钙 20mg qn, PDC=0.88 |
| followup | 1 | 30 | template=antiplatelet_review_record, status=completed |
| followup | 2 | 60 | template=statin_therapy_record, status=completed |
| followup | 3 | 90 | template=lipid_panel_check, status=completed |

### chen_lipid（纯高血脂 52 男，🆕）完整 seed

| 数据类 | index | days_ago | 内容 |
|---|---|---|---|
| health_profiles | 1 | - | chen_lipid / 陈建明 / 1974-03-10（52 岁）/ 男 / 职工医保 / 13800138021 / doc_main 签约 |
| chronic_diseases | 1 | - | 高脂血症 / ICD E78.5 / severity=mild |
| visit | 1 | 15 | outpatient / 三甲体检中心 / icd=E78 / 血脂复查 |
| visit | 2 | 100 | outpatient / 社区卫生中心 / icd=E78 / 调方案 |
| visit | 3 | 200 | outpatient / 三甲体检中心 / icd=E78 / 确诊 |
| visit | 4 | 360 | outpatient / 体检中心 / icd=E78 / 首次发现 |
| lab LDL | 1 | 15 | ldl=1.9, abnormal_flag=N（<2.6 达标）|
| lab LDL | 2 | 100 | ldl=2.3 |
| lab LDL | 3 | 200 | ldl=2.8 |
| lab TC | 1 | 15 | tc=4.7 |
| lab TC | 2 | 100 | tc=5.2 |
| lab TC | 3 | 200 | tc=5.8 |
| medication | 1 | - | 阿托伐他汀钙 20mg qn, start=120 天前, end=240 天后, days_supply=198, days_covered=165, pdc=0.83 |
| followup | 1 | 30 | template=statin_therapy_record, status=completed |
| followup | 2 | 90 | template=lipid_panel_check, status=completed |

### liu_h3（三高俱全 61 女，🆕）完整 seed

| 数据类 | index | days_ago | 内容 |
|---|---|---|---|
| health_profiles | 1 | - | liu_h3 / 刘秀珍 / 1965-08-22（61 岁）/ 女 / 职工医保 / 13800138022 / doc_main |
| chronic_diseases | 3 | - | I10 HTN moderate + E11 DM moderate + E78.5 LIPID mild |
| visit | 1-10 | 15/30/50/70/90/120/150/200/250/300 | 混合 outpatient / inpatient / chronic_special，icd 混 E11/I10/E78 |
| lab HbA1c | 1-3 | 15/45/180 | 7.3 / 7.5 / 7.8（部分控制差）|
| lab LDL | 1-3 | 15/90/200 | 2.2 / 2.6 / 3.1（部分达标）|
| lab BP | 1-3 | 15/45/90 | 142/92、140/90、138/88 |
| medication | 5 | - | 氨氯地平 0.75 / 缬沙坦 0.70 / 二甲双胍 0.65 / 格列美脲 0.70 / 阿托伐他汀 0.60 |
| followup | 3 | 30/60/90 | hba1c_q3_check / bp_control_quarterly / statin_therapy_record |

### zhao_ascvd（三高+CHD 67 男，🆕）完整 seed

| 数据类 | index | days_ago | 内容 |
|---|---|---|---|
| health_profiles | 1 | - | zhao_ascvd / 赵国栋 / 1959-05-18（67 岁）/ 男 / 职工医保 / 13800138023 / doc_main |
| chronic_diseases | 4 | - | I25 CHD severe + I10 HTN moderate + E11 DM moderate + E78.5 LIPID moderate |
| visit | 1-12 | 分布 15/30/55/75/100/130/160/200/250/300/350/400 | 含 1 次 inpatient（200 days_ago 支架术后复查）|
| lab HbA1c | 1-3 | 15/45/180 | 6.7 / 6.5 / 6.8（三个都达标）|
| lab LDL | 1-3 | 15/60/200 | 1.5 / 1.6 / 1.8（达标）|
| lab TC | 1-2 | 15/90 | 4.2 / 4.5 |
| lab lipid_panel | 1 | 15 | 占位 |
| lab FPG | 1-2 | 15/45 | 6.8 / 7.0 |
| medication | 6 | - | 阿司匹林 0.92 + 阿托伐他汀 0.88 + 氨氯地平 0.85 + 缬沙坦 0.85 + 二甲双胍 0.80 + 格列美脲 0.80 |
| followup | 4 | 30/60/75/90 | antiplatelet_review_record + statin_therapy_record + hba1c_q3_check + bp_control_quarterly |

---

## v2 最终执行顺序（完整版）

```
批 2.5 ← 本文档 v2 落定（已做）
批 1   V140: 补 bf01_zhou / wu / zhao 数据（按 v2-A 时间轴）
批 2.7 V144: V127 MED_ADHERENCE 按 ICD 拆 5+5 桶 + HTN 桶验证
批 2   V141: 新建 chen_lipid / V142: 新建 liu_h3 / V143: 新建 zhao_ascvd
批 3a  Backlog/e2e/expected_profiles.json（8 persona 断言源）
批 3b  Backlog/e2e/99-multi-persona-matrix.sh（按 expected 做 diff）
```

工作量估算（v2）：
- 批 1：45 分钟（加了时间轴精确化）
- 批 2.7：30 分钟（V127 拆桶 migration + HTN 桶验证）
- 批 2：1.5-2 小时（3 新 persona × 完整 seed）
- 批 3a：30 分钟（expected_profiles.json 8 persona × 8-10 字段）
- 批 3b：45 分钟（matrix.sh 脚本 + diff 报告）

合计约 **半天+**。

