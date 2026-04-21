-- V153 家医 KPI Round 2 基础表结构调整
-- 规则依据：frontend/rules/18-doctor-kpi-rules.md（2026-04-18 芹芹拍板五维 30/25/20/15/10）
-- 依赖：Round 2 采用 Q-final-1 方案 Y（归一化 totalScore）+ Q-final-2 方案 α（followup_tasks 扩字段）

-- 1. kpi_score_items.metric_code 从 VARCHAR(10) 加长到 VARCHAR(40)
--    原因：新子项名 a1_checkCompletion / a2_evaluableRate / b2_gapOverdueClosure 等最长 20+ 字符
--    旧 b1-b5 记录（长护 KPI）仍可存，不影响
ALTER TABLE kpi_score_items
    MODIFY COLUMN metric_code VARCHAR(40) NOT NULL;

-- 2. kpi_scores 新增 normalized_score 字段
--    Round 2 公式：normalized_score = (A+B+C+D+E) / active_weight * 100
--    Round 2 E=0 时 active_weight=90，家医分数不被 E 拉低
--    已有的 raw_score / active_weight / total_score 字段不变
ALTER TABLE kpi_scores
    ADD COLUMN normalized_score DECIMAL(5,1) NOT NULL DEFAULT 0.0 AFTER raw_score;
