# 保险产品目录规范

**前端接口**：`frontend/admin/api.ts → ProductFullDto / CommercialProductItem / MOCK_INSURANCE_PRODUCTS`
**管理页面**：`frontend/admin/pages/InsuranceProductsPage.tsx`
**后端端点**：`GET/POST/PUT/DELETE /admin/insurance/products`

---

## 一、两类产品的区别

| 类型 | 接口 | 含义 |
|---|---|---|
| **HGI 产品**（InsuranceProduct） | `/admin/insurance/products` | 项目自研的健康管理保险产品（3款），有 coverages/tasks/rewards/faqs 子项 |
| **商业产品**（CommercialProductItem） | `/admin/products` | 外部商业保险（百万医疗/惠民保等），有精算参数（deductible/tierThreshold/rates） |

---

## 二、HGI 三款产品（productCode 枚举，不可修改）

| productCode | 名称 | 年保费 | 目标人群 | 主要覆盖 |
|---|---|---|---|---|
| `HGI-BASIC` | HGI基础保障版 | ¥888/年 | 健康人群（L0–L1） | 门诊¥5000(70%) + 住院¥20000(80%) |
| `HGI-CHRONIC` | HGI慢病管理版 | ¥1,688/年 | 慢病人群（L2–L3） | 门诊¥10000(75%) + 住院¥50000(85%) + 专科¥5000 |
| `HGI-PREMIUM` | HGI高端全保版 | ¥3,288/年 | 重症/高风险（L4–L5） | 全病种¥100000(90%) + 特药 + 陪诊 + 24h管家 |

### ProductFullDto 子项结构

```typescript
interface ProductFullDto extends InsuranceProduct {
  coverages: ProductCoverage[];    // 保障项目（名称、金额、报销比例）
  tasks: ProductHealthTask[];      // 绑定的健康任务（frequency、unlocksBenefit）
  rewards: ProductReward[];        // 奖励说明
  upgrades: ProductUpgrade[];      // 升级路径说明
  faqs: ProductFaq[];              // 常见问题
}
```

**关键字段说明**：
- `badge`：产品标签，如 `热销`、`推荐`、`新品`
- `themeColor`：十六进制颜色，影响前端产品卡片主题色
- `sortOrder`：展示顺序，数字小在前

---

## 三、商业产品（精算参数）

4 个商保产品，`productType` 枚举：

| productType | 含义 |
|---|---|
| `hospitalization_million` | 百万医疗险 |
| `huimin` | 惠民保（政府合作） |
| `enterprise_new` | 新型企业团险 |
| `enterprise_sup` | 传统企业补充医疗 |

### CommercialProductItem 精算字段

```typescript
interface CommercialProductItem {
  deductible: number;         // 免赔额 ¥
  tierThreshold: number;      // 分档阈值 ¥（超过此金额适用 rateAboveTier）
  rateWithinTier: number;     // 阈值内报销比例（0–1）
  rateAboveTier: number;      // 阈值上报销比例（0–1）
  maxCoverage: number | null; // 年度最高赔付（null = 无上限）
  coversZizhi: boolean;       // 是否覆盖自治（统筹内自付）
  coversZifei: boolean;       // 是否覆盖自费（统筹外）
  coversExtraDrug: boolean;   // 是否覆盖院外特药
}
```

### 4 款商保参数速查

| productCode | 免赔额 | 年保费 | Zizhi | Zifei | 特药 |
|---|---|---|---|---|---|
| HOSP_MILLION_A | ¥10,000 | ¥888 | ✅ | ❌ | ✅ |
| HUIMIN_2025 | ¥20,000 | ¥129 | ✅ | ✅ | ❌ |
| ENT_NEW_BASIC | ¥5,000 | ¥1,200 | ✅ | ❌ | ❌ |
| ENT_SUP_TRAD | ¥0 | ¥800 | ✅ | ✅ | ❌ |

---

## 四、P 分中的商保使用方式

P 分的 `current_oop_ratio` 计算使用 CommercialProductItem 精算参数：

```
sim_oop = sim_cost × R[cost_bin, insu_type]

// 若用户持有商保：
adjusted_oop = sim_oop × (1 - rateWithinTier)  // 在阈值内部分
             + max(0, sim_oop - tierThreshold) × (1 - rateAboveTier)
```

即：**修改商保产品精算参数会直接影响 P 分计算**。

---

## 五、禁止行为

- ❌ 不能自行增加 HGI 产品的 productCode（枚举值 HGI-BASIC/CHRONIC/PREMIUM 固定）
- ❌ 不能修改 productType 枚举（影响 P 分精算逻辑）
- ❌ themeColor 修改需同时更新参保人端产品卡片的 Tailwind 样式映射
