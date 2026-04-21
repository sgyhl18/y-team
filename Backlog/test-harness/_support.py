#!/usr/bin/env python3
import json
import sys
import urllib.error
import urllib.parse
import urllib.request
from typing import Optional

BASE = "http://localhost:8080/api/v1"
OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def login(phone: str, password: str) -> str:
    payload = json.dumps({"phone": phone, "password": password}).encode()
    request = urllib.request.Request(
        f"{BASE}/auth/login",
        data=payload,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    response = json.loads(OPENER.open(request).read())
    data = response.get("data", {})
    token = data.get("accessToken")
    if not token:
        raise RuntimeError(f"login failed for {phone}: {response}")
    return token


def request_json(path: str, token: Optional[str] = None, method: str = "GET", data=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    body = json.dumps(data).encode() if data is not None else None
    request = urllib.request.Request(f"{BASE}{path}", data=body, headers=headers, method=method)
    try:
        with OPENER.open(request) as response:
            return json.loads(response.read())
    except urllib.error.HTTPError as exc:
        payload = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"{method} {path} -> HTTP {exc.code}: {payload}") from exc


def api_get(path: str, token: str):
    return request_json(path, token, "GET")


def api_post(path: str, token: str, data=None):
    return request_json(path, token, "POST", data)


def api_patch(path: str, token: str, data=None):
    return request_json(path, token, "PATCH", data)


def ensure(condition: bool, message: str):
    if not condition:
        raise AssertionError(message)


def expect_code_zero_or_200(payload, label: str):
    code = payload.get("code")
    ensure(code in (0, 200), f"{label}: unexpected code={code}, payload={payload}")


def payload_data(payload, label: str):
    expect_code_zero_or_200(payload, label)
    return payload.get("data")


def run_case(title: str, fn):
    print("=" * 72)
    print(title)
    print("=" * 72)
    try:
        fn()
        print(f"[PASS] {title}\n")
        return True
    except Exception as exc:
        print(f"[FAIL] {title}: {exc}\n")
        return False


def main_exit(results):
    all_pass = all(results)
    print("=" * 72)
    print("SUMMARY")
    print("=" * 72)
    for idx, passed in enumerate(results, start=1):
        print(f"  Case {idx}: {'PASS' if passed else 'FAIL'}")
    print(f"\n{'ALL PASS' if all_pass else 'SOME FAILURES'}\n")
    sys.exit(0 if all_pass else 1)
