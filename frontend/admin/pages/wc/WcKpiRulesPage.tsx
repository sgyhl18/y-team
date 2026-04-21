import React, { useState, useEffect, useRef } from 'react';
import { WC_KPI_RULES, WcKpiRule } from '../../wc-api';

const PERIOD_OPTIONS: WcKpiRule['period'][] = ['当月', '滚动30天', '滚动90天'];

const validateRule = (r: Partial<WcKpiRule>): string | null => {
  const t = r.target ?? 0, y = r.warnYellow ?? 0, red = r.warnRed ?? 0;
  if (t <= y) return '目标值必须大于黄色阈值';
  if (y <= red) return '黄色阈值必须大于红色阈值';
  return null;
};

const WcKpiRulesPage: React.FC = () => {
  const [rules, setRules] = useState<WcKpiRule[]>(WC_KPI_RULES);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBuffer, setEditBuffer] = useState<Partial<WcKpiRule>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  useEffect(() => {
    return () => {
      Object.values(timers.current).forEach(clearTimeout);
    };
  }, []);

  const startEdit = (rule: WcKpiRule) => {
    setEditingId(rule.code);
    setEditBuffer({ target: rule.target, warnYellow: rule.warnYellow, warnRed: rule.warnRed, period: rule.period });
    setErrors(prev => { const n = { ...prev }; delete n[rule.code]; return n; });
  };

  const cancelEdit = () => {
    if (editingId) {
      setErrors(prev => { const n = { ...prev }; delete n[editingId]; return n; });
    }
    setEditingId(null);
    setEditBuffer({});
  };

  const saveEdit = (code: string) => {
    const err = validateRule(editBuffer);
    if (err) {
      setErrors(prev => ({ ...prev, [code]: err }));
      return;
    }
    setErrors(prev => { const n = { ...prev }; delete n[code]; return n; });
    setRules(prev => prev.map(r => r.code === code ? { ...r, ...editBuffer } as WcKpiRule : r));
    setSavedIds(prev => [...prev, code]);
    setEditingId(null);
    setEditBuffer({});

    if (timers.current[code]) clearTimeout(timers.current[code]);
    timers.current[code] = setTimeout(() => {
      setSavedIds(prev => prev.filter(id => id !== code));
    }, 3000);
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <h2 className="text-xl font-black text-gray-900">KPI 规则配置</h2>
        <p className="text-sm text-gray-400 mt-0.5">
          配置 WCKPI01–WCKPI10 的目标值与告警阈值。指标名称与分子/分母由规则文档定义，不可修改。
        </p>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-4 text-left bg-gray-50">KPI代码</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-4 text-left bg-gray-50">指标名称</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-4 text-left bg-gray-50">目标值(%)</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-4 text-left bg-gray-50">黄色阈值(%)</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-4 text-left bg-gray-50">红色阈值(%)</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-4 text-left bg-gray-50">统计周期</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-4 text-left bg-gray-50">操作</th>
            </tr>
          </thead>
          <tbody>
            {rules.map(rule => {
              const isEditing = editingId === rule.code;
              const error = errors[rule.code];
              return (
                <React.Fragment key={rule.code}>
                  <tr className="border-b border-gray-100 hover:bg-gray-50/50">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <code className="text-xs font-mono font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded">{rule.code}</code>
                        <span
                          className="text-xs text-gray-400 underline decoration-dashed cursor-help"
                          title={`${rule.numerator} / ${rule.denominator}`}
                        >
                          分子/分母
                        </span>
                        {savedIds.includes(rule.code) && (
                          <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-green-100 text-green-700">已保存</span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="text-sm font-bold text-gray-900">{rule.name}</span>
                    </td>
                    <td className="py-3.5 px-4">
                      {isEditing ? (
                        <input
                          type="number"
                          min={0}
                          max={100}
                          className="w-20 border border-blue-300 rounded-lg px-2 py-1 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                          value={editBuffer.target ?? ''}
                          onChange={e => setEditBuffer(prev => ({ ...prev, target: Number(e.target.value) }))}
                        />
                      ) : (
                        <span className="text-sm font-bold text-gray-900">{rule.target}</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      {isEditing ? (
                        <input
                          type="number"
                          min={0}
                          max={100}
                          className="w-20 border border-blue-300 rounded-lg px-2 py-1 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                          value={editBuffer.warnYellow ?? ''}
                          onChange={e => setEditBuffer(prev => ({ ...prev, warnYellow: Number(e.target.value) }))}
                        />
                      ) : (
                        <span className="text-sm font-bold text-amber-600">{rule.warnYellow}</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      {isEditing ? (
                        <input
                          type="number"
                          min={0}
                          max={100}
                          className="w-20 border border-blue-300 rounded-lg px-2 py-1 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                          value={editBuffer.warnRed ?? ''}
                          onChange={e => setEditBuffer(prev => ({ ...prev, warnRed: Number(e.target.value) }))}
                        />
                      ) : (
                        <span className="text-sm font-bold text-red-600">{rule.warnRed}</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      {isEditing ? (
                        <select
                          className="border border-gray-200 rounded-lg px-2 py-1 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                          value={editBuffer.period ?? '当月'}
                          onChange={e => setEditBuffer(prev => ({ ...prev, period: e.target.value as WcKpiRule['period'] }))}
                        >
                          {PERIOD_OPTIONS.map(p => (
                            <option key={p} value={p}>{p}</option>
                          ))}
                        </select>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-xs bg-indigo-50 text-indigo-700">{rule.period}</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      {isEditing ? (
                        <div className="flex gap-2">
                          <button
                            onClick={() => saveEdit(rule.code)}
                            className="px-3 py-1.5 bg-green-600 text-white rounded-lg text-xs font-bold hover:bg-green-700"
                          >
                            保存
                          </button>
                          <button
                            onClick={cancelEdit}
                            className="px-2 py-1.5 border border-gray-200 text-gray-500 rounded-lg text-xs font-medium hover:bg-gray-50"
                          >
                            取消
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => startEdit(rule)}
                          disabled={editingId !== null}
                          className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          编辑
                        </button>
                      )}
                    </td>
                  </tr>
                  {error && (
                    <tr>
                      <td colSpan={7} className="px-4 py-2">
                        <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-700">{error}</span>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      <div>
        <h3 className="text-sm font-bold text-gray-400 mb-3 flex items-center gap-2">
          Phase 2 KPI
          <span className="px-2 py-0.5 bg-gray-100 text-gray-400 text-xs rounded-full">Phase 2</span>
        </h3>
        <p className="text-xs text-gray-400 mb-4">数据模型已建立，展示层 Phase 2 启用</p>
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden opacity-50">
          <div className="p-4 text-sm text-gray-700">
            WCKPI11 功能恢复率 · WCKPI12 复工率 · WCKPI13 综合功能改善率 · WCKPI14 服务满意度 · WCKPI15 成本效益比
          </div>
        </div>
      </div>
    </div>
  );
};

export default WcKpiRulesPage;
