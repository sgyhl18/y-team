# S42: Rule Execution P7 — 监控 / 失败分类 / Audit Event 串联

> **日期**: 2026-04-12 | **状态**: 待执行
> **类型**: 后端运行治理（高风险，涉及可观测性和审计）
> **前置**: S41 完成
> **目标**: 让规则执行体系具备最小可运营能力，能按时间窗看执行趋势、错误分类、batch 状态，并能把 trace 与业务副作用串成审计证据链。
> **核心原则**: 先做 audit-ready 骨架，不在本期强行做支付结算语义；先把技术失败和业务无动作分开，再补趋势对比和事件链。

---

## 本期强制收口

1. **失败分类分层**
- 技术失败：`RULE_ENGINE_* / APPLY_FAILED / RULE_VERSION_NOT_RELEASED / DUPLICATE_REQUEST_REJECTED`
- 业务无动作：`BUSINESS_NO_OP / BUSINESS_FILTERED / BUSINESS_SUPPRESSED`

2. **审计事件成对**
- `replay_started / replay_finished`
- `batch_started / batch_finished`
- 即使失败也必须写 finish 事件，避免证据链断裂

3. **监控带趋势**
- `当前24h`
- `前24h`
- 至少能回答“有没有异常放大”

4. **本期不做支付级字段定稿**
- `paymentCategory / serviceType / kpiImpact` 先不硬编码进主模型
- 等支付闭环阶段再升格，避免半对半错

---

## 核心设计

### 一条最小证据链

```text
trace
  -> step
  -> business_idempotency
  -> audit_event
  -> replay_batch / replay_batch_item
```

### Audit Event 第一版覆盖

- `replay_started`
- `replay_finished`
- `batch_started`
- `batch_finished`
- `gap_created`
- `gap_skipped_duplicate`
- `task_generated`
- `task_skipped_duplicate`
- `dispatch_created`
- `dispatch_skipped_duplicate`

### Monitoring 第一版输出

- 执行总数 / 成功 / partial / failed
- 技术错误分布
- 业务无动作分布
- batch 成功 / failed / partial
- `currentWindow` vs `previousWindow`

---

## 执行计划

### S42-A: Flyway V93 — `rule_audit_event`

新增表：

- `trace_id`
- `batch_id`
- `batch_item_id`
- `event_type`
- `target_key`
- `entity_type`
- `entity_id`
- `clinical_context_key`
- `disease_code`
- `care_gap_code`
- `pathway_code`
- `rule_version`
- `scope_type`
- `scope_key`
- `status`
- `detail_json`
- `created_at`

---

### S42-B: Audit Event 实体 + Repository

新增：

- `RuleAuditEvent.java`
- `RuleAuditEventRepository.java`

查询能力：

- 按 `traceId`
- 按 `targetKey`
- 按 `batchId`
- 按时间窗

---

### S42-C: `RuleAuditEventService`

职责：

- 统一写 event
- 序列化 detail
- 提供 replay/batch/business-effect 的便捷方法

---

### S42-D: 写入点接 audit

接入点：

- `RuleReplayService`
- `RuleReplayBatchService`
- `RuleReplayBatchWorker`
- `RuleEngineResultApplier`
- `AdminCareGapService`

强约束：

- `replay_started / replay_finished` 必须成对
- `batch_started / batch_finished` 必须成对

---

### S42-E: `RuleExecutionMonitoringService`

输出：

- `summary(hours)`
- `topFailures(hours)`
- `failedTraces(hours)`
- `failedBatches(hours)`

趋势：

- `currentWindow`
- `previousWindow`

业务分类：

- `BUSINESS_NO_OP`
- `BUSINESS_FILTERED`
- `BUSINESS_SUPPRESSED`

---

### S42-F: Admin Monitoring API

新增：

- `GET /admin/rule-execution/monitoring/summary?hours=24`
- `GET /admin/rule-execution/monitoring/failures?hours=24`
- `GET /admin/rule-execution/monitoring/traces/failed?hours=24`
- `GET /admin/rule-execution/monitoring/batches/failed?hours=24`

---

### S42-G: Admin Audit API

新增：

- `GET /admin/rule-execution/traces/{traceId}/audit-events`
- `GET /admin/rule-execution/audit-events?targetKey=li_father`
- `GET /admin/rule-execution/replay-batches/{batchId}/audit-events`

---

## 本期明确不做

- 前端监控看板
- 外部告警系统接入
- 支付级 audit 字段定稿
- 全系统业务事件建模
- 自动异常恢复

---

## 验证

1. `mvn compile -pl shared-domain,backend -q`
2. `cd backend && mvn test -q`
3. H2 启动成功
4. 触发一次 `replay`
5. 触发一次 `batch`
6. 查询 `summary / failures / audit-events`

---

## 验收口径

1. 技术失败和业务无动作能分开统计
2. `replay_started / replay_finished` 一定成对
3. `batch_started / batch_finished` 一定成对
4. `summary` 能返回当前窗口与前窗口对比
5. `trace -> audit_event -> entity` 可查询
