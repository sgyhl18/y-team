# S51-W2-4a · C-01 角色过滤 + C-03 拒单流程

> **决策依据**: `brainstorm-decisions.md` 第四部分 C-01 / C-03
> **规则文档**: `frontend/rules/12-ltc-kpi-rules.md`（b2 任务响应扣分规则）、`frontend/rules/14-ltc-service-items.md`（serviceCategory 完整枚举）
> **执行人**: Codex
> **范围**: 后端 2 个改动 + 前端 2 处改动

---

## 1. 大白话背景

**C-01 现状问题**：照护师端所有角色（照护师、药师、康复师）看到完全相同的服务列表——药师看到上门洗澡订单，康复师看到配药单，角色与订单完全不匹配。

**C-01 修复目标**：按 `user.tags` 字段过滤显示的服务类型。  
> ⚠️ **双层权限**：后端是主控层（必须执行），前端是展示层（辅助过滤）。**不得只做前端过滤**——后端如不限制，通过直接调 API 仍可绕过。

**C-03 现状问题**：照护师拒绝接单后没有任何流程保障——没有原因记录，第 1 次和第 100 次拒单都没有区别，运营完全看不到拒单情况；超时也无自动重派。

**C-03 修复目标**：拒单须强制选原因（4 类枚举）。超时 30 分钟未接单 = 视同拒绝自动重派。第 1 次拒绝不扣 KPI；第 2 次起扣 b2 分；单月 ≥ 3 次触发督导介入通知。

---

## 2. 后端改动

### 2.1 服务类型 → 角色权限中间件（C-01）

**权限映射表（来自 `14-ltc-service-items.md`，Codex 执行前必读确认 serviceCategory 枚举）**：

```java
// CaregiverRolePermission.java（新建 or 加入现有权限工具类）
// ⚠️ serviceCategory 枚举必须与 14-ltc-service-items.md 一致，不得自行增减
public class CaregiverRolePermission {
    private static final Map<String, Set<String>> SERVICE_ROLE_MAP = Map.of(
        "HOME_CARE",      Set.of("照护师"),
        "MEDICATION",     Set.of("药师", "照护师"),
        "REHABILITATION", Set.of("康复师"),
        "ASSESSMENT",     Set.of("照护师", "家医")
        // Codex: 读 14-ltc-service-items.md 后补全此映射
    );

    public static boolean canAccess(String serviceCategory, List<String> userTags) {
        Set<String> allowed = SERVICE_ROLE_MAP.getOrDefault(serviceCategory, Set.of());
        return userTags.stream().anyMatch(allowed::contains);
    }
}
```

**订单查询接口中加入后端校验**：

```java
// GET /caregiver/orders（照护师端订单列表）
@GetMapping("/caregiver/orders")
public List<Order> getCaregiverOrders(HttpServletRequest request) {
    // 从 JWT 取当前用户 tags（S48 已有 JWT 解析机制）
    List<String> userTags = jwtUtils.extractTags(request);

    return orderRepo.findByStatus("OPEN").stream()
        .filter(order -> CaregiverRolePermission.canAccess(order.getServiceCategory(), userTags))
        .toList();
}
```

> **为什么必须在后端做**：前端过滤只影响展示，任何人都可以直接调 GET /caregiver/orders 绕过前端。

### 2.2 拒单接口（C-03）

```java
// POST /caregiver/orders/{orderId}/reject
// ⚠️ caregiverId 必须从 JWT 取，不得用 @PathVariable（URL 路径中没有 {caregiverId}）
@PostMapping("/caregiver/orders/{orderId}/reject")
public void rejectOrder(
    @PathVariable String orderId,
    @RequestBody @Valid RejectOrderRequest req,  // { "reason": "TIME_CONFLICT" | "SKILL_MISMATCH" | "RESIDENT_REFUSED" | "OTHER" }
    HttpServletRequest httpReq
) {
    // 从 JWT 取照护师 ID（S48 已有机制）
    String caregiverId = jwtUtils.extractUserId(httpReq);

    Order order = orderRepo.findById(orderId).orElseThrow();

    // 记录拒单
    rejectionLogRepo.save(RejectionLog.builder()
        .orderId(orderId)
        .caregiverId(caregiverId)
        .reason(req.getReason())
        .rejectedAt(LocalDateTime.now())
        .build()
    );

    // 统计本月拒单次数（TIMEOUT 不计入，此处 reason ≠ "TIMEOUT"）
    int monthlyRejections = rejectionLogRepo.countByCaregiversAndMonthExcludingTimeout(
        caregiverId, YearMonth.now()
    );

    // KPI 扣分规则：第 1 次免扣，第 2+ 次扣 b2（来自 12-ltc-kpi-rules.md）
    if (monthlyRejections >= 2) {
        kpiService.deductB2(caregiverId, "REJECTION", orderId);
    }

    // 单月 ≥3 次触发督导介入
    if (monthlyRejections >= 3) {
        eventPublisher.publishEvent(new SupervisorAlertEvent(
            caregiverId, "MONTHLY_REJECTION_THRESHOLD", orderId
        ));
    }

    // 自动重派：找同区域次优匹配的照护师
    dispatchService.redispatch(orderId);
}
```

**超时自动拒绝 Scheduler（每 10 分钟执行）**：

```java
@Scheduled(cron = "0 */10 * * * *")
public void autoTimeoutUnresponded() {
    LocalDateTime thirtyMinAgo = LocalDateTime.now().minusMinutes(30);
    List<Order> timedOut = orderRepo.findByStatusAndCreatedAtBefore("PENDING_ACCEPT", thirtyMinAgo);
    timedOut.forEach(order -> {
        // 超时不计入个人拒单次数（reason = TIMEOUT）
        rejectionLogRepo.save(RejectionLog.builder()
            .orderId(order.getId())
            .caregiverId(order.getAssigneeId())
            .reason("TIMEOUT")
            .rejectedAt(LocalDateTime.now())
            .build()
        );
        dispatchService.redispatch(order.getId());
    });
    log.info("Auto-timed-out {} orders", timedOut.size());
}
```

---

## 3. 前端改动

### 3.1 照护师端服务列表角色过滤（C-01，展示层辅助）

> **注意**：前端过滤是展示层辅助，以后端返回结果为准（后端已按 tags 过滤，前端看到的就是允许的）。

```typescript
// 从 JWT / user context 读取当前用户 tags
const userTags: string[] = currentUser?.tags ?? [];

// 服务类型 → 允许的角色 tags（与后端 CaregiverRolePermission 保持一致）
// Codex: 读 14-ltc-service-items.md 后确认 serviceCategory 完整枚举
const SERVICE_ROLE_MAP: Record<string, string[]> = {
  HOME_CARE:      ['照护师'],
  MEDICATION:     ['药师', '照护师'],
  REHABILITATION: ['康复师'],
  ASSESSMENT:     ['照护师', '家医'],
};

// 前端二次过滤（用于离线/缓存场景的防御）
const visibleOrders = orders.filter(order =>
  (SERVICE_ROLE_MAP[order.serviceCategory] ?? []).some(role => userTags.includes(role))
);
```

### 3.2 拒单 UI（C-03）

将现有"拒绝"按钮改为弹出原因选择：

```tsx
const REJECT_REASONS = [
  { value: 'TIME_CONFLICT',    label: '时间冲突' },
  { value: 'SKILL_MISMATCH',   label: '能力不匹配' },
  { value: 'RESIDENT_REFUSED', label: '参保人拒绝' },
  { value: 'OTHER',            label: '其他' },
];

const handleReject = async (reason: string) => {
  // orderId 来自当前订单上下文，caregiverId 由后端从 JWT 取（不传）
  await rejectOrder(orderId, { reason });
  setShowRejectModal(false);
};

{showRejectModal && (
  <div className="fixed inset-0 bg-black/50 flex items-end z-50">
    <div className="w-full bg-slate-800 rounded-t-2xl p-4">
      <p className="text-sm font-black text-white mb-3">请选择拒绝原因</p>
      {REJECT_REASONS.map(r => (
        <button
          key={r.value}
          onClick={() => handleReject(r.value)}
          className="w-full py-2 text-left text-sm text-white px-3 hover:bg-white/10 rounded"
        >
          {r.label}
        </button>
      ))}
      <button
        onClick={() => setShowRejectModal(false)}
        className="w-full py-2 text-center text-xs text-slate-400 mt-2"
      >
        取消
      </button>
    </div>
  </div>
)}
```

---

## 4. api.ts 扩展

```typescript
export const rejectOrder = (orderId: string, body: { reason: string }): Promise<void> =>
  request<void>(`/caregiver/orders/${orderId}/reject`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
```

---

## 5. 验收

- [ ] 药师账号登录后，后端 GET /caregiver/orders 只返回 MEDICATION 类订单（非前端过滤）
- [ ] 照护师账号可见 HOME_CARE + ASSESSMENT 类订单，看不到 REHABILITATION 类
- [ ] 直接调用 GET /caregiver/orders（跳过前端）也只能看到对应角色订单（后端主控）
- [ ] 拒单必须选原因，4 个枚举之一（不可空提交，前端禁用直到选中）
- [ ] `caregiverId` 由后端从 JWT 解析，不由前端传入
- [ ] 订单发布 30 分钟无响应，Scheduler 自动重派（日志可见，`reason = TIMEOUT`）
- [ ] TIMEOUT 不计入个人月度拒单次数
- [ ] 当月第 2 次人工拒绝触发 b2 KPI 扣分记录
- [ ] 当月第 3 次拒绝后督导收到介入通知

## 6. 工作量: 4h
