#!/usr/bin/env bash
# 一键跑 11 人完整 E2E 测试链路 · 汇总 PASS/FAIL 产出报告
# SEED 统一迁移 P2 收尾 · 2026-04-20
#
# 跑的脚本:
#   01-li-father-lifecycle.sh         · 李长护 R3 长护全链路 30 step
#   02-li-mother-lifecycle.sh         · 王双控 R2 双病管控 25 step
#   03-li-mother-insulin.sh           · 王双控胰岛素监控(探测性)
#   04-li-healthy-family-lifecycle.sh · 李家健康三口 18 step
#   99-multi-persona-matrix.sh        · 全 11 人 288 断言矩阵
#
# 不跑的(等脚本开发):
#   Workflow/Plan/Bundle E2E(待 05)
#   Pathway 阶段推进(待 06)
#   BF01 单病 / 画像三人 lifecycle(待 07/08)
#   管理端抽屉(待 09)

set -u

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPORT_DIR="${SCRIPT_DIR}/run-all-reports"
mkdir -p "$REPORT_DIR"
STAMP=$(date +%Y%m%d-%H%M%S)
REPORT="$REPORT_DIR/run-all-$STAMP.log"

echo "========================================" | tee "$REPORT"
echo "11 人 E2E 完整测试链路 · $(date '+%Y-%m-%d %H:%M:%S')" | tee -a "$REPORT"
echo "========================================" | tee -a "$REPORT"

declare -a SCRIPTS=(
  "04-li-healthy-family-lifecycle.sh:李家健康三口(李健/张安康/李小康)"
  "02-li-mother-lifecycle.sh:王双控 双病管控"
  "01-li-father-lifecycle.sh:李长护 长护全链路"
  "03-li-mother-insulin.sh:王双控 胰岛素专项"
  "05-workflow-plan-bundle-lifecycle.sh:Workflow Plan/Bundle 综合计划"
  "06-pathway-stage-transition.sh:Pathway 阶段状态机推进"
  "07-bf01-single-disease-lifecycle.sh:BF01 单病三人(周压控/吴糖控/赵冠心)"
  "08-profile-multimorbidity-lifecycle.sh:画像三多病(刘三高/陈一脂/赵四病)"
  "09-admin-drawer-coverage.sh:admin 抽屉详情覆盖(11 人 + 匿名)"
  "99-multi-persona-matrix.sh:全 11 人断言矩阵"
)

OVERALL_PASS=0
OVERALL_FAIL=0

for item in "${SCRIPTS[@]}"; do
  script="${item%%:*}"
  desc="${item##*:}"
  path="$SCRIPT_DIR/$script"

  echo "" | tee -a "$REPORT"
  echo "▶ $desc · $script" | tee -a "$REPORT"
  echo "────────────────────────────────────────" | tee -a "$REPORT"

  if [[ ! -f "$path" ]]; then
    echo "  ⚠ 脚本不存在,跳过" | tee -a "$REPORT"
    continue
  fi

  tmp_log=$(mktemp)
  bash "$path" > "$tmp_log" 2>&1
  exit_code=$?
  # 脚本间 sleep 15s 缓解 S48 RateLimitFilter 三档限流(login prod=5/min)
  # 若仍触发,单跑脚本即可(各脚本独立可跑)
  sleep 15

  tail -30 "$tmp_log" | tee -a "$REPORT"

  # 匹配三种 FAIL=0 输出格式:
  #   · 99-matrix:  "FAIL=0 处"
  #   · lifecycle:  "FAIL      : 0" (多空格对齐)
  #   · 兜底 exit code: 0
  fail_line=$(grep -E "FAIL=0 处|FAIL\s*:\s*0\b|FAIL\s*=\s*0\b" "$tmp_log" | head -1)
  if [[ -n "$fail_line" ]] || [[ "$exit_code" == "0" ]]; then
    echo "  ✅ $script 通过(exit=$exit_code)" | tee -a "$REPORT"
    OVERALL_PASS=$((OVERALL_PASS + 1))
  else
    echo "  ❌ $script 失败(exit=$exit_code)" | tee -a "$REPORT"
    OVERALL_FAIL=$((OVERALL_FAIL + 1))
  fi

  rm -f "$tmp_log"
done

echo "" | tee -a "$REPORT"
echo "========================================" | tee -a "$REPORT"
echo "总结:PASS=${OVERALL_PASS} / FAIL=${OVERALL_FAIL} / 总脚本=${#SCRIPTS[@]}" | tee -a "$REPORT"
echo "完整日志:$REPORT" | tee -a "$REPORT"
echo "========================================" | tee -a "$REPORT"

exit $OVERALL_FAIL
