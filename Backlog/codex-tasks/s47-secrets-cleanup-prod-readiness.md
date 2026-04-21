# S47: D2 工程就绪度首轮 — 密钥清理 + 生产配置 + Go-Live Gate 快照

> **日期**: 2026-04-12 | **状态**: 待执行
> **类型**: 工程就绪度 P0 阻塞项（高风险：改部署配置和密钥）
> **前置**: S46 正在跑（仅改 `frontend/caregiver/` 和 data.sql 末尾），本期完全不碰这两处
> **对应台账**: D2-01 + D2-03 + D2-05 + D2-07 + D2-08 + **D2-18 升 P0**（D2 P0 安全 5 项 + 数据 2 项 + Claude API 域内替代前置清理）
> **目标**: 消灭 git 仓库里真实有效的 API key，**彻底切断 zenmux.ai 外部代理链路**（保留配置骨架 + 文档化），完成生产配置外部化，产出 Go-Live Gate 快照文档
> **核心原则**: 上线前最后的工程门槛不是"能跑"，而是"能合规部署"；本期只做 P0 且工作量小/中的项，大项（D2-02 用户表 bcrypt、D2-06 种子分离）留 S48

---

## ⚠️ 本期性质声明（安全红线级）

S37~S46 做的都是业务 / 数据 / 用户体验的真实化。本期是**第一个直接触碰安全和部署配置**的 Sprint，完成之前**仓库处于红线状态**：

- `application-dev.yml` 被 git tracked，其中硬编码了真实有效的 Claude 代理 API key（`sk-ss-v1-b77e57d2a6bfd...`），任何拿到仓库的人都能直接调用 key 刷 token 消耗
- `.env.example` 也被 git tracked，且含真实 MySQL 密码 `hgi_app_secret_2026`
- `docker-compose.yml` 里还有 MySQL ROOT 密码 + 应用密码 + healthcheck 参数 3 处硬编码
- 项目早期架构文档（`backlog_v3`、`managed-agents/*`、`docs/usage.md`）把 **zenmux.ai 外部代理**写成了默认配置 —— 这是合规红线：医保局场景下患者数据流经 zenmux 服务器 = 违反"数据永不离开医保局内网"原则
- AuthService 4 个用户密码明文硬编码（S47 本期不修，但 Go-Live Gate 必须明确标红）

**因此本期有两条绝对硬约束**：

> **硬约束 1**：所有硬编码的真实密钥在 S47 结束前必须被 rotate（旋换），不只是从代码里删除。仅删除代码不 rotate 等于"假装问题消失"，因为 git 历史里仍然保留着原值。
>
> **硬约束 2**：zenmux.ai 链路本期**彻底断开**（配置层 provider 切 template + 删除 base-url），但**代码层的 Claude 集成骨架保留**（`ClaudeNarrativeClient` / `NarrativeClientConfig` 不删），将来满足域内部署条件后可以通过切换配置一键恢复。不接受"留一点 Claude 调用作 fallback"这种折衷方案 —— 要么全关，要么满足合规后全开。

---

## 现状盘点（已 grep 实查）

### 密钥泄露清单（已 grep 实查，P0 阻塞）

| # | 位置 | 值 | 严重度 | 处理 |
|---|---|---|---|---|
| L1 | `backend/src/main/resources/application-dev.yml:38` | `anthropic.api-key: sk-ss-v1-***`（真实 64 字符 zenmux key） | **最高** — 真实有效 API key | **立即 rotate** + 删除（不外部化，链路整体断开） |
| L2 | `backend/src/main/resources/application-dev.yml:39` | `anthropic.base-url: https://zenmux.ai/api/anthropic` | **最高** — 外部代理指向，合规红线 | **删除**（或移到注释骨架） |
| L3 | `Backlog/deployment-readiness-audit.md:54` | 同 L1 key 的前 32 字符截断引用 | 中 — partial leak，但仍是指向完整 key 的 hint | mask 成 `sk-ss-v1-***[REDACTED]` |
| L4 | `application-dev.yml:33` | `hgi.jwt.secret: dev-secret-change-in-prod-must-be-32chars!!` | 高 — 开发占位符，但文件被 tracked 意味着所有人都知道这个值 | 外部化 + dev/prod 分离 |
| L5 | `application-h2.yml:39` | 同 L4 JWT secret | 高 — 第二处泄露点 | 外部化 |
| L6 | `application-dev.yml:5` | `spring.datasource.password: hgi_app_secret_2026` | 高 — 真实 MySQL 密码 | 外部化 |
| L7 | `backend/docker-compose.yml:10` | `MYSQL_ROOT_PASSWORD: hgi_root_secret_2026` | **高** — MySQL ROOT 密码（比应用密码危险度更高） | 环境变量化 |
| L8 | `backend/docker-compose.yml:13` | `MYSQL_PASSWORD: hgi_app_secret_2026` | 高 | 环境变量化 |
| L9 | `backend/docker-compose.yml:19` | healthcheck 参数 `-phgi_app_secret_2026` | 高 — 同一密码的第 3 处引用 | 改用 env var 或 MYSQL_PWD 环境变量 |
| L10 | `backend/.env.example:4` | `MYSQL_PASSWORD=hgi_app_secret_2026` | **最高讽刺** — 模板文件里写真实值 | 改为占位符 |
| L11 | `application.yml:36` | `hgi.rule-engine.api-key: change-me` | 低 — 已是占位符 | ✅ 无需处理 |
| L12 | `RuleEngineModeProperties.java:10` | `private String apiKey = "change-me"` | 低 — 代码默认值 | ✅ 无需处理 |

**确认干净的类别**（已扫描无匹配）：

- ❌ 无 `sk-ant-*`（Anthropic 官方 key）
- ❌ 无 `AKIA*`（AWS access key）
- ❌ 无 `ghp_*` / `gho_*`（GitHub token）
- ❌ 无其他 LLM 代理 key（扫描了 openrouter/yunwu/302.ai/deepseek/moonshot/qwen/dashscope/volcengine，零匹配）
- ❌ 无 OAuth 客户端密钥、RSA 私钥

### zenmux 架构事实（需要知道的历史背景）

zenmux.ai 不是某个开发者临时加的，是项目从 `backlog_v3` 时代就写进架构文档的默认选择：

| 文件 | 引用内容 |
|---|---|
| `Backlog/backlog_v3_part4_G_sprint_checklist.md:3` | "AI 医疗助手基于 Claude API（通过 zenmux.ai 代理）" |
| `Backlog/backlog_v3_part4_G_sprint_checklist.md:218` | BF-18 验收标准 "Claude API via zenmux.ai" |
| `Backlog/managed-agents/s9-ai-claude-narrative.md:15, 78` | "项目用 zenmux.ai 代理转发 Anthropic 请求" |
| `Backlog/managed-agents/agent-scenarios-roadmap.md:167, 184` | 路线图讨论 "zenmux 是否支持这个端点" |
| `Backlog/managed-agents/README.md` | 同 |
| `docs/usage.md:136` | 默认配置指向 `https://zenmux.ai/api/anthropic` |

本期 S47-B 会把这些文档都更新为"zenmux 链路已禁用，上线前需域内重新部署"。

### Claude 调用现状（3 个 Service 的现实处理能力）

| Service | 调用方 | key 空时行为 | 已有 fallback？ |
|---|---|---|---|
| `ClaudeNarrativeClient` | `ContextualSummaryService.java:34-40` | 抛 `IllegalStateException` | ✅ **已有**：外层 try-catch 降级到 template；且 `NarrativeClientConfig` 支持 `summary.narrative.provider: template\|claude` 切换，provider=template 时根本不实例化 ClaudeNarrativeClient |
| `MedicalAnalysisService` | `MedicalAnalysisController` | 抛 `IllegalStateException` | ❌ 无，会直接返回 500 + 堆栈 |
| `MedicalChatService` | `MedicalChatController` | 抛 `IllegalStateException` | ❌ 无，会直接返回 500 + 堆栈 |

**关键结论**：NarrativeClient 这一路已经有完整的 provider 抽象和 fallback 路径，**禁用只需要改一行配置**（`provider: claude` → `template`），零代码改动。另外 2 个 Service 需要在 Controller/GlobalExceptionHandler 层加优雅降级处理。

### 配置文件现状

| 文件 | 现状 | 生产就绪 |
|---|---|---|
| `application.yml` | 基础配置，无敏感值 | ✅ |
| `application-dev.yml` | 含真实密钥 | ❌ 必须外部化 |
| `application-h2.yml` | H2 内存库，无敏感值 | ✅ |
| `application-prod.yml` | **不存在** | ❌ 必须创建 |
| `.env.example` | 含真实 MySQL 密码 | ❌ 必须改占位符 |
| `.gitignore` | 未排除 application-dev.yml 和 .env | ❌ 必须补 |

### CORS 现状

需要查 `CorsConfig.java` 或 `SecurityConfig.java`，预期仅允许 `localhost:3000`，生产需要配置化。

### data.sql 生产禁用状态

当前 `application.yml` 没有显式的 `spring.sql.init.mode` 设置，默认会加载 `data.sql`。prod profile 必须设 `init.mode: never`，否则 6384 行演示数据会灌入生产库。

---

## 🔑 关键决策：git 历史是否重写？

**默认策略（本期采用）**：**不重写 git 历史**。

理由：
- Git 历史重写（`git filter-repo` / `BFG Repo-Cleaner`）是**高风险操作**：会改变所有 commit hash，破坏任何已存在的 clone / fork / CI 构建缓存
- 团队成员必须同步重新 clone，否则 merge 会爆炸
- 即使清理历史，GitHub/Gitee 的 fork 缓存、CI 日志、备份仍可能残留
- 更简单正确的做法：**认为暴露的 key 已作废 → rotate 它 → git 历史里的旧值变成无害字符串**

**本期硬性要求**：

1. `sk-ss-v1-b77e57d2a6bfd...` 这个 key 在 S47 结束前**必须**在 zenmux.ai 控制台作废并生成新 key
2. `hgi_app_secret_2026` 这个 MySQL 密码在 S47 结束前**必须**在 dev 环境 DB 改掉
3. JWT secret 的 dev 值可以继续用（它本来就是占位符），但 prod 值必须是独立的 32+ 字符随机串

**如果你决定要重写 git 历史**，在 S47 执行前明确告知，我会在计划里补 S47-X 步骤。本期计划默认不做。

---

## 执行计划（6 步）

执行顺序：`A → B → C → D → E → F`。S47-A 先清零真实密钥（紧急），S47-B 紧接着切断 zenmux 链路（核心改造），C/D/E 是生产配置外部化和文档化，F 做验证。

### S47-A: 密钥外部化 + rotate（D2-01 + D2-08）

**目标**：从代码和 git tracked 文件中彻底移除真实密钥，全部改为环境变量注入。

**改动文件**：

1. **`application-dev.yml`** — 改为全占位符，所有敏感值走环境变量
   ```yaml
   spring:
     datasource:
       password: ${MYSQL_PASSWORD:changeme}
   hgi:
     jwt:
       secret: ${JWT_SECRET:dev-secret-change-in-prod-must-be-32chars!!}
   anthropic:
     api-key: ${ANTHROPIC_API_KEY:}
   ```

2. **`.gitignore`** — 新增
   ```
   backend/src/main/resources/application-dev.local.yml
   backend/.env
   .env.local
   ```

3. **新建 `application-dev.local.yml.template`** — 作为本地开发模板，含所有变量的占位符（值写 `your-xxx-here`），提交到 git；开发者 cp 到 `.local.yml` 并填真实值，`.local.yml` 本身不提交

4. **`.env.example`** — 清理 L4：`MYSQL_PASSWORD=hgi_app_secret_2026` → `MYSQL_PASSWORD=your-password-here`；补充 `ANTHROPIC_API_KEY=your-key-here`

5. **`docker-compose.yml`**（如存在 MySQL 服务）— 数据库密码改 `${MYSQL_PASSWORD}`，从宿主环境读取

**rotate 操作清单**（部分是手动动作，芹芹或开发者执行）：

- [ ] 在 zenmux.ai 作废 `sk-ss-v1-b77e57d2a6bfd...`，生成新 key
- [ ] 新 key 写入本地 `application-dev.local.yml`（不提交）
- [ ] MySQL dev 库密码改新值，同步更新本地 `.env`
- [ ] JWT dev secret 可沿用，但必须记录"此值已公开，不得用于 prod"

**验证**：
- `grep -rn "sk-ss-v1" backend/` → 0 匹配
- `grep -rn "hgi_app_secret_2026" backend/` → 0 匹配
- `git status` → `application-dev.local.yml` 被正确 ignore
- 后端启动：`mvn spring-boot:run -Dspring-boot.run.profiles=dev`，如果 env var 未设置，`${ANTHROPIC_API_KEY:}` 降级为空串，Claude 调用会走已有的 template fallback 路径（`MedicalAnalysisService.java:46` 已实现）

---

### S47-B: zenmux 链路清除 + AI 模块整体禁用与未来占位（D2-18 前置）

**目标**：把"项目调 zenmux.ai"这条链路从配置和运行时彻底切断，**代码骨架保留不动**，并**把整个 AI 相关能力作为一个独立的未来开发模块**明确边界，本期不做任何 AI 建设决策（域内部署、模块化重构、恢复链路等全部留给未来独立 Sprint）。

**设计原则（本期决策，需要严格遵守）**：

1. **最小改动原则**：S47-B 对 AI 相关 Java 代码一行都不改，只做配置禁用 + 文档标注
2. **整体模块化原则**：不在 S47 讨论"单个 AI 功能怎么恢复"，所有 AI 相关的问题一律指向未来的 AI 模块 Sprint
3. **默认禁用原则**：未来默认状态是禁用，启用需要"合规评审 + 域内部署 + 专门 Sprint"三件都齐才行
4. **范围清单**：AI 模块包含以下代码构件（本期列出边界，不做任何调整）：
   - `ClaudeNarrativeClient.java`（叙事生成 Claude 实现）
   - `NarrativeClientConfig.java`（provider 分发）
   - `TemplateNarrativeClient.java`（保留作为默认实现）
   - `NarrativeClient.java`（接口）
   - `ContextualSummaryService.java`（"AI 说"入口，结构化字段不受 AI 禁用影响）
   - `MedicalAnalysisService.java` + `Controller`（参保人端 AI 医疗助手 - 报告解读）
   - `MedicalChatService.java` + `Controller`（参保人端 AI 医疗助手 - 对话）
   - 配置项：`summary.narrative.provider`、`anthropic.api-key`、`anthropic.base-url`

#### B-1: 配置层清零（零代码改动）

修改 `backend/src/main/resources/application-dev.yml`：

```yaml
# === AI 集成（默认禁用） ===
# 当前状态：template 模式，所有 AI 请求由 TemplateNarrativeClient 本地生成，不依赖任何外部服务
# ⚠️ 合规警告：上线前如需启用 Claude，必须在医保局内网部署或通过合规代理
#    禁止使用任何外部公网代理（包括但不限于 zenmux.ai / openrouter.ai / 302.ai 等）
# 启用步骤见 docs/ai-integration.md
summary:
  narrative:
    provider: template    # template（默认，本地生成）| claude（启用前必须满足合规条件）

anthropic:
  api-key: ${ANTHROPIC_API_KEY:}
  base-url: ${ANTHROPIC_BASE_URL:https://api.anthropic.com}
  # 历史遗留：之前使用 https://zenmux.ai/api/anthropic 作为代理，已于 S47 禁用
```

**关键改动对比**：

| 字段 | 改之前 | 改之后 |
|---|---|---|
| `summary.narrative.provider` | `claude` | `template` |
| `anthropic.api-key` | 硬编码真实 zenmux key | `${ANTHROPIC_API_KEY:}`（默认空） |
| `anthropic.base-url` | `https://zenmux.ai/api/anthropic` | `${ANTHROPIC_BASE_URL:https://api.anthropic.com}` |

**为什么这样改就够了（NarrativeClient 路径）**：
- `NarrativeClientConfig.java:29-36` 已有完整的 provider 分发逻辑：`provider=template` 时返回 `TemplateNarrativeClient`，`ClaudeNarrativeClient` bean 根本不会被注入到 `narrativeClient` 字段
- `ContextualSummaryService.java:34-40` 的外层 try-catch 做二重保险，即使 provider 误配为 claude 且 key 空，会 log warning 并走 stub 兜底
- **无需改任何 Java 代码**

#### B-2: MedicalAnalysis / MedicalChat 的 503 降级 — **无需新增代码**

**发现（修正原计划）**：`MedicalAnalysisController.java:35-38` 和 `MedicalChatController.java:33-35` 的代码里**已经自己 try-catch 了 `IllegalStateException`** 并返回 503 + 文案 `"AI服务未配置，请联系管理员设置API密钥"`。

```java
// MedicalAnalysisController:32-42
try {
    AnalysisResult result = analysisService.analyze(file);
    return ResponseEntity.ok(result);
} catch (IllegalStateException e) {
    log.warn("Anthropic API key not set: {}", e.getMessage());
    return ResponseEntity.status(503).body(Map.of("error", "AI服务未配置，请联系管理员设置API密钥"));
}
```

MedicalChatController 处理方式一致。

**这意味着**：key 空时两个 API 已经返回 HTTP 503 + 明确错误信息，**不需要新建 `MedicalAiDisabledHandler.java`**。本期这一步只需要**冒烟验证**：设置 `ANTHROPIC_API_KEY=` 空，curl 两个 endpoint，确认返回 503 而非 500。

**前端影响**：

两个 API 被参保人端 `frontend/components/subpages/MedicalAssistantPage.tsx` 调用（AI 医疗助手对话页）：
- `sendChatMessage()` → 自然语言对话 + 页面导航
- `analyzeReport()` → 上传体检报告 PDF/图片 AI 解读

**需要确认的业务决策**：MedicalAssistantPage 在试点范围内是否用到？
- 如果用不到 → 本期禁用就够了，收到 503 时前端需要能优雅展示"AI 功能暂不可用"占位符（建议本期加一个最小改动的空状态）
- 如果要用到 → 必须单独起 Sprint 解决域内 Claude 部署，本期禁用会让该页面体验断裂

**本期默认**：假设 MedicalAssistantPage **不在试点首期范围**（需要芹芹确认），本期只做后端 503 降级验证 + 前端最小空状态。如果试点需要，S50+ 起域内部署 Sprint。

#### B-3: 文档里的 zenmux 引用清理

需要更新的文件（加标记说明 zenmux 已禁用，但**不删除历史引用**，保留历史完整性）：

1. **`docs/usage.md:136`** — 把"默认 zenmux"改为"默认 template，AI 功能禁用"
2. **`Backlog/deployment-readiness-audit.md:54`** — 截断的 key 引用 mask 为 `sk-ss-v1-***[REDACTED]`
3. **`Backlog/backlog_v3_part4_G_sprint_checklist.md:3, 218`** — 在原句后加一行 `> ⚠️ 已于 S47 禁用 zenmux.ai，上线前需要满足域内部署条件才能恢复`
4. **`Backlog/managed-agents/s9-ai-claude-narrative.md`** — 同上加 note
5. **`Backlog/managed-agents/agent-scenarios-roadmap.md`** — 同上加 note
6. **`Backlog/managed-agents/README.md`** — 同上加 note

#### B-4: 文档产出 — 开发者说明 + AI 模块路线图占位

**不在 S47 决定任何 AI 建设细节**，只产出两份文档：一份给开发者看"当前状态"，一份给未来 Sprint 规划者看"这是一个独立模块，未来单独建设"。

##### B-4-a: `docs/ai-integration.md`（开发者面向，简短）

内容只有 5 段：

```markdown
# AI 集成说明

## 当前状态：整个 AI 模块禁用（S47 起）
- `summary.narrative.provider: template` → ContextualSummary ("AI 说") 走本地模板
- `anthropic.api-key: ` 空 → MedicalAnalysis / MedicalChat 调用返回 503

## 禁用后的用户可见影响
- 参保人首页"AI 说"区域：叙事文本从自然语言变为模板式，missedItems/upcomingItems/trends 等结构化字段完全不受影响
- MedicalAssistantPage（如接入）：聊天和上传报告返回 503，前端应显示"功能暂不可用"占位符

## 为什么禁用
项目早期用 zenmux.ai 外部代理，属于合规红线。S47 彻底断开这条链路。

## AI 功能未来怎么办
**作为一个独立的开发模块**留给未来独立 Sprint 处理。
详见 `Backlog/managed-agents/ai-module-roadmap.md`。

## 硬性禁止事项
- 不得使用任何外部公网 Claude 代理（zenmux / openrouter / 302.ai / yunwu.ai 等）
- 不得在 application-*.yml 里硬编码任何 api-key
- 不得为了 dev 方便临时启用外部代理 —— "临时方案"会跟着上线
```

##### B-4-b: `Backlog/managed-agents/ai-module-roadmap.md`（未来 AI 模块占位文档）

这份是本期 S47 核心的**项目管理产出**，内容是"AI 模块作为一个独立开发包的骨架",**不设 Sprint 编号、不设时间线、不做任何建设决策**。骨架结构：

```markdown
# AI 模块开发路线图（占位文档）

> 本文档建立于 2026-04-12（S47）
> 目的：明确"AI 模块"作为独立开发单元的边界，为未来 Sprint 决策提供起点
> **状态**：未启动，等待前置条件满足

## 模块范围

本模块包含 GRYBY 项目所有依赖大模型能力的功能：

### 1. ContextualSummary 跨端叙事（"AI 说"）
- 入口：参保人首页、跨端上下文
- 代码：`ClaudeNarrativeClient` / `NarrativeClientConfig` / `ContextualSummaryService`
- 业务价值：将结构化健康数据转译为自然语言摘要，降低用户阅读负担

### 2. MedicalAssistantPage 参保人 AI 助手
- 入口：参保人端 AI 助手对话页
- 代码：`MedicalChatService` / `MedicalAnalysisService` + 2 个 Controller
- 业务价值：对话式问诊 + 报告解读 + 带导航能力的助手

## 当前状态（S47 定格）

所有功能整体禁用。禁用方式见 `docs/ai-integration.md`。
代码骨架完整保留，不做删除。

## 重启前必须满足的前置条件（未来 Sprint 决策前确认）

1. **合规前提**
   - 法务/合规书面确认数据不出域
   - 等保三级评审通过 AI 调用路径
   - 医保局信息中心书面批准 AI 方案

2. **技术前提**
   - Claude API 在医保局内网部署，或通过医保局认可的合规代理
   - 禁止任何外部公网代理
   - 网络隔离 + 审计日志满足等保要求

3. **业务前提**
   - 试点首期已验证 H/P/R 分 + CareGap + 长护闭环
   - 业务方明确 AI 功能的 KPI 和舆情风险兜底方案
   - 有专门负责 AI 相关客诉的响应流程

## 未来 Sprint 规划骨架（只占位，不填实）

以下三个 Sprint 是未来可能的拆分，但**不在 S47 做任何承诺**：

- **AI-S1：域内部署评估** — 调研 Claude 域内部署 / 国产开源模型 / Managed Agents 等方案
- **AI-S2：配置 + 恢复链路** — 选定方案后做配置、Bean 激活、冒烟测试
- **AI-S3：前端接入 + 用户体验** — MedicalAssistantPage 优化、空状态兜底、错误处理

启动 AI-S1 的信号：试点首期结束 + 上述前置条件全部满足。

## 不在本模块讨论的问题

- 业务端点的**结构化字段真实化**（那是 L2 数据真实化 Sprint 的事，已在 S37~S46 完成）
- **规则引擎里的"智能决策"**（那是 RuleExecutionService 的职责，不依赖大模型）
- **数据分析驾驶舱**（那是 Dashboard Sprint 的事，和 AI 模块独立）
```

**改动文件**：

| 文件 | 动作 |
|---|---|
| `backend/src/main/resources/application-dev.yml` | provider=template + api-key 占位符 + base-url 改默认 + 加注释骨架 |
| `backend/src/main/java/com/hgi/healtharchive/domain/medical/MedicalAiDisabledHandler.java` | 新建，Controller 异常处理 |
| `docs/ai-integration.md` | 新建 |
| `docs/usage.md` | L136 改文字 |
| `Backlog/deployment-readiness-audit.md` | L54 mask key |
| `Backlog/backlog_v3_part4_G_sprint_checklist.md` | L3, L218 加 note |
| `Backlog/managed-agents/s9-ai-claude-narrative.md` | 加 note |
| `Backlog/managed-agents/agent-scenarios-roadmap.md` | 加 note |
| `Backlog/managed-agents/README.md` | 加 note |

**验证**：

```bash
# 1. zenmux 引用清零（非文档注释的运行时引用）
grep -rn "zenmux" backend/src/main/resources/ backend/src/main/java/
# 预期：0 匹配（注释里的"历史遗留"说明除外）

# 2. 启动后端，ContextualSummary 调用走 template
mvn spring-boot:run -Dspring-boot.run.profiles=dev
# 日志预期：[NarrativeClient] using TemplateNarrativeClient

# 3. 调用 ContextualSummary API
curl http://localhost:8080/api/v1/enrollee/contextual-summary?personaKey=li_mother&since=0
# 预期：返回 200 + 模板式叙事文本（非异常）

# 4. 调用 MedicalAnalysis（如该 endpoint 存在）
curl -X POST http://localhost:8080/api/v1/medical/analyze -F "file=@test.pdf"
# 预期：返回 503 + {"error": "AI_FEATURE_DISABLED", ...}

# 5. ai-integration.md 存在
test -f docs/ai-integration.md && echo "✅ exists"
```

---

### S47-C: application-prod.yml 创建（D2-03 + D2-05 + D2-07）

**目标**：给生产环境一份独立、安全的配置文件，今后 prod 部署只认这份。

**新建 `backend/src/main/resources/application-prod.yml`**：

```yaml
spring:
  datasource:
    url: ${MYSQL_URL}
    username: ${MYSQL_USER}
    password: ${MYSQL_PASSWORD}
  jpa:
    hibernate:
      ddl-auto: validate  # 生产必须 validate，禁止 update/create
    show-sql: false
  sql:
    init:
      mode: never  # D2-07: 生产绝对禁止加载 data.sql 演示种子
  flyway:
    enabled: true
    locations: classpath:db/migration
    baseline-on-migrate: false  # 生产禁止 baseline，必须迁移历史完整
    validate-on-migrate: true

hgi:
  jwt:
    secret: ${JWT_SECRET}  # 必须从 env 注入，没有 fallback
    access-token-ttl: 3600  # 生产 1 小时，不是 dev 的 24 小时
  rule-engine:
    mode: remote
    base-url: ${RULE_ENGINE_URL}
    api-key: ${RULE_ENGINE_API_KEY}

anthropic:
  api-key: ${ANTHROPIC_API_KEY}
  base-url: ${ANTHROPIC_BASE_URL:https://api.anthropic.com}

# CORS 生产化（D2-05）
cors:
  allowed-origins: ${CORS_ALLOWED_ORIGINS}  # 必须显式配置，如 "https://gryby.xxx.cn"
  allowed-methods: GET,POST,PUT,PATCH,DELETE,OPTIONS
  allowed-headers: "*"
  allow-credentials: true
  max-age: 3600

logging:
  level:
    com.hgi: INFO  # 生产不开 DEBUG
    org.springframework.security: WARN
  file:
    name: /var/log/gryby/backend.log

springdoc:
  api-docs:
    enabled: false  # 生产关闭 Swagger
  swagger-ui:
    enabled: false

server:
  port: 8080
  servlet:
    context-path: /api/v1
  error:
    include-stacktrace: never  # 生产不返回堆栈
    include-message: never
```

**改动现有 CORS 代码**：

查找 `backend/src/main/java/com/hgi/healtharchive/security/` 下的 CORS 配置类（预期是 `SecurityConfig.java` 或 `CorsConfig.java`），把硬编码的 `localhost:3000` 改为读取 `cors.allowed-origins` 属性，支持逗号分隔的多域名。

**⚠️ 不做**：
- 本期不部署到实际 prod 环境
- 本期不对 `application-prod.yml` 做 smoke test（需要 MySQL+Redis+Rule Engine 真实环境）
- 验证方式是**代码审查 + 配置 lint**，确保生效时配置正确

**验证**：
- `application-prod.yml` 存在且符合上述结构
- CORS 配置类读取 `@Value("${cors.allowed-origins}")` 而非硬编码
- `grep -n "localhost:3000" backend/src/main/java/com/hgi/healtharchive/security/` → 仅 dev 相关处残留（如有 SecurityConfig 默认值）
- 启动 dev profile 仍正常工作（prod profile 未激活）

---

### S47-D: `.env.example` 规范化 + README 补充

**目标**：新开发者 clone 仓库后，能通过 `.env.example` 和 README 的说明 30 分钟内跑起来，不需要问任何人"我应该填什么值"。

**改动**：

1. **`backend/.env.example`** — 清理所有真实值，改占位符，每行加注释说明来源：
   ```bash
   # === Database (MySQL) ===
   MYSQL_URL=jdbc:mysql://localhost:3306/hgi_health_archive?useUnicode=true&characterEncoding=UTF-8&serverTimezone=Asia/Shanghai&useSSL=false
   MYSQL_USER=hgi_app
   MYSQL_PASSWORD=your-mysql-password  # 本地 dev 任意设，prod 走密钥管理

   # === JWT ===
   # 至少 32 字符；开发可沿用下面示例，生产必须独立生成
   JWT_SECRET=dev-secret-change-in-prod-must-be-32chars!!

   # === Anthropic (Claude API) ===
   # 开发可留空，此时 ContextualSummary 等服务走 template fallback
   # 生产从密钥管理系统注入
   ANTHROPIC_API_KEY=

   # === Rule Engine ===
   RULE_ENGINE_URL=http://127.0.0.1:8090
   RULE_ENGINE_API_KEY=change-me
   ```

2. **新建/更新 `backend/README.md`** 或在仓库根 README 加一段 "Local Development Setup"：
   - 说明 `cp .env.example .env` → 填值 → `source .env` → 启动
   - 说明 `application-dev.yml` 已外部化，敏感值从 env 读取
   - 列出必需 env var 清单

**验证**：新人按 README 能在不求助的情况下启动 dev 后端。

---

### S47-E: Go-Live Gate 快照文档（本期核心产出）

**目标**：产出一份**一页可读**的上线前状态快照，用于每个 Sprint 结束时对照检查"还剩什么阻塞上线"。

**定位与 `go-live-master-checklist.md` 的区别**：

| 维度 | master-checklist.md | go-live-gate-snapshot.md（本期新建） |
|---|---|---|
| 粒度 | 56 项完整台账 | 仅 P0 阻塞 + P1 推荐 |
| 更新频率 | Sprint 完成后补 | 每个 Sprint 结束时刷新一次 |
| 目标读者 | 项目经理做规划 | 所有人做"go/no-go"决策 |
| 长度 | 长表 | 一页快照 |
| 作用 | 工作台账 | 决策仪表盘 |

**新建 `Backlog/go-live-gate-snapshot.md`**（目标 ≤150 行）：

```markdown
# Go-Live Gate Snapshot

> **最后更新**：2026-04-12（S47 完成时刷新）
> **用途**：回答一个问题 —— "现在可以上线吗？"
> **更新责任**：每个 Sprint 结束由该 Sprint 负责人刷新对应条目
> **色标规则**：🔴 P0 阻塞 ｜ 🟡 P1 推荐先做 ｜ 🟢 已完成

---

## 总体结论（本次快照）

**可否上线**：❌ 不可
**P0 阻塞项数**：X（其中代码类 Y，合规类 Z）
**距离最小可上线状态**：预计还需 N 个 Sprint

---

## P0 硬阻塞（必须全绿才能部署）

### 代码与配置

| 项 | 状态 | 负责 | 关联 Sprint |
|---|---|---|---|
| D2-01 密钥清理 + 环境变量化 | 🟢 S47 完成 | 开发 | S47 |
| D2-02 用户表 + bcrypt + 角色权限 | 🔴 AuthService 4 用户明文硬编码 | 开发 | S48 计划 |
| D2-03 application-prod.yml | 🟢 S47 完成 | 开发 | S47 |
| D2-04 Spring Security RBAC 补全 | 🔴 URL 级已有，缺 API 限流 + Swagger 生产关闭 | 开发 | S48 计划 |
| D2-05 CORS 配置生产化 | 🟢 S47 完成 | 开发 | S47 |
| D2-06 Flyway migration 种子分离 | 🔴 30+ migration 中配置/演示混杂 | 开发 | S48 或 S49 |
| D2-07 data.sql 生产禁用 | 🟢 S47 完成（prod init.mode: never） | 开发 | S47 |
| D2-08 Docker Compose 密码环境变量化 | 🟢 S47 完成 | 开发 | S47 |

### 数据与合规

| 项 | 状态 | 负责 | 备注 |
|---|---|---|---|
| D3-01 等保三级差距分析 | 🔴 未开始 | 安全团队 | 外部依赖 |
| D3-05 数据交互方式确认 | 🔴 Q1-Q7 待医保局回复 | 芹芹 | 外部依赖 |
| D3-06 脱敏样例数据 | 🔴 未获取 | 医保局 | 外部依赖 |

### 外部阻塞汇总

外部依赖（非开发可控）：Y 项 → 都在等待医保局/安全团队回复
内部开发阻塞：X 项 → S48+S49 计划覆盖

---

## P1 强烈推荐（部署前做完风险显著降低）

| 项 | 状态 | 关联 Sprint |
|---|---|---|
| D2-09 Docker 镜像 + 部署脚本 | 🟡 仅 dev 用 start_sh.sh | — |
| D2-10 Actuator 健康检查 | 🟡 未启用 | S48 候选 |
| D2-11 日志规范化 | 🟡 show-sql: true | 随 S47 prod 配置部分解决 |
| D2-12 SSL/TLS | 🟡 HTTP 明文 | 部署期 |
| D2-13 数据备份方案 | 🟡 无 | 运维 |
| D2-17 安全扫描 | 🟡 未做 | 安全团队 |
| D2-18 Claude API 域内替代（zenmux 链路） | 🟢 **S47 已禁用（代码骨架保留）**，恢复需满足域内部署合规条件 | S50+ 条件允许时恢复 |

---

## 业务完成度（D1）

| 维度 | 状态 |
|---|---|
| L2 数据真实化 | 🟢 ~94%（S46 后） |
| L3 业务闭环 | 🟢 ~92% |
| L4 运营化 | 🟡 ~38% |

业务侧不是上线阻塞（已足够），但剩余 L4 运营化会影响首月运营体验。

---

## 决策建议

1. **内部开发阻塞清完前，不启动部署准备**
2. **外部依赖并行推进**，不等内部
3. **下一次快照更新**：S48 完成时
4. **目标**：S48 后把 P0 代码类全部转绿，届时"go/no-go"的决策权就回到外部依赖身上
```

**刷新机制**：S48/S49 等后续 Sprint 完成时，Sprint 执行者（或 Codex）必须在该 Sprint 的 commit 里同步更新本文件的对应条目。把这条规则写进快照文件的头部。

---

### S47-F: 验证 + 双 profile 启动测试 + 扫描

**验证步骤**：

```bash
# 1. 密钥清零扫描
grep -rn "sk-ss-v1\|sk-ant-" backend/src/ backend/.env.example
# 预期：0 匹配

grep -rn "hgi_app_secret_2026" backend/ docker-compose.yml
# 预期：0 匹配

# 2. .gitignore 生效
git status --ignored | grep "application-dev.local.yml"
# 预期：被 ignored

# 3. 启动 dev profile（确认外部化后仍可工作）
export MYSQL_PASSWORD=dev123
export JWT_SECRET=dev-secret-change-in-prod-must-be-32chars!!
export ANTHROPIC_API_KEY=
mvn spring-boot:run -Dspring-boot.run.profiles=dev
# 预期：启动成功，ContextualSummary 走 template fallback

# 4. 配置文件语法 lint（不执行真实部署）
# 人工检查 application-prod.yml 是否合法 YAML + 所有 ${...} 引用有定义

# 5. Go-Live Gate 文档存在性检查
test -f Backlog/go-live-gate-snapshot.md && echo "✅ exists"

# 6. 本期构建全绿
cd frontend && npx vite build --mode shanghai
mvn -pl shared-domain,backend compile -q
```

**不做的验证**：
- 真实启动 prod profile（需要真实 MySQL+Redis 生产环境）
- 真实 rotate 后的 key 调用测试（需要手动在 zenmux.ai 操作）

---

## 本期明确不做

| 不做 | 原因 | 留给 |
|---|---|---|
| **D2-02 用户表 + bcrypt + 角色权限** | 大工作量，需要新建表 + migration + 改 AuthService + 改前端登录页 + 重建种子用户 | S48（独立 Sprint） |
| **D2-04 Spring Security RBAC API 限流** | 中工作量，依赖 D2-02 完成 | S48 或 S49 |
| **D2-06 Flyway migration 种子分离** | 大工作量，需要把 30+ migration 里的演示 INSERT 拆出来 | S48 或 S49 |
| **AI 模块的任何建设工作** | 芹芹 S47 决策：**AI 功能整体作为独立开发模块，后面单独建设**。包括：域内 Claude 部署、代码模块化、恢复链路、Bean 条件激活、MedicalAssistantPage 优化、启用步骤细化等 | 未来独立 AI 模块 Sprint（`Backlog/managed-agents/ai-module-roadmap.md`） |
| **git 历史重写** | 风险高且价值低（rotate key 即可等效） | 除非芹芹明确授权 |
| **真实部署到生产环境** | 外部依赖（MySQL/Redis/证书）未就绪 | 等外部依赖 |
| **修改 AuthService 硬编码用户** | 属于 D2-02 范围 | S48 |

---

## 产出物清单

| 类型 | 文件 | 数量 |
|---|---|---|
| 后端配置修改 | `application-dev.yml`（密钥外部化 + zenmux 清零 + provider 切 template）、`application-h2.yml`（JWT 外部化）、`.gitignore`（补充）、`.env.example`（规范化） | 4 |
| 后端配置新建 | `application-prod.yml`、`application-dev.local.yml.template` | 2 |
| Java 修改 | `SecurityConfig.java` 或 `CorsConfig.java`（CORS 属性化） | 1 |
| Docker 修改 | `docker-compose.yml`（root 密码 + 应用密码 + healthcheck 3 处环境变量化） | 1 |
| 文档新建 | `Backlog/go-live-gate-snapshot.md`、`docs/ai-integration.md`、`Backlog/managed-agents/ai-module-roadmap.md` | 3 |
| 文档修改 | `backend/README.md` / 根 README 的 Local Setup 段、`docs/usage.md:136`、`Backlog/deployment-readiness-audit.md:54`（mask key）、4 个 backlog/managed-agents 文档加 zenmux 禁用 note | 7 |
| **合计** | | ~18 个文件变更 |

**手动动作（不计入 commit，但必须完成）**：
- [ ] zenmux.ai 作废旧 API key 并生成新 key
- [ ] dev MySQL 库密码修改
- [ ] 本地 `.env` 和 `application-dev.local.yml` 填入新值

---

## 验收口径

### A 档（必须完成）

**密钥清零**

1. ✅ `grep -rn "sk-ss-v1" backend/ Backlog/` → 0 匹配（含所有文档 mask）
2. ✅ `grep -rn "hgi_app_secret_2026\|hgi_root_secret_2026" backend/` → 0 匹配
3. ✅ `application-dev.yml` 所有敏感字段改为 `${ENV_VAR}` 形式
4. ✅ `application-h2.yml` JWT secret 外部化
5. ✅ `docker-compose.yml` 3 处密码（root/app/healthcheck）全部环境变量化
6. ✅ `.env.example` 无任何真实密码/key
7. ✅ `.gitignore` 正确排除 `application-dev.local.yml` 和 `.env`
8. ✅ zenmux.ai 旧 key 已作废（芹芹或开发者手动确认）

**zenmux 链路清除 + AI 功能配置化**

9. ✅ `grep -rn "zenmux" backend/src/main/resources/ backend/src/main/java/` → 0 匹配（注释里的"历史遗留"说明除外）
10. ✅ `application-dev.yml` 中 `summary.narrative.provider: template`
11. ✅ `anthropic.api-key` 和 `anthropic.base-url` 全部改占位符 + 默认官方地址
12. ✅ 冒烟验证：设 `ANTHROPIC_API_KEY=` 空后，`curl POST /medical/chat` 和 `curl POST /medical/analyze` 返回 **503** 而非 500（两个 Controller 本来就已有 try-catch，本项只做验证不加代码）
13. ✅ `docs/ai-integration.md` 存在（5 段开发者说明），`Backlog/managed-agents/ai-module-roadmap.md` 存在（未来 AI 模块占位路线图）
14. ✅ ContextualSummary API 冒烟测试返回 200（template 模式工作正常）
15. ✅ 4 个 backlog/managed-agents 文档的 zenmux 引用都加了"S47 已禁用"note

**生产配置**

16. ✅ `application-prod.yml` 存在，包含 `spring.sql.init.mode: never`、`ddl-auto: validate`、Swagger 关闭、CORS 属性化
17. ✅ CORS 配置类读取 `${cors.allowed-origins}`，生产不再硬编码 localhost
18. ✅ dev profile 启动仍正常工作（外部化后无回归）

**Go-Live Gate**

19. ✅ `Backlog/go-live-gate-snapshot.md` 存在，覆盖全部 D2 P0 + 关键 D3 项
20. ✅ 快照文件头部包含"刷新责任规则"和"最后更新时间"
21. ✅ S47 完成项在快照中已标绿（D2-01/03/05/07/08/**18**）

**构建与格式**

22. ✅ `mvn compile` + `vite build --mode shanghai/beijing` 全绿

### B 档（加分项）

14. ⬜ `application-prod.yml` 加上 `management.endpoints.web.exposure.include: health,info` 启用 Actuator 最小健康检查（D2-10 前置）
15. ⬜ 给 `ANTHROPIC_API_KEY` 不同 profile 配不同 fallback：dev 允许空、prod 强制非空（启动时校验）
16. ⬜ S47 完成后写一个极简的 `/actuator/health` 调用示例到 README

---

## 风险与降级

### 高风险项

| 风险 | 触发 | 降级 |
|---|---|---|
| **外部化后 dev 环境无法启动** | `ANTHROPIC_API_KEY` 为空导致某个 Service 抛异常 | `MedicalAnalysisService.java:46` 已有 template fallback，必须确认所有 3 个 Claude Service 都走此路径；如发现未 fallback 的，本期补 |
| **`.env.example` 改后旧开发者 env 失效** | 开发者 pull 后直接用旧 `.env`，变量名不一致 | README 明确列出新旧变量对照表 |
| **`application-prod.yml` 引入未定义的 env var** | 部署时遗漏某个 env | S47 本期不部署，但 Go-Live Gate 必须列出所有 prod env var 的完整清单 |
| **git 历史里的 key 被扫描工具发现** | GitHub secret scanning 告警 | 接受此风险（rotate 后 key 已无害）；如果 Gitee/GitHub 已告警，记录到 Go-Live Gate 的"已知遗留" |

### 不降级但必须监控的项

- AuthService 4 用户明文硬编码（D2-02）— 本期不修但是 Go-Live Gate 标红
- `dev-secret-change-in-prod-must-be-32chars!!` 这个 JWT 值已公开，绝对不允许在 prod 使用；prod 必须生成独立 secret
- git 历史中的 key 即使 rotate 也会被 SAST 工具扫出，需要接受这一告警作为"已知项"

---

## D2 台账状态更新（S47 后预期）

| 台账项 | S47 前 | S47 后 |
|---|---|---|
| D2-01 密钥清理 + 环境变量化 | 🔴 未做 | 🟢 完成 |
| D2-02 用户表 + bcrypt | 🔴 未做 | 🔴 未做（留 S48） |
| D2-03 application-prod.yml | 🔴 不存在 | 🟢 完成 |
| D2-04 RBAC 补全 | 🔴 缺项 | 🔴 缺项（留 S48） |
| D2-05 CORS 生产化 | 🔴 仅 localhost | 🟢 完成 |
| D2-06 Flyway 种子分离 | 🔴 未做 | 🔴 未做（留 S48） |
| D2-07 data.sql 生产禁用 | 🔴 默认加载 | 🟢 完成 |
| D2-08 Docker Compose 密码 | 🔴 硬编码 | 🟢 完成 |
| **D2-18 Claude API 域内替代（zenmux）** | 🔴 外部代理活跃 | 🟢 **链路已禁用**（代码骨架保留，恢复条件在 docs/ai-integration.md） |
| D2 P0 完成度 | 0/8 | **5/8** |
| D2-18 状态 | P1 活跃 | **绿（等待合规恢复）** |

---

## 与后续 Sprint 的关系

- **S48 候选**：D2-02（用户表 + bcrypt）+ D2-06（Flyway 种子分离）— 两个 D2 P0 大项，独立 Sprint
- **S49 候选**：D2-04（RBAC 补全）+ D2-10（Actuator）+ D2-11（日志规范）— D2 P1 运维小包
- **S50 候选**：驾驶舱真实化（等真实数据接入后再做）— 用户决策推迟
- **外部路线**：D3-05/06 医保局数据对接准备（不依赖内部 Sprint）
