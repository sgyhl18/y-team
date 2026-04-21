#!/usr/bin/env python3
"""
BF-05 Harness — Pathway Task Generation & Completion Loop verification.

Validates:
  A: Task generation correctness (template match + count)
  B: Stage-aware filtering (ENROLLED→2 types, STABLE→4 types, INTENSIFIED→all)
  C: COMBO dedup (COMBO_HTN_DM as main container, single-disease fills gaps)
  D: Idempotent dedup (re-run does not duplicate tasks)
  E: Points granted on task completion
  F: Gap re-evaluation (education task closes gap directly)
  G: Conditional H-score recalc (MONITORING triggers, EDUCATION doesn't)
  H: Recommendation filter (layer/disease-based)
  I: Healthy population → HEALTHY_BASE tasks
  J: Multi-pathway (HTN tasks + COPD no template = 0)
  K: Task explosion guard (per-persona ceiling = 15)
  L: Visible task budget (multi-path personas visible <= 8)
  M: COMBO curation reduces visible cards vs raw generation
  N: MERGED_CHILD / SUPPRESSED remain auditable in returned task list
  O: Single task completion closes at most one gap

Prerequisites:
  - Backend running on localhost:8080 (H2 profile)
  - All BF-01~04 harnesses have run or data is seeded

Usage:
    python3 bf05_harness.py                  # Run all assertions
    python3 bf05_harness.py --verbose        # Detailed output
    python3 bf05_harness.py --assertion A    # Run single assertion
"""

import json
import sys
import os
import argparse

try:
    import requests
except ImportError:
    print("ERROR: 'requests' package required. Install: pip install requests")
    sys.exit(1)

BASE_URL = "http://localhost:8080/api/v1"
SESSION = requests.Session()
SESSION.trust_env = False

# ============================================================
# BF-05 Test Personas and Expectations
# ============================================================

BF05_PERSONAS = [
    "bf05_htn_stable", "bf05_dm_intensified", "bf05_combo",
    "bf05_healthy", "bf05_enrolled", "bf05_complete",
    "bf05_with_gap", "bf05_multi_path"
]
AH_PHASE1_PERSONAS = [f"ah_{i:03d}" for i in range(1, 31)]

# ============================================================
# Auth
# ============================================================

def login():
    """Login and return auth headers."""
    r = SESSION.post(f"{BASE_URL}/auth/login", json={
        "phone": "13900139000", "password": "admin123"
    })
    r.raise_for_status()
    token = r.json()["data"]["accessToken"]
    return {"Authorization": f"Bearer {token}"}

# ============================================================
# API Helpers
# ============================================================

def run_pipeline(headers, persona_key):
    """Run full pipeline: CFE → Strat → CareGap → Pathway → TaskGen."""
    r = SESSION.post(f"{BASE_URL}/admin/pipeline/{persona_key}/run-full", headers=headers)
    r.raise_for_status()
    return unwrap(r.json())

def generate_tasks(headers, persona_key):
    """Trigger task generation only."""
    r = SESSION.post(f"{BASE_URL}/admin/pathway/{persona_key}/generate-tasks", headers=headers)
    r.raise_for_status()
    return unwrap(r.json())

def complete_task(headers, persona_key, task_id):
    """Complete a task."""
    r = SESSION.post(f"{BASE_URL}/health/{persona_key}/tasks/{task_id}/complete", headers=headers)
    r.raise_for_status()
    return unwrap(r.json())

def get_recommendations(headers, persona_key):
    """Get personalized recommendations."""
    r = SESSION.get(f"{BASE_URL}/health/{persona_key}/recommendations", headers=headers)
    r.raise_for_status()
    return unwrap(r.json())

def get_caregap_instances(headers):
    """Get all care gap instances for audit assertions."""
    r = SESSION.get(f"{BASE_URL}/admin/caregap/instances", headers=headers)
    r.raise_for_status()
    return unwrap(r.json())

def get_management_tasks(headers, persona_key):
    """Get curated visible task cards exposed to the frontend."""
    r = SESSION.get(f"{BASE_URL}/health/{persona_key}/management-tasks", headers=headers)
    r.raise_for_status()
    return unwrap(r.json())

def unwrap(payload):
    """Support both raw-object responses and ApiResponse envelopes."""
    if isinstance(payload, dict) and "data" in payload and set(payload.keys()) <= {"code", "msg", "data"}:
        return payload["data"]
    return payload

# ============================================================
# Assertion Framework
# ============================================================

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
        return f"[{status}] {self.id}: {self.name} ({self.pass_count}/{self.pass_count + self.fail_count})"


def run_assertions(headers, personas, verbose=False, only=None):
    """Run all BF-05 assertions and return results."""
    results = []

    # ── Pre-flight: run pipeline for all personas ──────────────
    pipeline_data = {}
    for pk in personas:
        try:
            pipeline_data[pk] = run_pipeline(headers, pk)
        except Exception as e:
            print(f"  ERROR running pipeline for {pk}: {e}")
            pipeline_data[pk] = None

    # ── A: Task generation correctness ─────────────────────────
    if only is None or only == "A":
        a = AssertionResult("A", "Task generation correctness")
        for pk in personas:
            data = pipeline_data.get(pk)
            if data is None:
                a.check(f"{pk}: pipeline ran", False, "pipeline returned None")
                continue
            tg = data.get("taskGeneration", {})
            gen = tg.get("generated", 0)
            tasks = tg.get("tasks", [])
            curated_total = (
                tg.get("visibleCount", 0)
                + tg.get("mergedCount", 0)
                + tg.get("suppressedCount", 0)
            )
            a.check(f"{pk}: curated counts reconcile", curated_total == len(tasks),
                    f"visible+merged+suppressed={curated_total}, tasks={len(tasks)}")
            a.check(f"{pk}: active task list covers generated delta", len(tasks) >= gen,
                    f"generated={gen}, activeTasks={len(tasks)}")
            # Personas with diseases should have tasks (healthy gets HEALTHY_BASE)
            if pk == "bf05_healthy":
                a.check(f"{pk}: healthy gets tasks", len(tasks) > 0, f"got {len(tasks)} tasks")
            elif pk in ("bf05_htn_stable", "bf05_dm_intensified", "bf05_complete", "bf05_with_gap"):
                a.check(f"{pk}: disease persona has tasks", len(tasks) > 0, f"got {len(tasks)} tasks")
        results.append(a)

    # ── B: Stage-aware filtering ───────────────────────────────
    if only is None or only == "B":
        b = AssertionResult("B", "Stage-aware task filtering")
        # bf05_htn_stable: STABLE → should filter some types
        d = pipeline_data.get("bf05_htn_stable", {})
        tg = d.get("taskGeneration", {}) if d else {}
        sf = tg.get("skippedStageFilter", 0)
        b.check("bf05_htn_stable: stage filters applied", sf > 0,
                f"skippedStageFilter={sf} (STABLE filters 用药依从)")

        # bf05_dm_intensified: INTENSIFIED → no stage filter
        d2 = pipeline_data.get("bf05_dm_intensified", {})
        tg2 = d2.get("taskGeneration", {}) if d2 else {}
        sf2 = tg2.get("skippedStageFilter", 0)
        b.check("bf05_dm_intensified: no stage filter (INTENSIFIED)", sf2 == 0,
                f"skippedStageFilter={sf2}")

        # Check task types for STABLE
        task_types = [t["taskType"] for t in tg.get("tasks", [])]
        b.check("bf05_htn_stable: STABLE allows 随访", "随访" in task_types,
                f"types={task_types}")
        b.check("bf05_htn_stable: STABLE allows 检验", "检验" in task_types,
                f"types={task_types}")

        # Check INTENSIFIED has 用药依从
        task_types2 = [t["taskType"] for t in tg2.get("tasks", [])]
        b.check("bf05_dm_intensified: INTENSIFIED allows 用药依从", "用药依从" in task_types2,
                f"types={task_types2}")
        results.append(b)

    # ── C: COMBO dedup ─────────────────────────────────────────
    if only is None or only == "C":
        c = AssertionResult("C", "COMBO dedup strategy")
        d = pipeline_data.get("bf05_combo", {})
        tg = d.get("taskGeneration", {}) if d else {}
        tasks = tg.get("tasks", [])
        combo_tasks = [t for t in tasks if t.get("generationSource") == "COMBO_PATHWAY"]
        c.check("bf05_combo: has COMBO_PATHWAY tasks", len(combo_tasks) > 0,
                f"combo_tasks={len(combo_tasks)}")
        c.check("bf05_combo: dedup applied", tg.get("skippedDedup", 0) > 0,
                f"skippedDedup={tg.get('skippedDedup', 0)}")
        # Check enrollments include both PW_HTN and PW_DM
        pw = d.get("pathway", {}) if d else {}
        enrollments = pw.get("enrollments", [])
        pw_codes = [e["pathwayCode"] for e in enrollments]
        c.check("bf05_combo: PW_HTN enrolled", "PW_HTN" in pw_codes, f"codes={pw_codes}")
        c.check("bf05_combo: PW_DM enrolled", "PW_DM" in pw_codes, f"codes={pw_codes}")
        results.append(c)

    # ── D: Idempotent dedup ────────────────────────────────────
    if only is None or only == "D":
        dd = AssertionResult("D", "Idempotent dedup (no duplicate tasks)")
        # Run generate-tasks again for bf05_htn_stable
        try:
            tg2 = generate_tasks(headers, "bf05_htn_stable")
            gen2 = tg2.get("generated", 0)
            dedup2 = tg2.get("skippedDedup", 0)
            dd.check("bf05_htn_stable: 2nd run generates 0 new", gen2 == 0,
                     f"generated={gen2}, dedup={dedup2}")
            dd.check("bf05_htn_stable: 2nd run dedup > 0", dedup2 > 0,
                     f"skippedDedup={dedup2}")
        except Exception as e:
            dd.check("bf05_htn_stable: 2nd run succeeded", False, str(e))
        results.append(dd)

    # ── E: Points on task completion ───────────────────────────
    if only is None or only == "E":
        e = AssertionResult("E", "Points granted on task completion")
        # Get a task from bf05_complete and try completing it
        d = pipeline_data.get("bf05_complete", {})
        tg = d.get("taskGeneration", {}) if d else {}
        tasks = tg.get("tasks", [])
        if tasks:
            task_id = tasks[0].get("taskId")
            try:
                cr = complete_task(headers, "bf05_complete", task_id)
                e.check("bf05_complete: task completed successfully", cr is not None,
                        f"result={json.dumps(cr, ensure_ascii=False)[:200]}")
                e.check("bf05_complete: points earned >= 0",
                        cr.get("pointsEarned", -1) >= 0,
                        f"pointsEarned={cr.get('pointsEarned')}")
                e.check("bf05_complete: message present",
                        cr.get("message") is not None and len(cr.get("message", "")) > 0,
                        f"message={cr.get('message')}")
            except Exception as ex:
                e.check("bf05_complete: task completion succeeded", False, str(ex))
        else:
            e.check("bf05_complete: has tasks to complete", False, "no tasks generated")
        results.append(e)

    # ── F: Gap re-evaluation ───────────────────────────────────
    if only is None or only == "F":
        f_result = AssertionResult("F", "Gap re-evaluation on task completion")
        # bf05_with_gap: check CareGap evaluation ran
        d = pipeline_data.get("bf05_with_gap", {})
        gap_data = d.get("careGap", {}) if d else {}
        eligible = gap_data.get("eligible_gaps", [])
        f_result.check("bf05_with_gap: CareGap evaluated",
                       gap_data is not None and "eligible_gaps" in gap_data,
                       f"eligible_gaps={eligible[:5]}")
        # Complete a task and verify response structure includes gap re-eval fields
        tg = d.get("taskGeneration", {}) if d else {}
        tasks = tg.get("tasks", [])
        if tasks:
            task_id = tasks[0].get("taskId")
            try:
                cr = complete_task(headers, "bf05_with_gap", task_id)
                f_result.check("bf05_with_gap: response has gapClosed field",
                               "gapClosed" in cr, f"keys={list(cr.keys())}")
                f_result.check("bf05_with_gap: response has gapReEvalReason field",
                               "gapReEvalReason" in cr, f"keys={list(cr.keys())}")
                f_result.check("bf05_with_gap: response has newHScore field",
                               "newHScore" in cr, f"keys={list(cr.keys())}")
            except Exception as ex:
                f_result.check("bf05_with_gap: task completion succeeded", False, str(ex))
        else:
            f_result.check("bf05_with_gap: has tasks", False, "no tasks generated")
        results.append(f_result)

    # ── G: Conditional H-score recalc ──────────────────────────
    if only is None or only == "G":
        g = AssertionResult("G", "Conditional H-score recalc")
        # Check that tasks have correct triggers_recalc values
        d = pipeline_data.get("bf05_htn_stable", {})
        tg = d.get("taskGeneration", {}) if d else {}
        tasks = tg.get("tasks", [])
        for t in tasks:
            tt = t.get("taskType", "")
            recalc = t.get("triggersRecalc", "")
            if tt in ("随访", "检验", "MONITORING", "LAB", "FOLLOWUP", "SCREENING"):
                g.check(f"bf05_htn_stable: {tt} → FULL_H_RECALC",
                        recalc == "FULL_H_RECALC", f"got {recalc}")
            elif tt in ("预防", "EDUCATION", "EXERCISE", "评估"):
                g.check(f"bf05_htn_stable: {tt} → NONE",
                        recalc == "NONE", f"got {recalc}")

        # HEALTHY_BASE tasks
        dh = pipeline_data.get("bf05_healthy", {})
        tgh = dh.get("taskGeneration", {}) if dh else {}
        for t in tgh.get("tasks", []):
            tt = t.get("taskType", "")
            recalc = t.get("triggersRecalc", "")
            if tt == "预防":
                g.check(f"bf05_healthy: 预防 → NONE", recalc == "NONE", f"got {recalc}")
            elif tt == "早筛":
                g.check(f"bf05_healthy: 早筛 → FULL_H_RECALC",
                        recalc == "FULL_H_RECALC", f"got {recalc}")
        results.append(g)

    # ── H: Recommendation filter ──────────────────────────────
    if only is None or only == "H":
        h = AssertionResult("H", "Recommendation filter by layer/disease")
        # bf05_healthy (L0) should NOT see 慢病复查 recommendations (requires L2+)
        try:
            recs_healthy = get_recommendations(headers, "bf05_healthy")
            chronic_recs = [r for r in recs_healthy
                           if r.get("triggerScenario") == "慢病复查"]
            h.check("bf05_healthy: no 慢病复查 recs (L0)", len(chronic_recs) == 0,
                    f"found {len(chronic_recs)} 慢病复查 recs")
        except Exception as ex:
            h.check("bf05_healthy: recommendations API works", False, str(ex))

        # bf05_dm_intensified (L3) should see 慢病复查 and 住院 recommendations
        try:
            recs_dm = get_recommendations(headers, "bf05_dm_intensified")
            chronic_recs_dm = [r for r in recs_dm
                              if r.get("triggerScenario") == "慢病复查"]
            h.check("bf05_dm_intensified: has 慢病复查 recs (L3)", len(chronic_recs_dm) > 0,
                    f"found {len(chronic_recs_dm)} 慢病复查 recs")
        except Exception as ex:
            h.check("bf05_dm_intensified: recommendations API works", False, str(ex))

        # All personas should see global recommendations (null condition_json)
        try:
            recs_any = get_recommendations(headers, "bf05_htn_stable")
            global_recs = [r for r in recs_any
                          if r.get("triggerScenario") in ("挂号预约", "报告异常", "体检异常")]
            h.check("bf05_htn_stable: has global recs", len(global_recs) > 0,
                    f"found {len(global_recs)} global recs")
        except Exception as ex:
            h.check("bf05_htn_stable: recommendations API works", False, str(ex))
        results.append(h)

    # ── I: Healthy population → HEALTHY_BASE ───────────────────
    if only is None or only == "I":
        i = AssertionResult("I", "Healthy population → HEALTHY_BASE tasks")
        d = pipeline_data.get("bf05_healthy", {})
        tg = d.get("taskGeneration", {}) if d else {}
        tasks = tg.get("tasks", [])
        i.check("bf05_healthy: has tasks", len(tasks) > 0, f"got {len(tasks)}")
        i.check("bf05_healthy: 2+ HEALTHY_BASE tasks", len(tasks) >= 2,
                f"got {len(tasks)}")
        sources = set(t.get("generationSource") for t in tasks)
        i.check("bf05_healthy: all source=HEALTHY_BASE",
                sources == {"HEALTHY_BASE"}, f"sources={sources}")
        # Should include 早筛
        types = [t.get("taskType") for t in tasks]
        i.check("bf05_healthy: includes 早筛", "早筛" in types, f"types={types}")
        # No pathway enrollment
        pw = d.get("pathway", {}) if d else {}
        enrollments = pw.get("enrollments", [])
        i.check("bf05_healthy: no enrollments", len(enrollments) == 0,
                f"enrollments={len(enrollments)}")
        results.append(i)

    # ── J: Multi-pathway ───────────────────────────────────────
    if only is None or only == "J":
        j = AssertionResult("J", "Multi-pathway (HTN tasks + COPD no template)")
        d = pipeline_data.get("bf05_multi_path", {})
        pw = d.get("pathway", {}) if d else {}
        enrollments = pw.get("enrollments", [])
        pw_codes = [e["pathwayCode"] for e in enrollments]
        j.check("bf05_multi_path: PW_HTN enrolled", "PW_HTN" in pw_codes,
                f"codes={pw_codes}")
        j.check("bf05_multi_path: PW_COPD enrolled", "PW_COPD" in pw_codes,
                f"codes={pw_codes}")
        tg = d.get("taskGeneration", {}) if d else {}
        tasks = tg.get("tasks", [])
        # HTN should have tasks
        htn_tasks = [t for t in tasks if t.get("pathwayCode") == "PW_HTN"]
        j.check("bf05_multi_path: HTN has tasks", len(htn_tasks) > 0,
                f"HTN tasks={len(htn_tasks)}")
        # COPD templates now exist in BF-05 scope and should coexist with HTN tasks
        copd_tasks = [t for t in tasks if t.get("pathwayCode") == "PW_COPD"]
        j.check("bf05_multi_path: COPD has tasks", len(copd_tasks) > 0,
                f"COPD tasks={len(copd_tasks)}")
        results.append(j)

    # ── K: Task explosion guard ──────────────────────────────────
    if only is None or only == "K":
        k = AssertionResult("K", "Task explosion guard (ceiling = 15)")
        CEILING = 15
        for pk in personas:
            data = pipeline_data.get(pk)
            if data is None:
                continue
            tg = data.get("taskGeneration", {})
            tasks = tg.get("tasks", [])
            count = len(tasks)
            if count > CEILING:
                # WARNING, not hard FAIL — log details for investigation
                pw = data.get("pathway", {})
                enrollments = pw.get("enrollments", [])
                pw_codes = [e["pathwayCode"] for e in enrollments]
                task_brief = [
                    f"{t.get('displayStatus')}|{t.get('pathwayCode')}|{t.get('taskType')}|{t.get('title')}"
                    for t in tasks
                ]
                k.check(f"{pk}: {count} tasks <= {CEILING}",
                        False,
                        f"EXPLOSION: {count} tasks across pathways {pw_codes}; tasks={task_brief}")
            else:
                k.check(f"{pk}: {count} tasks <= {CEILING}", True, "")
        results.append(k)

    # ── L: Visible task budget ──────────────────────────────────
    if only is None or only == "L":
        l = AssertionResult("L", "Visible task budget (<= 8)")
        for pk in personas:
            d = pipeline_data.get(pk, {})
            tg = d.get("taskGeneration", {}) if d else {}
            visible_count = tg.get("visibleCount", 0)
            tasks = tg.get("tasks", [])
            visible_tasks = [t for t in tasks if t.get("displayStatus") == "VISIBLE"]
            l.check(f"{pk}: visibleCount <= 8", visible_count <= 8,
                    f"visibleCount={visible_count}")
            l.check(f"{pk}: visibleCount matches tasks list",
                    visible_count == len(visible_tasks),
                    f"visibleCount={visible_count}, listVisible={len(visible_tasks)}")
            try:
                cards = get_management_tasks(headers, pk)
                l.check(f"{pk}: management-tasks <= 8", len(cards) <= 8,
                        f"managementCards={len(cards)}")
            except Exception as ex:
                l.check(f"{pk}: management-tasks API works", False, str(ex))
        results.append(l)

    # ── M: COMBO curation lowers visible count ──────────────────
    if only is None or only == "M":
        m = AssertionResult("M", "COMBO curation lowers visible cards")
        for pk in ("bf05_combo",):
            d = pipeline_data.get(pk, {})
            tg = d.get("taskGeneration", {}) if d else {}
            tasks = tg.get("tasks", [])
            active_total = len(tasks)
            visible_count = tg.get("visibleCount", 0)
            combo_tasks = [t for t in tasks
                           if t.get("displayBundleCode") == "CARDIOMETABOLIC_COMBO"]
            m.check(f"{pk}: has combo-tagged tasks", len(combo_tasks) > 0,
                    f"comboTasks={len(combo_tasks)}")
            m.check(f"{pk}: active total > visible", active_total > visible_count,
                    f"activeTotal={active_total}, visibleCount={visible_count}")
        results.append(m)

    # ── N: Hidden tasks remain auditable ────────────────────────
    if only is None or only == "N":
        n = AssertionResult("N", "MERGED_CHILD / SUPPRESSED remain auditable")
        for pk in ("bf05_combo", "bf05_multi_path"):
            d = pipeline_data.get(pk, {})
            tg = d.get("taskGeneration", {}) if d else {}
            tasks = tg.get("tasks", [])
            merged = [t for t in tasks if t.get("displayStatus") == "MERGED_CHILD"]
            suppressed = [t for t in tasks if t.get("displayStatus") == "SUPPRESSED"]
            expected_hidden = pk == "bf05_combo"
            n.check(f"{pk}: hidden-task auditability matches expectation",
                    (len(merged) + len(suppressed) > 0) == expected_hidden,
                    f"merged={len(merged)}, suppressed={len(suppressed)}, total={len(tasks)}")
            for child in merged:
                n.check(f"{pk}: merged child {child.get('taskId')} has parent",
                        child.get("parentTaskId") is not None,
                        f"parentTaskId={child.get('parentTaskId')}")
        results.append(n)

    # ── O: Single completion closes at most one gap ─────────────
    if only is None or only == "O":
        o = AssertionResult("O", "Single task completion closes at most one gap")
        persona_key = "bf05_with_gap"
        d = pipeline_data.get(persona_key, {})
        tg = d.get("taskGeneration", {}) if d else {}
        tasks = tg.get("tasks", [])
        task = next((t for t in tasks if t.get("displayStatus") == "VISIBLE"), None)
        if task is None and tasks:
            task = tasks[0]

        try:
            before_instances = get_caregap_instances(headers)
            before_open = [g for g in before_instances
                           if g.get("personaKey") == persona_key and g.get("status") in ("DUE", "OVERDUE")]
        except Exception as ex:
            before_open = None
            o.check(f"{persona_key}: caregap instances readable", False, str(ex))

        if task is None:
            o.check(f"{persona_key}: has task to complete", False, "no tasks generated")
        else:
            try:
                cr = complete_task(headers, persona_key, task.get("taskId"))
                o.check(f"{persona_key}: completion returned taskId",
                        cr.get("taskId") == task.get("taskId"),
                        f"responseTaskId={cr.get('taskId')}, expected={task.get('taskId')}")
            except Exception as ex:
                cr = None
                o.check(f"{persona_key}: task completion succeeded", False, str(ex))

        if before_open is not None and task is not None and cr is not None:
            try:
                after_instances = get_caregap_instances(headers)
                after_open = [g for g in after_instances
                              if g.get("personaKey") == persona_key and g.get("status") in ("DUE", "OVERDUE")]
                delta = len(before_open) - len(after_open)
                o.check(f"{persona_key}: open gap delta <= 1", delta <= 1,
                        f"before={len(before_open)}, after={len(after_open)}, delta={delta}")
            except Exception as ex:
                o.check(f"{persona_key}: caregap instances readable after completion", False, str(ex))
        results.append(o)

    return results


# ============================================================
# Regression: check existing BF-01~04 personas still work
# ============================================================

def run_regression(headers, verbose=False):
    """Quick regression: run pipeline for original 5 personas + a few BF-04."""
    regression_personas = [
        "bf01_chen", "bf01_zhou", "bf01_wu", "bf04_htn_ctrl", "bf04_dm_ctrl",
    ]
    reg = AssertionResult("REG", "Regression: original personas still work")
    for pk in regression_personas:
        try:
            data = run_pipeline(headers, pk)
            strat = data.get("stratification", {})
            layer = strat.get("mainLayer", "?")
            reg.check(f"{pk}: pipeline runs", data is not None, f"layer={layer}")
        except Exception as e:
            reg.check(f"{pk}: pipeline runs", False, str(e))
    return reg


# ============================================================
# Main
# ============================================================

def main():
    parser = argparse.ArgumentParser(description="BF-05 Harness")
    parser.add_argument("--verbose", "-v", action="store_true")
    parser.add_argument("--assertion", "-a", help="Run single assertion (A-O)")
    parser.add_argument("--no-regression", action="store_true", help="Skip regression")
    parser.add_argument("--extended", action="store_true",
                        help="Run Phase-1 ah_001~ah_030 expansion checks (A/K/L only)")
    args = parser.parse_args()

    print("=" * 70)
    print("BF-05 HARNESS — Pathway Task Generation & Completion Loop")
    print("=" * 70)
    print()

    # Login
    try:
        headers = login()
        print("[OK] Login successful")
    except Exception as e:
        print(f"[FATAL] Login failed: {e}")
        sys.exit(1)

    personas = AH_PHASE1_PERSONAS if args.extended else BF05_PERSONAS

    # Run assertions
    only = args.assertion.upper() if args.assertion else None
    if args.extended and only is None:
        results = []
        for assertion_id in ("A", "K", "L"):
            results.extend(run_assertions(headers, personas, verbose=args.verbose, only=assertion_id))
    else:
        results = run_assertions(headers, personas, verbose=args.verbose, only=only)

    # Run regression
    if not args.no_regression and only is None and not args.extended:
        reg = run_regression(headers, verbose=args.verbose)
        results.append(reg)

    # Print results
    print()
    print("=" * 70)
    print("RESULTS")
    print("=" * 70)
    total_pass = 0
    total_fail = 0
    for r in results:
        print(r.summary())
        if args.verbose:
            for label, status, detail in r.checks:
                marker = "  PASS" if status == "PASS" else "  FAIL"
                print(f"    {marker} {label}")
                if detail and (status == "FAIL" or args.verbose):
                    print(f"         {detail}")
        total_pass += r.pass_count
        total_fail += r.fail_count

    print()
    all_passed = total_fail == 0
    status = "ALL GREEN" if all_passed else f"{total_fail} FAILED"
    print(f"{'=' * 70}")
    print(f"TOTAL: {total_pass}/{total_pass + total_fail}  —  {status}")
    print(f"{'=' * 70}")

    sys.exit(0 if all_passed else 1)


if __name__ == "__main__":
    main()
