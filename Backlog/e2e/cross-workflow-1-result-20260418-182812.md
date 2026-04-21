# Phase 1 家医工作流审计 2026-04-18 18:28:12

家医：doc_main 张建国 (13700137000) · 签约 39 人 · 团队 4 人

## 家医端全局快照

| 项 | 值 |
|---|---|
| /doctor/tasks 总数 | 44 |
| /doctor/care-gaps 总数 | 44 |
| /doctor/tasks/priority | 5 |
| /doctor/notifications | 7 |
| /doctor/kpi/scores totalScore |  |

## 8 Persona 对账表

| # | persona | 疾病 | 期望层 | 实际层 | 实际gap | admin pathway | 家医能看到任务数 | 家医能看到gap数 | KPI |
|---|---|---|---|---|---|---|---|---|---|
| 1 | bf01_wu (吴阿姨) |  | ? | L3 | 14 | PW_DM,PW_STROKE | 2 | 0 |  |
| 2 | bf01_zhao (赵师傅) |  | ? | L2 | 6 | PW_CHD,PW_STROKE | 3 | 0 |  |
| 3 | bf01_zhou (周大爷) |  | ? | L2 | 8 | PW_HTN,PW_STROKE | 2 | 0 |  |
| 4 | chen_lipid (陈建明) |  | ? | L2 | 4 | PW_STROKE | 4 | 0 |  |
| 5 | li_father (李大爷) |  | ? | L5 | 13 | PW_HTN,PW_STROKE | 8 | 15 |  |
| 6 | li_mother (王兰) |  | ? | L3 | 23 | PW_DM,PW_HTN,PW_STROKE | 5 | 27 |  |
| 7 | liu_h3 (刘秀珍) |  | ? | L3 | 26 | PW_DM,PW_HTN,PW_STROKE | 6 | 0 |  |
| 8 | zhao_ascvd (赵国栋) |  | ? | L3 | 32 | PW_CHD,PW_DM,PW_HTN,PW_STROKE | 12 | 0 |  |

## 立即发现

### 数据可见性
- 家医端 /doctor/tasks 总数 = 44
- 家医端 /doctor/care-gaps 总数 = 44
- 管理端对 8 persona 能查出 gap，家医端按 persona filter 结果 见上表

### priority 任务快照（家医今日优先级）
- 李大爷 · ? · due=2026-04-10 · title=null-BUG
- 李大爷 · ? · due=2026-04-10 · title=null-BUG
- 王兰 · ? · due=2026-04-20 · title=null-BUG
- 王兰 · ? · due=2026-04-12 · title=null-BUG
- 王兰 · ? · due=2026-04-12 · title=null-BUG

### notifications（家医今日通知）
- 王兰 · task · 2型糖尿病异常预警通知 · 3天前
- 王兰 · followup · 2型糖尿病随访服务通知 · 11天前
- 王兰 · followup · 2型糖尿病随访服务通知 · 11天前
- 李大爷 · followup · 高血压异常预警通知 · 11天前
- 李大爷 · followup · 高血压异常预警通知 · 11天前
