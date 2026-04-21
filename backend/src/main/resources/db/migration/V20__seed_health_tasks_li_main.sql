-- V20: Clean up demo-generated referral tasks for li_main and seed rule-driven health tasks
-- Root cause: every ReferralCreate action in the doctor app creates a profile_task row for the
-- patient, so repeated demo usage stacks identical "转诊状态更新" cards in the overview.

-- 1. Mark all stale referral_update tasks for li_main as completed (demo clean-up)
UPDATE profile_tasks
SET completed = true
WHERE persona_key = 'li_main'
  AND action_type = 'referral_update'
  AND completed = false;

-- 2. Seed health-management tasks aligned with PRD rules (only if not already present)
INSERT INTO profile_tasks
    (persona_key, title, description, hgi_boost, priority, action_type, action_label, completed, source_type)
SELECT 'li_main',
       '7天血压复测计划',
       '连续7天晨晚各测一次血压，帮助判断血压风险等级，结果纳入家庭医生随访依据',
       3, 'high', 'blood_pressure', '去记录', false, 'system'
WHERE NOT EXISTS (
    SELECT 1 FROM profile_tasks
    WHERE persona_key = 'li_main' AND action_type = 'blood_pressure' AND completed = false
);

INSERT INTO profile_tasks
    (persona_key, title, description, hgi_boost, priority, action_type, action_label, completed, source_type)
SELECT 'li_main',
       '上传年度体检报告',
       '上传最近一次体检报告，AI自动识别异常指标并生成复查建议清单',
       2, 'normal', 'upload_report', '去上传', false, 'system'
WHERE NOT EXISTS (
    SELECT 1 FROM profile_tasks
    WHERE persona_key = 'li_main' AND action_type = 'upload_report' AND completed = false
);

INSERT INTO profile_tasks
    (persona_key, title, description, hgi_boost, priority, action_type, action_label, completed, source_type)
SELECT 'li_main',
       '本周步数打卡',
       '本周步行目标：累计达到35000步，完成后解锁健康积分并计入家医管理记录',
       1, 'normal', 'exercise', '查看步数', false, 'system'
WHERE NOT EXISTS (
    SELECT 1 FROM profile_tasks
    WHERE persona_key = 'li_main' AND action_type = 'exercise' AND completed = false
);
