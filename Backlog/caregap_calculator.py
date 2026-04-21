#!/usr/bin/env python3
"""
BF-03 CARE GAP Eligibility 基准计算器 — Phase 26-A+B + Phase C Batch 1A+1B

规则种子: V25(25) + V40(1) + V44(3 new, 1 deprecated) + V46(16 new) + V47(8 event) = 54 total rows
活跃规则: 54 - 1(deprecated DM_RENAL_FUNC) - 2(orchestration COMBO) - 1(overlap) = 50 active
人物画像: 48 original + 11 event personas = 59 personas

新增 Batch 1B: 8 event-triggered rules + 11 personas with visit events
"""

import json

# ============================================================
# Disease Category -> ICD Prefix Mapping (same as Java)
# ============================================================
DISEASE_CATEGORY_ICD = {
    "HTN":    ["I10", "I11", "I12", "I13", "I14", "I15"],
    "DM":     ["E10", "E11", "E12", "E13", "E14"],
    "CHD":    ["I20", "I21", "I22", "I23", "I24", "I25"],
    "HF":     ["I50"],
    "AF":     ["I48"],
    "CKD":    ["N18"],
    "COPD":   ["J44"],
    "ASTHMA": ["J45", "J46"],
}

MED_FIELD_ICD_PREFIX = {
    "last_antihyp_meds": ["I10", "I11", "I12", "I13", "I14", "I15"],
    "last_dm_meds":      ["E10", "E11", "E12", "E13", "E14"],
}


def icd_matches_prefix(enrollee_icd, prefix):
    return enrollee_icd == prefix or enrollee_icd.startswith(prefix + ".")


def has_disease_category(icd_codes, category):
    prefixes = DISEASE_CATEGORY_ICD.get(category, [])
    for icd in icd_codes:
        for pfx in prefixes:
            if icd_matches_prefix(icd, pfx):
                return True
    return False


def get_relevant_meds(medications, field):
    prefixes = MED_FIELD_ICD_PREFIX.get(field, [])
    result = []
    for med in medications:
        med_icd = med.get("icd_code", "").strip()
        for pfx in prefixes:
            if icd_matches_prefix(med_icd, pfx):
                result.append(med)
                break
    return result


# ============================================================
# 50 Active Gap Rules (42 static + 8 event-triggered)
# ============================================================
GAP_RULES = [
    # ── HTN (11 rules) ──
    {"gap_code": "HTN_BP_CTRL", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "HTN"}]},
    {"gap_code": "HTN_BP_MEAS_Q3", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "HTN"}]},
    {"gap_code": "HTN_BP_MEAS_Q1", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "HTN"}]},
    {"gap_code": "HTN_ANTIHYP_REVIEW", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "HTN"},
        {"field": "last_antihyp_meds", "op": "not_empty"}]},
    {"gap_code": "HTN_ANTIHYP_ADHERE", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "HTN"},
        {"field": "last_antihyp_meds", "op": "not_empty"}]},
    {"gap_code": "HTN_LIFESTYLE", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "HTN"}]},
    {"gap_code": "HTN_DIET_ASSESS", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "HTN"}]},
    {"gap_code": "HTN_SMOKE_SCREEN", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "HTN"}]},
    {"gap_code": "HTN_RENAL_MONITOR", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "HTN"}]},
    {"gap_code": "HTN_CARDIO_RISK", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "HTN"},
        {"field": "age", "op": "gte", "value": 40}]},
    {"gap_code": "HTN_NO_ACTIVE_ANTIHYP_TX", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "HTN"},
        {"field": "last_antihyp_meds", "op": "eq", "value": ""}]},

    # ── DM (14 rules) — DM_RENAL_FUNC excluded (deprecated) ──
    {"gap_code": "DM_HBA1C_CTRL", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "DM"}]},
    {"gap_code": "DM_HBA1C_Q3", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "DM"}]},
    {"gap_code": "DM_HBA1C_Q1", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "DM"}]},
    {"gap_code": "DM_FPG_MEAS", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "DM"}]},
    {"gap_code": "DM_INSULIN_REVIEW", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "DM"},
        {"field": "last_dm_meds", "op": "contains", "value": "胰岛素"}]},
    {"gap_code": "DM_MED_ADHERE", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "DM"},
        {"field": "last_dm_meds", "op": "not_empty"}]},
    {"gap_code": "DM_FOOT_EXAM", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "DM"}]},
    {"gap_code": "DM_EYE_EXAM", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "DM"}]},
    {"gap_code": "DM_LDL_CTRL", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "DM"}]},
    {"gap_code": "DM_BP_CTRL", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "DM"}]},
    {"gap_code": "DM_DIET_COUNSEL", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "DM"}]},
    {"gap_code": "DM_EXERCISE", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "DM"}]},
    {"gap_code": "DM_EDU", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "DM"}]},
    {"gap_code": "DM_KIDNEY_SCREEN_UACR", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "DM"}]},
    {"gap_code": "DM_KIDNEY_SCREEN_EGFR", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "DM"}]},

    # ── CHD/ASCVD (4 rules) ──
    {"gap_code": "ASCVD_LIPID_ANNUAL", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "CHD"}]},
    {"gap_code": "ASCVD_LDL_CONTROL", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "CHD"}]},
    {"gap_code": "ASCVD_STATIN_THERAPY", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "CHD"}]},
    {"gap_code": "ASCVD_ANTIPLATELET_REVIEW", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "CHD"}]},

    # ── HF (3 rules) ──
    {"gap_code": "HF_ANNUAL_REVIEW", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "HF"}]},
    {"gap_code": "HF_RASI_REVIEW", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "HF"}]},
    {"gap_code": "HF_BB_REVIEW", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "HF"}]},

    # ── AF (2 rules) ──
    {"gap_code": "AF_ANNUAL_REVIEW", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "AF"}]},
    {"gap_code": "AF_ANTICOAG_REVIEW", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "AF"}]},

    # ── CKD (3 rules) ──
    {"gap_code": "CKD_ANNUAL_REVIEW", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "CKD"}]},
    {"gap_code": "CKD_EGFR_ANNUAL", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "CKD"}]},
    {"gap_code": "CKD_ALBUMINURIA_ANNUAL", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "CKD"}]},

    # ── COPD (3 rules) ──
    {"gap_code": "COPD_ANNUAL_REVIEW", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "COPD"}]},
    {"gap_code": "COPD_SPIROMETRY_2Y", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "COPD"}]},
    {"gap_code": "COPD_INHALER_ADHERENCE", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "COPD"}]},

    # ── ASTHMA (1 rule) ──
    {"gap_code": "ASTHMA_ANNUAL_REVIEW", "eligibility": [
        {"field": "diagnosis", "op": "contains", "value": "ASTHMA"}]},

    # ── EVENT-TRIGGERED (8 rules) — require qualifying visit event ──
    {"gap_code": "POST_ACS_CARDIAC_REHAB", "schedule_mode": "EVENT_TRIGGERED",
     "eligibility": [{"field": "diagnosis", "op": "contains", "value": "CHD"}],
     "event_filter": {"visit_type": ["inpatient"], "icd_prefix": ["I20","I21","I22","I23","I24","I25"],
                      "lookback_days": 365}},
    {"gap_code": "POST_ACS_LIPID_RECHECK_4_8W", "schedule_mode": "EVENT_TRIGGERED",
     "eligibility": [{"field": "diagnosis", "op": "contains", "value": "CHD"}],
     "event_filter": {"visit_type": ["inpatient"], "icd_prefix": ["I20","I21","I22","I23","I24","I25"],
                      "lookback_days": 365}},
    {"gap_code": "HF_POST_DISCHARGE_30D", "schedule_mode": "EVENT_TRIGGERED",
     "eligibility": [{"field": "diagnosis", "op": "contains", "value": "HF"}],
     "event_filter": {"visit_type": ["inpatient"], "icd_prefix": ["I50"],
                      "lookback_days": 365}},
    {"gap_code": "AF_POST_EVENT_FOLLOWUP", "schedule_mode": "EVENT_TRIGGERED",
     "eligibility": [{"field": "diagnosis", "op": "contains", "value": "AF"}],
     "event_filter": {"visit_type": ["emergency", "inpatient"], "icd_prefix": ["I48"],
                      "lookback_days": 365}},
    {"gap_code": "CREATININE_ABNORMAL_REPEAT", "schedule_mode": "EVENT_TRIGGERED",
     "eligibility": [{"field": "diagnosis", "op": "contains", "value": "CKD"}],
     "event_filter": {"visit_type": ["lab_result"], "icd_prefix": ["R79.0"],
                      "lab_threshold": {"field": "creatinine", "op": "gt", "value": 1.5},
                      "lookback_days": 90}},
    {"gap_code": "HYPERKALEMIA_72H_ACTION", "schedule_mode": "EVENT_TRIGGERED",
     "eligibility": [{"field": "diagnosis", "op": "contains", "value": "CKD"}],
     "event_filter": {"visit_type": ["lab_result"], "icd_prefix": ["E87.5"],
                      "lab_threshold": {"field": "potassium", "op": "gt", "value": 5.5},
                      "lookback_days": 30}},
    {"gap_code": "COPD_POST_EXAC_FOLLOWUP", "schedule_mode": "EVENT_TRIGGERED",
     "eligibility": [{"field": "diagnosis", "op": "contains", "value": "COPD"}],
     "event_filter": {"visit_type": ["emergency", "inpatient"], "icd_prefix": ["J44"],
                      "lookback_days": 365}},
    {"gap_code": "ASTHMA_POST_ED_FOLLOWUP", "schedule_mode": "EVENT_TRIGGERED",
     "eligibility": [{"field": "diagnosis", "op": "contains", "value": "ASTHMA"}],
     "event_filter": {"visit_type": ["emergency"], "icd_prefix": ["J45", "J46"],
                      "lookback_days": 365}},
]


# ============================================================
# 59 Personas (48 original + 11 event)
# ============================================================
PERSONAS = [
    # ═══════════════════ Phase A: 10 core ═══════════════════
    {"key": "bf01_chen", "name": "陈女士", "age": 38, "icd_codes": [], "medications": [], "has_active_referral": False},
    {"key": "bf01_zhou", "name": "周大爷", "age": 62, "icd_codes": ["I10"],
     "medications": [{"icd_code": "I10", "disease_name": "高血压", "pdc": 0.90}], "has_active_referral": False},
    {"key": "bf01_wu", "name": "吴阿姨", "age": 58, "icd_codes": ["E11"],
     "medications": [{"icd_code": "E11", "disease_name": "糖尿病", "pdc": 0.548}], "has_active_referral": False},
    {"key": "bf01_zhao", "name": "赵师傅", "age": 55, "icd_codes": ["I25"],
     "medications": [{"icd_code": "I25", "disease_name": "冠心病", "pdc": 0.0}], "has_active_referral": False},
    {"key": "bf01_li", "name": "李大爷", "age": 72, "icd_codes": ["I63", "G81", "I10"],
     "medications": [{"icd_code": "I10", "disease_name": "高血压", "pdc": 0.85}, {"icd_code": "I63", "disease_name": "脑血管病", "pdc": 0.80}], "has_active_referral": False},
    {"key": "bf01_sun", "name": "孙阿姨", "age": 65, "icd_codes": ["E11", "E11.2", "I10"],
     "medications": [{"icd_code": "E11", "disease_name": "糖尿病", "pdc": 0.92}, {"icd_code": "I10", "disease_name": "高血压", "pdc": 0.95}], "has_active_referral": False},
    {"key": "bf01_zheng", "name": "郑大叔", "age": 68, "icd_codes": ["J44", "I25"],
     "medications": [{"icd_code": "J44", "disease_name": "慢阻肺", "pdc": 0.0}, {"icd_code": "I25", "disease_name": "冠心病", "pdc": 0.493}], "has_active_referral": False},
    {"key": "bf01_wang", "name": "王先生", "age": 50, "icd_codes": ["I10"],
     "medications": [{"icd_code": "I10", "disease_name": "高血压", "pdc": 0.0}], "has_active_referral": False},
    {"key": "bf01_ming", "name": "小明", "age": 10, "icd_codes": ["J45"],
     "medications": [{"icd_code": "J45", "disease_name": "哮喘(ICS)", "pdc": 0.60}], "has_active_referral": False},
    {"key": "bf01_qian", "name": "钱奶奶", "age": 78, "icd_codes": ["I63", "E11", "E11.2"],
     "medications": [{"icd_code": "E11", "disease_name": "糖尿病", "pdc": 0.70}, {"icd_code": "I63", "disease_name": "脑血管病", "pdc": 0.55}], "has_active_referral": False},

    # ═══════════════════ Phase B: 20 negative ═══════════════════
    {"key": "bf02_l1_fam", "name": "黄先生", "age": 45, "icd_codes": ["Z82.3"], "medications": [], "has_active_referral": False},
    {"key": "bf02_af", "name": "蔡大爷", "age": 70, "icd_codes": ["I48"],
     "medications": [{"icd_code": "I48", "disease_name": "房颤", "pdc": 0.88}], "has_active_referral": False},
    {"key": "bf02_chf", "name": "沈先生", "age": 68, "icd_codes": ["I50"],
     "medications": [{"icd_code": "I50", "disease_name": "心衰", "pdc": 0.75}], "has_active_referral": False},
    {"key": "bf02_cancer_adv", "name": "许女士", "age": 55, "icd_codes": ["C34"],
     "medications": [{"icd_code": "C34", "disease_name": "肺癌化疗", "pdc": 0.95}], "has_active_referral": False},
    {"key": "bf02_cancer_surg", "name": "邱先生", "age": 48, "icd_codes": ["C18"], "medications": [], "has_active_referral": False},
    {"key": "bf02_dialysis", "name": "何先生", "age": 58, "icd_codes": ["N18.6", "Z49.1"],
     "medications": [{"icd_code": "N18.6", "disease_name": "透析", "pdc": 0.90}], "has_active_referral": False},
    {"key": "bf02_fall", "name": "潘奶奶", "age": 80, "icd_codes": ["W01"], "medications": [], "has_active_referral": False},
    {"key": "bf02_dementia", "name": "龚大爷", "age": 75, "icd_codes": ["G30"], "medications": [], "has_active_referral": False},
    {"key": "bf02_child17", "name": "小杨", "age": 17, "icd_codes": [], "medications": [], "has_active_referral": False},
    {"key": "bf02_adult19", "name": "小林", "age": 19, "icd_codes": [], "medications": [], "has_active_referral": False},
    {"key": "bf02_pdc79", "name": "金先生", "age": 60, "icd_codes": ["I10"],
     "medications": [{"icd_code": "I10", "disease_name": "高血压", "pdc": 0.79}], "has_active_referral": False},
    {"key": "bf02_pdc81", "name": "方女士", "age": 60, "icd_codes": ["I10"],
     "medications": [{"icd_code": "I10", "disease_name": "高血压", "pdc": 0.81}], "has_active_referral": False},
    {"key": "bf02_rare", "name": "田女士", "age": 25, "icd_codes": ["E71"], "medications": [], "has_active_referral": False},
    {"key": "bf02_ibd", "name": "魏先生", "age": 42, "icd_codes": ["K50"],
     "medications": [{"icd_code": "K50", "disease_name": "克罗恩", "pdc": 0.85}], "has_active_referral": False},
    {"key": "bf02_ra", "name": "任女士", "age": 50, "icd_codes": ["M05"],
     "medications": [{"icd_code": "M05", "disease_name": "类风湿", "pdc": 0.88}], "has_active_referral": False},
    {"key": "bf02_palliative", "name": "陆先生", "age": 72, "icd_codes": ["C34", "Z51.5"], "medications": [], "has_active_referral": False},
    {"key": "bf02_ckd45", "name": "曹先生", "age": 62, "icd_codes": ["N18.5"],
     "medications": [], "has_active_referral": False},
    {"key": "bf02_fracture", "name": "丁阿姨", "age": 73, "icd_codes": ["S72"], "medications": [], "has_active_referral": False},
    {"key": "bf02_mi", "name": "叶先生", "age": 56, "icd_codes": ["I21"],
     "medications": [{"icd_code": "I21", "disease_name": "心梗术后", "pdc": 0.90}], "has_active_referral": False},
    {"key": "bf02_ltc_s", "name": "袁奶奶", "age": 82, "icd_codes": ["Z74"], "medications": [], "has_active_referral": False},

    # ═══════════════════ BF-03 edge cases (3) ═══════════════════
    {"key": "bf03_dm_insulin", "name": "马女士", "age": 52, "icd_codes": ["E11"],
     "medications": [{"icd_code": "E11", "disease_name": "胰岛素", "pdc": 0.85}], "has_active_referral": False},
    {"key": "bf03_htn_young", "name": "高先生", "age": 39, "icd_codes": ["I10"],
     "medications": [{"icd_code": "I10", "disease_name": "高血压", "pdc": 0.70}], "has_active_referral": False},
    {"key": "bf03_htn_referral", "name": "于先生", "age": 55, "icd_codes": ["I10"],
     "medications": [{"icd_code": "I10", "disease_name": "高血压", "pdc": 0.88}], "has_active_referral": True},

    # ═══════════════════ HTN-no-meds (3) ═══════════════════
    {"key": "bf03_htn_no_meds_1", "name": "刘大姐", "age": 55, "icd_codes": ["I10"], "medications": [], "has_active_referral": False},
    {"key": "bf03_htn_no_meds_2", "name": "傅先生", "age": 48, "icd_codes": ["I11"],
     "medications": [{"icd_code": "J44", "disease_name": "慢阻肺", "pdc": 0.70}], "has_active_referral": False},
    {"key": "bf03_htn_dm_meds", "name": "姚大爷", "age": 65, "icd_codes": ["I10", "E11"],
     "medications": [{"icd_code": "I10", "disease_name": "高血压", "pdc": 0.80}, {"icd_code": "E11", "disease_name": "糖尿病", "pdc": 0.75}], "has_active_referral": False},

    # ═══════════════════ Phase C Batch 1A: 12 new disease personas ═══════════════════

    # CHD — 赵师傅 already has I25, but was created before CHD rules existed.
    # Now he should trigger 4 CHD rules. Also add 1 new CHD persona.
    # bf01_zhao (I25) → 4 CHD gaps (updated expectation)

    # 37. 唐先生 60M — CHD I20 (unstable angina) + HTN I10
    {"key": "bf03_chd_htn", "name": "唐先生", "age": 60, "icd_codes": ["I20", "I10"],
     "medications": [{"icd_code": "I10", "disease_name": "高血压", "pdc": 0.85}], "has_active_referral": False},

    # 38. 蔡大爷 — already bf02_af with I48 → now triggers 2 AF rules (updated expectation)

    # 39. 沈先生 — already bf02_chf with I50 → now triggers 3 HF rules (updated expectation)

    # 40. 何先生 — already bf02_dialysis with N18.6 → now triggers 3 CKD rules (updated expectation)
    # BUT N18.6 → startsWith("N18") matches CKD → yes!

    # 41. 郑大叔 — already bf01_zheng with J44 → now triggers 3 COPD rules (updated expectation)

    # 42. 小明 — already bf01_ming with J45 → now triggers 1 ASTHMA rule (updated expectation)

    # 43. 叶先生 — already bf02_mi with I21 → now triggers 4 CHD rules (updated expectation)

    # 曹先生 (N18.5) → CKD rules (updated expectation)

    # New personas for cross-validation:

    # 38. 韩先生 62M — HF I50 + AF I48 → 3 HF + 2 AF = 5 gaps
    {"key": "bf03_hf_af", "name": "韩先生", "age": 62, "icd_codes": ["I50", "I48"],
     "medications": [{"icd_code": "I50", "disease_name": "心衰", "pdc": 0.75}], "has_active_referral": False},

    # 39. 范大爷 70M — CKD N18.3 + DM E11 → 3 CKD + 14 DM = 17 gaps
    {"key": "bf03_ckd_dm", "name": "范大爷", "age": 70, "icd_codes": ["N18.3", "E11"],
     "medications": [{"icd_code": "E11", "disease_name": "糖尿病", "pdc": 0.65}], "has_active_referral": False},

    # 40. 卢女士 55F — COPD J44 + HTN I10 → 3 COPD + 10 HTN = 13 gaps (has HTN meds)
    {"key": "bf03_copd_htn", "name": "卢女士", "age": 55, "icd_codes": ["J44", "I10"],
     "medications": [{"icd_code": "I10", "disease_name": "高血压", "pdc": 0.70}, {"icd_code": "J44", "disease_name": "慢阻肺", "pdc": 0.0}],
     "has_active_referral": False},

    # 41. 谭小弟 8M — ASTHMA J45 only → 1 gap (ASTHMA_ANNUAL_REVIEW)
    {"key": "bf03_asthma_child", "name": "谭小弟", "age": 8, "icd_codes": ["J45"], "medications": [], "has_active_referral": False},

    # 42. 秦大爷 75M — CHD I25 + DM E11 + HTN I10 → 4 CHD + 14 DM + 10 HTN = 28 gaps
    {"key": "bf03_chd_dm_htn", "name": "秦大爷", "age": 75, "icd_codes": ["I25", "E11", "I10"],
     "medications": [{"icd_code": "E11", "disease_name": "糖尿病", "pdc": 0.60}, {"icd_code": "I10", "disease_name": "高血压", "pdc": 0.70}],
     "has_active_referral": False},

    # 43. 苏先生 58M — I48 only (AF) → 2 AF gaps (isolated AF test)
    {"key": "bf03_af_only", "name": "苏先生", "age": 58, "icd_codes": ["I48"], "medications": [], "has_active_referral": False},

    # 44. 施大爷 65M — N18.4 (CKD stage 4) → 3 CKD gaps
    {"key": "bf03_ckd_only", "name": "施大爷", "age": 65, "icd_codes": ["N18.4"], "medications": [], "has_active_referral": False},

    # 45. 夏女士 45F — J44 (COPD) only → 3 COPD gaps
    {"key": "bf03_copd_only", "name": "夏女士", "age": 45, "icd_codes": ["J44"], "medications": [], "has_active_referral": False},

    # 46. 白先生 50M — I25 only (CHD) → 4 CHD gaps
    {"key": "bf03_chd_only", "name": "白先生", "age": 50, "icd_codes": ["I25"], "medications": [], "has_active_referral": False},

    # 47. 尤大爷 72M — I50 only (HF) → 3 HF gaps
    {"key": "bf03_hf_only", "name": "尤大爷", "age": 72, "icd_codes": ["I50"], "medications": [], "has_active_referral": False},

    # 48. 无病健康人 35M — no ICD → 0 gaps (sanity check)
    {"key": "bf03_healthy", "name": "健康人", "age": 35, "icd_codes": [], "medications": [], "has_active_referral": False},

    # ═══════════════════ Phase C Batch 1B: 11 event personas ═══════════════════

    # 49. ACS inpatient → 4 static CHD + 2 event CHD = 6 gaps
    {"key": "bf03_acs_inpt", "name": "汤先生", "age": 60, "icd_codes": ["I21"],
     "medications": [{"icd_code": "I21", "disease_name": "心梗", "pdc": 0.85}],
     "has_active_referral": False,
     "visits": [{"visit_type": "inpatient", "icd_code": "I21", "visit_date": "2026-03-01"}]},

    # 50. HF discharge → 3 static HF + 1 event HF = 4 gaps
    {"key": "bf03_hf_discharge", "name": "鲍先生", "age": 65, "icd_codes": ["I50"],
     "medications": [{"icd_code": "I50", "disease_name": "心衰", "pdc": 0.75}],
     "has_active_referral": False,
     "visits": [{"visit_type": "inpatient", "icd_code": "I50", "visit_date": "2026-03-10"}]},

    # 51. AF acute emergency → 2 static AF + 1 event AF = 3 gaps
    {"key": "bf03_af_acute", "name": "邵先生", "age": 68, "icd_codes": ["I48"],
     "medications": [{"icd_code": "I48", "disease_name": "房颤", "pdc": 0.80}],
     "has_active_referral": False,
     "visits": [{"visit_type": "emergency", "icd_code": "I48", "visit_date": "2026-03-05"}]},

    # 52. COPD exacerbation → 3 static COPD + 1 event COPD = 4 gaps
    {"key": "bf03_copd_exac", "name": "龙先生", "age": 62, "icd_codes": ["J44"],
     "medications": [{"icd_code": "J44", "disease_name": "慢阻肺", "pdc": 0.60}],
     "has_active_referral": False,
     "visits": [{"visit_type": "emergency", "icd_code": "J44", "visit_date": "2026-03-08"}]},

    # 53. Asthma ED visit → 1 static ASTHMA + 1 event ASTHMA = 2 gaps
    {"key": "bf03_asthma_ed", "name": "关小弟", "age": 12, "icd_codes": ["J45"],
     "medications": [{"icd_code": "J45", "disease_name": "哮喘", "pdc": 0.65}],
     "has_active_referral": False,
     "visits": [{"visit_type": "emergency", "icd_code": "J45", "visit_date": "2026-03-12"}]},

    # 54. CKD creatinine abnormal → 3 static CKD + 1 event CKD = 4 gaps (lab_value priority)
    {"key": "bf03_ckd_creat", "name": "贺大爷", "age": 70, "icd_codes": ["N18.3"],
     "medications": [], "has_active_referral": False,
     "visits": [{"visit_type": "lab_result", "icd_code": "R79.0", "visit_date": "2026-03-15",
                 "lab_value": 2.1, "lab_unit": "mg/dL", "lab_reference_high": 1.2}]},

    # 55. CKD hyperkalemia → 3 static CKD + 1 event CKD = 4 gaps (lab_value priority)
    {"key": "bf03_ckd_hyper_k", "name": "罗大爷", "age": 68, "icd_codes": ["N18.4"],
     "medications": [], "has_active_referral": False,
     "visits": [{"visit_type": "lab_result", "icd_code": "E87.5", "visit_date": "2026-03-16",
                 "lab_value": 6.2, "lab_unit": "mmol/L", "lab_reference_high": 5.0}]},

    # 56. CHD with no event → 4 static CHD + 0 event = 4 gaps (negative test)
    {"key": "bf03_chd_no_event", "name": "梁先生", "age": 55, "icd_codes": ["I25"],
     "medications": [], "has_active_referral": False,
     "visits": []},

    # 57. ACS old event outside lookback → 4 static CHD + 0 event = 4 gaps (过窗事件)
    {"key": "bf03_acs_old_event", "name": "谢先生", "age": 58, "icd_codes": ["I21"],
     "medications": [{"icd_code": "I21", "disease_name": "心梗", "pdc": 0.80}],
     "has_active_referral": False,
     "visits": [{"visit_type": "inpatient", "icd_code": "I21", "visit_date": "2024-01-01"}]},

    # 58. ACS duplicate events → 4 static CHD + 2 event = 6 gaps (dedup: 2 events → 1 set of instances)
    {"key": "bf03_acs_duplicate", "name": "贾先生", "age": 63, "icd_codes": ["I21"],
     "medications": [{"icd_code": "I21", "disease_name": "心梗", "pdc": 0.85}],
     "has_active_referral": False,
     "visits": [{"visit_type": "inpatient", "icd_code": "I21", "visit_date": "2026-03-01"},
                {"visit_type": "inpatient", "icd_code": "I21", "visit_date": "2026-02-15"}]},

    # 59. ACS reopened after closed → 4 static CHD + 2 event = 6 gaps (重新开单: old closed + new event)
    {"key": "bf03_acs_reopened", "name": "薛先生", "age": 61, "icd_codes": ["I21"],
     "medications": [{"icd_code": "I21", "disease_name": "心梗", "pdc": 0.88}],
     "has_active_referral": False,
     "visits": [{"visit_type": "inpatient", "icd_code": "I21", "visit_date": "2026-03-20"}]},
]


# ============================================================
# Eligibility Evaluation
# ============================================================

def evaluate_condition(persona, field, op, value=None):
    if field == "diagnosis":
        if op == "contains":
            return has_disease_category(persona["icd_codes"], value)
        return False
    elif field == "age":
        if op == "gte": return persona["age"] >= int(value)
        elif op == "lte": return persona["age"] <= int(value)
        elif op == "eq": return persona["age"] == int(value)
        return False
    elif field in ("last_antihyp_meds", "last_dm_meds"):
        relevant = get_relevant_meds(persona["medications"], field)
        if op == "not_empty": return len(relevant) > 0
        elif op == "eq":
            expected = str(value) if value is not None else ""
            if expected == "": return len(relevant) == 0
            return False
        elif op == "contains":
            return any(value in m.get("disease_name", "") for m in relevant)
        return False
    elif field == "has_active_referral":
        if op == "eq":
            expected = value if isinstance(value, bool) else str(value).lower() == "true"
            return persona.get("has_active_referral", False) == expected
        return False
    return False


def evaluate_eligibility(persona, rule):
    for cond in rule["eligibility"]:
        if not evaluate_condition(persona, cond["field"], cond["op"], cond.get("value")):
            return False
    return True


def visit_matches_event_filter(visit, event_filter):
    """Check if a visit record matches the event_filter criteria."""
    from datetime import date as dt_date, timedelta
    # visit_type check
    vt = event_filter.get("visit_type")
    if vt and visit.get("visit_type") not in vt:
        return False
    # lookback check
    lookback = event_filter.get("lookback_days", 365)
    cutoff = dt_date.today() - timedelta(days=lookback)
    visit_date_str = visit.get("visit_date", "")
    if visit_date_str:
        parts = visit_date_str.split("-")
        visit_date = dt_date(int(parts[0]), int(parts[1]), int(parts[2]))
        if visit_date < cutoff:
            return False
    # ICD prefix check
    icd_prefixes = event_filter.get("icd_prefix", [])
    visit_icd = visit.get("icd_code", "").strip()
    icd_matched = False
    if icd_prefixes:
        for pfx in icd_prefixes:
            if icd_matches_prefix(visit_icd, pfx):
                icd_matched = True
                break

    # lab_threshold: if present, lab must exceed threshold AND ICD must match
    # This prevents cross-matching (e.g., potassium lab hitting creatinine rule)
    lab_thresh = event_filter.get("lab_threshold")
    if lab_thresh and visit.get("lab_value") is not None:
        threshold_val = lab_thresh["value"]
        op = lab_thresh["op"]
        lv = visit["lab_value"]
        lab_matched = False
        if op == "gt" and lv > threshold_val:
            lab_matched = True
        if op == "gte" and lv >= threshold_val:
            lab_matched = True
        # Lab rules: require BOTH lab threshold AND ICD match
        return lab_matched and icd_matched

    # Non-lab rules: ICD match only
    if icd_prefixes:
        return icd_matched
    return False


def has_qualifying_event(persona, rule):
    """Check if persona has a visit matching the rule's event_filter."""
    ef = rule.get("event_filter")
    if not ef:
        return False
    visits = persona.get("visits", [])
    for v in visits:
        if visit_matches_event_filter(v, ef):
            return True
    return False


def compute_baseline():
    results = []
    for persona in PERSONAS:
        eligible = []
        for r in GAP_RULES:
            if not evaluate_eligibility(persona, r):
                continue
            # EVENT_TRIGGERED rules additionally require a qualifying visit event
            if r.get("schedule_mode") == "EVENT_TRIGGERED":
                if not has_qualifying_event(persona, r):
                    continue
            eligible.append(r["gap_code"])
        eligible.sort()
        results.append({
            "key": persona["key"],
            "name": persona["name"],
            "expected_eligible_gaps": eligible,
            "expected_count": len(eligible),
        })
    return results


if __name__ == "__main__":
    baseline = compute_baseline()
    n_rules = len(GAP_RULES)
    print("=" * 70)
    print(f"BF-03 CARE GAP Baseline — Phase C 1A+1B — {len(PERSONAS)} Personas x {n_rules} Active Rules")
    print("=" * 70)

    total = 0
    for r in baseline:
        total += r["expected_count"]
        print(f"\n{r['key']} ({r['name']}) — {r['expected_count']} gaps:")
        if r["expected_eligible_gaps"]:
            for g in r["expected_eligible_gaps"]:
                print(f"  - {g}")
        else:
            print("  (none)")

    print(f"\n{'=' * 70}")
    print(f"Total: {total} matches across {len(baseline)} personas")
    print(f"{'=' * 70}")

    with open("Backlog/caregap_baseline.json", "w", encoding="utf-8") as f:
        json.dump(baseline, f, ensure_ascii=False, indent=2)
    print(f"\nBaseline written to Backlog/caregap_baseline.json")
