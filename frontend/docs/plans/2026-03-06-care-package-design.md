# 商保补充护理服务包 — 设计文档

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 将两条商保补充护理服务主线（重度失能居家权益卡 / 防失能康复服务包）录入管理端服务项目库商保分区，并在参保人端为李大爷（重度失能）展示3层级权益卡组件。

**Architecture:** 纯前端改动。新增 `CarePackage` 数据结构和 22 条商保 ServiceItem，`LtcServiceItemsPage` 新增"商保服务包"Tab，`GuaranteeTabV2` 李大爷区块替换为3段Tab权益卡组件，由 `ltcAssessmentTier` 字段驱动渲染。

**Tech Stack:** React, TypeScript, Tailwind CSS

---

## 核心约束

- 新服务项目编码：S037–S058（康复预留段 + 其他预留段），不得修改已发布项目 code
- 商保 payer 枚举值已存在（`'商保'`），直接使用，不新增枚举
- `ltcAssessmentTier` 仅 `li_father` 为 `'SEVERE'`，其他 persona 为 `null`
- 管理端 `CarePackage` 数据与参保人端 `MOCK_LTC_ASSESSMENT` 保持同步
- 防失能康复服务包（主线B）：管理端完整录入，参保人端暂不渲染（预留 `MODERATE`/`MILD` 分支口子）

---

## 数据结构设计

### admin/api.ts 新增

```typescript
// ─── 商保服务包（Care Package）──────────────────────────────────────────────
export interface CarePackageTierItem {
  serviceCode: string;   // 对应 ServiceItem.code（S037–S058）
  serviceName: string;
  frequency: string;     // '1次/月' '+10h/月' '7×24' 等
}

export interface CarePackageTier {
  tierId: 'BASIC' | 'PLUS' | 'PREMIUM';
  tierName: string;
  badge?: string;        // '热门推荐' | '全方位托底'
  pricing: string;
  pricingNote?: string;
  ltcFundDesc?: string;  // 长护基金待遇说明（主线A专用）
  items: CarePackageTierItem[];
  ctaLabel: string;
  ctaPage: string;       // 跳转目标页
}

export interface CarePackage {
  packageId: 'PKG_SEVERE_LTC' | 'PKG_PREVENT_REHAB';
  packageName: string;
  targetDesc: string;
  assessmentTiers: ('SEVERE' | 'MODERATE' | 'MILD')[];
  themeColor: string;    // Tailwind color token 'orange' | 'green'
  tiers: CarePackageTier[];
  addOns: { serviceCode: string; serviceName: string; desc: string }[];
  status: '发布' | '草稿';
}

export const MOCK_CARE_PACKAGES: CarePackage[] = [ /* 见下方 */ ];
```

### api.ts 新增（参保人端评估触发）

```typescript
export const MOCK_LTC_ASSESSMENT: Record<string, 'SEVERE' | 'MODERATE' | 'MILD' | null> = {
  li_main:   null,
  li_wife:   null,
  li_father: 'SEVERE',
  li_mother: null,
  li_child:  null,
};
```

---

## 新增服务项目（22条，payer=商保）

### 主线A/B 共用项（S037–S052）

| code | 名称 | category | roles | minDuration | needOrder | needConsent |
|---|---|---|---|---|---|---|
| S037 | 医护风险评估建档 | 其他 | NURSE | 30 | false | false |
| S038 | 线上医护随访 | 其他 | NURSE | 30 | false | false |
| S039 | 护理关键操作教学 | 其他 | NURSE | 45 | false | false |
| S040 | 互联网康复评估与指导 | 康复 | PT | 30 | false | false |
| S041 | 互联网药物管理 | 其他 | NURSE | 20 | false | false |
| S042 | 喘息照护扩容(小时包) | 生活照护 | CARE | 60 | false | false |
| S043 | 基础医疗护理(上门) | 临床护理 | NURSE | 30 | true | true |
| S044 | 个性化康复方案+上门指导 | 康复 | PT/OT | 60 | false | false |
| S045 | 慢病基础管理(线上) | 其他 | NURSE | 20 | false | false |
| S046 | 互联网开药+免费邮寄 | 其他 | NURSE | 15 | false | false |
| S047 | 康复设备租赁 | 其他 | PT | 60 | false | false |
| S048 | MDT远程多学科会诊 | 其他 | NURSE/PT/OT | 60 | false | false |
| S049 | 24小时医康养团队服务 | 其他 | NURSE | 15 | false | false |
| S050 | 绿色转诊优先 | 其他 | NURSE | 15 | false | false |
| S051 | 24小时居家护士 | 临床护理 | NURSE | 60 | true | true |
| S052 | 康复工程与辅具 | 其他 | OT | 60 | false | false |

### 主线B 专属项（S053–S058）

| code | 名称 | category | roles | minDuration |
|---|---|---|---|---|
| S053 | 上门肢体康复 | 康复 | PT | 45 |
| S054 | 线上认知训练(商保) | 其他 | OT | 30 |
| S055 | 上门生活能力训练 | 康复 | OT | 45 |
| S056 | 慢病精细化管理(线上) | 其他 | NURSE | 30 |
| S057 | 康复复评与方案更新 | 其他 | PT/OT | 45 |
| S058 | 康复工程定制服务 | 其他 | OT | 60 |

---

## 服务包内容映射

### PKG_SEVERE_LTC — 重度失能居家权益卡

**基础版（BASIC）**
- ltcFundDesc: 全护包≥30h/月 · 专护包≥16h/月 · 基础生活照料 + 护士督导
- 商保增值: S037×1次, S038×1次/月, S039×1次/季, S040×1次/季, S041×1次/月
- CTA: 「查看当前待遇」→ `ltc-apply`

**升级版（PLUS）**- badge: 热门推荐
- 含基础版全部 + S042×+10h/月, S043×1次/月, S044×1次/月, S045, S046×1次/月
- CTA: 「咨询升级版」→ `product-recommendation`

**豪华版（PREMIUM）**
- badge: 全方位托底
- 含升级版全部 + S042×+30h/月(覆盖+10h档), S047×1种/月, S048×1次/季, S049×7×24, S050
- CTA: 「定制豪华版」→ `product-recommendation`

**通用高阶货架（addOns）**: S051, S048, S052, S047

### PKG_PREVENT_REHAB — 防失能康复服务包

**基础版**: S053×2次/月, S054×1次/周, S055×2次/月, S056×1次/月, S057×1次/季, S058家属培训×1次/季

**升级版**: 基础版 + S053×4次/月, S043×1次/月, S044×1次/月, S046×1次/月

**豪华版**: 升级版 + S053×8次/月, S047×1种/月, S048×1次/季, S049×7×24, S050, S058

**通用高阶货架**: 同主线A

---

## 管理端 UI — LtcServiceItemsPage

### 改动范围
- 文件: `frontend/admin/pages/LtcServiceItemsPage.tsx`
- 在现有 payer 筛选 Tab 前，新增顶层 Tab: `服务项目` | `商保服务包`
- "商保服务包" Tab 内容:
  - 2张 `CarePackageCard` 组件（主线A橙色主题 / 主线B绿色主题）
  - 每张卡片内嵌3个 tier 小卡片横排（desktop-friendly，列表内滚动）
  - 每个 tier 展开后显示完整服务项目列表（serviceCode + frequency）
  - 底部"通用高阶货架"统一展示为小标签列表
- "服务项目" Tab 保持现有逻辑，payer 筛选增加"商保"选项后可见 S037–S058

---

## 参保人端 UI — GuaranteeTabV2

### 改动范围
- 文件: `frontend/components/GuaranteeTabV2.tsx`
- 在"为你量身推荐"区块内，当 `ltcTier === 'SEVERE'` 时，在推荐卡之前插入 `<CarePackageSevereCard>` 组件
- `CarePackageSevereCard` 内部:
  - SectionHeader: "居家长护权益卡" + 副标题"长护险待遇 + 商保增值，共3档"
  - 3段 Tab（基础版/升级版/豪华版），默认选中 `BASIC`
  - 升级版 badge: orange pill "热门推荐"；豪华版 badge: purple pill "全方位托底"
  - 激活 Tab 对应内容区:
    - 若有 `ltcFundDesc`: 灰色底块展示长护基金待遇（标注"政策待遇"）
    - 绿色底块展示商保增值服务项（checkmark 列表 + frequency badge）
    - CTA 按钮（全宽，按 tier 不同颜色）
  - 豪华版底部追加"通用高阶货架"4项（灰色小卡片）
- `ltcTier` 来源: `MOCK_LTC_ASSESSMENT[persona]`（从 `api.ts` import）

---

## 文件改动范围汇总

| 文件 | 改动 |
|---|---|
| `frontend/api.ts` | 新增 `MOCK_LTC_ASSESSMENT` |
| `frontend/admin/api.ts` | 新增 `CarePackageTierItem` / `CarePackageTier` / `CarePackage` 接口 + `MOCK_CARE_PACKAGES` 数据（2条主线×3tier）+ 22条商保 ServiceItem 追加到 `getLtcServiceItemsConfig` mock |
| `frontend/admin/pages/LtcServiceItemsPage.tsx` | 新增顶层 Tab + `CarePackageCard` 组件内联实现 |
| `frontend/components/GuaranteeTabV2.tsx` | 新增 `CarePackageSevereCard` 组件 + `ltcTier` 触发逻辑 |

不涉及：后端代码、其他 Tab、doctor/caregiver 子应用、任何规则 MD 文件。
