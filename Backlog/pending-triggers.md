# 等外部信号的工作台账（Pending Triggers）

> **目的**：记录所有"技术侧已准备就绪但必须等外部信号才能继续推进"的工作项。
> **使用方法**：
> - 每条记录 4 个要素：**触发信号** / **谁会给信号** / **收到后要做什么** / **当前准备到哪一步**
> - 触发信号到来时，立即把该项从本文件迁移到对应 sprint 的 TODO
> - 定期（每月）review 一次，确认没有"信号来了但没人看到"的情况
> **风险**：没有外部进度跟踪机制（邮件/群/CRM），这份文档就是唯一防忘记的保险

---

## 🟡 P1 — S53 P2+：专家摘要 iframe 接口 / 前端 / Scheduler

### 当前状态

**技术侧已完成**：
- ✅ S53 P0：V124 schema（commit `1d61646d`）
- ✅ S53 P1：Domain 层核心业务（Token + Service + Validator + DTO，10 文件）
- ✅ S53 P1 测试：41 tests 全绿

**等 3 个外部信号之一触发 P2+ 启动**（见下）。

### 触发信号（任一到位即可启动 P2+ 评估）

| 信号 | 谁会给 | 信号内容示例 |
|---|---|---|
| **S1** HIS 技术对接方确认 | 医共体办公室 / HIS 厂商技术负责人 | "这是我们 HIS 的 iframe 嵌入位置，allowed-origins 是 `https://his.example.com`，SSO 参数通过 Origin header 传" |
| **S2** Pilot 6 科室科主任签字 | 运营组 / 医共体办公室 | "心内/内分泌/神内/骨/眼/消化 6 位科主任已签字，启动会定在 X 月 X 日" |
| **S3** S52 Pilot 运行 2 周 | 转诊中心主管 + 技术主管联合复盘 | "S52 跑了 2 周的真实数据，以下字段/流程有 X/Y/Z 问题要在 P2+ 调整" |

### 信号到来后要做的事

**不要直接 copy-paste v1.1 计划开工**，先做一次信号驱动的重审：

1. **读一遍 `Backlog/codex-tasks/s53-specialist-summary-iframe.md` v1.1**（见下方链接）
2. **根据信号内容更新 5 个参数**：
   - [ ] `allowed-origins` 从信号 S1 填入（替换 placeholder `https://his.medical-consortium.example.com`）
   - [ ] Pilot 实际启动日期 → 影响 scheduler 开始 arm 的时间
   - [ ] 填写率 KPI 阈值（手册第 14 节的 ≥85%）是否根据 S3 Pilot 数据调整
   - [ ] 代填率（手册 FAQ Q14）的实际容忍值
   - [ ] iframe UI 是否根据 S2 专家反馈调整字段顺序或默认值
3. **评估方案 A 还是 B**（全 Claude vs Claude+Codex 混合）— 见 v1.1 规划第 7 节
4. **起 P2 Phase 作为新 sprint**

### 关键前置检查清单（启动前逐项确认）

- [ ] HIS 对接方已指定技术对接人 + 联系方式
- [ ] allowed-origins 域名确定
- [ ] HIS 侧 iframe 嵌入位置确认（是"转诊患者详情页"还是"专科门诊工作台"？）
- [ ] SSO 参数传递方式确认（Origin header / query param / cookie）
- [ ] Pilot 6 科室科主任已签字
- [ ] 转诊员已经用 V2.2.1-rev 手册培训过一轮
- [ ] S52 Pilot 已经稳定运行至少 1 周（否则 S53 的设计参数没依据）
- [ ] `SPECIALIST_SUMMARY_TOKEN_SECRET` prod 环境变量已设置
- [ ] 运营组已准备 KPI 看板

### 参考文档

- **规划文档**：`Backlog/codex-tasks/s53-specialist-summary-iframe.md` v1.1（598 行，含所有 P2-P5 细节）
- **设计修订记录**：`memory/project_s53-paused.md`（Claude 跨会话记忆锚点）
- **手册**：`docs/转诊员操作手册-V2.2.md` v2.2.1-rev（第 18 节 Pilot 路线 + 附录 A 专家填写指南）
- **上游**：`Backlog/referral-rules-v2.2-pending.md` v1.0 FINAL

### 已落地代码的影响范围

**好消息：P0+P1 代码不影响现有功能**。新字段全是可选，新 Service 未接入任何现有流程，现有功能（S52 车道判定/自动派单/改科室/闭环）完全不受影响。可以**放心在 prod 运行**，只是用不到新能力。

### 预估剩余工作量（信号来了之后）

| Phase | 工作量 | 执行者建议 |
|---|---|---|
| P2 Controller + Origin filter + rate limit | 2 天 | Claude（安全关键）|
| P3 iframe 独立 entry | 2 天 | Codex（独立 UI）|
| P4 Scheduler | 0.5 天 | Codex（简单）|
| P5 剩余测试 + Pilot 启动 checklist | 1 天 | Claude |
| **合计** | **~5.5 天** | — |

---

## 🔵 P2 — （预留位置）

*目前无其他待信号项*

---

## 变更日志

| 日期 | 变更 | 添加/移除 |
|---|---|---|
| 2026-04-16 | 初版 — 添加 S53 P2+ 作为首个 pending item | +S53 |
