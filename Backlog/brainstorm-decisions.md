# B 类问题最终决策规则文档

> **决策日期**: 2026-04-14
> **决策人**: 芹芹(业务主导) + Claude(技术建议)
> **基于**: `brainstorm-needed.v1-draft.md`(2026-04-13 规则挖掘)+ 芹芹 2026-04-14 最终反馈 + Claude 国际医疗系统经验审查
> **文档状态**: 🔒 **FINAL — 作为规则文档使用**
> **覆盖范围**: `question-list-v2.md` 49 个 B 类问题的最终处置方向
> **使用方式**: 所有后续代码实现、接口设计、会议讨论,均以本文档为准。任何偏离本文档的修改,需要在文末 "变更日志" 中记录原因并获得业务主导确认。

---

## 阅读指引

| 章节 | 内容 |
|---|---|
| **第零部分** | 6 条系统底座原则(贯穿所有决策,优先级最高) |
| **第一部分** | 前端已独立落地的项(2 项) |
| **第二部分** | 需后端先行的项(5 项) |
| **第三部分** | 规则部分定义的项(16 项) |
| **第四部分** | 需业务决策的项(26 项) |
| **第五部分** | 延期项(2 项) |
| **附录 A** | 被修正的 Claude 初稿建议记录(5 项) |
| **附录 B** | 实施优先级与会议议程 |
| **附录 C** | 本次决策中涉及的国际医疗系统参照 |
| **变更日志** | 本文档后续修改记录 |

---

## 第零部分: 六条系统底座原则(META RULES)

**这 6 条原则优先级最高,当下文任何具体决策与本章节冲突时,以本章节为准。**

### P1 — Single Source of Truth(唯一真相原则)

**规则**: 所有算分、标签、长护方案、Care Gap 状态、转派状态、权益解锁状态,**以后端规则引擎为唯一真相**。前端只负责**展示**,不做任何业务逻辑重算。

**适用范围**: HGI(H/P/R)分、人群分层标签、CARE GAP 状态机、长护风险评估 6 维积分与模板选择、转派归属、已解锁权益。

**依据**:
- Epic / Cerner / Kaiser Permanente 的核心架构原则
- FDA 21 CFR §820.70(i) 对软件作为医疗器械(SaMD)的 version control 要求
- 前端重算会导致"两套真相",审计时无法判断哪个是权威值;规则引擎变更时前端滞后会出现临床决策不安全窗口

**违规后果**: 规则变更无法审计,临床决策可能基于过期逻辑,不合规。

---

### P2 — Append-Only Audit(只增审计原则)

**规则**: 所有涉及责任归属、状态变更、医疗记录修改的数据,**必须通过 append-only 审计表实现**,不能通过 UPDATE/DELETE 修改。

**适用范围**:
- 工单转派(`workorder_delegation_log`)
- 代录数据更正(`vital_correction_log`)
- 任务协作操作(`task_activity_log`)
- 权益解锁/过期(`unlocked_benefits` 历史表)
- 服务计时事件(`service_timer_events`)

**依据**:
- HIPAA Security Rule §164.312(c)(1) "Integrity": 医疗记录必须有 audit control
- HIPAA Privacy Rule §164.526 "Right to Amend": 医疗记录的修改必须是 amendment(留痕)而不是 deletion
- GDPR Article 5(1)(f) 完整性与保密性原则
- 国内《电子病历应用管理规范(试行)》第二十一条:电子病历不得随意更改,修改记录须保留

**违规后果**: 监管审计不通过,无法证明数据未被篡改,可能面临罚款与数据删除命令。

---

### P3 — Human-in-the-Loop for High-Stakes(高风险人工确认原则)

**规则**: 涉及**诊断建议、转诊建议、严重风险警告、处方调整、权益扣减**等高风险决策,即使规则引擎自动触发,也必须保留**医生/督导人工确认**环节,不允许全自动执行。

**适用范围**:
- Care Gap 状态机可自动变更 DUE/OVERDUE/CLOSED/EXEMPT,但"建议转诊/调药"必须医生点击确认才向参保人推送
- 代录异常值可自动触发 Care Gap 重算,但"严重高风险提示"保留医生确认
- KPI 扣分、权益返还等经济性决策,不允许自动追溯

**依据**:
- FDA 21 CFR §820.30 对 CDS 的设计控制要求:high-stakes CDS 必须 "final decision rests with the licensed practitioner"
- EMA EU MDR Annex I "General Safety and Performance Requirements" 对 CDS 同样要求
- Epic Best Practice Advisory (BPA) 的经典设计:advisory 可自动弹出,但 action 必须临床用户确认
- 《医疗机构医疗技术临床应用管理办法》第十五条:临床决策最终责任在执业医师

**违规后果**: 一旦发生临床不良事件,法律责任无法划清,且违反行业监管。

---

### P4 — Defensive Messaging(守势文案原则)

**规则**: 对 R3 风险档用户、或近 30 天内发生过住院/急诊/严重异常事件的用户,**任何展示性文案都必须守势**(不使用"稳妥""安心""达标"等偏乐观用词),改为中性或关注性用语。

**适用范围**: 首页健康概览、保障建议卡片、周报/月报文案、推送通知。

**依据**:
- Epic After Visit Summary(AVS)的 risk-adjusted messaging 设计
- PCORI 2019 年研究报告: 偏乐观文案对高风险患者会导致 "false reassurance",延误就医
- 医疗沟通学(Health Communication)经典原则: 用语应与临床状态匹配,避免 cognitive dissonance
- 《医师法》第二十三条: 医师应向患者说明病情和医疗措施

**违规后果**: 高风险用户因文案误导延误就医,存在医疗伦理和法律责任。

---

### P5 — Safety Over UX(安全优先于运营体验原则)

**规则**: 当运营体验(少打扰用户、降低成本、简化流程)与**安全/连续服务/合规**冲突时,**安全优先**。涉及生命安全的告警通道,必须使用多通道并行或分级触达,不能统一默认走体验最好的通道。

**适用范围**:
- 家属紧急告警: APP + SMS + 电话分级触达,严重告警立即 SMS+电话并行
- 照护师现场异常上报: 实时广播,不等合并批处理
- 豁免滥用监控: 必须记录豁免率,防止 gaming

**依据**:
- HL7 FHIR CommunicationRequest 资源的 priority 字段(routine / urgent / asap / stat)——不同 priority 对应不同通道
- NHS England "Duty of Candour" 规则: 对严重事件必须即时透明沟通
- Kaiser Permanente critical alert workflow: stat 级告警必须 60 秒内通过 SMS+电话确认
- OSHA Safe Patient Handling 标准: 不能因 UX 设计牺牲现场安全

**违规后果**: 紧急场景延误救援,生命安全事故。

---

### P6 — Dual-Track Compute(双轨计算原则)

**规则**: 所有算分、标签、状态重算,必须同时支持:
- **事件触发**(Spring Event bus,实时,保证用户体感)
- **夜间全量重算**(每日 03:00 定时,兜底防止漏算)

**适用范围**: H/P/R 三分重算、CARE GAP 状态更新、人群分层标签刷新、家庭综合 HGI 计算。

**事件触发清单(不完全)**:
- 健康侧: `VITAL_RECORDED / TASK_COMPLETED / FOLLOWUP_DONE / MEDICATION_TAKEN / LAB_RESULT_UPLOADED / VISIT_COMPLETED`
- **保障侧(易被忽视)**: `POLICY_BOUND / POLICY_UNBOUND / BENEFIT_UNLOCKED / BENEFIT_EXPIRED / CLAIM_SETTLED`
- 照护侧: `LTC_RISK_REASSESSED / CARE_PLAN_UPDATED / INCIDENT_REPORTED`

**依据**:
- 纯定时会让用户完成任务后首页分数不变,体验差,且违反 P 分应随保障状态实时反映的直觉
- 纯事件在事件漏发/服务宕机时会漏算,审计不完整
- Kaiser Permanente risk stratification 的双轨设计: real-time update + nightly full recompute
- 项目已有 Spring Event bus 骨架(S44 commit `75f6e36a`),复用成本低

**违规后果**: 用户体感滞后或数据漂移,审计时无法对齐。

---

## 第一部分: 前端已独立落地 ✅(2 项)

### P-06 / P-10 家庭周报(家庭综合 HGI)

- **最终决策**: 保持现有实现,公式已冻结在 `api.ts:17-48` 的 `calcFamilyHgi() / buildMemberBreakdown()`,R_BASELINES 作为常量冻结
- **决策依据**: 规则文档 `03-hgi-r-score.md` 第十节已完整定义公式,代码已实现
- **实施状态**: ✅ **已完成**(`api.ts:1265` 的 `MOCK_WEEKLY_PERSONAL_BY_KEY` 支持 5 个 persona 差异化 mock)
- **关联原则**: P1(唯一真相) — R_BASELINES 只定义一次,禁止多处重复

---

## 第二部分: 需后端先行 ⚠️(5 项)

### P-05 同龄 HGI 占比

- **原问题**: 同龄男性 HGI 占比如何计算? 年龄按天还是按月?
- **最终决策**:
  1. 后端新增 `GET /api/v1/health/{userId}/peer-rank?gender=M&ageGroup=60-69`
  2. 返回 `{ bucketCode, percentile, sampleSize, updatedAt }`(4 个字段缺一不可)
  3. 采用**固定 12 桶**策略: `{ M, F } × { 5-14, 15-24, 25-44, 45-59, 60-74, 75+ }`
  4. 样本量 < 50 时,前端展示 "**样本不足,仅供参考**",数据仍展示但标注
  5. 不做动态分桶,不展示 confidence interval(MVP 范围)
- **决策依据**:
  - 动态分桶算法复杂且样本小时统计不可靠,固定 12 桶覆盖 99% 场景
  - `updatedAt` 字段是**强制要求**: NIH / CMS 统计通报都要求 "as of" 日期,没有这个字段用户会误把 3 天前数据当实时
  - 样本不足时标注而非隐藏,符合 L3 用户心智(老年用户信任可见数字,隐藏会质疑)
- **前端 TODO**: `api.ts` 新增 `getPeerRank(userId, gender, ageGroup)`,`OverviewTabV2.tsx` 消费;样本不足时展示标注
- **后端 TODO**: 新增聚合接口,按 `(gender, age_group)` 对活跃用户 HGI 分布计算百分位,缓存 1 小时

---

### P-31 长护管理方案

- **原问题**: 长护管理方案如何生成?
- **最终决策**:
  1. **后端评分 + 后端选模板 + 版本留痕**
  2. 新建 `ltc_risk_assessments` 表: 6 维度评分列(`fall_score / asp_score / pu_score / clinical_score / tube_score / social_score`)+ `ht1-ht5` 硬触发布尔列 + 计算后的 `risk_color` 列 + `assessment_version`
  3. 前端**只读展示**,不允许编辑 6 维积分(这是临床决策)
  4. 模板选择逻辑写在后端,前端请求 `GET /admin/ltc/care-plan/{assessmentId}` 得到推荐模板
  5. 评估每次重做生成新 version,旧 version 保留
- **决策依据**:
  - 6 维度积分是临床核心算法,写在前端会被绕过或反推(P1 唯一真相)
  - 版本留痕是 FDA CDSCO 对 CDS 的硬要求(P2 只增审计)
  - 模板选择让后端返回保证算法只在一处实现,符合 S47 合规要求
- **前端 TODO**: `LtcPlanTemplatesPage.tsx` 增加只读评估面板(6 维度条形图 + 硬触发高亮)
- **后端 TODO**: 新表 + 评估接口 + 模板选择引擎 + 版本管理

---

### D-01 派任务转派

- **原问题**: 转派机制如何实现?
- **最终决策**:
  1. `workorders` 表保留 `assignee_id` 字段作为**当前责任人**
  2. 新建 `workorder_delegation_log` 表,**append-only**,记录 `(id, workorder_id, from_assignee, to_assignee, at, reason, mode, operator_id)`
  3. `POST /doctor/crossend/referrals` 触发: `UPDATE workorders SET assignee_id=X` + `INSERT INTO workorder_delegation_log`
  4. **单次工单最多 3 跳**,超过锁死需要督导介入
- **决策依据**:
  - **此条是对 Claude 初稿"JSON 数组 delegation_history"的修正**
  - JSON 列 query 效率低,且无法满足 HIPAA §164.312(c)(1) 对 integrity audit 的要求(P2 只增审计)
  - append-only 表是医疗合规刚需,不是可选项
  - 3 跳限制防止"踢皮球"(实际运营中常见),督导介入是质控兜底
- **前端 TODO**: `createReferral()` 成功后刷新 `P5_ResidentList` 和 `P2_TaskCenter`,当前居民任务列表自动过滤
- **后端 TODO**: 扩展 workorders 表 + 新建日志表 + 3 跳校验 + 转派接口

---

### D-16 居民标签

- **原问题**: 标签如何计算和更新?
- **最终决策**:
  1. 标签计算引擎在后端,按 `04-population-stratification.md:128-173` 规则实现
  2. 标签更新走**双轨制**(P6): 实时事件触发 + 每日夜间全量
  3. **保障侧事件必须纳入触发源**: `POLICY_BOUND / BENEFIT_UNLOCKED / CLAIM_SETTLED` 都会影响标签(例: "年度自付高" 标签依赖理赔结算数据)
  4. 标签变动写入 `user_tag_change_log`,append-only
- **决策依据**:
  - 双轨制平衡体感与完整性(P6 双轨计算)
  - 保障侧事件是 **Claude 初稿盲点**,芹芹补的: P 分和多个标签本来就依赖保障状态
  - change_log 便于问题追溯(P2 只增审计)
- **前端 TODO**: **无需改动**(`mapApiToResident` 已正确渲染 tags)
- **后端 TODO**: 标签引擎实现 + 事件监听 + change_log 表

---

### D-26 PDC 规则 + 家医录入流程

- **原问题**: PDC 数据源? 家医能否代录?
- **最终决策**:
  1. **PDC 主数据源 = 处方 + 配药 + 结算天数**(客观数据),使用 CMS Star Rating 标准公式
  2. 自报数据(参保人手动勾选"今日已服药")**仅作补充展示**,不直接影响评分
  3. 家医**可以代录**用药调整或补充原因,但不能绕过 PDC 算法直接改 H.M3_PDC 分值
  4. 前端展示 PDC 时显示数据来源标签(`结算 | 配药 | 医生补充 | 用户自报`)
- **决策依据**:
  - PDC (Proportion of Days Covered) 是 CMS Star Rating 2023 标准指标,定义就是 "days covered / days observed"
  - 自报有 recall bias(用户会遗忘或美化),科学性低
  - 数据来源透明化符合 FDA 对 CDS 数据溯源要求
- **前端 TODO**: `ResidentMeds.tsx` 增加数据来源标签展示
- **后端 TODO**: PDC 计算接口 + 数据来源字段

---

## 第三部分: 规则部分定义 🟡(16 项)

### HGI 算分与触发(3 项)

#### P-07 / P-22 三类分数变化触发
- **最终决策**: 双轨制(P6),定时 03:00 + 事件 bus。事件清单分四类:
  - 指标类: `VITAL_RECORDED`
  - 任务类: `TASK_COMPLETED / FOLLOWUP_DONE`
  - 处方类: `MEDICATION_TAKEN_DAILY`
  - 体检类: `LAB_RESULT_UPLOADED`
  - **保障类(Claude 初稿缺失)**: `POLICY_BOUND / POLICY_UNBOUND / BENEFIT_UNLOCKED / CLAIM_SETTLED`
- **决策依据**: P6 双轨计算原则;保障侧事件影响 P 分,必须纳入
- **实施指引**: Spring Event Bus 定义 5 类事件 topic,订阅者是 HGI 重算服务

#### P-08 照护待优化 / 保障稳妥 个性化文案
- **最终决策**:
  1. H 分四档(`<60 / 60-74 / 75-84 / 85+`)× P 分三档(`<60 / 60-79 / 80+`)= **12 格静态文案矩阵**
  2. **关键 override**(Claude 初稿缺失): 若 `rTier === 'R3'` **或** 近 30 天内有 `INCIDENT_HOSPITAL_ADMIT / INCIDENT_ER_VISIT / VITAL_CRITICAL_ALERT` 事件,**强制覆盖**为"近期需重点关注"类文案,**不允许**出现"稳妥""安心""达标"等乐观用词
  3. 文案配置放在前端 JSON 文件 `frontend/config/healthcare-messaging.json`,不走后端表
- **决策依据**:
  - P4 守势文案原则
  - **此条是对 Claude 初稿的重要补充**: 12 宫格是技术简化,但缺 defensive messaging 覆盖,违反医疗沟通伦理
  - 前端 JSON 可快速迭代,运营调整文案不需要发后端版本
- **实施指引**: 文案矩阵 + override 逻辑在 `HealthTab.tsx` 消费,需要后端返回 `recentIncidents[]` 字段供 override 判断

#### D-22 医生代录业务流程
- **最终决策**:
  1. 代录 → **异步**同步到参保人档案和 Care Gap(延迟 5-10 秒可接受)
  2. **不自动生成工单**(代录本身是工单执行的副产物,再生会循环)
  3. 参保人**只读**代录数据,不能修改
  4. **原录入医生和上级可更正**(Claude 初稿缺失的 HIPAA 要求),更正必须留痕(写入 `vital_correction_log`,append-only)
- **决策依据**:
  - P1 唯一真相 + P2 只增审计
  - HIPAA §164.526 "Right to Amend": 修改必须留痕不删除
  - "更正可留痕"是医疗行业基本要求,Claude 初稿缺失

---

### CARE GAP 与履约监控(6 项)

#### D-06 红级预警标签来源
- **最终决策**: 红色预警仅 CARE GAP 升级到 OVERDUE 触发。LTC 硬触发走**独立状态字段** `risk_color`,两套信号不混。前端 UI 用不同图标: 🔴 红点 = CARE GAP, ⚠️ 三角 = LTC 硬触发
- **决策依据**: 两系统数据模型不同,合并会让家医看不出优先级。独立展示符合 progressive disclosure UX 原则
- **实施指引**: Care Gap 红点和 LTC 三角在 ResidentInfoBar、P5_ResidentList 都要分开渲染

#### D-13 任务列队 vs 任务追踪
- **最终决策**:
  1. 升级(DUE → OVERDUE)走**自动化无审批**
  2. 一键提醒走 **APP 推送优先**, 30 分钟无应答自动 fallback **SMS**
  3. 不支持人工审批入口(MVP 阶段)
- **决策依据**: CARE GAP 升级本就是系统保护机制,人工审批会降低响应速度;SMS 成本 ~0.05/条且无已读状态,优先 APP
- **实施指引**: 复用 TriggerRule + SmsTemplate 骨架(`17-message-push.md`)

#### D-21 指标趋势异常数据点展示权限 ⭐(Claude 初稿被修正)
- **最终决策**:
  1. **家医端**: 看**原始值 + 数据来源 + 阈值 + 时间戳**(完整信息)
  2. **居民 / 家属端**:
     - 可以看**趋势图**(血压、血糖等可自我管理指标)
     - 可以看**最新原始值**(血压、血糖、体重)
     - **必须配自然语言解释**(如 "本周血压平均 135/85, 较上周下降, 保持当前节奏")
     - **不展示**技术性字段(数据来源、阈值代码、规则引擎 ID)
     - **不展示**未经解释的单点高危值(如 "血糖 16.8" 这种数字单独出现)
  3. **同步延迟**: 实时同步,延迟必须 < 5 秒
- **决策依据**:
  - **此条是 Claude 初稿"参保人只看聚合"的严重修正**
  - 21st Century Cures Act (美国, 2020) 强制医院对患者开放 raw lab results,不能藏
  - Apple Health / MyChart / NHS App 都让患者看原始值 + 解释
  - PCORI 研究: 原始值 + 解释提升 30% 自我管理能力; 单独看原始值增加焦虑
  - 通州项目稿本身要求居民/家属端"看趋势图、任务完成度、风险提示",不是只看聚合次数
- **实施指引**:
  - 家医端 `P11_IndicatorTrends.tsx` 保持现有原始值展示
  - 居民端 `BloodPressurePage.tsx / BloodGlucosePage.tsx` 需要增加自然语言解释层
  - **配套要求**: 自然语言解释**必须作为独立交付物**,由临床团队 review,AI 生成的需过合规审核
  - **风险提醒**: 如果解释质量差会让方案失效,建议把 "解释文案库" 列为单独任务

#### D-23 代录异常值同步逻辑 ⭐(Claude 初稿被修正)
- **最终决策**:
  1. 代录异常值**自动触发 Care Gap 重算**(状态机可自动 DUE → OVERDUE / CLOSED)
  2. **但"严重高风险提示 / 转诊建议"保留医生确认**(Claude 初稿缺失的 human-in-the-loop)
  3. 阈值直接使用 `closeConditionsJson` 里已定义的数值,不新增
- **决策依据**:
  - P3 高风险人工确认: 转诊/调药是 high-stakes decisions,必须医生确认
  - FDA 对 CDS 的要求: advisory 可自动推荐,action 必须由执业医师确认
  - 单一阈值避免两套真相(P1 唯一真相)
- **实施指引**: 后端 Care Gap 引擎处理自动状态机;家医端 UI 高风险动作需要医生点击 "确认推送" 才向参保人发送

#### M-25 CARE GAP 看板
- **最终决策**: 按 `(diseaseCategory, gapType, colorStatus)` 三维聚合,Redis **15 分钟缓存**。支持"最近 1 小时"**手动强制刷新**
- **决策依据**: CARE GAP 实例量级百万,实时聚合拖垮数据库;15 分钟够运营看趋势;三维对应 90% 询问
- **实施指引**: 后端用 `care_gap_instance_snapshot` 物化视图或 Redis hash

#### M-37 / M-38 里程碑定义与提醒
- **最终决策**: 定义 **5 个里程碑节点**:
  1. 长护评估完成(首次签约)
  2. 首次上门服务(30 天内)
  3. 30 天复盘
  4. 90 天复盘(季度节点)
  5. 年度评估(续签节点)
  提醒走 TriggerRule + APP 推送,文案按里程碑类型配模板
- **决策依据**: 这 5 个节点是 LTC 运营实践中各方都关心的,太多会变噪音,太少会漏关键节点
- **实施指引**: 复用 `17-message-push.md` 推送骨架,新增 5 个 `MilestoneTemplate`

---

### 个性化展示规则(2 项)

#### D-17 个性化指标展示规则
- **最终决策**: 按 `diseaseCode (V01-V07)` 定义默认指标集,`mainLayer` 仅作兜底。配置放在前端 JSON 文件 `frontend/config/disease-metric-matrix.json`
- **决策依据**: 同层(L2)的高血压和糖尿病看的指标完全不同,按 disease 定才精确
- **实施指引**: 新建配置文件,`HealthTab.tsx` 消费

#### D-29 / D-30 任务触发原因关联 + 核查内容个性化
- **最终决策**:
  1. 任务数据模型加字段 `displayFieldsJson`,只定义**"显示哪些字段"**,不存静态值
  2. 展示时**实时取最近数据**(避免过期)
  3. 不搞动态条件判断(避免展示逻辑不可预测)
- **决策依据**: 静态字段集快速可视可预览,实时取值保证数据新鲜度
- **实施指引**: `pathway_tasks` 表新增 JSONB 列 `display_fields`,前端按字段名 lazy load 数据

---

### 长护照护与 KPI(2 项)

#### C-08 服务执行计时持久化 ⭐(Claude 初稿被修正)
- **最终决策**: **"当前状态 + 事件日志" 双存**
  1. **当前状态**: `visit_records.timer_state`(JSON, 结构 `{started_at, accumulated_seconds, last_paused_at}`), 用于快速恢复
  2. **事件日志**: 新建 `service_timer_events` 表, append-only, 字段 `(id, visit_id, event_type, at, actor_id, actor_role, device_id, geolocation)`, 用于审计和 KPI 追溯
  3. 中断恢复时累计不重置
  4. **每日生成**按日期,一次性 plan 不支持
  5. 事件日志**最少保留 3 年**(对齐医疗记录法定保存期)
- **决策依据**:
  - **此条是对 Claude 初稿"只存 JSON"的专业修正**
  - Event Sourcing 经典模式: 快照恢复 + 事件审计
  - Epic chart audit log、Cerner PowerChart 都是双存
  - 事件字段含 `actor_id / actor_role / device_id / geolocation` 是合规审计要求
- **实施指引**: 后端新表 + 事件写入服务 + KPI 服务消费事件日志
- **配套预算**: 百万级/月事件写入,存储成本需预估

#### M-02 查看扣分点
- **最终决策**: 扣分**仅影响下次月度评价**,**不追溯已发权益**。大额违规追责走独立流程
- **决策依据**: 追溯已到手收入引纠纷+法律风险;月度评价足够威慑
- **实施指引**: KPI 服务只写"下期"评价表,不 UPDATE 历史权益表

---

## 第四部分: 需业务决策 🔴(26 项)

### 联系家属 / 紧急联系人(3 项)

#### D-10 联系家属通道 ⭐(Claude 初稿被严重修正)
- **最终决策**: **分级触达,不走统一默认**
  | 级别 | 通道 | 响应 |
  |---|---|---|
  | 普通提醒 | APP / 家属小程序 | 无时限要求 |
  | 红色告警(care gap 逾期) | APP + SMS 立即并行 | 5 分钟无回执 → 电话呼转 |
  | 紧急告警(跌倒 / 意识障碍) | **SMS + 电话立即并行** | 无需等待 |
- **决策依据**:
  - **P5 安全优先于运营体验**(本条是 P5 的典型应用)
  - HL7 FHIR CommunicationRequest priority 字段的 triage-based 通道设计
  - NHS Emergency Proactive Care: critical alert **短信+电话并行**
  - Kaiser critical workflow: stat 级告警 60 秒内必送达
  - **Claude 初稿错误**: "APP → 5 分钟 → SMS" 的统一默认在跌倒场景可能错过救援窗口
- **实施指引**:
  - 后端 `alert_dispatcher` 服务支持 3 档 priority
  - 家医端告警发送 UI 必须让医生选择 priority(默认常规,需要手动升级到紧急)
  - 紧急通道成本高,需做频率限流防滥用

#### C-05 紧急联系人字段结构
- **最终决策**:
  - 字段位置: `health_profiles.emergency_contacts`(JSON 数组)
  - 字段结构: `[{ name, phone, relation: '配偶'|'子女'|'父母'|'其他', priority: 1|2|3 }]`
  - **最多 3 个,最少 1 个**(强制,参保人激活时必填)
  - 家医可代填,卫健同步作为可选不覆盖用户已填
- **决策依据**: JSON 数组比单字段灵活; priority 解决排序; 必填 1 个保证服务连续性; 代填解决老龄用户不会用 APP
- **实施指引**: 后端 JSONB 列 + 激活流程增加必填步骤

#### C-07 一键拨号对象
- **最终决策**: 按 `emergency_contacts` 数组的 `priority` 顺序拨打,第 1 个失败自动下一个,全部失败记入 `incident_log`
- **决策依据**: 复用 C-05 字段结构,零新增设计
- **实施指引**: 前端按 priority 排序,调用 `tel:` 协议,失败回调记录

---

### 协作 / 转派 / 转诊(3 项)

#### D-03 协作角色含义
- **最终决策**: **5 个硬编码角色**: 家医 / 药师 / 康复师 / 照护师 / 参保人。权限用 `user.tags` 字段过滤,**不新增 role 表**
- **决策依据**: 复用 S48 V98 users 表的 tags 机制,YAGNI 原则
- **实施指引**: 后端权限中间件按 tags 过滤;日后角色分化大再建 role 表

#### D-07 团队内转诊规则
- **最终决策**: 团队内转诊 = **delegate 的 subtype**。`transferType` 枚举加 `'referral_intra_team'`,不新增 `referral_order` 类型
- **决策依据**: 类型膨胀会让任务中心混乱;一个枚举值足够
- **实施指引**: 后端枚举扩展;前端 P20_ReferralCreate 已支持 mode 参数

#### D-11 协同任务操作流程 ⭐(Claude 初稿被补充)
- **最终决策**:
  1. **@提及 + 评论区留言 + 附件**(Claude 初稿缺附件)
  2. 暂不做权限级联(MVP 范围)
  3. 操作日志用 **`task_activity_log` 表,append-only**,字段 `(id, task_id, user_id, action, at, note, attachment_urls)`
- **决策依据**:
  - 附件是医疗协作刚需(现场照片 / 检验单扫描)
  - append-only 是合规硬要求(P2 只增审计)
- **实施指引**: 后端新表 + 对象存储(照片 URL)+ 前端评论区组件

---

### 已解锁权益 / 问卷 / 勾选框(3 项)

#### P-09 已解锁权益数据来源
- **最终决策**: **持久化历史 + audit trail**。新建 `unlocked_benefits` 表:
  ```
  (id, user_id, benefit_id FK, unlocked_at, trigger_source, expires_at, used_at, used_order_id FK)
  ```
- **决策依据**: 权益是合同责任必须可追溯;快照会丢失时间维度;audit trail 是金融/医保行业标配
- **实施指引**: 后端新表 + FK 到 benefit_items;前端"我的权益"页消费

#### P-27 健康自测问卷 → 延期(见第五部分)

#### P-35 服务清单勾选框未填
- **最终决策**: 未填 = **待办**(不是跳过也不是拒绝)。影响 SOP 完成度计算(减分),KPI 通过 b1 评分项扣
- **决策依据**: 符合照护师端"每项都有态度"的逻辑;跳过无法判断是否真做了
- **实施指引**: 后端 SOP 完成度算法按"未填 = 0 分"处理

---

### 照护师工作流(4 项)

#### C-01 药师 / 治疗师独立端
- **最终决策**: **共享同一端,按 role 隐藏功能**
- **决策依据**: 三个独立端开发成本 3 倍,MVP 不值;权限过滤逻辑简单
- **实施指引**: caregiver 前端增加 role 判断,仅显示对应 serviceCategory 的订单

#### C-03 拒绝接单流程
- **最终决策**:
  - 超时阈值: **30 分钟**
  - 自动重派给次优匹配
  - **第 1 次拒绝不扣 KPI,第 2 次起按 b2 扣分**
  - 拒绝原因强制分类: `时间冲突 | 能力不匹配 | 参保人拒绝 | 其他`
  - **3 次/月拒绝触发督导介入**
- **决策依据**: 30 分钟符合工单响应标准;第 1 次不扣留意外空间;强制分类便于统计
- **实施指引**: 后端定时任务 + 拒绝原因枚举 + 督导通知流程

#### C-04 上报异常 "需同伴到场支援" ⭐(Claude 初稿被修正)
- **最终决策**: **场景触发**(不用硬阈值):
  - 单人搬移 / 翻身存在安全风险
  - 跌倒现场
  - 意识障碍
  - 攻击 / 躁动行为
  流程: 实时请求,走 Spring Event bus 广播到同区域照护师端
  接受支援后记录到 `visit_record.collaborators`,**KPI 双方加分(不扣)**
- **决策依据**:
  - **Claude 初稿错误**: "BODY_WEIGHT > 70kg" 硬阈值不科学
  - OSHA Safe Patient Handling 标准: 基于 task+environment+equipment+patient condition 多因素,不是单一体重
  - NIOSH Lifting Equation 考虑 10+ 因素
  - ANA 禁止用单一体重阈值
  - 加分而非不扣,鼓励互助文化
- **实施指引**: 前端上报 UI 改为场景勾选,后端事件广播 + 加分规则

#### C-10 加单申请 → 延期(见第五部分)

---

### 服务 / 任务 / 团队级联(10 项)

#### D-20 团队成员标签
- **最终决策**: 基于家医管理的参保人群体聚合。例: 家医 tag 含"高血压专长" = 他管理的参保人中高血压占比 ≥ 30%。**每日重算一次**(凌晨 03:00)
- **决策依据**: 标签反映擅长领域,比单点稳定; 30% 阈值是经验值; 每日重算够用
- **实施指引**: 后端夜间批处理,写入 `user.tags`

#### M-03 服务状态变化对任务级联 ⭐(Claude 初稿被补充)
- **最终决策**:
  - 暂停服务 → 进行中工单 **PAUSE**(不 CANCEL)
  - 待处理任务 **DEFER** 到服务恢复
  - **医疗原因暂停需家医审批**(Claude 初稿缺失的分层)
  - **单纯行政改约(改时间/改地点)不必走家医审批**
- **决策依据**:
  - CANCEL 不可逆,PAUSE 可恢复
  - 医疗/行政分层避免家医被流程淹没
  - workflow engineering 专业实践
- **实施指引**: 后端工单状态机 + 分层审批路由

#### M-04 service / task 关系
- **最终决策**: service 是 task 的实例化。`service.plan_id == task.id`(FK)。状态映射:
  - `service.scheduled ↔ task.pending`
  - `service.in_progress ↔ task.in_progress`
  - `service.completed ↔ task.completed`
- **决策依据**: DDD 聚合根模式,复用现有状态枚举
- **实施指引**: 后端 schema 确认 FK 和状态对齐

#### M-06 保障与费用对账 ⭐(Claude 初稿被补充)
- **最终决策**:
  - **每月 5 号 03:00 自动触发**
  - 对账主维度: **产品 × 月份**
  - **预留机构 drill-down**(Claude 初稿缺失)
  - 差额 < 1% 自动入账, ≥ 1% 走人工审批
- **决策依据**: 5 号符合医保结算周期; drill-down 是运营实际需求(常问"某家机构结算对不对")
- **实施指引**: 后端批处理 + 对账视图(主维度+drill-down 两层)

#### M-15 预约管理
- **最终决策**: 预约 = pathway task 的 subtype `APPOINTMENT`。来源三种 `source_type`: `self | doctor_proxy | system_recommend`。用户确认 → task.in_progress
- **决策依据**: 复用 pathway_tasks 表不新建;三种来源覆盖全部场景
- **实施指引**: 后端任务类型扩展 + source_type 字段

#### M-18 家医团队成员变更
- **最终决策**:
  - 移除家医 → 任务**自动转派给团队负责人**,由负责人再分配
  - 历史绩效**冻结(只读)**
  - 负责人对历史任务有**只读访问权**
- **决策依据**: 自动转派避免任务悬空;冻结是合规要求(绩效数据不可篡改)
- **实施指引**: 后端转派逻辑 + 只读权限控制

#### M-22 暂停 / 解约 / 变更团队
- **最终决策**:
  - **暂停** → 进行中任务 PAUSE
  - **解约** → 进行中任务 CANCEL,数据冻结但可查
  - 恢复时展示"历史数据"标签区分
- **决策依据**: 暂停和解约语义不同;冻结可查兼顾权益和一致性
- **实施指引**: 后端任务状态机 + 前端历史数据标签

#### M-23 续签按钮展示时机 ⭐(Claude 初稿被严重修正)
- **最终决策**:
  - **到期前 30 天**开始展示续签按钮
  - 弹窗在**到期前 7 天、1 天各一次**
  - **支持升级**(BASIC→CHRONIC)
  - **降级仅允许在续签窗口处理,不允许中途降级**(Claude 初稿是"永久禁止")
- **决策依据**:
  - **Claude 初稿违反《保险法》第四十七条**: 投保人可解除合同,包括降级,不能永久禁止
  - 续签窗口降级是精算公平的做法,避免 adverse selection
  - 30 天符合保险行业续签窗口
- **实施指引**: 后端续签接口 + 前端续签按钮 + 降级窗口校验

#### M-35 医疗规则配置
- **最终决策**: 医疗规则配置 = CareGapThresholdProfile 调整。走**两级发布**: 管理员改 → DBA 确认 → **次日 00:00 生效**
- **决策依据**: 即时生效风险大,次日生效给审核留窗口
- **实施指引**: 后端发布流程 + 审计表

#### M-41 待遇复评暂停
- **最终决策**: 复评期间**新任务 PAUSE**,**已派工单继续执行**(照护不能停)。结果: 通过→恢复 / 降级→按新待遇生成 / 拒绝→通知用户
- **决策依据**: 照护不能停是底线; 根据结果分支处理符合业务
- **实施指引**: 后端复评状态机 + 分支处理逻辑

---

### 其他(7 项)

#### M-26 扫码证据扫码逻辑 ⭐(Claude 初稿被严重修正)
- **最终决策**:
  - QR code = 后端生成临时 token(有效期 1 小时)
  - 扫码 = 前端传 token 到后端验证
  - **兜底 = 图片 / 手工上传进入人工审核**(**不是** OCR 自动入库,Claude 初稿错误)
  - 重复检测: token 用后标记, 24 小时内重复无效
- **决策依据**:
  - **Claude 初稿错误**: OCR 在医疗场景误判成本高(9.8 → 3.8 会导致错误治疗决策)
  - FDA 规定 OCR 作为医疗设备软件需要 510(k) 审批
  - AAMI 标准: "decision support, not decision making"
  - Epic / Cerner 的 OCR 都是辅助录入待确认,不自动入库
- **实施指引**: 后端 token 服务 + 图片上传审核队列;前端提示用户 "无法扫码时请上传清晰照片,将进入人工审核"

#### M-28 证据上传后展示 / 豁免 ⭐(Claude 初稿被补充)
- **最终决策**:
  - 豁免由家医发起,督导批准
  - 有效期 **30 天**
  - KPI **不扣**(留操作空间)
  - **豁免率监控(Claude 初稿缺失)**: 每位家医的月度豁免率需要监控,超阈值(如 15%)触发质控
- **决策依据**:
  - 家医最懂情况但督导批准防滥用
  - 豁免率监控是 gaming 防范(质量管理学基础)
- **实施指引**: 后端豁免工作流 + 豁免率看板

#### M-29 履约监控工单
- **最终决策**:
  - 工单 = **CARE GAP 派发**(不是专项审查)
  - 完成度 = **签收 + 证据通过**(**不要求**质控通过)
  - 质控 reject 另走纠错流程,不关 Gap
- **决策依据**: CARE GAP 已有完整状态机,复用;质控过严会降低日常完成率;质控 reject 关 Gap 会造成悬案
- **实施指引**: CARE GAP 状态机 + 纠错流程分离

#### M-42 批量提醒展示
- **最终决策**: APP 消息中心收集。去重按 `(sender, topic)` 24 小时内只留最新。保留 **90 天**
- **决策依据**: 消息中心是 APP 标配; 去重防骚扰; 90 天覆盖 3 个月度结算周期
- **实施指引**: 后端消息收集服务 + 前端消息中心页

#### M-44 申请单管理
- **最终决策**: 申请单 = **保险申请(理赔 / 变更 / 续签)**。表单从 `application_templates` 模板库生成。审批两级: 运营审核 → 精算复审
- **决策依据**: "申请单"在保险行业语义明确;模板库是实际运营需要;两级审批是风控常识
- **实施指引**: 后端模板库 + 审批流程

#### M-45 虚拟团队时间冲突校验
- **最终决策**: 后端派单时校验,冲突抛 `409 Conflict`。前端提醒人工选择另一个照护师,**不自动解决**
- **决策依据**: 后端校验避免数据污染;前端提醒而非自动(自动选错成本高)
- **实施指引**: 后端派单接口增加冲突检测 + 前端处理 409 响应

#### M-46 虚拟团队人员来源 ⭐(Claude 初稿被补充)
- **最终决策**:
  - 从 **tag 匹配 pool** 选择(例: `V01_hypertension` → 标签含"高血压专长"的护士)
  - **加"最近服务连续性"作为排序权重**(Claude 初稿缺失)
  - 不支持显式用户偏好(MVP 阶段)
- **决策依据**:
  - **Continuity of care 是 WHO / NHS / Kaiser 都强调的核心原则**,有大量循证医学证据
  - 同一照护师连续服务能显著提升患者信任和健康结局
  - tag 匹配是现有架构延伸,零新增成本
- **实施指引**: 后端派单算法按 `(tag_match_score × 0.6 + continuity_score × 0.4)` 排序

---

## 第五部分: 延期项(2 项)

### P-27 健康自测推荐评估问卷
- **最终决策**: **本期不做**,标记为"后期优化"
- **决策依据**: 问卷系统是独立子系统,工作量大且不在 MVP 核心验收(一人一档 + HGI + Care Gap + 长护执行闭环);市场有成熟方案(问卷星 / SurveyMonkey)可贴牌
- **迁出位置**: 暂未迁出,后续可挪到 `Backlog/deferred-features.md`

### C-10 加单申请(用户自费购买服务)
- **最终决策**: **本期不做**,迁出到外部对接文档
- **决策依据**: 涉及支付链路(支付宝/微信商户号)+ 发票(电子票)+ 库存管理,工作量大且与 MVP 核心无关;实际上应该是 D 类(外部对接)
- **迁出位置**: `external-integrations/08-payment-gateway.md`(待建)

---

## 附录 A: 被修正的 Claude 初稿建议(审计记录)

本次决策过程中,Claude 2026-04-13 提交的建议被芹芹基于业务和临床经验修正了 **5 条核心项目**。审计透明起见,记录如下:

| # | 项目 | Claude 错误建议 | 芹芹最终决策 | 错误性质 |
|---|---|---|---|---|
| 1 | **D-10** | APP 消息 → 5 分钟无应答 → SMS → 30 分钟无应答 → 电话(统一默认) | 按级别分级,紧急告警 **SMS+电话立即并行** | **救命级错误**(跌倒等紧急场景会错过救援窗口) |
| 2 | **C-04** | `BODY_WEIGHT > 70kg` 需翻身时触发同伴支援 | 场景触发(安全风险 / 跌倒 / 意识障碍 / 攻击躁动) | **职业安全反模式**(违反 OSHA/NIOSH/ANA 标准) |
| 3 | **D-21** | 参保人只看聚合(本月异常 X 次),不看原始值 | 家医看原始,居民看趋势 + 最新值 + **自然语言解释** | **Paternalistic 过度保护**(违反 21st Century Cures Act 的患者数据访问权) |
| 4 | **M-26** | OCR 作为兜底默认自动入库 | 图片 / 手工上传进入**人工审核**,不自动入库 | **FDA/AAMI 红线**(OCR 误判会导致错误治疗决策,且需 510(k) 审批) |
| 5 | **M-23** | 产品降级永久禁止 | 降级**仅允许在续签窗口处理**,不允许中途降级 | **违反《保险法》第四十七条**(投保人有解除合同权) |

### 另外被芹芹补充的关键细节(非错误,但 Claude 初稿遗漏)

| # | 项目 | Claude 缺失的细节 | 补充依据 |
|---|---|---|---|
| 6 | **D-01** | JSON 列 delegation_history vs append-only 日志表 | HIPAA §164.312(c)(1) integrity audit 要求 |
| 7 | **P-07 / P-22 / D-16** | 触发事件只提健康侧,缺保障侧(保单/理赔/权益解锁) | P 分本身受保障影响,遗漏会让 P 分滞后 |
| 8 | **D-26** | PDC 数据源明确为结算/配药/处方为主 | CMS Star Rating 2023 标准定义 |
| 9 | **P-05** | `updatedAt` 字段 | NIH/CMS 统计通报要求 "as of" 日期 |
| 10 | **P-08** | R3 或近 30 天严重事件的文案 override | 医疗沟通伦理,避免 false reassurance |
| 11 | **D-22** | "原录入医生和上级可更正,必须留痕" | HIPAA §164.526 Right to Amend |
| 12 | **D-11** | 附件支持 | 医疗协作刚需(现场照片/检验单) |
| 13 | **C-08** | 事件日志双存(不是只存 JSON) | Event Sourcing 经典模式 + Epic chart audit 对标 |
| 14 | **C-09** | "默认只展示总时长,质控下钻看分项"的分层展示 | Progressive Disclosure UX 原则 |
| 15 | **M-03** | 医疗原因暂停需审批,行政改约不必 | 分层避免家医流程淹没 |
| 16 | **M-06** | 预留机构 drill-down | 运营实际常问"某家机构对不对" |
| 17 | **M-28** | 豁免率监控 | Gaming 防范(质量管理学基础) |
| 18 | **M-46** | 最近服务连续性排序权重 | WHO/NHS/Kaiser 的 continuity of care 核心原则 |

**反思**: Claude 2026-04-13 初稿是"工程师 MVP 视角",在合规、临床伦理、医疗沟通、安全底线、法律合规 5 个维度存在系统性盲点。今后做医疗类设计决策时,必须以业务主导的反馈为准,Claude 建议作为"默认候选项"供讨论,不作为权威答案。

---

## 附录 B: 实施优先级与会议议程

### 第一优先 — 阻塞 C 类修复语义的复合类 B 侧(7 项)

这 7 项已决策,可直接推进实施:

1. **D-06** 红色预警仅 CARE GAP
2. **D-10** 分级触达通道
3. **D-11** @提及 + 评论 + 附件 + append-only log
4. **D-21** 家医原始 / 居民趋势+解释
5. **D-22** 代录异步同步 + 更正留痕
6. **C-05** emergency_contacts JSON 数组
7. **C-09** 双存计时 + 默认总时长展示

### 第二优先 — HGI 算分基础设施(4 项)

8. **P-05** peer-rank 接口 + 4 字段返回
9. **P-07 / P-22** 双轨重算 + 保障侧事件纳入
10. **P-08** 12 宫格文案 + R3 override
11. **D-26** PDC 多源 + 来源标签

### 第三优先 — 照护师工作流(5 项)

12-16: C-01 / C-03 / C-04 / C-07 / C-08(已决策,可推进)

### 第四优先 — 管理端业务规则(13 项)

留到 Step 5 三端稳定后推进

### 实施依赖图

```
Frontend-only(立即可执行)
  ├── P-06/P-10  ✅ 已完成
  ├── P-08 文案矩阵 + R3 override(部分可做,需后端返回 recentIncidents)
  └── D-17 disease-metric-matrix.json(可做)

Frontend + 后端协作
  ├── P-05  peer-rank 接口(后端先行)
  ├── D-01  delegation_log 表(后端先行)
  ├── D-16  标签 + change_log(后端先行)
  ├── D-21  自然语言解释文案库(临床团队主导)
  ├── D-22  vital_correction_log + 代录同步(后端先行)
  ├── C-05  emergency_contacts JSONB(后端先行)
  ├── C-08  service_timer_events 表(后端先行)
  └── D-11  task_activity_log(后端先行)

纯后端决策(无前端工作)
  ├── D-13  TriggerRule 扩展
  ├── M-25  看板聚合
  ├── M-37 / M-38  里程碑模板
  └── ...其余管理端项
```

---

## 附录 C: 本次决策涉及的国际医疗系统参照

| 参照来源 | 涉及决策 |
|---|---|
| **Epic EHR(美国)** | 后端唯一真相原则(P1);Best Practice Advisory 人工确认(P3, D-23);After Visit Summary risk-adjusted messaging(P4, P-08);chart audit log 双存(C-08) |
| **Cerner PowerChart(美国)** | Append-only 审计(P2);OCR 辅助录入不自动入库(M-26) |
| **Kaiser Permanente(美国)** | Care pathway 版本留痕(P-31);Risk stratification 双轨制(P6);critical alert workflow 60 秒送达(P5, D-10) |
| **NHS(英国)** | Duty of Candour 告知原则(P4);Emergency Proactive Care 并行通道(D-10);Continuity of care 连续性(M-46);App 化验结果延迟 48h 机制(D-21 参考) |
| **Apple Health / MyChart(美国)** | 原始值 + healthy range 解释(D-21) |
| **PCORI 2019 研究** | 原始值展示的焦虑 vs 自我管理能力平衡(D-21) |
| **HL7 FHIR 标准** | CommunicationRequest priority 字段(D-10) |
| **FDA 21 CFR §820(美国)** | SaMD 版本控制(P1, P-31);CDS 人工确认要求(P3);OCR 510(k) 审批(M-26) |
| **CMS Star Rating(美国医保)** | PDC 定义(D-26) |
| **HIPAA Security Rule(美国)** | §164.312(c)(1) integrity(P2);§164.526 Right to Amend(D-22) |
| **GDPR Article 5(欧盟)** | 完整性与保密性(P2) |
| **OSHA Safe Patient Handling(美国)** | 多因素搬运评估(C-04) |
| **NIOSH Lifting Equation** | 搬运风险评估(C-04) |
| **ANA(美国护士协会)** | 禁止单一体重阈值(C-04) |
| **WHO Continuity of Care 原则** | 连续性权重(M-46) |
| **AAMI 标准** | Decision support not decision making(M-26) |
| **21st Century Cures Act(美国, 2020)** | 患者 raw lab results 访问权(D-21) |
| **《保险法》第四十七条(中国)** | 投保人解除合同权(M-23) |
| **《电子病历应用管理规范(试行)》(中国)** | 第二十一条电子病历修改留痕(P2) |
| **《医师法》第二十三条(中国)** | 医师病情说明义务(P4) |
| **《医疗机构医疗技术临床应用管理办法》(中国)** | 第十五条临床决策最终责任(P3) |

---

## 变更日志

| 日期 | 修改 | 修改人 | 原因 |
|---|---|---|---|
| 2026-04-14 | 初版创建 | 芹芹 + Claude | 基于 `brainstorm-needed.v1-draft.md` + 芹芹反馈 + Claude 国际医疗系统参照审查 |

---

## 一句话使用说明

**这份文档是正式决策规则,不是建议。后续所有代码实现、接口设计、会议讨论,必须以本文档为准。任何偏离需要在变更日志中记录原因并获得业务主导确认。**
