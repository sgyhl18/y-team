import React, { useState, useEffect, useRef } from 'react';
import { PageId } from '../types';
import {
  ChevronLeft, CheckCircle2, MapPin, Camera, ChevronDown, ChevronUp,
  Lightbulb, User, Clock, FileText, Shield,
} from 'lucide-react';

interface LtcAssessmentTask {
  id: string;
  applicantName: string;
  applicantAge: number;
  mainDisability: string;
  underlyingDiseases?: string[];
  assignedDoctor: string;
  assignedDoctorOrg?: string;
  dispatchedAt: string;
  serviceWindow?: string;
  personaKey?: string;
}

// ─── AI 现场判断提示 ──────────────────────────────────────────────────────────

const ADL_HINTS: Record<string, string> = {
  eating:   '观察居民是否能自行拿起餐具、将食物送入口中、完成咀嚼吞咽。注意：有鼻饲管的直接选「完全依赖」；喂饭超过50%选「需大量帮助」。',
  grooming: '询问居民是否能独立完成洗脸、梳头、刷牙、剃须（男性）。需要提醒或辅助任意一项即选「需要帮助」。',
  bathing:  '询问是否能独立进出浴室、完成全身清洁（淋浴或擦浴）。需他人协助任何步骤即选「需要帮助」。',
  dressing: '请居民尝试穿一件上衣或鞋子。能独立完成上下身穿脱选「自理」；能完成一半选「需部分帮助」；无法启动或需全程协助选「完全依赖」。',
  bowel:    '询问家属：近1周是否有大便失禁？每周不超过1次偶发选「偶有失禁」；每周超过2次或持续选「完全失禁」。',
  bladder:  '询问家属：近1周是否有尿失禁或使用尿布/尿管？观察床铺有无尿垫。留置导尿管且无法自控选「完全失禁」。',
  toilet:   '观察居民能否自行移动到马桶、坐下、完成排便、起身、清洁。需协助穿脱或清洁但能配合选「需部分帮助」。',
  transfer: '请居民从床上坐起并移坐到椅子（或轮椅）。全程独立选「自理」；需口头提示或扶持选「需少量帮助」；需承托体重选「需大量帮助」；完全无法选「完全依赖」。',
  mobility: '请居民在室内走10米（或尝试）。独立行走（可用辅助器）选「独立行走」；需人协助选「需少量帮助」；只能用轮椅且能自行推行选「使用轮椅」；完全无法移动选「完全依赖」。',
  stairs:   '询问居民是否在过去1周内独立上过楼梯。实际测试上下3级台阶。完全无法或拒绝尝试选「无法完成」。',
};

const COG_HINTS: Record<string, string> = {
  orientation: '问居民：今天是几月几号？现在在哪里？两题均正确选2分；答对一题选1分；两题均错选0分。',
  memory:      '告诉居民三个词（苹果、汽车、快乐），5分钟后再询问。全部记住选2分；记住1-2个选1分；完全遗忘选0分。',
  execution:   '请居民按顺序执行三步指令，如：「请拿纸，折叠，放在桌上」。完成3步选2分；完成1-2步选1分；无法执行选0分。',
};

// ─── ADL 量表 ─────────────────────────────────────────────────────────────────

const ADL_ITEMS = [
  { id: 'eating',   label: '进食',     options: [{ score: 15, desc: '自理' }, { score: 10, desc: '需部分帮助' }, { score: 5, desc: '需大量帮助' }, { score: 0, desc: '完全依赖' }] },
  { id: 'grooming', label: '修饰',     options: [{ score: 5, desc: '独立完成' }, { score: 0, desc: '需要帮助' }] },
  { id: 'bathing',  label: '洗澡',     options: [{ score: 5, desc: '独立完成' }, { score: 0, desc: '需要帮助' }] },
  { id: 'dressing', label: '穿衣',     options: [{ score: 10, desc: '自理' }, { score: 5, desc: '需部分帮助' }, { score: 0, desc: '完全依赖' }] },
  { id: 'bowel',    label: '大便控制', options: [{ score: 10, desc: '可控制' }, { score: 5, desc: '偶有失禁' }, { score: 0, desc: '完全失禁' }] },
  { id: 'bladder',  label: '小便控制', options: [{ score: 10, desc: '可控制' }, { score: 5, desc: '偶有失禁' }, { score: 0, desc: '完全失禁' }] },
  { id: 'toilet',   label: '如厕',     options: [{ score: 10, desc: '自理' }, { score: 5, desc: '需部分帮助' }, { score: 0, desc: '完全依赖' }] },
  { id: 'transfer', label: '床椅转移', options: [{ score: 15, desc: '自理' }, { score: 10, desc: '需少量帮助' }, { score: 5, desc: '需大量帮助' }, { score: 0, desc: '完全依赖' }] },
  { id: 'mobility', label: '平地行走', options: [{ score: 15, desc: '独立行走' }, { score: 10, desc: '需少量帮助' }, { score: 5, desc: '使用轮椅' }, { score: 0, desc: '完全依赖' }] },
  { id: 'stairs',   label: '上下楼梯', options: [{ score: 10, desc: '自理' }, { score: 5, desc: '需帮助' }, { score: 0, desc: '无法完成' }] },
];

const COGNITIVE_ITEMS = [
  { id: 'orientation', label: '时间/地点定向' },
  { id: 'memory',      label: '近期记忆' },
  { id: 'execution',   label: '执行指令能力' },
];

function getDisabilityLevel(adlTotal: number): { level: string; color: string; care: string } {
  if (adlTotal >= 60) return { level: '无需长护（不符合申请条件）', color: 'text-emerald-600', care: '—' };
  if (adlTotal >= 40) return { level: '轻度失能', color: 'text-amber-600', care: '一级护理' };
  if (adlTotal >= 20) return { level: '中度失能', color: 'text-orange-600', care: '二级护理' };
  return { level: '重度失能', color: 'text-red-600', care: '三级护理' };
}

// ─── 上门步骤 ─────────────────────────────────────────────────────────────────

type CheckInStep = 'gps' | 'photo' | 'form';

interface Props {
  onNavigate: (page: PageId, params?: any) => void;
}

const LtcAssessment: React.FC<Props> = ({ onNavigate }) => {
  const [task, setTask] = useState<LtcAssessmentTask | null>(null);
  const [step, setStep] = useState<CheckInStep>('gps');
  const [gpsState, setGpsState] = useState<'idle' | 'locating' | 'done'>('idle');
  const [gpsCoords, setGpsCoords] = useState('');
  const [gpsTime, setGpsTime] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [adlScores, setAdlScores] = useState<Record<string, number>>({});
  const [cogScores, setCogScores] = useState<Record<string, number>>({});
  const [openHints, setOpenHints] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const raw = localStorage.getItem('gryby_ltc_assessment_task');
    if (!raw) return;
    try { setTask(JSON.parse(raw)); } catch { /* malformed */ }
  }, []);

  const adlTotal = (Object.values(adlScores) as number[]).reduce((sum, v) => sum + v, 0);
  const result = getDisabilityLevel(adlTotal);
  const adlComplete = Object.keys(adlScores).length >= ADL_ITEMS.length;

  // ── GPS 打卡 ───────────────────────────────────────────────────────────────

  const doGpsCheckin = () => {
    setGpsState('locating');
    // Simulate geolocation (real app would use navigator.geolocation)
    setTimeout(() => {
      const lat = (31.27 + Math.random() * 0.04).toFixed(4);
      const lng = (121.49 + Math.random() * 0.04).toFixed(4);
      setGpsCoords(`${lat}, ${lng}`);
      setGpsTime(new Date().toLocaleString('zh-CN', { hour12: false }));
      setGpsState('done');
    }, 1500);
  };

  // ── 拍照 ─────────────────────────────────────────────────────────────────

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList) return;
    Array.from(fileList).forEach((file: File) => {
      const reader = new FileReader();
      reader.onload = ev => {
        if (ev.target?.result) {
          setPhotos(prev => [...prev, ev.target!.result as string]);
        }
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  // ── 提交 ─────────────────────────────────────────────────────────────────

  const handleSubmit = () => {
    try {
      const cogTotal = (Object.values(cogScores) as number[]).reduce((sum, v) => sum + v, 0);
      const adlBreakdown = ADL_ITEMS.map(item => ({
        id: item.id,
        label: item.label,
        score: adlScores[item.id] ?? 0,
        maxScore: Math.max(...item.options.map(o => o.score)),
        desc: item.options.find(o => o.score === adlScores[item.id])?.desc ?? '—',
      }));
      const cogBreakdown = COGNITIVE_ITEMS.map(item => ({
        id: item.id, label: item.label, score: cogScores[item.id] ?? 0,
      }));
      const assessmentResult = {
        taskId: task?.id,
        applicantName: task?.applicantName,
        assignedDoctor: task?.assignedDoctor,
        personaKey: task?.personaKey ?? '',
        submittedAt: new Date().toISOString(),
        gpsCoords,
        gpsTime,
        photoCount: photos.length,
        adlTotal,
        adlBreakdown,
        cogTotal,
        cogBreakdown,
        disabilityLevel: result.level,
        careLevel: result.care,
        summary: task
          ? `${task.assignedDoctor}上门评估完成（GPS：${gpsCoords || '已记录'}）。ADL总分${adlTotal}/100，认知评分${cogTotal}/6。评估结论：${result.level}。${result.care !== '—' ? `建议护理等级：${result.care}。` : ''}${task.mainDisability ? `主要失能描述：${task.mainDisability}。` : ''}`
          : `ADL总分${adlTotal}/100，${result.level}`,
      };
      localStorage.setItem('gryby_ltc_assessment_result', JSON.stringify(assessmentResult));
      localStorage.removeItem('gryby_ltc_assessment_task');
    } catch { /* ignore */ }
    setSubmitted(true);
  };

  // ── 提交成功页 ─────────────────────────────────────────────────────────────

  if (submitted) {
    return (
      <div className="flex flex-col h-full items-center justify-center bg-slate-50 p-8 text-center">
        <div className="w-20 h-20 bg-purple-100 rounded-full flex items-center justify-center mb-4">
          <CheckCircle2 size={36} className="text-purple-600" />
        </div>
        <h3 className="text-lg font-black text-slate-900 mb-2">评估已提交</h3>
        <p className="text-xs text-slate-500 mb-1">ADL总分 <span className="font-black text-slate-800">{adlTotal}/100</span> · {result.level}</p>
        <p className="text-xs text-slate-400 mb-6">结论已记录，管理端将收到通知</p>
        <button
          onClick={() => onNavigate(PageId.TASK_CENTER)}
          className="px-6 py-3 bg-purple-600 text-white rounded-2xl text-sm font-bold"
        >
          返回任务中心
        </button>
      </div>
    );
  }

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-y-auto custom-scrollbar pb-28">

      {/* ── Header ── */}
      <div className="bg-white px-4 py-3 border-b border-slate-100 flex items-center gap-3 shrink-0">
        <button onClick={() => onNavigate(PageId.TASK_CENTER)}>
          <ChevronLeft size={20} className="text-slate-600" />
        </button>
        <div className="flex-1 min-w-0">
          <h2 className="text-sm font-black text-slate-900">长护险上门评估</h2>
          <p className="text-[10px] text-slate-400 truncate">
            {task ? `${task.assignedDoctor} · ${task.assignedDoctorOrg ?? 'XX社区卫生服务中心'}` : '加载中...'}
          </p>
        </div>
        {/* Step pills */}
        <div className="flex items-center gap-1">
          {(['gps', 'photo', 'form'] as CheckInStep[]).map((s, i) => (
            <div key={s} className={`w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-black border transition-colors ${
              step === s ? 'bg-purple-600 text-white border-purple-600' :
              (s === 'gps' && gpsState === 'done') || (s === 'photo' && photos.length > 0) || (s === 'form' && adlComplete)
                ? 'bg-green-500 text-white border-green-500'
                : 'bg-white text-slate-400 border-slate-200'
            }`}>{i + 1}</div>
          ))}
        </div>
      </div>

      {/* ── 被评估人信息卡 ── */}
      {task && (
        <div className="mx-4 mt-4 bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
          <div className="bg-gradient-to-r from-purple-600 to-indigo-600 px-4 py-3 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
              <User size={18} className="text-white" />
            </div>
            <div>
              <p className="text-sm font-black text-white">{task.applicantName}</p>
              <p className="text-[10px] text-purple-200">{task.applicantAge}岁 · 长护险评估申请人</p>
            </div>
            <div className="ml-auto text-right">
              <p className="text-[9px] text-purple-200 uppercase tracking-wider">评估单号</p>
              <p className="text-[10px] text-white font-mono font-bold">{task.id ?? '—'}</p>
            </div>
          </div>
          <div className="px-4 py-3 space-y-2">
            <div className="flex gap-2">
              <FileText size={13} className="text-purple-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-[9px] text-slate-400 font-bold uppercase">失能描述</p>
                <p className="text-xs text-slate-700 mt-0.5">{task.mainDisability || '—'}</p>
              </div>
            </div>
            {task.underlyingDiseases && task.underlyingDiseases.length > 0 && (
              <div className="flex gap-2">
                <Shield size={13} className="text-indigo-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-[9px] text-slate-400 font-bold uppercase">基础疾病</p>
                  <div className="flex flex-wrap gap-1 mt-0.5">
                    {task.underlyingDiseases.map(d => (
                      <span key={d} className="px-2 py-0.5 bg-indigo-50 text-indigo-700 rounded-full text-[9px] font-bold">{d}</span>
                    ))}
                  </div>
                </div>
              </div>
            )}
            {task.dispatchedAt && (
              <div className="flex gap-2">
                <Clock size={13} className="text-slate-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-[9px] text-slate-400 font-bold uppercase">派单时间</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {new Date(task.dispatchedAt).toLocaleString('zh-CN', { hour12: false }).slice(0, 16)}
                    {task.serviceWindow && ` · 服务窗口 ${task.serviceWindow}`}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Step 1: GPS 打卡 ── */}
      <div className={`mx-4 mt-4 bg-white rounded-2xl border shadow-sm ${step === 'gps' ? 'border-purple-200' : 'border-slate-100'}`}>
        <button
          className="w-full px-4 py-3 flex items-center justify-between"
          onClick={() => setStep('gps')}
        >
          <div className="flex items-center gap-2">
            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black ${
              gpsState === 'done' ? 'bg-green-500 text-white' : 'bg-purple-100 text-purple-600'
            }`}>
              {gpsState === 'done' ? '✓' : '1'}
            </div>
            <span className="text-xs font-black text-slate-800">上门打卡（GPS 定位）</span>
            {gpsState === 'done' && (
              <span className="text-[9px] text-green-600 font-bold bg-green-50 px-2 py-0.5 rounded-full">已打卡</span>
            )}
          </div>
          {step === 'gps' ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
        </button>

        {step === 'gps' && (
          <div className="px-4 pb-4 space-y-3 border-t border-slate-50">
            <p className="text-[10px] text-slate-500 mt-3">到达居民家后点击打卡，系统自动记录当前位置与时间，作为上门评估凭证。</p>
            {gpsState === 'done' ? (
              <div className="bg-green-50 border border-green-100 rounded-xl p-3 flex items-start gap-2">
                <MapPin size={14} className="text-green-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-green-700">GPS 已记录</p>
                  <p className="text-[10px] text-green-600 mt-0.5">坐标：{gpsCoords}</p>
                  <p className="text-[10px] text-green-500">{gpsTime}</p>
                </div>
              </div>
            ) : (
              <button
                onClick={doGpsCheckin}
                disabled={gpsState === 'locating'}
                className="w-full py-3 bg-purple-600 text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <MapPin size={16} />
                {gpsState === 'locating' ? '定位中...' : '立即打卡'}
              </button>
            )}
            {gpsState === 'done' && (
              <button
                onClick={() => setStep('photo')}
                className="w-full py-2.5 bg-slate-800 text-white rounded-xl text-sm font-bold"
              >
                下一步：现场拍照 →
              </button>
            )}
          </div>
        )}
      </div>

      {/* ── Step 2: 现场拍照 ── */}
      <div className={`mx-4 mt-3 bg-white rounded-2xl border shadow-sm ${step === 'photo' ? 'border-purple-200' : 'border-slate-100'}`}>
        <button
          className="w-full px-4 py-3 flex items-center justify-between"
          onClick={() => setStep('photo')}
        >
          <div className="flex items-center gap-2">
            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black ${
              photos.length > 0 ? 'bg-green-500 text-white' : 'bg-purple-100 text-purple-600'
            }`}>
              {photos.length > 0 ? '✓' : '2'}
            </div>
            <span className="text-xs font-black text-slate-800">现场拍照留存</span>
            {photos.length > 0 && (
              <span className="text-[9px] text-green-600 font-bold bg-green-50 px-2 py-0.5 rounded-full">已拍 {photos.length} 张</span>
            )}
          </div>
          {step === 'photo' ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
        </button>

        {step === 'photo' && (
          <div className="px-4 pb-4 space-y-3 border-t border-slate-50">
            <p className="text-[10px] text-slate-500 mt-3">拍摄评估现场（建议至少2张）：居民正面照 + 居住环境照。照片将与评估报告一并存档。</p>

            {/* Photo grid */}
            {photos.length > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {photos.map((src, i) => (
                  <div key={i} className="relative aspect-square rounded-xl overflow-hidden bg-slate-100">
                    <img src={src} alt={`photo-${i}`} className="w-full h-full object-cover" />
                    <button
                      onClick={() => setPhotos(prev => prev.filter((_, j) => j !== i))}
                      className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/50 text-white text-[10px] flex items-center justify-center"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              multiple
              className="hidden"
              onChange={handlePhotoChange}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="w-full py-3 border-2 border-dashed border-purple-200 text-purple-600 rounded-xl text-sm font-bold flex items-center justify-center gap-2 hover:bg-purple-50 transition-colors"
            >
              <Camera size={16} />
              拍照 / 选择照片
            </button>

            {photos.length > 0 && (
              <button
                onClick={() => setStep('form')}
                className="w-full py-2.5 bg-slate-800 text-white rounded-xl text-sm font-bold"
              >
                下一步：填写评估量表 →
              </button>
            )}
            <button
              onClick={() => setStep('form')}
              className="w-full py-2 text-slate-400 text-xs font-bold"
            >
              跳过（先完成量表）
            </button>
          </div>
        )}
      </div>

      {/* ── Step 3: ADL 量表 ── */}
      <div className={`mx-4 mt-3 bg-white rounded-2xl border shadow-sm ${step === 'form' ? 'border-purple-200' : 'border-slate-100'}`}>
        <button
          className="w-full px-4 py-3 flex items-center justify-between"
          onClick={() => setStep('form')}
        >
          <div className="flex items-center gap-2">
            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black ${
              adlComplete ? 'bg-green-500 text-white' : 'bg-purple-100 text-purple-600'
            }`}>
              {adlComplete ? '✓' : '3'}
            </div>
            <span className="text-xs font-black text-slate-800">日常生活能力 ADL 量表</span>
            {!adlComplete && (
              <span className="text-[9px] text-slate-400 font-bold">
                {Object.keys(adlScores).length}/{ADL_ITEMS.length}
              </span>
            )}
          </div>
          {step === 'form' ? <ChevronUp size={16} className="text-slate-400" /> : <ChevronDown size={16} className="text-slate-400" />}
        </button>

        {step === 'form' && (
          <div className="px-4 pb-4 border-t border-slate-50">
            <p className="text-[9px] text-slate-400 uppercase tracking-widest font-bold mt-3 mb-4">
              国家医保局 Barthel 指数评定表（满分100分）
            </p>
            <div className="space-y-5">
              {ADL_ITEMS.map((item) => {
                const hintOpen = openHints[item.id];
                return (
                  <div key={item.id}>
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-xs font-black text-slate-800">{item.label}</p>
                      <button
                        onClick={() => setOpenHints(prev => ({ ...prev, [item.id]: !prev[item.id] }))}
                        className="flex items-center gap-1 text-[10px] text-amber-600 font-bold bg-amber-50 px-2 py-0.5 rounded-full"
                      >
                        <Lightbulb size={10} />
                        AI 提示
                      </button>
                    </div>
                    {hintOpen && (
                      <div className="mb-2 p-2.5 bg-amber-50 border border-amber-100 rounded-xl flex gap-2">
                        <Lightbulb size={12} className="text-amber-500 shrink-0 mt-0.5" />
                        <p className="text-[10px] text-amber-700 leading-relaxed">{ADL_HINTS[item.id]}</p>
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-1.5">
                      {item.options.map((opt) => (
                        <button
                          key={opt.score}
                          onClick={() => setAdlScores(prev => ({ ...prev, [item.id]: opt.score }))}
                          className={`py-2.5 px-2 rounded-xl text-[10px] font-bold border transition-colors text-left ${
                            adlScores[item.id] === opt.score
                              ? 'bg-blue-50 border-blue-400 text-blue-700'
                              : 'bg-slate-50 border-slate-200 text-slate-600 active:bg-slate-100'
                          }`}
                        >
                          <span className="font-black">{opt.score}分</span> {opt.desc}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* ADL 小计 */}
            <div className="mt-4 pt-3 border-t border-slate-100 flex justify-between items-center">
              <span className="text-xs font-black text-slate-600">ADL 总分</span>
              <span className="text-xl font-black text-slate-900">
                {adlTotal} <span className="text-xs font-normal text-slate-400">/ 100</span>
              </span>
            </div>
          </div>
        )}
      </div>

      {/* ── 认知能力评估 ── */}
      <div className="mx-4 mt-3 bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-4">认知能力评估（每项 0–2 分）</p>
        <div className="space-y-4">
          {COGNITIVE_ITEMS.map((item) => {
            const hintOpen = openHints[`cog_${item.id}`];
            return (
              <div key={item.id}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-700">{item.label}</span>
                  <button
                    onClick={() => setOpenHints(prev => ({ ...prev, [`cog_${item.id}`]: !prev[`cog_${item.id}`] }))}
                    className="flex items-center gap-1 text-[10px] text-amber-600 font-bold bg-amber-50 px-2 py-0.5 rounded-full"
                  >
                    <Lightbulb size={10} />
                    AI 提示
                  </button>
                </div>
                {hintOpen && (
                  <div className="mb-2 p-2.5 bg-amber-50 border border-amber-100 rounded-xl flex gap-2">
                    <Lightbulb size={12} className="text-amber-500 shrink-0 mt-0.5" />
                    <p className="text-[10px] text-amber-700 leading-relaxed">{COG_HINTS[item.id]}</p>
                  </div>
                )}
                <div className="flex gap-2">
                  {[{ score: 2, label: '正常' }, { score: 1, label: '部分' }, { score: 0, label: '障碍' }].map(({ score, label }) => (
                    <button
                      key={score}
                      onClick={() => setCogScores(prev => ({ ...prev, [item.id]: score }))}
                      className={`flex-1 py-2 rounded-xl text-[10px] font-bold border transition-colors ${
                        cogScores[item.id] === score
                          ? 'bg-blue-50 border-blue-400 text-blue-700'
                          : 'bg-slate-50 border-slate-200 text-slate-500'
                      }`}
                    >
                      <div className="font-black">{score}分</div>
                      <div className="text-[8px] opacity-70">{label}</div>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── 评估结论 ── */}
      {adlComplete && (
        <div className="mx-4 mt-3 bg-white rounded-2xl border-l-4 border-l-purple-500 border border-slate-100 shadow-sm p-4">
          <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-2">评估结论（实时）</p>
          <div className="flex items-center gap-3 flex-wrap">
            <p className={`text-base font-black ${result.color}`}>{result.level}</p>
            {result.care !== '—' && (
              <span className="px-2 py-0.5 bg-purple-50 text-purple-700 rounded-full text-xs font-bold">
                建议 {result.care}
              </span>
            )}
          </div>
          <div className="flex gap-4 mt-2">
            <div className="text-center">
              <p className="text-[9px] text-slate-400">ADL</p>
              <p className="text-sm font-black text-slate-800">{adlTotal}/100</p>
            </div>
            <div className="text-center">
              <p className="text-[9px] text-slate-400">认知</p>
              <p className="text-sm font-black text-slate-800">
                {(Object.values(cogScores) as number[]).reduce((s, v) => s + v, 0)}/6
              </p>
            </div>
            <div className="text-center">
              <p className="text-[9px] text-slate-400">GPS</p>
              <p className="text-sm font-black text-slate-800">{gpsState === 'done' ? '✓' : '—'}</p>
            </div>
            <div className="text-center">
              <p className="text-[9px] text-slate-400">照片</p>
              <p className="text-sm font-black text-slate-800">{photos.length}张</p>
            </div>
          </div>
        </div>
      )}

      {/* ── 底部提交按钮 ── */}
      <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-[390px] bg-white border-t border-slate-100 p-4 space-y-2">
        {gpsState !== 'done' && (
          <p className="text-[10px] text-amber-600 font-bold text-center">⚠ 请先完成 GPS 打卡再提交</p>
        )}
        <button
          onClick={handleSubmit}
          disabled={!adlComplete || gpsState !== 'done'}
          className="w-full py-4 bg-purple-600 text-white rounded-2xl font-bold text-sm disabled:opacity-40 active:scale-[0.98] transition-transform"
        >
          {!adlComplete
            ? `请完成全部 ${ADL_ITEMS.length - Object.keys(adlScores).length} 项 ADL 评估`
            : gpsState !== 'done'
            ? '请先完成 GPS 打卡'
            : '提交评估报告'}
        </button>
      </div>
    </div>
  );
};

export default LtcAssessment;
