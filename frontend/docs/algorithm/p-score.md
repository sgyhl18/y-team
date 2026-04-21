# P 分算法规范

**来源文档**：`/docs/P分-2.pdf`（V3.0，Stata + Monte Carlo 实现）
**前端接口**：`frontend/api.ts → ScoreExplainData.pBreakdown`
**Mock 数据**：`frontend/api.ts → MOCK_SCORE_EXPLAIN[*].pBreakdown`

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
| `disaster_threshold` (π) | 20,000–40,000 元 | 灾难性支出阈值，约为年收入40%；上海约 32,000 元 |
| `sim_times` | 1,000 次 | Monte Carlo 模拟次数 |
| `w_risk` | 0.7 | 未来风险权重 |
| `w_curr` | 0.3 | 当前负担权重 |
| `alpha_param` | 1.2 | Gamma 分布形状参数（医疗费用经验值） |

---

## 三、计算流程

### Step 1：OOP 比率查找表

从历史结算数据构建 `R[cost_bin × insu_type]` 矩阵：

```
cost_bin = irecode(total_cost, 5000, 10000, 20000, 50000, 100000, 200000)
```

| Bin | 费用区间 |
|---|---|
| 0 | 0–5,000 |
| 1 | 5,001–10,000 |
| 2 | 10,001–20,000 |
| 3 | 20,001–50,000 |
| 4 | 50,001–100,000 |
| 5 | 100,001–200,000 |
| 6 | 200,001+ |

默认 fallback：职工医保 OOP 率 = 0.5，居民医保 = 0.6

### Step 2：Monte Carlo 模拟（1,000 次）

```python
for i in range(1000):
    sim_cost = Gamma(alpha=1.2, theta=pred_cost_2025 / 1.2)   # mean=pred_cost_2025
    cur_bin  = irecode(sim_cost, ...)
    oop_rate = R[cur_bin, insu_type]
    sim_oop  = sim_cost × oop_rate

    if sim_oop > disaster_threshold:
        disaster_count += 1

    total_sim_oop += sim_oop

prob_disaster = disaster_count / 1000
expected_oop  = total_sim_oop / 1000
```

`pred_cost_2025`：由 R 分 GLM 模型预测的年度医疗费用（见 R 分文档）

### Step 3：P 分公式

```
P = round(100 × (1 − w_risk × prob_disaster − w_curr × current_oop_ratio))
  = round(100 × (1 − 0.7 × prob_disaster − 0.3 × current_oop_ratio))

P = clamp(P, 0, 100)
```

- `prob_disaster`：0–1（模拟概率）
- `current_oop_ratio`：0–1（当年实际 OOP / 总医疗费用）

---

## 四、基础医保门控

```
ζ = 1.00   # 已参加基础医保
ζ = 0.05   # 未参加基础医保

P_final = round(P × ζ)
```

> 无基础医保 → P 最高只有 5 分，即使商保再全也几乎无效

---

## 五、P 分 PDF 设计文档版（三步法，与代码版略有差异）

PDF4 设计文档中定义了更完整的 P 分框架（供理解，非当前 Stata 代码实现）：

### 5.1 保障实现系数 Q′

```
Q′ = 0.8×(OOP风险转移可达性) + 0.1×(理赔便捷可及性) + 0.1×(保障可持续性)
```

**OOP 风险转移可达性子项（80%）：**
- 覆盖范围（门诊+住院+院外药）：全覆盖=1.0，2类=0.6，1类=0.3
- 超阈值报销率（>π）：100%→1.0，90%→0.8，80%→0.6
- 阈值下负担（≤π）：≥80%→1.0，70%→0.8，50%→0.5

**理赔便捷度子项（10%）：**
- 直付+自动核保=1.0，≤3天=0.85，4-7天=0.80，>15天=0.60

**可持续性子项（10%）：**
- 保证续保≥5年=1.0，3年=0.90，1年=0.80，年年审核=0.70

### 5.2 完整 P 分公式（PDF4）

```
e = min(1, f / Q′)                        # 灾难性风险调整
b = clip((g/Q′ - β) / (1 - β), 0, 1)     # 阈值下负担调整（β=12%合理自付线）

P* = 100 × (1 − 0.85×e′ − 0.15×b)       # 灾难权重85%，负担权重15%
```

---

## 六、前端接口定义

```typescript
// frontend/api.ts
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

## 七、Persona Mock 数据设计依据

| Persona | prob_disaster | current_oop_ratio | P 计算 | P 分 | rTier |
|---|---|---|---|---|---|
| li_main | 8% | 28% | 100×(1−0.056−0.084) | **86** | R1 |
| li_wife | 5% | 22% | 100×(1−0.035−0.066) | **90** | R0 |
| li_father | 38% | 45% | 100×(1−0.266−0.135) | **60** | R3 |
| li_mother | 22% | 35% | 100×(1−0.154−0.105) | **74** | R2 |
| li_child | 3% | 18% | 100×(1−0.021−0.054) | **93** | R0 |

**prob_disaster 取值依据**：
- 健康青壮年（li_main/li_wife）：pred_cost 低，P(OOP>32k) 极低
- 老年慢病（li_father/li_mother）：pred_cost 高，Gamma 分布右尾概率显著
- 儿童（li_child）：pred_cost 最低，概率最低

**current_oop_ratio 取值依据**：
- 职工医保（li_main/li_wife）：综合自付比约 25-30%
- 长护+慢病（li_father）：自付比显著偏高，含长护费用
- 慢病患者（li_mother）：用药+检查自付约 35%
- 儿童（li_child）：就诊少，自付比低

---

## 八、保障页面展示逻辑

`GuaranteeTabV2.tsx` 中的三维诊断（大额止损/覆盖范围/自负比例）是对 P 分的**用户友好拆解**，不是 P 分的直接算法组件。

P 分原始算法数据（`pBreakdown`）在"查看 P 分计算依据"折叠区展示：灾难性概率 + 自付比 + 公式 + R分层系数。
