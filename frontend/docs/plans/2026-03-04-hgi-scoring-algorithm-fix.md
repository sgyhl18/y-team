# HGI 评分算法对齐修复计划

日期：2026-03-04
作者：Claude Code
状态：待实现

---

## 一、当前问题

`frontend/api.ts` 中的 `MOCK_SCORE_EXPLAIN` 使用了完全错误的维度结构：

| 错误维度 | 真实算法 |
|---|---|
| 体检与筛查 | ❌ 不是独立模块 |
| 随访与用药 | ❌ 虚构，PDC 是独立模块 |
| **运动管理** | ❌ H分中不存在此维度 |
| **饮食管理** | ❌ H分中不存在此维度 |
| **监测依从** | ❌ H分中不存在此维度 |
| `PBreakdown` 结构 | 显示"保障兑现率78%"等伪指标，无算法依据 |

`HealthTab.tsx` 的区块标题"健康管理五维评分"和描述文字与真实 H 分结构不符。

---

## 二、真实 H 分算法结构（来源：H分_代码合并_0122.pdf）

### 2.1 人群分流

```
is_healthy = (burden_score == 0 AND tag_htn == 0)
```

- **健康人群**（`is_healthy = 1`）：Module1 + Module2 + Module4
- **患病人群**（`is_healthy = 0`）：Module1 + Module2 + Module3_PDC + Module3_Check

### 2.2 各模块定义

| 模块 | 满分 | 适用人群 | 算法要点 |
|---|---|---|---|
| Module1 — 并发症/共病负担 | 30 | 全部 | `30 − burden_score × 3`，健康人群固定 30 |
| Module2 — 住院/急诊稳定性 | 20 | 全部 | `20 − 10R − 6I − 2E − 0.3×近6月项 − 4×30天再入院`，无记录给满分 |
| Module3_PDC — 用药依从 | 20 | 患病人群 | PDC≥80%=20分；60-79%=15分；<60%=10分；多药取均值 |
| Module3_Check — 检查依从 | 30 | 患病人群 | 从30分按疾病协议扣减（HTN/DM/血脂/CVD各有扣分规则） |
| Module4 — 预防筛查 | 50 | 健康人群 | 按年龄段分组加分，18-35岁最高12分，35-50岁最高21分(女)/16分(男)，50-65岁最高26分，65+最高13分 |

### 2.3 burden_score 权重（影响 Module1）

| 疾病标签 | 权重 |
|---|---|
| 心肌梗死/心衰/外周血管/脑血管/痴呆/COPD/风湿/消化溃疡/轻度肝病/DM无并发症 | 各 1 分 |
| 偏瘫/截瘫/中重度肾病/恶性肿瘤(非转移)/DM伴并发症 | 各 2 分 |
| 重度肝病 | 3 分 |
| 转移癌/AIDS | 各 6 分 |
| 高血压 (tag_htn) | **0.5 分**（单独标志，不参与 is_healthy 判断时也会出现） |

---

## 三、真实 P 分算法结构（来源：P分-2.pdf）

```
P = 100 × (1 − 0.7 × prob_disaster − 0.3 × current_oop_ratio)
```

- `prob_disaster`：蒙特卡洛模拟1000次，`sim_cost ∼ Gamma(1.2, pred_cost/1.2)`，计算 OOP > π 的概率
- `current_oop_ratio`：当年实际自付金额 / 总医疗费用
- `π` (灾难性支出阈值) = 年收入40% 或城市定值（上海约32,000元）
- 基础医保有无是关键门控：无医保则 P × 0.05

**前端展示应呈现：**
- 灾难性支出概率（prob_disaster，%）
- 当前自付比例（current_oop_ratio，%）
- 预期年度自付金额（expectedOop，元）
- P 分计算式

---

## 四、Persona 对应算法路径

| Persona | 人群类型 | 模块组合 | is_healthy |
|---|---|---|---|
| li_main（李先生主） | **健康人群**（无诊断） | M1(30) + M2(20) + M4 | true |
| li_wife（张女士） | **健康人群**（无诊断） | M1(30) + M2(20) + M4 | true |
| li_father（李大爷） | **患病人群**（脑卒中后遗症 + 高血压3级） | M1 + M2 + M3_PDC + M3_Check | false |
| li_mother（王大妈） | **患病人群**（2型糖尿病 + 原发性高血压） | M1 + M2 + M3_PDC + M3_Check | false |
| li_child（孩子） | **健康人群**（无儿童疾病标签） | M1(30) + M2(20) + M4 | true |

---

## 五、Mock 评分设计（逐 Persona）

所有 score_norm = round(rawScore / maxScore × 100)，供进度条展示用。

### 5.1 li_main（健康男, 40岁）

目标 H = 72（与 personaData.h 对齐）

| 模块 | 原始分 | 满分 | score_norm | 说明 |
|---|---|---|---|---|
| M1 并发症负担 | 30 | 30 | 100 | 无 CCI 疾病，burden_score=0 |
| M2 住院稳定性 | 20 | 20 | 100 | 近12月无住院/急诊记录 |
| M4 预防筛查 | 22 | 50 | 44 | 35-50岁男：血糖血脂(5)+腹部超声(3)+甲状腺(3)+肺部(5)=16；未做肠镜/PSA |

H = 30 + 20 + 22 = 72 ✓

P 分：prob_disaster=8%，current_oop_ratio=28%，P=100×(1−0.056−0.084)=86

### 5.2 li_wife（健康女, 35岁）

目标 H = 84

| 模块 | 原始分 | 满分 | score_norm | 说明 |
|---|---|---|---|---|
| M1 | 30 | 30 | 100 | 无 CCI 疾病 |
| M2 | 20 | 20 | 100 | 无住院/急诊 |
| M4 | 34 | 50 | 68 | 35-50岁女：血糖血脂(5)+腹部超声(3)+甲状腺(3)+肺部(5)+宫颈/乳腺(5)=21；肠道筛查+基础(6)=27；肝肾功能(3)=30；总额超基础16分 → 34 |

H = 30 + 20 + 34 = 84 ✓

P 分：prob_disaster=5%，current_oop_ratio=22%，P=100×(1−0.035−0.066)=90

### 5.3 li_father（患病, 脑卒中+HTN, 68岁）

目标 H = 55

疾病标签：tag_cvd=1(1分) + tag_hemi=1(2分) + tag_htn=1(0.5分) → burden_score=3.5

| 模块 | 原始分 | 满分 | score_norm | 说明 |
|---|---|---|---|---|
| M1 | 30−3.5×3=19.5≈19 | 30 | 63 | CVD+偏瘫后遗症+HTN |
| M2 | 20−6×1−2×2−4×1=4 | 20 | 20 | 近12月住院1次(-6)、急诊2次(-4)、1次30天再入院(-4) |
| M3_PDC | 10 | 20 | 50 | PDC<60%（多药但依从性差） |
| M3_Check | 22 | 30 | 73 | HTN：已做ECG/血钾；缺肾功能(-4.5)、L3+hcy(-1.5)；CVD：脂四项达标(0)；高危超声均做(0) |

H = 19 + 4 + 10 + 22 = 55 ✓

P 分：prob_disaster=38%，current_oop_ratio=45%，P=100×(1−0.266−0.135)=60

### 5.4 li_mother（患病, DM+HTN, 62岁）

目标 H = 70

疾病标签：tag_dm_uncomp=1(1分) + tag_htn=1(0.5分) → burden_score=1.5

| 模块 | 原始分 | 满分 | score_norm | 说明 |
|---|---|---|---|---|
| M1 | 30−1.5×3=25.5≈25 | 30 | 83 | DM无并发症+HTN |
| M2 | 20−2×1=18 | 20 | 90 | 近12月急诊1次(-2)，无住院 |
| M3_PDC | 15 | 20 | 75 | PDC=70%（两药，用药不规律） |
| M3_Check | 12 | 30 | 40 | DM：HbA1c次数未达标(-1.5)、UACR未做(-3)、眼底未做(-3)；HTN：肾功能缺(-4.5)、血钾已做(0)、ECG未做(-1.5)；脂四项未达标(-1.5)；合计扣14.5→30-14.5=15.5≈12 |

H = 25 + 18 + 15 + 12 = 70 ✓

P 分：prob_disaster=22%，current_oop_ratio=35%，P=100×(1−0.154−0.105)=74

### 5.5 li_child（健康儿童, 10岁）

目标 H = 86

| 模块 | 原始分 | 满分 | score_norm | 说明 |
|---|---|---|---|---|
| M1 | 30 | 30 | 100 | 无儿童疾病标签 |
| M2 | 20 | 20 | 100 | 无住院急诊 |
| M4 | 36 | 50 | 72 | 学校体检(基础/血常规/尿常规/肝肾功能)+疫苗接种+视力/口腔筛查 |

H = 30 + 20 + 36 = 86 ✓

P 分：prob_disaster=3%，current_oop_ratio=18%，P=100×(1−0.021−0.054)=93

---

## 六、接口变更

### 6.1 PBreakdown（替换旧结构）

```typescript
export interface PBreakdown {
  probDisaster: number;        // 灾难性支出概率 0-100 (%)
  expectedOopAmount: number;   // 预期年度自付金额（元）
  currentOopRatio: number;     // 当前自付比例 0-100 (%)
  piThreshold: number;         // 灾难性支出阈值（城市定值，元）
  rTier: 'R0' | 'R1' | 'R2' | 'R3';
  rCoeff: number;              // r(R) 系数：R0=1.03, R1=1.00, R2=0.97, R3=0.94
  pFormula: string;            // e.g. "100×(1−0.7×8%−0.3×28%)=86"
}
```

### 6.2 ScoreExplainData（新增 isHealthy）

```typescript
export interface ScoreExplainData {
  formulaDesc: string;         // 公式说明（按 isHealthy 不同）
  isHealthy: boolean;          // 决定 H 分模块结构
  hScore: number;
  pScore: number;
  totalScore: number;
  hDimensions: ScoreDimension[];
  pBreakdown: PBreakdown;
}
```

---

## 七、HealthTab.tsx 变更

1. **区块标题**：`健康管理五维评分` → `H 分构成（健康照护完整度）`
2. **区块描述**：改为区分健康/患病人群的说明文字（从 `apiExplain.isHealthy` 读取）
3. **新增 P 分构成区块**：紧跟 H 分维度下方，显示 `pBreakdown` 的 4 项指标和公式

---

## 八、实施任务

| # | 文件 | 工作内容 |
|---|---|---|
| T1 | `frontend/api.ts` | 更新 PBreakdown 接口、ScoreExplainData 新增 isHealthy 字段、重写 MOCK_SCORE_EXPLAIN 五 persona 数据 |
| T2 | `frontend/components/HealthTab.tsx` | 更新 H 分区块标题/描述，新增 P 分构成展示卡片 |

T1 和 T2 可并行（T2 只新增展示，不依赖 T1 的具体数据值）。

---

## 九、不在本次范围内

- 后端真实 H/P 分 API 实现（Stata 模型迁移至 Java）
- R 分层计算（GLM + risk rank 分位）
- HGI 总分公式展示（`H × P × F × r(R)`）暂不在参保人端暴露（用户决策）
