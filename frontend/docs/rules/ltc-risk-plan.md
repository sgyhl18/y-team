# 长护险风险评估与照护方案定制引擎规范

**前端接口**：`frontend/admin/api.ts → LtcRiskHardTriggerConfig / LtcRiskScoreDomainConfig`
**管理页面**：`frontend/admin/pages/LtcRiskRulesPage.tsx`（风险规则库）
**配置页面**：`frontend/admin/pages/LtcPlanTemplatesPage.tsx`（照护计划模板）
**后端端点**：`/admin/ltc/config/risk/hard-triggers`、`/admin/ltc/config/risk/score-domains`、`/admin/ltc/config/risk/threshold`

> ⚠️ 改动长护风险评估相关代码前，必须对照本文档。硬触发条件和分数阈值不能自行增删。

---

## 一、风险颜色体系

长护险使用三色风险分级（RED/YELLOW/BLUE），区别于 H 分的连续得分：

| 颜色 | 含义 | 管理强度 |
|---|---|---|
| **RED** | 高风险，需立即干预 | 每日上门/每日电话 |
| **YELLOW** | 中风险，加强监测 | 每周上门/隔日电话 |
| **BLUE** | 低风险，常规管理 | 每月上门/每周电话 |

---

## 二、硬触发条件（5条，任一触发即强制 RED）

| ID | 触发条件 | 有效期（天） |
|---|---|---|
| ht1 | 30天内跌倒致骨折/颅脑损伤/急诊就医 | 14 |
| ht2 | 90天内误吸性肺炎/严重呛咳住院史 | 14 |
| ht3 | III期及以上压疮或评估后快速恶化 | 30 |
| ht4 | 生命体征/慢病严重不稳定（血糖<3.9或>22.2、血压<80/50或>200/120） | 7 |
| ht5 | 独居+严重ADL依赖（Barthel≤20）+无可靠照护者 | 30 |

**行为规范**：
- 有效期内**不允许自动降级**（须人工干预审批）
- 有效期过后系统自动重新计算积分颜色

---

## 三、积分模型（6维度）

总分 = 6个维度得分之和，上限 = 各维度 maxScore 之和（最大 32 分）

| domainKey | 维度 | maxScore | 因子（weight / 触发描述）|
|---|---|---|---|
| `fall_score` | 跌倒风险 | 6 | 近期跌倒史(3)/步态不稳(2)/多重用药(1) |
| `asp_score` | 误吸风险 | 6 | 吞咽障碍诊断(3)/意识水平下降(2)/卧床体位(1) |
| `pu_score` | 压疮风险 | 6 | Braden评分低≤12(3)/皮肤完整性受损(2)/营养状态差(1) |
| `clinical_score` | 临床不稳定 | 6 | 90天内住院≥2次(3)/生命体征波动(2)/急性疾病事件(1) |
| `tube_score` | 导管风险 | 4 | 尿管留置(2)/鼻饲管(1)/其他导管(1) |
| `bh_score` | 行为/认知 | 4 | MMSE<24分(2)/精神行为症状(2) |

---

## 四、分数阈值配置

```
RED    ≥ 12 分
YELLOW  6–11 分
BLUE    0–5 分
```

**注意**：阈值在 `LtcRiskRulesPage` 中可在线调整（ScoringModelSection）。
调整逻辑：yellowMin < yellowMax < redMin，三者合法性需前端校验。

---

## 五、人工干预覆盖规则

当系统颜色不符合临床实际时，可人工覆盖：

| 字段 | 说明 |
|---|---|
| originalColor | 系统评估的颜色（BLUE/YELLOW） |
| overrideColor | 人工设定颜色（YELLOW/RED） |
| expiryDatetime | 有效期过后自动回落到系统颜色 |
| reasonCode | 原因代码（用于审计日志） |

**禁止行为**：不允许人工将 RED 降为 BLUE（只允许升级，不允许跨两级降级）

---

## 六、照护计划定制引擎（Plan Templates）

**配置路径**：`LtcPlanTemplatesPage.tsx` → `/admin/ltc/config/plan/base-templates`、`/admin/ltc/config/plan/addon-rules`

### 基础模板 LtcPlanBaseTemplate

按风险颜色有不同的默认服务频次（RED > YELLOW > BLUE）：
- RED：生活照护（每日）+ 安全巡查（每日）+ 上门护理（每周3次）
- YELLOW：生活照护（每周3次）+ 安全巡查（每周）+ 上门护理（每月2次）
- BLUE：生活照护（每周1次）+ 健康档案更新（每月）

### 附加规则 LtcPlanAddonRule

在基础模板上叠加条件触发附加服务：

```
if (条件满足) → 追加服务项目
```

常见条件：
- `has_tube = true` → 追加导管护理（tube_care）
- `has_cognitive_impairment = true` → 追加认知训练服务
- `pressure_sore_grade >= 2` → 追加压疮处置（pu_care）

---

## 七、前端 Mock 数据位置

长护险风险规则 Mock 数据**硬编码在页面文件内**（非 api.ts），原因：配置型数据无需 Persona 化：

```
LtcRiskRulesPage.tsx:
  const HARD_TRIGGERS: HardTrigger[]  (line ~48)
  const SCORE_DOMAINS: ScoreDomain[]  (line ~56)
  const OVERRIDE_LOG: OverrideRecord[] (line ~106)
```

修改这些值时，必须遵循上述文档约束（尤其是 5条硬触发条件不增减）。
