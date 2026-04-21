# 事件风控引擎 PRD

## 目标
- 让事件报告不只是留档，而是进入可量化的风险评估
- 同时覆盖服务风险和基金风险两条线

## 双维度模型

### 服务风险
```text
incident_report
  -> risk_scoring
  -> risk_level
  -> 通知 / 扣分 / 审核 / 暂停服务
```

### 基金风险
```text
settlement_claim
  -> fraud_scoring
  -> fraud_level
  -> 自动放行 / 人工审核 / 暂停结算
```

## 服务风险评分因子
| 因子 | 权重 | 范围 | 说明 |
|---|---|---|---|
| 严重程度 | 0.4 | 1-4 | 来自 incident severity |
| 频率 | 0.3 | 1-4 | 90 天同类事件次数 |
| 影响范围 | 0.2 | 1-3 | 影响患者数量 |
| 既往记录 | 0.1 | 1-3 | 历史风控记录 |

`risk_score = Σ(因子 × 权重)`

### 风险等级阈值
- `<= 1.5`：低
- `<= 2.5`：中
- `<= 3.5`：高
- `> 3.5`：极高

## 风险动作
| 等级 | 动作 |
|---|---|
| 低 | 仅记录 |
| 中 | 通知主管医生 + KPI 标记 |
| 高 | 通知管理端 + KPI 扣分 + 审核工单 |
| 极高 | 暂停服务 + 紧急审核 |

## 数据模型

### `risk_rules`
| 列 | 类型 | 说明 |
|---|---|---|
| id | BIGINT PK | 主键 |
| rule_code | VARCHAR(50) | 规则编码 |
| risk_dimension | VARCHAR(20) | `SERVICE` / `FUND` |
| trigger_event | VARCHAR(50) | 触发事件 |
| condition_expr | TEXT | 规则条件 |
| action_expr | TEXT | 动作定义 |
| enabled | BOOLEAN | 是否启用 |

### `risk_assessments`
| 列 | 类型 | 说明 |
|---|---|---|
| id | BIGINT PK | 主键 |
| risk_dimension | VARCHAR(20) | `SERVICE` / `FUND` |
| source_type | VARCHAR(30) | `INCIDENT` / `SETTLEMENT` |
| source_id | BIGINT | 来源记录 ID |
| owner_key | VARCHAR(50) | caregiver / institution / claim owner |
| risk_score | DECIMAL(5,2) | 风险分 |
| risk_level | VARCHAR(20) | 评级 |
| factor_json | TEXT | 因子计算明细 |
| assessed_at | DATETIME | 评估时间 |

### `risk_actions`
| 列 | 类型 | 说明 |
|---|---|---|
| id | BIGINT PK | 主键 |
| assessment_id | BIGINT FK | 关联评估 |
| action_type | VARCHAR(30) | `NOTIFY` / `CREATE_WORKORDER` / `FREEZE_SETTLEMENT` / `UPDATE_KPI` |
| action_status | VARCHAR(20) | 执行状态 |
| detail_json | TEXT | 动作结果 |

### `risk_factors`
| 列 | 类型 | 说明 |
|---|---|---|
| id | BIGINT PK | 主键 |
| factor_code | VARCHAR(50) | 因子编码 |
| factor_name | VARCHAR(100) | 因子名 |
| weight | DECIMAL(5,4) | 权重 |
| source_rule | TEXT | 取值规则 |
| enabled | BOOLEAN | 是否启用 |

## 与现有系统对接
- `incident_reports`：服务风险输入
- `work_orders`：审核动作承载
- `settlements`：基金风险输入
- `doctor_quality_scores / ltc_caregiver_kpi`：处罚联动输出

## 统一规则兼容
- `trigger_event = INCIDENT_CREATED / SETTLEMENT_SUBMITTED`
- `condition_expr = risk_score > threshold`
- `action_type = NOTIFY / CREATE_WORKORDER / UPDATE_KPI / FREEZE_SETTLEMENT`

## 实施前置
- 明确 severity 到分值映射
- 明确同类事件统计窗口
- 明确基金风险的异常模式库
- 明确极高风险下的人工接管流程
