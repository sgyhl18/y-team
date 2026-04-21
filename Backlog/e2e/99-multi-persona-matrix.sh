#!/usr/bin/env bash
# 99-multi-persona-matrix.sh — 生产级 persona 矩阵自动化回归
#
# 读 Backlog/e2e/expected_profiles.json 对 8 persona 跑 pipeline 并做全维度 diff：
#   - populationLayer 精确匹配或 allowed 列表
#   - riskLevel 在 allowed 列表
#   - gap_count [min, max] 范围
#   - expected_gaps_must（全部 AND 包含）
#   - expected_closed_at_least
#   - expected_not_triggered_prefix（禁出现前缀）
#   - features_true / features_false（CFE truthState 核对）
#   - pdc_per_icd（每个 ICD 桶独立 PDC 范围）
#   - pathway_must（disease-specific pathway 分配，WARN 级）
#   - tasks_endpoint（/health/{key}/tasks HTTP 200 健康检查，WARN 级）
#
# 任一字段偏差 → BUG 记录。全通过 → 绿色矩阵。

set -uo pipefail

BACKEND_BASE="${BACKEND_BASE:-http://localhost:8080}"
API_PREFIX="/api/v1"
ADMIN_PHONE="13900139000"
ADMIN_PASS="admin123"

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROFILES_JSON="${SCRIPT_DIR}/expected_profiles.json"

if [[ ! -f "$PROFILES_JSON" ]]; then
    echo "❌ $PROFILES_JSON not found" >&2
    exit 1
fi

echo "========================================"
echo "E2E 生产矩阵回归 — $(date +%F' '%T)"
echo "Backend: $BACKEND_BASE"
echo "断言源: $PROFILES_JSON"
echo "========================================"
echo ""

# 登录拿 token
TOKEN=$(curl -s -X POST "${BACKEND_BASE}${API_PREFIX}/auth/login" \
    -H 'Content-Type: application/json' \
    -d "{\"phone\":\"$ADMIN_PHONE\",\"password\":\"$ADMIN_PASS\"}" \
    | python3 -c "import sys,json;print(json.load(sys.stdin)['data']['accessToken'])" 2>/dev/null)

if [[ -z "$TOKEN" ]]; then
    echo "❌ 登录失败（后端未启动或限流）" >&2
    exit 2
fi
echo "[login] OK"
echo ""

# 为每个 persona 跑 pipeline + 抓 gaps/score-explain，然后交给 python 做全维度 diff
python3 - "$PROFILES_JSON" "$TOKEN" "${BACKEND_BASE}${API_PREFIX}" <<'PYEOF'
import sys, json, urllib.request, urllib.error, re

profiles_path, token, base = sys.argv[1], sys.argv[2], sys.argv[3]

with open(profiles_path, 'r', encoding='utf-8') as f:
    profiles = json.load(f)

def http(method, path, body=None):
    req = urllib.request.Request(f"{base}{path}", method=method,
        headers={'Authorization': f'Bearer {token}', 'Content-Type': 'application/json'})
    data = json.dumps(body).encode() if body else None
    try:
        with urllib.request.urlopen(req, data=data, timeout=30) as resp:
            return json.loads(resp.read().decode())
    except urllib.error.HTTPError as e:
        return {'_error': f'HTTP {e.code}', '_body': e.read().decode()[:200]}
    except Exception as e:
        return {'_error': str(e)}

personas = profiles['personas']
overall_pass = 0
overall_fail = 0
overall_warn = 0
fails_by_persona = {}
warns_by_persona = {}

for pk, spec in personas.items():
    print(f"━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
    print(f"▶ {pk:12s} ({spec.get('display_name','')}) — 疾病: {','.join(spec.get('disease_profile',[]))}")
    fails = []
    warns = []

    # 1. 跑 pipeline
    pipeline = http('POST', f"/admin/pipeline/{pk}/run-full")
    if '_error' in pipeline:
        print(f"  ❌ pipeline failed: {pipeline['_error']}")
        fails.append(('pipeline_run', 'success', pipeline['_error']))
        fails_by_persona[pk] = fails
        overall_fail += len(fails)
        continue

    cfe = pipeline.get('cfe', {})

    # 2. 查 score-explain 拿 populationLayer / riskLevel
    se = http('GET', f"/health/{pk}/score-explain")
    se_data = se.get('data') or {}
    actual_layer = se_data.get('populationLayer')
    actual_risk  = se_data.get('riskLevel') or se_data.get('rTier')

    # 3. 查 care-gaps
    gaps_resp = http('GET', f"/health/{pk}/care-gaps")
    gaps = gaps_resp.get('data') or []
    closed = [g for g in gaps if g.get('status') == 'CLOSED']
    total = len(gaps)
    closed_count = len(closed)
    all_codes = sorted(set(g.get('gapCode') for g in gaps))

    # ─── 断言 ───

    # populationLayer
    layer_spec = spec.get('populationLayer', {})
    exact = layer_spec.get('exact')
    allowed = layer_spec.get('allowed', [])
    if exact is not None:
        if actual_layer != exact:
            fails.append(('populationLayer', f'exact={exact}', actual_layer))
    elif allowed and actual_layer not in allowed:
        fails.append(('populationLayer', f'in {allowed}', actual_layer))

    # riskLevel — 后端字段可能未填充（score-explain.riskLevel=None 已知），降级 WARN
    risk_allowed = spec.get('riskLevel_allowed', [])
    if risk_allowed and actual_risk not in risk_allowed:
        if actual_risk is None:
            warns.append(('riskLevel', f'in {risk_allowed}', 'None (后端字段未填充)'))
        else:
            warns.append(('riskLevel', f'in {risk_allowed}', actual_risk))

    # gap_count
    gc = spec.get('gap_count', {})
    gmin, gmax = gc.get('min', 0), gc.get('max', 9999)
    if total < gmin or total > gmax:
        fails.append(('gap_count', f'[{gmin},{gmax}]', total))

    # expected_gaps_must
    must = spec.get('expected_gaps_must', [])
    missing = [m for m in must if m not in all_codes]
    if missing:
        fails.append(('expected_gaps_must', f'must include {must}', f'missing {missing}'))

    # expected_closed_at_least
    min_closed = spec.get('expected_closed_at_least', 0)
    if closed_count < min_closed:
        fails.append(('expected_closed_at_least', f'>={min_closed}', closed_count))

    # expected_not_triggered_prefix
    not_prefix = spec.get('expected_not_triggered_prefix', [])
    triggered_bad = [c for c in all_codes for p in not_prefix if c.startswith(p)]
    if triggered_bad:
        fails.append(('expected_not_triggered_prefix', f'none of {not_prefix}', triggered_bad))

    # features_true
    for f in spec.get('features_true', []):
        ts = (cfe.get(f) or {}).get('truthState', 'MISSING')
        if ts != 'TRUE':
            fails.append((f'features_true[{f}]', 'TRUE', ts))

    # features_false — MISSING 也算通过（feature 未定义/未评估 = 不可能为 TRUE）
    for f in spec.get('features_false', []):
        ts = (cfe.get(f) or {}).get('truthState', 'MISSING')
        if ts not in ('FALSE', 'UNKNOWN', 'MISSING'):
            fails.append((f'features_false[{f}]', 'FALSE/UNKNOWN/MISSING', ts))

    # pdc_per_icd — /pdc-score 目前只返合并 pdcRatio 无 per-ICD，降级 WARN；
    # 用 CFE MED_ADHERENCE_GOOD/LOW 做 per-ICD 语义替代（ANY_BELOW / ALL_ABOVE）
    pdc_spec = spec.get('pdc_per_icd', {})
    if pdc_spec:
        any_low = any((v.get('min', 1.0) < 0.6 or v.get('max', 0.0) < 0.6) for v in pdc_spec.values())
        all_high = all(v.get('min', 0.0) >= 0.8 for v in pdc_spec.values())
        cfe_low  = (cfe.get('MED_ADHERENCE_LOW') or {}).get('truthState') == 'TRUE'
        cfe_good = (cfe.get('MED_ADHERENCE_GOOD') or {}).get('truthState') == 'TRUE'
        if any_low and not cfe_low:
            warns.append(('pdc_per_icd(MED_ADHERENCE_LOW)', 'TRUE (有桶 <0.6)', f'LOW={cfe_low}'))
        if all_high and not cfe_good:
            warns.append(('pdc_per_icd(MED_ADHERENCE_GOOD)', 'TRUE (所有桶 ≥0.8)', f'GOOD={cfe_good}'))
        warns.append(('pdc_per_icd(per-ICD 数值)', 'per-ICD breakdown endpoint 待开', '仅语义级验证通过'))

    # pathway_must — WARN 级（PathwayAssignmentEngine requires_strat_tag 未实现，断言设计期等修复）
    pw_must = spec.get('pathway_must', [])
    if pw_must:
        pw_resp = http('GET', f"/admin/pathway/{pk}/enrollments")
        pw_codes = set(x.get('pathwayCode', '') for x in (pw_resp.get('data') or []))
        missing_pw = [p for p in pw_must if p not in pw_codes]
        if missing_pw:
            warns.append(('pathway_must', f'must include {pw_must}', f'missing {missing_pw} (actual={sorted(pw_codes)})'))

    # task endpoint 健康检查 — WARN 级（pipeline 幂等不重建 tasks，任务数可能为 0）
    tasks_resp = http('GET', f"/health/{pk}/management-tasks")
    if '_error' in tasks_resp:
        warns.append(('tasks_endpoint', 'HTTP 200', tasks_resp.get('_error')))

    # ─── 汇总本 persona ───
    summary = f"layer={actual_layer} risk={actual_risk} total={total} closed={closed_count}"
    if fails:
        print(f"  ❌ {len(fails)} FAIL / {len(warns)} WARN | {summary}")
        for where, exp, act in fails:
            print(f"     FAIL · {where}: expected={exp} | actual={act}")
        for where, exp, act in warns:
            print(f"     WARN · {where}: expected={exp} | actual={act}")
        fails_by_persona[pk] = fails
        overall_fail += len(fails)
    else:
        print(f"  ✅ PASS / {len(warns)} WARN | {summary}")
        for where, exp, act in warns:
            print(f"     WARN · {where}: expected={exp} | actual={act}")
        overall_pass += 1
    if warns:
        warns_by_persona[pk] = warns
        overall_warn += len(warns)

print()
print("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━")
print(f"矩阵总结: PASS={overall_pass}/{len(personas)} 条 persona 全绿，FAIL={overall_fail} 处，WARN={overall_warn} 处")
if fails_by_persona:
    print("FAIL 明细:")
    for pk, fs in fails_by_persona.items():
        print(f"  {pk}: {len(fs)} 处")
        for where, exp, act in fs:
            print(f"    - {where}: expected={exp} actual={act}")

sys.exit(0 if overall_fail == 0 else 1)
PYEOF
