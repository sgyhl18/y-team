# R 分算法规范

**来源文档**：`/docs/R分-2.pdf`（Stata GLM + 风险分层实现）
**前端接口**：`frontend/api.ts → ScoreExplainData.pBreakdown.rTier / rCoeff`
**作用**：R 分是 P 分的输入（提供 pred_cost），也是 HGI 总分的调整系数

> ⚠️ R 分是后端离线批量计算的风险分层结果，前端**不做实时计算**，只展示分层标签和系数。

---

## 一、概念定位

R 分回答"**未来发生高额医疗费用的风险有多大**"。

- 是预测性分层，不是当前健康状态
- 通过 GLM 模型预测个人年度医疗费用
- 将预测费用与同组（性别×年龄段）均值比较，得出相对风险 RR
- 按 RR 百分位分为 R0/R1/R2/R3 四档

---

## 二、全局参数

| 参数 | 值 | 说明 |
|---|---|---|
| `feature_year` | 2023 | 训练数据年份 |
| `target_year` | 2024 | 目标预测年份 |
| `feature_year_new` | 2024 | 用于预测 2025 年的特征年 |

---

## 三、计算流程

### Step 1：队列筛选

- 参保状态 = "1"（在保）
- 参保开始日期 ≤ feature_year 年初
- 参保截止日期 ≥ target_year 年末（或缺失）
- 险种优先级去重：职工(310) > 退休(390) > 其他

### Step 2：特征工程

**保险类型：**
```
is_employee = 1  若险种代码属于 {310, 320, 370, 340}（职工/公务员/离休/企业补充）
is_employee = 0  居民医保
```

**年龄分组：**
```
age_group = 1: age < 18
age_group = 2: 18 ≤ age < 45
age_group = 3: 45 ≤ age < 65
age_group = 4: age ≥ 65
```

**医疗利用特征（排除产科）：**
- `total_history_cost`：年度总医疗费用
- `log_history_cost` = ln(total_history_cost + 1)
- `inpatient_count`：住院次数（99分位数截断）
- `outpatient_count`：门诊次数（99分位数截断）

**临床特征（CCI/PCI）：**
与 H 分 Module 1 完全相同的疾病标签和权重，生成 `cci_proxy`

**硬性高风险标志：**
```
is_high_risk_disease = 1  若 tag_cvd=1 OR tag_renal=1 OR tag_meta_cancer=1
```

### Step 3：GLM 模型训练

```stata
glm cost_modeling
    i.age_group i.性别 i.is_employee
    log_history_cost inpatient_count outpatient_count cci_proxy
    , family(gamma) link(log)
```

- 因变量：`cost_modeling = target_cost + 1`（加1用于 Gamma link）
- 输出：`pred_cost`（预测年度医疗费用，减1后取max(0,·)）

### Step 4：风险分层

```
group_mean_cost = mean(pred_cost)，按（性别 × age_group）分组

RR = pred_cost / group_mean_cost
RR = max(1, RR)  若 group_mean_cost ≤ 1

risk_rank = RR 的百分位排名（1–100）

R0: risk_rank ≤ 60       （低风险，底部60%）
R1: 60 < risk_rank ≤ 85  （中低风险，60–85百分位）
R2: 85 < risk_rank ≤ 95  （中高风险，85–95百分位）
R3: risk_rank > 95        （高风险，顶部5%）

硬性覆盖：is_high_risk_disease = 1 → 强制归为 R3
```

---

## 四、R 分对 HGI 总分的调整系数

```
HGI = round(100 × (H/100) × (P/100) × F × r(R))
```

| R 分层 | r(R) 系数 | 效果 |
|---|---|---|
| R0 | **1.03** | +3% 奖励（低风险） |
| R1 | **1.00** | 中性，不调整 |
| R2 | **0.97** | −3% 小幅下调 |
| R3 | **0.94** | −6% 下调（最大惩罚） |

> 设计原则：最大下调仅 −6%，避免过度惩罚高风险患者。"健康优先，风险次之"——HGI 主要反映当前健康管理质量，而非基因/运气因素。

---

## 五、F 系数（保障稳妥系数）

HGI 公式中还有 F 系数，基于灾难性支出概率 f：

| f（灾难性支出概率） | F 值 |
|---|---|
| f < 10% | ≈ 1.0 |
| 10% ≤ f < 50% | 1.0 → 0.60（线性递减） |
| f ≥ 50% | **0.60**（最低下限） |
| 罕见病患者 | **0.70**（放宽下限） |

> F 系数确保：即使 H 分很高，若灾难性支出概率>50%，HGI 不超过 60 分。防止"身体很好但完全没保障"的人得高分。

---

## 六、2025 年预测应用

```stata
estimates use "hgi_model_2023_2024.ster"  // 加载训练好的模型
predict pred_cost_2025, mu
pred_cost_2025 = max(0, pred_cost_2025 - 1)

// 重新分层（同 Step 4 逻辑）
group_avg_2025 = mean(pred_cost_2025)，按（性别 × age_group）
RR_2025 = pred_cost_2025 / group_avg_2025
→ R_Score_2025 分层（R0/R1/R2/R3）
```

输出文件：`HGI_R_Score_2025_Predictions.dta`
字段：人员编号、性别、is_employee、age、age_group、R_Score_2025、RR_2025、pred_cost_2025

---

## 七、前端使用规范

**前端不做 R 分计算**，只消费后端输出的标签：

```typescript
// 从 pBreakdown 读取（已是后端计算结果）
pBreakdown.rTier   // 'R0' | 'R1' | 'R2' | 'R3'
pBreakdown.rCoeff  // 1.03 | 1.00 | 0.97 | 0.94
```

**Persona Mock 对应：**

| Persona | 年龄段 | 疾病负担 | R 分层 | 理由 |
|---|---|---|---|---|
| li_main | 中青年（ag2） | 无 | **R1** | 无疾病但风险不算最低 |
| li_wife | 中青年（ag2） | 无 | **R0** | 年轻女性，pred_cost 低 |
| li_father | 老年（ag4） | CVD+偏瘫+HTN | **R3** | is_high_risk_disease=1（CVD），强制R3 |
| li_mother | 老年（ag3/4） | DM+HTN | **R2** | pred_cost 高于均值，未触发硬性标志 |
| li_child | 儿童（ag1） | 无 | **R0** | pred_cost 极低 |

---

## 八、模型验证指标（供参考）

| 指标 | 值 |
|---|---|
| AUC（HGI，反向） | 0.874 |
| KS（HGI，反向） | 0.589 |
| 小扰动稳定性（±3%） | r ≈ 0.998，RMSE ≈ 2.35 |
| R3 捕获率（实际前5%高费用） | 详见验证报告 |
