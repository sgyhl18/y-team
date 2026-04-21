import React, { useEffect, useState, useCallback } from 'react';
import {
  Activity, AlertTriangle, Users, TrendingUp, CheckCircle2,
  UserX, X, ChevronRight, FileText, BookOpen,
} from 'lucide-react';
import { getMedChronic, MedChronicPatient } from '../api';
import { getPatientCareGaps, getVitals, type PatientCareGap, type VitalData } from '../../api';
import { DataLevelBadge } from '../../shared/DataLevelBadge';
import { EMPTY_MESSAGES, EmptyView, ErrorView, LoadingView } from '../../shared/StateViews';

// ─── Constants ────────────────────────────────────────────────────────────────

const RISK_LABEL: Record<string, string> = { RED: '高风险', YELLOW: '中风险', BLUE: '低风险' };
const RISK_DOT_CLS: Record<string, string> = {
  RED: 'bg-red-500', YELLOW: 'bg-amber-400', BLUE: 'bg-blue-400',
};
const RISK_BORDER_CLS: Record<string, string> = {
  RED: 'border-l-4 border-l-red-500', YELLOW: 'border-l-4 border-l-amber-400', BLUE: '',
};

// 专病队列映射：chronicTags 组合 → 队列名称
const QUEUE_LABELS: { tags: string[]; label: string; color: string }[] = [
  { tags: ['HTN', 'DM'], label: '高血压+糖尿病联合管理队列', color: 'bg-violet-50 text-violet-700' },
  { tags: ['HTN'],       label: '高血压专病管理队列',         color: 'bg-blue-50 text-blue-700' },
  { tags: ['DM'],        label: '糖尿病专病管理队列',         color: 'bg-purple-50 text-purple-700' },
];

interface ActiveGap { code: string; name: string; status: 'OVERDUE' | 'DUE' }

function toActiveGaps(items: PatientCareGap[]): ActiveGap[] {
  return items
    .filter(item => item.status === 'DUE' || item.status === 'OVERDUE')
    .map(item => ({
      code: item.gapCode,
      name: item.gapName,
      status: item.status as 'DUE' | 'OVERDUE',
    }));
}

function toBpTrend(items: VitalData[]) {
  return [...items]
    .sort((a, b) => String(b.measuredAt ?? '').localeCompare(String(a.measuredAt ?? '')))
    .slice(0, 3)
    .map(item => ({
      date: String(item.measuredAt ?? '').slice(0, 10),
      sbp: item.value1,
      dbp: item.value2 ?? 0,
    }));
}

type TabKey = '全部' | '高血压' | '糖尿病';
const TABS: TabKey[] = ['全部', '高血压', '糖尿病'];

// ─── Sub-components ───────────────────────────────────────────────────────────

const RiskDot: React.FC<{ color: 'RED' | 'YELLOW' | 'BLUE' }> = ({ color }) => (
  <span className={`inline-block w-2 h-2 rounded-full mr-1 flex-shrink-0 ${RISK_DOT_CLS[color] ?? 'bg-gray-400'}`} />
);

// Toast
interface ToastMsg { id: number; text: string }

const ToastContainer: React.FC<{ toasts: ToastMsg[] }> = ({ toasts }) => (
  <div className="fixed top-5 right-5 z-[200] flex flex-col gap-2 pointer-events-none">
    {toasts.map(t => (
      <div
        key={t.id}
        className="bg-gray-900 text-white text-sm font-medium px-4 py-2.5 rounded-lg shadow-xl
                   animate-fade-in pointer-events-auto"
      >
        {t.text}
      </div>
    ))}
  </div>
);

// ─── Drawer ───────────────────────────────────────────────────────────────────

interface DrawerProps {
  patient: MedChronicPatient | null;
  onClose: () => void;
  onGenerateWorkOrder: (p: MedChronicPatient) => void;
  onSendEdu: (p: MedChronicPatient) => void;
  onMarkLost: (p: MedChronicPatient) => void;
}

const PatientDrawer: React.FC<DrawerProps> = ({
  patient, onClose, onGenerateWorkOrder, onSendEdu, onMarkLost,
}) => {
  const [confirmLost, setConfirmLost] = useState(false);
  const [bpTrend, setBpTrend] = useState<Array<{ date: string; sbp: number; dbp: number }>>([]);
  const [activeGaps, setActiveGaps] = useState<ActiveGap[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const hasDm = (patient?.chronicTags ?? []).includes('DM');
  const hasHtn = (patient?.chronicTags ?? []).includes('HTN');

  // Reset confirm state when patient changes
  useEffect(() => { setConfirmLost(false); }, [patient?.residentId]);

  useEffect(() => {
    if (!patient?.personaKey) {
      setBpTrend([]);
      setActiveGaps([]);
      setLoadError('');
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setLoadError('');

    Promise.all([
      hasHtn ? getVitals(patient.personaKey, 'blood_pressure') : Promise.resolve([]),
      getPatientCareGaps(patient.personaKey),
    ])
      .then(([vitals, gaps]) => {
        if (cancelled) return;
        setBpTrend(toBpTrend(vitals));
        setActiveGaps(toActiveGaps(gaps));
      })
      .catch((error: any) => {
        if (cancelled) return;
        setBpTrend([]);
        setActiveGaps([]);
        setLoadError(error?.message || '数据加载失败');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [patient?.personaKey, hasHtn]);

  if (!patient) return null;

  // 专病队列
  const enrolledQueues = QUEUE_LABELS.filter(q =>
    q.tags.every(t => (patient.chronicTags ?? []).includes(t)) &&
    q.tags.length === (hasDm && hasHtn ? 2 : 1)
  );

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/30 z-[100]"
        onClick={onClose}
      />
      {/* Drawer panel */}
      <div className="fixed top-0 right-0 h-full w-[480px] bg-white shadow-2xl z-[110] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-white">
          <div>
            <h2 className="text-lg font-black text-gray-900">{patient.residentName}</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              {patient.gender} · {patient.age}岁 · {patient.teamName} · {patient.doctorName}
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 transition-colors"
          >
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">

          {/* 基本信息 + 慢病标签 + 风险 */}
          <section>
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-3">基本信息</h3>
            <div className="bg-gray-50 rounded-xl p-4 space-y-2.5">
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-500">居民ID</span>
                <span className="text-sm font-medium text-gray-800">{patient.residentId}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-500">签约状态</span>
                <span className="text-sm font-medium text-gray-800">{patient.contractStatus}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-500">慢病标签</span>
                <div className="flex gap-1.5">
                  {hasHtn && (
                    <span className="text-[11px] px-1.5 py-0.5 bg-blue-50 text-blue-700 rounded font-bold">HTN</span>
                  )}
                  {hasDm && (
                    <span className="text-[11px] px-1.5 py-0.5 bg-purple-50 text-purple-700 rounded font-bold">DM</span>
                  )}
                </div>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-500">风险等级</span>
                <span className="flex items-center text-sm font-medium text-gray-800">
                  <RiskDot color={patient.riskColor} />
                  {RISK_LABEL[patient.riskColor]}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-500">是否失访</span>
                <span className={`text-sm font-bold ${patient.lostFollowupFlag ? 'text-red-600' : 'text-emerald-600'}`}>
                  {patient.lostFollowupFlag ? '是' : '否'}
                </span>
              </div>
            </div>
          </section>

          {/* 血压趋势 */}
          {hasHtn && (
            <section>
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-3">血压趋势（近3次）</h3>
              {loading ? (
                <div className="bg-gray-50 rounded-lg px-4 py-3 text-sm text-gray-400">正在加载血压记录</div>
              ) : loadError ? (
                <div className="bg-red-50 rounded-lg px-4 py-3 text-sm text-red-500">血压记录加载失败，请稍后重试</div>
              ) : bpTrend.length > 0 ? (
                <div className="space-y-2">
                  {bpTrend.map((r, i) => {
                    const controlled = r.sbp < 140 && r.dbp < 90;
                    return (
                      <div
                        key={i}
                        className="flex items-center justify-between bg-gray-50 rounded-lg px-4 py-2.5"
                      >
                        <span className="text-xs text-gray-500">{r.date}</span>
                        <span className={`text-sm font-bold px-2 py-0.5 rounded ${
                          controlled
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-red-100 text-red-700'
                        }`}>
                          {r.sbp}/{r.dbp} mmHg
                        </span>
                        <span className={`text-xs font-medium ${controlled ? 'text-emerald-600' : 'text-red-500'}`}>
                          {controlled ? '达标' : '未达标'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-gray-400 bg-gray-50 rounded-lg px-4 py-3">暂无血压记录</p>
              )}
            </section>
          )}

          {/* HbA1c */}
          {hasDm && (
            <section>
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-3">糖化血红蛋白（HbA1c）</h3>
              <div className="bg-gray-50 rounded-xl p-4">
                {patient.lastHba1c != null ? (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-500">最新检测值</span>
                    <span className={`text-lg font-black px-3 py-1 rounded-lg ${
                      patient.hba1cControlFlag
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-red-100 text-red-700'
                    }`}>
                      {patient.lastHba1c}%
                    </span>
                    <span className={`text-sm font-bold ${
                      patient.hba1cControlFlag ? 'text-emerald-600' : 'text-red-500'
                    }`}>
                      {patient.hba1cControlFlag ? '达标（<7%）' : '未达标（≥7%）'}
                    </span>
                  </div>
                ) : (
                  <p className="text-sm text-gray-400">暂无HbA1c检测记录</p>
                )}
              </div>
            </section>
          )}

          {/* Care Gap */}
          <section>
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-3">Care Gap 汇总</h3>
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-blue-50 rounded-xl p-3 text-center">
                <p className="text-xl font-black text-blue-700">{patient.gapDueCount}</p>
                <p className="text-[11px] text-blue-500 font-medium mt-0.5">应做</p>
              </div>
              <div className="bg-red-50 rounded-xl p-3 text-center">
                <p className="text-xl font-black text-red-600">{patient.gapOverdueCount}</p>
                <p className="text-[11px] text-red-400 font-medium mt-0.5">逾期</p>
              </div>
              <div className="bg-emerald-50 rounded-xl p-3 text-center">
                <p className="text-xl font-black text-emerald-700">{patient.gapClosed30d}</p>
                <p className="text-[11px] text-emerald-500 font-medium mt-0.5">近30天关闭</p>
              </div>
            </div>
          </section>

          {/* 专病队列归属 */}
          <section>
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-3">专病队列归属</h3>
            {enrolledQueues.length > 0 ? (
              <div className="flex flex-col gap-2">
                {enrolledQueues.map(q => (
                  <span
                    key={q.label}
                    className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-2 rounded-lg ${q.color}`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-current opacity-60 flex-shrink-0" />
                    {q.label}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-gray-400 bg-gray-50 rounded-lg px-4 py-3">暂未纳入专病队列</p>
            )}
          </section>

          {/* 活跃 CARE GAP 明细 */}
          {!loading && loadError && (
            <section>
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-3">活跃 Care Gap 明细</h3>
              <p className="text-sm text-red-500 bg-red-50 rounded-lg px-4 py-3">Care Gap 加载失败，请稍后重试</p>
            </section>
          )}
          {!loading && !loadError && activeGaps.length > 0 && (
            <section>
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-3">活跃 Care Gap 明细</h3>
              <div className="space-y-2">
                {activeGaps.map(g => (
                  <div
                    key={g.code}
                    className={`flex items-center justify-between rounded-lg px-3 py-2.5 ${
                      g.status === 'OVERDUE' ? 'bg-red-50' : 'bg-blue-50'
                    }`}
                  >
                    <div>
                      <p className={`text-xs font-bold ${g.status === 'OVERDUE' ? 'text-red-700' : 'text-blue-700'}`}>
                        {g.name}
                      </p>
                      <p className="text-[10px] text-gray-400 mt-0.5 font-mono">{g.code}</p>
                    </div>
                    <span className={`text-[11px] font-bold px-2 py-0.5 rounded flex-shrink-0 ml-2 ${
                      g.status === 'OVERDUE'
                        ? 'bg-red-100 text-red-700'
                        : 'bg-blue-100 text-blue-700'
                    }`}>
                      {g.status === 'OVERDUE' ? '已逾期' : '待处理'}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
          {!loading && !loadError && activeGaps.length === 0 && (
            <section>
              <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-3">活跃 Care Gap 明细</h3>
              <p className="text-sm text-gray-400 bg-gray-50 rounded-lg px-4 py-3">当前无待处理 Care Gap</p>
            </section>
          )}

        </div>

        {/* Footer actions */}
        <div className="px-6 py-4 border-t border-gray-100 bg-white space-y-2.5">
          <button
            onClick={() => onGenerateWorkOrder(patient)}
            className="w-full flex items-center justify-center gap-2 py-2.5 bg-blue-600 hover:bg-blue-700
                       text-white font-bold text-sm rounded-xl transition-colors"
          >
            <FileText className="w-4 h-4" />
            生成随访工单
          </button>
          <button
            onClick={() => onSendEdu(patient)}
            className="w-full flex items-center justify-center gap-2 py-2.5 bg-white border border-gray-200
                       hover:bg-gray-50 text-gray-700 font-bold text-sm rounded-xl transition-colors"
          >
            <BookOpen className="w-4 h-4" />
            发送健康教育
          </button>
          {!patient.lostFollowupFlag && (
            confirmLost ? (
              <div className="flex gap-2">
                <button
                  onClick={() => { onMarkLost(patient); setConfirmLost(false); }}
                  className="flex-1 py-2.5 bg-red-600 hover:bg-red-700 text-white font-bold text-sm
                             rounded-xl transition-colors"
                >
                  确认标记失访
                </button>
                <button
                  onClick={() => setConfirmLost(false)}
                  className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-600 font-bold text-sm
                             rounded-xl transition-colors"
                >
                  取消
                </button>
              </div>
            ) : (
              <button
                onClick={() => setConfirmLost(true)}
                className="w-full flex items-center justify-center gap-2 py-2.5 bg-white border border-red-200
                           hover:bg-red-50 text-red-600 font-bold text-sm rounded-xl transition-colors"
              >
                <UserX className="w-4 h-4" />
                标记失访
              </button>
            )
          )}
        </div>
      </div>
    </>
  );
};

// ─── Main Page ────────────────────────────────────────────────────────────────

const MedChronicPage: React.FC = () => {
  const [patients, setPatients] = useState<MedChronicPatient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<TabKey>('全部');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [drawerPatient, setDrawerPatient] = useState<MedChronicPatient | null>(null);
  const [toasts, setToasts] = useState<ToastMsg[]>([]);
  let toastIdRef = React.useRef(0);

  useEffect(() => {
    setLoading(true);
    setError('');
    getMedChronic()
      .then(setPatients)
      .catch((e: any) => setError(e.message || '加载失败'))
      .finally(() => setLoading(false));
  }, []);

  // Monitor localStorage for CARE GAP evidence closure (demo: li_mother → RM001)
  useEffect(() => {
    try {
      const raw = localStorage.getItem('gryby_metric_result_li_mother');
      if (raw) {
        const data = JSON.parse(raw);
        if (data.evidenceFor && data.evidenceFor.length > 0) {
          setPatients(prev => prev.map(p =>
            p.residentId === 'RM001' ? { ...p, gapOverdueCount: 0, gapClosed30d: 3 } : p
          ));
        }
      }
    } catch { /* ignore */ }
  }, []);

  // Toast helper
  const showToast = useCallback((text: string) => {
    const id = ++toastIdRef.current;
    setToasts(prev => [...prev, { id, text }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3000);
  }, []);

  // Derived stats
  const totalCount = patients.length;
  const highRiskCount = patients.filter(p => p.riskColor === 'RED').length;
  const totalOverdue = patients.reduce((s, p) => s + p.gapOverdueCount, 0);
  const lostCount = patients.filter(p => p.lostFollowupFlag).length;

  // Filtered list
  const filtered = patients.filter(p => {
    const tabMatch =
      tab === '高血压' ? (p.chronicTags ?? []).includes('HTN')
      : tab === '糖尿病' ? (p.chronicTags ?? []).includes('DM')
      : true;
    const searchMatch = search.trim() === '' || p.residentName.includes(search.trim());
    return tabMatch && searchMatch;
  });

  // Checkbox helpers
  const allChecked = filtered.length > 0 && filtered.every(p => selected.has(p.residentId));
  const someChecked = filtered.some(p => selected.has(p.residentId));

  const toggleAll = () => {
    if (allChecked) {
      setSelected(prev => {
        const next = new Set(prev);
        filtered.forEach(p => next.delete(p.residentId));
        return next;
      });
    } else {
      setSelected(prev => {
        const next = new Set(prev);
        filtered.forEach(p => next.add(p.residentId));
        return next;
      });
    }
  };

  const toggleRow = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  // Actions
  const handleGenerateWorkOrder = async (p: MedChronicPatient) => {
    // 写 localStorage，供 MedWorkOrdersPage（管理端）和医生端 App.tsx 消费
    try {
      const activeGaps = p.personaKey
        ? toActiveGaps(await getPatientCareGaps(p.personaKey))
        : [];
      const enrolledQueues = QUEUE_LABELS
        .filter(q =>
          q.tags.every(t => (p.chronicTags ?? []).includes(t)) &&
          q.tags.length === (p.chronicTags?.includes('DM') && p.chronicTags?.includes('HTN') ? 2 : 1)
        )
        .map(q => q.label);

      const task = {
        id: `WO-FU-${Date.now()}`,
        residentId: p.residentId,
        residentName: p.residentName,
        residentAge: p.age,
        chronicTags: p.chronicTags,
        lastHba1c: p.lastHba1c,
        lastBpSbp: p.lastBpSbp,
        lastBpDbp: p.lastBpDbp,
        assignedDoctor: p.doctorName,
        teamName: p.teamName,
        gapOverdueCount: p.gapOverdueCount,
        enrolledQueues,                   // 专病队列名称列表
        activeGapCodes: activeGaps.map(g => g.code),  // 活跃 CARE GAP 代码
        activeGapDetails: activeGaps,     // 完整明细（名称 + 状态）
        overdueGapCodes: activeGaps.filter(g => g.status === 'OVERDUE').map(g => g.code),
        createdAt: new Date().toISOString(),
        personaKey: p.personaKey ?? (p.residentId === 'RM001' ? 'li_mother' : ''),
      };
      localStorage.setItem('gryby_followup_task', JSON.stringify(task));
      showToast(`已为「${p.residentName}」生成随访工单`);
    } catch {
      showToast(`「${p.residentName}」工单生成失败，请稍后重试`);
    }
  };

  const handleSendEdu = (p: MedChronicPatient) => {
    showToast(`已向「${p.residentName}」发送健康教育消息`);
  };

  const handleMarkLost = (p: MedChronicPatient) => {
    setPatients(prev =>
      prev.map(r => r.residentId === p.residentId ? { ...r, lostFollowupFlag: true } : r)
    );
    // Update drawer patient
    setDrawerPatient(prev => prev?.residentId === p.residentId ? { ...prev, lostFollowupFlag: true } : prev);
    showToast(`已将「${p.residentName}」标记为失访`);
  };

  const handleBatchWorkOrder = () => {
    if (selected.size === 0) { showToast('请先勾选患者'); return; }
    showToast(`已批量生成 ${selected.size} 条随访工单`);
    setSelected(new Set());
  };

  const handleBatchEdu = () => {
    if (selected.size === 0) { showToast('请先勾选患者'); return; }
    showToast(`已批量发送 ${selected.size} 条健康教育消息`);
    setSelected(new Set());
  };

  if (loading) return <LoadingView text="正在加载慢病患者数据" />;
  if (error) return <ErrorView text="慢病患者数据加载失败，请刷新重试" />;

  return (
    <>
      <ToastContainer toasts={toasts} />

      {drawerPatient && (
        <PatientDrawer
          patient={drawerPatient}
          onClose={() => setDrawerPatient(null)}
          onGenerateWorkOrder={handleGenerateWorkOrder}
          onSendEdu={handleSendEdu}
          onMarkLost={handleMarkLost}
        />
      )}

      <div className="p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-black text-gray-900">慢病名册</h1>
              <DataLevelBadge level="seed" />
            </div>
            <p className="text-sm text-gray-500 mt-0.5">
              高血压 / 糖尿病患者管理 · 指标控制 · Care Gap 追踪
            </p>
          </div>
          <Activity className="w-5 h-5 text-gray-400" />
        </div>

        {/* Stats cards */}
        <div className="grid grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm flex items-start gap-3">
            <div className="w-9 h-9 bg-blue-50 rounded-lg flex items-center justify-center flex-shrink-0">
              <Users className="w-4 h-4 text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-black text-gray-900">{totalCount}</p>
              <p className="text-xs font-bold text-gray-400 mt-0.5">慢病患者总数</p>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm flex items-start gap-3">
            <div className="w-9 h-9 bg-red-50 rounded-lg flex items-center justify-center flex-shrink-0">
              <AlertTriangle className="w-4 h-4 text-red-500" />
            </div>
            <div>
              <p className="text-2xl font-black text-red-600">{highRiskCount}</p>
              <p className="text-xs font-bold text-gray-400 mt-0.5">高风险</p>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm flex items-start gap-3">
            <div className="w-9 h-9 bg-amber-50 rounded-lg flex items-center justify-center flex-shrink-0">
              <TrendingUp className="w-4 h-4 text-amber-500" />
            </div>
            <div>
              <p className="text-2xl font-black text-amber-600">{totalOverdue}</p>
              <p className="text-xs font-bold text-gray-400 mt-0.5">Gap 逾期</p>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm flex items-start gap-3">
            <div className="w-9 h-9 bg-gray-100 rounded-lg flex items-center justify-center flex-shrink-0">
              <UserX className="w-4 h-4 text-gray-500" />
            </div>
            <div>
              <p className="text-2xl font-black text-gray-700">{lostCount}</p>
              <p className="text-xs font-bold text-gray-400 mt-0.5">失访</p>
            </div>
          </div>
        </div>

        {/* Table card */}
        {patients.length === 0 ? (
          <EmptyView text={EMPTY_MESSAGES.admin.lists} />
        ) : (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
          {/* Toolbar */}
          <div className="px-5 pt-5 pb-4 border-b border-gray-100 flex flex-wrap items-center gap-3">
            {/* Tabs */}
            <div className="flex gap-1">
              {TABS.map(t => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={`px-3 py-1.5 text-sm font-bold rounded-lg transition-colors ${
                    tab === t
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {/* Search */}
            <div className="flex-1 min-w-[160px] max-w-xs">
              <input
                type="text"
                placeholder="搜索居民姓名…"
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-gray-200 rounded-lg
                           focus:outline-none focus:ring-2 focus:ring-blue-300 bg-gray-50"
              />
            </div>

            {/* Batch actions */}
            {someChecked && (
              <div className="flex items-center gap-2 ml-auto">
                <span className="text-xs text-gray-500 font-medium">已选 {selected.size} 人</span>
                <button
                  onClick={handleBatchWorkOrder}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold
                             rounded-lg transition-colors flex items-center gap-1.5"
                >
                  <FileText className="w-3.5 h-3.5" />
                  批量生成随访工单
                </button>
                <button
                  onClick={handleBatchEdu}
                  className="px-3 py-1.5 bg-white border border-gray-200 hover:bg-gray-50 text-gray-700
                             text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  批量发送健康教育
                </button>
              </div>
            )}
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="px-4 py-3 bg-gray-50 w-10">
                    <input
                      type="checkbox"
                      checked={allChecked}
                      ref={el => { if (el) el.indeterminate = someChecked && !allChecked; }}
                      onChange={toggleAll}
                      className="w-4 h-4 rounded accent-blue-600 cursor-pointer"
                    />
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 bg-gray-50">居民</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 bg-gray-50">团队 / 医生</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 bg-gray-50">慢病</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 bg-gray-50">风险</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 bg-gray-50">血压</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 bg-gray-50">HbA1c</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 bg-gray-50">Care Gap</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 bg-gray-50">操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={9}>
                      <div className="flex items-center justify-center h-24 text-sm text-gray-400">
                        暂无匹配数据
                      </div>
                    </td>
                  </tr>
                ) : filtered.map(p => {
                  const isLost = p.lostFollowupFlag;
                  const isHighRisk = p.riskColor === 'RED';
                  const rowBase = isLost
                    ? 'bg-red-50'
                    : 'hover:bg-gray-50';
                  const leftBorder = isHighRisk && !isLost ? RISK_BORDER_CLS['RED'] : '';

                  return (
                    <tr
                      key={p.residentId}
                      className={`border-b border-gray-50 transition-colors ${rowBase} ${leftBorder}`}
                    >
                      {/* Checkbox */}
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={selected.has(p.residentId)}
                          onChange={() => toggleRow(p.residentId)}
                          className="w-4 h-4 rounded accent-blue-600 cursor-pointer"
                        />
                      </td>

                      {/* 居民 */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          {isLost && (
                            <span className="text-[10px] px-1.5 py-0.5 bg-red-100 text-red-600 rounded font-bold flex-shrink-0">
                              失访
                            </span>
                          )}
                          <span className="font-bold text-gray-900">{p.residentName}</span>
                        </div>
                        <div className="text-xs text-gray-400 mt-0.5">{p.gender} · {p.age}岁</div>
                      </td>

                      {/* 团队/医生 */}
                      <td className="px-4 py-3 text-xs text-gray-600">
                        <div className="font-medium">{p.teamName}</div>
                        <div className="text-gray-400 mt-0.5">{p.doctorName}</div>
                      </td>

                      {/* 慢病 */}
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {(p.chronicTags ?? []).includes('HTN') && (
                            <span className="text-[11px] px-1.5 py-0.5 bg-blue-50 text-blue-700 rounded font-bold">
                              HTN
                            </span>
                          )}
                          {(p.chronicTags ?? []).includes('DM') && (
                            <span className="text-[11px] px-1.5 py-0.5 bg-purple-50 text-purple-700 rounded font-bold">
                              DM
                            </span>
                          )}
                        </div>
                      </td>

                      {/* 风险 */}
                      <td className="px-4 py-3">
                        <span className="flex items-center text-xs text-gray-700 whitespace-nowrap">
                          <RiskDot color={p.riskColor} />
                          {RISK_LABEL[p.riskColor]}
                        </span>
                      </td>

                      {/* 血压 */}
                      <td className="px-4 py-3">
                        {p.lastBpSbp != null && p.lastBpDbp != null ? (
                          <span className={`text-xs px-1.5 py-0.5 rounded font-bold whitespace-nowrap ${
                            p.bpControlFlag
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-red-100 text-red-700'
                          }`}>
                            {p.lastBpSbp}/{p.lastBpDbp}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400">—</span>
                        )}
                        {p.lastBpSbp != null && (
                          <div className="text-[10px] mt-0.5 text-gray-400">
                            {p.bpControlFlag ? '达标' : '未达标'}
                          </div>
                        )}
                      </td>

                      {/* HbA1c */}
                      <td className="px-4 py-3">
                        {p.lastHba1c != null ? (
                          <span className={`text-xs px-1.5 py-0.5 rounded font-bold ${
                            p.hba1cControlFlag
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-red-100 text-red-700'
                          }`}>
                            {p.lastHba1c}%
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400">—</span>
                        )}
                        {p.lastHba1c != null && (
                          <div className="text-[10px] mt-0.5 text-gray-400">
                            {p.hba1cControlFlag ? '达标' : '未达标'}
                          </div>
                        )}
                      </td>

                      {/* Care Gap */}
                      <td className="px-4 py-3 text-xs whitespace-nowrap">
                        <span className="text-gray-600">{p.gapDueCount} 应做</span>
                        {p.gapOverdueCount > 0 && (
                          <span className="ml-1 text-red-600 font-bold">· {p.gapOverdueCount} 逾期</span>
                        )}
                        <div className="text-[10px] text-gray-400 mt-0.5">近30天关闭 {p.gapClosed30d}</div>
                      </td>

                      {/* 操作 */}
                      <td className="px-4 py-3">
                        <button
                          onClick={() => setDrawerPatient(p)}
                          className="flex items-center gap-1 px-3 py-1.5 bg-blue-50 hover:bg-blue-100
                                     text-blue-700 text-xs font-bold rounded-lg transition-colors"
                        >
                          详情
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Footer */}
          <div className="px-5 py-3 border-t border-gray-50 flex items-center justify-between">
            <span className="text-xs text-gray-400">
              共 {filtered.length} 条记录
              {selected.size > 0 && `，已勾选 ${selected.size} 条`}
            </span>
            <div className="flex items-center gap-2 text-xs text-gray-400">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              <span>绿色 = 指标达标</span>
              <span className="mx-1 text-gray-300">|</span>
              <span className="w-2 h-2 rounded-full bg-red-500 inline-block" />
              <span>红色 = 未达标 / 逾期</span>
            </div>
          </div>
        </div>
        )}
      </div>
    </>
  );
};

export default MedChronicPage;
