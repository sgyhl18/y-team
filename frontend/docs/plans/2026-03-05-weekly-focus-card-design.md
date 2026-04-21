# 本周焦点卡片重设计 + 90天挑战独立卡片

> 创建日期：2026-03-05
> 文件位置：`frontend/components/OverviewTabV2.tsx`

---

## 一、背景与问题

当前"本周焦点"卡片存在三个问题：
1. 未完成状态只展示一条最高优先级任务，其余任务不可见
2. 全部完成时只显示一行绿字，信息死状态
3. "90天健康达标挑战"和任务混在同一卡片，且无说明"坚持什么"

---

## 二、三层架构（已有今日提醒，不动）

| 层级 | 卡片 | 内容 |
|---|---|---|
| 今天 | 今日提醒（现有） | 今日事件型提醒，不改动 |
| 本周 | **本周焦点（重设计）** | 本周所有健康任务，全展示 |
| 长期 | **90天挑战（独立新卡片）** | 长期承诺追踪，月度打卡格 |

---

## 三、taskType 中文映射

| taskType（英文枚举，禁止改） | 中文显示 | 图标建议 |
|---|---|---|
| MONITORING | 指标监测 | Activity |
| ASSESSMENT | 健康评估 | ClipboardList |
| SCREENING | 筛查 | Search |
| LAB | 检验检查 | Flask/TestTube |
| FOLLOWUP | 随访复诊 | Calendar |
| EDUCATION | 健康宣教 | BookOpen |
| EXERCISE | 运动打卡 | Zap |

> ⚠️ 枚举值本身（英文）不改，只在 UI 层做映射显示

---

## 四、激励字段规则（来自 rules/07-pathway-tasks.md + rules/10-incentive-benefits.md）

- `unlockPoints > 0` → 显示紫色 `+N健康积分`
- `unlockPoints === 0` → 显示绿色 `unlockBenefit` 文字（如"体检补贴¥100"），前加"健康权益："
- **禁止**显示虚构的 `hgiBoost` 字段（现有代码中的 +N HGI，需删除）
- `TaskData` 接口需新增 `unlockPoints: number` 和 `unlockBenefit: string` 字段，删除 `hgiBoost`

---

## 五、本周焦点卡片设计

### 5.1 未完成状态

**顶部：**
- 标题"本周焦点" + 右侧进度"N / 总 已完成"
- 渐变进度条（indigo→purple）

**未完成任务（每条独立白色圆角卡片，有阴影）：**
- 左侧彩色竖条（按 taskType 对应色系）
- 左上角：`⚡今日` 标签（仅最高优先级任务，橙红色）
- 主文字：taskName（加粗）
- 副文字：中文类型 · frequency（灰色小字）
- 右侧激励标签：`+N健康积分`（紫色）或 `健康权益：XXX`（绿色）
- 底部右侧：行动按钮（实色，颜色同左竖条色）

**taskType 颜色映射：**
| taskType | 边框色 | 按钮色 |
|---|---|---|
| MONITORING | red-400 | red-500 |
| LAB | blue-400 | blue-500 |
| FOLLOWUP | violet-400 | violet-500 |
| SCREENING | teal-400 | teal-500 |
| ASSESSMENT | amber-400 | amber-500 |
| EDUCATION | indigo-400 | indigo-500 |
| EXERCISE | emerald-400 | emerald-500 |

**已完成任务（压缩行，灰底）：**
- `✓` 绿色图标 + taskName（灰色）+ 激励（灰色，打勾）
- 不展示行动按钮

### 5.2 全部完成状态

```
🎉 全部完成！

本周成就
✓ 季度血压自测上报     +50健康积分
✓ 降压药依从性评估     健康权益：用药补贴¥20
✓ 年度心血管风险评估   健康权益：体检补贴¥100

本周共获得  [+80健康积分]  [+¥120健康权益]

下周预计任务
· 半年肾功能检测（检验检查）
· 综合慢病季度随访（随访复诊）
```

- 绿色渐变背景成就区
- 底部"下周预计任务"取下一批 pending 任务的前2条（taskName + 中文类型）

---

## 六、90天挑战独立卡片设计

位置：本周焦点卡片下方，独立 `<div>`

```
🔥 90天健康达标挑战                    第 N 天

每天完成至少1项健康任务即可达标

[██████░░░░░░░░░░░░░░░░]  N%

本月打卡
一  二  三  四  五  六  日
✓   ✓   ✓   ✓   ○   ○   ○
✓   ✓   ✓   ✓   ✓   ✓   ✓
...

再坚持 N 天 → 解锁「unlockLabel」
```

**月度打卡格：**
- 数据来源：`challengeData[persona].day`（已完成天数）
- 当月1日起，已完成=绿色实心圆，未来=空圆，今天=高亮橙圆
- 按自然周排列（周一到周日）

---

## 七、数据结构变更

### TaskData 接口（frontend/api.ts）

```typescript
// 修改前
export interface TaskData {
  id: number;
  personaKey: string;
  title: string;
  description: string;
  hgiBoost: number;       // ← 删除（虚构字段）
  priority: string;
  actionType: string;
  actionLabel: string;
  completed: boolean;
}

// 修改后
export interface TaskData {
  id: number;
  personaKey: string;
  title: string;
  description: string;
  taskType: string;        // ← 新增（MONITORING/LAB/FOLLOWUP 等）
  frequency: string;       // ← 新增（每天/每季度/每半年/每年）
  unlockPoints: number;    // ← 新增（替代 hgiBoost，0=无积分）
  unlockBenefit: string;   // ← 新增（权益文字，unlockPoints=0时显示）
  priority: string;
  actionType: string;
  actionLabel: string;
  completed: boolean;
}
```

### Mock 数据（li_main 示例）

li_main 是健康人群（HEALTHY_BASE 路径，L1），对应任务：
- 年度健康体检（SCREENING，每年，健康权益：体检补贴¥300）
- 健康积分打卡（EXERCISE，每天，+1健康积分/天）

---

## 八、不改动范围

- `familyReminders`（今日提醒）不动
- `challengeData` 数据结构不动，只新增打卡格 UI
- `taskType` 英文枚举值不改，只做 UI 层中文映射
- 其他 Tab（健康/保障/我的）不涉及
