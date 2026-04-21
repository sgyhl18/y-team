#!/usr/bin/env python3
"""
S29 CareGap regression harness.
"""
from _support import api_get, api_post, ensure, login, payload_data, run_case, main_exit


ADMIN_PHONE = "13900139000"
ADMIN_PASSWORD = "admin123"


def active_instances(instances):
    return [item for item in instances if item.get("status") in {"DUE", "OVERDUE"}]


def overdue_transition():
    token = login(ADMIN_PHONE, ADMIN_PASSWORD)
    before = payload_data(api_get("/admin/caregap/instances", token), "instances before overdue")
    result = payload_data(api_post("/admin/caregap/check-overdue", token), "check overdue")
    ensure("transitioned" in result, f"missing transitioned count: {result}")
    after = payload_data(api_get("/admin/caregap/instances", token), "instances after overdue")
    print(f"  before={len(before)} after={len(after)} transitioned={result['transitioned']}")


def auto_close():
    token = login(ADMIN_PHONE, ADMIN_PASSWORD)
    result = payload_data(api_post("/admin/caregap/auto-close", token), "auto close")
    ensure("closed" in result, f"missing closed count: {result}")
    print(f"  auto-close closed={result['closed']}")


def waiver_flow():
    token = login(ADMIN_PHONE, ADMIN_PASSWORD)
    instances = payload_data(api_get("/admin/caregap/instances", token), "caregap instances")
    target = next((item for item in active_instances(instances)), None)
    ensure(target is not None, "no active care-gap instance available for waiver flow")
    waived = payload_data(api_post(
        f"/admin/caregap/instances/{target['id']}/waiver",
        token,
        {"waiverType": "TEST", "reason": "S29 regression waiver", "operator": "codex"},
    ), "waiver instance")
    ensure(waived.get("status") == "WAIVED", f"waiver failed: {waived}")
    print(f"  waived instance={target['id']} gapCode={target['gapCode']}")


def dispatch_linkage():
    token = login(ADMIN_PHONE, ADMIN_PASSWORD)
    instances = payload_data(api_get("/admin/caregap/instances", token), "caregap instances")
    for item in active_instances(instances):
        response = payload_data(api_post(
            f"/admin/caregap/instances/{item['id']}/dispatch",
            token,
            {"doctorKey": "doc_main", "workOrderType": "WO_FU_HTN"},
        ), "dispatch instance")
        if response.get("followupTaskId") and response.get("profileTaskId"):
            print(f"  dispatched instance={item['id']} followupTaskId={response['followupTaskId']} profileTaskId={response['profileTaskId']}")
            return
    raise AssertionError("no active care-gap instance could be dispatched successfully")


def reevaluate_triggers():
    token = login(ADMIN_PHONE, ADMIN_PASSWORD)
    result = payload_data(api_post("/admin/caregap/re-evaluate-triggers", token), "re-evaluate triggers")
    ensure("promoted" in result, f"missing promoted count: {result}")
    print(f"  re-evaluate promoted={result['promoted']}")


if __name__ == "__main__":
    results = [
        run_case("S29 CareGap 1: 逾期转换", overdue_transition),
        run_case("S29 CareGap 2: 自动关闭", auto_close),
        run_case("S29 CareGap 3: 派单联动", dispatch_linkage),
        run_case("S29 CareGap 4: 豁免流程", waiver_flow),
        run_case("S29 CareGap 5: 重新评估触发", reevaluate_triggers),
    ]
    main_exit(results)
