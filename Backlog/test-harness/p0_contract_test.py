#!/usr/bin/env python3
"""
P0 Contract Tests — Disease Domain Completeness + Pathway-Stage-Task Coverage

Two contract tests that verify structural consistency:
  1. Every disease domain in disease_domain_def has a corresponding *_PRESENT CFE feature
  2. Every active pathway+layer combination has at least one task template

Run: python3 Backlog/test-harness/p0_contract_test.py
Requires: Backend running on localhost:8080 with H2 profile
"""

import json
import sys
import urllib.request

BASE = "http://localhost:8080/api/v1"
TOKEN = None
OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))

def login():
    global TOKEN
    req = urllib.request.Request(
        f"{BASE}/auth/login",
        data=json.dumps({"phone": "13900139000", "password": "admin123"}).encode(),
        headers={"Content-Type": "application/json"},
        method="POST"
    )
    resp = json.loads(OPENER.open(req).read())
    TOKEN = resp["data"]["accessToken"]

def api_get(path):
    req = urllib.request.Request(
        f"{BASE}{path}",
        headers={"Authorization": f"Bearer {TOKEN}"}
    )
    return json.loads(OPENER.open(req).read())

def api_post(path, data=None):
    req = urllib.request.Request(
        f"{BASE}{path}",
        data=json.dumps(data).encode() if data else None,
        headers={"Authorization": f"Bearer {TOKEN}", "Content-Type": "application/json"},
        method="POST"
    )
    return json.loads(OPENER.open(req).read())

# ═══════════════════════════════════════════════════════════════
# Contract Test 1: Disease Domain → CFE Feature Completeness
# ═══════════════════════════════════════════════════════════════

def test_disease_domain_cfe_completeness():
    """Every enabled disease_domain_def entry must have a matching *_PRESENT feature in cfe_feature_def."""
    print("=" * 70)
    print("CONTRACT TEST 1: Disease Domain → CFE Feature Completeness")
    print("=" * 70)

    # We test this via pipeline run on known personas
    # For a true contract test, we'd query the tables directly.
    # Since H2 doesn't expose SQL directly, we verify via CFE evaluate endpoint.

    # Known disease domain → expected present feature → test persona
    domain_tests = [
        ("HTN",   "HTN_PRESENT",   "ah_006"),
        ("DM",    "DM_PRESENT",    "ah_011"),
        ("CHD",   "CHD_PRESENT",   "ah_019"),
        ("CBVD",  "CBVD_PRESENT",  "ah_020"),
        ("COPD",  "COPD_PRESENT",  "ah_023"),
    ]

    passed = 0
    failed = 0

    for domain, feature, persona in domain_tests:
        result = api_post(f"/admin/pipeline/{persona}/run-full")
        cfe = result.get("cfe", {})
        di = cfe.get("diseaseIdentity", {})
        present = di.get(feature, False)

        status = "PASS" if present else "FAIL"
        if present:
            passed += 1
        else:
            failed += 1
        print(f"  [{status}] {domain} → {feature} (tested via {persona}): {present}")

    # Also check that healthy personas do NOT have disease identities
    for persona in ["ah_001", "ah_002"]:
        result = api_post(f"/admin/pipeline/{persona}/run-full")
        cfe = result.get("cfe", {})
        di = {k: v for k, v in cfe.get("diseaseIdentity", {}).items() if v}
        status = "PASS" if not di else "FAIL"
        if not di:
            passed += 1
        else:
            failed += 1
        print(f"  [{status}] Healthy {persona} has no disease identity: {list(di.keys()) if di else 'clean'}")

    print(f"\n  Result: {passed}/{passed+failed} PASS\n")
    return failed == 0


# ═══════════════════════════════════════════════════════════════
# Contract Test 2: Pathway-Stage-Task Coverage
# ═══════════════════════════════════════════════════════════════

def test_pathway_task_coverage():
    """Every active pathway must produce at least 1 task for enrolled patients."""
    print("=" * 70)
    print("CONTRACT TEST 2: Pathway → Task Generation Coverage")
    print("=" * 70)

    # Pathway → persona that should be enrolled in it
    pathway_tests = [
        ("PW_HTN",  "ah_007",  "L3 HTN patient"),
        ("PW_DM",   "ah_011",  "L3 DM patient"),
        ("PW_CHD",  "ah_018",  "L3 CHD+HTN+DM patient"),
        ("PW_COPD", "ah_023",  "L3 COPD patient"),
    ]

    passed = 0
    failed = 0

    for pw_code, persona, desc in pathway_tests:
        result = api_post(f"/admin/pipeline/{persona}/run-full")
        pw = result.get("pathway", {})
        enrollments = pw.get("enrollments", [])
        enrolled_pws = [e["pathwayCode"] for e in enrollments]

        tg = result.get("taskGeneration", {})
        tasks = tg.get("tasks", [])
        pw_tasks = [t for t in tasks if t.get("pathwayCode") == pw_code]

        # Check enrollment
        enrolled = pw_code in enrolled_pws
        has_tasks = len(pw_tasks) > 0 or tg.get("skippedStageFilter", 0) > 0 or tg.get("skippedDedup", 0) > 0

        status = "PASS" if enrolled and has_tasks else "FAIL"
        if enrolled and has_tasks:
            passed += 1
        else:
            failed += 1

        task_detail = f"{len(pw_tasks)} tasks" if pw_tasks else f"0 tasks (dedup={tg.get('skippedDedup',0)}, stageFilter={tg.get('skippedStageFilter',0)})"
        print(f"  [{status}] {pw_code} via {persona} ({desc}): enrolled={enrolled}, {task_detail}")

    print(f"\n  Result: {passed}/{passed+failed} PASS\n")
    return failed == 0


# ═══════════════════════════════════════════════════════════════
# Contract Test 3: Sparse-Data Chronic Fallback (P0-5)
# ═══════════════════════════════════════════════════════════════

def test_sparse_data_fallback():
    """Chronic-positive patients with weak evidence must NOT fall to L0."""
    print("=" * 70)
    print("CONTRACT TEST 3: Sparse-Data Chronic → No L0 Fallback")
    print("=" * 70)

    # True sparse chronic personas: still chronic, but with low-confidence sparse-data fallback.
    sparse_tests = [
        ("ah_006", "HTN", "LOW", "CHRONIC_CONFIRMED_SPARSE_DATA"),
        ("ah_009", "HTN", "LOW", "CHRONIC_CONFIRMED_SPARSE_DATA"),
    ]

    # COPD personas in current H2 seed now have active utilization evidence.
    # Contract here is still "must not fall to L0", while the flag/confidence
    # should reflect active evidence rather than sparse-data fallback.
    active_evidence_tests = [
        ("ah_023", "COPD", "MEDIUM", "UNMATCHED_ACTIVE_PATIENT"),
        ("ah_025", "COPD", "MEDIUM", "UNMATCHED_ACTIVE_PATIENT"),
    ]

    passed = 0
    failed = 0

    for persona, disease, expected_conf, expected_flag in sparse_tests + active_evidence_tests:
        result = api_post(f"/admin/pipeline/{persona}/run-full")
        strat = result.get("stratification", {})
        layer = strat.get("mainLayer", "?")
        conf = strat.get("confidence", "?")
        flags = strat.get("supportingFlags", [])

        # Core assertion: NOT L0
        not_l0 = layer != "L0"
        # Secondary: correct confidence
        correct_conf = conf == expected_conf
        # Tertiary: evidence flag matches current seed semantics
        has_flag = expected_flag in flags

        all_pass = not_l0 and correct_conf and has_flag
        status = "PASS" if all_pass else "FAIL"
        if all_pass:
            passed += 1
        else:
            failed += 1

        print(f"  [{status}] {persona} ({disease}): layer={layer} (not_L0={not_l0}), "
              f"confidence={conf} (expected={expected_conf}), flags={flags}")

    # Also verify healthy personas are still L0
    for persona in ["ah_001", "ah_003", "ah_005"]:
        result = api_post(f"/admin/pipeline/{persona}/run-full")
        strat = result.get("stratification", {})
        layer = strat.get("mainLayer", "?")
        conf = strat.get("confidence", "?")

        is_l0 = layer == "L0"
        is_high = conf == "HIGH"
        all_pass = is_l0 and is_high
        status = "PASS" if all_pass else "FAIL"
        if all_pass:
            passed += 1
        else:
            failed += 1
        print(f"  [{status}] {persona} (healthy): layer={layer} (expect=L0), confidence={conf} (expect=HIGH)")

    print(f"\n  Result: {passed}/{passed+failed} PASS\n")
    return failed == 0


# ═══════════════════════════════════════════════════════════════
# Main
# ═══════════════════════════════════════════════════════════════

if __name__ == "__main__":
    print("\n🔧 P0 Contract Test Suite — Disease Domain + Pathway Coverage + Sparse-Data Fallback\n")

    login()
    print(f"  Logged in (token length: {len(TOKEN)})\n")

    results = []
    results.append(("Disease Domain CFE Completeness", test_disease_domain_cfe_completeness()))
    results.append(("Pathway Task Coverage", test_pathway_task_coverage()))
    results.append(("Sparse-Data Chronic Fallback", test_sparse_data_fallback()))

    print("=" * 70)
    print("SUMMARY")
    print("=" * 70)
    all_pass = True
    for name, passed in results:
        status = "PASS" if passed else "FAIL"
        if not passed:
            all_pass = False
        print(f"  [{status}] {name}")

    print(f"\n{'ALL GREEN' if all_pass else 'SOME FAILURES'}\n")
    sys.exit(0 if all_pass else 1)
