import React, { useState } from 'react';
import {
  Cpu, Play, Loader2, ChevronDown, ChevronRight,
  Fingerprint, Layers, AlertCircle, GitBranch, ListTodo,
} from 'lucide-react';
import { runFullPipeline, PipelineFullResult } from '../api';

const PRESET_PERSONAS = [
  { group: '核心人物', keys: ['li_main', 'li_father', 'li_mother', 'li_wife', 'li_child'] },
  { group: 'BF-05 测试', keys: [
    'bf05_htn_stable', 'bf05_dm_intensified', 'bf05_combo', 'bf05_healthy',
    'bf05_enrolled', 'bf05_complete', 'bf05_with_gap', 'bf05_multi_path',
  ]},
  { group: 'BF-04 测试', keys: ['bf04_htn_ctrl', 'bf04_dm_ctrl', 'bf04_chd_stable', 'bf04_ckd_enrolled'] },
];

const LAYER_COLOR: Record<string, string> = {
  L0: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  L1: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  L2: 'bg-amber-100 text-amber-800 border-amber-200',
  L3: 'bg-orange-100 text-orange-800 border-orange-200',
  L4: 'bg-red-100 text-red-800 border-red-200',
  L5: 'bg-red-200 text-red-900 border-red-300',
};

const STEP_META = [
  { icon: Fingerprint, label: 'CFE 临床特征提取', color: 'bg-violet-600' },
  { icon: Layers,      label: '人群分层',         color: 'bg-blue-600' },
  { icon: AlertCircle, label: 'CareGap 照护缺口', color: 'bg-amber-600' },
  { icon: GitBranch,   label: 'Pathway 路径分配',  color: 'bg-emerald-600' },
  { icon: ListTodo,    label: '任务生成',          color: 'bg-purple-600' },
];

const FlagChip: React.FC<{ label: string; active: boolean }> = ({ label, active }) => (
  <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold mr-1 mb-1 border ${
    active
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : 'bg-gray-50 text-gray-400 border-gray-200'
  }`}>
    {label.replace(/_PRESENT$/, '').replace(/_/g, ' ')}
    {active ? ' ✓' : ''}
  </span>
);

interface StepCardProps {
  stepIndex: number;
  isLast: boolean;
  children: React.ReactNode;
  defaultOpen?: boolean;
}

const StepCard: React.FC<StepCardProps> = ({ stepIndex, isLast, children, defaultOpen = true }) => {
  const [open, setOpen] = useState(defaultOpen);
  const meta = STEP_META[stepIndex];
  const Icon = meta.icon;
  return (
    <div className="flex gap-3">
      {/* Step indicator column */}
      <div className="flex flex-col items-center shrink-0">
        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-black ${meta.color}`}>
          {stepIndex + 1}
        </div>
        {!isLast && <div className="w-0.5 flex-1 bg-gray-200 my-1" />}
      </div>
      {/* Content */}
      <div className="flex-1 pb-4 min-w-0">
        <button
          onClick={() => setOpen(!open)}
          className="flex items-center gap-2 mb-2 w-full text-left group"
        >
          <Icon className="w-4 h-4 text-gray-500" />
          <span className="text-sm font-bold text-gray-800 group-hover:text-blue-600 transition-colors">{meta.label}</span>
          {open ? <ChevronDown className="w-3.5 h-3.5 text-gray-400" /> : <ChevronRight className="w-3.5 h-3.5 text-gray-400" />}
        </button>
        {open && (
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
            {children}
          </div>
        )}
      </div>
    </div>
  );
};

const PipelinePanoramaPage: React.FC = () => {
  const [personaKey, setPersonaKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [result, setResult] = useState<PipelineFullResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showPresets, setShowPresets] = useState(false);

  const handleRun = async () => {
    const key = personaKey.trim();
    if (!key) return;
    setLoading(true);
    setError(null);
    setResult(null);
    setElapsed(0);
    const t0 = Date.now();
    const timer = setInterval(() => setElapsed(Math.round((Date.now() - t0) / 100) / 10), 100);
    try {
      const res = await runFullPipeline(key);
      setResult(res);
    } catch (e: any) {
      setError(e.message || '流水线运行失败');
    } finally {
      clearInterval(timer);
      setElapsed(Math.round((Date.now() - t0) / 100) / 10);
      setLoading(false);
    }
  };

  const renderCfe = () => {
    if (!result) return null;
    const { diseaseIdentity, clinicalState } = result.cfe;
    const diEntries = Object.entries(diseaseIdentity || {});
    const csEntries = Object.entries(clinicalState || {});
    const presentCount = diEntries.filter(([, v]) => v).length;
    return (
      <div className="space-y-3">
        <div>
          <p className="text-xs font-bold text-gray-600 mb-1.5">
            疾病标识 <span className="text-emerald-600">({presentCount}/{diEntries.length} 阳性)</span>
          </p>
          <div className="flex flex-wrap">{diEntries.map(([k, v]) => <FlagChip key={k} label={k} active={v} />)}</div>
        </div>
        {csEntries.length > 0 && (
          <div>
            <p className="text-xs font-bold text-gray-600 mb-1.5">临床状态</p>
            <div className="flex flex-wrap">{csEntries.map(([k, v]) => <FlagChip key={k} label={k} active={v} />)}</div>
          </div>
        )}
      </div>
    );
  };

  const renderStrat = () => {
    if (!result) return null;
    const s = result.stratification;
    const layerCls = LAYER_COLOR[s.mainLayer] || 'bg-gray-100 text-gray-700 border-gray-200';
    const tracks = [
      { label: '主层级', data: s.mainLayerDetail },
      { label: '受众标签', data: s.audienceTags },
      { label: '专病项目', data: s.diseaseProgramTags },
      { label: '就医事件', data: s.episodeFlags },
      { label: '特殊通道', data: s.specialAccessFlags },
    ];
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          <span className={`text-2xl font-black px-4 py-1.5 rounded-lg border ${layerCls}`}>{s.mainLayer}</span>
          <span className="text-sm text-gray-500">主层级</span>
        </div>
        {tracks.map(t => {
          const items = t.data as any[] | undefined;
          if (!items || items.length === 0) return null;
          return (
            <div key={t.label}>
              <p className="text-xs font-bold text-gray-600 mb-1">{t.label}</p>
              <div className="flex flex-wrap gap-1">
                {items.map((tag: any, i: number) => (
                  <span key={i} className="text-[10px] font-bold bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full border border-blue-100">
                    {tag.label || tag.value || JSON.stringify(tag)}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const renderCareGap = () => {
    if (!result) return null;
    const g = result.careGap;
    const gaps = g.eligible_gaps || [];
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-4">
          <div className="text-center">
            <p className="text-2xl font-black text-amber-600">{gaps.length}</p>
            <p className="text-[10px] text-gray-500 font-bold">eligible gaps</p>
          </div>
        </div>
        {gaps.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left py-1.5 text-gray-500 font-bold">Gap Code</th>
                  <th className="text-left py-1.5 text-gray-500 font-bold">Status</th>
                  <th className="text-left py-1.5 text-gray-500 font-bold">Details</th>
                </tr>
              </thead>
              <tbody>
                {gaps.map((gap: any, i: number) => (
                  <tr key={i} className="border-b border-gray-50">
                    <td className="py-1.5 font-bold text-gray-800">{gap.gapCode || gap.gap_code || '—'}</td>
                    <td className="py-1.5">
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                        (gap.status || '').includes('DUE') ? 'bg-amber-50 text-amber-700' :
                        (gap.status || '').includes('OVERDUE') ? 'bg-red-50 text-red-700' :
                        'bg-gray-50 text-gray-600'
                      }`}>{gap.status || '—'}</span>
                    </td>
                    <td className="py-1.5 text-gray-500">{gap.gap_name || gap.gapName || ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {gaps.length === 0 && <p className="text-xs text-gray-400">无符合条件的照护缺口</p>}
      </div>
    );
  };

  const renderPathway = () => {
    if (!result) return null;
    const p = result.pathway;
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-4">
          <div className="text-center">
            <p className="text-2xl font-black text-emerald-600">{p.totalActive}</p>
            <p className="text-[10px] text-gray-500 font-bold">活跃路径</p>
          </div>
          {p.newlyEnrolled > 0 && (
            <div className="text-center">
              <p className="text-lg font-black text-blue-600">+{p.newlyEnrolled}</p>
              <p className="text-[10px] text-gray-500 font-bold">新入组</p>
            </div>
          )}
          {p.exited > 0 && (
            <div className="text-center">
              <p className="text-lg font-black text-red-500">-{p.exited}</p>
              <p className="text-[10px] text-gray-500 font-bold">退出</p>
            </div>
          )}
        </div>
        {p.enrollments.length > 0 && (
          <div className="space-y-2">
            {p.enrollments.map((e, i) => (
              <div key={i} className="flex items-center gap-3 bg-gray-50 rounded-lg p-2.5 border border-gray-100">
                <div className="shrink-0">
                  <span className="text-[10px] font-black text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                    {e.pathwayCode}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-gray-800 truncate">{e.pathwayName || e.pathwayCode}</p>
                  <p className="text-[10px] text-gray-500">
                    阶段: <span className="font-bold text-gray-700">{e.currentStageName || e.currentStageCode}</span>
                    {' · '}
                    状态: <span className={`font-bold ${e.status === 'ACTIVE' ? 'text-emerald-600' : 'text-gray-500'}`}>{e.status}</span>
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
        {p.enrollments.length === 0 && <p className="text-xs text-gray-400">无路径入组（健康人群或不符合入组条件）</p>}
        {p.stageTransitions?.length > 0 && (
          <div>
            <p className="text-xs font-bold text-gray-600 mb-1">阶段转换</p>
            <pre className="text-[10px] bg-gray-50 rounded-lg p-2 overflow-x-auto text-gray-600">
              {JSON.stringify(p.stageTransitions, null, 2)}
            </pre>
          </div>
        )}
      </div>
    );
  };

  const renderTaskGen = () => {
    if (!result) return null;
    const t = result.taskGeneration;
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-4">
          <div className="text-center">
            <p className="text-2xl font-black text-purple-600">{t.generated}</p>
            <p className="text-[10px] text-gray-500 font-bold">已生成</p>
          </div>
          <div className="text-center">
            <p className="text-lg font-black text-gray-400">{t.skippedDedup}</p>
            <p className="text-[10px] text-gray-500 font-bold">去重跳过</p>
          </div>
          <div className="text-center">
            <p className="text-lg font-black text-gray-400">{t.skippedStageFilter}</p>
            <p className="text-[10px] text-gray-500 font-bold">阶段过滤</p>
          </div>
        </div>
        {t.tasks?.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left py-1.5 text-gray-500 font-bold">任务</th>
                  <th className="text-left py-1.5 text-gray-500 font-bold">类型</th>
                  <th className="text-left py-1.5 text-gray-500 font-bold">阶段</th>
                  <th className="text-left py-1.5 text-gray-500 font-bold">来源</th>
                  <th className="text-left py-1.5 text-gray-500 font-bold">重算</th>
                </tr>
              </thead>
              <tbody>
                {t.tasks.map((task, i) => (
                  <tr key={i} className="border-b border-gray-50">
                    <td className="py-1.5 font-bold text-gray-800 max-w-[200px] truncate">{task.title}</td>
                    <td className="py-1.5">
                      <span className="text-[10px] font-bold bg-purple-50 text-purple-700 px-1.5 py-0.5 rounded-full">
                        {task.taskType}
                      </span>
                    </td>
                    <td className="py-1.5 text-gray-600">{task.stageCode || '—'}</td>
                    <td className="py-1.5 text-gray-500">{task.generationSource}</td>
                    <td className="py-1.5">
                      {task.triggersRecalc === 'FULL_H_RECALC' ? (
                        <span className="text-[10px] font-bold bg-amber-50 text-amber-700 px-1.5 py-0.5 rounded-full">H重算</span>
                      ) : (
                        <span className="text-[10px] text-gray-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {(!t.tasks || t.tasks.length === 0) && t.generated === 0 && (
          <p className="text-xs text-gray-400">未生成任务（无模板或已全部去重）</p>
        )}
      </div>
    );
  };

  return (
    <div className="p-6 space-y-5 max-w-5xl">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <Cpu className="w-5 h-5 text-violet-600" />
          <h1 className="text-xl font-black text-gray-900">BF-01~05 引擎全景调试</h1>
        </div>
        <p className="text-sm text-gray-500">运行完整 5 引擎流水线：CFE → 分层 → CareGap → Pathway → 任务生成</p>
      </div>

      {/* Input bar */}
      <div className="flex items-center gap-3 bg-white rounded-xl border border-gray-200 shadow-sm p-3">
        <div className="flex-1 relative">
          <input
            type="text"
            value={personaKey}
            onChange={e => setPersonaKey(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleRun()}
            placeholder="输入 persona key（如 li_father, bf05_htn_stable）"
            className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-violet-300 focus:border-violet-400"
          />
          <button
            onClick={() => setShowPresets(!showPresets)}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-violet-500 hover:text-violet-700"
          >
            预设 ▾
          </button>
          {showPresets && (
            <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-10 p-3 max-h-60 overflow-y-auto">
              {PRESET_PERSONAS.map(group => (
                <div key={group.group} className="mb-2">
                  <p className="text-[10px] font-black text-gray-400 uppercase tracking-wider mb-1">{group.group}</p>
                  <div className="flex flex-wrap gap-1">
                    {group.keys.map(k => (
                      <button
                        key={k}
                        onClick={() => { setPersonaKey(k); setShowPresets(false); }}
                        className="text-[11px] font-bold text-gray-700 bg-gray-50 hover:bg-violet-50 hover:text-violet-700 px-2 py-1 rounded-md border border-gray-100 transition-colors"
                      >
                        {k}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
        <button
          onClick={handleRun}
          disabled={loading || !personaKey.trim()}
          className="flex items-center gap-1.5 px-4 py-2 bg-violet-600 hover:bg-violet-700 disabled:bg-gray-300 text-white text-sm font-bold rounded-lg transition-colors shrink-0"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
          {loading ? `运行中 ${elapsed}s` : '运行流水线'}
        </button>
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-sm text-red-700">
          <span className="font-bold">运行失败：</span>{error}
        </div>
      )}

      {/* Pipeline result */}
      {result && (
        <div className="space-y-0">
          <div className="flex items-center gap-2 mb-4">
            <span className="text-xs font-black text-gray-400 uppercase tracking-wider">Pipeline Result</span>
            <span className="text-xs text-gray-400">— {result.personaKey} — {elapsed}s</span>
          </div>
          <StepCard stepIndex={0} isLast={false}>{renderCfe()}</StepCard>
          <StepCard stepIndex={1} isLast={false}>{renderStrat()}</StepCard>
          <StepCard stepIndex={2} isLast={false}>{renderCareGap()}</StepCard>
          <StepCard stepIndex={3} isLast={false}>{renderPathway()}</StepCard>
          <StepCard stepIndex={4} isLast={true}>{renderTaskGen()}</StepCard>
        </div>
      )}

      {/* Empty state */}
      {!result && !loading && !error && (
        <div className="text-center py-16">
          <Cpu className="w-12 h-12 text-gray-200 mx-auto mb-3" />
          <p className="text-sm text-gray-400 font-bold">选择一个 persona，点击运行查看 5 引擎全景</p>
        </div>
      )}
    </div>
  );
};

export default PipelinePanoramaPage;
