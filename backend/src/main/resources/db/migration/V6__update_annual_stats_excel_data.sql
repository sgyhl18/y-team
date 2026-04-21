-- V6: Update annual_insurance_stats with realistic values sampled from
--     shanghai_hgi_sim3600_new.xlsx (matching each persona by age/sex/insured_type)
--
-- Source records:
--   li_father  → person_id=805  (M,79, has_dm=1, admissions=1)
--   li_main    → person_id=2014 (M,36, healthy,  outpatient only)
--   li_mother  → person_id=1786 (F,62, has_htn=1+has_dm=1)
--   li_wife    → person_id=994  (F,31, healthy)
--   li_child   → person_id=1846 (M,18, healthy,  low utilisation)

UPDATE annual_insurance_stats SET
    op_visits      = 16,
    op_total_cost  = 75707,
    admissions     = 1,
    ip_total_cost  = 33690,
    op_oop         = 41185,
    ip_oop         = 8456,
    oy_oop         = 0,
    oop_total      = 49641,
    oop_within_pi  = 35000,
    oop_above_pi   = 14641
WHERE persona_key = 'li_father' AND stat_year = 2025;

UPDATE annual_insurance_stats SET
    op_visits      = 4,
    op_total_cost  = 14361,
    admissions     = 0,
    ip_total_cost  = 0,
    op_oop         = 7812,
    ip_oop         = 0,
    oy_oop         = 1953,
    oop_total      = 9765,
    oop_within_pi  = 9765,
    oop_above_pi   = 0
WHERE persona_key = 'li_main' AND stat_year = 2025;

UPDATE annual_insurance_stats SET
    op_visits      = 5,
    op_total_cost  = 11884,
    admissions     = 0,
    ip_total_cost  = 0,
    op_oop         = 6465,
    ip_oop         = 0,
    oy_oop         = 0,
    oop_total      = 6465,
    oop_within_pi  = 6465,
    oop_above_pi   = 0
WHERE persona_key = 'li_mother' AND stat_year = 2025;

UPDATE annual_insurance_stats SET
    op_visits      = 3,
    op_total_cost  = 6837,
    admissions     = 0,
    ip_total_cost  = 0,
    op_oop         = 3719,
    ip_oop         = 0,
    oy_oop         = 0,
    oop_total      = 3719,
    oop_within_pi  = 3719,
    oop_above_pi   = 0
WHERE persona_key = 'li_wife' AND stat_year = 2025;

UPDATE annual_insurance_stats SET
    op_visits      = 1,
    op_total_cost  = 2104,
    admissions     = 0,
    ip_total_cost  = 0,
    op_oop         = 1145,
    ip_oop         = 0,
    oy_oop         = 286,
    oop_total      = 1431,
    oop_within_pi  = 1431,
    oop_above_pi   = 0
WHERE persona_key = 'li_child' AND stat_year = 2025;
