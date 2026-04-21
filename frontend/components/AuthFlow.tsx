
import React, { useState, useEffect } from 'react';
import { QrCode, Shield, Stethoscope, Gift, CheckCircle2, ChevronRight, Users, Zap, UserPlus, Footprints, Loader2 } from 'lucide-react';
import { cityConfig } from '../shared/city-configs';
import { initDemoSession, getScoreExplain, getEnrollmentCount } from '../api';

interface AuthFlowProps {
  onComplete: () => void;
}

// PREVIEW_SCORE / PREVIEW_PERCENTILE 仅作为后端不可达时的 fallback 占位
// 真实分数通过 initDemoSession() + getScoreExplain('li_main') 加载,见 handleActivate
const PREVIEW_SCORE = 76;
const PREVIEW_PERCENTILE = 62;

const AuthFlow: React.FC<AuthFlowProps> = ({ onComplete }) => {
  const [step, setStep] = useState<'scan' | 'activation' | 'success'>('scan');
  const [agreed, setAgreed] = useState(false);
  const [displayScore, setDisplayScore] = useState(0);
  const [realScore, setRealScore] = useState<number | null>(null);
  const [enrollmentCount, setEnrollmentCount] = useState<number>(cityConfig.activationCount);

  const handleScan = () => {
    setTimeout(() => setStep('activation'), 800);
  };

  const handleActivate = () => {
    if (!agreed) return;
    // 立即切换到 success 页(不阻塞 UI),同时异步加载真实 HGI 分数
    setStep('success');
    initDemoSession()
      .then((ok) => {
        if (!ok) return null;
        return getScoreExplain('li_main');
      })
      .then((explain) => {
        if (explain && typeof explain.totalScore === 'number') {
          setRealScore(explain.totalScore);
        }
      })
      .catch((e) => {
        console.warn('[AuthFlow] real score load failed, using PREVIEW_SCORE fallback:', e);
      });
  };

  // Score counter animation on success
  // 依赖 realScore:第一次进入 success 时 realScore 可能还没回来 → 用 PREVIEW_SCORE 动画
  // realScore 到来后 useEffect 重跑 → 动画过渡到真实分数
  useEffect(() => {
    getEnrollmentCount()
      .then((data) => setEnrollmentCount(data.activeCount))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (step !== 'success') return;
    let current = 0;
    const target = realScore ?? PREVIEW_SCORE;
    const intervalMs = 16;
    const totalMs = 1400;
    const increment = target / (totalMs / intervalMs);
    const timer = setInterval(() => {
      current += increment;
      if (current >= target) {
        setDisplayScore(target);
        clearInterval(timer);
      } else {
        setDisplayScore(Math.floor(current));
      }
    }, intervalMs);
    return () => clearInterval(timer);
  }, [step, realScore]);

  // Auto redirect after 5 s
  useEffect(() => {
    if (step === 'success') {
      const timer = setTimeout(() => onComplete(), 5000);
      return () => clearTimeout(timer);
    }
  }, [step, onComplete]);

  // ── SCAN PAGE ──────────────────────────────────────────────────────────────
  if (step === 'scan') {
    return (
      <div className="h-screen bg-gray-900 flex flex-col items-center justify-center p-6 text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-black opacity-50 z-0" />
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 w-64 h-64 bg-blue-600/20 rounded-full blur-3xl z-0" />

        <div className="z-10 flex flex-col items-center w-full max-w-sm">
          <div className="mb-2 flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center font-black text-sm">H</div>
            <span className="text-lg font-bold">{cityConfig.bureauShortName}</span>
          </div>
          <p className="text-gray-300 text-sm mb-2 font-medium">请扫码，打开你的健康保障档案</p>

          <div className="flex items-center gap-1.5 bg-white/10 border border-white/15 backdrop-blur-md px-3 py-1.5 rounded-full mb-6">
            <Users className="w-3 h-3 text-emerald-400" />
            <span className="text-[11px] font-bold text-white/80">{cityConfig.sampleDistrict}已有 <span className="text-emerald-400 font-black">{enrollmentCount.toLocaleString()}</span> 名参保人完成激活</span>
          </div>

          <div className="relative w-64 h-64 border-2 border-blue-400 rounded-3xl flex items-center justify-center mb-8 bg-white/5 backdrop-blur-sm">
            <div className="absolute top-0 left-0 w-6 h-6 border-t-4 border-l-4 border-blue-400 -mt-1 -ml-1 rounded-tl-lg" />
            <div className="absolute top-0 right-0 w-6 h-6 border-t-4 border-r-4 border-blue-400 -mt-1 -mr-1 rounded-tr-lg" />
            <div className="absolute bottom-0 left-0 w-6 h-6 border-b-4 border-l-4 border-blue-400 -mb-1 -ml-1 rounded-bl-lg" />
            <div className="absolute bottom-0 right-0 w-6 h-6 border-b-4 border-r-4 border-blue-400 -mb-1 -mr-1 rounded-br-lg" />
            <QrCode className="w-32 h-32 text-white/80 opacity-50" />
            <div className="absolute left-4 right-4 h-0.5 bg-blue-400 shadow-[0_0_10px_rgba(59,130,246,0.8)] animate-[scan_2s_infinite]" />
          </div>

          <div className="w-full bg-white/10 border border-white/15 backdrop-blur-md rounded-2xl p-4 mb-6">
            <p className="text-[10px] font-bold text-white/50 uppercase tracking-widest mb-3">扫码后即可查看</p>
            <div className="grid grid-cols-3 gap-3 text-center">
              {[
                { icon: '🏥', label: 'HGI健康分', hint: '实时计算' },
                { icon: '💰', label: '年度报销', hint: '精准到元' },
                { icon: '📋', label: '待办任务', hint: '个性推荐' },
              ].map((item, i) => (
                <div key={i} className="flex flex-col items-center gap-1">
                  <span className="text-xl">{item.icon}</span>
                  <span className="text-[10px] font-bold text-white/90">{item.label}</span>
                  <span className="text-[9px] text-white/40">{item.hint}</span>
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={handleScan}
            className="w-full py-3.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-bold transition-all active:scale-95 shadow-lg shadow-blue-900/50"
          >
            模拟扫码成功
          </button>
        </div>
        <style>{`
          @keyframes scan {
            0% { top: 10%; opacity: 0; }
            10% { opacity: 1; }
            90% { opacity: 1; }
            100% { top: 90%; opacity: 0; }
          }
        `}</style>
      </div>
    );
  }

  // ── ACTIVATION PAGE ────────────────────────────────────────────────────────
  if (step === 'activation') {
    return (
      <div className="h-screen bg-gray-50 flex flex-col">
        <div className="flex-1 overflow-y-auto">
          <div className="bg-gradient-to-br from-indigo-600 to-blue-600 px-6 pt-10 pb-8 text-white">
            <h1 className="text-xl font-black mb-1">激活您的健康保障档案</h1>
            <p className="text-white/70 text-xs">根据您的医保参保记录，档案已预生成</p>
          </div>

          <div className="mx-4 -mt-5 relative">
            <div className="bg-white rounded-2xl p-5 shadow-lg border border-gray-100 relative overflow-hidden">
              <div className="absolute inset-0 bg-white/60 backdrop-blur-[3px] z-10 rounded-2xl flex flex-col items-center justify-center gap-2">
                <div className="w-10 h-10 bg-indigo-100 rounded-full flex items-center justify-center">
                  <Shield className="w-5 h-5 text-indigo-500" />
                </div>
                <p className="text-xs font-bold text-gray-700">激活后查看完整评分</p>
                <p className="text-[10px] text-gray-400">已根据您的医保记录预算完成</p>
              </div>
              <div className="flex items-center justify-between select-none">
                <div>
                  <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-1">健康保障总分 (HGI)</p>
                  <div className="text-6xl font-black text-gray-900 blur-[6px]">{PREVIEW_SCORE}</div>
                  <div className="mt-2 text-[11px] text-gray-500 blur-sm">高于同组 {PREVIEW_PERCENTILE}% 的参保人</div>
                </div>
                <div className="text-right">
                  <div className="blur-sm text-sm font-bold text-indigo-600">健康分 72</div>
                  <div className="blur-sm text-sm font-bold text-blue-600 mt-1">保障分 78</div>
                </div>
              </div>
            </div>
          </div>

          <div className="px-4 pt-5 pb-2 space-y-4">
            <div className="space-y-3">
              {[
                {
                  icon: <Shield className="w-5 h-5 text-blue-600" />,
                  bg: 'bg-blue-50',
                  title: '实时 HGI 健康保障评分',
                  desc: '综合医保就诊、购药、体征多维度算分，精准识别亚健康与保障缺口',
                },
                {
                  icon: <Stethoscope className="w-5 h-5 text-emerald-600" />,
                  bg: 'bg-emerald-50',
                  title: '智能提醒 · 不漏一次复诊',
                  desc: '慢病复查、用药依从、体检到期，系统主动提醒，解锁家医直联服务',
                },
                {
                  icon: <Gift className="w-5 h-5 text-orange-500" />,
                  bg: 'bg-orange-50',
                  title: '完成任务提升分数，解锁权益',
                  desc: '血压记录+2分，完成随访+3分，90天达标后解锁就医绿通与保费折扣',
                },
              ].map((item, i) => (
                <div key={i} className="flex gap-3 items-start">
                  <div className={`w-10 h-10 ${item.bg} rounded-xl flex items-center justify-center shrink-0`}>
                    {item.icon}
                  </div>
                  <div className="flex-1 pt-0.5">
                    <p className="text-sm font-bold text-gray-900">{item.title}</p>
                    <p className="text-[11px] text-gray-500 mt-0.5 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2 bg-indigo-50 border border-indigo-100 rounded-xl px-4 py-3">
              <div className="flex -space-x-2">
                {['👴', '👵', '👩', '👦'].map((e, i) => (
                  <div key={i} className="w-6 h-6 rounded-full bg-white border-2 border-indigo-200 flex items-center justify-center text-xs">{e}</div>
                ))}
              </div>
              <p className="text-[11px] text-indigo-700 font-bold">
                已有 <span className="font-black text-indigo-900">{enrollmentCount.toLocaleString()}</span> 名参保人完成激活
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
              <p className="text-xs font-bold text-gray-700 mb-2">数据仅用于健康管理，严格保密</p>
              <ul className="text-[11px] text-gray-500 space-y-1.5 mb-4 leading-relaxed">
                {[
                  '医保就诊与购药记录 → 计算 HGI 分数',
                  '检查检验结果 → 评估健康风险',
                  '数据不用于其他商业营销用途',
                ].map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <div
                className="flex gap-3 items-start cursor-pointer p-2 -ml-2 rounded-lg hover:bg-gray-50 transition-colors"
                onClick={() => setAgreed(!agreed)}
              >
                <div className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center transition-colors shrink-0 ${agreed ? 'bg-blue-600 border-blue-600' : 'border-gray-300 bg-white'}`}>
                  {agreed && <CheckCircle2 className="w-3.5 h-3.5 text-white" />}
                </div>
                <span className="text-[11px] text-gray-500 select-none pt-0.5">
                  我已阅读并同意《数据使用说明》与《隐私政策》
                </span>
              </div>
            </div>
          </div>

          <div className="h-28" />
        </div>

        <div className="p-5 bg-white border-t border-gray-100 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] fixed bottom-0 left-0 right-0 max-w-md mx-auto">
          <button
            onClick={handleActivate}
            disabled={!agreed}
            className={`w-full py-4 rounded-2xl font-black text-white mb-3 transition-all text-sm ${
              agreed
                ? 'bg-blue-600 shadow-lg shadow-blue-200 active:scale-[0.98]'
                : 'bg-gray-300 cursor-not-allowed'
            }`}
          >
            {agreed ? '同意并激活档案 → 查看我的评分' : '请先同意数据使用说明'}
          </button>
          <button className="w-full text-center text-xs text-gray-400 font-medium py-1">
            暂不激活，只查看本次就诊
          </button>
        </div>
      </div>
    );
  }

  // ── SUCCESS PAGE — 5秒 AHA 过渡页（重设计）─────────────────────────────────
  return (
    <div className="h-screen bg-slate-950 flex flex-col overflow-hidden relative">

      {/* ── 顶部倒计时进度条 ── */}
      <div className="absolute top-0 left-0 right-0 h-[3px] bg-white/10 z-20">
        <div className="h-full bg-indigo-400/80 animate-[countdown_5s_linear_forwards] origin-left" />
      </div>

      {/* ── 背景辉光 ── */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-[55%] w-80 h-80 bg-indigo-700/25 rounded-full blur-[80px]" />
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-64 h-32 bg-indigo-900/30 rounded-full blur-3xl" />
      </div>

      {/* ── 中心：分数区域 ── */}
      <div className="flex-1 flex flex-col items-center justify-center relative z-10 px-8">

        {/* 激活成功标识 */}
        <div className="flex items-center gap-1.5 mb-10">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          <span className="text-emerald-400 text-[11px] font-bold tracking-widest uppercase">档案激活成功</span>
        </div>

        {/* 分数主体 */}
        <div className="text-center">
          <p className="text-white/30 text-[10px] font-bold uppercase tracking-[0.2em] mb-4">
            健康保障指数 HGI
          </p>
          {/* 巨型分数数字 */}
          <div
            className="font-black text-white leading-none tabular-nums"
            style={{ fontSize: 'clamp(96px, 28vw, 120px)', textShadow: '0 0 60px rgba(99,102,241,0.5)' }}
          >
            {displayScore}
          </div>
          {/* 等级标签 */}
          <div className="mt-4 inline-flex items-center gap-1.5 bg-indigo-500/20 border border-indigo-400/30 text-indigo-300 text-xs font-bold px-4 py-1.5 rounded-full">
            <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full" />
            亚健康
          </div>
        </div>

        {/* 子分数 */}
        <div className="flex items-center gap-8 mt-10">
          <div className="text-center">
            <p className="text-white/25 text-[9px] font-bold uppercase tracking-wider mb-1.5">健康分</p>
            <p className="text-white font-black text-3xl">72</p>
          </div>
          <div className="w-px h-10 bg-white/10" />
          <div className="text-center">
            <p className="text-white/25 text-[9px] font-bold uppercase tracking-wider mb-1.5">保障分</p>
            <p className="text-white font-black text-3xl">78</p>
          </div>
        </div>

        {/* 百分位排名 */}
        <div className="w-full max-w-[240px] mt-8">
          <div className="flex justify-between items-center mb-2">
            <span className="text-white/25 text-[10px] font-medium">同区参保人排名</span>
            <span className="text-indigo-400 text-[10px] font-bold">超过 {PREVIEW_PERCENTILE}%</span>
          </div>
          <div className="relative w-full h-1.5 bg-white/8 rounded-full overflow-hidden" style={{ backgroundColor: 'rgba(255,255,255,0.08)' }}>
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-indigo-400 transition-all duration-1000 delay-1000"
              style={{ width: `${PREVIEW_PERCENTILE}%` }}
            />
          </div>
        </div>
      </div>

      {/* ── 底部操作区 ── */}
      <div className="relative z-10 px-6 pb-10 space-y-4">
        {/* 简洁前瞻性提示（正向，不制造焦虑） */}
        <p className="text-center text-white/30 text-[11px]">
          已发现 2 项健康提升空间，进入档案查看行动计划
        </p>
        {/* 主 CTA */}
        <button
          onClick={onComplete}
          className="w-full py-4 bg-white text-slate-900 rounded-2xl font-black text-sm flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
        >
          立即进入我的档案
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <style>{`
        @keyframes scan {
          0%   { top: 10%; opacity: 0; }
          10%  { opacity: 1; }
          90%  { opacity: 1; }
          100% { top: 90%; opacity: 0; }
        }
        @keyframes countdown {
          from { width: 100%; }
          to   { width: 0%; }
        }
      `}</style>
    </div>
  );
};

export default AuthFlow;
