# 11 人 E2E 完整测试链路矩阵

> **用途**:对照看每个 persona 每个功能模块是否有脚本覆盖,识别漏项。
> **最后更新**:2026-04-20 (SEED 统一迁移 P2 收尾后)
> **入口**:`bash Backlog/e2e/run-all-11-persona.sh`(一键跑所有)

---

## 1. 现有脚本清单

| # | 脚本 | 覆盖 persona | Phase/Step 数 | 核心验证链路 |
|---|---|---|---|---|
| 01 | `01-li-father-lifecycle.sh` | li_father (李长护) | 6 Phase · 30 step | 基线分层 → 家医转诊 → 参保感知 → 长护评估 → 照护师执行 → KPI 回收 |
| 02 | `02-li-mother-lifecycle.sh` | li_mother (王双控) | 6 Phase · 25 step | 基线分层 → HbA1c 检查 → 参保感知 → 专科复诊 → 保险推荐 → KPI+Gap 终态 |
| 03 | `03-li-mother-insulin.sh` | li_mother (王双控) | 3 Phase | baseline → T0 胰岛素录入 → T+D 重跑对比(监控场景) |
| **04** | `04-li-healthy-family-lifecycle.sh` | li_main + li_wife + li_child(健康三口) | 3×6 step=18 | L0/R0 断言 + 0 gap + 0 pathway + CFE 疾病类全 FALSE(负向验证) |
| **05** | `05-workflow-plan-bundle-lifecycle.sh` | li_mother(王双控) | 6 Phase · 20 step | orchestrate → Plan 创建 → Bundle 附着 → Step complete → 幂等 → Plan close 级联(方案 B 验证) |
| **06** | `06-pathway-stage-transition.sh` | li_father(李长护) | 6 Phase · 14 step | Pathway 状态机 · evaluate-stages · stageChangeCount · history 审计 · 幂等 · PW_HTN+PW_STROKE 并行 |
| **07** | `07-bf01-single-disease-lifecycle.sh` | bf01_zhou/wu/zhao(周压控/吴糖控/赵冠心) | 3×6=18 step | 单病 L0/R0 · gap_count 合理 · 目标 feature TRUE · 其他 FALSE · pathway 单路径 |
| **08** | `08-profile-multimorbidity-lifecycle.sh` | liu_h3/chen_lipid/zhao_ascvd(刘三高/陈一脂/赵四病) | 3×6+2=20 step | 多病共病 H3/MULTI · 多 pathway 并行入组 · 赵四病 Plan B 编排审计 |
| **09** | `09-admin-drawer-coverage.sh` | 11 protagonist + 2 anonymous | 13×5=65 step | GET /admin/enrollees/{key} · 顶级字段齐全 · card.name 白名单真名/匿名脱敏 · hgi 非空 · tasks/events 为 array |
| 99 | `99-multi-persona-matrix.sh` | 全 **11 人** | 288 断言 | CFE 真值矩阵 + gap_count range + pathway must + features_true/false(数据驱动) |
| — | `cross-workflow-1-audit.sh` | 多人 | — | 跨端交互对账矩阵预检 |
| — | `cross-workflow-2-execute.sh` | 多人 | — | 跨端数据对象闭环验证 |

---

## 2. 11 人 × 功能覆盖矩阵

> ✅ = 有 E2E 脚本覆盖;⚠️ = 仅 99-matrix 断言未走流程;❌ = 无覆盖

| 功能模块 | 李健 | 张安康 | 李小康 | 李长护 | 王双控 | 周压控 | 吴糖控 | 赵冠心 | 刘三高 | 陈一脂 | 赵四病 |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| **基线打分分层** (H/P/R) | ✅ 04 | ✅ 04 | ✅ 04 | ✅ 01 | ✅ 02 | ✅ 07 | ✅ 07 | ✅ 07 | ✅ 08 | ✅ 08 | ✅ 08 |
| **CFE feature 评估** | ✅ 04 | ✅ 04 | ✅ 04 | ✅ 06 | ⚠️ 99 | ✅ 07 | ✅ 07 | ✅ 07 | ✅ 08 | ✅ 08 | ✅ 08 |
| **CareGap 评估** | ✅ 04 | ✅ 04 | ✅ 04 | ✅ 01 | ✅ 02 | ✅ 07 | ✅ 07 | ✅ 07 | ✅ 08 | ✅ 08 | ✅ 08 |
| **CareGap 状态机关闭** | — | — | — | ✅ 01 CBVD | ✅ 02 DM/HTN | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **Pathway 入组断言** | ✅ 04 | ✅ 04 | ✅ 04 | ⚠️ 99 | ✅ 02 | ⚠️ 99 | ⚠️ 99 | ⚠️ 99 | ⚠️ 99 | ⚠️ 99 | ⚠️ 99 |
| **Pathway 阶段推进** | — | — | — | ✅ 06 | ⚠️ 可跑 06 模板 | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ |
| **Workflow/Plan/Bundle** | — | — | — | ⚠️ | ✅ 05 | ⚠️ 可跑 05 模板 | ⚠️ | ⚠️ | ⚠️ | ⚠️ | ⚠️ |
| **Profile Tasks 每日任务** | ❌ | ❌ | ❌ | ✅ 01 | ✅ 02 | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **家医签约** (V173 已补数据) | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **家医工单(工单+派单)** | — | — | — | ✅ 01 | ✅ 02 | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **转诊流程(医共体)** | — | — | — | ✅ 01 | ✅ 02 | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **长护 申请→评估→派单→服务** | — | — | — | ✅ 01 | — | — | — | — | — | — | — |
| **医生 KPI** | — | — | — | ✅ 01 | ✅ 02 | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **照护师 KPI** | — | — | — | ✅ 01 | — | — | — | — | — | — | — |
| **消息推送 inbox** | ❌ | ❌ | ❌ | ✅ 01 | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **保险产品推荐** | ❌ | ❌ | ❌ | ❌ | ✅ 02 | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **管理端抽屉详情渲染** | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **周报 / 年度账单** | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **AI 助手 / aiNarrative** | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |

---

## 3. 明显漏项清单(按优先级)

### 🟢 P0 · 已补齐(2026-04-20)

1. ~~**Workflow/Plan/Bundle E2E**~~ · ✅ **已补** `05-workflow-plan-bundle-lifecycle.sh` 20 step 全绿
2. ~~**Pathway 阶段推进链路**~~ · ✅ **已补** `06-pathway-stage-transition.sh` 14 step 全绿

### 🟠 P1 · BF01 单病三人 + 画像三人 lifecycle

3. **BF01 单病三人**(周压控/吴糖控/赵冠心):只有 99-matrix 断言,无 lifecycle 脚本。这三人本来是"单病干净画像"最适合做 CareGap 状态机 + Gap 关闭回环:
   - `07-bf01-single-disease-lifecycle.sh` · 三人一脚本走"CareGap 打开→任务触发→数据回传→Gap CLOSED"

4. **画像多病三人**(刘三高/陈一脂/赵四病):没有 lifecycle,只有断言。赵四病是最复杂用例(CHD+HTN+DM+LIPID 四病共病 + Workflow Plan 互斥分组主角):
   - `08-zhao-sibing-ascvd-lifecycle.sh` · 赵四病专项(ASCVD pathway + Plan B 互斥测试)

### 🟡 P2 · 运营 + 管理端纵深

5. **管理端抽屉详情 E2E** — 11 人抽屉渲染至今无脚本验证,靠人工点击。建议:
   - `09-admin-drawer-coverage.sh` · 遍历 11 人点 /admin/enrollees/{key}/detail 断言不白屏、字段齐全

6. **周报 / 年度账单 / AI 助手 aiNarrative** — 长尾参保人端功能,完全未测

7. **家医签约实例 E2E**(V173 已补数据但无流程验证):
   - `10-med-contracts-lifecycle.sh` · 创建→续签→过期→重新签约

---

## 4. 当前可跑的一键命令

```bash
# 单人深度 lifecycle(跑已有脚本)
bash Backlog/e2e/01-li-father-lifecycle.sh        # 李长护 · 长护全链路
bash Backlog/e2e/02-li-mother-lifecycle.sh        # 王双控 · 双病管控
bash Backlog/e2e/03-li-mother-insulin.sh          # 王双控 · 胰岛素专项
bash Backlog/e2e/04-li-healthy-family-lifecycle.sh  # 李家健康三口

# 全 11 人断言矩阵(快,约 30 秒)
bash Backlog/e2e/99-multi-persona-matrix.sh

# 一键跑所有(估 3-5 分钟)
bash Backlog/e2e/run-all-11-persona.sh
```

## 5. 建议的"每日体检"跑法

**开发中**:
```bash
bash Backlog/e2e/99-multi-persona-matrix.sh
# 期望 PASS=11/11,任何 FAIL 立即回滚排查
```

**每 Sprint 收尾**:
```bash
bash Backlog/e2e/run-all-11-persona.sh
# 汇总所有 lifecycle + matrix,产出体检报告
```

**Pilot 上线前**:
- 全量 P0 漏项脚本开发完成(workflow-plan / pathway-transition / BF01 / 画像三人)
- 人工点击管理端抽屉走通 11 人
- 跨端联动(cross-workflow 1+2)至少跑一次
