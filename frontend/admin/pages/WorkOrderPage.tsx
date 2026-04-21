import React, { useState, useEffect } from 'react';
import {
  ClipboardList, Clock, CheckCircle, XCircle, AlertCircle, ChevronDown, ChevronUp,
  FileText, User, MessageSquare, Send, RefreshCw, Eye, Download
} from 'lucide-react';
import { getAdminWorkOrders, transitionWorkOrder, WorkOrderItem } from '../api';

// ─── Types ────────────────────────────────────────────────────────────────────

type WorkOrderType = 'chronic' | 'ltc' | 'prescription' | 'report_upload' | 'insurance_consult' | 'incident';
type WorkOrderStatus = 'pending' | 'reviewing' | 'approved' | 'rejected' | 'notified';

interface WorkOrder {
  id: string;
  type: WorkOrderType;
  personaName: string;
  personaKey: string;
  phone: string;
  title: string;
  submittedAt: string;
  status: WorkOrderStatus;
  materials: { name: string; size: string; type: 'image' | 'pdf' }[];
  logs: { time: string; operator: string; action: string; note: string }[];
  currentNote: string;
}

// ─── API helpers ──────────────────────────────────────────────────────────────

function mapApiOrder(item: WorkOrderItem): WorkOrder {
  const fmtTime = (iso: string) => iso ? iso.replace('T', ' ').substring(0, 16) : '';
  let materials: WorkOrder['materials'] = [];
  try { materials = JSON.parse(item.materialsJson || '[]'); } catch {}
  return {
    id: String(item.id),
    type: item.type as WorkOrderType,
    personaName: item.personaName,
    personaKey: item.personaKey,
    phone: item.phone || '---',
    title: item.title,
    submittedAt: fmtTime(item.submittedAt),
    status: item.status as WorkOrderStatus,
    materials,
    logs: (item.logs || []).map(l => ({
      time: fmtTime(l.createdAt),
      operator: l.operator,
      action: l.action,
      note: l.note || '',
    })),
    currentNote: '',
  };
}

// ─── Status Config ─────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<WorkOrderStatus, { label: string; cls: string; icon: React.FC<any> }> = {
  pending:   { label: '待受理', cls: 'bg-amber-100 text-amber-700',   icon: Clock },
  reviewing: { label: '审核中', cls: 'bg-blue-100 text-blue-700',    icon: RefreshCw },
  approved:  { label: '已通过', cls: 'bg-green-100 text-green-700',  icon: CheckCircle },
  rejected:  { label: '已驳回', cls: 'bg-red-100 text-red-600',      icon: XCircle },
  notified:  { label: '已告知', cls: 'bg-slate-100 text-slate-600',  icon: Send },
};

const TYPE_CONFIG: Record<WorkOrderType, { label: string; cls: string }> = {
  chronic:          { label: '门慢特',   cls: 'bg-indigo-100 text-indigo-700' },
  ltc:              { label: '长护险',   cls: 'bg-purple-100 text-purple-700' },
  prescription:     { label: '处方续药', cls: 'bg-teal-100 text-teal-700' },
  report_upload:    { label: '报告上传', cls: 'bg-sky-100 text-sky-700' },
  insurance_consult:{ label: '保险咨询', cls: 'bg-orange-100 text-orange-700' },
  incident:         { label: '事件报告', cls: 'bg-red-100 text-red-700' },
};

const STATUS_FLOW: WorkOrderStatus[] = ['pending', 'reviewing', 'approved', 'rejected', 'notified'];

const NEXT_STATUS: Record<WorkOrderStatus, WorkOrderStatus[]> = {
  pending:   ['reviewing'],
  reviewing: ['approved', 'rejected'],
  approved:  ['notified'],
  rejected:  ['notified'],
  notified:  [],
};

// ─── Component ────────────────────────────────────────────────────────────────

const WorkOrderPage: React.FC = () => {
  const [tab, setTab] = useState<WorkOrderType | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<WorkOrderStatus | 'all'>('all');
  const [orders, setOrders] = useState<WorkOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [previewMat, setPreviewMat] = useState<{ name: string; type: 'image' | 'pdf' } | null>(null);

  useEffect(() => {
    getAdminWorkOrders()
      .then(items => setOrders(items.map(mapApiOrder)))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const filtered = orders.filter(o =>
    (tab === 'all' || o.type === tab) &&
    (statusFilter === 'all' || o.status === statusFilter)
  );

  const pendingCount = orders.filter(o => o.status === 'pending').length;
  const reviewingCount = orders.filter(o => o.status === 'reviewing').length;

  const transition = (id: string, newStatus: WorkOrderStatus) => {
    const note = notes[id] ?? '';
    const actionLabel = newStatus === 'reviewing' ? '开始审核'
      : newStatus === 'approved' ? '审核通过'
      : newStatus === 'rejected' ? '已驳回'
      : '已告知参保人';
    // Optimistic update
    setOrders(prev => prev.map(o => {
      if (o.id !== id) return o;
      return {
        ...o,
        status: newStatus,
        logs: [...o.logs, {
          time: new Date().toLocaleString('zh-CN', { hour12: false }).replace(/\//g, '-').substring(0, 16),
          operator: '当前管理员',
          action: actionLabel,
          note,
        }],
      };
    }));
    setNotes(prev => ({ ...prev, [id]: '' }));
    // Persist to backend
    transitionWorkOrder(Number(id), newStatus, note)
      .then(updated => setOrders(prev => prev.map(o => o.id === id ? mapApiOrder(updated) : o)))
      .catch(err => console.error('transition failed', err));
  };

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-gray-900">工单系统</h2>
          <p className="text-sm text-gray-400 mt-0.5">门慢特 · 长护险 · 处方续药 · 报告上传 · 保险咨询 申请审核管理</p>
        </div>
        <div className="flex items-center gap-3">
          {pendingCount > 0 && (
            <span className="bg-amber-500 text-white text-xs font-bold px-3 py-1.5 rounded-full">
              {pendingCount} 待受理
            </span>
          )}
          {reviewingCount > 0 && (
            <span className="bg-blue-500 text-white text-xs font-bold px-3 py-1.5 rounded-full">
              {reviewingCount} 审核中
            </span>
          )}
        </div>
      </div>

      {/* Type tabs + status filter */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex gap-1 bg-white border border-gray-200 rounded-lg p-1">
          {(['all', 'chronic', 'ltc', 'prescription', 'report_upload', 'insurance_consult', 'incident'] as const).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-all ${
                tab === t ? 'bg-blue-600 text-white shadow-sm' : 'text-gray-500 hover:bg-gray-100'
              }`}
            >
              {t === 'all' ? '全部' : TYPE_CONFIG[t].label}
              <span className="ml-1.5 text-[10px] opacity-70">
                {t === 'all' ? orders.length : orders.filter(o => o.type === t).length}
              </span>
            </button>
          ))}
        </div>

        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value as WorkOrderStatus | 'all')}
          className="border border-gray-200 rounded-lg px-3 py-1.5 text-sm text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-400"
        >
          <option value="all">全部状态</option>
          {STATUS_FLOW.map(s => (
            <option key={s} value={s}>{STATUS_CONFIG[s].label}</option>
          ))}
        </select>
      </div>

      {/* Order list */}
      <div className="space-y-3">
        {loading && (
          <div className="space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="bg-white rounded-xl border border-gray-100 p-5 h-20 animate-pulse" />
            ))}
          </div>
        )}
        {!loading && filtered.length === 0 && (
          <div className="bg-white rounded-xl border border-gray-100 py-16 text-center text-gray-400">
            暂无工单
          </div>
        )}

        {filtered.map(order => {
          const st = STATUS_CONFIG[order.status];
          const tp = TYPE_CONFIG[order.type];
          const StIcon = st.icon;
          const isOpen = expandedId === order.id;
          const nextStatuses = NEXT_STATUS[order.status];

          return (
            <div key={order.id} className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
              {/* Row header */}
              <div
                className="px-5 py-4 flex items-center gap-4 cursor-pointer hover:bg-gray-50 transition-colors"
                onClick={() => setExpandedId(isOpen ? null : order.id)}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className="font-mono text-xs text-blue-600 font-bold">{order.id}</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${tp.cls}`}>{tp.label}</span>
                    <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${st.cls}`}>
                      <StIcon className="w-3 h-3" /> {st.label}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-gray-900 truncate">{order.title}</p>
                  <p className="text-xs text-gray-400 mt-0.5">{order.personaName} · {order.phone} · 提交于 {order.submittedAt}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs text-gray-400">{order.materials.length} 份材料</span>
                  {isOpen ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                </div>
              </div>

              {/* Expanded panel */}
              {isOpen && (
                <div className="border-t border-gray-100 px-5 py-5 space-y-5 bg-gray-50">
                  <div className="grid grid-cols-2 gap-5">
                    {/* Materials */}
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5" /> 申请材料
                      </h4>
                      <div className="space-y-2">
                        {order.materials.map((mat, i) => (
                          <div key={i} className="bg-white rounded-lg border border-gray-100 px-3 py-2 flex items-center justify-between">
                            <div className="flex items-center gap-2 min-w-0">
                              <div className={`w-6 h-6 rounded flex items-center justify-center text-[9px] font-bold ${
                                mat.type === 'image' ? 'bg-blue-50 text-blue-600' : 'bg-red-50 text-red-600'
                              }`}>
                                {mat.type === 'image' ? 'IMG' : 'PDF'}
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-gray-800 truncate">{mat.name}</p>
                                <p className="text-[10px] text-gray-400">{mat.size}</p>
                              </div>
                            </div>
                            <button
                              onClick={() => setPreviewMat(mat)}
                              className="text-blue-600 hover:text-blue-800 p-1"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Operation log */}
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                        <ClipboardList className="w-3.5 h-3.5" /> 操作记录
                      </h4>
                      <div className="space-y-2 max-h-40 overflow-y-auto">
                        {order.logs.map((log, i) => (
                          <div key={i} className="bg-white rounded-lg border border-gray-100 px-3 py-2">
                            <div className="flex items-center gap-2">
                              <span className="text-[9px] text-gray-400 shrink-0">{log.time}</span>
                              <span className="text-[10px] font-bold text-gray-700">{log.operator}</span>
                              <span className="text-[10px] text-blue-600 font-bold">{log.action}</span>
                            </div>
                            {log.note && <p className="text-[10px] text-gray-500 mt-0.5 pl-1">{log.note}</p>}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Action panel */}
                  {nextStatuses.length > 0 && (
                    <div className="space-y-3 bg-white rounded-xl border border-gray-100 p-4">
                      <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5" /> 审核操作
                      </h4>
                      <textarea
                        value={notes[order.id] ?? ''}
                        onChange={e => setNotes(prev => ({ ...prev, [order.id]: e.target.value }))}
                        placeholder="填写备注（将记录到操作日志）"
                        rows={2}
                        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-400"
                      />
                      <div className="flex gap-2 flex-wrap">
                        {nextStatuses.map(ns => {
                          const cfg = STATUS_CONFIG[ns];
                          const btnCls = ns === 'approved' ? 'bg-green-600 hover:bg-green-700 text-white'
                            : ns === 'rejected' ? 'bg-red-600 hover:bg-red-700 text-white'
                            : ns === 'notified' ? 'bg-slate-600 hover:bg-slate-700 text-white'
                            : 'bg-blue-600 hover:bg-blue-700 text-white';
                          return (
                            <button
                              key={ns}
                              onClick={() => transition(order.id, ns)}
                              className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors ${btnCls}`}
                            >
                              → {cfg.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {nextStatuses.length === 0 && (
                    <div className="text-center text-xs text-gray-400 py-2 bg-white rounded-lg border border-gray-100">
                      工单已完结
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Material preview modal */}
      {previewMat && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-8"
          onClick={() => setPreviewMat(null)}
        >
          <div
            className="bg-white rounded-2xl p-6 max-w-lg w-full shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-gray-900">{previewMat.name}</h3>
              <button onClick={() => setPreviewMat(null)} className="text-gray-400 hover:text-gray-600 text-xl leading-none">×</button>
            </div>
            <div className="bg-gray-100 rounded-xl h-64 flex items-center justify-center">
              {previewMat.type === 'image' ? (
                <div className="text-center text-gray-400 space-y-2">
                  <div className="w-16 h-16 bg-gray-200 rounded-xl mx-auto flex items-center justify-center">
                    <Eye className="w-8 h-8 text-gray-400" />
                  </div>
                  <p className="text-sm font-bold">图片预览</p>
                  <p className="text-xs">（实际部署后接入 OSS/CDN URL）</p>
                </div>
              ) : (
                <div className="text-center text-gray-400 space-y-2">
                  <div className="w-16 h-16 bg-red-50 rounded-xl mx-auto flex items-center justify-center">
                    <FileText className="w-8 h-8 text-red-400" />
                  </div>
                  <p className="text-sm font-bold">PDF 预览</p>
                  <p className="text-xs">（实际部署后嵌入 PDF Viewer）</p>
                </div>
              )}
            </div>
            <div className="flex gap-3 mt-4">
              <button className="flex-1 py-2 border border-gray-200 rounded-lg text-sm font-bold text-gray-600 hover:bg-gray-50 flex items-center justify-center gap-1.5">
                <Download className="w-4 h-4" /> 下载
              </button>
              <button onClick={() => setPreviewMat(null)} className="flex-1 py-2 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700">
                关闭
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WorkOrderPage;
