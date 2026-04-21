#!/usr/bin/env bash
# 补 li_father / li_mother 参保人端登录账号 + 为 li_father 创建一条转诊走到 SCHEDULED
#
# 根因:UserSeeder 遇 health_profiles.phone IS NULL 会 skip,导致 li_father/li_mother
# 在 users 表无记录,前端 ensurePersonaSession → login 401 → 降级到 li_main token
# → /crossend/referrals 返空 → HealthTab 转诊进展入口不渲染
#
# 修复步骤:
#   Part A · SQL: 补 phone + INSERT users(复用 li_main 的 bcrypt hash = demo123)
#   Part B · curl: 家医 POST 发起转诊 → admin route(lane=GREEN) → admin schedule
#
# 前置:后端在跑(http://localhost:8080) + MySQL 容器 hgi_mysql 在跑
# 用法:bash Backlog/e2e/fix-lifather-patient-seed.sh

set -uo pipefail
BACKEND="${BACKEND:-http://localhost:8080}"
API="${API:-/api/v1}"
MYSQL_CONTAINER="${MYSQL_CONTAINER:-hgi_mysql}"
MYSQL_USER="${MYSQL_USER:-hgi_app}"
MYSQL_PASS="${MYSQL_PASS:-hgi_app_secret_2026}"
MYSQL_DB="${MYSQL_DB:-hgi_health_archive}"

mysql_exec() {
  docker exec "$MYSQL_CONTAINER" mysql -u"$MYSQL_USER" -p"$MYSQL_PASS" "$MYSQL_DB" -e "$1" 2>&1 | grep -v "Warning"
}

echo "==================================================================="
echo "Part A · 补 users 账号(li_father / li_mother)"
echo "==================================================================="

# A1. 取 li_main 的 bcrypt hash(demo123 明文),复用不用新算
HASH=$(docker exec "$MYSQL_CONTAINER" mysql -u"$MYSQL_USER" -p"$MYSQL_PASS" "$MYSQL_DB" -sN \
  -e "SELECT password_hash FROM users WHERE user_key='li_main';" 2>/dev/null)
if [[ -z "$HASH" ]]; then
  echo "❌ 拿不到 li_main 的 password_hash,终止"
  exit 1
fi
echo "✅ 复用 li_main bcrypt hash(demo123)· len=${#HASH}"

# A2. 补 health_profiles.phone(幂等:只更新 phone 为 NULL 或空的行)
mysql_exec "UPDATE health_profiles SET phone='13800138011' WHERE persona_key='li_father' AND (phone IS NULL OR phone='');"
mysql_exec "UPDATE health_profiles SET phone='13800138012' WHERE persona_key='li_mother' AND (phone IS NULL OR phone='');"
echo "✅ health_profiles.phone 补齐"

# A3. INSERT users(注意列名:role(单数) / active(不是 is_active) / user_type=patient / role=ROLE_INSURED)
# 用 INSERT IGNORE 或先删再插,这里用 NOT EXISTS 保证幂等
mysql_exec "INSERT INTO users(phone, user_key, user_type, password_hash, name, role, active)
  SELECT '13800138011','li_father','patient','${HASH}','李长护','ROLE_INSURED',1
  FROM dual WHERE NOT EXISTS (SELECT 1 FROM users WHERE phone='13800138011');"
mysql_exec "INSERT INTO users(phone, user_key, user_type, password_hash, name, role, active)
  SELECT '13800138012','li_mother','patient','${HASH}','王双控','ROLE_INSURED',1
  FROM dual WHERE NOT EXISTS (SELECT 1 FROM users WHERE phone='13800138012');"
echo "--- users 表 li_father/li_mother 现状 ---"
mysql_exec "SELECT user_key, phone, user_type, role, active FROM users WHERE user_key IN ('li_father','li_mother','li_main');"

# A4. 验证登录
echo "--- 验证登录 ---"
for P in "13800138011:li_father" "13800138012:li_mother"; do
  PHONE="${P%%:*}"; KEY="${P##*:}"
  CODE=$(curl -sS -o /dev/null -w "%{http_code}" -X POST "${BACKEND}${API}/auth/login" \
    -H 'Content-Type: application/json' -d "{\"phone\":\"${PHONE}\",\"password\":\"demo123\"}")
  echo "  ${KEY}(${PHONE}) → HTTP ${CODE}"
  [[ "$CODE" != "200" ]] && { echo "❌ 登录失败,检查 hash 或 DB"; exit 1; }
done

echo ""
echo "==================================================================="
echo "Part B · 给 li_father 创建一条转诊走到 SCHEDULED"
echo "==================================================================="

# B1. 登录 admin / doctor token
ADMIN_TOKEN=$(curl -sS -X POST "${BACKEND}${API}/auth/login" \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13900139000","password":"admin123"}' \
  | python3 -c "import sys,json;print(json.load(sys.stdin)['data']['accessToken'])")
DOCTOR_TOKEN=$(curl -sS -X POST "${BACKEND}${API}/auth/login" \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13700137000","password":"doctor123"}' \
  | python3 -c "import sys,json;print(json.load(sys.stdin)['data']['accessToken'])")

# B2. 家医 POST 发起转诊(consultMode 必须 OFFLINE/REMOTE/ADVICE 之一,禁 HYBRID)
REF_JSON=$(curl -sS -X POST "${BACKEND}${API}/doctor/crossend/referrals" \
  -H "Authorization: Bearer ${DOCTOR_TOKEN}" \
  -H 'Content-Type: application/json' \
  -d '{
    "patientKey":"li_father",
    "reason":"脑卒中后遗症肢体乏力加重 + 高血压波动",
    "targetDepartment":"NEUROLOGY",
    "targetHospital":"上海交通大学附属瑞金医院",
    "priority":"ROUTINE",
    "clinicalNote":"患者左侧肢体活动受限加重,需神内科专科评估",
    "consultMode":"OFFLINE"
  }')
REF_ID=$(echo "$REF_JSON" | python3 -c "import sys,json;print(json.load(sys.stdin).get('data',{}).get('id',''))")
if [[ -z "$REF_ID" ]]; then
  echo "❌ 转诊创建失败: $REF_JSON"
  exit 1
fi
echo "✅ 转诊创建 REF_ID=${REF_ID}"

# B3. admin route(lane=GREEN → DIRECT_BOOKING,否则 ROUTING 下一步会 409)
curl -sS -X POST "${BACKEND}${API}/admin/referral-center/referrals/${REF_ID}/route" \
  -H "Authorization: Bearer ${ADMIN_TOKEN}" \
  -H 'Content-Type: application/json' \
  -d '{"lane":"GREEN","triageResult":"direct_booking","coordinatorNote":"分配给神内科"}' \
  > /dev/null && echo "✅ route → DIRECT_BOOKING"

# B4. admin schedule → SCHEDULED
curl -sS -X POST "${BACKEND}${API}/admin/referral-center/referrals/${REF_ID}/schedule" \
  -H "Authorization: Bearer ${ADMIN_TOKEN}" \
  -H 'Content-Type: application/json' \
  -d '{"appointmentTime":"2026-04-22T14:00:00","hospital":"上海交通大学附属瑞金医院","department":"NEUROLOGY","expertName":"刘主任","scheduleNote":"优先加号"}' \
  > /dev/null && echo "✅ schedule → SCHEDULED"

# B5. 用 li_father patient token 查 /crossend/referrals 确认可见
F_TOKEN=$(curl -sS -X POST "${BACKEND}${API}/auth/login" \
  -H 'Content-Type: application/json' \
  -d '{"phone":"13800138011","password":"demo123"}' \
  | python3 -c "import sys,json;print(json.load(sys.stdin)['data']['accessToken'])")

echo ""
echo "--- li_father 参保人端 /crossend/referrals 结果 ---"
curl -sS -H "Authorization: Bearer ${F_TOKEN}" "${BACKEND}${API}/crossend/referrals" | python3 -c "
import sys,json
d=json.load(sys.stdin)
arr=d.get('data',[]) if isinstance(d,dict) else d
print(f'共 {len(arr)} 条:')
for r in arr:
    print(f'  id={r.get(\"id\"):<4} status={r.get(\"status\"):<18} lane={r.get(\"lane\"):<6} dept={r.get(\"targetDepartment\")}')
active = [r for r in arr if r.get('status') not in ('completed','closed')]
print(f'活跃转诊 {len(active)} 条 → 参保人端 HealthTab 紫色入口卡片会显示')"

echo ""
echo "==================================================================="
echo "🎉 修复完成 · 同事操作:参保人端刷新 / 退出重登录李大爷 persona"
echo "==================================================================="
