# 健康路径任务库规范

**前端接口**：`frontend/admin/api.ts → PathwayHealthTask / MOCK_PATHWAY_TASKS`
**管理页面**：`frontend/admin/pages/PathwayTasksPage.tsx`
**后端端点**：`GET/POST/PUT/DELETE /admin/insurance/pathway-tasks`

> ⚠️ pathwayCode、taskType、layerCode 是枚举值，前端参保人任务列表直接依赖这些值，不得随意修改。

---

## 一、PathwayHealthTask 数据结构

```typescript
interface PathwayHealthTask {
  id?: number;
  pathwayCode: string;       // 路径代码（见下方枚举）
  pathwayLabel: string;      // 路径中文名
  layerCode: string;         // 人群层级（L1–L5）
  taskName: string;          // 任务名称（参保人可见）
  taskType: string;          // 任务类型（见下方枚举）
  frequency: string;         // 频次（每天/每季度/每半年/每年）
  triggerCondition: string;  // 触发条件描述
  unlockBenefit: string;     // 完成后解锁的权益描述
  serviceLevel: string;      // 服务等级（基础/标准/高级）
  sortOrder: number;
  unlockPoints?: number;     // 解锁积分数（0=无积分，仅权益）
  healthMeaning?: string;    // 健康意义说明
}
```

---

## 二、pathwayCode 枚举（4条路径）

| pathwayCode | pathwayLabel | 适用人群 |
|---|---|---|
| `HTN_STANDARD` | 高血压标准路径 | 高血压患者（L2–L3，tag_htn=1） |
| `DM_STANDARD` | 糖尿病标准路径 | 糖尿病患者（L2–L3，tag_dm=1） |
| `COMBO_HTN_DM` | 高血压+糖尿病复合路径 | 同时有 HTN+DM 的复杂慢病（L3） |
| `HEALTHY_BASE` | 健康人群基础路径 | L0–L1 健康/亚健康人群 |

---

## 三、taskType 枚举（7类）

| taskType | 含义 | 示例任务 |
|---|---|---|
| `MONITORING` | 指标监测（自测上报） | 季度血压自测上报 |
| `ASSESSMENT` | 健康评估（依从性/量表） | 降压药依从性评估 |
| `SCREENING` | 筛查类（专科筛查） | 年度心血管风险评估 |
| `LAB` | 检验检查（需到机构） | 半年肾功能检测 |
| `FOLLOWUP` | 随访复诊（医疗行为） | 季度内分泌科复诊 |
| `EDUCATION` | 健康宣教（学习类） | 糖尿病饮食管理课程 |
| `EXERCISE` | 运动健康（打卡类） | 健康积分打卡（步数） |

---

## 四、当前 12 条任务数据（MOCK_PATHWAY_TASKS）

### HTN_STANDARD 路径（高血压，4步）

| sortOrder | taskName | taskType | layerCode | frequency | unlockBenefit | unlockPoints |
|---|---|---|---|---|---|---|
| 1 | 季度血压自测上报 | MONITORING | L2 | 每季度 | 积分×50 | 50 |
| 2 | 降压药依从性评估 | ASSESSMENT | L2 | 每季度 | 用药补贴¥20 | 0 |
| 3 | 年度心血管风险评估 | SCREENING | L2 | 每年 | 体检补贴¥100 | 0 |
| 4 | 半年肾功能检测 | LAB | L3 | 每半年 | 检测补贴¥50 | 0 |

### DM_STANDARD 路径（糖尿病，4步）

| sortOrder | taskName | taskType | layerCode | frequency | unlockBenefit | unlockPoints |
|---|---|---|---|---|---|---|
| 1 | 季度HbA1c检测提醒 | LAB | L2 | 每季度 | 检测补贴¥50 | 0 |
| 2 | 季度内分泌科复诊 | FOLLOWUP | L2 | 每季度 | 积分×30 | 30 |
| 3 | 糖尿病饮食管理课程 | EDUCATION | L2 | 每半年 | 积分×20 | 20 |
| 4 | 年度肾功能+眼底检查 | LAB | L3 | 每年 | 体检补贴¥150 | 0 |

### COMBO_HTN_DM 路径（复合，2步）

| sortOrder | taskName | taskType | layerCode | frequency | unlockBenefit | unlockPoints |
|---|---|---|---|---|---|---|
| 1 | 综合慢病季度随访 | FOLLOWUP | L3 | 每季度 | 积分×60+挂号协助1次 | 60 |
| 2 | 年度综合慢病评估 | ASSESSMENT | L3 | 每年 | 体检补贴¥200 | 0 |

### HEALTHY_BASE 路径（健康基础，2步）

| sortOrder | taskName | taskType | layerCode | frequency | unlockBenefit | unlockPoints |
|---|---|---|---|---|---|---|
| 1 | 年度健康体检 | SCREENING | L1 | 每年 | 体检补贴¥300 | 0 |
| 2 | 健康积分打卡（步数） | EXERCISE | L1 | 每天 | 积分×1/天 | 1 |

---

## 五、serviceLevel 枚举

| serviceLevel | 含义 | 对应 HGI 产品 |
|---|---|---|
| `基础` | 免费服务，所有用户可见 | HGI-BASIC |
| `标准` | 需参加 HGI-CHRONIC 或以上 | HGI-CHRONIC |
| `高级` | 仅 HGI-PREMIUM 用户 | HGI-PREMIUM |

---

## 六、参保人端展示规则

- 任务卡片展示依据：用户当前 `layerCode` ≥ 任务的 `layerCode` 才显示
- 积分展示：`unlockPoints > 0` 时，任务卡片右上角显示 `+${unlockPoints}分`
- 频次限制：后端按 `frequency` 控制同一周期内不重复完成

---

## 七、禁止行为

- ❌ 自行新增 pathwayCode（需同时更新参保人端任务路由逻辑）
- ❌ 自行新增 taskType（后端有 switch 分支处理每种类型的验证逻辑）
- ❌ 修改 layerCode 值（必须与 audience_tags 表中的 layerCode 一致）
