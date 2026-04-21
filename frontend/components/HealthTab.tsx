
import React, { useState, useEffect } from 'react';
import { HealthSubTab, PersonaKey } from '../types';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, BarChart, Bar, ReferenceLine, Legend } from 'recharts';
import { Activity, AlertTriangle, ChevronRight, ClipboardCheck, Zap, Heart, Shield, Plus, Footprints, Info, Eye, Ruler, Brain, Thermometer, UserCheck, Utensils, Calendar, Upload, Key, UserPlus, ShieldCheck, FileText, X, CheckCircle2, MapPin, User, Clock, FileEdit, Check, Sparkles, ChevronDown } from 'lucide-react';
import { getHealthAnalysis, getVitals, getManagementTasks, getScoreExplain, initDemoSession, getHealthMeaning, getServiceRecommendations, getServiceChecklist, updateServiceChecklistItem, getPatientReferrals, HealthAnalysis, VitalData, TaskData, ScoreExplainData, ServiceRecommendation, ChecklistStatus, ReferralData } from '../api';
import { PATIENT_BP_AI, PATIENT_TASK_AI_EXPLAIN } from '../shared/aiPersonaConfig';
import { cityConfig } from '../shared/city-configs';
import CareGapReminder from './CareGapReminder';
import WorkflowPlanSection from './WorkflowPlanSection';
// D-17 决策(brainstorm-decisions.md): 按 diseaseCode 展示默认关注指标集
import diseaseMetricMatrix from '../config/disease-metric-matrix.json';

// persona → 主要 diseaseCode 映射(来源: 09-disease-queue.md V26 migration 的 7 DiseaseCode)
const PERSONA_DISEASE_MAP: Record<PersonaKey, string> = {
  li_main: 'HEALTHY_ADULT',
  li_wife: 'HEALTHY_ADULT',
  li_father: 'STROKE_rehab',
  li_mother: 'DM_comp',
  li_child: 'CHILDREN',
};

// 指标 key → 中文显示(用于 D-17 推荐卡)
const METRIC_KEY_LABEL: Record<string, string> = {
  blood_pressure: '血压', heart_rate: '心率', weight: '体重', height: '身高', bmi: 'BMI',
  steps: '步数', sleep_hours: '睡眠', blood_glucose: '血糖', hba1c: '糖化血红蛋白',
  medication_pdc: '用药依从', kidney_function: '肾功能', ldl_c: 'LDL-C',
  exercise_capacity: '运动耐量', foot_exam: '足部检查', eye_exam: '眼底检查',
  spo2: '血氧', breath_frequency: '呼吸', fev1: '肺功能', exacerbation_history: '急性加重',
  adl_barthel: 'ADL', rehab_progress: '康复进度', swallow_assessment: '吞咽评估',
  vision: '视力', dental: '口腔', vaccine_progress: '疫苗', lipids: '血脂',
  followup_adherence: '随访依从', complication_check: '并发症筛查',
  care_plan_progress: '照护方案', incident_count: '不良事件', feeding_status: '进食状态',
};

interface HealthTabProps {
  persona: PersonaKey;
  initialSubTab?: HealthSubTab;
  onSubTabChange?: (tab: HealthSubTab) => void;
  onNavigatePage?: (page: import('../types').Page) => void;
  onNavigateSelfTest?: (key: string) => void;
}

const HealthTab: React.FC<HealthTabProps> = ({ persona, initialSubTab = 'analysis', onSubTabChange, onNavigatePage, onNavigateSelfTest }) => {
  const [activeTab, setActiveTab] = useState<HealthSubTab>(initialSubTab);
  const [activeSystem, setActiveSystem] = useState<string | null>(null);
  const [activeChildSubMetric, setActiveChildSubMetric] = useState<'height' | 'weight'>('height');
  const [showNursingPlan, setShowNursingPlan] = useState(false);
  const [showLtcApply, setShowLtcApply] = useState(false);
  const [ltcDescription, setLtcDescription] = useState('');
  const [ltcSubmitted, setLtcSubmitted] = useState(false);
  const [toast, setToast] = useState('');
  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 2500); };
  const [showAlertBanner, setShowAlertBanner] = useState(true);
  const [expandedAiTasks, setExpandedAiTasks] = useState<Record<string, boolean>>({});
  
  // Define persona-specific metrics
  const getPersonaMetrics = (p: PersonaKey) => {
    switch (p) {
      case 'li_main': return ['血压', '步数'];
      case 'li_wife': return ['步数'];
      case 'li_father':
      case 'li_mother': return ['血压', '血糖', '步数'];
      case 'li_child': return ['身高体重', '视力', '步数'];
      default: return ['血压', '步数'];
    }
  };

  const metrics = getPersonaMetrics(persona);
  const [activeMetric, setActiveMetric] = useState(metrics[0]);

  // API state
  const [apiAnalysis, setApiAnalysis] = useState<HealthAnalysis | null>(null);
  const [apiVitals, setApiVitals] = useState<Record<string, VitalData[]>>({});
  const [apiTasks, setApiTasks] = useState<TaskData[] | null>(null);
  const [apiExplain, setApiExplain] = useState<ScoreExplainData | null>(null);
  const [recommendations, setRecommendations] = useState<ServiceRecommendation[]>([]);
  const [activeReferrals, setActiveReferrals] = useState<ReferralData[]>([]);
  const checklistStorageKey = `hgi_checklist_${persona}`;
  const [checklistState, setChecklistState] = useState<Record<string, ChecklistStatus>>(() => {
    try {
      const saved = localStorage.getItem(`hgi_checklist_${persona}`);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const fmtDate = (dt: string) => (dt || '').substring(5, 10); // 'MM-DD'

  useEffect(() => {
    if (initialSubTab) setActiveTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    const currentMetrics = getPersonaMetrics(persona);
    if (!currentMetrics.includes(activeMetric)) {
      setActiveMetric(currentMetrics[0]);
    }
  }, [persona, activeMetric]);

  useEffect(() => {
    setApiAnalysis(null);
    setApiVitals({});
    setApiTasks(null);
    setApiExplain(null);
    setRecommendations([]);

    const metricMap: Record<string, string> = {
      '血压': 'blood_pressure', '血糖': 'blood_glucose',
      '步数': 'steps', '视力': 'vision', '身高体重': 'height_weight',
    };

    initDemoSession().then(() => {
      getHealthAnalysis(persona).then(setApiAnalysis).catch(() => {});
      getManagementTasks(persona).then(setApiTasks).catch(() => {});
      getScoreExplain(persona).then(setApiExplain).catch(() => {});
      getServiceRecommendations(persona).then(setRecommendations).catch(() => {});
      getServiceChecklist(persona).then(state => {
        setChecklistState(state);
        localStorage.setItem(`hgi_checklist_${persona}`, JSON.stringify(state));
      }).catch(() => {});
      getPatientReferrals(persona).then(refs => {
        setActiveReferrals(refs.filter(r => !['completed', 'closed'].includes(r.status)));
      }).catch(() => {});
      getPersonaMetrics(persona).forEach(m => {
        const key = metricMap[m];
        if (key) getVitals(persona, key)
          .then(data => setApiVitals(prev => ({ ...prev, [key]: data })))
          .catch(() => {});
      });
    }).catch(() => {});
  }, [persona]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(checklistStorageKey);
      setChecklistState(saved ? JSON.parse(saved) : {});
    } catch {
      setChecklistState({});
    }
  }, [checklistStorageKey]);

  const toggleChecklistItem = (itemId: string) => {
    const prevStatus = checklistState[itemId] ?? 'PENDING';
    const nextStatus: ChecklistStatus = prevStatus === 'COMPLETED' ? 'PENDING' : 'COMPLETED';
    const nextState = { ...checklistState, [itemId]: nextStatus };
    setChecklistState(nextState);
    localStorage.setItem(checklistStorageKey, JSON.stringify(nextState));
    updateServiceChecklistItem(persona, itemId, nextStatus).catch(() => {
      const rollback = { ...nextState, [itemId]: prevStatus };
      setChecklistState(rollback);
      localStorage.setItem(checklistStorageKey, JSON.stringify(rollback));
    });
  };

  const personaData = {
    li_main: { h: 72, desc: '亚健康状态，血压风险预警', diseases: [], risks: ['心脑血管', '代谢系统'], systems: [{ name: '心血管', count: 1 }, { name: '内分泌', count: 1 }] },
    li_father: { h: 55, desc: '脑梗康复期，专病持续监测', diseases: ['脑卒中后遗症', '高血压 3 级'], risks: ['神经系统', '心血管系统'], systems: [{ name: '神经系统', count: 2 }, { name: '心血管', count: 2 }] },
    li_mother: { h: 70, desc: '慢病稳定，关注并发症筛查', diseases: ['2型糖尿病', '原发性高血压'], risks: ['代谢系统', '视官系统'], systems: [{ name: '内分泌', count: 2 }, { name: '感觉器官', count: 1 }] },
    li_wife: { h: 84, desc: '健康良好，需完成年度筛查', diseases: [], risks: ['生殖系统'], systems: [{ name: '生殖系统', count: 1 }] },
    li_child: { h: 86, desc: '发育关键期，关注视力口腔', diseases: [], risks: ['感觉器官', '消化系统'], systems: [{ name: '感觉器官', count: 1 }, { name: '消化系统', count: 1 }] }
  };

  const mockCurrent = personaData[persona];
  const analysisDiseases = Array.isArray(apiAnalysis?.diseases) ? apiAnalysis.diseases : [];
  const analysisSystemAbnormalities = Array.isArray(apiAnalysis?.systemAbnormalities) ? apiAnalysis.systemAbnormalities : [];
  const explainDimensions = Array.isArray(apiExplain?.hDimensions) ? apiExplain.hDimensions : [];
  const safeRecommendations = Array.isArray(recommendations) ? recommendations : [];
  const current = {
    h: apiAnalysis?.hScore ?? mockCurrent.h,
    desc: apiAnalysis?.scoreLabel ?? mockCurrent.desc,
    diseases: apiAnalysis ? analysisDiseases.map(d => d.diseaseName) : mockCurrent.diseases,
    risks: apiAnalysis ? analysisSystemAbnormalities : mockCurrent.risks,
    systems: apiAnalysis
      ? Object.entries(
          analysisDiseases.reduce((acc, d) => {
            acc[d.systemCategory] = (acc[d.systemCategory] || 0) + 1;
            return acc;
          }, {} as Record<string, number>)
        ).map(([name, count]) => ({ name, count }))
      : mockCurrent.systems,
  };
  const systemsList = [
    { id: 'cv', name: '心血管', icon: Heart },
    { id: 'endo', name: '内分泌', icon: Zap },
    { id: 'neuro', name: '神经系统', icon: Activity },
    { id: 'sens', name: '感觉器官', icon: Shield },
    { id: 'rep', name: '生殖系统', icon: Heart },
    { id: 'dig', name: '消化系统', icon: Zap },
    { id: 'uro', name: '泌尿系统', icon: Shield },
    { id: 'mus', name: '运动骨骼', icon: Activity }
  ];

  const renderAnalysis = () => {
    const noDisease = current.systems.length === 0;

    const peerRisks: Record<PersonaKey, Array<{ icon: any; title: string; tip: string; high: boolean }>> = {
      li_main: [
        { icon: Heart,    title: '心血管 / 高血压风险',   tip: '35-45岁男性高血压检出率约25%，建议年度血压监测', high: true },
        { icon: Zap,      title: '代谢系统 / 血脂血糖',   tip: '同龄男性血脂异常高发，定期检测可早期干预', high: true },
        { icon: Utensils, title: '消化道 / 胃肠健康',     tip: '胃炎/肠息肉在此年龄段高发，适时检查消化道', high: false },
      ],
      li_wife: [
        { icon: Zap,      title: '甲状腺 / 结节筛查',     tip: '育龄女性甲状腺结节检出率超30%，建议年度颈部超声', high: true },
        { icon: Heart,    title: '两癌筛查 / 宫颈·乳腺', tip: '宫颈癌、乳腺癌是该年龄段女性重点预防项目', high: true },
        { icon: Activity, title: '骨密度 / 骨质疏松预防', tip: '女性骨量下降较早，规律负重运动并补充钙质可干预', high: false },
      ],
      li_child: [
        { icon: Eye,      title: '视力 / 近视高发期',     tip: '6-12岁近视高发，建议每6个月验光并增加户外活动', high: true },
        { icon: Shield,   title: '口腔 / 龋齿防治',       tip: '换牙期龋齿高发，建议每半年口腔检查+窝沟封闭', high: true },
        { icon: Activity, title: '脊柱 / 姿势管理',       tip: '生长期关注脊柱侧弯，重视书桌坐姿与书包重量', high: false },
      ],
      li_father: [],
      li_mother: [],
    };

    const headAffected  = current.systems.some(s => ['神经系统', '感觉器官'].includes(s.name));
    const chestAffected = current.systems.some(s => s.name === '心血管');
    const midAffected   = current.systems.some(s => ['内分泌', '消化系统'].includes(s.name));
    const lowerAffected = current.systems.some(s => ['泌尿系统', '生殖系统'].includes(s.name));
    const limbAffected  = current.systems.some(s => s.name === '运动骨骼');

    const dotFill   = (on: boolean) => on ? '#ef4444' : noDisease ? '#4ade80' : '#e2e8f0';
    const dotStroke = (on: boolean) => on ? '#dc2626' : noDisease ? '#22c55e' : '#d1d5db';
    const bodyFill   = noDisease ? '#f0fdf4' : '#f8fafc';
    const bodyStroke = noDisease ? '#86efac' : '#cbd5e1';

    const scoreLabelDesc: Record<string, string> = {
      '照护优秀':   '各项健康管理指标达标，继续保持',
      '照护良好':   '整体照护状况良好，关注薄弱维度',
      '需提升':     '存在可干预缺口，参考下方维度分析',
      '需优先改善': '建议优先处理下方标注的管理缺口',
    };
    const descLine = noDisease
      ? '暂无系统性疾病风险 · 维持良好健康习惯'
      : (scoreLabelDesc[current.desc] ?? '');

    // D-17: 按 persona 的主要 diseaseCode 读取默认关注指标集
    const personaDiseaseCode = PERSONA_DISEASE_MAP[persona];
    const diseaseRec = (diseaseMetricMatrix.by_disease_code as Record<string, {
      name: string; default_metrics: string[]; alert_priority: string[]; hide_metrics: string[];
    }>)[personaDiseaseCode];

    return (
    <div className="space-y-4 px-4 pb-24">
      {/* D-17 专病推荐关注指标卡(按 diseaseCode 从 disease-metric-matrix.json 读取) */}
      {diseaseRec && diseaseRec.default_metrics.length > 0 && (
        <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 mt-2">
          <div className="flex items-center gap-1.5 mb-2">
            <Sparkles className="w-3 h-3 text-blue-500 shrink-0" />
            <span className="text-[10px] font-black text-blue-700 uppercase tracking-wider">
              专病推荐关注 · {diseaseRec.name}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {diseaseRec.default_metrics.map(k => {
              const isPriority = diseaseRec.alert_priority.includes(k);
              return (
                <span
                  key={k}
                  className={`px-2 py-0.5 text-[9px] font-bold rounded-full border ${
                    isPriority
                      ? 'bg-red-50 text-red-600 border-red-200'
                      : 'bg-white text-blue-600 border-blue-200'
                  }`}
                >
                  {isPriority && '⚠ '}{METRIC_KEY_LABEL[k] ?? k}
                </span>
              );
            })}
          </div>
          <p className="text-[9px] text-blue-400 mt-1.5 leading-relaxed">
            红色标记为本病种重点监测项,建议优先关注
          </p>
        </div>
      )}

      {/* H score card */}
      <div className="bg-blue-600 text-white p-4 rounded-xl shadow-lg mt-2">
        <p className="text-xs opacity-80 uppercase tracking-widest font-bold mb-1">您的健康状况</p>
        <p className="text-xs opacity-60 mb-2">基于近12个月就医、用药与管理数据综合评估</p>
        <div className="flex items-end justify-between">
          <div>
            <p className="text-lg font-bold">
              <span className="text-2xl font-black mr-2">{current.h} 分</span>{current.desc}
            </p>
            {descLine && <p className="text-[11px] opacity-70 mt-1">{descLine}</p>}
          </div>
          {noDisease && (
            <span className="bg-green-400/30 text-white text-[9px] font-black px-2 py-1 rounded-lg shrink-0 ml-3">
              ✓ 暂无系统疾病
            </span>
          )}
        </div>
      </div>

      {/* 健康风险分布 */}
      <div className="bg-white rounded-xl p-4 shadow-sm border border-gray-100">
        <h3 className="font-bold text-gray-800 mb-4 text-[10px] uppercase tracking-widest">健康风险分布 (人体系统)</h3>
        <div className="flex gap-3">
          {/* SVG Body Figure */}
          <div className="w-[72px] shrink-0">
            <svg viewBox="0 0 60 124" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full h-auto">
              <circle cx="30" cy="12" r="10" fill={bodyFill} stroke={bodyStroke} strokeWidth="1.5"/>
              <rect x="27" y="21" width="6" height="5" rx="2" fill={bodyFill} stroke={bodyStroke} strokeWidth="1"/>
              <path d="M14 26 C10 29 9 42 9 54 L9 76 C9 80 12 81 16 81 L44 81 C48 81 51 80 51 76 L51 54 C51 42 50 29 46 26 L40 24 Q30 22 20 24 Z" fill={bodyFill} stroke={bodyStroke} strokeWidth="1.5"/>
              <path d="M9 36 C5 40 4 52 5 64 L5 72 C5 76 7 77 10 77 C13 77 14 75 14 72 L14 48 Z" fill={bodyFill} stroke={bodyStroke} strokeWidth="1.2" strokeLinejoin="round"/>
              <path d="M51 36 C55 40 56 52 55 64 L55 72 C55 76 53 77 50 77 C47 77 46 75 46 72 L46 48 Z" fill={bodyFill} stroke={bodyStroke} strokeWidth="1.2" strokeLinejoin="round"/>
              <path d="M16 81 L13 104 C12 112 13 118 15 120 C17 122 22 122 23 119 C24 116 23 110 23 102 L25 81 Z" fill={bodyFill} stroke={bodyStroke} strokeWidth="1.2" strokeLinejoin="round"/>
              <path d="M44 81 L47 104 C48 112 47 118 45 120 C43 122 38 122 37 119 C36 116 37 110 37 102 L35 81 Z" fill={bodyFill} stroke={bodyStroke} strokeWidth="1.2" strokeLinejoin="round"/>
              {/* Zone indicators */}
              <circle cx="30" cy="12" r="4" fill={dotFill(headAffected)}  stroke={dotStroke(headAffected)}  strokeWidth="0.8"/>
              <circle cx="22" cy="50" r="4" fill={dotFill(chestAffected)} stroke={dotStroke(chestAffected)} strokeWidth="0.8"/>
              <circle cx="39" cy="62" r="4" fill={dotFill(midAffected)}   stroke={dotStroke(midAffected)}   strokeWidth="0.8"/>
              <circle cx="30" cy="75" r="4" fill={dotFill(lowerAffected)} stroke={dotStroke(lowerAffected)} strokeWidth="0.8"/>
              <circle cx="18" cy="102" r="4" fill={dotFill(limbAffected)}  stroke={dotStroke(limbAffected)}  strokeWidth="0.8"/>
            </svg>
          </div>

          {/* Right panel: peer risks (healthy) or system list (has disease) */}
          {noDisease ? (
            <div className="flex-1 space-y-1.5">
              <div className="flex items-center gap-1.5 mb-2">
                <div className="w-2 h-2 rounded-full bg-green-400 shrink-0"></div>
                <span className="text-[11px] font-black text-green-700">各系统暂无异常</span>
              </div>
              <p className="text-[9px] text-gray-400 font-bold uppercase tracking-widest mb-2">同龄人高发风险预防</p>
              {(peerRisks[persona] ?? []).map((r, i) => {
                const RIcon = r.icon;
                return (
                  <div key={i} className={`flex items-start gap-2 p-2 rounded-lg border ${r.high ? 'bg-orange-50 border-orange-100' : 'bg-gray-50 border-gray-100'}`}>
                    <RIcon className={`w-3 h-3 mt-0.5 shrink-0 ${r.high ? 'text-orange-500' : 'text-gray-400'}`} />
                    <div className="min-w-0">
                      <p className={`text-[10px] font-black leading-tight ${r.high ? 'text-orange-700' : 'text-gray-600'}`}>{r.title}</p>
                      <p className="text-[9px] text-gray-400 mt-0.5 leading-relaxed">{r.tip}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex-1 grid grid-cols-1 gap-1.5 max-h-48 overflow-y-auto no-scrollbar">
              {systemsList.map((sys) => {
                const systemStatus = current.systems.find(s => s.name === sys.name);
                return (
                  <button
                    key={sys.id}
                    onClick={() => setActiveSystem(systemStatus ? sys.id : null)}
                    className={`flex items-center justify-between p-2 rounded-lg border transition-all ${
                      activeSystem === sys.id && systemStatus ? 'bg-blue-50 border-blue-200' : 'bg-gray-50 border-gray-100'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <sys.icon className={`w-3.5 h-3.5 ${systemStatus ? 'text-red-500' : 'text-gray-400'}`} />
                      <span className={`text-[11px] font-bold ${systemStatus ? 'text-gray-900' : 'text-gray-400'}`}>{sys.name}</span>
                    </div>
                    {systemStatus && (
                      <span className="w-4 h-4 rounded-full bg-red-500 text-white text-[9px] flex items-center justify-center font-bold">
                        {systemStatus.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
        {!noDisease && activeSystem && current.systems.some((s: { name: string; count: number }) => s.name === systemsList.find(x => x.id === activeSystem)?.name) && (
          <div className="mt-4 p-3 bg-blue-50 rounded-lg border border-blue-100 text-[11px] text-blue-800 animate-in fade-in duration-300">
            <strong>{systemsList.find(s => s.id === activeSystem)?.name}系统说明：</strong>
            {persona === 'li_father' && activeSystem === 'cv' ? '血压波动较大，冠心病用药依从性待提升。' : '检测到相关生理指标偏移，建议关注对应检查。'}
          </div>
        )}
      </div>

      {/* H Score Dimension Breakdown */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="px-4 pt-4 pb-3 border-b border-gray-50">
          <h3 className="font-bold text-gray-800 text-[10px] uppercase tracking-widest">H 分构成（健康照护完整度）</h3>
          <p className="text-[10px] text-gray-400 mt-1">
            {apiExplain
              ? (apiExplain.isHealthy
                  ? '健康人群：疾病负担 + 住院稳定性 + 预防筛查完整度，满分100分'
                  : '患病人群：疾病负担 + 住院稳定性 + 用药依从PDC + 检查检验依从，满分100分')
              : '综合衡量您的健康照护完整度，分值越高代表照护越到位'}
          </p>
          {apiExplain && (
            <p className="text-[10px] text-blue-500 mt-0.5">{apiExplain.formulaDesc}</p>
          )}
        </div>

        {!apiExplain && (
          <div className="p-4 space-y-3">
            {[1,2,3,4,5].map(i => (
              <div key={i} className="h-10 bg-gray-50 rounded-lg animate-pulse" />
            ))}
          </div>
        )}

        {apiExplain && explainDimensions.map((dim) => {
          const scoreColor = dim.score >= 80 ? 'text-emerald-600' : dim.score >= 60 ? 'text-blue-600' : 'text-orange-500';
          const barColor   = dim.score >= 80 ? 'bg-emerald-500' : dim.score >= 60 ? 'bg-blue-500' : 'bg-orange-400';
          const statusIcon = dim.hasData ? (
            <span className="text-emerald-500 text-[9px] font-black">✓ 数据已采集</span>
          ) : (
            <span className="text-amber-500 text-[9px] font-black">⚠ 使用默认估算</span>
          );

          return (
            <div key={dim.key} className="px-4 py-3 border-b border-gray-50 last:border-0">
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-gray-800">{dim.name}</span>
                  <span className="text-[9px] text-gray-400 font-medium">占{dim.weight}%</span>
                </div>
                <div className="flex items-center gap-2">
                  {statusIcon}
                  <span className={`text-sm font-black ${scoreColor}`}>{dim.score}</span>
                </div>
              </div>

              {/* Score bar */}
              <div className="h-1.5 bg-gray-100 rounded-full mb-2">
                <div className={`h-full rounded-full ${barColor} transition-all`} style={{ width: `${dim.score}%` }} />
              </div>

              <p className="text-[10px] text-gray-400 leading-relaxed">{dim.dataDesc}</p>

              {dim.actionHint && (
                <div className="mt-2 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2 flex items-center gap-2">
                  <Zap className="w-3 h-3 text-amber-500 shrink-0" />
                  <p className="text-[10px] text-amber-700 leading-relaxed flex-1">{dim.actionHint}</p>
                  <button
                    onClick={() => { setActiveTab('management'); onSubTabChange?.('management'); }}
                    className="text-[9px] font-black text-blue-600 whitespace-nowrap shrink-0 active:opacity-70"
                  >
                    去行动计划 →
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

    </div>
    );
  };

  const renderMonitor = () => {
    const isWife = persona === 'li_wife';
    const isChild = persona === 'li_child';
    
    // Warning Bar Logic
    const showWarning = (persona === 'li_mother' || persona === 'li_father' || (isChild && activeMetric === '视力'));
    let warningText = "";
    let warningBtn = "去测量";
    if (persona === 'li_mother') warningText = "已超过14天未记录血压/血糖，建议本周到店检测一次。";
    else if (persona === 'li_father') warningText = "近期血压波动较大，请按时记录晨间血压。";
    else if (isChild && activeMetric === '视力') {
        warningText = "已超过90天未验光，建议预约视光检查。";
        warningBtn = "去预约";
    }

    // Chart data from API vitals
    const bpVitals  = apiVitals['blood_pressure'] ?? [];
    const bgVitals  = apiVitals['blood_glucose']  ?? [];
    const stepVitals = apiVitals['steps']          ?? [];
    const visionVitals = apiVitals['vision']       ?? [];
    const hwVitals  = apiVitals['height_weight']   ?? [];

    const visionData = visionVitals.length > 0
      ? visionVitals.map(v => ({ name: fmtDate(v.measuredAt), r: Number(v.value1), l: Number(v.value2 ?? 0) })).reverse()
      : [{ name: '01-10', r: 0.8, l: 0.9 }, { name: '01-12', r: 0.7, l: 0.8 }, { name: '01-15', r: 0.7, l: 0.8 }, { name: '01-18', r: 0.6, l: 0.7 }];

    const childHeightData = hwVitals.length > 0
      ? hwVitals.map(v => ({ name: fmtDate(v.measuredAt), v: Number(v.value1) })).reverse()
      : [{ name: '06月', v: 138.5 }, { name: '08月', v: 139.8 }, { name: '10月', v: 141.2 }, { name: '12月', v: 142.5 }];

    const childWeightData = hwVitals.length > 0
      ? hwVitals.map(v => ({ name: fmtDate(v.measuredAt), v: Number(v.value2 ?? 0) })).reverse()
      : [{ name: '06月', v: 31.5 }, { name: '08月', v: 32.4 }, { name: '10月', v: 33.1 }, { name: '12月', v: 34.2 }];

    // Blood pressure chart: value1=systolic(v), value2=diastolic(d); blood glucose: value1=glucose(s)
    const chartData = (activeMetric === '血糖' ? bgVitals : bpVitals).length > 0
      ? (activeMetric === '血糖' ? bgVitals : bpVitals)
          .map(v => ({ name: fmtDate(v.measuredAt), v: Number(v.value1), d: Number(v.value2 ?? 0), s: Number(v.value1) })).reverse()
      : [{ name: '01-10', v: 135, d: 82, s: 7.2 }, { name: '01-12', v: 138, d: 84, s: 6.8 }, { name: '01-15', v: 145, d: 90, s: 8.5 }, { name: '01-18', v: 150, d: 95, s: 7.9 }];

    const stepData = stepVitals.length > 0
      ? stepVitals.map(v => ({ day: fmtDate(v.measuredAt), steps: Number(v.value1) })).reverse()
      : [{ day: '周一', steps: 4200 }, { day: '周二', steps: 8500 }, { day: '周三', steps: 6100 }, { day: '周四', steps: 11000 }, { day: '周五', steps: 5200 }, { day: '周六', steps: 9400 }, { day: '周日', steps: 7800 }];

    // ── 当前读数（取各数组最后一条，即最新）──────────────────────────────
    const latestBP     = chartData[chartData.length - 1];
    const latestStep   = stepData[stepData.length - 1];
    const latestVision = visionData[visionData.length - 1];
    const bpStatus  = latestBP.v > 140 ? { label: '高血压', cls: 'bg-red-100 text-red-600' }
      : latestBP.v > 130               ? { label: '偏高',   cls: 'bg-amber-100 text-amber-600' }
      :                                   { label: '正常',   cls: 'bg-emerald-100 text-emerald-600' };
    const bgStatus  = latestBP.s > 7.0 ? { label: '偏高',   cls: 'bg-amber-100 text-amber-600' }
      : latestBP.s < 3.9               ? { label: '偏低',   cls: 'bg-amber-100 text-amber-600' }
      :                                   { label: '正常',   cls: 'bg-emerald-100 text-emerald-600' };
    const stepStatus = latestStep.steps >= 8000 ? { label: '已达标', cls: 'bg-emerald-100 text-emerald-600' }
      : latestStep.steps >= 4000              ? { label: '继续加油', cls: 'bg-amber-100 text-amber-600' }
      :                                          { label: '步数不足', cls: 'bg-red-100 text-red-600' };

    const selfTests: Record<string, {title: string, desc: string, icon: any}[]> = {
      li_child: [
        { title: '近视防控问卷', desc: '评估日常用眼卫生习惯', icon: Eye },
        { title: '儿童生长发育评估', desc: '对照最新儿童生长标准', icon: Ruler },
        { title: '龋齿风险自测评估', desc: '检查口腔健康基础状况', icon: Shield },
      ],
      li_father: [
        { title: '认知功能自测(AD8)', desc: '早期识别认知障碍风险', icon: Brain },
        { title: '老年人跌倒风险自评', desc: '居家环境与平衡力测试', icon: Activity },
      ],
      li_mother: [
        { title: '低血糖风险识别', desc: '糖尿病用药期安全自查', icon: Thermometer },
        { title: '认知功能自测(AD8)', desc: '早期识别认知障碍风险', icon: Brain },
      ],
      li_wife: [
        { title: '女性健康专项筛查', desc: '两癌预防与健康周期提醒', icon: Heart },
        { title: '压力与心理健康测评', desc: '职场与家庭平衡状态评估', icon: Brain },
      ],
      li_main: [
        { title: '心血管风险评估', desc: '评估未来10年发病风险', icon: Activity },
        { title: '生活方式健康度自评', desc: '饮食、睡眠与压力综合测试', icon: UserCheck },
      ]
    };

    return (
      <div className="space-y-4 px-4 pb-24">
        {showWarning && (
          <div className="bg-orange-50 p-3 rounded-xl border border-orange-100 flex items-center justify-between animate-in slide-in-from-top duration-500">
            <div className="flex items-center gap-2 pr-2">
              <AlertTriangle className="w-4 h-4 text-orange-500 shrink-0" />
              <p className="text-[10px] text-orange-800 font-bold leading-tight">{warningText}</p>
            </div>
            <button
              onClick={() => onNavigatePage?.(warningBtn === '去预约' ? 'appointment' : 'manual-entry')}
              className="bg-orange-500 text-white text-[9px] font-black px-2 py-1.5 rounded-lg shrink-0 shadow-sm active:scale-95"
            >{warningBtn}</button>
          </div>
        )}

        {/* Chart View Logic */}
        {(isWife && activeMetric === '步数') ? (
            /* Li Wife Steps Unauthorized View - inside a card with metric selector */
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
              {/* Metric Selector inside card */}
              <div className="flex gap-1.5 px-4 pt-3 pb-2 border-b border-gray-50 overflow-x-auto no-scrollbar">
                {metrics.map((m) => (
                  <button
                    key={m}
                    onClick={() => setActiveMetric(m)}
                    className={`px-3 py-1 rounded-full text-[10px] font-black whitespace-nowrap transition-all shrink-0 ${activeMetric === m ? 'bg-blue-600 text-white shadow-sm' : 'bg-gray-100 text-gray-500'}`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <div className="p-8 text-center">
                 <div className="w-14 h-14 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Key className="w-6 h-6 text-gray-400" />
                 </div>
                 <p className="text-sm font-black text-gray-900">尚未授权微信/健康App步数数据</p>
                 <p className="text-[10px] text-gray-400 mt-1.5 mb-6 leading-relaxed">授权后可同步每日运动步数并获取健康激励</p>
                 <button onClick={() => showToast('请在微信小程序中完成步数授权')} className="px-8 py-2.5 bg-blue-600 text-white rounded-xl text-xs font-black shadow-lg shadow-blue-100 active:scale-95 transition-transform">立即授权同步</button>
              </div>
            </div>
        ) : (
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm relative overflow-hidden">
              {/* Metric Selector inside card header */}
              <div className="flex items-center justify-between px-4 pt-3 pb-2 border-b border-gray-50">
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar flex-1 mr-2">
                  {metrics.map((m) => (
                    <button
                      key={m}
                      onClick={() => setActiveMetric(m)}
                      className={`px-3 py-1 rounded-full text-[10px] font-black whitespace-nowrap transition-all shrink-0 ${activeMetric === m ? 'bg-blue-600 text-white shadow-sm' : 'bg-gray-100 text-gray-500'}`}
                    >
                      {m}
                    </button>
                  ))}
                  {isChild && activeMetric === '身高体重' && (
                    <div className="flex bg-gray-100 p-0.5 rounded-lg ml-1 shrink-0">
                      <button onClick={() => setActiveChildSubMetric('height')} className={`px-2 py-0.5 text-[9px] font-bold rounded ${activeChildSubMetric === 'height' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-400'}`}>身高</button>
                      <button onClick={() => setActiveChildSubMetric('weight')} className={`px-2 py-0.5 text-[9px] font-bold rounded ${activeChildSubMetric === 'weight' ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-400'}`}>体重</button>
                    </div>
                  )}
                </div>
                {/* 仅在有对应详情页的 metric 上展示"查看详情"。视力/身高体重的详情页待后续开发(D 类),
                    本期(C 类)隐藏按钮防止跳错路由(原 fallback 跳到 blood-pressure,导致李小康点身高体重→血压详情)*/}
                {(activeMetric === '步数' || activeMetric === '血糖' || activeMetric === '血压') && (
                  <button
                    onClick={() => onNavigatePage && onNavigatePage(
                      activeMetric === '步数' ? 'steps-detail'
                      : activeMetric === '血糖' ? 'blood-glucose'
                      : 'blood-pressure'
                    )}
                    className="text-[10px] text-blue-600 font-bold shrink-0"
                  >
                    查看详情 &gt;
                  </button>
                )}
              </div>
              <div className="p-4">

              {/* ── 当前读数 ─────────────────────────────────────────── */}
              {activeMetric === '血压' && (
                <div className="flex items-end gap-5 pb-3 border-b border-gray-50 mb-3">
                  <div>
                    <p className="text-[9px] text-gray-400 font-bold mb-0.5">收缩压</p>
                    <p className="text-2xl font-black text-gray-900 leading-none">{latestBP.v}<span className="text-[10px] font-normal text-gray-400 ml-0.5">mmHg</span></p>
                  </div>
                  <div>
                    <p className="text-[9px] text-gray-400 font-bold mb-0.5">舒张压</p>
                    <p className="text-2xl font-black text-gray-900 leading-none">{latestBP.d}<span className="text-[10px] font-normal text-gray-400 ml-0.5">mmHg</span></p>
                  </div>
                  <div className="ml-auto text-right">
                    <span className={`text-[9px] font-black px-2 py-0.5 rounded-full ${bpStatus.cls}`}>{bpStatus.label}</span>
                    <p className="text-[9px] text-gray-400 mt-1">上次 {latestBP.name}</p>
                  </div>
                </div>
              )}
              {activeMetric === '血糖' && (
                <div className="flex items-end justify-between pb-3 border-b border-gray-50 mb-3">
                  <div>
                    <p className="text-[9px] text-gray-400 font-bold mb-0.5">最新血糖</p>
                    <p className="text-2xl font-black text-gray-900 leading-none">{latestBP.s}<span className="text-[10px] font-normal text-gray-400 ml-0.5">mmol/L</span></p>
                  </div>
                  <div className="text-right">
                    <span className={`text-[9px] font-black px-2 py-0.5 rounded-full ${bgStatus.cls}`}>{bgStatus.label}</span>
                    <p className="text-[9px] text-gray-400 mt-1">上次 {latestBP.name}</p>
                  </div>
                </div>
              )}
              {activeMetric === '步数' && (
                <div className="flex items-end justify-between pb-3 border-b border-gray-50 mb-3">
                  <div>
                    <p className="text-[9px] text-gray-400 font-bold mb-0.5">今日步数</p>
                    <p className="text-2xl font-black text-gray-900 leading-none">{latestStep.steps.toLocaleString()}<span className="text-[10px] font-normal text-gray-400 ml-0.5">步</span></p>
                  </div>
                  <div className="text-right">
                    <span className={`text-[9px] font-black px-2 py-0.5 rounded-full ${stepStatus.cls}`}>{stepStatus.label}</span>
                    <p className="text-[9px] text-gray-400 mt-1">目标 8,000 步</p>
                  </div>
                </div>
              )}
              {activeMetric === '视力' && (
                <div className="flex items-end gap-5 pb-3 border-b border-gray-50 mb-3">
                  <div>
                    <p className="text-[9px] text-gray-400 font-bold mb-0.5">右眼</p>
                    <p className="text-2xl font-black text-gray-900 leading-none">{latestVision.r}</p>
                  </div>
                  <div>
                    <p className="text-[9px] text-gray-400 font-bold mb-0.5">左眼</p>
                    <p className="text-2xl font-black text-gray-900 leading-none">{latestVision.l}</p>
                  </div>
                  <div className="ml-auto text-right">
                    <span className={`text-[9px] font-black px-2 py-0.5 rounded-full ${(latestVision.r < 0.8 || latestVision.l < 0.8) ? 'bg-amber-100 text-amber-600' : 'bg-emerald-100 text-emerald-600'}`}>
                      {(latestVision.r < 0.8 || latestVision.l < 0.8) ? '待关注' : '正常'}
                    </span>
                    <p className="text-[9px] text-gray-400 mt-1">上次 {latestVision.name}</p>
                  </div>
                </div>
              )}

              <div className="h-40 w-full">
                {activeMetric === '步数' ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stepData} margin={{ top: 5, right: 10, bottom: 5, left: -20 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                      <XAxis dataKey="day" tick={{fontSize: 9}} axisLine={false} tickLine={false} />
                      <YAxis tick={{fontSize: 9}} axisLine={false} tickLine={false} />
                      <Tooltip cursor={{fill: '#f3f4f6'}} />
                      <ReferenceLine y={8000} stroke="#f59e0b" strokeDasharray="3 3" label={{ value: '目标: 8000', position: 'insideTopRight', fill: '#d97706', fontSize: 8, fontWeights: 800 }} />
                      <Bar dataKey="steps" fill="#3b82f6" radius={[2, 2, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : isChild && activeMetric === '视力' ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={visionData} margin={{ top: 5, right: 10, bottom: 5, left: -20 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                      <XAxis dataKey="name" tick={{fontSize: 9}} axisLine={false} tickLine={false} />
                      <YAxis tick={{fontSize: 9}} axisLine={false} tickLine={false} domain={[0.1, 1.5]} />
                      <Tooltip />
                      <Legend iconType="circle" wrapperStyle={{fontSize: '9px', fontWeight: 'bold'}} />
                      <Line name="右眼" type="monotone" dataKey="r" stroke="#2563eb" strokeWidth={2} dot={{ r: 3 }} />
                      <Line name="左眼" type="monotone" dataKey="l" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} />
                    </LineChart>
                  </ResponsiveContainer>
                ) : isChild && activeMetric === '身高体重' ? (
                    <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={activeChildSubMetric === 'height' ? childHeightData : childWeightData} margin={{ top: 5, right: 10, bottom: 5, left: -20 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                            <XAxis dataKey="name" tick={{fontSize: 9}} axisLine={false} tickLine={false} />
                            <YAxis tick={{fontSize: 9}} axisLine={false} tickLine={false} domain={activeChildSubMetric === 'height' ? [120, 160] : [20, 50]} />
                            <Tooltip />
                            <Line name={activeChildSubMetric === 'height' ? '身高 (cm)' : '体重 (kg)'} type="monotone" dataKey="v" stroke={activeChildSubMetric === 'height' ? '#2563eb' : '#f59e0b'} strokeWidth={3} dot={{ r: 4 }} />
                        </LineChart>
                    </ResponsiveContainer>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 5, right: 10, bottom: 5, left: -20 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                      <XAxis dataKey="name" tick={{fontSize: 9}} axisLine={false} tickLine={false} />
                      <YAxis tick={{fontSize: 9}} axisLine={false} tickLine={false} domain={['auto', 'auto']} />
                      <Tooltip />
                      {activeMetric === '血压' && (
                        <Legend iconType="circle" wrapperStyle={{fontSize: '9px', fontWeight: 'bold'}} />
                      )}
                      <Line
                        name={activeMetric === '血压' ? '收缩压' : activeMetric === '血糖' ? '血糖' : '数值'}
                        type="monotone"
                        dataKey={activeMetric === '血糖' ? 's' : 'v'}
                        stroke="#2563eb"
                        strokeWidth={3}
                        dot={{ r: 4, fill: '#2563eb' }}
                      />
                      {activeMetric === '血压' && (
                        <Line name="舒张压" type="monotone" dataKey="d" stroke="#10b981" strokeWidth={2} dot={{ r: 3, fill: '#10b981' }} />
                      )}
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>
            </div>
        )}

        {/* Child Growth Cards (only for child + height/weight tab) */}
        {isChild && activeMetric === '身高体重' && (
            <div className="grid grid-cols-2 gap-3">
                <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
                    <p className="text-[10px] text-gray-400 font-bold uppercase mb-1">当前身高</p>
                    <p className="text-lg font-black text-gray-900">
                      {hwVitals.length > 0 ? hwVitals[0].value1 : '142.5'}
                      <span className="text-[10px] font-normal"> cm</span>
                    </p>
                    <div className="mt-2 text-[9px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded inline-block">CDC百分位：P50 (中位)</div>
                </div>
                <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
                    <p className="text-[10px] text-gray-400 font-bold uppercase mb-1">当前体重</p>
                    <p className="text-lg font-black text-gray-900">
                      {hwVitals.length > 0 ? hwVitals[0].value2 : '34.2'}
                      <span className="text-[10px] font-normal"> kg</span>
                    </p>
                    <div className="mt-2 text-[9px] font-bold text-green-600 bg-green-50 px-2 py-0.5 rounded inline-block">BMI评价：正常</div>
                </div>
            </div>
        )}

        {/* ── BP AI Insight Card (血压图表下方) ─────────────────────────── */}
        {activeMetric === '血压' && (() => {
          const aiData = PATIENT_BP_AI[persona] ?? PATIENT_BP_AI.li_main;

          if (aiData.severity === 'alert') {
            return showAlertBanner ? (
              <div className="bg-red-50 border-l-4 border-red-500 rounded-xl p-3.5 flex items-start gap-3 animate-in slide-in-from-top duration-300">
                <Sparkles className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] font-black text-red-600 mb-0.5">AI 解读</p>
                  <p className="text-xs font-bold text-red-900 leading-snug">{aiData.message}</p>
                  <p className="text-[10px] text-red-700 mt-1 leading-relaxed">{aiData.suggestion}</p>
                  {aiData.actionLabel && aiData.actionPage && (
                    <button
                      onClick={() => onNavigatePage?.(aiData.actionPage as import('../types').Page)}
                      className="mt-2 px-3 py-1 bg-red-500 text-white text-[10px] font-black rounded-lg active:bg-red-600 transition-colors"
                    >
                      {aiData.actionLabel}
                    </button>
                  )}
                </div>
                <button
                  onClick={() => setShowAlertBanner(false)}
                  className="shrink-0 text-red-400 active:text-red-600"
                  aria-label="关闭"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : null;
          }

          if (aiData.severity === 'warning') {
            return (
              <div className="bg-blue-50 border border-blue-200 rounded-xl p-3.5 flex items-start gap-3">
                <Sparkles className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] font-black text-blue-600 mb-0.5">AI 解读</p>
                  <p className="text-xs font-bold text-blue-900 leading-snug">{aiData.message}</p>
                  <p className="text-[10px] text-blue-700 mt-1 leading-relaxed">{aiData.suggestion}</p>
                  {aiData.actionLabel && aiData.actionPage && (
                    <button
                      onClick={() => onNavigatePage?.(aiData.actionPage as import('../types').Page)}
                      className="mt-2 px-3 py-1 bg-blue-500 text-white text-[10px] font-black rounded-lg active:bg-blue-600 transition-colors"
                    >
                      {aiData.actionLabel}
                    </button>
                  )}
                </div>
              </div>
            );
          }

          // severity === 'normal'
          return (
            <div className="flex items-center gap-1.5 px-1">
              <Sparkles className="w-3 h-3 text-emerald-500 shrink-0" />
              <p className="text-xs text-emerald-600 font-bold">AI 解读：{aiData.message}</p>
            </div>
          );
        })()}

        {/* 新增录入入口 */}
        {!isWife && (
          <button
            onClick={() => onNavigatePage && onNavigatePage('manual-entry')}
            className="w-full bg-white rounded-xl border border-gray-100 shadow-sm p-3.5 flex items-center gap-3 active:bg-gray-50 transition-colors"
          >
            <div className="w-9 h-9 bg-blue-50 rounded-lg flex items-center justify-center text-blue-600 shrink-0">
              <Plus className="w-5 h-5" />
            </div>
            <div className="flex-1 text-left">
              <p className="text-xs font-black text-gray-900">新增录入</p>
              <p className="text-[10px] text-gray-400 mt-0.5">录入血压、血糖等监测数据（支持补录历史日期）</p>
            </div>
            <ChevronRight className="w-4 h-4 text-gray-300 shrink-0" />
          </button>
        )}

        {/* Self-Test Module (Matching Persona) */}
        <div className="mt-2">
           <h3 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest pl-1 mb-3">健康自测推荐</h3>
           <div className="space-y-3">
              {(selfTests[persona] || selfTests.li_main).map((test, idx) => (
                <button
                  key={idx}
                  onClick={() => onNavigateSelfTest && onNavigateSelfTest(test.title)}
                  className="w-full bg-white p-3 rounded-xl shadow-sm border border-gray-100 flex items-center gap-3 active:bg-gray-50 transition-colors text-left"
                >
                   <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center text-blue-600 shrink-0">
                      <test.icon className="w-5 h-5" />
                   </div>
                   <div className="flex-1">
                      <h4 className="text-xs font-black text-gray-900">{test.title}</h4>
                      <p className="text-[10px] text-gray-400 mt-0.5">{test.desc}</p>
                   </div>
                   <ChevronRight className="w-4 h-4 text-gray-300" />
                </button>
              ))}
           </div>
        </div>

        {/* Quick links: INBODY & Venue */}
        <div className="mt-2">
          <h3 className="text-[10px] font-bold text-gray-400 uppercase tracking-widest pl-1 mb-3">相关健康服务</h3>
          <div className="space-y-2">
            {onNavigatePage && (
              <>
                <button
                  onClick={() => onNavigatePage('inbody')}
                  className="w-full bg-white p-3 rounded-xl shadow-sm border border-gray-100 flex items-center gap-3 active:bg-gray-50 transition-colors"
                >
                  <div className="w-10 h-10 bg-indigo-50 rounded-lg flex items-center justify-center text-indigo-600 shrink-0">
                    <Activity className="w-5 h-5" />
                  </div>
                  <div className="flex-1 text-left">
                    <h4 className="text-xs font-black text-gray-900">INBODY 体成分报告</h4>
                    <p className="text-[10px] text-gray-400 mt-0.5">查看体脂率、肌肉量、内脏脂肪等指标</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-gray-300" />
                </button>
                <button
                  onClick={() => onNavigatePage('venue-map')}
                  className="w-full bg-white p-3 rounded-xl shadow-sm border border-gray-100 flex items-center gap-3 active:bg-gray-50 transition-colors"
                >
                  <div className="w-10 h-10 bg-emerald-50 rounded-lg flex items-center justify-center text-emerald-600 shrink-0">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div className="flex-1 text-left">
                    <h4 className="text-xs font-black text-gray-900">附近运动场馆</h4>
                    <p className="text-[10px] text-gray-400 mt-0.5">{cityConfig.sportsInsuranceName}认可场馆 · 运动打卡</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-gray-300" />
                </button>
                <button
                  onClick={() => onNavigatePage('pharmacy-map')}
                  className="w-full bg-white p-3 rounded-xl shadow-sm border border-gray-100 flex items-center gap-3 active:bg-gray-50 transition-colors"
                >
                  <div className="w-10 h-10 bg-green-50 rounded-lg flex items-center justify-center text-green-600 shrink-0">
                    <Zap className="w-5 h-5" />
                  </div>
                  <div className="flex-1 text-left">
                    <h4 className="text-xs font-black text-gray-900">附近药店网络</h4>
                    <p className="text-[10px] text-gray-400 mt-0.5">华氏大药房 · 医保结算 · 健康检测</p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-gray-300" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  const renderManagement = () => {
    // ─── Rule-driven task definitions per persona (aligned with PRD) ───────────
    type RuleTask = {
      id: string;
      title: string;
      desc: string;
      icon: any;
      btn: string;
      benefit: string;
      actionType: string;
      ruleId: string;
      privacyLevel: 'P0' | 'P1' | 'P2';
      deadline: string;
      points: number;
      priority: 'high' | 'medium' | 'low';
      status: 'pending' | 'in_progress' | 'overdue';
    };

    const tasksMap: Record<PersonaKey, RuleTask[]> = {
      li_father: [
        {
          id: 'father-c1', ruleId: 'C1', privacyLevel: 'P1',
          title: '高血压季度随访（已逾期）',
          desc: '您的高血压季度随访已到期，请预约上门或到院随访',
          icon: Activity, btn: '去预约', actionType: 'appointment',
          deadline: '2026-02-20', points: 30, priority: 'high', status: 'overdue',
          benefit: '',
        },
        {
          id: 'father-c2', ruleId: 'C2', privacyLevel: 'P1',
          title: '高血压年度体检提醒',
          desc: '高血压年度体检已到期，包含血压、血脂、心电图等项目',
          icon: ClipboardCheck, btn: '去预约', actionType: 'appointment',
          deadline: '2026-03-10', points: 30, priority: 'high', status: 'pending',
          benefit: '完成后生成年度健康画像',
        },
        {
          id: 'father-b1', ruleId: 'B1', privacyLevel: 'P0',
          title: '老年健康管理年度免费体检',
          desc: '65岁以上年度体检可免费进行，内容包含血常规、心电图、骨密度',
          icon: Shield, btn: '去预约', actionType: 'appointment',
          deadline: '2026-03-31', points: 20, priority: 'medium', status: 'pending',
          benefit: '',
        },
        {
          id: 'father-bp', ruleId: 'C1', privacyLevel: 'P1',
          title: '血压测量记录上传',
          desc: '请上传近7天血压测量记录，协助医生评估控压效果',
          icon: Upload, btn: '去上传', actionType: 'upload_report',
          deadline: '2026-03-05', points: 15, priority: 'high', status: 'pending',
          benefit: '',
        },
        {
          id: 'father-steps', ruleId: 'B1', privacyLevel: 'P0',
          title: '今日步数打卡',
          desc: '今日步数目标5000步，适度运动有助血压控制与康复',
          icon: Footprints, btn: '去打卡', actionType: 'exercise',
          deadline: '2026-02-28', points: 10, priority: 'low', status: 'pending',
          benefit: '连续达标7天解锁运动达人勋章',
        },
      ],
      li_mother: [
        {
          id: 'mother-d1', ruleId: 'D1', privacyLevel: 'P1',
          title: '糖尿病季度随访（已逾期）',
          desc: '糖尿病季度随访已到期，请完成血糖检测并预约医生随访',
          icon: Activity, btn: '去预约', actionType: 'appointment',
          deadline: '2026-02-15', points: 30, priority: 'high', status: 'overdue',
          benefit: '',
        },
        {
          id: 'mother-d2', ruleId: 'D2', privacyLevel: 'P1',
          title: '空腹血糖检测提醒',
          desc: '请于明日晨起空腹完成血糖检测并上传记录，医生将在线查阅',
          icon: Thermometer, btn: '去记录', actionType: 'blood_glucose',
          deadline: '2026-03-01', points: 20, priority: 'high', status: 'pending',
          benefit: '数据完整可协助医生优化用药方案',
        },
        {
          id: 'mother-b1', ruleId: 'B1', privacyLevel: 'P0',
          title: '老年健康管理年度免费体检',
          desc: '65岁以上年度体检可免费进行，内容包含血常规、尿常规、心电图',
          icon: Shield, btn: '去预约', actionType: 'appointment',
          deadline: '2026-03-31', points: 20, priority: 'medium', status: 'pending',
          benefit: '',
        },
        {
          id: 'mother-glucose', ruleId: 'D1', privacyLevel: 'P1',
          title: '本周血糖监测记录上传',
          desc: '请上传本周血糖监测记录（含早晚及餐后数据），协助医生评估',
          icon: Upload, btn: '去上传', actionType: 'upload_report',
          deadline: '2026-03-02', points: 15, priority: 'high', status: 'pending',
          benefit: '',
        },
        {
          id: 'mother-steps', ruleId: 'B1', privacyLevel: 'P0',
          title: '今日步数打卡',
          desc: '今日步数目标5000步，适度运动有助血糖控制与体重管理',
          icon: Footprints, btn: '去打卡', actionType: 'exercise',
          deadline: '2026-02-28', points: 10, priority: 'low', status: 'pending',
          benefit: '连续达标7天解锁运动达人勋章',
        },
      ],
      li_main: [
        {
          id: 'main-a2', ruleId: 'A2', privacyLevel: 'P0',
          title: '月度健康状况确认',
          desc: '您的家庭医生团队月度问候，请确认本月健康状况并填写简短问卷',
          icon: ClipboardCheck, btn: '立即填写', actionType: 'followup_questionnaire',
          deadline: '2026-03-05', points: 20, priority: 'medium', status: 'pending',
          benefit: '',
        },
        {
          id: 'main-upload', ruleId: 'A2', privacyLevel: 'P0',
          title: '年度体检报告上传',
          desc: '请上传年度体检报告，家庭医生将为您解读异常指标',
          icon: Upload, btn: '去上传', actionType: 'upload_report',
          deadline: '2026-03-15', points: 25, priority: 'medium', status: 'pending',
          benefit: '上传后家医将自动解析异常指标',
        },
        {
          id: 'main-steps', ruleId: 'A2', privacyLevel: 'P0',
          title: '今日步数打卡',
          desc: '今日步数目标8000步，每周至少4天达标可改善代谢风险',
          icon: Footprints, btn: '去打卡', actionType: 'exercise',
          deadline: '2026-02-28', points: 10, priority: 'low', status: 'pending',
          benefit: '',
        },
        {
          id: 'main-vaccine', ruleId: 'A3', privacyLevel: 'P0',
          title: '流感疫苗接种提醒',
          desc: '流感疫苗接种季节提醒，可在签约社区卫生服务中心预约接种',
          icon: ShieldCheck, btn: '去预约', actionType: 'appointment',
          deadline: '2026-03-20', points: 15, priority: 'low', status: 'pending',
          benefit: '',
        },
      ],
      li_wife: [
        {
          id: 'wife-steps', ruleId: 'A2', privacyLevel: 'P0',
          title: '今日步数打卡',
          desc: '今日步数目标8000步，保持活跃维持心血管健康',
          icon: Footprints, btn: '去打卡', actionType: 'exercise',
          deadline: '2026-02-28', points: 10, priority: 'low', status: 'pending',
          benefit: '',
        },
        {
          id: 'wife-vaccine', ruleId: 'A3', privacyLevel: 'P0',
          title: '流感疫苗接种提醒',
          desc: '流感疫苗接种季节提醒，可在签约社区卫生服务中心预约接种',
          icon: ShieldCheck, btn: '去预约', actionType: 'appointment',
          deadline: '2026-03-20', points: 15, priority: 'low', status: 'pending',
          benefit: '',
        },
        {
          id: 'wife-annual', ruleId: 'B1', privacyLevel: 'P0',
          title: '年度体检预约',
          desc: '分析健康风险点，完善年度健康画像，建议本月完成预约',
          icon: Calendar, btn: '去预约', actionType: 'appointment',
          deadline: '2026-03-31', points: 20, priority: 'medium', status: 'pending',
          benefit: '完成后解锁年度健康画像',
        },
        {
          id: 'wife-screening', ruleId: 'B2', privacyLevel: 'P1',
          title: '宫颈/乳腺专项筛查',
          desc: '女性专属预防项目，建议本月预约，可在签约机构完成',
          icon: Shield, btn: '去预约', actionType: 'appointment',
          deadline: '2026-03-15', points: 25, priority: 'medium', status: 'pending',
          benefit: '',
        },
      ],
      li_child: [
        {
          id: 'child-i1', ruleId: 'I1', privacyLevel: 'P0',
          title: '儿童定期健康检查',
          desc: '0-6岁儿童定期健康检查，包含生长发育评估、营养指导',
          icon: UserCheck, btn: '去预约', actionType: 'appointment',
          deadline: '2026-03-10', points: 25, priority: 'medium', status: 'pending',
          benefit: '完成后更新孩子成长发育曲线',
        },
        {
          id: 'child-i4', ruleId: 'I4', privacyLevel: 'P0',
          title: '预防接种提醒',
          desc: '即将到期的预防接种项目，请尽快前往社区卫生服务中心完成',
          icon: ShieldCheck, btn: '去预约', actionType: 'appointment',
          deadline: '2026-03-05', points: 20, priority: 'high', status: 'pending',
          benefit: '',
        },
        {
          id: 'child-vision', ruleId: 'I2', privacyLevel: 'P0',
          title: '视力检查与上传',
          desc: '完成年度验光并同步结果，评估近视进展风险',
          icon: Eye, btn: '去上传', actionType: 'upload_report',
          deadline: '2026-03-20', points: 15, priority: 'medium', status: 'pending',
          benefit: '视力数据完整有助发育追踪分析',
        },
        {
          id: 'child-outdoor', ruleId: 'I3', privacyLevel: 'P0',
          title: '每日户外活动打卡',
          desc: '每日户外活动2小时有助预防近视，由家长确认完成',
          icon: Footprints, btn: '去打卡', actionType: 'exercise',
          deadline: '2026-02-28', points: 10, priority: 'low', status: 'pending',
          benefit: '连续达标7天解锁护眼权益',
        },
      ],
    };

    const goalsMap: Record<PersonaKey, string> = {
      li_main: '预防慢病进展 + 运动达标',
      li_wife: '维持健康 + 女性筛查与体检完善',
      li_child: '生长发育与营养管理 + 视力预防',
      li_father: '长护照护接续 + 专病稳定（高血压管理）',
      li_mother: '规范随访 + 并发症预防（心脑血管事件）'
    };

    const getIconForAction = (actionType: string) => {
      switch (actionType) {
        case 'blood_pressure': return Activity;
        case 'blood_glucose': return Thermometer;
        case 'upload_report': return Upload;
        case 'appointment': return Calendar;
        case 'care_confirm': return UserCheck;
        case 'exercise': return Footprints;
        case 'self_test': return Brain;
        case 'steps_detail': return Footprints;
        case 'manual_entry': return FileEdit;
        default: return ClipboardCheck;
      }
    };

    const actionTypePageMap: Record<string, import('../types').Page> = {
      blood_pressure:           'blood-pressure',
      blood_glucose:            'blood-glucose',
      upload_report:            'upload-report',
      appointment:              'appointment',
      care_confirm:             'care-confirm',
      exercise:                 'steps-detail',
      self_test:                'self-test',
      followup_questionnaire:   'followup-task',
      followup_task:            'followup-task',
      manual_entry:             'manual-entry',
      chat:                     'chat',
      referral_status:          'referral-status',
    };

    // Privacy level → color
    const privacyDot: Record<string, string> = {
      P0: 'bg-emerald-400',
      P1: 'bg-amber-400',
      P2: 'bg-red-400',
    };

    // Rule ID → chip color
    const ruleChipColor = (ruleId: string) => {
      if (ruleId.startsWith('C') || ruleId.startsWith('D')) return 'bg-amber-100 text-amber-700';
      if (ruleId.startsWith('B')) return 'bg-emerald-100 text-emerald-700';
      if (ruleId.startsWith('I')) return 'bg-blue-100 text-blue-700';
      return 'bg-gray-100 text-gray-500';
    };

    const localTasks = tasksMap[persona] || tasksMap.li_main;

    const rawTasks = apiTasks
      ? apiTasks.map(t => ({
          id: String(t.id),
          title: t.title,
          desc: t.description,
          icon: getIconForAction(t.actionType),
          btn: t.actionLabel,
          actionType: t.actionType,
          benefit: '',
          ruleId: '',
          privacyLevel: 'P0' as 'P0' | 'P1' | 'P2',
          deadline: '',
          points: t.unlockPoints || 0,
          priority: (t.priority as 'high' | 'medium' | 'low') || 'medium',
          status: 'pending' as 'pending' | 'in_progress' | 'overdue',
        }))
      : localTasks;

    // Deduplicate by title — keep only the first occurrence of each title
    const seenTitles = new Set<string>();
    const currentTasks = rawTasks.filter(t => {
      if (seenTitles.has(t.title)) return false;
      seenTitles.add(t.title);
      return true;
    });

    return (
      <div className="space-y-4 px-4 pb-24">
        <CareGapReminder persona={persona} onNavigatePage={onNavigatePage} />

        {/* Goal Section */}
        <div className={`${persona === 'li_father' ? 'bg-red-600' : 'bg-orange-500'} text-white p-5 rounded-2xl shadow-lg relative overflow-hidden`}>
          <div className="absolute top-0 right-0 p-4 opacity-10"><Activity className="w-20 h-20" /></div>
          <h3 className="text-[10px] opacity-70 uppercase tracking-widest font-bold mb-1">管理目标</h3>
          <p className="text-lg font-black leading-snug">
            {goalsMap[persona]}
          </p>
        </div>

        {/* Responsibles */}
        <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm overflow-x-auto no-scrollbar">
           <h3 className="font-bold text-gray-800 mb-3 text-[10px] uppercase tracking-widest">管理责任人</h3>
           <div className="flex gap-5">
              <button onClick={() => onNavigatePage?.('family-doctor')} className="flex flex-col items-center gap-1 shrink-0 active:opacity-70 transition-opacity">
                 <div className="w-12 h-12 bg-blue-50 rounded-full flex items-center justify-center text-blue-600 font-black text-xs border border-blue-100">医</div>
                 <span className="text-[9px] text-gray-800 font-bold">张医生</span>
                 <span className="text-[8px] text-blue-500 font-bold">联系</span>
              </button>
              { (persona === 'li_father' || persona === 'li_mother') && (
                <button onClick={() => onNavigatePage?.('appointment')} className="flex flex-col items-center gap-1 shrink-0 active:opacity-70 transition-opacity">
                   <div className="w-12 h-12 bg-red-50 rounded-full flex items-center justify-center text-red-600 font-black text-xs border border-red-100">专</div>
                   <span className="text-[9px] text-gray-800 font-bold">李主任</span>
                   <span className="text-[8px] text-blue-500 font-bold">预约</span>
                </button>
              )}
              { persona === 'li_father' && (
                <button onClick={() => onNavigatePage?.('care-confirm')} className="flex flex-col items-center gap-1 shrink-0 active:opacity-70 transition-opacity">
                   <div className="w-12 h-12 bg-purple-50 rounded-full flex items-center justify-center text-purple-600 font-black text-xs border border-purple-100">护</div>
                   <span className="text-[9px] text-gray-800 font-bold">陈照护师</span>
                   <span className="text-[8px] text-blue-500 font-bold">确认服务</span>
                </button>
              )}
              <button onClick={() => showToast('即将支持在线问药')} className="flex flex-col items-center gap-1 shrink-0 active:opacity-70 transition-opacity">
                 <div className="w-12 h-12 bg-emerald-50 rounded-full flex items-center justify-center text-emerald-600 font-black text-xs border border-emerald-100">药</div>
                 <span className="text-[9px] text-gray-800 font-bold">王药师</span>
                 <span className="text-[8px] text-blue-500 font-bold">问药</span>
              </button>
              { persona === 'li_child' && (
                <>
                <button onClick={() => onNavigatePage?.('appointment')} className="flex flex-col items-center gap-1 shrink-0 active:opacity-70 transition-opacity">
                   <div className="w-12 h-12 bg-indigo-50 rounded-full flex items-center justify-center text-indigo-600 font-black text-xs border border-indigo-100">视</div>
                   <span className="text-[9px] text-gray-800 font-bold">视光师</span>
                   <span className="text-[8px] text-blue-500 font-bold">预约</span>
                </button>
                <button onClick={() => showToast('即将支持营养师在线咨询')} className="flex flex-col items-center gap-1 shrink-0 active:opacity-70 transition-opacity">
                   <div className="w-12 h-12 bg-orange-50 rounded-full flex items-center justify-center text-orange-600 font-black text-xs border border-orange-100">养</div>
                   <span className="text-[9px] text-gray-800 font-bold">儿童营养师</span>
                   <span className="text-[8px] text-blue-500 font-bold">咨询</span>
                </button>
                </>
              )}
           </div>
        </div>

        {/* 管理方案模块 (仅针对李长护) */}
        {persona === 'li_father' && (
          <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm active:bg-gray-50 transition-colors cursor-pointer" onClick={() => setShowNursingPlan(true)}>
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-gray-900 text-xs uppercase tracking-wider">管理方案</h4>
                  <p className="text-[10px] text-gray-400 mt-1">查看详细居家上门护理计划 (一页表)</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-gray-300" />
            </div>
          </div>
        )}

        {/* 专病管理路径入口 (慢病 persona) */}
        {(persona === 'li_father' || persona === 'li_mother') && (
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-4 rounded-xl border border-blue-100 shadow-sm active:bg-blue-100/50 transition-colors cursor-pointer" onClick={() => onNavigatePage?.('disease-pathway')}>
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-sm">
                  <Activity className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-blue-900 text-xs">专病管理路径</h4>
                  <p className="text-[10px] text-blue-600 mt-0.5">查看里程碑进度与已获权益</p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-blue-300" />
            </div>
          </div>
        )}

        {/* 转诊状态入口 — 有活跃转诊时始终显示 */}
        {activeReferrals.length > 0 && (
          <div
            className="bg-gradient-to-r from-purple-50 to-blue-50 p-4 rounded-xl border border-purple-100 shadow-sm active:bg-purple-100/50 transition-colors cursor-pointer"
            onClick={() => onNavigatePage?.('referral-status')}
          >
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-purple-600 flex items-center justify-center text-white shadow-sm">
                  <Activity className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-purple-900 text-xs">转诊进展</h4>
                  <p className="text-[10px] text-purple-600 mt-0.5">
                    {activeReferrals.length} 条转诊正在处理中，点击查看
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-purple-300" />
            </div>
          </div>
        )}

        {/* Dynamic Todo List */}
        {(() => {
          const highTasks  = currentTasks.filter(t => t.priority === 'high');
          const otherTasks = currentTasks.filter(t => t.priority !== 'high');
          const renderTask = (task: typeof currentTasks[0], idx: number) => {
             const btnPageMap: Record<string, import('../types').Page> = {
               '去记录': 'manual-entry',
               '去预约': 'appointment',
               '去确认': 'care-confirm',
               '去上传': 'upload-report',
               '去同步': 'steps-detail',
               '去授权': 'steps-detail',
               '去填问卷': 'followup-task',
               '去沟通': 'chat',
               '立即填写': 'followup-task',
               '填写问卷': 'followup-task',
               '查看进展': 'referral-status',
               '查看转诊': 'referral-status',
               '去复查': 'appointment',
               '安排预约': 'appointment',
               '去打卡': 'steps-detail',
             };
             const targetPage = btnPageMap[task.btn]
               ?? (task.actionType ? actionTypePageMap[task.actionType] : undefined);
             const isOverdue = task.status === 'overdue';
             return (
             <div key={idx} className={`bg-white px-4 py-3 rounded-xl shadow-sm border transition-colors ${isOverdue ? 'border-red-200 bg-red-50/30' : 'border-gray-100'}`}>
                 {/* Top row: icon + title + CTA */}
                 <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${isOverdue ? 'bg-red-100 text-red-500' : 'bg-gray-50 text-gray-500'}`}>
                       <task.icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                       <div className="flex items-center gap-1.5 flex-wrap">
                         <h4 className="font-bold text-gray-900 text-xs leading-tight">{task.title}</h4>
                         {isOverdue && (
                           <span className="text-[9px] font-black text-red-500 bg-red-100 px-1.5 py-0.5 rounded-full shrink-0">已逾期</span>
                         )}
                       </div>
                       <p className="text-[10px] text-gray-400 mt-0.5 line-clamp-2">{task.desc}</p>
                    </div>
                    <button
                      onClick={() => targetPage && onNavigatePage?.(targetPage)}
                      className={`shrink-0 px-3 py-1.5 rounded-lg text-[10px] font-black active:scale-95 transition-transform ${
                        isOverdue ? 'bg-red-500 text-white shadow-sm' :
                        targetPage ? 'bg-blue-600 text-white shadow-sm' : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                      }`}
                    >
                      {task.btn}
                    </button>
                 </div>
                 {/* Meta row: deadline + points + benefit */}
                 <div className="flex items-center gap-2 pl-11 mt-1.5 flex-wrap">
                    {task.deadline && (
                      <span className="flex items-center gap-0.5 text-[9px] text-gray-400 font-bold">
                        <Calendar className="w-2.5 h-2.5 shrink-0" />
                        截止 {task.deadline.substring(5)}
                      </span>
                    )}
                    {task.points > 0 && (
                      <span className="flex items-center gap-0.5 text-[9px] font-black text-orange-500 bg-orange-50 px-1.5 py-0.5 rounded-full">
                        <Zap className="w-2.5 h-2.5 shrink-0" />
                        +{task.points} 积分
                      </span>
                    )}
                    {task.benefit && (
                      <span className="text-[9px] text-gray-400 font-bold ml-auto">{task.benefit}</span>
                    )}
                 </div>
                 {/* AI说 collapsible */}
                 {(() => {
                   const isExpanded = !!expandedAiTasks[task.id];
                   // Determine task category from properties
                   const personaExplains = PATIENT_TASK_AI_EXPLAIN[persona] ?? PATIENT_TASK_AI_EXPLAIN.li_main;
                   const taskCat = (() => {
                     if (task.actionType === 'blood_pressure' || task.ruleId === 'C1' || task.ruleId === 'C2') return 'blood_pressure';
                     if (task.actionType === 'blood_glucose') return 'blood_glucose';
                     if (/用药|服药|药/.test(task.title ?? '')) return 'medication';
                     if (/随访|复诊|复查/.test(task.title ?? '')) return 'followup';
                     if (/步数|运动|步行|锻炼/.test(task.title ?? '')) return 'exercise';
                     if (/筛查|检查|检验|体检/.test(task.title ?? '')) return 'screening';
                     return 'default';
                   })();
                   const aiExplain = personaExplains[taskCat] ?? personaExplains.default ?? 'AI建议：按时完成此任务有助于提升您的健康管理评分';
                   // Derive taskType for health meaning template lookup
                   const meaningTaskType = (() => {
                     if (task.actionType === 'blood_pressure' || task.actionType === 'upload_report') return 'MONITORING';
                     if (task.actionType === 'blood_glucose') return 'MONITORING';
                     if (task.actionType === 'appointment') {
                       if (/随访|复诊/.test(task.title ?? '')) return 'FOLLOWUP';
                       if (/筛查/.test(task.title ?? '')) return 'SCREENING';
                       if (/体检/.test(task.title ?? '')) return 'CHECKUP';
                       return 'FOLLOWUP';
                     }
                     if (task.actionType === 'exercise') return 'EXERCISE';
                     if (/检验|检测|HbA1c|血糖/.test(task.title ?? '')) return 'LAB';
                     if (/评估|问卷/.test(task.title ?? '')) return 'ASSESSMENT';
                     if (/教育|学习/.test(task.title ?? '')) return 'EDUCATION';
                     return 'MONITORING';
                   })();
                   const meaningDiseaseCode = (() => {
                     if (persona === 'li_father') return 'HTN';
                     if (persona === 'li_mother') return 'DM';
                     if (persona === 'li_main') return 'L1';
                     return 'L0';
                   })();
                   const healthMeaning = getHealthMeaning(meaningTaskType, meaningDiseaseCode);
                   return (
                     <div className="mt-2 pt-2 border-t border-gray-100/80">
                       <button
                         onClick={() => setExpandedAiTasks(prev => ({ ...prev, [task.id]: !prev[task.id] }))}
                         className="flex items-center gap-1 active:opacity-70 transition-opacity"
                       >
                         <Sparkles className="w-3 h-3 text-indigo-400 shrink-0" />
                         <span className="text-[10px] text-indigo-500 font-bold">AI说</span>
                         <ChevronDown className={`w-3 h-3 text-indigo-400 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                       </button>
                       {isExpanded && (
                         <div className="mt-1.5 space-y-1.5">
                           <p className="text-[10px] text-indigo-700 bg-indigo-50 rounded-lg px-2.5 py-2 leading-relaxed">
                             {aiExplain}
                           </p>
                           <p className="text-[10px] text-gray-500 bg-gray-50 rounded-lg px-2.5 py-1.5 leading-relaxed">
                             {healthMeaning}
                           </p>
                         </div>
                       )}
                     </div>
                   );
                 })()}
             </div>
             );
          };
          return (
            <div className="space-y-4">
              {highTasks.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[10px] font-black text-red-500 uppercase tracking-widest pl-1">优先完成</p>
                  {highTasks.map((task, idx) => renderTask(task, idx))}
                </div>
              )}
              {otherTasks.length > 0 && (
                <div className="space-y-2">
                  {highTasks.length > 0 && <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest pl-1">其他任务</p>}
                  {otherTasks.map((task, idx) => renderTask(task, idx))}
                </div>
              )}
            </div>
          );
        })()}

        {/* Achievement Card */}
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-4 rounded-xl border border-blue-100 flex items-center gap-3">
           <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center shadow-sm">
              <ShieldCheck className="w-6 h-6 text-blue-500" />
           </div>
           <div>
              <p className="text-[11px] font-black text-blue-900">健康任务达人</p>
              <p className="text-[9px] text-blue-600/70 font-bold">本月已完成 0 项，继续加油解锁权益</p>
           </div>
        </div>

        {/* 综合管理计划(S5.1 · Plan/Bundle/Step 只读视图) */}
        <WorkflowPlanSection personaKey={persona} />

        {/* Service Recommendations */}
        {safeRecommendations.length > 0 && (
          <div className="mt-4">
            <div className="flex items-center gap-1.5 mb-2.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span className="text-[11px] font-black text-gray-800">为您推荐的服务</span>
            </div>
            <div className="space-y-2">
              {safeRecommendations.slice(0, 4).map(rec => (
                <div key={rec.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-3 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-[12px] font-bold text-gray-900 truncate">{rec.serviceName}</p>
                    {rec.shortDesc && <p className="text-[10px] text-gray-500 mt-0.5 line-clamp-2">{rec.shortDesc}</p>}
                    <div className="flex items-center gap-2 mt-1.5">
                      {rec.socialProofCount > 0 && (
                        <span className="text-[9px] text-gray-400 font-bold">{rec.socialProofCount.toLocaleString()} 人使用</span>
                      )}
                      {rec.avgRating > 0 && (
                        <span className="text-[9px] text-amber-500 font-bold">{'★'.repeat(Math.round(rec.avgRating))}</span>
                      )}
                      {rec.priceHint && (
                        <span className="text-[9px] text-emerald-600 font-bold">{rec.priceHint}</span>
                      )}
                    </div>
                  </div>
                  <button
                    className="shrink-0 text-[10px] font-black text-white bg-blue-500 hover:bg-blue-600 px-3 py-1.5 rounded-lg transition-colors"
                    onClick={() => {
                      if (rec.internalPage && onNavigatePage) onNavigatePage(rec.internalPage as any);
                      else if (rec.linkUrl) window.open(rec.linkUrl, '_blank');
                    }}
                  >
                    {rec.serviceType === 'inquiry' ? '咨询' : rec.serviceType === 'free' ? '领取' : '了解'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

      </div>
    );
  };

  return (
    <div className="h-full bg-gray-50 flex flex-col">
      <div className="bg-gray-100 p-1 rounded-xl flex mb-4 mx-4 mt-2 h-10 shrink-0 border border-gray-200">
        {(['analysis', 'monitor', 'management'] as HealthSubTab[]).map((tab) => {
          const labels: Record<string, string> = { analysis: '健康画像', monitor: '我的数据', management: '行动计划' };
          return (
            <button key={tab} onClick={() => { setActiveTab(tab); onSubTabChange?.(tab); }} className={`flex-1 text-[11px] font-black rounded-lg transition-all ${activeTab === tab ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
              {labels[tab]}
            </button>
          );
        })}
      </div>
      <div className="flex-1 overflow-y-auto">
        {activeTab === 'analysis' && renderAnalysis()}
        {activeTab === 'monitor' && renderMonitor()}
        {activeTab === 'management' && renderManagement()}
      </div>

      {/* 护理计划表弹窗 - iPhone 14 高保真原型风格 */}
      {showNursingPlan && (
        <div className="fixed inset-0 z-[100] bg-black/40 backdrop-blur-sm flex items-end justify-center animate-in fade-in duration-200">
          <div className="bg-[#f2f2f7] w-full max-w-md h-[92vh] rounded-t-[40px] flex flex-col shadow-2xl overflow-hidden animate-in slide-in-from-bottom duration-400">
            {/* 模拟 iPhone 顶部手势条 */}
            <div className="w-12 h-1.5 bg-gray-300 rounded-full mx-auto mt-3 mb-1 shrink-0"></div>
            
            {/* Header 导航栏 */}
            <div className="px-5 py-4 flex items-center justify-between shrink-0 bg-[#f2f2f7]/80 backdrop-blur-md border-b border-gray-200/50">
              <button onClick={() => setShowNursingPlan(false)} className="w-8 h-8 flex items-center justify-center bg-white rounded-full shadow-sm">
                <ChevronRight className="w-5 h-5 text-gray-800 rotate-180" />
              </button>
              <h1 className="text-base font-black text-gray-900">居家上门护理计划</h1>
              <button onClick={() => setShowNursingPlan(false)} className="w-8 h-8 flex items-center justify-center bg-white rounded-full shadow-sm">
                <X className="w-4 h-4 text-gray-400" />
              </button>
            </div>
            
            {/* 主内容区 - iPhone 14 尺寸 (390×844等效) 的滚动区域 */}
            <div className="flex-1 overflow-y-auto px-5 py-6 space-y-6 no-scrollbar pb-32">
              
              {/* 标题卡片 */}
              <div className="bg-white rounded-[28px] p-6 shadow-sm border border-gray-100">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-blue-100">
                    <FileText size={24} />
                  </div>
                  <div>
                    <h2 className="text-lg font-black text-gray-900 leading-tight">{cityConfig.ltcPolicyLabel}</h2>
                    <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest mt-1">居家上门护理计划（一页表）</p>
                  </div>
                </div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-700 text-[11px] font-black rounded-full border border-blue-100">
                  <ShieldCheck size={12} /> 护理等级: L5 / L6 (重度失能)
                </div>
              </div>

              {/* 一、基本信息模块 */}
              <div className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest">一、基本信息</h3>
                  <button onClick={() => showToast('正在加载原始档案...')} className="text-[10px] text-blue-600 font-bold active:opacity-60">查看原始档案 &gt;</button>
                </div>
                <div className="bg-white rounded-[24px] p-5 shadow-sm border border-gray-100 space-y-5">
                  <div className="grid grid-cols-2 gap-x-8 gap-y-4">
                    <div className="space-y-1">
                      <p className="text-[10px] text-gray-400 font-bold uppercase">服务对象</p>
                      <p className="text-sm font-black text-gray-800">李长护</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[10px] text-gray-400 font-bold uppercase">年龄</p>
                      <p className="text-sm font-black text-gray-800">76 岁</p>
                    </div>
                    <div className="space-y-1 col-span-2">
                      <p className="text-[10px] text-gray-400 font-bold uppercase">评估等级</p>
                      <p className="text-sm font-black text-gray-800">L5 / L6 (重度失能)</p>
                    </div>
                  </div>
                  <div className="pt-4 border-t border-gray-50 space-y-2">
                    <p className="text-[10px] text-gray-400 font-bold uppercase">主要健康问题</p>
                    <div className="flex flex-wrap gap-2">
                      {['长期卧床', '意识障碍', '吞咽困难', '二便失禁'].map((item) => (
                        <div key={item} className="px-3 py-2 bg-blue-50 text-blue-700 text-[11px] font-bold rounded-xl border border-blue-100 flex items-center gap-1.5 shadow-sm shadow-blue-50/50">
                          <CheckCircle2 size={10} /> {item}
                        </div>
                      ))}
                      <div className="px-3 py-2 bg-white text-gray-300 text-[11px] font-bold rounded-xl border border-dashed border-gray-200">
                        严重压疮风险
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 二、服务安排总览模块 */}
              <div className="space-y-3">
                <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest pl-1">二、服务安排总览 (家属重点看这里)</h3>
                <div className="bg-blue-600 rounded-[28px] p-6 text-white shadow-xl shadow-blue-100 relative overflow-hidden">
                  <div className="absolute top-[-20px] right-[-20px] p-4 opacity-10"><Clock size={120} /></div>
                  <div className="space-y-5 relative z-10">
                    <div className="flex items-start gap-4">
                      <div className="w-9 h-9 bg-white/20 rounded-full flex items-center justify-center shrink-0 border border-white/20 shadow-inner">
                        <Calendar size={18} />
                      </div>
                      <div>
                        <p className="text-lg font-black tracking-tight">每周不少于 7 次</p>
                        <p className="text-[10px] opacity-60 font-medium uppercase mt-0.5">高频上门护理介入</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-4">
                      <div className="w-9 h-9 bg-white/20 rounded-full flex items-center justify-center shrink-0 border border-white/20 shadow-inner">
                        <Clock size={18} />
                      </div>
                      <div>
                        <p className="text-lg font-black tracking-tight">约 60 分钟 / 次</p>
                        <p className="text-[10px] opacity-60 font-medium uppercase mt-0.5">或按最新医保定额时长执行</p>
                      </div>
                    </div>
                    <div className="pt-5 border-t border-white/20">
                      <p className="text-[9px] font-black uppercase opacity-50 mb-2 tracking-widest">服务核心 (Service Core)</p>
                      <div className="grid grid-cols-2 gap-2">
                        {['皮肤压疮预防', '临床专科护理', '生活照护', '家医强干预'].map(s => (
                          <div key={s} className="flex items-center gap-1.5 text-[10px] font-black">
                            <div className="w-1 h-1 bg-white rounded-full"></div> {s}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 三、服务清单模块 */}
              <div className="space-y-4">
                <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest pl-1">三、服务清单</h3>
                
                {/* 模块 1: 皮肤检查 */}
                <div className="bg-white rounded-[24px] shadow-sm border border-gray-100 overflow-hidden">
                  <div className="bg-gray-50 px-5 py-3 border-b border-gray-100 flex justify-between items-center">
                    <span className="text-[11px] font-black text-gray-900 flex items-center gap-2">
                      <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
                      1. 【必做】皮肤检查与压疮预防
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => toggleChecklistItem('skin-check')}
                        className={`text-[9px] font-black px-2 py-0.5 rounded-full border transition-colors ${
                          (checklistState['skin-check'] ?? 'PENDING') === 'COMPLETED'
                            ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
                            : 'bg-amber-50 text-amber-600 border-amber-200'
                        }`}
                      >
                        {(checklistState['skin-check'] ?? 'PENDING') === 'COMPLETED' ? '已完成' : '待办'}
                      </button>
                      <span className="text-[9px] text-gray-400 font-bold bg-white px-2 py-0.5 rounded-full border border-gray-200">执行: 护理员</span>
                    </div>
                  </div>
                  <div className="p-5 grid grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <p className="text-[10px] text-blue-600 font-black uppercase tracking-wider">本周做什么</p>
                      <ul className="text-[11px] text-gray-600 font-bold space-y-2">
                        <li>· 全身完整性检查</li>
                        <li>· 受压部位按摩</li>
                        <li>· 保持单位清洁干燥</li>
                        <li>· 协助翻身拍背</li>
                      </ul>
                    </div>
                    <div className="space-y-3 border-l border-gray-50 pl-4">
                      <p className="text-[10px] text-orange-500 font-black uppercase tracking-wider">执行者必填</p>
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-[10px] text-gray-400 italic">
                          <div className={`w-3 h-3 rounded border ${(checklistState['skin-check'] ?? 'PENDING') === 'COMPLETED' ? 'bg-emerald-500 border-emerald-500' : 'border-gray-200'}`}></div> 检查部位
                        </div>
                        <div className="flex items-center gap-2 text-[10px] text-gray-400 italic">
                          <div className={`w-3 h-3 rounded border ${(checklistState['skin-check'] ?? 'PENDING') === 'COMPLETED' ? 'bg-emerald-500 border-emerald-500' : 'border-gray-200'}`}></div> 皮肤状态
                        </div>
                        <div className="flex items-center gap-2 text-[10px] text-gray-400 italic">
                          <div className={`w-3 h-3 rounded border ${(checklistState['skin-check'] ?? 'PENDING') === 'COMPLETED' ? 'bg-emerald-500 border-emerald-500' : 'border-gray-200'}`}></div> 确认人签字
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 模块 2: 家医随访 */}
                <div className="bg-white rounded-[24px] shadow-sm border border-gray-100 overflow-hidden">
                  <div className="bg-gray-50 px-5 py-3 border-b border-gray-100 flex justify-between items-center">
                    <span className="text-[11px] font-black text-gray-900 flex items-center gap-2">
                      <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                      2. 【必做】家庭医生随访
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => toggleChecklistItem('doctor-followup')}
                        className={`text-[9px] font-black px-2 py-0.5 rounded-full border transition-colors ${
                          (checklistState['doctor-followup'] ?? 'PENDING') === 'COMPLETED'
                            ? 'bg-emerald-50 text-emerald-600 border-emerald-200'
                            : 'bg-amber-50 text-amber-600 border-amber-200'
                        }`}
                      >
                        {(checklistState['doctor-followup'] ?? 'PENDING') === 'COMPLETED' ? '已完成' : '待办'}
                      </button>
                      <span className="text-[9px] text-gray-400 font-bold bg-white px-2 py-0.5 rounded-full border border-gray-200">执行: 家庭医生</span>
                    </div>
                  </div>
                  <div className="p-5 grid grid-cols-2 gap-4">
                    <div className="space-y-3">
                      <p className="text-[10px] text-blue-600 font-black uppercase tracking-wider">本周动作</p>
                      <ul className="text-[11px] text-gray-600 font-bold space-y-2">
                        <li>· 评估病情演变</li>
                        <li>· 检查用药导管</li>
                        <li>· 指导家属实操</li>
                      </ul>
                    </div>
                    <div className="space-y-3 border-l border-gray-50 pl-4">
                      <p className="text-[10px] text-orange-500 font-black uppercase tracking-wider">家医记录</p>
                      <div className="space-y-2">
                        <div className="flex items-center gap-2 text-[10px] text-gray-400 italic">
                          <div className={`w-3 h-3 rounded border ${(checklistState['doctor-followup'] ?? 'PENDING') === 'COMPLETED' ? 'bg-emerald-500 border-emerald-500' : 'border-gray-200'}`}></div> 随访方式
                        </div>
                        <div className="flex items-center gap-2 text-[10px] text-gray-400 italic">
                          <div className={`w-3 h-3 rounded border ${(checklistState['doctor-followup'] ?? 'PENDING') === 'COMPLETED' ? 'bg-emerald-500 border-emerald-500' : 'border-gray-200'}`}></div> 医嘱结论
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 四、本月复盘模块 */}
              <div className="space-y-3">
                <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest pl-1">四、本月复盘与调整 (每月必做)</h3>
                <div className="bg-slate-900 rounded-[32px] p-7 text-white shadow-2xl shadow-slate-300 relative overflow-hidden">
                  <div className="absolute bottom-[-40px] right-[-40px] opacity-10 rotate-12"><FileEdit size={160} /></div>
                  <div className="flex justify-between items-center mb-8 relative z-10">
                    <div className="w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center border border-white/10 shadow-inner">
                      <Shield size={24} className="text-blue-300" />
                    </div>
                    <div className="text-right">
                      <span className="text-[9px] font-black bg-white/20 px-3 py-1 rounded-full uppercase tracking-tighter">月度质控周期中</span>
                    </div>
                  </div>
                  <div className="space-y-6 relative z-10">
                    <div className="flex justify-between items-end border-b border-white/10 pb-4">
                      <span className="text-xs font-bold opacity-60">应服务次数 (本月)</span>
                      <span className="text-base font-black border-b-2 border-white/30 px-4 min-w-[60px] text-center">_____ 次</span>
                    </div>
                    <div className="flex justify-between items-end border-b border-white/10 pb-4">
                      <span className="text-xs font-bold opacity-60">实完成次数 (已核对)</span>
                      <span className="text-base font-black border-b-2 border-white/30 px-4 min-w-[60px] text-center">_____ 次</span>
                    </div>
                    <div className="pt-4">
                      <p className="text-[10px] font-black opacity-30 uppercase mb-4 tracking-widest text-center">机构复盘人及家属确认电子签名区</p>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="h-14 bg-white/5 rounded-2xl border border-white/10 flex items-center justify-center text-[10px] opacity-20 font-bold italic tracking-tighter">机构负责人</div>
                        <div className="h-14 bg-white/5 rounded-2xl border border-white/10 flex items-center justify-center text-[10px] opacity-20 font-bold italic tracking-tighter">2025.____.____</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              
              {/* 页脚提示 */}
              <p className="text-[9px] text-gray-300 text-center uppercase tracking-widest font-black pt-4">
                Yangpu LTC Digital Nursing Plan System v1.0
              </p>
            </div>

            {/* iPhone 14 底座操作区 */}
            <div className="p-6 bg-white border-t border-gray-100 shrink-0 shadow-[0_-10px_20px_rgba(0,0,0,0.03)] z-20">
              <button onClick={() => setShowNursingPlan(false)} className="w-full py-4.5 bg-gray-900 text-white rounded-2xl font-black text-sm shadow-2xl shadow-gray-400 active:scale-[0.97] transition-all flex items-center justify-center gap-2">
                返回行动计划
              </button>
            </div>
          </div>
        </div>
      )}
      {/* LTC 申请底部弹出表单 */}
      {showLtcApply && (
        <div className="fixed inset-0 bg-black/50 z-[200] flex items-end">
          <div className="w-full bg-white rounded-t-3xl p-6">
            <h3 className="text-sm font-black text-slate-900 mb-4">申请长护险评估</h3>
            <div className="space-y-3 mb-4">
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1">失能情况描述</label>
                <textarea
                  value={ltcDescription}
                  onChange={e => setLtcDescription(e.target.value)}
                  placeholder="请描述日常生活中的困难（如行走、进食、洗澡等）"
                  rows={3}
                  className="w-full text-xs text-slate-700 border border-slate-200 rounded-xl p-3 resize-none focus:outline-none focus:border-purple-300"
                />
              </div>
              <div className="p-3 bg-slate-50 rounded-xl text-[10px] text-slate-500 space-y-1">
                <p>• 申请提交后，管理人员将在1-3个工作日内联系您</p>
                <p>• 专业评估医生将上门完成失能等级评定</p>
                <p>• 符合条件可享受长护险护理服务</p>
              </div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setShowLtcApply(false)}
                className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-2xl text-sm font-bold"
              >
                取消
              </button>
              <button
                onClick={() => {
                  const application = {
                    id: `ltc_${Date.now()}`,
                    applicantName: '李长护',
                    applicantAge: 78,
                    mainDisability: ltcDescription || '行动不便，日常需要协助',
                    underlyingDiseases: ['高血压', '脑梗后遗症'],
                    applyDate: new Date().toISOString(),
                    status: 'pending',
                  };
                  try {
                    localStorage.setItem('gryby_ltc_application', JSON.stringify(application));
                  } catch {
                    // localStorage write failed, continue anyway
                  }
                  setShowLtcApply(false);
                  setLtcSubmitted(true);
                }}
                className="flex-1 py-3 bg-purple-600 text-white rounded-2xl text-sm font-bold"
              >
                提交申请
              </button>
            </div>
          </div>
        </div>
      )}
      {toast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-gray-900/90 text-white text-xs font-bold px-4 py-2.5 rounded-full z-50 shadow-lg whitespace-nowrap pointer-events-none">
          {toast}
        </div>
      )}
    </div>
  );
};

export default HealthTab;
