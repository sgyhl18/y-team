-- Seed HGI scores for the 100 Yiyang residents (persona_key LIKE '43000%')
-- Priority: is_ltc_eligible=1 → R3/高风险, is_chronic_disease=1 → R2/中风险, else → R1/低风险
INSERT IGNORE INTO hgi_scores (persona_key, h_score, p_score, total_score, risk_level, score_label, calculated_at)
SELECT
  hp.persona_key,
  CASE WHEN hp.is_ltc_eligible = 1 THEN 38 WHEN hp.is_chronic_disease = 1 THEN 52 ELSE 71 END,
  CASE WHEN hp.is_ltc_eligible = 1 THEN 42 WHEN hp.is_chronic_disease = 1 THEN 58 ELSE 82 END,
  CASE WHEN hp.is_ltc_eligible = 1 THEN 42 WHEN hp.is_chronic_disease = 1 THEN 58 ELSE 82 END,
  CASE WHEN hp.is_ltc_eligible = 1 THEN 'R3' WHEN hp.is_chronic_disease = 1 THEN 'R2' ELSE 'R1' END,
  CASE WHEN hp.is_ltc_eligible = 1 THEN '高风险' WHEN hp.is_chronic_disease = 1 THEN '中风险' ELSE '低风险' END,
  CURRENT_TIMESTAMP
FROM health_profiles hp
WHERE hp.persona_key LIKE '43000%';
