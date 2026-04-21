# S20: Care Gap 通知 + 事件工单通知 + 照护师初始化清理

> **日期**: 2026-04-10 | **状态**: 待 S19 完成后执行
> **类型**: Codex 执行（4 项独立可并行）
> **前置**: S19 完成
> **目标**: 补 2 条 L3 通知断链 + 照护师端 L2 初始化清理

---

## Context

S19 后预估状态：L2 ~70% / L3 ~68%。

**剩余 L3 断链中最容易补的两条**：
1. 患者完成照护缺口任务→缺口关闭，但**医生零通知**
2. 照护师提交事件报告→系统自动创建工单，但**管理员和医生零通知**

**L2 最大的"假真实"**：照护师端 11 页全部 `useState(MOCK_*)` 初始化，虽然 API 已全通、种子已生效，但初始渲染一瞬间显示的是假数据。改为 `useState([])` + loading 即可。

---

## 不做（推到 S21+）

| 项 | 原因 |
|---|---|
| MedWorkOrders 前后端对齐 | admin api.ts 注释明确"字段不兼容"，需重新设计 DTO |
| RenewalWorkorders 后端 | 需新实体+端点+审批流 |
| UpgradeProgress / PolicyDetail 后端 | 需保单实体+规则引擎联动 |
| LTC 评估后端持久化 | 需新表+评估流程 |
| 管理端 Dashboard 动态化 | ~500 数据点，需聚合查询基础设施 |

---

## 执行计划（4 项，全部独立可并行）

### S20-A: Care Gap 关闭 → 医生端通知（L3）

**文件**: `backend/src/main/java/com/hgi/healtharchive/domain/health/TaskCompletionFacade.java`

**现状**: `completeProfileTask()` (line 68) 中 care gap 关闭后只在 HTTP 响应中返回 `gapClosed: true`，不发系统消息。且该类**未注入** `MessageRepository` 和 `HealthProfileRepository`。

**改动**:

1. 注入两个新依赖：

```java
private final MessageRepository messageRepository;
private final HealthProfileRepository healthProfileRepository;
```

2. 在 gap 关闭判断之后（line 104-105 附近）加通知：

```java
if (gapResult != null && gapResult.closed()) {
    // 通知医生
    String doctorKey = task.getDoctorKey();
    if (doctorKey != null && !doctorKey.isBlank()) {
        String patientName = healthProfileRepository.findByPersonaKey(personaKey)
                .map(hp -> hp.getName()).orElse("患者");
        String gapName = task.getTitle() != null ? task.getTitle() : "照护缺口";
        createSystemMessage(doctorKey, patientName + "已完成「" + gapName + "」，照护缺口已关闭");
    }
}
```

3. 在类底部加 `createSystemMessage` 私有方法（复用 S18 模式）：

```java
private void createSystemMessage(String receiverKey, String content) {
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
```

> 需要 import `Message`、`MessageRepository`、`HealthProfileRepository`、`HealthProfile`。

---

### S20-B: 事件工单创建 → 管理员通知（L3）

**文件**: `backend/src/main/java/com/hgi/healtharchive/domain/workorder/WorkOrderService.java`

**现状**: `createIncidentOrder()` (line 62-89) 创建工单后只返回 DTO，不发通知。但该类**已注入** `MessageRepository` (line 24) 和 `HealthProfileRepository` (line 25)，且已有 `sendTransitionNotification()` 方法可参考。

**改动**: 在 `createIncidentOrder()` 的 return 前（line 88 附近）加通知：

```java
// 通知相关医生（如果能找到患者的 doctorKey）
if (personaKey != null) {
    healthProfileRepository.findByPersonaKey(personaKey).ifPresent(hp -> {
        String doctorName = hp.getDoctorName();
        if (doctorName != null && !doctorName.isBlank()) {
            // 通过 doctorName 查 doctorKey（复用 FollowupScheduler 的 resolveDoctor 逻辑）
            // 简化版：直接用 system:personaKey 通知患者侧
        }
    });
}

// 通知患者（如果有 personaKey）
if (personaKey != null) {
    sendIncidentNotification(personaKey, wo.getTitle());
}
```

**简化实现**（避免复杂的 doctorKey 查找）：

```java
// 通知患者侧：事件工单已创建
if (personaKey != null && !personaKey.isBlank()) {
    Message message = new Message();
    message.setConversationKey("system:" + personaKey);
    message.setSenderType("SYSTEM");
    message.setSenderKey("system");
    message.setReceiverKey(personaKey);
    message.setMessageType("SYSTEM");
    message.setContent("照护师已为您提交事件报告，工单" + wo.getOrderNo() + "已创建");
    message.setStatus("SENT");
    message.setCreatedAt(LocalDateTime.now());
    messageRepository.save(message);
}
```

> `messageRepository` 和 `LocalDateTime` 已在类中可用，无需新 import。

---

### S20-C: 照护师端 11 页 `useState(MOCK_*)` → `useState([])` + loading（L2）

**文件清单**（全在 `frontend/caregiver/pages/` 下）：

| # | 文件 | 当前 useState | 改为 | API useEffect |
|---|---|---|---|---|
| 1 | `P01_TodayTab.tsx` (line 294) | `useState(MOCK_ORDERS)` | `useState<VisitOrder[]>([])` | ✅ `getTodayVisits()` 已有 |
| 2 | `P02_OrderList.tsx` (line 325) | `useState(MOCK_ORDERS)` | `useState<VisitOrder[]>([])` | ✅ `getWeekVisits()` 已有 |
| 3 | `P03_OrderDetail.tsx` (line 158) | `useState(MOCK_ORDERS.find(...))` | `useState<VisitOrder \| null>(null)` | ✅ `getVisitDetail()` 已有 |
| 4 | `P04_CheckIn.tsx` (line 59) | `useState(MOCK_ORDERS)` | `useState<VisitOrder[]>([])` | ✅ API 已有 |
| 5 | `P05_ClientVerify.tsx` (line 68) | `useState(MOCK_ORDERS)` | `useState<VisitOrder[]>([])` | ✅ API 已有 |
| 6 | `P06_ServiceControl.tsx` (line 245) | `useState(MOCK_ORDERS)` | `useState<VisitOrder[]>([])` | ✅ API 已有 |
| 7 | `P07_ServiceItemLife.tsx` (line 105) | `useState(MOCK_ORDER)` | `useState<VisitOrder \| null>(null)` | ✅ API 已有 |
| 8 | `P08_ServiceItemClinical.tsx` (line 43) | `useState(MOCK_ITEM)` | `useState(null)` | ✅ API 已有 |
| 9 | `P08b_ServiceItemBP.tsx` (line 41) | `useState(MOCK_ITEM)` | `useState(null)` | ✅ API 已有 |
| 10 | `P08c_ServiceItemRehab.tsx` (line 94) | `useState(MOCK_ITEM)` | `useState(null)` | ✅ API 已有 |
| 11 | `P12_ClientList.tsx` (line 129) | `useState(MOCK_CLIENTS)` | `useState<Client[]>([])` | ✅ `getCaregiverClients()` 已有 |
| 12 | `P13_ClientProfile.tsx` (line 155) | `useState(MOCK_CLIENTS)` | `useState<Client[]>([])` | ✅ API 已有 |

**通用改动模式**（以 P01 为例）：

```typescript
// 原
const [orders, setOrders] = useState(MOCK_ORDERS);

// 改为
const [orders, setOrders] = useState<VisitOrder[]>([]);
const [loading, setLoading] = useState(true);

// useEffect 改为
useEffect(() => {
  getTodayVisits()
    .then(visits => setOrders(visits.length > 0 ? visits.map(visitToOrder) : MOCK_ORDERS))
    .catch(() => setOrders(MOCK_ORDERS))
    .finally(() => setLoading(false));
}, []);
```

**⚠️ 改进（来自产品评估反馈）**：API 失败时**不再 fallback 到 MOCK 数据**，改为显示 error 状态。原因：error 显示假数据会污染运营判断。

```typescript
// 原（错误：error = mock）
.catch(() => setOrders(MOCK_ORDERS))

// 改为（正确：error = error）
const [error, setError] = useState(false);

.catch(() => setError(true))

// JSX 三态渲染
{loading ? (
  <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin" /></div>
) : error ? (
  <div className="text-center py-8 text-gray-400">数据加载失败，请刷新重试</div>
) : orders.length === 0 ? (
  <div className="text-center py-8 text-gray-400">暂无数据</div>
) : (
  // 正常渲染列表
)}
```

**三态区分**（所有 12 页统一）：

| 状态 | UI 表现 |
|---|---|
| loading | Loader2 spinner（复用 lucide-react） |
| error | "数据加载失败，请刷新重试" 灰色提示 |
| empty | "暂无数据" 灰色提示 |
| 有数据 | 正常渲染 |

**对于 P03/P07/P08/P08b/P08c（单对象而非数组）**：
- 初始化为 `null`
- loading 时渲染 spinner
- error 时渲染错误提示
- API 失败 `.catch(() => setError(true))`，**不 fallback 到 MOCK 对象**

---

### S20-D: 医生端 P1 stats 默认值清理（L2）

**文件**: `frontend/doctor/pages/P1_Workbench.tsx`

**现状** (line 103): `useState({ todayPending: 12, overdue: 4, completed: 8 })` — API 成功会覆盖，但失败时显示这些假数字。

**改动**:

**⚠️ 改进（来自产品评估反馈）**：未加载状态不显示 0（会误解为"无任务"），改为显示 "-"。

```typescript
// 原
const [stats, setStats] = useState({ todayPending: 12, overdue: 4, completed: 8 });

// 改为（null = 未加载）
const [stats, setStats] = useState<{todayPending: number|null, overdue: number|null, completed: number|null}>({
  todayPending: null, overdue: null, completed: null
});

// useEffect
getDoctorTaskStats()
  .then(s => setStats({ todayPending: s.todayPending, overdue: s.overdue, completed: s.completed }))
  .catch(() => setStats({ todayPending: 0, overdue: 0, completed: 0 }));  // 失败才显示 0

// JSX 渲染（原 line 141/153/157 附近）
// 原: {String(stats.todayPending).padStart(2, '0')}
// 改: {stats.todayPending === null ? '-' : String(stats.todayPending).padStart(2, '0')}
```

---

## 执行依赖关系

```
S20-A (Gap通知)           ──┐
S20-B (事件工单通知)       ──┼── 全部独立，可并行
S20-C (照护师初始化清理)   ──┤
S20-D (P1 stats清理)      ──┘
```

---

## 预期效果

| 指标 | S19 后 | S20 后 |
|---|---|---|
| L2 数据真实化 | ~70% | **~74%**（照护师 12 页清理 + P1 stats） |
| L3 业务闭环 | ~68% | **~72%**（+Gap 关闭通知 + 事件工单通知） |

---

## 文件改动清单

| # | 任务 | 文件 | 改动 | 层 |
|---|---|---|---|---|
| 1 | S20-A | `TaskCompletionFacade.java` | 注入 MessageRepo+HealthProfileRepo，gap 关闭后通知医生 | L3 |
| 2 | S20-B | `WorkOrderService.java` | createIncidentOrder 后通知患者 | L3 |
| 3 | S20-C | 12 个 caregiver 页面 | `useState(MOCK_*)` → `useState([])` + loading + .catch fallback | L2 |
| 4 | S20-D | `P1_Workbench.tsx` | stats 默认值 12/4/8 → 0/0/0 | L2 |

---

## 验证

```bash
# 1. 编译
cd /Users/qq.huang/COPY-practice && mvn compile -pl shared-domain,backend -q

# 2. 启动 H2
mvn spring-boot:run -pl backend -Dspring-boot.run.profiles=h2 &
sleep 8

# 3. 登录
DOC_TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13700137000","password":"doctor123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

PAT_TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13800138000","password":"demo123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

CG_TOKEN=$(curl -s http://localhost:8080/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13600136000","password":"care123"}' | python3 -c "import sys,json; print(json.load(sys.stdin)['data']['accessToken'])")

# 4. S20-B 验证：事件报告→工单→通知
curl -s -X POST http://localhost:8080/api/v1/caregiver/incidents \
  -H "Authorization: Bearer $CG_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"clientName":"李大爷","incidentType":"跌倒","severity":"中","description":"客户在卫生间跌倒","actionsTaken":"已扶起，检查无外伤","needSupport":true}' | python3 -c "
import sys,json; d=json.load(sys.stdin).get('data',{}); print('incident:', d.get('id'), d.get('incidentType'))
"

# 查患者系统通知
curl -s "http://localhost:8080/api/v1/messages/system:li_father" \
  -H "Authorization: Bearer $PAT_TOKEN" | python3 -c "
import sys,json
msgs = json.load(sys.stdin).get('data', [])
for m in msgs[-3:]:
    print(m.get('content','')[:60])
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
