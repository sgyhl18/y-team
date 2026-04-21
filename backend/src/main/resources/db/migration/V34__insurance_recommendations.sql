-- V34: 风控引擎输出表 - 险种推荐结果（Layer 4）
CREATE TABLE insurance_recommendations (
  id              BIGINT AUTO_INCREMENT PRIMARY KEY,
  persona_key     VARCHAR(30)  NOT NULL,
  product_code    VARCHAR(50)  NOT NULL COMMENT '对应 insurance_products.product_code',
  product_name    VARCHAR(100) NOT NULL,
  badge           VARCHAR(30)  NOT NULL,
  tagline         VARCHAR(200) NOT NULL,
  gap_desc        VARCHAR(200) NOT NULL COMMENT '保障缺口说明',
  p_score_gain    INT          NOT NULL DEFAULT 0,
  p_score_after   INT          NULL     COMMENT '若投保后P分直接到达某值',
  theme           VARCHAR(20)  NOT NULL DEFAULT 'indigo',
  action_label    VARCHAR(20)  NOT NULL DEFAULT '去了解',
  evaluated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_ins_reco_persona_product (persona_key, product_code)
) COMMENT='风控引擎输出：险种推荐结果（Layer 4），由 /admin/risk-eval/run 写入';

-- 预置初始推荐数据（与 frontend/api.ts MOCK_INS_RECS 完全对齐）
-- 这些数据由风控引擎评估后写入；初始种子数据用于无后端时的兜底

INSERT INTO insurance_recommendations
  (persona_key, product_code, product_name, badge, tagline, gap_desc, p_score_gain, p_score_after, theme, action_label)
VALUES
  -- li_main → 沪新保（投保后P分达100）
  ('li_main', 'SH_XINBAO', '沪新保', '新团险',
   '灵活就业者首选补充医疗险，含住院+门特',
   '当前医保外住院自付缺口尚未覆盖',
   0, 100, 'blue', '去投保'),

  -- li_wife → 高端医疗险
  ('li_wife', 'SH_HIGH_END', '高端医疗险（上海版）', '高端医疗险',
   '覆盖好医好药，含特需门诊及特药',
   '高端诊疗及原研药自费风险未覆盖',
   12, NULL, 'violet', '去了解'),

  -- li_child → 沪儿保
  ('li_child', 'SH_ERBAO', '沪儿保', '少儿惠民保',
   '儿童门急诊及住院专属补充险',
   '儿童门急诊高频自付风险偏高',
   7, NULL, 'sky', '去投保'),

  -- li_child → 护眼保
  ('li_child', 'SH_HUYANIBAO', '护眼保', '少儿专病险',
   '青少年近视防控专项保障',
   '视力问题高发期，暂无专项保障',
   4, NULL, 'violet', '去了解'),

  -- li_father → 补充护理服务包
  ('li_father', 'SH_LTC_CARE_PLUS', '补充护理服务包', '照护补充',
   '长护给付外自费照护项目覆盖',
   '长护险给付外自费照护成本缺口',
   5, NULL, 'orange', '去了解'),

  -- li_mother → 沪动保
  ('li_mother', 'SH_DONGBAO', '沪动保', '运动健康险',
   '运动达标即享保障减免',
   '慢病管理激励型保障缺口',
   9, NULL, 'emerald', '去投保');
