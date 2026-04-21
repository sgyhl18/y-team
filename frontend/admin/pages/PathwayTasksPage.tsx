import React, { useEffect, useState } from 'react';
import {
  getPathwayTasks, createPathwayTask, updatePathwayTask, deletePathwayTask,
  PathwayHealthTask,
} from '../api';
import { Plus, Trash2, Pencil, X, Check } from 'lucide-react';
import { DataLevelBadge } from '../../shared/DataLevelBadge';
import { EMPTY_MESSAGES, EmptyView, ErrorView, LoadingView } from '../../shared/StateViews';

const LAYER_LABELS: Record<string, string> = {
  L0: 'L0 健康人群', L1: 'L1 亚健康', L2: 'L2 慢病稳定',
  L3: 'L3 慢病复杂', L4: 'L4 重症/高风险', L5: 'L5 康复/失能', S: 'S 特殊渠道',
};
const LAYER_ORDER = ['L0', 'L1', 'L2', 'L3', 'L4', 'L5', 'S'];

const SL_COLORS: Record<string, string> = {
  S1: 'bg-green-100 text-green-700 border-green-200',
  S2: 'bg-yellow-100 text-yellow-700 border-yellow-200',
  S3: 'bg-red-100 text-red-700 border-red-200',
};

const emptyTask = (): PathwayHealthTask => ({
  pathwayCode: '', pathwayLabel: '', layerCode: 'L2',
  taskName: '', taskType: '', frequency: '',
  triggerCondition: '', unlockBenefit: '', serviceLevel: 'S1', sortOrder: 0,
  unlockPoints: 0, healthMeaning: '',
});

const PathwayTasksPage: React.FC = () => {
  const [tasks, setTasks]       = useState<PathwayHealthTask[]>([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId]     = useState<number | null>(null);
  const [form, setForm]         = useState<PathwayHealthTask>(emptyTask());
  const [saving, setSaving]     = useState(false);
  const [filterLayer, setFilterLayer] = useState('');

  useEffect(() => { load(); }, []);

  const load = async () => {
    setLoading(true);
    try { setTasks(await getPathwayTasks()); }
    catch (e: any) { setError(e.message); }
    finally { setLoading(false); }
  };

  const grouped = LAYER_ORDER.reduce<Record<string, PathwayHealthTask[]>>((acc, l) => {
    acc[l] = tasks.filter(t => t.layerCode === l);
    return acc;
  }, {});

  const openCreate = () => { setEditId(null); setForm(emptyTask()); setShowForm(true); };
  const openEdit = (t: PathwayHealthTask) => { setEditId(t.id!); setForm({ ...t }); setShowForm(true); };

  const handleSave = async () => {
    if (!form.taskName.trim() || !form.pathwayCode.trim()) {
      alert('任务名称和路径码不能为空');
      return;
    }
    setSaving(true);
    try {
      if (editId) {
        const updated = await updatePathwayTask(editId, form);
        setTasks(ts => ts.map(t => t.id === editId ? updated : t));
      } else {
        const created = await createPathwayTask(form);
        setTasks(ts => [...ts, created]);
      }
      setShowForm(false);
    } catch (e: any) {
      alert(e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (t: PathwayHealthTask) => {
    if (!confirm(`确认删除任务「${t.taskName}」？`)) return;
    try {
      await deletePathwayTask(t.id!);
      setTasks(ts => ts.filter(x => x.id !== t.id));
    } catch (e: any) { alert(e.message); }
  };

  const f = (k: keyof PathwayHealthTask, v: any) => setForm(p => ({ ...p, [k]: v }));

  const visibleLayers = filterLayer ? [filterLayer] : LAYER_ORDER;

  return (
    <div className="p-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-800">健康任务库</h1>
            <DataLevelBadge level="real" />
          </div>
          <p className="text-sm text-slate-500 mt-0.5">按照人群层级和关怀路径组织的健康干预任务，包含触发条件和解锁权益</p>
        </div>
        <button onClick={openCreate} className="flex items-center gap-1.5 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-blue-700">
          <Plus className="w-4 h-4" /> 新建任务
        </button>
      </div>

      {/* Layer filter */}
      <div className="flex gap-2 mb-5 flex-wrap">
        <button
          onClick={() => setFilterLayer('')}
          className={`px-3 py-1 rounded-full text-xs border font-medium transition-colors ${!filterLayer ? 'bg-slate-800 text-white border-slate-800' : 'text-slate-500 border-slate-300 hover:border-slate-500'}`}
        >
          全部 ({tasks.length})
        </button>
        {LAYER_ORDER.map(l => {
          const cnt = grouped[l]?.length ?? 0;
          if (!cnt) return null;
          return (
            <button
              key={l}
              onClick={() => setFilterLayer(l === filterLayer ? '' : l)}
              className={`px-3 py-1 rounded-full text-xs border font-medium transition-colors ${filterLayer === l ? 'bg-slate-800 text-white border-slate-800' : 'text-slate-500 border-slate-300 hover:border-slate-500'}`}
            >
              {l} ({cnt})
            </button>
          );
        })}
      </div>

      {loading ? <LoadingView text="正在加载任务/工单" /> : error ? <ErrorView text="任务/工单加载失败，请刷新重试" /> : tasks.length === 0 ? <EmptyView text={EMPTY_MESSAGES.admin.configs} /> : (
        <div className="space-y-8">
          {visibleLayers.map(layer => {
            const items = grouped[layer];
            if (!items?.length) return null;

            // group by pathway
            const pathways = Array.from(new Set(items.map(t => t.pathwayCode)));

            return (
              <div key={layer}>
                <h2 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2">
                  <span className="bg-slate-700 text-white text-[11px] px-2 py-0.5 rounded">{layer}</span>
                  {LAYER_LABELS[layer]}
                  <span className="text-slate-400 font-normal">({items.length} 项任务)</span>
                </h2>

                <div className="space-y-3">
                  {pathways.map(pc => {
                    const ptasks = items.filter(t => t.pathwayCode === pc);
                    const pathwayLabel = ptasks[0]?.pathwayLabel ?? pc;
                    return (
                      <div key={pc} className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                        <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 flex items-center gap-2">
                          <span className="font-mono text-xs text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">{pc}</span>
                          <span className="text-sm font-semibold text-slate-700">{pathwayLabel}</span>
                          <span className="text-xs text-slate-400 ml-auto">{ptasks.length} 项</span>
                        </div>
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="text-slate-400 text-left border-b border-slate-100">
                              <th className="px-4 py-2 font-medium w-8">#</th>
                              <th className="px-2 py-2 font-medium">任务名称</th>
                              <th className="px-2 py-2 font-medium w-20">类型</th>
                              <th className="px-2 py-2 font-medium w-20">频次</th>
                              <th className="px-2 py-2 font-medium">触发条件</th>
                              <th className="px-2 py-2 font-medium">解锁权益</th>
                              <th className="px-2 py-2 font-medium w-14">积分</th>
                              <th className="px-2 py-2 font-medium w-14">服务级</th>
                              <th className="px-2 py-2 w-16"></th>
                            </tr>
                          </thead>
                          <tbody>
                            {ptasks.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)).map((t, i) => (
                              <tr key={t.id} className="border-b border-slate-50 hover:bg-slate-50">
                                <td className="px-4 py-2 text-slate-400">{i + 1}</td>
                                <td className="px-2 py-2 font-medium text-slate-800">{t.taskName}</td>
                                <td className="px-2 py-2 text-slate-500">{t.taskType ?? '—'}</td>
                                <td className="px-2 py-2 text-slate-500">{t.frequency ?? '—'}</td>
                                <td className="px-2 py-2 text-slate-600 max-w-[200px]">
                                  <span className="line-clamp-2">{t.triggerCondition ?? '—'}</span>
                                </td>
                                <td className="px-2 py-2 text-slate-600 max-w-[180px]">
                                  <span className="line-clamp-2">{t.unlockBenefit ?? '—'}</span>
                                </td>
                                <td className="px-2 py-2">
                                  {(t.unlockPoints ?? 0) > 0 ? (
                                    <span className="inline-block px-1.5 py-0.5 rounded text-[11px] font-bold bg-green-100 text-green-700">+{t.unlockPoints}</span>
                                  ) : (
                                    <span className="text-slate-300">&mdash;</span>
                                  )}
                                </td>
                                <td className="px-2 py-2">
                                  {t.serviceLevel && (
                                    <span className={`border px-1.5 py-0.5 rounded text-[11px] font-medium ${SL_COLORS[t.serviceLevel] ?? 'bg-slate-100 text-slate-500'}`}>
                                      {t.serviceLevel}
                                    </span>
                                  )}
                                </td>
                                <td className="px-2 py-2">
                                  <div className="flex gap-1">
                                    <button onClick={() => openEdit(t)} className="text-slate-300 hover:text-blue-500 p-1">
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                    <button onClick={() => handleDelete(t)} className="text-slate-300 hover:text-red-500 p-1">
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Form modal */}
      {showForm && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl w-full max-w-xl shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b">
              <h2 className="font-bold text-slate-800">{editId ? '编辑任务' : '新建健康任务'}</h2>
              <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="px-5 py-4 space-y-3 max-h-[70vh] overflow-y-auto">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">路径码 *</label>
                  <input className="w-full border rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-400" placeholder="V02" value={form.pathwayCode} onChange={e => f('pathwayCode', e.target.value)} />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-600 mb-1">路径名称</label>
                  <input className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400" placeholder="糖尿病管理" value={form.pathwayLabel} onChange={e => f('pathwayLabel', e.target.value)} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">层级</label>
                  <select className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400" value={form.layerCode} onChange={e => f('layerCode', e.target.value)}>
                    {LAYER_ORDER.map(l => <option key={l} value={l}>{l}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">服务级别</label>
                  <select className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400" value={form.serviceLevel ?? 'S1'} onChange={e => f('serviceLevel', e.target.value)}>
                    <option value="S1">S1 – 轻度服务</option>
                    <option value="S2">S2 – 中度服务</option>
                    <option value="S3">S3 – 密集服务</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">任务名称 *</label>
                <input className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400" placeholder="如：HbA1c季度检测提醒" value={form.taskName} onChange={e => f('taskName', e.target.value)} />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">任务类型</label>
                  <input className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400" placeholder="检测/用药/复诊/评估" value={form.taskType ?? ''} onChange={e => f('taskType', e.target.value)} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">执行频次</label>
                  <input className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400" placeholder="每季度/每年/一次性" value={form.frequency ?? ''} onChange={e => f('frequency', e.target.value)} />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">触发条件</label>
                <textarea className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400" rows={2} placeholder="如：T0入组时；T+90天随访；PDC<80%" value={form.triggerCondition ?? ''} onChange={e => f('triggerCondition', e.target.value)} />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">解锁权益</label>
                <textarea className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400" rows={2} placeholder="如：解锁检测费报销上限提升至200元" value={form.unlockBenefit ?? ''} onChange={e => f('unlockBenefit', e.target.value)} />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">积分奖励</label>
                <input type="number" min={0} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400" placeholder="0" value={form.unlockPoints ?? 0} onChange={e => f('unlockPoints', +e.target.value)} />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">健康意义说明</label>
                <textarea className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400" rows={2} placeholder="选填：说明本任务对 HGI 的影响，留空则使用系统模板" value={form.healthMeaning ?? ''} onChange={e => f('healthMeaning', e.target.value)} />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">排序</label>
                <input type="number" className="w-24 border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400" value={form.sortOrder ?? 0} onChange={e => f('sortOrder', +e.target.value)} />
              </div>
            </div>

            <div className="flex justify-end gap-3 px-5 py-4 border-t">
              <button onClick={() => setShowForm(false)} className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg">取消</button>
              <button onClick={handleSave} disabled={saving} className="flex items-center gap-1.5 px-5 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50">
                <Check className="w-4 h-4" />{saving ? '保存中…' : '保存'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PathwayTasksPage;
