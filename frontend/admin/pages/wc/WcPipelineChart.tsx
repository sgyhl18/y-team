import React, { useMemo } from 'react';
import type { WcWorker, WcApplication, WcRiskEvent, WcCaseClosure, WcStage } from '../../wc-api';

export interface WcPipelineChartProps {
  workers: WcWorker[];
  applications: WcApplication[];
  riskEvents: WcRiskEvent[];
  closures: WcCaseClosure[];
  onStageClick: (stage: WcStage) => void;
  onAlertClick: (stage: WcStage, alertType: string) => void;
}

interface StageData {
  stage: WcStage;
  label: string;
  count: number;
  alerts: { type: string; count: number; color: 'red' | 'yellow' }[];
  closureBreakdown?: { exit: number; extend: number; toCare: number };
}

interface FlowCount {
  from: WcStage;
  to: WcStage;
  count: number;
}

/* Track 1 — Rehabilitation pipeline (top row) */
const REHAB_STAGES: { stage: WcStage; label: string }[] = [
  { stage: '申请受理中', label: '申请受理' },
  { stage: '评估中', label: '评估(初评)' },
  { stage: '制定服务包', label: '制定服务包' },
  { stage: '组建团队', label: '组建团队' },
  { stage: '上门履约', label: '上门履约' },
  { stage: '阶段复评', label: '阶段复评' },
  { stage: '末期评定', label: '末期评定' },
  { stage: '结案', label: '结案/分流' },
];

export default function WcPipelineChart({
  workers,
  applications,
  riskEvents,
  closures,
  onStageClick,
  onAlertClick,
}: WcPipelineChartProps) {
  const stageDataList = useMemo<StageData[]>(() => {
    return REHAB_STAGES.map(({ stage, label }) => {
      const stageWorkers = workers.filter(w => w.stage === stage);
      const count = stageWorkers.length;
      const alerts: StageData['alerts'] = [];

      if (stage === '申请受理中') {
        // 48h countdown: deadlineHours < 24 => red
        const urgentApps = applications.filter(
          a => a.status === '待受理' && a.deadlineHours !== null && a.deadlineHours < 24
        );
        if (urgentApps.length > 0) {
          alerts.push({ type: '48h逾期', count: urgentApps.length, color: 'red' });
        }
      }

      if (stage === '评估中') {
        // Workers in evaluation > 7 days
        const evalApps = applications.filter(a => a.status === '评估中');
        if (evalApps.length > 0) {
          alerts.push({ type: '超7日未完成', count: evalApps.length, color: 'yellow' });
        }
      }

      if (stage === '制定服务包') {
        // Service package pending > 3 days
        const pendingCount = stageWorkers.length;
        if (pendingCount > 2) {
          alerts.push({ type: '积压', count: pendingCount, color: 'yellow' });
        }
      }

      if (stage === '组建团队') {
        // Team assembly incomplete
        const pendingCount = stageWorkers.length;
        if (pendingCount > 3) {
          alerts.push({ type: '待组建', count: pendingCount, color: 'yellow' });
        }
      }

      if (stage === '上门履约') {
        // Risk events from active service delivery (was '计划执行中')
        const activeRisks = riskEvents.filter(
          e => e.status !== '已闭环' && stageWorkers.some(w => w.key === e.workerKey)
        );
        const redCount = activeRisks.filter(e => e.severity === 'red').length;
        const yellowCount = activeRisks.filter(e => e.severity === 'yellow').length;
        if (redCount > 0) alerts.push({ type: '高风险', count: redCount, color: 'red' });
        if (yellowCount > 0) alerts.push({ type: '观察中', count: yellowCount, color: 'yellow' });
      }

      if (stage === '阶段复评') {
        // Overdue review (was '阶段评定')
        const overdueCount = stageWorkers.filter(w => {
          const daysSinceReview = w.nextReviewDate && w.nextReviewDate !== '待鉴定后确定'
            ? Math.max(0, Math.floor((Date.now() - new Date(w.nextReviewDate).getTime()) / 86400000))
            : 0;
          return daysSinceReview > 14;
        }).length;
        if (overdueCount > 0) alerts.push({ type: '超期14天', count: overdueCount, color: 'red' });
      }

      if (stage === '末期评定') {
        const overdueCount = stageWorkers.filter(w => {
          const daysSinceReview = w.nextReviewDate && w.nextReviewDate !== '待鉴定后确定' && w.nextReviewDate !== '已完成12月末评'
            ? Math.max(0, Math.floor((Date.now() - new Date(w.nextReviewDate).getTime()) / 86400000))
            : 0;
          return daysSinceReview > 14;
        }).length;
        if (overdueCount > 0) alerts.push({ type: '超期', count: overdueCount, color: 'yellow' });
      }

      let closureBreakdown: StageData['closureBreakdown'] | undefined;
      if (stage === '结案') {
        closureBreakdown = {
          exit: closures.filter(c => c.decision === '结案退出').length,
          extend: closures.filter(c => c.decision === '延续服务').length,
          toCare: closures.filter(c => c.decision === '转入照护').length,
        };
      }

      return { stage, label, count, alerts, closureBreakdown };
    });
  }, [workers, applications, riskEvents, closures]);

  // Track 2: 长护候选池
  const careCandidates = useMemo(
    () => workers.filter(w => w.stage === '长护候选'),
    [workers]
  );

  // Mock flow counts between stages (this week)
  const flowCounts = useMemo<FlowCount[]>(() => [
    { from: '申请受理中', to: '评估中', count: 3 },
    { from: '评估中', to: '制定服务包', count: 2 },
    { from: '制定服务包', to: '组建团队', count: 2 },
    { from: '组建团队', to: '上门履约', count: 1 },
    { from: '上门履约', to: '阶段复评', count: 5 },
    { from: '阶段复评', to: '上门履约', count: 3 },   // loop-back
    { from: '阶段复评', to: '末期评定', count: 1 },
    { from: '末期评定', to: '结案', count: 2 },
  ], []);

  // Mock: direct-to-care count (评估后重度失能直接转长护)
  const directToCareCount = 1;
  // Mock: 结案后转入长护候选
  const closureToCareCount = closures.filter(c => c.decision === '转入照护').length;

  const [hoveredStage, setHoveredStage] = React.useState<WcStage | null>(null);

  /* ── flow helper: get count from → to ── */
  const getFlow = (from: WcStage, to: WcStage) =>
    flowCounts.find(f => f.from === from && f.to === to)?.count ?? 0;

  /* ── pill helper ── */
  const StagePill = ({ data }: { data: StageData }) => (
    <button
      className={`
        flex items-center gap-1.5 px-3 py-2 rounded-lg border transition-all whitespace-nowrap
        ${hoveredStage === data.stage
          ? 'border-violet-500 bg-violet-50 shadow'
          : 'border-slate-200 bg-white hover:border-slate-300'
        }
      `}
      onClick={() => onStageClick(data.stage)}
      onMouseEnter={() => setHoveredStage(data.stage)}
      onMouseLeave={() => setHoveredStage(null)}
    >
      <span className="text-xs text-slate-500">{data.label}</span>
      <span className="text-sm font-bold text-slate-800">{data.count}</span>
      {data.closureBreakdown && (
        <span className="text-[10px] text-slate-400">
          ({data.closureBreakdown.exit}退/{data.closureBreakdown.extend}延/{data.closureBreakdown.toCare}护)
        </span>
      )}
      {data.alerts.map(a => (
        <span key={a.type}
          onClick={(e) => { e.stopPropagation(); onAlertClick(data.stage, a.type); }}
          className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium cursor-pointer ${
            a.color === 'red' ? 'bg-red-100 text-red-700 animate-pulse' : 'bg-amber-100 text-amber-700'
          }`}
        >{a.count}{a.type}</span>
      ))}
    </button>
  );

  const Arrow = ({ label }: { label?: string }) => (
    <div className="flex items-center px-1 shrink-0">
      {label && <span className="text-[9px] text-slate-400 mr-0.5">{label}</span>}
      <svg width="20" height="10" viewBox="0 0 20 10" className="text-slate-300">
        <line x1="0" y1="5" x2="14" y2="5" stroke="currentColor" strokeWidth="1.5" />
        <polygon points="14,2 20,5 14,8" fill="currentColor" />
      </svg>
    </div>
  );

  /* ── Loop arrow between 上门履约 ⇄ 阶段复评 ── */
  const LoopArrow = ({ forwardCount, backCount }: { forwardCount: number; backCount: number }) => (
    <div className="flex flex-col items-center px-1 shrink-0 -my-1">
      {/* Forward arrow: 上门履约 → 阶段复评 */}
      <div className="flex items-center">
        <span className="text-[9px] text-slate-400 mr-0.5">+{forwardCount}</span>
        <svg width="20" height="10" viewBox="0 0 20 10" className="text-slate-300">
          <line x1="0" y1="5" x2="14" y2="5" stroke="currentColor" strokeWidth="1.5" />
          <polygon points="14,2 20,5 14,8" fill="currentColor" />
        </svg>
      </div>
      {/* Loop-back arrow: 阶段复评 → 上门履约 (cycle indicator) */}
      <div className="flex items-center gap-0.5">
        <svg width="20" height="10" viewBox="0 0 20 10" className="text-amber-400">
          <line x1="20" y1="5" x2="6" y2="5" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 2" />
          <polygon points="6,2 0,5 6,8" fill="currentColor" />
        </svg>
        <span className="text-[9px] text-amber-500 font-medium whitespace-nowrap">&#x21bb;{backCount} 调整服务包</span>
      </div>
    </div>
  );

  /*
   * stageDataList indices:
   *   0=申请受理  1=评估(初评)  2=制定服务包  3=组建团队
   *   4=上门履约  5=阶段复评    6=末期评定    7=结案/分流
   */

  return (
    <div className="w-full overflow-x-auto">
      <div className="min-w-[960px] relative">
        {/* ─── Track 1: Rehabilitation pipeline (top row) ─── */}
        <div className="flex items-center flex-wrap gap-y-1">
          {/* 申请受理 → 评估 → 制定服务包 → 组建团队 */}
          <StagePill data={stageDataList[0]} />
          <Arrow label={`+${getFlow('申请受理中', '评估中')}`} />
          <StagePill data={stageDataList[1]} />
          <Arrow label={`+${getFlow('评估中', '制定服务包')}`} />
          <StagePill data={stageDataList[2]} />
          <Arrow label={`+${getFlow('制定服务包', '组建团队')}`} />
          <StagePill data={stageDataList[3]} />
          <Arrow label={`+${getFlow('组建团队', '上门履约')}`} />

          {/* 上门履约 ⇄ 阶段复评 (loop zone) */}
          <StagePill data={stageDataList[4]} />
          <LoopArrow
            forwardCount={getFlow('上门履约', '阶段复评')}
            backCount={getFlow('阶段复评', '上门履约')}
          />
          <StagePill data={stageDataList[5]} />

          {/* 阶段复评 → 末期评定 → 结案/分流 */}
          <Arrow label={`+${getFlow('阶段复评', '末期评定')}`} />
          <StagePill data={stageDataList[6]} />
          <Arrow label={`+${getFlow('末期评定', '结案')}`} />
          <StagePill data={stageDataList[7]} />
        </div>

        {/* Cycle annotation */}
        <div className="flex items-center mt-1 ml-1">
          <span className="text-[10px] text-amber-500 italic">
            * 上门履约 ⇄ 阶段复评 约每3个月一次，12个月周期内循环3-4次
          </span>
        </div>

        {/* ─── Track 2: Long-term care diversion (below) ─── */}
        <div className="flex items-center mt-3 ml-[2px]">
          {/* Down-right arrow from 评估中 → 长护候选池 (Entry 1: severe disability) */}
          <div className="flex items-center shrink-0 ml-1">
            <svg width="24" height="16" viewBox="0 0 24 16" className="text-violet-400 shrink-0">
              <path d="M4 0 L4 10 L18 10" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 2" />
              <polygon points="18,7 24,10 18,13" fill="currentColor" />
            </svg>
            <span className="text-[9px] text-violet-500 mx-1 whitespace-nowrap">重度失能 +{directToCareCount}</span>
          </div>

          {/* 长护候选池 pill */}
          <button
            className={`
              flex items-center gap-1.5 px-3 py-2 rounded-lg border-2 border-dashed transition-all whitespace-nowrap
              ${hoveredStage === '长护候选'
                ? 'border-violet-400 bg-violet-50 shadow'
                : 'border-violet-200 bg-violet-50/50 hover:border-violet-300'
              }
            `}
            onClick={() => onStageClick('长护候选')}
            onMouseEnter={() => setHoveredStage('长护候选')}
            onMouseLeave={() => setHoveredStage(null)}
          >
            <span className="text-xs text-violet-600">长护候选池</span>
            <span className="text-sm font-bold text-violet-700">{careCandidates.length}</span>
            {careCandidates.some(w => w.risks.some(r => r.level === 'red')) && (
              <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-red-100 text-red-700">
                {careCandidates.reduce((sum, w) => sum + w.risks.filter(r => r.level === 'red').length, 0)}红
              </span>
            )}
          </button>

          {/* Entry 2: 结案/分流 → 长护候选池 */}
          <div className="flex items-center shrink-0 ml-2">
            <span className="text-[9px] text-slate-400 mr-1 whitespace-nowrap">结案转入 +{closureToCareCount}</span>
            <svg width="20" height="10" viewBox="0 0 20 10" className="text-slate-300 rotate-180">
              <line x1="0" y1="5" x2="14" y2="5" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 2" />
              <polygon points="14,2 20,5 14,8" fill="currentColor" />
            </svg>
          </div>
        </div>

        {/* ─── Legend ─── */}
        <div className="flex items-center gap-4 mt-2 ml-1 text-[10px] text-slate-400">
          <span className="flex items-center gap-1">
            <span className="w-3 h-0.5 bg-slate-300 inline-block" /> 康复路径
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-0.5 bg-amber-400 inline-block" style={{ borderBottom: '1px dashed' }} /> 复评循环
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-0.5 bg-violet-400 inline-block" style={{ borderBottom: '1px dashed' }} /> 长护分流
          </span>
        </div>
      </div>
    </div>
  );
}
