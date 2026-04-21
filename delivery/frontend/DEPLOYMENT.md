# 四端前端部署说明

本目录说明医保局交付版四端前端的推荐运行方式。

## 目录结构

- `frontend/index.html`
  参保人端入口
- `frontend/admin.html`
  管理端入口
- `frontend/doctor.html`
  医生端入口
- `frontend/caregiver.html`
  照护师端入口
- `frontend/assets/**`
  前端静态资源
- `frontend/bin/start-frontend.sh`
  本地静态启动脚本

## 当前交付策略

- 交付包内是已经构建好的静态产物，不再要求医保局先执行 `npm install` 或 `vite build`
- 管理端统一使用 `frontend/admin.html`
- 不再额外交付 `admin-frontend/` 独立骨架

## 本地启动

```bash
cd frontend
chmod +x bin/start-frontend.sh
FRONTEND_PORT=3000 ./bin/start-frontend.sh
```

启动后访问：

- `http://localhost:3000/`
- `http://localhost:3000/admin.html`
- `http://localhost:3000/doctor.html`
- `http://localhost:3000/caregiver.html`

## 对接要求

- backend 默认在 `http://localhost:8080`
- 若 backend 不在本机 `8080`，请通过反向代理或重新构建前端处理 `VITE_API_BASE_URL`
- 页面只是静态资源，规则计算仍依赖 backend 通过 `remote-only` 调用可信专区规则服务

## 生产部署建议

- 推荐把 `frontend/` 目录整体挂到 Nginx、Apache 或其他静态服务器
- `assets/` 必须与各 HTML 页面保持同级目录结构
- 如采用子路径部署，需要同步处理根路径 `/assets/*` 与 `/index.css`
