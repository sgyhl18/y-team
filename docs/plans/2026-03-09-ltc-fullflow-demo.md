# 长护险全流程演示打通 — Implementation Plan

> 目标：实现王大妈从【我的】TAB申请长护险，到管理端受理派单，到张建国医生上门评估，到管理端审核生成照护计划，到王大妈在今日任务中确认计划书的完整可演示闭环。

---

## 演示流程目标

```
王大妈（参保人端）
  → 【我的】TAB → 长护险申请页 → 提交申请
      ↓ localStorage: gryby_ltc_application（写入王大妈信息）
管理端
  → 申请单管理 → 看到王大妈的新申请横幅 → 受理 → 派单给张建国
      ↓ localStorage: gryby_ltc_assessment_task（写入任务）
医生端（张建国·杨浦区）
  → 首页任务队列 → 看到 [长护评估] 王大妈 任务
  → 居民列表 → 长护评估 Tab → 看到王大妈
  → 点击任务 → 上门评估页 → GPS打卡 → 拍照 → ADL量表 → 提交
      ↓ localStorage: gryby_ltc_assessment_result（写入评估结果）
管理端
  → 评估管理 → 看到王大妈已完成待审 → 审核质控通过
      ↓ localStorage: gryby_ltc_care_plan_draft（写入王大妈评估数据）
  → 护理计划 → 看到王大妈草稿 → 发布 → 建立执行团队 → 预览计划书 → 发送
      ↓ localStorage: gryby_ltc_plan_confirmed_li_mother（写入）
王大妈（参保人端）
  → 首页今日健康任务 → 看到「照护计划书待确认」任务 → 点击 → 查看 → 签署确认
```

---

## Task 1 — 参保人端：LtcApplyPage 提交时写 localStorage

**文件：** `frontend/components/subpages/LtcApplyPage.tsx`

**问题：** `submitWorkOrder` 只走后端，管理端读不到。

**修改：** 在 `submitWorkOrder` 成功返回后，额外写 `gryby_ltc_application`。

找到提交成功的回调处（`submitWorkOrder` 的 `.then()` 或成功后的代码），在其中追加：

```typescript
// 提交长护险申请后写 localStorage，供管理端感知
try {
  const appPayload = {
    applicantName: persona === 'li_mother' ? '王大妈' : persona,
    applicantAge: persona === 'li_mother' ? 71 : 0,
    mainDisability: persona === 'li_mother'
      ? '2型糖尿病合并高血压，日常生活自理能力下降，需长护险评估'
      : '申请人自述日常生活自理能力下降',
    underlyingDiseases: persona === 'li_mother'
      ? ['2型糖尿病', '高血压']
      : [],
    applyDate: new Date().toISOString(),
    status: 'pending',
    personaKey: persona,
  };
  localStorage.setItem('gryby_ltc_application', JSON.stringify(appPayload));
} catch {}
```

**注意：** `LtcApplyPage` 接收 `persona` prop 来自父组件，确认该 prop 可用（应该是从 App 传下来的 personaKey）。

**验证：** 王大妈端提交后，用浏览器 DevTools 确认 `gryby_ltc_application` 已写入。

---

## Task 2 — 医生端：添加王大妈到居民列表 + 修正张建国机构为杨浦区

### Task 2a — FALLBACK_RESIDENTS 加入王大妈

**文件：** `frontend/doctor/pages/P5_ResidentList.tsx`

在 `FALLBACK_RESIDENTS` 数组里追加：

```typescript
{
  id: 'li_mother',
  name: '王大妈',
  gender: '女',
  age: 71,
  risk: '黄',
  tags: ['糖尿病', '高血压'],
  bg: '9.1',
  bp: '148/92',
  cost: '¥1.1w',
  annualCost: 11000,
  lastFollowup: '2026-01-15',
  hasAbnormal7d: false
},
```

**效果：** 派单后「长护评估」Tab 里能匹配到王大妈，行内显示「长护评估待上门」紫色标签。

### Task 2b — 修正医生机构名称（安化县 → 杨浦区）

**文件：** `frontend/doctor/pages/P8_MeHome.tsx`

找到：
```
安化县XX卫生院｜家庭医生团队
```
改为：
```
杨浦区XX社区卫生服务中心｜家庭医生团队
```

**文件：** `frontend/doctor/pages/P22_TeamPanel.tsx`

将所有 `institution: '安化县XX卫生院'` 改为 `institution: '杨浦区XX社区卫生服务中心'`（共3处）。

---

## Task 3 — 管理端评估：添加王大妈评估记录的动态注入

**文件：** `frontend/admin/pages/LtcAssessmentPage.tsx`

**现状：** 管理端评估页从 `gryby_ltc_assessment_result` 读取医生提交的结果，更新已有任务状态为「已完成待审」。

**问题：** 如果任务是通过 `gryby_ltc_assessment_task`（王大妈）动态派的，`MOCK_TASKS` 里没有对应记录，所以医生提交结果后管理端找不到匹配的任务来更新。

**修改：** 在读取 `gryby_ltc_assessment_result` 的 useEffect 里，如果找不到匹配 `id` 的任务，则将王大妈的任务**动态插入** `tasks` 列表顶部（状态为「已完成待审」）：

```typescript
// 在 gryby_ltc_assessment_result 读取逻辑中
setTasks(prev => {
  const exists = prev.find(t => t.id === result.taskId);
  if (exists) {
    return prev.map(t => t.id === result.taskId
      ? { ...t, status: '已完成待审', assessmentResult: result }
      : t
    );
  }
  // 没有匹配的任务（动态派单场景），插入新任务
  const newTask = {
    id: result.taskId,
    applicantName: result.applicantName,
    // ... 从 result 中还原任务字段
    status: '已完成待审',
    qcStatus: 'pending',
    assessmentResult: result,
    // 从 result 中读 adlTotal, cogTotal 等评估数据
  };
  return [newTask, ...prev];
});
```

**前提：** 需要确认 `gryby_ltc_assessment_result` 里包含 `taskId` 和 `applicantName`（查看 P_LtcAssessment 的提交逻辑）。

---

## Task 4 — 参保人端：今日健康任务里增加「照护计划书待确认」

### Task 4a — frontend/api.ts：新增 localStorage 读取逻辑

**文件：** `frontend/api.ts`

在 `getOverview(key)` 函数的 mock fallback 或后端返回后的合并阶段，添加：读取 `gryby_ltc_plan_confirmed_{key}` 这个 localStorage key，若存在则在返回的 tasks 数组里注入一条：

```typescript
// 在 getOverview 或前端组件内注入
{
  id: 99901,
  title: '照护计划书待确认',
  taskType: 'ASSESSMENT',
  priority: 'high',
  completed: false,
  frequency: '待签署',
  unlockPoints: 50,
  unlockBenefit: '签署后即开始享受长护险服务',
  actionLabel: '查看并签署',
  actionType: 'care_confirm',    // OverviewTabV2 已有这个 actionType 的处理逻辑
}
```

**注意：** `actionType: 'care_confirm'` 在 OverviewTabV2 里已有处理分支，需要确认跳转目标是什么页面（应跳转到一个计划书预览+签署页）。

### Task 4b — OverviewTabV2：注入长护计划确认任务

由于 `getOverview` 后端不会返回这条任务（后端没有这数据），需要在前端组件层注入：

**文件：** `frontend/components/OverviewTabV2.tsx`

在 `useEffect` 里，getOverview 成功/失败后，额外检查 localStorage：

```typescript
// 在 getOverview 的 .then/.catch 之后
try {
  const ltcSent = localStorage.getItem(`gryby_ltc_plan_sent_${persona}`);
  const ltcConfirmed = localStorage.getItem(`gryby_ltc_plan_confirmed_${persona}`);
  if (ltcSent && !ltcConfirmed) {
    const ltcTask: TaskData = {
      id: 99901,
      title: '照护计划书待确认',
      taskType: 'ASSESSMENT',
      priority: 'high',
      completed: false,
      frequency: '待签署',
      unlockPoints: 50,
      unlockBenefit: '签署后开始享受长护险服务',
      actionLabel: '查看并签署',
      actionType: 'care_confirm',
    };
    setApiTasks(prev => prev ? [ltcTask, ...prev] : [ltcTask]);
  }
} catch {}
```

**对应：** 管理端 `LtcCarePlansPage` 发送计划书时（`onSend` 回调），除了现有的 toast，额外写：
```typescript
localStorage.setItem(`gryby_ltc_plan_sent_${targetPersonaKey}`, JSON.stringify({ sentAt: new Date().toISOString() }));
```

**问题：** `LtcCarePlansPage` 目前不知道 client 对应的 `personaKey`（只有 `clientId` 如 `TASK-2024-0219`）。需要在 `Client` interface 里加 `personaKey?: string` 字段，并在 `gryby_ltc_care_plan_draft` 写入时包含 `personaKey: 'li_mother'`，从而在计划书发送时能找到对应参保人。

### Task 4c — 参保人端：care_confirm 跳转目标页面

**文件：** `frontend/components/OverviewTabV2.tsx`（或新建页面）

`actionType: 'care_confirm'` 目前跳转到什么？需要确认，如果没有目标页面则需要新建一个简单的 `LtcPlanConfirmPage`：
- 显示照护计划书摘要（从 localStorage 读计划数据）
- 一个「我已阅读，同意签署」按钮
- 点击后写 `gryby_ltc_plan_confirmed_li_mother`，任务消失，显示「已签署」状态

---

## Task 5 — 数据链路补全：gryby_ltc_care_plan_draft 加入 personaKey

**文件：** `frontend/admin/pages/LtcAssessmentPage.tsx`

在写入 `gryby_ltc_care_plan_draft` 的 `doApprove` 逻辑中，追加 `personaKey` 字段：

目前 `MOCK_TASKS` 里每个任务没有 personaKey。需要：
1. 在 MOCK_TASKS 的王大妈任务（动态注入的）里包含 personaKey
2. 或者在 `gryby_ltc_assessment_result` 中由医生端提交时附带 personaKey

最简方案：在 `gryby_ltc_assessment_task` 里（管理端派单时写入）加入 `personaKey: 'li_mother'`，然后沿链路向后传递：assessment_task → assessment_result → care_plan_draft → plan_sent。

**修改 doDispatch（LtcApplicationsPage）：**

```typescript
const taskPayload = {
  ...现有字段,
  personaKey: localApplication?.personaKey ?? '',   // 从 gryby_ltc_application 透传
};
```

这需要 `gryby_ltc_application` 里包含 `personaKey`（Task 1 已加）。

---

## Task 6 — 联调验证

**演示路径（按顺序测试）：**

1. **王大妈端**：切换 persona → 我的 Tab → 长护险申请 → 提交 → 确认 localStorage 有 `gryby_ltc_application`
2. **管理端**：申请单管理 → 看到王大妈紫色横幅 → 受理+派单给张建国 → 确认 localStorage 有 `gryby_ltc_assessment_task`
3. **医生端**：刷新/重新打开 → 任务中心有「[长护评估] 王大妈」→ 居民列表「长护评估」Tab 看到王大妈 → 点击任务 → 完成评估量表 → 提交 → 确认 localStorage 有 `gryby_ltc_assessment_result`
4. **管理端**：评估管理 → 王大妈出现在「已完成待审」→ 质控通过 → 确认 localStorage 有 `gryby_ltc_care_plan_draft`，含 `personaKey: 'li_mother'`
5. **管理端**：护理计划 → 王大妈草稿出现 → 发布 → 建立团队 → 预览计划书 → 发送 → 确认 localStorage 有 `gryby_ltc_plan_sent_li_mother`
6. **王大妈端**：首页刷新 → 今日健康任务顶部有「照护计划书待确认」高优先级任务 → 点击 → 查看 → 签署 → 任务消失

---

## 改动文件清单

| 文件 | 改动内容 | 风险 |
|---|---|---|
| `frontend/components/subpages/LtcApplyPage.tsx` | 提交时写 localStorage | 低 |
| `frontend/doctor/pages/P5_ResidentList.tsx` | FALLBACK_RESIDENTS 加王大妈 | 低 |
| `frontend/doctor/pages/P8_MeHome.tsx` | 安化县 → 杨浦区 | 低 |
| `frontend/doctor/pages/P22_TeamPanel.tsx` | 安化县 → 杨浦区（3处） | 低 |
| `frontend/admin/pages/LtcAssessmentPage.tsx` | 动态注入王大妈任务 + personaKey 传递 | 中 |
| `frontend/admin/pages/LtcApplicationsPage.tsx` | doDispatch 透传 personaKey | 低 |
| `frontend/admin/pages/LtcCarePlansPage.tsx` | onSend 时写 gryby_ltc_plan_sent_{personaKey} | 低 |
| `frontend/components/OverviewTabV2.tsx` | 注入长护计划确认任务 | 中 |
| 新建 `frontend/components/subpages/LtcPlanConfirmPage.tsx` | 计划书签署页 | 低（新建，不影响其他） |

---

## 待确认事项

1. **care_confirm actionType** 在 OverviewTabV2 当前跳转到哪里？是否已有处理？（需查代码确认再决定是改还是新建页面）
2. **LtcPlanConfirmPage 设计**：需要展示哪些信息？只显示摘要+签署，还是完整计划书？
3. **Task 3 的 assessment_result 数据结构**：P_LtcAssessment 提交时写的字段中有没有 `taskId` 和 `applicantName`？（可能需要微调）
