import React, { useState } from 'react';

/* ── Types ── */
interface SopStep {
  id: string;
  name: string;
  keyPoints: string;
  evidenceType: '文字记录' | '照片' | '视频' | '签名';
}

interface SopTemplate {
  id: string;
  code: string;
  name: string;
  type: '随访 SOP' | '上门 SOP';
  diseases: string[];
  stages: string[];
  steps: SopStep[];
  status: '启用' | '停用';
}

/* ── Constants ── */
const ALL_DISEASES = ['通用', '颅脑损伤', '植物状态', '脊髓损伤', '周围神经损伤', '骨折', '截肢', '手外伤', '关节软组织', '烧伤'];
const ALL_STAGES = ['黄金90天', '常态随访', '阶段复评', '上门履约', '末期评定'];
const EVIDENCE_TYPES: SopStep['evidenceType'][] = ['文字记录', '照片', '视频', '签名'];

/* ── Mock Data ── */
const INITIAL_TEMPLATES: SopTemplate[] = [
  {
    id: 's1', code: 'WCSOP001', name: '黄金90天随访规范', type: '随访 SOP',
    diseases: ['通用'], stages: ['黄金90天'],
    steps: [
      { id: 'step1', name: '核实基本信息', keyPoints: '确认姓名、工伤认定文号、联系方式', evidenceType: '文字记录' },
      { id: 'step2', name: '评估功能状态', keyPoints: '询问近期功能变化，记录主要问题', evidenceType: '文字记录' },
      { id: 'step3', name: '评估风险指标', keyPoints: '询问跌倒、压疮、感染等风险因素', evidenceType: '文字记录' },
      { id: 'step4', name: '记录并上传', keyPoints: '完整记录随访内容，24h内上传系统', evidenceType: '签名' },
    ],
    status: '启用',
  },
  {
    id: 's2', code: 'WCSOP002', name: '常态随访标准流程', type: '随访 SOP',
    diseases: ['通用'], stages: ['常态随访'],
    steps: [
      { id: 'step1', name: '问候与信息核实', keyPoints: '自我介绍，确认对方身份', evidenceType: '文字记录' },
      { id: 'step2', name: '康复进展询问', keyPoints: '了解康复训练执行情况，依从性评估', evidenceType: '文字记录' },
      { id: 'step3', name: '计划节点确认', keyPoints: '告知下次随访时间，约定上门服务', evidenceType: '签名' },
    ],
    status: '启用',
  },
  {
    id: 's3', code: 'WCSOP003', name: '阶段复评随访规范', type: '随访 SOP',
    diseases: ['通用'], stages: ['阶段复评'],
    steps: [
      { id: 'step1', name: '评定前准备', keyPoints: '提前告知评定目的，准备评估工具', evidenceType: '文字记录' },
      { id: 'step2', name: '功能评定执行', keyPoints: '按WCAT工具逐项评定，记录分值', evidenceType: '照片' },
      { id: 'step3', name: '结论与方案调整', keyPoints: '形成阶段复评结论，提出计划调整建议', evidenceType: '签名' },
    ],
    status: '启用',
  },
  {
    id: 's4', code: 'WCSOP004', name: '脊髓损伤专项随访', type: '随访 SOP',
    diseases: ['脊髓损伤'], stages: ['黄金90天', '常态随访'],
    steps: [
      { id: 'step1', name: '并发症专项评估', keyPoints: '重点评估压疮、感染、导尿情况', evidenceType: '文字记录' },
      { id: 'step2', name: '辅助器具使用评估', keyPoints: '轮椅适配、辅具使用情况', evidenceType: '照片' },
      { id: 'step3', name: '家庭环境询问', keyPoints: '居家照护条件、家属能力评估', evidenceType: '文字记录' },
    ],
    status: '启用',
  },
  {
    id: 's5', code: 'WCSOP005', name: '上门康复评定规范', type: '上门 SOP',
    diseases: ['通用'], stages: ['上门履约', '阶段复评'],
    steps: [
      { id: 'step1', name: '抵达确认授权', keyPoints: '出示授权编号AUTH-XXXX，核验有效期', evidenceType: '签名' },
      { id: 'step2', name: '环境安全评估', keyPoints: '评估居家安全隐患', evidenceType: '照片' },
      { id: 'step3', name: '功能实地评定', keyPoints: '按计划服务项执行评定', evidenceType: '视频' },
      { id: 'step4', name: '服务记录上传', keyPoints: '24h内完成服务记录上传', evidenceType: '签名' },
    ],
    status: '启用',
  },
  {
    id: 's6', code: 'WCSOP006', name: '重度照护上门服务规范', type: '上门 SOP',
    diseases: ['脊髓损伤', '植物状态'], stages: ['上门履约'],
    steps: [
      { id: 'step1', name: '核验授权与安全准备', keyPoints: '核验重度照护授权，准备防护用品', evidenceType: '签名' },
      { id: 'step2', name: '照护操作执行', keyPoints: '按WC038-WC043服务项标准操作', evidenceType: '视频' },
      { id: 'step3', name: '皮肤与体位检查', keyPoints: '检查压疮风险部位，记录皮肤状态', evidenceType: '照片' },
      { id: 'step4', name: '家属指导', keyPoints: '现场指导家属照护技能', evidenceType: '文字记录' },
    ],
    status: '启用',
  },
];

/* ── Helpers ── */
let _nextId = 7;
const nextId = () => `s${_nextId++}`;
let _stepId = 100;
const nextStepId = () => `step_${_stepId++}`;

function nextCode(templates: SopTemplate[]): string {
  const nums = templates.map(t => parseInt(t.code.replace('WCSOP', ''), 10)).filter(n => !isNaN(n));
  const max = nums.length ? Math.max(...nums) : 0;
  return `WCSOP${String(max + 1).padStart(3, '0')}`;
}

function blankTemplate(code: string): SopTemplate {
  return { id: nextId(), code, name: '', type: '随访 SOP', diseases: [], stages: [], steps: [], status: '启用' };
}

/* ── Component ── */
const WcSopTemplatesPage: React.FC = () => {
  const [templates, setTemplates] = useState<SopTemplate[]>(INITIAL_TEMPLATES);
  const [activeTab, setActiveTab] = useState<'随访 SOP' | '上门 SOP'>('随访 SOP');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SopTemplate | null>(null);
  const [toast, setToast] = useState('');

  const filtered = templates.filter(t => t.type === activeTab);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 2000); };

  /* ── Actions ── */
  const openNew = () => { setEditing(blankTemplate(nextCode(templates))); setModalOpen(true); };
  const openEdit = (t: SopTemplate) => { setEditing(JSON.parse(JSON.stringify(t))); setModalOpen(true); };

  const handleSave = () => {
    if (!editing) return;
    setTemplates(prev => {
      const idx = prev.findIndex(t => t.id === editing.id);
      if (idx >= 0) { const next = [...prev]; next[idx] = editing; return next; }
      return [...prev, editing];
    });
    setModalOpen(false);
    setEditing(null);
    showToast('模板已保存');
  };

  const toggleStatus = (id: string) => {
    setTemplates(prev => prev.map(t => t.id === id ? { ...t, status: t.status === '启用' ? '停用' : '启用' } : t));
  };

  const copyTemplate = (t: SopTemplate) => {
    const copy: SopTemplate = {
      ...JSON.parse(JSON.stringify(t)),
      id: nextId(),
      code: nextCode(templates),
      name: `${t.name}-副本`,
    };
    setTemplates(prev => [...prev, copy]);
    showToast('模板已复制');
  };

  /* ── Edit helpers ── */
  const updateField = <K extends keyof SopTemplate>(key: K, val: SopTemplate[K]) => {
    setEditing(prev => prev ? { ...prev, [key]: val } : prev);
  };

  const toggleCheckbox = (key: 'diseases' | 'stages', val: string) => {
    if (!editing) return;
    const arr = editing[key];
    updateField(key, arr.includes(val) ? arr.filter(v => v !== val) : [...arr, val]);
  };

  const updateStep = (idx: number, field: keyof SopStep, val: string) => {
    if (!editing) return;
    const steps = [...editing.steps];
    steps[idx] = { ...steps[idx], [field]: val };
    updateField('steps', steps);
  };

  const moveStep = (idx: number, dir: -1 | 1) => {
    if (!editing) return;
    const steps = [...editing.steps];
    const target = idx + dir;
    if (target < 0 || target >= steps.length) return;
    [steps[idx], steps[target]] = [steps[target], steps[idx]];
    updateField('steps', steps);
  };

  const removeStep = (idx: number) => {
    if (!editing) return;
    updateField('steps', editing.steps.filter((_, i) => i !== idx));
  };

  const addStep = () => {
    if (!editing) return;
    updateField('steps', [...editing.steps, { id: nextStepId(), name: '', keyPoints: '', evidenceType: '文字记录' }]);
  };

  /* ── Render ── */
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-100">SOP 模板库</h1>
        <button onClick={openNew} className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-500 flex items-center gap-1.5">+ 新增模板</button>
      </div>

      {/* Tabs */}
      <div className="flex gap-6 border-b border-slate-700">
        {(['随访 SOP', '上门 SOP'] as const).map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`pb-2 text-sm font-medium transition-colors ${activeTab === tab ? 'border-b-2 border-blue-500 text-blue-400' : 'text-slate-400 hover:text-slate-200'}`}>
            {tab}
            <span className="ml-1.5 text-xs bg-slate-700 px-1.5 py-0.5 rounded-full">
              {templates.filter(t => t.type === tab).length}
            </span>
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-slate-800 rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-slate-400 text-left border-b border-slate-700">
              <th className="px-4 py-3 font-medium">模板编号</th>
              <th className="px-4 py-3 font-medium">模板名称</th>
              <th className="px-4 py-3 font-medium">适用病种</th>
              <th className="px-4 py-3 font-medium">适用阶段</th>
              <th className="px-4 py-3 font-medium">步骤数</th>
              <th className="px-4 py-3 font-medium">状态</th>
              <th className="px-4 py-3 font-medium">操作</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(t => (
              <tr key={t.id} className="border-b border-slate-700/50 hover:bg-slate-750">
                <td className="px-4 py-3 text-slate-300 font-mono text-xs">{t.code}</td>
                <td className="px-4 py-3 text-slate-200 font-medium">{t.name}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {t.diseases.map(d => (
                      <span key={d} className={`px-2 py-0.5 text-xs rounded ${d === '通用' ? 'bg-slate-700 text-slate-300' : 'bg-blue-900/50 text-blue-300'}`}>{d}</span>
                    ))}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {t.stages.map(s => (
                      <span key={s} className="px-2 py-0.5 text-xs rounded bg-indigo-900/50 text-indigo-300">{s}</span>
                    ))}
                  </div>
                </td>
                <td className="px-4 py-3 text-slate-300">{t.steps.length}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-0.5 rounded text-xs font-medium ${t.status === '启用' ? 'bg-green-900/50 text-green-300' : 'bg-slate-700 text-slate-400'}`}>
                    {t.status}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-2">
                    <button onClick={() => openEdit(t)} className="text-xs px-2 py-1 rounded bg-blue-700 hover:bg-blue-600 text-white">编辑</button>
                    <button onClick={() => toggleStatus(t.id)} className="text-xs px-2 py-1 rounded bg-slate-600 hover:bg-slate-500 text-slate-200">
                      {t.status === '启用' ? '停用' : '启用'}
                    </button>
                    <button onClick={() => copyTemplate(t)} className="text-xs px-2 py-1 rounded bg-slate-600 hover:bg-slate-500 text-slate-200">复制</button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-500">暂无模板</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Toast */}
      {toast && (
        <div className="fixed top-4 right-4 z-50 bg-green-700 text-white px-4 py-2.5 rounded-lg text-sm font-medium shadow-lg">
          {toast}
        </div>
      )}

      {/* Edit Modal */}
      {modalOpen && editing && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-slate-800 rounded-lg border border-slate-700 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700">
              <h2 className="text-lg font-medium text-slate-100">
                {templates.some(t => t.id === editing.id) ? '编辑SOP模板' : '新增SOP模板'}
              </h2>
              <button onClick={() => { setModalOpen(false); setEditing(null); }} className="text-slate-400 hover:text-slate-200 text-xl leading-none">&times;</button>
            </div>

            {/* Modal Body */}
            <div className="px-6 py-5 space-y-5">
              {/* 模板名称 */}
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-300">模板名称</label>
                <input value={editing.name} onChange={e => updateField('name', e.target.value)}
                  className="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500" />
              </div>

              {/* 适用类型 */}
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-300">适用类型</label>
                <div className="flex gap-4">
                  {(['随访 SOP', '上门 SOP'] as const).map(tp => (
                    <label key={tp} className="flex items-center gap-1.5 text-sm text-slate-300 cursor-pointer">
                      <input type="radio" name="sopType" checked={editing.type === tp} onChange={() => updateField('type', tp)}
                        className="accent-blue-500" />
                      {tp}
                    </label>
                  ))}
                </div>
              </div>

              {/* 适用病种 */}
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-300">适用病种</label>
                <div className="flex flex-wrap gap-2">
                  {ALL_DISEASES.map(d => (
                    <label key={d} className="flex items-center gap-1.5 text-sm text-slate-300 cursor-pointer">
                      <input type="checkbox" checked={editing.diseases.includes(d)} onChange={() => toggleCheckbox('diseases', d)}
                        className="accent-blue-500" />
                      {d}
                    </label>
                  ))}
                </div>
              </div>

              {/* 适用阶段 */}
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-slate-300">适用阶段</label>
                <div className="flex flex-wrap gap-2">
                  {ALL_STAGES.map(s => (
                    <label key={s} className="flex items-center gap-1.5 text-sm text-slate-300 cursor-pointer">
                      <input type="checkbox" checked={editing.stages.includes(s)} onChange={() => toggleCheckbox('stages', s)}
                        className="accent-blue-500" />
                      {s}
                    </label>
                  ))}
                </div>
              </div>

              {/* 步骤列表 */}
              <div className="space-y-1.5">
                <div className="text-sm font-medium text-slate-300">步骤列表</div>
                <div className="space-y-2">
                  {editing.steps.map((step, idx) => (
                    <div key={step.id} className="bg-slate-900 rounded-lg border border-slate-700 p-4 space-y-3">
                      <div className="flex items-start gap-3">
                        <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center shrink-0">{idx + 1}</span>
                        <div className="flex-1 space-y-2">
                          <input value={step.name} onChange={e => updateStep(idx, 'name', e.target.value)} placeholder="步骤名称"
                            className="w-full bg-slate-800 border border-slate-600 rounded px-3 py-2 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500" />
                          <textarea value={step.keyPoints} onChange={e => updateStep(idx, 'keyPoints', e.target.value)} placeholder="执行要点" rows={2}
                            className="w-full bg-slate-800 border border-slate-600 rounded px-3 py-2 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500 resize-none" />
                        </div>
                        <select value={step.evidenceType} onChange={e => updateStep(idx, 'evidenceType', e.target.value)}
                          className="bg-slate-800 border border-slate-600 rounded px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-blue-500">
                          {EVIDENCE_TYPES.map(et => <option key={et} value={et}>{et}</option>)}
                        </select>
                        <div className="flex flex-col gap-1">
                          <button onClick={() => moveStep(idx, -1)} disabled={idx === 0}
                            className="p-1.5 rounded border border-slate-600 text-slate-400 hover:bg-slate-700 disabled:opacity-30">&uarr;</button>
                          <button onClick={() => moveStep(idx, 1)} disabled={idx === editing.steps.length - 1}
                            className="p-1.5 rounded border border-slate-600 text-slate-400 hover:bg-slate-700 disabled:opacity-30">&darr;</button>
                        </div>
                        <button onClick={() => removeStep(idx)} className="p-1.5 rounded border border-red-800 text-red-400 hover:bg-red-900/30">&times;</button>
                      </div>
                    </div>
                  ))}
                </div>
                <button onClick={addStep} className="w-full py-2.5 border-2 border-dashed border-slate-600 rounded-lg text-sm text-slate-400 hover:border-blue-500 hover:text-blue-400 transition-colors">+ 新增步骤</button>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex justify-end gap-2 px-6 py-4 border-t border-slate-700">
              <button onClick={() => { setModalOpen(false); setEditing(null); }}
                className="px-4 py-2 bg-slate-600 hover:bg-slate-500 text-slate-200 rounded text-sm">取消</button>
              <button onClick={handleSave}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded text-sm font-medium">保存</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WcSopTemplatesPage;
