#!/usr/bin/env python3
"""
S29 smoke test: four cross-role API chains.
"""
from _support import api_get, api_patch, api_post, ensure, login, payload_data, run_case, main_exit


ADMIN_PHONE = "13900139000"
ADMIN_PASSWORD = "admin123"
DOCTOR_PHONE = "13700137000"
DOCTOR_PASSWORD = "doctor123"
PATIENT_PHONE = "13800138000"
PATIENT_PASSWORD = "demo123"


def patient_chain():
    token = login(PATIENT_PHONE, PATIENT_PASSWORD)
    analysis = payload_data(api_get("/health/li_father/analysis", token), "patient analysis")
    ensure(isinstance(analysis, dict), "analysis should be object")
    gaps = payload_data(api_get("/health/li_father/care-gaps", token), "patient care-gaps")
    ensure(isinstance(gaps, list), "care-gaps should be array")
    ensure(any(g.get("status") in {"DUE", "OVERDUE", "CLOSED", "WAIVED", "EXEMPT"} for g in gaps),
           f"unexpected care-gap statuses: {gaps}")
    tasks = payload_data(api_get("/health/li_father/management-tasks", token), "patient management-tasks")
    ensure(isinstance(tasks, list), "management tasks should be array")
    print(f"  analysis keys={sorted(analysis.keys())[:6]}")
    print(f"  care-gaps={len(gaps)} management-tasks={len(tasks)}")


def doctor_chain():
    token = login(DOCTOR_PHONE, DOCTOR_PASSWORD)
    stats = payload_data(api_get("/doctor/tasks/stats", token), "doctor stats")
    ensure({"todayPending", "overdue", "completed"}.issubset(stats.keys()), f"stats keys={stats.keys()}")
    tasks = payload_data(api_get("/doctor/tasks", token), "doctor tasks")
    ensure(isinstance(tasks, list) and tasks, "doctor tasks should not be empty")
    gaps = payload_data(api_get("/doctor/care-gaps", token), "doctor care-gaps")
    ensure(isinstance(gaps, list), "doctor care-gaps should be array")

    pending = next((task for task in tasks if task.get("status") != "completed"), tasks[0])
    task_id = pending["id"]
    updated = payload_data(api_patch(f"/doctor/tasks/{task_id}", token, {"status": "completed"}), "doctor task patch")
    ensure(updated.get("status") == "completed", f"task {task_id} not completed: {updated}")
    print(f"  tasks={len(tasks)} care-gaps={len(gaps)} completed-task={task_id}")


def admin_caregap_chain():
    token = login(ADMIN_PHONE, ADMIN_PASSWORD)
    summary = payload_data(api_get("/admin/caregap/summary", token), "caregap summary")
    instances = payload_data(api_get("/admin/caregap/instances", token), "caregap instances")
    ensure(isinstance(summary, dict), "caregap summary should be object")
    ensure(isinstance(instances, list), "caregap instances should be array")
    overdue = payload_data(api_post("/admin/caregap/check-overdue", token), "check overdue")
    auto_close = payload_data(api_post("/admin/caregap/auto-close", token), "auto-close")
    ensure("transitioned" in overdue, f"missing transitioned count: {overdue}")
    ensure("closed" in auto_close, f"missing closed count: {auto_close}")
    print(f"  instances={len(instances)} transitioned={overdue['transitioned']} autoClosed={auto_close['closed']}")


def admin_kpi_chain():
    token = login(ADMIN_PHONE, ADMIN_PASSWORD)
    calc = payload_data(api_post("/admin/kpi/calculate-all?period=2026-04", token), "kpi calculate-all")
    rankings = payload_data(api_get("/admin/kpi/rankings/2026-04", token), "kpi rankings")
    ensure(isinstance(rankings, list) and rankings, "rankings should not be empty")
    top = rankings[0]
    doctor_key = top["doctorKey"]
    detail = payload_data(api_get(f"/admin/kpi/{doctor_key}/scores/2026-04/items", token), "kpi detail")
    ensure(detail.get("mode") == "SHADOW", f"expected SHADOW mode, got {detail.get('mode')}")
    ensure(len(detail.get("items", [])) == 5, f"expected 5 KPI items, got {len(detail.get('items', []))}")
    single = payload_data(api_post(f"/admin/kpi/{doctor_key}/calculate?period=2026-04", token), "single doctor calculate")
    ensure(single.get("mode") == "SHADOW", f"single calculate mode={single.get('mode')}")
    print(f"  calculated={calc.get('calculated')} topDoctor={doctor_key} items={len(detail['items'])}")


if __name__ == "__main__":
    results = [
        run_case("S29 Smoke 1: 参保人健康闭环", patient_chain),
        run_case("S29 Smoke 2: 医生任务闭环", doctor_chain),
        run_case("S29 Smoke 3: 管理端 CareGap 运维", admin_caregap_chain),
        run_case("S29 Smoke 4: 管理端 KPI 影子测算", admin_kpi_chain),
    ]
    main_exit(results)
