import React, { useState, useEffect } from 'react';
import {
  Plus, Trash2, GripVertical, ChevronUp, ChevronDown,
  Save, X, AlertCircle, CheckCircle
} from 'lucide-react';
import { getLtcSopTemplatesConfig, LtcSopTemplateConfig } from '../api';

// ---- Types ----------------------------------------------------------------

type EvidenceType = '照片' | 'GPS+签名' | '音频' | '无';
type RoleType = '照护师' | '护士' | '康复师' | '通用';

interface SopStep {
  id: string;
  stepNo: number;
  description: string;
  mandatory: boolean;
  evidenceType: EvidenceType;
  riskHint: string;
}

interface SopTemplate {
  id: string;
  code: string;
  name: string;
  role: RoleType;
  version: string;
  updatedAt: string;
  steps: SopStep[];
}

// ---- Mock Data ------------------------------------------------------------

const mkStep = (id: string, no: number, desc: string, mandatory: boolean, ev: EvidenceType, risk: string): SopStep =>
  ({ id, stepNo: no, description: desc, mandatory, evidenceType: ev, riskHint: risk });

const TEMPLATES: SopTemplate[] = [
  {
    id: 't1', code: 'SOP-001', name: '翻身拍背操作规程', role: '照护师', version: 'v2.1', updatedAt: '2025-12-01',
    steps: [
      mkStep('s1', 1, '评估患者意识及翻身禁忌',           true,  '照片',    '坠床风险'),
      mkStep('s2', 2, '协助侧卧并调整体位至30°',          true,  '照片',    ''),
      mkStep('s3', 3, '空掌拍背，自下而上，持续2分钟',     true,  '无',      ''),
      mkStep('s4', 4, '检查受压皮肤并记录异常',            false, '照片',    '压疮风险'),
      mkStep('s5', 5, '记录完成时间并电子签收',             true,  'GPS+签名',''),
    ],
  },
  {
    id: 't2', code: 'SOP-002', name: '进食照护规程', role: '照护师', version: 'v2.0', updatedAt: '2025-11-15',
    steps: [
      mkStep('s1', 1, '评估吞咽功能及饮食医嘱',            true,  '照片',    '误吸风险'),
      mkStep('s2', 2, '协助患者坐位或半卧位（≥30°）',      true,  '照片',    ''),
      mkStep('s3', 3, '少量多次喂食，观察吞咽反射',        true,  '无',      '误吸风险'),
      mkStep('s4', 4, '进食后保持体位30分钟',               true,  '无',      ''),
      mkStep('s5', 5, '清洁口腔并记录进食量',              false, '照片',    ''),
    ],
  },
  {
    id: 't3', code: 'SOP-003', name: '口腔清洁规程', role: '照护师', version: 'v2.0', updatedAt: '2025-11-10',
    steps: [
      mkStep('s1', 1, '准备用物：漱口液、棉球、手套',       true,  '无',      ''),
      mkStep('s2', 2, '评估口腔黏膜及牙龈状态',            true,  '照片',    '感染风险'),
      mkStep('s3', 3, '依次清洁牙面、颊部、舌面',          true,  '无',      ''),
      mkStep('s4', 4, '记录完成并签收',                    true,  'GPS+签名',''),
    ],
  },
  {
    id: 't4', code: 'SOP-004', name: '床上擦浴规程', role: '照护师', version: 'v2.0', updatedAt: '2025-10-20',
    steps: [
      mkStep('s1', 1, '调节室温至24-26°C，准备热水',        true,  '无',      ''),
      mkStep('s2', 2, '评估皮肤完整性，标记异常部位',        true,  '照片',    '感染风险'),
      mkStep('s3', 3, '依序擦拭：面→颈→胸腹→背→四肢',     true,  '无',      ''),
      mkStep('s4', 4, '重点清洁会阴及皮肤皱褶处',           true,  '无',      '感染风险'),
      mkStep('s5', 5, '涂抹润肤品，协助穿衣',               false, '无',      ''),
      mkStep('s6', 6, '记录皮肤状况并签收',                 true,  'GPS+签名',''),
    ],
  },
  {
    id: 't5', code: 'SOP-005', name: '压疮换药规程', role: '护士', version: 'v2.1', updatedAt: '2025-12-05',
    steps: [
      mkStep('s1', 1, '核对医嘱及知情同意书',               true,  '照片',    ''),
      mkStep('s2', 2, '准备换药包，核查有效期',              true,  '照片',    ''),
      mkStep('s3', 3, '评估创面Pushkin分级并拍照存档',       true,  '照片',    '感染风险'),
      mkStep('s4', 4, '清洁创面：生理盐水冲洗',             true,  '无',      '感染风险'),
      mkStep('s5', 5, '按医嘱上药并覆盖敷料',               true,  '照片',    '操作意外'),
      mkStep('s6', 6, '记录创面尺寸及分级变化',              true,  '照片',    ''),
      mkStep('s7', 7, '整理用物，电子签收',                  true,  'GPS+签名',''),
    ],
  },
  {
    id: 't6', code: 'SOP-006', name: '血糖监测规程', role: '护士', version: 'v2.0', updatedAt: '2025-11-01',
    steps: [
      mkStep('s1', 1, '核对医嘱，确认监测时间点',            true,  '照片',    ''),
      mkStep('s2', 2, '清洁采血部位，酒精消毒',              true,  '无',      '感染风险'),
      mkStep('s3', 3, '采血并读取血糖值',                    true,  '照片',    ''),
      mkStep('s4', 4, '按医嘱记录并报告异常值',              true,  'GPS+签名',''),
    ],
  },
  {
    id: 't7', code: 'SOP-007', name: '尿管护理规程', role: '护士', version: 'v2.1', updatedAt: '2025-12-10',
    steps: [
      mkStep('s1', 1, '核对医嘱及知情同意书',                true,  '照片',    ''),
      mkStep('s2', 2, '准备护理包，戴无菌手套',               true,  '照片',    '感染风险'),
      mkStep('s3', 3, '消毒尿道口及导管接口',                 true,  '照片',    '感染风险'),
      mkStep('s4', 4, '检查引流量及尿液性状',                 true,  '照片',    ''),
      mkStep('s5', 5, '记录护理时间并签收',                   true,  'GPS+签名',''),
    ],
  },
  {
    id: 't8', code: 'SOP-008', name: '跌倒风险评估', role: '通用', version: 'v1.2', updatedAt: '2025-09-01',
    steps: [
      mkStep('s1', 1, '核查Morse跌倒评估量表因素',           true,  '照片',    ''),
      mkStep('s2', 2, '评估步态稳定性（TUG测试）',           true,  '音频',    '跌倒风险'),
      mkStep('s3', 3, '检查居家环境危险因素',                true,  '照片',    '跌倒风险'),
      mkStep('s4', 4, '记录评分并分级（低/中/高）',          true,  '无',      ''),
      mkStep('s5', 5, '告知患者及家属防跌措施',              false, '无',      ''),
    ],
  },
  {
    id: 't9', code: 'SOP-009', name: '认知状态评估', role: '照护师', version: 'v1.1', updatedAt: '2025-08-15',
    steps: [
      mkStep('s1', 1, '向患者及家属说明评估目的',            false, '无',      ''),
      mkStep('s2', 2, '执行MMSE简易精神状态检查（30题）',    true,  '音频',    ''),
      mkStep('s3', 3, '记录各维度得分及总分',                true,  '照片',    ''),
      mkStep('s4', 4, '评估结论并告知照护计划建议',          true,  'GPS+签名',''),
    ],
  },
  {
    id: 't10', code: 'SOP-010', name: '居家环境安全评估', role: '照护师', version: 'v1.0', updatedAt: '2025-07-01',
    steps: [
      mkStep('s1', 1, '检查入口/走廊障碍物及照明',          true,  '照片',    '跌倒风险'),
      mkStep('s2', 2, '检查卫生间防滑及扶手设施',           true,  '照片',    '跌倒风险'),
      mkStep('s3', 3, '检查卧室床铺高度及床栏',             true,  '照片',    '坠床风险'),
      mkStep('s4', 4, '检查用药管理及标签清晰度',           true,  '照片',    '用药风险'),
      mkStep('s5', 5, '检查消防及紧急呼叫设备',             true,  '照片',    ''),
      mkStep('s6', 6, '检查厨房燃气及电器安全',             true,  '照片',    ''),
      mkStep('s7', 7, '综合评分并生成改进建议报告',         true,  '照片',    ''),
      mkStep('s8', 8, '向家属宣教并签收',                   true,  'GPS+签名',''),
    ],
  },
];

// ---- Evidence Badge -------------------------------------------------------

const EV_COLORS: Record<EvidenceType, string> = {
  '照片':     'bg-blue-50 text-blue-600',
  'GPS+签名': 'bg-purple-50 text-purple-600',
  '音频':     'bg-green-50 text-green-600',
  '无':       'bg-gray-100 text-gray-400',
};

const ROLE_COLORS: Record<RoleType, string> = {
  '照护师': 'bg-green-100 text-green-700',
  '护士':   'bg-blue-100 text-blue-700',
  '康复师': 'bg-purple-100 text-purple-700',
  '通用':   'bg-gray-100 text-gray-600',
};

// ---- Step Row (editable) --------------------------------------------------

interface StepRowProps {
  step: SopStep;
  index: number;
  total: number;
  editing: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDelete: () => void;
  onChange: (updated: SopStep) => void;
}

const StepRow: React.FC<StepRowProps> = ({
  step, index, total, editing, onMoveUp, onMoveDown, onDelete, onChange,
}) => (
  <div className="flex gap-3 items-start group">
    {editing && (
      <div className="flex flex-col gap-0.5 mt-1 shrink-0">
        <button
          onClick={onMoveUp}
          disabled={index === 0}
          className="p-0.5 rounded hover:bg-gray-200 disabled:opacity-30 transition-colors"
        >
          <ChevronUp className="w-3.5 h-3.5 text-gray-500" />
        </button>
        <button
          onClick={onMoveDown}
          disabled={index === total - 1}
          className="p-0.5 rounded hover:bg-gray-200 disabled:opacity-30 transition-colors"
        >
          <ChevronDown className="w-3.5 h-3.5 text-gray-500" />
        </button>
      </div>
    )}
    <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
      {step.stepNo}
    </div>
    <div className="flex-1 bg-gray-50 rounded-lg p-3 space-y-2">
      {editing ? (
        <input
          className="w-full text-sm bg-white border border-gray-200 rounded px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
          value={step.description}
          onChange={e => onChange({ ...step, description: e.target.value })}
        />
      ) : (
        <p className="text-sm text-gray-800 font-medium">
          {step.mandatory && <span className="text-red-500 mr-1">*</span>}
          {step.description}
        </p>
      )}
      <div className="flex items-center gap-3 flex-wrap">
        {editing ? (
          <>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={step.mandatory}
                onChange={e => onChange({ ...step, mandatory: e.target.checked })}
                className="w-3.5 h-3.5 rounded accent-blue-600"
              />
              <span className="text-xs text-gray-500">必要步骤</span>
            </label>
            <select
              className="text-xs border border-gray-200 rounded px-1.5 py-1 focus:outline-none focus:ring-1 focus:ring-blue-400"
              value={step.evidenceType}
              onChange={e => onChange({ ...step, evidenceType: e.target.value as EvidenceType })}
            >
              {(['照片', 'GPS+签名', '音频', '无'] as EvidenceType[]).map(ev => (
                <option key={ev}>{ev}</option>
              ))}
            </select>
            <input
              className="flex-1 text-xs bg-white border border-gray-200 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-blue-400"
              placeholder="风险提示（可选）"
              value={step.riskHint}
              onChange={e => onChange({ ...step, riskHint: e.target.value })}
            />
          </>
        ) : (
          <>
            <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${EV_COLORS[step.evidenceType]}`}>
              {step.evidenceType}
            </span>
            {step.riskHint && (
              <span className="flex items-center gap-1 text-[10px] text-amber-600">
                <AlertCircle className="w-3 h-3" />
                {step.riskHint}
              </span>
            )}
            {step.mandatory && (
              <span className="text-[10px] text-red-500 font-bold">必要步骤</span>
            )}
          </>
        )}
      </div>
    </div>
    {editing && (
      <button
        onClick={onDelete}
        className="p-1.5 rounded-lg hover:bg-red-50 text-gray-300 hover:text-red-500 transition-colors mt-0.5 shrink-0"
      >
        <Trash2 className="w-4 h-4" />
      </button>
    )}
  </div>
);

// ---- Main Page ------------------------------------------------------------

const LtcSopTemplatesPage: React.FC = () => {
  const [templates, setTemplates] = useState<SopTemplate[]>(TEMPLATES);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string>(TEMPLATES[0].id);
  const [editing, setEditing] = useState(false);
  const [editSteps, setEditSteps] = useState<SopStep[]>([]);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    getLtcSopTemplatesConfig().then(apiItems => {
      const mapped: SopTemplate[] = apiItems.map(it => {
        let steps: SopStep[] = [];
        try {
          const parsed = JSON.parse(it.stepsJson || '[]');
          steps = (parsed as any[]).map((s: any, idx: number) => ({
            id: `s${idx + 1}`,
            stepNo: idx + 1,
            description: s.description || s.desc || '',
            mandatory: s.mandatory ?? true,
            evidenceType: (s.evidenceType || '无') as EvidenceType,
            riskHint: s.riskHint || '',
          }));
        } catch { /* invalid JSON, empty steps */ }
        return {
          id: it.id,
          code: it.code,
          name: it.name,
          role: (it.role as RoleType) || '通用',
          version: it.version,
          updatedAt: it.updatedAt,
          steps,
        };
      });
      const hasChinese = (s: string) => /[\u4e00-\u9fff]/.test(s);
      if (mapped.length && mapped.some(t => hasChinese(t.name))) {
        setTemplates(mapped);
        setSelectedId(mapped[0].id);
      }
    }).catch(() => { /* keep TEMPLATES */ }).finally(() => setLoading(false));
  }, []);

  const selected = templates.find(t => t.id === selectedId);

  const startEdit = () => {
    setEditSteps((selected?.steps ?? []).map(s => ({ ...s })));
    setEditing(true);
    setSaved(false);
  };

  const cancelEdit = () => {
    setEditing(false);
    setEditSteps([]);
  };

  const saveEdit = () => {
    const renumbered = editSteps.map((s, i) => ({ ...s, stepNo: i + 1 }));
    setTemplates(prev =>
      prev.map(t => t.id === selectedId ? { ...t, steps: renumbered } : t)
    );
    setEditing(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const moveStep = (from: number, to: number) => {
    setEditSteps(prev => {
      const arr = [...prev];
      const [item] = arr.splice(from, 1);
      arr.splice(to, 0, item);
      return arr;
    });
  };

  const deleteStep = (index: number) =>
    setEditSteps(prev => prev.filter((_, i) => i !== index));

  const updateStep = (index: number, updated: SopStep) =>
    setEditSteps(prev => prev.map((s, i) => i === index ? updated : s));

  const addStep = () => {
    setEditSteps(prev => [
      ...prev,
      {
        id: `new-${Date.now()}`,
        stepNo: prev.length + 1,
        description: '新步骤描述',
        mandatory: true,
        evidenceType: '无',
        riskHint: '',
      },
    ]);
  };

  const displaySteps = editing ? editSteps : (selected?.steps ?? []);

  if (loading) return <div className="p-8 text-center text-gray-400">加载中...</div>;

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div>
        <h2 className="text-xl font-black text-gray-900">SOP 模板库</h2>
        <p className="text-sm text-gray-400 mt-0.5">管理服务操作规程模板，定义步骤、证据要求与风险提示</p>
      </div>

      <div className="flex gap-5" style={{ minHeight: 600 }}>
        {/* Left: Template List */}
        <div className="w-72 shrink-0 bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-gray-100 flex items-center justify-between">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">模板列表</p>
            <span className="text-xs text-gray-400">{templates.length} 个</span>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-gray-50">
            {templates.map(t => (
              <button
                key={t.id}
                onClick={() => { setSelectedId(t.id); setEditing(false); }}
                className={`w-full px-4 py-3 text-left transition-colors ${
                  selectedId === t.id ? 'bg-blue-50' : 'hover:bg-gray-50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-mono text-gray-400">{t.code}</p>
                    <p className={`text-sm font-bold mt-0.5 ${selectedId === t.id ? 'text-blue-700' : 'text-gray-800'}`}>
                      {t.name}
                    </p>
                    <div className="flex items-center gap-1.5 mt-1">
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${ROLE_COLORS[t.role]}`}>
                        {t.role}
                      </span>
                      <span className="text-[10px] text-gray-400">{t.steps.length} 步骤</span>
                    </div>
                  </div>
                  <span className="text-[10px] text-gray-400 shrink-0 mt-1">{t.version}</span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Right: Detail / Editor */}
        <div className="flex-1 bg-white rounded-xl shadow-sm border border-gray-100 flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-6 py-4 border-b border-gray-100 flex items-start justify-between">
            <div>
              <p className="text-xs font-mono text-gray-400">{selected?.code}</p>
              <h3 className="text-base font-black text-gray-900 mt-0.5">{selected?.name}</h3>
              <div className="flex items-center gap-2 mt-1.5">
                <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${ROLE_COLORS[selected?.role ?? '']}`}>
                  {selected?.role}
                </span>
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-gray-100 text-gray-500">
                  {selected?.version}
                </span>
                <span className="text-xs text-gray-400">更新于 {selected?.updatedAt}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {saved && (
                <span className="flex items-center gap-1 text-xs text-green-600 font-bold">
                  <CheckCircle className="w-3.5 h-3.5" />
                  已保存
                </span>
              )}
              {editing ? (
                <>
                  <button
                    onClick={cancelEdit}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                    取消
                  </button>
                  <button
                    onClick={saveEdit}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    <Save className="w-3.5 h-3.5" />
                    保存
                  </button>
                </>
              ) : (
                <button
                  onClick={startEdit}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
                >
                  编辑步骤
                </button>
              )}
            </div>
          </div>

          {/* Steps */}
          <div className="flex-1 overflow-y-auto px-6 py-5">
            <div className="flex items-center justify-between mb-4">
              <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                操作步骤 ({displaySteps.length})
              </p>
              {editing && (
                <button
                  onClick={addStep}
                  className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 font-bold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  添加步骤
                </button>
              )}
            </div>
            <div className="space-y-2.5">
              {displaySteps.map((step, i) => (
                <StepRow
                  key={step.id}
                  step={step}
                  index={i}
                  total={displaySteps.length}
                  editing={editing}
                  onMoveUp={() => moveStep(i, i - 1)}
                  onMoveDown={() => moveStep(i, i + 1)}
                  onDelete={() => deleteStep(i)}
                  onChange={(u) => updateStep(i, u)}
                />
              ))}
            </div>

            {/* Legend */}
            {!editing && (
              <div className="mt-6 pt-4 border-t border-gray-100">
                <p className="text-xs text-gray-400 mb-2 font-bold uppercase tracking-wider">图例</p>
                <div className="flex gap-4 flex-wrap">
                  <span className="flex items-center gap-1.5 text-xs text-gray-500">
                    <span className="text-red-500 font-bold">*</span>
                    必要步骤
                  </span>
                  {(['照片', 'GPS+签名', '音频', '无'] as EvidenceType[]).map(ev => (
                    <span key={ev} className="flex items-center gap-1.5 text-xs text-gray-500">
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${EV_COLORS[ev]}`}>{ev}</span>
                      证据类型
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default LtcSopTemplatesPage;
