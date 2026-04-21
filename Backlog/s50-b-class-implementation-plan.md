# S50 — B 类 49 项实施方案设计

> **日期**: 2026-04-14
> **基于**: `brainstorm-decisions.md`(🔒 FINAL 决策文档)
> **目标**: 让"已分类等决策"从 46% 降低到 ~25%,"代码已修"从 21% 提升到 ~40%
> **状态**: 🟡 **待芹芹拍板** — 拍板后按分层执行

---

## 一、总体策略

把 49 项 B 类按"谁做 + 多快能做" 分 4 层:

| 层 | 定义 | 执行人 | 本轮处理 |
|---|---|---|---|
| **L1 立即可做(前端独立)** | Claude 前端 1 小时内独立完成,无后端依赖 | Claude | ✅ 本轮直接执行 |
| **L2 Claude 前端 + Mock 预埋** | 前端做 UI 和 mock fallback,接口结构定下来等后端接 | Claude | ✅ 本轮可做 |
| **L3 Codex 后端(Claude 设计方案)** | 需要数据库 migration + Java 服务,Claude 出设计文档,Codex 执行 | Codex | ✅ Claude 出方案,芹芹确认后交接 |
| **L4 外部依赖 / 临床 / 业务决策** | 需要外部服务商、临床团队、或芹芹会议决策,不能 code | — | ⏸️ 登记在案,不本轮处理 |

---

## 二、分层清单

### 🟢 L1 立即可做(Claude 前端独立,7 项)

| # | ID | 方案 | 文件 | 预估 | 风险 | 依赖 |
|---|---|---|---|---|---|---|
| L1-1 | **P-06/P-10** | ✅ 已完成 | `api.ts:1265` | — | — | 无 |
| L1-2 | **P-08** | ✅ 已完成 4×3 矩阵 + R3 override | `OverviewTabV2.tsx` | — | — | 无 |
| L1-3 | **D-17 接入消费** | HealthTab/ResidentProfile 读 `disease-metric-matrix.json`,按居民 diseaseCode 筛选展示指标集 | `components/HealthTab.tsx` + `doctor/pages/P6_ResidentProfile.tsx` | 2h | 中(改布局) | 已有 config 文件 |
| L1-4 | **P-05 前端 fallback** | api.ts 新增 `getPeerRank(userId, gender, ageGroup)` 函数,mock 返回 `{bucketCode, percentile, sampleSize, updatedAt}`,OverviewTabV2 消费并支持"样本不足"标注 | `api.ts` + `components/OverviewTabV2.tsx` | 1h | 低 | 无 |
| L1-5 | **D-06 红色/硬触发 UI 区分** | ResidentInfoBar + P5_ResidentList 的红色徽章拆分为 🔴(CARE GAP) + ⚠️(LTC 硬触发) 两种图标 | `doctor/components/ResidentInfoBar.tsx` + `doctor/pages/P5_ResidentList.tsx` | 1h | 低 | mock 字段 `hardTriggerCount` |
| L1-6 | **C-05 紧急联系人 UI 骨架** | `health_profiles.emergency_contacts` mock 数据 + 参保人个人资料页新增卡片(展示 1-3 个联系人 + priority 徽章) | `components/ProfilePage.tsx`(若存在)+ mock | 2h | 中 | 无 |
| L1-7 | **C-09 计时分层展示** | P06_ServiceControl 默认只展示"总体计时",分项计时藏在"下钻详情"按钮后 | `caregiver/pages/P06_ServiceControl.tsx` | 1h | 低 | 无 |

**L1 小计**: 7 项,已完成 2 项,本轮新做 5 项,预估 **~7 小时**

---

### 🟡 L2 Claude 前端 + Mock 预埋(8 项)

这批是"前端结构可以定,接口 mock 先走,等后端实现后切真实"。Claude 可以把前端 UI 和 mock 数据写好,让芹芹先看到效果,后端 Codex 按 mock 接口做真实实现。

| # | ID | 方案 | 文件 | 预估 | 依赖后端(Codex) |
|---|---|---|---|---|---|
| L2-1 | **D-01 转派 UI + mock** | createReferral() 成功后前端模拟刷新 + 显示转派链路(最多 3 跳);mock delegation_log 数据 | `doctor/api.ts` + `P20_ReferralCreate.tsx` | 2h | Codex 做 L3-1 后端 |
| L2-2 | **D-22 代录 + 更正 UI** | 家医端代录页新增"更正历史"Tab(展示 vital_correction_log mock 数据) | `doctor/pages/P11_IndicatorTrends.tsx` | 2h | Codex 做 L3-2 |
| L2-3 | **D-11 任务协作评论区** | 任务详情页新增 TaskActivity 组件,支持评论+@提及+附件列表(mock);append-only 日志从 mock 读取 | `doctor/pages/P3_TaskDetail.tsx` + 新增 `TaskActivity.tsx` | 3h | Codex 做 L3-3 |
| L2-4 | **D-21 居民端自然语言解释层** | BloodPressurePage / BloodGlucosePage 在原始值旁边加"解释卡"(mock 文案库),家医端保持原始值不动 | `components/subpages/BloodPressurePage.tsx / BloodGlucosePage.tsx` | 3h | 解释文案库(临床) |
| L2-5 | **P-31 长护评估只读面板** | admin 端增加评估面板:6 维度条形图 + 硬触发高亮(mock) | `admin/pages/LtcPlanTemplatesPage.tsx` | 3h | Codex 做 L3-4 |
| L2-6 | **M-25 CareGap 看板三维聚合** | admin 端看板 UI:按 (diseaseCategory, gapType, colorStatus) 聚合(mock 先) | `admin/pages/CareGapDashboardPage.tsx`(若存在) | 3h | Codex 做 L3-5 |
| L2-7 | **C-08 计时事件日志 UI** | 照护师端服务控制台增加"计时事件日志"展开项,按事件类型展示(mock) | `caregiver/pages/P06_ServiceControl.tsx` | 2h | Codex 做 L3-6 |
| L2-8 | **D-29/D-30 任务个性化字段** | 任务详情页按 mock 的 `displayFieldsJson` 渲染字段(3 种 taskType 各一个样例) | `doctor/pages/P3_TaskDetail.tsx` | 2h | Codex 做 L3-7 |

**L2 小计**: 8 项,预估 **~20 小时**,与 L3 成对完成

---

### 🔵 L3 Codex 后端(Claude 设计方案,Codex 执行,10 项)

这批是需要数据库 migration + Java entity + service + controller 的后端工作。Claude 出详细设计文档(`Backlog/codex-tasks/s50-*.md`),Codex 按文档执行。

| # | ID | 数据表 / 接口 | 设计文档(Claude 产出) | 依赖 Codex 工作量估 |
|---|---|---|---|---|
| L3-1 | **D-01** | `V99__workorder_delegation_log.sql` + `WorkorderDelegationLog` entity + append-only repository + 3 跳校验 service | `s50-d01-delegation-log.md` | 4h Codex |
| L3-2 | **D-22 / D-23** | `V100__vital_correction_log.sql` + `VitalCorrectionLog` entity + `PUT /doctor/vitals/{id}` + 异步触发 Care Gap 重算 | `s50-d22-d23-vital-correction.md` | 5h Codex |
| L3-3 | **D-11** | `V101__task_activity_log.sql` + `TaskActivityLog` entity + `POST /tasks/{id}/activities`(支持 comment/mention/attachment) | `s50-d11-task-activity-log.md` | 4h Codex |
| L3-4 | **P-31** | `V102__ltc_risk_assessments.sql` + entity(6 维度评分 + ht1-ht5 + version) + `LtcRiskCalculator` service + `GET /admin/ltc/risk-assessment/{personaKey}` + 模板选择引擎 | `s50-p31-ltc-risk-assessment.md` | 8h Codex |
| L3-5 | **D-16 / P-07 / P-22** | 标签引擎 service + Spring Event listener(健康+保障+照护三类事件)+ `V103__user_tag_change_log.sql` + 夜间 scheduler | `s50-d16-tag-engine-dual-track.md` | 8h Codex |
| L3-6 | **C-08** | `V104__service_timer_events.sql` + `ServiceTimerEvent` entity + 快照+事件双存 service + 3 年保留策略 | `s50-c08-service-timer-events.md` | 5h Codex |
| L3-7 | **D-29 / D-30** | `pathway_tasks` 表新增 `display_fields_json` 列 + `TaskType → FormSchema` 映射枚举 | `s50-d29-d30-display-fields.md` | 3h Codex |
| L3-8 | **P-05** | `PeerRankService` + `GET /api/v1/health/{userId}/peer-rank` + (gender, age_group) 聚合缓存 | `s50-p05-peer-rank-service.md` | 5h Codex |
| L3-9 | **M-25** | CareGap 看板聚合物化视图 or Redis hash + `/admin/care-gap/dashboard` 接口 + 15 分钟缓存 | `s50-m25-caregap-dashboard.md` | 4h Codex |
| L3-10 | **P-09** | `V105__unlocked_benefits.sql`(历史表)+ `UnlockedBenefit` entity + FK 到 benefit_items + 权益生命周期追溯接口 | `s50-p09-unlocked-benefits.md` | 4h Codex |

**L3 小计**: 10 项,Claude 设计文档产出 **~3 小时**,Codex 执行总工作量 **~50 小时**(约 1-2 个 Sprint)

---

### ⚪ L4 外部依赖 / 等待业务决策(24 项,本轮不 code)

| 类别 | 项 | 等什么 |
|---|---|---|
| **外部服务商依赖** | D-10 分级告警通道 | 需要 SMS 运营商、电话呼转服务商合同;AlertDispatcher 服务 |
| **临床团队主导** | D-21 自然语言解释文案库 | 临床团队编写+审核文案,不是代码工作 |
| **延期项(已决策)** | P-27 健康自测问卷 | 迁出,本期不做 |
| **延期项(已决策)** | C-10 自费加单 | 迁出 `external-integrations/08-payment-gateway.md` |
| **可独立做但非核心** | C-01/C-03/C-04/C-07 照护师工作流 | 这 4 项其实可以前端做,但影响照护师端 KPI 机制,需要和现有 S46 的照护师真实化对齐,建议 S51 单独一个 Sprint |
| **管理端业务规则(13 项)** | M-02 / M-03 / M-04 / M-06 / M-15 / M-18 / M-22 / M-23 / M-26 / M-28 / M-29 / M-35 / M-37 / M-38 / M-41 / M-42 / M-44 / M-45 / M-46 | 已决策但留给 Step 5(三端稳定后) |
| **HGI 算分细节** | P-08 `recentIncidents[]` 字段接入 | 等 L3-5 事件 bus 完成后一并做 |

**L4 小计**: 24 项,本轮不 code,按决策文档登记

---

## 三、数字对比(预期效果)

### 当前状态(执行前)

| 状态 | 数量 | 占比 |
|---|---|---|
| 🟢 代码已修 | 24 | 21% |
| 📦 已迁出 | 18 | 16% |
| 🧠 已分类等决策 | 53 | 46% |
| ⏸️ 按阶段延后 | 19 | 17% |
| **总计** | 114 | 100% |

### S50 执行后(L1 + L2 全部完成)

| 状态 | 数量 | 占比 | 变化 |
|---|---|---|---|
| 🟢 代码已修 | **37** | **32%** | +13(L1 新做 5 + L2 完成 8) |
| 📦 已迁出 | 18 | 16% | — |
| 🧠 已分类等决策 | **40** | **35%** | -13 |
| ⏸️ 按阶段延后 | 19 | 17% | — |
| **总计** | 114 | 100% | |

### S50 + S51 完成(加上 L3 Codex 全部落地 + L4 照护师 4 项)

| 状态 | 数量 | 占比 | 变化 |
|---|---|---|---|
| 🟢 代码已修 | **51** | **45%** | +14(L3 10 项 + 照护师 4 项) |
| 📦 已迁出 | 18 | 16% | — |
| 🧠 已分类等决策 | **26** | **23%** | -14 |
| ⏸️ 按阶段延后 | 19 | 17% | — |
| **总计** | 114 | 100% | |

**符合你的目标**:
- 代码已修 21% → 32%(S50)→ 45%(S50+S51)
- 已分类等决策 46% → 35%(S50)→ 23%(S50+S51)

---

## 四、交付物清单

### S50 阶段(本轮 + Codex 并行)

**Claude 立即交付(前端)**
1. L1-3 ~ L1-7 共 5 项代码修改(本对话直接执行)
2. L2-1 ~ L2-8 共 8 项前端 UI + mock 数据(本对话或下一对话执行)
3. L3 的 10 份 Codex 设计文档(`Backlog/codex-tasks/s50-*.md`)
4. 更新 `question-list-v2.md` 顶部进度统计

**Codex 交付(后端)**
5. L3-1 ~ L3-10 共 10 项后端实现(数据库 migration + Java 代码)

**共同验收**
6. 前后端联调,真实接口替换 mock
7. 更新 `validation-checklist.md` 增加新的验证项

### S51 阶段(Codex 主导 + Claude 前端对接)

1. 照护师端 C-01/C-03/C-04/C-07 四项(需要 KPI 机制对齐)
2. L3 全部后端项目联调
3. validation-checklist 全量回归

---

## 五、风险提示

### 高风险
1. **D-21 自然语言解释文案库**:如果临床团队不及时产出文案,L2-4 做完只是 mock 展示,实际效果会被质疑
2. **L3-5 标签引擎双轨制**:事件+定时两条路径的对账很容易出 bug,需要预留 1-2 天调试时间
3. **L3-4 长护评估**:6 维度积分算法是临床核心,如果决策中"规则引擎唯一真相"(P1)执行不严格会被绕过

### 中风险
1. **L1-6 C-05 紧急联系人 UI**:要和参保人端个人资料页已有结构对齐,如果已有结构不兼容会造成重构
2. **L2-2 D-22 代录更正 UI**:HIPAA §164.526 Right to Amend 对"更正"的语义有严格定义,UI 必须区分"修改"和"新增",不能混淆
3. **L3-9 M-25 看板聚合**:物化视图方案如果数据量增长快会失效,需要预留降级方案(动态 query + Redis 缓存)

### 低风险
其余项目实施路径清晰,风险可控。

---

## 六、需要芹芹拍板的 5 个决策点

在执行之前,需要你确认:

1. **L1 立即执行 OK 吗?** (7 项,5 项新做,~7 小时) — 我建议直接做
2. **L2 要不要做 mock 预埋?** 还是等 L3 后端先行? — 我建议 mock 预埋,让你先看到效果
3. **L3 设计文档交付后,谁开 Codex?** 芹芹自己跑,还是我 spawn Codex agent? — 建议你自己跑,可控
4. **L4 照护师 4 项(C-01/C-03/C-04/C-07)放 S50 还是 S51?** — 建议 S51,和现有照护师端对齐
5. **是否先过验证清单 22 项 C 修?** — 强烈建议先验证再做 S50,避免新改动掩盖 C 类 bug

---

## 七、建议执行顺序(拍板后)

### Day 1 (~4h)
- [x] S50 方案文档(本文)
- [ ] L1-3 D-17 接入 HealthTab
- [ ] L1-4 P-05 前端 fallback
- [ ] L1-5 D-06 红色/硬触发 UI 区分
- [ ] 出 L3-1 / L3-2 设计文档交给 Codex

### Day 2 (~4h)
- [ ] L1-6 C-05 紧急联系人 UI
- [ ] L1-7 C-09 计时分层展示
- [ ] 出 L3-3 / L3-4 / L3-5 设计文档
- [ ] 验证 22 项 C 修(你的部分)

### Day 3-5 (Codex 执行 + Claude 前端联调)
- [ ] Codex 执行 L3-1 ~ L3-5(~25h)
- [ ] Claude 执行 L2-1 ~ L2-4 mock 预埋(~10h)
- [ ] 前后端联调替换 mock

### Day 6-10 (S51)
- [ ] Codex 执行 L3-6 ~ L3-10
- [ ] Claude 执行 L2-5 ~ L2-8
- [ ] 照护师 4 项(C-01/C-03/C-04/C-07)

---

## 八、一句话

**如果你同意上面的分层,我现在就从 L1-3 开始干,每完成一项更新这份文档的进度。L3 的设计文档会作为 Codex 任务一批交付给你。**

你只需要回答:
- **"同意,按此执行"** → 我直接开始 L1-3
- **"先验证 C 修"** → 我等你验证完再开始
- **"L2/L3 的某项我想调整"** → 告诉我哪项,一起改方案
