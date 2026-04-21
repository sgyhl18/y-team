# CARE GAP 引擎规则规范

**前端接口**：`frontend/admin/api.ts → CareGapDef / CareGapThresholdProfile / CareGapFieldMapping`
**设计文档**：`frontend/docs/plans/2026-03-02-caregap-engine-design.md`
**管理页面**：`frontend/admin/pages/MedRulesPage.tsx`（规则编辑器）、`MedCareGapPage.tsx`（实例看板）
**后端端点**：`/admin/caregap/`

> ⚠️ 25条规则已种入数据库（V24+V25 migration），修改规则必须同步后端 seed 数据和本文档。

---

## 一、CARE GAP 的作用

判断参保人是否存在"医疗行为缺口"——比如高血压患者超过 6 个月未测血压、糖尿病患者未做 HbA1c 检测等。引擎主动创建工单提醒，驱动家医服务中心的 KPI 达成。

---

## 二、CareGapDef 核心字段

```typescript
interface CareGapDef {
  gapCode: string;             // 唯一代码，如 'HTN_BP_MONITOR'
  gapName: string;             // 中文名称
  gapType: GapType;            // 见下方枚举
  diseaseCategory: string;     // 'HTN' | 'DM' | 'COMBO' | 'LIPID' | 'CVD'
  scheduleMode: ScheduleMode;  // 调度模式
  scheduleJson: string;        // 调度参数 JSON
  eligibilityJson: string;     // 入选条件 JSON
  closeConditionsJson: string; // 关闭条件 JSON
  autoActionsJson: string;     // 自动动作 JSON（触发工单/推送等）
  kpiContribution: number;     // 对家医 KPI 的贡献权重（0–1）
  thresholdProfileCode: string;// 关联阈值配置
  enabled: boolean;
  version: string;
}
```

---

## 三、GapType 枚举（4类）

| gapType | 含义 | 示例 |
|---|---|---|
| `OUTCOME` | 结局指标缺口 | 血压未达标、HbA1c>8% |
| `PROCESS` | 过程指标缺口 | 超期未随访、未开降压药 |
| `SCREENING` | 筛查缺口 | 未做肾功能检查、眼底未查 |
| `CLOSURE` | 闭环管理缺口 | 转诊后无回访记录 |

---

## 四、ScheduleMode 枚举（3类）

| scheduleMode | 含义 | scheduleJson 格式 |
|---|---|---|
| `ROLLING` | 滚动窗口（持续监测） | `{"windowDays":90,"reminderDays":[30,60,80]}` |
| `CALENDAR` | 日历周期（年/季/月） | `{"cycle":"QUARTERLY","dueMonth":3}` |
| `EVENT_TRIGGERED` | 事件触发（一次性） | `{"triggerEvent":"DISCHARGE","delayDays":7}` |

---

## 五、25 条规则分类

| diseaseCategory | 规则数 | 代表规则 |
|---|---|---|
| `HTN` | 9 | 血压未监测、未随访、肾功能缺失、心电图缺失、降压药中断… |
| `DM` | 9 | HbA1c未测、HbA1c未达标、眼底未查、UACR缺失、足部检查… |
| `COMBO` | 7 | HTN+DM联合随访缺口、他汀类未用、颈动脉超声缺失… |

---

## 六、阈值配置 CareGapThresholdProfile（13个）

| profileCode（示例） | 含义 |
|---|---|
| `BP_CONTROL_DEFAULT` | 血压控制目标（收缩压<140，舒张压<90） |
| `BP_CONTROL_STRICT` | 严格控制（糖尿病合并高血压：<130/80） |
| `DM_HBA1C_STANDARD` | HbA1c < 7.0% |
| `DM_HBA1C_ELDERLY` | 老年糖尿病放宽（< 7.5%） |
| `LIPID_LDL_STANDARD` | LDL < 2.6 mmol/L |
| `LIPID_LDL_CVD` | CVD 高危：LDL < 1.8 mmol/L |

---

## 七、字段映射 CareGapFieldMapping（35个）

| sourceType | 含义 |
|---|---|
| `LIS` | 检验信息系统（血常规/生化/糖化血红蛋白等） |
| `FORM` | 平台表单填报（问卷/量表/随访记录） |
| `UPLOAD` | 照片/文件上传（影像报告/处方） |
| `MANUAL` | 人工录入（家医手动填写） |

---

## 八、实例状态机（CareGapEngineInstance）

```
DUE → OVERDUE（超期未处理）
DUE/OVERDUE → CLOSED（达到关闭条件）
DUE/OVERDUE → EXEMPT（医生标记豁免）
```

**autoActionsJson 示例**：
```json
{
  "on_OVERDUE": [
    {"type": "CREATE_WORKORDER", "template": "HTN_OVERDUE_WO"},
    {"type": "PUSH_NOTIFICATION", "template": "HTN_BP_REMINDER"}
  ]
}
```

---

## 九、与 H 分的关系

CARE GAP 的 M3_CHECK（检查依从）扣分项 与 H 分 Module 3B 完全对应：
- HbA1c 缺失 → H 分 −6 分，同时触发 `DM_HBA1C_MISSING` CARE GAP
- 肾功能缺失 → H 分 −4.5 分，同时触发 `HTN_RENAL_MISSING` CARE GAP
- 两者使用相同的证据来源，但处理目的不同（一个算分，一个产生工单）
