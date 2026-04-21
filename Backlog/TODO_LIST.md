# TODO LIST — 未完成工作清单

> 最后更新：2026-04-19 Round 2 家医 KPI 全绿 + W 方案 rule-engine-core 合并
> 用途：芹芹快速查阅未做完的事 / 下轮 Sprint 规划入口
> 入口：优先级从高到低，勾选完成后挪到"已完成归档"

---

## 🔴 P0 本 Sprint 遗留（高优先级）

### [x] ~~HGI-RuleEngine（React 治理工具仓）Gitee remote 配置~~（2026-04-19 完成）

**完成记录**：新建 Gitee private repo `qinqin26/gryby-rule-console`，HGI-RuleEngine 本地 13 commit 全部 push 到 `git@gitee.com:qinqin26/gryby-rule-console.git`，main -> origin/main track 建立。W 方案合并后 `rule-engine-core` 已搬到 gryby-engine（commit `fb048b8`），JAR 源码单点风险 + React 治理工具单点风险都已消除。

**HGI-RuleEngine 真实定位澄清**：
- React + TypeScript + Vite 前端 = **HGI 规则引擎中台治理工具**（临床专家规则确认台）
- 公司内部部署使用，**不发医保局**
- 与 gryby-engine（规则执行引擎）完全独立定位

**待做**：
1. [ ] 芹芹在 Gitee 建 private repo（建议仓名 `GRYBY-RuleConsole` 跟 GRYBY-* 系列一致，或 `GRYBY-RuleAdmin`）
2. [ ] 本地加 remote：`cd /Users/qq.huang/HGI-RuleEngine && git remote add origin <gitee-ssh-url>`
3. [ ] 首推：`git push -u origin main`

**风险等级降为中**：本地磁盘丢失 = React 前端代码 + 设计文档丢失，但核心算法 IP（JAR 部分）已安全迁到 gryby-engine。

---

## 🟣 P1 战略级 · IP 保护双平面架构（规则 DSL 化 + 加密包 + 解释器）

**战略定位**（2026-04-19 芹芹拍板必做）：
双平面架构（壳在医保局、规则在公司、加密包传输）是 HGI 商业模式根基。当前 Java 算法硬编码在字节码里 → **医保局拿到 artifact 反编译 = IP 裸奔**，"免费铺渠道 + 保险变现" 商业模式被这层漏洞兜底。

**目标**：把算法实现方式从"Java 硬编码" → "可分发的加密规则包 + 解释器"。

**架构分层**：

| 医保局侧（壳）| HGI 公司侧（IP 核心）|
|---|---|
| `RuleInterpreter` 通用解释器（解析 DSL / 调 Port 适配器 / 跑 DAG）| 规则 DSL 编译器 / DAG 优化器 / 规则权威定义 |
| 加密规则包本地解密 + 签名校验 + 授权到期机制 | 规则签发服务（密钥管理、版本分发）|
| 持数据执行，数据不出域 ✅ | 持算法 IP 和业务逻辑，源码不外泄 ✅ |

**已具备基础**：
- `cfe_feature_def.evaluation_json` / `eligibility_json` / `close_conditions_json` / `auto_actions_json` **已经是半个 DSL**（JSON 规则配置）
- `rule-engine-core/pom.xml` 已预埋 **ProGuard 混淆插件**（Demo 阶段 `skip=true`）

**待做清单**（分阶段）：

**阶段 1 · 规则 DSL 语法固化**（1-2 周）
- [ ] 总结现有 evaluation_json 已出现的所有 type（PDC_CHECK / VITAL_RANGE / ICD_DIAGNOSED / DERIVED_AND / ... ），形成正式 DSL v1 规范文档
- [ ] 版本化：DSL 每次 breaking 改动版本号 +1，规则包声明兼容的 DSL 版本
- [ ] JSON Schema 验证：发包前必跑 schema 校验

**阶段 2 · 加密包 + 签名 + 授权机制**（2-3 周）
- [ ] 密钥管理：HGI 侧 Ed25519 私钥签名 / 医保局侧公钥校验
- [ ] 对称加密：AES-GCM 加密规则包（避免被第三方截获看规则）
- [ ] 授权字段：`validUntil` / `allowedCities` / `allowedVersions`，过期或越权拒绝加载
- [ ] 发包工具：`hgi-rule-package` CLI（HGI 公司侧用）
- [ ] 解包/校验工具：内嵌 rule-engine-core 做验证

**阶段 3 · 解释器与 Java 硬编码解耦**（3-4 周）
- [ ] `RuleInterpreter` 通用解释器（medical 局可审计的公开代码）
- [ ] 把 `CfeRuleEvaluator` 里 12 种 eval type 的 switch case 改成"**读 DSL → 动态 dispatch**"
- [ ] `StratificationEngine` 分层树、`PathwayEligibilityEngine` 入组树都用 DSL 驱动
- [ ] 解释器允许对 rule-engine-core 做**代码审计**（客户信任）但**规则 DSL 加密**（IP 保护）

**阶段 4 · 反编译防护补强**（和阶段 3 并行）
- [ ] 启用 ProGuard 混淆（升级 7.4+ 支持 Java 21）
- [ ] 关键解释器类 native 方法（JNI + C 加密壳）
- [ ] License 校验：每月连 HGI 中心服务器续期；离线超 30 天进入 degraded 模式

**阶段 5 · 长期 · TEE 硬件保护**（6-12 月，看成本）
- [ ] 调研 Intel SGX / 机密计算，对比国产信创 TEE 方案
- [ ] 核心解释器放 enclave，医保局 OS 和运维也看不到

**决策依据 / 引用**：
- 芹芹 2026-04-19 拍板"好的"（对话记录）
- memory `project_rule-engine-jar-migration.md`（B 方案 JAR 迁移背景）
- memory `project_tianjin-system-positioning.md`（双平面架构战略）
- `rule-engine-core/proguard.conf`（已预埋配置）

**风险警告**：
- **时间窗 2026-2028** 与该专项**高度耦合**——没有 IP 保护机制，"免费铺渠道"商业模式不成立，锚点城市越多 IP 泄露风险越高
- 不能等到 pilot 第 5 个城市才做，**必须在第 2-3 个城市前把阶段 1-3 全部跑完**

---

## 🟡 P1 Plan B Workflow · S4+S5 产品闭环后续（中优先级）

### [x] ~~S1+S2+S3 全量完成~~（2026-04-19）
见 `~/.claude/projects/-Users-qq-huang-COPY-practice/memory/project_workflow-plan-b.md`

### [x] ~~S4 后端 Controller + API(23 端点)~~（2026-04-19）
COPY commit 链 `82430b7d`→`eb4893d6`。3 Controller × 23 端点 + 4 新 Service + 13 DTO。

### [x] ~~S5 前端 Plan 工作台(3 端 4 模块)~~（2026-04-19/20）
commit `940c2c91`(S5.1 参保人)+`82d74d71`(S5.2 医生)+`288697c0`(S5.3 admin 管理)+`9e5015c5`(S5.4 orchestrate 工具台)。~2800 行前端。见 `project_workflow-s4-s5.md`。

### [x] ~~JAR bundleCode 去重 A 方案~~（2026-04-20 gryby-engine `aca3da1`）
WorkflowArbitrator 最后加 dedupeProposalsByBundleCode,同 persona+bundleCode 合并保留 priority 最高。修 HTN_UNCONTROLLED + HTN_UNCONTROLLED AND DM_UNCONTROLLED 跨 policy 重复产 HTN_INTENSIVE。

### [x] ~~2 份操作手册~~（2026-04-20）
- `docs/workflow-admin-guide.md`(180 行 admin)`a2079474`
- `docs/家庭医生操作手册-V1.0.md`(887 行 · 18 节覆盖慢病全流程)`69d3876d`

### 🔴 [ ] EXCLUSIVE_WITHIN_DOMAIN 压制语义问题(S4+S5 实测暴露)

**现象**:同 domain(CHRONIC_CONTROL)下不同 bundleCode 会互斥。HTN+DM 都失控时,DM_INTENSIVE 被 HTN_INTENSIVE 压制,李妈妈应该同时激活 2 个 bundle 实际只激活 1 个。

**需芹芹拍板 3 选 1**:
- 选项 1:改为"同 bundleCode 互斥"(不同 bundle 不压制)
- 选项 2:V169 seed 改 domain 分拆(HTN→CHRONIC_HTN · DM→CHRONIC_DM)
- 选项 3:新增 EXCLUSIVE_WITHIN_BUNDLE_CODE 策略,保留 EXCLUSIVE_WITHIN_DOMAIN 做跨 bundle 互斥

### [ ] S4.5 close-request 审批流专项(5-6 天独立)

S4 拍板时不做,留 backlog。医生端"申请关闭 Plan" → admin 审批队列 → 审批通过触发 Plan close。需要:
- plan_close_request 新表 + 状态机(PENDING/APPROVED/REJECTED/EXPIRED)
- admin 审批 API + UI
- 通知机制(Spring Event)
- 审批通过触发 PlanLifecycleService.close + operatorId=审批 admin

### [ ] H2 迁移兼容专项 · 解锁 @SpringBootTest

`PlanBundleE2ETest` + `LtcArchiveNoConcurrencyTest` 被 feedback #38 H2 V68 parse 错误阻塞。解除路径二选一:
- (a) 修全量 H2 不兼容 migration 语法(巨大改造)
- (b) 引入 Testcontainers MySQL 替代 H2(专项 PR 级改造)

### [ ] Spring Security 无 token 改返 401

JwtAuthFilter 统一把无 token / 失效 token 返 401(符合 REST 规范),不让 Spring Security 默认走 403 access-denied 路径。目前前端临时 retry 扩到 403 兜底(commit `2b33732d`)。

### [ ] S3 遗留非阻塞项(延续)

- JAR 3 Service 补全单测(S2 追加只有各 1 smoke · 目标 ≥3 测/class)
- WorkflowBundleBridge 单测
- SUPPRESSED 跨 orchestrate 流转(S3 未做)
- MERGEABLE 合并分支(S3 未进)

---

## 🟡 P1 规则引擎 JAR 迁移 — 剩余候选（中优先级）

本次采用 B 方案：只迁纯算法，编排器留 Service。已完成：

| 已迁移到 JAR | 状态 |
|---|---|
| StratificationEngine | ✅ `0b4c1f6a` |
| CfeDagExecutor | ✅ `0b4c1f6a` |
| CfeRuleEvaluator | ✅ `023e5023` |
| PathwayAssignmentEngine 算法子集（evaluateEntryCriteria + shouldTransition） | ✅ `023e5023` |
| **rule-engine-core → gryby-engine multi-module 合并** | ✅ **`fb048b8`**（2026-04-19 W 方案）|

### [ ] P2 健康 Tab 视觉迁移（参保人端 Redesign 第 2 页）

**边界澄清（2026-04-18 芹芹澄清）**：
- 3 张器官卡（心血管/代谢/消化 + 趋势线）**只替换页面顶部的"人形图 + 右侧简介"**
- **H 分五维分析（M1 并发症/M2 住院急诊/M3_PDC 用药依从/M3_CHECK 检查依从/M4 预防筛查）保留不动**
- 器官卡本质是"视觉入口"，下钻点击可跳到具体维度页（设计细节待定）

**待做**：
- [ ] 读 HealthTab.tsx 确认人形图 + 简介区 DOM 边界
- [ ] 应用 p2-health.jsx 设计稿的 3 器官卡视觉（血压/血糖/消化）
- [ ] 保留五维 M 分区块不变
- [ ] 数据源确认：血压/血糖用真实 lab_results 或 vitals（非编造）

### [ ] P1 首页 / P3 保障 / P4 档案 视觉迁移（2026-04-18 芹芹批 P5 后续铺开）

**P5 已落**：`frontend/components/MineTab.tsx` — 靛蓝英雄 + 3 键操作条 + 圆形家人 chip + 2 格保障 grid（基本医保固定 · 商业保险动态 3 态）+ 分组小标题。commit 023e5023 之后。

**P1 / P3 / P4 待做**：
- [ ] P1 首页 `OverviewTabV2.tsx` — HGI 76 大英雄重排版（左大数字 + 右双栏说明）
- [ ] P3 保障 `GuaranteeTabV2.tsx` — 三维诊断色阶（珊瑚/金/灰） + 进度条同步
- [ ] P4 档案 `ArchiveTab.tsx` — 新增彩色 SVG 图标（动态/体检/就医） + 动态卡折叠

设计稿源文件：`/tmp/design-unpack/gryby/project/p1-home.jsx / p3-insurance.jsx / p4-records.jsx`（临时路径，重启会丢；要持久请挪到 `frontend/design-drafts/`）。

### [ ] P2 健康 Tab 视觉迁移（边界见上一节）

### 🔴 家医工作流 E2E 断点清单（2026-04-18 Phase 1+2 发现）

跨端测试范围：`li_father + li_mother`（有签约 + 真数据），以下为确认的系统性问题。

**规则文档**：`frontend/rules/12-ltc-kpi-rules.md`（b1:25 SOP / b2:30 Task / b3:20 CareGap / b4:15 Followup / b5:10 Resident，基础 100+奖扣）

**测试产物**：
- `Backlog/e2e/cross-workflow-1-audit.sh` + `cross-workflow-1-result-*.md`
- `Backlog/e2e/cross-workflow-2-execute.sh` + `cross-workflow-2-result-*.md`
- `Backlog/e2e/cross-end-interaction-matrix.md`（战略设计）

#### P0 真 BUG（代码级，下轮直接修）

- [x] ~~**KPI-EMPTY-DATA**~~（2026-04-19 Round 2 完成）：五维 KPI 引擎 ca9336fa + A3 PDC 真算 90e8aab8。doc_main 线上实测 normalized=34.6 / raw=31.1 / activeWeight=90（E 不拉低）/ weakestDimension="aOutcome"。V153-V155 migration 在 MySQL 172ms 跑完。单测 16/16 绿。A3 复用 V151 差异化阈值（硬禁区零违规）。剩 D2/E 占位留第二阶段 SMS 满意度 + 结构化字段
- [x] ~~**PATCH-RESP-ERR**~~（2026-04-18 修复 Round 1）：根因 = `RuleEngineResultApplier.applyCareGapAutoCloseResult` 期望 `closed` 字段是 `List<Map<String,String>>`，但 `ruleEngineClient.autoCloseForPersona` 实际返 Integer 计数。已加兼容：Array 按明细 / Number 记 count+warn / 其他返 0
- [x] ~~**OVERDUE-STAT-BUG**~~（2026-04-18 修复 Round 1）：根因 = `TaskReminderService:81` Scheduler 把过期 pending 改为 `status="overdue"`，但 `AdminDashboardService:58` 和 `DoctorService.getStats:67` 的 filter 只找 `pending + called`，漏了 `overdue` 状态。改为反向过滤（未完成 + dueDate 过期）
- [x] ~~**PRIORITY-TASKS-NULL**~~（2026-04-19 假阳性关闭）：根因 = `Backlog/e2e/cross-workflow-1-audit.sh:95` jq 读错字段名（`.type`/`.title` 实际是 `.taskType`/`.diseaseName+.reason`）。后端 `DoctorService.getPriorityTasks` assembler 10 字段全量 put 正确，前端 `P1_Workbench` 渲染正常。Feedback #29 教训原教旨重演（E2E 断言前必须 grep Controller/api.ts 真实 schema）。修 = audit 脚本 line 95 字段对齐
- [x] ~~**SERVICE-MONITORING-NO-DETAIL**~~（2026-04-19 Round 2 完成 + 芹芹规则拍板）：新增 `GET /admin/dashboard/service-monitoring/overdue-details`。家医侧合并两类。① 随访逾期（复用 BUG #3 规则：未完成 + dueDate 过期）② 未完结工单（**芹芹 2026-04-19 拍板**：仅 chronic/prescription/report_upload 三类；状态 pending/reviewing/PENDING_ACCEPT/IN_PROGRESS/PENDING_QC 进明细；ltc/incident/insurance_consult 本轮不展示）。字段 `agingDays`（非 daysOverdue）语义随 category 变——前端随访显示"逾期 X 天"/工单显示"已等待 X 天"，列标题"时效说明"不混口径。`ServiceDashboardPage` 底部新增可过滤明细表格（全部/随访/工单 tab + 50 条分页）。后端 mvn compile ✓ / 前端 tsc 自检 ✓。**过程教训**：Round 1 我自作主张定了 excludedTypes/terminalStatuses/daysOverdue 三处规则被芹芹当场抓回，写入 feedback_self-authorization-round2-2026-04-19.md
- [x] ~~**CLOSE-CONDITION-UNSUPPORTED**~~（2026-04-19 Round 2 D 任务完成 + 芹芹规则拍板）：`CareGapEvaluationEngine.evaluateCloseCondition` 原 default 路径把 6 种 orphan type 吞进 `log.debug` 默认不可见，其中 `LAB_RESULT_EXISTS`（V25/V44/V46/V47 共 4 迁移 12+ gap 规则）与 `LAB_PRESENT`（V128 新口径）语义相同但字段名不一致，导致 auto-close 路径对这些 gap 永远失效，影响 KPI B1/B2 分母。本轮：① dispatcher 新增 `LAB_RESULT_EXISTS` case 路由到 `evaluateLabPresent`（代码兼容）；② `evaluateLabPresent` 字段键读 metric 优先/field 回退；③ `MANUAL_CLOSE` 显式 case → debug "skipped by design"，不再误报 Unsupported；④ default 升 `log.warn` 暴露真 orphan（WORK_ORDER_DONE/DOC_UPLOADED/THRESHOLD_MET/PDC_THRESHOLD_MET）；⑤ V156 migration seed 口径一致化（`"LAB_RESULT_EXISTS"` → `"LAB_PRESENT"` + `"LAB_PRESENT","field":` → `"LAB_PRESENT","metric":` 仅对 LAB_PRESENT 紧跟的 field 生效，不误伤 FORM_FIELD_PRESENT/MED_RECORD_EXISTS）。MySQL 实测 V156 执行 11ms / 0 条旧 type / 0 条残留 field 键 / 18 条新标准形式 / auto-close 23 条 gap 遍历日志零 LAB_RESULT_EXISTS warn。**MED_RECORD_EXISTS 本轮不动**（数据源/口径未定，避免错误 auto-close，芹芹明示）

#### P1 数据前提 / 历史遗留

- [x] ~~**PW-STROKE-OVER-ENROLLMENT**~~（2026-04-19 Round 2 B 任务 · Phase 1+2 完成）：根因 = JAR `PathwayEligibilityEngine.evaluateEntryCriteria` 不识别 PW_STROKE seed 的 `any_of` schema，fall-through `return true`（#31 铁律违反，和 V49 era 同源）。**修法**（芹芹 2026-04-19 拍板 v1.0 标签规范 `frontend/rules/19-tag-dictionary-3h-v1.md`）：① JAR 全量支持 v1.0 schema（any_of/all_of/not + requires_cfe/requires_any_cfe/requires_all_cfe + requires_strat_tag/requires_any_strat_tag/requires_all_strat_tag + requires_layer + legacy requires/entryLayers）；② fail-closed 默认：未识别 schema / 无条件 leaf → return false；③ STROKE 家族 legacy alias 内置归一化（STROKE↔DX_STROKE / V05_stroke_rehab↔EP_STROKE_REHAB 等 8 对）；④ 方法签名加 `Set<String> activeStratTags`；⑤ `OrchestrationContext.stratificationTags()` 暴露 tags。**Phase 2 轻量版**：⑥ `TagDictionary` 字典常量 + ⑦ `PathwayDictionaryValidator` 启动时扫 9 pathway_def 警告未识别引用。**实测**：7 过入组 persona（bf01_wu/bf01_zhao/bf01_zhou/chen_lipid/liu_h3/zhao_ascvd/li_mother）全部 EXITED + `exit_reason=CRITERIA_NO_LONGER_MET`，li_father 通过 legacy alias STROKE→DX_STROKE 维持 ACTIVE。启动校验输出 7 unknown_strat_tag（PW_CANCER/PW_LTC，本轮 scope 外）+ 1 legacy alias 迁移建议（PW_STROKE V05_stroke_rehab）。Phase 3-5（新 CFE features / 新 Pathway seed / Workflow bundles）待下轮
- [x] ~~**PERSONA-NOT-SIGNED**~~（2026-04-19 Round 2 B 任务完成）：V157 migration 把 6 人（bf01_wu/bf01_zhao/bf01_zhou/chen_lipid/liu_h3/zhao_ascvd）的 `health_profiles.doctor_key` 统一设为 `doc_main`（DEMO-ONLY 口径，非生产分诊策略）。doc_main 签约 39→45，demo 场景容量可接受。本轮不补 `med_contracts`（避免引入 contract_date/team_name/insurance_type 等业务字段决策）。V157 在 MySQL 执行 7ms
- [x] ~~**CFE-PHASE-3b.1**~~（2026-04-19 Round 2 Phase 3b.1 完成 · 芹芹 A+D+F 拍板）：v1.0 §2.1-§2.2 组合/身份 CFE 新增 4 个（V158 在 MySQL 执行 9ms）。① `LIPID_PRESENT` = COMPOSITE_OR alias of DYSLIPIDEMIA_CONFIRMED（canonical 名字立住，legacy 兼容）；② `H2_3H_PRESENT` = COMPOSITE_COUNT(minCount=2, features=[HTN, DM, LIPID_PRESENT])；③ `H3_PRESENT` = COMPOSITE_COUNT(minCount=3, features=[HTN, DM, LIPID_PRESENT])；④ `MULTI_CHRONIC_PRESENT` = COMPOSITE_OR transitional alias of MULTIMORBIDITY_HIGH（seed 里带注释可能收窄到 3H 专属）。不涉业务阈值/ICD/数据源决策。实测 liu_h3(三高齐全)=H3 TRUE / li_mother(HTN+DM)=H2_3H TRUE H3 FALSE / alias 和 canonical 语义对齐。Phase 3b.2-3b.6 按批拍板继续（MI/STROKE/PAD 等 ICD 范围 + DKD/EGFR_LOW 等 LAB 阈值 + PDC 分 domain 等 ≥16 CFE）
- [x] ~~**CFE-PHASE-3b.5 · BP 近期记录**~~（2026-04-19 完成 · 芹芹 `A=30/B=30/C=C-1/D=D-1 无数据 FALSE/E=E-1 独立/F=opt-1` 逐项拍板）：3b.* 系列最后一条轻量 CFE 收官。**JAR 侧**(gryby-engine `rule-engine-core`):新增 `VITAL_PRESENT` evaluator(15→16 eval type),参数 schema `{"metric":"blood_pressure","windowDays":30,"confidence":"HIGH"}`,语义 `vitalsOfType(metric, windowDays).isEmpty()` 取反即 TRUE;**无记录→FALSE 不给 UNKNOWN**(芹芹原话:"这是'是否存在近期记录'的 feature,不是'算不算得出来',有记录=TRUE/没记录=FALSE;UNKNOWN 会让下游 KPI/Pathway/Gap 难解释");与 `LAB_PRESENT` 语义对称。**V163 migration**(MySQL 7ms):1 条 cfe_feature_def `BP_RECENT_30D` = ATOMIC + CLINICAL_STATE + VITAL_PRESENT + 不 AND HTN_PRESENT(**事实与业务分离**:有没有 BP 记录 = 事实,谁应该监测 BP = 业务,不在 feature 层混);review_days=30=windowDays。**metric 取值 `blood_pressure` 单一**(不拆 systolic/diastolic;DataAdapter 单条 BP 记录同时带 value1+value2;lab_results 的 systolic_bp 已被 bridgeLabToVital 桥成 blood_pressure vital,自动统一 消费)。**TRUE 路径 5 + FALSE 路径 3 自然分布**(opt-1 不补 seed):TRUE(li_father/li_mother/bf01_zhou/liu_h3/zhao_ascvd 30 天内有 BP 数据,后 3 人经 bridge) / FALSE(bf01_wu/bf01_zhao/chen_lipid 无 BP 数据)。99-matrix **PASS=8/8 FAIL=0 连续 4 轮全绿**;8 新断言全绿。**feedback #42 生效**:按先 `mvn install -pl rule-engine-core -am` 再 `mvn clean install -DskipTests` COPY 全量,一次启动成功(对比 3b.4 的 3 次 NoClassDefFoundError)
- [x] ~~**CFE-PHASE-3b.4 · 急性事件类**~~（2026-04-19 完成 · 芹芹 `windowDays+ICD+独立+不过滤 visit_type+opt-1` 拍板）：急性事件类 3 条 CFE feature 新增,TRUE 路径由现有 seed 自然命中。**JAR 侧**（gryby-engine `rule-engine-core`）：新增 `EVENT_DIAGNOSIS_WITHIN_DAYS` evaluator(14→15 eval type)；参数 schema `{icdPrefixes[], windowDays, visitTypes[]?, confidence?}`,语义"窗口内 visitCountByIcdPrefix>0 即 TRUE",区别于 `CHRONIC_DISEASE_CHECK` 的 2+1 确诊口径;visitTypes 默认 null 不过滤(任何就诊类型都算),支持未来传 `["inpatient","emergency"]` 严格口径。**V162 migration**（MySQL 10ms）:3 条 cfe_feature_def,全 ATOMIC+CLINICAL_STATE+EVENT_DIAGNOSIS_WITHIN_DAYS,**不 AND DM_PRESENT**(ICD 本身已 encode 临床含义如 E11.621 / E11.64 / I21)：`DIABETIC_FOOT_PRESENT`(E*.621 窗口 365 / review 365 病史身份) / `HYPOGLYCEMIA_EVENT_180D`(E16.2+E*.64 窗口 180 / review 180,**删除草案 E16.A** 中国 ICD-10 GB/T 14396-2016 不认) / `ACUTE_CV_EVENT_180D`(I21/I22/I20.0/I24/I60-I64/G45 窗口 180,含 G45 TIA 与 STROKE_HISTORY 不冲突 — STROKE_HISTORY 不含 G45,此处含 = 事件窗口才纳入 TIA 作近期急性事件信号)。**TRUE 路径实测**:li_father `ACUTE_CV_EVENT_180D=TRUE`(V129 I63 就诊记录在 180 天窗口内自动命中),另 2 feature 在所有 persona 全 FALSE(无 ICD 命中) —— opt-1 保守策略,正向 seed 不堆 li_mother 画像,evaluator 逻辑对称 TRUE 路径由 ACUTE_CV 代表验证。99-matrix PASS=8/8 FAIL=0(连续 2 轮全绿);expected_profiles 24 个新断言落地。**遗留过程血泪 feedback #42**:mvn install -pl rule-engine-core -am 后,COPY 侧 spring-boot:run 启动 3 次 NoClassDefFoundError `LocalEngineBridge`,单独 `mvn install -pl shared-domain` 不够,必须 `mvn clean install -DskipTests` 全量清重建 reactor target/classes 才恢复。**本轮不做**:`INSULIN_STARTED_90D` 继续跳过(待结构化 medication 明细表含启用日期)
- [x] ~~**CFE-PHASE-3b.3+3b.5 · LIS/CFE 数据流专项**~~（2026-04-19 完成 · 芹芹 `B+d1+option-3+(ii)` 拍板）：LIS 数据通路打通 + 6 条 CFE feature 落地。**JAR 侧**（gryby-engine `rule-engine-core`）：① 新增 `LabResultDto` record(5 字段) ② `ResidentClinicalDataDto` 加 `labResults` 字段 + 两个新访问器(`hasLabInWindow` / `latestLabValue`,删除 dead code 旧 `latestLabValue(icdPrefix)`) ③ `CfeRuleEvaluator` 加 `LAB_PRESENT` + `LAB_VALUE` 两个 case + private 方法(12→14 eval type)；`LAB_VALUE` 窗口内无数据 → unknown(INSUFFICIENT) 符合 #31 fail-closed。**COPY 侧**：④ `CfeDataAdapter.load()` 从 `LabResultRepository.findAll()` 过滤 `personaKey+status=ACTIVE` 塞进 DTO ⑤ `ResidentClinicalData` record 加 `labResults` 字段(删除 dead code 旧 `latestLabValue`) ⑥ bridge `CfeRuleEvaluator.toDataDto` 加 LabResultDto 映射。**V160 migration**（MySQL 48ms）：6 条 `lab_results` seed（li_father: hba1c 5.6%/uacr 15/egfr 78;li_mother: ldl 2.4/uacr **45 故意异常**/egfr 82）+ 6 条 `cfe_feature_def`:`HBA1C_RECENT_90D`(LAB_PRESENT windowDays=90) / `LDL_RECENT_180D`(LAB_PRESENT 180) / `ALBUMINURIA_PRESENT`(LAB_VALUE uacr≥30 KDIGO 2024) / `EGFR_LOW`(LAB_VALUE egfr<60) / `DKD_LAB_RISK`(COMPOSITE_OR[ALBUMINURIA,EGFR_LOW,CKD]) / `DKD_PRESENT`(DERIVED_AND[DM_PRESENT,DKD_LAB_RISK]+ALWAYS_TRUE)。**DKD 正向闭环实测 ✅**:li_mother `ALBUMINURIA_PRESENT=TRUE → DKD_LAB_RISK=TRUE → DKD_PRESENT=TRUE`(DM_PRESENT=TRUE 传导);li_father 6 feature 全符合预期(HBA1C/LDL=TRUE,阈值/DKD=FALSE)。expected_profiles 12 新断言全绿(99-matrix PASS=7/8,唯一 FAIL li_father gap_count=28>15 pre-existing)。**遗留**:3b.4 急性事件类(`EVENT_DIAGNOSIS_WITHIN_DAYS` evaluator) + 3b.5 BP_RECENT_30D(`VITAL_PRESENT` evaluator) + 3b.6 PDC 8 条(medication bucket/ATC 字段落位) + 其他 6 persona 真实 LIS 数据接入后补断言
- [x] ~~**CFE-PHASE-3b.2**~~（2026-04-19 Round 2 Phase 3b.2 完成 · 芹芹 `b+CLINICAL_STATE` 拍板）：v1.0 §2.3 心脑血管病史类 CFE 新增 3 个（V159）。① `MI_HISTORY` = 独立 `CHRONIC_DISEASE_CHECK`（ICD `I21/I22/I25.2`，排除 `I20/I25.1` 归 CHD_PRESENT 职责）；② `STROKE_HISTORY` = `COMPOSITE_OR([CBVD_PRESENT])` alias（ICD 范围与 V127 CBVD_PRESENT 完全重合 → 避免重复原子规则，保留 canonical 名字供下游 tag/pathway 引用；未来可改本条 evaluation_json 窄化）；③ `PAD_PRESENT` = 独立 `CHRONIC_DISEASE_CHECK`（ICD `I70.2/I73.8/I73.9/E08.51-E13.51`，排除 `I73.0(Raynaud)/I73.1(Buerger)/I74.*(急性栓塞)` v1 保守不混入动脉粥样硬化性 PAD）。semantic_role 全 `CLINICAL_STATE` 沿用 V149 PCI_CABG_HISTORY / CANCER_DIAGNOSIS_HISTORY 先例（既往事件/临床状态，非基础慢病身份）；review_days 全 365。zero evaluator 改动（100% 复用现有 `CHRONIC_DISEASE_CHECK` + `COMPOSITE_OR`）。`expected_profiles.json` 8 persona 断言同步补齐：li_father `STROKE_HISTORY=TRUE`(经 CBVD_PRESENT 传导，V129 I63+I69 各 1 住院满足 2+1) + MI/PAD=FALSE；其余 7 persona(li_mother/bf01_zhou/bf01_wu/bf01_zhao/chen_lipid/liu_h3/zhao_ascvd) 三个全 FALSE。**下轮待办**：3b.3（DKD/EGFR_LOW/ALBUMINURIA）+ 3b.5（HBA1C/LDL/BP RECENT）并入 **LIS/CFE 数据流专项**（需新增 `LAB_PRESENT`/`LAB_VALUE` evaluator + `CfeDataAdapter.labsOfMetricCode` + `ResidentClinicalDataDto.labResults` 字段；不为了快用 VITAL_RANGE 伪装 present 语义）；3b.4 `DIABETIC_FOOT_PRESENT/HYPOGLYCEMIA_EVENT_180D/ACUTE_CV_EVENT_180D` 待 `EVENT_DIAGNOSIS_WITHIN_DAYS` evaluator 建成 + `INSULIN_STARTED_90D` 待结构化 medication 明细表；3b.6 PDC 8 条待 medication bucket/ATC 字段落位（当前 `MedicationRecord` 只有 icd_code+pdc_ratio，无药品分类）
- [ ] **NAME-INCONSISTENCY**：`li_mother` 在 `/doctor/residents` 里叫"王X"，在 `/doctor/patients/li_mother` 里叫"王兰"。多 seed 源命名混乱

#### P2 E2E 覆盖增量（下轮做）

- [ ] 扩测到其他 6 persona（需先补签约）
- [ ] 补测转诊 V2.2 / vital 录入触发 CFE 重算 / 胰岛素用药录入 API 链路
- [ ] Round C (体验) 层：消息文案对 persona 适当性

**现象**：李大爷切换到"我的" Tab，"我的保障"商保区显示"暂无"；但 mock 里 `li_father` 应有 `SH_YINBAO 专病防治险` held:true。

**排查方向**：
- [ ] 后端 `/policies/li_father` 真实返回值（可能 seed 没这条）
- [ ] `PolicyProductSeeder` / `V*__policies*.sql` 有无上海版本的 `SH_YINBAO` 对 `li_father` 的持有记录
- [ ] Mock fallback 路径是否被触发（前端 `api.ts` fallback 逻辑）

**优先级低**：视觉不受影响，纯数据层。下轮 backend seed 审计时一并修。

### [ ] CareGapEvaluationEngine 迁移评估

**背景**：本次因时间和风险未评估。位于 `backend/.../domain/orchestration/caregap/CareGapEvaluationEngine.java`。

**待做**：
1. [ ] 读该类代码评估编排器 vs 算法比例（类似 PathwayAssignmentEngine）
2. [ ] 如存在纯算法子集（如 gap eligibility / scheduleMode 计算 / tier 判定），抽到 JAR
3. [ ] 编排壳（@Transactional + CareGapPort）保留在 COPY-practice

**风险点（feedback #36 硬禁区）**：
- 25 条 CareGap 规则涉及临床阈值 / ScheduleMode 枚举 / GapType 枚举
- 必须 1:1 搬运，修改前 per-rule 向芹芹确认
- 参考规则文档 `frontend/rules/08-caregap-engine.md`

**预估**：2-3 小时（类似本次规模）。

### [ ] ResidentEngineOrchestrationService 内部算法抽取

**背景**：commit message 0b4c1f6a 预告迁移此类，但该类是 5 阶段 pipeline 纯编排器（1096 行），按 B 方案不整迁。但中间可能有可抽算法子集。

**待做**：
1. [ ] 扫该类识别纯算法函数（无 JPA / 无 Transaction / 无 Event 发布）
2. [ ] 如有，按 Pathway 子集迁移模式抽到 JAR

**优先级低**：除非发现明显大块算法，否则维持 Service 现状。

### [ ] PathwayAssignmentEngine 的 primary pathway 计算逻辑

**背景**：本次只迁 `evaluateEntryCriteria` + `shouldTransition`。编排器里 `primaryPathway` 按 priority 排序选择的逻辑（~10 行）也是纯算法，可选迁。

**优先级低**：10 行代码不值单独一轮迁移，待和 CareGap 批次一起做。

---

## 🟢 P2 架构长期 backlog（来自历届 Sprint）

### 规则引擎生态

- [ ] **双轴分层模型（P7）完整落地** — 规则文档/schema/CareGap/UI 4 处改造（2026-04-17 芹芹拍板后暂用 L3/L4 + LTC_ELIGIBLE tag 临时表达）。记忆：`project_dual-axis-stratification-model.md`
- [ ] **PDC CMS/PQA 分桶重构** — CfeDataAdapter 当前实现违反 CMS/PQA 标准（多药合并取平均）。记忆：`project_pdc-cms-standard-pending.md`
- [ ] **新 P 分引擎** — 当前 P 分算法有已知缺口，待重写
- [ ] **auto-close 状态机** — CareGap 自动关闭流转
- [ ] **CFE 扩展读 claims 表** — 当前只读 lab_results，claims 数据未接入
- [ ] **orchestration 审计剩余 295 行** — S52 波 2 第二轮做到 805/1096 ≈ 73%，剩 CfeDagExecutor+CareGapEng+PathwayEng+Bridge

### Episode Flag 体系

- [ ] **V126 的 17 个 EP_* Episode Flag 填充** — 当前 StratificationEngine 未填 `episodeFlags`，导致 Pathway 的 `requires_strat_tag` 走保守返 false 分支。详见 PathwayEligibilityEngine 注释。

### 外部依赖等待

- [ ] 医保局 Q1-Q7 回复
- [ ] 等保差距分析
- [ ] 脱敏样例
- [ ] SSL 证书
- [ ] 真实环境分配

### 管理端遗留 C 类 bug

- [ ] M-24
- [ ] M-31

---

## 📝 关联文档入口

- `Backlog/go-live-master-checklist.md` — 上线总台账
- `Backlog/go-live-gate-snapshot.md` — S49 Go-Live Gate 快照
- `Backlog/four-layer-audit.md` v7 — 跨 S31~S49 四层审计
- `Backlog/brainstorm-decisions.md` — 系统底座 6 原则
- `Backlog/pending-triggers.md` — 待外部信号恢复任务（含 S53 专家摘要 P2+）

---

## 已完成归档

> 完成后挪到下面，保留历史可追溯

- ✅ 2026-04-19 **GRYBY-RuleConsole Gitee 仓建立 + HGI-RuleEngine 首推**：新建 private repo `qinqin26/gryby-rule-console`，13 commit 首推 `[new branch] main -> main`，track origin/main。
- ✅ 2026-04-19 **W 方案 · rule-engine-core 搬入 gryby-engine**：gryby-engine `fb048b8` +1733 / 41 files（5 模块 multi-module 编译全绿）+ HGI-RuleEngine `5ac2657` -1749 清夹塞。artifact `com.hgi:hgi-rule-engine-core:1.0.0` 坐标未变，COPY-practice 依赖零感知。HGI-RuleEngine 仓回归纯 React 治理工具定位。
- ✅ 2026-04-19 **Round 2 批 2b · A3 PDC 真算**（COPY-practice `90e8aab8`）：消费 V151 差异化阈值 feature MED_ADHERENCE_GOOD.truth_state。doc_main A3 0.00→0.50 / raw 28.9→31.1 / normalized 32.1→34.6。硬禁区零违规。改 30 行无需新 Entity。
- ✅ 2026-04-19 **Round 2 · 家医 KPI 五维引擎**（COPY-practice `ca9336fa`）：V153-V155 migration MySQL 172ms 全绿 / 10 子项 + 5 维大项 enum + Scheduler（月初 02:00）+ 归一化（E 不进分母）。16/16 单测 PASS。线上 3 家医 kpi_scores 写入 / doc_main weakestDimension="aOutcome" 正确识别检查完成 3% 弱项 + 逾期 0% 双弱项。
- ✅ 2026-04-18 S52 波 3：CfeRuleEvaluator + Pathway 算法子集迁移到 JAR（commit `023e5023` / `ed51986`，E2E PASS=8/8）
- ✅ 2026-04-18 S52 波 3：StratificationEngine + CfeDagExecutor 迁移到 JAR（commit `0b4c1f6a`）
- ⏳ 2026-04-18 参保人端 P5 "我的" Tab 视觉重制（pending 浏览器验证确认）
