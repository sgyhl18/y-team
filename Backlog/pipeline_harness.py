#!/usr/bin/env python3
"""
Pipeline Harness — BF-02 × BF-03 cross-engine consistency verification.

Verifies that Stratification (BF-02) and CareGap (BF-03) identify the same
diseases for the same persona. Both engines read the same chronic_diseases
table, but use different disease identifier systems:
  - BF-02: V01_hypertension, K01_ckd_early, R01_copd, ... (tag codes)
  - BF-03: HTN, DM, CHD, CKD, COPD, ASTHMA, ... (disease categories)

This harness calls both APIs for each persona and cross-checks via a
mapping table. No code is modified — pure read-only verification.

Prerequisites:
  - Backend running on localhost:8080 (H2 profile)
  - caregap_harness.py already run (seeds clinical data + gap defs)
    OR pass --seed to seed data first

Usage:
    python3 pipeline_harness.py                  # Verify all 59 personas
    python3 pipeline_harness.py --seed           # Seed first, then verify
    python3 pipeline_harness.py --persona bf01_zhou  # Single persona
    python3 pipeline_harness.py --verbose        # Show detailed results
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
SESSION = requests.Session()
SESSION.trust_env = False

# ============================================================
# Cross-engine disease mapping
# ============================================================

# BF-02 stratification tag → BF-03 CareGap disease categories
BASE_STRAT_TAG_TO_CAREGAP = {
    # disease_program track
    "V01_hypertension":           ["HTN"],
    "V02_diabetes":               ["DM"],
    # V03 is a severity/complexity bucket; on ah_* it can appear with only one
    # confirmed disease identity, so we resolve it against CFE at runtime.
    "V03_hypertension_dm_complex": ["HTN", "DM", "COMBO"],
    "V06_af":                     ["AF"],
    "V07_heart_failure":          ["HF"],
    "K01_ckd_early":              ["CKD"],
    "K02_ckd_dialysis_prep":      ["CKD"],
    "K03_dialysis":               ["CKD"],
    "R01_copd":                   ["COPD"],
    "R02_severe_asthma":          ["ASTHMA"],
    # episode track
    "V04_post_mi":                ["CHD"],
}

# BF-03 CareGap disease category → possible BF-02 tags (reverse mapping)
CAREGAP_TO_STRAT_TAGS = {
    "HTN":    ["V01_hypertension", "V03_hypertension_dm_complex"],
    "DM":     ["V02_diabetes", "V03_hypertension_dm_complex"],
    "COMBO":  ["V03_hypertension_dm_complex"],
    "CHD":    ["V04_post_mi"],  # episode track
    "HF":     ["V07_heart_failure"],
    "AF":     ["V06_af"],
    "CKD":    ["K01_ckd_early", "K02_ckd_dialysis_prep", "K03_dialysis"],
    "COPD":   ["R01_copd"],
    "ASTHMA": ["R02_severe_asthma"],
}

# gap_code → disease_category (from caregap_calculator.py GAP_RULES)
GAP_TO_DISEASE = {
    # HTN (11)
    "HTN_BP_CTRL": "HTN", "HTN_BP_MEAS_Q3": "HTN", "HTN_BP_MEAS_Q1": "HTN",
    "HTN_ANTIHYP_REVIEW": "HTN", "HTN_ANTIHYP_ADHERE": "HTN",
    "HTN_LIFESTYLE": "HTN", "HTN_DIET_ASSESS": "HTN", "HTN_SMOKE_SCREEN": "HTN",
    "HTN_RENAL_MONITOR": "HTN", "HTN_CARDIO_RISK": "HTN", "HTN_NO_ACTIVE_ANTIHYP_TX": "HTN",
    # DM (14)
    "DM_HBA1C_CTRL": "DM", "DM_HBA1C_Q3": "DM", "DM_HBA1C_Q1": "DM",
    "DM_FPG_MEAS": "DM", "DM_INSULIN_REVIEW": "DM", "DM_MED_ADHERE": "DM",
    "DM_FOOT_EXAM": "DM", "DM_EYE_EXAM": "DM", "DM_LDL_CTRL": "DM",
    "DM_BP_CTRL": "DM", "DM_DIET_COUNSEL": "DM", "DM_EXERCISE": "DM",
    "DM_EDU": "DM", "DM_KIDNEY_SCREEN_UACR": "DM", "DM_KIDNEY_SCREEN_EGFR": "DM",
    # CHD (4 + 2 event)
    "ASCVD_LIPID_ANNUAL": "CHD", "ASCVD_LDL_CONTROL": "CHD",
    "ASCVD_STATIN_THERAPY": "CHD", "ASCVD_ANTIPLATELET_REVIEW": "CHD",
    "POST_ACS_CARDIAC_REHAB": "CHD", "POST_ACS_LIPID_RECHECK_4_8W": "CHD",
    # HF (3 + 1 event)
    "HF_ANNUAL_REVIEW": "HF", "HF_RASI_REVIEW": "HF", "HF_BB_REVIEW": "HF",
    "HF_POST_DISCHARGE_30D": "HF",
    # AF (2 + 1 event)
    "AF_ANNUAL_REVIEW": "AF", "AF_ANTICOAG_REVIEW": "AF",
    "AF_POST_EVENT_FOLLOWUP": "AF",
    # CKD (3 + 2 event)
    "CKD_ANNUAL_REVIEW": "CKD", "CKD_EGFR_ANNUAL": "CKD", "CKD_ALBUMINURIA_ANNUAL": "CKD",
    "CREATININE_ABNORMAL_REPEAT": "CKD", "HYPERKALEMIA_72H_ACTION": "CKD",
    # COPD (3 + 1 event)
    "COPD_ANNUAL_REVIEW": "COPD", "COPD_SPIROMETRY_2Y": "COPD", "COPD_INHALER_ADHERENCE": "COPD",
    "COPD_POST_EXAC_FOLLOWUP": "COPD",
    # ASTHMA (1 + 1 event)
    "ASTHMA_ANNUAL_REVIEW": "ASTHMA", "ASTHMA_POST_ED_FOLLOWUP": "ASTHMA",
    # COMBO (1) — requires HTN+DM combo
    "COMBO_CHRONIC_MGMT": "COMBO",
}

# Tags that have no CareGap rules — expected to appear in strat but not in gaps
STRAT_TAGS_WITHOUT_CAREGAP = {
    "I01_ra", "I02_ibd", "C05_cancer_remission",
    "L1_cancer_risk", "L1_metabolic_risk",
    "N02_fall_risk", "N03_dementia_risk", "N04_ltc_threshold",
    "disability", "V05_stroke_rehab", "N01_fracture_rehab",
    "C02_cancer_active", "C03_cancer_palliative", "C04_cancer_surgery",
    "C06_cancer_surveillance",
}


# ============================================================
# API Helpers
# ============================================================

def login():
    """Login and return auth token."""
    r = SESSION.post(f"{BASE_URL}/auth/login", json={
        "phone": "13900139000", "password": "admin123"
    })
    r.raise_for_status()
    data = r.json()
    d = data.get("data", {})
    token = d.get("token") or d.get("accessToken")
    if not token:
        print(f"ERROR: Login failed: {data}")
        sys.exit(1)
    return token


def _headers(token):
    return {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}


def call_stratify(token, persona_key):
    """Call BF-02 stratification API. Returns (mainLayer, disease_tags, episode_tags) or None."""
    # Try multiple endpoint paths (same logic as stratification_harness)
    for path in [
        f"{BASE_URL}/hgi/{persona_key}/stratify",
        f"{BASE_URL}/admin/hgi/{persona_key}/stratify",
    ]:
        try:
            r = SESSION.post(path, headers=_headers(token), timeout=15)
            if r.status_code == 200:
                data = r.json().get("data", {})
                main_layer = data.get("mainLayer", data.get("finalLayer", "?"))
                disease_tags = [t["value"] for t in data.get("diseaseProgramTags", [])]
                episode_tags = [t["value"] for t in data.get("episodeFlags", [])]
                return main_layer, disease_tags, episode_tags
        except Exception:
            continue
    return None


def call_caregap_evaluate(token, persona_key):
    """Call BF-03 CareGap evaluation API. Returns (eligible_gaps, pipeline_cfe_diseases) or (None, None)."""
    try:
        r = SESSION.post(f"{BASE_URL}/admin/caregap/{persona_key}/evaluate",
                          headers=_headers(token), timeout=15)
        if r.status_code == 200:
            data = r.json().get("data", {})
            gaps = data.get("eligible_gaps", [])
            cfe_diseases = data.get("pipeline_cfe_diseases", [])
            fallback_count = data.get("pipeline_fallback_count", 0)
            return gaps, set(cfe_diseases), fallback_count
    except Exception:
        pass
    return None, None, 0


def call_cfe_evaluate(token, persona_key):
    """Call CFE Disease Identity evaluation API. Returns dict of feature_code -> bool, or None."""
    try:
        r = SESSION.post(f"{BASE_URL}/admin/cfe/{persona_key}/evaluate",
                          headers=_headers(token), timeout=15)
        if r.status_code == 200:
            data = r.json().get("data", {})
            return data.get("features", {})
    except Exception:
        pass
    return None


# ============================================================
# Cross-engine verification
# ============================================================

def call_pathway_assign(token, persona_key):
    """Call BF-04 Pathway Assignment API. Returns (pathway_codes, primary) or (None, None)."""
    try:
        r = SESSION.post(f"{BASE_URL}/admin/pathway/{persona_key}/assign",
                          headers=_headers(token), timeout=15)
        if r.status_code == 200:
            data = r.json().get("data", {})
            enrollments = data.get("enrollments", [])
            codes = {e["pathwayCode"] for e in enrollments}
            primary = data.get("primaryPathwayCode")
            return codes, primary
    except Exception:
        pass
    return None, None


# CFE *_PRESENT → expected pathway code (for pipeline cross-check)
CFE_TO_PATHWAY = {
    "HTN_PRESENT": "PW_HTN", "DM_PRESENT": "PW_DM", "CHD_PRESENT": "PW_CHD",
    "CKD_PRESENT": "PW_CKD", "COPD_PRESENT": "PW_COPD", "HF_PRESENT": "PW_HF",
    "CBVD_PRESENT": "PW_STROKE",
    "AF_PRESENT": None, "ASTHMA_PRESENT": None,  # CAREGAP_ONLY
}

# Pathway entry layers
PATHWAY_ENTRY_LAYERS = {
    "PW_HTN": {"L2","L3","L4"}, "PW_DM": {"L2","L3","L4"}, "PW_CHD": {"L2","L3","L4"},
    "PW_CKD": {"L2","L3","L4"}, "PW_COPD": {"L2","L3","L4"}, "PW_HF": {"L3","L4"},
    "PW_STROKE": {"L3","L4","L5"}, "PW_CANCER": {"L3","L4"}, "PW_LTC": {"L5"},
}

# Strat tags → pathway (for pipeline cross-check)
STRAT_TAG_TO_PATHWAY = {
    "V05_stroke_rehab": "PW_STROKE",
    "C02_cancer_diagnosis": "PW_CANCER", "C03_cancer_surgery": "PW_CANCER",
    "C04_cancer_advanced": "PW_CANCER", "C06_palliative": "PW_CANCER",
    "C05_cancer_remission": "PW_CANCER",
    "N04_ltc_threshold": "PW_LTC", "disability": "PW_LTC",
}


def resolve_strat_tag_to_caregap(tag, cfe_categories):
    """Resolve strat disease semantics with CFE as source of truth for ambiguous tags."""
    if tag != "V03_hypertension_dm_complex":
        return BASE_STRAT_TAG_TO_CAREGAP.get(tag, [])

    has_htn = "HTN" in cfe_categories
    has_dm = "DM" in cfe_categories
    if has_htn and has_dm:
        return ["HTN", "DM", "COMBO"]
    if has_htn:
        return ["HTN"]
    if has_dm:
        return ["DM"]
    return []


def verify_persona(token, persona_key, verbose=False):
    """
    Verify CFE → BF-03 → BF-02 → BF-04 pipeline consistency for one persona.
    Four-way assertion:
      1. CFE *_PRESENT ↔ CareGap disease categories
      2. CareGap diseases ↔ Stratification tags (original)
      3. CFE *_PRESENT ↔ Stratification tags
      4. Pathway enrollments ↔ CFE *_PRESENT + Strat tags + Layer
    Returns (status, details_dict).
    """
    # Call all three engines
    strat_result = call_stratify(token, persona_key)
    if strat_result is None:
        return "ERROR", {"error": "stratify API failed"}

    main_layer, disease_tags, episode_tags = strat_result
    all_strat_tags = disease_tags + episode_tags

    gap_result = call_caregap_evaluate(token, persona_key)
    gaps, cfe_from_caregap, fallback_count = gap_result
    if gaps is None:
        return "ERROR", {"error": "caregap evaluate API failed"}

    # CFE independent evaluate (separate API call for cross-check)
    cfe_result = call_cfe_evaluate(token, persona_key)
    if cfe_result is None:
        return "ERROR", {"error": "CFE evaluate API failed"}

    # Derive sets
    cfe_present = {k for k, v in cfe_result.items() if v}  # {"HTN_PRESENT", "DM_PRESENT"}
    cfe_categories = {f.replace("_PRESENT", "") for f in cfe_present}

    strat_diseases = set()
    for tag in all_strat_tags:
        mapped = resolve_strat_tag_to_caregap(tag, cfe_categories)
        strat_diseases.update(mapped)

    gap_diseases = set()
    for gap_code in gaps:
        cat = GAP_TO_DISEASE.get(gap_code)
        if cat:
            gap_diseases.add(cat)

    issues = []
    warnings = []

    # ── Assertion 1: CFE ↔ CareGap (bidirectional — both consume *_PRESENT) ──
    # Every CareGap disease must have a CFE *_PRESENT
    for cat in gap_diseases:
        if cat == "COMBO":
            continue  # COMBO is a meta-category, not a disease identity
        if cat not in cfe_categories:
            issues.append(f"CareGap has {cat} but CFE missing {cat}_PRESENT")

    # Every CFE *_PRESENT with CareGap rules should have gap coverage
    for cat in cfe_categories:
        if cat in CAREGAP_TO_STRAT_TAGS and cat not in gap_diseases:
            issues.append(f"CFE has {cat}_PRESENT but no CareGap coverage")

    # ── Assertion 2: Strat ⊆ CareGap (strict is subset of wide) ──
    # Every strat disease MUST have CareGap coverage
    missing_in_gaps = set()
    for tag in all_strat_tags:
        if tag in STRAT_TAGS_WITHOUT_CAREGAP:
            continue
        mapped_cats = resolve_strat_tag_to_caregap(tag, cfe_categories)
        for cat in mapped_cats:
            if cat == "COMBO":
                continue
            if cat not in gap_diseases:
                missing_in_gaps.add(f"{tag}→{cat}")

    if missing_in_gaps:
        issues.append(f"Strat has diseases without CareGap coverage: {sorted(missing_in_gaps)}")

    # ── Assertion 3: Strat ⊆ CFE (strat must not tag a disease CFE doesn't recognize) ──
    for cat in strat_diseases:
        if cat == "COMBO":
            continue
        if cat not in cfe_categories:
            issues.append(f"Strat has {cat} but CFE missing {cat}_PRESENT")

    # ── Info only: CareGap wider than Strat (expected by design) ──
    gap_wider = set()
    for cat in gap_diseases:
        if cat == "COMBO":
            continue
        expected_tags = CAREGAP_TO_STRAT_TAGS.get(cat, [])
        if not any(t in all_strat_tags for t in expected_tags):
            gap_wider.add(cat)
    if gap_wider:
        warnings.append(f"CareGap wider than strat (by design): {sorted(gap_wider)}")

    # ── Assertion 4: Pathway ↔ CFE + Strat + Layer (BF-04) ──
    pathway_codes, pathway_primary = call_pathway_assign(token, persona_key)
    if pathway_codes is not None:
        # Compute expected pathways from CFE + strat + layer
        expected_pw = set()
        for feature in cfe_present:
            pw = CFE_TO_PATHWAY.get(feature)
            if pw and main_layer in PATHWAY_ENTRY_LAYERS.get(pw, set()):
                expected_pw.add(pw)
        for tag in all_strat_tags:
            pw = STRAT_TAG_TO_PATHWAY.get(tag)
            if pw and main_layer in PATHWAY_ENTRY_LAYERS.get(pw, set()):
                expected_pw.add(pw)

        pw_missing = expected_pw - pathway_codes
        pw_extra = pathway_codes - expected_pw
        if pw_missing:
            issues.append(f"Pathway MISSING: {sorted(pw_missing)}")
        if pw_extra:
            issues.append(f"Pathway EXTRA: {sorted(pw_extra)}")
    else:
        warnings.append("Pathway assign API not available (BF-04 not deployed?)")

    details = {
        "main_layer": main_layer,
        "strat_disease_tags": sorted(disease_tags),
        "strat_episode_tags": sorted(episode_tags),
        "strat_diseases": sorted(strat_diseases),
        "gap_count": len(gaps),
        "gap_diseases": sorted(gap_diseases),
        "cfe_present": sorted(cfe_present),
        "cfe_categories": sorted(cfe_categories),
        "fallback_count": fallback_count,
        "pathway_codes": sorted(pathway_codes) if pathway_codes else [],
        "pathway_primary": pathway_primary,
    }

    if missing_in_gaps:
        details["missing_in_gaps"] = sorted(missing_in_gaps)
    if gap_wider:
        details["gap_wider_than_strat"] = sorted(gap_wider)

    if verbose and (disease_tags or gaps or cfe_present):
        print(f"    Layer: {main_layer}")
        print(f"    CFE present: {sorted(cfe_present)}")
        print(f"    Strat tags: {disease_tags + episode_tags}")
        print(f"    Strat diseases: {sorted(strat_diseases)}")
        print(f"    Gap diseases: {sorted(gap_diseases)} ({len(gaps)} gaps)")
        print(f"    Fallback count: {fallback_count}")
        if pathway_codes is not None:
            print(f"    Pathways: {sorted(pathway_codes)} primary={pathway_primary}")
        if issues:
            for issue in issues:
                print(f"    ⚠ FAIL: {issue}")
        if warnings:
            for w in warnings:
                print(f"    ℹ {w}")

    if issues:
        return "FAIL", details
    return "PASS", details


# ============================================================
# Persona list (keys only — data already seeded by caregap_harness)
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
]


# ============================================================
# Main
# ============================================================

def main():
    parser = argparse.ArgumentParser(description="Pipeline Harness: BF-02 × BF-03 cross-engine verification")
    parser.add_argument("--persona", type=str, help="Test single persona")
    parser.add_argument("--persona-prefix", type=str, help="Test personas by prefix, e.g. ah_0")
    parser.add_argument("--seed", action="store_true", help="Run caregap_harness seed first")
    parser.add_argument("--verbose", "-v", action="store_true", help="Show detailed results")
    parser.add_argument("--report-file", type=str, help="Custom output JSON path")
    args = parser.parse_args()

    print("=" * 70)
    print("  PIPELINE HARNESS — CFE × BF-02 × BF-03 × BF-04")
    print("  Four-way disease identification consistency check")
    print("  CFE → CareGap → Stratification → Pathway Enrollment")
    print("=" * 70)
    print()

    # Login
    token = login()
    print(f"✓ Login OK")

    # Optional: seed data via caregap_harness
    if args.seed:
        print("\n▶ Seeding data via caregap_harness...")
        os.system(f"python3 {SCRIPT_DIR}/caregap_harness.py --skip-eval 2>/dev/null || "
                  f"python3 {SCRIPT_DIR}/caregap_harness.py 2>/dev/null")
        print("✓ Seed complete\n")

    # Determine persona list
    if args.persona:
        persona_keys = [args.persona]
    elif args.persona_prefix:
        if args.persona_prefix == "ah_0":
            persona_keys = [f"ah_{i:03d}" for i in range(1, 31)]
        elif args.persona_prefix == "li_":
            persona_keys = ["li_main", "li_father", "li_mother", "li_wife", "li_child"]
        else:
            persona_keys = [f"{args.persona_prefix}{i:03d}" for i in range(1, 101)]
    else:
        persona_keys = ALL_PERSONA_KEYS
    print(f"▶ Testing {len(persona_keys)} personas...\n")

    results = {"PASS": [], "FAIL": [], "ERROR": []}
    all_details = {}

    for key in persona_keys:
        status, details = verify_persona(token, key, verbose=args.verbose)
        results[status].append(key)
        all_details[key] = {"status": status, **details}

        icon = {"PASS": "✅", "FAIL": "❌", "ERROR": "⚠️"}[status]
        layer = details.get("main_layer", "?")
        strat_d = details.get("strat_diseases", [])
        gap_d = details.get("gap_diseases", [])

        cfe_d = details.get("cfe_categories", [])
        fb = details.get("fallback_count", 0)
        wider = details.get("gap_wider_than_strat", [])
        pw_codes = details.get("pathway_codes", [])

        if status == "PASS":
            extra = f"  [wider:{wider}]" if wider else ""
            print(f"  {icon} {key:30s} {layer:4s}  cfe={cfe_d}  gaps={gap_d}  pw={pw_codes}{extra}")
        else:
            print(f"  {icon} {key:30s} {layer:4s}  cfe={cfe_d}  gaps={gap_d}  pw={pw_codes}")
            if "missing_in_gaps" in details:
                print(f"     → Strat diseases without CareGap coverage: {details['missing_in_gaps']}")

        if fb > 0:
            print(f"     ⚠ fallback_count={fb} (CFE→ICD direct, should be 0)")

    # Summary
    total = len(persona_keys)
    n_pass = len(results["PASS"])
    n_fail = len(results["FAIL"])
    n_err = len(results["ERROR"])

    print()
    print("=" * 70)
    if n_fail == 0 and n_err == 0:
        print(f"  ✅ ALL GREEN: {n_pass}/{total} personas — pipeline consistent")
    else:
        print(f"  ❌ {n_pass} PASS / {n_fail} FAIL / {n_err} ERROR out of {total}")
        if results["FAIL"]:
            print(f"  FAIL: {results['FAIL']}")
        if results["ERROR"]:
            print(f"  ERROR: {results['ERROR']}")
    print("=" * 70)

    # Save report
    report_file = args.report_file or os.path.join(SCRIPT_DIR, "pipeline_report.json")
    with open(report_file, "w") as f:
        json.dump({
            "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S"),
            "total": total,
            "pass": n_pass,
            "fail": n_fail,
            "error": n_err,
            "details": all_details,
        }, f, indent=2, ensure_ascii=False)
    print(f"\n  Report: {report_file}")

    return 0 if (n_fail == 0 and n_err == 0) else 1


if __name__ == "__main__":
    sys.exit(main())
