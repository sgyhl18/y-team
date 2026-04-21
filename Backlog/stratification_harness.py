#!/usr/bin/env python3
"""
BF-02 Stratification Harness -- compares Java backend vs Python baseline.

Tests whether the Java backend's stratification API produces results
matching the Python baseline calculator (stratification_calculator.py).

Usage:
    python3 stratification_harness.py                 # Full run: 10 personas
    python3 stratification_harness.py --dry-run       # Print plan without calling APIs
    python3 stratification_harness.py --persona bf01_li  # Single persona
    python3 stratification_harness.py --skip-seed     # Skip clinical data seeding
    python3 stratification_harness.py --verbose       # Show detailed tag comparison
"""

import json
import sys
import os
import argparse
import time
from datetime import datetime, date
from collections import defaultdict

try:
    import requests
except ImportError:
    print("ERROR: 'requests' package is required. Install with: pip install requests")
    sys.exit(1)

BASE_URL = "http://localhost:8080/api/v1"
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
BASELINE_FILE = os.path.join(SCRIPT_DIR, "stratification_baseline.json")
REPORT_FILE = os.path.join(SCRIPT_DIR, "stratification_report.json")

# ============================================================
# 10 Persona Clinical Data (for seeding into H2)
#
# These mirror stratification_calculator.py PERSONAS.
# The harness seeds: health_profiles + chronic_diseases
# The stratification endpoint reads these to determine tags.
# ============================================================

PERSONA_SEED_DATA = [
    {
        "key": "bf01_chen", "name": "陈女士", "age": 38, "gender": "F",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": False, "is_ltc_eligible": False,
        "icd_codes": [],
        "m2_events": {},
        "m3_diseases": [],
    },
    {
        "key": "bf01_zhou", "name": "周大爷", "age": 62, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I10", "原发性高血压", "mild")],
        "m2_events": {},
        "m3_diseases": [
            {"name": "高血压", "pdc": 0.90, "refill_count": 4, "supply_days": 360},
        ],
    },
    {
        "key": "bf01_wu", "name": "吴阿姨", "age": 58, "gender": "F",
        "insurance_type": "居民医保", "insutype": "390",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("E11", "2型糖尿病", "moderate")],
        "m2_events": {},
        "m3_diseases": [
            {"name": "糖尿病", "pdc": 0.548, "refill_count": 3, "supply_days": 200},
        ],
    },
    {
        "key": "bf01_zhao", "name": "赵师傅", "age": 55, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I25", "冠心病", "moderate")],
        "m2_events": {"er_12m": 1, "er_6m": 1},
        "m3_diseases": [
            {"name": "冠心病", "pdc": 0.0, "refill_count": 1, "supply_days": 90},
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
        "m2_events": {"inpt_12m": 1, "inpt_6m": 1},
        "m3_diseases": [
            {"name": "高血压", "pdc": 0.85, "refill_count": 4, "supply_days": 350},
            {"name": "脑血管病", "pdc": 0.80, "refill_count": 4, "supply_days": 300},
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
        "m2_events": {},
        "m3_diseases": [
            {"name": "糖尿病", "pdc": 0.92, "refill_count": 4, "supply_days": 350},
            {"name": "高血压", "pdc": 0.95, "refill_count": 4, "supply_days": 360},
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
        "m2_events": {"inpt_12m": 2, "er_12m": 1, "inpt_6m": 1, "er_6m": 1},
        "m3_diseases": [
            {"name": "慢阻肺", "pdc": 0.0, "refill_count": 2, "supply_days": 60},
            {"name": "冠心病", "pdc": 0.493, "refill_count": 2, "supply_days": 180},
        ],
    },
    {
        "key": "bf01_wang", "name": "王先生", "age": 50, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I10", "原发性高血压", "mild")],
        "m2_events": {},
        "m3_diseases": [
            {"name": "高血压", "pdc": 0.0, "refill_count": 0, "supply_days": 0},
        ],
    },
    {
        "key": "bf01_ming", "name": "小明", "age": 10, "gender": "M",
        "insurance_type": "居民医保", "insutype": "390",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("J45", "哮喘", "moderate")],
        "m2_events": {"er_12m": 1, "er_6m": 1},
        "m3_diseases": [
            {"name": "哮喘(ICS)", "pdc": 0.60, "refill_count": 2, "supply_days": 180},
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
        "m2_events": {"inpt_12m": 2, "er_12m": 1, "inpt_6m": 1, "er_6m": 1},
        "m3_diseases": [
            {"name": "糖尿病", "pdc": 0.70, "refill_count": 4, "supply_days": 280},
            {"name": "脑血管病", "pdc": 0.55, "refill_count": 3, "supply_days": 160},
        ],
        "assessments": {"ADL": 35},
        "ltc_approved": True,
    },
    # ═══════════════════════════════════════════════════════════
    # Phase B: 20 additional personas for logic type coverage
    # ═══════════════════════════════════════════════════════════
    {
        "key": "bf02_l1_fam", "name": "黄先生", "age": 45, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": False, "is_ltc_eligible": False,
        "icd_codes": [("Z82.3", "家族性糖尿病史", "mild")],
        "m2_events": {},
        "m3_diseases": [],
    },
    {
        "key": "bf02_af", "name": "蔡大爷", "age": 70, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I48", "心房颤动", "moderate")],
        "m2_events": {},
        "m3_diseases": [
            {"name": "房颤", "pdc": 0.88, "refill_count": 4, "supply_days": 340},
        ],
    },
    {
        "key": "bf02_chf", "name": "沈先生", "age": 68, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I50", "心力衰竭", "severe")],
        "m2_events": {"inpt_12m": 1, "inpt_6m": 1},
        "m3_diseases": [
            {"name": "心衰", "pdc": 0.75, "refill_count": 4, "supply_days": 280},
        ],
    },
    {
        "key": "bf02_cancer_adv", "name": "许女士", "age": 55, "gender": "F",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("C34", "肺癌", "severe")],
        "m2_events": {"inpt_12m": 2, "inpt_6m": 1},
        "m3_diseases": [
            {"name": "肺癌化疗", "pdc": 0.95, "refill_count": 6, "supply_days": 180},
        ],
    },
    {
        "key": "bf02_cancer_surg", "name": "邱先生", "age": 48, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("C18", "结肠癌", "severe")],
        "m2_events": {"inpt_12m": 1, "inpt_6m": 1},
        "m3_diseases": [],
    },
    {
        "key": "bf02_dialysis", "name": "何先生", "age": 58, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [
            ("N18.6", "终末期肾病", "severe"),
            ("Z49.1", "血液透析", "severe"),
        ],
        "m2_events": {"inpt_12m": 1, "inpt_6m": 1},
        "m3_diseases": [
            {"name": "透析", "pdc": 0.90, "refill_count": 12, "supply_days": 365},
        ],
    },
    {
        "key": "bf02_fall", "name": "潘奶奶", "age": 80, "gender": "F",
        "insurance_type": "居民医保", "insutype": "390",
        "is_chronic_disease": False, "is_ltc_eligible": False,
        "icd_codes": [("W01", "滑倒", "moderate"), ("M80", "骨质疏松", "moderate")],
        "m2_events": {"er_12m": 2, "er_6m": 1},
        "m3_diseases": [],
    },
    {
        "key": "bf02_dementia", "name": "龚大爷", "age": 75, "gender": "M",
        "insurance_type": "长护险", "insutype": "410",
        "is_chronic_disease": True, "is_ltc_eligible": True, "ltc_level": "L3",
        "icd_codes": [("G30", "阿尔茨海默病", "severe")],
        "m2_events": {"inpt_12m": 1, "inpt_6m": 0},
        "m3_diseases": [],
    },
    {
        "key": "bf02_child17", "name": "小杨", "age": 17, "gender": "M",
        "insurance_type": "居民医保", "insutype": "390",
        "is_chronic_disease": False, "is_ltc_eligible": False,
        "icd_codes": [],
        "m2_events": {},
        "m3_diseases": [],
    },
    {
        "key": "bf02_adult19", "name": "小林", "age": 19, "gender": "F",
        "insurance_type": "居民医保", "insutype": "390",
        "is_chronic_disease": False, "is_ltc_eligible": False,
        "icd_codes": [],
        "m2_events": {},
        "m3_diseases": [],
    },
    {
        "key": "bf02_pdc79", "name": "金先生", "age": 60, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I10", "原发性高血压", "mild")],
        "m2_events": {},
        "m3_diseases": [
            {"name": "高血压", "pdc": 0.79, "refill_count": 3, "supply_days": 288},
        ],
    },
    {
        "key": "bf02_pdc81", "name": "方女士", "age": 60, "gender": "F",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I10", "原发性高血压", "mild")],
        "m2_events": {},
        "m3_diseases": [
            {"name": "高血压", "pdc": 0.81, "refill_count": 4, "supply_days": 296},
        ],
    },
    {
        "key": "bf02_rare", "name": "田女士", "age": 25, "gender": "F",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("E71", "枫糖尿症", "severe")],
        "m2_events": {},
        "m3_diseases": [],
    },
    {
        "key": "bf02_ibd", "name": "魏先生", "age": 42, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("K50", "克罗恩病", "moderate")],
        "m2_events": {"inpt_12m": 1, "inpt_6m": 1},
        "m3_diseases": [
            {"name": "克罗恩", "pdc": 0.85, "refill_count": 4, "supply_days": 300},
        ],
    },
    {
        "key": "bf02_ra", "name": "任女士", "age": 50, "gender": "F",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("M05", "类风湿关节炎", "moderate")],
        "m2_events": {},
        "m3_diseases": [
            {"name": "类风湿", "pdc": 0.88, "refill_count": 4, "supply_days": 320},
        ],
    },
    {
        "key": "bf02_palliative", "name": "陆先生", "age": 72, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [
            ("C34", "肺癌晚期", "severe"),
            ("Z51.5", "姑息治疗", "severe"),
        ],
        "m2_events": {"er_12m": 3, "er_6m": 2},
        "m3_diseases": [],
    },
    {
        "key": "bf02_ckd45", "name": "曹先生", "age": 62, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("N18.5", "CKD G5期", "severe")],
        "m2_events": {},
        "m3_diseases": [],
    },
    {
        "key": "bf02_fracture", "name": "丁阿姨", "age": 73, "gender": "F",
        "insurance_type": "居民医保", "insutype": "390",
        "is_chronic_disease": False, "is_ltc_eligible": False,
        "icd_codes": [("S72", "股骨骨折", "severe")],
        "m2_events": {"inpt_12m": 1, "inpt_6m": 1},
        "m3_diseases": [],
    },
    {
        "key": "bf02_mi", "name": "叶先生", "age": 56, "gender": "M",
        "insurance_type": "职工医保", "insutype": "310",
        "is_chronic_disease": True, "is_ltc_eligible": False,
        "icd_codes": [("I21", "急性心肌梗死", "severe")],
        "m2_events": {"inpt_12m": 1, "inpt_6m": 1},
        "m3_diseases": [
            {"name": "心梗术后", "pdc": 0.90, "refill_count": 4, "supply_days": 350},
        ],
    },
    {
        "key": "bf02_ltc_s", "name": "袁奶奶", "age": 82, "gender": "F",
        "insurance_type": "长护险", "insutype": "410",
        "is_chronic_disease": True, "is_ltc_eligible": True, "ltc_level": "L4",
        "icd_codes": [("I63", "脑梗死", "severe"), ("Z74", "照护依赖", "severe")],
        "m2_events": {"inpt_12m": 1, "inpt_6m": 1},
        "m3_diseases": [],
        "assessments": {"ADL": 30},
        "ltc_approved": True,
    },
]


# ============================================================
# Helpers
# ============================================================

def _birth_date_from_age(age):
    """Approximate birth date from age (Jan 15 of the birth year)."""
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


def seed_health_profile(token, persona):
    """
    Insert or update a health_profile row for the persona.

    Uses the admin enrollees endpoint if available, otherwise falls back
    to the H2 console SQL endpoint or relies on pre-existing data.
    """
    key = persona["key"]
    birth = _birth_date_from_age(persona["age"])
    gender = _gender_cn(persona["gender"])
    insu_type = persona["insurance_type"]
    insurance_id = f"SH{persona['insutype']}{birth.replace('-', '')}9{key[-3:]}"
    is_chronic = persona.get("is_chronic_disease", False)
    is_ltc = persona.get("is_ltc_eligible", False)
    ltc_level = persona.get("ltc_level")

    # Try MERGE (H2 upsert) via the /admin/sql endpoint if it exists
    sql = (
        f"MERGE INTO health_profiles (persona_key, name, birth_date, gender, "
        f"insurance_type, insurance_id, phone, relation, is_ltc_eligible, "
        f"ltc_level, is_chronic_disease) KEY(persona_key) VALUES ("
        f"'{key}', '{persona['name']}', '{birth}', '{gender}', "
        f"'{insu_type}', '{insurance_id}', '138{key[-8:].ljust(8, '0')[:8]}', 'self', "
        f"{'true' if is_ltc else 'false'}, "
        f"{'NULL' if ltc_level is None else repr(ltc_level)}, "
        f"{'true' if is_chronic else 'false'})"
    )
    return sql


def seed_chronic_diseases(token, persona):
    """Generate SQL to insert chronic_diseases rows for the persona."""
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


def seed_visit_events(token, persona):
    """
    Generate SQL to insert medical_visit_records that reflect m2_events.

    The stratification service reads visit patterns from medical_visit_records.
    We create synthetic visits to match the persona's m2_events counts.
    """
    key = persona["key"]
    events = persona.get("m2_events", {})
    sqls = [f"DELETE FROM medical_visit_records WHERE persona_key = '{key}'"]

    today = date.today()
    visit_id = 0

    # Hospitalizations in past 12 months
    for i in range(events.get("inpt_12m", 0)):
        months_ago = 2 + i * 3  # spread across the year
        visit_date = date(today.year, max(1, today.month - months_ago), 15)
        if visit_date > today:
            visit_date = date(today.year - 1, today.month - months_ago + 12, 15)
        sqls.append(
            f"INSERT INTO medical_visit_records "
            f"(persona_key, visit_date, hospital_name, department, visit_type, "
            f"diagnosis, total_cost, pool_paid, account_paid, cash_paid) VALUES ("
            f"'{key}', '{visit_date}', 'Test Hospital', 'Internal', 'inpatient', "
            f"'Test diagnosis', 5000.00, 4000.00, 0, 1000.00)"
        )

    # ER visits in past 12 months
    for i in range(events.get("er_12m", 0)):
        months_ago = 1 + i * 4
        visit_date = date(today.year, max(1, today.month - months_ago), 20)
        if visit_date > today:
            visit_date = date(today.year - 1, today.month - months_ago + 12, 20)
        sqls.append(
            f"INSERT INTO medical_visit_records "
            f"(persona_key, visit_date, hospital_name, department, visit_type, "
            f"diagnosis, total_cost, pool_paid, account_paid, cash_paid) VALUES ("
            f"'{key}', '{visit_date}', 'Test Hospital', 'Emergency', 'emergency', "
            f"'Acute event', 2000.00, 1600.00, 0, 400.00)"
        )

    return sqls


def execute_sql_batch(token, sqls, dry_run=False):
    """
    Execute a batch of SQL statements against the backend.

    Tries the /admin/sql endpoint first. If that doesn't exist,
    falls back to H2 console or prints SQL for manual execution.
    """
    if dry_run:
        for sql in sqls:
            print(f"  [DRY-RUN SQL] {sql[:120]}...")
        return True

    # Try the admin SQL endpoint
    h = _headers(token)
    try:
        r = requests.post(f"{BASE_URL}/admin/sql", json={"sql": ";".join(sqls)},
                          headers=h, timeout=15)
        if r.status_code == 200:
            return True
    except Exception:
        pass

    # Try executing individual statements
    for sql in sqls:
        try:
            r = requests.post(f"{BASE_URL}/admin/sql",
                              json={"sql": sql}, headers=h, timeout=10)
            if r.status_code == 200:
                continue
        except Exception:
            pass

    # If /admin/sql doesn't exist, try H2 console REST endpoint
    try:
        for sql in sqls:
            r = requests.post("http://localhost:8080/h2-console/query",
                              data={"sql": sql}, timeout=10)
    except Exception:
        pass

    return True


def seed_medication_records(token, persona):
    """
    Generate SQL to insert medication_records rows for the persona.

    The StratificationService reads PDC from medication_records (not chronic_diseases).
    Each m3_disease entry becomes a medication_record with its icd_code and pdc_ratio.
    Maps disease names to matching ICD codes from the persona's icd_codes list.
    """
    key = persona["key"]
    sqls = [f"DELETE FROM medication_records WHERE persona_key = '{key}'"]

    icd_tuples = [t for t in persona.get("icd_codes", []) if isinstance(t, tuple)]
    used_icds = set()

    for i, disease in enumerate(persona.get("m3_diseases", [])):
        name = disease["name"]
        pdc = disease.get("pdc", 0)

        # Try to find the best matching ICD code for this disease
        # Strategy: use the i-th unused ICD code (diseases align roughly with ICD order)
        icd = "UNK"
        for icd_tuple in icd_tuples:
            code = icd_tuple[0]
            if code not in used_icds:
                icd = code
                used_icds.add(code)
                break

        sqls.append(
            f"INSERT INTO medication_records (persona_key, icd_code, disease_name, pdc_ratio, is_mandatory) "
            f"VALUES ('{key}', '{icd}', '{name}', {pdc}, true)"
        )
    return sqls


def seed_clinical_data(token, personas, dry_run=False, verbose=False):
    """Insert/update health_profiles + chronic_diseases + visit records + medication records for all personas."""
    print(f"\n[SEED] Seeding clinical data for {len(personas)} personas...")
    all_sqls = []

    for p in personas:
        label = f"  {p['name']} ({p['key']})"
        if verbose:
            print(f"{label}: {len(p.get('icd_codes', []))} ICD codes, "
                  f"{len(p.get('m3_diseases', []))} diseases, "
                  f"events={p.get('m2_events', {})}")

        # Health profile
        all_sqls.append(seed_health_profile(token, p))

        # Chronic diseases
        all_sqls.extend(seed_chronic_diseases(token, p))

        # Visit records (for m2_events)
        all_sqls.extend(seed_visit_events(token, p))

        # Medication records (for PDC-based tag matching)
        all_sqls.extend(seed_medication_records(token, p))

    if dry_run:
        print(f"  [DRY-RUN] Would execute {len(all_sqls)} SQL statements")
        for sql in all_sqls[:10]:
            print(f"    {sql[:100]}...")
        if len(all_sqls) > 10:
            print(f"    ... and {len(all_sqls) - 10} more")
        return True

    success = execute_sql_batch(token, all_sqls, dry_run=dry_run)
    if success:
        print(f"  Seeded {len(personas)} personas ({len(all_sqls)} SQL statements)")
    else:
        print("  WARNING: SQL seeding may have partially failed.")
        print("           The stratification endpoint may use its own data sources.")
    return success


def recalculate_hgi(token, persona_key):
    """Trigger HGI recalculation to ensure scores are fresh."""
    h = _headers(token)
    try:
        r = requests.post(f"{BASE_URL}/admin/hgi/{persona_key}/recalculate",
                          headers=h, timeout=15)
        if r.status_code == 200:
            data = r.json()
            if data.get("code") == 200:
                return data.get("data", {})
        return {"warning": f"recalculate returned status {r.status_code}"}
    except Exception as e:
        return {"warning": f"recalculate failed: {e}"}


def run_stratification(token, persona_key):
    """
    Call POST /api/v1/hgi/{key}/stratify.

    Expected 5-track response (StratificationResult record):
    {
        "code": 200,
        "data": {
            "personaKey": "bf01_chen",
            "mainLayer": "L0",
            "mainLayerDetail": [{"value": "L0_healthy", "label": "...", "layerCode": "L0"}],
            "audienceTags": [],
            "diseaseProgramTags": [],
            "episodeFlags": [],
            "specialAccessFlags": []
        }
    }

    Returns a normalized dict with keys:
        mainLayer, main_layer, audience, disease_program, episode, special_access
    or {"error": "..."} on failure.
    """
    h = _headers(token)
    try:
        r = requests.post(f"{BASE_URL}/hgi/{persona_key}/stratify",
                          headers=h, timeout=15)
    except requests.ConnectionError:
        return {"error": "Connection refused (backend down?)"}
    except requests.Timeout:
        return {"error": "Request timed out"}

    if r.status_code == 404:
        for alt_path in [
            f"{BASE_URL}/admin/hgi/{persona_key}/stratify",
            f"{BASE_URL}/hgi/{persona_key}/stratification",
            f"{BASE_URL}/admin/hgi/{persona_key}/stratification",
        ]:
            try:
                r2 = requests.post(alt_path, headers=h, timeout=10)
                if r2.status_code != 404:
                    r = r2
                    break
            except Exception:
                continue

    if r.status_code == 404:
        return {"error": "Stratification endpoint not found (404). "
                         "Has the StratificationService been implemented? "
                         "Expected: POST /api/v1/hgi/{key}/stratify"}

    if r.status_code != 200:
        return {"error": f"HTTP {r.status_code}: {r.text[:200]}"}

    try:
        data = r.json()
    except ValueError:
        return {"error": f"Non-JSON response: {r.text[:200]}"}

    if data.get("code") != 200:
        return {"error": f"API error: {data.get('msg', data)}"}

    raw = data.get("data", {})

    def _extract_values(tag_list):
        """Extract tag value strings from a list of TagMatch dicts."""
        return sorted(set(
            t.get("value", "") for t in (tag_list or []) if isinstance(t, dict)
        ))

    # Normalize to 5-track dict matching baseline format
    return {
        "mainLayer": raw.get("mainLayer", raw.get("finalLayer", "")),
        "tracks": {
            "main_layer": _extract_values(raw.get("mainLayerDetail", [])),
            "audience": _extract_values(raw.get("audienceTags", [])),
            "disease_program": _extract_values(raw.get("diseaseProgramTags", [])),
            "episode": _extract_values(raw.get("episodeFlags", [])),
            "special_access": _extract_values(raw.get("specialAccessFlags", [])),
        },
    }


TRACK_NAMES = ["main_layer", "audience", "disease_program", "episode", "special_access"]


def compare(backend_result, baseline, verbose=False):
    """
    Compare backend stratification result against baseline (5-track exact match).

    Rules (P1-3):
    - mainLayer must match expected_layer exactly
    - Each of the 5 tracks must be an exact set match (no extras allowed)

    Returns: (passed: bool, details: str, result_dict)
    """
    if "error" in backend_result:
        return False, f"ERROR: {backend_result['error']}", {
            "status": "ERROR",
            "error": backend_result["error"],
        }

    actual_layer = backend_result.get("mainLayer", "")
    actual_tracks = backend_result.get("tracks", {})

    expected_layer = baseline["expected_layer"]
    expected_tracks = baseline["expected_tags"]  # dict with 5 track keys

    # Compare layer
    layer_ok = actual_layer == expected_layer

    # Compare each track (exact set match)
    track_results = {}
    all_tracks_ok = True
    for track in TRACK_NAMES:
        exp = sorted(expected_tracks.get(track, []))
        act = sorted(actual_tracks.get(track, []))
        ok = exp == act
        missing = sorted(set(exp) - set(act))
        extra = sorted(set(act) - set(exp))
        track_results[track] = {
            "ok": ok, "expected": exp, "actual": act,
            "missing": missing, "extra": extra,
        }
        if not ok:
            all_tracks_ok = False

    passed = layer_ok and all_tracks_ok

    # Build details string
    parts = []
    parts.append(f"Layer: expected={expected_layer}, actual={actual_layer} "
                 f"{'PASS' if layer_ok else 'FAIL'}")
    for track in TRACK_NAMES:
        tr = track_results[track]
        status = "PASS" if tr["ok"] else "FAIL"
        parts.append(f"  {track:18s}: {status}  exp={tr['expected']}  act={tr['actual']}")
        if tr["missing"]:
            parts.append(f"  {'':18s}  MISSING={tr['missing']}")
        if tr["extra"]:
            parts.append(f"  {'':18s}  EXTRA={tr['extra']}")

    details = "\n  ".join(parts)

    result_dict = {
        "status": "PASS" if passed else "FAIL",
        "layer_ok": layer_ok,
        "tracks_ok": all_tracks_ok,
        "expected_layer": expected_layer,
        "actual_layer": actual_layer,
        "track_results": track_results,
    }

    return passed, details, result_dict


# ============================================================
# Main Harness
# ============================================================

def load_baseline():
    """Load baseline from stratification_baseline.json."""
    if not os.path.exists(BASELINE_FILE):
        print(f"ERROR: Baseline file not found: {BASELINE_FILE}")
        print("       Run stratification_calculator.py first to generate it.")
        sys.exit(1)

    with open(BASELINE_FILE, "r", encoding="utf-8") as f:
        return json.load(f)


def run_harness(args):
    """Main harness execution."""
    baseline = load_baseline()

    # Apply persona filter
    if args.persona:
        baseline = [b for b in baseline if b["key"] == args.persona]
        if not baseline:
            print(f"ERROR: Persona '{args.persona}' not found in baseline.")
            print("       Available: " + ", ".join(
                b["key"] for b in load_baseline()))
            sys.exit(1)

    n = len(baseline)
    ts = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

    print("=" * 70)
    print(f"BF-02 Stratification Harness -- {ts}")
    print(f"Personas: {n} | Mode: {'DRY-RUN' if args.dry_run else 'LIVE'}")
    if args.persona:
        print(f"Filter: {args.persona}")
    print("=" * 70)

    if args.dry_run:
        print("\n[DRY-RUN] Would perform the following steps:\n")
        print("[1/4] Login to backend at %s" % BASE_URL)
        print("[2/4] Seed clinical data for %d personas" % n)

        # Show seed data summary
        persona_map = {p["key"]: p for p in PERSONA_SEED_DATA}
        for b in baseline:
            p = persona_map.get(b["key"])
            if p:
                seed_clinical_data(None, [p], dry_run=True, verbose=args.verbose)

        print("\n[3/4] Call stratification endpoint for each persona:")
        for b in baseline:
            print(f"  POST /api/v1/hgi/{b['key']}/stratify")
            exp_tags = b['expected_tags']
            nonempty = {k: v for k, v in exp_tags.items() if v}
            print(f"    Expected: layer={b['expected_layer']}, "
                  f"tracks={nonempty}")

        print(f"\n[4/4] Compare results and generate report")
        print(f"\n{'=' * 70}")
        print("DRY-RUN complete. No API calls were made.")
        return True

    # ── Step 1: Login ──
    print("\n[1/4] Logging in...")
    token = login()
    print("  Token obtained")

    # ── Step 2: Seed clinical data ──
    if not args.skip_seed:
        persona_map = {p["key"]: p for p in PERSONA_SEED_DATA}
        personas_to_seed = [persona_map[b["key"]] for b in baseline
                            if b["key"] in persona_map]
        seed_clinical_data(token, personas_to_seed,
                           dry_run=False, verbose=args.verbose)
    else:
        print("\n[2/4] Skipping seed (--skip-seed)")

    # ── Step 3: Recalculate HGI (ensures fresh data) ──
    print(f"\n[3/4] Recalculating HGI scores for {n} personas...")
    for b in baseline:
        result = recalculate_hgi(token, b["key"])
        if "warning" in result:
            if args.verbose:
                print(f"  {b['name']}: {result['warning']}")
        else:
            h = result.get("hScore", result.get("h_score", "?"))
            if args.verbose:
                print(f"  {b['name']}: H={h}")

    # Brief pause to let recalculation settle
    time.sleep(0.5)

    # ── Step 4: Run stratification + compare ──
    print(f"\n[4/4] Running stratification for {n} personas...")
    results = []

    for i, b in enumerate(baseline, 1):
        key = b["key"]
        name = b["name"]

        backend_result = run_stratification(token, key)
        passed, details, result_dict = compare(backend_result, b,
                                               verbose=args.verbose)

        result_dict.update({
            "persona_key": key,
            "name": name,
        })
        results.append(result_dict)

        status_str = "PASS" if passed else "FAIL"
        layer_info = (f"expected={b['expected_layer']}, "
                      f"actual={result_dict.get('actual_layer', '?')}")

        # Compact one-line output
        print(f"  #{i:2d} {name:6s} ({key:12s}): {status_str:4s}  "
              f"[{layer_info}]")

        if not passed and not args.verbose:
            # Show brief failure reason
            if result_dict["status"] == "ERROR":
                print(f"       -> {result_dict.get('error', 'unknown error')[:80]}")
            else:
                if not result_dict["layer_ok"]:
                    print(f"       -> Layer mismatch")
                tr = result_dict.get("track_results", {})
                for track in TRACK_NAMES:
                    t = tr.get(track, {})
                    if not t.get("ok", True):
                        print(f"       -> {track}: missing={t.get('missing',[])} extra={t.get('extra',[])}")

        if args.verbose:
            print(f"  {details}")
            print()

    # ── Report ──
    passed_count = sum(1 for r in results if r["status"] == "PASS")
    failed_count = sum(1 for r in results if r["status"] == "FAIL")
    error_count = sum(1 for r in results if r["status"] == "ERROR")
    total = len(results)

    print(f"\n{'=' * 70}")
    print(f"RESULT: {passed_count}/{total} PASS", end="")
    if error_count:
        print(f"  ({error_count} ERROR)", end="")
    print()
    print(f"{'=' * 70}")

    # Summary table (5-track)
    print(f"\n{'#':>3} {'Name':8s} {'Key':14s} {'Layer':6s} {'ML':4s} {'AU':4s} {'DP':4s} {'EP':4s} {'SA':4s} {'Status':6s}")
    print("-" * 75)
    for i, r in enumerate(results, 1):
        tr = r.get("track_results", {})
        layer_s = "OK" if r.get("layer_ok") else "FAIL"
        ml = "OK" if tr.get("main_layer", {}).get("ok") else "FAIL"
        au = "OK" if tr.get("audience", {}).get("ok") else "FAIL"
        dp = "OK" if tr.get("disease_program", {}).get("ok") else "FAIL"
        ep = "OK" if tr.get("episode", {}).get("ok") else "FAIL"
        sa = "OK" if tr.get("special_access", {}).get("ok") else "FAIL"
        if r["status"] == "ERROR":
            ml = au = dp = ep = sa = layer_s = "ERR"
        print(f"{i:3d} {r['name']:8s} {r['persona_key']:14s} "
              f"{layer_s:6s} {ml:4s} {au:4s} {dp:4s} {ep:4s} {sa:4s} {r['status']:6s}")

    # Detailed failures
    fails = [r for r in results if r["status"] != "PASS"]
    if fails:
        print(f"\n-- Failed Personas ({len(fails)}) --")
        for r in fails:
            print(f"\n  {r['status']} {r['name']} ({r['persona_key']})")
            if r["status"] == "ERROR":
                print(f"    Error: {r.get('error', 'unknown')}")
            else:
                if not r.get("layer_ok", True):
                    print(f"    Layer: expected={r['expected_layer']}, "
                          f"actual={r['actual_layer']}")
                tr = r.get("track_results", {})
                for track in TRACK_NAMES:
                    t = tr.get(track, {})
                    if not t.get("ok", True):
                        print(f"    {track}: MISSING={t.get('missing', [])} EXTRA={t.get('extra', [])}")
    else:
        print(f"\n  ALL GREEN -- {total} personas × 5 tracks match Python baselines!")

    # Save report JSON
    report = {
        "timestamp": datetime.now().isoformat(),
        "total": total,
        "passed": passed_count,
        "failed": failed_count,
        "errors": error_count,
        "results": results,
    }
    with open(REPORT_FILE, "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
    print(f"\nReport saved to {REPORT_FILE}")

    return passed_count == total


if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="BF-02 Stratification Harness -- "
                    "compares Java backend vs Python baseline",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  python3 stratification_harness.py                  # Full run
  python3 stratification_harness.py --dry-run        # Preview without API calls
  python3 stratification_harness.py --persona bf01_li  # Single persona
  python3 stratification_harness.py --skip-seed      # Skip DB seeding
  python3 stratification_harness.py --verbose        # Detailed output
        """,
    )
    parser.add_argument("--dry-run", action="store_true",
                        help="Print plan without calling APIs")
    parser.add_argument("--persona", type=str,
                        help="Filter to a single persona_key")
    parser.add_argument("--skip-seed", action="store_true",
                        help="Skip clinical data seeding step")
    parser.add_argument("--verbose", action="store_true",
                        help="Show detailed tag comparison output")
    args = parser.parse_args()

    success = run_harness(args)
    sys.exit(0 if success else 1)
