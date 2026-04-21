import React, { useEffect, useState } from 'react';
import { getMembers, getHgiIndex, Member, HgiIndexRecord } from '../api';
import { TrendingUp, TrendingDown, Minus, User, Shield, AlertCircle } from 'lucide-react';

const HGI_LEVEL_COLOR: Record<string, string> = {
  A: 'text-emerald-600',
  B: 'text-blue-600',
  C: 'text-amber-600',
  D: 'text-red-600',
};

const HGI_LEVEL_BG: Record<string, string> = {
  A: 'bg-emerald-50',
  B: 'bg-blue-50',
  C: 'bg-amber-50',
  D: 'bg-red-50',
};

const CONTRACT_STYLE: Record<string, { bg: string; text: string; label: string }> = {
  ACTIVE:     { bg: 'bg-emerald-50', text: 'text-emerald-700', label: '有效签约' },
  PENDING:    { bg: 'bg-amber-50',   text: 'text-amber-700',   label: '待签约'   },
  SUSPENDED:  { bg: 'bg-gray-100',   text: 'text-gray-600',    label: '暂停'     },
  TERMINATED: { bg: 'bg-red-50',     text: 'text-red-600',     label: '终止'     },
  EXPIRED:    { bg: 'bg-gray-100',   text: 'text-gray-500',    label: '已过期'   },
};

const TAG_STYLE: Record<string, string> = {
  HTN: 'bg-blue-50 text-blue-600',
  DM:  'bg-purple-50 text-purple-600',
};

interface ScoreBarProps {
  label: string;
  score: number;
  color: string;
  bgColor: string;
}

const ScoreBar: React.FC<ScoreBarProps> = ({ label, score, color, bgColor }) => (
  <div>
    <div className="flex items-center justify-between mb-1">
      <span className="text-xs text-gray-500">{label}</span>
      <span className={`text-sm font-black ${color}`}>{score}</span>
    </div>
    <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
      <div
        className={`h-full rounded-full ${bgColor} transition-all`}
        style={{ width: `${Math.min(score, 100)}%` }}
      />
    </div>
  </div>
);

const MOCK_CARE_GAPS = [
  { label: 'HbA1c检测（糖尿病）', note: '逾期14天', status: 'OVERDUE' },
  { label: '血压随访（高血压）',   note: '本月应完成', status: 'DUE'     },
  { label: '眼底检查',             note: '本季度',     status: 'DUE'     },
];

const GAP_STATUS_STYLE: Record<string, { bg: string; text: string; label: string }> = {
  OVERDUE: { bg: 'bg-red-50',   text: 'text-red-600',   label: '逾期' },
  DUE:     { bg: 'bg-amber-50', text: 'text-amber-600', label: '应做' },
  CLOSED:  { bg: 'bg-emerald-50', text: 'text-emerald-600', label: '完成' },
};

const MemberProfile: React.FC = () => {
  const [member, setMember] = useState<Member | null>(null);
  const [hgi, setHgi] = useState<HgiIndexRecord | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([getMembers(), getHgiIndex()])
      .then(([members, hgiList]) => {
        setMember(members[0] ?? null);
        setHgi(hgiList[0] ?? null);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <div className="flex items-center justify-center h-40 text-sm text-gray-300">加载中...</div>;
  }

  if (!member || !hgi) {
    return <div className="p-6 text-gray-400 text-sm">暂无数据</div>;
  }

  const levelColor = HGI_LEVEL_COLOR[hgi.hgiLevel] ?? 'text-gray-600';
  const levelBg    = HGI_LEVEL_BG[hgi.hgiLevel] ?? 'bg-gray-50';
  const contractStyle = CONTRACT_STYLE[member.contractStatus] ?? { bg: 'bg-gray-100', text: 'text-gray-500', label: member.contractStatus };

  const TrendIcon =
    hgi.trend === 'UP'   ? TrendingUp   :
    hgi.trend === 'DOWN' ? TrendingDown : Minus;

  const trendColor =
    hgi.trend === 'UP'   ? 'text-emerald-500' :
    hgi.trend === 'DOWN' ? 'text-red-500'      : 'text-gray-400';

  // Avatar initials
  const initials = member.name.slice(0, 1);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div>
        <h1 className="text-lg font-black text-gray-900 flex items-center gap-2">
          <User className="w-5 h-5 text-blue-500" /> 参保人档案
        </h1>
        <p className="text-xs text-gray-400 mt-0.5">健康档案 · HGI指数 · Care Gap · 保险保障</p>
      </div>

      {/* Card 1 - 基础信息 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
        <h2 className="text-xs font-black text-gray-400 uppercase tracking-wider mb-4">基础信息</h2>
        <div className="flex items-start gap-4">
          {/* Avatar */}
          <div className="w-14 h-14 rounded-full bg-gradient-to-br from-blue-400 to-indigo-500 flex items-center justify-center text-white text-xl font-black flex-shrink-0">
            {initials}
          </div>
          {/* Name block */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xl font-black text-gray-900">{member.name}</span>
              <span className="text-sm text-gray-500">{member.gender} · {member.age}岁</span>
            </div>
            <div className="flex items-center gap-3 mt-1 text-xs text-gray-400">
              <span>身份证: {member.idMasked}</span>
              <span>手机: {member.phoneMasked}</span>
            </div>
            <div className="mt-1">
              <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-lg">{member.insuranceType}</span>
            </div>
          </div>
        </div>

        {/* 2x2 detail grid */}
        <div className="grid grid-cols-2 gap-3 mt-4">
          <div className="bg-gray-50 rounded-xl p-3">
            <p className="text-[11px] text-gray-400 mb-0.5">签约状态</p>
            <span className={`text-xs font-black px-2 py-0.5 rounded-lg ${contractStyle.bg} ${contractStyle.text}`}>
              {contractStyle.label}
            </span>
          </div>
          <div className="bg-gray-50 rounded-xl p-3">
            <p className="text-[11px] text-gray-400 mb-0.5">最近服务日期</p>
            <p className="text-xs font-bold text-gray-700">{member.lastServiceDate ?? '暂无'}</p>
          </div>
          <div className="bg-gray-50 rounded-xl p-3">
            <p className="text-[11px] text-gray-400 mb-0.5">家庭单元</p>
            <p className="text-xs font-bold text-gray-700">{member.familyUnitId}</p>
          </div>
          <div className="bg-gray-50 rounded-xl p-3">
            <p className="text-[11px] text-gray-400 mb-0.5">慢病标签</p>
            <div className="flex flex-wrap gap-1 mt-0.5">
              {member.chronicTags.length === 0 ? (
                <span className="text-xs text-gray-300">无</span>
              ) : member.chronicTags.map(tag => (
                <span key={tag} className={`text-[11px] font-bold px-1.5 py-0.5 rounded-md ${TAG_STYLE[tag] ?? 'bg-gray-100 text-gray-600'}`}>
                  {tag}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Card 2 - HGI 指数 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
        <h2 className="text-xs font-black text-gray-400 uppercase tracking-wider mb-4">HGI 指数</h2>
        <div className="grid grid-cols-3 gap-6">
          {/* Total score */}
          <div className="flex flex-col items-center justify-center">
            <div className={`text-4xl font-black ${levelColor}`}>{hgi.hgiScore}</div>
            <div className={`text-xs font-black mt-1 px-2.5 py-0.5 rounded-xl ${levelBg} ${levelColor}`}>
              {hgi.hgiLevel}级
            </div>
            <div className={`flex items-center gap-1 mt-2 ${trendColor}`}>
              <TrendIcon className="w-4 h-4" />
              <span className="text-xs font-bold">
                {hgi.trend === 'UP' ? '上升' : hgi.trend === 'DOWN' ? '下降' : '持平'}
              </span>
            </div>
            <p className="text-[11px] text-gray-300 mt-1">更新: {hgi.lastUpdated}</p>
          </div>

          {/* Dimension scores */}
          <div className="col-span-2 flex flex-col gap-4 justify-center">
            <ScoreBar
              label="H分（健康维度）"
              score={hgi.hScoreHealth}
              color="text-emerald-600"
              bgColor="bg-emerald-400"
            />
            <ScoreBar
              label="G分（参与度）"
              score={hgi.gScoreEngagement}
              color="text-blue-600"
              bgColor="bg-blue-400"
            />
            <ScoreBar
              label="I分（保险保障）"
              score={hgi.iScoreInsurance}
              color="text-purple-600"
              bgColor="bg-purple-400"
            />
          </div>
        </div>
      </div>

      {/* Card 3 - Care Gap 面板 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
        <h2 className="text-xs font-black text-gray-400 uppercase tracking-wider mb-4 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-amber-400" /> Care Gap 面板
        </h2>
        <div className="space-y-2">
          {MOCK_CARE_GAPS.map((gap, i) => {
            const gs = GAP_STATUS_STYLE[gap.status];
            return (
              <div key={i} className="flex items-center justify-between py-2.5 px-3 bg-gray-50 rounded-xl">
                <div>
                  <span className="text-sm font-bold text-gray-800">{gap.label}</span>
                  <span className="text-xs text-gray-400 ml-2">· {gap.note}</span>
                </div>
                <span className={`text-xs font-black px-2 py-0.5 rounded-lg ${gs.bg} ${gs.text}`}>
                  {gs.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Card 4 - 保险保障分析 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
        <h2 className="text-xs font-black text-gray-400 uppercase tracking-wider mb-4 flex items-center gap-2">
          <Shield className="w-4 h-4 text-blue-400" /> 保险保障分析
        </h2>
        <div className="space-y-3">
          <div>
            <p className="text-xs font-bold text-gray-500 mb-2">当前保障产品</p>
            <div className="flex flex-wrap gap-2">
              {['城镇职工医保'].map(p => (
                <span key={p} className="text-xs bg-blue-50 text-blue-700 font-bold px-2.5 py-1 rounded-xl">
                  {p}
                </span>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs font-bold text-gray-500 mb-2">保障缺口</p>
            <div className="flex flex-wrap gap-2">
              {['护理险', '重疾险'].map(g => (
                <span key={g} className="text-xs bg-red-50 text-red-600 font-bold px-2.5 py-1 rounded-xl border border-red-100">
                  ⚠ {g}
                </span>
              ))}
            </div>
          </div>
          <div className="bg-amber-50 rounded-xl p-3 mt-2">
            <p className="text-xs text-amber-700 font-bold">建议</p>
            <p className="text-xs text-amber-600 mt-0.5">重点推荐护理险，DM+HTN并发风险高，建议尽快补充保障。</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MemberProfile;
