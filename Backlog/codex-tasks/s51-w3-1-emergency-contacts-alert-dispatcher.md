# S51-W3-1 · C-05 紧急联系人持久化 + D-10 分级触达通道

> **决策依据**: `brainstorm-decisions.md` 第四部分 C-05 + D-10
> **优先级**: 第一优先（阻塞 C 类修复语义的 B 侧）
> **执行人**: Codex
> **范围**: 后端 3 处 + 前端 2 处
> **依赖**: C-05 是 W2-4b C-07 一键拨号的前置条件，必须先执行

---

## 1. 大白话背景

**C-05 现状问题**：前一批 L1 已完成"紧急联系人 UI 骨架"，但后端 `health_profiles` 表缺少 `emergency_contacts` JSON 列，数据填写后无法持久化——每次刷新消失。激活流程也未强制要求填写至少 1 个联系人。

**C-05 修复目标**：Migration 新增 `health_profiles.emergency_contacts` JSON 列（结构 `[{ name, phone, relation, priority }]`，最多 3 个最少 1 个），激活流程增加必填校验，前端已有骨架接通后端 API。

**D-10 现状问题**：告警通道只有单一默认路径（APP→SMS→电话），在跌倒/意识障碍场景中会错过救援窗口——等 APP 30 分钟无回执再发 SMS，早已来不及。

**D-10 修复目标**：实施 3 档分级触达：
- **NORMAL**（普通提醒）：仅 APP
- **RED_ALERT**（Care Gap 逾期告警）：APP + SMS **立即并行**
- **CRITICAL**（跌倒/意识障碍紧急告警）：SMS + 电话**立即并行**，不等待任何回执

> ⚠️ **D-10 是 P5 安全优先原则的强制要求**。单一路径在紧急场景是"救命级错误"——Claude 原始设计曾被明确修正，禁止回退。

---

## 2. 后端改动

### 2.1 紧急联系人持久化（C-05）

**Flyway Migration（版本号 Codex 确认当前最新 Vn，连续递增）**：

```sql
ALTER TABLE health_profiles
  ADD COLUMN emergency_contacts JSON NULL
  COMMENT '[{ name: string, phone: string, relation: "配偶"|"子女"|"父母"|"其他", priority: 1|2|3 }]，最多3个最少1个';
```

**API 端点**：

```java
// GET /health/{personaKey}/emergency-contacts
@GetMapping("/{personaKey}/emergency-contacts")
public ApiResponse<List<EmergencyContact>> getEmergencyContacts(@PathVariable String personaKey) {
    List<EmergencyContact> contacts = healthProfileRepo.findEmergencyContacts(personaKey);
    return ApiResponse.ok(contacts != null ? contacts : List.of());
}

// PUT /health/{personaKey}/emergency-contacts
@PutMapping("/{personaKey}/emergency-contacts")
public ApiResponse<Void> updateEmergencyContacts(
    @PathVariable String personaKey,
    @RequestBody @Valid EmergencyContactsRequest req
) {
    // 校验：至少 1 个，最多 3 个
    if (req.getContacts().isEmpty() || req.getContacts().size() > 3) {
        throw new ValidationException("紧急联系人至少 1 个，最多 3 个");
    }
    // 校验：priority 不重复
    Set<Integer> priorities = req.getContacts().stream()
        .map(EmergencyContact::getPriority).collect(Collectors.toSet());
    if (priorities.size() != req.getContacts().size()) {
        throw new ValidationException("联系人 priority 不可重复");
    }
    healthProfileRepo.updateEmergencyContacts(personaKey, req.getContacts());
    return ApiResponse.ok(null);
}
```

```java
// EmergencyContact.java（DTO）
public record EmergencyContact(
    String name,
    String phone,
    String relation,   // "配偶" | "子女" | "父母" | "其他"
    int priority       // 1 | 2 | 3
) {}
```

**激活完成 API 后端校验（C-05 — 防绕过）**：

> ⚠️ 前端 `AuthFlow.tsx` 的校验可被直接 API 调用绕过，后端必须同步校验。

```java
// ActivationService.java（或现有激活完成 API）
public void completeActivation(String personaKey) {
    // 校验紧急联系人不为空（至少 1 个）
    List<EmergencyContact> contacts = healthProfileRepo.findEmergencyContacts(personaKey);
    if (contacts == null || contacts.isEmpty()) {
        throw new ValidationException("激活前必须填写至少 1 名紧急联系人");
    }
    // ... 其余激活逻辑 ...
}
```

### 2.2 分级告警服务（D-10）

> ⚠️ **CRITICAL 通道**（跌倒/意识障碍）必须 SMS + 电话**立即并行**，不得串行或等待回执。

```java
// AlertPriority.java（枚举）
public enum AlertPriority {
    NORMAL,      // 仅 APP
    RED_ALERT,   // APP + SMS 立即并行（Care Gap OVERDUE）
    CRITICAL     // SMS + 电话立即并行（跌倒/意识障碍）
}
```

```java
// AlertDispatcherService.java
@Service
public class AlertDispatcherService {

    public void dispatch(String personaKey, AlertPriority priority, String message) {
        switch (priority) {
            case NORMAL -> pushService.sendAppPush(personaKey, message);
            case RED_ALERT -> {
                // APP + SMS 立即并行（不等回执）
                CompletableFuture.runAsync(() -> pushService.sendAppPush(personaKey, message));
                CompletableFuture.runAsync(() -> smsService.send(personaKey, message));
            }
            case CRITICAL -> {
                // SMS + 电话立即并行（P5 安全优先，不得串行）
                // 短信通道：无频率限制，即使电话超限仍允许发送（不得阻断文字记录）
                // 电话通道：60 分钟最多 3 次（防骚扰；超限记日志但短信照常）
                CompletableFuture.runAsync(() -> smsService.send(personaKey, message));
                if (criticalRateLimiter.allowPhoneCall(personaKey)) {
                    List<String> phones = getEmergencyPhones(personaKey);
                    CompletableFuture.runAsync(() -> phoneCallService.callChain(phones));
                } else {
                    log.warn("Phone call rate limit hit for {}, SMS still dispatched", personaKey);
                }
            }
        }
    }

    private List<String> getEmergencyPhones(String personaKey) {
        // 按 priority 升序返回所有联系人电话（priority=1 最先被拨）
        // V1：callChain 顺序尝试；V2（可选）：接通后停止，未接自动降级
        return healthProfileRepo.findEmergencyContacts(personaKey).stream()
            .sorted(Comparator.comparingInt(EmergencyContact::getPriority))
            .map(EmergencyContact::getPhone)
            .collect(Collectors.toList());
    }
}
```

**频率限流（防 CRITICAL 滥用）**：

```java
// CriticalRateLimiter.java
// 使用内存 ConcurrentHashMap（无 Redis 依赖的简单实现）
// key = personaKey, value = 最近 60 分钟内的触发时间戳列表
// 仅对电话通道限流；短信通道不受此约束
public boolean allowPhoneCall(String personaKey) {
    Instant cutoff = Instant.now().minusSeconds(3600);
    List<Instant> recent = phoneCallLog.getOrDefault(personaKey, new ArrayList<>());
    recent.removeIf(t -> t.isBefore(cutoff));
    phoneCallLog.put(personaKey, recent);
    // 电话通道限制：60 分钟内最多 3 次（短信通道无限制，见 dispatch()）
    if (recent.size() >= 3) return false;
    recent.add(Instant.now());
    return true;
}
```

### 2.3 家医端告警 UI 改动（D-10 — 医生选 priority）

家医端发送家属告警时，需要让医生选择 priority（不得自动默认为 CRITICAL）：

```java
// POST /doctor/residents/{personaKey}/alert
@PostMapping("/doctor/residents/{personaKey}/alert")
public ApiResponse<Void> sendResidentAlert(
    @PathVariable String personaKey,
    @RequestBody AlertRequest req,  // { "message": "...", "priority": "NORMAL" | "RED_ALERT" | "CRITICAL" }
    HttpServletRequest httpReq
) {
    // priority 必须由医生显式传入，后端不接受 null（拒绝自动 CRITICAL）
    if (req.getPriority() == null) {
        throw new ValidationException("告警优先级不可为空，请医生明确选择");
    }
    alertDispatcher.dispatch(personaKey, req.getPriority(), req.getMessage());
    return ApiResponse.ok(null);
}
```

---

## 3. 前端改动

### 3.1 紧急联系人表单接通后端（C-05，`AuthFlow.tsx`）

L1-6 已完成 UI 骨架，现在接通 API：

```typescript
// 加载紧急联系人
useEffect(() => {
  getEmergencyContacts(personaKey)
    .then(setContacts)
    .catch(() => setContacts([]));
}, [personaKey]);

// 保存
const handleSave = async () => {
  await updateEmergencyContacts(personaKey, contacts);
};
```

激活流程完成前强制校验：

```tsx
// AuthFlow.tsx 激活完成步骤
if (contacts.length === 0) {
  setError('请至少填写 1 名紧急联系人才能完成激活');
  return;
}
```

### 3.2 家医端告警发送 UI（D-10）

告警按钮改为三档选择，**不得预设为 CRITICAL**（默认 NORMAL）：

```tsx
const ALERT_PRIORITIES = [
  { value: 'NORMAL',     label: '普通提醒（APP）',         desc: '无时限要求' },
  { value: 'RED_ALERT',  label: '红色告警（APP + 短信）',  desc: 'Care Gap 逾期，立即并行' },
  { value: 'CRITICAL',   label: '紧急告警（短信 + 电话）', desc: '跌倒/意识障碍，立即并行' },
];

const [selectedPriority, setSelectedPriority] = useState<string>('NORMAL');

{ALERT_PRIORITIES.map(p => (
  <label key={p.value} className="flex items-start gap-3 p-2 rounded-lg cursor-pointer hover:bg-white/5">
    <input
      type="radio"
      name="alertPriority"
      value={p.value}
      checked={selectedPriority === p.value}
      onChange={() => setSelectedPriority(p.value)}
      className="mt-0.5 accent-red-500"
    />
    <div>
      <p className="text-xs font-black text-white">{p.label}</p>
      <p className="text-[9px] text-slate-400">{p.desc}</p>
    </div>
  </label>
))}

{selectedPriority === 'CRITICAL' && (
  <div className="mt-2 p-2 bg-red-500/10 border border-red-500/30 rounded-lg">
    <p className="text-[9px] text-red-300 font-bold">
      ⚠️ 紧急通道将立即拨打电话，确认为跌倒/意识障碍等紧急情况再使用
    </p>
  </div>
)}
```

---

## 4. api.ts 扩展

```typescript
export interface EmergencyContact {
  name: string;
  phone: string;
  relation: '配偶' | '子女' | '父母' | '其他';
  priority: 1 | 2 | 3;
}

export const getEmergencyContacts = (personaKey: string): Promise<EmergencyContact[]> =>
  request<EmergencyContact[]>(`/health/${personaKey}/emergency-contacts`);

export const updateEmergencyContacts = (
  personaKey: string,
  contacts: EmergencyContact[]
): Promise<void> =>
  request<void>(`/health/${personaKey}/emergency-contacts`, {
    method: 'PUT',
    body: JSON.stringify({ contacts }),
  });

export type AlertPriority = 'NORMAL' | 'RED_ALERT' | 'CRITICAL';

export const sendResidentAlert = (
  personaKey: string,
  message: string,
  priority: AlertPriority
): Promise<void> =>
  request<void>(`/doctor/residents/${personaKey}/alert`, {
    method: 'POST',
    body: JSON.stringify({ message, priority }),
  });
```

---

## 5. 验收

- [ ] `health_profiles.emergency_contacts` 列存在（Flyway migration 执行成功）
- [ ] 紧急联系人填写后刷新页面数据保留（不消失）
- [ ] 激活流程：未填联系人时前端阻止提交；**后端激活完成 API 同样返回 400**（防绕过）
- [ ] PUT 接口：联系人超过 3 个或 priority 重复返回 400
- [ ] AlertDispatcherService：NORMAL 仅发 APP；RED_ALERT 并行 APP+SMS；CRITICAL 并行 SMS+电话
- [ ] CRITICAL：短信通道无限制，即使电话超限仍发出；电话通道 60 分钟最多 3 次，超限记日志跳过
- [ ] `getEmergencyPhones()` 返回按 priority 升序的列表；`callChain()` 顺序外呼
- [ ] 家医端告警 UI 默认选 NORMAL，选 CRITICAL 时出现确认警告
- [ ] 后端拒绝 priority=null 的告警请求（400 ValidationException）

## 6. 工作量: 5h
