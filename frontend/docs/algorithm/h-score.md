# H 分算法规范

**来源文档**：`/docs/H分_代码合并（最终）_0122.pdf`（V11.2，Stata 实现）
**前端接口**：`frontend/api.ts → ScoreExplainData.hDimensions`
**Mock 数据**：`frontend/api.ts → MOCK_SCORE_EXPLAIN`

> ⚠️ 改动任何 H 分相关代码前，必须对照本文档。禁止自行编造维度名称或权重。

---

## 一、人群分流

```
is_healthy = (burden_score == 0) AND (tag_htn == 0)
```

| 人群 | 模块组合 | 满分 |
|---|---|---|
| **健康人群**（is_healthy = 1） | M1(30) + M2(20) + M4(50) | 100 |
| **患病人群**（is_healthy = 0） | M1(30) + M2(20) + M3_PDC(20) + M3_CHECK(30) | 100 |

**风险分层**（risk_level）：
- `L1`：默认
- `L2`：(tag_htn + tag_dm_uncomp + tag_dm_comp + tag_lip) ≥ 2
- `L3`：tag_cvd=1 OR tag_renal=1 OR tag_meta_cancer=1

---

## 二、Module 1 — 并发症/共病负担（满分 30）

```
M1 = 30 − (burden_score × 3)，下限 0，上限 30
```

### 2.1 疾病标签与权重（burden_score 构成）

**成人（age > 18）— CCI 权重：**

| 权重 | 疾病标签 |
|---|---|
| 0.5 | tag_htn（高血压） |
| 1 | tag_mi / tag_chf / tag_pvd / tag_cvd / tag_dementia / tag_copd / tag_rheuma / tag_ulcer / tag_liver_mild / tag_dm_uncomp |
| 2 | tag_hemi / tag_renal / tag_cancer / tag_dm_comp |
| 3 | tag_liver_severe |
| 6 | tag_meta_cancer / tag_aids |

**儿童（age ≤ 18）— PCI 权重：**

| 权重 | 疾病标签 |
|---|---|
| 1 | tag_pci_resp（哮喘，需≥2次诊断） |
| 2 | tag_pci_chd / tag_pci_heme / tag_pci_endo / tag_pci_peri |
| 3 | tag_pci_neuro / tag_pci_renal |
| 4 | tag_pci_cancer |

**互斥规则（严重覆盖轻度）：**
- `tag_dm_comp=1` → `tag_dm_uncomp=0`
- `tag_meta_cancer=1` → `tag_cancer=0`
- `tag_liver_severe=1` → `tag_liver_mild=0`

**多次诊断规则（需≥2次就诊记录才确认）：**
- tag_copd、tag_ulcer、tag_pci_resp

---

## 三、Module 2 — 住院/急诊稳定性（满分 20）

```
M2 = 20
  − 10 × n_rescue_12m        （年度急救）
  − 6  × n_inpt_12m          （年度住院）
  − 2  × n_er_12m            （年度急诊）
  − 3  × n_rescue_recent     （近6月急救，权重×0.3）
  − 1.8× n_inpt_recent       （近6月住院，权重×0.3）
  − 0.6× n_er_recent         （近6月急诊，权重×0.3）
  − 4  × n_inpt_repeat30     （30天再入院）
  − 2  × n_er_repeat30       （30天急诊复诊）
  下限 0，上限 20
```

> 无任何住院/急诊记录 → M2 = 20（满分，无记录=健康）

**排除项**（不纳入计数）：
- 产科就诊（med_type 51/52/2106/2107）
- 服务类（1103/41/18/9904/990103）
- Z51 诊断（治疗过程记录）

---

## 四、Module 3A — 用药依从 PDC（满分 20，仅患病人群）

### PDC 计算规则

```
PDC = 覆盖天数之和 / 分母天数（首次取药到评估日，上限365天）
```

1. 需≥2次购药记录才纳入计算
2. 每次供药天数 = round(规格 × 包装数 × 数量 / DDD日剂量)
3. 携带前推算法（carry-forward）：避免重叠计算
4. 多药品取各药 PDC 评分的**均值**

### PDC → 评分映射

| PDC 区间 | 得分 |
|---|---|
| PDC ≥ 80% | **20 分** |
| 60% ≤ PDC < 80% | **15 分** |
| PDC < 60% | **10 分** |

---

## 五、Module 3B — 检查检验依从（满分 30，仅患病人群）

**起始分 30，按以下规则扣减，下限 0。**

### 糖尿病（tag_dm=1）

| 条件 | 扣分 |
|---|---|
| 糖化血红蛋白（HbA1c）未做 | −6 |
| HbA1c 做了但频次不达标（L3要求2次/年） | −1.5 |
| 尿白蛋白肌酐比（UACR）未做 | −3 |
| 眼底检查未做 | −3 |

### 高血压（tag_htn=1）

| 条件 | 扣分 |
|---|---|
| 肾功能未做 | −4.5 |
| 血钾未做 | −1.5 |
| 心电图未做（HTN 或 CVD 均适用） | −1.5 |
| L3 级且同型半胱氨酸（Hcy）未做 | −1.5 |

### 血脂/心血管（tag_lip=1 OR tag_cvd=1）

| 条件 | 扣分 |
|---|---|
| 脂四项未做 | −6 |
| 脂四项做了但频次不达标 | −1.5 |
| tag_lip=1 且肝功能未做 | −1.5 |

### L3 高危影像（CVD/renal/DM/HTN/LIP 中有L3标志）

| 条件 | 扣分 |
|---|---|
| 颈动脉超声和心脏超声均未做 | −4.5 |

---

## 六、Module 4 — 预防筛查（满分 50，仅健康人群）

分值累加，总分 `min(累加值, 50)`。各年龄段**只取本组**加分项，非累计。

### 青年组（18 ≤ age < 35）最高 12 分（女）/ 12 分（男）

| 条件 | 加分 |
|---|---|
| 基础检查已做 | +2 |
| 血常规 + 尿常规均已做 | +2 |
| 肝肾功能已做 | +3 |
| 女性 + 宫颈癌筛查已做 | +5 |

### 中青年组（35 ≤ age < 50）最高 21 分（女）/ 16 分（男）

| 条件 | 加分 |
|---|---|
| 代谢检查（血糖/血脂）已做 | +5 |
| 腹部超声已做 | +3 |
| 甲状腺功能已做 | +3 |
| 肺部筛查已做 | +5 |
| 女性 + 乳腺癌或宫颈癌筛查已做 | +5 |

### 中老年组（50 ≤ age < 65）最高 26 分

| 条件 | 加分 |
|---|---|
| 颈动脉超声已做 | +8 |
| 肺部筛查已做 | +8 |
| 肠道筛查已做 | +5 |
| 女性 + 骨密度已做 | +5 |
| 男性 + PSA 前列腺癌筛查已做 | +5 |

### 老年组（age ≥ 65）最高 13 分

| 条件 | 加分 |
|---|---|
| 心脏超声或心电图已做 | +5 |
| 肝肾功能已做 | +3 |
| 颈动脉超声已做 | +5 |

---

## 七、汇总公式

```
// 患病人群
H_score = M1 + M2 + M3_PDC + M3_CHECK

// 健康人群
H_score = 30 + 20 + M4

// 缺失值处理
M2 缺失 → 补 20（无记录=无住院=满分）
M3_PDC 缺失 → 补 0
M3_CHECK 缺失 → 补 0
M4 缺失 → 补 0

// 最终处理
H_score = round(H_score)
H_score = clamp(H_score, 0, 100)
```

---

## 八、前端 Persona 对应

| Persona | is_healthy | burden_score 构成 | 模块 |
|---|---|---|---|
| li_main | **true** | 0（无诊断） | M1(30)+M2(20)+M4 |
| li_wife | **true** | 0（无诊断） | M1(30)+M2(20)+M4 |
| li_child | **true** | 0（无儿童标签） | M1(30)+M2(20)+M4 |
| li_father | **false** | tag_cvd(1)+tag_hemi(2)+tag_htn(0.5)=3.5 | M1(19)+M2+M3_PDC+M3_CHECK |
| li_mother | **false** | tag_dm_uncomp(1)+tag_htn(0.5)=1.5 | M1(25)+M2+M3_PDC+M3_CHECK |
