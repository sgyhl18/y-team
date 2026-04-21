# E2E 03 — 王大妈 T2DM 用药升级胰岛素 · 半年随访全链路

> **模式**：Mixed (A Algorithm + B Feature + C Experience) 手动 checklist
> **Persona**：`li_mother` 王大妈 74 岁 · 居民医保 · L3 慢病控制差 · DM+HTN
> **场景**：T0 今天医生给王大妈加开胰岛素（原来只吃口服药），理论上是病情恶化信号。系统要链路响应：CFE 识别 → H 分变化 → 管理端识别 → 派任务给家医 + CareGap → 参保人提醒 → 家医半年随访
> **出口标准**：每条标 `✅ PASS` / `🐛 BUG` / `❓ GAP`（系统未实现）/ `⚪ SKIP`

---

## Baseline 预检（动工前确认当前状态）

**前置**：Backend 在跑（localhost:8080），前端 `http://localhost:3000/` 三端可访问

### B-1 管理端 baseline 快照
- [ ] 进管理端 `http://localhost:3000/admin.html`（13900139000 / admin123）
- [ ] 切到"王大妈"visit → 健康画像
- [ ] **预期**：L3 慢病控制差 / R2 / HGI≈47 / H≈70 / P≈74
- [ ] **记录**：实际 L=___ R=___ HGI=___ H=___ P=___

### B-2 CareGap baseline
- [ ] 管理端 → CareGap 页 → 过滤 li_mother
- [ ] **预期**：21 条 active gap，含 `DM_HBA1C_Q3` / `DM_LDL_CTRL` / `HTN_BP_MEAS_Q3` / `DM_EYE_EXAM` / `DM_FOOT_EXAM`
- [ ] **记录 baseline gap 数**：___

### B-3 用药列表 baseline
- [ ] 管理端 / 家医端 / 参保人端任一，查王大妈现有用药记录
- [ ] **预期**：只有口服降糖药（metformin 类），**没有 insulin**
- [ ] **记录当前药物清单**：___

---

## T0 · 今日：录入胰岛素开药事件

### 关键问题：**入口在哪？**
系统目前的"用药记录"可能有以下来源：
1. `medication_records` 表 seed（非运行时）
2. 家医端"开药"表单（可能存在）
3. 管理端"诊疗事件"录入（可能存在）
4. 后端 API 直接 POST（测试用）

### T0-1 识别胰岛素录入入口
- [ ] 家医端 `http://localhost:3000/doctor.html` 登录（若有）→ 找王大妈 → 看有无"开具处方/新增用药"按钮
- [ ] **记录**：入口路径 = ___，或标 `❓ GAP` 无入口
- [ ] 如无 UI 入口，走后端兜底：
  ```
  POST /api/v1/doctor/li_mother/medications
  { "icdCode": "E11", "drugName": "甘精胰岛素", "drugType": "insulin",
    "dosage": "...", "startDate": "2026-04-18", "pdcRatio": 1.0 }
  ```
  （**注意**：字段名是猜的，需 grep Controller 核对真实 schema）

### T0-2 胰岛素录入完成验证
- [ ] 刷新 li_mother 用药列表 → 应看到新加的"胰岛素"条目
- [ ] 如用药类型字段未区分 insulin vs 口服，标 `❓ GAP drug_type 枚举未区分`

---

## T+D 一日内：系统识别（A 算法 + B 功能）

### T+D-1 CFE 重算触发
- [ ] 管理端 → 运行 pipeline：`POST /admin/pipeline/li_mother/run-full`（或管理端页面按钮"重新计算"）
- [ ] 预期：不报错，返回 5 阶段 SUCCESS

### T+D-2 CFE feature truthState 核对（Mode A）
- [ ] 管理端 → CFE features 详情 / 或 `GET /admin/cfe/li_mother/results`
- [ ] **重点看这些 feature 是否符合预期**：

| Feature Code | 升胰岛素前 | 升胰岛素后预期 | 实际 | 判定 |
|---|---|---|---|---|
| DM_PRESENT | TRUE | TRUE（不变） | ___ | ___ |
| DM_SUBOPTIMAL | TRUE | TRUE（可能） | ___ | ___ |
| DM_UNCONTROLLED | TRUE | TRUE（已是） | ___ | ___ |
| **DM_ON_INSULIN**（新） | FALSE/不存在 | **TRUE** 或 `❓ GAP feature 未定义` | ___ | ___ |
| DM_HYPO_RISK_ACTIVE | FALSE | 可能 TRUE（胰岛素低血糖风险 +） | ___ | ___ |
| MED_ADHERENCE_LOW | ? | 胰岛素 PDC 单算 | ___ | ___ |

> **发现 GAP 时记录**：哪些 feature 应该响应但没响应 → 填到最后"产品缺口清单"

### T+D-3 H 分 M3_PDC（用药依从性）变化
- [ ] `GET /health/li_mother/score-explain` 或管理端健康画像
- [ ] **看点**：M3_PDC 权重是否随胰岛素加入而按分桶 PDC 重算（按 CMS/PQA 分桶，feedback #36 不自作主张改阈值）
- [ ] **预期**：若 `pdc_per_icd` 对 E11 桶单独算（注意：胰岛素依从性 ≠ 口服药），值应 ≤ 0.8（起始不足一年）
- [ ] 实际 M3_PDC = ___

### T+D-4 分层 / 稳定性 是否变化
- [ ] 预期 **不变**（L3 已是慢病控制差，不会再退）
- [ ] 如变化：观察是否加 `DM_HYPO_RISK_ACTIVE` 或 `UNSTABLE_CODES` 新标签 → 分层 reason 更新
- [ ] 实际 mainLayer = ___，reason = ___

### T+D-5 管理端 AI / 人工识别（Mode B）
- [ ] 管理端是否有"风险突变提醒"/"AI 预警"区块
- [ ] 进管理端首页 / Dashboard → 找"近期风险变化"类卡片
- [ ] **判定**：有提示 ✅ / 无提示但应有 `❓ GAP AI 识别未实现` / 有错误提示 🐛

### T+D-6 任务派发给家医
- [ ] 管理端是否可"派任务给家庭医生"？（UI 或自动触发）
- [ ] 家医端登录（账号密码芹芹补）→ 待办列表是否出现"王大妈胰岛素启用随访"类任务
- [ ] 若无 → `❓ GAP 派单链路未闭环`

### T+D-7 CareGap 升级
- [ ] 管理端 CareGap → li_mother
- [ ] **看点**：
  - DM_HBA1C_Q3 频率是否升级（3 月一次 → 可能缩到 1 月）
  - 是否新增 `DM_HYPO_RISK_MONITOR`（低血糖监测）类 gap
  - tier 是否升（warning → overdue）
- [ ] 记录 gap 数量变化：___ → ___

### T+D-8 参保人消息推送
- [ ] 参保人端 `http://localhost:3000/` 登录王大妈 visit
- [ ] 消息中心 / 首页是否出现新消息（"您的治疗方案有更新"/"请配合家医随访" 类）
- [ ] 无 → `❓ GAP 消息推送未接入胰岛素事件`

---

## T+W 一周内：家医首次接触（Mode B + C）

### T+W-1 家医随访任务呈现
- [ ] 家医端 → 今日待办 → 王大妈
- [ ] **看点**：任务卡是否显示"胰岛素启用随访"上下文（而不是通用访问）
- [ ] 如通用卡：`❓ GAP 任务卡未带事件上下文`

### T+W-2 电话/上门随访入口
- [ ] 家医端发起随访 → 选择方式（电话/上门/IM）
- [ ] 模拟完成 → 应生成一条随访记录
- [ ] **验证**：随访记录应关联到 DM 专病队列 + 本次"胰岛素事件"

### T+W-3 血糖自测指导消息下发（参保人端）
- [ ] 家医端是否能发"血糖监测计划"给参保人
- [ ] 参保人端收到消息 + 有"上报血糖"入口
- [ ] 预期频率：**按规则文档**（芹芹确认 — 胰岛素启用期多为每日 4-7 次指尖血糖，不编造）

### T+W-4 体验评估（Mode C）
- [ ] 家医端 UI 是否告知家医"这是新事件需要强化关注"（区别于例行随访）
- [ ] 参保人端消息文案是否过度焦虑（比如"您的病情恶化"这种词，芹芹 P4 守势文案原则：用"请配合随访"而非"恶化"）
- [ ] 判定：文案合适 ✅ / 需改 🐛 / 无消息 ❓

---

## T+M1 一月：首次检验回传 + 血糖监测（Mode A + B）

### T+M1-1 HbA1c 检验结果录入
- [ ] 家医端 → 王大妈 → 新增检验（或 `POST /doctor/li_mother/labs`）
- [ ] 录入 HbA1c = 8.5%（按真实临床场景，胰岛素启用前 HbA1c 通常 ≥ 8.5，这是病情逻辑，不是我编造阈值）
- [ ] **验证**：`lab_results` 表写入成功 + 触发 CFE 重算

### T+M1-2 CFE 更新
- [ ] 重跑 pipeline → 看 `DM_UNCONTROLLED` / `SEVERE_HYPERGLYCEMIA_FLAG` 是否基于 HbA1c 更新
- [ ] H 分 M1 并发症维度 / M3_CHECK 是否更新（HbA1c 本季度已做 ✓）
- [ ] CareGap `DM_HBA1C_Q3` 应从 active → **closed**（本季度已完成）

### T+M1-3 血糖自测数据回传
- [ ] 参保人端 / 家医端录 30 天血糖记录（空腹 4-7 / 餐后 7-10 这种合理值分布）
- [ ] **注意**：具体阈值**按规则文档** `14-ltc-service-items.md` / `15-service-recommendation.md`，我不编造
- [ ] 验证：`vital_measurements` 表 metricType='blood_glucose' 写入 + CFE `DM_CONTROLLED` / `DM_SUBOPTIMAL` 等阈值判断

### T+M1-4 管理端 KPI 回收
- [ ] 管理端 KPI 页 → 家医维度 → 看"随访任务完成率" / "HbA1c 回传率"
- [ ] 预期：家医完成了 1 次随访 + 1 次 HbA1c 录入，KPI 应 +1 分（01 脚本 ledger 预期 `doctor_referral_points_min: 1`）

---

## T+M3 三月：用药调整 + 上级转诊评估（Mode B + C）

### T+M3-1 HbA1c 第二次 + 看是否达标
- [ ] 录第二次 HbA1c（比如 7.8%，有改善但未达标）
- [ ] CFE 应该更新 `DM_CONTROLLED` 仍 FALSE（因 ≥7% 按规则，芹芹确认阈值）

### T+M3-2 用药调整入口
- [ ] 家医端是否有"调整胰岛素剂量"入口 + 理由字段
- [ ] 预期生成新用药记录（同 drugName，不同 dosage） + 老记录自动 end_date

### T+M3-3 上级转诊（转内分泌科）
- [ ] 家医端 → 王大妈 → 发起转诊
- [ ] 入口：**按项目 S52 转诊中心 V2.2** 实现的"eConsult / A&G / 转诊" 3 车道（详见 `project_referral-rules-v22.md`）
- [ ] 预期：生成 referral 工单，CRITICAL 自动升级，SLA 从 created_at 算
- [ ] 验证字段：`consult_mode != HYBRID`、`reason` 填双轨（改科室/患者要求）

### T+M3-4 专科医生回传
- [ ] 模拟内分泌科接收 + 调整建议
- [ ] 回传后 CareGap 应加 `DM_SPECIALIST_FOLLOWUP` 类或标记已转诊

---

## T+M6 半年：随访复盘（Mode A + C）

### T+M6-1 全量 feature/gap 比对
- [ ] 跑 99-multi-persona-matrix 脚本 → 看王大妈段 `PASS` 是否保持
- [ ] 对比 T0 vs T+M6：
  - CareGap closed 数：baseline vs 现在
  - H 分 M3_CHECK 维度：HbA1c Q3/Q6 双季度完成 → 分值 ↑
  - M1 并发症：若血糖改善，复杂度未升级（保持 CCI）
  - HGI 总分：应 +3~5 分（具体以规则计算为准）

### T+M6-2 事件链路追溯（Mode C 体验）
- [ ] 参保人端：档案 Tab → 动态时间线应能看到完整半年链路
- [ ] 家医端：患者随访历史 → 胰岛素事件作为关键节点高亮
- [ ] 管理端：patient journey → 完整事件 + KPI 明细

---

## 🎯 产出：产品缺口清单（`❓ GAP` 汇总）

测完后在这里列出**未实现 / 未接通** 的链路：

- [ ] GAP ___ : ___
- [ ] GAP ___ : ___
- [ ] GAP ___ : ___

这份清单下一轮 Sprint 拆任务做。

---

## 🎯 产出：BUG 清单

- [ ] BUG ___ : ___（入口/表单/逻辑错）
- [ ] BUG ___ : ___

---

## 推荐操作顺序

**第一轮（今天 30 min）**：B-1/B-2/B-3 baseline → T0-1 找入口 → T+D-1~D-4 算法 Mode A 验证

**第二轮（明天 30 min）**：T+D-5~D-8 管理端链路 + T+W 家医接触

**第三轮（后续）**：T+M1 / T+M3 / T+M6 — 需要模拟时间推进，可改 `measured_at` / `visit_date` 字段模拟

> **硬禁区提醒**（feedback #36）：录入任何临床数值（HbA1c / 血糖 / BP / 胰岛素剂量 / 随访频率）前必须对齐规则文档，不自己编阈值。芹芹不在场宁可留空或标"按规则文档待补"。
