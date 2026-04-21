# Healthcare Agent 体系

> **不是两套系统，是一套系统的两层能力。**

---

## 架构总览

```
┌──────────────────────────────────────────────────────────┐
│                    Healthcare Agent 体系                    │
│                                                          │
│   核心引擎层（90% 工作量）          表达层（10% 工作量）      │
│   ─────────────────────          ──────────────────       │
│   规则引擎 + ML 模型                LLM 自然语言生成         │
│   · 异常打分                       · 健康叙事               │
│   · 风险预测                       · 报告摘要               │
│   · 效果评估                       · 患者沟通文案            │
│   · KPI 计算                       · 审核意见解释            │
│                                                          │
│   训练在域内（数据不出域）            默认: 模板 / 域内模型      │
│   部署: model.bin 出域               外部 provider 需合规审批   │
│   技术: LightGBM / CPU              技术: Messages API       │
└──────────────────────────────────────────────────────────┘
```

**ML 做判断，LLM 做表达。** 两者不是二选一，而是 ML 输出结构化结果 → LLM 翻译成人话。

---

## 文档索引

### 核心引擎层（ML Agent，1+5+20 结构）

| 文件 | 内容 | 覆盖 Agent |
|---|---|---|
| `00-infrastructure-blueprint.md` | G1-G6 基础设施 + 7 张新表 + 建设路线图 | 全部 20 个 |
| `01-detection-agents-methodology.md` | A 类识别：方法论 + 4 张 Agent 卡片 | A1 疾病风险 / A2 用药 / A3 费用异常 / A4 服务质量 |
| `02-prediction-agents-methodology.md` | B 类预测：方法论 + 4 张 Agent 卡片 | B1 Gap 预测 / B2 费用 / B3 事件 / B4 疾病进展 |
| `03-recommendation-agents-methodology.md` | C 类推荐：方法论 + 4 张 Agent 卡片 | C1 路径 / C2 产品 / C3 资源匹配 / C4 用药优化 |
| `04-evaluation-agents-methodology.md` | D 类评估：方法论 + 4 张 Agent 卡片 | D1 适宜性 / D2 效果 / D3 绩效 / D4 产品评估 |
| `05-automation-agents-methodology.md` | E 类执行：方法论 + 4 张 Agent 卡片 | E1 理赔审核 / E2 智能工单 / E3 沟通 / E4 报告 |
| `cost-anomaly-agent-training.md` | A3 费用异常完整训练链路（首个 Agent 详细方案） | A3 |

### 表达层（LLM，已有实现 + 未来扩展）

| 文件 | 内容 | 状态 |
|---|---|---|
| `s9-ai-claude-narrative.md` | ClaudeNarrativeClient — 首个 LLM 落地（当前默认禁用，保留骨架） | ✅ 已完成 |
| `agentic-workorders.md` | AI 智能预警工单需求（E2 的 LLM 表达层部分） | 需求已写 |
| `agent-scenarios-roadmap.md` | 早期 5 场景规划（已被 00-05 体系取代，保留供参考） | ⚠️ 已归档 |

---

## 两层如何协作

```
示例：费用异常审核

  claims 数据 ──→ A3 ML 模型 ──→ { anomaly_score: 0.92,
                                    factors: ["药占比87%", "住院23天"] }
                                        │
                    ┌───────────────────┤
                    │                   │
              管理端仪表盘            LLM 表达层
              （直接用分数排序）      （给审核员写解释）
                                        │
                                        ▼
                                  "该结算单异常分 0.92，
                                   药品费用占比 87% 远超均值，
                                   住院 23 天为标准的近 2 倍，
                                   建议重点核查床位费和药品明细。"
```

---

## 开发优先级

| 阶段 | 内容 | 时间 |
|---|---|---|
| **现在** | 基础设施建设（claims 表、event_log、feature_snapshots） | 2-3 Sprint |
| **Month 3** | 首个 ML Agent 训练（A3 费用异常） | 数据积累 3 个月后 |
| **Month 3** | LLM 表达层扩展（审核意见生成、报告摘要） | 与 ML 并行 |
| **Month 6** | 预测类 Agent（B1/B3）+ 评估类（D2） | 纵向数据就绪 |
| **Month 12** | 全部 20 个 Agent 可训练 | 完整年度数据 |

---

## 核心原则

1. **ML 做判断，LLM 做表达** — 不要用 LLM 做 ML 擅长的事（打分、预测），不要用 ML 做 LLM 擅长的事（写句子）
2. **数据不出域** — ML 训练在局域网内，只导出 model.bin；LLM 只接收脱敏/聚合后的结构化结果
3. **规则先行** — 每个 Agent 先用规则引擎跑，同时积累训练数据，规则是标注机器
4. **渐进增强** — 表结构 → 数据积累 → 规则标注 → ML 训练 → LLM 表达，每一步有独立价值
5. **Provider-agnostic** — LLM 层接口抽象，实现可替换（Claude / 国产模型 / 模板 fallback）

---

## 域内 LLM 部署方案

生产环境（医保局局域网）无外网，LLM 表达层的三个选项：

| 方案 | 要求 | 效果 |
|---|---|---|
| 国产开源模型（Qwen-7B / ChatGLM-6B） | 一台 GPU 服务器 | 接近 Claude 质量 |
| 小模型（Qwen-1.8B） | 普通 CPU 服务器 | 基本可用 |
| 模板拼接（TemplateNarrativeClient） | 零额外硬件 | 机械但准确 |

优先级：先用模板保底 → 有 GPU 后上国产模型 → 在合规前提下再评估外部 provider。
