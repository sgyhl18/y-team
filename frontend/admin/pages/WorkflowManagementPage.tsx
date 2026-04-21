import React, { useCallback, useEffect, useState } from 'react';
import {
  Workflow,
  X,
  ChevronDown,
  CheckCircle2,
  CircleDashed,
  MinusCircle,
  RefreshCw,
  Loader2,
  FileText,
  Activity,
  Clock,
} from 'lucide-react';
import {
  getAdminWorkflowPlans,
  getAdminWorkflowPlanDetail,
  getAdminWorkflowBundleDetail,
  getAdminWorkflowPlanChangeLog,
  getAdminWorkflowPlanEvents,
  adminCompleteWorkflowStep,
  adminSkipWorkflowStep,
  adminOverrideCloseWorkflowBundle,
  adminReactivateWorkflowBundle,
  adminCloseWorkflowPlan,
  adminChangeWorkflowPlanPhase,
  type WorkflowPlanSummaryDto,
  type WorkflowPlanDetailDto,
  type WorkflowBundleDetailDto,
  type WorkflowStepDto,
  type WorkflowPlanChangeLogDto,
  type WorkflowPlanEventDto,
  type WorkflowBundleSummaryDto,
} from '../api';
import { LoadingView, ErrorView, EmptyView } from '../../shared/StateViews';

// ── 静态映射 ────────────────────────────────────────────────────────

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
const PHASE_OPTIONS = [
  { value: 'ASSESSMENT', label: '评估期' },
  { value: 'INITIATION', label: '启动期' },
  { value: 'MAINTENANCE', label: '维持期' },
  { value: 'REVIEW', label: '复核期' },
];
const CLOSE_CODE_OPTIONS = [
  { value: 'COMPLETED', label: 'COMPLETED · 目标达成' },
  { value: 'CANCELLED', label: 'CANCELLED · 取消' },
  { value: 'TERMINATED', label: 'TERMINATED · 终止' },
];

function statusChipCls(status: string): string {
  switch (status) {
    case 'ACTIVE':
      return 'bg-blue-50 text-blue-600 border border-blue-100';
    case 'DRAFT':
      return 'bg-amber-50 text-amber-600 border border-amber-100';
    case 'COMPLETED':
      return 'bg-emerald-50 text-emerald-600 border border-emerald-100';
    case 'CANCELLED':
    case 'TERMINATED':
    case 'SUPPRESSED':
    case 'EXPIRED':
      return 'bg-gray-50 text-gray-500 border border-gray-100';
    case 'PROPOSED':
      return 'bg-indigo-50 text-indigo-600 border border-indigo-100';
    default:
      return 'bg-gray-50 text-gray-500 border border-gray-100';
  }
}

const planDisplayName = (p: { planName?: string | null; planCode: string }) =>
  p.planName ?? PLAN_NAME_MAP[p.planCode] ?? p.planCode;
const bundleDisplayName = (code: string) => BUNDLE_NAME_MAP[code] ?? code;
const stepDisplayName = (code: string) => STEP_NAME_MAP[code] ?? code;
const phaseDisplayName = (p: string | null | undefined) =>
  p ? PHASE_NAME_MAP[p] ?? p : '—';

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const h = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day} ${h}:${mi}`;
}

// ══════════════════════════════════════════════════════════════════════════
// 主页
// ══════════════════════════════════════════════════════════════════════════

const WorkflowManagementPage: React.FC = () => {
  const [items, setItems] = useState<WorkflowPlanSummaryDto[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalPlanId, setModalPlanId] = useState<number | null>(null);

  const load = useCallback(async (p: number) => {
    setLoading(true);
    try {
      const pd = await getAdminWorkflowPlans(p, 20);
      setItems(pd.content ?? []);
      setTotalPages(pd.totalPages ?? 0);
      setTotalElements(pd.totalElements ?? 0);
      setError(null);
    } catch (e: any) {
      setError(e?.message ?? '加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(page);
  }, [load, page]);

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <Workflow className="w-5 h-5 text-indigo-600" />
            Workflow 管理
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            全局综合管理计划(Plan/Bundle/Step)· 共 {totalElements} 条
          </p>
        </div>
        <button
          onClick={() => load(page)}
          className="flex items-center gap-2 bg-gray-100 hover:bg-gray-200 px-3 py-2 rounded-lg text-sm text-gray-700"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          刷新
        </button>
      </div>

      {loading && items.length === 0 ? (
        <LoadingView text="加载中..." />
      ) : error ? (
        <ErrorView text={error} />
      ) : items.length === 0 ? (
        <EmptyView text="暂无 Plan · 尝试从 Orchestrate 工具台触发生成" />
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-4 py-3 text-xs font-bold text-gray-600">Plan</th>
                <th className="text-left px-4 py-3 text-xs font-bold text-gray-600">参保人</th>
                <th className="text-left px-4 py-3 text-xs font-bold text-gray-600">状态</th>
                <th className="text-left px-4 py-3 text-xs font-bold text-gray-600">阶段</th>
                <th className="text-left px-4 py-3 text-xs font-bold text-gray-600">启动时间</th>
                <th className="text-left px-4 py-3 text-xs font-bold text-gray-600">更新时间</th>
                <th className="text-right px-4 py-3 text-xs font-bold text-gray-600">操作</th>
              </tr>
            </thead>
            <tbody>
              {items.map((p) => (
                <tr key={p.planId} className="border-b border-gray-100 hover:bg-gray-50/60">
                  <td className="px-4 py-3">
                    <div className="font-bold text-sm text-gray-900">{planDisplayName(p)}</div>
                    <div className="text-[10px] text-gray-400 font-mono">#{p.planId} · {p.planCode}</div>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-700 font-mono">{p.personaKey}</td>
                  <td className="px-4 py-3">
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${statusChipCls(p.status)}`}>
                      {p.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-700">{phaseDisplayName(p.currentPhase)}</td>
                  <td className="px-4 py-3 text-xs text-gray-500">{formatDateTime(p.effectiveAt)}</td>
                  <td className="px-4 py-3 text-xs text-gray-500">{formatDateTime(p.updatedAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => setModalPlanId(p.planId)}
                      className="text-xs bg-indigo-50 hover:bg-indigo-100 text-indigo-600 font-bold px-3 py-1.5 rounded-md"
                    >
                      查看 / 操作
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 bg-gray-50 border-t border-gray-100">
              <span className="text-xs text-gray-500">
                第 {page} / {totalPages} 页 · 共 {totalElements} 条
              </span>
              <div className="flex gap-2">
                <button
                  disabled={page === 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="text-xs px-3 py-1.5 bg-white border border-gray-200 rounded-md disabled:opacity-40 hover:bg-gray-50"
                >
                  上一页
                </button>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="text-xs px-3 py-1.5 bg-white border border-gray-200 rounded-md disabled:opacity-40 hover:bg-gray-50"
                >
                  下一页
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {modalPlanId !== null && (
        <PlanDetailModal
          planId={modalPlanId}
          onClose={() => setModalPlanId(null)}
          onChanged={() => load(page)}
        />
      )}
    </div>
  );
};

export default WorkflowManagementPage;

// ══════════════════════════════════════════════════════════════════════════
// Plan 详情 Modal
// ══════════════════════════════════════════════════════════════════════════

interface PlanDetailModalProps {
  planId: number;
  onClose: () => void;
  onChanged: () => void;
}

type Tab = 'detail' | 'audit';

const PlanDetailModal: React.FC<PlanDetailModalProps> = ({ planId, onClose, onChanged }) => {
  const [tab, setTab] = useState<Tab>('detail');
  const [detail, setDetail] = useState<WorkflowPlanDetailDto | null>(null);
  const [bundleDetails, setBundleDetails] = useState<Record<number, WorkflowBundleDetailDto>>({});
  const [expandedBundleId, setExpandedBundleId] = useState<number | null>(null);
  const [changeLog, setChangeLog] = useState<WorkflowPlanChangeLogDto[] | null>(null);
  const [events, setEvents] = useState<WorkflowPlanEventDto[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  // Plan 级操作
  const [phaseChangeOpen, setPhaseChangeOpen] = useState(false);
  const [newPhase, setNewPhase] = useState('');
  const [phaseReason, setPhaseReason] = useState('');
  const [planCloseOpen, setPlanCloseOpen] = useState(false);
  const [closeCode, setCloseCode] = useState('CANCELLED');
  const [closeReason, setCloseReason] = useState('');
  // Bundle 级操作
  const [overridingBundleId, setOverridingBundleId] = useState<number | null>(null);
  const [reactivatingBundleId, setReactivatingBundleId] = useState<number | null>(null);
  const [bundleReason, setBundleReason] = useState('');
  // Step 级操作
  const [skippingStepId, setSkippingStepId] = useState<number | null>(null);
  const [stepReason, setStepReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [opError, setOpError] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    try {
      const d = await getAdminWorkflowPlanDetail(planId);
      setDetail(d);
      setLoadError(null);
    } catch (e: any) {
      setLoadError(e?.message ?? '详情加载失败');
    }
  }, [planId]);

  const loadBundleDetail = useCallback(async (bundleId: number) => {
    try {
      const d = await getAdminWorkflowBundleDetail(bundleId);
      setBundleDetails((prev) => ({ ...prev, [bundleId]: d }));
    } catch (e) {
      console.warn('[admin-workflow] bundle detail', e);
    }
  }, []);

  const loadAudit = useCallback(async () => {
    try {
      const [cl, ev] = await Promise.all([
        getAdminWorkflowPlanChangeLog(planId),
        getAdminWorkflowPlanEvents(planId),
      ]);
      setChangeLog(cl);
      setEvents(ev);
    } catch (e: any) {
      setOpError(e?.message ?? '审计加载失败');
    }
  }, [planId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    if (tab === 'audit' && (changeLog === null || events === null)) loadAudit();
  }, [tab, changeLog, events, loadAudit]);

  const resetOp = () => {
    setPhaseChangeOpen(false);
    setPlanCloseOpen(false);
    setOverridingBundleId(null);
    setReactivatingBundleId(null);
    setSkippingStepId(null);
    setPhaseReason('');
    setCloseReason('');
    setBundleReason('');
    setStepReason('');
    setOpError(null);
  };

  const toggleBundle = (bundleId: number) => {
    if (expandedBundleId === bundleId) {
      setExpandedBundleId(null);
      return;
    }
    setExpandedBundleId(bundleId);
    if (!bundleDetails[bundleId]) loadBundleDetail(bundleId);
  };

  const onPhaseChangeConfirm = async () => {
    if (!newPhase) {
      setOpError('请选择新阶段');
      return;
    }
    setBusy(true);
    setOpError(null);
    try {
      await adminChangeWorkflowPlanPhase(planId, newPhase, phaseReason.trim() || '管理员变更阶段');
      await loadDetail();
      setChangeLog(null);
      resetOp();
      onChanged();
    } catch (e: any) {
      setOpError(e?.message ?? '阶段变更失败');
    } finally {
      setBusy(false);
    }
  };

  const onPlanCloseConfirm = async () => {
    if (!closeReason.trim()) {
      setOpError('请填写关闭原因');
      return;
    }
    setBusy(true);
    setOpError(null);
    try {
      await adminCloseWorkflowPlan(planId, closeCode, closeReason.trim());
      await loadDetail();
      setChangeLog(null);
      setEvents(null);
      resetOp();
      onChanged();
    } catch (e: any) {
      setOpError(e?.message ?? '关闭失败');
    } finally {
      setBusy(false);
    }
  };

  const onBundleOverrideConfirm = async () => {
    if (!overridingBundleId || !bundleReason.trim()) {
      setOpError('请填写关闭原因');
      return;
    }
    setBusy(true);
    setOpError(null);
    try {
      await adminOverrideCloseWorkflowBundle(overridingBundleId, bundleReason.trim());
      await Promise.all([loadDetail(), loadBundleDetail(overridingBundleId)]);
      resetOp();
      onChanged();
    } catch (e: any) {
      setOpError(e?.message ?? '关闭失败');
    } finally {
      setBusy(false);
    }
  };

  const onBundleReactivateConfirm = async () => {
    if (!reactivatingBundleId || !bundleReason.trim()) {
      setOpError('请填写重激活原因');
      return;
    }
    setBusy(true);
    setOpError(null);
    try {
      await adminReactivateWorkflowBundle(reactivatingBundleId, bundleReason.trim());
      await Promise.all([loadDetail(), loadBundleDetail(reactivatingBundleId)]);
      resetOp();
      onChanged();
    } catch (e: any) {
      setOpError(e?.message ?? '重激活失败');
    } finally {
      setBusy(false);
    }
  };

  const onStepComplete = async (step: WorkflowStepDto) => {
    setBusy(true);
    setOpError(null);
    try {
      await adminCompleteWorkflowStep(step.stepInstanceId);
      await Promise.all([loadDetail(), loadBundleDetail(step.bundleInstanceId)]);
    } catch (e: any) {
      setOpError(e?.message ?? '完成失败');
    } finally {
      setBusy(false);
    }
  };

  const onStepSkipConfirm = async () => {
    if (!skippingStepId || !stepReason.trim()) {
      setOpError('请填写跳过原因');
      return;
    }
    setBusy(true);
    setOpError(null);
    try {
      const step = await adminSkipWorkflowStep(skippingStepId, stepReason.trim());
      await Promise.all([loadDetail(), loadBundleDetail(step.bundleInstanceId)]);
      resetOp();
    } catch (e: any) {
      setOpError(e?.message ?? '跳过失败');
    } finally {
      setBusy(false);
    }
  };

  const isTerminal = detail && ['CANCELLED', 'COMPLETED', 'TERMINATED'].includes(detail.status);
  const writable = detail?.status === 'ACTIVE';

  return (
    <div
      className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 flex items-start justify-between">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shrink-0">
              <Workflow className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-bold text-gray-900">
                  {detail ? planDisplayName(detail) : `Plan #${planId}`}
                </h2>
                {detail && (
                  <>
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${statusChipCls(detail.status)}`}>
                      {detail.status}
                    </span>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-600 border border-indigo-100">
                      {phaseDisplayName(detail.currentPhase)}
                    </span>
                  </>
                )}
              </div>
              <p className="text-xs text-gray-500 mt-1">
                {detail
                  ? `#${detail.planId} · ${detail.personaKey} · 启动 ${formatDateTime(detail.effectiveAt)}`
                  : '加载中...'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-gray-100 rounded-lg">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 pt-3 border-b border-gray-100 flex gap-1">
          {(
            [
              { id: 'detail', label: '详情 / 操作', icon: Workflow },
              { id: 'audit', label: '审计轨迹', icon: FileText },
            ] as Array<{ id: Tab; label: string; icon: typeof Workflow }>
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 px-3 py-2 text-sm font-semibold border-b-2 transition-colors ${
                tab === t.id
                  ? 'text-indigo-600 border-indigo-600'
                  : 'text-gray-500 border-transparent hover:text-gray-700'
              }`}
            >
              <t.icon className="w-4 h-4" />
              {t.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {loadError ? (
            <ErrorView text={loadError} />
          ) : detail === null ? (
            <LoadingView text="加载中..." />
          ) : tab === 'detail' ? (
            <DetailTab
              detail={detail}
              bundleDetails={bundleDetails}
              expandedBundleId={expandedBundleId}
              toggleBundle={toggleBundle}
              writable={!!writable}
              isTerminal={!!isTerminal}
              phaseChangeOpen={phaseChangeOpen}
              setPhaseChangeOpen={setPhaseChangeOpen}
              newPhase={newPhase}
              setNewPhase={setNewPhase}
              phaseReason={phaseReason}
              setPhaseReason={setPhaseReason}
              onPhaseChangeConfirm={onPhaseChangeConfirm}
              planCloseOpen={planCloseOpen}
              setPlanCloseOpen={setPlanCloseOpen}
              closeCode={closeCode}
              setCloseCode={setCloseCode}
              closeReason={closeReason}
              setCloseReason={setCloseReason}
              onPlanCloseConfirm={onPlanCloseConfirm}
              overridingBundleId={overridingBundleId}
              setOverridingBundleId={setOverridingBundleId}
              reactivatingBundleId={reactivatingBundleId}
              setReactivatingBundleId={setReactivatingBundleId}
              bundleReason={bundleReason}
              setBundleReason={setBundleReason}
              onBundleOverrideConfirm={onBundleOverrideConfirm}
              onBundleReactivateConfirm={onBundleReactivateConfirm}
              skippingStepId={skippingStepId}
              setSkippingStepId={setSkippingStepId}
              stepReason={stepReason}
              setStepReason={setStepReason}
              onStepComplete={onStepComplete}
              onStepSkipConfirm={onStepSkipConfirm}
              resetOp={resetOp}
              busy={busy}
              opError={opError}
            />
          ) : (
            <AuditTab
              changeLog={changeLog}
              events={events}
            />
          )}
        </div>
      </div>
    </div>
  );
};

// ── Detail Tab ──────────────────────────────────────────────────────

interface DetailTabProps {
  detail: WorkflowPlanDetailDto;
  bundleDetails: Record<number, WorkflowBundleDetailDto>;
  expandedBundleId: number | null;
  toggleBundle: (id: number) => void;
  writable: boolean;
  isTerminal: boolean;
  // phase
  phaseChangeOpen: boolean;
  setPhaseChangeOpen: (v: boolean) => void;
  newPhase: string;
  setNewPhase: (v: string) => void;
  phaseReason: string;
  setPhaseReason: (v: string) => void;
  onPhaseChangeConfirm: () => void;
  // plan close
  planCloseOpen: boolean;
  setPlanCloseOpen: (v: boolean) => void;
  closeCode: string;
  setCloseCode: (v: string) => void;
  closeReason: string;
  setCloseReason: (v: string) => void;
  onPlanCloseConfirm: () => void;
  // bundle
  overridingBundleId: number | null;
  setOverridingBundleId: (v: number | null) => void;
  reactivatingBundleId: number | null;
  setReactivatingBundleId: (v: number | null) => void;
  bundleReason: string;
  setBundleReason: (v: string) => void;
  onBundleOverrideConfirm: () => void;
  onBundleReactivateConfirm: () => void;
  // step
  skippingStepId: number | null;
  setSkippingStepId: (v: number | null) => void;
  stepReason: string;
  setStepReason: (v: string) => void;
  onStepComplete: (step: WorkflowStepDto) => void;
  onStepSkipConfirm: () => void;
  resetOp: () => void;
  busy: boolean;
  opError: string | null;
}

const DetailTab: React.FC<DetailTabProps> = (p) => {
  const { detail, writable, isTerminal } = p;

  return (
    <div className="space-y-4">
      {/* Plan 级操作条 */}
      <div className="flex items-center gap-2 flex-wrap">
        {writable && (
          <>
            <button
              onClick={() => {
                p.resetOp();
                p.setPhaseChangeOpen(true);
                p.setNewPhase(detail.currentPhase ?? 'ASSESSMENT');
              }}
              className="text-xs bg-indigo-50 hover:bg-indigo-100 text-indigo-600 font-bold px-3 py-1.5 rounded-md"
            >
              变更阶段
            </button>
            <button
              onClick={() => {
                p.resetOp();
                p.setPlanCloseOpen(true);
              }}
              className="text-xs bg-red-50 hover:bg-red-100 text-red-600 font-bold px-3 py-1.5 rounded-md"
            >
              关闭 Plan (admin)
            </button>
          </>
        )}
        {isTerminal && (
          <span className="text-xs text-gray-500">
            Plan 已终态,无法继续操作。可通过 Orchestrate 工具台触发新 Plan。
          </span>
        )}
      </div>

      {/* Phase 变更 inline */}
      {p.phaseChangeOpen && (
        <div className="p-3 bg-indigo-50/40 border border-indigo-100 rounded-lg">
          <p className="text-xs font-bold text-indigo-700 mb-2">变更 Plan 阶段</p>
          <div className="flex items-center gap-2">
            <select
              value={p.newPhase}
              onChange={(e) => p.setNewPhase(e.target.value)}
              className="border border-gray-200 rounded-md px-2 py-1.5 text-sm"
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
              value={p.phaseReason}
              onChange={(e) => p.setPhaseReason(e.target.value)}
              className="flex-1 border border-gray-200 rounded-md px-2 py-1.5 text-sm"
            />
            <button
              onClick={p.onPhaseChangeConfirm}
              disabled={p.busy}
              className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-3 py-1.5 rounded-md disabled:opacity-50"
            >
              {p.busy ? '...' : '确认'}
            </button>
            <button onClick={p.resetOp} className="text-xs bg-gray-200 px-3 py-1.5 rounded-md">
              取消
            </button>
          </div>
          {p.opError && <p className="mt-1 text-xs text-red-500">{p.opError}</p>}
        </div>
      )}

      {/* Plan close inline */}
      {p.planCloseOpen && (
        <div className="p-3 bg-red-50/40 border border-red-100 rounded-lg">
          <p className="text-xs font-bold text-red-700 mb-2">关闭 Plan(admin only · 不可逆)</p>
          <div className="flex flex-col gap-2">
            <select
              value={p.closeCode}
              onChange={(e) => p.setCloseCode(e.target.value)}
              className="border border-gray-200 rounded-md px-2 py-1.5 text-sm"
            >
              {CLOSE_CODE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="关闭原因(必填)"
              value={p.closeReason}
              onChange={(e) => p.setCloseReason(e.target.value)}
              className="border border-gray-200 rounded-md px-2 py-1.5 text-sm"
            />
            <p className="text-[11px] text-gray-500">
              关闭后会级联关闭下属所有 ACTIVE/PROPOSED Bundle + 它们的 TODO Step,动作不可撤销。
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={p.onPlanCloseConfirm}
                disabled={p.busy || !p.closeReason.trim()}
                className="bg-red-600 hover:bg-red-700 text-white text-xs font-bold px-3 py-1.5 rounded-md disabled:opacity-50"
              >
                {p.busy ? '...' : '确认关闭'}
              </button>
              <button onClick={p.resetOp} className="text-xs bg-gray-200 px-3 py-1.5 rounded-md">
                取消
              </button>
            </div>
          </div>
          {p.opError && <p className="mt-1 text-xs text-red-500">{p.opError}</p>}
        </div>
      )}

      {/* 基本信息 */}
      <div className="grid grid-cols-2 gap-3 text-xs">
        <InfoRow label="planCode" value={detail.planCode} />
        <InfoRow label="personaKey" value={detail.personaKey} />
        <InfoRow label="approvalStatus" value={detail.approvalStatus ?? '—'} />
        <InfoRow label="ruleVersion" value={detail.ruleVersion ?? '—'} />
        <InfoRow label="closedAt" value={formatDateTime(detail.closedAt)} />
        <InfoRow label="closeReason" value={detail.closeReasonText ?? '—'} />
      </div>

      {/* Bundle 列表 */}
      <div>
        <p className="text-xs font-bold text-gray-700 mb-2">
          任务包 · {detail.bundleSummary.length} 个
        </p>
        {detail.bundleSummary.length === 0 ? (
          <EmptyView text="暂无 Bundle" />
        ) : (
          <div className="space-y-2">
            {detail.bundleSummary.map((b) => (
              <AdminBundleSection
                key={b.bundleInstanceId}
                bundle={b}
                detail={p.bundleDetails[b.bundleInstanceId] ?? null}
                expanded={p.expandedBundleId === b.bundleInstanceId}
                onToggle={() => p.toggleBundle(b.bundleInstanceId)}
                writable={writable}
                overridingBundleId={p.overridingBundleId}
                setOverridingBundleId={p.setOverridingBundleId}
                reactivatingBundleId={p.reactivatingBundleId}
                setReactivatingBundleId={p.setReactivatingBundleId}
                bundleReason={p.bundleReason}
                setBundleReason={p.setBundleReason}
                onBundleOverrideConfirm={p.onBundleOverrideConfirm}
                onBundleReactivateConfirm={p.onBundleReactivateConfirm}
                skippingStepId={p.skippingStepId}
                setSkippingStepId={p.setSkippingStepId}
                stepReason={p.stepReason}
                setStepReason={p.setStepReason}
                onStepComplete={p.onStepComplete}
                onStepSkipConfirm={p.onStepSkipConfirm}
                resetOp={p.resetOp}
                busy={p.busy}
                opError={p.opError}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const InfoRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div>
    <div className="text-[10px] text-gray-500 uppercase tracking-wider font-bold">{label}</div>
    <div className="text-sm text-gray-800 font-mono">{value}</div>
  </div>
);

// ── Bundle Section(admin 版本含 reactivate) ─────────────────────────

interface AdminBundleSectionProps {
  bundle: WorkflowBundleSummaryDto;
  detail: WorkflowBundleDetailDto | null;
  expanded: boolean;
  onToggle: () => void;
  writable: boolean;
  overridingBundleId: number | null;
  setOverridingBundleId: (v: number | null) => void;
  reactivatingBundleId: number | null;
  setReactivatingBundleId: (v: number | null) => void;
  bundleReason: string;
  setBundleReason: (v: string) => void;
  onBundleOverrideConfirm: () => void;
  onBundleReactivateConfirm: () => void;
  skippingStepId: number | null;
  setSkippingStepId: (v: number | null) => void;
  stepReason: string;
  setStepReason: (v: string) => void;
  onStepComplete: (step: WorkflowStepDto) => void;
  onStepSkipConfirm: () => void;
  resetOp: () => void;
  busy: boolean;
  opError: string | null;
}

const AdminBundleSection: React.FC<AdminBundleSectionProps> = (p) => {
  const { bundle, detail, expanded } = p;
  const progress = bundle.completionProgressPct ?? 0;
  const { total, done, skipped } = bundle.stepSummary;
  const completedCount = done + skipped;
  const bundleActive = bundle.status === 'ACTIVE';
  const bundleReactivatable = ['CANCELLED', 'COMPLETED', 'EXPIRED', 'SUPPRESSED'].includes(bundle.status);
  const canOverride = p.writable && bundleActive;
  const canReactivate = bundleReactivatable;

  return (
    <div className="rounded-lg border border-gray-200 bg-white overflow-hidden">
      <button
        type="button"
        onClick={p.onToggle}
        className="w-full p-3 flex items-center gap-2 hover:bg-gray-50 text-left"
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="text-sm font-bold text-gray-900 truncate">
              {bundleDisplayName(bundle.bundleCode)}
            </span>
            <span className="text-[10px] text-gray-400 font-mono">#{bundle.bundleInstanceId}</span>
            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${statusChipCls(bundle.status)}`}>
              {bundle.status}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-400 to-indigo-500"
                style={{ width: `${progress}%` }}
              />
            </div>
            <span className="text-[10px] font-bold text-gray-500 shrink-0">
              {completedCount}/{total}
            </span>
          </div>
        </div>
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-gray-400 transition-transform ${expanded ? 'rotate-180' : ''}`}
        />
      </button>
      {expanded && (
        <div className="border-t border-gray-100 bg-gray-50/40 px-3 py-2 space-y-2">
          {/* Bundle 级操作按钮 */}
          <div className="flex items-center gap-2 flex-wrap">
            {canOverride &&
              (p.overridingBundleId === bundle.bundleInstanceId ? (
                <div className="flex items-center gap-1.5 flex-1">
                  <input
                    type="text"
                    placeholder="关闭原因(必填)"
                    value={p.bundleReason}
                    onChange={(e) => p.setBundleReason(e.target.value)}
                    className="flex-1 border border-red-200 rounded-md px-2 py-1 text-xs"
                    autoFocus
                  />
                  <button
                    onClick={p.onBundleOverrideConfirm}
                    disabled={p.busy || !p.bundleReason.trim()}
                    className="bg-red-600 text-white text-xs px-2 py-1 rounded-md disabled:opacity-50"
                  >
                    确认
                  </button>
                  <button onClick={p.resetOp} className="bg-gray-200 text-xs px-2 py-1 rounded-md">
                    取消
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => {
                    p.resetOp();
                    p.setOverridingBundleId(bundle.bundleInstanceId);
                  }}
                  className="text-xs bg-red-50 hover:bg-red-100 text-red-600 font-bold px-2.5 py-1 rounded-md"
                >
                  提前关闭
                </button>
              ))}
            {canReactivate &&
              (p.reactivatingBundleId === bundle.bundleInstanceId ? (
                <div className="flex items-center gap-1.5 flex-1">
                  <input
                    type="text"
                    placeholder="重激活原因(必填)"
                    value={p.bundleReason}
                    onChange={(e) => p.setBundleReason(e.target.value)}
                    className="flex-1 border border-emerald-200 rounded-md px-2 py-1 text-xs"
                    autoFocus
                  />
                  <button
                    onClick={p.onBundleReactivateConfirm}
                    disabled={p.busy || !p.bundleReason.trim()}
                    className="bg-emerald-600 text-white text-xs px-2 py-1 rounded-md disabled:opacity-50"
                  >
                    确认
                  </button>
                  <button onClick={p.resetOp} className="bg-gray-200 text-xs px-2 py-1 rounded-md">
                    取消
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => {
                    p.resetOp();
                    p.setReactivatingBundleId(bundle.bundleInstanceId);
                  }}
                  className="text-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-600 font-bold px-2.5 py-1 rounded-md"
                >
                  重激活 (admin)
                </button>
              ))}
          </div>
          {p.opError &&
            (p.overridingBundleId === bundle.bundleInstanceId ||
              p.reactivatingBundleId === bundle.bundleInstanceId) && (
              <p className="text-[11px] text-red-500">{p.opError}</p>
            )}

          {/* Step 列表 */}
          {detail === null ? (
            <p className="py-2 text-center text-[11px] text-gray-400">Step 加载中…</p>
          ) : detail.steps.length === 0 ? (
            <p className="py-2 text-center text-[11px] text-gray-400">暂无步骤</p>
          ) : (
            <div className="divide-y divide-gray-100">
              {detail.steps.map((s) => (
                <AdminStepRow
                  key={s.stepInstanceId}
                  step={s}
                  writable={p.writable && bundleActive}
                  skippingStepId={p.skippingStepId}
                  stepReason={p.stepReason}
                  setStepReason={p.setStepReason}
                  setSkippingStepId={p.setSkippingStepId}
                  resetOp={p.resetOp}
                  onStepComplete={() => p.onStepComplete(s)}
                  onStepSkipConfirm={p.onStepSkipConfirm}
                  busy={p.busy}
                  opError={p.opError}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// ── Step Row(admin 版)────────────────────────────────────────────

interface AdminStepRowProps {
  step: WorkflowStepDto;
  writable: boolean;
  skippingStepId: number | null;
  stepReason: string;
  setStepReason: (v: string) => void;
  setSkippingStepId: (v: number | null) => void;
  resetOp: () => void;
  onStepComplete: () => void;
  onStepSkipConfirm: () => void;
  busy: boolean;
  opError: string | null;
}

const AdminStepRow: React.FC<AdminStepRowProps> = (p) => {
  const { step, writable } = p;
  const done = step.status === 'DONE';
  const skipped = step.status === 'SKIPPED';
  const Icon = done ? CheckCircle2 : skipped ? MinusCircle : CircleDashed;
  const iconCls = done ? 'text-emerald-500' : skipped ? 'text-gray-400' : 'text-blue-400';
  const textCls = done ? 'text-gray-700' : skipped ? 'text-gray-400 line-through' : 'text-gray-800';
  const canAct = writable && !done && !skipped;
  const skipping = p.skippingStepId === step.stepInstanceId;
  return (
    <div className="py-2">
      <div className="flex items-start gap-2">
        <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconCls}`} />
        <div className="flex-1 min-w-0">
          <p className={`text-xs font-bold ${textCls}`}>{stepDisplayName(step.stepCode)}</p>
          <div className="flex items-center gap-2 mt-0.5 text-[10px] text-gray-400">
            {step.dueAt && !done && !skipped && (
              <span className="flex items-center gap-0.5">
                <Clock className="w-2.5 h-2.5" />
                截止 {formatDateTime(step.dueAt)}
              </span>
            )}
            {done && step.finishedAt && <span>{formatDateTime(step.finishedAt)} 已完成</span>}
            {skipped && step.skippedReason && <span>跳过:{step.skippedReason}</span>}
          </div>
        </div>
        {canAct && !skipping && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={p.onStepComplete}
              disabled={p.busy}
              className="bg-emerald-500 hover:bg-emerald-600 text-white text-[11px] font-bold px-2.5 py-1 rounded-md disabled:opacity-50"
            >
              完成
            </button>
            <button
              onClick={() => {
                p.resetOp();
                p.setSkippingStepId(step.stepInstanceId);
              }}
              className="bg-gray-200 hover:bg-gray-300 text-gray-600 text-[11px] font-bold px-2.5 py-1 rounded-md"
            >
              跳过
            </button>
          </div>
        )}
      </div>
      {skipping && (
        <div className="mt-1.5 ml-6 flex items-center gap-1.5">
          <input
            type="text"
            placeholder="跳过原因(必填)"
            value={p.stepReason}
            onChange={(e) => p.setStepReason(e.target.value)}
            className="flex-1 border border-gray-200 rounded-md px-2 py-1 text-xs"
            autoFocus
          />
          <button
            onClick={p.onStepSkipConfirm}
            disabled={p.busy || !p.stepReason.trim()}
            className="bg-gray-600 hover:bg-gray-700 text-white text-xs px-2 py-1 rounded-md disabled:opacity-50"
          >
            确认
          </button>
          <button onClick={p.resetOp} className="bg-gray-200 text-xs px-2 py-1 rounded-md">
            取消
          </button>
        </div>
      )}
      {skipping && p.opError && (
        <p className="mt-1 ml-6 text-[11px] text-red-500">{p.opError}</p>
      )}
    </div>
  );
};

// ── Audit Tab ────────────────────────────────────────────────────

const AuditTab: React.FC<{
  changeLog: WorkflowPlanChangeLogDto[] | null;
  events: WorkflowPlanEventDto[] | null;
}> = ({ changeLog, events }) => {
  if (changeLog === null || events === null) return <LoadingView text="审计加载中..." />;

  return (
    <div className="space-y-4">
      {/* change-log */}
      <div>
        <div className="flex items-center gap-2 mb-2">
          <Activity className="w-4 h-4 text-indigo-600" />
          <h3 className="text-sm font-bold text-gray-800">变更日志(plan_change_log)</h3>
          <span className="text-xs text-gray-400">{changeLog.length} 条</span>
        </div>
        {changeLog.length === 0 ? (
          <p className="text-xs text-gray-400 py-3 text-center">暂无变更记录</p>
        ) : (
          <div className="bg-white border border-gray-200 rounded-lg divide-y divide-gray-100">
            {changeLog.map((c) => (
              <div key={c.planChangeId} className="px-3 py-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                      {c.changeType}
                    </span>
                    {c.reasonCode && (
                      <span className="text-[10px] text-gray-500 font-mono">{c.reasonCode}</span>
                    )}
                  </div>
                  <span className="text-[10px] text-gray-400">{formatDateTime(c.createdAt)}</span>
                </div>
                <div className="mt-1 text-xs text-gray-600">
                  {c.operatorId ?? '—'} <span className="text-gray-400">({c.operatorRole ?? '—'})</span>
                  {c.reasonText && <span className="text-gray-500">:{c.reasonText}</span>}
                </div>
                {(c.beforeStateJson || c.afterStateJson) && (
                  <details className="mt-1">
                    <summary className="text-[10px] text-gray-400 cursor-pointer hover:text-gray-600">
                      展开状态对比
                    </summary>
                    <div className="mt-1 grid grid-cols-2 gap-2 text-[10px] font-mono text-gray-600">
                      <div className="bg-gray-50 p-2 rounded">
                        <div className="text-gray-400 mb-0.5">before</div>
                        <pre className="whitespace-pre-wrap break-all">{c.beforeStateJson ?? '—'}</pre>
                      </div>
                      <div className="bg-gray-50 p-2 rounded">
                        <div className="text-gray-400 mb-0.5">after</div>
                        <pre className="whitespace-pre-wrap break-all">{c.afterStateJson ?? '—'}</pre>
                      </div>
                    </div>
                  </details>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* events */}
      <div>
        <div className="flex items-center gap-2 mb-2">
          <FileText className="w-4 h-4 text-blue-600" />
          <h3 className="text-sm font-bold text-gray-800">事件流(health_event_log · PLAN_*)</h3>
          <span className="text-xs text-gray-400">{events.length} 条</span>
        </div>
        {events.length === 0 ? (
          <p className="text-xs text-gray-400 py-3 text-center">暂无事件</p>
        ) : (
          <div className="bg-white border border-gray-200 rounded-lg divide-y divide-gray-100">
            {events.map((e) => (
              <div key={e.id} className="px-3 py-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                    {e.eventType}
                  </span>
                  <span className="text-[10px] text-gray-400">{formatDateTime(e.occurredAt)}</span>
                </div>
                <p className="mt-1 text-xs text-gray-600">{e.eventSummary}</p>
                {e.eventData && (
                  <details className="mt-1">
                    <summary className="text-[10px] text-gray-400 cursor-pointer hover:text-gray-600">
                      展开 data
                    </summary>
                    <pre className="mt-1 bg-gray-50 p-2 rounded text-[10px] font-mono text-gray-600 whitespace-pre-wrap break-all">
                      {e.eventData}
                    </pre>
                  </details>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
