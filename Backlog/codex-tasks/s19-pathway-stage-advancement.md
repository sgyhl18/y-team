# S19: Pathway 阶段推进本地实现（分两步）

> **日期**: 2026-04-10 | **状态**: 待 S18 完成后执行
> **类型**: 人工执行（小型引擎实现，非接线任务）
> **前置**: S18 完成（系统消息管道已通）
> **目标**: 实现本地阶段转换评估器，让 27 个 ACTIVE 阶段具备"可评估能力"

---

## Context

**现状**：Pathway 引擎有 9 条路径 × 38 个阶段定义，3 个种子 enrollment（li_father/STROKE, li_mother/DM+HTN），但**阶段转换完全不工作**。

**根因**：
- `PathwayAdminFacade.evaluateStages()` 直接调用 `localEngineBridge().evaluateStageTransitions()`
- `LocalEngineBridge` 唯一实现是 `UnavailableLocalEngineBridge`——**所有方法抛 IllegalStateException**
- 真正的评估器在 `backend-local-bridge` 模块（不在本仓库，属于 gryby-engine）
- `TaskCompletionFacade` 完成任务时**不触发**阶段评估

**阶段分布**：
- **27 ACTIVE**（可评估）：`{"default":true}` / `{"requires_cfe":[...]}` / `{"requires_strat_tag":[...]}`
- **11 PLACEHOLDER**（不可评估）：需时间追踪 / 缺 CFE 定义 / 需工作流门控

**策略**：在本仓库新建 `StageTransitionService`，只处理 3 类可评估的 entry_criteria_json，跳过 PLACEHOLDER 阶段。不动 `LocalEngineBridge` 接口。

**⚠️ 重要定性**：S19 做的是**推导式阶段评估**（基于 CFE 快照 + 分层标签，重新选择最匹配阶段），**不是**完整的实例化阶段流转引擎。27 个阶段具备"可评估能力"≠"完整闭环"。

---

## 不做（推到 S20+）

| 项 | 原因 |
|---|---|
| 11 个 PLACEHOLDER 阶段激活 | 需 CKD_EGFR_* CFE 定义 / 时间追踪基础设施 / LTC 工作流门控 |
| 替换 UnavailableLocalEngineBridge 全部 28 方法 | 范围过大，且其他方法有独立 remote 路径 |
| 远程引擎集成 | 属于 gryby-engine 仓库职责 |
| 前端阶段推进 UI | 先保证后端可用，前端 S20+ |
| max_stage_days 超时自动推进 | 需 Scheduler，S20+ |

---

## S19-1：核心评估器 + 手动 API 打通（先做）

> **目标**：阶段评估不再是死的。手动调用 API 可正确评估并保持/推进阶段。

### S19-1A: 新建 `StageTransitionService`（核心）

**新文件**: `backend/src/main/java/com/hgi/healtharchive/domain/pathway/StageTransitionService.java`

**职责**：评估一个 persona 的所有 ACTIVE enrollment，基于当前 CFE 快照和分层标签，判断是否应推进/回退到另一阶段。

**三类 criteria 匹配规则**：

| criteria 类型 | JSON 示例 | 匹配逻辑 |
|---|---|---|
| `{"default": true}` | 入组阶段 | 永远满足 |
| `{"requires_cfe": ["HTN_CONTROLLED"]}` | 大多数阶段 | 查 `cfe_feature_snapshots` 表，ALL 特征 = TRUE 即满足 |
| `{"requires_strat_tag": ["N04_ltc_threshold"]}` | 卒中/癌症/LTC | 查 `stratification_results` 表，persona 有该 tag 即满足 |

**匹配方向**：双向扫描所有 ACTIVE 阶段（不限于当前阶段之后），找出**当前最匹配的阶段**。

- 临床场景中阶段不只是单向推进
  - **前进**：病情改善，INTENSIFIED → STABLE（HTN 控制住了）
  - **后退**：病情恶化，STABLE → INTENSIFIED（HTN 又失控）
- 如果最匹配阶段与当前不同 → 触发转换
  - reason = `STAGE_ADVANCE`（stage_order 增大）或 `STAGE_REGRESS`（stage_order 减小）

**持久化**：
- 更新 `PathwayEnrollment.currentStageCode` + `stageChangeCount` + `lastStageChangeAt`
- 写入 `PathwayEnrollmentHistory` 记录

**关键实例层字段确认**：`PathwayEnrollment` 实体有明确的 `currentStageCode`（String）、`stageChangeCount`（int）、`lastStageChangeAt`（LocalDateTime），实例层存在，不需要从别处推导。

**需读取的文件**：
- `shared-domain/.../pathway/PathwayPort.java` — 数据访问方法
- `backend/.../pathway/PathwayStageDefRepository.java` — 查阶段定义
- `shared-domain/.../integration/ruleengine/RuleEngineCfeSnapshot.java` — CFE 快照结构
- `backend/.../integration/ruleengine/RuleEngineCfeSnapshotRepository.java` — CFE 快照查询
- `backend/.../stratification/StratificationResultRepository.java` — 分层标签查询

### S19-1B: 接入 `PathwayAdminFacade`

**文件**: `backend/.../pathway/PathwayAdminFacade.java`

**改动**: `evaluateStages()` 改调用 `StageTransitionService`：

```java
// 原
public StageTransitionResult evaluateStages(String personaKey) {
    return localEngineBridge().evaluateStageTransitions(personaKey);
}

// 改为
public StageTransitionResult evaluateStages(String personaKey) {
    return stageTransitionService.evaluateTransitions(personaKey);
}
```

**无需改 Controller**：`POST /admin/pathway/{personaKey}/evaluate-stages` 已存在。

### S19-1C: 种子数据验证

**验证 3 个现有 enrollment 不误推进**：

1. `li_father` / PW_STROKE / 当前 MAINTENANCE（stage_order=4）
   - CFE: CBVD_PRESENT=true → 满足 EARLY_REHAB/CONTINUED_REHAB/MAINTENANCE
   - MAINTENANCE 是最高 order 的匹配阶段 → **保持不变** ✓

2. `li_mother` / PW_DM / 当前 INTENSIFIED（stage_order=3）
   - CFE: DM_UNCONTROLLED=true → 满足 INTENSIFIED
   - CFE: DM_CONTROLLED=false → 不满足 STABLE
   - **保持 INTENSIFIED** ✓

3. `li_mother` / PW_HTN / 当前 INTENSIFIED（stage_order=3）
   - CFE: HTN_UNCONTROLLED=true → 满足 INTENSIFIED
   - CFE: HTN_CONTROLLED=false → 不满足 STABLE
   - **保持 INTENSIFIED** ✓

> 种子 CFE 快照与当前阶段一致，transitioned 应为 0。

---

## S19-2：自动触发 + 通知（再做）

> **前置**: S19-1 验证通过
> **目标**: 让阶段推进不只靠手动 API 触发，且推进时有通知。

### S19-2A: `TaskCompletionFacade` 自动触发

**文件**: `backend/.../health/TaskCompletionFacade.java`

**改动**: 在 `completeTask()` 末尾加 try-catch 触发阶段评估：

```java
// 任务完成后尝试阶段评估（不阻塞主链路）
try {
    stageTransitionService.evaluateTransitions(personaKey);
} catch (Exception e) {
    log.warn("Stage evaluation after task completion failed for {}: {}", personaKey, e.getMessage());
}
```

**⚠️ 硬约束**：
- 阶段评估失败**不能**影响任务完成主链
- 不回滚任务完成
- 最多打 warn 日志

### S19-2B: 阶段推进系统消息

**文件**: `StageTransitionService.java`（在评估逻辑之后追加）

每次阶段成功推进后，发系统消息通知：
- **通知医生**（如 enrollment 有 doctorKey）："{患者名}的{路径名}已推进至「{新阶段名}」"
- **通知患者**："{路径名}健康管理阶段更新为「{新阶段名}」"

使用 S18 建立的 `createSystemMessage` 模式（写 Message 到 `system:{receiverKey}`）。

> 首版可以只通知，不要求复杂文案。

---

## 执行依赖关系

```
S19-1A (StageTransitionService) ──→ S19-1B (接入 Facade)
                                ──→ S19-1C (种子验证)
        ↓ S19-1 验证通过
S19-2A (TaskCompletion 触发) ──┐
S19-2B (系统消息通知)        ──┘ 可并行
```

---

## 关键架构决策

### 为什么不替换 `UnavailableLocalEngineBridge`？

`LocalEngineBridge` 接口有 28 个方法，覆盖 CFE/分层/CareGap/Pathway/任务/HGI 六大引擎。只为阶段转换一个功能替换整个桥，会引入大量空实现或 throw。

更好的做法：**新建独立 Service**，只做阶段转换评估。`PathwayAdminFacade` 直接调用这个 Service，绕过 bridge。其他 27 个 bridge 方法的远程/本地切换不受影响。

### 匹配逻辑：推导式 vs 实例化

S19 的评估器是**推导式**的——每次调用时读取最新 CFE 快照和分层标签，重新计算最匹配阶段。它**不维护**阶段间的流转状态机或转换条件图。

这意味着：
- ✅ 阶段评估永远基于当前数据，不会因为历史状态不一致而卡住
- ✅ 实现简单，易于验证
- ⚠️ 不能处理"必须经过 A 才能到 B"这类顺序依赖——S20+ 如需此能力再扩展

---

## 预期效果

| 指标 | S18 后 | S19-1 后 | S19-2 后 |
|---|---|---|---|
| L3 业务闭环 | ~60% | **~64%** | **~68%** |
| ACTIVE 阶段可评估 | 0/27 | **27/27** | 27/27 |
| 阶段推进触发方式 | 无 | 手动 API | + 任务完成自动 |
| 阶段推进通知 | 无 | 无 | 医生+患者双端 |

---

## 文件改动清单

### S19-1（先做）

| # | 任务 | 文件 | 改动 | 层 |
|---|---|---|---|---|
| 1 | S19-1A | `StageTransitionService.java`（新建） | 核心评估器：3 类 criteria 匹配 + 持久化 | L3 |
| 2 | S19-1B | `PathwayAdminFacade.java` | evaluateStages() 改调用 StageTransitionService | L3 |

### S19-2（再做）

| # | 任务 | 文件 | 改动 | 层 |
|---|---|---|---|---|
| 3 | S19-2A | `TaskCompletionFacade.java` | 任务完成后 try-catch 触发阶段评估 | L3 |
| 4 | S19-2B | `StageTransitionService.java` | 阶段推进后发系统消息 | L3 |

---

## 验证

### S19-1 验证

```bash
# 1. 编译
cd /Users/qq.huang/COPY-practice && mvn compile -pl shared-domain,backend -q

# 2. 启动 H2
mvn spring-boot:run -pl backend -Dspring-boot.run.profiles=h2 &
sleep 8

# 3. 登录
ADMIN_TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13900139000","password":"admin123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

# 4. 验证阶段评估不再抛异常 + 种子数据不误推进
# li_father: PW_STROKE MAINTENANCE → 预期 transitioned=0
curl -s -X POST http://localhost:8080/api/v1/admin/pathway/li_father/evaluate-stages \
  -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "
import sys,json; d=json.load(sys.stdin)
data = d.get('data', d)
print('evaluated:', data.get('totalEvaluated'), 'transitioned:', data.get('transitioned'))
for t in data.get('transitions', []):
    print('  ', t.get('pathwayCode'), t.get('fromStageCode'), '->', t.get('toStageCode'))
"

# li_mother: PW_DM INTENSIFIED + PW_HTN INTENSIFIED → 预期 transitioned=0
curl -s -X POST http://localhost:8080/api/v1/admin/pathway/li_mother/evaluate-stages \
  -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "
import sys,json; d=json.load(sys.stdin)
data = d.get('data', d)
print('evaluated:', data.get('totalEvaluated'), 'transitioned:', data.get('transitioned'))
"

# 5. 前端 build 回归
cd /Users/qq.huang/COPY-practice/frontend && npx vite build --mode shanghai

# 6. 四端登录回归
cd /Users/qq.huang/COPY-practice
for CRED in '{"phone":"13900139000","password":"admin123"}' \
            '{"phone":"13700137000","password":"doctor123"}' \
            '{"phone":"13600136000","password":"care123"}' \
            '{"phone":"13800138000","password":"demo123"}'; do
  echo "--- Login: $CRED ---"
  curl -s http://localhost:8080/api/v1/auth/login \
    -H 'Content-Type: application/json' -d "$CRED" | python3 -c "
import sys,json; d=json.load(sys.stdin).get('data',{}); print('name:', d.get('name'), '| role:', d.get('role'))
"
done
```
