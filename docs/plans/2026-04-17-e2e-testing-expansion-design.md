# 端到端测试扩展设计 — Persona 生命周期 + 两仓对账

> **日期**：2026-04-17
> **作者**：Claude Opus 4.7 (1M) × 芹芹
> **背景**：在 2026-04-16（d8ac2041）10 条手工业务线脚本基础上，扩展为 Claude 自动执行、按 Persona 生命周期组织、跨 GRYBY × HGI-RuleEngine 两仓对账的长链路 E2E 测试。

---

## 1. 目标

用 curl + jq + bash 自动化脚本，以"李大爷 / 王大妈完整生命周期"为主线，在一条脚本内跨参保人 / 家医 / 照护师 / 管理四端角色切换 token，端到端验证：

1. **GRYBY 后端**每一步 API 的 HTTP 2xx + 关键字段非空 + 业务语义正确
2. **跨业务线一致性**（CareGap 关了但转诊没触发 / 照护师派了单但照护计划没生成 / KPI 漏算等）
3. **与 HGI-RuleEngine 规格对账**（GRYBY 实际产出的分层、CareGap、Pathway 是否与治理台 401 条规则定义一致）

---

## 2. 已锁定决策

| # | 维度 | 决策 | 理由 |
|---|---|---|---|
| 1 | 执行者 | Claude 自己跑 curl + jq + bash | 我能连续跑几百个断言并自动迭代，避免人工测试瓶颈 |
| 2 | 组织方式 | 按 persona 生命周期切（最长链路） | 能报出跨业务线 bug（如 CareGap 关闭→转诊未触发），而单业务线脚本报不出 |
| 3 | Persona 覆盖 | 李大爷 li_father（R3 脑卒中） + 王大妈 li_mother（R2 糖尿病） | 昨天已测的 2 个 persona，焦点最深，生命周期最长 |
| 4 | 断言深度 | 深层业务语义断言 | 要报出"HTTP 200 但数据错了"类 bug（如 R 应为 R3 实际出 R2） |
| 5 | 两仓交互形态 | 规格对账（非 API 调用） | HGI-RuleEngine 是纯前端、无运行时；通过读取其 TS 常量生成基线，对比 GRYBY 输出 |
| 6 | 角色切换 | 一条脚本内持 4 个 token，按步骤切换 | 确保跨角色动作一次性试完，贴近真实协作流 |
| 7 | 脚本位置 | `Backlog/e2e/` | 与 `Backlog/test-docs/` 同域，与 `docs/test-scripts/` 手工脚本区分 |
| 8 | BUG 处理 | 跑完出清单，芹芹决策优先级 | 遵循系统底座 6 原则 P3（高风险人工确认） |

---

## 3. 技术架构

### 3.1 两仓关系

```
HGI-RuleEngine (/Users/qq.huang/HGI-RuleEngine)
  ├─ 纯前端 React 19 + TS
  ├─ 401 条规则以 TypeScript 常量形式硬编码
  ├─ 运行在 localhost:5173（治理台）
  └─ 无后端、无 API

GRYBY (/Users/qq.huang/COPY-practice)
  ├─ 后端 Spring Boot 3 + MySQL 8，localhost:8080
  ├─ DefaultLocalEngineBridge 264 行真实现（未提交）
  └─ 同样 401 条规则以 Java 常量/配置硬编码

两仓"交互" = 规格对账（非运行时 RPC）：
  HGI-RuleEngine 定义（规格） vs GRYBY 执行（行为） → 差异即 bug
```

### 3.2 三文件脚本矩阵

| 文件 | 类型 | 职责 | 预估步骤 |
|---|---|---|---|
| `Backlog/e2e/00-rules-ledger.py` | Python | 扫 HGI-RuleEngine `src/` TS 文件，抽取 R 分层 / CareGap / Pathway / 服务推荐规则为 JSON 基线 | 一次性生成 |
| `Backlog/e2e/01-li-father-lifecycle.sh` | Bash | 李大爷 R3 完整生命周期，4 角色切换 | ~30 步 |
| `Backlog/e2e/02-li-mother-lifecycle.sh` | Bash | 王大妈 R2 完整生命周期，3 角色切换（无照护师） | ~25 步 |

### 3.3 断言三件套

每步 curl 都验证：
```bash
# 1. HTTP 状态
[[ "$HTTP_CODE" == "200" ]] || fail "step N: HTTP $HTTP_CODE"

# 2. 关键字段存在非空
[[ $(echo "$BODY" | jq -r '.data.rTier // empty') ]] || fail "step N: rTier missing"

# 3. 业务语义对账（从 00-rules-ledger.py 读基线）
ACTUAL=$(echo "$BODY" | jq -r '.data.rTier')
EXPECTED=$(jq -r '.li_father.rTier' rules_ledger.json)
[[ "$ACTUAL" == "$EXPECTED" ]] || fail "step N: rTier $ACTUAL ≠ baseline $EXPECTED"
```

### 3.4 李大爷生命周期（30 步示意）

**Phase A — 基线打分（Admin 视角，5 步）**
1. Admin 登录取 token
2. POST `/admin/pipeline/li_father/run-full` 触发全引擎
3. GET `/admin/hgi/li_father/score` → 断言 R=R3、H ∈ [52,56]
4. GET `/admin/stratification/li_father` → 断言 layer=L3、含 STROKE_SEQUELAE
5. GET `/admin/caregap/li_father/evaluate` → 断言触发 Stroke_FU + HTN_BP_Q2 + LDL_CHECK

**Phase B — 家医发起转诊（Doctor 视角，5 步）**
6. Doctor 登录
7. GET `/doctor/dashboard` → 李大爷应在高危队列
8. POST `/doctor/referral/create` 发起转诊
9. 回到 Admin 验证 `/admin/referral/pending` 包含此单
10. Admin 审批通过

**Phase C — 参保人端感知（Enrollee 视角，4 步）**
11. li_father token GET `/health/li_father/inbox` → 断言收到"转诊已审批"消息
12. GET `/health/li_father/referrals/active` → 断言 APPROVED
13. POST 预约
14. 模拟就诊完成归档

**Phase D — 长护评估触发（Doctor + Admin，6 步）**
15-20. 家医触发长护评估 → 管理员审核 → 通过 → 生成照护计划

**Phase E — 照护师执行（Caregiver 视角，6 步）**
21-26. 派单 → 签到 → 执行 → 签离 → 参保人确认

**Phase F — KPI + CareGap 回收（Admin + Doctor，4 步）**
27. Admin GET `/admin/kpi/team-monthly` → 断言照护师 KPI 已计入
28. Admin GET `/admin/caregap/li_father/evaluate` → 断言 Stroke_FU 已 CLOSED
29. Doctor GET `/doctor/kpi` → 断言家医 KPI 已计入转诊
30. 终态快照 GET `/admin/persona/li_father/snapshot`

**关键跨业务线断言**：
- 步 28 CareGap CLOSED 必须由步 26 参保人确认动作触发（而非人工关）
- 步 29 家医 KPI 必须含步 8 的转诊积分
- 步 27 照护师 KPI 必须含步 24 上门签到积分

### 3.5 王大妈生命周期（25 步示意，无长护线）

Phase A 打分 → Phase B 慢病随访（家医） → Phase C 参保人用药 CareGap → Phase D 保障产品推荐 → Phase E HbA1c 检查闭环 → Phase F KPI 回收

---

## 4. 执行节奏

### 阶段 1：准备（Claude 独立，~30 分钟）
- 启动后端（`./start_sh.sh --skip-build` 后台）
- 写 `00-rules-ledger.py`，扫 HGI-RuleEngine TS → 生成 `rules_ledger.json`
- 写 `01-li-father-lifecycle.sh`、`02-li-mother-lifecycle.sh`

### 阶段 2：执行 + 报告（Claude 独立，~20 分钟）
- 跑 01，实时输出 PASS/FAIL
- 跑 02，同上
- 汇总 `Backlog/e2e/bug-report-2026-04-17.md`（按严重度排序）

### 阶段 3：决策 + 修复（人机协作）
- 芹芹选择优先级（全量 / P0 / 按模块）
- Claude 修一批 → 重跑 → 直到全绿
- 循环直到芹芹说"够了"

---

## 5. 风险与对策

| 风险 | 对策 |
|---|---|
| 后端未启动或启动失败 | 阶段 1 第一步即 health check，失败立即 abort |
| V126/V127 migration 未 commit 但已在文件系统 | 启动后端会自动编译，观察 Flyway 日志确认 migration 应用 |
| HGI-RuleEngine 规则数量多、TS 抽取难 | 00-rules-ledger.py 分模块抽，先覆盖 R 分层 + CareGap + Pathway 三大引擎 |
| persona 种子数据缺失 | 用 `data.sql` 或 API seed endpoint 补齐；data.sql 报错"后续全丢"是已知陷阱（feedback #3）|
| 修了 Java 忘重启后端 | 脚本头部加 reminder 注释，修复后 Claude 主动重启 |

---

## 6. 通过标准

- 阶段 2 完成：01 + 02 脚本能跑到末尾（不提前 abort），BUG 清单生成
- 阶段 3 完成：P0 BUG 全修（芹芹判定）或芹芹显式 wrap up

---

## 7. 下一步

调用 `writing-plans` skill，基于本设计生成详细实施计划（含具体文件创建、curl 命令模板、jq 断言表达式、启动顺序）。
