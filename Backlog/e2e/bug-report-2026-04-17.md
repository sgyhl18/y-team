# E2E 测试 BUG 清单 — 2026-04-17

> 测试方法：`Backlog/e2e/01-li-father-lifecycle.sh`（30 步）+ `02-li-mother-lifecycle.sh`（25 步），H2 profile，curl + jq + bash
> 断言基线：`Backlog/e2e/rules_ledger.json`
> BUG 原始日志：`Backlog/e2e/bug-log-li-father-20260417-083333.csv` + `bug-log-li-mother-20260417-083336.csv`
> 运行 commit：`13e7e7d5`（main）

## 总览

| 脚本 | 总步骤 | PASS | FAIL | P0 | P1 | P2 |
|---|---|---|---|---|---|---|
| 01 李大爷（li_father） | 30 | 14 | 16 | 5 | 10 | 1 |
| 02 王大妈（li_mother） | 25 | 10 | 15 | 4 | 10 | 1 |
| **去重合并后总数** | **55** | **24** | **23 unique** | **5** | **15** | **3** |

### 关键外层结论

1. **规则执行引擎缺口定量验证**（呼应 MEMORY 里 `project_rule-engine-gap.md`）：
   - `score-explain.populationLayer = null` — 人群分层未持久化
   - `score-explain.pBreakdown = null` — P 分细项（灾难性概率 / F / fP）未生成
   - CareGap `eligible_gaps` 无 persona filter — 所有人看到全库 52 条 gap，跨病种污染
   - CareGap 状态机无跨业务线 auto-close — Stroke/HbA1c gap 永远 DUE
2. **家医端核心动作 HTTP 500**：`/doctor/care-gaps`、`/doctor/crossend/referrals`、`/doctor/crossend/followup/dispatch` 都 500 — 家医端链路从入口就断了
3. **接口命名约定混乱**：参保人端 `/health/{key}/overview|guarantee|profile|referrals|messages|ltc-care-plan|insurance-recommendations` 全 404 — 前端 Mock/api.ts 里定义的接口很多后端没实现，或者路径不对

---

## P0 阻塞（修复优先级最高）

### BUG-01: CareGap persona filter 完全缺失
- **现象**：`POST /admin/caregap/{key}/evaluate` 返回 52 条 gap，不过滤 persona 病种
  - 李大爷（脑卒中+高血压）看到 AF_ANNUAL_REVIEW / ASTHMA_POST_ED_FOLLOWUP / ASCVD_ANTIPLATELET_REVIEW
  - 王大妈（DM+高血压）看到 CANCER / DIALYSIS 等
- **脚本**：01 Step 4 + 02 Step 4
- **期望**：只返回与 persona 当前疾病诊断匹配的 gap（匹配 `chronic_diseases` 表）
- **根因初判**：`CareGapEvaluationService` 没有按 persona 的 ICD/疾病标签做 eligibility 过滤，直接吐 `care_gap_instances` 全表
- **修复建议**：在 evaluate 里加入 persona disease lookup → 过滤 `gap_code` 是否命中该 persona 的 disease_category

### BUG-02: /doctor/care-gaps HTTP 500
- **现象**：两脚本 Phase B Step 6 均触发 `HTTP 500 Internal Server Error`
- **期望**：2xx + 返回家医签约患者的 CareGap 汇总
- **脚本**：01 Step 6 / 02 Step 6 / 02 Step 10
- **修复建议**：看 `DoctorController.java` line 253 `@GetMapping("/care-gaps")` 的 service，抓 exception（看 `/tmp/hgi_backend.log` requestId）

### BUG-03: /doctor/crossend/referrals 和 /doctor/crossend/followup/dispatch HTTP 500
- **现象**：家医创建转诊、下医嘱都返 500
- **影响**：Phase B/C/D 链路全断（次生 BUG-04）
- **脚本**：01 Step 7 / 02 Step 7 / 02 Step 15
- **修复建议**：查 `DoctorCrossEndController` + 对应 service

### BUG-04（次生）: REFERRAL_ID / VISIT_ID 无法获取，跨阶段依赖断裂
- **现象**：Step 7 拿不到 referralId → Step 8-14 全跳过；Step 19 拿不到 visitId → Step 21-26 全跳过
- **根因**：BUG-03 + BUG-05 的连锁反应
- **修复顺序**：修完 BUG-01/02/03 后此 BUG 自动消除

### BUG-05: /admin/hgi/{key}/stratify 端点 404（脚本注释里已记）
- **现象**：planning 文档里的 stratify 端点在 HgiController 里 grep 到了但 curl 404
- **临时绕过**：脚本改走 `/admin/hgi/{key}/recalculate`
- **修复建议**：确认 HgiController RequestMapping 前缀 / 路径

---

## P1 功能缺陷

### BUG-06: score-explain.populationLayer 持续 null
- **现象**：pipeline run-full 跑完、hgi/recalculate 跑完，`GET /health/{key}/score-explain` 里 `populationLayer` 还是 null
- **期望**：li_father = "L3"，li_mother = "L2"（按 ledger 基线）
- **影响**：L0~L5 分层下游的 Pathway/CareGap/LTC 触发全部失去依据
- **脚本**：01 Step 3 / 02 Step 3 / 01 Step 30 / 02 Step 25
- **根因**：`StratificationService.stratify()` 的结果没持久化到 `hgi_scores.layer_code` 或 `persona_snapshot.population_layer`

### BUG-07: score-explain.pBreakdown 持续 null
- **现象**：totalScore=50/70 能算出，但 P 分构成（f 灾难性概率 / F 系数 / fP 总保障分）全丢
- **脚本**：01 Step 2 附加断言 / 01 Step 30 / 02 Step 25
- **修复建议**：`HgiCalculatorService` 里 P 分计算结果要写回 snapshot 对象 ,当前只写了 totalScore

### BUG-08: 参保人端主要接口 404
- **404 端点清单**：
  - `/health/{key}/overview` — 健康 Tab 主页
  - `/health/{key}/guarantee` — 保障 Tab P 分页
  - `/health/{key}/profile` — 参保人档案
  - `/health/{key}/referrals` — 转诊记录
  - `/health/{key}/messages` — 消息中心（Step 11 返 `{data:[]}` 也算 bug，本应含转诊通知）
  - `/health/{key}/ltc-care-plan` — 长护计划
  - `/health/{key}/insurance-recommendations` — 保障推荐
- **修复建议**：对齐 `HealthController.java` 真实 @GetMapping 清单，逐一确认是换路径还是未实现

### BUG-09: 管理端接口 404
- **404 端点清单**：
  - `/admin/overview/{key}` — 总览（HgiController 有但可能前缀错）
  - `/admin/guarantee/{key}` — 保障
  - `/admin/ltc/dispatch/generate` — 长护派单生成
- **脚本**：01 Step 18 / 02 Step 20 / 02 Step 21

### BUG-10: CareGap 跨业务线 auto-close 未实现
- **现象**：Phase E 照护师完成服务 + Phase C/D 专科化验回传，但 `evaluate` 里 STROKE / HBA1C 相关 gap 依然全 DUE（01: DUE=51 OVERDUE=1；02: DM/HTN 全 26 DUE）
- **期望**：照护师关 gap → Stroke_FU CLOSED；化验结果 <7% → DM_HBA1C_Q3 CLOSED
- **脚本**：01 Step 26 / 02 Step 24
- **根因**：rule-engine bridge `LocalEngineBridge.closeGapOnEventXxx(...)` 28 方法全 throw（已在 MEMORY 里标红）

### BUG-11: li_father 参保人账号登录失败
- **现象**：`13800138011 / demo123` → HTTP 400 "手机号或密码错误"
- **但** `13800138000 / demo123`（li_main）登录成功，同为 demo123 默认密码
- **影响**：参保人端 E2E 无法真正切换角色
- **修复建议**：比对 `users` 表里 `user_key=li_father` 的 phone 字段；UserSeeder 是否跳过了该 persona 的 seed

### BUG-12: CareGap must_contain 缺失（02 Step 4）
- **现象**：ledger 基线要求 li_mother 必含 `DM_LDL_STANDARD`，实际 evaluate 返回不含
- **脚本**：02 Step 4
- **注**：可能是 BUG-01 的副作用（evaluate 吐的是全库，LDL_STANDARD 可能用了别的 code 名），需要对 LDL 类 gap 做 grep 确认

### BUG-13: doctor tasks/priority 不含 HbA1c 任务
- **现象**：Step 8 下完 HbA1c 医嘱，tasks/priority 返回的任务里没有 HbA1c 关键词
- **脚本**：02 Step 8
- **根因**：BUG-03（dispatch 500）导致医嘱根本没写入，tasks 也就没生成

---

## P2 体验/边界

### BUG-14: caregiver/me monthly score 为空
- **现象**：Step 27 查 `/caregiver/me` 返 2xx，但 monthly score 字段为空
- **脚本**：01 Step 27
- **次生**：BUG-03/04 导致没有真实 visit，KPI 自然也没数据

### BUG-15: 购险接口路径不对
- **现象**：`POST /admin/{personaKey}/{productCode}` 404
- **脚本**：02 Step 22
- **修复建议**：查真实购险 API 路径

---

## PASS 清单（已 work 的功能）

- ✅ pipeline run-full（2xx）
- ✅ score-explain.riskLevel（R3/R2 正确）
- ✅ score-explain.totalScore（50/70 都是合理值）
- ✅ CareGap evaluate 命中 `HTN_BP_MEAS_Q3` / `DM_HBA1C_Q3`（虽然夹杂无关 gap）
- ✅ Pathway `PW_STROKE` / `PW_DM` / `PW_HTN` 自动 assign
- ✅ 长护风险评估全链（risk-assessment create/query/history，3/3 通过）
- ✅ /health/{key}/radar
- ✅ /doctor/kpi/scores + /doctor/tasks/stats HTTP 2xx
- ✅ /admin/referral-center/workqueue（但没 referral 数据，因 BUG-03）

---

## 修复优先级建议

**第一波（解决核心链路 500）** — 约 1-2 天
1. BUG-02 `/doctor/care-gaps` 500 查日志 + 修
2. BUG-03 `/doctor/crossend/referrals` + `/followup/dispatch` 500 查日志 + 修
3. BUG-11 li_father 登录失败（DB query 确认）

**第二波（解决规则引擎持久化）** — 约 2-3 天
4. BUG-01 CareGap persona filter（业务规则 → 需芹芹确认过滤逻辑，feedback #25）
5. BUG-06 populationLayer 持久化
6. BUG-07 pBreakdown 持久化
7. BUG-10 auto-close 接通（涉及 `LocalEngineBridge`，规则执行引擎缺口大头）

**第三波（补齐 404 接口）** — 约 1 天
8. BUG-08/09 接口命名对齐（和前端 Mock 联合核对）
9. BUG-15 购险路径

**不做（本轮）**：
- BUG-04（次生自消）
- BUG-14（次生自消）
- BUG-05（已绕过）

---

## 规则执行引擎缺口 — 定量观察

本轮测试首次把 MEMORY 里标红的 `project_rule-engine-gap.md` **从"设计猜测"变成"可测量 BUG"**：

| 指标 | 设计规格 | 实测 | 差距 |
|---|---|---|---|
| populationLayer 持久化 | L0~L5 按 CFE 规则输出 | null | **完全未跑** |
| pBreakdown.f/F/fP | P 分三维诊断 | null | **完全未跑** |
| CareGap persona filter | 按 ICD 匹配 | 无过滤 | **逻辑缺失** |
| CareGap auto-close | 跨业务线 event → close | 全 DUE | **状态机没接** |
| EpisodeFlag 触发 | 17 EP（V126 seed） | 未测 | 暂未覆盖 |
| Stratification 5 轨 | main/audience/disease/episode/access | 未测 | 仅测了 main 轨 |

下一轮 E2E 扩展建议：新增 Phase A' 专测五轨并行 + EpisodeFlag 触发，覆盖更多规则执行路径。
