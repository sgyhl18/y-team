# E2E 测试扩展实施计划 — Persona 生命周期

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 用 curl + jq + bash 自动化脚本跑李大爷 + 王大妈完整生命周期（30/25 步），跨 4/3 端角色切换，每步做 HTTP + 字段 + 业务语义三重断言，产出 BUG 清单。

**Architecture:** 3 个核心文件 + 1 个 BUG 报告。`rules_ledger.json` 手工维护断言基线（30+条）；`01-li-father-lifecycle.sh` 和 `02-li-mother-lifecycle.sh` 分别 source 一个共享 `lib.sh` 提供 token 切换、三件套断言、统一日志。

**Tech Stack:** bash + jq + curl + Python3（一次性 ledger JSON 生成）；GRYBY 后端 Spring Boot localhost:8080；不启 HGI-RuleEngine 前端。

**设计文档**：`docs/plans/2026-04-17-e2e-testing-expansion-design.md`（commit cc423e1a）

**Worktree 说明**：本次在 main 分支直接执行，未开 worktree（用户已在主仓深度参与，切换打断节奏）。

---

## Task 0: 启动后端 + 冒烟测试

**Files:** 无新建，仅启动

**Step 1: 检查后端是否已在跑**
```bash
curl -s -o /dev/null -w "%{http_code}" --max-time 3 http://localhost:8080/actuator/health
```
Expected: `200` 或 `000`（未启动则继续）

**Step 2: 启动后端（若未跑）**
```bash
cd /Users/qq.huang/COPY-practice && ./start_sh.sh --skip-build
```
预期：Spring Boot 启动日志 + Flyway 应用 V126/V127（未提交的 migration）

**Step 3: 健康检查（最多等 90 秒）**
```bash
for i in {1..30}; do
  curl -s -o /dev/null -w "%{http_code}" http://localhost:8080/actuator/health | grep -q 200 && echo "UP" && break
  sleep 3
done
```
Expected: `UP`。若 90s 未 UP → 检查日志 `tail -100 backend/logs/*.log` 并 abort

**Step 4: 登录拿 admin token 验证认证链路**
```bash
TOKEN=$(curl -s -X POST http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13900139000","password":"admin123"}' | jq -r .token)
echo "TOKEN=$TOKEN"
```
Expected: token 非空、非 null

**Step 5: Commit 无**（纯启动操作）

---

## Task 1: 创建目录 + 共享库 lib.sh

**Files:**
- Create: `Backlog/e2e/lib.sh`

**Step 1: 建目录**
```bash
mkdir -p /Users/qq.huang/COPY-practice/Backlog/e2e
```

**Step 2: 写 lib.sh（~120 行，提供所有脚本共享的函数）**

核心函数签名：
```bash
# 登录拿 token；$1=phone $2=password；输出 token 到 stdout
login()

# HTTP GET 三件套断言；$1=端点路径 $2=token $3=jq字段路径 $4=expected值
# 失败 append 到 $BUG_LOG，不 exit（继续走）
assert_get()

# HTTP POST 三件套；$1=路径 $2=token $3=body $4=jq路径 $5=expected
assert_post()

# 仅 HTTP 2xx 断言（用于业务动作步骤）
post_action()

# Phase 头部打印 + 步骤计数
phase()
step()

# 最终汇总
report()
```

关键实现点：
- `BUG_LOG` 是 CSV：`timestamp,script,phase,step,url,expected,actual,severity`
- token 切换：四个全局变量 `ADMIN_TOKEN`、`DOCTOR_TOKEN`、`ENROLLEE_TOKEN`、`CAREGIVER_TOKEN`，每次 curl `-H "Authorization: Bearer $CURRENT_TOKEN"`
- 失败分级：HTTP 5xx = P0；HTTP 4xx = P1；字段缺失 = P1；语义不符 = P2（可 override）

**Step 3: 冒烟 lib.sh**
```bash
cd /Users/qq.huang/COPY-practice
bash -c "source Backlog/e2e/lib.sh && login 13900139000 admin123 | head -c 50"
```
Expected: 输出一串 token 前缀

**Step 4: Commit**
```bash
git add Backlog/e2e/lib.sh
git commit -m "test(e2e): add shared lib.sh for persona lifecycle scripts"
```

---

## Task 2: 写 rules_ledger.json（断言基线）

**Files:**
- Create: `Backlog/e2e/rules_ledger.json`

**Step 1: 手工维护基线**（覆盖李大爷 + 王大妈的关键 expected 值）

内容结构：
```json
{
  "li_father": {
    "stratification": {
      "rTier": "R3",
      "layerCode": "L3",
      "diseases": ["STROKE_SEQUELAE", "HYPERTENSION"],
      "note": "基于 HGI-RuleEngine src/data/stratification-rules.ts LAYER_META L3 = 强化干预期"
    },
    "hgiScore": { "hMin": 45, "hMax": 60, "note": "R3 应在此区间" },
    "caregaps": {
      "expected": ["Stroke_FU", "HTN_BP_Q2", "LDL_CHECK"],
      "note": "基于 frontend/rules/08-caregap-engine.md 25 条规则中 R3 触发项"
    },
    "pathways": ["Stroke_FU_Pathway"],
    "ltc": { "eligible": true, "severityMin": "M2" },
    "kpi": {
      "doctorReferralPoints": { "min": 1, "note": "发起一次转诊应加 1 分" },
      "caregiverVisitPoints": { "min": 1 }
    }
  },
  "li_mother": {
    "stratification": {
      "rTier": "R2",
      "layerCode": "L2",
      "diseases": ["T2DM", "HYPERTENSION"]
    },
    "hgiScore": { "hMin": 55, "hMax": 75 },
    "caregaps": {
      "expected": ["HbA1c_Q3", "LDL_CHECK", "Medication_PDC"],
      "note": "2 型糖尿病 R2 三大 CareGap"
    },
    "pathways": ["T2DM_Management_Pathway"],
    "insuranceRec": { "mustContain": ["糖尿病并发症险"], "note": "基于 frontend/rules/05-insurance-rules.md R2 糖尿病对口产品" }
  }
}
```

**Step 2: 读 HGI-RuleEngine 对应规则文件交叉验证基线**
Run:
```bash
grep -A2 "L3\|STROKE_SEQUELAE" /Users/qq.huang/HGI-RuleEngine/src/data/stratification-rules.ts | head -30
grep -A2 "R3\|rCoeff" /Users/qq.huang/COPY-practice/frontend/rules/03-hgi-r-score.md | head -20
```
若基线和规则原文有偏差 → 修 ledger.json，不修规则

**Step 3: Commit**
```bash
git add Backlog/e2e/rules_ledger.json
git commit -m "test(e2e): add rules_ledger.json baseline for persona assertions"
```

---

## Task 3: 写 01-li-father-lifecycle.sh 骨架

**Files:**
- Create: `Backlog/e2e/01-li-father-lifecycle.sh`

**Step 1: 脚本头 + 登录 4 token**
```bash
#!/usr/bin/env bash
set -uo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/lib.sh"

export BUG_LOG="$SCRIPT_DIR/bug-log-li-father-$(date +%Y%m%d-%H%M%S).csv"
export LEDGER="$SCRIPT_DIR/rules_ledger.json"
echo "timestamp,script,phase,step,url,expected,actual,severity" > "$BUG_LOG"

PERSONA=li_father
ADMIN_TOKEN=$(login 13900139000 admin123)
# 其他 token 待定：family doctor 账号、caregiver 账号、li_father 参保人账号
# 如果参保人端是通过 X-Persona header 切换而非单独登录，ENROLLEE_TOKEN 可能 = ADMIN_TOKEN + header
DOCTOR_TOKEN=$(login 13800138001 doctor123)  # 占位，执行时确认
CAREGIVER_TOKEN=$(login 13700137001 care123)  # 占位
ENROLLEE_TOKEN=$ADMIN_TOKEN  # 假设同 token 切 X-Persona
```

**Step 2: Phase A — 打分与分层（5 步）**
```bash
phase "A: 基线打分与分层"

step 1 "触发全引擎 pipeline"
post_action POST "/api/v1/admin/pipeline/$PERSONA/run-full" "$ADMIN_TOKEN" '{}'

step 2 "HGI 分数"
EXPECTED_R=$(jq -r '.li_father.stratification.rTier' "$LEDGER")
assert_get "/api/v1/admin/hgi/$PERSONA/score" "$ADMIN_TOKEN" '.data.rTier' "$EXPECTED_R"

step 3 "人群分层"
EXPECTED_LAYER=$(jq -r '.li_father.stratification.layerCode' "$LEDGER")
assert_get "/api/v1/admin/stratification/$PERSONA" "$ADMIN_TOKEN" '.data.populationLayer' "$EXPECTED_LAYER"

step 4 "CareGap 评估（3 个 gap 应出现）"
EXPECTED_GAPS=$(jq -r '.li_father.caregaps.expected | join(",")' "$LEDGER")
assert_get "/api/v1/admin/caregap/$PERSONA/evaluate" "$ADMIN_TOKEN" '[.data[].gapCode] | sort | join(",")' "$EXPECTED_GAPS"

step 5 "Pathway 分配"
EXPECTED_PATH=$(jq -r '.li_father.pathways[0]' "$LEDGER")
assert_get "/api/v1/admin/pathway/$PERSONA" "$ADMIN_TOKEN" '.data.enrollments[0].pathwayCode' "$EXPECTED_PATH"
```

**Step 3: 冒烟到 Phase A 末**
```bash
bash Backlog/e2e/01-li-father-lifecycle.sh 2>&1 | tee /tmp/e2e-run.log
```
Expected: 打印 "Phase A: 5 步"，无 bash syntax error；BUG_LOG 可能有断言失败（正常，这是要报的 bug）

**Step 4: Commit 骨架**
```bash
git add Backlog/e2e/01-li-father-lifecycle.sh
git commit -m "test(e2e): add li_father lifecycle script skeleton (Phase A)"
```

---

## Task 4: 01 脚本 Phase B—F 增量

**Files:** 修改 `Backlog/e2e/01-li-father-lifecycle.sh`

**Step 1: Phase B — 家医转诊（5 步）**
```bash
phase "B: 家医发起转诊"

step 6 "家医 Dashboard 李大爷在高危队列"
assert_get_contains "/api/v1/doctor/dashboard/high-risk" "$DOCTOR_TOKEN" "$PERSONA"

step 7 "家医发起转诊"
REFERRAL_RESP=$(curl -sS -H "Authorization: Bearer $DOCTOR_TOKEN" \
  -H 'Content-Type: application/json' \
  -X POST "http://localhost:8080/api/v1/doctor/referral/create" \
  -d "{\"personaKey\":\"$PERSONA\",\"toDept\":\"神经内科\",\"reason\":\"脑卒中随访\"}")
REFERRAL_ID=$(echo "$REFERRAL_RESP" | jq -r '.data.id')
[[ -n "$REFERRAL_ID" && "$REFERRAL_ID" != "null" ]] || bug "Phase B step 7" "转诊创建失败" "$REFERRAL_RESP" P0

step 8 "管理端应收到待审批"
assert_get_contains "/api/v1/admin/referral/pending" "$ADMIN_TOKEN" "\"$REFERRAL_ID\""

step 9 "管理员审批通过"
post_action POST "/api/v1/admin/referral/$REFERRAL_ID/approve" "$ADMIN_TOKEN" '{}'

step 10 "审批后状态 = APPROVED"
assert_get "/api/v1/admin/referral/$REFERRAL_ID" "$ADMIN_TOKEN" '.data.status' "APPROVED"
```

**Step 2: Phase C — 参保人感知（4 步）**
- 11: 参保人 inbox 应收到"转诊已审批"消息
- 12: `/api/v1/health/$PERSONA/referrals/active` 状态 APPROVED
- 13: 预约接口调用
- 14: mock 就诊归档

**Step 3: Phase D — 长护评估（6 步）**
- 15-17: 家医触发长护风险评估
- 18-20: 管理员审核通过 + 照护计划生成

**Step 4: Phase E — 照护师执行（6 步）**
- 21: 照护师 dashboard 应有李大爷派单
- 22-24: 签到 → 执行 → 签离
- 25: 参保人确认
- 26: CareGap `Stroke_FU` 应自动转 CLOSED（关键跨业务线断言）

**Step 5: Phase F — KPI 回收（4 步）**
- 27: 照护师 KPI 含本月上门积分
- 28: 家医 KPI 含转诊积分
- 29: CareGap 3 个 gap 终态（1 CLOSED + 2 PENDING/DUE）
- 30: persona snapshot 完整性

**Step 6: 跨 phase 断言（关键）**
脚本末尾额外验证：
```bash
# Step 26 触发的 CareGap CLOSE 必须来自 Step 25 确认（追溯 close_reason）
CLOSE_REASON=$(curl ... | jq -r '.data[0].closeReason')
[[ "$CLOSE_REASON" =~ "ENROLLEE_CONFIRMED" ]] || bug "跨业务线" "CareGap 关闭原因不是参保人确认" "$CLOSE_REASON" P0
```

**Step 7: 完整跑一遍**
```bash
bash Backlog/e2e/01-li-father-lifecycle.sh
cat Backlog/e2e/bug-log-li-father-*.csv | column -t -s,
```

**Step 8: Commit**
```bash
git add Backlog/e2e/01-li-father-lifecycle.sh
git commit -m "test(e2e): complete li_father lifecycle 30-step script"
```

---

## Task 5: 写 02-li-mother-lifecycle.sh（25 步）

**Files:**
- Create: `Backlog/e2e/02-li-mother-lifecycle.sh`

与 01 同构，差异：
- 无长护线（R2 不够重度）→ 省 6 步
- 多"保障产品推荐"一步：POST `/api/v1/health/$PERSONA/insurance-recommendations` 应返回含"糖尿病并发症险"
- CareGap 主集：HbA1c_Q3 / LDL_CHECK / Medication_PDC（PDC < 0.8 触发 warn 标签）
- Phase E 改成"HbA1c 检查闭环"：家医下医嘱 → 参保人到院 → 化验结果回传 → CareGap HbA1c_Q3 关闭

**Step 1-6:** 复刻 01 的 Phase 架构，改为 25 步
**Step 7: Commit**
```bash
git add Backlog/e2e/02-li-mother-lifecycle.sh
git commit -m "test(e2e): add li_mother lifecycle 25-step script"
```

---

## Task 6: 跑 01 + 02 生成 BUG 报告

**Files:**
- Create: `Backlog/e2e/bug-report-2026-04-17.md`

**Step 1: 跑 01**
```bash
bash Backlog/e2e/01-li-father-lifecycle.sh 2>&1 | tee Backlog/e2e/run-01-$(date +%H%M).log
```

**Step 2: 跑 02**
```bash
bash Backlog/e2e/02-li-mother-lifecycle.sh 2>&1 | tee Backlog/e2e/run-02-$(date +%H%M).log
```

**Step 3: 汇总 bug-report-2026-04-17.md**

格式：
```markdown
# E2E 测试 BUG 清单 — 2026-04-17

## 总览
| 脚本 | 总步骤 | PASS | FAIL | P0 | P1 | P2 |
| 01 李大爷 | 30 | ?? | ?? | ?? | ?? | ?? |
| 02 王大妈 | 25 | ?? | ?? | ?? | ?? | ?? |

## P0 阻塞（按修复优先级排）
### BUG-001: [标题]
- 脚本：01 Phase X Step N
- 端点：`POST /api/v1/...`
- 预期：...
- 实际：...
- 根因初判：...
- 修复建议：[文件:行号]

## P1 功能缺陷
...

## P2 体验/边界
...
```

**Step 4: Commit**
```bash
git add Backlog/e2e/bug-report-2026-04-17.md Backlog/e2e/run-*.log Backlog/e2e/bug-log-*.csv
git commit -m "test(e2e): run 01+02 and compile bug report"
```

---

## Task 7: 等芹芹决策 + 按优先级修复

**无新建文件，仅修复已知文件**

**Step 1: 在对话中呈现 BUG 清单** — 按 P0→P2 排序，附修复成本粗估

**Step 2: 等芹芹选择一个**：全量 / P0 先修 / 按模块修 / 等下次

**Step 3: 按芹芹决策分批修**
每批修完后：
1. Java 改动后**重启后端**（feedback #1）
2. 重跑相关脚本（01 或 02 或两个）
3. 更新 bug-report：已修 BUG 标 ✅ 并标 commit hash
4. 新发现 BUG append 到清单

**Step 4: 每批修完 commit**
```bash
git commit -m "fix(e2e): resolve BUG-001~00X from 2026-04-17 round"
```

**Step 5: 芹芹说"够了"→ 收口**
最终 commit：
```bash
git add Backlog/e2e/bug-report-2026-04-17.md
git commit -m "test(e2e): wrap up 2026-04-17 round — N BUG 修复，M BUG 延后"
```

---

## 回滚策略

- 每个 Task 独立 commit，若某 Task 出错 `git reset --hard HEAD~1` 回到上一步
- 修复过程中若破坏其他功能，先 stash 当前修复，重跑 01+02 确认回归范围
- 脚本本身有 bug（不是被测代码的 bug）不计入 bug-report，直接修脚本并 amend 对应 Task 的 commit

---

## 风险登记

| 风险 | 缓解 |
|---|---|
| 参保人端 token 机制未知（X-Persona vs 独立登录）| Task 0 Step 4 后先 `curl /api/v1/auth/me` 或查 AuthController 代码确认 |
| Doctor / Caregiver 账号未知 | 先 `grep -rn "phone.*137\|phone.*138" backend/` 找种子或者看 UserSeeder |
| V126/V127 未 commit 可能启动失败 | Task 0 Step 3 启动失败 → 查 `backend/logs/` Flyway 错误先修 migration |
| 跨 persona 的 ENROLLEE_TOKEN 切换 | 若需要 per-persona token 而非 admin + X-Persona，Task 3 Step 1 加 `login_as_enrollee $PERSONA` |

---

## 完成判定

- ✅ 01 + 02 都能跑到末尾（不 abort）
- ✅ bug-report-2026-04-17.md 产出，分级排序
- ✅ 芹芹选择的修复集全绿
