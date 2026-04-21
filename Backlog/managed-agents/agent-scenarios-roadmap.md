# Agent 化场景清单 — 从规则驱动到 Agent 驱动

> **创建日期**: 2026-04-10
> **核心主张**: 我们正在把系统从"规则驱动"升级为"Agent驱动"，让医保和商保真正具备主动识别风险、自动派单干预、智能触达参保人的能力。

---

## 一、5 个最值得做的 Agent 化场景（按价值排序）

### ① 【P0】临床事件 → 自动派单

**本质**：ICD / 检查 / 用药变化 → Agent 判断是否异常 → 自动生成 Care Gap / Task / Bundle → 推送到医生 / 照护师 / 参保人

**为什么必须用 Agent（而不是规则）**：
- 现有规则引擎：`if 血压 > 140 → 触发`
- 真实世界：`ICD: I10 + 药物调整 + 最近未复诊 + 年龄>65` → 需要综合判断
- 规则会爆炸（已有 120+ 条），很多情况规则覆盖不到，很难解释"为什么触发"

**Agent 输入**：ICD、检查结果、用药、历史行为

**Agent 输出**：
```json
{
  "trigger": "HTN_UNCONTROLLED",
  "priority": "HIGH",
  "action": "BUNDLE_HTN_INTENSIVE",
  "reason": "血压持续升高+未复诊"
}
```

**价值**：系统从"医生点按钮"升级为"系统主动管人"

**接口设计（预留）**：
```java
public interface ClinicalEventAgent {
    TriggerResult evaluate(ClinicalEventInput input);
}
```

---

### ② 【P0】Care Gap 智能识别（替代部分规则）

**现状**：Care Gap 规则库 ~120 条，维护成本高，边缘病例覆盖不足

**Agent 输入**：诊断、检查、用药、时间间隔

**Agent 输出**：缺什么（Gap）、严重程度、推荐路径

**价值**：不再写无穷规则，覆盖边缘病例，更接近真实临床判断

**接口设计（预留）**：
```java
public interface CareGapAgent {
    List<GapIdentification> identify(PatientContext context);
}
```

---

### ③ 【P1】任务编排 / Workflow 仲裁

**现状**：已有 merge_rule / priority_rule / channel_rule，但多信号组合决策复杂

**Agent 输入**：多个触发信号（HTN + DM + 出院 + 长护）、当前任务负载、患者风险等级

**Agent 输出**：发 1 个还是 3 个任务、谁来做（医生/照护师）、用什么渠道

**价值**：避免爆单 / 重复工单 / 错人执行

**接口设计（预留）**：
```java
public interface WorkflowArbiterAgent {
    TaskDispatchPlan arbitrate(List<TriggerSignal> signals, WorkloadContext ctx);
}
```

---

### ④ 【P1】参保人端个性化触达（转化核心）

**现状**：已有 HGI 评分 + 推荐引擎 + 险种产品

**Agent 输入**：HGI、Care Gap、行为（不运动/不复诊）、家庭情况

**Agent 输出**：给这个人说什么话、推荐哪个产品/服务、通过哪个渠道

**示例**：同样是高血压 — A（年轻人）→ "运动+饮食"；B（老人）→ "上门随访+长护险"

**价值**：商业转化核心

**接口设计（预留）**：
```java
public interface PersonalizedReachAgent {
    ReachPlan plan(EnrolleeProfile profile, List<CareGap> gaps);
}
```

---

### ⑤ 【P2】质控 / 支付审核（极高价值但复杂）

**现状**：已有证据链（GPS / 录音 / 照片）+ KPI / 支付

**Agent 输入**：服务记录、证据、行为路径

**Agent 输出**：是否合规、是否异常、是否扣费

**价值**：直接影响支付 / 风控 / 医保信任度

**接口设计（预留）**：
```java
public interface QualityControlAgent {
    AuditResult audit(ServiceRecord record, List<Evidence> evidence);
}
```

---

## 二、不值得用 Agent 的场景

| 场景 | 理由 |
|---|---|
| CRUD（城市配置等） | 代码更稳定更便宜 |
| 固定结构数据展示 | 无需判断 |
| 简单统计（KPI sum/count） | SQL 更快更准 |
| 设备数据（InBody / 步数） | 纯数据传输 |

---

## 三、Agent 化分层架构

```
L0  数据层（ODS）— 真实数据源
L1  规则引擎（已有 120+ 条，BF-01~BF-06 全绿）
L2  Agent 层（新增）
      ├── 判断（Diagnosis）：是否异常、是否触发
      ├── 决策（Decision）：发什么任务、给谁
      └── 生成（Narrative）：给人看的话
L3  Action / Workflow — 任务分发 + 执行闭环
L4  前端四端 — 展示 + 交互
```

---

## 四、实施优先级

### 第一优先（必须做）
- [x] ~~健康叙事生成（S9-AI ClaudeNarrativeClient）~~ ✅ 已完成
- [ ] 医生工作台 AI 患者摘要动态生成 — 替代 `aiPersonaConfig.ts` 中 `DOCTOR_TASK_AI`  
  静态 mock                                                                             
    - **数据层**: health_profiles + chronic_diseases + vital_measurements + 
  followup_tasks + care_gaps                                                            
    - **接口层**: `DoctorTaskAiService.generateSummary(patientKey, taskContext)` → 
  TaskAiSummary                                                                         
    - **前端**: P1_Workbench 消费 API 返回的 aiSummary，删除 PRIORITY_AI_RESIDENT_MAP 
  硬编码映射                                                                            
    - **前置**: L3 业务闭环基本完成后再做               
    - **当前临时状态**: DOCTOR_TASK_AI                                                  
  里的人物名（王大爷/李阿姨）与种子数据（李大爷/王兰）不一致  
- [ ] 临床事件 → 自动派单（①）
- [ ] Care Gap 智能识别（②）

### 第二优先
- [ ] Workflow 仲裁 Agent（③）
- [ ] 参保人个性化触达 Agent（④）

### 第三优先
- [ ] 质控 / 支付审核 Agent（⑤）

---

## 五、模型接口替换计划

| 步骤 | 实现 | 状态 |
|---|---|---|
| Step 0 | TemplateClient（模板拼接，零 token） | ✅ 已完成 |
| Step 1 | Messages API（/v1/messages，当前默认禁用外部 provider） | ✅ 已完成 |
| Step 2 | Managed Agents（/v1/agents + /v1/sessions） | 待确认代理兼容性 |
| Step 3 | MCP Server 接入（Agent 直接查数据库） | 待评估 |

**所有 Agent 接口遵循 provider-agnostic 设计**：
```java
public interface XxxAgent {
    XxxResult process(XxxInput input);
}
// 实现类：TemplateXxx / ClaudeXxx / ManagedAgentXxx
// 配置切换：xxx.agent.provider=template|claude|managed-agent
```

---

## 六、与 AI 开发团队对接事项

1. **Provider 合规性**：仅评估域内 provider 或经审批的合规代理是否支持 Managed Agents 端点
2. **模型选型策略**：
   - Narrative 生成 → Sonnet（快+省 token）
   - 临床判断 → Opus（需要强推理）
   - 简单分类 → Haiku（极低成本）
3. **Token 成本预算**：按场景估算月消耗
4. **Session 持久化**：Managed Agents 是否需要 session 复用
5. **数据安全**：医保数据是否可发送到外部 AI API（合规要求）
