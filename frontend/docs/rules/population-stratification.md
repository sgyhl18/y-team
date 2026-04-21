# 人群分层与服务触达规则规范

**前端接口**：`frontend/admin/api.ts → AudienceTag / IdentificationRules / ServiceRule`
**管理页面**：
  - `frontend/admin/pages/AudienceTagsPage.tsx`（人群标签库）
  - `frontend/admin/pages/ServiceRulesPage.tsx`（服务推荐规则）
**后端端点**：`/admin/audience-tags`、`/admin/service-rules`

> ⚠️ 新建/修改标签或服务规则时，必须对照本文档确认层级代码和逻辑类型的语义。

---

## 一、人群分层体系（7层）

```
L0 → 健康人群        （无慢病，定期预防筛查）
L1 → 亚健康          （指标临界，生活方式风险）
L2 → 慢病稳定        （单病种或轻度多病，依从良好）
L3 → 慢病复杂        （多病种或依从差，有并发症倾向）
L4 → 重症/高风险     （CVD/急性事件/住院频繁）
L5 → 康复/失能       （术后/失能/长护评估完成）
S  → 特殊渠道        （外部转介/专科协作）
```

**规则**：每个参保人**同时只能属于最高层**（L4 覆盖 L3 覆盖 L2）。
层级判断由后端离线批处理执行，前端只消费最终标签结果。

---

## 二、标签命名规范

| 格式 | 示例 |
|---|---|
| `L0_healthy` | L0 健康人群 |
| `V01_hypertension` | V 系列：按病种（Variety）分 |
| `V02_diabetes` | |
| `V03_chd` | |
| `V04_copd` | |
| `V05_stroke_rehab` | |
| `V06_renal_chronic` | |
| `V10_obesity_risk` | V10 起：代谢风险 |
| `V20_tobacco_use` | V20 起：生活方式风险 |
| `S01_special_care` | S：特殊渠道标签 |

**禁止行为**：
- ❌ 不按上述格式新建 value（如随意命名 `tag_htn`、`htn_user`）
- ❌ 不修改现有标签的 layerCode（层级改变会影响所有下游服务推荐）

---

## 三、识别规则逻辑类型（identificationRules.logic）

| logic 值 | 含义 |
|---|---|
| `ICD_AND_PDC` | ICD诊断 + 用药依从（最常用，慢病确认场景） |
| `ICD_OR_LAB` | ICD诊断 或 检验异常（二选一即触发） |
| `ICD_AND_LAB` | ICD诊断 + 检验异常（双重确认） |
| `ICD_AND_DRUG` | ICD诊断 + 药品记录 |
| `ICD_AND_PROCEDURE` | ICD诊断 + 手术/操作码 |
| `ICD_AND_VISIT_PATTERN` | ICD诊断 + 就诊频次 |
| `ASSESSMENT_ONLY` | 量表/评估结果（如 ADL≤60，Barthel≤60） |
| `AGE_RANGE` | 纯年龄范围（如儿童组 0–18岁） |
| `COMPOSITE` | 复合规则（多个子标签组合） |

---

## 四、IdentificationRules 结构

```typescript
interface IdentificationRules {
  logic: string;             // 见上表
  icdCodes?: string[];       // ICD-10 码列表（含亚码）
  icdNote?: string;          // 说明文字
  drugCodes?: string[];      // ATC码
  drugNote?: string;
  pdcThreshold?: number;     // PDC依从阈值（%），如 80
  labRules?: LabRule[];      // 检验条件
  visitRule?: string;        // 就诊规则文字描述
  exclusions?: string;       // 排除条件文字描述
  minAge?: number;
  maxAge?: number;
  note?: string;             // 补充说明
}

interface LabRule {
  name: string;              // 指标名称（如"HbA1c"）
  operator: '<' | '>' | '<=' | '>=' | 'in_range' | 'completed' | 'present';
  value?: string;
  unit?: string;
  note?: string;
}
```

---

## 五、服务推荐触达规则 ServiceRule

**触发场景** triggerScenario（固定7类，不可自行增减）：

| 场景 | 说明 |
|---|---|
| `挂号预约` | 用户发起挂号/预约行为 |
| `住院` | 住院结算记录出现 |
| `出院` | 出院后7天内触达 |
| `报告异常` | 检验/检查报告出现异常指标 |
| `长护评估` | 长护险评估完成 |
| `慢病复查` | 慢病定期复查时间节点 |
| `体检异常` | 年度体检发现异常项 |

**服务类型** serviceType（固定4类）：

| serviceType | 含义 |
|---|---|
| `paid_link` | 付费商业化服务（外链） |
| `internal_page` | 内部功能页面跳转 |
| `inquiry` | 人工咨询入口 |
| `free` | 免费服务（含基础健康服务） |

**推荐优先级**：`priority` 字段，数字越大优先级越高（同场景内排序）

---

## 六、数据流向

```
人群标签库（audience_tags 表）
  ← 离线批处理（按识别规则匹配医保+平台数据）
  → 服务规则引擎（triggerScenario + layerCode 双重过滤）
    → 推荐服务列表（前端 ProductRecommendationPage 展示）
      → 用户操作（购买/咨询/跳转）
```

---

## 七、与 CARE GAP 引擎的关系

- **人群标签**（本文档）：静态离线分层，T+1 日更新，用于定向推荐
- **CARE GAP 引擎**（`/admin/caregap/`）：动态实时判断具体医疗行为缺口，用于任务提醒
- 两者互补：标签决定"该给谁推什么"，CARE GAP 决定"具体缺什么检查/用药"

---

## 八、Mock 数据位置

`AudienceTagsPage` 的标签数据通过 `getAudienceTags()` 从后端拉取（`/admin/audience-tags`），无前端 Mock 常量。

`ServiceRulesPage` 的规则数据通过 `getServiceRules()` 从后端拉取（`/admin/service-rules`），无前端 Mock 常量。

**注意**：如果后端接口不通，页面显示空列表（非 Mock 降级）。
