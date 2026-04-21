-- =============================================================================
-- V173: 11 人 med_contracts 签约补完 · SEED 统一 P2 收尾
--
-- 芹芹 2026-04-20 拍板 P2.4:家医服务中心签约台账/KPI 计算需要 11 人全员
-- 有 active 签约记录。audit 显示当前 6 人缺签约:
--   bf01_zhou / bf01_wu / bf01_zhao / liu_h3 / chen_lipid / zhao_ascvd
-- li_father 状态是 expired,一并改为 active 保 demo 流程顺畅。
--
-- 签约矩阵规划:
--   张医生 社区家医A组  : li_father + li_mother + bf01_zhou + bf01_wu (慢病重点)
--   李医生 社区家医B组  : li_main + li_wife + chen_lipid + liu_h3
--   王医生 儿科家医组   : li_child
--   陈医生 专科家医C组  : bf01_zhao + zhao_ascvd (CHD/ASCVD 专病)
--
-- 放 db/migration-demo/:demo seed 只跑一次,不累积
-- =============================================================================

-- ── 1. li_father 签约状态 expired → active(demo 流畅度)──
UPDATE med_contracts
SET status = 'active',
    contract_date = '2025-06-01',
    contract_end_date = '2026-05-31',
    next_followup_date = '2026-05-01'
WHERE persona_key = 'li_father';

-- ── 2. BF01 单病三人补签约 ──
INSERT IGNORE INTO med_contracts
  (persona_key, patient_name, doctor_name, team_name, insurance_type,
   contract_date, contract_end_date, status, last_followup_date, next_followup_date, chronic_tags)
VALUES
  ('bf01_zhou', '周压控', '张医生', '社区家医A组', '城镇职工医保',
   '2025-08-01', '2026-07-31', 'active', '2026-02-15', '2026-05-15', '高血压'),
  ('bf01_wu',   '吴糖控', '张医生', '社区家医A组', '城镇居民医保',
   '2025-07-01', '2026-06-30', 'active', '2026-02-20', '2026-05-20', '糖尿病'),
  ('bf01_zhao', '赵冠心', '陈医生', '专科家医C组', '城镇职工医保',
   '2025-05-01', '2026-04-30', 'active', '2026-03-01', '2026-06-01', '冠心病');

-- ── 3. 画像多病三人补签约 ──
INSERT IGNORE INTO med_contracts
  (persona_key, patient_name, doctor_name, team_name, insurance_type,
   contract_date, contract_end_date, status, last_followup_date, next_followup_date, chronic_tags)
VALUES
  ('liu_h3',      '刘三高', '李医生', '社区家医B组', '城镇职工医保',
   '2025-04-01', '2026-03-31', 'active', '2026-02-28', '2026-05-28', '高血压,糖尿病,血脂异常'),
  ('chen_lipid',  '陈一脂', '李医生', '社区家医B组', '城镇职工医保',
   '2025-09-01', '2026-08-31', 'active', '2026-01-25', '2026-04-25', '血脂异常'),
  ('zhao_ascvd',  '赵四病', '陈医生', '专科家医C组', '城镇职工医保',
   '2025-03-01', '2026-02-28', 'active', '2026-03-10', '2026-06-10',
   '冠心病,高血压,糖尿病,血脂异常');
