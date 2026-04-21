# 湖南双通道药品待遇评定与结算风控智能体 FRD / 技术方案

## 1. 文档目标

本文档面向产品、后端、前端、集成和测试团队，定义“湖南双通道药品待遇评定与结算风控智能体”的业务范围、功能需求、数据结构、接口、规则引擎接入方式和实施分期。

## 2. 业务目标

围绕双通道药品待遇评定及药品结算全过程，识别以下三类风险：

1. 不符合待遇评定标准。
2. 超出限定支付范围用药。
3. 超量开药、重复开药、重复调剂及异常结算。

## 3. 系统边界

### 3.1 上游系统

1. 参保人端
   - 完成实名激活与身份校验。
   - 提供恺德互联网医院入口。
2. 恺德互联网医院
   - 完成线上问诊、资格相关核验、电子处方生成。
   - 推送处方及必要证据摘要。
3. 电子处方中心
   - 提供电子处方流水号与流转依据。

### 3.2 本系统

本系统负责：

1. 待遇评定核验。
2. 处方合规审核。
3. 限定支付范围审核。
4. 调剂前预检。
5. 结算前预检。
6. 结算后风险稽核。
7. 风险工单和人工复核。
8. 违规行为识别模型评分。

### 3.3 下游系统

1. 药店调剂系统 / POS
2. 医保结算引擎
3. 监管审核工作台

## 4. 端到端流程

1. 患者在药店触发购药需求。
2. 药店店员引导患者激活参保人端并完成身份校验。
3. 患者在参保人端进入恺德互联网医院。
4. 恺德互联网医院完成问诊并生成电子处方。
5. 处方推送至本系统，触发处方预检。
6. 药店调剂前调用本系统进行调剂预检。
7. 药店扫码并提交医保结算前，再调用结算预检。
8. 本系统返回 `PASS / HOLD_FOR_EVIDENCE / MANUAL_REVIEW / REJECT_RULE / REJECT_SETTLEMENT`。
9. 结算完成后，异步进入事后稽核、模型训练和监管看板。

## 5. 功能需求

## 5.1 FR-01 主数据与规则管理

### 目标

建立双通道药品目录、限定支付范围、资格规则、机构与医师资质规则的统一主数据中心。

### 功能

1. 导入湖南双通道药品目录。
2. 维护目录版本、生效时间、失效时间、来源文件哈希。
3. 将限定支付范围结构化为 DSL 规则。
4. 维护责任医师白名单、专科范围、机构级别和药店资格。
5. 维护长处方清单和天数上限。
6. 支持规则发布、灰度、停用、回放。

## 5.2 FR-02 处方接入与处方预检

### 输入

来自恺德互联网医院或电子处方中心的电子处方数据。

### 核验点

1. 患者身份是否与参保人端已激活身份一致。
2. 处方流水号是否唯一。
3. 是否存在有效电子签名。
4. 医师是否具备湖南医保医师资质。
5. 机构是否具备双通道相关流转资质。
6. 处方是否命中双通道审核范围。
7. 是否满足待遇评定标准。
8. 是否缺少必要证据。

### 输出

1. 处方预检决策。
2. 命中规则清单。
3. 缺失证据清单。
4. 审核案件号。

## 5.3 FR-03 调剂前预检

### 输入

药店发起的调剂请求。

### 核验点

1. 处方状态是否有效。
2. 患者资格是否仍有效。
3. 调剂药品与处方药品是否一致。
4. 单次调剂量是否超出处方量。
5. 是否存在短窗重复调剂。
6. 是否存在跨店重复购药。
7. 追溯码是否存在已售、重复、异常时序问题。

### 输出

1. `PASS`
2. `HOLD_FOR_EVIDENCE`
3. `MANUAL_REVIEW`
4. `REJECT_RULE`

## 5.4 FR-04 结算前预检

### 输入

药店提交的医保结算请求。

### 核验点

1. 路由是否应走双通道待遇。
2. 是否符合限定支付范围。
3. 是否存在累计支数超限。
4. 是否存在同组累计超限。
5. 处方量、调剂量、结算量是否一致。
6. 是否满足 30 日处方限制或 84 天长处方规则。

### 输出

1. `PASS`
2. `PASS_WITH_POST_AUDIT`
3. `MANUAL_REVIEW`
4. `REJECT_SETTLEMENT`

## 5.5 FR-05 违规行为识别模型

### 目标

满足医保局“研发违规行为识别模型（智能体）”要求。

### 模型范围

1. 重复购药与超量风险模型。
2. 医生-机构-药店异常协同模型。
3. 追溯码异常模型。

### 输出字段

1. `risk_score`
2. `risk_level`
3. `risk_reason_tags`
4. `recommended_action`

## 5.6 FR-06 风险工单与人工复核

### 功能

1. 自动生成审核案件和工单。
2. 展示处方、资格、调剂、结算、追溯码、规则命中和模型评分。
3. 支持审核员执行通过、挂起补证、拒付、转稽核、事后追回。
4. 支持申诉与补证。
5. 将终审结论回灌标签体系。

## 5.7 FR-07 审计、回放与监管看板

### 功能

1. 记录每次判定的规则版本、输入快照、输出决策。
2. 支持指定案件回放。
3. 支持按药品、机构、医师、药店查看风险分布。
4. 输出高频违规药品榜单、拒付榜单、追溯码异常榜单。

## 6. 决策模型

| 阶段 | 规则结果 | 模型结果 | 最终动作 |
|---|---|---:|---|
| 处方预检 | hard fail | - | `REJECT_RULE` |
| 处方预检 | missing evidence | 任意 | `HOLD_FOR_EVIDENCE` |
| 调剂预检 | hard fail | - | `REJECT_RULE` |
| 结算预检 | hard fail | - | `REJECT_SETTLEMENT` |
| 任一阶段 | rules pass | 高风险 | `MANUAL_REVIEW` |
| 任一阶段 | rules pass | 中风险 | `PASS_WITH_POST_AUDIT` |
| 任一阶段 | rules pass | 低风险 | `PASS` |

## 7. 审核对象模型

统一审核对象：

`Patient × Eligibility × Consult × Prescription × DrugItem × Dispense × TraceCode × Settlement × TimeWindow`

关键主键：

1. `patient_app_session_id`
2. `kyde_consult_id`
3. `rx_serial_no`
4. `eligibility_id`
5. `audit_case_id`
6. `dispense_request_id`
7. `settlement_id`

## 8. 数据表设计

## 8.1 主数据表

### `md_catalog_version`

- `version_id varchar(32)` PK
- `policy_type varchar(32)`
- `source_doc varchar(256)`
- `source_hash varchar(64)`
- `effective_from date`
- `effective_to date`
- `status varchar(16)`
- `published_at timestamp`

### `md_drug_catalog`

- `drug_id bigserial` PK
- `version_id varchar(32)`
- `serial_no int`
- `generic_name varchar(200)`
- `dosage_form varchar(100)`
- `category varchar(32)`
- `catalog_route varchar(32)`
- `limited_scope_text text`
- `remark varchar(200)`
- `is_long_rx_eligible bool`
- `long_rx_max_days int`
- `group_limit_key varchar(64)`

### `md_drug_rule`

- `rule_id varchar(64)` PK
- `version_id varchar(32)`
- `drug_id bigint`
- `scene varchar(32)`
- `route varchar(32)`
- `priority int`
- `severity varchar(16)`
- `dsl_body jsonb`
- `fail_action varchar(32)`
- `missing_action varchar(32)`
- `enabled bool`

### `md_provider_registry`

- `provider_id varchar(64)` PK
- `org_id varchar(64)`
- `provider_name varchar(100)`
- `specialty varchar(100)`
- `professional_title varchar(50)`
- `is_hn_mi_physician bool`
- `is_responsible_physician bool`
- `eligible_fields jsonb`
- `effective_from date`
- `effective_to date`

### `md_org_registry`

- `org_id varchar(64)` PK
- `org_name varchar(200)`
- `org_type varchar(32)`
- `city_code varchar(12)`
- `settlement_qualified bool`
- `e_rx_center_connected bool`
- `dual_channel_qualified bool`
- `contract_status varchar(16)`

## 8.2 业务表

### `pt_eligibility`

- `eligibility_id bigserial` PK
- `patient_id varchar(64)`
- `route varchar(32)`
- `disease_id varchar(64)`
- `drug_id bigint`
- `approved_status varchar(16)`
- `start_date date`
- `end_date date`
- `decision_doc_no varchar(64)`
- `responsible_provider_id varchar(64)`
- `evidence_refs jsonb`

### `rx_consult_record`

- `consult_id varchar(64)` PK
- `patient_id varchar(64)`
- `patient_app_session_id varchar(64)`
- `org_id varchar(64)`
- `provider_id varchar(64)`
- `consult_mode varchar(16)`
- `start_time timestamp`
- `end_time timestamp`
- `message_count int`
- `raw_summary jsonb`

### `rx_prescription_header`

- `rx_id bigserial` PK
- `rx_serial_no varchar(64)` unique
- `kyde_consult_id varchar(64)`
- `patient_id varchar(64)`
- `source_org_id varchar(64)`
- `provider_id varchar(64)`
- `issue_time timestamp`
- `sign_hash varchar(128)`
- `long_rx_flag bool`
- `rx_days int`
- `status varchar(16)`
- `raw_payload jsonb`

### `rx_prescription_item`

- `rx_item_id bigserial` PK
- `rx_id bigint`
- `patient_id varchar(64)`
- `issue_time timestamp`
- `line_no int`
- `drug_code varchar(64)`
- `generic_name varchar(200)`
- `dosage_form varchar(100)`
- `spec varchar(100)`
- `qty numeric(18,4)`
- `days_supply int`
- `diagnosis_codes jsonb`
- `indication_text text`
- `prior_auth_id varchar(64)`

### `rx_dispense_header`

- `disp_id bigserial` PK
- `dispense_request_id varchar(64)` unique
- `rx_id bigint`
- `pharmacy_org_id varchar(64)`
- `patient_id varchar(64)`
- `dispense_time timestamp`
- `status varchar(16)`
- `raw_payload jsonb`

### `rx_dispense_item`

- `disp_item_id bigserial` PK
- `disp_id bigint`
- `rx_item_id bigint`
- `drug_code varchar(64)`
- `qty_dispensed numeric(18,4)`
- `days_supply_dispensed int`
- `trace_count int`

### `rx_trace_scan`

- `scan_id bigserial` PK
- `disp_item_id bigint`
- `trace_code varchar(128)`
- `scan_stage varchar(16)`
- `scan_time timestamp`
- `device_id varchar(64)`
- `validation_result varchar(32)`

### `st_settlement_item`

- `settlement_id bigserial` PK
- `patient_id varchar(64)`
- `rx_id bigint`
- `disp_id bigint`
- `route varchar(32)`
- `insurance_type varchar(16)`
- `total_amount numeric(18,2)`
- `fund_amount numeric(18,2)`
- `personal_amount numeric(18,2)`
- `settle_time timestamp`
- `status varchar(16)`
- `raw_payload jsonb`

## 8.3 审核表

### `audit_case`

- `audit_case_id varchar(64)` PK
- `case_type varchar(32)`
- `trigger_event varchar(32)`
- `route varchar(32)`
- `patient_id varchar(64)`
- `rx_id bigint`
- `disp_id bigint`
- `settlement_id bigint`
- `policy_version varchar(32)`
- `risk_level varchar(16)`
- `final_action varchar(32)`
- `case_status varchar(16)`
- `created_at timestamp`
- `updated_at timestamp`

### `audit_rule_hit`

- `hit_id bigserial` PK
- `audit_case_id varchar(64)`
- `rule_id varchar(64)`
- `phase varchar(16)`
- `result varchar(16)`
- `evidence_snapshot jsonb`
- `message text`

### `audit_model_score`

- `score_id bigserial` PK
- `audit_case_id varchar(64)`
- `model_name varchar(64)`
- `model_version varchar(32)`
- `score numeric(6,4)`
- `top_features jsonb`

### `review_task`

- `task_id varchar(64)` PK
- `audit_case_id varchar(64)`
- `queue varchar(32)`
- `assignee varchar(64)`
- `priority int`
- `sla_due_at timestamp`
- `status varchar(16)`

### `review_decision`

- `decision_id bigserial` PK
- `task_id varchar(64)`
- `audit_case_id varchar(64)`
- `final_decision varchar(32)`
- `violation_type varchar(64)`
- `article_ref varchar(256)`
- `notes text`
- `decided_by varchar(64)`
- `decided_at timestamp`

### `training_label`

- `label_id bigserial` PK
- `audit_case_id varchar(64)`
- `label_source varchar(16)`
- `label varchar(64)`
- `feature_snapshot jsonb`
- `model_version_used varchar(32)`
- `created_at timestamp`

## 9. 索引设计

1. `rx_prescription_header(rx_serial_no)` unique
2. `rx_dispense_header(dispense_request_id)` unique
3. `rx_trace_scan(trace_code, scan_stage)` unique
4. `rx_prescription_item(patient_id, drug_code, issue_time)`
5. `st_settlement_item(patient_id, settle_time)`
6. `audit_case(case_status, risk_level, created_at)`

## 10. 接口设计

## 10.1 处方接入

`POST /v1/prescriptions/intake`

作用：

1. 接收恺德互联网医院处方。
2. 生成或更新处方案件。
3. 触发处方预检。

返回：

- `audit_case_id`
- `decision`
- `rule_hits`
- `required_evidence`

## 10.2 处方预检

`POST /v1/prescriptions/precheck`

作用：

1. 同步判定该处方是否可进入后续调剂。
2. 支持互联网医院在正式提交前自检。

## 10.3 调剂前预检

`POST /v1/dispenses/precheck`

作用：

1. 供药店 POS 在调剂前调用。
2. 校验处方状态、重复调剂、追溯码、超量问题。

## 10.4 结算前预检

`POST /v1/settlements/precheck`

作用：

1. 在医保结算前进行最终审核。
2. 输出通过、挂起、人工复核、拒付等动作。

## 10.5 工单终审

`POST /v1/reviews/{taskId}/decision`

作用：

1. 提交人工审核结论。
2. 写入标签。
3. 关闭案件或转申诉。

## 10.6 目录发布

`POST /v1/catalog/publish`

作用：

1. 发布新规则版本。
2. 触发灰度或全量生效。

## 11. DSL 设计要求

规则 DSL 应支持以下能力：

1. 诊断匹配
2. 年龄、性别限制
3. 分期、线次、既往治疗
4. 基因、病理、影像、实验室指标
5. 首次处方专科与机构级别限制
6. 事前审批校验
7. 单次处方天数限制
8. 年累计限制
9. 跨药品组合并限制
10. 缺证据动作与失败动作

支持运算符：

`eq / neq / in / not_in / gt / gte / lt / lte / between / exists / match / contains / count_in_window / overlap_days / group_sum / trace_unique / prior_auth_valid`

## 12. 与现有系统的接入建议

当前仓库已存在：

1. 规则执行与快照能力
2. 规则回放能力
3. 审计与幂等能力
4. agent 特征快照和反馈雏形

因此本项目不建议另起一套独立审核平台，建议在现有架构内新增 `prescription-audit` bounded context，并复用现有能力：

1. 复用 `ruleexec` 做规则执行、trace、snapshot、replay。
2. 复用 `admin` 端建设规则中心、工单中心、风险看板。
3. 在参保人端增加资格状态、处方状态、补证提醒、申诉入口。
4. 新增对接恺德互联网医院与药店 POS 的外部 API。

## 13. 前端落位建议

### 13.1 管理端

新增页面：

1. 双通道规则中心
2. 双通道审核工单台
3. 双通道风险看板
4. 追溯码异常看板
5. 药品目录与版本管理页

### 13.2 参保人端

新增页面或模块：

1. 双通道资格状态
2. 互联网医院问诊状态
3. 处方审核状态
4. 补证提醒
5. 申诉入口

## 14. 测试与验收

### 14.1 P0 必测

1. 无资格患者进入双通道审核被拦截。
2. 资格过期被拦截。
3. 非责任医师处方被命中。
4. 高频药品限定支付范围缺证据进入挂起。
5. 单次超 30 日处方被识别。
6. 非长处方稳定期患者开具 84 天被识别。
7. 短窗内同通用名重复购药被识别。
8. 重复追溯码被识别。

### 14.2 验收指标

1. 规则命中解释完整率 100%
2. 决策留痕完整率 100%
3. 审核案件可回放率 100%
4. 同步预检接口满足 SLA

## 15. 实施分期

### P0

1. 资格核验
2. 责任医师规则
3. 高频药品限定支付范围规则
4. 天数限制
5. 重复购药
6. 追溯码唯一性
7. 工单台与人工复核

### P1

1. 334 药品规则原子化
2. 同组累计限制
3. 异常协同模型
4. 风险看板

### P2

1. 相似案件召回
2. 审核意见自动生成
3. 规则回归平台
4. 图谱与时序风控

## 16. 风险与注意事项

1. 不得让 LLM 直接决定医保给付。
2. 不得让模型替代政策规则。
3. 不得把健康管理评分结果直接作为拒付依据。
4. 门慢特规则若主数据不完整，应先降级为资格核验 + 人工复核。
5. “AI 自动生成处方嫌疑”只能作为高风险信号，不应作为缺乏权威证据前提下的硬拒付条件。
