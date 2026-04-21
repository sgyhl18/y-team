# S51-W2-4b · C-04 异常上报 + C-07 一键拨号

> **决策依据**: `brainstorm-decisions.md` 第四部分 C-04 / C-07
> **规则文档**: `frontend/rules/12-ltc-kpi-rules.md`（b2 加分规则）、`frontend/rules/11-ltc-risk-plan.md`（照护师可用性）
> **执行人**: Codex
> **范围**: 后端 2 个接口 + 前端 2 处改动

---

## 1. 大白话背景

**C-04 现状问题**：上报"需同伴到场支援"的触发条件是体重阈值（如 > 70kg）——这是错误的。OSHA Safe Patient Handling 明确禁止用单一体重阈值，实际触发应基于照护场景（跌倒现场、翻身移位存在安全风险、意识障碍等）。同时，原方案 KPI 双方加分没有防刷分机制。

**C-04 修复目标**：上报 UI 改为场景勾选（4 个固定场景），**删除所有体重阈值判断**。后端 Spring Event Bus 广播到同区域照护师端。支援接受后 KPI **双方加分**，但加入防刷分守护：
- 同一 `visitId` 只能触发一次加分
- 加分须附带完成证明（后续扩展）
- 每月奖励上限由 `12-ltc-kpi-rules.md` 规定（Codex 执行前读取上限值）

**C-07 现状问题**："一键拨号"按钮点击后不知道打给谁，没有按 `emergency_contacts` 优先级排序。

**C-07 修复目标**：按 `health_profiles.emergency_contacts` 的 `priority` 字段排序，优先显示 `priority=1` 联系人。  
> ⚠️ **移动端 `tel:` 协议限制**：`window.location.href = tel:` 会离开浏览器或触发系统拨号，**无法在代码中检测呼叫是否失败**。  
> **禁止实现"自动尝试下一个联系人"**——这在移动 Web 上不可行。正确做法：展示 priority=1 联系人，用户手动切换到 priority=2。

---

## 2. 后端改动

### 2.1 上报异常接口（C-04）

```java
// POST /caregiver/visits/{visitId}/support-request
@PostMapping("/caregiver/visits/{visitId}/support-request")
public void requestSupport(
    @PathVariable String visitId,
    @RequestBody @Valid SupportRequestBody req,
    // { "scenarios": ["FALL", "TRANSFER_RISK", "CONSCIOUSNESS_DISORDER", "AGITATION"] }
    HttpServletRequest httpReq
) {
    String requestorId = jwtUtils.extractUserId(httpReq);

    // 记录协作事件
    visitRecordRepo.addSupportRequest(visitId, requestorId, req.getScenarios());

    // 广播到同区域照护师端（复用 Spring Event Bus）
    eventPublisher.publishEvent(new SupportNeededEvent(
        visitId,
        req.getScenarios(),
        requestorId,
        locationService.getRegion(requestorId)
    ));

    // 请求方不触发 KPI，仅广播。加分在接受时发生（见 support-accept 接口）
}
```

**支援接受接口（含防刷分守护）**：

```java
// POST /caregiver/visits/{visitId}/support-accept
@PostMapping("/caregiver/visits/{visitId}/support-accept")
public void acceptSupport(
    @PathVariable String visitId,
    HttpServletRequest httpReq
) {
    String acceptorId = jwtUtils.extractUserId(httpReq);

    // 防刷分守护 1：同一 visitId 只能加分一次
    boolean alreadyScored = kpiService.hasCollabBonusForVisit(visitId);
    if (alreadyScored) {
        throw new ValidationException("该任务已有协作加分记录");
    }

    // 防刷分守护 2：每月奖励上限（上限值读 12-ltc-kpi-rules.md）
    // Codex: 读规则文档确认 monthly_collab_bonus_cap 值，不得自行编造
    int monthlyBonusUsed = kpiService.getMonthlyCollabBonusUsed(acceptorId);
    int cap = kpiConfig.getMonthlyCollabBonusCap();  // 读配置，Codex 从规则文档取值
    if (monthlyBonusUsed >= cap) {
        log.info("Collab bonus cap reached for {}, skipping KPI bonus", acceptorId);
        // 不报错——服务继续，只是不再加分
    } else {
        // 记录协作事件
        visitRecordRepo.addAcceptor(visitId, acceptorId);

        // KPI 双方加分（鼓励互助文化）
        kpiService.addB2Bonus(acceptorId,  "SUPPORT_COLLABORATION_ACCEPTED",  visitId);
        kpiService.addB2Bonus(
            visitRecordRepo.getRequestorId(visitId),
            "SUPPORT_COLLABORATION_REQUESTED",
            visitId
        );
    }
}
```

### 2.2 一键拨号呼叫日志（C-07）

```java
// POST /caregiver/incidents/{incidentId}/call-log
// 记录每次拨号尝试（由前端在拨号后调用）
@PostMapping("/caregiver/incidents/{incidentId}/call-log")
public void logCallAttempt(
    @PathVariable String incidentId,
    @RequestBody CallLogRequest req,  // { "phone": "...", "relation": "配偶" }
    HttpServletRequest httpReq
) {
    String caregiverId = jwtUtils.extractUserId(httpReq);
    incidentLogRepo.save(IncidentCallLog.builder()
        .incidentId(incidentId)
        .caregiverId(caregiverId)
        .phone(req.getPhone())
        .relation(req.getRelation())
        .calledAt(LocalDateTime.now())
        .build()
    );
}
```

---

## 3. 前端改动

### 3.1 异常上报场景勾选（C-04）

**删除所有体重数字和重量阈值判断**，改为场景勾选：

```tsx
// ⚠️ 确认现有代码中是否存在体重阈值（如 > 70、weight > xxx），全部删除
const SUPPORT_SCENARIOS = [
  { id: 'FALL',                   label: '跌倒现场' },
  { id: 'TRANSFER_RISK',          label: '翻身/移位存在安全风险' },
  { id: 'CONSCIOUSNESS_DISORDER', label: '意识障碍' },
  { id: 'AGITATION',              label: '攻击/躁动行为' },
];

const [selectedScenarios, setSelectedScenarios] = useState<string[]>([]);

const toggleScenario = (id: string) =>
  setSelectedScenarios(prev =>
    prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]
  );

{SUPPORT_SCENARIOS.map(s => (
  <label key={s.id} className="flex items-center gap-2 py-1.5 cursor-pointer">
    <input
      type="checkbox"
      checked={selectedScenarios.includes(s.id)}
      onChange={() => toggleScenario(s.id)}
      className="w-4 h-4 accent-red-500"
    />
    <span className="text-sm text-white">{s.label}</span>
  </label>
))}

<button
  onClick={() => requestSupport(visitId, selectedScenarios)}
  disabled={selectedScenarios.length === 0}
  className="w-full py-2 bg-red-500 text-white font-black rounded-xl mt-3 disabled:opacity-40"
>
  请求同伴支援
</button>
```

### 3.2 一键拨号（C-07）

> ⚠️ `window.location.href = tel:` 触发系统拨号后浏览器失去控制权。**不得实现自动尝试下一联系人**——移动端无法检测通话是否接通或失败。

```tsx
// 按 priority 排序，展示所有联系人，用户手动切换
const handleCallContact = async (contact: EmergencyContact) => {
  // 记录拨号尝试（后端留存审计记录）
  await logCallAttempt(incidentId, { phone: contact.phone, relation: contact.relation });
  // 触发系统拨号
  window.location.href = `tel:${contact.phone}`;
};

// UI：优先展示 priority=1，其余折叠（用户点"其他联系人"才展开）
const sortedContacts = [...contacts].sort((a, b) => a.priority - b.priority);
const primaryContact = sortedContacts[0];
const fallbackContacts = sortedContacts.slice(1);

{primaryContact && (
  <div className="p-3 bg-white/5 rounded-xl">
    <p className="text-[9px] text-slate-400">紧急联系人（priority 1）</p>
    <p className="text-sm font-black text-white">{primaryContact.name}</p>
    <p className="text-[10px] text-slate-300">{primaryContact.relation}</p>
    <button
      onClick={() => handleCallContact(primaryContact)}
      className="mt-2 w-full py-2 bg-red-500 text-white font-black rounded-xl text-sm"
    >
      拨打 {primaryContact.phone}
    </button>
  </div>
)}

{fallbackContacts.length > 0 && (
  <details className="mt-2">
    <summary className="text-[9px] text-slate-400 cursor-pointer">其他联系人</summary>
    {fallbackContacts.map(contact => (
      <div key={contact.phone} className="mt-1 p-2 bg-white/5 rounded-lg flex items-center justify-between">
        <div>
          <p className="text-xs text-white">{contact.name} <span className="text-slate-400">{contact.relation}</span></p>
          <p className="text-[9px] text-slate-400">{contact.phone}</p>
        </div>
        <button
          onClick={() => handleCallContact(contact)}
          className="text-[10px] text-blue-300 px-2 py-1 border border-blue-300/30 rounded"
        >
          拨打
        </button>
      </div>
    ))}
  </details>
)}
```

---

## 4. api.ts 扩展

```typescript
// 支援请求
export const requestSupport = (visitId: string, scenarios: string[]): Promise<void> =>
  request<void>(`/caregiver/visits/${visitId}/support-request`, {
    method: 'POST',
    body: JSON.stringify({ scenarios }),
  });

export const acceptSupport = (visitId: string): Promise<void> =>
  request<void>(`/caregiver/visits/${visitId}/support-accept`, { method: 'POST' });

// 拨号日志
export const logCallAttempt = (
  incidentId: string,
  body: { phone: string; relation: string }
): Promise<void> =>
  request<void>(`/caregiver/incidents/${incidentId}/call-log`, {
    method: 'POST',
    body: JSON.stringify(body),
  });
```

---

## 5. 验收

- [ ] "需同伴支援"上报页面不含任何体重数字或重量阈值
- [ ] 上报场景至少选 1 个才能提交（按钮 `disabled` 直到勾选）
- [ ] 支援接受后双方 KPI 均加分（非扣分）
- [ ] 同一 `visitId` 重复接受支援时，第 2 次接口返回 400（已有加分记录）
- [ ] 超过月度加分上限时，服务继续（不报错），但不再追加 KPI 奖励（日志可见）
- [ ] 一键拨号默认展示 priority=1 联系人姓名+关系+电话
- [ ] 点击拨打按钮触发 `tel:` 协议，同时向后端记录呼叫日志
- [ ] 其他联系人折叠展示，用户手动选择，**无自动切换逻辑**

## 6. 工作量: 4h
