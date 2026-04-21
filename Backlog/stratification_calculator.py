#!/usr/bin/env python3
"""
BF-02 人群分层精确计算器 — 30人物画像测试集 (五轨架构 v2)
规则依据: backend data.sql audience_tags (33条)
分层规范: frontend/rules/04-population-stratification.md

五轨输出:
  1. main_layer      — L0~L5 互斥仲裁
  2. audience_tags    — child, DEM_SCREEN_65P
  3. disease_program  — V01~V07, K01~K03, R01~R02, etc.
  4. episode_flags    — C02~C06, V04, V05, N01
  5. special_access   — S_rare_disease
"""

import json
from collections import OrderedDict

# ============================================================
# 层级优先级 — L4(acute) > L5(rehab), S removed from main layer
# ============================================================
LAYER_PRIORITY = {'L0': 0, 'L1': 1, 'L2': 2, 'L3': 3, 'L5': 4, 'L4': 5}

# ============================================================
# 五轨分配表 — tag_value → track_name
# 与 data.sql tag_track 列完全一致
# ============================================================
TAG_TRACK = {
    # main_layer (6)
    'L0_healthy': 'main_layer',
    'L1_high_risk': 'main_layer',
    'L2_chronic_stable': 'main_layer',
    'L3_chronic_unstable': 'main_layer',
    'L4_major_disease': 'main_layer',
    'L5_rehab_ltc': 'main_layer',
    # audience (2)
    'child': 'audience',
    'DEM_SCREEN_65P': 'audience',
    # episode (7)
    'C02_cancer_diagnosis': 'episode',
    'C03_cancer_surgery': 'episode',
    'C04_cancer_advanced': 'episode',
    'C06_palliative': 'episode',
    'V04_post_mi': 'episode',
    'V05_stroke_rehab': 'episode',
    'N01_fracture_rehab': 'episode',
    # special_access (1)
    'S_rare_disease': 'special_access',
    # disease_program (everything else)
    'V01_hypertension': 'disease_program',
    'V02_diabetes': 'disease_program',
    'V03_hypertension_dm_complex': 'disease_program',
    'V06_af': 'disease_program',
    'V07_heart_failure': 'disease_program',
    'K01_ckd_early': 'disease_program',
    'K02_ckd_dialysis_prep': 'disease_program',
    'K03_dialysis': 'disease_program',
    'R01_copd': 'disease_program',
    'R02_severe_asthma': 'disease_program',
    'I01_ra': 'disease_program',
    'I02_ibd': 'disease_program',
    'C05_cancer_remission': 'disease_program',
    'N02_fall_risk': 'disease_program',
    'N03_dementia_risk': 'disease_program',
    'N04_ltc_threshold': 'disease_program',
    'disability': 'disease_program',
    'L1_cancer_risk': 'disease_program',
    'L1_metabolic_risk': 'disease_program',
    # Extended tags from 60-tag set (not in data.sql 33, but calculator covers them)
    'V07_heart_failure_severe': 'disease_program',
    'F01_smi_stable': 'disease_program',
    'F02_smi_severe': 'disease_program',
    'R03_lung_cancer_screen': 'disease_program',
    'R04_crc_screen': 'disease_program',
    'R05_gc_screen': 'disease_program',
    'DEM_SUSPECT': 'disease_program',
    'DEM_HIGHCARE': 'disease_program',
    'HF_QUEUE': 'disease_program',
    'HF_HIGH': 'disease_program',
    'HF_NONHIGH': 'disease_program',
    'FX_HIGH': 'disease_program',
    'FX_STABLE': 'disease_program',
    'CKD_QUEUE': 'disease_program',
    'CKD_HIGH': 'disease_program',
    'CKD_NONHIGH': 'disease_program',
    'SMI_QUEUE': 'disease_program',
    'SMI_HIGH': 'disease_program',
    'SMI_STABLE': 'disease_program',
    'LUNG_ABNORMAL': 'disease_program',
    'LUNG_POSTTX': 'disease_program',
    'CRC_POSITIVE': 'disease_program',
    'CRC_POSTTX': 'disease_program',
    'GC_ABNORMAL': 'disease_program',
    'GC_POSTTX': 'disease_program',
}

# The 33 tags present in data.sql (H2 runtime). Harness only compares these.
DATASQL_TAGS = {
    'L0_healthy', 'L1_high_risk', 'L2_chronic_stable', 'L3_chronic_unstable',
    'L4_major_disease', 'L5_rehab_ltc',
    'child', 'DEM_SCREEN_65P',
    'V01_hypertension', 'V02_diabetes', 'V03_hypertension_dm_complex',
    'V06_af', 'V07_heart_failure',
    'K01_ckd_early', 'K02_ckd_dialysis_prep', 'K03_dialysis',
    'R01_copd', 'R02_severe_asthma',
    'I01_ra', 'I02_ibd',
    'C02_cancer_diagnosis', 'C03_cancer_surgery', 'C04_cancer_advanced',
    'C05_cancer_remission', 'C06_palliative',
    'V04_post_mi', 'V05_stroke_rehab', 'N01_fracture_rehab',
    'N02_fall_risk', 'N03_dementia_risk', 'N04_ltc_threshold',
    'disability', 'S_rare_disease',
}

# ============================================================
# 60 个受众标签规则定义 (翻译自 MOCK_AUDIENCE_TAGS)
# 每个标签定义:
#   value, label, layerCode, tagType, match_fn(persona) -> bool
# ============================================================

def _has_icd(persona, target_codes):
    """检查 persona 是否有目标 ICD 码 (通过 icd_codes 列表匹配)

    匹配规则:
    - 精确匹配: 'I10' matches 'I10'
    - 范围匹配: 'E10-E14' matches E10, E11, E12, E13, E14 及其子码
    - 前缀匹配: target 'I10' matches persona 'I10.1' (target是persona的前缀)
    - 反向前缀: persona 'I63' matches target 'I63.0' (persona是target的前缀)
      但: persona 'J45' 不应匹配 target 'J45.5' (需要target是persona的前缀, 不是反过来)
    """
    person_icds = set(persona.get('icd_codes', []))
    for t in target_codes:
        # 支持范围匹配 (如 'E10-E14' → E10, E11, E12, E13, E14)
        if '-' in t and not t.startswith('Z'):
            parts = t.split('-')
            if len(parts) == 2:
                prefix_a, prefix_b = parts
                alpha = ''
                for c in prefix_a:
                    if c.isalpha():
                        alpha += c
                    else:
                        break
                num_a = prefix_a[len(alpha):]
                num_b = prefix_b[len(alpha):] if prefix_b.startswith(alpha) else prefix_b
                try:
                    for n in range(int(float(num_a)), int(float(num_b)) + 1):
                        candidate = f"{alpha}{n:02d}" if len(num_a) == 2 else f"{alpha}{n}"
                        if candidate in person_icds:
                            return True
                        for picd in person_icds:
                            if picd.startswith(candidate):
                                return True
                except ValueError:
                    pass
        else:
            # 精确匹配
            if t in person_icds:
                return True
            # target 是 persona ICD 的前缀 (如 target='I10', persona='I10.1')
            for picd in person_icds:
                if picd.startswith(t + '.') or picd.startswith(t) and len(picd) > len(t) and picd[len(t)] == '.':
                    return True
            # persona ICD 是 target 的前缀 (如 persona='I63', target='I63.0')
            # 这表示 persona 有该大类诊断
            for picd in person_icds:
                if t.startswith(picd + '.') or (t.startswith(picd) and len(t) > len(picd) and t[len(picd)] == '.'):
                    return True
    return False


def _check_pdc(persona, drug_group, threshold):
    """检查 PDC 是否达标 (通过 pdc_records 查)"""
    for rec in persona.get('pdc_records', []):
        if rec.get('drug_group') == drug_group or rec.get('atc_prefix') in (drug_group if isinstance(drug_group, list) else [drug_group]):
            return rec['pdc'] >= threshold / 100.0
    # 也查 m3_diseases
    for d in persona.get('m3_diseases', []):
        return d['pdc'] >= threshold / 100.0 if d.get('pdc') is not None else False
    return False


def _get_pdc_value(persona):
    """获取主要慢病的 PDC 值"""
    for d in persona.get('m3_diseases', []):
        if d.get('pdc') is not None:
            return d['pdc']
    return None


def _get_all_pdc(persona):
    """获取所有慢病 PDC 值"""
    return [d['pdc'] for d in persona.get('m3_diseases', []) if d.get('pdc') is not None]


def _check_age(persona, min_age=None, max_age=None):
    """年龄范围检查"""
    age = persona['age']
    if min_age is not None and age < min_age:
        return False
    if max_age is not None and age > max_age:
        return False
    return True


def _check_lab(persona, lab_name, operator, value=None, value2=None):
    """检验值检查"""
    labs = persona.get('lab_results', {})
    if lab_name not in labs:
        return False
    actual = labs[lab_name]
    if operator == '<':
        return actual < float(value)
    elif operator == '>':
        return actual > float(value)
    elif operator == '<=':
        return actual <= float(value)
    elif operator == '>=':
        return actual >= float(value)
    elif operator == 'BETWEEN':
        return float(value) <= actual <= float(value2)
    elif operator in ('in_range', 'in_normal_range', 'no_progression', 'screened',
                      'monitoring', 'scheduled', 'overdue', 'pending', 'positive',
                      'abnormal', 'suspicious', 'exists', 'post_treatment_monitoring',
                      'no_residual', 'approved', 'impaired', 'high'):
        # 这些需要布尔标记
        return bool(actual)
    return False


def _has_any_lab_abnormal(persona, lab_rules):
    """检查是否有任何一项检验异常 (OR 逻辑)"""
    for rule in lab_rules:
        if _check_lab(persona, rule['name'], rule.get('operator', ''),
                      rule.get('value'), rule.get('value2')):
            return True
    return False


def _has_all_lab(persona, lab_rules):
    """检查是否所有检验都满足 (AND 逻辑)"""
    for rule in lab_rules:
        if not _check_lab(persona, rule['name'], rule.get('operator', ''),
                         rule.get('value'), rule.get('value2')):
            return False
    return True


def _visit_pattern(persona, pattern_key, threshold=None):
    """就诊模式检查"""
    events = persona.get('m2_events', {})
    visits = persona.get('visit_patterns', {})

    if pattern_key == 'no_acute_hospital_6m':
        return events.get('inpt_6m', 0) == 0
    elif pattern_key == 'has_followup_3m':
        return visits.get('followup_3m', 0) > 0
    elif pattern_key == 'er_gte_2_12m':
        return events.get('er_12m', 0) >= 2
    elif pattern_key == 'inpt_gte_1_12m':
        return events.get('inpt_12m', 0) >= 1
    elif pattern_key == 'inpt_gte_2_12m':
        return events.get('inpt_12m', 0) >= 2
    elif pattern_key == 'low_cost_12m':
        return persona.get('annual_cost', 0) < 3000
    elif pattern_key == 'no_chronic_med_30d':
        return not persona.get('m3_diseases', [])
    elif pattern_key == 'inpt_gte_1_6m':
        return events.get('inpt_6m', 0) >= 1
    elif pattern_key == 'er_gte_2_3m':
        return events.get('er_3m', 0) >= 2
    return False


# ============================================================
# 标签匹配函数定义 (每个对应一个 MOCK_AUDIENCE_TAGS 条目)
# ============================================================

def match_tags(persona):
    """对一个 persona 运行全部 60 个标签规则, 返回匹配列表"""
    matched = []
    age = persona['age']
    gender = persona['gender']
    icds = set(persona.get('icd_codes', []))
    events = persona.get('m2_events', {})
    pdcs = {d['name']: d for d in persona.get('m3_diseases', [])}
    labs = persona.get('lab_results', {})
    assessments = persona.get('assessments', {})

    # 辅助: 检查所有慢病 PDC 是否都 >= threshold
    def all_pdc_gte(threshold):
        if not pdcs:
            return False
        return all(d['pdc'] >= threshold for d in pdcs.values() if d.get('pdc') is not None)

    def any_pdc_lt(threshold):
        if not pdcs:
            return False
        return any(d['pdc'] < threshold for d in pdcs.values() if d.get('pdc') is not None)

    def has_icd(codes):
        return _has_icd(persona, codes)

    def pdc_for(disease_name):
        if disease_name in pdcs:
            return pdcs[disease_name].get('pdc', 0)
        return None

    def pdc_sufficient(disease_name):
        """检查取药次数和供药天数是否足够"""
        if disease_name in pdcs:
            d = pdcs[disease_name]
            return d.get('refill_count', 0) >= 2 and d.get('supply_days', 0) >= 91
        return False

    # ── id=1: L0_healthy (L0) ──
    # COMPOSITE: 近12月无慢病ICD (E10-E14/I10-I15/I20-I25/I50/I63-I64/C00-C97/N18/J44)
    # 门诊费用<3000, 无住院, 连续用药<30天
    # 五轨架构: 排除罕见病(special_access)人群
    chronic_icds = ['E10', 'E11', 'E12', 'E13', 'E14',
                    'I10', 'I11', 'I12', 'I13', 'I15',
                    'I20', 'I21', 'I22', 'I23', 'I24', 'I25',
                    'I48',  # 房颤
                    'I50', 'I63', 'I64',
                    'N18', 'J44', 'J45', 'J46',  # 含哮喘
                    'G30', 'F00', 'F01', 'F02', 'F03',  # 痴呆
                    'M05', 'M06',  # 类风湿
                    'K50', 'K51',  # IBD
                    'S72', 'S82',  # 骨折
                    'F20', 'F25', 'F31',  # SMI
                    ]
    # 也检查肿瘤 C00-C97
    has_chronic = has_icd(chronic_icds) or has_icd(['C00-C97'])
    has_hospitalization = events.get('inpt_12m', 0) > 0
    has_chronic_med = bool(persona.get('m3_diseases', []))
    # Pre-check: rare disease ICD (same as id=34 S_rare_disease)
    rare_icds_pre = ['E70', 'E71', 'E72', 'E73', 'E74', 'E75', 'E76',
                     'D55', 'D56', 'D57', 'G11', 'G12', 'G60', 'G71']
    has_rare_disease = has_icd(rare_icds_pre) or has_icd(['Q00-Q99'])
    if not has_chronic and not has_hospitalization and not has_chronic_med and not has_rare_disease:
        matched.append({'id': 1, 'value': 'L0_healthy', 'layer': 'L0', 'tagType': 'LAYER'})

    # ── id=2: child (L0) ──
    # AGE_RANGE: 0-18岁
    if 0 <= age <= 18:
        matched.append({'id': 2, 'value': 'child', 'layer': 'L0', 'tagType': 'DEMOGRAPHIC'})

    # ── id=3: L1_high_risk (L1) ──
    # ICD_OR_LAB: ICD Z82/R73.01/R73.09/E78.0/E78.5/R03.0 OR FPG 6.1-6.9 OR HbA1c 5.7-6.4 OR LDL>=3.4
    l1_icd = has_icd(['Z82', 'R73.01', 'R73.09', 'E78.0', 'E78.5', 'R03.0'])
    l1_lab = False
    if 'FPG' in labs and 6.1 <= labs['FPG'] <= 6.9:
        l1_lab = True
    if 'HbA1c' in labs and 5.7 <= labs['HbA1c'] <= 6.4:
        l1_lab = True
    if 'LDL-C' in labs and labs['LDL-C'] >= 3.4:
        l1_lab = True
    if l1_icd or l1_lab:
        matched.append({'id': 3, 'value': 'L1_high_risk', 'layer': 'L1', 'tagType': 'LAYER'})

    # ── id=4: L1_cancer_risk (L1) ──
    if has_icd(['Z80', 'Z80.0', 'Z80.3', 'Z15.0']):
        matched.append({'id': 4, 'value': 'L1_cancer_risk', 'layer': 'L1', 'tagType': 'DISEASE'})
    elif _has_any_lab_abnormal(persona, [
        {'name': 'CEA', 'operator': '>', 'value': '5'},
        {'name': 'AFP', 'operator': '>', 'value': '20'},
        {'name': 'CA125', 'operator': '>', 'value': '35'},
        {'name': 'PSA', 'operator': '>', 'value': '4'},
    ]):
        matched.append({'id': 4, 'value': 'L1_cancer_risk', 'layer': 'L1', 'tagType': 'DISEASE'})

    # ── id=5: L1_metabolic_risk (L1) ──
    l1m_icd = has_icd(['R73.0', 'E78.0', 'E78.5', 'R03.0', 'E66'])
    l1m_lab = False
    if 'FPG' in labs and 6.1 <= labs['FPG'] <= 6.9:
        l1m_lab = True
    if 'TG' in labs and labs['TG'] > 1.7:
        l1m_lab = True
    if 'SBP' in labs and 130 <= labs['SBP'] <= 139:
        l1m_lab = True
    if l1m_icd or l1m_lab:
        matched.append({'id': 5, 'value': 'L1_metabolic_risk', 'layer': 'L1', 'tagType': 'DISEASE'})

    # ── id=6: L2_chronic_stable (L2) ──
    # ICD_AND_PDC: E10-E14/I10-I15/E78/I48/M05/M06/K50/K51, PDC>=80%, 近6月无急性住院
    l2_icd = has_icd(['E10', 'E11', 'E12', 'E13', 'E14', 'I10', 'I11', 'I12', 'I13', 'I15', 'E78',
                      'I48', 'M05', 'M06', 'K50', 'K51'])
    l2_pdc = all_pdc_gte(0.80)
    l2_no_acute = events.get('inpt_6m', 0) == 0
    if l2_icd and l2_pdc and l2_no_acute:
        matched.append({'id': 6, 'value': 'L2_chronic_stable', 'layer': 'L2', 'tagType': 'LAYER'})

    # ── id=7: V01_hypertension (L2) ──
    # ICD_AND_PDC: I10/I11/I12/I13/I15, 降压药PDC>=80%, 近6月无急性住院
    v01_icd = has_icd(['I10', 'I11', 'I12', 'I13', 'I15'])
    v01_pdc = False
    for d in persona.get('m3_diseases', []):
        if d['name'] == '高血压' and d.get('pdc', 0) >= 0.80:
            v01_pdc = True
            break
    if v01_icd and v01_pdc and events.get('inpt_6m', 0) == 0:
        matched.append({'id': 7, 'value': 'V01_hypertension', 'layer': 'L2', 'tagType': 'DISEASE'})

    # ── id=8: V02_diabetes (L2) ──
    # ICD_AND_PDC: E10/E11/E13/E14, 降糖药PDC>=80%, 近6月无急性并发症住院
    v02_icd = has_icd(['E10', 'E11', 'E13', 'E14'])
    v02_pdc = False
    for d in persona.get('m3_diseases', []):
        if d['name'] == '糖尿病' and d.get('pdc', 0) >= 0.80:
            v02_pdc = True
            break
    if v02_icd and v02_pdc and events.get('inpt_6m', 0) == 0:
        matched.append({'id': 8, 'value': 'V02_diabetes', 'layer': 'L2', 'tagType': 'DISEASE'})

    # ── id=9: V06_af (L2) ── 房颤 (我们的10人中无此病种, 但保留逻辑)
    if has_icd(['I48', 'I48.0', 'I48.1', 'I48.2', 'I48.9']):
        matched.append({'id': 9, 'value': 'V06_af', 'layer': 'L2', 'tagType': 'DISEASE'})

    # ── id=10: I01_ra (L2) ── 类风湿
    if has_icd(['M05', 'M06', 'L40', 'L40.0', 'L40.5']):
        matched.append({'id': 10, 'value': 'I01_ra', 'layer': 'L2', 'tagType': 'DISEASE'})

    # ── id=11: C05_cancer_remission (L2) ──
    if has_icd(['Z08', 'Z08.0', 'Z08.7', 'Z85', 'Z85.0']):
        matched.append({'id': 11, 'value': 'C05_cancer_remission', 'layer': 'L2', 'tagType': 'DISEASE'})

    # ── id=12: L3_chronic_unstable (L3) ──
    # ICD_AND_VISIT_PATTERN: 慢病ICD + (急诊>=2 OR 住院>=1) + (关键检验缺口>=2 OR PDC<80%)
    # 注: 原始规则 I10-I15 + E10-E14 + E78, 扩展加入 I20-I25(冠心病), J44(COPD), I63-I64(CVD)
    l3_icd = has_icd(['I10', 'I11', 'I12', 'I13', 'I15',
                      'I20', 'I21', 'I22', 'I23', 'I24', 'I25',
                      'I48',  # 房颤
                      'I63', 'I64',
                      'E10', 'E11', 'E12', 'E13', 'E14', 'E78',
                      'J44', 'J45', 'J46',  # COPD + 哮喘
                      'I50',
                      'M05', 'M06',  # 类风湿
                      'K50', 'K51',  # IBD
                      'N18'])
    l3_visit = events.get('er_12m', 0) >= 2 or events.get('inpt_12m', 0) >= 1
    l3_poor_control = any_pdc_lt(0.80)
    if l3_icd and (l3_visit or l3_poor_control):
        matched.append({'id': 12, 'value': 'L3_chronic_unstable', 'layer': 'L3', 'tagType': 'LAYER'})

    # ── id=13: V03_hypertension_dm_complex (L3) ──
    # 三高控制差/多病共存: >=2种慢病 + PDC<80% 或 急诊住院增多
    multi_chronic = len(persona.get('m3_diseases', [])) >= 2
    if multi_chronic and (any_pdc_lt(0.80) or l3_visit):
        matched.append({'id': 13, 'value': 'V03_hypertension_dm_complex', 'layer': 'L3', 'tagType': 'DISEASE'})

    # ── id=14: V07_heart_failure (L3) ──
    if has_icd(['I50', 'I50.0', 'I50.1', 'I50.9', 'I11.0']):
        # 近12月心衰住院>=1
        if events.get('inpt_12m', 0) >= 1:
            matched.append({'id': 14, 'value': 'V07_heart_failure', 'layer': 'L3', 'tagType': 'DISEASE'})

    # ── id=15: K01_ckd_early (L3) ──
    if has_icd(['N18', 'N18.1', 'N18.2', 'N18.3', 'E11.2', 'I12.9']):
        if 'eGFR' in labs and 30 <= labs['eGFR'] <= 89:
            matched.append({'id': 15, 'value': 'K01_ckd_early', 'layer': 'L3', 'tagType': 'DISEASE'})

    # ── id=16: R01_copd (L3) ──
    # COPD J44, 近12月急性加重住院>=1 (GOLD 2025) OR 急诊>=2, PDC<70%
    if has_icd(['J44', 'J44.0', 'J44.1', 'J44.9']):
        copd_visit = events.get('inpt_12m', 0) >= 1 or events.get('er_12m', 0) >= 2
        copd_pdc_poor = False
        for d in persona.get('m3_diseases', []):
            if d['name'] == '慢阻肺' and d.get('pdc', 0) < 0.70:
                copd_pdc_poor = True
                break
        if copd_visit or copd_pdc_poor:
            matched.append({'id': 16, 'value': 'R01_copd', 'layer': 'L3', 'tagType': 'DISEASE'})

    # ── id=17: R02_severe_asthma (L3) ──
    # 注: J45.5 重度持续性哮喘, 不是 J45 (一般哮喘). 必须精确匹配子码
    r02_match = False
    for code in ['J45.5', 'J45.50', 'J45.51', 'J46']:
        if code in icds:
            r02_match = True
            break
    if r02_match:
        matched.append({'id': 17, 'value': 'R02_severe_asthma', 'layer': 'L3', 'tagType': 'DISEASE'})

    # ── id=18: I02_ibd (L3) ──
    if has_icd(['K50', 'K50.0', 'K50.1', 'K51', 'K51.0']):
        matched.append({'id': 18, 'value': 'I02_ibd', 'layer': 'L3', 'tagType': 'DISEASE'})

    # ── id=19: L4_major_disease (L4) ──
    # ICD_ONLY: C00-C97/I21/I22/I63/I64/N18.5/N18.6/Z49
    l4_icds = ['I21', 'I22', 'I63', 'I64', 'N18.5', 'N18.6', 'Z49']
    if has_icd(l4_icds) or has_icd(['C00-C97']):
        matched.append({'id': 19, 'value': 'L4_major_disease', 'layer': 'L4', 'tagType': 'LAYER'})

    # ── id=20-26: L4 cancer/cardiac/renal 详细标签 ──
    # id=20: C02_cancer_diagnosis
    if has_icd(['C00-C97']):
        matched.append({'id': 20, 'value': 'C02_cancer_diagnosis', 'layer': 'L4', 'tagType': 'DISEASE'})

    # id=21: C03_cancer_surgery (proxy: cancer ICD + inpatient)
    if has_icd(['C00-C97', 'Z85']) and events.get('inpt_12m', 0) > 0:
        matched.append({'id': 21, 'value': 'C03_cancer_surgery', 'layer': 'L4', 'tagType': 'DISEASE'})

    # id=22: C04_cancer_advanced (proxy: cancer ICD + medication records)
    if has_icd(['C00-C97']) and len(persona.get('m3_diseases', [])) > 0:
        matched.append({'id': 22, 'value': 'C04_cancer_advanced', 'layer': 'L4', 'tagType': 'DISEASE'})

    # id=23: C06_palliative (cancer ICD + Z51.5 palliative care ICD)
    if has_icd(['C00-C97']) and has_icd(['Z51.5']):
        matched.append({'id': 23, 'value': 'C06_palliative', 'layer': 'L4', 'tagType': 'DISEASE'})

    # id=24: V04_post_mi (心梗/PCI术后)
    if has_icd(['I21', 'I21.0', 'I21.1', 'I21.2', 'I21.3', 'I21.9', 'I22', 'Z95.5']):
        matched.append({'id': 24, 'value': 'V04_post_mi', 'layer': 'L4', 'tagType': 'DISEASE'})

    # id=25: K02_ckd_dialysis_prep (N18.4-N18.6 inherently means eGFR<30)
    if has_icd(['N18.4', 'N18.5', 'N18.6']):
        matched.append({'id': 25, 'value': 'K02_ckd_dialysis_prep', 'layer': 'L4', 'tagType': 'DISEASE'})

    # id=26: K03_dialysis
    if has_icd(['N18.6', 'Z49', 'Z49.0', 'Z49.1', 'Z49.2', 'Z99.2']):
        matched.append({'id': 26, 'value': 'K03_dialysis', 'layer': 'L4', 'tagType': 'DISEASE'})

    # ── id=27: L5_rehab_ltc (L5) ──
    # ICD_AND_ADL: I63/I64/S72/S82/M16/M17/G30/F00-F03, ADL<60 or FIM<80
    l5_icds = ['I63', 'I64', 'S72', 'S82', 'M16', 'M17', 'G30']
    l5_dem = ['F00', 'F01', 'F02', 'F03']
    l5_has_icd = has_icd(l5_icds) or has_icd(l5_dem)
    l5_has_adl = ('ADL' in assessments and assessments['ADL'] < 60) or \
                 ('FIM' in assessments and assessments['FIM'] < 80) or \
                 persona.get('insutype') == '410' or \
                 events.get('inpt_6m', 0) >= 1  # hasRecentInpatient (consistent w/ Java ICD_AND_ADL)
    if l5_has_icd and l5_has_adl:
        matched.append({'id': 27, 'value': 'L5_rehab_ltc', 'layer': 'L5', 'tagType': 'LAYER'})

    # ── id=28: V05_stroke_rehab (L5) ──
    if has_icd(['I63', 'I63.0', 'I63.1', 'I63.3', 'I63.5', 'I63.9', 'I64', 'G45', 'G45.0', 'G45.1']):
        matched.append({'id': 28, 'value': 'V05_stroke_rehab', 'layer': 'L5', 'tagType': 'DISEASE'})

    # ── id=29: N01_fracture_rehab (L5) ──
    if has_icd(['S72', 'S72.0', 'S72.1', 'S82', 'M16', 'M17', 'Z96.64', 'Z96.65']):
        matched.append({'id': 29, 'value': 'N01_fracture_rehab', 'layer': 'L5', 'tagType': 'DISEASE'})

    # ── id=30: N02_fall_risk (L5) ──
    fall_icds = ['W00', 'W01', 'W06', 'W10', 'W19', 'M80']
    if has_icd(fall_icds):
        if 'Fried' in assessments and assessments['Fried'] >= 3:
            matched.append({'id': 30, 'value': 'N02_fall_risk', 'layer': 'L5', 'tagType': 'DISEASE'})

    # ── id=31: N03_dementia_risk (L5) ──
    dem_icds = ['G30', 'G30.0', 'G30.1', 'G30.9', 'G31', 'F00', 'F01', 'F02', 'F03']
    if has_icd(dem_icds):
        if ('MMSE' in assessments and 10 <= assessments['MMSE'] <= 23) or \
           ('MoCA' in assessments and assessments['MoCA'] < 26):
            matched.append({'id': 31, 'value': 'N03_dementia_risk', 'layer': 'L5', 'tagType': 'DISEASE'})

    # ── id=32: N04_ltc_threshold (L5) ──
    if has_icd(['Z74', 'Z74.0', 'Z74.1', 'Z74.2', 'Z74.3']):
        if ('ADL' in assessments and assessments['ADL'] <= 60):
            matched.append({'id': 32, 'value': 'N04_ltc_threshold', 'layer': 'L5', 'tagType': 'DISEASE'})

    # ── id=33: disability (L5) ──
    if has_icd(['Z74', 'Z99']):
        if ('ADL' in assessments and assessments['ADL'] < 40) or \
           persona.get('ltc_approved', False):
            matched.append({'id': 33, 'value': 'disability', 'layer': 'L5', 'tagType': 'DISEASE'})

    # ── id=34: S_rare_disease (S) ──
    rare_icds = ['E70', 'E71', 'E72', 'E73', 'E74', 'E75', 'E76',
                 'D55', 'D56', 'D57', 'G11', 'G12', 'G60', 'G71']
    if has_icd(rare_icds) or has_icd(['Q00-Q99']):
        matched.append({'id': 34, 'value': 'S_rare_disease', 'layer': 'S', 'tagType': 'LAYER'})

    # ── id=35: V07_heart_failure_severe (L4) ──
    if has_icd(['I50', 'I50.0', 'I50.1', 'I50.9']):
        hf_severe = False
        if 'LVEF' in labs and labs['LVEF'] < 35:
            hf_severe = True
        if events.get('inpt_12m', 0) >= 2:  # 近90天住院>=2 简化为近12月
            hf_severe = True
        if hf_severe:
            matched.append({'id': 35, 'value': 'V07_heart_failure_severe', 'layer': 'L4', 'tagType': 'DISEASE'})

    # ── id=36: F01_smi_stable (L2) ──
    smi_icds = ['F20', 'F20.0', 'F25', 'F31', 'F31.0', 'F22', 'F23']
    if has_icd(smi_icds):
        smi_pdc_ok = True  # 默认假设服药
        if events.get('inpt_6m', 0) == 0:
            matched.append({'id': 36, 'value': 'F01_smi_stable', 'layer': 'L2', 'tagType': 'DISEASE'})

    # ── id=37: F02_smi_severe (L4) ──
    if has_icd(['F20', 'F20.0', 'F25', 'F31', 'F31.1', 'F31.2', 'F32.2', 'F32.3']):
        if events.get('inpt_12m', 0) >= 1 or events.get('er_12m', 0) >= 2:
            matched.append({'id': 37, 'value': 'F02_smi_severe', 'layer': 'L4', 'tagType': 'DISEASE'})

    # ── id=38: R03_lung_cancer_screen (L1) ──
    if has_icd(['Z87.891', 'Z80.1', 'F17.2']) and 45 <= age <= 75:
        matched.append({'id': 38, 'value': 'R03_lung_cancer_screen', 'layer': 'L1', 'tagType': 'DISEASE'})

    # ── id=39: R04_crc_screen (L1) ──
    if has_icd(['Z80.0', 'Z84.8', 'K57', 'K63.5']) and 45 <= age <= 75:
        matched.append({'id': 39, 'value': 'R04_crc_screen', 'layer': 'L1', 'tagType': 'DISEASE'})

    # ── id=40: R05_gc_screen (L1) ──
    if has_icd(['B96.81', 'K29.4', 'K29.5', 'K31.7', 'Z80.0']) and 40 <= age <= 75:
        matched.append({'id': 40, 'value': 'R05_gc_screen', 'layer': 'L1', 'tagType': 'DISEASE'})

    # ── id=41: DEM_SCREEN_65P (L1) ──
    if age >= 65:
        # 年度认知筛查未完成
        if not assessments.get('cognitive_screen_done', False):
            matched.append({'id': 41, 'value': 'DEM_SCREEN_65P', 'layer': 'L1', 'tagType': 'DISEASE'})

    # ── id=42: DEM_SUSPECT (L3) ──
    dem_suspect_icds = ['F06.7', 'F07.0', 'G31.9', 'F03']
    if has_icd(dem_suspect_icds):
        matched.append({'id': 42, 'value': 'DEM_SUSPECT', 'layer': 'L3', 'tagType': 'DISEASE'})

    # ── id=43: DEM_HIGHCARE (L5) ──
    if has_icd(['G30', 'G30.0', 'G30.1', 'G30.9', 'F00', 'F01', 'F02', 'F03']):
        if ('ADL' in assessments and assessments['ADL'] < 70):
            matched.append({'id': 43, 'value': 'DEM_HIGHCARE', 'layer': 'L5', 'tagType': 'DISEASE'})

    # ── id=44: HF_QUEUE (L3) ──
    if has_icd(['I50', 'I50.0', 'I50.1', 'I50.9', 'I11.0']):
        hf_visit = events.get('inpt_12m', 0) >= 1  # 简化: 近12月心衰诊断>=2次 或 住院>=1
        if hf_visit:
            matched.append({'id': 44, 'value': 'HF_QUEUE', 'layer': 'L3', 'tagType': 'DISEASE'})

    # ── id=45: HF_HIGH (L4) ──
    if has_icd(['I50', 'I50.0', 'I50.1', 'I50.9']):
        hf_high = events.get('inpt_6m', 0) >= 1
        if 'LVEF' in labs and labs['LVEF'] < 40:
            hf_high = True
        if 'NT-proBNP' in labs and labs['NT-proBNP'] > 1000:
            hf_high = True
        if hf_high:
            matched.append({'id': 45, 'value': 'HF_HIGH', 'layer': 'L4', 'tagType': 'DISEASE'})

    # ── id=46: HF_NONHIGH (L3) ──
    if has_icd(['I50', 'I50.9']):
        if events.get('inpt_6m', 0) == 0:
            matched.append({'id': 46, 'value': 'HF_NONHIGH', 'layer': 'L3', 'tagType': 'DISEASE'})

    # ── id=47: FX_HIGH (L5) ──
    if has_icd(['S72', 'S72.0', 'S72.1', 'S82', 'M80']):
        if age >= 75 or ('ADL' in assessments and assessments['ADL'] < 60):
            matched.append({'id': 47, 'value': 'FX_HIGH', 'layer': 'L5', 'tagType': 'DISEASE'})

    # ── id=48: FX_STABLE (L5) ──
    if has_icd(['S72', 'S72.0', 'S82', 'M80', 'M16', 'M17']):
        # 不满足 FX_HIGH
        fx_high = age >= 75 or ('ADL' in assessments and assessments['ADL'] < 60)
        if not fx_high:
            matched.append({'id': 48, 'value': 'FX_STABLE', 'layer': 'L5', 'tagType': 'DISEASE'})

    # ── id=49: CKD_QUEUE (L3) ──
    if has_icd(['N18', 'N18.1', 'N18.2', 'N18.3', 'N18.4']):
        matched.append({'id': 49, 'value': 'CKD_QUEUE', 'layer': 'L3', 'tagType': 'DISEASE'})

    # ── id=50: CKD_HIGH (L4) ──
    if has_icd(['N18.4', 'N18.5']):
        if 'eGFR' in labs and labs['eGFR'] < 30:
            matched.append({'id': 50, 'value': 'CKD_HIGH', 'layer': 'L4', 'tagType': 'DISEASE'})

    # ── id=51: CKD_NONHIGH (L3) ──
    if has_icd(['N18.1', 'N18.2', 'N18.3']):
        if 'eGFR' in labs and 30 <= labs['eGFR'] <= 89:
            matched.append({'id': 51, 'value': 'CKD_NONHIGH', 'layer': 'L3', 'tagType': 'DISEASE'})

    # ── id=52: SMI_QUEUE (L2) ──
    if has_icd(['F20', 'F20.0', 'F21', 'F22', 'F23', 'F25', 'F31', 'F06.0', 'F71', 'F72']):
        matched.append({'id': 52, 'value': 'SMI_QUEUE', 'layer': 'L2', 'tagType': 'DISEASE'})

    # ── id=53: SMI_HIGH (L4) ──
    if has_icd(['F20', 'F25', 'F31.1', 'F31.2', 'F32.2']):
        if events.get('inpt_12m', 0) >= 1 or events.get('er_12m', 0) >= 2:
            matched.append({'id': 53, 'value': 'SMI_HIGH', 'layer': 'L4', 'tagType': 'DISEASE'})

    # ── id=54: SMI_STABLE (L2) ──
    if has_icd(['F20', 'F20.0', 'F22', 'F23', 'F25', 'F31']):
        if events.get('inpt_6m', 0) == 0:
            matched.append({'id': 54, 'value': 'SMI_STABLE', 'layer': 'L2', 'tagType': 'DISEASE'})

    # ── id=55: LUNG_ABNORMAL (L4) ──
    if has_icd(['R91.8', 'D38.1', 'Z03.89']):
        matched.append({'id': 55, 'value': 'LUNG_ABNORMAL', 'layer': 'L4', 'tagType': 'DISEASE'})

    # ── id=56: LUNG_POSTTX (L4) ──
    if has_icd(['C34', 'C34.0', 'C34.1', 'C34.2', 'C34.3', 'C34.9', 'Z85.1']):
        matched.append({'id': 56, 'value': 'LUNG_POSTTX', 'layer': 'L4', 'tagType': 'DISEASE'})

    # ── id=57: CRC_POSITIVE (L4) ──
    if has_icd(['R19.5', 'D12', 'Z12.1']):
        matched.append({'id': 57, 'value': 'CRC_POSITIVE', 'layer': 'L4', 'tagType': 'DISEASE'})

    # ── id=58: CRC_POSTTX (L4) ──
    if has_icd(['C18', 'C19', 'C20', 'C21', 'Z85.0']):
        matched.append({'id': 58, 'value': 'CRC_POSTTX', 'layer': 'L4', 'tagType': 'DISEASE'})

    # ── id=59: GC_ABNORMAL (L4) ──
    if has_icd(['D37.1', 'K31.7', 'K29.4']):
        matched.append({'id': 59, 'value': 'GC_ABNORMAL', 'layer': 'L4', 'tagType': 'DISEASE'})

    # ── id=60: GC_POSTTX (L4) ──
    if has_icd(['C16', 'C16.0', 'C16.1', 'C16.2', 'C16.9', 'Z85.0']):
        matched.append({'id': 60, 'value': 'GC_POSTTX', 'layer': 'L4', 'tagType': 'DISEASE'})

    # ── Group into 5 tracks ──
    tracks = {
        'main_layer': [],
        'audience': [],
        'disease_program': [],
        'episode': [],
        'special_access': [],
    }
    for tag in matched:
        track = TAG_TRACK.get(tag['value'], 'disease_program')
        tracks[track].append(tag['value'])

    return matched, tracks


def determine_layer(tracks):
    """从 main_layer 轨道确定最终层级 (取最高优先级)
    Special access protection: rare disease patients must not fall to L0.
    """
    main_candidates = tracks.get('main_layer', [])
    special_access = tracks.get('special_access', [])

    if main_candidates:
        max_priority = -1
        max_layer = 'L0'
        for tag_value in main_candidates:
            # Extract layer code from tag value (e.g. 'L3_chronic_unstable' → 'L3')
            layer = tag_value.split('_')[0]  # L0, L1, L2, L3, L4, L5
            priority = LAYER_PRIORITY.get(layer, 0)
            if priority > max_priority:
                max_priority = priority
                max_layer = layer
        return max_layer

    # No main_layer match — special access patients get L1 minimum
    if special_access:
        return 'L1'

    return 'L0'


# ============================================================
# 10 个人物画像 (扩展 BF-01 数据, 增加 ICD/检验/评估)
#
# 关键映射: h_score_calculator.py CCI → ICD 码
#   HTN_LOW(0.5) → I10
#   DM_NO_COMP(1) → E11
#   DM_WITH_COMP(2) → E11 + E11.2(糖肾)/E11.3(视网膜)
#   CHD(1) → I25
#   COPD(1) → J44
#   CVD(1) → I63 (脑梗)
#   HEMIPLEGIA(2) → G81 (偏瘫后遗症)
# ============================================================

PERSONAS = [
    # ── 1. 陈女士 38F 健康人群 ──
    {
        'name': '陈女士', 'key': 'bf01_chen', 'age': 38, 'gender': 'F',
        'insutype': '310',  # 职工
        'icd_codes': [],  # 无诊断
        'm2_events': {},
        'm3_diseases': [],
        'lab_results': {},
        'assessments': {},
        'expected_layer': 'L0',
        'expected_tags': {
            'main_layer': ['L0_healthy'],
            'audience': [],
            'disease_program': [],
            'episode': [],
            'special_access': [],
        },
    },

    # ── 2. 周大爷 62M HTN管理优秀 ──
    {
        'name': '周大爷', 'key': 'bf01_zhou', 'age': 62, 'gender': 'M',
        'insutype': '310',
        'icd_codes': ['I10'],  # 原发性高血压
        'm2_events': {},  # 无住院/急诊
        'm3_diseases': [
            {'name': '高血压', 'm_code': 'M03904', 'cci_w': 0.5,
             'pdc': 0.90, 'refill_count': 4, 'supply_days': 360},
        ],
        'lab_results': {'SBP': 128, 'DBP': 82},  # 血压达标
        'assessments': {},
        'expected_layer': 'L2',
        'expected_tags': {
            'main_layer': ['L2_chronic_stable'],
            'audience': [],
            'disease_program': ['V01_hypertension'],
            'episode': [],
            'special_access': [],
        },
    },

    # ── 3. 吴阿姨 58F DM管理一般 ──
    # PDC=54.8% < 80% → 不符合V02(需PDC>=80%), 进入L3_chronic_unstable
    {
        'name': '吴阿姨', 'key': 'bf01_wu', 'age': 58, 'gender': 'F',
        'insutype': '390',  # 居民
        'icd_codes': ['E11'],  # 2型糖尿病
        'm2_events': {},  # 无住院/急诊
        'm3_diseases': [
            {'name': '糖尿病', 'm_code': 'M01633', 'cci_w': 1,
             'pdc': 0.548, 'refill_count': 3, 'supply_days': 200},
        ],
        'lab_results': {'HbA1c': 7.8},  # 偏高但不算失控
        'assessments': {},
        # PDC<80% → L3_chronic_unstable (ICD有慢病+PDC差)
        # 不符合 V02 (需PDC>=80%)
        'expected_layer': 'L3',
        'expected_tags': {
            'main_layer': ['L3_chronic_unstable'],
            'audience': [],
            'disease_program': [],
            'episode': [],
            'special_access': [],
        },
    },

    # ── 4. 赵师傅 55M CHD管理差 ──
    # CHD ICD I25, PDC=0 (强制服药类取药不足), 1次急诊
    {
        'name': '赵师傅', 'key': 'bf01_zhao', 'age': 55, 'gender': 'M',
        'insutype': '310',
        'icd_codes': ['I25'],  # 冠心病
        'm2_events': {'er_12m': 1, 'er_6m': 1},
        'm3_diseases': [
            {'name': '冠心病', 'm_code': 'M04601', 'cci_w': 1,
             'pdc': 0, 'refill_count': 1, 'supply_days': 90},
        ],
        'lab_results': {},
        'assessments': {},
        # I25 匹配慢病ICD (I20-I25), PDC=0<80% → L3_chronic_unstable
        'expected_layer': 'L3',
        'expected_tags': {
            'main_layer': ['L3_chronic_unstable'],
            'audience': [],
            'disease_program': [],
            'episode': [],
            'special_access': [],
        },
    },

    # ── 5. 李大爷 72M CVD+偏瘫+HTN L3 ──
    # CCI: HEMIPLEGIA(2) + HTN(0.5) = 2.5
    # ICD: I63(脑梗) + G81(偏瘫) + I10(高血压)
    # 1次住院 → V05_stroke_rehab (L5)
    {
        'name': '李大爷', 'key': 'bf01_li', 'age': 72, 'gender': 'M',
        'insutype': '310',
        'icd_codes': ['I63', 'G81', 'I10'],  # 脑梗+偏瘫+高血压
        'm2_events': {'inpt_12m': 1, 'inpt_6m': 1},
        'm3_diseases': [
            {'name': '高血压', 'm_code': 'M03904', 'cci_w': 0.5,
             'pdc': 0.85, 'refill_count': 4, 'supply_days': 350},
            {'name': '脑血管病', 'm_code': 'M04803', 'cci_w': 2,
             'pdc': 0.80, 'refill_count': 4, 'supply_days': 300},
        ],
        'lab_results': {},
        'assessments': {},
        # I63 → V05_stroke_rehab (episode)
        # I63 → L4_major_disease (main_layer)
        # I10 + PDC>=80% + 无6月住院? → 但他有inpt_6m=1 → V01不匹配
        # I10/I63 慢病+住院 → L3_chronic_unstable (main_layer)
        # 2 chronic diseases + inpt → V03_hypertension_dm_complex → disease_program
        # I63 + inpt_6m=1 → L5_rehab_ltc → main_layer
        # 最终: L4 (L4>L5 in new priority; L4_major_disease wins)
        'expected_layer': 'L4',
        'expected_tags': {
            'main_layer': ['L3_chronic_unstable', 'L4_major_disease', 'L5_rehab_ltc'],
            'audience': ['DEM_SCREEN_65P'],
            'disease_program': ['V03_hypertension_dm_complex'],
            'episode': ['V05_stroke_rehab'],
            'special_access': [],
        },
    },

    # ── 6. 孙阿姨 65F DM伴并发症+HTN L2 管理好 ──
    # DM_WITH_COMP(2) + HTN(0.5) = 2.5
    # ICD: E11(DM) + E11.2(糖尿病肾病) + I10(HTN)
    # PDC均≥80%, 无住院
    {
        'name': '孙阿姨', 'key': 'bf01_sun', 'age': 65, 'gender': 'F',
        'insutype': '310',
        'icd_codes': ['E11', 'E11.2', 'I10'],  # DM+糖肾+HTN
        'm2_events': {},
        'm3_diseases': [
            {'name': '糖尿病', 'm_code': 'M01633', 'cci_w': 2,
             'pdc': 0.92, 'refill_count': 4, 'supply_days': 350},
            {'name': '高血压', 'm_code': 'M03904', 'cci_w': 0.5,
             'pdc': 0.95, 'refill_count': 4, 'supply_days': 360},
        ],
        'lab_results': {'HbA1c': 6.8, 'SBP': 132, 'DBP': 78},
        'assessments': {},
        # V02 (E11 + PDC>=80% + 无住院) ✅ → disease_program
        # V01 (I10 + PDC>=80% + 无住院) ✅ → disease_program
        # L2_chronic_stable (慢病ICD + all PDC>=80% + 无住院) ✅ → main_layer
        # DEM_SCREEN_65P (65岁, 默认未筛查) ✅ → audience
        # 最终: L2
        'expected_layer': 'L2',
        'expected_tags': {
            'main_layer': ['L2_chronic_stable'],
            'audience': ['DEM_SCREEN_65P'],
            'disease_program': ['V01_hypertension', 'V02_diabetes'],
            'episode': [],
            'special_access': [],
        },
    },

    # ── 7. 郑大叔 68M COPD+CHD 管理差 ──
    # COPD(1) + CHD(1) = 2
    # ICD: J44(COPD) + I25(CHD)
    # 2住院+1急诊, PDC差
    {
        'name': '郑大叔', 'key': 'bf01_zheng', 'age': 68, 'gender': 'M',
        'insutype': '390',
        'icd_codes': ['J44', 'I25'],  # COPD+冠心病
        'm2_events': {'inpt_12m': 2, 'er_12m': 1, 'inpt_6m': 1, 'er_6m': 1},
        'm3_diseases': [
            {'name': '慢阻肺', 'm_code': 'M05300', 'cci_w': 1,
             'pdc': 0, 'refill_count': 2, 'supply_days': 60},
            {'name': '冠心病', 'm_code': 'M04601', 'cci_w': 1,
             'pdc': 0.493, 'refill_count': 2, 'supply_days': 180},
        ],
        'lab_results': {},
        'assessments': {},
        # J44 + (2住院>=1 GOLD2025 OR 1急诊) + PDC=0<70% → R01_copd → disease_program
        # I25 + 2住院 → L3_chronic_unstable → main_layer
        # 2种慢病 + PDC差 → V03_hypertension_dm_complex → disease_program
        # DEM_SCREEN_65P (68岁) ✅ → audience
        'expected_layer': 'L3',
        'expected_tags': {
            'main_layer': ['L3_chronic_unstable'],
            'audience': ['DEM_SCREEN_65P'],
            'disease_program': ['R01_copd', 'V03_hypertension_dm_complex'],
            'episode': [],
            'special_access': [],
        },
    },

    # ── 8. 王先生 50M HTN零取药 ──
    # HTN, PDC=0 (强制服药类完全无取药)
    {
        'name': '王先生', 'key': 'bf01_wang', 'age': 50, 'gender': 'M',
        'insutype': '310',
        'icd_codes': ['I10'],  # 高血压
        'm2_events': {},
        'm3_diseases': [
            {'name': '高血压', 'm_code': 'M03904', 'cci_w': 0.5,
             'pdc': 0, 'refill_count': 0, 'supply_days': 0},
        ],
        'lab_results': {},
        'assessments': {},
        # I10 + PDC=0<80% → L3_chronic_unstable
        # 不符合 V01 (需PDC>=80%)
        'expected_layer': 'L3',
        'expected_tags': {
            'main_layer': ['L3_chronic_unstable'],
            'audience': [],
            'disease_program': [],
            'episode': [],
            'special_access': [],
        },
    },

    # ── 9. 小明 10M 哮喘(儿童) ──
    # PCI: ASTHMA(1), 1次急诊
    # 哮喘患儿 — J45 在慢病ICD列表中, 有吸入激素用药
    {
        'name': '小明', 'key': 'bf01_ming', 'age': 10, 'gender': 'M',
        'insutype': '390',
        'icd_codes': ['J45'],  # 哮喘
        'm2_events': {'er_12m': 1, 'er_6m': 1},
        'm3_diseases': [
            {'name': '哮喘(ICS)', 'm_code': 'M99905', 'cci_w': 0,
             'pdc': 0.60, 'refill_count': 2, 'supply_days': 180},
        ],
        'lab_results': {},
        'assessments': {},
        # 10岁 → child → audience
        # J45 + PDC=60%<80% → L3_chronic_unstable → main_layer
        # 最终层: L3 (from main_layer track)
        'expected_layer': 'L3',
        'expected_tags': {
            'main_layer': ['L3_chronic_unstable'],
            'audience': ['child'],
            'disease_program': [],
            'episode': [],
            'special_access': [],
        },
    },

    # ── 10. 钱奶奶 78F CVD+DM并发症+失能 长护险 ──
    # CCI: CVD(1) + DM_WITH_COMP(2) = 3, 长护险(410)
    # ICD: I63(脑梗) + E11(DM) + E11.2(糖肾)
    # 2住院+1急诊, PDC差
    {
        'name': '钱奶奶', 'key': 'bf01_qian', 'age': 78, 'gender': 'F',
        'insutype': '410',  # 长护险
        'icd_codes': ['I63', 'E11', 'E11.2'],  # 脑梗+DM+糖肾
        'm2_events': {'inpt_12m': 2, 'er_12m': 1, 'inpt_6m': 1, 'er_6m': 1},
        'm3_diseases': [
            {'name': '糖尿病', 'm_code': 'M01633', 'cci_w': 2,
             'pdc': 0.70, 'refill_count': 4, 'supply_days': 280},
            {'name': '脑血管病', 'm_code': 'M04803', 'cci_w': 1,
             'pdc': 0.55, 'refill_count': 3, 'supply_days': 160},
        ],
        'lab_results': {},
        'assessments': {'ADL': 35},  # 重度失能 (Barthel<40)
        'ltc_approved': True,
        # I63 → V05_stroke_rehab → episode
        # I63 → L4_major_disease → main_layer
        # I63 + ADL<60 + 长护险 → L5_rehab_ltc → main_layer
        # E11 + PDC<80% → L3_chronic_unstable → main_layer
        # 2种慢病 + PDC差 + 住院 → V03 → disease_program
        # ADL<40 + Z74/Z99? → disability (需要 Z74/Z99 ICD, 钱奶奶没有Z74)
        # DEM_SCREEN_65P (78岁) → audience
        # 最终: L4 (L4>L5 in new priority)
        'expected_layer': 'L4',
        'expected_tags': {
            'main_layer': ['L4_major_disease', 'L5_rehab_ltc', 'L3_chronic_unstable'],
            'audience': ['DEM_SCREEN_65P'],
            'disease_program': ['V03_hypertension_dm_complex'],
            'episode': ['V05_stroke_rehab'],
            'special_access': [],
        },
    },

    # ═══════════════════════════════════════════════════════════════
    # Phase B: 20 additional personas covering all logic types
    # ═══════════════════════════════════════════════════════════════

    # ── 11. 黄先生 45M L1 家族病史 → ICD_OR_LAB ──
    {
        'name': '黄先生', 'key': 'bf02_l1_fam', 'age': 45, 'gender': 'M',
        'insutype': '310',
        'icd_codes': ['Z82.3'],  # 家族性糖尿病史
        'm2_events': {},
        'm3_diseases': [],
        'lab_results': {},
        'assessments': {},
        'expected_layer': 'L1',
        'expected_tags': {
            'main_layer': ['L0_healthy', 'L1_high_risk'],
            'audience': [],
            'disease_program': [],
            'episode': [],
            'special_access': [],
        },
    },

    # ── 12. 蔡大爷 70M 房颤稳定 → ICD_AND_PDC (V06) ──
    {
        'name': '蔡大爷', 'key': 'bf02_af', 'age': 70, 'gender': 'M',
        'insutype': '310',
        'icd_codes': ['I48'],  # 房颤
        'm2_events': {},
        'm3_diseases': [
            {'name': '房颤', 'm_code': 'M04401', 'cci_w': 1,
             'pdc': 0.88, 'refill_count': 4, 'supply_days': 340},
        ],
        'lab_results': {},
        'assessments': {},
        # I48 + PDC>=80% → V06_af → disease_program
        # I48 now in L2_chronic_stable ICD list → L2_chronic_stable → main_layer
        # DEM_SCREEN_65P (70岁) → audience
        'expected_layer': 'L2',
        'expected_tags': {
            'main_layer': ['L2_chronic_stable'],
            'audience': ['DEM_SCREEN_65P'],
            'disease_program': ['V06_af'],
            'episode': [],
            'special_access': [],
        },
    },

    # ── 13. 沈先生 68M 心衰+住院 → ICD_AND_VISIT_PATTERN (V07) ──
    {
        'name': '沈先生', 'key': 'bf02_chf', 'age': 68, 'gender': 'M',
        'insutype': '310',
        'icd_codes': ['I50'],  # 心衰
        'm2_events': {'inpt_12m': 1, 'inpt_6m': 1},
        'm3_diseases': [
            {'name': '心衰', 'm_code': 'M04501', 'cci_w': 1,
             'pdc': 0.75, 'refill_count': 4, 'supply_days': 280},
        ],
        'lab_results': {},
        'assessments': {},
        # I50 + inpt>=1 → V07_heart_failure → disease_program
        # I50 + PDC<80% → L3_chronic_unstable → main_layer
        # DEM_SCREEN_65P (68岁) → audience
        'expected_layer': 'L3',
        'expected_tags': {
            'main_layer': ['L3_chronic_unstable'],
            'audience': ['DEM_SCREEN_65P'],
            'disease_program': ['V07_heart_failure'],
            'episode': [],
            'special_access': [],
        },
    },

    # ── 14. 许女士 55F 肺癌+化疗 → ICD_AND_DRUG (C04), ICD_AND_PROCEDURE (C03) ──
    {
        'name': '许女士', 'key': 'bf02_cancer_adv', 'age': 55, 'gender': 'F',
        'insutype': '310',
        'icd_codes': ['C34'],  # 肺癌
        'm2_events': {'inpt_12m': 2, 'inpt_6m': 1},
        'm3_diseases': [
            {'name': '肺癌化疗', 'm_code': 'M99901', 'cci_w': 6,
             'pdc': 0.95, 'refill_count': 6, 'supply_days': 180},
        ],
        'lab_results': {},
        'assessments': {},
        # C34 → L4_major_disease → main_layer
        # C34 → C02_cancer_diagnosis → episode
        # C34 + inpt>0 → C03_cancer_surgery → episode (proxy: hospitalization)
        # C34 + medication → C04_cancer_advanced → episode (proxy: has drug records)
        'expected_layer': 'L4',
        'expected_tags': {
            'main_layer': ['L4_major_disease'],
            'audience': [],
            'disease_program': [],
            'episode': ['C02_cancer_diagnosis', 'C03_cancer_surgery', 'C04_cancer_advanced'],
            'special_access': [],
        },
    },

    # ── 15. 邱先生 48M 结肠癌术后 → ICD_AND_PROCEDURE (C03) ──
    {
        'name': '邱先生', 'key': 'bf02_cancer_surg', 'age': 48, 'gender': 'M',
        'insutype': '310',
        'icd_codes': ['C18'],  # 结肠癌
        'm2_events': {'inpt_12m': 1, 'inpt_6m': 1},
        'm3_diseases': [],
        'lab_results': {},
        'assessments': {},
        # C18 → L4_major_disease → main_layer
        # C18 → C02_cancer_diagnosis → episode
        # C18 + inpt>0 → C03_cancer_surgery → episode (proxy: hospitalization)
        'expected_layer': 'L4',
        'expected_tags': {
            'main_layer': ['L4_major_disease'],
            'audience': [],
            'disease_program': [],
            'episode': ['C02_cancer_diagnosis', 'C03_cancer_surgery'],
            'special_access': [],
        },
    },

    # ── 16. 何先生 58M 维持透析 → ICD_AND_PROCEDURE (K03) ──
    {
        'name': '何先生', 'key': 'bf02_dialysis', 'age': 58, 'gender': 'M',
        'insutype': '310',
        'icd_codes': ['N18.6', 'Z49.1'],  # 终末期肾病+血液透析
        'm2_events': {'inpt_12m': 1, 'inpt_6m': 1},
        'm3_diseases': [
            {'name': '透析', 'm_code': 'M99902', 'cci_w': 3,
             'pdc': 0.90, 'refill_count': 12, 'supply_days': 365},
        ],
        'lab_results': {},
        'assessments': {},
        # N18.6 → L4_major_disease → main_layer
        # N18 in L3 ICD list + inpt>=1 → L3_chronic_unstable → main_layer
        # Z49.1 → K03_dialysis → disease_program
        # N18.6 → K02_ckd_dialysis_prep → disease_program (ICD_ONLY, no eGFR needed)
        'expected_layer': 'L4',
        'expected_tags': {
            'main_layer': ['L3_chronic_unstable', 'L4_major_disease'],
            'audience': [],
            'disease_program': ['K02_ckd_dialysis_prep', 'K03_dialysis'],
            'episode': [],
            'special_access': [],
        },
    },

    # ── 17. 潘奶奶 80F 反复跌倒+衰弱 → N02_fall_risk ──
    {
        'name': '潘奶奶', 'key': 'bf02_fall', 'age': 80, 'gender': 'F',
        'insutype': '390',
        'icd_codes': ['W01', 'M80'],  # 滑倒+骨质疏松
        'm2_events': {'er_12m': 2, 'er_6m': 1},
        'm3_diseases': [],
        'lab_results': {},
        'assessments': {'Fried': 3},  # Fried衰弱评分>=3
        # W01+M80 + Fried>=3 → N02_fall_risk → disease_program
        # M80 in chronic_icds? No → L0_healthy matches (no chronic med, no hosp... but has ER)
        # Wait: has_hospitalization checks inpt_12m=0, and has_chronic checks ICD list (M80 not in it)
        # and has_chronic_med = no m3_diseases → L0_healthy matches
        # DEM_SCREEN_65P (80岁) → audience
        'expected_layer': 'L0',
        'expected_tags': {
            'main_layer': ['L0_healthy'],
            'audience': ['DEM_SCREEN_65P'],
            'disease_program': ['N02_fall_risk'],
            'episode': [],
            'special_access': [],
        },
    },

    # ── 18. 龚大爷 75M 阿尔茨海默 → ICD_AND_ASSESSMENT (N03) ──
    {
        'name': '龚大爷', 'key': 'bf02_dementia', 'age': 75, 'gender': 'M',
        'insutype': '410',  # 长护险 → LTC eligible
        'icd_codes': ['G30'],  # 阿尔茨海默病
        'm2_events': {'inpt_12m': 1, 'inpt_6m': 0},
        'm3_diseases': [],
        'lab_results': {},
        'assessments': {'MMSE': 18, 'ADL': 50},  # 中度认知障碍
        'ltc_approved': True,
        # G30 in chronic_icds → L0_healthy NOT matched
        # G30 + MMSE 10-23 → N03_dementia_risk → disease_program
        # G30 + LTC eligible → L5_rehab_ltc → main_layer (ICD_AND_ADL: isLtcEligible=true)
        # DEM_SCREEN_65P (75岁) → audience
        'expected_layer': 'L5',
        'expected_tags': {
            'main_layer': ['L5_rehab_ltc'],
            'audience': ['DEM_SCREEN_65P'],
            'disease_program': ['N03_dementia_risk'],
            'episode': [],
            'special_access': [],
        },
    },

    # ── 19. 小杨 17M child边界(17) → AGE_RANGE boundary ──
    {
        'name': '小杨', 'key': 'bf02_child17', 'age': 17, 'gender': 'M',
        'insutype': '390',
        'icd_codes': [],
        'm2_events': {},
        'm3_diseases': [],
        'lab_results': {},
        'assessments': {},
        # 17岁 → child → audience
        # L0_healthy → main_layer
        'expected_layer': 'L0',
        'expected_tags': {
            'main_layer': ['L0_healthy'],
            'audience': ['child'],
            'disease_program': [],
            'episode': [],
            'special_access': [],
        },
    },

    # ── 20. 小林 19F 刚过child边界 → AGE_RANGE boundary ──
    {
        'name': '小林', 'key': 'bf02_adult19', 'age': 19, 'gender': 'F',
        'insutype': '390',
        'icd_codes': [],
        'm2_events': {},
        'm3_diseases': [],
        'lab_results': {},
        'assessments': {},
        # 19岁 → 不匹配child, 匹配L0_healthy → main_layer
        'expected_layer': 'L0',
        'expected_tags': {
            'main_layer': ['L0_healthy'],
            'audience': [],
            'disease_program': [],
            'episode': [],
            'special_access': [],
        },
    },

    # ── 21. 金先生 60M PDC=79% 边界 → L3 ──
    {
        'name': '金先生', 'key': 'bf02_pdc79', 'age': 60, 'gender': 'M',
        'insutype': '310',
        'icd_codes': ['I10'],
        'm2_events': {},
        'm3_diseases': [
            {'name': '高血压', 'm_code': 'M03904', 'cci_w': 0.5,
             'pdc': 0.79, 'refill_count': 3, 'supply_days': 288},
        ],
        'lab_results': {},
        'assessments': {},
        # I10 + PDC=79%<80% → L3_chronic_unstable → main_layer
        'expected_layer': 'L3',
        'expected_tags': {
            'main_layer': ['L3_chronic_unstable'],
            'audience': [],
            'disease_program': [],
            'episode': [],
            'special_access': [],
        },
    },

    # ── 22. 方女士 60F PDC=81% 边界 → L2 ──
    {
        'name': '方女士', 'key': 'bf02_pdc81', 'age': 60, 'gender': 'F',
        'insutype': '310',
        'icd_codes': ['I10'],
        'm2_events': {},
        'm3_diseases': [
            {'name': '高血压', 'm_code': 'M03904', 'cci_w': 0.5,
             'pdc': 0.81, 'refill_count': 4, 'supply_days': 296},
        ],
        'lab_results': {},
        'assessments': {},
        # I10 + PDC=81%>=80% → V01_hypertension → disease_program
        # I10 + PDC>=80% → L2_chronic_stable → main_layer
        'expected_layer': 'L2',
        'expected_tags': {
            'main_layer': ['L2_chronic_stable'],
            'audience': [],
            'disease_program': ['V01_hypertension'],
            'episode': [],
            'special_access': [],
        },
    },

    # ── 23. 田女士 25F 罕见病 → ICD_ONLY (S_rare) ──
    {
        'name': '田女士', 'key': 'bf02_rare', 'age': 25, 'gender': 'F',
        'insutype': '310',
        'icd_codes': ['E71'],  # 支链氨基酸代谢障碍(罕见病)
        'm2_events': {},
        'm3_diseases': [],
        'lab_results': {},
        'assessments': {},
        # E71 → S_rare_disease → special_access
        # No main_layer match, but special_access protection → L1
        'expected_layer': 'L1',
        'expected_tags': {
            'main_layer': [],
            'audience': [],
            'disease_program': [],
            'episode': [],
            'special_access': ['S_rare_disease'],
        },
    },

    # ── 24. 魏先生 42M IBD(克罗恩) → ICD_AND_VISIT_PATTERN (I02) ──
    {
        'name': '魏先生', 'key': 'bf02_ibd', 'age': 42, 'gender': 'M',
        'insutype': '310',
        'icd_codes': ['K50'],  # 克罗恩病
        'm2_events': {'inpt_12m': 1, 'inpt_6m': 1},
        'm3_diseases': [
            {'name': '克罗恩', 'm_code': 'M99903', 'cci_w': 1,
             'pdc': 0.85, 'refill_count': 4, 'supply_days': 300},
        ],
        'lab_results': {},
        'assessments': {},
        # K50 → I02_ibd → disease_program
        # K50 now in L2_chronic_stable ICD list, PDC>=80%, but inpt_6m=1 → no L2_chronic_stable
        # K50 in L3 ICD list? No (not in list). But has m3_diseases + inpt → L3?
        # Actually K50 is NOT in L3_chronic_unstable ICD list, and not in L2 either
        # Wait: K50 is now in L2_chronic_stable ICD list! And PDC=85%>=80%. But inpt_6m=1≠0 → no L2
        # K50 not in L3 ICD list → no L3_chronic_unstable
        # No main_layer match → L0. But has chronic_icds (K50) → L0_healthy won't match
        # → falls to L0 (no main_layer candidate)
        # FIX: Need to add K50/K51 to L3_chronic_unstable ICD list too
        'expected_layer': 'L3',
        'expected_tags': {
            'main_layer': ['L3_chronic_unstable'],
            'audience': [],
            'disease_program': ['I02_ibd'],
            'episode': [],
            'special_access': [],
        },
    },

    # ── 25. 任女士 50F 类风湿稳定 → ICD_AND_PDC (I01) ──
    {
        'name': '任女士', 'key': 'bf02_ra', 'age': 50, 'gender': 'F',
        'insutype': '310',
        'icd_codes': ['M05'],  # 类风湿关节炎
        'm2_events': {},
        'm3_diseases': [
            {'name': '类风湿', 'm_code': 'M99904', 'cci_w': 1,
             'pdc': 0.88, 'refill_count': 4, 'supply_days': 320},
        ],
        'lab_results': {},
        'assessments': {},
        # M05 → I01_ra → disease_program
        # M05 now in L2_chronic_stable ICD list, PDC>=80%, no inpt_6m → L2_chronic_stable
        'expected_layer': 'L2',
        'expected_tags': {
            'main_layer': ['L2_chronic_stable'],
            'audience': [],
            'disease_program': ['I01_ra'],
            'episode': [],
            'special_access': [],
        },
    },

    # ── 26. 陆先生 72M 肺癌姑息治疗 → ICD_AND_SYMPTOM_PATTERN (C06) ──
    {
        'name': '陆先生', 'key': 'bf02_palliative', 'age': 72, 'gender': 'M',
        'insutype': '310',
        'icd_codes': ['C34', 'Z51.5'],  # 肺癌+姑息治疗
        'm2_events': {'er_12m': 3, 'er_6m': 2},
        'm3_diseases': [],
        'lab_results': {},
        'assessments': {},
        # C34 → L4_major_disease → main_layer
        # C34 → C02_cancer_diagnosis → episode
        # C34 + Z51.5 → C06_palliative → episode
        # DEM_SCREEN_65P (72岁) → audience
        'expected_layer': 'L4',
        'expected_tags': {
            'main_layer': ['L4_major_disease'],
            'audience': ['DEM_SCREEN_65P'],
            'disease_program': [],
            'episode': ['C02_cancer_diagnosis', 'C06_palliative'],
            'special_access': [],
        },
    },

    # ── 27. 曹先生 62M CKD G5 → ICD_ONLY (K02) ──
    {
        'name': '曹先生', 'key': 'bf02_ckd45', 'age': 62, 'gender': 'M',
        'insutype': '310',
        'icd_codes': ['N18.5'],  # CKD G5期
        'm2_events': {},
        'm3_diseases': [],
        'lab_results': {},
        'assessments': {},
        # N18.5 → L4_major_disease → main_layer
        # N18.5 → K02_ckd_dialysis_prep → disease_program (ICD_ONLY, N18.5 implies eGFR<15)
        # N18 in L3 ICD list but no visit events and no PDC → no L3
        'expected_layer': 'L4',
        'expected_tags': {
            'main_layer': ['L4_major_disease'],
            'audience': [],
            'disease_program': ['K02_ckd_dialysis_prep'],
            'episode': [],
            'special_access': [],
        },
    },

    # ── 28. 丁阿姨 73F 股骨骨折术后 → ICD_AND_PROCEDURE (N01) ──
    {
        'name': '丁阿姨', 'key': 'bf02_fracture', 'age': 73, 'gender': 'F',
        'insutype': '390',
        'icd_codes': ['S72'],  # 股骨骨折
        'm2_events': {'inpt_12m': 1, 'inpt_6m': 1},
        'm3_diseases': [],
        'lab_results': {},
        'assessments': {},
        # S72 → N01_fracture_rehab → episode
        # S72 + hasRecentInpatient(6m) → L5_rehab_ltc → main_layer
        # DEM_SCREEN_65P (73岁) → audience
        'expected_layer': 'L5',
        'expected_tags': {
            'main_layer': ['L5_rehab_ltc'],
            'audience': ['DEM_SCREEN_65P'],
            'disease_program': [],
            'episode': ['N01_fracture_rehab'],
            'special_access': [],
        },
    },

    # ── 29. 叶先生 56M 心梗术后 → ICD_AND_PROCEDURE (V04) ──
    {
        'name': '叶先生', 'key': 'bf02_mi', 'age': 56, 'gender': 'M',
        'insutype': '310',
        'icd_codes': ['I21'],  # 急性心肌梗死
        'm2_events': {'inpt_12m': 1, 'inpt_6m': 1},
        'm3_diseases': [
            {'name': '心梗术后', 'm_code': 'M04602', 'cci_w': 2,
             'pdc': 0.90, 'refill_count': 4, 'supply_days': 350},
        ],
        'lab_results': {},
        'assessments': {},
        # I21 → L4_major_disease → main_layer
        # I21 → V04_post_mi → episode
        # I21 in L3 ICD list (I20-I25) + inpt>=1 → L3_chronic_unstable → main_layer
        'expected_layer': 'L4',
        'expected_tags': {
            'main_layer': ['L4_major_disease', 'L3_chronic_unstable'],
            'audience': [],
            'disease_program': [],
            'episode': ['V04_post_mi'],
            'special_access': [],
        },
    },

    # ── 30. 袁奶奶 82F 长护险失能 → ASSESSMENT_ONLY ──
    {
        'name': '袁奶奶', 'key': 'bf02_ltc_s', 'age': 82, 'gender': 'F',
        'insutype': '410',
        'icd_codes': ['Z74', 'I63'],  # 照护依赖 + 脑梗(真实LTC常见)
        'm2_events': {'inpt_12m': 1, 'inpt_6m': 1},  # stroke hospitalization
        'm3_diseases': [],
        'lab_results': {},
        'assessments': {'ADL': 30},
        'ltc_approved': True,
        # Z74 + ADL<=60 → N04_ltc_threshold → disease_program
        # Z74 + ADL<40 + ltc_approved → disability → disease_program
        # I63 + inpt>=1 → L3_chronic_unstable → main_layer
        # I63 + LTC eligible → L5_rehab_ltc → main_layer
        # I63 → L4_major_disease → main_layer (L4>L5)
        # I63 → V05_stroke_rehab → episode
        # DEM_SCREEN_65P (82岁) → audience
        'expected_layer': 'L4',
        'expected_tags': {
            'main_layer': ['L3_chronic_unstable', 'L4_major_disease', 'L5_rehab_ltc'],
            'audience': ['DEM_SCREEN_65P'],
            'disease_program': ['N04_ltc_threshold', 'disability'],
            'episode': ['V05_stroke_rehab'],
            'special_access': [],
        },
    },
]


# ============================================================
# 运行 — 五轨输出 + exact match 比较
# ============================================================
if __name__ == '__main__':
    print("=" * 70)
    print("BF-02 人群分层计算器 — 30人基准集 (五轨架构 v2)")
    print("=" * 70)

    TRACK_NAMES = ['main_layer', 'audience', 'disease_program', 'episode', 'special_access']
    all_pass = True
    results = []

    for i, p in enumerate(PERSONAS, 1):
        matched_flat, tracks = match_tags(p)
        layer = determine_layer(tracks)

        # Filter tracks to only include data.sql 33 tags
        filtered_tracks = {}
        for track_name in TRACK_NAMES:
            filtered_tracks[track_name] = sorted([t for t in tracks[track_name] if t in DATASQL_TAGS])

        expected_layer = p['expected_layer']
        expected_tags = p['expected_tags']  # 5-track dict

        layer_ok = layer == expected_layer

        # Exact match per track (no extras allowed in data.sql tags)
        track_results = {}
        tags_ok = True
        for track_name in TRACK_NAMES:
            actual = filtered_tracks[track_name]
            expected = sorted(expected_tags.get(track_name, []))
            match = actual == expected
            track_results[track_name] = {
                'actual': actual,
                'expected': expected,
                'match': match,
            }
            if not match:
                tags_ok = False

        status = 'PASS' if (layer_ok and tags_ok) else 'FAIL'
        if status == 'FAIL':
            all_pass = False

        results.append({
            'name': p['name'],
            'key': p['key'],
            'age': p['age'],
            'gender': p['gender'],
            'expected_layer': expected_layer,
            'actual_layer': layer,
            'layer_ok': layer_ok,
            'track_results': track_results,
            'tags_ok': tags_ok,
            'status': status,
            'filtered_tracks': filtered_tracks,
        })

        print(f"\n{'─' * 60}")
        print(f"#{i} {p['name']} | {p['age']}岁{p['gender']} | 险种{p['insutype']}")
        print(f"   层级: 期望={expected_layer}  实际={layer}  {'OK' if layer_ok else 'FAIL'}")
        for track_name in TRACK_NAMES:
            tr = track_results[track_name]
            mark = 'OK' if tr['match'] else 'FAIL'
            if tr['expected'] or tr['actual']:
                print(f"   {track_name}: {mark}")
                if not tr['match']:
                    print(f"      期望: {tr['expected']}")
                    print(f"      实际: {tr['actual']}")
        print(f"   结果: {status}")

    print(f"\n{'=' * 70}")
    print("汇总")
    print(f"{'=' * 70}")
    passed = sum(1 for r in results if r['status'] == 'PASS')
    total = len(results)
    print(f"\n{passed}/{total} PASS")

    print(f"\n{'#':<3} {'姓名':<8} {'年龄':<5} {'性别':<4} {'期望':<5} {'实际':<5} {'状态':<6}")
    print("-" * 45)
    for i, r in enumerate(results, 1):
        print(f"{i:<3} {r['name']:<8} {r['age']:<5} {r['gender']:<4} {r['expected_layer']:<5} {r['actual_layer']:<5} {r['status']:<6}")

    # 输出 JSON 基准 (供 harness 使用) — 5-track format
    baseline = []
    for r in results:
        baseline.append({
            'key': r['key'],
            'name': r['name'],
            'expected_layer': r['expected_layer'],
            'expected_tags': r['filtered_tracks'],
        })

    import os
    script_dir = os.path.dirname(os.path.abspath(__file__))
    baseline_path = os.path.join(script_dir, 'stratification_baseline.json')
    with open(baseline_path, 'w', encoding='utf-8') as f:
        json.dump(baseline, f, ensure_ascii=False, indent=2)
    print(f"\n基准文件已写入: {baseline_path}")
