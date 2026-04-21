import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  FileText, Plus, X, Check, ChevronRight, Users, Clock, AlertTriangle,
  Search, RefreshCw, CheckSquare, Square, Pause, Slash, ArrowRightLeft,
  CalendarDays, User, Shield, Tag, Phone, AlertCircle,
} from 'lucide-react';
import { getMedContracts, MedContract } from '../api';

// ── Extended mock type (superset of api MedContract) ─────────────────────────

interface Contract extends MedContract {
  residentId: string;
  teamId: string;
  careGapOverdueCount: number;
  lastFollowupDate: string | null;
  nextFollowupDate: string | null;
}

// ── Mock seed data ────────────────────────────────────────────────────────────

const SEED_CONTRACTS: Contract[] = [
  {
    contractId: 'C2026001', residentId: 'R001', residentName: '李建国',
    gender: '男', age: 67, idMasked: '310***1234', phoneMasked: '138***8888',
    teamId: 'T1', teamName: '杨浦一组', doctorName: '张医生',
    status: 'ACTIVE', signType: 'RENEW',
    validFrom: '2026-01-01', validTo: '2026-12-31',
    tags: ['老年', '慢病'], riskColor: 'RED',
    lastServiceDate: '2026-02-10',
    careGapOverdueCount: 3,
    lastFollowupDate: '2026-02-10',
    nextFollowupDate: '2026-05-10',
  },
  {
    contractId: 'C2026002', residentId: 'R002', residentName: '王秀英',
    gender: '女', age: 72, idMasked: '310***5678', phoneMasked: '139***9999',
    teamId: 'T1', teamName: '杨浦一组', doctorName: '张医生',
    status: 'ACTIVE', signType: 'NEW',
    validFrom: '2026-01-01', validTo: '2026-12-31',
    tags: ['老年'], riskColor: 'YELLOW',
    lastServiceDate: '2026-01-20',
    careGapOverdueCount: 0,
    lastFollowupDate: '2026-01-20',
    nextFollowupDate: '2026-04-20',
  },
  {
    contractId: 'C2026003', residentId: 'R003', residentName: '陈大明',
    gender: '男', age: 55, idMasked: '310***9012', phoneMasked: '136***7777',
    teamId: 'T2', teamName: '杨浦二组', doctorName: '李医生',
    status: 'PENDING', signType: 'NEW',
    validFrom: '2026-03-01', validTo: '2027-02-28',
    tags: ['慢病'], riskColor: 'BLUE',
    lastServiceDate: null,
    careGapOverdueCount: 0,
    lastFollowupDate: null,
    nextFollowupDate: null,
  },
  {
    contractId: 'C2026004', residentId: 'R004', residentName: '赵美丽',
    gender: '女', age: 61, idMasked: '310***3456', phoneMasked: '137***6666',
    teamId: 'T2', teamName: '杨浦二组', doctorName: '李医生',
    status: 'SUSPENDED', signType: 'RENEW',
    validFrom: '2025-06-01', validTo: '2026-05-31',
    tags: ['孕产'], riskColor: 'YELLOW',
    lastServiceDate: '2025-12-01',
    careGapOverdueCount: 1,
    lastFollowupDate: '2025-12-01',
    nextFollowupDate: null,
  },
  {
    contractId: 'C2026005', residentId: 'R005', residentName: '刘明华',
    gender: '男', age: 58, idMasked: '310***7890', phoneMasked: '135***5555',
    teamId: 'T3', teamName: '徐汇一组', doctorName: '陈医生',
    status: 'ACTIVE', signType: 'RENEW',
    validFrom: '2025-04-01', validTo: '2026-03-31',
    tags: ['慢病', '老年'], riskColor: 'RED',
    lastServiceDate: '2026-02-15',
    careGapOverdueCount: 2,
    lastFollowupDate: '2026-02-15',
    nextFollowupDate: '2026-05-15',
  },
  {
    contractId: 'C2026006', residentId: 'R006', residentName: '孙雅云',
    gender: '女', age: 45, idMasked: '310***2345', phoneMasked: '138***4444',
    teamId: 'T3', teamName: '徐汇一组', doctorName: '陈医生',
    status: 'EXPIRED', signType: 'NEW',
    validFrom: '2024-01-01', validTo: '2024-12-31',
    tags: [], riskColor: 'BLUE',
    lastServiceDate: '2024-11-20',
    careGapOverdueCount: 0,
    lastFollowupDate: '2024-11-20',
    nextFollowupDate: null,
  },
];

// ── Helpers ───────────────────────────────────────────────────────────────────

const STATUS_LABEL: Record<Contract['status'], string> = {
  PENDING:    '待生效',
  ACTIVE:     '生效中',
  SUSPENDED:  '已暂停',
  TERMINATED: '已解约',
  EXPIRED:    '到期解约',
};

const STATUS_COLOR: Record<Contract['status'], string> = {
  PENDING:    'bg-blue-100 text-blue-700',
  ACTIVE:     'bg-green-100 text-green-700',
  SUSPENDED:  'bg-yellow-100 text-yellow-700',
  TERMINATED: 'bg-red-100 text-red-700',
  EXPIRED:    'bg-gray-100 text-gray-600',
};

const SIGN_TYPE_LABEL: Record<Contract['signType'], string> = {
  NEW:      '新签',
  RENEW:    '续签',
  TRANSFER: '转签',
};

const RISK_COLOR_MAP: Record<Contract['riskColor'], string> = {
  RED:    'bg-red-500',
  YELLOW: 'bg-yellow-400',
  BLUE:   'bg-blue-400',
};

const RISK_LABEL: Record<Contract['riskColor'], string> = {
  RED:    '红色',
  YELLOW: '黄色',
  BLUE:   '蓝色',
};

function genId(): string {
  return 'C' + Date.now().toString().slice(-8);
}

// ── Toast ─────────────────────────────────────────────────────────────────────

interface ToastItem { id: number; message: string; type: 'success' | 'error' }

function Toast({ items, onRemove }: { items: ToastItem[]; onRemove: (id: number) => void }) {
  return (
    <div className="fixed top-5 right-5 z-[200] flex flex-col gap-2 pointer-events-none">
      {items.map(t => (
        <div
          key={t.id}
          className={`flex items-center gap-2 px-4 py-3 rounded-lg shadow-lg text-sm font-medium pointer-events-auto
            ${t.type === 'success' ? 'bg-green-600 text-white' : 'bg-red-600 text-white'}`}
        >
          <Check size={16} />
          {t.message}
          <button className="ml-2 opacity-70 hover:opacity-100" onClick={() => onRemove(t.id)}>
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}

// ── Confirm Dialog ────────────────────────────────────────────────────────────

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  body: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

function ConfirmDialog({ open, title, body, confirmLabel = '确认', danger, onConfirm, onCancel }: ConfirmDialogProps) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-xl shadow-2xl w-[360px] p-6">
        <h3 className="text-base font-semibold text-gray-900 mb-2">{title}</h3>
        <p className="text-sm text-gray-600 mb-6">{body}</p>
        <div className="flex justify-end gap-3">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-sm rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50"
          >
            取消
          </button>
          <button
            onClick={onConfirm}
            className={`px-4 py-2 text-sm rounded-lg font-medium text-white
              ${danger ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-700'}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Create Contract Modal ─────────────────────────────────────────────────────

interface CreateForm {
  residentName: string;
  teamName: string;
  doctorName: string;
  signType: Contract['signType'];
  validFrom: string;
  validTo: string;
}

const EMPTY_FORM: CreateForm = {
  residentName: '',
  teamName: '杨浦一组',
  doctorName: '',
  signType: 'NEW',
  validFrom: '',
  validTo: '',
};

const TEAMS = ['杨浦一组', '杨浦二组', '徐汇一组'];

function CreateModal({
  open,
  onClose,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  onSubmit: (form: CreateForm) => void;
}) {
  const [form, setForm] = useState<CreateForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof CreateForm, string>>>({});

  useEffect(() => {
    if (open) { setForm(EMPTY_FORM); setErrors({}); }
  }, [open]);

  function set<K extends keyof CreateForm>(k: K, v: CreateForm[K]) {
    setForm(prev => ({ ...prev, [k]: v }));
    setErrors(prev => ({ ...prev, [k]: undefined }));
  }

  function validate(): boolean {
    const e: typeof errors = {};
    if (!form.residentName.trim()) e.residentName = '必填';
    if (!form.doctorName.trim()) e.doctorName = '必填';
    if (!form.validFrom) e.validFrom = '必填';
    if (!form.validTo) e.validTo = '必填';
    if (form.validFrom && form.validTo && form.validTo < form.validFrom) {
      e.validTo = '结束日期不能早于开始日期';
    }
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (validate()) onSubmit(form);
  }

  if (!open) return null;

  const field = (label: string, key: keyof CreateForm, el: React.ReactNode) => (
    <div>
      <label className="block text-xs font-medium text-gray-700 mb-1">{label}</label>
      {el}
      {errors[key] && <p className="text-xs text-red-500 mt-0.5">{errors[key]}</p>}
    </div>
  );

  const inputCls = (k: keyof CreateForm) =>
    `w-full px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500
    ${errors[k] ? 'border-red-400' : 'border-gray-300'}`;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-xl shadow-2xl w-[480px] max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-base font-semibold text-gray-900 flex items-center gap-2">
            <FileText size={18} className="text-blue-600" /> 新建签约
          </h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 grid grid-cols-2 gap-4">
          {field('居民姓名 *', 'residentName',
            <input
              className={inputCls('residentName')}
              value={form.residentName}
              onChange={e => set('residentName', e.target.value)}
              placeholder="请输入姓名"
            />
          )}
          {field('归属团队 *', 'teamName',
            <select
              className={inputCls('teamName')}
              value={form.teamName}
              onChange={e => set('teamName', e.target.value)}
            >
              {TEAMS.map(t => <option key={t}>{t}</option>)}
            </select>
          )}
          {field('医生 *', 'doctorName',
            <input
              className={inputCls('doctorName')}
              value={form.doctorName}
              onChange={e => set('doctorName', e.target.value)}
              placeholder="请输入医生姓名"
            />
          )}
          {field('签约类型 *', 'signType',
            <select
              className={inputCls('signType')}
              value={form.signType}
              onChange={e => set('signType', e.target.value as Contract['signType'])}
            >
              <option value="NEW">NEW — 新签</option>
              <option value="RENEW">RENEW — 续签</option>
              <option value="TRANSFER">TRANSFER — 转签</option>
            </select>
          )}
          {field('有效期开始 *', 'validFrom',
            <input
              type="date"
              className={inputCls('validFrom')}
              value={form.validFrom}
              onChange={e => set('validFrom', e.target.value)}
            />
          )}
          {field('有效期结束 *', 'validTo',
            <input
              type="date"
              className={inputCls('validTo')}
              value={form.validTo}
              onChange={e => set('validTo', e.target.value)}
            />
          )}
          <div className="col-span-2 flex justify-end gap-3 pt-2 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50"
            >
              取消
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-sm rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium"
            >
              保存
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Detail Drawer ─────────────────────────────────────────────────────────────

interface DrawerAction {
  label: string;
  icon: React.ReactNode;
  className: string;
  onClick: () => void;
}

function DetailDrawer({
  contract,
  onClose,
  actions,
}: {
  contract: Contract | null;
  onClose: () => void;
  actions: DrawerAction[];
}) {
  if (!contract) return null;

  const row = (label: string, value: React.ReactNode) => (
    <div className="flex items-start py-2.5 border-b border-gray-50 last:border-0">
      <span className="w-28 text-xs text-gray-500 flex-shrink-0 pt-0.5">{label}</span>
      <span className="text-sm text-gray-900">{value ?? '—'}</span>
    </div>
  );

  return (
    <div className="fixed inset-0 z-[100] flex justify-end">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative bg-white w-[420px] h-full shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 bg-gray-50">
          <div>
            <h2 className="text-base font-semibold text-gray-900">{contract.residentName}</h2>
            <p className="text-xs text-gray-500 mt-0.5">{contract.contractId}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-700"><X size={20} /></button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Status Badge */}
          <div className="flex items-center gap-2">
            <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${STATUS_COLOR[contract.status]}`}>
              {STATUS_LABEL[contract.status]}
            </span>
            <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-600">
              {SIGN_TYPE_LABEL[contract.signType]}
            </span>
            <div className={`w-2.5 h-2.5 rounded-full ${RISK_COLOR_MAP[contract.riskColor]}`} />
            <span className="text-xs text-gray-500">{RISK_LABEL[contract.riskColor]}风险</span>
          </div>

          {/* Section: 基本信息 */}
          <div>
            <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-1">
              <User size={12} /> 基本信息
            </h3>
            <div className="bg-gray-50 rounded-lg px-4 py-1">
              {row('性别 / 年龄', `${contract.gender} / ${contract.age}岁`)}
              {row('手机号', contract.phoneMasked)}
              {row('身份证', (contract as Contract & { idMasked?: string }).idMasked ?? '—')}
            </div>
          </div>

          {/* Section: 签约信息 */}
          <div>
            <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-1">
              <Shield size={12} /> 签约信息
            </h3>
            <div className="bg-gray-50 rounded-lg px-4 py-1">
              {row('归属团队', contract.teamName)}
              {row('签约医生', contract.doctorName)}
              {row('有效期', `${contract.validFrom} 至 ${contract.validTo}`)}
            </div>
          </div>

          {/* Section: 标签 */}
          {contract.tags.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-1">
                <Tag size={12} /> 人群标签
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {contract.tags.map(t => (
                  <span key={t} className="px-2.5 py-1 rounded-full text-xs bg-blue-50 text-blue-700 font-medium">{t}</span>
                ))}
              </div>
            </div>
          )}

          {/* Section: Care Gap & 随访 */}
          <div>
            <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2 flex items-center gap-1">
              <CalendarDays size={12} /> Care Gap 与随访
            </h3>
            <div className="bg-gray-50 rounded-lg px-4 py-1">
              {row('Care Gap 逾期',
                contract.careGapOverdueCount > 0
                  ? <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-700">
                      <AlertTriangle size={11} /> {contract.careGapOverdueCount} 项逾期
                    </span>
                  : <span className="text-green-600 text-xs font-medium">无逾期</span>
              )}
              {row('最近随访', contract.lastFollowupDate ?? '暂无记录')}
              {row('下次随访', contract.nextFollowupDate ?? '未安排')}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="px-5 py-4 border-t border-gray-100 flex flex-wrap gap-2">
          {actions.map((a, i) => (
            <button
              key={i}
              onClick={a.onClick}
              className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg ${a.className}`}
            >
              {a.icon} {a.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function MedContracts() {
  const [contracts, setContracts] = useState<Contract[]>(SEED_CONTRACTS);
  const [loading, setLoading] = useState(true);
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState<Contract['status'] | 'ALL'>('ALL');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Modals / drawers
  const [showCreate, setShowCreate] = useState(false);
  const [drawerContract, setDrawerContract] = useState<Contract | null>(null);

  // Confirm dialog state
  const [confirm, setConfirm] = useState<{
    open: boolean; title: string; body: string; danger?: boolean;
    onConfirm: () => void;
  }>({ open: false, title: '', body: '', onConfirm: () => {} });

  // ── Load initial data ──────────────────────────────────────────────────────

  useEffect(() => {
    setLoading(true);
    getMedContracts()
      .then(data => {
        if (data && data.length > 0) {
          // Merge api data with defaults for extended fields
          const enriched = data.map((c, i) => ({
            ...SEED_CONTRACTS[i % SEED_CONTRACTS.length],
            ...c,
          }));
          setContracts(enriched);
        }
      })
      .catch(() => {/* keep seed data */})
      .finally(() => setLoading(false));
  }, []);

  // ── Toast helpers ──────────────────────────────────────────────────────────

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3000);
  }, []);

  const removeToast = useCallback((id: number) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  // ── Confirm helper ─────────────────────────────────────────────────────────

  function openConfirm(title: string, body: string, onConfirm: () => void, danger = false) {
    setConfirm({ open: true, title, body, danger, onConfirm });
  }

  function closeConfirm() {
    setConfirm(c => ({ ...c, open: false }));
  }

  // ── Stats ──────────────────────────────────────────────────────────────────

  const stats = useMemo(() => ({
    ALL:        contracts.length,
    ACTIVE:     contracts.filter(c => c.status === 'ACTIVE').length,
    PENDING:    contracts.filter(c => c.status === 'PENDING').length,
    SUSPENDED:  contracts.filter(c => c.status === 'SUSPENDED').length,
    EXPIRED:    contracts.filter(c => c.status === 'EXPIRED' || c.status === 'TERMINATED').length,
  }), [contracts]);

  // ── Filtered list ──────────────────────────────────────────────────────────

  const filtered = useMemo(() => {
    return contracts.filter(c => {
      const matchStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'EXPIRED' ? (c.status === 'EXPIRED' || c.status === 'TERMINATED') : c.status === statusFilter);
      const q = searchText.toLowerCase();
      const matchSearch =
        !q ||
        c.residentName.includes(q) ||
        c.contractId.toLowerCase().includes(q) ||
        c.doctorName.includes(q) ||
        c.teamName.includes(q);
      return matchStatus && matchSearch;
    });
  }, [contracts, statusFilter, searchText]);

  // ── Selection helpers ──────────────────────────────────────────────────────

  const allSelected = filtered.length > 0 && filtered.every(c => selected.has(c.contractId));
  const someSelected = filtered.some(c => selected.has(c.contractId));

  function toggleAll() {
    if (allSelected) {
      setSelected(prev => { const s = new Set(prev); filtered.forEach(c => s.delete(c.contractId)); return s; });
    } else {
      setSelected(prev => { const s = new Set(prev); filtered.forEach(c => s.add(c.contractId)); return s; });
    }
  }

  function toggleOne(id: string) {
    setSelected(prev => { const s = new Set(prev); s.has(id) ? s.delete(id) : s.add(id); return s; });
  }

  const selectedCount = [...selected].filter(id => filtered.some(c => c.contractId === id)).length;

  // ── CRUD actions ───────────────────────────────────────────────────────────

  function handleCreate(form: CreateForm) {
    const teamId = TEAMS.indexOf(form.teamName) >= 0 ? `T${TEAMS.indexOf(form.teamName) + 1}` : 'T1';
    const newC: Contract = {
      contractId: genId(),
      residentId: 'R' + Date.now(),
      residentName: form.residentName,
      gender: '男',
      age: 0,
      idMasked: '—',
      phoneMasked: '—',
      teamId,
      teamName: form.teamName,
      doctorName: form.doctorName,
      status: 'PENDING',
      signType: form.signType,
      validFrom: form.validFrom,
      validTo: form.validTo,
      tags: [],
      riskColor: 'BLUE',
      lastServiceDate: null,
      careGapOverdueCount: 0,
      lastFollowupDate: null,
      nextFollowupDate: null,
    };
    setContracts(prev => [newC, ...prev]);
    setShowCreate(false);
    showToast('新建签约成功');
  }

  function handleRenew(c: Contract) {
    openConfirm(
      '确认续签',
      `确认为 ${c.residentName} 续签合约？有效期延长1年。`,
      () => {
        const newTo = new Date(c.validTo);
        newTo.setFullYear(newTo.getFullYear() + 1);
        setContracts(prev => prev.map(x => x.contractId === c.contractId
          ? { ...x, status: 'ACTIVE', validTo: newTo.toISOString().slice(0, 10) }
          : x
        ));
        closeConfirm();
        setDrawerContract(null);
        showToast('续签成功');
      },
    );
  }

  function handleSuspend(c: Contract) {
    openConfirm(
      '暂停签约',
      `确认暂停 ${c.residentName} 的合约？暂停后可再次激活。`,
      () => {
        setContracts(prev => prev.map(x => x.contractId === c.contractId ? { ...x, status: 'SUSPENDED' } : x));
        closeConfirm();
        setDrawerContract(null);
        showToast(`已暂停 ${c.residentName} 的签约`);
      },
      false,
    );
  }

  function handleTerminate(c: Contract) {
    openConfirm(
      '解约确认',
      `确认解约 ${c.residentName} 的合约？此操作不可撤销。`,
      () => {
        setContracts(prev => prev.map(x => x.contractId === c.contractId ? { ...x, status: 'TERMINATED' } : x));
        closeConfirm();
        setDrawerContract(null);
        showToast(`已解约 ${c.residentName}`);
      },
      true,
    );
  }

  function handleTransferTeam(c: Contract) {
    openConfirm(
      '变更团队',
      `确认变更 ${c.residentName} 的归属团队？变更后需重新指定医生。`,
      () => {
        closeConfirm();
        setDrawerContract(null);
        showToast('团队变更申请已提交');
      },
    );
  }

  function handleBatchSuspend() {
    const ids = [...selected].filter(id => filtered.some(c => c.contractId === id));
    openConfirm(
      '批量暂停',
      `确认批量暂停已选的 ${ids.length} 条签约记录？`,
      () => {
        setContracts(prev => prev.map(x => ids.includes(x.contractId) ? { ...x, status: 'SUSPENDED' } : x));
        setSelected(new Set());
        closeConfirm();
        showToast(`已批量暂停 ${ids.length} 条签约`);
      },
    );
  }

  function handleBatchTerminate() {
    const ids = [...selected].filter(id => filtered.some(c => c.contractId === id));
    openConfirm(
      '批量解约',
      `确认批量解约已选的 ${ids.length} 条签约记录？此操作不可撤销。`,
      () => {
        setContracts(prev => prev.map(x => ids.includes(x.contractId) ? { ...x, status: 'TERMINATED' } : x));
        setSelected(new Set());
        closeConfirm();
        showToast(`已批量解约 ${ids.length} 条签约`);
      },
      true,
    );
  }

  // ── Drawer actions for current contract ────────────────────────────────────

  const drawerActions: DrawerAction[] = drawerContract
    ? [
        {
          label: '续签',
          icon: <RefreshCw size={13} />,
          className: 'bg-blue-50 text-blue-700 hover:bg-blue-100',
          onClick: () => handleRenew(drawerContract),
        },
        {
          label: '暂停',
          icon: <Pause size={13} />,
          className: 'bg-yellow-50 text-yellow-700 hover:bg-yellow-100',
          onClick: () => handleSuspend(drawerContract),
        },
        {
          label: '解约',
          icon: <Slash size={13} />,
          className: 'bg-red-50 text-red-700 hover:bg-red-100',
          onClick: () => handleTerminate(drawerContract),
        },
        {
          label: '变更团队',
          icon: <ArrowRightLeft size={13} />,
          className: 'bg-gray-100 text-gray-700 hover:bg-gray-200',
          onClick: () => handleTransferTeam(drawerContract),
        },
      ]
    : [];

  // ── Stats tab config ────────────────────────────────────────────────────────

  const statCards = [
    { key: 'ALL',       label: '全部',   count: stats.ALL,       color: 'text-gray-700',  bg: 'bg-gray-50' },
    { key: 'ACTIVE',    label: '生效中', count: stats.ACTIVE,    color: 'text-green-700', bg: 'bg-green-50' },
    { key: 'PENDING',   label: '待生效', count: stats.PENDING,   color: 'text-blue-700',  bg: 'bg-blue-50' },
    { key: 'SUSPENDED', label: '已暂停', count: stats.SUSPENDED, color: 'text-yellow-700',bg: 'bg-yellow-50' },
    { key: 'EXPIRED',   label: '到期解约',count: stats.EXPIRED,  color: 'text-gray-500',  bg: 'bg-gray-50' },
  ] as const;

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="p-6 space-y-5">
      <Toast items={toasts} onRemove={removeToast} />

      <ConfirmDialog
        open={confirm.open}
        title={confirm.title}
        body={confirm.body}
        danger={confirm.danger}
        onConfirm={confirm.onConfirm}
        onCancel={closeConfirm}
      />

      <CreateModal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onSubmit={handleCreate}
      />

      <DetailDrawer
        contract={drawerContract}
        onClose={() => setDrawerContract(null)}
        actions={drawerActions}
      />

      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <FileText size={22} className="text-blue-600" />
            签约台账
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">管理家医签约合约，跟踪签约状态与履约情况</p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors"
        >
          <Plus size={16} /> 新建签约
        </button>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-5 gap-3">
        {statCards.map(sc => (
          <button
            key={sc.key}
            onClick={() => setStatusFilter(sc.key as typeof statusFilter)}
            className={`rounded-xl p-4 text-left transition-all border-2
              ${statusFilter === sc.key
                ? 'border-blue-500 ' + sc.bg + ' shadow-sm'
                : 'border-transparent bg-white hover:border-gray-200'
              }`}
          >
            <p className="text-xs text-gray-500 mb-1">{sc.label}</p>
            <p className={`text-2xl font-bold ${statusFilter === sc.key ? sc.color : 'text-gray-800'}`}>
              {sc.count}
            </p>
          </button>
        ))}
      </div>

      {/* Toolbar */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-50">
          <div className="relative flex-1 max-w-xs">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="搜索居民姓名 / 合约号 / 医生..."
              value={searchText}
              onChange={e => setSearchText(e.target.value)}
            />
          </div>
          {searchText && (
            <button onClick={() => setSearchText('')} className="text-xs text-gray-400 hover:text-gray-600 flex items-center gap-1">
              <X size={13} /> 清空
            </button>
          )}
          <span className="ml-auto text-xs text-gray-400">共 {filtered.length} 条</span>
        </div>

        {/* Batch action bar */}
        {selectedCount > 0 && (
          <div className="flex items-center gap-3 px-4 py-2.5 bg-blue-50 border-b border-blue-100">
            <AlertCircle size={15} className="text-blue-600" />
            <span className="text-sm font-medium text-blue-700">已选 {selectedCount} 条</span>
            <div className="flex items-center gap-2 ml-auto">
              <button
                onClick={handleBatchSuspend}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-yellow-100 text-yellow-700 hover:bg-yellow-200"
              >
                <Pause size={13} /> 批量暂停
              </button>
              <button
                onClick={handleBatchTerminate}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-red-100 text-red-700 hover:bg-red-200"
              >
                <Slash size={13} /> 批量解约
              </button>
              <button
                onClick={() => setSelected(new Set())}
                className="text-xs text-gray-400 hover:text-gray-600 flex items-center gap-1 ml-1"
              >
                <X size={13} /> 取消
              </button>
            </div>
          </div>
        )}

        {/* Table */}
        {loading ? (
          <div className="flex items-center justify-center py-20 text-gray-400 text-sm gap-2">
            <Clock size={16} className="animate-spin" /> 加载中...
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-gray-400 gap-2">
            <Users size={32} className="opacity-30" />
            <p className="text-sm">暂无签约记录</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50/60">
                  <th className="w-10 px-4 py-3 text-center">
                    <button onClick={toggleAll}>
                      {allSelected
                        ? <CheckSquare size={16} className="text-blue-600" />
                        : someSelected
                          ? <CheckSquare size={16} className="text-blue-400 opacity-50" />
                          : <Square size={16} className="text-gray-400" />
                      }
                    </button>
                  </th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-600 whitespace-nowrap">居民</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-600 whitespace-nowrap">团队 / 医生</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-600 whitespace-nowrap">状态</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-600 whitespace-nowrap">签约类型</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-600 whitespace-nowrap">有效期</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-600 whitespace-nowrap">风险</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-600 whitespace-nowrap">Care Gap</th>
                  <th className="px-4 py-3 text-center font-semibold text-gray-600 whitespace-nowrap">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.map(c => (
                  <tr key={c.contractId} className="hover:bg-blue-50/30 transition-colors">
                    {/* Checkbox */}
                    <td className="px-4 py-3 text-center">
                      <button onClick={() => toggleOne(c.contractId)}>
                        {selected.has(c.contractId)
                          ? <CheckSquare size={16} className="text-blue-600" />
                          : <Square size={16} className="text-gray-300" />
                        }
                      </button>
                    </td>

                    {/* 居民 */}
                    <td className="px-4 py-3">
                      <div className="font-medium text-gray-900">{c.residentName}</div>
                      <div className="text-xs text-gray-400 mt-0.5">{c.gender} · {c.age}岁</div>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {c.tags.map(t => (
                          <span key={t} className="px-1.5 py-0.5 rounded text-[10px] bg-indigo-50 text-indigo-600">{t}</span>
                        ))}
                      </div>
                    </td>

                    {/* 团队 / 医生 */}
                    <td className="px-4 py-3">
                      <div className="text-gray-900">{c.teamName}</div>
                      <div className="text-xs text-gray-400 mt-0.5">{c.doctorName}</div>
                    </td>

                    {/* 状态 */}
                    <td className="px-4 py-3">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${STATUS_COLOR[c.status]}`}>
                        {STATUS_LABEL[c.status]}
                      </span>
                    </td>

                    {/* 签约类型 */}
                    <td className="px-4 py-3 text-gray-600">
                      {SIGN_TYPE_LABEL[c.signType]}
                    </td>

                    {/* 有效期 */}
                    <td className="px-4 py-3">
                      <div className="text-xs text-gray-700">{c.validFrom}</div>
                      <div className="text-xs text-gray-400">至 {c.validTo}</div>
                    </td>

                    {/* 风险 */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${RISK_COLOR_MAP[c.riskColor]}`} />
                        <span className="text-xs text-gray-600">{RISK_LABEL[c.riskColor]}</span>
                      </div>
                    </td>

                    {/* Care Gap */}
                    <td className="px-4 py-3">
                      {c.careGapOverdueCount > 0
                        ? <span className="flex items-center gap-1 text-xs text-red-600 font-medium">
                            <AlertTriangle size={12} /> {c.careGapOverdueCount} 项逾期
                          </span>
                        : <span className="text-xs text-gray-400">—</span>
                      }
                    </td>

                    {/* 操作 */}
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => setDrawerContract(c)}
                          className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-700 transition-colors"
                        >
                          详情 <ChevronRight size={12} />
                        </button>
                        {c.status === 'ACTIVE' && (
                          <button
                            onClick={() => handleRenew(c)}
                            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 transition-colors"
                          >
                            <RefreshCw size={12} /> 续签
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
