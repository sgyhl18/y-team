# 慢病随访管理·4端全流程演示打通 — Implementation Plan

> **目标**：以王大妈（li_mother，2型糖尿病+高血压，R2）为主线，实现从【参保人端随访问卷提交】到【管理端发现异常生成工单】到【医生端处置下发任务】到【参保人端执行】到【照护师端执行AI医生指令】的完整可演示闭环。

---

## 演示路径总览

```
王大妈（参保人端）
  → 首页今日任务 → 「综合慢病季度随访」→ FollowupTaskPage（填答"血糖高+有症状"）→ 提交
  → HealthTab → 健康管理 Tab → DiseasePathwayPage（COMBO_HTN_DM 复合路径，新增）
      ↓（后端保存随访答案，触发Care Gap）
管理端
  → MedChronicPage → 王大妈记录（新增）→ HbA1c=9.2未达标 + gapOverdueCount=2
  → 点击「生成随访工单」
      ↓ localStorage: gryby_followup_task（同时供管理端工单页 + 医生端任务中心消费）
  → MedWorkOrdersPage → 顶部出现王大妈「FOLLOWUP」工单 → 接单 → IN_PROGRESS
      ↓（同一 localStorage key）
医生端（张建国·杨浦区）
  → P2_TaskCenter → 顶部出现王大妈黄色随访任务
  → P3_TaskDetail → 任务详情 + AI摘要
  → P16_TaskYellowProcess
    Step1：沟通评估（勾选已联系居民/评估血糖控制）
    Step2：下发「血糖上报」任务给王大妈
      ↓ localStorage: gryby_metric_upload_task_li_mother
王大妈（参保人端）
  → 首页今日任务 → 「血糖上报」任务（新注入）→ BloodGlucosePage → 录入血糖值 → 提交
      ↓（血糖仍异常，医生升级红色）
医生端
  → P11_IndicatorTrends → 异常点 → P4_TaskRedProcess
    Step1：异常核实  Step2：AI起草干预方案  Step3：履约取证
    → 「使用此方案」写 gryby_doctor_instructions（taskRedProcess已有 ✅）
      ↓
照护师端（陈照护师）
  → P01_TodayTab → 显示 AI医生指令 banner（已有 ✅）
  → P06_ServiceControl → 执行服务项
    → P08_ServiceItemClinical → 血糖监测记录
    → P09_CheckOut → 双重签收
    → P10_OrderComplete → 完成

管理端（收尾）
  → MedMonitoringPage → 看到工单证据完整度提升
  → MedKpiStatsPage → Care Gap关闭率 KPI 更新
```

---

## 已有功能（零改动，直接可演示）

| 功能 | 所在文件 | 说明 |
|---|---|---|
| 参保人随访问卷 | `FollowupTaskPage.tsx` | 已有4道题，高风险答案触发"医生将优先处理" |
| 参保人血糖录入 | `BloodGlucosePage.tsx` | 完整页面 |
| 医生红色处置流程 | `P4_TaskRedProcess.tsx` | 写 `gryby_doctor_instructions` ✅ |
| 照护师 AI 医生指令 | `P01_TodayTab.tsx` | 读 `gryby_doctor_instructions` ✅ |
| 照护师服务执行流 | `P06~P10` | 完整上门→执行→签收流程 |
| 管理端异常监控 | `MedMonitoringPage.tsx` | 工单 SLA + 证据完整度告警 |
| 管理端 KPI 看板 | `MedKpiStatsPage.tsx` | 6维指标雷达图 |

---

## Task 1 — DiseasePathwayPage：王大妈 COMBO_HTN_DM 路径

**文件：** `frontend/components/subpages/DiseasePathwayPage.tsx`

**问题：** `MOCK_PATHWAY` 只有 li_father 的 HTN_G3 数据；`personaKey` prop 未用于选择不同 mock。

**修改：**

1. 新增 `MOCK_PATHWAY_LI_MOTHER` 常量（糖尿病+高血压复合路径 COMBO_HTN_DM）：

```typescript
const MOCK_PATHWAY_LI_MOTHER = {
  patientName: '王大妈',
  diseaseName: '2型糖尿病合并高血压综合管理路径',
  diseaseCode: 'COMBO_HTN_DM',
  tier: 'HIGH_RISK',
  tierName: '高危重点管理',
  enrolledDate: '2025-10-15',
  currentMilestoneId: 'MS_COMBO_02',
  currentStepId: 'COMBO_02_3',
  currentStepDeadline: '2026-03-25',
  daysRemaining: 16,
  progressPercent: 45,
  milestones: [
    {
      id: 'MS_COMBO_01',
      name: '入组评估与方案制定',
      status: 'COMPLETED',
      completedDate: '2025-11-10',
      reward: '+30积分',
      steps: [
        { id: 'COMBO_01_1', name: '完成慢病建档与基线评估', status: 'COMPLETED', completedDate: '2025-10-28', reward: '+10积分' },
        { id: 'COMBO_01_2', name: '制定个性化管理方案（血糖+血压双达标）', status: 'COMPLETED', completedDate: '2025-11-05', reward: '+10积分' },
        { id: 'COMBO_01_3', name: '签署家庭医生服务协议', status: 'COMPLETED', completedDate: '2025-11-10', reward: '+10积分' },
      ],
    },
    {
      id: 'MS_COMBO_02',
      name: '季度随访与指标达标',
      status: 'IN_PROGRESS',
      completedDate: null,
      reward: '+50积分',
      steps: [
        { id: 'COMBO_02_1', name: '完成季度随访问卷', status: 'COMPLETED', completedDate: '2026-01-18', reward: '+10积分' },
        { id: 'COMBO_02_2', name: 'HbA1c检测（目标<7.5%）', status: 'IN_PROGRESS', completedDate: null, reward: '+15积分' },
        { id: 'COMBO_02_3', name: '血压自测上报连续4周', status: 'IN_PROGRESS', completedDate: null, reward: '+15积分' },
        { id: 'COMBO_02_4', name: '用药依从性评估', status: 'UPCOMING', completedDate: null, reward: '+10积分' },
      ],
    },
    {
      id: 'MS_COMBO_03',
      name: '并发症筛查与干预',
      status: 'UPCOMING',
      completedDate: null,
      reward: '+80积分',
      steps: [
        { id: 'COMBO_03_1', name: '眼底检查（糖尿病视网膜病变筛查）', status: 'UPCOMING', completedDate: null, reward: '+20积分' },
        { id: 'COMBO_03_2', name: '尿微量白蛋白检测（肾病筛查）', status: 'UPCOMING', completedDate: null, reward: '+20积分' },
        { id: 'COMBO_03_3', name: '心血管风险评估（SCORE2）', status: 'UPCOMING', completedDate: null, reward: '+20积分' },
        { id: 'COMBO_03_4', name: '接受个性化健康宣教并完成自测题', status: 'UPCOMING', completedDate: null, reward: '+20积分' },
      ],
    },
  ],
  earnedBenefits: [
    { code: 'CHRONIC_MGMT_30D', name: '慢病管理30天连续奖励', value: '¥50购药券', icon: '💊' },
    { code: 'BP_CTRL_WEEK4', name: '血压连续达标4周', value: '免费测血糖试纸×50', icon: '🩸' },
  ],
  totalEarnedValue: 80,
  nextMilestoneReward: 50,
};
```

2. 在组件内按 personaKey 选择 mock：

```typescript
const baseData = personaKey === 'li_mother' ? MOCK_PATHWAY_LI_MOTHER : MOCK_PATHWAY;
```

**验证：** 参保人端切换到王大妈 → HealthTab → 健康管理 → 专病路径 → 显示「2型糖尿病合并高血压综合管理路径」，3个里程碑，第2个进行中。

---

## Task 2 — MedChronicPage：添加王大妈记录 + 生成随访工单写 localStorage

**文件：** `frontend/admin/pages/MedChronicPage.tsx`
**前置：** `frontend/admin/api.ts`（MOCK_MED_CHRONIC）

### Task 2a — admin/api.ts 追加王大妈记录

在 `MOCK_MED_CHRONIC` 数组**首位**插入：

```typescript
{
  residentId: 'RM001',
  residentName: '王大妈',
  gender: '女',
  age: 71,
  teamName: '杨浦区张建国家医团队',
  doctorName: '张建国',
  chronicTags: ['DM', 'HTN'],
  riskColor: 'RED',
  lastBpSbp: 152,
  lastBpDbp: 94,
  bpControlFlag: false,           // 血压未达标（目标<140/90）
  lastHba1c: 9.2,
  hba1cControlFlag: false,         // HbA1c未达标（目标<7.5%）
  gapDueCount: 1,
  gapOverdueCount: 2,              // 2个逾期Care Gap（季度随访+HbA1c检测）
  gapClosed30d: 0,
  contractStatus: 'ACTIVE',
  lostFollowupFlag: false,
},
```

### Task 2b — MedChronicPage：生成随访工单写 localStorage

找到 `handleGenerateWorkOrder` 函数，在 showToast 后追加：

```typescript
const handleGenerateWorkOrder = (p: MedChronicPatient) => {
  showToast(`已为「${p.residentName}」生成随访工单`);
  // 写 localStorage，供 MedWorkOrdersPage（管理端内部）和医生端任务中心（doctor App）消费
  try {
    const task = {
      id: `WO-FU-${Date.now()}`,
      residentId: p.residentId,
      residentName: p.residentName,
      residentAge: p.age,
      chronicTags: p.chronicTags,
      lastHba1c: p.lastHba1c,
      lastBpSbp: p.lastBpSbp,
      lastBpDbp: p.lastBpDbp,
      assignedDoctor: p.doctorName,
      teamName: p.teamName,
      gapOverdueCount: p.gapOverdueCount,
      createdAt: new Date().toISOString(),
      // 与 personaKey 映射（用于医生端下发任务时找到参保人）
      personaKey: p.residentId === 'RM001' ? 'li_mother' : '',
    };
    localStorage.setItem('gryby_followup_task', JSON.stringify(task));
  } catch {}
};
```

**同样修改批量生成 `handleBatchWorkOrder`**：如果 selected 中包含 RM001，也写一条王大妈的 gryby_followup_task。

**注意：** `gryby_followup_task` 被 MedWorkOrdersPage（管理端）和医生端 App.tsx 同时读取，**不要在读取时 removeItem**，两端都消费完才删（或者各自读取后标记为已消费）。简单处理：都读取但不删除，演示结束手动清除。

---

## Task 3 — MedWorkOrdersPage：读取 gryby_followup_task 注入工单

**文件：** `frontend/admin/pages/MedWorkOrdersPage.tsx`

在组件 `useEffect([], [])` 中添加：

```typescript
useEffect(() => {
  try {
    const raw = localStorage.getItem('gryby_followup_task');
    if (!raw) return;
    const ft = JSON.parse(raw);
    const newWO: MedWorkOrderItem = {
      woId: ft.id,
      woType: 'FOLLOWUP',
      residentName: ft.residentName,
      residentId: ft.residentId,
      teamName: ft.teamName,
      doctorName: ft.assignedDoctor,
      priority: 'URGENT',
      windowFrom: new Date().toISOString().substring(0, 10),
      windowTo: new Date(Date.now() + 7 * 86400000).toISOString().substring(0, 10),
      status: 'PENDING_ACCEPT',
      evidenceComplete: 0,
      careGapId: `GAP-${ft.residentId}-DM`,
      createdAt: ft.createdAt,
      source: 'AI_AGENTIC',
    };
    setOrders(prev => {
      if (prev.some(o => o.woId === ft.id)) return prev;
      return [newWO, ...prev];
    });
  } catch {}
}, []);
```

**效果：** 管理员在 MedChronicPage 点击「生成随访工单」后，切换到医疗工单页，顶部自动出现王大妈的 URGENT FOLLOWUP 工单，可进行接单 → IN_PROGRESS → 提交质控的完整状态推进演示。

---

## Task 4 — 医生端 App.tsx：读取 gryby_followup_task 注入黄色任务

**文件：** `frontend/doctor/App.tsx`

在现有读取 `gryby_ltc_assessment_task` 的 useEffect 中，追加读取 `gryby_followup_task`：

```typescript
// 读取慢病随访工单（管理端 MedChronicPage 生成随访工单时写入）
try {
  const fuRaw = localStorage.getItem('gryby_followup_task');
  if (fuRaw) {
    const ft = JSON.parse(fuRaw);
    const newFollowupTask: Task = {
      id: ft.id,
      residentId: ft.residentId === 'RM001' ? 'li_mother' : ft.residentId,
      taskNo: `FU-${ft.id.slice(-6)}`,
      type: '黄' as const,
      title: `[慢病随访] ${ft.residentName} — ${ft.chronicTags?.join('+') ?? '慢病'}季度随访`,
      reason: `HbA1c ${ft.lastHba1c}%（未达标），${ft.gapOverdueCount}个Care Gap逾期，需电话随访评估`,
      deadline: '48小时内',
      status: '待处理' as const,
      triggerSource: 'CAREGAP_FOLLOWUP',
      createdAt: ft.createdAt,
    };
    setTasks(prev => {
      if (prev.some(t => t.id === ft.id)) return prev;
      return [newFollowupTask, ...prev];
    });
  }
} catch {}
```

**效果：** 管理端点击「生成随访工单」后，切换到医生端，P2_TaskCenter 顶部出现「[慢病随访] 王大妈 — DM+HTN 季度随访」黄色任务。

---

## Task 5 — 医生端 P16：下发血糖上报时写 gryby_metric_upload_task

**文件：** `frontend/doctor/pages/P16_TaskYellowProcess.tsx`

**问题：** 当前 `dispatchMetricUpload` 成功后只显示 modal，不写 localStorage，参保人端感知不到。

**修改：** 在 `.finally()` 中追加：

```typescript
.finally(() => {
  setIsSubmitting(false);
  setShowDispatchSuccess(true);
  // 写 localStorage，参保人端注入「血糖上报」今日任务
  // personaKey 从 gryby_followup_task 中读取（或根据 taskId 推断）
  try {
    const fuRaw = localStorage.getItem('gryby_followup_task');
    const personaKey = fuRaw ? (JSON.parse(fuRaw).personaKey || 'li_mother') : 'li_mother';
    localStorage.setItem(
      `gryby_metric_upload_task_${personaKey}`,
      JSON.stringify({
        taskId: `MU-${Date.now()}`,
        metricType: 'blood_glucose',
        instruction: '血糖水平持续偏高，请尽快上报空腹血糖和餐后2小时血糖数值',
        deadline: new Date(Date.now() + 48 * 3600000).toISOString(),
        dispatchedBy: '张建国',
        dispatchedAt: new Date().toISOString(),
      })
    );
  } catch {}
});
```

---

## Task 6 — OverviewTabV2：读取 gryby_metric_upload_task 注入今日任务

**文件：** `frontend/components/OverviewTabV2.tsx`

在现有 `finally` 块（已有长护险照护计划书注入逻辑）中，追加：

```typescript
// 注入医生下发的指标上报任务
try {
  const muRaw = localStorage.getItem(`gryby_metric_upload_task_${persona}`);
  const muDone = localStorage.getItem(`gryby_metric_upload_done_${persona}`);
  if (muRaw && !muDone) {
    const mu = JSON.parse(muRaw);
    const muTask: TaskData = {
      id: 99902,
      personaKey: persona,
      title: mu.metricType === 'blood_glucose' ? '血糖数据上报（医生要求）' : '指标数据上报',
      description: mu.instruction,
      taskType: 'MONITORING',
      priority: 'high',
      completed: false,
      frequency: '待上报',
      unlockPoints: 20,
      unlockBenefit: mu.dispatchedBy ? `${mu.dispatchedBy}医生要求48小时内完成` : '上报后医生将评估',
      actionLabel: '立即上报',
      actionType: mu.metricType === 'blood_glucose' ? 'blood_glucose' : 'blood_pressure',
    };
    setApiTasks(prev => prev ? [muTask, ...prev.filter(t => t.id !== 99902)] : [muTask]);
  }
} catch {}
```

**对应：** 参保人端在 BloodGlucosePage 完成录入后，可选择写入 `gryby_metric_upload_done_{persona}` 使任务消失（可选，不影响演示核心流程）。

---

## Task 7 — P16 数据修正（演示质量提升，可选）

**文件：** `frontend/doctor/pages/P16_TaskYellowProcess.tsx`

当前 `dispatchMetricUpload` 硬编码 `metricType: 'blood_pressure'`。对于王大妈（糖尿病+高血压），应改为血糖上报：

```typescript
// 根据 gryby_followup_task 中的 chronicTags 动态决定 metricType
const fuRaw = localStorage.getItem('gryby_followup_task');
const chronicTags = fuRaw ? (JSON.parse(fuRaw).chronicTags ?? []) : [];
const metricType = chronicTags.includes('DM') ? 'blood_glucose' : 'blood_pressure';
const instruction = chronicTags.includes('DM')
  ? '请在48小时内上传空腹血糖和餐后2小时血糖数据'
  : '请在48小时内上传血压数据';
```

---

## 改动文件清单

| 文件 | 改动内容 | 风险 |
|---|---|---|
| `frontend/components/subpages/DiseasePathwayPage.tsx` | 添加 MOCK_PATHWAY_LI_MOTHER + 按 personaKey 分支 | 低 |
| `frontend/admin/api.ts` | MOCK_MED_CHRONIC 首位插入王大妈记录 | 低 |
| `frontend/admin/pages/MedChronicPage.tsx` | handleGenerateWorkOrder 写 gryby_followup_task | 低 |
| `frontend/admin/pages/MedWorkOrdersPage.tsx` | useEffect 读 gryby_followup_task 注入工单 | 低 |
| `frontend/doctor/App.tsx` | useEffect 追加读 gryby_followup_task 注入黄色任务 | 低 |
| `frontend/doctor/pages/P16_TaskYellowProcess.tsx` | finally 写 gryby_metric_upload_task_{personaKey} | 低 |
| `frontend/components/OverviewTabV2.tsx` | finally 追加读 gryby_metric_upload_task 注入任务 | 低 |

---

## localStorage 数据流图（慢病随访链路）

```
MedChronicPage（管理端）
  写 gryby_followup_task
    ├── MedWorkOrdersPage（管理端）读 → 注入 FOLLOWUP 工单
    └── doctor/App.tsx（医生端）读 → 注入黄色随访任务（via extraTasks → P2_TaskCenter）

P16_TaskYellowProcess（医生端）
  写 gryby_metric_upload_task_{personaKey}
    └── OverviewTabV2（参保人端）读 → 注入「血糖上报」今日任务

P4_TaskRedProcess（医生端）
  写 gryby_doctor_instructions（已有 ✅）
    └── P01_TodayTab（照护师端）读 → 显示 AI 医生指令（已有 ✅）
```

---

## 联调验证路径（按顺序测试）

1. **王大妈端**：切换 persona → 今日任务 → 点击「综合慢病季度随访」→ FollowupTaskPage → 填答血糖高+胸闷 → 提交 → 看到「医生将优先处理」提示
2. **王大妈端**：HealthTab → 健康管理 Tab → 专病管理 → 看到「糖尿病+高血压复合路径」3个里程碑
3. **管理端**：慢病名册 → 王大妈行（红色，HbA1c=9.2，2个逾期Gap）→ 抽屉「生成随访工单」→ 确认写入 localStorage
4. **管理端**：医疗工单 → 顶部出现王大妈 URGENT FOLLOWUP 工单 → 接单 → IN_PROGRESS → 推进状态
5. **医生端**：刷新 → P2_TaskCenter → 顶部「[慢病随访] 王大妈 — DM+HTN」黄色任务 → P3 详情 → P16 处置
6. **医生端**：P16 Step2 → 下发血糖上报 → 确认 localStorage 有 `gryby_metric_upload_task_li_mother`
7. **王大妈端**：首页刷新 → 今日任务有「血糖数据上报（医生要求）」→ 点击 → BloodGlucosePage → 录入
8. **医生端**：P11 指标趋势 → 看到血糖异常 → P4 红色流程 → AI起草方案 → 写 gryby_doctor_instructions
9. **照护师端**：P01 今日工作台 → 显示 AI 医生指令 banner（王大妈/血糖管理方案）
10. **照护师端**：P06 → P08（血糖监测）→ P09 签收 → P10 完成
11. **管理端**：MedMonitoringPage → 查看工单履约情况 → MedKpiStatsPage → Care Gap关闭率变化

---

## 待确认事项

1. **P16 的 patientKey**：当前 `dispatchMetricUpload` 调用中 `patientKey: ''`（空字符串），Task 5 通过读 `gryby_followup_task` 推断 personaKey，需确认 P16 组件在接收到来自 `extraTasks` 注入的随访任务时，是否能拿到足够的上下文（taskId → residentId → personaKey 映射）。
2. **照护师端登录角色**：P01 读取 `gryby_caregiver_role`，默认 `'护理员'`；P4 写入时 `targetRole` 应设为 `'护理员'` 或 `'all'` 才能在照护师端显示。P4 的现有逻辑用 `resolveTargetRole()` 推断——需确认这一函数对慢病干预方案的输出值。
