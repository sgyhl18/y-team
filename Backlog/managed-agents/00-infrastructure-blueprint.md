# Healthcare Agent 基础设施蓝图

> **创建日期**: 2026-04-12
> **目的**: 20 个 Healthcare Agent 的数据需求汇总去重，设计"建一次、服务所有"的统一基础设施
> **核心原则**: 不为单个 Agent 打补丁，而是看清全貌后一次性规划到位
> **阅读顺序**: 先读本文档（全貌），再读各类别方法论（01-05），最后看单 Agent 卡片

---

## 一、20 个 Agent × 数据需求矩阵

### 1.1 总览矩阵

> 行 = 数据表/基础设施，列 = Agent 编号，标记使用关系

```
                        ─── A 识别 ──  ─── B 预测 ──  ─── C 推荐 ──  ─── D 评估 ──  ─── E 执行 ──
数据/基础设施             A1  A2  A3  A4  B1  B2  B3  B4  C1  C2  C3  C4  D1  D2  D3  D4  E1  E2  E3  E4
─────────────────────   ──  ──  ──  ──  ──  ──  ──  ──  ──  ──  ──  ──  ──  ──  ──  ──  ──  ──  ──  ──
【已有表】
health_profiles          *       *   *   *   *   *   *   *   *   *       *   *   *   *       *   *   *
chronic_diseases         *   *   *       *       *   *   *           *   *       *
medical_visit_records    *       *           *   *   *                   *   *
medication_records       *   *   *               *   *           *       *
vital_measurements       *                       *   *
care_gap_instances               *       *                   *       *       *           *
followup_tasks                       *   *               *               *   *           *       *
hgi_scores                       *       *   *   *       *   *           *   *           *
kpi_scores/items                     *                                       *
home_visit_records                   *                       *
ltc_caregivers                                               *
work_orders                                                                          *   *
incident_reports                                                                         *
messages                                                                             *   *   *
doctor_settlements                   *                                       *
cfe_feature_results      *               *           *
insurance_products                                       *                       *
rule_execution_trace     *   *   *   *   *   *   *   *   *   *   *   *   *   *   *   *   *   *   *   *

【需新建的表】
claims（结算明细）               *           *   *                   *           *       *
hgi_score_history                    *   *   *   *       *               *
feature_snapshots                    *   *   *   *
decision_feedback                                    *       *               *           *
audit_decisions                  *                                                   *
patient_satisfaction                 *                                       *
policy_records                                       *                           *
drug_knowledge_base          *                               *
clinical_pathway_std         *   *                                   *
intervention_outcomes                                *                   *

【G1-G6 基础设施】
G1 事件流(event_log)     *   *   *   *   *   *   *   *   *   *   *   *   *   *   *   *   *   *   *   *
G2 特征快照                          *   *   *   *
G3 结局标注                          *   *   *   *               *   *
G4 决策反馈                                      *       *               *           *
G5 规则版本化            *   *   *   *   *   *   *   *   *   *   *   *   *   *   *   *   *   *   *   *
G6 脱敏管道              *   *   *   *   *   *   *   *   *   *   *   *   *   *   *   *   *   *   *   *
```

### 1.2 被引用次数排序（建设优先级）

| 数据/基础设施 | 被多少 Agent 使用 | 优先级 |
|---|---|---|
| G1 事件流 / G5 规则版本 / G6 脱敏 | **20/20** | P0 — 必须先建 |
| health_profiles | 17/20 | 已有 |
| rule_execution_trace | 20/20 | 已有，需扩展 |
| **claims（结算明细）** | **6/20** | **P0 — 最重要的新表** |
| hgi_scores | 10/20 | 已有 |
| chronic_diseases | 10/20 | 已有 |
| **hgi_score_history** | **6/20** | **P1 — 第二重要的新表** |
| care_gap_instances | 6/20 | 已有 |
| followup_tasks | 6/20 | 已有 |
| **feature_snapshots** | **4/20** | **P1 — 所有预测类 Agent 依赖** |
| **decision_feedback** | **4/20** | **P1 — 所有反馈学习依赖** |
| medical_visit_records | 6/20 | 已有 |
| medication_records | 6/20 | 已有 |
| messages | 3/20 | 已有 |
| clinical_pathway_std | 3/20 | P2 — 外部知识库 |
| drug_knowledge_base | 2/20 | P2 — 外部知识库 |
| audit_decisions | 2/20 | P2 — 审核闭环 |
| patient_satisfaction | 2/20 | P2 — 数据采集 |
| policy_records | 2/20 | P2 — 保险业务 |
| intervention_outcomes | 2/20 | P2 — 长期追踪 |

---

## 二、需新建的数据表设计（统一 Schema）

### 2.1 P0：claims（医保结算明细）

**被使用**：A3 费用异常、B2 费用预测、B3 事件预测、D1 适宜性、D4 产品评估、E1 理赔审核

```sql
CREATE TABLE claims (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    claim_id        VARCHAR(30) NOT NULL UNIQUE COMMENT '结算单号',
    persona_key     VARCHAR(50) NOT NULL COMMENT '参保人',
    provider_id     VARCHAR(20) COMMENT '医疗机构编码',
    provider_name   VARCHAR(100) COMMENT '医疗机构名称',
    department      VARCHAR(50) COMMENT '科室',
    visit_record_id BIGINT COMMENT '关联就诊记录（FK）',
    claim_date      DATE NOT NULL COMMENT '结算日期',
    claim_type      VARCHAR(20) NOT NULL COMMENT '门诊/住院/药店/特殊病种',
    -- DRG/DIP 分组（住院场景）
    drg_code        VARCHAR(20) COMMENT 'DRG 分组编码',
    dip_code        VARCHAR(20) COMMENT 'DIP 病种编码',
    primary_diag    VARCHAR(20) COMMENT '主诊断 ICD-10 编码',
    -- 费用分项
    total_amount    DECIMAL(12,2) NOT NULL COMMENT '总费用',
    drug_amount     DECIMAL(12,2) COMMENT '药品费',
    test_amount     DECIMAL(12,2) COMMENT '检查检验费',
    material_amount DECIMAL(12,2) COMMENT '材料费',
    surgery_amount  DECIMAL(12,2) COMMENT '手术费',
    bed_amount      DECIMAL(12,2) COMMENT '床位费',
    other_amount    DECIMAL(12,2) COMMENT '其他费用',
    -- 结算分割
    insurance_paid  DECIMAL(12,2) COMMENT '医保支付',
    self_paid       DECIMAL(12,2) COMMENT '个人自付',
    deductible      DECIMAL(12,2) COMMENT '起付线内金额',
    -- 住院特有
    admit_date      DATE COMMENT '入院日期',
    discharge_date  DATE COMMENT '出院日期',
    los_days        INT COMMENT '住院天数',
    -- 审核（Agent 输出写回）
    anomaly_score   DECIMAL(5,4) COMMENT '模型异常分 0-1',
    audit_flag      VARCHAR(20) DEFAULT 'PENDING' COMMENT 'PENDING/AUTO_PASS/SUSPECTED/CONFIRMED',
    audit_rule_hits VARCHAR(500) COMMENT '命中规则编码列表',
    audited_by      VARCHAR(50) COMMENT '审核人（人工审核时）',
    audited_at      TIMESTAMP COMMENT '审核时间',
    -- 元数据
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_persona (persona_key),
    INDEX idx_provider (provider_id),
    INDEX idx_claim_date (claim_date),
    INDEX idx_drg (drg_code),
    INDEX idx_audit_flag (audit_flag)
) COMMENT '医保结算明细 — 费用异常/预测/评估的核心数据源';
```

### 2.2 P1：hgi_score_history（HGI 分历史快照）

**被使用**：B1 Gap 预测、B2 费用预测、B3 事件预测、B4 疾病进展、C1 路径推荐、D2 效果评估

```sql
CREATE TABLE hgi_score_history (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key     VARCHAR(50) NOT NULL,
    snapshot_month  VARCHAR(7) NOT NULL COMMENT '快照月份 YYYY-MM',
    h_score         DECIMAL(5,2) COMMENT 'H 分',
    p_score         DECIMAL(5,2) COMMENT 'P 分',
    r_tier          VARCHAR(5) COMMENT 'R 分层 R0-R3',
    hgi_total       DECIMAL(5,2) COMMENT 'HGI 总分',
    layer_code      VARCHAR(5) COMMENT '人群分层 L0-L5',
    -- 维度明细（支持归因分析）
    h_dimensions_json TEXT COMMENT 'H 分各维度快照 {M1:x, M2:y, ...}',
    p_breakdown_json  TEXT COMMENT 'P 分分解快照',
    -- 元数据
    calculated_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_persona_month (persona_key, snapshot_month),
    INDEX idx_month (snapshot_month)
) COMMENT 'HGI 分月度快照 — 支持纵向趋势分析和效果评估';
```

> **生成方式**：每月 1 日定时任务从 `hgi_scores` 当前值复制一份快照。

### 2.3 P1：feature_snapshots（特征快照）

**被使用**：B1-B4 所有预测类 Agent

```sql
CREATE TABLE feature_snapshots (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key     VARCHAR(50) NOT NULL,
    snapshot_month  VARCHAR(7) NOT NULL COMMENT '快照月份',
    feature_domain  VARCHAR(30) NOT NULL COMMENT '特征域：clinical/cost/behavior/medication',
    features_json   TEXT NOT NULL COMMENT '该域所有特征的 JSON 快照',
    -- 元数据
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uk_persona_month_domain (persona_key, snapshot_month, feature_domain),
    INDEX idx_month (snapshot_month)
) COMMENT '特征快照 — 预测类 Agent 训练时需要"当时"的特征值';
```

> **设计要点**：特征按域分存（clinical/cost/behavior/medication），避免单行 JSON 过大。每月跑批时，从各业务表提取特征写入。

### 2.4 P1：decision_feedback（决策反馈）

**被使用**：C1 路径推荐、C3 资源匹配、D3 绩效评估、E2 智能工单

```sql
CREATE TABLE decision_feedback (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    decision_type   VARCHAR(30) NOT NULL COMMENT '决策类型：care_gap_action/pathway_change/workorder_assign/...',
    decision_id     VARCHAR(50) NOT NULL COMMENT '决策的业务 ID（如 care_gap_instance_id）',
    persona_key     VARCHAR(50) COMMENT '相关患者',
    actor_key       VARCHAR(50) NOT NULL COMMENT '决策者（医生/管理员 key）',
    actor_role      VARCHAR(20) NOT NULL COMMENT 'doctor/admin/caregiver',
    -- Agent 推荐 vs 人的决策
    agent_suggestion VARCHAR(200) COMMENT 'Agent/系统的推荐内容',
    actual_decision  VARCHAR(200) NOT NULL COMMENT '人实际的决策',
    accepted         BOOLEAN COMMENT '是否采纳了 Agent 推荐',
    rejection_reason VARCHAR(200) COMMENT '拒绝原因（如果未采纳）',
    -- 元数据
    decided_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_type (decision_type),
    INDEX idx_actor (actor_key),
    INDEX idx_decided_at (decided_at)
) COMMENT '决策反馈 — 记录人对系统推荐的采纳/拒绝，用于强化学习';
```

### 2.5 P2：audit_decisions（审核决策历史）

**被使用**：A3 费用异常、E1 理赔审核

```sql
CREATE TABLE audit_decisions (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    claim_id        VARCHAR(30) NOT NULL COMMENT '关联结算单',
    auditor_id      VARCHAR(50) NOT NULL COMMENT '审核员',
    decision        VARCHAR(20) NOT NULL COMMENT 'NORMAL/ABNORMAL/NEED_REVIEW',
    anomaly_type    VARCHAR(30) COMMENT '异常类型编码（CA-01~CA-10）',
    reason          TEXT COMMENT '审核理由',
    amount_adjusted DECIMAL(12,2) COMMENT '核减金额',
    decided_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_claim (claim_id),
    INDEX idx_decision (decision)
) COMMENT '审核决策历史 — 费用异常 Agent 的 Level 2 标签来源';
```

### 2.6 P2：patient_satisfaction（满意度评价）

**被使用**：A4 服务质量、D3 绩效评估

```sql
CREATE TABLE patient_satisfaction (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    persona_key     VARCHAR(50) NOT NULL,
    service_type    VARCHAR(30) NOT NULL COMMENT 'visit/homevisit/followup/...',
    service_id      BIGINT COMMENT '关联服务 ID',
    provider_key    VARCHAR(50) COMMENT '服务提供者 key（医生/照护师）',
    overall_score   TINYINT NOT NULL COMMENT '总评 1-5',
    dimensions_json TEXT COMMENT '分维度评分 {attitude:5, timeliness:4, ...}',
    comment         TEXT COMMENT '文字评价',
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_persona (persona_key),
    INDEX idx_provider (provider_key)
) COMMENT '患者满意度 — KPI b3 维度和服务质量 Agent 的数据源';
```

### 2.7 P2：其他表（简要说明）

| 表 | 用途 | 数据来源 | 被哪些 Agent 使用 |
|---|---|---|---|
| `policy_records` | 保单记录（投保/续保/退保） | 保险业务系统 | C2 产品推荐、D4 产品评估 |
| `drug_knowledge_base` | 药物知识图谱（适应症、禁忌、相互作用） | 药监局标准数据库 | A2 用药风险、C4 用药优化 |
| `clinical_pathway_std` | 临床路径标准（诊断→标准检查/治疗/天数） | 卫健委临床路径库 | A3 费用异常、D1 适宜性 |
| `intervention_outcomes` | 干预-结局配对（干预措施→HGI 变化） | 由 G3 结局标注管道生成 | C1 路径推荐、D2 效果评估 |

---

## 三、G1-G6 基础设施技术方案

### G1：事件流（Event Log）

**目的**：记录系统中每一个有训练价值的业务事件

**方案**：扩展现有 `rule_execution_trace` 表为通用事件表

```sql
CREATE TABLE event_log (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    event_type      VARCHAR(50) NOT NULL COMMENT '事件类型',
    event_source    VARCHAR(50) NOT NULL COMMENT '来源服务/模块',
    persona_key     VARCHAR(50) COMMENT '相关患者',
    actor_key       VARCHAR(50) COMMENT '操作者',
    entity_type     VARCHAR(50) COMMENT '关联实体类型',
    entity_id       VARCHAR(50) COMMENT '关联实体 ID',
    context_json    TEXT COMMENT '事件上下文（输入特征快照）',
    result_json     TEXT COMMENT '事件结果',
    rule_version    VARCHAR(20) COMMENT '触发的规则版本',
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_event_type (event_type),
    INDEX idx_persona (persona_key),
    INDEX idx_created (created_at)
) COMMENT '统一事件流 — 所有 Agent 的训练数据入口';
```

**事件类型清单**：

| event_type | 触发点 | 训练用途 |
|---|---|---|
| `CARE_GAP_OPENED` | CareGap 引擎检测到新缺口 | B1 预测 |
| `CARE_GAP_CLOSED` | 医生/患者关闭缺口 | B1 预测、D2 评估 |
| `TASK_COMPLETED` | 随访任务完成 | A4 质量、D3 绩效 |
| `TASK_OVERDUE` | 随访任务逾期 | A4 质量、B1 预测 |
| `VISIT_RECORDED` | 就诊记录写入 | A1 疾病、B3 事件 |
| `CLAIM_SUBMITTED` | 结算单提交 | A3 费用、B2 预测 |
| `CLAIM_AUDITED` | 费用审核完成 | A3 费用、E1 理赔 |
| `MEDICATION_PRESCRIBED` | 处方开具 | A2 用药 |
| `HGI_RECALCULATED` | HGI 分重算 | D2 评估 |
| `PATHWAY_CHANGED` | 路径阶段变更 | C1 推荐 |
| `WORKORDER_CREATED` | 工单创建 | E2 工单 |
| `WORKORDER_RESOLVED` | 工单结案 | E2 工单 |
| `APPOINTMENT_CREATED` | 预约创建 | E3 沟通 |
| `SERVICE_APPROVED` | 服务审批通过 | A4 质量 |
| `INCIDENT_REPORTED` | 事件上报 | A4 质量、E2 工单 |
| `NOTIFICATION_SENT` | 通知发送 | E3 沟通 |
| `AGENT_SUGGESTION` | Agent 推荐 | C1/C3 推荐 |
| `FEEDBACK_RECEIVED` | 人对 Agent 的反馈 | C1/C3/D3 |

### G2：特征快照

**目的**：预测类 Agent 训练时需要"事件发生前的特征值"

**方案**：每月 1 日凌晨定时任务，从各业务表提取特征存入 `feature_snapshots`

```
FeatureSnapshotScheduler（每月 1 日 04:00）
  ├── clinical 域：H 分各维度、慢病列表、CFE 特征
  ├── cost 域：近 3/6/12 月费用均值、费用增长率、药占比
  ├── behavior 域：就诊频率、多头就诊数、任务完成率
  └── medication 域：用药数量、换药频率、PDC 依从率
```

### G3：结局标注

**目的**：评估类 Agent 需要知道"后来怎样了"

**方案**：
- `hgi_score_history`（每月快照）— 支持前后对比
- `claims` 聚合（月/季度费用汇总）— 支持费用结局
- 事件标记（住院/急诊/死亡）— 支持重大事件结局

```
结局标注管道（每月跑批）
  ├── HGI 分变化 = 当月快照 - 6个月前快照
  ├── 费用变化 = 当月 claims 总额 - 前期均值
  ├── 事件发生 = 是否有新住院/急诊/长护升级
  └── 写入 intervention_outcomes 表
```

### G4：决策反馈

**目的**：推荐类 Agent 需要知道"人是否采纳了建议"

**方案**：在以下触发点写入 `decision_feedback`：
- Care Gap 派发：医生接受/拒绝
- 路径变更：医生同意/修改
- 工单分配：管理员确认/调整
- 服务推荐：患者接受/忽略

**前端改动**：在派发/推荐的交互中，增加"采纳/修改/拒绝"选项和原因输入。

### G5：规则版本化

**目的**：标注标准可追溯（"这条数据是用哪个版本的规则标注的"）

**现状**：V73 `rule_release` 已建立基础
**扩展**：event_log 的 `rule_version` 字段关联到 `rule_release.version`

### G6：脱敏管道

**目的**：模型出域前确保无患者信息泄漏

**方案**：

| 层级 | 措施 | 说明 |
|---|---|---|
| 数据层 | 训练数据自动脱敏 | persona_key → hash；姓名/身份证/电话 → 移除 |
| 模型层 | 差分隐私训练 | LightGBM 支持 `min_data_in_leaf` 约束 |
| 导出层 | 出域审查脚本 | 扫描 model.bin 确认无明文 PII |
| 流程层 | 出域审批单 | 记录模型用途、训练数据范围、脱敏措施 |

---

## 四、建设路线图

### 4.1 三阶段推进

```
阶段 1: 数据地基（2-3 个 Sprint）
  ├── claims 表 + 种子数据
  ├── hgi_score_history 表 + 月度快照定时任务
  ├── event_log 表 + 在现有 15 个业务触发点埋点
  └── feature_snapshots 表 + 月度提取定时任务
  │
  │ 产出：数据开始积累，3-6 个月后可训练
  │
阶段 2: 规则引擎扩展（2-3 个 Sprint）
  ├── 费用审核规则库（CA-01 ~ CA-30）
  ├── 用药风险规则库（复用药物知识库）
  ├── decision_feedback 表 + 前端采纳/拒绝交互
  └── audit_decisions 表 + 审查工作台
  │
  │ 产出：规则自动标注开始运转，Level 1 标签积累
  │
阶段 3: 训练管道 + 部署接口（2 个 Sprint）
  ├── 训练环境搭建（域内独立服务器）
  ├── 第一个模型训练（A3 费用异常）
  ├── 模型服务接口（predict API）
  └── 管理端审查工作台接入模型打分
  │
  │ 产出：第一个 Agent 上线运转，飞轮开始转动
```

### 4.2 Agent 上线顺序

| 批次 | Agent | 原因 | 前置条件 |
|---|---|---|---|
| **第一批** | A3 费用异常 | 价值最高 + 规则标注最成熟 | claims 表 + 审核规则 |
| **第一批** | E2 智能工单 | 已有基础（WorkOrder 状态机） | event_log + decision_feedback |
| **第二批** | B1 Gap 预测 | Care Gap 引擎已有 25 条规则 | feature_snapshots + hgi_score_history |
| **第二批** | A2 用药风险 | 结构化数据 + 规则驱动 | drug_knowledge_base |
| **第三批** | D2 效果评估 | 需 6+ 个月纵向数据 | hgi_score_history 积累 |
| **第三批** | B3 事件预测 | 需住院事件标签积累 | claims + hgi_score_history |
| **第四批** | D1 适宜性 | 需临床路径标准库 | clinical_pathway_std |
| **第四批** | C1 路径推荐 | 需干预-结局数据积累 | intervention_outcomes |
| **第五批** | 其余 Agent | 依赖外部数据或长周期积累 | 按数据就绪程度排序 |

### 4.3 数据积累时间线

```
Month 0: claims + event_log + hgi_score_history 表上线
         ↓ 数据开始写入
Month 3: 积累 3 个月 claims → 可训练 A3 费用异常（首版）
         积累 3 个月 event_log → 可训练 E2 智能工单（首版）
Month 6: 积累 6 个月纵向数据 → 可训练 B1/B3 预测类
         积累 6 个月 HGI 快照 → 可训练 D2 效果评估
Month 12: 积累完整年度数据 → 所有 Agent 可训练
          季节性模式可捕捉
```

---

## 五、与现有系统的改动清单（一次性规划）

### 5.1 数据库 Migration

| 序号 | Migration | 表 | 优先级 |
|---|---|---|---|
| V78 | claims 表 | claims | P0 |
| V79 | hgi_score_history 表 | hgi_score_history | P1 |
| V80 | event_log 表 | event_log | P1 |
| V81 | feature_snapshots 表 | feature_snapshots | P1 |
| V82 | decision_feedback 表 | decision_feedback | P1 |
| V83 | audit_decisions 表 | audit_decisions | P2 |
| V84 | patient_satisfaction 表 | patient_satisfaction | P2 |

### 5.2 后端 Service

| 序号 | Service | 职责 | 优先级 |
|---|---|---|---|
| 1 | `EventLogService` | 统一事件写入（被 15+ 个触发点调用） | P0 |
| 2 | `HgiSnapshotScheduler` | 每月 HGI 分快照 | P1 |
| 3 | `FeatureSnapshotScheduler` | 每月特征提取 | P1 |
| 4 | `CostAuditService` | 费用审核规则执行 | P1 |
| 5 | `OutcomeLabeler` | 结局标注管道 | P2 |
| 6 | `ModelPredictService` | 模型推理接口（加载 model.bin） | P2 |

### 5.3 前端页面

| 序号 | 页面 | 功能 | 优先级 |
|---|---|---|---|
| 1 | CostAuditPage | 费用异常审查工作台 | P2 |
| 2 | 各抽屉增加反馈按钮 | decision_feedback 采集 | P1 |

### 5.4 定时任务

| 序号 | 任务 | 频率 | 优先级 |
|---|---|---|---|
| 1 | HGI 月度快照 | 每月 1 日 03:00 | P1 |
| 2 | 特征月度提取 | 每月 1 日 04:00 | P1 |
| 3 | 结局标注 | 每月 1 日 05:00 | P2 |
| 4 | 模型重训触发 | 每月 15 日 02:00 | P3 |

---

## 六、风险与约束

| 风险 | 影响 | 缓解措施 |
|---|---|---|
| claims 数据源未接通 | A3/B2/B3/D1/E1 五个 Agent 无法启动 | 先用种子数据模拟，架构就位等数据 |
| 纵向数据积累需时间 | 预测类/评估类 Agent 需 6+ 个月 | 先上规则驱动的识别类和执行类 |
| 药物知识库不完整 | A2/C4 受限 | 接药监局标准数据或购买商业库 |
| 满意度数据缺失 | A4/D3 的 b3 维度无法激活 | 在四端系统增加评价入口 |
| 临床路径标准缺失 | D1 适宜性评估受限 | 先用 DRG 均值作为基线 |
| 训练环境算力 | 多 Agent 并行训练 | 优先 CPU 密集的 LightGBM，无需 GPU |

---

## 七、关键设计原则

1. **一表多用**：claims 表服务 6 个 Agent，不为每个 Agent 建专属表
2. **渐进增强**：先有表结构，再积累数据，再训练模型 — 每一步都有独立价值
3. **规则先行**：每个 Agent 先用规则引擎跑，同时积累 ML 训练数据
4. **生产隔离**：训练环境完全独立，数据仓库 T+1 只读副本
5. **出域安全**：只导出模型权重和配置，训练数据永不出域
6. **反馈闭环**：每个人工决策都记录，持续改进模型和规则
