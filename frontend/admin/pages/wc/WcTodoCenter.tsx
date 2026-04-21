import React, { useState, useMemo } from 'react';
import {
  WcTodoItem,
  WcTodoUrgency,
  WcTodoType,
  generateTodos,
  getWcWorker,
  WC_INJURY_LABELS,
  WC_SEVERITY_LABELS,
} from '../../wc-api';

interface WcTodoCenterProps {
  onWorkerClick: (workerKey: string) => void;
}

const URGENCY_TABS: Array<{ key: WcTodoUrgency | 'all'; label: string; icon: string }> = [
  { key: 'urgent', label: '紧急', icon: '\uD83D\uDD34' },
  { key: 'today',  label: '今日', icon: '\uD83D\uDFE1' },
  { key: 'week',   label: '本周', icon: '\uD83D\uDFE2' },
  { key: 'all',    label: '全部', icon: '\uD83D\uDCCB' },
];

const URGENCY_BAR_COLORS: Record<WcTodoUrgency, string> = {
  urgent:  'bg-red-500',
  today:   'bg-yellow-400',
  week:    'bg-green-400',
  routine: 'bg-gray-300',
};

const URGENCY_BADGE_COLORS: Record<WcTodoUrgency, string> = {
  urgent:  'bg-red-100 text-red-700',
  today:   'bg-yellow-100 text-yellow-700',
  week:    'bg-green-100 text-green-700',
  routine: 'bg-gray-100 text-gray-500',
};

const TYPE_LABELS: Record<WcTodoType, string> = {
  '48h建档':   '48h建档',
  '风险事件':  '风险事件',
  'AI咨询升级': 'AI咨询升级',
  '随访到期':  '随访到期',
  '报告送达':  '报告送达',
  '服务包激活': '服务包激活',
  '上门授权':  '上门授权',
  '阶段复评':  '阶段复评',
  '结案评估':  '结案评估',
  '归档确认':  '归档确认',
};

function getWorkerDesc(workerKey: string): string {
  const w = getWcWorker(workerKey);
  if (!w) return '';
  return `${WC_INJURY_LABELS[w.injuryType]}\u00B7${WC_SEVERITY_LABELS[w.severity]}${w.disabilityGrade !== '待鉴定' ? w.disabilityGrade : ''}`;
}

function renderActions(todo: WcTodoItem): React.ReactNode {
  const base = 'px-2.5 py-1 rounded-lg text-xs font-bold transition';
  const primary = `${base} bg-blue-600 text-white hover:bg-blue-700`;
  const secondary = `${base} border border-gray-200 text-gray-600 hover:bg-gray-50`;

  switch (todo.type) {
    case '风险事件':
      return (
        <>
          <button className={primary}>触发复评</button>
          <button className={secondary}>安排上门</button>
          <button className={secondary}>查看详情</button>
        </>
      );
    case '48h建档':
      return <button className={primary}>立即建档</button>;
    case '报告送达':
      return (
        <>
          <button className={primary}>安排解读</button>
          <button className={secondary}>标记已送达</button>
        </>
      );
    case '服务包激活':
      return (
        <>
          <button className={primary}>确认激活</button>
          <button className={secondary}>查看详情</button>
        </>
      );
    case 'AI咨询升级':
      return (
        <>
          <button className={primary}>回复</button>
          <button className={secondary}>转为风险事件</button>
        </>
      );
    case '随访到期':
      return <button className={secondary}>查看详情</button>;
    case '结案评估':
      return <button className={primary}>发起结案</button>;
    default:
      return <button className={secondary}>查看详情</button>;
  }
}

const WcTodoCenter: React.FC<WcTodoCenterProps> = ({ onWorkerClick }) => {
  const [activeTab, setActiveTab] = useState<WcTodoUrgency | 'all'>('all');
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<string | null>(null);

  const allTodos = useMemo(() => generateTodos(), []);

  const counts = useMemo(() => {
    const c: Record<string, number> = { urgent: 0, today: 0, week: 0, routine: 0, all: 0 };
    allTodos.forEach(t => { c[t.urgency]++; c.all++; });
    return c;
  }, [allTodos]);

  const filtered = useMemo(() => {
    if (activeTab === 'all') return allTodos;
    return allTodos.filter(t => t.urgency === activeTab);
  }, [allTodos, activeTab]);

  const toggleCheck = (id: string) => {
    setCheckedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (checkedIds.size === filtered.length) {
      setCheckedIds(new Set());
    } else {
      setCheckedIds(new Set(filtered.map(t => t.id)));
    }
  };

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const handleBatchConfirm = () => {
    showToast(`已批量确认 ${checkedIds.size} 条待办`);
    setCheckedIds(new Set());
  };

  const handleBatchArchive = () => {
    showToast(`已批量归档 ${checkedIds.size} 条待办`);
    setCheckedIds(new Set());
  };

  return (
    <div className="space-y-4">
      {/* Urgency filter tabs */}
      <div className="flex gap-1 bg-gray-100 rounded-xl p-1">
        {URGENCY_TABS.map(t => (
          <button
            key={t.key}
            onClick={() => { setActiveTab(t.key); setCheckedIds(new Set()); }}
            className={
              activeTab === t.key
                ? 'bg-white shadow-sm rounded-lg px-4 py-2 text-sm font-bold text-gray-900 flex items-center gap-1.5'
                : 'text-gray-500 px-4 py-2 text-sm font-medium hover:text-gray-700 rounded-lg flex items-center gap-1.5'
            }
          >
            <span>{t.icon}</span>
            <span>{t.label}</span>
            <span className={`ml-1 px-1.5 py-0.5 rounded-full text-xs font-bold ${
              activeTab === t.key ? 'bg-gray-900 text-white' : 'bg-gray-200 text-gray-600'
            }`}>
              {counts[t.key]}
            </span>
          </button>
        ))}
      </div>

      {/* Batch action bar */}
      {checkedIds.size > 0 && (
        <div className="flex items-center gap-3 bg-blue-50 border border-blue-200 rounded-xl px-4 py-2.5">
          <span className="text-sm font-bold text-blue-700">
            已选 {checkedIds.size} 条
          </span>
          <button
            onClick={handleBatchConfirm}
            className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700"
          >
            批量确认
          </button>
          <button
            onClick={handleBatchArchive}
            className="px-3 py-1.5 border border-blue-300 text-blue-700 rounded-lg text-xs font-bold hover:bg-blue-100"
          >
            批量归档
          </button>
        </div>
      )}

      {/* Todo cards */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 py-16 text-center">
          <div className="text-3xl mb-3">{'\u2713'}</div>
          <p className="text-gray-400 text-sm font-medium">暂无待办，一切正常</p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Select all */}
          <label className="flex items-center gap-2 text-xs text-gray-500 px-1 cursor-pointer">
            <input
              type="checkbox"
              checked={checkedIds.size === filtered.length && filtered.length > 0}
              onChange={toggleAll}
              className="rounded border-gray-300"
            />
            全选当前列表
          </label>

          {filtered.map(todo => {
            const workerDesc = getWorkerDesc(todo.workerKey);
            return (
              <div
                key={todo.id}
                className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden flex"
              >
                {/* Left urgency bar */}
                <div className={`w-1.5 flex-shrink-0 ${URGENCY_BAR_COLORS[todo.urgency]}`} />

                {/* Checkbox */}
                <div className="flex items-start pt-4 pl-3">
                  <input
                    type="checkbox"
                    checked={checkedIds.has(todo.id)}
                    onChange={() => toggleCheck(todo.id)}
                    className="rounded border-gray-300 mt-0.5"
                  />
                </div>

                {/* Content */}
                <div className="flex-1 p-4 pl-3 min-w-0">
                  <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${URGENCY_BADGE_COLORS[todo.urgency]}`}>
                      {todo.urgency === 'urgent' ? '紧急' : todo.urgency === 'today' ? '今日' : todo.urgency === 'week' ? '本周' : '例行'}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-600">
                      {TYPE_LABELS[todo.type] || todo.type}
                    </span>
                    {todo.createdAt && (
                      <span className="text-xs text-gray-400 ml-auto">{todo.createdAt}</span>
                    )}
                  </div>

                  <div className="mb-1">
                    <button
                      onClick={() => onWorkerClick(todo.workerKey)}
                      className="text-sm font-bold text-gray-900 hover:text-blue-600 transition"
                    >
                      {todo.workerName}
                    </button>
                    {workerDesc && (
                      <span className="text-xs text-gray-400 ml-1.5">({workerDesc})</span>
                    )}
                  </div>

                  <p className="text-sm text-gray-600 mb-3 leading-relaxed">{todo.description}</p>

                  <div className="flex items-center gap-2 flex-wrap">
                    {renderActions(todo)}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed top-4 right-4 z-50 bg-green-600 text-white px-4 py-2.5 rounded-xl text-sm font-bold shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
};

export default WcTodoCenter;
