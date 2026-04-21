# S52 P2: 转诊中心 V2.2 API 层补全（Codex 独立执行）

> **日期**: 2026-04-15
> **类型**: Codex 独立执行 — **小型补丁**
> **评分**: 3/10（无业务规则判断，仅补 Controller 端点 + 服务字段透传）
> **前置**: commit `b358c557` — S52 P0 + P1（schema + domain 层全部已落地）
> **总父计划**: `Backlog/codex-tasks/s52-referral-rules-v22.md`
> **上下文**: `Backlog/referral-rules-v2.2-pending.md`（11 规则 + 5 BLOCKER 全部 FINAL）

---

## ⚠️ 关键约束（开工前必读）

### 1. 不要碰的文件（P0/P1 已落地，动了就 revert）
- ❌ `backend/src/main/resources/db/migration/V122__referral_v22_rules.sql`
- ❌ `backend/src/main/java/com/hgi/healtharchive/domain/crossend/Referral.java`
- ❌ `backend/src/main/java/com/hgi/healtharchive/domain/crossend/CrossEndService.java`
- ❌ `backend/src/main/java/com/hgi/healtharchive/domain/referralcenter/ServiceDirectory.java`
- ❌ `backend/src/main/java/com/hgi/healtharchive/domain/referralcenter/FastTrackRoutingService.java`
- ❌ `backend/src/main/java/com/hgi/healtharchive/domain/referralcenter/FollowupAutoCreateService.java`

### 2. 本次只改 3 个文件
- ✏️ `backend/src/main/java/com/hgi/healtharchive/domain/referralcenter/AdminReferralCenterController.java`
- ✏️ `backend/src/main/java/com/hgi/healtharchive/domain/referralcenter/ReferralCenterService.java`
- ✏️ `backend/src/main/java/com/hgi/healtharchive/domain/referralcenter/ServiceDirectoryRepository.java`（可选）

### 3. Codex 执行后人工 audit 义务
按 memory feedback #26（Codex 涉业务规则 30% 出错率教训），本任务**不涉及业务规则判断**（全是端点透传和 map 字段写入），但仍需：
- Claude 人工 Read 生成的每个 Java 文件
- mvn compile + Spring Boot 启动双验证
- curl 手测至少 3 个端点

---

## 任务清单（3 项）

### T1: 新增改科室端点 `PATCH /referrals/{id}/department`

**文件**: `backend/src/main/java/com/hgi/healtharchive/domain/referralcenter/AdminReferralCenterController.java`

**位置**: 在 `closeReferral` 方法（line 50-53）之后插入新方法。

**改动**:
1. 增加 import：`org.springframework.web.bind.annotation.PatchMapping`
2. 增加方法：

```java
@PatchMapping("/referrals/{id}/department")
public ApiResponse<Referral> updateDepartment(@PathVariable Long id, @RequestBody Map<String, Object> req) {
    return ApiResponse.ok(referralCenterService.updateDepartment(id, req));
}
```

**验证**：请求体示例（所有三项必填，缺一返回 400）：
```bash
curl -X PATCH http://localhost:8080/api/v1/admin/referral-center/referrals/1/department \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <admin_token>" \
  -d '{
    "targetDepartment": "神经内科",
    "reasonCode": "BETTER_SPECIALTY",
    "reasonText": "家医误选为急诊，实际应为神经专科",
    "coordinatorId": 1
  }'
```

成功返回 200 + 更新后的 Referral。缺 `reasonCode` 或 `reasonText` 返回 400 + 业务可读错误消息。
`reasonCode` 不在 `{SERVICE_MISMATCH, CAPACITY_FULL, BETTER_SPECIALTY, PATIENT_REQUEST, OTHER}` 之一返回 400。

---

### T2: 补 `ServiceDirectory` 新字段到管理端 CRUD

**文件**: `backend/src/main/java/com/hgi/healtharchive/domain/referralcenter/ReferralCenterService.java`

**位置**: `applyServiceFields` 方法（约 line 215-246，具体看当前版本）

**背景**: P0 在 `ServiceDirectory` 实体加了 `isFastTrack` 和 `fastTrackPriority` 两个字段，但管理端 `PUT /services/{id}` 的 `applyServiceFields` helper 没有读这两个字段，导致前端无法通过更新服务的接口设置 fast-track 属性。

**改动**: 在 `applyServiceFields` 方法末尾，`service.setIsActive(...)` 之前，追加：

```java
service.setIsFastTrack(booleanValue(req.get("isFastTrack"), service.getIsFastTrack()));
service.setFastTrackPriority(intValue(req.get("fastTrackPriority"), service.getFastTrackPriority()));
```

**验证**：
```bash
# 把 CARDIO_CLINIC 标为 fast-track 优先级 50
curl -X PUT http://localhost:8080/api/v1/admin/referral-center/services/1 \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <admin_token>" \
  -d '{"isFastTrack": true, "fastTrackPriority": 50}'
```

---

### T3: 新增 fast-track 服务筛选端点（可选但推荐）

**文件**: `backend/src/main/java/com/hgi/healtharchive/domain/referralcenter/AdminReferralCenterController.java`

**背景**: 管理端转诊工作台的"红通服务配置"页面需要快速查询哪些服务线是 fast-track。现有 `GET /services` 返回全部服务（含非 fast-track），前端需要客户端过滤，低效。

**改动**: 修改 `listServices` 端点，支持 `fastTrack` query 参数：

1. `AdminReferralCenterController.listServices` 改成：

```java
@GetMapping("/services")
public ApiResponse<List<ServiceDirectory>> listServices(
        @RequestParam(required = false) Boolean fastTrack) {
    if (Boolean.TRUE.equals(fastTrack)) {
        return ApiResponse.ok(referralCenterService.listFastTrackServices());
    }
    return ApiResponse.ok(referralCenterService.listServices());
}
```

2. 在 `ReferralCenterService` 中增加 `listFastTrackServices` 方法：

```java
public List<ServiceDirectory> listFastTrackServices() {
    return serviceDirectoryRepository
            .findByIsFastTrackTrueAndIsActiveTrueOrderByFastTrackPriorityAsc();
}
```

**注意**: `findByIsFastTrackTrueAndIsActiveTrueOrderByFastTrackPriorityAsc` 方法**已在 P1 后半添加到 `ServiceDirectoryRepository`**（见 commit `b358c557`），**无需再加 Repository 方法**，直接调用即可。

**验证**：
```bash
curl http://localhost:8080/api/v1/admin/referral-center/services?fastTrack=true \
  -H "Authorization: Bearer <admin_token>"
# 预期返回 V122 seed 的 2 条 fast-track 服务：
#   - STROKE_GREEN 卒中绿道（fast_track_priority=10）
#   - CARDIAC_EMERGENCY 胸痛中心（fast_track_priority=20）
# 按 fastTrackPriority 升序排序
```

---

## 统一验证步骤（执行完 T1-T3 后）

### Step 1: 编译
```bash
cd /Users/qq.huang/COPY-practice
mvn compile -pl shared-domain,backend -q
```
**预期**: 无输出（成功）。任何 ERROR 都必须修复，不允许 push。

### Step 2: Spring Boot 启动（H2 profile 避开用户现有 8080 进程）
```bash
mvn -pl backend spring-boot:run \
  -Dspring-boot.run.profiles=h2 \
  -Dspring-boot.run.jvmArguments="-Dserver.port=8099" \
  > /tmp/s52-p2-boot.log 2>&1 &
```

等 20 秒后 `grep "Started HgiApplication" /tmp/s52-p2-boot.log`，看到说明启动成功，然后 `kill %1` 停掉。

### Step 3: （可选）curl 手测
用 T1/T3 的 curl 命令试至少 2 个端点。

---

## 提交规范

**commit 消息**（复制到 HEREDOC）：
```
feat(referral): S52 P2 — 转诊 V2.2 API 端点补全

T1: 新增 PATCH /admin/referral-center/referrals/{id}/department
    — 协调员改科室，双轨 reason_code + reason_text 强制校验
T2: applyServiceFields 补 isFastTrack / fastTrackPriority 字段支持
T3: listServices 支持 ?fastTrack=true 筛选，新增 listFastTrackServices 方法

验证：
- mvn compile 通过
- Spring Boot 完整启动
- curl 手测 3 个端点全通过

Co-Authored-By: Codex <noreply@anthropic.com>
```

**push 前检查**：
- 只有 3 个文件改动（AdminReferralCenterController + ReferralCenterService + 若 T3 走 Repository 路径则外加 Repository，但上面说明已有方法可直接用）
- 不涉及 V122 migration、domain entity、Referral.java 等文件
- 不包含 `target/`、`node_modules/`、日志等 artifact

---

## 本任务出范围（下一批 P3-P5 处理）

- ❌ 前端改动（ReferralWorkQueuePage.tsx 等）— P3 批次
- ❌ 家医端创建转诊表单新字段 UI — P4 批次
- ❌ 单元测试 / 集成测试 — P5 批次
- ❌ 任何涉及业务规则判断的逻辑修改（fast-track 匹配算法 / 自动派单触发条件）— **已在 P1 后半锁死**

---

## 完成回报模板

Codex 执行完毕后，回报以下信息：
1. 改动的文件清单（git diff --stat 输出）
2. mvn compile 输出（证明编译通过）
3. Spring Boot 启动 grep "Started HgiApplication" 的那一行
4. curl 测试的至少 1 条成功响应（返回的 JSON 简化版）
5. commit hash（推送前的本地 commit）

Claude 收到回报后会 Read 每个改动的文件做最终 audit，确认无误后批准 push。
