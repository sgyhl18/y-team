import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  CheckCircle2,
  CircleDashed,
  MinusCircle,
  Clock,
  UserRound,
  Workflow,
  X,
  Loader2,
} from 'lucide-react';
import {
  getDoctorWorkflowPlans,
  getDoctorPlanDetail,
  getDoctorBundleDetail,
  completeWorkflowStep,
  skipWorkflowStep,
  overrideCloseWorkflowBundle,
  changeWorkflowPlanPhase,
  type PlanSummaryDto,
  type PlanDetailDto,
  type BundleDetailDto,
  type StepDto,
} from '../api';
import { EmptyView, ErrorView, LoadingView } from '../../shared/StateViews';
import { PageId } from '../types';

// ── 静态映射(和参保人端一致)──────────────────────────────────────────────────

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

const PHASE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'ASSESSMENT', label: '评估期' },
  { value: 'INITIATION', label: '启动期' },
  { value: 'MAINTENANCE', label: '维持期' },
  { value: 'REVIEW', label: '复核期' },
];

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
    case 'PROPOSED':
      return { text: '待激活', cls: 'bg-indigo-50 text-indigo-600 border border-indigo-100' };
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

function isWritableStatus(status: string | null | undefined): boolean {
  return status === 'ACTIVE' || status === 'DRAFT' || status === 'PROPOSED';
}

const ACTIVE_STATUSES = ['ACTIVE', 'DRAFT'];

// ── 主组件 ────────────────────────────────────────────────────────────────

interface Props {
  onNavigate: (page: PageId, params?: any) => void;
}

const P25_WorkflowManagement: React.FC<Props> = ({ onNavigate }) => {
  const [plans, setPlans] = useState<PlanSummaryDto[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [expandedPlanId, setExpandedPlanId] = useState<number | null>(null);
  const [expandedBundleId, setExpandedBundleId] = useState<number | null>(null);
  const [planDetails, setPlanDetails] = useState<Record<number, PlanDetailDto>>({});
  const [bundleDetails, setBundleDetails] = useState<Record<number, BundleDetailDto>>({});
  const [showHistory, setShowHistory] = useState(false);
  // 写操作 · inline reason 输入态
  const [skippingStepId, setSkippingStepId] = useState<number | null>(null);
  const [overridingBundleId, setOverridingBundleId] = useState<number | null>(null);
  const [phaseChangingPlanId, setPhaseChangingPlanId] = useState<number | null>(null);
  const [reasonInput, setReasonInput] = useState('');
  const [newPhaseInput, setNewPhaseInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [opError, setOpError] = useState<string | null>(null);

  const loadPlans = async () => {
    try {
      const page = await getDoctorWorkflowPlans(1, 50);
      setPlans(page.content);
      setLoadError(false);
    } catch (e) {
      console.warn('[workflow] loadPlans', e);
      setPlans([]);
      setLoadError(true);
    }
  };

  useEffect(() => {
    loadPlans();
  }, []);

  const fetchPlanDetail = async (planId: number) => {
    try {
      const d = await getDoctorPlanDetail(planId);
      setPlanDetails((prev) => ({ ...prev, [planId]: d }));
    } catch (e) {
      console.warn('[workflow] fetchPlanDetail', e);
    }
  };

  const fetchBundleDetail = async (bundleId: number) => {
    try {
      const d = await getDoctorBundleDetail(bundleId);
      setBundleDetails((prev) => ({ ...prev, [bundleId]: d }));
    } catch (e) {
      console.warn('[workflow] fetchBundleDetail', e);
    }
  };

  const togglePlan = async (planId: number) => {
    if (expandedPlanId === planId) {
      setExpandedPlanId(null);
      setExpandedBundleId(null);
      resetOpState();
      return;
    }
    setExpandedPlanId(planId);
    setExpandedBundleId(null);
    resetOpState();
    if (!planDetails[planId]) {
      await fetchPlanDetail(planId);
    }
  };

  const toggleBundle = async (bundleId: number) => {
    if (expandedBundleId === bundleId) {
      setExpandedBundleId(null);
      return;
    }
    setExpandedBundleId(bundleId);
    if (!bundleDetails[bundleId]) {
      await fetchBundleDetail(bundleId);
    }
  };

  const resetOpState = () => {
    setSkippingStepId(null);
    setOverridingBundleId(null);
    setPhaseChangingPlanId(null);
    setReasonInput('');
    setNewPhaseInput('');
    setOpError(null);
  };

  const onStepComplete = async (step: StepDto) => {
    setBusy(true);
    setOpError(null);
    try {
      await completeWorkflowStep(step.stepInstanceId);
      await fetchBundleDetail(step.bundleInstanceId);
      // 刷新受影响 plan 的 stepSummary
      if (expandedPlanId) await fetchPlanDetail(expandedPlanId);
    } catch (e) {
      setOpError(e instanceof Error ? e.message : '完成失败');
    } finally {
      setBusy(false);
    }
  };

  const onStepSkipConfirm = async () => {
    if (!skippingStepId || !reasonInput.trim()) {
      setOpError('请填写跳过原因');
      return;
    }
    setBusy(true);
    setOpError(null);
    try {
      const step = await skipWorkflowStep(skippingStepId, reasonInput.trim());
      await fetchBundleDetail(step.bundleInstanceId);
      if (expandedPlanId) await fetchPlanDetail(expandedPlanId);
      resetOpState();
    } catch (e) {
      setOpError(e instanceof Error ? e.message : '跳过失败');
    } finally {
      setBusy(false);
    }
  };

  const onBundleOverrideConfirm = async () => {
    if (!overridingBundleId || !reasonInput.trim()) {
      setOpError('请填写关闭原因');
      return;
    }
    setBusy(true);
    setOpError(null);
    try {
      await overrideCloseWorkflowBundle(overridingBundleId, reasonInput.trim());
      await fetchBundleDetail(overridingBundleId);
      if (expandedPlanId) await fetchPlanDetail(expandedPlanId);
      resetOpState();
    } catch (e) {
      setOpError(e instanceof Error ? e.message : '关闭失败');
    } finally {
      setBusy(false);
    }
  };

  const onPhaseChangeConfirm = async () => {
    if (!phaseChangingPlanId || !newPhaseInput) {
      setOpError('请选择新阶段');
      return;
    }
    setBusy(true);
    setOpError(null);
    try {
      await changeWorkflowPlanPhase(
        phaseChangingPlanId,
        newPhaseInput,
        reasonInput.trim() || '医生手动变更阶段',
      );
      await fetchPlanDetail(phaseChangingPlanId);
      resetOpState();
    } catch (e) {
      setOpError(e instanceof Error ? e.message : '变更失败');
    } finally {
      setBusy(false);
    }
  };

  if (plans === null) return <LoadingView text="正在加载管理计划" />;
  if (loadError) return <ErrorView text="管理计划加载失败，请刷新重试" />;

  const activePlans = plans.filter((p) => ACTIVE_STATUSES.includes(p.status));
  const historyPlans = plans.filter((p) => !ACTIVE_STATUSES.includes(p.status));

  return (
    <div className="flex h-full flex-col bg-slate-50 pb-20">
      <div className="border-b border-slate-100 bg-white p-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-black text-slate-900">综合管理计划</h2>
            <p className="mt-1 text-xs text-slate-400">管理签约范围内居民的综合计划 · 任务执行 · 阶段变更</p>
          </div>
          <button
            onClick={() => onNavigate(PageId.WORKBENCH)}
            className="rounded-xl bg-slate-100 px-3 py-2 text-[10px] font-bold text-slate-600"
          >
            返回工作台
          </button>
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4 custom-scrollbar">
        {activePlans.length === 0 && historyPlans.length === 0 ? (
          <EmptyView text="签约范围内暂无管理计划" />
        ) : (
          <>
            {activePlans.length > 0 && (
              <div className="space-y-3">
                <p className="px-1 text-[10px] font-black text-slate-500">
                  进行中 · {activePlans.length}
                </p>
                {activePlans.map((p) => (
                  <PlanCard
                    key={p.planId}
                    plan={p}
                    detail={planDetails[p.planId] ?? null}
                    expanded={expandedPlanId === p.planId}
                    expandedBundleId={expandedBundleId}
                    bundleDetails={bundleDetails}
                    onTogglePlan={() => togglePlan(p.planId)}
                    onToggleBundle={toggleBundle}
                    skippingStepId={skippingStepId}
                    overridingBundleId={overridingBundleId}
                    phaseChangingPlanId={phaseChangingPlanId}
                    reasonInput={reasonInput}
                    setReasonInput={setReasonInput}
                    newPhaseInput={newPhaseInput}
                    setNewPhaseInput={setNewPhaseInput}
                    opError={opError}
                    busy={busy}
                    onStepComplete={onStepComplete}
                    onStepSkipStart={(stepId) => {
                      resetOpState();
                      setSkippingStepId(stepId);
                    }}
                    onStepSkipCancel={resetOpState}
                    onStepSkipConfirm={onStepSkipConfirm}
                    onBundleOverrideStart={(bundleId) => {
                      resetOpState();
                      setOverridingBundleId(bundleId);
                    }}
                    onBundleOverrideCancel={resetOpState}
                    onBundleOverrideConfirm={onBundleOverrideConfirm}
                    onPhaseChangeStart={(planId, currentPhase) => {
                      resetOpState();
                      setPhaseChangingPlanId(planId);
                      setNewPhaseInput(currentPhase ?? 'ASSESSMENT');
                    }}
                    onPhaseChangeCancel={resetOpState}
                    onPhaseChangeConfirm={onPhaseChangeConfirm}
                  />
                ))}
              </div>
            )}

            {historyPlans.length > 0 && (
              <div className="pt-2">
                <button
                  onClick={() => setShowHistory((v) => !v)}
                  className="flex w-full items-center justify-center gap-1 py-2 text-[11px] font-bold text-slate-500 hover:text-slate-700"
                >
                  <ChevronDown
                    className={`h-3 w-3 transition-transform ${showHistory ? 'rotate-180' : ''}`}
                  />
                  历史计划（{historyPlans.length}）
                </button>
                {showHistory && (
                  <div className="mt-2 space-y-3">
                    {historyPlans.map((p) => (
                      <PlanCard
                        key={p.planId}
                        plan={p}
                        detail={planDetails[p.planId] ?? null}
                        expanded={expandedPlanId === p.planId}
                        expandedBundleId={expandedBundleId}
                        bundleDetails={bundleDetails}
                        onTogglePlan={() => togglePlan(p.planId)}
                        onToggleBundle={toggleBundle}
                        readOnly
                        skippingStepId={null}
                        overridingBundleId={null}
                        phaseChangingPlanId={null}
                        reasonInput=""
                        setReasonInput={() => {}}
                        newPhaseInput=""
                        setNewPhaseInput={() => {}}
                        opError={null}
                        busy={false}
                        onStepComplete={() => {}}
                        onStepSkipStart={() => {}}
                        onStepSkipCancel={() => {}}
                        onStepSkipConfirm={() => {}}
                        onBundleOverrideStart={() => {}}
                        onBundleOverrideCancel={() => {}}
                        onBundleOverrideConfirm={() => {}}
                        onPhaseChangeStart={() => {}}
                        onPhaseChangeCancel={() => {}}
                        onPhaseChangeConfirm={() => {}}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default P25_WorkflowManagement;

// ── 子组件:PlanCard ──────────────────────────────────────────────────────

interface PlanCardProps {
  plan: PlanSummaryDto;
  detail: PlanDetailDto | null;
  expanded: boolean;
  expandedBundleId: number | null;
  bundleDetails: Record<number, BundleDetailDto>;
  readOnly?: boolean;
  skippingStepId: number | null;
  overridingBundleId: number | null;
  phaseChangingPlanId: number | null;
  reasonInput: string;
  setReasonInput: (v: string) => void;
  newPhaseInput: string;
  setNewPhaseInput: (v: string) => void;
  opError: string | null;
  busy: boolean;
  onTogglePlan: () => void;
  onToggleBundle: (bundleId: number) => void;
  onStepComplete: (step: StepDto) => void;
  onStepSkipStart: (stepId: number) => void;
  onStepSkipCancel: () => void;
  onStepSkipConfirm: () => void;
  onBundleOverrideStart: (bundleId: number) => void;
  onBundleOverrideCancel: () => void;
  onBundleOverrideConfirm: () => void;
  onPhaseChangeStart: (planId: number, currentPhase: string | null) => void;
  onPhaseChangeCancel: () => void;
  onPhaseChangeConfirm: () => void;
}

const PlanCard: React.FC<PlanCardProps> = (p) => {
  const { plan, detail, expanded, readOnly } = p;
  const stStyle = statusStyle(plan.status);
  const phaseName = phaseDisplayName(plan.currentPhase);
  const writable = !readOnly && plan.status === 'ACTIVE';

  return (
    <div className="rounded-2xl border border-slate-100 bg-white shadow-sm overflow-hidden">
      <button
        type="button"
        onClick={p.onTogglePlan}
        className="w-full p-3 flex items-start gap-3 active:bg-slate-50 transition-colors text-left"
      >
        <div className="w-10 h-10 shrink-0 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center">
          <Workflow className="w-5 h-5 text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-1 flex-wrap">
            <span className="text-[12px] font-black text-slate-900 truncate">
              {planDisplayName(plan)}
            </span>
            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${stStyle.cls}`}>
              {stStyle.text}
            </span>
            {phaseName && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-600 border border-indigo-100">
                {phaseName}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-[10px] text-slate-500">
            <UserRound className="w-3 h-3" />
            <span className="truncate">{plan.personaKey}</span>
            {plan.effectiveAt && (
              <>
                <span className="text-slate-300">·</span>
                <span>启动 {formatDate(plan.effectiveAt)}</span>
              </>
            )}
          </div>
        </div>
        <ChevronDown
          className={`w-4 h-4 shrink-0 mt-1.5 text-slate-400 transition-transform ${expanded ? 'rotate-180' : ''}`}
        />
      </button>

      {expanded && (
        <div className="border-t border-slate-100 bg-slate-50/50 px-3 py-3 space-y-3">
          {detail === null ? (
            <p className="py-3 text-center text-[11px] text-slate-400">加载详情中…</p>
          ) : (
            <>
              {/* Plan 级操作条 */}
              {writable && (
                <div className="flex items-center gap-2">
                  {p.phaseChangingPlanId === plan.planId ? (
                    <div className="flex-1 flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/50 p-2">
                      <select
                        value={p.newPhaseInput}
                        onChange={(e) => p.setNewPhaseInput(e.target.value)}
                        className="flex-1 rounded-lg border border-indigo-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-700"
                      >
                        {PHASE_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        placeholder="原因(可选)"
                        value={p.reasonInput}
                        onChange={(e) => p.setReasonInput(e.target.value)}
                        className="flex-1 rounded-lg border border-indigo-200 bg-white px-2 py-1 text-[11px] text-slate-700 placeholder:text-slate-300"
                      />
                      <button
                        onClick={p.onPhaseChangeConfirm}
                        disabled={p.busy}
                        className="rounded-lg bg-indigo-600 p-1.5 text-white hover:bg-indigo-700 disabled:opacity-50"
                      >
                        {p.busy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        onClick={p.onPhaseChangeCancel}
                        className="rounded-lg bg-slate-200 p-1.5 text-slate-600"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => p.onPhaseChangeStart(plan.planId, plan.currentPhase)}
                      className="rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-[11px] font-bold text-indigo-600 hover:bg-indigo-50"
                    >
                      变更阶段
                    </button>
                  )}
                </div>
              )}

              {p.opError && p.phaseChangingPlanId === plan.planId && (
                <p className="text-[10px] text-red-500">{p.opError}</p>
              )}

              {/* Bundle 列表 */}
              {detail.bundleSummary.length === 0 ? (
                <p className="py-3 text-center text-[11px] text-slate-400">暂无任务包</p>
              ) : (
                <div className="space-y-2">
                  {detail.bundleSummary.map((b) => (
                    <BundleSection
                      key={b.bundleInstanceId}
                      bundle={b}
                      detail={p.bundleDetails[b.bundleInstanceId] ?? null}
                      expanded={p.expandedBundleId === b.bundleInstanceId}
                      readOnly={readOnly}
                      onToggle={() => p.onToggleBundle(b.bundleInstanceId)}
                      skippingStepId={p.skippingStepId}
                      overridingBundleId={p.overridingBundleId}
                      reasonInput={p.reasonInput}
                      setReasonInput={p.setReasonInput}
                      opError={p.opError}
                      busy={p.busy}
                      onStepComplete={p.onStepComplete}
                      onStepSkipStart={p.onStepSkipStart}
                      onStepSkipCancel={p.onStepSkipCancel}
                      onStepSkipConfirm={p.onStepSkipConfirm}
                      onBundleOverrideStart={p.onBundleOverrideStart}
                      onBundleOverrideCancel={p.onBundleOverrideCancel}
                      onBundleOverrideConfirm={p.onBundleOverrideConfirm}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};

// ── 子组件:BundleSection ─────────────────────────────────────────────────

interface BundleSectionProps {
  bundle: import('../api').BundleSummaryDto;
  detail: BundleDetailDto | null;
  expanded: boolean;
  readOnly?: boolean;
  skippingStepId: number | null;
  overridingBundleId: number | null;
  reasonInput: string;
  setReasonInput: (v: string) => void;
  opError: string | null;
  busy: boolean;
  onToggle: () => void;
  onStepComplete: (step: StepDto) => void;
  onStepSkipStart: (stepId: number) => void;
  onStepSkipCancel: () => void;
  onStepSkipConfirm: () => void;
  onBundleOverrideStart: (bundleId: number) => void;
  onBundleOverrideCancel: () => void;
  onBundleOverrideConfirm: () => void;
}

const BundleSection: React.FC<BundleSectionProps> = (p) => {
  const { bundle, detail, expanded, readOnly } = p;
  const stStyle = statusStyle(bundle.status);
  const progress = bundle.completionProgressPct ?? 0;
  const { total, done, skipped } = bundle.stepSummary;
  const completedCount = done + skipped;
  const writable = !readOnly && bundle.status === 'ACTIVE';

  return (
    <div className="rounded-lg border border-slate-100 bg-white overflow-hidden">
      <button
        type="button"
        onClick={p.onToggle}
        className="w-full p-2.5 flex items-center gap-2 active:bg-slate-50 text-left"
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 mb-1">
            <span className="text-[11px] font-black text-slate-900 truncate">
              {bundleDisplayName(bundle.bundleCode)}
            </span>
            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${stStyle.cls}`}>
              {stStyle.text}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-400 to-indigo-500"
                style={{ width: `${progress}%` }}
              />
            </div>
            <span className="text-[9px] font-bold text-slate-500 shrink-0">
              {completedCount}/{total}
            </span>
          </div>
        </div>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 text-slate-400 transition-transform ${expanded ? 'rotate-180' : ''}`}
        />
      </button>

      {expanded && (
        <div className="border-t border-slate-100 bg-slate-50/30 px-2.5 py-2 space-y-1">
          {/* Bundle override-close 面板 */}
          {writable && (
            <div className="mb-2">
              {p.overridingBundleId === bundle.bundleInstanceId ? (
                <div className="flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50/50 p-2">
                  <input
                    type="text"
                    placeholder="关闭原因(必填)"
                    value={p.reasonInput}
                    onChange={(e) => p.setReasonInput(e.target.value)}
                    className="flex-1 rounded-md border border-red-200 bg-white px-2 py-1 text-[11px] text-slate-700 placeholder:text-slate-300"
                    autoFocus
                  />
                  <button
                    onClick={p.onBundleOverrideConfirm}
                    disabled={p.busy || !p.reasonInput.trim()}
                    className="rounded-md bg-red-600 p-1.5 text-white hover:bg-red-700 disabled:opacity-50"
                  >
                    {p.busy ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3 h-3" />
                    )}
                  </button>
                  <button
                    onClick={p.onBundleOverrideCancel}
                    className="rounded-md bg-slate-200 p-1.5 text-slate-600"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => p.onBundleOverrideStart(bundle.bundleInstanceId)}
                  className="w-full rounded-lg border border-red-200 bg-white px-2 py-1 text-[10px] font-bold text-red-500 hover:bg-red-50"
                >
                  提前关闭此任务包
                </button>
              )}
              {p.opError && p.overridingBundleId === bundle.bundleInstanceId && (
                <p className="mt-1 text-[10px] text-red-500">{p.opError}</p>
              )}
            </div>
          )}

          {/* Step 列表 */}
          {detail === null ? (
            <p className="py-2 text-center text-[10px] text-slate-400">加载中…</p>
          ) : detail.steps.length === 0 ? (
            <p className="py-2 text-center text-[10px] text-slate-400">暂无步骤</p>
          ) : (
            detail.steps.map((s) => (
              <StepRow
                key={s.stepInstanceId}
                step={s}
                readOnly={!!readOnly}
                skippingStepId={p.skippingStepId}
                reasonInput={p.reasonInput}
                setReasonInput={p.setReasonInput}
                opError={p.opError}
                busy={p.busy}
                onComplete={() => p.onStepComplete(s)}
                onSkipStart={() => p.onStepSkipStart(s.stepInstanceId)}
                onSkipCancel={p.onStepSkipCancel}
                onSkipConfirm={p.onStepSkipConfirm}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
};

// ── 子组件:StepRow ──────────────────────────────────────────────────────

interface StepRowProps {
  step: StepDto;
  readOnly: boolean;
  skippingStepId: number | null;
  reasonInput: string;
  setReasonInput: (v: string) => void;
  opError: string | null;
  busy: boolean;
  onComplete: () => void;
  onSkipStart: () => void;
  onSkipCancel: () => void;
  onSkipConfirm: () => void;
}

const StepRow: React.FC<StepRowProps> = (p) => {
  const { step, readOnly } = p;
  const done = step.status === 'DONE';
  const skipped = step.status === 'SKIPPED';
  const Icon = done ? CheckCircle2 : skipped ? MinusCircle : CircleDashed;
  const iconCls = done ? 'text-emerald-500' : skipped ? 'text-slate-400' : 'text-blue-400';
  const textCls = done
    ? 'text-slate-700'
    : skipped
      ? 'text-slate-400 line-through'
      : 'text-slate-800';
  const writable = !readOnly && isWritableStatus(step.status) && !done && !skipped;
  const skipping = p.skippingStepId === step.stepInstanceId;

  return (
    <div className="py-1.5">
      <div className="flex items-start gap-2">
        <Icon className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${iconCls}`} />
        <div className="flex-1 min-w-0">
          <p className={`text-[11px] font-bold ${textCls}`}>{stepDisplayName(step.stepCode)}</p>
          <div className="flex items-center gap-2 mt-0.5 text-[9px] text-slate-400">
            {step.dueAt && !done && !skipped && (
              <span className="flex items-center gap-0.5">
                <Clock className="w-2.5 h-2.5" />
                截止 {formatDate(step.dueAt)}
              </span>
            )}
            {done && step.finishedAt && <span>{formatDate(step.finishedAt)} 已完成</span>}
            {skipped && step.skippedReason && (
              <span className="truncate">跳过:{step.skippedReason}</span>
            )}
          </div>
        </div>
        {writable && !skipping && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={p.onComplete}
              disabled={p.busy}
              className="rounded-md bg-emerald-500 px-2 py-1 text-[10px] font-bold text-white hover:bg-emerald-600 disabled:opacity-50"
            >
              完成
            </button>
            <button
              onClick={p.onSkipStart}
              className="rounded-md bg-slate-200 px-2 py-1 text-[10px] font-bold text-slate-600 hover:bg-slate-300"
            >
              跳过
            </button>
          </div>
        )}
      </div>
      {skipping && (
        <div className="mt-1.5 ml-5 flex items-center gap-1.5 rounded-md border border-slate-200 bg-white p-1.5">
          <input
            type="text"
            placeholder="跳过原因(必填)"
            value={p.reasonInput}
            onChange={(e) => p.setReasonInput(e.target.value)}
            className="flex-1 rounded-md border border-slate-200 px-2 py-1 text-[10px] text-slate-700 placeholder:text-slate-300"
            autoFocus
          />
          <button
            onClick={p.onSkipConfirm}
            disabled={p.busy || !p.reasonInput.trim()}
            className="rounded-md bg-slate-600 p-1 text-white hover:bg-slate-700 disabled:opacity-50"
          >
            {p.busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle2 className="w-3 h-3" />}
          </button>
          <button
            onClick={p.onSkipCancel}
            className="rounded-md bg-slate-200 p-1 text-slate-600"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}
      {skipping && p.opError && (
        <p className="mt-1 ml-5 text-[10px] text-red-500">{p.opError}</p>
      )}
    </div>
  );
};
