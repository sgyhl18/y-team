import React, { useState, useEffect, useMemo } from 'react';
import {
  getDiseaseRulebooks,
  getBenefitItems,
  getRewardStrategies,
  getBenefitMatrix,
  BenefitItem,
  RewardStrategy,
  BenefitMatrix,
  DiseaseRulebook,
} from '../api';
import { Plus, Search, X, Edit2, Gift } from 'lucide-react';
import { DataLevelBadge } from '../../shared/DataLevelBadge';
import { EmptyView, ErrorView, LoadingView, EMPTY_MESSAGES } from '../../shared/StateViews';

// ── helpers ───────────────────────────────────────────────────────────────────

const TIER_STYLE: Record<string, string> = {
  LOW:  'bg-gray-100 text-gray-700',
  MED:  'bg-amber-100 text-amber-700',
  HIGH: 'bg-red-100 text-red-700',
};
const TIER_LABEL: Record<string, string> = {
  LOW: '基础档', MED: '中档', HIGH: '高档',
};

const POP_TIER_OPTS = [
  { value: 'QUEUE',     label: '标准入队' },
  { value: 'HIGH_RISK', label: '高危重点' },
];
const POP_STYLE: Record<string, { label: string; cls: string }> = {
  QUEUE:     { label: '标准',  cls: 'bg-blue-100 text-blue-700' },
  HIGH_RISK: { label: '高危',  cls: 'bg-red-100 text-red-700' },
};

const DISEASE_TABS: { code: string; label: string }[] = [
  { code: 'HTN_G3_comp',  label: '高血压' },
  { code: 'DM_comp',      label: '糖尿病' },
  { code: 'CHD_PCI_post', label: '冠心病' },
  { code: 'COPD',         label: '慢阻肺' },
  { code: 'STROKE_rehab', label: '脑卒中' },
  { code: 'HEALTHY_ADULT',label: '健康成人' },
  { code: 'CHILDREN',     label: '儿童' },
];

const emptyBenefit = (): BenefitItem => ({
  code: '', name: '', tier: 'LOW', category: '', diseaseCode: '', value: 0, unit: '次', validDays: 30,
});

// ── Tab 1 — 权益库配置 ────────────────────────────────────────────────────────

const BenefitItemsTab: React.FC<{
  items: BenefitItem[];
  onUpdateItems: (items: BenefitItem[]) => void;
}> = ({ items, onUpdateItems }) => {
  const [search, setSearch]       = useState('');
  const [tierFilter, setTierFilter] = useState<string>('ALL');
  const [showForm, setShowForm]   = useState(false);
  const [editItem, setEditItem]   = useState<BenefitItem | null>(null);
  const [formData, setFormData]   = useState<BenefitItem>(emptyBenefit());

  const filtered = useMemo(() => {
    let list = items;
    if (tierFilter !== 'ALL') list = list.filter(i => i.tier === tierFilter);
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(i =>
        i.code.toLowerCase().includes(q) || i.name.toLowerCase().includes(q),
      );
    }
    return list;
  }, [items, tierFilter, search]);

  const countByTier = (t: string) => items.filter(i => i.tier === t).length;

  const openEdit = (item: BenefitItem) => {
    setEditItem(item);
    setFormData({ ...item });
    setShowForm(true);
  };

  const closeForm = () => {
    setEditItem(null);
    setFormData(emptyBenefit());
    setShowForm(false);
  };

  const handleSave = () => {
    if (!formData.code.trim() || !formData.name.trim()) return;
    if (editItem) {
      onUpdateItems(items.map(i => i.code === editItem.code ? { ...formData } : i));
    } else {
      onUpdateItems([...items, { ...formData }]);
    }
    closeForm();
  };

  const sf = (k: keyof BenefitItem, v: any) => setFormData(p => ({ ...p, [k]: v }));

  return (
    <div className="space-y-4">
      {/* stat cards */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: '全部',   count: items.length,       cls: 'bg-blue-50 text-blue-700 border-blue-200' },
          { label: '基础档', count: countByTier('LOW'),  cls: 'bg-gray-50 text-gray-700 border-gray-200' },
          { label: '中档',   count: countByTier('MED'),  cls: 'bg-amber-50 text-amber-700 border-amber-200' },
          { label: '高档',   count: countByTier('HIGH'), cls: 'bg-red-50 text-red-700 border-red-200' },
        ].map(c => (
          <div key={c.label} className={`rounded-lg border px-4 py-3 ${c.cls}`}>
            <p className="text-xs font-medium opacity-75">{c.label}</p>
            <p className="text-2xl font-black mt-0.5">
              {c.count}<span className="text-xs font-medium ml-0.5">项</span>
            </p>
          </div>
        ))}
      </div>

      {/* filter row */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="搜索编码或名称…"
            className="w-full pl-9 pr-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
        <select
          value={tierFilter}
          onChange={e => setTierFilter(e.target.value)}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="ALL">全部档位</option>
          <option value="LOW">基础档</option>
          <option value="MED">中档</option>
          <option value="HIGH">高档</option>
        </select>
        <button
          onClick={() => { setEditItem(null); setFormData(emptyBenefit()); setShowForm(true); }}
          className="ml-auto flex items-center gap-1.5 px-4 py-2 text-sm font-bold bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-4 h-4" />添加权益
        </button>
      </div>

      {/* table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              {['编码', '权益名称', '面向病种', '档位', '类别', '价值', '单位', '有效期(天)', '操作'].map(col => (
                <th key={col} className="px-4 py-3 text-left text-xs font-bold text-gray-400 uppercase tracking-wider">{col}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {filtered.map(item => (
              <tr key={item.code} className="hover:bg-gray-50 transition-colors">
                <td className="px-4 py-3 text-xs font-mono text-gray-600">{item.code}</td>
                <td className="px-4 py-3 text-sm font-medium text-gray-900">{item.name}</td>
                <td className="px-4 py-3 text-xs text-gray-500">
                  {item.diseaseCode
                    ? (DISEASE_TABS.find(d => d.code === item.diseaseCode)?.label ?? item.diseaseCode)
                    : <span className="text-gray-300">通用</span>}
                </td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${TIER_STYLE[item.tier]}`}>
                    {TIER_LABEL[item.tier] ?? item.tier}
                  </span>
                </td>
                <td className="px-4 py-3 text-sm text-gray-600">{item.category}</td>
                <td className="px-4 py-3 text-sm font-bold text-gray-900">{item.value}</td>
                <td className="px-4 py-3 text-sm text-gray-500">{item.unit}</td>
                <td className="px-4 py-3 text-sm text-gray-500">{item.validDays}</td>
                <td className="px-4 py-3">
                  <button onClick={() => openEdit(item)} className="text-blue-600 hover:text-blue-800 transition-colors">
                    <Edit2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={9} className="px-4 py-8 text-center text-sm text-gray-400">暂无匹配数据</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* form modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-gray-900">
                {editItem ? `编辑权益 · ${editItem.code}` : '添加权益'}
              </h3>
              <button onClick={closeForm} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">编码 *</label>
                <input
                  value={formData.code}
                  onChange={e => sf('code', e.target.value)}
                  placeholder="如 B_HTN_LAB_200"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">权益名称 *</label>
                <input
                  value={formData.name}
                  onChange={e => sf('name', e.target.value)}
                  placeholder="如 检测报销额度+200元"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">面向病种</label>
                <select
                  value={formData.diseaseCode ?? ''}
                  onChange={e => sf('diseaseCode', e.target.value)}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">通用（不限病种）</option>
                  {DISEASE_TABS.map(d => (
                    <option key={d.code} value={d.code}>{d.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">档位</label>
                <select
                  value={formData.tier}
                  onChange={e => sf('tier', e.target.value as BenefitItem['tier'])}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="LOW">基础档（LOW）</option>
                  <option value="MED">中档（MED）</option>
                  <option value="HIGH">高档（HIGH）</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-500 mb-1">类别</label>
              <input
                value={formData.category}
                onChange={e => sf('category', e.target.value)}
                placeholder="如 报销/服务/积分/勋章"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">价值</label>
                <input
                  type="number"
                  value={formData.value}
                  onChange={e => sf('value', Number(e.target.value))}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">单位</label>
                <input
                  value={formData.unit}
                  onChange={e => sf('unit', e.target.value)}
                  placeholder="元/次/分"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">有效期(天)</label>
                <input
                  type="number"
                  value={formData.validDays}
                  onChange={e => sf('validDays', Number(e.target.value))}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={closeForm}
                className="px-4 py-2 text-sm font-bold text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >取消</button>
              <button
                onClick={handleSave}
                className="px-4 py-2 text-sm font-bold bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >{editItem ? '保存修改' : '添加'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ── Tab 2 — 奖励策略 ──────────────────────────────────────────────────────────

interface NewStrategyForm {
  code: string;
  name: string;
  diseaseIdx: number;
  milestoneId: string;
  stepId: string;
  populationTier: 'QUEUE' | 'HIGH_RISK';
  benefitCodes: string[];
  totalCapValue: number;
}

const emptyStrategyForm = (): NewStrategyForm => ({
  code: '', name: '', diseaseIdx: 0, milestoneId: '', stepId: '',
  populationTier: 'QUEUE', benefitCodes: [], totalCapValue: 0,
});

const RewardStrategiesTab: React.FC<{
  strategies: RewardStrategy[];
  benefitItems: BenefitItem[];
  rulebooks: DiseaseRulebook[];
  onAddStrategy: (s: RewardStrategy) => void;
}> = ({ strategies, benefitItems, rulebooks, onAddStrategy }) => {
  const [diseaseFilter, setDiseaseFilter] = useState('ALL');
  const [showForm, setShowForm]           = useState(false);
  const [form, setForm]                   = useState<NewStrategyForm>(emptyStrategyForm());

  const filtered = useMemo(() => {
    if (diseaseFilter === 'ALL') return strategies;
    const prefixMap: Record<string, string> = {
      HTN_G3_comp: 'HTN', DM_comp: 'DM', CHD_PCI_post: 'CHD',
      COPD: 'COPD', STROKE_rehab: 'STROKE', HEALTHY_ADULT: 'HA', CHILDREN: 'CHILD',
    };
    const prefix = prefixMap[diseaseFilter] ?? '';
    return strategies.filter(s => s.code.includes(prefix));
  }, [strategies, diseaseFilter]);

  const benefitNameMap = useMemo(() => {
    const m = new Map<string, string>();
    benefitItems.forEach(b => m.set(b.code, b.name));
    return m;
  }, [benefitItems]);

  // cascading selects
  const currentRulebook  = rulebooks[form.diseaseIdx];
  const milestones       = currentRulebook?.milestones ?? [];
  const selectedMs       = milestones.find(ms => ms.milestoneId === form.milestoneId);
  const steps            = selectedMs?.steps ?? [];

  const sf = (k: keyof NewStrategyForm, v: any) => setForm(p => ({ ...p, [k]: v }));

  const toggleBenefitCode = (code: string) =>
    setForm(p => ({
      ...p,
      benefitCodes: (p.benefitCodes ?? []).includes(code)
        ? (p.benefitCodes ?? []).filter(c => c !== code)
        : [...(p.benefitCodes ?? []), code],
    }));

  const handleAdd = () => {
    if (!form.code.trim() || !form.name.trim() || !form.milestoneId || !form.stepId) return;
    onAddStrategy({
      code: form.code.trim(),
      name: form.name.trim(),
      milestoneId: form.milestoneId,
      stepId: form.stepId,
      populationTier: form.populationTier,
      benefitCodes: form.benefitCodes,
      totalCapValue: form.totalCapValue,
    });
    setForm(emptyStrategyForm());
    setShowForm(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <select
          value={diseaseFilter}
          onChange={e => setDiseaseFilter(e.target.value)}
          className="border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="ALL">全部病种</option>
          {DISEASE_TABS.map(d => (
            <option key={d.code} value={d.code}>{d.label}</option>
          ))}
        </select>
        <span className="text-xs text-gray-400">{filtered.length} 条策略</span>

        <button
          onClick={() => setShowForm(true)}
          className="ml-auto flex items-center gap-1.5 px-4 py-2 text-sm font-bold bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-4 h-4" />新建策略
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              {['编码', '策略名称', '里程碑', '步骤', '适用人群', '权益清单', '总上限'].map(col => (
                <th key={col} className="px-4 py-3 text-left text-xs font-bold text-gray-400 uppercase tracking-wider">{col}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {filtered.map(s => (
              <tr key={s.code} className="hover:bg-gray-50 transition-colors">
                <td className="px-4 py-3 text-xs font-mono text-gray-600">{s.code}</td>
                <td className="px-4 py-3 text-sm font-medium text-gray-900">{s.name}</td>
                <td className="px-4 py-3 text-xs text-gray-500 font-mono">{s.milestoneId}</td>
                <td className="px-4 py-3 text-xs text-gray-500 font-mono">{s.stepId}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${POP_STYLE[s.populationTier]?.cls ?? 'bg-gray-100 text-gray-600'}`}>
                    {POP_STYLE[s.populationTier]?.label ?? s.populationTier}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {(s.benefitCodes ?? []).map(bc => (
                      <span key={bc} className="px-1.5 py-0.5 bg-purple-50 text-purple-700 rounded text-[10px] font-medium">
                        {benefitNameMap.get(bc) ?? bc}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="px-4 py-3 text-sm font-bold text-gray-900">
                  {s.totalCapValue > 0 ? s.totalCapValue : '--'}
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-sm text-gray-400">暂无匹配数据</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* new strategy modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-lg p-6 space-y-3 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-gray-900 flex items-center gap-2">
                <Gift className="w-4 h-4 text-purple-600" />新建奖励策略
              </h3>
              <button onClick={() => setShowForm(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">策略编码 *</label>
                <input
                  value={form.code}
                  onChange={e => sf('code', e.target.value)}
                  placeholder="如 STR_HTN_L2_M1"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">策略名称 *</label>
                <input
                  value={form.name}
                  onChange={e => sf('name', e.target.value)}
                  placeholder="如 高血压入组达标策略"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* cascading disease → milestone → step */}
            <div>
              <label className="block text-xs font-bold text-gray-500 mb-1">所属病种</label>
              <select
                value={form.diseaseIdx}
                onChange={e => { sf('diseaseIdx', Number(e.target.value)); sf('milestoneId', ''); sf('stepId', ''); }}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {DISEASE_TABS.map((d, i) => (
                  <option key={d.code} value={i}>{d.label}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">里程碑 *</label>
                <select
                  value={form.milestoneId}
                  onChange={e => { sf('milestoneId', e.target.value); sf('stepId', ''); }}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">— 选择里程碑 —</option>
                  {milestones.map(ms => (
                    <option key={ms.milestoneId} value={ms.milestoneId}>{ms.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">步骤 *</label>
                <select
                  value={form.stepId}
                  onChange={e => sf('stepId', e.target.value)}
                  disabled={!form.milestoneId}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
                >
                  <option value="">— 选择步骤 —</option>
                  {steps.map((step, i) => (
                    <option key={step.stepId} value={step.stepId}>第{i + 1}步：{step.taskName}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-500 mb-1">适用人群</label>
              <select
                value={form.populationTier}
                onChange={e => sf('populationTier', e.target.value as 'QUEUE' | 'HIGH_RISK')}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {POP_TIER_OPTS.map(o => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-500 mb-1">包含权益项（可多选）</label>
              <div className="border border-gray-200 rounded-lg p-2 max-h-36 overflow-y-auto space-y-1">
                {benefitItems.length === 0 && (
                  <p className="text-xs text-gray-400 py-2 text-center">暂无权益项，请先在权益库添加</p>
                )}
                {benefitItems.map(b => (
                  <label key={b.code} className="flex items-center gap-2 px-2 py-1 rounded hover:bg-gray-50 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={(form.benefitCodes ?? []).includes(b.code)}
                      onChange={() => toggleBenefitCode(b.code)}
                      className="rounded"
                    />
                    <span className="text-xs font-medium text-gray-700">{b.name}</span>
                    <span className="text-[10px] text-gray-400 ml-auto font-mono">{b.code}</span>
                  </label>
                ))}
              </div>
              {(form.benefitCodes ?? []).length > 0 && (
                <p className="text-xs text-blue-600 mt-1">已选 {(form.benefitCodes ?? []).length} 项</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-500 mb-1">总上限价值（选填）</label>
              <input
                type="number"
                value={form.totalCapValue}
                onChange={e => sf('totalCapValue', Number(e.target.value))}
                className="w-32 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
              <button
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-sm font-bold text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >取消</button>
              <button
                onClick={handleAdd}
                disabled={!form.code || !form.name || !form.milestoneId || !form.stepId}
                className="px-4 py-2 text-sm font-bold bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
              >创建策略</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ── Tab 3 — 权益矩阵 ──────────────────────────────────────────────────────────

const BenefitMatrixTab: React.FC<{
  matrix: BenefitMatrix[];
  rulebooks: DiseaseRulebook[];
  strategies: RewardStrategy[];
  benefitItems: BenefitItem[];
}> = ({ matrix, rulebooks, strategies, benefitItems }) => {
  const [diseaseIdx, setDiseaseIdx] = useState(0);
  const [tooltip, setTooltip] = useState<{
    x: number; y: number; tip: { name: string; items: string[] };
  } | null>(null);

  const currentBook = rulebooks[diseaseIdx];
  if (!currentBook) return <p className="text-sm text-gray-400">暂无数据</p>;

  const popTags = currentBook.queueRules.map(q => q.code);

  // columns: use Chinese milestone name + step ordinal
  const msStepCols = useMemo(() => {
    const cols: { milestoneId: string; stepId: string; msName: string; stepLabel: string }[] = [];
    const seen = new Set<string>();
    currentBook.milestones.forEach(ms => {
      ms.steps.forEach((step, stepIdx) => {
        const key = `${ms.milestoneId}|${step.stepId}`;
        if (!seen.has(key)) {
          seen.add(key);
          cols.push({
            milestoneId: ms.milestoneId,
            stepId: step.stepId,
            msName: ms.name,
            stepLabel: `第 ${stepIdx + 1} 步`,
          });
        }
      });
    });
    return cols;
  }, [currentBook]);

  const diseaseMatrix = useMemo(() => {
    const tagSet = new Set(popTags);
    return matrix.filter(m => tagSet.has(m.populationTag));
  }, [matrix, popTags]);

  const lookup = useMemo(() => {
    const map = new Map<string, string>();
    diseaseMatrix.forEach(m => {
      map.set(`${m.populationTag}|${m.milestoneId}|${m.stepId}`, m.rewardStrategyCode);
    });
    return map;
  }, [diseaseMatrix]);

  const strategyTooltipMap = useMemo(() => {
    const benefitMap = new Map<string, BenefitItem>();
    benefitItems.forEach(b => benefitMap.set(b.code, b));
    const map = new Map<string, { name: string; items: string[] }>();
    strategies.forEach(s => {
      const items = (s.benefitCodes ?? []).map(bc => {
        const b = benefitMap.get(bc);
        if (!b) return bc;
        if (b.unit === '分' || b.unit === '积分') return `积分 ×${b.value}`;
        return `${b.name} ${b.value}${b.unit}`;
      });
      map.set(s.code, { name: s.name, items });
    });
    return map;
  }, [strategies, benefitItems]);

  const tagTier = (tag: string) =>
    currentBook.queueRules.find(q => q.code === tag)?.tier ?? 'QUEUE';

  const handleMouseEnter = (e: React.MouseEvent<HTMLSpanElement>, tip: { name: string; items: string[] }) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setTooltip({ x: rect.left + rect.width / 2, y: rect.bottom + 10, tip });
  };

  return (
    <div className="space-y-4">
      {/* disease tabs */}
      <div className="flex gap-1 bg-gray-100 rounded-lg p-1">
        {DISEASE_TABS.map((d, i) => (
          <button
            key={d.code}
            onClick={() => setDiseaseIdx(i)}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
              diseaseIdx === i ? 'bg-white text-blue-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {d.label}
          </button>
        ))}
      </div>

      {/* matrix table — overflow-visible so fixed tooltip works */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-x-auto">
        <table className="w-full min-w-[800px]">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              <th className="px-4 py-3 text-left text-xs font-bold text-gray-400 uppercase tracking-wider sticky left-0 bg-gray-50 z-10">
                人群标签
              </th>
              {msStepCols.map(col => (
                <th key={`${col.milestoneId}|${col.stepId}`} className="px-3 py-2 text-center text-[11px] font-bold text-gray-500 whitespace-nowrap">
                  <div>{col.msName}</div>
                  <div className="text-gray-400 font-normal text-[10px]">{col.stepLabel}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {popTags.map(tag => {
              const tier = tagTier(tag);
              return (
                <tr key={tag} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 text-xs font-mono text-gray-700 sticky left-0 bg-white z-10 whitespace-nowrap">
                    <span className={`mr-2 px-1.5 py-0.5 rounded text-[10px] font-bold ${POP_STYLE[tier]?.cls ?? 'bg-gray-100 text-gray-600'}`}>
                      {POP_STYLE[tier]?.label ?? tier}
                    </span>
                    {tag}
                  </td>
                  {msStepCols.map(col => {
                    const code = lookup.get(`${tag}|${col.milestoneId}|${col.stepId}`);
                    const tip  = code ? strategyTooltipMap.get(code) : undefined;
                    return (
                      <td key={`${col.milestoneId}|${col.stepId}`} className="px-3 py-3 text-center">
                        {code ? (
                          <span
                            className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold cursor-default ${
                              tier === 'QUEUE' ? 'bg-amber-100 text-amber-700' : 'bg-orange-100 text-orange-700'
                            }`}
                            onMouseEnter={tip ? e => handleMouseEnter(e, tip) : undefined}
                            onMouseLeave={() => setTooltip(null)}
                          >
                            {code}
                          </span>
                        ) : (
                          <span className="text-gray-300 text-xs">--</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
            {popTags.length === 0 && (
              <tr>
                <td colSpan={msStepCols.length + 1} className="px-4 py-8 text-center text-sm text-gray-400">
                  该病种暂无人群标签
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* fixed-position tooltip — bypasses all overflow clipping */}
      {tooltip && (
        <div
          className="fixed z-[9999] bg-white border border-gray-200 rounded-lg shadow-xl p-3 text-xs text-left pointer-events-none"
          style={{
            left: tooltip.x,
            top: tooltip.y,
            transform: 'translateX(-50%)',
            minWidth: '180px',
            maxWidth: '240px',
          }}
        >
          <p className="font-bold text-gray-800 mb-1">{tooltip.tip.name}</p>
          {tooltip.tip.items.map((item, i) => (
            <p key={i} className="text-gray-600 leading-relaxed">• {item}</p>
          ))}
        </div>
      )}
    </div>
  );
};

// ── Main Page ─────────────────────────────────────────────────────────────────

type TabKey = 'benefit-items' | 'reward-strategies' | 'benefit-matrix';

const TAB_CONFIG: { key: TabKey; label: string }[] = [
  { key: 'benefit-items',     label: '权益库配置' },
  { key: 'reward-strategies', label: '奖励策略' },
  { key: 'benefit-matrix',    label: '权益矩阵' },
];

const IncentiveSystemPage: React.FC = () => {
  const [tab, setTab]               = useState<TabKey>('benefit-items');
  const [rulebooks, setRulebooks]   = useState<DiseaseRulebook[]>([]);
  const [benefitItems, setBenefitItems] = useState<BenefitItem[]>([]);
  const [strategies, setStrategies] = useState<RewardStrategy[]>([]);
  const [matrix, setMatrix]         = useState<BenefitMatrix[]>([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState(false);

  useEffect(() => {
    Promise.all([
      getDiseaseRulebooks(),
      getBenefitItems(),
      getRewardStrategies(),
      getBenefitMatrix(),
    ]).then(([rulebooksData, items, strategiesData, matrixData]) => {
      setRulebooks(rulebooksData);
        const map = new Map<string, BenefitItem>();
        items.forEach(i => { if (!map.has(i.code)) map.set(i.code, i); });
        setBenefitItems(Array.from(map.values()));
      setStrategies(strategiesData);
      setMatrix(matrixData);
    }).catch(() => {
      setError(true);
      setRulebooks([]);
      setBenefitItems([]);
      setStrategies([]);
      setMatrix([]);
    }).finally(() => setLoading(false));
  }, []);

  return (
    <div className="p-6 space-y-5">
      <div>
        <div className="flex items-center gap-2">
          <h2 className="text-xl font-black text-gray-900">激励体系配置</h2>
          <DataLevelBadge level="seed" />
        </div>
        <p className="text-sm text-gray-400 mt-0.5">管理权益库、奖励策略与人群-里程碑权益矩阵</p>
      </div>

      {loading ? (
        <LoadingView text="正在加载配置规则" />
      ) : error ? (
        <ErrorView text="配置规则加载失败，请刷新重试" />
      ) : rulebooks.length === 0 && benefitItems.length === 0 && strategies.length === 0 && matrix.length === 0 ? (
        <EmptyView text={EMPTY_MESSAGES.admin.configs} />
      ) : (
        <>

      <div className="flex gap-1 bg-gray-100 rounded-lg p-1 w-fit">
        {TAB_CONFIG.map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 rounded-md text-sm font-bold transition-colors ${
              tab === t.key ? 'bg-white text-blue-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'benefit-items' && (
        <BenefitItemsTab items={benefitItems} onUpdateItems={setBenefitItems} />
      )}
      {tab === 'reward-strategies' && (
        <RewardStrategiesTab
          strategies={strategies}
          benefitItems={benefitItems}
          rulebooks={rulebooks}
          onAddStrategy={s => setStrategies(prev => [...prev, s])}
        />
      )}
      {tab === 'benefit-matrix' && (
        <BenefitMatrixTab
          matrix={matrix}
          rulebooks={rulebooks}
          strategies={strategies}
          benefitItems={benefitItems}
        />
      )}
      </>
      )}
    </div>
  );
};

export default IncentiveSystemPage;
