# AI 集成说明

## 当前默认状态

- S47 起，项目默认 **不启用任何公网 AI 代理**
- `summary.narrative.provider` 默认是 `template`
- `MedicalAssistantPage` 和报告解读在未配置 provider 时返回明确的“未启用”提示

## 启用前提

启用外部或域内模型前，至少满足：

1. 数据合规评审通过
2. provider 部署位置明确
3. API key 不进入 git，全部通过环境变量或未提交本地配置注入
4. 已确认患者数据不会流向未经批准的公网服务

## 配置骨架

```yaml
summary:
  narrative:
    provider: template # template | claude

anthropic:
  api-key: ${ANTHROPIC_API_KEY:}
  base-url: ${ANTHROPIC_BASE_URL:https://api.anthropic.com}
```

## 本地开发

- 复制 `backend/src/main/resources/application-dev.local.yml.template`
- 保存为 `backend/src/main/resources/application-dev.local.yml`
- 该文件已在 `.gitignore` 中排除

## 生产环境

- 默认保持 `provider=template`
- 如需切到外部/域内 provider，必须单独走变更评审
