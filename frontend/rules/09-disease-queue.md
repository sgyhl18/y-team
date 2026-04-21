# 专病队列管理规则规范

**前端接口**：`frontend/admin/api.ts → MOCK_DISEASE_RULEBOOKS / DiseaseRulebook`
**管理页面**：`frontend/admin/pages/DiseaseQueuePage.tsx`（队列规则）、`MilestoneTrackerPage.tsx`（追踪看板）
**参保人端**：`frontend/components/subpages/DiseasePathwayPage.tsx`
**后端端点**：`/admin/disease/rulebooks`（GET）、`/admin/disease/queues/{code}`（PUT）

> ⚠️ 改动任何专病队列相关代码之前，必须对照本文档。禁止自行发明 diseaseCode、人群识别条件、里程碑名称或证据代码。

---

## 一、7大病种 DiseaseCode（V26 migration 对齐）

| diseaseCode | 病种名称 | 颜色标签 |
|---|---|---|
| `HTN_G3_comp` | 高血压3级（含并发症） | red |
| `DM_comp` | 糖尿病（含并发症） | orange |
| `CHD_PCI_post` | 冠心病/PCI术后 | rose |
| `COPD` | 慢阻肺 | blue |
| `STROKE_rehab` | 脑卒中康复期 | purple |
| `HEALTHY_ADULT` | 健康成年人管理 | green |
| `CHILDREN` | 儿童健康管理 | teal |

**禁止行为**：❌ 不得自行增加或修改 DiseaseCode 枚举值（必须与后端 V26 migration 同步）

---

## 二、队列分层 PopulationTier

每个病种下有 2 条队列规则：

| tier | 含义 | UI标识 |
|---|---|---|
| `QUEUE` | 标准入队（常规慢病管理） | 蓝色「标准入队」徽章 |
| `HIGH_RISK` | 高危重点人群（加强管理） | 红色「高危重点」徽章 |

---

## 三、人群识别规则

`identificationRules` 支持两种组合逻辑：
- `any_of`：满足任一条件即入队（常用于 QUEUE 层）
- `all_of`：需满足全部条件（常用于 HIGH_RISK 层）

### 数据来源 source 枚举

| source 值 | 含义 | 所属系统 |
|---|---|---|
| `mdcs_fund_list_opsp_trt_d` | 门慢特病种申请表 | INSURANCE_DB（医保结算库） |
| `setl_diag_list_d` | 结算诊断清单 | INSURANCE_DB |
| `setl_detl_d` | 结算明细（含药品/检查/住院） | INSURANCE_DB |
| `vital_measurements` | 生命体征记录 | PLATFORM_DB |
| `health_assessments` | 健康评估记录 | PLATFORM_DB |
| `medical_visit_records` | 就诊记录 | PLATFORM_DB |

### 操作符 op 枚举

`contains` / `contains_any` / `equals` / `gte` / `lte` / `in` / `in_value_set` / `exists`

---

## 四、里程碑路径 MilestoneTemplate

每个病种定义 3–4 个里程碑，按时间窗顺序进行：

### HTN_G3_comp 里程碑（示例）

| milestoneId | 名称 | timeWindowDays | 逾期策略 |
|---|---|---|---|
| `MS_HTN_01` | 入组与首次评估 | 7 | 7天未完成 → 人工随访 |
| `MS_HTN_02` | 30天随访与用药连续性 | 30 | 30天未完成 → 推送挂号协助 |
| `MS_HTN_03` | 90天关键检查补齐 | 90 | 超期 → 触发 Care Gap 告警 |

### 步骤结构 MilestoneStep

```typescript
{
  stepId: string;        // e.g. 'HTN_S01'
  taskCode: string;      // e.g. 'T_HTN_001'
  taskName: string;      // 用户可见任务描述
  evidenceCode: string;  // 关联 EvidenceRule.code
  deadlineDays: number;  // 从入组日起的截止天数
  reminderDays: number[];// 在第几天推送提醒（如 [3, 5, 7]）
}
```

---

## 五、验收证据规则 EvidenceRule

证据验收决定步骤是否完成。

### 数据来源 sourceType

| sourceType | 说明 |
|---|---|
| `INSURANCE_DB` | 从医保结算数据匹配（T+1日批处理） |
| `PLATFORM_DB` | 从平台业务库匹配（实时） |

### 匹配类型 matchType

| matchType | 含义 |
|---|---|
| `ICD` | 诊断代码精确匹配 |
| `KEYWORD` | 字段关键字包含匹配（管道符 `|` 分隔多个关键字） |
| `RANGE` | 数值范围（如 HbA1c<7.0%） |
| `COUNT` | 次数统计（格式：`TYPE\|count>=N\|days=D`） |
| `EXISTS` | 仅判断记录存在 |

**禁止行为**：❌ 不得自行更改 EvidenceRule.matchType 的语义或语法

---

## 六、权益 BenefitItem

| tier | 中文档位 | 价值范围（参考） |
|---|---|---|
| `LOW` | 基础档 | 1次问诊、10元券 |
| `MED` | 中档 | 20元券、挂号协助 |
| `HIGH` | 高档 | 陪诊服务、高额报销 |

### BenefitItem 字段

```typescript
interface BenefitItem {
  code: string;        // 唯一编码，如 'B_HTN_LAB_200'
  name: string;        // 权益名称
  tier: 'LOW' | 'MED' | 'HIGH';
  category: string;    // '报销' | '服务' | '积分' | '勋章'
  diseaseCode?: string;// 可空，空=通用权益
  value: number;       // 价值数量
  unit: string;        // '元' | '次' | '分'
  validDays: number;   // 有效期（天）
}
```

---

## 七、激励策略 RewardStrategy

每个里程碑步骤，针对 `QUEUE` 和 `HIGH_RISK` 分别配置权益组合：

```typescript
{
  code: string;                       // 唯一编码，如 'RP_HTN_S01_STD'
  name: string;
  milestoneId: string;
  stepId: string;
  populationTier: 'QUEUE' | 'HIGH_RISK';
  benefitCodes: string[];             // 引用 BenefitItem.code
  totalCapValue: number;              // 0 = 不限额
}
```

---

## 八、数据流向

```
INSURANCE_DB（医保结算批处理 T+1）
  → diseaseQueueRule 自动匹配
    → 入队（QUEUE 或 HIGH_RISK）
      → 里程碑步骤激活
        → evidenceRule 验收（实时 + 批处理）
          → 步骤完成 → rewardStrategy 发放权益
            → milestoneTracker 进度推进 → 下一里程碑
```

---

## 九、页面职责分工

| 页面 | 职责 |
|---|---|
| `DiseaseQueuePage` | 展示人群识别规则（Section A）、里程碑路径（Section B）、验收证据（Section C）；targetCount 可在线修改 |
| `MilestoneTrackerPage` | 展示各患者里程碑进展（卡片+抽屉），不显示规则配置 |
| `IncentiveSystemPage` | 配置权益库/奖励策略/权益矩阵，独立于队列规则 |
| `DiseasePathwayPage`（参保人端） | 展示个人专病路径进度和已获权益 |
