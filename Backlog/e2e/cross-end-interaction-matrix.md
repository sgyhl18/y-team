# 跨端交互矩阵 — 下一轮 E2E 测试策略

> **背景**：2026-04-18 已跑通 8 persona 单端 baseline（99-matrix PASS=8/8）+ 01/02 lifecycle（55 步）。
> **缺口**：**4 条跨端交互链路未系统测试** — 参保人↔家医 / 参保人↔照护师 / 家医↔管理端 / 照护师↔管理端。
> **做法**：按数据对象而非按端拆，因为每个对象本身定义了"谁写谁读谁派"。

---

## 识别出的 9 个跨端数据对象（断点高发区）

| # | 对象 | 涉及端 | 典型写端 → 读端 | Backend 模块 |
|---|---|---|---|---|
| 1 | **Task**（任务派发） | 管理端 → 家医/照护师 | admin POST → doctor/caregiver GET | TaskCompletionController / AdminTeam |
| 2 | **CareGap** | 管理端 → 家医 → 参保人 | admin 派 → doctor 执行 → health 提醒 | AdminCareGap / CareGapDashboard |
| 3 | **FollowUp**（随访） | 家医 ↔ 参保人 | doctor POST → health GET 消息 | followup/DoctorController + MessageController |
| 4 | **HomeVisit**（上门服务） | 照护师 ↔ 参保人 ↔ 管理端 | caregiver POST → patient GET / admin 审核 | homevisit/CaregiverController + PatientVisitController |
| 5 | **Referral**（转诊） | 家医 ↔ 管理端 ↔ 上级医院 | doctor POST → admin 分诊 | referralcenter/AdminReferralCenter |
| 6 | **Vital/Lab**（测量/化验） | 多端写 → 多端读 | patient/doctor/caregiver POST → 所有端 GET | DoctorVitalController + health/labs |
| 7 | **Appointment**（预约） | 参保人 ↔ 家医 | patient POST → doctor GET | AppointmentController |
| 8 | **Message**（消息） | 任意端 → 参保人 | 4 端 POST → health GET | followup/MessageController |
| 9 | **KPI**（绩效聚合） | 家医/照护师 data → 管理端 | 自动累计 → admin 看 | AdminDashboard + StatsController |

---

## 测试断点密度预估（主观 + 已有证据）

基于 MEMORY 里记录的 S22-S51 历史 + 昨晚 S52 E2E 发现的 BUG 模式（assembler 漏 put、字段错配、JAR 缓存）：

| 对象 | 断点风险 | 理由 |
|---|---|---|
| **4. HomeVisit** | 🔴🔴🔴 极高 | 3 端都要读写、照护师端 S46 刚真实化、上门签到/报告/审核/拨付多态状态机 |
| **2. CareGap** | 🔴🔴 高 | S52 BUG-01 / BUG-06 刚修过 assembler 和 eligibility，状态机复杂（active/overdue/closed/上报/警告）|
| **3. FollowUp** | 🔴🔴 高 | 家医派→执行→回传→KPI，链路 4 跳，容易在中间漏事件 |
| **1. Task** | 🔴 中 | 派单状态机简单些，但跨端可见性常错 |
| **5. Referral** | 🔴 中 | S52 刚落地 V2.2 十一条规则，自动化测试没覆盖 |
| **8. Message** | 🔴 中 | 模板/事件解耦，已有 S44 事件总线但未全量接入 |
| **6. Vital/Lab** | 🟡 低 | 数据流简单，主要是 CFE 下游触发 |
| **7. Appointment** | 🟡 低 | 业务面较单一 |
| **9. KPI** | 🟡 低 | 只读聚合，baseline 脚本已部分覆盖 |

---

## 推荐测试顺序（按"断点密度 × 业务重要性"）

### Round 1 — HomeVisit 照护师全链路（预计断点最多）

**场景**：照护师到王大爷家做一次上门服务，预约→签到→执行→报告→审核→评分→拨付。

**测试路径**：
```
管理端派任务 → 照护师端收到 → 接单 → 参保人确认 →
照护师上门签到 → 执行服务 → 上传报告 →
参保人评分 → 管理端审核 → KPI 累计
```

**关键断点候选**：
- [ ] 派单后照护师端是否立刻能看到
- [ ] 签到 location / 时间戳是否记录
- [ ] 服务项 vs 规则库（14-ltc-service-items.md 36 项）是否一致
- [ ] 参保人端"待评价"入口是否出现
- [ ] 管理端"待审核" KPI 是否 +1

**脚本规模预估**：20-25 步，1 persona（li_father），半自动（SQL/API 混合）

---

### Round 2 — CareGap 全状态机（跨 3 端）

**场景**：王大妈 HbA1c 逾期 → CareGap 从 warning → overdue → 家医标记执行 → closed → 参保人收反馈。

**关键断点**：
- [ ] tier 升级时机（warning/overdue 阈值）
- [ ] 家医端是否看得到 CareGap 待办（不只是 active，含 overdue）
- [ ] 家医"标完成"后 status 是否真闭合
- [ ] 参保人端是否同步消失"待完成"提示
- [ ] KPI 是否 +分

**脚本规模**：12-15 步

---

### Round 3 — FollowUp 随访派+执行+回传

**场景**：管理端派王大妈一次"血压失控随访" → 家医接单 → 电话随访 → 录血压读数 → 生成随访记录 → 回传 CFE 重算。

**关键断点**：
- [ ] 派单类型（cross-end dispatch）是否带完整上下文
- [ ] 电话/上门方式选择
- [ ] 测量数据写入后是否自动触发 CFE 重算
- [ ] 随访消息发送到参保人端

**脚本规模**：10-12 步

---

### Round 4 — Referral 转诊 V2.2 闭环

**场景**：家医发起王大妈内分泌科转诊 → 管理端分诊 → 专科回传 → SLA 监控。

按 S52 V2.2 规则（`project_referral-rules-v22.md`）：
- [ ] consult_mode 不能是 HYBRID
- [ ] SLA 从 created_at 算
- [ ] CRITICAL 自动升级红通
- [ ] 改科室必须双轨 reason（医学/患者要求）

**脚本规模**：8-10 步

---

## 推荐产出结构

每轮脚本命名：`Backlog/e2e/cross-{N}-{主题}.sh`
- `cross-1-homevisit-caregiver.sh`（本轮）
- `cross-2-caregap-statemachine.sh`
- `cross-3-followup-dispatch.sh`
- `cross-4-referral-v22.sh`

每轮产出：
1. 脚本本体（discovery 模式：记录 API 返回 + diff，不做临床数值断言 — 守 feedback #36）
2. 附 snapshot dir（JSON 存证）
3. GAP log（缺失链路）+ BUG log（代码错）
4. 手动 checklist md（Mode C 体验类无法自动化的部分）

---

## 今天推荐选哪个？

| 选项 | 产出 | 时间 | 价值 |
|---|---|---|---|
| **A**. 只做 Round 1（HomeVisit，断点最密） | 1 脚本 + GAP/BUG 清单 | ~90 min | 最高 |
| **B**. 做 Round 1 + Round 2（覆盖照护师线 + CareGap 状态机） | 2 脚本 | ~3 h | 很高 |
| **C**. 4 轮全做 | 4 脚本 | ~5-6 h | 全景 |
| **D**. 只做矩阵产出（本文件）不跑脚本，下轮专项 | 本文件已在 | 0 min | 规划 |

我推荐 **A**（今天走完一轮，出 Round 1 真实 GAP 清单，用实际数据驱动后 3 轮）。

---

## 已知硬约束（防误伤）

- **feedback #36 硬禁区**：任何 HbA1c/BP/血糖/分值阈值必须按 ledger，脚本不自己编
- **feedback #25/#34**：测试中发现"逻辑错"但涉及业务规则时，停下贴 snippet 问芹芹
- **feedback #31**：规则引擎默认保守不触发，遇未识别 schema 期望 false
- 家医端/照护师端账号：用户需确认账号密码（test harness login 用）
