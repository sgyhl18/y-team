import React, { useState, useEffect, useCallback } from 'react';
import { Plus, Pencil, Trash2, ToggleLeft, ToggleRight, ChevronDown, ChevronRight, X, Save, AlertTriangle } from 'lucide-react';
import { getServiceRules, saveServiceRule, toggleServiceRule, deleteServiceRule, type ServiceRule } from '../api';
import { DataLevelBadge } from '../../shared/DataLevelBadge';
import { EMPTY_MESSAGES, EmptyView, ErrorView, LoadingView } from '../../shared/StateViews';

const SCENARIOS = ['挂号预约', '住院', '出院', '报告异常', '长护评估', '慢病复查', '体检异常'];

const SERVICE_TYPES: Record<string, { label: string; color: string }> = {
  paid_link:     { label: '付费链接', color: 'bg-purple-100 text-purple-700' },
  internal_page: { label: '内部页面', color: 'bg-blue-100 text-blue-700' },
  inquiry:       { label: '人工咨询', color: 'bg-green-100 text-green-700' },
  free:          { label: '免费服务', color: 'bg-gray-100 text-gray-700' },
};

type Rule = ServiceRule;

const emptyRule = (): Rule => ({
  triggerScenario: SCENARIOS[0],
  triggerCondition: '',
  serviceName: '',
  serviceType: 'paid_link',
  shortDesc: '',
  detailDesc: '',
  priceHint: '',
  linkUrl: '',
  internalPage: '',
  priority: 0,
  active: true,
});

const ServiceRulesPage: React.FC = () => {
  const [rules, setRules] = useState<Rule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [collapsedScenarios, setCollapsedScenarios] = useState<Set<string>>(new Set());
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<Rule | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setRules(await getServiceRules());
      setError(null);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const groupedRules = SCENARIOS.reduce<Record<string, Rule[]>>((acc, s) => {
    acc[s] = rules.filter(r => r.triggerScenario === s);
    return acc;
  }, {});

  const toggleScenario = (s: string) => setCollapsedScenarios(prev => {
    const next = new Set(prev);
    next.has(s) ? next.delete(s) : next.add(s);
    return next;
  });

  const openCreate = () => { setEditingRule(emptyRule()); setModalOpen(true); };
  const openEdit = (r: Rule) => { setEditingRule({ ...r }); setModalOpen(true); };
  const closeModal = () => { setModalOpen(false); setEditingRule(null); };

  const saveRule = async () => {
    if (!editingRule) return;
    setSaving(true);
    try {
      await saveServiceRule(editingRule);
      await load();
      closeModal();
    } catch (e: any) {
      alert('保存失败：' + e.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (rule: Rule) => {
    try {
      await toggleServiceRule(rule.id!);
      await load();
    } catch { /* ignore */ }
  };

  const doDelete = async (id: number) => {
    try {
      await deleteServiceRule(id);
      setDeleteConfirm(null);
      await load();
    } catch { /* ignore */ }
  };

  const f = editingRule;
  const set = (k: keyof Rule, v: any) => setEditingRule(prev => prev ? { ...prev, [k]: v } : prev);

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-gray-900">服务推荐规则配置</h1>
            <DataLevelBadge level="real" />
          </div>
          <p className="text-sm text-gray-500 mt-0.5">配置不同就诊场景下触发的服务推荐，在 AI 健康助手对话中自动展示</p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          新增规则
        </button>
      </div>

      {loading ? (
        <LoadingView text="正在加载规则配置" />
      ) : error ? (
        <ErrorView text="规则配置加载失败，请刷新重试" />
      ) : rules.length === 0 ? (
        <EmptyView text={EMPTY_MESSAGES.admin.configs} />
      ) : (
        <div className="space-y-4">
          {SCENARIOS.map(scenario => {
            const items = groupedRules[scenario] ?? [];
            const collapsed = collapsedScenarios.has(scenario);
            const activeCount = items.filter(r => r.active).length;
            return (
              <div key={scenario} className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
                {/* Scenario header */}
                <button
                  onClick={() => toggleScenario(scenario)}
                  className="w-full flex items-center justify-between px-5 py-4 hover:bg-gray-50 transition-colors text-left"
                >
                  <div className="flex items-center gap-3">
                    {collapsed ? <ChevronRight className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                    <span className="font-semibold text-gray-900">{scenario}</span>
                    <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">
                      {activeCount}/{items.length} 条启用
                    </span>
                  </div>
                </button>

                {!collapsed && (
                  <div className="border-t border-gray-100">
                    {items.length === 0 ? (
                      <p className="px-5 py-4 text-sm text-gray-400 italic">暂无规则，点击右上角「新增规则」添加</p>
                    ) : (
                      <div className="divide-y divide-gray-50">
                        {items.map(rule => (
                          <div
                            key={rule.id}
                            className={`px-5 py-4 flex items-start gap-4 transition-colors ${rule.active ? '' : 'opacity-50 bg-gray-50'}`}
                          >
                            {/* Priority badge */}
                            <div className="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center text-xs font-bold text-gray-500 shrink-0 mt-0.5">
                              {rule.priority}
                            </div>

                            {/* Content */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap mb-1">
                                <span className="font-semibold text-gray-900 text-sm">{rule.serviceName}</span>
                                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${SERVICE_TYPES[rule.serviceType]?.color ?? 'bg-gray-100 text-gray-600'}`}>
                                  {SERVICE_TYPES[rule.serviceType]?.label ?? rule.serviceType}
                                </span>
                                {rule.priceHint && (
                                  <span className="text-xs text-orange-600 font-medium bg-orange-50 px-2 py-0.5 rounded-full">
                                    {rule.priceHint}
                                  </span>
                                )}
                                {rule.triggerCondition && (
                                  <span className="text-xs text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full font-mono">
                                    条件: {rule.triggerCondition}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-gray-500 leading-relaxed line-clamp-2">{rule.shortDesc}</p>
                              {(rule.linkUrl || rule.internalPage) && (
                                <p className="text-[11px] text-gray-400 mt-1 truncate">
                                  {rule.serviceType === 'paid_link' ? `🔗 ${rule.linkUrl}` : `📱 页面: ${rule.internalPage}`}
                                </p>
                              )}
                            </div>

                            {/* Actions */}
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                onClick={() => toggleActive(rule)}
                                className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors"
                                title={rule.active ? '点击禁用' : '点击启用'}
                              >
                                {rule.active
                                  ? <ToggleRight className="w-5 h-5 text-green-500" />
                                  : <ToggleLeft className="w-5 h-5 text-gray-400" />}
                              </button>
                              <button
                                onClick={() => openEdit(rule)}
                                className="p-1.5 rounded-lg hover:bg-blue-50 text-blue-600 transition-colors"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              {deleteConfirm === rule.id ? (
                                <div className="flex items-center gap-1 ml-1">
                                  <button
                                    onClick={() => doDelete(rule.id!)}
                                    className="text-xs bg-red-600 text-white px-2 py-1 rounded-lg hover:bg-red-700"
                                  >
                                    确认删除
                                  </button>
                                  <button
                                    onClick={() => setDeleteConfirm(null)}
                                    className="text-xs bg-gray-200 text-gray-700 px-2 py-1 rounded-lg hover:bg-gray-300"
                                  >
                                    取消
                                  </button>
                                </div>
                              ) : (
                                <button
                                  onClick={() => setDeleteConfirm(rule.id!)}
                                  className="p-1.5 rounded-lg hover:bg-red-50 text-red-500 transition-colors"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ── Edit / Create Modal ─────────────────────────────────────────── */}
      {modalOpen && f && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={closeModal}>
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
            onClick={e => e.stopPropagation()}
          >
            {/* Modal header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h2 className="font-bold text-gray-900">{f.id ? '编辑规则' : '新增推荐规则'}</h2>
              <button onClick={closeModal} className="p-1.5 hover:bg-gray-100 rounded-lg">
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>

            {/* Form */}
            <div className="px-6 py-4 space-y-4">
              {/* Row 1: scenario + condition */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">触发场景 <span className="text-red-500">*</span></label>
                  <select
                    value={f.triggerScenario}
                    onChange={e => set('triggerScenario', e.target.value)}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    {SCENARIOS.map(s => <option key={s}>{s}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    触发条件
                    <span className="text-gray-400 font-normal ml-1">（选填，如 severity=high）</span>
                  </label>
                  <input
                    type="text"
                    value={f.triggerCondition ?? ''}
                    onChange={e => set('triggerCondition', e.target.value || null)}
                    placeholder="为空=无条件触发"
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* Row 2: service name + type */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">服务名称 <span className="text-red-500">*</span></label>
                  <input
                    type="text"
                    value={f.serviceName}
                    onChange={e => set('serviceName', e.target.value)}
                    placeholder="如：专业陪诊服务"
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">服务类型 <span className="text-red-500">*</span></label>
                  <select
                    value={f.serviceType}
                    onChange={e => set('serviceType', e.target.value)}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="paid_link">付费链接（外部 H5）</option>
                    <option value="internal_page">内部页面跳转</option>
                    <option value="inquiry">人工咨询</option>
                    <option value="free">免费服务</option>
                  </select>
                </div>
              </div>

              {/* Conditional: link or internal page */}
              {f.serviceType === 'paid_link' && (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">付费跳转链接</label>
                  <input
                    type="url"
                    value={f.linkUrl ?? ''}
                    onChange={e => set('linkUrl', e.target.value || null)}
                    placeholder="https://..."
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}
              {f.serviceType === 'internal_page' && (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    内部页面 Key
                    <span className="text-gray-400 font-normal ml-1">（如 appointment / ltc-apply / family-doctor）</span>
                  </label>
                  <input
                    type="text"
                    value={f.internalPage ?? ''}
                    onChange={e => set('internalPage', e.target.value || null)}
                    placeholder="appointment"
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}

              {/* short desc */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">AI对话展示说明（简短）</label>
                <textarea
                  rows={2}
                  value={f.shortDesc ?? ''}
                  onChange={e => set('shortDesc', e.target.value || null)}
                  placeholder="显示在 AI 聊天气泡中的简短描述，建议不超过 60 字"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
              </div>

              {/* detail desc */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">服务卡片详细描述</label>
                <textarea
                  rows={3}
                  value={f.detailDesc ?? ''}
                  onChange={e => set('detailDesc', e.target.value || null)}
                  placeholder="展示在服务卡片中的完整描述，可包含服务范围、注意事项等"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                />
              </div>

              {/* Row: price + priority + active */}
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">价格提示</label>
                  <input
                    type="text"
                    value={f.priceHint ?? ''}
                    onChange={e => set('priceHint', e.target.value || null)}
                    placeholder="¥298起 / 免费"
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    排序优先级
                    <span className="text-gray-400 font-normal ml-1">（数字越小越靠前）</span>
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={f.priority}
                    onChange={e => set('priority', parseInt(e.target.value) || 0)}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">状态</label>
                  <label className="flex items-center gap-2 mt-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={f.active}
                      onChange={e => set('active', e.target.checked)}
                      className="w-4 h-4 accent-blue-600"
                    />
                    <span className="text-sm text-gray-700">立即启用</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-gray-100 flex justify-end gap-3">
              <button
                onClick={closeModal}
                className="px-4 py-2 text-sm text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                取消
              </button>
              <button
                onClick={saveRule}
                disabled={saving || !f.serviceName.trim()}
                className="flex items-center gap-2 px-4 py-2 text-sm font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                <Save className="w-4 h-4" />
                {saving ? '保存中…' : '保存规则'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ServiceRulesPage;
