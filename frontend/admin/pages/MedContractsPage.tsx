import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle, Check, ChevronDown, FileText, Plus, Search, X, Download,
} from 'lucide-react';
import { getMedContracts, MedContract } from '../api';
import { DataLevelBadge } from '../../shared/DataLevelBadge';
import { EMPTY_MESSAGES, EmptyView, ErrorView, LoadingView } from '../../shared/StateViews';

// ─── Constants ────────────────────────────────────────────────────────────────

const STATUS_MAP: Record<string, { label: string; cls: string }> = {
  ACTIVE:     { label: '生效中', cls: 'bg-emerald-100 text-emerald-700' },
  PENDING:    { label: '待生效', cls: 'bg-amber-100 text-amber-700' },
  SUSPENDED:  { label: '已暂停', cls: 'bg-orange-100 text-orange-700' },
  TERMINATED: { label: '已终止', cls: 'bg-red-100 text-red-700' },
  EXPIRED:    { label: '到期解约', cls: 'bg-gray-100 text-gray-500' },
};

const SIGN_TYPE_LABEL: Record<string, string> = {
  NEW: '新签', RENEW: '续签', TRANSFER: '转签',
};

const RISK_LABEL: Record<string, string> = {
  RED: '高风险', YELLOW: '中风险', BLUE: '低风险',
};

const TEAMS = ['和平里家医团队', '控江路家医团队', '大桥街道家医团队'];

const TEAM_DOCTORS: Record<string, string[]> = {
  '和平里家医团队': ['赵建国', '钱晓梅', '孙志远'],
  '控江路家医团队': ['李文华', '周雪峰', '吴佳琪'],
  '大桥街道家医团队': ['王明亮', '郑丽华', '冯宇航'],
};

const SUSPEND_REASONS = ['居民外出', '健康原因', '主动申请', '医疗资源调配', '其他'];

// ─── Helpers ──────────────────────────────────────────────────────────────────

const RiskDot: React.FC<{ color: 'RED' | 'YELLOW' | 'BLUE' }> = ({ color }) => {
  const cls =
    color === 'RED' ? 'bg-red-500' :
    color === 'YELLOW' ? 'bg-amber-400' : 'bg-blue-400';
  return <span className={`inline-block w-2 h-2 rounded-full ${cls}`} />;
};

// ─── Toast ────────────────────────────────────────────────────────────────────

interface ToastItem { id: number; msg: string; ok: boolean }

const ToastContainer: React.FC<{ items: ToastItem[]; onDismiss: (id: number) => void }> = ({ items, onDismiss }) => (
  <div className="fixed top-4 right-4 z-[200] flex flex-col gap-2 pointer-events-none">
    {items.map(t => (
      <div
        key={t.id}
        className={`flex items-center gap-2 px-4 py-2.5 rounded-xl shadow-lg text-sm font-semibold pointer-events-auto
          ${t.ok ? 'bg-emerald-600 text-white' : 'bg-red-500 text-white'}`}
      >
        {t.ok ? <Check className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
        {t.msg}
        <button onClick={() => onDismiss(t.id)} className="ml-1 opacity-70 hover:opacity-100"><X className="w-3.5 h-3.5" /></button>
      </div>
    ))}
  </div>
);

// ─── Drawer ───────────────────────────────────────────────────────────────────

interface DrawerProps {
  contract: MedContract;
  onClose: () => void;
  onAction: (action: 'renew' | 'suspend' | 'terminate' | 'change-team' | 'activate', c: MedContract) => void;
}

const ContractDrawer: React.FC<DrawerProps> = ({ contract: c, onClose, onAction }) => (
  <div className="fixed inset-0 z-50 flex justify-end">
    <div className="absolute inset-0 bg-black/30" onClick={onClose} />
    <div className="relative w-[480px] bg-white h-full shadow-2xl flex flex-col overflow-hidden animate-slide-in">
      {/* Drawer header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
        <div>
          <h2 className="text-lg font-black text-gray-900">{c.residentName} 签约详情</h2>
          <p className="text-xs text-gray-400 mt-0.5 font-mono">{c.contractId}</p>
        </div>
        <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500"><X className="w-5 h-5" /></button>
      </div>

      {/* Drawer body */}
      <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
        {/* Basic info */}
        <section>
          <h3 className="text-xs font-black text-gray-400 uppercase tracking-wider mb-3">基本信息</h3>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: '姓名', value: c.residentName },
              { label: '性别', value: c.gender },
              { label: '年龄', value: `${c.age} 岁` },
              { label: '证件号', value: c.idMasked },
              { label: '手机号', value: c.phoneMasked },
              { label: '标签', value: (c.tags ?? []).length ? c.tags.join('、') : '—' },
            ].map(row => (
              <div key={row.label} className="bg-gray-50 rounded-lg px-3 py-2.5">
                <p className="text-[11px] text-gray-400 font-semibold">{row.label}</p>
                <p className="text-sm text-gray-800 font-semibold mt-0.5">{row.value}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Contract info */}
        <section>
          <h3 className="text-xs font-black text-gray-400 uppercase tracking-wider mb-3">签约信息</h3>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: '签约团队', value: c.teamName },
              { label: '签约医生', value: c.doctorName },
              { label: '签约类型', value: SIGN_TYPE_LABEL[c.signType] ?? c.signType },
              { label: '当前状态', value: STATUS_MAP[c.status]?.label ?? c.status },
              { label: '有效期开始', value: c.validFrom },
              { label: '有效期结束', value: c.validTo },
              { label: '最近服务日期', value: c.lastServiceDate ?? '暂无记录' },
              { label: '风险等级', value: RISK_LABEL[c.riskColor] },
            ].map(row => (
              <div key={row.label} className="bg-gray-50 rounded-lg px-3 py-2.5">
                <p className="text-[11px] text-gray-400 font-semibold">{row.label}</p>
                <p className="text-sm text-gray-800 font-semibold mt-0.5">{row.value}</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Drawer actions */}
      <div className="px-6 py-4 border-t border-gray-100 bg-gray-50 space-y-2">
        <p className="text-xs font-bold text-gray-400 mb-2">操作</p>
        <div className="flex flex-wrap gap-2">
          {c.status === 'PENDING' && (
            <button
              onClick={() => onAction('activate', c)}
              className="px-4 py-2 text-sm font-bold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
            >激活</button>
          )}
          {(c.status === 'ACTIVE' || c.status === 'EXPIRED') && (
            <button
              onClick={() => onAction('renew', c)}
              className="px-4 py-2 text-sm font-bold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors"
            >续签</button>
          )}
          {c.status === 'ACTIVE' && (
            <button
              onClick={() => onAction('suspend', c)}
              className="px-4 py-2 text-sm font-bold text-amber-700 bg-amber-100 rounded-lg hover:bg-amber-200 transition-colors"
            >暂停</button>
          )}
          {(c.status === 'ACTIVE' || c.status === 'SUSPENDED') && (
            <button
              onClick={() => onAction('terminate', c)}
              className="px-4 py-2 text-sm font-bold text-red-700 bg-red-100 rounded-lg hover:bg-red-200 transition-colors"
            >解约</button>
          )}
          {c.status === 'ACTIVE' && (
            <button
              onClick={() => onAction('change-team', c)}
              className="px-4 py-2 text-sm font-bold text-blue-700 bg-blue-100 rounded-lg hover:bg-blue-200 transition-colors"
            >变更团队</button>
          )}
        </div>
      </div>
    </div>
  </div>
);

// ─── Modals ───────────────────────────────────────────────────────────────────

interface ModalWrapProps { title: string; onClose: () => void; children: React.ReactNode }
const ModalWrap: React.FC<ModalWrapProps> = ({ title, onClose, children }) => (
  <div className="fixed inset-0 z-[100] flex items-center justify-center">
    <div className="absolute inset-0 bg-black/40" onClick={onClose} />
    <div className="relative bg-white rounded-2xl shadow-2xl w-[420px] max-h-[90vh] overflow-y-auto">
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
        <h3 className="font-black text-gray-900">{title}</h3>
        <button onClick={onClose} className="p-1 text-gray-400 hover:text-gray-700"><X className="w-5 h-5" /></button>
      </div>
      <div className="px-6 py-5">{children}</div>
    </div>
  </div>
);

// ─── Main Component ───────────────────────────────────────────────────────────

const MedContractsPage: React.FC = () => {
  const [contracts, setContracts] = useState<MedContract[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [selected, setSelected] = useState<Set<string>>(new Set());

  // Drawer
  const [drawerContract, setDrawerContract] = useState<MedContract | null>(null);

  // Modals
  const [modal, setModal] = useState<'suspend' | 'terminate' | 'change-team' | 'new' | null>(null);
  const [modalTarget, setModalTarget] = useState<MedContract | null>(null);

  // Suspend modal state
  const [suspendReason, setSuspendReason] = useState(SUSPEND_REASONS[0]);
  const [suspendNote, setSuspendNote] = useState('');

  // Terminate modal state
  const [terminateConfirm, setTerminateConfirm] = useState('');

  // Change team modal state
  const [newTeam, setNewTeam] = useState(TEAMS[0]);

  // New contract modal state
  const [newForm, setNewForm] = useState({
    residentName: '', teamName: TEAMS[0], doctorName: TEAM_DOCTORS[TEAMS[0]][0],
    signType: 'NEW' as MedContract['signType'],
    validFrom: '', validTo: '',
  });

  // Toasts
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastIdRef = useRef(0);

  const toast = (msg: string, ok = true) => {
    const id = ++toastIdRef.current;
    setToasts(prev => [...prev, { id, msg, ok }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3000);
  };

  useEffect(() => {
    setLoading(true);
    setError('');
    getMedContracts()
      .then(setContracts)
      .catch((e: any) => setError(e.message || '加载失败'))
      .finally(() => setLoading(false));
  }, []);

  // ─── Derived ────────────────────────────────────────────────────────────────

  const countAll       = contracts.length;
  const countActive    = contracts.filter(c => c.status === 'ACTIVE').length;
  const countPending   = contracts.filter(c => c.status === 'PENDING').length;
  const countSuspended = contracts.filter(c => c.status === 'SUSPENDED').length;
  const countExpired   = contracts.filter(c => c.status === 'EXPIRED').length;

  const statCards = [
    { label: '全部', value: countAll, filter: '', color: 'text-gray-900' },
    { label: '生效中', value: countActive, filter: 'ACTIVE', color: 'text-emerald-600' },
    { label: '待生效', value: countPending, filter: 'PENDING', color: 'text-amber-600' },
    { label: '已暂停', value: countSuspended, filter: 'SUSPENDED', color: 'text-orange-600' },
    { label: '到期解约', value: countExpired, filter: 'EXPIRED', color: 'text-gray-500' },
  ];

  const filtered = contracts.filter(c => {
    const matchSearch = !search || c.residentName.includes(search) || c.contractId.includes(search);
    const matchStatus = !statusFilter || c.status === statusFilter;
    return matchSearch && matchStatus;
  });

  // ─── Checkbox helpers ────────────────────────────────────────────────────────

  const toggleAll = () => {
    if (selected.size === filtered.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(filtered.map(c => c.contractId)));
    }
  };

  const toggleOne = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  // ─── Actions ─────────────────────────────────────────────────────────────────

  const openAction = (action: 'renew' | 'suspend' | 'terminate' | 'change-team' | 'activate', c: MedContract) => {
    setModalTarget(c);
    if (action === 'activate') {
      setContracts(prev => prev.map(x => x.contractId === c.contractId ? { ...x, status: 'ACTIVE' } : x));
      setDrawerContract(prev => prev?.contractId === c.contractId ? { ...prev, status: 'ACTIVE' as const } : prev);
      toast('签约已激活');
    } else if (action === 'renew') {
      setContracts(prev => prev.map(x => x.contractId === c.contractId ? { ...x, status: 'ACTIVE' } : x));
      setDrawerContract(prev => prev?.contractId === c.contractId ? { ...prev, status: 'ACTIVE' } : prev);
      toast('续签成功');
    } else if (action === 'suspend') {
      setSuspendReason(SUSPEND_REASONS[0]);
      setSuspendNote('');
      setModal('suspend');
    } else if (action === 'terminate') {
      setTerminateConfirm('');
      setModal('terminate');
    } else if (action === 'change-team') {
      setNewTeam(TEAMS[0]);
      setModal('change-team');
    }
  };

  const handleSuspendConfirm = () => {
    if (!modalTarget) return;
    setContracts(prev => prev.map(c => c.contractId === modalTarget.contractId ? { ...c, status: 'SUSPENDED' } : c));
    setDrawerContract(prev => prev?.contractId === modalTarget.contractId ? { ...prev, status: 'SUSPENDED' as const } : prev);
    setModal(null);
    toast('已暂停');
  };

  const handleTerminateConfirm = () => {
    if (!modalTarget || terminateConfirm !== '确认解约') return;
    setContracts(prev => prev.map(c => c.contractId === modalTarget.contractId ? { ...c, status: 'TERMINATED' } : c));
    setDrawerContract(null);
    setModal(null);
    toast('已解约');
  };

  const handleChangeTeamConfirm = () => {
    if (!modalTarget) return;
    setContracts(prev => prev.map(c => c.contractId === modalTarget.contractId ? { ...c, teamName: newTeam } : c));
    setDrawerContract(prev => prev?.contractId === modalTarget.contractId ? { ...prev, teamName: newTeam } : prev);
    setModal(null);
    toast('变更成功');
  };

  const handleNewContractSubmit = () => {
    if (!newForm.residentName || !newForm.doctorName || !newForm.validFrom || !newForm.validTo) {
      toast('请填写所有必填项', false);
      return;
    }
    const id = `C${Date.now()}`;
    const fresh: MedContract = {
      contractId: id,
      residentName: newForm.residentName,
      gender: '—',
      age: 0,
      idMasked: '—',
      phoneMasked: '—',
      teamName: newForm.teamName,
      doctorName: newForm.doctorName,
      status: 'PENDING',
      signType: newForm.signType,
      validFrom: newForm.validFrom,
      validTo: newForm.validTo,
      tags: [],
      riskColor: 'BLUE',
      lastServiceDate: null,
    };
    setContracts(prev => [fresh, ...prev]);
    setModal(null);
    setNewForm({ residentName: '', teamName: TEAMS[0], doctorName: TEAM_DOCTORS[TEAMS[0]][0], signType: 'NEW', validFrom: '', validTo: '' });
    toast('新建签约成功');
  };

  // Batch actions
  const handleBatchSuspend = () => {
    setContracts(prev => prev.map(c =>
      selected.has(c.contractId) && c.status === 'ACTIVE' ? { ...c, status: 'SUSPENDED' as const } : c,
    ));
    setSelected(new Set());
    toast(`已批量暂停 ${selected.size} 条`);
  };

  const handleBatchTerminate = () => {
    setContracts(prev => prev.map(c =>
      selected.has(c.contractId) ? { ...c, status: 'TERMINATED' as const } : c,
    ));
    setSelected(new Set());
    toast(`已批量解约 ${selected.size} 条`);
  };

  // ─── Render ──────────────────────────────────────────────────────────────────

  if (loading) return <LoadingView text="正在加载签约列表" />;
  if (error) return <ErrorView text="签约列表加载失败，请刷新重试" />;

  return (
    <>
      <ToastContainer items={toasts} onDismiss={id => setToasts(prev => prev.filter(t => t.id !== id))} />

      <div className="p-6 space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-black text-gray-900">签约台账</h1>
            <DataLevelBadge level="real" />
          </div>
          <p className="text-sm text-gray-500 mt-0.5">家庭医生签约记录 · 状态跟踪 · 有效签约率</p>
        </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                const headers = ['签约ID', '居民姓名', '性别', '年龄', '团队', '医生', '状态', '签约类型', '有效期开始', '有效期结束', '最近服务', '风险'];
                const rows = contracts.map(c => [
                  c.contractId, c.residentName, c.gender, String(c.age),
                  c.teamName, c.doctorName,
                  STATUS_MAP[c.status]?.label ?? c.status,
                  SIGN_TYPE_LABEL[c.signType] ?? c.signType,
                  c.validFrom, c.validTo,
                  c.lastServiceDate ?? '暂无',
                  RISK_LABEL[c.riskColor] ?? c.riskColor,
                ]);
                const csv = [headers, ...rows].map(r => r.map(v => `"${v}"`).join(',')).join('\n');
                const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `签约台账_${new Date().toISOString().slice(0, 10)}.csv`;
                a.click();
                URL.revokeObjectURL(url);
                toast('已导出 ' + contracts.length + ' 条签约记录');
              }}
              className="flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <Download className="w-4 h-4" />导出
            </button>
            <button
              onClick={() => setModal('new')}
              className="flex items-center gap-1.5 px-3 py-2 text-sm font-bold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors"
            >
              <Plus className="w-4 h-4" />新建签约
            </button>
          </div>
        </div>

        {/* Stats cards */}
        <div className="grid grid-cols-5 gap-4">
          {statCards.map(s => (
            <button
              key={s.filter}
              onClick={() => setStatusFilter(prev => prev === s.filter ? '' : s.filter)}
              className={`text-left bg-white rounded-xl border p-5 shadow-sm transition-all hover:shadow-md
                ${statusFilter === s.filter ? 'border-emerald-400 ring-2 ring-emerald-200' : 'border-gray-100'}`}
            >
              <p className={`text-2xl font-black ${s.color}`}>{s.value}</p>
              <p className="text-xs font-bold text-gray-400 mt-1">{s.label}</p>
            </button>
          ))}
        </div>

        {/* Table card */}
        {contracts.length === 0 ? (
          <EmptyView text={EMPTY_MESSAGES.admin.lists} />
        ) : (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
          {/* Toolbar */}
          <div className="flex items-center gap-3 px-5 py-3.5 border-b border-gray-100">
            <div className="flex items-center gap-2 flex-1 max-w-xs bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5">
              <Search className="w-4 h-4 text-gray-400 shrink-0" />
              <input
                type="text"
                placeholder="搜索居民姓名或签约ID…"
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="flex-1 bg-transparent text-sm text-gray-700 placeholder-gray-400 outline-none"
              />
              {search && (
                <button onClick={() => setSearch('')} className="text-gray-300 hover:text-gray-500">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <span className="text-xs text-gray-400 ml-auto">共 {filtered.length} 条</span>
          </div>

          {/* Batch action bar */}
          {selected.size > 0 && (
            <div className="flex items-center gap-3 px-5 py-2.5 bg-blue-50 border-b border-blue-100">
              <span className="text-sm font-semibold text-blue-700">已选 {selected.size} 条</span>
              <button
                onClick={handleBatchSuspend}
                className="px-3 py-1 text-xs font-bold text-amber-700 bg-amber-100 rounded-lg hover:bg-amber-200 transition-colors"
              >批量暂停</button>
              <button
                onClick={handleBatchTerminate}
                className="px-3 py-1 text-xs font-bold text-red-700 bg-red-100 rounded-lg hover:bg-red-200 transition-colors"
              >批量解约</button>
              <button
                onClick={() => setSelected(new Set())}
                className="ml-auto text-xs text-gray-400 hover:text-gray-600"
              >取消选择</button>
            </div>
          )}

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="px-4 py-3 text-center w-10">
                    <input
                      type="checkbox"
                      checked={filtered.length > 0 && selected.size === filtered.length}
                      onChange={toggleAll}
                      className="rounded border-gray-300 accent-emerald-600"
                    />
                  </th>
                  {['签约ID', '居民', '团队 / 医生', '状态', '签约类型', '有效期', '最近服务', '风险', '操作'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-bold text-gray-500 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={10}>
                      <div className="flex flex-col items-center justify-center gap-2 h-32 text-sm text-gray-400">
                        <FileText className="w-8 h-8 text-gray-200" />
                        暂无数据
                      </div>
                    </td>
                  </tr>
                ) : filtered.map(c => {
                  const st = STATUS_MAP[c.status] ?? { label: c.status, cls: 'bg-gray-100 text-gray-500' };
                  const isChecked = selected.has(c.contractId);
                  return (
                    <tr
                      key={c.contractId}
                      className={`border-b border-gray-50 hover:bg-gray-50 transition-colors ${isChecked ? 'bg-blue-50/40' : ''}`}
                    >
                      {/* Checkbox */}
                      <td className="px-4 py-3 text-center">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleOne(c.contractId)}
                          className="rounded border-gray-300 accent-emerald-600"
                        />
                      </td>

                      {/* 签约ID */}
                      <td className="px-4 py-3 text-xs text-gray-500 font-mono whitespace-nowrap">{c.contractId}</td>

                      {/* 居民 */}
                      <td className="px-4 py-3">
                        <div className="font-bold text-gray-900">{c.residentName}</div>
                        <div className="text-xs text-gray-400 mt-0.5">{c.gender} · {c.age}岁</div>
                        {(c.tags ?? []).length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {(c.tags ?? []).map(t => (
                              <span key={t} className="text-[10px] px-1.5 py-0.5 bg-blue-50 text-blue-600 rounded font-semibold">{t}</span>
                            ))}
                          </div>
                        )}
                      </td>

                      {/* 团队/医生 */}
                      <td className="px-4 py-3">
                        <div className="text-gray-800 font-semibold text-xs">{c.teamName}</div>
                        <div className="text-gray-400 text-xs mt-0.5">{c.doctorName}</div>
                      </td>

                      {/* 状态 */}
                      <td className="px-4 py-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${st.cls}`}>{st.label}</span>
                      </td>

                      {/* 签约类型 */}
                      <td className="px-4 py-3 text-xs text-gray-600">{SIGN_TYPE_LABEL[c.signType] ?? c.signType}</td>

                      {/* 有效期 */}
                      <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">
                        <div>{c.validFrom}</div>
                        <div className="text-gray-400">至 {c.validTo}</div>
                      </td>

                      {/* 最近服务 */}
                      <td className="px-4 py-3 text-xs text-gray-500">{c.lastServiceDate ?? '暂无'}</td>

                      {/* 风险 */}
                      <td className="px-4 py-3">
                        <span className="flex items-center gap-1 text-xs text-gray-700">
                          <RiskDot color={c.riskColor} />
                          {RISK_LABEL[c.riskColor]}
                        </span>
                      </td>

                      {/* 操作 */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5 whitespace-nowrap">
                          <button
                            onClick={() => setDrawerContract(c)}
                            className="px-2.5 py-1 text-xs font-bold text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                          >详情</button>
                          {c.status === 'PENDING' && (
                            <button
                              onClick={() => openAction('activate', c)}
                              className="px-2.5 py-1 text-xs font-bold text-blue-700 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
                            >激活</button>
                          )}
                          {(c.status === 'ACTIVE' || c.status === 'EXPIRED') && (
                            <button
                              onClick={() => openAction('renew', c)}
                              className="px-2.5 py-1 text-xs font-bold text-emerald-700 bg-emerald-50 rounded-lg hover:bg-emerald-100 transition-colors"
                            >续签</button>
                          )}
                          {c.status === 'ACTIVE' && (
                            <button
                              onClick={() => openAction('suspend', c)}
                              className="px-2.5 py-1 text-xs font-bold text-amber-700 bg-amber-50 rounded-lg hover:bg-amber-100 transition-colors"
                            >暂停</button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        )}
      </div>

      {/* ── Right-side Drawer ── */}
      {drawerContract && (
        <ContractDrawer
          contract={drawerContract}
          onClose={() => setDrawerContract(null)}
          onAction={(action, c) => openAction(action, c)}
        />
      )}

      {/* ── Suspend Modal ── */}
      {modal === 'suspend' && modalTarget && (
        <ModalWrap title={`暂停签约 — ${modalTarget.residentName}`} onClose={() => setModal(null)}>
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-600 mb-1.5">暂停原因 <span className="text-red-500">*</span></label>
              <div className="relative">
                <select
                  value={suspendReason}
                  onChange={e => setSuspendReason(e.target.value)}
                  className="w-full appearance-none border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-emerald-300 pr-8 bg-white"
                >
                  {SUSPEND_REASONS.map(r => <option key={r} value={r}>{r}</option>)}
                </select>
                <ChevronDown className="absolute right-2.5 top-2.5 w-4 h-4 text-gray-400 pointer-events-none" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-600 mb-1.5">备注说明</label>
              <textarea
                rows={3}
                value={suspendNote}
                onChange={e => setSuspendNote(e.target.value)}
                placeholder="请输入备注（选填）"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-emerald-300 resize-none"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button onClick={() => setModal(null)} className="px-4 py-2 text-sm font-semibold text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors">取消</button>
              <button onClick={handleSuspendConfirm} className="px-4 py-2 text-sm font-bold text-white bg-amber-500 rounded-lg hover:bg-amber-600 transition-colors">确认暂停</button>
            </div>
          </div>
        </ModalWrap>
      )}

      {/* ── Terminate Modal ── */}
      {modal === 'terminate' && modalTarget && (
        <ModalWrap title={`解约 — ${modalTarget.residentName}`} onClose={() => setModal(null)}>
          <div className="space-y-4">
            <div className="flex items-start gap-3 bg-red-50 rounded-xl p-4">
              <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
              <p className="text-sm text-red-700 font-semibold">此操作不可逆，解约后签约记录将终止。请在下方输入"确认解约"以继续。</p>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-600 mb-1.5">请输入"确认解约" <span className="text-red-500">*</span></label>
              <input
                type="text"
                value={terminateConfirm}
                onChange={e => setTerminateConfirm(e.target.value)}
                placeholder="确认解约"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-red-300"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button onClick={() => setModal(null)} className="px-4 py-2 text-sm font-semibold text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors">取消</button>
              <button
                onClick={handleTerminateConfirm}
                disabled={terminateConfirm !== '确认解约'}
                className="px-4 py-2 text-sm font-bold text-white bg-red-500 rounded-lg hover:bg-red-600 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >确认解约</button>
            </div>
          </div>
        </ModalWrap>
      )}

      {/* ── Change Team Modal ── */}
      {modal === 'change-team' && modalTarget && (
        <ModalWrap title={`变更团队 — ${modalTarget.residentName}`} onClose={() => setModal(null)}>
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-600 mb-1.5">当前团队</label>
              <p className="text-sm text-gray-500 bg-gray-50 border border-gray-100 rounded-lg px-3 py-2">{modalTarget.teamName}</p>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-600 mb-1.5">新团队 <span className="text-red-500">*</span></label>
              <div className="relative">
                <select
                  value={newTeam}
                  onChange={e => setNewTeam(e.target.value)}
                  className="w-full appearance-none border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-emerald-300 pr-8 bg-white"
                >
                  {TEAMS.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                <ChevronDown className="absolute right-2.5 top-2.5 w-4 h-4 text-gray-400 pointer-events-none" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button onClick={() => setModal(null)} className="px-4 py-2 text-sm font-semibold text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors">取消</button>
              <button onClick={handleChangeTeamConfirm} className="px-4 py-2 text-sm font-bold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors">确认变更</button>
            </div>
          </div>
        </ModalWrap>
      )}

      {/* ── New Contract Modal ── */}
      {modal === 'new' && (
        <ModalWrap title="新建签约" onClose={() => setModal(null)}>
          <div className="space-y-4">
            {/* 姓名 */}
            <div>
              <label className="block text-xs font-bold text-gray-600 mb-1.5">居民姓名 <span className="text-red-500">*</span></label>
              <input
                type="text"
                value={newForm.residentName}
                onChange={e => setNewForm(f => ({ ...f, residentName: e.target.value }))}
                placeholder="请输入居民姓名"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-emerald-300"
              />
            </div>
            {/* 团队 */}
            <div>
              <label className="block text-xs font-bold text-gray-600 mb-1.5">签约团队 <span className="text-red-500">*</span></label>
              <div className="relative">
                <select
                  value={newForm.teamName}
                  onChange={e => {
                    const team = e.target.value;
                    setNewForm(f => ({ ...f, teamName: team, doctorName: TEAM_DOCTORS[team]?.[0] ?? '' }));
                  }}
                  className="w-full appearance-none border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-emerald-300 pr-8 bg-white"
                >
                  {TEAMS.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                <ChevronDown className="absolute right-2.5 top-2.5 w-4 h-4 text-gray-400 pointer-events-none" />
              </div>
            </div>
            {/* 医生 */}
            <div>
              <label className="block text-xs font-bold text-gray-600 mb-1.5">签约医生 <span className="text-red-500">*</span></label>
              <div className="relative">
                <select
                  value={newForm.doctorName}
                  onChange={e => setNewForm(f => ({ ...f, doctorName: e.target.value }))}
                  className="w-full appearance-none border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-emerald-300 pr-8 bg-white"
                >
                  {(TEAM_DOCTORS[newForm.teamName] ?? []).map(d => <option key={d} value={d}>{d}</option>)}
                </select>
                <ChevronDown className="absolute right-2.5 top-2.5 w-4 h-4 text-gray-400 pointer-events-none" />
              </div>
            </div>
            {/* 签约类型 */}
            <div>
              <label className="block text-xs font-bold text-gray-600 mb-1.5">签约类型 <span className="text-red-500">*</span></label>
              <div className="relative">
                <select
                  value={newForm.signType}
                  onChange={e => setNewForm(f => ({ ...f, signType: e.target.value as MedContract['signType'] }))}
                  className="w-full appearance-none border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-emerald-300 pr-8 bg-white"
                >
                  {Object.entries(SIGN_TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                <ChevronDown className="absolute right-2.5 top-2.5 w-4 h-4 text-gray-400 pointer-events-none" />
              </div>
            </div>
            {/* 有效期 */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1.5">有效期开始 <span className="text-red-500">*</span></label>
                <input
                  type="date"
                  value={newForm.validFrom}
                  onChange={e => setNewForm(f => ({ ...f, validFrom: e.target.value }))}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-emerald-300"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1.5">有效期结束 <span className="text-red-500">*</span></label>
                <input
                  type="date"
                  value={newForm.validTo}
                  onChange={e => setNewForm(f => ({ ...f, validTo: e.target.value }))}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-800 outline-none focus:ring-2 focus:ring-emerald-300"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button onClick={() => setModal(null)} className="px-4 py-2 text-sm font-semibold text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors">取消</button>
              <button onClick={handleNewContractSubmit} className="px-4 py-2 text-sm font-bold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors">确认新建</button>
            </div>
          </div>
        </ModalWrap>
      )}
    </>
  );
};

export default MedContractsPage;
