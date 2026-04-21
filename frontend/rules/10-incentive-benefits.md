# 激励权益体系规范

**前端接口**：`frontend/admin/api.ts → BenefitItem / RewardStrategy / BenefitMatrix`
**管理页面**：`frontend/admin/pages/IncentiveSystemPage.tsx`（3 Tab：权益库/奖励策略/权益矩阵）
**后端端点**：`GET/POST /admin/disease/benefits`、`GET/POST /admin/disease/rewards`、`GET /admin/disease/matrix`

> ⚠️ 激励体系与专病队列深度耦合，修改前必须同时参考 `09-disease-queue.md`。

---

## 一、权益库 BenefitItem

### 档位枚举（tier）

| tier | 中文名 | UI 颜色 | 典型价值 |
|---|---|---|---|
| `LOW` | 基础档 | 灰色 (gray) | 1次线上问诊、10元药房券 |
| `MED` | 中档 | 琥珀色 (amber) | 20–50元券、挂号协助1次 |
| `HIGH` | 高档 | 红色 (red) | 陪诊服务、额度较高的报销 |

### 字段说明

```typescript
interface BenefitItem {
  code: string;         // 唯一编码，如 'B_HTN_LAB_200'（命名建议：B_{DiseasePrefix}_{Type}_{Value}）
  name: string;         // 用户可见名称，如 '检测报销额度+200元'
  tier: 'LOW' | 'MED' | 'HIGH';
  category: string;     // 自由文本，建议取值：'报销' | '服务' | '积分' | '勋章'
  diseaseCode?: string; // 可空：空字符串/undefined = 通用权益，否则绑定特定病种
  value: number;        // 价值数量（如 200、1、50）
  unit: string;         // '元' | '次' | '分' | '积分'
  validDays: number;    // 有效期天数（如 30、90）
}
```

### 编码命名规范

- 病种绑定：`B_{DISEASE_PREFIX}_{TYPE}_{VALUE}`，如 `B_HTN_LAB_200`
- 通用权益：`B_GEN_{TYPE}_{VALUE}`，如 `B_GEN_CONSULT_1`
- 禁止使用无规律的随机编码

---

## 二、奖励策略 RewardStrategy

将权益项绑定到特定病种-里程碑-步骤-人群层级：

```typescript
interface RewardStrategy {
  code: string;                       // 唯一编码，如 'STR_HTN_L2_M1'
  name: string;                       // 策略名称
  milestoneId: string;                // 关联 MilestoneTemplate.milestoneId
  stepId: string;                     // 关联 MilestoneStep.stepId
  populationTier: 'QUEUE' | 'HIGH_RISK';  // 适用人群层级
  benefitCodes: string[];             // 引用 BenefitItem.code（可多项）
  totalCapValue: number;              // 总上限价值（0 = 不限额）
}
```

### 策略编码命名建议

`STR_{DISEASE_PREFIX}_{TIER_ABBR}_{MILESTONE_ABBR}`，如：
- `STR_HTN_STD_M1`（高血压 标准层 里程碑1）
- `STR_HTN_HR_M1`（高血压 高危层 里程碑1）

---

## 三、权益矩阵 BenefitMatrix

矩阵表达「哪个人群标签 × 哪个里程碑步骤 → 使用哪条奖励策略」：

```typescript
interface BenefitMatrix {
  populationTag: string;       // 队列规则 code（对应 queueRule.code）
  milestoneId: string;
  stepId: string;
  rewardStrategyCode: string;  // 引用 RewardStrategy.code
}
```

矩阵在 `IncentiveSystemPage → 权益矩阵 Tab` 按病种展示，行=人群标签，列=里程碑×步骤。

---

## 四、Mock 数据位置

激励体系 Mock 数据**内嵌在 MOCK_DISEASE_RULEBOOKS** 中（`frontend/admin/api.ts`），每个 DiseaseRulebook 包含：
- `benefitItems`: BenefitItem[]
- `rewardStrategies`: RewardStrategy[]
- `benefitMatrix`: BenefitMatrix[]

`IncentiveSystemPage` 去重合并后展示（按 `BenefitItem.code` 去重）。

---

## 五、数据访问逻辑

```typescript
// 权益库去重（防止跨病种重复）
getBenefitItems().then(items => {
  const map = new Map<string, BenefitItem>();
  items.forEach(i => { if (!map.has(i.code)) map.set(i.code, i); });
  setBenefitItems(Array.from(map.values()));
});

// 策略列表（按病种前缀过滤）
const prefixMap = {
  HTN_G3_comp: 'HTN', DM_comp: 'DM', CHD_PCI_post: 'CHD',
  COPD: 'COPD', STROKE_rehab: 'STROKE', HEALTHY_ADULT: 'HA', CHILDREN: 'CHILD',
};
```

---

## 六、三 Tab 职责分工

| Tab | 功能 | 可操作 |
|---|---|---|
| 权益库配置 | 管理所有 BenefitItem | 新增、编辑（code/名称/档位/类别/价值/单位/有效期） |
| 奖励策略 | 绑定权益到里程碑步骤 | 新增策略（级联选病种→里程碑→步骤） |
| 权益矩阵 | 按病种查看矩阵分配 | 只读展示（hover tooltip 显示权益明细） |
