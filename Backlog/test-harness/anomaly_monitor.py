#!/usr/bin/env python3
"""
P1-C: Four Anomaly Monitoring Indicators

Scans all personas through the pipeline and reports structural anomalies:
  1. CFE-positive but no pathway enrollment
  2. Active pathway but zero tasks
  3. CFE-positive but L0 (chronic-positive no-man's-land)
  4. LOW-confidence layer share by disease domain

Run: python3 Backlog/test-harness/anomaly_monitor.py [persona_prefix]
  Default prefix: ah_0 (scans ah_001-ah_030)
  Example: python3 Backlog/test-harness/anomaly_monitor.py li_ (scans 5 core personas)
"""

import json
import sys
import argparse
import subprocess
import urllib.request
from collections import defaultdict

BASE = "http://localhost:8080/api/v1"
TOKEN = None
OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))

# Disease domains that SHOULD have a pathway
DOMAIN_TO_PATHWAY = {
    "HTN_PRESENT": "PW_HTN",
    "DM_PRESENT": "PW_DM",
    "CHD_PRESENT": "PW_CHD",
    "COPD_PRESENT": "PW_COPD",
    "CKD_PRESENT": "PW_CKD",
    "HF_PRESENT": "PW_HF",
    "CBVD_PRESENT": "PW_STROKE",
}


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


def api_post(path, data=None):
    req = urllib.request.Request(
        f"{BASE}{path}",
        data=json.dumps(data).encode() if data else None,
        headers={"Authorization": f"Bearer {TOKEN}", "Content-Type": "application/json"},
        method="POST"
    )
    try:
        return json.loads(OPENER.open(req).read())
    except Exception as e:
        return {"error": str(e)}


def api_get(path):
    req = urllib.request.Request(
        f"{BASE}{path}",
        headers={"Authorization": f"Bearer {TOKEN}"},
        method="GET"
    )
    try:
        return json.loads(OPENER.open(req).read())
    except Exception as e:
        return {"error": str(e)}


def run_pipeline(persona_key):
    response = api_post(f"/admin/pipeline/{persona_key}/run-full")
    return response.get("data", response)


def scan_personas(keys):
    results = []
    failed = []
    for key in keys:
        data = run_pipeline(key)
        if "error" in data or not data.get("stratification"):
            failed.append(key)
            continue

        cfe = data.get("cfe", {})
        di = {k for k, v in cfe.get("diseaseIdentity", {}).items() if v}
        strat = data.get("stratification", {})
        layer = strat.get("mainLayer", "?")
        confidence = strat.get("confidence", "HIGH")
        flags = strat.get("supportingFlags", [])
        pw = data.get("pathway", {})
        enrolled = {e["pathwayCode"] for e in pw.get("enrollments", [])}
        tg = data.get("taskGeneration", {})
        task_count = tg.get("generated", 0)
        dedup = tg.get("skippedDedup", 0)
        stage_filter = tg.get("skippedStageFilter", 0)

        results.append({
            "key": key,
            "cfe_present": di,
            "layer": layer,
            "confidence": confidence,
            "flags": flags,
            "enrolled_pathways": enrolled,
            "tasks_generated": task_count,
            "tasks_dedup": dedup,
            "tasks_stage_filter": stage_filter,
        })
    return results, failed


def indicator_1_cfe_no_pathway(results):
    """CFE-positive but no matching pathway enrollment."""
    print("=" * 70)
    print("INDICATOR 1: CFE-positive but no pathway")
    print("=" * 70)
    anomalies = []
    for r in results:
        for feature in r["cfe_present"]:
            expected_pw = DOMAIN_TO_PATHWAY.get(feature)
            if expected_pw and expected_pw not in r["enrolled_pathways"]:
                anomalies.append((r["key"], feature, expected_pw, r["layer"]))

    if anomalies:
        for key, feature, expected, layer in anomalies:
            print(f"  [ALERT] {key}: {feature} active but {expected} not enrolled (layer={layer})")
    else:
        print("  [OK] All CFE-positive personas have matching pathways")
    print(f"  Count: {len(anomalies)} anomalies\n")
    return anomalies


def indicator_2_pathway_zero_tasks(results):
    """Active pathway but zero tasks (including dedup and stage-filtered)."""
    print("=" * 70)
    print("INDICATOR 2: Active pathway but zero tasks")
    print("=" * 70)
    anomalies = []
    for r in results:
        if r["enrolled_pathways"]:
            total_activity = r["tasks_generated"] + r["tasks_dedup"] + r["tasks_stage_filter"]
            if total_activity == 0:
                anomalies.append((r["key"], list(r["enrolled_pathways"]), r["layer"]))

    if anomalies:
        for key, pws, layer in anomalies:
            print(f"  [ALERT] {key}: pathways={pws} but 0 tasks/dedup/stageFilter (layer={layer})")
    else:
        print("  [OK] All enrolled personas have task activity")
    print(f"  Count: {len(anomalies)} anomalies\n")
    return anomalies


def indicator_3_cfe_positive_l0(results):
    """CFE-positive but mainLayer = L0 (chronic patient in no-man's-land)."""
    print("=" * 70)
    print("INDICATOR 3: CFE-positive but L0 (no-man's-land)")
    print("=" * 70)
    anomalies = []
    for r in results:
        if r["cfe_present"] and r["layer"] == "L0":
            anomalies.append((r["key"], list(r["cfe_present"]), r["flags"]))

    if anomalies:
        for key, features, flags in anomalies:
            print(f"  [CRITICAL] {key}: {features} present but layer=L0 (flags={flags})")
    else:
        print("  [OK] No chronic-positive personas at L0")
    print(f"  Count: {len(anomalies)} anomalies\n")
    return anomalies


def indicator_5_task_intensity(results):
    """Task generation intensity distribution (per-person, median, P95, multi-pathway)."""
    print("=" * 70)
    print("INDICATOR 5: Task generation intensity distribution")
    print("=" * 70)

    totals = []
    multi_pw_totals = []

    for r in results:
        total = r["tasks_generated"] + r["tasks_dedup"] + r["tasks_stage_filter"]
        totals.append(total)
        if len(r["enrolled_pathways"]) >= 2:
            multi_pw_totals.append(total)

    if not totals:
        print("  [INFO] No data")
        print()
        return {}

    totals_sorted = sorted(totals)
    n = len(totals_sorted)
    avg = sum(totals) / n
    median = totals_sorted[n // 2]
    p95_idx = min(int(n * 0.95), n - 1)
    p95 = totals_sorted[p95_idx]
    max_val = totals_sorted[-1]

    print(f"  All personas ({n}):")
    print(f"    Mean:   {avg:.1f}")
    print(f"    Median: {median}")
    print(f"    P95:    {p95}")
    print(f"    Max:    {max_val}")

    if multi_pw_totals:
        mp_avg = sum(multi_pw_totals) / len(multi_pw_totals)
        mp_sorted = sorted(multi_pw_totals)
        mp_median = mp_sorted[len(mp_sorted) // 2]
        level = "WATCH" if mp_avg > 15 else "INFO"
        print(f"  Multi-pathway ({len(multi_pw_totals)}):")
        print(f"    [{level}] Mean: {mp_avg:.1f}, Median: {mp_median}, Max: {mp_sorted[-1]}")
    else:
        print("  Multi-pathway: 0 personas")

    # Flag if P95 > 20 (potential task explosion)
    if p95 > 20:
        print(f"  [WATCH] P95={p95} exceeds 20 — potential task explosion risk")

    print()
    return {"mean": avg, "median": median, "p95": p95, "max": max_val,
            "multi_pw_mean": sum(multi_pw_totals) / len(multi_pw_totals) if multi_pw_totals else 0}


def indicator_6_gap_reassessment(results):
    """Gap reassessment success rate (tasks completed → gaps closed)."""
    print("=" * 70)
    print("INDICATOR 6: Gap reassessment tracking (placeholder)")
    print("=" * 70)
    # This indicator requires task completion data which isn't available
    # in a cold pipeline run. It tracks:
    #   - How many tasks have been marked completed
    #   - Of those, how many triggered gap reassessment
    #   - Of those reassessments, how many successfully closed the gap
    #
    # For now, report the dedup ratio as a proxy:
    #   High dedup = many tasks already covered by existing evidence
    total_generated = sum(r["tasks_generated"] for r in results)
    total_dedup = sum(r["tasks_dedup"] for r in results)
    total_stage = sum(r["tasks_stage_filter"] for r in results)
    total_all = total_generated + total_dedup + total_stage

    if total_all > 0:
        dedup_pct = total_dedup / total_all * 100
        stage_pct = total_stage / total_all * 100
        gen_pct = total_generated / total_all * 100
        print(f"  Task disposition (proxy for gap coverage):")
        print(f"    Generated (new):     {total_generated:4d} ({gen_pct:.0f}%)")
        print(f"    Dedup (evidence):    {total_dedup:4d} ({dedup_pct:.0f}%)")
        print(f"    Stage-filtered:      {total_stage:4d} ({stage_pct:.0f}%)")
        print(f"    Total candidates:    {total_all:4d}")
        if dedup_pct > 70:
            print(f"  [INFO] High dedup rate ({dedup_pct:.0f}%) — existing evidence covers most tasks")
        elif dedup_pct < 20:
            print(f"  [WATCH] Low dedup rate ({dedup_pct:.0f}%) — few tasks have supporting evidence")
    else:
        print("  [INFO] No task data")

    print(f"\n  NOTE: Full gap reassessment tracking requires task completion events.")
    print(f"  This indicator will be fully operational after BF-05 task closure loop.\n")
    return {"generated": total_generated, "dedup": total_dedup, "stage_filtered": total_stage}


def indicator_7_caregap_status_distribution():
    """CareGap instance status distribution and overdue share."""
    print("=" * 70)
    print("INDICATOR 7: CareGap instance status distribution")
    print("=" * 70)

    resp = api_get("/admin/caregap/instances")
    data = resp.get("data", [])
    if not isinstance(data, list):
        print("  [ERROR] Unable to load care gap instances")
        print()
        return {}

    counts = defaultdict(int)
    for item in data:
        counts[item.get("status", "UNKNOWN")] += 1

    total = sum(counts.values())
    overdue = counts.get("OVERDUE", 0)
    overdue_share = (overdue / total * 100) if total else 0

    for status in ["DUE", "OVERDUE", "CLOSED", "WAIVED", "EXEMPT"]:
        print(f"  {status:8s}: {counts.get(status, 0)}")
    if overdue_share > 50:
        print(f"  [WATCH] OVERDUE share is {overdue_share:.0f}% (> 50%)")
    else:
        print(f"  [OK] OVERDUE share is {overdue_share:.0f}%")
    print()
    return {"counts": dict(counts), "overdue_share": overdue_share, "total": total}


def indicator_8_kpi_score_extremes():
    """Detect all-zero or all-perfect KPI scores."""
    print("=" * 70)
    print("INDICATOR 8: KPI score anomaly detection")
    print("=" * 70)

    period = "2026-04"
    api_post(f"/admin/kpi/calculate-all?period={period}")
    resp = api_get(f"/admin/kpi/rankings/{period}")
    data = resp.get("data", [])
    if not isinstance(data, list):
        print("  [ERROR] Unable to load KPI rankings")
        print()
        return {}

    zero_scores = [item.get("doctorKey") for item in data if item.get("totalScore") == 0]
    perfect_scores = [item.get("doctorKey") for item in data if item.get("totalScore") == 100]

    print(f"  zero-score doctors:    {len(zero_scores)} {zero_scores}")
    print(f"  perfect-score doctors: {len(perfect_scores)} {perfect_scores}")
    if zero_scores:
        print("  [WATCH] KPI has all-zero doctors")
    if perfect_scores:
        print("  [WATCH] KPI has perfect-score doctors")
    if not zero_scores and not perfect_scores:
        print("  [OK] No extreme KPI outliers")
    print()
    return {"zero_scores": zero_scores, "perfect_scores": perfect_scores, "count": len(data)}


def indicator_9_frontend_mock_baseline():
    """Detect regression in Promise.resolve(MOCK) usage."""
    print("=" * 70)
    print("INDICATOR 9: Frontend Promise.resolve(MOCK) baseline")
    print("=" * 70)

    cmd = [
        "rg",
        "-n",
        "Promise\\.resolve\\(MOCK",
        "frontend/api.ts",
        "frontend/admin/api.ts",
        "frontend/caregiver/api.ts",
    ]
    proc = subprocess.run(
        cmd,
        cwd="/Users/qq.huang/COPY-practice",
        capture_output=True,
        text=True,
        check=False,
    )
    matches = [line for line in proc.stdout.splitlines() if line.strip()]
    count = len(matches)
    if count > 0:
        print(f"  [WATCH] Promise.resolve(MOCK) count regressed to {count}")
        for line in matches[:10]:
            print(f"    {line}")
    else:
        print("  [OK] Promise.resolve(MOCK) count is 0")
    print()
    return {"count": count, "matches": matches[:10]}


def indicator_4_low_confidence_share(results):
    """LOW-confidence layer share by disease domain."""
    print("=" * 70)
    print("INDICATOR 4: LOW-confidence share by disease domain")
    print("=" * 70)

    domain_stats = defaultdict(lambda: {"total": 0, "low": 0, "personas": []})

    for r in results:
        for feature in r["cfe_present"]:
            domain = feature.replace("_PRESENT", "")
            domain_stats[domain]["total"] += 1
            if r["confidence"] == "LOW":
                domain_stats[domain]["low"] += 1
                domain_stats[domain]["personas"].append(r["key"])

    for domain in sorted(domain_stats.keys()):
        s = domain_stats[domain]
        pct = (s["low"] / s["total"] * 100) if s["total"] > 0 else 0
        level = "WATCH" if pct > 50 else "INFO" if pct > 0 else "OK"
        detail = f" ({', '.join(s['personas'])})" if s["personas"] else ""
        print(f"  [{level}] {domain}: {s['low']}/{s['total']} LOW ({pct:.0f}%){detail}")

    print()
    return domain_stats


def main():
    parser = argparse.ArgumentParser(description="Structural anomaly monitor")
    parser.add_argument("prefix_arg", nargs="?", help="Persona prefix, e.g. ah_0 or li_")
    parser.add_argument("--prefix", dest="prefix_kw", help="Persona prefix, e.g. ah_0 or li_")
    args = parser.parse_args()
    prefix = args.prefix_kw or args.prefix_arg or "ah_0"

    print(f"\n  Anomaly Monitor — scanning personas with prefix '{prefix}'\n")
    login()

    # Generate persona keys
    if prefix == "ah_0":
        keys = [f"ah_0{i:02d}" for i in range(1, 31)]
    elif prefix == "li_":
        keys = ["li_main", "li_father", "li_mother", "li_wife", "li_child"]
    else:
        keys = [f"{prefix}{i:03d}" for i in range(1, 101)]

    print(f"  Scanning {len(keys)} personas...")
    results, failed = scan_personas(keys)
    print(f"  Got {len(results)} valid pipeline results")
    if failed:
        print(f"  [WARN] Pipeline unavailable for {len(failed)} personas: {', '.join(failed[:10])}")
    print()

    a1 = indicator_1_cfe_no_pathway(results)
    a2 = indicator_2_pathway_zero_tasks(results)
    a3 = indicator_3_cfe_positive_l0(results)
    a4 = indicator_4_low_confidence_share(results)
    a5 = indicator_5_task_intensity(results)
    a6 = indicator_6_gap_reassessment(results)
    a7 = indicator_7_caregap_status_distribution()
    a8 = indicator_8_kpi_score_extremes()
    a9 = indicator_9_frontend_mock_baseline()

    # Summary
    print("=" * 70)
    print("ANOMALY SUMMARY")
    print("=" * 70)
    total_anomalies = len(a1) + len(a2) + len(a3)
    low_domains = sum(1 for d in a4.values() if d["low"] > 0)
    print(f"  CFE-positive no pathway:  {len(a1)}")
    print(f"  Active pathway 0 tasks:   {len(a2)}")
    print(f"  CFE-positive at L0:       {len(a3)} {'(CRITICAL!)' if a3 else ''}")
    print(f"  Domains with LOW-conf:    {low_domains}")
    if a5:
        print(f"  Task intensity (P95):     {a5.get('p95', '?')}")
        if a5.get("multi_pw_mean"):
            print(f"  Multi-pathway avg tasks:  {a5['multi_pw_mean']:.1f}")
    if a6:
        print(f"  Task dedup rate:          {a6['dedup']}/{a6['dedup']+a6['generated']+a6['stage_filtered']}")
    if a7:
        print(f"  CareGap overdue share:    {a7.get('overdue_share', 0):.0f}%")
    if a8:
        print(f"  KPI zero/perfect doctors: {len(a8.get('zero_scores', []))}/{len(a8.get('perfect_scores', []))}")
    if a9:
        print(f"  Promise.resolve(MOCK):    {a9.get('count', 0)}")
    print(f"  Pipeline unavailable:     {len(failed)}")
    print(f"\n  Total structural anomalies: {total_anomalies}")

    if a3:
        print("\n  ACTION REQUIRED: CFE-positive at L0 must be investigated immediately")

    sys.exit(1 if a3 else 0)  # Exit 1 only for critical (L0 violations)


if __name__ == "__main__":
    main()
