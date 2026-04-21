# S50-L3-6 · C-08 服务计时 Event Sourcing 双存

> **决策依据**: `brainstorm-decisions.md` C-08 + 原则 P2
> **执行人**: Codex

---

## 1. 背景

C-08 最终决策:
1. **"当前状态 + 事件日志" 双存**
2. `visit_records.timer_state` (JSON) - 当前状态快照,用于快速恢复
3. `service_timer_events` 表 - 事件日志,append-only,用于审计和 KPI 追溯
4. 中断恢复时累计不重置
5. 每日生成(按日期),一次性 plan 不支持
6. **事件日志最少保留 3 年**(医疗记录法定保存期)
7. 事件字段含 `actor_id / actor_role / device_id / geolocation`(合规审计)

---

## 2. 数据库设计

### 2.1 Migration V104

```sql
CREATE TABLE service_timer_events (
    id              BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    visit_id        BIGINT NOT NULL,
    item_id         BIGINT NULL,                  -- 分项 ID,NULL = 总体计时事件
    event_type      VARCHAR(24) NOT NULL,         -- START | PAUSE | RESUME | STOP | AUTO_SAVE
    accumulated_sec INT NOT NULL,                  -- 事件发生时累计秒数
    actor_id        VARCHAR(64) NOT NULL,
    actor_role      VARCHAR(16) NOT NULL,
    device_id       VARCHAR(128) NULL,             -- 设备指纹
    geolocation     VARCHAR(64) NULL,              -- GPS 经纬度 'lat,lon'
    created_at      DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),

    CONSTRAINT fk_ste_visit FOREIGN KEY (visit_id) REFERENCES visit_records(id),
    INDEX idx_ste_visit_time (visit_id, created_at),
    INDEX idx_ste_event_time (event_type, created_at)
);

-- visit_records 增加 timer_state JSON 字段(快照)
ALTER TABLE visit_records
    ADD COLUMN IF NOT EXISTS timer_state JSON NULL
    COMMENT '当前计时状态快照 {"total": int, "items": {id: sec}, "current_item": int, "paused": bool}';

-- 保留策略: service_timer_events 3 年
-- 可在 data retention policy 里配置清理 job,本 migration 不清理
```

### 2.2 Seed

```sql
-- C-08 seed: 一次完整服务的事件链
INSERT INTO service_timer_events
  (visit_id, item_id, event_type, accumulated_sec, actor_id, actor_role, device_id, geolocation, created_at)
VALUES
  (301, NULL, 'START', 0, 'chen_caregiver', 'caregiver', 'device_abc123', '28.19,112.93', '2026-04-10 09:00:00'),
  (301, 1001, 'START', 0, 'chen_caregiver', 'caregiver', 'device_abc123', '28.19,112.93', '2026-04-10 09:02:00'),
  (301, 1001, 'PAUSE', 420, 'chen_caregiver', 'caregiver', 'device_abc123', '28.19,112.93', '2026-04-10 09:09:00'),
  (301, 1001, 'RESUME', 420, 'chen_caregiver', 'caregiver', 'device_abc123', '28.19,112.93', '2026-04-10 09:10:00'),
  (301, 1001, 'STOP', 1200, 'chen_caregiver', 'caregiver', 'device_abc123', '28.19,112.93', '2026-04-10 09:25:00'),
  (301, NULL, 'STOP', 1680, 'chen_caregiver', 'caregiver', 'device_abc123', '28.19,112.93', '2026-04-10 09:28:00');

-- 快照
UPDATE visit_records SET timer_state = JSON_OBJECT(
  'total', 1680,
  'items', JSON_OBJECT('1001', 1200),
  'current_item', NULL,
  'paused', FALSE,
  'last_updated_at', '2026-04-10 09:28:00'
) WHERE id = 301;
```

---

## 3. Entity

```java
@Entity
@Table(name = "service_timer_events")
@Getter @NoArgsConstructor @AllArgsConstructor @Builder
public class ServiceTimerEvent {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long visitId;
    private Long itemId;  // nullable,总体计时
    private String eventType;  // START | PAUSE | RESUME | STOP | AUTO_SAVE
    private Integer accumulatedSec;
    private String actorId;
    private String actorRole;
    private String deviceId;
    private String geolocation;
    private LocalDateTime createdAt;
}
```

---

## 4. Service

```java
@Service
@RequiredArgsConstructor
public class ServiceTimerService {
    private final ServiceTimerEventRepository eventRepo;
    private final VisitRecordRepository visitRepo;

    @Transactional
    public void recordEvent(Long visitId, Long itemId, String eventType,
                            int accumulatedSec, UserDetails actor, String deviceId, String geo) {
        // 1. 写事件日志
        eventRepo.save(ServiceTimerEvent.builder()
            .visitId(visitId).itemId(itemId).eventType(eventType)
            .accumulatedSec(accumulatedSec)
            .actorId(actor.getUsername()).actorRole(getRole(actor))
            .deviceId(deviceId).geolocation(geo)
            .build());

        // 2. 更新快照
        VisitRecord visit = visitRepo.findById(visitId).orElseThrow();
        TimerState snapshot = mergeSnapshot(visit.getTimerState(), itemId, eventType, accumulatedSec);
        visit.setTimerState(snapshot);
        visitRepo.save(visit);
    }

    public TimerState getCurrentState(Long visitId) {
        return visitRepo.findById(visitId).map(VisitRecord::getTimerState).orElse(null);
    }

    public List<ServiceTimerEvent> getEventHistory(Long visitId) {
        return eventRepo.findByVisitIdOrderByCreatedAtAsc(visitId);
    }
}
```

---

## 5. Controller

```java
@PostMapping("/caregiver/visits/{visitId}/timer/events")
public void recordEvent(@PathVariable Long visitId, @RequestBody TimerEventRequest req, ...) {...}

@GetMapping("/caregiver/visits/{visitId}/timer/state")
public TimerState getState(@PathVariable Long visitId) {...}

@GetMapping("/caregiver/visits/{visitId}/timer/history")
public List<ServiceTimerEvent> getHistory(@PathVariable Long visitId) {...}
```

---

## 6. 前端对接

- `caregiver/pages/P06_ServiceControl.tsx`:
  - START/PAUSE/RESUME/STOP 按钮 → `POST /timer/events`
  - 初次加载 → `GET /timer/state` 恢复进度(中断后重开应用时)
  - 每 60 秒自动 `AUTO_SAVE` 事件(防崩溃丢数据)
- `caregiver/pages/P05_VisitReport.tsx`(如存在)增加"计时事件日志"下钻区(质控用)
  - 关联 C-09 决策: 默认展示总时长,下钻才看分项事件

---

## 7. 验收

- [ ] V104 migration 成功
- [ ] Seed 加载后 visit 301 有 6 条事件 + 快照 total=1680
- [ ] PAUSE→RESUME 序列恢复 accumulated_sec 不重置
- [ ] 重启应用后 GET state 能恢复正在进行的任务
- [ ] 60 秒 AUTO_SAVE 观察到事件写入

## 8. 存储预算

- 每次服务约 10-15 个事件(START/item×N/PAUSE/RESUME/STOP + AUTO_SAVE)
- 按 1000 照护师 × 2 visits/日 × 12 events = 24000 条/日
- 年度约 876 万条,3 年约 2600 万条
- 单条事件 ~200 bytes,3 年 ~5 GB,MySQL 可接受

## 9. 工作量: 5h
