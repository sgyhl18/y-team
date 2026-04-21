# 高血压管理 AI 闭环 — 设计文档

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement.

**Goal:** 以高血压管理为试点场景，在四端（参保人/医生/照护师/管理端）实现 AI 嵌入式闭环，验证整体 AI Native 架构。

**Architecture:** 参保人端+服务端用嵌入式上下文 AI（静态 mock 数据驱动，结构化 JSON 输出），管理端用 Agentic 自动化 UI（触发模拟面板）。本期不接真实 Claude API，全部用 mock 数据确保前端可演示。

**Tech Stack:** React + TypeScript + Tailwind CSS，mock 数据 keyed by persona/residentId

---

## AI 响应数据契约（Mock Format）

```typescript
// 血压 AI 洞察（参保人端 + 照护师端）
interface BpAiInsight {
  severity: 'normal' | 'warning' | 'alert';
  trend: 'stable' | 'rising' | 'falling';
  message: string;       // "本周血压偏高3次，均值158/95mmHg"
  suggestion: string;    // "建议本周内完成家医复诊任务"
  actionLabel?: string;  // "预约复诊"
  actionPage?: string;   // 'appointment'
}

// 任务 AI 摘要（医生端）
interface TaskAiSummary {
  patientContext: string;     // 患者简况
  urgencyReason: string;      // 紧急原因
  draftPlan: string;          // 随访计划草稿（可编辑）
  suggestedActions: string[]; // 建议操作
}

// 服务报告预填（照护师端）
interface ServicePrefill {
  summary: string;
  highlights: string[];
  followUpNeeded: boolean;
  followUpReason?: string;
}

// Agentic 工单（管理端）
interface AgenticWorkOrder {
  isAgentic: boolean;
  triggeredBy: string;
  patientSummary: string;
  urgency: 'red' | 'yellow';
  recommendedAction: string;
  autoAssignedTo: string;
}
```

## Mock 数据规则

| Persona / Resident | BP Severity | Trend   |
|--------------------|-------------|---------|
| li_father / 王大爷 | alert       | rising  |
| li_mother / 李阿姨 | warning     | stable  |
| li_main / 李先生   | normal      | stable  |
| li_wife / 张女士   | normal      | stable  |

---

## 四端实现范围

### A · 参保人端（HealthTab + OverviewTabV2）

1. **HealthTab 我的数据 tab**
   - 血压图表下方：`BpAiInsightCard` 组件
     - severity=alert → 顶部出现红色主动预警横幅（可关闭）
     - severity=warning → 蓝色提示卡片（嵌在图表下方）
     - severity=normal → 绿色小标签（不显眼）
   - 每个数据点旁：tiny status badge

2. **HealthTab 行动计划 tab**
   - 每张任务卡片：折叠的"AI说"区块，展开后显示 AI 个性化说明（为什么这个任务对你重要）

3. **OverviewTabV2**
   - 今日提醒栏（已有）：当 severity=alert 时，第一条提醒改为 AI 生成内容，带红色左边框

### B · 医生端（P1 + P4 + P6）

1. **P1_Workbench 红任务卡片**
   - 每张红任务卡底部：AI 患者情况摘要 chip（展开/收起）
   - 显示：patientContext + urgencyReason

2. **P4_TaskRedProcess 红任务处理流程**
   - 新增"AI 起草随访计划"按钮
   - 点击展开 draftPlan 文本框（可编辑，医生修改后提交）

3. **P6_ResidentProfile 居民档案**
   - 血压/指标区域：嵌入 AI 风险解读小卡片
   - 显示 severity badge + 一句话建议

### C · 照护师端（P06 + P10）

1. **P06_ServiceControl 服务总控**
   - 若患者有 BP alert：服务开始前顶部出现橙色 AI 预警卡
   - 内容："今日服务重点：血压偏高，建议测量并记录，参考值 140/90"

2. **P10_OrderComplete 完成报告**
   - 新增"AI 预填摘要"按钮
   - 点击后 summary 字段自动填入 ServicePrefill.summary
   - followUpNeeded=true 时显示跟进提示

### D · 管理端 Agentic UI（MedWorkOrders + MedMonitoring + MedCareGap）

1. **MedWorkOrders**
   - Agentic 自动生成的工单：顶部加"⚡ AI 自动生成"紫色 badge
   - 展开详情时显示 patientSummary + triggeredBy + autoAssignedTo

2. **MedMonitoring 履约监控**
   - 新增"Agentic 触发模拟"面板（演示用）
   - 按钮："模拟血压异常触发" → 动画显示工单生成流程（3步动画：检测→分析→创建）

3. **MedCareGap**
   - 顶部新增 AI 异常摘要卡片
   - 显示当前最紧急的 3 条 AI 洞察

---

## 测试场景（验收标准）

### 场景 1：参保人发现血压异常
1. 切换 persona → 李大爷
2. 进入健康 Tab → 我的数据
3. ✅ 顶部出现红色 AI 预警横幅
4. ✅ 血压图表下方有 AI 洞察卡（trend=rising, message 准确）
5. 进入行动计划
6. ✅ 每张任务卡有"AI说"折叠区块，展开后有个性化说明

### 场景 2：医生处理 AI 自动生成任务
1. 进入医生端工作台
2. ✅ 红任务卡底部有 AI 摘要 chip，展开显示王大爷情况
3. 进入红任务处理流程
4. ✅ 有"AI 起草随访计划"按钮
5. ✅ 点击后显示可编辑的随访计划草稿

### 场景 3：照护师服务前获得 AI 预警
1. 进入照护师端服务总控页（P06）
2. ✅ 顶部出现橙色 AI 预警卡（血压偏高提示）
3. 完成服务，进入完成报告（P10）
4. ✅ 点击"AI 预填摘要"后自动填入服务摘要

### 场景 4：管理端 Agentic 工单演示
1. 进入管理端 → 医疗工单
2. ✅ 自动生成工单有紫色"⚡ AI 自动生成"badge
3. 进入履约监控
4. ✅ 点击"模拟血压异常触发"按钮，3步动画流程展示
5. 进入 Care Gap 看板
6. ✅ 顶部显示 AI 异常摘要卡片，3 条洞察

---
*设计确认日期：2026-03-02*
*负责人：AI Team Lead*
