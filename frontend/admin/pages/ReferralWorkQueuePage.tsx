import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Edit3,
  Flag,
  MapPin,
  RefreshCw,
  Route,
  Send,
  Sparkles,
  Stethoscope,
  X,
  Zap,
} from 'lucide-react';
import {
  closeReferralCenterWorkOrder,
  fetchReferralWorkQueuePage,
  fetchServiceDirectory,
  markReferralCenterSpecialistDone,
  ReferralCenterReferral,
  ReferralCenterServiceItem,
  routeReferralCenterWorkOrder,
  scheduleReferralCenterWorkOrder,
  updateReferralCenterDepartment,
  updateReferralCenterFollowup,
} from '../api';
import Pagination from '../components/Pagination';

const STATUS_LABEL: Record<string, string> = {
  pending: '待分流',
  routing: '分流中',
  direct_booking: '绿色直约',
  triaging: '黄色分诊',
  fast_tracked: '红色快通',
  advice_requested: '已发A&G',
  scheduled: '已预约',
  in_progress: '就诊中',
  specialist_done: '专科完成',
  referring_back: '下转接续',
  closed: '已闭环',
};

const STATUS_CLASS: Record<string, string> = {
  pending: 'bg-slate-100 text-slate-700',
  routing: 'bg-sky-100 text-sky-700',
  direct_booking: 'bg-emerald-100 text-emerald-700',
  triaging: 'bg-amber-100 text-amber-700',
  fast_tracked: 'bg-rose-100 text-rose-700',
  advice_requested: 'bg-indigo-100 text-indigo-700',
  scheduled: 'bg-blue-100 text-blue-700',
  in_progress: 'bg-cyan-100 text-cyan-700',
  specialist_done: 'bg-violet-100 text-violet-700',
  referring_back: 'bg-orange-100 text-orange-700',
  closed: 'bg-gray-100 text-gray-600',
};

const LANE_CLASS: Record<string, string> = {
  GREEN: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  YELLOW: 'bg-amber-50 text-amber-700 border-amber-200',
  RED: 'bg-rose-50 text-rose-700 border-rose-200',
};

const URGENCY_LABEL: Record<string, string> = { urgent: '紧急', normal: '普通', routine: '常规' };

// V2.2 规则 9: urgency_level 三档（独立于 is_red_flag）
const URGENCY_LEVEL_LABEL: Record<string, string> = {
  CRITICAL: '危急',
  URGENT: '紧急',
  ROUTINE: '常规',
};

const URGENCY_LEVEL_CLASS: Record<string, string> = {
  CRITICAL: 'bg-rose-100 text-rose-700 border-rose-200',
  URGENT: 'bg-amber-100 text-amber-700 border-amber-200',
  ROUTINE: 'bg-blue-50 text-blue-700 border-blue-200',
};

// V2.2 规则 5: consult_mode 三选一
const CONSULT_MODE_LABEL: Record<string, string> = {
  OFFLINE: '线下转诊',
  REMOTE: '远程会诊',
  ADVICE: '专家建议',
};

const CONSULT_MODE_CLASS: Record<string, string> = {
  OFFLINE: 'bg-slate-100 text-slate-700 border-slate-200',
  REMOTE: 'bg-purple-50 text-purple-700 border-purple-200',
  ADVICE: 'bg-indigo-50 text-indigo-700 border-indigo-200',
};

// V2.2 B5: 改科室 reason_code 枚举（与后端 ALLOWED_DEPT_REASON_CODES 完全一致）
const DEPT_REASON_CODE_LABEL: Record<string, string> = {
  SERVICE_MISMATCH: '服务不匹配',
  CAPACITY_FULL: '无号 / 满载',
  BETTER_SPECIALTY: '更合适专科',
  PATIENT_REQUEST: '患者要求',
  OTHER: '其他',
};

const LANE_LABEL: Record<string, string> = { GREEN: '绿色直约', YELLOW: '黄色分诊', RED: '红色快通' };

const TRIAGE_LABEL: Record<string, string> = {
  direct_booking: '绿色直约',
  approved: '已批准',
  advice_requested: '请求A&G建议',
  remote_consult: '远程会诊',
};

const PATIENT_NAME: Record<string, string> = {
  li_main: '李健',
  li_father: '李长护',
  li_mother: '王双控',
  li_wife: '张安康',
  li_child: '李小朋友',
};

// V2.2 规则 9: urgency_level 排序（CRITICAL 优先，依次 URGENT/ROUTINE）
const urgencyLevelRank: Record<string, number> = {
  CRITICAL: 0,
  URGENT: 1,
  ROUTINE: 2,
};

// legacy urgency 字段排序（兼容期保留）
const urgencyRank: Record<string, number> = {
  urgent: 0,
  normal: 1,
  routine: 2,
};

const columns = [
  { key: 'pending', label: '待处理' },
  { key: 'active', label: '处理中' },
  { key: 'closed', label: '已完成' },
] as const;

type ColumnKey = typeof columns[number]['key'];

function columnKey(status: string): ColumnKey {
  if (status === 'closed') return 'closed';
  if (status === 'pending' || status === 'routing') return 'pending';
  return 'active';
}

const ReferralWorkQueuePage: React.FC = () => {
  const [items, setItems] = useState<ReferralCenterReferral[]>([]);
  const [services, setServices] = useState<ReferralCenterServiceItem[]>([]);
  const [selected, setSelected] = useState<ReferralCenterReferral | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [dateRange, setDateRange] = useState<'90d' | 'all'>('90d');
  const [filter, setFilter] = useState<string>('all');
  // V2.2 新增筛选维度
  const [urgencyFilter, setUrgencyFilter] = useState<string>('all');
  const [consultModeFilter, setConsultModeFilter] = useState<string>('all');
  const [lane, setLane] = useState<'GREEN' | 'YELLOW' | 'RED'>('GREEN');
  const [targetServiceId, setTargetServiceId] = useState<string>('');
  const [coordinatorNote, setCoordinatorNote] = useState('');
  const [triageResult, setTriageResult] = useState('direct_booking');
  const [appointmentTime, setAppointmentTime] = useState('');
  const [appointmentLocation, setAppointmentLocation] = useState('');
  const [assignedSpecialistName, setAssignedSpecialistName] = useState('');
  const [specialistReportJson, setSpecialistReportJson] = useState('');
  const [referralBackDate, setReferralBackDate] = useState('');
  const [referralBackNote, setReferralBackNote] = useState('');
  const [gpFollowupScheduled, setGpFollowupScheduled] = useState(false);
  const [error, setError] = useState('');
  // V2.2 规则 3 + B5: 改科室弹窗状态
  const [deptModalOpen, setDeptModalOpen] = useState(false);
  const [deptNewValue, setDeptNewValue] = useState('');
  const [deptReasonCode, setDeptReasonCode] = useState<string>('BETTER_SPECIALTY');
  const [deptReasonText, setDeptReasonText] = useState('');
  const [deptError, setDeptError] = useState('');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [queue, serviceList] = await Promise.all([
        fetchReferralWorkQueuePage({
          status: filter === 'all' ? undefined : filter,
          page,
          size: 100,
          dateRange,
        }),
        fetchServiceDirectory(),
      ]);
      setItems(queue.content ?? []);
      setTotalPages(queue.totalPages ?? 0);
      setTotalElements(queue.totalElements ?? 0);
      setServices(serviceList);
      return queue.content ?? [];
    } catch (err: any) {
      setError(err?.message ?? '加载失败');
      return [] as ReferralCenterReferral[];
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [filter, page, dateRange]);

  useEffect(() => {
    if (!selected) return;
    setLane((selected.lane as 'GREEN' | 'YELLOW' | 'RED') ?? (selected.status === 'fast_tracked' ? 'RED' : 'GREEN'));
    setTargetServiceId(selected.targetServiceId ? String(selected.targetServiceId) : '');
    setCoordinatorNote(selected.coordinatorNote ?? '');
    setTriageResult(selected.triageResult ?? 'direct_booking');
    setAppointmentTime(selected.appointmentTime ? selected.appointmentTime.slice(0, 16) : '');
    setAppointmentLocation(selected.appointmentLocation ?? '');
    setAssignedSpecialistName(selected.assignedSpecialistName ?? selected.suggestedSpecialistName ?? '');
    setSpecialistReportJson(selected.specialistReportJson ?? '');
    setReferralBackDate(selected.referralBackDate ?? '');
    setReferralBackNote(selected.referralBackNote ?? '');
    setGpFollowupScheduled(Boolean(selected.gpFollowupScheduled));
    // 改科室弹窗重置
    setDeptModalOpen(false);
    setDeptNewValue(selected.targetDepartment ?? '');
    setDeptReasonCode('BETTER_SPECIALTY');
    setDeptReasonText('');
    setDeptError('');
  }, [selected]);

  const grouped = useMemo(() => {
    const next = { pending: [] as ReferralCenterReferral[], active: [] as ReferralCenterReferral[], closed: [] as ReferralCenterReferral[] };
    [...items]
      .filter(item => {
        // V2.2 筛选：紧急度
        if (urgencyFilter !== 'all') {
          const level = item.urgencyLevel ?? (item.urgency === 'urgent' ? 'URGENT' : 'ROUTINE');
          if (level !== urgencyFilter) return false;
        }
        // V2.2 筛选：会诊方式
        if (consultModeFilter !== 'all' && (item.consultMode ?? 'OFFLINE') !== consultModeFilter) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        // V2.2 规则 9: 优先按 urgency_level 排序，fallback 到 legacy urgency
        const levelA = urgencyLevelRank[a.urgencyLevel ?? ''] ?? (urgencyRank[a.urgency] ?? 9);
        const levelB = urgencyLevelRank[b.urgencyLevel ?? ''] ?? (urgencyRank[b.urgency] ?? 9);
        if (levelA !== levelB) return levelA - levelB;
        // 红旗优先
        const flagA = a.isRedFlag ? 0 : 1;
        const flagB = b.isRedFlag ? 0 : 1;
        if (flagA !== flagB) return flagA - flagB;
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      })
      .forEach(item => next[columnKey(item.status)].push(item));
    return next;
  }, [items, urgencyFilter, consultModeFilter]);

  const selectedService = services.find(item => item.id === Number(targetServiceId));

  const submit = async (
    action: 'route' | 'schedule' | 'done' | 'followup' | 'close',
  ) => {
    if (!selected) return;
    setSaving(true);
    setError('');
    try {
      if (action === 'route') {
        await routeReferralCenterWorkOrder(selected.id, {
          lane,
          targetServiceId: targetServiceId ? Number(targetServiceId) : undefined,
          coordinatorNote,
          triageResult,
        });
      } else if (action === 'schedule') {
        await scheduleReferralCenterWorkOrder(selected.id, {
          appointmentTime,
          appointmentLocation,
          assignedSpecialistName,
          patientNotified: true,
        });
      } else if (action === 'done') {
        await markReferralCenterSpecialistDone(selected.id, {
          specialistReportJson,
          gpFollowupScheduled,
          referralBackDate: referralBackDate || undefined,
          referralBackNote,
          patientNotified: true,
        });
      } else if (action === 'followup') {
        await updateReferralCenterFollowup(selected.id, {
          gpFollowupScheduled,
          referralBackDate: referralBackDate || undefined,
          referralBackNote,
          patientNotified: true,
        });
      } else if (action === 'close') {
        await closeReferralCenterWorkOrder(selected.id);
      }
      const queue = await loadData();
      const refreshed = queue.find(item => item.id === selected.id) ?? null;
      setSelected(refreshed);
    } catch (err: any) {
      setError(err?.message ?? '保存失败');
    } finally {
      setSaving(false);
    }
  };

  // V2.2 规则 3 + B5: 改科室（双轨 reason_code + reason_text 必填）
  const handleUpdateDepartment = async () => {
    if (!selected) return;
    setDeptError('');
    if (!deptNewValue.trim()) {
      setDeptError('请输入新科室名称');
      return;
    }
    if (!deptReasonText.trim() || deptReasonText.trim().length < 15) {
      setDeptError('补充说明至少 15 字（用于审计与反操纵 KPI）');
      return;
    }
    setSaving(true);
    try {
      await updateReferralCenterDepartment(selected.id, {
        targetDepartment: deptNewValue.trim(),
        reasonCode: deptReasonCode as 'SERVICE_MISMATCH' | 'CAPACITY_FULL' | 'BETTER_SPECIALTY' | 'PATIENT_REQUEST' | 'OTHER',
        reasonText: deptReasonText.trim(),
      });
      setDeptModalOpen(false);
      const queue = await loadData();
      const refreshed = queue.find(item => item.id === selected.id) ?? null;
      setSelected(refreshed);
    } catch (err: any) {
      setDeptError(err?.message ?? '保存失败');
    } finally {
      setSaving(false);
    }
  };

  // 显示名：优先 urgencyLevel，fallback 到 legacy urgency
  const resolveUrgencyDisplay = (item: ReferralCenterReferral): { label: string; code: string } => {
    const level = item.urgencyLevel ?? (item.urgency === 'urgent' ? 'URGENT' : 'ROUTINE');
    return { label: URGENCY_LEVEL_LABEL[level] ?? level, code: level };
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-black uppercase tracking-[0.25em] text-slate-400">Referral Center</p>
          <h1 className="mt-2 text-2xl font-black text-slate-900">转诊与连续照护中心</h1>
          <p className="mt-1 text-sm text-slate-500">按车道分流、服务线匹配、预约协同与闭环追踪。</p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={filter}
            onChange={(e) => { setFilter(e.target.value); setPage(1); }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="all">全部状态</option>
            <option value="pending">待分流</option>
            <option value="triaging">黄色分诊</option>
            <option value="scheduled">已预约</option>
            <option value="specialist_done">专科完成</option>
            <option value="closed">已闭环</option>
          </select>
          {/* V2.2 新增筛选：紧急度 */}
          <select
            value={urgencyFilter}
            onChange={(e) => setUrgencyFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="all">全部紧急度</option>
            <option value="CRITICAL">🔴 危急</option>
            <option value="URGENT">🟡 紧急</option>
            <option value="ROUTINE">🟢 常规</option>
          </select>
          {/* V2.2 新增筛选：会诊方式 */}
          <select
            value={consultModeFilter}
            onChange={(e) => setConsultModeFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="all">全部会诊方式</option>
            <option value="OFFLINE">线下转诊</option>
            <option value="REMOTE">远程会诊</option>
            <option value="ADVICE">专家建议</option>
          </select>
          <select
            value={dateRange}
            onChange={(e) => { setDateRange(e.target.value as '90d' | 'all'); setPage(1); }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="90d">最近 90 天</option>
            <option value="all">全部</option>
          </select>
          <button
            onClick={loadData}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-slate-700"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            刷新
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-3 gap-4">
        {columns.map(column => (
          <section key={column.key} className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-black text-slate-900">{column.label}</h2>
                <p className="text-xs text-slate-400">{grouped[column.key].length} 单</p>
              </div>
              <span className="rounded-full bg-slate-100 px-2 py-1 text-[11px] font-bold text-slate-500">
                {column.key === 'pending' ? '待协作' : column.key === 'active' ? '执行中' : '闭环归档'}
              </span>
            </div>

            <div className="space-y-3">
              {grouped[column.key].map(item => (
                <button
                  key={item.id}
                  onClick={() => setSelected(item)}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left transition hover:border-slate-300 hover:bg-white"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-black text-slate-900">{PATIENT_NAME[item.patientKey] ?? item.patientKey}</p>
                      <p className="mt-1 text-xs text-slate-500">{item.targetDepartment ?? item.targetRole ?? '待定科室'}</p>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <span className={`rounded-full px-2 py-1 text-[11px] font-bold ${STATUS_CLASS[item.status] ?? STATUS_CLASS.pending}`}>
                      {STATUS_LABEL[item.status] ?? item.status}
                    </span>
                    {item.lane && (
                      <span className={`rounded-full border px-2 py-1 text-[11px] font-bold ${LANE_CLASS[item.lane] ?? 'border-slate-200 text-slate-600'}`}>
                        {LANE_LABEL[item.lane] ?? item.lane}
                      </span>
                    )}
                    {/* V2.2 规则 9: 紧急度独立 badge */}
                    {(() => {
                      const { label, code } = resolveUrgencyDisplay(item);
                      return (
                        <span className={`rounded-full border px-2 py-1 text-[11px] font-bold ${URGENCY_LEVEL_CLASS[code] ?? 'border-slate-200 text-slate-500'}`}>
                          {label}
                        </span>
                      );
                    })()}
                    {/* V2.2 规则 9: 红旗独立 badge（独立于紧急度）*/}
                    {item.isRedFlag && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-red-300 bg-red-50 px-2 py-1 text-[11px] font-black text-red-700">
                        <Flag className="h-3 w-3" />
                        红旗
                      </span>
                    )}
                    {/* V2.2 规则 5: consult_mode 轻量标记 */}
                    {item.consultMode && item.consultMode !== 'OFFLINE' && (
                      <span className={`rounded-full border px-2 py-1 text-[11px] font-bold ${CONSULT_MODE_CLASS[item.consultMode] ?? CONSULT_MODE_CLASS.OFFLINE}`}>
                        {CONSULT_MODE_LABEL[item.consultMode] ?? item.consultMode}
                      </span>
                    )}
                    {/* V2.2 B5: 改科室留痕标记 */}
                    {item.departmentModified && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-700">
                        <Edit3 className="h-3 w-3" />
                        已改科室
                      </span>
                    )}
                  </div>
                  <p className="mt-3 line-clamp-2 text-xs leading-5 text-slate-500">{item.reason || '未填写转诊原因'}</p>
                </button>
              ))}
              {!loading && grouped[column.key].length === 0 && (
                <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-10 text-center text-sm text-slate-400">
                  暂无工单
                </div>
              )}
            </div>
          </section>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white">
        <Pagination
          page={page}
          totalPages={totalPages}
          totalElements={totalElements}
          onPageChange={setPage}
        />
      </div>

      {selected && (
        <div className="fixed inset-0 z-40 flex">
          <div className="flex-1 bg-slate-900/30" onClick={() => setSelected(null)} />
          <aside className="h-full w-[520px] overflow-y-auto border-l border-slate-200 bg-white shadow-2xl">
            <div className="sticky top-0 z-10 border-b border-slate-200 bg-white px-6 py-5">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs font-mono text-slate-400">{selected.referralNo}</p>
                  <h3 className="mt-1 text-xl font-black text-slate-900">处理转诊工单</h3>
                  <p className="mt-1 text-sm text-slate-500">{PATIENT_NAME[selected.patientKey] ?? selected.patientKey} · {selected.targetDepartment ?? '待匹配科室'}</p>
                </div>
                <button onClick={() => setSelected(null)} className="rounded-xl p-2 text-slate-400 hover:bg-slate-100">
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="space-y-6 px-6 py-6">
              <section className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-black text-slate-800">
                    <AlertTriangle className="h-4 w-4 text-amber-500" />
                    基本信息
                  </div>
                  {/* V2.2 规则 3 + B5: 改科室入口按钮 */}
                  <button
                    onClick={() => setDeptModalOpen(true)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-100"
                  >
                    <Edit3 className="h-3 w-3" />
                    改科室
                  </button>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-slate-400">状态</p>
                    <p className="font-bold text-slate-800">{STATUS_LABEL[selected.status] ?? selected.status}</p>
                  </div>
                  {/* V2.2 规则 9: 紧急度（独立于红旗） */}
                  <div>
                    <p className="text-xs text-slate-400">紧急度</p>
                    <p className="font-bold text-slate-800">{resolveUrgencyDisplay(selected).label}</p>
                  </div>
                  {/* V2.2 规则 9: 红旗（独立于紧急度） */}
                  <div>
                    <p className="text-xs text-slate-400">红旗标记</p>
                    <p className={`font-bold ${selected.isRedFlag ? 'text-red-700' : 'text-slate-500'}`}>
                      {selected.isRedFlag ? '⚑ 有' : '无'}
                    </p>
                  </div>
                  {/* V2.2 规则 5: 会诊方式 */}
                  <div>
                    <p className="text-xs text-slate-400">会诊方式</p>
                    <p className="font-bold text-slate-800">
                      {CONSULT_MODE_LABEL[selected.consultMode ?? 'OFFLINE'] ?? selected.consultMode}
                      {selected.consultSlaHours && (
                        <span className="ml-1 text-[10px] text-slate-500">SLA ≤{selected.consultSlaHours}h</span>
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">目标科室</p>
                    <p className="font-bold text-slate-800">
                      {selected.targetDepartment || '未填'}
                      {selected.departmentModified && <span className="ml-1 text-[10px] text-amber-600">(已改)</span>}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">建议专家</p>
                    <p className="font-bold text-slate-800">{selected.suggestedSpecialistName || '未指定'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">创建时间</p>
                    <p className="font-bold text-slate-800">{selected.createdAt?.slice(0, 16).replace('T', ' ')}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">基层接续</p>
                    <p className="font-bold text-slate-800">
                      {selected.followupRequired ? '需接续' : '专科持续管理'}
                      {selected.followupTaskId && (
                        <span className="ml-1 text-[10px] text-emerald-600">(任务 #{selected.followupTaskId})</span>
                      )}
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-sm leading-6 text-slate-600">{selected.reason || '无转诊摘要'}</p>
                {/* V2.2 B5: 改科室历史留痕 */}
                {selected.departmentModified && selected.departmentModifiedReasonCode && (
                  <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs">
                    <p className="font-black text-amber-700">
                      改科室原因：{DEPT_REASON_CODE_LABEL[selected.departmentModifiedReasonCode] ?? selected.departmentModifiedReasonCode}
                    </p>
                    {selected.departmentModifiedReasonText && (
                      <p className="mt-1 text-amber-600">{selected.departmentModifiedReasonText}</p>
                    )}
                    {selected.departmentModifiedAt && (
                      <p className="mt-1 text-[10px] text-amber-500">
                        {selected.departmentModifiedAt.slice(0, 16).replace('T', ' ')}
                      </p>
                    )}
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-slate-200 p-4">
                <div className="flex items-center gap-2 text-sm font-black text-slate-800">
                  <Route className="h-4 w-4 text-sky-500" />
                  1. 车道分流与服务匹配
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2">
                  {(['GREEN', 'YELLOW', 'RED'] as const).map(item => (
                    <button
                      key={item}
                      onClick={() => setLane(item)}
                      className={`rounded-xl border px-3 py-2 text-sm font-bold ${lane === item ? LANE_CLASS[item] : 'border-slate-200 text-slate-500'}`}
                    >
                      {LANE_LABEL[item]}
                    </button>
                  ))}
                </div>
                <div className="mt-4 space-y-3">
                  {/* V2.2 规则 10: 红通自动匹配 fast-track 服务线提示 */}
                  {lane === 'RED' && selected.targetServiceId && selectedService?.isFastTrack && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs">
                      <div className="flex items-center gap-2">
                        <Zap className="h-3.5 w-3.5 text-rose-600" />
                        <p className="font-black text-rose-700">
                          已自动匹配 fast-track：{selectedService.serviceName}
                          {selectedService.fastTrackPriority != null && (
                            <span className="ml-1 text-[10px] text-rose-500">优先级 {selectedService.fastTrackPriority}</span>
                          )}
                        </p>
                      </div>
                      <p className="mt-1 text-rose-600">红通跳过常规审核，但不跳过服务匹配。如需切换，请直接改下面的服务线。</p>
                    </div>
                  )}
                  {lane === 'RED' && !selected.targetServiceId && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-700">
                      <div className="flex items-center gap-2">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        <p className="font-black">红通未匹配到 fast-track 服务，需人工兜底</p>
                      </div>
                      <p className="mt-1">系统自动匹配失败（可能是该科室无 fast-track 配置），请手动选择服务线或电话调度台。</p>
                    </div>
                  )}
                  <select
                    value={targetServiceId}
                    onChange={(e) => setTargetServiceId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    <option value="">选择目标服务线</option>
                    {services
                      .slice()
                      .sort((a, b) => {
                        // fast-track 优先（lane=RED 时）
                        if (lane === 'RED') {
                          const rankA = a.isFastTrack ? 0 : 1;
                          const rankB = b.isFastTrack ? 0 : 1;
                          if (rankA !== rankB) return rankA - rankB;
                          return (a.fastTrackPriority ?? 999) - (b.fastTrackPriority ?? 999);
                        }
                        return (a.department ?? '').localeCompare(b.department ?? '');
                      })
                      .map(service => (
                        <option key={service.id} value={service.id}>
                          {service.isFastTrack ? '⚡ ' : ''}{service.department} · {service.serviceName}
                        </option>
                      ))}
                  </select>
                  <select
                    value={triageResult}
                    onChange={(e) => setTriageResult(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  >
                    {Object.entries(TRIAGE_LABEL).map(([val, label]) => (
                      <option key={val} value={val}>{label}</option>
                    ))}
                  </select>
                  <textarea
                    value={coordinatorNote}
                    onChange={(e) => setCoordinatorNote(e.target.value)}
                    rows={4}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    placeholder="协调员备注：补资料、容量说明、患者沟通结果"
                  />
                  {selectedService && (
                    <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
                      <p className="font-bold text-slate-800">
                        {selectedService.serviceName}
                        {selectedService.isFastTrack && (
                          <span className="ml-2 inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[9px] font-black text-rose-700">
                            <Zap className="h-2.5 w-2.5" />
                            FAST-TRACK
                          </span>
                        )}
                      </p>
                      <p className="mt-1">{selectedService.hospitalName} · SLA {selectedService.reportSlaHours ?? 48}h</p>
                      <p className="mt-1">{selectedService.prerequisiteExams || '暂无前置检查要求'}</p>
                    </div>
                  )}
                  <button
                    onClick={() => submit('route')}
                    disabled={saving || !['pending', 'routing'].includes(selected.status)}
                    className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40"
                  >
                    <Send className="h-4 w-4" />
                    保存分流
                  </button>
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200 p-4">
                <div className="flex items-center gap-2 text-sm font-black text-slate-800">
                  <CalendarClock className="h-4 w-4 text-blue-500" />
                  2. 预约协同
                </div>
                <div className="mt-4 space-y-3">
                  <input
                    type="datetime-local"
                    value={appointmentTime}
                    onChange={(e) => setAppointmentTime(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                  <input
                    value={appointmentLocation}
                    onChange={(e) => setAppointmentLocation(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    placeholder="就诊地点"
                  />
                  <input
                    value={assignedSpecialistName}
                    onChange={(e) => setAssignedSpecialistName(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    placeholder="最终接诊专家"
                  />
                  <button
                    onClick={() => submit('schedule')}
                    disabled={saving || !appointmentTime || !appointmentLocation || !['direct_booking', 'triaging', 'fast_tracked'].includes(selected.status)}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40"
                  >
                    <Clock3 className="h-4 w-4" />
                    预约并通知患者
                  </button>
                </div>
              </section>

              <section className="rounded-2xl border border-slate-200 p-4">
                <div className="flex items-center gap-2 text-sm font-black text-slate-800">
                  <Stethoscope className="h-4 w-4 text-violet-500" />
                  3. 专科结果与回转
                </div>
                <div className="mt-4 space-y-3">
                  <textarea
                    value={specialistReportJson}
                    onChange={(e) => setSpecialistReportJson(e.target.value)}
                    rows={5}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-mono"
                    placeholder='{"summary":"调药并建议2周复诊"}'
                  />
                  <label className="flex items-center gap-2 text-sm text-slate-600">
                    <input
                      type="checkbox"
                      checked={gpFollowupScheduled}
                      onChange={(e) => setGpFollowupScheduled(e.target.checked)}
                    />
                    已安排基层接续随访
                  </label>
                  <input
                    type="date"
                    value={referralBackDate}
                    onChange={(e) => setReferralBackDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                  <textarea
                    value={referralBackNote}
                    onChange={(e) => setReferralBackNote(e.target.value)}
                    rows={3}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    placeholder="回转接续说明"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => submit('done')}
                      disabled={saving || !['scheduled', 'in_progress'].includes(selected.status)}
                      className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40"
                    >
                      <Activity className="h-4 w-4" />
                      标记专科完成
                    </button>
                    <button
                      onClick={() => submit('followup')}
                      disabled={saving || !['specialist_done', 'referring_back'].includes(selected.status)}
                      className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 disabled:opacity-40"
                    >
                      <MapPin className="h-4 w-4" />
                      更新接续状态
                    </button>
                    <button
                      onClick={() => submit('close')}
                      disabled={saving || !['specialist_done', 'referring_back'].includes(selected.status)}
                      className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-40"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      尝试闭环
                    </button>
                  </div>
                </div>
              </section>
            </div>
          </aside>
        </div>
      )}

      {/* V2.2 规则 3 + B5: 改科室弹窗（双轨 reason_code + reason_text 必填） */}
      {deptModalOpen && selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-black text-slate-900">修改目标科室</h3>
                <p className="mt-1 text-xs text-slate-500">
                  工单 {selected.referralNo} · 当前：{selected.targetDepartment ?? '未填'}
                </p>
              </div>
              <button
                onClick={() => { setDeptModalOpen(false); setDeptError(''); }}
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label className="text-xs font-black text-slate-600">新科室名称</label>
                <input
                  value={deptNewValue}
                  onChange={(e) => setDeptNewValue(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  placeholder="如：神经内科"
                />
              </div>

              <div>
                <label className="text-xs font-black text-slate-600">修改原因（必选）</label>
                <select
                  value={deptReasonCode}
                  onChange={(e) => setDeptReasonCode(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                >
                  {Object.entries(DEPT_REASON_CODE_LABEL).map(([code, label]) => (
                    <option key={code} value={code}>{label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-black text-slate-600">
                  补充说明（必填，≥15 字）
                </label>
                <textarea
                  value={deptReasonText}
                  onChange={(e) => setDeptReasonText(e.target.value)}
                  rows={4}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  placeholder="例：家医建议心内科，但病例描述高 LDL 合并甲亢，转内分泌专病门诊更合适。"
                />
                <p className="mt-1 text-[10px] text-slate-400">
                  当前 {deptReasonText.trim().length} 字 · 需要 ≥15 字用于审计与反操纵 KPI
                </p>
              </div>

              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-[11px] text-amber-700">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                  <p>
                    改科室会写入审计日志（<code>department_modified_reason_code</code> +
                    <code>department_modified_reason_text</code> 双字段），用于反操纵 KPI 统计。
                    同一张工单改 ≥2 次会触发异常告警。
                  </p>
                </div>
              </div>

              {deptError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {deptError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2">
                <button
                  onClick={() => { setDeptModalOpen(false); setDeptError(''); }}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-600"
                >
                  取消
                </button>
                <button
                  onClick={handleUpdateDepartment}
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-bold text-white disabled:opacity-40"
                >
                  <Sparkles className="h-4 w-4" />
                  {saving ? '保存中…' : '确认修改'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ReferralWorkQueuePage;
