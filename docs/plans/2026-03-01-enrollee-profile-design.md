# 参保人信息中心 设计文档 v1.0
> 管理端新模块 · 以人为主索引的运营指挥中心
> 日期：2026-03-01

---

## 一、背景与定位

整个 HGI 系统的底层逻辑是**以人为主索引**。现有管理端有 `PatientsPage`（HGI评分管理工具）和 `PatientDetailPage`（CRUD数据录入工具），但缺少面向运营人员的**个人健康保障档案命令中心**。

**参保人信息中心**是这个缺口的答案：一个把保险状态、健康旅程、财务结算、合规追溯全部打通的单一视图，让运营/医保/卫健管理人员对每个参保人的全貌一目了然。

---

## 二、架构决策

### 新增模块，不动现有页面

| 文件 | 定位 | 变化 |
|------|------|------|
| `EnrolleesPage.tsx` | 新列表页，主导航入口 | 新建 |
| `EnrolleeProfilePage.tsx` | 新档案大页面（6区块） | 新建 |
| `PatientsPage.tsx` | 降级：HGI评分管理工具 | 保留不动 |
| `PatientDetailPage.tsx` | 降级：CRUD数据录入工具 | 保留不动 |

### 侧边栏结构

```
★ 参保人信息中心（新建，置顶独立组）
  └ 参保人档案   → EnrolleesPage
─────────────────
  驾驶舱
  医疗服务中心
  长护服务中心
  ...（原有各组不动）
```

### 页面导航流

```
侧边栏「参保人档案」
  → EnrolleesPage（搜索/筛选/列表）
      → 点击行「查看档案」
          → EnrolleeProfilePage（个人档案页）
              → 「查看工单」→ med-workorders
              → 「申请长护」→ ltc-applications
```

---

## 三、并发开发拆分（3 个 Agent）

| Agent | 文件 | 核心任务 |
|-------|------|---------|
| Agent-infra | `api.ts`（新增类型+mock）<br>`App.tsx`（路由）<br>`Sidebar.tsx`（导航组） | 数据层 + 路由层 |
| Agent-list | `EnrolleesPage.tsx` | 列表页 |
| Agent-profile | `EnrolleeProfilePage.tsx` | 档案大页面（6区块） |

---

## 四、API 类型设计（全部 mock）

```typescript
// 列表行
interface EnrolleeListItem {
  personaKey: string;
  name: string;
  gender: string;
  age: number;
  insuranceType: string;          // '城镇居民医保' | '城镇职工医保'
  insuranceIdMasked: string;      // 脱敏参保号
  teamName: string;
  doctorName: string;
  tags: string[];                 // ['高血压', '糖尿病', '在管']
  isLtcEligible: boolean;
  hgiScore: number;
  hScore: number;
  pScore: number;
  riskLevel: 'R1' | 'R2' | 'R3' | 'R4';
  serviceStatus: '在管' | '暂停' | '已终止';
  lastActivityDate: string;
}

// 档案页顶部状态
interface EnrolleeStatusBar {
  paymentStatus: 'clearable' | 'pending' | 'blocked';    // 支付/清算
  serviceStatus: 'active' | 'suspended' | 'terminated';  // 服务
  traceStatus: 'pass' | 'warning' | 'fail';              // 追溯
  regulatoryAlertCount: number;                           // 监管预警数
  dataQuality: 'green' | 'yellow' | 'red';               // 数据充分度
}

// 个人主索引卡
interface EnrolleeCard {
  personaKey: string;
  name: string;
  gender: string;
  birthDate: string;
  idMasked: string;               // 证件号脱敏
  mpi: string;                    // MPI/one_id
  insuranceRegion: string;
  insuranceType: string;
  address: string;
  communityGrid: string;          // 社区/网格
  medicalCommunity: string;       // 医共体名称
  primaryClinic: string;          // 归属卫生院
  teamName: string;
  doctorName: string;
  tags: string[];
  riskLevel: string;
  isLtcEligible: boolean;
  dataQuality: 'green' | 'yellow' | 'red';
  missingDataCount: number;
  lastUpdatedAt: string;
}

// HGI 总览
interface EnrolleeHgiOverview {
  hgiScore: number;
  hScore: number;
  pScore: number;
  riskLevel: string;
  dataQuality: 'green' | 'yellow' | 'red';
  missingItems: number;
  trend: number[];                // 近4期分数，如 [75, 76, 79, 78]
  trendLabels: string[];          // 近4期日期标签
  topDrivers: Array<{
    rank: number;
    description: string;
    impact: number;               // 负数=扣分
  }>;
}

// 旅程事件（核心）
interface JourneyEvent {
  id: string;
  stageId: 1 | 2 | 3 | 4 | 5 | 6;
  stageName: string;
  eventDate: string;
  eventType:
    | 'archive'       // 建档
    | 'followup'      // 随访
    | 'referral'      // 转诊
    | 'admission'     // 入院
    | 'discharge'     // 出院
    | 'lab'           // 检验
    | 'exam'          // 影像/检查
    | 'medication'    // 用药（住院）
    | 'prescription'  // 处方流转
    | 'purchase'      // 购药
    | 'satisfaction'  // 满意度
    | 'settlement'    // 结算关联
    | 'offpath';      // 路径外（直接就诊，未按分级诊疗）
  summary: string;
  institution?: string;
  responsible?: string;
  hasEvidence: boolean;
  ruleAlert?: string;             // e.g. 'ABX-005命中'
  linkedSettlement?: string;      // e.g. 'SET-2026-991'
  icdCode?: string;
  catalogCode?: string;           // 三目录编码
  catalogName?: string;
  isOffPath?: boolean;            // 未按路径就诊标记
}

// 旅程阶段统计
interface JourneyStage {
  id: 1 | 2 | 3 | 4 | 5 | 6;
  name: string;                   // '基层首诊' | '随访' | '转诊' | '上级诊疗' | '回转购药' | '结算'
  eventCount: number;
  lastEventDate?: string;
  hasAlert: boolean;
}

// 任务
interface EnrolleeTask {
  id: string;
  priority: 'high' | 'medium' | 'low';
  title: string;
  deadline: string;
  owner: string;
  source: '规则' | '人工' | 'AI随访';
  stageId: 1 | 2 | 3 | 4 | 5 | 6;
  stageName: string;
  status: 'pending' | 'in_progress' | 'done';
}

// 预算摘要
interface BudgetSummary {
  annualBudget: number;
  prepaid: number;
  prepaidRate: number;            // e.g. 0.9
  performanceHold: number;
  actualCost: number;
  projectedBalance: number;
  deductionPoints: Array<{ reason: string; amount: number }>;
}

// 结算记录
interface SettlementRecord {
  settlementId: string;
  totalCost: number;
  insurancePaid: number;
  commercialPaid: number;
  selfPay: number;
  outOfPocket: number;
  status: 'ok' | 'reversed' | 'pending';
  createdAt: string;
  fundFlow: Array<{
    institution: string;
    amount: number;
  }>;
}

// 监管预警
interface RiskAlert {
  alertId: string;
  ruleCode: string;
  level: 'warning' | 'critical';
  description: string;
  onHold: boolean;
  slaDeadline: string;
  workOrderId?: string;
}

// 授权记录
interface AuthRecord {
  contractId: string;
  contractStatus: 'active' | 'suspended' | 'expired';
  servicePackage: string;
  faceAuthPassed: boolean;
  faceAuthDate: string;
  authorizations: Array<{
    type: '医保数据' | '药店记录' | '体征数据' | '家医服务';
    status: 'granted' | 'partial' | 'denied';
    note?: string;
  }>;
}

// 档案页完整数据
interface EnrolleeDetail {
  statusBar: EnrolleeStatusBar;
  card: EnrolleeCard;
  hgi: EnrolleeHgiOverview;
  journeyStages: JourneyStage[];
  journeyEvents: JourneyEvent[];
  tasks: EnrolleeTask[];
  budget: BudgetSummary;
  latestSettlement: SettlementRecord;
  riskAlerts: RiskAlert[];
  auth: AuthRecord;
}
```

---

## 五、EnrolleesPage 列表页设计

**搜索与筛选：**
- 搜索框：姓名 / 证件号 / 手机号
- 快速筛选：风险等级（R1-R4）| 险种 | 慢病标签 | 服务状态

**表格列（9列）：**
1. 姓名/性别/年龄
2. 险种·参保号（脱敏）
3. 归属团队·责任医生
4. 慢病标签 + 长护标记
5. HGI综合分
6. H分 / P分（进度条）
7. 风险等级（R1-R4色块）
8. 服务状态（在管/暂停/已终止）
9. 操作：[查看档案]

点击任意行 → EnrolleeProfilePage

---

## 六、EnrolleeProfilePage 档案页设计

### 布局

```
┌─────────────────────────────────────────────────────┐
│ 区块0：顶部固定状态条（sticky top-0）                  │
└─────────────────────────────────────────────────────┘
┌────────────────────────────┬────────────────────────┐
│  主内容区（左 70%）          │  右侧粘性栏（右 30%）   │
│  区块1：个人主索引卡          │  A. 预算摘要（sticky）  │
│  区块2：HGI 健康保障总览      │  B. 结算摘要（sticky）  │
│  区块3：健康医疗全旅程        │  C. 监管预警（sticky）  │
│  区块4：当前服务与任务        │                        │
│  区块5：保障与费用            │                        │
│  区块6：授权与签约            │                        │
└────────────────────────────┴────────────────────────┘
```

### 区块0：顶部固定状态条

5个状态芯片（颜色编码：绿=正常/橙=预警/红=阻断）：
- [支付/清算: 可清算 ✓] [服务: 在管 ●] [追溯: PASS ✓] [监管: ⚠预警1] [数据: 🟡黄灯]

操作按钮组：(创建任务) (发起转诊) (导出摘要) (查看工单) (← 返回列表)

### 区块1：个人主索引卡

字段：姓名/性别/年龄 | 证件号脱敏 | MPI/one_id | 参保地/险种 | 归属医共体/卫生院 | 团队/责任医生 | 标签pills | 身份一致性状态 | 数据更新时间

### 区块2：HGI 健康保障总览

- 4个数字卡：HGI综合 / H健康分 / P保障分 / R分层
- 数据充分度指示灯（绿/黄/红 + 缺N项）
- 趋势4期 sparkline（数字+小柱状图）
- Top3驱动因素列表（排名/描述/分数影响）
- [查看明细→] [口径说明→] 两个链接

### 区块3：健康医疗全旅程（核心设计）

**重要设计原则**：6个阶段是**理想路径模板**，参保人实际就医是随机的。

**Stepper = 分类过滤器**（非进度条）：
```
(1.基层首诊 ×N)──(2.随访 ×N)──(3.转诊 ×N)──(4.上级诊疗 ×N)──(5.购药 ×N)──(6.结算 ×N)
点击任一阶段节点 → 过滤时间线只显示该阶段事件
[全部事件] 按钮复原
```

**时间线 = 单一时间流，按真实日期倒序：**
每条事件字段：`日期` | `阶段标签chip` | `类型chip` | `内容摘要` | `机构` | `责任人` | `证据[▣]` | `关联操作`

**特殊标记：**
- `路径外⚠` chip：参保人绕过基层首诊直接去上级医院的事件，橙色标注
- `规则预警chip`：如「ABX-005命中」，红色，点击查看风控详情
- `→结算` 链接：跳转到区块5对应结算单

**事件类型筛选 Tab：**
[全部] [诊断] [检验] [影像] [治疗] [用药] [护理] [满意度] [结算关联]

**旅程底部：下一步建议**（只显示结论级，具体任务在区块4）

### 区块4：当前服务与任务

待办任务列表，按优先级排序（高/中/低）：
- 字段：优先级badge | 任务标题 | 截止日期 | 负责人 | 来源 | 归属阶段标签
- 行操作：[领取] [指派] [完成] [备注]
- 「归属阶段」标签点击 → 跳到区块3对应阶段

### 区块5：保障与费用

两列布局：
- 左：预算卡（年度预算/已预付/绩效保留/已发生/预计结余）
- 右：结算卡（最近结算单号/总费用/医保/商保/自付/自费/状态）

资金流行（可视化）：基层 ¥XX → 总院 ¥XX → 药店 ¥XX → 家医绩效 ¥XX

操作：[下载对账凭证] [查看历史结算▼]

### 区块6：授权与签约

- 合同编号/状态/服务包
- 认证方式 + 通过状态
- 授权矩阵（4项：医保/药店/体征/家医），部分授权显示原因
- 知情同意/隐私授权留痕链接

### 右侧粘性栏（280px，top: 60px sticky）

三个卡片（A预算摘要 / B结算摘要 / C监管预警），始终可见，不遮挡左侧滚动。

---

## 七、Mock 数据设计（默认 persona: li_mother）

选用 `li_mother`（王X英，65岁，高血压+糖尿病，有随访记录，有一次住院，近期回转购药）作为默认演示数据，覆盖旅程中的多种事件类型，包括一条「路径外」事件和一条监管预警。

---

*设计文档版本：v1.0 | 2026-03-01*
