-- =============================================================================
-- V161: 清理 li_father HTN_BP_CTRL anchor='2026-04-01' 的 15 条 orphan seed
--
-- 根因（Round 3 · 2026-04-19 追查）：
--   data-demo.sql line 5389 硬编码
--     INSERT INTO care_gap_instances VALUES ('HTN_BP_CTRL','li_father',...,'2026-04-01',...);
--   无 INSERT IGNORE / ON DUPLICATE KEY UPDATE / WHERE NOT EXISTS 保护。
--   Spring Boot `spring.sql.init` 每次启动都跑 data-demo.sql,每次 +1 条。
--   15 条 = backend 启动 15 次(04-17 初始 + 04-18 四次调试 + 04-19 十次 3b.2/3b.3 调试)。
--
-- 本次修复（B 根治方案,芹芹 2026-04-19 拍板）：
--   1. 本 migration 一次性 DELETE 15 条 orphan
--   2. 同 commit 删除 data-demo.sql 5389-5392 整条 INSERT（见 git diff）
--   3. 改由 CareGapEvaluationEngine.evaluate 动态生成(anchor=LocalDate.now(),
--      走 instanceExistsActiveForGap(TERMINAL_STATUSES) 幂等保护)
--
-- ⚠️ 语义变更：
--   原 seed anchor_date='2026-04-01'（固定季度起点，Q2 4/1 对齐）
--   根治后 anchor_date=当前评估日期（例 2026-04-19）
--   due_date = anchor + 90 天（interval_days=90 来自 V25/V46 schedule_json）
--   demo 画像从"李大爷 4/1 起季度血压控制任务"变为"李大爷 今日起 90 天血压控制任务"
--   芹芹明确接受此变更（"根治"拍板）。
--
-- 验证：重启后跑 99-multi-persona-matrix.sh,li_father gap_count 应从 28 回落到
-- expected [10,15] 区间内（清 15 + evaluate 重建 1 = 28-15+1 = 14）。
-- =============================================================================

DELETE FROM care_gap_instances
WHERE persona_key = 'li_father'
  AND gap_code = 'HTN_BP_CTRL'
  AND anchor_date = '2026-04-01';
