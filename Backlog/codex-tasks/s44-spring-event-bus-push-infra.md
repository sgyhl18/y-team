# S44: L4 运营化 — Spring Event 事件总线 + 推送基建 + CityConfig 保存

> **日期**: 2026-04-12 | **状态**: 待执行 | **修订**: v2（采纳评审反馈4条）
> **类型**: 后端架构升级（中风险，改现有调用链路，但不改业务语义）
> **前置**: S43 完成（health_event_log 升级 + 8核心埋点已就位）
> **对应台账**: D1-11（事件总线）+ D1-12（推送通知骨架）+ D1-13（CityConfig 保存）
> **目标**: 把现有 10+ 处同步跨域调用解耦为 Spring Event；建立推送通知骨架（WebSocket/SSE）；补 CityConfig PUT 端点
> **核心原则**: 语义不变、行为不变、只改调用方式；先解耦最深的链路；推送本期只建骨架不做前端消费

---

## v2 修订记录（基于评审反馈）

| # | 采纳 | 内容 | 变更位置 |
|---|---|---|---|
| 1 | ✅ | 明确强一致（BEFORE_COMMIT）vs 弱一致（AFTER_COMMIT）链路划分 | S44-B/C/D + 新增一致性矩阵 |
| 2 | ✅ | 防事件循环：DomainEvent 加 `chainId`，Listener 加重入检测 | S44-A |
| 3 | ✅ | DomainEvent 基类加 `triggerSource`（MANUAL/AUTO/REPLAY/VITAL） | S44-A |
| 4 | ✅ | Push 失败隔离：try-catch + log，不影响 DB 主流程 | S44-E |
| — | ❌ | 线程池业务限流 | 当前 5 persona 演示系统，CallerRunsPolicy 已足够 |
| — | ❌ | CityConfigChangedEvent | 无缓存层/无规则引擎联动，过早抽象 |

---

## 现状盘点

### 事件基础设施：零

| 资产 | 状态 |
|---|---|
| `@EventListener` / `@TransactionalEventListener` | **0 个** |
| `ApplicationEventPublisher` | **0 处注入** |
| `ApplicationEvent` 子类 | **0 个** |
| `@EnableAsync` | **不存在** |
| `@Async` | **0 个** |

### 同步链路深度排名（核心解耦目标）

| 优先级 | 链路入口 | 同步深度 | 跨域 Service 调用数 | 核心风险 |
|---|---|---|---|---|
| **P0** | `HealthService.recordVital()` | ~10层 | 8+ | 一次血压记录 → 自动完成任务 → 发放权益 → 关闭Gap → 关联Gap级联 → HGI重算 → 阶段推导 → 5+通知 |
| **P1** | `TaskCompletionFacade.completeProfileTask()` | ~7层 | 6+ | 权益+Gap关闭+HGI重算+阶段推导+通知，全同步 |
| **P2** | `DueReminderService` / `OverdueTransitionService` | ~5层（批量） | 3+ | 批量遍历所有实例，每个触发完整派发链 |
| P3 | `AdminCareGapService.dispatchGapToDoctor()` | ~4层 | 2+ | Task创建+幂等+审计 |
| P4 | `StageTransitionService.evaluateTransitions()` | ~3层 | 2+ | 已在 Chain 3 尾部被调用 |
| P5 | `WorkOrderService.createIncidentOrder()` | ~3层 | 2+ | WorkOrder+3通知+审计 |
| P6 | `AppointmentService.create()` | ~3层 | 2+ | 预约+消息+任务+通知+审计 |

### 通知基础设施：仅 DB 写入

| 组件 | 状态 |
|---|---|
| `SystemNotificationService` | 只写 Message 表，无推送 |
| `MessageService` | Pull-based 收件箱，无推送 |
| WebSocket / SSE | **不存在** |
| FCM / SMS / Email | **不存在** |

### CityConfig：只读

| 组件 | 状态 |
|---|---|
| `GET /admin/city-configs` | ✅ 已有 |
| `PUT /admin/city-configs/{code}` | **不存在** |
| 前端保存按钮 | 有UI无onClick / 显示"后端对接后生效" |

---

## 执行计划（6步）

### S44-A: Spring Event 基础设施搭建

**新建文件**：

1. **`infrastructure/event/EventBusConfig.java`** — `@Configuration` + `@EnableAsync` + `ThreadPoolTaskExecutor` bean

```java
@Configuration
@EnableAsync
public class EventBusConfig {
    @Bean("eventExecutor")
    public TaskExecutor eventExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(2);
        executor.setMaxPoolSize(4);
        executor.setQueueCapacity(100);
        executor.setThreadNamePrefix("event-");
        executor.setRejectedExecutionHandler(new ThreadPoolExecutor.CallerRunsPolicy());
        return executor;
    }
}
```

2. **`infrastructure/event/DomainEvent.java`** — 基础事件类

**v2 新增**：`triggerSource`（区分手动/自动/重放/体征触发）+ `chainId`（防事件循环）

```java
public abstract class DomainEvent {
    private final String personaKey;
    private final String triggerSource;   // MANUAL / AUTO / REPLAY / VITAL / BATCH
    private final String chainId;         // UUID，同一事件链共享，防循环
    private final LocalDateTime occurredAt;

    protected DomainEvent(String personaKey, String triggerSource, String chainId) {
        this.personaKey = personaKey;
        this.triggerSource = triggerSource;
        this.chainId = chainId != null ? chainId : UUID.randomUUID().toString();
        this.occurredAt = LocalDateTime.now();
    }
    // getters, no setters
}
```

3. **`infrastructure/event/EventChainGuard.java`** — 防循环守卫（ThreadLocal）

```java
public class EventChainGuard {
    private static final ThreadLocal<Set<String>> PROCESSED = ThreadLocal.withInitial(HashSet::new);

    /** 返回 true 表示此 chainId+eventType 已处理过，应跳过 */
    public static boolean alreadyProcessed(String chainId, String eventType) {
        String key = chainId + ":" + eventType;
        return !PROCESSED.get().add(key);
    }

    public static void clear() { PROCESSED.remove(); }
}
```

**Listener 使用方式**：
```java
@TransactionalEventListener
public void onTaskCompleted(TaskCompletedEvent event) {
    if (EventChainGuard.alreadyProcessed(event.getChainId(), "HGI_RECALC")) return;
    // ... 正常处理
}
```

4. **5个具体事件类**（按解耦优先级）：

| 事件类 | 发布点 | 携带数据（含 v2 新增字段） |
|---|---|---|
| `TaskCompletedEvent` | TaskCompletionFacade | personaKey, triggerSource, chainId, taskId, taskType, careGapInstanceId?, triggersRecalc |
| `CareGapStatusChangedEvent` | AdminCareGapService / RuleEngineResultApplier | personaKey, triggerSource, chainId, instanceId, gapCode, oldStatus, newStatus |
| `VitalRecordedEvent` | HealthService | personaKey, triggerSource(=VITAL), chainId, measurementId, vitalType, value |
| `WorkOrderLifecycleEvent` | WorkOrderService | personaKey, triggerSource, chainId, workOrderId, oldStatus, newStatus |
| `PathwayStageChangedEvent` | StageTransitionService | personaKey, triggerSource, chainId, enrollmentId, pathwayCode, oldStage, newStage |

**关键约束**：
- 事件类放在 `infrastructure/event/` 包，不属于任何 domain，避免循环依赖
- 所有事件继承 `DomainEvent`（自动携带 triggerSource + chainId）
- 事件是不可变值对象（final fields + no setters）
- 事件链中下游事件复用上游的 `chainId`（例如 VitalRecorded → TaskCompleted 共享同一 chainId）

**验证**：`mvn compile -pl backend -q` 通过。

---

### 一致性矩阵（v2 新增，S44-B/C/D 执行的硬约束）

> **核心原则**：影响业务状态的链路必须强一致（BEFORE_COMMIT），仅影响通知/日志的链路可弱一致（AFTER_COMMIT）。

| Listener | 监听事件 | 一致性要求 | Phase | 失败影响 |
|---|---|---|---|---|
| **CareGapEventListener** | TaskCompletedEvent | **强一致** | BEFORE_COMMIT | Gap 不关闭 = 业务错误 |
| **HgiEventListener** | TaskCompletedEvent | **强一致** | BEFORE_COMMIT | HGI 不更新 = 数据不一致 |
| **PathwayEventListener** | TaskCompletedEvent | **强一致** | BEFORE_COMMIT | 阶段不推导 = 业务错误 |
| **TaskAutoCompleteListener** | VitalRecordedEvent | **强一致** | BEFORE_COMMIT | 血压任务不自动完成 = 业务错误 |
| NotificationEventListener | 所有事件 | 弱一致 | AFTER_COMMIT | 通知延迟/丢失，不影响核心状态 |
| AuditEventListener | 所有事件 | 弱一致 | AFTER_COMMIT | 审计日志可事后补偿 |
| PushNotificationService | 所有事件 | 弱一致 | AFTER_COMMIT + try-catch | 推送失败静默忽略 |

---

### S44-B: P0 链路解耦 — `TaskCompletedEvent`（最高价值）

**当前问题**：`TaskCompletionFacade.completeProfileTask()` 同步调用 7 层深，涉及 benefit/caregap/hgi/pathway/followup/audit 6个域。

**改造方案**：

**TaskCompletionFacade（发布者）** — 只做两件事：
1. 标记任务完成 + 发放权益（核心主业务）
2. 发布 `TaskCompletedEvent`

**不再直接调用**：
- ~~`reEvaluateGapLocally()`~~ → 移到 `CareGapEventListener`
- ~~`tryRecalculateHgi()`~~ → 移到 `HgiEventListener`
- ~~`stageTransitionService.evaluateTransitions()`~~ → 移到 `PathwayEventListener`
- ~~`notificationService.notify/notifyDoctor()`~~ → 移到 `NotificationEventListener`
- ~~`healthEventLogService.logAgentEvent(TASK_COMPLETED)`~~ → 移到 `AuditEventListener`

**新建 Listener 文件**：

| 文件 | 监听事件 | 职责 |
|---|---|---|
| `domain/caregap/CareGapEventListener.java` | `TaskCompletedEvent` | Gap 重新评估 + 关闭 + 关联级联 |
| `domain/hgi/HgiEventListener.java` | `TaskCompletedEvent` | HGI 分重算 |
| `domain/pathway/PathwayEventListener.java` | `TaskCompletedEvent` | 阶段推导 |
| `domain/followup/NotificationEventListener.java` | `TaskCompletedEvent` + 其他事件 | 统一通知入口 |
| `domain/audit/AuditEventListener.java` | 所有 DomainEvent | 统一写 health_event_log |

**Listener 注解选择**（严格遵循一致性矩阵）：
- `@TransactionalEventListener(phase = BEFORE_COMMIT)` — CareGapEventListener、HgiEventListener、PathwayEventListener（强一致，失败=主事务回滚）
- `@TransactionalEventListener(phase = AFTER_COMMIT)` — NotificationEventListener、AuditEventListener（弱一致，失败不影响核心状态）
- 所有 Listener 开头加 `EventChainGuard.alreadyProcessed()` 检查，防止事件链循环

**验证**：
1. `mvn compile` + `mvn test`
2. POST 完成一个任务 → 确认 Gap 仍然关闭、HGI 仍然重算、通知仍然发送、audit 仍然写入
3. 行为与改造前完全一致

---

### S44-C: P0 链路解耦 — `VitalRecordedEvent`（最深链路）

**当前问题**：`HealthService.recordVital()` → 自动完成血压任务 → 触发完整 Chain 3（~10层深）。

**改造方案**：

**HealthService（发布者）** — 只做两件事：
1. 保存 vital measurement
2. 发布 `VitalRecordedEvent`

**不再直接调用**：
- ~~`ruleEngineClient.autoCloseForPersona()`~~ → 移到 `CareGapEventListener.onVitalRecorded()`
- ~~`TaskCompletionFacade.completeTask()`~~ → 移到新 Listener，由 Listener 调用 Facade（Facade 再发布 `TaskCompletedEvent`，形成事件链）

**事件链**：
```
VitalRecordedEvent
  → CareGapEventListener: autoClose 检查
  → TaskAutoCompleteListener: 血压任务自动完成 → 发布 TaskCompletedEvent
      → CareGapEventListener: Gap 重评估
      → HgiEventListener: HGI 重算
      → PathwayEventListener: 阶段推导
      → NotificationEventListener: 通知
      → AuditEventListener: 审计
```

**关键约束**：
- `TaskAutoCompleteListener` 用 `BEFORE_COMMIT`（强一致，需要在同一事务中完成任务）
- 下游 `TaskCompletedEvent` **复用上游 VitalRecordedEvent 的 chainId**（同一事件链）
- 下游 `TaskCompletedEvent` 的 triggerSource 设为 `VITAL`（而非 MANUAL）
- 所有 Listener 开头加 `EventChainGuard.alreadyProcessed()` 检查，防止 Vital→Task→Gap→再触发 Vital 的循环

**验证**：POST 血压记录 → 确认任务自动完成 → Gap 关闭 → HGI 重算 → 全链路功能不变。

---

### S44-D: P1~P5 链路解耦（批量，低风险）

按相同模式解耦剩余链路：

| 链路 | 发布者 | 事件 | Listener 处理 |
|---|---|---|---|
| CareGap 开/关 | AdminCareGapService / RuleEngineResultApplier | `CareGapStatusChangedEvent` | NotificationEventListener: 通知医生 |
| WorkOrder 创建/结案 | WorkOrderService | `WorkOrderLifecycleEvent` | NotificationEventListener: 通知患者/医生/管理员 |
| 阶段变更 | StageTransitionService | `PathwayStageChangedEvent` | NotificationEventListener: 通知双方 |
| Incident工单 | WorkOrderService | 复用 `WorkOrderLifecycleEvent` | 同上 |

**改造原则**：
- 每个 Service 只保留核心业务逻辑（状态变更 + 持久化）
- 通知、审计日志全部移到 Listener
- `SystemNotificationService` 的 `notify()/notifyDoctor()/notifyBoth()` 仍然是 Listener 内部调用，不变

**验证**：逐链路改造，每完成一个编译+测试一次。

---

### S44-E: 推送通知骨架（WebSocket/SSE）

**本期只建骨架，不做前端消费**。目的是让 `SystemNotificationService` 写完 Message 后有能力实时推送，但前端暂不接收。

**新建文件**：

1. **`infrastructure/push/PushNotificationConfig.java`** — WebSocket 配置

```java
@Configuration
@EnableWebSocketMessageBroker
public class PushNotificationConfig implements WebSocketMessageBrokerConfigurer {
    @Override
    public void configureMessageBroker(MessageBrokerRegistry config) {
        config.enableSimpleBroker("/topic", "/queue");
        config.setApplicationDestinationPrefixes("/app");
    }
    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws").setAllowedOriginPatterns("*").withSockJS();
    }
}
```

2. **`infrastructure/push/PushNotificationService.java`** — 推送服务

```java
@Service
@RequiredArgsConstructor
public class PushNotificationService {
    private final SimpMessagingTemplate messagingTemplate;

    /** 推送到指定用户的个人频道 */
    public void pushToUser(String personaKey, Map<String, Object> payload) {
        messagingTemplate.convertAndSend("/topic/notifications/" + personaKey, payload);
    }
}
```

3. **`NotificationEventListener` 升级** — 在写完 Message 后调用 `pushNotificationService.pushToUser()`

**v2 新增：Push 失败隔离**（硬约束）

```java
// PushNotificationService.pushToUser() 内部
public void pushToUser(String personaKey, Map<String, Object> payload) {
    try {
        messagingTemplate.convertAndSend("/topic/notifications/" + personaKey, payload);
    } catch (Exception e) {
        log.warn("Push failed for {}, silently ignored: {}", personaKey, e.getMessage());
        // 不抛异常，不影响 DB 已写入的 Message 记录
    }
}
```

**不做**：
- 前端 WebSocket 客户端（留给前端 Sprint）
- 认证/鉴权（需要 Spring Security 集成，留给 D2）
- 离线消息补偿（Push 失败不影响 DB 已有的 Message 记录，pull 模型兜底）

**依赖添加**：`spring-boot-starter-websocket`（pom.xml）

**验证**：
1. 后端启动不报错
2. 用 wscat 或 Postman 连接 `ws://localhost:8080/ws` 能握手成功
3. 触发一个事件 → 确认 `/topic/notifications/li_main` 收到消息

---

### S44-F: CityConfig PUT 端点

**改动文件**：

1. **`AdminCityConfigService.java`** — 新增 `updateCity(code, dto)` 方法

```java
@Transactional
public Map<String, Object> updateCity(String code, CityConfigUpdateDto dto) {
    AdminCityConfig city = cityConfigRepository.findByCode(code)
        .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "City not found: " + code));
    // 只更新 dto 中非 null 的字段
    if (dto.getName() != null) city.setName(dto.getName());
    if (dto.getEnabled() != null) city.setEnabled(dto.getEnabled());
    // ... 其他可编辑字段
    cityConfigRepository.save(city);
    return city(city);
}
```

2. **`AdminCityConfigController.java`** — 新增端点

```java
@PutMapping("/admin/city-configs/{code}")
public Map<String, Object> updateCity(@PathVariable String code,
                                       @RequestBody CityConfigUpdateDto dto) {
    return cityConfigService.updateCity(code, dto);
}
```

3. **`CityConfigUpdateDto.java`** — 更新 DTO（只包含可编辑字段）

4. **前端 `admin/api.ts`** — 新增 `updateCityConfig(code, data)` 函数

5. **前端 `CityConfigPage.tsx`** — Save 按钮接入 `updateCityConfig()`，移除"后端对接后生效"文案

**验证**：管理端页面编辑城市配置 → 点保存 → 刷新页面 → 数据持久化。

---

## 本期明确不做

| 不做 | 原因 | 留给哪个阶段 |
|---|---|---|
| 前端 WebSocket 客户端 | 前端 Sprint 单独做 | D1-12 前端部分 |
| Push 认证/鉴权 | 依赖 D2 Spring Security | 阶段 2 |
| 离线消息补偿 | Message 表已有 pull 兜底 | 上线后 |
| D1-14 指标口径管理 | KPI 计算已有 KpiCalculationService + KpiMonthlyScheduler，口径文档化优先级低 | P3 后续 |
| DueReminderService / OverdueTransitionService 的 Listener 改造 | 批量调度器内部的同步调用风险较低（已是后台任务），优先改用户请求链路 | S45 可选 |

---

## 产出物清单

| 类型 | 文件 | 数量 |
|---|---|---|
| 基础设施 | EventBusConfig, DomainEvent, EventChainGuard, PushNotificationConfig, PushNotificationService | 5 |
| 事件类 | TaskCompletedEvent, CareGapStatusChangedEvent, VitalRecordedEvent, WorkOrderLifecycleEvent, PathwayStageChangedEvent | 5 |
| Listener | CareGapEventListener, HgiEventListener, PathwayEventListener, NotificationEventListener, AuditEventListener, TaskAutoCompleteListener | 6 |
| 改造 Service | TaskCompletionFacade, HealthService, AdminCareGapService, WorkOrderService, StageTransitionService, AppointmentService | ~6 |
| CityConfig | CityConfigUpdateDto, Service +1方法, Controller +1端点, 前端api+页面 | 4 |
| pom.xml | +spring-boot-starter-websocket | 1 |
| **合计** | | ~27 个文件变更 |

---

## 验证清单

```bash
# 1. 编译+测试
mvn compile -pl shared-domain,backend -q
cd backend && mvn test -q

# 2. H2 启动
mvn spring-boot:run -Dspring-boot.run.profiles=h2

# 3. 事件总线验证（核心）
# 完成一个任务 → 确认以下全部发生：
#   - Gap 关闭（如有关联）
#   - HGI 重算（如 triggersRecalc）
#   - 阶段推导
#   - 通知写入 Message 表
#   - health_event_log 有 TASK_COMPLETED 记录
# 关键：行为与 S43 后完全一致，只是调用方式从同步变事件

# 4. Vital 链路验证
# POST 血压记录 → 确认任务自动完成 → 后续链路全触发

# 5. WebSocket 验证
# wscat -c ws://localhost:8080/ws  → 能连接
# 触发事件 → /topic/notifications/{personaKey} 有消息

# 6. CityConfig 验证
# PUT /admin/city-configs/SH → 200
# GET /admin/city-configs → 确认修改已持久化
# 前端页面编辑 → 保存 → 刷新 → 数据不丢
```

---

## 验收口径

### A档（必须完成）

1. ✅ `@EnableAsync` + `ThreadPoolTaskExecutor` 已配置
2. ✅ 5个 DomainEvent 类存在，基类含 `triggerSource` + `chainId`
3. ✅ `EventChainGuard` 防循环守卫已实现，所有 Listener 入口有重入检查
4. ✅ 强一致 Listener（CareGap/Hgi/Pathway）用 BEFORE_COMMIT，弱一致（Notification/Audit）用 AFTER_COMMIT
5. ✅ P0 链路（TaskCompletionFacade）已解耦为事件驱动，行为不变
6. ✅ P0 链路（HealthService.recordVital）已解耦，10层同步→事件链，chainId 贯穿
7. ✅ 至少 4 个 Listener 已实现（CareGap/Hgi/Pathway/Notification）
8. ✅ `PUT /admin/city-configs/{code}` 可用，前端保存按钮可用
9. ✅ `mvn compile` + `mvn test` 全绿
10. ✅ H2 启动无报错

### B档（加分项）

11. ⬜ P1~P5 全部解耦完成
12. ⬜ WebSocket 端点可连接 + 事件触发有推送（push 失败 try-catch 隔离）
13. ⬜ AuditEventListener 统一接管 health_event_log 写入（S43 的8个埋点收口到 Listener）
14. ⬜ CityConfig 前端保存后 toast 提示

---

## 架构变化图

```
=== 改造前（S43 后）===

recordVital() ──同步──→ autoClose() ──同步──→ completeTask()
                                                  ├──同步──→ grantBenefit()
                                                  ├──同步──→ closeGap()
                                                  │            └──同步──→ cascadeClose()
                                                  ├──同步──→ recalcHgi()
                                                  ├──同步──→ evaluateTransitions()
                                                  │            └──同步──→ notify() ×2
                                                  ├──同步──→ notify()
                                                  └──同步──→ logAgentEvent()

=== 改造后（S44 后）===

recordVital()
  ├── save(measurement)
  └── publish(VitalRecordedEvent)
        │
        ├─→ [Listener] autoClose check
        └─→ [Listener] auto-complete BP task
              ├── grantBenefit()  [同步，核心主业务]
              └── publish(TaskCompletedEvent)
                    │
                    ├─→ [CareGapListener]  closeGap + cascade
                    ├─→ [HgiListener]      recalcHgi
                    ├─→ [PathwayListener]  evaluateTransitions
                    ├─→ [NotifyListener]   notify() → push()
                    └─→ [AuditListener]    logAgentEvent()
```
