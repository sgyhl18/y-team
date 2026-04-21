import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus, Pencil, Trash2, ToggleLeft, ToggleRight, RefreshCw,
  Loader, Star, Users, ChevronDown, ChevronUp, X, Save,
  ExternalLink, BookOpen, MessageCircle, Gift,
} from 'lucide-react';
import {
  ServiceRule, ServiceRuleInput,
  getServiceRules, createServiceRule, updateServiceRule, toggleServiceRule, deleteServiceRule,
} from '../api';

// ── Helpers ───────────────────────────────────────────────────────────────────

const SERVICE_TYPE_LABELS: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  paid_link:     { label: '付费链接',  color: 'bg-purple-100 text-purple-700', icon: ExternalLink },
  internal_page: { label: '内部页面',  color: 'bg-blue-100 text-blue-700',    icon: BookOpen },
  inquiry:       { label: '人工咨询',  color: 'bg-amber-100 text-amber-700',  icon: MessageCircle },
  free:          { label: '免费',      color: 'bg-emerald-100 text-emerald-700', icon: Gift },
};

const EMPTY_FORM: ServiceRuleInput = {
  triggerScenario: '',
  triggerCondition: null,
  serviceName: '',
  serviceType: 'paid_link',
  shortDesc: null,
  detailDesc: null,
  priceHint: null,
  linkUrl: null,
  internalPage: null,
  socialProofCount: 0,
  avgRating: 5.0,
  priority: 0,
  active: true,
};

function StarRating({ value }: { value: number }) {
  const full = Math.floor(value);
  const half = value - full >= 0.5;
  return (
    <div className="flex items-center gap-0.5">
      {[1,2,3,4,5].map(i => (
        <Star key={i} className={`w-3 h-3 ${
          i <= full ? 'fill-amber-400 text-amber-400'
          : (half && i === full + 1) ? 'fill-amber-200 text-amber-400'
          : 'text-gray-200 fill-gray-200'
        }`} />
      ))}
      <span className="text-[10px] font-bold text-amber-600 ml-0.5">{Number(value).toFixed(1)}</span>
    </div>
  );
}

// ── Edit/Create modal ─────────────────────────────────────────────────────────

interface ModalProps {
  rule: ServiceRule | null;
  onClose: () => void;
  onSaved: () => void;
}

const RuleModal: React.FC<ModalProps> = ({ rule, onClose, onSaved }) => {
  const [form, setForm] = useState<ServiceRuleInput>(rule
    ? {
        triggerScenario: rule.triggerScenario,
        triggerCondition: rule.triggerCondition,
        serviceName: rule.serviceName,
        serviceType: rule.serviceType,
        shortDesc: rule.shortDesc,
        detailDesc: rule.detailDesc,
        priceHint: rule.priceHint,
        linkUrl: rule.linkUrl,
        internalPage: rule.internalPage,
        socialProofCount: rule.socialProofCount,
        avgRating: rule.avgRating,
        priority: rule.priority,
        active: rule.active,
      }
    : { ...EMPTY_FORM }
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = <K extends keyof ServiceRuleInput>(k: K, v: ServiceRuleInput[K]) =>
    setForm(f => ({ ...f, [k]: v }));

  const handleSave = async () => {
    if (!form.triggerScenario.trim() || !form.serviceName.trim()) {
      setError('触发场景和服务名称不能为空');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (rule) {
        await updateServiceRule(rule.id, form);
      } else {
        await createServiceRule(form);
      }
      onSaved();
      onClose();
    } catch (e: any) {
      setError(e.message || '保存失败，请重试');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between rounded-t-2xl z-10">
          <div>
            <h2 className="font-black text-gray-900 text-base">{rule ? '编辑规则' : '新建推荐规则'}</h2>
            <p className="text-xs text-gray-400 mt-0.5">服务推荐规则将在对应触发场景中展示给参保人</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-gray-100 transition-colors">
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-5">
          {/* Trigger section */}
          <fieldset className="space-y-3">
            <legend className="text-xs font-black text-gray-500 uppercase tracking-wider mb-2">触发条件</legend>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-gray-700 mb-1 block">触发场景 *</label>
                <input
                  value={form.triggerScenario}
                  onChange={e => set('triggerScenario', e.target.value)}
                  placeholder="如：挂号预约"
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-700 mb-1 block">附加条件
                  <span className="text-gray-400 font-normal ml-1">（可选）</span>
                </label>
                <input
                  value={form.triggerCondition ?? ''}
                  onChange={e => set('triggerCondition', e.target.value || null)}
                  placeholder="如：severity=high"
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          </fieldset>

          {/* Service info */}
          <fieldset className="space-y-3">
            <legend className="text-xs font-black text-gray-500 uppercase tracking-wider mb-2">服务信息</legend>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-gray-700 mb-1 block">服务名称 *</label>
                <input
                  value={form.serviceName}
                  onChange={e => set('serviceName', e.target.value)}
                  placeholder="如：专业陪诊服务"
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-700 mb-1 block">服务类型</label>
                <select
                  value={form.serviceType}
                  onChange={e => set('serviceType', e.target.value as ServiceRuleInput['serviceType'])}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="paid_link">付费链接</option>
                  <option value="internal_page">内部页面</option>
                  <option value="inquiry">人工咨询</option>
                  <option value="free">免费</option>
                </select>
              </div>
            </div>
            <div>
              <label className="text-xs font-bold text-gray-700 mb-1 block">简短说明
                <span className="text-gray-400 font-normal ml-1">（对话中展示，≤300字）</span>
              </label>
              <input
                value={form.shortDesc ?? ''}
                onChange={e => set('shortDesc', e.target.value || null)}
                placeholder="简洁描述服务价值"
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-gray-700 mb-1 block">详细描述
                <span className="text-gray-400 font-normal ml-1">（服务卡片展示）</span>
              </label>
              <textarea
                value={form.detailDesc ?? ''}
                onChange={e => set('detailDesc', e.target.value || null)}
                placeholder="服务详情、流程说明等"
                rows={3}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-gray-700 mb-1 block">价格提示</label>
                <input
                  value={form.priceHint ?? ''}
                  onChange={e => set('priceHint', e.target.value || null)}
                  placeholder="如：¥298起 / 免费"
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-700 mb-1 block">
                  {form.serviceType === 'internal_page' ? '内部页面 key' : '外部链接 URL'}
                </label>
                <input
                  value={(form.serviceType === 'internal_page' ? form.internalPage : form.linkUrl) ?? ''}
                  onChange={e => {
                    if (form.serviceType === 'internal_page') set('internalPage', e.target.value || null);
                    else set('linkUrl', e.target.value || null);
                  }}
                  placeholder={form.serviceType === 'internal_page' ? 'appointment' : 'https://...'}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          </fieldset>

          {/* Social proof & display */}
          <fieldset className="space-y-3">
            <legend className="text-xs font-black text-gray-500 uppercase tracking-wider mb-2">社会证明 & 排序</legend>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-bold text-gray-700 mb-1 block">本月使用人数</label>
                <input
                  type="number" min={0}
                  value={form.socialProofCount}
                  onChange={e => set('socialProofCount', Number(e.target.value))}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-700 mb-1 block">平均评分（0–5）</label>
                <input
                  type="number" min={0} max={5} step={0.1}
                  value={form.avgRating}
                  onChange={e => set('avgRating', parseFloat(e.target.value) || 0)}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-700 mb-1 block">优先级（小→前）</label>
                <input
                  type="number"
                  value={form.priority}
                  onChange={e => set('priority', Number(e.target.value))}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.active}
                onChange={e => set('active', e.target.checked)}
                className="w-4 h-4 accent-blue-600"
              />
              <span className="text-sm font-medium text-gray-700">启用此规则</span>
            </label>
          </fieldset>

          {error && (
            <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600 font-medium">
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="sticky bottom-0 bg-white border-t border-gray-100 px-6 py-4 flex justify-end gap-3 rounded-b-2xl">
          <button onClick={onClose} className="px-5 py-2.5 rounded-xl border border-gray-200 text-sm font-bold text-gray-600 hover:bg-gray-50 transition-colors">
            取消
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold flex items-center gap-2 hover:bg-blue-700 transition-colors disabled:opacity-60"
          >
            {saving ? <Loader className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {saving ? '保存中…' : '保存规则'}
          </button>
        </div>
      </div>
    </div>
  );
};

// ── Main page ─────────────────────────────────────────────────────────────────

const ServiceRulesPage: React.FC = () => {
  const [rules, setRules] = useState<ServiceRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editTarget, setEditTarget] = useState<ServiceRule | null | 'new'>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [collapsedScenarios, setCollapsedScenarios] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRules(await getServiceRules());
    } catch (e: any) {
      setError(e.message || '加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleToggle = async (rule: ServiceRule) => {
    setTogglingId(rule.id);
    try {
      const res = await toggleServiceRule(rule.id);
      setRules(prev => prev.map(r => r.id === rule.id ? { ...r, active: res.active } : r));
    } catch (e: any) {
      alert('操作失败：' + e.message);
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (rule: ServiceRule) => {
    if (!confirm(`确认删除「${rule.serviceName}」？此操作不可撤销。`)) return;
    setDeletingId(rule.id);
    try {
      await deleteServiceRule(rule.id);
      setRules(prev => prev.filter(r => r.id !== rule.id));
    } catch (e: any) {
      alert('删除失败：' + e.message);
    } finally {
      setDeletingId(null);
    }
  };

  const toggleScenario = (scenario: string) => {
    setCollapsedScenarios(prev => {
      const next = new Set(prev);
      next.has(scenario) ? next.delete(scenario) : next.add(scenario);
      return next;
    });
  };

  // Group by scenario
  const grouped = rules.reduce<Record<string, ServiceRule[]>>((acc, r) => {
    (acc[r.triggerScenario] ??= []).push(r);
    return acc;
  }, {});

  const SCENARIO_COUNT = Object.keys(grouped).length;

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-black text-gray-900">服务推荐规则</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            配置各场景下推荐给参保人的服务卡片（{SCENARIO_COUNT} 个场景，{rules.length} 条规则）
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={load}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 text-sm font-bold text-gray-600 hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            刷新
          </button>
          <button
            onClick={() => setEditTarget('new')}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 text-white text-sm font-bold hover:bg-blue-700 transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />
            新建规则
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600 font-medium flex items-center gap-2">
          {error}
          <button onClick={load} className="ml-auto text-red-500 underline">重试</button>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="flex justify-center py-20 text-gray-400">
          <Loader className="w-8 h-8 animate-spin" />
        </div>
      )}

      {/* Grouped rule cards */}
      {!loading && !error && Object.entries(grouped).map(([scenario, scenarioRules]) => {
        const collapsed = collapsedScenarios.has(scenario);
        const activeCount = scenarioRules.filter(r => r.active).length;
        return (
          <div key={scenario} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            {/* Scenario header */}
            <button
              onClick={() => toggleScenario(scenario)}
              className="w-full flex items-center justify-between px-5 py-4 hover:bg-gray-50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-blue-50 rounded-xl flex items-center justify-center">
                  <span className="text-blue-600 font-black text-xs">{scenarioRules.length}</span>
                </div>
                <div className="text-left">
                  <p className="font-black text-gray-900 text-sm">{scenario}</p>
                  <p className="text-[11px] text-gray-400">{activeCount}/{scenarioRules.length} 条启用</p>
                </div>
              </div>
              {collapsed ? <ChevronDown className="w-4 h-4 text-gray-400" /> : <ChevronUp className="w-4 h-4 text-gray-400" />}
            </button>

            {/* Rules table */}
            {!collapsed && (
              <div className="border-t border-gray-100">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-100">
                      <th className="px-4 py-2.5 text-left text-[10px] font-black text-gray-400 uppercase tracking-wider">服务名称</th>
                      <th className="px-4 py-2.5 text-left text-[10px] font-black text-gray-400 uppercase tracking-wider">类型</th>
                      <th className="px-4 py-2.5 text-left text-[10px] font-black text-gray-400 uppercase tracking-wider">价格</th>
                      <th className="px-4 py-2.5 text-left text-[10px] font-black text-gray-400 uppercase tracking-wider">社会证明</th>
                      <th className="px-4 py-2.5 text-left text-[10px] font-black text-gray-400 uppercase tracking-wider">附加条件</th>
                      <th className="px-4 py-2.5 text-center text-[10px] font-black text-gray-400 uppercase tracking-wider">优先</th>
                      <th className="px-4 py-2.5 text-center text-[10px] font-black text-gray-400 uppercase tracking-wider">状态</th>
                      <th className="px-4 py-2.5 text-right text-[10px] font-black text-gray-400 uppercase tracking-wider">操作</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {scenarioRules.map(rule => {
                      const typeInfo = SERVICE_TYPE_LABELS[rule.serviceType] ?? SERVICE_TYPE_LABELS.free;
                      return (
                        <tr key={rule.id} className={`hover:bg-gray-50 transition-colors ${!rule.active ? 'opacity-50' : ''}`}>
                          {/* Name + desc */}
                          <td className="px-4 py-3">
                            <p className="font-bold text-gray-900">{rule.serviceName}</p>
                            {rule.shortDesc && (
                              <p className="text-[11px] text-gray-400 mt-0.5 line-clamp-1 max-w-[200px]">{rule.shortDesc}</p>
                            )}
                          </td>
                          {/* Type badge */}
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-lg ${typeInfo.color}`}>
                              <typeInfo.icon className="w-3 h-3" />
                              {typeInfo.label}
                            </span>
                          </td>
                          {/* Price */}
                          <td className="px-4 py-3 text-sm font-bold text-gray-700">
                            {rule.priceHint ?? <span className="text-gray-300">—</span>}
                          </td>
                          {/* Social proof */}
                          <td className="px-4 py-3">
                            <div className="space-y-1">
                              <StarRating value={Number(rule.avgRating)} />
                              <div className="flex items-center gap-1">
                                <Users className="w-3 h-3 text-gray-400" />
                                <span className="text-[10px] text-gray-500">{rule.socialProofCount} 人本月</span>
                              </div>
                            </div>
                          </td>
                          {/* Condition */}
                          <td className="px-4 py-3">
                            {rule.triggerCondition
                              ? <code className="text-[10px] bg-gray-100 px-1.5 py-0.5 rounded font-mono text-gray-600">{rule.triggerCondition}</code>
                              : <span className="text-gray-300 text-xs">无</span>
                            }
                          </td>
                          {/* Priority */}
                          <td className="px-4 py-3 text-center text-sm font-bold text-gray-600">{rule.priority}</td>
                          {/* Active toggle */}
                          <td className="px-4 py-3 text-center">
                            <button
                              onClick={() => handleToggle(rule)}
                              disabled={togglingId === rule.id}
                              title={rule.active ? '点击停用' : '点击启用'}
                              className="transition-colors"
                            >
                              {togglingId === rule.id
                                ? <Loader className="w-5 h-5 text-gray-400 animate-spin" />
                                : rule.active
                                  ? <ToggleRight className="w-6 h-6 text-emerald-500" />
                                  : <ToggleLeft className="w-6 h-6 text-gray-300" />
                              }
                            </button>
                          </td>
                          {/* Actions */}
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1">
                              <button
                                onClick={() => setEditTarget(rule)}
                                className="p-1.5 rounded-lg hover:bg-blue-50 text-gray-400 hover:text-blue-600 transition-colors"
                                title="编辑"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDelete(rule)}
                                disabled={deletingId === rule.id}
                                className="p-1.5 rounded-lg hover:bg-red-50 text-gray-400 hover:text-red-500 transition-colors"
                                title="删除"
                              >
                                {deletingId === rule.id
                                  ? <Loader className="w-3.5 h-3.5 animate-spin" />
                                  : <Trash2 className="w-3.5 h-3.5" />
                                }
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })}

      {!loading && !error && rules.length === 0 && (
        <div className="text-center py-20 text-gray-400">
          <p className="text-sm">暂无规则。点击「新建规则」开始配置。</p>
        </div>
      )}

      {/* Modal */}
      {editTarget !== null && (
        <RuleModal
          rule={editTarget === 'new' ? null : editTarget}
          onClose={() => setEditTarget(null)}
          onSaved={load}
        />
      )}
    </div>
  );
};

export default ServiceRulesPage;
