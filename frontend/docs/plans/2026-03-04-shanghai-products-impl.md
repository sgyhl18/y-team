# 上海项目产品库导入实施计划

**来源**：`docs/【上海】产品模块清单-0304.xlsx`
**日期**：2026-03-04
**范围**：管理端 → 项目产品配置 → 项目保险产品页面

---

## 一、需求摘要

将 Excel 中 8 款上海真实保险产品导入系统：

| # | productCode | 产品名 | 标签 | 价格 |
|---|---|---|---|---|
| 1 | SH_HUIMINBAO | 沪惠保 | 惠民保 | ¥129 |
| 2 | SH_ERBAO | 沪儿保 | 少儿惠民保 | ¥550起 |
| 3 | SH_DONGBAO | 沪动保 | 运动健康险 | ¥255 |
| 4 | SH_HUYANIBAO | 护眼保 | 少儿专病险 | ¥358起 |
| 5 | SH_XINBAO | 沪新保 | 新团险 | ¥881起 |
| 6 | SH_YINBAO | 沪银保 | 专病防治险 | 待定 |
| 7 | SH_HIGH_END | 高端医疗险（上海版） | 高端医疗险 | 待定 |
| 8 | SH_ULTRA | 超高端医疗险（上海版） | 高端医疗险 | 待定 |

---

## 二、架构决策

| 决策点 | 方案 | 理由 |
|---|---|---|
| 费率表 | `rate_table_json` TEXT 列 | 各产品结构差异大（单价/年龄段/多版本），JSON最灵活 |
| 药品目录 | 只存目录名称，不建管理页 | MVP 阶段，避免过度工程 |
| 现有旧产品 | 加 `product_type` 区分 | 旧6条 → LEGACY，新8条 → SH_COMMERCIAL |
| 保障责任 | 加 `deductible` + `coverage_notes` 列 | 结构化展示免赔额和特别说明 |

---

## 三、实施 Tracks（并行）

### Track 1：后端 (V30 migration + Java)

**V30__shanghai_products.sql**：
1. ALTER `insurance_products` 加 7 列：
   - `insurance_company TEXT` — 承保公司
   - `age_range VARCHAR(50)` — 投保年龄
   - `coverage_period VARCHAR(20)` — 保障期限
   - `health_mgmt_services TEXT` — 健管服务
   - `rate_table_json TEXT` — 费率表 JSON
   - `drug_catalog_name VARCHAR(100)` — 药品目录名
   - `product_type VARCHAR(30) DEFAULT 'SH_COMMERCIAL'` — 产品类型

2. ALTER `product_coverages` 加 2 列：
   - `deductible VARCHAR(300)` — 免赔额
   - `coverage_notes TEXT` — 特别说明

3. UPDATE 旧 6 条产品 → `product_type = 'LEGACY'`

4. INSERT 8 条新产品 + 保障责任 + 健康任务 + FAQ

**Java 修改**：
- `InsuranceProduct.java` — 加 7 个字段
- `ProductCoverage.java` — 加 `deductible` + `coverageNotes`
- `InsuranceAdminService.java` — 更新 ProductFullDto record + toFullDto + updateProduct

---

### Track 2：前端 API (admin/api.ts)

- `InsuranceProduct` interface 加 7 个字段
- `ProductCoverage` interface 加 `deductible` + `coverageNotes`
- `MOCK_INSURANCE_PRODUCTS` 替换为 8 条新产品（旧3条保留标 `productType: 'LEGACY'`）

---

### Track 3：前端页面 (InsuranceProductsPage.tsx)

新增显示内容：
1. **基本信息 Tab** 新增 3 组字段：
   - 承保公司 / 投保年龄 / 保障期限
   - 健管服务（文本展示）
   - 费率表（rateTableJson 解析成结构化表格展示，只读）
   - 药品目录（文本，如"沪惠保药品目录 (87条)"）

2. **保障责任 Tab** 扩展每行显示：
   - 原有：名称/保额/赔付比例
   - 新增：免赔额 / 特别说明

3. **产品列表** 左侧加 `productType` 标签过滤（全部/上海项目/旧版）

---

## 四、数据结构 — 费率表 JSON 格式规范

```json
// 单价型（沪惠保、沪动保）
{ "type": "fixed", "rate": "129元" }

// 年龄段型（沪儿保、沪新保）
{ "type": "age_bands", "bands": [{"label": "0-5岁", "rate": "880元"}, ...] }

// 多版本+年龄段（护眼保）
{ "type": "multi_tier", "tiers": [
  { "tierName": "普惠版", "bands": [{"label": "3-5岁", "insured": "368元", "uninsured": "387元"}, ...] },
  { "tierName": "标准版", "bands": [...] },
  { "tierName": "尊享版", "bands": [...] }
]}

// 待定型（沪银保、高端、超高端）
{ "type": "pending" }
```

---

## 五、关键约束

- ❌ 不得修改已有 productCode 的语义（`A1–A4, hudongbao, xintuanxian` 保留为 LEGACY）
- ❌ 新 SH_COMMERCIAL 产品的 productCode 必须以 `SH_` 开头
- ✅ 费率表 JSON 必须按上述格式存储，InsuranceProductsPage 只读解析展示
- ✅ 药品目录名称存 `drug_catalog_name`（如"沪惠保药品目录"），暂不建关联表

---

## 六、测试验收

- [ ] V30 migration 执行无报错
- [ ] GET /admin/insurance/products 返回 14 条（6 LEGACY + 8 SH_COMMERCIAL）
- [ ] 管理端产品列表可按 productType 过滤
- [ ] 沪惠保详情：5条保障责任含免赔额 / 2条FAQ / 无健康任务
- [ ] 沪动保详情：4条保障责任 / 2条健康任务（周+季度）/ 正确的费率表展示
- [ ] 沪新保费率表（13个年龄段）在 UI 中正确渲染
- [ ] 护眼保费率表（多版本+年龄段）在 UI 中正确渲染
