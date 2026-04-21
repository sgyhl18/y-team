# 险种受众规则规范（产品推荐映射）

**前端接口**：`frontend/admin/api.ts → AudienceRule / MOCK_AUDIENCE_RULES`
**管理页面**：`frontend/admin/pages/InsuranceRulesPage.tsx`
**后端端点**：`GET/POST/PUT/DELETE/PATCH /admin/insurance/rules`

> ⚠️ 修改受众规则时必须对照本文档，不能自行更改 conditionsJson 字段结构或 productCodes 枚举。

---

## 一、AudienceRule 数据结构

```typescript
interface AudienceRule {
  id?: number;
  ruleName: string;          // 规则名称（展示用）
  description: string;       // 规则说明
  conditionsJson: string;    // JSON 字符串，见 ConditionsShape
  productCodes: string;      // 逗号分隔的 productCode，如 'HGI-BASIC,HGI-CHRONIC'
  priority: number;          // 优先级，数字越大越优先（范围 1–25）
  enabled: boolean;
}

interface ConditionsShape {
  tags?: string[];           // 受众标签 value 列表（来自 audience_tags 表）
  ageMin?: number;
  ageMax?: number;
  gender?: 'M' | 'F';
  insuranceType?: string;    // 险种类型
}
```

---

## 二、productCodes 可用值

| productCode | 产品名称 | 适用人群 |
|---|---|---|
| `HGI-BASIC` | HGI基础保障版 | 健康人群、新参保人 |
| `HGI-CHRONIC` | HGI慢病管理版 | 慢病患病人群（L2/L3） |
| `HGI-PREMIUM` | HGI高端全保版 | 高风险/高需求人群（L4/L5） |

多产品用逗号分隔：`'HGI-BASIC,HGI-CHRONIC'`

---

## 三、25 条规则映射（MOCK_AUDIENCE_RULES）

| id | 规则名称 | 适用标签 | 推荐产品 | priority |
|---|---|---|---|---|
| 1 | 新参保人员-欢迎礼包 | NEW_MEMBER | HGI-BASIC | 25 |
| 2 | 健康成年人-预防保障 | HEALTHY_ADULT, age 18-64 | HGI-BASIC | 24 |
| 3-5 | 高血压/糖尿病/冠心病 慢病管理 | V01_hypertension 等 | HGI-CHRONIC | 20-22 |
| 6-8 | L3-L4 复杂慢病 / 重症 | L3/L4 层级标签 | HGI-CHRONIC, HGI-PREMIUM | 15-19 |
| 9-12 | 长护评估/失能康复 | L5/LTC 标签 | HGI-PREMIUM | 10-14 |
| 13-24 | 各细分人群覆盖规则 | 各 V 系列标签 | 混合推荐 | 2-9 |
| 25 | VIP会员-专属服务 | VIP_MEMBER | 全三款 | 1 |

**priority 规则**：同一用户同时匹配多条规则时，取 priority 最高的那条生效。

---

## 四、运行逻辑

```
用户触发场景（如：报告异常）
  → 查询 audience_tags 获取用户当前标签
    → 遍历 audience_rules（按 priority 降序）
      → 第一条满足 conditionsJson 的规则胜出
        → 推送 productCodes 中的产品
```

---

## 五、禁止行为

- ❌ 不能自行增加 productCodes 枚举值（需先在 insurance_products 表中创建产品）
- ❌ conditionsJson 中的 tags 值必须存在于 audience_tags 表中
- ❌ priority 范围为 1–25，不能超出（当前已有 25 条规则占满所有 priority）
