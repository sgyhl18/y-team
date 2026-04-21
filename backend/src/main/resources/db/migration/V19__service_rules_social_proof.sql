-- V19: Add social-proof & rating columns to service_recommendation_rules
--      so the frontend and admin panel can show "X人本月使用 / ★4.8" data.

ALTER TABLE service_recommendation_rules
    ADD COLUMN social_proof_count INT           NOT NULL DEFAULT 0
        COMMENT '本月使用/购买人数（用于前端社会证明展示）';

ALTER TABLE service_recommendation_rules
    ADD COLUMN avg_rating         DECIMAL(3,1)  NOT NULL DEFAULT 5.0
        COMMENT '平均评分 0.0–5.0（用于前端星级展示）';

-- ── Back-fill realistic demo values ──────────────────────────────────────────
-- 挂号预约
UPDATE service_recommendation_rules SET social_proof_count = 89,  avg_rating = 4.8 WHERE service_name = '专业陪诊服务'       AND trigger_scenario = '挂号预约';
UPDATE service_recommendation_rules SET social_proof_count = 34,  avg_rating = 4.9 WHERE service_name = '急症绿通陪诊'       AND trigger_scenario = '挂号预约';

-- 住院
UPDATE service_recommendation_rules SET social_proof_count = 62,  avg_rating = 4.7 WHERE service_name = '住院专业陪护'       AND trigger_scenario = '住院';
UPDATE service_recommendation_rules SET social_proof_count = 118, avg_rating = 4.9 WHERE service_name = '医保账单预分析'     AND trigger_scenario = '住院';

-- 出院
UPDATE service_recommendation_rules SET social_proof_count = 73,  avg_rating = 4.8 WHERE service_name = '居家康复护理'       AND trigger_scenario = '出院';
UPDATE service_recommendation_rules SET social_proof_count = 95,  avg_rating = 5.0 WHERE service_name = '居家用药指导'       AND trigger_scenario = '出院';
UPDATE service_recommendation_rules SET social_proof_count = 44,  avg_rating = 4.9 WHERE service_name = '长护险申请协助'     AND trigger_scenario = '出院';

-- 报告异常
UPDATE service_recommendation_rules SET social_proof_count = 27,  avg_rating = 4.9 WHERE service_name = '急症绿通陪诊'       AND trigger_scenario = '报告异常';
UPDATE service_recommendation_rules SET social_proof_count = 89,  avg_rating = 4.8 WHERE service_name = '专业陪诊服务'       AND trigger_scenario = '报告异常';
UPDATE service_recommendation_rules SET social_proof_count = 203, avg_rating = 4.9 WHERE service_name = '家庭医生在线咨询'   AND trigger_scenario = '报告异常';

-- 长护评估
UPDATE service_recommendation_rules SET social_proof_count = 51,  avg_rating = 4.8 WHERE service_name = '长护居家照护服务包' AND trigger_scenario = '长护评估';
UPDATE service_recommendation_rules SET social_proof_count = 38,  avg_rating = 4.9 WHERE service_name = '长护险申请协助'     AND trigger_scenario = '长护评估';

-- 慢病复查
UPDATE service_recommendation_rules SET social_proof_count = 156, avg_rating = 5.0 WHERE service_name = '专业用药指导'       AND trigger_scenario = '慢病复查';
UPDATE service_recommendation_rules SET social_proof_count = 87,  avg_rating = 4.7 WHERE service_name = '复诊预约代办'       AND trigger_scenario = '慢病复查';

-- 体检异常
UPDATE service_recommendation_rules SET social_proof_count = 241, avg_rating = 4.9 WHERE service_name = '体检报告深度解读'   AND trigger_scenario = '体检异常';
UPDATE service_recommendation_rules SET social_proof_count = 89,  avg_rating = 4.8 WHERE service_name = '专业陪诊服务'       AND trigger_scenario = '体检异常';
