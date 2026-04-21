-- V54: Display curation layer for task explosion prevention
-- 展示裁剪层字段 — 只控制前台展示，不影响临床关闭逻辑

ALTER TABLE profile_tasks ADD COLUMN display_status VARCHAR(20) DEFAULT 'VISIBLE';
ALTER TABLE profile_tasks ADD COLUMN parent_task_id BIGINT NULL;
ALTER TABLE profile_tasks ADD COLUMN display_bundle_code VARCHAR(50) NULL;
ALTER TABLE profile_tasks ADD COLUMN display_priority INT DEFAULT 50;
