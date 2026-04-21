# 商保补充护理服务包 — 实施计划

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 录入22条商保服务项目 + 建立 CarePackage 数据结构 + 管理端服务包 Tab + 参保人端李大爷3档权益卡组件。

**Architecture:** 纯前端改动，4个文件。Task1+2（管理端）可与 Task3+4（参保人端）并行执行。

**Tech Stack:** React, TypeScript, Tailwind CSS

---

## Task 1: admin/api.ts — 新增 CarePackage 数据结构

**Files:**
- Modify: `frontend/admin/api.ts`

在 `frontend/admin/api.ts` 末尾（最后一个 export 之后）追加以下完整内容：

```typescript
// ─── 商保服务包（Care Package）──────────────────────────────────────────────

export interface CarePackageTierItem {
  serviceCode: string;   // 对应 ServiceItem.code（S037–S058）
  serviceName: string;
  frequency: string;     // '1次/月' '+10h/月' '7×24' 等
}

export interface CarePackageTier {
  tierId: 'BASIC' | 'PLUS' | 'PREMIUM';
  tierName: string;
  badge?: string;        // '热门推荐' | '全方位托底'
  pricing: string;
  pricingNote?: string;
  ltcFundDesc?: string;  // 长护基金待遇说明（主线A专用）
  items: CarePackageTierItem[];
  ctaLabel: string;
  ctaPage: string;
}

export interface CarePackage {
  packageId: 'PKG_SEVERE_LTC' | 'PKG_PREVENT_REHAB';
  packageName: string;
  targetDesc: string;
  assessmentTiers: ('SEVERE' | 'MODERATE' | 'MILD')[];
  themeColor: 'orange' | 'green';
  tiers: CarePackageTier[];
  addOns: { serviceCode: string; serviceName: string; desc: string }[];
  status: '发布' | '草稿';
}

export const MOCK_CARE_PACKAGES: CarePackage[] = [
  {
    packageId: 'PKG_SEVERE_LTC',
    packageName: '重度失能居家权益卡',
    targetDesc: '适用于通过长护险失能评估（重度）的居家参保人',
    assessmentTiers: ['SEVERE'],
    themeColor: 'orange',
    tiers: [
      {
        tierId: 'BASIC',
        tierName: '基础版',
        pricing: '长护基金待遇',
        pricingNote: '无需额外付费',
        ltcFundDesc: '全护包≥30h/月 · 专护包≥16h/月 · 基础生活照料 + 护士督导',
        items: [
          { serviceCode: 'S037', serviceName: '医护风险评估建档',     frequency: '1次' },
          { serviceCode: 'S038', serviceName: '线上医护随访',         frequency: '1次/月' },
          { serviceCode: 'S039', serviceName: '护理关键操作教学',     frequency: '1次/季' },
          { serviceCode: 'S040', serviceName: '互联网康复评估与指导', frequency: '1次/季' },
          { serviceCode: 'S041', serviceName: '互联网药物管理',       frequency: '1次/月' },
        ],
        ctaLabel: '查看当前待遇',
        ctaPage: 'ltc-apply',
      },
      {
        tierId: 'PLUS',
        tierName: '升级版',
        badge: '热门推荐',
        pricing: '¥299/月',
        pricingNote: '含基础版全部待遇',
        ltcFundDesc: '全护包≥30h/月 · 专护包≥16h/月 · 基础生活照料 + 护士督导',
        items: [
          { serviceCode: 'S037', serviceName: '医护风险评估建档',       frequency: '1次' },
          { serviceCode: 'S038', serviceName: '线上医护随访',           frequency: '1次/月' },
          { serviceCode: 'S039', serviceName: '护理关键操作教学',       frequency: '1次/季' },
          { serviceCode: 'S040', serviceName: '互联网康复评估与指导',   frequency: '1次/季' },
          { serviceCode: 'S041', serviceName: '互联网药物管理',         frequency: '1次/月' },
          { serviceCode: 'S042', serviceName: '喘息照护扩容(小时包)',   frequency: '+10h/月' },
          { serviceCode: 'S043', serviceName: '基础医疗护理(上门)',     frequency: '1次/月' },
          { serviceCode: 'S044', serviceName: '个性化康复方案+上门指导', frequency: '1次/月' },
          { serviceCode: 'S045', serviceName: '慢病基础管理(线上)',     frequency: '1次/月' },
          { serviceCode: 'S046', serviceName: '互联网开药+免费邮寄',   frequency: '1次/月' },
        ],
        ctaLabel: '咨询升级版',
        ctaPage: 'product-recommendation',
      },
      {
        tierId: 'PREMIUM',
        tierName: '豪华版',
        badge: '全方位托底',
        pricing: '¥599/月',
        pricingNote: '含升级版全部待遇',
        ltcFundDesc: '全护包≥30h/月 · 专护包≥16h/月 · 基础生活照料 + 护士督导',
        items: [
          { serviceCode: 'S037', serviceName: '医护风险评估建档',       frequency: '1次' },
          { serviceCode: 'S038', serviceName: '线上医护随访',           frequency: '1次/月' },
          { serviceCode: 'S039', serviceName: '护理关键操作教学',       frequency: '1次/季' },
          { serviceCode: 'S040', serviceName: '互联网康复评估与指导',   frequency: '1次/季' },
          { serviceCode: 'S041', serviceName: '互联网药物管理',         frequency: '1次/月' },
          { serviceCode: 'S042', serviceName: '喘息照护扩容(小时包)',   frequency: '+30h/月' },
          { serviceCode: 'S043', serviceName: '基础医疗护理(上门)',     frequency: '1次/月' },
          { serviceCode: 'S044', serviceName: '个性化康复方案+上门指导', frequency: '1次/月' },
          { serviceCode: 'S045', serviceName: '慢病基础管理(线上)',     frequency: '1次/月' },
          { serviceCode: 'S046', serviceName: '互联网开药+免费邮寄',   frequency: '1次/月' },
          { serviceCode: 'S047', serviceName: '康复设备租赁',           frequency: '1种/月' },
          { serviceCode: 'S048', serviceName: 'MDT远程多学科会诊',     frequency: '1次/季' },
          { serviceCode: 'S049', serviceName: '24小时医康养团队服务',   frequency: '7×24' },
          { serviceCode: 'S050', serviceName: '绿色转诊优先',           frequency: '随需' },
        ],
        ctaLabel: '定制豪华版',
        ctaPage: 'product-recommendation',
      },
    ],
    addOns: [
      { serviceCode: 'S051', serviceName: '24小时居家护士',   desc: '重度失能突发应对' },
      { serviceCode: 'S048', serviceName: 'MDT多学科会诊',   desc: '复杂病情诊疗方向' },
      { serviceCode: 'S052', serviceName: '康复工程与辅具',   desc: '辅具适配与定制' },
      { serviceCode: 'S047', serviceName: '康复设备租赁',     desc: '单月按需租赁' },
    ],
    status: '发布',
  },
  {
    packageId: 'PKG_PREVENT_REHAB',
    packageName: '防失能康复服务包',
    targetDesc: '适用于轻中度失能或有防滑落需求的参保人',
    assessmentTiers: ['MODERATE', 'MILD'],
    themeColor: 'green',
    tiers: [
      {
        tierId: 'BASIC',
        tierName: '基础版',
        pricing: '¥199/月',
        items: [
          { serviceCode: 'S053', serviceName: '上门肢体康复',         frequency: '2次/月' },
          { serviceCode: 'S054', serviceName: '线上认知训练(商保)',   frequency: '1次/周' },
          { serviceCode: 'S055', serviceName: '上门生活能力训练',     frequency: '2次/月' },
          { serviceCode: 'S056', serviceName: '慢病精细化管理(线上)', frequency: '1次/月' },
          { serviceCode: 'S057', serviceName: '康复复评与方案更新',   frequency: '1次/季' },
          { serviceCode: 'S058', serviceName: '康复工程定制服务(家属培训)', frequency: '1次/季' },
        ],
        ctaLabel: '咨询基础版',
        ctaPage: 'product-recommendation',
      },
      {
        tierId: 'PLUS',
        tierName: '升级版',
        badge: '热门推荐',
        pricing: '¥399/月',
        pricingNote: '含基础版全部服务',
        items: [
          { serviceCode: 'S053', serviceName: '上门肢体康复',         frequency: '4次/月' },
          { serviceCode: 'S054', serviceName: '线上认知训练(商保)',   frequency: '1次/周' },
          { serviceCode: 'S055', serviceName: '上门生活能力训练',     frequency: '2次/月' },
          { serviceCode: 'S056', serviceName: '慢病精细化管理(线上)', frequency: '1次/月' },
          { serviceCode: 'S057', serviceName: '康复复评与方案更新',   frequency: '1次/季' },
          { serviceCode: 'S043', serviceName: '基础医疗护理(上门)',   frequency: '1次/月' },
          { serviceCode: 'S044', serviceName: '个性化康复方案+上门指导', frequency: '1次/月' },
          { serviceCode: 'S046', serviceName: '互联网开药+免费邮寄', frequency: '1次/月' },
        ],
        ctaLabel: '咨询升级版',
        ctaPage: 'product-recommendation',
      },
      {
        tierId: 'PREMIUM',
        tierName: '豪华版',
        badge: '全方位托底',
        pricing: '¥699/月',
        pricingNote: '含升级版全部服务',
        items: [
          { serviceCode: 'S053', serviceName: '上门肢体康复',         frequency: '8次/月' },
          { serviceCode: 'S054', serviceName: '线上认知训练(商保)',   frequency: '1次/周' },
          { serviceCode: 'S055', serviceName: '上门生活能力训练',     frequency: '2次/月' },
          { serviceCode: 'S056', serviceName: '慢病精细化管理(线上)', frequency: '1次/月' },
          { serviceCode: 'S057', serviceName: '康复复评与方案更新',   frequency: '1次/季' },
          { serviceCode: 'S043', serviceName: '基础医疗护理(上门)',   frequency: '1次/月' },
          { serviceCode: 'S044', serviceName: '个性化康复方案+上门指导', frequency: '1次/月' },
          { serviceCode: 'S046', serviceName: '互联网开药+免费邮寄', frequency: '1次/月' },
          { serviceCode: 'S047', serviceName: '康复设备租赁',         frequency: '1种/月' },
          { serviceCode: 'S048', serviceName: 'MDT远程多学科会诊',   frequency: '1次/季' },
          { serviceCode: 'S049', serviceName: '24小时医康养团队服务', frequency: '7×24' },
          { serviceCode: 'S050', serviceName: '绿色转诊优先',         frequency: '随需' },
          { serviceCode: 'S058', serviceName: '康复工程定制服务',     frequency: '随需' },
        ],
        ctaLabel: '定制豪华版',
        ctaPage: 'product-recommendation',
      },
    ],
    addOns: [
      { serviceCode: 'S051', serviceName: '24小时居家护士',   desc: '重度失能突发应对' },
      { serviceCode: 'S048', serviceName: 'MDT多学科会诊',   desc: '复杂病情诊疗方向' },
      { serviceCode: 'S052', serviceName: '康复工程与辅具',   desc: '辅具适配与定制' },
      { serviceCode: 'S047', serviceName: '康复设备租赁',     desc: '单月按需租赁' },
    ],
    status: '发布',
  },
];
```

**Verification:** `cd /Users/qq.huang/GRYBY/frontend && npx tsc --noEmit 2>&1 | grep "admin/api.ts"` — 期望无输出

---

## Task 2: LtcServiceItemsPage.tsx — 新增22条商保服务项目 + 商保服务包 Tab

**Files:**
- Modify: `frontend/admin/pages/LtcServiceItemsPage.tsx`

### Step 1: 更新 import（行1-6）

找到：
```typescript
import { getLtcServiceItemsConfig, LtcServiceItemConfig } from '../api';
```
替换为：
```typescript
import { getLtcServiceItemsConfig, LtcServiceItemConfig, MOCK_CARE_PACKAGES, CarePackage } from '../api';
```

### Step 2: 在 INITIAL_ITEMS 末尾追加22条商保服务项（行87 `];` 之前）

找到：
```typescript
  { id: '36', code: 'S036', name: '吞咽功能评估',          category: '临床护理', roles: ['NURSE'], minDuration: 30, payer: '长护基金', needOrder: true,  needConsent: false, version: 'v2', status: '发布' },
];
```
替换为：
```typescript
  { id: '36', code: 'S036', name: '吞咽功能评估',          category: '临床护理', roles: ['NURSE'], minDuration: 30, payer: '长护基金', needOrder: true,  needConsent: false, version: 'v2', status: '发布' },
  // ── 商保服务项（S037–S058，主线A/B）──────────────────────────────────────
  { id: '37', code: 'S037', name: '医护风险评估建档',         category: '其他',     roles: ['NURSE'],           minDuration: 30, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '38', code: 'S038', name: '线上医护随访',             category: '其他',     roles: ['NURSE'],           minDuration: 30, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '39', code: 'S039', name: '护理关键操作教学',         category: '其他',     roles: ['NURSE'],           minDuration: 45, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '40', code: 'S040', name: '互联网康复评估与指导',     category: '康复',     roles: ['PT'],              minDuration: 30, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '41', code: 'S041', name: '互联网药物管理',           category: '其他',     roles: ['NURSE'],           minDuration: 20, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '42', code: 'S042', name: '喘息照护扩容(小时包)',     category: '生活照护', roles: ['CARE'],            minDuration: 60, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '43', code: 'S043', name: '基础医疗护理(上门)',       category: '临床护理', roles: ['NURSE'],           minDuration: 30, payer: '商保', needOrder: true,  needConsent: true,  version: 'v2', status: '发布' },
  { id: '44', code: 'S044', name: '个性化康复方案+上门指导', category: '康复',     roles: ['PT', 'OT'],        minDuration: 60, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '45', code: 'S045', name: '慢病基础管理(线上)',       category: '其他',     roles: ['NURSE'],           minDuration: 20, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '46', code: 'S046', name: '互联网开药+免费邮寄',     category: '其他',     roles: ['NURSE'],           minDuration: 15, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '47', code: 'S047', name: '康复设备租赁',             category: '其他',     roles: ['PT'],              minDuration: 60, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '48', code: 'S048', name: 'MDT远程多学科会诊',       category: '其他',     roles: ['NURSE', 'PT', 'OT'], minDuration: 60, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '49', code: 'S049', name: '24小时医康养团队服务',     category: '其他',     roles: ['NURSE'],           minDuration: 15, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '50', code: 'S050', name: '绿色转诊优先',             category: '其他',     roles: ['NURSE'],           minDuration: 15, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '51', code: 'S051', name: '24小时居家护士',           category: '临床护理', roles: ['NURSE'],           minDuration: 60, payer: '商保', needOrder: true,  needConsent: true,  version: 'v2', status: '发布' },
  { id: '52', code: 'S052', name: '康复工程与辅具',           category: '其他',     roles: ['OT'],              minDuration: 60, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '53', code: 'S053', name: '上门肢体康复',             category: '康复',     roles: ['PT'],              minDuration: 45, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '54', code: 'S054', name: '线上认知训练(商保)',       category: '其他',     roles: ['OT'],              minDuration: 30, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '55', code: 'S055', name: '上门生活能力训练',         category: '康复',     roles: ['OT'],              minDuration: 45, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '56', code: 'S056', name: '慢病精细化管理(线上)',     category: '其他',     roles: ['NURSE'],           minDuration: 30, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '57', code: 'S057', name: '康复复评与方案更新',       category: '其他',     roles: ['PT', 'OT'],        minDuration: 45, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '58', code: 'S058', name: '康复工程定制服务',         category: '其他',     roles: ['OT'],              minDuration: 60, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
];
```

### Step 3: 在 LtcServiceItemsPage 组件 state 中新增 activeMainTab

找到（行686-694）：
```typescript
const LtcServiceItemsPage: React.FC = () => {
  const [items, setItems] = useState<ServiceItem[]>(INITIAL_ITEMS);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<string>('全部');
```
替换为：
```typescript
const LtcServiceItemsPage: React.FC = () => {
  const [activeMainTab, setActiveMainTab] = useState<'items' | 'packages'>('items');
  const [items, setItems] = useState<ServiceItem[]>(INITIAL_ITEMS);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<string>('全部');
```

### Step 4: 在 Page Header 下方插入主 Tab 切换（行744-758之间）

找到（行744开始的 return 内容）：
```typescript
  return (
    <div className="p-6 space-y-5">
      {/* Page Header */}
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-xl font-black text-gray-900">服务项目库</h2>
          <p className="text-sm text-gray-400 mt-0.5">管理长护险服务目录、SOP绑定与版本控制</p>
        </div>
        <button
          onClick={() => setShowNewModal(true)}
          className="flex items-center gap-2 bg-blue-600 text-white rounded-lg px-4 py-2 text-sm font-bold hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          新增项目
        </button>
      </div>
```
替换为：
```typescript
  return (
    <div className="p-6 space-y-5">
      {/* Page Header */}
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-xl font-black text-gray-900">服务项目库</h2>
          <p className="text-sm text-gray-400 mt-0.5">管理长护险服务目录、SOP绑定与版本控制</p>
        </div>
        {activeMainTab === 'items' && (
          <button
            onClick={() => setShowNewModal(true)}
            className="flex items-center gap-2 bg-blue-600 text-white rounded-lg px-4 py-2 text-sm font-bold hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            新增项目
          </button>
        )}
      </div>

      {/* Main Tab 切换 */}
      <div className="flex gap-1 bg-gray-100 rounded-xl p-1 w-fit">
        {(['items', 'packages'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveMainTab(tab)}
            className={`px-5 py-2 rounded-lg text-sm font-bold transition-colors ${
              activeMainTab === tab ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {tab === 'items' ? '服务项目' : '商保服务包'}
          </button>
        ))}
      </div>
```

### Step 5: 在 Stats Row 之前将后续内容包裹在条件渲染中

找到：
```typescript
      {/* Stats Row */}
```
替换为：
```typescript
      {activeMainTab === 'packages' ? (
        <CarePackagesPanel />
      ) : (
      <>{/* Stats Row */}
```

并在文件末尾（`export default LtcServiceItemsPage;` 之前），找到 `);` 关闭 `return` 的最后一行，将整个闭合改为：

找到（return 的最后几行，包括 SidePanel 和 ItemFormModal 之后）：
```typescript
      {selectedItem && (
```
不需要动，只需要在最后的 `</div>` 之前将包裹 Stats 之后的内容用 `</>` 和 `)` 关闭，并在 `</div>` 末尾加 `)}` 。

> ⚠️ 这个 Step5 用"整体替换最后一段 JSX"更安全。见 Step 5b。

### Step 5b: 替换整个 return 内部（用新版本 — 含 CarePackagesPanel 分支）

找到从 `if (loading)` 开始到文件结束的全段，整体替换。实际上最安全的做法是：

**在 `stats` 定义之后、`if (loading)` 之前插入 `CarePackagesPanel` 内联组件：**

在这一行之前：
```typescript
  if (loading) return <div className="p-8 text-center text-gray-400">加载中...</div>;
```
插入：
```typescript
  // ── 商保服务包面板（内联组件）───────────────────────────────────────────
  const CarePackagesPanel = () => {
    const [expandedTier, setExpandedTier] = useState<string | null>(null);
    return (
      <div className="space-y-6">
        {MOCK_CARE_PACKAGES.map(pkg => {
          const isOrange = pkg.themeColor === 'orange';
          const themeRing  = isOrange ? 'ring-orange-200' : 'ring-green-200';
          const themeBg    = isOrange ? 'bg-orange-50' : 'bg-green-50';
          const themeText  = isOrange ? 'text-orange-700' : 'text-green-700';
          const themeBadge = isOrange ? 'bg-orange-100 text-orange-700' : 'bg-green-100 text-green-700';
          const themeBtn   = isOrange ? 'bg-orange-500 hover:bg-orange-600' : 'bg-green-500 hover:bg-green-600';
          return (
            <div key={pkg.packageId} className={`bg-white rounded-2xl border shadow-sm ring-2 ${themeRing} overflow-hidden`}>
              {/* 包头 */}
              <div className={`${themeBg} px-6 py-4 border-b border-gray-100`}>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2 mb-0.5">
                      <h3 className={`text-base font-black ${themeText}`}>{pkg.packageName}</h3>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${themeBadge}`}>{pkg.status}</span>
                    </div>
                    <p className="text-xs text-gray-500">{pkg.targetDesc}</p>
                  </div>
                  <span className="text-[10px] text-gray-400 font-mono">{pkg.packageId}</span>
                </div>
              </div>
              {/* 3 Tier 卡片横排 */}
              <div className="p-6 grid grid-cols-3 gap-4">
                {pkg.tiers.map(tier => {
                  const key = `${pkg.packageId}-${tier.tierId}`;
                  const isExpanded = expandedTier === key;
                  return (
                    <div key={tier.tierId} className="border border-gray-100 rounded-xl overflow-hidden">
                      <div className="bg-gray-50 px-4 py-3 border-b border-gray-100">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-black text-gray-900">{tier.tierName}</span>
                          {tier.badge && (
                            <span className={`text-[9px] font-black px-2 py-0.5 rounded-full ${
                              tier.badge === '热门推荐' ? 'bg-amber-100 text-amber-700' : 'bg-purple-100 text-purple-700'
                            }`}>{tier.badge}</span>
                          )}
                        </div>
                        <p className={`text-base font-black mt-0.5 ${themeText}`}>{tier.pricing}</p>
                        {tier.pricingNote && <p className="text-[10px] text-gray-400">{tier.pricingNote}</p>}
                      </div>
                      <div className="p-3">
                        {tier.ltcFundDesc && (
                          <div className="bg-blue-50 rounded-lg p-2 mb-2">
                            <p className="text-[9px] font-bold text-blue-500 mb-0.5">政策待遇</p>
                            <p className="text-[10px] text-blue-700">{tier.ltcFundDesc}</p>
                          </div>
                        )}
                        <div className="space-y-1">
                          {(isExpanded ? tier.items : tier.items.slice(0, 3)).map(item => (
                            <div key={item.serviceCode} className="flex items-center justify-between gap-1">
                              <span className="text-[10px] text-gray-600 truncate">{item.serviceName}</span>
                              <span className="text-[9px] font-bold text-gray-400 shrink-0 font-mono">{item.frequency}</span>
                            </div>
                          ))}
                          {tier.items.length > 3 && (
                            <button
                              onClick={() => setExpandedTier(isExpanded ? null : key)}
                              className="text-[10px] font-bold text-blue-500 hover:text-blue-700 mt-1"
                            >
                              {isExpanded ? '收起' : `+${tier.items.length - 3}项 展开`}
                            </button>
                          )}
                        </div>
                        <button className={`mt-3 w-full py-1.5 rounded-lg text-white text-xs font-bold ${themeBtn} transition-colors`}>
                          {tier.ctaLabel}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              {/* 高阶货架 */}
              {pkg.addOns.length > 0 && (
                <div className="px-6 pb-5">
                  <p className="text-xs font-bold text-gray-400 mb-2">通用高阶货架</p>
                  <div className="flex flex-wrap gap-2">
                    {pkg.addOns.map(ao => (
                      <div key={ao.serviceCode} className="bg-gray-50 border border-gray-100 rounded-lg px-3 py-2">
                        <p className="text-[11px] font-bold text-gray-700">{ao.serviceName}</p>
                        <p className="text-[9px] text-gray-400">{ao.desc}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };
```

### Step 6: 修改 return JSX 将 Stats 以后内容包裹在条件分支中

找到：
```typescript
  if (loading) return <div className="p-8 text-center text-gray-400">加载中...</div>;

  return (
    <div className="p-6 space-y-5">
```
替换为（整个 return 结构需要用 activeMainTab 分流，在 Page Header + Tab切换 之后）：

> 实际操作：将前面 Step 4 插入的 `activeMainTab === 'packages'` 三元运算符替换 Stats Row 开始后的全部内容。

具体操作：

找到：
```typescript
      {activeMainTab === 'packages' ? (
        <CarePackagesPanel />
      ) : (
      <>{/* Stats Row */}
        <div className="grid grid-cols-4 gap-4">
```
替换为：
```typescript
      {activeMainTab === 'packages' ? (
        <CarePackagesPanel />
      ) : (
        <div className="space-y-5">
        {/* Stats Row */}
        <div className="grid grid-cols-4 gap-4">
```

然后在 return 的最后 `</div>` (关闭外层 `p-6 space-y-5` 的 div) 之前，找到最后的 ItemFormModal 关闭之后：

找到（整个文件最后几行）：
```typescript
      {editingItem && (
        <ItemFormModal
          item={editingItem}
          onSave={handleEditItem}
          onClose={() => setEditingItem(null)}
        />
      )}
    </div>
  );
```
替换为：
```typescript
      {editingItem && (
        <ItemFormModal
          item={editingItem}
          onSave={handleEditItem}
          onClose={() => setEditingItem(null)}
        />
      )}
        </div>
      )}
    </div>
  );
```

**Verification:** `cd /Users/qq.huang/GRYBY/frontend && npx tsc --noEmit 2>&1 | grep "LtcServiceItemsPage"` — 期望无输出

---

## Task 3: api.ts — 新增 MOCK_LTC_ASSESSMENT

**Files:**
- Modify: `frontend/api.ts`

找到文件中 `MOCK_INS_RECS` 的 export，在它之后插入：

```typescript
// ─── 失能评估分级（ltcAssessmentTier）——————————————————————————————————————
// li_father 已通过重度失能评估，其余 persona 未评估
export const MOCK_LTC_ASSESSMENT: Record<string, 'SEVERE' | 'MODERATE' | 'MILD' | null> = {
  li_main:   null,
  li_wife:   null,
  li_father: 'SEVERE',
  li_mother: null,
  li_child:  null,
};
```

**Verification:** `cd /Users/qq.huang/GRYBY/frontend && npx tsc --noEmit 2>&1 | grep "api.ts"` — 期望无输出

---

## Task 4: GuaranteeTabV2.tsx — CarePackageSevereCard 组件 + 触发逻辑

**Files:**
- Modify: `frontend/components/GuaranteeTabV2.tsx`

### Step 1: 更新 import

找到：
```typescript
import { getGuarantee, getScoreExplain, initDemoSession, CoverageAnalysisItem, ScoreExplainData } from '../api';
```
替换为：
```typescript
import { getGuarantee, getScoreExplain, initDemoSession, CoverageAnalysisItem, ScoreExplainData, MOCK_LTC_ASSESSMENT } from '../api';
```

### Step 2: 在组件内计算 ltcTier

在：
```typescript
  const isEmployee = persona === 'li_main' || persona === 'li_father' || persona === 'li_wife';
```
之后插入：
```typescript
  const ltcTier = MOCK_LTC_ASSESSMENT[persona] ?? null;
```

### Step 3: 在「为你量身推荐」区块前插入 CarePackageSevereCard

找到：
```typescript
        {/* ── 为你量身推荐 ──────────────────────────────────────────────── */}
        <div>
          <SectionHeader title="为你量身推荐" sub="根据保障缺口与人群特征匹配" />
```
替换为：
```typescript
        {/* ── 居家长护权益卡（仅重度失能展示）──────────────────────────── */}
        {ltcTier === 'SEVERE' && (
          <CarePackageSevereCard onNavigatePage={onNavigatePage} />
        )}

        {/* ── 为你量身推荐 ──────────────────────────────────────────────── */}
        <div>
          <SectionHeader title="为你量身推荐" sub="根据保障缺口与人群特征匹配" />
```

### Step 4: 在文件顶部（GuaranteeTabV2 组件函数之前）插入 CarePackageSevereCard 组件

在 `const GuaranteeTabV2: React.FC<GuaranteeTabV2Props>` 之前插入：

```typescript
// ─── 重度失能居家权益卡组件 ─────────────────────────────────────────────────

const SEVERE_PACKAGE_TIERS = [
  {
    tierId: 'BASIC' as const,
    tierName: '基础版',
    pricing: '长护基金待遇',
    pricingNote: '无需额外付费',
    ltcFundDesc: '全护包≥30h/月 · 专护包≥16h/月 · 基础生活照料 + 护士督导',
    items: [
      { name: '医护风险评估建档',     freq: '1次' },
      { name: '线上医护随访',         freq: '1次/月' },
      { name: '护理关键操作教学',     freq: '1次/季' },
      { name: '互联网康复评估与指导', freq: '1次/季' },
      { name: '互联网药物管理',       freq: '1次/月' },
    ],
    ctaLabel: '查看当前待遇',
    ctaColor: 'bg-orange-100 text-orange-700',
  },
  {
    tierId: 'PLUS' as const,
    tierName: '升级版',
    badge: '热门推荐',
    badgeCls: 'bg-amber-100 text-amber-700',
    pricing: '¥299/月',
    pricingNote: '含基础版全部待遇',
    ltcFundDesc: '全护包≥30h/月 · 专护包≥16h/月 · 基础生活照料 + 护士督导',
    items: [
      { name: '喘息照护扩容(小时包)',   freq: '+10h/月' },
      { name: '基础医疗护理(上门)',     freq: '1次/月' },
      { name: '个性化康复方案+上门指导', freq: '1次/月' },
      { name: '慢病基础管理(线上)',     freq: '1次/月' },
      { name: '互联网开药+免费邮寄',   freq: '1次/月' },
    ],
    ctaLabel: '咨询升级版',
    ctaColor: 'bg-orange-500 text-white',
  },
  {
    tierId: 'PREMIUM' as const,
    tierName: '豪华版',
    badge: '全方位托底',
    badgeCls: 'bg-purple-100 text-purple-700',
    pricing: '¥599/月',
    pricingNote: '含升级版全部待遇',
    ltcFundDesc: '全护包≥30h/月 · 专护包≥16h/月 · 基础生活照料 + 护士督导',
    items: [
      { name: '喘息照护扩容(小时包)',   freq: '+30h/月' },
      { name: 'MDT远程多学科会诊',     freq: '1次/季' },
      { name: '24小时医康养团队服务',   freq: '7×24' },
      { name: '绿色转诊优先',           freq: '随需' },
      { name: '康复设备租赁',           freq: '1种/月' },
    ],
    ctaLabel: '定制豪华版',
    ctaColor: 'bg-purple-500 text-white',
    addOns: [
      { name: '24小时居家护士',   desc: '突发应对' },
      { name: 'MDT多学科会诊',   desc: '复杂病情' },
      { name: '康复工程与辅具',   desc: '辅具适配' },
      { name: '康复设备租赁',     desc: '按需租赁' },
    ],
  },
];

interface CarePackageSevereCardProps {
  onNavigatePage: (page: Page) => void;
}

const CarePackageSevereCard: React.FC<CarePackageSevereCardProps> = ({ onNavigatePage }) => {
  const [activeTier, setActiveTier] = useState<'BASIC' | 'PLUS' | 'PREMIUM'>('BASIC');
  const tier = SEVERE_PACKAGE_TIERS.find(t => t.tierId === activeTier)!;

  return (
    <div className="bg-white rounded-2xl border border-orange-100 shadow-sm overflow-hidden mb-5">
      {/* 区块标题 */}
      <div className="bg-gradient-to-r from-orange-50 to-amber-50 px-4 pt-4 pb-3 border-b border-orange-100">
        <p className="text-xs font-black text-orange-500 uppercase tracking-widest mb-0.5">居家长护权益卡</p>
        <p className="text-[10px] text-gray-400">长护险待遇 + 商保增值，共3档</p>
      </div>

      {/* 3段 Tab 切换 */}
      <div className="flex border-b border-gray-100">
        {SEVERE_PACKAGE_TIERS.map(t => (
          <button
            key={t.tierId}
            onClick={() => setActiveTier(t.tierId)}
            className={`flex-1 py-2.5 text-xs font-black transition-colors relative ${
              activeTier === t.tierId
                ? 'text-orange-600 bg-orange-50/50'
                : 'text-gray-400 hover:text-gray-600'
            }`}
          >
            {t.tierName}
            {t.badge && (
              <span className={`absolute -top-0.5 right-1 text-[7px] font-black px-1 py-0.5 rounded ${t.badgeCls ?? ''}`}>
                {t.badge}
              </span>
            )}
            {activeTier === t.tierId && (
              <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-orange-500 rounded-full" />
            )}
          </button>
        ))}
      </div>

      {/* 内容区 */}
      <div className="p-4 space-y-3">
        {/* 定价 */}
        <div className="flex items-baseline gap-1.5">
          <span className="text-lg font-black text-gray-900">{tier.pricing}</span>
          {tier.pricingNote && <span className="text-[10px] text-gray-400">{tier.pricingNote}</span>}
        </div>

        {/* 长护基金待遇 */}
        {tier.ltcFundDesc && (
          <div className="bg-blue-50 rounded-xl p-3">
            <p className="text-[9px] font-black text-blue-500 uppercase tracking-wide mb-1">政策待遇</p>
            <p className="text-[11px] text-blue-700 leading-relaxed">{tier.ltcFundDesc}</p>
          </div>
        )}

        {/* 商保增值服务 */}
        <div className="bg-orange-50/60 rounded-xl p-3">
          <p className="text-[9px] font-black text-orange-500 uppercase tracking-wide mb-2">商保增值服务</p>
          <div className="space-y-1.5">
            {tier.items.map((item, i) => (
              <div key={i} className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <div className="w-3.5 h-3.5 rounded-full bg-orange-100 flex items-center justify-center shrink-0">
                    <div className="w-1.5 h-1.5 rounded-full bg-orange-400" />
                  </div>
                  <span className="text-[11px] text-gray-700">{item.name}</span>
                </div>
                <span className="text-[9px] font-bold text-orange-500 bg-orange-100 px-1.5 py-0.5 rounded shrink-0">{item.freq}</span>
              </div>
            ))}
          </div>
        </div>

        {/* 豪华版高阶货架 */}
        {tier.tierId === 'PREMIUM' && tier.addOns && (
          <div>
            <p className="text-[9px] font-bold text-gray-400 mb-1.5">通用高阶货架</p>
            <div className="grid grid-cols-2 gap-1.5">
              {tier.addOns.map((ao, i) => (
                <div key={i} className="bg-gray-50 border border-gray-100 rounded-lg px-2.5 py-2">
                  <p className="text-[10px] font-bold text-gray-700">{ao.name}</p>
                  <p className="text-[9px] text-gray-400">{ao.desc}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* CTA */}
        <button
          onClick={() => onNavigatePage('product-recommendation')}
          className={`w-full py-3 rounded-xl text-sm font-black transition-colors ${tier.ctaColor} active:opacity-80`}
        >
          {tier.ctaLabel}
        </button>
      </div>
    </div>
  );
};
```

**Verification:** `cd /Users/qq.huang/GRYBY/frontend && npx tsc --noEmit 2>&1 | grep -E "GuaranteeTabV2|MOCK_LTC"` — 期望无输出

---

## 执行顺序

Task 1 + Task 3 可并行执行（互不依赖）
Task 2 依赖 Task 1（需要 MOCK_CARE_PACKAGES）
Task 4 依赖 Task 3（需要 MOCK_LTC_ASSESSMENT）

建议分组并行：
- **Admin 组 (Agent A):** Task 1 → Task 2
- **Member 组 (Agent B):** Task 3 → Task 4
