#!/usr/bin/env python3
"""
BF-01 Expanded Persona Generator — 55 personas for boundary testing.

Generates:
  - Backlog/expanded_baselines.json  (harness assertions)
  - Backlog/expanded_data.sql        (H2 seed data for 9 tables)

Usage:
    cd /Users/qq.huang/COPY-practice
    python3 Backlog/expanded_generator.py
"""

import sys, os, json, argparse, random
from datetime import date, timedelta

sys.path.insert(0, os.path.join(os.path.dirname(__file__)))
from h_score_calculator import calc_h, M4_PATHS, M5_ITEMS, CHECK_HILIST, m5_applicable
from p_score_calculator import calc_p, COMMERCIAL

# ============================================================
# Disease Catalog
# ============================================================
DISEASE_DB = {
    'HTN':      {'icd': 'I10',   'name': '高血压',       'cci': 0.5, 'sev': 'mild',     'm_code': 'M03904', 'mandatory': True},
    'DM':       {'icd': 'E11',   'name': '2型糖尿病',    'cci': 1.0, 'sev': 'moderate',  'm_code': 'M01633', 'mandatory': True},
    'DM_COMP':  {'icd': 'E11.7', 'name': '糖尿病伴并发症','cci': 2.0, 'sev': 'severe',   'm_code': 'M01633', 'mandatory': True},
    'CHD':      {'icd': 'I25',   'name': '冠心病',       'cci': 1.0, 'sev': 'moderate',  'm_code': 'M04601', 'mandatory': True},
    'COPD':     {'icd': 'J44',   'name': '慢阻肺',       'cci': 1.0, 'sev': 'moderate',  'm_code': 'M05300', 'mandatory': True},
    'CVD':      {'icd': 'I63',   'name': '脑梗死',       'cci': 1.0, 'sev': 'moderate',  'm_code': 'M04100', 'mandatory': True},
    'CVD_HEMI': {'icd': 'G81',   'name': '偏瘫',         'cci': 2.0, 'sev': 'severe',   'm_code': None,      'mandatory': False},
    'ASTHMA':   {'icd': 'J45',   'name': '哮喘',         'cci': 1.0, 'sev': 'moderate',  'm_code': 'M05300', 'mandatory': True},
    'CANCER_M': {'icd': 'C78',   'name': '转移性肿瘤',   'cci': 6.0, 'sev': 'severe',   'm_code': None,      'mandatory': False},
    'CANCER_S': {'icd': 'C50',   'name': '乳腺癌',       'cci': 2.0, 'sev': 'severe',   'm_code': None,      'mandatory': False},
    'LIVER_S':  {'icd': 'K72.1', 'name': '重症肝病',     'cci': 3.0, 'sev': 'severe',   'm_code': None,      'mandatory': False},
    'RENAL':    {'icd': 'N18',   'name': '慢性肾病',     'cci': 2.0, 'sev': 'severe',   'm_code': None,      'mandatory': False},
    'LEUKEMIA': {'icd': 'C91',   'name': '白血病',       'cci': 2.0, 'sev': 'severe',   'm_code': None,      'mandatory': False},  # PCI=4
    'EPILEPSY': {'icd': 'G40',   'name': '癫痫',         'cci': 1.0, 'sev': 'moderate',  'm_code': None,      'mandatory': False},  # PCI=3
}

# PCI weights for pediatric
PCI_MAP = {
    'LEUKEMIA': 4,  # cancer
    'EPILEPSY': 3,  # neuro
    'ASTHMA':   1,  # resp
}

# CCI item names for calc_h persona format
CCI_NAME_MAP = {
    'HTN': 'HTN_LOW', 'DM': 'DM_NO_COMP', 'DM_COMP': 'DM_WITH_COMP',
    'CHD': 'CHD', 'COPD': 'COPD', 'CVD': 'CVD', 'CVD_HEMI': 'HEMIPLEGIA',
    'CANCER_M': 'CANCER_METASTATIC', 'CANCER_S': 'CANCER_SOLID',
    'LIVER_S': 'LIVER_SEVERE', 'RENAL': 'RENAL', 'ASTHMA': 'COPD',  # asthma grouped with COPD in CCI
}

# Management quality profiles
MGMT_PROFILES = {
    'good': {'pdc': 0.90, 'refill': 4, 'supply': 350, 'check_rate': 1.0, 'm5_rate': 0.8},
    'fair': {'pdc': 0.55, 'refill': 3, 'supply': 200, 'check_rate': 0.5, 'm5_rate': 0.4},
    'poor': {'pdc': 0.10, 'refill': 1, 'supply': 80,  'check_rate': 0.15, 'm5_rate': 0.0},
    'none': {'pdc': 0.00, 'refill': 0, 'supply': 0,   'check_rate': 0.0, 'm5_rate': 0.0},
}

# M4 path code -> disease code mapping for pathway assignment
PATH_DISEASES = {'HTN', 'DM', 'DM_COMP', 'CHD', 'COPD', 'CVD'}
# DM_COMP uses 'DM' path code
PATH_CODE_MAP = {'HTN': 'HTN', 'DM': 'DM', 'DM_COMP': 'DM', 'CHD': 'CHD', 'COPD': 'COPD', 'CVD': 'CVD'}

# Insurance type mappings
INSUTYPE_NAME = {'310': '职工医保', '390': '居民医保', '399': '新农合', '410': '长护险'}

# ============================================================
# 55 Persona Specs
# ============================================================
SPECS = [
    # ── Original 10 (bf01_) ──
    # These are included via the existing h_score_calculator PERSONAS + p_score_calculator PERSONAS.
    # We'll handle them separately to preserve exact baselines.

    # ── Group 1: Age Spectrum Healthy (8) ──
    {'key': 'bf02_age03',  'name': '小宝',   'age': 3,  'gender': 'M', 'insutype': '390', 'cat': 'age_spectrum',
     'diseases': [], 'mu': 800, 'dm': 1.0, 'mgmt': 'good'},
    {'key': 'bf02_age08',  'name': '小花',   'age': 8,  'gender': 'F', 'insutype': '390', 'cat': 'age_spectrum',
     'diseases': [], 'mu': 1000, 'dm': 1.0, 'mgmt': 'good'},
    {'key': 'bf02_age16',  'name': '小杰',   'age': 16, 'gender': 'M', 'insutype': '390', 'cat': 'age_spectrum',
     'diseases': [], 'mu': 900, 'dm': 1.0, 'mgmt': 'good'},
    {'key': 'bf02_age28',  'name': '林女士', 'age': 28, 'gender': 'F', 'insutype': '310', 'cat': 'age_spectrum',
     'diseases': [], 'mu': 1200, 'dm': 1.0, 'mgmt': 'good'},
    {'key': 'bf02_age42',  'name': '张先生', 'age': 42, 'gender': 'M', 'insutype': '310', 'cat': 'age_spectrum',
     'diseases': [], 'mu': 1800, 'dm': 1.0, 'mgmt': 'good'},
    {'key': 'bf02_age58',  'name': '刘女士', 'age': 58, 'gender': 'F', 'insutype': '310', 'cat': 'age_spectrum',
     'diseases': [], 'mu': 2500, 'dm': 1.0, 'mgmt': 'good'},
    {'key': 'bf02_age72',  'name': '何大爷', 'age': 72, 'gender': 'M', 'insutype': '310', 'cat': 'age_spectrum',
     'diseases': [], 'mu': 4000, 'dm': 1.0, 'mgmt': 'good'},
    {'key': 'bf02_age92',  'name': '徐奶奶', 'age': 92, 'gender': 'F', 'insutype': '390', 'cat': 'age_spectrum',
     'diseases': [], 'mu': 8000, 'dm': 1.0, 'mgmt': 'good'},

    # ── Group 2: Single Disease x Management (12) ──
    {'key': 'bf02_htn_g',  'name': '高良管', 'age': 55, 'gender': 'M', 'insutype': '310', 'cat': 'single_disease',
     'diseases': [('HTN', 'L1')], 'mu': 5000, 'dm': 2.0, 'mgmt': 'good'},
    {'key': 'bf02_htn_p',  'name': '高差管', 'age': 55, 'gender': 'M', 'insutype': '310', 'cat': 'single_disease',
     'diseases': [('HTN', 'L1')], 'mu': 5000, 'dm': 2.0, 'mgmt': 'poor'},
    {'key': 'bf02_dm_g',   'name': '糖良管', 'age': 60, 'gender': 'F', 'insutype': '390', 'cat': 'single_disease',
     'diseases': [('DM', 'L1')], 'mu': 8000, 'dm': 2.5, 'mgmt': 'good'},
    {'key': 'bf02_dm_p',   'name': '糖差管', 'age': 60, 'gender': 'F', 'insutype': '390', 'cat': 'single_disease',
     'diseases': [('DM', 'L1')], 'mu': 8000, 'dm': 2.5, 'mgmt': 'poor'},
    {'key': 'bf02_dmc_g',  'name': '糖并良', 'age': 62, 'gender': 'F', 'insutype': '310', 'cat': 'single_disease',
     'diseases': [('DM_COMP', 'L2')], 'mu': 15000, 'dm': 3.0, 'mgmt': 'good'},
    {'key': 'bf02_dmc_p',  'name': '糖并差', 'age': 62, 'gender': 'F', 'insutype': '310', 'cat': 'single_disease',
     'diseases': [('DM_COMP', 'L2')], 'mu': 15000, 'dm': 3.0, 'mgmt': 'poor'},
    {'key': 'bf02_chd_g',  'name': '冠良管', 'age': 58, 'gender': 'M', 'insutype': '310', 'cat': 'single_disease',
     'diseases': [('CHD', 'L1')], 'mu': 12000, 'dm': 3.0, 'mgmt': 'good'},
    {'key': 'bf02_chd_p',  'name': '冠差管', 'age': 58, 'gender': 'M', 'insutype': '310', 'cat': 'single_disease',
     'diseases': [('CHD', 'L1')], 'mu': 12000, 'dm': 3.0, 'mgmt': 'poor'},
    {'key': 'bf02_copd_g', 'name': '肺良管', 'age': 65, 'gender': 'M', 'insutype': '390', 'cat': 'single_disease',
     'diseases': [('COPD', 'L1')], 'mu': 10000, 'dm': 2.5, 'mgmt': 'good'},
    {'key': 'bf02_copd_p', 'name': '肺差管', 'age': 65, 'gender': 'M', 'insutype': '390', 'cat': 'single_disease',
     'diseases': [('COPD', 'L1')], 'mu': 10000, 'dm': 2.5, 'mgmt': 'poor'},
    {'key': 'bf02_asthm_c','name': '喘童',   'age': 8,  'gender': 'M', 'insutype': '390', 'cat': 'single_disease',
     'diseases': [('ASTHMA', None)], 'mu': 1400, 'dm': 1.5, 'mgmt': 'good'},
    {'key': 'bf02_asthm_a','name': '喘成人', 'age': 45, 'gender': 'F', 'insutype': '310', 'cat': 'single_disease',
     'diseases': [('ASTHMA', 'L1')], 'mu': 3000, 'dm': 2.0, 'mgmt': 'fair'},

    # ── Group 3: Multi-Disease Combos (8) ──
    {'key': 'bf02_htn_dm', 'name': '高糖',   'age': 60, 'gender': 'M', 'insutype': '310', 'cat': 'multi_disease',
     'diseases': [('HTN', 'L1'), ('DM', 'L1')], 'mu': 12000, 'dm': 3.0, 'mgmt': 'fair'},
    {'key': 'bf02_htn_chd','name': '高冠',   'age': 62, 'gender': 'M', 'insutype': '310', 'cat': 'multi_disease',
     'diseases': [('HTN', 'L2'), ('CHD', 'L1')], 'mu': 18000, 'dm': 3.5, 'mgmt': 'poor',
     'm2_events': {'er_6m': 1}},
    {'key': 'bf02_dm_chd', 'name': '糖冠',   'age': 58, 'gender': 'F', 'insutype': '390', 'cat': 'multi_disease',
     'diseases': [('DM', 'L1'), ('CHD', 'L1')], 'mu': 15000, 'dm': 3.0, 'mgmt': 'good'},
    {'key': 'bf02_copd_ch','name': '肺冠',   'age': 68, 'gender': 'M', 'insutype': '390', 'cat': 'multi_disease',
     'diseases': [('COPD', 'L2'), ('CHD', 'L2')], 'mu': 25000, 'dm': 4.0, 'mgmt': 'poor',
     'm2_events': {'er_6m': 1}},
    {'key': 'bf02_cvd_htn','name': '脑高',   'age': 70, 'gender': 'M', 'insutype': '310', 'cat': 'multi_disease',
     'diseases': [('CVD', 'L2'), ('HTN', 'L2')], 'mu': 22000, 'dm': 4.0, 'mgmt': 'fair'},
    {'key': 'bf02_triple', 'name': '三病',   'age': 65, 'gender': 'M', 'insutype': '310', 'cat': 'multi_disease',
     'diseases': [('HTN', 'L2'), ('DM', 'L2'), ('CHD', 'L2')], 'mu': 28000, 'dm': 4.5, 'mgmt': 'fair'},
    {'key': 'bf02_quad',   'name': '四病',   'age': 72, 'gender': 'F', 'insutype': '390', 'cat': 'multi_disease',
     'diseases': [('HTN', 'L2'), ('DM_COMP', 'L3'), ('CHD', 'L2'), ('COPD', 'L2')], 'mu': 50000, 'dm': 5.0, 'mgmt': 'poor'},
    {'key': 'bf02_quint',  'name': '五病',   'age': 75, 'gender': 'M', 'insutype': '410', 'cat': 'multi_disease',
     'diseases': [('HTN', 'L3'), ('DM_COMP', 'L3'), ('CHD', 'L2'), ('COPD', 'L2'), ('CVD', 'L3')],
     'mu': 70000, 'dm': 5.0, 'mgmt': 'none', 'ltc': True, 'ltc_level': 'L3'},

    # ── Group 4: Insurance Variations (8) ──
    {'key': 'bf02_ins310', 'name': '职工高', 'age': 55, 'gender': 'M', 'insutype': '310', 'cat': 'insurance',
     'diseases': [('HTN', 'L1')], 'mu': 5000, 'dm': 2.0, 'mgmt': 'good'},
    {'key': 'bf02_ins390', 'name': '居民高', 'age': 55, 'gender': 'M', 'insutype': '390', 'cat': 'insurance',
     'diseases': [('HTN', 'L1')], 'mu': 5000, 'dm': 2.0, 'mgmt': 'good'},
    {'key': 'bf02_ins399', 'name': '农合高', 'age': 55, 'gender': 'M', 'insutype': '399', 'cat': 'insurance',
     'diseases': [('HTN', 'L1')], 'mu': 5000, 'dm': 2.0, 'mgmt': 'good'},
    {'key': 'bf02_ins410', 'name': '长护高', 'age': 55, 'gender': 'M', 'insutype': '410', 'cat': 'insurance',
     'diseases': [('HTN', 'L1')], 'mu': 5000, 'dm': 2.0, 'mgmt': 'good', 'ltc': True, 'ltc_level': 'L1'},
    {'key': 'bf02_ind310', 'name': '职工糖高','age': 60, 'gender': 'F', 'insutype': '310', 'cat': 'insurance',
     'diseases': [('DM', 'L1'), ('HTN', 'L1')], 'mu': 12000, 'dm': 3.0, 'mgmt': 'good'},
    {'key': 'bf02_ind390', 'name': '居民糖高','age': 60, 'gender': 'F', 'insutype': '390', 'cat': 'insurance',
     'diseases': [('DM', 'L1'), ('HTN', 'L1')], 'mu': 12000, 'dm': 3.0, 'mgmt': 'good'},
    {'key': 'bf02_ind399', 'name': '农合糖高','age': 60, 'gender': 'F', 'insutype': '399', 'cat': 'insurance',
     'diseases': [('DM', 'L1'), ('HTN', 'L1')], 'mu': 12000, 'dm': 3.0, 'mgmt': 'good'},
    {'key': 'bf02_ind410', 'name': '长护糖高','age': 60, 'gender': 'F', 'insutype': '410', 'cat': 'insurance',
     'diseases': [('DM', 'L1'), ('HTN', 'L1')], 'mu': 12000, 'dm': 3.0, 'mgmt': 'good', 'ltc': True, 'ltc_level': 'L1'},

    # ── Group 5: Extreme CCI (4) ──
    {'key': 'bf02_cci0',   'name': 'CCI零',  'age': 40, 'gender': 'M', 'insutype': '310', 'cat': 'extreme_cci',
     'diseases': [], 'mu': 1500, 'dm': 1.0, 'mgmt': 'good'},
    {'key': 'bf02_cci1',   'name': 'CCI一',  'age': 50, 'gender': 'M', 'insutype': '310', 'cat': 'extreme_cci',
     'diseases': [('CHD', 'L1')], 'mu': 8000, 'dm': 2.0, 'mgmt': 'good'},
    {'key': 'bf02_cci6',   'name': 'CCI六',  'age': 55, 'gender': 'M', 'insutype': '310', 'cat': 'extreme_cci',
     'diseases': [('CANCER_M', None)], 'mu': 150000, 'dm': 5.0, 'mgmt': 'none'},
    {'key': 'bf02_cci8',   'name': 'CCI八',  'age': 60, 'gender': 'F', 'insutype': '310', 'cat': 'extreme_cci',
     'diseases': [('CANCER_S', None), ('LIVER_S', None), ('DM_COMP', 'L2')],
     'mu': 200000, 'dm': 5.0, 'mgmt': 'poor'},

    # ── Group 6: Zero/Extreme Cost (3) ──
    {'key': 'bf02_zeromu', 'name': '零费用', 'age': 50, 'gender': 'M', 'insutype': '310', 'cat': 'cost_extreme',
     'diseases': [('HTN', 'L1')], 'mu': 500, 'dm': 2.0, 'mgmt': 'none'},
    {'key': 'bf02_lowmu',  'name': '低费用', 'age': 55, 'gender': 'F', 'insutype': '310', 'cat': 'cost_extreme',
     'diseases': [('DM', 'L1')], 'mu': 800, 'dm': 1.5, 'mgmt': 'fair'},
    {'key': 'bf02_highmu', 'name': '高费用', 'age': 70, 'gender': 'M', 'insutype': '390', 'cat': 'cost_extreme',
     'diseases': [('CHD', 'L2'), ('HTN', 'L2')], 'mu': 180000, 'dm': 5.0, 'mgmt': 'poor'},

    # ── Group 7: Pediatric Edge Cases (5) ──
    {'key': 'bf02_infant', 'name': '婴儿',   'age': 1,  'gender': 'M', 'insutype': '390', 'cat': 'pediatric',
     'diseases': [], 'mu': 600, 'dm': 1.0, 'mgmt': 'good'},
    {'key': 'bf02_tod_ast','name': '幼儿喘', 'age': 3,  'gender': 'F', 'insutype': '390', 'cat': 'pediatric',
     'diseases': [('ASTHMA', None)], 'mu': 1200, 'dm': 1.5, 'mgmt': 'good'},
    {'key': 'bf02_ch_canc','name': '儿癌',   'age': 5,  'gender': 'M', 'insutype': '390', 'cat': 'pediatric',
     'diseases': [('LEUKEMIA', None)], 'mu': 100000, 'dm': 5.0, 'mgmt': 'none'},
    {'key': 'bf02_teen_h', 'name': '少年健', 'age': 12, 'gender': 'F', 'insutype': '390', 'cat': 'pediatric',
     'diseases': [], 'mu': 900, 'dm': 1.0, 'mgmt': 'good'},
    {'key': 'bf02_teen_ep','name': '少年癫', 'age': 15, 'gender': 'M', 'insutype': '390', 'cat': 'pediatric',
     'diseases': [('EPILEPSY', None)], 'mu': 5000, 'dm': 2.5, 'mgmt': 'fair'},

    # ── Group 8: Gender-Specific M5 (4) ──
    {'key': 'bf02_f52',    'name': '女52',   'age': 52, 'gender': 'F', 'insutype': '310', 'cat': 'gender_m5',
     'diseases': [], 'mu': 2000, 'dm': 1.0, 'mgmt': 'good'},
    {'key': 'bf02_f64',    'name': '女64',   'age': 64, 'gender': 'F', 'insutype': '310', 'cat': 'gender_m5',
     'diseases': [], 'mu': 3000, 'dm': 1.0, 'mgmt': 'good'},
    {'key': 'bf02_f65',    'name': '女65',   'age': 65, 'gender': 'F', 'insutype': '310', 'cat': 'gender_m5',
     'diseases': [], 'mu': 4000, 'dm': 1.0, 'mgmt': 'good'},
    {'key': 'bf02_m70',    'name': '男70',   'age': 70, 'gender': 'M', 'insutype': '310', 'cat': 'gender_m5',
     'diseases': [], 'mu': 4000, 'dm': 1.0, 'mgmt': 'good'},

    # ── Group 9: Long-Term Care (3) ──
    {'key': 'bf02_ltc_m',  'name': '护轻',   'age': 80, 'gender': 'F', 'insutype': '410', 'cat': 'ltc',
     'diseases': [('HTN', 'L2'), ('DM', 'L2')], 'mu': 25000, 'dm': 3.5, 'mgmt': 'fair',
     'ltc': True, 'ltc_level': 'L2'},
    {'key': 'bf02_ltc_s',  'name': '护重',   'age': 85, 'gender': 'M', 'insutype': '410', 'cat': 'ltc',
     'diseases': [('CVD', 'L3'), ('DM_COMP', 'L3'), ('HTN', 'L3')], 'mu': 60000, 'dm': 5.0, 'mgmt': 'poor',
     'ltc': True, 'ltc_level': 'L3'},
    {'key': 'bf02_ltc_x',  'name': '护极',   'age': 90, 'gender': 'M', 'insutype': '410', 'cat': 'ltc',
     'diseases': [('CVD', 'L3'), ('DM_COMP', 'L3'), ('CHD', 'L2'), ('COPD', 'L2')], 'mu': 100000, 'dm': 5.0, 'mgmt': 'none',
     'ltc': True, 'ltc_level': 'L3'},
]


# ============================================================
# Derivation: spec -> calc_h persona + calc_p persona
# ============================================================

def derive_h_persona(spec):
    """Convert a high-level spec dict into the format expected by calc_h()."""
    age = spec['age']
    gender = spec['gender']
    is_child = age < 18
    mgmt_profile = MGMT_PROFILES[spec['mgmt']]

    # ── CCI / PCI items ──
    cci_items = {}
    pci_items = {}
    for d_spec in spec['diseases']:
        d_code = d_spec[0] if isinstance(d_spec, tuple) else d_spec
        d_info = DISEASE_DB[d_code]
        if is_child:
            pci_val = PCI_MAP.get(d_code, 1)
            pci_items[d_code] = pci_val
        else:
            cci_name = CCI_NAME_MAP.get(d_code, d_code)
            cci_items[cci_name] = d_info['cci']

    # ── M2 events ──
    # Only use explicitly specified m2_events. Do NOT auto-derive, because
    # the SQL generator creates visit records that Java counts, and they must
    # match what the Python calculator expects (empty = no events).
    m2 = dict(spec.get('m2_events', {}))
    # Auto-propagate: 6m events are also 12m events (Java counts visit records
    # in both windows, so Python must too)
    for kind in ('inpt', 'er', 'rescue'):
        k6 = f'{kind}_6m'
        k12 = f'{kind}_12m'
        if k6 in m2 and k12 not in m2:
            m2[k12] = m2[k6]

    # ── M3 diseases (medication adherence) ──
    m3_diseases = []
    for d_spec in spec['diseases']:
        d_code, level = (d_spec[0], d_spec[1]) if isinstance(d_spec, tuple) else (d_spec, None)
        d_info = DISEASE_DB[d_code]
        if d_info['m_code'] is None:
            continue  # no medication for this disease
        if is_child:
            continue  # children don't get M3
        m3_diseases.append({
            'm_code': d_info['m_code'],
            'name': d_info['name'],
            'cci_w': d_info['cci'],
            'pdc': mgmt_profile['pdc'],
            'refill_count': mgmt_profile['refill'],
            'supply_days': mgmt_profile['supply'],
        })

    # ── M4 paths (exam adherence) ──
    m4_paths = []
    for d_spec in spec['diseases']:
        d_code, level = (d_spec[0], d_spec[1]) if isinstance(d_spec, tuple) else (d_spec, None)
        if is_child or level is None:
            continue
        path_code = PATH_CODE_MAP.get(d_code)
        if path_code is None or path_code not in M4_PATHS:
            continue
        if level not in M4_PATHS[path_code]:
            continue
        d_info = DISEASE_DB[d_code]
        requirements = M4_PATHS[path_code][level]
        # Derive checks_done from management quality
        checks_done = {}
        check_rate = mgmt_profile['check_rate']
        sorted_checks = sorted(requirements.items())
        n_total = len(sorted_checks)
        n_completed = round(n_total * check_rate)
        for i, (check_name, req_count) in enumerate(sorted_checks):
            if i < n_completed:
                checks_done[check_name] = req_count  # fully met
            else:
                checks_done[check_name] = 0  # not done

        m4_paths.append({
            'path_code': path_code,
            'level': level,
            'cci_w': d_info['cci'],
            'checks_done': checks_done,
        })

    # ── M5 done ──
    m5_done = []
    m5_rate = mgmt_profile['m5_rate']
    applicable_items = []
    for sid, sname, _, _, _, _ in M5_ITEMS:
        if is_child and sid not in ('M5-01', 'M5-10'):
            continue
        if m5_applicable(sid, age, gender):
            applicable_items.append(sid)
    n_m5_done = round(len(applicable_items) * m5_rate)
    m5_done = applicable_items[:n_m5_done]

    return {
        'name': spec['name'], 'age': age, 'gender': gender,
        'insutype': spec['insutype'],
        'track': '慢病管理' if spec['diseases'] else '健康人群',
        'cci_items': cci_items,
        'pci_items': pci_items,
        'm2_events': m2,
        'm3_diseases': m3_diseases,
        'm4_paths': m4_paths,
        'm5_done': m5_done,
    }


def derive_p_persona(spec):
    """Convert a high-level spec dict into the format expected by calc_p()."""
    commercial = None
    cn = spec.get('commercial_name')
    if cn and cn in COMMERCIAL:
        commercial = COMMERCIAL[cn]
    return {
        'name': spec['name'], 'age': spec['age'], 'gender': spec['gender'],
        'insutype': spec['insutype'],
        'track': '慢病管理' if spec['diseases'] else '健康人群',
        'mu': spec['mu'],
        'disease_mult': spec['dm'],
        'commercial_name': cn,
        'commercial_plan': commercial,
    }


# ============================================================
# SQL Generation
# ============================================================

REF_DATE = date(2026, 1, 15)  # reference date for age calculation

def birth_date(age):
    """Generate a birth date that produces the target age as of 2026-03-31."""
    return date(2026 - age, 1, 15)  # January 15, safe for all months


def gen_sql(specs_with_baselines):
    """Generate complete SQL for all personas."""
    lines = ["-- BF-01 Expanded Seed Data (auto-generated by expanded_generator.py)", ""]
    seq = 2001

    # Collect per-table rows
    hp_rows = []
    cd_rows = []
    mvr_rows = []
    ais_rows = []
    per_rows = []  # physical_exam_reports
    mr_rows = []   # medication_records
    cc_rows = []   # clinical_checks
    sr_rows = []   # screening_records

    for spec, h_score, p_score, h_persona in specs_with_baselines:
        key = spec['key']
        age = spec['age']
        gender = spec['gender']
        insutype = spec['insutype']
        bd = birth_date(age)
        gender_cn = '男' if gender == 'M' else '女'
        ins_name = INSUTYPE_NAME.get(insutype, '居民医保')
        ins_id = f"SH{insutype}{bd.strftime('%Y%m%d')}{seq:04d}"
        phone = f"138000{seq:05d}"
        is_ltc = spec.get('ltc', False)
        ltc_level = spec.get('ltc_level')
        is_chronic = len(spec['diseases']) > 0

        hp_rows.append(
            f"('{key}', '{spec['name']}', '{bd}', '{gender_cn}', '{ins_name}', "
            f"'{ins_id}', '{phone}', 'self', {'true' if is_ltc else 'false'}, "
            f"{'null' if ltc_level is None else repr(ltc_level)}, {'true' if is_chronic else 'false'})"
        )

        # chronic_diseases
        for d_spec in spec['diseases']:
            d_code = d_spec[0] if isinstance(d_spec, tuple) else d_spec
            d_info = DISEASE_DB[d_code]
            cd_rows.append(f"('{key}', '{d_info['name']}', '{d_info['icd']}', '{d_info['sev']}')")

        # medical_visit_records (derive from m2_events)
        # IMPORTANT: *_6m events are a subset of *_12m events. The SQL generates
        # recent (6m-window) visits and older (12m-only) visits separately to avoid
        # double-counting. E.g., er_6m=1 + er_12m=1 means 1 total ER visit (in 6m).
        m2 = h_persona.get('m2_events', {}) if isinstance(h_persona, dict) else {}
        if isinstance(m2, dict):
            # inpatient: recent (within 6m)
            for i in range(m2.get('inpt_6m', 0)):
                mvr_rows.append(f"('{key}', '2026-02-{10+i:02d}', '上海仁济医院', 'inpatient', 35000.00, 22000.00, 5000.00, 8000.00)")
            # inpatient: older (6m-12m only, excluding those already in 6m)
            inpt_older = max(0, m2.get('inpt_12m', 0) - m2.get('inpt_6m', 0))
            for i in range(inpt_older):
                mvr_rows.append(f"('{key}', '2025-06-{10+i:02d}', '上海中山医院', 'inpatient', 30000.00, 18000.00, 5000.00, 7000.00)")
            # ER: recent (within 6m)
            for i in range(m2.get('er_6m', 0)):
                mvr_rows.append(f"('{key}', '2026-01-{10+i:02d}', '上海中山医院', 'emergency', 5000.00, 3000.00, 500.00, 1500.00)")
            # ER: older (6m-12m only)
            er_older = max(0, m2.get('er_12m', 0) - m2.get('er_6m', 0))
            for i in range(er_older):
                mvr_rows.append(f"('{key}', '2025-07-{10+i:02d}', '上海仁济医院', 'emergency', 4000.00, 2500.00, 500.00, 1000.00)")

        # annual_insurance_stats
        mu = spec['mu']
        dm = spec['dm']
        has_htn = any((d[0] if isinstance(d, tuple) else d) == 'HTN' for d in spec['diseases'])
        has_dm = any((d[0] if isinstance(d, tuple) else d) in ('DM', 'DM_COMP') for d in spec['diseases'])
        has_cad = any((d[0] if isinstance(d, tuple) else d) == 'CHD' for d in spec['diseases'])
        # approximate op/ip split
        ip_count = m2.get('inpt_6m', 0) + m2.get('inpt_12m', 0) if isinstance(m2, dict) else 0
        if ip_count > 0:
            op_cost = int(mu * 0.3)
            ip_cost = mu - op_cost
        else:
            op_cost = mu
            ip_cost = 0
        ais_rows.append(
            f"('{key}', 2025, {max(1, len(spec['diseases'])*3)}, {op_cost}, {ip_count}, {ip_cost}, "
            f"{int(op_cost*0.3)}, {int(ip_cost*0.25)}, 0, "
            f"{int(op_cost*0.3 + ip_cost*0.25)}, {min(int(op_cost*0.3 + ip_cost*0.25), 35000)}, "
            f"{max(0, int(op_cost*0.3 + ip_cost*0.25) - 35000)}, "
            f"{'true' if has_htn else 'false'}, {'true' if has_dm else 'false'}, {'true' if has_cad else 'false'}, "
            f"{float(mu)}, {float(dm)})"
        )

        # medication_records
        m3_diseases = h_persona.get('m3_diseases', []) if isinstance(h_persona, dict) else []
        if isinstance(m3_diseases, list):
            for md in m3_diseases:
                # Find corresponding disease ICD from spec
                d_code_for_icd = None
                for d_spec in spec['diseases']:
                    dc = d_spec[0] if isinstance(d_spec, tuple) else d_spec
                    if DISEASE_DB[dc].get('m_code') == md['m_code']:
                        d_code_for_icd = dc
                        break
                icd = DISEASE_DB[d_code_for_icd]['icd'] if d_code_for_icd else 'I10'
                # Apply Python's sufficiency check (v1.6 line 461-463):
                # mandatory drug with refill<2 or supply<91 → PDC_eff=0
                is_mand = md['m_code'] in ('M03904', 'M01633', 'M04601', 'M05300', 'M04100')  # MANDATORY_MED
                sufficient = md['refill_count'] >= 2 and md['supply_days'] >= 91
                pdc_eff = 0.0 if (is_mand and not sufficient) else md['pdc']
                mr_rows.append(f"('{key}', '{icd}', '{md['name']}', {pdc_eff:.3f}, true)")

        # clinical_checks
        m4_paths = h_persona.get('m4_paths', []) if isinstance(h_persona, dict) else []
        if isinstance(m4_paths, list):
            for path in m4_paths:
                path_code = path['path_code']
                level = path['level']
                disease_path = f"{path_code}_{level}"
                checks_done = path['checks_done']
                requirements = M4_PATHS.get(path_code, {}).get(level, {})
                for check_name, req_count in requirements.items():
                    actual_done = checks_done.get(check_name, 0)
                    for rep in range(max(req_count, 1)):
                        completed = rep < actual_done
                        suffix = f"(第{rep+1}次)" if req_count > 1 and rep > 0 else ""
                        cc_rows.append(
                            f"('{key}', '{disease_path}', '{check_name}', '{check_name}{suffix}', {'true' if completed else 'false'})"
                        )

        # screening_records
        m5_done_set = set(h_persona.get('m5_done', []) if isinstance(h_persona, dict) else [])
        is_child = age < 18
        for sid, sname, _, _, _, _ in M5_ITEMS:
            if is_child and sid not in ('M5-01', 'M5-10'):
                continue
            if m5_applicable(sid, age, gender):
                done = sid in m5_done_set
                sr_rows.append(f"('{key}', '{sid}', '{sname}', {'true' if done else 'false'})")

        seq += 1

    # ── Build SQL ──
    lines.append("-- ── 1. Health Profiles ──")
    lines.append("INSERT INTO health_profiles (persona_key, name, birth_date, gender, insurance_type, insurance_id, phone, relation, is_ltc_eligible, ltc_level, is_chronic_disease) VALUES")
    lines.append(",\n".join(hp_rows) + ";")
    lines.append("")

    if cd_rows:
        lines.append("-- ── 2. Chronic Diseases ──")
        lines.append("INSERT INTO chronic_diseases (persona_key, disease_name, icd_code, severity) VALUES")
        lines.append(",\n".join(cd_rows) + ";")
        lines.append("")

    if mvr_rows:
        lines.append("-- ── 3. Medical Visit Records ──")
        lines.append("INSERT INTO medical_visit_records (persona_key, visit_date, hospital_name, visit_type, total_cost, pool_paid, account_paid, cash_paid) VALUES")
        lines.append(",\n".join(mvr_rows) + ";")
        lines.append("")

    lines.append("-- ── 4. Annual Insurance Stats ──")
    lines.append("INSERT INTO annual_insurance_stats (persona_key, stat_year, op_visits, op_total_cost, admissions, ip_total_cost, op_oop, ip_oop, oy_oop, oop_total, oop_within_pi, oop_above_pi, has_htn, has_dm, has_cad, expected_annual_cost, disease_mult) VALUES")
    lines.append(",\n".join(ais_rows) + ";")
    lines.append("")

    if mr_rows:
        lines.append("-- ── 5. Medication Records ──")
        lines.append("INSERT INTO medication_records (persona_key, icd_code, disease_name, pdc_ratio, is_mandatory) VALUES")
        lines.append(",\n".join(mr_rows) + ";")
        lines.append("")

    if cc_rows:
        lines.append("-- ── 6. Clinical Checks ──")
        lines.append("INSERT INTO clinical_checks (persona_key, disease_path, check_code, check_name, is_completed) VALUES")
        lines.append(",\n".join(cc_rows) + ";")
        lines.append("")

    if sr_rows:
        lines.append("-- ── 7. Screening Records ──")
        lines.append("INSERT INTO screening_records (persona_key, item_code, item_name, is_completed) VALUES")
        lines.append(",\n".join(sr_rows) + ";")
        lines.append("")

    return "\n".join(lines)


# ============================================================
# Main
# ============================================================

def main():
    print(f"Generating {len(SPECS)} expanded personas...")

    baselines = []
    results_for_sql = []

    for spec in SPECS:
        # Derive H-score persona and compute
        h_persona = derive_h_persona(spec)
        h_score, h_details = calc_h(h_persona)

        # Derive P-score persona and compute
        p_persona = derive_p_persona(spec)
        p_result = calc_p(p_persona)
        p_score = p_result['无商保']['p_score']

        # Extract module scores from h_details
        # Parse from synthesis line
        h_modules = {}
        for mod_name in ['M1', 'M2', 'M3', 'M4', 'M5']:
            detail_str = h_details.get(mod_name, '')
            # The module score is computed internally; re-derive from the persona
            # Actually, we need to re-extract. Let's compute directly:
        # Re-derive module scores by calling calc_h internals
        # For simplicity, just store h_score and p_score
        baseline = {
            'persona_key': spec['key'],
            'name': spec['name'],
            'age': spec['age'],
            'desc': f"{spec['cat']} | {'|'.join(d[0] if isinstance(d,tuple) else d for d in spec['diseases']) or '健康'} | {spec['mgmt']}",
            'h_baseline': h_score,
            'p_baseline': p_score,
            'category': spec['cat'],
        }
        baselines.append(baseline)
        results_for_sql.append((spec, h_score, p_score, h_persona))

        status = f"H={h_score:>5.1f}  P={p_score:>3d}"
        print(f"  {spec['key']:20s} {spec['name']:6s} {status}  [{spec['cat']}]")

    # Write baselines JSON
    json_path = os.path.join(os.path.dirname(__file__), 'expanded_baselines.json')
    with open(json_path, 'w', encoding='utf-8') as f:
        json.dump(baselines, f, ensure_ascii=False, indent=2)
    print(f"\nBaselines written to {json_path}")

    # Generate SQL
    sql_content = gen_sql(results_for_sql)
    sql_path = os.path.join(os.path.dirname(__file__), 'expanded_data.sql')
    with open(sql_path, 'w', encoding='utf-8') as f:
        f.write(sql_content)
    print(f"SQL written to {sql_path}")

    # Summary
    cats = {}
    for b in baselines:
        c = b['category']
        cats[c] = cats.get(c, 0) + 1
    print(f"\n{'='*50}")
    print(f"Total: {len(baselines)} personas across {len(cats)} categories:")
    for c, n in sorted(cats.items()):
        print(f"  {c}: {n}")
    print(f"\nH-score range: {min(b['h_baseline'] for b in baselines):.1f} - {max(b['h_baseline'] for b in baselines):.1f}")
    print(f"P-score range: {min(b['p_baseline'] for b in baselines)} - {max(b['p_baseline'] for b in baselines)}")


BF06_ARCHETYPES = [
    {
        "type": "healthy",
        "gender": "女",
        "age_range": (28, 64),
        "insurance": "职工医保",
    },
    {
        "type": "single_htn",
        "gender": "男",
        "age_range": (45, 79),
        "insurance": "居民医保",
    },
    {
        "type": "single_dm",
        "gender": "女",
        "age_range": (45, 79),
        "insurance": "居民医保",
    },
    {
        "type": "single_chd",
        "gender": "男",
        "age_range": (52, 82),
        "insurance": "职工医保",
    },
    {
        "type": "single_copd",
        "gender": "男",
        "age_range": (56, 84),
        "insurance": "居民医保",
    },
    {
        "type": "dual_htn_dm",
        "gender": "女",
        "age_range": (52, 82),
        "insurance": "职工医保",
    },
    {
        "type": "dual_htn_copd",
        "gender": "男",
        "age_range": (58, 84),
        "insurance": "居民医保",
    },
    {
        "type": "triple_combo",
        "gender": "男",
        "age_range": (58, 84),
        "insurance": "职工医保",
    },
    {
        "type": "stroke_htn",
        "gender": "男",
        "age_range": (61, 86),
        "insurance": "职工医保",
    },
    {
        "type": "sparse_htn",
        "gender": "女",
        "age_range": (45, 79),
        "insurance": "居民医保",
    },
]

BF06_WEIGHTED_TYPES = [
    "healthy", "healthy",
    "single_htn", "single_htn",
    "single_dm", "single_dm",
    "single_chd",
    "single_copd",
    "dual_htn_dm",
    "dual_htn_copd",
    "triple_combo",
    "stroke_htn",
    "sparse_htn",
]


def q(value):
    return "'" + str(value).replace("'", "''") + "'"


def sql_bool(value):
    return "true" if value else "false"


def bf06_birth_date(age, seed):
    month = (seed % 12) + 1
    day = (seed % 27) + 1
    return date(2026 - age, month, day)


def pick_archetype(archetype_type):
    for archetype in BF06_ARCHETYPES:
        if archetype["type"] == archetype_type:
            return archetype
    raise ValueError(f"Unknown archetype: {archetype_type}")


def build_bf06_expansion_specs(count, prefix):
    rng = random.Random(20260405)
    specs = []
    for idx in range(1, count + 1):
        archetype_type = BF06_WEIGHTED_TYPES[(idx - 1) % len(BF06_WEIGHTED_TYPES)]
        archetype = pick_archetype(archetype_type)
        age = rng.randint(*archetype["age_range"])
        specs.append({
            "persona_key": f"{prefix}{idx:03d}",
            "name": f"BF06扩展{idx:03d}",
            "archetype": archetype_type,
            "gender": archetype["gender"],
            "age": age,
            "insurance_type": archetype["insurance"],
            "insurance_id": f"SHBF06{idx:06d}",
            "phone": f"13906{idx:06d}",
        })
    return specs


def build_bf06_rows(spec):
    idx = int(spec["persona_key"][-3:])
    age = spec["age"]
    birth_date = bf06_birth_date(age, idx)
    gender = spec["gender"]
    archetype = spec["archetype"]
    persona = spec["persona_key"]
    rows = {
        "health_profiles": [
            (
                persona,
                spec["name"],
                str(birth_date),
                gender,
                spec["insurance_type"],
                spec["insurance_id"],
                spec["phone"],
                "self",
                False,
                None,
                archetype != "healthy",
            )
        ],
        "chronic_diseases": [],
        "vital_measurements": [],
        "medication_records": [],
        "medical_visit_records": [],
        "annual_insurance_stats": [],
    }

    bp_high = 138 + (idx % 18)
    bp_low = 88 + (idx % 10)
    glucose = round(7.2 + (idx % 8) * 0.4, 1)
    cholesterol = round(5.4 + (idx % 7) * 0.2, 1)
    spirometry = 68 - (idx % 18)
    visit_day = (idx % 27) + 1
    stat_year = 2025

    if archetype == "healthy":
        return rows

    if archetype in {"single_htn", "dual_htn_dm", "dual_htn_copd", "triple_combo", "stroke_htn", "sparse_htn"}:
        severity = "mild" if archetype == "sparse_htn" else ("severe" if archetype in {"dual_htn_dm", "triple_combo"} else "moderate")
        rows["chronic_diseases"].append((persona, "高血压", "I10", severity, "扩展压测高血压样本", "循环系统"))

    if archetype in {"single_dm", "dual_htn_dm", "triple_combo"}:
        severity = "severe" if archetype in {"dual_htn_dm", "triple_combo"} else "moderate"
        rows["chronic_diseases"].append((persona, "2型糖尿病", "E11", severity, "扩展压测糖尿病样本", "内分泌系统"))

    if archetype in {"single_chd", "triple_combo"}:
        severity = "severe" if archetype == "triple_combo" else "moderate"
        rows["chronic_diseases"].append((persona, "冠心病", "I25", severity, "扩展压测冠心病样本", "循环系统"))

    if archetype in {"single_copd", "dual_htn_copd"}:
        severity = "severe" if archetype == "dual_htn_copd" else "moderate"
        rows["chronic_diseases"].append((persona, "慢阻肺", "J44", severity, "扩展压测COPD样本", "呼吸系统"))

    if archetype == "stroke_htn":
        rows["chronic_diseases"].append((persona, "脑梗死", "I63", "severe", "扩展压测卒中样本", "神经系统"))

    if archetype != "sparse_htn":
        if any(code in {"single_htn", "dual_htn_dm", "dual_htn_copd", "triple_combo", "stroke_htn"} for code in [archetype]):
            rows["vital_measurements"].append((persona, "blood_pressure", bp_high, bp_low, "mmHg", "扩展压测门诊", f"2026-03-{visit_day:02d} 08:30:00"))
            rows["medication_records"].append((persona, "I10", "高血压", round(0.62 + (idx % 20) * 0.01, 3), True))
            rows["medical_visit_records"].append((persona, f"2026-03-{visit_day:02d}", "扩展压测门诊", "outpatient", "I10", 168.0 + idx, 108.0 + idx, 20.0, 40.0))
        if archetype in {"single_dm", "dual_htn_dm", "triple_combo"}:
            rows["vital_measurements"].append((persona, "blood_glucose", glucose, None, "mmol/L", "扩展压测门诊", f"2026-03-{visit_day:02d} 07:40:00"))
            rows["medication_records"].append((persona, "E11", "糖尿病", round(0.58 + (idx % 18) * 0.01, 3), True))
            rows["medical_visit_records"].append((persona, f"2026-03-{visit_day:02d}", "扩展压测门诊", "outpatient", "E11", 228.0 + idx, 148.0 + idx, 30.0, 50.0))
        if archetype in {"single_chd", "triple_combo"}:
            rows["vital_measurements"].append((persona, "cholesterol", cholesterol, None, "mmol/L", "扩展压测门诊", f"2026-03-{visit_day:02d} 07:50:00"))
            rows["medication_records"].append((persona, "I25", "冠心病", round(0.55 + (idx % 17) * 0.01, 3), True))
            rows["medical_visit_records"].append((persona, f"2026-02-{visit_day:02d}", "扩展压测医院", "inpatient" if archetype == "triple_combo" else "outpatient", "I25", 680.0 + idx * 10, 420.0 + idx * 6, 80.0, 120.0))
        if archetype in {"single_copd", "dual_htn_copd"}:
            rows["vital_measurements"].append((persona, "spirometry", spirometry, None, "percent", "呼吸门诊", f"2026-03-{visit_day:02d} 09:10:00"))
            rows["medication_records"].append((persona, "J44", "COPD", round(0.57 + (idx % 16) * 0.01, 3), True))
            visit_type = "inpatient" if archetype == "dual_htn_copd" and idx % 3 == 0 else "outpatient"
            rows["medical_visit_records"].append((persona, f"2026-03-{visit_day:02d}", "呼吸专科", visit_type, "J44", 520.0 + idx * 8, 300.0 + idx * 5, 60.0, 90.0))
        if archetype == "stroke_htn":
            rows["medical_visit_records"].append((persona, f"2026-02-{min(28, visit_day):02d}", "神经专科医院", "inpatient", "I63", 12800.0 + idx * 20, 8400.0 + idx * 12, 600.0, 1800.0))

    if archetype in {"single_htn", "single_dm", "single_chd", "single_copd", "dual_htn_dm", "dual_htn_copd", "triple_combo", "stroke_htn"}:
        rows["annual_insurance_stats"].append((
            persona, stat_year,
            4 + (idx % 8),
            900.0 + idx * 15,
            1 if archetype in {"triple_combo", "stroke_htn"} else 0,
            9800.0 + idx * 25 if archetype in {"triple_combo", "stroke_htn"} else 0.0,
            220.0 + idx * 4,
            1200.0 + idx * 6 if archetype in {"triple_combo", "stroke_htn"} else 0.0,
            0.0,
            220.0 + idx * 4 + (1200.0 + idx * 6 if archetype in {"triple_combo", "stroke_htn"} else 0.0),
            220.0 + idx * 4 + (1200.0 + idx * 6 if archetype in {"triple_combo", "stroke_htn"} else 0.0),
            0.0,
            archetype in {"single_htn", "dual_htn_dm", "dual_htn_copd", "triple_combo", "stroke_htn"},
            archetype in {"single_dm", "dual_htn_dm", "triple_combo"},
            archetype in {"single_chd", "triple_combo"},
            2200.0 + idx * 20,
            1.4 if archetype.startswith("single") else (2.8 if archetype == "triple_combo" else 2.1),
        ))

    return rows


def gen_bf06_sql(specs):
    tables = {
        "health_profiles": [],
        "chronic_diseases": [],
        "vital_measurements": [],
        "medication_records": [],
        "medical_visit_records": [],
        "annual_insurance_stats": [],
    }
    for spec in specs:
        rows = build_bf06_rows(spec)
        for table, values in rows.items():
            tables[table].extend(values)

    lines = [
        "-- BF-06 Phase 3 expanded synthetic personas (auto-generated)",
        "-- Generated by Backlog/expanded_generator.py --count ... --prefix ...",
        "",
    ]

    hp_rows = [
        f"({q(r[0])}, {q(r[1])}, {q(r[2])}, {q(r[3])}, {q(r[4])}, {q(r[5])}, {q(r[6])}, {q(r[7])}, {sql_bool(r[8])}, {'null' if r[9] is None else q(r[9])}, {sql_bool(r[10])})"
        for r in tables["health_profiles"]
    ]
    lines.append("INSERT INTO health_profiles (persona_key, name, birth_date, gender, insurance_type, insurance_id, phone, relation, is_ltc_eligible, ltc_level, is_chronic_disease) VALUES")
    lines.append(",\n".join(hp_rows) + ";")
    lines.append("")

    if tables["chronic_diseases"]:
        cd_rows = [
            f"({q(r[0])}, {q(r[1])}, {q(r[2])}, {q(r[3])}, {q(r[4])}, {q(r[5])})"
            for r in tables["chronic_diseases"]
        ]
        lines.append("INSERT INTO chronic_diseases (persona_key, disease_name, icd_code, severity, description, system_category) VALUES")
        lines.append(",\n".join(cd_rows) + ";")
        lines.append("")

    if tables["vital_measurements"]:
        vital_rows = []
        for r in tables["vital_measurements"]:
            value2 = "null" if r[2] is not None and r[3] is None else ("null" if r[3] is None else str(r[3]))
            vital_rows.append(f"({q(r[0])}, {q(r[1])}, {r[2]}, {value2}, {q(r[4])}, {q(r[5])}, {q(r[6])})")
        lines.append("INSERT INTO vital_measurements (persona_key, metric_type, value1, value2, unit, source, measured_at) VALUES")
        lines.append(",\n".join(vital_rows) + ";")
        lines.append("")

    if tables["medication_records"]:
        med_rows = [
            f"({q(r[0])}, {q(r[1])}, {q(r[2])}, {r[3]}, {sql_bool(r[4])})"
            for r in tables["medication_records"]
        ]
        lines.append("INSERT INTO medication_records (persona_key, icd_code, disease_name, pdc_ratio, is_mandatory) VALUES")
        lines.append(",\n".join(med_rows) + ";")
        lines.append("")

    if tables["medical_visit_records"]:
        visit_rows = [
            f"({q(r[0])}, {q(r[1])}, {q(r[2])}, {q(r[3])}, {q(r[4])}, {r[5]}, {r[6]}, {r[7]}, {r[8]})"
            for r in tables["medical_visit_records"]
        ]
        lines.append("INSERT INTO medical_visit_records (persona_key, visit_date, hospital_name, visit_type, icd_code, total_cost, pool_paid, account_paid, cash_paid) VALUES")
        lines.append(",\n".join(visit_rows) + ";")
        lines.append("")

    if tables["annual_insurance_stats"]:
        annual_rows = [
            f"({q(r[0])}, {r[1]}, {r[2]}, {r[3]}, {r[4]}, {r[5]}, {r[6]}, {r[7]}, {r[8]}, {r[9]}, {r[10]}, {r[11]}, {sql_bool(r[12])}, {sql_bool(r[13])}, {sql_bool(r[14])}, {r[15]}, {r[16]})"
            for r in tables["annual_insurance_stats"]
        ]
        lines.append("INSERT INTO annual_insurance_stats (persona_key, stat_year, op_visits, op_total_cost, admissions, ip_total_cost, op_oop, ip_oop, oy_oop, oop_total, oop_within_pi, oop_above_pi, has_htn, has_dm, has_cad, expected_annual_cost, disease_mult) VALUES")
        lines.append(",\n".join(annual_rows) + ";")
        lines.append("")

    return "\n".join(lines)


def generate_bf06_expansion(count, prefix, output_sql, output_personas):
    specs = build_bf06_expansion_specs(count, prefix)
    sql_content = gen_bf06_sql(specs)
    with open(output_sql, "w", encoding="utf-8") as handle:
        handle.write(sql_content)
    with open(output_personas, "w", encoding="utf-8") as handle:
        json.dump({"personas": [spec["persona_key"] for spec in specs]}, handle, ensure_ascii=False, indent=2)

    type_counts = {}
    for spec in specs:
        type_counts[spec["archetype"]] = type_counts.get(spec["archetype"], 0) + 1

    print(f"Generated {count} BF-06 expansion personas")
    print(f"  SQL:      {output_sql}")
    print(f"  Personas: {output_personas}")
    print("  Archetypes:")
    for archetype, qty in sorted(type_counts.items()):
        print(f"    {archetype:14s} {qty}")


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description="Expanded persona generator")
    parser.add_argument("--count", type=int, help="Generate BF-06 expansion personas")
    parser.add_argument("--prefix", type=str, default="bf06x_", help="Persona key prefix for BF-06 expansion mode")
    parser.add_argument("--output-sql", type=str, default=os.path.join(os.path.dirname(__file__), "..", "backend", "src", "main", "resources", "data_bf06_expanded.sql"))
    parser.add_argument("--output-personas", type=str, default=os.path.join(os.path.dirname(__file__), "bf06_expanded_personas.json"))
    args = parser.parse_args()

    if args.count:
        generate_bf06_expansion(args.count, args.prefix, args.output_sql, args.output_personas)
    else:
        main()
