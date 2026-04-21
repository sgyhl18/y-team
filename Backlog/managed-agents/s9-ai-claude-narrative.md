# S9-AI: ClaudeNarrativeClient — Messages API 接入

> **日期**: 2026-04-10
> **状态**: ✅ 已完成
> **前置**: S9-MA（TemplateNarrativeClient + RealDataAggregator + provider-agnostic 接口）

---

## 背景

S9-MA 已把数据事实层打稳：`RealDataAggregator` 聚合 3 类真实数据源，`NarrativeClient` 接口已抽象。
`TemplateNarrativeClient` 输出机械（"有2项待关注：xxx"），需升级为 AI 生成的自然语言叙事。

**选择 Messages API 而非 Managed Agents**：
- 早期曾通过外部代理转发 Anthropic 请求；S47 起这条链路已禁用，后续只允许域内部署或合规 provider
- Messages API 已有成熟代码模式（`MedicalAnalysisService`、`MedicalChatService`）
- 叙事生成是简单 text-in → text-out，不需要 session/sandbox

---

## 架构

```
ContextualSummaryService（不动）
  → RealDataAggregator（不动）
  → NarrativeClient 接口（不动）
      ├── TemplateNarrativeClient     ← 保留，fallback / 本地开发默认
      └── ClaudeNarrativeClient [新]  ← /v1/messages，自然语言叙事
  → 配置切换：summary.narrative.provider=template|claude
```

---

## 改动文件

| # | 文件 | 改动 |
|---|---|---|
| 1 | 新建 `ClaudeNarrativeClient.java` | Messages API 调用 + system prompt + 超时 |
| 2 | 新建 `NarrativeClientConfig.java` | `@Bean @Primary` 配置选择器 |
| 3 | 修改 `application-dev.yml` | `summary.narrative.provider: claude` |
| 4 | 修改 `application-h2.yml` | `summary.narrative.provider: template` |

---

## 关键设计

- **模型**: `claude-sonnet-4-6`（快 + 省 token）
- **max_tokens**: 256
- **超时**: 10s connect + 30s read
- **降级**: API 失败 → `ContextualSummaryService` try/catch → 模板 fallback
- **配置**: `summary.narrative.provider=template|claude`，ObjectProvider 安全注入

---

## 验证结果（2026-04-10）

### H2 模式（template）— 零回归
```
王兰，有2项待关注：血压连续3天未记录、血糖连续3天未记录。近期有年度体检等2项安排。
```

### Claude 模式 — AI 自然语言
| Persona | AI 叙事 |
|---|---|
| 王兰(li_mother) | "王兰，您已连续3天未记录血压和血糖，而近期血压有偏高趋势，请尽快补测，尤其后天体检和糖尿病随访前留存数据很重要，医生会需要参考。" |
| 李大爷(li_father) | "李大爷，您的血压近7天整体稳定，但血糖持续偏高需要留意，另外血压和血糖已有几天没有记录了，建议坚持每日监测。今天正好有高血压随访，记得和医生聊聊血糖的情况。" |
| 李伟(li_main) | "李伟，您近期各项健康指标正常，状态良好，请继续保持现有的生活习惯。" |
| 张梅(li_wife) | "张梅您好，您近期各项健康指标均表现良好，请继续保持良好的生活习惯！" |
| 李小明(li_child) | "李小明，您近期各项健康指标一切正常，状态良好，祝您身体健康！" |

---

## 升级路径

```
✅ S9-MA:  TemplateNarrativeClient（零 token）
✅ S9-AI:  ClaudeNarrativeClient（Messages API）   ← 本次
→  S10+:  ManagedAgentNarrativeClient（确认域内 provider / 合规代理能力后）
```
