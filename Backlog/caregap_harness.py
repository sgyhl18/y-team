#!/usr/bin/env python3
"""
BF-03 CARE GAP Harness -- compares Java backend vs Python baseline.

Phase 26-A+B + Phase C Batch 1A+1B: Tests 50 active rules across 59 personas.
  - 54 total rows - 1 deprecated - 2 orchestration - 1 overlap = 50 active
  - 42 static rules + 8 event-triggered rules
  - 8 disease categories: HTN, DM, CHD, HF, AF, CKD, COPD, ASTHMA
  - 59 personas: 48 original + 11 event personas (with visit records)

Usage:
    python3 caregap_harness.py                       # Full run: 59 personas
    python3 caregap_harness.py --dry-run              # Print plan without calling APIs
    python3 caregap_harness.py --persona bf01_zhou    # Single persona
    python3 caregap_harness.py --skip-seed            # Skip clinical data seeding
    python3 caregap_harness.py --verbose               # Show detailed gap comparison
"""

import json
import sys
import os
import argparse
import time
from datetime import datetime, date

try:
    import requests
except ImportError:
    print("ERROR: 'requests' package is required. Install with: pip install requests")
    sys.exit(1)

BASE_URL = "http://localhost:8080/api/v1"
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
BASELINE_FILE = os.path.join(SCRIPT_DIR, "caregap_baseline.json")
REPORT_FILE = os.path.join(SCRIPT_DIR, "caregap_report.json")

# ============================================================
# 36 Persona Clinical Seed Data
# ============================================================

PERSONA_SEED_DATA = [
    # ═══════════════════════════════════════════════════════════
    # Phase A: 10 core personas
    # ═══════════════════════════════════════════════════════════
    {
        "key": "bf01_chen", "name": "陈女士", "age": 38, "gender": "F",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": False, "is_ltc_eligible": False,
        "icd_codes": [],
        "m3_diseases": [],
    },
    {
        "key": "bf01_zhou", "name": "周大爷", "age": 62, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I10", "原发性高血压", "mild")],
        "m3_diseases": [
            {"name": "高血压", "pdc": 0.90, "icd": "I10"},
        ],
    },
    {
        "key": "bf01_wu", "name": "吴阿姨", "age": 58, "gender": "F",
        "insurance_type": "居民医保", "insutype": "390",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("E11", "2型糖尿病", "moderate")],
        "m3_diseases": [
            {"name": "糖尿病", "pdc": 0.548, "icd": "E11"},
        ],
    },
    {
        "key": "bf01_zhao", "name": "赵师傅", "age": 55, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I25", "冠心病", "moderate")],
        "m3_diseases": [
            {"name": "冠心病", "pdc": 0.0, "icd": "I25"},
        ],
    },
    {
        "key": "bf01_li", "name": "李大爷", "age": 72, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [
            ("I63", "脑梗死", "severe"),
            ("G81", "偏瘫", "severe"),
            ("I10", "原发性高血压", "moderate"),
        ],
        "m3_diseases": [
            {"name": "高血压", "pdc": 0.85, "icd": "I10"},
            {"name": "脑血管病", "pdc": 0.80, "icd": "I63"},
        ],
    },
    {
        "key": "bf01_sun", "name": "孙阿姨", "age": 65, "gender": "F",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [
            ("E11", "2型糖尿病", "moderate"),
            ("E11.2", "糖尿病肾病", "severe"),
            ("I10", "原发性高血压", "mild"),
        ],
        "m3_diseases": [
            {"name": "糖尿病", "pdc": 0.92, "icd": "E11"},
            {"name": "高血压", "pdc": 0.95, "icd": "I10"},
        ],
    },
    {
        "key": "bf01_zheng", "name": "郑大叔", "age": 68, "gender": "M",
        "insurance_type": "居民医保", "insutype": "390",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [
            ("J44", "慢阻肺", "moderate"),
            ("I25", "冠心病", "moderate"),
        ],
        "m3_diseases": [
            {"name": "慢阻肺", "pdc": 0.0, "icd": "J44"},
            {"name": "冠心病", "pdc": 0.493, "icd": "I25"},
        ],
    },
    {
        "key": "bf01_wang", "name": "王先生", "age": 50, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I10", "原发性高血压", "mild")],
        "m3_diseases": [
            {"name": "高血压", "pdc": 0.0, "icd": "I10"},
        ],
    },
    {
        "key": "bf01_ming", "name": "小明", "age": 10, "gender": "M",
        "insurance_type": "居民医保", "insutype": "390",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("J45", "哮喘", "moderate")],
        "m3_diseases": [
            {"name": "哮喘(ICS)", "pdc": 0.60, "icd": "J45"},
        ],
    },
    {
        "key": "bf01_qian", "name": "钱奶奶", "age": 78, "gender": "F",
        "insurance_type": "长护险", "insutype": "410",
        "is_chronic_disease": True, "is_ltc_eligible": True, "ltc_level": "L3",
        "icd_codes": [
            ("I63", "脑梗死", "severe"),
            ("E11", "2型糖尿病", "moderate"),
            ("E11.2", "糖尿病肾病", "severe"),
        ],
        "m3_diseases": [
            {"name": "糖尿病", "pdc": 0.70, "icd": "E11"},
            {"name": "脑血管病", "pdc": 0.55, "icd": "I63"},
        ],
    },

    # ═══════════════════════════════════════════════════════════
    # Phase B: 20 BF-02 personas (negative tests — no HTN/DM)
    # ═══════════════════════════════════════════════════════════
    {
        "key": "bf02_l1_fam", "name": "黄先生", "age": 45, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": False, "is_ltc_eligible": False,
        "icd_codes": [("Z82.3", "家族性糖尿病史", "mild")],
        "m3_diseases": [],
    },
    {
        "key": "bf02_af", "name": "蔡大爷", "age": 70, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I48", "房颤", "moderate")],
        "m3_diseases": [{"name": "房颤", "pdc": 0.88, "icd": "I48"}],
    },
    {
        "key": "bf02_chf", "name": "沈先生", "age": 68, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I50", "心衰", "moderate")],
        "m3_diseases": [{"name": "心衰", "pdc": 0.75, "icd": "I50"}],
    },
    {
        "key": "bf02_cancer_adv", "name": "许女士", "age": 55, "gender": "F",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("C34", "肺癌", "severe")],
        "m3_diseases": [{"name": "肺癌化疗", "pdc": 0.95, "icd": "C34"}],
    },
    {
        "key": "bf02_cancer_surg", "name": "邱先生", "age": 48, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("C18", "结肠癌", "severe")],
        "m3_diseases": [],
    },
    {
        "key": "bf02_dialysis", "name": "何先生", "age": 58, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("N18.6", "终末期肾病", "severe"), ("Z49.1", "血液透析", "severe")],
        "m3_diseases": [{"name": "透析", "pdc": 0.90, "icd": "N18.6"}],
    },
    {
        "key": "bf02_fall", "name": "潘奶奶", "age": 80, "gender": "F",
        "insurance_type": "居民医保", "insutype": "390",
        "is_chronic_disease": False, "is_ltc_eligible": False,
        "icd_codes": [("W01", "滑倒", "moderate")],
        "m3_diseases": [],
    },
    {
        "key": "bf02_dementia", "name": "龚大爷", "age": 75, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": False, "is_ltc_eligible": False,
        "icd_codes": [("G30", "阿尔茨海默病", "severe")],
        "m3_diseases": [],
    },
    {
        "key": "bf02_child17", "name": "小杨", "age": 17, "gender": "M",
        "insurance_type": "居民医保", "insutype": "390",
        "is_chronic_disease": False, "is_ltc_eligible": False,
        "icd_codes": [],
        "m3_diseases": [],
    },
    {
        "key": "bf02_adult19", "name": "小林", "age": 19, "gender": "F",
        "insurance_type": "居民医保", "insutype": "390",
        "is_chronic_disease": False, "is_ltc_eligible": False,
        "icd_codes": [],
        "m3_diseases": [],
    },
    {
        "key": "bf02_pdc79", "name": "金先生", "age": 60, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I10", "原发性高血压", "mild")],
        "m3_diseases": [{"name": "高血压", "pdc": 0.79, "icd": "I10"}],
    },
    {
        "key": "bf02_pdc81", "name": "方女士", "age": 60, "gender": "F",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I10", "原发性高血压", "mild")],
        "m3_diseases": [{"name": "高血压", "pdc": 0.81, "icd": "I10"}],
    },
    {
        "key": "bf02_rare", "name": "田女士", "age": 25, "gender": "F",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": False, "is_ltc_eligible": False,
        "icd_codes": [("E71", "支链氨基酸代谢障碍", "moderate")],
        "m3_diseases": [],
    },
    {
        "key": "bf02_ibd", "name": "魏先生", "age": 42, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("K50", "克罗恩病", "moderate")],
        "m3_diseases": [{"name": "克罗恩", "pdc": 0.85, "icd": "K50"}],
    },
    {
        "key": "bf02_ra", "name": "任女士", "age": 50, "gender": "F",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("M05", "类风湿关节炎", "moderate")],
        "m3_diseases": [{"name": "类风湿", "pdc": 0.88, "icd": "M05"}],
    },
    {
        "key": "bf02_palliative", "name": "陆先生", "age": 72, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("C34", "肺癌", "severe"), ("Z51.5", "姑息治疗", "severe")],
        "m3_diseases": [],
    },
    {
        "key": "bf02_ckd45", "name": "曹先生", "age": 62, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("N18.5", "CKD G5期", "severe")],
        "m3_diseases": [],
    },
    {
        "key": "bf02_fracture", "name": "丁阿姨", "age": 73, "gender": "F",
        "insurance_type": "居民医保", "insutype": "390",
        "is_chronic_disease": False, "is_ltc_eligible": False,
        "icd_codes": [("S72", "股骨骨折", "severe")],
        "m3_diseases": [],
    },
    {
        "key": "bf02_mi", "name": "叶先生", "age": 56, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I21", "急性心肌梗死", "severe")],
        "m3_diseases": [{"name": "心梗术后", "pdc": 0.90, "icd": "I21"}],
    },
    {
        "key": "bf02_ltc_s", "name": "袁奶奶", "age": 82, "gender": "F",
        "insurance_type": "长护险", "insutype": "410",
        "is_chronic_disease": False, "is_ltc_eligible": True, "ltc_level": "L3",
        "icd_codes": [("Z74", "照护依赖", "severe")],
        "m3_diseases": [],
    },

    # ═══════════════════════════════════════════════════════════
    # Phase B: 3 CARE GAP-specific edge cases
    # ═══════════════════════════════════════════════════════════
    {
        "key": "bf03_dm_insulin", "name": "马女士", "age": 52, "gender": "F",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("E11", "2型糖尿病", "moderate")],
        "m3_diseases": [{"name": "胰岛素", "pdc": 0.85, "icd": "E11"}],
    },
    {
        "key": "bf03_htn_young", "name": "高先生", "age": 39, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I10", "原发性高血压", "mild")],
        "m3_diseases": [{"name": "高血压", "pdc": 0.70, "icd": "I10"}],
    },
    {
        "key": "bf03_htn_referral", "name": "于先生", "age": 55, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I10", "原发性高血压", "moderate")],
        "m3_diseases": [{"name": "高血压", "pdc": 0.88, "icd": "I10"}],
        "has_active_referral": True,
    },

    # ═══════════════════════════════════════════════════════════
    # Phase 26-A: 3 HTN-no-meds personas
    # ═══════════════════════════════════════════════════════════
    {
        "key": "bf03_htn_no_meds_1", "name": "刘大姐", "age": 55, "gender": "F",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I10", "原发性高血压", "mild")],
        "m3_diseases": [],  # NO HTN meds
    },
    {
        "key": "bf03_htn_no_meds_2", "name": "傅先生", "age": 48, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I11", "高血压性心脏病", "moderate")],
        "m3_diseases": [{"name": "慢阻肺", "pdc": 0.70, "icd": "J44"}],  # non-HTN med only
    },
    {
        "key": "bf03_htn_dm_meds", "name": "姚大爷", "age": 65, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I10", "原发性高血压", "mild"), ("E11", "2型糖尿病", "moderate")],
        "m3_diseases": [
            {"name": "高血压", "pdc": 0.80, "icd": "I10"},
            {"name": "糖尿病", "pdc": 0.75, "icd": "E11"},
        ],
    },

    # ═══════════════════════════════════════════════════════════
    # Phase C Batch 1A: 12 new disease personas
    # ═══════════════════════════════════════════════════════════
    {
        "key": "bf03_chd_htn", "name": "唐先生", "age": 60, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I20", "不稳定型心绞痛", "moderate"), ("I10", "原发性高血压", "mild")],
        "m3_diseases": [{"name": "高血压", "pdc": 0.85, "icd": "I10"}],
    },
    {
        "key": "bf03_hf_af", "name": "韩先生", "age": 62, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I50", "心衰", "moderate"), ("I48", "房颤", "moderate")],
        "m3_diseases": [{"name": "心衰", "pdc": 0.75, "icd": "I50"}],
    },
    {
        "key": "bf03_ckd_dm", "name": "范大爷", "age": 70, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("N18.3", "CKD G3期", "moderate"), ("E11", "2型糖尿病", "moderate")],
        "m3_diseases": [{"name": "糖尿病", "pdc": 0.65, "icd": "E11"}],
    },
    {
        "key": "bf03_copd_htn", "name": "卢女士", "age": 55, "gender": "F",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("J44", "慢阻肺", "moderate"), ("I10", "原发性高血压", "mild")],
        "m3_diseases": [
            {"name": "高血压", "pdc": 0.70, "icd": "I10"},
            {"name": "慢阻肺", "pdc": 0.0, "icd": "J44"},
        ],
    },
    {
        "key": "bf03_asthma_child", "name": "谭小弟", "age": 8, "gender": "M",
        "insurance_type": "居民医保", "insutype": "390",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("J45", "哮喘", "mild")],
        "m3_diseases": [],
    },
    {
        "key": "bf03_chd_dm_htn", "name": "秦大爷", "age": 75, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I25", "冠心病", "moderate"), ("E11", "2型糖尿病", "moderate"), ("I10", "原发性高血压", "mild")],
        "m3_diseases": [
            {"name": "糖尿病", "pdc": 0.60, "icd": "E11"},
            {"name": "高血压", "pdc": 0.70, "icd": "I10"},
        ],
    },
    {
        "key": "bf03_af_only", "name": "苏先生", "age": 58, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I48", "房颤", "moderate")],
        "m3_diseases": [],
    },
    {
        "key": "bf03_ckd_only", "name": "施大爷", "age": 65, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("N18.4", "CKD G4期", "severe")],
        "m3_diseases": [],
    },
    {
        "key": "bf03_copd_only", "name": "夏女士", "age": 45, "gender": "F",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("J44", "慢阻肺", "moderate")],
        "m3_diseases": [],
    },
    {
        "key": "bf03_chd_only", "name": "白先生", "age": 50, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I25", "冠心病", "moderate")],
        "m3_diseases": [],
    },
    {
        "key": "bf03_hf_only", "name": "尤大爷", "age": 72, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I50", "心衰", "moderate")],
        "m3_diseases": [],
    },
    {
        "key": "bf03_healthy", "name": "健康人", "age": 35, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": False, "is_ltc_eligible": False,
        "icd_codes": [],
        "m3_diseases": [],
    },

    # ═══════════════════════════════════════════════════════════
    # Phase C Batch 1B: 11 event personas (with visit records)
    # ═══════════════════════════════════════════════════════════
    {
        "key": "bf03_acs_inpt", "name": "汤先生", "age": 60, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I21", "急性心肌梗死", "severe")],
        "m3_diseases": [{"name": "心梗", "pdc": 0.85, "icd": "I21"}],
        "visits": [{"visit_type": "inpatient", "icd_code": "I21", "visit_date": "2026-03-01"}],
    },
    {
        "key": "bf03_hf_discharge", "name": "鲍先生", "age": 65, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I50", "心衰", "moderate")],
        "m3_diseases": [{"name": "心衰", "pdc": 0.75, "icd": "I50"}],
        "visits": [{"visit_type": "inpatient", "icd_code": "I50", "visit_date": "2026-03-10"}],
    },
    {
        "key": "bf03_af_acute", "name": "邵先生", "age": 68, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I48", "房颤", "moderate")],
        "m3_diseases": [{"name": "房颤", "pdc": 0.80, "icd": "I48"}],
        "visits": [{"visit_type": "emergency", "icd_code": "I48", "visit_date": "2026-03-05"}],
    },
    {
        "key": "bf03_copd_exac", "name": "龙先生", "age": 62, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("J44", "慢阻肺", "moderate")],
        "m3_diseases": [{"name": "慢阻肺", "pdc": 0.60, "icd": "J44"}],
        "visits": [{"visit_type": "emergency", "icd_code": "J44", "visit_date": "2026-03-08"}],
    },
    {
        "key": "bf03_asthma_ed", "name": "关小弟", "age": 12, "gender": "M",
        "insurance_type": "居民医保", "insutype": "390",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("J45", "哮喘", "moderate")],
        "m3_diseases": [{"name": "哮喘", "pdc": 0.65, "icd": "J45"}],
        "visits": [{"visit_type": "emergency", "icd_code": "J45", "visit_date": "2026-03-12"}],
    },
    {
        "key": "bf03_ckd_creat", "name": "贺大爷", "age": 70, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("N18.3", "CKD G3期", "moderate")],
        "m3_diseases": [],
        "visits": [{"visit_type": "lab_result", "icd_code": "R79.0", "visit_date": "2026-03-15",
                    "lab_value": 2.1, "lab_unit": "mg/dL", "lab_reference_high": 1.2}],
    },
    {
        "key": "bf03_ckd_hyper_k", "name": "罗大爷", "age": 68, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("N18.4", "CKD G4期", "severe")],
        "m3_diseases": [],
        "visits": [{"visit_type": "lab_result", "icd_code": "E87.5", "visit_date": "2026-03-16",
                    "lab_value": 6.2, "lab_unit": "mmol/L", "lab_reference_high": 5.0}],
    },
    {
        "key": "bf03_chd_no_event", "name": "梁先生", "age": 55, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I25", "冠心病", "moderate")],
        "m3_diseases": [],
        "visits": [],
    },
    {
        "key": "bf03_acs_old_event", "name": "谢先生", "age": 58, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I21", "急性心肌梗死", "severe")],
        "m3_diseases": [{"name": "心梗", "pdc": 0.80, "icd": "I21"}],
        "visits": [{"visit_type": "inpatient", "icd_code": "I21", "visit_date": "2024-01-01"}],
    },
    {
        "key": "bf03_acs_duplicate", "name": "贾先生", "age": 63, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I21", "急性心肌梗死", "severe")],
        "m3_diseases": [{"name": "心梗", "pdc": 0.85, "icd": "I21"}],
        "visits": [{"visit_type": "inpatient", "icd_code": "I21", "visit_date": "2026-03-01"},
                   {"visit_type": "inpatient", "icd_code": "I21", "visit_date": "2026-02-15"}],
    },
    {
        "key": "bf03_acs_reopened", "name": "薛先生", "age": 61, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I21", "急性心肌梗死", "severe")],
        "m3_diseases": [{"name": "心梗", "pdc": 0.88, "icd": "I21"}],
        "visits": [{"visit_type": "inpatient", "icd_code": "I21", "visit_date": "2026-03-20"}],
    },
]


# ============================================================
# Helpers
# ============================================================

def _birth_date_from_age(age):
    year = date.today().year - age
    return f"{year}-01-15"

def _gender_cn(g):
    return "男" if g == "M" else "女"


# ============================================================
# API Functions
# ============================================================

def login():
    """Login and return access token."""
    try:
        r = requests.post(f"{BASE_URL}/auth/login", json={
            "phone": "13900139000",
            "password": "admin123",
        }, timeout=10)
    except requests.ConnectionError:
        print("ERROR: Cannot connect to backend at %s" % BASE_URL)
        print("       Is the backend running? Start with: ./start_sh.sh --skip-build")
        sys.exit(2)
    except requests.Timeout:
        print("ERROR: Backend connection timed out at %s" % BASE_URL)
        sys.exit(2)

    data = r.json()
    if data.get("code") != 200:
        print("ERROR: Login failed: %s" % data)
        sys.exit(1)
    return data["data"]["accessToken"]


def _headers(token):
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


def execute_sql_batch(token, sqls, dry_run=False):
    """Execute SQL statements via /admin/sql endpoint."""
    if dry_run:
        for sql in sqls[:5]:
            print(f"  [DRY-RUN] {sql[:120]}...")
        if len(sqls) > 5:
            print(f"  [DRY-RUN] ... and {len(sqls) - 5} more")
        return True

    h = _headers(token)
    for sql in sqls:
        try:
            r = requests.post(f"{BASE_URL}/admin/sql",
                              json={"sql": sql}, headers=h, timeout=10)
            if r.status_code != 200:
                print(f"  WARNING: SQL failed ({r.status_code}): {sql[:80]}...")
        except Exception as e:
            print(f"  WARNING: SQL error: {e}")
    return True


# ============================================================
# Seed Functions
# ============================================================

def seed_health_profile(persona):
    """Generate MERGE SQL for health_profiles."""
    key = persona["key"]
    birth = _birth_date_from_age(persona["age"])
    gender = _gender_cn(persona["gender"])
    insu_type = persona["insurance_type"]
    insurance_id = f"SH{persona['insutype']}{birth.replace('-', '')}9{key[-3:]}"
    is_chronic = persona.get("is_chronic_disease", False)
    is_ltc = persona.get("is_ltc_eligible", False)
    ltc_level = persona.get("ltc_level")
    team_name = persona.get("team_name", "社区家医A组")
    has_referral = persona.get("has_active_referral", False)

    return (
        f"MERGE INTO health_profiles (persona_key, name, birth_date, gender, "
        f"insurance_type, insurance_id, phone, relation, is_ltc_eligible, "
        f"ltc_level, is_chronic_disease, team_name, has_active_referral) KEY(persona_key) VALUES ("
        f"'{key}', '{persona['name']}', '{birth}', '{gender}', "
        f"'{insu_type}', '{insurance_id}', '138{key[-8:].ljust(8, '0')[:8]}', 'self', "
        f"{'true' if is_ltc else 'false'}, "
        f"{'NULL' if ltc_level is None else repr(ltc_level)}, "
        f"{'true' if is_chronic else 'false'}, "
        f"'{team_name}', "
        f"{'true' if has_referral else 'false'})"
    )


def seed_chronic_diseases(persona):
    """Generate SQL for chronic_diseases."""
    key = persona["key"]
    sqls = [f"DELETE FROM chronic_diseases WHERE persona_key = '{key}'"]
    for icd_tuple in persona.get("icd_codes", []):
        if isinstance(icd_tuple, tuple) and len(icd_tuple) == 3:
            code, name, severity = icd_tuple
        else:
            continue
        sqls.append(
            f"INSERT INTO chronic_diseases (persona_key, disease_name, icd_code, severity) "
            f"VALUES ('{key}', '{name}', '{code}', '{severity}')"
        )
    return sqls


def seed_medication_records(persona):
    """Generate SQL for medication_records (ICD-aware for CARE GAP matching)."""
    key = persona["key"]
    sqls = [f"DELETE FROM medication_records WHERE persona_key = '{key}'"]

    for disease in persona.get("m3_diseases", []):
        name = disease["name"]
        pdc = disease.get("pdc", 0)
        icd = disease.get("icd", "UNK")
        sqls.append(
            f"INSERT INTO medication_records (persona_key, icd_code, disease_name, pdc_ratio, is_mandatory) "
            f"VALUES ('{key}', '{icd}', '{name}', {pdc}, true)"
        )
    return sqls


def seed_visit_records(persona):
    """Generate SQL for medical_visit_records (event-triggered rules)."""
    key = persona["key"]
    sqls = [f"DELETE FROM medical_visit_records WHERE persona_key = '{key}'"]

    for visit in persona.get("visits", []):
        vt = visit.get("visit_type", "outpatient")
        icd = visit.get("icd_code", "")
        vdate = visit.get("visit_date", "2026-01-01")
        lab_val = visit.get("lab_value")
        lab_unit = visit.get("lab_unit")
        lab_ref = visit.get("lab_reference_high")

        lab_val_sql = str(lab_val) if lab_val is not None else "NULL"
        lab_unit_sql = f"'{lab_unit}'" if lab_unit else "NULL"
        lab_ref_sql = str(lab_ref) if lab_ref is not None else "NULL"

        sqls.append(
            f"INSERT INTO medical_visit_records "
            f"(persona_key, visit_date, hospital_name, department, visit_type, "
            f"diagnosis, total_cost, pool_paid, account_paid, cash_paid, "
            f"icd_code, lab_value, lab_unit, lab_reference_high) VALUES ("
            f"'{key}', '{vdate}', '测试医院', '内科', '{vt}', "
            f"'{icd}诊断', 0, 0, 0, 0, "
            f"'{icd}', {lab_val_sql}, {lab_unit_sql}, {lab_ref_sql})"
        )
    return sqls


def seed_clinical_data(token, personas, dry_run=False, verbose=False):
    """Seed health_profiles + chronic_diseases + medication_records + visit_records."""
    print(f"\n[SEED] Seeding clinical data for {len(personas)} personas...")
    all_sqls = []

    for p in personas:
        if verbose:
            print(f"  {p['name']} ({p['key']}): {len(p.get('icd_codes', []))} ICD codes, "
                  f"{len(p.get('m3_diseases', []))} medications, "
                  f"{len(p.get('visits', []))} visits")

        all_sqls.append(seed_health_profile(p))
        all_sqls.extend(seed_chronic_diseases(p))
        all_sqls.extend(seed_medication_records(p))
        all_sqls.extend(seed_visit_records(p))

    success = execute_sql_batch(token, all_sqls, dry_run=dry_run)
    if success and not dry_run:
        print(f"  Seeded {len(personas)} personas ({len(all_sqls)} SQL statements)")
    return success


def ensure_v47_schema(token, dry_run=False):
    """Ensure V47 event-driven columns exist in H2 (H2 doesn't run Flyway)."""
    print("\n[SCHEMA] Ensuring V47 event columns on medical_visit_records...")
    # H2 ALTER TABLE ADD COLUMN IF NOT EXISTS
    sqls = [
        "ALTER TABLE medical_visit_records ADD COLUMN IF NOT EXISTS icd_code VARCHAR(20)",
        "ALTER TABLE medical_visit_records ADD COLUMN IF NOT EXISTS admit_date DATE",
        "ALTER TABLE medical_visit_records ADD COLUMN IF NOT EXISTS discharge_date DATE",
        "ALTER TABLE medical_visit_records ADD COLUMN IF NOT EXISTS event_date DATE",
        "ALTER TABLE medical_visit_records ADD COLUMN IF NOT EXISTS procedure_date DATE",
        "ALTER TABLE medical_visit_records ADD COLUMN IF NOT EXISTS lab_value DECIMAL(10,3)",
        "ALTER TABLE medical_visit_records ADD COLUMN IF NOT EXISTS lab_unit VARCHAR(20)",
        "ALTER TABLE medical_visit_records ADD COLUMN IF NOT EXISTS lab_reference_high DECIMAL(10,3)",
    ]
    return execute_sql_batch(token, sqls, dry_run=dry_run)


def clean_gap_instances(token, dry_run=False):
    """Delete all care_gap_instances to start fresh."""
    print("\n[CLEAN] Clearing care_gap_instances...")
    sqls = ["DELETE FROM care_gap_instances"]
    return execute_sql_batch(token, sqls, dry_run=dry_run)


def seed_pathway_defs(token, dry_run=False):
    """
    Seed pathway_def + pathway_stage_def for BF-04.
    H2 profile creates tables from JPA entities (ddl-auto: create-drop),
    but we re-seed to ensure clean state.
    """
    print("\n[SEED-PW] Seeding 9 pathway_def + 38 pathway_stage_def...")

    sqls = [
        "DELETE FROM pathway_enrollment_history",
        "DELETE FROM pathway_enrollment",
        "DELETE FROM pathway_stage_def",
        "DELETE FROM pathway_def",
    ]

    # 9 pathway definitions
    pw_defs = [
        ("PW_HTN", "高血压管理路径", "HTN", '{"requires":["HTN_PRESENT"]}', 30,
         '["L2","L3","L4"]', '["L2","L3","L4","L5"]', "GP"),
        ("PW_DM", "糖尿病管理路径", "DM", '{"requires":["DM_PRESENT"]}', 25,
         '["L2","L3","L4"]', '["L2","L3","L4","L5"]', "GP"),
        ("PW_CHD", "冠心病管理路径", "CHD", '{"requires":["CHD_PRESENT"]}', 20,
         '["L2","L3","L4"]', '["L2","L3","L4","L5"]', "GP"),
        ("PW_CKD", "慢性肾脏病管理路径", "CKD", '{"requires":["CKD_PRESENT"]}', 20,
         '["L2","L3","L4"]', '["L2","L3","L4","L5"]', "CARE_MGR"),
        ("PW_COPD", "COPD管理路径", "COPD", '{"requires":["COPD_PRESENT"]}', 30,
         '["L2","L3","L4"]', '["L2","L3","L4","L5"]', "GP"),
        ("PW_HF", "心力衰竭管理路径", "HF", '{"requires":["HF_PRESENT"]}', 15,
         '["L3","L4"]', '["L2","L3","L4","L5"]', "CARE_MGR"),
        ("PW_STROKE", "卒中康复路径", "STROKE",
         '{"requires_strat_tag":["V05_stroke_rehab"]}', 10,
         '["L3","L4","L5"]', '["L3","L4","L5"]', "REHAB"),
        ("PW_CANCER", "肿瘤管理路径", "CANCER",
         '{"requires_strat_tag":["C02_cancer_diagnosis","C03_cancer_surgery","C04_cancer_advanced","C06_palliative","C05_cancer_remission"]}', 10,
         '["L3","L4"]', '["L2","L3","L4"]', "CARE_MGR"),
        ("PW_LTC", "长期照护路径", "LTC",
         '{"requires_strat_tag":["N04_ltc_threshold","disability"]}', 5,
         '["L5"]', '["L5"]', "LTC_ASSESSOR"),
    ]

    for code, name, domain, criteria, priority, entry, retain, owner in pw_defs:
        criteria_esc = criteria.replace("'", "''")
        entry_esc = entry.replace("'", "''")
        retain_esc = retain.replace("'", "''")
        sqls.append(
            f"INSERT INTO pathway_def (pathway_code, pathway_name, disease_domain, "
            f"entry_criteria_json, pathway_priority, entry_layers_json, retain_layers_json, "
            f"owner_role, status, version) VALUES "
            f"('{code}', '{name}', '{domain}', '{criteria_esc}', {priority}, "
            f"'{entry_esc}', '{retain_esc}', '{owner}', 'ACTIVE', 'v1.0')"
        )

    # 38 stage definitions (stage_code, pathway_code, stage_order, stage_name, entry_criteria, transition_mode)
    # V2: 13 stages activated from PLACEHOLDER → ACTIVE (10 CFE-based + 3 strat-tag-based)
    stages = [
        # PW_HTN
        ("PW_HTN_ENROLLED", "PW_HTN", 1, "入组评估", '{"default":true}', "ACTIVE"),
        ("PW_HTN_STABLE", "PW_HTN", 2, "稳定管理", '{"requires_cfe":["HTN_CONTROLLED"]}', "ACTIVE"),
        ("PW_HTN_INTENSIFIED", "PW_HTN", 3, "强化管理", '{"requires_cfe":["HTN_UNCONTROLLED"]}', "ACTIVE"),
        ("PW_HTN_GRADUATED", "PW_HTN", 4, "毕业", '{"continuous_controlled_days":365}', "PLACEHOLDER"),
        # PW_DM
        ("PW_DM_ENROLLED", "PW_DM", 1, "入组评估", '{"default":true}', "ACTIVE"),
        ("PW_DM_STABLE", "PW_DM", 2, "稳定管理", '{"requires_cfe":["DM_CONTROLLED"]}', "ACTIVE"),
        ("PW_DM_INTENSIFIED", "PW_DM", 3, "强化管理", '{"requires_cfe":["DM_UNCONTROLLED"]}', "ACTIVE"),
        ("PW_DM_MAINTENANCE", "PW_DM", 4, "维持管理", '{"continuous_controlled_days":365}', "PLACEHOLDER"),
        # PW_CHD
        ("PW_CHD_ENROLLED", "PW_CHD", 1, "入组评估", '{"default":true}', "ACTIVE"),
        ("PW_CHD_SECONDARY_PREVENTION", "PW_CHD", 2, "二级预防", '{"requires_cfe":["CHD_SECONDARY_PREVENTION"]}', "ACTIVE"),
        ("PW_CHD_POST_ACS_WINDOW", "PW_CHD", 3, "ACS后窗口期", '{"requires_episode":["POST_ACS_90D"]}', "PLACEHOLDER"),
        ("PW_CHD_MAINTENANCE", "PW_CHD", 4, "长期维持", '{"stable_months":6}', "PLACEHOLDER"),
        # PW_CKD
        ("PW_CKD_ENROLLED", "PW_CKD", 1, "入组评估", '{"default":true}', "ACTIVE"),
        ("PW_CKD_STABLE_G1_3A", "PW_CKD", 2, "G1-3a稳定管理", '{"requires_cfe":["CKD_EGFR_GTE_45"]}', "PLACEHOLDER"),
        ("PW_CKD_INTENSIFIED_G3B_4", "PW_CKD", 3, "G3b-4强化管理", '{"requires_cfe":["CKD_EGFR_LT_45"]}', "PLACEHOLDER"),
        ("PW_CKD_PREDIALYSIS", "PW_CKD", 4, "透析前准备", '{"requires_cfe":["CKD_EGFR_LT_30"]}', "PLACEHOLDER"),
        ("PW_CKD_RRT", "PW_CKD", 5, "透析管理", '{"requires_cfe":["CKD_ON_DIALYSIS"]}', "ACTIVE"),
        # PW_COPD
        ("PW_COPD_ENROLLED", "PW_COPD", 1, "入组评估", '{"default":true}', "ACTIVE"),
        ("PW_COPD_STABLE", "PW_COPD", 2, "稳定管理", '{"requires_cfe":["COPD_STABLE"]}', "ACTIVE"),
        ("PW_COPD_INTENSIFIED", "PW_COPD", 3, "强化管理", '{"requires_cfe":["COPD_FREQUENT_EXAC"]}', "ACTIVE"),
        ("PW_COPD_MAINTENANCE", "PW_COPD", 4, "维持管理", '{"exacerbation_free_months":12}', "PLACEHOLDER"),
        # PW_HF
        ("PW_HF_ENROLLED", "PW_HF", 1, "入组评估", '{"default":true}', "ACTIVE"),
        ("PW_HF_STABLE", "PW_HF", 2, "稳定管理", '{"requires_cfe":["HF_STABLE"]}', "ACTIVE"),
        ("PW_HF_INTENSIFIED", "PW_HF", 3, "强化管理", '{"requires_cfe":["HF_UNSTABLE"]}', "ACTIVE"),
        ("PW_HF_PALLIATIVE", "PW_HF", 4, "姑息治疗", '{"requires_cfe":["HF_NYHA_IV"]}', "PLACEHOLDER"),
        # PW_STROKE
        ("PW_STROKE_ACUTE", "PW_STROKE", 1, "急性期", '{"default":true}', "ACTIVE"),
        ("PW_STROKE_EARLY_REHAB", "PW_STROKE", 2, "早期康复", '{"days_since_event_min":30}', "PLACEHOLDER"),
        ("PW_STROKE_CONTINUED_REHAB", "PW_STROKE", 3, "持续康复", '{"days_since_event_min":90}', "PLACEHOLDER"),
        ("PW_STROKE_MAINTENANCE", "PW_STROKE", 4, "维持管理", '{"days_since_event_min":180}', "PLACEHOLDER"),
        ("PW_STROKE_LTC", "PW_STROKE", 5, "长护衔接", '{"requires_strat_tag":["N04_ltc_threshold"]}', "ACTIVE"),
        # PW_CANCER
        ("PW_CANCER_ACTIVE_TX", "PW_CANCER", 1, "活动治疗", '{"default":true}', "ACTIVE"),
        ("PW_CANCER_SURVEILLANCE", "PW_CANCER", 2, "监测随访", '{"requires_strat_tag":["C05_cancer_remission"]}', "ACTIVE"),
        ("PW_CANCER_SURVIVORSHIP", "PW_CANCER", 3, "生存者管理", '{"remission_years_min":2}', "PLACEHOLDER"),
        ("PW_CANCER_PALLIATIVE", "PW_CANCER", 4, "姑息治疗", '{"requires_strat_tag":["C06_palliative"]}', "ACTIVE"),
        # PW_LTC
        ("PW_LTC_ASSESSMENT", "PW_LTC", 1, "统一需求评估", '{"default":true}', "ACTIVE"),
        ("PW_LTC_CARE_PLAN", "PW_LTC", 2, "个性化照护计划", '{"assessment_completed":true}', "PLACEHOLDER"),
        ("PW_LTC_ACTIVE_CARE", "PW_LTC", 3, "SOP执行与KPI监测", '{"care_plan_approved":true}', "PLACEHOLDER"),
        ("PW_LTC_REVIEW", "PW_LTC", 4, "功能复评与计划调整", '{"days_since_active_care_min":90}', "PLACEHOLDER"),
    ]

    for sc, pc, order, sname, criteria, tmode in stages:
        criteria_esc = criteria.replace("'", "''")
        sqls.append(
            f"INSERT INTO pathway_stage_def (stage_code, pathway_code, stage_order, "
            f"stage_name, entry_criteria_json, transition_mode) VALUES "
            f"('{sc}', '{pc}', {order}, '{sname}', '{criteria_esc}', '{tmode}')"
        )

    success = execute_sql_batch(token, sqls, dry_run=dry_run)
    if success and not dry_run:
        print(f"  Seeded {len(pw_defs)} pathway_def + {len(stages)} pathway_stage_def")
    return success


def seed_bf04_clinical_data(token, dry_run=False):
    """
    Seed 8 bf04_* personas with health_profiles, chronic_diseases,
    vital_measurements, medication_records, and medical_visit_records.
    These personas test the Stage Transition Engine (V2).
    """
    print("\n[SEED-BF04] Seeding 8 bf04_* stage transition personas...")

    bf04_keys = [
        "bf04_htn_ctrl", "bf04_htn_unctrl", "bf04_dm_ctrl", "bf04_dm_unctrl",
        "bf04_chd_stable", "bf04_copd_exac", "bf04_copd_stable", "bf04_hf_unstable",
    ]

    # Clean existing bf04_* data
    sqls = []
    for key in bf04_keys:
        sqls.extend([
            f"DELETE FROM medical_visit_records WHERE persona_key = '{key}'",
            f"DELETE FROM medication_records WHERE persona_key = '{key}'",
            f"DELETE FROM vital_measurements WHERE persona_key = '{key}'",
            f"DELETE FROM chronic_diseases WHERE persona_key = '{key}'",
        ])

    # health_profiles (MERGE to avoid duplicates)
    profiles = [
        ("bf04_htn_ctrl",    "高控达标", "1965-06-15", "男", "职工医保", "SH310196506150401", "13800040001"),
        ("bf04_htn_unctrl",  "高控未达", "1962-03-20", "女", "职工医保", "SH310196203200402", "13800040002"),
        ("bf04_dm_ctrl",     "糖控达标", "1970-09-10", "男", "居民医保", "SH390197009100403", "13800040003"),
        ("bf04_dm_unctrl",   "糖控未达", "1958-12-05", "女", "职工医保", "SH310195812050404", "13800040004"),
        ("bf04_chd_stable",  "冠稳二防", "1966-04-25", "男", "职工医保", "SH310196604250405", "13800040005"),
        ("bf04_copd_exac",   "COPD急加", "1960-08-18", "男", "职工医保", "SH310196008180406", "13800040006"),
        ("bf04_copd_stable", "COPD稳定", "1968-11-30", "女", "居民医保", "SH390196811300407", "13800040007"),
        ("bf04_hf_unstable", "心衰不稳", "1955-02-14", "男", "职工医保", "SH310195502140408", "13800040008"),
    ]
    for key, name, bd, gen, ins, iid, ph in profiles:
        sqls.append(
            f"MERGE INTO health_profiles (persona_key, name, birth_date, gender, "
            f"insurance_type, insurance_id, phone, relation, is_ltc_eligible, ltc_level, "
            f"is_chronic_disease) KEY (persona_key) VALUES "
            f"('{key}', '{name}', '{bd}', '{gen}', '{ins}', '{iid}', '{ph}', "
            f"'self', FALSE, NULL, TRUE)"
        )

    # chronic_diseases
    diseases = [
        ("bf04_htn_ctrl",    "高血压", "I10", "mild", "高血压1级,控制良好", "循环系统"),
        ("bf04_htn_unctrl",  "高血压", "I10", "moderate", "高血压2级,控制不佳", "循环系统"),
        ("bf04_dm_ctrl",     "2型糖尿病", "E11", "mild", "2型糖尿病,血糖控制达标", "内分泌系统"),
        ("bf04_dm_unctrl",   "2型糖尿病", "E11", "moderate", "2型糖尿病,血糖控制不佳", "内分泌系统"),
        ("bf04_chd_stable",  "冠心病", "I25", "moderate", "冠心病稳定型心绞痛", "循环系统"),
        ("bf04_copd_exac",   "COPD", "J44", "severe", "COPD频繁急性加重", "呼吸系统"),
        ("bf04_copd_stable", "COPD", "J44", "mild", "COPD稳定期", "呼吸系统"),
        ("bf04_hf_unstable", "心力衰竭", "I50", "severe", "心力衰竭,近期住院", "循环系统"),
    ]
    for key, dn, icd, sev, desc, cat in diseases:
        sqls.append(
            f"INSERT INTO chronic_diseases (persona_key, disease_name, icd_code, severity, "
            f"description, system_category) VALUES "
            f"('{key}', '{dn}', '{icd}', '{sev}', '{desc}', '{cat}')"
        )

    # vital_measurements (BP for HTN, glucose for DM)
    vitals = [
        ("bf04_htn_ctrl", "blood_pressure", 128, 82, "mmHg", "社区卫生中心", "2026-03-20 09:00:00"),
        ("bf04_htn_ctrl", "blood_pressure", 132, 84, "mmHg", "用户自测", "2026-03-15 08:30:00"),
        ("bf04_htn_ctrl", "blood_pressure", 126, 80, "mmHg", "用户自测", "2026-03-10 08:45:00"),
        ("bf04_htn_unctrl", "blood_pressure", 158, 98, "mmHg", "社区卫生中心", "2026-03-20 09:30:00"),
        ("bf04_htn_unctrl", "blood_pressure", 162, 100, "mmHg", "用户自测", "2026-03-15 09:00:00"),
        ("bf04_htn_unctrl", "blood_pressure", 155, 96, "mmHg", "用户自测", "2026-03-10 09:15:00"),
        ("bf04_dm_ctrl", "blood_glucose", 5.8, None, "mmol/L", "社区卫生中心", "2026-03-18 07:00:00"),
        ("bf04_dm_ctrl", "blood_glucose", 6.1, None, "mmol/L", "用户自测", "2026-03-12 07:15:00"),
        ("bf04_dm_unctrl", "blood_glucose", 9.2, None, "mmol/L", "社区卫生中心", "2026-03-18 07:30:00"),
        ("bf04_dm_unctrl", "blood_glucose", 8.8, None, "mmol/L", "用户自测", "2026-03-12 07:45:00"),
    ]
    for key, mt, v1, v2, unit, src, ts in vitals:
        v2_sql = str(v2) if v2 is not None else "NULL"
        sqls.append(
            f"INSERT INTO vital_measurements (persona_key, metric_type, value1, value2, "
            f"unit, source, measured_at) VALUES "
            f"('{key}', '{mt}', {v1}, {v2_sql}, '{unit}', '{src}', '{ts}')"
        )

    # medication_records (PDC)
    meds = [
        ("bf04_htn_ctrl", "I10", "高血压", 0.90),
        ("bf04_htn_unctrl", "I10", "高血压", 0.40),
        ("bf04_dm_ctrl", "E11", "糖尿病", 0.85),
        ("bf04_dm_unctrl", "E11", "糖尿病", 0.30),
        ("bf04_chd_stable", "I25", "冠心病", 0.90),
        ("bf04_copd_exac", "J44", "COPD", 0.0),
        ("bf04_copd_stable", "J44", "COPD", 0.85),
        ("bf04_hf_unstable", "I50", "心力衰竭", 0.30),
    ]
    for key, icd, dn, pdc in meds:
        sqls.append(
            f"INSERT INTO medication_records (persona_key, icd_code, disease_name, "
            f"pdc_ratio, is_mandatory) VALUES "
            f"('{key}', '{icd}', '{dn}', {pdc}, TRUE)"
        )

    # medical_visit_records (ER/inpatient for COPD/HF)
    visits = [
        ("bf04_copd_exac", "2026-02-10", "上海胸科医院", "emergency", "J44", 2800, 1800, 500, 500),
        ("bf04_copd_exac", "2026-01-05", "上海胸科医院", "emergency", "J44", 3200, 2100, 600, 500),
        ("bf04_hf_unstable", "2026-02-20", "上海仁济医院", "inpatient", "I50", 25000, 16000, 4000, 5000),
    ]
    for key, vd, hosp, vt, icd, tc, pp, ap, cp in visits:
        sqls.append(
            f"INSERT INTO medical_visit_records (persona_key, visit_date, hospital_name, "
            f"visit_type, icd_code, total_cost, pool_paid, account_paid, cash_paid) VALUES "
            f"('{key}', '{vd}', '{hosp}', '{vt}', '{icd}', {tc}, {pp}, {ap}, {cp})"
        )

    success = execute_sql_batch(token, sqls, dry_run=dry_run)
    if success and not dry_run:
        print(f"  Seeded 8 bf04_* personas ({len(sqls)} SQL statements)")
    return success


def seed_gap_defs(token, dry_run=False):
    """
    Seed care_gap_defs with Phase 26-A+B + Phase C Batch 1A+1B schema.
    54 total rows: 46 original + 8 event-triggered.
    H2 profile doesn't run Flyway, so these must be seeded manually.
    """
    print("\n[SEED-DEFS] Seeding 54 care_gap_defs (50 active + 1 deprecated + 2 orchestration + 1 overlap)...")

    # Full column list including Phase 26-A lifecycle + Phase 26-B waiver columns
    cols = ("gap_code, gap_name, gap_type, disease_category, schedule_mode, "
            "schedule_json, eligibility_json, close_conditions_json, "
            "auto_actions_json, kpi_contribution, threshold_profile_code, enabled, version, "
            "gap_tier, evidence_mode, evidence_validity_days, bundle_group_code, "
            "trigger_mode, orchestration_only, include_in_denominator, deprecated, "
            "trigger_conditions_json, waiver_allowed")

    # Each tuple: (gap_code, gap_name, gap_type, disease_category, schedule_mode,
    #              schedule_json, eligibility_json, close_conditions_json,
    #              auto_actions_json, kpi_contribution, threshold_profile_code,
    #              gap_tier, evidence_mode, evidence_validity_days, bundle_group_code,
    #              trigger_mode, orchestration_only, include_in_denominator, deprecated,
    #              trigger_conditions_json, waiver_allowed)
    # waiver_allowed=True for: HTN_LIFESTYLE, HTN_DIET_ASSESS, DM_EXERCISE, DM_FOOT_EXAM, DM_EYE_EXAM, DM_EDU
    defs = [
        # ── HTN x 10 ──
        ("HTN_BP_CTRL", "血压达标管理", "OUTCOME", "HTN", "ROLLING",
         '{"interval_days":90}',
         '[{"field":"diagnosis","op":"contains","value":"HTN"}]',
         '{"conditions":[{"type":"THRESHOLD_MET","profile":"HTN_BP_TARGET"}]}',
         '{}', 1.5, "BP_CONTROL_DEFAULT",
         "CORE", "STRUCTURED_ONLY", 180, "BUNDLE_HTN_CORE",
         "ELIGIBILITY_FALLBACK", False, True, False,
         '{"metric":"systolic_bp","op":"gte","value":140}'),

        ("HTN_BP_MEAS_Q3", "季度血压测量", "PROCESS", "HTN", "CALENDAR",
         '{"period":"QUARTER","interval_days":90}',
         '[{"field":"diagnosis","op":"contains","value":"HTN"}]',
         '{"conditions":[{"type":"LAB_RESULT_EXISTS","field":"blood_pressure","within_days":90}]}',
         '{}', 1.0, None,
         "CORE", "STRUCTURED_ONLY", 90, "BUNDLE_HTN_CORE",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        ("HTN_BP_MEAS_Q1", "年度血压综合评估", "SCREENING", "HTN", "CALENDAR",
         '{"period":"YEAR","interval_days":365}',
         '[{"field":"diagnosis","op":"contains","value":"HTN"}]',
         '{"conditions":[{"type":"LAB_RESULT_EXISTS","field":"blood_pressure","within_days":365}]}',
         '{}', 1.0, None,
         "MONITOR", "STRUCTURED_ONLY", 365, "BUNDLE_HTN_CORE",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        ("HTN_ANTIHYP_REVIEW", "降压方案审查", "PROCESS", "HTN", "ROLLING",
         '{"interval_days":180}',
         '[{"field":"diagnosis","op":"contains","value":"HTN"},{"field":"last_antihyp_meds","op":"not_empty"}]',
         '{"conditions":[{"type":"MED_RECORD_EXISTS","field":"last_antihyp_meds"}]}',
         '{}', 1.0, None,
         "IMPORTANT", "STRUCTURED_ONLY", None, "BUNDLE_HTN_CORE",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        ("HTN_ANTIHYP_ADHERE", "降压药依从性评估", "PROCESS", "HTN", "ROLLING",
         '{"interval_days":90}',
         '[{"field":"diagnosis","op":"contains","value":"HTN"},{"field":"last_antihyp_meds","op":"not_empty"}]',
         '{"conditions":[{"type":"PDC_THRESHOLD_MET","field":"antihyp_pdc","op":"gte","value":80}]}',
         '{}', 0.8, None,
         "CORE", "STRUCTURED_ONLY", None, "BUNDLE_HTN_CORE",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        ("HTN_LIFESTYLE", "生活方式干预宣教", "PROCESS", "HTN", "ROLLING",
         '{"interval_days":180}',
         '[{"field":"diagnosis","op":"contains","value":"HTN"}]',
         '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"lifestyle_counseling_record","within_days":365}]}',
         '{}', 0.8, None,
         "MONITOR", "ANY_VERIFIED_EVIDENCE", 365, "BUNDLE_HTN_CORE",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        ("HTN_DIET_ASSESS", "饮食评估", "SCREENING", "HTN", "ROLLING",
         '{"interval_days":365}',
         '[{"field":"diagnosis","op":"contains","value":"HTN"}]',
         '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"diet_assessment_record","within_days":365}]}',
         '{}', 0.6, None,
         "MONITOR", "ANY_VERIFIED_EVIDENCE", 365, "BUNDLE_HTN_CORE",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        ("HTN_SMOKE_SCREEN", "吸烟状态筛查", "SCREENING", "HTN", "ROLLING",
         '{"interval_days":365}',
         '[{"field":"diagnosis","op":"contains","value":"HTN"}]',
         '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"smoking_status_record","within_days":365}]}',
         '{}', 0.6, None,
         "MONITOR", "ANY_VERIFIED_EVIDENCE", 365, "BUNDLE_HTN_CORE",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        ("HTN_RENAL_MONITOR", "肾功能监测", "SCREENING", "HTN", "ROLLING",
         '{"interval_days":365}',
         '[{"field":"diagnosis","op":"contains","value":"HTN"}]',
         '{"conditions":[{"type":"LAB_RESULT_EXISTS","field":"creatinine_or_egfr","within_days":365}]}',
         '{}', 1.0, "RENAL_GFR_MONITOR",
         "IMPORTANT", "STRUCTURED_ONLY", 365, "BUNDLE_HTN_CORE",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        ("HTN_CARDIO_RISK", "心血管风险综合评估", "SCREENING", "HTN", "ROLLING",
         '{"interval_days":365}',
         '[{"field":"diagnosis","op":"contains","value":"HTN"},{"field":"age","op":"gte","value":40}]',
         '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"cardio_risk_assessment","within_days":365}]}',
         '{}', 1.0, None,
         "IMPORTANT", "STRUCTURED_OR_VERIFIED_DOC", 365, "BUNDLE_HTN_CORE",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        # ── DM x 14 ──
        ("DM_HBA1C_CTRL", "糖化血红蛋白达标", "OUTCOME", "DM", "ROLLING",
         '{"interval_days":90}',
         '[{"field":"diagnosis","op":"contains","value":"DM"}]',
         '{"conditions":[{"type":"THRESHOLD_MET","profile":"DM_HBA1C_TARGET"}]}',
         '{}', 1.5, "DM_HBA1C_STANDARD",
         "CORE", "STRUCTURED_ONLY", 180, "BUNDLE_DM_MONITORING",
         "ELIGIBILITY_FALLBACK", False, True, False,
         '{"metric":"hba1c","op":"gte","value":7.0}'),

        ("DM_HBA1C_Q3", "季度糖化血红蛋白检测", "SCREENING", "DM", "CALENDAR",
         '{"period":"QUARTER","interval_days":90}',
         '[{"field":"diagnosis","op":"contains","value":"DM"}]',
         '{"conditions":[{"type":"LAB_RESULT_EXISTS","field":"hba1c","within_days":90}]}',
         '{}', 1.0, None,
         "CORE", "STRUCTURED_ONLY", 90, "BUNDLE_DM_MONITORING",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        ("DM_HBA1C_Q1", "年度HbA1c综合评估", "SCREENING", "DM", "CALENDAR",
         '{"period":"YEAR","interval_days":365}',
         '[{"field":"diagnosis","op":"contains","value":"DM"}]',
         '{"conditions":[{"type":"LAB_RESULT_EXISTS","field":"hba1c","within_days":365}]}',
         '{}', 1.0, None,
         "MONITOR", "STRUCTURED_ONLY", 365, "BUNDLE_DM_MONITORING",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        ("DM_FPG_MEAS", "空腹血糖监测", "PROCESS", "DM", "ROLLING",
         '{"interval_days":90}',
         '[{"field":"diagnosis","op":"contains","value":"DM"}]',
         '{"conditions":[{"type":"LAB_RESULT_EXISTS","field":"fpg","within_days":90}]}',
         '{}', 0.8, "DM_FPG_STANDARD",
         "MONITOR", "STRUCTURED_ONLY", 90, "BUNDLE_DM_MONITORING",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        ("DM_INSULIN_REVIEW", "胰岛素方案复查", "PROCESS", "DM", "ROLLING",
         '{"interval_days":90}',
         '[{"field":"diagnosis","op":"contains","value":"DM"},{"field":"last_dm_meds","op":"contains","value":"胰岛素"}]',
         '{"conditions":[{"type":"MED_RECORD_EXISTS","field":"insulin_review_record"}]}',
         '{}', 1.0, None,
         "IMPORTANT", "STRUCTURED_ONLY", None, "BUNDLE_DM_MONITORING",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        ("DM_MED_ADHERE", "降糖药依从性评估", "PROCESS", "DM", "ROLLING",
         '{"interval_days":90}',
         '[{"field":"diagnosis","op":"contains","value":"DM"},{"field":"last_dm_meds","op":"not_empty"}]',
         '{"conditions":[{"type":"PDC_THRESHOLD_MET","field":"dm_med_pdc","op":"gte","value":80}]}',
         '{}', 0.8, None,
         "CORE", "STRUCTURED_ONLY", None, "BUNDLE_DM_MONITORING",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        ("DM_FOOT_EXAM", "足部检查", "SCREENING", "DM", "ROLLING",
         '{"interval_days":365}',
         '[{"field":"diagnosis","op":"contains","value":"DM"}]',
         '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"foot_exam_record","within_days":365}]}',
         '{}', 1.0, "FOOT_EXAM_STANDARD",
         "MONITOR", "ANY_VERIFIED_EVIDENCE", 365, "BUNDLE_DM_COMPLICATION_SCREEN",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        ("DM_EYE_EXAM", "眼底检查", "SCREENING", "DM", "ROLLING",
         '{"interval_days":365}',
         '[{"field":"diagnosis","op":"contains","value":"DM"}]',
         '{"conditions":[{"type":"LAB_RESULT_EXISTS","field":"eye_exam_record","within_days":365}]}',
         '{}', 1.0, None,
         "CORE", "STRUCTURED_OR_VERIFIED_DOC", 365, "BUNDLE_DM_COMPLICATION_SCREEN",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        # DM_RENAL_FUNC — DEPRECATED (kept for backward compat, no new instances)
        ("DM_RENAL_FUNC", "肾功能检测", "SCREENING", "DM", "ROLLING",
         '{"interval_days":365}',
         '[{"field":"diagnosis","op":"contains","value":"DM"}]',
         '{"conditions":[{"type":"LAB_RESULT_EXISTS","field":"uacr","within_days":365}]}',
         '{}', 1.0, "RENAL_GFR_MONITOR",
         "CORE", "STRUCTURED_ONLY", 365, "BUNDLE_DM_COMPLICATION_SCREEN",
         "ELIGIBILITY_FALLBACK", False, True, True,   # deprecated=True
         None),

        ("DM_LDL_CTRL", "LDL胆固醇达标", "OUTCOME", "DM", "ROLLING",
         '{"interval_days":180}',
         '[{"field":"diagnosis","op":"contains","value":"DM"}]',
         '{"conditions":[{"type":"THRESHOLD_MET","profile":"DM_LDL_TARGET"}]}',
         '{}', 1.2, "DM_LDL_STANDARD",
         "IMPORTANT", "STRUCTURED_ONLY", 180, "BUNDLE_DM_MONITORING",
         "ELIGIBILITY_FALLBACK", False, True, False,
         '{"metric":"ldl_c","op":"gte","value":2.6}'),

        ("DM_BP_CTRL", "糖尿病血压达标", "OUTCOME", "DM", "ROLLING",
         '{"interval_days":90}',
         '[{"field":"diagnosis","op":"contains","value":"DM"}]',
         '{"conditions":[{"type":"THRESHOLD_MET","profile":"DM_BP_TARGET"}]}',
         '{}', 1.2, "BP_CONTROL_DM",
         "IMPORTANT", "STRUCTURED_ONLY", 180, "BUNDLE_DM_MONITORING",
         "ELIGIBILITY_FALLBACK", False, True, False,
         '{"metric":"systolic_bp","op":"gte","value":130}'),

        ("DM_DIET_COUNSEL", "糖尿病饮食宣教", "PROCESS", "DM", "ROLLING",
         '{"interval_days":180}',
         '[{"field":"diagnosis","op":"contains","value":"DM"}]',
         '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"diet_counseling_record","within_days":365}]}',
         '{}', 0.8, None,
         "MONITOR", "ANY_VERIFIED_EVIDENCE", 365, "BUNDLE_DM_LIFESTYLE",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        ("DM_EXERCISE", "运动处方执行", "PROCESS", "DM", "ROLLING",
         '{"interval_days":90}',
         '[{"field":"diagnosis","op":"contains","value":"DM"}]',
         '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"exercise_counseling_record","within_days":365}]}',
         '{}', 0.6, None,
         "MONITOR", "ANY_VERIFIED_EVIDENCE", 365, "BUNDLE_DM_LIFESTYLE",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        ("DM_EDU", "糖尿病自我管理教育", "CLOSURE", "DM", "ROLLING",
         '{"interval_days":365}',
         '[{"field":"diagnosis","op":"contains","value":"DM"}]',
         '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"dm_education_record","within_days":365}]}',
         '{}', 1.0, None,
         "MONITOR", "ANY_VERIFIED_EVIDENCE", 365, "BUNDLE_DM_LIFESTYLE",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        # ── COMBO x 2 (orchestration_only) ──
        ("COMBO_CHRONIC_MGMT", "高血压+糖尿病综合管理", "PROCESS", "COMBO", "ROLLING",
         '{"interval_days":90}',
         '[{"field":"diagnosis","op":"contains","value":"HTN"},{"field":"diagnosis","op":"contains","value":"DM"}]',
         '{}', '{}', 2.0, None,
         "CORE", "ANY_VERIFIED_EVIDENCE", None, "BUNDLE_HTN_DM_COMBO",
         "ELIGIBILITY_FALLBACK", True, False, False,  # orchestration_only=True, include_in_denominator=False
         None),

        ("COMBO_CLOSURE_POST_REF", "上转回转闭环管理", "CLOSURE", "COMBO", "EVENT_TRIGGERED",
         '{"triggerEvent":"REFERRAL_CREATED","delayDays":7}',
         '[{"field":"diagnosis","op":"contains","value":"HTN"},{"field":"has_active_referral","op":"eq","value":true}]',
         '{}', '{}', 1.5, None,
         "IMPORTANT", "STRUCTURED_OR_VERIFIED_DOC", None, "BUNDLE_REFERRAL_CLOSURE",
         "ELIGIBILITY_FALLBACK", True, False, False,  # orchestration_only=True
         None),

        # ── NEW Phase 26-A rules ──
        ("DM_KIDNEY_SCREEN_UACR", "糖尿病肾病筛查(UACR)", "SCREENING", "DM", "CALENDAR",
         '{"period":"YEAR","interval_days":365}',
         '[{"field":"diagnosis","op":"contains","value":"DM"}]',
         '{"conditions":[{"type":"LAB_RESULT_EXISTS","field":"uacr","within_days":365}]}',
         '{}', 0.03, None,
         "CORE", "STRUCTURED_ONLY", 365, "BUNDLE_DM_COMPLICATION_SCREEN",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        ("DM_KIDNEY_SCREEN_EGFR", "糖尿病肾病筛查(eGFR)", "SCREENING", "DM", "CALENDAR",
         '{"period":"YEAR","interval_days":365}',
         '[{"field":"diagnosis","op":"contains","value":"DM"}]',
         '{"conditions":[{"type":"LAB_RESULT_EXISTS","field":"eGFR","within_days":365}]}',
         '{}', 0.03, None,
         "CORE", "STRUCTURED_ONLY", 365, "BUNDLE_DM_COMPLICATION_SCREEN",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        ("HTN_NO_ACTIVE_ANTIHYP_TX", "高血压未用降压药", "PROCESS", "HTN", "ROLLING",
         '{"interval_days":90}',
         '[{"field":"diagnosis","op":"contains","value":"HTN"},{"field":"last_antihyp_meds","op":"eq","value":""}]',
         '{"conditions":[{"type":"MED_RECORD_EXISTS","field":"last_antihyp_meds"}]}',
         '{}', 0.04, None,
         "CORE", "STRUCTURED_ONLY", None, "BUNDLE_HTN_CORE",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        # ── Phase C Batch 1A: CHD/ASCVD x 4 ──
        ("ASCVD_LIPID_ANNUAL", "ASCVD年度血脂检测", "SCREENING", "CHD", "CALENDAR",
         '{"period":"YEAR","interval_days":365}',
         '[{"field":"diagnosis","op":"contains","value":"CHD"}]',
         '{"conditions":[{"type":"LAB_RESULT_EXISTS","field":"lipid_panel","within_days":365}]}',
         '{}', 1.0, None,
         "IMPORTANT", "STRUCTURED_ONLY", 365, "BUNDLE_CHD_CORE",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        ("ASCVD_LDL_CONTROL", "ASCVD LDL达标管理", "OUTCOME", "CHD", "ROLLING",
         '{"interval_days":180}',
         '[{"field":"diagnosis","op":"contains","value":"CHD"}]',
         '{"conditions":[{"type":"THRESHOLD_MET","profile":"ASCVD_LDL_TARGET"}]}',
         '{}', 1.5, "ASCVD_LDL_STANDARD",
         "CORE", "STRUCTURED_ONLY", 180, "BUNDLE_CHD_CORE",
         "ELIGIBILITY_FALLBACK", False, True, False,
         '{"metric":"ldl_c","op":"gte","value":1.8}'),

        ("ASCVD_STATIN_THERAPY", "ASCVD他汀治疗", "PROCESS", "CHD", "ROLLING",
         '{"interval_days":90}',
         '[{"field":"diagnosis","op":"contains","value":"CHD"}]',
         '{"conditions":[{"type":"MED_RECORD_EXISTS","field":"statin_record"}]}',
         '{}', 1.2, None,
         "CORE", "STRUCTURED_ONLY", None, "BUNDLE_CHD_CORE",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        ("ASCVD_ANTIPLATELET_REVIEW", "ASCVD抗血小板复核", "PROCESS", "CHD", "ROLLING",
         '{"interval_days":180}',
         '[{"field":"diagnosis","op":"contains","value":"CHD"}]',
         '{"conditions":[{"type":"MED_RECORD_EXISTS","field":"antiplatelet_record"}]}',
         '{}', 1.0, None,
         "CORE", "STRUCTURED_ONLY", None, "BUNDLE_CHD_CORE",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        # ── HF x 3 ──
        ("HF_ANNUAL_REVIEW", "心衰年度复查", "PROCESS", "HF", "CALENDAR",
         '{"period":"YEAR","interval_days":365}',
         '[{"field":"diagnosis","op":"contains","value":"HF"}]',
         '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"hf_review_record","within_days":365}]}',
         '{}', 1.0, None,
         "IMPORTANT", "STRUCTURED_OR_VERIFIED_DOC", 365, "BUNDLE_HF_CORE",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        ("HF_RASI_REVIEW", "心衰RASI用药复核", "PROCESS", "HF", "ROLLING",
         '{"interval_days":180}',
         '[{"field":"diagnosis","op":"contains","value":"HF"}]',
         '{"conditions":[{"type":"MED_RECORD_EXISTS","field":"rasi_record"}]}',
         '{}', 1.2, None,
         "CORE", "STRUCTURED_ONLY", None, "BUNDLE_HF_CORE",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        ("HF_BB_REVIEW", "心衰BB用药复核", "PROCESS", "HF", "ROLLING",
         '{"interval_days":180}',
         '[{"field":"diagnosis","op":"contains","value":"HF"}]',
         '{"conditions":[{"type":"MED_RECORD_EXISTS","field":"bb_record"}]}',
         '{}', 1.2, None,
         "CORE", "STRUCTURED_ONLY", None, "BUNDLE_HF_CORE",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        # ── AF x 2 ──
        ("AF_ANNUAL_REVIEW", "房颤年度复查", "PROCESS", "AF", "CALENDAR",
         '{"period":"YEAR","interval_days":365}',
         '[{"field":"diagnosis","op":"contains","value":"AF"}]',
         '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"af_review_record","within_days":365}]}',
         '{}', 1.0, None,
         "IMPORTANT", "STRUCTURED_OR_VERIFIED_DOC", 365, "BUNDLE_AF_CORE",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        ("AF_ANTICOAG_REVIEW", "房颤抗凝策略复核", "PROCESS", "AF", "ROLLING",
         '{"interval_days":180}',
         '[{"field":"diagnosis","op":"contains","value":"AF"}]',
         '{"conditions":[{"type":"MED_RECORD_EXISTS","field":"anticoag_record"}]}',
         '{}', 1.2, None,
         "CORE", "STRUCTURED_ONLY", None, "BUNDLE_AF_CORE",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        # ── CKD x 3 ──
        ("CKD_ANNUAL_REVIEW", "CKD年度复查", "PROCESS", "CKD", "CALENDAR",
         '{"period":"YEAR","interval_days":365}',
         '[{"field":"diagnosis","op":"contains","value":"CKD"}]',
         '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"ckd_review_record","within_days":365}]}',
         '{}', 1.0, None,
         "IMPORTANT", "STRUCTURED_OR_VERIFIED_DOC", 365, "BUNDLE_CKD_CORE",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        ("CKD_EGFR_ANNUAL", "CKD年度eGFR检测", "SCREENING", "CKD", "CALENDAR",
         '{"period":"YEAR","interval_days":365}',
         '[{"field":"diagnosis","op":"contains","value":"CKD"}]',
         '{"conditions":[{"type":"LAB_RESULT_EXISTS","field":"eGFR","within_days":365}]}',
         '{}', 1.0, None,
         "CORE", "STRUCTURED_ONLY", 365, "BUNDLE_CKD_CORE",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        ("CKD_ALBUMINURIA_ANNUAL", "CKD年度白蛋白尿检测", "SCREENING", "CKD", "CALENDAR",
         '{"period":"YEAR","interval_days":365}',
         '[{"field":"diagnosis","op":"contains","value":"CKD"}]',
         '{"conditions":[{"type":"LAB_RESULT_EXISTS","field":"uacr","within_days":365}]}',
         '{}', 1.0, None,
         "CORE", "STRUCTURED_ONLY", 365, "BUNDLE_CKD_CORE",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        # ── COPD x 3 ──
        ("COPD_ANNUAL_REVIEW", "COPD年度复查", "PROCESS", "COPD", "CALENDAR",
         '{"period":"YEAR","interval_days":365}',
         '[{"field":"diagnosis","op":"contains","value":"COPD"}]',
         '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"copd_review_record","within_days":365}]}',
         '{}', 1.0, None,
         "IMPORTANT", "STRUCTURED_OR_VERIFIED_DOC", 365, "BUNDLE_COPD_CORE",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        ("COPD_SPIROMETRY_2Y", "COPD肺功能检测(2年)", "SCREENING", "COPD", "CALENDAR",
         '{"period":"YEAR","interval_days":730}',
         '[{"field":"diagnosis","op":"contains","value":"COPD"}]',
         '{"conditions":[{"type":"LAB_RESULT_EXISTS","field":"spirometry","within_days":730}]}',
         '{}', 1.0, None,
         "IMPORTANT", "STRUCTURED_ONLY", 730, "BUNDLE_COPD_CORE",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        ("COPD_INHALER_ADHERENCE", "COPD吸入剂依从性", "PROCESS", "COPD", "ROLLING",
         '{"interval_days":90}',
         '[{"field":"diagnosis","op":"contains","value":"COPD"}]',
         '{"conditions":[{"type":"PDC_THRESHOLD_MET","field":"copd_inhaler_pdc","op":"gte","value":80}]}',
         '{}', 0.8, None,
         "IMPORTANT", "STRUCTURED_ONLY", None, "BUNDLE_COPD_CORE",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        # ── ASTHMA x 1 ──
        ("ASTHMA_ANNUAL_REVIEW", "哮喘年度复查", "PROCESS", "ASTHMA", "CALENDAR",
         '{"period":"YEAR","interval_days":365}',
         '[{"field":"diagnosis","op":"contains","value":"ASTHMA"}]',
         '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"asthma_review_record","within_days":365}]}',
         '{}', 1.0, None,
         "IMPORTANT", "STRUCTURED_OR_VERIFIED_DOC", 365, "BUNDLE_ASTHMA_CORE",
         "ELIGIBILITY_FALLBACK", False, True, False, None),

        # ── EVENT-TRIGGERED x 8 (Phase C Batch 1B) ──
        ("POST_ACS_CARDIAC_REHAB", "ACS后心脏康复转介", "PROCESS", "CHD", "EVENT_TRIGGERED",
         '{"triggerEvent":"ACS_DISCHARGE","eventFilter":{"visit_type":["inpatient"],"icd_prefix":["I20","I21","I22","I23","I24","I25"]},"lookback_days":365,"delay_days":14,"interval_days":14}',
         '[{"field":"diagnosis","op":"contains","value":"CHD"}]',
         '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"cardiac_rehab_referral","within_days":30}]}',
         '{}', 1.5, None,
         "CORE", "STRUCTURED_OR_VERIFIED_DOC", 30, "BUNDLE_CHD_CORE",
         "EVENT_SCAN", False, True, False, None),

        ("POST_ACS_LIPID_RECHECK_4_8W", "ACS后血脂复查(4-8周)", "SCREENING", "CHD", "EVENT_TRIGGERED",
         '{"triggerEvent":"ACS_DISCHARGE","eventFilter":{"visit_type":["inpatient"],"icd_prefix":["I20","I21","I22","I23","I24","I25"]},"lookback_days":365,"delay_days":28,"interval_days":56}',
         '[{"field":"diagnosis","op":"contains","value":"CHD"}]',
         '{"conditions":[{"type":"LAB_RESULT_EXISTS","field":"lipid_panel","within_days":56}]}',
         '{}', 1.2, None,
         "CORE", "STRUCTURED_ONLY", 56, "BUNDLE_CHD_CORE",
         "EVENT_SCAN", False, True, False, None),

        ("HF_POST_DISCHARGE_30D", "HF出院30天随访", "PROCESS", "HF", "EVENT_TRIGGERED",
         '{"triggerEvent":"HF_DISCHARGE","eventFilter":{"visit_type":["inpatient"],"icd_prefix":["I50"]},"lookback_days":365,"delay_days":30,"interval_days":30}',
         '[{"field":"diagnosis","op":"contains","value":"HF"}]',
         '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"hf_discharge_followup","within_days":30}]}',
         '{}', 1.5, None,
         "CORE", "STRUCTURED_OR_VERIFIED_DOC", 30, "BUNDLE_HF_CORE",
         "EVENT_SCAN", False, True, False, None),

        ("AF_POST_EVENT_FOLLOWUP", "AF急性事件后随访", "PROCESS", "AF", "EVENT_TRIGGERED",
         '{"triggerEvent":"AF_ACUTE_EVENT","eventFilter":{"visit_type":["emergency","inpatient"],"icd_prefix":["I48"]},"lookback_days":365,"delay_days":14,"interval_days":14}',
         '[{"field":"diagnosis","op":"contains","value":"AF"}]',
         '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"af_event_followup","within_days":30}]}',
         '{}', 1.0, None,
         "IMPORTANT", "STRUCTURED_OR_VERIFIED_DOC", 30, "BUNDLE_AF_CORE",
         "EVENT_SCAN", False, True, False, None),

        ("CREATININE_ABNORMAL_REPEAT", "CKD肌酐异常复检", "SCREENING", "CKD", "EVENT_TRIGGERED",
         '{"triggerEvent":"ABNORMAL_LAB","eventFilter":{"visit_type":["lab_result"],"icd_prefix":["R79.0"],"lab_threshold":{"field":"creatinine","op":"gt","value":1.5}},"lookback_days":90,"delay_days":14,"interval_days":14}',
         '[{"field":"diagnosis","op":"contains","value":"CKD"}]',
         '{"conditions":[{"type":"LAB_RESULT_EXISTS","field":"creatinine","within_days":14}]}',
         '{}', 1.0, None,
         "IMPORTANT", "STRUCTURED_ONLY", 14, "BUNDLE_CKD_CORE",
         "EVENT_SCAN", False, True, False, None),

        ("HYPERKALEMIA_72H_ACTION", "CKD高钾紧急处置", "PROCESS", "CKD", "EVENT_TRIGGERED",
         '{"triggerEvent":"CRITICAL_LAB","eventFilter":{"visit_type":["lab_result"],"icd_prefix":["E87.5"],"lab_threshold":{"field":"potassium","op":"gt","value":5.5}},"lookback_days":30,"delay_days":3,"interval_days":3}',
         '[{"field":"diagnosis","op":"contains","value":"CKD"}]',
         '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"hyperkalemia_action_record","within_days":3}]}',
         '{}', 1.5, None,
         "CORE", "STRUCTURED_ONLY", 3, "BUNDLE_CKD_CORE",
         "EVENT_SCAN", False, True, False, None),

        ("COPD_POST_EXAC_FOLLOWUP", "COPD急性加重后随访", "PROCESS", "COPD", "EVENT_TRIGGERED",
         '{"triggerEvent":"COPD_EXACERBATION","eventFilter":{"visit_type":["emergency","inpatient"],"icd_prefix":["J44"]},"lookback_days":365,"delay_days":14,"interval_days":14}',
         '[{"field":"diagnosis","op":"contains","value":"COPD"}]',
         '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"copd_exac_followup","within_days":30}]}',
         '{}', 1.5, None,
         "CORE", "STRUCTURED_OR_VERIFIED_DOC", 30, "BUNDLE_COPD_CORE",
         "EVENT_SCAN", False, True, False, None),

        ("ASTHMA_POST_ED_FOLLOWUP", "ASTHMA急诊后随访", "PROCESS", "ASTHMA", "EVENT_TRIGGERED",
         '{"triggerEvent":"ASTHMA_ER","eventFilter":{"visit_type":["emergency"],"icd_prefix":["J45","J46"]},"lookback_days":365,"delay_days":14,"interval_days":14}',
         '[{"field":"diagnosis","op":"contains","value":"ASTHMA"}]',
         '{"conditions":[{"type":"FORM_FIELD_PRESENT","field":"asthma_ed_followup","within_days":30}]}',
         '{}', 1.2, None,
         "CORE", "STRUCTURED_OR_VERIFIED_DOC", 30, "BUNDLE_ASTHMA_CORE",
         "EVENT_SCAN", False, True, False, None),
    ]

    # V45: waiver_allowed = TRUE for these lifestyle/education rules
    WAIVER_ALLOWED_CODES = {
        'HTN_LIFESTYLE', 'HTN_DIET_ASSESS', 'DM_EXERCISE',
        'DM_FOOT_EXAM', 'DM_EYE_EXAM', 'DM_EDU',
    }

    sqls = ["DELETE FROM care_gap_defs"]
    for d in defs:
        gap_code, gap_name, gap_type, disease_cat, sched_mode = d[:5]
        sched_json, elig_json, close_json, auto_json = d[5], d[6], d[7], d[8]
        kpi, profile = d[9], d[10]
        gap_tier, evidence_mode, evid_days, bundle_code = d[11], d[12], d[13], d[14]
        trigger_mode, orch_only, in_denom, deprecated = d[15], d[16], d[17], d[18]
        trigger_cond_json = d[19]
        waiver_allowed = gap_code in WAIVER_ALLOWED_CODES

        # SQL value formatting
        profile_sql = f"'{profile}'" if profile else "NULL"
        evid_days_sql = str(evid_days) if evid_days is not None else "NULL"
        bundle_sql = f"'{bundle_code}'" if bundle_code else "NULL"
        trigger_cond_sql = f"'{trigger_cond_json}'" if trigger_cond_json else "NULL"

        # Escape single quotes in JSON strings
        sched_json_esc = sched_json.replace("'", "''")
        elig_json_esc = elig_json.replace("'", "''")
        close_json_esc = close_json.replace("'", "''")
        auto_json_esc = auto_json.replace("'", "''")

        sqls.append(
            f"INSERT INTO care_gap_defs ({cols}) VALUES ("
            f"'{gap_code}', '{gap_name}', '{gap_type}', '{disease_cat}', '{sched_mode}', "
            f"'{sched_json_esc}', '{elig_json_esc}', '{close_json_esc}', '{auto_json_esc}', "
            f"{kpi}, {profile_sql}, TRUE, 1, "
            f"'{gap_tier}', '{evidence_mode}', {evid_days_sql}, {bundle_sql}, "
            f"'{trigger_mode}', {'TRUE' if orch_only else 'FALSE'}, "
            f"{'TRUE' if in_denom else 'FALSE'}, {'TRUE' if deprecated else 'FALSE'}, "
            f"{trigger_cond_sql}, {'TRUE' if waiver_allowed else 'FALSE'})"
        )

    success = execute_sql_batch(token, sqls, dry_run=dry_run)
    if success and not dry_run:
        print(f"  Seeded {len(defs)} gap definitions")
    return success


def seed_cfe_feature_defs(token, dry_run=False):
    """
    Seed cfe_feature_def with 8 DISEASE_IDENTITY + 10 CLINICAL_STATE features.
    CFE Disease Identity Layer — shared foundation for all downstream engines.
    """
    print("\n[SEED-CFE] Seeding 18 cfe_feature_def (Disease Identity + Clinical State)...")

    sqls = ["DELETE FROM cfe_feature_result", "DELETE FROM cfe_feature_def"]

    # 8 DISEASE_IDENTITY features
    cfe_defs = [
        ("HTN_PRESENT", "高血压确诊", "DISEASE_IDENTITY", '{"type":"ICD_PREFIX","icd_prefixes":["I10","I11","I12","I13","I14","I15"]}', "CF-011", "SCHEDULE_ONLY", 365),
        ("DM_PRESENT", "糖尿病确诊", "DISEASE_IDENTITY", '{"type":"ICD_PREFIX","icd_prefixes":["E10","E11","E12","E13","E14"]}', "CF-013", "SCHEDULE_ONLY", 365),
        ("CHD_PRESENT", "冠心病/ASCVD确诊", "DISEASE_IDENTITY", '{"type":"ICD_PREFIX","icd_prefixes":["I20","I21","I22","I23","I24","I25"]}', "CF-016", "SCHEDULE_ONLY", 365),
        ("HF_PRESENT", "心力衰竭确诊", "DISEASE_IDENTITY", '{"type":"ICD_PREFIX","icd_prefixes":["I50"]}', "CF-018", "SCHEDULE_ONLY", 365),
        ("AF_PRESENT", "房颤确诊", "DISEASE_IDENTITY", '{"type":"ICD_PREFIX","icd_prefixes":["I48"]}', None, "SCHEDULE_ONLY", 365),
        ("CKD_PRESENT", "慢性肾脏病确诊", "DISEASE_IDENTITY", '{"type":"ICD_PREFIX","icd_prefixes":["N18"]}', "CF-019", "SCHEDULE_ONLY", 365),
        ("COPD_PRESENT", "COPD确诊", "DISEASE_IDENTITY", '{"type":"ICD_PREFIX","icd_prefixes":["J44"]}', "CF-021", "SCHEDULE_ONLY", 365),
        ("ASTHMA_PRESENT", "哮喘确诊", "DISEASE_IDENTITY", '{"type":"ICD_PREFIX","icd_prefixes":["J45","J46"]}', None, "SCHEDULE_ONLY", 365),
        # 10 CLINICAL_STATE features (V50)
        ("HTN_CONTROLLED", "高血压控制达标", "CLINICAL_STATE",
         '{"type":"BP_THRESHOLD","metric":"blood_pressure","systolic_lt":140,"diastolic_lt":90,"lookback_days":90}',
         "CF-012", "ON_DATA_CHANGE", 30),
        ("HTN_UNCONTROLLED", "高血压未控制", "CLINICAL_STATE",
         '{"type":"BP_THRESHOLD","metric":"blood_pressure","systolic_gte":140,"diastolic_gte":90,"operator":"OR","lookback_days":90}',
         "CF-012", "ON_DATA_CHANGE", 30),
        ("DM_CONTROLLED", "糖尿病控制达标", "CLINICAL_STATE",
         '{"type":"GLUCOSE_PDC_COMPOSITE","metric":"blood_glucose","glucose_lt":7.0,"pdc_gte":0.80,"pdc_icd_prefix":"E1","lookback_days":90}',
         "CF-014", "ON_DATA_CHANGE", 30),
        ("DM_UNCONTROLLED", "糖尿病未控制", "CLINICAL_STATE",
         '{"type":"GLUCOSE_PDC_COMPOSITE","metric":"blood_glucose","glucose_gte":7.0,"pdc_lt":0.80,"pdc_icd_prefix":"E1","operator":"OR","lookback_days":90}',
         "CF-014", "ON_DATA_CHANGE", 30),
        ("CHD_SECONDARY_PREVENTION", "冠心病二级预防达标", "CLINICAL_STATE",
         '{"type":"MED_PDC_VISIT","pdc_gte":0.80,"pdc_icd_prefix":"I2","exclude_visit_icd":["I21","I22"],"exclude_visit_types":["inpatient"],"lookback_months":12}',
         "CF-017", "ON_DATA_CHANGE", 90),
        ("CKD_ON_DIALYSIS", "慢性肾脏病透析中", "CLINICAL_STATE",
         '{"type":"ICD_PREFIX","icd_prefixes":["N18.5","N18.6","Z49"]}',
         "CF-020", "SCHEDULE_ONLY", 365),
        ("COPD_STABLE", "COPD稳定期", "CLINICAL_STATE",
         '{"type":"VISIT_PATTERN_PDC","visit_icd_prefix":"J44","visit_types":["emergency","inpatient"],"max_visits":0,"pdc_gte":0.50,"pdc_icd_prefix":"J44","lookback_months":12}',
         "CF-022", "ON_DATA_CHANGE", 90),
        ("COPD_FREQUENT_EXAC", "COPD频繁急性加重", "CLINICAL_STATE",
         '{"type":"VISIT_PATTERN_PDC","visit_icd_prefix":"J44","visit_types":["emergency","inpatient"],"min_er":2,"min_inpatient":1,"operator":"OR","lookback_months":12}',
         "CF-022", "ON_DATA_CHANGE", 30),
        ("HF_STABLE", "心衰稳定期", "CLINICAL_STATE",
         '{"type":"VISIT_PATTERN_PDC","visit_icd_prefix":"I50","visit_types":["emergency","inpatient"],"max_visits":0,"pdc_gte":0.50,"pdc_icd_prefix":"I50","lookback_months":6}',
         "CF-018", "ON_DATA_CHANGE", 30),
        ("HF_UNSTABLE", "心衰不稳定", "CLINICAL_STATE",
         '{"type":"VISIT_PATTERN_PDC","visit_icd_prefix":"I50","visit_types":["emergency","inpatient"],"min_er":1,"min_inpatient":1,"operator":"OR","lookback_months":6}',
         "CF-018", "ON_DATA_CHANGE", 30),
    ]

    for code, name, role, eval_json, rule_ref, trigger, days in cfe_defs:
        eval_esc = eval_json.replace("'", "''")
        ref_sql = f"'{rule_ref}'" if rule_ref else "NULL"
        scope = '[\"PATHWAY\"]' if role == "CLINICAL_STATE" else '[\"ALL\"]'
        sqls.append(
            f"INSERT INTO cfe_feature_def "
            f"(feature_code, feature_name, feature_tier, semantic_role, value_type, "
            f"evaluation_json, cfe_rule_ref, consumer_scope_json, review_trigger_policy, "
            f"review_days, enabled) VALUES "
            f"('{code}', '{name}', 'DERIVED', '{role}', 'BOOLEAN', "
            f"'{eval_esc}', {ref_sql}, '{scope}', '{trigger}', {days}, TRUE)"
        )

    success = execute_sql_batch(token, sqls, dry_run=dry_run)
    if success and not dry_run:
        print(f"  Seeded {len(cfe_defs)} CFE feature definitions (8 DISEASE_IDENTITY + 10 CLINICAL_STATE)")
    return success


# ============================================================
# CARE GAP Evaluation API
# ============================================================

def evaluate_persona(token, persona_key):
    """Call POST /admin/caregap/{personaKey}/evaluate."""
    h = _headers(token)
    url = f"{BASE_URL}/admin/caregap/{persona_key}/evaluate"
    try:
        r = requests.post(url, headers=h, timeout=15)
    except requests.ConnectionError:
        return {"error": "Connection refused (backend down?)"}
    except requests.Timeout:
        return {"error": "Request timed out"}

    if r.status_code == 404:
        return {"error": f"Endpoint not found (404): POST {url}"}
    if r.status_code != 200:
        return {"error": f"HTTP {r.status_code}: {r.text[:200]}"}

    try:
        data = r.json()
    except ValueError:
        return {"error": f"Non-JSON response: {r.text[:200]}"}

    if data.get("code") != 200:
        return {"error": f"API error: {data.get('msg', data)}"}

    return data.get("data", {})


# ============================================================
# Comparison
# ============================================================

def compare(actual_result, baseline_entry, verbose=False):
    """Compare actual eligible gaps against baseline. EXACT SET MATCH."""
    if "error" in actual_result:
        return False, f"ERROR: {actual_result['error']}", {
            "status": "ERROR", "error": actual_result["error"],
        }

    actual_gaps = set(actual_result.get("eligible_gaps", []))
    expected_gaps = set(baseline_entry["expected_eligible_gaps"])

    missing = expected_gaps - actual_gaps
    extra = actual_gaps - expected_gaps
    passed = len(missing) == 0 and len(extra) == 0

    parts = []
    parts.append(f"Expected {len(expected_gaps)} gaps, got {len(actual_gaps)}")
    if missing:
        parts.append(f"MISSING: {sorted(missing)}")
    if extra:
        parts.append(f"EXTRA:   {sorted(extra)}")
    if passed:
        parts.append("EXACT MATCH")
    if verbose and actual_gaps:
        parts.append(f"All gaps: {sorted(actual_gaps)}")

    details = "\n  ".join(parts)

    result_dict = {
        "status": "PASS" if passed else "FAIL",
        "expected_count": len(expected_gaps),
        "actual_count": len(actual_gaps),
        "expected_gaps": sorted(expected_gaps),
        "actual_gaps": sorted(actual_gaps),
        "missing": sorted(missing),
        "extra": sorted(extra),
    }

    return passed, details, result_dict


# ============================================================
# Main Harness
# ============================================================

def load_baseline():
    if not os.path.exists(BASELINE_FILE):
        print(f"ERROR: Baseline file not found: {BASELINE_FILE}")
        print("       Run caregap_calculator.py first to generate it.")
        sys.exit(1)
    with open(BASELINE_FILE, "r", encoding="utf-8") as f:
        return json.load(f)


def run_harness(args):
    baseline = load_baseline()

    if args.persona:
        baseline = [b for b in baseline if b["key"] == args.persona]
        if not baseline:
            print(f"ERROR: Persona '{args.persona}' not found in baseline.")
            print("       Available: " + ", ".join(b["key"] for b in load_baseline()))
            sys.exit(1)

    n = len(baseline)
    ts = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    print("=" * 70)
    print(f"BF-03 CARE GAP Harness — Phase C 1A+1B — {ts}")
    print(f"Personas: {n} | Active Rules: 50 (42 static + 8 event) | Mode: {'DRY-RUN' if args.dry_run else 'LIVE'}")
    if args.persona:
        print(f"Filter: {args.persona}")
    print("=" * 70)

    if args.dry_run:
        print("\n[DRY-RUN] Would perform:")
        print("[1/5] Login")
        print("[2/5] Seed clinical data for %d personas" % n)
        persona_map = {p["key"]: p for p in PERSONA_SEED_DATA}
        seed_clinical_data(None, [persona_map[b["key"]] for b in baseline if b["key"] in persona_map],
                           dry_run=True, verbose=args.verbose)
        print("[3/5] Clean care_gap_instances")
        print("[4/5] Evaluate each persona:")
        for b in baseline:
            print(f"  POST /admin/caregap/{b['key']}/evaluate")
            print(f"    Expected: {b['expected_count']} gaps = {b['expected_eligible_gaps']}")
        print("[5/5] Compare and report")
        print(f"\n{'=' * 70}")
        print("DRY-RUN complete.")
        return True

    # Step 1: Login
    print("\n[1/5] Logging in...")
    token = login()
    print("  OK")

    # Step 2: Seed gap definitions + clinical data
    if not args.skip_seed:
        ensure_v47_schema(token)
        seed_gap_defs(token)
        seed_cfe_feature_defs(token)
        seed_pathway_defs(token)
        seed_bf04_clinical_data(token)
        persona_map = {p["key"]: p for p in PERSONA_SEED_DATA}
        personas_to_seed = [persona_map[b["key"]] for b in baseline if b["key"] in persona_map]
        seed_clinical_data(token, personas_to_seed, verbose=args.verbose)
    else:
        print("\n[SEED] Skipping (--skip-seed)")

    # Step 3: Clean gap instances
    clean_gap_instances(token)
    print("  Cleared.")

    # Step 4: Evaluate each persona
    print(f"\n[EVALUATE] Running evaluation for {n} personas...\n")
    results = []
    pass_count = 0
    fail_count = 0

    for b in baseline:
        key = b["key"]
        name = b.get("name", key)

        actual = evaluate_persona(token, key)
        passed, details, result_dict = compare(actual, b, verbose=args.verbose)
        result_dict["key"] = key
        result_dict["name"] = name

        status = "PASS" if passed else "FAIL"
        icon = "+" if passed else "x"

        if passed:
            pass_count += 1
        else:
            fail_count += 1

        print(f"  [{icon}] {key} ({name}): {status}")
        if not passed or args.verbose:
            print(f"      {details.replace(chr(10), chr(10) + '      ')}")

        results.append(result_dict)

    # Step 5: Summary & Report
    total = pass_count + fail_count
    all_green = fail_count == 0

    print(f"\n{'=' * 70}")
    print(f"RESULT: {pass_count}/{total} PASS, {fail_count}/{total} FAIL")
    if all_green:
        print("STATUS: ALL GREEN")
    else:
        print("STATUS: FAILURES DETECTED")
    print(f"{'=' * 70}")

    # Write report
    report = {
        "timestamp": ts,
        "total": total,
        "passed": pass_count,
        "failed": fail_count,
        "all_green": all_green,
        "results": results,
    }
    with open(REPORT_FILE, "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
    print(f"\nReport written to {REPORT_FILE}")

    return all_green


def main():
    parser = argparse.ArgumentParser(description="BF-03 CARE GAP Harness — Phase C 1A+1B")
    parser.add_argument("--dry-run", action="store_true", help="Print plan only")
    parser.add_argument("--persona", type=str, help="Test single persona key")
    parser.add_argument("--skip-seed", action="store_true", help="Skip data seeding")
    parser.add_argument("--verbose", action="store_true", help="Show detailed output")
    args = parser.parse_args()

    success = run_harness(args)
    sys.exit(0 if success else 1)


if __name__ == "__main__":
    main()
