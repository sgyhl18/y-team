# BF-03 CARE GAP 引擎 — 业务专家审核表

> **审核目的**：确认 33 人物 x 26 条规则的 eligibility 判定在临床上合理
> **审核日期**：2026-04-02
> **Harness 结果**：33/33 ALL GREEN（Python 基准 = Java 后端，逻辑一致）
> **一手源文档**：`HGI-RuleEngine/2.五大引擎/6）Care Gap 120条规则，识别缺口.md`

---

## 一、规则总览（26 条）

### HTN 系列（10 条）

| # | gap_code | 名称 | GapType | eligibility 条件 |
|---|---|---|---|---|
| 1 | HTN_BP_CTRL | 血压达标管理 | OUTCOME | 诊断含 HTN (I10-I15) |
| 2 | HTN_BP_MEAS_Q3 | 季度血压测量 | PROCESS | 诊断含 HTN |
| 3 | HTN_BP_MEAS_Q1 | 年度血压综合评估 | SCREENING | 诊断含 HTN |
| 4 | HTN_ANTIHYP_REVIEW | 降压方案审查 | PROCESS | 诊断含 HTN **且** 有降压药记录 |
| 5 | HTN_ANTIHYP_ADHERE | 降压药依从性评估 | PROCESS | 诊断含 HTN **且** 有降压药记录 |
| 6 | HTN_LIFESTYLE | 生活方式干预宣教 | PROCESS | 诊断含 HTN |
| 7 | HTN_DIET_ASSESS | 饮食评估 | SCREENING | 诊断含 HTN |
| 8 | HTN_SMOKE_SCREEN | 吸烟状态筛查 | SCREENING | 诊断含 HTN |
| 9 | HTN_RENAL_MONITOR | 肾功能监测 | SCREENING | 诊断含 HTN |
| 10 | HTN_CARDIO_RISK | 心血管风险综合评估 | SCREENING | 诊断含 HTN **且** 年龄 >= 40 |

### DM 系列（14 条）

| # | gap_code | 名称 | GapType | eligibility 条件 |
|---|---|---|---|---|
| 11 | DM_HBA1C_CTRL | 糖化血红蛋白达标 | OUTCOME | 诊断含 DM (E10-E14) |
| 12 | DM_HBA1C_Q3 | 季度糖化血红蛋白检测 | SCREENING | 诊断含 DM |
| 13 | DM_HBA1C_Q1 | 年度HbA1c综合评估 | SCREENING | 诊断含 DM |
| 14 | DM_FPG_MEAS | 空腹血糖监测 | PROCESS | 诊断含 DM |
| 15 | DM_INSULIN_REVIEW | 胰岛素方案复查 | PROCESS | 诊断含 DM **且** 降糖药含"胰岛素" |
| 16 | DM_MED_ADHERE | 降糖药依从性评估 | PROCESS | 诊断含 DM **且** 有降糖药记录 |
| 17 | DM_FOOT_EXAM | 足部检查 | SCREENING | 诊断含 DM |
| 18 | DM_EYE_EXAM | 眼底检查 | SCREENING | 诊断含 DM |
| 19 | DM_RENAL_FUNC | 肾功能检测 | SCREENING | 诊断含 DM |
| 20 | DM_LDL_CTRL | LDL胆固醇达标 | OUTCOME | 诊断含 DM |
| 21 | DM_BP_CTRL | 糖尿病血压达标 | OUTCOME | 诊断含 DM |
| 22 | DM_DIET_COUNSEL | 糖尿病饮食宣教 | PROCESS | 诊断含 DM |
| 23 | DM_EXERCISE | 运动处方执行 | PROCESS | 诊断含 DM |
| 24 | DM_EDU | 糖尿病自我管理教育 | CLOSURE | 诊断含 DM |

### COMBO 系列（2 条）

| # | gap_code | 名称 | GapType | eligibility 条件 |
|---|---|---|---|---|
| 25 | COMBO_CHRONIC_MGMT | 高血压+糖尿病综合管理 | PROCESS | 诊断含 HTN **且** 诊断含 DM |
| 26 | COMBO_CLOSURE_POST_REF | 上转回转闭环管理 | CLOSURE | 诊断含 HTN **且** has_active_referral = true |

---

## 二、ICD 映射规则

| 疾病缩写 | ICD 前缀范围 | 匹配逻辑 |
|---|---|---|
| HTN | I10, I11, I12, I13, I14, I15 | `enrolleeIcd == prefix` 或 `enrolleeIcd.startsWith(prefix + ".")` |
| DM | E10, E11, E12, E13, E14 | 同上 |

**示例**：E11.2（糖尿病肾病）匹配 DM，因为 `"E11.2".startsWith("E11.")` = true

---

## 三、33 人物逐人审核

### A 组：触发 GAP 的人物（13 人）

---

#### #2 周大爷 62M — HTN 稳定管理

| 项目 | 值 |
|---|---|
| **ICD** | I10（原发性高血压） |
| **用药** | 高血压药 (ICD=I10, PDC=90%) |
| **转诊** | 无 |
| **命中 GAP (10)** | HTN_BP_CTRL, HTN_BP_MEAS_Q3, HTN_BP_MEAS_Q1, HTN_ANTIHYP_REVIEW, HTN_ANTIHYP_ADHERE, HTN_LIFESTYLE, HTN_DIET_ASSESS, HTN_SMOKE_SCREEN, HTN_RENAL_MONITOR, HTN_CARDIO_RISK |

**判定逻辑**：
- I10 匹配 HTN → 8 条仅需 HTN 诊断的规则全部命中
- 有 I10 降压药记录 → HTN_ANTIHYP_REVIEW + HTN_ANTIHYP_ADHERE 命中
- 年龄 62 >= 40 → HTN_CARDIO_RISK 命中

**临床合理性**：高血压患者需要定期血压监测、用药审查、生活方式干预、肾功能监测、心血管风险评估 — **合理**

---

#### #3 吴阿姨 58F — DM 管理一般

| 项目 | 值 |
|---|---|
| **ICD** | E11（2型糖尿病） |
| **用药** | 糖尿病药 (ICD=E11, PDC=54.8%) |
| **转诊** | 无 |
| **命中 GAP (13)** | DM_HBA1C_CTRL, DM_HBA1C_Q3, DM_HBA1C_Q1, DM_FPG_MEAS, DM_MED_ADHERE, DM_FOOT_EXAM, DM_EYE_EXAM, DM_RENAL_FUNC, DM_LDL_CTRL, DM_BP_CTRL, DM_DIET_COUNSEL, DM_EXERCISE, DM_EDU |
| **未命中** | DM_INSULIN_REVIEW（药名"糖尿病"不含"胰岛素"） |

**判定逻辑**：
- E11 匹配 DM → 12 条仅需 DM 诊断的规则命中
- 有 E11 降糖药记录 → DM_MED_ADHERE 命中
- 药名"糖尿病"不含"胰岛素" → DM_INSULIN_REVIEW 不命中

**临床合理性**：糖尿病患者需要 HbA1c/血糖监测、并发症筛查（足、眼、肾）、血脂血压管理、饮食运动教育。非胰岛素用户不做胰岛素方案复查 — **合理**

---

#### #5 李大爷 72M — CVD+偏瘫+HTN

| 项目 | 值 |
|---|---|
| **ICD** | I63（脑梗）, G81（偏瘫）, I10（高血压） |
| **用药** | 高血压药 (I10, PDC=85%), 脑血管病药 (I63, PDC=80%) |
| **转诊** | 无 |
| **命中 GAP (10)** | 10 条 HTN 系列（同周大爷） |
| **未命中** | DM 系列（无 DM 诊断）, COMBO 系列（无 DM 诊断） |

**判定逻辑**：
- I10 匹配 HTN → 全部 HTN 规则命中
- I63/G81 不在 HTN/DM ICD 范围内 → 不额外触发
- 无 E10-E14 → 不触发 DM/COMBO

**临床合理性**：脑卒中+高血压患者，HTN 管理缺口全部适用。脑卒中本身有独立的康复路径（非 CARE GAP 范畴，属于 Pathway 引擎），不在当前 26 条规则中 — **合理**

---

#### #6 孙阿姨 65F — DM+HTN 双慢病

| 项目 | 值 |
|---|---|
| **ICD** | E11, E11.2（糖肾）, I10 |
| **用药** | 糖尿病药 (E11, PDC=92%), 高血压药 (I10, PDC=95%) |
| **转诊** | 无 |
| **命中 GAP (24)** | 10 HTN + 13 DM + 1 COMBO_CHRONIC_MGMT |
| **未命中** | DM_INSULIN_REVIEW（非胰岛素）, COMBO_CLOSURE_POST_REF（无转诊） |

**判定逻辑**：
- I10 → 全部 HTN 规则 (10)
- E11/E11.2 → 全部 DM 规则除 INSULIN_REVIEW (13)
- HTN + DM 同时存在 → COMBO_CHRONIC_MGMT (1)
- 无 active_referral → COMBO_CLOSURE_POST_REF 不命中

**临床合理性**：HTN+DM 双慢病管理最为复杂，需要两套监测方案 + 综合管理。24 条缺口 = HTN 全套 + DM 全套 + 综合管理，是临床指南推荐的标准管理内容 — **合理**

**审核要点**：这是缺口最多的典型 profile，确认 24 条是否会给家医造成过大工作量？实际中这些缺口的 DUE 日期是错开的（ROLLING 90d/180d/365d），不会同时到期。

---

#### #8 王先生 50M — HTN 零取药

| 项目 | 值 |
|---|---|
| **ICD** | I10 |
| **用药** | 高血压药 (I10, PDC=0%，有记录但未取药) |
| **命中 GAP (10)** | 全部 10 条 HTN |

**判定逻辑**：
- 有 I10 降压药记录（哪怕 PDC=0）→ HTN_ANTIHYP_REVIEW/ADHERE 命中
- PDC 值不影响 eligibility（eligibility 只看"有没有记录"，PDC 影响的是关闭条件）

**临床合理性**：零取药的高血压患者更需要依从性评估和方案审查 — **合理**

**审核要点**：PDC=0 的患者应该优先收到 HTN_ANTIHYP_ADHERE 提醒，当前系统只判断 eligibility，优先级排序由 riskLevel 和 kpiContribution 权重决定。

---

#### #10 钱奶奶 78F — CVD+DM+糖肾

| 项目 | 值 |
|---|---|
| **ICD** | I63（脑梗）, E11, E11.2（糖肾） |
| **用药** | 糖尿病药 (E11, PDC=70%), 脑血管病药 (I63, PDC=55%) |
| **命中 GAP (13)** | 13 条 DM 系列 |
| **未命中** | HTN 系列（无 I10-I15）, DM_INSULIN_REVIEW, COMBO |

**判定逻辑**：
- E11/E11.2 匹配 DM → 13 条 DM 规则命中
- I63 不在 HTN 范围 → 不触发 HTN 规则
- 无 HTN → COMBO 不命中

**临床合理性**：糖尿病+糖肾患者，DM 管理全套适用。**注意**：此患者有脑梗史但未诊断 HTN，如果临床上她实际有高血压（脑梗患者大概率有），那么 ICD 数据可能不完整。这是数据质量问题，不是规则问题 — **合理（需关注数据完整性）**

---

#### #21 金先生 60M — HTN PDC=79%（边界）

| 项目 | 值 |
|---|---|
| **ICD** | I10 |
| **用药** | 高血压药 (I10, PDC=79%) |
| **命中 GAP (10)** | 全部 10 条 HTN |

**审核要点**：PDC=79% 在 eligibility 阶段无影响（eligibility 只看有无诊断/用药，不看 PDC 值）。PDC 的作用在 close condition 阶段（如 HTN_ANTIHYP_ADHERE 的关闭条件需 PDC>=80%）— **合理**

---

#### #22 方女士 60F — HTN PDC=81%（边界）

| 项目 | 值 |
|---|---|
| **ICD** | I10 |
| **用药** | 高血压药 (I10, PDC=81%) |
| **命中 GAP (10)** | 全部 10 条 HTN |

**审核要点**：与金先生对比——eligibility 完全相同。差异仅在 close condition 阶段：方女士 PDC=81% >= 80% 可能更快关闭某些 gap — **合理**

---

#### #31 马女士 52F — DM + 胰岛素（边界测试）

| 项目 | 值 |
|---|---|
| **ICD** | E11 |
| **用药** | 胰岛素 (ICD=E11, PDC=85%，药名="胰岛素") |
| **命中 GAP (14)** | 13 DM + **DM_INSULIN_REVIEW** |

**判定逻辑**：
- E11 → 12 条 DM 基础规则
- 有 E11 降糖药 → DM_MED_ADHERE
- 药名"胰岛素"匹配 `last_dm_meds contains "胰岛素"` → **DM_INSULIN_REVIEW** 命中

**临床合理性**：胰岛素用户需要额外的方案复查（剂量调整、注射技术、低血糖风险）— **合理**

**审核要点**：这是唯一触发 DM_INSULIN_REVIEW 的 persona，确认药名匹配逻辑。Java 端用 `diseaseName.contains("胰岛素")`，如果实际数据中药名叫"门冬胰岛素"或"甘精胰岛素"也能匹配。

---

#### #32 高先生 39M — HTN 年龄边界

| 项目 | 值 |
|---|---|
| **ICD** | I10 |
| **用药** | 高血压药 (I10, PDC=70%) |
| **年龄** | **39 岁** |
| **命中 GAP (9)** | HTN 系列 **除** HTN_CARDIO_RISK |
| **未命中** | HTN_CARDIO_RISK（age=39 < 40） |

**判定逻辑**：
- I10 → 基础 HTN 规则命中
- 年龄 39 < 40 → HTN_CARDIO_RISK 的 `age gte 40` 条件不满足

**临床合理性**：心血管风险综合评估（含 Framingham/ASCVD 评分）指南推荐 40 岁以上开始常规筛查。39 岁不做此项筛查 — **合理**

**审核要点**：如果高先生明年满 40 岁，系统应在下次评估时自动纳入 HTN_CARDIO_RISK。

---

#### #33 于先生 55M — HTN + 活跃转诊

| 项目 | 值 |
|---|---|
| **ICD** | I10 |
| **用药** | 高血压药 (I10, PDC=88%) |
| **转诊** | **有活跃转诊** |
| **命中 GAP (11)** | 10 HTN + **COMBO_CLOSURE_POST_REF** |
| **未命中** | COMBO_CHRONIC_MGMT（需 HTN+DM，无 DM） |

**判定逻辑**：
- I10 → 全部 HTN 规则 (10)
- HTN + has_active_referral=true → COMBO_CLOSURE_POST_REF (1)

**临床合理性**：上转回转闭环管理确保转诊后有随访跟进。HTN 患者转诊后（如专科就诊、住院后回社区）需要闭环管理 — **合理**

**审核要点**：COMBO_CLOSURE_POST_REF 是 EVENT_TRIGGERED 类型，实际生产中应由转诊事件触发（而非常规评估）。当前测试通过 `has_active_referral` flag 模拟。

---

### B 组：零命中人物（20 人）

以下人物 **不应触发任何 CARE GAP**（均不含 HTN/DM 诊断），系统判定结果全部为 0 gaps：

| # | 人物 | ICD | 疾病 | 命中 | 临床合理性 |
|---|---|---|---|---|---|
| 1 | 陈女士 38F | 无 | 健康人群 | 0 | 无慢病不触发 |
| 4 | 赵师傅 55M | I25 | 冠心病 | 0 | CHD 不在 HTN/DM 范畴，有独立 CHD 管理路径（待 Phase C 120 条扩展） |
| 7 | 郑大叔 68M | J44+I25 | COPD+冠心病 | 0 | 同上，COPD/CHD 有独立管理路径 |
| 9 | 小明 10M | J45 | 哮喘 | 0 | 哮喘不在 26 条规则范围 |
| 11 | 黄先生 45M | Z82.3 | 家族糖尿病史 | 0 | 家族史 ≠ 确诊 DM |
| 12 | 蔡大爷 70M | I48 | 房颤 | 0 | 房颤有独立管理路径 |
| 13 | 沈先生 68M | I50 | 心衰 | 0 | 心衰有独立管理路径 |
| 14 | 许女士 55F | C34 | 肺癌 | 0 | 肿瘤有独立管理路径 |
| 15 | 邱先生 48M | C18 | 结肠癌 | 0 | 同上 |
| 16 | 何先生 58M | N18.6+Z49.1 | 终末期肾病+透析 | 0 | 透析有独立管理路径 |
| 17 | 潘奶奶 80F | W01 | 跌倒 | 0 | 跌倒预防不在 CARE GAP 范畴 |
| 18 | 龚大爷 75M | G30 | 阿尔茨海默 | 0 | 认知障碍有独立管理路径 |
| 19 | 小杨 17M | 无 | 健康儿童 | 0 | 无慢病 |
| 20 | 小林 19F | 无 | 健康成人 | 0 | 无慢病 |
| 23 | 田女士 25F | E71 | 罕见病 | 0 | E71 不在 E10-E14（DM）范围 |
| 24 | 魏先生 42M | K50 | 克罗恩 | 0 | IBD 有独立管理路径 |
| 25 | 任女士 50F | M05 | 类风湿 | 0 | 免疫病有独立管理路径 |
| 26 | 陆先生 72M | C34+Z51.5 | 肺癌姑息 | 0 | 肿瘤有独立管理路径 |
| 27 | 曹先生 62M | N18.5 | CKD G5 | 0 | 肾病有独立管理路径 |
| 28 | 丁阿姨 73F | S72 | 股骨骨折 | 0 | 外伤不在 CARE GAP 范畴 |
| 29 | 叶先生 56M | I21 | 心梗术后 | 0 | AMI 有独立管理路径 |
| 30 | 袁奶奶 82F | Z74 | 照护依赖 | 0 | 失能照护不在 CARE GAP 范畴 |

**B 组审核结论**：当前 26 条规则仅覆盖 HTN + DM + COMBO，所有非 HTN/DM 疾病正确地不触发。Phase C 扩展到 120 条后，部分 B 组人物将触发相应病种的 CARE GAP（如赵师傅的 CHD 系列、蔡大爷的房颤系列等）。

---

## 四、规则覆盖度统计

### 按规则统计（哪些规则被哪些 persona 触发）

| gap_code | 触发人数 | 触发 persona |
|---|---|---|
| HTN_BP_CTRL | 7 | 周大爷/李大爷/孙阿姨/王先生/金先生/方女士/高先生/于先生 |
| HTN_BP_MEAS_Q3 | 7 | 同上 |
| HTN_BP_MEAS_Q1 | 7 | 同上 |
| HTN_LIFESTYLE | 7 | 同上 |
| HTN_DIET_ASSESS | 7 | 同上 |
| HTN_SMOKE_SCREEN | 7 | 同上 |
| HTN_RENAL_MONITOR | 7 | 同上 |
| HTN_ANTIHYP_REVIEW | 7 | 同上（全部有降压药记录） |
| HTN_ANTIHYP_ADHERE | 7 | 同上 |
| HTN_CARDIO_RISK | 6 | 同上 **除** 高先生（39 岁 < 40） |
| DM_HBA1C_CTRL | 4 | 吴阿姨/孙阿姨/钱奶奶/马女士 |
| DM_HBA1C_Q3 | 4 | 同上 |
| DM_HBA1C_Q1 | 4 | 同上 |
| DM_FPG_MEAS | 4 | 同上 |
| DM_FOOT_EXAM | 4 | 同上 |
| DM_EYE_EXAM | 4 | 同上 |
| DM_RENAL_FUNC | 4 | 同上 |
| DM_LDL_CTRL | 4 | 同上 |
| DM_BP_CTRL | 4 | 同上 |
| DM_DIET_COUNSEL | 4 | 同上 |
| DM_EXERCISE | 4 | 同上 |
| DM_EDU | 4 | 同上 |
| DM_MED_ADHERE | 4 | 同上（全部有降糖药记录） |
| DM_INSULIN_REVIEW | **1** | **仅** 马女士（药名含"胰岛素"） |
| COMBO_CHRONIC_MGMT | **1** | **仅** 孙阿姨（同时有 HTN+DM） |
| COMBO_CLOSURE_POST_REF | **1** | **仅** 于先生（HTN + active referral） |

**26/26 规则全部被至少 1 个 persona 触发** — 覆盖率 100%

---

## 五、需要业务确认的问题

### Q1: 吴阿姨（DM, PDC=54.8%）不触发 DM_INSULIN_REVIEW — 是否正确？

**当前逻辑**：DM_INSULIN_REVIEW 要求 `last_dm_meds contains "胰岛素"`，吴阿姨的药名是"糖尿病"（口服降糖药），不含"胰岛素"。

**确认**：非胰岛素用户不需要胰岛素方案复查 — 是否正确？

### Q2: 钱奶奶（I63+E11+E11.2）不触发 HTN 系列 — 是否正确？

**当前逻辑**：HTN 要求 ICD 在 I10-I15 范围，I63（脑梗）不在此范围。钱奶奶没有 HTN 诊断。

**确认**：如果钱奶奶实际有高血压但 ICD 数据缺失，这是数据质量问题还是规则问题？（建议：数据质量问题，规则本身正确）

### Q3: 孙阿姨 24 条缺口的工作量是否可控？

**当前逻辑**：HTN+DM 双慢病触发 10+13+1=24 条。

**缓解因素**：
- 各缺口 DUE 日期不同（90d/180d/365d ROLLING 或 CALENDAR）
- 工单系统按优先级排序（kpiContribution 权重）
- 家医可以在单次随访中同时处理多个缺口

**确认**：24 条是否需要设置上限？还是信任调度系统错开处理？

### Q4: 赵师傅（CHD I25）零命中 — Phase C 是否需要 CHD 系列规则？

**当前状态**：26 条规则仅覆盖 HTN/DM/COMBO。冠心病（I25）、COPD（J44）、心衰（I50）等有独立的管理需求但未纳入。

**确认**：Phase C 扩展到 120 条是否为 P1 优先级？还是先稳定 26 条后再扩展？

### Q5: COMBO_CLOSURE_POST_REF 的转诊状态来源？

**当前实现**：`has_active_referral` 存储在 `health_profiles` 表的一个布尔字段中。

**生产环境**：转诊状态应来自独立的转诊表（referral_records），当有未关闭的转诊单时自动为 true。

**确认**：Phase B 的布尔字段实现是否满足当前测试需求？转诊表的对接放在哪个迭代？

---

## 六、审核结论

| 维度 | 结论 |
|---|---|
| **规则覆盖率** | 26/26 规则全部被测试覆盖 (100%) |
| **正面测试** | 13 个 HTN/DM persona 命中正确的缺口组合 |
| **负面测试** | 20 个非 HTN/DM persona 全部为 0 gaps |
| **边界测试** | age=39 排除 HTN_CARDIO_RISK; PDC=79%/81% 不影响 eligibility; 胰岛素药名匹配 |
| **ICD 匹配** | E11.2→DM (prefix match), I63→不匹配 HTN (正确排除) |
| **Harness 一致性** | Python 基准 = Java 后端, 33/33 EXACT MATCH |

**审核人签字**：__________________ **日期**：__________________

**审核意见**：

- [ ] 全部通过，可进入 Phase C
- [ ] 有修改意见（见备注）
- [ ] 需要补充测试用例

**备注**：

