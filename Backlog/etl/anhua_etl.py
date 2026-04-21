#!/usr/bin/env python3
"""
安化县真实医保数据 ETL → HGI 5-Engine data.sql
从 ~20K 参保人中选 30 人，转换为 8 张引擎数据表的 INSERT 语句。

数据源：/Users/qq.huang/HGI-RuleEngine/抽样参保人真实数据库/
输出  ：Backlog/etl/anhua_data.sql

Usage: python3 Backlog/etl/anhua_etl.py
"""

import csv
import re
import random
import os
from datetime import datetime, date, timedelta
from collections import defaultdict
from pathlib import Path

try:
    import openpyxl
except ImportError:
    print("ERROR: openpyxl not installed. Run: pip3 install openpyxl")
    exit(1)

# ═══════════════════════════════════════════════════════════════════
# 0. CONFIG
# ═══════════════════════════════════════════════════════════════════

DATA_DIR = Path("/Users/qq.huang/HGI-RuleEngine/抽样参保人真实数据库")
OUTPUT_FILE = Path(__file__).parent / "anhua_data.sql"
RANDOM_SEED = 42
TODAY = date(2026, 4, 3)
OBSERVATION_YEAR = 2025  # primary year for PDC/annual stats
OBSERVATION_START = date(2025, 1, 1)
OBSERVATION_END = date(2025, 12, 31)

# persona_key prefix
PK_PREFIX = "ah"

# M-code → ICD mapping (from PDC库 Sheet2, 25 included diseases)
M_TO_ICD = {
    "M03904": ("高血压", "I10", "循环系统"),
    "M04601": ("冠心病", "I25", "循环系统"),
    "M01633": ("糖尿病", "E11", "内分泌系统"),
    "M04803": ("脑血管意外", "I63", "循环系统"),
    "M05300": ("慢阻肺", "J44", "呼吸系统"),
    "M05404": ("哮喘", "J45", "呼吸系统"),
    "M02101": ("精神分裂症", "F20", "精神系统"),
    "M02300": ("帕金森", "G20", "神经系统"),
    "M02202": ("抑郁症", "F33", "精神系统"),
    "M02500": ("癫痫", "G40", "神经系统"),
    "M06900": ("类风湿关节炎", "M06", "骨骼肌肉系统"),
    "M00201": ("慢性乙型肝炎", "B18.1", "消化系统"),
    "M00105": ("肺结核", "A15", "呼吸系统"),
    "M07700": ("肾病综合征", "N04", "泌尿系统"),
    "M07102": ("红斑狼疮", "M32", "免疫系统"),
    "M02400": ("阿尔茨海默病", "G30", "神经系统"),
    "M07900": ("前列腺增生", "N40", "泌尿系统"),
    "M03200": ("重症肌无力", "G70", "神经系统"),
    "M03802": ("风心病", "I09", "循环系统"),
    "M04102": ("肺心病", "I27.8", "循环系统"),
    "M06200": ("肝硬化", "K74", "消化系统"),
    "M07200": ("强直性脊柱炎", "M45", "骨骼肌肉系统"),
    "M06000": ("克罗恩病", "K50", "消化系统"),
    "M04000": ("肺动脉高压", "I27.0", "循环系统"),
    "M01002": ("垂体瘤", "D35.2", "内分泌系统"),
}

# M-codes NOT in PDC (excluded diseases) — still map to ICD for chronic_diseases table
M_TO_ICD_NOPDC = {
    "M07801": ("透析", "Z49", "泌尿系统"),
    "M07804": ("腹膜透析", "Z49.2", "泌尿系统"),
    "M00564": ("恶性肿瘤", "C80", "肿瘤"),
    "M08300": ("器官移植", "Z94", "免疫系统"),
    "M01200": ("血友病", "D66", "血液系统"),
    "M05500": ("尘肺病", "J60", "呼吸系统"),
    "M01102": ("再生障碍性贫血", "D61", "血液系统"),
    "M08101": ("子宫内膜异位", "N80", "生殖系统"),
    "M02601": ("脑瘫", "G80", "神经系统"),
    "M00416": ("晚期血吸虫病", "B65", "消化系统"),
    "M00700": ("多发性骨髓瘤", "C90", "血液系统"),
    "M03400": ("植物人家庭病床", "G93.8", "神经系统"),
    "M08202": ("普拉德-威利综合征", "Q87.1", "先天性"),
    "M00597": ("恶性肿瘤晚期恶病质", "C80", "肿瘤"),
    "M01103": ("地中海贫血", "D56", "血液系统"),
    "M01904": ("肝豆状核变性", "E83.0", "代谢系统"),
    "M02900": ("多发性硬化", "G35", "神经系统"),
    "M03117": ("视神经脊髓炎", "G36", "神经系统"),
    "M06706": ("银屑病", "L40", "皮肤系统"),
    "M07105": ("系统性硬化", "M34", "免疫系统"),
    "M01501": ("免疫性血小板减少", "D69.3", "血液系统"),
}

ALL_M_TO_ICD = {**M_TO_ICD, **M_TO_ICD_NOPDC}

# ICD → disease_path mapping (for clinical_checks)
ICD_TO_PATH = {
    "I10": "HTN", "I11": "HTN", "I12": "HTN", "I13": "HTN", "I15": "HTN",
    "E10": "DM", "E11": "DM", "E12": "DM", "E13": "DM", "E14": "DM",
    "I20": "CHD", "I21": "CHD", "I22": "CHD", "I23": "CHD", "I24": "CHD", "I25": "CHD",
    "I60": "CVD", "I61": "CVD", "I62": "CVD", "I63": "CVD", "I64": "CVD",
    "I65": "CVD", "I66": "CVD", "I67": "CVD", "I68": "CVD", "I69": "CVD", "G45": "CVD",
    "J41": "COPD", "J42": "COPD", "J43": "COPD", "J44": "COPD", "J47": "COPD",
}

# Visit type mapping: 安化医疗类别 → HGI visit_type
VISIT_TYPE_MAP = {
    "11": "outpatient",
    "14": "chronic_special",
    "2101": "inpatient",
    "21": "inpatient",
    "41": "pharmacy",
}

# Insurance type mapping: 安化险种类型 → HGI insurance_type
INSURANCE_TYPE_MAP = {
    "310": "职工医保",
    "390": "居民医保",
    "510": "工伤保险",
}

# ── M4 clinical checks hilist_code prefix → check_name ──
M4_HILIST_MAP = {
    "002503020030": "HbA1c",
    "002503070060": "尿微量白蛋白",
    "002503070": "肾功能",
    "003103000": "眼底检查",
    "432503031010000": "血脂",
    "002503030": "血脂",
    "432503051010000": "肝功能",
    "002503050": "肝功能",
    "003107010010": "心电图",
    "002206": "心超",
    "002203020030100": "颈动脉超声",
    "002503060110": "同型半胱氨酸",
    "002503040010": "血钾",
    "003106010010": "肺功能",
    "003106020060000": "血气分析",
    "002102": "颅脑CT/MRI",
    "002503020": "空腹血糖",
    "002501010": "血常规",
}
# Sort by length descending so longer prefixes match first
M4_HILIST_SORTED = sorted(M4_HILIST_MAP.keys(), key=len, reverse=True)

# Per-pathway required checks (all levels combined for simplicity)
PATHWAY_CHECKS = {
    "HTN": ["肾功能", "血脂", "心电图", "尿微量白蛋白", "空腹血糖", "同型半胱氨酸", "颈动脉超声"],
    "DM":  ["HbA1c", "肾功能", "眼底检查", "血脂", "心电图", "颈动脉超声"],
    "CHD": ["血脂", "肝功能", "心电图", "血常规", "心超"],
    "COPD": ["肺功能", "血气分析", "心超"],
    "CVD": ["血脂", "颈动脉超声", "心电图", "同型半胱氨酸"],
}

# ── M5 screening hilist_code prefix → (item_code, item_name, age_rule, lookback_days) ──
M5_RULES = [
    ("001105",          "M5-01", "年度体检",       lambda age, g: True,                    365),
    ("002503020",       "M5-03", "空腹血糖/糖化",   lambda age, g: age >= 40,               365),
    ("002503030",       "M5-04", "血脂筛查",       lambda age, g: age >= 40,               365),
    ("002707",          "M5-05", "宫颈癌筛查",     lambda age, g: 35 <= age <= 64 and g == "女", 730),
    ("002507",          "M5-05", "宫颈癌筛查",     lambda age, g: 35 <= age <= 64 and g == "女", 730),
    ("002501030",       "M5-06", "粪便隐血",       lambda age, g: age >= 50,               365),
    ("003109",          "M5-07", "结肠镜",         lambda age, g: age >= 50,               1825),
    ("002302",          "M5-09", "骨密度",         lambda age, g: (age >= 65 and g == "女") or (age >= 70 and g == "男"), 730),
    ("003103000010000", "M5-10", "视力筛查",       lambda age, g: 6 <= age <= 17,          365),
]

# Gender code mapping
GENDER_MAP = {"1": "男", "2": "女"}

# Chinese surnames for generating names
SURNAMES = ["张", "王", "李", "刘", "陈", "杨", "黄", "赵", "周", "吴",
            "徐", "孙", "马", "朱", "胡", "林", "郭", "何", "罗", "高",
            "谭", "曾", "蒋", "彭", "唐", "戴", "田", "石", "龚", "雷"]


def sql_str(v):
    """Escape a string value for SQL insertion."""
    if v is None:
        return "null"
    s = str(v).replace("'", "''")
    return f"'{s}'"


def sql_val(v):
    """Format a value for SQL (null, bool, number, or string)."""
    if v is None:
        return "null"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (int, float)):
        return str(v)
    return sql_str(v)


def calc_age(birth_date_str):
    """Calculate age from birth date string (YYYY-MM-DD) as of TODAY."""
    try:
        bd = datetime.strptime(birth_date_str.strip()[:10], "%Y-%m-%d").date()
        return (TODAY - bd).days // 365
    except:
        return None


# ═══════════════════════════════════════════════════════════════════
# 1. LOAD CSV / XLSX
# ═══════════════════════════════════════════════════════════════════

def load_csv(filename, encoding="utf-8"):
    """Load a CSV file into list of dicts."""
    path = DATA_DIR / filename
    rows = []
    try:
        with open(path, "r", encoding=encoding) as f:
            reader = csv.DictReader(f)
            for row in reader:
                rows.append(row)
    except UnicodeDecodeError:
        with open(path, "r", encoding="gbk") as f:
            reader = csv.DictReader(f)
            for row in reader:
                rows.append(row)
    return rows


def load_xlsx_sheet(filename, sheet_name=None, sheet_index=0):
    """Load an xlsx sheet into list of dicts."""
    path = DATA_DIR / filename
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    if sheet_name:
        ws = wb[sheet_name]
    else:
        ws = wb.worksheets[sheet_index]
    rows = list(ws.iter_rows(values_only=True))
    wb.close()
    if not rows:
        return []
    headers = [str(h).strip() if h else f"col_{i}" for i, h in enumerate(rows[0])]
    result = []
    for row in rows[1:]:
        d = {}
        for i, h in enumerate(headers):
            d[h] = row[i] if i < len(row) else None
        result.append(d)
    return result


def load_all():
    """Load all data sources."""
    print("[1/10] Loading CSV and XLSX files...")
    data = {}
    data["cbxx"] = load_csv("AH_CBXX.csv")
    print(f"  CBXX: {len(data['cbxx'])} rows")
    data["jsxx"] = load_csv("AH_JSXX.csv")
    print(f"  JSXX: {len(data['jsxx'])} rows")
    data["jzxx"] = load_csv("AH_JZXX 2.csv")
    print(f"  JZXX: {len(data['jzxx'])} rows")
    # FYXX is huge — load only for selected persons later
    data["fyxx_path"] = DATA_DIR / "AH_FYXX.csv"
    data["mtba"] = load_csv("AH_MTBA.csv")
    print(f"  MTBA: {len(data['mtba'])} rows")
    data["drug_catalog"] = load_csv("国家医保药品目录.csv")
    print(f"  Drug catalog: {len(data['drug_catalog'])} rows")
    data["pdc_drugs"] = load_xlsx_sheet("PDC_DDD参考库_v4.0final.xlsx", sheet_index=0)
    print(f"  PDC drugs: {len(data['pdc_drugs'])} rows")
    data["pdc_diseases"] = load_xlsx_sheet("PDC_DDD参考库_v4.0final.xlsx", sheet_index=1)
    print(f"  PDC diseases: {len(data['pdc_diseases'])} rows")
    data["m_codes"] = load_xlsx_sheet("益阳门慢特病种编码.xlsx", sheet_index=0)
    print(f"  M-codes: {len(data['m_codes'])} rows")
    return data


# ═══════════════════════════════════════════════════════════════════
# 2. SELECT 30 PERSONAS
# ═══════════════════════════════════════════════════════════════════

def select_personas(data):
    """Select 30 representative personas from ~20K enrollees."""
    print("\n[2/10] Selecting 30 representative personas...")
    random.seed(RANDOM_SEED)

    # Build person → M-codes mapping
    mtba_by_person = defaultdict(set)
    for row in data["mtba"]:
        pid = row.get("人员编号", "").strip()
        mcode = row.get("门慢门特病种目录代码", "").strip()
        if pid and mcode:
            mtba_by_person[pid].add(mcode)

    # Build person → settlement records mapping (for visit stats)
    jsxx_by_person = defaultdict(list)
    for row in data["jsxx"]:
        pid = row.get("人员编号", "").strip()
        if pid:
            jsxx_by_person[pid].append(row)

    # Build CBXX index by person
    cbxx_by_pid = {}
    for row in data["cbxx"]:
        pid = row.get("人员编号", "").strip()
        if pid:
            cbxx_by_pid[pid] = row

    # Categorize persons
    categories = {
        "healthy": [],       # no MTBA record
        "htn_only": [],      # only M03904
        "dm_only": [],       # only M01633
        "htn_dm": [],        # both M03904 + M01633
        "chd_cvd": [],       # M04601 or M04803
        "copd_asthma": [],   # M05300 or M05404
        "high_cost_ip": [],  # inpatient > 50000
        "child": [],         # age < 18
    }

    for pid, cb in cbxx_by_pid.items():
        age = calc_age(cb.get("出生日期", ""))
        if age is None:
            continue
        mcodes = mtba_by_person.get(pid, set())

        if age < 18:
            categories["child"].append(pid)
        elif not mcodes:
            # Check they have at least some visits (otherwise boring)
            if pid in jsxx_by_person and len(jsxx_by_person[pid]) >= 2:
                categories["healthy"].append(pid)
        else:
            has_htn = "M03904" in mcodes
            has_dm = "M01633" in mcodes
            has_chd = "M04601" in mcodes
            has_cvd = "M04803" in mcodes
            has_copd = "M05300" in mcodes
            has_asthma = "M05404" in mcodes

            if has_htn and has_dm:
                categories["htn_dm"].append(pid)
            elif has_htn and len(mcodes) == 1:
                categories["htn_only"].append(pid)
            elif has_dm and len(mcodes) == 1:
                categories["dm_only"].append(pid)
            elif has_chd or has_cvd:
                categories["chd_cvd"].append(pid)
            elif has_copd or has_asthma:
                categories["copd_asthma"].append(pid)

        # High-cost inpatient check
        for js in jsxx_by_person.get(pid, []):
            med_type = str(js.get("医疗类别", "")).strip()
            try:
                cost = float(js.get("医疗费总额", 0))
            except:
                cost = 0
            if med_type in ("21", "2101") and cost > 50000:
                if pid not in categories["high_cost_ip"]:
                    categories["high_cost_ip"].append(pid)

    # Select from each category
    quotas = {
        "healthy": 5,
        "htn_only": 5,
        "dm_only": 4,
        "htn_dm": 4,
        "chd_cvd": 4,
        "copd_asthma": 3,
        "high_cost_ip": 3,
        "child": 2,
    }

    selected = []
    selected_pids = set()
    for cat, quota in quotas.items():
        pool = [p for p in categories[cat] if p not in selected_pids]
        random.shuffle(pool)
        chosen = pool[:quota]
        for pid in chosen:
            selected_pids.add(pid)
            selected.append((pid, cat))
        print(f"  {cat}: pool={len(categories[cat])}, selected={len(chosen)}")

    # If under 30, fill from healthy
    while len(selected) < 30:
        pool = [p for p in categories["healthy"] if p not in selected_pids]
        if not pool:
            break
        pid = pool[0]
        selected.append((pid, "healthy_extra"))
        selected_pids.add(pid)

    print(f"  Total selected: {len(selected)}")
    return selected


# ═══════════════════════════════════════════════════════════════════
# 3. HEALTH_PROFILES
# ═══════════════════════════════════════════════════════════════════

def gen_health_profiles(selected, data):
    """Generate health_profiles INSERT statements."""
    print("\n[3/10] Generating health_profiles...")
    random.seed(RANDOM_SEED + 3)

    cbxx_by_pid = {r["人员编号"].strip(): r for r in data["cbxx"] if r.get("人员编号")}
    mtba_by_person = defaultdict(set)
    for row in data["mtba"]:
        pid = row.get("人员编号", "").strip()
        mcode = row.get("门慢门特病种目录代码", "").strip()
        if pid and mcode:
            mtba_by_person[pid].add(mcode)

    lines = []
    persona_map = {}  # pid → persona_key + metadata

    for idx, (pid, cat) in enumerate(selected, 1):
        pk = f"{PK_PREFIX}_{idx:03d}"
        cb = cbxx_by_pid.get(pid, {})

        gender_code = str(cb.get("性别", "1")).strip()
        gender = GENDER_MAP.get(gender_code, "男")
        birth = str(cb.get("出生日期", "1990-01-01")).strip()[:10]
        ins_code = str(cb.get("险种类型", "390")).strip()
        ins_type = INSURANCE_TYPE_MAP.get(ins_code, "居民医保")
        ins_id = f"AH{pid[-8:]}"
        age = calc_age(birth)
        mcodes = mtba_by_person.get(pid, set())
        is_chronic = len(mcodes) > 0

        # Generate a name
        surname = SURNAMES[idx % len(SURNAMES)]
        if age and age < 18:
            name = f"{surname}小朋友"
        elif gender == "男":
            name = f"{surname}{'大爷' if age and age >= 65 else '先生'}"
        else:
            name = f"{surname}{'大妈' if age and age >= 65 else '女士'}"

        phone = f"1380000{idx:04d}"

        persona_map[pid] = {
            "pk": pk,
            "gender": gender,
            "birth": birth,
            "age": age,
            "mcodes": mcodes,
            "cat": cat,
            "name": name,
        }

        vals = (pk, name, birth, gender, ins_type, ins_id, phone,
                "self", False, None, is_chronic)
        lines.append(
            f"({sql_val(vals[0])}, {sql_val(vals[1])}, {sql_val(vals[2])}, "
            f"{sql_val(vals[3])}, {sql_val(vals[4])}, {sql_val(vals[5])}, "
            f"{sql_val(vals[6])}, {sql_val(vals[7])}, {sql_val(vals[8])}, "
            f"{sql_val(vals[9])}, {sql_val(vals[10])})"
        )

    print(f"  Generated {len(lines)} health_profiles")
    sql = "INSERT INTO health_profiles (persona_key, name, birth_date, gender, insurance_type, insurance_id, phone, relation, is_ltc_eligible, ltc_level, is_chronic_disease) VALUES\n"
    sql += ",\n".join(lines) + ";\n"
    return sql, persona_map


# ═══════════════════════════════════════════════════════════════════
# 4. CHRONIC_DISEASES
# ═══════════════════════════════════════════════════════════════════

def gen_chronic_diseases(persona_map, data):
    """Generate chronic_diseases INSERT statements from MTBA."""
    print("\n[4/10] Generating chronic_diseases...")

    mtba_by_person = defaultdict(list)
    for row in data["mtba"]:
        pid = row.get("人员编号", "").strip()
        mcode = row.get("门慢门特病种目录代码", "").strip()
        mname = row.get("门慢门特病种名称", "").strip()
        if pid and mcode:
            mtba_by_person[pid].append((mcode, mname))

    lines = []
    for pid, info in persona_map.items():
        pk = info["pk"]
        entries = mtba_by_person.get(pid, [])
        seen = set()
        for mcode, mname in entries:
            if mcode in seen:
                continue
            seen.add(mcode)
            if mcode in ALL_M_TO_ICD:
                disease_name, icd, system_cat = ALL_M_TO_ICD[mcode]
            else:
                disease_name = mname or f"未知病种({mcode})"
                icd = "R69"  # unspecified
                system_cat = "其他"

            # Severity heuristic: multi-disease = moderate+, single = mild
            severity = "mild"
            if len(entries) >= 3:
                severity = "severe"
            elif len(entries) >= 2:
                severity = "moderate"

            desc = mname or disease_name
            lines.append(
                f"({sql_val(pk)}, {sql_val(disease_name)}, {sql_val(icd)}, "
                f"{sql_val(severity)}, {sql_val(desc)}, {sql_val(system_cat)})"
            )

    print(f"  Generated {len(lines)} chronic_diseases rows")
    if not lines:
        return ""
    sql = "INSERT INTO chronic_diseases (persona_key, disease_name, icd_code, severity, description, system_category) VALUES\n"
    sql += ",\n".join(lines) + ";\n"
    return sql


# ═══════════════════════════════════════════════════════════════════
# 5. MEDICAL_VISIT_RECORDS
# ═══════════════════════════════════════════════════════════════════

def gen_medical_visits(persona_map, data):
    """Generate medical_visit_records from JSXX + JZXX."""
    print("\n[5/10] Generating medical_visit_records...")

    # Build JZXX lookup for ICD codes by visit ID
    jzxx_icd = {}
    for row in data["jzxx"]:
        vid = row.get("就诊ID", "").strip()
        icd = (row.get("住院主诊断代码") or "").strip()
        if vid and icd:
            jzxx_icd[vid] = icd

    lines = []
    for row in data["jsxx"]:
        pid = row.get("人员编号", "").strip()
        if pid not in persona_map:
            continue
        pk = persona_map[pid]["pk"]

        vid = row.get("就诊ID", "").strip()
        med_type = str(row.get("医疗类别", "")).strip()
        visit_type = VISIT_TYPE_MAP.get(med_type, "outpatient")

        # Skip pharmacy visits (not meaningful for visit records)
        if visit_type == "pharmacy":
            continue

        visit_date = str(row.get("开始日期", row.get("结算时间", "2025-06-01"))).strip()[:10]
        hospital = str(row.get("定点医药机构名称", "")).strip()[:50]

        try:
            total_cost = round(float(row.get("医疗费总额", 0) or 0), 2)
        except:
            total_cost = 0
        try:
            pool_paid = round(float(row.get("基金支付总额", 0) or 0), 2)
        except:
            pool_paid = 0
        try:
            account_paid = round(float(row.get("个人账户支出", 0) or 0), 2)
        except:
            account_paid = 0
        cash_paid = round(total_cost - pool_paid - account_paid, 2)
        if cash_paid < 0:
            cash_paid = 0

        icd_code = jzxx_icd.get(vid, None)
        # Also try JSXX 病种编码 if it looks like ICD
        if not icd_code:
            bz = str(row.get("病种编码", "")).strip()
            if bz and not bz.startswith("M"):
                icd_code = bz

        lines.append(
            f"({sql_val(pk)}, {sql_val(visit_date)}, {sql_val(hospital)}, "
            f"{sql_val(visit_type)}, {sql_val(icd_code)}, "
            f"{sql_val(total_cost)}, {sql_val(pool_paid)}, {sql_val(account_paid)}, {sql_val(cash_paid)})"
        )

    # Limit to max 50 visits per persona to keep SQL manageable
    visit_count = defaultdict(int)
    filtered = []
    for line in lines:
        pk = line.split(",")[0].strip("( '")
        visit_count[pk] += 1
        if visit_count[pk] <= 50:
            filtered.append(line)

    print(f"  Generated {len(filtered)} medical_visit_records (from {len(lines)} total, capped at 50/person)")
    if not filtered:
        return ""
    sql = "INSERT INTO medical_visit_records (persona_key, visit_date, hospital_name, visit_type, icd_code, total_cost, pool_paid, account_paid, cash_paid) VALUES\n"
    sql += ",\n".join(filtered) + ";\n"
    return sql


# ═══════════════════════════════════════════════════════════════════
# 6. ANNUAL_INSURANCE_STATS
# ═══════════════════════════════════════════════════════════════════

def gen_annual_stats(persona_map, data):
    """Generate annual_insurance_stats by aggregating JSXX per year."""
    print("\n[6/10] Generating annual_insurance_stats...")

    # Aggregate per (pid, year)
    stats = defaultdict(lambda: {
        "op_visits": 0, "op_total_cost": 0, "admissions": 0, "ip_total_cost": 0,
        "op_oop": 0, "ip_oop": 0, "oop_total": 0,
    })

    for row in data["jsxx"]:
        pid = row.get("人员编号", "").strip()
        if pid not in persona_map:
            continue

        settle_time = str(row.get("结算时间", row.get("开始日期", "2025-01-01"))).strip()[:4]
        try:
            year = int(settle_time)
        except:
            year = 2025

        med_type = str(row.get("医疗类别", "")).strip()
        try:
            total = float(row.get("医疗费总额", 0) or 0)
        except:
            total = 0
        try:
            fund = float(row.get("基金支付总额", 0) or 0)
        except:
            fund = 0
        try:
            personal = float(row.get("个人支付金额", 0) or 0)
        except:
            personal = 0

        key = (pid, year)
        s = stats[key]

        if med_type in ("21", "2101"):
            s["admissions"] += 1
            s["ip_total_cost"] += total
            s["ip_oop"] += personal
        elif med_type != "41":  # skip pharmacy for OP count
            s["op_visits"] += 1
            s["op_total_cost"] += total
            s["op_oop"] += personal

        s["oop_total"] += personal

    lines = []
    for (pid, year), s in stats.items():
        pk = persona_map[pid]["pk"]
        mcodes = persona_map[pid]["mcodes"]
        has_htn = "M03904" in mcodes
        has_dm = "M01633" in mcodes
        has_cad = "M04601" in mcodes

        oop_total = round(s["oop_total"], 2)
        # Simplified: oop_within_pi = min(oop, 20000), above = rest
        oop_within = round(min(oop_total, 20000), 2)
        oop_above = round(max(0, oop_total - 20000), 2)

        # Simplified expected_annual_cost and disease_mult
        total_cost = round(s["op_total_cost"] + s["ip_total_cost"], 2)
        expected = round(total_cost * 1.1, 2)  # +10% margin
        disease_count = len(mcodes)
        disease_mult = 1.0 + disease_count * 0.5 if disease_count else 1.0

        lines.append(
            f"({sql_val(pk)}, {year}, {s['op_visits']}, {round(s['op_total_cost'],2)}, "
            f"{s['admissions']}, {round(s['ip_total_cost'],2)}, "
            f"{round(s['op_oop'],2)}, {round(s['ip_oop'],2)}, 0, {oop_total}, "
            f"{oop_within}, {oop_above}, "
            f"{sql_val(has_htn)}, {sql_val(has_dm)}, {sql_val(has_cad)}, "
            f"{expected}, {disease_mult})"
        )

    print(f"  Generated {len(lines)} annual_insurance_stats rows")
    if not lines:
        return ""
    sql = "INSERT INTO annual_insurance_stats (persona_key, stat_year, op_visits, op_total_cost, admissions, ip_total_cost, op_oop, ip_oop, oy_oop, oop_total, oop_within_pi, oop_above_pi, has_htn, has_dm, has_cad, expected_annual_cost, disease_mult) VALUES\n"
    sql += ",\n".join(lines) + ";\n"
    return sql


# ═══════════════════════════════════════════════════════════════════
# 7. PDC CALCULATION → MEDICATION_RECORDS
# ═══════════════════════════════════════════════════════════════════

def parse_spec_mg(spec_str):
    """Extract numeric value in mg from a specification string like '10mg', '0.25g', '500ug'."""
    if not spec_str:
        return None
    spec_str = str(spec_str).strip()
    # Try common patterns
    m = re.search(r'([\d.]+)\s*(mg|g|ug|μg|mcg)', spec_str, re.IGNORECASE)
    if m:
        val = float(m.group(1))
        unit = m.group(2).lower()
        if unit == "g":
            val *= 1000
        elif unit in ("ug", "μg", "mcg"):
            val /= 1000
        return val
    # Try just a number
    m = re.search(r'([\d.]+)', spec_str)
    if m:
        return float(m.group(1))
    return None


def gen_medication_records(persona_map, data):
    """Calculate PDC from FYXX + drug catalog + PDC reference → medication_records."""
    print("\n[7/10] Calculating PDC and generating medication_records...")

    selected_pids = set(persona_map.keys())

    # Build PDC drug lookup: 医保编码前缀 → (DDD, M编码, disease_name)
    pdc_drug_map = {}
    for row in data["pdc_drugs"]:
        prefix = str(row.get("医保编码前缀", "") or "").strip()
        ddd_raw = row.get("DDD值", None)
        mcode = str(row.get("门慢特M编码", "") or "").strip()
        disease = str(row.get("病种分类", "") or "").strip()
        if prefix and ddd_raw and ddd_raw != "--":
            try:
                ddd = float(ddd_raw)
                if ddd > 0:
                    pdc_drug_map[prefix] = (ddd, mcode, disease)
            except:
                pass
    print(f"  PDC drug prefixes loaded: {len(pdc_drug_map)}")

    # Build drug catalog lookup: 收费项目编码 → (注册规格, 最小包装数量)
    drug_cat = {}
    for row in data["drug_catalog"]:
        code = str(row.get("收费项目编码", "") or "").strip()
        spec = str(row.get("注册规格", "") or "").strip()
        try:
            pkg = int(float(row.get("最小包装数量", 1) or 1))
        except:
            pkg = 1
        if code:
            drug_cat[code] = (spec, pkg)

    # Scan FYXX for selected persons, drugs only (目录类别 = 101)
    # Collect prescriptions: (pid, mcode) → [(fill_date, days_supply), ...]
    prescriptions = defaultdict(list)
    fyxx_count = 0
    drug_match_count = 0

    print("  Scanning FYXX for drug records (this may take a moment)...")
    fyxx_path = data["fyxx_path"]
    try:
        f = open(fyxx_path, "r", encoding="utf-8")
    except UnicodeDecodeError:
        f = open(fyxx_path, "r", encoding="gbk")

    reader = csv.DictReader(f)
    for row in reader:
        # We need to join via JSXX to get person ID
        # FYXX has 就诊ID → JSXX has 就诊ID + 人员编号
        # For efficiency, we'll collect visit_ids first, then filter
        fyxx_count += 1

    f.close()

    # First build visit_id → pid mapping for selected persons
    visit_to_pid = {}
    for row in data["jsxx"]:
        pid = row.get("人员编号", "").strip()
        vid = row.get("就诊ID", "").strip()
        if pid in selected_pids and vid:
            visit_to_pid[vid] = pid
    print(f"  Visit-to-person mappings: {len(visit_to_pid)}")

    # Now scan FYXX again, only processing rows for our selected persons
    try:
        f = open(fyxx_path, "r", encoding="utf-8")
    except UnicodeDecodeError:
        f = open(fyxx_path, "r", encoding="gbk")

    reader = csv.DictReader(f)
    for row in reader:
        vid = str(row.get("就诊ID", "")).strip()
        pid = visit_to_pid.get(vid)
        if not pid:
            continue

        list_type = str(row.get("目录类别", "")).strip()
        if list_type != "101":  # only western medicine
            continue

        hilist_code = str(row.get("医保目录编码", row.get("医疗目录编码", ""))).strip()
        if not hilist_code:
            continue

        # Match against PDC drug prefixes
        matched_prefix = None
        for prefix, (ddd, mcode, disease) in pdc_drug_map.items():
            if hilist_code.startswith(prefix):
                matched_prefix = prefix
                break
        if not matched_prefix:
            continue

        ddd, mcode, disease = pdc_drug_map[matched_prefix]
        drug_match_count += 1

        # Get spec and package from drug catalog
        catalog_entry = drug_cat.get(hilist_code)
        if catalog_entry:
            spec_str, min_pkg = catalog_entry
        else:
            # Try the 规格 field from FYXX itself
            spec_str = str(row.get("规格", "")).strip()
            min_pkg = 1

        spec_mg = parse_spec_mg(spec_str)
        if spec_mg is None or spec_mg <= 0:
            spec_mg = ddd  # fallback: assume 1 DDD per unit

        try:
            qty = float(row.get("数量", 1) or 1)
        except:
            qty = 1

        days_supply = round(spec_mg * min_pkg * qty / ddd)
        if days_supply <= 0:
            days_supply = 1
        if days_supply > 365:
            days_supply = 90  # cap unreasonable values

        # Fill date from visit
        fill_date_str = str(row.get("费用发生时间", "2025-06-01")).strip()[:10]
        try:
            fill_date = datetime.strptime(fill_date_str, "%Y-%m-%d").date()
        except:
            fill_date = date(2025, 6, 1)

        prescriptions[(pid, mcode)].append((fill_date, days_supply))

    f.close()
    print(f"  Drug matches found: {drug_match_count}")

    # Calculate PDC per (pid, mcode)
    lines = []
    for (pid, mcode), fills in prescriptions.items():
        pk = persona_map[pid]["pk"]

        # Filter to observation period
        fills_in_period = [(d, ds) for d, ds in fills if OBSERVATION_START <= d <= OBSERVATION_END]
        if len(fills_in_period) < 2:
            continue

        # Sort by date
        fills_in_period.sort()

        # Check treatment span >= 91 days
        first_fill = fills_in_period[0][0]
        last_fill = fills_in_period[-1][0]
        span = (last_fill - first_fill).days
        if span < 91:
            continue

        # Calculate covered days using carry-forward method
        # Each fill covers [fill_date, fill_date + days_supply)
        # Overlapping days carry forward
        covered = set()
        for fill_date, ds in fills_in_period:
            start = fill_date
            for d in range(ds):
                day = start + timedelta(days=d)
                if OBSERVATION_START <= day <= OBSERVATION_END:
                    covered.add(day)

        pdc = len(covered) / 365.0
        pdc = round(min(pdc, 1.0), 3)

        # Get disease info
        if mcode in ALL_M_TO_ICD:
            disease_name, icd, _ = ALL_M_TO_ICD[mcode]
        else:
            disease_name = mcode
            icd = "R69"

        lines.append(
            f"({sql_val(pk)}, {sql_val(icd)}, {sql_val(disease_name)}, {pdc}, true)"
        )

    print(f"  Generated {len(lines)} medication_records (PDC)")
    if not lines:
        return "", {}
    sql = "INSERT INTO medication_records (persona_key, icd_code, disease_name, pdc_ratio, is_mandatory) VALUES\n"
    sql += ",\n".join(lines) + ";\n"
    return sql, prescriptions


# ═══════════════════════════════════════════════════════════════════
# 8. CLINICAL_CHECKS (M4)
# ═══════════════════════════════════════════════════════════════════

def load_fyxx_diagnostics(data, persona_map):
    """Load FYXX diagnostic items (目录类别=201) for selected persons, return {pid: [(hilist_code, date), ...]}."""
    print("  Scanning FYXX for diagnostic items (201)...")
    selected_pids = set(persona_map.keys())

    visit_to_pid = {}
    for row in data["jsxx"]:
        pid = row.get("人员编号", "").strip()
        vid = row.get("就诊ID", "").strip()
        if pid in selected_pids and vid:
            visit_to_pid[vid] = pid

    diag_items = defaultdict(list)
    fyxx_path = data["fyxx_path"]
    try:
        f = open(fyxx_path, "r", encoding="utf-8")
    except UnicodeDecodeError:
        f = open(fyxx_path, "r", encoding="gbk")

    reader = csv.DictReader(f)
    for row in reader:
        vid = str(row.get("就诊ID", "")).strip()
        pid = visit_to_pid.get(vid)
        if not pid:
            continue

        list_type = str(row.get("目录类别", "")).strip()
        if list_type != "201":
            continue

        hilist_code = str(row.get("医保目录编码", row.get("医疗目录编码", ""))).strip()
        if not hilist_code:
            continue

        date_str = str(row.get("费用发生时间", "2025-06-01")).strip()[:10]
        try:
            item_date = datetime.strptime(date_str, "%Y-%m-%d").date()
        except:
            item_date = date(2025, 6, 1)

        diag_items[pid].append((hilist_code, item_date))

    f.close()
    total = sum(len(v) for v in diag_items.values())
    print(f"  Loaded {total} diagnostic items for {len(diag_items)} persons")
    return diag_items


def match_m4_check(hilist_code):
    """Match a hilist_code against M4 prefix table. Return check_name or None."""
    for prefix in M4_HILIST_SORTED:
        if hilist_code.startswith(prefix):
            return M4_HILIST_MAP[prefix]
    return None


def gen_clinical_checks(persona_map, data, diag_items):
    """Generate clinical_checks from FYXX diagnostic items."""
    print("\n[8/10] Generating clinical_checks (M4)...")

    cutoff = TODAY - timedelta(days=365)

    lines = []
    m4_completed = defaultdict(set)  # pid → set of completed check hilist prefixes

    for pid, info in persona_map.items():
        pk = info["pk"]
        mcodes = info["mcodes"]

        # Determine which pathways this person is on
        person_paths = set()
        for mcode in mcodes:
            if mcode in ALL_M_TO_ICD:
                _, icd, _ = ALL_M_TO_ICD[mcode]
                icd_prefix = icd.split(".")[0]
                if icd_prefix in ICD_TO_PATH:
                    person_paths.add(ICD_TO_PATH[icd_prefix])

        if not person_paths:
            continue

        # Find which checks this person has completed
        items = diag_items.get(pid, [])
        completed_checks = set()
        completed_prefixes = set()
        for hilist_code, item_date in items:
            if item_date < cutoff:
                continue
            check_name = match_m4_check(hilist_code)
            if check_name:
                completed_checks.add(check_name)
                # Track which prefixes were matched (for M5 exclusion)
                for prefix in M4_HILIST_SORTED:
                    if hilist_code.startswith(prefix):
                        completed_prefixes.add(prefix)
                        break

        m4_completed[pid] = completed_prefixes

        # Generate rows for each pathway × required check
        for path in person_paths:
            required = PATHWAY_CHECKS.get(path, [])
            # Determine risk level (simplified: use # of diseases)
            n_diseases = len(mcodes)
            level = "L1" if n_diseases <= 1 else ("L2" if n_diseases <= 2 else "L3")
            disease_path = f"{path}_{level}"

            for check_name in required:
                is_completed = check_name in completed_checks
                lines.append(
                    f"({sql_val(pk)}, {sql_val(disease_path)}, "
                    f"{sql_val(check_name)}, {sql_val(check_name)}, {sql_val(is_completed)})"
                )

    print(f"  Generated {len(lines)} clinical_checks rows")
    if not lines:
        return "", {}
    sql = "INSERT INTO clinical_checks (persona_key, disease_path, check_code, check_name, is_completed) VALUES\n"
    sql += ",\n".join(lines) + ";\n"
    return sql, m4_completed


# ═══════════════════════════════════════════════════════════════════
# 9. SCREENING_RECORDS (M5)
# ═══════════════════════════════════════════════════════════════════

def gen_screening(persona_map, data, diag_items, m4_completed):
    """Generate screening_records from FYXX diagnostic items."""
    print("\n[9/10] Generating screening_records (M5)...")

    lines = []
    for pid, info in persona_map.items():
        pk = info["pk"]
        age = info["age"]
        gender = info["gender"]
        if age is None:
            continue

        items = diag_items.get(pid, [])
        m4_prefixes = m4_completed.get(pid, set())

        # For each M5 rule, check if eligible and if completed
        seen_items = set()
        for prefix, item_code, item_name, age_rule, lookback in M5_RULES:
            if not age_rule(age, gender):
                continue
            if item_code in seen_items:
                continue  # don't duplicate (e.g., two prefixes for 宫颈癌筛查)

            # Skip if M4 already scored this prefix
            if prefix in m4_prefixes:
                continue

            cutoff = TODAY - timedelta(days=lookback)
            is_completed = False
            for hilist_code, item_date in items:
                if item_date < cutoff:
                    continue
                if hilist_code.startswith(prefix):
                    is_completed = True
                    break

            seen_items.add(item_code)
            lines.append(
                f"({sql_val(pk)}, {sql_val(item_code)}, {sql_val(item_name)}, {sql_val(is_completed)})"
            )

    print(f"  Generated {len(lines)} screening_records rows")
    if not lines:
        return ""
    sql = "INSERT INTO screening_records (persona_key, item_code, item_name, is_completed) VALUES\n"
    sql += ",\n".join(lines) + ";\n"
    return sql


# ═══════════════════════════════════════════════════════════════════
# 10. VITAL_MEASUREMENTS (MOCK)
# ═══════════════════════════════════════════════════════════════════

def gen_vital_mock(persona_map):
    """Generate MOCK vital_measurements based on chronic disease type."""
    print("\n[10/10] Generating vital_measurements (MOCK)...")
    random.seed(RANDOM_SEED + 10)

    lines = []
    for pid, info in persona_map.items():
        pk = info["pk"]
        mcodes = info["mcodes"]
        has_htn = "M03904" in mcodes
        has_dm = "M01633" in mcodes
        has_chd = "M04601" in mcodes
        is_healthy = len(mcodes) == 0

        measured_at = "2026-03-15 09:00:00"

        if has_htn or has_chd:
            sys = random.randint(130, 165)
            dia = random.randint(80, 100)
            lines.append(
                f"({sql_val(pk)}, 'blood_pressure', {sys}, {dia}, 'mmHg', '社区卫生中心', '{measured_at}')"
            )
        elif is_healthy:
            sys = random.randint(110, 128)
            dia = random.randint(68, 82)
            lines.append(
                f"({sql_val(pk)}, 'blood_pressure', {sys}, {dia}, 'mmHg', '社区卫生中心', '{measured_at}')"
            )

        if has_dm:
            glucose = round(random.uniform(5.5, 11.0), 1)
            lines.append(
                f"({sql_val(pk)}, 'blood_glucose', {glucose}, null, 'mmol/L', '社区卫生中心', '{measured_at}')"
            )

        if has_chd:
            ldl = round(random.uniform(2.5, 4.5), 1)
            lines.append(
                f"({sql_val(pk)}, 'cholesterol', {ldl}, null, 'mmol/L', '社区卫生中心', '{measured_at}')"
            )

    print(f"  Generated {len(lines)} vital_measurements rows (MOCK)")
    if not lines:
        return ""
    sql = "INSERT INTO vital_measurements (persona_key, metric_type, value1, value2, unit, source, measured_at) VALUES\n"
    sql += ",\n".join(lines) + ";\n"
    return sql


# ═══════════════════════════════════════════════════════════════════
# MAIN
# ═══════════════════════════════════════════════════════════════════

def main():
    print("=" * 60)
    print("安化真实数据 ETL → HGI 5-Engine data.sql")
    print("=" * 60)

    # Step 1: Load
    data = load_all()

    # Step 2: Select personas
    selected = select_personas(data)

    # Step 3: Health profiles
    sql_profiles, persona_map = gen_health_profiles(selected, data)

    # Step 4: Chronic diseases
    sql_chronic = gen_chronic_diseases(persona_map, data)

    # Step 5: Medical visits
    sql_visits = gen_medical_visits(persona_map, data)

    # Step 6: Annual stats
    sql_annual = gen_annual_stats(persona_map, data)

    # Step 7: PDC → medication records
    sql_meds, prescriptions = gen_medication_records(persona_map, data)

    # Step 8+9: Load FYXX diagnostics once, use for both M4 and M5
    diag_items = load_fyxx_diagnostics(data, persona_map)

    # Step 8: Clinical checks (M4)
    sql_checks, m4_completed = gen_clinical_checks(persona_map, data, diag_items)

    # Step 9: Screening records (M5)
    sql_screening = gen_screening(persona_map, data, diag_items, m4_completed)

    # Step 10: Vital measurements (MOCK)
    sql_vitals = gen_vital_mock(persona_map)

    # Write output
    print("\n" + "=" * 60)
    print("Writing SQL output...")

    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        f.write("-- ═══════════════════════════════════════════════════════════\n")
        f.write("-- 安化县真实医保数据 (30 人) — 自动生成，请勿手动修改\n")
        f.write(f"-- Generated: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}\n")
        f.write("-- ═══════════════════════════════════════════════════════════\n\n")

        f.write("-- 1. health_profiles\n")
        f.write(sql_profiles + "\n")

        if sql_chronic:
            f.write("-- 2. chronic_diseases\n")
            f.write(sql_chronic + "\n")

        if sql_visits:
            f.write("-- 3. medical_visit_records\n")
            f.write(sql_visits + "\n")

        if sql_annual:
            f.write("-- 4. annual_insurance_stats\n")
            f.write(sql_annual + "\n")

        if sql_meds:
            f.write("-- 5. medication_records (PDC)\n")
            f.write(sql_meds + "\n")

        if sql_checks:
            f.write("-- 6. clinical_checks (M4)\n")
            f.write(sql_checks + "\n")

        if sql_screening:
            f.write("-- 7. screening_records (M5)\n")
            f.write(sql_screening + "\n")

        if sql_vitals:
            f.write("-- 8. vital_measurements (MOCK)\n")
            f.write(sql_vitals + "\n")

    print(f"\nOutput written to: {OUTPUT_FILE}")

    # Summary
    print("\n" + "=" * 60)
    print("SUMMARY")
    print("=" * 60)
    print(f"  Personas:            {len(persona_map)}")
    for pid, info in sorted(persona_map.items(), key=lambda x: x[1]["pk"]):
        diseases = ", ".join(ALL_M_TO_ICD[m][0] for m in info["mcodes"] if m in ALL_M_TO_ICD) or "健康"
        print(f"    {info['pk']}: {info['name']} ({info['age']}岁, {info['gender']}, {info['cat']}) — {diseases}")

    print(f"\n  SQL file size: {os.path.getsize(OUTPUT_FILE) / 1024:.1f} KB")
    print("  Done!")


if __name__ == "__main__":
    main()
