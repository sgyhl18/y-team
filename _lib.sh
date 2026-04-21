#!/bin/bash
# =============================================================================
# HGI 公共函数库 — 由各启动/停止脚本 source 引入，不直接执行
# =============================================================================

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$SCRIPT_DIR/backend"
FRONTEND_DIR="$SCRIPT_DIR/frontend"

BACKEND_PID_FILE="/tmp/hgi_backend.pid"
BACKEND_LOG_FILE="/tmp/hgi_backend.log"

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'
BLUE='\033[0;34m'; CYAN='\033[0;36m'; BOLD='\033[1m'; NC='\033[0m'

log()  { echo -e "${GREEN}[HGI]${NC} $1"; }
info() { echo -e "${BLUE}[HGI]${NC} $1"; }
warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }
err()  { echo -e "${RED}[ERROR]${NC} $1"; }

# ─── 通用：检查进程是否存活 ───────────────────────────────────────────────────
is_running() {
  local pid_file="$1"
  [ -f "$pid_file" ] || return 1
  local pid; pid=$(cat "$pid_file")
  kill -0 "$pid" 2>/dev/null
}

# ─── 通用：按 PID 文件停止进程 ───────────────────────────────────────────────
stop_pid() {
  local name="$1" pid_file="$2"
  if [ ! -f "$pid_file" ]; then
    warn "$name 未找到 PID 文件，可能未在运行"; return
  fi
  local pid; pid=$(cat "$pid_file")
  if ! kill -0 "$pid" 2>/dev/null; then
    warn "$name（PID: $pid）已不在运行"; rm -f "$pid_file"; return
  fi
  log "停止 $name（PID: $pid）..."
  kill "$pid" 2>/dev/null || true
  sleep 1
  kill -0 "$pid" 2>/dev/null && kill -9 "$pid" 2>/dev/null || true
  rm -f "$pid_file"
  log "$name 已停止"
}

# ─── 确保 Maven 可用 ─────────────────────────────────────────────────────────
resolve_mvn() {
  if command -v mvn &>/dev/null; then
    MVN_CMD="mvn"
  elif [ -f "$HOME/LAB/apache-maven-3.9.9/bin/mvn" ]; then
    MVN_CMD="$HOME/LAB/apache-maven-3.9.9/bin/mvn"
  else
    warn "未找到 Maven，尝试下载..."
    mkdir -p "$HOME/LAB"
    curl -fsSL --max-time 180 --retry 3 \
      "https://archive.apache.org/dist/maven/maven-3/3.9.9/binaries/apache-maven-3.9.9-bin.tar.gz" \
      -o /tmp/maven.tar.gz && tar -xzf /tmp/maven.tar.gz -C "$HOME/LAB/"
    MVN_CMD="$HOME/LAB/apache-maven-3.9.9/bin/mvn"
  fi
}

# ─── 确保 Node 可用，加入 PATH ────────────────────────────────────────────────
resolve_node() {
  for dir in "$HOME/.local/bin" "$HOME/LAB/node-v22.14.0-darwin-x64/bin" \
              "/usr/local/bin" "/opt/homebrew/bin" "/usr/bin"; do
    [ -f "$dir/node" ] && export PATH="$dir:$PATH" && return 0
  done
  command -v node &>/dev/null
}

# ─── 启动 MySQL（若 Docker 可用），返回 SPRING_PROFILE ────────────────────────
start_mysql() {
  SPRING_PROFILE="h2"
  if ! command -v docker &>/dev/null; then
    warn "未找到 Docker — 使用 H2 内存数据库（演示模式）"; return
  fi
  log "启动 MySQL（Docker）..."
  cd "$BACKEND_DIR" && docker compose up -d
  log "等待 MySQL 就绪（最多 60s）..."
  for i in $(seq 1 12); do
    if docker exec hgi_mysql mysqladmin ping -u hgi_app -phgi_app_secret_2026 -h localhost --silent 2>/dev/null; then
      log "MySQL 已就绪"; SPRING_PROFILE="dev"; return
    fi
    [ $i -eq 12 ] && warn "MySQL 未就绪，降级到 H2"
    sleep 5
  done
}

# ─── 启动后端（若已在运行则跳过） ────────────────────────────────────────────
start_backend() {
  local skip_build="${1:-false}"
  if is_running "$BACKEND_PID_FILE"; then
    log "后端已在运行（PID: $(cat $BACKEND_PID_FILE)），跳过启动"; return
  fi

  ! command -v java &>/dev/null && { err "未找到 Java，请安装 Java 21+"; exit 1; }
  resolve_mvn

  start_mysql

  if [ "$skip_build" = false ]; then
    log "编译后端..."
    cd "$SCRIPT_DIR"
    "$MVN_CMD" -q clean package -DskipTests
  fi

  log "启动后端（端口 8080）..."
  cd "$BACKEND_DIR"
  "$MVN_CMD" spring-boot:run -Dspring-boot.run.profiles="$SPRING_PROFILE" \
    > "$BACKEND_LOG_FILE" 2>&1 &
  local pid=$!
  echo "$pid" > "$BACKEND_PID_FILE"

  log "等待后端就绪（最多 90s）..."
  for i in $(seq 1 18); do
    if ! kill -0 "$pid" 2>/dev/null; then
      err "后端进程已退出，启动失败。日志："; tail -30 "$BACKEND_LOG_FILE" >&2; exit 1
    fi
    local code
    code=$(curl -o /dev/null -sf -w "%{http_code}" --max-time 2 \
      -X POST http://localhost:8080/api/v1/auth/login \
      -H "Content-Type: application/json" -d '{}' 2>/dev/null || echo "000")
    if [[ "$code" =~ ^[2345] ]]; then
      log "后端已就绪 http://localhost:8080"; return
    fi
    sleep 5
  done
  warn "后端 90s 内未响应，请查看日志：tail -f $BACKEND_LOG_FILE"
}

# ─── 停止后端 + 清理 8080 ─────────────────────────────────────────────────────
stop_backend() {
  stop_pid "后端服务" "$BACKEND_PID_FILE"
  if lsof -ti :8080 &>/dev/null; then
    log "清理残留的 8080 端口进程..."
    lsof -ti :8080 | xargs kill -9 2>/dev/null || true
  fi
}

# ─── 启动指定城市前端 ─────────────────────────────────────────────────────────
# 参数：CITY_ID  CITY_NAME  VITE_MODE  PORT
start_frontend() {
  local city_id="$1" city_name="$2" vite_mode="$3" port="$4"
  local pid_file="/tmp/hgi_frontend_${city_id}.pid"
  local meta_file="/tmp/hgi_frontend_${city_id}_meta"
  local log_file="/tmp/hgi_frontend_${city_id}.log"

  if is_running "$pid_file"; then
    log "${city_name} 前端已在运行（PID: $(cat $pid_file)），跳过"; return
  fi

  resolve_node || { warn "未找到 Node.js，跳过前端启动"; return; }
  log "Node.js: $(node --version)"

  if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
    log "首次运行，安装前端依赖..."
    cd "$FRONTEND_DIR" && npm install
  fi

  # 清理目标端口残留
  if lsof -ti :$port &>/dev/null; then
    log "清理端口 $port 上的残留进程..."
    lsof -ti :$port | xargs kill -9 2>/dev/null || true; sleep 1
  fi

  log "启动 ${city_name} 前端（端口: $port）..."
  cd "$FRONTEND_DIR"
  env VITE_MODE="$vite_mode" npx vite --mode "$vite_mode" --port "$port" --strictPort \
    > "$log_file" 2>&1 &
  local pid=$!
  echo "$pid" > "$pid_file"
  echo "CITY_ID=$city_id"    > "$meta_file"
  echo "CITY_NAME=$city_name" >> "$meta_file"
  echo "PORT=$port"           >> "$meta_file"
  echo "START_TIME=$(date '+%Y-%m-%d %H:%M:%S')" >> "$meta_file"

  for i in $(seq 1 15); do
    curl -sf "http://localhost:$port" &>/dev/null && {
      log "${city_name} 前端已就绪 http://localhost:$port"; return
    }
    sleep 1
  done
  warn "${city_name} 前端可能仍在启动中，日志：tail -f $log_file"
}

# ─── 停止指定城市前端 ─────────────────────────────────────────────────────────
stop_frontend() {
  local city_id="$1" city_name="$2" port="$3"
  local pid_file="/tmp/hgi_frontend_${city_id}.pid"
  local meta_file="/tmp/hgi_frontend_${city_id}_meta"

  stop_pid "${city_name} 前端" "$pid_file"
  rm -f "$meta_file"

  if lsof -ti :$port &>/dev/null; then
    log "清理端口 $port 残留进程..."
    lsof -ti :$port | xargs kill -9 2>/dev/null || true
  fi
}
