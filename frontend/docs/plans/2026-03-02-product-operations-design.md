# 产品运营管理 设计文档

**日期：** 2026-03-02
**状态：** 已批准，待实现
**方案：** A — 观察型仪表盘，两页结构，全 Mock 数据 + 真实 API 接口预留

---

## 背景

管理端「项目产品配置」模块已有：保险产品库、触达规则、人群标签库，但缺少对商业保险产品的 **精准触达→转化→理赔控费** 全链路量化分析工具。本次新增两个页面：

1. **产品运营漏斗**（`product-operations`）：从曝光到转化的三级漏斗 + 来源归因 + 人群标签交叉 + 收入统计
2. **健康任务价值分析**（`task-value-analysis`）：任务完成度与续保升级的相关性 + 任务完成对与理赔率下降的控费量化 + 激励分配计算器

---

## 整体架构

```
frontend/admin/pages/
  ProductOperationsPage.tsx   ← 新建（产品运营漏斗）
  TaskValueAnalysisPage.tsx   ← 新建（健康任务价值分析）

frontend/admin/api.ts          ← 新增接口类型 + 函数（全 Mock fallback）
frontend/admin/App.tsx         ← 新增 'product-operations' | 'task-value-analysis' 到 AdminPage
frontend/admin/components/Layout.tsx ← 侧边栏「项目产品配置」组增加两个 nav 项
```

---

## 页面 1：产品运营漏斗（ProductOperationsPage）

### 入口
侧边栏 → 项目产品配置 → **产品运营管理**（key: `product-operations`）

### 全局筛选器（页头工具栏）
- 时间范围：近7天 / 近30天 / 近90天 / 自定义
- 产品：全部 / 百万医疗险 / 惠民保 / 新团险 / 传统企补
- 渠道（来源）：全部 / 任务达成 / AI助手推荐 / 直接访问 / 消息推送

### 区块 1：三级漏斗主视图

```
曝光UV  →  行为UV  →  转化UV  →  续保UV
12,480     6,240        748        312
           50.0%↓       12.0%↓     41.7%↑
```

- 每个节点：大数字 + 环比箭头（↑绿/↓红）
- 每条转化率：若低于基准线（可配置）自动标红 + ⚠ 断点提示
- 点击任一节点 → 右侧抽屉：该阶段人群明细列表

### 区块 2：4维指标卡（2×2 栅格）

| 卡片 | 核心指标 | 次要指标 |
|------|---------|---------|
| 曝光数据 | 评估页 PV / 推荐产品曝光 UV | DAU、新访客占比 |
| 行为数据 | 产品点击率 / 咨询加V率 | 详情页平均停留时长 |
| 转化数据 | 投保成功率 / 服务包购买率 | 当期保费收入 / 服务收入 |
| 续保升级 | 续保率 / 产品升级率 | 次年平均保费变化 |

每卡包含：7日 Sparkline 迷你折线图 + 同期对比 ±%。

### 区块 3：来源归因（Stacked Bar）

X 轴：各来源渠道（任务达成 / AI助手推荐 / 直接访问 / 消息推送）
Y 轴：UV 数量
双层堆叠：曝光UV（浅色）/ 转化UV（深色）
每柱顶：标注转化率

### 区块 4：收入统计（双轴折线图）

- 左 Y 轴：保费收入（万元）
- 右 Y 轴：服务收入（万元）
- X 轴：按月（最近 6 个月）

### 区块 5：人群标签转化热力矩阵

行 = 人群标签（高风险R3 / HTN慢病 / DM慢病 / 老年65+ / 职工参保 / 居民参保 / 低收入保障）
列 = 保险产品
格 = 该标签人群对该产品的转化率（颜色深浅：白→浅蓝→深蓝）
悬停 tooltip：转化率% + 样本量 + 环比变化

### 侧拉抽屉（所有区块通用）

点击任何数字/柱/格 → 右侧 360px 抽屉：
- 标题：说明当前筛选条件
- 表格：居民姓名 / 人群标签 / HGI分 / 当前保险状态 / 最后操作行为 / 操作时间
- 只读，不提供操作

---

## 页面 2：健康任务价值分析（TaskValueAnalysisPage）

### 入口
侧边栏 → 项目产品配置 → **健康任务价值分析**（key: `task-value-analysis`）

### 全局筛选器
- 人群分组：全体 / HTN慢病组 / DM慢病组 / 高风险R3组 / 老年65+组
- 任务类别：全部 / 血压/血糖监测 / 用药依从性 / 随访完成 / 生活方式干预
- 时间窗口：最近1年 / 最近2年

### 区块 6：任务完成度 × 续保/升级转化

**散点图：**
- X 轴：个人任务完成率（0%–100%）
- Y 轴：次年产品升级转化率（0%–100%）
- 圆圈大小：该完成率段位的人群规模
- 分色：按人群标签（HTN=玫红 / DM=天蓝 / COMBO=紫色）
- 趋势线：线性拟合（展示相关性 R²）

**洞察文字**（自动生成）：
> 「任务完成率 ≥ 80% 的参保人，次年升级转化率为 34.2%，是完成率 <40% 人群的 2.7 倍（12.6%）」

### 区块 7：同类人群 × 健康任务完成对 × 理赔率下降

#### 7a. 任务完成对比分析（分组柱状图）

每行 = 一种健康任务，每组 = 完成组 vs 未完成组：

| 健康任务 | 完成组理赔率 | 未完成组理赔率 | 降幅 |
|---------|------------|--------------|------|
| 血压随访 ×4/季 | 8.2% | 14.7% | △6.5% ⭐ |
| 用药依从性评估 | 12.1% | 19.3% | △7.2% ⭐⭐ |
| HbA1c 季度检测 | 10.4% | 16.8% | △6.4% ⭐ |
| 足部检查年度 | 9.3% | 13.2% | △3.9% |

降幅 ≥ 5% 自动标星 + 绿色高亮

#### 7b. 价值量化计算器（联动 7a 选中任务）

```
选中任务：用药依从性评估
同类人群基准理赔费用：¥3,200 / 人 / 年
任务完成组理赔节省：   △¥230 / 人 / 年（降幅 7.2%）
覆盖完成人数：         1,240 人
年度总节省估算：       ¥285,200

──────────────────────────────────────
建议激励分配（可调整比例滑块）：
  参保人健康激励补贴    25%  →  ¥57.50 / 人 / 年
  家庭医生绩效付费      50%  →  ¥115.00 / 人 / 年
  平台/险企留存         25%  →  ¥57.50 / 人 / 年
──────────────────────────────────────
[推送至健康分激励规则]    [推送至KPI绩效结算]
```

- 比例滑块：三个拖动条联动（总和锁定 100%）
- 两个按钮：跳转至对应配置页（不写入，仅导航 + 高亮提示）

#### 7c. 任务组合效应矩阵

行 = 任务组合（任务A✓B✓ / A✓B✗ / A✗B✓ / A✗B✗）
列 = 理赔降幅 / 人数
可视化：水平进度条（颜色深度=降幅大小）
说明：「双任务叠加效果 ≠ 单任务之和，通常有协同放大效应」

---

## 数据接口（TypeScript）

```typescript
// admin/api.ts 新增

export interface ProductFunnelData {
  period: string;
  exposureUV: number;
  behaviorUV: number;
  conversionUV: number;
  renewalUV: number;
  exposureToBehavior: number;   // %
  behaviorToConversion: number; // %
  conversionToRenewal: number;  // %
  premiumRevenue: number;       // 元
  serviceRevenue: number;       // 元
}

export interface SourceAttribution {
  source: '任务达成' | 'AI助手推荐' | '直接访问' | '消息推送';
  exposureUV: number;
  conversionUV: number;
  conversionRate: number;  // 0-1
}

export interface TagConversionCell {
  tag: string;
  productCode: string;
  conversionRate: number;  // 0-1
  sampleSize: number;
  change: number;          // 环比变化（百分点）
}

export interface FunnelResident {
  id: number;
  name: string;
  tags: string[];
  hgiScore: number;
  insuranceStatus: string;
  lastAction: string;
  lastActionTime: string;
}

export interface TaskCompletionScatter {
  completionRate: number;  // 0-1
  upgradeRate: number;     // 0-1
  size: number;            // 人数
  group: 'HTN' | 'DM' | 'COMBO';
}

export interface TaskClaimsComparison {
  taskName: string;
  taskCode: string;
  completedClaimsRate: number;    // %
  notCompletedClaimsRate: number; // %
  reduction: number;              // 降幅百分点
  sampleCompleted: number;
  sampleNotCompleted: number;
}

export interface IncentiveCalculation {
  taskCode: string;
  baseClaimsCostPerPerson: number;  // 基准理赔费/人/年
  savingsPerPerson: number;         // 节省费用/人/年
  completedCount: number;           // 完成人数
  totalAnnualSavings: number;       // 年度总节省
  participantPct: number;           // 参保人补贴比例 0-1
  doctorPct: number;                // 医生绩效比例 0-1
  platformPct: number;              // 平台留存比例 0-1
}

export interface TaskCombinationEffect {
  combo: string;              // "用药依从+血压随访"
  tasksDone: string[];
  reduction: number;          // 理赔降幅%
  sampleSize: number;
}
```

---

## REST API 预留（后端接入后替换 Mock）

```
GET /admin/product-ops/funnel          ?period=&product=&source=
GET /admin/product-ops/source-attribution  ?period=&product=
GET /admin/product-ops/tag-matrix      ?period=
GET /admin/product-ops/revenue-trend   ?months=6
GET /admin/product-ops/funnel-residents?stage=&filters=
GET /admin/task-value/scatter          ?group=&taskCategory=&window=
GET /admin/task-value/claims-comparison?group=&window=
GET /admin/task-value/combination-effects?group=
```

---

## 侧边栏变更

「项目产品配置」组追加两项：
```javascript
{ key: 'product-operations', label: '产品运营漏斗',   icon: TrendingUp },
{ key: 'task-value-analysis', label: '健康任务价值',   icon: Activity },
```

---

## 实现优先级

| 优先级 | 工作项 |
|--------|--------|
| P0 | api.ts 接口类型 + Mock 数据 + 两个 API 函数 |
| P0 | Layout.tsx 侧边栏 + App.tsx 路由 |
| P1 | ProductOperationsPage：漏斗主视图 + 4维指标卡 |
| P1 | ProductOperationsPage：来源归因 + 收入折线 + 热力矩阵 |
| P1 | ProductOperationsPage：侧拉抽屉 |
| P2 | TaskValueAnalysisPage：区块6散点图 |
| P2 | TaskValueAnalysisPage：区块7a柱状图 + 7b计算器 + 7c矩阵 |
