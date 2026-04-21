import React, { useState, useEffect, useRef } from 'react';
import {
  BarChart2, TrendingUp, TrendingDown, Users, Target, CheckCircle, XCircle,
  Download, X, Info, Star, ChevronRight, AlertCircle,
} from 'lucide-react';
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis,
  ResponsiveContainer, Tooltip,
} from 'recharts';
import { getMedKpi, type KpiTeamStat } from '../api';

// ── Period ────────────────────────────────────────────────────────────────────

type Period = '本月' | '上月' | '本季度';

const PERIOD_LABELS: Record<Period, string> = {
  本月: '2026年3月',
  上月: '2026年2月',
  本季度: '2026年Q1',
};

// ── KPI Definitions ────────────────────────────────────────────────────────────

interface KpiDef {
  key: keyof KpiTeamStat;
  name: string;
  target: number;
  formula: string;   // 口径说明
  numerator: number; // mock absolute numerator
  denominator: number; // mock absolute denominator
  mockFailed: FailedResident[];
}

interface FailedResident {
  name: string;
  team: string;
  current: string;
  target: string;
  gap: string;
}

const KPI_DEFS: KpiDef[] = [
  {
    key: 'effectiveContractRate',
    name: '有效签约率',
    target: 85,
    formula: '有效签约率 = 生效中合约数 / 签约总数 × 100%',
    numerator: 1243,
    denominator: 1462,
    mockFailed: [
      { name: '张国强', team: '控江路家医团队', current: '78%', target: '85%', gap: '-7%' },
      { name: '刘明华', team: '大桥街道家医团队', current: '75%', target: '85%', gap: '-10%' },
      { name: '赵美华', team: '临平社区家医团队', current: '71%', target: '85%', gap: '-14%' },
      { name: '孙建平', team: '控江路家医团队', current: '80%', target: '85%', gap: '-5%' },
      { name: '周雪梅', team: '大桥街道家医团队', current: '76%', target: '85%', gap: '-9%' },
    ],
  },
  {
    key: 'followupCoverageRate',
    name: '随访覆盖率',
    target: 80,
    formula: '随访覆盖率 = 30天内完成随访的签约居民 / 总签约居民 × 100%',
    numerator: 980,
    denominator: 1200,
    mockFailed: [
      { name: '李建国', team: '和平里家医团队', current: '71%', target: '80%', gap: '-9%' },
      { name: '陈大明', team: '控江路家医团队', current: '65%', target: '80%', gap: '-15%' },
      { name: '王立强', team: '大桥街道家医团队', current: '74%', target: '80%', gap: '-6%' },
      { name: '吴淑芬', team: '临平社区家医团队', current: '68%', target: '80%', gap: '-12%' },
      { name: '郑鑫磊', team: '和平里家医团队', current: '77%', target: '80%', gap: '-3%' },
    ],
  },
  {
    key: 'careGapCloseRate',
    name: 'Care Gap关闭率',
    target: 70,
    formula: 'Care Gap关闭率 = 本月关闭Gap数 / 应做Gap数 × 100%',
    numerator: 420,
    denominator: 580,
    mockFailed: [
      { name: '黄美华', team: '控江路家医团队', current: '58%', target: '70%', gap: '-12%' },
      { name: '张国强', team: '控江路家医团队', current: '52%', target: '70%', gap: '-18%' },
      { name: '刘明华', team: '大桥街道家医团队', current: '61%', target: '70%', gap: '-9%' },
      { name: '孙雅云', team: '临平社区家医团队', current: '63%', target: '70%', gap: '-7%' },
      { name: '周建平', team: '和平里家医团队', current: '66%', target: '70%', gap: '-4%' },
    ],
  },
  {
    key: 'htnControlRate',
    name: '高血压达标率',
    target: 65,
    formula: '高血压达标率 = 收缩压<140且舒张压<90的HTN患者 / 全部HTN患者 × 100%',
    numerator: 310,
    denominator: 450,
    mockFailed: [
      { name: '李建国', team: '和平里家医团队', current: '158/96', target: '<140/90', gap: 'SBP+18' },
      { name: '张国强', team: '控江路家医团队', current: '172/102', target: '<140/90', gap: 'SBP+32' },
      { name: '刘明华', team: '大桥街道家医团队', current: '165/98', target: '<140/90', gap: 'SBP+25' },
      { name: '王大力', team: '临平社区家医团队', current: '148/88', target: '<140/90', gap: 'SBP+8' },
      { name: '陈海涛', team: '控江路家医团队', current: '155/92', target: '<140/90', gap: 'SBP+15' },
    ],
  },
  {
    key: 'dmControlRate',
    name: '糖尿病达标率',
    target: 60,
    formula: '糖尿病达标率 = HbA1c<7%的DM患者 / 全部DM患者 × 100%',
    numerator: 180,
    denominator: 290,
    mockFailed: [
      { name: '李建国', team: '和平里家医团队', current: 'HbA1c 8.2%', target: '<7%', gap: '+1.2%' },
      { name: '张国强', team: '控江路家医团队', current: 'HbA1c 9.5%', target: '<7%', gap: '+2.5%' },
      { name: '周建平', team: '和平里家医团队', current: 'HbA1c 7.8%', target: '<7%', gap: '+0.8%' },
      { name: '林小燕', team: '大桥街道家医团队', current: 'HbA1c 8.6%', target: '<7%', gap: '+1.6%' },
      { name: '吴志远', team: '临平社区家医团队', current: 'HbA1c 7.3%', target: '<7%', gap: '+0.3%' },
    ],
  },
  {
    key: 'referralCloseRate',
    name: '转诊闭环率',
    target: 85,
    formula: '转诊闭环率 = 已回转或关闭的转诊工单 / 全部转诊工单 × 100%',
    numerator: 95,
    denominator: 112,
    mockFailed: [
      { name: '赵美丽', team: '控江路家医团队', current: '73%', target: '85%', gap: '-12%' },
      { name: '刘明华', team: '大桥街道家医团队', current: '78%', target: '85%', gap: '-7%' },
      { name: '孙大磊', team: '和平里家医团队', current: '80%', target: '85%', gap: '-5%' },
      { name: '钱小云', team: '临平社区家医团队', current: '76%', target: '85%', gap: '-9%' },
      { name: '陈建军', team: '控江路家医团队', current: '71%', target: '85%', gap: '-14%' },
    ],
  },
];

// ── Satisfaction breakdown ─────────────────────────────────────────────────────

interface SatisfactionDim {
  label: string;
  score: number;
}

const SATISFACTION_DIMS: SatisfactionDim[] = [
  { label: '服务态度', score: 4.8 },
  { label: '专业水平', score: 4.6 },
  { label: '响应速度', score: 4.5 },
];

// ── Toast ─────────────────────────────────────────────────────────────────────

interface ToastItem {
  id: number;
  msg: string;
  color: 'green' | 'blue';
}

let toastSeq = 0;

// ── Metric info panel (三件套) ─────────────────────────────────────────────────

interface MetricPanelState {
  def: KpiDef;
  anchorY: number;
}

// ── Drill Drawer ──────────────────────────────────────────────────────────────

interface DrillDrawerProps {
  def: KpiDef;
  onClose: () => void;
  onToast: (msg: string, color?: 'green' | 'blue') => void;
}

const DrillDrawer: React.FC<DrillDrawerProps> = ({ def, onClose, onToast }) => {
  const [toasted, setToasted] = useState(false);

  const handleBatch = () => {
    if (toasted) return;
    setToasted(true);
    onToast('批量随访工单已生成，已分配至责任医生', 'green');
  };

  return (
    <div className="fixed inset-0 z-[60] flex">
      <div className="flex-1 bg-black/30" onClick={onClose} />
      <div className="w-[520px] bg-white flex flex-col shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div>
            <p className="font-black text-gray-900 text-sm">{def.name} 未达标清单</p>
            <p className="text-xs text-gray-400 mt-0.5">共 {def.mockFailed.length} 人未达标</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 transition">
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>

        {/* Formula reminder */}
        <div className="mx-5 mt-3 mb-1 px-3 py-2 bg-blue-50 rounded-lg border border-blue-100">
          <p className="text-xs text-blue-700 font-semibold">{def.formula}</p>
          <p className="text-xs text-blue-500 mt-0.5">
            分子: {def.numerator.toLocaleString()} &nbsp;|&nbsp; 分母: {def.denominator.toLocaleString()}
          </p>
        </div>

        {/* Table */}
        <div className="flex-1 overflow-y-auto px-5 mt-2">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-gray-400 border-b border-gray-100">
                <th className="text-left pb-2 font-semibold">居民姓名</th>
                <th className="text-left pb-2 font-semibold">团队</th>
                <th className="text-center pb-2 font-semibold">当前值</th>
                <th className="text-center pb-2 font-semibold">目标值</th>
                <th className="text-center pb-2 font-semibold">Gap</th>
              </tr>
            </thead>
            <tbody>
              {def.mockFailed.map((r, i) => (
                <tr key={i} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50/60'}>
                  <td className="py-2.5 pr-2">
                    <p className="font-semibold text-gray-800">{r.name}</p>
                  </td>
                  <td className="py-2.5 pr-2 text-gray-500">{r.team}</td>
                  <td className="py-2.5 text-center font-bold text-red-500">{r.current}</td>
                  <td className="py-2.5 text-center text-gray-500">{r.target}</td>
                  <td className="py-2.5 text-center">
                    <span className="inline-block bg-red-100 text-red-600 rounded px-1.5 py-0.5 font-bold">
                      {r.gap}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-gray-100 flex justify-end">
          {toasted ? (
            <div className="flex items-center gap-1.5 text-sm text-emerald-600 font-bold">
              <CheckCircle className="w-4 h-4" /> 工单已生成
            </div>
          ) : (
            <button
              onClick={handleBatch}
              className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white text-xs font-bold rounded-lg hover:bg-blue-700 transition">
              批量生成随访工单
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// ── Info Popup (三件套) ───────────────────────────────────────────────────────

interface InfoPopupProps {
  def: KpiDef;
  rate: number;
  onOpenDrill: () => void;
  onClose: () => void;
}

const InfoPopup: React.FC<InfoPopupProps> = ({ def, rate, onOpenDrill, onClose }) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onClose]);

  const achieved = rate >= def.target;

  return (
    <div
      ref={ref}
      className="absolute z-30 left-0 top-6 w-72 bg-white border border-gray-200 rounded-xl shadow-2xl p-4"
    >
      {/* Close */}
      <button
        onClick={onClose}
        className="absolute top-2 right-2 p-1 rounded hover:bg-gray-100 transition">
        <X className="w-3.5 h-3.5 text-gray-400" />
      </button>

      {/* 口径说明 */}
      <p className="text-xs font-black text-gray-700 mb-1">口径说明</p>
      <p className="text-xs text-gray-600 leading-relaxed mb-3">{def.formula}</p>

      {/* 分子/分母 */}
      <div className="flex items-center gap-3 mb-3">
        <div className="flex-1 bg-blue-50 rounded-lg p-2 text-center">
          <p className="text-xs text-blue-400 mb-0.5">分子</p>
          <p className="text-sm font-black text-blue-600">{def.numerator.toLocaleString()}</p>
        </div>
        <div className="text-gray-300 font-bold">/</div>
        <div className="flex-1 bg-gray-50 rounded-lg p-2 text-center">
          <p className="text-xs text-gray-400 mb-0.5">分母</p>
          <p className="text-sm font-black text-gray-700">{def.denominator.toLocaleString()}</p>
        </div>
        <div className="text-gray-300 font-bold">=</div>
        <div className={`flex-1 rounded-lg p-2 text-center ${achieved ? 'bg-emerald-50' : 'bg-red-50'}`}>
          <p className={`text-xs mb-0.5 ${achieved ? 'text-emerald-400' : 'text-red-400'}`}>当前值</p>
          <p className={`text-sm font-black ${achieved ? 'text-emerald-600' : 'text-red-500'}`}>
            {rate}%
          </p>
        </div>
      </div>

      {/* 未达标入口 */}
      <button
        onClick={() => { onClose(); onOpenDrill(); }}
        className="w-full flex items-center justify-between px-3 py-2 bg-gray-50 hover:bg-blue-50 border border-gray-200 hover:border-blue-300 rounded-lg text-xs font-bold text-gray-700 hover:text-blue-600 transition">
        <span>查看未达标名单 ({def.mockFailed.length}人)</span>
        <ChevronRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

// ── KPI Row Card ──────────────────────────────────────────────────────────────

interface KpiRowProps {
  def: KpiDef;
  rate: number;
  compareRate?: number;
  compareTeamName?: string;
}

const KpiRow: React.FC<KpiRowProps> = ({ def, rate, compareRate, compareTeamName }) => {
  const [showInfo, setShowInfo] = useState(false);
  const [showDrill, setShowDrill] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const achieved = rate >= def.target;
  const pct = Math.min(100, (rate / def.target) * 100);

  const addToast = (msg: string, color: 'green' | 'blue' = 'green') => {
    const id = ++toastSeq;
    setToasts(prev => [...prev, { id, msg, color }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3000);
  };

  const aWins = compareRate === undefined ? null : rate >= compareRate;

  return (
    <div className="bg-white rounded-xl border border-gray-100 px-4 py-3 hover:shadow-sm transition-shadow">
      {/* Toasts local */}
      {toasts.map(t => (
        <div key={t.id} className={`fixed top-4 right-4 z-[100] text-white text-sm px-4 py-2.5 rounded-xl shadow-xl font-semibold flex items-center gap-2 ${t.color === 'green' ? 'bg-emerald-600' : 'bg-blue-600'}`}>
          <CheckCircle className="w-4 h-4" /> {t.msg}
        </div>
      ))}

      <div className="flex items-center gap-3">
        {/* Name + info */}
        <div className="w-32 flex-shrink-0 flex items-center gap-1.5 relative">
          <span className="text-xs font-black text-gray-700">{def.name}</span>
          <button
            onClick={() => setShowInfo(v => !v)}
            className="text-gray-300 hover:text-blue-500 transition flex-shrink-0">
            <Info className="w-3.5 h-3.5" />
          </button>
          {showInfo && (
            <InfoPopup
              def={def}
              rate={rate}
              onOpenDrill={() => setShowDrill(true)}
              onClose={() => setShowInfo(false)}
            />
          )}
        </div>

        {/* Progress bar area */}
        <div className="flex-1 flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <div className="flex-1 bg-gray-100 rounded-full h-2">
              <div
                className={`h-2 rounded-full transition-all duration-500 ${achieved ? 'bg-emerald-500' : 'bg-red-400'}`}
                style={{ width: `${pct}%` }}
              />
            </div>
            {/* Compare bar if in compare mode */}
            {compareRate !== undefined && (
              <div className="w-16 bg-gray-100 rounded-full h-2">
                <div
                  className={`h-2 rounded-full transition-all duration-500 ${compareRate >= def.target ? 'bg-rose-400' : 'bg-rose-300'}`}
                  style={{ width: `${Math.min(100, (compareRate / def.target) * 100)}%` }}
                />
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs text-gray-400">
            <span>目标 {def.target}%</span>
            {compareRate !== undefined && compareTeamName && (
              <span className="text-gray-300">| 对比队 {compareRate}%</span>
            )}
          </div>
        </div>

        {/* Values */}
        <div className="flex items-center gap-3 flex-shrink-0">
          {/* Compare winner/loser tag */}
          {aWins !== null && (
            <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${aWins ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-500'}`}>
              {aWins ? '领先' : '落后'}
            </span>
          )}
          <div className="text-right">
            <span className={`text-base font-black ${achieved ? 'text-emerald-600' : 'text-red-500'}`}>
              {rate}%
            </span>
            {achieved
              ? <CheckCircle className="inline w-3.5 h-3.5 ml-0.5 text-emerald-500" />
              : <XCircle className="inline w-3.5 h-3.5 ml-0.5 text-red-400" />
            }
          </div>
          <button
            onClick={() => setShowDrill(true)}
            className="text-xs text-blue-500 hover:text-blue-700 font-semibold border border-blue-200 hover:border-blue-400 px-2 py-1 rounded-lg transition">
            查看未达标名单
          </button>
        </div>
      </div>

      {showDrill && (
        <DrillDrawer
          def={def}
          onClose={() => setShowDrill(false)}
          onToast={addToast}
        />
      )}
    </div>
  );
};

// ── Satisfaction section ───────────────────────────────────────────────────────

interface SatisfactionCardProps {
  score: number;
}

const SatisfactionCard: React.FC<SatisfactionCardProps> = ({ score }) => (
  <div className="bg-white rounded-xl border border-gray-100 p-4">
    <div className="flex items-center gap-2 mb-3">
      <TrendingUp className="w-4 h-4 text-amber-400" />
      <span className="text-sm font-black text-gray-700">满意度评分</span>
    </div>
    <div className="flex items-end gap-4">
      <div>
        <span className="text-4xl font-black text-amber-500">{score}</span>
        <span className="text-lg text-amber-400 ml-1">/ 5</span>
      </div>
      <div className="flex gap-1 mb-1">
        {[1, 2, 3, 4, 5].map(n => (
          <Star
            key={n}
            className={`w-4 h-4 ${n <= Math.round(score) ? 'text-amber-400 fill-amber-400' : 'text-gray-200'}`}
          />
        ))}
      </div>
    </div>
    <div className="mt-3 space-y-1.5">
      {SATISFACTION_DIMS.map(dim => (
        <div key={dim.label} className="flex items-center gap-3 text-xs">
          <span className="w-16 text-gray-500">{dim.label}</span>
          <div className="flex-1 bg-gray-100 rounded-full h-1.5">
            <div
              className="bg-amber-400 h-1.5 rounded-full transition-all"
              style={{ width: `${(dim.score / 5) * 100}%` }}
            />
          </div>
          <div className="flex items-center gap-0.5 w-10 flex-shrink-0">
            <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
            <span className="font-bold text-amber-600">{dim.score}</span>
          </div>
        </div>
      ))}
    </div>
  </div>
);

// ── Compare Panel ─────────────────────────────────────────────────────────────

interface ComparePanelProps {
  teamA: KpiTeamStat;
  teamB: KpiTeamStat;
  period: Period;
}

const ComparePanel: React.FC<ComparePanelProps> = ({ teamA, teamB, period }) => {
  const radarData = KPI_DEFS.map(def => ({
    metric: def.name.length > 5 ? def.name.slice(0, 5) + '…' : def.name,
    A: teamA[def.key] as number,
    B: teamB[def.key] as number,
    fullMark: 100,
  }));

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-gray-100 p-4">
        <p className="text-xs font-black text-gray-600 mb-1">
          雷达对比 · {PERIOD_LABELS[period]}
        </p>
        <div className="flex items-center gap-4 text-xs mb-2">
          <span className="flex items-center gap-1">
            <span className="w-3 h-1.5 bg-blue-500 rounded inline-block" />
            {teamA.teamName}
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-1.5 bg-rose-400 rounded inline-block" />
            {teamB.teamName}
          </span>
        </div>
        <ResponsiveContainer width="100%" height={220}>
          <RadarChart data={radarData}>
            <PolarGrid stroke="#f0f0f0" />
            <PolarAngleAxis dataKey="metric" tick={{ fontSize: 10, fill: '#9ca3af' }} />
            <Radar dataKey="A" name={teamA.teamName} stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.2} />
            <Radar dataKey="B" name={teamB.teamName} stroke="#f43f5e" fill="#f43f5e" fillOpacity={0.15} />
            <Tooltip
              contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e5e7eb' }}
              formatter={(v: number) => [`${v}%`, '']}
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>

      <div className="space-y-2">
        {KPI_DEFS.map(def => {
          const rA = teamA[def.key] as number;
          const rB = teamB[def.key] as number;
          return (
            <KpiRow
              key={def.key}
              def={def}
              rate={rA}
              compareRate={rB}
              compareTeamName={teamB.teamName}
            />
          );
        })}
      </div>
    </div>
  );
};

// ── Main ──────────────────────────────────────────────────────────────────────

const MedKPI: React.FC = () => {
  const [kpiData, setKpiData] = useState<KpiTeamStat[]>([]);
  const [loading, setLoading] = useState(true);

  const [period, setPeriod] = useState<Period>('本月');
  const [selectedTeamId, setSelectedTeamId] = useState<string>('');
  const [compareMode, setCompareMode] = useState(false);
  const [compareTeamBId, setCompareTeamBId] = useState<string>('');

  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const addToast = (msg: string, color: 'green' | 'blue' = 'green') => {
    const id = ++toastSeq;
    setToasts(prev => [...prev, { id, msg, color }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3000);
  };

  useEffect(() => {
    getMedKpi().then(data => {
      setKpiData(data);
      if (data.length > 0) setSelectedTeamId(data[0].teamId);
      if (data.length > 1) setCompareTeamBId(data[1].teamId);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  const selectedTeam = kpiData.find(t => t.teamId === selectedTeamId) ?? kpiData[0];
  const compareTeamB = kpiData.find(t => t.teamId === compareTeamBId) ?? kpiData[1];

  const achievedCount = selectedTeam
    ? KPI_DEFS.filter(def => (selectedTeam[def.key] as number) >= def.target).length
    : 0;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-400 text-sm">
        <AlertCircle className="w-4 h-4 mr-2" /> 加载中...
      </div>
    );
  }

  return (
    <div className="space-y-5 relative">
      {/* Global toasts */}
      {toasts.map(t => (
        <div key={t.id} className={`fixed top-4 right-4 z-[100] text-white text-sm px-4 py-2.5 rounded-xl shadow-xl font-semibold flex items-center gap-2 ${t.color === 'green' ? 'bg-emerald-600' : 'bg-blue-600'}`}>
          <CheckCircle className="w-4 h-4" /> {t.msg}
        </div>
      ))}

      {/* ── Page Header ── */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-black text-gray-900 flex items-center gap-2">
            <BarChart2 className="w-5 h-5 text-purple-500" />
            KPI 绩效
          </h1>
          <p className="text-xs text-gray-400 mt-0.5">
            团队绩效指标 · 口径三件套 · 未达标下钻 · {PERIOD_LABELS[period]}
          </p>
        </div>
        <button
          onClick={() => addToast('报告导出中，请稍候', 'blue')}
          className="flex items-center gap-1.5 px-3 py-2 border border-gray-200 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-50 transition">
          <Download className="w-3.5 h-3.5" />
          导出报告
        </button>
      </div>

      {/* ── Control Bar ── */}
      <div className="bg-white rounded-2xl border border-gray-100 px-5 py-3.5 flex items-center gap-4 flex-wrap">
        {/* Period tabs */}
        <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-0.5">
          {(['本月', '上月', '本季度'] as Period[]).map(p => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-3 py-1 rounded-md text-xs font-bold transition ${period === p ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
              {p}
            </button>
          ))}
        </div>

        {/* Period label */}
        <span className="text-xs text-gray-400 border-l border-gray-200 pl-4">
          当前周期: <strong className="text-gray-700">{PERIOD_LABELS[period]}</strong>
        </span>

        {/* Compare mode toggle */}
        <div className="ml-auto">
          <button
            onClick={() => setCompareMode(v => !v)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition border ${
              compareMode
                ? 'bg-blue-600 border-blue-600 text-white'
                : 'border-gray-200 text-gray-600 hover:bg-gray-50'
            }`}>
            <BarChart2 className="w-3.5 h-3.5" />
            {compareMode ? '退出对比' : '对比模式'}
          </button>
        </div>
      </div>

      {/* ── Team Cards ── */}
      {!compareMode && (
        <div className="flex gap-3 overflow-x-auto pb-1">
          {kpiData.map(t => {
            const achieved = KPI_DEFS.filter(def => (t[def.key] as number) >= def.target).length;
            const isSelected = t.teamId === selectedTeamId;
            return (
              <button
                key={t.teamId}
                onClick={() => setSelectedTeamId(t.teamId)}
                className={`flex-shrink-0 min-w-[170px] text-left p-4 rounded-2xl border transition-all ${
                  isSelected
                    ? 'bg-blue-600 border-blue-600 shadow-lg shadow-blue-200'
                    : 'bg-white border-gray-100 hover:border-blue-300 hover:shadow-sm'
                }`}>
                <p className={`text-sm font-black ${isSelected ? 'text-white' : 'text-gray-800'}`}>
                  {t.teamName}
                </p>
                <div className="mt-2 flex items-end justify-between">
                  <div>
                    <p className={`text-3xl font-black leading-none ${isSelected ? 'text-white' : 'text-blue-600'}`}>
                      {t.satisfactionScore}
                      <span className={`text-base ${isSelected ? 'text-blue-200' : 'text-blue-400'}`}> 分</span>
                    </p>
                    <p className={`text-xs mt-0.5 ${isSelected ? 'text-blue-200' : 'text-gray-400'}`}>满意度</p>
                  </div>
                  <div className={`text-xs font-bold ${isSelected ? 'text-blue-200' : 'text-gray-400'}`}>
                    {achieved}/{KPI_DEFS.length}项达标
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* ── Compare Mode: A/B selectors ── */}
      {compareMode && (
        <div className="flex items-center gap-4">
          <div className="flex-1 bg-blue-50 border border-blue-200 rounded-2xl p-3 flex items-center gap-3">
            <span className="text-xs font-black text-blue-600 whitespace-nowrap">团队 A</span>
            <select
              value={selectedTeamId}
              onChange={e => setSelectedTeamId(e.target.value)}
              className="flex-1 text-sm font-bold text-gray-800 bg-transparent focus:outline-none">
              {kpiData.map(t => <option key={t.teamId} value={t.teamId}>{t.teamName}</option>)}
            </select>
            <span className="text-xl font-black text-blue-600">{selectedTeam?.satisfactionScore}分</span>
          </div>
          <span className="text-gray-300 font-bold text-lg">VS</span>
          <div className="flex-1 bg-rose-50 border border-rose-200 rounded-2xl p-3 flex items-center gap-3">
            <span className="text-xs font-black text-rose-500 whitespace-nowrap">团队 B</span>
            <select
              value={compareTeamBId}
              onChange={e => setCompareTeamBId(e.target.value)}
              className="flex-1 text-sm font-bold text-gray-800 bg-transparent focus:outline-none">
              {kpiData.map(t => <option key={t.teamId} value={t.teamId}>{t.teamName}</option>)}
            </select>
            <span className="text-xl font-black text-rose-500">{compareTeamB?.satisfactionScore}分</span>
          </div>
        </div>
      )}

      {/* ── Main Content ── */}
      {compareMode ? (
        selectedTeam && compareTeamB && (
          <ComparePanel teamA={selectedTeam} teamB={compareTeamB} period={period} />
        )
      ) : (
        selectedTeam && (
          <>
            {/* Single radar + satisfaction */}
            <div className="grid grid-cols-3 gap-4">
              {/* Radar */}
              <div className="col-span-2 bg-white rounded-xl border border-gray-100 p-4">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-xs font-black text-gray-700">
                    {selectedTeam.teamName} · 雷达图 · {PERIOD_LABELS[period]}
                  </p>
                  <span className="text-xs text-gray-400">
                    {achievedCount}/{KPI_DEFS.length} 项达标
                  </span>
                </div>
                <ResponsiveContainer width="100%" height={200}>
                  <RadarChart
                    data={KPI_DEFS.map(def => ({
                      metric: def.name.length > 5 ? def.name.slice(0, 5) + '…' : def.name,
                      value: selectedTeam[def.key] as number,
                      target: def.target,
                      fullMark: 100,
                    }))}>
                    <PolarGrid stroke="#f0f0f0" />
                    <PolarAngleAxis dataKey="metric" tick={{ fontSize: 10, fill: '#9ca3af' }} />
                    <Radar dataKey="value" name="当前值" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.25} />
                    <Radar dataKey="target" name="目标值" stroke="#d1d5db" fill="transparent" strokeDasharray="4 2" />
                    <Tooltip
                      contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #e5e7eb' }}
                      formatter={(v: number) => [`${v}%`, '']}
                    />
                  </RadarChart>
                </ResponsiveContainer>
              </div>

              {/* Satisfaction */}
              <SatisfactionCard score={selectedTeam.satisfactionScore} />
            </div>

            {/* KPI metric rows */}
            <div>
              <p className="text-xs font-black text-gray-500 mb-2 px-1">
                {selectedTeam.teamName} · 各项KPI · {PERIOD_LABELS[period]}
              </p>
              <div className="space-y-2">
                {KPI_DEFS.map(def => (
                  <KpiRow
                    key={def.key}
                    def={def}
                    rate={selectedTeam[def.key] as number}
                  />
                ))}
              </div>
            </div>

            {/* Trend note */}
            <div className="flex items-center gap-2 text-xs text-gray-400 px-1">
              {selectedTeam.effectiveContractRate >= 85
                ? <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
                : <TrendingDown className="w-3.5 h-3.5 text-red-400" />
              }
              <span>
                {selectedTeam.effectiveContractRate >= 85
                  ? `${selectedTeam.teamName} 本周期整体达标，继续保持`
                  : `${selectedTeam.teamName} 本周期部分指标未达标，请关注`}
              </span>
              <span className="ml-auto flex items-center gap-1">
                <Users className="w-3.5 h-3.5" />
                满意度综合维度 · 服务态度 / 专业水平 / 响应速度
              </span>
            </div>
          </>
        )
      )}
    </div>
  );
};

export default MedKPI;
