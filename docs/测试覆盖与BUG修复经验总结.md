# E2E 测试覆盖说明与 BUG 修复经验总结

> 维护人：Claude + 芹芹  
> 最后更新：2026-04-17  
> 当前基准 commit：`0293873a`

---

## 一、测试脚本全景

| 脚本 | 路径 | 断言基线 | 定位 |
|---|---|---|---|
| `01-li-father-lifecycle.sh` | `Backlog/e2e/` | `rules_ledger.json` | 李大爷 30 步四端全链路 |
| `02-li-mother-lifecycle.sh` | `Backlog/e2e/` | `rules_ledger.json` | 王大妈 25 步四端全链路 |
| `99-multi-persona-matrix.sh` | `Backlog/e2e/` | `expected_profiles.json` | 8 persona 规则引擎回归矩阵 |

---

## 二、99-multi-persona-matrix.sh（规则引擎矩阵）

### 当前状态：PASS=8/8（2026-04-17）

| Persona | Layer | Risk | Gap 总数 | 状态 |
|---|---|---|---|---|
| li_father 李大爷 | L5 | R3 | 14 | ✅ |
| li_mother 王大妈 | L3 | R2 | 27 | ✅ |
| bf01_zhou 周大爷 | L2 | - | 8 | ✅ |
| bf01_wu 吴阿姨 | L3 | - | 14 | ✅ |
| bf01_zhao 赵师傅 | L2 | - | 6 | ✅ |
| chen_lipid 陈建明 | L2 | - | 4 | ✅ |
| liu_h3 刘秀珍 | L3 | - | 26 | ✅ |
| zhao_ascvd 赵国栋 | L3 | - | 32 | ✅ |

（riskLevel 全部 WARN — 后端字段未填充，已知遗留项）

### 脚本实际覆盖内容

| 维度 | 具体断言 |
|---|---|
| 规则引擎 pipeline | `POST /admin/pipeline/{key}/run-full` 五阶段（CFE→分层→CareGap→Pathway→Task）跑通不报错 |
| CFE feature truthState | 每个 persona 的 features_true 全为 TRUE，features_false 全为 FALSE/UNKNOWN/MISSING |
| 人群分层 | populationLayer 在 allowed 范围内（exact 或 allowed 列表） |
| CareGap 数量 | gap_count 在 [min, max] 区间内 |
| CareGap 必含项 | expected_gaps_must 所有 gapCode 全部出现 |
| CareGap 禁出现项 | expected_not_triggered_prefix 前缀的 gap 不出现 |
| CareGap 关闭数 | CLOSED 状态实例 ≥ expected_closed_at_least |
| PDC 语义级验证 | MED_ADHERENCE_LOW/GOOD truthState 与 pdc_per_icd 期望语义一致（per-ICD 数值 endpoint 待开，降 WARN） |

### 脚本**未覆盖**的内容（需后续补测）

#### 规则引擎层（后续补测优先级高）

| 未覆盖项 | 说明 | 建议补测方式 |
|---|---|---|
| Pathway 具体分配内容 | pipeline 有输出但脚本未断言 PW_STROKE / PW_DM 等是否正确分配 | 在矩阵中加 `pathway_must` 字段断言 |
| Task 生成结果 | 任务内容、数量、优先级未校验 | 加 `GET /health/{key}/tasks` 断言 |
| EpisodeFlag 触发 | 17 类 episode（CBVD_SEQUELAE / POST_ACS 等）有无正确触发 | 加 flag 断言列 |
| 分层五轨完整性 | 只测了 mainLayer，audience/disease/episode/access 轨未测 | 扩展 score-explain 断言 |
| PDC per-ICD 数值 | 仅语义级（HIGH/LOW），桶级精确数值待 V127 endpoint 开放 | 待 per-ICD API 就绪后补 |
| riskLevel 填充 | R0~R3 全部 WARN，后端字段未写回 hgi_scores | 修 score-explain assembler 后补断言 |

#### 产品四端（属于 01/02 lifecycle 脚本范畴）

| 未覆盖项 | 说明 |
|---|---|
| 参保人端 4 个 Tab 页面渲染 | 健康 Tab / 保障 Tab / 长护 Tab / 消息 |
| 医生端 UI 流 | 家医发起转诊、下医嘱、KPI 报表 |
| 照护师端执行流 | 服务签到、工单完成、KPI 结算 |
| 管理端运营功能 | 人群看板、派单生成、城市配置 |
| 服务推荐逻辑 | 15 条规则的触发正确性 |
| 险种推荐 | 25 条 audience 规则是否按病种/分层过滤 |
| 转诊完整状态机 | GREEN/YELLOW/RED 三车道流转 |
| H/P/R 评分具体数值 | 分值精度验证（Mode A Harness） |
| Auto-close 跨业务线 | 照护师完成服务 → gap CLOSED、化验达标 → gap CLOSED |

---

## 三、01/02 Lifecycle 脚本（四端全链路）

### 当前状态（2026-04-17 第一轮 commit `13e7e7d5`）

| 脚本 | 总步骤 | PASS | FAIL | 已修 | 未修 |
|---|---|---|---|---|---|
| 01 李大爷 | 30 | 14 | 16 | BUG-01/02/06/17/18 | BUG-03~05/07~16 部分 |
| 02 王大妈 | 25 | 10 | 15 | 同上（共享根因） | 同上 |
| **合并去重** | **55** | **24** | **23** | **~8 已修** | **~15 待修** |

### 已修 BUG 清单（波 2 第一/二轮 + 本轮）

| BUG | 问题 | 根因 | 修复 commit | 修复时间 |
|---|---|---|---|---|
| BUG-01 | CareGap 返回全库 52 条，无 persona 过滤 | eligibility 旧格式 `[{field/op/value}]` 被引擎 fail-closed 忽略，末尾 `return true` 导致全量触发 | `be10341b` | 2026-04-17 波 2 第一轮 |
| BUG-02 | `/doctor/care-gaps` HTTP 500 | shared-domain JAR 缓存未刷新，NoSuchMethodError | `b445f7f3`+`615fe3ff` | 2026-04-17 波 1 |
| BUG-03(脚本) | `/doctor/crossend/referrals` 字段名错误 | 脚本用了 `patientKey` 而非 `personaKey` | `247751cd` | 2026-04-17 |
| BUG-06 | `populationLayer` 返回 null | assembler 漏了 `put("populationLayer", ...)` 一行 | 波 2 第一轮 | 2026-04-17 |
| BUG-17 | totalScore 赋值错误 | 波 2 第二轮修 | 波 2 第二轮 | 2026-04-17 |
| BUG-18 | pipeline 结果未写回 hgi_scores.layer_code | ResidentEngineOrchestrationService 修 | 波 2 第二轮 | 2026-04-17 |
| HTN_ANTIHYP_ADHERE 不触发 | 依从性评估 gap 从未出现 | eligibility JSON 旧格式（同 BUG-01 根因） | `0293873a`(V150) | 2026-04-17 |
| DM_MED_ADHERE 不触发 | 同上 | 同上 | `0293873a`(V150) | 2026-04-17 |

### 未修 BUG 清单（截至 2026-04-17）

| BUG | 现象 | 影响端 | 优先级 |
|---|---|---|---|
| BUG-03 | `/doctor/crossend/referrals` POST 500（创建转诊） | 医生端 | P0 |
| BUG-04(次生) | referralId/visitId 为空，跨阶段依赖断裂 | 全链路 | 修完 03 自消 |
| BUG-05 | `/admin/hgi/{key}/stratify` 404 | 管理端 | P1 |
| BUG-07 | `score-explain.pBreakdown` 持续 null | 参保人保障 Tab | P1 |
| BUG-08 | 参保人端多接口 404（overview/guarantee/profile/referrals 等） | 参保人端 | P1 |
| BUG-09 | 管理端接口 404（overview/guarantee/ltc/dispatch） | 管理端 | P1 |
| BUG-10 | CareGap auto-close 未接通（LocalEngineBridge 28 方法全 throw） | 全端 KPI | P1 |
| BUG-11 | li_father 参保人账号登录失败（13800138011 密码错） | 参保人端 | P1 |
| BUG-12 | `DM_LDL_STANDARD` 未触发（li_mother step 4） | 管理端 | P1 |
| BUG-13 | doctor tasks/priority 不含 HbA1c 任务（次生） | 医生端 | P1 |
| BUG-14 | caregiver monthly score 为空（次生） | 照护师端 | P2 |
| BUG-15 | 购险接口路径 404 | 管理端 | P2 |

---

## 四、BUG 根因分类与经验总结

### 根因一：eligibility JSON 旧格式 fail-closed

**问题**：V25（early seed）写的 eligibility 用了 `[{"field":"diagnosis","op":"contains","value":"HTN"}]` 格式，但引擎只认 `{"requireFeatures":[...]}` 格式。引擎遇到不识别的 schema → `isEligible()` 返 false（fail-closed），gap 永远不触发。

**影响过的 BUG**：BUG-01（全库 52 条污染）、HTN_ANTIHYP_ADHERE 不触发、DM_MED_ADHERE 不触发

**修复方式**：V150 migration 将旧格式改写为 `{"requireFeatures":["HTN_PRESENT"]}` 等

**经验**：**规则引擎必须 fail-closed（#31）**。遇到未识别 schema 返 false，不返 true。当年 BUG-01 根因是 `return true` 兜底，52 条全量推送。

---

### 根因二：assembler 漏 put 字段导致 null

**问题**：后端 Java 用 `Map.put(key, value)` 手动拼装 API 响应，漏了 `put("populationLayer", ...)` 这一行，前端和脚本拿到的就是 null，不会报错也不会抛异常。

**影响过的 BUG**：BUG-06 populationLayer null、BUG-17 totalScore 错位

**修复方式**：找到对应 Controller/Service assembler，补上 `put` 一行。

**经验**：**字段 null 先查 assembler put 列表（#32）**。诊断顺序：先 `grep 'put("{field}"'` 看 Controller/Service，漏 put 是最常见静默断点（Map 序列化 null 不报错）。5 分钟能定位，不要先怀疑引擎/DB/Entity。

---

### 根因三：shared-domain JAR 缓存未刷新

**问题**：修改 shared-domain 模块代码后，只重启了 backend 的 spring-boot:run，但 `~/.m2` 里还是旧的 JAR。运行时 NoSuchMethodError，表现为 HTTP 500。

**影响过的 BUG**：BUG-02 `/doctor/care-gaps` 500

**修复方式**：每次改 shared-domain 后必须 `mvn install -pl shared-domain -am -DskipTests` 刷 `.m2`。

**经验**：**shared-domain JAR 缓存陷阱（#28）**。改 shared-domain = 刷 m2 + 重启 backend，缺一不可。

---

### 根因四：E2E 脚本字段名对不上后端

**问题**：脚本里写了 `personaKey=xxx` 但后端 Controller 实际用 `patientKey`（或反过来），导致断言失败或 500。

**影响过的 BUG**：BUG-03（脚本字段名错）

**经验**：**E2E 断言前必须探活端点 + 对齐字段（#29）**。写断言前必须 `curl` 探活 + `grep Controller` + `grep api.ts` 真实 schema，不能假设字段名。

---

### 根因五：Flyway 子目录污染 profile 隔离

**问题**：`classpath:db/migration` 默认递归扫子目录，如果把 profile 相关 SQL 放在 `db/migration/tianjin/` 子目录，会被所有 profile 都 apply，污染 H2 测试环境。

**影响**：天津 migration 意外在 H2 环境执行，导致 H2 测试失败。

**修复方式**：profile 隔离必须用独立顶级目录 `db/migration-tianjin/`，不能用子目录。

**经验**：**Flyway 子目录递归扫（#27）**。

---

### 根因六：进程 kill 不彻底导致 PID 文件脏读

**问题**：`pkill -f "spring-boot:run"` 只杀了 Maven wrapper 进程，不杀 fork 出来的 JVM（`HgiApplication`）。`start_sh.sh` 检查 PID 文件 → 老进程还在 → 静默跳过重启 → 新 migration 没应用。

**修复方式**：`pkill -9 -f "HgiApplication"` + `rm /tmp/hgi_backend.pid` 后再重启。

**经验**：每次需要重启后端时，两步缺一不可：
```bash
pkill -9 -f "HgiApplication" && rm -f /tmp/hgi_backend.pid
```

---

### 根因七：业务规则自作主张

**问题**：Codex/Claude 自行修改了临床阈值（LDL/HbA1c/PDC threshold）、KPI 权重、测试标准答案（expected_profiles.json），结果 3/10 任务出现严重业务错误（P-31 阈值差 5 倍、D-16 逻辑反、M-25 枚举编造）。

**经验**：**三类硬禁区（#36，最高优先级）**：
1. **临床阈值**：任何数字/时间窗（LDL/HbA1c/BP/BG/PDC + within_days/windowDays/review_days）→ 停下问芹芹
2. **考核权重周期**：kpi_contribution/gap_tier/interval_days/cadence → 停下问芹芹
3. **测试标准答案**：rules_ledger/expected_profiles/E2E 业务数值断言 → 停下问芹芹

---

## 五、已建立的核心业务口径（2026-04-17 芹芹拍板）

这些口径已落地到代码，是后续测试的设计基准：

| 口径名 | 内容 | 相关代码 |
|---|---|---|
| 医保 2+1 慢病确诊 | ICD 命中 AND（12 月内 ≥2 次门诊 OR ≥1 次住院）= 确诊 | `CfeRuleEvaluator.evaluateChronicDiseaseCheck()` |
| 生命体征连续 2 次 | windowDays 内连续 2 条读数都达阈值才算异常，单次不触发 | `evaluateVitalThreshold()` |
| PDC 分桶（CMS/PQA） | 按疾病独立计算 PDC，`<` 用 ANY_BELOW，`>=` 用 ALL_ABOVE | `evaluatePdcCheck()` + `CfeDataAdapter.pdcPerIcd()` |
| Lab→Vital 桥接 | `systolic_bp` → `blood_pressure`，`fpg` → `blood_glucose`；HbA1c 不桥 | `CfeDataAdapter.bridgeLabToVital()` |
| 双轴分层（P7） | L 轴（临床身份 L0-L4）+ F 轴（功能状态 F0-F4）正交独立，不抢优先级 | 待专项 Sprint 拆 |

---

## 六、下一步测试补充计划

### 短期（规则引擎层，在矩阵脚本中补）

- [ ] 断言 Pathway 分配（`pathway_must`/`pathway_must_not` 字段加到 expected_profiles.json）
- [ ] 断言 riskLevel（score-explain assembler 修完 rTier 写回后）
- [ ] 断言 PDC per-ICD 数值精度（`/pdc-score` per-ICD endpoint 开放后）
- [ ] EpisodeFlag 触发矩阵（CBVD_SEQUELAE / POST_ACS / CKD_STAGE 等）

### 中期（四端链路，在 01/02 脚本中修）

- [ ] 修复 BUG-03（转诊 POST 500）→ 解锁 Phase B/C/D 链路
- [ ] 修复 BUG-07（pBreakdown null）→ 保障 Tab 验证
- [ ] 修复 BUG-08/09（404 接口补齐）→ 四端全链路通过率 > 80%
- [ ] 修复 BUG-10（auto-close 接通）→ KPI 链路验证

### 长期（新建脚本）

- [ ] `03-zhao-ascvd-ascvd-chain.sh` — ASCVD 二级预防完整链路（PCI 术后 + 多病复杂 persona）
- [ ] `04-liu-h3-multimorbidity.sh` — 三高共病管理（HTN+DM+LIPID 联合干预链路）
- [ ] `05-insurance-recs-matrix.sh` — 保障推荐矩阵（25 条 audience 规则覆盖）
- [ ] `06-kpi-settlement-chain.sh` — KPI 结算链路（照护师完成服务→gap 关闭→KPI 结算）

---

## 附：测试运行方式

```bash
# 确保后端在运行（H2 profile）
pkill -9 -f "HgiApplication" && rm -f /tmp/hgi_backend.pid
cd /Users/qq.huang/COPY-practice/backend
mvn spring-boot:run -Dspring-boot.run.profiles=h2 > /tmp/hgi_backend.log 2>&1 &
# 等待约 20 秒后运行矩阵

# 8 persona 规则引擎矩阵
cd /Users/qq.huang/COPY-practice/Backlog/e2e
BACKEND_BASE=http://localhost:8080 bash 99-multi-persona-matrix.sh

# 四端全链路（李大爷 / 王大妈）
bash 01-li-father-lifecycle.sh
bash 02-li-mother-lifecycle.sh
```
