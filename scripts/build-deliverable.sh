#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT_DIR="${ROOT_DIR}/deliverable/medical-bureau"
BACKEND_JAR="${ROOT_DIR}/backend/target/health-archive-0.0.1-SNAPSHOT.jar"
FRONTEND_DIST_DIR="${ROOT_DIR}/frontend/dist"

copy_file() {
  local src="$1"
  local dest="$2"
  mkdir -p "$(dirname "$dest")"
  cp "$src" "$dest"
}

copy_dir() {
  local src="$1"
  local dest="$2"
  mkdir -p "$dest"
  rsync -a \
    --exclude '.DS_Store' \
    --exclude 'node_modules' \
    --exclude 'dist' \
    --exclude 'target' \
    "$src/" "$dest/"
}

assert_path_absent() {
  local pattern="$1"
  if find "$OUT_DIR" -path "$pattern" -print | grep -q .; then
    echo "Forbidden path found in deliverable: $pattern" >&2
    exit 1
  fi
}

assert_jar_safe() {
  local jar_path="$1"
  if jar tf "$jar_path" | grep -Eq \
    'com/hgi/healtharchive/domain/.*/engine|com/hgi/healtharchive/domain/pipeline/PipelineService|com/hgi/healtharchive/integration/ruleengine/local/LocalEngineBridgeImpl|com/hgi/healtharchive/integration/ruleengine/LocalRuleEngineClient|com/hgi/healtharchive/ruleengineservice'; then
    echo "Forbidden rule-engine classes found in runtime jar: $jar_path" >&2
    exit 1
  fi
}

build_backend_runtime() {
  (cd "$ROOT_DIR" && mvn -q -pl backend -am package -DskipTests)
}

build_frontend_runtime() {
  (cd "$ROOT_DIR/frontend" && npm run build:shanghai)
}

rm -rf "$OUT_DIR"
mkdir -p "$OUT_DIR"
build_backend_runtime
build_frontend_runtime
assert_jar_safe "$BACKEND_JAR"

# Frontend: built four-end static assets only.
mkdir -p "$OUT_DIR/frontend"
copy_dir "$FRONTEND_DIST_DIR" "$OUT_DIR/frontend"
mkdir -p "$OUT_DIR/frontend/bin"
copy_file "$ROOT_DIR/delivery/frontend/start-frontend.sh.template" "$OUT_DIR/frontend/bin/start-frontend.sh"
copy_file "$ROOT_DIR/delivery/frontend/DEPLOYMENT.md" "$OUT_DIR/frontend/DEPLOYMENT.md"
copy_file "$ROOT_DIR/delivery/frontend/index.css" "$OUT_DIR/frontend/index.css"

# Backend: remote-only runnable package, no Java source.
mkdir -p "$OUT_DIR/backend/.mvn/wrapper"
copy_file "$ROOT_DIR/backend/pom.xml" "$OUT_DIR/backend/pom.xml"
copy_file "$ROOT_DIR/backend/mvnw" "$OUT_DIR/backend/mvnw"
copy_file "$ROOT_DIR/backend/.env.example" "$OUT_DIR/backend/.env.example"
copy_file "$ROOT_DIR/backend/docker-compose.yml" "$OUT_DIR/backend/docker-compose.yml"
copy_file "$ROOT_DIR/backend/.mvn/wrapper/maven-wrapper.jar" "$OUT_DIR/backend/.mvn/wrapper/maven-wrapper.jar"
copy_file "$ROOT_DIR/backend/.mvn/wrapper/maven-wrapper.properties" "$OUT_DIR/backend/.mvn/wrapper/maven-wrapper.properties"
mkdir -p "$OUT_DIR/backend/config" "$OUT_DIR/backend/bin" "$OUT_DIR/backend/lib"
copy_file "$ROOT_DIR/delivery/backend/application-medical-bureau.yml.template" "$OUT_DIR/backend/config/application.yml"
copy_file "$ROOT_DIR/delivery/backend/start-backend.sh.template" "$OUT_DIR/backend/bin/start-backend.sh"
copy_file "$ROOT_DIR/delivery/backend/DEPLOYMENT.md" "$OUT_DIR/backend/DEPLOYMENT.md"
copy_file "$ROOT_DIR/delivery/backend/MEDICAL_BUREAU_IMPLEMENTATION_GUIDE.md" "$OUT_DIR/backend/MEDICAL_BUREAU_IMPLEMENTATION_GUIDE.md"
copy_file "$ROOT_DIR/delivery/backend/API_INTEGRATION.md" "$OUT_DIR/backend/API_INTEGRATION.md"
copy_file "$ROOT_DIR/delivery/backend/THIRD_PARTY_DEPENDENCIES.md" "$OUT_DIR/backend/THIRD_PARTY_DEPENDENCIES.md"
copy_file "$BACKEND_JAR" "$OUT_DIR/backend/lib/health-archive.jar"

# Delivery policy docs.
mkdir -p "$OUT_DIR/delivery"
copy_file "$ROOT_DIR/delivery/README.md" "$OUT_DIR/delivery/README.md"
copy_file "$ROOT_DIR/delivery/DELIVERY_ALLOWLIST.md" "$OUT_DIR/delivery/DELIVERY_ALLOWLIST.md"
copy_file "$ROOT_DIR/delivery/DELIVERY_DENYLIST.md" "$OUT_DIR/delivery/DELIVERY_DENYLIST.md"
copy_file "$ROOT_DIR/delivery/backend/application-medical-bureau.yml.template" "$OUT_DIR/delivery/application-medical-bureau.yml.template"
copy_file "$ROOT_DIR/delivery/backend/REMOTE_ONLY.md" "$OUT_DIR/delivery/REMOTE_ONLY.md"
copy_file "$ROOT_DIR/delivery/backend/start-backend.sh.template" "$OUT_DIR/delivery/start-backend.sh.template"
copy_file "$ROOT_DIR/delivery/backend/DEPLOYMENT.md" "$OUT_DIR/delivery/DEPLOYMENT.md"
copy_file "$ROOT_DIR/delivery/backend/MEDICAL_BUREAU_IMPLEMENTATION_GUIDE.md" "$OUT_DIR/delivery/MEDICAL_BUREAU_IMPLEMENTATION_GUIDE.md"
copy_file "$ROOT_DIR/delivery/backend/API_INTEGRATION.md" "$OUT_DIR/delivery/API_INTEGRATION.md"
copy_file "$ROOT_DIR/delivery/backend/THIRD_PARTY_DEPENDENCIES.md" "$OUT_DIR/delivery/THIRD_PARTY_DEPENDENCIES.md"

cat > "$OUT_DIR/README.md" <<'EOF'
# 医保局交付版

本目录由 `scripts/build-deliverable.sh` 自动生成。

它是一个“安全交付骨架”，而不是整个研发仓库的镜像。

## 已包含

- 四端前端静态产物
- backend remote-only 可运行包
- 交付边界说明

## 未包含

- `rule-engine` 源码
- `shared-domain` 源码
- `backend-local-bridge` 源码
- backend Java 源码
- 测试 harness
- handoff / backlog / 截图 / 调试脚本
- 规则文档、研究资料、内部培训材料

## 交付前必须确认

1. backend 必须以 `remote-only` 方式对接医保局可信专区规则服务
2. `backend/config/application.yml` 只是交付模板，必须替换其中的可信专区地址和 API key
3. 前端请从 `frontend/` 目录直接静态部署，管理端入口统一使用 `/admin.html`
4. 是否需要做额外脱敏审查
EOF

cat > "$OUT_DIR/MANUAL_ACTIONS.md" <<'EOF'
# 交付前人工补件清单

以下内容不会由脚本自动放入交付包，需要人工决定：

1. 可信专区规则服务接入参数
   - `hgi.rule-engine.base-url`
   - `hgi.rule-engine.api-key`
   - `connect-timeout-ms` / `read-timeout-ms`

2. backend 运行方案
   - 当前交付包包含 backend remote-only 可运行 jar、启动脚本和配置模板，但不包含 Java 源码
   - 不允许把 `backend-local-bridge` 或 `rule-engine` 以任何形式放入医保局交付包

3. 对外文档
   - 部署说明
   - 接口说明
   - 环境变量说明
   - 第三方依赖清单

4. 合规复核
   - 检查是否仍含内部制度、研究材料、规则语义、测试数据、账号信息
EOF

chmod +x "$OUT_DIR/backend/mvnw" || true
chmod +x "$OUT_DIR/backend/bin/start-backend.sh" || true
chmod +x "$OUT_DIR/frontend/bin/start-frontend.sh" || true

assert_path_absent "*/rule-engine/*"
assert_path_absent "*/shared-domain/*"
assert_path_absent "*/backend-local-bridge/*"
assert_path_absent "*/admin-frontend/*"
assert_path_absent "*/Backlog/*"
assert_path_absent "*/docs/*"
assert_path_absent "*/tests/*"
assert_path_absent "*/frontend/rules/*"
assert_path_absent "*/frontend/docs/*"

echo "Deliverable generated at: $OUT_DIR"
