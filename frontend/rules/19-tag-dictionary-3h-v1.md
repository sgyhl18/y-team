# 首批三高试点：CFE / Pathway / Workflow 标签与路径规则定稿 v1.0

> **状态**：芹芹 2026-04-19 拍板定稿
> **适用范围**：首批三高试点（高血压/糖尿病/血脂异常 + 三高合并 + ASCVD/CKD/卒中等并发症）
> **不适用**：肿瘤、长护、认知障碍 —— 后续另开 `tag-dictionary-cancer-v1` / `tag-dictionary-ltc-v1`
> **前置**：本规范是 feedback #31 规则引擎默认保守 + P7 双轴分层 + P8 状态驱动的工程落地

## 核心结论

本版本覆盖首批试点：
1. 高血压：HTN
2. 糖尿病：DM
3. 血脂异常：LIPID
4. 三高合并：任意 2 种或 3 种组合
5. 心脑血管并发症：ASCVD / CHD / PCI-CABG / MI / CBVD / STROKE
6. 肾脏并发症：CKD / DKD / albuminuria / eGFR 异常
7. 糖尿病足、胰岛素启用后强化监测等高风险状态

本文件定 4 件事：
1. **标签标准字典**：系统里每个标签到底是什么意思
2. **命名规则**：以后不能再乱用 `STROKE / V05 / C02 / disability` 这种混杂口径
3. **Pathway 入组规则**：谁可以进入哪条路径
4. **Pathway 退组规则**：什么情况下退出路径

另附一组 **Workflow 合并/压制/优先级规则**。

---

# 0. 开发执行总原则

```text
1. CFE feature ≠ Strat tag ≠ Pathway status ≠ Workflow action。
   四类对象必须分开，不允许混用。

2. PathwayEligibilityEngine 必须 fail-closed。
   不识别的 schema / tag / feature，一律不触发，不允许默认 return true。

3. 所有 pathway seed 只能引用本文件定义过的 tag / cfe / layer。
   未在字典中的字符串视为非法配置，必须 warn。

4. 本轮允许 legacy alias 兼容，但必须映射到 canonical code。
   例如 STROKE / V05_stroke_rehab 允许兼容，但内部要归一。

5. 疾病身份、病程阶段、准入条件、服务动作必须分轨。
   不能把"有病""处于康复期""达到准入阈值""要派任务"混成同一个标签。

6. Workflow 只做仲裁和合并，不重新判断疾病。
   疾病判断由 CFE / Stratification / Pathway 完成。
```

---

# 1. 标签标准字典

## 1.1 标签分类

| 类别                   | 说明           | 示例                                              |
| -------------------- | ------------ | ----------------------------------------------- |
| CFE Feature          | 规则引擎计算出的事实特征 | `DM_PRESENT`, `HTN_PRESENT`                     |
| Disease Tag          | 疾病身份标签       | `DX_DM`, `DX_HTN`                               |
| Risk / Composite Tag | 组合风险标签       | `RISK_H2_3H`, `RISK_H3`                         |
| Episode Tag          | 阶段/窗口期标签     | `EP_STROKE_REHAB`, `EP_POST_PCI_CABG_365D`      |
| Eligibility Tag      | 路径准入标签       | `ELIG_ASCVD_SECONDARY`, `ELIG_RENAL_PROTECTION` |

---

# 2. CFE Feature 标准字典

CFE Feature 是"事实判断"，不要直接当作 pathway 状态。Pathway 可以引用 CFE Feature，但必须通过 `requires_cfe`。

## 2.1 三高疾病身份类 CFE

| CFE Code        | 中文名    | TRUE 条件                         | FALSE 条件         | MISSING 处理 |
| --------------- | ------ | ------------------------------- | ---------------- | ---------- |
| `HTN_PRESENT`   | 高血压存在  | 有高血压诊断、慢病档案、长期降压药记录任一证据         | 明确无高血压诊断且无相关长期用药 | 不触发        |
| `DM_PRESENT`    | 糖尿病存在  | 有 2 型糖尿病诊断、慢病档案、降糖药/胰岛素长期记录任一证据 | 明确无糖尿病诊断且无相关用药   | 不触发        |
| `LIPID_PRESENT` | 血脂异常存在 | 有血脂异常诊断、LDL 异常记录、长期调脂药记录任一证据    | 明确无血脂异常且无相关用药    | 不触发        |

### 说明
- 这 3 个是首批试点的基础疾病识别。
- 不允许用 `H3`、`三高` 这种口语化字符串直接代替这 3 个 CFE。

## 2.2 三高组合类 CFE

| CFE Code                | 中文名       | TRUE 条件                                                             |
| ----------------------- | --------- | ------------------------------------------------------------------- |
| `H2_3H_PRESENT`         | 三高中任意两病合并 | `HTN_PRESENT / DM_PRESENT / LIPID_PRESENT` 中任意 2 个为 TRUE            |
| `H3_PRESENT`            | 三高齐全      | `HTN_PRESENT = TRUE AND DM_PRESENT = TRUE AND LIPID_PRESENT = TRUE` |
| `MULTI_CHRONIC_PRESENT` | 多慢病存在     | 三高中任意 2 个或合并 ASCVD / CKD / CBVD 等并发症                                |

## 2.3 心脑血管并发症类 CFE

| CFE Code           | 中文名        | TRUE 条件                                                                                          |
| ------------------ | ---------- | ------------------------------------------------------------------------------------------------ |
| `CHD_PRESENT`      | 冠心病存在      | 冠心病 / CAD / 缺血性心脏病诊断                                                                             |
| `MI_HISTORY`       | 心梗史        | 急性心肌梗死或既往心梗记录                                                                                    |
| `PCI_CABG_HISTORY` | PCI/CABG 史 | 支架、PCI、CABG、冠脉重建记录                                                                               |
| `CBVD_PRESENT`     | 脑血管病存在     | 脑卒中、脑梗、TIA、脑血管病诊断                                                                                |
| `STROKE_HISTORY`   | 脑卒中史       | 明确卒中/脑梗/脑出血后遗症记录                                                                                 |
| `ASCVD_CONFIRMED`  | ASCVD 确认   | `CHD_PRESENT OR MI_HISTORY OR PCI_CABG_HISTORY OR CBVD_PRESENT OR STROKE_HISTORY OR PAD_PRESENT` |

### 说明
- `ASCVD_CONFIRMED` 是二级预防路径的主入口。
- `CHD_PRESENT` 和 `CBVD_PRESENT` 是 ASCVD 的子来源。
- `STROKE_HISTORY` 是更窄的卒中史，不等同于所有脑血管病。

## 2.4 肾脏并发症类 CFE

| CFE Code              | 中文名     | TRUE 条件                      |
| --------------------- | ------- | ---------------------------- |
| `CKD_PRESENT`         | 慢性肾病存在  | CKD 诊断、eGFR 持续异常、肾病慢病档案      |
| `DKD_PRESENT`         | 糖尿病肾病存在 | 糖尿病 + 肾病诊断 / 尿蛋白异常 / eGFR 异常 |
| `ALBUMINURIA_PRESENT` | 白蛋白尿存在  | 尿微量白蛋白/尿蛋白阳性                 |
| `EGFR_LOW`            | eGFR 降低 | eGFR 低于系统阈值，阈值由 gap 配置表定义    |

## 2.5 糖尿病足与高风险状态 CFE

| CFE Code                  | 中文名            | TRUE 条件            |
| ------------------------- | -------------- | ------------------ |
| `DIABETIC_FOOT_PRESENT`   | 糖尿病足存在         | 糖尿病足、足溃疡、相关创面诊断    |
| `INSULIN_STARTED_90D`     | 90 天内启用胰岛素     | 近 90 天新增胰岛素记录      |
| `HYPOGLYCEMIA_EVENT_180D` | 180 天内低血糖事件    | 急诊/诊断/记录提示低血糖事件    |
| `ACUTE_CV_EVENT_180D`     | 180 天内心脑血管急性事件 | 心梗、卒中、TIA、急性冠脉综合征等 |

## 2.6 指标与依从性类 CFE

| CFE Code                   | 中文名          | TRUE 条件          |
| -------------------------- | ------------ | ---------------- |
| `HBA1C_RECENT_90D`         | 90 天内有 HbA1c | 近 90 天有 HbA1c 检验 |
| `LDL_RECENT_180D`          | 180 天内有 LDL  | 近 180 天有 LDL 检验  |
| `BP_RECENT_30D`            | 30 天内有血压记录   | 近 30 天有血压记录      |
| `MED_ADHERENCE_GOOD_HTN`   | 高血压药依从性好     | HTN PDC ≥ 0.8    |
| `MED_ADHERENCE_GOOD_DM`    | 糖尿病药依从性好     | DM PDC ≥ 0.7     |
| `MED_ADHERENCE_GOOD_LIPID` | 调脂药依从性好      | LIPID PDC ≥ 0.8  |
| `MED_ADHERENCE_GOOD_CHD`   | 冠心病相关用药依从性好  | CHD PDC ≥ 0.8    |
| `MED_ADHERENCE_LOW_HTN`    | 高血压药依从性差     | HTN PDC < 0.6    |
| `MED_ADHERENCE_LOW_DM`     | 糖尿病药依从性差     | DM PDC < 0.6     |
| `MED_ADHERENCE_LOW_LIPID`  | 调脂药依从性差      | LIPID PDC < 0.6  |
| `MED_ADHERENCE_LOW_CHD`    | 冠心病相关用药依从性差  | CHD PDC < 0.6    |

PDC 是 HGI 健康分与慢病管理里非常关键的行为指标。

---

# 3. Strat Tag 标准字典

## 3.1 疾病身份标签

| Canonical Tag | 中文名      | 来源 CFE            | Legacy Alias | 是否可直接触发 Pathway |
| ------------- | -------- | ----------------- | ------------ | --------------- |
| `DX_HTN`      | 高血压人群    | `HTN_PRESENT`     | `HTN`        | 是               |
| `DX_DM`       | 糖尿病人群    | `DM_PRESENT`      | `DM`         | 是               |
| `DX_LIPID`    | 血脂异常人群   | `LIPID_PRESENT`   | `LIPID`      | 是               |
| `DX_CHD`      | 冠心病人群    | `CHD_PRESENT`     | `CHD`        | 是               |
| `DX_CBVD`     | 脑血管病人群   | `CBVD_PRESENT`    | `CBVD`       | 是，需叠加 layer     |
| `DX_STROKE`   | 脑卒中人群    | `STROKE_HISTORY`  | `STROKE`     | 是，需叠加 layer     |
| `DX_ASCVD`    | ASCVD 人群 | `ASCVD_CONFIRMED` | `ASCVD`      | 是               |

## 3.2 三高组合风险标签

| Canonical Tag        | 中文名       | 生成条件                     | 用途                 |
| -------------------- | --------- | ------------------------ | ------------------ |
| `RISK_H2_3H`         | 三高中任意两病合并 | 三高中任意 2 个 CFE 为 TRUE     | 进入三高合并管理           |
| `RISK_H3`            | 三高齐全      | HTN + DM + LIPID 全部 TRUE | 进入三高综合管理           |
| `RISK_MULTI_CHRONIC` | 多慢病       | 任意 2 个以上慢病/并发症           | 风险分层与 workflow 优先级 |
| `RISK_COMPLEX_3H`    | 复杂三高      | 三高 + ASCVD/CKD/CBVD 任一   | 高优先级管理             |

## 3.3 并发症与二级预防标签

| Canonical Tag           | 中文名          | 生成条件                                                            | 用途                   |
| ----------------------- | ------------ | --------------------------------------------------------------- | -------------------- |
| `ELIG_ASCVD_SECONDARY`  | ASCVD 二级预防准入 | `ASCVD_CONFIRMED = TRUE`                                        | ASCVD 二级预防 pathway   |
| `ELIG_CHD_SECONDARY`    | 冠心病二级预防准入    | `CHD_PRESENT OR MI_HISTORY OR PCI_CABG_HISTORY`                 | CHD/ASCVD 用药与 LDL 管理 |
| `ELIG_STROKE_SECONDARY` | 卒中二级预防准入     | `CBVD_PRESENT OR STROKE_HISTORY`                                | 卒中后风险因素管理            |
| `ELIG_RENAL_PROTECTION` | 肾保护管理准入      | `CKD_PRESENT OR DKD_PRESENT OR ALBUMINURIA_PRESENT OR EGFR_LOW` | 肾脏保护 pathway         |
| `ELIG_DIABETIC_FOOT`    | 糖尿病足管理准入     | `DM_PRESENT AND DIABETIC_FOOT_PRESENT`                          | 糖尿病足专项管理             |

## 3.4 Episode / 阶段标签

| Canonical Tag           | 中文名                | 生成条件                          | Legacy Alias       |
| ----------------------- | ------------------ | ----------------------------- | ------------------ |
| `EP_STROKE_REHAB`       | 脑卒中康复期             | 卒中/脑梗后遗症 + 当前仍需康复/随访          | `V05_stroke_rehab` |
| `EP_POST_MI_180D`       | 心梗后 180 天窗口        | `MI_HISTORY` 且事件在 180 天内      | 无                  |
| `EP_POST_PCI_CABG_365D` | PCI/CABG 后 365 天窗口 | `PCI_CABG_HISTORY` 且术后 365 天内 | 无                  |
| `EP_INSULIN_START_90D`  | 胰岛素启用后 90 天        | `INSULIN_STARTED_90D = TRUE`  | 无                  |
| `EP_POST_ACUTE_CV_180D` | 急性心脑血管事件后 180 天    | `ACUTE_CV_EVENT_180D = TRUE`  | 无                  |

---

# 4. 主层级 Layer 规则

| Layer | 中文名      | 典型人群                       | Pathway 用途    |
| ----- | -------- | -------------------------- | ------------- |
| `L1`  | 低风险/健康管理 | 无三高或仅预防提醒                  | 不进入三高 pathway |
| `L2`  | 单慢病稳定    | HTN/DM/LIPID 单病，近期无明显异常    | 单病 pathway    |
| `L3`  | 多病或控制欠佳  | 两种慢病，或单病明显未达标              | 三高合并/强化管理     |
| `L4`  | 复杂慢病/并发症 | 三高、ASCVD、CKD、CBVD 等        | 高优先级 pathway  |
| `L5`  | 事件后/高危窗口 | 卒中、心梗、PCI/CABG 后窗口期或严重功能风险 | 事件/康复 pathway |

### 强制规则
```text
1. Layer 只能由 StratificationEngine 输出。
2. Pathway 可以用 requires_layer 判断，但不能自己计算 layer。
3. 没有 layer 时，requires_layer 条件视为不满足。
```

---

# 5. 命名规则

## 5.1 CFE 命名

```text
疾病存在：<DISEASE>_PRESENT
既往史：<EVENT>_HISTORY
确认类：<DOMAIN>_CONFIRMED
近期窗口：<EVENT>_<WINDOW>
依从性：MED_ADHERENCE_GOOD_<DOMAIN> / MED_ADHERENCE_LOW_<DOMAIN>
```

## 5.2 Strat Tag 命名

```text
疾病身份：DX_<DISEASE>
组合风险：RISK_<CONCEPT>
路径准入：ELIG_<CONCEPT>
事件阶段：EP_<CONCEPT>_<WINDOW>
```

## 5.3 Pathway 命名

```text
PW_<DOMAIN>_<PURPOSE>
```

## 5.4 Workflow Bundle 命名

```text
BUNDLE_<DOMAIN>_<ACTION>
```

## 5.5 禁止命名

以下不允许再新增：`disability / stroke / cancer / h3 / old_person / bad_control / risk_high`

原因：语义太粗，无法判断属于疾病、阶段、风险还是路径。如需保留旧值，只能作为 legacy alias，不作为 canonical code。

---

# 6. Pathway 入组规则

## 6.1 PathwayEligibilityEngine 必须支持的 schema

```json
{
  "any_of": [
    {
      "requires_cfe": ["DM_PRESENT"],
      "requires_layer": ["L2", "L3", "L4", "L5"]
    },
    {
      "requires_strat_tag": ["DX_DM"]
    }
  ]
}
```

必须支持：`any_of` / `all_of` / `not` / `requires_cfe` / `requires_layer` / `requires_strat_tag` / `requires_any_cfe` / `requires_all_cfe` / `requires_any_strat_tag` / `requires_all_strat_tag`

### Fail-closed 规则

```text
1. 不识别 schema：return false
2. CFE = MISSING：positive condition 视为 false
3. tag 不在字典：return false + warn
4. layer 缺失：requires_layer 视为 false
5. any_of 为空：false
6. all_of 为空：false
```

## 6.2 单病 Pathway

### `PW_HTN_MANAGEMENT`

```yaml
pathway_code: PW_HTN_MANAGEMENT
name: 高血压管理路径
entry:
  any_of:
    - requires_cfe: [HTN_PRESENT]
    - requires_strat_tag: [DX_HTN]
exit:
  any_of:
    - requires_cfe: [HTN_PRESENT_FALSE_CONFIRMED]
    - requires_strat_tag: [DATA_CORRECTION_NO_HTN]
```

### `PW_DM_MANAGEMENT`

```yaml
pathway_code: PW_DM_MANAGEMENT
name: 糖尿病管理路径
entry:
  any_of:
    - requires_cfe: [DM_PRESENT]
    - requires_strat_tag: [DX_DM]
exit:
  any_of:
    - requires_cfe: [DM_PRESENT_FALSE_CONFIRMED]
    - requires_strat_tag: [DATA_CORRECTION_NO_DM]
notes:
  - 不因 HbA1c 缺失退组。
  - HbA1c 缺失触发 Care Gap，不触发退组。
```

### `PW_LIPID_MANAGEMENT`

```yaml
pathway_code: PW_LIPID_MANAGEMENT
name: 血脂异常管理路径
entry:
  any_of:
    - requires_cfe: [LIPID_PRESENT]
    - requires_strat_tag: [DX_LIPID]
exit:
  any_of:
    - requires_cfe: [LIPID_PRESENT_FALSE_CONFIRMED]
    - requires_strat_tag: [DATA_CORRECTION_NO_LIPID]
notes:
  - 血脂管理路径不等于 ASCVD 二级预防。
```

## 6.3 三高合并 Pathway

### `PW_3H_COMORBID_MANAGEMENT`

覆盖 HTN+DM / HTN+LIPID / DM+LIPID / HTN+DM+LIPID。

```yaml
pathway_code: PW_3H_COMORBID_MANAGEMENT
name: 三高合并综合管理路径
entry:
  any_of:
    - requires_cfe: [H2_3H_PRESENT]
    - requires_strat_tag: [RISK_H2_3H]
    - requires_strat_tag: [RISK_H3]
exit:
  any_of:
    - requires_cfe: [H2_3H_PRESENT_FALSE_CONFIRMED]
    - requires_strat_tag: [DATA_CORRECTION_NO_H2_3H]
notes:
  - 任意两种三高疾病并存即可进入。
  - 三高齐全时附加 RISK_H3 标签。
  - 不取代单病 pathway，但 workflow 会合并任务，避免重复派单。
```

## 6.4 ASCVD 二级预防 Pathway

### `PW_ASCVD_SECONDARY_PREVENTION`

```yaml
pathway_code: PW_ASCVD_SECONDARY_PREVENTION
name: ASCVD 二级预防路径
entry:
  any_of:
    - requires_cfe: [ASCVD_CONFIRMED]
    - requires_cfe: [CHD_PRESENT]
    - requires_cfe: [MI_HISTORY]
    - requires_cfe: [PCI_CABG_HISTORY]
    - requires_cfe: [CBVD_PRESENT]
    - requires_strat_tag: [ELIG_ASCVD_SECONDARY]
    - requires_strat_tag: [DX_ASCVD]
exit:
  any_of:
    - requires_strat_tag: [DATA_CORRECTION_NO_ASCVD]
    - all_of:
        - not:
            requires_cfe: [ASCVD_CONFIRMED]
        - not:
            requires_cfe: [CHD_PRESENT]
        - not:
            requires_cfe: [MI_HISTORY]
        - not:
            requires_cfe: [PCI_CABG_HISTORY]
        - not:
            requires_cfe: [CBVD_PRESENT]
```

### 关键业务边界
```text
HTN + DM + LIPID ≠ ASCVD_CONFIRMED
三高是高危因素，不等于二级预防。
```

## 6.5 脑卒中 / 脑血管病 Pathway

### `PW_STROKE_REHAB`

```yaml
pathway_code: PW_STROKE_REHAB
name: 脑卒中康复与风险因素管理路径
entry:
  any_of:
    - requires_strat_tag: [EP_STROKE_REHAB]
    - requires_strat_tag: [V05_stroke_rehab]   # legacy alias，仅兼容
    - requires_strat_tag: [DX_STROKE]
    - requires_strat_tag: [STROKE]             # legacy alias，仅兼容
    - all_of:
        - requires_cfe: [CBVD_PRESENT]
        - requires_layer: [L4, L5]
exit:
  any_of:
    - requires_strat_tag: [DATA_CORRECTION_NO_STROKE]
    - all_of:
        - not:
            requires_cfe: [CBVD_PRESENT]
        - not:
            requires_strat_tag: [DX_STROKE]
        - not:
            requires_strat_tag: [EP_STROKE_REHAB]
    - all_of:
        - requires_cfe: [CBVD_PRESENT]
        - requires_layer: [L1, L2, L3]
        - not:
            requires_strat_tag: [EP_STROKE_REHAB]
notes:
  - 本轮兼容 STROKE 与 V05_stroke_rehab，后续统一到 DX_STROKE / EP_STROKE_REHAB。
  - CBVD_PRESENT + L4/L5 可以入组。
  - CBVD_PRESENT 但仅 L2/L3 时，不自动进入康复路径，可进入 ASCVD 二级预防路径。
```

## 6.6 肾保护 Pathway

### `PW_RENAL_PROTECTION`

```yaml
pathway_code: PW_RENAL_PROTECTION
name: 三高肾脏保护路径
entry:
  any_of:
    - requires_cfe: [CKD_PRESENT]
    - requires_cfe: [DKD_PRESENT]
    - requires_cfe: [ALBUMINURIA_PRESENT]
    - requires_cfe: [EGFR_LOW]
    - requires_strat_tag: [ELIG_RENAL_PROTECTION]
exit:
  any_of:
    - requires_strat_tag: [DATA_CORRECTION_NO_CKD]
    - all_of:
        - not:
            requires_cfe: [CKD_PRESENT]
        - not:
            requires_cfe: [DKD_PRESENT]
        - not:
            requires_cfe: [ALBUMINURIA_PRESENT]
        - not:
            requires_cfe: [EGFR_LOW]
```

## 6.7 糖尿病足 Pathway

### `PW_DIABETIC_FOOT`

```yaml
pathway_code: PW_DIABETIC_FOOT
name: 糖尿病足专项管理路径
entry:
  all_of:
    - requires_cfe: [DM_PRESENT]
    - requires_cfe: [DIABETIC_FOOT_PRESENT]
exit:
  any_of:
    - requires_strat_tag: [DATA_CORRECTION_NO_DIABETIC_FOOT]
    - all_of:
        - requires_cfe: [DM_PRESENT]
        - not:
            requires_cfe: [DIABETIC_FOOT_PRESENT]
```

## 6.8 胰岛素启用后监测 Pathway

### `PW_INSULIN_START_MONITORING`

```yaml
pathway_code: PW_INSULIN_START_MONITORING
name: 胰岛素启用后强化监测路径
entry:
  any_of:
    - requires_cfe: [INSULIN_STARTED_90D]
    - requires_strat_tag: [EP_INSULIN_START_90D]
exit:
  any_of:
    - not:
        requires_cfe: [INSULIN_STARTED_90D]
notes:
  - 这是阶段性 pathway，不是永久慢病 pathway。
  - 用于启用胰岛素后 90 天内的低血糖风险、用药教育、血糖监测闭环。
```

---

# 7. Pathway 退组总规则

## 7.1 慢病身份路径退组

适用于：`PW_HTN_MANAGEMENT` / `PW_DM_MANAGEMENT` / `PW_LIPID_MANAGEMENT`

```text
慢病身份路径不因单次数据缺失自动退组。
只有以下情况退组：
1. 明确数据纠错
2. 诊断撤销
3. 人员离档/死亡/不再纳入试点
```

## 7.2 组合路径退组

适用于：`PW_3H_COMORBID_MANAGEMENT`

```text
如果三高中仅剩 0 或 1 个疾病身份，且连续 2 次评估均不满足 H2_3H_PRESENT，可退组三高合并路径。
但仍保留对应单病 pathway。
```

## 7.3 事件/阶段路径退组

适用于：`PW_STROKE_REHAB` / `PW_INSULIN_START_MONITORING` / `PW_POST_MI_180D` / `PW_POST_PCI_CABG_365D`

```text
事件/阶段路径可随窗口期结束退组。
但如果仍有 ASCVD/CBVD 等二级预防证据，应转入或保留 ASCVD_SECONDARY_PREVENTION，不应完全消失。
```

## 7.4 二级预防路径退组

适用于：`PW_ASCVD_SECONDARY_PREVENTION`

```text
ASCVD 二级预防路径原则上不因近期无事件退组。
只有 ASCVD 证据被明确纠错或撤销，才退组。
```

## 7.5 并发症专项路径退组

适用于：`PW_RENAL_PROTECTION` / `PW_DIABETIC_FOOT`

```text
并发症专项路径以专项证据为准。
证据消失不等于立即退组，需满足：
1. 相关 CFE 不再成立
2. 没有进行中的专项任务
3. 非人工豁免/数据缺失导致
```

---

# 8. Workflow 规则

## 8.1 Workflow 输入

```text
允许消费：
1. CFE features
2. Strat tags
3. Pathway enrollments
4. CareGap open/closed/overdue
5. Existing task status

禁止重新计算：
1. 疾病是否存在
2. 是否 ASCVD
3. 是否三高
4. 是否卒中
```

## 8.2 优先级规则

| 场景                              | 优先级         |
| ------------------------------- | ----------- |
| L5 + 急性事件后窗口                    | URGENT      |
| STROKE_REHAB / ASCVD + 高优先级 gap | HIGH        |
| RISK_H3 / RISK_COMPLEX_3H       | HIGH        |
| H2_3H + 逾期 gap                  | MEDIUM-HIGH |
| 单病 + 一般 gap                     | MEDIUM      |
| 稳定单病例行复查                        | LOW         |

## 8.3 合并规则

### 规则 W1：三高合并任务合并
```text
如果 PW_3H_COMORBID_MANAGEMENT active：
- HTN / DM / LIPID 的例行随访任务合并成 BUNDLE_3H_INTEGRATED_REVIEW
- 不重复派 3 个单病随访
```

### 规则 W2：ASCVD 优先于单纯血脂管理
```text
如果 PW_ASCVD_SECONDARY_PREVENTION active：
- LDL / statin 相关任务走 ASCVD 二级预防口径
- suppress 普通 LIPID primary-prevention 任务
```

### 规则 W3：卒中路径不压掉三高管理，但要合并展示
```text
如果 PW_STROKE_REHAB active 且存在 DM/HTN/LIPID：
- 生成 BUNDLE_STROKE_RISK_FACTOR_CONTROL
- 将血压、血糖、血脂任务合并为卒中后风险因素控制包
- 不单独重复派 3 个慢病随访包
```

### 规则 W4：肾保护路径不替代 DM/HTN 管理
```text
如果 PW_RENAL_PROTECTION active：
- 保留 DM/HTN 基础管理任务
- 额外生成肾功能/尿蛋白/用药安全检查任务
```

### 规则 W5：胰岛素启用后任务优先
```text
如果 PW_INSULIN_START_MONITORING active：
- 血糖监测、低血糖教育、用药随访优先级升高
- DM 常规随访合并进胰岛素启动包
```

## 8.4 压制规则

| 被压制任务         | 压制条件           | 替代任务                                |
| ------------- | -------------- | ----------------------------------- |
| 单病 DM 例行随访    | H3 综合包已生成      | `BUNDLE_3H_INTEGRATED_REVIEW`       |
| 单病 HTN 例行随访   | H3 综合包已生成      | `BUNDLE_3H_INTEGRATED_REVIEW`       |
| 单病 LIPID 例行随访 | ASCVD 二级预防包已生成 | `BUNDLE_ASCVD_SECONDARY_PREVENTION` |
| 普通 DM 随访      | 胰岛素启动包已生成      | `BUNDLE_INSULIN_START_MONITORING`   |
| 普通卒中二级预防提醒    | 卒中康复包已生成       | `BUNDLE_STROKE_RISK_FACTOR_CONTROL` |

## 8.5 Workflow 输出必须保留 sourceRef

```json
{
  "decisionType": "SUPPRESS",
  "sourceObjectCode": "DM_ROUTINE_FOLLOWUP",
  "targetBundleCode": "BUNDLE_3H_INTEGRATED_REVIEW",
  "reasonCode": "MERGED_BY_3H_COMORBID_PATHWAY"
}
```

不能只隐藏任务，否则以后解释不了为什么没派。

---

# 9. 开发实现要求

## 9.1 PathwayEligibilityEngine 必改

必须支持：`any_of / all_of / not / requires_cfe / requires_layer / requires_strat_tag / requires_any_cfe / requires_all_cfe / requires_any_strat_tag / requires_all_strat_tag`

必须禁止：`fall-through return true`

统一改为：`unknown condition -> false`

## 9.2 Legacy alias 兼容

```yaml
legacy_alias:
  HTN: DX_HTN
  DM: DX_DM
  LIPID: DX_LIPID
  CHD: DX_CHD
  STROKE: DX_STROKE
  ASCVD: DX_ASCVD
  V05_stroke_rehab: EP_STROKE_REHAB
```

### 规则
```text
1. seed 可以临时写 legacy alias，但引擎进入判断前必须 normalize。
2. 日志中必须提示 legacy alias used。
3. 新 seed 禁止继续使用 legacy alias。
```

## 9.3 Dictionary 校验

系统启动或 migration 后跑一次校验：
```text
1. pathway_def.entry_criteria_json 中引用的 CFE 是否存在
2. 引用的 strat tag 是否在字典中
3. 引用的 layer 是否在 L1-L5 中
4. 未识别项 warn
5. unknown schema error
```

## 9.4 建议新增表或配置文件

最小实现可以先用 JSON/YAML 配置：
```text
rule-dictionary/tags-3h-v1.yml
rule-dictionary/pathways-3h-v1.yml
rule-dictionary/workflow-3h-v1.yml
```

后续再迁移入表。

---

# 10. 开发落地版本摘要

```text
本轮确认三高试点标签规范 v1.0：

1. CFE feature、Strat tag、Pathway status、Workflow action 必须分开。
2. PathwayEligibilityEngine 必须 fail-closed，禁止未知 schema 默认 true。
3. 三高基础 CFE：HTN_PRESENT / DM_PRESENT / LIPID_PRESENT。
4. 三高组合 CFE：H2_3H_PRESENT / H3_PRESENT / MULTI_CHRONIC_PRESENT。
5. ASCVD 并发症 CFE：CHD_PRESENT / MI_HISTORY / PCI_CABG_HISTORY / CBVD_PRESENT / STROKE_HISTORY / ASCVD_CONFIRMED。
6. 统一 Strat tag：DX_HTN / DX_DM / DX_LIPID / DX_CHD / DX_CBVD / DX_STROKE / DX_ASCVD。
7. 三高组合标签：RISK_H2_3H / RISK_H3 / RISK_COMPLEX_3H。
8. 二级预防标签：ELIG_ASCVD_SECONDARY / ELIG_CHD_SECONDARY / ELIG_STROKE_SECONDARY。
9. Episode 标签：EP_STROKE_REHAB / EP_POST_MI_180D / EP_POST_PCI_CABG_365D / EP_INSULIN_START_90D。
10. STROKE 和 V05_stroke_rehab 只作为 legacy alias，分别映射到 DX_STROKE 和 EP_STROKE_REHAB。
11. 首批启用 pathway：
   PW_HTN_MANAGEMENT
   PW_DM_MANAGEMENT
   PW_LIPID_MANAGEMENT
   PW_3H_COMORBID_MANAGEMENT
   PW_ASCVD_SECONDARY_PREVENTION
   PW_STROKE_REHAB
   PW_RENAL_PROTECTION
   PW_DIABETIC_FOOT
   PW_INSULIN_START_MONITORING
12. Workflow 必须合并三高重复任务，ASCVD 二级预防优先于普通血脂管理，卒中路径合并血压/血糖/血脂风险因素控制任务。
```

---

## 最终一句话

> **三高试点从今天开始统一用 CFE Feature → Strat Tag → Pathway → Workflow 四层规则，不再允许 seed、代码、前端各自理解标签。系统必须先读字典，再读规则；读不懂就不触发。**
