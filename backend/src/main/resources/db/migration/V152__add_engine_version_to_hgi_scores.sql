-- V152: 引擎版本追踪（P0-2：每次计算结果可追溯到具体引擎版本）
-- 业务依据：2026-04-18 芹芹评审要求，规则改变后 KPI 对账需要知道执行时的引擎版本

ALTER TABLE hgi_scores ADD COLUMN engine_version VARCHAR(20) DEFAULT NULL;
ALTER TABLE hgi_score_history ADD COLUMN engine_version VARCHAR(20) DEFAULT NULL;
