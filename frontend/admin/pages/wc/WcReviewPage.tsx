import React, { useState } from 'react';
import {
  Clock, CheckCircle, TrendingUp, X, MapPin, Camera, Mic,
  AlertTriangle, ChevronRight
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

type ReviewDecision = 'PASS' | 'REJECT' | 'SUPPLEMENT' | null;

interface ReviewCase {
  id: string;
  orderId: string;
  worker: string;
  risk: '高' | '中' | '低';
  therapist: string;
  rules: string[];
  description: string;
  frozenAmount: number;
  createdAt: string;
  resolved: boolean;
  resolution?: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const WC_RULE_COLORS: Record<string, string> = {
  'WC-GPS-001': 'bg-red-100 text-red-700',
  'WC-PHO-001': 'bg-orange-100 text-orange-700',
  'WC-DUR-001': 'bg-purple-100 text-purple-700',
  'WC-SOP-001': 'bg-blue-100 text-blue-700',
  'WC-AUD-001': 'bg-amber-100 text-amber-700',
};

const WC_RULE_LABELS: Record<string, string> = {
  'WC-GPS-001': 'GPS定位偏差',
  'WC-PHO-001': '照片缺失/重复',
  'WC-DUR-001': '服务时长不足',
  'WC-SOP-001': 'SOP步骤未完成',
  'WC-AUD-001': '音频异常',
};

const RISK_CFG: Record<string, { badge: string; dot: string }> = {
  '高': { badge: 'bg-red-100 text-red-700', dot: '🔴' },
  '中': { badge: 'bg-amber-100 text-amber-700', dot: '🟡' },
  '低': { badge: 'bg-blue-100 text-blue-700', dot: '🔵' },
};

const REJECT_REASONS = [
  'GPS明显异常（非服务地点）',
  '训练照片明显造假',
  '服务时长严重不足',
  '关键康复步骤缺失',
  '无法判断（需实地核查）',
];

// ─── Mock Data ────────────────────────────────────────────────────────────────

const REVIEW_CASES: ReviewCase[] = [
  { id: 'wcrv1', orderId: 'WO-2026-0228-088', worker: '赵磊', risk: '高', therapist: '王照护师', rules: ['WC-GPS-001', 'WC-AUD-001'], description: 'GPS精度超标+音频时长不足', frozenAmount: 320, createdAt: '03/03 11:15', resolved: false },
  { id: 'wcrv2', orderId: 'WO-2026-0301-010', worker: '张伟', risk: '高', therapist: '李明康复师', rules: ['WC-PHO-001'], description: '训练照片与上次相似度过高', frozenAmount: 280, createdAt: '03/04 10:30', resolved: false },
  { id: 'wcrv3', orderId: 'WO-2026-0228-091', worker: '王芳', risk: '中', therapist: '张丽护士', rules: ['WC-DUR-001'], description: '实际服务时长低于计划时长的80%', frozenAmount: 195, createdAt: '03/03 16:45', resolved: false },
  { id: 'wcrv4', orderId: 'WO-2026-0228-092', worker: '刘洋', risk: '低', therapist: '李明康复师', rules: ['WC-SOP-001'], description: '关键康复步骤未按SOP完成', frozenAmount: 175, createdAt: '03/03 17:20', resolved: false },
  { id: 'wcrv5', orderId: 'WO-2026-0228-094', worker: '张伟', risk: '高', therapist: '李明康复师', rules: ['WC-GPS-001'], description: 'GPS偏差超过100m，非服务地点', frozenAmount: 280, createdAt: '03/01 11:30', resolved: true, resolution: 'PASS' },
];

// ─── Review Modal ─────────────────────────────────────────────────────────────

const ReviewModal: React.FC<{
  reviewCase: ReviewCase;
  onClose: () => void;
  onDecide: (id: string, decision: 'PASS' | 'REJECT' | 'SUPPLEMENT', reason?: string) => void;
}> = ({ reviewCase, onClose, onDecide }) => {
  const [decision, setDecision] = useState<ReviewDecision>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [supplementDeadline, setSupplementDeadline] = useState('24');
  const [done, setDone] = useState(false);

  const handleDecide = () => {
    if (!decision) return;
    onDecide(reviewCase.id, decision, decision === 'REJECT' ? rejectReason : undefined);
    setDone(true);
  };

  const sopSteps = [
    '到场签到确认',
    '评估职工当前状态',
    '执行康复训练项目',
    '记录训练数据与体征',
    '服务完成确认签字',
    '离场登记',
  ];

  const hasGps = reviewCase.rules.includes('WC-GPS-001');
  const hasAudio = reviewCase.rules.includes('WC-AUD-001');

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-6">
      <div className="bg-white rounded-2xl w-full max-w-4xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h3 className="font-black text-gray-900 text-lg">质控审核 — {reviewCase.orderId}</h3>
            <p className="text-sm text-gray-500 mt-0.5">
              {reviewCase.worker} ({reviewCase.risk}风险) · {reviewCase.therapist} · 冻结金额 ¥{reviewCase.frozenAmount}.00
            </p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        {done ? (
          <div className="flex-1 flex items-center justify-center p-12">
            <div className="text-center space-y-4">
              {decision === 'PASS' ? (
                <>
                  <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                    <CheckCircle className="w-8 h-8 text-green-600" />
                  </div>
                  <p className="text-xl font-black text-gray-900">审核完成 — 结算已释放</p>
                  <p className="text-2xl font-black text-green-600">¥{reviewCase.frozenAmount}.00</p>
                  <p className="text-sm text-gray-500">结算金额已释放，KPI积分已计入</p>
                </>
              ) : decision === 'REJECT' ? (
                <>
                  <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto">
                    <X className="w-8 h-8 text-red-600" />
                  </div>
                  <p className="text-xl font-black text-gray-900">审核驳回</p>
                  <p className="text-2xl font-black text-red-600">¥{reviewCase.frozenAmount}.00 不结算</p>
                  <p className="text-sm text-gray-500">原因：{rejectReason}</p>
                </>
              ) : (
                <>
                  <div className="w-16 h-16 bg-amber-100 rounded-full flex items-center justify-center mx-auto">
                    <Clock className="w-8 h-8 text-amber-600" />
                  </div>
                  <p className="text-xl font-black text-gray-900">已申请补充证据</p>
                  <p className="text-sm text-gray-500">执行人需在 {supplementDeadline} 小时内补充提交</p>
                </>
              )}
              <button onClick={onClose} className="px-6 py-2.5 bg-blue-600 text-white rounded-lg font-bold hover:bg-blue-700">关闭</button>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-hidden flex">
            {/* Left: Evidence panel (60%) */}
            <div className="flex-1 overflow-y-auto p-6 space-y-5 border-r border-gray-100">
              {/* GPS */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" /> GPS 签到证据
                </h4>
                <div className="bg-gray-100 rounded-xl h-[150px] flex items-center justify-center">
                  <div className="text-center text-gray-400">
                    <MapPin className={`w-8 h-8 mx-auto mb-1 ${hasGps ? 'text-red-400' : 'text-green-400'}`} />
                    {hasGps ? (
                      <>
                        <p className="text-xs font-bold text-red-600">偏差 127m — 超阈值(100m)</p>
                        <p className="text-[10px]">121.5067°E, 31.2565°N</p>
                      </>
                    ) : (
                      <>
                        <p className="text-xs font-bold text-green-600">GPS正常 — 偏差 32m</p>
                        <p className="text-[10px]">121.5067°E, 31.2565°N</p>
                      </>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className={`${hasGps ? 'bg-red-50 border-red-100' : 'bg-green-50 border-green-100'} rounded-lg p-3 border`}>
                    <p className={`font-bold ${hasGps ? 'text-red-700' : 'text-green-700'}`}>GPS偏差: {hasGps ? '127m' : '32m'}</p>
                    <p className={hasGps ? 'text-red-600' : 'text-green-600'}>{hasGps ? '超出100m阈值 → REVIEW' : '在正常范围内'}</p>
                  </div>
                  <div className="bg-gray-50 rounded-lg p-3">
                    <p className="font-bold text-gray-700">到达时间: 14:02:11</p>
                    <p className="text-gray-500">服务地址: 浦东新区康复中心</p>
                  </div>
                </div>
              </div>

              {/* Photos */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Camera className="w-3.5 h-3.5" /> 照片证据
                </h4>
                <div className="grid grid-cols-4 gap-2">
                  {['到场照片', '训练照片1', '训练照片2', '完成照片'].map((p, i) => (
                    <div key={i} className="space-y-1">
                      <div className="h-20 bg-gray-200 rounded-lg flex items-center justify-center">
                        <Camera className="w-5 h-5 text-gray-400" />
                      </div>
                      <p className="text-[10px] text-gray-500 text-center">{p}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Audio */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Mic className="w-3.5 h-3.5" /> 音频记录
                </h4>
                <div className="bg-gray-50 rounded-xl p-4 space-y-2">
                  {hasAudio ? (
                    <div className="bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
                      <p className="text-xs font-bold text-amber-700">录音缺失 — 未上传服务录音文件</p>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-gray-200 rounded-full flex items-center justify-center">
                          <Mic className="w-4 h-4 text-gray-500" />
                        </div>
                        <div className="flex-1">
                          <div className="h-2 bg-gray-200 rounded-full">
                            <div className="h-2 bg-blue-400 rounded-full w-1/3" />
                          </div>
                        </div>
                        <span className="text-xs text-gray-500">00:00 / 03:24</span>
                      </div>
                      <p className="text-xs text-gray-500">录音时长: 3分24秒</p>
                    </>
                  )}
                </div>
              </div>

              {/* SOP */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                  <CheckCircle className="w-3.5 h-3.5" /> SOP 完成记录
                </h4>
                <div className="space-y-2">
                  {sopSteps.map((s, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs">
                      <div className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${i < 4 ? 'bg-green-500' : 'bg-gray-200'}`}>
                        {i < 4 && <CheckCircle className="w-3 h-3 text-white" />}
                      </div>
                      <span className={i < 4 ? 'text-gray-700' : 'text-gray-400'}>{s}</span>
                      {i < 4 && <span className="text-[10px] text-gray-400 ml-auto">14:{String(10 + i * 12).padStart(2, '0')}:32</span>}
                    </div>
                  ))}
                </div>
              </div>

              {/* Service timeline */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">服务时间轴</h4>
                <div className="space-y-2">
                  {[
                    { time: '14:02', action: 'GPS签到', note: hasGps ? '偏差127m(超标)' : '偏差32m(正常)' },
                    { time: '14:05', action: '开始康复训练', note: '到场照片上传' },
                    { time: '14:35', action: '关节活动训练', note: 'SOP步骤3完成' },
                    { time: '15:20', action: '训练完成', note: '总时长78分钟' },
                    { time: '15:25', action: '离场', note: '签字确认' },
                  ].map((e, i) => (
                    <div key={i} className="flex items-start gap-3">
                      <span className="text-xs text-gray-400 w-10 shrink-0">{e.time}</span>
                      <div className="flex flex-col items-center">
                        <div className="w-2 h-2 rounded-full bg-blue-400 mt-1" />
                        {i < 4 && <div className="w-0.5 h-5 bg-gray-200" />}
                      </div>
                      <div>
                        <p className="text-xs font-bold text-gray-800">{e.action}</p>
                        <p className="text-[10px] text-gray-400">{e.note}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: Decision panel (40%) */}
            <div className="w-80 overflow-y-auto p-6 space-y-5">
              {/* Hit rules */}
              <div>
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">触发规则</h4>
                <div className="space-y-2">
                  {reviewCase.rules.map(rule => (
                    <div key={rule} className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${WC_RULE_COLORS[rule] || 'bg-gray-100 text-gray-600'}`}>
                        {rule}
                      </span>
                      <span className="text-xs text-gray-600">{WC_RULE_LABELS[rule] || rule}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 bg-gray-50 rounded-lg p-3">
                  <p className="text-xs text-gray-700">{reviewCase.description}</p>
                </div>
              </div>

              {/* Decision buttons */}
              <div>
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">审核决定</h4>
                <div className="space-y-2">
                  <button
                    onClick={() => setDecision('PASS')}
                    className={`w-full py-3 rounded-xl text-sm font-bold transition-all flex items-center justify-between px-4 ${decision === 'PASS' ? 'bg-green-600 text-white' : 'border-2 border-green-200 text-green-700 hover:bg-green-50'}`}
                  >
                    <span>通过 (PASS)</span>
                    <span className="text-xs opacity-70">释放结算 + KPI积分</span>
                  </button>
                  <button
                    onClick={() => setDecision('REJECT')}
                    className={`w-full py-3 rounded-xl text-sm font-bold transition-all flex items-center justify-between px-4 ${decision === 'REJECT' ? 'bg-red-600 text-white' : 'border-2 border-red-200 text-red-700 hover:bg-red-50'}`}
                  >
                    <span>驳回 (REJECT)</span>
                    <span className="text-xs opacity-70">阻断结算</span>
                  </button>
                  <button
                    onClick={() => setDecision('SUPPLEMENT')}
                    className={`w-full py-3 rounded-xl text-sm font-bold transition-all flex items-center justify-between px-4 ${decision === 'SUPPLEMENT' ? 'bg-amber-500 text-white' : 'border-2 border-amber-200 text-amber-700 hover:bg-amber-50'}`}
                  >
                    <span>申请补充证据</span>
                    <span className="text-xs opacity-70">设置截止时限</span>
                  </button>
                </div>
              </div>

              {/* REJECT reason */}
              {decision === 'REJECT' && (
                <div>
                  <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">驳回原因</h4>
                  <div className="space-y-1.5">
                    {REJECT_REASONS.map(r => (
                      <button
                        key={r}
                        onClick={() => setRejectReason(r)}
                        className={`w-full text-left px-3 py-2.5 rounded-lg text-xs border transition-all ${rejectReason === r ? 'bg-red-50 border-red-300 text-red-700 font-bold' : 'border-gray-100 text-gray-600 hover:bg-gray-50'}`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* SUPPLEMENT deadline */}
              {decision === 'SUPPLEMENT' && (
                <div>
                  <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">补充截止时限</h4>
                  <div className="flex gap-2">
                    {['12', '24', '48'].map(h => (
                      <button
                        key={h}
                        onClick={() => setSupplementDeadline(h)}
                        className={`flex-1 py-2 rounded-lg text-xs font-bold border transition-all ${supplementDeadline === h ? 'bg-amber-500 text-white border-amber-500' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}
                      >
                        {h}小时
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Frozen amount */}
              <div className="bg-gray-50 rounded-xl p-4">
                <p className="text-xs text-gray-400 mb-1">冻结金额</p>
                <p className="text-2xl font-black text-gray-900">¥{reviewCase.frozenAmount}.00</p>
                {decision === 'PASS' && <p className="text-xs text-green-600 font-bold mt-1">审核通过后将立即释放</p>}
                {decision === 'REJECT' && <p className="text-xs text-red-600 font-bold mt-1">驳回后不予结算</p>}
              </div>

              {/* Confirm button */}
              <button
                disabled={!decision || (decision === 'REJECT' && !rejectReason)}
                onClick={handleDecide}
                className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold hover:bg-blue-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
              >
                确认审核结果 <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ─── Main Component ───────────────────────────────────────────────────────────

const WcReviewPage: React.FC = () => {
  const [cases, setCases] = useState<ReviewCase[]>(REVIEW_CASES);
  const [reviewTarget, setReviewTarget] = useState<ReviewCase | null>(null);

  const handleDecide = (id: string, decision: 'PASS' | 'REJECT' | 'SUPPLEMENT', reason?: string) => {
    setCases(prev => prev.map(c =>
      c.id !== id ? c : { ...c, resolved: decision !== 'SUPPLEMENT', resolution: decision }
    ));
  };

  const pendingCount = cases.filter(c => !c.resolved).length;

  const kpis = [
    { label: '待审核', value: `${pendingCount}件`, color: 'text-amber-600', bg: 'bg-amber-50', icon: Clock },
    { label: '平均处理时长', value: '4.2小时', color: 'text-blue-600', bg: 'bg-blue-50', icon: TrendingUp },
    { label: '今日已处理', value: '8件', color: 'text-green-600', bg: 'bg-green-50', icon: CheckCircle },
  ];

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div>
        <h2 className="text-xl font-black text-gray-900">服务质控审核</h2>
        <p className="text-sm text-gray-400 mt-0.5">工伤康复REVIEW标记订单处理、证据补充申请与结算释放</p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-3 gap-4">
        {kpis.map(k => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 ${k.bg} rounded-xl flex items-center justify-center`}>
                  <Icon className={`w-5 h-5 ${k.color}`} />
                </div>
                <div>
                  <p className={`text-2xl font-black ${k.color}`}>{k.value}</p>
                  <p className="text-xs text-gray-400 mt-0.5">{k.label}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Review queue table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h3 className="text-sm font-black text-gray-900">审核队列</h3>
          <span className="text-xs text-gray-400">{pendingCount} 件待处理</span>
        </div>
        <table className="w-full">
          <thead>
            <tr className="bg-gray-50">
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider px-5 py-3 text-left">服务单号</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider px-5 py-3 text-left">职工/风险</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider px-5 py-3 text-left">执行人</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider px-5 py-3 text-left">触发规则</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider px-5 py-3 text-left">问题描述</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider px-5 py-3 text-left">影响金额</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider px-5 py-3 text-left">创建时间</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider px-5 py-3 text-left">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {cases.map(c => {
              const riskCfg = RISK_CFG[c.risk];
              return (
                <tr key={c.id} className={`hover:bg-gray-50 transition-colors ${c.resolved ? 'opacity-60' : ''}`}>
                  <td className="px-5 py-3.5">
                    <span className="font-mono text-xs text-blue-600 font-bold">{c.orderId}</span>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-bold text-gray-900">{c.worker}</span>
                      <span className="text-base">{riskCfg.dot}</span>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-sm text-gray-700">{c.therapist}</td>
                  <td className="px-5 py-3.5">
                    <div className="flex flex-wrap gap-1">
                      {c.rules.map(r => (
                        <span key={r} className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${WC_RULE_COLORS[r] || 'bg-gray-100 text-gray-600'}`}>{r}</span>
                      ))}
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="text-xs text-gray-600">{c.description}</span>
                  </td>
                  <td className="px-5 py-3.5">
                    <span className="text-sm font-black text-gray-900">¥{c.frozenAmount}.00</span>
                  </td>
                  <td className="px-5 py-3.5 text-xs text-gray-500">{c.createdAt}</td>
                  <td className="px-5 py-3.5">
                    {c.resolved ? (
                      <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${c.resolution === 'PASS' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                        已处理:{c.resolution}
                      </span>
                    ) : (
                      <button
                        onClick={() => setReviewTarget(c)}
                        className="px-3 py-1.5 bg-orange-500 text-white text-xs font-bold rounded-lg hover:bg-orange-600 flex items-center gap-1"
                      >
                        <AlertTriangle className="w-3 h-3" /> 审核
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Review modal */}
      {reviewTarget && (
        <ReviewModal
          reviewCase={reviewTarget}
          onClose={() => setReviewTarget(null)}
          onDecide={(id, decision, reason) => {
            handleDecide(id, decision, reason);
          }}
        />
      )}
    </div>
  );
};

export default WcReviewPage;
