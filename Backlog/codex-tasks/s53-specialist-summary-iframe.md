# S53: 专家摘要 iframe 嵌入 — 完整规划 v1.1

> ⚠️ **执行状态（2026-04-16 更新）**
>
> - ✅ **P0 + P1 已完成并 push**（commit `1d61646d`）— Schema + Domain 层 + 41 tests
> - 🟡 **P2 / P3 / P4 / P5 剩余部分 PAUSED**，等 3 个外部信号之一
>
> **3 个触发信号**（任一到位就启动剩余 Phase 评估）：
> 1. HIS 技术对接方确认 iframe 嵌入位置 + allowed-origins
> 2. Pilot 6 科室科主任签字承诺
> 3. S52 Pilot 真实运行 ≥2 周的数据反馈
>
> **恢复工作的入口**：`Backlog/pending-triggers.md` 第 1 条
>
> **安全性**：P0+P1 代码不影响现有功能，新字段全可选，新 Service 未接入任何现有流程。
> 已落地到 main 分支可放心运行，只是新能力尚未对外暴露。
>
> **剩余工作量**：~5.5 天（P2 Claude 2d / P3 Codex 2d / P4 Codex 0.5d / P5 Claude 1d）

---

> **日期**: 2026-04-16
> **状态**: 🟡 **P0+P1 DONE / P2+ PAUSED pending signals**（原 v1.1 READY — 5 BLOCKER 锁定 + 3 高风险修复 + 4 中风险补齐）
> **类型**: 独立 Sprint，P0+P1 已完成 ~2.25 天 / 剩余 ~5.5 天
> **评分**: 7/10（涉及安全 token 机制 + iframe 嵌入 + 跨系统对接）
> **前置**:
> - ✅ S52 全量完成（commit `b45e2e14` + `f630bfbb`）
> - ✅ S53 P0+P1 已完成（commit `1d61646d`）
> - ⏳ 医共体 HIS 技术对接方联络确认
> - ⏳ Pilot 6 科室科主任签字承诺
> **目标**: Pilot 6 科室专科医师在医共体 HIS 里 30-60 秒填完结构化摘要，作为**数据质量 KPI** 追踪（不阻塞业务闭环）

---

## 📐 架构修订 — 3 个高风险修复 + 4 个中风险补齐

本 v1.1 在 v1.0 草案上修订了以下设计错误：

### ❗ 修复 1: 业务闭环与数据闭环解耦

**原错误**（v1.0）：把 `closeReferral` 条件 1 升级为 1a+1b+1c+1d 四子条件，要求专家填完结构化摘要才能闭环。

**问题**：系统可用性被医生个人行为卡死。医生忘填/抗拒/HIS 对接不顺 → 转诊链路瘫痪。

**修正**（v1.1）：
- **业务闭环**：完全回退到 S52 原版 4 条件（specialist_report_received_at / gp_followup|referral_back / patient_notified / next_step_acknowledged）
- **数据闭环**：专家结构化摘要作为独立 `specialist_summary_complete` 标记，进 KPI 仪表盘和反操纵镜像指标，**不参与闭环校验**
- 超期未填通过运营升级流程处理（手册第 5 节监控 + 第 16 节 FAQ Q13 四级升级路径），而非系统硬性阻塞

### ❗ 修复 2: Token 机制补服务端状态 + 原子 consume

**原错误**（v1.0）：Token 设计为 `base64(hmac(referral_id + user_id + expires))` 自包含格式，没有服务端状态。

**问题**：
- Token 被重放（捕获一次即可无限次提交）
- "单次使用"只能靠逻辑标记，无法原子保证
- 并发提交可能导致重复写入

**修正**（v1.1）：新建 `specialist_summary_token` 表 + 原子 consume SQL。

### ❗ 修复 3: Scheduler 加索引 + 时间边界

**原错误**（v1.0）：`@Scheduled(fixedRate = 60_000)` 每分钟全表扫描。

**问题**：数据量大后全表扫描性能炸。

**修正**（v1.1）：
- 频率从 60s → **300s**（5 分钟，足够覆盖最短 2h SLA）
- 查询加 `(status, specialist_summary_filled_at)` 复合索引
- 查询加时间边界 `specialist_report_received_at > NOW() - INTERVAL 72 HOUR`
- **不引入延迟队列**（Pilot 规模下是过度工程，放 V2.3 Roadmap）

### ⚠️ 补齐 1: key_findings 用 JSON 列而不是逗号字符串

逗号字符串无法统计、无法索引、不可扩展。改 MySQL 8 `JSON` 列类型。

### ⚠️ 补齐 2: followup_plan 定义 schema

不允许 TEXT + 自由 JSON。新建 `SpecialistFollowupPlan` DTO 类 + Jackson 序列化 + 后端 schema 校验。

### ⚠️ 补齐 3: Pilot 范围用配置字段

`service_directory.pilot_summary_required BOOLEAN` 字段，可运营配置，不硬编码科室白名单。

### ⚠️ 补齐 4: iframe 权限隔离升级（Origin + CSP，不用 Referer）

Referer 可伪造，改用：
- HTTP `Origin` header 白名单校验
- CSP `frame-ancestors` 指令（浏览器侧执行）
- Rate limit per token（1 次 consume 硬顶）+ per IP（10 次/分钟）
- 审计日志记录 User-Agent / Origin / Referer 三元组（不参与决策，只留痕）

---

## 🔒 5 个 BLOCKER 最终锁定

| B# | 决策 | 选项 | 理由 |
|---|---|---|---|
| **B1** Token 有效期 | ✅ | A: 4 小时 | 覆盖一次门诊时段，避免补填弱化即时性约束 |
| **B2** filled_by 来源 | ✅ | A: 直接存 HIS id 字符串 | 避免 HIS user 全量同步的 6-12 周对接周期，信任 HIS 身份认证边界 |
| **B3** Pilot 范围 | ✅ | B: `pilot_summary_required` 字段 | 可运营配置，便于扩/缩 Pilot 范围 |
| **B4** 代填 | ✅ | A: 允许但标记 `PROXY_BY_COORDINATOR` + 审计抽检率翻倍 | 和手册 V2.2.1 FAQ Q14 对齐 |
| **B5** 修改权限 | ✅ | A: 允许覆盖修改 + 审计日志 | 医疗文书有修订权是业内常规，关键是留痕不是禁止 |

---

## 📦 Phase 拆分（6 个批次）

### Phase 0: Schema V124 Migration

**文件**：`backend/src/main/resources/db/migration/V124__specialist_summary_schema.sql`

```sql
-- V2.2.1-rev: 专家摘要结构化字段（数据质量 KPI 用，不参与业务闭环）

-- 专科医师摘要字段（6 个数据字段 + 3 个元数据字段 + 1 个完整 flag）
ALTER TABLE referrals ADD COLUMN specialist_summary_visit_type VARCHAR(30) DEFAULT NULL
  COMMENT 'V2.2.1-rev 数据质量 KPI: OUTPATIENT_INITIAL/OUTPATIENT_FOLLOWUP/EXAM_EVALUATION/PROCEDURE/REMOTE_CONSULT/OTHER';

ALTER TABLE referrals ADD COLUMN specialist_summary_key_findings JSON DEFAULT NULL
  COMMENT 'V2.2.1-rev 关键结论多选: [CONFIRMED,RED_FLAG_RULED_OUT,NEEDS_FURTHER_EXAM,NEEDS_MEDICATION_ADJUST,NO_FINDING]';

ALTER TABLE referrals ADD COLUMN specialist_summary_followup_plan JSON DEFAULT NULL
  COMMENT 'V2.2.1-rev 基层接续要点 JSON: {cycle,metrics[],med_adjust[],responsibility}';

ALTER TABLE referrals ADD COLUMN specialist_summary_note VARCHAR(500) DEFAULT NULL
  COMMENT 'V2.2.1-rev 补充说明 ≤500 字';

ALTER TABLE referrals ADD COLUMN specialist_summary_filled_at DATETIME DEFAULT NULL
  COMMENT 'V2.2.1-rev 摘要填写时间，用于 KPI 响应时长';

ALTER TABLE referrals ADD COLUMN specialist_summary_filled_by VARCHAR(100) DEFAULT NULL
  COMMENT 'V2.2.1-rev HIS user id 字符串，不强连 users 表 (B2 决策)';

ALTER TABLE referrals ADD COLUMN specialist_summary_source VARCHAR(20) DEFAULT NULL
  COMMENT 'V2.2.1-rev HIS_IFRAME / GRYBY_WEB / PROXY_BY_COORDINATOR';

ALTER TABLE referrals ADD COLUMN specialist_summary_complete BOOLEAN NOT NULL DEFAULT FALSE
  COMMENT 'V2.2.1-rev 数据闭环 flag: 三字段齐全时为 true，KPI 统计用';

ALTER TABLE referrals ADD COLUMN specialist_summary_reminder_count INT NOT NULL DEFAULT 0
  COMMENT 'V2.2.1-rev 防重复告警计数，scheduler 用';

-- 索引：scheduler 查询优化（高风险 3 修复）
CREATE INDEX idx_referrals_pending_summary
  ON referrals (status, specialist_summary_filled_at);

-- service_directory Pilot 配置字段（B3 决策）
ALTER TABLE service_directory ADD COLUMN pilot_summary_required BOOLEAN NOT NULL DEFAULT FALSE
  COMMENT 'V2.2.1-rev Pilot 摘要填写要求，可运营配置，不硬编码科室白名单';

-- 给 Pilot 6 科室的现有服务线标记
UPDATE service_directory SET pilot_summary_required = TRUE
WHERE service_code IN (
  'CARDIO_CLINIC',       -- 心内科
  'CARDIAC_EMERGENCY',   -- 胸痛中心
  'ENDO_CLINIC',         -- 内分泌科
  'STROKE_GREEN',        -- 神经内科 / 卒中绿道
  'ORTHO_CLINIC',        -- 骨科
  'EYE_SCREENING',       -- 眼科
  'GASTRO_CLINIC'        -- 消化内科
);

-- Token 表（高风险 2 修复）
CREATE TABLE specialist_summary_token (
  token            VARCHAR(64)  NOT NULL PRIMARY KEY,
  referral_id      BIGINT       NOT NULL,
  specialist_id    VARCHAR(100) NOT NULL,
  issued_at        DATETIME     NOT NULL,
  expires_at       DATETIME     NOT NULL,
  consumed_at      DATETIME     DEFAULT NULL,
  consumed_by_ip   VARCHAR(45)  DEFAULT NULL,
  consumed_by_ua   VARCHAR(500) DEFAULT NULL,
  issued_by_user   VARCHAR(100) DEFAULT NULL,
  INDEX idx_token_referral (referral_id),
  INDEX idx_token_expires (expires_at),
  INDEX idx_token_consumed (consumed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  COMMENT 'V2.2.1-rev S53 一次性 token 表，防重放 + 原子 consume';
```

**风险**：低 — 全部 ADD COLUMN + CREATE INDEX + CREATE TABLE，无破坏性操作
**工作量**：0.75 天（比 v1.0 的 0.5 天多 0.25 是因为 token 表）

---

### Phase 1: 后端 Domain 层

**不修改 `ReferralCenterService.closeReferral()`**（高风险 1 修复的关键）。

**新增文件**：

| 文件 | 功能 | 风险 |
|---|---|---|
| `domain/specialistsummary/SpecialistSummaryService.java` | 核心填写业务 | 中 |
| `domain/specialistsummary/SpecialistFollowupPlan.java` | DTO 类 + Jackson 序列化 | 低 |
| `domain/specialistsummary/SpecialistSummaryTokenService.java` | Token 生成 + 原子 consume | **高** |
| `domain/specialistsummary/SpecialistSummaryToken.java` | Token 实体 | 低 |
| `domain/specialistsummary/SpecialistSummaryTokenRepository.java` | JPA Repository | 低 |

**修改文件**：

| 文件 | 改动 | 风险 |
|---|---|---|
| `domain/crossend/Referral.java` | +9 字段（数据 + 元数据 + flag + reminder_count）| 低 |
| `domain/referralcenter/ServiceDirectory.java` | +1 字段 `pilotSummaryRequired` | 低 |

**关键算法**：

#### SpecialistSummaryService.fillSummary()

```java
@Transactional
public Referral fillSummary(String token, FillSummaryRequest request) {
    // 1. Token 原子 consume（抛 CONFLICT 如已用/过期/不存在）
    SpecialistSummaryToken tokenRecord = tokenService.consumeAndGet(token, currentClientIp(), currentUserAgent());

    // 2. 查 referral
    Referral referral = referralRepository.findById(tokenRecord.getReferralId())
        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "工单不存在"));

    // 3. 状态校验（允许 SCHEDULED / IN_PROGRESS / SPECIALIST_DONE / REFERRING_BACK）
    //    注意：不要求已经 SPECIALIST_DONE，允许专科医师在 SCHEDULED 阶段直接填
    if (!ALLOWED_FILL_STATUSES.contains(referral.getStatus())) {
        throw new ResponseStatusException(HttpStatus.CONFLICT,
            "当前状态 " + referral.getStatus() + " 不允许填写摘要");
    }

    // 4. 字段白名单校验
    validateVisitType(request.getVisitType());
    validateKeyFindings(request.getKeyFindings());
    followupPlanValidator.validate(request.getFollowupPlan());  // schema 校验

    // 5. 如果是修订（B5 允许覆盖），记录到审计日志
    boolean isModification = referral.getSpecialistSummaryFilledAt() != null;
    if (isModification) {
        auditService.log("specialist_summary_modified", referral.getId(), tokenRecord.getSpecialistId());
    }

    // 6. 写入摘要字段
    referral.setSpecialistSummaryVisitType(request.getVisitType());
    referral.setSpecialistSummaryKeyFindings(request.getKeyFindings());  // JSON 序列化
    referral.setSpecialistSummaryFollowupPlan(request.getFollowupPlan()); // JSON 序列化
    referral.setSpecialistSummaryNote(request.getNote());
    referral.setSpecialistSummaryFilledAt(LocalDateTime.now());
    referral.setSpecialistSummaryFilledBy(tokenRecord.getSpecialistId());
    referral.setSpecialistSummarySource(request.getSource());  // HIS_IFRAME / GRYBY_WEB / PROXY_BY_COORDINATOR
    referral.setSpecialistSummaryComplete(true);  // 三字段齐 = complete

    // 7. 如果 referral 还在 SCHEDULED/IN_PROGRESS 且摘要已填，自动推进到 SPECIALIST_DONE
    //    注意：只推进状态，不触发闭环校验
    if (ReferralStatus.SCHEDULED.equals(referral.getStatus())
            || ReferralStatus.IN_PROGRESS.equals(referral.getStatus())) {
        referral.setStatus(ReferralStatus.SPECIALIST_DONE);
        referral.setSpecialistReportReceivedAt(LocalDateTime.now());
        // 触发 followupAutoCreateService（保持 S52 规则 11 行为）
        followupAutoCreateService.evaluate(referral);
    }

    return referralRepository.save(referral);
}
```

#### SpecialistSummaryTokenService.consumeAndGet()

```java
@Transactional
public SpecialistSummaryToken consumeAndGet(String token, String clientIp, String userAgent) {
    // 原子更新：consumed_at IS NULL → NOW()
    int updated = jdbcTemplate.update(
        "UPDATE specialist_summary_token " +
        "SET consumed_at = ?, consumed_by_ip = ?, consumed_by_ua = ? " +
        "WHERE token = ? AND consumed_at IS NULL AND expires_at > ?",
        LocalDateTime.now(), clientIp, userAgent, token, LocalDateTime.now()
    );
    if (updated == 0) {
        // 区分原因：不存在 / 已过期 / 已使用
        Optional<SpecialistSummaryToken> existing = tokenRepository.findById(token);
        if (existing.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "token 不存在");
        }
        SpecialistSummaryToken t = existing.get();
        if (t.getConsumedAt() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "token 已使用，不能重复填写");
        }
        if (t.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.GONE, "token 已过期，请重新生成");
        }
        // 兜底：并发条件下 update 失败但状态正常
        throw new ResponseStatusException(HttpStatus.CONFLICT, "token 并发冲突");
    }
    return tokenRepository.findById(token).orElseThrow();
}

public SpecialistSummaryToken generate(Long referralId, String specialistId, String issuedByUser) {
    // Token 格式：UUID + HMAC(referral_id + specialist_id + issued_at) 前 32 字符
    // 长度 64 字符，足够防爆破
    String tokenValue = generateSecureToken(referralId, specialistId);

    SpecialistSummaryToken token = new SpecialistSummaryToken();
    token.setToken(tokenValue);
    token.setReferralId(referralId);
    token.setSpecialistId(specialistId);
    token.setIssuedAt(LocalDateTime.now());
    token.setExpiresAt(LocalDateTime.now().plusHours(4));  // B1: 4 小时
    token.setIssuedByUser(issuedByUser);

    return tokenRepository.save(token);
}
```

#### SpecialistFollowupPlan DTO

```java
public record SpecialistFollowupPlan(
    String cycle,              // "1W" / "2W" / "1M" / "3M" / "NONE"
    List<MonitorMetric> metrics,
    List<MedicationAdjust> medAdjust,
    String responsibility      // "GP" / "SPECIALIST" / "OTHER_SPECIALTY" / "PIFU"
) {
    public record MonitorMetric(String type, String target) {}
    public record MedicationAdjust(String action, String drug) {}
}
```

**后端 schema 校验器**（SpecialistFollowupPlanValidator）强制：
- `cycle` in {"1W", "2W", "1M", "3M", "NONE"}
- `metrics[].type` in {"HBA1C", "BP", "LDL", "RENAL", "LIVER", "OTHER"}
- `medAdjust[].action` in {"NEW", "STOP", "ADJUST"}
- `responsibility` in {"GP", "SPECIALIST", "OTHER_SPECIALTY", "PIFU"}

**工作量**：1.5 天

---

### Phase 2: 后端 API 层

**新增 Controller**：`domain/specialistsummary/SpecialistSummaryController.java`

| Method | Path | 认证 | 用途 |
|---|---|---|---|
| `POST` | `/api/v1/admin/referral-center/referrals/{id}/summary-token` | JWT（转诊员/系统）| 生成一次性 token |
| `GET` | `/api/v1/embed/specialist-summary/{token}` | token 校验 | iframe 初始化数据 |
| `POST` | `/api/v1/embed/specialist-summary/{token}/fill` | token 原子 consume | 提交摘要 |
| `PATCH` | `/api/v1/admin/referral-center/referrals/{id}/summary` | JWT（专家登录 + 4h 内）| 修订摘要（B5）|

**安全中间件**：

```java
// OriginCheckFilter — 只对 /api/v1/embed/** 生效
@Component
public class OriginCheckFilter extends OncePerRequestFilter {
    @Value("${referral.embed.allowed-origins}")
    private Set<String> allowedOrigins;

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse resp, FilterChain chain) {
        if (!req.getRequestURI().startsWith("/api/v1/embed/")) {
            chain.doFilter(req, resp); return;
        }
        String origin = req.getHeader("Origin");
        if (origin == null || !allowedOrigins.contains(origin)) {
            resp.sendError(403, "iframe origin not allowed: " + origin);
            return;
        }
        // 设置 CSP frame-ancestors 响应 header
        resp.setHeader("Content-Security-Policy",
            "frame-ancestors " + String.join(" ", allowedOrigins));
        chain.doFilter(req, resp);
    }
}
```

**Rate Limit**：复用项目已有的 `RateLimitFilter`（S48 已实现），新增两个规则：
- `/api/v1/embed/specialist-summary/*/fill` → 10 次/分钟 per IP
- `/api/v1/admin/referral-center/referrals/*/summary-token` → 30 次/分钟 per JWT

**配置文件新增**：

```yaml
# application-prod.yml
referral:
  embed:
    allowed-origins:
      - https://his.medical-consortium.example.com
      - https://referral.gryby.cn  # GRYBY 自身域名，允许测试页面
    token-secret: ${SPECIALIST_SUMMARY_TOKEN_SECRET:}
    token-ttl-hours: 4
```

**工作量**：2 天

---

### Phase 3: 前端 iframe 嵌入页面

**新文件**：

```
frontend/
  embed.html                                          # 独立 entry point
  embed/
    main.tsx                                          # 入口
    SpecialistSummaryEmbed.tsx                        # 主页面组件
    components/
      VisitTypeSelector.tsx                           # 单选
      KeyFindingsMultiSelect.tsx                      # 多选
      FollowupPlanForm.tsx                            # 复合结构化
      SummarySuccessBanner.tsx                        # 提交成功闪动 2s
    api.ts                                            # iframe 专用 API client（无 JWT）
    styles/embed.css                                  # 极简样式，无导航栏
```

**Vite 配置**（新 entry point）：

```typescript
// vite.config.ts 多 entry 增加
rollupOptions: {
  input: {
    main: resolve(__dirname, 'index.html'),
    admin: resolve(__dirname, 'admin.html'),
    doctor: resolve(__dirname, 'doctor.html'),
    caregiver: resolve(__dirname, 'caregiver.html'),
    embed: resolve(__dirname, 'embed.html'),  // 🆕 V2.2.1-rev S53
  },
  output: {
    manualChunks: {
      // embed bundle 不共享 admin/doctor 依赖
    }
  }
}
```

**UI 设计要求**：
- 宽度 800px 默认（HIS 嵌入位置）
- 高度自适应（iframe onload 后通过 postMessage 通知父页面 resize）
- 无导航栏、无 logo、无多余元素
- 3 字段结构化表单：visit_type radio + key_findings checkbox + followup_plan 组合
- 默认选项智能预填（根据 `referral.urgencyLevel` 和 `isRedFlag` 提示建议值，但不强制）
- 提交按钮区域：主按钮"确认提交" + 辅按钮"保存草稿"（PATCH 修订用）
- 提交成功：闪动 2 秒 → 自动关闭 iframe（通过 postMessage 通知父页面）
- 错误态：token 过期 / referral 状态不合法 / 白名单不在 → 明确中文提示 + 联系方式

**Bundle size 目标**：`embed.*.js` gzip < 50KB（不 import recharts / framer-motion 等大依赖）

**工作量**：2 天

---

### Phase 4: Scheduler — 摘要超期提醒

**新文件**：`domain/specialistsummary/SpecialistSummaryReminderScheduler.java`

```java
@Component
@RequiredArgsConstructor
@Slf4j
public class SpecialistSummaryReminderScheduler {

    private final ReferralRepository referralRepository;
    private final SystemNotificationService notificationService;

    @Scheduled(fixedRate = 300_000)  // 5 分钟，高风险 3 修复
    @Transactional
    public void checkPendingSummaries() {
        LocalDateTime cutoff = LocalDateTime.now().minusHours(72);

        // 只查 SPECIALIST_DONE && summary_filled_at IS NULL && 72 小时内
        // 有索引 (status, specialist_summary_filled_at) 支持
        List<Referral> pending = referralRepository
            .findByStatusAndSpecialistSummaryFilledAtIsNullAndSpecialistReportReceivedAtAfter(
                ReferralStatus.SPECIALIST_DONE, cutoff);

        for (Referral r : pending) {
            // 只处理 Pilot 范围
            if (!isPilotScope(r)) continue;

            long minutesSinceDone = Duration.between(
                r.getSpecialistReportReceivedAt(), LocalDateTime.now()
            ).toMinutes();

            // 按车道分档：红通 2h / 黄色 24h / 绿色 48h / 任意 72h 终极升级
            int targetReminderLevel = computeReminderLevel(r, minutesSinceDone);
            if (targetReminderLevel > r.getSpecialistSummaryReminderCount()) {
                dispatchReminder(r, targetReminderLevel);
                r.setSpecialistSummaryReminderCount(targetReminderLevel);
                referralRepository.save(r);
            }
        }
    }

    private boolean isPilotScope(Referral r) {
        // 查 service_directory.pilot_summary_required
        // B3 决策：按字段判定，不硬编码科室白名单
    }

    // Level 1: 专家本人 / Level 2: 科主任 / Level 3: 转诊中心主管 / Level 4: 医共体办公室
}
```

**工作量**：0.5 天

---

### Phase 5: 测试 + Pilot 启动准备

**测试类**（遵循 S52 P5 的 JUnit5 + Mockito 风格）：

| 测试类 | 测试数 | 覆盖 |
|---|---|---|
| `SpecialistSummaryServiceTest` | ~12 | 字段校验 / 状态流转 / 触发自动派单 / source enum / 修订覆盖 |
| `SpecialistSummaryTokenServiceTest` | ~8 | 生成 / 原子 consume 并发测试 / 过期 / 重放 reject |
| `SpecialistFollowupPlanValidatorTest` | ~6 | schema 白名单校验 / 非法枚举 / 嵌套结构 |
| `SpecialistSummaryReminderSchedulerTest` | ~5 | 分档升级 / 防重复告警 / Pilot 范围过滤 |
| `ReferralCenterServiceTest` 扩展 | +2 | 验证 closeReferral 不被摘要字段影响（回归保护）|

**并发测试重点**（SpecialistSummaryTokenServiceTest）：

```java
@Test
void atomicConsumePreventsConcurrentReuse() {
    // 模拟同一 token 被 10 个线程同时 consume
    // 预期：1 个成功，9 个抛 CONFLICT
    String token = generateTestToken();
    ExecutorService pool = Executors.newFixedThreadPool(10);
    AtomicInteger successCount = new AtomicInteger();
    AtomicInteger conflictCount = new AtomicInteger();

    CountDownLatch latch = new CountDownLatch(10);
    for (int i = 0; i < 10; i++) {
        pool.submit(() -> {
            try {
                tokenService.consumeAndGet(token, "127.0.0.1", "test-ua");
                successCount.incrementAndGet();
            } catch (ResponseStatusException e) {
                if (e.getStatusCode() == HttpStatus.CONFLICT) conflictCount.incrementAndGet();
            } finally {
                latch.countDown();
            }
        });
    }
    latch.await();
    assertEquals(1, successCount.get());
    assertEquals(9, conflictCount.get());
}
```

**Pilot 启动 Checklist**：
- [ ] 医共体 HIS 技术对接方：iframe 嵌入位置 + allowed-origins 配置
- [ ] GRYBY 侧：生成 `SPECIALIST_SUMMARY_TOKEN_SECRET` 环境变量（prod）
- [ ] 6 科室专家启动会 + 现场协助蹲点安排
- [ ] KPI 看板搭建（填写率 / 时效 / source 分布）
- [ ] 转诊员培训（V2.2.1-rev 手册第 10 节新逻辑）

**工作量**：1.5 天

---

## 📊 工作量汇总

| Phase | v1.0 估算 | v1.1 估算 | 变化原因 |
|---|---|---|---|
| P0 V124 Schema | 0.5 天 | 0.75 天 | +token 表 + 索引 |
| P1 Domain | 2 天 | 1.5 天 | -closeReferral 改动 |
| P2 Controller + Token | 1.5 天 | 2 天 | +原子 consume + Origin filter + rate limit |
| P3 iframe frontend | 2 天 | 2 天 | CSP 配置属增量 |
| P4 Scheduler | 0.5 天 | 0.5 天 | 不变 |
| P5 测试 + 启动准备 | 1.5 天 | 1.5 天 | 测试重心调整（不测闭环 1b/1c/1d）|
| **合计** | **~8 天** | **~8.25 天** | 基本持平 |

---

## 🚨 红线（S53 新增 3 条）

1. ❌ **业务闭环不允许被专家结构化摘要字段阻塞**（V2.2.1-rev 核心原则）
2. ❌ **token 不允许无服务端状态，必须走数据库原子 consume**（高风险 2 修复）
3. ❌ **iframe 入口不允许仅靠 token 无 Origin 校验**（高风险 4 修复）

---

## 🎯 执行路线（推荐）

**前置条件**（必须完成才能开工）：
- [ ] 医共体 HIS 技术对接方确认可提供 iframe 嵌入位置
- [ ] HIS 侧 allowed-origins 域名确定
- [ ] Pilot 6 科室科主任签字

**执行方案 A（保守）**：Claude 全程主导
- P0 Claude → P1 Claude → P2 Claude（token 安全关键）→ P3 Claude 或 Codex → P4 Codex → P5 Claude
- 时间：~8.25 天

**执行方案 B（混合）**：按风险分工
- P0 Claude（schema）
- P1 Claude（Domain + Token 核心）**不让 Codex 碰 token**
- P2 Claude（Controller + Origin filter）
- P3 **Codex 子任务**（iframe frontend UI，较独立）
- P4 **Codex 子任务**（Scheduler，简单）
- P5 Claude（测试，业务规则密集）
- 时间：~7 天（并行节省）

**推荐方案 B**：安全相关 Claude 把关，独立 UI/Scheduler 交 Codex 节省时间。

---

## 📝 待芹芹最终确认项

- [ ] 执行方案 A 还是 B？
- [ ] S53 前置条件（HIS 对接 + 科主任签字）的**实际进度**如何？
- [ ] Pilot 启动时间预期？影响 S53 开工时机。

---

## 变更日志

| 日期 | 版本 | 变更 | 决策人 |
|---|---|---|---|
| 2026-04-16 | v1.0 草案 | 初始规划 — 含 5 BLOCKER 待定 | Claude |
| 2026-04-16 | **v1.1** | 审慎评估后修订：3 高风险修复 + 4 中风险补齐 + 5 BLOCKER 锁定 | Claude / 芹芹 |
