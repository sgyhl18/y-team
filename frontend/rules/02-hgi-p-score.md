# P 分算法规范（保障充分度）

**来源文档**：`/docs/P分-2.pdf`（V3.0，Stata + Monte Carlo 实现）
**前端接口**：`frontend/api.ts → ScoreExplainData.pBreakdown`
**Mock 数据**：`frontend/api.ts → MOCK_SCORE_EXPLAIN[*].pBreakdown`
**展示页面**：`frontend/components/GuaranteeTabV2.tsx`（保障 Tab）

> ⚠️ 改动任何 P 分相关代码前，必须对照本文档。P 分核心是蒙特卡洛模拟，不是自付比例的简单计算。

---

## 一、概念定位

P 分衡量"**如果未来生病，财务上兜不兜得住**"。

- 不反映当前健康状态（那是 H 分的职责）
- 核心风险量：灾难性支出概率（prob_disaster）
- 辅助量：当前实际自付负担（current_oop_ratio）

---

## 二、全局参数

| 参数 | 值 | 说明 |
|---|---|---|
| `disaster_threshold` (π) | 20,000–40,000 元 | 灾难性支出阈值；上海约 32,000 元 |
| `sim_times` | 1,000 次 | Monte Carlo 模拟次数 |
| `w_risk` | 0.7 | 未来风险权重 |
| `w_curr` | 0.3 | 当前负担权重 |
| `alpha_param` | 1.2 | Gamma 分布形状参数 |

---

## 三、计算流程

### Step 1：OOP 比率查找表（cost_bin × insu_type）

| Bin | 费用区间 | 默认 fallback |
|---|---|---|
| 0 | 0–5,000 | 职工=0.5，居民=0.6 |
| 1 | 5,001–10,000 | |
| 2 | 10,001–20,000 | |
| 3 | 20,001–50,000 | |
| 4 | 50,001–100,000 | |
| 5 | 100,001–200,000 | |
| 6 | 200,001+ | |

### Step 2：Monte Carlo 模拟（1,000 次）

```python
for i in range(1000):
    sim_cost = Gamma(alpha=1.2, theta=pred_cost_2025 / 1.2)
    oop_rate = R[irecode(sim_cost), insu_type]
    sim_oop  = sim_cost × oop_rate
    if sim_oop > disaster_threshold: disaster_count += 1
    total_sim_oop += sim_oop

prob_disaster = disaster_count / 1000
expected_oop  = total_sim_oop / 1000
```

`pred_cost_2025`：由 R 分 GLM 模型预测（见 `03-hgi-r-score.md`）

### Step 3：P 分公式

```
P = round(100 × (1 − 0.7 × prob_disaster − 0.3 × current_oop_ratio))
P = clamp(P, 0, 100)
```

---

## 四、基础医保门控

```
ζ = 1.00  // 已参加基础医保
ζ = 0.05  // 未参加基础医保（P 最高只有 5 分）

P_final = round(P × ζ)
```

---

## 五、前端 PBreakdown 接口

```typescript
interface PBreakdown {
  probDisaster: number;       // 灾难性支出概率 0-100 (%)
  expectedOopAmount: number;  // 预期年度自付金额（元）
  currentOopRatio: number;    // 当前自付比例 0-100 (%)
  piThreshold: number;        // 灾难性支出阈值（元），上海=32000
  rTier: 'R0'|'R1'|'R2'|'R3';
  rCoeff: number;             // R0=1.03, R1=1.00, R2=0.97, R3=0.94
  pFormula: string;           // 展示用公式字符串
}
```

---

## 六、Persona Mock 数据

| Persona | probDisaster | currentOopRatio | P 计算 | P分 | rTier |
|---|---|---|---|---|---|
| li_main | 8% | 28% | 100×(1−0.056−0.084) | **86** | R1 |
| li_wife | 5% | 22% | 100×(1−0.035−0.066) | **90** | R0 |
| li_father | 38% | 45% | 100×(1−0.266−0.135) | **60** | R3 |
| li_mother | 22% | 35% | 100×(1−0.154−0.105) | **74** | R2 |
| li_child | 3% | 18% | 100×(1−0.021−0.054) | **93** | R0 |

---

## 七、展示规则

- P 分内容仅在 **保障 Tab**（GuaranteeTabV2）展示
- 灾难性概率 + 自付比 + 公式 + R分层系数 在"查看P分计算依据"折叠区展示
- 健康 Tab 不得出现任何 P 分指标
