-- V32: 证据链数据库 - 健康事件审计日志（Append-Only）
-- Layer 2 of 4-layer architecture: Evidence Chain Database
-- 设计原则：只允许 INSERT，禁止 UPDATE/DELETE（通过 service 层约束）

CREATE TABLE health_event_log (
  id            BIGINT AUTO_INCREMENT PRIMARY KEY,
  persona_key   VARCHAR(30)  NOT NULL COMMENT '参保人标识',
  event_type    VARCHAR(40)  NOT NULL COMMENT '事件类型枚举',
  source_domain VARCHAR(30)  NOT NULL COMMENT '来源域（hgi/caregap/task/ltc/vital等）',
  source_id     VARCHAR(50)  NULL     COMMENT '来源记录ID，可选',
  event_summary VARCHAR(200) NOT NULL COMMENT '事件摘要，人类可读',
  event_data    TEXT         NULL     COMMENT '结构化事件数据 JSON',
  occurred_at   DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '事件发生时间',
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_persona_occurred (persona_key, occurred_at DESC),
  INDEX idx_event_type (event_type)
) COMMENT='证据链事件日志（Layer 2），Append-Only，禁止修改历史记录';

-- 为 5 个 demo persona 预置典型事件链（按时间顺序）

-- li_main（健康人群，L1）
INSERT INTO health_event_log (persona_key, event_type, source_domain, source_id, event_summary, event_data, occurred_at) VALUES
('li_main','VITAL_RECORDED','vital','v001','血压记录：130/85 mmHg','{"systolic":130,"diastolic":85,"type":"BP"}','2026-02-10 08:15:00'),
('li_main','TASK_COMPLETED','task','t101','完成季度血压自测上报任务','{"taskType":"MONITORING","unlockPoints":50}','2026-02-10 08:20:00'),
('li_main','HGI_RECALCULATED','hgi','h001','HGI 总分更新：74 → 76','{"oldScore":74,"newScore":76,"delta":2}','2026-02-10 08:21:00'),
('li_main','EXAM_UPLOADED','record','r001','上传年度体检报告','{"hospital":"上海仁济医院","year":2025}','2026-02-15 10:30:00'),
('li_main','CAREGAP_CLOSED','caregap','cg001','CARE GAP 关闭：年度体检已完成','{"gapType":"ANNUAL_EXAM","status":"CLOSED"}','2026-02-15 10:31:00');

-- li_father（R3，HTN+脑卒中）
INSERT INTO health_event_log (persona_key, event_type, source_domain, source_id, event_summary, event_data, occurred_at) VALUES
('li_father','VITAL_RECORDED','vital','v002','血压记录：142/92 mmHg（偏高）','{"systolic":142,"diastolic":92,"type":"BP","alert":true}','2026-02-08 07:30:00'),
('li_father','CAREGAP_TRIGGERED','caregap','cg002','CARE GAP 触发：血压连续3天偏高','{"gapType":"BP_CONTROL","threshold":"140/90","days":3}','2026-02-10 07:30:00'),
('li_father','LTC_SERVICE_DELIVERED','ltc','ltc001','长护服务完成：日常生活照料','{"serviceCode":"S001","caregiverId":"c01","duration":120}','2026-02-12 09:00:00'),
('li_father','TASK_COMPLETED','task','t201','完成降压药依从性评估','{"taskType":"ASSESSMENT","unlockBenefit":"用药补贴¥20"}','2026-02-18 14:00:00'),
('li_father','HGI_RECALCULATED','hgi','h002','HGI 总分更新：68 → 72','{"oldScore":68,"newScore":72,"delta":4}','2026-02-18 14:05:00');

-- li_mother（R2，DM+HTN）
INSERT INTO health_event_log (persona_key, event_type, source_domain, source_id, event_summary, event_data, occurred_at) VALUES
('li_mother','VITAL_RECORDED','vital','v003','血糖记录：9.2 mmol/L（餐后偏高）','{"value":9.2,"type":"GLUCOSE","timing":"POST_MEAL","alert":true}','2026-02-09 12:30:00'),
('li_mother','CAREGAP_TRIGGERED','caregap','cg003','CARE GAP 触发：HbA1c 超期未检','{"gapType":"HBAC_TEST","lastTestDate":"2025-08-01","daysOverdue":180}','2026-02-09 12:31:00'),
('li_mother','FOLLOWUP_COMPLETED','followup','f001','完成内分泌科随访','{"department":"内分泌科","outcome":"blood_sugar_monitored"}','2026-02-14 10:00:00'),
('li_mother','HGI_RECALCULATED','hgi','h003','HGI 总分更新：74 → 76','{"oldScore":74,"newScore":76,"delta":2}','2026-02-14 10:10:00');

-- li_wife（R0，健康）
INSERT INTO health_event_log (persona_key, event_type, source_domain, source_id, event_summary, event_data, occurred_at) VALUES
('li_wife','EXAM_UPLOADED','record','r002','上传年度健康体检报告','{"hospital":"上海华山医院","year":2025,"abnormal":false}','2026-01-20 15:00:00'),
('li_wife','TASK_COMPLETED','task','t401','完成年度健康体检任务','{"taskType":"SCREENING","unlockBenefit":"体检补贴¥300"}','2026-01-20 15:05:00'),
('li_wife','HGI_RECALCULATED','hgi','h004','HGI 总分更新：80 → 83','{"oldScore":80,"newScore":83,"delta":3}','2026-01-20 15:10:00');

-- li_child（R0，儿童）
INSERT INTO health_event_log (persona_key, event_type, source_domain, source_id, event_summary, event_data, occurred_at) VALUES
('li_child','EXAM_UPLOADED','record','r003','儿童年度体检：视力轻度下降','{"hospital":"上海儿科医院","vision":"0.8/0.9","alert":true}','2026-02-05 14:00:00'),
('li_child','CAREGAP_TRIGGERED','caregap','cg004','CARE GAP 触发：视力下降，建议眼科随访','{"gapType":"VISION_FOLLOWUP","finding":"0.8"}','2026-02-05 14:01:00'),
('li_child','VITAL_RECORDED','vital','v004','体重记录：28kg（发育正常）','{"weight":28,"type":"WEIGHT"}','2026-02-20 10:00:00');
