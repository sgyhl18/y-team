# HGI 规则库总索引

> 本文件夹是 **唯一权威规则文档库**。所有业务规则、算法参数、枚举值、数据结构，以本文件夹为准。
> 改动任何涉及规则的代码前，必须先查阅对应文档。

---

## 规则清单（17 个系统）

### 评分算法（HGI Core）

| # | 文件 | 系统名称 | 关键约束 |
|---|---|---|---|
| 01 | [hgi-h-score.md](./01-hgi-h-score.md) | H 分 — 健康照护完整度 | M1/M2/M3/M4 模块结构，患病/健康人群分流 |
| 02 | [hgi-p-score.md](./02-hgi-p-score.md) | P 分 — 保障充分度 | Monte Carlo 公式，probDisaster/currentOopRatio |
| 03 | [hgi-r-score.md](./03-hgi-r-score.md) | R 分 — 未来风险分层 | R0/R1/R2/R3 阈值，r(R) 系数，硬性高风险覆盖 |

### 人群与产品规则

| # | 文件 | 系统名称 | 关键约束 |
|---|---|---|---|
| 04 | [population-stratification.md](./04-population-stratification.md) | 人群分层 / 受众标签库 | L0–L5+S 层级体系，标签命名格式 V01_xxx |
| 05 | [insurance-rules.md](./05-insurance-rules.md) | 险种受众规则（标签→产品映射） | 25 条映射规则，priority 字段，conditionsJson |
| 06 | [insurance-products.md](./06-insurance-products.md) | 保险产品目录 | 3 个 HGI 产品 + 4 个商保产品，productCode 枚举 |
| 07 | [pathway-tasks.md](./07-pathway-tasks.md) | 健康路径任务库 | pathwayCode / taskType / layerCode 枚举 |

### 医疗管理规则引擎

| # | 文件 | 系统名称 | 关键约束 |
|---|---|---|---|
| 08 | [caregap-engine.md](./08-caregap-engine.md) | CARE GAP 引擎（25条规则） | gapType / scheduleMode / matchType 枚举 |
| 09 | [disease-queue.md](./09-disease-queue.md) | 专病队列规则手册（7病种） | DiseaseCode 枚举，里程碑 ID 命名，证据 matchType |
| 10 | [incentive-benefits.md](./10-incentive-benefits.md) | 激励权益体系 | BenefitItem tier/category，RewardStrategy 结构 |

### 长护险规则

| # | 文件 | 系统名称 | 关键约束 |
|---|---|---|---|
| 11 | [ltc-risk-plan.md](./11-ltc-risk-plan.md) | 长护险风险评估 + 照护方案 | 5 条硬触发，6 维积分，RED≥12/YELLOW 6-11/BLUE 0-5 |
| 12 | [ltc-kpi-rules.md](./12-ltc-kpi-rules.md) | 长护照护师 KPI 计分规则 | b1:60/b2:20/b3:10/b4:10 四维（签收/证据/准时/好评）+ 扣分 + 抽检率 |
| 13 | [ltc-sop-templates.md](./13-ltc-sop-templates.md) | 长护 SOP 模板库 | 10 个模板，role/evidenceType 枚举 |
| 14 | [ltc-service-items.md](./14-ltc-service-items.md) | 长护服务项目库（S001–S036） | category/role/payer 枚举，needOrder/needConsent |

### 触达与基础配置

| # | 文件 | 系统名称 | 关键约束 |
|---|---|---|---|
| 15 | [service-recommendation.md](./15-service-recommendation.md) | 服务推荐触达规则 | 7 个 triggerScenario，4 个 serviceType（固定枚举） |
| 16 | [city-config.md](./16-city-config.md) | 多城市参数配置 | 3 城市（SH/BJ/YY），医保参数，长护险参数 |
| 17 | [message-push.md](./17-message-push.md) | 消息推送 / 短信模板 | 8 个 TriggerEvent，模板变量 `${var}` 格式 |

### 医疗 KPI 规则

| # | 文件 | 系统名称 | 关键约束 |
|---|---|---|---|
| 18 | [doctor-kpi-rules.md](./18-doctor-kpi-rules.md) | 家医 KPI 计分规则（医疗）| A:30/B:25/C:20/D:15/E:10 五维（结果检查/CareGap/时效/随访/满意度）+ 扣分（一级 -2~-5 / 二级 -5~-10 / 否决项）+ 加分 ≤5 |

---

## 禁止行为速查

| 禁止 | 原因 |
|---|---|
| ❌ H 分自造维度名称 | H 分只有 M1/M2/M3/M4 四个模块 |
| ❌ 不读文档写 mock 数据 | 导致 P 分公式/R 分系数错误 |
| ❌ 自增 DiseaseCode 枚举 | 必须与后端 V26 migration 对齐 |
| ❌ 改长护险 5 条硬触发 | 临床定义，非产品决策 |
| ❌ 改人群层级 L0–L5 命名 | 下游服务规则依赖这些 key |
| ❌ 改 serviceType/triggerScenario 枚举 | 全平台硬绑定 |

---

## 文档维护规范

- 修改任何规则后，同步更新本文件夹中对应的 `.md` 文件
- 新增枚举值时，先在文档中定义，再在代码中实现
- CLAUDE.md 中的 "必读文档" 表已自动引用本文件夹
