#!/usr/bin/env python3
"""
S29 KPI shadow regression harness.
"""
from _support import api_get, api_post, ensure, login, payload_data, run_case, main_exit


ADMIN_PHONE = "13900139000"
ADMIN_PASSWORD = "admin123"
PERIOD = "2026-04"


def ensure_calculated(token):
    payload_data(api_post(f"/admin/kpi/calculate-all?period={PERIOD}", token), "calculate all kpi")


def single_doctor_calculation():
    token = login(ADMIN_PHONE, ADMIN_PASSWORD)
    ensure_calculated(token)
    rankings = payload_data(api_get(f"/admin/kpi/rankings/{PERIOD}", token), "kpi rankings")
    ensure(rankings, "rankings should not be empty after batch calc")
    doctor_key = rankings[0]["doctorKey"]
    result = payload_data(api_post(f"/admin/kpi/{doctor_key}/calculate?period={PERIOD}", token), "single doctor calculate")
    ensure(0 <= float(result["totalScore"]) <= 100, f"totalScore out of range: {result}")
    detail = payload_data(api_get(f"/admin/kpi/{doctor_key}/scores/{PERIOD}/items", token), "kpi detail")
    ensure(len(detail.get("items", [])) == 5, f"expected 5 KPI items, got {len(detail.get('items', []))}")
    print(f"  doctor={doctor_key} totalScore={result['totalScore']} items={len(detail['items'])}")


def rankings_shape():
    token = login(ADMIN_PHONE, ADMIN_PASSWORD)
    ensure_calculated(token)
    rankings = payload_data(api_get(f"/admin/kpi/rankings/{PERIOD}", token), "kpi rankings")
    ensure(isinstance(rankings, list) and rankings, "rankings should be non-empty array")
    sample = rankings[0]
    for field in ("tier", "activeWeight", "maturity", "doctorKey"):
        ensure(field in sample, f"rankings row missing {field}: {sample}")
    print(f"  rankings={len(rankings)} sampleDoctor={sample['doctorKey']} tier={sample['tier']}")


def shadow_mode_confirmation():
    token = login(ADMIN_PHONE, ADMIN_PASSWORD)
    ensure_calculated(token)
    rankings = payload_data(api_get(f"/admin/kpi/rankings/{PERIOD}", token), "kpi rankings")
    doctor_key = rankings[0]["doctorKey"]
    detail = payload_data(api_get(f"/admin/kpi/{doctor_key}/scores/{PERIOD}/items", token), "kpi detail")
    ensure(detail.get("mode") == "SHADOW", f"expected SHADOW mode, got {detail.get('mode')}")
    ensure("settlementAmount" not in detail, f"detail should not expose amount fields: {detail.keys()}")
    print(f"  doctor={doctor_key} mode={detail['mode']} activeWeight={detail['activeWeight']}")


def metric_definitions():
    token = login(ADMIN_PHONE, ADMIN_PASSWORD)
    metrics = payload_data(api_get("/admin/kpi/metrics", token), "kpi metrics")
    ensure(len(metrics) == 5, f"expected 5 metrics, got {len(metrics)}")
    total_weight = sum(int(metric.get("weight", 0)) for metric in metrics)
    ensure(total_weight == 100, f"metric weight sum should be 100, got {total_weight}")
    print(f"  metrics={len(metrics)} totalWeight={total_weight}")


if __name__ == "__main__":
    results = [
        run_case("S29 KPI 1: 单医生计算", single_doctor_calculation),
        run_case("S29 KPI 2: 排名列表", rankings_shape),
        run_case("S29 KPI 3: 影子模式确认", shadow_mode_confirmation),
        run_case("S29 KPI 4: 指标定义", metric_definitions),
    ]
    main_exit(results)
