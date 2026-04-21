#!/usr/bin/env python3
"""
P1-B: Targeted Expansion — 3 focused test groups from Anhua 20K dataset.

Group 1: Stroke/CBVD (20-25 people) — I60-I69 subtypes, varying severity
Group 2: Sparse-data chronic (30 people) — HTN/DM/COPD/CHD with few/no visits
Group 3: Multi-pathway (15 people) — 2+ disease M-codes, varied combos

Total: ~65-70 people → ah_031 ~ ah_100

Usage: python3 Backlog/etl/anhua_targeted_sample.py
Output: Backlog/etl/anhua_targeted_data.sql
"""

import sys
import os
sys.path.insert(0, os.path.dirname(__file__))

from anhua_etl import (
    load_all, load_fyxx_diagnostics,
    gen_health_profiles, gen_chronic_diseases, gen_medical_visits,
    gen_annual_stats, gen_medication_records, gen_clinical_checks,
    gen_screening, gen_vital_mock,
    calc_age, ALL_M_TO_ICD, M_TO_ICD, GENDER_MAP,
    PK_PREFIX, RANDOM_SEED, DATA_DIR,
    sql_str, sql_val
)
from collections import defaultdict
from pathlib import Path
from datetime import datetime
import random

OUTPUT_FILE = Path(__file__).parent / "anhua_targeted_data.sql"
START_INDEX = 31  # ah_031 onwards

# CBVD-related M-codes
CBVD_M_CODES = {"M04803"}  # 脑血管意外

# High-risk M-codes (for sparse-data group)
HIGH_RISK_M_CODES = {"M04601", "M04803", "M05300"}  # CHD, CBVD, COPD

# Common chronic M-codes
COMMON_CHRONIC = {"M03904", "M01633", "M04601", "M04803", "M05300", "M05404"}


def select_targeted(data, existing_pids):
    """Select ~65-70 personas in 3 targeted groups."""
    print("\n[2/10] Targeted selection: 3 groups...")
    random.seed(RANDOM_SEED + 100)

    # Build indexes
    mtba_by_person = defaultdict(set)
    for row in data["mtba"]:
        pid = row.get("人员编号", "").strip()
        mcode = row.get("门慢门特病种目录代码", "").strip()
        if pid and mcode:
            mtba_by_person[pid].add(mcode)

    jsxx_by_person = defaultdict(list)
    for row in data["jsxx"]:
        pid = row.get("人员编号", "").strip()
        if pid:
            jsxx_by_person[pid].append(row)

    cbxx_by_pid = {}
    for row in data["cbxx"]:
        pid = row.get("人员编号", "").strip()
        if pid:
            cbxx_by_pid[pid] = row

    selected = []
    used_pids = set(existing_pids)

    def pick(pool, n, group_name):
        available = [p for p in pool if p not in used_pids]
        random.shuffle(available)
        chosen = available[:n]
        for pid in chosen:
            used_pids.add(pid)
            selected.append((pid, group_name))
        print(f"  {group_name}: pool={len(pool)}, available={len(available)}, selected={len(chosen)}")
        return chosen

    # ── Group 1: Stroke/CBVD (25 people) ──
    # Subcategories by ICD prefix
    cbvd_all = []
    for pid, mcodes in mtba_by_person.items():
        if pid not in cbxx_by_pid:
            continue
        if CBVD_M_CODES & mcodes:
            cbvd_all.append(pid)

    # Separate: CBVD-only vs CBVD+other
    cbvd_only = [p for p in cbvd_all if len(mtba_by_person[p] & COMMON_CHRONIC) == 1]
    cbvd_combo = [p for p in cbvd_all if len(mtba_by_person[p] & COMMON_CHRONIC) > 1]

    # Also find people with high-cost inpatient for CBVD ICD codes
    cbvd_high_cost = []
    for pid in cbvd_all:
        for js in jsxx_by_person.get(pid, []):
            med_type = str(js.get("医疗类别", "")).strip()
            try:
                cost = float(js.get("医疗费总额", 0))
            except:
                cost = 0
            if med_type in ("21", "2101") and cost > 30000:
                cbvd_high_cost.append(pid)
                break

    # CBVD with few visits (sparse)
    cbvd_sparse = [p for p in cbvd_all if len(jsxx_by_person.get(p, [])) <= 3]

    pick(cbvd_only, 8, "cbvd_only")
    pick(cbvd_combo, 6, "cbvd_combo")
    pick(cbvd_high_cost, 5, "cbvd_high_cost")
    pick(cbvd_sparse, 6, "cbvd_sparse")

    # ── Group 2: Sparse-data chronic (30 people) ──
    # Criteria: has chronic M-code but ≤ 5 total settlement records
    sparse_htn = []
    sparse_dm = []
    sparse_copd_chd = []
    sparse_other = []

    for pid, mcodes in mtba_by_person.items():
        if pid not in cbxx_by_pid:
            continue
        visit_count = len(jsxx_by_person.get(pid, []))
        if visit_count > 5:
            continue  # not sparse
        if not mcodes:
            continue

        if "M03904" in mcodes and len(mcodes) == 1:
            sparse_htn.append(pid)
        elif "M01633" in mcodes and len(mcodes) == 1:
            sparse_dm.append(pid)
        elif mcodes & {"M04601", "M05300"}:
            sparse_copd_chd.append(pid)
        else:
            sparse_other.append(pid)

    pick(sparse_htn, 10, "sparse_htn")
    pick(sparse_dm, 8, "sparse_dm")
    pick(sparse_copd_chd, 7, "sparse_copd_chd")
    pick(sparse_other, 5, "sparse_other")

    # ── Group 3: Multi-pathway (15 people) ──
    # Criteria: 2+ different chronic M-codes from COMMON_CHRONIC set
    multi_pw = []
    for pid, mcodes in mtba_by_person.items():
        if pid not in cbxx_by_pid:
            continue
        chronic_count = len(mcodes & COMMON_CHRONIC)
        if chronic_count >= 2:
            multi_pw.append((pid, chronic_count))

    # Sort by disease count descending (most complex first)
    multi_pw.sort(key=lambda x: -x[1])
    multi_pids = [p[0] for p in multi_pw]

    # Sub-select: 3+ diseases and 2 diseases
    multi_3plus = [p for p, c in multi_pw if c >= 3]
    multi_2 = [p for p, c in multi_pw if c == 2]

    pick(multi_3plus, 5, "multi_3plus")
    pick(multi_2, 10, "multi_2diseases")

    print(f"\n  Total targeted selection: {len(selected)} personas")
    return selected


def main():
    print("=" * 60)
    print("P1-B: Targeted Expansion ETL")
    print("=" * 60)

    # Step 1: Load data
    data = load_all()

    # Get existing ah_001-ah_030 PIDs to exclude
    # We stored them with the original ETL — read from the generated SQL
    from anhua_etl import select_personas
    random.seed(RANDOM_SEED)
    orig_selected = select_personas(data)
    existing_pids = {pid for pid, _ in orig_selected}
    print(f"  Excluding {len(existing_pids)} existing personas")

    # Step 2: Targeted selection
    selected = select_targeted(data, existing_pids)

    # Reindex to start from ah_031
    # Override PK_PREFIX generation by renumbering
    reindexed = []
    for idx, (pid, cat) in enumerate(selected, START_INDEX):
        reindexed.append((pid, cat))

    # Monkey-patch the index start for gen_health_profiles
    import anhua_etl
    old_pk_prefix = anhua_etl.PK_PREFIX

    # Generate all SQL sections using existing ETL functions
    # We need to override the persona key generation to start at ah_031
    # The easiest way: temporarily modify selected to include index info

    # Actually, gen_health_profiles uses enumerate(selected, 1) internally
    # We need to patch it. Let me generate persona_map manually.

    print("\n[3/10] Generating health_profiles...")
    random.seed(RANDOM_SEED + 103)

    cbxx_by_pid = {r["人员编号"].strip(): r for r in data["cbxx"] if r.get("人员编号")}
    mtba_by_person = defaultdict(set)
    for row in data["mtba"]:
        pid = row.get("人员编号", "").strip()
        mcode = row.get("门慢门特病种目录代码", "").strip()
        if pid and mcode:
            mtba_by_person[pid].add(mcode)

    from anhua_etl import SURNAMES, INSURANCE_TYPE_MAP

    lines = []
    persona_map = {}

    for idx, (pid, cat) in enumerate(selected, START_INDEX):
        pk = f"{PK_PREFIX}_{idx:03d}"
        cb = cbxx_by_pid.get(pid, {})

        birth = cb.get("出生日期", "2000-01-01")[:10]
        age = calc_age(birth) or 40
        gender_code = str(cb.get("性别", "1")).strip()
        gender = GENDER_MAP.get(gender_code, "男")
        ins_type_code = str(cb.get("险种类型", "310")).strip()
        ins_type = INSURANCE_TYPE_MAP.get(ins_type_code, "职工医保")
        ins_id = cb.get("人员编号", pid)

        name_idx = (idx - 1) % len(SURNAMES)
        suffix = "先生" if gender == "男" else "女士"
        name = SURNAMES[name_idx] + suffix

        mcodes = mtba_by_person.get(pid, set())
        is_chronic = len(mcodes) > 0

        phone = f"138{random.randint(10000000, 99999999)}"
        relation = "本人"

        persona_map[pid] = {
            "pk": pk, "name": name, "age": age, "gender": gender,
            "birth": birth, "ins_type": ins_type, "ins_id": ins_id,
            "mcodes": mcodes, "is_chronic": is_chronic, "cat": cat,
            "phone": phone, "relation": relation,
        }

        vals = ", ".join([
            sql_str(pk), sql_str(name), sql_str(birth), sql_str(gender),
            sql_str(ins_type), sql_str(ins_id), sql_str(phone), sql_str(relation),
            "false", "null",
            "true" if is_chronic else "false"
        ])
        lines.append(f"({vals})")

    sql_profiles = ("INSERT INTO health_profiles "
                    "(persona_key, name, birth_date, gender, insurance_type, insurance_id, "
                    "phone, relation, is_ltc_eligible, ltc_level, is_chronic_disease) VALUES\n"
                    + ",\n".join(lines) + ";")

    # Step 4-10: Use existing ETL functions
    sql_chronic = gen_chronic_diseases(persona_map, data)
    sql_visits = gen_medical_visits(persona_map, data)
    sql_annual = gen_annual_stats(persona_map, data)
    sql_meds, prescriptions = gen_medication_records(persona_map, data)
    diag_items = load_fyxx_diagnostics(data, persona_map)
    sql_checks, m4_completed = gen_clinical_checks(persona_map, data, diag_items)
    sql_screening = gen_screening(persona_map, data, diag_items, m4_completed)
    sql_vitals = gen_vital_mock(persona_map)

    # Write output
    print("\n" + "=" * 60)
    print("Writing SQL output...")

    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        f.write("-- ═══════════════════════════════════════════════════════════\n")
        f.write(f"-- P1-B Targeted Expansion ({len(persona_map)} personas, ah_{START_INDEX:03d}+)\n")
        f.write(f"-- Generated: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}\n")
        f.write("-- Groups: CBVD/Stroke + Sparse-data + Multi-pathway\n")
        f.write("-- ═══════════════════════════════════════════════════════════\n\n")

        for label, sql in [
            ("health_profiles", sql_profiles),
            ("chronic_diseases", sql_chronic),
            ("medical_visit_records", sql_visits),
            ("annual_insurance_stats", sql_annual),
            ("medication_records (PDC)", sql_meds),
            ("clinical_checks (M4)", sql_checks),
            ("screening_records (M5)", sql_screening),
            ("vital_measurements (MOCK)", sql_vitals),
        ]:
            if sql:
                f.write(f"-- {label}\n{sql}\n\n")

    print(f"\nOutput written to: {OUTPUT_FILE}")
    print(f"SQL file size: {os.path.getsize(OUTPUT_FILE) / 1024:.1f} KB")

    # Summary
    print("\n" + "=" * 60)
    print("SUMMARY BY GROUP")
    print("=" * 60)
    groups = defaultdict(list)
    for pid, info in persona_map.items():
        groups[info["cat"]].append(info)

    for cat in sorted(groups.keys()):
        members = groups[cat]
        print(f"\n  {cat} ({len(members)} people):")
        for info in members[:5]:
            diseases = ", ".join(
                ALL_M_TO_ICD[m][0] for m in info["mcodes"] if m in ALL_M_TO_ICD
            ) or "健康"
            print(f"    {info['pk']}: {info['name']} ({info['age']}岁) — {diseases}")
        if len(members) > 5:
            print(f"    ... and {len(members) - 5} more")

    print(f"\n  Total: {len(persona_map)} personas (ah_{START_INDEX:03d} ~ ah_{START_INDEX + len(persona_map) - 1:03d})")
    print("  Done!")


if __name__ == "__main__":
    main()
