// frontend/components/subpages/PolicyUpgradeProgressPage.tsx
import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, XCircle, Clock, TrendingUp, ShieldCheck, AlertTriangle } from 'lucide-react';
import { PersonaKey } from '../../types';
import { getUpgradeProgress, PolicyUpgradeProgress, UpgradeGateStatus } from '../../api';

interface PolicyUpgradeProgressPageProps {
  onBack: () => void;
  persona: PersonaKey;
}

const GATE_STATUS_CONFIG = {
  DONE:    { icon: CheckCircle2, iconCls: 'text-emerald-500', bg: 'bg-emerald-50 border-emerald-200', textCls: 'text-emerald-700', label: '已完成' },
  PENDING: { icon: Clock,        iconCls: 'text-amber-500',   bg: 'bg-amber-50 border-amber-200',     textCls: 'text-amber-700',   label: '待完成' },
  FAILED:  { icon: XCircle,      iconCls: 'text-red-500',     bg: 'bg-red-50 border-red-200',         textCls: 'text-red-700',     label: '未达标' },
};
const GATE_TYPE_LABEL = { HARD: '硬门控', SOFT: '软指标', EXTRA: '附加条件' };
const GATE_TYPE_CLS   = {
  HARD:  'bg-red-100 text-red-700',
  SOFT:  'bg-amber-100 text-amber-700',
  EXTRA: 'bg-green-100 text-green-700',
};

const PolicyUpgradeProgressPage: React.FC<PolicyUpgradeProgressPageProps> = ({ onBack, persona }) => {
  const [progress, setProgress] = useState<PolicyUpgradeProgress | null>(null);
  const [loading, setLoading]   = useState(true);

  useEffect(() => {
    setLoading(true);
    getUpgradeProgress(persona).then(data => {
      setProgress(data);
      setLoading(false);
    });
  }, [persona]);

  const doneCount  = progress?.gates.filter(g => g.status === 'DONE').length ?? 0;
  const totalCount = progress?.gates.length ?? 0;
  const pct        = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  return (
    <div className="flex flex-col h-full bg-gray-50">
      {/* Navbar */}
      <div className="bg-white border-b border-gray-100 px-4 py-3 flex items-center gap-3 shrink-0">
        <button onClick={onBack} className="text-gray-400 hover:text-gray-700 transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1">
          <h1 className="text-sm font-black text-gray-900">续保升级达标进度</h1>
          {progress && (
            <p className="text-[10px] text-gray-400 mt-0.5">{progress.productName}</p>
          )}
        </div>
        <TrendingUp className="w-4 h-4 text-indigo-400" />
      </div>

      {loading && (
        <div className="flex-1 flex items-center justify-center text-gray-400 text-sm">加载中…</div>
      )}

      {!loading && !progress && (
        <div className="flex-1 flex flex-col items-center justify-center text-gray-400 px-6 text-center">
          <ShieldCheck className="w-12 h-12 mb-3 opacity-20" />
          <p className="text-sm font-semibold">保障升级建议正在接入中</p>
          <p className="text-xs mt-1 leading-relaxed">当前试点已隐藏模拟升级进度，待后端真实推荐与续保规则接入后开放。</p>
        </div>
      )}

      {!loading && progress && (
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
          {/* Verdict banner */}
          <div className={`rounded-2xl p-4 border ${progress.isEligible ? 'bg-emerald-50 border-emerald-200' : 'bg-amber-50 border-amber-200'}`}>
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${progress.isEligible ? 'bg-emerald-100' : 'bg-amber-100'}`}>
                {progress.isEligible
                  ? <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  : <AlertTriangle className="w-5 h-5 text-amber-600" />
                }
              </div>
              <div className="flex-1">
                <p className={`text-sm font-black ${progress.isEligible ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {progress.isEligible ? '当前已达标 — 续保可升级' : '当前未达标 — 仍有时间努力'}
                </p>
                <p className="text-xs text-gray-500 mt-0.5">
                  升级目标：{progress.targetProductName}
                </p>
              </div>
            </div>
          </div>

          {/* Progress bar */}
          <div className="bg-white rounded-2xl border border-gray-100 p-4 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-bold text-gray-700">总体完成度</p>
              <p className="text-xs font-black text-indigo-600">{doneCount}/{totalCount} 项</p>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-2">
              <div
                className="h-2 rounded-full bg-indigo-500 transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="text-[10px] text-gray-400 mt-2">
              保单到期：{progress.policyEndDate}（还有 <span className={progress.daysUntilExpiry <= 15 ? 'text-red-500 font-bold' : progress.daysUntilExpiry <= 30 ? 'text-amber-500 font-bold' : ''}>{progress.daysUntilExpiry} 天</span>）
            </p>
          </div>

          {/* Gate list */}
          <div className="space-y-2.5">
            <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">达标条件明细</p>
            {progress.gates.map((gate, idx) => {
              const sc = GATE_STATUS_CONFIG[gate.status];
              const Icon = sc.icon;
              return (
                <div key={idx} className={`rounded-2xl border p-4 ${sc.bg}`}>
                  <div className="flex items-start gap-3">
                    <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${sc.iconCls}`} />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span className="text-sm font-bold text-gray-800">{gate.label}</span>
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${GATE_TYPE_CLS[gate.gateType]}`}>
                          {GATE_TYPE_LABEL[gate.gateType]}
                        </span>
                      </div>
                      <p className={`text-xs font-semibold ${sc.textCls}`}>{gate.detail}</p>
                    </div>
                    <span className={`text-[10px] font-bold ${sc.textCls} shrink-0`}>{sc.label}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Note */}
          <div className="bg-gray-100 rounded-xl p-3 text-[10px] text-gray-500 leading-relaxed">
            达标进度每日自动更新。所有门控条件均达标后，保单到期前30天系统自动推送续保升级通知。
            步数打卡和运动记录属于阶段激励，不计入本项达标条件。
          </div>
        </div>
      )}
    </div>
  );
};

export default PolicyUpgradeProgressPage;
