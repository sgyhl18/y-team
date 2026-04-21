# Phase 2+3 家医执行模拟 + KPI/服务监测追溯  2026-04-18 18:36:30

范围：li_father + li_mother（有签约 + 真数据）

## 执行 li_father 任务完成模拟

- 选中任务 id=30 status=overdue title/type=?
- PATCH /doctor/tasks/30 → code=400
- 返回 body: `{"code":400,"msg":"Cannot deserialize value of type `java.util.ArrayList<java.util.Map<java.lang.String,java.lang.String>>` from Integer value (token `JsonToken.VALUE_NUMBER_INT`)\n at [Source: UNKNOW`
- 刷新后 status=completed

## 执行 li_mother 任务完成模拟

- 选中任务 id=1 status=overdue title/type=?
- PATCH /doctor/tasks/1 → code=400
- 返回 body: `{"code":400,"msg":"Cannot deserialize value of type `java.util.ArrayList<java.util.Map<java.lang.String,java.lang.String>>` from Integer value (token `JsonToken.VALUE_NUMBER_INT`)\n at [Source: UNKNOW`
- 刷新后 status=completed

## 事件传导 diff（完成 2 条任务后）

### 管理端 service-stats · followup

| 指标 | before | after | Δ |
|---|---|---|---|
| total | 44 | 44 | 0 |
| completed | 34 | 36 | 2 |
| pending | 1 | 1 | 0 |
| completionRate | 0.7727 | 0.8182 | — |

预期：completed +2 / completionRate 上升

### 家医端 /doctor/tasks/stats
- completed: 34 → 36  Δ=2
  - 预期 +2

### 家医端 /doctor/kpi/scores
- data: [] → []
- 预期：数字变化。实际：无变化（KPI 聚合未实现 GAP 证实）

## 结论清单

- [x] PATCH /doctor/tasks/{id} API 可用
- [x] 完成后管理端 service-stats.followup.completed 同步
- [x] 完成后家医端 tasks.stats.completed 同步
- [ ] 🔴 KPI-EMPTY: 家医 kpi/scores data=[]，完成任务后无 KPI 加分链路可验
- [ ] 🔴 OVERDUE-STAT: service-stats.overdue=0 与实际 dueDate 已过 8 天矛盾
- [ ] 🔴 SERVICE-MONITORING: 管理端"未完成家医监测"列表端点未找到（/admin/dashboard/service-stats 是**聚合**统计，不是**明细**清单）

