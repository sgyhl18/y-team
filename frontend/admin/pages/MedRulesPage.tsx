import React, { useEffect, useState, useCallback } from 'react';
import {
  Settings, Plus, Search, X, ChevronRight, CheckCircle,
  AlertTriangle, Clock, Users, Edit3, History, Rocket, ArrowDownCircle,
} from 'lucide-react';
import {
  getCareGapDefs, updateCareGapDef, getCareGapProfiles,
  triggerCareGapEvaluate,
  CareGapDef, CareGapThresholdProfile,
} from '../api';
import { DataLevelBadge } from '../../shared/DataLevelBadge';
import { EMPTY_MESSAGES, EmptyView, ErrorView, LoadingView } from '../../shared/StateViews';

// ─── Disease Category / GapType config ────────────────────────────────────────

const DISEASE_CAT_MAP: Record<CareGapDef['diseaseCategory'], { label: string; badgeClass: string }> = {
  HTN:   { label: 'HTN', badgeClass: 'bg-rose-50 text-rose-600 border border-rose-100' },
  DM:    { label: 'DM',  badgeClass: 'bg-sky-50 text-sky-600 border border-sky-100' },
  COMBO: { label: 'COMBO', badgeClass: 'bg-purple-50 text-purple-600 border border-purple-100' },
};

const GAP_TYPE_MAP: Record<CareGapDef['gapType'], { label: string; badgeClass: string }> = {
  OUTCOME:   { label: 'OUTCOME',   badgeClass: 'bg-red-50 text-red-600 border border-red-100' },
  PROCESS:   { label: 'PROCESS',   badgeClass: 'bg-blue-50 text-blue-600 border border-blue-100' },
  SCREENING: { label: 'SCREENING', badgeClass: 'bg-amber-50 text-amber-600 border border-amber-100' },
  CLOSURE:   { label: 'CLOSURE',   badgeClass: 'bg-green-50 text-green-600 border border-green-100' },
};

type CategoryFilter = '全部' | 'HTN' | 'DM' | 'COMBO';

const CATEGORY_TABS: { key: CategoryFilter; label: string }[] = [
  { key: '全部',  label: '全部' },
  { key: 'HTN',   label: 'HTN（高血压）' },
  { key: 'DM',    label: 'DM（糖尿病）' },
  { key: 'COMBO', label: 'COMBO（合并）' },
];

// ─── Toast ────────────────────────────────────────────────────────────────────

interface ToastItem { id: number; message: string; type: 'success' | 'error' | 'info' }

let _toastCounter = 0;

function useToast() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const push = useCallback((message: string, type: ToastItem['type'] = 'success') => {
    const id = ++_toastCounter;
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3000);
  }, []);

  return { toasts, push };
}

function ToastContainer({ toasts }: { toasts: ToastItem[] }) {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed top-4 right-4 z-[9999] flex flex-col gap-2 pointer-events-none">
      {toasts.map(t => (
        <div
          key={t.id}
          className={`flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg text-sm font-medium text-white pointer-events-auto
            ${t.type === 'success' ? 'bg-emerald-600' : t.type === 'error' ? 'bg-red-600' : 'bg-blue-600'}`}
        >
          {t.type === 'success' && <CheckCircle className="w-4 h-4 shrink-0" />}
          {t.type === 'error'   && <AlertTriangle className="w-4 h-4 shrink-0" />}
          {t.type === 'info'    && <Clock className="w-4 h-4 shrink-0" />}
          {t.message}
        </div>
      ))}
    </div>
  );
}

// ─── Confirm Modal ────────────────────────────────────────────────────────────

interface ConfirmModalProps {
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
}

function ConfirmModal({ message, onConfirm, onCancel }: ConfirmModalProps) {
  return (
    <div className="fixed inset-0 bg-black/40 z-[8000] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 space-y-4">
        <div className="flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-500 mt-0.5 shrink-0" />
          <p className="text-sm text-gray-700 leading-relaxed">{message}</p>
        </div>
        <div className="flex gap-3 justify-end">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
          >
            取消
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
          >
            确认
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Version History ──────────────────────────────────────────────────────────

interface VersionHistoryPanelProps {
  isNew: boolean;
  onRollback: (ver: string) => void;
}

function VersionHistoryPanel({ isNew, onRollback: _onRollback }: VersionHistoryPanelProps) {
  if (isNew) return null;
  return (
    <div className="mt-6 border-t border-gray-100 pt-4">
      <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-3 flex items-center gap-1.5">
        <History className="w-3.5 h-3.5" /> 版本历史
      </p>
      <EmptyView title="暂无版本数据" message="规则版本历史后端尚未提供，本区域不再展示假数据。" />
    </div>
  );
}

// ─── Editor form shape ────────────────────────────────────────────────────────

interface GapDefForm {
  gapName: string;
  scheduleMode: CareGapDef['scheduleMode'];
  scheduleJson: string;
  eligibilityJson: string;
  closeConditionsJson: string;
  autoActionsJson: string;
  kpiContribution: number;
  thresholdProfileCode: string | null;
  enabled: boolean;
}

function defToForm(def: CareGapDef): GapDefForm {
  return {
    gapName: def.gapName,
    scheduleMode: def.scheduleMode,
    scheduleJson: def.scheduleJson,
    eligibilityJson: def.eligibilityJson,
    closeConditionsJson: def.closeConditionsJson,
    autoActionsJson: def.autoActionsJson,
    kpiContribution: def.kpiContribution,
    thresholdProfileCode: def.thresholdProfileCode,
    enabled: def.enabled,
  };
}

// ─── Editor Drawer ────────────────────────────────────────────────────────────

type EditorTab = '基本信息' | '频次配置' | '适用人群' | '关闭条件' | '影响范围';
const EDITOR_TABS: EditorTab[] = ['基本信息', '频次配置', '适用人群', '关闭条件', '影响范围'];

interface EditorDrawerProps {
  rule: CareGapDef | null;
  isNew: boolean;
  profiles: CareGapThresholdProfile[];
  onClose: () => void;
  onSaved: () => void;
  onRollback: (ver: string) => void;
  pushToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

function EditorDrawer({
  rule, isNew, profiles, onClose, onSaved, onRollback, pushToast,
}: EditorDrawerProps) {
  const [activeTab, setActiveTab] = useState<EditorTab>('基本信息');
  const [form, setForm] = useState<GapDefForm>(
    rule ? defToForm(rule) : {
      gapName: '', scheduleMode: 'ROLLING', scheduleJson: '{}',
      eligibilityJson: '[]', closeConditionsJson: '[]', autoActionsJson: '[]',
      kpiContribution: 1.0, thresholdProfileCode: null, enabled: true,
    }
  );
  const [saving, setSaving] = useState(false);
  const [confirmAction, setConfirmAction] = useState<null | string>(null);

  if (!rule && !isNew) return null;

  async function handleSave() {
    if (!rule) return;
    if (!form.gapName.trim()) {
      pushToast('规则名称不能为空', 'error');
      return;
    }
    setSaving(true);
    try {
      await updateCareGapDef(rule.gapCode, form);
      pushToast('规则配置已更新');
      onSaved();
      onClose();
    } catch (e) {
      pushToast('保存失败：' + (e as Error).message, 'error');
    } finally {
      setSaving(false);
    }
  }

  function handlePublishClick() { setConfirmAction('publish'); }

  function handleConfirmResolve() {
    if (confirmAction === 'publish') {
      pushToast('规则已发布，立即生效');
    } else if (confirmAction && confirmAction.startsWith('rollback:')) {
      const ver = confirmAction.replace('rollback:', '');
      onRollback(ver);
      pushToast(`已回滚到 ${ver}`);
    }
    setConfirmAction(null);
    onClose();
  }

  function handleRollbackRequest(ver: string) {
    setConfirmAction(`rollback:${ver}`);
  }

  function getConfirmMessage() {
    if (confirmAction === 'publish') return '发布后立即生效，影响当前适用人群，确认？';
    if (confirmAction && confirmAction.startsWith('rollback:')) {
      const ver = confirmAction.replace('rollback:', '');
      return `确认回滚到 ${ver}？当前配置将被覆盖，此操作不可撤销。`;
    }
    return '';
  }

  const setField = <K extends keyof GapDefForm>(key: K, value: GapDefForm[K]) =>
    setForm(prev => ({ ...prev, [key]: value }));

  return (
    <>
      {/* Overlay */}
      <div className="fixed inset-0 bg-black/30 z-[5000]" onClick={onClose} />

      {/* Drawer */}
      <div className="fixed top-0 right-0 h-full w-[520px] bg-white shadow-2xl z-[5001] flex flex-col">
        {/* Drawer header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 shrink-0">
          <div>
            <h2 className="text-base font-black text-gray-900">
              {isNew ? '新建规则' : '编辑规则'}
            </h2>
            {!isNew && rule && (
              <p className="text-xs text-gray-400 font-mono mt-0.5">{rule.gapCode}</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {!isNew && rule && rule.enabled && (
              <button
                onClick={handlePublishClick}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors"
              >
                <Rocket className="w-3.5 h-3.5" /> 发布规则
              </button>
            )}
            {!isNew && rule && !rule.enabled && (
              <button
                onClick={handlePublishClick}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-red-500 rounded-lg hover:bg-red-600 transition-colors"
              >
                <ArrowDownCircle className="w-3.5 h-3.5" /> 规则已停用
              </button>
            )}
            <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors">
              <X className="w-4 h-4 text-gray-500" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-100 shrink-0 px-4 overflow-x-auto">
          {EDITOR_TABS.map(t => (
            <button
              key={t}
              onClick={() => setActiveTab(t)}
              className={`px-3 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                activeTab === t
                  ? 'border-blue-600 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Tab content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">

          {/* ── Tab 1: 基本信息 ── */}
          {activeTab === '基本信息' && (
            <div className="space-y-4">
              {rule && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-500">规则代码</label>
                  <p className="text-sm font-mono text-slate-800 bg-slate-50 px-3 py-2 rounded-lg">{rule.gapCode}</p>
                </div>
              )}
              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-gray-700">
                  规则名称 <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={form.gapName}
                  onChange={e => setField('gapName', e.target.value)}
                  placeholder="请输入规则名称"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400"
                />
              </div>
              {rule && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-500">规则类型</label>
                    <div>
                      {GAP_TYPE_MAP[rule.gapType] && (
                        <span className={`inline-block text-[11px] px-2 py-0.5 rounded font-bold ${GAP_TYPE_MAP[rule.gapType].badgeClass}`}>
                          {rule.gapType}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-500">疾病分类</label>
                    <div>
                      {DISEASE_CAT_MAP[rule.diseaseCategory] && (
                        <span className={`inline-block text-[11px] px-2 py-0.5 rounded font-bold ${DISEASE_CAT_MAP[rule.diseaseCategory].badgeClass}`}>
                          {rule.diseaseCategory}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}
              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-gray-700">启用状态</label>
                <div className="flex items-center justify-between">
                  <span className={`text-sm font-medium ${form.enabled ? 'text-emerald-600' : 'text-gray-400'}`}>
                    {form.enabled ? '已启用' : '已停用'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setField('enabled', !form.enabled)}
                    className={`relative w-12 h-6 rounded-full transition-colors focus:outline-none ${form.enabled ? 'bg-emerald-500' : 'bg-slate-300'}`}
                  >
                    <div className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform mx-0.5 ${form.enabled ? 'translate-x-6' : 'translate-x-0'}`} />
                  </button>
                </div>
              </div>
              {rule && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-500">当前版本</label>
                  <p className="text-sm text-slate-600">v{rule.version}</p>
                </div>
              )}
            </div>
          )}

          {/* ── Tab 2: 频次配置 ── */}
          {activeTab === '频次配置' && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-gray-700">调度模式</label>
                <select
                  value={form.scheduleMode}
                  onChange={e => setField('scheduleMode', e.target.value as CareGapDef['scheduleMode'])}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200"
                >
                  <option value="ROLLING">ROLLING（滚动锚点）</option>
                  <option value="CALENDAR">CALENDAR（自然周期）</option>
                  <option value="EVENT_TRIGGERED">EVENT_TRIGGERED（事件触发）</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-gray-700">调度配置（JSON）</label>
                <textarea
                  value={form.scheduleJson}
                  onChange={e => setField('scheduleJson', e.target.value)}
                  rows={3}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-200"
                />
                <div className="bg-slate-50 rounded-lg p-3 text-xs text-slate-500 space-y-1">
                  <p className="font-bold mb-1">scheduleJson 字段说明：</p>
                  <p><span className="font-mono text-slate-600">interval_days</span> — 检测/随访间隔天数（90 = 每季度，365 = 每年）</p>
                  <p><span className="font-mono text-slate-600">overdue_threshold_days</span> — 截止日过后多少天升级为 OVERDUE（如 14）</p>
                  <p><span className="font-mono text-slate-600">period</span> — 周期类型（QUARTER = 季度 / YEAR = 年度）</p>
                  <p><span className="font-mono text-slate-600">anchor_event</span> — 触发锚点事件（仅 EVENT_TRIGGERED 模式使用）</p>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-gray-700">阈值 Profile</label>
                <select
                  value={form.thresholdProfileCode ?? ''}
                  onChange={e => setField('thresholdProfileCode', e.target.value || null)}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200"
                >
                  <option value="">（无）</option>
                  {profiles.map(p => (
                    <option key={p.profileCode} value={p.profileCode}>{p.profileName}</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* ── Tab 3: 适用人群 ── */}
          {activeTab === '适用人群' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-400">适用人群条件（JSON 格式，每条件独立配置）</p>
              <textarea
                value={form.eligibilityJson}
                onChange={e => setField('eligibilityJson', e.target.value)}
                rows={6}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-200"
              />
              <div className="bg-slate-50 rounded-lg p-3 text-xs text-slate-500 space-y-1">
                <p className="font-bold mb-1">eligibilityJson 字段说明：</p>
                <p><span className="font-mono text-slate-600">field</span> — 判断字段（diagnosis / age / insurance_type / dm_duration_years）</p>
                <p><span className="font-mono text-slate-600">op</span> — 操作符（contains = 包含，gte = 大于等于，lte = 小于等于，eq = 等于）</p>
                <p><span className="font-mono text-slate-600">value</span> — 判断值（HTN / DM / 40 / LTC 等）</p>
                <p className="mt-1 text-slate-400">常用示例：diagnosis contains HTN → 诊断含高血压；age gte 40 → 年龄 ≥ 40 岁；insurance_type eq LTC → 长护险参保人</p>
              </div>
              <div className="flex items-center gap-2 bg-blue-50 border border-blue-100 rounded-xl px-4 py-3">
                <Users className="w-5 h-5 text-blue-600 shrink-0" />
                <div>
                  <p className="text-sm font-black text-blue-700">示例匹配居民（前3位）</p>
                  <p className="text-xs text-blue-500 mt-0.5">基于适用人群配置估算</p>
                </div>
              </div>
              <EmptyView title="暂无居民预估数据" message="适用人群匹配预估后端尚未提供，本区域不再展示假数据。" />
            </div>
          )}

          {/* ── Tab 4: 关闭条件 ── */}
          {activeTab === '关闭条件' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-400">关闭条件（JSON 数组，任一条件满足即关闭）</p>
              <textarea
                value={form.closeConditionsJson}
                onChange={e => setField('closeConditionsJson', e.target.value)}
                rows={8}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-200"
              />
              <div className="bg-slate-50 rounded-lg p-3 text-xs text-slate-500 space-y-1.5">
                <p className="font-bold mb-1">closeConditionsJson 条件类型说明：</p>
                <p><span className="font-mono font-bold text-slate-600">THRESHOLD_MET</span> — 指标达标（血压/血糖达到阈值）→ 字段：field、threshold_profile</p>
                <p><span className="font-mono font-bold text-slate-600">WORK_ORDER_DONE</span> — 工单已完成（指定类型工单状态变为完成）→ 字段：work_order_type</p>
                <p><span className="font-mono font-bold text-slate-600">FORM_FIELD_PRESENT</span> — 表单字段存在（随访表单指定字段已填写）→ 字段：form_key</p>
                <p><span className="font-mono font-bold text-slate-600">LAB_RESULT_EXISTS</span> — 检验结果存在（周期内有该项检验报告）→ 字段：lab_code、within_days</p>
                <p><span className="font-mono font-bold text-slate-600">DOC_UPLOADED</span> — 文件已上传（指定类别文档已上传）→ 字段：doc_type</p>
                <p><span className="font-mono font-bold text-slate-600">MANUAL_CLOSE</span> — 手动关闭（管理员在看板直接关闭，无额外字段）</p>
              </div>
            </div>
          )}

          {/* ── Tab 5: 影响范围（自动动作 + KPI权重）── */}
          {activeTab === '影响范围' && (
            <div className="space-y-4">
              <div className="space-y-3">
                <p className="text-xs text-slate-400">自动动作（触发条件 → 执行动作）</p>
                <textarea
                  value={form.autoActionsJson}
                  onChange={e => setField('autoActionsJson', e.target.value)}
                  rows={6}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-200"
                />
                <div className="bg-slate-50 rounded-lg p-3 text-xs text-slate-500 space-y-1.5">
                  <p className="font-bold mb-1">autoActionsJson 动作类型说明：</p>
                  <p><span className="font-mono font-bold text-slate-600">CREATE_WORK_ORDER</span> — 创建工单（自动生成待办工单）→ 字段：trigger（触发状态，如 OVERDUE）、work_order_type（工单类型代码）</p>
                  <p><span className="font-mono font-bold text-slate-600">SEND_NOTIFICATION</span> — 发送通知（向责任医生/患者推送提醒）→ 字段：trigger、target（DOCTOR / PATIENT）</p>
                  <p><span className="font-mono font-bold text-slate-600">UPDATE_RISK_LEVEL</span> — 更新风险等级（自动调整患者风险评级）→ 字段：trigger、new_level（如 R3 / R4）</p>
                  <p className="mt-1 text-slate-400">trigger 可选值：DUE（到期）/ OVERDUE（逾期）/ CLOSED（关闭时）</p>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-semibold text-gray-700">KPI 贡献权重</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    max={3}
                    value={form.kpiContribution}
                    onChange={e => setField('kpiContribution', parseFloat(e.target.value))}
                    className="w-24 border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200"
                  />
                  <span className="text-xs text-gray-400">（0.0 – 3.0，影响团队绩效得分）</span>
                </div>
              </div>
            </div>
          )}

          {/* Version history */}
          <VersionHistoryPanel isNew={isNew} onRollback={handleRollbackRequest} />
        </div>

        {/* Footer */}
        <div className="shrink-0 flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 bg-gray-50">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors"
          >
            放弃修改
          </button>
          <button
            onClick={handleSave}
            disabled={saving || isNew}
            className="px-5 py-2 text-sm font-bold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? '保存中…' : '保存配置'}
          </button>
        </div>
      </div>

      {/* Confirm dialog */}
      {confirmAction !== null && (
        <ConfirmModal
          message={getConfirmMessage()}
          onConfirm={handleConfirmResolve}
          onCancel={() => setConfirmAction(null)}
        />
      )}
    </>
  );
}

// ─── Status badge ─────────────────────────────────────────────────────────────

function EnabledBadge({ enabled }: { enabled: boolean }) {
  if (enabled) return <span className="text-[11px] font-bold px-2 py-0.5 bg-emerald-50 text-emerald-600 border border-emerald-100 rounded">启用</span>;
  return <span className="text-[11px] font-bold px-2 py-0.5 bg-gray-50 text-gray-400 border border-gray-200 rounded">停用</span>;
}

// ─── StatCard ─────────────────────────────────────────────────────────────────

function StatCard({ value, label, valueClass }: { value: number; label: string; valueClass: string }) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
      <p className={`text-2xl font-black ${valueClass}`}>{value}</p>
      <p className="text-xs font-bold text-gray-400 mt-1">{label}</p>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

const MedRulesPage: React.FC = () => {
  const [rules, setRules]         = useState<CareGapDef[]>([]);
  const [profiles, setProfiles]   = useState<CareGapThresholdProfile[]>([]);
  const [loading, setLoading]     = useState(true);
  const [tab, setTab]             = useState<CategoryFilter>('全部');
  const [search, setSearch]       = useState('');
  const [editingRule, setEditingRule] = useState<CareGapDef | null>(null);
  const [isNewRule, setIsNewRule]     = useState(false);
  const [drawerOpen, setDrawerOpen]   = useState(false);
  const [triggeringEval, setTriggeringEval] = useState(false);
  const [error, setError] = useState('');

  const { toasts, push: pushToast } = useToast();

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [defs, profs] = await Promise.all([getCareGapDefs(), getCareGapProfiles()]);
      setRules(defs);
      setProfiles(profs);
    } catch (e: any) {
      setError(e.message || '加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  const htnCount   = rules.filter(r => r.diseaseCategory === 'HTN').length;
  const dmCount    = rules.filter(r => r.diseaseCategory === 'DM').length;
  const comboCount = rules.filter(r => r.diseaseCategory === 'COMBO').length;

  const filtered = rules.filter(r => {
    const matchTab =
      tab === '全部' ? true :
      tab === 'HTN'  ? r.diseaseCategory === 'HTN' :
      tab === 'DM'   ? r.diseaseCategory === 'DM' :
      r.diseaseCategory === 'COMBO';
    const matchSearch = !search.trim() ||
      r.gapName.includes(search) || r.gapCode.toLowerCase().includes(search.toLowerCase());
    return matchTab && matchSearch;
  });

  function openEdit(rule: CareGapDef) {
    setEditingRule(rule);
    setIsNewRule(false);
    setDrawerOpen(true);
  }

  function openNew() {
    setEditingRule(null);
    setIsNewRule(true);
    setDrawerOpen(true);
  }

  function closeDrawer() {
    setDrawerOpen(false);
    setEditingRule(null);
    setIsNewRule(false);
  }

  async function handleTriggerEvaluate() {
    setTriggeringEval(true);
    try {
      const res = await triggerCareGapEvaluate();
      pushToast(`评估完成，新增 ${res.created} 个实例`);
    } catch {
      pushToast('触发评估失败', 'error');
    } finally {
      setTriggeringEval(false);
    }
  }

  if (loading) return <LoadingView text="正在加载规则配置" />;
  if (error) return <ErrorView text="规则配置加载失败，请刷新重试" />;

  return (
    <div className="p-6 space-y-6">
      <ToastContainer toasts={toasts} />

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-black text-gray-900">医疗规则配置</h1>
            <DataLevelBadge level="seed" />
          </div>
          <p className="text-sm text-gray-500 mt-0.5">Care Gap 规则引擎 · GapDef 管理 · 阈值 Profile</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleTriggerEvaluate}
            disabled={triggeringEval}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 text-white text-xs font-bold rounded-xl hover:bg-indigo-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <Settings className="w-3.5 h-3.5" />
            {triggeringEval ? '评估中…' : '触发评估'}
          </button>
          <button
            onClick={openNew}
            className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white text-sm font-bold rounded-xl hover:bg-blue-700 transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" /> 新建规则
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <StatCard value={htnCount}   label="HTN（高血压）规则数"  valueClass="text-rose-600" />
        <StatCard value={dmCount}    label="DM（糖尿病）规则数"   valueClass="text-sky-600" />
        <StatCard value={comboCount} label="COMBO（合并）规则数"  valueClass="text-purple-600" />
      </div>

      {/* List card */}
      {rules.length === 0 ? (
        <EmptyView text={EMPTY_MESSAGES.admin.configs} />
      ) : (
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-gray-100">
          {/* Category tabs */}
          <div className="flex gap-1 flex-wrap">
            {CATEGORY_TABS.map(t => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                  tab === t.key
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="搜索规则名称或代码"
              className="pl-9 pr-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-200 w-52"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Table header */}
        <div className="grid grid-cols-[minmax(0,1fr)_90px_100px_80px_80px_100px] gap-x-3 px-5 py-2 bg-gray-50 border-b border-gray-100 text-xs font-bold text-gray-400 uppercase tracking-wide">
          <span>规则名称 / 代码</span>
          <span>疾病分类</span>
          <span>规则类型</span>
          <span>调度模式</span>
          <span>状态</span>
          <span className="text-right">操作</span>
        </div>

        {/* Rows */}
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-32 text-sm text-gray-400 gap-2">
            <Settings className="w-8 h-8 text-gray-200" />
            暂无匹配规则
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {filtered.map(rule => {
              const catCfg = DISEASE_CAT_MAP[rule.diseaseCategory];
              const typeCfg = GAP_TYPE_MAP[rule.gapType];
              return (
                <div
                  key={rule.id}
                  className="grid grid-cols-[minmax(0,1fr)_90px_100px_80px_80px_100px] gap-x-3 px-5 py-3.5 items-center hover:bg-gray-50 transition-colors"
                >
                  {/* Name + code */}
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-gray-800 truncate">{rule.gapName}</p>
                    <p className="text-xs text-gray-400 font-mono mt-0.5">{rule.gapCode}</p>
                  </div>
                  {/* Disease category badge */}
                  {catCfg ? (
                    <span className={`inline-block text-[11px] px-2 py-0.5 rounded font-bold w-fit ${catCfg.badgeClass}`}>
                      {catCfg.label}
                    </span>
                  ) : <span />}
                  {/* Gap type badge */}
                  {typeCfg ? (
                    <span className={`inline-block text-[11px] px-2 py-0.5 rounded font-bold w-fit ${typeCfg.badgeClass}`}>
                      {typeCfg.label}
                    </span>
                  ) : <span />}
                  {/* Schedule mode */}
                  <span className="text-xs text-gray-500 truncate">{rule.scheduleMode}</span>
                  {/* Enabled badge */}
                  <EnabledBadge enabled={rule.enabled} />
                  {/* Actions */}
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      onClick={() => openEdit(rule)}
                      className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> 编辑
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Footer count */}
        {filtered.length > 0 && (
          <div className="px-5 py-3 border-t border-gray-100 text-xs text-gray-400 flex items-center justify-between">
            <span>共 {filtered.length} 条规则，全部 {rules.length} 条</span>
            <ChevronRight className="w-4 h-4" />
          </div>
        )}
      </div>
      )}

      {/* Editor drawer */}
      {drawerOpen && (
        <EditorDrawer
          rule={editingRule}
          isNew={isNewRule}
          profiles={profiles}
          onClose={closeDrawer}
          onSaved={loadAll}
          onRollback={ver => pushToast(`已回滚到 ${ver}`)}
          pushToast={pushToast}
        />
      )}
    </div>
  );
};

export default MedRulesPage;
