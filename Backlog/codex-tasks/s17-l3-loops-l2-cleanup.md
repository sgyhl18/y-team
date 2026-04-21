# S17: L3 小型闭环 + L2 收尾 + L4 清理

> **日期**: 2026-04-10 | **状态**: Codex 执行中
> **类型**: Codex 独立执行（6 项并行）
> **前置**: S16a/b/c-1/c-2 全部完成
> **目标**: 补 3 个可独立执行的 L3 业务闭环 + 消灭 3 个可接线的 Promise.resolve + 清理 S16 残留

---

## Context

S16 完成后 JWT 多用户认证链路打通，但系统仍有两类突出问题：

1. **L3 业务闭环断链**（38%）：工单审批只改状态不通知、预约创建无提醒
2. **L2 数据真实化残留**（58%）：管理端还有 5 个 `Promise.resolve` 纯 MOCK
3. **S16 清理残留**：AuthService 旧常量未删

**S17 策略**：挑投入产出比最高的项——有现成后端的先接、闭环链路短的先补。

---

## 不做（推到 S18+）

| 项 | 原因 |
|---|---|
| Pathway 阶段推进 | `transitionMode=PLACEHOLDER`，需芹芹定义转换规则 |
| 审批→结算 | 需费率表 + 结算金额计算规则 |
| RenewalWorkorders | 后端无任何实体/端点 |
| MedWorkOrders | 后端 WorkOrderType 语义不匹配 |
| TeamCompositions | 后端 schema 差异大（单人 vs 多人） |

---

## 执行计划（6 项，全部独立可并行）

### S17-A: 消灭 CareWorkers Promise.resolve（L2）

**文件**: `frontend/admin/api.ts` (~line 3925)

```typescript
// 原
export const getCareWorkers = (): Promise<CareWorkerProfile[]> =>
  Promise.resolve(MOCK_CARE_WORKERS);

// 改为
export const getCareWorkers = (): Promise<CareWorkerProfile[]> =>
  adminRequest<any[]>('/admin/team/care-workers').then(list =>
    list.map(cw => ({
      id: cw.id,
      name: cw.name,
      phone: cw.phone ?? '',
      certification: [cw.certType, cw.certLevel].filter(Boolean).join(' · '),
      serviceArea: '',
      specialSkills: '',
      active: cw.status === 'active',
      careWorkerKey: `cw_${cw.id}`,
    }))
  ).catch(() => MOCK_CARE_WORKERS);
```

---

### S17-B: EnrolleeDetail 去除 demo 短路（L2）

**文件**: `frontend/admin/api.ts` (~line 3017)

```typescript
// 原
export const getEnrolleeDetail = (key: string): Promise<EnrolleeDetail> => {
  if (MOCK_DETAIL_BY_KEY[key]) return Promise.resolve(MOCK_DETAIL_BY_KEY[key]);
  return adminRequest<EnrolleeDetail>(`/admin/enrollees/${encodeURIComponent(key)}`).catch(() => MOCK_DETAIL);
};

// 改为（删除 demo 短路，统一走 API）
export const getEnrolleeDetail = (key: string): Promise<EnrolleeDetail> =>
  adminRequest<EnrolleeDetail>(`/admin/enrollees/${encodeURIComponent(key)}`).catch(() => MOCK_DETAIL);
```

---

### S17-C: TeamCompositions 前端 normalize 接线（L2）

**文件**: `frontend/admin/api.ts` (~line 3937)

```typescript
// 原
export const getTeamCompositions = (): Promise<TeamComposition[]> =>
  Promise.resolve([...MOCK_TEAM_COMPOSITIONS]);

// 改为
export const getTeamCompositions = (): Promise<TeamComposition[]> =>
  adminRequest<any[]>('/admin/team/compositions').then(list =>
    list.map(tc => ({
      id: tc.id,
      teamKey: `team_${tc.id}`,
      teamName: tc.teamName ?? `团队${tc.id}`,
      leadDoctorKey: tc.doctorId ? `doc_${tc.doctorId}` : '',
      pharmacistKeys: tc.pharmacistId ? [`ph_${tc.pharmacistId}`] : [],
      supervisorKeys: tc.supervisorId ? [`sup_${tc.supervisorId}`] : [],
      careWorkerKeys: tc.careWorkerId ? [`cw_${tc.careWorkerId}`] : [],
      coverageArea: '',
      description: '',
    }))
  ).catch(() => [...MOCK_TEAM_COMPOSITIONS]);
```

> save/delete 操作仍为内存 mock，本次不改。

---

### S17-D: 工单中间状态通知（L3）

**文件**: `backend/.../workorder/WorkOrderService.java` (~line 145-169)

当前只对 approved/rejected 发通知。扩展为所有状态转换都发通知：

```java
private void sendTransitionNotification(WorkOrder wo, String oldStatus, String newStatus) {
    if (wo.getPersonaKey() == null) return;
    String title = switch (newStatus) {
        case "reviewing" -> "您的工单正在审核中";
        case "approved"  -> "您的工单已审核通过";
        case "rejected"  -> "您的工单已被驳回";
        case "notified"  -> "您的工单处理结果已通知";
        default -> null;
    };
    if (title == null) return;

    Message message = new Message();
    message.setConversationKey("system:" + wo.getPersonaKey());
    message.setSenderType("SYSTEM");
    message.setSenderKey("system");
    message.setReceiverKey(wo.getPersonaKey());
    message.setMessageType("SYSTEM");
    message.setContent(title + "：" + wo.getTitle());
    message.setStatus("SENT");
    message.setCreatedAt(LocalDateTime.now());
    messageRepository.save(message);
}
```

---

### S17-E: 预约创建→提醒消息（L3）

**文件**: `backend/.../appointment/AppointmentService.java` (~line 18-33)

在 `create()` 方法末尾添加：

```java
if (appointment.getPersonaKey() != null) {
    String content = String.format("您有一个预约：%s，时间 %s",
        appointment.getHospitalName() != null ? appointment.getHospitalName() : "医疗机构",
        appointment.getAppointmentDate());
    Message message = new Message();
    message.setConversationKey("system:" + appointment.getPersonaKey());
    message.setSenderType("SYSTEM");
    message.setSenderKey("system");
    message.setReceiverKey(appointment.getPersonaKey());
    message.setMessageType("SYSTEM");
    message.setContent(content);
    message.setStatus("SENT");
    message.setCreatedAt(LocalDateTime.now());
    messageRepository.save(message);
}
```

---

### S17-F: AuthService 残留常量清理（L4）

**文件**: `backend/.../auth/AuthService.java`

删除以下不再使用的常量（S16c-1 已改为动态查表）：

```java
// 删除这些（确认不再被引用）：
private static final String DOCTOR_KEY = "doc_main";
private static final String CAREGIVER_KEY = "cg_main";
private static final String DEMO_PERSONA_KEY = "li_main";
private static final String DOCTOR_NAME = "张建国";
private static final String CAREGIVER_NAME = "陈慧敏";
private static final String DEMO_NAME = "李伟（演示账户）";
```

> 执行前 grep 确认无引用再删。

---

## 执行依赖关系

```
S17-A ──┐
S17-B ──┤
S17-C ──┼── 全部独立，可并行
S17-D ──┤
S17-E ──┤
S17-F ──┘
```

---

## 预期效果

| 指标 | S16 后 | S17 后 |
|---|---|---|
| L2 数据真实化 | ~58% | **~65%** |
| L3 业务闭环 | ~38% | **~48%** |
| Promise.resolve 纯 MOCK | 5 个 | **2 个** |

---

## 验证

```bash
# 1. 编译
cd /Users/qq.huang/COPY-practice && mvn compile -pl shared-domain,backend -q

# 2. 启动 H2
mvn spring-boot:run -pl backend -Dspring-boot.run.profiles=h2 &
sleep 8

# 3. 四端登录回归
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

# 4. S17-F 验证
grep -n "DOCTOR_KEY\|CAREGIVER_KEY\|DEMO_PERSONA_KEY\|DOCTOR_NAME\|CAREGIVER_NAME\|DEMO_NAME" \
  backend/src/main/java/com/hgi/healtharchive/domain/auth/AuthService.java

# 5. 前端 build
cd /Users/qq.huang/COPY-practice/frontend && npx vite build --mode shanghai
```

---

## 文件改动清单

| # | 任务 | 文件 | 改动 | 层 |
|---|---|---|---|---|
| 1 | S17-A | `frontend/admin/api.ts` | getCareWorkers → API + normalize | L2 |
| 2 | S17-B | `frontend/admin/api.ts` | getEnrolleeDetail 删除 demo 短路 | L2 |
| 3 | S17-C | `frontend/admin/api.ts` | getTeamCompositions → API + normalize | L2 |
| 4 | S17-D | `WorkOrderService.java` | 扩展通知到中间状态 | L3 |
| 5 | S17-E | `AppointmentService.java` | 创建后发消息 | L3 |
| 6 | S17-F | `AuthService.java` | 删除 6 个未使用常量 | L4 |
