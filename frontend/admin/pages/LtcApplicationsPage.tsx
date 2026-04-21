import React, { useState, useEffect } from 'react';
import {
  ClipboardList, AlertCircle, UserCheck, CheckCircle, ChevronDown, ChevronUp,
  X, Calendar, Upload, Download, Eye, Bell, Users
} from 'lucide-react';
import { getLtcApplicationSummary, getLtcApplicationsPage, LtcApplicationSummary } from '../api';
import { DataLevelBadge } from '../../shared/DataLevelBadge';
import { EMPTY_MESSAGES, EmptyView, ErrorView, LoadingView } from '../../shared/StateViews';
import Pagination from '../components/Pagination';

// ─── Types ────────────────────────────────────────────────────────────────────

type AppStatus = '待受理' | '待补材料' | '评估中' | '待审核' | '已通过' | '已驳回' | '已关闭';

interface Application {
  id: string;
  name: string;
  gender: string;
  age: number;
  channel: string;
  grid: string;
  applyDate: string;
  status: AppStatus;
}

const GRID_OPTIONS = [
  '杨浦区-控江路网格',
  '杨浦区-延吉路网格',
  '杨浦区-国权路网格',
  '杨浦区-五角场网格',
  '杨浦区-新江湾城',
];

const DOCTOR_OPTIONS = [
  {
    id: 'd1', name: '张建国', auto: true,
    title: '主治医师', specialty: '全科医学',
    org: 'XX社区卫生服务中心·杨浦区',
    cert: '长护险评估师认证（有效期2025-12）',
    coverage: '杨浦区控江路网格、延吉路网格',
    load: 2, completionRate: '96%',
    monthlyCount: 14, satisfaction: '4.8/5',
  },
  {
    id: 'd2', name: '李文博', auto: false,
    title: '评估师', specialty: '评估专科',
    org: 'XX医疗评估机构·杨浦区',
    cert: '长护险评估师认证（有效期2026-06）',
    coverage: '杨浦区延吉路网格、五角场网格',
    load: 0, completionRate: '98%',
    monthlyCount: 8, satisfaction: '4.9/5',
  },
  {
    id: 'd3', name: '陈静', auto: false,
    title: '主治医师', specialty: '全科医学',
    org: 'XX社区卫生服务中心·杨浦区',
    cert: '长护险评估师认证（有效期2025-09）',
    coverage: '杨浦区国权路网格、新江湾城',
    load: 1, completionRate: '94%',
    monthlyCount: 11, satisfaction: '4.7/5',
  },
  {
    id: 'd4', name: '王志远', auto: false,
    title: '评估师', specialty: '老年评估',
    org: 'XX养老评估中心·杨浦区',
    cert: '长护险评估师认证（有效期2026-03）',
    coverage: '杨浦区大连路网格、控江路网格',
    load: 3, completionRate: '91%',
    monthlyCount: 18, satisfaction: '4.6/5',
  },
];

// ─── Status Config ─────────────────────────────────────────────────────────────

const STATUS_CFG: Record<AppStatus, { cls: string }> = {
  '待受理':   { cls: 'bg-amber-100 text-amber-700' },
  '待补材料': { cls: 'bg-orange-100 text-orange-700' },
  '评估中':   { cls: 'bg-blue-100 text-blue-700' },
  '待审核':   { cls: 'bg-indigo-100 text-indigo-700' },
  '已通过':   { cls: 'bg-green-100 text-green-700' },
  '已驳回':   { cls: 'bg-red-100 text-red-600' },
  '已关闭':   { cls: 'bg-gray-100 text-gray-500' },
};

const TAB_FILTER_DEFS: { label: string; status: AppStatus | 'all' }[] = [
  { label: '全部',   status: 'all' },
  { label: '待受理', status: '待受理' },
  { label: '待补材料', status: '待补材料' },
  { label: '评估中', status: '评估中' },
  { label: '待审核', status: '待审核' },
  { label: '已通过', status: '已通过' },
  { label: '已驳回', status: '已驳回' },
  { label: '已关闭', status: '已关闭' },
];

// ─── Modal types ──────────────────────────────────────────────────────────────

type ModalType = 'intake' | 'supplement' | 'dispatch' | 'detail' | 'rejection' | 'materials' | 'import' | null;
interface ModalState { type: ModalType; appId: string; phase?: 'confirm' | 'supplement' }

// ─── Row Actions ──────────────────────────────────────────────────────────────

const RowActions: React.FC<{ app: Application; onOpen: (type: ModalType, id: string) => void }> = ({ app, onOpen }) => {
  switch (app.status) {
    case '待受理':
      return (
        <button
          onClick={() => onOpen('intake', app.id)}
          className="px-3 py-1 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700"
        >
          受理
        </button>
      );
    case '待补材料':
      return (
        <div className="flex gap-1.5">
          <button
            onClick={() => onOpen('materials', app.id)}
            className="px-3 py-1 bg-white border border-gray-200 text-gray-600 rounded-lg text-xs font-bold hover:bg-gray-50"
          >
            查看材料
          </button>
          <button
            onClick={() => onOpen('supplement', app.id)}
            className="px-3 py-1 bg-amber-50 border border-amber-200 text-amber-700 rounded-lg text-xs font-bold hover:bg-amber-100"
          >
            催办
          </button>
        </div>
      );
    case '评估中':
      return (
        <button
          onClick={() => onOpen('detail', app.id)}
          className="px-3 py-1 bg-white border border-gray-200 text-gray-600 rounded-lg text-xs font-bold hover:bg-gray-50"
        >
          查看进度
        </button>
      );
    case '待审核':
      return (
        <button
          onClick={() => onOpen('detail', app.id)}
          className="px-3 py-1 bg-indigo-600 text-white rounded-lg text-xs font-bold hover:bg-indigo-700"
        >
          审核
        </button>
      );
    case '已通过':
      return (
        <button
          onClick={() => onOpen('detail', app.id)}
          className="px-3 py-1 bg-white border border-gray-200 text-gray-600 rounded-lg text-xs font-bold hover:bg-gray-50"
        >
          查看详情
        </button>
      );
    case '已驳回':
      return (
        <button
          onClick={() => onOpen('rejection', app.id)}
          className="px-3 py-1 bg-white border border-gray-200 text-gray-600 rounded-lg text-xs font-bold hover:bg-gray-50"
        >
          查看原因
        </button>
      );
    default:
      return null;
  }
};

// ─── Component ────────────────────────────────────────────────────────────────

interface Props { onNavigate?: (page: string) => void; }

const LtcApplicationsPage: React.FC<Props> = ({ onNavigate }) => {
  const [statusFilter, setStatusFilter] = useState<AppStatus | 'all'>('all');
  const [apps, setApps] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [summary, setSummary] = useState<LtcApplicationSummary>({
    total: 0,
    pendingCount: 0,
    supplementCount: 0,
    assessingCount: 0,
    approvedCount: 0,
  });
  const [modal, setModal] = useState<ModalState>({ type: null, appId: '' });
  const [intakeChecks, setIntakeChecks] = useState({ id: true, medical: true, photo: true });
  const [intakeGrid, setIntakeGrid] = useState(GRID_OPTIONS[0]);
  const [intakeNote, setIntakeNote] = useState('');
  const [dispatchDoctor, setDispatchDoctor] = useState('d1');
  const [dispatchWindow, setDispatchWindow] = useState('2024-03-05');
  const [dispatchNote, setDispatchNote] = useState('');
  const [successBanner, setSuccessBanner] = useState('');
  const [importTab, setImportTab] = useState<'assessor' | 'nurse'>('assessor');
  const [localApplication, setLocalApplication] = useState<any>(null);
  const [showDispatchModal, setShowDispatchModal] = useState(false);
  const [selectedDoctor, setSelectedDoctor] = useState('');
  const [dispatched, setDispatched] = useState(false);

  useEffect(() => {
    const STATUS_MAP: Record<string, AppStatus> = {
      'pending': '待受理', 'PENDING': '待受理',
      'supplement': '待补材料', 'SUPPLEMENT': '待补材料',
      'assessing': '评估中', 'ASSESSING': '评估中',
      'review': '待审核', 'REVIEW': '待审核',
      'approved': '已通过', 'APPROVED': '已通过',
      'rejected': '已驳回', 'REJECTED': '已驳回',
      'closed': '已关闭', 'CLOSED': '已关闭',
    };
    const hasChinese = (s: string) => /[\u4e00-\u9fff]/.test(s);
    setLoading(true);
    setError('');
    Promise.all([
      getLtcApplicationsPage({
        status: statusFilter === 'all' ? undefined : statusFilter,
        page,
        size: 100,
      }),
      getLtcApplicationSummary(),
    ]).then(([paged, summaryData]) => {
      const mapped: Application[] = (paged.content ?? []).map(it => ({
        id: it.id,
        name: it.patientName,
        gender: '—',
        age: 0,
        channel: '参保人APP',
        grid: '—',
        applyDate: it.applyDate,
        status: STATUS_MAP[it.status] ?? (it.status as AppStatus) ?? '待受理',
      }));
      setApps(mapped.filter(m => hasChinese(m.name)));
      setTotalPages(paged.totalPages ?? 0);
      setTotalElements(paged.totalElements ?? 0);
      setSummary(summaryData);
    }).catch((e: any) => {
      setApps([]);
      setError(e.message || '加载失败');
    }).finally(() => setLoading(false));
  }, [page, statusFilter]);

  useEffect(() => {
    const raw = localStorage.getItem('gryby_ltc_application');
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      setLocalApplication(parsed);
    } catch {
      // malformed data, ignore
    }
  }, []);

  const filtered = apps;

  const openModal = (type: ModalType, appId: string) => setModal({ type, appId });
  const closeModal = () => {
    setModal({ type: null, appId: '' });
    setIntakeNote('');
  };

  const doIntake = () => {
    setApps(prev => prev.map(a =>
      a.id !== modal.appId ? a : { ...a, status: '评估中' }
    ));
    setModal({ type: 'dispatch', appId: modal.appId });
    setSuccessBanner('');
  };

  const doReturnSupplement = () => {
    setApps(prev => prev.map(a =>
      a.id !== modal.appId ? a : { ...a, status: '待补材料' }
    ));
    setModal({ type: null, appId: '' });
    showBanner('已退回申请人 · 补材料通知已推送至参保人APP');
  };

  const doDispatch = () => {
    const app = apps.find(a => a.id === modal.appId);
    const selectedDoc = DOCTOR_OPTIONS.find(d => d.id === dispatchDoctor) ?? DOCTOR_OPTIONS[0];
    if (app) {
      const taskPayload = {
        id: app.id,
        applicantName: app.name,
        applicantAge: app.age,
        assignedDoctor: selectedDoc.name,
        assignedDoctorOrg: selectedDoc.org,
        mainDisability: '申请人日常生活自理能力下降，需长护险评估',
        underlyingDiseases: [],
        dispatchedAt: new Date().toISOString(),
        serviceWindow: dispatchWindow,
        dispatchNote: dispatchNote.trim() || '',
      };
      try {
        localStorage.setItem('gryby_ltc_assessment_task', JSON.stringify(taskPayload));
      } catch {
        // ignore storage errors
      }
    }
    closeModal();
    showBanner(`评估已派单 · ${selectedDoc.name}医生将于服务窗口内上门评估`);
  };

  const showBanner = (msg: string) => {
    setSuccessBanner(msg);
    setTimeout(() => setSuccessBanner(''), 4000);
  };

  const currentApp = apps.find(a => a.id === modal.appId);

  if (loading) return <LoadingView text="正在加载通用列表" />;
  if (error) return <ErrorView text="通用列表加载失败，请刷新重试" />;

  return (
    <div className="p-6 space-y-5">
      {/* Success banner */}
      {successBanner && (
        <div className="fixed top-5 right-5 z-50 bg-green-600 text-white px-5 py-3 rounded-xl shadow-lg text-sm font-bold flex items-center gap-2">
          <CheckCircle className="w-4 h-4" /> {successBanner}
        </div>
      )}

      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-black text-gray-900">申请单管理</h2>
            <DataLevelBadge level="seed" />
          </div>
          <p className="text-sm text-gray-400 mt-0.5">长护险申请、受理与评估调度</p>
        </div>
        <button
          onClick={() => setModal({ type: 'import', appId: '' })}
          className="flex items-center gap-2 bg-white border border-gray-200 text-gray-700 rounded-lg px-4 py-2 text-sm font-bold hover:bg-gray-50 transition-colors shadow-sm"
        >
          <Users className="w-4 h-4 text-gray-500" />
          导入人员
        </button>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: '待受理',   value: `${summary.pendingCount}件`,  color: 'text-amber-600',  bg: 'bg-amber-50',  Icon: ClipboardList },
          { label: '待补材料', value: `${summary.supplementCount}件`,  color: 'text-orange-600', bg: 'bg-orange-50', Icon: AlertCircle },
          { label: '评估中',   value: `${summary.assessingCount}件`, color: 'text-blue-600',   bg: 'bg-blue-50',   Icon: UserCheck },
          { label: '累计通过', value: `${summary.approvedCount}件`, color: 'text-green-600',  bg: 'bg-green-50',  Icon: CheckCircle },
        ].map(({ label, value, color, bg, Icon }) => (
          <div key={label} className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 flex items-center gap-4">
            <div className={`w-10 h-10 rounded-xl ${bg} flex items-center justify-center shrink-0`}>
              <Icon className={`w-5 h-5 ${color}`} />
            </div>
            <div>
              <p className="text-xs text-gray-400">{label}</p>
              <p className={`text-xl font-black ${color}`}>{value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Filter tabs */}
      <div className="flex items-center gap-1.5 flex-wrap">
        {TAB_FILTER_DEFS.map(({ label, status }) => {
          const count = status === 'all'
            ? summary.total
            : status === '待受理'
              ? summary.pendingCount
              : status === '待补材料'
                ? summary.supplementCount
                : status === '评估中'
                  ? summary.assessingCount
                  : status === '已通过'
                    ? summary.approvedCount
                    : apps.filter(a => a.status === status).length;
          return (
          <button
            key={status}
            onClick={() => {
              setStatusFilter(status);
              setPage(1);
            }}
            className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
              statusFilter === status
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white border-gray-200 text-gray-500 hover:bg-gray-50'
            }`}
          >
            {label}({count})
          </button>
          );
        })}
      </div>

      {/* New application from patient app */}
      {localApplication && !dispatched && (
        <div className="mb-4 p-4 bg-purple-50 border border-purple-200 rounded-xl">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 bg-purple-500 rounded-full animate-pulse inline-block" />
              <span className="text-sm font-black text-purple-800">新申请（来自参保人端）</span>
            </div>
            <span className="text-xs text-purple-500">
              {localApplication.applyDate ? new Date(localApplication.applyDate).toLocaleString('zh-CN') : '—'}
            </span>
          </div>
          <div className="space-y-1 text-xs text-purple-700 mb-3">
            <p><span className="font-bold">申请人：</span>{localApplication.applicantName}，{localApplication.applicantAge}岁</p>
            <p><span className="font-bold">失能描述：</span>{localApplication.mainDisability}</p>
            <p><span className="font-bold">基础疾病：</span>{localApplication.underlyingDiseases?.join('、') ?? '—'}</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => {
                localStorage.removeItem('gryby_ltc_application');
                setLocalApplication(null);
              }}
              className="flex-1 py-2 bg-white border border-slate-200 text-slate-600 text-xs font-bold rounded-lg"
            >
              驳回
            </button>
            <button
              onClick={() => setShowDispatchModal(true)}
              className="flex-1 py-2 bg-purple-600 text-white text-xs font-bold rounded-lg"
            >
              受理并派单
            </button>
          </div>
        </div>
      )}

      {dispatched && (
        <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-700 font-bold">
          ✅ 申请已受理，评估任务已派单至医生端
        </div>
      )}

      {/* Table */}
      {apps.length === 0 ? (
        <EmptyView text={EMPTY_MESSAGES.admin.lists} />
      ) : (
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50">
            <tr>
              {['申请编号', '申请人', '性别年龄', '申请渠道', '所在网格', '申请时间', '当前状态', '操作'].map(h => (
                <th key={h} className="px-4 py-3 text-xs font-bold text-gray-400 uppercase tracking-wider text-left whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {filtered.map(app => (
              <tr key={app.id} className="hover:bg-gray-50 transition-colors">
                <td className="px-4 py-3 font-mono text-xs text-blue-600 font-bold whitespace-nowrap">{app.id}</td>
                <td className="px-4 py-3 font-bold text-gray-900">{app.name}</td>
                <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{app.gender}{app.age}岁</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                    app.channel === 'CS导入' ? 'bg-purple-100 text-purple-700' : 'bg-sky-100 text-sky-700'
                  }`}>
                    {app.channel}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-gray-500">{app.grid}</td>
                <td className="px-4 py-3 text-xs text-gray-400 whitespace-nowrap">{app.applyDate}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${(STATUS_CFG[app.status] ?? STATUS_CFG['待受理']).cls}`}>
                    {app.status}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <RowActions app={app} onOpen={openModal} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pagination
          page={page}
          totalPages={totalPages}
          totalElements={totalElements}
          onPageChange={setPage}
        />
      </div>
      )}

      {/* ── Intake Modal ──────────────────────────────────────────────────────── */}
      {modal.type === 'intake' && currentApp && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-gray-900">受理申请 — {currentApp.id}</h3>
              <button onClick={closeModal} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
            </div>

            {/* Material verification */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">材料核验</p>
              <div className="bg-gray-50 rounded-xl p-4 space-y-2.5">
                {[
                  { key: 'id' as const,      label: '身份证明' },
                  { key: 'medical' as const, label: '医疗诊断' },
                  { key: 'photo' as const,   label: '照片' },
                ].map(({ key, label }) => (
                  <label key={key} className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={intakeChecks[key]}
                      onChange={e => setIntakeChecks(prev => ({ ...prev, [key]: e.target.checked }))}
                      className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-sm text-gray-700">{label}</span>
                    {intakeChecks[key] && <span className="text-[10px] text-green-600 font-bold bg-green-50 px-2 py-0.5 rounded-full">已核验 ✓</span>}
                  </label>
                ))}
              </div>
            </div>

            {/* Uploaded materials summary */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">查看材料</p>
              <div className="bg-gray-50 rounded-xl px-4 py-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Eye className="w-4 h-4 text-gray-400" />
                  <span className="text-sm text-gray-700">已上传材料：<span className="font-bold text-gray-900">3份</span></span>
                </div>
                <button
                  onClick={() => setModal({ type: 'materials', appId: modal.appId })}
                  className="text-xs text-blue-600 hover:text-blue-800 font-bold flex items-center gap-1"
                >
                  查看全部材料 ↗
                </button>
              </div>
            </div>

            {/* Grid assignment */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">网格分配</p>
              <select
                value={intakeGrid}
                onChange={e => setIntakeGrid(e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              >
                {GRID_OPTIONS.map(g => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>

            {/* Notes */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">备注</p>
              <textarea
                value={intakeNote}
                onChange={e => setIntakeNote(e.target.value)}
                placeholder="可选备注..."
                rows={2}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </div>

            <div className="flex gap-3">
              <button
                onClick={doReturnSupplement}
                className="flex-1 py-2.5 border border-orange-300 text-orange-600 rounded-xl text-sm font-bold hover:bg-orange-50"
              >
                退回补材料
              </button>
              <button
                onClick={doIntake}
                className="flex-1 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700"
              >
                受理通过 → 派评估
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Return Supplement Modal ────────────────────────────────────────────── */}
      {modal.type === 'supplement' && currentApp && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-gray-900">补材料详情 — {currentApp.id}</h3>
              <button onClick={closeModal} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="bg-orange-50 border border-orange-100 rounded-xl p-4 space-y-2.5">
              <p className="text-xs font-bold text-orange-700 mb-3">缺失材料项目</p>
              {['医疗诊断证明（需盖章版本）', '近期体检报告（3个月内）'].map(item => (
                <div key={item} className="flex items-center gap-2">
                  <AlertCircle className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                  <span className="text-sm text-orange-800">{item}</span>
                </div>
              ))}
            </div>
            <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-blue-500 shrink-0" />
              <p className="text-xs text-blue-700 font-bold">确认后将推送催办通知至参保人APP</p>
            </div>
            <div className="flex gap-3">
              <button onClick={closeModal} className="flex-1 py-2.5 border border-gray-200 rounded-xl text-sm font-bold text-gray-600 hover:bg-gray-50">取消</button>
              <button
                onClick={() => { closeModal(); showBanner('催办通知已推送至参保人APP'); }}
                className="flex-1 py-2.5 bg-amber-500 text-white rounded-xl text-sm font-bold hover:bg-amber-600"
              >
                催办
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Dispatch Modal ────────────────────────────────────────────────────── */}
      {modal.type === 'dispatch' && currentApp && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-gray-900">评估派单 — {currentApp.id}</h3>
              <button onClick={closeModal} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
            </div>

            {/* Doctor assignment */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">医生分配</p>
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {DOCTOR_OPTIONS.map(doc => (
                  <div
                    key={doc.id}
                    onClick={() => setDispatchDoctor(doc.id)}
                    className={`p-3 rounded-xl border cursor-pointer transition-colors ${
                      dispatchDoctor === doc.id ? 'border-blue-400 bg-blue-50' : 'border-gray-100 hover:bg-gray-50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-3 flex-1 min-w-0">
                        {/* Avatar */}
                        <div className="w-9 h-9 rounded-xl bg-blue-600 text-white text-sm font-black flex items-center justify-center shrink-0">
                          {doc.name[0]}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-sm text-gray-900">{doc.name}</span>
                            {doc.auto && (
                              <span className="text-[10px] bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
                                智能匹配 <span className="w-1.5 h-1.5 rounded-full bg-green-500 inline-block" />
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-gray-500 mt-0.5">{doc.title} · {doc.specialty}</p>
                          <p className="text-xs text-gray-400 mt-0.5 truncate">所属机构：{doc.org}</p>
                          <p className="text-xs text-gray-400 mt-0.5 truncate">评估资质：{doc.cert}</p>
                          <p className="text-xs text-gray-400 mt-0.5 truncate">服务范围：{doc.coverage}</p>
                          <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                            <span className="text-xs font-bold text-gray-600">当前负荷：{doc.load}单在途</span>
                            <span className="text-xs text-gray-400">|</span>
                            <span className="text-xs text-gray-600">评估完成率：{doc.completionRate}</span>
                            <span className="text-xs text-gray-400">|</span>
                            <span className="text-xs text-gray-600">本月{doc.monthlyCount}次</span>
                            <span className="text-xs text-gray-400">|</span>
                            <span className="text-xs text-gray-600">满意度：{doc.satisfaction}</span>
                          </div>
                        </div>
                      </div>
                      {dispatchDoctor === doc.id && <CheckCircle className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Service window */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">上门服务窗口</p>
              <div className="flex gap-3 items-center">
                <Calendar className="w-4 h-4 text-gray-400 shrink-0" />
                <input
                  type="date"
                  value={dispatchWindow}
                  onChange={e => setDispatchWindow(e.target.value)}
                  className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                />
              </div>
              <div className="flex gap-3 items-center text-xs text-gray-400">
                <span className="bg-amber-50 text-amber-700 border border-amber-100 px-3 py-1.5 rounded-lg font-bold">
                  SLA：受理后48小时内完成接单
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">备注</p>
              <textarea
                value={dispatchNote}
                onChange={e => setDispatchNote(e.target.value)}
                placeholder="可选备注..."
                rows={2}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </div>

            <div className="flex gap-3">
              <button onClick={closeModal} className="flex-1 py-2.5 border border-gray-200 rounded-xl text-sm font-bold text-gray-600 hover:bg-gray-50">稍后派单</button>
              <button
                onClick={doDispatch}
                className="flex-1 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700"
              >
                确认派单
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Materials Modal ───────────────────────────────────────────────────── */}
      {modal.type === 'materials' && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-gray-900">
                申请材料查看 — {modal.appId || 'APP-2024-0894'}
              </h3>
              <button onClick={closeModal} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
            </div>

            {/* Materials list */}
            <div className="space-y-2.5">
              {[
                { name: '身份证明', uploaded: true },
                { name: '户籍证明', uploaded: true },
                { name: '医疗诊断证明', uploaded: false },
                { name: '近期照片', uploaded: false },
              ].map(({ name, uploaded }) => (
                <div key={name} className={`flex items-center justify-between rounded-xl px-4 py-3 ${uploaded ? 'bg-green-50 border border-green-100' : 'bg-amber-50 border border-amber-100'}`}>
                  <div className="flex items-center gap-2.5">
                    {uploaded
                      ? <CheckCircle className="w-4 h-4 text-green-500 shrink-0" />
                      : <X className="w-4 h-4 text-amber-500 shrink-0" />
                    }
                    <div>
                      <p className={`text-sm font-bold ${uploaded ? 'text-green-800' : 'text-amber-800'}`}>{name}</p>
                      <p className={`text-xs ${uploaded ? 'text-green-600' : 'text-amber-600'}`}>{uploaded ? '已上传' : '缺失'}</p>
                    </div>
                  </div>
                  {uploaded ? (
                    <button className="text-xs text-blue-600 hover:text-blue-800 font-bold flex items-center gap-1 bg-white border border-blue-100 px-3 py-1 rounded-lg">
                      <Eye className="w-3.5 h-3.5" />
                      预览
                    </button>
                  ) : (
                    <button
                      onClick={() => { closeModal(); showBanner('催办通知已推送至参保人APP'); }}
                      className="text-xs text-amber-700 hover:text-amber-900 font-bold flex items-center gap-1 bg-amber-100 border border-amber-200 px-3 py-1 rounded-lg"
                    >
                      <Bell className="w-3.5 h-3.5" />
                      催办
                    </button>
                  )}
                </div>
              ))}
            </div>

            {/* Missing notice */}
            <div className="bg-orange-50 border border-orange-100 rounded-xl px-4 py-3">
              <p className="text-xs text-orange-700 font-bold">以上2项材料待补充，将推送提醒至参保人APP</p>
            </div>

            <div className="flex gap-3">
              <button onClick={closeModal} className="flex-1 py-2.5 border border-gray-200 rounded-xl text-sm font-bold text-gray-600 hover:bg-gray-50">关闭</button>
              <button
                onClick={() => { closeModal(); showBanner('补材料提醒已推送至参保人APP'); }}
                className="flex-1 py-2.5 bg-amber-500 text-white rounded-xl text-sm font-bold hover:bg-amber-600"
              >
                发送补材料提醒
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Import Modal ──────────────────────────────────────────────────────── */}
      {modal.type === 'import' && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden">
            {/* Header */}
            <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between">
              <h3 className="font-black text-gray-900">人员导入管理</h3>
              <button onClick={closeModal} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
            </div>

            {/* Tabs */}
            <div className="px-6 pt-4 flex gap-1 border-b border-gray-100">
              {(['assessor', 'nurse'] as const).map(tab => (
                <button
                  key={tab}
                  onClick={() => setImportTab(tab)}
                  className={`px-4 py-2 text-sm font-bold rounded-t-lg border-b-2 transition-colors ${
                    importTab === tab
                      ? 'border-blue-600 text-blue-600 bg-blue-50'
                      : 'border-transparent text-gray-500 hover:text-gray-700'
                  }`}
                >
                  {tab === 'assessor' ? '评估师' : '护理师'}
                </button>
              ))}
            </div>

            <div className="px-6 py-5 space-y-5 max-h-[60vh] overflow-y-auto">
              {/* Download template */}
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-gray-800">导入模板</p>
                  <p className="text-xs text-gray-400 mt-0.5">下载标准模板填写后上传</p>
                </div>
                <button className="flex items-center gap-2 text-sm font-bold text-blue-600 bg-blue-50 border border-blue-100 px-4 py-2 rounded-lg hover:bg-blue-100 transition-colors">
                  <Download className="w-4 h-4" />
                  下载导入模板 (.xlsx)
                </button>
              </div>

              {/* Upload zone */}
              <div className="border-2 border-dashed border-gray-200 rounded-xl p-8 flex flex-col items-center gap-3 hover:border-blue-300 hover:bg-blue-50/30 transition-colors cursor-pointer">
                <div className="w-12 h-12 bg-gray-100 rounded-xl flex items-center justify-center">
                  <Upload className="w-6 h-6 text-gray-400" />
                </div>
                <div className="text-center">
                  <p className="text-sm font-bold text-gray-700">点击或拖拽上传 .xlsx 文件</p>
                  <p className="text-xs text-gray-400 mt-1">支持 .xlsx 格式，单次最多500条记录</p>
                </div>
              </div>

              {/* Field mapping */}
              <div>
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">必填字段说明</p>
                <div className="bg-gray-50 rounded-xl overflow-hidden">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-gray-100">
                        {(importTab === 'assessor'
                          ? ['姓名', '手机号', '证件号', '所属机构', '认证类型', '认证有效期', '服务区域']
                          : ['姓名', '手机号', '证件号', '所属机构', '护理员等级', '认证有效期', '服务区域']
                        ).map(col => (
                          <th key={col} className="px-3 py-2 text-left text-gray-500 font-bold whitespace-nowrap">{col}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        {(importTab === 'assessor'
                          ? ['张三', '138****0001', '310***001', 'XX社区卫生', '评估师认证', '2026-12', '杨浦区']
                          : ['李四', '139****0002', '310***002', 'XX护理机构', '5级', '2026-06', '浦东区']
                        ).map((val, i) => (
                          <td key={i} className="px-3 py-2 text-gray-400 border-t border-gray-100">{val}</td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>
                {importTab === 'nurse' && (
                  <p className="text-xs text-gray-400 mt-1.5">护理员等级：填写 5级、4级 或 3级</p>
                )}
              </div>

              {/* Recent imports */}
              <div>
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">近期导入记录</p>
                <div className="space-y-2">
                  {[
                    { date: '2026-02-20', count: 25, success: 23, failed: 2 },
                    { date: '2026-02-10', count: 18, success: 18, failed: 0 },
                    { date: '2026-01-28', count: 30, success: 28, failed: 2 },
                  ].map(({ date, count, success, failed }) => (
                    <div key={date} className="flex items-center justify-between bg-gray-50 rounded-lg px-4 py-2.5">
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-gray-400 font-mono">{date}</span>
                        <span className="text-xs font-bold text-gray-700">共{count}条</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-green-600 font-bold bg-green-50 px-2 py-0.5 rounded-full">成功{success}</span>
                        {failed > 0 && <span className="text-xs text-red-600 font-bold bg-red-50 px-2 py-0.5 rounded-full">失败{failed}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-gray-100 flex gap-3 justify-end">
              <button onClick={closeModal} className="px-4 py-2 text-sm font-bold text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200">取消</button>
              <button
                onClick={() => { closeModal(); showBanner('文件已提交，正在后台处理...'); }}
                className="px-4 py-2 text-sm font-bold bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                确认导入
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── LocalApp Dispatch Modal ───────────────────────────────────────────── */}
      {showDispatchModal && (
        <div className="fixed inset-0 bg-black/50 z-[300] flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm">
            <h3 className="text-base font-black text-slate-900 mb-4">选择评估医生</h3>
            <div className="space-y-2 mb-4">
              {DOCTOR_OPTIONS.map((doc) => (
                <button
                  key={doc.name}
                  onClick={() => setSelectedDoctor(doc.name)}
                  className={`w-full p-3 rounded-xl border text-left transition-colors ${
                    selectedDoctor === doc.name
                      ? 'bg-purple-50 border-purple-400'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="text-sm font-bold text-slate-800">{doc.name}</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    当前负荷：{doc.load} · 完成率：{doc.completionRate}
                  </div>
                </button>
              ))}
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setShowDispatchModal(false)}
                className="flex-1 py-3 bg-slate-100 text-slate-600 rounded-xl text-sm font-bold"
              >
                取消
              </button>
              <button
                disabled={!selectedDoctor}
                onClick={() => {
                  if (!selectedDoctor || !localApplication) return;
                  const task = {
                    id: `ltc_assess_${Date.now()}`,
                    applicantName: localApplication.applicantName,
                    applicantAge: localApplication.applicantAge,
                    mainDisability: localApplication.mainDisability,
                    underlyingDiseases: localApplication.underlyingDiseases,
                    assignedDoctor: selectedDoctor,
                    dispatchedAt: new Date().toISOString(),
                    personaKey: localApplication.personaKey ?? '',
                  };
                  try {
                    localStorage.setItem('gryby_ltc_assessment_task', JSON.stringify(task));
                    localStorage.removeItem('gryby_ltc_application');
                    setLocalApplication(null);
                    setShowDispatchModal(false);
                    setDispatched(true);
                  } catch {
                    // ignore storage errors
                  }
                }}
                className="flex-1 py-3 bg-purple-600 text-white rounded-xl text-sm font-bold disabled:opacity-40"
              >
                确认派单
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Detail Modal ──────────────────────────────────────────────────────── */}
      {(modal.type === 'detail' || modal.type === 'rejection') && currentApp && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-gray-900">
                {modal.type === 'rejection' ? '驳回原因' : '申请详情'} — {currentApp.id}
              </h3>
              <button onClick={closeModal} className="text-gray-400 hover:text-gray-600"><X className="w-5 h-5" /></button>
            </div>
            <div className="space-y-3 text-sm text-gray-700">
              <div className="flex justify-between py-2 border-b border-gray-100">
                <span className="text-gray-400">申请人</span>
                <span className="font-bold">{currentApp.name} ({currentApp.gender}{currentApp.age}岁)</span>
              </div>
              <div className="flex justify-between py-2 border-b border-gray-100">
                <span className="text-gray-400">申请渠道</span>
                <span>{currentApp.channel}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-gray-100">
                <span className="text-gray-400">所在网格</span>
                <span>{currentApp.grid}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-gray-100">
                <span className="text-gray-400">申请时间</span>
                <span>{currentApp.applyDate}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-gray-100">
                <span className="text-gray-400">当前状态</span>
                <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${STATUS_CFG[currentApp.status].cls}`}>{currentApp.status}</span>
              </div>
              {modal.type === 'rejection' && (
                <div className="bg-red-50 border border-red-100 rounded-xl p-4">
                  <p className="text-xs font-bold text-red-600 mb-1">驳回原因</p>
                  <p className="text-sm text-red-800">申请材料不齐全，缺少经三甲医院认定的失能评估报告，请重新提交。</p>
                </div>
              )}
            </div>
            <button onClick={closeModal} className="w-full py-2.5 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700">
              关闭
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default LtcApplicationsPage;
