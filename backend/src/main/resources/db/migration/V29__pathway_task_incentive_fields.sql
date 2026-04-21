-- V29: pathway_health_tasks 新增激励字段
ALTER TABLE pathway_health_tasks
  ADD COLUMN unlock_points INT NOT NULL DEFAULT 0 COMMENT '任务完成积分奖励';

ALTER TABLE pathway_health_tasks
  ADD COLUMN health_meaning VARCHAR(500) NULL COMMENT '健康意义说明（留空则使用前端模板）';

-- 根据现有 unlock_benefit 文本回填 unlock_points
UPDATE pathway_health_tasks SET unlock_points = 50  WHERE unlock_benefit LIKE '%积分×50%';
UPDATE pathway_health_tasks SET unlock_points = 30  WHERE unlock_benefit LIKE '%积分×30%';
UPDATE pathway_health_tasks SET unlock_points = 80  WHERE unlock_benefit LIKE '%积分×80%';
UPDATE pathway_health_tasks SET unlock_points = 120 WHERE unlock_benefit LIKE '%积分×120%';
UPDATE pathway_health_tasks SET unlock_points = 1   WHERE unlock_benefit LIKE '%积分×1/%';
