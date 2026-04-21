# S51-W2-1 · D-17 个性化指标展示矩阵 + D-21 指标趋势分角色展示

> **决策依据**: `brainstorm-decisions.md` 第三部分 D-17 + D-21
> **规则文档**: `frontend/rules/09-disease-queue.md`（DiseaseCode 枚举）
> **执行人**: Codex
> **范围**: 前端 JSON 配置 + 家医端 `P11_IndicatorTrends.tsx` + 参保人端血压/血糖详情页

---

## 1. 大白话背景

**D-17 现状问题**：家医端居民档案"个性化指标"区域，不管是高血压、糖尿病还是脑卒中患者，看到的指标集都一样——全是固定的几个字段。一位糖尿病患者最重要的是空腹血糖和 HbA1c，但家医看到的却和高血压患者完全相同，需要手动翻找。

**D-17 修复目标**：新建 `frontend/config/disease-metric-matrix.json`，按疾病代码（`diseaseCode`）定义各病种的默认指标集。`P11_IndicatorTrends.tsx` 改为读 JSON 配置渲染对应指标，不再硬编码。

**D-21 现状问题**：参保人端血压/血糖详情页只有趋势折线图，不显示最新原始值；家医端也没有数据来源标签（不知道这条数据是从卫健 HIS 同步的还是家医手动代录的）。

**D-21 修复目标**：家医端看完整信息：原始值 + 数据来源标签（HIS_SYNC / DOCTOR_ENTRY / USER_SELF）+ 参考阈值。参保人端在趋势图下方增加最新原始值 + 一行**自然语言解释**（如"本周血压平均 135/85，较上周下降，保持当前节奏"）——禁止让裸数字单独出现。

> ⚠️ **注意**：自然语言解释文案需要临床团队 review 后才能发布。本期实现基础设施（API 字段 + 占位文案），文案库独立交付。

---

## 2. 前端 JSON 配置（D-17）

**新建 `frontend/config/disease-metric-matrix.json`**

> 🚨 **Codex 必须先执行以下两步，再生成实际 JSON 文件**：
> 1. 读 `frontend/rules/09-disease-queue.md` 获取所有合法 `diseaseCode` 枚举值
> 2. grep 后端代码库中实际使用的 `DiseaseCode` 枚举（或 `disease_code` 列值）
>
> **下方 JSON 中的 `HTN / T2DM / STROKE / CKD / HF` 仅为示意，不得照抄落库或落代码。** 实际 key 以步骤 1+2 读出的枚举值为准；若真实枚举与示意名称不同，必须用真实值覆盖。

```json
// ⚠️ 以下为结构示意，diseaseCode key 待 Codex 读取 09-disease-queue.md 后替换
{
  "_comment": "D-17 brainstorm-decisions.md — 按 diseaseCode 定义家医端默认指标集",
  "_fallback": "diseaseCode 为 null 或不在矩阵中时使用 DEFAULT",
  "_keySource": "key 必须与 09-disease-queue.md + 后端枚举完全一致",
  "matrix": {
    "<高血压实际枚举>": {
      "primary":   ["BP_SYS", "BP_DIA"],
      "secondary": ["HEART_RATE", "BMI"],
      "label": "高血压管理"
    },
    "<2型糖尿病实际枚举>": {
      "primary":   ["GLUCOSE_FASTING", "HBA1C"],
      "secondary": ["BMI", "BP_SYS"],
      "label": "2型糖尿病管理"
    },
    "<脑卒中实际枚举>": {
      "primary":   ["BP_SYS", "BP_DIA"],
      "secondary": ["MOBILITY_SCORE", "COGNITION_SCORE"],
      "label": "脑卒中康复管理"
    },
    "DEFAULT": {
      "primary":   ["BP_SYS", "HEART_RATE"],
      "secondary": ["BMI", "STEPS"],
      "label": "健康监测"
    }
  }
}
```

### 2.1 多病共存时的指标集优先级规则

当参保人同时患有多种疾病（如 `li_father`：脑卒中 + 高血压），必须按以下优先级确定使用哪个病种的指标集：

1. **`primaryDiseaseCode` 优先**：读 `resident.primaryDiseaseCode`，在矩阵中查找对应 key
2. **Active queue 最高优先级**：若无 `primaryDiseaseCode`，从 `disease_queue` 取该参保人的活跃队列记录，按 `priority` 升序取第 1 条的 `diseaseCode`
3. **DEFAULT fallback**：上述两步均无结果时，使用 `DEFAULT` 指标集

```typescript
// P11_IndicatorTrends.tsx — 替换步骤2的 getMetricSet()
function getMetricSet(
  resident: ResidentData,
  diseaseQueue: DiseaseQueueEntry[]  // 由调用方从 API 传入
) {
  // Step 1: primaryDiseaseCode
  const primaryCode = resident.primaryDiseaseCode;
  if (primaryCode && metricMatrix.matrix[primaryCode as MatrixKey]) {
    return metricMatrix.matrix[primaryCode as MatrixKey];
  }
  // Step 2: active queue 按 priority 升序，取第 1 条
  const topActive = diseaseQueue
    .filter(e => e.status === 'ACTIVE')
    .sort((a, b) => a.priority - b.priority)[0];
  if (topActive) {
    const code = topActive.diseaseCode as MatrixKey;
    if (metricMatrix.matrix[code]) return metricMatrix.matrix[code];
  }
  // Step 3: fallback
  return metricMatrix.matrix['DEFAULT'];
}
```

> **验证场景**：
> - `li_father`（脑卒中+高血压）→ 取脑卒中枚举的指标集，展示 BP_SYS/BP_DIA + MOBILITY_SCORE/COGNITION_SCORE
> - `li_mother`（糖尿病+高血压）→ 取糖尿病枚举的指标集，展示 GLUCOSE_FASTING/HBA1C + BMI/BP_SYS
> - `li_main`（健康人群，无 diseaseCode）→ DEFAULT，展示 BP_SYS/HEART_RATE + BMI/STEPS

---

## 3. 后端改动（D-21）

### 3.1 生命体征接口增加 `source` 字段

在现有 `GET /health/{personaKey}/vitals/{type}` (或对应接口) 返回的每条记录中增加：

```java
// VitalRecord DTO 新增字段
private String source;       // "HIS_SYNC" | "DOCTOR_ENTRY" | "USER_SELF"
private String explanation;  // 自然语言解释，后端按模板生成，null = 前端不显示
```

`source` 字段从数据记录的 `created_by_role` 或对应来源列读取：
- 卫健/HIS 对接同步 → `HIS_SYNC`
- 家医代录 → `DOCTOR_ENTRY`
- 参保人自录 → `USER_SELF`

### 3.2 `explanation` 结构化因子（替代完整文案）

> ⚠️ **设计变更**：后端**不生成完整临床文案**——预制文案需临床团队逐条 review，本期基础设施不具备这个条件。  
> 后端改为返回**结构化因子**，前端用这些因子拼出简单描述；正式临床文案待文案库独立交付后替换。

```java
// VitalTrendFactors.java（DTO）
public record VitalTrendFactors(
    String trendDirection,    // "UP" | "DOWN" | "FLAT"
    double latestValue,
    Double compareWithPrevious,   // 与上次的差值，null = 无历史数据
    String statusBand             // "NORMAL" | "BORDERLINE" | "HIGH"
) {}
```

```java
// VitalExplanationService.java
public VitalTrendFactors computeTrendFactors(VitalType type, VitalRecord latest, VitalRecord previous) {
    if (latest == null) return null;

    String direction = "FLAT";
    Double diff = null;
    if (previous != null) {
        diff = latest.getValue() - previous.getValue();
        direction = diff > 0 ? "UP" : (diff < 0 ? "DOWN" : "FLAT");
    }

    // 状态区间由规则文档定义，Codex 读 09-disease-queue.md 确认阈值
    String band = computeStatusBand(type, latest.getValue());

    return new VitalTrendFactors(direction, latest.getValue(), diff, band);
}
```

**前端（参保人端）用因子渲染描述**：

```tsx
function renderTrendSummary(factors: VitalTrendFactors): string {
  const trendText = { UP: '较上次上升', DOWN: '较上次下降', FLAT: '较上次持平' }[factors.trendDirection];
  const diffText = factors.compareWithPrevious != null
    ? ` ${Math.abs(factors.compareWithPrevious).toFixed(1)}`
    : '';
  const bandText = { NORMAL: '在正常范围内', BORDERLINE: '处于临界值，请关注', HIGH: '偏高，建议就医' }[factors.statusBand];
  return `最新值 ${factors.latestValue}，${trendText}${diffText}，${bandText}`;
}
```

> `explanation` 字段在 `VitalRecord` DTO 中改为 `trendFactors?: VitalTrendFactors`（原 `explanation?: string` 废弃）。

---

## 4. 前端改动

### 4.1 `frontend/doctor/components/P11_IndicatorTrends.tsx`（D-17 + D-21 家医端）

**步骤 1**：import 配置文件
```typescript
import metricMatrix from '../../config/disease-metric-matrix.json';
```

**步骤 2**：按 `diseaseCode` 获取指标集
```typescript
type MatrixKey = keyof typeof metricMatrix.matrix;

function getMetricSet(diseaseCode: string | null | undefined) {
  const key = (diseaseCode as MatrixKey) ?? 'DEFAULT';
  return metricMatrix.matrix[key] ?? metricMatrix.matrix['DEFAULT'];
}

const metricSet = getMetricSet(resident?.diseaseCode);
// metricSet.primary → 主指标（大号展示）
// metricSet.secondary → 次要指标（小号展示）
```

**步骤 3**：每个指标渲染增加数据来源标签
```tsx
{/* 原始值行 */}
<span className="text-sm font-black text-white">{vital.value} {vital.unit}</span>
{vital.source === 'DOCTOR_ENTRY' && (
  <span className="text-[8px] bg-blue-500/30 text-blue-200 px-1.5 py-0.5 rounded font-bold ml-1">
    医生代录
  </span>
)}
{vital.source === 'HIS_SYNC' && (
  <span className="text-[8px] bg-slate-500/30 text-slate-300 px-1.5 py-0.5 rounded font-bold ml-1">
    HIS同步
  </span>
)}
{vital.source === 'USER_SELF' && (
  <span className="text-[8px] bg-green-500/30 text-green-200 px-1.5 py-0.5 rounded font-bold ml-1">
    用户自录
  </span>
)}
```

### 4.2 参保人端血压/血糖详情页（D-21）

在 `frontend/components/subpages/BloodPressurePage.tsx` 和 `BloodGlucosePage.tsx` 趋势图下方，增加最新原始值 + 自然语言解释：

```tsx
{/* 在趋势图之后插入 */}
<div className="mt-3 p-3 bg-white/5 rounded-xl">
  <p className="text-xs font-black text-white">
    最新: {latestVital?.value} {latestVital?.unit}
    <span className="text-[9px] text-slate-400 font-normal ml-1">
      {formatAsMonthDay(latestVital?.recordedAt)}  {/* 复用 W1-2 的 formatAsMonthDay */}
    </span>
  </p>
  {latestVital?.trendFactors && (
    <p className="text-[10px] text-slate-300 mt-1 leading-relaxed">
      {renderTrendSummary(latestVital.trendFactors)}
      {/* renderTrendSummary 定义见 3.2 节，无临床文案 */}
    </p>
  )}
</div>
```

> 参保人端**不显示 `source` 数据来源标签**，该字段属于家医端专有信息。

---

## 5. api.ts 扩展

```typescript
// D-21 新增：结构化趋势因子（替代 explanation?: string）
export interface VitalTrendFactors {
  trendDirection: 'UP' | 'DOWN' | 'FLAT';
  latestValue: number;
  compareWithPrevious: number | null;  // 与上次差值，null = 无历史
  statusBand: 'NORMAL' | 'BORDERLINE' | 'HIGH';
}

// 生命体征记录增加新字段
export interface VitalRecord {
  value: number;
  unit: string;
  recordedAt: string;            // ISO 8601
  source?: 'HIS_SYNC' | 'DOCTOR_ENTRY' | 'USER_SELF';  // D-21 新增，家医端用
  trendFactors?: VitalTrendFactors;  // D-21 新增，参保人端用，null = 不渲染
}
```

---

## 6. 验收

- [ ] `li_father`（高血压+脑卒中）家医端指标页优先展示 BP_SYS / BP_DIA，不展示糖尿病指标
- [ ] `li_mother`（糖尿病+高血压）家医端指标页优先展示 GLUCOSE_FASTING / HBA1C
- [ ] `li_main`（健康人群）`diseaseCode = null` 时 fallback 到 DEFAULT 指标集
- [ ] 家医端每条指标旁显示 "医生代录" / "HIS同步" / "用户自录" 标签
- [ ] 参保人端血压详情页趋势图下方显示最新原始值
- [ ] `trendFactors` 不为 null 时显示由因子拼出的趋势描述；null 时不渲染（不留空白）
- [ ] 趋势描述不包含预制临床文案，仅由 `trendDirection` / `statusBand` / `compareWithPrevious` 拼装
- [ ] 参保人端不显示 `source` 数据来源标签
- [ ] disease-metric-matrix.json 成功 import，TypeScript 无报错

## 7. 工作量: 4h
