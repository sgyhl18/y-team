import React, { useEffect, useState } from 'react';
import {
  ArrowLeft, RefreshCw, Trash2, Plus, Check, X,
  AlertTriangle, ChevronDown, ChevronUp, ArrowDownRight
} from 'lucide-react';
import {
  getPatientDetail, recalculateScore,
  addChronicDisease, deleteChronicDisease,
  addVital, deleteVital,
  addVisit, deleteVisit,
  addExam, deleteExam,
  updateTask,
  saveAnnualStat, deleteAnnualStat,
  PatientDetail, HgiScoreItem, ChronicDiseaseItem, VitalItem, VisitItem, ExamItem, TaskItem,
  AnnualStatItem, CoverageItem,
} from '../api';

// ── Helpers ───────────────────────────────────────────────────────────────────

const calcAge = (bd: string) => bd ? `${new Date().getFullYear() - new Date(bd).getFullYear()}岁` : '';

const fmtDateTime = (dt: string) => dt ? dt.replace('T', ' ').substring(0, 16) : '';

const fmtVital = (v: VitalItem) => {
  switch (v.metricType) {
    case 'blood_pressure':  return `${v.value1} / ${v.value2} mmHg`;
    case 'blood_glucose':   return `${v.value1} mmol/L`;
    case 'steps':           return `${v.value1} 步`;
    case 'height_weight':   return `${v.value1} cm / ${v.value2} kg`;
    case 'vision':          return `左 ${v.value1} / 右 ${v.value2}`;
    default:                return `${v.value1}${v.value2 != null ? ' / ' + v.value2 : ''} ${v.unit}`;
  }
};

const VITAL_TYPES: Record<string, { label: string; v1: string; v2?: string; unit: string }> = {
  blood_pressure: { label: '血压',     v1: '收缩压',    v2: '舒张压',   unit: 'mmHg'      },
  blood_glucose:  { label: '血糖',     v1: '血糖值',                    unit: 'mmol/L'    },
  steps:          { label: '步数',     v1: '步数',                      unit: '步'        },
  height_weight:  { label: '身高体重', v1: '身高(cm)',  v2: '体重(kg)', unit: 'cm/kg'     },
  vision:         { label: '视力',     v1: '左眼视力',  v2: '右眼视力', unit: '裸眼视力'  },
};

const VISIT_TYPES: Record<string, string> = {
  outpatient:      '普通门诊',
  chronic_special: '门慢特',
  inpatient:       '住院',
};

const SEVERITY_LABEL: Record<string, { label: string; cls: string }> = {
  mild:     { label: '轻度', cls: 'bg-yellow-100 text-yellow-700' },
  moderate: { label: '中度', cls: 'bg-orange-100 text-orange-700' },
  severe:   { label: '重度', cls: 'bg-red-100 text-red-700'       },
};

const Pill: React.FC<{ label: string; cls: string }> = ({ label, cls }) => (
  <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-bold ${cls}`}>{label}</span>
);

const ScoreChip: React.FC<{ label: string; value: number; color: string }> = ({ label, value, color }) => (
  <div className={`text-center px-4 py-2 rounded-xl ${color}`}>
    <p className="text-[10px] font-bold opacity-70 mb-0.5">{label}</p>
    <p className="text-2xl font-black">{value}</p>
  </div>
);

const DelBtn: React.FC<{ onClick: () => void; loading?: boolean }> = ({ onClick, loading }) => (
  <button
    onClick={onClick}
    disabled={loading}
    className="p-1 text-gray-300 hover:text-red-500 transition-colors disabled:opacity-40"
    title="删除"
  >
    {loading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
  </button>
);

// ── Main component ────────────────────────────────────────────────────────────

type Tab = 'chronic' | 'vitals' | 'visits' | 'exams' | 'tasks' | 'annual' | 'outcome';

interface Props { personaKey: string; onBack: () => void; }

const PatientDetailPage: React.FC<Props> = ({ personaKey, onBack }) => {
  const [detail, setDetail]       = useState<PatientDetail | null>(null);
  const [score, setScore]         = useState<HgiScoreItem | null>(null);
  const [tab, setTab]             = useState<Tab>('chronic');
  const [loading, setLoading]     = useState(true);
  const [recalcing, setRecalcing] = useState(false);
  const [deleting, setDeleting]   = useState<number | null>(null);
  const [showForm, setShowForm]   = useState(false);
  const [saving, setSaving]       = useState(false);
  const [err, setErr]             = useState('');

  // per-tab local lists (mutable without full reload)
  const [chronicList, setChronicList]     = useState<ChronicDiseaseItem[]>([]);
  const [vitalList, setVitalList]         = useState<VitalItem[]>([]);
  const [visitList, setVisitList]         = useState<VisitItem[]>([]);
  const [examList, setExamList]           = useState<ExamItem[]>([]);
  const [taskList, setTaskList]           = useState<TaskItem[]>([]);
  const [annualStatList, setAnnualStatList] = useState<AnnualStatItem[]>([]);

  // form states
  const [cForm, setCForm]   = useState<any>({ severity: 'mild' });
  const [vForm, setVForm]   = useState<any>({ metricType: 'blood_pressure', source: '手动录入' });
  const [viForm, setViForm] = useState<any>({ visitType: 'outpatient' });
  const [eForm, setEForm]   = useState<any>({ abnormalCount: 0 });
  const [aForm, setAForm]   = useState<any>({ statYear: new Date().getFullYear() });

  useEffect(() => {
    setLoading(true);
    getPatientDetail(personaKey)
      .then(d => {
        setDetail(d);
        setScore(d.latestScore);
        setChronicList(d.chronicDiseases);
        setVitalList(d.vitals);
        setVisitList(d.visits);
        setExamList(d.exams);
        setTaskList(d.tasks);
        setAnnualStatList(d.annualStats ?? []);
      })
      .catch(e => setErr(e.message))
      .finally(() => setLoading(false));
  }, [personaKey]);

  const handleRecalc = async () => {
    setRecalcing(true);
    setErr('');
    try {
      const s = await recalculateScore(personaKey);
      setScore(s);
    } catch (e: any) { setErr(e.message); }
    finally { setRecalcing(false); }
  };

  const handleDel = async (type: string, id: number) => {
    setDeleting(id);
    try {
      if (type === 'chronic') { await deleteChronicDisease(id); setChronicList(p => p.filter(x => x.id !== id)); }
      if (type === 'vital')   { await deleteVital(id);          setVitalList(p => p.filter(x => x.id !== id)); }
      if (type === 'visit')   { await deleteVisit(id);          setVisitList(p => p.filter(x => x.id !== id)); }
      if (type === 'exam')    { await deleteExam(id);           setExamList(p => p.filter(x => x.id !== id)); }
      if (type === 'annual')  { await deleteAnnualStat(id);     setAnnualStatList(p => p.filter(x => x.id !== id)); }
    } catch (e: any) { setErr(e.message); }
    finally { setDeleting(null); }
  };

  const handleToggleTask = async (task: TaskItem) => {
    try {
      const updated = await updateTask(task.id, { completed: !task.completed });
      setTaskList(p => p.map(t => t.id === task.id ? updated : t));
    } catch (e: any) { setErr(e.message); }
  };

  const handleAddChronic = async () => {
    setSaving(true);
    try {
      const r = await addChronicDisease(personaKey, cForm);
      setChronicList(p => [...p, r]);
      setCForm({ severity: 'mild' });
      setShowForm(false);
    } catch (e: any) { setErr(e.message); }
    finally { setSaving(false); }
  };

  const handleAddVital = async () => {
    setSaving(true);
    const cfg = VITAL_TYPES[vForm.metricType];
    const body = { ...vForm, unit: cfg.unit, measuredAt: (vForm.measuredAt || new Date().toISOString().substring(0, 16)) + ':00' };
    try {
      const r = await addVital(personaKey, body);
      setVitalList(p => [r, ...p]);
      setVForm({ metricType: 'blood_pressure', source: '手动录入' });
      setShowForm(false);
    } catch (e: any) { setErr(e.message); }
    finally { setSaving(false); }
  };

  const handleAddVisit = async () => {
    setSaving(true);
    try {
      const r = await addVisit(personaKey, viForm);
      setVisitList(p => [r, ...p]);
      setViForm({ visitType: 'outpatient' });
      setShowForm(false);
    } catch (e: any) { setErr(e.message); }
    finally { setSaving(false); }
  };

  const handleAddExam = async () => {
    setSaving(true);
    try {
      const r = await addExam(personaKey, eForm);
      setExamList(p => [r, ...p]);
      setEForm({ abnormalCount: 0 });
      setShowForm(false);
    } catch (e: any) { setErr(e.message); }
    finally { setSaving(false); }
  };

  const handleAddAnnualStat = async () => {
    setSaving(true);
    try {
      const r = await saveAnnualStat(personaKey, aForm);
      setAnnualStatList(p => [r, ...p.filter(x => x.statYear !== r.statYear)]);
      setAForm({ statYear: new Date().getFullYear() });
      setShowForm(false);
    } catch (e: any) { setErr(e.message); }
    finally { setSaving(false); }
  };

  // parse coverage JSON from latest score
  const coverageItems: CoverageItem[] = React.useMemo(() => {
    if (!score?.coverageJson) return [];
    try { return JSON.parse(score.coverageJson) as CoverageItem[]; } catch { return []; }
  }, [score?.coverageJson]);

  const profile = detail?.profile;

  // ── Render ──────────────────────────────────────────────────────────────────
  if (loading) return (
    <div className="p-8 text-center text-sm text-gray-400">
      <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2" /> 加载中...
    </div>
  );

  return (
    <div className="p-6 space-y-5 max-w-5xl">

      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 transition-colors">
            <ArrowLeft className="w-4 h-4" /> 返回患者管理
          </button>
          {profile && (
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 bg-blue-100 rounded-full flex items-center justify-center">
                <span className="text-blue-600 font-black text-sm">{profile.name.charAt(0)}</span>
              </div>
              <div>
                <p className="font-black text-gray-900 text-base">{profile.name}</p>
                <p className="text-xs text-gray-400">{calcAge(profile.birthDate)} · {profile.gender === 'M' ? '男' : '女'} · {profile.relation} · {profile.insuranceType}</p>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {score && (
            <>
              <ScoreChip label="H 健康" value={score.hScore}      color="bg-blue-50 text-blue-700" />
              <ScoreChip label="P 保障" value={score.pScore}      color="bg-indigo-50 text-indigo-700" />
              <ScoreChip label="总分"   value={score.totalScore}  color={score.totalScore >= 70 ? 'bg-green-50 text-green-700' : score.totalScore >= 60 ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-700'} />
              <span className="text-xs font-bold text-gray-500 bg-gray-100 px-2 py-1 rounded-lg">{score.scoreLabel}</span>
            </>
          )}
          <button
            onClick={handleRecalc}
            disabled={recalcing}
            className="flex items-center gap-2 bg-blue-600 text-white text-sm font-bold px-4 py-2 rounded-xl shadow-sm hover:bg-blue-700 transition-colors disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${recalcing ? 'animate-spin' : ''}`} /> 重新计算
          </button>
        </div>
      </div>

      {err && (
        <div className="bg-red-50 border border-red-100 text-red-600 text-sm px-4 py-2.5 rounded-lg flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" /> {err}
          <button onClick={() => setErr('')} className="ml-auto"><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Coverage Analysis Panel (shown after recalculate when annual stats exist) */}
      {coverageItems.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between">
            <p className="text-xs font-black text-gray-700 uppercase tracking-wider">商业保险覆盖模拟分析</p>
            {score?.oopAbovePi != null && (
              <span className="text-xs text-gray-500">
                年度目录外自费: <span className="font-bold text-red-600">¥{score.oopAbovePi.toLocaleString()}</span>
                {score.oopWithinPi != null && <> · 统筹内自付: <span className="font-bold text-amber-600">¥{score.oopWithinPi.toLocaleString()}</span></>}
              </span>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-bold text-gray-400 uppercase tracking-wider bg-gray-50 border-b border-gray-100">
                  <th className="px-5 py-2.5">产品</th>
                  <th className="px-5 py-2.5">年保费</th>
                  <th className="px-5 py-2.5">预估赔付</th>
                  <th className="px-5 py-2.5">净收益</th>
                  <th className="px-5 py-2.5">建议</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {coverageItems.map(c => (
                  <tr key={c.code} className="hover:bg-gray-50">
                    <td className="px-5 py-2.5 font-medium">{c.name}</td>
                    <td className="px-5 py-2.5 font-mono text-xs text-gray-500">¥{c.premium}</td>
                    <td className="px-5 py-2.5 font-mono text-xs font-bold text-blue-700">¥{c.covered.toLocaleString()}</td>
                    <td className={`px-5 py-2.5 font-mono text-xs font-black ${c.netBenefit > 0 ? 'text-green-600' : 'text-gray-400'}`}>
                      {c.netBenefit > 0 ? '+' : ''}{c.netBenefit.toLocaleString()}
                    </td>
                    <td className="px-5 py-2.5">
                      {c.recommended
                        ? <span className="text-xs bg-green-100 text-green-700 font-bold px-2 py-0.5 rounded-full">推荐</span>
                        : <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">不划算</span>
                      }
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="px-5 py-2 text-[10px] text-gray-400 border-t border-gray-50">基于最新年度保障数据模拟，净收益 = 预估赔付 - 年保费。仅供参考，实际理赔以保单条款为准。</p>
        </div>
      )}

      {/* Tab bar */}
      <div className="flex gap-1.5 flex-wrap">
        {([
          ['chronic', '慢性病', chronicList.length],
          ['vitals',  '体征数据', vitalList.length],
          ['visits',  '就诊记录', visitList.length],
          ['exams',   '体检报告', examList.length],
          ['tasks',   '健康任务', taskList.length],
          ['annual',  '年度保障数据', annualStatList.length],
          ['outcome', '干预成效', null],
        ] as [Tab, string, number | null][]).map(([key, label, count]) => (
          <button
            key={key}
            onClick={() => { setTab(key); setShowForm(false); }}
            className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors ${
              tab === key ? 'bg-blue-600 text-white shadow-sm' : 'bg-white text-gray-500 border border-gray-200 hover:bg-gray-50'
            }`}
          >
            {label}
            {count != null && <span className="ml-1.5 bg-black/10 px-1.5 py-0.5 rounded-full">{count}</span>}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">

        {/* ── 慢性病 ─────────────────────────────────────────────────────── */}
        {tab === 'chronic' && (
          <>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-bold text-gray-400 uppercase tracking-wider bg-gray-50 border-b border-gray-100">
                  <th className="px-5 py-3">疾病名称</th><th className="px-5 py-3">ICD编码</th>
                  <th className="px-5 py-3">严重程度</th><th className="px-5 py-3">系统分类</th>
                  <th className="px-5 py-3">说明</th><th className="px-3 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {chronicList.length === 0 && (
                  <tr><td colSpan={6} className="px-5 py-8 text-center text-xs text-gray-300">暂无慢性病记录</td></tr>
                )}
                {chronicList.map(d => (
                  <tr key={d.id} className="hover:bg-gray-50">
                    <td className="px-5 py-3 font-medium">{d.diseaseName}</td>
                    <td className="px-5 py-3 text-gray-500 font-mono text-xs">{d.icdCode || '-'}</td>
                    <td className="px-5 py-3"><Pill label={SEVERITY_LABEL[d.severity]?.label ?? d.severity} cls={SEVERITY_LABEL[d.severity]?.cls ?? 'bg-gray-100 text-gray-600'} /></td>
                    <td className="px-5 py-3 text-gray-500">{d.systemCategory || '-'}</td>
                    <td className="px-5 py-3 text-gray-400 text-xs max-w-[200px] truncate" title={d.description}>{d.description || '-'}</td>
                    <td className="px-3 py-3"><DelBtn onClick={() => handleDel('chronic', d.id)} loading={deleting === d.id} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {showForm && (
              <div className="border-t border-gray-100 bg-gray-50 px-5 py-4 space-y-3">
                <p className="text-xs font-bold text-gray-500">添加慢性病</p>
                <div className="grid grid-cols-2 gap-3">
                  <input className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white col-span-2" placeholder="疾病名称 *" value={cForm.diseaseName || ''} onChange={e => setCForm((p: any) => ({ ...p, diseaseName: e.target.value }))} />
                  <input className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white" placeholder="ICD编码" value={cForm.icdCode || ''} onChange={e => setCForm((p: any) => ({ ...p, icdCode: e.target.value }))} />
                  <select className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white" value={cForm.severity} onChange={e => setCForm((p: any) => ({ ...p, severity: e.target.value }))}>
                    <option value="mild">轻度</option><option value="moderate">中度</option><option value="severe">重度</option>
                  </select>
                  <input className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white" placeholder="系统分类（如：心血管）" value={cForm.systemCategory || ''} onChange={e => setCForm((p: any) => ({ ...p, systemCategory: e.target.value }))} />
                  <textarea className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white col-span-2 resize-none h-16" placeholder="备注说明" value={cForm.description || ''} onChange={e => setCForm((p: any) => ({ ...p, description: e.target.value }))} />
                </div>
                <FormActions onSave={handleAddChronic} onCancel={() => setShowForm(false)} saving={saving} />
              </div>
            )}
          </>
        )}

        {/* ── 体征数据 ───────────────────────────────────────────────────── */}
        {tab === 'vitals' && (
          <>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-bold text-gray-400 uppercase tracking-wider bg-gray-50 border-b border-gray-100">
                  <th className="px-5 py-3">测量时间</th><th className="px-5 py-3">类型</th>
                  <th className="px-5 py-3">数值</th><th className="px-5 py-3">来源</th><th className="px-3 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {vitalList.length === 0 && (
                  <tr><td colSpan={5} className="px-5 py-8 text-center text-xs text-gray-300">暂无体征数据</td></tr>
                )}
                {vitalList.map(v => (
                  <tr key={v.id} className="hover:bg-gray-50">
                    <td className="px-5 py-3 text-gray-500 whitespace-nowrap">{fmtDateTime(v.measuredAt)}</td>
                    <td className="px-5 py-3 text-xs text-gray-500">{VITAL_TYPES[v.metricType]?.label ?? v.metricType}</td>
                    <td className="px-5 py-3 font-medium">{fmtVital(v)}</td>
                    <td className="px-5 py-3 text-gray-400 text-xs">{v.source || '-'}</td>
                    <td className="px-3 py-3"><DelBtn onClick={() => handleDel('vital', v.id)} loading={deleting === v.id} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {showForm && (
              <div className="border-t border-gray-100 bg-gray-50 px-5 py-4 space-y-3">
                <p className="text-xs font-bold text-gray-500">添加体征数据</p>
                <div className="grid grid-cols-2 gap-3">
                  <select className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white" value={vForm.metricType} onChange={e => setVForm((p: any) => ({ ...p, metricType: e.target.value }))}>
                    {Object.entries(VITAL_TYPES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                  </select>
                  <input type="datetime-local" className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white" value={vForm.measuredAt || ''} onChange={e => setVForm((p: any) => ({ ...p, measuredAt: e.target.value }))} />
                  <input type="number" step="0.1" className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white" placeholder={VITAL_TYPES[vForm.metricType]?.v1 ?? '数值1'} value={vForm.value1 || ''} onChange={e => setVForm((p: any) => ({ ...p, value1: e.target.value }))} />
                  {VITAL_TYPES[vForm.metricType]?.v2 && (
                    <input type="number" step="0.1" className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white" placeholder={VITAL_TYPES[vForm.metricType].v2} value={vForm.value2 || ''} onChange={e => setVForm((p: any) => ({ ...p, value2: e.target.value }))} />
                  )}
                  <input className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white" placeholder="来源（如：用户自测）" value={vForm.source || ''} onChange={e => setVForm((p: any) => ({ ...p, source: e.target.value }))} />
                </div>
                <FormActions onSave={handleAddVital} onCancel={() => setShowForm(false)} saving={saving} />
              </div>
            )}
          </>
        )}

        {/* ── 就诊记录 ───────────────────────────────────────────────────── */}
        {tab === 'visits' && (
          <>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-bold text-gray-400 uppercase tracking-wider bg-gray-50 border-b border-gray-100">
                  <th className="px-5 py-3">就诊日期</th><th className="px-5 py-3">医院</th>
                  <th className="px-5 py-3">科室</th><th className="px-5 py-3">类型</th>
                  <th className="px-5 py-3">诊断</th><th className="px-5 py-3">总费</th>
                  <th className="px-5 py-3">自付</th><th className="px-3 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {visitList.length === 0 && (
                  <tr><td colSpan={8} className="px-5 py-8 text-center text-xs text-gray-300">暂无就诊记录</td></tr>
                )}
                {visitList.map(v => (
                  <tr key={v.id} className="hover:bg-gray-50">
                    <td className="px-5 py-3 whitespace-nowrap">{v.visitDate}</td>
                    <td className="px-5 py-3 text-gray-600 max-w-[140px] truncate" title={v.hospitalName}>{v.hospitalName}</td>
                    <td className="px-5 py-3 text-gray-500">{v.department}</td>
                    <td className="px-5 py-3"><span className="text-xs bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded font-bold">{VISIT_TYPES[v.visitType] ?? v.visitType}</span></td>
                    <td className="px-5 py-3 text-gray-600">{v.diagnosis}</td>
                    <td className="px-5 py-3 font-mono text-xs">{v.totalCost}</td>
                    <td className="px-5 py-3 font-mono text-xs text-red-600">{(v.cashPaid || 0) + (v.accountPaid || 0)}</td>
                    <td className="px-3 py-3"><DelBtn onClick={() => handleDel('visit', v.id)} loading={deleting === v.id} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {showForm && (
              <div className="border-t border-gray-100 bg-gray-50 px-5 py-4 space-y-3">
                <p className="text-xs font-bold text-gray-500">添加就诊记录</p>
                <div className="grid grid-cols-2 gap-3">
                  <input type="date" className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white" value={viForm.visitDate || ''} onChange={e => setViForm((p: any) => ({ ...p, visitDate: e.target.value }))} />
                  <select className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white" value={viForm.visitType} onChange={e => setViForm((p: any) => ({ ...p, visitType: e.target.value }))}>
                    <option value="outpatient">普通门诊</option><option value="chronic_special">门慢特</option><option value="inpatient">住院</option>
                  </select>
                  <input className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white" placeholder="医院名称 *" value={viForm.hospitalName || ''} onChange={e => setViForm((p: any) => ({ ...p, hospitalName: e.target.value }))} />
                  <input className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white" placeholder="科室 *" value={viForm.department || ''} onChange={e => setViForm((p: any) => ({ ...p, department: e.target.value }))} />
                  <input className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white col-span-2" placeholder="诊断 *" value={viForm.diagnosis || ''} onChange={e => setViForm((p: any) => ({ ...p, diagnosis: e.target.value }))} />
                  <input type="number" className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white" placeholder="总费用" value={viForm.totalCost || ''} onChange={e => setViForm((p: any) => ({ ...p, totalCost: e.target.value }))} />
                  <input type="number" className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white" placeholder="统筹支付" value={viForm.poolPaid || ''} onChange={e => setViForm((p: any) => ({ ...p, poolPaid: e.target.value }))} />
                  <input type="number" className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white" placeholder="账户支付" value={viForm.accountPaid || ''} onChange={e => setViForm((p: any) => ({ ...p, accountPaid: e.target.value }))} />
                  <input type="number" className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white" placeholder="现金支付" value={viForm.cashPaid || ''} onChange={e => setViForm((p: any) => ({ ...p, cashPaid: e.target.value }))} />
                </div>
                <FormActions onSave={handleAddVisit} onCancel={() => setShowForm(false)} saving={saving} />
              </div>
            )}
          </>
        )}

        {/* ── 体检报告 ───────────────────────────────────────────────────── */}
        {tab === 'exams' && (
          <>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-bold text-gray-400 uppercase tracking-wider bg-gray-50 border-b border-gray-100">
                  <th className="px-5 py-3">体检日期</th><th className="px-5 py-3">来源</th>
                  <th className="px-5 py-3">摘要</th><th className="px-5 py-3">异常项数</th><th className="px-3 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {examList.length === 0 && (
                  <tr><td colSpan={5} className="px-5 py-8 text-center text-xs text-gray-300">暂无体检报告</td></tr>
                )}
                {examList.map(e => (
                  <tr key={e.id} className="hover:bg-gray-50">
                    <td className="px-5 py-3 whitespace-nowrap">{e.examDate}</td>
                    <td className="px-5 py-3 text-gray-500">{e.source}</td>
                    <td className="px-5 py-3 text-gray-600 max-w-[280px]">{e.summary}</td>
                    <td className="px-5 py-3">
                      <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${e.abnormalCount > 0 ? 'bg-amber-100 text-amber-700' : 'bg-green-100 text-green-700'}`}>
                        {e.abnormalCount > 0 ? `${e.abnormalCount} 项异常` : '全部正常'}
                      </span>
                    </td>
                    <td className="px-3 py-3"><DelBtn onClick={() => handleDel('exam', e.id)} loading={deleting === e.id} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {showForm && (
              <div className="border-t border-gray-100 bg-gray-50 px-5 py-4 space-y-3">
                <p className="text-xs font-bold text-gray-500">添加体检报告</p>
                <div className="grid grid-cols-2 gap-3">
                  <input type="date" className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white" value={eForm.examDate || ''} onChange={e => setEForm((p: any) => ({ ...p, examDate: e.target.value }))} />
                  <input className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white" placeholder="来源（如：社区体检）" value={eForm.source || ''} onChange={e => setEForm((p: any) => ({ ...p, source: e.target.value }))} />
                  <textarea className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white col-span-2 resize-none h-16" placeholder="体检摘要" value={eForm.summary || ''} onChange={e => setEForm((p: any) => ({ ...p, summary: e.target.value }))} />
                  <input type="number" className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white" placeholder="异常项数量" value={eForm.abnormalCount || ''} onChange={e => setEForm((p: any) => ({ ...p, abnormalCount: e.target.value }))} />
                </div>
                <FormActions onSave={handleAddExam} onCancel={() => setShowForm(false)} saving={saving} />
              </div>
            )}
          </>
        )}

        {/* ── 健康任务 ───────────────────────────────────────────────────── */}
        {tab === 'tasks' && (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs font-bold text-gray-400 uppercase tracking-wider bg-gray-50 border-b border-gray-100">
                <th className="px-5 py-3">任务</th><th className="px-5 py-3">说明</th>
                <th className="px-5 py-3">优先级</th><th className="px-5 py-3">HGI加成</th>
                <th className="px-5 py-3">状态</th><th className="px-5 py-3">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {taskList.length === 0 && (
                <tr><td colSpan={6} className="px-5 py-8 text-center text-xs text-gray-300">暂无健康任务</td></tr>
              )}
              {taskList.map(t => (
                <tr key={t.id} className={`hover:bg-gray-50 ${t.completed ? 'opacity-50' : ''}`}>
                  <td className="px-5 py-3 font-medium">{t.title}</td>
                  <td className="px-5 py-3 text-gray-400 text-xs max-w-[200px]">{t.description}</td>
                  <td className="px-5 py-3">
                    <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${t.priority === 'high' ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-600'}`}>
                      {t.priority === 'high' ? '高优先' : '普通'}
                    </span>
                  </td>
                  <td className="px-5 py-3 text-xs text-blue-600 font-bold">+{t.unlockPoints ?? 0}</td>
                  <td className="px-5 py-3">
                    <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${t.completed ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                      {t.completed ? '已完成' : '待完成'}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <button
                      onClick={() => handleToggleTask(t)}
                      className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors flex items-center gap-1 ${
                        t.completed
                          ? 'text-gray-600 bg-gray-100 hover:bg-gray-200'
                          : 'text-green-700 bg-green-50 hover:bg-green-100'
                      }`}
                    >
                      {t.completed ? <><X className="w-3 h-3" /> 撤销</> : <><Check className="w-3 h-3" /> 完成</>}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* ── 年度保障数据 ──────────────────────────────────────────────── */}
        {tab === 'annual' && (
          <>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-bold text-gray-400 uppercase tracking-wider bg-gray-50 border-b border-gray-100">
                  <th className="px-4 py-3">年份</th>
                  <th className="px-4 py-3">门诊次/费</th>
                  <th className="px-4 py-3">住院次/费</th>
                  <th className="px-4 py-3">统筹内自付</th>
                  <th className="px-4 py-3">目录外自费</th>
                  <th className="px-4 py-3">总自付</th>
                  <th className="px-4 py-3">疾病标志</th>
                  <th className="px-3 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {annualStatList.length === 0 && (
                  <tr><td colSpan={8} className="px-5 py-8 text-center text-xs text-gray-300">暂无年度保障数据，请录入以启用保险覆盖分析</td></tr>
                )}
                {annualStatList.map(s => (
                  <tr key={s.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-black text-blue-700">{s.statYear}</td>
                    <td className="px-4 py-3 text-xs text-gray-600">{s.opVisits}次 / ¥{(s.opTotalCost ?? 0).toLocaleString()}</td>
                    <td className="px-4 py-3 text-xs text-gray-600">{s.admissions}次 / ¥{(s.ipTotalCost ?? 0).toLocaleString()}</td>
                    <td className="px-4 py-3 font-mono text-xs text-amber-700 font-bold">¥{(s.oopWithinPi ?? 0).toLocaleString()}</td>
                    <td className="px-4 py-3 font-mono text-xs text-red-600 font-bold">¥{(s.oopAbovePi ?? 0).toLocaleString()}</td>
                    <td className="px-4 py-3 font-mono text-xs font-bold text-gray-700">¥{(s.oopTotal ?? 0).toLocaleString()}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1 flex-wrap">
                        {s.hasHtn && <span className="text-[10px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded font-bold">HTN</span>}
                        {s.hasDm  && <span className="text-[10px] bg-orange-100 text-orange-600 px-1.5 py-0.5 rounded font-bold">DM</span>}
                        {s.hasCad && <span className="text-[10px] bg-purple-100 text-purple-600 px-1.5 py-0.5 rounded font-bold">CAD</span>}
                        {!s.hasHtn && !s.hasDm && !s.hasCad && <span className="text-[10px] text-gray-300">-</span>}
                      </div>
                    </td>
                    <td className="px-3 py-3"><DelBtn onClick={() => handleDel('annual', s.id)} loading={deleting === s.id} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {showForm && (
              <div className="border-t border-gray-100 bg-gray-50 px-5 py-4 space-y-3">
                <p className="text-xs font-bold text-gray-500">录入年度保障数据（对应 Excel 模型字段）</p>
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-3">
                    <p className="text-[10px] text-gray-400 mb-1.5 font-bold uppercase tracking-wider">基本信息</p>
                    <div className="grid grid-cols-3 gap-3">
                      <div><p className="text-[10px] text-gray-400 mb-1">统计年份</p><input type="number" className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white" value={aForm.statYear || ''} onChange={e => setAForm((p: any) => ({ ...p, statYear: +e.target.value }))} /></div>
                      <div><p className="text-[10px] text-gray-400 mb-1">门诊次数</p><input type="number" className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white" placeholder="op_visits" value={aForm.opVisits || ''} onChange={e => setAForm((p: any) => ({ ...p, opVisits: +e.target.value }))} /></div>
                      <div><p className="text-[10px] text-gray-400 mb-1">门诊总费（元）</p><input type="number" className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white" placeholder="op_total_cost" value={aForm.opTotalCost || ''} onChange={e => setAForm((p: any) => ({ ...p, opTotalCost: +e.target.value }))} /></div>
                      <div><p className="text-[10px] text-gray-400 mb-1">住院次数</p><input type="number" className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white" placeholder="admissions" value={aForm.admissions || ''} onChange={e => setAForm((p: any) => ({ ...p, admissions: +e.target.value }))} /></div>
                      <div><p className="text-[10px] text-gray-400 mb-1">住院总费（元）</p><input type="number" className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white" placeholder="ip_total_cost" value={aForm.ipTotalCost || ''} onChange={e => setAForm((p: any) => ({ ...p, ipTotalCost: +e.target.value }))} /></div>
                    </div>
                  </div>
                  <div className="col-span-3">
                    <p className="text-[10px] text-gray-400 mb-1.5 font-bold uppercase tracking-wider">OOP 分解（关键指标）</p>
                    <div className="grid grid-cols-3 gap-3">
                      <div><p className="text-[10px] text-amber-600 mb-1 font-bold">统筹内自付 oop_within_pi</p><input type="number" className="border border-amber-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-amber-200 w-full bg-white" placeholder="元" value={aForm.oopWithinPi || ''} onChange={e => setAForm((p: any) => ({ ...p, oopWithinPi: +e.target.value }))} /></div>
                      <div><p className="text-[10px] text-red-600 mb-1 font-bold">目录外自费 oop_above_pi</p><input type="number" className="border border-red-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-red-200 w-full bg-white" placeholder="元" value={aForm.oopAbovePi || ''} onChange={e => setAForm((p: any) => ({ ...p, oopAbovePi: +e.target.value }))} /></div>
                      <div><p className="text-[10px] text-gray-400 mb-1">门诊自付 op_oop</p><input type="number" className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white" placeholder="元" value={aForm.opOop || ''} onChange={e => setAForm((p: any) => ({ ...p, opOop: +e.target.value }))} /></div>
                      <div><p className="text-[10px] text-gray-400 mb-1">住院自付 ip_oop</p><input type="number" className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white" placeholder="元" value={aForm.ipOop || ''} onChange={e => setAForm((p: any) => ({ ...p, ipOop: +e.target.value }))} /></div>
                      <div><p className="text-[10px] text-gray-400 mb-1">药店外购 oy_oop</p><input type="number" className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white" placeholder="元" value={aForm.oyOop || ''} onChange={e => setAForm((p: any) => ({ ...p, oyOop: +e.target.value }))} /></div>
                      <div><p className="text-[10px] text-gray-400 mb-1">全年总自付 oop_total</p><input type="number" className="border border-gray-200 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white" placeholder="元" value={aForm.oopTotal || ''} onChange={e => setAForm((p: any) => ({ ...p, oopTotal: +e.target.value }))} /></div>
                    </div>
                  </div>
                  <div className="col-span-3">
                    <p className="text-[10px] text-gray-400 mb-1.5 font-bold uppercase tracking-wider">疾病标志（同 Excel has_* 列）</p>
                    <div className="flex gap-4">
                      {[['hasHtn','高血压 HTN'],['hasDm','糖尿病 DM'],['hasCad','冠心病 CAD']].map(([k, l]) => (
                        <label key={k} className="flex items-center gap-1.5 text-xs text-gray-600 cursor-pointer">
                          <input type="checkbox" className="w-3.5 h-3.5 accent-blue-600" checked={!!aForm[k]} onChange={e => setAForm((p: any) => ({ ...p, [k]: e.target.checked }))} />
                          {l}
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
                <FormActions onSave={handleAddAnnualStat} onCancel={() => setShowForm(false)} saving={saving} />
              </div>
            )}
          </>
        )}

        {/* ── 干预成效 ──────────────────────────────────────────────── */}
        {tab === 'outcome' && (
          <div className="divide-y divide-gray-100">
            {/* Section 1: 健康指标变化 */}
            <div className="px-5 py-4">
              <p className="text-xs font-black text-gray-700 uppercase tracking-wider mb-3">健康指标变化</p>
              <div className="grid grid-cols-2 gap-4">
                {/* 血压 */}
                <div className="bg-gray-50 rounded-xl p-4">
                  <p className="text-xs font-bold text-gray-500 mb-3">血压均值</p>
                  <div className="flex items-center gap-3">
                    <div className="flex-1 text-center">
                      <p className="text-[10px] text-gray-400 mb-1">干预前</p>
                      <p className="text-lg font-black text-gray-700">148/92</p>
                      <p className="text-[10px] text-gray-400">mmHg</p>
                    </div>
                    <div className="flex flex-col items-center gap-0.5">
                      <ArrowDownRight className="w-5 h-5 text-green-500" />
                      <span className="text-[10px] font-bold text-green-600">-16/-10</span>
                    </div>
                    <div className="flex-1 text-center">
                      <p className="text-[10px] text-gray-400 mb-1">干预后</p>
                      <p className="text-lg font-black text-green-700">132/82</p>
                      <p className="text-[10px] text-gray-400">mmHg</p>
                    </div>
                  </div>
                </div>
                {/* HbA1c */}
                <div className="bg-gray-50 rounded-xl p-4">
                  <p className="text-xs font-bold text-gray-500 mb-3">HbA1c</p>
                  <div className="flex items-center gap-3">
                    <div className="flex-1 text-center">
                      <p className="text-[10px] text-gray-400 mb-1">干预前</p>
                      <p className="text-lg font-black text-gray-700">7.8%</p>
                      <p className="text-[10px] text-gray-400">糖化血红蛋白</p>
                    </div>
                    <div className="flex flex-col items-center gap-0.5">
                      <ArrowDownRight className="w-5 h-5 text-green-500" />
                      <span className="text-[10px] font-bold text-green-600">-0.9%</span>
                    </div>
                    <div className="flex-1 text-center">
                      <p className="text-[10px] text-gray-400 mb-1">干预后</p>
                      <p className="text-lg font-black text-green-700">6.9%</p>
                      <p className="text-[10px] text-gray-400">糖化血红蛋白</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Section 2: 任务完成率 vs 同类人群基线 */}
            <div className="px-5 py-4">
              <p className="text-xs font-black text-gray-700 uppercase tracking-wider mb-3">任务完成率 vs 同类人群基线</p>
              <div className="space-y-3">
                {/* 本人 */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-gray-600">本人完成率</span>
                    <span className="text-xs font-black text-blue-700">78%</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-3">
                    <div className="bg-blue-500 h-3 rounded-full" style={{ width: '78%' }} />
                  </div>
                </div>
                {/* 基线 */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-gray-400">同病种人群基线</span>
                    <span className="text-xs font-black text-gray-400">62%</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-3">
                    <div className="bg-gray-300 h-3 rounded-full" style={{ width: '62%' }} />
                  </div>
                </div>
                <p className="text-[10px] text-gray-400">本人完成率高于同病种人群基线 16 个百分点，干预效果显著。</p>
              </div>
            </div>

            {/* Section 3: 观察期赔付记录 */}
            <div className="px-5 py-4">
              <p className="text-xs font-black text-gray-700 uppercase tracking-wider mb-3">观察期赔付记录</p>
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs font-bold text-gray-400 uppercase tracking-wider bg-gray-50 border-b border-gray-100">
                    <th className="px-4 py-2.5">观察期</th>
                    <th className="px-4 py-2.5">是否发生赔付</th>
                    <th className="px-4 py-2.5">赔付金额</th>
                    <th className="px-4 py-2.5">关联任务完成率</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  <tr className="hover:bg-gray-50">
                    <td className="px-4 py-2.5 font-medium">2025-Q3</td>
                    <td className="px-4 py-2.5"><span className="text-xs bg-green-100 text-green-700 font-bold px-1.5 py-0.5 rounded">否</span></td>
                    <td className="px-4 py-2.5 font-mono text-xs text-gray-400">-</td>
                    <td className="px-4 py-2.5 text-xs font-bold text-blue-600">82%</td>
                  </tr>
                  <tr className="hover:bg-gray-50">
                    <td className="px-4 py-2.5 font-medium">2025-Q4</td>
                    <td className="px-4 py-2.5"><span className="text-xs bg-red-100 text-red-700 font-bold px-1.5 py-0.5 rounded">是</span></td>
                    <td className="px-4 py-2.5 font-mono text-xs text-red-600 font-bold">¥3,200</td>
                    <td className="px-4 py-2.5 text-xs font-bold text-blue-600">65%</td>
                  </tr>
                  <tr className="hover:bg-gray-50">
                    <td className="px-4 py-2.5 font-medium">2026-Q1</td>
                    <td className="px-4 py-2.5"><span className="text-xs bg-green-100 text-green-700 font-bold px-1.5 py-0.5 rounded">否</span></td>
                    <td className="px-4 py-2.5 font-mono text-xs text-gray-400">-</td>
                    <td className="px-4 py-2.5 text-xs font-bold text-blue-600">78%</td>
                  </tr>
                </tbody>
              </table>
              <p className="text-[10px] text-gray-400 mt-2">仅 2025-Q4 发生一次赔付（¥3,200），该季度任务完成率降至 65%，低于均值。</p>
            </div>
          </div>
        )}

        {/* Add button (not for tasks or outcome) */}
        {tab !== 'tasks' && tab !== 'outcome' && (
          <div className="px-5 py-3 border-t border-gray-50">
            <button
              onClick={() => setShowForm(f => !f)}
              className="flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:text-blue-800 transition-colors"
            >
              {showForm ? <><ChevronUp className="w-3.5 h-3.5" /> 收起</> : <><Plus className="w-3.5 h-3.5" /> 添加记录</>}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

// ── Shared form action buttons ────────────────────────────────────────────────

const FormActions: React.FC<{ onSave: () => void; onCancel: () => void; saving: boolean }> = ({ onSave, onCancel, saving }) => (
  <div className="flex gap-2">
    <button onClick={onSave} disabled={saving} className="px-4 py-1.5 bg-blue-600 text-white text-xs font-bold rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-60 flex items-center gap-1">
      {saving ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />} 保存
    </button>
    <button onClick={onCancel} className="px-4 py-1.5 bg-white text-gray-600 text-xs font-bold rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors">
      取消
    </button>
  </div>
);

export default PatientDetailPage;
