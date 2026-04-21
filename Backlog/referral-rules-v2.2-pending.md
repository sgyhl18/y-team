# 转诊中心规则 V2.2 — 测试反馈引出的边界规则

> **日期**: 2026-04-15
> **决策人**: 芹芹（业务主导）
> **状态**: 🟢 **FINAL — 4 核心方向 + 11 子规则 + 5 BLOCKER 全部拍板（2026-04-15）**
> **后续动作**: 落地见 `Backlog/codex-tasks/s52-referral-rules-v22.md`
> **来源**: 测试同事 4 个反馈 → Claude 对照 V2/V2.1 的落点收口 → 芹芹 2026-04-15 拍板
> **前置文档**:
> - `memory/project_referral-center-design.md`（V2 七必改 + 两条红线）
> - `memory/feedback_referral-center-review.md`（V2.1 六缺口）
> - `memory/project_system-base-principles.md`（系统底座 6 原则）
> **使用方式**: 芹芹逐条勾选/修改后，转为 V2.2 正式规则；落地代码前必须 ✅

---

## 背景

V2 + V2.1 已经把方向钉死（服务优先 / 三车道 / A&G 不做硬门槛 / service_directory 可运营 / 闭环证据链 / 反操纵 KPI），但有 4 个**边界条件**没明写。S51 转诊 bug 修复批次（commit `b4190298`）落地后，测试同事对照实际行为提出 4 个问题，**全部命中规则未钉死的盲区**。这 4 条不是 bug，是规则缺失。

按系统底座 P3「高风险人工确认」+ feedback #25「业务规则必须芹芹确认」，**4 条全部不可由开发自决**。

---

## 决策 1：紧急程度 vs 红旗标记 → 红色车道映射规则

### 测试反馈
当前 `CrossEndService.createReferral()` 只用 `isRedFlag` 判定红通；但设计文档里写"红色车道由紧急度/红旗/路径复杂度综合决定"。两者口径不一致。

### 与 V2/V2.1 的关系
- V2 第 2 条只写"急危重/红旗病例 → 红色车道"
- **未钉死**：仅"紧急但无红旗"、仅"红旗但未勾紧急"分别走哪条车道
- 这是 V2 的落点细化，不是新方向

### 芹芹决定（2026-04-15 ✅ FINAL）
> **原话**：紧急表示时间优先级，红旗表示临床高风险，两者独立。红旗（无论是否勾选紧急）均进入红色通道；仅紧急但无红旗进入优先分流，不进入红通。

**核心原则**：紧急度（时间 SLA）和红旗（临床危险信号）是两个独立维度，不合成一个字段。

| 紧急度 | 红旗 | 车道 | 备注 |
|---|---|---|---|
| 任意 | ✅ 有 | 🔴 红色快速通道 | 红旗优先级最高 |
| 紧急 / urgent | ❌ 无 | 🟡 黄色优先分流 | SLA 比绿色短，不进红通 |
| 常规 / routine | ❌ 无 | 🟢 绿色直约 / 🟡 黄色常规 | 默认分流 |

**禁止规则**：
- ❌ "只要选紧急就一律进红通"（会把红通队列冲爆）
- ❌ "仅紧急（无红旗）落回普通 routine 队列"（违反临床时效）

### 国际经验依据
NHS elective care 改革：clinical triage = 优先处理最紧急患者 + 把转诊导向更合适服务。NHS 癌症监测规则：A&G **不能替代** Urgent Suspected Cancer referral，满足高危/高紧急时直接转诊。Two Week Wait 高紧急度由门诊当场预约更安全。结论：**时间紧迫性和临床危险信号要分开管理**，不是合成一个 urgent 字段。

### 子规则二轮 PENDING
- [x] 核心映射规则 ✅（芹芹 2026-04-15）
- [ ] 是否需要在 UI 上把"紧急度"和"红旗"做成两个独立输入？（建议：是）
- [ ] 紧急度字段保留几档？（建议：urgent / normal / routine 三档）

### 落地影响
- 后端 `CrossEndService.createReferral()` line 213-216 需要按四象限重写
- `Referral` 实体可能需要把 `urgency` 和 `isRedFlag` 完全解耦
- 前端家医端发起转诊 UI 需要拆字段

---

## 决策 2：红色通道默认医院 / 服务线匹配规则

### 测试反馈
"红通跳过普通分流"语义可解释，但**默认去哪家医院、哪条服务线、由谁决定**当前完全没写。

### 与 V2/V2.1 的关系
- V2.1 缺口 4 已经定了 `slot_release_rule` / `capacity_breach_policy` / `return_to_primary_required` / `acceptance_rules_version` 4 个 service_directory 字段
- **未钉死**：红通的服务线选取**优先级算法**

### 芹芹决定（2026-04-15 ✅ FINAL）
> **原话**：红通跳过常规审核，但不跳过服务匹配。默认按预配置的快速服务目录匹配最合适服务线，而非固定某家医院。

**核心原则**：红色通道跳过的是**常规临床审核**，不是**服务匹配本身**。

**红通匹配算法（落地建议，子规则待二轮）**：
1. 按 `target_department` + 红旗类型 → 在 `service_directory` 中筛 `is_fast_track = true` 的服务线
2. 按区域覆盖 + 服务能力 + 当前可约性排序，取首选
3. 若首选 `capacity_breach_policy` 触发 → 自动转入备选 fast-track service
4. 若错送到不合适机构 → 转诊中心可**直接转发**到正确服务线，**不退回让家医重新发起**
5. 全部失败 → 协调员人工兜底（仍走红通时效 SLA）

**禁止规则**：
- ❌ 写死某家医院（违反"管理服务不管理医生"原则）
- ❌ 依赖协调员个人经验（违反 V2.1 缺口 1 服务优先硬规则）

### 国际经验依据
NHS e-RS Directory of Services：服务按 specialty/clinic type/priority/availability 维度组织，**匹配的是服务不是医院**。NHS 癌症规则：错送 referral 时若转发到正确 provider 更快更符合患者利益，可由错误接收方**直接 forward**，不必机械退回重开。VA care coordination：即便快速通道也需要 individualized care coordination plan，包含 scheduling/navigation。

### 子规则二轮 PENDING
- [x] 核心方向：跳审核不跳匹配，按 fast-track 目录匹配 ✅（芹芹 2026-04-15）
- [ ] `service_directory` 是否新增 `is_fast_track` 布尔字段？（建议：是）
- [ ] 红通错送是否允许"接收方直接转发"还是"必须退回重发"？（建议：允许 forward）
- [ ] 全部 fast-track 失败时，协调员兜底是否仍按红通 SLA 计时？（建议：是）

### 落地影响
- `service_directory` 表新增 `is_fast_track`、`fast_track_priority` 字段
- 后端新增 `RedLaneRoutingService` 或并入 `ReferralCenterService.routeReferral()` 红通分支
- 转诊中心工作台需要红通容量监控视图

---

## 决策 3：患者确认是否成为预约前置条件

### 测试反馈
按当前一期不是前置条件；从真实运营看，测试同事提得有道理：协调员工作量、预约资源占用、未到诊率治理都是真实问题。

### 与 V2/V2.1 的关系
- V2.1 缺口 5 定义了 `patient_notified` / `next_step_acknowledged` 两个字段
- **只用在闭环条件**，**未规定预约前置语义**
- 这是**全新约束**，不是落点细化

### 芹芹决定（2026-04-15 ✅ FINAL）
> **原话**：不作为统一预约前置条件。红通优先保障时效先预约；普通转诊可在预约后提供确认/改期机制。

**核心原则**：患者确认**不是**所有预约的统一前置条件，按车道分层。

| 车道 | 预约策略 | 患者确认时机 |
|---|---|---|
| 🔴 红色 | 先锁定/代约资源，**再**通知患者 | 不前置；患者可后续改期，不能因未确认延误就诊 |
| 🟡 黄色 | 先预约，**给确认/改期窗口** | 后置；超时未确认 → 协调员追呼 |
| 🟢 绿色 | 协调员先约 + 居民端可改期/取消，或 patient-to-book | 后置或即时 |

**禁止规则**：
- ❌ 红通因"等患者确认"延误就诊
- ❌ 黄绿通道完全跳过患者确认（仍要给改期窗口）

### 国际经验依据
NHS e-RS 三种机制：directly bookable / RAS triage / indirect booking (patient to book)。患者通过 NHS App 查看/改/取消预约。Two Week Wait 高紧急度由门诊当场预约更安全。癌症规则：因安全需要时 provider 应主动联系患者安排 appointment。结论：**高紧急度先保医疗时效，常规路径再给患者调整空间**。

### 子规则二轮 PENDING
- [x] 核心方向：不前置；红通先约；普通后置确认 ✅（芹芹 2026-04-15）
- [ ] 黄色车道"超时未确认"的超时时长是多少？（建议 24h 或 48h）
- [ ] 绿色车道是否开放 patient-to-book？还是仍由协调员代约？（建议：一期仅协调员代约）
- [ ] `next_step_acknowledged` 字段是否需要拆成"预约确认"和"闭环确认"两个？（建议：是，新增 `appointment_acknowledged_at`）

### 落地影响
- `Referral` 实体可能需要新增 `appointment_acknowledged_at` 字段（与 `next_step_acknowledged` 区分）
- `ReferralCenterService.scheduleReferral()` 不再需要"患者已确认"前置校验
- 协调员工作台需要"未确认追呼"队列视图
- 居民端需要"待确认预约"提醒卡片 + 确认/改期按钮

---

## 决策 4：专科完成后是否自动派家医随访任务

### 测试反馈
当前文档能确认"专科完成后通知家医接续 + 闭环需基层接续/下转完成"，但**是否自动派单、是否生成家医任务工单**没写硬规则。

### 与 V2/V2.1 的关系
- V2 第 5 条：CLOSED = `specialist_report_received AND (gp_followup_scheduled OR referral_back_completed) AND patient_notified`
- V2.1 缺口 4 已经有 `return_to_primary_required` 字段
- **未钉死**：自动派单的**触发条件清单**

### 芹芹决定（2026-04-15 ✅ FINAL）
> **原话**：仅对需要基层接续管理的病例自动派家医任务；对仍由专科持续管理的路径，仅做信息回传和通知。

**核心原则**：**有条件自动派单**，不是无差别派单。

**自动派单触发条件（任一满足即派，落地建议，子规则待二轮）**：
1. service_directory 配置了 `return_to_primary_required = true`
2. 专科摘要明确要求基层继续管理（结构化字段或 NLP 提取标记）
3. 存在以下后续动作之一：
   - 慢病用药调整
   - 康复训练安排
   - 检查复核
   - CareGap 缺口关闭

**不自动派单的场景**：
- 专科决定继续由专科持续跟踪
- 进入 PIFU（patient-initiated follow-up）路径
- 进入专科复诊路径

**闭环条件保持 V2 第 5 条不变**，但增加：基层接续路径下，CLOSED 至少要求"家医任务已创建/已接单/已预约"或"专科持续管理责任已明确记录"二者之一。

**禁止规则**：
- ❌ 一刀切派单（家医任务泛滥）
- ❌ 不派单也不记录责任归属（出现接续真空）

### 国际经验依据
VA individualized care coordination plan 包含 scheduling/navigation/follow-up/transition back，**接续动作要制度化**。AHRQ closed-loop referral：原始 referring provider 必须拿到 specialist 信息；不能"发出去就默认 transition 成功"，要建立 systematic policies/processes/protocols 规定 referral 后的 provider follow-up；要反复确认患者理解下一步。结论：**对需要回基层的路径自动派单，对无需回基层的路径做信息闭环**。

### 子规则二轮 PENDING
- [x] 核心方向：需基层接续 → 自动派单；专科持续管理 → 仅信息回传 ✅（芹芹 2026-04-15）
- [ ] 上述 4 个触发条件是否完整？是否需要补充？
- [ ] "专科持续管理责任已明确记录"是哪个表的哪个字段？（建议：referral 表新增 `specialist_continuing_care` 布尔字段）
- [ ] PIFU / 专科复诊路径是否一期就支持？（建议：一期不做，仅记录"专科持续管理"标记）
- [ ] 自动派单后，家医是否有"拒绝接单"权？拒绝后流向？（建议：可拒绝 + 回流转诊中心人工分配）

### 落地影响
- `service_directory` 已有 `return_to_primary_required` 字段（V2.1 缺口 4 落地后）
- 专科摘要结构化字段需要扩展（增加 `follow_up_actions` 列表）
- 后端新增 `FollowupTaskAutoCreateService` 或并入 `ReferralCenterService.markSpecialistDone()`
- `markSpecialistDone()` 内部要触发"判断是否派单 → 创建家医任务 → 通知家医端"三步

---

## 与系统底座 6 原则的对齐

| 原则 | 4 条决策的对应 |
|---|---|
| **P1 唯一真相** | 决策 2/4 的 service_directory 字段是唯一路由依据，禁止协调员个人记忆 |
| **P2 只增审计** | 4 条决策的状态变更都要写 event_log（车道升级 / 错送转发 / 自动派单触发） |
| **P3 高风险人工确认** | 决策 1 的"自动升级紧急"+ 决策 2 的"错送转发"建议保留协调员复核钩子 |
| **P4 守势文案** | 决策 3 的居民端待确认卡片用守势文案，避免"已为您锁定"的过度承诺 |
| **P5 安全优先** | 决策 1 的"仅红旗自动升级"+ 决策 3 的"红通不前置确认"都是安全优先选择 |
| **P6 双轨计算** | 决策 1 的车道映射规则改动后，建议影子运行 1-2 周对比新旧分流结果 |

---

## 红线（绝对禁止 — 沿用 V2 两条红线 + 本次新增 1 条）

1. **禁止把协调员做成审批员/拦截员**（V2 红线，沿用）
2. **禁止把成功定义成"转诊量下降"**（V2 红线，沿用）
3. **🆕 禁止任何边界规则在芹芹拍板前进代码**（本次新增）—— 决策 1/2/3/4 在 ✅ 之前，`CrossEndService.createReferral()` 和 `ReferralCenterService.*` 的当前实现保持不变；测试同事的 4 个反馈作为"已知规则缺口"留底，不追改

---

## 落地计划

1. ~~芹芹逐条 ✅ / 修改 / ❌~~ ✅ 已完成（2026-04-15）
2. 🟡 子规则二轮拍板（4 条决策共 11 个子规则待二轮确认）
3. 子规则确认后转 V2.2 FINAL，并入 `project_referral-center-design.md` 或新建 V2.2 项目记忆
4. 起一个 codex-task：`s52-referral-rules-v22.md`，按 4 条决策落地代码 + migration
5. 落地完成后影子运行 1-2 周（P6 双轨），对比新旧分流分布
6. 同步更新 `frontend/rules/` 规则库（如需）
7. 通知测试同事 4 个反馈的处置结果

---

## 变更日志

| 日期 | 版本 | 变更 | 决策人 |
|---|---|---|---|
| 2026-04-15 | v0.1 | 初稿 — 待芹芹拍板 | Claude |
| 2026-04-15 | v0.2 | 4 条核心方向 ✅ FINAL；11 个子规则进入二轮 PENDING | 芹芹 |
| 2026-04-15 | v1.0 | 11 子规则 + 5 BLOCKER（B1-B5）全部 ✅ FINAL；落地转 s52-referral-rules-v22.md | 芹芹 |
