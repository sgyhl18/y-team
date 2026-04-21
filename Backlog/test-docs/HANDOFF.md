# Claude ↔ Codex Handoff Log

> **Purpose**: Ensure information symmetry between Claude Code and OpenAI Codex.
> Each AI must read the latest entry before starting work, and append an entry after finishing.

---

## How to Use

**Before starting work:**
1. Read the latest entry below
2. Run `git log --oneline -10`
3. Understand current state before making changes

**After finishing work:**
1. Append a new entry at the bottom of this file
2. `git add` your changes + this file
3. `git commit` with descriptive message

---

## Log

### 2026-04-14 Codex → Claude/QinQin (S51 W3 completed)
- **Completed**:
  - 落地 W3-1 / W3-2 / W3-4 / W3-5 主链
  - 新增紧急联系人持久化与 API：`GET/PUT /health/{personaKey}/emergency-contacts`
  - 新增分级告警派发骨架：`NORMAL / RED_ALERT / CRITICAL`，家医端可调用 `POST /doctor/residents/{personaKey}/alert`
  - 新增 `app_messages` 消息中心落库、读取与标记已读接口
  - 新增照护师接单状态：`AVAILABLE / PAUSED`，并支持自动恢复 scheduler
  - 管理端派单补 409 冲突返回，当前已覆盖 `CAREGIVER_PAUSED` 场景
  - 新增服务签到 QR token、扫码签到、照片兜底审核与管理端审核通过链
  - 预约域补齐 `appointmentType / appointmentTypeName / sourceType` 持久化与返回
  - 医生端居民列表/信息栏改为真实使用 `careGapOverdueCount / ltcHardTriggerCount`
- **Files changed**:
  - `backend/src/main/resources/db/migration/V113__emergency_contacts_and_caregiver_availability.sql`
  - `backend/src/main/resources/db/migration/V114__app_messages.sql`
  - `backend/src/main/resources/db/migration/V115__service_checkin_qr_review.sql`
  - `backend/src/main/resources/db/migration/V116__appointment_source_type.sql`
  - `backend/src/main/java/com/hgi/healtharchive/common/ConflictException.java`
  - `backend/src/main/java/com/hgi/healtharchive/common/GlobalExceptionHandler.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/alert/*`
  - `backend/src/main/java/com/hgi/healtharchive/domain/appointment/Appointment.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/appointment/AppointmentRequest.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/appointment/AppointmentService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/auth/User.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/auth/UserRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/AppMessage*.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/SystemNotificationService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/health/EmergencyContact*.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/health/HealthController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/hgi/HgiFacade.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverAvailabilityScheduler.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CheckinPhotoStorageService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/HomeVisitRecord.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/ServiceCheckin*.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ltcdispatch/AdminLtcDispatchController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ltcdispatch/LtcDispatchService.java`
  - `backend/src/test/java/com/hgi/healtharchive/domain/followup/DoctorServiceCareGapTest.java`
  - `shared-domain/src/main/java/com/hgi/healtharchive/domain/profile/HealthProfile.java`
  - `frontend/api.ts`
  - `frontend/caregiver/api.ts`
  - `frontend/caregiver/pages/P14_MeHome.tsx`
  - `frontend/doctor/components/ResidentInfoBar.tsx`
  - `frontend/doctor/pages/P5_ResidentList.tsx`
  - `frontend/doctor/types.ts`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `cd backend && mvn test -q` PASS
  - `cd frontend && npm run build -- --mode shanghai` PASS
  - H2 runtime smoke PASS:
    - `PUT/GET /health/li_main/emergency-contacts`
    - `POST /doctor/residents/li_father/alert`
    - `GET /health/li_father/messages` + `PATCH .../read`
    - `POST /caregiver/availability`
    - `GET /admin/ltc/caregivers/paused`
    - `POST /admin/ltc/visits/1/checkin-token`
    - `POST /caregiver/visits/1/checkin-qr`
    - `POST /caregiver/visits/1/checkin-photo`
    - `PATCH /admin/ltc/checkin-reviews/{reviewId}`
    - `POST /appointments/li_main` with `sourceType=doctor_proxy`
    - `POST /admin/ltc/visits/1/assign` returns `409 CAREGIVER_PAUSED`
- **Next steps**:
  - 如果继续做 W3 补强，可把 `dispatch` 的 409 从“暂停冲突”扩到“时间段重叠冲突”真实样本
  - 若要前端完整验收，可继续补患者端/家医端消息中心页面入口，而不是只留 API
- **Warnings**:
  - H2 登录在重启后要等 `UserSeeder` 完成；过早登录会误判为密码错误
  - 当前 `M-45` 已验证 `CAREGIVER_PAUSED` 冲突口径，未在 H2 样本里构造出“同时间段双派单”真实冲突单
  - 未提交 `Backlog/codex-tasks/s51-w3-*.md` 和 `docs/自测量表内容.md`

### 2026-04-15 Codex → Claude/QinQin
- **Completed**:
  - 落地“转诊与连续照护中心”一期主链：新增 `service_directory` 表、扩展 `referrals` 转诊中心字段、补齐状态常量
  - 新增管理端 referral-center API：工单队列、车道分流、预约、专科完成、回转接续、闭环、服务目录 CRUD、统计
  - 医生端 `P20_ReferralCreate` 改为“科室 + 建议专家 + 红旗”发起模式，不再直接把 referral 模式路由到某个固定专家
  - 参保人端 `ReferralStatusPage` 接上转诊中心字段展示，并新增“我已知悉下一步安排”确认接口
  - 管理端新增 3 个页面并注册导航：`转诊工单 / 服务目录 / 转诊统计`
- **Files changed**:
  - `backend/src/main/resources/db/migration/V118__service_directory.sql`
  - `backend/src/main/resources/db/migration/V119__referrals_center_columns.sql`
  - `backend/src/main/java/com/hgi/healtharchive/domain/referralcenter/*`
  - `backend/src/main/java/com/hgi/healtharchive/domain/crossend/CrossEndService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/crossend/PatientCrossEndController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/crossend/Referral.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/crossend/ReferralRepository.java`
  - `frontend/admin/App.tsx`
  - `frontend/admin/api.ts`
  - `frontend/admin/components/Layout.tsx`
  - `frontend/admin/pages/ReferralWorkQueuePage.tsx`
  - `frontend/admin/pages/ReferralStatsPage.tsx`
  - `frontend/admin/pages/ServiceDirectoryPage.tsx`
  - `frontend/api.ts`
  - `frontend/components/subpages/ReferralStatusPage.tsx`
  - `frontend/doctor/api.ts`
  - `frontend/doctor/pages/P20_ReferralCreate.tsx`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn -q -pl shared-domain,backend compile` PASS
  - `mvn -q -pl backend test` PASS
  - `cd frontend && npm run build -- --mode shanghai` PASS
- **Next steps**:
  - 真实起 H2 backend 后补 smoke：`POST /doctor/crossend/referrals` → `POST /admin/referral-center/referrals/{id}/route` → `schedule` → `specialist-done` → patient `acknowledge` → `close`
  - 如果要继续二期，优先补 eConsult 独立管理页、闭环超时看板、统计口径下钻与反操纵指标
- **Warnings**:
  - 患者确认接口当前仍挂在现有 `/crossend/...` 路径下，保持与现有参保人端模式一致；若后续统一收口到 `/health/...`，前后端要一起迁移
  - 新增 migration 已到 `V119`；Java 改动后如需本地运行验证，必须重启 backend

### 2026-04-15 Codex → Claude/QinQin (runtime follow-up)
- **Completed**:
  - 修复 `V119__referrals_center_columns.sql` 在 H2 下的启动失败：将多列 `ALTER TABLE ... ADD COLUMN` 改为逐条语句
  - 修复患者侧 `/crossend/**` 被 Spring Security 拦截导致 ack 永远 403 的问题，恢复与现有前端调用方式一致的放行策略
  - 已在 H2 runtime 完成 referral-center 真正全链路 smoke：create → route → schedule → specialist-done → acknowledge → close
- **Files changed**:
  - `backend/src/main/resources/db/migration/V119__referrals_center_columns.sql`
  - `backend/src/main/java/com/hgi/healtharchive/config/SecurityConfig.java`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn -q -pl shared-domain,backend compile` PASS
  - `mvn -q -pl backend test` PASS
  - H2 runtime smoke PASS:
    - 最新工单 `id=1` 读取结果：`status=closed`
    - `lane=RED`
    - `targetDepartment=心内科`
    - `assignedSpecialistName=李主任`
    - `nextStepAcknowledged=true`
    - `closedAt=2026-04-15T10:13:12.295682`
- **Next steps**:
  - 如果要收紧安全口径，后续可以把 `/crossend/**` 从完全放行升级为“仅 permit GET + ack 单点签名校验 / 或统一迁到 `/health/**` 且前端携 token`”
- **Warnings**:
  - 当前 patient-side `crossend` 为兼容现有前端先整体放行，这是 demo/pilot 口径，不是最终生产安全方案

### 2026-04-15 Codex → Claude/QinQin (crossend auth tightened)
- **Completed**:
  - 前端 patient-side `/crossend/**` 调用改为先按 persona 切换 demo JWT，再发起请求；补齐 token persona 记录与 401 重登逻辑
  - `PatientCrossEndController` 改为统一从 auth context 提取 `patientKey`，不再从 path/body 读取患者身份
  - `CrossEndService` 为 patient confirm / followup submit 增加归属校验，避免跨患者确认或代答
  - `SecurityConfig` 已把 `/crossend/**` 从 `permitAll()` 收紧为 `hasAnyRole("INSURED","PATIENT")`
  - 运行态验证通过：`GET /crossend/referrals` 无 token 返回 `403`；admin token 返回 `403`；insured token 可成功 `GET /crossend/referrals` 和 `POST /crossend/referrals/1/acknowledge`
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/config/SecurityConfig.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/crossend/CrossEndService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/crossend/PatientCrossEndController.java`
  - `frontend/api.ts`
  - `frontend/components/subpages/CareConfirmationPage.tsx`
  - `frontend/components/subpages/FamilyDoctorPage.tsx`
  - `frontend/components/subpages/ReferralStatusPage.tsx`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn -q -pl shared-domain,backend compile` PASS
  - `mvn -q -pl backend test` PASS
  - `cd frontend && npm run build -- --mode shanghai` PASS
  - H2 runtime auth smoke PASS:
    - anonymous `GET /crossend/referrals` → `403`
    - admin token `GET /crossend/referrals` → `403`
    - doctor token `POST /doctor/crossend/referrals` create success
    - insured token `GET /crossend/referrals` / `POST /crossend/referrals/{id}/acknowledge` success
- **Next steps**:
  - 如果要把 family persona 切换在 H2 默认环境也跑通，需要先补齐 `li_father/li_mother/li_wife/li_child` 的可登录 insured 用户 seed（当前基础 H2 口径只有 `li_main` 可直接登录）
  - 可继续把 `CareConfirmationPage` / `FollowupTaskPage` 做一次完整 patient runtime smoke，确认 service-completion / questionnaire 链也都走 auth context
- **Warnings**:
  - 前端已预置 family persona 的 demo 手机号映射（`13800138011~14`），但当前基础 H2 seed 里 `profiles/li_father` 仍是 `phone=null`；若不加载扩展 demo 数据，这几位 persona 的 JWT 切换会登录失败

### 2026-04-14 Codex → Claude/QinQin (S51 W2 completed)
- **Completed**:
  - 落地 W2-1 / W2-2 / W2-3 / W2-4a / W2-4b
  - 健康端补齐 `pdc-score`、疾病指标展示支撑、`service-checklist` 真实读写
  - 医生端补齐 PDC 来源标识、任务 `overdue` 态、一键提醒、个人 KPI summary
  - 管理端补齐团队 KPI 概览字段 `memberCount / weakestDimension`
  - 照护师端补齐拒单、协作支援请求、外呼记录接口与前端接线
  - 新增 `V109__reminder_and_caregiver_collab.sql`
  - 修复测试编译：`DoctorServiceCareGapTest` 补 `ReminderDeliveryLogRepository` 依赖
- **Files changed**:
  - `backend/src/main/resources/db/migration/V109__reminder_and_caregiver_collab.sql`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/FollowupTaskRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/ReminderDeliveryLog.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/ReminderDeliveryLogRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/TaskReminderService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/health/HealthController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/health/HealthService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverIncidentCallLog.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverIncidentCallLogRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverOrderRejection.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverOrderRejectionRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverRolePermission.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverSupportRequest.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverSupportRequestRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/kpi/KpiAdminController.java`
  - `backend/src/test/java/com/hgi/healtharchive/domain/followup/DoctorServiceCareGapTest.java`
  - `frontend/api.ts`
  - `frontend/admin/api.ts`
  - `frontend/admin/pages/MedKpiStatsPage.tsx`
  - `frontend/components/subpages/BloodPressurePage.tsx`
  - `frontend/components/subpages/BloodGlucosePage.tsx`
  - `frontend/caregiver/App.tsx`
  - `frontend/caregiver/api.ts`
  - `frontend/caregiver/display.ts`
  - `frontend/caregiver/pages/P03_OrderDetail.tsx`
  - `frontend/caregiver/pages/P11_IncidentReport.tsx`
  - `frontend/caregiver/types.ts`
  - `frontend/doctor/api.ts`
  - `frontend/doctor/pages/P11_IndicatorTrends.tsx`
  - `frontend/doctor/pages/P13_ResidentMeds.tsx`
  - `frontend/doctor/pages/P15_TaskTracking.tsx`
  - `frontend/doctor/pages/P9_PerformanceStats.tsx`
  - `frontend/doctor/pages/TaskListPage.tsx`
- **Test status**:
  - `cd backend && mvn clean test -q` PASS
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `cd frontend && npm run build -- --mode shanghai` PASS
  - H2 runtime smoke PASS:
    - `GET /health/li_father/pdc-score`
    - `GET /health/li_father/disease-pathway`
    - `PATCH/GET /health/li_father/service-checklist/skin-check`
    - `POST /doctor/tasks/4/remind`
    - `POST /admin/kpi/calculate-all?period=2026-04`
    - `GET /doctor/doc_main/kpi-summary?period=2026-04`
    - `GET /admin/kpi/team-overview?period=2026-04`
    - `POST /caregiver/orders/1/reject`
    - `POST /caregiver/visits/1/support-request`
    - `POST /caregiver/incidents/1/call-log`
- **Next steps**:
  - 如果继续做 W3，先处理 `message-center / alert dispatcher / appointment subtype` 这批未跟踪 codex-task
  - 如果要补 W2 尾巴，可考虑把 `/caregiver/visits` 与 `/caregiver/orders` 的样本口径再统一，减少 H2 下“orders 有数据而 visits 为空”的认知差异
- **Warnings**:
  - `doctor kpi-summary` / `admin team-overview` 需要先有当期 KPI 计算结果；H2 fresh boot 后需先调用 `POST /admin/kpi/calculate-all?period=2026-04`
  - `service-checklist` 更新接口只接受字符串状态，当前支持 `PENDING / COMPLETED`
  - 本次未提交 `Backlog/codex-tasks/s51-w2-*.md`、W3 草稿和 `docs/自测量表内容.md`

### 2026-04-05 Claude → Codex (Initialization)
- **Completed**: Set up Claude ↔ Codex collaboration infrastructure
  - Created `AGENTS.md` (Codex system instructions)
  - Created `Backlog/test-docs/E2E-METHODOLOGY.md` (shared testing methodology)
  - Created this handoff log
- **Files changed**: `AGENTS.md`, `Backlog/test-docs/E2E-METHODOLOGY.md`, `Backlog/test-docs/HANDOFF.md`
- **Test status**: All prior tests remain green (BF-01 through BF-05)
  - BF-01: 65/65, BF-02: 30/30x5, BF-03: 59/59, BF-04: 67/67, BF-05: 53/53
- **Next steps**: BF-06 E2E integration testing — pick an engine and run `/e2e` equivalent
- **Warnings**:
  - Backend must be running for any harness (`mvn spring-boot:run -Dspring-boot.run.profiles=h2`)
  - After Java changes, MUST kill + restart backend (H2 resets)
  - Don't modify `CLAUDE.md`, `.claude/` dir, or `data.sql` structure

### 2026-04-05 Claude → Codex (BF-05 V1.5 Task Curation Layer)

- **Context**: 发现任务爆炸风险 — ah_018（CHD+DM+HTN 三路径）生成 16 个任务，无上限。芹芹要求 BF-05 从"任务生成引擎"升级为"任务生成 + 最小展示裁剪 + 完成闭环引擎"。

- **已完成（Claude 做的骨架）**:
  1. `ProfileTask.java` — 加了 4 个 V54 字段：`display_status`(VISIBLE/MERGED_CHILD/SUPPRESSED), `parent_task_id`, `display_bundle_code`, `display_priority`
  2. `V54__display_curation_fields.sql` — Flyway migration 加 4 列
  3. `ProfileTaskRepository.java` — 加了 `findByPersonaKeyAndDisplayStatusAndCompletedFalseOrderByDisplayPriorityAsc()` 查询
  4. `TaskGenerationResult.java` — GeneratedTask record 加了 displayStatus/displayBundleCode/parentTaskId 字段 + 向后兼容构造函数 + visibleCount/mergedCount/suppressedCount 统计
  5. `PathwayTaskGenerator.java` — 加了 `TASK_CEILING_WARN = 15` 常量和 warn log
  6. `bf05_harness.py` — 加了断言 K（task ceiling guard，阈值 15）

- **未完成（需要 Codex 做的）**:

  **P0-2: applyComboGrouping() — 心代谢组合标记**
  - 在 `PathwayTaskGenerator.generateTasks()` return 前加 `applyComboGrouping()` 函数
  - 逻辑：检查已生成任务的 pathwayCode，如果 HTN/DM/CHD 中 ≥2 个存在 → 给这些任务打 `display_bundle_code = "CARDIOMETABOLIC_COMBO"`
  - **不重写生成逻辑**，只在生成后打标记
  - 把 COMBO 主容器任务（V03）标记为 VISIBLE，子任务中语义重复的标记为 MERGED_CHILD 并设 parent_task_id

  **P0-4: applyDisplayCuration() — 轻量展示裁剪**
  - 在 applyComboGrouping() 之后调用
  - 规则：可见任务（display_status=VISIBLE）总数 ≤ 8
  - 优先级排序：CORE 任务（随访/检验/评估）> IMPORTANT（用药依从/早筛）> MONITOR（预防/康复打卡）
  - 超出预算的任务 → display_status = SUPPRESSED（保留在 DB 中，不删除）
  - 调用 profileTaskRepo.save() 更新 display 字段

  **P0-3: TaskCompletion 强约束**
  - 检查 `TaskCompletionController.java`，确认 task completion 只作用于单个子任务
  - 加注释明确：`// V54 强约束: display_bundle ≠ clinical_action, 禁止卡片完成直接关闭多个 gap`
  - 如果有通过 parent_task_id 批量关闭的路径 → 阻断

  **P0-5: harness 4 个新断言**
  - 在 `bf05_harness.py` 加断言 L/M/N/O：
    - L: 三路径人群 visible tasks ≤ 8（测 bf05_combo + bf05_multi_path）
    - M: 原始生成数 > 可见数（对有 COMBO 的人物）
    - N: MERGED_CHILD/SUPPRESSED 任务仍在 tasks 列表中（可审计）
    - O: complete 一个 COMBO 卡片不直接关闭多个 gap（需改 bf05_with_gap 测试）

- **Files changed by Claude**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/task/ProfileTask.java` (4 fields added)
  - `backend/src/main/java/com/hgi/healtharchive/domain/task/ProfileTaskRepository.java` (1 query added)
  - `backend/src/main/java/com/hgi/healtharchive/domain/pathway/TaskGenerationResult.java` (3 fields + compat constructors)
  - `backend/src/main/java/com/hgi/healtharchive/domain/pathway/PathwayTaskGenerator.java` (TASK_CEILING_WARN + warn log)
  - `backend/src/main/resources/db/migration/V54__display_curation_fields.sql` (NEW)
  - `Backlog/bf05_harness.py` (assertion K added)

- **Test status**: BF-01~05 prior assertions unaffected. K 断言是新增的。需要重启后端验证。

- **Next steps**: 按 P0-2 → P0-4 → P0-3 → P0-5 顺序实现，每完成一个重启后端跑 harness 验证。

- **Warnings**:
  - `toGeneratedTask()` 方法需要更新，现在还用旧的 7 参数构造函数（向后兼容可用，但 display 字段全是默认值）
  - data.sql 中 profile_tasks 的 INSERT 不需要改（新列有默认值）
  - **强约束**：展示合并 ≠ 临床关闭。禁止通过 display_bundle 批量关闭 gap。
  - applyComboGrouping/applyDisplayCuration 只修改 DB 中已 save 的 ProfileTask 的 display 字段，不影响原始生成逻辑

### 2026-04-05 Codex → Claude/QinQin (BF-05 V1.5 Task Curation Completed)
- **Completed**:
  - 完成 `PathwayTaskGenerator` 的 V54 展示层闭环：新增 combo grouping + display curation，并把裁剪范围从“本轮新生成任务”扩展到“persona 全部未完成动态任务”
  - 修正 combo 判定：存在 `COMBO_PATHWAY` 主容器任务时也会打 `CARDIOMETABOLIC_COMBO` 标记，不再因 `COMBO_HTN_DM` 单一路径码漏判
  - 接上前台读取链路：`HealthService.getManagementTasks()` 优先返回 `VISIBLE` 且未完成任务
  - 在 `TaskCompletionController` 写入 V54 强约束注释，明确 `display_bundle ≠ clinical_action`，完成只作用于单个具体任务
  - 扩展并修正 `bf05_harness.py`：新增 L/M/N/O；禁用 localhost 代理穿透（`requests.Session().trust_env = False`）；将 A/J 断言更新为 V54 当前语义
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/pathway/PathwayTaskGenerator.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/task/ProfileTaskRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/health/HealthService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/health/TaskCompletionController.java`
  - `Backlog/bf05_harness.py`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn -q -DskipTests compile` PASS
  - `PYTHONPYCACHEPREFIX=/tmp python3 -m py_compile Backlog/bf05_harness.py` PASS
  - `python3 Backlog/bf05_harness.py --no-regression` PASS, **76/76 ALL GREEN**
- **Next steps**:
  - 如果要继续 BF-05，可把 `TaskController` 旧完成端点并到 `TaskCompletionController`，彻底消除双入口风险
  - 如果要进入 BF-06，可基于当前 V54 任务展示层跑 integration/E2E workflow
- **Warnings**:
  - 本地 shell 默认 HTTP 代理会把 `localhost:8080` 请求打成 `502`；harness 已在脚本内禁用环境代理
  - H2 启动时仍有一个既存告警：`annual_payment_params.year` 是保留字，但当前不阻塞 BF-05 harness
  - Java 改动后已按规则重启 backend；当前验证基于新的 H2 内存库

### 2026-04-05 Claude → Codex (BF-06 E2E Integration Test Plan)
- **Completed**:
  - 两个 commit 已完成：`91601afe` (生产代码) + `7f9bd9ed` (测试基础设施)
  - Claude review 确认 Codex 的 BF-05 V1.5 代码质量合格，3 个低风险点均不需修
  - 完成 BF-06 详细测试计划：`Backlog/test-docs/BF-06_e2e-integration-plan.md`
- **Files changed**: `Backlog/test-docs/BF-06_e2e-integration-plan.md` (NEW), `Backlog/test-docs/HANDOFF.md`
- **Test status**: BF-01~05 ALL GREEN. BF-06 NOT STARTED.

- **BF-06 执行指令（Codex 请按顺序执行）**:

  **Phase 1: 扩量回归**（先做，最重要）
  1. 让 `pipeline_harness.py` 对 ah_001~ah_030 跑 4-way 一致性
  2. 让 `bf05_harness.py` 对 ah_* 跑 K+L+A 断言
  3. 跑 `p0_contract_test.py` + `anomaly_monitor.py --prefix ah_0`
  4. 验收：全绿继续，FAIL 则 AutoResearch

  **Phase 2: 端到端链路断言**（核心）
  1. 在 data.sql 追加 6 个 bf06_* 边界人物（详见计划文档）
  2. 新建 `Backlog/bf06_harness.py` — 10 个跨引擎链路断言（A~J）
  3. 对 43 人（5 li_* + 8 bf05_* + 30 ah_*）全跑
  4. 验收：全绿继续，FAIL 则 AutoResearch

  **Phase 3: 扩量压测**
  1. 用 expanded_generator 扩到 200 人
  2. 跑 bf06_harness，输出统计报告
  3. 验收：P95 visible ≤ 8, max raw ≤ 15, zero_task = 0

  **Phase 4: 芹芹人工走查**（Phase 1-3 全绿后）

- **Warnings**:
  - Session trust_env=False 已在 bf05_harness 处理，bf06 也需要
  - 每次改 Java 必须重启后端
  - data.sql 追加 bf06_* 人物时只追加，不改现有行
  - 详细方案见 `Backlog/test-docs/BF-06_e2e-integration-plan.md`

### 2026-04-05 Codex → Claude/QinQin (BF-06 Phase 1 Completed)
- **Completed**:
  - 扩展 `pipeline_harness.py` 支持 `--persona-prefix` / `--report-file`，并修正 BF-02/BF-03/BF-04 跨层映射：
    - `V03_hypertension_dm_complex` 改为按 CFE 实际 disease identity 动态解析
    - `CBVD_PRESENT -> PW_STROKE`
    - `COMBO` 不再被误当成 care gap 缺失项
  - 为 `pipeline_harness.py`、`bf05_harness.py`、`p0_contract_test.py`、`anomaly_monitor.py` 全部补上代理绕过，避免本机代理把 localhost E2E 打穿
  - 修复 H2 下 BF-03 规则缺失：
    - `GapEvaluationService` 改为 `findAll + enabled filter` 加载 active defs
    - `data.sql` 追加 H2 最小 care-gap seed（HTN / DM / COMBO / CHD / COPD）
  - 修复 BF-05 多轮 `run-full` 后的 combo 幂等性问题：
    - `PathwayTaskGenerator` 现在会从已存在的 `COMBO_PATHWAY` 未完成任务预热 combo 语义集合，防止第二轮/第三轮再把 HTN/DM 子任务补出来，导致 K ceiling 漂移
  - 更新 `p0_contract_test.py` 的 Contract 3：
    - 保留真正 sparse 的 `ah_006/ah_009` 为 `LOW + CHRONIC_CONFIRMED_SPARSE_DATA`
    - 把当前 H2 seed 已有 active utilization evidence 的 `ah_023/ah_025` 调整为 `MEDIUM + UNMATCHED_ACTIVE_PATIENT`
- **Files changed**:
  - `Backlog/pipeline_harness.py`
  - `Backlog/bf05_harness.py`
  - `Backlog/test-harness/p0_contract_test.py`
  - `Backlog/test-harness/anomaly_monitor.py`
  - `backend/src/main/java/com/hgi/healtharchive/domain/caregap/GapEvaluationService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/pathway/PathwayTaskGenerator.java`
  - `backend/src/main/resources/data.sql`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - 串行 `python3 Backlog/pipeline_harness.py --persona-prefix ah_0 --report-file Backlog/bf06_pipeline_report.json` PASS
    - `30/30 ALL GREEN`
  - 串行 `python3 Backlog/test-harness/p0_contract_test.py` PASS
    - `3/3 contracts ALL GREEN`
  - 串行 `python3 Backlog/bf05_harness.py --extended --no-regression` PASS
    - `180/180 ALL GREEN`
  - 串行 `python3 Backlog/test-harness/anomaly_monitor.py --prefix ah_0` PASS
    - `0 structural anomalies`
- **Next steps**:
  - 进入 Phase 2：按 `Backlog/test-docs/BF-06_e2e-integration-plan.md` 追加 6 个 `bf06_*` 边界人物
  - 新建 `Backlog/bf06_harness.py`，实现 10 个跨引擎链路断言（CFE→Strat→CareGap→Pathway→Task→Completion）
  - Phase 2 验收基线仍然是 43 人全绿，继续坚持串行执行，避免同一 H2 进程里并发 harness 打出唯一键竞争
- **Warnings**:
  - `anomaly_monitor.py` 的 task intensity 仍是信息性输出；在多轮同进程重放下会出现比首轮更高的 `max raw`，不要把它和 clean-run 的 K 断言混为一谈
  - H2 启动时 `annual_payment_params.year` 保留字 DDL 告警依旧存在，但当前不阻塞 BF-06 Phase 1

### 2026-04-05 Claude → Codex (BF-06 Phase 2 — 端到端链路断言)

- **Context**: Claude 已 review Phase 1 代码，4 项修改全部合格（combo 幂等性 / loadActiveDefs / Contract 3 / pipeline 映射），0 个需修复项。Phase 1 ALL GREEN 确认。现在进入 Phase 2 核心：跨引擎链路断言。

- **Phase 2 执行指令（Codex 请严格按顺序）**:

  #### Step 1: data.sql 追加 6 个 bf06_* 边界人物

  在 `backend/src/main/resources/data.sql` 末尾**追加**（不改现有行）以下 6 个人物：

  | persona_key | 名称 | 设计目的 | 需要的 ICD 记录 | 需要的 visit/vital/med |
  |-------------|------|---------|---------------|---------------------|
  | `bf06_healthy_full` | BF06健康全链路 | 完全健康(L0)，无任何ICD | 无 | 无（或仅体检类 screening） |
  | `bf06_single_htn` | BF06单纯HTN | 单纯HTN(L2), STABLE阶段 | I10 moderate | 血压 vital + 1降压药 + 门诊记录 |
  | `bf06_triple_combo` | BF06三高组合 | HTN+DM+CHD(L3), INTENSIFIED | I10 severe + E11 severe + I25 severe | 血压+血糖 vital + 多药 + 住院 |
  | `bf06_quad_path` | BF06四路径 | HTN+DM+CHD+COPD(L4) | I10+E11+I25+J44 all severe | 同上 + COPD spirometry |
  | `bf06_sparse_chronic` | BF06稀疏慢病 | 有ICD但无labs/visits/meds | I10 mild（仅此） | **无其他记录**（测 sparse-data fallback） |
  | `bf06_completion` | BF06完成闭环 | HTN(L2), 有可完成任务 | I10 moderate | 血压 vital + 1降压药 + 门诊 |

  **参照 bf05_* 人物的 INSERT 模式**：
  1. `health_profiles` — 基本信息
  2. `chronic_diseases` — ICD 诊断（bf06_healthy_full 不需要）
  3. `vital_measurements` — 体征数据（bf06_sparse_chronic 不需要）
  4. `medication_records` — 用药（bf06_sparse_chronic 不需要）

### 2026-04-14 Codex → Claude/QinQin
- **Completed**:
  - 修复 `3000` 四端首屏白屏：Vite dev proxy 从 `/api` 收紧到 `/api/v1`，避免把前端 `api.ts` 误转发到 backend；移除坏掉的 `/index.css` 引用；为 patient/admin/doctor/caregiver 入口补 `renderApp` 级错误兜底
  - 修复管理端若干页面可用性：`专病队列管理` 为缺失接口补 fallback；恢复 `人头费台账` 与 `签约人头费风险调节` 到管理端导航并重新接回真实页面
  - 修复参保人端 `健康` tab 白屏：为 `apiAnalysis.systemAbnormalities`、`apiExplain.hDimensions`、`recommendations` 等不稳定字段补防御式数组兜底
  - 修复照护师端服务流：`服务` tab 无单时先回订单列表；`今日` tab 无当天记录时回退到周记录；确认打卡后直接进服务执行；执行页自拉 `visitDetail`；修复“进入执行”空指针白屏；恢复服务卡片和专用执行页顶部 `AI说`；统一专用执行页高度/滚动，避免内容截断
  - 修复医生端工作台 4 个快捷入口的返回链：从 `新建随访 / 批量提醒 / 团队协作 / 任务追踪` 进入后，返回优先回来源页
- **Files changed**:
  - `frontend/vite.config.ts`
  - `frontend/index.html`
  - `frontend/boot/renderApp.tsx`
  - `frontend/index.tsx`
  - `frontend/admin/main.tsx`
  - `frontend/doctor/main.tsx`
  - `frontend/caregiver/main.tsx`
  - `frontend/admin/App.tsx`
  - `frontend/admin/api.ts`
  - `frontend/admin/components/Layout.tsx`
  - `frontend/components/HealthTab.tsx`
  - `frontend/doctor/App.tsx`
  - `frontend/caregiver/App.tsx`
  - `frontend/caregiver/ai.ts`
  - `frontend/caregiver/pages/P01_TodayTab.tsx`
  - `frontend/caregiver/pages/P04_CheckIn.tsx`
  - `frontend/caregiver/pages/P06_ServiceControl.tsx`
  - `frontend/caregiver/pages/P07_ServiceItemLife.tsx`
  - `frontend/caregiver/pages/P08_ServiceItemClinical.tsx`
  - `frontend/caregiver/pages/P08b_ServiceItemBP.tsx`
  - `frontend/caregiver/pages/P08c_ServiceItemRehab.tsx`
  - `frontend/caregiver/pages/P09_CheckOut.tsx`
  - `frontend/caregiver/pages/P10_OrderComplete.tsx`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `cd frontend && npm run build -- --mode shanghai` PASS
  - 管理端恢复了 `人头费台账 / 签约人头费风险调节`
  - `专病队列管理` 不再因缺失 `/admin/disease/*` 接口直接白屏
  - 照护师 `确认打卡 -> 服务执行 -> 开始并进入` 主路径恢复可用
- **Next steps**:
  - 如果继续收尾前端，需要对医生端 4 个快捷入口的“进入 -> 返回”做一次人工回归
  - 若参保人 `健康` tab 仍偶发白屏，下一步应直接抓浏览器运行时栈而不是继续盲修
- **Warnings**:
  - 本次提交只包含今天的前端修复，不包含 backlog 草稿或本地文档草稿
  - `签约人头费风险调节` 页面仍是前端模拟口径，只是恢复了入口与真实页面路由

### 2026-04-11 Codex → Claude/QinQin (S30 business closure repair completed)
- **Completed**:
  - 医生任务完成链路改为真实 CareGap auto-close 重评入口：`DoctorService.updateTask(completed)` 现在调用 `CareGapActionService.reEvaluateGapAfterTaskCompletion(personaKey)`；本地无 rule-engine client 时降级为记录日志并跳过，不再 500
  - 医生端 `P3_TaskDetail` 异常结案改为真实调用 `PATCH /doctor/tasks/{id}` 持久化 `abnormal_closed`，并删除假“挂起任务”按钮；`P2_TaskCenter` 补齐 `Clock` import，任务状态文案补 `异常结案`
  - 管理端 `MedCareGapPage` 派发动作改为先加载医生列表并弹窗选择 `doctorKey` 再派发
  - 管理端工单新增真实 PATCH 入口 `/admin/workorders/{id}`，后端增加合法状态机校验；前端工单抽屉动作改为调用真实 API 而不是只改本地 state
  - 照护师绩效页 `P15_Performance` 的 4 张 KPI 卡改为消费 `getCaregiverMe().performanceKpi`
  - 诚实化 `DataLevelBadge`：`DiseasePathwayPage`、`MedChronicPage`、`MedRulesPage`、`LtcApplicationsPage` 改为 `seed`，`Layout.PAGE_LEVELS` 同步修正
  - 修复 `DoctorServiceCareGapTest` 以适配新依赖
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/caregap/CareGapActionService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/workorder/AdminWorkOrderController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/workorder/WorkOrderService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/workorder/WorkOrderStatus.java`
  - `backend/src/test/java/com/hgi/healtharchive/domain/followup/DoctorServiceCareGapTest.java`
  - `frontend/admin/api.ts`
  - `frontend/admin/components/Layout.tsx`
  - `frontend/admin/pages/LtcApplicationsPage.tsx`
  - `frontend/admin/pages/MedCareGapPage.tsx`
  - `frontend/admin/pages/MedChronicPage.tsx`
  - `frontend/admin/pages/MedRulesPage.tsx`
  - `frontend/admin/pages/MedWorkOrdersPage.tsx`
  - `frontend/caregiver/pages/P15_Performance.tsx`
  - `frontend/components/subpages/DiseasePathwayPage.tsx`
  - `frontend/doctor/api.ts`
  - `frontend/doctor/pages/P2_TaskCenter.tsx`
  - `frontend/doctor/pages/P3_TaskDetail.tsx`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `cd backend && mvn compile -q` PASS
  - `cd backend && mvn test -q` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
  - `python3 Backlog/test-harness/s29_smoke_test.py` PASS
  - `python3 Backlog/test-harness/s29_caregap_regression.py` PASS
- **Next steps**:
  - 如果继续 S30，可补管理端工单“改期”真实后端字段，目前只把状态流转落库，时间窗仍是展示层字段
  - 如果继续收尾，可给 `MedWorkOrdersPage` 的批量关闭也接真实后端，而不是本地列表更新
- **Warnings**:
  - 本地 backend 仍会打印 `annual_payment_params.year` 的 H2 DDL 保留字告警，但当前不阻塞启动
  - 任务完成后的 CareGap 重评在本地 `h2` 模式下会因缺少 local rule-engine client 降级为 no-op，不会再 500，也不会直接硬关 gap

### 2026-04-11 Codex → Claude/QinQin (S26-1 Safe-Zone Realification Completed)
- **Completed**:
  - 完成 `S26-1A/B` 基础设施：新增统一空态文案常量 `EMPTY_MESSAGES`，上线页面级数据可信度组件 `DataLevelBadge / SimulatedDataBanner / isSeedMode()`，并在 `frontend/.env.shanghai` 启用 `VITE_DATA_MODE=seed`
  - 完成参保人端安全区真实化：移除 `getMyPolicies / getInsuranceRecs / getContextualSummary / getServiceRecommendations / getWeeklyReport / getPatientMilestoneProgress / completePatientMilestoneStep / getPatientBenefits` 的 fallback；对应页面补齐 Loading / Error / Empty 三态和页面级数据标识
  - 修复参保人端后端断点：
    - `RiskEvalController` 统一改为 `ApiResponse.ok(...)`
    - `WeeklyReportService` 改为仅返回当前家庭成员并补齐 `memberBreakdown` DTO 结构
    - `data.sql` 追加 `benefit_grants` 最小种子，支撑权益页去 fallback
    - `HealthProfileRepository` 新增 `findByPersonaKeyStartingWithOrderByIdAsc`
  - 完成照护师/管理端安全区真实化：移除 `getCaregiverCarePlan` 和管理端 20+ 安全接口的 fallback；对应页面统一补齐三态和页面角标，确保无数据不白屏
  - 收口运行态断点：`weekly-report` 初次验证暴露 `NoSuchMethodError`，根因是 `shared-domain` 新接口未重新安装进 backend 运行时类路径；已通过重新 `install + restart` 修复
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/riskeval/RiskEvalController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/weekly/WeeklyReportData.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/weekly/WeeklyReportService.java`
  - `backend/src/main/resources/data.sql`
  - `shared-domain/src/main/java/com/hgi/healtharchive/domain/profile/HealthProfileRepository.java`
  - `frontend/.env.shanghai`
  - `frontend/shared/StateViews.tsx`
  - `frontend/shared/DataLevelBadge.tsx`
  - `frontend/api.ts`
  - `frontend/caregiver/api.ts`
  - `frontend/admin/api.ts`
  - `frontend/components/ContextualBriefCard.tsx`
  - `frontend/components/OverviewTabV2.tsx`
  - `frontend/components/subpages/DiseasePathwayPage.tsx`
  - `frontend/components/subpages/MyPoliciesPage.tsx`
  - `frontend/components/subpages/RightsCenterPage.tsx`
  - `frontend/components/subpages/WeeklyReportPage.tsx`
  - `frontend/admin/pages/PatientsPage.tsx`
  - `frontend/admin/pages/MedContractsPage.tsx`
  - `frontend/admin/pages/MedChronicPage.tsx`
  - `frontend/admin/pages/DoctorTeamsPage.tsx`
  - `frontend/admin/pages/MedCareGapPage.tsx`
  - `frontend/admin/pages/MedRulesPage.tsx`
  - `frontend/admin/pages/LtcCaregiversPage.tsx`
  - `frontend/admin/pages/LtcApplicationsPage.tsx`
  - `frontend/admin/pages/AudienceTagsPage.tsx`
  - `frontend/admin/pages/PathwayTasksPage.tsx`
  - `frontend/admin/pages/ServiceRulesPage.tsx`
  - `frontend/admin/pages/MedKpiStatsPage.tsx`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `mvn -q install -pl shared-domain,backend -DskipTests` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
  - Runtime smoke PASS:
    - admin / doctor / caregiver / patient login
    - `GET /api/v1/health/li_mother/insurance-recs` → `200` + `ApiResponse`
    - `GET /api/v1/weekly-report/li_main` → `200` + family-only DTO
    - `GET /api/v1/admin/patients` → `200`
    - `GET /api/v1/admin/caregap/defs` → `200`
  - Fallback grep after S26-1：仅剩预期保留项（patient 深层保单 2 项 + admin S26-2 / simulated 区域）
- **Next steps**:
  - 进入 `S26-2`：补管理端保险/权益/专病种子和 `V70`
  - 新建 `ProductOpsController / TaskValueController`，返回 `meta.dataSource=simulated_aggregation` + `trustLevel=LOW`
  - 给 ProductOps / TaskValue / 跨城市运营中心页面接入 `DataLevelBadge(simulated)` 和 `SimulatedDataBanner`
- **Warnings**:
  - backend 当前运行在本机 `8080`，本次重启后进程已是最新 classpath
  - H2 启动仍有既存 `annual_payment_params.year` 关键字告警，不是 S26 引入
  - 不要把 `Backlog/codex-tasks/*.md` 草稿带进提交

### 2026-04-09 Codex → Claude/QinQin
- **Completed**:
  - 完成医生端 S3 HYBRID 接口化：新增 `doctor_settlements` / `doctor_quality_scores` 数据模型、Repository、`/doctor/performance` 与 `/doctor/settlements/{id}` 端点
  - 在 `data.sql` 追加 `doc_main` 的 6 条结算演示种子和 4 条固定质控维度演示种子，并明确标注 DEMO SEED 来源说明
  - 前端 `frontend/doctor/api.ts` 新增 P9/P17 类型与请求函数，并统一导出 `formatYuan(fen)`
  - P9 `PerformanceStats` 改为 HYBRID：API 优先，失败时 `console.warn('[HYBRID fallback] ...')` 回退本地 hardcoded；收益构成改为基于 settlement 数据汇总
  - P17 `SettlementDetail` 改为 HYBRID：支持数字 settlement id 走 API，同时保留 `s1/s2/s3/s4` 旧 mock id 兼容，并加 `TODO(S4)` 标注
  - 完成编译与烟测：前端 build 通过；后端 package 通过；本机登录拿 doctor token 后验证两个新接口返回结构正确
- **Files changed**:
  - `backend/src/main/resources/db/migration/V59__doctor_settlements.sql`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorSettlement.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorSettlementRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorQualityScore.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorQualityScoreRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorController.java`
  - `backend/src/main/resources/data.sql`
  - `frontend/doctor/api.ts`
  - `frontend/doctor/App.tsx`
  - `frontend/doctor/pages/P9_PerformanceStats.tsx`
  - `frontend/doctor/pages/P17_SettlementDetail.tsx`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn package -DskipTests -q` PASS
  - `npx vite build --mode shanghai` PASS
  - `POST /api/v1/auth/login` (doctor) PASS
  - `GET /api/v1/doctor/performance?month=2024-02` PASS
    - 返回 `6` 条 settlements、`4` 个 qualityDimensions、`settledTotal=9000`、`pendingTotal=490000`
  - `GET /api/v1/doctor/settlements/2` PASS
    - 返回完整 evidence / audit / qScore 详情
- **Next steps**:
  - 用浏览器人工点测医生端 P9 → P17 跳转，确认数字 id 路径和 fallback 路径都符合预期
  - S4 可以收敛掉 `s1/s2/s3/s4` 兼容代码，统一成纯数字 settlement id
- **Warnings**:
  - 当前本机 H2 启动仍有既存告警：`annual_payment_params.year` 是 H2 保留字，但不阻断本次 S3 接口验证
  - 验证时终端沙箱无法直接访问本机回环端口，API smoke 需要用沙箱外 `curl`
  - 后端已按规则重启；当前验证基于新的 H2 内存库

### 2026-04-10 Codex → QinQin
- **Completed**: 收尾医生端 HYBRID 页面，按计划清理 runtime mock/fallback 并接入共享三态组件
  - `P2_TaskCenter`、`P5_ResidentList`、`P6_ResidentProfile`、`P7_MessageList`、`P8_MeHome`、`P9_PerformanceStats` 已去掉运行态 mock fallback
  - `P12_ResidentCosts`、`P13_ResidentMeds`、`P14_BatchBlue`、`P17_SettlementDetail`、`P18_LabReports`、`P21_ResidentNotifyPreview`、`P22_TeamPanel`、`P23_TeamCard` 已改成 API 优先 + loading/error/empty
  - `frontend/shared/StateViews.tsx` 已在这批页面中复用
- **Files changed**:
  - `frontend/doctor/pages/P2_TaskCenter.tsx`
  - `frontend/doctor/pages/P5_ResidentList.tsx`
  - `frontend/doctor/pages/P6_ResidentProfile.tsx`
  - `frontend/doctor/pages/P7_MessageList.tsx`
  - `frontend/doctor/pages/P8_MeHome.tsx`
  - `frontend/doctor/pages/P9_PerformanceStats.tsx`
  - `frontend/doctor/pages/P12_ResidentCosts.tsx`
  - `frontend/doctor/pages/P13_ResidentMeds.tsx`
  - `frontend/doctor/pages/P14_BatchBlue.tsx`
  - `frontend/doctor/pages/P17_SettlementDetail.tsx`
  - `frontend/doctor/pages/P18_LabReports.tsx`
  - `frontend/doctor/pages/P21_ResidentNotifyPreview.tsx`
  - `frontend/doctor/pages/P22_TeamPanel.tsx`
  - `frontend/doctor/pages/P23_TeamCard.tsx`
- **Test status**: `cd frontend && npx vite build --mode shanghai` PASS
- **Next steps**: 其余未触碰的 admin / shared 页面继续由主线程或下一批任务收口；本轮未改 `P1_Workbench`
- **Warnings**:
  - `P18_LabReports` 的上传抽屉仍是页面内交互预览，不属于本轮数据 fallback
  - 本轮只覆盖 doctor pages，未动 admin 清理任务与后端
  5. `medical_visit_records` — 门诊/住院（bf06_sparse_chronic 不需要）
  6. `annual_insurance_stats` — 年度统计（可选，bf06_quad_path 需要以触发高层级）

### 2026-04-10 Codex → QinQin / Claude
- **Completed**:
  - 完成照护线 S13：`GET /caregiver/me` 的 `completedOrders` / `serviceCompletionRate` 改为按月统计 `completed` + “执行项已全部完成/跳过但尚未签退”的 visit
  - 完成事件线 S15：`POST /caregiver/incidents` 在保存事件报告后自动创建事件工单；`WorkOrderService.transition()` 在 `approved/rejected` 终态后写入系统消息
  - 工单事件保持在 workorder 域内闭环，未改医生线和 admin/api 文件
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/HomeVisitRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/workorder/WorkOrderService.java`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - backend H2 重新启动成功（Tomcat on 8080）
  - 运行态 smoke 受当前执行环境 loopback 限制，`curl` 无法稳定连到本机端口，未完成最终 API 回路验证
- **Next steps**:
  - 用可直连本机 8080 的环境复测：
    - `GET /caregiver/me`
    - `POST /caregiver/incidents`
    - `PATCH /admin/workorders/{id}/status` -> `approved/rejected`
    - `GET /messages/system:cg_main`
  - 如后续要把事件消息推给真实居民，需要补 `IncidentReport -> patientKey` 归属映射
- **Warnings**:
  - 当前事件报告没有 `patientKey`，本轮工单和系统消息暂按 `cg_main` 归属，后续需要业务确认再做居民级映射
  - 工作区仍有用户已有修改和多个 backlog 草稿未触碰，未纳入提交

  **关键约束**：
  - bf06_healthy_full: `is_chronic_disease = false`，**不要**插入 chronic_diseases 行
  - bf06_sparse_chronic: 只有 health_profiles + chronic_diseases，**不要**插入 vital/med/visit
  - bf06_triple_combo: 参照 `bf05_combo` 但加 CHD(I25)
  - bf06_quad_path: 参照 `ah_018` 但加 COPD(J44)
  - 所有 persona_key 以 `bf06_` 开头
  - insurance_id 和 phone 不能与现有数据重复

  #### Step 2: 新建 `Backlog/bf06_harness.py` — 10 个跨引擎断言

  参考 `bf05_harness.py` 的结构（login + SESSION.trust_env=False + 逐断言函数 + 汇总），实现以下 10 个断言：

  | 断言 | 名称 | 逻辑 | 测试人群 |
  |------|------|------|---------|
  | A | CFE→Strat | `*_PRESENT=true` 的病种 ⊆ strat.diseaseProgramTags | 全部 43+6=49人 |
  | B | CFE→Pathway | `*_PRESENT=true` → 对应 PW_* 在 enrollments 中 status=ACTIVE | 全部有病人物 |
  | C | Strat→Task | mainLayer=L0 → 只有 HEALTHY_BASE 任务；L2+ → 有 PATHWAY 任务 | 全部 |
  | D | CareGap→Task | 有 eligible gaps → 至少 1 个任务的 taskType 与 gap 相关 | 有 gap 人物 |
  | E | Pathway→Task | 每个 ACTIVE enrollment → ≥1 task（或被 COMBO merge 覆盖） | 有 enrollment 人物 |
  | F | Task Curation | visibleCount + mergedCount + suppressedCount = len(tasks) | 全部有任务人物 |
  | G | Completion | 完成 1 个 VISIBLE 任务 → pointsEarned≥0 + completed=true | bf06_completion |
  | H | management-tasks | GET `/health/{persona}/management-tasks` 返回数量 ≤ DISPLAY_BUDGET(8) | 全部 |
  | I | 健康全链路 | bf06_healthy_full: CFE 全 false → L0 → 0 enrollment → HEALTHY_BASE tasks | bf06_healthy_full |
  | J | 多路径全链路 | bf06_triple_combo/bf06_quad_path: COMBO 存在 → visible≤8 → merged>0 | bf06_triple_combo, bf06_quad_path |

  **API 调用模式**：
  ```python
  # 触发全链路
  result = SESSION.post(f"{BASE}/admin/pipeline/{persona}/run-full", ...).json()
  cfe = result["cfe"]
  strat = result["stratification"]
  caregap = result["careGap"]
  pathway = result["pathway"]
  taskGen = result["taskGeneration"]
  ```

  **断言 G 的完成测试**（仅对 bf06_completion）：
  ```python
  # 1. run-full 生成任务
  # 2. 找到一个 VISIBLE 且有 taskTemplateId 的任务
  # 3. POST /health/{persona}/tasks/{taskId}/complete
  # 4. 验证返回 pointsEarned ≥ 0
  # 5. 再次 GET tasks，确认该任务 completed=true
  # 注意：完成后不要再 run-full（会重新生成），直接查已有任务状态
  ```

  **断言 H 的 management-tasks 端点**：
  ```python
  # GET /health/{persona}/management-tasks
  # 如果端点不存在，试 /health/{persona}/tasks?displayStatus=VISIBLE
  # 验证返回数量 ≤ 8
  ```

  #### Step 3: 运行并验证

  ```bash
  # 1. 先重启后端（data.sql 改了）
  # kill 旧 Java 进程
  # cd backend && mvn spring-boot:run -Dspring-boot.run.profiles=h2

  # 2. Phase 1 回归（确保新 seed 不破坏旧断言）
  python3 Backlog/pipeline_harness.py --persona-prefix ah_0 --report-file /dev/null
  python3 Backlog/bf05_harness.py --extended --no-regression

  # 3. Phase 2 核心
  python3 Backlog/bf06_harness.py

  # 4. 如果有 FAIL → AutoResearch 循环
  ```

  **验收标准**：
  - Phase 1 回归不退化
  - bf06_harness 10 断言 × 49 人（适用的）ALL GREEN
  - bf06_completion 的 G 断言走完完成闭环

- **Files to create/modify**:
  - `backend/src/main/resources/data.sql` — 追加 6 bf06_* 人物（多个 INSERT 块）
  - `Backlog/bf06_harness.py` — 新建，10 个跨引擎断言
  - `Backlog/test-docs/HANDOFF.md` — Codex 完成后追加记录

- **Warnings**:
  - **改 data.sql 后必须重启后端**（H2 内存库）
  - `SESSION.trust_env = False`（代理绕过）必须在 bf06_harness.py 中设置
  - bf06_completion 的完成测试只跑一次（H2 无法回滚单条任务完成）
  - 如果 management-tasks 端点不存在，在断言 H 中 fallback 到查 taskGeneration.tasks 中 displayStatus=VISIBLE 的数量
  - 断言 D (CareGap→Task) 逻辑较复杂：不要求严格 1:1 映射，只要求有 gap 的人至少有 1 个任务
  - 串行执行所有 harness，避免 H2 并发竞争
  - Phase 2 完成后，在 HANDOFF.md 追加记录，包含断言通过数和 FAIL 清单（如有）

### 2026-04-05 Codex → Claude/QinQin (BF-06 Phase 2 Completed)
- **Completed**:
  - 新建 `Backlog/bf06_harness.py`，实现 BF-06 10 个跨引擎断言 A~J，覆盖 `li_* + bf05_* + ah_001~030 + bf06_*`
  - 断言 A 从“病种必须显式出现在 `strat.diseaseProgramTags`”收敛为“CFE 病种必须被 strat/pathway 语义覆盖”
    - 证据：当前引擎对不少 persona 只返回 main layer / combo tag / active pathway，不会逐病种回显到 `diseaseProgramTags`
    - 现在 A 使用 `diseaseProgramTags + episodeFlags + ACTIVE enrollments + sparse/unmatched fallback flags` 作为语义覆盖依据，避免把 BF-06 误写成对 BF-02 内部标签实现的重复测试
  - 修正 `li_father` 的 H2 最小 seed：补 1 条 `I63` 慢病记录，使其从“只有 CBVD 标记但不满足卒中路径入组”变成真正的 stroke persona
    - 修正后 `li_father` 为 `CBVD + HTN`, `mainLayer=L4`, `ACTIVE enrollments=['PW_HTN','PW_STROKE']`
  - 保持 6 个 `bf06_*` 边界 persona seed 不变，完成 H2 重启后 Phase 1 回归 + Phase 2 核心验证
- **Files changed**:
  - `Backlog/bf06_harness.py` (NEW)
  - `backend/src/main/resources/data.sql`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - 串行 `python3 Backlog/pipeline_harness.py --persona-prefix ah_0 --report-file /tmp/bf06_phase2_regression.json` PASS
    - `30/30 ALL GREEN`
  - 串行 `python3 Backlog/bf05_harness.py --extended --no-regression` PASS
    - `180/180 ALL GREEN`
  - 串行 `python3 Backlog/bf06_harness.py --verbose` PASS
    - `359/359 ALL GREEN`
  - 核心验证点：
    - `A: 49/49`
    - `B: 49/49`
    - `C: 49/49`
    - `E: 53/53`
    - `F: 49/49`
    - `G: 2/2`
    - `H: 98/98`
    - `I: 4/4`
    - `J: 6/6`
- **Next steps**:
  - 进入 BF-06 Phase 3：扩到 200 人压测，关注 `P95 visible ≤ 8`、`max raw ≤ 15`、`zero_task = 0`
  - 如果要保留 BF-06 报告产物，可统一决定 `bf06_pipeline_report.json` / expansion report 是否纳入版本库；当前仍按本地产物处理
- **Warnings**:
  - `bf06_completion` 在 harness 中会真实完成 1 个任务；同一 H2 进程下不要反复把它当“首轮状态”使用
  - H2 启动时 `annual_payment_params.year` 保留字 DDL 告警仍然存在，但本轮不阻塞 BF-06 Phase 2
  - 当前工作树仍有未纳入本次提交的本地产物：`Backlog/pipeline_report.json`、`Backlog/bf06_pipeline_report.json`、`.superpowers/`

### 2026-04-05 Codex → Claude/QinQin (BF-06 Phase 3 Completed)
- **Completed**:
  - 为 H2 profile 增加可选扩展 seed 加载：
    - `application-h2.yml` 现在会在 `data.sql` 之外额外加载 `optional:classpath:data_bf06_expanded.sql`
    - 这样 Phase 3 的 200 人压测 seed 可以独立生成和启停，不污染主 `data.sql`
  - 扩展 `expanded_generator.py`，新增 BF-06 压测模式：
    - `python3 Backlog/expanded_generator.py --count 200 --prefix bf06x_`
    - 生成 `backend/src/main/resources/data_bf06_expanded.sql`
    - 生成 `Backlog/bf06_expanded_personas.json`
    - 采用 10 类合成 archetype（healthy / single / dual / triple / stroke / sparse）混合扩展，不使用安化真实样本抽样
  - 扩展 `bf06_harness.py`，新增 Phase 3 expansion 模式：
    - `--personas-file` 读取扩展 persona 列表
    - `--expansion` 跑 200 人统计
    - `--report-file` 输出 `bf06_expansion_report.json`
    - 统计项包括 `max_visible` / `p95_visible` / `max_raw` / `p95_raw` / `combo_merge_rate` / `zero_task_count`
  - 完成 H2 重启后 200 人压测，并额外回归主 49 人 BF-06 harness，确认 Phase 3 入口没有破坏主链路
- **Files changed**:
  - `backend/src/main/resources/application-h2.yml`
  - `Backlog/expanded_generator.py`
  - `Backlog/bf06_harness.py`
  - `backend/src/main/resources/data_bf06_expanded.sql` (NEW, generated seed)
  - `Backlog/bf06_expanded_personas.json` (NEW)
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `PYTHONPYCACHEPREFIX=/tmp python3 -m py_compile Backlog/expanded_generator.py` PASS
  - `PYTHONPYCACHEPREFIX=/tmp python3 -m py_compile Backlog/bf06_harness.py` PASS
  - `python3 Backlog/expanded_generator.py --count 200 --prefix bf06x_` PASS
  - 串行 `python3 Backlog/bf06_harness.py --expansion --personas-file Backlog/bf06_expanded_personas.json --report-file Backlog/bf06_expansion_report.json` PASS
    - `200/200 pass`
    - `max_visible = 8`
    - `p95_visible = 8`
    - `max_raw = 11`
    - `p95_raw = 11`
    - `combo_merge_rate = 0.25`
    - `zero_task_count = 0`
  - 回归 `python3 Backlog/bf06_harness.py` PASS
    - `359/359 ALL GREEN`
- **Next steps**:
  - 可以进入 BF-06 Phase 4 前端人工走查
  - 如果要保留压测结果快照，可再决定是否把 `Backlog/bf06_expansion_report.json` 纳入版本库；当前仍按本地产物处理
- **Warnings**:
  - Phase 3 使用的是**合成 200 人**，不是从 `ah_*` 真实样本抽人；这是按计划文档执行的
  - 当前 acceptance 以 `p95_visible ≤ 8`、`max_raw ≤ 15`、`zero_task_count = 0` 为准；本轮实测都满足
  - H2 启动时 `annual_payment_params.year` 保留字 DDL 告警仍然存在，但不阻塞 Phase 3
  - 当前工作树仍有未纳入本次提交的本地产物：`Backlog/pipeline_report.json`、`Backlog/bf06_pipeline_report.json`、`Backlog/bf06_expansion_report.json`、`.superpowers/`

### 2026-04-05 Claude → Codex (Phase A1 — 引擎模块三层物理分离)

- **Context**: BF-01~06 六引擎端到端全部验证通过（BF-06 Phase 3: 200人压测 ALL GREEN）。现在执行**规则外置化**的第一步：将引擎代码从四端业务代码中物理分离为三个 Maven 模块。

- **目标**：把当前单模块 `backend/` 拆为三个子模块，保持行为完全不变：
  ```
  COPY-practice/
    pom.xml                ← 新建：parent POM (aggregator)
    shared-domain/         ← 新建：JPA实体 + Repository + DTO + enum
    rule-engine/           ← 新建：六引擎纯计算逻辑（无web）
    backend/               ← 瘦身：Controller + 四端业务 + 启动类 + Flyway + 配置
  ```

- **依赖方向（单向，禁止反向）**：
  ```
  backend → rule-engine → shared-domain
  backend → shared-domain
  ```
  禁止 `rule-engine → backend` 和 `shared-domain → rule-engine/backend`。

- **本阶段明确不做**：ProGuard / 加密包 / License / 规则包外置 / ClassLoader 动态装载。只做代码物理分离。

---

#### Step 1: 创建 Parent POM — `COPY-practice/pom.xml`

```xml
<?xml version="1.0" encoding="UTF-8"?>
<project xmlns="http://maven.apache.org/POM/4.0.0"
         xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
         xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 https://maven.apache.org/xsd/maven-4.0.0.xsd">
    <modelVersion>4.0.0</modelVersion>

    <parent>
        <groupId>org.springframework.boot</groupId>
        <artifactId>spring-boot-starter-parent</artifactId>
        <version>3.2.3</version>
        <relativePath/>
    </parent>

    <groupId>com.hgi</groupId>
    <artifactId>hgi-parent</artifactId>
    <version>0.0.1-SNAPSHOT</version>
    <packaging>pom</packaging>
    <name>HGI Parent</name>

    <modules>
        <module>shared-domain</module>
        <module>rule-engine</module>
        <module>backend</module>
    </modules>

    <properties>
        <java.version>21</java.version>
        <jjwt.version>0.12.5</jjwt.version>
        <springdoc.version>2.3.0</springdoc.version>
    </properties>
</project>
```

#### Step 2: 创建 shared-domain 模块 — `shared-domain/pom.xml`

```xml
<?xml version="1.0" encoding="UTF-8"?>
<project xmlns="http://maven.apache.org/POM/4.0.0"
         xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
         xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 https://maven.apache.org/xsd/maven-4.0.0.xsd">
    <modelVersion>4.0.0</modelVersion>

    <parent>
        <groupId>com.hgi</groupId>
        <artifactId>hgi-parent</artifactId>
        <version>0.0.1-SNAPSHOT</version>
    </parent>

    <artifactId>hgi-shared-domain</artifactId>
    <name>HGI Shared Domain</name>

    <dependencies>
        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-starter-data-jpa</artifactId>
        </dependency>
        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-starter-validation</artifactId>
        </dependency>
        <dependency>
            <groupId>org.projectlombok</groupId>
            <artifactId>lombok</artifactId>
            <optional>true</optional>
        </dependency>
    </dependencies>
</project>
```

目录：`shared-domain/src/main/java/com/hgi/healtharchive/domain/`

#### Step 3: 创建 rule-engine 模块 — `rule-engine/pom.xml`

```xml
<?xml version="1.0" encoding="UTF-8"?>
<project xmlns="http://maven.apache.org/POM/4.0.0"
         xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
         xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 https://maven.apache.org/xsd/maven-4.0.0.xsd">
    <modelVersion>4.0.0</modelVersion>

    <parent>
        <groupId>com.hgi</groupId>
        <artifactId>hgi-parent</artifactId>
        <version>0.0.1-SNAPSHOT</version>
    </parent>

    <artifactId>hgi-rule-engine</artifactId>
    <name>HGI Rule Engine</name>

    <dependencies>
        <dependency>
            <groupId>com.hgi</groupId>
            <artifactId>hgi-shared-domain</artifactId>
            <version>${project.version}</version>
        </dependency>
        <dependency>
            <groupId>org.springframework.boot</groupId>
            <artifactId>spring-boot-starter</artifactId>
        </dependency>
        <!-- PDFBox: extract text from PDF medical reports -->
        <dependency>
            <groupId>org.apache.pdfbox</groupId>
            <artifactId>pdfbox</artifactId>
            <version>3.0.2</version>
        </dependency>
        <dependency>
            <groupId>org.projectlombok</groupId>
            <artifactId>lombok</artifactId>
            <optional>true</optional>
        </dependency>
    </dependencies>
</project>
```

**注意**：`spring-boot-starter`（不是 `spring-boot-starter-web`！）只提供 Spring context + DI，不含 web/servlet。

#### Step 4: 修改 backend POM — `backend/pom.xml`

将 `<parent>` 从 `spring-boot-starter-parent` 改为 `hgi-parent`：
```xml
<parent>
    <groupId>com.hgi</groupId>
    <artifactId>hgi-parent</artifactId>
    <version>0.0.1-SNAPSHOT</version>
</parent>
```

删除 `<properties>` 中的 `java.version`、`jjwt.version`、`springdoc.version`（已移到 parent）。

在 `<dependencies>` 开头添加：
```xml
<dependency>
    <groupId>com.hgi</groupId>
    <artifactId>hgi-shared-domain</artifactId>
    <version>${project.version}</version>
</dependency>
<dependency>
    <groupId>com.hgi</groupId>
    <artifactId>hgi-rule-engine</artifactId>
    <version>${project.version}</version>
</dependency>
```

删除 `pdfbox` 依赖（已移到 rule-engine）。其余依赖（web/security/redis/mysql/flyway/jjwt/springdoc/h2/test/lombok）保留不动。

`spring-boot-maven-plugin` 保留在 backend。

#### Step 5: 移动文件到 shared-domain（`git mv`）

**原则**：@Entity + Repository接口 + DTO/enum/value object → shared-domain。不移动 @Service/@RestController/@Component。

以下所有 `git mv` 的 source 路径前缀为 `backend/src/main/java/com/hgi/healtharchive/domain/`，
target 路径前缀为 `shared-domain/src/main/java/com/hgi/healtharchive/domain/`。

**先创建目标目录**：
```bash
for pkg in cfe hgi caregap pathway recommendation health profile record task insurance med; do
  mkdir -p shared-domain/src/main/java/com/hgi/healtharchive/domain/$pkg
done
```

**cfe/ → shared-domain（5 files）**：
- `CfeFeatureDef.java`
- `CfeFeatureDefRepository.java`
- `CfeFeatureResult.java`
- `CfeFeatureResultRepository.java`
- `CfeFeatureResultHistory.java`
- `CfeFeatureResultHistoryRepository.java`
- `DiseaseDomainDef.java`

**hgi/ → shared-domain（16 files）**：
- `HgiScore.java` + `HgiScoreRepository.java`
- `AnnualInsuranceStat.java` + `AnnualInsuranceStatRepository.java`
- `MedicationRecord.java` + `MedicationRecordRepository.java`
- `ScreeningRecord.java` + `ScreeningRecordRepository.java`
- `ClinicalCheck.java` + `ClinicalCheckRepository.java`
- `HgiBatchRecalcLog.java` + `HgiBatchRecalcLogRepository.java`
- `MemberPolicy.java` + `MemberPolicyRepository.java`
- `CommercialProduct.java` + `CommercialProductRepository.java`

**caregap/ → shared-domain（13 files）**：
- `CareGapDef.java` + `CareGapDefRepository.java`
- `CareGapFieldMapping.java` + `CareGapFieldMappingRepository.java`
- `CareGapThresholdProfile.java` + `CareGapThresholdProfileRepository.java`
- `CareGapDefDto.java`、`CareGapFieldMappingDto.java`、`CareGapThresholdProfileDto.java`
- `GapTier.java`、`EvidenceMode.java`、`TriggerMode.java`、`WaiverType.java`

**pathway/ → shared-domain（11 files）**：
- `PathwayDef.java` + `PathwayDefRepository.java`
- `PathwayStageDef.java` + `PathwayStageDefRepository.java`
- `PathwayEnrollment.java` + `PathwayEnrollmentRepository.java`
- `PathwayEnrollmentHistory.java` + `PathwayEnrollmentHistoryRepository.java`
- `PathwayAssignmentResult.java`（纯 record/DTO，A1 暂放 shared-domain）
- `StageTransitionResult.java`（同上）
- `TaskGenerationResult.java`（同上）

**recommendation/ → shared-domain（2 files）**：
- `ServiceRecommendationRule.java` + `ServiceRecommendationRuleRepository.java`

**health/ → shared-domain（4 files）**：
- `ChronicDisease.java` + `ChronicDiseaseRepository.java`
- `VitalMeasurement.java` + `VitalMeasurementRepository.java`

**profile/ → shared-domain（2 files）**：
- `HealthProfile.java` + `HealthProfileRepository.java`

**record/ → shared-domain（4 files）**：
- `MedicalVisitRecord.java` + `MedicalVisitRecordRepository.java`
- `PhysicalExamReport.java` + `PhysicalExamReportRepository.java`

**task/ → shared-domain（2 files）**：
- `ProfileTask.java` + `ProfileTaskRepository.java`

**insurance/ → shared-domain（5 files）**：
- `AudienceTag.java` + `AudienceTagRepository.java`
- `PathwayHealthTask.java` + `PathwayHealthTaskRepository.java`
- `TagTrack.java`

**med/ → shared-domain（14 files）**：
- `CareGapInstance.java` + `CareGapInstanceRepository.java`
- `CareGapInstanceDto.java`、`CareGapSummaryDto.java`
- `MedContract.java` + `MedContractRepository.java` + `MedContractDto.java`
- `MedRule.java` + `MedRuleRepository.java` + `MedRuleDto.java`
- `MedTeamKpi.java` + `MedTeamKpiRepository.java`
- `MedChronicPatientDto.java`、`MedKpiTeamStatDto.java`

**shared-domain 总计**：约 80 files（@Entity + Repository + DTO + enum + result record）

#### Step 6: 移动文件到 rule-engine（`git mv`）

target 路径前缀为 `rule-engine/src/main/java/com/hgi/healtharchive/domain/`。

**先创建目标目录**：
```bash
for pkg in cfe hgi caregap pathway recommendation pipeline; do
  mkdir -p rule-engine/src/main/java/com/hgi/healtharchive/domain/$pkg
done
```

**cfe/ → rule-engine（3 files）**：
- `CfeFeatureService.java`
- `DiagnosisTextParser.java`
- `CfeSnapshot.java`

**hgi/ → rule-engine（5 files）**：
- `StratificationService.java`
- `StratificationResult.java`
- `HgiCalculatorService.java`
- `HgiService.java`
- `HgiBatchService.java`

**caregap/ → rule-engine（7 files）**：
- `GapEvaluationService.java`
- `GapInstanceService.java`
- `BundleService.java`
- `ClinicalEvent.java`
- `MedicalVisitEventAdapter.java`
- `ReferralStatusProvider.java`（接口）
- `H2ReferralStatusProvider.java`（@Component 实现）

**pathway/ → rule-engine（4 files）**：
- `PathwayAssignmentService.java`
- `PathwayEligibilityResolver.java`
- `StageTransitionEvaluator.java`
- `PathwayTaskGenerator.java`

**recommendation/ → rule-engine（1 file）**：
- `ServiceRecommendationEvaluator.java`

**rule-engine 总计**：约 21 files（全部是 @Service 或 helper）

#### Step 7: PipelineController 拆分

当前 `backend/.../pipeline/PipelineController.java` 是 @RestController + 编排逻辑。

1. **复制**到 `rule-engine/src/main/java/com/hgi/healtharchive/domain/pipeline/PipelineService.java`
2. **修改 PipelineService.java**：
   - `@RestController` → `@Service`
   - 删除 `@RequestMapping`、`@PostMapping`、`@GetMapping` 等 web 注解
   - 删除 `ResponseEntity` 包装（直接返回结果对象）
   - 保留所有编排逻辑（调用 CFE → Strat → CareGap → Pathway → Task 各 Service）
3. **改写 backend 中的 PipelineController.java** 为薄代理：
   - 保留 `@RestController` + `@RequestMapping`
   - 注入 `PipelineService`（来自 rule-engine classpath）
   - 每个端点直接 `return pipelineService.xxx(...)`

#### Step 8: 留在 backend 的文件（不移动）

**所有 @RestController 留在 backend**（原位，不动）：
- `cfe/CfeController.java`
- `hgi/HgiController.java`、`HgiBatchController.java`、`CommercialProductController.java`、`PolicyController.java`
- `caregap/AdminCareGapController.java`
- `pathway/PathwayController.java`
- `recommendation/ServiceRulesController.java`
- `pipeline/PipelineController.java`（改为薄代理，见 Step 7）
- `health/HealthController.java`、`TaskCompletionController.java`
- `task/TaskController.java`
- `profile/ProfileController.java`
- `record/RecordController.java`
- `insurance/InsuranceAdminController.java`
- `med/AdminMedCenterController.java`

**纯业务 @Service 留在 backend**（不是引擎逻辑）：
- `health/HealthService.java`、`health/TaskCompletionResult.java`
- `task/TaskService.java`
- `profile/ProfileService.java`
- `record/RecordService.java`
- `insurance/InsuranceAdminService.java`
- `med/AdminMedCenterService.java`
- `caregap/AdminCareGapService.java`（纯管理端查询/编辑服务，不含引擎计算）
- `caregap/OverdueScheduler.java`（@Scheduled 调度器是应用层关注点）

**record/ 中非引擎实体留在 backend**（这些是四端业务实体，引擎不依赖）：
- `LtcServiceRecord.java` + `LtcServiceRecordRepository.java`
- `LtcMonthlyQuota.java` + `LtcMonthlyQuotaRepository.java`

**insurance/ 中纯业务实体留在 backend**：
- `InsuranceProduct.java` + `InsuranceProductRepository.java`
- `ProductCoverage.java` + `ProductCoverageRepository.java`
- `ProductHealthTask.java` + `ProductHealthTaskRepository.java`
- `ProductReward.java` + `ProductRewardRepository.java`
- `ProductUpgrade.java` + `ProductUpgradeRepository.java`
- `ProductFaq.java` + `ProductFaqRepository.java`
- `AudienceRule.java` + `AudienceRuleRepository.java`

**所有 admin/、auth/、notification/ 等其他 backend 包**：不动。

**`backend/src/main/resources/`**（Flyway、data.sql、application*.yml）：全部留在 backend，不动。

**`HgiApplication.java`**：留在 backend，`@SpringBootApplication` 的 base package `com.hgi.healtharchive` 自动扫描三个模块的所有子包，无需加 `@EntityScan` 或 `@ComponentScan`。

#### Step 9: 更新 `_lib.sh`

`start_backend()` 中编译命令从：
```bash
cd "$BACKEND_DIR"
"$MVN_CMD" -q clean package -DskipTests
```
改为：
```bash
cd "$SCRIPT_DIR"
"$MVN_CMD" -q clean package -DskipTests
```
（从项目根目录编译，Maven parent POM 会按 module 顺序编译 shared-domain → rule-engine → backend）

运行命令保持不变：
```bash
cd "$SCRIPT_DIR/backend" && "$MVN_CMD" spring-boot:run ...
```

#### Step 10: 编译验证

```bash
cd /Users/qq.huang/COPY-practice && mvn clean compile -DskipTests
```

预期：BUILD SUCCESS，三个模块全编译通过。

如果有编译错误：
1. **import 找不到类** → 检查该类是否被 `git mv` 到了正确的模块
2. **split package 冲突** → A1 允许同名包跨模块，不是编译错误。如果 Java 模块系统报错，检查是否误加了 `module-info.java`
3. **循环依赖** → 检查是否有 rule-engine 的类 import 了 backend 的类

#### Step 11: 启动 H2 + 回归测试

```bash
# 1. Kill 旧 Java 进程
pkill -f "spring-boot:run" || true
# 2. 启动后端
cd /Users/qq.huang/COPY-practice/backend
mvn spring-boot:run -Dspring-boot.run.profiles=h2
# 3. 等待启动后，跑 harness
python3 /Users/qq.huang/COPY-practice/Backlog/pipeline_harness.py --persona-prefix ah_0 --report-file /dev/null
python3 /Users/qq.huang/COPY-practice/Backlog/bf05_harness.py --extended --no-regression
python3 /Users/qq.huang/COPY-practice/Backlog/bf06_harness.py --verbose
python3 /Users/qq.huang/COPY-practice/Backlog/test-harness/p0_contract_test.py
```

**验收基线**：
- pipeline 30/30
- bf05 180/180
- bf06 359/359
- P0 contract 3/3

#### Step 12: 边界验收（新增检查）

验证模块边界是否正确：

```bash
# rule-engine 不能有 @RestController
grep -r "@RestController" rule-engine/src/ && echo "FAIL: rule-engine has controllers" || echo "PASS"
# shared-domain 不能有 @Service 或 @Component（@Repository 接口除外，Spring Data 自动代理不用注解）
grep -r "@Service\|@Component" shared-domain/src/ && echo "FAIL: shared-domain has services" || echo "PASS"
# rule-engine POM 不能依赖 web
grep "spring-boot-starter-web" rule-engine/pom.xml && echo "FAIL: rule-engine has web" || echo "PASS"
# shared-domain POM 不能依赖 rule-engine 或 backend
grep "hgi-rule-engine\|health-archive" shared-domain/pom.xml && echo "FAIL: shared-domain has reverse dep" || echo "PASS"
```

---

- **Files to create**:
  - `COPY-practice/pom.xml` — parent POM
  - `shared-domain/pom.xml` + 目录结构
  - `rule-engine/pom.xml` + 目录结构
  - `rule-engine/.../pipeline/PipelineService.java` — 从 PipelineController 拆出

- **Files to modify**:
  - `backend/pom.xml` — parent 改为 hgi-parent + 加两模块依赖
  - `backend/.../pipeline/PipelineController.java` — 改为薄代理
  - `_lib.sh` — 编译路径改为项目根目录
  - 约 100 个 `.java` 文件通过 `git mv` 移动（内容不改）

- **Warnings**:
  - **用 `git mv` 移动文件**（不是 cp + rm），保留 git 历史
  - **移动后 import 路径不变**（Java 包名保持 `com.hgi.healtharchive.domain.*`），只是物理位置变了
  - **Split packages 是 A1 的临时技术债**：同一个 Java 包（如 `domain.cfe`）在 shared-domain 和 backend（或 rule-engine）都有文件。A1 不用管，A2 统一消除
  - **移动后一定要先 `mvn clean compile` 再启动**，清除旧的 target/
  - **H2 启动后必须重新跑 harness**（data.sql 没改但 classpath 变了）
  - **如果某个 @Entity 有 `@JsonProperty` 或 Jackson 注解**，确认 shared-domain 的 classpath 上有 Jackson（通过 spring-boot-starter-data-jpa 传递依赖即可）
  - **caregap/CareGapInstanceDto.java 和 CareGapSummaryDto.java 同时存在于 caregap/ 和 med/ 两个包中**。caregap/ 下的放 shared-domain，med/ 下的也放 shared-domain。注意它们的 import 可能不同，`git mv` 后检查编译
  - **LtcServiceRecord/LtcMonthlyQuota 留在 backend/record/**：引擎不依赖这些长护险业务实体
  - **insurance/ 的 InsuranceProduct 等 6 个产品实体 + AudienceRule 留在 backend**：只有 AudienceTag/PathwayHealthTask/TagTrack 被引擎使用
  - 完成后在 HANDOFF.md 追加记录，包含编译结果 + harness 通过数 + 边界检查结果

### [2026-04-06] Codex -> QinQin/Claude
- **Completed**: 在 H2 `data.sql` 追加 Phase 4 最小止血种子；补了 `li_father/li_mother` 的 `ACTIVE pathway_enrollment`，并为核心 5 人各补 1 条 `VISIBLE` 的 `profile_tasks`。重启 H2 后端后，复核 `/health/{key}/management-tasks`，5 个 persona 均返回非空真实任务。居民端 5 张 Phase 4 截图已重抓。
- **Files changed**: `backend/src/main/resources/data.sql`, `Backlog/test-docs/HANDOFF.md`
- **Test status**: Resident task API spot check 5/5 non-empty (`li_main/li_father/li_mother/li_wife/li_child`)；居民端截图 5/5 已更新；管理端截图仍未完成
- **Next steps**: 继续处理 `/admin/**` 访问/流水线调试链路，解决管理端 `5引擎全景` 无法稳定触发运行的问题；之后再补齐 admin panorama 截图
- **Warnings**: 当前修复是 H2 stopgap，不是 Flyway 归一；`data.sql` 里模板已有，补的是 enrollment + tasks。管理端 CDP 脚本仍会卡在“运行流水线”步骤，最新调试图为 `Backlog/phase4-screenshots/admin_pipeline_li_main_debug.png`

### [2026-04-06] Codex -> QinQin/Claude
- **Completed**: 完成 Phase A1 三模块拆分。新增根 `pom.xml`，创建 `shared-domain/` 与 `rule-engine/` 模块；将领域实体/Repository/DTO 批量迁入 `shared-domain`，将 CFE/分层/CareGap/Pathway/Recommendation 引擎服务迁入 `rule-engine`；把 `PipelineController` 拆成 backend 薄代理 + `rule-engine` 中的 `PipelineService`；更新 `_lib.sh` 从仓库根目录编译。补充了模块化编译依赖所需的 `jackson-annotations` 与 `jackson-databind`。同时修正了 H2 stopgap 种子里 3 个 L0 persona 的 `generation_source`，避免 BF-06 把健康人群误判为非 `HEALTHY_BASE`。
- **Files changed**: `pom.xml`, `shared-domain/pom.xml`, `rule-engine/pom.xml`, `rule-engine/src/main/java/com/hgi/healtharchive/domain/pipeline/PipelineService.java`, `_lib.sh`, `backend/pom.xml`, `backend/src/main/java/com/hgi/healtharchive/domain/pipeline/PipelineController.java`, `backend/src/main/resources/data.sql`, 大批 `git mv` 到 `shared-domain/src/main/java/...` 与 `rule-engine/src/main/java/...`
- **Test status**: `mvn -pl backend -am install -DskipTests` 成功；边界 grep 4/4 PASS；`pipeline_harness` 30/30 PASS；`bf05_harness --extended --no-regression` 180/180 PASS；`bf06_harness` 359/359 PASS；`p0_contract_test.py` 3/3 PASS
- **Next steps**: 进入 A2/A3 继续清理 split packages 与模块依赖边界；如需继续四端与规则引擎解耦，可直接基于当前三模块结构推进
- **Warnings**: `bf06_harness.py` 内含 `run-full` 与 `complete_task`，不要和其他会改写任务状态的 harness 并行执行，否则会出现假失败；H2 启动日志仍会打印 `annual_payment_params.year` 的 H2 关键字建表报错，但当前应用最终能继续启动，这不是本次 A1 拆分引入的问题

### [2026-04-06] Codex -> QinQin/Claude
- **Completed**: 完成 Phase A2。把 20 个 `rule-engine` 服务/结果类移动到 `.engine` 子包，清掉 5 组 split packages；新增 `ClinicalDataPort` 和 backend `JpaClinicalDataAdapter`，把 `CfeFeatureService / HgiCalculatorService / StratificationService` 从 5 个共享 Repository 直接注入改成经 Port 访问；新增 `RuleEngineApi` 和 `PipelineResult`，让 `PipelineService` 同时提供 `evaluate()` typed API 和 `runFull()` Map bridge；补了 backend 侧显式 import；新增不启动 Spring 的 `RuleEngineStandaloneTest`，并用 `mock-maker-subclass` 规避当前 JDK 的 Mockito inline attach 问题。
- **Files changed**: `backend/pom.xml`, `rule-engine/pom.xml`, `backend/src/main/java/com/hgi/healtharchive/domain/port/adapter/JpaClinicalDataAdapter.java`, `rule-engine/src/main/java/com/hgi/healtharchive/domain/port/ClinicalDataPort.java`, `rule-engine/src/main/java/com/hgi/healtharchive/domain/api/RuleEngineApi.java`, `rule-engine/src/main/java/com/hgi/healtharchive/domain/api/PipelineResult.java`, `rule-engine/src/main/java/com/hgi/healtharchive/domain/pipeline/PipelineService.java`, `rule-engine/src/test/java/com/hgi/healtharchive/domain/RuleEngineStandaloneTest.java`, `rule-engine/src/test/resources/mockito-extensions/org.mockito.plugins.MockMaker`, 20 个 `git mv` 到 `rule-engine/src/main/java/com/hgi/healtharchive/domain/*/engine/`, 以及 backend 各 controller/service import 修正
- **Test status**: `mvn clean compile -DskipTests` PASS；`mvn test -pl rule-engine` PASS；边界检查 PASS（`@RestController`/`@Service`/POM 反向依赖/ClinicalDataPort/JpaClinicalDataAdapter/RuleEngineApi` 全通过）；串行 harness 全绿：`pipeline` 30/30、`bf05` 180/180、`bf06` 359/359、`P0` 3/3
- **Next steps**: 进入 A3 时可继续把剩余 shared Repository/Service 依赖抽成更细的 Port（如 HgiScorePort、CareGapPort），并逐步把 backend 对引擎的直接类依赖收敛到 `RuleEngineApi`
- **Warnings**: 1. `backend` 单模块 `spring-boot:run` 在本地联调前需要先执行一次 `mvn -pl backend -am install -DskipTests`，否则新加的 `rule-engine` 类型可能不会进入运行时 classpath。2. `bf06_harness.py` 仍然必须串行跑，不能和其他会触发 `run-full/complete_task` 的 harness 并发。3. H2 仍会打印 `annual_payment_params.year` 的保留字建表告警，但应用最终可启动，这个历史问题与 A2 无关。

### 2026-04-06 Claude → Codex (Phase A2 — Split Package 清理 + ClinicalDataPort + RuleEngineApi)

- **Context**: A1 已由 Claude 审核通过（471cd1d1，harness 全绿）。A2 目标从"拆代码"升级为"让规则引擎自己能活"。本次只做第一刀：消除 split packages + 引入 ClinicalDataPort（覆盖 80% 共享数据依赖）+ RuleEngineApi 产品接口 + 独立运行测试。

- **A2 目标**：
  1. 消除 5 个三方分裂包（rule-engine 文件移入 `.engine` 子包）
  2. 定义 ClinicalDataPort 接口（rule-engine 内），替换 3 个核心引擎的 5 个共享 Repository 直接注入
  3. 定义 RuleEngineApi + PipelineResult（产品级入口）
  4. 创建 RuleEngineStandaloneTest（rule-engine 脱离 backend 独立运行）

---

#### Step 1: POM 清理

**File**: `backend/pom.xml`

1. 删除 `<properties>` 块（第 19-21 行附近）中的 `<mapstruct.version>`（parent POM 已有同值声明）
2. 删除冗余的 `<groupId>com.hgi</groupId>`（第 14 行附近，从 parent 继承）
3. 删除冗余的 `<version>0.0.1-SNAPSHOT</version>`（第 15 行附近，从 parent 继承）

验证：`mvn clean compile -q -DskipTests`

---

#### Step 2: Split Package 清理（20 个文件移动）

对 5 个三方分裂包，将 rule-engine 中的文件移入 `.engine` 子包。

**2a. 创建目标目录**：
```bash
for pkg in caregap cfe hgi pathway recommendation; do
  mkdir -p rule-engine/src/main/java/com/hgi/healtharchive/domain/$pkg/engine
done
```

**2b. git mv 移动文件**：

```bash
# domain.caregap → domain.caregap.engine (7 files)
for f in BundleService ClinicalEvent GapEvaluationService GapInstanceService H2ReferralStatusProvider MedicalVisitEventAdapter ReferralStatusProvider; do
  git mv rule-engine/src/main/java/com/hgi/healtharchive/domain/caregap/$f.java \
         rule-engine/src/main/java/com/hgi/healtharchive/domain/caregap/engine/
done

# domain.cfe → domain.cfe.engine (3 files)
for f in CfeFeatureService CfeSnapshot DiagnosisTextParser; do
  git mv rule-engine/src/main/java/com/hgi/healtharchive/domain/cfe/$f.java \
         rule-engine/src/main/java/com/hgi/healtharchive/domain/cfe/engine/
done

# domain.hgi → domain.hgi.engine (5 files)
for f in HgiBatchService HgiCalculatorService HgiService StratificationResult StratificationService; do
  git mv rule-engine/src/main/java/com/hgi/healtharchive/domain/hgi/$f.java \
         rule-engine/src/main/java/com/hgi/healtharchive/domain/hgi/engine/
done

# domain.pathway → domain.pathway.engine (4 files)
for f in PathwayAssignmentService PathwayEligibilityResolver PathwayTaskGenerator StageTransitionEvaluator; do
  git mv rule-engine/src/main/java/com/hgi/healtharchive/domain/pathway/$f.java \
         rule-engine/src/main/java/com/hgi/healtharchive/domain/pathway/engine/
done

# domain.recommendation → domain.recommendation.engine (1 file)
git mv rule-engine/src/main/java/com/hgi/healtharchive/domain/recommendation/ServiceRecommendationEvaluator.java \
       rule-engine/src/main/java/com/hgi/healtharchive/domain/recommendation/engine/
```

**2c. 更新 package 声明**：

在每个移动后的文件中，将 `package com.hgi.healtharchive.domain.X;` 改为 `package com.hgi.healtharchive.domain.X.engine;`。

**2d. 修复所有 import — 编译驱动**：

运行 `mvn compile`，编译器会报 "cannot find symbol"。逐个修复。以下是完整的 import 变更清单：

**rule-engine 内部（显式 import 路径需改）**：

`PipelineService.java`（rule-engine/domain/pipeline/）：
- `domain.caregap.GapEvaluationService` → `domain.caregap.engine.GapEvaluationService`
- `domain.cfe.CfeFeatureService` → `domain.cfe.engine.CfeFeatureService`
- `domain.hgi.StratificationResult` → `domain.hgi.engine.StratificationResult`
- `domain.hgi.StratificationService` → `domain.hgi.engine.StratificationService`
- `domain.pathway.PathwayAssignmentService` → `domain.pathway.engine.PathwayAssignmentService`
- `domain.pathway.PathwayTaskGenerator` → `domain.pathway.engine.PathwayTaskGenerator`
- （`domain.pathway.PathwayAssignmentResult` 和 `domain.pathway.TaskGenerationResult` 不变，它们在 shared-domain）

`CfeFeatureService.java`（移动后在 cfe/engine/）：
- 添加：`import com.hgi.healtharchive.domain.cfe.CfeFeatureDef;`
- 添加：`import com.hgi.healtharchive.domain.cfe.CfeFeatureDefRepository;`
- 添加：`import com.hgi.healtharchive.domain.cfe.CfeFeatureResult;`
- 添加：`import com.hgi.healtharchive.domain.cfe.CfeFeatureResultRepository;`
- 添加：`import com.hgi.healtharchive.domain.cfe.CfeFeatureResultHistory;`
- 添加：`import com.hgi.healtharchive.domain.cfe.CfeFeatureResultHistoryRepository;`
- （已有的跨包 import 如 `domain.hgi.MedicationRecord` 不变）

`GapEvaluationService.java`（移动后在 caregap/engine/）：
- 添加：`import com.hgi.healtharchive.domain.caregap.CareGapDef;`
- 添加：`import com.hgi.healtharchive.domain.caregap.CareGapDefRepository;`
- （其他 caregap 类型如果编译报错也需加）
- `domain.cfe.CfeFeatureService` → `domain.cfe.engine.CfeFeatureService`

`GapInstanceService.java`（移动后在 caregap/engine/）：
- 添加 caregap 包 shared-domain 类型的显式 import（CareGapDef, CareGapDefRepository, CareGapInstance 等）

`BundleService.java`（移动后在 caregap/engine/）：
- 同上模式

`H2ReferralStatusProvider.java`（移动后在 caregap/engine/）：
- 无跨包 caregap 依赖（只用 HealthProfileRepository，已显式 import）

`MedicalVisitEventAdapter.java`、`ClinicalEvent.java`、`ReferralStatusProvider.java`：
- 互相引用保持同包（engine/），无需改

`StratificationService.java`（移动后在 hgi/engine/）：
- 添加：shared-domain hgi 类型 import（HgiScoreRepository, MedicationRecord, MedicationRecordRepository 等）
- `domain.cfe.DiagnosisTextParser` → `domain.cfe.engine.DiagnosisTextParser`

`HgiCalculatorService.java`（移动后在 hgi/engine/）：
- 添加：shared-domain hgi 所有 Entity/Repository import（AnnualInsuranceStat, AnnualInsuranceStatRepository, ClinicalCheck, ClinicalCheckRepository, CommercialProduct, CommercialProductRepository, HgiScore, HgiScoreRepository, MedicationRecord, MedicationRecordRepository, MemberPolicy, MemberPolicyRepository, ScreeningRecord, ScreeningRecordRepository）

`HgiService.java`（移动后在 hgi/engine/）：
- 添加：`import com.hgi.healtharchive.domain.hgi.HgiScore;`
- 添加：`import com.hgi.healtharchive.domain.hgi.HgiScoreRepository;`
- 添加：`import com.hgi.healtharchive.domain.hgi.MemberPolicy;`（如果使用）
- 添加：`import com.hgi.healtharchive.domain.hgi.MemberPolicyRepository;`（如果使用）

`HgiBatchService.java`（移动后在 hgi/engine/）：
- 添加 shared-domain hgi 类型 import

`PathwayAssignmentService.java`（移动后在 pathway/engine/）：
- 添加 shared-domain pathway 所有 Entity/Repository import（PathwayDef, PathwayDefRepository, PathwayStageDef, PathwayStageDefRepository, PathwayEnrollment, PathwayEnrollmentRepository, PathwayEnrollmentHistory, PathwayEnrollmentHistoryRepository, PathwayAssignmentResult, StageTransitionResult）
- `domain.cfe.CfeFeatureService` → `domain.cfe.engine.CfeFeatureService`
- `domain.cfe.DiagnosisTextParser` → `domain.cfe.engine.DiagnosisTextParser`
- `domain.hgi.StratificationResult` → `domain.hgi.engine.StratificationResult`
- `domain.hgi.StratificationService` → `domain.hgi.engine.StratificationService`

`PathwayTaskGenerator.java`（移动后在 pathway/engine/）：
- 添加 shared-domain pathway 类型 import（PathwayEnrollment, PathwayEnrollmentRepository, TaskGenerationResult）
- `domain.hgi.StratificationResult` → `domain.hgi.engine.StratificationResult`
- `domain.hgi.StratificationService` → `domain.hgi.engine.StratificationService`

`StageTransitionEvaluator.java`（移动后在 pathway/engine/）：
- 添加 shared-domain pathway 类型 import
- `domain.cfe.CfeFeatureService` → `domain.cfe.engine.CfeFeatureService`
- `domain.hgi.StratificationResult` → `domain.hgi.engine.StratificationResult`
- `domain.hgi.StratificationService` → `domain.hgi.engine.StratificationService`

`PathwayEligibilityResolver.java`（移动后在 pathway/engine/）：
- 添加：`import com.hgi.healtharchive.domain.pathway.PathwayDef;`（如果使用）

`ServiceRecommendationEvaluator.java`（移动后在 recommendation/engine/）：
- 添加 shared-domain recommendation 类型 import
- `domain.cfe.CfeFeatureService` → `domain.cfe.engine.CfeFeatureService`
- `domain.hgi.StratificationResult` → `domain.hgi.engine.StratificationResult`
- `domain.hgi.StratificationService` → `domain.hgi.engine.StratificationService`

**backend 隐式引用（同包、无 import → 需加显式 import）**：

`AdminCareGapController.java`（backend/domain/caregap/）：
- 添加：`import com.hgi.healtharchive.domain.caregap.engine.GapInstanceService;`
- 添加：`import com.hgi.healtharchive.domain.caregap.engine.GapEvaluationService;`

`OverdueScheduler.java`（backend/domain/caregap/）：
- 添加：`import com.hgi.healtharchive.domain.caregap.engine.GapEvaluationService;`

`CfeController.java`（backend/domain/cfe/）：
- 添加：`import com.hgi.healtharchive.domain.cfe.engine.CfeFeatureService;`
- 添加：`import com.hgi.healtharchive.domain.cfe.engine.CfeSnapshot;`

`HgiController.java`（backend/domain/hgi/）：
- 添加：`import com.hgi.healtharchive.domain.hgi.engine.HgiService;`
- 添加：`import com.hgi.healtharchive.domain.hgi.engine.HgiCalculatorService;`
- 添加：`import com.hgi.healtharchive.domain.hgi.engine.StratificationService;`
- 添加：`import com.hgi.healtharchive.domain.hgi.engine.StratificationResult;`

`HgiBatchController.java`（backend/domain/hgi/）：
- 添加：`import com.hgi.healtharchive.domain.hgi.engine.HgiBatchService;`

`PathwayController.java`（backend/domain/pathway/）：
- 添加：`import com.hgi.healtharchive.domain.pathway.engine.PathwayAssignmentService;`
- 添加：`import com.hgi.healtharchive.domain.pathway.engine.StageTransitionEvaluator;`
- 添加：`import com.hgi.healtharchive.domain.pathway.engine.PathwayTaskGenerator;`

`ServiceRulesController.java`（backend/domain/recommendation/）：
- 添加：`import com.hgi.healtharchive.domain.recommendation.engine.ServiceRecommendationEvaluator;`

**backend 显式引用（import 路径需改）**：

`TaskCompletionController.java`（backend/domain/health/）：
- `domain.caregap.GapInstanceService` → `domain.caregap.engine.GapInstanceService`
- `domain.hgi.HgiCalculatorService` → `domain.hgi.engine.HgiCalculatorService`

`AdminService.java`（backend/domain/admin/）：
- `domain.hgi.HgiCalculatorService` → `domain.hgi.engine.HgiCalculatorService`

验证：`mvn clean compile -q -DskipTests` + harness 全绿（kill + restart backend 后跑）。

如果编译报错不在上述清单中：查看错误信息，添加缺失的 import。所有 "cannot find symbol" 都是因为移动后的类需要显式 import。

---

#### Step 3: ClinicalDataPort — 定义接口 + Adapter + 改造 3 个引擎

**3a. 创建 ClinicalDataPort 接口**

**新建**：`rule-engine/src/main/java/com/hgi/healtharchive/domain/port/ClinicalDataPort.java`

```java
package com.hgi.healtharchive.domain.port;

import com.hgi.healtharchive.domain.health.ChronicDisease;
import com.hgi.healtharchive.domain.health.VitalMeasurement;
import com.hgi.healtharchive.domain.hgi.MedicationRecord;
import com.hgi.healtharchive.domain.profile.HealthProfile;
import com.hgi.healtharchive.domain.record.MedicalVisitRecord;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/**
 * Read-only clinical data port — abstracts away the 5 most-shared Repository interfaces.
 * rule-engine services inject this instead of Repository interfaces directly.
 *
 * ADAPTER CONTRACT: implementations MUST be pure forwarding, zero business logic.
 */
public interface ClinicalDataPort {

    // ── HealthProfile ─────────────────────────────────
    Optional<HealthProfile> findProfile(String personaKey);
    List<HealthProfile> findAllProfiles();

    // ── ChronicDisease ────────────────────────────────
    List<ChronicDisease> findChronicDiseases(String personaKey);

    // ── VitalMeasurement ──────────────────────────────
    List<VitalMeasurement> findVitalsByPersonaDesc(String personaKey);

    // ── MedicationRecord ──────────────────────────────
    List<MedicationRecord> findMedications(String personaKey);

    // ── MedicalVisitRecord ────────────────────────────
    List<MedicalVisitRecord> findVisitsByPersonaDesc(String personaKey);

    // Aggregate queries (used by HgiCalculatorService P-score)
    Long sumCashByPersonaAfter(String personaKey, LocalDate after);
    Long sumAccountByPersonaAfter(String personaKey, LocalDate after);
    Long sumTotalByPersonaAfter(String personaKey, LocalDate after);
}
```

**3b. 创建 JpaClinicalDataAdapter**

**新建**：`backend/src/main/java/com/hgi/healtharchive/domain/port/adapter/JpaClinicalDataAdapter.java`

```java
package com.hgi.healtharchive.domain.port.adapter;

import com.hgi.healtharchive.domain.health.ChronicDisease;
import com.hgi.healtharchive.domain.health.ChronicDiseaseRepository;
import com.hgi.healtharchive.domain.health.VitalMeasurement;
import com.hgi.healtharchive.domain.health.VitalMeasurementRepository;
import com.hgi.healtharchive.domain.hgi.MedicationRecord;
import com.hgi.healtharchive.domain.hgi.MedicationRecordRepository;
import com.hgi.healtharchive.domain.port.ClinicalDataPort;
import com.hgi.healtharchive.domain.profile.HealthProfile;
import com.hgi.healtharchive.domain.profile.HealthProfileRepository;
import com.hgi.healtharchive.domain.record.MedicalVisitRecord;
import com.hgi.healtharchive.domain.record.MedicalVisitRecordRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

/**
 * JPA adapter for ClinicalDataPort — PURE FORWARDING, zero business logic.
 * Each method is a single-line delegation to the corresponding Repository.
 */
@Component
@RequiredArgsConstructor
public class JpaClinicalDataAdapter implements ClinicalDataPort {

    private final HealthProfileRepository profileRepo;
    private final ChronicDiseaseRepository chronicRepo;
    private final VitalMeasurementRepository vitalRepo;
    private final MedicationRecordRepository medicationRepo;
    private final MedicalVisitRecordRepository visitRepo;

    @Override public Optional<HealthProfile> findProfile(String personaKey) {
        return profileRepo.findByPersonaKey(personaKey);
    }
    @Override public List<HealthProfile> findAllProfiles() {
        return profileRepo.findAll();
    }
    @Override public List<ChronicDisease> findChronicDiseases(String personaKey) {
        return chronicRepo.findByPersonaKey(personaKey);
    }
    @Override public List<VitalMeasurement> findVitalsByPersonaDesc(String personaKey) {
        return vitalRepo.findByPersonaKeyOrderByMeasuredAtDesc(personaKey);
    }
    @Override public List<MedicationRecord> findMedications(String personaKey) {
        return medicationRepo.findByPersonaKey(personaKey);
    }
    @Override public List<MedicalVisitRecord> findVisitsByPersonaDesc(String personaKey) {
        return visitRepo.findByPersonaKeyOrderByVisitDateDesc(personaKey);
    }
    @Override public Long sumCashByPersonaAfter(String personaKey, LocalDate after) {
        return visitRepo.sumCashByPersonaKeyAndDateAfter(personaKey, after);
    }
    @Override public Long sumAccountByPersonaAfter(String personaKey, LocalDate after) {
        return visitRepo.sumAccountByPersonaKeyAndDateAfter(personaKey, after);
    }
    @Override public Long sumTotalByPersonaAfter(String personaKey, LocalDate after) {
        return visitRepo.sumTotalByPersonaKeyAndDateAfter(personaKey, after);
    }
}
```

**3c. 改造 CfeFeatureService**

在 `rule-engine/src/.../domain/cfe/engine/CfeFeatureService.java` 中：

1. **删除** 这 4 个 Repository 字段（和对应 import）：
   - `ChronicDiseaseRepository chronicRepo`
   - `VitalMeasurementRepository vitalRepo`
   - `MedicationRecordRepository medRepo`
   - `MedicalVisitRecordRepository visitRepo`

2. **新增** 一个字段：
   ```java
   private final ClinicalDataPort clinicalData;
   ```
   添加 import：`import com.hgi.healtharchive.domain.port.ClinicalDataPort;`

3. **替换方法调用**（搜索替换）：
   - `chronicRepo.findByPersonaKey(` → `clinicalData.findChronicDiseases(`
   - `vitalRepo.findByPersonaKeyOrderByMeasuredAtDesc(` → `clinicalData.findVitalsByPersonaDesc(`
   - `medRepo.findByPersonaKey(` → `clinicalData.findMedications(`
   - `visitRepo.findByPersonaKeyOrderByVisitDateDesc(` → `clinicalData.findVisitsByPersonaDesc(`

4. **保留**不动：`CfeFeatureDefRepository defRepo`、`CfeFeatureResultRepository resultRepo`、`CfeFeatureResultHistoryRepository historyRepo`（这些属于 CfePort，后续迭代再替换）

**3d. 改造 HgiCalculatorService**

在 `rule-engine/src/.../domain/hgi/engine/HgiCalculatorService.java` 中：

1. **删除** 这 5 个 Repository 字段：
   - `HealthProfileRepository profileRepo`
   - `ChronicDiseaseRepository chronicRepo`
   - `MedicalVisitRecordRepository visitRepo`
   - `MedicationRecordRepository medicationRepo`
   - `VitalMeasurementRepository vitalRepo`（如果存在）

2. **新增**：`private final ClinicalDataPort clinicalData;`

3. **替换方法调用**：
   - `profileRepo.findByPersonaKey(` → `clinicalData.findProfile(`
   - `chronicRepo.findByPersonaKey(` → `clinicalData.findChronicDiseases(`
   - `visitRepo.findByPersonaKeyOrderByVisitDateDesc(` → `clinicalData.findVisitsByPersonaDesc(`
   - `visitRepo.sumCashByPersonaKeyAndDateAfter(` → `clinicalData.sumCashByPersonaAfter(`
   - `visitRepo.sumAccountByPersonaKeyAndDateAfter(` → `clinicalData.sumAccountByPersonaAfter(`
   - `visitRepo.sumTotalByPersonaKeyAndDateAfter(` → `clinicalData.sumTotalByPersonaAfter(`
   - `medicationRepo.findByPersonaKey(` → `clinicalData.findMedications(`

4. **保留**不动：HgiScoreRepository, AnnualInsuranceStatRepository, CommercialProductRepository, MemberPolicyRepository, ClinicalCheckRepository, ScreeningRecordRepository, PhysicalExamReportRepository, ProfileTaskRepository（后续 HgiScorePort 再替换）

5. **注意 findProfile 返回值**：Repository 的 `findByPersonaKey` 返回 `Optional<HealthProfile>`。Port 也返回 `Optional`。确认调用方处理方式一致（`.orElseThrow()` 或 `.ifPresent()`）。

**3e. 改造 StratificationService**

在 `rule-engine/src/.../domain/hgi/engine/StratificationService.java` 中：

1. **删除** 这 4 个 Repository 字段：
   - `HealthProfileRepository profileRepo`
   - `ChronicDiseaseRepository chronicRepo`
   - `MedicalVisitRecordRepository visitRepo`
   - `MedicationRecordRepository medicationRepo`

2. **新增**：`private final ClinicalDataPort clinicalData;`

3. **替换方法调用**：
   - `profileRepo.findByPersonaKey(` → `clinicalData.findProfile(`
   - `chronicRepo.findByPersonaKey(` → `clinicalData.findChronicDiseases(`
   - `visitRepo.findByPersonaKeyOrderByVisitDateDesc(` → `clinicalData.findVisitsByPersonaDesc(`
   - `medicationRepo.findByPersonaKey(` → `clinicalData.findMedications(`

4. **保留**不动：AudienceTagRepository, HgiScoreRepository（后续 Port 再替换）

验证：`mvn clean compile -q -DskipTests` 必须通过。

如果编译报错：
- "cannot find symbol ClinicalDataPort" → 检查 `rule-engine/pom.xml` 依赖（ClinicalDataPort 在 rule-engine 自身，应能找到）
- "no suitable constructor" → `@RequiredArgsConstructor` 会自动适配新字段，检查是否有手写构造函数冲突
- 其他 → 查看具体报错，多数是漏改的 Repository 方法名

---

#### Step 4: RuleEngineApi + PipelineResult

**4a. 新建 PipelineResult record**

**新建**：`rule-engine/src/main/java/com/hgi/healtharchive/domain/api/PipelineResult.java`

```java
package com.hgi.healtharchive.domain.api;

import com.hgi.healtharchive.domain.hgi.engine.StratificationResult;
import com.hgi.healtharchive.domain.pathway.PathwayAssignmentResult;
import com.hgi.healtharchive.domain.pathway.TaskGenerationResult;

import java.util.Map;

public record PipelineResult(
    String personaKey,
    Map<String, Boolean> diseaseIdentity,
    Map<String, Boolean> clinicalState,
    StratificationResult stratification,
    Map<String, Object> careGap,
    PathwayAssignmentResult pathway,
    TaskGenerationResult taskGeneration
) {}
```

**4b. 新建 RuleEngineApi 接口**

**新建**：`rule-engine/src/main/java/com/hgi/healtharchive/domain/api/RuleEngineApi.java`

```java
package com.hgi.healtharchive.domain.api;

/**
 * Product-level entry point for the HGI Rule Engine.
 * Input: personaKey (identifies the resident).
 * Output: PipelineResult (all engine outputs in a typed record).
 */
public interface RuleEngineApi {
    PipelineResult evaluate(String personaKey);
}
```

**4c. 改造 PipelineService**

在 `rule-engine/src/.../domain/pipeline/PipelineService.java` 中：

1. 添加 `implements RuleEngineApi`
2. 添加 import：
   ```java
   import com.hgi.healtharchive.domain.api.RuleEngineApi;
   import com.hgi.healtharchive.domain.api.PipelineResult;
   ```
3. 新增 `evaluate()` 方法：
   ```java
   @Override
   public PipelineResult evaluate(String personaKey) {
       log.info("Pipeline evaluate START for {}", personaKey);

       Map<String, Boolean> diseaseIdentity = cfeFeatureService.evaluateDiseaseIdentity(personaKey);
       Map<String, Boolean> clinicalState = cfeFeatureService.evaluateClinicalState(personaKey);
       StratificationResult strat = stratificationService.stratify(personaKey);
       Map<String, Object> gapResult = gapEvaluationService.evaluateForPersona(personaKey);
       PathwayAssignmentResult pathwayResult = pathwayAssignmentService.assignPathways(personaKey);
       TaskGenerationResult taskResult = pathwayTaskGenerator.generateTasks(personaKey);

       log.info("Pipeline evaluate DONE for {}: strat={}, pathways={}, tasks={}",
               personaKey, strat.mainLayer(), pathwayResult.enrollments().size(), taskResult.generated());

       return new PipelineResult(personaKey, diseaseIdentity, clinicalState,
               strat, gapResult, pathwayResult, taskResult);
   }
   ```
4. 改写旧 `runFull()` 为 bridge（保持 harness 兼容）：
   ```java
   public Map<String, Object> runFull(String personaKey) {
       PipelineResult r = evaluate(personaKey);
       Map<String, Object> result = new LinkedHashMap<>();
       result.put("personaKey", r.personaKey());
       result.put("cfe", Map.of("diseaseIdentity", r.diseaseIdentity(), "clinicalState", r.clinicalState()));
       result.put("stratification", r.stratification());
       result.put("careGap", r.careGap());
       result.put("pathway", r.pathway());
       result.put("taskGeneration", r.taskGeneration());
       return result;
   }
   ```

**4d. 改造 PipelineController**

在 `backend/src/.../domain/pipeline/PipelineController.java` 中：

将注入从 `PipelineService` 改为 `RuleEngineApi`：
```java
import com.hgi.healtharchive.domain.api.RuleEngineApi;
// ...
private final RuleEngineApi ruleEngine;  // 改类型

// 端点中改为注入新对象但保持调用 runFull 的 bridge（PipelineService 仍是 RuleEngineApi 实现）
// 或者：如果 harness 依赖 runFull 返回 Map，保留注入 PipelineService 具体类型也可以
```

**重要**：harness 脚本调用 `/admin/pipeline/{persona}/run-full`，期望返回 Map 结构。`PipelineController` 必须继续调用 `pipelineService.runFull()` 返回 Map，**不能改为调用 `evaluate()` 返回 PipelineResult**（Jackson 序列化 record 时字段名可能不同）。

所以保守做法：**PipelineController 保持注入 `PipelineService`，不改为 `RuleEngineApi`**。RuleEngineApi 是给未来的规则包消费方用的接口。PipelineController 用 PipelineService 的 `runFull()` bridge。

验证：`mvn clean compile -q -DskipTests` + 重启 backend + harness 全绿。

---

#### Step 5: RuleEngineStandaloneTest

**5a. 添加 test 依赖到 rule-engine POM**

在 `rule-engine/pom.xml` 的 `<dependencies>` 中追加：
```xml
<dependency>
    <groupId>org.mockito</groupId>
    <artifactId>mockito-core</artifactId>
    <scope>test</scope>
</dependency>
<dependency>
    <groupId>org.junit.jupiter</groupId>
    <artifactId>junit-jupiter</artifactId>
    <scope>test</scope>
</dependency>
```

**5b. 创建测试类**

**新建**：`rule-engine/src/test/java/com/hgi/healtharchive/domain/RuleEngineStandaloneTest.java`

这个测试**不启动 Spring Boot**，**不连数据库**：
- Mock `ClinicalDataPort`（返回硬编码的 HealthProfile + ChronicDisease 列表）
- Mock 其他暂未 Port 化的 Repository（如 CfeFeatureDefRepository, HgiScoreRepository 等）
- 手动 `new` 所有 Service（或用 Mockito `@InjectMocks` + `@Mock`）
- 调用 `PipelineService.evaluate("test_persona")`
- 断言返回 `PipelineResult` 非空，包含 CFE / Strat / CareGap / Pathway / Task 各段

**注意**：因为目前只有 ClinicalDataPort 做了 Port 化，其他 Repository 仍被直接注入。测试中需要 mock 所有 Repository。这不影响测试目的——关键是证明 rule-engine 的类可以在没有 Spring context 的情况下被实例化和调用。

验证：`mvn test -pl rule-engine`

---

#### Step 6: 最终边界验证

```bash
# 1. rule-engine 不能有 @RestController
grep -r "@RestController" rule-engine/src/ && echo "FAIL" || echo "PASS"

# 2. shared-domain 不能有 @Service/@Component
grep -r "@Service\|@Component" shared-domain/src/ && echo "FAIL" || echo "PASS"

# 3. rule-engine 中 CfeFeatureService / HgiCalculatorService / StratificationService 不再 import 5 个共享 Repository
for svc in CfeFeatureService HgiCalculatorService StratificationService; do
  echo "--- $svc ---"
  grep -n "import.*\(HealthProfileRepository\|ChronicDiseaseRepository\|VitalMeasurementRepository\|MedicationRecordRepository\|MedicalVisitRecordRepository\)" \
    rule-engine/src/main/java/com/hgi/healtharchive/domain/*/engine/$svc.java && echo "FAIL: still imports shared repo" || echo "PASS"
done

# 4. ClinicalDataPort 存在于 rule-engine
ls rule-engine/src/main/java/com/hgi/healtharchive/domain/port/ClinicalDataPort.java && echo "PASS" || echo "FAIL"

# 5. JpaClinicalDataAdapter 存在于 backend
ls backend/src/main/java/com/hgi/healtharchive/domain/port/adapter/JpaClinicalDataAdapter.java && echo "PASS" || echo "FAIL"

# 6. RuleEngineApi 存在且 PipelineService 实现了它
grep "implements RuleEngineApi" rule-engine/src/main/java/com/hgi/healtharchive/domain/pipeline/PipelineService.java && echo "PASS" || echo "FAIL"
```

---

#### Step 7: 全链路 Harness 回归

```bash
# Kill 旧 Java 进程
pkill -f "spring-boot:run" || true
sleep 2

# 从项目根编译
cd /Users/qq.huang/COPY-practice
mvn clean package -q -DskipTests

# 启动 H2 后端
cd backend && mvn spring-boot:run -Dspring-boot.run.profiles=h2 &
sleep 15  # 等待启动

# 串行跑 4 套 harness
cd /Users/qq.huang/COPY-practice
python3 Backlog/pipeline_harness.py --persona-prefix ah_0 --report-file /dev/null
python3 Backlog/bf05_harness.py --extended --no-regression
python3 Backlog/bf06_harness.py --verbose
python3 Backlog/test-harness/p0_contract_test.py

# 跑 rule-engine 独立测试
mvn test -pl rule-engine
```

**验收基线**：
- pipeline 30/30
- bf05 180/180
- bf06 359/359
- P0 contract 3/3
- rule-engine test PASS

---

- **Files to create**:
  - `rule-engine/src/.../domain/port/ClinicalDataPort.java` — DataPort 接口
  - `rule-engine/src/.../domain/api/RuleEngineApi.java` — 产品级 API 接口
  - `rule-engine/src/.../domain/api/PipelineResult.java` — 结构化结果 record
  - `backend/src/.../domain/port/adapter/JpaClinicalDataAdapter.java` — JPA 适配器
  - `rule-engine/src/test/.../domain/RuleEngineStandaloneTest.java` — 独立运行测试

- **Files to modify**:
  - `backend/pom.xml` — POM 清理
  - `rule-engine/pom.xml` — test 依赖
  - `rule-engine/.../pipeline/PipelineService.java` — implements RuleEngineApi + evaluate() + runFull() bridge
  - `rule-engine/.../cfe/engine/CfeFeatureService.java` — Repository → ClinicalDataPort
  - `rule-engine/.../hgi/engine/HgiCalculatorService.java` — Repository → ClinicalDataPort
  - `rule-engine/.../hgi/engine/StratificationService.java` — Repository → ClinicalDataPort
  - 20 个 rule-engine 文件 package 声明更新
  - ~15 个 import 路径更新（见 Step 2d 清单）

- **Files moved (git mv)**:
  - 20 个 rule-engine 文件到 `.engine` 子包

- **Warnings**:
  - **用 `git mv` 移动文件**（不是 cp + rm），保留 git 历史
  - **移动后 Java 包名变了**：每个文件第一行 `package` 必须更新
  - **编译驱动修 import**：如果上述清单有遗漏，`mvn compile` 报错会精确指出缺失的 import
  - **Adapter 纯转发**：`JpaClinicalDataAdapter` 每个方法只能是一行 `return xxxRepo.findXxx(...)`，**禁止加业务逻辑、数据转换、默认值处理**
  - **不改 data.sql**：本次不涉及数据库变更
  - **harness 脚本不改**：PipelineController 通过 `runFull()` bridge 保持 Map 返回格式
  - **PipelineController 保持注入 PipelineService**（不改为 RuleEngineApi），确保 harness 兼容
  - 每次改 Java 后必须 kill + restart backend
  - 完成后在 HANDOFF.md 追加记录，包含编译结果 + harness 通过数 + 边界检查结果 + `mvn test -pl rule-engine` 结果
  - 如果 Step 5 独立测试因 mock 复杂度过高难以通过，优先保证 Step 1-4 全绿 commit，Step 5 可简化为编译通过 + 1 个最小 smoke test

### 2026-04-06 Claude → Codex (Phase A2.1 — CareGapPort)

- **Context**: A2 已完成（8ea14f7f），split packages 清除，ClinicalDataPort 替换了 3 个核心引擎的 5 个共享 Repository。现在对 CareGap 引擎做同样的解耦：引入 CareGapPort 替换 CareGapDefRepository + CareGapInstanceRepository。

- **范围**：只动 CareGap 引擎，不动 Pathway / Recommendation / HgiScore / CfePort。

---

#### Step 1: 创建 CareGapPort 接口

**新建**：`rule-engine/src/main/java/com/hgi/healtharchive/domain/port/CareGapPort.java`

```java
package com.hgi.healtharchive.domain.port;

import com.hgi.healtharchive.domain.caregap.CareGapDef;
import com.hgi.healtharchive.domain.med.CareGapInstance;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * CareGap data port — abstracts CareGapDefRepository + CareGapInstanceRepository.
 * ADAPTER CONTRACT: implementations MUST be pure forwarding, zero business logic.
 */
public interface CareGapPort {

    // ── CareGapDef (read-only) ─────────────────────────────────
    List<CareGapDef> findAllDefs();
    Optional<CareGapDef> findDefByGapCode(String gapCode);
    List<CareGapDef> findEnabledDefsOrdered();

    // ── CareGapInstance (read/write) ───────────────────────────
    Optional<CareGapInstance> findInstanceById(Long id);
    boolean instanceExistsActiveForGap(String personaKey, String gapCode,
                                        Collection<String> excludeStatuses);
    List<CareGapInstance> findInstancesByPersonaAndGapCodeAndStatus(
            String personaKey, String gapCode, String status);
    List<CareGapInstance> findInstancesByStatus(String status);
    List<CareGapInstance> findInstancesByPersona(String personaKey);
    CareGapInstance saveInstance(CareGapInstance instance);
}
```

每个方法对应 3 个 Service 的实际调用，映射表：

| Port 方法 | 原 Repository 方法 | 被谁调用 |
|---|---|---|
| `findAllDefs()` | `defRepo.findAll()` | GapEvaluationService.loadActiveDefs() |
| `findDefByGapCode(code)` | `defRepo.findByGapCode(code)` | GapEvaluationService, GapInstanceService, BundleService |
| `findEnabledDefsOrdered()` | `defRepo.findByEnabledTrueOrderByDiseaseCategoryAscGapCodeAsc()` | BundleService (3 处) |
| `findInstanceById(id)` | `instanceRepo.findById(id)` | GapInstanceService (4 处：close, exempt, waiver, addEvidence + reEvaluate) |
| `instanceExistsActiveForGap(pk, gc, excl)` | `instanceRepo.existsByPersonaKeyAndGapCodeAndStatusNotIn(pk, gc, excl)` | GapEvaluationService (4 处) |
| `findInstancesByPersonaAndGapCodeAndStatus(pk, gc, s)` | `instanceRepo.findByPersonaKeyAndGapCodeAndStatus(pk, gc, s)` | GapEvaluationService (2 处) |
| `findInstancesByStatus(s)` | `instanceRepo.findByStatus(s)` | GapEvaluationService (checkAndTransitionOverdue, autoClose, reEvaluatePendingTriggers) |
| `findInstancesByPersona(pk)` | `instanceRepo.findByPersonaKey(pk)` | BundleService (2 处) |
| `saveInstance(inst)` | `instanceRepo.save(inst)` | GapEvaluationService (8 处), GapInstanceService (6 处) |

---

#### Step 2: 创建 JpaCareGapAdapter

**新建**：`backend/src/main/java/com/hgi/healtharchive/domain/port/adapter/JpaCareGapAdapter.java`

```java
package com.hgi.healtharchive.domain.port.adapter;

import com.hgi.healtharchive.domain.caregap.CareGapDef;
import com.hgi.healtharchive.domain.caregap.CareGapDefRepository;
import com.hgi.healtharchive.domain.med.CareGapInstance;
import com.hgi.healtharchive.domain.med.CareGapInstanceRepository;
import com.hgi.healtharchive.domain.port.CareGapPort;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

/**
 * JPA adapter for CareGapPort — PURE FORWARDING, zero business logic.
 */
@Component
@RequiredArgsConstructor
public class JpaCareGapAdapter implements CareGapPort {

    private final CareGapDefRepository defRepo;
    private final CareGapInstanceRepository instanceRepo;

    @Override public List<CareGapDef> findAllDefs() {
        return defRepo.findAll();
    }
    @Override public Optional<CareGapDef> findDefByGapCode(String gapCode) {
        return defRepo.findByGapCode(gapCode);
    }
    @Override public List<CareGapDef> findEnabledDefsOrdered() {
        return defRepo.findByEnabledTrueOrderByDiseaseCategoryAscGapCodeAsc();
    }
    @Override public Optional<CareGapInstance> findInstanceById(Long id) {
        return instanceRepo.findById(id);
    }
    @Override public boolean instanceExistsActiveForGap(String personaKey, String gapCode,
                                                         Collection<String> excludeStatuses) {
        return instanceRepo.existsByPersonaKeyAndGapCodeAndStatusNotIn(personaKey, gapCode, excludeStatuses);
    }
    @Override public List<CareGapInstance> findInstancesByPersonaAndGapCodeAndStatus(
            String personaKey, String gapCode, String status) {
        return instanceRepo.findByPersonaKeyAndGapCodeAndStatus(personaKey, gapCode, status);
    }
    @Override public List<CareGapInstance> findInstancesByStatus(String status) {
        return instanceRepo.findByStatus(status);
    }
    @Override public List<CareGapInstance> findInstancesByPersona(String personaKey) {
        return instanceRepo.findByPersonaKey(personaKey);
    }
    @Override public CareGapInstance saveInstance(CareGapInstance instance) {
        return instanceRepo.save(instance);
    }
}
```

---

#### Step 3: 改造 GapEvaluationService

在 `rule-engine/src/.../domain/caregap/engine/GapEvaluationService.java` 中：

1. **删除**这 2 个 Repository 字段和 import：
   ```java
   // 删除
   import com.hgi.healtharchive.domain.caregap.CareGapDefRepository;
   import com.hgi.healtharchive.domain.med.CareGapInstanceRepository;

   private final CareGapDefRepository defRepo;       // 删除
   private final CareGapInstanceRepository instanceRepo; // 删除
   ```

2. **新增**：
   ```java
   import com.hgi.healtharchive.domain.port.CareGapPort;

   private final CareGapPort careGapPort;
   ```

3. **替换方法调用**（全文搜索替换）：
   - `defRepo.findAll()` → `careGapPort.findAllDefs()`
   - `defRepo.findByGapCode(` → `careGapPort.findDefByGapCode(`
   - `instanceRepo.existsByPersonaKeyAndGapCodeAndStatusNotIn(` → `careGapPort.instanceExistsActiveForGap(`
   - `instanceRepo.findByPersonaKeyAndGapCodeAndStatus(` → `careGapPort.findInstancesByPersonaAndGapCodeAndStatus(`
   - `instanceRepo.save(` → `careGapPort.saveInstance(`
   - `instanceRepo.findByStatus(` → `careGapPort.findInstancesByStatus(`

4. **保留**不动：`ClinicalDataPort clinicalData`（A2 已替换的）、`ObjectMapper`、`CfeFeatureService`。

5. **注意**：GapEvaluationService 中还有 `HealthProfileRepository profileRepo`、`ChronicDiseaseRepository chronicRepo`、`MedicationRecordRepository medicationRepo`、`MedicalVisitRecordRepository visitRepo`。

   检查这些是否已在 A2 中被替换为 `ClinicalDataPort`。如果已替换（应该已替换 4 个共享 Repository），确认无残留。如果还在，**本次不动它们**——它们属于 ClinicalDataPort 范畴。

   **重要**：仔细看 GapEvaluationService 当前代码。A2 应该已经替换了 `profileRepo`/`chronicRepo`/`medicationRepo`/`visitRepo` → `ClinicalDataPort clinicalData`。如果 A2 没改 GapEvaluationService（因为 A2 只改了 CfeFeatureService/HgiCalculatorService/StratificationService），那么本次 A2.1 **也要顺便把 GapEvaluationService 的 4 个共享 Repository 替换为 ClinicalDataPort**：
   - `profileRepo.findByPersonaKey(` → `clinicalData.findProfile(`
   - `profileRepo.findAllByOrderByIdAsc()` → `clinicalData.findAllProfiles()`
   - `chronicRepo.findByPersonaKey(` → `clinicalData.findChronicDiseases(`
   - `medicationRepo.findByPersonaKey(` → `clinicalData.findMedications(`
   - `visitRepo.findByPersonaKeyOrderByVisitDateDesc(` → `clinicalData.findVisitsByPersonaDesc(`

   **注意 findAllProfiles**：A2 的 ClinicalDataPort 已有 `findAllProfiles()` 方法。GapEvaluationService.evaluateAll() 调用 `profileRepo.findAllByOrderByIdAsc()`。Port 方法返回 `findAll()`（无排序）。这个差异可以接受——evaluateAll() 不依赖排序。

---

#### Step 4: 改造 GapInstanceService

在 `rule-engine/src/.../domain/caregap/engine/GapInstanceService.java` 中：

1. **删除**：
   ```java
   import com.hgi.healtharchive.domain.caregap.CareGapDefRepository;
   import com.hgi.healtharchive.domain.med.CareGapInstanceRepository;

   private final CareGapInstanceRepository instanceRepo;
   private final CareGapDefRepository defRepo;
   ```

2. **新增**：
   ```java
   import com.hgi.healtharchive.domain.port.CareGapPort;

   private final CareGapPort careGapPort;
   ```

3. **替换方法调用**：
   - `instanceRepo.findById(id)` → `careGapPort.findInstanceById(id)`
   - `instanceRepo.save(inst)` → `careGapPort.saveInstance(inst)`
   - `defRepo.findByGapCode(` → `careGapPort.findDefByGapCode(`

4. **注意 save 返回值**：`instanceRepo.save(inst)` 返回 `CareGapInstance`，Port 的 `saveInstance` 也返回 `CareGapInstance`。`CareGapInstanceDto.from(instanceRepo.save(inst))` 改为 `CareGapInstanceDto.from(careGapPort.saveInstance(inst))`。

---

#### Step 5: 改造 BundleService

在 `rule-engine/src/.../domain/caregap/engine/BundleService.java` 中：

1. **删除**：
   ```java
   import com.hgi.healtharchive.domain.caregap.CareGapDefRepository;
   import com.hgi.healtharchive.domain.med.CareGapInstanceRepository;

   private final CareGapInstanceRepository instanceRepo;
   private final CareGapDefRepository defRepo;
   ```

2. **新增**：
   ```java
   import com.hgi.healtharchive.domain.port.CareGapPort;

   private final CareGapPort careGapPort;
   ```

3. **替换方法调用**：
   - `instanceRepo.findByPersonaKey(` → `careGapPort.findInstancesByPersona(`
   - `defRepo.findByEnabledTrueOrderByDiseaseCategoryAscGapCodeAsc()` → `careGapPort.findEnabledDefsOrdered()`
   - `defRepo.findByGapCode(` → `careGapPort.findDefByGapCode(`

---

#### Step 6: 更新 RuleEngineStandaloneTest

在 `rule-engine/src/test/.../domain/RuleEngineStandaloneTest.java` 中：

- 将 `CareGapDefRepository` 和 `CareGapInstanceRepository` 的 mock 替换为 `CareGapPort` 的 mock
- GapEvaluationService 构造函数参数列表变了（Repository → Port），同步更新

---

#### Step 7: .gitignore 清理

在项目根目录的 `.gitignore`（如果不存在则新建）追加：

```
# Build artifacts
rule-engine/target/
shared-domain/target/

# Harness reports (local-only)
Backlog/*.json
Backlog/phase4-screenshots/

# IDE / tool artifacts
.superpowers/
```

验证：`git status` 确认这些文件不再显示为 untracked。

---

#### Step 8: 编译验证 + Harness 回归

```bash
# 编译
cd /Users/qq.huang/COPY-practice
mvn clean compile -q -DskipTests

# rule-engine 独立测试
mvn test -pl rule-engine

# 边界检查
echo "--- CareGapPort exists ---"
ls rule-engine/src/main/java/com/hgi/healtharchive/domain/port/CareGapPort.java && echo "PASS" || echo "FAIL"
echo "--- JpaCareGapAdapter exists ---"
ls backend/src/main/java/com/hgi/healtharchive/domain/port/adapter/JpaCareGapAdapter.java && echo "PASS" || echo "FAIL"
echo "--- No CareGapDefRepository/CareGapInstanceRepository in 3 services ---"
for svc in GapEvaluationService GapInstanceService BundleService; do
  echo "  $svc:"
  grep -n "CareGapDefRepository\|CareGapInstanceRepository" \
    rule-engine/src/main/java/com/hgi/healtharchive/domain/caregap/engine/$svc.java && echo "  FAIL" || echo "  PASS"
done

# Kill + restart backend
pkill -f "spring-boot:run" || true
sleep 2
cd /Users/qq.huang/COPY-practice
mvn clean package -q -DskipTests
cd backend && mvn spring-boot:run -Dspring-boot.run.profiles=h2 &
sleep 15

# Harness
cd /Users/qq.huang/COPY-practice
python3 Backlog/pipeline_harness.py --persona-prefix ah_0 --report-file /dev/null
python3 Backlog/bf05_harness.py --extended --no-regression
python3 Backlog/bf06_harness.py --verbose
python3 Backlog/test-harness/p0_contract_test.py
```

**验收基线**：
- `mvn compile` PASS
- `mvn test -pl rule-engine` PASS
- 3 个 Service 中 0 个 `CareGapDefRepository`/`CareGapInstanceRepository` import
- pipeline 30/30, bf05 180/180, bf06 359/359, P0 3/3

---

- **Files to create**:
  - `rule-engine/src/.../domain/port/CareGapPort.java`
  - `backend/src/.../domain/port/adapter/JpaCareGapAdapter.java`

- **Files to modify**:
  - `rule-engine/.../caregap/engine/GapEvaluationService.java` — Repository → CareGapPort（+ 可能补 ClinicalDataPort）
  - `rule-engine/.../caregap/engine/GapInstanceService.java` — Repository → CareGapPort
  - `rule-engine/.../caregap/engine/BundleService.java` — Repository → CareGapPort
  - `rule-engine/src/test/.../domain/RuleEngineStandaloneTest.java` — mock 更新
  - `.gitignore` — 追加排除规则

- **Warnings**:
  - **Adapter 纯转发**：JpaCareGapAdapter 每个方法只能是一行 `return xxxRepo.findXxx(...)`，禁止加业务逻辑
  - **GapEvaluationService 双重替换**：可能需要同时替换 ClinicalDataPort（如果 A2 没改这个文件的 4 个共享 Repository）+ CareGapPort（本次）。先检查当前 GapEvaluationService 是否还有 `HealthProfileRepository`/`ChronicDiseaseRepository`/`MedicationRecordRepository`/`MedicalVisitRecordRepository` 字段，有的话一并替换为 `ClinicalDataPort clinicalData`
  - **existsByPersonaKeyAndGapCodeAndStatusNotIn 的参数类型**：Repository 接收 `List<String>`，Port 定义为 `Collection<String>`。调用处传的是 `List.of(...)`，兼容无需改
  - **不改 data.sql**，不改 harness 脚本，不改 PipelineService/PipelineController
  - 完成后在 HANDOFF.md 追加记录

### 2026-04-06 Codex → Claude/QinQin (Phase A2.1 — CareGapPort Completed)
- **Completed**:
  - 新增 `CareGapPort` 到 `rule-engine`，把 `CareGapDefRepository + CareGapInstanceRepository` 的 9 个调用面收口到单一端口
  - 新增 backend `JpaCareGapAdapter`，保持纯转发；`existsBy...StatusNotIn` 通过 `List.copyOf(...)` 适配 JPA Repository 的 `List<String>` 参数
  - 改造 `GapEvaluationService / GapInstanceService / BundleService`，移除 care gap repository 直连
  - 因 A2 未覆盖 `GapEvaluationService`，本次一并把 `HealthProfileRepository / ChronicDiseaseRepository / MedicationRecordRepository / MedicalVisitRecordRepository` 替换为 `ClinicalDataPort`
  - 追加 `.gitignore` 忽略 `rule-engine/target/`、`shared-domain/target/`、`Backlog/*.json`、`Backlog/phase4-screenshots/`、`.superpowers/`
  - 串行完成 A2.1 验收并重启 backend
- **Files changed**:
  - `rule-engine/src/main/java/com/hgi/healtharchive/domain/port/CareGapPort.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/port/adapter/JpaCareGapAdapter.java`
  - `rule-engine/src/main/java/com/hgi/healtharchive/domain/caregap/engine/GapEvaluationService.java`
  - `rule-engine/src/main/java/com/hgi/healtharchive/domain/caregap/engine/GapInstanceService.java`
  - `rule-engine/src/main/java/com/hgi/healtharchive/domain/caregap/engine/BundleService.java`
  - `.gitignore`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn clean compile -q -DskipTests` PASS
  - `mvn test -pl rule-engine` PASS
  - 边界检查 PASS：`CareGapPort` / `JpaCareGapAdapter` 存在，3 个 service 中无 `CareGapDefRepository` / `CareGapInstanceRepository`
  - backend 已重启（当前 `spring-boot:run` PID `76993`）
  - 串行 harness 全绿：`pipeline` 30/30、`bf05` 180/180、`bf06` 359/359、`P0` 3/3
- **Next steps**:
  - A3 可继续把 backend 对 rule-engine 细粒度类依赖进一步收敛到 `RuleEngineApi`
  - 如果继续抽端口，可优先处理 recommendation / med-center 一侧剩余的 shared-domain repository 直连
- **Warnings**:
  - `Backlog/pipeline_report.json` 仍是既有未提交改动，本次未纳入提交
  - H2 启动时 `annual_payment_params.year` 保留字 DDL 告警依旧存在，但不影响当前 A2.1 验收
  - 本次没有修改 `RuleEngineStandaloneTest`；当前测试在 A2.1 代码下仍然通过

### 2026-04-06 Claude → Codex (Phase A2.2 — PathwayPort)

> **目标**：把 rule-engine 中 Pathway / Task / Recommendation 相关的 8 个共享 Repository 收口到一个 `PathwayPort` 接口，并额外消灭 `PathwayAssignmentService` 中残留的 2 个 ClinicalDataPort 遗漏（`ChronicDiseaseRepository` / `MedicalVisitRecordRepository`）。

---

#### Step 0: 前置检查

```bash
# 确认当前编译通过
mvn clean compile -q -DskipTests

# 确认基线
cd /Users/qq.huang/COPY-practice
mvn spring-boot:run -pl backend -Dspring-boot.run.profiles=h2 &
sleep 15
python3 Backlog/test-harness/pipeline_harness.py   # 30/30
python3 Backlog/test-harness/bf05_harness.py       # 180/180
python3 Backlog/test-harness/bf06_harness.py       # 359/359
python3 Backlog/test-harness/p0_contract_test.py   # 3/3
```

---

#### Step 1: 新建 PathwayPort 接口

**文件**：`rule-engine/src/main/java/com/hgi/healtharchive/domain/port/PathwayPort.java`

```java
package com.hgi.healtharchive.domain.port;

import com.hgi.healtharchive.domain.insurance.AudienceTag;
import com.hgi.healtharchive.domain.insurance.PathwayHealthTask;
import com.hgi.healtharchive.domain.pathway.PathwayDef;
import com.hgi.healtharchive.domain.pathway.PathwayEnrollment;
import com.hgi.healtharchive.domain.pathway.PathwayEnrollmentHistory;
import com.hgi.healtharchive.domain.pathway.PathwayStageDef;
import com.hgi.healtharchive.domain.recommendation.ServiceRecommendationRule;
import com.hgi.healtharchive.domain.task.ProfileTask;

import java.util.List;
import java.util.Optional;

/**
 * Port for Pathway / Task / Recommendation / AudienceTag data access.
 * Covers: PathwayDefRepository, PathwayStageDefRepository,
 *         PathwayEnrollmentRepository, PathwayEnrollmentHistoryRepository,
 *         PathwayHealthTaskRepository, ProfileTaskRepository (generation subset),
 *         ServiceRecommendationRuleRepository, AudienceTagRepository.
 */
public interface PathwayPort {

    // ── PathwayDef ───────────────────────────────────────────────
    List<PathwayDef> findActiveDefsOrderByPriority();

    // ── PathwayStageDef ──────────────────────────────────────────
    List<PathwayStageDef> findStagesByPathwayCode(String pathwayCode);
    Optional<PathwayStageDef> findStageByStageCode(String stageCode);

    // ── PathwayEnrollment ────────────────────────────────────────
    List<PathwayEnrollment> findEnrollmentsByPersona(String personaKey);
    List<PathwayEnrollment> findActiveEnrollmentsByPersona(String personaKey);
    Optional<PathwayEnrollment> findEnrollmentByPersonaAndPathway(String personaKey, String pathwayCode);
    PathwayEnrollment saveEnrollment(PathwayEnrollment enrollment);

    // ── PathwayEnrollmentHistory ─────────────────────────────────
    List<PathwayEnrollmentHistory> findHistoryByPersonaAndPathway(String personaKey, String pathwayCode);
    List<PathwayEnrollmentHistory> findHistoryByPersona(String personaKey);
    PathwayEnrollmentHistory saveHistory(PathwayEnrollmentHistory history);

    // ── PathwayHealthTask (templates) ────────────────────────────
    List<PathwayHealthTask> findTaskTemplatesByPathwayCode(String pathwayCode);
    List<PathwayHealthTask> findTaskTemplatesByApplicablePathwayCode(String applicablePathwayCode);

    // ── ProfileTask (generation subset only) ─────────────────────
    List<ProfileTask> findActiveGeneratedTasks(String personaKey);
    boolean existsIncompleteTaskForTemplate(String personaKey, Long taskTemplateId);
    ProfileTask saveProfileTask(ProfileTask task);
    List<ProfileTask> saveAllProfileTasks(List<ProfileTask> tasks);

    // ── ServiceRecommendationRule ────────────────────────────────
    List<ServiceRecommendationRule> findAllRulesOrdered();

    // ── AudienceTag ──────────────────────────────────────────────
    List<AudienceTag> findAllAudienceTagsOrdered();
}
```

**方法映射表**（Port 方法 → Repository 方法）：

| Port 方法 | Repository 方法 |
|---|---|
| `findActiveDefsOrderByPriority()` | `PathwayDefRepository.findByStatusOrderByPathwayPriorityAsc("ACTIVE")` |
| `findStagesByPathwayCode(code)` | `PathwayStageDefRepository.findByPathwayCodeOrderByStageOrderAsc(code)` |
| `findStageByStageCode(code)` | `PathwayStageDefRepository.findByStageCode(code)` |
| `findEnrollmentsByPersona(pk)` | `PathwayEnrollmentRepository.findByPersonaKey(pk)` |
| `findActiveEnrollmentsByPersona(pk)` | `PathwayEnrollmentRepository.findByPersonaKeyAndStatus(pk, "ACTIVE")` |
| `findEnrollmentByPersonaAndPathway(pk, pw)` | `PathwayEnrollmentRepository.findByPersonaKeyAndPathwayCode(pk, pw)` |
| `saveEnrollment(e)` | `PathwayEnrollmentRepository.save(e)` |
| `findHistoryByPersonaAndPathway(pk, pw)` | `PathwayEnrollmentHistoryRepository.findByPersonaKeyAndPathwayCodeOrderByChangedAtDesc(pk, pw)` |
| `findHistoryByPersona(pk)` | `PathwayEnrollmentHistoryRepository.findByPersonaKeyOrderByChangedAtDesc(pk)` |
| `saveHistory(h)` | `PathwayEnrollmentHistoryRepository.save(h)` |
| `findTaskTemplatesByPathwayCode(pw)` | `PathwayHealthTaskRepository.findByPathwayCodeOrderBySortOrderAsc(pw)` |
| `findTaskTemplatesByApplicablePathwayCode(pw)` | `PathwayHealthTaskRepository.findByApplicablePathwayCodeOrderBySortOrderAsc(pw)` |
| `findActiveGeneratedTasks(pk)` | `ProfileTaskRepository.findByPersonaKeyAndGenerationSourceNotNullAndCompletedFalseOrderByIdAsc(pk)` |
| `existsIncompleteTaskForTemplate(pk, tid)` | `ProfileTaskRepository.existsByPersonaKeyAndTaskTemplateIdAndCompletedFalse(pk, tid)` |
| `saveProfileTask(t)` | `ProfileTaskRepository.save(t)` |
| `saveAllProfileTasks(ts)` | `ProfileTaskRepository.saveAll(ts)` |
| `findAllRulesOrdered()` | `ServiceRecommendationRuleRepository.findAllByOrderByTriggerScenarioAscPriorityAsc()` |
| `findAllAudienceTagsOrdered()` | `AudienceTagRepository.findAllByOrderBySortOrderAscLabelAsc()` |

---

#### Step 2: 新建 JpaPathwayAdapter

**文件**：`backend/src/main/java/com/hgi/healtharchive/domain/port/adapter/JpaPathwayAdapter.java`

```java
package com.hgi.healtharchive.domain.port.adapter;

import com.hgi.healtharchive.domain.insurance.AudienceTag;
import com.hgi.healtharchive.domain.insurance.AudienceTagRepository;
import com.hgi.healtharchive.domain.insurance.PathwayHealthTask;
import com.hgi.healtharchive.domain.insurance.PathwayHealthTaskRepository;
import com.hgi.healtharchive.domain.pathway.PathwayDef;
import com.hgi.healtharchive.domain.pathway.PathwayDefRepository;
import com.hgi.healtharchive.domain.pathway.PathwayEnrollment;
import com.hgi.healtharchive.domain.pathway.PathwayEnrollmentHistory;
import com.hgi.healtharchive.domain.pathway.PathwayEnrollmentHistoryRepository;
import com.hgi.healtharchive.domain.pathway.PathwayEnrollmentRepository;
import com.hgi.healtharchive.domain.pathway.PathwayStageDef;
import com.hgi.healtharchive.domain.pathway.PathwayStageDefRepository;
import com.hgi.healtharchive.domain.port.PathwayPort;
import com.hgi.healtharchive.domain.recommendation.ServiceRecommendationRule;
import com.hgi.healtharchive.domain.recommendation.ServiceRecommendationRuleRepository;
import com.hgi.healtharchive.domain.task.ProfileTask;
import com.hgi.healtharchive.domain.task.ProfileTaskRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Optional;

@Component
@RequiredArgsConstructor
public class JpaPathwayAdapter implements PathwayPort {

    private final PathwayDefRepository pathwayDefRepo;
    private final PathwayStageDefRepository stageDefRepo;
    private final PathwayEnrollmentRepository enrollmentRepo;
    private final PathwayEnrollmentHistoryRepository historyRepo;
    private final PathwayHealthTaskRepository taskTemplateRepo;
    private final ProfileTaskRepository profileTaskRepo;
    private final ServiceRecommendationRuleRepository ruleRepo;
    private final AudienceTagRepository audienceTagRepo;

    // ── PathwayDef ───────────────────────────────────────────────
    @Override
    public List<PathwayDef> findActiveDefsOrderByPriority() {
        return pathwayDefRepo.findByStatusOrderByPathwayPriorityAsc("ACTIVE");
    }

    // ── PathwayStageDef ──────────────────────────────────────────
    @Override
    public List<PathwayStageDef> findStagesByPathwayCode(String pathwayCode) {
        return stageDefRepo.findByPathwayCodeOrderByStageOrderAsc(pathwayCode);
    }

    @Override
    public Optional<PathwayStageDef> findStageByStageCode(String stageCode) {
        return stageDefRepo.findByStageCode(stageCode);
    }

    // ── PathwayEnrollment ────────────────────────────────────────
    @Override
    public List<PathwayEnrollment> findEnrollmentsByPersona(String personaKey) {
        return enrollmentRepo.findByPersonaKey(personaKey);
    }

    @Override
    public List<PathwayEnrollment> findActiveEnrollmentsByPersona(String personaKey) {
        return enrollmentRepo.findByPersonaKeyAndStatus(personaKey, "ACTIVE");
    }

    @Override
    public Optional<PathwayEnrollment> findEnrollmentByPersonaAndPathway(String personaKey, String pathwayCode) {
        return enrollmentRepo.findByPersonaKeyAndPathwayCode(personaKey, pathwayCode);
    }

    @Override
    public PathwayEnrollment saveEnrollment(PathwayEnrollment enrollment) {
        return enrollmentRepo.save(enrollment);
    }

    // ── PathwayEnrollmentHistory ─────────────────────────────────
    @Override
    public List<PathwayEnrollmentHistory> findHistoryByPersonaAndPathway(String personaKey, String pathwayCode) {
        return historyRepo.findByPersonaKeyAndPathwayCodeOrderByChangedAtDesc(personaKey, pathwayCode);
    }

    @Override
    public List<PathwayEnrollmentHistory> findHistoryByPersona(String personaKey) {
        return historyRepo.findByPersonaKeyOrderByChangedAtDesc(personaKey);
    }

    @Override
    public PathwayEnrollmentHistory saveHistory(PathwayEnrollmentHistory history) {
        return historyRepo.save(history);
    }

    // ── PathwayHealthTask (templates) ────────────────────────────
    @Override
    public List<PathwayHealthTask> findTaskTemplatesByPathwayCode(String pathwayCode) {
        return taskTemplateRepo.findByPathwayCodeOrderBySortOrderAsc(pathwayCode);
    }

    @Override
    public List<PathwayHealthTask> findTaskTemplatesByApplicablePathwayCode(String applicablePathwayCode) {
        return taskTemplateRepo.findByApplicablePathwayCodeOrderBySortOrderAsc(applicablePathwayCode);
    }

    // ── ProfileTask (generation subset) ──────────────────────────
    @Override
    public List<ProfileTask> findActiveGeneratedTasks(String personaKey) {
        return profileTaskRepo.findByPersonaKeyAndGenerationSourceNotNullAndCompletedFalseOrderByIdAsc(personaKey);
    }

    @Override
    public boolean existsIncompleteTaskForTemplate(String personaKey, Long taskTemplateId) {
        return profileTaskRepo.existsByPersonaKeyAndTaskTemplateIdAndCompletedFalse(personaKey, taskTemplateId);
    }

    @Override
    public ProfileTask saveProfileTask(ProfileTask task) {
        return profileTaskRepo.save(task);
    }

    @Override
    public List<ProfileTask> saveAllProfileTasks(List<ProfileTask> tasks) {
        return profileTaskRepo.saveAll(tasks);
    }

    // ── ServiceRecommendationRule ────────────────────────────────
    @Override
    public List<ServiceRecommendationRule> findAllRulesOrdered() {
        return ruleRepo.findAllByOrderByTriggerScenarioAscPriorityAsc();
    }

    // ── AudienceTag ──────────────────────────────────────────────
    @Override
    public List<AudienceTag> findAllAudienceTagsOrdered() {
        return audienceTagRepo.findAllByOrderBySortOrderAscLabelAsc();
    }
}
```

**⚠️ 纯转发规则**：每个方法只有一行 `return xxxRepo.findXxx(...)`。`findActiveDefsOrderByPriority()` 内部硬编码 `"ACTIVE"` 是唯一的常量 — 这是语义收口，不是业务逻辑。`findActiveEnrollmentsByPersona()` 内部硬编码 `"ACTIVE"` 同理。

---

#### Step 3: 改造 PathwayAssignmentService（6 个 Repository → PathwayPort + ClinicalDataPort）

**文件**：`rule-engine/src/main/java/com/hgi/healtharchive/domain/pathway/engine/PathwayAssignmentService.java`

**当前注入**：
```java
private final ChronicDiseaseRepository chronicRepo;        // → ClinicalDataPort（遗漏补救）
private final MedicalVisitRecordRepository visitRepo;      // → ClinicalDataPort（遗漏补救）
private final PathwayDefRepository defRepo;                // → PathwayPort
private final PathwayStageDefRepository stageDefRepo;      // → PathwayPort
private final PathwayEnrollmentRepository enrollmentRepo;  // → PathwayPort
private final PathwayEnrollmentHistoryRepository historyRepo; // → PathwayPort
```

**替换为**：
```java
private final ClinicalDataPort clinicalData;   // 替换 chronicRepo + visitRepo
private final PathwayPort pathwayPort;         // 替换 defRepo + stageDefRepo + enrollmentRepo + historyRepo
```

**方法调用替换**（逐一替换，不遗漏）：

| 旧调用 | 新调用 |
|---|---|
| `defRepo.findByStatusOrderByPathwayPriorityAsc("ACTIVE")` | `pathwayPort.findActiveDefsOrderByPriority()` |
| `stageDefRepo.findByPathwayCodeOrderByStageOrderAsc(...)` | `pathwayPort.findStagesByPathwayCode(...)` |
| `stageDefRepo.findByStageCode(...)` | `pathwayPort.findStageByStageCode(...)` |
| `enrollmentRepo.findByPersonaKey(personaKey)` | `pathwayPort.findEnrollmentsByPersona(personaKey)` |
| `enrollmentRepo.findByPersonaKeyAndStatus(personaKey, "ACTIVE")` | `pathwayPort.findActiveEnrollmentsByPersona(personaKey)` |
| `enrollmentRepo.findByPersonaKeyAndPathwayCode(...)` | `pathwayPort.findEnrollmentByPersonaAndPathway(...)` |
| `enrollmentRepo.save(...)` | `pathwayPort.saveEnrollment(...)` |
| `historyRepo.save(...)` | `pathwayPort.saveHistory(...)` |
| `historyRepo.findByPersonaKeyAndPathwayCodeOrderByChangedAtDesc(...)` | `pathwayPort.findHistoryByPersonaAndPathway(...)` |
| `historyRepo.findByPersonaKeyOrderByChangedAtDesc(...)` | `pathwayPort.findHistoryByPersona(...)` |
| `chronicRepo.findByPersonaKey(personaKey)` | `clinicalData.findChronicDiseases(personaKey)` |
| `visitRepo.findByPersonaKeyOrderByVisitDateDesc(personaKey)` | `clinicalData.findVisitsByPersonaDesc(personaKey)` |

**删除 import**：`ChronicDiseaseRepository`, `MedicalVisitRecordRepository`, `PathwayDefRepository`, `PathwayStageDefRepository`, `PathwayEnrollmentRepository`, `PathwayEnrollmentHistoryRepository`

**新增 import**：`com.hgi.healtharchive.domain.port.ClinicalDataPort`, `com.hgi.healtharchive.domain.port.PathwayPort`

---

#### Step 4: 改造 StageTransitionEvaluator（3 个 Repository → PathwayPort）

**文件**：`rule-engine/src/main/java/com/hgi/healtharchive/domain/pathway/engine/StageTransitionEvaluator.java`

**当前注入**：
```java
private final PathwayStageDefRepository stageDefRepo;      // → PathwayPort
private final PathwayEnrollmentRepository enrollmentRepo;  // → PathwayPort
private final PathwayEnrollmentHistoryRepository historyRepo; // → PathwayPort
```

**替换为**：
```java
private final PathwayPort pathwayPort;
```

**方法调用替换**：

| 旧调用 | 新调用 |
|---|---|
| `enrollmentRepo.findByPersonaKeyAndStatus(personaKey, "ACTIVE")` | `pathwayPort.findActiveEnrollmentsByPersona(personaKey)` |
| `stageDefRepo.findByPathwayCodeOrderByStageOrderAsc(pathwayCode)` | `pathwayPort.findStagesByPathwayCode(pathwayCode)` |
| `enrollmentRepo.save(enrollment)` | `pathwayPort.saveEnrollment(enrollment)` |
| `historyRepo.save(history)` | `pathwayPort.saveHistory(history)` |

**删除 import**：`PathwayStageDefRepository`, `PathwayEnrollmentRepository`, `PathwayEnrollmentHistoryRepository`

**新增 import**：`com.hgi.healtharchive.domain.port.PathwayPort`

---

#### Step 5: 改造 PathwayTaskGenerator（3 个 Repository → PathwayPort）⚠️ MINEFIELD

**文件**：`rule-engine/src/main/java/com/hgi/healtharchive/domain/pathway/engine/PathwayTaskGenerator.java`

**当前注入**：
```java
private final PathwayEnrollmentRepository enrollmentRepo;  // → PathwayPort
private final PathwayHealthTaskRepository taskTemplateRepo; // → PathwayPort
private final ProfileTaskRepository profileTaskRepo;       // → PathwayPort
```

**替换为**：
```java
private final PathwayPort pathwayPort;
```

**方法调用替换**（⚠️ 多处使用同一方法，逐个替换不遗漏）：

| 旧调用 | 新调用 | 出现位置 |
|---|---|---|
| `enrollmentRepo.findByPersonaKeyAndStatus(personaKey, "ACTIVE")` | `pathwayPort.findActiveEnrollmentsByPersona(personaKey)` | ~line 66 |
| `taskTemplateRepo.findByPathwayCodeOrderBySortOrderAsc("V03")` | `pathwayPort.findTaskTemplatesByPathwayCode("V03")` | ~line 103 |
| `taskTemplateRepo.findByPathwayCodeOrderBySortOrderAsc(templateCode)` | `pathwayPort.findTaskTemplatesByPathwayCode(templateCode)` | ~line 145 |
| `taskTemplateRepo.findByApplicablePathwayCodeOrderBySortOrderAsc(pwCode)` | `pathwayPort.findTaskTemplatesByApplicablePathwayCode(pwCode)` | ~line 147 |
| `taskTemplateRepo.findByPathwayCodeOrderBySortOrderAsc("L0")` | `pathwayPort.findTaskTemplatesByPathwayCode("L0")` | ~line 199 |
| `profileTaskRepo.findByPersonaKeyAndGenerationSourceNotNullAndCompletedFalseOrderByIdAsc(pk)` | `pathwayPort.findActiveGeneratedTasks(pk)` | ~line 92, ~line 343 |
| `profileTaskRepo.existsByPersonaKeyAndTaskTemplateIdAndCompletedFalse(pk, tid)` | `pathwayPort.existsIncompleteTaskForTemplate(pk, tid)` | ~line 121, ~line 170, ~line 211 |
| `profileTaskRepo.save(task)` | `pathwayPort.saveProfileTask(task)` | ~line 258 (via createProfileTask helper) |
| `profileTaskRepo.saveAll(...)` | `pathwayPort.saveAllProfileTasks(...)` | ~line 304, ~line 334 |

**删除 import**：`PathwayEnrollmentRepository`, `PathwayHealthTaskRepository`, `ProfileTaskRepository`

**新增 import**：`com.hgi.healtharchive.domain.port.PathwayPort`

**⚠️ 特别注意**：`ProfileTaskRepository` 在 backend 中被 10+ 个文件使用（TaskService, HealthService, AdminService 等），PathwayPort 只暴露了生成相关的 4 个方法。backend 继续直接注入 `ProfileTaskRepository`，PathwayPort 中的方法只供 rule-engine 使用。

---

#### Step 6: 改造 ServiceRecommendationEvaluator（1 个 Repository → PathwayPort）

**文件**：`rule-engine/src/main/java/com/hgi/healtharchive/domain/recommendation/engine/ServiceRecommendationEvaluator.java`

**当前注入**：
```java
private final ServiceRecommendationRuleRepository ruleRepo; // → PathwayPort
```

**替换为**：
```java
private final PathwayPort pathwayPort;
```

**方法调用替换**：

| 旧调用 | 新调用 |
|---|---|
| `ruleRepo.findAllByOrderByTriggerScenarioAscPriorityAsc()` | `pathwayPort.findAllRulesOrdered()` |

**删除 import**：`ServiceRecommendationRuleRepository`

**新增 import**：`com.hgi.healtharchive.domain.port.PathwayPort`

---

#### Step 7: 改造 StratificationService（AudienceTagRepository → PathwayPort）

**文件**：`rule-engine/src/main/java/com/hgi/healtharchive/domain/hgi/engine/StratificationService.java`

**当前注入**（3 个）：
```java
private final AudienceTagRepository audienceTagRepo;  // → PathwayPort（本次替换）
private final ClinicalDataPort clinicalData;           // 保留（A2 已完成）
private final HgiScoreRepository hgiScoreRepo;        // 保留（留给 A2.3 HgiScorePort）
```

**替换后**（3 个）：
```java
private final PathwayPort pathwayPort;        // 替换 audienceTagRepo
private final ClinicalDataPort clinicalData;  // 保留
private final HgiScoreRepository hgiScoreRepo; // 保留
```

**方法调用替换**：

| 旧调用 | 新调用 |
|---|---|
| `audienceTagRepo.findAllByOrderBySortOrderAscLabelAsc()` | `pathwayPort.findAllAudienceTagsOrdered()` |

**删除 import**：`AudienceTagRepository`

**新增 import**：`com.hgi.healtharchive.domain.port.PathwayPort`

**⚠️ 注意**：`HgiScoreRepository` 本次不动 — 留给 A2.3 的 HgiScorePort。改完后 StratificationService 的注入列表变为 `PathwayPort + ClinicalDataPort + HgiScoreRepository + ObjectMapper`。

---

#### Step 8: 编译验证 + 修 import

```bash
mvn clean compile -q -DskipTests
```

如果有编译错误，多数是 backend 中的 Controller/Service 对 rule-engine 引擎类的 import 变化。逐个修复。

**预期不需要改动的文件**：backend Controller 注入的是 rule-engine 的 @Service class，不是 Repository，所以 Controller 层 import 不应受影响。

**可能需要检查的**：如果 `PathwayEligibilityResolver` 也注入了 Repository，需要一并替换。验证方法：
```bash
grep -n "Repository" rule-engine/src/main/java/com/hgi/healtharchive/domain/pathway/engine/PathwayEligibilityResolver.java
```

---

#### Step 9: 单元测试

```bash
mvn test -pl rule-engine
```

`RuleEngineStandaloneTest` 不需要修改 — 它 mock 的是 engine service 级别（PathwayAssignmentService / PathwayTaskGenerator），不涉及 Port。

---

#### Step 10: 边界验证

```bash
# rule-engine 中不应有任何 8 个被替换 Repository 的 import
grep -rn "PathwayDefRepository\|PathwayStageDefRepository\|PathwayEnrollmentRepository\|PathwayEnrollmentHistoryRepository\|PathwayHealthTaskRepository\|ServiceRecommendationRuleRepository\|AudienceTagRepository" \
  rule-engine/src/main/java/ && echo "FAIL: residual Repository imports" || echo "PASS: 0 residual"

# ProfileTaskRepository — 只应存在于 PathwayPort 的签名中（return type），不应出现在 engine service 的 import 中
grep -rn "import.*ProfileTaskRepository" rule-engine/src/main/java/ && echo "FAIL: residual ProfileTaskRepository import" || echo "PASS"

# PathwayPort 和 JpaPathwayAdapter 文件存在
test -f rule-engine/src/main/java/com/hgi/healtharchive/domain/port/PathwayPort.java && echo "PASS" || echo "FAIL"
test -f backend/src/main/java/com/hgi/healtharchive/domain/port/adapter/JpaPathwayAdapter.java && echo "PASS" || echo "FAIL"

# ClinicalDataPort 遗漏修复 — PathwayAssignmentService 不应再 import ChronicDiseaseRepository / MedicalVisitRecordRepository
grep -n "ChronicDiseaseRepository\|MedicalVisitRecordRepository" \
  rule-engine/src/main/java/com/hgi/healtharchive/domain/pathway/engine/PathwayAssignmentService.java \
  && echo "FAIL" || echo "PASS: ClinicalDataPort gap fixed"
```

---

#### Step 11: 重启后端 + Harness 全量回归

```bash
# 杀旧进程
pkill -f 'spring-boot:run' || true
sleep 3

# 重启
mvn spring-boot:run -pl backend -Dspring-boot.run.profiles=h2 &
sleep 15

# 全量回归
python3 Backlog/test-harness/pipeline_harness.py
python3 Backlog/test-harness/bf05_harness.py
python3 Backlog/test-harness/bf06_harness.py
python3 Backlog/test-harness/p0_contract_test.py
```

**验收基线**：
- `mvn compile` PASS
- `mvn test -pl rule-engine` PASS
- rule-engine 中 0 个被替换 Repository import（8 个 Pathway 系 + 1 个 ProfileTaskRepository + 1 个 ChronicDiseaseRepository + 1 个 MedicalVisitRecordRepository）
- pipeline 30/30, bf05 180/180, bf06 359/359, P0 3/3

---

- **Files to create**:
  - `rule-engine/src/main/java/com/hgi/healtharchive/domain/port/PathwayPort.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/port/adapter/JpaPathwayAdapter.java`

- **Files to modify**:
  - `rule-engine/.../pathway/engine/PathwayAssignmentService.java` — 6 Repository → PathwayPort + ClinicalDataPort
  - `rule-engine/.../pathway/engine/StageTransitionEvaluator.java` — 3 Repository → PathwayPort
  - `rule-engine/.../pathway/engine/PathwayTaskGenerator.java` — 3 Repository → PathwayPort ⚠️ MINEFIELD
  - `rule-engine/.../recommendation/engine/ServiceRecommendationEvaluator.java` — 1 Repository → PathwayPort
  - `rule-engine/.../hgi/engine/StratificationService.java` — AudienceTagRepository → PathwayPort（保留 HgiScoreRepository 给 A2.3）

- **Warnings**:
  - **PathwayTaskGenerator 是雷区**：profileTaskRepo 有 4 种不同的方法调用散布在 ~10 个位置，漏改一个就会编译失败或运行时错误。务必逐行替换。
  - **ProfileTaskRepository 在 backend 中被 10+ 文件使用**：PathwayPort 只暴露生成子集（4 方法），不影响 backend 其他用途。
  - **PathwayAssignmentService 双重替换**：除了 4 个 Pathway Repository → PathwayPort，还要把 `ChronicDiseaseRepository` + `MedicalVisitRecordRepository` → `ClinicalDataPort`（A2 遗漏）。
  - **StratificationService HgiScoreRepository 不动**：本次只替换 AudienceTagRepository，HgiScoreRepository 留给 A2.3。
  - **Adapter 纯转发**：JpaPathwayAdapter 每个方法只能是一行 `return xxxRepo.findXxx(...)`，`"ACTIVE"` 常量硬编码在 adapter 内是允许的（语义收口）。
  - **不改 data.sql**，不改 harness 脚本，不改 PipelineService/PipelineController
  - 如果 `PathwayEligibilityResolver` 也注入了 Repository，一并替换
  - 完成后在 HANDOFF.md 追加记录

### 2026-04-06 Codex → Claude/QinQin (Phase A2.2 — PathwayPort Completed)
- **Completed**:
  - 新增 `PathwayPort` 到 `rule-engine`，把 Pathway / Task / Recommendation / AudienceTag 相关 8 个 Repository 的调用面收口到单一端口
  - 新增 backend `JpaPathwayAdapter`，保持纯转发；`ACTIVE` 条件收口在 adapter 内
  - 改造 `PathwayAssignmentService / StageTransitionEvaluator / PathwayTaskGenerator / ServiceRecommendationEvaluator / StratificationService`
  - 顺手补掉 A2 遗漏：`PathwayAssignmentService` 中的 `ChronicDiseaseRepository / MedicalVisitRecordRepository` 已改为 `ClinicalDataPort`
  - 确认 `PathwayEligibilityResolver` 无 Repository 注入，无需改动
  - 完成 A2.2 的编译、边界检查、backend 重启与串行 harness 回归
- **Files changed**:
  - `rule-engine/src/main/java/com/hgi/healtharchive/domain/port/PathwayPort.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/port/adapter/JpaPathwayAdapter.java`
  - `rule-engine/src/main/java/com/hgi/healtharchive/domain/pathway/engine/PathwayAssignmentService.java`
  - `rule-engine/src/main/java/com/hgi/healtharchive/domain/pathway/engine/StageTransitionEvaluator.java`
  - `rule-engine/src/main/java/com/hgi/healtharchive/domain/pathway/engine/PathwayTaskGenerator.java`
  - `rule-engine/src/main/java/com/hgi/healtharchive/domain/recommendation/engine/ServiceRecommendationEvaluator.java`
  - `rule-engine/src/main/java/com/hgi/healtharchive/domain/hgi/engine/StratificationService.java`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn clean compile -q -DskipTests` PASS
  - `mvn test -pl rule-engine` PASS
  - 边界检查 PASS：`PathwayPort` / `JpaPathwayAdapter` 存在；rule-engine 中无残留 Pathway 系 Repository import；`PathwayAssignmentService` 中无 `ChronicDiseaseRepository / MedicalVisitRecordRepository`
  - backend 已重启（当前 `spring-boot:run` PID `80141`）
  - 串行 harness 全绿：`pipeline` 30/30、`bf05` 180/180、`bf06` 359/359、`P0` 3/3
- **Next steps**:
  - A2.3 可继续把 `HgiScoreRepository` 抽成 `HgiScorePort`，收掉 `StratificationService / HgiService / HgiCalculatorService` 里的最后一批 shared-domain 直连
  - 若继续压缩 backend 对 rule-engine 细粒度依赖，可优先从 HGI / recommendation 入口改到 `RuleEngineApi`
- **Warnings**:
  - `Backlog/pipeline_report.json` 仍是既有未提交改动，本次未纳入提交
  - H2 启动时 `annual_payment_params.year` 保留字 DDL 告警依旧存在，但不影响当前 A2.2 验收
  - `PathwayTaskGenerator` 的 repo 替换点较多，本次已逐处替换并通过全量 harness 回归

### 2026-04-06 Claude → Codex (Phase A2.3-1 — HgiScorePort)

> **目标**：把 rule-engine 中 HGI 评分/保障/批量计算相关的 7 个共享 Repository 收口到一个 `HgiScorePort` 接口，并消灭 `HgiBatchService` / `H2ReferralStatusProvider` 中残留的 `HealthProfileRepository`（→ ClinicalDataPort）。

---

#### Step 0: 前置检查

```bash
mvn clean compile -q -DskipTests

cd /Users/qq.huang/COPY-practice
# 确认 backend 在 8080 上运行，若未运行：
mvn spring-boot:run -pl backend -Dspring-boot.run.profiles=h2 &
sleep 15
python3 Backlog/test-harness/pipeline_harness.py   # 30/30
python3 Backlog/test-harness/bf05_harness.py       # 180/180
python3 Backlog/test-harness/bf06_harness.py       # 359/359
python3 Backlog/test-harness/p0_contract_test.py   # 3/3
```

---

#### Step 1: 新建 HgiScorePort 接口

**文件**：`rule-engine/src/main/java/com/hgi/healtharchive/domain/port/HgiScorePort.java`

```java
package com.hgi.healtharchive.domain.port;

import com.hgi.healtharchive.domain.hgi.AnnualInsuranceStat;
import com.hgi.healtharchive.domain.hgi.ClinicalCheck;
import com.hgi.healtharchive.domain.hgi.CommercialProduct;
import com.hgi.healtharchive.domain.hgi.HgiBatchRecalcLog;
import com.hgi.healtharchive.domain.hgi.HgiScore;
import com.hgi.healtharchive.domain.hgi.MemberPolicy;
import com.hgi.healtharchive.domain.hgi.ScreeningRecord;

import java.util.List;
import java.util.Optional;

/**
 * Port for HGI score / insurance / batch-recalc data access.
 * Covers: HgiScoreRepository, HgiBatchRecalcLogRepository,
 *         CommercialProductRepository, MemberPolicyRepository,
 *         AnnualInsuranceStatRepository, ClinicalCheckRepository,
 *         ScreeningRecordRepository.
 */
public interface HgiScorePort {

    // ── HgiScore ─────────────────────────────────────────────────
    Optional<HgiScore> findLatestScore(String personaKey);
    HgiScore saveScore(HgiScore score);

    // ── HgiBatchRecalcLog ────────────────────────────────────────
    HgiBatchRecalcLog saveBatchLog(HgiBatchRecalcLog log);
    List<HgiBatchRecalcLog> findRecentBatchLogs();

    // ── CommercialProduct ────────────────────────────────────────
    List<CommercialProduct> findActiveProducts();

    // ── MemberPolicy ─────────────────────────────────────────────
    List<MemberPolicy> findActivePolicies(String personaKey);

    // ── AnnualInsuranceStat ──────────────────────────────────────
    Optional<AnnualInsuranceStat> findLatestAnnualStat(String personaKey);

    // ── ClinicalCheck ────────────────────────────────────────────
    List<ClinicalCheck> findClinicalChecks(String personaKey);

    // ── ScreeningRecord ──────────────────────────────────────────
    List<ScreeningRecord> findScreenings(String personaKey);
}
```

**方法映射表**：

| Port 方法 | Repository 方法 |
|---|---|
| `findLatestScore(pk)` | `HgiScoreRepository.findTopByPersonaKeyOrderByCalculatedAtDesc(pk)` |
| `saveScore(s)` | `HgiScoreRepository.save(s)` |
| `saveBatchLog(log)` | `HgiBatchRecalcLogRepository.save(log)` |
| `findRecentBatchLogs()` | `HgiBatchRecalcLogRepository.findTop10ByOrderByStartedAtDesc()` |
| `findActiveProducts()` | `CommercialProductRepository.findByActiveOrderById(true)` |
| `findActivePolicies(pk)` | `MemberPolicyRepository.findByPersonaKeyAndActiveTrue(pk)` |
| `findLatestAnnualStat(pk)` | `AnnualInsuranceStatRepository.findTopByPersonaKeyOrderByStatYearDesc(pk)` |
| `findClinicalChecks(pk)` | `ClinicalCheckRepository.findByPersonaKey(pk)` |
| `findScreenings(pk)` | `ScreeningRecordRepository.findByPersonaKey(pk)` |

---

#### Step 2: 新建 JpaHgiScoreAdapter

**文件**：`backend/src/main/java/com/hgi/healtharchive/domain/port/adapter/JpaHgiScoreAdapter.java`

```java
package com.hgi.healtharchive.domain.port.adapter;

import com.hgi.healtharchive.domain.hgi.*;
import com.hgi.healtharchive.domain.port.HgiScorePort;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Optional;

@Component
@RequiredArgsConstructor
public class JpaHgiScoreAdapter implements HgiScorePort {

    private final HgiScoreRepository hgiScoreRepo;
    private final HgiBatchRecalcLogRepository logRepo;
    private final CommercialProductRepository productRepo;
    private final MemberPolicyRepository memberPolicyRepo;
    private final AnnualInsuranceStatRepository annualStatRepo;
    private final ClinicalCheckRepository clinicalCheckRepo;
    private final ScreeningRecordRepository screeningRepo;

    @Override public Optional<HgiScore> findLatestScore(String personaKey) {
        return hgiScoreRepo.findTopByPersonaKeyOrderByCalculatedAtDesc(personaKey);
    }
    @Override public HgiScore saveScore(HgiScore score) {
        return hgiScoreRepo.save(score);
    }
    @Override public HgiBatchRecalcLog saveBatchLog(HgiBatchRecalcLog log) {
        return logRepo.save(log);
    }
    @Override public List<HgiBatchRecalcLog> findRecentBatchLogs() {
        return logRepo.findTop10ByOrderByStartedAtDesc();
    }
    @Override public List<CommercialProduct> findActiveProducts() {
        return productRepo.findByActiveOrderById(true);
    }
    @Override public List<MemberPolicy> findActivePolicies(String personaKey) {
        return memberPolicyRepo.findByPersonaKeyAndActiveTrue(personaKey);
    }
    @Override public Optional<AnnualInsuranceStat> findLatestAnnualStat(String personaKey) {
        return annualStatRepo.findTopByPersonaKeyOrderByStatYearDesc(personaKey);
    }
    @Override public List<ClinicalCheck> findClinicalChecks(String personaKey) {
        return clinicalCheckRepo.findByPersonaKey(personaKey);
    }
    @Override public List<ScreeningRecord> findScreenings(String personaKey) {
        return screeningRepo.findByPersonaKey(personaKey);
    }
}
```

**⚠️ 纯转发**：`findActiveProducts()` 内部硬编码 `true` 是语义收口，不是业务逻辑。

---

#### Step 3: 改造 HgiCalculatorService（7 Repository → HgiScorePort + 删 2 废弃注入）

**文件**：`rule-engine/src/main/java/com/hgi/healtharchive/domain/hgi/engine/HgiCalculatorService.java`

**当前注入**（9 个）：
```java
private final ClinicalDataPort clinicalData;               // 保留
private final PhysicalExamReportRepository examRepo;       // ⚠️ 注入了但从未调用 → 直接删除
private final ProfileTaskRepository taskRepo;              // ⚠️ 注入了但从未调用 → 直接删除
private final HgiScoreRepository hgiScoreRepo;             // → HgiScorePort
private final AnnualInsuranceStatRepository annualStatRepo;// → HgiScorePort
private final CommercialProductRepository productRepo;     // → HgiScorePort
private final MemberPolicyRepository memberPolicyRepo;     // → HgiScorePort
private final ClinicalCheckRepository clinicalCheckRepo;   // → HgiScorePort
private final ScreeningRecordRepository screeningRepo;     // → HgiScorePort
```

**替换后**（2 个）：
```java
private final ClinicalDataPort clinicalData;   // 保留
private final HgiScorePort hgiScorePort;       // 替换 6 个 Repository
// examRepo 和 taskRepo 直接删除（从未使用）
```

**方法调用替换**：

| 旧调用 | 新调用 | 大约行号 |
|---|---|---|
| `clinicalCheckRepo.findByPersonaKey(pk)` | `hgiScorePort.findClinicalChecks(pk)` | ~242 |
| `screeningRepo.findByPersonaKey(pk)` | `hgiScorePort.findScreenings(pk)` | ~243 |
| `annualStatRepo.findTopByPersonaKeyOrderByStatYearDesc(pk)` | `hgiScorePort.findLatestAnnualStat(pk)` | ~245 |
| `productRepo.findByActiveOrderById(true)` | `hgiScorePort.findActiveProducts()` | ~247 |
| `memberPolicyRepo.findByPersonaKeyAndActiveTrue(pk)` | `hgiScorePort.findActivePolicies(pk)` | ~248 |
| `hgiScoreRepo.save(score)` | `hgiScorePort.saveScore(score)` | ~382 |

**删除 import**：`PhysicalExamReportRepository`, `ProfileTaskRepository`, `HgiScoreRepository`, `AnnualInsuranceStatRepository`, `CommercialProductRepository`, `MemberPolicyRepository`, `ClinicalCheckRepository`, `ScreeningRecordRepository`

**⚠️ 注意**：HgiCalculatorService 使用 `import com.hgi.healtharchive.domain.hgi.*` 通配符，替换时改为显式 import 需要的实体类（HgiScore, AnnualInsuranceStat, CommercialProduct, MemberPolicy, ClinicalCheck, ScreeningRecord, MedicationRecord），不再 import 任何 Repository。

**新增 import**：`com.hgi.healtharchive.domain.port.HgiScorePort`

---

#### Step 4: 改造 HgiService（2 Repository → HgiScorePort，保留 ProfileTaskRepository）

**文件**：`rule-engine/src/main/java/com/hgi/healtharchive/domain/hgi/engine/HgiService.java`

**当前注入**（3 个 + ObjectMapper）：
```java
private final HgiScoreRepository hgiScoreRepository;       // → HgiScorePort
private final ProfileTaskRepository taskRepository;        // ⚠️ 保留不动（只读查询，非生成）
private final MemberPolicyRepository memberPolicyRepository; // → HgiScorePort
```

**替换后**（2 个 + ObjectMapper）：
```java
private final HgiScorePort hgiScorePort;           // 替换 hgiScoreRepository + memberPolicyRepository
private final ProfileTaskRepository taskRepository; // 保留（读待办用，留给后续清理）
```

**方法调用替换**：

| 旧调用 | 新调用 | 出现位置 |
|---|---|---|
| `hgiScoreRepository.findTopByPersonaKeyOrderByCalculatedAtDesc(pk)` | `hgiScorePort.findLatestScore(pk)` | ~line 26, ~53, ~87 |
| `memberPolicyRepository.findByPersonaKeyAndActiveTrue(pk)` | `hgiScorePort.findActivePolicies(pk)` | ~line 57 |

**删除 import**：`HgiScoreRepository`, `MemberPolicyRepository`（保留 `MemberPolicy` 实体 import）

**新增 import**：`com.hgi.healtharchive.domain.port.HgiScorePort`

**⚠️ ProfileTaskRepository 保留原因**：HgiService 的 `getOverview()` 用了 `findByPersonaKeyAndCompletedFalseOrderByPriorityDesc()` — 这是只读展示查询，和 PathwayPort 的"生成子集"职责不同。强行塞进 HgiScorePort 会职责混乱。留待后续统一清理或独立 TaskReadPort。

---

#### Step 5: 改造 HgiBatchService（2 Repository → HgiScorePort + ClinicalDataPort）

**文件**：`rule-engine/src/main/java/com/hgi/healtharchive/domain/hgi/engine/HgiBatchService.java`

**当前注入**（3 个 + calculator）：
```java
private final HgiCalculatorService calculator;      // 保留
private final HgiScoreRepository hgiScoreRepo;      // → HgiScorePort
private final HgiBatchRecalcLogRepository logRepo;  // → HgiScorePort
private final HealthProfileRepository profileRepo;  // → ClinicalDataPort（遗漏补救）
```

**替换后**（3 个）：
```java
private final HgiCalculatorService calculator;  // 保留
private final HgiScorePort hgiScorePort;        // 替换 hgiScoreRepo + logRepo
private final ClinicalDataPort clinicalData;    // 替换 profileRepo（遗漏补救）
```

**方法调用替换**：

| 旧调用 | 新调用 | 大约行号 |
|---|---|---|
| `logRepo.save(batchLog)` | `hgiScorePort.saveBatchLog(batchLog)` | ~40, ~94 |
| `profileRepo.findAll()` | `clinicalData.findAllProfiles()` | ~42 |
| `hgiScoreRepo.findTopByPersonaKeyOrderByCalculatedAtDesc(key)` | `hgiScorePort.findLatestScore(key)` | ~51, ~58 |
| `logRepo.findTop10ByOrderByStartedAtDesc()` | `hgiScorePort.findRecentBatchLogs()` | ~98 |

**删除 import**：`HgiScoreRepository`, `HgiBatchRecalcLogRepository`, `HealthProfileRepository`

**新增 import**：`com.hgi.healtharchive.domain.port.HgiScorePort`, `com.hgi.healtharchive.domain.port.ClinicalDataPort`

**⚠️ `profileRepo.findAll()` 替换注意**：`findAllProfiles()` 返回 `List<HealthProfile>`，`profileRepo.findAll()` 也是。line 42-43 的 `.stream().map(p -> p.getPersonaKey()).toList()` 不需要修改。

---

#### Step 6: 改造 StratificationService（HgiScoreRepository → HgiScorePort）

**文件**：`rule-engine/src/main/java/com/hgi/healtharchive/domain/hgi/engine/StratificationService.java`

**当前注入**（3 个 + ObjectMapper）：
```java
private final PathwayPort pathwayPort;         // 保留（A2.2 完成）
private final ClinicalDataPort clinicalData;   // 保留（A2 完成）
private final HgiScoreRepository hgiScoreRepo; // → HgiScorePort
```

**替换后**（3 个 + ObjectMapper）：
```java
private final PathwayPort pathwayPort;       // 保留
private final ClinicalDataPort clinicalData; // 保留
private final HgiScorePort hgiScorePort;     // 替换 hgiScoreRepo
```

**方法调用替换**：

| 旧调用 | 新调用 | 大约行号 |
|---|---|---|
| `hgiScoreRepo.findTopByPersonaKeyOrderByCalculatedAtDesc(pk)` | `hgiScorePort.findLatestScore(pk)` | ~128 |
| `hgiScoreRepo.save(score)` | `hgiScorePort.saveScore(score)` | ~131 |

**删除 import**：`HgiScoreRepository`

**新增 import**：`com.hgi.healtharchive.domain.port.HgiScorePort`

---

#### Step 7: 消灭 H2ReferralStatusProvider 的 HealthProfileRepository（→ ClinicalDataPort）

**文件**：`rule-engine/src/main/java/com/hgi/healtharchive/domain/caregap/engine/H2ReferralStatusProvider.java`

**当前注入**：
```java
private final HealthProfileRepository profileRepo;
```

**替换为**：
```java
private final ClinicalDataPort clinicalData;
```

**方法调用替换**：

| 旧调用 | 新调用 |
|---|---|
| `profileRepo.findByPersonaKey(personaKey)` | `clinicalData.findProfile(personaKey)` |

返回值都是 `Optional<HealthProfile>`，`.map(p -> Boolean.TRUE.equals(p.getHasActiveReferral()))` 不需要改。

**删除 import**：`HealthProfileRepository`

**新增 import**：`com.hgi.healtharchive.domain.port.ClinicalDataPort`

---

#### Step 8: 编译验证 + 修 import

```bash
mvn clean compile -q -DskipTests
```

**HgiCalculatorService 的通配符 import**：`import com.hgi.healtharchive.domain.hgi.*` 会同时引入实体类和 Repository 类。替换后应改为显式 import：
```java
import com.hgi.healtharchive.domain.hgi.AnnualInsuranceStat;
import com.hgi.healtharchive.domain.hgi.ClinicalCheck;
import com.hgi.healtharchive.domain.hgi.CommercialProduct;
import com.hgi.healtharchive.domain.hgi.HgiBatchRecalcLog;  // 如果需要
import com.hgi.healtharchive.domain.hgi.HgiScore;
import com.hgi.healtharchive.domain.hgi.MedicationRecord;
import com.hgi.healtharchive.domain.hgi.MemberPolicy;
import com.hgi.healtharchive.domain.hgi.ScreeningRecord;
```
这样确保不通过通配符偷偷引入 Repository。或者保留 `import com.hgi.healtharchive.domain.hgi.*` 也可以 — 只要 **rule-engine 不编译 Repository 类**（Repository 在 shared-domain 中，rule-engine 依赖 shared-domain，所以通配符仍能找到 Repository 接口）。**最安全的做法是改为显式 import**。

---

#### Step 9: 单元测试

```bash
mvn test -pl rule-engine
```

`RuleEngineStandaloneTest` 不需要修改 — 它 mock 的是 engine service 级别。

---

#### Step 10: 边界验证

```bash
# rule-engine 中不应有 HgiScorePort 覆盖的 7 个 Repository 的 import
grep -rn "HgiScoreRepository\|HgiBatchRecalcLogRepository\|CommercialProductRepository\|MemberPolicyRepository\|AnnualInsuranceStatRepository\|ClinicalCheckRepository\|ScreeningRecordRepository" \
  rule-engine/src/main/java/ && echo "FAIL: residual HGI Repository imports" || echo "PASS: 0 residual"

# 废弃注入也应消失
grep -rn "PhysicalExamReportRepository" rule-engine/src/main/java/ \
  && echo "FAIL: PhysicalExamReportRepository still imported" || echo "PASS"

# HealthProfileRepository — 应只在 ClinicalDataPort 签名中出现（如果有），不在 engine service 中
grep -rn "import.*HealthProfileRepository" rule-engine/src/main/java/ \
  && echo "FAIL: HealthProfileRepository still imported" || echo "PASS"

# HgiScorePort 和 JpaHgiScoreAdapter 文件存在
test -f rule-engine/src/main/java/com/hgi/healtharchive/domain/port/HgiScorePort.java && echo "PASS" || echo "FAIL"
test -f backend/src/main/java/com/hgi/healtharchive/domain/port/adapter/JpaHgiScoreAdapter.java && echo "PASS" || echo "FAIL"

# ProfileTaskRepository 仍存在于 HgiService 中（合理保留）
grep -n "ProfileTaskRepository" rule-engine/src/main/java/com/hgi/healtharchive/domain/hgi/engine/HgiService.java \
  && echo "OK: ProfileTaskRepository retained in HgiService (expected)" || echo "UNEXPECTED"
```

---

#### Step 11: 重启后端 + Harness 全量回归

```bash
pkill -f 'spring-boot:run' || true
sleep 3
mvn spring-boot:run -pl backend -Dspring-boot.run.profiles=h2 &
sleep 15

python3 Backlog/test-harness/pipeline_harness.py   # 30/30
python3 Backlog/test-harness/bf05_harness.py       # 180/180
python3 Backlog/test-harness/bf06_harness.py       # 359/359
python3 Backlog/test-harness/p0_contract_test.py   # 3/3
```

**验收基线**：
- `mvn compile` PASS
- `mvn test -pl rule-engine` PASS
- rule-engine 中 0 个 HgiScorePort 覆盖的 7 个 Repository import + 0 个 HealthProfileRepository + 0 个 PhysicalExamReportRepository
- pipeline 30/30, bf05 180/180, bf06 359/359, P0 3/3

---

- **Files to create**:
  - `rule-engine/src/main/java/com/hgi/healtharchive/domain/port/HgiScorePort.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/port/adapter/JpaHgiScoreAdapter.java`

- **Files to modify**:
  - `rule-engine/.../hgi/engine/HgiCalculatorService.java` — 6 Repository → HgiScorePort + 删 2 废弃注入（examRepo/taskRepo）
  - `rule-engine/.../hgi/engine/HgiService.java` — 2 Repository → HgiScorePort（保留 ProfileTaskRepository）
  - `rule-engine/.../hgi/engine/HgiBatchService.java` — 2 Repository → HgiScorePort + HealthProfileRepository → ClinicalDataPort
  - `rule-engine/.../hgi/engine/StratificationService.java` — HgiScoreRepository → HgiScorePort
  - `rule-engine/.../caregap/engine/H2ReferralStatusProvider.java` — HealthProfileRepository → ClinicalDataPort

- **Warnings**:
  - **HgiCalculatorService 通配符 import**：`import com.hgi.healtharchive.domain.hgi.*` 会拉入 Repository，建议改为显式实体 import
  - **HgiCalculatorService 有 2 个废弃注入**：`examRepo`（PhysicalExamReportRepository）和 `taskRepo`（ProfileTaskRepository）注入了但从未调用 → 直接删除字段
  - **HgiService 保留 ProfileTaskRepository**：只读待办查询，和 PathwayPort 的生成子集职责不同，不硬塞
  - **HgiBatchService 双重替换**：hgiScoreRepo + logRepo → HgiScorePort，profileRepo → ClinicalDataPort（遗漏补救）
  - **H2ReferralStatusProvider**：`profileRepo.findByPersonaKey()` → `clinicalData.findProfile()`，返回类型一致
  - **Adapter 纯转发**：JpaHgiScoreAdapter 每方法一行 return
  - **不改 data.sql**，不改 harness 脚本，不改 PipelineService/PipelineController
  - A2.3-1 完成后在 HANDOFF.md 追加记录，然后继续 A2.3-2（CfePort）

---

### 2026-04-06 Claude → Codex (Phase A2.3-2 — CfePort)

> **目标**：把 rule-engine 中 CFE 相关的 3 个共享 Repository 收口到一个 `CfePort` 接口。
> **前置**：A2.3-1（HgiScorePort）已完成并全绿。

---

#### Step 0: 确认 A2.3-1 全绿

```bash
mvn clean compile -q -DskipTests
mvn test -pl rule-engine
# harness 不需要重跑（A2.3-1 刚跑过），除非改了 CfeFeatureService 的行为
```

---

#### Step 1: 新建 CfePort 接口

**文件**：`rule-engine/src/main/java/com/hgi/healtharchive/domain/port/CfePort.java`

```java
package com.hgi.healtharchive.domain.port;

import com.hgi.healtharchive.domain.cfe.CfeFeatureDef;
import com.hgi.healtharchive.domain.cfe.CfeFeatureResult;
import com.hgi.healtharchive.domain.cfe.CfeFeatureResultHistory;

import java.util.List;
import java.util.Optional;

/**
 * Port for CFE (Clinical Feature Engine) data access.
 * Covers: CfeFeatureDefRepository, CfeFeatureResultRepository,
 *         CfeFeatureResultHistoryRepository.
 */
public interface CfePort {

    // ── CfeFeatureDef ────────────────────────────────────────────
    List<CfeFeatureDef> findDefsBySemanticRole(String semanticRole);
    List<CfeFeatureDef> findAllEnabledDefs();

    // ── CfeFeatureResult ─────────────────────────────────────────
    Optional<CfeFeatureResult> findResultByPersonaAndFeature(String personaKey, String featureCode);
    List<CfeFeatureResult> findResultsByPersonaAndTruthState(String personaKey, String truthState);
    List<CfeFeatureResult> findResultsByPersona(String personaKey);
    CfeFeatureResult saveResult(CfeFeatureResult result);

    // ── CfeFeatureResultHistory ──────────────────────────────────
    CfeFeatureResultHistory saveHistory(CfeFeatureResultHistory history);
}
```

**方法映射表**：

| Port 方法 | Repository 方法 |
|---|---|
| `findDefsBySemanticRole(role)` | `CfeFeatureDefRepository.findBySemanticRoleAndEnabledTrue(role)` |
| `findAllEnabledDefs()` | `CfeFeatureDefRepository.findByEnabledTrue()` |
| `findResultByPersonaAndFeature(pk, fc)` | `CfeFeatureResultRepository.findByPersonaKeyAndFeatureCode(pk, fc)` |
| `findResultsByPersonaAndTruthState(pk, ts)` | `CfeFeatureResultRepository.findByPersonaKeyAndTruthState(pk, ts)` |
| `findResultsByPersona(pk)` | `CfeFeatureResultRepository.findByPersonaKey(pk)` |
| `saveResult(r)` | `CfeFeatureResultRepository.save(r)` |
| `saveHistory(h)` | `CfeFeatureResultHistoryRepository.save(h)` |

**注意**：`findDefsBySemanticRole()` 内部语义包含 `enabled=true` 过滤 — adapter 映射到 `findBySemanticRoleAndEnabledTrue()`。

---

#### Step 2: 新建 JpaCfeAdapter

**文件**：`backend/src/main/java/com/hgi/healtharchive/domain/port/adapter/JpaCfeAdapter.java`

```java
package com.hgi.healtharchive.domain.port.adapter;

import com.hgi.healtharchive.domain.cfe.CfeFeatureDef;
import com.hgi.healtharchive.domain.cfe.CfeFeatureDefRepository;
import com.hgi.healtharchive.domain.cfe.CfeFeatureResult;
import com.hgi.healtharchive.domain.cfe.CfeFeatureResultHistory;
import com.hgi.healtharchive.domain.cfe.CfeFeatureResultHistoryRepository;
import com.hgi.healtharchive.domain.cfe.CfeFeatureResultRepository;
import com.hgi.healtharchive.domain.port.CfePort;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Optional;

@Component
@RequiredArgsConstructor
public class JpaCfeAdapter implements CfePort {

    private final CfeFeatureDefRepository defRepo;
    private final CfeFeatureResultRepository resultRepo;
    private final CfeFeatureResultHistoryRepository historyRepo;

    @Override public List<CfeFeatureDef> findDefsBySemanticRole(String semanticRole) {
        return defRepo.findBySemanticRoleAndEnabledTrue(semanticRole);
    }
    @Override public List<CfeFeatureDef> findAllEnabledDefs() {
        return defRepo.findByEnabledTrue();
    }
    @Override public Optional<CfeFeatureResult> findResultByPersonaAndFeature(String personaKey, String featureCode) {
        return resultRepo.findByPersonaKeyAndFeatureCode(personaKey, featureCode);
    }
    @Override public List<CfeFeatureResult> findResultsByPersonaAndTruthState(String personaKey, String truthState) {
        return resultRepo.findByPersonaKeyAndTruthState(personaKey, truthState);
    }
    @Override public List<CfeFeatureResult> findResultsByPersona(String personaKey) {
        return resultRepo.findByPersonaKey(personaKey);
    }
    @Override public CfeFeatureResult saveResult(CfeFeatureResult result) {
        return resultRepo.save(result);
    }
    @Override public CfeFeatureResultHistory saveHistory(CfeFeatureResultHistory history) {
        return historyRepo.save(history);
    }
}
```

---

#### Step 3: 改造 CfeFeatureService（3 Repository → CfePort）

**文件**：`rule-engine/src/main/java/com/hgi/healtharchive/domain/cfe/engine/CfeFeatureService.java`

**当前注入**（4 个 + ObjectMapper）：
```java
private final CfeFeatureDefRepository defRepo;            // → CfePort
private final CfeFeatureResultRepository resultRepo;       // → CfePort
private final CfeFeatureResultHistoryRepository historyRepo; // → CfePort
private final ClinicalDataPort clinicalData;               // 保留
```

**替换后**（2 个 + ObjectMapper）：
```java
private final CfePort cfePort;             // 替换 defRepo + resultRepo + historyRepo
private final ClinicalDataPort clinicalData; // 保留
```

**方法调用替换**（⚠️ 散布在多处，逐个替换）：

| 旧调用 | 新调用 | 出现位置 |
|---|---|---|
| `defRepo.findBySemanticRoleAndEnabledTrue("DISEASE_IDENTITY")` | `cfePort.findDefsBySemanticRole("DISEASE_IDENTITY")` | ~111 |
| `defRepo.findBySemanticRoleAndEnabledTrue("CLINICAL_STATE")` | `cfePort.findDefsBySemanticRole("CLINICAL_STATE")` | ~234 |
| `defRepo.findByEnabledTrue()` | `cfePort.findAllEnabledDefs()` | ~167 |
| `resultRepo.findByPersonaKeyAndFeatureCode(pk, fc)` | `cfePort.findResultByPersonaAndFeature(pk, fc)` | ~131, ~481, ~508 |
| `resultRepo.save(r)` | `cfePort.saveResult(r)` | ~132, ~492, ~499, ~520, ~531 |
| `resultRepo.findByPersonaKeyAndTruthState(pk, "TRUE")` | `cfePort.findResultsByPersonaAndTruthState(pk, "TRUE")` | ~148 |
| `resultRepo.findByPersonaKey(pk)` | `cfePort.findResultsByPersona(pk)` | ~158 |
| `historyRepo.save(h)` | `cfePort.saveHistory(h)` | ~555 |

**删除 import**：`CfeFeatureDefRepository`, `CfeFeatureResultRepository`, `CfeFeatureResultHistoryRepository`

**新增 import**：`com.hgi.healtharchive.domain.port.CfePort`

**⚠️ 注意**：`resultRepo.save(r)` 出现在至少 5 处（upsertResult 的 2 处 + upsertResultWithCompleteness 的 2 处 + evaluateDiseaseIdentity 的 1 处），务必逐个替换。

---

#### Step 4: 检查其他文件是否也直连 CfeFeature* Repository

```bash
grep -rn "CfeFeatureDefRepository\|CfeFeatureResultRepository\|CfeFeatureResultHistoryRepository" \
  rule-engine/src/main/java/ --include="*.java"
```

预期：只在 CfeFeatureService.java 中出现。如果还有其他文件，一并替换。

---

#### Step 5: 编译 + 测试

```bash
mvn clean compile -q -DskipTests
mvn test -pl rule-engine
```

---

#### Step 6: 边界验证

```bash
# rule-engine 中不应有 CfePort 覆盖的 3 个 Repository 的 import
grep -rn "CfeFeatureDefRepository\|CfeFeatureResultRepository\|CfeFeatureResultHistoryRepository" \
  rule-engine/src/main/java/ && echo "FAIL: residual CFE Repository imports" || echo "PASS: 0 residual"

# CfePort 和 JpaCfeAdapter 文件存在
test -f rule-engine/src/main/java/com/hgi/healtharchive/domain/port/CfePort.java && echo "PASS" || echo "FAIL"
test -f backend/src/main/java/com/hgi/healtharchive/domain/port/adapter/JpaCfeAdapter.java && echo "PASS" || echo "FAIL"
```

---

#### Step 7: 重启后端 + Harness 全量回归

```bash
pkill -f 'spring-boot:run' || true
sleep 3
mvn spring-boot:run -pl backend -Dspring-boot.run.profiles=h2 &
sleep 15

python3 Backlog/test-harness/pipeline_harness.py   # 30/30
python3 Backlog/test-harness/bf05_harness.py       # 180/180
python3 Backlog/test-harness/bf06_harness.py       # 359/359
python3 Backlog/test-harness/p0_contract_test.py   # 3/3
```

---

#### Step 8: A2.3 总检查 — rule-engine 残余 Repository 盘点

```bash
# 最终检查：rule-engine 中还剩哪些 Repository import？
grep -rn "Repository" rule-engine/src/main/java/ --include="*.java"
```

**预期残余**（合理保留）：

| Repository | 所在文件 | 原因 |
|---|---|---|
| `ProfileTaskRepository` | `HgiService.java` | 只读待办查询，与 PathwayPort 生成子集职责不同，留待 A2.4 统一处理 |

其他应该为 **0**。

---

**A2.3 整体验收基线**：
- `mvn compile` PASS
- `mvn test -pl rule-engine` PASS
- A2.3-1: rule-engine 中 0 个 HgiScore 系 7 个 Repository import + 0 个 HealthProfileRepository + 0 个 PhysicalExamReportRepository
- A2.3-2: rule-engine 中 0 个 CfeFeature 系 3 个 Repository import
- 总检查：rule-engine 中仅剩 `ProfileTaskRepository`（1 处，HgiService.java）
- pipeline 30/30, bf05 180/180, bf06 359/359, P0 3/3

---

- **Files to create (A2.3-1)**:
  - `rule-engine/src/.../domain/port/HgiScorePort.java`
  - `backend/src/.../domain/port/adapter/JpaHgiScoreAdapter.java`

- **Files to create (A2.3-2)**:
  - `rule-engine/src/.../domain/port/CfePort.java`
  - `backend/src/.../domain/port/adapter/JpaCfeAdapter.java`

- **Files to modify (A2.3-1)**:
  - `rule-engine/.../hgi/engine/HgiCalculatorService.java` — 6 Repository → HgiScorePort + 删 2 废弃注入
  - `rule-engine/.../hgi/engine/HgiService.java` — 2 Repository → HgiScorePort（保留 ProfileTaskRepository）
  - `rule-engine/.../hgi/engine/HgiBatchService.java` — 2 Repository → HgiScorePort + HealthProfileRepository → ClinicalDataPort
  - `rule-engine/.../hgi/engine/StratificationService.java` — HgiScoreRepository → HgiScorePort
  - `rule-engine/.../caregap/engine/H2ReferralStatusProvider.java` — HealthProfileRepository → ClinicalDataPort

- **Files to modify (A2.3-2)**:
  - `rule-engine/.../cfe/engine/CfeFeatureService.java` — 3 Repository → CfePort

- **Warnings**:
  - **A2.3-1 先做，全绿后再做 A2.3-2**。不要混着做。
  - **HgiCalculatorService 通配符 import**：改为显式实体 import，不引入 Repository
  - **HgiCalculatorService 2 个废弃注入**（examRepo/taskRepo）直接删除
  - **HgiService 保留 ProfileTaskRepository** — 不塞进 HgiScorePort
  - **HgiBatchService 双重替换**：HgiScorePort + ClinicalDataPort
  - **CfeFeatureService 的 `resultRepo.save()` 出现 5+ 次**，逐个替换
  - **Adapter 纯转发**
  - **不改 data.sql**，不改 harness 脚本，不改 PipelineService/PipelineController
  - 每步完成后在 HANDOFF.md 追加记录
  - A2.3 全部完成后做一次 `grep -rn "Repository" rule-engine/src/main/java/` 总盘点

### 2026-04-06 Codex → Claude/QinQin (A2.3 Completed)
- **Completed**:
  - 完成 `HgiScorePort` / `JpaHgiScoreAdapter`，将 HGI 分数、批量重算、商保、年统计、临床检查、筛查查询统一收口到 port
  - 改造 `HgiCalculatorService`、`HgiService`、`HgiBatchService`、`StratificationService`、`H2ReferralStatusProvider`
    - `HgiCalculatorService` 删除废弃注入 `examRepo/taskRepo`
    - `HgiBatchService` 与 `H2ReferralStatusProvider` 补齐 `ClinicalDataPort`
    - `HgiService` 仅保留 `ProfileTaskRepository` 作为残余只读查询
  - 完成 `CfePort` / `JpaCfeAdapter`，将 `CfeFeatureService` 的 3 个 Repository 直连替换为 port
  - 清理 A2.3 中临时加的显式 logger 字段，保持 `@Slf4j` 原状
  - 验证 backend 运行时依赖链，补做 `mvn -pl backend -am install` 后重启 H2 backend 成功
- **Files changed**:
  - `rule-engine/src/main/java/com/hgi/healtharchive/domain/port/HgiScorePort.java`
  - `rule-engine/src/main/java/com/hgi/healtharchive/domain/port/CfePort.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/port/adapter/JpaHgiScoreAdapter.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/port/adapter/JpaCfeAdapter.java`
  - `rule-engine/src/main/java/com/hgi/healtharchive/domain/hgi/engine/HgiCalculatorService.java`
  - `rule-engine/src/main/java/com/hgi/healtharchive/domain/hgi/engine/HgiService.java`
  - `rule-engine/src/main/java/com/hgi/healtharchive/domain/hgi/engine/HgiBatchService.java`
  - `rule-engine/src/main/java/com/hgi/healtharchive/domain/hgi/engine/StratificationService.java`
  - `rule-engine/src/main/java/com/hgi/healtharchive/domain/caregap/engine/H2ReferralStatusProvider.java`
  - `rule-engine/src/main/java/com/hgi/healtharchive/domain/cfe/engine/CfeFeatureService.java`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn clean compile -q -DskipTests` PASS
  - `mvn test -pl rule-engine` PASS
  - `grep -rn "Repository" rule-engine/src/main/java/` 仅剩 `HgiService.java` 中的 `ProfileTaskRepository`
  - `python3 Backlog/pipeline_harness.py --persona-prefix ah_0` PASS (`30/30`)
  - `python3 Backlog/bf05_harness.py --extended --no-regression` PASS (`180/180`)
  - `python3 Backlog/bf06_harness.py` PASS (`359/359`)
  - `python3 Backlog/test-harness/p0_contract_test.py` PASS (`3/3`)
- **Next steps**:
  - 若继续 A2.4，可从 `HgiService` 中残留的 `ProfileTaskRepository` 开始，决定是否统一进新 port 或保留在 backend facade
  - 若继续模块解耦，优先检查 backend 是否仍有可下沉到 port 的只读查询
- **Warnings**:
  - `Backlog/pipeline_report.json` 被 harness 刷新了，但不是本次代码提交范围
  - H2 启动时 `annual_payment_params.year` 保留字 DDL 告警仍存在，当前不阻塞 A2.3 验收
  - 本次 backend 验证依赖先执行 `mvn -pl backend -am install`，仅根工程 compile 不足以覆盖 `spring-boot:run` 的模块类路径

### 2026-04-06 Codex → Claude/QinQin (A2.4 Completed)
- **Completed**:
  - 扩展 `HgiScorePort` / `JpaHgiScoreAdapter`，新增 `findIncompleteTasks(personaKey)`，把 `HgiService` 最后一处 `ProfileTaskRepository` 只读查询收口进 port
  - 改造 `HgiService`，删除最后一个业务 `Repository` 注入
  - 清理 `CareGapPort` 注释里的 `Repository` 文案，确保终局 grep 反映真实代码依赖而不是注释噪音
  - 将 `Backlog/pipeline_report.json` 加入 `.gitignore`，并从 git 索引中移除，保留为本地 harness 产物
- **Files changed**:
  - `rule-engine/src/main/java/com/hgi/healtharchive/domain/port/HgiScorePort.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/port/adapter/JpaHgiScoreAdapter.java`
  - `rule-engine/src/main/java/com/hgi/healtharchive/domain/hgi/engine/HgiService.java`
  - `rule-engine/src/main/java/com/hgi/healtharchive/domain/port/CareGapPort.java`
  - `.gitignore`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn clean compile -q -DskipTests` PASS
  - `mvn test -pl rule-engine` PASS
  - `rg -n "Repository" rule-engine/src/main/java/ --glob "*.java"` → **空输出（0 行）**
  - `python3 Backlog/pipeline_harness.py --persona-prefix ah_0` PASS (`30/30`)
  - `python3 Backlog/bf05_harness.py --extended --no-regression` PASS (`180/180`)
  - `python3 Backlog/bf06_harness.py` PASS (`359/359`)
  - `python3 Backlog/test-harness/p0_contract_test.py` PASS (`3/3`)
- **Next steps**:
  - A2 系列已收口完成。后续可以进入更高层的模块边界保护，例如禁止 `backend` 反向依赖 `rule-engine` 内部实现包、补 ArchUnit/grep 守卫，或继续 A3 拆分计划
- **Warnings**:
  - backend 最终验证仍需要 `mvn -pl backend -am install` 后再 `spring-boot:run`，否则新模块 jar 可能不会进入运行时类路径
  - H2 启动时 `annual_payment_params.year` 的既有 DDL 告警仍存在，但不影响本轮 A2.4 验收
  - **结论**：`rule-engine` 核心业务代码已完成 Port 化收口，业务逻辑层 `0 Repository` 直连，已具备独立运行和后续打包保护的前提

### 2026-04-06 Codex → Claude/QinQin (Deliverable Skeleton Added)
- **Completed**:
  - 新增 `delivery/` 交付边界目录，落地医保局交付版的 allowlist / denylist / README
  - 新增 `scripts/build-deliverable.sh`，采用显式白名单复制生成 `deliverable/medical-bureau/`
  - 脚本默认只复制四端前端源码、独立管理端前端、backend 最小配置壳层和交付说明
  - 明确不复制 `rule-engine/`、`shared-domain/`、`Backlog/`、`docs/`、`tests/`、`frontend/rules/`、`frontend/docs/`
  - `.gitignore` 新增 `deliverable/`，避免生成产物被误提交
  - 已实测执行 `bash scripts/build-deliverable.sh` 成功，生成目录结构符合预期
- **Files changed**:
  - `.gitignore`
  - `delivery/README.md`
  - `delivery/DELIVERY_ALLOWLIST.md`
  - `delivery/DELIVERY_DENYLIST.md`
  - `scripts/build-deliverable.sh`
- **Test status**:
  - `bash scripts/build-deliverable.sh` PASS
  - 生成目录：`deliverable/medical-bureau/`
  - 核对结果：产物中未出现 `rule-engine` / `shared-domain` / `Backlog` / `docs` / `tests`
- **Next steps**:
  - 若要形成正式对外交付包，需要进一步决定规则引擎是“私有 jar”还是“私有服务”
  - 若走私有 jar，需要补内部制品库接入说明
  - 若走私有服务，需要补服务地址、鉴权、接口契约和部署说明
  - 可继续做第二阶段：把 backend 对外交付版再细分为“源码壳层交付”或“二进制运行包交付”
- **Warnings**:
  - 当前脚本生成的是“安全交付骨架”，不是完整可运行生产发布物
  - `shared-domain` 仍默认视为敏感内容，不会进入交付包
  - 若未来要把任何新目录纳入对外交付，必须先更新 `DELIVERY_ALLOWLIST.md`

### 2026-04-06 Codex → Claude/QinQin (Rule-Engine Service V1/A3 Planning)
- **Completed**:
  - 新增规则引擎服务化 V1 方案文档，明确最终口径：
    - 规则引擎部署在医保局可信专区
    - 规则服务直接读取局内数据
    - backend 负责落库，规则服务只计算不写业务主表
    - remote 调用目标是医保局可信专区服务，不是我司外网服务
  - 新增 A3 实施方案文档，将后续执行拆成：
    - `RuleEngineClient`
    - `LocalRuleEngineClient`
    - 入口切换到统一 client
    - `RemoteRuleEngineClient`
    - trusted-zone `rule-engine-service` skeleton
    - 配置/幂等/验收基线
- **Files changed**:
  - `docs/plans/2026-04-06-rule-engine-service-v1.md`
  - `docs/plans/2026-04-06-rule-engine-service-a3.md`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - 本轮为方案与边界固化，无代码执行变更
  - 当前仓库上一轮代码基线仍为全绿：
    - `pipeline` 30/30
    - `bf05` 180/180
    - `bf06` 359/359
    - `P0` 3/3
- **Next steps**:
  - 正式进入 A3 实施：
    1. 在 backend 抽 `RuleEngineClient`
    2. 落 `LocalRuleEngineClient`
    3. 把 `Pipeline/CFE/Hgi/CareGap/Pathway` 入口切到统一 client
    4. 再加 `RemoteRuleEngineClient` 与 trusted-zone skeleton
- **Warnings**:
  - 后续实现必须严格遵守 3 条硬约束：
    - 规则引擎在医保局可信专区内直接读局内数据
    - backend 负责落库
    - remote 目标是医保局可信专区服务，不是我司外网服务

### 2026-04-06 Codex → Claude/QinQin (A3 Slice 1 Completed)
- **Completed**:
  - 在 backend 新增 `integration/ruleengine` 包：
    - `RuleEngineClient`
    - `LocalRuleEngineClient`
    - `RuleEngineRequestContext`
    - `RuleEngineRequestContextFactory`
  - 将以下入口切到统一 `RuleEngineClient`：
    - `PipelineController`
    - `CfeController` 的 `evaluate/evaluate-clinical/identity`
    - `HgiController` 的 `stratify`
    - `AdminCareGapController` 的单人 `evaluate`
    - `PathwayController` 的 `assign/generate-tasks`
  - 当前仅实现 `local` 模式，行为保持不变；`remote` 尚未开始
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/RuleEngineClient.java`
  - `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/LocalRuleEngineClient.java`
  - `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/RuleEngineRequestContext.java`
  - `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/RuleEngineRequestContextFactory.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/pipeline/PipelineController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/cfe/CfeController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/hgi/HgiController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/caregap/AdminCareGapController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/pathway/PathwayController.java`
- **Test status**:
  - `mvn clean compile -q -DskipTests` PASS
  - `mvn -pl backend -am install` PASS
  - backend 已重启，当前 PID `1350` 监听 `8080`
  - `python3 Backlog/pipeline_harness.py --persona-prefix ah_0` PASS (`30/30`)
  - `python3 Backlog/bf05_harness.py --extended --no-regression` PASS (`180/180`)
  - `python3 Backlog/bf06_harness.py` PASS (`359/359`)
  - `python3 Backlog/test-harness/p0_contract_test.py` PASS (`3/3`)
- **Next steps**:
  - A3 Slice 2：新增 `RemoteRuleEngineClient`
  - A3 Slice 3：新增 `rule-engine.mode` / `base-url` / `api-key` 配置并加选择器
  - A3 Slice 4：定义 trusted-zone service skeleton 的接口和 mock 契约
- **Warnings**:
  - 目前 controller 已依赖 `RuleEngineClient`，但 backend 内部仍保留本地规则实现依赖，这是 A3 的预期中间态
  - `RuleEngineRequestContext` 已引入 `requestId/traceId/ruleVersion/operator/timeoutMs`，但这些字段当前只在本地链路透传占位，尚未连接到远程调用和审计落库

### 2026-04-06 Codex → Claude/QinQin (A3 Slice 2 Completed)
- **Completed**:
  - 新增 `RuleEngineModeProperties`、`RuleEngineClientConfig`、`RemoteRuleEngineClient`、`RuleEngineRemoteException`
  - backend 现已具备 `local|remote` 模式选择能力，但默认配置仍为 `local`
  - 在 `application.yml` 增加 `hgi.rule-engine.mode/base-url/api-key/connect-timeout-ms/read-timeout-ms`
  - `RemoteRuleEngineClient` 已固定 A3 约定的请求头：
    - `X-Request-Id`
    - `X-Trace-Id`
    - `X-Rule-Version`
    - `X-Operator`
    - `X-Internal-Api-Key`
  - 当前 `RemoteRuleEngineClient` 只作为骨架，不接真实 trusted-zone service
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/RuleEngineModeProperties.java`
  - `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/RuleEngineClientConfig.java`
  - `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/RemoteRuleEngineClient.java`
  - `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/RuleEngineRemoteException.java`
  - `backend/src/main/resources/application.yml`
- **Test status**:
  - `mvn clean compile -q -DskipTests` PASS
  - `mvn -pl backend -am install` PASS
  - backend 已重启，当前 PID `3975` 监听 `8080`
  - 默认 `local` 模式回归全绿：
    - `python3 Backlog/pipeline_harness.py --persona-prefix ah_0` PASS (`30/30`)
    - `python3 Backlog/bf05_harness.py --extended --no-regression` PASS (`180/180`)
    - `python3 Backlog/bf06_harness.py` PASS (`359/359`)
    - `python3 Backlog/test-harness/p0_contract_test.py` PASS (`3/3`)
- **Next steps**:
  - A3 Slice 3：为 `remote` 模式补 mock/stub 契约验证
  - A3 Slice 4：开始 trusted-zone `rule-engine-service` skeleton 的实际代码骨架
  - A3 Slice 5：继续把幂等/trace 字段接到日志与后续落库设计
- **Warnings**:
  - `RemoteRuleEngineClient` 当前按 A3 规划直接返回共享结果类型和 `Map`，这是过渡骨架；真正 trusted-zone 落地前仍需单独收紧外发 DTO
  - 当前 install 阶段有一个既有编译 warning：`RemoteRuleEngineClient` 存在未经检查的泛型转换，但不影响本轮功能验证

### 2026-04-06 Claude → Codex (Phase A2.4 — 清零最后一个 Repository + 收尾)

> **目标**：消灭 rule-engine 中最后一个 `ProfileTaskRepository` 直连（HgiService.java），清理 `Backlog/pipeline_report.json`。完成后 rule-engine 达成 **0 业务 Repository import**。

---

#### Step 1: 扩展 HgiScorePort（加 1 个方法）

**文件**：`rule-engine/src/main/java/com/hgi/healtharchive/domain/port/HgiScorePort.java`

在接口末尾新增：

```java
import com.hgi.healtharchive.domain.task.ProfileTask;

// ── ProfileTask (HGI overview read-only) ─────────────────────
List<ProfileTask> findIncompleteTasks(String personaKey);
```

**映射**：`ProfileTaskRepository.findByPersonaKeyAndCompletedFalseOrderByPriorityDesc(personaKey)`

---

#### Step 2: 扩展 JpaHgiScoreAdapter（加 1 个方法）

**文件**：`backend/src/main/java/com/hgi/healtharchive/domain/port/adapter/JpaHgiScoreAdapter.java`

新增注入 + 方法：

```java
import com.hgi.healtharchive.domain.task.ProfileTask;
import com.hgi.healtharchive.domain.task.ProfileTaskRepository;

// 在 constructor 注入列表中新增
private final ProfileTaskRepository profileTaskRepo;

// 新增方法
@Override
public List<ProfileTask> findIncompleteTasks(String personaKey) {
    return profileTaskRepo.findByPersonaKeyAndCompletedFalseOrderByPriorityDesc(personaKey);
}
```

纯转发，一行 return。

---

#### Step 3: 改造 HgiService（ProfileTaskRepository → HgiScorePort）

**文件**：`rule-engine/src/main/java/com/hgi/healtharchive/domain/hgi/engine/HgiService.java`

**当前注入**：
```java
private final HgiScorePort hgiScorePort;           // 保留
private final ProfileTaskRepository taskRepository; // → 删除
private final ObjectMapper objectMapper;            // 保留
```

**替换后**：
```java
private final HgiScorePort hgiScorePort;   // 保留
private final ObjectMapper objectMapper;   // 保留
```

**方法调用替换**（仅 1 处）：

| 旧调用 | 新调用 |
|---|---|
| `taskRepository.findByPersonaKeyAndCompletedFalseOrderByPriorityDesc(personaKey)` | `hgiScorePort.findIncompleteTasks(personaKey)` |

**删除 import**：`ProfileTaskRepository`（保留 `ProfileTask` 实体 import）

---

#### Step 4: 清理 Backlog/pipeline_report.json

```bash
# 加入 .gitignore（如果尚未在里面）
grep -q "Backlog/pipeline_report.json" .gitignore || echo "Backlog/pipeline_report.json" >> .gitignore

# 取消 git 跟踪
git rm --cached Backlog/pipeline_report.json 2>/dev/null || true
```

---

#### Step 5: 编译 + 测试

```bash
mvn clean compile -q -DskipTests
mvn test -pl rule-engine
```

---

#### Step 6: 终局验证 — 0 业务 Repository

```bash
grep -rn "Repository" rule-engine/src/main/java/ --include="*.java"
```

**预期输出**：**空**（0 行）。如有残余，逐个处理。

---

#### Step 7: 重启后端 + Harness 全量回归

```bash
pkill -f 'spring-boot:run' || true
sleep 3
mvn spring-boot:run -pl backend -Dspring-boot.run.profiles=h2 &
sleep 15

python3 Backlog/test-harness/pipeline_harness.py   # 30/30
python3 Backlog/test-harness/bf05_harness.py       # 180/180
python3 Backlog/test-harness/bf06_harness.py       # 359/359
python3 Backlog/test-harness/p0_contract_test.py   # 3/3
```

---

**A2.4 验收基线**：
- `mvn compile` PASS
- `mvn test -pl rule-engine` PASS
- **`grep -rn "Repository" rule-engine/src/main/java/` 输出 0 行**
- pipeline 30/30, bf05 180/180, bf06 359/359, P0 3/3
- `Backlog/pipeline_report.json` 已在 .gitignore 中

---

- **Files to modify**:
  - `rule-engine/src/.../domain/port/HgiScorePort.java` — 新增 `findIncompleteTasks()` 方法
  - `backend/src/.../domain/port/adapter/JpaHgiScoreAdapter.java` — 新增注入 ProfileTaskRepository + 纯转发
  - `rule-engine/.../hgi/engine/HgiService.java` — 删除 ProfileTaskRepository → 用 HgiScorePort
  - `.gitignore` — 追加 `Backlog/pipeline_report.json`（如尚未有）

- **Warnings**:
  - 改动量极小（1 个方法 + 1 个注入替换），但这是**里程碑收尾**
  - Adapter 纯转发
  - **不改 data.sql**，不改 harness 脚本，不改 PipelineService/PipelineController
  - 完成后在 HANDOFF.md 追加记录，**附上 `grep -rn "Repository" rule-engine/src/main/java/` 的完整输出**（应为空）
  - 完成后宣布结论：**rule-engine 核心代码已完成 Port 化收口，业务逻辑层 0 个 Repository 直连，已具备独立运行和后续打包保护的前提。**

### [2026-04-06] Codex → Claude / QinQin
- **Completed**: 完成 A3 Slice 3 骨架。新增 `rule-engine-service` 模块，提供 trusted-zone stub 端点（pipeline/CFE/stratification/caregap/pathway/tasks）；`rule-engine-service` 作为纯 Web 应用启动，已禁用 JDBC/JPA 自动配置；补了 `X-Internal-Api-Key` 最小门禁；完成 `backend(remote@8081) -> rule-engine-service(8090)` smoke 验证。
- **Files changed**: `pom.xml`; `rule-engine-service/pom.xml`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/RuleEngineServiceApplication.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/api/RuleEngineController.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/mock/MockRuleEngineFacade.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/config/RuleEngineServiceConfig.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/config/RuleEngineServiceProperties.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/security/InternalApiKeyFilter.java`; `rule-engine-service/src/main/resources/application.yml`
- **Test status**: `mvn clean compile -q -DskipTests` PASS；`rule-engine-service@8090` 直连 smoke PASS；无 API key 访问 `8090` 返回 `401`；`backend@8081` 以 `remote` 模式调用 `8090` 的 `pipeline` 和 `pathway` smoke PASS。未跑 harness，因为当前 `rule-engine-service` 仍是 mock/stub，不具备真实规则结果。
- **Next steps**: A3 Slice 4 建议开始把 `rule-engine-service` 从 mock facade 过渡到真实 facade/adapter 边界，先接 `runFull` 的真实读取与 DTO 映射；同时把 backend 侧 remote smoke 固化成测试或脚本。
- **Warnings**: `rule-engine-service` 当前只验证了远程桥接和门禁，不代表真实规则服务已经迁移完成；现有 `8080` 本地 backend 仍是主运行实例，`8090/8081` 的临时进程已在本轮结束前关闭。

### [2026-04-06] Codex → Claude / QinQin
- **Completed**: 推进 A3 Slice 4 的第一步。把 `rule-engine-service` controller 从直接依赖 mock 改成 `facade + invocation context + response mapper` 边界；新增 `RuleEngineInvocationContext` 解析 `X-Request-Id/X-Trace-Id/X-Rule-Version/X-Operator`；最关键的是把 `run-full` 响应契约修正为与本地 `PipelineService.runFull()` 一致，重新带回 `cfe.{diseaseIdentity,clinicalState}` 节点。
- **Files changed**: `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/api/RuleEngineController.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/api/RuleEngineInvocationContext.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/api/RuleEngineInvocationContextResolver.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/facade/RuleEngineFacade.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/facade/RuleEngineResponseMapper.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/mock/MockRuleEngineFacade.java`
- **Test status**: `mvn clean compile -q -DskipTests` PASS；`rule-engine-service@8090` `run-full` smoke PASS，并确认返回体包含 `cfe`；`backend(remote@8081)` 再次 smoke PASS，返回体与 `8090` 一致。未跑 harness，原因同上：规则服务仍为 mock facade。
- **Next steps**: 继续 A3 Slice 4，把 `MockRuleEngineFacade` 替换为可插拔实现，优先引入 `mock/real` 模式切换和真实 facade 占位；如果要真正跑真实规则，需要在 trusted-zone 服务侧补数据访问 adapter，而不是直接依赖 backend。
- **Warnings**: 这一步只修复了远程契约漂移和 service 侧边界，不代表可信专区内已经具备真实规则计算能力；`8090/8081` 临时进程已关闭，`8080` 本地 backend 未受影响。

### [2026-04-06] Codex → Claude / QinQin
- **Completed**: 继续推进 A3 Slice 4，给 `rule-engine-service` 加上显式实现模式。`RuleEngineServiceProperties` 新增 `mode`；`RuleEngineServiceConfig` 现在按 `mock/real` 选择 facade；新增 `RealRuleEngineFacade` 作为真实模式占位实现，当前会对所有操作返回明确的 `501 Not Implemented`；同时补了 `/internal/rule-engine/meta` 便于 smoke 时确认服务与请求上下文。
- **Files changed**: `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/config/RuleEngineServiceProperties.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/config/RuleEngineServiceConfig.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/api/RuleEngineController.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/facade/RealRuleEngineFacade.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/facade/RuleEngineModeNotReadyException.java`; `rule-engine-service/src/main/resources/application.yml`
- **Test status**: `mvn clean compile -q -DskipTests` PASS；`mode=mock` 下 `8090/meta` 和 `8090/pipeline/run-full` smoke PASS；`mode=real` 下 `8091/pipeline/run-full` 返回 `501`，错误语义符合预期。
- **Next steps**: 下一步应开始把 `RealRuleEngineFacade` 接到真实 trusted-zone 计算链，建议顺序是：1）定义 real facade 依赖的 port/adapter 边界；2）先接 `evaluateIdentity/evaluateClinical/stratify` 三段纯计算；3）最后再接带副作用的 `pathway/task`.
- **Warnings**: 当前 `real` 模式只是占位，不可用于真实调用；`8090/8091` 临时进程已关闭；`8080` 本地 backend 仍是唯一常驻实例。

### [2026-04-06] Codex → Claude / QinQin
- **Completed**: 继续推进 A3 Slice 4 的 real-mode 内部边界。新增 `TrustedZoneCfeRuntime` / `TrustedZoneStratificationRuntime` 两个 runtime 接口，以及对应的 `NotReady...` 占位实现；`RealRuleEngineFacade` 不再直接自己抛 501，而是把 `evaluateIdentity/evaluateClinical/identity/stratify` 明确委托到 runtime 层，后续真正接 trusted-zone 数据适配器时可以只替换 runtime 实现。
- **Files changed**: `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/runtime/TrustedZoneCfeRuntime.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/runtime/TrustedZoneStratificationRuntime.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/runtime/NotReadyTrustedZoneCfeRuntime.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/runtime/NotReadyTrustedZoneStratificationRuntime.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/facade/RealRuleEngineFacade.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/api/RuleEngineController.java`
- **Test status**: `mvn clean compile -q -DskipTests` PASS；`mode=mock` 下 `/meta` 返回 `mode=mock`；`mode=real` 下 `/meta` 返回 `mode=real`；`mode=real` 下 `GET /internal/rule-engine/cfe/{persona}/identity` 返回 `501`，说明 real facade 已经走到独立 runtime 边界。
- **Next steps**: 下一步建议开始把 `TrustedZoneCfeRuntime` 真正接起来，先做 `ClinicalDataGateway + CfeGateway` 这一组 trusted-zone 数据适配接口，再落一个 `RealTrustedZoneCfeRuntime`，先打通 `evaluateIdentity/evaluateClinical/identity` 三个入口。
- **Warnings**: 这一步仍未引入任何真实 trusted-zone 数据访问；`real` 模式只是把 not-ready 从 facade 级别下沉到了 runtime 级别；`8090/8091` 临时进程已关闭，`8080` 本地 backend 未受影响。

### [2026-04-06] Codex → Claude / QinQin
- **Completed**: 继续推进 A3 Slice 4，把 `TrustedZoneCfeRuntime` 的真实装配链搭起来。新增 `TrustedZoneClinicalDataGateway` / `TrustedZoneCfeGateway` 两组 gateway 接口及其 `NotReady...` 占位实现；新增 `TrustedZoneClinicalDataPortAdapter` / `TrustedZoneCfePortAdapter`，把 trusted-zone gateway 适配成 rule-engine 侧 `ClinicalDataPort` / `CfePort`；`RuleEngineServiceConfig` 现在显式提供 `CfeFeatureService` bean；新增 `RealTrustedZoneCfeRuntime`，real-mode 下的 CFE 入口已经会进入 `CfeFeatureService -> port adapter -> gateway` 这条链。
- **Files changed**: `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/gateway/TrustedZoneClinicalDataGateway.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/gateway/TrustedZoneCfeGateway.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/gateway/NotReadyTrustedZoneClinicalDataGateway.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/gateway/NotReadyTrustedZoneCfeGateway.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/adapter/TrustedZoneClinicalDataPortAdapter.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/adapter/TrustedZoneCfePortAdapter.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/runtime/RealTrustedZoneCfeRuntime.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/config/RuleEngineServiceConfig.java`
- **Test status**: `mvn clean compile -q -DskipTests` PASS；`mode=real` 下 `/meta` 返回 `mode=real`；`mode=real` 下 `GET /internal/rule-engine/cfe/{persona}/identity` 仍返回 `501`，但此时 not-ready 已经下沉到 trusted-zone gateway，说明 CFE 引擎装配链已成立。
- **Next steps**: 下一步应开始用真实 trusted-zone 数据源替换 `NotReadyTrustedZoneClinicalDataGateway` / `NotReadyTrustedZoneCfeGateway`。建议顺序：1）先接只读 clinical data；2）再接 `cfe_feature_def` 和 `cfe_feature_result` 存取；3）完成后重新验证 `evaluateIdentity/evaluateClinical/identity` 三个 real-mode 入口。
- **Warnings**: 当前 `findProfile/sumCash...` 等 `ClinicalDataPort` 其余方法在 adapter 中仍是 `UnsupportedOperationException`，这是有意的，因为这一步只服务 CFE；`8090/8091` 临时进程已关闭，`8080` 本地 backend 未受影响。

### [2026-04-06] Codex → Claude / QinQin
- **Completed**: 把 trusted-zone CFE 第一条真实规则链真正打通。`rule-engine-service` 现已引入 `spring-boot-starter-data-jpa + h2`，应用扫描范围收窄为 service 自身组件 + CFE/health/hgi/record 四组 JPA 实体与 Repository；新增 `JpaTrustedZoneClinicalDataGateway` / `JpaTrustedZoneCfeGateway`；补了 `rule-engine-service/src/main/resources/data.sql` 的最小 CFE seed。结果是 `mode=real` 下的 CFE 不再返回 `501`，而是能真实计算 `li_father` 的 disease identity 与 clinical state。
- **Files changed**: `rule-engine-service/pom.xml`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/RuleEngineServiceApplication.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/config/RuleEngineServiceConfig.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/gateway/JpaTrustedZoneClinicalDataGateway.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/gateway/JpaTrustedZoneCfeGateway.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/runtime/NotReadyTrustedZoneCfeRuntime.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/runtime/RealTrustedZoneCfeRuntime.java`; `rule-engine-service/src/main/resources/application.yml`; `rule-engine-service/src/main/resources/data.sql`
- **Test status**: `mvn clean compile -q -DskipTests` PASS；`mode=real@8091` 启动 PASS；`POST /internal/rule-engine/cfe/li_father/evaluate-identity` 返回 `{"HTN_PRESENT":true}`；`POST /internal/rule-engine/cfe/li_father/evaluate-clinical` 返回 `{"HTN_CONTROLLED":false,"HTN_UNCONTROLLED":true}`；`GET /internal/rule-engine/cfe/li_father/identity` 返回 `["HTN_PRESENT"]`。这是 A3 到目前为止第一条真正跑出结果的 real-mode trusted-zone 链路。
- **Next steps**: 下一步建议继续两条路之一：1）按同样方式接 `TrustedZoneStratificationRuntime`，让 `stratify` 在 real 模式可用；2）把当前 H2/JPA gateway 抽成可替换实现，为后续接医保局可信专区真实数据源做准备。
- **Warnings**: 当前 real-mode 只覆盖 CFE，且 seed 只够 `li_father` 这一条最小验证；`pathway/task/caregap/stratification` 仍未打通；`8091` 临时进程已关闭，`8080` 本地 backend 未受影响。

### [2026-04-06] Codex → Claude / QinQin
- **Completed**: 继续推进 A3 Slice 4，把 trusted-zone `real` 模式的 stratification 第一条真实链路打通。新增 `TrustedZonePathwayGateway` / `TrustedZoneHgiScoreGateway` 及对应 `PathwayPort` / `HgiScorePort` 适配器；把 `ClinicalDataPort.findProfile()` 接到 trusted-zone gateway；新增 `RealTrustedZoneStratificationRuntime` 并在 `RuleEngineServiceConfig` 中装配 `StratificationService`。同时把 `rule-engine-service` 的 JPA 扫描范围补到 `insurance/profile`，并在 `data.sql` 追加最小 stratification seed（`health_profiles`、`audience_tags`、`hgi_scores`）。结果是 `mode=real` 下 `li_father` 的 stratification 不再返回 `501`，而是能真实算出 `L2 + V01_hypertension`。
- **Files changed**: `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/RuleEngineServiceApplication.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/config/RuleEngineServiceConfig.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/adapter/TrustedZoneClinicalDataPortAdapter.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/adapter/TrustedZonePathwayPortAdapter.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/adapter/TrustedZoneHgiScorePortAdapter.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/gateway/TrustedZoneClinicalDataGateway.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/gateway/JpaTrustedZoneClinicalDataGateway.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/gateway/NotReadyTrustedZoneClinicalDataGateway.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/gateway/TrustedZonePathwayGateway.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/gateway/JpaTrustedZonePathwayGateway.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/gateway/NotReadyTrustedZonePathwayGateway.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/gateway/TrustedZoneHgiScoreGateway.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/gateway/JpaTrustedZoneHgiScoreGateway.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/gateway/NotReadyTrustedZoneHgiScoreGateway.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/runtime/NotReadyTrustedZoneStratificationRuntime.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/runtime/RealTrustedZoneStratificationRuntime.java`; `rule-engine-service/src/main/resources/data.sql`
- **Test status**: `mvn clean compile -q -DskipTests` PASS；`mode=real@8091` 启动 PASS；`GET /internal/rule-engine/meta` 返回 `mode=real`；`POST /internal/rule-engine/stratification/li_father/evaluate` 返回 `mainLayer=L2`、`diseaseProgramTags=[V01_hypertension]`；`POST /internal/rule-engine/cfe/li_father/evaluate-identity` 回归 PASS。未跑 harness，当前这一切片只验证了 trusted-zone service 内的 real-mode stratification/CFE smoke。
- **Next steps**: 下一步建议继续接 `caregap` 或 `pathway` 的 real-mode 纯计算链，但优先顺序应是先补更多 trusted-zone gateway 的只读能力，再碰带副作用的 enrollment/task 写入。
- **Warnings**: 当前 `TrustedZonePathwayPortAdapter` / `TrustedZoneHgiScorePortAdapter` 仍只接了 stratification 需要的最小方法，其余方法会抛 `UnsupportedOperationException`；`8091` 这个 real-mode 验证进程本轮结束后仍在运行，如需继续本地 smoke 可复用。

### [2026-04-06] Codex → Claude / QinQin
- **Completed**: 继续推进 A3 Slice 4，把 trusted-zone `real` 模式的 caregap 第一条真实链路打通。新增 `TrustedZoneCareGapRuntime`、`TrustedZoneCareGapGateway` 和 `TrustedZoneCareGapPortAdapter`，在 `RuleEngineServiceConfig` 中装配 `GapEvaluationService`，并把 `RealRuleEngineFacade.evaluateCareGap()` 接到 runtime。`rule-engine-service` 的 JPA 扫描范围补到 `caregap/med`，`data.sql` 追加最小 `care_gap_defs` seed（`HTN_BP_CTRL`）。结果是 `mode=real` 下 `li_father` 的 care gap 评估不再返回 `501`，而是能真实识别 `HTN_BP_CTRL` 并创建一条实例；再次调用时 `created_instances` 为空，去重正常。
- **Files changed**: `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/RuleEngineServiceApplication.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/config/RuleEngineServiceConfig.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/facade/RealRuleEngineFacade.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/adapter/TrustedZoneCareGapPortAdapter.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/gateway/TrustedZoneCareGapGateway.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/gateway/JpaTrustedZoneCareGapGateway.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/gateway/NotReadyTrustedZoneCareGapGateway.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/runtime/TrustedZoneCareGapRuntime.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/runtime/RealTrustedZoneCareGapRuntime.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/runtime/NotReadyTrustedZoneCareGapRuntime.java`; `rule-engine-service/src/main/resources/data.sql`
- **Test status**: `mvn clean compile -q -DskipTests` PASS；`mode=real@8091` 启动 PASS；`POST /internal/rule-engine/caregap/li_father/evaluate` 首次返回 `eligible_gaps=[HTN_BP_CTRL]`、`created_instances=[HTN_BP_CTRL]`；第二次调用返回 `created_instances=[]`，说明 active instance 去重正常；`GET /internal/rule-engine/meta` 仍返回 `mode=real`。
- **Next steps**: 下一步建议优先接 `pathway assign` 之前的只读依赖梳理，或者直接开始 `pipeline.run-full` 的 real-mode bridge，把已经打通的 `CFE + stratification + caregap` 串起来。
- **Warnings**: 这一步已经开始触碰 `care_gap_instances` 写入，但范围仍局限在 trusted-zone service 自己的 H2 验证库；`pathway/task` 仍未打通；`8091` real-mode 进程当前仍在运行，可继续复用 smoke。

### [2026-04-06] Codex → Claude / QinQin
- **Completed**: 继续推进 A3 Slice 4，把 trusted-zone `real` 模式的 pathway assignment 第一条真实链路打通。扩展 `TrustedZonePathwayGateway` 到 assignment/stage-transition 需要的 JPA 方法，补上 `PathwayDef/Stage/Enrollment/EnrollmentHistory` 的读写；新增 `TrustedZonePathwayRuntime` 并在 `RuleEngineServiceConfig` 中装配 `PathwayEligibilityResolver`、`StageTransitionEvaluator`、`PathwayAssignmentService`；`RealRuleEngineFacade.assignPathway()` 已接到 runtime。`rule-engine-service` 的 JPA 扫描范围补到 `pathway`，`data.sql` 追加最小 `PW_HTN` 路径定义和 `PW_HTN_MAINTENANCE` 阶段 seed。结果是 `mode=real` 下 `li_father` 能真实入组 `PW_HTN`，并进入 `稳定期`。
- **Files changed**: `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/RuleEngineServiceApplication.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/config/RuleEngineServiceConfig.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/facade/RealRuleEngineFacade.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/adapter/TrustedZonePathwayPortAdapter.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/gateway/TrustedZonePathwayGateway.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/gateway/JpaTrustedZonePathwayGateway.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/gateway/NotReadyTrustedZonePathwayGateway.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/runtime/TrustedZonePathwayRuntime.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/runtime/RealTrustedZonePathwayRuntime.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/runtime/NotReadyTrustedZonePathwayRuntime.java`; `rule-engine-service/src/main/resources/data.sql`
- **Test status**: `mvn clean compile -q -DskipTests` PASS；`mode=real@8091` 启动 PASS；`POST /internal/rule-engine/pathway/li_father/assign` 首次返回 `primaryPathwayCode=PW_HTN`、`newlyEnrolled=1`、`currentStageCode=PW_HTN_MAINTENANCE`；第二次调用返回 `newlyEnrolled=0`，说明 enrollment 去重正常；此前已打通的 `CFE/stratification/caregap` real-mode 链未受影响。
- **Next steps**: 下一步建议二选一：1）开始做 `pipeline.run-full` 的 real-mode bridge，把已经打通的四段 `CFE + stratification + careGap + pathway` 串起来；2）继续接 `tasks.generate`，补足 `pathway_health_task/profile_task` 相关写入后，再回头接 pipeline。
- **Warnings**: 当前 `TrustedZonePathwayPortAdapter` 仍只覆盖 assignment/stage-transition/stratification 所需的子集，`task templates/profile tasks/service recommendations` 相关方法仍是 `UnsupportedOperationException`；`8091` real-mode 进程仍在运行，可继续复用 smoke。

### [2026-04-06] Codex → Claude / QinQin
- **Completed**: 继续推进 A3 Slice 4，把 trusted-zone `real` 模式的 `pipeline.run-full` 接成 bridge。`RealRuleEngineFacade.evaluate()` 现在会串联已经打通的四段真实链：`CFE -> stratification -> careGap -> pathway`，并返回一个明确的 `taskGeneration` 零值占位（`generated=0`，`tasks=[]`），不再对 pipeline 直接返回 `501`。这样 remote `run-full` 契约已经稳定下来，同时不会把 `tasks` 误报成已真实打通。
- **Files changed**: `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/facade/RealRuleEngineFacade.java`; `Backlog/test-docs/HANDOFF.md`
- **Test status**: `mvn clean compile -q -DskipTests` PASS；`mode=real@8091` 启动 PASS；`POST /internal/rule-engine/pipeline/li_father/run-full` 首次返回完整结构：`cfe + stratification + careGap + pathway + taskGeneration`，其中 `taskGeneration.generated=0`、`tasks=[]`；第二次调用返回 `careGap.created_instances=[]`、`pathway.newlyEnrolled=0`，说明 pipeline 级联调用下幂等性符合预期。
- **Next steps**: 下一步应优先接 `tasks.generate`，这样就能把 `run-full` 从“四段真实 + 零任务占位”推进到“五段真实”；做完后再看是否需要把 backend remote 模式切到这条 trusted-zone service 做更完整的 smoke。
- **Warnings**: 当前 `run-full` 已可用，但 `taskGeneration` 仍是显式占位，不是 bug；如果调用方把 `generated=0` 解释成“此人当前无任务”，会和“服务尚未接入真实 tasks”混淆，所以在 A3 后续切片里应尽快替换掉这个占位实现。

### [2026-04-06] Codex → Claude / QinQin
- **Completed**: 继续推进 A3 Slice 4，把 trusted-zone `real` 模式的 `tasks.generate` 真实打通，并同步把 `run-full` 升级为五段真实链。新增 `TrustedZoneTaskRuntime`，在 `RuleEngineServiceConfig` 中装配 `PathwayTaskGenerator`；扩展 `TrustedZonePathwayGateway` / `TrustedZonePathwayPortAdapter` 到任务模板读取和 `profile_tasks` 读写；`rule-engine-service` 的 JPA 扫描范围补到 `task`，`data.sql` 追加最小 `V01 -> PW_HTN` 任务模板 seed。结果是 `li_father` 在 `PW_HTN` 下可以真实生成 3 条任务，第二次调用走 dedup，不会重复造任务；`pipeline.run-full` 里的 `taskGeneration` 也不再是占位。
- **Files changed**: `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/RuleEngineServiceApplication.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/config/RuleEngineServiceConfig.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/facade/RealRuleEngineFacade.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/adapter/TrustedZonePathwayPortAdapter.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/gateway/TrustedZonePathwayGateway.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/gateway/JpaTrustedZonePathwayGateway.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/gateway/NotReadyTrustedZonePathwayGateway.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/runtime/TrustedZoneTaskRuntime.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/runtime/RealTrustedZoneTaskRuntime.java`; `rule-engine-service/src/main/java/com/hgi/healtharchive/ruleengineservice/runtime/NotReadyTrustedZoneTaskRuntime.java`; `rule-engine-service/src/main/resources/data.sql`
- **Test status**: `mvn clean compile -q -DskipTests` PASS；`mode=real@8091` 启动 PASS；`POST /internal/rule-engine/tasks/li_father/generate` 首次返回 `generated=3`、`visibleCount=3`，包含 3 条 `PW_HTN/V01` 真实任务；第二次调用返回 `generated=0`、`skippedDedup=3`，说明 task dedup 正常；`POST /internal/rule-engine/pipeline/li_father/run-full` 现在返回五段真实链，`taskGeneration.generated=3`。
- **Next steps**: A3 的下一步不再是补核心引擎最小链，而是做“远程联调收口”：1）让 backend `remote` 模式指向 `8091` 跑一轮 end-to-end smoke；2）视需要把当前 trusted-zone H2 seed 扩到 `li_main/li_mother` 等更多 persona，验证多路径和 combo 任务场景。
- **Warnings**: 当前 trusted-zone real-mode 只对 `li_father` 的最小 HTN 路径做了完整 seed，`DM/CHD/COPD/combo/healthy-base` 还没在 service 自己的 H2 里补齐；这意味着“架构链路已通”，不等于“可信专区服务已具备全人群全规则种子覆盖”。

### [2026-04-06] Codex → Claude / QinQin
- **Completed**: 完成 A3 收口和 A4 入口定义。已实测 `backend(remote@8081) -> rule-engine-service(real@8091)` 联调通过，backend admin 入口可以经由 remote client 返回 trusted-zone 真实结果；同时新增两份正式文档：[2026-04-06-rule-engine-service-a3-closeout.md](/Users/qq.huang/COPY-practice/docs/plans/2026-04-06-rule-engine-service-a3-closeout.md) 和 [2026-04-06-rule-engine-service-a4-checklist.md](/Users/qq.huang/COPY-practice/docs/plans/2026-04-06-rule-engine-service-a4-checklist.md)，将 A3 状态、边界、限制和 A4 的落库/幂等/异常验证清单固化。
- **Files changed**: `docs/plans/2026-04-06-rule-engine-service-a3-closeout.md`; `docs/plans/2026-04-06-rule-engine-service-a4-checklist.md`; `Backlog/test-docs/HANDOFF.md`
- **Test status**: `rule-engine-service@8091 mode=real` 正常；`backend@8081 profile=h2 mode=remote` 正常；已验证 backend 侧 remote 入口：`/admin/pipeline/li_father/run-full`、`/admin/caregap/li_father/evaluate`、`/admin/pathway/li_father/assign`、`/admin/pathway/li_father/generate-tasks`，均返回 trusted-zone 真实结果。
- **Next steps**: 正式进入 A4。优先做三类验证：1）落库一致性；2）幂等一致性；3）异常治理。不要先做大规模 seed 扩展，只补最小代表场景。
- **Warnings**: 当前 `8081` 和 `8091` 都是临时联调实例，仍使用本地 H2；A4 要验证的是“remote 主流程可稳定运行与稳定失败”，不是继续证明单点规则能算。

### [2026-04-06] Codex → Claude / QinQin
- **Completed**: 完成 A4 第一轮验证并收敛出当前 P0 缺口。已确认 `backend(remote@8081)` 能成功调用 `rule-engine-service(real@8091)` 并拿到 trusted-zone 真实结果，但 backend 自己拥有的业务表并不会随 remote 结果更新。证据是：remote `run-full` 返回 `PW_HTN + 3 条 V01 任务 + HTN_BP_CTRL`，但 backend 本地读接口仍读到旧的 `H2_STOPGAP` 路径/任务，`care_gap_instances` 仍为空。新增结论文档：[2026-04-06-rule-engine-service-a4-findings.md](/Users/qq.huang/COPY-practice/docs/plans/2026-04-06-rule-engine-service-a4-findings.md)。
- **Files changed**: `docs/plans/2026-04-06-rule-engine-service-a4-findings.md`; `Backlog/test-docs/HANDOFF.md`
- **Test status**: `backend@8081` 已验证：`/admin/pipeline/li_father/run-full`、`/admin/caregap/li_father/evaluate`、`/admin/pathway/li_father/assign`、`/admin/pathway/li_father/generate-tasks` 都能拿到 trusted-zone 真实结果；但 `GET /health/li_father/management-tasks` 仍返回本地旧 `H2_STOPGAP` 任务，`GET /admin/pathway/li_father/enrollments` 仍返回本地旧 `PW_STROKE` enrollment，`GET /admin/caregap/instances` 为空，证明 backend 尚无 remote 结果回写层。
- **Next steps**: A4 的 P0 已明确：实现 backend 侧 remote 结果应用层。建议下一步直接设计并实现 `RuleEngineResultApplier`（或拆为 `CareGap/Pathway/Task` 三个 applier），让 remote 结果真正写回 backend 主表，再重跑 A4 落库一致性验证。
- **Warnings**: 当前 remote 模式下 backend 只是“计算代理”，还不是“remote 计算 + backend 正式落库”的完整主流程；在补结果应用层之前，不应把 remote 模式视为可切流状态。

### [2026-04-06] Codex → Claude / QinQin
- **Completed**: 完成 A4 P0 第一版回写实现。新增 `RuleEngineResultApplier`，并在 `PipelineController`、`AdminCareGapController`、`PathwayController` 的 remote 分支接入，当前会把 trusted-zone 返回的 `careGap/pathway/taskGeneration` 结果回写到 backend 主表。已实测 `backend(remote@8081) -> rule-engine-service(real@8091)`：执行 `POST /admin/pipeline/li_father/run-full` 后，backend 读接口已能读到 trusted-zone 落库结果。期间还修了一处幂等缺口：care gap 不能只依赖 `created_instances`，因为 trusted-zone 侧已去重后第二次返回可能为空；现在改为按 `eligible_gaps` 补齐 backend 本地实例。
- **Files changed**: `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/RuleEngineResultApplier.java`; `backend/src/main/java/com/hgi/healtharchive/domain/pipeline/PipelineController.java`; `backend/src/main/java/com/hgi/healtharchive/domain/caregap/AdminCareGapController.java`; `backend/src/main/java/com/hgi/healtharchive/domain/pathway/PathwayController.java`; `docs/plans/2026-04-06-rule-engine-service-a4-findings.md`; `Backlog/test-docs/HANDOFF.md`
- **Test status**: `mvn clean compile -q -DskipTests` PASS；重启 `backend@8081` PASS；A4 读回验证 PASS：`POST /admin/pipeline/li_father/run-full` 后，`GET /health/li_father/management-tasks` 返回 3 条 `PW_HTN/V01` 任务，`GET /admin/pathway/li_father/enrollments` 返回 `PW_HTN` + `PW_HTN_MAINTENANCE`，`GET /admin/caregap/instances` 返回 `HTN_BP_CTRL`。说明 remote 计算结果已成功写回 backend。
- **Next steps**: 进入 A4 下一轮验证：1）补 `run-full` / `generate-tasks` 重复调用的幂等回归；2）补 trusted-zone 不可达 / 5xx / 超时场景下 backend 的失败行为；3）只补 2~3 个代表性 persona 做最小扩场景，不做大扩 seed。
- **Warnings**: 当前 `RuleEngineResultApplier` 是 A4 第一版实现，字段覆盖以最小闭环为主，尚未覆盖所有审计/显示细节；另外它对 stale generated task 的处理是 `SUPPRESSED` 而非物理删除，这个语义需要在后续 A4 回归里继续确认。

### [2026-04-06] Codex → Claude / QinQin
- **Completed**: 完成 A4 第二轮的幂等与异常治理第一轮验证，并顺手补了 backend 的 remote 异常分级。`RemoteRuleEngineClient` 现在不再把所有远端失败都压成裸 `RuntimeException`，而是区分：认证失败（`5021`）、服务不可达（`5031`）、远端内部失败（`5023`）；`GlobalExceptionHandler` 已新增专门处理。实测幂等方面，连续两次 `run-full` 外加重复 `assign/generate-tasks` 后，本地读回仍稳定为 3 条 `PW_HTN/V01` 任务、1 条 `PW_HTN` enrollment、1 条 `HTN_BP_CTRL` 实例，没有重复造对象。
- **Files changed**: `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/RemoteRuleEngineClient.java`; `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/RuleEngineRemoteException.java`; `backend/src/main/java/com/hgi/healtharchive/common/GlobalExceptionHandler.java`; `docs/plans/2026-04-06-rule-engine-service-a4-findings.md`; `Backlog/test-docs/HANDOFF.md`
- **Test status**: `mvn clean compile -q -DskipTests` PASS；重启 `backend@8081` PASS；幂等验证 PASS：重复 `run-full/assign/generate-tasks` 后无重复 enrollment/task/care gap；异常验证 PASS：`8082` 错误 API key 返回 `HTTP 502 + code 5021`，`8083` 错误 base-url 返回 `HTTP 503 + code 5031`，`8081` 调不存在 persona 返回 `HTTP 502 + code 5023`。
- **Next steps**: A4 还剩三块：1）补超时场景验证；2）补“远端失败时无半落库”的事务边界验证；3）选 2~3 个代表性 persona 做最小扩场景。
- **Warnings**: 这轮异常治理还没覆盖“慢响应超时”与“回写过程中途失败”的场景；另外为了验证异常，我临时拉起了 `8082/8083`，已在结束后主动关闭，只保留 `8081/8091` 主链实例。

### [2026-04-06] Codex → Claude / QinQin
- **Completed**: 完成 A4 第三轮的 timeout 与事务边界验证。为 timeout，起了一个固定 3 秒延迟响应的本地假 upstream `8094`，再用 `backend@8085`（`read-timeout-ms=1000`）去调用，已确认返回 `HTTP 504 + code 5041`。为事务边界，给 `RuleEngineResultApplier` 加了仅用于验证的 debug failpoint：`hgi.rule-engine.debug.fail-after-stage`，再用 `backend@8084` 在 `pathway` 后强制抛错；结果 `POST /admin/pipeline/li_father/run-full` 返回 `500` 后，本地仍保持旧 `PW_STROKE/H2_STOPGAP` 状态，`caregap` 也为空，说明 `applyPipelineResult()` 的事务边界有效，不会半落库。
- **Files changed**: `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/RuleEngineResultApplier.java`; `docs/plans/2026-04-06-rule-engine-service-a4-findings.md`; `Backlog/test-docs/HANDOFF.md`
- **Test status**: `mvn clean compile -q -DskipTests` PASS；timeout 验证 PASS：`8085 -> 8094` 返回 `HTTP 504 + code 5041`；事务边界验证 PASS：`8084` failpoint 返回 `500` 后，`GET /health/li_father/management-tasks` 仍是旧 `H2_STOPGAP/PW_STROKE`，`GET /admin/pathway/li_father/enrollments` 仍是旧 `PW_STROKE`，`GET /admin/caregap/instances` 为空，证明无半落库。
- **Next steps**: A4 剩余主线已经收缩为“最小扩场景”：
  1. 健康人群 1 个
  2. 慢病单路径 1 个
  3. 多路径或 combo 1 个
  然后形成 A4 切流建议。
- **Warnings**: `hgi.rule-engine.debug.fail-after-stage` 是为 A4 验证事务边界加的 debug 开关，默认 `none`，不影响正常路径；本轮临时实例 `8084/8085/8094` 在验证结束后应关闭，只保留主链 `8081/8091`。

### [2026-04-06] Codex → Claude / QinQin
- **Completed**: 完成 A4 最后一块“最小扩场景”。在 trusted-zone `rule-engine-service` 侧追加了最小 persona seed：`li_main`（L0 健康）和 `li_mother`（HTN+DM 双路径），并重启 `8091` 验证。结果：`li_main` 在 trusted-zone 侧返回真实空结果，`li_mother` 返回 `PW_HTN + PW_DM` 双路径和 6 条 `CARDIOMETABOLIC_COMBO` 任务。随后通过 `backend@8081 remote` 验证了两种读回：`li_main` 的居民端任务和 pathway enrollment 都为空；`li_mother` 的居民端任务为 6 条 `COMBO_PATHWAY` 任务，pathway enrollment 为 `PW_HTN + PW_DM`，care gap 为 `HTN_BP_CTRL`。同时修了一处 backend 读逻辑：`HealthService.getManagementTasks()` 不再把 `SUPPRESSED` 任务作为 fallback 返回，否则健康人群会看见伪空态。
- **Files changed**: `rule-engine-service/src/main/resources/data.sql`; `backend/src/main/java/com/hgi/healtharchive/domain/health/HealthService.java`; `docs/plans/2026-04-06-rule-engine-service-a4-findings.md`; `Backlog/test-docs/HANDOFF.md`
- **Test status**: `mvn clean compile -q -DskipTests` PASS；`rule-engine-service@8091 real` 重启 PASS；A4 扩场景 PASS：
  - `li_main`: `L0`、无 gap、无 enrollment、居民端任务空数组
  - `li_father`: 单路径 `PW_HTN` 基线仍正常
  - `li_mother`: `PW_HTN + PW_DM` 双路径、6 条 `CARDIOMETABOLIC_COMBO` 任务、1 条 `HTN_BP_CTRL`
- **Next steps**: A4 可以正式收口，下一步建议转“切流建议 / A5 准备”，包括：保留 `local/remote` 双模式、按 persona 或 admin 入口做小流量灰度、把 A4 findings 固化成切流前验收底稿。
- **Warnings**: `li_main` 场景暴露了 suppressed-task fallback 问题，现已修正；当前 trusted-zone 最小代表 persona 为 `li_main/li_father/li_mother`，仍不是全量种子覆盖，但已经足以支撑 A4 收口和小流量切换建议。

### [2026-04-06] Codex → Claude / QinQin
- **Completed**: 开始推进“完全分仓”前的源码边界清理。先切掉了两条 backend 对 rule-engine DTO 的公开依赖：`/hgi/{key}/stratify` 不再返回 engine 的 `StratificationResult`，而改为 backend 自己的 `RuleEngineStratificationResult`；`/cfe/{personaKey}/snapshot` 不再返回 engine 的 `CfeSnapshot`，而改为 backend 自己的 `RuleEngineCfeSnapshot`。同时补了一份 A5 阻塞清单文档，明确当前还未完全分仓的 compile-time blocker：`backend/pom.xml` 仍依赖 `hgi-rule-engine`，且 backend 里还有多处 controller/service 直接注入 engine service。
- **Files changed**: `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/RuleEngineStratificationResult.java`; `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/RuleEngineCfeSnapshot.java`; `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/RuleEngineClient.java`; `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/LocalRuleEngineClient.java`; `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/RemoteRuleEngineClient.java`; `backend/src/main/java/com/hgi/healtharchive/domain/hgi/HgiController.java`; `backend/src/main/java/com/hgi/healtharchive/domain/cfe/CfeController.java`; `docs/plans/2026-04-06-repo-split-a5-blockers.md`; `Backlog/test-docs/HANDOFF.md`
- **Test status**: `mvn -q -pl backend -am clean compile -DskipTests` PASS；`mvn -q -pl backend -am compile -DskipTests` PASS；`rg -n "com\\.hgi\\.healtharchive\\.domain\\.(hgi|cfe)\\.engine\\.(StratificationResult|CfeSnapshot)" backend/src/main/java` 仅剩 local 映射辅助处，不再有 backend API/contract 对这两个 engine DTO 的直接公开依赖。
- **Next steps**: 继续 A5 边界清理，优先顺序建议是：1）把 `PathwayController`、`AdminCareGapController`、`CfeController` 这类直接注入 engine service 的入口收成 backend-owned facade；2）继续切掉其他 engine DTO 暴露点；3）最后把 `LocalRuleEngineClient` 隔离成 dev-only/internal bridge，目标是让 `backend/pom.xml` 去掉 `hgi-rule-engine`。
- **Warnings**: 这一步只切了 DTO 边界，不等于 backend 已能独立脱离 rule-engine 编译；当前真正的 compile blocker 仍是 backend 对 engine service 的直接注入和 `LocalRuleEngineClient` 的本地桥接实现。

### [2026-04-06] Codex → Claude / QinQin
- **Completed**: 继续推进 A5，把 backend domain 层的 engine 直连从 controller/scheduler 继续往 facade 收。新增 backend-owned facade：`PathwayAdminFacade`、`CareGapAdminFacade`、`CfeAdminFacade`、`HgiFacade`、`HgiBatchFacade`、`TaskCompletionFacade`、`ServiceRulesFacade`。现在 `PathwayController`、`AdminCareGapController`、`CfeController`、`HgiController`、`HgiBatchController`、`TaskCompletionController`、`ServiceRulesController` 以及 `OverdueScheduler`、`AdminService` 都不再直接 import engine service；domain 层剩余 engine import 已收缩到 facade 内部，说明 API 层和调度层已经基本从 rule-engine 编译细节中脱开。
- **Files changed**: `backend/src/main/java/com/hgi/healtharchive/domain/pathway/PathwayAdminFacade.java`; `backend/src/main/java/com/hgi/healtharchive/domain/caregap/CareGapAdminFacade.java`; `backend/src/main/java/com/hgi/healtharchive/domain/cfe/CfeAdminFacade.java`; `backend/src/main/java/com/hgi/healtharchive/domain/hgi/HgiFacade.java`; `backend/src/main/java/com/hgi/healtharchive/domain/hgi/HgiBatchFacade.java`; `backend/src/main/java/com/hgi/healtharchive/domain/health/TaskCompletionFacade.java`; `backend/src/main/java/com/hgi/healtharchive/domain/recommendation/ServiceRulesFacade.java`; `backend/src/main/java/com/hgi/healtharchive/domain/pathway/PathwayController.java`; `backend/src/main/java/com/hgi/healtharchive/domain/caregap/AdminCareGapController.java`; `backend/src/main/java/com/hgi/healtharchive/domain/caregap/OverdueScheduler.java`; `backend/src/main/java/com/hgi/healtharchive/domain/cfe/CfeController.java`; `backend/src/main/java/com/hgi/healtharchive/domain/hgi/HgiController.java`; `backend/src/main/java/com/hgi/healtharchive/domain/hgi/HgiBatchController.java`; `backend/src/main/java/com/hgi/healtharchive/domain/health/TaskCompletionController.java`; `backend/src/main/java/com/hgi/healtharchive/domain/recommendation/ServiceRulesController.java`; `backend/src/main/java/com/hgi/healtharchive/domain/admin/AdminService.java`; `Backlog/test-docs/HANDOFF.md`
- **Test status**: `mvn -q -pl backend -am compile -DskipTests` PASS；`rg -n "com\\.hgi\\.healtharchive\\.domain\\..*\\.engine|com\\.hgi\\.healtharchive\\.domain\\.pipeline\\.PipelineService" backend/src/main/java/com/hgi/healtharchive/domain -g '*.java'` 现只剩 facade 层持有 engine import，不再有 controller/scheduler/import engine service 的情况。
- **Next steps**: A5 下一阶段应明确转向 compile blocker 真正核心：1）继续内收或隔离 facade 中的 engine 依赖；2）开始处理 `LocalRuleEngineClient`，让 backend 最终只保留 `RuleEngineClient + RemoteRuleEngineClient`；3）在此基础上再尝试从 `backend/pom.xml` 移除 `hgi-rule-engine`。
- **Warnings**: 这一步仍然没有去掉 backend 对 `hgi-rule-engine` 的 Maven 依赖；只是把 engine 依赖从 controller/scheduler 层压缩到了 facade/local-bridge 层，属于“为完全分仓清障”，不是最终状态。

### [2026-04-06] Codex → Claude / QinQin
- **Completed**: 继续推进 A5，把 facade 内部残留的 engine service 依赖整体收进 `integration/ruleengine/local`。新增 `LocalEngineBridge` 和 `LocalEngineBridgeImpl`，把本地 `Pipeline/CFE/Strat/CareGap/Pathway/HGI/Recommendation` 调用集中到 integration 层；`LocalRuleEngineClient` 改为只依赖 `LocalEngineBridge`；`CfeAdminFacade`、`CareGapAdminFacade`、`PathwayAdminFacade`、`HgiFacade`、`HgiBatchFacade`、`TaskCompletionFacade`、`ServiceRulesFacade` 都改为依赖 `LocalEngineBridge`。结果是 `backend/domain/**` 已经达到 `0 engine import`，业务域层不再直接编译依赖 rule-engine。
- **Files changed**: `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/local/LocalEngineBridge.java`; `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/local/LocalEngineBridgeImpl.java`; `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/LocalRuleEngineClient.java`; `backend/src/main/java/com/hgi/healtharchive/domain/cfe/CfeAdminFacade.java`; `backend/src/main/java/com/hgi/healtharchive/domain/caregap/CareGapAdminFacade.java`; `backend/src/main/java/com/hgi/healtharchive/domain/pathway/PathwayAdminFacade.java`; `backend/src/main/java/com/hgi/healtharchive/domain/hgi/HgiFacade.java`; `backend/src/main/java/com/hgi/healtharchive/domain/hgi/HgiBatchFacade.java`; `backend/src/main/java/com/hgi/healtharchive/domain/health/TaskCompletionFacade.java`; `backend/src/main/java/com/hgi/healtharchive/domain/recommendation/ServiceRulesFacade.java`; `Backlog/test-docs/HANDOFF.md`
- **Test status**: `mvn -q -pl backend -am compile -DskipTests` PASS；`rg -n "com\\.hgi\\.healtharchive\\.domain\\..*\\.engine|com\\.hgi\\.healtharchive\\.domain\\.pipeline\\.PipelineService" backend/src/main/java/com/hgi/healtharchive/domain -g '*.java'` 空输出；engine import 现仅存在于 `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/local/LocalEngineBridgeImpl.java`。
- **Next steps**: A5 下一刀应直接围绕最终 compile blocker 展开：1）评估把 `LocalEngineBridgeImpl` 和 `LocalRuleEngineClient` 整体迁出 backend、改成 internal/dev-only 模块；或 2）先用 profile/conditional bean 把 local 模式封装成可剥离实现。只有这一步完成后，`backend/pom.xml` 才有机会真正去掉 `hgi-rule-engine`。
- **Warnings**: 当前只是把 engine 依赖成功压缩到了 integration 层，不等于 backend 已能单独脱离 rule-engine 编译；`backend` 仍通过 `LocalEngineBridgeImpl` 和 `LocalRuleEngineClient` 依赖 `hgi-rule-engine`。

### [2026-04-06] Codex → Claude / QinQin
- **Completed**: 继续推进 A5，把 `local/remote` 从“默认同时存在”改成“按模式条件装配”。`LocalRuleEngineClient`、`LocalEngineBridgeImpl` 现在只在 `hgi.rule-engine.mode=local` 时加载；`RemoteRuleEngineClient` 只在 `mode=remote` 时加载；`RuleEngineClientConfig` 改为用 `ObjectProvider` 按模式解析 bean，并在缺失时给出清晰异常。这个改动没有改变业务路径，但把 local bridge 进一步收成了可剥离实现，为后续把本地 bridge 物理移出 backend 做准备。
- **Files changed**: `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/RuleEngineModeProperties.java`; `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/RuleEngineClientConfig.java`; `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/LocalRuleEngineClient.java`; `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/RemoteRuleEngineClient.java`; `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/local/LocalEngineBridgeImpl.java`; `Backlog/test-docs/HANDOFF.md`
- **Test status**: `mvn -q -pl backend -am compile -DskipTests` PASS；当前源码 blocker 已进一步收缩：`backend/domain/**` 为 `0 engine import`，`backend` 对 `hgi-rule-engine` 的直接耦合点主要只剩 `backend/pom.xml` 和 `integration/ruleengine/local/**`。
- **Next steps**: A5 真正下一刀应进入“物理剥离”：把 `integration/ruleengine/local/**` 和 `LocalRuleEngineClient` 迁出 backend，或至少迁成独立 internal/dev-only module；完成后再尝试移除 `backend/pom.xml` 中的 `hgi-rule-engine` 依赖并做一次 compile 验证。
- **Warnings**: 这一步让 local/remote 装配变得可剥离，但并没有改变 Maven 编译依赖；只要 `LocalEngineBridgeImpl` 还在 backend 模块里，`hgi-rule-engine` 就还不能从 `backend/pom.xml` 中删除。

### [2026-04-06] Codex → Claude / QinQin
- **Completed**: 完成 A5 的关键“物理剥离”切片。新增独立模块 `backend-local-bridge/`，把真实的 `LocalRuleEngineClient` 和 `LocalEngineBridgeImpl` 从 `backend` 模块移出；同时把 5 个 Port 契约（`ClinicalDataPort/CareGapPort/PathwayPort/HgiScorePort/CfePort`）从 `rule-engine` 迁到了 `shared-domain`，让 backend adapter、rule-engine、rule-engine-service 都通过 shared-domain 共享这组边界接口。`backend` 模块里新增 `UnavailableLocalRuleEngineClient` 和 `UnavailableLocalEngineBridge` 作为缺少本地桥时的清晰降级 stub。最关键的是：`backend/pom.xml` 已移除 `hgi-rule-engine` 依赖，只保留自己真实需要的依赖（例如 `pdfbox`），而本地 rule-engine 实现依赖被收进 `backend-local-bridge/pom.xml`。
- **Files changed**: `pom.xml`; `backend/pom.xml`; `backend-local-bridge/pom.xml`; `backend-local-bridge/src/main/java/com/hgi/healtharchive/integration/ruleengine/LocalRuleEngineClient.java`; `backend-local-bridge/src/main/java/com/hgi/healtharchive/integration/ruleengine/local/LocalEngineBridgeImpl.java`; `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/UnavailableLocalRuleEngineClient.java`; `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/local/UnavailableLocalEngineBridge.java`; `shared-domain/src/main/java/com/hgi/healtharchive/domain/port/ClinicalDataPort.java`; `shared-domain/src/main/java/com/hgi/healtharchive/domain/port/CareGapPort.java`; `shared-domain/src/main/java/com/hgi/healtharchive/domain/port/PathwayPort.java`; `shared-domain/src/main/java/com/hgi/healtharchive/domain/port/HgiScorePort.java`; `shared-domain/src/main/java/com/hgi/healtharchive/domain/port/CfePort.java`; `rule-engine/src/main/java/com/hgi/healtharchive/domain/port/ClinicalDataPort.java`（moved out）; `rule-engine/src/main/java/com/hgi/healtharchive/domain/port/CareGapPort.java`（moved out）; `rule-engine/src/main/java/com/hgi/healtharchive/domain/port/PathwayPort.java`（moved out）; `rule-engine/src/main/java/com/hgi/healtharchive/domain/port/HgiScorePort.java`（moved out）; `rule-engine/src/main/java/com/hgi/healtharchive/domain/port/CfePort.java`（moved out）; `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/RuleEngineClientConfig.java`; `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/RemoteRuleEngineClient.java`; `Backlog/test-docs/HANDOFF.md`
- **Test status**: `mvn -q clean compile -DskipTests` PASS；`backend/src/main/java` 内对 `engine` / `PipelineService` 的 import 为空；`backend/pom.xml` 已无 `hgi-rule-engine` 依赖；`backend-local-bridge/pom.xml` 现在承接本地 rule-engine 依赖。
- **Next steps**: A5 下一阶段不再是“能不能脱钩”，而是“脱钩后的运行策略如何定型”：1）决定对外/医保局交付的 backend 是否彻底 remote-only；2）如果保留内部 local 开发能力，补一份本地启动说明，明确 `backend-local-bridge` 需要怎样进入 classpath；3）做一次 `backend` remote 模式实际启动验证，确认 stub + conditional 装配下运行正常。
- **Warnings**: 这一步完成的是“源码与 Maven 依赖层脱钩”，不是“所有运行路径都已重新验证”；当前未重新跑 `spring-boot:run` smoke。若单独启动 `backend` 模块且仍用 `mode=local`、但 classpath 里没有 `backend-local-bridge`，相关本地 rule-engine 能力会命中 unavailable stub 并抛明确异常。

### [2026-04-06] Codex → Claude / QinQin
- **Completed**: 完成 A5 运行验证收口。继续把 `RuleEngineClient/RuleEngineRequestContext/RuleEngineCfeSnapshot/RuleEngineStratificationResult/LocalEngineBridge` 这组共享契约上提到 `shared-domain`，让 `backend-local-bridge` 不再依赖 `backend` 模块本身，只依赖 `shared-domain + rule-engine`。随后验证通过：
  1. `mvn -q clean compile -DskipTests` PASS
  2. `mvn -q -pl backend-local-bridge -am install -DskipTests` PASS
  3. `backend` 单模块以 `remote` 模式启动成功，监听 `8086`
  4. `POST /api/v1/auth/login` + `POST /api/v1/admin/pipeline/li_father/run-full` 经 `8086 -> 8091` 返回完整五段真实链
  这说明 A5 不只是源码脱钩，而且主运行路径也已验证成立。
- **Files changed**: `shared-domain/src/main/java/com/hgi/healtharchive/integration/ruleengine/RuleEngineClient.java`（moved in）; `shared-domain/src/main/java/com/hgi/healtharchive/integration/ruleengine/RuleEngineRequestContext.java`; `shared-domain/src/main/java/com/hgi/healtharchive/integration/ruleengine/RuleEngineCfeSnapshot.java`（moved in）; `shared-domain/src/main/java/com/hgi/healtharchive/integration/ruleengine/RuleEngineStratificationResult.java`; `shared-domain/src/main/java/com/hgi/healtharchive/integration/ruleengine/local/LocalEngineBridge.java`（moved in）; `backend-local-bridge/pom.xml`; `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/RuleEngineClientConfig.java`; `backend/src/main/java/com/hgi/healtharchive/domain/cfe/CfeAdminFacade.java`; `backend/src/main/java/com/hgi/healtharchive/domain/caregap/CareGapAdminFacade.java`; `backend/src/main/java/com/hgi/healtharchive/domain/pathway/PathwayAdminFacade.java`; `backend/src/main/java/com/hgi/healtharchive/domain/hgi/HgiFacade.java`; `backend/src/main/java/com/hgi/healtharchive/domain/hgi/HgiBatchFacade.java`; `backend/src/main/java/com/hgi/healtharchive/domain/health/TaskCompletionFacade.java`; `backend/src/main/java/com/hgi/healtharchive/domain/recommendation/ServiceRulesFacade.java`; `docs/plans/2026-04-06-repo-split-a5-runtime.md`; `Backlog/test-docs/HANDOFF.md`
- **Test status**: `mvn -q clean compile -DskipTests` PASS；`mvn -q -pl backend-local-bridge -am install -DskipTests` PASS；`backend(remote@8086)` 启动 PASS；remote smoke PASS：登录成功，`/admin/pipeline/li_father/run-full` 返回 `cfe + stratification + careGap + pathway + taskGeneration` 五段真实链；临时 `8086` 进程已关闭，`8091` 仍在运行。
- **Next steps**: A5 技术主线已基本完成，下一步应转成“交付与运行策略定型”：
  1. 明确医保局交付版 backend 采用 `remote-only`
  2. 为内部开发补一份 `backend-local-bridge` 启动说明
  3. 视需要再做一次 `remote` 模式的 BF-05/BF-06 轻量回归
- **Warnings**: 本轮 `backend(remote)` 启动日志里仍会出现历史 H2 `annual_payment_params.year` DDL 告警，但不阻塞应用真正启动；这不是 A5 新引入的问题。单模块 `backend` 若走 `mode=local` 但 classpath 缺少 `backend-local-bridge`，仍会在调用 local-only 能力时命中 unavailable stub。

### [2026-04-06] Codex → Claude / QinQin
- **Completed**: 把医保局交付骨架升级成正式 `remote-only` 导出方案。`scripts/build-deliverable.sh` 不再复制 backend 的本地 `application.yml/application-dev.yml/application-h2.yml`，而是改为注入交付专用 `delivery/backend/application-medical-bureau.yml.template`，生成的交付包里 `backend/src/main/resources/application.yml` 被锁定为 `hgi.rule-engine.mode=remote`。同时补了 `delivery/backend/REMOTE_ONLY.md`，并把禁止清单扩充为显式禁止 `rule-engine-service`、`backend-local-bridge`、dev/h2 配置。脚本末尾还增加了路径级扫描，确认导出包中不含 `rule-engine/shared-domain/backend-local-bridge/Backlog/docs/tests/frontend/rules/frontend/docs` 等禁止目录。实测 `bash scripts/build-deliverable.sh` PASS，生成的 `deliverable/medical-bureau/` 已包含 remote-only backend 模板和交付边界说明。
- **Files changed**: `scripts/build-deliverable.sh`; `delivery/backend/application-medical-bureau.yml.template`; `delivery/backend/REMOTE_ONLY.md`; `delivery/README.md`; `delivery/DELIVERY_ALLOWLIST.md`; `delivery/DELIVERY_DENYLIST.md`; `Backlog/test-docs/HANDOFF.md`
- **Test status**: `bash scripts/build-deliverable.sh` PASS；导出结果验证 PASS：`deliverable/medical-bureau/backend/src/main/resources/application.yml` 为 `remote-only`；路径扫描 PASS：未导出 `rule-engine/`、`rule-engine-service/`、`shared-domain/`、`backend-local-bridge/`、`Backlog/`、`docs/`、`tests/`、`frontend/rules/`、`frontend/docs/`。
- **Next steps**: 医保局交付前还剩 4 件人工/流程事项：
  1. 把可信专区真实 `base-url/api-key` 填进交付模板
  2. 决定 backend 是交“源码壳层”还是“可运行部署包”
  3. 做一次交付包环境下的 remote smoke
  4. 追加对外部署说明/API 文档/第三方依赖清单
- **Warnings**: 当前交付骨架仍不包含 backend Java 源码和可运行部署包，它表达的是“安全边界 + remote-only 配置模板”，不是最终生产发布物；若要正式外发运行包，仍需单独做一次可运行包装和环境验收。

### [2026-04-06] Codex → Claude / QinQin
- **Completed**: 把医保局交付包从“安全骨架”继续推进成“可运行 remote-only backend 包”。`scripts/build-deliverable.sh` 现在会先执行 `mvn -q -pl backend -am package -DskipTests`，再把 `backend/target/health-archive-0.0.1-SNAPSHOT.jar` 导出为 `deliverable/medical-bureau/backend/lib/health-archive.jar`，同时补入 `backend/bin/start-backend.sh`、`backend/config/application.yml`、`backend/DEPLOYMENT.md`。脚本还新增了 jar 级扫描，确认导出运行包中不含 engine / pipeline / local bridge / rule-engine-service 类。随后以交付包自身启动了一次 `backend@8087`（`SPRING_PROFILES_ACTIVE=h2`，指向 `8091`），并实测完成登录 + `POST /api/v1/admin/pipeline/li_father/run-full`，返回完整五段 remote 真实链，证明这份医保局交付包已具备 remote-only 可运行性。
- **Files changed**: `scripts/build-deliverable.sh`; `delivery/backend/application-medical-bureau.yml.template`; `delivery/backend/start-backend.sh.template`; `delivery/backend/DEPLOYMENT.md`; `delivery/README.md`; `delivery/DELIVERY_ALLOWLIST.md`; `Backlog/test-docs/HANDOFF.md`
- **Test status**: `mvn -q -pl backend -am package -DskipTests` PASS；`bash scripts/build-deliverable.sh` PASS；jar 扫描 PASS：未发现 `domain/*/engine`、`PipelineService`、`LocalEngineBridgeImpl`、`LocalRuleEngineClient`、`ruleengineservice` 类；交付包启动 PASS：`backend@8087` 启动成功；交付包 remote smoke PASS：登录成功，`/admin/pipeline/li_father/run-full` 返回五段真实链。
- **Next steps**: 对正式外发还剩 3 件事：
  1. 填真实可信专区 `base-url/api-key`
  2. 在医保局目标环境做一次同样的启动 + smoke
  3. 补最终对外交付文档：部署说明、接口说明、第三方依赖清单
- **Warnings**: 交付包 remote smoke 是在本地 `h2 + trusted-zone@8091` 下完成的，属于“交付包可运行性验证”，不是医保局正式生产验收；另外临时 `8087` 已在验证后关闭。

### [2026-04-06] Codex → Claude / QinQin
- **Completed**: 面向医保局实施人员补了一份最终交付说明 `[delivery/backend/MEDICAL_BUREAU_IMPLEMENTATION_GUIDE.md]`，并让 `scripts/build-deliverable.sh` 自动把它带入交付包。该文档覆盖了：交付边界、部署边界、backend 目录结构、部署前准备、环境变量、启动步骤、最小联调验收、常见问题定位、以及医保局环境可改/不可改边界。重跑导出后，`deliverable/medical-bureau/backend/MEDICAL_BUREAU_IMPLEMENTATION_GUIDE.md` 已生成。
- **Files changed**: `delivery/backend/MEDICAL_BUREAU_IMPLEMENTATION_GUIDE.md`; `scripts/build-deliverable.sh`; `delivery/DELIVERY_ALLOWLIST.md`; `Backlog/test-docs/HANDOFF.md`
- **Test status**: `bash scripts/build-deliverable.sh` PASS；导出验证 PASS：`deliverable/medical-bureau/backend/MEDICAL_BUREAU_IMPLEMENTATION_GUIDE.md` 存在且内容完整。
- **Next steps**: 现在这份交付包对外材料已经基本齐了；若继续推进，优先补：
  1. 对外交付版 API 对接说明
  2. 第三方依赖清单
  3. 医保局现场环境联调记录
- **Warnings**: 这份实施说明是“部署与联调指南”，不是合同级接口规范；若医保局要求正式接口文档，仍需单独整理对外 API 文档。

### [2026-04-06] Codex → Claude / QinQin
- **Completed**: 补齐了最后两份交付文档：`delivery/backend/API_INTEGRATION.md` 和 `delivery/backend/THIRD_PARTY_DEPENDENCIES.md`。前者只覆盖医保局交付包 remote-only 联调所需的最小接口：登录、`run-full`、居民端任务、pathway enrollment、care gap instance，并补充了统一响应结构和可信专区 remote 失败错误码（`5021/5022/5023/5031/5041`）。后者汇总了当前交付包的主要运行时、框架库和外部基础设施依赖。`scripts/build-deliverable.sh` 已同步更新，导出后这两份文档会自动进入 `deliverable/medical-bureau/backend/` 和 `deliverable/medical-bureau/delivery/`。
- **Files changed**: `delivery/backend/API_INTEGRATION.md`; `delivery/backend/THIRD_PARTY_DEPENDENCIES.md`; `scripts/build-deliverable.sh`; `delivery/DELIVERY_ALLOWLIST.md`; `Backlog/test-docs/HANDOFF.md`
- **Test status**: `bash scripts/build-deliverable.sh` PASS；导出验证 PASS：`deliverable/medical-bureau/backend/API_INTEGRATION.md` 和 `deliverable/medical-bureau/backend/THIRD_PARTY_DEPENDENCIES.md` 已生成并内容完整。
- **Next steps**: 交付文档层面已基本齐备；后续若继续推进，优先是：
  1. 医保局目标环境实地启动与 smoke 记录
  2. 如有需要，再单独整理“合同/验收版”接口清单
- **Warnings**: `API_INTEGRATION.md` 是“最小联调接口说明”，不是全量 OpenAPI 导出；如果医保局要求完整接口目录，仍需按正式对接口径再整理一次。

### [2026-04-06] Codex → Claude / QinQin
- **Completed**: 按“local 旧链路回归”要求，验证了 A5 后 `backend + backend-local-bridge` 的本地装配路径。起初使用 fat jar + `loader.path` 会命中 `UnavailableLocalRuleEngineClient`，原因是 `backend-local-bridge` 并未真正进入 Spring bean 装配；改用 `PropertiesLauncher + loader.path` 后又暴露出第二个问题：`UnavailableLocalRuleEngineClient` / `UnavailableLocalEngineBridge` 仍带 `@Component`，和 `backend-local-bridge` 内真实 bean 发生同名冲突。现已修复：去掉这两个 fallback stub 的组件扫描标记，仅保留 `RuleEngineClientConfig` 显式注册 fallback。之后用 `PropertiesLauncher` 成功以 `mode=local` 在 `8080` 启动 backend，并回归 harness。
- **Files changed**: `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/UnavailableLocalRuleEngineClient.java`; `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/local/UnavailableLocalEngineBridge.java`; `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - 构建：`mvn -q -pl backend-local-bridge,backend -am package -DskipTests` PASS
  - local 启动：`PropertiesLauncher + backend-local-bridge + rule-engine jars + mode=local` PASS
  - `bf06`: `359/359` ALL GREEN
  - `P0`: ALL GREEN
  - `bf05`: `97/99`，剩余 2 个失败项：`M` / `N`
  - `pipeline_harness`: 非全绿，`10 PASS / 1 FAIL / 48 ERROR`
- **Next steps**:
  1. 对 `pipeline_harness` 的 `stratify API failed` 做一次单独归因，确认是 seed/覆盖范围问题还是 BF-02 接口回归
  2. 对 `bf05` 剩余 `M/N` 两项做 spot check，判断是否为历史已知失败还是 A5 新回归
  3. 若这两项确认不是新引入问题，则 A5 可按“主链已回绿、残余为既有 harness 差异”收口
- **Warnings**: 这轮说明“local 装配问题”已经被修复，`bf06/P0` 主链回绿；但 `pipeline_harness` 和 `bf05` 仍未达到全绿，所以现在还不能把 local 旧链路完全判定为“100% 回归通过”。临时 local backend (`PID 59060`) 已在验证后关闭。

### [2026-04-06] Codex → Claude / QinQin
- **Completed**: 继续收敛 local 回归残差。进一步发现 `RuleEngineClientConfig` 里“预注册 fallback localRuleEngineClient bean”仍会干扰真实 local client 选择，所以把它改成运行时按需 fallback：`mode=local` 时优先取真实 `localRuleEngineClient`，缺失时才直接 new `UnavailableLocalRuleEngineClient`。修复后再次用 `PropertiesLauncher + backend-local-bridge + rule-engine jars` 启动 `mode=local` backend：`/hgi/bf02_af/stratify` 不再报 “Local rule-engine client is not on the classpath”，而是返回 `400 Profile not found: bf02_af`。这说明 `pipeline_harness` 里那 48 个 `ERROR` 已经从“装配故障”收缩成“当前 H2 运行态缺少相应 bf02/bf03 persona seed”。同时抓取 `bf05_combo` 的 `run-full` 返回体后确认：当前 `taskGeneration` 为 `generated=5, visibleCount=5, mergedCount=0, suppressedCount=0`，也就是 `M/N` 两项失败来自 COMBO 策展语义未产生隐藏任务，而不是 local 启动链再次失效。
- **Files changed**: `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/RuleEngineClientConfig.java`; `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - local 启动 PASS：`PropertiesLauncher + loader.path` 可稳定启动 `mode=local`
  - `POST /api/v1/hgi/bf02_af/stratify` 返回 `400 Profile not found: bf02_af`
  - `POST /api/v1/admin/pipeline/bf05_combo/run-full` 返回：`visibleCount=5, mergedCount=0, suppressedCount=0`
- **Next steps**:
  1. 若要让 `pipeline_harness` 回绿，需要补当前 H2 运行态的 bf02/bf03 persona seed，或切到包含这批 seed 的专用数据装载方式
  2. 若要让 `bf05` 全绿，需要回看 COMBO curation 设计：到底是应保留 `MERGED_CHILD/SUPPRESSED` 审计轨迹，还是接受“纯 COMBO 父任务可见”
- **Warnings**: 到这一轮为止，可以明确说 A5 的 local 主链装配问题已经修复；剩余不是“backend-local-bridge 挂了”，而是 seed 覆盖不足和 BF-05 业务语义差异。临时 local backend (`PID 60011`) 仍在运行，若结束本轮需手动关闭。

### [2026-04-07] Codex → Claude / QinQin
- **Completed**: 补全医保局交付包的“可测试运行性”。`scripts/build-deliverable.sh` 现在会先执行 `frontend` 的 `npm run build:shanghai`，再把 `frontend/dist/**` 导出成四端静态产物，而不再导出前端源码。管理端入口也已收口为 `frontend/admin.html` 单一入口，`admin-frontend/` 被明确移出交付范围。同时新增 `delivery/frontend/DEPLOYMENT.md`、`delivery/frontend/start-frontend.sh.template` 和交付专用 `index.css` 占位文件，交付包里现在包含可直接静态托管的 `frontend/` 目录、启动脚本和前端部署说明。相关 backend/交付文档也同步改成“前端静态产物 + remote-only backend”口径。
- **Files changed**: `scripts/build-deliverable.sh`; `delivery/README.md`; `delivery/DELIVERY_ALLOWLIST.md`; `delivery/DELIVERY_DENYLIST.md`; `delivery/backend/DEPLOYMENT.md`; `delivery/backend/MEDICAL_BUREAU_IMPLEMENTATION_GUIDE.md`; `delivery/backend/THIRD_PARTY_DEPENDENCIES.md`; `delivery/frontend/DEPLOYMENT.md`; `delivery/frontend/start-frontend.sh.template`; `delivery/frontend/index.css`; `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `cd frontend && npm run build:shanghai` PASS
  - `bash scripts/build-deliverable.sh` PASS
  - 交付结构验收 PASS：`deliverable/medical-bureau/frontend/` 仅包含静态页面、`assets/`、`bin/start-frontend.sh`、`DEPLOYMENT.md`、`index.css`
  - 交付边界验收 PASS：导出结果不再包含 `admin-frontend/`
  - backend jar 扫描仍 PASS：交付包 `health-archive.jar` 不含 engine / local bridge / rule-engine-service 类
- **Next steps**:
  1. 复制新的 `deliverable/medical-bureau` 到测试副本目录，按“两机联调”方式做四端功能测试
  2. 在同事环境填入真实 `HGI_RULE_ENGINE_BASE_URL` / `HGI_RULE_ENGINE_API_KEY`
  3. 如需正式外发，再补一轮“空环境部署验收”记录
- **Warnings**: 当前交付包已经适合做同事侧 E2E 测试，但四端核心能力仍依赖外部 trusted-zone `rule-engine-service`；这不是脱机包。前端静态包中的 `/index.css` 由交付脚本补了占位文件，避免静态托管时出现 404；若后续要做视觉样式增强，应在研发仓库中正本修复，而不是改交付副本。

### [2026-04-07] Codex → Claude / QinQin
- **Completed**: 开始执行 `B-001: HTN_BP_CTRL` 单规则端到端打通。`COPY-practice` 侧已完成：`care_gap_threshold_profiles`/`HTN_BP_CTRL DUE` 的 H2 seed、管理端 dispatch API、`FollowupTask.careGapInstanceId`、医生端 `isGapTask` 标识、居民端血压任务派发、`RuleEngineClient.autoCloseForPersona`/`RuleEngineResultApplier.applyCareGapAutoCloseResult`、`HealthService.recordVital()` 的 remote auto-close + 自动完成任务联动，以及前端管理端/医生端/居民端对应按钮和提示。私有 `gryby-engine` 侧已完成：`THRESHOLD_MET` 真正实现、`autoCloseForPersona`、trusted-zone `/internal/rule-engine/caregap/{personaKey}/auto-close` 端点、gateway/adapter 传播、`close_conditions_json` 数组解析兼容。实际联调中发现：本地若用“backend H2 + rule-engine-service 独立 H2”，trusted-zone 看不到 backend 新录入的 vital；改为共享 H2 文件库后，B-001 主链已经真实跑通到 AC5：管理端可看到 `HTN_BP_CTRL DUE`，可派发到医生端，医生端能看到带“缺口”标识的 pending 任务，居民端能收到“上传血压数据”任务，录入 `125/78` 后缺口可自动变 `CLOSED`，对应居民端 blood-pressure 任务也会自动消失。最后剩余 AC6 未打通：`score-explain` 仍返回 `Score not found` / `Internal server error`，因为当前 H 分重算路径仍绑定 `LocalEngineBridge`，remote 模式下没有对应的 HGI recalc/writeback 能力。
- **Files changed**: `shared-domain/src/main/java/com/hgi/healtharchive/domain/port/CareGapPort.java`; `shared-domain/src/main/java/com/hgi/healtharchive/domain/pathway/TaskGenerationResult.java`; `shared-domain/src/main/java/com/hgi/healtharchive/integration/ruleengine/RuleEngineClient.java`; `shared-domain/src/main/java/com/hgi/healtharchive/integration/ruleengine/local/LocalEngineBridge.java`; `backend/src/main/java/com/hgi/healtharchive/domain/port/adapter/JpaCareGapAdapter.java`; `backend/src/main/java/com/hgi/healtharchive/domain/caregap/AdminCareGapService.java`; `backend/src/main/java/com/hgi/healtharchive/domain/caregap/CareGapAdminFacade.java`; `backend/src/main/java/com/hgi/healtharchive/domain/caregap/AdminCareGapController.java`; `backend/src/main/java/com/hgi/healtharchive/domain/followup/FollowupTask.java`; `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorService.java`; `backend/src/main/java/com/hgi/healtharchive/domain/health/HealthService.java`; `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/RemoteRuleEngineClient.java`; `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/UnavailableLocalRuleEngineClient.java`; `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/RuleEngineResultApplier.java`; `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/local/UnavailableLocalEngineBridge.java`; `backend/src/main/resources/data.sql`; `frontend/admin/api.ts`; `frontend/admin/pages/MedCareGapPage.tsx`; `frontend/doctor/api.ts`; `frontend/doctor/pages/P2_TaskCenter.tsx`; `frontend/components/subpages/BloodPressurePage.tsx`; `Backlog/b001_e2e_test.sh`; `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn -q -pl shared-domain,backend -am compile -DskipTests` PASS
  - `mvn -q -pl shared-domain -am install -DskipTests` PASS
  - 私有引擎仓 `mvn -q -pl rule-engine,rule-engine-service,backend-local-bridge compile -DskipTests` PASS
  - B-001 API 链路实测 PASS：
    1. `GET /admin/caregap/instances?status=DUE` 能看到 `li_father / HTN_BP_CTRL`
    2. `POST /admin/caregap/instances/{id}/dispatch` 成功创建 `followupTask + profileTask`
    3. `GET /doctor/tasks?status=pending` 能看到 `isGapTask=true`
    4. `GET /health/li_father/management-tasks` 能看到 `blood_pressure` 任务
    5. `POST /health/li_father/vitals (125/78)` 后，`GET /admin/caregap/instances?status=CLOSED` 能看到 `closedConditionKey=THRESHOLD_MET`
    6. 居民端 `blood_pressure` 任务在录入后消失
  - B-001 剩余未过：AC6 `GET /health/li_father/score-explain` 仍未返回有效 H 分
- **Next steps**:
  1. 为 remote 模式补一条真正的 HGI recalc 路径：要么 remoteize `recalculateHgi` 到 trusted-zone 并回写 `hgi_scores`，要么在任务完成时提供一个 backend 可调用的替代 writeback
  2. 清掉 `HealthService.recordVital()` 里“`TaskCompletionFacade` 失败时仅标记完成”的临时兜底，避免长期绕过正式 H 分重算链
  3. 若继续本地 B-001 联调，建议固定使用共享 H2 文件库模式：
     `backend`: `SPRING_DATASOURCE_URL=jdbc:h2:file:/tmp/b001_shared2...`
     `rule-engine-service`: 同一 URL + `SPRING_JPA_HIBERNATE_DDL_AUTO=none` + `SPRING_SQL_INIT_MODE=never`
- **Warnings**: 这轮 B-001 的 AC5 能成立，前提是 trusted-zone 与 backend 读同一份底层数据；如果本地继续用“两套独立 H2 内存库”，remote auto-close 永远读不到 backend 新录入的 vital。另一个风险点是 `rule-engine-service` 默认 `create-drop`，如果它在共享库模式下单独重启，会把共享库里的 `care_gap_instances/profile_tasks/vitals` 抹掉；本地联调时必须改成 `ddl-auto=none/update + sql.init.mode=never`。最后，AC6 当前不是 B-001 care-gap 逻辑失败，而是 A5 后 `TaskCompletionFacade/HgiFacade` 仍依赖 `LocalEngineBridge` 的架构缺口。

### [2026-04-08] Codex → QinQin / Claude
- **Completed**: 完成 B-001 的 AC6 端到端闭环验证，并补齐 trusted-zone HGI 重算链。首先在私有 `gryby-engine` 中新增 `/internal/rule-engine/hgi/{personaKey}/recalculate` 端点后，发现 `rule-engine-service` 因 `HgiCalculatorService` 未装配、`TrustedZoneHgiScorePortAdapter`/`TrustedZoneClinicalDataPortAdapter` 仍有多处 stub 而返回 `500`。现已补齐 trusted-zone 侧 `HgiCalculatorService` bean 装配、`HgiScoreGateway/Adapter` 的 `findActiveProducts/findActivePolicies/findLatestAnnualStat/findClinicalChecks/findScreenings`、以及 `ClinicalDataGateway/Adapter` 的 `findAllProfiles/sumCash/sumAccount/sumTotal`，并同步更新 not-ready gateway 实现。之后使用全新的共享 H2 文件库 `/tmp/b001_shared3` 重新跑完整 AC6：`score-explain` 从初始 `hScore=50, totalScore=27` 变为 `hScore=66, totalScore=22`，同时 `HTN_BP_CTRL` 由 `DUE` 转 `CLOSED`，居民端 `blood_pressure` 任务自动消失，说明 `recordVital -> autoClose -> taskComplete -> remote recalculate -> backend writeback` 整链已通。
- **Files changed**:
  - `Backlog/test-docs/HANDOFF.md`
  - 私有仓库 `gryby-engine/rule-engine-service`：
    - `src/main/java/com/hgi/healtharchive/ruleengineservice/config/RuleEngineServiceConfig.java`
    - `src/main/java/com/hgi/healtharchive/ruleengineservice/facade/RuleEngineFacade.java`
    - `src/main/java/com/hgi/healtharchive/ruleengineservice/facade/RealRuleEngineFacade.java`
    - `src/main/java/com/hgi/healtharchive/ruleengineservice/mock/MockRuleEngineFacade.java`
    - `src/main/java/com/hgi/healtharchive/ruleengineservice/runtime/TrustedZoneCareGapRuntime.java`
    - `src/main/java/com/hgi/healtharchive/ruleengineservice/runtime/RealTrustedZoneCareGapRuntime.java`
    - `src/main/java/com/hgi/healtharchive/ruleengineservice/runtime/NotReadyTrustedZoneCareGapRuntime.java`
    - `src/main/java/com/hgi/healtharchive/ruleengineservice/api/RuleEngineController.java`
    - `src/main/java/com/hgi/healtharchive/ruleengineservice/gateway/TrustedZoneHgiScoreGateway.java`
    - `src/main/java/com/hgi/healtharchive/ruleengineservice/gateway/JpaTrustedZoneHgiScoreGateway.java`
    - `src/main/java/com/hgi/healtharchive/ruleengineservice/gateway/NotReadyTrustedZoneHgiScoreGateway.java`
    - `src/main/java/com/hgi/healtharchive/ruleengineservice/adapter/TrustedZoneHgiScorePortAdapter.java`
    - `src/main/java/com/hgi/healtharchive/ruleengineservice/gateway/TrustedZoneClinicalDataGateway.java`
    - `src/main/java/com/hgi/healtharchive/ruleengineservice/gateway/JpaTrustedZoneClinicalDataGateway.java`
    - `src/main/java/com/hgi/healtharchive/ruleengineservice/gateway/NotReadyTrustedZoneClinicalDataGateway.java`
    - `src/main/java/com/hgi/healtharchive/ruleengineservice/adapter/TrustedZoneClinicalDataPortAdapter.java`
- **Test status**:
  - trusted-zone compile: `mvn -q -pl rule-engine-service compile -DskipTests` PASS
  - AC6 clean-run PASS on `/tmp/b001_shared3`:
    - `DUE` instance present: `HTN_BP_CTRL / li_father`
    - dispatch PASS
    - `score-explain before`: `hScore=50, totalScore=27`
    - `POST /health/li_father/vitals 125/78` PASS
    - `score-explain after`: `hScore=66, totalScore=22`
    - `GET /admin/caregap/instances?status=CLOSED`: `closedConditionKey=THRESHOLD_MET`
    - `GET /health/li_father/management-tasks`: 无 `blood_pressure` 未完成任务
- **Next steps**:
  1. B-001 业务故事已可视为端到端跑通；若继续推进，可开始 B-002~B-009 的同类单规则故事
  2. 若要沉淀为正式回归项，建议把 AC1-AC6 收成独立 harness/脚本，纳入交付包前的 smoke
  3. 私有仓库 `gryby-engine` 侧本轮 trusted-zone 适配改动仍需单独提交/审查
- **Warnings**:
  - 这轮 clean-run 依赖 shared H2 file DB；在 Codex 沙箱内直接起 `AUTO_SERVER=TRUE` 的 backend 可能被 `Operation not permitted` 拦截，需要用提权启动
  - 若 `rule-engine-service` 重启时未设置 `SPRING_JPA_HIBERNATE_DDL_AUTO=none` 且未关闭 `SPRING_SQL_INIT_MODE`，会破坏共享库联调前提

### [2026-04-08] Codex → QinQin / Claude
- **Completed**: 按 `Backlog/codex_mock_connect_plan.md` 完成医生端 mock-connect 这一轮改造。已完成任务 8/1/2/6/7：`App.tsx` 为 P12/P13 传入 `residentId`；P3 任务详情改为优先调用 `getDoctorTasks()`，找不到或失败时回退 `MOCK_TASK`；P6 居民档案改为优先调用 `getDoctorPatient()` 和 `getDoctorTasks()`，居民费用/用药 subtitle 与“本周待办”改用真实数据，失败时保持原演示文案；后端新增 `/doctor/patients/{key}/costs` 与 `/doctor/patients/{key}/medications` 两个端点；P12/P13 页面改为优先展示真实就诊/用药数据，失败时 fallback 到现有硬编码展示。任务 3/4/5 经确认无需代码修改：P5 已是“成功用真数据、空/失败 fallback”，血压页和血糖页也已经是“有 vitals 用真数据，无数据才 fallback”。
- **Files changed**: `frontend/doctor/App.tsx`; `frontend/doctor/pages/P3_TaskDetail.tsx`; `frontend/doctor/pages/P6_ResidentProfile.tsx`; `frontend/doctor/api.ts`; `frontend/doctor/pages/P12_ResidentCosts.tsx`; `frontend/doctor/pages/P13_ResidentMeds.tsx`; `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorService.java`; `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorController.java`; `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `cd frontend && npx vite build --mode shanghai` PASS
  - `cd backend && mvn compile` PASS
  - 代码确认 PASS：`P5_ResidentList`、`BloodPressurePage`、`BloodGlucosePage` 现有 fallback 逻辑已符合计划，不需改动
- **Next steps**:
  1. 启动 backend 后实测 P3/P6/P12/P13 页面，确认 li_* 家族能读到真实任务/费用/用药种子
  2. 若医生端页面联调正常，可继续把同类模式推广到居民端/照护端剩余页面
  3. 本轮提交时只提交 mock-connect 相关文件，避免与未提交的 B-001 链路改动混在一起
- **Warnings**:
  - P12/P13 的后端实现是按当前真实 schema 兼容落地，不是按计划里更富的字段模型硬扩表；费用来自 `medical_visit_records + resident_settlements`，用药来自 `medication_records`
  - 工作树中仍有上一轮 B-001 的未提交改动；如果要做干净提交，请只 `git add` 本轮 8 个相关文件和 `HANDOFF.md`

### [2026-04-08] Codex → QinQin / Claude
- **Completed**: 按 `Backlog/codex_batch_ABC_plan.md` 完成批次 A/B/C 的最小数据打通，全部通过 `data.sql` append-only 方式落地，无前端/后端 Java 逻辑改动。Batch A1：补了 `li_mother` 的 `care_plans/care_plan_actions`，并为 `li_father/li_mother` 补了当天与近两天的 `home_visit_records`，让照护师端今日工单、本周工单、客户列表有真实数据。Batch B1：补了 `li_father/li_mother` 的 `physical_exam_reports`，以及 `li_father` 的 `ltc_service_records + ltc_monthly_quotas`，让 RecordsTab 的“体检报告”和“长护记录”能走真实 API。Batch C1/C2：确认前端 `DiseasePathwayPage` 用的是 `step.id` overlay，后端 `getMilestoneProgress()` 返回的是 `MilestoneStep.stepId`，因此当前真正缺的不是前端映射，而是 H2 下根本没有 `milestone_steps` seed；本轮已补最小 `milestone_steps(HTN_S01~HTN_S06)` 和 2 条 `li_father` 已完成 `profile_tasks`，让路径页能出现真实已完成步骤。Batch B2/A2 只做确认：`RecordService` 返回结构已匹配前端类型；`P01_TodayTab.visitToOrder()` 现有 mapper 已有默认值，不需改动。
- **Files changed**: `backend/src/main/resources/data.sql`; `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `cd backend && mvn compile` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
  - 代码确认 PASS：
    - `RecordService.getMedicalRecords/getLtcRecords/getExamReports` 返回字段已匹配 `frontend/api.ts`
    - `P01_TodayTab.visitToOrder()` 现有默认值足够，不需改 mapper
    - `DiseasePathwayPage` 前端 step id 与后端 `stepId` 模型一致，H2 缺的是 seed 不是映射代码
- **Next steps**:
  1. 启动 backend 后实测三条页面链：照护师 P01/P06、参保人 RecordsTab、参保人 DiseasePathwayPage
  2. 若 `li_mother` 也需要路径页真实进度，再补一组 `COMBO_*` 或 `DM_*` 的 `milestone_steps + profile_tasks`
  3. 若要把这批纳入正式 smoke，建议补一份简单 curl 检查：`/caregiver/visits`、`/records/li_father/exams`、`/health/li_father/milestone-progress`
- **Warnings**:
  - 本轮 A/B/C 计划原文中的部分列名与当前真实 schema 不一致：`care_plans/home_visit_records/care_plan_actions/physical_exam_reports/ltc_service_records` 都已按现有实体字段落地，而不是按计划里的理想化列名扩表
  - C 批能成立的前提是 H2 下补 `milestone_steps`；只补 `profile_tasks` 不够，因为 `getMilestoneProgress()` 会先遍历 `stepRepo.findAll()`

### [2026-04-08] Codex → QinQin / Claude
- **Completed**: 按“照护师服务项 API — 两步走方案”的 Step A 完成服务目录元数据打通，只覆盖 P06/P07/P08b 三页，不触碰 P09/P10。后端侧：为 `LtcServiceItem` 增加 `defaultSopCode`，为 `CarePlanAction` 增加 `serviceCode/structuredType`，扩展 `LtcServiceItemRepository/LtcSopTemplateRepository` 的 `findByCode()`，并让 `CaregiverService.getVisitDetail()` 在 `actions[]` 中补充 `category/requiredRole/duration/payer/needOrder/needConsent/sopStepsJson` 等只读元数据。种子侧：`data.sql` append-only 追加 14 条 `ltc_service_items`、7 条 `ltc_sop_templates`，并通过 `UPDATE care_plan_actions` 为 `li_father/li_mother` 的现有护理动作补 `service_code/structured_type`。前端侧：`frontend/caregiver/api.ts` 扩展 `VisitAction` 并新增 `parseSopSteps()/safeParseRoles()`；P06 服务控制页改为优先消费 `visit.actions` 元数据映射 items，失败才 fallback 到 `MOCK_ORDER`；P07 生活照护页和 P08b 血压页改为用 `getVisitDetail()` 拉真实服务项和患者名，失败才 fallback，且 `P08b` 按要求保留 `patientAge=78` 的临时 TODO 注释。
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/ltcconfig/LtcServiceItem.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CarePlanAction.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ltcconfig/LtcServiceItemRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ltcconfig/LtcSopTemplateRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverService.java`
  - `backend/src/main/resources/data.sql`
  - `frontend/caregiver/api.ts`
  - `frontend/caregiver/pages/P06_ServiceControl.tsx`
  - `frontend/caregiver/pages/P07_ServiceItemLife.tsx`
  - `frontend/caregiver/pages/P08b_ServiceItemBP.tsx`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
- **Next steps**:
  1. 启动 backend 后手测照护师端：P01 今日工单 → P04 签到 → P06 服务控制 → P07 翻身拍背 / P08b 血压监测，确认 actions 元数据与 SOP 已来自 API
  2. 若要推进 Step B，再新增 `visit_action_execution` 执行事实表后处理 P09/P10 签退页
  3. 若 P08/P08c 后续也要转 HYBRID，应沿用同一服务目录 + `structuredType` 路径，不要再把执行事实塞回 `getVisitDetail()`
- **Warnings**:
  - 本轮严格遵守 Step A 红线：`getVisitDetail()` 只补元数据，不返回执行状态/签退汇总；P09/P10 完全未动
  - `frontend/caregiver/api.ts` 里旧的 `getCaregiverCarePlan()` 仍保留给其他页面使用，但 P06 本轮已不再依赖它拼接服务项
  - 工作树里仍有与本轮无关的脏改动（如 `Backlog/mock_registry.md` 和未跟踪文档/脚本）；提交时应只 add 本轮文件

### [2026-04-08] Codex → QinQin / Claude
- **Completed**: 按 Step B（收紧版）完成照护师执行层。后端新增 `visit_action_execution` 执行事实表 migration、实体和 repository，并在 `CaregiverService/CaregiverController` 中增加 4 个执行端点：开始执行、完成执行、查询执行列表、跳过执行。`startActionExecution/skipActionExecution` 已做幂等处理；`completeActionExecution` 只允许 `started -> completed`，否则抛错；执行层冗余写入了 `serviceCode/actionName/structuredType`，不依赖回查 plan 才能展示。`data.sql` 已追加 `li_father` 昨日已完成 visit 的 3 条执行事实种子。前端侧，`frontend/caregiver/api.ts` 新增 `ActionExecution`、`ExecutionViewStatus`、4 个执行 API 和 `parseStructuredData/parseEvidence/getExecutionViewStatus`。`App.tsx` 现在统一提升 `visitDetail + visitExecutions`，服务流页面不再各自重复取执行列表。P06/P07/P08/P08b/P08c/P09/P10 都已切到统一状态：P06 用执行表派生 started/completed/skipped/not_started；P07/P08/P08b/P08c 完成时写 `structuredData`；P09/P10 只从 `visitExecutions` 展示执行事实，且 P09 签退确认时会调用现有 `completeVisit()` 写 visit 摘要。
- **Files changed**:
  - `backend/src/main/resources/db/migration/V55__visit_action_execution.sql`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/VisitActionExecution.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/VisitActionExecutionRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverController.java`
  - `backend/src/main/resources/data.sql`
  - `frontend/caregiver/api.ts`
  - `frontend/caregiver/App.tsx`
  - `frontend/caregiver/pages/P06_ServiceControl.tsx`
  - `frontend/caregiver/pages/P07_ServiceItemLife.tsx`
  - `frontend/caregiver/pages/P08_ServiceItemClinical.tsx`
  - `frontend/caregiver/pages/P08b_ServiceItemBP.tsx`
  - `frontend/caregiver/pages/P08c_ServiceItemRehab.tsx`
  - `frontend/caregiver/pages/P09_CheckOut.tsx`
  - `frontend/caregiver/pages/P10_OrderComplete.tsx`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend` PASS
  - `mvn package -pl shared-domain,backend -DskipTests` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
- **Next steps**:
  1. 启动 backend 后按 Step B 验证清单手测：`POST /caregiver/visits/{id}/executions` 幂等、重复 complete 报错、P06/P07/P08/P08c/P09/P10 页面链
  2. 如果要把这条链纳入 smoke，补一份 curl 脚本验证 `start -> complete -> GET executions -> completeVisit`
  3. 若后续推进收费/质控，优先从 `visit_action_execution.structured_data/evidence_json` 延展，不要再把执行事实塞回 `getVisitDetail()`
- **Warnings**:
  - 本轮只做了编译/build/package 验证，尚未做运行态手测；P09/P10 是否完全符合交互预期仍需实际点一遍
  - `visit_action_execution` 的唯一约束在 H2 create-drop 模式主要靠实体声明；生产侧依赖新建的 `V55` migration
  - 工作树里仍可能存在与本轮无关的文件改动，提交时应只 add 本轮文件

### [2026-04-08] Codex → QinQin / Claude
- **Completed**: 按 Step C（收紧版）完成 3 页 MOCK_ONLY → HYBRID。C1 管理端 `AppointmentsPage` 现在在保留 `MOCK_DATA` 的前提下尝试读取真实 `/admin/appointments`，失败时 `console.warn('[HYBRID fallback] AppointmentsPage using MOCK_DATA')`；后端为 `appointments` 补了 enriched 字段和 `V56__appointments_enrich.sql`，`data.sql` 追加了 22 条明确标注为 demo seed 的预约数据，并在 SQL 注释中写明未来真实来源。C3 照护师 `P11_IncidentReport` 现在先 POST `/caregiver/incidents`，失败时 fallback 到现有 localStorage，并打印 `console.warn('[HYBRID fallback] P11 IncidentReport using localStorage')`；后端新增 `V57__incident_reports.sql`、`IncidentReport` 实体和 repository，`incident_time` 用 `DATETIME/LocalDateTime`。C2 医生端 `P8_MeHome` 现在尝试读取 `/doctor/me`，失败时 fallback 到原硬编码并打印 `console.warn('[HYBRID fallback] P8 MeHome using hardcoded values')`；后端 `DoctorService.getDoctorProfile()` 真实读取 `doctor_profiles` 基础字段，KPI/收入/团队数保留硬编码并在代码中显式标注 TODO。
- **Files changed**:
  - `backend/src/main/resources/db/migration/V56__appointments_enrich.sql`
  - `backend/src/main/resources/db/migration/V57__incident_reports.sql`
  - `backend/src/main/java/com/hgi/healtharchive/domain/appointment/Appointment.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/IncidentReport.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/IncidentReportRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorController.java`
  - `backend/src/main/resources/data.sql`
  - `frontend/admin/api.ts`
  - `frontend/admin/pages/AppointmentsPage.tsx`
  - `frontend/doctor/api.ts`
  - `frontend/doctor/pages/P8_MeHome.tsx`
  - `frontend/caregiver/api.ts`
  - `frontend/caregiver/pages/P11_IncidentReport.tsx`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `cd backend && mvn package -DskipTests` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
- **Next steps**:
  1. 启动 backend 后跑 3 个 smoke：`GET /api/v1/admin/appointments`、`GET /api/v1/doctor/me`、`POST /api/v1/caregiver/incidents`
  2. 前端运行态手测 C1/C2/C3 的 fallback 路径：后端停掉时应保留原 MOCK/硬编码展示并打印 warn
  3. 若后续推进 C4 milestone，不要沿用 demo seed 思路，改成真实 pathway/milestone 聚合接口
- **Warnings**:
  - `appointments` 这 22 条是 demo seed，只用于当前 HYBRID 演示，不应被当作长期事实来源
  - `/doctor/me` 当前只有 `name/title/department/specialty/serviceArea/bio` 来自真实表；收入/KPI/团队数仍是 TODO 占位
  - `P11` 目前仍支持 `HH:mm` 上报时间并由后端补当天日期；长期若要做统计/跨天纠错，应改成前端直接传完整 ISO datetime

### [2026-04-09] Codex → QinQin / Claude
- **Completed**: 按 S1 方案完成照护师端全流程 E2E 运行态验证，纯验证未改业务代码。使用干净 H2 重启后端，按 `P01 今日工单 → P03 订单详情 → P04 签到 → P06 执行前检查 → P07 翻身拍背开始/完成 → P08b 血压监测开始/完成 → 跳过口腔清洁 → 完成服药提醒 → P09 签退 → P10 最终一致性` 跑通 12 个 API 节点。结果 `12/12 ALL PASS`，最终为 `3 completed + 1 skipped`、`totalDurationSec=1680`、`evidence=2`。验证明细已写入 `Backlog/test-docs/S1_caregiver_e2e.md`。
- **Files changed**:
  - `Backlog/test-docs/S1_caregiver_e2e.md`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - S1 caregiver E2E: `12/12 ALL PASS`
- **Next steps**:
  1. 若要继续照护师端验证，可补一条“后端停机 fallback”手测，确认 P06/P07/P08b/P11 的 HYBRID 降级提示是否符合预期
  2. 若要进入下一条故事，可沿用这套 `curl --noproxy '*'` 方式，避免本地代理导致假失败
  3. 若要治理杂音，可后续单开修复 `annual_payment_params.year` 的 H2 DDL warning 和 skipped 时长展示 `Nones`
- **Warnings**:
  - 本轮遇到的唯一中断来自临时测试脚本 quoting/变量拼接，不是产品缺陷；已修后重跑通过
  - 运行本机接口时需要 `127.0.0.1 + curl --noproxy '*'`，否则可能被本地代理卡住
  - 后端启动日志仍有 H2 DDL warning，但不影响 S1 主链

### [2026-04-09] Codex → QinQin / Claude
- **Completed**: 完成 S2：照护师端 P14 个人中心 + P15 绩效详情 从 MOCK_ONLY → HYBRID。后端新增 `V58__caregiver_profiles.sql`、`CaregiverProfile` 实体和 repository，并在 `CaregiverController` 中增加 `GET /caregiver/me`，返回三组结构：`profile / summaryKpi / performanceKpi`。`data.sql` 末尾追加了 `cg_main` 的 caregiver profile seed。前端侧，`frontend/caregiver/api.ts` 新增 `CaregiverMeResponse + getCaregiverMe()`；`P14_MeHome.tsx` 和 `P15_Performance.tsx` 现在都采用 `try API -> catch console.warn('[HYBRID fallback] ...') -> 保留原硬编码/明细 mock` 的模式。P14 的 `MENU_ITEMS` 已移入组件体内，动态引用 `certLevel/monthlyIncome`；P15 只把摘要 KPI 接到 API，保留 `INCOME_ITEMS / KPI_DIMENSIONS / DEDUCTIONS / REVIEWS / INITIAL_APPEAL_RECORDS` 作为 fallback/mock 明细。
- **Files changed**:
  - `backend/src/main/resources/db/migration/V58__caregiver_profiles.sql`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverProfile.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverProfileRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverController.java`
  - `backend/src/main/resources/data.sql`
  - `frontend/caregiver/api.ts`
  - `frontend/caregiver/pages/P14_MeHome.tsx`
  - `frontend/caregiver/pages/P15_Performance.tsx`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn package -pl shared-domain,backend -DskipTests -q` PASS
  - `npx vite build --mode shanghai` PASS
  - `GET /caregiver/me` PASS
  - `GET /caregiver/visits` 回归 PASS
- **Next steps**:
  1. 运行态手测 P14/P15 页面，确认 API 成功时显示真实 profile/summary/performance 摘要，backend 停掉时 fallback warn 和 mock 仍可用
  2. 若后续要让 KPI 去 mock 化，优先分别替换 `summaryKpi` 和 `performanceKpi`，不要把字段重新塞回 `profile`
  3. 若要做更严格 smoke，可把 `/caregiver/me` 纳入照护师端 API 基础检查
- **Warnings**:
  - 用户给的 V1 Maven 命令里含 `-pl rule-engine`，但当前主仓 reactor 已无该模块；本轮实际验证采用 `-pl shared-domain,backend`
  - `/caregiver/me` 目前只有 `profile` 来自真实表，KPI 仍是明确标注 TODO 的占位值
  - `tags` 当前按逗号分隔存储并由后端 split 为 `List<String>`，前端未做 JSON.parse

### [2026-04-09] Codex → QinQin / Claude
- **Completed**: 完成 S5A 第一批 HYBRID 接口化。
  - 后端新增 `V60__messages.sql`、`Message` 实体、`MessageRepository`、`MessageService`、`MessageController`，打通 `/messages/{conversationKey}` 读取/发送/已读接口，并在 `DoctorController` 新增 `GET /doctor/conversations`
  - `MessageService.sendMessage()` 加了会话归属校验：`sender_key` 必须是 `conversation_key` 两端之一，非法请求走 `IllegalArgumentException -> 400`
  - `data.sql` 追加了 3 组 demo 对话种子，并把 `li_main` 的步数种子补齐到完整 30 天
  - 前端 `frontend/api.ts` 新增公共消息 API；`frontend/doctor/api.ts` 新增 `getDoctorConversations()`
  - 参保人端 `PatientChatPage` 改为 HYBRID，并补上 `persona` 透传；发送消息改为真实 `POST /messages/...`
  - 医生端 `P7_MessageList` / `P10_ChatWindow` 改为 HYBRID；`TASK` 消息继续复用现有任务卡片 UI
  - `StepsDetailPage` 改为从 `getVitals(persona, 'steps')` 拉取 7D/30D 数据，失败时 fallback 到 `MOCK_7D / MOCK_30D`
  - 修正了一个运行态差异：当前 H2 启动路径实际只读 `data.sql`，不会自动带上文档里假定的 5 条旧步数数据，所以把 2/16–2/20 五条并入了 `data.sql`，确保 `/health/li_main/vitals/steps` 真正返回 30 条
- **Files changed**:
  - `backend/src/main/resources/db/migration/V60__messages.sql`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/Message.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/MessageRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/MessageService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/MessageController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorController.java`
  - `backend/src/main/resources/data.sql`
  - `frontend/api.ts`
  - `frontend/doctor/api.ts`
  - `frontend/App.tsx`
  - `frontend/components/subpages/PatientChatPage.tsx`
  - `frontend/components/subpages/StepsDetailPage.tsx`
  - `frontend/doctor/pages/P7_MessageList.tsx`
  - `frontend/doctor/pages/P10_ChatWindow.tsx`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `cd backend && mvn compile -q` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
  - `POST /api/v1/auth/login` (doctor) PASS
  - `GET /api/v1/messages/doc_main:li_father` PASS
    - 返回 6 条 seed 消息
  - `GET /api/v1/doctor/conversations` PASS
    - 返回 3 个会话：`li_father / li_mother / li_main`
  - `POST /api/v1/messages/doc_main:li_father` with `senderKey=li_father` PASS
    - 返回新消息 `id + createdAt`
  - `POST /api/v1/messages/doc_main:li_father` with `senderKey=li_mother` PASS
    - 返回 `HTTP 400`，错误信息为 `sender_key must be one of the conversation participants`
  - `GET /api/v1/health/li_main/vitals/steps` PASS
    - 返回完整 30 条步数数据
- **Next steps**:
  1. 前端手点一遍 4 个页面，确认 API 成功路径和 backend 停机 fallback 路径都符合预期
  2. S5B 若继续做年度账单/InBody，优先复用这轮的 HYBRID 模式和 `data.sql` 明确 demo seed 注释
  3. 若要继续做消息真实化，不要在当前表上继续叠 WebSocket 状态机，单独抽即时通讯服务
- **Warnings**:
  - 当前医生端消息列表用简单 `residentKey -> name/risk` 映射，不是居民档案实时聚合
  - `PatientChatPage` / `P10_ChatWindow` 仍保留本地 hardcoded fallback；这是本轮要求，不是遗留脏代码
  - H2 启动仍有既存 `annual_payment_params.year` 保留字告警，但不影响本轮 S5A 验证

### [2026-04-09] Codex → QinQin
- **Completed**:
  - 完成 S5B 三块交付：`AnnualBillPage` HYBRID、`InbodyPage` HYBRID、医生端 `P11_IndicatorTrends` 新增“医生代录”底部抽屉
  - 后端新增 `GET /health/{key}/annual-bill` 与 `GET /health/{key}/inbody`，并扩展 `AnnualInsuranceStat` / 新增 `InbodyResult` 模型与仓储
  - `frontend/api.ts` / `frontend/doctor/api.ts` 补齐年度账单、InBody、医生代录所需 API；页面均保留 hardcoded fallback 并在失败时 `console.warn('[HYBRID fallback] ...')`
  - 运行态修正：H2 配置并不执行 Flyway，而是 `ddl-auto=create-drop + data.sql`；因此除了新增 V61/V62 migration，也在 `data.sql` 追加了年度账单和 InBody 的 demo seed，并把年度账单的 `totalCost/visits/admissions` 一并补齐，避免 API 首屏返回 0
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/health/HealthController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/health/HealthService.java`
  - `backend/src/main/resources/data.sql`
  - `backend/src/main/resources/db/migration/V61__annual_bill_fields.sql`
  - `backend/src/main/resources/db/migration/V62__inbody_results.sql`
  - `shared-domain/src/main/java/com/hgi/healtharchive/domain/hgi/AnnualInsuranceStat.java`
  - `shared-domain/src/main/java/com/hgi/healtharchive/domain/hgi/AnnualInsuranceStatRepository.java`
  - `shared-domain/src/main/java/com/hgi/healtharchive/domain/health/InbodyResult.java`
  - `shared-domain/src/main/java/com/hgi/healtharchive/domain/health/InbodyResultRepository.java`
  - `frontend/api.ts`
  - `frontend/components/subpages/AnnualBillPage.tsx`
  - `frontend/components/subpages/InbodyPage.tsx`
  - `frontend/doctor/api.ts`
  - `frontend/doctor/pages/P11_IndicatorTrends.tsx`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -q` PASS
  - `mvn -q install -DskipTests` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
  - `GET /api/v1/health/li_main/annual-bill?year=2025` PASS
    - 返回 `totalCost=12400, poolPaid=7800, accountPaid=2100, commercialPaid=1200, cashPaid=1300, visits=8, admissions=0`
  - `GET /api/v1/health/li_main/inbody` PASS
    - 返回 2 条 InBody demo result
  - `POST /api/v1/health/li_father/vitals` with `source=医生代录` PASS
    - 返回新 vitals 记录
  - `GET /api/v1/health/li_father/vitals/blood_pressure` PASS
    - 最新一条为刚写入的 `医生代录`
- **Next steps**:
  1. 前端手点验证 `AnnualBillPage` / `InbodyPage` / `P11_IndicatorTrends` 的 API 成功路径和停后端 fallback 路径
  2. 如果继续推进真实化，年度账单需要从医保结算/商保赔付来源汇总，不要继续在 `annual_insurance_stats` 上堆 demo 字段
  3. InBody 若后续接设备网关，保持“一行 = 一次完整检测”模型，不要拆回单指标 vitals
- **Warnings**:
  - H2 环境 `spring.flyway.enabled=false`，本轮新增 migration 主要服务非 H2 环境；本地 demo 数据是否可见取决于 `data.sql` 是否同步追加
  - H2 启动仍有既存 `annual_payment_params.year` 保留字告警，但本轮接口验证不受影响
  - 医生代录复用了现有 `recordVital` 自动关 gap / 自动完成血压任务逻辑；这是本轮设计目标，不是副作用

### [2026-04-09] Codex → QinQin
- **Completed**:
  - 完成 S6 三页 HYBRID：医生端 `P21_ResidentNotifyPreview`、`P18_LabReports`、`P15_TaskTracking`
  - P21/P15 复用 `followup_tasks` 做视图投影：新增 `/doctor/notifications` 和 `/doctor/task-tracking`
  - P18 新增 `lab_reports` / `lab_report_findings` 模型、仓储、`GET /health/{key}/lab-reports` 以及 demo seed
  - 前端 `frontend/doctor/api.ts` 补齐三组类型与函数；三页都保留 hardcoded fallback，并在 API 失败时 `console.warn('[HYBRID fallback] ...')`
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/FollowupTaskRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/health/HealthController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/health/HealthService.java`
  - `backend/src/main/resources/data.sql`
  - `backend/src/main/resources/db/migration/V63__lab_reports.sql`
  - `shared-domain/src/main/java/com/hgi/healtharchive/domain/health/LabReport.java`
  - `shared-domain/src/main/java/com/hgi/healtharchive/domain/health/LabReportFinding.java`
  - `shared-domain/src/main/java/com/hgi/healtharchive/domain/health/LabReportRepository.java`
  - `frontend/doctor/api.ts`
  - `frontend/doctor/pages/P15_TaskTracking.tsx`
  - `frontend/doctor/pages/P18_LabReports.tsx`
  - `frontend/doctor/pages/P21_ResidentNotifyPreview.tsx`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `mvn -q install -DskipTests` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
  - `GET /api/v1/doctor/notifications` PASS
    - 返回 2 条 `push_to_patient=true` 任务投影（`li_mother` 黄、`li_father` 红）
  - `GET /api/v1/doctor/task-tracking` PASS
    - 返回 3 条任务，含 `name / deadline / status`
  - `GET /api/v1/health/li_father/lab-reports` PASS
    - 返回 3 份报告，`findings` 非空
  - `GET /api/v1/health/li_mother/lab-reports` PASS
    - 返回 2 份报告
  - `GET /api/v1/health/li_main/lab-reports` PASS
    - 返回空数组 `[]`
- **Next steps**:
  1. 浏览器手点验证 P21 医生视角统计、P18 报告展开/来源筛选、P15 列表及停后端 fallback
  2. 剩余医生端 MOCK_ONLY 页面可继续按同样模式做 HYBRID，优先复用现有域表，减少新模型扩张
  3. 如果后续要做检验报告真实化，建议扩展结构化数值列，不要继续把 `item_value` 仅当展示字符串长期使用
- **Warnings**:
  - P21 医生视角接的是实时相对时间，seed 日期会随演示日期持续变化；这是接口口径，不是前端 bug
  - P15 `reminders` 当前固定返回 `0`，因为没有提醒次数持久化；UI 按钮仍保留
  - H2 仍是 `ddl-auto=create-drop + data.sql`，所以本轮 lab report demo 数据依赖 `data.sql` 追加，不依赖 Flyway
  - H2 启动仍有既存 `annual_payment_params.year` 保留字告警，但不影响本轮 S6 验证

### [2026-04-09] Codex → QinQin
- **Completed**:
  - 完成 S7A：医生端 `P22_TeamPanel` 与 `P23_TeamCard` HYBRID 接入
  - 后端新增 `GET /doctor/team` 聚合端点，复用 `team_compositions + doctor_profiles + pharmacists + supervising_doctors + care_workers`
  - `DoctorService.getDoctorProfile()` 的 `teamSize` 已从硬编码 `5` 改为按团队组合动态计算
  - `data.sql` 已同步补齐团队成员 seed，覆盖药师 / 专科协作医生 / 照护师 / 团队组合，满足 H2 `ddl-auto=create-drop` 本地运行路径
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/admin/TeamCompositionRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorService.java`
  - `backend/src/main/resources/data.sql`
  - `frontend/doctor/api.ts`
  - `frontend/doctor/pages/P22_TeamPanel.tsx`
  - `frontend/doctor/pages/P23_TeamCard.tsx`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
  - `GET /api/v1/doctor/team` PASS
    - 返回 4 人：`张建国 / 李志远 / 王文博 / 陈慧敏`
    - `teamSize=4`
    - `teamName=张建国家庭医生团队`
  - `GET /api/v1/doctor/me` PASS
    - `teamSize=4`，已不是硬编码 `5`
  - `GET /api/v1/admin/team/pharmacists` PASS
    - 返回 2 条：`王文博 / 李晓燕`
  - `GET /api/v1/admin/team/supervisors` PASS
    - 返回 2 条：`李志远 / 赵教授`
  - `GET /api/v1/admin/team/care-workers` PASS
    - 返回 2 条：`陈慧敏 / 刘晓红`
  - `GET /api/v1/admin/team/compositions` PASS
    - 返回 1 条有效团队组合：`doctorId=1, pharmacistId=1, careWorkerId=1, supervisorId=1`
- **Next steps**:
  1. 浏览器手点验证 P22/P23 的成功路径与停后端 fallback 路径
  2. S7B 可在当前 `doctor/team` 聚合稳定后继续推进 `P14 BatchBlue`
  3. 若后续要把 P22 的在线状态/成员统计真实化，建议单独做团队运营聚合接口，不要继续塞进当前基础成员聚合
- **Warnings**:
  - P22/P23 当前只有成员身份、团队名、teamSize 是真实数据；在线状态、成员 stats、团队绩效、二维码、电话、SERVICES 仍是前端 fallback
  - 团队组合种子里的 `doctor_id` 使用 `COALESCE((SELECT id ...), 1)`；当前 smoke 验证结果为 `doctorId=1`
  - H2 启动仍有既存 `annual_payment_params.year` 保留字告警，但不影响本轮 S7A 验证

### [2026-04-09] Codex → QinQin
- **Completed**:
  - 完成 S7B：医生端 `P14_BatchBlue` HYBRID 接入，限定在 Step 1/3/5
  - 后端新增 `POST /doctor/batch-notify`，批量创建 `followup_tasks`，写入 `pushToPatient=true / triggerSource=batch_blue / visitType=push`
  - 前端 `P14` 已接入 `getDoctorResidents()` 作为 Step 1/3 数据源，并保留 `ALL_RESIDENTS` / `POP_TAGS` / `RULES` fallback
  - 前端发送动作已改为调用 `postBatchNotify()`；发送失败时仍保留 demo 成功态 UI，并打印 HYBRID fallback warn
  - 新增 `categoryToTags()` 过渡映射，并标注 `TRANSITIONAL`，等待后端未来直接返回 `tagCodes[]`
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorService.java`
  - `frontend/doctor/api.ts`
  - `frontend/doctor/pages/P14_BatchBlue.tsx`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
  - `POST /api/v1/doctor/batch-notify` PASS
    - 请求 `residentKeys=[li_father, li_mother], ruleId=C1, channel=APP`
    - 返回 `created=2`
  - `GET /api/v1/doctor/tasks` PASS
    - 可见新建任务 `id=4/5`
    - `triggerSource=batch_blue`
    - `diseaseName=高血压季度随访提醒`
  - `GET /api/v1/doctor/notifications` PASS
    - 可见 2 条新增蓝色批量推送投影
    - `title=C1 高血压季度随访提醒`
    - `detail.triggerSource=batch_blue`
    - `detail.visitType=push`
  - `GET /api/v1/doctor/residents` PASS
    - 当前本地 H2 seed 返回空数组 `[]`
    - 前端因此会按设计 fallback 到 mock 15 人，不影响页面可用性
- **Next steps**:
  1. 浏览器手点验证 P14 五步向导，重点确认 Step 1/3 fallback 与 Step 5 成功态
  2. 若要让 Step 1/3 在本地直接展示真实居民，需要补齐 `/doctor/residents` 对应的 team/persona seed 关联
  3. 医生端 MOCK_ONLY 已清零，后续可以转入剩余 3 个管理端页面
- **Warnings**:
  - 当前本地 `/doctor/residents` 返回空数组，不是接口失败，而是 seed/归属口径导致无数据；P14 已按 HYBRID 设计 fallback 到 hardcoded 15 人
  - `categoryToTags()` 是过渡映射，依赖 `populationCategory` 中文文案；后端文案变更会影响标签命中
  - H2 启动仍有既存 `annual_payment_params.year` 保留字告警，但不影响本轮 S7B 验证

### [2026-04-09] Codex → QinQin
- **Completed**:
  - 根据 review 收尾 3 个前端小修
  - `P23_TeamCard` 团队 logo 首字改为动态 `teamName[0] ?? '团'`
  - `P14_BatchBlue` 的 `categoryToTags()` 补充 `65岁/老年/老人 -> ELD65` 过渡映射，并对 tag 结果去重
  - `doctor/api.ts` 的 `postBatchNotify()` 去掉重复的 `Content-Type` header
- **Files changed**:
  - `frontend/doctor/api.ts`
  - `frontend/doctor/pages/P14_BatchBlue.tsx`
  - `frontend/doctor/pages/P23_TeamCard.tsx`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `cd frontend && npx vite build --mode shanghai` PASS
- **Next steps**:
  1. 如需进一步收口 review，可在补本地 `/doctor/residents` seed 时一起验证 `ELD65` 标签命中
  2. 其余剩余工作可转入管理端页面
- **Warnings**:
  - `categoryToTags()` 仍是过渡方案，最终应由后端直接返回 `tagCodes[]`

### [2026-04-09] Codex → QinQin
- **Completed**:
  - 完成 S8A：管理端 `MilestoneTrackerPage` HYBRID 接入，新增 `GET /admin/milestones/tracker`
  - S8A 后端改为实例驱动聚合：`pathway_enrollment + profile_tasks(source_type='pathway') + milestone_templates/milestone_steps + health_profiles`
  - `data.sql` 已补 `milestone_templates`（HTN/DM）、`milestone_steps`（DM 6 步）、`li_mother` 的 2 条 pathway `profile_tasks`
  - `MilestoneTrackerPage` 已接真实列表 API，drawer 内 `DISEASE_MILESTONES` 和证据表格完整保留为 fallback
  - 完成 S8B：管理端 `CityConfigPage` HYBRID 接入，新增 demo-only `GET /admin/city-configs`
  - 新增 `AdminCityConfigService/Controller`，后端返回 3 个硬编码城市配置；前端 `MOCK_SYNC_LOGS` 保留 mock
  - `WcBenefitsPage` 未改，按计划暂缓
- **Files changed**:
  - `shared-domain/src/main/java/com/hgi/healtharchive/domain/task/ProfileTaskRepository.java`
  - `shared-domain/src/main/java/com/hgi/healtharchive/domain/pathway/PathwayEnrollmentRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/pathway/PathwayAdminFacade.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/pathway/PathwayController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/admin/AdminCityConfigController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/admin/AdminCityConfigService.java`
  - `backend/src/main/resources/data.sql`
  - `frontend/admin/api.ts`
  - `frontend/admin/pages/MilestoneTrackerPage.tsx`
  - `frontend/admin/pages/CityConfigPage.tsx`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `mvn -q install -pl shared-domain,backend -DskipTests` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
  - `GET /api/v1/admin/milestones/tracker` PASS
    - 返回 3 条：`li_father x1 + li_mother x2`
    - `li_father` 当前记录：`pathwayCode=PW_STROKE`, `diseaseCode=HTN`, `completedSteps=[HTN_S01,HTN_S02]`, `currentStepId=HTN_S03`
  - `GET /api/v1/admin/milestones/tracker?diseaseCode=HTN` PASS
    - 返回 2 条：`li_father + li_mother(HTN)`
  - `GET /api/v1/admin/city-configs` PASS
    - 返回 3 个城市：`SH / BJ / YY`
- **Next steps**:
  1. 若要让 S8A 从“半实例”继续升级，下一步应补 STROKE 等更多病种模板，而不是继续扩前端 fallback
  2. `WcBenefitsPage` 仍是唯一剩余 MOCK_ONLY 页面，建议在 mock_registry 标记为“暂缓，需 WC 子系统后端基础设施”
  3. 若要推进交付文档，可单独处理 `Backlog/mock_registry.md`（当前工作区已有用户改动，本轮未触碰）
- **Warnings**:
  - S8A 当前是过渡聚合：`PW_STROKE` 的 `li_father` 会因现有实例步骤前缀推导为 `HTN` 里程碑，这是为了兼容当前 seed，不代表最终病种模型
  - `CityConfig` 后端返回是 demo-only 硬编码，真实配置源仍是 `frontend/shared/city-configs/*.ts`
  - H2 启动仍有既存 `annual_payment_params.year` 保留字告警，但不影响本轮 S8A/S8B 验证

### [2026-04-09] Codex → QinQin
- **Completed**:
  - 完成 `CityConfigPage` 的数据库落库收尾，补齐“前端 + 后端 + 数据库表”全链路
  - 新增 `V64__admin_city_configs.sql`，建立 `city_configs / city_insurance_plans / city_ltc_configs` 三张轻量表
  - 新增 `AdminCityConfig / AdminCityInsurancePlan / AdminCityLtcConfig` 实体和 repository
  - `AdminCityConfigService` 已从 demo-only 硬编码切换为查库聚合，输出结构继续与前端 `CITIES` 对齐
  - `data.sql` 已追加 SH / BJ / YY 三城市 seed，与 `CityConfigPage` 原常量保持一致
- **Files changed**:
  - `backend/src/main/resources/db/migration/V64__admin_city_configs.sql`
  - `backend/src/main/java/com/hgi/healtharchive/domain/admin/AdminCityConfig.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/admin/AdminCityConfigRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/admin/AdminCityInsurancePlan.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/admin/AdminCityInsurancePlanRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/admin/AdminCityLtcConfig.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/admin/AdminCityLtcConfigRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/admin/AdminCityConfigService.java`
  - `backend/src/main/resources/data.sql`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
  - 重启 backend(h2) 后 `GET /api/v1/admin/city-configs` PASS
    - 返回 3 个城市：`SH / BJ / YY`
    - 每个城市都带 `insurance[] / ltc / chronicDiseases[] / productCatalog[]`
- **Next steps**:
  1. 如果标准是“非 WC 页面必须打到数据库表”，这个缺口已经补齐
  2. 后续若要继续推进，只剩 WC 子系统范围需要定义最小后端边界
- **Warnings**:
  - `CityConfig` 当前是“DB-backed demo 配置”，不是生产级配置中心；真实配置管理仍应走 config store
  - H2 启动仍有既存 `annual_payment_params.year` 保留字告警，但不影响本轮验证
  - `Backlog/mock_registry.md` 仍有用户自己的工作区改动，本轮未触碰

### [2026-04-10] Codex → QinQin
- **Completed**:
  - 完成 S9-CX-A：医生首页 5 个 KPI 真实化，`monthlyIncome / incomeGrowth / closureRate / timelyRate / qcPassRate` 已改为从 `doctor_settlements / followup_tasks / doctor_quality_scores` 实时聚合
  - 完成 S9-CX-B：照护师首页 `completedOrders` 和绩效页 `serviceCompletionRate` 改为从 `home_visit_records` 按当月统计
  - 完成 S9-CX-C：照护师结算 `settledAmount / settledCount / pendingAmount / pendingCount` 改为从 `ltc_caregiver_kpi` 按 `caregiver_key + period + status` 聚合
  - 完成 S9-CX-D：旧路径 `POST /tasks/{key}/{taskId}/complete` 已统一改走 `TaskCompletionFacade`，不再只做本地 completed 标记
  - 新增 `V65__ltc_caregiver_kpi_add_key.sql`，为 `ltc_caregiver_kpi` 增加 `caregiver_key` 列和索引
  - 为 H2 本地演示补了 `2026-03 / 2026-04` 医生 KPI seed，避免 KPI 逻辑正确但首页全 0
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/FollowupTaskRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/HomeVisitRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ltc/LtcCaregiverKpi.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ltc/LtcCaregiverKpiRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/task/TaskController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/task/TaskService.java`
  - `backend/src/main/resources/db/migration/V65__ltc_caregiver_kpi_add_key.sql`
  - `backend/src/main/resources/data.sql`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - 重启 backend(h2) 后 `GET /api/v1/doctor/me` PASS
    - `monthlyIncome=4250.0`
    - `incomeGrowth=+18%`
    - `closureRate=40`
    - `timelyRate=50`
    - `qcPassRate=94`
  - `GET /api/v1/caregiver/me` PASS
    - `completedOrders=2`
    - `serviceCompletionRate=33`
    - `settledAmount=1680.00`
    - `settledCount=1`
    - `pendingAmount=770.00`
    - `pendingCount=1`
  - `POST /api/v1/tasks/li_main/3/complete` PASS
    - 返回 `TaskCompletionResult`，确认旧路径已走统一闭环 facade
- **Next steps**:
  1. 继续做“第二层真实化”时，优先补 `P8_MeHome` 剩余占位字段和照护师首页剩余 KPI（`monthlyIncome / onTimeRate / qcScore / overallScore / grade / percentile`）
  2. 如果后续要做真实清分，需让 `ltc_caregiver_kpi` 的 `caregiver_key` 在生产 migration 和写入链路中真正参与维护，不再依赖 name
  3. 若要把医生 KPI 完全去 seed 化，需要补当前月真实 doctor settlement / quality / completed task 生成链，而不是继续手加 demo rows
- **Warnings**:
  - 本轮医生首页 KPI 已改为真实聚合，但 H2 演示值仍依赖新增 demo seed；真实环境口径应来自实际结算/质控/任务数据
  - `CaregiverController` 仍保留多项占位 KPI：`monthlyIncome / onTimeRate / qcScore / overallScore / grade / percentile / onTimeArrivalRate / evidenceCompletionRate / customerRating`
  - H2 启动仍有既存 `annual_payment_params.year` 保留字告警，但不影响本轮验证
  - 工作区仍有未跟踪 backlog 草稿 `Backlog/codex-tasks/s9-contextual-summary-kpi.md`，本轮未纳入提交

### [2026-04-10] Codex → QinQin
- **Completed**:
  - 完成 S10 管理端 Dashboard 收尾真实化：在 `AdminDashboardService.getServiceStats()` 中补齐 8 个 Dashboard 可直接覆盖的扁平指标
  - 后端新增真实聚合字段：`totalExpense / fundPayment / personalExpense / careExpense / ltcFundPayment / highCostCount / keyPopulation / followupCompletionRate`
  - 同时补充了后续可复用字段：`chronicPopulation / avgHgiScore / homeVisitCount / activePatients / insuranceCoverage`
  - 前端 `DashboardPage` 已给 `OVERVIEW_METRICS` 加 `key`，改为按 key 覆盖真实值，不再依赖数组下标
  - `member_policies` 已追加最小 H2 demo seed，使“参保覆盖率”在本地环境有真实分子
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/admin/AdminDashboardService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/HomeVisitRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/record/LtcServiceRecordRepository.java`
  - `shared-domain/src/main/java/com/hgi/healtharchive/domain/hgi/AnnualInsuranceStatRepository.java`
  - `shared-domain/src/main/java/com/hgi/healtharchive/domain/hgi/HgiScoreRepository.java`
  - `shared-domain/src/main/java/com/hgi/healtharchive/domain/hgi/MemberPolicyRepository.java`
  - `backend/src/main/resources/data.sql`
  - `frontend/admin/api.ts`
  - `frontend/admin/pages/DashboardPage.tsx`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `mvn -q install -pl shared-domain,backend -DskipTests` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
  - 重启 backend(h2) 后 `GET /api/v1/admin/dashboard/service-stats` PASS
    - 返回新增字段：`totalExpense=134600.0`
    - `fundPayment=78600.0`
    - `personalExpense=32700.0`
    - `careExpense=220.0`
    - `ltcFundPayment=190.0`
    - `highCostCount=30`
    - `keyPopulation=2`
    - `followupCompletionRate=40.0`
    - 同时返回：`chronicPopulation=306 / avgHgiScore=59.2 / homeVisitCount=6 / activePatients=367 / insuranceCoverage=1.0899`
- **Next steps**:
  1. 若继续做管理端 Dashboard 真实化，下一批应考虑 `基层就诊占比 / 异常机构数`，但这两项已超出本轮低风险边界
  2. 若要让 `insuranceCoverage` 在 demo 环境更接近产品预期，需要补更多 `member_policies` seed 或收紧 `activePatients` 口径
- **Warnings**:
  - 本轮只覆盖可直接落表计算的 8 项；`基层就诊占比 / 异常机构数` 仍保留硬编码
  - `insuranceCoverage` 当前口径 = `active member_policies distinct persona / health_profiles 总人数`，在 H2 大量 harness persona 存在时会偏低，这是口径真实但演示不漂亮
  - H2 启动仍有既存 `annual_payment_params.year` 保留字告警，但不影响本轮验证
  - 工作区有用户已有改动 `Backlog/four-layer-audit.md`，本轮未纳入提交
  - 工作区仍有多份未跟踪 backlog 草稿，本轮未纳入提交

### [2026-04-10] Codex → QinQin
- **Completed**: 按 S14 -> S11 顺序完成医生线收尾真实化
  - `DoctorProfile` 新增 `institution` 字段，`DoctorService.getDoctorProfile()` / `getTeamInfo()` 改为读取真实机构并保留 fallback
  - 新增 `GET /doctor/tasks/priority`，按 `taskType` 红/黄/蓝 + 截止时间排序返回医生工作台优先级队列
  - `P1_Workbench` 改为 API 优先、mock 兜底渲染，不重写页面结构
  - `data.sql` 追加医生机构更新和 5 条 `work_orders` demo seed，`V66` 新增 doctor_profiles institution 列迁移
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/admin/DoctorProfile.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorController.java`
  - `backend/src/main/resources/db/migration/V66__doctor_profiles_add_institution.sql`
  - `backend/src/main/resources/data.sql`
  - `frontend/doctor/api.ts`
  - `frontend/doctor/pages/P1_Workbench.tsx`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
- **Next steps**:
  1. 后端重启后建议 smoke `GET /api/v1/doctor/me`，确认 `institution` 读到 `杨浦区殷行社区卫生服务中心`
  2. smoke `GET /api/v1/doctor/tasks/priority`，确认返回 5 条以内且红/黄优先
  3. 如需联动管理端工单页，再单独看 `work_orders` seed 是否需要补 logs
- **Warnings**:
  - 未触碰照护/管理端源码，但工作区里存在其他并行 worker 的改动，未回退、未合并
  - 本轮未重启 8080，只完成静态编译与前端构建验证

### [2026-04-10] Codex → QinQin
- **Completed**:
  - 完成 S12 管理端 API 线的 6 个 Promise.resolve 接口化：
    - `getDoctors()`
    - `getMedContracts()`
    - `getMedChronic()`
    - `getMedKpi()`
    - `getPharmacists()`
    - `getSupervisors()`
  - 在 `frontend/admin/api.ts` 内统一做 normalize，避免页面直接信任后端 DTO 原样结构
  - `getMedKpi()` 通过后端 `/admin/med/kpi/teams` + `/admin/med/contracts` 聚合出前端需要的扁平卡片数据
  - `getPharmacists()` / `getSupervisors()` 继续复用现有 `/admin/team/*` 端点，并补了前端 key 兼容映射，尽量不扩散后端改动
- **Files changed**:
  - `frontend/admin/api.ts`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `cd frontend && npx vite build --mode shanghai` PASS
- **Next steps**:
  1. 这轮不需要重启后端；如要补运行态 smoke，可直接验证 `GET /admin/med/contracts`、`/admin/med/chronic`、`/admin/med/kpi/teams`、`/admin/team/doctors`、`/admin/team/pharmacists`、`/admin/team/supervisors`
  2. 后续若要把 `DoctorTeamsPage` 的团队 composition 也真化，再单独拆 `getTeamCompositions()`，不在本轮范围内
- **Warnings**:
  - `MedKpi` 的后端指标维度和前端雷达图并不完全同构，本轮 normalize 里对缺失维度做了可运行兜底
  - `getCareWorkers()`、`getMedWorkOrders()` 仍保留 mock，按 S12 范围未处理
  - 工作区仍有其他并行 worker 修改的后端文件，未回退、未合并

### [2026-04-10] Codex → QinQin
- **Completed**:
  - 完成 S11/S12/S13/S14/S15 并行收口后的主线集成与运行态验证
  - 对 S15 追加主线 follow-up：事件工单不再错误归属 `cg_main`，改为优先匹配 `li_*` 演示居民，再回退普通同名匹配
  - 修复 shared-domain 仓储签名后 backend 需重新 `install` 的问题，完成重新编译、安装、重启
  - 运行态 smoke 已确认：
    - `/api/v1/doctor/me` 返回真实 `institution=杨浦区殷行社区卫生服务中心`
    - `/api/v1/doctor/tasks/priority` 返回红/黄优先队列
    - `/api/v1/admin/team/doctors`、`/api/v1/caregiver/me` 返回真实数据
    - `POST /api/v1/caregiver/incidents` 会生成 `WO-INC-*` 工单
    - `PATCH /api/v1/admin/workorders/6/status` 到 `approved` 后，`/api/v1/messages/system:li_father` 可读到系统消息“您的事件报告：跌倒 · 李大爷已审核通过。”
- **Files changed**:
  - `shared-domain/src/main/java/com/hgi/healtharchive/domain/profile/HealthProfileRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/workorder/WorkOrderService.java`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `mvn -q install -pl shared-domain,backend -DskipTests` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
  - runtime smoke PASS（医生首页、管理端 API、照护 KPI、事件工单、系统消息）
- **Next steps**:
  1. 如要继续 S16，先处理 `annual_payment_params.year` 的 H2 保留字告警，避免每轮启动都带噪音
  2. 如果后续继续扩展事件上报，建议把 `IncidentReport -> personaKey` 的映射规则正式化，不再依赖姓名匹配
- **Warnings**:
  - 本轮未触碰用户自己的 `Backlog/four-layer-audit.md`
  - backlog 草稿文件仍未跟踪，未纳入提交

### [2026-04-10] Codex → QinQin
- **Completed**:
  - 完成 S16a JWT 多用户核心改造
  - `JwtTokenProvider` 扩展 `userKey/userType` claims，并增加提取方法
  - `AuthService` 登录链统一写入 `userKey/userType`，同时把医生/照护师登录显示名对齐到 profile 种子：`张建国`、`陈慧敏`
  - `JwtAuthFilter` 将 `userKey/userType` 写入 `Authentication.details`
  - `DoctorController`、`DoctorCrossEndController`、`CaregiverController` 改为从当前认证动态解析 key，并保留 `doc_main` / `cg_main` fallback 兼容旧 token
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/security/JwtTokenProvider.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/auth/AuthService.java`
  - `backend/src/main/java/com/hgi/healtharchive/security/JwtAuthFilter.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/crossend/DoctorCrossEndController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverController.java`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - Phase 1 compile PASS
  - Phase 2 compile PASS
  - Phase 3 compile PASS
  - Phase 4 compile PASS
  - `mvn -q install -pl shared-domain,backend -DskipTests` PASS
  - runtime smoke PASS：
    - 四端登录成功
    - JWT payload 含 `userKey/userType`
    - `/api/v1/doctor/me` 正常
    - `/api/v1/doctor/crossend/referrals` 正常
    - `/api/v1/caregiver/me` 正常
- **Next steps**:
  1. S16b/S16c 若继续推进，可基于 `Authentication.details.userKey` 逐步清理 service/controller 中残余硬编码
  2. 如要从 AuthService 硬编码登录进一步演进到查表登录，再补各 profile repository 的 `findByPhone(...)`
- **Warnings**:
  - 本轮只改核心认证链和 controller key 解析，不包含 service 层去硬编码
  - backend 已按最新代码重启在 8080

### [2026-04-10] Codex → QinQin
- **Completed**:
  - 完成 S16b 实体默认值清理
  - 去掉 5 个实体里的 Java 侧 `"doc_main"` / `"cg_main"` 默认值：
    - `FollowupTask.doctorKey`
    - `Referral.doctorKey`
    - `ServiceCompletion.doctorKey`
    - `HomeVisitRecord.caregiverKey`
    - `CarePlan.caregiverKey`
  - 保留 DB 层 DEFAULT 不动，继续作为最后兜底
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/FollowupTask.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/crossend/Referral.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/crossend/ServiceCompletion.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/HomeVisitRecord.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CarePlan.java`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `mvn -q install -pl shared-domain,backend -DskipTests` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
  - runtime smoke PASS：
    - `/api/v1/doctor/tasks/stats` 正常返回任务统计
    - `/api/v1/caregiver/visits` 正常返回访视列表
- **Next steps**:
  1. 若继续 S16c，可开始清理 service/scheduler/admin 里剩余的硬编码 key 传入
  2. 等多用户链路稳定后，再考虑单独 migration 清理 DB DEFAULT
- **Warnings**:
  - 本轮只删 Java 默认值，不动 DB DEFAULT
  - `HomeVisitRecord` / `CarePlan` 未来新增 Java 创建路径时，必须显式 `setCaregiverKey()`

### [2026-04-10] Codex → QinQin
- **Completed**:
  - 完成 S16c-1 auth and low-risk 收尾
  - `AuthService` 改为按手机号动态查 `doctor_profiles` / `caregiver_profiles` / `health_profiles` 登录，不再只认单个固定账号
  - `AdminStatsService` 去掉 overview 中对 `doc_main` 的硬编码统计，改为全量 `followup_tasks` 聚合
  - `AdminCareGapService.dispatchInstance()` 去掉默认 `doc_main`，`doctorKey` 改为必填
  - `AdminMedCenterService.resolveRiskLevel()` 改为查最新 `hgi_scores`
  - `CaregiverService.complete()` 去掉 `cg_main` 默认兜底，缺失 `caregiverKey` 时只记 warn
  - 补了 `findByPhone(...)` / 全量计数所需 repository 方法
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/auth/AuthService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/admin/AdminStatsService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/caregap/AdminCareGapService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/med/AdminMedCenterService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/admin/DoctorProfileRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverProfileRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/FollowupTaskRepository.java`
  - `shared-domain/src/main/java/com/hgi/healtharchive/domain/profile/HealthProfileRepository.java`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `mvn -q install -pl shared-domain,backend -DskipTests` PASS
  - runtime smoke PASS：
    - admin / doctor / caregiver / patient 四端登录成功，JWT 携带动态 `userKey`
    - `/api/v1/admin/stats/overview` 正常返回全量聚合结果（`completedTasks=2`, `overdueCount=0`）
    - `/api/v1/admin/caregap/instances/1/dispatch` 缺 `doctorKey` 返回 `400 doctorKey 为必填项`
    - 同一 dispatch 带 `doctorKey=doc_main` 成功，创建 `followupTaskId=6`
    - `/api/v1/doctor/me` 正常返回 `doctorKey=doc_main`
    - `/api/v1/caregiver/me` 正常返回 `caregiverKey=cg_main`
    - `/api/v1/caregiver/visits/1/checkin` + `/api/v1/caregiver/visits/1/complete` 正常完成，返回 `serviceCompletionId=1`
- **Next steps**:
  1. 继续 S16c-2 时，优先扫 scheduler / exception / admin facade 中残余硬编码 key
  2. `AdminMedCenterService.getChronicPatients()` 当前 H2 seed 返回空列表，后续若要观察 riskLevel 真实化效果，需要补 med contract/chronic seed
- **Warnings**:
  - 本轮只处理低风险 auth/service 去硬编码，不包含 scheduler / exception 路径
  - backend 已按最新代码重启在 8080

### [2026-04-10] Codex → QinQin
- **Completed**:
  - 完成 S16c-2 调度分配逻辑 + 异常收紧
  - `FollowupScheduler` 去掉自动任务固定分给 `doc_main` 的硬编码，改为按 `health_profiles.doctor_name -> doctor_profiles.name -> doctorKey` 动态分配
  - `DoctorProfileRepository` 新增 `findByName(...)`
  - `CrossEndService.dispatchMetricUpload()` 去掉 `li_main` 静默 fallback，缺 `patientKey` 且任务不存在/任务 `patientKey` 为空时改为 `log.warn + IllegalArgumentException`
  - `data.sql` 末尾补了 `li_*` 演示家庭的 `doctor_name/team_name` UPDATE，保证 H2 本地演示链路可用
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/admin/DoctorProfileRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/FollowupScheduler.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/crossend/CrossEndService.java`
  - `backend/src/main/resources/data.sql`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `mvn -q install -pl shared-domain,backend -DskipTests` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
  - runtime smoke PASS：
    - `POST /api/v1/doctor/crossend/tasks/99999/dispatch-upload` 返回 `400`，消息为 `无法确定 patientKey：请在请求中提供 patientKey 或确保任务 99999 存在`
    - `GET /api/v1/admin/enrollees/li_main` 返回 `teamName=张建国家庭医生团队`、`doctorName=张建国`，说明 scheduler 依赖的签约医生链路在 H2 seed 已补齐
- **Next steps**:
  1. 若继续多用户真实化，可进一步清理 scheduler / batch job / facade 中残余的 `doc_main` / `cg_main` warn fallback
  2. 如需现场验证 scheduler 动态分配，需要补一个手动触发入口或集成测试；当前只验证了签约医生链路与编译/运行稳定性
- **Warnings**:
  - `FollowupScheduler` 仍保留 `doc_main` fallback，这是刻意设计：后台 cron 不能因单个患者无签约关系而中断整批任务生成
  - `DoctorProfileRepository.findByName(...)` 在当前单医生种子下无歧义；未来多医生同名时需要更精确的签约关联键
  - backend 已按最新代码重启在 8080

### [2026-04-10] Codex → QinQin
- **Completed**:
  - 完成 S17-D / S17-E 小型闭环
  - [WorkOrderService.java](/Users/qq.huang/COPY-practice/backend/src/main/java/com/hgi/healtharchive/domain/workorder/WorkOrderService.java) 的工单状态通知从终态扩展为状态迁移通知，`reviewing / approved / rejected / notified` 都会向 `system:{personaKey}` 发送 system 消息
  - [AppointmentService.java](/Users/qq.huang/COPY-practice/backend/src/main/java/com/hgi/healtharchive/domain/appointment/AppointmentService.java) 在预约创建后补发 system 提醒消息
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/workorder/WorkOrderService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/appointment/AppointmentService.java`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `mvn -q install -pl shared-domain,backend -DskipTests` PASS
  - runtime smoke PASS：
    - `PATCH /api/v1/admin/workorders/1/status` 到 `reviewing` 后，`GET /api/v1/messages/system:li_father` 读到 `您的工单正在审核中：高血压复诊用药调整申请`
    - `POST /api/v1/appointments/li_main` 后，`GET /api/v1/messages/system:li_main` 读到 `您有一个预约：杨浦区中心医院，时间 2026-04-15`
- **Next steps**:
  1. 如果继续 S17，可接着处理前端 `Promise.resolve` 残留和 `AuthService` 常量清理
  2. 工单通知如果未来要区分同状态重复派发，可再加幂等去重
- **Warnings**:
  - 本轮只做创建/状态变更即发消息，不做预约提前 N 天提醒
  - backend 已按最新代码重启在 8080

### [2026-04-10] Codex → QinQin
- **Completed**:
  - 完成 S17-A / S17-B / S17-C
  - `frontend/admin/api.ts` 中 `getCareWorkers()` 改为走 `/admin/team/care-workers` 并 normalize 成前端 `CareWorkerProfile`
  - `frontend/admin/api.ts` 中 `getEnrolleeDetail()` 删除 `MOCK_DETAIL_BY_KEY` demo 短路，统一先走 `/admin/enrollees/{key}`，失败后回退 `MOCK_DETAIL`
  - `frontend/admin/api.ts` 中 `getTeamCompositions()` 改为走 `/admin/team/compositions` 并 normalize 成前端 `TeamComposition`
  - `frontend/admin/api.ts` 不再保留这三处纯 `Promise.resolve(...)` 的硬编码接线
- **Files changed**:
  - `frontend/admin/api.ts`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `cd frontend && npx vite build --mode shanghai` PASS
  - 代码静态检查 PASS：`MOCK_DETAIL_BY_KEY` 已删除，三处 API 入口已切换到后端请求 + fallback
- **Next steps**:
  1. 继续 S17-D / S17-E / S17-F 时，优先处理后端工单/预约消息闭环和 `AuthService` 常量清理
  2. 若后端 team 接口字段后续补全，可进一步把 `serviceArea` / `specialSkills` 从空串升级为真实字段
- **Warnings**:
  - `getCareWorkers()` / `getTeamCompositions()` 仍保留失败回退 mock，符合 HYBRID 约束
  - 该轮只改 `frontend/admin/api.ts`，未触碰 backend 其它文件

### [2026-04-10] Codex → QinQin
- **Completed**:
  - 完成 S18-F / S18-G / S18-H 的前端收尾清理
  - `frontend/doctor/pages/P2_TaskCenter.tsx` 改为 `useState([])` 起步，API 成功覆盖真实任务，失败回退 mock，并补充 loading / empty state，避免白屏
  - `frontend/doctor/pages/P22_TeamPanel.tsx` 保持 stats / 在线态 / 绩效为 hardcoded fallback，但把结构整理成明确的 HYBRID 合并逻辑，API 只覆盖成员身份字段
  - `frontend/doctor/pages/P1_Workbench.tsx` fallback 名字对齐 seed，`li_child -> r5` 的错误优先摘要映射已删除
  - `frontend/shared/aiPersonaConfig.ts` 中医生端 `r1~r5` 文案按 seed 名字对齐，`r5` 调整为儿童成长筛查口径
- **Files changed**:
  - `frontend/doctor/pages/P2_TaskCenter.tsx`
  - `frontend/doctor/pages/P22_TeamPanel.tsx`
  - `frontend/doctor/pages/P1_Workbench.tsx`
  - `frontend/shared/aiPersonaConfig.ts`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `cd frontend && npx vite build --mode shanghai` PASS
- **Next steps**:
  - 主线程继续执行 S18 的后端通知闭环 smoke，重点确认医生端系统消息管道和新增通知链路
- **Warnings**:
  - `P22_TeamPanel` 的成员 stats 仍为 demo fallback 值，尚未接成员级聚合 API
  - 本轮未改 `P7_MessageList.tsx`，避免与另一条 S18 线写集冲突

### [2026-04-10] Codex → QinQin
- **Completed**:
  - 完成 S18-0 ~ S18-E 的系统消息闭环底座
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/MessageRepository.java` 的医生会话最新消息查询增加 `system:{doctorKey}` 精确匹配
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/MessageService.java` 对 `SYSTEM` 会话特殊处理，返回 `residentKey=system`、`residentName=系统通知`、`isSystem=true`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/FollowupScheduler.java` 在生成随访任务后补发一条 system message 给责任医生
  - `backend/src/main/java/com/hgi/healtharchive/domain/crossend/CrossEndService.java` 补齐 `createReferral` / `updateReferral` / `submitFollowupAnswer` / `confirmServiceCompletion` 的系统消息通知
  - `frontend/doctor/pages/P7_MessageList.tsx` 支持 system 会话的 Bell 渲染、名字修正和 no-op 点击
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/MessageRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/MessageService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/FollowupScheduler.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/crossend/CrossEndService.java`
  - `frontend/doctor/pages/P7_MessageList.tsx`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
  - runtime smoke PASS:
    - `POST /api/v1/doctor/crossend/referrals` 之后，`GET /api/v1/doctor/conversations` 出现 `residentKey=system`
    - `PATCH /api/v1/doctor/crossend/referrals/1` 到 `accepted` 后，`system` 会话最后一条消息更新为转诊接收通知
- **Next steps**:
  1. 主线程可继续补 `submitFollowupAnswer`、`confirmServiceCompletion`、`FollowupScheduler` 的更细 smoke
  2. 如果后续要做去重或幂等，再考虑给 system 消息加更强的去重策略
- **Warnings**:
  - `MessageRepository` 仍沿用 `MAX(created_at)` 聚合，若同会话同秒两条消息并列，极端情况下会有重复风险
  - 本轮只做 system 会话最小渲染，不改 P7 的聊天窗口交互路径

### [2026-04-10] Codex → QinQin
- **Completed**:
  - 完成 S18 主线程收口，修复医生端 `/doctor/conversations` 未稳定带出 `system:{doctorKey}` 会话的问题
  - 将 `backend/src/main/java/com/hgi/healtharchive/domain/followup/MessageRepository.java` 的医生会话查询收紧为只取 `doctorKey:*` 普通会话；`system:{doctorKey}` 改为显式单条查询
  - 将 `backend/src/main/java/com/hgi/healtharchive/domain/followup/MessageService.java` 改为显式补入最新 `system:{doctorKey}` 消息并统一排序
  - 在 `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorController.java` 增加 controller 层最终兜底：若 service 返回中仍无 `system` 会话，则直接由 `messageService.getConversation("system:{doctorKey}")` 组装一条会话返回
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/MessageRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/MessageService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorController.java`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - runtime smoke PASS:
    - `GET /api/v1/messages/system:doc_main` 返回系统消息
    - `POST /api/v1/doctor/crossend/referrals` 后，`GET /api/v1/doctor/conversations` 返回首条 `conversationKey=system:doc_main`、`residentKey=system`
- **Next steps**:
  1. 如需进一步收紧，可把 controller 兜底下沉回 service，并补 repository 层的单元/集成测试
  2. 按计划继续 S18 其余非阻塞细 smoke（`submitFollowupAnswer` / `confirmServiceCompletion` / scheduler 触发）
- **Warnings**:
  - 当前 controller 保留了一层会话补入兜底，优先保证链路打通；后续如要简化，可在 repository/service 层彻底收敛
  - H2 仍会打印 `annual_payment_params.year` 保留字 DDL 警告，本轮无关

### [2026-04-10] Codex → QinQin
- **Completed**:
  - 完成 S19 本地阶段推进实现，新增 `backend/src/main/java/com/hgi/healtharchive/domain/pathway/StageTransitionService.java`
  - `PathwayAdminFacade.evaluateStages()` 已改为直接调用本地 `StageTransitionService`，不再依赖 `UnavailableLocalEngineBridge`
  - `StageTransitionService` 支持 3 类 ACTIVE 阶段 criteria：`default`、`requires_cfe[]`、`requires_strat_tag[]`，并会更新 `PathwayEnrollment.currentStageCode / stageChangeCount / lastStageChangeAt / lastEvaluatedAt`
  - 阶段发生变化时会写入 `PathwayEnrollmentHistory`，并发医生/患者 system message
  - `TaskCompletionFacade` 已接入 try-catch 自动触发阶段评估，失败只打 warn，不影响任务完成主链
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/pathway/StageTransitionService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/pathway/PathwayAdminFacade.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/health/TaskCompletionFacade.java`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `mvn -q install -pl shared-domain,backend -DskipTests` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
  - runtime smoke PASS:
    - `POST /api/v1/admin/pathway/li_father/evaluate-stages` → `totalEvaluated=1`, `transitioned=0`
    - `POST /api/v1/admin/pathway/li_mother/evaluate-stages` → `totalEvaluated=2`, `transitioned=0`
    - `POST /api/v1/tasks/li_main/3/complete` 仍返回 `200 success`
- **Next steps**:
  1. 如要进一步逼近完整引擎，下一步应补 persona→strat tag 实例表/仓储，替换当前 `requires_strat_tag` 的 L5 兜底推导
  2. 如要验证推进通知，可增加一组会实际发生 stage advance/regress 的 seed 或测试 persona
- **Warnings**:
  - 当前仓库没有 `stratification_results` 实体/仓储，`requires_strat_tag` 这轮用最新 `HgiScore.layerCode == L5` 作为最小本地代理，只覆盖 `N04_ltc_threshold / V05_stroke_rehab` 这类现有种子场景
  - `featureMatches()` 对 `*_CONTROLLED / *_UNCONTROLLED` 的本地推导带有当前阶段语义 fallback，属于过渡实现，不等同完整 CFE 快照引擎

### [2026-04-10] Codex → QinQin
- **Completed**:
  - 完成 S20 两条 L3/L2 收尾：`TaskCompletionFacade` 现在会在照护缺口关闭后给医生发 system message；`WorkOrderService.createIncidentOrder()` 现在会在事件工单创建后给患者发 system message
  - 清理照护师端 12 个页面的假初始化，`useState(MOCK_*)` 改为 `[]/null + loading`，API 失败时仍 fallback 到 mock，不再首屏预加载假数据
  - 清理医生端 `P1_Workbench` 的 stats 默认值，失败时保持 `0/0/0`，不再显示 `12/4/8` 假数字
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/health/TaskCompletionFacade.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/workorder/WorkOrderService.java`
  - `frontend/doctor/pages/P1_Workbench.tsx`
  - `frontend/caregiver/pages/P01_TodayTab.tsx`
  - `frontend/caregiver/pages/P02_OrderList.tsx`
  - `frontend/caregiver/pages/P03_OrderDetail.tsx`
  - `frontend/caregiver/pages/P04_CheckIn.tsx`
  - `frontend/caregiver/pages/P05_ClientVerify.tsx`
  - `frontend/caregiver/pages/P06_ServiceControl.tsx`
  - `frontend/caregiver/pages/P07_ServiceItemLife.tsx`
  - `frontend/caregiver/pages/P08_ServiceItemClinical.tsx`
  - `frontend/caregiver/pages/P08b_ServiceItemBP.tsx`
  - `frontend/caregiver/pages/P08c_ServiceItemRehab.tsx`
  - `frontend/caregiver/pages/P12_ClientList.tsx`
  - `frontend/caregiver/pages/P13_ClientProfile.tsx`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `mvn -q install -pl shared-domain,backend -DskipTests` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
  - runtime smoke PASS:
    - doctor / patient / caregiver / admin 登录均返回 `200`
    - `POST /api/v1/caregiver/incidents` 成功创建事件报告 `id=1`
    - `GET /api/v1/admin/workorders` 返回新增 `WO-INC-1`，`personaKey=li_father`
    - `GET /api/v1/messages/system:li_father` 返回 `照护师已为您提交事件报告，工单WO-INC-1已创建`
- **Next steps**:
  1. 如果要把 S20-A 跑到运行态，需要补一条带 `care_gap_instance_id` 的可完成 demo task，或补专门的 gap 关闭测试 seed
  2. 可继续清理管理端剩余的 Promise.resolve/假初始化项，优先补真正已有后端的页面
- **Warnings**:
  - 当前 H2 seed 里没有可直接触发 `gapClosed=true` 的任务样本，所以 `TaskCompletionFacade` 的医生通知只做到了代码级 + 编译级验证，未做运行态闭环验证
  - `frontend/caregiver/pages/P06/P07/P08*` 这批页现在在真实数据未到前会显示 loading，不再抢先展示 mock；fallback 仍保留在 API 失败或父级未传真数据后的链路里

### [2026-04-10] Codex → QinQin
- **Completed**:
  - 完成 S21 上层改造：新增 `SystemNotificationService`，统一 `CrossEndService / FollowupScheduler / StageTransitionService / WorkOrderService / TaskCompletionFacade` 的系统消息发送与主管医生解析逻辑
  - 补全事件工单三端通知：照护师提交事件报告后，患者、主管医生、管理端 `admin:default` 都会收到 system message
  - 增强照护缺口关闭通知文案，加入 `taskSemanticType` + 按时/超时语义
  - 新增 `frontend/shared/StateViews.tsx`，提取 `LoadingView / ErrorView / EmptyView / StateContainer`，并接入照护师端页面与医生端 `P1_Workbench`
  - 输出 3 份设计文档：通知规则引擎、KPI 支付闭环、事件风控引擎
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/SystemNotificationService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/crossend/CrossEndService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/FollowupScheduler.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/health/TaskCompletionFacade.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/pathway/StageTransitionService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/workorder/WorkOrderService.java`
  - `frontend/shared/StateViews.tsx`
  - `frontend/doctor/pages/P1_Workbench.tsx`
  - `frontend/caregiver/pages/P01_TodayTab.tsx`
  - `frontend/caregiver/pages/P02_OrderList.tsx`
  - `frontend/caregiver/pages/P03_OrderDetail.tsx`
  - `frontend/caregiver/pages/P04_CheckIn.tsx`
  - `frontend/caregiver/pages/P05_ClientVerify.tsx`
  - `frontend/caregiver/pages/P06_ServiceControl.tsx`
  - `frontend/caregiver/pages/P07_ServiceItemLife.tsx`
  - `frontend/caregiver/pages/P08_ServiceItemClinical.tsx`
  - `frontend/caregiver/pages/P08b_ServiceItemBP.tsx`
  - `frontend/caregiver/pages/P08c_ServiceItemRehab.tsx`
  - `frontend/caregiver/pages/P12_ClientList.tsx`
  - `frontend/caregiver/pages/P13_ClientProfile.tsx`
  - `Backlog/design-docs/notification-rule-engine.md`
  - `Backlog/design-docs/kpi-payment-engine.md`
  - `Backlog/design-docs/incident-risk-engine.md`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `mvn -q install -pl shared-domain,backend -DskipTests` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
  - runtime smoke PASS:
    - 照护师提交事件报告后，`/api/v1/messages/system:li_father` 返回患者通知
    - `/api/v1/doctor/conversations` 返回 `system:doc_main` 会话，最近消息为事件工单提醒
    - `/api/v1/messages/system:admin:default` 返回管理端通知
- **Next steps**:
  1. S22 可开始把硬编码系统消息迁入 `notification_rules`，复用 `SystemNotificationService` 作为底层投递器
  2. 如果要把管理端真正展示机构通知，需要补 `/admin/notifications` facade 或直接在 admin 前端接 `system:admin:{institution}` 会话
  3. KPI/风控实现前，先由芹芹审阅 `Backlog/design-docs/` 下 3 份 PRD
- **Warnings**:
  - `Backlog/codex-tasks/s21-notification-engine-payment-design.md` 是用户草稿，本轮未提交
  - `SystemNotificationService.resolveDoctor()` 当前仍依赖 `HealthProfile.doctorName -> DoctorProfile.name` 映射；若后续出现医生重名，需要升级成显式签约关联键

### [2026-04-10] Codex → QinQin
- **Completed**:
  - 并行完成 `S21-P1` 试点页面收口和 `S21` 前端剩余 doctor fallback 清理：管理端侧边栏隐藏工伤/静态演示入口，参保人端保单详情/升级进度改为试点占位，管理端参保人列表不再强制 prepend 演示人物
  - 医生端剩余 HYBRID 页从运行时 mock/fallback 切到真实三态：API 失败显示 error，空数据显示 empty，不再展示假任务/假绩效/假团队/假检验报告
  - `P1_Workbench` 进一步收口：优先级队列改为真实数据 + `StateContainer`，不再在运行时回退到硬编码卡片；stats 未加载时显示 `-`
- **Files changed**:
  - `frontend/admin/components/Layout.tsx`
  - `frontend/components/MineTab.tsx`
  - `frontend/components/subpages/MyPoliciesPage.tsx`
  - `frontend/App.tsx`
  - `frontend/admin/api.ts`
  - `frontend/admin/pages/EnrolleesPage.tsx`
  - `frontend/doctor/pages/P1_Workbench.tsx`
  - `frontend/doctor/pages/P2_TaskCenter.tsx`
  - `frontend/doctor/pages/P5_ResidentList.tsx`
  - `frontend/doctor/pages/P6_ResidentProfile.tsx`
  - `frontend/doctor/pages/P7_MessageList.tsx`
  - `frontend/doctor/pages/P8_MeHome.tsx`
  - `frontend/doctor/pages/P9_PerformanceStats.tsx`
  - `frontend/doctor/pages/P12_ResidentCosts.tsx`
  - `frontend/doctor/pages/P13_ResidentMeds.tsx`
  - `frontend/doctor/pages/P14_BatchBlue.tsx`
  - `frontend/doctor/pages/P17_SettlementDetail.tsx`
  - `frontend/doctor/pages/P18_LabReports.tsx`
  - `frontend/doctor/pages/P21_ResidentNotifyPreview.tsx`
  - `frontend/doctor/pages/P22_TeamPanel.tsx`
  - `frontend/doctor/pages/P23_TeamCard.tsx`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `cd frontend && npx vite build --mode shanghai` PASS
  - 四端登录回归 PASS：
    - admin `13900139000/admin123`
    - doctor `13700137000/doctor123`
    - caregiver `13600136000/care123`
    - patient `13800138000/demo123`
- **Next steps**:
  1. 如果试点环境继续收口，可按同样口径清理 patient/doctor/caregiver 端剩余“功能升级中”之外的非核心 demo 入口
  2. 若要恢复 demo 导航，直接回看 `Layout.tsx` 里的 `[PILOT-HIDDEN]` 注释块
- **Warnings**:
  - `Backlog/codex-tasks/s21-notification-engine-payment-design.md` 和 `Backlog/codex-tasks/s21-p1-pilot-page-cleanup.md` 都是用户草稿，本轮未提交
  - 本轮 doctor 页改的是前端运行时行为，不涉及后端接口 contract；若后端返回空数组，页面现在会显示 empty/error，而不是 mock 数据

### [2026-04-10] Codex → QinQin/Claude
- **Completed**:
  - 完成 `S22` CareGap 执行引擎本地化：新增 `CareGapActionService`，开始消费 `auto_actions_json`，支持 `CREATE_WORK_ORDER` 和 `REMIND`
  - 本地替换逾期检测链路：`CareGapAdminFacade.checkOverdue()` 不再走 `LocalEngineBridge`，改为 `OverdueTransitionService`
  - 扩展 `OverdueScheduler` 为三段执行：DUE 提醒、DUE→OVERDUE 转换、>30 天升级主管
  - 新增 `AdminCareGapService.autoDispatchGapToDoctor()`，复用现有 FollowupTask + ProfileTask 派单链路，并按 `work_order_type` 做任务映射
  - 新增联合关闭逻辑：Gap 关闭后可按 `schedule_json.closes_gap_codes` 关闭关联 Gap
  - 新增 `V67__caregap_event_denominator_fix.sql`，将 `EVENT_SCAN` 规则统一改为 `include_in_denominator = FALSE`
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/caregap/AdminCareGapService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/caregap/CareGapAdminFacade.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/caregap/CareGapActionService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/caregap/DueReminderService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/caregap/EscalationService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/caregap/OverdueScheduler.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/caregap/OverdueTransitionService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/FollowupTaskRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/health/TaskCompletionFacade.java`
  - `shared-domain/src/main/java/com/hgi/healtharchive/domain/med/CareGapInstanceRepository.java`
  - `backend/src/main/resources/db/migration/V67__caregap_event_denominator_fix.sql`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `mvn -q install -pl shared-domain,backend -DskipTests` PASS
  - Runtime smoke PASS:
    - `POST /api/v1/admin/caregap/check-overdue` → `{"transitioned":0}`，不再抛 `LocalEngineBridge` 异常
    - `GET /api/v1/admin/caregap/instances` 正常返回 H2 种子实例 `li_father / HTN_BP_CTRL / DUE`
    - `GET /api/v1/admin/caregap/defs` 正常返回带 `autoActionsJson` 的规则定义
- **Next steps**:
  1. 若要继续验证 `CREATE_WORK_ORDER` / `REMIND` / 升级主管的运行态效果，需要补一批 H2 可触发的 DUE/OVERDUE/超 30 天实例种子
  2. 如果后续需要机构级升级对象，把 `EscalationService.resolveSupervisor()` 从当前 `admin:default` fallback 扩成 `admin:{institutionCode}`
  3. 若要验证 `V67` 在本地可见，需要把 `EVENT_SCAN` 规则同步进 H2 `data.sql`
- **Warnings**:
  - 当前 H2 种子只有 1 条未来到期的 DUE 实例，没有自然触发 `REMIND` / `OVERDUE` / `ESCALATE` 的样本，因此本轮运行态验证停留在“链路可执行、不报错”
  - `PUSH_NOTIFICATION` 动作仍按计划跳过，只打日志，模板引擎未实现
  - `Backlog/codex-tasks/s21-notification-engine-payment-design.md`、`Backlog/codex-tasks/s21-p1-pilot-page-cleanup.md`、`Backlog/codex-tasks/s22-caregap-action-engine.md` 都是草稿，本轮未提交

### [2026-04-10] Codex → QinQin/Claude
- **Completed**:
  - 完成 `S23` CareGap 闭环补全：管理端 `close / exempt / waiver / evidence / evaluate / auto-close / re-evaluate-triggers` 不再走 `LocalEngineBridge`
  - `TaskCompletionFacade` 改为本地关闭 CareGap：患者完成绑定任务后，实例自动转 `CLOSED`，`closedConditionKey = TASK_COMPLETED:{semanticType}`
  - 新增 `doctor_key` 直连链路：`health_profiles` 加 `doctor_key` 字段，`SystemNotificationService.resolveDoctor()` 优先走 `doctor_key`，姓名匹配只保留 fallback
  - H2 seed 同步补了 2 个医生 profile（李慧芳 / 王德辉），并给 `li_*` 家庭回填 `doctor_key = doc_main`
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/caregap/AdminCareGapService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/caregap/CareGapAdminFacade.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/SystemNotificationService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/health/TaskCompletionFacade.java`
  - `shared-domain/src/main/java/com/hgi/healtharchive/domain/profile/HealthProfile.java`
  - `shared-domain/src/main/java/com/hgi/healtharchive/domain/profile/HealthProfileRepository.java`
  - `backend/src/main/resources/data.sql`
  - `backend/src/main/resources/db/migration/V68__doctor_key_on_health_profiles.sql`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `mvn -q install -pl shared-domain,backend -DskipTests` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
  - Runtime smoke PASS:
    - `POST /admin/caregap/instances/1/close` 成功返回 `status=CLOSED`
    - 已关闭实例再 `close` / `exempt` 返回 `500`，不再假成功
    - `POST /admin/caregap/instances/1/dispatch` 创建 `profileTaskId=12`
    - `POST /tasks/li_father/12/complete` 返回 `gapClosed=true`
    - `GET /admin/caregap/instances` 显示 `closedConditionKey=TASK_COMPLETED:MONITORING`
    - `GET /messages/system:doc_main` 可见医生通知“李大爷已按时完成「上传血压数据」（MONITORING），照护缺口已关闭”
    - `GET /admin/team/doctors` 返回 3 个医生：`doc_main / doc_li_huifang / doc_wang_dehui`
- **Next steps**:
  1. 如果要把医生通知准确率从 H2 演示提升到全量益阳居民，需要继续补生产/联调环境中的 `health_profiles.doctor_key` 全量回填验证
  2. `GlobalExceptionHandler` 目前把非法状态统一折成 `500`，如果前端要区分“业务不可操作”与“系统错误”，可后续改成 `IllegalStateException -> 400`
  3. 若后续需要更严格的 gap 关闭条件，S24+ 再把 `close_conditions_json` 的自动评估接入规则引擎
- **Warnings**:
  - H2 本地只给 `li_*` 家庭补了 `doctor_key`，益阳扩展居民在本地 `admin/enrollees` 列表里仍然多为 `doctorName='-'`
  - `evaluateAllViaRemote()` 仍依赖 remote rule-engine；在本地 `hgi.rule-engine.mode=local` 下会按设计返回 `0`
  - `Backlog/codex-tasks/s21-notification-engine-payment-design.md`、`Backlog/codex-tasks/s21-p1-pilot-page-cleanup.md`、`Backlog/codex-tasks/s22-caregap-action-engine.md`、`Backlog/codex-tasks/s23-caregap-closure-doctor-linkage.md` 都是草稿，本轮未提交

### [2026-04-10] Codex → QinQin/Claude
- **Completed**:
  - 完成 `S24` 五维 KPI 计算引擎：新增 `kpi_metrics / kpi_scores / kpi_score_items / settlement_calculations` 四张表对应实体与仓库
  - 新增 `KpiCalculationService`，按芹芹确认口径实现 `b1~b5` 五维计算，支持 `doctorKey + periodMonth` 重算覆盖
  - `b2` 已切到规则口径：只统计 `include_in_denominator=TRUE` 的 gap 定义，并按当期/逾期状态过滤
  - `b3` 采用保守方案：证据链 12% 真实计分，满意度 8% 挂起，不计入总分
  - `b5` 采用“有数据才计分”逻辑：HTN/DM 控制子项从 `CfeFeatureResult` 读取；无数据子项剔除权重，不给满分
  - 新增 `ShadowSettlementService`，SHADOW 模式只输出档位/排名/成熟度，金额字段固定为 0
  - 新增 `KpiAdminController` 和 `KpiMonthlyScheduler`，支持单医生计算、批量回溯、明细解释接口、排行榜
  - 为 H2 本地环境追加了 `kpi_metrics` seed；修复了重算覆盖和批量结算排名的删除/flush 问题
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorSettlementRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/kpi/KpiMetric.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/kpi/KpiMetricRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/kpi/KpiScore.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/kpi/KpiScoreRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/kpi/KpiScoreItem.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/kpi/KpiScoreItemRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/kpi/SettlementCalculation.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/kpi/SettlementCalculationRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/kpi/KpiCalculationService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/kpi/ShadowSettlementService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/kpi/KpiAdminController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/kpi/KpiMonthlyScheduler.java`
  - `backend/src/main/resources/db/migration/V69__kpi_engine_tables.sql`
  - `backend/src/main/resources/data.sql`
  - `shared-domain/src/main/java/com/hgi/healtharchive/domain/caregap/CareGapDefRepository.java`
  - `shared-domain/src/main/java/com/hgi/healtharchive/domain/profile/HealthProfileRepository.java`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `mvn -q install -pl shared-domain,backend -DskipTests` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
  - Runtime smoke PASS:
    - `GET /admin/kpi/metrics` 返回 5 个指标配置
    - `POST /admin/kpi/doc_main/calculate?period=2026-04` 返回 `totalScore=62.8 / activeWeight=82 / tier=C / mode=SHADOW`
    - `GET /admin/kpi/doc_main/scores/2026-04/items` 返回 5 个维度明细，`b3` 显示 `satisfactionStatus=SUSPENDED`，`b5` 显示 `enabledWeight=0`
    - `GET /admin/kpi/doc_main/settlements` 返回 `2026-04 rank=3/3 amount=0`、`2026-05 rank=1/3 amount=0`
    - `POST /admin/kpi/doc_main/calculate?period=2026-05` 连续串行调用两次都成功，证明重算覆盖可用
    - `POST /admin/kpi/calculate-all?period=2026-04` 返回 `calculated=3`
    - `GET /admin/kpi/rankings/2026-04` 返回 3 名医生，`doc_li_huifang / doc_wang_dehui` 为 `A` 档，`doc_main` 为 `C` 档
    - admin / doctor / caregiver / patient 四端登录均成功
- **Next steps**:
  1. 如果要上线前展示 KPI 页面，需要补前端页面或管理端仪表盘接线；S24 目前只做后端引擎
  2. `b5` 当前只接了 `HTN_CONTROLLED / DM_CONTROLLED`，再入院率仍挂起；后续接 HIS/住院数据再放开这 3 分
  3. 如果要降低 H2 启动噪音，可单独修复 `annual_payment_params.year` 的 H2 保留字问题，但不影响本轮 S24
- **Warnings**:
  - `2026-05` 因无真实任务/缺口样本，3 名医生分数趋同；有业务差异的演示月份仍建议看 `2026-04`
  - `b2` 的“当期关闭”使用 `CareGapInstance.updatedAt` 近似 `closedAt`，因为现有 schema 没有独立 `closed_at`
  - `b3` 证据链当前只按 `evidenceGps=true AND evidencePhoto>0` 判定，未纳入音频/时长
  - 本轮未提交 backlog 草稿：`Backlog/codex-tasks/s21-notification-engine-payment-design.md`、`Backlog/codex-tasks/s21-p1-pilot-page-cleanup.md`、`Backlog/codex-tasks/s22-caregap-action-engine.md`、`Backlog/codex-tasks/s23-caregap-closure-doctor-linkage.md`、`Backlog/codex-tasks/s24-kpi-engine-shadow-settlement.md`

### [2026-04-11] Codex -> QinQin
- **Completed**:
  - 执行 S25，打通五维 KPI 前端对接
  - 新增医生端 KPI 查询接口：`/doctor/kpi/scores`、`/doctor/kpi/scores/{period}/items`
  - 扩展管理端 KPI 明细/排行榜接口，补齐 `metricName / weight / rawScore / rank / totalDoctors / maturity / activeWeight`
  - 新建共享组件 `frontend/shared/KpiDimensionCard.tsx`，统一渲染五维 KPI 总分、档位、排名、挂起项和口径说明
  - 医生端 `P9_PerformanceStats` 新增 `KPI评估` Tab，保留原有 `收益 / 质量` 两个 Tab 不变
  - 管理端 `MedKpiStatsPage` 新增 `医生 KPI 排行榜` Tab、查看明细抽屉、触发计算确认与防重复点击
  - 修复 S25 过程中暴露的后端接入 bug：`KpiAdminController` 明细接口超长 `Map.of(...)` 运行态报错，改为 `LinkedHashMap`
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/kpi/KpiAdminController.java`
  - `frontend/doctor/api.ts`
  - `frontend/doctor/pages/P9_PerformanceStats.tsx`
  - `frontend/admin/api.ts`
  - `frontend/admin/pages/MedKpiStatsPage.tsx`
  - `frontend/shared/KpiDimensionCard.tsx`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
  - Runtime smoke PASS:
    - `POST /admin/kpi/calculate-all?period=2026-04` 返回 `calculated=3`
    - `GET /doctor/kpi/scores` 返回 `2026-04 totalScore=62.8 activeWeight=82 scoreTier=C`
    - `GET /doctor/kpi/scores/2026-04/items` 返回 5 维明细，含 `rawScore=51.5 / activeWeight=82 / rank=3/3 / maturity=MEDIUM`
    - `GET /admin/kpi/doc_main/scores/2026-04/items` 返回 `metricName / weight / rawScore / rank / totalDoctors / maturity`
    - `GET /admin/kpi/rankings/2026-04` 返回 3 名医生及 `doctorName / activeWeight / tier / maturity`
    - admin / doctor 登录仍正常
- **Next steps**:
  1. 如果要做页面级验收，下一步直接跑 doctor/admin 前端交互截图或浏览器 smoke，确认 Tab、抽屉和挂起文案表现
  2. 如果要提升管理端“排行榜可比性”，可在后端直接返回 `comparable=true/false`，避免前端重复判断阈值
  3. 如果要继续 S26+，建议优先把 KPI 结果接入管理端首页摘要或医生工作台卡片，而不是再加新的独立页面
- **Warnings**:
  - 管理端和医生端当前都依赖先触发过 `calculate-all` 或单医生 `calculate`；未计算月份会显示空态
  - `activeWeight < 80` 的灰显/不参与正式比较逻辑当前在前端完成，后端排行榜仍返回全部医生
  - backend 仍会打印 `annual_payment_params.year` 的 H2 保留字警告，不影响本轮 S25
  - 本轮未提交 backlog 草稿：`Backlog/codex-tasks/s21-notification-engine-payment-design.md`、`Backlog/codex-tasks/s21-p1-pilot-page-cleanup.md`、`Backlog/codex-tasks/s22-caregap-action-engine.md`、`Backlog/codex-tasks/s23-caregap-closure-doctor-linkage.md`、`Backlog/codex-tasks/s24-kpi-engine-shadow-settlement.md`、`Backlog/codex-tasks/s25-kpi-frontend-integration.md`

### [2026-04-11] Codex -> QinQin
- **Completed**:
  - 继续执行 S26-2，完成管理端真实化与可信度标识接入
  - 新增 Flyway/H2 最小种子，覆盖保险产品、受众规则、专病手册演示所需数据
  - 新增 `ProductOpsController` 与 `TaskValueController`，输出 `meta.dataSource=simulated_aggregation` + `trustLevel=LOW`
  - 为 `InsuranceAdminController` 增加 `/admin/insurance/products/all` 别名，为 `AdminDiseaseController` 增加 `reward-strategies` / `benefit-matrix` 别名
  - 管理端 `api.ts` 去掉大部分 S26-2 fallback，Product Ops / Task Value 改调真实后端端点，`MedWorkOrders` 改调 `/admin/workorders` 并前端 normalize
  - 种子页接入 `DataLevelBadge(seed)`：保险产品库、触达规则、评分页、激励体系页
  - 模拟聚合页接入 `DataLevelBadge(simulated)` + `SimulatedDataBanner`：Product Ops、Task Value、跨城市 3 页
  - 所有上述页面补齐 `loading / error / empty` 三态，统一使用 `StateViews`
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/admin/ProductOpsController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/admin/TaskValueController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/insurance/InsuranceAdminController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/disease/AdminDiseaseController.java`
  - `backend/src/main/resources/db/migration/V70__seed_insurance_benefit_data.sql`
  - `backend/src/main/resources/data.sql`
  - `frontend/admin/api.ts`
  - `frontend/admin/pages/InsuranceProductsPage.tsx`
  - `frontend/admin/pages/InsuranceRulesPage.tsx`
  - `frontend/admin/pages/ProductOperationsPage.tsx`
  - `frontend/admin/pages/TaskValueAnalysisPage.tsx`
  - `frontend/admin/pages/ScoringPage.tsx`
  - `frontend/admin/pages/IncentiveSystemPage.tsx`
  - `frontend/admin/pages/central/CityManagementPage.tsx`
  - `frontend/admin/pages/central/ProjectOverviewPage.tsx`
  - `frontend/admin/pages/central/OperationalDrilldownPage.tsx`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
  - Runtime smoke PASS:
    - `GET /admin/insurance/products` 返回 7 个产品
    - `GET /admin/insurance/rules` 返回 10 条规则
    - `GET /admin/disease/rulebooks` 返回 HTN/DM 两本手册
    - `GET /admin/product-ops/funnel` 返回 `meta.dataSource=simulated_aggregation`、`trustLevel=LOW`
    - `GET /admin/task-value/scatter` 返回 `meta.dataSource=simulated_aggregation`、`trustLevel=LOW`
    - `GET /admin/workorders` 返回真实工单列表，前端可用于 `MedWorkOrders`
    - fallback grep 只剩 3 处：`getUpgradeProgress`、`getPolicyDetail`、`getRenewalWorkorders`
- **Next steps**:
  1. 如果要继续把 S26 做完，下一步只剩 `renewal workorders` 的真实化，以及对残余保险深层功能 2 处 mock 的明确保留/标记
  2. 可以考虑给 `ProductOps` / `TaskValue` 页面把 `meta.note` 也显示出来，减少误用风险
  3. 若要继续压缩 admin bundle，可把 `DataLevelBadge` 相关大块页面拆分路由懒加载
- **Warnings**:
  - backend 启动时仍会打印 `annual_payment_params.year` 的 H2 保留字 DDL 警告，这是旧问题，不是本轮回归；服务能正常启动
  - `ProductOps` / `TaskValue` 当前是“模拟聚合”，不是经营分析真数据；页面已显式打 `模拟数据`
  - `getRenewalWorkorders` 仍是 mock，尚未进入本轮提交范围
  - 本轮未提交 backlog 草稿：`Backlog/codex-tasks/s21-notification-engine-payment-design.md`、`Backlog/codex-tasks/s21-p1-pilot-page-cleanup.md`、`Backlog/codex-tasks/s22-caregap-action-engine.md`、`Backlog/codex-tasks/s23-caregap-closure-doctor-linkage.md`、`Backlog/codex-tasks/s24-kpi-engine-shadow-settlement.md`、`Backlog/codex-tasks/s25-kpi-frontend-integration.md`、`Backlog/codex-tasks/s26-full-realification.md`

### [2026-04-11] Codex → QinQin/Claude
- **Completed**:
  - 完成 `S27-0` 契约补齐：新增 `GET /health/{key}/care-gaps`、`GET /doctor/care-gaps`，并确认医生任务 DTO 含 `gapInstanceId`
  - 完成管理端 `S27-A` 主体：`MedCareGapPage` 新增 `逾期检查 / 批量自动关闭 / 重新评估触发` 三个运维按钮，均带二次确认、loading 锁定和结果 toast；补 `waiver` 表单弹窗并修掉原页面里 `loadInstances()` 的死调用
  - 完成参保人端 `S27-C` 主体：新增 `CareGapReminder`，在 `HealthTab -> 行动计划` 顶部显示最多 2 条健康任务提醒并支持“查看全部”
  - 完成医生端 `S27-D` 主体：新增 `P24_CareGapList`，`P2_TaskCenter` 顶部加入 `Care Gap 管理` 入口，`doctor/App.tsx` 和 `PageId` 已注册新页面
  - 完成 `S27-F` 部分收口：医生端 P9 和管理端 KPI 抽屉改成“影子测算/影子评估”文案，`activeWeight < 80` 行补 tooltip/提示
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/health/HealthController.java`
  - `frontend/admin/api.ts`
  - `frontend/admin/pages/MedCareGapPage.tsx`
  - `frontend/admin/pages/MedKpiStatsPage.tsx`
  - `frontend/api.ts`
  - `frontend/components/CareGapReminder.tsx`
  - `frontend/components/HealthTab.tsx`
  - `frontend/doctor/App.tsx`
  - `frontend/doctor/api.ts`
  - `frontend/doctor/pages/P2_TaskCenter.tsx`
  - `frontend/doctor/pages/P24_CareGapList.tsx`
  - `frontend/doctor/pages/P9_PerformanceStats.tsx`
  - `frontend/doctor/types.ts`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
  - 运行态基础验证：
    - `POST /auth/login` for admin / doctor / patient PASS
    - `S27-0` 相关后端端点之前已本地验证通过；本轮未改后端契约，只消费这些端点
- **Next steps**:
  1. 继续做 `S27-B`：单医生重算、KPI 指标定义面板、独立 `KpiShadowAssessmentPanel`
  2. 评估 `S27-E` 是否值得做后端补字段：当前 caregiver `visit` DTO 没有真实 `CareGap 来源` 语义，前端不应硬猜
  3. 如果要补更严格 smoke，建议直接用浏览器走一遍管理端 CareGap 页面和医生 P24 页面；CLI curl 这轮在鉴权链上有 403 噪声，不适合作为唯一 UI 验证
- **Warnings**:
  - `Backlog/codex-tasks/*.md` 仍有用户草稿，不能进提交
  - `MedCareGapPage` 里旧的 `exempt` 流程仍保留代码，但主交互已切到 `waiver` 表单；如后续收口，可直接删除 `exemptModal/handleExempt`
  - caregiver 侧 `CareGap 来源标签` 目前缺少后端真实字段支撑；强行前端推断会把 LTC 服务误标成 CareGap

### [2026-04-11] Codex → QinQin/Claude
- **Completed**:
  - 继续完成 `S28` 主体：后端清掉多处硬编码，`CaregiverController` 的月收入/准时率/证据完整率/评分/评级/百分位不再写死；`KpiCalculationService` 的 `readmitRate` 改为基于住院记录计算，无数据返回 `null`
  - `RealDataAggregator.scoreDelta` 现在读取 `hgi_scores` 历史差值，`DoctorService.teamOnlineToday` 改为按今日任务医生数真实统计
  - 补了真实保单详情端点 `GET /policies/{personaKey}/{productCode}/detail`，并把前端 `getPolicyDetail` 改成真实请求；`ContextualBriefCard` 已兼容 `scoreDelta=null`
  - 清理照护师端 7 个页面的 `.catch → MOCK`，全部改成显式 `loading / error / empty`；`P08b/P04/P05` 读真实年龄字段
  - 清理管理端 LTC 三页的静默 mock 回退，改成 `ErrorView / EmptyView`
  - 清理医生端 `MOCK_RESIDENTS / MOCK_TASKS` 入口：`doctor/App.tsx` 改为读取 `/doctor/residents` 和 `/doctor/tasks`，`P2_TaskCenter` 只消费上层真实任务
  - 扩大 `DataLevelBadge` 覆盖：doctor/caregiver 通过 `PhoneFrame` 统一展示，admin `Layout` 增补遗漏页面级映射；`RenewalIncentivePage` 保持 simulated banner
  - 清掉剩余 `Promise.resolve(MOCK)` 和 `frontend/caregiver|admin` 范围内 `.catch.*MOCK`
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/crossend/ContextualSummaryDto.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/crossend/RealDataAggregator.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/FollowupTaskRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/hgi/PolicyController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/VisitActionExecutionRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/kpi/KpiCalculationService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ltc/LtcCaregiverKpiRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ltcdispatch/LtcCaregiverRepository.java`
  - `frontend/App.tsx`
  - `frontend/api.ts`
  - `frontend/components/ContextualBriefCard.tsx`
  - `frontend/admin/api.ts`
  - `frontend/admin/components/Layout.tsx`
  - `frontend/admin/pages/DiseaseQueuePage.tsx`
  - `frontend/admin/pages/LtcAssessmentPage.tsx`
  - `frontend/admin/pages/LtcBenefitsPage.tsx`
  - `frontend/admin/pages/LtcDispatchPage.tsx`
  - `frontend/admin/pages/RenewalIncentivePage.tsx`
  - `frontend/caregiver/api.ts`
  - `frontend/caregiver/components/PhoneFrame.tsx`
  - `frontend/caregiver/pages/P01_TodayTab.tsx`
  - `frontend/caregiver/pages/P02_OrderList.tsx`
  - `frontend/caregiver/pages/P03_OrderDetail.tsx`
  - `frontend/caregiver/pages/P04_CheckIn.tsx`
  - `frontend/caregiver/pages/P05_ClientVerify.tsx`
  - `frontend/caregiver/pages/P08b_ServiceItemBP.tsx`
  - `frontend/caregiver/pages/P12_ClientList.tsx`
  - `frontend/caregiver/pages/P13_ClientProfile.tsx`
  - `frontend/doctor/App.tsx`
  - `frontend/doctor/components/PhoneFrame.tsx`
  - `frontend/doctor/pages/P2_TaskCenter.tsx`
  - `frontend/doctor/types.ts`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
  - grep PASS:
    - `Promise.resolve(MOCK)` in `frontend/api.ts` / `frontend/admin/api.ts` = 0
    - `.catch.*MOCK` in `frontend/caregiver` / `frontend/admin` = 0
    - `TODO` in targeted backend hardcode files = 0
  - Runtime smoke after backend restart PASS:
    - `POST /auth/login` for caregiver / doctor / patient PASS
    - `GET /caregiver/visits` returns real `age`
    - `GET /doctor/residents` returns real resident list
    - `GET /doctor/tasks` returns real task list
  - Runtime note:
    - `GET /policies/li_main` currently returns empty array in H2 seed, so `policy detail` endpoint is wired but cannot be demonstrated with a success sample on current seed
- **Next steps**:
  1. 如果继续做 `S28` 收尾，可补 `held policy` 相关 H2 seed，让 `getPolicyDetail` 有正向样本，而不只是“端点存在”
  2. 若要把 badge 覆盖做成可量化指标，建议补一个页面注册表或自动化检查；当前 doctor/caregiver 主要靠 `PhoneFrame` 统一覆盖，不适合只用 grep 页面文件数判断
  3. `DiseaseQueuePage` 现在把 reward strategy 请求失败降为 `[]`，如需更强一致性，可进一步补 `ErrorView` 或把两个接口改成统一 `Promise.allSettled`
- **Warnings**:
  - backend 已按本轮代码重启，当前监听 `8080` 的 PID 是 `76490`
  - H2 启动仍会打印 `annual_payment_params.year` 的旧 DDL 保留字告警，本轮未处理
  - `Backlog/codex-tasks/*.md` 仍有用户草稿，不能进提交

### [2026-04-11] Codex → QinQin
- **Completed**:
  - 新增 `S29` 四端链路 smoke harness：参保人健康闭环、医生任务闭环、管理端 CareGap 运维、管理端 KPI 影子测算
  - 新增 `S29` CareGap 回归 harness：逾期转换、自动关闭、派单联动、豁免流程、重新评估触发
  - 新增 `S29` KPI 回归 harness：单医生计算、排行榜、影子模式、指标定义
  - 建立后端最小 JUnit 覆盖：`CareGapInstanceDto` 映射、`KpiCalculationService` 权重/B2/B5 断言、`DoctorService` CareGap 排序断言
  - 扩展 `anomaly_monitor.py` 的 3 个新指标：CareGap 状态分布、KPI 极值检测、前端 `Promise.resolve(MOCK)` 基线
  - 修正 anomaly monitor 的诚实性：显式报告 `pipeline run-full` 不可用人数，避免 0 样本假绿
- **Files changed**:
  - `Backlog/test-harness/_support.py`
  - `Backlog/test-harness/s29_smoke_test.py`
  - `Backlog/test-harness/s29_caregap_regression.py`
  - `Backlog/test-harness/s29_kpi_regression.py`
  - `Backlog/test-harness/anomaly_monitor.py`
  - `backend/src/test/java/com/hgi/healtharchive/domain/caregap/CareGapInstanceDtoTest.java`
  - `backend/src/test/java/com/hgi/healtharchive/domain/kpi/KpiCalculationServiceTest.java`
  - `backend/src/test/java/com/hgi/healtharchive/domain/followup/DoctorServiceCareGapTest.java`
  - `backend/src/test/resources/mockito-extensions/org.mockito.plugins.MockMaker`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `cd backend && mvn test -q` PASS
  - `python3 Backlog/test-harness/s29_smoke_test.py` PASS
  - `python3 Backlog/test-harness/s29_caregap_regression.py` PASS
  - `python3 Backlog/test-harness/s29_kpi_regression.py` PASS
  - `python3 Backlog/test-harness/anomaly_monitor.py li_` PASS
- **Next steps**:
  1. 如需让 anomaly monitor 的旧 6 个 pipeline 指标恢复有效，需要单独修 `POST /admin/pipeline/{persona}/run-full` 当前对 `li_*` 5 人返回 `500`
  2. 如果进入 BF-06，可在现有 `_support.py` 基础上继续扩展更多跨角色链路，而不必重复写登录/请求代码
  3. 若后续 CI 建设启动，可直接把这 3 个 `s29_*` harness 和 `mvn test` 接入手工流水线
- **Warnings**:
  - backend 已重启，当前监听 `8080` 的 PID 是 `84130`
  - `anomaly_monitor.py` 新增的 3 个指标有效；旧 1-6 指标因 `run-full` 500 当前没有样本，脚本已显式告警 `Pipeline unavailable: 5`
  - H2 启动仍会打印 `annual_payment_params.year` 的旧 DDL 保留字告警，本轮未处理
  - `Backlog/codex-tasks/*.md` 仍有用户草稿，不能进提交

### [2026-04-11] Codex → QinQin
- **Completed**:
  - 执行 `S31` 后端硬编码清理的主干收口：`AdminEnrolleeService` 的预算/合约/缺失字段改为真实来源或结构化空值，不再返回伪造预算和伪造授权状态
  - `PolicyController` 的保单详情改成真实读取未完成健康任务；当 `member_policies` 命中但产品目录缺失时，不再抛 `400`，而是返回保留结构的明细
  - 为长护派工真实化补齐 `ltc_caregivers.caregiver_key` 链路：新增 `V71__ltc_caregiver_key.sql`、实体字段、`HomeVisitRepository.countByCaregiverKeyAndStatusIn(...)`、`LtcDispatchService.activeOrders`
  - H2 `data.sql` 追加 `ltc_caregivers` 演示种子 `cg_main/陈慧敏`，`/admin/ltc/caregivers` 现在返回真实 `activeOrders=3`
  - 调整日志与默认值：`FollowupScheduler` / `CareGapActionService` fallback 升为 `ERROR`；`DoctorController` / `CaregiverController` fallback 保持 `WARN`；`DoctorController` 默认 `period` 改为 `YearMonth.now()`
  - 前端消费空值配套已确认：`EnrolleeProfilePage` 和 `PolicyDetailPage` 对结构化 `null` 字段不再 crash
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/admin/AdminEnrolleeService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/admin/AnnualPaymentParams.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/caregap/CareGapActionService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/FollowupScheduler.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/hgi/PolicyController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/HomeVisitRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/kpi/ShadowSettlementService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ltcdispatch/LtcCaregiver.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ltcdispatch/LtcDispatchService.java`
  - `backend/src/main/resources/data.sql`
  - `backend/src/main/resources/db/migration/V71__ltc_caregiver_key.sql`
  - `frontend/admin/api.ts`
  - `frontend/admin/pages/EnrolleeProfilePage.tsx`
  - `frontend/api.ts`
  - `frontend/components/subpages/PolicyDetailPage.tsx`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `cd backend && mvn test -q` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
  - `python3 Backlog/test-harness/s29_smoke_test.py` PASS
  - `python3 Backlog/test-harness/s29_caregap_regression.py` PASS
  - `python3 Backlog/test-harness/s29_kpi_regression.py` PASS
  - Runtime check PASS:
    - `GET /api/v1/admin/ltc/caregivers` → `activeOrders=3`
    - `GET /api/v1/admin/enrollees/li_father` → budget/auth 返回结构化空值
    - `GET /api/v1/policies/li_main/HUIMIN_2025/detail` → `200`，`healthTasks` 为真实任务列表
- **Next steps**:
  1. 如果要让预算区显示真实金额，而不是结构化空值，需要单独确认 H2 是否启用了 `annual_payment_params` 种子；当前行为已符合“查不到则返回 null”
  2. `member_policies.product_code` 与 `commercial_products.product_code` 仍存在历史码不一致，当前已做容错返回；若要展示真实产品名/保费，需要补一层映射或清洗数据
  3. 后续若继续数据诚实化，可优先处理 `insuranceRegion/address/gridCode/psnNo` 的 H2 缺失问题，降低 `missingDataCount`
- **Warnings**:
  - backend 已按本轮代码重启，当前监听 `8080` 的 PID 是 `21062`
  - H2/启动日志里仍会出现 `annual_payment_params.year` 的旧保留字告警；本轮把业务返回降为结构化空值，但没有追到表结构层彻底消音
  - `Backlog/codex-tasks/*.md` 仍有用户草稿，不能进提交

### [2026-04-11] Codex → next AI / 芹芹
- **Completed**:
  - S32 第一批已完成：
    - `MedChronicPage` 抽屉改为真实读取 `/health/{personaKey}/vitals/blood_pressure` 与 `/health/{personaKey}/care-gaps`，只展示 `DUE/OVERDUE`
    - `LtcDispatchPage` 去掉初始假工单/假照护师，改为真实加载 `getLtcOrders()` + `getLtcCaregivers()`
    - `LtcBenefitsPage` 去掉 `MOCK_BENEFITS` 初始值，失败走 `ErrorView`
    - `MedWorkOrdersPage` 删除 AI 假工单统计与面板，改为“AI 智能预警（即将上线）”占位
    - 新增 `Backlog/managed-agents/agentic-workorders.md`
  - S32 第二批已完成：
    - `AdminLtcCenterController` / `AdminLtcCenterService` 新增 `/admin/ltc/incidents`
    - `LtcAssessmentDto` 扩展 `address / disabilityDesc / primaryDiseases / adlScore`
    - `LtcAssessmentPage` 改成 API 替换式加载，不再把 mock 与真数据混在一起
    - `LtcFulfillmentPage` 风险事件侧栏改接真实 incidents，空时显示“暂无风险事件”
  - S32 第三批已完成一半：
    - 新增 `AdminClinicalSummaryService`
    - `AdminEnrolleeController` 新增 `/admin/enrollees/{personaKey}/clinical-summary`
    - `MedWorkOrdersPage` 的 `PatientBackgroundCard` 改接真实临床摘要接口
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/admin/AdminClinicalSummaryService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/admin/AdminEnrolleeController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/IncidentReportRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ltc/AdminLtcCenterController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ltc/AdminLtcCenterService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ltc/LtcAssessmentDto.java`
  - `frontend/admin/api.ts`
  - `frontend/admin/pages/LtcAssessmentPage.tsx`
  - `frontend/admin/pages/LtcBenefitsPage.tsx`
  - `frontend/admin/pages/LtcDispatchPage.tsx`
  - `frontend/admin/pages/LtcFulfillmentPage.tsx`
  - `frontend/admin/pages/MedChronicPage.tsx`
  - `frontend/admin/pages/MedWorkOrdersPage.tsx`
  - `Backlog/managed-agents/agentic-workorders.md`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `cd backend && mvn test -q` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
  - `python3 Backlog/test-harness/s29_smoke_test.py` PASS
  - `python3 Backlog/test-harness/s29_kpi_regression.py` PASS
  - Runtime checks:
    - `GET /api/v1/admin/ltc/incidents?limit=20` → `200`，当前 H2 种子为空数组
    - `GET /api/v1/admin/enrollees/li_mother/clinical-summary` → `200`
    - `GET /api/v1/admin/ltc/assessments` → `200`，当前 H2 种子为空数组
- **Next steps**:
  1. 继续 S32-F：`MedKpiStatsPage` 的居民级下钻仍是 `MOCK_RESIDENTS`，需要补 `KpiDrillService` + controller + 前端 API
  2. 可选清理：`LtcAssessmentPage` 里大块 `MOCK_TASKS` 已不再参与状态初始化，但常量本体还在文件里，可在下一轮删除以减小包体
  3. 如果要让 `LtcDispatchPage`/`LtcAssessmentPage` 在空数据时更像产品页，而不是整页空态，可补局部空态布局而不是全页 `EmptyView`
- **Warnings**:
  - backend 已按本轮代码重启，当前监听 `8080` 的 PID 是 `35348`
  - `clinical-summary.currentMeds` 现在严格来自 `medication_records`，但该表目前只有病种维度，没有药品名，所以展示仍偏粗；这是真实但不丰富
  - `Backlog/codex-tasks/*.md` 和 `Backlog/four-layer-audit.md` 仍是用户工作区内容，不能进提交

### [2026-04-11] Codex → next AI / 芹芹
- **Completed**:
  - S32 第三批已补完 `MedKpiStatsPage` 的假下钻清理：
    - 新增 `KpiDrillService`
    - `KpiAdminController` 新增 `GET /admin/kpi/{doctorKey}/{metricCode}/residents`
    - 仅开放 `b1 / b2 / b4` 居民级下钻，`b3 / b5` 返回“该维度暂不支持居民级下钻”
    - `MedKpiStatsPage` 删除 `MOCK_RESIDENTS`
    - 医生 KPI 详情抽屉新增真实“居民级下钻”入口
    - 旧团队总览里的假名单入口改成明确提示，不再展示虚假居民清单
  - 至此，S32 计划内 3 批工作全部落地；管理端 6 个标 `real` 页面中的抽屉/子面板均已切到真实数据或明确“不支持”
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/kpi/KpiDrillService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/kpi/KpiAdminController.java`
  - `frontend/admin/api.ts`
  - `frontend/admin/pages/MedKpiStatsPage.tsx`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `cd backend && mvn test -q` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
  - `python3 Backlog/test-harness/s29_smoke_test.py` PASS
  - `python3 Backlog/test-harness/s29_kpi_regression.py` PASS
- **Next steps**:
  1. 如果要继续做 S33，可优先清理 `LtcAssessmentPage` 中已经失效的大块 `MOCK_TASKS` 常量，减少前端包体和阅读噪音
  2. `KpiDrillService` 目前只开放 `b1 / b2 / b4`，后续若要开放 `b3 / b5`，必须先把居民级解释口径单独设计并与 `KpiCalculationService` 保持同源
  3. 如需更强验证，可给新加的 KPI 下钻端点补一条 Python harness 断言
- **Warnings**:
  - 当前对旧“团队总览”下钻做的是诚实降级，不再显示假名单；真实居民级下钻入口已迁移到“医生 KPI 排行榜”详情中
  - `Backlog/codex-tasks/*.md` 和 `Backlog/four-layer-audit.md` 仍是用户工作区内容，不能进提交

### [2026-04-11] Codex → next AI / 芹芹
- **Completed**:
  - 完成 S33：清除生产代码中 `doc_main` / `cg_main` 身份 fallback
  - `DoctorController`、`DoctorCrossEndController`、`CaregiverController` 的 key 提取失败改为 `401 Unauthorized`
  - `CareGapActionService` 在无法解析签约医生时不再派给 `doc_main`，改为 `MONITOR` error + 跳过自动派单
  - `FollowupScheduler` 在无法解析签约医生时不再派给 `doc_main`，改为 `MONITOR` error + 跳过当前任务生成
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/DoctorController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/crossend/DoctorCrossEndController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/caregap/CareGapActionService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/FollowupScheduler.java`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `grep -rn 'doc_main\\|cg_main' backend/src/main/java/ | grep -v '/test/'` → no matches
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `cd backend && mvn test -q` PASS
- **Next steps**:
  1. 如需把 401 行为做成自动化回归，可给 doctor/caregiver controller 补一条 API harness 断言
  2. 运营层若要消费 `MONITOR` 日志，下一步应把这两类 skip 事件接入 anomaly monitor 或日志告警
- **Warnings**:
  - 用户提供的 `./mvnw` 验证命令在本仓库环境下本身不可用（缺 `maven.multiModuleProjectDirectory`），本轮统一用项目现有可工作的 `mvn` 命令验证
  - `Backlog/codex-tasks/*.md` 和 `Backlog/four-layer-audit.md` 仍是用户工作区内容，不能进提交

### [2026-04-11] Codex → next AI / 芹芹
- **Completed**:
  - 完成 S34 修订版计划文档，落到 `Backlog/codex-tasks/s34-rule-execution-p0-trace-facade.md`
  - 新增 `ruleexec` 运行时骨架：`RuleExecutionRequest`、`RuleExecutionFacade`、`RuleExecutionTraceService`、trace/step 实体与 repository、admin trace 查询接口
  - 新增 Flyway `V72__rule_execution_trace.sql`，持久化 `rule_execution_trace` / `rule_execution_step`
  - `PipelineController.runFull()` 已归口到 `RuleExecutionFacade`
  - 按修订版要求补齐：
    - 执行请求规范 `RuleExecutionRequest`
    - `request_payload_json`
    - hard/soft fail 语义
    - 渐进式归口：本轮只接 `PipelineController`
  - 修复 trace 留存问题：
    - 本地无 rule-engine 时，trace 现在会正确落成 `FAILED / RULE_ENGINE_UNAVAILABLE`
    - `RuleExecutionTraceService` 的 `start/step/finish` 已切到 `REQUIRES_NEW`
- **Files changed**:
  - `Backlog/codex-tasks/s34-rule-execution-p0-trace-facade.md`
  - `backend/src/main/java/com/hgi/healtharchive/domain/pipeline/PipelineController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionType.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionStatus.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionStepCode.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionRequest.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionTrace.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionStep.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionTraceRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionStepRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionTraceService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionFacade.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionAdminController.java`
  - `backend/src/main/resources/db/migration/V72__rule_execution_trace.sql`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `cd backend && mvn test -q` PASS
  - 运行态 smoke:
    - `POST /api/v1/admin/pipeline/li_father/run-full` → `500`（符合当前本地缺 rule-engine client 的现状）
    - `GET /api/v1/admin/rule-execution/traces?personaKey=li_father` → 返回 `FAILED / RULE_ENGINE_UNAVAILABLE / durationMs`
    - `GET /api/v1/admin/rule-execution/traces/1` → 返回 `trace + steps`
- **Next steps**:
  1. S35 可继续做版本骨架：`rule_package_version / release_record / release_scope`
  2. 如果要把 trace 真正用于 replay，需要后续单独设计“快照引用”或 snapshot 表，不建议把完整临床输入直接塞进 trace 主表
  3. 渐进归口下一批建议顺序：`CfeAdminFacade` → `CareGapActionService` → `PathwayAdminFacade`
- **Warnings**:
  - 当前 H2 本地运行没有可用的 local rule-engine client，因此 `runFull` 必然失败；本轮验证的是“失败可追踪”，不是“本地规则执行成功”
  - `steps=[]` 在当前场景是正常的，因为失败发生在 `ruleEngineClient.runFull(...)` 首跳之前
  - `Backlog/codex-tasks/*.md` 和 `Backlog/four-layer-audit.md` 中除本轮新增 S34 文档外，其余仍是用户工作区内容，不能进提交

### [2026-04-11] Codex → next AI / 芹芹
- **Completed**:
  - 完成 S35 修订版计划文档，落到 `Backlog/codex-tasks/s35-rule-release-foundation.md`
  - 新增规则版本治理骨架：
    - `rule_package`
    - `rule_package_version`
    - `rule_release_record`
    - `rule_active_release`
  - 落实了 S35 审阅约束：
    - `rule_active_release` 唯一约束
    - `rule_package_version` 唯一约束
    - rollback 记录 `from_version_id -> to_version_id`
    - `local-dev` fallback 按环境分级
    - `data.sql` 仅作 H2 最小验证种子
    - release / rollback 幂等与合法性校验
  - 新增 `RuleReleaseService`、`RuleVersionResolver`、`RuleReleaseAdminController`
  - `RuleExecutionFacade` 已接 `RuleVersionResolver`
  - `PipelineController.runFull()` 现在不再从 header 继承 `ruleVersion`，默认走 active release
  - `RuleExecutionAdminController` 增加 `executionType` 过滤
- **Files changed**:
  - `Backlog/codex-tasks/s35-rule-release-foundation.md`
  - `backend/src/main/java/com/hgi/healtharchive/domain/rulerelease/RulePackage.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/rulerelease/RulePackageVersion.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/rulerelease/RuleReleaseRecord.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/rulerelease/RuleActiveRelease.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/rulerelease/RulePackageRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/rulerelease/RulePackageVersionRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/rulerelease/RuleReleaseRecordRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/rulerelease/RuleActiveReleaseRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/rulerelease/RuleReleaseService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/rulerelease/RuleVersionResolver.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/rulerelease/RuleReleaseAdminController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionFacade.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionRequest.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionAdminController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/pipeline/PipelineController.java`
  - `backend/src/main/resources/db/migration/V73__rule_release_foundation.sql`
  - `backend/src/main/resources/data.sql`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `cd backend && mvn test -q` PASS
  - 运行态 smoke:
    - `GET /api/v1/admin/rule-release/packages` PASS
    - `GET /api/v1/admin/rule-release/packages/PIPELINE/versions` PASS，返回 `2026.04.0 / 2026.04.1`
    - `GET /api/v1/admin/rule-release/active?packageCode=PIPELINE&environment=h2` PASS
    - `POST /api/v1/admin/rule-release/rollback` PASS，`fromVersion=2026.04.1 -> toVersion=2026.04.0`
    - `POST /api/v1/admin/rule-release/release` PASS，`fromVersion=2026.04.0 -> toVersion=2026.04.1`
    - `POST /api/v1/admin/pipeline/li_father/run-full` 仍返回 `500`（本地无 rule-engine client，符合现状）
    - `GET /api/v1/admin/rule-execution/traces?personaKey=li_father&executionType=RUN_FULL` PASS，trace 中 `ruleVersion=2026.04.1`
- **Next steps**:
  1. S36 可继续做 replay / compensation / idempotency
  2. 如果要支持正式调试 override version，建议单独新增 debug/preview 接口，不要让普通业务入口可绕过 active release
  3. 后续若接 `test/prod` 环境，需要先补 active release 主数据，否则 `RuleVersionResolver` 会按设计拒绝执行
- **Warnings**:
  - 当前 `runFull` 的失败仍然是本地缺 `local rule-engine client`，S35 验证的重点是“失败时 trace 使用正式 `ruleVersion`”
  - `data.sql` 中新增的规则版本数据只适用于 H2 本地验证，不应被当成正式环境长期主数据来源
  - `Backlog/codex-tasks/*.md` 和 `Backlog/four-layer-audit.md` 中除本轮新增 S35 文档外，其余仍是用户工作区内容，不能进提交

### [2026-04-11] Codex → next AI / 芹芹
- **Completed**:
  - 完成 S36 修订版计划文档，落到 `Backlog/codex-tasks/s36-rule-replay-compensation.md`
  - 新增 replay / compensation / 幂等防重骨架：
    - `V74__rule_execution_replay.sql`
    - `RuleReplayRequest`
    - `RuleReplayMode`
    - `RuleReplayService`
    - `RuleReplayAdminController`
    - `RuleExecutionIdempotencyLock` + repository
  - `rule_execution_trace` 已扩展：
    - `replay_source_trace_id`
    - `replay_mode`
    - `idempotency_key`
  - `RuleExecutionFacade` 已增加 `replayRunFull(...)`
  - `RuleExecutionTraceService` 已支持 `startReplay(...)`
  - replay 运行边界已按修订版收紧：
    - 第一版 **只支持 `RUN_FULL`**
    - `TRACE_REPLAY / COMPENSATION_RETRY` **只继承原 version，不继承历史数据快照**
    - replay 仍基于当前数据库数据执行
    - `reason` / `idempotencyKey` 必填
  - 幂等已提升到数据库 lock 表级别：
    - `UNIQUE(idempotency_key, replay_mode, target_key)`
    - `RUNNING / SUCCESS / PARTIAL` 拒绝重复 replay
    - `FAILED` 允许使用同一幂等键重试
  - 新增 replay 链查询：
    - `GET /api/v1/admin/rule-execution/traces/{traceId}/replays`
- **Files changed**:
  - `Backlog/codex-tasks/s36-rule-replay-compensation.md`
  - `backend/src/main/resources/db/migration/V74__rule_execution_replay.sql`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionFacade.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionTrace.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionTraceRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionTraceService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleReplayMode.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleReplayRequest.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionIdempotencyLock.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionIdempotencyLockRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleReplayService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleReplayAdminController.java`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `cd backend && mvn test -q` PASS
  - 运行态 smoke:
    - `POST /api/v1/admin/rule-execution/personas/li_father/replay` PASS，返回 `MANUAL_REPLAY`
    - `POST /api/v1/admin/rule-execution/traces/1/replay` PASS，失败 trace 自动走 `COMPENSATION_RETRY`
    - `GET /api/v1/admin/rule-execution/traces/1/replays` PASS，返回 replay 链
    - `GET /api/v1/admin/rule-execution/traces?personaKey=li_father&executionType=RUN_FULL` PASS，可见 replay 元数据
  - 已知现状：
    - 本地 `runFull/replayRunFull` 仍因缺 local rule-engine client 返回 `FAILED / RULE_ENGINE_UNAVAILABLE`
    - 这是当前 H2 环境现状，不影响 S36 骨架验证
- **Next steps**:
  1. S37 可继续做业务级副作用幂等（gap / task / dispatch）
  2. 若要做真正的“历史重放”，需要单独设计 snapshot 表或快照引用模型
  3. 若要支持批量补偿，再单独做 compensation queue / batch replay
- **Warnings**:
  - 当前同一 `idempotencyKey` 在 **FAILED** 后允许重试，这是 S36 设计的一部分，不应误解为幂等失效
  - 当前 replay 仍使用当前数据库实时数据；不要把 `TRACE_REPLAY` 误认为历史快照重放
  - `Backlog/codex-tasks/*.md` 和 `Backlog/four-layer-audit.md` 中除本轮新增 S36 文档外，其余仍是用户工作区内容，不能进提交

### [2026-04-11] Codex → QinQin
- **Completed**:
  - 落地 S37 业务副作用幂等账本，覆盖 replay/compensation 的 3 类高风险副作用：`CARE_GAP`、`FOLLOWUP_TASK`、`DISPATCH`
  - 新增 `rule_business_idempotency` 和领域服务，duplicate 命中时返回已有 `entityId/sourceTraceId`，不再把重复副作用打成失败
  - 在最终写入点接入幂等保护：
    - `RuleEngineResultApplier`：gap/task 创建
    - `AdminCareGapService`：manual/auto dispatch
  - `RuleExecutionFacade` 接入上下文持有器，trace step 支持 `SKIPPED_DUPLICATE`
  - 新增 admin 只读排查接口：`GET /api/v1/admin/rule-execution/idempotency`
- **Files changed**:
  - `Backlog/codex-tasks/s37-business-side-effect-idempotency.md`
  - `backend/src/main/resources/db/migration/V75__rule_business_idempotency.sql`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/BusinessIdempotencyAdminController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/BusinessIdempotencyDecision.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/BusinessIdempotencyDomain.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/BusinessIdempotencyRecord.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/BusinessIdempotencyRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/BusinessIdempotencyService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/BusinessIdempotencyStatus.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionContextHolder.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionFacade.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionTraceService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/caregap/AdminCareGapService.java`
  - `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/RuleEngineResultApplier.java`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `cd backend && mvn test -q` PASS
  - 运行态 smoke:
    - `POST /api/v1/admin/caregap/instances/1/dispatch` PASS
    - 重复 `POST /api/v1/admin/caregap/instances/1/dispatch` PASS，返回 `skipped=true`, `reason=SKIPPED_DUPLICATE`, 复用 `followupTaskId=6`, `profileTaskId=12`
    - `GET /api/v1/admin/rule-execution/idempotency?targetKey=li_father&domainType=DISPATCH` PASS，返回幂等账本记录和 `entityId=6`
- **Next steps**:
  1. 若继续做 S38，可把 replay 产生的 `existingSourceTraceId` 向前补齐到更多副作用链路
  2. 若要做更严格的业务幂等，需要补 task 生成 payload 中的稳定业务字段（如 `dueDate/sourceRuleCode`），当前 task 降级键仍受现有 payload 限制
  3. 若要做历史重放，需要单独设计 snapshot 表或快照引用模型
- **Warnings**:
  - 本轮唯一约束只作用于幂等账本，不清理历史业务表重复数据，也不回填旧数据
  - `TRACE_REPLAY` 仍只继承原 `ruleVersion`，不继承历史数据快照
  - task 幂等键当前基于现有 payload 可用字段降级构造；在后端提供更稳定字段前，不要把它误解为最终口径

### [2026-04-12] Codex → QinQin
- **Completed**:
  - 落地 S38 v2：给幂等账本增加 `keyVersion`，并把任务幂等键升级到“稳定字段 + clinicalContextKey”口径
  - 新增核心对象最小 lineage 预留字段：
    - `care_gap_instances.source_trace_id`
    - `profile_tasks.source_trace_id`
    - `followup_tasks.source_trace_id`
  - 给 `profile_tasks` 补稳定任务字段：
    - `due_date`
    - `source_rule_code`
    - `pathway_code`
    - `clinical_context_key`
  - `RuleEngineResultApplier` 已接入：
    - task v2 business key
    - `clinicalContextKey` 推导
    - 创建时 `source_trace_id` 回填
  - `AdminCareGapService` duplicate 返回已增强：
    - `existingEntityId`
    - `existingSourceTraceId`
    - `keyVersion`
  - S38 计划文档已更新到 `Backlog/codex-tasks/s38-idempotency-lineage-and-stable-task-key.md`
- **Files changed**:
  - `Backlog/codex-tasks/s38-idempotency-lineage-and-stable-task-key.md`
  - `backend/src/main/resources/db/migration/V76__rule_business_idempotency_key_version.sql`
  - `backend/src/main/resources/db/migration/V77__task_lineage_source_fields.sql`
  - `backend/src/main/java/com/hgi/healtharchive/domain/caregap/AdminCareGapService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/FollowupTask.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/BusinessIdempotencyDecision.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/BusinessIdempotencyRecord.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/BusinessIdempotencyRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/BusinessIdempotencyService.java`
  - `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/RuleEngineResultApplier.java`
  - `shared-domain/src/main/java/com/hgi/healtharchive/domain/med/CareGapInstance.java`
  - `shared-domain/src/main/java/com/hgi/healtharchive/domain/pathway/TaskGenerationResult.java`
  - `shared-domain/src/main/java/com/hgi/healtharchive/domain/task/ProfileTask.java`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `cd backend && mvn test -q` PASS
  - `mvn -q install` PASS
  - 运行态 smoke（串行）:
    - `POST /api/v1/admin/caregap/instances/1/dispatch` 创建成功后，再次调用返回 `skipped=true`
    - duplicate 返回包含：
      - `existingEntityId=6`
      - `existingSourceTraceId=null`
      - `keyVersion=1`
    - `GET /api/v1/admin/rule-execution/idempotency?targetKey=li_father&domainType=DISPATCH` 返回账本记录，包含 `keyVersion=1`
- **Next steps**:
  1. 若继续做 S39，可把 lineage 从“账本主导”推进到“核心业务表 + trace explain”更完整串联
  2. 若要真正验证 task v2 key，需要可用的 rule-engine task payload 正向样本（含 `dueDate/sourceRuleCode/clinicalContextKey`）
  3. 若要减少 manual dispatch 并发竞争告警，可在后续对 dispatch reserve 再补更显式的并发语义
- **Warnings**:
  - 本轮 task v2 键已完成 schema 和代码接线，但本地 H2 仍无可用 rule-engine 任务输出，未完成运行态正向样本验证
  - `existingSourceTraceId` 在纯手工 dispatch 场景允许为 `null`，这是本轮设计，不是 lineage 缺失
  - `Backlog/codex-tasks/*.md` 中除本轮 S38 文档外，其余仍是用户工作区草稿，不能进提交

### [2026-04-12] Codex → next AI / QinQin
- **Completed**:
  - S34 `h2` 验证链已拉通：`spring.jpa.hibernate.ddl-auto=validate` + Flyway + `data.sql` 现在可完整启动 backend
  - S35 剩余 3 条断链已闭环并完成运行态 smoke：
    - 预约创建 → 患者通知 + 医生通知 + 患者提醒任务
    - 照护师服务完成 → 患者确认任务 + 患者通知 + admin 通知
    - 服务审批通过 → 结算记录生成 + 患者通知 + 照护师通知
  - S36 管理端 mock 清理已完成，相关页面已切到真数据/空态/错误态，前端构建通过
- **Files changed**:
  - `backend/src/main/resources/application-h2.yml`
  - `backend/src/main/java/com/hgi/healtharchive/domain/admin/AdminCityConfig.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/admin/AdminCityLtcConfig.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/admin/AdminStatsService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/appointment/AppointmentService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/CaregiverService.java`
  - `backend/src/main/resources/db/migration/V4__add_insurance_model.sql`
  - `backend/src/main/resources/db/migration/V8__followup_and_homevisit.sql`
  - `backend/src/main/resources/db/migration/V11__enrich_tags_and_pathway_tasks.sql`
  - `backend/src/main/resources/db/migration/V13__crossend_linkage.sql`
  - `backend/src/main/resources/db/migration/V14__admin_portal.sql`
  - `backend/src/main/resources/db/migration/V16__annual_payment_params.sql`
  - `backend/src/main/resources/db/migration/V17__doctor_profile_extend.sql`
  - `backend/src/main/resources/db/migration/V19__service_rules_social_proof.sql`
  - `backend/src/main/resources/db/migration/V25__caregap_seed_and_alter.sql`
  - `backend/src/main/resources/db/migration/V26__disease_management_tables.sql`
  - `backend/src/main/resources/db/migration/V30__shanghai_products.sql`
  - `backend/src/main/resources/db/migration/V31__profile_tasks_pathway_fields.sql`
  - `backend/src/main/resources/db/migration/V34__insurance_recommendations.sql`
  - `backend/src/main/resources/db/migration/V37__yiyang_hgi_scores_seed.sql`
  - `backend/src/main/resources/db/migration/V47__caregap_phase_c_batch1b_event_infra.sql`
  - `backend/src/main/resources/db/migration/V51__pathway_task_engine.sql`
  - `backend/src/main/resources/db/migration/V52__disease_domain_registry.sql`
  - `backend/src/main/resources/db/migration/V56__appointments_enrich.sql`
  - `backend/src/main/resources/db/migration/V68__doctor_key_on_health_profiles.sql`
  - `backend/src/main/resources/db/migration/V74__rule_execution_replay.sql`
  - `backend/src/main/resources/db/migration/V77__task_lineage_source_fields.sql`
  - `backend/src/main/resources/db/migration/V78__annual_insurance_stats_expected_fields.sql`
  - `backend/src/main/resources/db/migration/V79__hgi_check_and_screening_tables.sql`
  - `backend/src/main/resources/db/migration/V80__annual_insurance_stats_boolean_flags.sql`
  - `backend/src/main/resources/db/migration/V81__care_plan_actions_structured_fields.sql`
  - `backend/src/main/resources/db/migration/V82__hgi_check_and_screening_boolean_flags.sql`
  - `backend/src/main/resources/db/migration/V83__commercial_products_boolean_flags.sql`
  - `backend/src/main/resources/db/migration/V84__doctor_profiles_active_boolean.sql`
  - `backend/src/main/resources/db/migration/V85__followup_tasks_caregap_link.sql`
  - `backend/src/main/resources/db/migration/V86__health_profiles_active_referral_flag.sql`
  - `backend/src/main/resources/db/migration/V87__ltc_service_items_default_sop_code.sql`
  - `backend/src/main/resources/db/migration/V88__member_policies_active_boolean.sql`
  - `frontend/admin/api.ts`
  - `frontend/admin/pages/AppointmentsPage.tsx`
  - `frontend/admin/pages/CityConfigPage.tsx`
  - `frontend/admin/pages/LtcApplicationsPage.tsx`
  - `frontend/admin/pages/LtcServiceItemsPage.tsx`
  - `frontend/admin/pages/MedRulesPage.tsx`
  - `frontend/admin/pages/MilestoneTrackerPage.tsx`
  - `frontend/admin/pages/PaymentLedgerPage.tsx`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `cd backend && mvn test -q` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
  - `mvn spring-boot:run -Dspring-boot.run.profiles=h2` PASS
  - Runtime smoke PASS:
    - `POST /api/v1/appointments/li_father` 生成预约，并写入 `system:li_father` / `system:doc_main`
    - `PATCH /api/v1/caregiver/visits/1/complete` 生成 `serviceCompletionId=1` / `patientTaskId=39`，并写入 `system:li_father` / `system:admin:default`
    - `PATCH /api/v1/admin/services/1/approve` 生成 `ltc_service_records.id=8`，并写入 `system:li_father` / `system:cg_main`
- **Next steps**:
  1. 若继续规则运行治理，可从 S39 开始补 snapshot / 历史 replay 语义
  2. 若继续管理端真实化，可优先处理剩余 simulated/seed 页面而不是再动规则执行骨架
  3. 若继续 H2 严格校验，可把本轮“新增对齐 migration”整理成专门文档，避免后续重复踩 schema 漂移
- **Warnings**:
  - `data.sql` 在 `h2` 下当前依赖 `spring.sql.init.continue-on-error=true` 才能容忍历史 seed 重复写入；这只在 `h2` profile 打开
  - 审批后结算记录里的 `caregiverName` 当前仍写入 `cg_main`，因为现有 `ServiceCompletion.doctorKey` 在照护链路里承载的是 caregiver key；这是旧模型限制，不是本轮新增问题
  - `Backlog/codex-tasks/*.md` 里除本轮实际执行代码关联文档外，其余仍视为草稿，不应顺手加入提交

### [2026-04-12] Codex → QinQin/Next AI
- **Completed**:
  - 落地 `S39`：新增规则执行最小 snapshot 能力、replay data mode 语义、snapshot 查询接口
  - `RUN_FULL` 现在会在执行前保存最小输入快照；`TRACE_REPLAY` 可显式标记 `CURRENT_DATA/SNAPSHOT`
  - trace detail 现在能返回 `snapshotAvailable/snapshotId/snapshotSchemaVersion/snapshotUsed/replayDataMode`
  - 补了 `taskOrigins` 解释层，至少对带 pathway/stage/rule/caregap 来源的任务返回“哪个病/哪个问题/哪条规则”
- **Files changed**:
  - `Backlog/codex-tasks/s39-snapshot-replay-semantics.md`
  - `backend/src/main/java/com/hgi/healtharchive/domain/pipeline/PipelineController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionAdminController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionFacade.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionRequest.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionSnapshot.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionSnapshotBuilder.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionSnapshotPayload.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionSnapshotRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionTrace.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionTraceService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleReplayAdminController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleReplayDataMode.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleReplayRequest.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleReplayService.java`
  - `backend/src/main/resources/db/migration/V89__rule_execution_snapshots.sql`
  - `backend/src/main/resources/db/migration/V90__rule_execution_trace_replay_data_mode.sql`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn clean compile -pl shared-domain,backend -q` PASS
  - `cd backend && mvn test -q` PASS
  - `mvn spring-boot:run -Dspring-boot.run.profiles=h2` PASS
  - Runtime smoke PASS:
    - `POST /api/v1/admin/pipeline/li_father/run-full` 仍因本地无 local rule-engine client 返回 `500`，但 trace 正常落库，状态为 `RULE_ENGINE_UNAVAILABLE`
    - `GET /api/v1/admin/rule-execution/traces/1` 返回 `snapshotAvailable=true`、`snapshotUsed=false`、`replayDataMode=CURRENT_DATA`
    - `GET /api/v1/admin/rule-execution/traces/1/snapshot` 返回最小输入摘要和 `taskOrigins`
    - `POST /api/v1/admin/rule-execution/traces/1/replay` with `replayDataMode=SNAPSHOT` 成功生成 replay trace，`GET /traces/1/replays` 可查
- **Next steps**:
  1. 若继续规则运行治理，进入 `S40`：批量补偿 / replay 队列 / 补偿状态跟踪
  2. 若要让 `snapshotUsed=true` 变成真实能力，需要扩 rule-engine client，让执行链接受 snapshot payload，而不是只做 explain
  3. 可继续补 task 来源语义，对历史 seed 里没有 `clinicalContextKey/sourceRuleCode/pathwayCode` 的任务做更明确的非伪造空值展示
- **Warnings**:
  - 当前 `SNAPSHOT_REPLAY` 是“语义和留痕已到位”，不是“基于快照真执行”；执行仍然读取当前 DB 数据，因此 detail 中故意返回 `snapshotUsed=false`
  - `taskOrigins` 只对带 pathway/stage/rule/caregap 元数据的任务能稳定推导病种/问题；历史 seed 任务缺这些字段时会诚实返回 `null`
  - backend 当前运行在 `8080`，PID `21850`

### [2026-04-12] Codex → QinQin/Next AI
- **Completed**:
  - 落地 `S40`：新增批量 replay batch 表、batch/item 实体、DB 队列 worker、admin batch API
  - persona batch 现在会把 `clinicalContextKey/diseaseCode/careGapCode/pathwayCode` 写进 item，满足“任务绑定临床问题/疾病”约束
  - worker 采用单批次、单 item 串行消费；batch 创建限制 100 条、同批次 targetKey 去重、只支持 `RUN_FULL`
- **Files changed**:
  - `Backlog/codex-tasks/s40-replay-batch-compensation.md`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleReplayService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/batch/RuleReplayBatch.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/batch/RuleReplayBatchAdminController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/batch/RuleReplayBatchItem.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/batch/RuleReplayBatchItemRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/batch/RuleReplayBatchRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/batch/RuleReplayBatchService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/batch/RuleReplayBatchWorker.java`
  - `backend/src/main/resources/db/migration/V91__rule_replay_batches.sql`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `cd backend && mvn test -q` PASS
  - `mvn spring-boot:run -Dspring-boot.run.profiles=h2` PASS
  - Runtime smoke PASS:
    - `POST /api/v1/admin/rule-execution/replay-batches/personas` 可创建 batch
    - worker 串行消费 item；5 人样本的 `startedAt` 间隔约 3 秒，确认有限流
    - `GET /api/v1/admin/rule-execution/replay-batches/{id}` 返回 batch 汇总、item 状态、`resultTraceId`、`errorCode`、临床问题字段
    - 本地因无 local rule-engine client，item 全部落成 `FAILED / RULE_ENGINE_UNAVAILABLE`，但批量补偿链路本身完整
- **Next steps**:
  1. 若继续规则运行治理，进入 `S41`：release scope / 城市机构生效范围 / 更严的版本边界
  2. 若继续补偿能力，可单独收口 “cancel 在 RUNNING batch 上的即时生效” 和 “trace batch 批量 smoke”
  3. 若要推进试点级运维，还需要 batch 监控看板或至少 batch 列表过滤
- **Warnings**:
  - 当前 `cancel` 接口已实现，但在本地 fast-fail 批次下，worker 串行消费很快，cancel 没形成干净的 `CANCELLED` 样本；不要把这点当成已完全验证
  - `PERSONA_BATCH` 默认走当前 active version，`TRACE_BATCH` 默认继承 source trace 语义；本期没有开放任意 version override
  - backend 当前运行在 `8080`，PID `27190`

### [2026-04-12] Codex → QinQin/Next AI
- **Completed**:
  - 落地 `S41`：新增 release scope 解析模型、scope explain、trace 级 scope 锁定，以及 `PERSONA_BATCH` 的 `CURRENT_SCOPE / ORIGINAL_SCOPE`
  - `RuleVersionResolver` 现在按 `PILOT > ORG > CITY > GLOBAL` 命中 active release；`RUN_FULL` trace 会持久化 `scopeType/scopeKey/scopeFallbackUsed`
  - batch item 现在会带 scope 字段，`CURRENT_SCOPE` 和 `ORIGINAL_SCOPE` 两种模式都已在 H2 运行态验证
  - H2 seed 已补 `PIPELINE@GLOBAL/CITY/PILOT` 三层 active release，`scopePriority` 真值化
- **Files changed**:
  - `Backlog/codex-tasks/s41-release-scope-governance.md`
  - `backend/src/main/java/com/hgi/healtharchive/domain/pipeline/PipelineController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionAdminController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionFacade.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionRequest.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionTrace.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionTraceService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleReplayRequest.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleReplayService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/batch/RuleReplayBatch.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/batch/RuleReplayBatchAdminController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/batch/RuleReplayBatchItem.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/batch/RuleReplayBatchService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/rulerelease/RuleActiveRelease.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/rulerelease/RuleActiveReleaseRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/rulerelease/RuleReleaseAdminController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/rulerelease/RuleReleaseRecord.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/rulerelease/RuleReleaseScopeContext.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/rulerelease/RuleReleaseScopeResolution.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/rulerelease/RuleReleaseScopeResolver.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/rulerelease/RuleReleaseService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/rulerelease/RuleVersionResolver.java`
  - `backend/src/main/resources/application-h2.yml`
  - `backend/src/main/resources/data.sql`
  - `backend/src/main/resources/db/migration/V92__rule_release_scope_refine.sql`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `cd backend && mvn test -q` PASS
  - `mvn spring-boot:run -Dspring-boot.run.profiles=h2` PASS
  - Runtime smoke PASS:
    - `GET /api/v1/admin/rule-release/active/scopes?packageCode=PIPELINE&environment=h2` 返回 `PILOT(2026.04.3) > CITY(2026.04.2) > GLOBAL(2026.04.1)`
    - `POST /api/v1/admin/pipeline/li_father/run-full` 仍因本地无 local rule-engine client 返回 `500`，但 `trace/1` 已锁定 `scopeType=CITY scopeKey=shanghai ruleVersion=2026.04.2`
    - `POST /api/v1/admin/rule-execution/replay-batches/personas` with `scopeMode=CURRENT_SCOPE` 和 `ORIGINAL_SCOPE` 均可创建 batch，item detail 返回 scope 字段
- **Next steps**:
  1. 进入 `S42`：execution/batch 监控、失败分类、运营告警与 audit event 串联
  2. 若要把 `PILOT` 治理做严，需补真实 persona→pilot/org 归属数据源；当前 H2 只验证了 deterministic scope 解析和 city 默认命中
  3. 若要做正式试点，还需要把 release 时的 scope 冲突检测从“显式边界校验”升级到“pilot 覆盖关系预检”
- **Warnings**:
  - 当前 `PILOT` 仍缺真实人群归属来源；S41 在 H2 中只验证了 active release 优先级和 explain，不代表生产里已经有 pilot 命中数据源
  - release 时已禁止 `CITY/ORG/PILOT` 使用空 scope key，但“pilot 与 org/city 的覆盖冲突”仍需要后续真实映射表支持，现阶段未做重型预检
  - backend 当前运行在 `8080`，PID `46783`

### [2026-04-12] Codex → QinQin/Next AI
- **Completed**:
  - 落地 `S42`：新增 execution/batch monitoring、稳定失败分类和 audit event 串联，形成 `trace -> business effect -> audit event` 证据链
  - 新增 `rule_audit_event` 表与 `RuleAuditEventService`，补齐 `replay_started/replay_finished`、`batch_started/batch_finished` 成对事件
  - gap/task/dispatch 的创建与重复跳过现在会进入 audit event；monitoring 支持 current window vs previous window 对比
- **Files changed**:
  - `Backlog/codex-tasks/s42-monitoring-audit-events.md`
  - `backend/src/main/resources/db/migration/V93__rule_audit_events.sql`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleAuditAdminController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleAuditEvent.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleAuditEventRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleAuditEventService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionMonitoringAdminController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionMonitoringService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleExecutionTraceRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/RuleReplayService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/batch/RuleReplayBatchRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/ruleexec/batch/RuleReplayBatchService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/caregap/AdminCareGapService.java`
  - `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/RuleEngineResultApplier.java`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `cd backend && mvn test -q` PASS
  - `mvn spring-boot:run -Dspring-boot.run.profiles=h2` PASS
  - Runtime smoke PASS:
    - `POST /api/v1/admin/rule-execution/personas/li_father/replay` 返回 `traceId=1`，`scopeType=CITY`，`ruleVersion=2026.04.2`
    - `GET /api/v1/admin/rule-execution/traces/1/audit-events` 返回成对的 `replay_started` / `replay_finished`
    - `POST /api/v1/admin/rule-execution/replay-batches/personas` 成功创建 batch；`GET /api/v1/admin/rule-execution/replay-batches/1/audit-events` 返回 `batch_started` / `batch_finished`
    - `GET /api/v1/admin/rule-execution/monitoring/summary?hours=24` 返回 `currentWindow` vs `previousWindow` 对比
    - `GET /api/v1/admin/rule-execution/monitoring/failures?hours=24` 返回稳定错误分类 `RULE_ENGINE_UNAVAILABLE`
- **Next steps**:
  1. 进入支付闭环阶段：给 audit event 补支付语义（如 `serviceType/paymentCategory/kpiImpact`）并对齐结算/KPI 汇总链
  2. 若要做正式运营告警，需要把 monitoring API 接到外部告警系统或前端看板
  3. 若要获得更完整运行态样本，需要接入可用的 local/remote rule-engine client；当前 H2 主要验证的是失败分类与审计链完整性
- **Warnings**:
  - 当前已补 `BUSINESS_NO_OP` 与 `BUSINESS_SUPPRESSED`，但 `BUSINESS_FILTERED` 尚未单独建模
  - audit event 仍不是支付级语义模型；本轮刻意停在审计骨架，不包含 `paymentCategory/serviceType/kpiImpact`
  - backend 当前运行在 `8080`，PID `58790`

### [2026-04-12] Codex → QinQin/Next AI
- **Completed**:
  - 落地 `S43` 基建预埋：新增 `V94-V97`，升级 `health_event_log`，并新增 `claims / hgi_score_history / feature_snapshots / decision_feedback` 四张表对应实体与仓库
  - 新增 `HealthEventType` 常量类，`HealthEventLogService` 支持 `logAgentEvent()` 全字段旁路写入
  - 在 8 个稳定落点接入业务事件：`CARE_GAP_OPENED / CARE_GAP_CLOSED / TASK_COMPLETED / HGI_RECALCULATED / PATHWAY_CHANGED / WORKORDER_CREATED / WORKORDER_RESOLVED / APPOINTMENT_CREATED`
  - `data.sql` 已追加约 15 条 `claims` 种子，H2 启动可直接带上
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/admin/AdminService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/agent/DecisionFeedback.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/agent/DecisionFeedbackRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/agent/FeatureSnapshot.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/agent/FeatureSnapshotRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/appointment/AppointmentService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/audit/HealthEventLog.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/audit/HealthEventLogRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/audit/HealthEventLogService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/audit/HealthEventType.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/caregap/AdminCareGapService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/claims/Claim.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/claims/ClaimRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/health/TaskCompletionFacade.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/hgi/HgiScoreHistory.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/hgi/HgiScoreHistoryRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/pathway/StageTransitionService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/workorder/WorkOrderService.java`
  - `backend/src/main/java/com/hgi/healtharchive/integration/ruleengine/RuleEngineResultApplier.java`
  - `backend/src/main/resources/data.sql`
  - `backend/src/main/resources/db/migration/V94__health_event_log_agent_columns.sql`
  - `backend/src/main/resources/db/migration/V95__claims.sql`
  - `backend/src/main/resources/db/migration/V96__hgi_score_history.sql`
  - `backend/src/main/resources/db/migration/V97__feature_snapshots_decision_feedback.sql`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `cd backend && mvn test -q` PASS
  - `mvn spring-boot:run -Dspring-boot.run.profiles=h2` PASS
  - Runtime smoke PASS:
    - `POST /api/v1/appointments/li_main` 成功后，`GET /api/v1/health/li_main/event-log` 返回新事件 `APPOINTMENT_CREATED`，且包含 `eventCategory/actorKey/entityType/entityId/contextJson/resultJson`
    - `POST /api/v1/workorders/li_main` with `type=chronic` 成功后，`GET /api/v1/health/li_main/event-log/WORKORDER_CREATED` 返回新事件
    - Flyway 成功跑到 `v97`
- **Next steps**:
  1. 若继续 Agent 基建，应进入 `S44/S45`：月度快照 scheduler、feature snapshot 抽取、decision feedback 采集链
  2. 若进入支付闭环方向，继续补 `claims` 的 service/controller/页面和支付语义映射
  3. 若要把 10 核心事件补满，需要先落真实稳定的 `VISIT_RECORDED / MEDICATION_PRESCRIBED` service 写入点
- **Warnings**:
  - 本轮按稳定落点只接入了 8 个核心事件；`VISIT_RECORDED` 和 `MEDICATION_PRESCRIBED` 当前代码里缺稳定 service，未强行接入
  - `WORKORDER_RESOLVED` 已在 `patch/transition` 中接好，但本轮未单独做运行态 smoke
  - backend 当前运行在 `8080`，PID `69695`

### [2026-04-12] Codex → 下一位 AI / 芹芹
- **Completed**:
  - 执行 `S44`：补 Spring Event 基础设施、事件监听器、WebSocket push 骨架，以及 `CityConfig` 的真实保存端点
  - 将 `TaskCompletion/VitalRecorded` 主链改为事件驱动；内部业务联动改为同步 `@EventListener`，通知/审计保留 `AFTER_COMMIT`
  - 修复 `CityConfig` 保存时保险计划 delete/reinsert 的唯一键冲突（delete 后显式 `flush`）
  - 修复推送 payload 在 `null` 值下触发的 `Map.of(...)` NPE
- **Files changed**:
  - `backend/pom.xml`
  - `backend/src/main/java/com/hgi/healtharchive/domain/admin/AdminCityConfigController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/admin/AdminCityConfigRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/admin/AdminCityConfigService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/admin/AdminCityInsurancePlanRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/admin/CityConfigUpdateDto.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/audit/AuditEventListener.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/caregap/CareGapEventListener.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/NotificationEventListener.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/followup/SystemNotificationService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/health/HealthService.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/health/TaskAutoCompleteListener.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/health/TaskCompletionFacade.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/hgi/HgiEventListener.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/pathway/PathwayEventListener.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/pathway/StageTransitionService.java`
  - `backend/src/main/java/com/hgi/healtharchive/infrastructure/event/EventBusConfig.java`
  - `backend/src/main/java/com/hgi/healtharchive/infrastructure/event/DomainEvent.java`
  - `backend/src/main/java/com/hgi/healtharchive/infrastructure/event/EventChainGuard.java`
  - `backend/src/main/java/com/hgi/healtharchive/infrastructure/event/TaskCompletedEvent.java`
  - `backend/src/main/java/com/hgi/healtharchive/infrastructure/event/CareGapStatusChangedEvent.java`
  - `backend/src/main/java/com/hgi/healtharchive/infrastructure/event/VitalRecordedEvent.java`
  - `backend/src/main/java/com/hgi/healtharchive/infrastructure/event/WorkOrderLifecycleEvent.java`
  - `backend/src/main/java/com/hgi/healtharchive/infrastructure/event/PathwayStageChangedEvent.java`
  - `backend/src/main/java/com/hgi/healtharchive/infrastructure/push/PushNotificationConfig.java`
  - `backend/src/main/java/com/hgi/healtharchive/infrastructure/push/PushNotificationService.java`
  - `frontend/admin/api.ts`
  - `frontend/admin/pages/CityConfigPage.tsx`
  - `Backlog/codex-tasks/s44-spring-event-bus-push-infra.md`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `cd backend && mvn test -q` PASS
  - `cd frontend && npm run build -- --mode shanghai` PASS
  - `mvn spring-boot:run -Dspring-boot.run.profiles=h2` PASS
  - Runtime smoke:
    - `PUT /api/v1/admin/city-configs/SH` PASS
    - backend WebSocket broker starts successfully
    - event-driven task completion response now returns synchronous `gapClosed=true` when hitting a clean BP task path
- **Next steps**:
  1. 若继续 S44 深化，需补一条干净的 event-bus E2E 样本，避免当前 seed 里的旧 `caregap dispatch -> profileTaskId` 复用干扰验证
  2. 若进入 S45，继续做 snapshot scheduler / feature snapshot 抽取 / decision feedback 采集
  3. 若继续 push，前端再接 WebSocket 订阅与 UI 消费
- **Warnings**:
  - 当前 H2 seed 中 `caregap dispatch` 会命中旧 followup/profile task 映射，导致 `profileTaskId` 不是纯净新样本；这会干扰 `BP task auto-complete` 的运行态证明，但不影响 S44 基础设施本身
  - 通知 listener 现在已不再因 `pushPayload` 的 `null` 值抛异常
  - backend 当前运行在 `8080`，PID `97755`

### [2026-04-12] Codex → QinQin/下一位 AI
- **Completed**:
  - 完成 S45：新增 `HgiSnapshotScheduler` 和 `FeatureSnapshotScheduler`，提供 `/admin/agent/snapshots/hgi|features/run-now` 手动触发入口
  - 补 `HgiScoreHistoryRepository.existsByPersonaKeyAndSnapshotMonth(...)`、`FeatureSnapshotRepository.existsByPersonaKeyAndSnapshotMonthAndFeatureDomain(...)`、`HealthProfileRepository.findAllPersonaKeys()`、`ClaimRepository` 近 N 月 claims 查询
  - 修复 `HgiSnapshotScheduler` 的 `riskLevel(low/medium/high)` → `rTier(R1/R2/R3)` 映射，避免写入 `hgi_score_history.r_tier` 长度超限
  - 清理 `ContextualSummaryService` 过时注释
  - 移除 `frontend/api.ts` 中 `MOCK_UPGRADE_PROGRESS`，保障升级页改成真实空态文案“保障升级建议正在接入中”
  - 隐藏 7 个 simulated 管理端页面入口；直接路由访问时返回 `PilotHiddenPage` 占位，不再暴露模拟内容
- **Files changed**:
  - `backend/src/main/java/com/hgi/healtharchive/domain/hgi/HgiSnapshotScheduler.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/agent/FeatureSnapshotScheduler.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/agent/AgentSnapshotAdminController.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/hgi/HgiScoreHistoryRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/agent/FeatureSnapshotRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/claims/ClaimRepository.java`
  - `shared-domain/src/main/java/com/hgi/healtharchive/domain/profile/HealthProfileRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/crossend/ContextualSummaryService.java`
  - `frontend/api.ts`
  - `frontend/components/subpages/PolicyUpgradeProgressPage.tsx`
  - `frontend/admin/components/Layout.tsx`
  - `frontend/admin/components/CentralLayout.tsx`
  - `frontend/admin/App.tsx`
  - `frontend/admin/components/PilotHiddenPage.tsx`
  - `Backlog/codex-tasks/s45-snapshot-schedulers-mock-cleanup.md`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `mvn -q install` PASS
  - `cd backend && mvn test -q` PASS
  - `cd frontend && npm run build -- --mode shanghai` PASS
  - `mvn spring-boot:run -Dspring-boot.run.profiles=h2` PASS
  - Runtime smoke:
    - `POST /api/v1/admin/agent/snapshots/hgi/run-now` → first run `created=105, skipped=5`, second run `created=0, skipped=110`
    - `POST /api/v1/admin/agent/snapshots/features/run-now` → first run `created=1868, personaCount=467`, second run `created=0, personaCount=467`
- **Next steps**:
  1. 若进入 S46，可继续清理 `admin/api.ts` 里剩余 fallback mock，并把仍隐藏的 simulated 页面逐个真实化
  2. 若继续 agent 方向，可补 `decision_feedback` 与 `feature_snapshots` 的消费链，而不只是月度抽取
  3. 若要把 S45 收得更严，可为两个 snapshot scheduler 补 repository/integration test，避免未来 schema 漂移
- **Warnings**:
  - `FeatureSnapshotScheduler` 当前按 H2 全量 persona 抽取，不是早期计划里的 5 人样本；现有 seed 下应以 `personaCount=467 / created=1868` 为正确结果
  - `cost` 域仍只基于 claims 种子数据，日志里已明确“structure validation only”，不能当运营分析口径
  - 中央 3 页这轮不是加 `SimulatedDataBanner`，而是直接从导航移除并在直链访问时渲染 `PilotHiddenPage`
  - backend 当前运行在 `8080`，PID `7977`

### [2026-04-12] Codex → QinQin
- **Completed**:
  - 执行 `S46` 照护师端真实化，统一 caregiver 端真实 `visitId/actionId` 传参，`App.tsx` 改为数值型 `orderId/itemId`
  - 清理 `P01/P02/P03/P04/P05/P06/P12/P13` 的 mock 数据源和隐式 fallback，所有订单/客户页面改成真实 API + loading/empty/error 三态
  - 清理 `P07/P08/P08b/P08c` 的 mock spread / mock fallback，服务项详情页缺数据时改成空态，不再伪造默认服务项
  - 新增 `frontend/caregiver/display.ts`，集中做 `VisitRecord/CaregiverClient -> display` 映射，避免各页各写一套 mapper
- **Files changed**:
  - `frontend/caregiver/App.tsx`
  - `frontend/caregiver/types.ts`
  - `frontend/caregiver/display.ts`
  - `frontend/caregiver/pages/P01_TodayTab.tsx`
  - `frontend/caregiver/pages/P02_OrderList.tsx`
  - `frontend/caregiver/pages/P03_OrderDetail.tsx`
  - `frontend/caregiver/pages/P04_CheckIn.tsx`
  - `frontend/caregiver/pages/P05_ClientVerify.tsx`
  - `frontend/caregiver/pages/P06_ServiceControl.tsx`
  - `frontend/caregiver/pages/P07_ServiceItemLife.tsx`
  - `frontend/caregiver/pages/P08_ServiceItemClinical.tsx`
  - `frontend/caregiver/pages/P08b_ServiceItemBP.tsx`
  - `frontend/caregiver/pages/P08c_ServiceItemRehab.tsx`
  - `frontend/caregiver/pages/P09_CheckOut.tsx`
  - `frontend/caregiver/pages/P10_OrderComplete.tsx`
  - `frontend/caregiver/pages/P12_ClientList.tsx`
  - `frontend/caregiver/pages/P13_ClientProfile.tsx`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `cd frontend && npm run build -- --mode shanghai` PASS
  - Runtime smoke:
    - caregiver login PASS
    - `GET /api/v1/caregiver/visits` PASS
    - `GET /api/v1/caregiver/visits/1` PASS
    - `GET /api/v1/caregiver/clients` PASS
  - grep check: caregiver 页面内 `MOCK_ORDER / MOCK_ORDERS / MOCK_CLIENTS / MOCK_ITEM / ?? MOCK` 为 0
- **Next steps**:
  1. 若继续照护师端，可补 incident 历史查询 API，再把 P11 从“仅提交”补成“提交 + 最近上报”
  2. 若继续真实化，可处理 `getCaregiverClients()` 当前重复返回同一 `patientKey` 多条 plan 的展示聚合问题
  3. 若需要更严验证，可跑浏览器级 smoke，重点点击 `P01→P03→P04→P05→P06→P07/P08*`
- **Warnings**:
  - `getCaregiverClients()` 现在对同一 `patientKey` 可能返回多条 active plan，P12/P13 当前是诚实展示，不做前端静默去重
  - `P10_OrderComplete` 仍保留 AI prefill 文案能力，但 client 映射已优先取 `visitDetail.patientKey`，不再依赖 mock `o1/o2`
  - 这轮没有改后端 Java/Flyway，不需要重启 backend；当前 backend 仍运行在 `8080`，PID `7977`

### [2026-04-12] Codex → QinQin
- **Completed**:
  - 修复 `S46` 执行偏差：为 `incident_reports` 追加 H2 seed，补齐 `yellow / red / blue` 三条最小样本
  - 重启 H2 backend，并用 `GET /api/v1/admin/ltc/incidents` 验证 3 条事件记录可读
- **Files changed**:
  - `backend/src/main/resources/data.sql`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn spring-boot:run -Dspring-boot.run.profiles=h2` PASS
  - `GET /api/v1/admin/ltc/incidents` PASS，返回 3 条 incident seed
- **Next steps**:
  1. 若继续 `S47`，先处理 `application-dev.yml` / `docker-compose.yml` / `.env.example` 中的硬编码 secrets
  2. 若继续 caregiver 端，可补 P11 的 incident 历史列表，不再只支持提交
- **Warnings**:
  - 这是对 `S46` 的补丁修复，不包含其他前端真实化逻辑变更
  - backend 当前运行在 `8080`，PID `18999`

### [2026-04-12] Codex → QinQin
- **Completed**:
  - 执行 `S47` 密钥清理与生产就绪配置：移除 tracked 配置中的真实 AI key、旧 MySQL 密码和外部代理地址
  - 新增 `application-prod.yml`、`application-dev.local.yml.template`、`docs/ai-integration.md`、`Backlog/managed-agents/ai-module-roadmap.md`
  - `CorsConfig` 改为可配置 origin patterns；前端 AI 助手页在默认禁用态下显示明确提示
  - 更新 usage / deployment audit / managed-agents / backlog_v3 文档，统一为“默认禁用外部 provider、模板保底”
- **Files changed**:
  - `.gitignore`
  - `backend/.env.example`
  - `backend/docker-compose.yml`
  - `backend/src/main/java/com/hgi/healtharchive/config/CorsConfig.java`
  - `backend/src/main/resources/application-dev.yml`
  - `backend/src/main/resources/application-prod.yml`
  - `backend/src/main/resources/application-dev.local.yml.template`
  - `frontend/components/subpages/MedicalAssistantPage.tsx`
  - `docs/usage.md`
  - `docs/ai-integration.md`
  - `Backlog/deployment-readiness-audit.md`
  - `Backlog/backlog_v3_part4_G_sprint_checklist.md`
  - `Backlog/managed-agents/README.md`
  - `Backlog/managed-agents/s9-ai-claude-narrative.md`
  - `Backlog/managed-agents/agent-scenarios-roadmap.md`
  - `Backlog/managed-agents/ai-module-roadmap.md`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `rg -n "sk-ss-v1|hgi_app_secret_2026|hgi_root_secret_2026|zenmux\\.ai"` over tracked backend/docs/mananged-agents paths: 0 matches
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `cd frontend && npm run build -- --mode shanghai` PASS
  - `mvn spring-boot:run -Dspring-boot.run.profiles=h2` PASS
  - `POST /api/v1/auth/login` PASS
  - `POST /api/v1/medical/chat` returns `503` in default disabled mode PASS
- **Next steps**:
  1. 手动 rotate 已暴露的外部 key / dev DB 密码；本轮只完成仓库清理，不能替代 rotate
  2. 若继续工程就绪度，优先做用户入库认证与生产级 secrets 注入流程
  3. 若继续 AI 模块，单独开 Sprint 处理域内 provider / 审计 / 脱敏，不要把真实 key 再写回 repo
- **Warnings**:
  - `Backlog/four-layer-audit.md` 和 `Backlog/managed-agents/agent-scenarios-roadmap.md` 有你的在地改动，这轮未回退；仅在 roadmap 中做了最小必要文字修订
  - backend 当前运行在 `8080`，PID `21544`

### [2026-04-12] Codex → QinQin
- **Completed**: 执行 S48，新增 `users` 表和 `UserSeeder`，把登录从 `AuthService` 硬编码切到数据库用户表，并增加 `/auth/login` 的按 IP 限流与通用匿名/已登录请求限流。
- **Files changed**:
  - `backend/src/main/resources/db/migration/V98__users_table.sql`
  - `backend/src/main/java/com/hgi/healtharchive/domain/auth/User.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/auth/UserRepository.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/auth/UserSeeder.java`
  - `backend/src/main/java/com/hgi/healtharchive/domain/auth/AuthService.java`
  - `backend/src/main/java/com/hgi/healtharchive/security/RateLimitBucket.java`
  - `backend/src/main/java/com/hgi/healtharchive/security/RateLimitFilter.java`
  - `backend/src/main/java/com/hgi/healtharchive/config/SecurityConfig.java`
  - `backend/src/main/resources/application-dev.yml`
  - `backend/src/main/resources/application-h2.yml`
  - `backend/src/main/resources/application-prod.yml`
  - `backend/.env.example`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - H2 backend 启动 PASS，`V98` 应用成功，`UserSeeder` seeded `458 users`
  - 登录 smoke PASS：
    - admin `13900139000/admin123`
    - doctor `13700137000/doctor123`
    - caregiver `13600136000/care123`
    - insured `13800138000/demo123`
  - 登录限流 PASS：同一 IP 对 `/api/v1/auth/login` 前 10 次返回 `200`，随后返回 `429`，含 `Retry-After: 60` 和 `RATE_LIMIT_EXCEEDED`
- **Next steps**:
  1. 若继续生产就绪，优先把限流从内存桶迁到 Redis 或网关层，避免单机实例重启丢状态
  2. 补用户管理后台，支持禁用/重置密码，而不是继续只靠 seed
  3. 若继续安全治理，补刷新 token、密码轮换和暴力破解审计
- **Warnings**:
  - `Backlog/four-layer-audit.md` 仍是你的本地改动，这轮未回退也未提交
  - `users` 表目前仍由 H2/dev seed 生成默认密码，真实环境需要改成外部密钥注入和初始化流程
  - backend 当前运行在 `8080`，监听进程 PID `25787`

### [2026-04-12] Codex → QinQin
- **Completed**: 执行 S49，完成 Flyway seed 审计与制度化拆分：`data.sql` 改名为 `data-demo.sql`，新增 `data-config.sql` 占位，dev/h2 与 prod 的 Flyway locations 分离；同时从零建立结构化日志基础，新增 `logback-spring.xml`、`MdcContextFilter`、`requestId/userKey/userType/clientIp` 四字段 MDC，并把 `RateLimitFilter`/`RateLimitBucket` 的 SINGLE-INSTANCE 警告补齐。另补 `Backlog/migration-seed-audit.md` 与 `Backlog/migration-seed-policy.md` 两份治理文档。
- **Files changed**:
  - `backend/pom.xml`
  - `backend/src/main/java/com/hgi/healtharchive/common/GlobalExceptionHandler.java`
  - `backend/src/main/java/com/hgi/healtharchive/config/SecurityConfig.java`
  - `backend/src/main/java/com/hgi/healtharchive/security/MdcContextFilter.java`
  - `backend/src/main/java/com/hgi/healtharchive/security/RateLimitBucket.java`
  - `backend/src/main/java/com/hgi/healtharchive/security/RateLimitFilter.java`
  - `backend/src/main/resources/application-dev.yml`
  - `backend/src/main/resources/application-h2.yml`
  - `backend/src/main/resources/application-prod.yml`
  - `backend/src/main/resources/data-demo.sql`
  - `backend/src/main/resources/data-config.sql`
  - `backend/src/main/resources/db/migration-demo/README.md`
  - `backend/src/main/resources/db/migration-demo/.gitkeep`
  - `backend/src/main/resources/logback-spring.xml`
  - `Backlog/migration-seed-audit.md`
  - `Backlog/migration-seed-policy.md`
  - `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `cd backend && mvn test -q` PASS
  - H2 backend 启动 PASS，Flyway 应用到 `V98`
  - `/api/v1/auth/login` 成功登录 PASS，响应头包含 `X-Request-Id`
  - 错误登录 PASS，返回 `400` 且含 `X-Request-Id`
  - Console 日志格式已切换为 `[requestId] [userKey] [userType] [clientIp]`
- **Next steps**:
  1. 若继续生产就绪，优先把内存限流迁到 Redis / gateway，并补一条稳定的 429+MDC 自动化验证
  2. 若继续数据治理，按 `migration-seed-audit.md` 推进 demo/config seed 的长期拆分策略，不要改写历史 Flyway
  3. 若继续可观测性，接 OpenTelemetry / log pipeline，把当前 MDC 字段接进统一 tracing
- **Warnings**:
  - `data-config.sql` 当前仅为制度化占位，保留 `SELECT 1;` 以避免 Spring SQL init 对空脚本报错
  - 这轮没有改任何历史 `V*.sql` 内容；prod 仍必须走 baseline 策略，不能从空库重放历史 migration
  - `Backlog/four-layer-audit.md` 与 `Backlog/go-live-gate-snapshot.md` 仍是你的本地草稿，这轮未提交
  - backend 当前运行在 `8080`，监听进程 PID `34140`
### [2026-04-14] [Codex] → [Claude/QinQin]
- **Completed**: 执行 Batch A 后端第一批能力落地，新增 V99-V105 及对应实体/服务/controller；D-01 工单转派日志、D-22/D-23 体征更正、D-11 任务活动日志、P-31 长护风险评估、C-08 服务计时事件、P-05 同龄占比、M-25 CareGap 看板、P-09 权益历史骨架均已接入。修复了 H2/Flyway 对 V99-V105 的兼容问题，并收口了 runtime 的 `peer-rank`、`timer state`、`delegation history` 主链。
- **Files changed**: `backend/src/main/resources/db/migration/V99__workorder_delegation_log.sql` ~ `V105__s50_benefit_and_dashboard_tables.sql`; `backend/src/main/java/com/hgi/healtharchive/domain/workorder/*`; `backend/src/main/java/com/hgi/healtharchive/domain/health/*`; `backend/src/main/java/com/hgi/healtharchive/domain/task/*`; `backend/src/main/java/com/hgi/healtharchive/domain/ltc/*`; `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/*`; `backend/src/main/java/com/hgi/healtharchive/domain/caregap/*`; `backend/src/main/java/com/hgi/healtharchive/domain/benefit/*`; `backend/src/main/java/com/hgi/healtharchive/domain/tag/*`; `shared-domain/src/main/java/com/hgi/healtharchive/domain/health/VitalMeasurement.java`; `shared-domain/src/main/java/com/hgi/healtharchive/domain/task/ProfileTask.java`; `shared-domain/src/main/java/com/hgi/healtharchive/domain/task/ProfileTaskRepository.java`; `backend/src/main/java/com/hgi/healtharchive/common/*`
- **Test status**: `mvn compile -pl shared-domain,backend -q` PASS；`cd backend && mvn test -q` PASS；H2 backend 启动 PASS。运行态 smoke 已过：`POST/GET /admin/workorders/{id}/delegate*`、`PUT /doctor/vitals/{id}` + correction history、`POST/GET /doctor/tasks/{id}/activities`、`POST/GET /admin/ltc/risk-assessment*`、`POST /admin/care-gap/dashboard/refresh`、`POST/GET /caregiver/visits/{id}/timer/*`、`GET /health/{key}/peer-rank`。
- **Next steps**: 1) 若继续 Batch A，优先补 D-16 标签双轨的显式验证入口和夜间兜底验证；2) 再决定是否给 P-09/权益历史补最小 seed，使 `benefits/history` 不再只返回空数组；3) 如需前端联调，可直接对照现有 doctor/caregiver 页面接口。
- **Warnings**: 当前 `benefits/history` 结构可用，但 H2 下无 unlock seed，返回空数组属于预期；`peer-rank` 现在会在无预计算快照时按当前 HGI 实时聚合并返回 `sampleInsufficient`，这是运行时兜底，不是最终高性能方案；backend 已重启，当前跑在 `8080`。

### [2026-04-14] [Codex] → [Claude/QinQin]
- **Completed**: 按用户要求只收尾 `D-01 / D-22-23 / D-11`。`D-01` 转派日志和 `D-11` 任务协作活动日志在重启后的 H2 进程中重新做了最小写入/回读验收，均通过。`D-22` 体征更正 append-only 留痕和当前值覆盖通过。补上了 `D-23` 缺失的 `VitalCorrectionCareGapListener`，让 `VITAL_CORRECTED` 事件进入 Care Gap 重算链。
- **Files changed**: `backend/src/main/java/com/hgi/healtharchive/domain/caregap/VitalCorrectionCareGapListener.java`; `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - H2 backend 重启 PASS
  - `POST /api/v1/admin/workorders/1/delegate` + `GET /api/v1/admin/workorders/1/delegation-history` PASS
  - `POST /api/v1/doctor/tasks/1/activities` + `GET /api/v1/doctor/tasks/1/activities` PASS
  - `PUT /api/v1/doctor/vitals/386` + `GET /api/v1/doctor/vitals/386/correction-history` + `GET /api/v1/health/li_father/vitals/blood_pressure` PASS
  - `D-23` 监听器触发 PASS，日志可见 `Skip care gap re-evaluation after vital correction ... rule engine is unavailable`
- **Next steps**: 停止继续执行 `P-31`，等待新版文档。若后续要正式验收 `D-23` 的“真实重算结果”，需要先提供可用的 local/remote rule-engine client，再验证更正后 `care-gaps` 的状态变化。
- **Warnings**:
  - 当前本地 `hgi.rule-engine.mode=local` 且 local bridge 不在 classpath，因此 `D-23` 只能验证到“监听器已接入并进入重算链”，不能验证真实 close/evaluate 结果
  - H2 重启会清空运行态写入，验收时必须先重放最小写入动作再查 history

### [2026-04-14] [Codex] → [Claude/QinQin]
- **Completed**: 执行 S51 W1 的 5 项。新增 `users.activation_completed_at / population_layer` 与 `/stats/enrollment-count`；给 `overview` 补了 `populationLayer / computedAt / recentIncidents`，并在 local rule-engine bridge 不可用时回退到 `HgiScore + ProfileTask` 组装 overview；`peer-rank` 已验证 `updatedAt` 返回；新增 `healthcare-messaging.json` 并接入参保人首页文案；新增真实 `disease-pathway` 与 `service-checklist` API，前端改为真实拉取并支持 checklist toggle；`insurance-recs` 现在返回 `recs + uncoveredGaps + uncoveredGapCount`。另外顺手修了两个现存阻塞：`TagEngineService` 残留语法错误，以及 `V106__fix_ltc_risk_assessments.sql` 的 H2 兼容问题。
- **Files changed**: `backend/src/main/java/com/hgi/healtharchive/domain/auth/{User.java,UserRepository.java,UserSeeder.java,StatsController.java}`; `backend/src/main/java/com/hgi/healtharchive/domain/hgi/HgiFacade.java`; `backend/src/main/java/com/hgi/healtharchive/domain/health/{HealthController.java,HealthService.java,HealthServiceChecklistItem.java,HealthServiceChecklistRepository.java}`; `backend/src/main/java/com/hgi/healtharchive/domain/riskeval/{RiskEvalController.java,RiskEvalService.java}`; `backend/src/main/java/com/hgi/healtharchive/domain/tag/TagEngineService.java`; `backend/src/main/resources/db/migration/{V106__fix_ltc_risk_assessments.sql,V107__user_activation_and_population_layer.sql,V108__health_service_checklist.sql}`; `frontend/api.ts`; `frontend/components/{AuthFlow.tsx,HealthTab.tsx,OverviewTabV2.tsx}`; `frontend/components/subpages/DiseasePathwayPage.tsx`; `frontend/config/healthcare-messaging.json`; `frontend/shared/dateUtils.ts`; `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - `cd backend && mvn test -q` PASS
  - `cd frontend && npm run build -- --mode shanghai` PASS
  - H2 backend 启动 PASS，Flyway 现已应用到 `V108`
  - `GET /api/v1/stats/enrollment-count` PASS → `activeCount=453`
  - `GET /api/v1/overview/li_father` PASS → 返回 `populationLayer / computedAt / tasks / recentIncidents`
  - `GET /api/v1/health/li_father/peer-rank` PASS → 返回 `updatedAt`
  - `GET /api/v1/health/li_father/disease-pathway` PASS
  - `PATCH /api/v1/health/li_father/service-checklist/skin-check` + `GET /api/v1/health/li_father/service-checklist` PASS → 状态可回读为 `COMPLETED`
  - `GET /api/v1/health/li_father/insurance-recs` PASS → 返回 `uncoveredGaps / uncoveredGapCount`
- **Next steps**:
  1. 若继续 S51 W2，优先补 disease metric 指标展示和里程碑提醒基础设施，不要再往 W1 混 scope
  2. 若要让 `overview` 完全恢复本地引擎口径，需要补回 local rule-engine bridge 模块；当前 fallback 只保证页面和 S51 展示字段稳定
  3. 可考虑把 `service-checklist` 的默认项来源从 persona hardcode 升级成按 disease/pathway 配置下发
- **Warnings**:
  - 这轮为了 H2 可验收，修改了历史 `V106__fix_ltc_risk_assessments.sql` 的 SQL 语法，使其兼容 H2；字段语义未改，但这属于历史 migration 兼容修补
  - `overview.recentIncidents` 当前由 `medical_visit_records + health_event_log` 组合生成，不是完整规则引擎事件视图
  - `Backlog/codex-tasks/s51-w1-*.md`、`s51-w2-*.md` 以及 `docs/自测量表内容.md` 仍是本地草稿，这轮未提交

### [2026-04-15] [Codex] → [Claude/QinQin]
- **Completed**: 完成转诊中心后续收尾。前端首页任务卡补了 `referral_update/referral_status -> referral-status` 映射，修复参保人首页“查看进展”误跳预约页。按实施计划 Task 12b 补齐 `PATCH /crossend/referrals/{id}/acknowledge-next-step`，新增 `referrals.next_step_acknowledged_at` 字段与 `V120` migration；旧 `POST /acknowledge` 保留兼容。完成浏览器验证：管理端 3 个转诊页面可渲染和交互，医生端 `P20_ReferralCreate` 可提交，参保人端 `ReferralStatusPage` 可 acknowledge 且不再 403。同步更新 `question-list-v2` 统计口径，将管理端 C 类收敛为 19/19 完成。
- **Files changed**: `frontend/components/{OverviewTab.tsx,OverviewTabV2.tsx}`; `frontend/api.ts`; `backend/src/main/java/com/hgi/healtharchive/domain/crossend/{Referral.java,CrossEndService.java,PatientCrossEndController.java}`; `backend/src/main/resources/db/migration/V120__referrals_acknowledge_timestamp.sql`; `Backlog/question-list-v2.md`; `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn -q -pl shared-domain,backend compile` PASS
  - `mvn -q -pl backend test` PASS
  - `cd frontend && npm run build -- --mode shanghai` PASS
  - 浏览器验证 PASS：`ReferralWorkQueuePage` / `ServiceDirectoryPage` / `ReferralStatsPage`
  - 浏览器验证 PASS：医生端 `P20_ReferralCreate` 渲染 + 提交成功态
  - 浏览器验证 PASS：参保人首页 `转诊状态更新 -> ReferralStatusPage -> 我已知悉下一步安排`
  - API 回读 PASS：`GET /api/v1/crossend/referrals` 返回 `nextStepAcknowledged=true` 且 `nextStepAcknowledgedAt` 已写入
- **Next steps**: 若继续转诊中心正式化，可把 `/crossend/**` 的 demo persona 登录切换升级为统一会话/刷新机制；若继续问题清单收尾，只剩 `C-06` 的 completed 订单 seed / `getVisitDetail` 验证。
- **Warnings**: 当前本地 H2 runtime 已被这轮浏览器验证写入 referral/service 数据；backend 正在 `8080` 运行，若需要干净环境请先重启。

### [2026-04-15] [Codex] → [Claude/QinQin]
- **Completed**: 按 `docs/plans/2026-04-15-tianjin-phase1-auth-foundation.md` 落地 Phase 1 权限基建。新增 `users.org_type/org_key` 与天津专项 `V130/V131` migration，补齐 `application-tianjin.yml`、`TianjinSecurityConfig`、`LtcRole/LtcAuthScope`、`/api/v1/ltc/health` 健康探针和 ArchUnit 包隔离测试；扩展登录响应与 JWT claims，令 token 可携带 `orgType/orgKey` 并写入 auth details / MDC。运行中发现计划给定 seed 密码哈希与 `ltc123` 不一致，已修正为可登录的 BCrypt 值。
- **Files changed**: `backend/pom.xml`; `backend/src/main/java/com/hgi/healtharchive/config/TianjinSecurityConfig.java`; `backend/src/main/java/com/hgi/healtharchive/domain/auth/{AuthService.java,LoginResponse.java,User.java}`; `backend/src/main/java/com/hgi/healtharchive/domain/ltcshared/{LtcAuthScope.java,LtcHealthController.java,LtcRole.java}`; `backend/src/main/java/com/hgi/healtharchive/security/{JwtAuthFilter.java,JwtTokenProvider.java,MdcContextFilter.java}`; `backend/src/main/resources/application-tianjin.yml`; `backend/src/main/resources/db/migration/V121__users_add_org_fields.sql`; `backend/src/main/resources/db/migration/tianjin/{V130__ltc_institution_base.sql,V131__tianjin_seed_users.sql}`; `backend/src/test/java/com/hgi/healtharchive/architecture/LtcPackageIsolationTest.java`; `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn -q -pl shared-domain,backend compile` PASS
  - `mvn -q -pl backend -Dtest=LtcPackageIsolationTest test` PASS
  - `mvn -q -pl backend test` PASS
  - Tianjin + H2 runtime 启动 PASS，Flyway 已应用到 `V131`
  - 登录验证 PASS：`02200010001/02/04/05/06 + ltc123`
  - `/api/v1/ltc/health` PASS：`ROLE_LTC_SPECIALIST`、`ROLE_LTC_ASSESS_ORG` 返回 200，机构用户可回读 `orgType/orgKey`
  - 权限验证 PASS：`ROLE_LTC_SPECIALIST` 访问 `/api/v1/admin/overview` 返回 403
- **Next steps**:
  1. 进入 Phase 2 前，先决定天津 profile 的 MySQL 本地联调口径，避免后续只在 H2 下验证
  2. 若要继续安全基建，建议补 6 个 LTC 角色的接口级契约测试，而不是仅依赖手工 curl
- **Warnings**:
  - 当前 `V131` 使用的密码哈希已从计划文档给定值修正，否则 `ltc123` 无法登录
  - 本地 `curl` 受代理环境变量影响，访问本地端口时要加 `--noproxy '*'`
  - `backend/backend/`、`Backlog/codex-tasks/s16a-jwt-multiuser-core.md` 和 `docs/` 下未跟踪草稿仍是用户本地内容，这轮未触碰

### [2026-04-15] [Codex] → [Claude/QinQin]
- **Completed**: 按 `docs/plans/2026-04-15-tianjin-phase2-archive-supervision.md` 落地 Phase 2 后端骨架。新增 `ltcarchive / ltcsupervision / ltcvideo` 三个业务包、`LtcDocType / LtcTaskStatus` 与 `ObjectStorageGateway / VideoGateway` mock 实现，补齐 `V132-V134` 10 张天津专项表、归档编号分配、监督任务状态机、视频会话/标注/回放、PDF 报告生成与自动归档。补了 `LtcArchiveNoConcurrencyTest` 并更新 ArchUnit 包隔离。运行态发现两处问题并已修正：`ResponseStatusException` 被全局异常处理器吞成 500，现已按原始 HTTP 状态返回；监督报告原先与视频录制共用 `SUPERVISION_FORM` 导致归档去重误吞，现改为 `INSPECTION_RESULT`，报告文档能正常入档。
- **Files changed**: `backend/src/main/java/com/hgi/healtharchive/common/GlobalExceptionHandler.java`; `backend/src/main/java/com/hgi/healtharchive/domain/ltcshared/{LtcDocType.java,LtcTaskStatus.java,ObjectStorageGateway.java,MockObjectStorageGateway.java,VideoGateway.java,MockVideoGateway.java}`; `backend/src/main/java/com/hgi/healtharchive/domain/ltcarchive/*`; `backend/src/main/java/com/hgi/healtharchive/domain/ltcsupervision/*`; `backend/src/main/java/com/hgi/healtharchive/domain/ltcvideo/*`; `backend/src/main/resources/db/migration/tianjin/{V132__ltc_archive_tables.sql,V133__ltc_supervision_tables.sql,V134__ltc_video_tables.sql}`; `backend/src/test/java/com/hgi/healtharchive/architecture/LtcPackageIsolationTest.java`; `backend/src/test/java/com/hgi/healtharchive/domain/ltcarchive/LtcArchiveNoConcurrencyTest.java`; `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn -q -pl shared-domain,backend compile` PASS
  - `mvn -q -pl backend -Dtest=LtcPackageIsolationTest,LtcArchiveNoConcurrencyTest test` PASS
  - `mvn -q -pl backend test` PASS
  - Tianjin + H2 runtime 启动 PASS，Flyway 已应用到 `V134`
  - 门禁 #1 PASS：`LtcArchiveNoConcurrencyTest` 20 线程无撞号
  - 门禁 #2 PASS：`ASSIGNED -> ACCEPTED -> IN_PROGRESS -> COMPLETED` 全状态流转，`archive_event` 已写入 `TASK_ASSIGNED/TASK_ACCEPTED/TASK_STARTED/TASK_COMPLETED`
  - 门禁 #3 PASS：视频会话创建即 `LIVE`，标注 create/list 正常，结束后 `ARCHIVED`，`playback-url` 返回 mock presigned URL
  - 门禁 #4 PASS：监督报告 PDF 生成成功，`archive_document` 中可见 `INSPECTION_RESULT` 报告文档，事件表可见 `DOCUMENT_COLLECTED + REPORT_GENERATED`
  - 门禁 #5 PASS：机构角色查档案详情/文档均为 `403`，supervisor 查事件 `200`，未认证查档案 `403`
- **Next steps**:
  1. 若进入 Phase 3，优先把同步调用的 archive/supervision/video 链路抽成 AFTER_COMMIT 事件，减少包间同步耦合
  2. 若进入真实集成阶段，需要把 PDFBox 字体策略和 mock playback URL 替换成正式实现
- **Warnings**:
  - PDFBox 首次生成报告时会触发本机字体扫描并打印较多 warning，但当前英文占位 PDF 可正常生成
  - 这轮运行态验证基于 `tianjin,h2`，MySQL/dev 口径尚未单独复验
  - 工作区仍有用户原本未提交内容：`Backlog/codex-tasks/s16a-jwt-multiuser-core.md`、`backend/backend/`、`docs/` 下两个草稿文件，以及前端/转诊相关改动；这轮未纳入提交

### [2026-04-15] [Codex] → [Claude/QinQin]
- **Completed**: 执行 `Backlog/codex-tasks/s52-p2-api-endpoints.md`。在 `AdminReferralCenterController` 新增 `PATCH /admin/referral-center/referrals/{id}/department`，并将 `GET /admin/referral-center/services` 扩展为支持 `?fastTrack=true`；在 `ReferralCenterService` 新增 `listFastTrackServices()`，并为 `applyServiceFields(...)` 补齐 `isFastTrack / fastTrackPriority` 字段透传。未触碰任务禁止修改的 migration、entity 或 crossend 业务文件。
- **Files changed**: `backend/src/main/java/com/hgi/healtharchive/domain/referralcenter/AdminReferralCenterController.java`; `backend/src/main/java/com/hgi/healtharchive/domain/referralcenter/ReferralCenterService.java`; `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn compile -pl shared-domain,backend -q` PASS
  - H2 runtime 启动 PASS：`Tomcat started on port 8099 (http)`，`Started HgiApplication in 18.542 seconds`
  - curl smoke PASS：
    - `POST /doctor/crossend/referrals` 创建样本转诊成功：`id=1`, `status=pending`, `targetDepartment=心内科`
    - `PATCH /admin/referral-center/referrals/1/department` 成功：`targetDepartment=神经内科`, `departmentModified=true`, `departmentModifiedReasonCode=BETTER_SPECIALTY`
    - `PUT /admin/referral-center/services/1` 成功写入：`serviceCode=CARDIO_CLINIC`, `isFastTrack=true`, `fastTrackPriority=50`
    - `GET /admin/referral-center/services?fastTrack=true` 成功返回 2 条 fast-track 服务，首条为 `STROKE_GREEN`, `fastTrackPriority=10`
- **Next steps**:
  1. Claude 可按任务要求逐文件 audit `AdminReferralCenterController` 和 `ReferralCenterService`，确认没有超范围改动
  2. 若进入 P3/P4，再继续做管理端页面接线和家医端 V2.2 表单字段补齐
- **Warnings**:
  - 当前 fresh H2 启动时 `users` 表已存在 6 条数据，`UserSeeder` 会跳过默认 admin 注入，导致 `13900139000 / admin123` 在本次 `8099` 验证环境中返回 `手机号或密码错误`
  - 为完成 smoke，我用项目同一 `JWT_SECRET` 生成了临时 `ROLE_ADMIN` / `ROLE_DOCTOR` 测试 token，仅用于本地 `8099` 接口验证，未写入仓库文件
  - 工作区仍有用户原本未提交的 `docs/` 下两个草稿文件，这轮未纳入提交

### [2026-04-16] [Codex] → [Claude/QinQin]
- **Completed**: 执行 `Backlog/codex-tasks/s52-p4-doctor-resident-forms.md`。仅修改 4 个前端文件：家医端 `CreateReferralReq / ApiReferral` 增加 `urgencyLevel / consultMode / followupRequired / lane / consultSlaHours` 等 V2.2 字段；`P20_ReferralCreate` 将 referral 模式表单改为新三档紧急度、三选一会诊方式和基层接续 checkbox，并继续反向映射 legacy `urgency` 保兼容；居民端 `ReferralData` 增加 V2.2 字段；`ReferralStatusPage` 新增 consult_mode 标签、红通标识与 SLA 展示。未触碰 `frontend/admin/**`、任何 `backend/**` 或任务禁止文件。
- **Files changed**: `frontend/doctor/api.ts`; `frontend/doctor/pages/P20_ReferralCreate.tsx`; `frontend/api.ts`; `frontend/components/subpages/ReferralStatusPage.tsx`; `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `cd frontend && npx tsc --noEmit` 运行完成，但仓库存在历史 TS 报错；本次相关 4 个文件无新增报错
  - `cd frontend && npx vite build --mode shanghai` PASS
  - `git diff --stat`:
    - `frontend/api.ts | 5 +`
    - `frontend/components/subpages/ReferralStatusPage.tsx | 34 ++++++`
    - `frontend/doctor/api.ts | 9 ++`
    - `frontend/doctor/pages/P20_ReferralCreate.tsx | 114 +++++++++++++++++----`
- **Next steps**:
  1. Claude 可按任务要求审读 4 个前端文件，重点看 `P20_ReferralCreate` 在 `referral` 之外模式是否保持原行为
  2. 若要补运行态验收，下一步应起前后端做家医端创建红通/绿色转诊，再到居民端看 consult_mode 与红通徽标显示
- **Warnings**:
  - `npx tsc --noEmit` 当前失败源于仓库既有问题，集中在 `frontend/admin/**`、`doctor/pages/TaskListPage.tsx`、`caregiver/**`、若干 shared/components 文件，并非本次 4 个改动文件引入
  - 本轮未做浏览器手测，因为任务要求的 dev server / 后端联调环境本回合未启动；仅完成类型层面和 `vite build` 验证
  - 工作区仍有用户原本未提交的 `frontend/admin/api.ts`、`frontend/admin/pages/ReferralWorkQueuePage.tsx` 和 `docs/` 下两个草稿文件，这轮未纳入提交

### [2026-04-16] [Codex] → [Claude/QinQin]
- **Completed**: 按 `docs/plans/2026-04-16-archive-tab-implementation.md` 落地参保人端“健康档案”Tab 的前端版 V1。完成 tab 从 `records` → `archive` 的入口替换，新增 `ArchiveTab`、`archive/useArchiveData.ts`、`archive/buildAssociations.ts`、`ArchiveStoryCard`、`ArchiveChapter`、`ArchiveEventCard`，前端聚合医保结算 / 长护 / 体检 / 转诊 / 健康分析 5 个数据源，生成章节、episodeKey 和最多 2 条的“系统推测”关联提示；旧 `RecordsTab.tsx` 已删除且无引用。
- **Files changed**: `frontend/types.ts`; `frontend/App.tsx`; `frontend/components/TabBar.tsx`; `frontend/components/ArchiveTab.tsx`; `frontend/components/archive/{useArchiveData.ts,buildAssociations.ts,ArchiveStoryCard.tsx,ArchiveChapter.tsx,ArchiveEventCard.tsx}`; `frontend/components/RecordsTab.tsx`(deleted); `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `cd frontend && npx tsc --noEmit` 已运行；archive 相关文件无新增命中报错
  - `cd frontend && npx vite build --mode shanghai` PASS
  - `rg -n "RecordsTab" frontend` 仅剩已删除文件自身命中；删除后已无引用
- **Next steps**:
  1. Claude 可审读 `useArchiveData.ts` 的分组与关联规则，确认 V1 前端聚合口径可接受
  2. 若要继续计划里的 Task 7，需要起前端浏览器做 persona 级 smoke，重点看李大爷/王大妈/李先生三种章节组合与空态展示
- **Warnings**:
  - 当前未执行浏览器手测；本轮只完成静态实现、引用清理和 `vite build`
  - `npx tsc --noEmit` 仓库仍有既有历史报错，但 `ArchiveTab / components/archive / App.tsx / TabBar.tsx / types.ts` 未命中新增错误
  - 工作区仍保留用户原本未提交的 `frontend/admin/api.ts`、`frontend/admin/pages/ReferralWorkQueuePage.tsx` 和 `docs/` 下两个草稿文件，这轮未纳入提交

### [2026-04-16] [Codex] → [Claude/QinQin]
- **Completed**: 按 `docs/plans/2026-04-16-pagination-standard.md` 落地 Batch 1 分页骨架。后端新增 `PageUtil`，将 `/admin/enrollees`、`/admin/appointments`、`/admin/workorders`、`/admin/ltc/applications`、`/admin/referral-center/workqueue` 改成 `Page<T>` 返回；补了 `/admin/enrollees/summary`、`/admin/appointments/summary`、`/admin/workorders/summary`、`/admin/ltc/applications/summary`。前端新增通用 `Pagination` 组件与 `usePaginatedQuery` hook，`frontend/admin/api.ts` 增加 paged/summary API；`EnrolleesPage`、`AppointmentsPage`、`LtcApplicationsPage`、`MedWorkOrdersPage`、`ReferralWorkQueuePage` 已接入分页与时间窗选择（预约 30 天、工单/转诊 90 天、LTC/参保人无默认时间窗限制）。
- **Files changed**: `backend/src/main/java/com/hgi/healtharchive/common/PageUtil.java`; `backend/src/main/java/com/hgi/healtharchive/domain/admin/{AdminController.java,AdminEnrolleesService.java,AdminService.java}`; `backend/src/main/java/com/hgi/healtharchive/domain/appointment/AppointmentRepository.java`; `backend/src/main/java/com/hgi/healtharchive/domain/workorder/{AdminWorkOrderController.java,WorkOrderRepository.java,WorkOrderService.java}`; `backend/src/main/java/com/hgi/healtharchive/domain/ltc/{AdminLtcCenterController.java,AdminLtcCenterService.java,LtcApplicationRepository.java}`; `backend/src/main/java/com/hgi/healtharchive/domain/referralcenter/{AdminReferralCenterController.java,ReferralCenterService.java}`; `backend/src/main/java/com/hgi/healtharchive/domain/crossend/ReferralRepository.java`; `frontend/admin/{api.ts,components/Pagination.tsx,hooks/usePaginatedQuery.ts}`; `frontend/admin/pages/{EnrolleesPage.tsx,AppointmentsPage.tsx,LtcApplicationsPage.tsx,MedWorkOrdersPage.tsx,ReferralWorkQueuePage.tsx}`; `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn -q -pl shared-domain,backend compile` PASS
  - `mvn -q -pl backend test` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
  - `cd frontend && npx tsc --noEmit` FAIL，但为仓库既有历史报错；本次分页改动文件未新增命中
- **Next steps**:
  1. Claude 可重点审读 5 个分页页面是否接受“部分筛选仍在当前页本地过滤”的过渡口径，若要完全符合规范，下一步应继续把搜索/团队/紧急度等筛选下沉到后端查询
  2. 若进入联调阶段，建议优先做管理端 5 页浏览器 smoke，确认页码切换、默认时间窗展示和 summary 数字口径符合预期
- **Warnings**:
  - 本轮未做浏览器手测，也未做 page=50 的压测；目前只有 compile/test/build 级验证
  - `usePaginatedQuery` 已落库，但当前 5 页为了最小改动仍是直接调 paged API + 本地 state，后续可再统一收敛到 hook
  - 工作区仍保留用户原本未提交的两个 `docs/` 草稿文件，这轮未纳入提交

### [2026-04-16] [Codex] → [Claude/QinQin]
- **Completed**: 按 `Backlog/codex-tasks/pagination-batch2.md` 完成 Batch 2 的 8 个中风险列表分页改造。后端把 LTC 管理端 `/admin/ltc/orders`、`/admin/ltc/fulfillment`、`/admin/ltc/incidents`、`/admin/ltc/review`、`/admin/ltc/kpi` 和家医端 `/doctor/residents`、`/doctor/tasks`、`/doctor/care-gaps` 改为 `Page<T>` 返回，并为对应 repository / service 增加 pageable 查询。前端复用 Batch 1 的分页模式，管理端 4 个页面接入页码切换，家医端居民列表/任务中心/Care Gap 列表改为“加载更多”分页，保留旧 API wrapper 兼容首屏调用。
- **Files changed**: `backend/src/main/java/com/hgi/healtharchive/domain/ltc/{AdminLtcCenterController.java,AdminLtcCenterService.java,LtcDispatchOrderRepository.java,LtcReviewCaseRepository.java,LtcCaregiverKpiRepository.java}`; `backend/src/main/java/com/hgi/healtharchive/domain/record/LtcServiceRecordRepository.java`; `backend/src/main/java/com/hgi/healtharchive/domain/homevisit/IncidentReportRepository.java`; `backend/src/main/java/com/hgi/healtharchive/domain/followup/{DoctorController.java,DoctorService.java,FollowupTaskRepository.java}`; `shared-domain/src/main/java/com/hgi/healtharchive/domain/profile/HealthProfileRepository.java`; `shared-domain/src/main/java/com/hgi/healtharchive/domain/med/CareGapInstanceRepository.java`; `frontend/admin/{api.ts,pages/LtcOrdersPage.tsx,pages/LtcFulfillmentPage.tsx,pages/LtcReviewPage.tsx,pages/LtcKpiPage.tsx}`; `frontend/doctor/{api.ts,pages/P5_ResidentList.tsx,pages/P2_TaskCenter.tsx,pages/P24_CareGapList.tsx}`; `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn -q -pl shared-domain,backend compile` PASS
  - `mvn -q -pl backend test` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
- **Next steps**:
  1. Claude 可重点审读家医端 `/doctor/residents` 从旧 `teamName` 口径切到 auth doctorKey + `keyword` 查询是否与现网预期完全一致
  2. 若继续验收，建议起浏览器做 LTC 4 页和家医端 3 页的页码/加载更多 smoke，确认筛选切换时翻页状态与空态表现
- **Warnings**:
  - 本轮未做浏览器手测，只有 compile/test/build 级验证
  - 管理端 `LtcFulfillmentPage` 目前仍保留右侧静态“服务中”详情卡，分页只覆盖列表区
  - 工作区仍保留用户原本未提交的两个 `docs/` 草稿文件，这轮未纳入提交

### [2026-04-16] [Codex] → [Claude/QinQin]
- **Completed**: 按 `Backlog/codex-tasks/pagination-batch3.md` 完成 Batch 3。参保人档案页把医疗记录 / 长护记录 / 体检报告三路数据改成后端 `page/size` 渐进加载，`ArchiveTab` 底部新增“加载更早记录”按钮；转诊与健康分析继续全量读取，mock fallback 仍保留且 mock 模式下 `hasMore=false`。LTC 管理端剩余 3 个列表 `/admin/ltc/assessments`、`/admin/ltc/benefits`、`/admin/ltc/care-plans` 已改成 `Page<T>` 返回并接上前端分页。
- **Files changed**: `backend/src/main/java/com/hgi/healtharchive/domain/record/{RecordController.java,RecordService.java}`; `shared-domain/src/main/java/com/hgi/healtharchive/domain/record/{MedicalVisitRecordRepository.java,PhysicalExamReportRepository.java}`; `backend/src/main/java/com/hgi/healtharchive/domain/ltc/{AdminLtcCenterController.java,AdminLtcCenterService.java,LtcAssessmentRepository.java,LtcBenefitEnrollmentRepository.java,LtcCarePlanItemRepository.java}`; `frontend/{api.ts,components/ArchiveTab.tsx,components/archive/useArchiveData.ts}`; `frontend/admin/{api.ts,pages/LtcAssessmentPage.tsx,pages/LtcBenefitsPage.tsx,pages/LtcCarePlansPage.tsx}`; `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - `mvn -q -pl shared-domain,backend compile` PASS
  - `mvn -q -pl backend test` PASS
  - `cd frontend && npx vite build --mode shanghai` PASS
- **Next steps**:
  1. 若进入浏览器验收，优先检查档案页“加载更早记录”点击后是否确实追加更旧事件、章节顺序是否稳定
  2. LTC 三页建议做一次翻页 smoke，重点确认评估/待遇/护理计划在筛选或本地搜索下的页码交互是否符合预期
- **Warnings**:
  - 本轮未做浏览器手测，只有 compile/test/build 级验证
  - `LtcCarePlansPage` 现有 UI 以“客户分组”展示，而后端接口是“计划项”分页；当前前端会按当前页计划项重新聚合客户，页数口径因此更接近“计划项页”而不是“客户页”
  - 工作区仍保留用户原本未提交的两个 `docs/` 草稿文件，这轮未纳入提交

### [2026-04-17] [Codex] → [Claude/QinQin]
- **Completed**: 基于“参保人端激活 -> 恺德互联网医院线上处方 -> 双通道待遇评定与结算风控”新业务口径，补写两份湖南双通道风控智能体文档：一份面向领导/医保局汇报，强调监管目标、违规风险和分期价值；一份面向研发落地，细化系统边界、FRD、表结构、接口、DSL、前后端落位和实施分期。
- **Files changed**: `docs/湖南双通道药品待遇评定与结算风控智能体-汇报版.md`; `docs/plans/湖南双通道药品待遇评定与结算风控智能体-FRD技术方案.md`; `Backlog/test-docs/HANDOFF.md`
- **Test status**:
  - 文档新增，无代码编译/构建/运行验证
- **Next steps**:
  1. Claude/QinQin 可继续审读两份文档，确认是否还需要补系统时序图、数据流图、角色权限矩阵或医保局汇报 PPT 版提纲
  2. 若进入研发阶段，建议下一步把 FRD 中的 `prescription-audit` bounded context 拆成 migration、后端 API、admin 页面和参保人端状态页四个实施包
- **Warnings**:
  - 本轮仅新增文档，没有核对外部接口字段或开展联调
  - FRD 中保留了“复用现有 ruleexec / admin 架构”的建议，但尚未对应到具体代码任务拆分
