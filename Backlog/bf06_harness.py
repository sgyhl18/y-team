#!/usr/bin/env python3
"""
BF-06 Harness — Cross-engine end-to-end integration assertions.

Validates:
  A: CFE -> Strat consistency
  B: CFE -> Pathway consistency
  C: Strat -> Task consistency
  D: CareGap -> Task linkage
  E: Pathway -> Task coverage
  F: Task curation accounting
  G: Completion loop
  H: management-tasks visibility budget
  I: Healthy full-chain behavior
  J: Multi-path combo chain
"""

import argparse
import json
import math
import os
import sys

try:
    import requests
except ImportError:
    print("ERROR: 'requests' package required. Install: pip install requests")
    sys.exit(1)


BASE_URL = "http://localhost:8080/api/v1"
SESSION = requests.Session()
SESSION.trust_env = False

LI_PERSONAS = ["li_main", "li_father", "li_mother", "li_wife", "li_child"]
BF05_PERSONAS = [
    "bf05_htn_stable", "bf05_dm_intensified", "bf05_combo", "bf05_healthy",
    "bf05_enrolled", "bf05_complete", "bf05_with_gap", "bf05_multi_path",
]
AH_PERSONAS = [f"ah_{i:03d}" for i in range(1, 31)]
BF06_PERSONAS = [
    "bf06_healthy_full", "bf06_single_htn", "bf06_triple_combo",
    "bf06_quad_path", "bf06_sparse_chronic", "bf06_completion",
]
ALL_PERSONAS = LI_PERSONAS + BF05_PERSONAS + AH_PERSONAS + BF06_PERSONAS

DISPLAY_BUDGET = 8

CFE_TO_PATHWAY = {
    "HTN": "PW_HTN",
    "DM": "PW_DM",
    "CHD": "PW_CHD",
    "CKD": "PW_CKD",
    "COPD": "PW_COPD",
    "HF": "PW_HF",
    "CBVD": "PW_STROKE",
}

BASE_STRAT_TAG_TO_CAREGAP = {
    "V01_hypertension": ["HTN"],
    "V02_diabetes": ["DM"],
    "V03_hypertension_dm_complex": ["HTN", "DM", "COMBO"],
    "V06_af": ["AF"],
    "V07_heart_failure": ["HF"],
    "V08_chd_secondary_prevention": ["CHD"],
    "V10_ckd_diabetes": ["CKD", "DM"],
    "R01_copd_frequent_exacerbation": ["COPD"],
    "V12_stroke_secondary_prevention": ["CBVD"],
}


def login():
    resp = SESSION.post(
        f"{BASE_URL}/auth/login",
        json={"phone": "13900139000", "password": "admin123"},
    )
    resp.raise_for_status()
    token = resp.json()["data"]["accessToken"]
    return {"Authorization": f"Bearer {token}"}


def unwrap(payload):
    if isinstance(payload, dict) and "data" in payload and set(payload.keys()) <= {"code", "msg", "data"}:
        return payload["data"]
    return payload


def run_full(headers, persona_key):
    resp = SESSION.post(f"{BASE_URL}/admin/pipeline/{persona_key}/run-full", headers=headers)
    resp.raise_for_status()
    return unwrap(resp.json())


def get_management_tasks(headers, persona_key):
    resp = SESSION.get(f"{BASE_URL}/health/{persona_key}/management-tasks", headers=headers)
    resp.raise_for_status()
    return unwrap(resp.json())


def complete_task(headers, persona_key, task_id):
    resp = SESSION.post(f"{BASE_URL}/health/{persona_key}/tasks/{task_id}/complete", headers=headers)
    resp.raise_for_status()
    return unwrap(resp.json())


def resolve_strat_tag_to_caregap(tag, cfe_categories):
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


def cfe_categories_from_result(result):
    disease_identity = result.get("cfe", {}).get("diseaseIdentity", {})
    categories = set()
    for feature, present in disease_identity.items():
        if not present or not feature.endswith("_PRESENT"):
            continue
        categories.add(feature.replace("_PRESENT", ""))
    return categories


def strat_categories_from_result(result, cfe_categories):
    strat = result.get("stratification", {})
    raw_tags = (
        strat.get("diseaseProgramTags", [])
        + strat.get("episodeFlags", [])
    )
    tags = []
    for tag in raw_tags:
        if isinstance(tag, str):
            tags.append(tag)
        elif isinstance(tag, dict):
            code = tag.get("code") or tag.get("tag") or tag.get("value") or tag.get("name")
            if code:
                tags.append(code)
    categories = set()
    for tag in tags:
        categories.update(resolve_strat_tag_to_caregap(tag, cfe_categories))
    return categories


def active_pathways_from_result(result):
    enrollments = result.get("pathway", {}).get("enrollments", [])
    return {
        enrollment.get("pathwayCode")
        for enrollment in enrollments
        if enrollment.get("status") == "ACTIVE" and enrollment.get("pathwayCode")
    }


def strat_supports_fallback(result):
    flags = set(result.get("stratification", {}).get("supportingFlags", []))
    return bool(flags.intersection({
        "CHRONIC_CONFIRMED_SPARSE_DATA",
        "NO_ACTIVE_MANAGEMENT_EVIDENCE",
        "UNMATCHED_ACTIVE_PATIENT",
    }))


class AssertionResult:
    def __init__(self, assertion_id, name):
        self.id = assertion_id
        self.name = name
        self.checks = []
        self.pass_count = 0
        self.fail_count = 0

    def check(self, label, passed, detail=""):
        status = "PASS" if passed else "FAIL"
        self.checks.append((label, status, detail))
        if passed:
            self.pass_count += 1
        else:
            self.fail_count += 1

    @property
    def passed(self):
        return self.fail_count == 0

    def summary(self):
        status = "PASS" if self.passed else "FAIL"
        total = self.pass_count + self.fail_count
        return f"[{status}] {self.id}: {self.name} ({self.pass_count}/{total})"


def preload(headers, personas):
    data = {}
    for persona in personas:
        try:
            data[persona] = run_full(headers, persona)
        except Exception as exc:
            data[persona] = {"__error__": str(exc)}
    return data


def run_assertions(headers, data, only=None):
    results = []

    if only is None or only == "A":
        a = AssertionResult("A", "CFE -> Strat consistency")
        for persona, result in data.items():
            if "__error__" in result:
                a.check(f"{persona}: pipeline ran", False, result["__error__"])
                continue
            cfe_categories = cfe_categories_from_result(result)
            strat_categories = strat_categories_from_result(result, cfe_categories)
            layer = result.get("stratification", {}).get("mainLayer")
            active_pathways = active_pathways_from_result(result)
            fallback_supported = layer != "L0" and strat_supports_fallback(result)
            missing = sorted(
                cat for cat in cfe_categories
                if (
                    cat not in strat_categories
                    and CFE_TO_PATHWAY.get(cat) not in active_pathways
                    and not fallback_supported
                )
            )
            a.check(
                f"{persona}: CFE categories semantically covered",
                not missing,
                (
                    f"cfe={sorted(cfe_categories)}, strat={sorted(strat_categories)}, "
                    f"active={sorted(active_pathways)}, layer={layer}, "
                    f"flags={result.get('stratification', {}).get('supportingFlags', [])}, "
                    f"missing={missing}"
                ),
            )
        results.append(a)

    if only is None or only == "B":
        b = AssertionResult("B", "CFE -> Pathway consistency")
        for persona, result in data.items():
            if "__error__" in result:
                b.check(f"{persona}: pipeline ran", False, result["__error__"])
                continue
            cfe_categories = cfe_categories_from_result(result)
            active_codes = active_pathways_from_result(result)
            missing = []
            for category in sorted(cfe_categories):
                pathway = CFE_TO_PATHWAY.get(category)
                if pathway and pathway not in active_codes:
                    missing.append(f"{category}->{pathway}")
            b.check(
                f"{persona}: disease pathways active",
                not missing,
                f"active={sorted(active_codes)}, missing={missing}",
            )
        results.append(b)

    if only is None or only == "C":
        c = AssertionResult("C", "Strat -> Task consistency")
        for persona, result in data.items():
            if "__error__" in result:
                c.check(f"{persona}: pipeline ran", False, result["__error__"])
                continue
            layer = result.get("stratification", {}).get("mainLayer")
            tasks = result.get("taskGeneration", {}).get("tasks", [])
            enrollments = result.get("pathway", {}).get("enrollments", [])
            generation_sources = {task.get("generationSource") for task in tasks}
            if layer == "L0":
                valid = not enrollments and generation_sources <= {"HEALTHY_BASE"}
                c.check(
                    f"{persona}: L0 stays healthy-base only",
                    valid,
                    f"enrollments={len(enrollments)}, sources={sorted(generation_sources)}",
                )
            else:
                valid = not enrollments or any(src in {"PATHWAY", "COMBO_PATHWAY"} for src in generation_sources)
                c.check(
                    f"{persona}: chronic layer yields pathway tasks",
                    valid,
                    f"layer={layer}, enrollments={len(enrollments)}, sources={sorted(generation_sources)}",
                )
        results.append(c)

    if only is None or only == "D":
        d = AssertionResult("D", "CareGap -> Task linkage")
        for persona, result in data.items():
            if "__error__" in result:
                d.check(f"{persona}: pipeline ran", False, result["__error__"])
                continue
            gaps = result.get("careGap", {}).get("eligibleGaps", [])
            tasks = result.get("taskGeneration", {}).get("tasks", [])
            if gaps:
                linked = any(task.get("taskType") in {"随访", "检验", "评估", "用药依从", "早筛"} for task in tasks)
                d.check(
                    f"{persona}: eligible gaps have task activity",
                    linked,
                    f"gaps={gaps}, taskTypes={[task.get('taskType') for task in tasks]}",
                )
        results.append(d)

    if only is None or only == "E":
        e = AssertionResult("E", "Pathway -> Task coverage")
        for persona, result in data.items():
            if "__error__" in result:
                e.check(f"{persona}: pipeline ran", False, result["__error__"])
                continue
            enrollments = result.get("pathway", {}).get("enrollments", [])
            tasks = result.get("taskGeneration", {}).get("tasks", [])
            combo_present = any(task.get("displayBundleCode") == "CARDIOMETABOLIC_COMBO" for task in tasks)
            task_pathways = {task.get("pathwayCode") for task in tasks}
            for enrollment in enrollments:
                pathway = enrollment.get("pathwayCode")
                covered = pathway in task_pathways
                if not covered and combo_present and pathway in {"PW_HTN", "PW_DM", "PW_CHD"}:
                    covered = True
                e.check(
                    f"{persona}: {pathway} has task coverage",
                    covered,
                    f"taskPathways={sorted(code for code in task_pathways if code)} combo={combo_present}",
                )
        results.append(e)

    if only is None or only == "F":
        f = AssertionResult("F", "Task curation accounting")
        for persona, result in data.items():
            if "__error__" in result:
                f.check(f"{persona}: pipeline ran", False, result["__error__"])
                continue
            task_gen = result.get("taskGeneration", {})
            tasks = task_gen.get("tasks", [])
            visible = task_gen.get("visibleCount", 0)
            merged = task_gen.get("mergedCount", 0)
            suppressed = task_gen.get("suppressedCount", 0)
            f.check(
                f"{persona}: visible+merged+suppressed reconciles",
                visible + merged + suppressed == len(tasks),
                f"visible={visible}, merged={merged}, suppressed={suppressed}, tasks={len(tasks)}",
            )
        results.append(f)

    if only is None or only == "G":
        g = AssertionResult("G", "Completion loop")
        persona = "bf06_completion"
        result = data.get(persona, {})
        if "__error__" in result:
            g.check(f"{persona}: pipeline ran", False, result["__error__"])
        else:
            tasks = result.get("taskGeneration", {}).get("tasks", [])
            visible_tasks = [task for task in tasks if task.get("displayStatus") == "VISIBLE"]
            if not visible_tasks:
                g.check(f"{persona}: has visible task to complete", False, "no visible tasks")
            else:
                task = visible_tasks[0]
                task_id = task.get("taskId")
                try:
                    completion = complete_task(headers, persona, task_id)
                    g.check(
                        f"{persona}: completion returns non-negative points",
                        completion.get("pointsEarned", -1) >= 0,
                        f"response={completion}",
                    )
                    cards = get_management_tasks(headers, persona)
                    remaining_ids = {card.get("id") or card.get("taskId") for card in cards}
                    g.check(
                        f"{persona}: completed task disappears from visible list",
                        task_id not in remaining_ids,
                        f"completedTask={task_id}, remaining={sorted(x for x in remaining_ids if x is not None)}",
                    )
                except Exception as exc:
                    g.check(f"{persona}: completion API works", False, str(exc))
        results.append(g)

    if only is None or only == "H":
        h = AssertionResult("H", "management-tasks visibility budget")
        for persona, result in data.items():
            if "__error__" in result:
                h.check(f"{persona}: pipeline ran", False, result["__error__"])
                continue
            try:
                cards = get_management_tasks(headers, persona)
                visible = result.get("taskGeneration", {}).get("visibleCount", 0)
                h.check(
                    f"{persona}: management-tasks <= {DISPLAY_BUDGET}",
                    len(cards) <= DISPLAY_BUDGET,
                    f"cards={len(cards)}",
                )
                h.check(
                    f"{persona}: management-tasks matches visible count",
                    len(cards) in {visible, max(visible - 1, 0)},
                    f"cards={len(cards)}, visibleCount={visible}",
                )
            except Exception as exc:
                h.check(f"{persona}: management-tasks API works", False, str(exc))
        results.append(h)

    if only is None or only == "I":
        i = AssertionResult("I", "Healthy full-chain")
        persona = "bf06_healthy_full"
        result = data.get(persona, {})
        if "__error__" in result:
            i.check(f"{persona}: pipeline ran", False, result["__error__"])
        else:
            cfe_categories = cfe_categories_from_result(result)
            layer = result.get("stratification", {}).get("mainLayer")
            enrollments = result.get("pathway", {}).get("enrollments", [])
            tasks = result.get("taskGeneration", {}).get("tasks", [])
            i.check(f"{persona}: no chronic CFE identities", not cfe_categories, f"cfe={sorted(cfe_categories)}")
            i.check(f"{persona}: stratifies to L0", layer == "L0", f"layer={layer}")
            i.check(f"{persona}: has zero enrollments", len(enrollments) == 0, f"enrollments={len(enrollments)}")
            i.check(
                f"{persona}: tasks are healthy-base only",
                bool(tasks) and all(task.get("generationSource") == "HEALTHY_BASE" for task in tasks),
                f"sources={sorted({task.get('generationSource') for task in tasks})}",
            )
        results.append(i)

    if only is None or only == "J":
        j = AssertionResult("J", "Multi-path combo chain")
        for persona in ("bf06_triple_combo", "bf06_quad_path"):
            result = data.get(persona, {})
            if "__error__" in result:
                j.check(f"{persona}: pipeline ran", False, result["__error__"])
                continue
            task_gen = result.get("taskGeneration", {})
            tasks = task_gen.get("tasks", [])
            visible = task_gen.get("visibleCount", 0)
            combo_tasks = [task for task in tasks if task.get("displayBundleCode") == "CARDIOMETABOLIC_COMBO"]
            merged = [task for task in tasks if task.get("displayStatus") == "MERGED_CHILD"]
            j.check(f"{persona}: combo bundle exists", len(combo_tasks) > 0, f"comboTasks={len(combo_tasks)}")
            j.check(f"{persona}: visible <= {DISPLAY_BUDGET}", visible <= DISPLAY_BUDGET, f"visible={visible}")
            j.check(f"{persona}: merged children exist", len(merged) > 0, f"merged={len(merged)}")
        results.append(j)

    return results


def load_personas(args):
    if args.personas_file:
        with open(args.personas_file, "r", encoding="utf-8") as handle:
            payload = json.load(handle)
        if isinstance(payload, dict):
            personas = payload.get("personas", [])
        else:
            personas = payload
        return list(personas)
    return ALL_PERSONAS


def percentile(values, ratio):
    if not values:
        return 0
    values_sorted = sorted(values)
    idx = min(int(len(values_sorted) * ratio), len(values_sorted) - 1)
    return values_sorted[idx]


def collect_persona_failures(results, personas):
    failures = {persona: [] for persona in personas}
    for result in results:
        for label, status, detail in result.checks:
            if status != "FAIL":
                continue
            persona = label.split(":", 1)[0]
            if persona in failures:
                failures[persona].append({"label": label, "detail": detail})
    return failures


def build_expansion_report(personas, data, results):
    failures = collect_persona_failures(results, personas)
    visible_counts = []
    raw_counts = []
    combo_multipath = 0
    combo_merged_hits = 0
    zero_task_count = 0
    per_person = []

    for persona in personas:
        result = data.get(persona, {})
        task_gen = result.get("taskGeneration", {})
        tasks = task_gen.get("tasks", [])
        visible = task_gen.get("visibleCount", 0)
        raw = len(tasks)
        merged = task_gen.get("mergedCount", 0)
        active_pathways = sorted(active_pathways_from_result(result))
        multipath = len(active_pathways) > 1

        visible_counts.append(visible)
        raw_counts.append(raw)
        if raw == 0:
            zero_task_count += 1
            failures[persona].append({"label": f"{persona}: non-zero task generation", "detail": "raw=0"})
        if visible > DISPLAY_BUDGET:
            failures[persona].append({"label": f"{persona}: visible budget", "detail": f"visible={visible}"})
        if raw > 15:
            failures[persona].append({"label": f"{persona}: raw task ceiling", "detail": f"raw={raw}"})

        if multipath:
            combo_multipath += 1
            if merged > 0:
                combo_merged_hits += 1

        per_person.append({
            "persona": persona,
            "layer": result.get("stratification", {}).get("mainLayer"),
            "active_pathways": active_pathways,
            "visible": visible,
            "raw": raw,
            "merged": merged,
            "suppressed": task_gen.get("suppressedCount", 0),
            "failures": failures[persona],
        })

    pass_count = sum(1 for persona in personas if not failures[persona])
    fail_count = len(personas) - pass_count
    report = {
        "total_personas": len(personas),
        "pass": pass_count,
        "fail": fail_count,
        "stats": {
            "max_visible": max(visible_counts) if visible_counts else 0,
            "p95_visible": percentile(visible_counts, 0.95),
            "max_raw": max(raw_counts) if raw_counts else 0,
            "p95_raw": percentile(raw_counts, 0.95),
            "combo_merge_rate": round(combo_merged_hits / combo_multipath, 4) if combo_multipath else 0.0,
            "zero_task_count": zero_task_count,
        },
        "personas": per_person,
    }
    return report


def write_report(path, payload):
    with open(path, "w", encoding="utf-8") as handle:
        json.dump(payload, handle, ensure_ascii=False, indent=2)


def print_expansion_summary(report):
    stats = report["stats"]
    print()
    print("=" * 70)
    print("EXPANSION STATS")
    print("=" * 70)
    print(f"Total personas:    {report['total_personas']}")
    print(f"Pass / Fail:       {report['pass']} / {report['fail']}")
    print(f"Max visible:       {stats['max_visible']}")
    print(f"P95 visible:       {stats['p95_visible']}")
    print(f"Max raw:           {stats['max_raw']}")
    print(f"P95 raw:           {stats['p95_raw']}")
    print(f"Combo merge rate:  {stats['combo_merge_rate']}")
    print(f"Zero-task count:   {stats['zero_task_count']}")


def expansion_exit_code(report):
    stats = report["stats"]
    return not (
        report["fail"] == 0
        and stats["p95_visible"] <= 8
        and stats["max_raw"] <= 15
        and stats["zero_task_count"] == 0
    )


def main():
    parser = argparse.ArgumentParser(description="BF-06 end-to-end harness")
    parser.add_argument("--assertion", "-a", help="Run a single assertion A-J")
    parser.add_argument("--verbose", "-v", action="store_true")
    parser.add_argument("--personas-file", help="JSON file containing personas list for Phase 3 expansion runs")
    parser.add_argument("--report-file", help="Write JSON report to this path")
    parser.add_argument("--expansion", action="store_true", help="Run Phase 3 expansion stats mode")
    args = parser.parse_args()

    print("=" * 70)
    print("BF-06 HARNESS — Cross-engine End-to-End Integration")
    print("=" * 70)
    print()

    try:
        headers = login()
        print("[OK] Login successful")
    except Exception as exc:
        print(f"[FATAL] Login failed: {exc}")
        sys.exit(1)

    personas = load_personas(args)
    data = preload(headers, personas)

    if args.expansion:
        results = run_assertions(headers, data, only="A")
        results += run_assertions(headers, data, only="B")
        results += run_assertions(headers, data, only="C")
        results += run_assertions(headers, data, only="D")
        results += run_assertions(headers, data, only="E")
        results += run_assertions(headers, data, only="F")
        results += run_assertions(headers, data, only="H")
        report = build_expansion_report(personas, data, results)
        print_expansion_summary(report)
        if args.report_file:
            write_report(args.report_file, report)
            print(f"\nReport: {args.report_file}")
        sys.exit(1 if expansion_exit_code(report) else 0)

    only = args.assertion.upper() if args.assertion else None
    results = run_assertions(headers, data, only=only)

    print()
    print("=" * 70)
    print("RESULTS")
    print("=" * 70)
    total_pass = 0
    total_fail = 0
    for result in results:
        print(result.summary())
        if args.verbose:
            for label, status, detail in result.checks:
                marker = "PASS" if status == "PASS" else "FAIL"
                print(f"      {marker} {label}")
                if detail:
                    print(f"         {detail}")
        total_pass += result.pass_count
        total_fail += result.fail_count

    print()
    print("=" * 70)
    if total_fail == 0:
        print(f"TOTAL: {total_pass}/{total_pass + total_fail}  —  ALL GREEN")
        print("=" * 70)
        if args.report_file:
            write_report(args.report_file, {
                "total_pass": total_pass,
                "total_fail": total_fail,
                "personas": personas,
            })
        sys.exit(0)

    print(f"TOTAL: {total_pass}/{total_pass + total_fail}  —  {total_fail} FAILED")
    print("=" * 70)
    sys.exit(1)


if __name__ == "__main__":
    main()
