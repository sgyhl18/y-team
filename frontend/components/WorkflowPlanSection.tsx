import { useEffect, useState } from 'react';
import { ChevronDown, Workflow, CheckCircle2, CircleDashed, MinusCircle } from 'lucide-react';
import {
  getWorkflowPlans,
  getWorkflowPlanDetail,
  getWorkflowBundleDetail,
  type PlanSummaryDto,
  type PlanDetailDto,
  type BundleDetailDto,
  type StepDto,
} from '../api';

// ── 静态映射 · planCode / bundleCode / stepCode / status 显示名 ────────────────

const PLAN_NAME_MAP: Record<string, string> = {
  CHRONIC_DUAL_CONTROL_PLAN: '慢病双控计划',
  ACUTE_POST_DISCHARGE_PLAN: '出院 30 天康复计划',
};

const BUNDLE_NAME_MAP: Record<string, string> = {
  HTN_INTENSIVE: '高血压强化管理',
  DM_INTENSIVE: '糖尿病强化管理',
  POST_DISCHARGE_7D: '出院 7 天关怀',
};

const STEP_NAME_MAP: Record<string, string> = {
  HTN_BP_HOMEMONITOR: '家庭血压监测',
  HTN_MED_REVIEW: '降压药方案复核',
  HTN_LIFESTYLE_EDU: '生活方式宣教',
  HTN_30D_FOLLOWUP: '30 天复诊',
  DM_HBA1C_REVIEW: 'HbA1c 复查',
  DM_MED_REVIEW: '降糖方案复核',
  DM_FOOT_CHECK: '足部检查',
  DM_DIET_EDU: '饮食宣教',
};

const PHASE_NAME_MAP: Record<string, string> = {
  ASSESSMENT: '评估期',
  INITIATION: '启动期',
  MAINTENANCE: '维持期',
  REVIEW: '复核期',
};

function statusStyle(status: string): { text: string; cls: string } {
  switch (status) {
    case 'ACTIVE':
      return { text: '进行中', cls: 'bg-blue-50 text-blue-600 border border-blue-100' };
    case 'DRAFT':
      return { text: '待启动', cls: 'bg-amber-50 text-amber-600 border border-amber-100' };
    case 'COMPLETED':
      return { text: '已完成', cls: 'bg-emerald-50 text-emerald-600 border border-emerald-100' };
    case 'CANCELLED':
      return { text: '已取消', cls: 'bg-gray-50 text-gray-500 border border-gray-100' };
    case 'TERMINATED':
      return { text: '已终止', cls: 'bg-gray-50 text-gray-500 border border-gray-100' };
    case 'SUPPRESSED':
      return { text: '已压制', cls: 'bg-gray-50 text-gray-500 border border-gray-100' };
    default:
      return { text: status, cls: 'bg-gray-50 text-gray-500 border border-gray-100' };
  }
}

function planDisplayName(p: { planName?: string | null; planCode: string }): string {
  return p.planName ?? PLAN_NAME_MAP[p.planCode] ?? p.planCode;
}

function bundleDisplayName(code: string): string {
  return BUNDLE_NAME_MAP[code] ?? code;
}

function stepDisplayName(code: string): string {
  return STEP_NAME_MAP[code] ?? code;
}

function phaseDisplayName(phase: string | null | undefined): string | null {
  if (!phase) return null;
  return PHASE_NAME_MAP[phase] ?? phase;
}

function formatDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function computeOverallProgress(bundles: PlanDetailDto['bundleSummary']): number {
  if (!bundles || bundles.length === 0) return 0;
  let totalSteps = 0;
  let doneSteps = 0;
  for (const b of bundles) {
    totalSteps += b.stepSummary.total;
    doneSteps += b.stepSummary.done + b.stepSummary.skipped;
  }
  if (totalSteps === 0) return 0;
  return Math.round((doneSteps * 100) / totalSteps);
}

// ── 子组件 · StepRow ─────────────────────────────────────────────────────────

function StepRow({ step }: { step: StepDto }) {
  const done = step.status === 'DONE';
  const skipped = step.status === 'SKIPPED';
  const Icon = done ? CheckCircle2 : skipped ? MinusCircle : CircleDashed;
  const iconCls = done
    ? 'text-emerald-500'
    : skipped
      ? 'text-gray-400'
      : 'text-blue-400';
  const textCls = done
    ? 'text-gray-700'
    : skipped
      ? 'text-gray-400 line-through'
      : 'text-gray-800';
  return (
    <div className="flex items-start gap-2 py-1.5">
      <Icon className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${iconCls}`} />
      <div className="flex-1 min-w-0">
        <p className={`text-[11px] font-bold ${textCls}`}>{stepDisplayName(step.stepCode)}</p>
        {step.dueAt && !done && !skipped && (
          <p className="text-[9px] text-gray-400 mt-0.5">截止 {formatDate(step.dueAt)}</p>
        )}
        {skipped && step.skippedReason && (
          <p className="text-[9px] text-gray-400 mt-0.5">跳过原因:{step.skippedReason}</p>
        )}
      </div>
    </div>
  );
}

// ── 子组件 · BundleRow(展开式,显示 stepSummary + 点击拉 step 明细) ────────────

function BundleRow({
  bundle,
  personaKey,
  expanded,
  detail,
  error,
  onToggle,
}: {
  bundle: PlanDetailDto['bundleSummary'][number];
  personaKey: string;
  expanded: boolean;
  detail: BundleDetailDto | null;
  error: string | null;
  onToggle: () => void;
}) {
  const stStyle = statusStyle(bundle.status);
  const progress = bundle.completionProgressPct ?? 0;
  const { total, done, skipped } = bundle.stepSummary;
  const completedCount = done + skipped;
  return (
    <div className="bg-white rounded-lg border border-gray-100 overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="w-full p-2.5 flex items-center gap-2 active:bg-gray-50 transition-colors"
      >
        <div className="flex-1 min-w-0 text-left">
          <div className="flex items-center gap-1.5 mb-1">
            <span className="text-[11px] font-black text-gray-900 truncate">{bundleDisplayName(bundle.bundleCode)}</span>
            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${stStyle.cls}`}>{stStyle.text}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-400 to-indigo-500 transition-all"
                style={{ width: `${progress}%` }}
              />
            </div>
            <span className="text-[9px] font-bold text-gray-500 shrink-0">
              {completedCount}/{total}
            </span>
          </div>
        </div>
        <ChevronDown
          className={`w-3 h-3 text-gray-400 shrink-0 transition-transform ${expanded ? 'rotate-180' : ''}`}
        />
      </button>
      {expanded && (
        <div className="px-2.5 pb-2 pt-1 border-t border-gray-50 bg-gray-50/30">
          {error ? (
            <p className="text-[10px] text-red-500 text-center py-2">加载失败:{error}</p>
          ) : detail === null ? (
            <p className="text-[10px] text-gray-400 text-center py-2">加载中…</p>
          ) : detail.steps.length === 0 ? (
            <p className="text-[10px] text-gray-400 text-center py-2">暂无步骤</p>
          ) : (
            <div className="space-y-0.5">
              {detail.steps.map((s) => (
                <StepRow key={s.stepInstanceId} step={s} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── 子组件 · PlanCard ───────────────────────────────────────────────────────

function PlanCard({
  plan,
  personaKey,
  expanded,
  detail,
  detailError,
  expandedBundleId,
  bundleDetails,
  bundleDetailErrors,
  onTogglePlan,
  onToggleBundle,
}: {
  plan: PlanSummaryDto;
  personaKey: string;
  expanded: boolean;
  detail: PlanDetailDto | null;
  detailError: string | null;
  expandedBundleId: number | null;
  bundleDetails: Record<number, BundleDetailDto>;
  bundleDetailErrors: Record<number, string>;
  onTogglePlan: () => void;
  onToggleBundle: (bundleId: number) => void;
}) {
  const stStyle = statusStyle(plan.status);
  const phaseName = phaseDisplayName(plan.currentPhase);
  const overall = detail ? computeOverallProgress(detail.bundleSummary) : null;
  const bundleCount = detail?.bundleSummary.length ?? null;
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
      <button
        type="button"
        onClick={onTogglePlan}
        className="w-full p-3 flex items-start gap-3 active:bg-blue-50/30 transition-colors text-left"
      >
        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 shrink-0 flex items-center justify-center shadow-sm">
          <Workflow className="w-4 h-4 text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-1 flex-wrap">
            <span className="text-[12px] font-black text-gray-900">{planDisplayName(plan)}</span>
            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${stStyle.cls}`}>{stStyle.text}</span>
            {phaseName && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-600 border border-indigo-100">
                {phaseName}
              </span>
            )}
          </div>
          {overall !== null ? (
            <div className="flex items-center gap-2 mt-1.5">
              <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-blue-400 to-indigo-500 transition-all"
                  style={{ width: `${overall}%` }}
                />
              </div>
              <span className="text-[10px] font-bold text-gray-600 shrink-0">
                {overall}% · {bundleCount} 个任务包
              </span>
            </div>
          ) : (
            <p className="text-[10px] text-gray-400 mt-0.5">点击展开查看进度</p>
          )}
        </div>
        <ChevronDown
          className={`w-3.5 h-3.5 text-gray-400 shrink-0 mt-1 transition-transform ${expanded ? 'rotate-180' : ''}`}
        />
      </button>
      {expanded && (
        <div className="px-3 pb-3 pt-1 border-t border-gray-50 bg-gray-50/20 space-y-2">
          {detailError ? (
            <p className="text-[10px] text-red-500 text-center py-3">加载失败:{detailError}</p>
          ) : detail === null ? (
            <p className="text-[10px] text-gray-400 text-center py-3">加载中…</p>
          ) : detail.bundleSummary.length === 0 ? (
            <p className="text-[10px] text-gray-400 text-center py-3">暂无任务包</p>
          ) : (
            detail.bundleSummary.map((b) => (
              <BundleRow
                key={b.bundleInstanceId}
                bundle={b}
                personaKey={personaKey}
                expanded={expandedBundleId === b.bundleInstanceId}
                detail={bundleDetails[b.bundleInstanceId] ?? null}
                error={bundleDetailErrors[b.bundleInstanceId] ?? null}
                onToggle={() => onToggleBundle(b.bundleInstanceId)}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}

// ── 主组件 · WorkflowPlanSection ────────────────────────────────────────────

const ACTIVE_STATUSES = ['ACTIVE', 'DRAFT'];

export default function WorkflowPlanSection({ personaKey }: { personaKey: string }) {
  const [plans, setPlans] = useState<PlanSummaryDto[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expandedPlanId, setExpandedPlanId] = useState<number | null>(null);
  const [expandedBundleId, setExpandedBundleId] = useState<number | null>(null);
  const [planDetails, setPlanDetails] = useState<Record<number, PlanDetailDto>>({});
  const [planDetailErrors, setPlanDetailErrors] = useState<Record<number, string>>({});
  const [bundleDetails, setBundleDetails] = useState<Record<number, BundleDetailDto>>({});
  const [bundleDetailErrors, setBundleDetailErrors] = useState<Record<number, string>>({});
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setPlans(null);
    setError(null);
    setExpandedPlanId(null);
    setExpandedBundleId(null);
    setPlanDetails({});
    setBundleDetails({});
    getWorkflowPlans(personaKey, 1, 20)
      .then((page) => {
        if (cancelled) return;
        setPlans(page.content);
      })
      .catch((e) => {
        if (cancelled) return;
        setError(e instanceof Error ? e.message : String(e));
        setPlans([]);
      });
    return () => {
      cancelled = true;
    };
  }, [personaKey]);

  const togglePlan = async (planId: number) => {
    if (expandedPlanId === planId) {
      setExpandedPlanId(null);
      setExpandedBundleId(null);
      return;
    }
    setExpandedPlanId(planId);
    setExpandedBundleId(null);
    setPlanDetailErrors((prev) => {
      const { [planId]: _, ...rest } = prev;
      return rest;
    });
    if (!planDetails[planId]) {
      try {
        const detail = await getWorkflowPlanDetail(personaKey, planId);
        setPlanDetails((prev) => ({ ...prev, [planId]: detail }));
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        console.warn('[workflow] getPlanDetail failed', e);
        setPlanDetailErrors((prev) => ({ ...prev, [planId]: msg }));
      }
    }
  };

  const toggleBundle = async (bundleId: number) => {
    if (expandedBundleId === bundleId) {
      setExpandedBundleId(null);
      return;
    }
    setExpandedBundleId(bundleId);
    setBundleDetailErrors((prev) => {
      const { [bundleId]: _, ...rest } = prev;
      return rest;
    });
    if (!bundleDetails[bundleId]) {
      try {
        const detail = await getWorkflowBundleDetail(personaKey, bundleId);
        setBundleDetails((prev) => ({ ...prev, [bundleId]: detail }));
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        console.warn('[workflow] getBundleDetail failed', e);
        setBundleDetailErrors((prev) => ({ ...prev, [bundleId]: msg }));
      }
    }
  };

  // loading
  if (plans === null) {
    return (
      <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
        <h3 className="text-[10px] uppercase tracking-widest font-black text-gray-800 mb-2">综合管理计划</h3>
        <p className="text-[11px] text-gray-400">加载中…</p>
      </div>
    );
  }

  const activePlans = plans.filter((p) => ACTIVE_STATUSES.includes(p.status));
  const historyPlans = plans.filter((p) => !ACTIVE_STATUSES.includes(p.status));

  // 空态 · 无任何 plan(既无活跃也无历史)
  if (plans.length === 0) {
    return (
      <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
        <h3 className="text-[10px] uppercase tracking-widest font-black text-gray-800 mb-2">综合管理计划</h3>
        {error ? (
          <p className="text-[11px] text-red-500">
            数据加载失败:{error}。如持续出现请联系管理员。
          </p>
        ) : (
          <p className="text-[11px] text-gray-400">暂无管理计划。医生评估后会为您开启针对性的综合管理方案。</p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between px-1">
        <h3 className="text-[10px] uppercase tracking-widest font-black text-gray-800">综合管理计划</h3>
        {error && <span className="text-[9px] text-red-400">{error}</span>}
      </div>

      {activePlans.length > 0 ? (
        <div className="space-y-2">
          {activePlans.map((p) => (
            <PlanCard
              key={p.planId}
              plan={p}
              personaKey={personaKey}
              expanded={expandedPlanId === p.planId}
              detail={planDetails[p.planId] ?? null}
              detailError={planDetailErrors[p.planId] ?? null}
              expandedBundleId={expandedBundleId}
              bundleDetails={bundleDetails}
              bundleDetailErrors={bundleDetailErrors}
              onTogglePlan={() => togglePlan(p.planId)}
              onToggleBundle={toggleBundle}
            />
          ))}
        </div>
      ) : (
        <div className="bg-white p-3 rounded-xl border border-gray-100">
          <p className="text-[11px] text-gray-400 text-center">当前无进行中的综合管理计划</p>
        </div>
      )}

      {historyPlans.length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="w-full text-[10px] text-gray-500 hover:text-gray-700 py-1.5 flex items-center justify-center gap-1"
          >
            <ChevronDown className={`w-3 h-3 transition-transform ${showHistory ? 'rotate-180' : ''}`} />
            历史计划({historyPlans.length})
          </button>
          {showHistory && (
            <div className="space-y-2 mt-1">
              {historyPlans.map((p) => (
                <PlanCard
                  key={p.planId}
                  plan={p}
                  personaKey={personaKey}
                  expanded={expandedPlanId === p.planId}
                  detail={planDetails[p.planId] ?? null}
                  expandedBundleId={expandedBundleId}
                  bundleDetails={bundleDetails}
                  onTogglePlan={() => togglePlan(p.planId)}
                  onToggleBundle={toggleBundle}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
