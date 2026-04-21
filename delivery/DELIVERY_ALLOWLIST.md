# 医保局交付允许清单

以下内容允许进入 `deliverable/medical-bureau/`。

## 前端

- `frontend/dist/**`
  约束：由 `npm run build:shanghai` 生成的静态产物
- `delivery/frontend/DEPLOYMENT.md`
- `delivery/frontend/start-frontend.sh.template`
- `delivery/frontend/index.css`

## backend 最小壳层配置

- `backend/pom.xml`
- `backend/mvnw`
- `backend/.mvn/wrapper/**`
- `backend/.env.example`
- `backend/docker-compose.yml`
- `delivery/backend/application-medical-bureau.yml.template`
- `delivery/backend/REMOTE_ONLY.md`
- `delivery/backend/start-backend.sh.template`
- `delivery/backend/DEPLOYMENT.md`
- `delivery/backend/MEDICAL_BUREAU_IMPLEMENTATION_GUIDE.md`
- `delivery/backend/API_INTEGRATION.md`
- `delivery/backend/THIRD_PARTY_DEPENDENCIES.md`

## 交付包生成物

- `deliverable/medical-bureau/backend/config/application.yml`
  来源：`delivery/backend/application-medical-bureau.yml.template`
  约束：必须保持 `hgi.rule-engine.mode=remote`
- `deliverable/medical-bureau/backend/bin/start-backend.sh`
  来源：`delivery/backend/start-backend.sh.template`
- `deliverable/medical-bureau/backend/lib/health-archive.jar`
  来源：`backend/target/health-archive-0.0.1-SNAPSHOT.jar`
  约束：导出脚本必须扫描并确认其中不含 rule-engine / local bridge 类
- `deliverable/medical-bureau/backend/DEPLOYMENT.md`
  来源：`delivery/backend/DEPLOYMENT.md`
- `deliverable/medical-bureau/backend/MEDICAL_BUREAU_IMPLEMENTATION_GUIDE.md`
  来源：`delivery/backend/MEDICAL_BUREAU_IMPLEMENTATION_GUIDE.md`
- `deliverable/medical-bureau/backend/API_INTEGRATION.md`
  来源：`delivery/backend/API_INTEGRATION.md`
- `deliverable/medical-bureau/backend/THIRD_PARTY_DEPENDENCIES.md`
  来源：`delivery/backend/THIRD_PARTY_DEPENDENCIES.md`
- `deliverable/medical-bureau/frontend/**`
  来源：`frontend/dist/**` + `delivery/frontend/*`
  约束：管理端统一使用 `frontend/admin.html`，不再额外交付 `admin-frontend`

## 交付说明

- `delivery/README.md`
- `delivery/DELIVERY_ALLOWLIST.md`
- `delivery/DELIVERY_DENYLIST.md`
- `deliverable/medical-bureau/delivery/application-medical-bureau.yml.template`
- `deliverable/medical-bureau/delivery/REMOTE_ONLY.md`
- `deliverable/medical-bureau/delivery/start-backend.sh.template`
- `deliverable/medical-bureau/delivery/DEPLOYMENT.md`
- `deliverable/medical-bureau/delivery/MEDICAL_BUREAU_IMPLEMENTATION_GUIDE.md`
- `deliverable/medical-bureau/delivery/API_INTEGRATION.md`
- `deliverable/medical-bureau/delivery/THIRD_PARTY_DEPENDENCIES.md`
- `deliverable/medical-bureau/README.md`
- `deliverable/medical-bureau/MANUAL_ACTIONS.md`

## 允许原则

- 仅包含对外交付必需的 UI、remote-only 配置模板、构建元数据、说明文档
- 不包含任何规则实现、规则文档、规则测试、内部研究材料
- 新增文件只有在这里登记后，才允许进入交付脚本
