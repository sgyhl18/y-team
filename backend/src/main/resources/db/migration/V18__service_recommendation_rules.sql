-- Service recommendation rules: configurable scenario → service mapping
DROP TABLE IF EXISTS service_recommendation_rules;
CREATE TABLE service_recommendation_rules (
    id              BIGINT AUTO_INCREMENT PRIMARY KEY,
    trigger_scenario VARCHAR(100) NOT NULL COMMENT '触发场景：挂号预约/住院/出院/报告异常/长护评估/慢病复查/体检异常',
    trigger_condition VARCHAR(200)          COMMENT '附加触发条件，如 severity=high，为空表示无条件触发',
    service_name    VARCHAR(100) NOT NULL  COMMENT '推荐服务名称',
    service_type    VARCHAR(50)  NOT NULL  COMMENT 'paid_link=付费链接 / internal_page=内部页面 / inquiry=人工咨询 / free=免费',
    short_desc      VARCHAR(300)           COMMENT '简短说明（AI对话中展示）',
    detail_desc     TEXT                   COMMENT '详细描述（服务卡片展示）',
    price_hint      VARCHAR(80)            COMMENT '价格提示，如 ¥298起 / 免费 / 医保可报销',
    link_url        VARCHAR(500)           COMMENT '外部付费链接（service_type=paid_link 时有效）',
    internal_page   VARCHAR(80)            COMMENT '内部跳转页面 key（service_type=internal_page 时有效）',
    priority        INT          NOT NULL DEFAULT 0 COMMENT '同场景内排序，数值越小越靠前',
    active          BOOLEAN      NOT NULL DEFAULT TRUE COMMENT '是否启用',
    created_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at      DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_scenario (trigger_scenario),
    INDEX idx_active   (active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ── Seed data ──────────────────────────────────────────────────────────────

-- 挂号预约
INSERT INTO service_recommendation_rules
    (trigger_scenario, trigger_condition, service_name, service_type, short_desc, detail_desc, price_hint, link_url, priority)
VALUES
    ('挂号预约', NULL, '专业陪诊服务', 'paid_link',
     '由持证医疗陪护人员全程陪同，协助挂号、候诊、取药，让您安心就诊。',
     '专业陪诊人员具备医疗辅助资格，熟悉各大医院就诊流程。服务内容：提前挂号、接送陪同、候诊陪护、取药指导、就诊记录整理。支持微信支付，预订后24小时内安排专员联系。',
     '¥298起', 'https://example.com/peizhen', 0),
    ('挂号预约', 'severity=high', '急症绿通陪诊', 'paid_link',
     '针对重症或紧急情况，提供优先挂号与全程陪护，最快2小时响应。',
     '急症绿通陪诊适用于心脑血管、肿瘤等需尽快就诊的情况。提供优先通道协调、跨院转诊协助、家属沟通支持。',
     '¥498起', 'https://example.com/jizhenzhengtong', 1);

-- 住院
INSERT INTO service_recommendation_rules
    (trigger_scenario, trigger_condition, service_name, service_type, short_desc, detail_desc, price_hint, link_url, priority)
VALUES
    ('住院', NULL, '住院专业陪护', 'paid_link',
     '住院期间由专业持证护工提供24小时生活照料，减轻家属负担。',
     '住院陪护人员具备护理证书，提供翻身拍背、协助进食、清洁护理、观察生命体征等服务。可按天计费，灵活安排。',
     '¥360/天起', 'https://example.com/zhuyu', 0),
    ('住院', NULL, '医保账单预分析', 'inquiry',
     '住院前为您预估费用分摊，明确医保报销比例与个人自付金额。',
     '由专业医保顾问分析您的住院费用构成，预测医保报销比例，帮您提前准备自付资金，避免出院结算时的资金压力。',
     '免费咨询', NULL, 1);

-- 出院
INSERT INTO service_recommendation_rules
    (trigger_scenario, trigger_condition, service_name, service_type, short_desc, detail_desc, price_hint, link_url, priority)
VALUES
    ('出院', NULL, '居家康复护理', 'paid_link',
     '出院后由专业康复师上门服务，包含功能锻炼指导与日常护理。',
     '针对术后、脑梗康复、骨折等情况，提供上门康复训练、伤口护理、肢体功能恢复指导。可与医院康复科无缝衔接。',
     '¥280/次起', 'https://example.com/jiakang', 0),
    ('出院', NULL, '居家用药指导', 'inquiry',
     '出院带药较多？药师上门或视频讲解用药时间、剂量、注意事项。',
     '执业药师针对出院带药方案提供个性化指导，梳理用药优先级、药物相互作用提示、复诊时间提醒。',
     '免费', NULL, 1);
INSERT INTO service_recommendation_rules
    (trigger_scenario, trigger_condition, service_name, service_type, short_desc, detail_desc, price_hint, link_url, internal_page, priority)
VALUES
    ('出院', NULL, '长护险申请协助', 'internal_page',
     '符合条件的患者可申请长期护理保险，减轻长期照护费用压力。',
     '帮助您判断是否符合长护险申请条件，协助准备材料、提交申请、跟踪评估结果。',
     '医保可报销', NULL, 'ltc-apply', 2);

-- 报告异常
INSERT INTO service_recommendation_rules
    (trigger_scenario, trigger_condition, service_name, service_type, short_desc, detail_desc, price_hint, link_url, priority)
VALUES
    ('报告异常', 'severity=high', '急症绿通陪诊', 'paid_link',
     '检测到重要异常，建议尽快就诊，提供优先通道和全程陪同。',
     '急症绿通陪诊为重症患者提供优先挂号协调、全程陪同就诊、家属沟通支持服务。',
     '¥498起', 'https://example.com/jizhenzhengtong', 0),
    ('报告异常', 'severity=medium', '专业陪诊服务', 'paid_link',
     '异常指标建议尽快复诊，专业陪诊人员协助您顺利完成就医全程。',
     '由持证医疗陪护人员全程陪同，协助挂号、候诊、取药，并帮助您理解医生建议。',
     '¥298起', 'https://example.com/peizhen', 1),
    ('报告异常', NULL, '家庭医生在线咨询', 'inquiry',
     '有疑问？您的家庭医生可以为您解读报告，提供就诊建议。',
     '直接与您的签约家庭医生进行图文咨询，获得专业的报告解读和下一步建议。',
     '免费', NULL, 2);

-- 长护评估
INSERT INTO service_recommendation_rules
    (trigger_scenario, trigger_condition, service_name, service_type, short_desc, detail_desc, price_hint, link_url, priority)
VALUES
    ('长护评估', NULL, '长护居家照护服务包', 'paid_link',
     '长护险认定后，为您安排专业居家照护，覆盖长护险报销范围。',
     '服务内容包含：床上擦浴、压疮护理、鼻饲管护理、协助进食、肢体功能维护等。每月服务时长按长护险待遇标准执行，超出部分按套餐计费。',
     '长护险报销+自费差额', 'https://example.com/changhufuwu', 0);
INSERT INTO service_recommendation_rules
    (trigger_scenario, trigger_condition, service_name, service_type, short_desc, detail_desc, price_hint, link_url, internal_page, priority)
VALUES
    ('长护评估', NULL, '长护险申请协助', 'internal_page',
     '尚未申请长护险？我们协助完成评估申请全流程。',
     '帮助准备评估材料、陪同上门评估、跟踪审批进度。',
     '免费', NULL, 'ltc-apply', 1);

-- 慢病复查
INSERT INTO service_recommendation_rules
    (trigger_scenario, trigger_condition, service_name, service_type, short_desc, detail_desc, price_hint, link_url, priority)
VALUES
    ('慢病复查', NULL, '专业用药指导', 'inquiry',
     '慢病长期用药，药师帮您梳理用药方案，避免漏服、重复用药。',
     '执业药师针对高血压、糖尿病、冠心病等慢病患者的长期用药方案提供专业指导，包括用药时间、相互作用、饮食禁忌等。',
     '免费', NULL, 0);
INSERT INTO service_recommendation_rules
    (trigger_scenario, trigger_condition, service_name, service_type, short_desc, detail_desc, price_hint, link_url, internal_page, priority)
VALUES
    ('慢病复查', NULL, '复诊预约代办', 'internal_page',
     '慢病定期复查不用排队，代办复诊挂号，准时提醒您出发。',
     '提供慢病复查预约代办服务，包括专科挂号、检查预约、报告解读，形成闭环管理。',
     '¥98/次', NULL, 'appointment', 1);

-- 体检异常
INSERT INTO service_recommendation_rules
    (trigger_scenario, trigger_condition, service_name, service_type, short_desc, detail_desc, price_hint, link_url, priority)
VALUES
    ('体检异常', NULL, '体检报告深度解读', 'inquiry',
     '体检报告看不懂？医生为您逐项解读，找出需要关注的指标。',
     '由执业医师对您的年度体检报告进行全面解读，重点标注异常项，并给出生活方式改善和复查建议。',
     '免费', NULL, 0),
    ('体检异常', 'severity=medium', '专业陪诊服务', 'paid_link',
     '体检发现异常，建议进一步就诊，专业陪诊助您高效完成检查。',
     '由持证医疗陪护人员全程陪同，协助挂号、候诊、取药。',
     '¥298起', 'https://example.com/peizhen', 1);
