# 卫健委演示 · 全旅程 E2E 测试矩阵 v1.0

> **背景**:2026-04-22 卫健委现场演示,聚焦"家医 ⇆ 管理端"全链路业务流/数据流/工单流是否闭环
> **目标**:以 11 个 seed persona 为脉络,覆盖慢病管理 + 分级诊疗核心旅程,找出跨页面/跨端的断点
> **范围**:管理端 4 强相关模块 · 家医端 · 参保人端 · 规则引擎(只读)
> **不在范围**:平台配置、运营看板(二期)
> **产出路径**:`Backlog/e2e/12-17-*.sh`(新脚本)+ `bug-log-weijian-demo-{ts}.csv`
> **当前版本**:**v1.0 待芹芹审阅**

---

## 0. TL;DR — 给芹芹 60 秒看的结论

1. **好消息**:4 模块 163+ 后端端点 **~90% 真实查库**;参保人/家医双向转诊闭环 API(`/crossend/*` + `/doctor/crossend/*`)**全部存在**,只是现有脚本没跑过。
2. **坏消息**:4 类跨端"反向可见性"**没有自动化测试**覆盖,靠人工点击容易在演示时翻车:
   - 家医发送消息 → 参保人是否收到
   - 家医发起转诊 → admin 转诊中心工单列表是否出现
   - 家医完成任务 → admin KPI dashboard 是否递增
   - 引擎重算 → 参保人端 HGI 分卡是否刷新
3. **未写代码的真窟窿**:
   - **专科医嘱回传**(iframe 路线当前 paused,见 `project_s53-paused.md`)→ 演示时**必须绕道**(口播 + mock)
   - **长护评估 UI** 家医端用 `localStorage` 同步 admin → 演示时只能用**预置数据**,不能真跑链路
4. **演示推荐序列**:L1 家医团队 → L2 签约 × 11 → L3 档案 → L4 引擎推送 → L5 胸痛消息 → L6 转诊+专科回传(口播) → L7 任务完成/KPI 联动(详见 §5)
5. **需要芹芹拍板**:脚本 10–17 的范围、演示时的"真 vs 口播"边界、发现 P0 断点是修代码还是改 demo 剧本

---

## 1. 架构图 — 4 模块 × 3 端 × 规则引擎

```
                    ┌────────────────────────────────────────────────┐
                    │                管理端(admin)                   │
                    │                                                │
                    │  ① 参保人中心       ② 家医服务中心             │
                    │  EnrolleesPage      DoctorTeamsPage            │
                    │  /admin/enrollees   /admin/team/doctors        │
                    │                                                │
                    │  ③ 转诊连续照护     ④ 引擎调试                 │
                    │  ReferralWorkQueue  OrchestrateToolbox         │
                    │  /admin/referral-   MedCareGap                 │
                    │     center/*        PipelinePanorama           │
                    └───────┬─────────────────────────────┬──────────┘
                            │ 工单 / 数据流               │ 规则调用
                            ▼                             ▼
┌───────────────────────────────────┐   ┌───────────────────────────────┐
│    家医端(doctor)                 │   │   规则引擎 JAR(只读)         │
│    27 页面 · /doctor/* + /doctor/ │   │   CfeRule + Strat + Dag       │
│    crossend/* + /doctor/workflow/*│──▶│   + PathwayEligibility        │
│    + /messages/*                  │   │   (orchestration 壳在 COPY)   │
└───────────────────────────────────┘   └───────────────────────────────┘
                            │
                            ▼
                    ┌───────────────────────────┐
                    │  参保人端(patient)        │
                    │  MineTab/HealthTab/       │
                    │  GuaranteeTab + /health/* │
                    │  + /crossend/* + /messages│
                    └───────────────────────────┘
```

---

## 2. 10 大业务旅程 × 11 persona × 端点链路表

> 每行 = 一个端到端旅程;列 = 起点 → 关键步骤 → 终点验证 + 预期 persona
> **Status**:🟢 已覆盖 / 🟡 半覆盖(部分 step) / 🔴 全缺失

| # | 业务旅程 | 起点 | 关键步骤 + 端点 | 终点验证 | 主演 persona | Status | 新脚本 |
|---|---|---|---|---|---|---|---|
| L1 | **家医团队组建** | admin 登录 | `GET /admin/team/doctors` → `GET /admin/team/pharmacists` → `GET /admin/team/supervisors` → `GET /admin/team/care-workers` | 4 角色清单非空 + doc_main 所在团队存在 | (管理动作,无 persona) | 🟡 无脚本,UI 可看 | **10** |
| L2 | **11 人签约关系建立** | admin 登录 | `GET /admin/enrollees` → 对每人查 `/doctor/residents` 看签约家医 → `GET /doctor/patients/{key}` | 11 人全部有 primaryDoctor = doc_main,V173 seed 验证 | 全 11 人 | 🟡 seed 存在但未验证 | **10** |
| L3 | **参保人档案建档** | admin 登录 | `GET /admin/enrollees/{key}` 抽屉 → 断言 card/hgi/tasks/journeyEvents/budget 字段齐 → `GET /profiles/{key}` | 11 人档案全可查,字段无 null 核心值 | 全 11 人 | 🟢 已覆盖 **09** | — |
| L4 | **引擎推送健康任务** | admin 触发引擎 | `POST /admin/hgi/{key}/recalculate` → `POST /admin/caregap/{key}/evaluate` → `POST /admin/workflow/orchestrate` → `GET /doctor/tasks` → `GET /health/{key}/management-tasks` | 同一次 orchestrate 后,家医端任务列表 + 参保人端任务列表都能看到新生成的 task/gap/bundle step | li_mother(DM+HTN) + li_father(CBVD) + liu_h3(多病) | 🟡 05 覆盖 orchestrate,跨端对账未验 | **12** |
| L5 | **家医派到院检查 → 参保人挂号 → 工单闭环** | 家医登录 | `POST /doctor/crossend/tasks/{id}/dispatch-upload`(下发化验单要求) → 参保人 `GET /crossend/service-completions` → 参保人 `POST /appointments/{key}`(挂号) → 数据回传(化验值录入) → 家医 `POST /doctor/crossend/tasks/{id}/complete` | 家医任务闭环 CLOSED,CareGap 自动关闭(如 HBA1C_RECENT_90D),admin 抽屉可见完成记录 | li_mother(HbA1c 检查) + li_father(CBVD 复查) | 🟡 01/02 部分覆盖,挂号未跑 | **13** |
| L6 | **线上处方 → PDC 更新** | 家医登录 | `GET /doctor/patients/{key}/medications`(看现有用药) → 录入新处方(TBD 端点,可能走 record) → `GET /health/{key}/pdc-score` | PDC 分数更新,CareGap PDC 触发器刷新 | li_mother(二甲双胍 PDC) | 🟡 03 覆盖胰岛素场景,处方入口无脚本 | **14** |
| L7 | **胸痛消息 → 家医通知** | 参保人登录 | `POST /messages/{conversationKey}`(参保人发胸痛文字+图片) → `GET /doctor/conversations` → `GET /messages/{conversationKey}` → 家医回复 → `GET /health/{key}/messages` | 双向对话记录落库,参保人端收到家医回复,消息未读标记正确切换 | zhao_ascvd(冠心 ASCVD) + li_father(CBVD) | 🔴 全缺失 | **15** |
| L8 | **家医转诊 → 中心调度 → 上级挂号 → 专科回执** | 家医登录 | `POST /doctor/crossend/referrals`(家医发起) → `GET /admin/referral-center/workqueue`(中心看到) → `POST /admin/referral-center/referrals/{id}/route`(分诊) → `POST /admin/referral-center/referrals/{id}/schedule`(预约上级) → **[口播]专科医嘱回传 iframe 当前 paused** → `POST /admin/referral-center/referrals/{id}/specialist-done` → `POST /admin/referral-center/referrals/{id}/followup` → `GET /crossend/referrals`(参保人看回执) | 全链路 8 状态跳转,参保人 + 家医 + admin 三端转诊记录一致 | zhao_ascvd(胸痛升级) + liu_h3(多科会诊) | 🟡 端点全存在但未跑完整链路 | **16** |
| L9 | **家医完成任务 → KPI 更新 → admin 可见** | 家医完成若干任务 | `POST /doctor/crossend/tasks/{id}/complete` × N → `GET /doctor/kpi/scores`(家医看自己) → `GET /doctor/{doctorId}/kpi-summary` → admin `GET /admin/stats` | 家医完成 5 任务后,KPI A 维度(过程执行)分数可见递增;admin dashboard 数字对齐 | doc_main(覆盖 5-7 人的随访任务) | 🟡 KPI 存在但联动未验 | **17** |
| L10 | **长护申请 → 评估 → 派单 → 服务 → 结算** | admin 录入申请 | `POST /ltc/supervision/tasks` → `PATCH /tasks/{id}/accept` → `PATCH /tasks/{id}/start` → `POST /tasks/{id}/records` → `POST /tasks/{id}/report` → `PATCH /tasks/{id}/complete` | 长护评估 → 照护师接单 → 上门记录 → 报告出具 → 审核完成 | li_father(长护六级) | 🟢 已覆盖 **01** | — |

---

## 3. 已知断点警报 — 从 4 agent 交叉出的"演示时可能翻车点"

> **格式**: 断点描述 · 严重度(🔴P0 演示卡死 / 🟠P1 体验差 / 🟡P2 可忍) · 根因 · 演示应对

### 🔴 P0 · 会在演示现场卡死的

1. **专科医嘱回传 iframe 路线 paused**
   · 根因:S53 P0+P1 已完成 schema(V124),P2 Controller + P3 iframe + P4 Scheduler 等外部信号(HIS 对接 + 科主任签字)未做,`project_s53-paused.md` 记录
   · 应对:旅程 L8 走到"专科医生填写随访医嘱"这一步 **必须口播**,用预置的 `followup_note` 数据假装专科已回,继续推流

2. **长护评估家医端用 localStorage 同步**
   · 根因:`P_LtcAssessment` 家医端页面**零 API**,从 `localStorage.gryby_ltc_assessment_task` 读 admin 写入的 JSON
   · 应对:旅程 L10 演示前在同一浏览器 tab 上先让 admin 写,再切到家医端看;不要**跨 tab/跨设备**演示这个

3. **Orchestrate 执行需后端 warmup**
   · 根因:第一次 `POST /admin/workflow/orchestrate` 触发 JAR 规则加载 + DAG 构建,冷启动可能 >5s
   · 应对:演示前 **pre-warm**:对 li_mother / li_father / liu_h3 **各跑 1 次** orchestrate,让 JVM 把规则缓存加载

### 🟠 P1 · 演示时看起来丢人的

4. **引擎重算后参保人端 HGI 分卡不一定刷新**
   · 根因:admin `POST /admin/hgi/{key}/recalculate` 写库,但参保人端 MineTab 可能走前端 cache/localStorage,未必走 WebSocket 推送
   · 应对:演示 L4 时在参保人端**手动下拉刷新** / 硬切换账号再切回,模拟"真实使用中下次打开自然看到"

5. **消息推送到参保人端无 delivery callback**
   · 根因:`postMessage` POST 成功 ≠ 参保人 APP 推送成功;现系统没有"已送达"回执
   · 应对:演示 L7 家医回复后,**切到参保人端浏览器 tab 用 GET 拉一次**(轮询),避免等待 push 出丑

6. **批量通知无"已送达 N 人"反馈**
   · 根因:`POST /doctor/batch-notify` 返回队列长度,不返回送达率
   · 应对:演示 L9 时不用批量通知,改用单点派单 `/doctor/crossend/tasks/{id}/dispatch-upload`

7. **参保人端标签 tag 只读**
   · 根因:家医 `P6_ResidentProfile` 显示标签,但无 PATCH API
   · 应对:如果演示强调"家医给参保人分层贴标",用 **admin 端打标签**(`/admin/caregap` 或 disease queue)演示,不要用家医端

### 🟡 P2 · 可忍的(演示不碰即可)

8. `/admin/sql` 端点裸 JDBC 执行(SQL 注入) — **演示不要暴露此页**
9. 工单逾期重算(`POST /admin/caregap/check-overdue`)演示时不触发,避免状态跳变
10. `/health/{key}/profile`、`/overview` 等 6 个端点是**填空壳**(Agent C 🟡 标记)—— 如果 UI 依赖这些字段,值会是 null,演示时不展开这些字段

---

## 4. 新 E2E 脚本设计(编号 10–17)

| # | 脚本 | 覆盖旅程 | persona | 目标 step 数 | 优先级 |
|---|---|---|---|---|---|
| 10 | `10-admin-team-signup.sh` | L1+L2 | doc_main + 11 人 | 15 | **P0** |
| 11 | (已在 09 里覆盖 L3,不新建) | — | — | — | — |
| 12 | `12-engine-push-crossend.sh` | L4 | li_mother / li_father / liu_h3 | 3×10=30 | **P0** |
| 13 | `13-checkup-dispatch-loop.sh` | L5 | li_mother(HbA1c) / li_father(BP) | 2×12=24 | **P0** |
| 14 | `14-prescription-pdc.sh` | L6 | li_mother(二甲双胍) | 15 | P1 |
| 15 | `15-chest-pain-message.sh` | L7 | zhao_ascvd + li_father | 2×8=16 | **P0** |
| 16 | `16-referral-full-loop.sh` | L8 | zhao_ascvd(胸痛→心内) / liu_h3(多科) | 2×20=40 | **P0** |
| 17 | `17-task-kpi-admin-sync.sh` | L9 | doc_main × 6 任务 | 18 | P1 |

**共计新增约 160 step,按现有单脚本速度**(`sh 01/02` ~90 秒)**跑完预计 15-20 分钟**

**每个脚本 skeleton(所有 10-17 共用):**
```bash
#!/bin/bash
# 公用 header:token 获取 · bug-log.csv 初始化 · BASE_URL · jq 辅助函数
source Backlog/e2e/_common.sh       # 需新建(把重复的 login/jq/csv-append 抽出来)

# Phase 1: 前置状态验证
# Phase 2: 主动作触发
# Phase 3: 跨端可见性验证  ← 卫健委真正关心的
# Phase 4: 幂等性 + 状态机
# Phase 5: 审计日志确认
```

---

## 5. 演示最少可行链路(MVP 演示顺序)— 给芹芹参考

假设现场有 45 分钟口播 + 操作,按以下顺序走 **1 条主线 + 2 条副线**,每个脚本**在后台静默跑**保证数据状态一致:

### 开场(5min) — "有 11 个参保人,有一支家医团队"
- 打开 admin · 家医服务中心 → 展示 doc_main 团队(L1)
- 打开 admin · 参保人中心 → 展示 11 人列表(L2)
- 点开 li_mother 抽屉 → 展示档案 + 画像 + 任务 + 事件 + 预算(L3,已跑脚本 09)

### 主线(20min) — 王大妈(li_mother)的一天
- **引擎推送**(L4):在 admin · 引擎调试 · Orchestrate Toolbox 点"为 li_mother 跑编排",展示生成的 Plan/Bundle/Step(有脚本 05 支撑)
- **家医端看到任务**(L4 续):切到家医端 doc_main → Workbench → 优先级任务里看到王大妈
- **派检查**(L5):点"派 HbA1c 检查" → **切到参保人端王大妈** → 挂号 → 化验回传
- **回到家医端** → HbA1c 值进来 → CareGap HBA1C_RECENT_90D 关闭 → 任务 CLOSED
- **KPI 联动**(L9):家医 · 绩效 → A 维度分数 +1

### 副线 1(10min) — 赵冠心(zhao_ascvd)胸痛升级
- **胸痛消息**(L7):参保人端赵冠心发"胸口疼半小时" → 家医 doc_main 消息中心收到
- **家医升级为转诊**(L8 起点):家医在聊天里点"升级转诊" → 填写转诊单 POST
- **admin 转诊中心**(L8 中段):切到 admin · 转诊连续照护 → 工单列表新增一条 → 分诊 → 预约上级心内科
- **口播:专科看完了**(L8 中段,iframe paused):"这里本来会有心内科医生通过 iframe 填写医嘱的环节,我们下一期会接通 HIS"
- **specialist-done + followup + 回执**(L8 终点):admin 录入医嘱 → 参保人端收到转诊回执 → 家医端工单流回

### 副线 2(5min) — 长护场景(李大爷)
- 走脚本 01 的现成流程 · 打开 admin 长护监管页展示评估 → 派单 → 照护师报告 → KPI

### 收尾(5min) — 质疑与 Q&A
- 打开引擎调试 · pipeline panorama 展示"以上所有流程背后,规则引擎跑了哪些 rule/gap/feature"(已覆盖 99-matrix 288 断言的视觉化)

---

## 6. 执行计划(给芹芹拍板的时间窗)

| 时段 | 任务 | 负责 | 验收 |
|---|---|---|---|
| 芹芹审完矩阵 | 对本文 §2/§3/§4/§5 签字 | 芹芹 | 直接回复"走"或改动点 |
| +0 ~ +2h | 写脚本 10+12+13+15+16(5 个 P0) | Claude | 单脚本 PASS |
| +2h ~ +3h | 跑所有新脚本 + 现有 9 脚本一轮全量 | Claude | 输出 `bug-log-weijian-demo-{ts}.csv` |
| +3h ~ +5h | 按断点表修 P0(不超过 3 个) | Claude | 重跑 PASS |
| +5h ~ +5.5h | 写脚本 14+17(P1) | Claude | PASS |
| +5.5h ~ +6h | 预演走一遍 §5 的 MVP 演示顺序 | Claude + 芹芹 | 芹芹满意 |
| 次日开场前 1h | pre-warm(对 3 主演 persona 各跑 1 次 orchestrate) | Claude | 冷启动响应<1s |

**预计总工时 6h**,其中芹芹同步阻塞点主要在**第 0 步审矩阵** + **第 6 步预演**。

---

## 7. 芹芹拍板(2026-04-21)

| # | 问题 | 决策 | 执行动作 |
|---|---|---|---|
| Q1 | iframe 专科回传 | **做 mock iframe**(如果不费事) | 搭一个静态 HTML 页 `frontend/public/mock-specialist-iframe.html`,卫健演示时可指向它,兼做"未来卫健系统要实现的内容"锚样板 |
| Q2 | 处方录入 | **砍掉** — 走外部互联网医院 API | 脚本 14 **不做**;演示时只展示 PDC 分数在 `/health/{key}/pdc-score` 的变化,不演示录入 |
| Q3 | 胸痛消息附件 | **纯文字即可** | 脚本 15 不处理图片,消息 `body` 直接写胸痛主诉文字 |
| Q4 | 挂号流程 | **脚本写 mock appointments** — 走外部挂号平台 API | 脚本 13 在数据回传前 **直接 INSERT** `appointments` 表(或走 `POST /appointments/{key}` 直写),让家医端看到"已挂号"状态 |

**脚本范围确定**:10 / 12 / 13 / 15 / 16 / 17 共 6 个新脚本(砍掉 14)+ 1 个 mock iframe HTML

---

## 8. 变更日志

- v1.0 2026-04-21 Claude 初稿 · 待芹芹审阅
- v1.1 2026-04-21 芹芹拍板 4 个决策:mock iframe 做 / 处方砍 / 消息纯文字 / 挂号 mock · 开跑脚本 10/12/13/15/16/17
