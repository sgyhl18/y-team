# 服务推荐规则规范

**前端接口**：`frontend/admin/api.ts → ServiceRule`
**管理页面**：`frontend/admin/pages/ServiceRulesPage.tsx`
**后端端点**：`GET /admin/service-rules`、`POST/PUT /admin/service-rules`、`DELETE /admin/service-rules/{id}`
**DB 迁移**：V8（work_orders）+ V18（service_recommendation_rules）+ V19（新增 social_proof_count / avg_rating）

> ⚠️ triggerScenario 和 serviceType 是固定枚举，不得自行添加新值。新增规则必须使用枚举中已有的 scenario 和 type。

---

## 一、触发场景 triggerScenario（7个固定值）

| triggerScenario | 中文场景 | 典型触发事件 |
|---|---|---|
| `挂号预约` | 挂号预约场景 | 用户在平台发起挂号/预约动作 |
| `住院` | 住院场景 | 用户被判断为住院状态 |
| `出院` | 出院场景 | 用户住院记录出现 discharge 事件 |
| `报告异常` | 检验报告异常 | 检验值超出正常范围告警 |
| `长护评估` | 长护评估完成 | LTC 风险评估结果出炉 |
| `慢病复查` | 慢病定期复查 | 距上次门慢特就诊超过阈值天数 |
| `体检异常` | 体检报告异常 | 年度体检报告出现异常项目 |

**禁止行为**：❌ 不得在 SCENARIOS 数组中增加新值（须评估前端分组展示逻辑）

---

## 二、服务类型 serviceType（4个固定值）

| serviceType | label | 颜色 | 含义 |
|---|---|---|---|
| `paid_link` | 付费链接 | 紫色 (purple) | 跳转到商业服务页面，需要用户付费 |
| `internal_page` | 内部页面 | 蓝色 (blue) | 跳转到平台内部页面 |
| `inquiry` | 人工咨询 | 绿色 (green) | 触发人工客服或家医咨询 |
| `free` | 免费服务 | 灰色 (gray) | 免费资源，如科普文章、指南下载 |

---

## 三、ServiceRule 字段说明

```typescript
interface ServiceRule {
  id?: number;
  triggerScenario: string;   // 必须是 SCENARIOS 中的值
  triggerCondition: string;  // 触发条件描述（自由文本，运营配置）
  serviceName: string;       // 服务名称（展示给参保人）
  serviceType: string;       // 必须是 SERVICE_TYPES 中的 key
  shortDesc: string;         // 短描述（列表展示用）
  detailDesc: string;        // 详细描述（展示在推荐卡片内）
  priceHint: string;         // 价格提示（如 '¥299/次'，免费可留空）
  linkUrl: string;           // 外部链接（paid_link 时必填）
  internalPage: string;      // 内部页面路由（internal_page 时必填）
  priority: number;          // 优先级（数字越小越靠前）
  active: boolean;           // 是否启用
  socialProofCount?: number; // 社会证明用户数（V19新增）
  avgRating?: number;        // 平均评分（V19新增，0–5.0）
}
```

---

## 四、排列逻辑

同一 triggerScenario 下的多条规则按以下规则排列展示：
1. `active = true` 的规则优先
2. 按 `priority` 升序（数字小的靠前）
3. `priority` 相同时，按 `id` 升序

---

## 五、社会证明字段（V19新增）

`socialProofCount` 和 `avgRating` 在参保人端展示用于增加信任感：
- `socialProofCount`：「已有 X 人使用」
- `avgRating`：星级评分（展示为 ★4.8 等）

这两个字段在 V19 migration 中回填了 16 条示例数据，后续由运营人员手动维护。

---

## 六、与人群分层的关系

服务推荐规则通过 `triggerCondition`（自由文本）与人群分层结合，但不在数据库层面约束：

```
例：triggerCondition = "患者属于 L3/L4 层级且距上次随访 > 30 天"
→ 后端评估时读取 audience_tag 中的 layerCode 过滤
```

人群标签（`04-population-stratification.md`）的 layerCode 参与场景+层级双重过滤：
- `serviceLevel` 字段（在 PathwayHealthTask 中）与 layerCode 对应
- 具体映射见 `07-pathway-tasks.md`

---

## 七、前端分组展示

`ServiceRulesPage` 将所有规则按 SCENARIOS 分组展示（7个 section），每个 section 可折叠：
- Section 标题 = triggerScenario 中文名
- Section 内部 = 该 scenario 下的规则列表（含 toggle 开关）
- 点击规则行 = 打开编辑 Modal

---

## 八、已知问题（待修复）

后端 Controller 曾有路径前缀重复 bug（context-path `/api/v1` + Controller mapping `/api/v1/admin/service-rules` = 双前缀），已于 2026-03-04 修复，正确路径为 `/api/v1/admin/service-rules`。
