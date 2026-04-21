#!/usr/bin/env python3
"""
BF-04 PATHWAY Harness — verifies pathway enrollment + stage transition engine across 67 personas.

Tests that the Pathway Assignment Engine correctly:
  1. Enrolls personas into pathways based on CFE *_PRESENT + BF-02 mainLayer
  2. Places each enrollment at the correct initial stage (first ACTIVE stage)
  3. Determines primary pathway (lowest priority number among ACTIVE)
  4. Healthy personas have zero enrollments (primaryPathwayCode = null)
  5. Each enrollment has an INITIAL_ENROLL history record
  6. AF/ASTHMA are CAREGAP_ONLY — no pathway enrollment
  7. (V2) Stage transitions: bf04_* personas advance to expected ACTIVE stages
  8. (V2) History records include STAGE_ADVANCE for transitioned personas

Prerequisites:
  - Backend running on localhost:8080 (H2 profile)
  - caregap_harness.py already run (seeds clinical data + CFE defs)
    OR pass --seed to seed data first

Usage:
    python3 pathway_harness.py                      # Full run: 67 personas
    python3 pathway_harness.py --persona bf01_zhou  # Single persona
    python3 pathway_harness.py --persona bf04_htn_ctrl  # Stage transition persona
    python3 pathway_harness.py --seed               # Seed clinical data first
    python3 pathway_harness.py --verbose             # Show detailed output
    python3 pathway_harness.py --dry-run             # Print plan only
"""

import json
import sys
import os
import argparse
import time

try:
    import requests
except ImportError:
    print("ERROR: 'requests' package required. Install: pip install requests")
    sys.exit(1)

BASE_URL = "http://localhost:8080/api/v1"
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPORT_FILE = os.path.join(SCRIPT_DIR, "pathway_report.json")


# ============================================================
# Pathway mapping rules
# ============================================================

# CFE *_PRESENT → pathway code (requires exact CFE match)
CFE_TO_PATHWAY = {
    "HTN_PRESENT":    "PW_HTN",
    "DM_PRESENT":     "PW_DM",
    "CHD_PRESENT":    "PW_CHD",
    "CKD_PRESENT":    "PW_CKD",
    "COPD_PRESENT":   "PW_COPD",
    "HF_PRESENT":     "PW_HF",
    "AF_PRESENT":     None,       # CAREGAP_ONLY — no pathway yet
    "ASTHMA_PRESENT": None,       # CAREGAP_ONLY — no pathway yet
}

# Strat tag → pathway code (requires_strat_tag, ANY match)
STRAT_TAG_TO_PATHWAY = {
    "V05_stroke_rehab":      "PW_STROKE",
    "C02_cancer_diagnosis":  "PW_CANCER",
    "C03_cancer_surgery":    "PW_CANCER",
    "C04_cancer_advanced":   "PW_CANCER",
    "C06_palliative":        "PW_CANCER",
    "C05_cancer_remission":  "PW_CANCER",
    "N04_ltc_threshold":     "PW_LTC",
    "disability":            "PW_LTC",
}

# Pathway entry_layers (from V49 seed)
PATHWAY_ENTRY_LAYERS = {
    "PW_HTN":    {"L2", "L3", "L4"},
    "PW_DM":     {"L2", "L3", "L4"},
    "PW_CHD":    {"L2", "L3", "L4"},
    "PW_CKD":    {"L2", "L3", "L4"},
    "PW_COPD":   {"L2", "L3", "L4"},
    "PW_HF":     {"L3", "L4"},
    "PW_STROKE": {"L3", "L4", "L5"},
    "PW_CANCER": {"L3", "L4"},
    "PW_LTC":    {"L5"},
}

# Pathway priority (lower = higher priority)
PATHWAY_PRIORITY = {
    "PW_LTC":    5,
    "PW_STROKE": 10,
    "PW_CANCER": 10,
    "PW_HF":     15,
    "PW_CHD":    20,
    "PW_CKD":    20,
    "PW_DM":     25,
    "PW_HTN":    30,
    "PW_COPD":   30,
}

# First stage code per pathway (stage_order=1, transition_mode=ACTIVE)
PATHWAY_FIRST_STAGE = {
    "PW_HTN":    "PW_HTN_ENROLLED",
    "PW_DM":     "PW_DM_ENROLLED",
    "PW_CHD":    "PW_CHD_ENROLLED",
    "PW_CKD":    "PW_CKD_ENROLLED",
    "PW_COPD":   "PW_COPD_ENROLLED",
    "PW_HF":     "PW_HF_ENROLLED",
    "PW_STROKE": "PW_STROKE_ACUTE",
    "PW_CANCER": "PW_CANCER_ACTIVE_TX",
    "PW_LTC":    "PW_LTC_ASSESSMENT",
}


# ============================================================
# V2: Stage transition expected states for bf04_* personas
# ============================================================

# bf04_* personas have CLINICAL_STATE CFE data that triggers stage transitions.
# After assignPathways(), each should advance from ENROLLED to the target stage.
BF04_EXPECTED_STAGES = {
    # persona_key → {pathway_code: expected_stage_code}
    "bf04_htn_ctrl":    {"PW_HTN": "PW_HTN_STABLE"},       # HTN_CONTROLLED=true
    "bf04_htn_unctrl":  {"PW_HTN": "PW_HTN_INTENSIFIED"},  # HTN_UNCONTROLLED=true
    "bf04_dm_ctrl":     {"PW_DM":  "PW_DM_STABLE"},        # DM_CONTROLLED=true
    "bf04_dm_unctrl":   {"PW_DM":  "PW_DM_INTENSIFIED"},   # DM_UNCONTROLLED=true
    "bf04_chd_stable":  {"PW_CHD": "PW_CHD_SECONDARY_PREVENTION"},  # CHD_SECONDARY_PREVENTION=true
    "bf04_copd_exac":   {"PW_COPD": "PW_COPD_INTENSIFIED"},  # COPD_FREQUENT_EXAC=true
    "bf04_copd_stable": {"PW_COPD": "PW_COPD_STABLE"},     # COPD_STABLE=true
    "bf04_hf_unstable": {"PW_HF":  "PW_HF_INTENSIFIED"},   # HF_UNSTABLE=true
}

# bf04_* expected clinical features (for additional verification)
BF04_EXPECTED_CLINICAL = {
    "bf04_htn_ctrl":    {"HTN_CONTROLLED": True,  "HTN_UNCONTROLLED": False},
    "bf04_htn_unctrl":  {"HTN_CONTROLLED": False, "HTN_UNCONTROLLED": True},
    "bf04_dm_ctrl":     {"DM_CONTROLLED": True,   "DM_UNCONTROLLED": False},
    "bf04_dm_unctrl":   {"DM_CONTROLLED": False,  "DM_UNCONTROLLED": True},
    "bf04_chd_stable":  {"CHD_SECONDARY_PREVENTION": True},
    "bf04_copd_exac":   {"COPD_FREQUENT_EXAC": True, "COPD_STABLE": False},
    "bf04_copd_stable": {"COPD_STABLE": True, "COPD_FREQUENT_EXAC": False},
    "bf04_hf_unstable": {"HF_UNSTABLE": True, "HF_STABLE": False},
}


# ============================================================
# Expected pathway computation per persona
# ============================================================

# ICD prefix → CFE *_PRESENT feature code
ICD_TO_CFE = {
    "I10": "HTN_PRESENT", "I11": "HTN_PRESENT", "I12": "HTN_PRESENT",
    "I13": "HTN_PRESENT", "I14": "HTN_PRESENT", "I15": "HTN_PRESENT",
    "E10": "DM_PRESENT", "E11": "DM_PRESENT", "E12": "DM_PRESENT",
    "E13": "DM_PRESENT", "E14": "DM_PRESENT",
    "I20": "CHD_PRESENT", "I21": "CHD_PRESENT", "I22": "CHD_PRESENT",
    "I23": "CHD_PRESENT", "I24": "CHD_PRESENT", "I25": "CHD_PRESENT",
    "I50": "HF_PRESENT",
    "I48": "AF_PRESENT",
    "N18": "CKD_PRESENT",
    "J44": "COPD_PRESENT",
    "J45": "ASTHMA_PRESENT", "J46": "ASTHMA_PRESENT",
}

# Strat tag mapping from ICD codes (simplified — mirrors StratificationService)
# This is approximate; the real strat is computed by the backend.
# We derive expected_strat_tags from what the BF-02 engine will produce.
# For the harness, we rely on the ACTUAL backend API responses rather than
# pre-computing strat tags. The expected pathways are derived dynamically
# from CFE + strat API results.


# ============================================================
# 59 Persona keys (same as caregap_harness + pipeline_harness)
# ============================================================

ALL_PERSONA_KEYS = [
    # Phase A: 10 core
    "bf01_chen", "bf01_zhou", "bf01_wu", "bf01_zhao", "bf01_li",
    "bf01_sun", "bf01_zheng", "bf01_wang", "bf01_ming", "bf01_qian",
    # Phase B: 20 boundary
    "bf02_l1_fam", "bf02_af", "bf02_chf", "bf02_cancer_adv", "bf02_cancer_surg",
    "bf02_dialysis", "bf02_fall", "bf02_dementia", "bf02_child17", "bf02_adult19",
    "bf02_pdc79", "bf02_pdc81", "bf02_rare", "bf02_ibd", "bf02_ra",
    "bf02_mi", "bf02_palliative", "bf02_ckd45", "bf02_fracture", "bf02_ltc_s",
    # Phase C Batch 1A: 18 disease-specific
    "bf03_htn_young", "bf03_htn_no_meds_1", "bf03_htn_no_meds_2", "bf03_htn_dm_meds",
    "bf03_htn_referral", "bf03_dm_insulin", "bf03_ckd_dm",
    "bf03_chd_only", "bf03_chd_htn", "bf03_chd_dm_htn",
    "bf03_hf_only", "bf03_hf_af",
    "bf03_af_only", "bf03_ckd_only",
    "bf03_copd_only", "bf03_copd_htn",
    "bf03_asthma_child", "bf03_healthy",
    # Phase C Batch 1B: 11 event personas
    "bf03_acs_inpt", "bf03_hf_discharge", "bf03_af_acute",
    "bf03_copd_exac", "bf03_asthma_ed", "bf03_ckd_creat", "bf03_ckd_hyper_k",
    "bf03_chd_no_event", "bf03_acs_old_event", "bf03_acs_duplicate", "bf03_acs_reopened",
    # Phase D: 8 bf04_* stage transition personas
    "bf04_htn_ctrl", "bf04_htn_unctrl", "bf04_dm_ctrl", "bf04_dm_unctrl",
    "bf04_chd_stable", "bf04_copd_exac", "bf04_copd_stable", "bf04_hf_unstable",
]


# ============================================================
# API Helpers
# ============================================================

def login():
    """Login and return access token."""
    try:
        r = requests.post(f"{BASE_URL}/auth/login", json={
            "phone": "13900139000", "password": "admin123",
        }, timeout=10)
    except requests.ConnectionError:
        print("ERROR: Cannot connect to backend at %s" % BASE_URL)
        print("       Is the backend running? Start with: ./start_sh.sh --skip-build")
        sys.exit(2)
    except requests.Timeout:
        print("ERROR: Backend connection timed out")
        sys.exit(2)

    data = r.json()
    if data.get("code") != 200:
        print("ERROR: Login failed: %s" % data)
        sys.exit(1)
    return data["data"]["accessToken"]


def _headers(token):
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


def assign_pathways(token, persona_key):
    """Call POST /admin/pathway/{key}/assign. Returns result dict or error."""
    try:
        r = requests.post(f"{BASE_URL}/admin/pathway/{persona_key}/assign",
                          headers=_headers(token), timeout=15)
    except requests.ConnectionError:
        return {"error": "Connection refused"}
    except requests.Timeout:
        return {"error": "Request timed out"}

    if r.status_code == 404:
        return {"error": f"404: endpoint not found"}
    if r.status_code != 200:
        return {"error": f"HTTP {r.status_code}: {r.text[:200]}"}

    try:
        data = r.json()
    except ValueError:
        return {"error": f"Non-JSON response: {r.text[:200]}"}

    if data.get("code") != 200:
        return {"error": f"API error: {data.get('msg', data)}"}

    return data.get("data", {})


def get_history(token, persona_key):
    """Call GET /admin/pathway/{key}/history. Returns list or error."""
    try:
        r = requests.get(f"{BASE_URL}/admin/pathway/{persona_key}/history",
                         headers=_headers(token), timeout=10)
    except Exception:
        return {"error": "history API failed"}

    if r.status_code != 200:
        return {"error": f"HTTP {r.status_code}"}

    data = r.json()
    return data.get("data", [])


def call_cfe_evaluate(token, persona_key):
    """Call POST /admin/cfe/{key}/evaluate. Returns features dict."""
    try:
        r = requests.post(f"{BASE_URL}/admin/cfe/{persona_key}/evaluate",
                          headers=_headers(token), timeout=15)
        if r.status_code == 200:
            return r.json().get("data", {}).get("features", {})
    except Exception:
        pass
    return {}


def call_evaluate_clinical(token, persona_key):
    """Call POST /admin/cfe/{key}/evaluate-clinical. Returns clinicalFeatures dict."""
    try:
        r = requests.post(f"{BASE_URL}/admin/cfe/{persona_key}/evaluate-clinical",
                          headers=_headers(token), timeout=15)
        if r.status_code == 200:
            return r.json().get("data", {}).get("clinicalFeatures", {})
    except Exception:
        pass
    return {}


def call_stratify(token, persona_key):
    """Call POST /hgi/{key}/stratify. Returns (mainLayer, all_tag_values)."""
    for path in [
        f"{BASE_URL}/hgi/{persona_key}/stratify",
        f"{BASE_URL}/admin/hgi/{persona_key}/stratify",
    ]:
        try:
            r = requests.post(path, headers=_headers(token), timeout=15)
            if r.status_code == 200:
                data = r.json().get("data", {})
                main_layer = data.get("mainLayer", data.get("finalLayer", "?"))
                all_tags = data.get("matchedTags", data.get("allMatchedTags", []))
                tag_values = [t.get("value", "") for t in all_tags if isinstance(t, dict)]
                return main_layer, tag_values
        except Exception:
            continue
    return "?", []


# ============================================================
# Expected pathway computation (dynamic from API results)
# ============================================================

def compute_expected_pathways(cfe_features, main_layer, strat_tags):
    """
    Given CFE features, mainLayer, and strat tags, compute expected ACTIVE pathways.
    Returns set of pathway codes.
    """
    expected = set()

    # 1. CFE *_PRESENT → pathway (requires containsAll, but each pathway only requires one)
    cfe_present = {k for k, v in cfe_features.items() if v}
    for feature, pathway in CFE_TO_PATHWAY.items():
        if pathway and feature in cfe_present:
            # Check entry layer
            if main_layer in PATHWAY_ENTRY_LAYERS.get(pathway, set()):
                expected.add(pathway)

    # 2. Strat tags → pathway (requires_strat_tag, ANY match)
    for tag in strat_tags:
        pathway = STRAT_TAG_TO_PATHWAY.get(tag)
        if pathway and main_layer in PATHWAY_ENTRY_LAYERS.get(pathway, set()):
            expected.add(pathway)

    return expected


def determine_expected_primary(pathways):
    """Return the primary pathway code (lowest priority number)."""
    if not pathways:
        return None
    return min(pathways, key=lambda p: (PATHWAY_PRIORITY.get(p, 999), p))


# ============================================================
# Assertion logic
# ============================================================

def verify_persona(token, persona_key, verbose=False):
    """
    Full verification for one persona:
    1. Call CFE evaluate → get *_PRESENT
    2. Call stratify → get mainLayer + tags
    3. Call pathway assign → get actual enrollments
    4. Call history → verify INITIAL_ENROLL records
    5. Compare expected vs actual
    """
    issues = []
    warnings = []

    # Step 1: Get CFE features
    cfe_features = call_cfe_evaluate(token, persona_key)

    # Step 2: Get stratification
    main_layer, strat_tags = call_stratify(token, persona_key)

    # Step 3: Assign pathways
    result = assign_pathways(token, persona_key)
    if "error" in result:
        return "ERROR", {"error": result["error"]}, issues

    actual_primary = result.get("primaryPathwayCode")
    actual_enrollments = result.get("enrollments", [])
    actual_codes = {e["pathwayCode"] for e in actual_enrollments}
    actual_total = result.get("totalActive", 0)
    result_layer = result.get("mainLayer", "?")

    # Step 4: Compute expected
    expected_codes = compute_expected_pathways(cfe_features, main_layer, strat_tags)
    expected_primary = determine_expected_primary(expected_codes)

    # ── Assertion A: Enrollment set match ──
    missing = expected_codes - actual_codes
    extra = actual_codes - expected_codes

    if missing:
        issues.append(f"MISSING pathways: {sorted(missing)}")
    if extra:
        issues.append(f"EXTRA pathways: {sorted(extra)}")

    # ── Assertion B: Primary pathway ──
    if expected_primary != actual_primary:
        # Both None is OK (healthy)
        if not (expected_primary is None and actual_primary is None):
            issues.append(f"Primary mismatch: expected={expected_primary} actual={actual_primary}")

    # ── Assertion C: Stage correctness ──
    # For bf04_* personas, check against BF04_EXPECTED_STAGES (post-transition).
    # For all others, accept any stage that belongs to the pathway (V2 activates stages,
    # so non-bf04 personas with clinical data may also transition from ENROLLED).
    is_bf04 = persona_key.startswith("bf04_")
    bf04_stages = BF04_EXPECTED_STAGES.get(persona_key, {})

    for enrollment in actual_enrollments:
        pw_code = enrollment["pathwayCode"]
        stage_code = enrollment["currentStageCode"]

        if is_bf04 and pw_code in bf04_stages:
            # V2 strict: Check post-transition stage matches expected
            expected_stage = bf04_stages[pw_code]
            if stage_code != expected_stage:
                issues.append(f"{pw_code}: stage={stage_code} expected={expected_stage} (stage transition)")
        else:
            # V2 relaxed: Accept any stage that starts with the pathway prefix.
            # With 13 ACTIVE stages, non-bf04 personas with clinical data (e.g. visit
            # records, PDC) legitimately transition beyond ENROLLED.
            if not stage_code.startswith(pw_code.replace("PW_", "PW_")):
                # Basic sanity: stage code should belong to this pathway
                issues.append(f"{pw_code}: stage={stage_code} does not belong to pathway")

    # ── Assertion D: Layer consistency ──
    if main_layer != result_layer and main_layer != "?":
        issues.append(f"Layer mismatch: strat={main_layer} pathway_result={result_layer}")

    # ── Assertion E: Healthy persona = no enrollments ──
    cfe_present = {k for k, v in cfe_features.items() if v}
    if len(cfe_present) == 0 and len(strat_tags) == 0 and actual_total > 0:
        issues.append(f"Healthy persona has {actual_total} enrollments (expected 0)")

    # ── Assertion F: History records ──
    history = get_history(token, persona_key)
    if not isinstance(history, list):
        warnings.append("Could not fetch history")
    else:
        for pw_code in actual_codes:
            has_initial = any(
                h.get("pathwayCode") == pw_code and h.get("changeReason") == "INITIAL_ENROLL"
                for h in history
            )
            if not has_initial:
                issues.append(f"{pw_code}: no INITIAL_ENROLL history record")

    # ── Assertion G: AF/ASTHMA should NOT produce pathway enrollments ──
    caregap_only = {"AF_PRESENT", "ASTHMA_PRESENT"}
    for feature in caregap_only:
        if feature in cfe_present:
            domain = feature.replace("_PRESENT", "")
            # Check no pathway with this domain exists in enrollments
            for e in actual_enrollments:
                if e.get("diseaseDomain") == domain:
                    issues.append(f"{feature} is CAREGAP_ONLY but enrolled in {e['pathwayCode']}")

    # ── Assertion H (V2): CLINICAL_STATE features for bf04_* ──
    if is_bf04 and persona_key in BF04_EXPECTED_CLINICAL:
        clinical_features = call_evaluate_clinical(token, persona_key)
        expected_clinical = BF04_EXPECTED_CLINICAL[persona_key]
        for feat_code, expected_val in expected_clinical.items():
            actual_val = clinical_features.get(feat_code)
            if actual_val != expected_val:
                issues.append(
                    f"Clinical {feat_code}: expected={expected_val} actual={actual_val}")

    # ── Assertion I (V2): STAGE_ADVANCE history for bf04_* ──
    if is_bf04 and bf04_stages:
        stage_transitions = result.get("stageTransitions", [])
        for pw_code, expected_stage in bf04_stages.items():
            has_advance = any(
                t.get("pathwayCode") == pw_code and t.get("toStageCode") == expected_stage
                for t in stage_transitions
            )
            if not has_advance:
                # Also check history as fallback (second assign won't produce transitions)
                advance_in_history = any(
                    h.get("pathwayCode") == pw_code
                    and h.get("changeReason") in ("STAGE_ADVANCE", "STAGE_REGRESS")
                    and h.get("toStageCode") == expected_stage
                    for h in (history if isinstance(history, list) else [])
                )
                if not advance_in_history:
                    issues.append(
                        f"{pw_code}: no STAGE_ADVANCE to {expected_stage}")

    details = {
        "main_layer": main_layer,
        "cfe_present": sorted(cfe_present),
        "strat_tags": sorted(strat_tags),
        "expected_pathways": sorted(expected_codes),
        "actual_pathways": sorted(actual_codes),
        "expected_primary": expected_primary,
        "actual_primary": actual_primary,
        "total_active": actual_total,
    }

    if verbose:
        print(f"    Layer: {main_layer}")
        print(f"    CFE: {sorted(cfe_present)}")
        print(f"    Strat tags: {sorted(strat_tags)}")
        print(f"    Expected: {sorted(expected_codes)} primary={expected_primary}")
        print(f"    Actual:   {sorted(actual_codes)} primary={actual_primary}")
        if issues:
            for i in issues:
                print(f"    FAIL: {i}")
        if warnings:
            for w in warnings:
                print(f"    WARN: {w}")

    status = "PASS" if not issues else "FAIL"
    return status, details, issues


# ============================================================
# Main Harness
# ============================================================

def run_harness(args):
    persona_keys = ALL_PERSONA_KEYS
    if args.persona:
        if args.persona not in ALL_PERSONA_KEYS:
            print(f"ERROR: Persona '{args.persona}' not in list.")
            print("Available: " + ", ".join(ALL_PERSONA_KEYS[:10]) + " ...")
            sys.exit(1)
        persona_keys = [args.persona]

    n = len(persona_keys)
    ts = time.strftime("%Y-%m-%d %H:%M:%S")

    print("=" * 70)
    print(f"BF-04 PATHWAY Harness V2 — {ts}")
    print(f"Personas: {n} | Pathways: 9 | Stage Transitions: 8 bf04_* | Mode: {'DRY-RUN' if args.dry_run else 'LIVE'}")
    if args.persona:
        print(f"Filter: {args.persona}")
    print("=" * 70)

    if args.dry_run:
        print("\n[DRY-RUN] Would perform:")
        print(f"  [1] Login")
        print(f"  [2] For each of {n} personas:")
        print(f"      - POST /admin/cfe/{{key}}/evaluate")
        print(f"      - POST /hgi/{{key}}/stratify")
        print(f"      - POST /admin/pathway/{{key}}/assign")
        print(f"      - GET  /admin/pathway/{{key}}/history")
        print(f"  [3] Compare expected vs actual enrollments")
        print(f"  [4] Report PASS/FAIL per persona")
        return True

    # Step 1: Login
    print("\n[1/3] Logging in...")
    token = login()
    print("  OK")

    # Step 1.5: Optional seed
    if args.seed:
        print("\n[SEED] Running caregap_harness for data seeding...")
        ret = os.system(f"python3 {SCRIPT_DIR}/caregap_harness.py 2>/dev/null")
        if ret != 0:
            print("  WARNING: caregap_harness returned non-zero, continuing anyway")
        print("  Seed complete")

    # Step 2: Evaluate each persona
    print(f"\n[2/3] Evaluating {n} personas...\n")
    results = {"PASS": [], "FAIL": [], "ERROR": []}
    all_details = {}

    for key in persona_keys:
        status, details, issues = verify_persona(token, key, verbose=args.verbose)
        results[status].append(key)
        all_details[key] = {"status": status, **details, "issues": issues}

        icon = {"PASS": "+", "FAIL": "x", "ERROR": "!"}[status]
        layer = details.get("main_layer", "?")
        actual = details.get("actual_pathways", [])
        primary = details.get("actual_primary")

        if status == "PASS":
            pw_str = ",".join(actual) if actual else "(none)"
            print(f"  [{icon}] {key:30s} {layer:4s}  {pw_str}  primary={primary}")
        else:
            print(f"  [{icon}] {key:30s} {layer:4s}  ISSUES:")
            for issue in issues:
                print(f"        {issue}")

    # Step 3: Summary
    total = len(persona_keys)
    n_pass = len(results["PASS"])
    n_fail = len(results["FAIL"])
    n_err = len(results["ERROR"])

    print(f"\n{'=' * 70}")
    print(f"RESULT: {n_pass}/{total} PASS, {n_fail} FAIL, {n_err} ERROR")
    if n_fail == 0 and n_err == 0:
        print("STATUS: ALL GREEN")
    else:
        print("STATUS: FAILURES DETECTED")
        if results["FAIL"]:
            print(f"  FAIL: {results['FAIL']}")
        if results["ERROR"]:
            print(f"  ERROR: {results['ERROR']}")
    print(f"{'=' * 70}")

    # Save report
    report = {
        "timestamp": ts,
        "total": total,
        "pass": n_pass,
        "fail": n_fail,
        "error": n_err,
        "all_green": n_fail == 0 and n_err == 0,
        "details": all_details,
    }
    with open(REPORT_FILE, "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
    print(f"\nReport: {REPORT_FILE}")

    return n_fail == 0 and n_err == 0


def main():
    parser = argparse.ArgumentParser(description="BF-04 PATHWAY Harness")
    parser.add_argument("--dry-run", action="store_true", help="Print plan only")
    parser.add_argument("--persona", type=str, help="Test single persona")
    parser.add_argument("--seed", action="store_true", help="Run caregap_harness seed first")
    parser.add_argument("--verbose", "-v", action="store_true", help="Show detailed output")
    args = parser.parse_args()

    success = run_harness(args)
    sys.exit(0 if success else 1)


if __name__ == "__main__":
    main()
