# 护理计划→虚拟团队→照护计划书 Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 实现"发布护理计划→建立执行团队→预览照护计划书→发送家属"的完整业务流程。

**Architecture:** localStorage 跨页传参（与项目现有评估→护理计划模式一致）；`published` 新状态介于 draft 和 active 之间；PlanLetterModal 内嵌到 LtcCarePlansPage 复用设计但注入真实数据。

**Tech Stack:** React + TypeScript + Tailwind CSS，localStorage，无外部依赖

---

## Task 1: LtcCarePlansPage — 扩展类型 + 新增状态 + Client 字段

**Files:**
- Modify: `frontend/admin/pages/LtcCarePlansPage.tsx:10` (PlanStatus)
- Modify: `frontend/admin/pages/LtcCarePlansPage.tsx:31` (Client interface)
- Modify: `frontend/admin/pages/LtcCarePlansPage.tsx:192` (STATUS_CFG)
- Modify: `frontend/admin/pages/LtcCarePlansPage.tsx:116` (FILTER_TABS)

**Step 1: 扩展 PlanStatus（line 10）**

找到：
```ts
type PlanStatus = 'draft' | 'active' | 'pending_review' | 'suspended';
```
改为：
```ts
type PlanStatus = 'draft' | 'published' | 'active' | 'pending_review' | 'suspended';
```

**Step 2: Client interface 新增 virtualTeam 字段（line 41 items 之后）**

在 `qcPassedAt?: string;` 之后添加：
```ts
  virtualTeam?: {
    primaryCare: string;
    backupCare: string;
    nurse: string;
    ptot?: string;
    familyDoctor: string;
    confirmedAt: string;
  };
```

**Step 3: 扩展 STATUS_CFG（line 192）**

找到 STATUS_CFG，在 `draft` 条目之后插入：
```ts
  published:      { label: '待组团队', cls: 'bg-blue-100 text-blue-700' },
```

**Step 4: 更新 FILTER_TABS**

找到 FILTER_TABS 数组，在 `draft` 行之后插入：
```ts
  { label: '待组团队', value: 'published', count: 0 },
```

**Step 5: 把 CLIENTS Mock 中陈大伟的 status 从 'draft' 保持不变（后续通过发布按钮切换），把第一个客户 status 改为 'draft'，确认测试时可以点发布**

（当前陈大伟 TASK-2024-0219 已是 draft，不需修改，跳过）

**Step 6: 验证**
```
cd /Users/qq.huang/GRYBY/frontend && npx tsc --noEmit --skipLibCheck 2>&1 | grep LtcCarePlansPage
```
预期：无错误

---

## Task 2: LtcCarePlansPage — 修改 handlePublish + 新增 handleBuildTeam + 读取团队结果

**Files:**
- Modify: `frontend/admin/pages/LtcCarePlansPage.tsx`

**Step 1: 修改 handlePublish（line 430），发布后状态变为 'published' 而非 'active'**

找到：
```ts
  const handlePublish = () => {
    setClients(prev => prev.map(c =>
      c.id !== selectedId ? c : { ...c, status: 'active' }
    ));
    showToast('护理计划已发布');
  };
```
改为：
```ts
  const handlePublish = () => {
    setClients(prev => prev.map(c =>
      c.id !== selectedId ? c : { ...c, status: 'published' }
    ));
    showToast('护理计划已发布，请建立执行团队');
  };
```

**Step 2: 新增 handleBuildTeam 函数（紧接 handlePublish 之后）**

```ts
  const handleBuildTeam = () => {
    // 推导所需角色
    const requiredRoles = Array.from(
      new Set(client.items.map(i => i.role).filter(Boolean))
    );
    const ctx = {
      clientId: client.id,
      clientName: client.name,
      careLevel: client.careLevel ?? '二级护理',
      requiredRoles,
    };
    try { localStorage.setItem('gryby_ltc_virtual_team_ctx', JSON.stringify(ctx)); } catch {}
    onNavigate?.('ltc-virtual-teams');
  };
```

注意：`LtcCarePlansPage` 当前没有 `onNavigate` prop，需要同步添加（见 Step 3）。

**Step 3: 给 LtcCarePlansPage 组件添加 Props + onNavigate**

在文件顶部 import 之后，找到组件定义 `const LtcCarePlansPage: React.FC = () => {`，改为：

```ts
import type { AdminPage } from '../App';

// 在现有 imports 之后（如果 AdminPage 未导入的话添加）

interface LtcCarePlansProps {
  onNavigate?: (page: AdminPage) => void;
}

const LtcCarePlansPage: React.FC<LtcCarePlansProps> = ({ onNavigate }) => {
```

**Step 4: 在 localStorage 读取的 useEffect 里，追加读取团队结果的逻辑**

找到现有的第一个 useEffect（读取 `gryby_ltc_care_plan_draft` 的那个），在它结束的 `}, []);` 之前，追加读取团队结果的代码块：

```ts
    // 读取虚拟团队页确认后写入的团队配置
    try {
      const teamRaw = localStorage.getItem('gryby_ltc_team_result');
      if (teamRaw) {
        const teamResult = JSON.parse(teamRaw) as {
          clientId: string;
          primaryCare: string;
          backupCare: string;
          nurse: string;
          ptot?: string;
          familyDoctor: string;
          confirmedAt: string;
        };
        setClients(prev => prev.map(c =>
          c.id !== teamResult.clientId ? c : {
            ...c,
            virtualTeam: {
              primaryCare: teamResult.primaryCare,
              backupCare: teamResult.backupCare,
              nurse: teamResult.nurse,
              ptot: teamResult.ptot,
              familyDoctor: teamResult.familyDoctor,
              confirmedAt: teamResult.confirmedAt,
            },
          }
        ));
        setSelectedId(teamResult.clientId);
        localStorage.removeItem('gryby_ltc_team_result');
      }
    } catch { /* ignore */ }
```

**Step 5: 验证**
```
cd /Users/qq.huang/GRYBY/frontend && npx tsc --noEmit --skipLibCheck 2>&1 | grep LtcCarePlansPage
```
预期：无错误

---

## Task 3: LtcCarePlansPage — 内嵌 PlanLetterModal

**Files:**
- Modify: `frontend/admin/pages/LtcCarePlansPage.tsx`

**Step 1: 新增 showPlanLetter state**

在组件 state 声明区（`const [confirmSent, setConfirmSent] = useState(false);` 附近）添加：
```ts
  const [showPlanLetter, setShowPlanLetter] = useState(false);
```

**Step 2: 在文件末尾 `export default LtcCarePlansPage;` 之前，添加 PlanLetterModal 组件**

```tsx
// ─── PlanLetterModal ──────────────────────────────────────────────────────────

interface PlanLetterProps {
  client: {
    name: string; gender: string; age: number;
    level: string; careLevel?: string; adlTotal?: number;
    disabilityLevel?: string; cogTotal?: number;
    assessedAt?: string; items: PlanItem[];
    virtualTeam?: {
      primaryCare: string; backupCare: string;
      nurse: string; ptot?: string; familyDoctor: string;
    };
  };
  onClose: () => void;
  onSend: () => void;
}

const PlanLetterModal: React.FC<PlanLetterProps> = ({ client, onClose, onSend }) => {
  // 计算月度服务总时长
  const totalMinutes = client.items.reduce((s, i) => {
    const perWeek = i.freqType === '每周' ? parseFloat(i.freqValue) || 1 : 0;
    const perMonth = i.freqType === '每月' ? parseFloat(i.freqValue) || 1 : 0;
    return s + (perWeek * 4 + perMonth) * i.duration;
  }, 0);
  const totalHours = Math.round(totalMinutes / 60 * 10) / 10;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">

        {/* Sticky header */}
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between z-10">
          <h3 className="font-black text-gray-900">照护计划书预览</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Document body */}
        <div className="p-8 space-y-6">
          {/* Title */}
          <div className="text-center border-b-2 border-gray-900 pb-4">
            <p className="text-xs text-gray-500 mb-1">上海市</p>
            <h2 className="text-xl font-black text-gray-900 tracking-wider">杨浦区长护险居家照护计划书</h2>
            <p className="text-xs text-gray-500 mt-1">Long-term Care Insurance Home Care Plan</p>
          </div>

          {/* Client info */}
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="space-y-2">
              <div className="flex gap-2">
                <span className="text-gray-500 w-20 shrink-0">参保人姓名</span>
                <span className="font-bold text-gray-900">{client.name} {client.gender} {client.age}岁</span>
              </div>
              <div className="flex gap-2">
                <span className="text-gray-500 w-20 shrink-0">失能等级</span>
                <span className="font-bold text-gray-900">{client.level}（{client.disabilityLevel ?? '—'}）</span>
              </div>
              <div className="flex gap-2">
                <span className="text-gray-500 w-20 shrink-0">护理等级</span>
                <span className="font-bold text-gray-900">{client.careLevel ?? '—'}</span>
              </div>
              <div className="flex gap-2">
                <span className="text-gray-500 w-20 shrink-0">认知状态</span>
                <span className="font-bold text-gray-900">
                  {client.cogTotal !== undefined
                    ? client.cogTotal >= 5 ? '认知正常'
                      : client.cogTotal >= 3 ? '轻度认知障碍'
                      : '中重度认知障碍'
                    : '—'}
                  （{client.cogTotal ?? '—'}/6）
                </span>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex gap-2">
                <span className="text-gray-500 w-20 shrink-0">ADL评分</span>
                <span className="font-bold text-gray-900">{client.adlTotal ?? '—'}/100</span>
              </div>
              <div className="flex gap-2">
                <span className="text-gray-500 w-20 shrink-0">评估日期</span>
                <span className="font-bold text-gray-900">{client.assessedAt ?? '—'}</span>
              </div>
              <div className="flex gap-2">
                <span className="text-gray-500 w-20 shrink-0">计划有效期</span>
                <span className="font-bold text-gray-900">2年（自签署日起）</span>
              </div>
              <div className="flex gap-2">
                <span className="text-gray-500 w-20 shrink-0">月度合计</span>
                <span className="font-bold text-gray-900">{totalHours}小时</span>
              </div>
            </div>
          </div>

          {/* Service items table */}
          <div>
            <p className="text-sm font-bold text-gray-700 mb-2">服务项目清单</p>
            <table className="w-full text-xs border border-gray-200 rounded-lg overflow-hidden">
              <thead>
                <tr className="bg-gray-50">
                  {['服务模块', '频次', '时长(分)', '执行角色', '付费来源'].map(h => (
                    <th key={h} className="px-3 py-2 text-left font-bold text-gray-500 border-b border-gray-200">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {client.items.map((item, i) => (
                  <tr key={item.id} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}>
                    <td className="px-3 py-2 font-medium text-gray-800">{item.module}</td>
                    <td className="px-3 py-2 text-gray-600">
                      {item.freqValue === '-' ? '每次' : `${item.freqValue}次/${item.freqType.replace('每', '')}`}
                    </td>
                    <td className="px-3 py-2 text-gray-600">{item.duration}</td>
                    <td className="px-3 py-2 text-gray-600">{ROLE_LABEL[item.role] ?? item.role}</td>
                    <td className="px-3 py-2">
                      <span className="px-1.5 py-0.5 rounded bg-green-100 text-green-700 font-bold text-[10px]">
                        {item.billTo}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Execution team */}
          <div>
            <p className="text-sm font-bold text-gray-700 mb-2">执行团队分工</p>
            <div className="border border-gray-200 rounded-lg p-4 text-sm space-y-2">
              {client.virtualTeam ? (
                <>
                  <div className="flex gap-3">
                    <span className="text-gray-500 w-24 shrink-0">主责照护师</span>
                    <span className="font-bold text-gray-900">{client.virtualTeam.primaryCare}</span>
                  </div>
                  <div className="flex gap-3">
                    <span className="text-gray-500 w-24 shrink-0">备用照护师</span>
                    <span className="font-bold text-gray-900">{client.virtualTeam.backupCare}</span>
                  </div>
                  <div className="flex gap-3">
                    <span className="text-gray-500 w-24 shrink-0">责任护士</span>
                    <span className="font-bold text-gray-900">{client.virtualTeam.nurse}</span>
                  </div>
                  {client.virtualTeam.ptot && (
                    <div className="flex gap-3">
                      <span className="text-gray-500 w-24 shrink-0">康复治疗师</span>
                      <span className="font-bold text-gray-900">{client.virtualTeam.ptot}</span>
                    </div>
                  )}
                  <div className="flex gap-3">
                    <span className="text-gray-500 w-24 shrink-0">家庭医生</span>
                    <span className="font-bold text-gray-900">{client.virtualTeam.familyDoctor}</span>
                  </div>
                </>
              ) : (
                <p className="text-gray-400 text-xs">执行团队待配置</p>
              )}
            </div>
          </div>

          {/* Signature */}
          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-gray-200">
            {['参保人/家属签署', '经办机构盖章', '服务机构签署'].map(label => (
              <div key={label} className="text-center">
                <p className="text-xs text-gray-500 mb-6">{label}</p>
                <div className="border-b border-gray-400 w-full" />
                <p className="text-xs text-gray-400 mt-1">日期：___________</p>
              </div>
            ))}
          </div>

          {/* Footer */}
          <div className="bg-gray-50 rounded-lg p-3 text-center">
            <p className="text-xs text-gray-400">
              本计划依据2022版国家长护险服务项目目录生成，规则引擎版本v2.1
            </p>
          </div>
        </div>

        {/* Sticky action buttons */}
        <div className="sticky bottom-0 bg-white border-t border-gray-200 px-6 py-4 flex gap-3">
          <button
            onClick={onSend}
            className="flex-1 bg-blue-600 text-white rounded-lg px-4 py-2.5 text-sm font-bold hover:bg-blue-700 flex items-center justify-center gap-2"
          >
            <Send className="w-4 h-4" /> 发送至参保人APP确认
          </button>
          <button
            onClick={onClose}
            className="flex-1 border border-gray-200 text-gray-600 rounded-lg px-4 py-2.5 text-sm font-bold hover:bg-gray-50"
          >
            返回修改
          </button>
        </div>
      </div>
    </div>
  );
};
```

**Step 3: 验证编译**
```
cd /Users/qq.huang/GRYBY/frontend && npx tsc --noEmit --skipLibCheck 2>&1 | grep LtcCarePlansPage
```
预期：无错误

---

## Task 4: LtcCarePlansPage — 右侧面板操作按钮区重构

**Files:**
- Modify: `frontend/admin/pages/LtcCarePlansPage.tsx` — 右侧面板头部卡片的操作按钮区

**Step 1: 找到右侧面板头部卡片中的操作按钮区**

搜索 `重新生成` 或 `handleRegenerate` 或 `handlePublish`，找到类似这样的区域（约 line 650–700）：
```tsx
<button onClick={handleRegenerate}>重新生成</button>
<button onClick={handlePublish}>发布计划</button>
```

**Step 2: 将操作按钮区替换为状态驱动的三种展示**

把原来的按钮区（从 RefreshCw/重新生成 到 发布计划 那部分）整体替换为：

```tsx
{/* 状态驱动操作按钮 */}
<div className="flex items-center gap-2 flex-wrap">
  {client.status === 'draft' && (
    <>
      <button
        onClick={handleRegenerate}
        className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 rounded-lg text-xs font-bold text-gray-600 hover:bg-gray-50 transition-colors"
      >
        <RefreshCw className="w-3.5 h-3.5" /> 重新生成
      </button>
      <button
        onClick={handlePublish}
        className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 transition-colors"
      >
        <CheckCircle className="w-3.5 h-3.5" /> 发布计划
      </button>
    </>
  )}
  {client.status === 'published' && !client.virtualTeam && (
    <button
      onClick={handleBuildTeam}
      className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-500 text-white rounded-lg text-xs font-bold hover:bg-orange-600 transition-colors"
    >
      <Users className="w-3.5 h-3.5" /> 建立执行团队 →
    </button>
  )}
  {client.status === 'published' && client.virtualTeam && (
    <>
      <span className="flex items-center gap-1 text-xs text-green-600 font-bold px-2.5 py-1.5 bg-green-50 rounded-lg">
        <CheckCircle className="w-3.5 h-3.5" /> 团队已配置
      </span>
      <button
        onClick={() => setShowPlanLetter(true)}
        className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 transition-colors"
      >
        <FileText className="w-3.5 h-3.5" /> 预览照护计划书
      </button>
    </>
  )}
</div>
```

注意：需要确保 `CheckCircle` 在 import 列表中（当前已导入 CheckCircle from lucide-react）。

**Step 3: 找到家属确认区的「发送至参保人APP」按钮（line ~851），把它的 onClick 改为先检查是否已预览**

找到：
```tsx
onClick={() => { setConfirmSent(true); showToast('已发送至参保人APP'); }}
```
改为：
```tsx
onClick={() => setShowPlanLetter(true)}
```
（发送逻辑移入 PlanLetterModal 的 onSend 回调）

**Step 4: 在 JSX 末尾（`{editModal && ...}` 附近）添加 PlanLetterModal 渲染**

在 `{editModal && (...)}` 之前插入：

```tsx
{/* Plan Letter Modal */}
{showPlanLetter && (
  <PlanLetterModal
    client={client}
    onClose={() => setShowPlanLetter(false)}
    onSend={() => {
      setClients(prev => prev.map(c =>
        c.id !== selectedId ? c : { ...c, status: 'active' }
      ));
      setConfirmSent(true);
      setShowPlanLetter(false);
      showToast('照护计划书已发送至参保人APP，等待家属签署');
    }}
  />
)}
```

**Step 5: 验证编译**
```
cd /Users/qq.huang/GRYBY/frontend && npx tsc --noEmit --skipLibCheck 2>&1 | grep LtcCarePlansPage
```
预期：无错误

---

## Task 5: LtcVirtualTeamsPage — 添加 Props + localStorage 读写 + 返回按钮

**Files:**
- Modify: `frontend/admin/pages/LtcVirtualTeamsPage.tsx`

**Step 1: 添加 Props interface 和 onNavigate**

找到 `import type { AdminPage } from '../App';`（如果没有则添加到 import 区）

找到：
```ts
const LtcVirtualTeamsPage: React.FC = () => {
```
改为：
```ts
import type { AdminPage } from '../App';

interface Props {
  onNavigate?: (page: AdminPage) => void;
}

const LtcVirtualTeamsPage: React.FC<Props> = ({ onNavigate }) => {
```

**Step 2: 新增 fromCarePlan state**

在现有 state 声明区（`const [toast, setToast] = useState('');` 附近）添加：
```ts
  const [fromCarePlan, setFromCarePlan] = useState<{ clientId: string; clientName: string } | null>(null);
```

**Step 3: 在现有 useEffect（setLoading(false) 那个）里添加 localStorage 读取**

找到：
```ts
  useEffect(() => {
    // Future: fetch from /admin/ltc/virtual-teams or similar
    setLoading(false);
  }, []);
```
改为：
```ts
  useEffect(() => {
    try {
      const raw = localStorage.getItem('gryby_ltc_virtual_team_ctx');
      if (raw) {
        const ctx = JSON.parse(raw) as {
          clientId: string; clientName: string;
          careLevel: string; requiredRoles: string[];
        };
        setFromCarePlan({ clientId: ctx.clientId, clientName: ctx.clientName });
        // 尝试在现有 CLIENTS 里找到该客户，找不到则加一条临时条目
        setClients(prev => {
          const exists = prev.find(c => c.id === ctx.clientId);
          if (exists) {
            setSelectedClientId(ctx.clientId);
            return prev;
          }
          const newClient = {
            id: ctx.clientId,
            name: ctx.clientName,
            level: ctx.careLevel === '三级护理' ? 'L5/L6' : ctx.careLevel === '二级护理' ? 'L4' : 'L2/L3',
            riskColor: 'amber' as const,
            planStatus: '已发布',
            teamStatus: 'pending' as const,
          };
          setSelectedClientId(ctx.clientId);
          return [newClient, ...prev];
        });
        localStorage.removeItem('gryby_ltc_virtual_team_ctx');
      }
    } catch { /* ignore */ }
    setLoading(false);
  }, []);
```

**Step 4: 修改「确认团队配置」按钮的 onClick，在确认后写入 localStorage**

找到（约 line 679）：
```ts
onClick={() => { setTeamConfirmed(true); showToast('团队配置已确认'); }}
```
改为：
```ts
onClick={() => {
  setTeamConfirmed(true);
  showToast('团队配置已确认');
  // 写入护理计划页消费
  if (fromCarePlan) {
    const primarySlot = teamSlots.find(s => s.role === 'primary');
    const backupSlot  = teamSlots.find(s => s.role === 'backup');
    const nurseSlot   = teamSlots.find(s => s.role === 'nurse');
    const ptotSlot    = teamSlots.find(s => s.role === 'ptot');
    const result = {
      clientId: fromCarePlan.clientId,
      primaryCare:  primarySlot?.name ?? '待分配',
      backupCare:   backupSlot?.name  ?? '待分配',
      nurse:        nurseSlot?.name   ?? '待分配',
      ptot:         ptotSlot?.name    ?? undefined,
      familyDoctor: '张建国',
      confirmedAt:  new Date().toLocaleString('zh-CN', { hour12: false }),
    };
    try { localStorage.setItem('gryby_ltc_team_result', JSON.stringify(result)); } catch {}
  }
}}
```

**Step 5: 在「生成本月服务订单」按钮之后添加「返回护理计划」按钮**

找到：
```tsx
{teamConfirmed && (
  <button
    onClick={() => setOrderDialog(true)}
    className="w-full py-2 bg-green-600 text-white rounded-lg text-sm font-bold hover:bg-green-700 transition-colors"
  >
    生成本月服务订单
  </button>
)}
```
在其之后（还在 `{teamConfirmed && (` 外面）追加：

```tsx
{teamConfirmed && fromCarePlan && (
  <button
    onClick={() => onNavigate?.('ltc-care-plans')}
    className="w-full py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 transition-colors"
  >
    ← 完成，返回护理计划
  </button>
)}
```

**Step 6: 面包屑提示（顶部，仅 fromCarePlan 时显示）**

找到页面顶部 header 区域（`<div className="p-6 ...">` 之后的 Header），在其之前插入：

```tsx
{fromCarePlan && (
  <div className="flex items-center gap-2 px-4 py-2 bg-indigo-50 border border-indigo-100 rounded-xl text-xs text-indigo-700 font-bold mb-2">
    <FileText className="w-3.5 h-3.5" />
    来自护理计划：{fromCarePlan.clientName} — 配置执行团队后点击「返回护理计划」
  </div>
)}
```

注意：`FileText` 需要在 import 里（若未导入则加入）。

**Step 7: 验证编译**
```
cd /Users/qq.huang/GRYBY/frontend && npx tsc --noEmit --skipLibCheck 2>&1 | grep LtcVirtualTeamsPage
```
预期：无错误

---

## Task 6: App.tsx — 给 ltc-virtual-teams 和 ltc-care-plans 传 onNavigate

**Files:**
- Modify: `frontend/admin/App.tsx:186`

**Step 1: 找到 ltc-virtual-teams case（line 186）**

找到：
```ts
case 'ltc-virtual-teams':   return <LtcVirtualTeamsPage />;
```
改为：
```ts
case 'ltc-virtual-teams':   return <LtcVirtualTeamsPage onNavigate={setCurrentPage} />;
```

**Step 2: 找到 ltc-care-plans case**

找到：
```ts
case 'ltc-care-plans':      return <LtcCarePlansPage />;
```
改为：
```ts
case 'ltc-care-plans':      return <LtcCarePlansPage onNavigate={setCurrentPage} />;
```

**Step 3: 最终验证**
```
cd /Users/qq.huang/GRYBY/frontend && npx tsc --noEmit --skipLibCheck 2>&1 | grep -E "App\.tsx|LtcCarePlans|LtcVirtualTeams"
```
预期：无错误

触发 HMR：
```
touch frontend/admin/pages/LtcCarePlansPage.tsx frontend/admin/pages/LtcVirtualTeamsPage.tsx frontend/admin/App.tsx
```

---

## 完整演示流程（验收标准）

1. `http://localhost:3003/admin.html` → 护理计划管理
2. 选择「陈大伟」（草稿状态）
3. 点击「**发布计划**」→ 状态变为"待组团队"，按钮变橙色「建立执行团队 →」
4. 点击「建立执行团队 →」→ 跳转到虚拟团队页
5. 虚拟团队页顶部显示面包屑「来自护理计划：陈大伟」
6. 左侧自动选中陈大伟
7. 点击候选人的「设为主照护师」「设为备用」「添加为护士」→ 配置团队
8. 点击「确认团队配置」→ localStorage 写入团队结果
9. 点击「← 完成，返回护理计划」→ 回到护理计划页
10. 护理计划页显示「团队已配置 ✅」badge + 蓝色「预览照护计划书」按钮
11. 点击「预览照护计划书」→ 弹出 PlanLetterModal，展示：
    - 陈大伟真实信息（ADL/失能等级/认知状态）
    - 完整服务项目清单
    - 执行团队4个角色（有真实姓名）
12. 点击「发送至参保人APP确认」→ 状态变为 active，家属确认区变为"已发送·待家属签署"
