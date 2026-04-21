# Migration Seed Audit

> 审计日期：2026-04-12（S49）
> 审计范围：`backend/src/main/resources/db/migration/V*.sql`
> 总 migration 数：98
> 含 `INSERT INTO` 的 migration 数：36
> 总 `INSERT INTO` 条数：319

## 分类定义

- 🟢 `config`：业务配置、规则、目录、产品、字典，dev/h2/prod 都可能需要
- 🔴 `demo`：persona、样例事件、演示权益、测试账号，只用于 dev/h2
- 🟡 `mixed`：同一 migration 中同时含 DDL 与 demo seed，或规则配置与样例 seed 混杂

## 逐 migration 分类

| File | INSERT count | Category | Table(s) | Rows belong to | Action needed | Notes |
|---|---:|---|---|---|---|---|
| V2__seed_demo_data.sql | 9 | 🔴 demo | health_profiles, hgi_scores, chronic_diseases, vital_measurements, medical_visit_records, ltc_service_records, ltc_monthly_quotas, physical_exam_reports, profile_tasks | `li_*` 核心 5 persona | baseline 时跳过 | 历史最早的演示种子污染源 |
| V4__add_insurance_model.sql | 2 | 🟢 config | annual_insurance_stats, commercial_products | 商保统计/产品基础配置 | 无需动作 | 配置性 seed |
| V7__work_orders.sql | 1 | 🟡 mixed | ltc_caregivers | 长护 caregiver 示例 | baseline 时跳过 demo 部分 | DDL + 1 条演示 caregiver |
| V8__followup_and_homevisit.sql | 5 | 🟡 mixed | followup_rules, care_plans, care_plan_actions, home_visit_records, followup_tasks | 随访规则 + `li_father/li_mother` 样例 | baseline 时跳过 demo 部分 | 规则配置与演示履约混杂 |
| V9__insurance_products.sql | 20 | 🟢 config | insurance_products, product_coverages, product_health_tasks, product_faqs, audience_rules | 商保产品配置 | 无需动作 | 配置型，prod 可保留 |
| V10__audience_tags.sql | 1 | 🟢 config | audience_tags | 人群标签字典 | 无需动作 | 配置型 |
| V11__enrich_tags_and_pathway_tasks.sql | 14 | 🟢 config | audience_tags, pathway_health_tasks | 标签与路径任务模板 | 无需动作 | 纯配置 |
| V18__service_recommendation_rules.sql | 10 | 🟢 config | service_recommendation_rules | 服务推荐规则 | 无需动作 | 纯配置 |
| V20__seed_health_tasks_li_main.sql | 3 | 🔴 demo | profile_tasks | `li_main` 演示任务 | baseline 时跳过 | 明确绑定 `li_main` |
| V21__med_center_tables.sql | 4 | 🟡 mixed | med_contracts, care_gap_instances, med_rules, med_team_kpi | 家医中心 DDL + `li_*` 合同/缺口 + 规则/KPI 样例 | baseline 时跳过 demo 部分 | DDL + demo 样例混杂 |
| V22__ltc_center_tables.sql | 7 | 🟡 mixed | ltc_applications, ltc_assessments, ltc_benefit_enrollments, ltc_care_plan_items, ltc_dispatch_orders, ltc_review_cases, ltc_caregiver_kpi | 长护业务表 + `li_father/li_mother` 演示记录 | baseline 时跳过 demo 部分 | DDL + demo 样例混杂 |
| V23__ltc_config_tables.sql | 9 | 🟢 config | ltc_service_items, ltc_sop_templates, ltc_risk_hard_triggers, ltc_risk_score_domains, ltc_risk_threshold_config, ltc_plan_base_templates, ltc_plan_addon_rules, ltc_kpi_rules, ltc_kpi_sampling_policies | 长护配置字典 | 无需动作 | 纯配置 |
| V25__caregap_seed_and_alter.sql | 3 | 🟢 config | care_gap_threshold_profiles, care_gap_field_mappings, care_gap_defs | CareGap 阈值/字段映射/定义 | 无需动作 | 纯配置 |
| V27__doctor_team_members.sql | 4 | 🔴 demo | pharmacists, supervising_doctors, care_workers, team_compositions | 演示团队成员 | baseline 时跳过 | 不应直接进 prod |
| V28__benefit_grants.sql | 2 | 🔴 demo | point_accounts, benefit_grants | `li_main/li_father/li_mother` 权益与积分样例 | baseline 时跳过 | 演示权益数据 |
| V30__shanghai_products.sql | 63 | 🟢 config | insurance_products, product_coverages, product_faqs, product_health_tasks | 上海产品目录 | 无需动作 | DDL + 大批配置，prod 可保留 |
| V31__profile_tasks_pathway_fields.sql | 4 | 🟡 mixed | profile_tasks | 新列 DDL + `li_*` 任务更新/重建 | baseline 时跳过 demo 部分 | DDL + demo persona 任务 |
| V32__health_event_log.sql | 5 | 🔴 demo | health_event_log | 5 persona 事件链样例 | baseline 时跳过 | Append-only 表的演示数据 |
| V34__insurance_recommendations.sql | 1 | 🟢 config | insurance_recommendations | 保险推荐配置 | 无需动作 | 配置型 |
| V36__yiyang_residents_seed.sql | 2 | 🔴 demo | resident_diagnoses, vital_measurements | 益阳居民样例 | baseline 时跳过 | 区域演示数据 |
| V38__hunan_products.sql | 22 | 🟢 config | insurance_products, product_coverages, product_faqs, product_health_tasks | 湖南产品目录 | 无需动作 | 配置型 |
| V39__beijing_products.sql | 31 | 🟢 config | insurance_products, product_coverages, product_faqs, product_health_tasks | 北京产品目录 | 无需动作 | 配置型 |
| V40__caregap_closure_referral_seed.sql | 2 | 🔴 demo | care_gap_defs, care_gap_instances | CareGap 转诊闭环样例 | baseline 时跳过 | 含 `li_*` 示例实例 |
| V44__caregap_rule_split_and_new.sql | 3 | 🟢 config | care_gap_defs | CareGap 新规则定义 | 无需动作 | 纯配置 |
| V46__caregap_phase_c_batch1a.sql | 16 | 🟢 config | care_gap_defs | 静态慢病规则定义 | 无需动作 | 纯配置 |
| V47__caregap_phase_c_batch1b_event_infra.sql | 1 | 🟢 config | care_gap_defs | 事件基础设施相关规则定义 | 无需动作 | 纯配置 |
| V48__cfe_foundation.sql | 1 | 🟢 config | cfe_feature_def | CFE feature 定义 | 无需动作 | 纯配置 |
| V49__pathway_engine.sql | 10 | 🟢 config | pathway_def, pathway_stage_def | 路径引擎定义 | 无需动作 | 纯配置 |
| V50__pathway_stage_transition.sql | 7 | 🟡 mixed | cfe_feature_def, health_profiles, chronic_diseases, vital_measurements, medication_records, medical_visit_records | stage transition 规则 + `bf04_*` 测试 persona | baseline 时跳过 demo 部分 | DDL/配置 + 测试 persona |
| V51__pathway_task_engine.sql | 17 | 🟡 mixed | health_profiles, chronic_diseases, vital_measurements, medication_records | BF05 路径任务测试 persona | baseline 时跳过 demo 部分 | 测试 persona 明确绑定 `bf05_*` |
| V52__disease_domain_registry.sql | 7 | 🟢 config | disease_domain_def, cfe_feature_def, pathway_health_tasks | 疾病域注册与任务模板 | 无需动作 | 纯配置 |
| V53__clinical_review_fixes.sql | 1 | 🟢 config | cfe_feature_def | 临床评审修复配置 | 无需动作 | 纯配置 |
| V68__doctor_key_on_health_profiles.sql | 2 | 🟢 config | doctor_profiles | doctor key 直连配置 | 无需动作 | 使用 `WHERE NOT EXISTS`，可视作配置 |
| V69__kpi_engine_tables.sql | 1 | 🟢 config | kpi_metrics | KPI 指标定义 | 无需动作 | 纯配置 |
| V70__seed_insurance_benefit_data.sql | 28 | 🟢 config | insurance_products, audience_rules, disease_queues, milestone_templates, evidence_rules, milestone_steps, benefit_items, reward_strategies, benefit_matrix | 权益与里程碑规则配置 | 无需动作 | 幂等配置范例 |
| V71__ltc_caregiver_key.sql | 1 | 🟡 mixed | ltc_caregivers | `cg_main` caregiver 演示 seed | baseline 时跳过 demo 部分 | DDL + 1 条演示 caregiver |

## 统计总览

| Category | Migration count | INSERT count |
|---|---:|---:|
| 🟢 pure config | 20 | 246 |
| 🔴 pure demo | 8 | 30 |
| 🟡 mixed | 8 | 43 |
| **合计** | **36** | **319** |

## 部署决策矩阵

| 部署场景 | Migration 策略 | data seed 策略 |
|---|---|---|
| dev / h2 | 跑 `db/migration` + `db/migration-demo` 全部 | 加载 `data-config.sql` + `data-demo.sql` + optional `data_bf06_expanded.sql` |
| prod 空库从 V1 启动 | **禁止** | **禁止** |
| prod 接入真实医保/业务库 | `baseline-on-migrate: true` 到当前版本，再跑增量 | `sql.init.mode: never` |
| prod 从隔离试点快照迁移 | 同 baseline 策略 | `sql.init.mode: never` |
| greenfield 特例 | 先人工应用 DDL-only extract，再 baseline | `sql.init.mode: never` |

## 已知债务（S49 不修，仅记录）

| # | 债务 | 受影响 migration | 影响 | 建议处理 |
|---|---|---|---|---|
| 1 | 核心 5 persona 历史 seed 写在 V2 | V2 | 空 prod 库从 V1 启动会灌入 demo persona | 通过 baseline 策略规避 |
| 2 | bf04 / bf05 路径测试 persona 仍在历史 migration | V50, V51 | 会污染空库 prod | 通过 baseline 策略规避 |
| 3 | `cg_main` caregiver 在历史 migration 固化 | V71 | 空库 prod 会出现演示 caregiver | 通过 baseline 策略规避 |
| 4 | 家医 / 长护中心样例与规则配置混写 | V21, V22 | 难以直接提取纯 DDL | 后续若做 DDL extract，必须人工拆分 |

## 未来 migration 新增规范

见 [migration-seed-policy.md](/Users/qq.huang/COPY-practice/Backlog/migration-seed-policy.md)。
