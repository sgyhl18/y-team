import React, { useState } from 'react';
import {
  WC_WORKERS,
  WC_INJURY_LABELS,
  WC_INJURY_COLORS,
  WC_SEVERITY_LABELS,
  WC_SEVERITY_COLORS,
  type WcInjuryType,
  type WcStage,
} from '../../wc-api';

// ─── Inline types & mock ──────────────────────────────────────────────────────
type PlanStatus = '执行中' | '草稿' | '暂停' | '待复评' | '已结案';
type ItemRole = 'PT' | 'OT' | 'NT' | '照护师';
type BillTo = '工伤险' | '医保' | '自费';

interface PlanItem {
  id: string;
  name: string;
  freq: string;
  duration: number;
  role: ItemRole;
  billTo: BillTo;
  sessions: number;
}

interface CarePlan {
  id: string;
  workerKey: string;
  workerName: string;
  injuryType: WcInjuryType;
  stage: WcStage;
  status: PlanStatus;
  planVersion: number;
  goal: { short: string; mid: string; long: string };
  items: PlanItem[];
}

const WC_CARE_PLANS: CarePlan[] = [
  { id: 'p1', workerKey: 'wc_zhang', workerName: '张伟', injuryType: 'SCI', stage: '上门履约',
    status: '执行中', planVersion: 2, goal: { short: 'ADL基本自理', mid: '轮椅独立转移', long: '社区融入' },
    items: [
      { id: 'i1', name: '关节活动训练', freq: '每日1次', duration: 45, role: 'PT', billTo: '工伤险', sessions: 60 },
      { id: 'i2', name: '日常生活活动训练', freq: '每日1次', duration: 30, role: 'OT', billTo: '工伤险', sessions: 60 },
      { id: 'i3', name: '压疮预防护理', freq: '每日2次', duration: 20, role: 'NT', billTo: '工伤险', sessions: 120 },
    ] },
  { id: 'p2', workerKey: 'wc_liu', workerName: '刘洋', injuryType: 'HAND', stage: '上门履约',
    status: '执行中', planVersion: 1, goal: { short: '手指精细动作恢复', mid: '重返工作', long: '全功能恢复' },
    items: [
      { id: 'i4', name: '手功能训练', freq: '每日2次', duration: 45, role: 'OT', billTo: '工伤险', sessions: 90 },
      { id: 'i5', name: '疼痛管理', freq: '每日1次', duration: 30, role: 'PT', billTo: '医保', sessions: 30 },
    ] },
  { id: 'p3', workerKey: 'wc_chen', workerName: '陈军', injuryType: 'TBI', stage: '评估中',
    status: '草稿', planVersion: 1, goal: { short: '认知功能改善', mid: '行走稳定性', long: '生活自理' },
    items: [
      { id: 'i6', name: '认知训练', freq: '每日1次', duration: 40, role: 'OT', billTo: '工伤险', sessions: 40 },
    ] },
  { id: 'p4', workerKey: 'wc_wang', workerName: '王芳', injuryType: 'FRACTURE', stage: '上门履约',
    status: '待复评', planVersion: 3, goal: { short: '骨折愈合监测', mid: '步行能力恢复', long: '重返工作岗位' },
    items: [
      { id: 'i7', name: '步行训练', freq: '每日1次', duration: 30, role: 'PT', billTo: '工伤险', sessions: 30 },
      { id: 'i8', name: '肌力强化训练', freq: '每日1次', duration: 30, role: 'PT', billTo: '工伤险', sessions: 30 },
    ] },
  { id: 'p5', workerKey: 'wc_zhao', workerName: '赵磊', injuryType: 'PVS', stage: '上门履约',
    status: '暂停', planVersion: 1, goal: { short: '意识促进', mid: '基本感觉反应', long: '照护过渡' },
    items: [
      { id: 'i9', name: '感觉刺激训练', freq: '每日3次', duration: 20, role: 'NT', billTo: '工伤险', sessions: 180 },
      { id: 'i10', name: '体位管理', freq: '每日4次', duration: 15, role: '照护师', billTo: '工伤险', sessions: 240 },
    ] },
];

// ─── Badge colors ─────────────────────────────────────────────────────────────
const STATUS_COLORS: Record<PlanStatus, string> = {
  '执行中': 'bg-blue-100 text-blue-700',
  '草稿':   'bg-gray-100 text-gray-600',
  '暂停':   'bg-orange-100 text-orange-700',
  '待复评': 'bg-amber-100 text-amber-700',
  '已结案': 'bg-green-100 text-green-700',
};

const ROLE_LABELS: Record<ItemRole, string> = {
  PT: '物理治疗师', OT: '作业治疗师', NT: '护士', '照护师': '照护师',
};

// ─── Component ────────────────────────────────────────────────────────────────
const WcCarePlansPage: React.FC = () => {
  const [plans, setPlans] = useState<CarePlan[]>(WC_CARE_PLANS);
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(plans[0]?.id ?? '');
  const [toast, setToast] = useState<string | null>(null);

  const filtered = plans.filter(
    p => p.workerName.includes(search) || WC_INJURY_LABELS[p.injuryType].includes(search),
  );
  const selected = plans.find(p => p.id === selectedId);

  // Stats
  const executing = plans.filter(p => p.status === '执行中').length;
  const drafts = plans.filter(p => p.status === '草稿').length;
  const reviewing = plans.filter(p => p.status === '待复评').length;

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2000);
  };

  const updateStatus = (id: string, newStatus: PlanStatus) => {
    setPlans(prev => prev.map(p => p.id === id ? { ...p, status: newStatus } : p));
  };

  const handlePublish = () => {
    if (!selected || selected.status !== '草稿') return;
    updateStatus(selected.id, '执行中');
    showToast('计划已发布');
  };

  const handlePause = () => {
    if (!selected || selected.status !== '执行中') return;
    updateStatus(selected.id, '暂停');
    showToast('计划已暂停');
  };

  const handleReview = () => {
    if (!selected || selected.status !== '执行中') return;
    updateStatus(selected.id, '待复评');
    showToast('已提交复评');
  };

  const handleConfigTeam = () => {
    if (!selected) return;
    const worker = WC_WORKERS.find(w => w.key === selected.workerKey);
    const requiredRoles = [...new Set(selected.items.map(i => i.role))];
    localStorage.setItem(
      'gryby_wc_virtual_team_ctx',
      JSON.stringify({
        workerKey: selected.workerKey,
        workerName: selected.workerName,
        stage: worker?.stage ?? selected.stage,
        requiredRoles,
      }),
    );
    showToast('已跳转至虚拟团队配置');
  };

  return (
    <div className="p-6 bg-gray-50 h-full flex flex-col gap-6">
      {/* Top stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: '执行中计划', value: executing, color: 'text-blue-600' },
          { label: '待发布草稿', value: drafts, color: 'text-gray-600' },
          { label: '本月复评', value: reviewing, color: 'text-amber-600' },
        ].map(s => (
          <div key={s.label} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
            <div className="text-sm text-gray-500">{s.label}</div>
            <div className={`text-2xl font-bold mt-1 ${s.color}`}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* Main area */}
      <div className="flex flex-1 gap-4 min-h-0">
        {/* Left panel - worker list */}
        <div className="w-72 shrink-0 bg-white rounded-xl border border-gray-100 shadow-sm flex flex-col overflow-hidden">
          <div className="p-3 border-b border-gray-100">
            <input
              type="text"
              placeholder="搜索职工姓名/病种..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div className="flex-1 overflow-y-auto">
            {filtered.map(p => (
              <div
                key={p.id}
                onClick={() => setSelectedId(p.id)}
                className={`px-4 py-3 cursor-pointer border-l-4 transition-colors ${
                  selectedId === p.id
                    ? 'border-blue-600 bg-blue-50'
                    : 'border-transparent hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium text-sm text-gray-900">{p.workerName}</span>
                  <span className={`text-xs px-1.5 py-0.5 rounded ${STATUS_COLORS[p.status]}`}>
                    {p.status}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 mt-1.5">
                  <span className={`text-xs px-1.5 py-0.5 rounded ${WC_INJURY_COLORS[p.injuryType]}`}>
                    {WC_INJURY_LABELS[p.injuryType]}
                  </span>
                  <span className="text-xs text-gray-400">{p.stage}</span>
                </div>
              </div>
            ))}
            {filtered.length === 0 && (
              <div className="p-4 text-sm text-gray-400 text-center">无匹配结果</div>
            )}
          </div>
        </div>

        {/* Right panel - plan detail */}
        <div className="flex-1 bg-white rounded-xl border border-gray-100 shadow-sm flex flex-col overflow-hidden">
          {selected ? (
            <>
              {/* Header */}
              <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <h2 className="text-lg font-semibold text-gray-900">{selected.workerName}</h2>
                  <span className={`text-xs px-2 py-1 rounded ${STATUS_COLORS[selected.status]}`}>
                    {selected.status}
                  </span>
                  <span className="text-xs text-gray-400">v{selected.planVersion}</span>
                  <span className={`text-xs px-1.5 py-0.5 rounded ${WC_INJURY_COLORS[selected.injuryType]}`}>
                    {WC_INJURY_LABELS[selected.injuryType]}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {selected.status === '草稿' && (
                    <button onClick={handlePublish} className="px-3 py-1.5 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700">
                      发布计划
                    </button>
                  )}
                  {selected.status === '执行中' && (
                    <>
                      <button onClick={handlePause} className="px-3 py-1.5 border border-orange-300 text-orange-600 text-sm rounded-lg hover:bg-orange-50">
                        暂停计划
                      </button>
                      <button onClick={handleReview} className="px-3 py-1.5 border border-amber-300 text-amber-600 text-sm rounded-lg hover:bg-amber-50">
                        复评
                      </button>
                    </>
                  )}
                  <button onClick={handleConfigTeam} className="px-3 py-1.5 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700">
                    配置团队
                  </button>
                </div>
              </div>

              {/* Goals section */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {/* Goals */}
                <div className="bg-gray-50 rounded-xl border border-gray-100 p-5">
                  <h3 className="text-sm font-semibold text-gray-900 mb-4">康复目标</h3>
                  <div className="grid grid-cols-3 gap-4">
                    {[
                      { label: '短期目标', value: selected.goal.short },
                      { label: '中期目标', value: selected.goal.mid },
                      { label: '长期目标', value: selected.goal.long },
                    ].map(g => (
                      <div key={g.label} className="bg-white rounded-lg border border-gray-100 p-3">
                        <div className="text-xs text-gray-400 mb-1">{g.label}</div>
                        <div className="text-sm text-gray-800 font-medium">{g.value}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Treatment items table */}
                <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
                  <div className="px-5 py-3 border-b border-gray-100">
                    <h3 className="text-sm font-semibold text-gray-900">治疗项目</h3>
                  </div>
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-gray-50 text-left">
                        <th className="px-5 py-3 font-medium text-gray-500">项目名称</th>
                        <th className="px-5 py-3 font-medium text-gray-500">频率</th>
                        <th className="px-5 py-3 font-medium text-gray-500">时长</th>
                        <th className="px-5 py-3 font-medium text-gray-500">执行角色</th>
                        <th className="px-5 py-3 font-medium text-gray-500">疗程</th>
                        <th className="px-5 py-3 font-medium text-gray-500">付费方</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selected.items.map(item => (
                        <tr key={item.id} className="border-t border-gray-50 hover:bg-gray-50">
                          <td className="px-5 py-3 text-gray-900">{item.name}</td>
                          <td className="px-5 py-3 text-gray-600">{item.freq}</td>
                          <td className="px-5 py-3 text-gray-600">{item.duration}分钟</td>
                          <td className="px-5 py-3">
                            <span className="text-xs bg-indigo-50 text-indigo-600 px-1.5 py-0.5 rounded">
                              {item.role}({ROLE_LABELS[item.role]})
                            </span>
                          </td>
                          <td className="px-5 py-3 text-gray-600">{item.sessions}次</td>
                          <td className="px-5 py-3">
                            <span className={`text-xs px-1.5 py-0.5 rounded ${
                              item.billTo === '工伤险' ? 'bg-blue-50 text-blue-600'
                                : item.billTo === '医保' ? 'bg-green-50 text-green-600'
                                  : 'bg-gray-100 text-gray-600'
                            }`}>
                              {item.billTo}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-gray-400 text-sm">
              请选择左侧职工查看康复计划
            </div>
          )}
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div className="fixed top-6 right-6 bg-green-600 text-white px-4 py-2.5 rounded-lg shadow-lg text-sm z-50">
          {toast}
        </div>
      )}
    </div>
  );
};

export default WcCarePlansPage;
