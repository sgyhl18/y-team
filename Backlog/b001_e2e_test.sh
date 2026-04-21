#!/bin/bash
set -euo pipefail
BASE="${BASE:-http://localhost:8080/api/v1}"
TOKEN=$(curl -s -X POST "$BASE/auth/login" \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13900139000","password":"admin123"}' | jq -r '.data.accessToken')
H="Authorization: Bearer $TOKEN"

echo "=== AC1: 评估缺口 ==="
curl -s -X POST "$BASE/admin/caregap/li_father/evaluate" -H "$H" | jq '.'

echo "=== AC2: 查看 DUE 实例 ==="
INST_ID=$(curl -s "$BASE/admin/caregap/instances?status=DUE" -H "$H" \
  | jq -r '.data[] | select(.personaKey=="li_father" and .gapCode=="HTN_BP_CTRL") | .id' | head -n1)
echo "Instance ID: $INST_ID"

echo "=== AC3: 派发至医生 ==="
curl -s -X POST "$BASE/admin/caregap/instances/$INST_ID/dispatch" -H "$H" \
  -H 'Content-Type: application/json' -d '{}' | jq '.'

echo "=== AC3 验证: 医生收到任务 ==="
curl -s "$BASE/doctor/tasks?status=pending" -H "$H" \
  | jq '.data[] | select(.patientKey=="li_father")'

echo "=== AC4: 参保人看到任务 ==="
curl -s "$BASE/health/li_father/management-tasks" -H "$H" \
  | jq '.data[] | select(.actionType=="blood_pressure")'

echo "=== AC5: 参保人录入血压 125/78 ==="
curl -s -X POST "$BASE/health/li_father/vitals" -H "$H" \
  -H 'Content-Type: application/json' \
  -d '{"metricType":"blood_pressure","value1":125,"value2":78,"unit":"mmHg","source":"家庭自测"}' \
  | jq '.'

echo "=== AC5 验证: 缺口已关闭 ==="
curl -s "$BASE/admin/caregap/instances?status=CLOSED" -H "$H" \
  | jq '.data[] | select(.personaKey=="li_father" and .gapCode=="HTN_BP_CTRL")'

echo "=== AC6: H分说明 ==="
curl -s "$BASE/health/li_father/score-explain" -H "$H" | jq '.data.hScore'

echo "=== 完成 ==="
