#!/usr/bin/env python3
"""Generate V36__yiyang_residents_seed.sql from 7 CSV files."""

import csv
import os
import sys

DIR = os.path.dirname(os.path.abspath(__file__))


def read_csv(filename):
    """Read CSV with BOM handling. Returns list of dicts with first-part keys."""
    path = os.path.join(DIR, filename)
    with open(path, 'r', encoding='utf-8-sig') as f:
        reader = csv.DictReader(f)
        # Build key mapping: original header -> first part (split on space)
        raw_headers = reader.fieldnames
        key_map = {}
        for h in raw_headers:
            parts = h.strip().split(' ', 1)
            key_map[h] = parts[0]
        rows = []
        for row in reader:
            mapped = {}
            for orig, val in row.items():
                mapped[key_map[orig]] = val.strip() if val else ''
            rows.append(mapped)
        return rows


def sql_val(v, is_numeric=False):
    """Convert a value to SQL literal. Empty → NULL, else quoted/numeric."""
    if v is None or v == '':
        return 'NULL'
    if is_numeric:
        try:
            float(v)
            return v
        except ValueError:
            return 'NULL'
    # Escape single quotes
    escaped = v.replace("'", "''")
    return f"'{escaped}'"


def sql_int(v):
    if v is None or v == '':
        return 'NULL'
    try:
        return str(int(float(v)))
    except ValueError:
        return 'NULL'


# ============================================================
# Load all CSVs
# ============================================================
psn_rows = read_csv('psn_insuinfo_d.csv')
roster_rows = read_csv('人员名单_roster.csv')
chronic_rows = read_csv('mdcs_fund_list_opsp_trt_d.csv')
vital_rows = read_csv('vital_measurements_d.csv')
setl_rows = read_csv('setl_setldoc_d.csv')
detl_rows = read_csv('setl_detl_d.csv')
diag_rows = read_csv('setl_diag_list_d.csv')
ltc_rows = read_csv('ltc_detail.csv')

# Build roster lookup by PSN_NO (roster uses '人员编号' as first column key)
roster_by_psn = {}
for r in roster_rows:
    # The roster first column header is just '人员编号' (no English prefix)
    psn = r.get('人员编号', '')
    roster_by_psn[psn] = r

# Build set of chronic PSN_NOs
chronic_psn_set = set(r['PSN_NO'] for r in chronic_rows)

# ============================================================
# Output SQL
# ============================================================
out = sys.stdout

out.write("SET NAMES utf8mb4;\n")
out.write("-- V36: Yiyang 100-resident seed data (auto-generated from CSV)\n\n")

# ---------- 1. health_profiles ----------
out.write("-- 1. health_profiles (100 rows)\n")
hp_values = []
for p in psn_rows:
    psn_no = p['PSN_NO']
    roster = roster_by_psn.get(psn_no, {})

    name = p.get('NAME', '')
    birth_date = p.get('BRDY', '')
    gender_raw = p.get('GEND', '')
    gender = 'M' if gender_raw == '1' else ('F' if gender_raw == '2' else '')
    insutype_raw = p.get('INSUTYPE', '')
    insutype_map = {'310': '城镇职工医保', '390': '城乡居民医保', '410': '长护险'}
    insurance_type = insutype_map.get(insutype_raw, insutype_raw)
    phone = p.get('PHONE', '')
    is_ltc = 1 if insutype_raw == '410' else 0
    is_chronic = 1 if psn_no in chronic_psn_set else 0
    team_name = roster.get('TEAM_NAME', '')
    doctor_name = roster.get('DOCTOR_NAME', '')
    address = roster.get('ADDRESS', '')
    grid_code = p.get('GRID_CODE', '')
    acct_balance = p.get('ACCT_BALANCE', '0')
    # roster population_category: header key is '人群分类'
    pop_cat = roster.get('人群分类', '')

    vals = (
        f"({sql_val(psn_no)}, {sql_val(name)}, {sql_val(birth_date)}, {sql_val(gender)}, "
        f"{sql_val(insurance_type)}, '', {sql_val(phone)}, '本人', "
        f"{is_ltc}, NULL, {is_chronic}, '2024-01-01 00:00:00', "
        f"{sql_val(psn_no)}, {sql_val(team_name)}, {sql_val(doctor_name)}, "
        f"{sql_val(address)}, {sql_val(grid_code)}, {sql_val(pop_cat)}, "
        f"{sql_val(acct_balance, is_numeric=True)})"
    )
    hp_values.append(vals)

out.write(
    "INSERT IGNORE INTO health_profiles "
    "(persona_key, name, birth_date, gender, insurance_type, insurance_id, phone, relation, "
    "is_ltc_eligible, ltc_level, is_chronic_disease, created_at, "
    "psn_no, team_name, doctor_name, address, grid_code, population_category, acct_balance) VALUES\n"
)
out.write(",\n".join(hp_values))
out.write(";\n\n")

# ---------- 2. chronic_diseases ----------
out.write("-- 2. chronic_diseases (55 rows)\n")

SEVERITY_MAP = {
    'M07801': 'severe',
    'M04803': 'moderate',
    'M03904': 'moderate',
    'M01633': 'moderate',
    'M04601': 'moderate',
    'M04100': 'moderate',
}

CATEGORY_MAP = {
    'M03904': '心血管', 'M03909': '心血管', 'M04601': '心血管', 'M04100': '心血管',
    'M01633': '内分泌',
    'M04803': '神经系统',
    'M05300': '呼吸系统',
    'M07801': '肾脏泌尿', 'M07705': '肾脏泌尿',
    'M02400': '神经精神',
    'M00569': '肿瘤',
}

cd_values = []
for c in chronic_rows:
    psn_no = c['PSN_NO']
    disease_name = c.get('OPSP_DISE_NAME', '')
    icd_code = c.get('OPSP_DISE_CODG', '')
    severity = SEVERITY_MAP.get(icd_code, 'mild')
    system_cat = CATEGORY_MAP.get(icd_code, '其他')

    vals = (
        f"({sql_val(psn_no)}, {sql_val(disease_name)}, {sql_val(icd_code)}, "
        f"{sql_val(severity)}, NULL, {sql_val(system_cat)}, '2024-01-01 00:00:00')"
    )
    cd_values.append(vals)

out.write(
    "INSERT IGNORE INTO chronic_diseases "
    "(persona_key, disease_name, icd_code, severity, description, system_category, created_at) VALUES\n"
)
out.write(",\n".join(cd_values))
out.write(";\n\n")

# ---------- 3. vital_measurements ----------
out.write("-- 3. vital_measurements\n")

UNIT_MAP = {
    'blood_pressure': 'mmHg',
    'blood_glucose': 'mmol/L',
    'bmi': 'cm/kg',
}

vm_values = []
for v in vital_rows:
    v1 = v.get('VALUE1', '')
    v2 = v.get('VALUE2', '')
    # Skip rows where both VALUE1 and VALUE2 are empty
    if v1 == '' and v2 == '':
        continue
    metric = v.get('METRIC_TYPE', '').lower()
    unit = UNIT_MAP.get(metric, '')
    vals = (
        f"({sql_val(v['PSN_NO'])}, {sql_val(metric)}, "
        f"{sql_val(v1, is_numeric=True)}, {sql_val(v2, is_numeric=True)}, "
        f"{sql_val(unit)}, {sql_val(v.get('SOURCE', ''))}, "
        f"{sql_val(v.get('MEASURE_TIME', ''))})"
    )
    vm_values.append(vals)

out.write(
    "INSERT INTO vital_measurements "
    "(persona_key, metric_type, value1, value2, unit, source, measured_at) VALUES\n"
)
out.write(",\n".join(vm_values))
out.write(";\n\n")

# ---------- 4. resident_settlements ----------
out.write("-- 4. resident_settlements\n")

rs_values = []
for s in setl_rows:
    vals = (
        f"({sql_val(s['PSN_NO'])}, {sql_val(s.get('MDTRT_ID',''))}, {sql_val(s.get('SETL_ID',''))}, "
        f"{sql_val(s.get('SETL_TIME',''))}, {sql_val(s.get('MED_MDTRT_TYPE',''))}, "
        f"{sql_val(s.get('MED_TYPE',''))}, {sql_val(s.get('FIXMEDINS_NAME',''))}, "
        f"{sql_val(s.get('HOSP_LV',''))}, {sql_val(s.get('BGN_DATE',''))}, {sql_val(s.get('END_DATE',''))}, "
        f"{sql_val(s.get('MEDFEE_SUMAMT','0'), is_numeric=True)}, "
        f"{sql_val(s.get('HIFP_PAY','0'), is_numeric=True)}, "
        f"{sql_val(s.get('FUND_PAY_SUM','0'), is_numeric=True)}, "
        f"{sql_val(s.get('PSN_PART_LUMP_SUM','0'), is_numeric=True)}, "
        f"{sql_val(s.get('ACCT_PAY','0'), is_numeric=True)}, "
        f"{sql_val(s.get('CASH_PAY','0'), is_numeric=True)}, "
        f"{sql_int(s.get('REFD_SETL_FLAG','0'))}, "
        f"{sql_val(s.get('DISE_CODG',''))}, {sql_val(s.get('DISE_NAME',''))})"
    )
    rs_values.append(vals)

out.write(
    "INSERT IGNORE INTO resident_settlements "
    "(persona_key, mdtrt_id, setl_id, setl_time, med_mdtrt_type, med_type, fixmedins_name, "
    "hosp_lv, bgn_date, end_date, medfee_sumamt, hifp_pay, fund_pay_sum, "
    "psn_part_lump_sum, acct_pay, cash_pay, refd_setl_flag, dise_codg, dise_name) VALUES\n"
)
out.write(",\n".join(rs_values))
out.write(";\n\n")

# ---------- 5. resident_settlement_details ----------
out.write("-- 5. resident_settlement_details\n")

rsd_values = []
for d in detl_rows:
    vals = (
        f"({sql_val(d.get('MDTRT_ID',''))}, {sql_val(d.get('SETL_ID',''))}, "
        f"{sql_val(d.get('FEEDETL_SN',''))}, {sql_val(d.get('FEE_OCUR_TIME',''))}, "
        f"{sql_val(d.get('HILIST_CODE',''))}, {sql_val(d.get('HILIST_NAME',''))}, "
        f"{sql_val(d.get('CHGITM_TYPE',''))}, {sql_val(d.get('LIST_TYPE',''))}, "
        f"{sql_val(d.get('DET_ITEM_FEE_SUMAMT','0'), is_numeric=True)}, "
        f"{sql_val(d.get('PROD_NAME',''))}, {sql_val(d.get('SPEC',''))}, "
        f"{sql_val(d.get('BILG_DEPT_NAME',''))})"
    )
    rsd_values.append(vals)

out.write(
    "INSERT IGNORE INTO resident_settlement_details "
    "(mdtrt_id, setl_id, feedetl_sn, fee_ocur_time, hilist_code, hilist_name, "
    "chgitm_type, list_type, det_item_fee_sumamt, prod_name, spec, bilg_dept_name) VALUES\n"
)
out.write(",\n".join(rsd_values))
out.write(";\n\n")

# ---------- 6. resident_diagnoses ----------
out.write("-- 6. resident_diagnoses\n")

rd_values = []
for dg in diag_rows:
    vals = (
        f"({sql_val(dg['PSN_NO'])}, {sql_val(dg.get('MDTRT_ID',''))}, "
        f"{sql_val(dg.get('SETL_ID',''))}, {sql_int(dg.get('MAINDIAG_FLAG','1'))}, "
        f"{sql_val(dg.get('DIAG_CODE',''))}, {sql_val(dg.get('DIAG_NAME',''))}, "
        f"{sql_val(dg.get('DISE_CODG',''))}, {sql_val(dg.get('DISE_NAME',''))})"
    )
    rd_values.append(vals)

out.write(
    "INSERT INTO resident_diagnoses "
    "(persona_key, mdtrt_id, setl_id, maindiag_flag, diag_code, diag_name, dise_codg, dise_name) VALUES\n"
)
out.write(",\n".join(rd_values))
out.write(";\n\n")

# ---------- 7. resident_ltc_details ----------
out.write("-- 7. resident_ltc_details (2 rows)\n")

ltc_values = []
for l in ltc_rows:
    vals = (
        f"({sql_val(l['PSN_NO'])}, {sql_val(l.get('LTC_LEVEL',''))}, "
        f"{sql_val(l.get('EMERGENCY_NAME',''))}, {sql_val(l.get('EMERGENCY_PHONE',''))}, "
        f"{sql_val(l.get('EMERGENCY_RELATION',''))}, {sql_val(l.get('RISK_TAGS',''))}, "
        f"{sql_val(l.get('CARE_PLAN_ITEMS',''))})"
    )
    ltc_values.append(vals)

out.write(
    "INSERT IGNORE INTO resident_ltc_details "
    "(persona_key, ltc_level, emergency_name, emergency_phone, "
    "emergency_relation, risk_tags, care_plan_items) VALUES\n"
)
out.write(",\n".join(ltc_values))
out.write(";\n")
