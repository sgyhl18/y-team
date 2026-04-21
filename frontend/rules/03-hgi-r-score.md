# R 分算法规范（未来医疗费用风险分层）

**来源文档**：`/docs/R分-2.pdf`（Stata GLM + 风险分层实现）
**前端接口**：`frontend/api.ts → ScoreExplainData.pBreakdown.rTier / rCoeff`
**作用**：R 分是 P 分的输入（提供 pred_cost），也是 HGI 总分的调整系数

> ⚠️ R 分是后端离线批量计算结果，前端**不做实时计算**，只展示分层标签和系数。

---

## 一、概念定位

R 分回答"**未来发生高额医疗费用的风险有多大**"。

- 通过 GLM(Gamma) 模型预测个人年度医疗费用
- 将预测费用与同组（性别×年龄段）均值比较，得出相对风险 RR
- 按 RR 百分位分为 R0/R1/R2/R3 四档

---

## 二、全局参数

| 参数 | 值 |
|---|---|
| `feature_year` | 2023 |
| `target_year` | 2024 |
| `feature_year_new` | 2024（用于预测2025） |

---

## 三、GLM 模型特征工程

**保险类型**：
```
is_employee = 1  险种代码 ∈ {310, 320, 370, 340}（职工/公务员/离休/企业补充）
is_employee = 0  居民医保
```

**年龄分组**：
```
age_group = 1: age < 18
age_group = 2: 18 ≤ age < 45
age_group = 3: 45 ≤ age < 65
age_group = 4: age ≥ 65
```

**医疗利用特征**（排除产科）：
- `log_history_cost` = ln(total_history_cost + 1)
- `inpatient_count`（99分位截断）
- `outpatient_count`（99分位截断）

**临床特征**：`cci_proxy`（与 H 分 M1 完全相同的 CCI/PCI 权重）

**硬性高风险标志**：
```
is_high_risk_disease = 1  若 tag_cvd=1 OR tag_renal=1 OR tag_meta_cancer=1
```

---

## 四、GLM 模型

```stata
glm cost_modeling
    i.age_group i.性别 i.is_employee
    log_history_cost inpatient_count outpatient_count cci_proxy
    , family(gamma) link(log)
```

输出：`pred_cost`（预测年度医疗费用 = max(0, mu−1)）

---

## 五、风险分层

```
RR = pred_cost / group_mean_cost（按性别×age_group 分组）
risk_rank = RR 的百分位排名（1–100）

R0: risk_rank ≤ 60        低风险（底部60%）
R1: 60 < risk_rank ≤ 85   中低风险
R2: 85 < risk_rank ≤ 95   中高风险
R3: risk_rank > 95         高风险（顶部5%）

硬性覆盖：is_high_risk_disease = 1 → 强制 R3
```

---

## 六、r(R) 系数 — 对 HGI 总分的调整

```
HGI = round(100 × (H/100) × (P/100) × F × r(R))
```

| R 分层 | r(R) | 效果 |
|---|---|---|
| R0 | **1.03** | +3% 奖励 |
| R1 | **1.00** | 中性 |
| R2 | **0.97** | −3% |
| R3 | **0.94** | −6%（最大惩罚） |

---

## 七、F 系数（保障稳妥系数）

| f（灾难性支出概率） | F 值 |
|---|---|
| f < 10% | ≈ 1.0 |
| 10% ≤ f < 50% | 1.0 → 0.60（线性递减） |
| f ≥ 50% | 0.60（下限） |
| 罕见病患者 | 0.70（放宽下限） |

---

## 八、Persona R 分层

| Persona | 年龄段 | R 分层 | 理由 |
|---|---|---|---|
| li_main | ag2（中青年） | **R1** | 无疾病，pred_cost 中等 |
| li_wife | ag2（中青年） | **R0** | 年轻女性，pred_cost 低 |
| li_father | ag4（老年） | **R3** | CVD → is_high_risk_disease=1 强制 |
| li_mother | ag3/4（老年） | **R2** | DM+HTN，pred_cost 高于均值 |
| li_child | ag1（儿童） | **R0** | pred_cost 极低 |

---

## 九、模型验证指标

| 指标 | 值 |
|---|---|
| AUC（HGI 反向） | 0.874 |
| KS | 0.589 |
| 小扰动稳定性 | r ≈ 0.998，RMSE ≈ 2.35 |

---

## 十、家庭综合 HGI 算法（方案4：风险管理达标率加权）

### 设计目标
使不同人口结构的家庭（年轻三口之家 vs 三代同堂）可以公平比较：
评价的不是"你家成员有多健康"，而是"你家成员在各自健康条件下管理得有多好"。

### R 档基准 HGI（R_BASELINES）

| R 档 | 基准值 | 含义 |
|---|---|---|
| R0 | **88** | 低风险人群通过良好健康管理可达到的HGI上限 |
| R1 | **80** | 中低风险人群基准 |
| R2 | **68** | 中高风险（慢病可控）人群基准 |
| R3 | **56** | 高风险（严重慢病）人群基准 |

> 注：基准值依据HGI公式 `H×P×F×r(R)` 推算：R3人群r(R)=0.94，H分受疾病负担拉低，P分受高OOP拉低，综合上限约56分。

### 计算公式

```
MgmtRate_i = HGI_i / R_BASELINES[R_tier_i]
FamilyHGI  = clamp( round( mean(MgmtRate_i) × 75 ), 0, 100 )
```

其中：
- `MgmtRate_i`：第i位成员的管理达标率，>1 表示超出基准预期
- `× 75`：75分对应"所有成员恰好达到基准"的家庭分，与个人HGI量纲保持一致
- `clamp(·, 0, 100)`：防止边界溢出

### 跨家庭对比示例

| 家庭类型 | 简单平均HGI | 方案4 FamilyHGI | 差异说明 |
|---|---|---|---|
| 年轻三口（均R0，HGI ~90） | 90 | 77 | 健康但未完成预防任务，管理率偏低 |
| 三代同堂（含R2/R3老人，老人管理良好） | 72 | 82 | 老人超出基准，体现家庭照护努力 |

### 用 li 家庭验证

| 成员 | HGI | R档 | 基准 | 达标率 |
|---|---|---|---|---|
| 我(li_main) | 81 | R1 | 80 | 1.013 |
| 妻子(li_wife) | 83 | R0 | 88 | 0.943 |
| 父亲(li_father) | 72 | R3 | 56 | **1.286** ← 超出预期 |
| 母亲(li_mother) | 76 | R2 | 68 | **1.118** ← 超出预期 |
| 孩子(li_child) | 92 | R0 | 88 | 1.045 |
| **均值** | — | — | — | **1.081** |
| **FamilyHGI** | — | — | — | **round(1.081×75) = 81** ✓ |

### 前端数据结构

每位成员需提供 `rTier`（R0/R1/R2/R3）字段，
接口扩展见 `frontend/api.ts WeeklyReportData.familyHgi.memberBreakdown`。

### 冻结约束

- ❌ 禁止修改 R_BASELINES 中四个基准值（需与精算重新核定后才能调整）
- ❌ 禁止将 × 75 系数改为其他值（影响跨周趋势历史数据一致性）
- ❌ 禁止对 MgmtRate_i 做截断（>1 的情况应保留，代表超出预期，是正向激励）
