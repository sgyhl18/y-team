# S51-W3-2 · D-06 红级预警标签来源区分 + C-02 照护师暂停接单

> **决策依据**: `brainstorm-decisions.md` 第三部分 D-06 + 第四部分 C-02
> **规则文档**: `frontend/rules/08-caregap-engine.md`（Care Gap 红级触发条件）、`frontend/rules/11-ltc-risk-plan.md`（照护师可用性规则）
> **执行人**: Codex
> **范围**: 后端 2 处 + 前端 3 处

> ⚠️ **Codex 执行前必须先阅读**：
> - `08-caregap-engine.md` — Care Gap OVERDUE 的触发条件和 colorStatus 字段
> - `11-ltc-risk-plan.md` — 照护师可用性规则、暂停条件、暂停对派单的影响

---

## 1. 大白话背景

**D-06 现状问题**：居民列表和居民信息栏用同一个红色标签表示"有问题"，但两套红色含义完全不同——CARE GAP 升级到 OVERDUE 是"医疗随访断链"，LTC 硬触发的 `risk_color=RED` 是"高跌倒/感染风险"。家医看到一片红，无法判断优先级。

**D-06 修复目标**：CARE GAP OVERDUE → 🔴 红点（紧急跟进随访）。LTC `risk_color=RED` → ⚠️ 黄色三角（高护理风险）。两套信号独立渲染，一眼可区分优先级。

**C-02 现状问题**：照护师端目前没有暂停接单机制——请假/生病的照护师仍出现在派单池，运营手动跳过导致低效；也没有暂停记录供 KPI 分析。

**C-02 修复目标**：照护师可暂停接单（可选指定恢复时间），暂停期间 dispatch 跳过。管理端可查看当前暂停名单。

---

## 2. 后端改动

### 2.1 概览接口补全双信号（D-06）

**检查 `GET /health/{personaKey}/overview` 返回的字段**：当前 overview 可能已含 CARE GAP 状态，但需要确认：

```java
// HgiFacade.java — 确保 overview 同时返回两个独立信号
// 如果尚未返回，在 getOverview 中补充：
overview.put("careGapOverdue",   careGapService.hasOverdueGaps(personaKey));   // boolean
overview.put("ltcRiskColorRed",  riskEvalService.isRiskColorRed(personaKey));  // boolean
```

> **Codex 注意**：先 grep 现有 overview 返回结构，如果 `careGapOverdue` 和 `ltcRiskColorRed` 已经存在（字段名可能不同），直接复用，不新增重复字段。字段名以现有代码为准。

### 2.2 照护师暂停接单（C-02）

**Flyway Migration（版本号连续递增）**：

```sql
ALTER TABLE users
  ADD COLUMN availability_status VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE'
  COMMENT 'AVAILABLE | PAUSED';

ALTER TABLE users
  ADD COLUMN paused_until DATETIME NULL
  COMMENT 'NULL = 无限期暂停；有值 = 暂停到该时间自动恢复';

CREATE INDEX idx_users_availability ON users (availability_status);
```

**暂停/恢复接口**：

```java
// POST /caregiver/availability
// body: { "status": "PAUSED" | "AVAILABLE", "pausedUntil": "2026-04-20T18:00:00" (optional) }
@PostMapping("/caregiver/availability")
public ApiResponse<Void> updateAvailability(
    @RequestBody AvailabilityRequest req,
    HttpServletRequest httpReq
) {
    String caregiverId = jwtUtils.extractUserId(httpReq);
    userRepository.updateAvailability(caregiverId, req.getStatus(), req.getPausedUntil());
    return ApiResponse.ok(null);
}
```

**派单时跳过 PAUSED 照护师**：在 `dispatchService.dispatch()` 中加入过滤：

```java
// DispatchService.java 现有候选池过滤
List<User> candidates = userRepository.findAvailableCaregivers(region)
    .stream()
    .filter(u -> "AVAILABLE".equals(u.getAvailabilityStatus()))
    .toList();
// Scheduler 负责将过期暂停翻转为 AVAILABLE，dispatch 只认 availability_status 字段
// 这样管理端暂停名单与真实派单池视图始终一致（不存在"系统认为可派但状态显示 PAUSED"的割裂）
```

**自动恢复 Scheduler（每 30 分钟检查一次）**：

```java
@Scheduled(cron = "0 */30 * * * *")
public void autoResumePausedCaregivers() {
    LocalDateTime now = LocalDateTime.now();
    int updated = userRepository.resumeExpiredPauses(now);
    if (updated > 0) {
        log.info("Auto-resumed {} caregivers with expired pause", updated);
    }
}
```

---

## 3. 前端改动

### 3.1 居民信息栏双信号渲染（D-06，`ResidentInfoBar.tsx`）

**定位 `ResidentInfoBar.tsx`，找到现有红色预警标签渲染位置，替换为双信号逻辑**：

```tsx
{/* D-06: 两套信号独立渲染，不共用同一个红色标签 */}

{/* CARE GAP OVERDUE → 红点（医疗随访断链） */}
{resident.careGapOverdue && (
  <span className="inline-flex items-center gap-1 text-[8px] bg-red-500/20 text-red-300 px-1.5 py-0.5 rounded font-bold">
    🔴 随访逾期
  </span>
)}

{/* LTC 硬触发 risk_color=RED → 黄色三角（高护理风险） */}
{resident.ltcRiskColorRed && (
  <span className="inline-flex items-center gap-1 text-[8px] bg-amber-500/20 text-amber-300 px-1.5 py-0.5 rounded font-bold">
    ⚠️ 高护理风险
  </span>
)}
```

> **Codex**：如果 overview 字段名与 `careGapOverdue` / `ltcRiskColorRed` 不同，以 grep 到的实际字段名为准，不得硬编码不存在的字段。

### 3.2 居民列表双信号渲染（D-06，`P5_ResidentList.tsx`）

在居民列表每行的标签区应用相同的双信号逻辑：

```tsx
{/* 与 ResidentInfoBar 保持一致的双信号逻辑 */}
<div className="flex gap-1 flex-wrap">
  {resident.careGapOverdue && (
    <span className="text-[7px] bg-red-500/20 text-red-300 px-1 py-0.5 rounded font-bold">🔴 随访逾期</span>
  )}
  {resident.ltcRiskColorRed && (
    <span className="text-[7px] bg-amber-500/20 text-amber-300 px-1 py-0.5 rounded font-bold">⚠️ 高护理风险</span>
  )}
</div>
```

### 3.3 照护师端暂停接单 UI（C-02）

在照护师端"设置"或"个人信息"页增加暂停开关：

```tsx
const [availability, setAvailability] = useState<'AVAILABLE' | 'PAUSED'>('AVAILABLE');
const [pausedUntil, setPausedUntil] = useState<string>('');
const [showPauseForm, setShowPauseForm] = useState(false);

const handlePause = async () => {
  await updateCaregiverAvailability({
    status: 'PAUSED',
    pausedUntil: pausedUntil || undefined,
  });
  setAvailability('PAUSED');
  setShowPauseForm(false);
  setPausedUntil('');
};

const handleResume = async () => {
  await updateCaregiverAvailability({ status: 'AVAILABLE' });
  setAvailability('AVAILABLE');
};

<div className="flex items-center justify-between py-3 border-b border-white/5">
  <div>
    <p className="text-sm font-black text-white">接单状态</p>
    <p className="text-[9px] text-slate-400">
      {availability === 'PAUSED' ? '暂停中，不接收新订单' : '正常接单'}
    </p>
  </div>
  {availability === 'AVAILABLE' ? (
    <button
      onClick={() => setShowPauseForm(true)}
      className="px-3 py-1.5 rounded-lg text-xs font-bold bg-red-500/20 text-red-300"
    >
      暂停接单
    </button>
  ) : (
    <button
      onClick={handleResume}
      className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-500/20 text-emerald-300"
    >
      恢复接单
    </button>
  )}
</div>

{/* 点击"暂停接单"后展示恢复时间填写和确认表单 */}
{showPauseForm && (
  <div className="mt-2 p-3 bg-white/5 rounded-xl">
    <p className="text-[9px] text-slate-400 mb-1">恢复时间（选填，空=无限期暂停）</p>
    <input
      type="datetime-local"
      value={pausedUntil}
      onChange={e => setPausedUntil(e.target.value)}
      className="w-full text-xs bg-white/5 text-white rounded-lg px-3 py-2 border border-white/10 mb-2"
    />
    <div className="flex gap-2">
      <button
        onClick={handlePause}
        className="flex-1 py-2 bg-red-500 text-white font-bold text-xs rounded-lg"
      >
        确认暂停
      </button>
      <button
        onClick={() => { setShowPauseForm(false); setPausedUntil(''); }}
        className="flex-1 py-2 bg-white/10 text-slate-300 text-xs rounded-lg"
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
// D-06: overview 已有字段扩展（字段名以后端实际返回为准）
export interface OverviewData {
  // ... 现有字段 ...
  careGapOverdue?: boolean;   // 有 CARE GAP 升级到 OVERDUE
  ltcRiskColorRed?: boolean;  // LTC 硬触发 risk_color = 'RED'
}

// C-02: 照护师可用性
export type AvailabilityStatus = 'AVAILABLE' | 'PAUSED';

export const updateCaregiverAvailability = (body: {
  status: AvailabilityStatus;
  pausedUntil?: string;  // ISO 8601
}): Promise<void> =>
  request<void>('/caregiver/availability', {
    method: 'POST',
    body: JSON.stringify(body),
  });
```

---

## 5. 验收

- [ ] 居民信息栏：CARE GAP OVERDUE 显示红点"随访逾期"；LTC risk_color=RED 显示黄色三角"高护理风险"
- [ ] 两个信号可同时显示（都满足时各自独立出现）
- [ ] 居民列表 P5_ResidentList 信号与信息栏一致
- [ ] 以前单一红色标签的场景不再存在（全部替换为双信号逻辑）
- [ ] `users.availability_status` 和 `users.paused_until` 列存在
- [ ] 照护师 PAUSED 时，dispatch 不会将其纳入候选池
- [ ] `paused_until` 过期后，Scheduler 自动恢复（日志可见）
- [ ] 照护师端 UI 可切换接单/暂停状态，选填恢复时间

## 6. 工作量: 4h
