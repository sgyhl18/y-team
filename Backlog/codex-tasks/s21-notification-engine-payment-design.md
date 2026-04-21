# S21: 通知服务统一化 + 工单通知补全 + 支付闭环设计

> **日期**: 2026-04-10 | **状态**: S20 完成后执行
> **类型**: 上层 Codex 执行（4项）+ 下层设计文档（3项，不写代码）
> **前置**: S20 完成
> **目标**: 消灭通知硬编码→共享服务 + 工单通知补全 + 前端三态组件 + 支付/风控 PRD

---

## Context

**产品评估核心判断**（来自 S20 评估报告）：

> S20 做的是"让系统会说话"，S21 必须开始"让系统会算钱、会管人"

**当前通知机制的三个问题**：
1. 4 处 `createSystemMessage` 完全 copy-paste（CrossEndService / FollowupScheduler / StageTransitionService / WorkOrderService）
2. 所有通知文案硬编码中文字符串，不可配置、不可审计
3. 事件工单只通知患者，医生和管理端零感知

**当前前端的问题**：
- 无共享 Loading/Error/Empty 组件
- admin 模块有最佳实践（PatientsPage.tsx 的 error state + red banner + skeleton）但未提取复用
- S20 要求三态渲染，但每页独立 inline 同样的 JSX 不合理

**能力边界**：
- 5 个引擎已建（CFE/分层/CareGap/Pathway/Task），KPI 支付和风控是规则引擎中台**待开发项**
- care_gap_rules 有未使用的 `escalation_actions` JSON（含 `PUSH_NOTIFICATION` + `template`）— 规则驱动通知的天然起点
- 完整的支付闭环和风控引擎不是一个 Sprint 能完成的，S21 只做设计文档

---

## 上层：可执行（4 项，Codex 执行）

---

### S21-A: 提取共享 `SystemNotificationService`（后端）

**目标**：消灭 4 处 `createSystemMessage` copy-paste，统一为一个共享服务。

**新文件**: `backend/src/main/java/com/hgi/healtharchive/domain/followup/SystemNotificationService.java`

```java
@Service
@RequiredArgsConstructor
public class SystemNotificationService {

    private final MessageRepository messageRepository;
    private final HealthProfileRepository healthProfileRepository;
    private final DoctorProfileRepository doctorProfileRepository;

    /**
     * 发送系统通知给指定接收者
     */
    public void notify(String receiverKey, String content) {
        if (receiverKey == null || receiverKey.isBlank()) return;
        Message message = new Message();
        message.setConversationKey("system:" + receiverKey);
        message.setSenderType("SYSTEM");
        message.setSenderKey("system");
        message.setReceiverKey(receiverKey);
        message.setMessageType("SYSTEM");
        message.setContent(content);
        message.setStatus("SENT");
        message.setCreatedAt(LocalDateTime.now());
        messageRepository.save(message);
    }

    /**
     * 通知患者的主管医生（personaKey → doctorKey 自动解析）
     * 返回 doctorKey，null 表示未找到医生
     */
    public String notifyDoctor(String personaKey, String content) {
        String doctorKey = resolveDoctor(personaKey);
        if (doctorKey != null) {
            notify(doctorKey, content);
        }
        return doctorKey;
    }

    /**
     * 双端通知：同时通知患者和主管医生
     */
    public void notifyBoth(String personaKey, String patientContent, String doctorContent) {
        notify(personaKey, patientContent);
        notifyDoctor(personaKey, doctorContent);
    }

    /**
     * 查患者姓名（带 fallback）
     */
    public String getPatientName(String personaKey) {
        return healthProfileRepository.findByPersonaKey(personaKey)
                .map(HealthProfile::getName)
                .orElse("患者");
    }

    /**
     * personaKey → doctorKey 解析链
     * HealthProfile.doctorName → DoctorProfile.doctorKey
     */
    public String resolveDoctor(String personaKey) {
        return healthProfileRepository.findByPersonaKey(personaKey)
                .map(HealthProfile::getDoctorName)
                .filter(name -> name != null && !name.isBlank())
                .flatMap(doctorProfileRepository::findByName)
                .map(DoctorProfile::getDoctorKey)
                .orElse(null);
    }
}
```

**改动**：把 4 个类的 `createSystemMessage` 私有方法替换为注入 `SystemNotificationService`：

| 类 | 原方法 | 改为 |
|---|---|---|
| `CrossEndService` (line 404) | `createSystemMessage(receiverKey, content)` | `notificationService.notify(receiverKey, content)` |
| `FollowupScheduler` (line 87) | `createSystemMessage(receiverKey, content)` | `notificationService.notify(receiverKey, content)` |
| `StageTransitionService` (line 301) | `createSystemMessage(receiverKey, content)` | `notificationService.notify(receiverKey, content)` |
| `WorkOrderService` (line 152) | `sendTransitionNotification(wo)` 内联 | `notificationService.notify(wo.getPersonaKey(), content)` |

同时替换 4 个类中重复的 `resolveDoctor` 逻辑（FollowupScheduler line 72-85, StageTransitionService line 290-294）为 `notificationService.resolveDoctor()`。

**收益**：
- 通知逻辑单一入口，后续 S21-E 规则引擎化时只改这一个类
- `resolveDoctor` 逻辑统一，避免不一致

---

### S21-B: 事件工单通知补全 — 医生 + 管理端（后端）

**文件**: `backend/src/main/java/com/hgi/healtharchive/domain/workorder/WorkOrderService.java`

**现状**: `createIncidentOrder()` (line 62-89) 创建工单后零通知。S20-B 只加了通知患者。

**S21 改动**：基于 S21-A 的 `SystemNotificationService`，在 `createIncidentOrder()` 的 return 前追加三端通知：

```java
// 1. 通知患者
notificationService.notify(personaKey, "照护师已为您提交事件报告，工单" + wo.getOrderNo() + "已创建");

// 2. 通知主管医生
String patientName = notificationService.getPatientName(personaKey);
notificationService.notifyDoctor(personaKey, 
    patientName + "发生" + incidentType + "事件，工单" + wo.getOrderNo() + "已创建，请关注");

// 3. 通知管理端（receiverKey = "admin:{institutionCode}"，默认 "admin:default"）
String adminReceiver = "admin:" + (wo.getInstitutionCode() != null ? wo.getInstitutionCode() : "default");
notificationService.notify(adminReceiver, 
    "事件工单" + wo.getOrderNo() + "已创建：" + incidentType + "·" + clientName);
```

**管理端通知说明**：
- 使用 `receiverKey = "admin:{institutionCode}"`，当前默认 `admin:default`
- 管理端通过 `GET /admin/notifications` 查询 `system:admin:default` 会话
- 无需新增管理端 Controller，复用现有 message 查询机制
- 多机构部署时，每个机构有独立通知通道，零改动扩展

**依赖**：S21-A（SystemNotificationService）必须先完成

---

### S21-C: 前端三态共享组件 + 照护师/医生端 fallback 清理（前端）

**目标**：
1. 提取 Loading/Error/Empty 三个共享组件
2. 照护师端 12 页：`.catch` 改 `setError(true)`，不再 fallback 到 MOCK（**试点门槛项**）
3. 医生端 17 页：同样清理 fallback，统一三态（**同批修复**）
4. P1_Workbench stats：null + "-" 显示

**新文件**: `frontend/shared/StateViews.tsx`

```tsx
import { Loader2, AlertTriangle, Inbox } from 'lucide-react';

/** 加载中 */
export function LoadingView({ text = '加载中...' }: { text?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-gray-400">
      <Loader2 className="w-8 h-8 animate-spin mb-2" />
      <span className="text-sm">{text}</span>
    </div>
  );
}

/** 加载失败 */
export function ErrorView({ text = '数据加载失败，请刷新重试' }: { text?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-gray-400">
      <AlertTriangle className="w-8 h-8 mb-2 text-red-300" />
      <span className="text-sm">{text}</span>
    </div>
  );
}

/** 空数据 */
export function EmptyView({ text = '暂无数据' }: { text?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-gray-400">
      <Inbox className="w-8 h-8 mb-2" />
      <span className="text-sm">{text}</span>
    </div>
  );
}

/** 三态容器：自动根据 loading/error/empty 渲染对应 UI */
export function StateContainer({
  loading, error, empty, children,
  loadingText, errorText, emptyText
}: {
  loading: boolean;
  error: boolean;
  empty: boolean;
  children: React.ReactNode;
  loadingText?: string;
  errorText?: string;
  emptyText?: string;
}) {
  if (loading) return <LoadingView text={loadingText} />;
  if (error) return <ErrorView text={errorText} />;
  if (empty) return <EmptyView text={emptyText} />;
  return <>{children}</>;
}
```

---

#### S21-C-1: 照护师端 12 页（S20 遗留修复）

**通用改动模式**（以 P01_TodayTab 为例）：

```tsx
import { StateContainer } from '../../shared/StateViews';

const [orders, setOrders] = useState<VisitOrder[]>([]);
const [loading, setLoading] = useState(true);
const [error, setError] = useState(false);

useEffect(() => {
  getTodayVisits()
    .then(visits => setOrders(visits.map(visitToOrder)))
    .catch(() => setError(true))    // ← 不再 fallback 到 MOCK_ORDERS
    .finally(() => setLoading(false));
}, []);

// JSX
<StateContainer loading={loading} error={error} empty={orders.length === 0}>
  {/* 正常列表渲染 */}
</StateContainer>
```

**12 页改动清单**（全在 `frontend/caregiver/pages/`）：

| # | 文件 | 当前 .catch | 改为 | 数据类型 |
|---|---|---|---|---|
| 1 | P01_TodayTab.tsx | `.catch(() => setOrders(MOCK_ORDERS))` | `.catch(() => setError(true))` | 数组 |
| 2 | P02_OrderList.tsx | `.catch(() => setOrders(MOCK_ORDERS))` | `.catch(() => setError(true))` | 数组 |
| 3 | P03_OrderDetail.tsx | `.catch(() => 用MOCK_ORDERS找)` | `.catch(() => setError(true))` | 单对象 |
| 4 | P04_CheckIn.tsx | `.catch(() => 用MOCK_ORDERS找)` | `.catch(() => setError(true))` | 单对象 |
| 5 | P05_ClientVerify.tsx | `.catch(() => 用MOCK_ORDERS找)` | `.catch(() => setError(true))` | 单对象 |
| 6 | P06_ServiceControl.tsx | MOCK_ORDER 作为 base 合并 | 初始 null + loading | 单对象 |
| 7 | P07_ServiceItemLife.tsx | MOCK_ORDER 作为 base | 初始 null + loading | 单对象 |
| 8 | P08_ServiceItemClinical.tsx | MOCK_ITEM 作为 base | 初始 null + loading | 单对象 |
| 9 | P08b_ServiceItemBP.tsx | MOCK_ITEM 作为 base | 初始 null + loading | 单对象 |
| 10 | P08c_ServiceItemRehab.tsx | MOCK_ITEM 作为 base | 初始 null + loading | 单对象 |
| 11 | P12_ClientList.tsx | `.catch(() => setClients(MOCK_CLIENTS))` | `.catch(() => setError(true))` | 数组 |
| 12 | P13_ClientProfile.tsx | `.catch(() => 用MOCK_CLIENTS找)` | `.catch(() => setError(true))` | 单对象 |

---

#### S21-C-2: 医生端 17 页 fallback 清理

**通用改动模式**：每页加 `loading` + `error` state，删除所有 `FALLBACK_*` / `MOCK_*` 的运行时使用。

**四种 fallback 模式及对应改法**：

**模式 A：`useState(FALLBACK)` 初始状态**（P6, P7, P10）

```tsx
// 原
const [tasks, setTasks] = useState(FALLBACK_TASKS);
// 改
const [tasks, setTasks] = useState<TaskItem[]>([]);
const [loading, setLoading] = useState(true);
const [error, setError] = useState(false);

useEffect(() => {
  fetchTasks()
    .then(d => setTasks(d))
    .catch(() => setError(true))
    .finally(() => setLoading(false));
}, []);
```

**模式 B：`.catch(() => set(FALLBACK))`**（P2, P5）

```tsx
// 原
.catch(() => setAllTasks(MOCK_TASKS))
// 改
.catch(() => setError(true))
```

**模式 C：render-time `?? FALLBACK`**（P1, P8, P9, P12, P13, P14, P15, P17, P18, P21, P22, P23）

```tsx
// 原
const displayTasks = apiTasks ?? FALLBACK_TASKS;
// 改
// 删除 FALLBACK 常量引用
// 用 StateContainer 包裹：
<StateContainer loading={loading} error={error} empty={!apiTasks || apiTasks.length === 0}>
  {/* 用 apiTasks 直接渲染 */}
</StateContainer>
```

**模式 D：inline `??` 逐字段**（P8_MeHome）

```tsx
// 原
const name = profile?.name ?? '张建国';
// 改
if (loading) return <LoadingView />;
if (error || !profile) return <ErrorView />;
const name = profile.name;  // profile 已确认非 null
```

**17 页改动清单**（全在 `frontend/doctor/pages/`）：

| # | 文件 | Fallback 变量 | 模式 | 有 loading? | 有 error? |
|---|---|---|---|---|---|
| 1 | P1_Workbench.tsx | `FALLBACK_PRIORITY_TASKS` | C (render-time) | 部分 | 无 → 加 |
| 2 | P2_TaskCenter.tsx | `MOCK_TASKS` | B (.catch) | 有 | 无 → 加 |
| 3 | P5_ResidentList.tsx | `FALLBACK_RESIDENTS` | B+C (both) | 有 | 无 → 加 |
| 4 | P6_ResidentProfile.tsx | `FALLBACK_TASKS` | A (useState) | 无 → 加 | 无 → 加 |
| 5 | P7_MessageList.tsx | `FALLBACK_CHATS` | A (useState) | 无 → 加 | 无 → 加 |
| 6 | P8_MeHome.tsx | 11个 inline `??` | D (per-field) | 无 → 加 | 无 → 加 |
| 7 | P9_PerformanceStats.tsx | `records` + `qualityDimensions` | C (render-time) | 无 → 加 | 无 → 加 |
| 8 | P10_ChatWindow.tsx | `FALLBACK_MESSAGES` | A (useState) | 无 → 加 | 无 → 加 |
| 9 | P12_ResidentCosts.tsx | `MOCK_VISITS` + inline `??` 金额 | C+D (mixed) | 无 → 加 | 无 → 加 |
| 10 | P13_ResidentMeds.tsx | `MOCK_MEDS` | C (render-time) | 无 → 加 | 无 → 加 |
| 11 | P14_BatchBlue.tsx | `ALL_RESIDENTS` | C (render-time) | 无 → 加 | 无 → 加 |
| 12 | P15_TaskTracking.tsx | `tasks` (const) | C (render-time) | 有 | 无 → 加 |
| 13 | P17_SettlementDetail.tsx | `DEFAULT_RECORD` | C (render-time) | 无 → 加 | 无 → 加 |
| 14 | P18_LabReports.tsx | `reports` (const) | C (render-time) | 无 → 加 | 无 → 加 |
| 15 | P21_ResidentNotifyPreview.tsx | `notifications` (const) | C (render-time) | 无 → 加 | 无 → 加 |
| 16 | P22_TeamPanel.tsx | `FALLBACK_MEMBERS` | C (render-time) | 无 → 加 | 无 → 加 |
| 17 | P23_TeamCard.tsx | `MEMBERS` (const) | C (render-time) | 无 → 加 | 无 → 加 |

**⚠️ 注意**：FALLBACK/MOCK 常量**不删除**（保留为 dead code，demo 环境可能用），只移除运行时引用。

---

#### S21-C-3: P1_Workbench stats "-" 显示

**文件**: `frontend/doctor/pages/P1_Workbench.tsx`

不需要 StateContainer，直接改 stats 类型和 JSX：

```tsx
// 原
const [stats, setStats] = useState({ todayPending: 0, overdue: 0, completed: 0 });

// 改
const [stats, setStats] = useState<{todayPending: number|null, overdue: number|null, completed: number|null}>({
  todayPending: null, overdue: null, completed: null
});

// JSX
{stats.todayPending === null ? '-' : String(stats.todayPending).padStart(2, '0')}
```

---

### S21-D: 通知内容增强 — Gap 类型 + 质量状态（后端）

**文件**: `TaskCompletionFacade.java`（S20-A 加的通知）

**现状**（S20-A 后）：`"患者已完成「照护缺口」，照护缺口已关闭"`

**改为**：包含 Gap 类型 + 按时/超时状态

```java
// 从 task 和 gapResult 提取语义信息
String gapType = task.getGapType() != null ? task.getGapType() : "照护缺口";
String taskTitle = task.getTitle() != null ? task.getTitle() : gapType;
boolean onTime = task.getDueDate() == null || !LocalDate.now().isAfter(task.getDueDate());
String quality = onTime ? "按时完成" : "超时完成";

createSystemMessage(doctorKey,
    patientName + "已" + quality + "「" + taskTitle + "」（" + gapType + "），照护缺口已关闭");
```

**通知内容示例**：
- "李大爷已按时完成「高血压用药复查」（HTN_MED_REVIEW），照护缺口已关闭"
- "王大妈已超时完成「HbA1c 检查」（DM_LAB），照护缺口已关闭"

**说明**：需确认 `ProfileTask` 是否有 `gapType` 和 `dueDate` 字段。如果没有，从关联的 `CareGapInstance` 获取。

---

## 下层：设计文档（3 项，不写代码）

> 这三项是"让系统会算钱、会管人"的基础设施设计。
> 输出物：PRD 级设计文档，存放在 `Backlog/design-docs/` 目录。
> 目标：为生产版奠基，明确表结构 + 规则库 + 触发机制，S22+ 实现。

---

### S21-E: 通知规则引擎 PRD

**目标**：将硬编码通知升级为规则驱动。

**设计要素**：

1. **`notification_rules` 表**

| 列 | 类型 | 说明 |
|---|---|---|
| id | BIGINT PK | - |
| rule_code | VARCHAR(50) | 规则编码，如 `NR_GAP_CLOSED` |
| trigger_event | VARCHAR(50) | 触发事件：`GAP_CLOSED` / `INCIDENT_CREATED` / `STAGE_ADVANCED` / `REFERRAL_CREATED` / `FOLLOWUP_DUE` |
| condition_expr | TEXT | 条件表达式（JSON），如 `{"gap_type":"HTN_MED_REVIEW","severity":["中","高"]}` |
| receiver_type | VARCHAR(20) | `DOCTOR` / `PATIENT` / `ADMIN` / `CAREGIVER` |
| receiver_resolve | VARCHAR(50) | 解析方式：`FROM_PERSONA_DOCTOR` / `ADMIN:{institutionCode}` / `FROM_PERSONA_KEY` |
| template | TEXT | 模板：`{patientName}已完成「{taskTitle}」，{gapType}照护缺口已关闭` |
| enabled | BOOLEAN | 是否启用 |
| priority | INT | 优先级（去重用） |
| cooldown_minutes | INT | 同一 receiver + rule_code 的最小间隔（防刷屏），0=不限制 |
| dedup_key | VARCHAR(100) | 去重键模板，如 `{personaKey}:{rule_code}:{date}`，相同 key 24h 内不重复发送 |

2. **`NotificationRuleEngine`**

```
trigger_event + event_context → 查 notification_rules 表
  → 对每条规则：
    → evaluate condition_expr（event_context 是否满足条件）
    → check dedup（dedup_key 渲染后查 24h 内是否已发送）
    → check cooldown（同 receiver+rule 最近一次发送时间）
    → resolve receiver（FROM_PERSONA_DOCTOR / ADMIN:{code} / FROM_PERSONA_KEY）
    → render template（变量替换）
    → SystemNotificationService.notify()
```

3. **与 care_gap_rules.escalation_actions 的关系**

`escalation_actions` JSON 中已有 `PUSH_NOTIFICATION` + `template` 字段，但从未被消费。S21-E 的 `notification_rules` 表可以作为统一入口，care_gap 的 escalation 作为其中一类 trigger_event。

**天然起点**：现有 `care_gap_rules` 的 `escalation_actions` → 提取到 `notification_rules` 独立表

4. **CareGap 自动动作四条业务边界**（芹芹 2026-04-10 确认）

设计文档必须明确以下四条边界，S22 实现时严格遵循：

| 规则分类 | 执行模式 | 是否计入 Gap 关闭率分母 |
|---|---|---|
| **周期型过程规则**（季度随访/检验回收/年度体检/用药复核） | 到期前提醒→逾期自动建工单→超30天升级主管→质控PASS才能关gap | **是** |
| **结果型规则**（血压/血糖控制达标） | 不达标触发2周内早随访+用药复核+健康教育 | **否**（不混入过程型KPI） |
| **事件型规则**（首次控制不满意/连续两次不满意/低血糖/转诊后2周跟踪） | trigger-only：自动加急工单/升级 | **否** |
| **合并规则**（HTN+DM合并人群） | 联合随访WO_FU_COMBINED可同时关闭多条gap | — |

**关键设计约束**：一个 WO_FU_COMBINED 工单可同时关闭多条 gap，避免一位居民每季度被炸出 2-5 张工单。

5. **统一架构演进路径（重要）**

当前系统存在多处规则定义分散：`care_gap_rules`（CareGap 引擎）、`notification_rules`（通知）、未来的 `kpi_rules`（KPI）、`risk_rules`（风控）。

**S21 阶段的策略**：允许独立表，但统一设计范式（trigger_event + condition_expr + action 三段式）。

**S22+ 收敛路径**：
```
S21: notification_rules 独立表（验证 rule_def 表设计）
S22: 引入统一 event_log 表 + rule_def 抽象层
     notification_rules 迁移为 rule_def 的一种 action_type = NOTIFY
S23+: kpi_rules / risk_rules 全部基于 rule_def 扩展
     最终形成：event_log → rule_def(condition) → rule_action(NOTIFY/KPI/RISK/PAYMENT)
```

**设计约束**：S21-E 的 `notification_rules` 表结构必须与未来统一 `rule_def` 兼容：
- `trigger_event` → 未来的 `event_type`
- `condition_expr` → 未来的 `condition_json`
- 通知动作 → 未来 `rule_action` 表的 `action_type = NOTIFY`

---

### S21-F: KPI 支付闭环 PRD

**目标**：Care Gap 完成率 → KPI 绩效分 → 10% 绩效清算联动。

**设计要素**：

1. **业务逻辑**（基于 `frontend/rules/12-ltc-kpi-rules.md`）

```
Care Gap 完成 → 更新 gap_completion_rate
  → 影响 KPI 基础分（b1+b2+b3+b4 = 100）
  → 扣分/加分规则
  → 最终 KPI 分 → 绩效清算比例
```

2. **KPI 指标定义（芹芹 2026-04-10 确认权重）**

| 指标代码 | 指标名称 | 权重 | 计算公式 | 数据来源 |
|---|---|---|---|---|
| b1 | 服务完成率 | **30** | 实际服务次数 / 计划服务次数 × 30 | visit_action_execution |
| b2 | 缺口关闭率 | **35** | 已关闭Gap数 / 应关闭Gap数 × 35 | care_gap_instances |
| b3 | 服务质量评分 | **20** | SOP合规率 × 12 + 满意度 × 8 | sop_evidences + 满意度评价 |
| b4 | 及时性 | **15** | 按时完成率 × 15 | profile_tasks.dueDate |

> **权重决策理由**（芹芹）：试点最核心是"把该做的事做完并闭环"，所以 b2 缺口关闭率最高；b1 次之防止只盯结果不做过程；b3 quality_scores 目前空壳不宜压太高；b4 约束但不应高过闭环本身。

**Gap 关闭率口径**（芹芹确认）：
- 分母：当期 DUE/OVERDUE 的实例数，EXEMPT 默认不进分母
- 一个工单可关多 gap
- 工单质控 REVIEW/REJECT 默认不关 gap

**扣分规则**（从 b1+b2+b3+b4 基础分中扣除）：
- 事件报告（severity=高）：-5分/次
- 投诉：-3分/次
- 漏签到：-2分/次
- 抽检不合格：-5分/次

**加分规则**（上限 +10 分）：
- 患者好评：+2分/次
- 主动发现风险：+3分/次

3. **需要的表结构**

| 表 | 用途 |
|---|---|
| `kpi_metrics` | KPI 指标定义（指标代码、名称、权重、公式、数据源） |
| `kpi_scores` | 照护师/医生月度 KPI 总分（区分机构级 vs 个人级） |
| `kpi_score_items` | KPI 分数明细（每项指标得分 + 扣分/加分原因） |
| `settlement_calculations` | 绩效清算计算记录（KPI分→清算金额） |

**机构级 vs 个人级 KPI**：
- **个人级**：照护师/医生个人月度绩效，驱动个人薪酬绩效比例
- **机构级**：机构整体服务质量，驱动长护险拨付比例调整
- `kpi_scores.scope_type` = `INDIVIDUAL` / `INSTITUTION`

4. **与现有系统的对接点**

- `quality_scores` 表（V59）已有基础结构，但目前全是种子数据
- `settlements` 表（V59）已有结算框架，但金额为硬编码
- 需要：KPI Engine 读取 CareGap 完成率 → 自动计算分数 → 写入 quality_scores → 驱动 settlement 金额

5. **规则引擎中台依赖**

KPI 支付引擎是规则引擎中台的**待开发项**（Action Bundle / KPI支付 / 风控三个确认台都未建设）。完整实现需要先在 HGI-RuleEngine 仓库建设 KPI 确认台。

6. **影子结算策略**（芹芹 2026-04-10 确认）

S21-F 上线后**先跑 1 个结算周期"影子结算"**：只出分、不直接结钱。等 quality_scores、settlements 两张表真能稳定写数、口径对齐，再把分数和真实支付挂钩。

- `kpi_scores` 表增加 `settlement_mode` 字段：`SHADOW`（只出分）/ `LIVE`（挂钩支付）
- S23 KPI 引擎实现时默认 `settlement_mode = SHADOW`
- 切换到 `LIVE` 需芹芹手动审批

7. **与统一 rule_def 的兼容设计**

KPI 计算本质上也是规则驱动：`trigger_event = MONTH_END` → `condition = scope_type + role` → `action = CALCULATE_KPI`。S21-F 的表结构设计需与 S21-E 的 rule_def 范式对齐，确保 S23+ 可以平滑迁入统一规则引擎。

---

### S21-G: 事件风控引擎 PRD

**目标**：照护师提交事件报告 → 风控评级 → 预警/扣分/审核触发。

**设计要素**：

1. **双维度风控模型**

**维度一：服务风险**（照护质量相关）
```
incident → risk_scoring（严重程度 × 频率 × 影响范围）
  → risk_level（低/中/高/极高）
  → 触发动作：
    - 低：仅记录
    - 中：通知主管医生 + KPI 标记
    - 高：通知管理端 + KPI 扣分 + 审核工单
    - 极高：暂停服务 + 紧急审核
```

**维度二：基金风险**（支付合规相关）
```
settlement_claim → fraud_scoring（异常模式检测）
  → fraud_level（正常/可疑/高危）
  → 触发动作：
    - 正常：自动放行
    - 可疑：人工审核标记 + 抽检优先
    - 高危：暂停结算 + 稽核工单
```

**风险评分公式**（服务风险维度）：

| 因子 | 权重 | 取值范围 | 说明 |
|---|---|---|---|
| 严重程度 | 0.4 | 1-4（低/中/高/极高） | 事件报告中的 severity |
| 频率 | 0.3 | 1-4（首次/偶发/多次/频繁） | 同一照护师 90 天内同类事件次数 |
| 影响范围 | 0.2 | 1-3（个人/多人/机构） | 受影响患者数量 |
| 既往记录 | 0.1 | 1-3（无/有/严重） | 照护师历史风控记录 |

`risk_score = Σ(因子 × 权重)`，阈值：≤1.5 低 / ≤2.5 中 / ≤3.5 高 / >3.5 极高

2. **需要的表结构**

| 表 | 用途 |
|---|---|
| `risk_assessments` | 风险评估记录（含 risk_dimension = SERVICE / FUND） |
| `risk_rules` | 风控规则配置（事件类型→评级→动作） |
| `risk_actions` | 触发的风控动作记录 |
| `risk_factors` | 风控因子定义（因子名、权重、取值范围、数据源） |

3. **与现有系统的对接点**

- `incident_reports` 表已有事件报告 → 服务风险维度输入
- `work_orders` 表已有工单（可关联风控审核工单）
- `settlements` 表已有结算记录 → 基金风险维度输入
- 需要：Risk Engine 读取 incident/settlement → 评级 → 触发通知 + 工单 + KPI

4. **规则引擎中台依赖**

风控引擎也是规则引擎中台的**待开发项**。完整实现需要先建设风控确认台。

5. **与统一 rule_def 的兼容设计**

风控评级本质是：`trigger_event = INCIDENT_CREATED / SETTLEMENT_SUBMITTED` → `condition = risk_score > threshold` → `action = NOTIFY + CREATE_WORKORDER + UPDATE_KPI`。同样需与 S21-E 的 rule_def 范式对齐。

---

## 执行依赖关系

```
── 上层（可执行）─────────────────────
S21-A (SystemNotificationService) ──→ S21-B (工单通知补全)
                                  ──→ S21-D (通知内容增强)
S21-C (前端三态组件)              ──── 独立，与后端并行

── 下层（设计文档）───────────────────
S21-E (通知规则 PRD)  ──┐
S21-F (KPI 支付 PRD)  ──┼── 全部独立，可并行输出文档
S21-G (事件风控 PRD)  ──┘

── 上层 vs 下层 ──────────────────────
上层先执行，下层设计同步进行
S21-E 设计完成后，S22 实现通知规则引擎
S21-F/G 设计完成后，S23+ 实现 KPI + 风控
```

---

## 预期效果

### 上层（S21 完成后）

| 指标 | S20 后（审计修正） | S21 后 |
|---|---|---|
| L2 数据真实化 | ~73% | **~80%**（29页 fallback 清理：12照护师+17医生） |
| L3 业务闭环 | ~56% | **~62%**（事件工单三端通知 + 通知内容增强 + 通知统一） |
| 技术债 | 5处copy-paste | **1 处共享服务** |
| 前端组件化 | 无共享状态组件 | **StateContainer 覆盖 29 页** |

### 下层（设计文档，为 S22-S23 奠基）

| 设计文档 | 对应实现 | 预估 L3 提升 |
|---|---|---|
| S21-E 通知规则 PRD | S22 通知规则引擎 | +4%（通知可配置、可审计） |
| S21-F KPI 支付 PRD | S23 KPI 引擎 | +8%（支付闭环） |
| S21-G 事件风控 PRD | S24 风控引擎 | +6%（风控闭环） |

---

## 升级路线图

```
当前          S20           S21           S22           S23           S24+
──────────────────────────────────────────────────────────────────────────
"会说话"  →  "说对话"  →  "统一说"  →  "按规则说"  →  "会算钱"  →  "会管人"

硬编码通知   三态UI        共享服务      Event Bus      KPI 引擎       风控引擎
             错误≠mock     消灭copy     + 规则驱动     + 支付闭环     + 基金风控
                           paste        通知(MVP)
```

### 统一规则架构演进

```
S21: 独立表阶段
  notification_rules（通知）←── 验证 rule_def 设计范式
  S21-F/G PRD 预定义 kpi_rules / risk_rules 表结构

S22: 统一抽象层
  引入 event_log 表（所有业务事件统一记录）
  引入 rule_def 表（统一规则定义：trigger + condition + action）
  notification_rules 迁移为 rule_def 的 action_type = NOTIFY

S23: KPI 引擎
  kpi_rules 基于 rule_def 扩展（action_type = CALCULATE_KPI）
  settlement 联动

S24+: 风控 + 收敛
  risk_rules 基于 rule_def 扩展（action_type = ASSESS_RISK）
  所有规则统一管理：event_log → rule_def → rule_action
```

**设计原则**：每个阶段独立可用，但表结构预留统一字段（trigger_event / condition_expr / action_type），确保后续收敛零迁移成本。

---

## 文件改动清单

### 上层（Codex 执行）

| # | 任务 | 文件 | 改动 | 层 |
|---|---|---|---|---|
| 1 | S21-A | `SystemNotificationService.java`（新建） | 共享通知服务 + resolveDoctor | L3 |
| 2 | S21-A | CrossEndService / FollowupScheduler / StageTransitionService / WorkOrderService / TaskCompletionFacade | 删除私有 createSystemMessage，注入共享服务 | L3 |
| 3 | S21-B | `WorkOrderService.java` | createIncidentOrder 后三端通知（患者+医生+admin:default） | L3 |
| 4 | S21-C | `frontend/shared/StateViews.tsx`（新建） | LoadingView / ErrorView / EmptyView / StateContainer | L2 |
| 5 | S21-C-1 | 12 个 caregiver 页面 | `.catch` 改 `setError(true)` + StateContainer | L2 |
| 6 | S21-C-2 | 17 个 doctor 页面 | 删除 FALLBACK/MOCK 运行时引用 + 加 loading/error + StateContainer | L2 |
| 7 | S21-C-3 | `P1_Workbench.tsx` | stats 类型改 null + JSX 显示 "-" | L2 |
| 8 | S21-D | `TaskCompletionFacade.java` | Gap 关闭通知增强：gapType + 按时/超时 | L3 |

### 下层（设计文档）

| # | 任务 | 输出文件 | 内容 |
|---|---|---|---|
| 9 | S21-E | `Backlog/design-docs/notification-rule-engine.md` | 通知规则表(含条件/去重/频控) + CareGap四类边界 + 统一架构演进路径 PRD |
| 10 | S21-F | `Backlog/design-docs/kpi-payment-engine.md` | KPI 30/35/20/15权重 + Gap关闭率口径 + 影子结算 + 机构/个人双级 PRD |
| 11 | S21-G | `Backlog/design-docs/incident-risk-engine.md` | 双维度风控(服务+基金) + 评分公式 + 触发动作 PRD |

---

## 验证

### 上层验证

```bash
# 1. 编译
cd /Users/qq.huang/COPY-practice && mvn compile -pl shared-domain,backend -q

# 2. 启动 H2
mvn spring-boot:run -pl backend -Dspring-boot.run.profiles=h2 &
sleep 8

# 3. 登录
CG_TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13600136000","password":"care123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

DOC_TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13700137000","password":"doctor123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

ADMIN_TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13900139000","password":"admin123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

# 4. S21-B 验证：事件报告→三端通知
curl -s -X POST http://localhost:8080/api/v1/caregiver/incidents \
  -H "Authorization: Bearer $CG_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"clientName":"李大爷","incidentType":"跌倒","severity":"中","description":"客户在卫生间跌倒","actionsTaken":"已扶起","needSupport":true}' | python3 -c "
import sys,json; d=json.load(sys.stdin).get('data',{}); print('incident:', d.get('id'))
"

# 查患者通知
curl -s "http://localhost:8080/api/v1/messages/system:li_father" \
  -H "Authorization: Bearer $DOC_TOKEN" | python3 -c "
import sys,json
msgs = json.load(sys.stdin).get('data', [])
for m in msgs[-3:]:
    print('patient:', m.get('content','')[:60])
"

# 查医生通知
curl -s "http://localhost:8080/api/v1/doctor/conversations" \
  -H "Authorization: Bearer $DOC_TOKEN" | python3 -c "
import sys,json
convs = json.load(sys.stdin).get('data', [])
for c in convs[:3]:
    if c.get('isSystem'):
        print('doctor system:', c.get('lastMessage','')[:60])
"

# 查管理端通知（admin:default）
curl -s "http://localhost:8080/api/v1/messages/system:admin:default" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | python3 -c "
import sys,json
msgs = json.load(sys.stdin).get('data', [])
for m in msgs[-3:]:
    print('admin:', m.get('content','')[:60])
"

# 5. 前端 build
cd /Users/qq.huang/COPY-practice/frontend && npx vite build --mode shanghai

# 6. 四端登录回归
cd /Users/qq.huang/COPY-practice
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
```

### 四端 Walk-through Checklist（S21 + P1 全部完成后，芹芹人工验证）

> 前置：后端 H2 跑着，前端 dev server 跑着。逐页点开，确认"有数据"且"不是假的"。
> 判断标准：看到真实种子数据 = ✅ | 看到"暂无数据"/"加载中" = ✅ | 看到假工单/假客户/假数字 = ❌

#### 参保人端（13800138000 / demo123 → 切换 li_father）

| # | 页面 | 预期看到 | ❌ 红线 |
|---|---|---|---|
| 1 | 总览 Tab | li_father 的待办任务、HGI 分 | 不能出现编造的任务 |
| 2 | 健康 Tab | H 分雷达图、M1-M4 维度 | 维度名必须正确（不能出现"运动管理"） |
| 3 | 保障 Tab | P 分、三维诊断 | LTC 评估等级不展示（已隐藏） |
| 4 | 记录 Tab | 就医记录/检查报告 | 可以为空（种子可能没有），不能是假记录 |
| 5 | 我的 Tab | 家庭成员列表 | 保单行点击→"功能升级中"（不跳详情） |
| 6 | 血压详情 | 血压记录（可能为空） | 不能显示假的血压趋势图 |
| 7 | 疾病路径 | li_father 的卒中路径阶段 | 阶段名来自 seed |
| 8 | 随访任务 | 待完成的随访任务 | — |
| 9 | 聊天 | 系统消息 | — |

#### 医生端（13700137000 / doctor123）

| # | 页面 | 预期看到 | ❌ 红线 |
|---|---|---|---|
| 1 | P1 工作台 | stats 显示"-"（加载中）→ 真实数字或 0 | 不能显示假的 12/4/8 |
| 2 | P2 任务中心 | 种子任务列表 或 "暂无数据" | 不能显示 MOCK_TASKS 的 5 条假任务 |
| 3 | P5 居民列表 | 种子居民（li_father 等） | 不能显示 FALLBACK_RESIDENTS |
| 4 | P6 居民画像 | li_father 的任务列表 或 空 | 不能显示 FALLBACK_TASKS |
| 5 | P7 消息列表 | 系统消息会话 或 空 | 不能显示 FALLBACK_CHATS |
| 6 | P8 个人中心 | 医生真实姓名/科室 | 不能显示"张建国/主治医师"硬编码 |
| 7 | P9 绩效统计 | 种子绩效 或 加载失败 | 不能显示假的结算记录 |
| 8 | P12 费用 | 种子费用 或 空 | 不能显示 ¥12,500.40 硬编码 |
| 9 | P13 用药 | 种子用药 或 空 | 不能显示 MOCK_MEDS |
| 10 | P17 结算详情 | 种子结算 或 加载失败 | 不能显示 DEFAULT_RECORD |
| 11 | P22 团队 | 种子团队成员 或 空 | 不能显示 FALLBACK_MEMBERS |

#### 照护师端（13600136000 / care123）

| # | 页面 | 预期看到 | ❌ 红线 |
|---|---|---|---|
| 1 | P01 今日工单 | 种子访视工单 或 "暂无数据" | 不能显示王奶奶/张大爷/李阿姨假工单 |
| 2 | P02 订单列表 | 本周访视 或 空 | 同上 |
| 3 | P03 订单详情 | 点某个工单→真实详情 | 不能显示 MOCK_ORDERS 假详情 |
| 4 | P06 服务控制 | 服务项列表 | 不能混入 MOCK_ORDER 假服务项 |
| 5 | P12 客户列表 | 种子客户 或 空 | 不能显示 MOCK_CLIENTS |
| 6 | P14 个人中心 | 照护师真实信息 | 不能显示硬编码假信息 |
| 7 | P11 事件报告 | 提交→成功→三端通知 | 检查医生端和管理端是否收到 |

#### 管理端（13900139000 / admin123）

| # | 页面 | 预期看到 | ❌ 红线 |
|---|---|---|---|
| 1 | 侧边栏 | 无"工伤康复"两组、无 Dashboard、无 med-chronic | 如果还看到→P1 未生效 |
| 2 | 参保人列表 | 只有后端返回的 enrollee | 不能出现 MOCK_ENROLLEES 的 4 个演示人物 |
| 3 | 参保人详情 | li_mother 的完整画像 | — |
| 4 | 工单管理 | 种子工单 + 刚创建的事件工单 | — |
| 5 | 长护申请 | 种子申请 或 空 | — |
| 6 | 长护 KPI | 种子 KPI 或 空 | — |
| 7 | 家医团队 | 种子医生团队 | — |
| 8 | 5引擎全景 | 输入 li_mother → Pipeline 正常跑通 | 验证引擎链路不受影响 |

#### 跨端验证（业务链路）

| # | 操作 | 预期结果 |
|---|---|---|
| 1 | 照护师提交事件报告 | 患者/医生/管理端三端收到通知 |
| 2 | 医生完成一个任务 | Gap 关闭→医生收到增强通知（含 gapType + 按时/超时） |
| 3 | 管理端触发阶段评估 | li_father MAINTENANCE 保持不变（种子 CFE 一致） |
| 4 | 后端关掉再刷新页面 | 所有页面显示 ErrorView，不显示假数据 |

---

### 下层验证

设计文档由芹芹审阅确认，不需要自动验证。
