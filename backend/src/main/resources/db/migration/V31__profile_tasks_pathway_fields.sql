-- V31: 为 profile_tasks 添加健康路径任务字段，替代虚构的 hgi_boost
-- 对齐 frontend/rules/07-pathway-tasks.md

ALTER TABLE profile_tasks
  ADD COLUMN task_type     VARCHAR(20)  NULL COMMENT 'MONITORING/ASSESSMENT/SCREENING/LAB/FOLLOWUP/EDUCATION/EXERCISE';

ALTER TABLE profile_tasks
  ADD COLUMN frequency     VARCHAR(20)  NULL COMMENT '每天/每季度/每半年/每年';

ALTER TABLE profile_tasks
  ADD COLUMN unlock_points INT          NOT NULL DEFAULT 0 COMMENT '完成得健康积分，0=无积分';

ALTER TABLE profile_tasks
  ADD COLUMN unlock_benefit VARCHAR(50) NOT NULL DEFAULT '' COMMENT '完成解锁健康权益描述，如体检补贴¥100';

-- ── li_main（健康人群L1，HEALTHY_BASE路径）──────────────────────────────
-- 清理旧的 hgi_boost 任务，补充规范字段
UPDATE profile_tasks
SET task_type='SCREENING', frequency='每年', unlock_points=0, unlock_benefit='体检补贴¥300',
    title='年度健康体检', description='上传或预约年度体检，AI自动识别异常指标并生成复查建议清单',
    priority='normal', action_label='去预约'
WHERE persona_key='li_main' AND action_type='upload_report' AND completed=false;

UPDATE profile_tasks
SET task_type='EXERCISE', frequency='每天', unlock_points=1, unlock_benefit='',
    title='健康积分打卡（步数）', description='每天步行达标即得1健康积分，连续达标计入90天挑战',
    priority='normal', action_label='查看步数'
WHERE persona_key='li_main' AND action_type='exercise' AND completed=false;

UPDATE profile_tasks
SET task_type='MONITORING', frequency='每季度', unlock_points=50, unlock_benefit='',
    title='季度血压自测上报', description='连续7天晨晚各测一次血压，结果纳入家庭医生随访依据',
    priority='high', action_label='去记录'
WHERE persona_key='li_main' AND action_type='blood_pressure' AND completed=false;

-- ── li_father（R3, HTN+脑卒中, L3, HTN_STANDARD路径）─────────────────────
-- 先清除旧数据
DELETE FROM profile_tasks WHERE persona_key='li_father' AND source_type='system' AND completed=false;

INSERT INTO profile_tasks
  (persona_key, title, description, task_type, frequency, unlock_points, unlock_benefit, priority, action_type, action_label, completed, source_type)
VALUES
  ('li_father','季度血压自测上报','连续7天晨晚各测一次血压，结果上报家医','MONITORING','每季度',50,'','high','blood_pressure','去记录',false,'system'),
  ('li_father','降压药依从性评估','评估近3个月降压药使用情况，获取用药补贴','ASSESSMENT','每季度',0,'用药补贴¥20','high','assessment','去评估',false,'system'),
  ('li_father','年度心血管风险评估','专科筛查，评估心血管风险等级','SCREENING','每年',0,'体检补贴¥100','normal','screening','去预约',false,'system'),
  ('li_father','半年肾功能检测','检测肾功能指标，预防高血压肾病并发症','LAB','每半年',0,'检测补贴¥50','normal','lab','去预约',true,'system');

-- ── li_mother（R2, DM+HTN, L3, COMBO_HTN_DM路径）────────────────────────
DELETE FROM profile_tasks WHERE persona_key='li_mother' AND source_type='system' AND completed=false;

INSERT INTO profile_tasks
  (persona_key, title, description, task_type, frequency, unlock_points, unlock_benefit, priority, action_type, action_label, completed, source_type)
VALUES
  ('li_mother','综合慢病季度随访','内分泌+心内科联合随访，获取挂号协助','FOLLOWUP','每季度',60,'','high','followup','去预约',false,'system'),
  ('li_mother','季度HbA1c检测','血糖控制效果检测，预防并发症','LAB','每季度',0,'检测补贴¥50','high','lab','去预约',false,'system'),
  ('li_mother','糖尿病饮食管理课程','在线学习糖尿病饮食管理，获取健康积分','EDUCATION','每半年',20,'','normal','education','去学习',true,'system'),
  ('li_mother','年度综合慢病评估','年度全面评估，识别并发症风险','ASSESSMENT','每年',0,'体检补贴¥200','normal','assessment','去评估',false,'system');

-- ── li_wife（R0, 健康人群L0, HEALTHY_BASE路径）──────────────────────────
DELETE FROM profile_tasks WHERE persona_key='li_wife' AND source_type='system' AND completed=false;

INSERT INTO profile_tasks
  (persona_key, title, description, task_type, frequency, unlock_points, unlock_benefit, priority, action_type, action_label, completed, source_type)
VALUES
  ('li_wife','年度健康体检','预约或上传年度体检报告，AI自动提取异常指标','SCREENING','每年',0,'体检补贴¥300','high','screening','去预约',false,'system'),
  ('li_wife','健康积分打卡（步数）','每天步行达标即得1健康积分','EXERCISE','每天',1,'','normal','exercise','查看步数',false,'system');

-- ── li_child（R0, 儿童L0, HEALTHY_BASE路径）─────────────────────────────
DELETE FROM profile_tasks WHERE persona_key='li_child' AND source_type='system' AND completed=false;

INSERT INTO profile_tasks
  (persona_key, title, description, task_type, frequency, unlock_points, unlock_benefit, priority, action_type, action_label, completed, source_type)
VALUES
  ('li_child','年度健康体检','儿童年度体检，关注视力与口腔发育','SCREENING','每年',0,'体检补贴¥300','high','screening','去预约',false,'system'),
  ('li_child','健康积分打卡（步数）','每天运动达标即得1健康积分','EXERCISE','每天',1,'','normal','exercise','查看步数',false,'system');
