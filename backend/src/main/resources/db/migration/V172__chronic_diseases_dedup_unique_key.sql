-- =============================================================================
-- V172: chronic_diseases 去重 + UNIQUE KEY 根治重复累积
--
-- 背景:
--   admin 参保人档案李长护(li_father)标签列显示 20+ 重复"脑卒中后遗症/
--   高血压/脑梗死"——根因 chronic_diseases 表 476 组 (persona_key+icd_code)
--   各有 20 条重复行(9272 行里 ~9000 是冗余)。
--
-- 根因链:
--   · V164 已用 INSERT IGNORE 但表无 UNIQUE KEY → IGNORE 无参照不生效
--   · 历史 data-demo.sql 在 V164 合并前多次跑 spring.sql.init 累积(feedback
--     #41 已迁移到 V164 只跑一次,但历史累积 20 轮遗留至今)
--
-- 芹芹 2026-04-20 拍板 P0.2:前端已做 LinkedHashSet 去重(5a06b805)但
-- 数据层累积是隐患,可能污染 CFE COUNT 类评估。本次根治。
--
-- 本 migration 策略:
--   1. DELETE 保留 MIN(id) per (persona_key, icd_code)
--   2. ADD UNIQUE KEY (persona_key, icd_code) 防御未来累积
--
-- 与 V164 INSERT IGNORE 配合:V164 只跑一次本就 idempotent;但若有未来
-- patch 再 INSERT 同一 key 组合,UNIQUE KEY 确保 IGNORE 正确 no-op。
-- =============================================================================

-- ── Step 1:去重保留 MIN(id) ─────────────────────────────────────────────────
DELETE c1 FROM chronic_diseases c1
INNER JOIN chronic_diseases c2
  ON c1.persona_key = c2.persona_key
  AND c1.icd_code   = c2.icd_code
  AND c1.id > c2.id;

-- ── Step 2:加 UNIQUE KEY 防御累积 ─────────────────────────────────────────
ALTER TABLE chronic_diseases
  ADD CONSTRAINT uk_chronic_persona_icd UNIQUE KEY (persona_key, icd_code);
