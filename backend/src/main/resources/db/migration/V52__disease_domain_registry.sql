-- ═══════════════════════════════════════════════════════════════════
-- V52: Disease Domain Registry + CBVD_PRESENT + Pathway task enhancements
-- Addresses 3 structural gaps found during Anhua real-data E2E:
--   1. Missing CBVD disease domain in CFE
--   2. CHD/COPD stable-phase task templates
--   3. Pathway-stage-task coverage formalization
-- ═══════════════════════════════════════════════════════════════════

-- ── 1. Disease Domain Registry ──────────────────────────────────

CREATE TABLE IF NOT EXISTS disease_domain_def (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    domain_code     VARCHAR(20)  NOT NULL UNIQUE,
    canonical_name  VARCHAR(100) NOT NULL,
    present_feature_code VARCHAR(50),
    icd_prefixes_json    VARCHAR(500),
    enabled         BOOLEAN NOT NULL DEFAULT TRUE,
    notes           VARCHAR(500)
);

INSERT INTO disease_domain_def (domain_code, canonical_name, present_feature_code, icd_prefixes_json, enabled, notes) VALUES
('HTN',   '高血压',       'HTN_PRESENT',   '["I10","I11","I12","I13","I14","I15"]', true, '原发性+继发性高血压'),
('DM',    '糖尿病',       'DM_PRESENT',    '["E10","E11","E12","E13","E14"]',       true, '1型+2型糖尿病'),
('CHD',   '冠心病',       'CHD_PRESENT',   '["I20","I21","I22","I23","I24","I25"]', true, '缺血性心脏病'),
('CBVD',  '脑血管病',     'CBVD_PRESENT',  '["I60","I61","I62","I63","I64","I65","I66","I67","I68","I69"]', true, '脑血管病/卒中, 不含TIA(G45)'),
('HF',    '心力衰竭',     'HF_PRESENT',    '["I50"]',                               true, '心力衰竭'),
('AF',    '心房颤动',     'AF_PRESENT',    '["I48"]',                               true, '心房颤动/心房扑动'),
('CKD',   '慢性肾脏病',   'CKD_PRESENT',   '["N18"]',                               true, '慢性肾脏病'),
('COPD',  '慢阻肺',       'COPD_PRESENT',  '["J44"]',                               true, 'COPD'),
('ASTHMA','哮喘',         'ASTHMA_PRESENT','["J45","J46"]',                         true, '支气管哮喘');

-- ── 2. Add CBVD_PRESENT to cfe_feature_def ─────────────────────

INSERT INTO cfe_feature_def (feature_code, feature_name, feature_tier, semantic_role, value_type,
    evaluation_json, enabled, logic_description)
VALUES ('CBVD_PRESENT', '脑血管病', 'DERIVED', 'DISEASE_IDENTITY', 'BOOLEAN',
        '{"type":"ICD_PREFIX","icd_prefixes":["I60","I61","I62","I63","I64","I65","I66","I67","I68","I69"]}',
        true, '脑血管病域身份标识 — I60-I69');

-- ── 3. Pathway health tasks: new columns for coverage formalization ──

ALTER TABLE pathway_health_tasks ADD COLUMN applicable_pathway_code VARCHAR(20);
ALTER TABLE pathway_health_tasks ADD COLUMN applicable_stage_codes_json VARCHAR(500);
ALTER TABLE pathway_health_tasks ADD COLUMN task_semantic_type VARCHAR(30);
ALTER TABLE pathway_health_tasks ADD COLUMN no_task_required BOOLEAN NOT NULL DEFAULT FALSE;

-- ── 4. CHD stable-phase task templates (V04 at L2) ─────────────

INSERT INTO pathway_health_tasks (pathway_code, pathway_label, layer_code, task_name, task_type, frequency, trigger_condition, unlock_benefit, service_level, sort_order, unlock_points, health_meaning, applicable_pathway_code, task_semantic_type) VALUES
('V04', '冠心病稳定期管理', 'L2', '完成年度血脂全套检测（TC/TG/HDL/LDL）', '检验', '每年≥1次', '冠心病二级预防,血脂监测', '积分+50, 检验依从+1', 'B', 1, 50, '血脂达标是冠心病二级预防核心', 'PW_CHD', 'VERIFY'),
('V04', '冠心病稳定期管理', 'L2', '完成二级预防药物方案复核（他汀+抗血小板）', '用药依从', '每6月≥1次', '冠心病,二级预防药物', '积分+40, 用药依从+1', 'B', 2, 40, '长期他汀+抗血小板是证据最强的二级预防', 'PW_CHD', 'MEDICATION_REVIEW'),
('V04', '冠心病稳定期管理', 'L2', '完成心内科/全科随访（症状+用药+生活方式）', '随访', '每6月≥1次', '冠心病稳定期,随访', '积分+30', 'B', 3, 30, '定期随访及时发现病情变化', 'PW_CHD', 'FOLLOWUP');

-- ── 5. CHD L3 templates ─────────────────────────────────────────

INSERT INTO pathway_health_tasks (pathway_code, pathway_label, layer_code, task_name, task_type, frequency, trigger_condition, unlock_benefit, service_level, sort_order, unlock_points, health_meaning, applicable_pathway_code, task_semantic_type) VALUES
('V04', '冠心病控制差/高危管理', 'L3', '完成心脏专科评估（心功能+冠脉风险再评估）', '评估', '每3月≥1次', '冠心病控制差,专科评估', '积分+60', 'A', 1, 60, '不稳定心绞痛或药物控制差需专科再评估', 'PW_CHD', 'ASSESSMENT'),
('V04', '冠心病控制差/高危管理', 'L3', '完成关键检验（血脂+肝功能+心电图）', '检验', '每3月≥1次', '冠心病,强化监测', '积分+50, 检验依从+1', 'A', 2, 50, '强化期需更频繁监测血脂达标和他汀安全性', 'PW_CHD', 'LAB_MONITORING'),
('V04', '冠心病控制差/高危管理', 'L3', '完成用药方案调整确认', '用药依从', '每3月≥1次', '冠心病控制差,用药调整', '积分+40', 'A', 3, 40, '药物方案需根据血脂/症状及时调整', 'PW_CHD', 'MEDICATION_REVIEW');

-- ── 6. COPD stable-phase task templates (R01 at L2) ─────────────

INSERT INTO pathway_health_tasks (pathway_code, pathway_label, layer_code, task_name, task_type, frequency, trigger_condition, unlock_benefit, service_level, sort_order, unlock_points, health_meaning, applicable_pathway_code, task_semantic_type) VALUES
('R01', 'COPD稳定期管理', 'L2', '完成年度肺功能评估', '评估', '每年≥1次', 'COPD稳定期,肺功能', '积分+50', 'B', 1, 50, '肺功能是COPD分级和疗效评估的金标准', 'PW_COPD', 'ASSESSMENT'),
('R01', 'COPD稳定期管理', 'L2', '完成吸入装置使用技术复核+依从性教育', '用药依从', '每6月≥1次', 'COPD,吸入剂,依从性', '积分+40, 用药依从+1', 'B', 2, 40, '吸入技术不正确是COPD治疗失败首要原因', 'PW_COPD', 'MEDICATION_REVIEW'),
('R01', 'COPD稳定期管理', 'L2', '完成症状与急性加重风险问卷（CAT/mMRC）', '随访', '每6月≥1次', 'COPD稳定期,症状评估', '积分+30', 'B', 3, 30, '症状评分指导治疗升降阶', 'PW_COPD', 'FOLLOWUP');

-- ── 7. STROKE acute-phase (V05 at L4) and stable-phase (V05 at L3) templates ──

INSERT INTO pathway_health_tasks (pathway_code, pathway_label, layer_code, task_name, task_type, frequency, trigger_condition, unlock_benefit, service_level, sort_order, unlock_points, health_meaning, applicable_pathway_code, task_semantic_type) VALUES
('V05', '脑血管病急性期管理', 'L4', '完成脑血管病专科评估（神经功能+影像复查）', '评估', '出院后30天内', '脑血管事件,专科评估', '积分+60', 'A', 1, 60, '急性期后需神经功能评估和影像复查确认病灶稳定', 'PW_STROKE', 'ASSESSMENT'),
('V05', '脑血管病急性期管理', 'L4', '启动二级预防用药方案（抗血小板/抗凝+他汀）', '用药依从', '出院后14天内', '脑血管二级预防,用药', '积分+50, 用药依从+1', 'A', 2, 50, '卒中二级预防用药越早启动复发风险越低', 'PW_STROKE', 'MEDICATION_REVIEW'),
('V05', '脑血管病急性期管理', 'L4', '完成血压/血脂达标复查', '检验', '出院后90天内', '脑血管二级预防,危险因素控制', '积分+40', 'A', 3, 40, '血压和血脂达标是卒中二级预防核心', 'PW_STROKE', 'LAB_MONITORING');

INSERT INTO pathway_health_tasks (pathway_code, pathway_label, layer_code, task_name, task_type, frequency, trigger_condition, unlock_benefit, service_level, sort_order, unlock_points, health_meaning, applicable_pathway_code, task_semantic_type) VALUES
('V05', '脑血管病稳定期管理', 'L3', '完成二级预防用药方案复核（抗血小板+他汀）', '用药依从', '每6月≥1次', '脑血管二级预防,用药复核', '积分+40, 用药依从+1', 'B', 1, 40, '长期抗血小板+他汀是卒中二级预防证据最强方案', 'PW_STROKE', 'MEDICATION_REVIEW'),
('V05', '脑血管病稳定期管理', 'L3', '完成神经科/全科随访（症状+用药+危险因素）', '随访', '每6月≥1次', '脑血管稳定期,随访', '积分+30', 'B', 2, 30, '定期随访及时发现复发征兆和危险因素恶化', 'PW_STROKE', 'FOLLOWUP'),
('V05', '脑血管病稳定期管理', 'L3', '完成年度颈动脉超声/颅脑影像复查', '检验', '每年≥1次', '脑血管,影像监测', '积分+50', 'B', 3, 50, '影像复查评估血管狭窄和新发病灶', 'PW_STROKE', 'VERIFY');

-- ── 8. PW_STROKE entry criteria: support any_of (V05_stroke_rehab OR CBVD_PRESENT+L4/L5) ──

UPDATE pathway_def
SET entry_criteria_json = '{"any_of":[{"requires_strat_tag":["V05_stroke_rehab"]},{"requires_cfe":["CBVD_PRESENT"],"requires_layer":["L4","L5"]}]}'
WHERE pathway_code = 'PW_STROKE';
