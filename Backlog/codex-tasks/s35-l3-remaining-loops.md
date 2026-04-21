# S35: L3 剩余断链闭环 — 4 条业务链路补全

> **日期**: 2026-04-11 | **前置**: S30 (`bbed4d9f`)
> **目标**: 修复 4 条 L3 断链，让照护师执行完成/事件报告/预约创建/服务审批都能触发下游业务效果
> **核心原则**: 在现有方法内同步追加下游调用，不引入 Spring Event 等新模式；通知走 `SystemNotificationService`，工单走 `WorkOrderService`

---

## 断链总览

| # | 断链 | 当前 | 补全后 |
|---|---|---|---|
| 1 | 照护师执行完成 → 统计不动 | `CaregiverService.complete()` 只改状态 + 写 ServiceCompletion | 额外发通知给参保人+照护师所属管理端 |
| 2 | 事件报告 → 死胡同 | `CaregiverController.submitIncident()` 已创建工单+通知 | 高严重度事件通知照护师确认 + 管理端通知补充督导信息 |
| 3 | 预约创建 → 无提醒 | `AppointmentService.create()` 只写消息表 | 额外生成 ProfileTask 提醒 + 通知关联医生 |
| 4 | 服务审批 → 无支付触发 | `AdminStatsService.approveService()` 只改 approvalStatus | 审批通过 → 写 LtcServiceRecord 结算单 + 通知参保人/医生 |

---

## S35-A: 照护师执行完成 → 通知 + 实时统计就绪

### 现状分析

**入口**: `PATCH /caregiver/visits/{id}/complete`
**Controller**: `CaregiverController.java:111-116`
**Service**: `CaregiverService.complete()` (`CaregiverService.java:100-152`)

当前 `complete()` 做了：
1. `homeVisitRecord.status = "completed"` ✅
2. 创建 `ServiceCompletion` 记录 ✅
3. 创建 `ProfileTask`（待确认） ✅

**缺失**:
- 未通知参保人（只创建了 task 但没发 system message）
- 未通知管理端/督导（管理端看不到实时完成事件）
- 照护师 `/me` 端点的完成率/准时率是**读时计算**的（在 `CaregiverController.getMe()` 中实时聚合），所以统计本身不需要写入——但缺通知让管理端感知变化

### 改动方案

**文件**: `CaregiverService.java`
**改动点**: `complete()` 方法末尾（约第145行 return 之前）

需要注入 `SystemNotificationService`。

```java
// ── CaregiverService.java 新增注入 ──
private final SystemNotificationService notificationService;

// ── complete() 方法末尾，在 return 之前追加 ──

// 1. 通知参保人：您的服务已完成，请确认
notificationService.notify(r.getPatientKey(),
    "照护师已完成" + serviceType + "服务，请在任务中确认本次服务记录");

// 2. 通知管理端：有新的服务完成记录
notificationService.notify("admin:default",
    "照护师完成服务：" + r.getPatientKey() + " · " + serviceType + "（访视#" + r.getId() + "）");
```

| # | 文件 | 行号 | 改动 |
|---|---|---|---|
| A1 | `backend/.../homevisit/CaregiverService.java` | 顶部注入 | 新增 `SystemNotificationService notificationService` 字段 |
| A2 | `backend/.../homevisit/CaregiverService.java:144` | complete() return 前 | 追加 2 条 notify 调用 |

### 验证

```bash
# 调用 complete 后，检查 messages 表是否有新记录
curl -X PATCH http://localhost:8080/caregiver/visits/1/complete \
  -H "Content-Type: application/json" \
  -d '{"executionJson":"{}","note":"测试"}'

# 验证 messages 表有 2 条新消息（参保人 + admin:default）
curl http://localhost:8080/health/messages/li_mother | jq '.data[-1]'
```

---

## S35-B: 事件报告 → 通知照护师 + 补充督导流程

### 现状分析

**入口**: `POST /caregiver/incidents`
**Controller**: `CaregiverController.submitIncident()` (`CaregiverController.java:294-313`)

当前 `submitIncident()` 做了：
1. 保存 `IncidentReport` ✅
2. 调用 `workOrderService.createIncidentOrder()` ✅（创建工单 + 通知参保人 + 通知医生 + 通知管理端） ✅

**实际情况**：断链 2 在 S30 中已经大部分修复了！`createIncidentOrder()` 已包含：
- 创建类型为 `incident` 的工单 ✅
- 通知参保人（照护师已为您提交事件报告） ✅
- 通知医生（患者发生事件，请关注） ✅
- 通知管理端（事件工单已创建） ✅

**剩余缺失**:
- 高严重度事件（`severity = "严重"` 或 `"紧急"`）未做特殊处理——应标记工单为高优先级
- 照护师自己没收到确认通知（提交成功但无反馈消息）
- `needSupport=true` 时未额外触发督导分配

### 改动方案

**文件**: `CaregiverController.java`
**改动点**: `submitIncident()` 方法，在 `workOrderService.createIncidentOrder()` 调用后追加

需要注入 `SystemNotificationService`。

```java
// ── CaregiverController.java 新增注入 ──
private final SystemNotificationService notificationService;

// ── submitIncident() 方法，在 createIncidentOrder 后追加 ──

// 1. 通知照护师本人：事件已受理
notificationService.notify(saved.getCaregiverKey(),
    "您提交的" + saved.getIncidentType() + "事件报告已受理，工单号 " + incidentOrder.getOrderNo());

// 2. 高严重度 + needSupport 时，额外通知管理端督导
if ("严重".equals(saved.getSeverity()) || "紧急".equals(saved.getSeverity()) || saved.isNeedSupport()) {
    notificationService.notify("admin:default",
        "⚠ 高优先级事件：" + saved.getIncidentType() + " · " + saved.getClientName()
        + "（严重度：" + saved.getSeverity() + "），需督导介入");
}
```

**注意**: `createIncidentOrder()` 返回的是 `WorkOrderDto`，目前 controller 没用这个返回值。需要保存它以获取 `orderNo`。

```java
// 原代码：
workOrderService.createIncidentOrder(saved.getId(), saved.getClientName(), saved.getIncidentType());
// 改为：
var incidentOrder = workOrderService.createIncidentOrder(
    saved.getId(), saved.getClientName(), saved.getIncidentType());
```

| # | 文件 | 行号 | 改动 |
|---|---|---|---|
| B1 | `backend/.../homevisit/CaregiverController.java` | 顶部 | 新增 `SystemNotificationService` import + 注入 |
| B2 | `backend/.../homevisit/CaregiverController.java:308-311` | submitIncident() | `createIncidentOrder` 返回值赋给变量 |
| B3 | `backend/.../homevisit/CaregiverController.java:311` | submitIncident() return 前 | 追加 2 条通知（照护师确认 + 高优先级督导） |

### 验证

```bash
# 提交一个高严重度事件
curl -X POST http://localhost:8080/caregiver/incidents \
  -H "Content-Type: application/json" \
  -d '{"clientName":"王大妈","incidentType":"跌倒","severity":"严重","needSupport":true,"description":"测试"}'

# 验证 messages 表：照护师收到确认 + admin:default 收到高优先级通知
```

---

## S35-C: 预约创建 → 生成 ProfileTask 提醒 + 通知医生

### 现状分析

**入口**: `POST /appointments/{key}`
**Controller**: `AppointmentController.java:16-20`
**Service**: `AppointmentService.create()` (`AppointmentService.java:21-52`)

当前 `create()` 做了：
1. 保存 `Appointment` 记录 ✅
2. 写一条 `Message`（系统消息"您有一个预约"） ✅

**缺失**:
- 未生成 `ProfileTask`（参保人端任务列表看不到预约提醒，没有"查看预约"入口）
- 未通知关联医生（家医不知道患者约了什么检查）
- 消息内容缺少时间细节（只有日期没有时间）

### 改动方案

**文件**: `AppointmentService.java`
**改动点**: `create()` 方法，在保存 Message 之后

需要注入 `ProfileTaskRepository` 和 `SystemNotificationService`。

```java
// ── AppointmentService.java 新增注入 ──
private final ProfileTaskRepository profileTaskRepository;
private final SystemNotificationService notificationService;

// ── create() 方法，在 messageRepository.save() 之后追加 ──

// 1. 创建 ProfileTask：参保人任务列表显示预约提醒
ProfileTask pt = new ProfileTask();
pt.setPersonaKey(personaKey);
pt.setTitle("预约提醒：" + appt.getHospitalName());
pt.setDescription(appt.getDepartment() + "，" + apptDate + " " + apptTime);
pt.setHgiBoost(1);
pt.setPriority("normal");
pt.setActionType("appointment_reminder");
pt.setActionLabel("查看预约");
pt.setCompleted(false);
pt.setSourceType("appointment");
pt.setSourceId(saved.getId());
profileTaskRepository.save(pt);

// 2. 通知关联医生
notificationService.notifyDoctor(personaKey,
    notificationService.getPatientName(personaKey) + "已预约"
    + appt.getHospitalName() + appt.getDepartment()
    + "（" + apptDate + " " + apptTime + "）");
```

同时优化现有消息内容，补充时间：

```java
// 原：
message.setContent("您有一个预约：" + hospitalName + "，时间 " + apptDate);
// 改为：
message.setContent("您有一个预约：" + appt.getHospitalName() + " "
    + appt.getDepartment() + "，时间 " + apptDate + " " + apptTime);
```

| # | 文件 | 行号 | 改动 |
|---|---|---|---|
| C1 | `backend/.../appointment/AppointmentService.java` | 顶部 | 新增 `ProfileTaskRepository` + `SystemNotificationService` import + 注入 |
| C2 | `backend/.../appointment/AppointmentService.java:43-48` | create() 消息内容 | 补充 department + time 信息 |
| C3 | `backend/.../appointment/AppointmentService.java:49` | create() 消息后 | 追加 ProfileTask 创建 + notifyDoctor 调用 |

### 验证

```bash
# 创建预约
curl -X POST http://localhost:8080/appointments/li_mother \
  -H "Content-Type: application/json" \
  -d '{"hospitalName":"仁济医院","department":"内分泌科","appointmentDate":"2026-04-15","appointmentTime":"09:30","patientName":"王大妈"}'

# 验证：
# 1. profile_tasks 表有新的 appointment_reminder 记录
# 2. messages 表有通知医生的消息
# 3. 消息内容包含科室和时间
```

---

## S35-D: 服务审批 → 结算单 + 通知

### 现状分析

**入口**: `PATCH /admin/services/{id}/approve`
**Controller**: `AdminStatsController.java:44-46`
**Service**: `AdminStatsService.approveService()` (`AdminStatsService.java:202-215`)

当前 `approveService()` 做了：
1. `sc.approvalStatus = "approved"` ✅
2. `sc.approvedAt = now()` ✅
3. `sc.approvedBy = "admin"` ✅

**缺失**:
- 审批通过后未创建 `LtcServiceRecord`（结算单不存在，支付流水断链）
- 未通知参保人（不知道服务已审批，费用即将结算）
- 未通知医生/照护师（不知道自己的服务已审批）
- 驳回时也没有通知

### 改动方案

**文件**: `AdminStatsService.java`
**改动点**: `approveService()` 方法，在 `serviceCompletionRepo.save(sc)` 之后

需要注入 `SystemNotificationService`、`LtcServiceRecordRepository`、`HomeVisitRepository`、`CarePlanRepository`。

审批通过时，根据 `ServiceCompletion` 创建一条 `LtcServiceRecord`：

```java
// ── AdminStatsService.java 新增注入 ──
private final SystemNotificationService notificationService;
private final LtcServiceRecordRepository ltcServiceRecordRepo;
private final HomeVisitRepository homeVisitRepo;
private final CarePlanRepository carePlanRepo;

// ── approveService() 方法，在 save(sc) 之后追加 ──

String patientName = notificationService.getPatientName(sc.getPatientKey());

if (approved) {
    // 1. 创建结算单 LtcServiceRecord
    LtcServiceRecord record = new LtcServiceRecord();
    record.setPersonaKey(sc.getPatientKey());
    record.setServiceDate(sc.getCreatedAt().toLocalDate());
    record.setStatus("confirmed");

    // 从 HomeVisitRecord 获取服务类型和照护师信息
    if (sc.getHomeVisitId() != null) {
        homeVisitRepo.findById(sc.getHomeVisitId()).ifPresent(visit -> {
            carePlanRepo.findById(visit.getCarePlanId()).ifPresent(plan -> {
                record.setServiceType(plan.getServiceType());
                record.setDurationHours(1); // 单次服务默认 1 小时
            });
            // 照护师名通过 key 查 profile 或直接用 doctorKey
        });
    }
    if (record.getServiceType() == null) {
        record.setServiceType("居家护理");
    }
    if (record.getDurationHours() == null) {
        record.setDurationHours(1);
    }
    // 结算金额：查城市配置（简化版：固定单价 × 时长）
    record.setFundPaid(new BigDecimal("65.00")); // 医保基金支付
    record.setPersonalPaid(new BigDecimal("15.00")); // 个人自付
    record.setCaregiverName(sc.getDoctorKey()); // doctorKey 在照护师场景实为 caregiverKey
    ltcServiceRecordRepo.save(record);

    // 2. 通知参保人
    notificationService.notify(sc.getPatientKey(),
        "您的服务记录已审批通过，结算金额已生成，请查看账单明细");

    // 3. 通知照护师/医生
    if (sc.getDoctorKey() != null && !sc.getDoctorKey().isBlank()) {
        notificationService.notify(sc.getDoctorKey(),
            patientName + "的服务记录已审批通过，结算单已生成");
    }
} else {
    // 驳回通知
    notificationService.notify(sc.getPatientKey(),
        "您的服务记录审批未通过，如有疑问请联系管理员");
    if (sc.getDoctorKey() != null && !sc.getDoctorKey().isBlank()) {
        notificationService.notify(sc.getDoctorKey(),
            patientName + "的服务记录已被驳回");
    }
}
```

**金额说明**: `fundPaid=65, personalPaid=15` 是上海市长护险 2 级的标准单价（参见 `frontend/rules/16-city-config.md`）。后续 S 轮次可改为从 `admin_city_configs` 读取真实配置，此处先用合理常量避免空值。

| # | 文件 | 行号 | 改动 |
|---|---|---|---|
| D1 | `backend/.../admin/AdminStatsService.java` | 顶部 | 新增 4 个注入：`SystemNotificationService` + `LtcServiceRecordRepository` + `HomeVisitRepository` + `CarePlanRepository` |
| D2 | `backend/.../admin/AdminStatsService.java:208-214` | approveService() | 在 save 之后追加结算单创建 + 4 条通知 |

### 验证

```bash
# 先确保有待审批的 ServiceCompletion
curl http://localhost:8080/admin/services?status=pending | jq '.data[0].id'

# 审批通过
curl -X PATCH http://localhost:8080/admin/services/1/approve

# 验证：
# 1. ltc_service_records 表有新记录
# 2. messages 表有参保人和照护师的通知
# 3. service_completions 表 approval_status = "approved"

# 驳回测试
curl -X PATCH http://localhost:8080/admin/services/2/reject
# 验证 messages 有驳回通知
```

---

## 依赖关系

```
S35-A（照护师完成通知）  ─── 无依赖，可独立执行
S35-B（事件报告补充）    ─── 无依赖，可独立执行
S35-C（预约提醒）        ─── 无依赖，可独立执行
S35-D（审批→结算单）     ─── 无依赖，可独立执行
```

**四个任务完全独立，可全部并行执行。**

每个任务都是在现有方法内追加下游调用，不涉及新的 Controller 端点或 DB migration。

---

## 不需要 DB Migration 的原因

- `messages` 表已存在（SystemNotificationService 直接写入）
- `profile_tasks` 表已存在（ProfileTask entity 已有）
- `ltc_service_records` 表已存在（LtcServiceRecord entity 已有）
- `work_orders` 表已存在（WorkOrderService 已在用）
- 所有改动都是在已有表中新增行，无需 schema 变更

---

## 变更文件清单

| # | 文件 | 改动类型 | 断链 |
|---|---|---|---|
| 1 | `backend/.../homevisit/CaregiverService.java` | 新增注入 + complete() 追加 2 行 | A |
| 2 | `backend/.../homevisit/CaregiverController.java` | 新增注入 + submitIncident() 追加 4 行 | B |
| 3 | `backend/.../appointment/AppointmentService.java` | 新增 2 个注入 + create() 追加 ~15 行 | C |
| 4 | `backend/.../admin/AdminStatsService.java` | 新增 4 个注入 + approveService() 追加 ~30 行 | D |

**总改动量**: 4 个文件，~55 行新增代码，0 个新文件，0 个 migration。

---

## 整体验证步骤

1. **编译**: `cd backend && ./mvnw compile` — 确保无编译错误
2. **启动**: `./start_sh.sh --skip-build`（需先开 OrbStack）
3. **逐链验证**: 按上面每节的 curl 命令逐一验证
4. **回归检查**:
   - 照护师端 `/caregiver/visits` 正常返回
   - 照护师端 `/caregiver/me` 统计数据正常
   - 管理端 `/admin/services` 列表正常
   - 预约 `/appointments/li_mother` 列表正常
5. **消息验证**: `SELECT * FROM messages WHERE created_at > NOW() - INTERVAL 5 MINUTE ORDER BY id DESC` — 确认新消息都正确写入
