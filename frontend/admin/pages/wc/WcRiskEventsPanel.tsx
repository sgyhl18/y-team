import React, { useState, useMemo } from 'react';
import {
  WC_RISK_EVENTS, WC_WORKERS, WcRiskEvent, WcRiskType, WcRiskSource,
  WcRiskActionType, WC_INJURY_LABELS,
} from '../../wc-api';

interface WcRiskEventsPanelProps {
  onWorkerClick: (workerKey: string) => void;
}

const RISK_TYPES: WcRiskType[] = ['压疮', '误吸', '感染', '跌倒', '疼痛加重', '伤口异常', '发热', '其他'];
const RISK_SOURCES: WcRiskSource[] = ['照护师上报', '系统检测', '职工自报', 'AI咨询升级'];
const ACTION_TYPES: WcRiskActionType[] = ['触发复评', '安排上门', '加密随访', '转介专科', '通知家属', '降级观察'];

const SEVERITY_STYLES = {
  red:    { bg: 'bg-red-50', border: 'border-red-300', dot: 'bg-red-500', text: 'text-red-700', label: '红色' },
  yellow: { bg: 'bg-amber-50', border: 'border-amber-300', dot: 'bg-amber-500', text: 'text-amber-700', label: '黄色' },
  green:  { bg: 'bg-green-50', border: 'border-green-300', dot: 'bg-green-500', text: 'text-green-700', label: '绿色' },
};

const WcRiskEventsPanel: React.FC<WcRiskEventsPanelProps> = ({ onWorkerClick }) => {
  const [events, setEvents] = useState<WcRiskEvent[]>(WC_RISK_EVENTS);
  const [showForm, setShowForm] = useState(false);

  // Form state
  const [formWorkerKey, setFormWorkerKey] = useState('');
  const [formRiskType, setFormRiskType] = useState<WcRiskType>('压疮');
  const [formSeverity, setFormSeverity] = useState<'red' | 'yellow' | 'green'>('yellow');
  const [formDescription, setFormDescription] = useState('');
  const [formSource, setFormSource] = useState<WcRiskSource>('照护师上报');
  const [formActions, setFormActions] = useState<WcRiskActionType[]>([]);
  const [formNextDate, setFormNextDate] = useState('');

  const counts = useMemo(() => {
    const red = events.filter(e => e.severity === 'red' && e.status !== '已闭环').length;
    const yellow = events.filter(e => e.severity === 'yellow' && e.status !== '已闭环').length;
    const closed = events.filter(e => e.status === '已闭环').length;
    return { red, yellow, closed };
  }, [events]);

  const grouped = useMemo(() => ({
    red: events.filter(e => e.severity === 'red' && e.status !== '已闭环'),
    yellow: events.filter(e => e.severity === 'yellow' && e.status !== '已闭环'),
    closed: events.filter(e => e.status === '已闭环'),
  }), [events]);

  const getWorkerLabel = (e: WcRiskEvent) => {
    const w = WC_WORKERS.find(w => w.key === e.workerKey);
    return w ? `${e.workerName}(${WC_INJURY_LABELS[w.injuryType]})` : e.workerName;
  };

  const handleCloseEvent = (id: string) => {
    setEvents(prev => prev.map(e =>
      e.id === id ? { ...e, status: '已闭环' as const, closedAt: new Date().toISOString().slice(0, 10), closedNote: '手动闭环' } : e
    ));
  };

  const handleSubmitForm = () => {
    if (!formWorkerKey || !formDescription) return;
    const worker = WC_WORKERS.find(w => w.key === formWorkerKey);
    const newEvent: WcRiskEvent = {
      id: `RE-${String(events.length + 1).padStart(3, '0')}`,
      workerKey: formWorkerKey,
      workerName: worker?.name || '',
      riskType: formRiskType,
      severity: formSeverity,
      description: formDescription,
      source: formSource,
      reportedAt: new Date().toISOString().slice(0, 10),
      actions: formActions.map(type => ({
        type,
        note: '',
        createdAt: new Date().toISOString().slice(0, 10),
        createdBy: '张经理',
      })),
      status: formActions.length > 0 ? '处置中' : '待处置',
      nextFollowDate: formNextDate || undefined,
    };
    setEvents(prev => [newEvent, ...prev]);
    setShowForm(false);
    resetForm();
  };

  const resetForm = () => {
    setFormWorkerKey('');
    setFormRiskType('压疮');
    setFormSeverity('yellow');
    setFormDescription('');
    setFormSource('照护师上报');
    setFormActions([]);
    setFormNextDate('');
  };

  const toggleAction = (a: WcRiskActionType) => {
    setFormActions(prev => prev.includes(a) ? prev.filter(x => x !== a) : [...prev, a]);
  };

  const renderCard = (e: WcRiskEvent) => {
    const s = SEVERITY_STYLES[e.severity];
    const isPending = e.status === '待处置';
    const isWatching = e.status === '观察中' || e.status === '处置中';
    const isClosed = e.status === '已闭环';

    return (
      <div key={e.id} className={`${s.bg} border ${s.border} rounded-lg p-4 mb-3`}>
        <div className="flex items-center justify-between mb-2">
          <button
            onClick={() => onWorkerClick(e.workerKey)}
            className={`font-semibold ${s.text} hover:underline text-left`}
          >
            {getWorkerLabel(e)}
          </button>
          <span className="text-xs text-gray-500">{e.reportedAt}</span>
        </div>
        <div className="flex items-center gap-2 mb-1">
          <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${s.text} ${s.bg} border ${s.border}`}>
            {e.riskType}
          </span>
          <span className="text-xs text-gray-500">来源: {e.source}</span>
          {e.reporterName && <span className="text-xs text-gray-400">({e.reporterName})</span>}
        </div>
        <p className="text-sm text-gray-700 mb-2">{e.description}</p>

        {/* Existing actions */}
        {e.actions.length > 0 && (
          <div className="mb-2 space-y-1">
            {e.actions.map((a, i) => (
              <div key={i} className="text-xs text-gray-600 flex items-center gap-1">
                <span className="text-gray-400">*</span>
                <span className="font-medium">{a.type}</span>
                {a.note && <span>- {a.note}</span>}
                <span className="text-gray-400 ml-auto">{a.createdAt} {a.createdBy}</span>
              </div>
            ))}
          </div>
        )}

        {/* Pending actions */}
        {isPending && (
          <div className="flex flex-wrap gap-1.5 mt-2">
            {(['触发复评', '安排上门', '加密随访', '转介专科', '降级观察', '闭环'] as const).map(label => (
              <button
                key={label}
                onClick={() => {
                  if (label === '闭环') {
                    handleCloseEvent(e.id);
                  } else {
                    setEvents(prev => prev.map(ev =>
                      ev.id === e.id
                        ? {
                            ...ev,
                            status: '处置中' as const,
                            actions: [...ev.actions, { type: label as WcRiskActionType, note: '', createdAt: new Date().toISOString().slice(0, 10), createdBy: '张经理' }],
                          }
                        : ev
                    ));
                  }
                }}
                className="px-2 py-1 text-xs rounded border border-gray-300 bg-white hover:bg-gray-50 text-gray-700"
              >
                {label}
              </button>
            ))}
          </div>
        )}

        {/* Watching actions */}
        {isWatching && (
          <div className="mt-2 flex items-center justify-between">
            {e.nextFollowDate && (
              <span className="text-xs text-gray-500">下次跟踪: {e.nextFollowDate}</span>
            )}
            <div className="flex gap-1.5">
              <button className="px-2 py-1 text-xs rounded border border-gray-300 bg-white hover:bg-gray-50 text-gray-700">
                记录跟踪
              </button>
              <button
                onClick={() => handleCloseEvent(e.id)}
                className="px-2 py-1 text-xs rounded border border-green-300 bg-green-50 hover:bg-green-100 text-green-700"
              >
                闭环
              </button>
            </div>
          </div>
        )}

        {/* Closed info */}
        {isClosed && (
          <div className="mt-2 text-xs text-gray-500">
            <span>闭环时间: {e.closedAt}</span>
            {e.closedNote && <span className="ml-2">| {e.closedNote}</span>}
          </div>
        )}
      </div>
    );
  };

  return (
    <div>
      {/* Header stats */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-red-500 inline-block" />
            <span className="text-sm font-medium">红色({counts.red})</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-amber-500 inline-block" />
            <span className="text-sm font-medium">黄色({counts.yellow})</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-green-500 inline-block" />
            <span className="text-sm font-medium">已闭环({counts.closed})</span>
          </div>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="px-3 py-1.5 text-sm rounded bg-violet-600 text-white hover:bg-violet-700"
        >
          + 新增风险事件
        </button>
      </div>

      {/* Three-column board */}
      <div className="grid grid-cols-3 gap-4">
        {/* Red column */}
        <div>
          <div className="flex items-center gap-2 mb-3 pb-2 border-b-2 border-red-400">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
            <span className="text-sm font-semibold text-red-700">待处置 / 红色</span>
          </div>
          {grouped.red.length === 0 && <p className="text-xs text-gray-400">暂无</p>}
          {grouped.red.map(renderCard)}
        </div>

        {/* Yellow column */}
        <div>
          <div className="flex items-center gap-2 mb-3 pb-2 border-b-2 border-amber-400">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            <span className="text-sm font-semibold text-amber-700">观察中 / 黄色</span>
          </div>
          {grouped.yellow.length === 0 && <p className="text-xs text-gray-400">暂无</p>}
          {grouped.yellow.map(renderCard)}
        </div>

        {/* Green / Closed column */}
        <div>
          <div className="flex items-center gap-2 mb-3 pb-2 border-b-2 border-green-400">
            <span className="w-2.5 h-2.5 rounded-full bg-green-500" />
            <span className="text-sm font-semibold text-green-700">已闭环</span>
          </div>
          {grouped.closed.length === 0 && <p className="text-xs text-gray-400">暂无</p>}
          {grouped.closed.map(renderCard)}
        </div>
      </div>

      {/* New risk event modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6">
            <h3 className="text-lg font-semibold mb-4">新增风险事件</h3>

            {/* Worker select */}
            <label className="block text-sm font-medium text-gray-700 mb-1">职工</label>
            <select
              value={formWorkerKey}
              onChange={e => setFormWorkerKey(e.target.value)}
              className="w-full border rounded px-3 py-2 text-sm mb-3"
            >
              <option value="">-- 选择职工 --</option>
              {WC_WORKERS.map(w => (
                <option key={w.key} value={w.key}>
                  {w.name} ({WC_INJURY_LABELS[w.injuryType]} {w.disabilityGrade})
                </option>
              ))}
            </select>

            {/* Risk type */}
            <label className="block text-sm font-medium text-gray-700 mb-1">风险类型</label>
            <div className="flex flex-wrap gap-2 mb-3">
              {RISK_TYPES.map(rt => (
                <button
                  key={rt}
                  onClick={() => setFormRiskType(rt)}
                  className={`px-2.5 py-1 text-xs rounded border ${
                    formRiskType === rt
                      ? 'bg-violet-100 border-violet-400 text-violet-700'
                      : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {rt}
                </button>
              ))}
            </div>

            {/* Severity */}
            <label className="block text-sm font-medium text-gray-700 mb-1">严重程度</label>
            <div className="flex gap-2 mb-3">
              {(['red', 'yellow', 'green'] as const).map(sev => {
                const s = SEVERITY_STYLES[sev];
                return (
                  <button
                    key={sev}
                    onClick={() => setFormSeverity(sev)}
                    className={`px-3 py-1.5 text-xs rounded border ${
                      formSeverity === sev
                        ? `${s.bg} ${s.border} ${s.text} font-semibold`
                        : 'bg-white border-gray-200 text-gray-500'
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>

            {/* Description */}
            <label className="block text-sm font-medium text-gray-700 mb-1">事件描述</label>
            <textarea
              value={formDescription}
              onChange={e => setFormDescription(e.target.value)}
              className="w-full border rounded px-3 py-2 text-sm mb-3 h-20 resize-none"
              placeholder="描述风险事件详情..."
            />

            {/* Source */}
            <label className="block text-sm font-medium text-gray-700 mb-1">来源</label>
            <select
              value={formSource}
              onChange={e => setFormSource(e.target.value as WcRiskSource)}
              className="w-full border rounded px-3 py-2 text-sm mb-3"
            >
              {RISK_SOURCES.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>

            {/* Action checkboxes */}
            <label className="block text-sm font-medium text-gray-700 mb-1">处置动作（可多选）</label>
            <div className="flex flex-wrap gap-2 mb-3">
              {ACTION_TYPES.map(a => (
                <label key={a} className="flex items-center gap-1 text-xs text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formActions.includes(a)}
                    onChange={() => toggleAction(a)}
                    className="rounded border-gray-300"
                  />
                  {a}
                </label>
              ))}
            </div>

            {/* Next follow date */}
            <label className="block text-sm font-medium text-gray-700 mb-1">下次跟踪日期</label>
            <input
              type="date"
              value={formNextDate}
              onChange={e => setFormNextDate(e.target.value)}
              className="w-full border rounded px-3 py-2 text-sm mb-4"
            />

            {/* Buttons */}
            <div className="flex justify-end gap-2">
              <button
                onClick={() => { setShowForm(false); resetForm(); }}
                className="px-4 py-2 text-sm rounded border border-gray-300 text-gray-600 hover:bg-gray-50"
              >
                取消
              </button>
              <button
                onClick={handleSubmitForm}
                disabled={!formWorkerKey || !formDescription}
                className="px-4 py-2 text-sm rounded bg-violet-600 text-white hover:bg-violet-700 disabled:opacity-50"
              >
                保存并生成待办
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WcRiskEventsPanel;
