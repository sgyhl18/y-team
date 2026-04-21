# S52: 转诊中心 V2.2 — 11 条规则落地实施计划

> **日期**: 2026-04-15
> **状态**: 🟢 **v1.0 READY FOR CODEX — 5 个 BLOCKER 全部拍板**
> **类型**: 大型 Sprint，建议拆 6 个 Phase 由 Codex 分批执行
> **评分**: 8/10（涉及 schema 改动 + 状态机扩展 + 多端 UI + 流程语义变更）
> **前置**:
> - `Backlog/referral-rules-v2.2-pending.md`（4 条核心方向 + 11 子规则）
> - 芹芹 2026-04-15 二轮拍板（11 条最终结论 + 5 个 BLOCKER 拍板）
> - S51 转诊 bug 修复批次 commit `b4190298`
> **目标**: 把芹芹 11 条规则全部翻译成代码 + migration + 多端 UI，落地后影子运行 1-2 周

---

## 11 条规则映射表

| # | 规则 | S51 状态 | 本次工作 | Phase |
|---|---|---|---|---|
| 1 | 家医端不持续看转诊进度 | — | **零开发**（仅通知，二期再做看板） | — |
| 2 | 科室/医院/专家 = 一期种子数据 | ✅ V13 已 seed | 仅 UI 加"Pilot 示例数据"标注 | P3 |
| 3 | 协调员可改科室，必须留痕 | ❌ | **新增 2 字段 + 改科室必填原因** | P0/P2/P3 |
| 4 | 工单流程串行（禁跳步） | ✅ S51 `requireStatus` | 无追改，**只补一致性测试** | P5 |
| 5 | REMOTE/ADVICE 独立分支 | ⚠️ S51 只让 remote 走 advice 流程 | **新增 `consult_mode` + 拆 SLA + 拆 UI** | P0/P2/P3/P4 |
| 6 | HTTP 400 → 业务可读错误 | ✅ S51 `ResponseStatusException` + 前后端 api.ts | 无追改 | — |
| 7 | 居民端转诊入口稳定存在 | ✅ S51 `activeReferrals` 卡片 | 无追改 | — |
| 8 | 仅 scheduled 才显示预约信息 | ✅ S51 `PLACEHOLDER` 占位 | 无追改 | — |
| 9 | 紧急 vs 红旗独立 | ⚠️ S51 用了 `isRedFlag`+`urgency` 二维但 enum 没拆 | **schema 拆 `urgency_level` ENUM + `is_red_flag` BOOL** | P0/P2/P3/P4 |
| 10 | 红通走 fast-track service | ❌ | **新增 `is_fast_track`+`fast_track_priority` 字段 + 红通匹配算法** | P0/P2/P3 |
| 11 | 家医随访有条件自动派单 | ❌ | **新增 `followup_required` 字段 + 自动派单服务** | P0/P2/P4 |

**S51 已完成（4 条）**：4/6/7/8 — 不动
**S51 部分完成（2 条）**：5/9 — 需要补全
**全新工作（5 条）**：3/10/11 + 5/9 的剩余部分
**零开发（2 条）**：1/2

---

## 🔒 BLOCKER 拍板结果（2026-04-15 芹芹 ✅ 全部 RESOLVED）

### B1: 患者确认仍非预约前置 ✅
**结论**：保持 2026-04-15 上一轮决策不变。患者确认不是预约前置条件。
**理由**：医疗系统优先级 = 时效 > 确认 > 体验。NHS 也是急的先约、再让患者确认/改期。改成"必须确认才能约"会拖慢红通、协调员效率暴跌、未接通电话即无法预约。
**落地**：不改 schema，沿用 `patient_notified` / `next_step_acknowledged`；居民端补"确认/改期"按钮；后端不校验确认即可预约。

### B2: CRITICAL 一律自动升级红通 ✅
**结论**：CRITICAL 一律走红通，即使未勾红旗。
**理由**：CRITICAL = 时间极端紧急，本质即风险信号。宁可多进红通，不可漏一个真正高危。
**最终车道映射表（锁死）**：

| `urgency_level` | `is_red_flag` | 车道 |
|---|---|---|
| `CRITICAL` | 任意 | 🔴 红通（自动升级）|
| 任意 | `TRUE` | 🔴 红通 |
| `URGENT` | `FALSE` | 🟡 黄色优先 |
| `ROUTINE` | `FALSE` | 🟢 绿色普通 |

### B3: SLA 起点 = `referrals.created_at`（家医发起时间）✅
**结论**：SLA 统一以家医发起转诊时间为起点，不以协调员接单时间为起点。
**理由**：从协调员开始算 = 可以拖着不接单 → SLA 看起来都达标。最容易做假。NHS KPI 也是从 referral 创建那一刻起算。
**SLA 表（锁死）**：

| 车道 | SLA |
|---|---|
| 🔴 红通 | ≤24h |
| 🟡 黄色 | ≤48h |
| 🟢 绿色 | ≤72h |
| REMOTE 会诊 | ≤24h（从协调员转出 advice 算）|
| ADVICE 建议 | ≤48h（从协调员转出 advice 算）|

**新增字段**：`referrals.first_action_at DATETIME` — 首次处理时间，用于响应时长 KPI。

### B4: `consult_mode` 禁止 HYBRID ✅
**结论**：`consult_mode ENUM('OFFLINE','REMOTE','ADVICE')`，**禁止 HYBRID**。
**理由**：HYBRID = 灾难，又远程又线下、又咨询又转诊，状态混乱，系统无法判断是否完成/预约/闭环。NHS 都是清晰分支，不混着来。
**落地**：DTO 校验 + Service 层守卫，任何 `HYBRID` 值直接 reject。

### B5: 改科室原因 = enum + text 双轨 ✅
**结论**：必须双轨——`department_modified_reason_code` ENUM + `department_modified_reason_text` 自由文本。
**理由**：纯文本无法统计/风控/审计；纯 enum 解释不清不够灵活。双轨是行业标准。
**ENUM 取值（锁死）**：
```
SERVICE_MISMATCH    -- 服务不匹配
CAPACITY_FULL       -- 无号
BETTER_SPECIALTY    -- 更合适专科
PATIENT_REQUEST     -- 患者要求
OTHER               -- 其他
```
**UI 强制**：下拉选 enum + 必填补充说明 text，二者缺一不许保存。

---

## Phase 0: Schema Migration（V122）

> **风险**：低 — 全部是 ADD COLUMN，不动现有数据

**新增文件**：`backend/src/main/resources/db/migration/V122__referral_v22_rules.sql`

```sql
-- 规则 9 + B2：紧急度拆分（ROUTINE/URGENT/CRITICAL 三档 + 独立红旗）
ALTER TABLE referrals ADD COLUMN urgency_level VARCHAR(20) DEFAULT 'ROUTINE'
  COMMENT 'V2.2 规则9: ROUTINE / URGENT / CRITICAL，与 is_red_flag 独立';
ALTER TABLE referrals ADD COLUMN is_red_flag BOOLEAN DEFAULT FALSE
  COMMENT 'V2.2 规则9: 临床高风险标记，独立于 urgency_level';
-- 数据迁移：把 S51 的 urgency 字段映射到新 enum（保留旧字段做兼容期）
UPDATE referrals SET urgency_level = 'URGENT' WHERE urgency = 'urgent';
UPDATE referrals SET urgency_level = 'ROUTINE' WHERE urgency IN ('normal', 'routine');

-- B3：SLA 计时基础
ALTER TABLE referrals ADD COLUMN first_action_at DATETIME DEFAULT NULL
  COMMENT 'V2.2 B3: 首次处理时间，用于响应时长 KPI（SLA 起点仍为 created_at）';

-- 规则 3 + B5：改科室留痕（双轨 enum + text）
ALTER TABLE referrals ADD COLUMN department_modified BOOLEAN DEFAULT FALSE
  COMMENT 'V2.2 规则3: 协调员是否修改了家医建议科室';
ALTER TABLE referrals ADD COLUMN department_modified_reason_code VARCHAR(30) DEFAULT NULL
  COMMENT 'V2.2 B5: SERVICE_MISMATCH/CAPACITY_FULL/BETTER_SPECIALTY/PATIENT_REQUEST/OTHER';
ALTER TABLE referrals ADD COLUMN department_modified_reason_text TEXT DEFAULT NULL
  COMMENT 'V2.2 B5: 补充说明（必填）';
ALTER TABLE referrals ADD COLUMN department_modified_at DATETIME DEFAULT NULL;
ALTER TABLE referrals ADD COLUMN department_modified_by BIGINT DEFAULT NULL;

-- 规则 5 + B4：consult_mode 三选一独立分支（禁止 HYBRID）
ALTER TABLE referrals ADD COLUMN consult_mode VARCHAR(20) DEFAULT 'OFFLINE'
  COMMENT 'V2.2 规则5+B4: OFFLINE / REMOTE / ADVICE，禁止 HYBRID';
ALTER TABLE referrals ADD COLUMN consult_sla_hours INT DEFAULT NULL
  COMMENT 'V2.2 规则5: REMOTE=24, ADVICE=48';

-- 规则 11：家医接续派单条件
ALTER TABLE referrals ADD COLUMN followup_required BOOLEAN DEFAULT FALSE
  COMMENT 'V2.2 规则11: 是否需要基层接续';
ALTER TABLE referrals ADD COLUMN followup_task_id BIGINT DEFAULT NULL
  COMMENT 'V2.2 规则11: 自动派单生成的家医任务 ID';

-- 规则 10：fast-track 服务目录
ALTER TABLE service_directory ADD COLUMN is_fast_track BOOLEAN DEFAULT FALSE
  COMMENT 'V2.2 规则10: 是否为红通 fast-track 服务线';
ALTER TABLE service_directory ADD COLUMN fast_track_priority INT DEFAULT 100
  COMMENT 'V2.2 规则10: fast-track 排序，越小越优先';

CREATE INDEX idx_referrals_urgency_redflag ON referrals (urgency_level, is_red_flag);
CREATE INDEX idx_referrals_consult_mode ON referrals (consult_mode);
CREATE INDEX idx_referrals_first_action ON referrals (first_action_at);
CREATE INDEX idx_service_directory_fast_track ON service_directory (is_fast_track, fast_track_priority);
```

**Seed 补数据**（在同一 migration 末尾）：
- 给现有 service_directory 中 `心内科 / 神经内科 / 急诊` 等关键科室标 `is_fast_track = TRUE`
- 设置 `fast_track_priority` 默认排序

---

## Phase 1: 后端 Domain 层改造

**文件清单**：

| 文件 | 改动 | 风险 |
|---|---|---|
| `domain/crossend/Referral.java` | 加 6 个字段 + getter/setter | 低 |
| `domain/crossend/CrossEndService.java` | `createReferral()` 按规则 9 重写车道判定 | 中 |
| `domain/referralcenter/ServiceDirectory.java` | 加 2 字段 | 低 |
| `domain/referralcenter/ReferralCenterService.java` | `routeReferral()` 加红通 fast-track 匹配；`updateDepartment()` 新增；`markSpecialistDone()` 触发 followup 派单 | 高 |
| `domain/referralcenter/FastTrackRoutingService.java` | **新建** — 红通匹配算法 | 中 |
| `domain/referralcenter/FollowupAutoCreateService.java` | **新建** — 家医任务自动生成 | 中 |
| `domain/crossend/ReferralStatus.java`（如有） | 检查现有状态机是否需要扩展 | 低 |

**核心算法变更**：

### 规则 9 + B2 — `CrossEndService.createReferral()` 车道判定
```java
// 替换 S51 的 isRedFlag/urgency 二维判断
// B2 锁定：CRITICAL 一律自动升级红通（即使未勾红旗）
if (Boolean.TRUE.equals(isRedFlag) || "CRITICAL".equals(urgencyLevel)) {
    ref.setLane("RED");
    ref.setStatus(ReferralStatus.FAST_TRACKED);
} else if ("URGENT".equals(urgencyLevel)) {
    ref.setLane("YELLOW");
    ref.setStatus(ReferralStatus.PENDING);
} else {  // ROUTINE
    ref.setLane("GREEN");
    ref.setStatus(ReferralStatus.PENDING);
}
// B3：SLA 起点 = created_at（自动 by JPA @CreationTimestamp，无需手设）
```

### B4 — `consult_mode` 守卫（DTO + Service 双层）
```java
// DTO 层
@Pattern(regexp = "^(OFFLINE|REMOTE|ADVICE)$",
         message = "consult_mode 必须为 OFFLINE / REMOTE / ADVICE 之一，禁止 HYBRID")
private String consultMode;

// Service 层兜底
private static final Set<String> ALLOWED_CONSULT_MODES = Set.of("OFFLINE", "REMOTE", "ADVICE");
if (!ALLOWED_CONSULT_MODES.contains(consultMode)) {
    throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
        "consult_mode 不支持 HYBRID，必须为 OFFLINE / REMOTE / ADVICE");
}
```

### B5 — 改科室双轨校验
```java
// PATCH /referral-center/referrals/{id}/department
public Referral updateDepartment(Long id, Map<String, Object> req) {
    Referral ref = getReferral(id);
    String newDept = stringValue(req.get("targetDepartment"));
    String reasonCode = stringValue(req.get("reasonCode"));
    String reasonText = stringValue(req.get("reasonText"));

    if (newDept == null || reasonCode == null || reasonText == null
        || reasonText.trim().isEmpty()) {
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
            "改科室必须提供 targetDepartment + reasonCode + reasonText 三项");
    }
    if (!Set.of("SERVICE_MISMATCH","CAPACITY_FULL","BETTER_SPECIALTY",
                "PATIENT_REQUEST","OTHER").contains(reasonCode)) {
        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "reasonCode 非法");
    }
    ref.setTargetDepartment(newDept);
    ref.setDepartmentModified(true);
    ref.setDepartmentModifiedReasonCode(reasonCode);
    ref.setDepartmentModifiedReasonText(reasonText);
    ref.setDepartmentModifiedAt(LocalDateTime.now());
    ref.setDepartmentModifiedBy(currentUserId());
    return referralRepository.save(ref);
}
```

### 规则 10 — `FastTrackRoutingService.match(referral)`
```java
// 1. 按 target_department 筛 fast_track service
// 2. 按 fast_track_priority 排序
// 3. 调用 capacity_breach_policy 检查容量
// 4. 满载 → 取下一个；全失败 → 协调员人工兜底
// 5. 返回 (matched_service, fallback_reason)
```

### 规则 11 — `FollowupAutoCreateService.evaluate(referral)`
```java
// 触发条件（任一满足）：
//   a) service.return_to_primary_required = true
//   b) referral.followup_required = true
//   c) specialistReportJson 中包含特定 marker（一期不做 NLP，仅看结构化字段）
// 满足 → 创建 followup_task → 写入 referral.followup_task_id → 通知家医
// 不满足 → 仅写 event_log，不派单
```

---

## Phase 2: 后端 API 层

**新增端点**：
- `PATCH /referral-center/referrals/{id}/department` — 协调员改科室（必填 reason）
- `GET /referral-center/services?fast_track=true` — 查询 fast-track 服务列表

**修改端点**：
- `POST /crossend/referrals` — 接受 `urgencyLevel` + `isRedFlag` 两个字段（兼容旧 `urgency`）
- `POST /referral-center/referrals/{id}/route` — 红通自动调用 `FastTrackRoutingService`
- `POST /referral-center/referrals/{id}/done` — 自动调用 `FollowupAutoCreateService`

**DTO 变更**：`ReferralDto` 增加 `urgencyLevel` / `isRedFlag` / `consultMode` / `followupRequired` / `departmentModified` / `departmentModifiedReason`

---

## Phase 3: 管理端（转诊工作台）

**文件**：`frontend/admin/pages/ReferralWorkQueuePage.tsx`

**改动**：
- 列表：紧急度和红旗显示成两个独立 badge（不再合成）
- 详情面板：
  - 改科室按钮 → 弹窗必填"修改原因"
  - 分流面板按 `consult_mode` 显示不同 SLA 提示（REMOTE 24h / ADVICE 48h）
  - 红通工单显示"匹配的 fast-track 服务线"+ 容量条
- 列表筛选：增加 `urgency_level` 和 `consult_mode` 筛选项

**新页面**（可选）：`frontend/admin/pages/FastTrackServicePage.tsx`
- 配置 service_directory 的 `is_fast_track` 和 `fast_track_priority`

---

## Phase 4: 家医端 + 居民端

### 家医端
**文件**：`frontend/doctor/pages/CreateReferralPage.tsx`（如存在）或对应 modal
- 紧急度 dropdown 改成 `ROUTINE / URGENT / CRITICAL` 三选
- 新增 `is_red_flag` checkbox（独立于紧急度）
- 新增 `consult_mode` radio（OFFLINE / REMOTE / ADVICE）

### 居民端（规则 1）
- **零开发**：仅通知，二期再做家医端转诊看板
- 但居民端 `ReferralStatusPage` 需要：
  - 显示 `consult_mode` 标签（"远程会诊" / "专家建议中"）
  - 红通显示 fast-track 标识

---

## Phase 5: 测试 + 影子运行

### 单元测试
- `CrossEndServiceTest`：四象限车道判定（含 CRITICAL 边界）
- `FastTrackRoutingServiceTest`：满载切换 / 全失败兜底
- `FollowupAutoCreateServiceTest`：触发条件矩阵
- `ReferralCenterServiceTest`：补充 `requireStatus` 一致性测试（规则 4 验证）

### 集成测试
- 端到端：家医发起（含 4 种 urgency × red_flag 组合）→ 协调员路由 → 完成 → 闭环

### 影子运行（系统底座 P6 双轨）
- 落地后 1-2 周：新旧分流分布对比
- KPI：红通比例 / 黄色比例 / 绿色比例 / 错误路由率 / 改科室率
- 异常告警：CRITICAL 工单超 24h / 改科室率 > 30%

---

## 依赖图

```
P0 Migration V122
   ↓
P1 Domain (Referral / ServiceDirectory / FastTrackRoutingService / FollowupAutoCreateService)
   ↓                                          ↓
P2 API (DTO / Controller)              P5 单元测试（与 P1 并行）
   ↓
P3 Admin frontend ────────┐
P4 Doctor + Patient ──────┤
                          ↓
                    P5 集成测试
                          ↓
                    影子运行 1-2 周
```

---

## 工作量评估

| Phase | 文件数 | 估算 | Codex 可独立执行 |
|---|---|---|---|
| P0 Migration | 1 SQL | 0.5 天 | ✅ |
| P1 Domain | 6 Java（含 2 新建） | 2 天 | ⚠️ 需人工 review 红通匹配算法 |
| P2 API | 3 Controller + 5 DTO | 1 天 | ✅ |
| P3 Admin frontend | 1-2 TSX | 1 天 | ✅ |
| P4 Doctor + Patient | 2-3 TSX | 1 天 | ✅ |
| P5 测试 | 4 测试类 + e2e | 1-1.5 天 | ⚠️ 需 review 测试覆盖 |
| **总计** | **~22 文件** | **~7 天** | — |

**Codex 风险点**（需人工 review）：
- 规则 9 enum 拆分会影响所有现有 referral 数据迁移
- 规则 10 红通匹配算法涉及业务判断（容量算法 / 兜底策略）
- 规则 11 自动派单触发条件涉及 CareGap / 慢病用药等跨模块

---

## 出本次 Sprint 范围（二期）

- 规则 1：家医端持续看板（doctor_referral_task_list）
- 规则 2：对接真实排班系统（替换 Pilot seed）
- A&G 使用率反操纵 KPI 报表
- PIFU（patient-initiated follow-up）路径

---

## 红线（沿用 + 新增）

1. ❌ 协调员做成审批员/拦截员（V2 红线）
2. ❌ 把成功定义成"转诊量下降"（V2 红线）
3. ❌ 任何边界规则在芹芹拍板前进代码（V2.2 红线）
4. 🆕 ❌ **CRITICAL 工单不允许进黄色或绿色车道**（无论是否勾红旗）— B2 安全优先
5. 🆕 ❌ **改科室不留 reason_code + reason_text 双项不允许保存**（B5 防 KPI 反操纵漏洞）
6. 🆕 ❌ **`consult_mode` 不允许 HYBRID 值**（B4 防流程歧义，DTO + Service 双层守卫）
7. 🆕 ❌ **SLA 计时起点不允许从协调员接单算起**（B3 防做假，统一从 `created_at`）
8. 🆕 ❌ **患者确认不允许成为预约前置**（B1 防红通延误就诊）

---

## 落地路径

1. ~~芹芹回答 **B1-B5 五个 BLOCKER**~~ ✅ 2026-04-15 全部拍板
2. ~~本骨架转 codex-task v1~~ ✅ 本文件即 v1，文件改名去掉 `-skeleton` 后缀
3. Codex 按 P0→P5 分批执行，每个 Phase 编译门 + 人工 review
4. 落地后影子运行 1-2 周
5. 通知测试同事 11 个反馈的处置结果
6. 更新 `frontend/rules/` 规则库（如需）

---

## 变更日志

| 日期 | 版本 | 变更 | 决策人 |
|---|---|---|---|
| 2026-04-15 | v0.1 | 骨架初稿 — 待 BLOCKER 确认 | Claude |
| 2026-04-15 | v1.0 | 5 个 BLOCKER 全部拍板，骨架转正式 codex-task | 芹芹 |
