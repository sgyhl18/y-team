# KPI 支付闭环 PRD

## 目标
- 让 Care Gap、服务执行、质量事件能进入 KPI 评分
- 让 KPI 评分进一步驱动绩效清算
- 同时支持个人级和机构级绩效

## 核心业务流
```text
Care Gap / 服务执行 / 质控事件
  -> KPI 规则计算
  -> KPI 月度得分
  -> 绩效清算比例
  -> settlement_calculations
```

## 指标模型
| 指标代码 | 名称 | 权重 | 公式 | 数据源 |
|---|---|---|---|---|
| b1 | 服务完成率 | 30 | 实际服务次数 / 计划服务次数 × 30 | visit_action_execution |
| b2 | 照护缺口关闭率 | 25 | 已关闭 Gap / 应关闭 Gap × 25 | care_gap_instances |
| b3 | 服务质量评分 | 25 | SOP 合规率 × 15 + 满意度 × 10 | sop_evidences / reviews |
| b4 | 及时性 | 20 | 按时完成率 × 20 | profile_tasks.deadline_time |

## 加减分规则
### 扣分
- 高严重度事件报告：-5/次
- 投诉：-3/次
- 漏签到：-2/次
- 抽检不合格：-5/次

### 加分
- 患者好评：+2/次
- 主动发现风险：+3/次
- 总加分上限：10 分

## 作用域
- `INDIVIDUAL`：医生/照护师个人绩效
- `INSTITUTION`：机构整体绩效

## 数据模型

### `kpi_metrics`
| 列 | 类型 | 说明 |
|---|---|---|
| id | BIGINT PK | 主键 |
| metric_code | VARCHAR(50) | 指标代码 |
| metric_name | VARCHAR(100) | 指标名称 |
| scope_type | VARCHAR(20) | `INDIVIDUAL` / `INSTITUTION` |
| weight | DECIMAL(5,2) | 权重 |
| formula_expr | TEXT | 公式表达式 |
| data_source | VARCHAR(100) | 数据源标识 |
| enabled | BOOLEAN | 是否启用 |

### `kpi_scores`
| 列 | 类型 | 说明 |
|---|---|---|
| id | BIGINT PK | 主键 |
| scope_type | VARCHAR(20) | `INDIVIDUAL` / `INSTITUTION` |
| owner_key | VARCHAR(50) | `doctorKey` / `caregiverKey` / `institutionCode` |
| period_month | VARCHAR(7) | `YYYY-MM` |
| total_score | DECIMAL(5,2) | 总分 |
| base_score | DECIMAL(5,2) | 基础分 |
| bonus_score | DECIMAL(5,2) | 加分 |
| penalty_score | DECIMAL(5,2) | 扣分 |
| calculated_at | DATETIME | 计算时间 |

### `kpi_score_items`
| 列 | 类型 | 说明 |
|---|---|---|
| id | BIGINT PK | 主键 |
| score_id | BIGINT FK | 关联 `kpi_scores` |
| metric_code | VARCHAR(50) | 指标代码 |
| item_type | VARCHAR(20) | `BASE` / `BONUS` / `PENALTY` |
| item_label | VARCHAR(100) | 指标或原因 |
| raw_value | DECIMAL(10,4) | 原始值 |
| score_value | DECIMAL(5,2) | 折算得分 |
| detail_json | TEXT | 明细说明 |

### `settlement_calculations`
| 列 | 类型 | 说明 |
|---|---|---|
| id | BIGINT PK | 主键 |
| owner_key | VARCHAR(50) | 个人或机构 |
| scope_type | VARCHAR(20) | 作用域 |
| period_month | VARCHAR(7) | `YYYY-MM` |
| base_amount | DECIMAL(10,2) | 基础金额 |
| kpi_score | DECIMAL(5,2) | KPI 得分 |
| adjust_ratio | DECIMAL(5,4) | 清算比例 |
| final_amount | DECIMAL(10,2) | 最终金额 |
| detail_json | TEXT | 计算说明 |

## 与现有系统对接
- `doctor_quality_scores` / `ltc_caregiver_kpi` 可作为过渡读模型
- `doctor_settlements` / future `ltc_settlements` 作为最终清算记录
- `care_gap_instances` 是闭环贡献的核心输入

## 引擎职责
- 月末或事件触发
- 聚合事实表
- 计算 KPI
- 写入 `kpi_scores / kpi_score_items`
- 驱动 `settlement_calculations`

## 与统一规则引擎兼容
- `trigger_event = MONTH_END / GAP_CLOSED / INCIDENT_APPROVED`
- `condition_expr = scope + role + institution`
- `action_type = CALCULATE_KPI / CALCULATE_SETTLEMENT`

## 实施前置
- 明确满意度来源
- 明确清算费率表
- 明确个人级和机构级的分账关系
