-- S26-2: minimal seed data for insurance / audience / disease handbook pages

INSERT INTO insurance_products
    (product_code, name, badge, theme_color, price_label, price_min, tagline, description,
     enabled, sort_order, insurance_company, age_range, coverage_period, health_mgmt_services,
     rate_table_json, drug_catalog_name, product_type)
SELECT 'SH_HGI_BASIC', 'HGI基础保障版', '试点', 'blue', '¥899/年', 899.00,
       '社区慢病管理与基础门诊补充', '适合健康及轻度风险家庭的试点保障产品',
       TRUE, 101, 'HGI试点联合承保', '18-75岁', '1年期', '随访、问卷、消息提醒',
       '{"base":899}', '基础药品目录', 'SH_COMMERCIAL'
WHERE NOT EXISTS (SELECT 1 FROM insurance_products WHERE product_code = 'SH_HGI_BASIC');

INSERT INTO insurance_products
    (product_code, name, badge, theme_color, price_label, price_min, tagline, description,
     enabled, sort_order, insurance_company, age_range, coverage_period, health_mgmt_services,
     rate_table_json, drug_catalog_name, product_type)
SELECT 'SH_HGI_CHRONIC', 'HGI慢病管理版', '推荐', 'emerald', '¥1288/年', 1288.00,
       '高血压/糖尿病随访与用药管理', '适合高血压、糖尿病等慢病人群的试点保障产品',
       TRUE, 102, 'HGI试点联合承保', '35-85岁', '1年期', '家医随访、依从管理、化验提醒',
       '{"base":1288}', '慢病药品目录', 'SH_COMMERCIAL'
WHERE NOT EXISTS (SELECT 1 FROM insurance_products WHERE product_code = 'SH_HGI_CHRONIC');

INSERT INTO insurance_products
    (product_code, name, badge, theme_color, price_label, price_min, tagline, description,
     enabled, sort_order, insurance_company, age_range, coverage_period, health_mgmt_services,
     rate_table_json, drug_catalog_name, product_type)
SELECT 'SH_HGI_LTC', 'HGI长护支持版', '长护', 'amber', '¥2388/年', 2388.00,
       '失能风险支持与照护协同', '适合长护家庭的试点服务包',
       TRUE, 103, 'HGI试点联合承保', '55-90岁', '1年期', '评估协助、照护排班、复能跟踪',
       '{"base":2388}', '长护支持目录', 'SH_COMMERCIAL'
WHERE NOT EXISTS (SELECT 1 FROM insurance_products WHERE product_code = 'SH_HGI_LTC');

INSERT INTO insurance_products
    (product_code, name, badge, theme_color, price_label, price_min, tagline, description,
     enabled, sort_order, insurance_company, age_range, coverage_period, health_mgmt_services,
     rate_table_json, drug_catalog_name, product_type)
SELECT 'SH_HGI_CHILD', '沪儿保试点版', '少儿', 'sky', '¥199/年', 199.00,
       '学龄儿童筛查与基础门诊补充', '适合儿童家庭的试点产品',
       TRUE, 104, 'HGI试点联合承保', '0-18岁', '1年期', '视力/口腔/BMI/心理测评',
       '{"base":199}', '少儿目录', 'SH_COMMERCIAL'
WHERE NOT EXISTS (SELECT 1 FROM insurance_products WHERE product_code = 'SH_HGI_CHILD');

INSERT INTO insurance_products
    (product_code, name, badge, theme_color, price_label, price_min, tagline, description,
     enabled, sort_order, insurance_company, age_range, coverage_period, health_mgmt_services,
     rate_table_json, drug_catalog_name, product_type)
SELECT 'BJ_GAODUAN', '北京高端医疗试点版', '异地', 'violet', '咨询报价', NULL,
       '北京高端医疗达标升级', '北京试点产品，用于多城市产品库展示',
       TRUE, 201, '北京试点联合承保', '18-65岁', '1年期', '体检、筛查、复查跟踪',
       '{"city":"beijing"}', '北京高端目录', 'BJ_COMMERCIAL'
WHERE NOT EXISTS (SELECT 1 FROM insurance_products WHERE product_code = 'BJ_GAODUAN');

INSERT INTO insurance_products
    (product_code, name, badge, theme_color, price_label, price_min, tagline, description,
     enabled, sort_order, insurance_company, age_range, coverage_period, health_mgmt_services,
     rate_table_json, drug_catalog_name, product_type)
SELECT 'HN_XUEPINGXIAN', '湖南学平险试点版', '异地', 'cyan', '¥129/年', 129.00,
       '少儿保障与学校场景服务', '湖南试点产品，用于多城市产品库展示',
       TRUE, 301, '湖南试点联合承保', '0-18岁', '1年期', '筛查、随访、家校联动',
       '{"city":"hunan"}', '湖南少儿目录', 'HN_COMMERCIAL'
WHERE NOT EXISTS (SELECT 1 FROM insurance_products WHERE product_code = 'HN_XUEPINGXIAN');

INSERT INTO insurance_products
    (product_code, name, badge, theme_color, price_label, price_min, tagline, description,
     enabled, sort_order, insurance_company, age_range, coverage_period, health_mgmt_services,
     rate_table_json, drug_catalog_name, product_type)
SELECT 'SH_HIGH_END', '上海高端医疗试点版', '升级', 'indigo', '咨询报价', NULL,
       '健康成人筛查与保障升级', '健康成人达标升级试点产品',
       TRUE, 105, 'HGI试点联合承保', '25-60岁', '1年期', '年度体检、癌筛、异常复查',
       '{"base":"custom"}', '高端目录', 'SH_COMMERCIAL'
WHERE NOT EXISTS (SELECT 1 FROM insurance_products WHERE product_code = 'SH_HIGH_END');

INSERT INTO audience_rules (rule_name, description, conditions_json, product_codes, priority, enabled)
SELECT '健康家庭基础保障', '健康或低风险家庭推荐基础保障', '{"tags":["HEALTHY","LOW_RISK"]}', 'SH_HGI_BASIC', 10, TRUE
WHERE NOT EXISTS (SELECT 1 FROM audience_rules WHERE rule_name = '健康家庭基础保障');
INSERT INTO audience_rules (rule_name, description, conditions_json, product_codes, priority, enabled)
SELECT '老年慢病重点管理', '65岁以上慢病人群推荐慢病管理版', '{"tags":["ELDERLY_65","HTN","DM"]}', 'SH_HGI_CHRONIC', 20, TRUE
WHERE NOT EXISTS (SELECT 1 FROM audience_rules WHERE rule_name = '老年慢病重点管理');
INSERT INTO audience_rules (rule_name, description, conditions_json, product_codes, priority, enabled)
SELECT '卒中康复协同', '卒中康复期优先推荐长护支持', '{"tags":["POST_STROKE","LTC_NEED"]}', 'SH_HGI_LTC', 30, TRUE
WHERE NOT EXISTS (SELECT 1 FROM audience_rules WHERE rule_name = '卒中康复协同');
INSERT INTO audience_rules (rule_name, description, conditions_json, product_codes, priority, enabled)
SELECT '少儿筛查达标', '儿童完成基础筛查后推荐少儿保障', '{"tags":["CHILD","SCREENING_READY"]}', 'SH_HGI_CHILD', 40, TRUE
WHERE NOT EXISTS (SELECT 1 FROM audience_rules WHERE rule_name = '少儿筛查达标');
INSERT INTO audience_rules (rule_name, description, conditions_json, product_codes, priority, enabled)
SELECT '高端健康升级', '健康成人达标后推荐高端医疗升级', '{"tags":["HEALTHY_ADULT","CHECKUP_DONE"]}', 'SH_HIGH_END', 50, TRUE
WHERE NOT EXISTS (SELECT 1 FROM audience_rules WHERE rule_name = '高端健康升级');

INSERT INTO disease_queues (code, name, disease_code, tier, identification_rules, target_count, current_count, enrolled_count, enabled)
SELECT 'HTN_QUEUE_STD', '高血压标准管理队列', 'HTN_G3_comp', 'QUEUE',
       '{"any_of":["I10"],"note":"高血压确诊人群"}', 120, 38, 24, TRUE
WHERE NOT EXISTS (SELECT 1 FROM disease_queues WHERE code = 'HTN_QUEUE_STD');
INSERT INTO disease_queues (code, name, disease_code, tier, identification_rules, target_count, current_count, enrolled_count, enabled)
SELECT 'DM_QUEUE_STD', '糖尿病标准管理队列', 'DM_comp', 'QUEUE',
       '{"any_of":["E11"],"note":"糖尿病确诊人群"}', 96, 29, 18, TRUE
WHERE NOT EXISTS (SELECT 1 FROM disease_queues WHERE code = 'DM_QUEUE_STD');

INSERT INTO milestone_templates (milestone_id, name, disease_code, time_window_days, escalation_policy, display_order, enabled)
SELECT 'HTN_MS_01', '高血压基线与达标管理', 'HTN_G3_comp', 90, 'ALERT_DOCTOR', 1, TRUE
WHERE NOT EXISTS (SELECT 1 FROM milestone_templates WHERE milestone_id = 'HTN_MS_01');
INSERT INTO milestone_templates (milestone_id, name, disease_code, time_window_days, escalation_policy, display_order, enabled)
SELECT 'DM_MS_01', '糖尿病基线与复查管理', 'DM_comp', 90, 'ALERT_DOCTOR', 1, TRUE
WHERE NOT EXISTS (SELECT 1 FROM milestone_templates WHERE milestone_id = 'DM_MS_01');

INSERT INTO evidence_rules (code, name, disease_code, source_type, source_table, source_field, match_type, match_value, time_window_days, enabled)
SELECT 'EV_HTN_BP', '血压监测记录', 'HTN_G3_comp', 'PLATFORM_DB', 'vital_measurements', 'type', 'KEYWORD', 'blood_pressure', 90, TRUE
WHERE NOT EXISTS (SELECT 1 FROM evidence_rules WHERE code = 'EV_HTN_BP');
INSERT INTO evidence_rules (code, name, disease_code, source_type, source_table, source_field, match_type, match_value, time_window_days, enabled)
SELECT 'EV_DM_HBA1C', '糖化血红蛋白检测', 'DM_comp', 'PLATFORM_DB', 'clinical_checks', 'check_code', 'KEYWORD', 'HbA1c', 180, TRUE
WHERE NOT EXISTS (SELECT 1 FROM evidence_rules WHERE code = 'EV_DM_HBA1C');

INSERT INTO milestone_steps (milestone_id, step_id, task_code, task_name, evidence_code, deadline_days, reminder_days, step_order)
SELECT 'HTN_MS_01', 'HTN_MS_01_S1', 'HTN_BP_MONITOR', '完成家庭血压监测', 'EV_HTN_BP', 30, '[7,3,1]', 1
WHERE NOT EXISTS (SELECT 1 FROM milestone_steps WHERE milestone_id = 'HTN_MS_01' AND step_id = 'HTN_MS_01_S1');
INSERT INTO milestone_steps (milestone_id, step_id, task_code, task_name, evidence_code, deadline_days, reminder_days, step_order)
SELECT 'DM_MS_01', 'DM_MS_01_S1', 'DM_HBA1C_RECHECK', '完成糖化血红蛋白复查', 'EV_DM_HBA1C', 90, '[14,7,3]', 1
WHERE NOT EXISTS (SELECT 1 FROM milestone_steps WHERE milestone_id = 'DM_MS_01' AND step_id = 'DM_MS_01_S1');

INSERT INTO benefit_items (code, name, tier, category, value, unit, valid_days, description, enabled)
SELECT 'BEN_HTN_BP', '血压监测补贴', 'LOW', '健康监测', 50.00, '元', 30, '完成高血压监测后发放', TRUE
WHERE NOT EXISTS (SELECT 1 FROM benefit_items WHERE code = 'BEN_HTN_BP');
INSERT INTO benefit_items (code, name, tier, category, value, unit, valid_days, description, enabled)
SELECT 'BEN_DM_LAB', '糖化检测补贴', 'MED', '检查补贴', 120.00, '元', 60, '完成糖化复查后发放', TRUE
WHERE NOT EXISTS (SELECT 1 FROM benefit_items WHERE code = 'BEN_DM_LAB');
INSERT INTO benefit_items (code, name, tier, category, value, unit, valid_days, description, enabled)
SELECT 'BEN_REHAB_CALL', '专病电话回访', 'LOW', '服务权益', 1.00, '次', 30, '专病管理员电话回访', TRUE
WHERE NOT EXISTS (SELECT 1 FROM benefit_items WHERE code = 'BEN_REHAB_CALL');
INSERT INTO benefit_items (code, name, tier, category, value, unit, valid_days, description, enabled)
SELECT 'BEN_EDU_COURSE', '健康教育课程', 'LOW', '教育课程', 1.00, '份', 90, '慢病教育课程兑换', TRUE
WHERE NOT EXISTS (SELECT 1 FROM benefit_items WHERE code = 'BEN_EDU_COURSE');

INSERT INTO reward_strategies (code, name, milestone_id, step_id, population_tier, benefit_codes, total_cap_value, enabled)
SELECT 'RWD_HTN_MONITOR', '高血压监测完成奖励', 'HTN_MS_01', 'HTN_MS_01_S1', 'QUEUE',
       '["BEN_HTN_BP","BEN_REHAB_CALL"]', 170.00, TRUE
WHERE NOT EXISTS (SELECT 1 FROM reward_strategies WHERE code = 'RWD_HTN_MONITOR');
INSERT INTO reward_strategies (code, name, milestone_id, step_id, population_tier, benefit_codes, total_cap_value, enabled)
SELECT 'RWD_DM_RECHECK', '糖化复查完成奖励', 'DM_MS_01', 'DM_MS_01_S1', 'QUEUE',
       '["BEN_DM_LAB","BEN_EDU_COURSE"]', 121.00, TRUE
WHERE NOT EXISTS (SELECT 1 FROM reward_strategies WHERE code = 'RWD_DM_RECHECK');

INSERT INTO benefit_matrix (population_tag, milestone_id, step_id, reward_strategy_code, priority)
SELECT 'HTN_QUEUE_STD', 'HTN_MS_01', 'HTN_MS_01_S1', 'RWD_HTN_MONITOR', 1
WHERE NOT EXISTS (SELECT 1 FROM benefit_matrix WHERE population_tag = 'HTN_QUEUE_STD' AND milestone_id = 'HTN_MS_01' AND step_id = 'HTN_MS_01_S1');
INSERT INTO benefit_matrix (population_tag, milestone_id, step_id, reward_strategy_code, priority)
SELECT 'DM_QUEUE_STD', 'DM_MS_01', 'DM_MS_01_S1', 'RWD_DM_RECHECK', 1
WHERE NOT EXISTS (SELECT 1 FROM benefit_matrix WHERE population_tag = 'DM_QUEUE_STD' AND milestone_id = 'DM_MS_01' AND step_id = 'DM_MS_01_S1');
