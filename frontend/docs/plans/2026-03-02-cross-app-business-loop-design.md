# 三端业务闭环设计文档

**日期：** 2026-03-02
**作者：** 头脑风暴产出
**状态：** 已批准，待实现

---

## 背景

GRYBY 平台三端（参保人/医生/照护师）目前存在三个关键业务断点，导致流程割裂，无法形成完整的服务闭环：

1. **断点1**：照护师 P11 异常上报 → 医生端红任务（数据不互通）
2. **断点2**：医生随访计划/干预建议 → 照护师端按角色路由（指令无法传达）
3. **断点3**：患者 LTC 长护险申请 → 管理端受理 → 医生评估派单（流程断裂）

## 技术架构决策

**方案 C（已批准）：混合 localStorage + 预配置 Mock**

- 跨应用实时状态：`localStorage`（同域三端共享）
- 评估表单内容：代码内静态 mock（标准化数据）
- 无需后端 API 改动，纯前端 MVP 实现

---

## 断点1：P11异常上报 → 医生红任务

### 数据流

```
照护师P11填写异常 → 提交 → 写 localStorage['gryby_pending_incidents']
                                            ↓
                          医生端 App.tsx 启动时读取
                                            ↓
                          注入红任务到 taskList（自动清空 key）
```

### localStorage 数据结构

```typescript
// key: 'gryby_pending_incidents'
interface PendingIncident {
  id: string;           // uuid
  clientName: string;   // 客户姓名
  clientId: string;     // c1/c2/c3/c4
  orderId: string;      // o1/o2/o3/o4
  symptom: string;      // 异常症状描述
  severity: 'urgent' | 'warning';  // 紧急程度
  timestamp: string;    // ISO时间戳
  reportedBy: string;  // 照护师姓名
}
```

### 医生端注入任务格式

```typescript
{
  id: `incident_${Date.now()}`,
  taskLevel: 'red',
  title: `[异常上报] ${incident.clientName} - ${incident.symptom}`,
  patientName: incident.clientName,
  deadline: '1小时内',
  source: 'incident_report',
}
```

### 改动文件

- `caregiver/pages/P11_IncidentReport.tsx`：提交时写 localStorage
- `doctor/App.tsx`：启动时读取 + 注入任务

---

## 断点2：医生随访计划 → 照护师端角色路由

### 角色体系

| 角色 | 接收内容 | 不接收 |
|------|---------|--------|
| 护理员 | 翻身拍背/进食照护/口腔清洁等护理操作 | 用药建议 |
| 药师 | 用药建议、血压血糖监测、送药上门 | 调整用药方案（专科医生权限）|
| 健管师 | 无（由家医覆盖，不走照护师端） | — |

### 角色登录

- 照护师端登录页新增角色选择：`护理员` / `药师`
- 存入 `localStorage['gryby_caregiver_role']`

### localStorage 数据结构

```typescript
// key: 'gryby_doctor_instructions'
interface DoctorInstruction {
  patientName: string;
  residentId: string;
  draftPlan: string;
  suggestedActions: string[];  // 过滤后的，不含"调整用药方案"
  targetRole: '护理员' | '药师' | 'all';
  doctorName: string;
  timestamp: string;
}
```

### 角色路由关键词规则

```typescript
const PHARMACIST_ACTIONS = ['用药建议', '血压血糖监测', '送药上门'];
const NURSE_ACTIONS = ['翻身拍背', '进食照护', '口腔清洁', '安排家访'];
const EXCLUDED_ACTIONS = ['调整用药方案'];  // 专科权限，不推送

// 自动判断 targetRole
function resolveTargetRole(actions: string[]): '护理员' | '药师' | 'all' {
  const hasPharmacist = actions.some(a => PHARMACIST_ACTIONS.includes(a));
  const hasNurse = actions.some(a => NURSE_ACTIONS.includes(a));
  if (hasPharmacist && !hasNurse) return '药师';
  if (hasNurse && !hasPharmacist) return '护理员';
  return 'all';
}
```

### 照护师端呈现

- **P01今日页** 顶部新增「医生指令」通知条
- 条件：`gryby_caregiver_role` 与 `instruction.targetRole` 匹配（或 all）
- 点击展开：显示 draftPlan 全文 + suggestedActions chips（只读）
- 无需新页面

### 改动文件

- `caregiver/pages/P01_Today.tsx`：新增医生指令通知条
- `caregiver/pages/P_Login.tsx` 或 `caregiver/App.tsx`：角色选择 + 存 localStorage
- `doctor/pages/P4_TaskRedProcess.tsx`：「使用此方案」同时写 localStorage

---

## 断点3：患者LTC申请 → 管理端 → 医生评估

### 完整数据流

```
患者端申请入口（HealthTab/MyPolicies）
    ↓ 填写申请表（失能描述/基础疾病）
    ↓ 写 localStorage['gryby_ltc_application']

管理端「长护服务中心-申请单管理」
    ↓ 读取 localStorage，展示新申请
    ↓ 受理 → 选择派单医生（张建国/李文博）
    ↓ 确认派单 → 写 localStorage['gryby_ltc_assessment_task']

医生端 App.tsx 启动时读取
    ↓ 注入黄色任务：[长护评估] {申请人姓名}
    ↓ 医生进入 P_LtcAssessment 评估页面
    ↓ 按国家医保局标准评分表完成评估
    ↓ 提交 → 评估结论写回 localStorage
```

### 患者端申请表字段

```typescript
interface LtcApplication {
  id: string;
  applicantName: string;
  applicantAge: number;
  mainDisability: string;       // 主要失能描述
  underlyingDiseases: string[]; // 基础疾病列表
  selfCareCapacity: string;     // 自理能力自述
  applyDate: string;
  status: 'pending' | 'reviewing' | 'assessed';
}
```

### 国家医保局长护险评分表

**日常生活能力（ADL）** - 满分100分，每项0/5/10/15分：

| 序号 | 评估项目 | 评分选项 |
|------|---------|---------|
| 1 | 进食 | 15/10/5/0 |
| 2 | 修饰（洗脸/梳头/刷牙） | 5/0 |
| 3 | 洗澡 | 5/0 |
| 4 | 穿脱衣物 | 10/5/0 |
| 5 | 大便控制 | 10/5/0 |
| 6 | 小便控制 | 10/5/0 |
| 7 | 如厕 | 10/5/0 |
| 8 | 床椅转移 | 15/10/5/0 |
| 9 | 平地行走 | 15/10/5/0 |
| 10 | 上下楼梯 | 10/5/0 |

**认知能力** - 每项0-2分：

| 评估项目 | 说明 |
|---------|------|
| 时间/地点定向 | 知道今天日期、所在地点 |
| 近期记忆 | 记得刚发生的事 |
| 执行能力 | 能执行简单指令 |

**失能等级判定：**
- ADL ≥ 60分：无需长护（不符合）
- ADL 40-59分：轻度失能（一级护理）
- ADL 20-39分：中度失能（二级护理）
- ADL < 20分：重度失能（三级护理）

### 管理端改动

- 现有 `LtcApplicationsPage`（申请单管理）：新增读取 localStorage 申请 + 「受理」按钮
- 派单弹窗：选择医生（张建国 r1助理/李文博 r2助理）→ 确认派单
- 写 `localStorage['gryby_ltc_assessment_task']`

### 医生端新页面

- `doctor/pages/P_LtcAssessment.tsx`（新建）
- 包含：申请人基本信息 + ADL评分表单 + 认知评估 + 自动计算总分 + 等级判定 + 提交
- 导航入口：任务中心 `[长护评估]` 任务点击进入

### 改动文件

- `components/HealthTab.tsx` 或 `pages/MyPoliciesPage.tsx`：新增 LTC 申请入口
- `frontend/admin/pages/LtcApplicationsPage.tsx`（或现有申请页面）：读 localStorage + 派单
- `doctor/App.tsx`：读取评估任务 + 注入黄色任务
- `doctor/pages/P_LtcAssessment.tsx`：新建评估表单页
- `doctor/types.ts`：新增 PageId.LTC_ASSESSMENT

---

## 实现优先级

| 优先级 | 断点 | 原因 |
|--------|------|------|
| P0 | 断点1（P11→医生红任务） | 最简单，最高价值，2个文件 |
| P1 | 断点2（医生→照护师路由） | 3个文件，需要角色逻辑 |
| P2 | 断点3（LTC全流程） | 最复杂，涉及新页面+表单 |
