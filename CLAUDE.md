# Claude Code 工作规范 — GRYBY / HGI 项目

## 核心技术栈
- **前端**：React + TypeScript + Tailwind CSS + Vite，入口 `frontend/`
- **后端**：Spring Boot 3 + JPA + MySQL 8 + Flyway，入口 `backend/`
- **管理端子应用**：`frontend/admin/`，`frontend/doctor/`，`frontend/caregiver/`

---

## 🚨 评分算法与业务规则硬性约束

> **规则库索引**：`frontend/rules/README.md`（17份规则文档，修改任何涉及规则的代码前必读）

**改动以下任何内容之前，必须先阅读对应文档：**

### 评分算法

| 涉及内容 | 必读文档 |
|---|---|
| H 分维度、模块、权重、mock 数据 | `frontend/rules/01-hgi-h-score.md` |
| P 分公式、pBreakdown 字段、mock 数据 | `frontend/rules/02-hgi-p-score.md` |
| R 分分层、rTier、rCoeff | `frontend/rules/03-hgi-r-score.md` |
| HGI 总分公式（H×P×F×r(R)） | 上述三份文档均需阅读 |

### 业务规则引擎

| 涉及内容 | 必读文档 |
|---|---|
| 人群分层（L0–L5+S / 标签命名 / 识别逻辑） | `frontend/rules/04-population-stratification.md` |
| 险种受众规则（productCodes / conditionsJson / 25条规则） | `frontend/rules/05-insurance-rules.md` |
| 险种产品配置（HGI 3款 / 商保 4款 / 精算字段） | `frontend/rules/06-insurance-products.md` |
| 健康路径任务（PathwayCode / taskType / serviceLevel） | `frontend/rules/07-pathway-tasks.md` |
| CARE GAP 引擎（GapType / ScheduleMode / 25条规则 / 状态机） | `frontend/rules/08-caregap-engine.md` |
| 专病队列管理（DiseaseCode / 人群识别 / 里程碑 / 证据） | `frontend/rules/09-disease-queue.md` |
| 激励权益体系（BenefitItem tier / RewardStrategy / BenefitMatrix） | `frontend/rules/10-incentive-benefits.md` |
| 长护险风险评估（5条硬触发 / 积分模型 / 颜色阈值 / 照护计划） | `frontend/rules/11-ltc-risk-plan.md` |
| 长护 KPI 规则（基础100分 / 扣分 / 加分 / 抽检率） | `frontend/rules/12-ltc-kpi-rules.md` |
| 长护 SOP 模板（10条模板 / RoleType / EvidenceType） | `frontend/rules/13-ltc-sop-templates.md` |
| 长护服务项目库（S001–S036 / category / role / payer） | `frontend/rules/14-ltc-service-items.md` |
| 服务推荐规则（7场景 / 4服务类型 / priority 排序） | `frontend/rules/15-service-recommendation.md` |
| 多城市参数配置（SH/BJ/YY / 医保参数 / 长护给付） | `frontend/rules/16-city-config.md` |
| 消息推送规则（8事件 / 5模板 / ${varName} 格式） | `frontend/rules/17-message-push.md` |

**禁止行为**（血泪教训，曾实际发生）：
- ❌ 自行编造 H 分维度名称（如"运动管理"、"饮食管理"——H 分中不存在这两个维度）
- ❌ 不读文档直接写 mock 分数和权重
- ❌ 将 P 分内容放在健康画像页（H 分职责域）展示
- ❌ 将 H 分内容放在保障页（P 分职责域）展示
- ❌ 自行增加 DiseaseCode 枚举值（必须与后端 V26 migration 对齐）
- ❌ 修改长护险 5 条硬触发条件（临床定义，非产品自由决策）
- ❌ 修改人群分层 L0–L5 层级名称或 layerCode（下游服务推荐依赖这些值）
- ❌ 修改 CARE GAP 的 GapType / ScheduleMode 枚举（与后端 V24+V25 migration 对齐）
- ❌ 修改 LTC KPI 基础评分总分（b1+b2+b3+b4 必须始终 = 100）
- ❌ 扩展 SOP EvidenceType / RoleType 枚举（照护师端采集逻辑依赖这4个固定值）
- ❌ 修改短信模板变量格式（必须是 `${varName}`，不能用 `{{}}` 或 `%%`）

**正确的 H 分维度结构**：
```
患病人群：M1(并发症负担/30) + M2(住院急诊/20) + M3_PDC(用药依从/20) + M3_CHECK(检查依从/30)
健康人群：M1(疾病负担满分/30) + M2(住院稳定满分/20) + M4(预防筛查/50)
```

---

## 页面职责分离

| Tab | 职责 | 核心数据 |
|---|---|---|
| 健康 Tab → 健康画像 | H 分构成，疾病负担，检查依从 | `hDimensions`（M1/M2/M3/M4） |
| 保障 Tab | P 分，三维诊断，商保推荐 | `pBreakdown`，`coverage` |

P 分计算依据（灾难性概率、自付比、公式、R 分层）统一在**保障 Tab**展示，不在健康 Tab 重复。

---

## 代码规范

### 前端
- Mock fallback 必须与真实接口返回结构完全一致，字段不能自行增减
- `api.ts` 中每个接口字段旁须有注释说明算法来源或业务含义
- 新增评分相关 interface 字段时，同步更新对应算法文档

### 后端
- 数据库迁移用 Flyway，文件格式：`V{n}__{描述}.sql`，版本号必须连续
- 管理员账号：13900139000 / admin123（AuthService 硬编码，非数据库）
- 端点前缀：`/admin/...`，`/doctor/...`，`/caregiver/...`，`/health/...`

---

## 多城市配置

- 城市配置文件：`frontend/admin/city-configs/`（shanghai.ts / beijing.ts）
- 城市切换通过 Vite `--mode` flag（`VITE_CITY_CODE` env var）
- 开发：`npm run dev:shanghai`（port 3000）或 `npm run dev:beijing`（port 3001）

---

## Persona Keys

| Key | 人物 | 人群类型 | 主要疾病 |
|---|---|---|---|
| `li_main` | 李先生（主账号） | 健康人群 | 无 |
| `li_wife` | 张女士 | 健康人群 | 无 |
| `li_father` | 李大爷 | 患病人群 | 脑卒中后遗症 + 高血压（R3） |
| `li_mother` | 王大妈 | 患病人群 | 2型糖尿病 + 高血压（R2） |
| `li_child` | 孩子 | 健康人群 | 无 |

---

## 关键文件路径

```
frontend/api.ts                                   主 API + Mock 数据（含 MOCK_SCORE_EXPLAIN）
frontend/components/HealthTab.tsx                 参保人健康画像（H 分展示）
frontend/components/GuaranteeTabV2.tsx            参保人保障页（P 分展示）
frontend/admin/api.ts                             管理端 API（含 MOCK_DISEASE_RULEBOOKS）
frontend/admin/components/Layout.tsx              管理端侧边栏导航
frontend/admin/App.tsx                            管理端路由

── 规则库（统一入口）──────────────────────────────────────────────
frontend/rules/README.md                          规则库总索引 ← 先看这里
frontend/rules/01-hgi-h-score.md                 H 分算法 ← 必读
frontend/rules/02-hgi-p-score.md                 P 分算法 ← 必读
frontend/rules/03-hgi-r-score.md                 R 分算法 ← 必读
frontend/rules/04-population-stratification.md   人群分层
frontend/rules/05-insurance-rules.md             险种受众规则
frontend/rules/06-insurance-products.md          险种产品配置
frontend/rules/07-pathway-tasks.md               健康路径任务
frontend/rules/08-caregap-engine.md              CARE GAP 引擎 ← 必读
frontend/rules/09-disease-queue.md               专病队列规则 ← 必读
frontend/rules/10-incentive-benefits.md          激励权益体系
frontend/rules/11-ltc-risk-plan.md               长护险风险评估 ← 必读
frontend/rules/12-ltc-kpi-rules.md               长护 KPI 规则
frontend/rules/13-ltc-sop-templates.md           长护 SOP 模板
frontend/rules/14-ltc-service-items.md           长护服务项目库
frontend/rules/15-service-recommendation.md      服务推荐规则
frontend/rules/16-city-config.md                 多城市参数配置
frontend/rules/17-message-push.md                消息推送规则
```
