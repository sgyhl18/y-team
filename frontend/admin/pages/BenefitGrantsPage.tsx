// frontend/admin/pages/BenefitGrantsPage.tsx
import React, { useState, useEffect } from 'react';
import {
  Gift, Plus, Search, RefreshCw, X, Check,
  Star, Coins, Ticket, BadgeDollarSign, Percent,
} from 'lucide-react';
import {
  getAllBenefitGrants, manualGrantBenefit,
  BenefitGrant, ManualGrantRequest,
} from '../api';

// ─── Helpers ──────────────────────────────────────────────────────────────────

type StatusFilter = 'ALL' | 'GRANTED' | 'REDEEMED' | 'EXPIRED' | 'CANCELLED';
type SourceFilter = 'ALL' | 'MILESTONE' | 'TASK' | 'SIGNUP' | 'MANUAL' | 'CARE_GAP';

const STATUS_BADGE: Record<BenefitGrant['status'], { label: string; cls: string }> = {
  GRANTED:   { label: '已发放', cls: 'bg-green-100 text-green-700' },
  REDEEMED:  { label: '已兑换', cls: 'bg-blue-100 text-blue-700' },
  EXPIRED:   { label: '已过期', cls: 'bg-gray-100 text-gray-500' },
  CANCELLED: { label: '已撤销', cls: 'bg-red-100 text-red-600' },
};

const SOURCE_BADGE: Record<BenefitGrant['sourceType'], { label: string; cls: string }> = {
  MILESTONE: { label: '里程碑', cls: 'bg-purple-100 text-purple-700' },
  TASK:      { label: '健康任务', cls: 'bg-green-100 text-green-700' },
  SIGNUP:    { label: '签约激励', cls: 'bg-blue-100 text-blue-700' },
  MANUAL:    { label: '手动补录', cls: 'bg-orange-100 text-orange-700' },
  CARE_GAP:  { label: 'Care Gap', cls: 'bg-red-100 text-red-700' },
};

const GRANT_TYPE_DISPLAY: Record<BenefitGrant['grantType'], { label: string; cls: string; Icon: React.FC<{ className?: string }> }> = {
  POINTS:           { label: '积分',   cls: 'text-yellow-600', Icon: Coins },
  VOUCHER:          { label: '代金券', cls: 'text-pink-600',   Icon: Ticket },
  CASH_BACK:        { label: '现金返', cls: 'text-green-600',  Icon: BadgeDollarSign },
  PREMIUM_DISCOUNT: { label: '保费减免', cls: 'text-blue-600', Icon: Percent },
};

const PERSONA_OPTIONS = [
  { key: 'li_main',   name: '李健' },
  { key: 'li_father', name: '李父' },
  { key: 'li_mother', name: '李母' },
];

const GRANT_TYPE_OPTIONS: BenefitGrant['grantType'][] = ['POINTS', 'VOUCHER', 'CASH_BACK', 'PREMIUM_DISCOUNT'];

function fmtDate(iso: string) {
  return iso ? iso.slice(0, 10) : '--';
}

// ─── Manual Grant Modal ───────────────────────────────────────────────────────

interface GrantModalProps {
  onClose: () => void;
  onSubmit: (req: ManualGrantRequest) => Promise<void>;
}

const GrantModal: React.FC<GrantModalProps> = ({ onClose, onSubmit }) => {
  const [form, setForm] = useState<ManualGrantRequest>({
    personaKey: 'li_main',
    personaName: '李健',
    grantType: 'POINTS',
    amount: 0,
    description: '',
    expiresAt: '',
    adminNote: '',
  });
  const [saving, setSaving] = useState(false);

  const handlePersonaChange = (key: string) => {
    const opt = PERSONA_OPTIONS.find(p => p.key === key);
    setForm(f => ({ ...f, personaKey: key, personaName: opt?.name ?? key }));
  };

  const handleSubmit = async () => {
    if (!form.description.trim() || form.amount <= 0) return;
    setSaving(true);
    await onSubmit(form);
    setSaving(false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
            <Gift className="w-5 h-5 text-orange-500" />
            手动发放权益
          </h2>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-100">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <div className="space-y-4">
          {/* Persona */}
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">参保人</label>
            <select
              value={form.personaKey}
              onChange={e => handlePersonaChange(e.target.value)}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-300"
            >
              {PERSONA_OPTIONS.map(p => (
                <option key={p.key} value={p.key}>{p.name}</option>
              ))}
            </select>
          </div>

          {/* Grant type */}
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">权益类型</label>
            <select
              value={form.grantType}
              onChange={e => setForm(f => ({ ...f, grantType: e.target.value }))}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-300"
            >
              {GRANT_TYPE_OPTIONS.map(gt => (
                <option key={gt} value={gt}>{GRANT_TYPE_DISPLAY[gt].label}</option>
              ))}
            </select>
          </div>

          {/* Amount */}
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              金额 / 积分数
            </label>
            <input
              type="number"
              min={1}
              value={form.amount || ''}
              onChange={e => setForm(f => ({ ...f, amount: Number(e.target.value) }))}
              placeholder="例如：100"
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-300"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">说明</label>
            <input
              type="text"
              value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              placeholder="例如：满意度调研奖励"
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-300"
            />
          </div>

          {/* Expires at */}
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">到期日（选填）</label>
            <input
              type="date"
              value={form.expiresAt ?? ''}
              onChange={e => setForm(f => ({ ...f, expiresAt: e.target.value }))}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-300"
            />
          </div>

          {/* Admin note */}
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">管理员备注（选填）</label>
            <textarea
              rows={2}
              value={form.adminNote ?? ''}
              onChange={e => setForm(f => ({ ...f, adminNote: e.target.value }))}
              placeholder="内部备注，不展示给参保人"
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-300 resize-none"
            />
          </div>
        </div>

        <div className="flex gap-3 mt-6">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-gray-50"
          >
            取消
          </button>
          <button
            onClick={handleSubmit}
            disabled={saving || !form.description.trim() || form.amount <= 0}
            className="flex-1 py-2.5 rounded-xl bg-orange-500 text-white text-sm font-bold hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            确认发放
          </button>
        </div>
      </div>
    </div>
  );
};

// ─── Main Page ────────────────────────────────────────────────────────────────

const BenefitGrantsPage: React.FC = () => {
  const [grants, setGrants] = useState<BenefitGrant[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('ALL');
  const [search, setSearch] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const data = await getAllBenefitGrants();
      setGrants(data);
    } catch {
      // mock fallback already handled inside getAllBenefitGrants
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleManualGrant = async (req: ManualGrantRequest) => {
    const newGrant = await manualGrantBenefit(req);
    setGrants(prev => [newGrant, ...prev]);
  };

  // ── Stats ──
  const totalCount   = grants.length;
  const monthGrants  = grants.filter(g => g.grantedAt?.startsWith('2026-03')).length;
  const redeemedCount = grants.filter(g => g.status === 'REDEEMED').length;
  const totalPoints  = grants.filter(g => g.grantType === 'POINTS').reduce((s, g) => s + g.amount, 0);

  // ── Filtered list ──
  const filtered = grants.filter(g => {
    if (statusFilter !== 'ALL' && g.status !== statusFilter) return false;
    if (sourceFilter !== 'ALL' && g.sourceType !== sourceFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      const name = (g.personaName ?? '').toLowerCase();
      const no   = g.grantNo.toLowerCase();
      if (!name.includes(q) && !no.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">权益发放台账</h1>
          <p className="text-sm text-gray-500 mt-0.5">记录所有参保人的权益发放情况，支持手动补录</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={load}
            className="flex items-center gap-1.5 px-3 py-2 text-sm border border-gray-200 rounded-lg hover:bg-gray-50 text-gray-600"
          >
            <RefreshCw className="w-4 h-4" />
            刷新
          </button>
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-1.5 px-4 py-2 bg-orange-500 text-white text-sm font-bold rounded-lg hover:bg-orange-600"
          >
            <Plus className="w-4 h-4" />
            手动发放
          </button>
        </div>
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: '总发放笔数', value: totalCount, color: 'text-gray-900', bg: 'bg-white', Icon: Gift },
          { label: '本月发放',   value: monthGrants, color: 'text-blue-600', bg: 'bg-blue-50', Icon: Star },
          { label: '已兑换',     value: redeemedCount, color: 'text-green-600', bg: 'bg-green-50', Icon: Check },
          { label: '积分总量',   value: totalPoints, color: 'text-yellow-600', bg: 'bg-yellow-50', Icon: Coins },
        ].map(({ label, value, color, bg, Icon }) => (
          <div key={label} className={`${bg} rounded-xl border border-gray-100 p-4 flex items-center gap-4 shadow-sm`}>
            <div className={`w-10 h-10 rounded-xl bg-white flex items-center justify-center shadow-sm`}>
              <Icon className={`w-5 h-5 ${color}`} />
            </div>
            <div>
              <p className="text-xs text-gray-500">{label}</p>
              <p className={`text-2xl font-black ${color}`}>{value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Filter bar */}
      <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm flex flex-wrap gap-3 items-center">
        {/* Status filter */}
        <div className="flex gap-1">
          {(['ALL', 'GRANTED', 'REDEEMED', 'EXPIRED', 'CANCELLED'] as StatusFilter[]).map(s => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                statusFilter === s
                  ? 'bg-gray-900 text-white'
                  : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
              }`}
            >
              {s === 'ALL' ? '全部状态' : STATUS_BADGE[s as BenefitGrant['status']].label}
            </button>
          ))}
        </div>

        {/* Source filter */}
        <select
          value={sourceFilter}
          onChange={e => setSourceFilter(e.target.value as SourceFilter)}
          className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs text-gray-700 focus:outline-none focus:ring-2 focus:ring-orange-300"
        >
          <option value="ALL">全部来源</option>
          {(['MILESTONE', 'TASK', 'SIGNUP', 'MANUAL', 'CARE_GAP'] as SourceFilter[]).map(s => (
            <option key={s} value={s}>{SOURCE_BADGE[s as BenefitGrant['sourceType']].label}</option>
          ))}
        </select>

        {/* Search */}
        <div className="flex items-center gap-2 border border-gray-200 rounded-lg px-3 py-1.5 ml-auto">
          <Search className="w-3.5 h-3.5 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="搜索参保人姓名或流水号"
            className="text-xs text-gray-700 outline-none w-44 bg-transparent"
          />
          {search && (
            <button onClick={() => setSearch('')}>
              <X className="w-3.5 h-3.5 text-gray-400" />
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-gray-400 text-sm gap-2">
            <RefreshCw className="w-4 h-4 animate-spin" />
            加载中...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  {['流水号', '参保人', '来源类型', '权益类型', '金额/积分', '说明', '到期日', '状态', '发放时间'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="text-center py-12 text-gray-400 text-sm">暂无数据</td>
                  </tr>
                ) : (
                  filtered.map(g => {
                    const src = SOURCE_BADGE[g.sourceType];
                    const sts = STATUS_BADGE[g.status];
                    const gt  = GRANT_TYPE_DISPLAY[g.grantType];
                    return (
                      <tr key={g.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-4 py-3 font-mono text-xs text-gray-600 whitespace-nowrap">{g.grantNo}</td>
                        <td className="px-4 py-3">
                          <span className="font-semibold text-gray-900">{g.personaName ?? g.personaKey}</span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${src.cls}`}>
                            {src.label}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`flex items-center gap-1 text-xs font-semibold ${gt.cls}`}>
                            <gt.Icon className="w-3.5 h-3.5" />
                            {gt.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-black text-gray-900">{g.amount}</td>
                        <td className="px-4 py-3 text-gray-600 max-w-[200px] truncate" title={g.description}>
                          {g.description ?? '--'}
                        </td>
                        <td className="px-4 py-3 text-gray-500 whitespace-nowrap text-xs">
                          {g.expiresAt ? fmtDate(g.expiresAt) : '--'}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${sts.cls}`}>
                            {sts.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-gray-400 text-xs whitespace-nowrap">
                          {fmtDate(g.grantedAt)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer count */}
        {!loading && filtered.length > 0 && (
          <div className="px-4 py-3 border-t border-gray-100 text-xs text-gray-400">
            共 {filtered.length} 条记录{filtered.length < totalCount ? `（已筛选，共${totalCount}条）` : ''}
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <GrantModal onClose={() => setShowModal(false)} onSubmit={handleManualGrant} />
      )}
    </div>
  );
};

export default BenefitGrantsPage;
