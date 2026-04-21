import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Bell,
  CheckCircle,
  ChevronRight,
  FileText,
  Search,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { getMedChronic, ChronicPatient } from '../api';

// ── Types ──────────────────────────────────────────────────────────────────────

type TabKey = 'ALL' | 'HTN' | 'DM';

interface Toast {
  id: number;
  message: string;
}

// Mock BP trend data per patient (last 3 readings)
const MOCK_BP_TREND: Record<string, { date: string; sbp: number; dbp: number }[]> = {
  R001: [
    { date: '2026-02-01', sbp: 162, dbp: 98 },
    { date: '2026-02-15', sbp: 160, dbp: 97 },
    { date: '2026-02-28', sbp: 158, dbp: 96 },
  ],
  R002: [
    { date: '2026-02-01', sbp: 145, dbp: 90 },
    { date: '2026-02-14', sbp: 140, dbp: 87 },
    { date: '2026-02-28', sbp: 138, dbp: 85 },
  ],
  R004: [
    { date: '2026-01-15', sbp: 180, dbp: 110 },
    { date: '2026-02-01', sbp: 175, dbp: 105 },
    { date: '2026-02-20', sbp: 172, dbp: 102 },
  ],
  R005: [
    { date: '2026-02-05', sbp: 170, dbp: 100 },
    { date: '2026-02-15', sbp: 168, dbp: 99 },
    { date: '2026-02-25', sbp: 165, dbp: 98 },
  ],
};

// ── Toast System ───────────────────────────────────────────────────────────────

let toastIdCounter = 0;

function ToastContainer({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: number) => void }) {
  return (
    <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="flex items-center gap-2 bg-gray-800 text-white text-sm px-4 py-3 rounded-lg shadow-lg pointer-events-auto animate-fade-in"
        >
          <CheckCircle size={16} className="text-green-400 shrink-0" />
          <span>{t.message}</span>
          <button
            onClick={() => onDismiss(t.id)}
            className="ml-2 text-gray-400 hover:text-white"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}

// ── Risk badge helpers ─────────────────────────────────────────────────────────

function RiskBadge({ color }: { color: 'RED' | 'YELLOW' | 'BLUE' }) {
  const map = {
    RED:    { label: '高风险', cls: 'bg-red-100 text-red-700' },
    YELLOW: { label: '中风险', cls: 'bg-yellow-100 text-yellow-700' },
    BLUE:   { label: '低风险', cls: 'bg-blue-100 text-blue-700' },
  };
  const { label, cls } = map[color];
  return (
    <span className={`inline-block text-xs font-medium px-2 py-0.5 rounded-full ${cls}`}>
      {label}
    </span>
  );
}

function ChronicTagBadge({ tag }: { tag: string }) {
  const cls = tag === 'HTN' ? 'bg-purple-100 text-purple-700' : 'bg-orange-100 text-orange-700';
  const label = tag === 'HTN' ? '高血压' : '糖尿病';
  return (
    <span className={`inline-block text-xs font-medium px-2 py-0.5 rounded-full ${cls}`}>
      {label}
    </span>
  );
}

function BpFlag({ flag }: { flag: boolean | null }) {
  if (flag === null) return <span className="text-gray-400 text-xs">—</span>;
  return flag
    ? <span className="text-green-600 text-xs flex items-center gap-0.5"><CheckCircle size={12} />达标</span>
    : <span className="text-red-600 text-xs flex items-center gap-0.5"><AlertCircle size={12} />未达标</span>;
}

// ── Detail Drawer ──────────────────────────────────────────────────────────────

interface DrawerProps {
  patient: ChronicPatient;
  onClose: () => void;
  onToast: (msg: string) => void;
  onMarkLostFollowup: (id: string) => void;
}

function PatientDrawer({ patient, onClose, onToast, onMarkLostFollowup }: DrawerProps) {
  const bpTrend = MOCK_BP_TREND[patient.residentId] ?? [];
  const hasDM = patient.chronicTags.includes('DM');
  const hasHTN = patient.chronicTags.includes('HTN') || bpTrend.length > 0;

  function handleMarkLost() {
    if (!window.confirm(`确认将 ${patient.residentName} 标记为失访？`)) return;
    onMarkLostFollowup(patient.residentId);
    onToast('已标记失访');
  }

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 bg-black/30 z-30"
        onClick={onClose}
      />
      {/* Drawer */}
      <div className="fixed top-0 right-0 h-full w-96 bg-white shadow-2xl z-40 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b bg-gray-50">
          <div className="flex items-center gap-2">
            <Users size={18} className="text-blue-600" />
            <span className="font-semibold text-gray-800">{patient.residentName}</span>
            <span className="text-sm text-gray-500">患者详情</span>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700">
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5 text-sm">

          {/* Basic Info */}
          <section>
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">基本信息</h3>
            <div className="grid grid-cols-2 gap-y-2 gap-x-4 text-sm">
              <div className="text-gray-500">姓名</div>
              <div className="font-medium text-gray-800">{patient.residentName}</div>
              <div className="text-gray-500">年龄</div>
              <div className="font-medium text-gray-800">{patient.age} 岁</div>
              <div className="text-gray-500">性别</div>
              <div className="font-medium text-gray-800">{patient.gender}</div>
              <div className="text-gray-500">所属团队</div>
              <div className="font-medium text-gray-800">{patient.teamName}</div>
              <div className="text-gray-500">责任医生</div>
              <div className="font-medium text-gray-800">{patient.doctorName}</div>
            </div>
          </section>

          {/* Chronic Tags & Risk */}
          <section>
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">慢病标签 & 风险</h3>
            <div className="flex flex-wrap gap-2 mb-2">
              {patient.chronicTags.map((tag) => (
                <ChronicTagBadge key={tag} tag={tag} />
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-gray-500">风险等级：</span>
              <RiskBadge color={patient.riskColor} />
            </div>
          </section>

          {/* Blood Pressure */}
          {(hasHTN || bpTrend.length > 0) && (
            <section>
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">血压记录（近3次）</h3>
              {bpTrend.length > 0 ? (
                <div className="space-y-1.5">
                  {bpTrend.map((r, i) => (
                    <div key={i} className="flex items-center justify-between bg-gray-50 rounded px-3 py-2">
                      <span className="text-gray-500 text-xs">{r.date}</span>
                      <span className="font-mono font-medium text-gray-800">{r.sbp}/{r.dbp} mmHg</span>
                      <span className={r.sbp < 140 && r.dbp < 90 ? 'text-green-600 text-xs' : 'text-red-600 text-xs'}>
                        {r.sbp < 140 && r.dbp < 90 ? '达标' : '未达标'}
                      </span>
                    </div>
                  ))}
                </div>
              ) : patient.lastBpSbp !== null ? (
                <div className="bg-gray-50 rounded px-3 py-2 flex items-center justify-between">
                  <span className="text-gray-500 text-xs">最近一次</span>
                  <span className="font-mono font-medium text-gray-800">
                    {patient.lastBpSbp}/{patient.lastBpDbp} mmHg
                  </span>
                  <BpFlag flag={patient.bpControlFlag} />
                </div>
              ) : (
                <p className="text-gray-400 text-xs">暂无血压记录</p>
              )}
              <div className="mt-2 flex items-center gap-2">
                <span className="text-gray-500">当前达标：</span>
                <BpFlag flag={patient.bpControlFlag} />
              </div>
            </section>
          )}

          {/* HbA1c */}
          {hasDM && (
            <section>
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">糖化血红蛋白（HbA1c）</h3>
              {patient.lastHba1c !== null ? (
                <div className="flex items-center gap-3 bg-gray-50 rounded px-3 py-2">
                  <span className="font-mono font-medium text-gray-800 text-base">{patient.lastHba1c}%</span>
                  {patient.hba1cControlFlag
                    ? <span className="text-green-600 text-xs flex items-center gap-0.5"><CheckCircle size={12} />达标（&lt;7%）</span>
                    : <span className="text-red-600 text-xs flex items-center gap-0.5"><AlertCircle size={12} />未达标（≥7%）</span>
                  }
                </div>
              ) : (
                <p className="text-gray-400 text-xs">暂无 HbA1c 记录</p>
              )}
            </section>
          )}

          {/* Care Gap */}
          <section>
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Care Gap 状态</h3>
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-blue-50 rounded-lg p-3 text-center">
                <div className="text-xl font-bold text-blue-700">{patient.gapDueCount}</div>
                <div className="text-xs text-blue-600 mt-0.5">应做项</div>
              </div>
              <div className="bg-red-50 rounded-lg p-3 text-center">
                <div className="text-xl font-bold text-red-700">{patient.gapOverdueCount}</div>
                <div className="text-xs text-red-600 mt-0.5">逾期项</div>
              </div>
              <div className="bg-green-50 rounded-lg p-3 text-center">
                <div className="text-xl font-bold text-green-700">{patient.gapClosed30d}</div>
                <div className="text-xs text-green-600 mt-0.5">近30天关闭</div>
              </div>
            </div>
          </section>

          {/* Lost Followup */}
          <section>
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">随访状态</h3>
            <div className="flex items-center gap-2">
              <span className="text-gray-500">是否失访：</span>
              {patient.lostFollowupFlag
                ? <span className="text-red-600 font-medium flex items-center gap-1"><AlertTriangle size={14} />是</span>
                : <span className="text-green-600 font-medium flex items-center gap-1"><CheckCircle size={14} />否</span>
              }
            </div>
          </section>
        </div>

        {/* Footer Actions */}
        <div className="border-t px-5 py-4 space-y-2 bg-gray-50">
          <div className="flex gap-2">
            <button
              onClick={() => onToast('已生成随访工单')}
              className="flex-1 flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium py-2 rounded-lg transition-colors"
            >
              <FileText size={15} />
              生成随访工单
            </button>
            <button
              onClick={() => onToast('已发送健康教育消息')}
              className="flex-1 flex items-center justify-center gap-1.5 bg-green-600 hover:bg-green-700 text-white text-sm font-medium py-2 rounded-lg transition-colors"
            >
              <Bell size={15} />
              发送健康教育
            </button>
          </div>
          {!patient.lostFollowupFlag && (
            <button
              onClick={handleMarkLost}
              className="w-full flex items-center justify-center gap-1.5 border border-red-300 text-red-600 hover:bg-red-50 text-sm font-medium py-2 rounded-lg transition-colors"
            >
              <AlertTriangle size={15} />
              标记失访
            </button>
          )}
        </div>
      </div>
    </>
  );
}

// ── Main Component ─────────────────────────────────────────────────────────────

export default function MedChronic() {
  const [patients, setPatients] = useState<ChronicPatient[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<TabKey>('ALL');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [drawerPatient, setDrawerPatient] = useState<ChronicPatient | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastTimers = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  // Load data
  useEffect(() => {
    setLoading(true);
    getMedChronic()
      .then((data) => setPatients(data))
      .finally(() => setLoading(false));
  }, []);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      toastTimers.current.forEach((t) => clearTimeout(t));
    };
  }, []);

  // Toast helpers
  function addToast(message: string) {
    const id = ++toastIdCounter;
    setToasts((prev) => [...prev, { id, message }]);
    const timer = setTimeout(() => dismissToast(id), 3000);
    toastTimers.current.set(id, timer);
  }

  function dismissToast(id: number) {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    const timer = toastTimers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      toastTimers.current.delete(id);
    }
  }

  // Derived: filtered list
  const filtered = patients.filter((p) => {
    const matchTab =
      tab === 'ALL' ||
      (tab === 'HTN' && p.chronicTags.includes('HTN')) ||
      (tab === 'DM' && p.chronicTags.includes('DM'));
    const matchSearch =
      search === '' || p.residentName.includes(search.trim());
    return matchTab && matchSearch;
  });

  // Stats (from full list, not filtered)
  const totalPatients = patients.length;
  const htnCount = patients.filter((p) => p.chronicTags.includes('HTN')).length;
  const dmCount = patients.filter((p) => p.chronicTags.includes('DM')).length;
  const highRiskCount = patients.filter((p) => p.riskColor === 'RED').length;
  const overdueCount = patients.filter((p) => p.gapOverdueCount > 0).length;
  const lostCount = patients.filter((p) => p.lostFollowupFlag).length;
  const bpControlledCount = patients.filter((p) => p.bpControlFlag === true).length;

  // Selection helpers
  function toggleSelect(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    if (selectedIds.size === filtered.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map((p) => p.residentId)));
    }
  }

  const allSelected = filtered.length > 0 && selectedIds.size === filtered.length;

  // Mark lost followup in local state
  function handleMarkLostFollowup(id: string) {
    setPatients((prev) =>
      prev.map((p) => p.residentId === id ? { ...p, lostFollowupFlag: true } : p)
    );
    if (drawerPatient?.residentId === id) {
      setDrawerPatient((prev) => prev ? { ...prev, lostFollowupFlag: true } : prev);
    }
  }

  // Batch actions
  function handleBatchFollowup() {
    const n = selectedIds.size;
    if (!window.confirm(`为选中的 ${n} 位患者生成随访工单？`)) return;
    addToast(`已生成 ${n} 条随访工单`);
    setSelectedIds(new Set());
  }

  function handleBatchEdu() {
    const n = selectedIds.size;
    addToast(`已向 ${n} 位患者发送健康教育消息`);
    setSelectedIds(new Set());
  }

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="p-6 space-y-5 relative">
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      {/* Page title */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-800">慢病名册</h1>
          <p className="text-sm text-gray-500 mt-0.5">高血压 / 糖尿病患者管理台账</p>
        </div>
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          icon={<Users size={20} className="text-blue-600" />}
          label="慢病患者总数"
          value={totalPatients}
          sub={`高血压 ${htnCount} / 糖尿病 ${dmCount}`}
          bg="bg-blue-50"
        />
        <StatCard
          icon={<Shield size={20} className="text-red-600" />}
          label="高风险患者"
          value={highRiskCount}
          sub={`占比 ${totalPatients ? Math.round((highRiskCount / totalPatients) * 100) : 0}%`}
          bg="bg-red-50"
        />
        <StatCard
          icon={<AlertTriangle size={20} className="text-yellow-600" />}
          label="存在逾期Gap"
          value={overdueCount}
          sub={`失访患者 ${lostCount} 人`}
          bg="bg-yellow-50"
        />
        <StatCard
          icon={<Activity size={20} className="text-green-600" />}
          label="血压达标人数"
          value={bpControlledCount}
          sub={`达标率 ${htnCount ? Math.round((bpControlledCount / htnCount) * 100) : 0}%`}
          bg="bg-green-50"
        />
      </div>

      {/* Tab + Search */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        {/* Tabs */}
        <div className="flex gap-1 bg-gray-100 rounded-lg p-1">
          {(['ALL', 'HTN', 'DM'] as TabKey[]).map((t) => {
            const labels: Record<TabKey, string> = { ALL: '全部', HTN: '高血压', DM: '糖尿病' };
            return (
              <button
                key={t}
                onClick={() => { setTab(t); setSelectedIds(new Set()); }}
                className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
                  tab === t
                    ? 'bg-white shadow text-blue-700'
                    : 'text-gray-600 hover:text-gray-800'
                }`}
              >
                {labels[t]}
              </button>
            );
          })}
        </div>

        {/* Search */}
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setSelectedIds(new Set()); }}
            placeholder="按姓名搜索..."
            className="pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 w-52"
          />
        </div>
      </div>

      {/* Batch action bar */}
      {selectedIds.size > 0 && (
        <div className="flex items-center gap-3 bg-blue-50 border border-blue-200 rounded-lg px-4 py-2.5">
          <span className="text-sm font-medium text-blue-700">已选 {selectedIds.size} 条</span>
          <div className="flex gap-2 ml-auto">
            <button
              onClick={handleBatchFollowup}
              className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-3 py-1.5 rounded-lg transition-colors"
            >
              <FileText size={14} />
              批量生成随访工单
            </button>
            <button
              onClick={handleBatchEdu}
              className="flex items-center gap-1.5 bg-green-600 hover:bg-green-700 text-white text-sm font-medium px-3 py-1.5 rounded-lg transition-colors"
            >
              <Bell size={14} />
              批量发送健康教育
            </button>
            <button
              onClick={() => setSelectedIds(new Set())}
              className="text-sm text-gray-500 hover:text-gray-700 px-2"
            >
              取消选择
            </button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
        {loading ? (
          <div className="py-16 text-center text-gray-400">加载中...</div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-gray-400">暂无数据</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="pl-4 pr-2 py-3 text-left">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      className="rounded border-gray-300 cursor-pointer"
                    />
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">患者</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">慢病 / 风险</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">团队 / 医生</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">血压</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">HbA1c</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">Care Gap</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">随访</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map((p) => {
                  const isLost = p.lostFollowupFlag;
                  const isHighRisk = p.riskColor === 'RED';
                  const isSelected = selectedIds.has(p.residentId);

                  return (
                    <tr
                      key={p.residentId}
                      className={`relative transition-colors hover:bg-gray-50 ${
                        isLost ? 'bg-red-50/60' : isSelected ? 'bg-blue-50/40' : ''
                      }`}
                    >
                      {/* High-risk left indicator */}
                      {isHighRisk && (
                        <td className="absolute left-0 top-0 bottom-0 w-1 bg-red-500 rounded-l" />
                      )}

                      {/* Checkbox */}
                      <td className="pl-4 pr-2 py-3">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelect(p.residentId)}
                          className="rounded border-gray-300 cursor-pointer"
                        />
                      </td>

                      {/* Patient */}
                      <td className="px-4 py-3">
                        <div className="font-medium text-gray-800">{p.residentName}</div>
                        <div className="text-xs text-gray-400">{p.age}岁 · {p.gender}</div>
                      </td>

                      {/* Tags + Risk */}
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1 mb-1">
                          {p.chronicTags.map((t) => (
                            <ChronicTagBadge key={t} tag={t} />
                          ))}
                        </div>
                        <RiskBadge color={p.riskColor} />
                      </td>

                      {/* Team / Doctor */}
                      <td className="px-4 py-3">
                        <div className="text-gray-700">{p.teamName}</div>
                        <div className="text-xs text-gray-400">{p.doctorName}</div>
                      </td>

                      {/* BP */}
                      <td className="px-4 py-3">
                        {p.lastBpSbp !== null ? (
                          <>
                            <div className="font-mono text-gray-800">{p.lastBpSbp}/{p.lastBpDbp}</div>
                            <BpFlag flag={p.bpControlFlag} />
                          </>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>

                      {/* HbA1c */}
                      <td className="px-4 py-3">
                        {p.lastHba1c !== null ? (
                          <>
                            <div className="font-mono text-gray-800">{p.lastHba1c}%</div>
                            {p.hba1cControlFlag !== null && (
                              <span className={p.hba1cControlFlag ? 'text-green-600 text-xs' : 'text-red-600 text-xs'}>
                                {p.hba1cControlFlag ? '达标' : '未达标'}
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>

                      {/* Care Gap */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="text-blue-600">{p.gapDueCount} 应做</span>
                          {p.gapOverdueCount > 0 && (
                            <span className="text-red-600 font-medium">{p.gapOverdueCount} 逾期</span>
                          )}
                        </div>
                        {p.gapClosed30d > 0 && (
                          <div className="text-xs text-green-600">近30天关闭 {p.gapClosed30d}</div>
                        )}
                      </td>

                      {/* Lost followup */}
                      <td className="px-4 py-3">
                        {isLost ? (
                          <span className="inline-flex items-center gap-1 text-red-600 text-xs font-medium">
                            <AlertTriangle size={12} />失访
                          </span>
                        ) : (
                          <span className="text-green-600 text-xs">正常</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3">
                        <button
                          onClick={() => setDrawerPatient(p)}
                          className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-800 text-sm font-medium"
                        >
                          详情
                          <ChevronRight size={14} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Table footer */}
        {!loading && filtered.length > 0 && (
          <div className="px-4 py-3 border-t border-gray-100 text-xs text-gray-400">
            共 {filtered.length} 条记录
            {search && `（搜索: ${search}）`}
          </div>
        )}
      </div>

      {/* Patient Detail Drawer */}
      {drawerPatient && (
        <PatientDrawer
          patient={drawerPatient}
          onClose={() => setDrawerPatient(null)}
          onToast={addToast}
          onMarkLostFollowup={handleMarkLostFollowup}
        />
      )}
    </div>
  );
}

// ── Stat Card ─────────────────────────────────────────────────────────────────

function StatCard({
  icon,
  label,
  value,
  sub,
  bg,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  sub: string;
  bg: string;
}) {
  return (
    <div className={`${bg} rounded-xl p-4 flex items-start gap-3`}>
      <div className="mt-0.5">{icon}</div>
      <div>
        <div className="text-2xl font-bold text-gray-800">{value}</div>
        <div className="text-xs font-medium text-gray-600 mt-0.5">{label}</div>
        <div className="text-xs text-gray-500 mt-0.5">{sub}</div>
      </div>
    </div>
  );
}
