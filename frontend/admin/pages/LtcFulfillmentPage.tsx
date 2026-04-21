import React, { useState, useEffect } from 'react';
import {
  Activity, Calendar, CheckCircle, AlertTriangle, MapPin, Clock,
  Camera, Mic, Heart, Thermometer, X, ChevronRight
} from 'lucide-react';
import { getLtcFulfillmentPage, getLtcIncidentsPage, LtcFulfillmentItem, LtcIncidentItem } from '../api';
import { EmptyView } from '../../shared/StateViews';
import Pagination from '../components/Pagination';

// ─── Types ────────────────────────────────────────────────────────────────────

type FulfillTab = '实时状态' | '今日完成' | '证据审核';
type EvidenceStatus = 'PASS' | 'REVIEW' | 'REJECT';

interface InProgressOrder {
  id: string;
  client: string;
  risk: '红' | '黄' | '蓝';
  caregiver: string;
  startTime: string;
  endTime: string;
  minutesLeft: number;
  stepsTotal: number;
  stepsDone: number;
  gpsOk: boolean;
  photoOk: boolean;
  audioOk: boolean;
  vitalsOk: boolean;
}

interface CompletedOrder {
  id: string;
  client: string;
  caregiver: string;
  start: string;
  end: string;
  duration: string;
  evidenceStatus: EvidenceStatus;
  settlementStatus: string;
}

interface EvidenceIssue {
  orderId: string;
  type: string;
  description: string;
  level: EvidenceStatus;
  createdAt: string;
}

// ─── Mock Data ────────────────────────────────────────────────────────────────

const IN_PROGRESS: InProgressOrder[] = [
  {
    id: 'ORD-20240301-002', client: '李秀英', risk: '红', caregiver: '王小燕',
    startTime: '14:05', endTime: '16:00', minutesLeft: 42,
    stepsTotal: 4, stepsDone: 2,
    gpsOk: true, photoOk: true, audioOk: true, vitalsOk: false,
  },
  {
    id: 'ORD-20240301-004', client: '陈大伟', risk: '黄', caregiver: '陈慧敏',
    startTime: '15:10', endTime: '16:00', minutesLeft: 18,
    stepsTotal: 5, stepsDone: 4,
    gpsOk: true, photoOk: true, audioOk: true, vitalsOk: true,
  },
  {
    id: 'ORD-20240301-006', client: '王建国', risk: '红', caregiver: '刘晓燕',
    startTime: '13:45', endTime: '15:45', minutesLeft: 38,
    stepsTotal: 5, stepsDone: 3,
    gpsOk: true, photoOk: true, audioOk: true, vitalsOk: false,
  },
];

const COMPLETED: CompletedOrder[] = [
  { id: 'ORD-20240301-001', client: '王建国', caregiver: '陈慧敏', start: '09:05', end: '11:02', duration: '117分钟', evidenceStatus: 'PASS', settlementStatus: '待结算' },
  { id: 'ORD-20240301-003', client: '张德明', caregiver: '张晓梅', start: '10:03', end: '11:05', duration: '62分钟', evidenceStatus: 'PASS', settlementStatus: '待结算' },
  { id: 'ORD-20240228-089', client: '周丽华', caregiver: '陈慧敏', start: '09:00', end: '10:55', duration: '115分钟', evidenceStatus: 'PASS', settlementStatus: '待签收' },
  { id: 'ORD-20240228-088', client: '王建国', caregiver: '陈慧敏', start: '14:02', end: '15:58', duration: '116分钟', evidenceStatus: 'REVIEW', settlementStatus: '冻结中' },
  { id: 'ORD-20240228-087', client: '李秀英', caregiver: '王小燕', start: '09:07', end: '11:00', duration: '113分钟', evidenceStatus: 'PASS', settlementStatus: '已结算' },
  { id: 'ORD-20240228-086', client: '张德明', caregiver: '张晓梅', start: '10:00', end: '11:02', duration: '62分钟', evidenceStatus: 'PASS', settlementStatus: '已结算' },
  { id: 'ORD-20240228-085', client: '陈大伟', caregiver: '陈慧敏', start: '15:05', end: '17:00', duration: '115分钟', evidenceStatus: 'PASS', settlementStatus: '已结算' },
  { id: 'ORD-20240301-010', client: '刘明珠', caregiver: '刘芳', start: '09:30', end: '11:20', duration: '110分钟', evidenceStatus: 'REVIEW', settlementStatus: '冻结中' },
  { id: 'ORD-20240228-091', client: '周丽华', caregiver: '张晓梅', start: '16:00', end: '17:30', duration: '90分钟', evidenceStatus: 'REJECT', settlementStatus: '不结算' },
  { id: 'ORD-20240228-092', client: '陈大伟', caregiver: '刘芳', start: '17:00', end: '17:45', duration: '45分钟', evidenceStatus: 'REJECT', settlementStatus: '不结算' },
];

const EVIDENCE_ISSUES: EvidenceIssue[] = [
  { orderId: 'ORD-20240228-088', type: 'GPS偏差', description: '签到精度63m超50m阈值', level: 'REVIEW', createdAt: '03/03 11:15' },
  { orderId: 'ORD-20240228-088', type: '音频时长', description: '离场总结仅7秒，低于10秒阈值', level: 'REVIEW', createdAt: '03/03 11:15' },
  { orderId: 'ORD-20240301-010', type: '图片重复', description: '与3天前图片哈希相似度高', level: 'REVIEW', createdAt: '03/04 10:30' },
];

// ─── Config ───────────────────────────────────────────────────────────────────

const EVIDENCE_CFG: Record<EvidenceStatus, { cls: string; label: string }> = {
  PASS:   { cls: 'bg-green-100 text-green-700', label: 'PASS' },
  REVIEW: { cls: 'bg-orange-100 text-orange-700', label: 'REVIEW' },
  REJECT: { cls: 'bg-red-100 text-red-700', label: 'REJECT' },
};

const RISK_COLORS = { '红': 'text-red-600', '黄': 'text-amber-600', '蓝': 'text-blue-600' };

// ─── Incident Report Modal ────────────────────────────────────────────────────

const IncidentModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [severity, setSeverity] = useState('');
  const [type, setType] = useState('');
  const [desc, setDesc] = useState('');

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-6">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl">
        <div className="p-6">
          <div className="flex items-center justify-between mb-5">
            <h3 className="font-black text-gray-900">上报风险事件</h3>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="text-xs font-bold text-gray-500 block mb-1.5">严重程度</label>
              <div className="flex gap-2">
                {['低', '中', '高', '紧急'].map(s => (
                  <button
                    key={s}
                    onClick={() => setSeverity(s)}
                    className={`flex-1 py-2 rounded-lg text-xs font-bold border transition-all ${severity === s ? 'bg-red-600 text-white border-red-600' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-gray-500 block mb-1.5">事件类型</label>
              <select
                value={type}
                onChange={e => setType(e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
              >
                <option value="">选择类型...</option>
                <option>跌倒/受伤</option>
                <option>生命体征异常</option>
                <option>情绪/行为异常</option>
                <option>照护质量问题</option>
                <option>其他</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-gray-500 block mb-1.5">事件描述</label>
              <textarea
                value={desc}
                onChange={e => setDesc(e.target.value)}
                rows={3}
                placeholder="请描述风险事件详情..."
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-400"
              />
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-gray-50 flex gap-3">
          <button onClick={onClose} className="flex-1 py-2 border border-gray-200 rounded-lg text-sm font-bold text-gray-600 hover:bg-gray-50">取消</button>
          <button
            disabled={!severity || !type || !desc}
            className="flex-1 py-2 bg-red-600 text-white rounded-lg text-sm font-bold hover:bg-red-700 disabled:opacity-50"
          >
            提交上报
          </button>
        </div>
      </div>
    </div>
  );
};

// ─── Evidence Detail Panel ─────────────────────────────────────────────────────

const EvidencePanel: React.FC<{
  order: InProgressOrder;
  incidents: LtcIncidentItem[];
  onReport: () => void;
}> = ({ order, incidents, onReport }) => {
  const photos = ['到场环境照片', '关键步骤照片', '翻身记录照片', '完成确认照片'];
  const sopSteps = ['评估客户状态', '准备护理用品', '执行翻身拍背', '口腔清洁护理', '服务完成确认'];

  return (
    <div className="space-y-4">
      {/* GPS */}
      <div className="bg-white rounded-xl border border-gray-100 p-4 space-y-3">
        <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5" /> GPS 签到核验
        </h4>
        <div className="bg-gray-100 rounded-xl h-28 flex items-center justify-center">
          <div className="text-center text-gray-400">
            <MapPin className="w-8 h-8 mx-auto mb-1 text-blue-400" />
            <p className="text-xs">121.5067°E, 31.2565°N</p>
          </div>
        </div>
        <div className="space-y-1 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-gray-500">GPS精度</span>
            <span className="flex items-center gap-1 font-bold text-green-600">
              8m <span className="bg-green-100 text-green-700 px-1.5 py-0.5 rounded-full text-[10px]">PASS</span>
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-gray-500">到达时间</span>
            <span className="font-bold text-gray-800">{order.startTime.replace(':', ':')}:23</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-gray-500">地址匹配</span>
            <span className="font-bold text-green-600 flex items-center gap-1"><CheckCircle className="w-3 h-3" /> 控江路123弄4号502室</span>
          </div>
        </div>
      </div>

      {/* Photos */}
      <div className="bg-white rounded-xl border border-gray-100 p-4 space-y-3">
        <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
          <Camera className="w-3.5 h-3.5" /> 照片证据
        </h4>
        <div className="grid grid-cols-2 gap-2">
          {photos.map((p, i) => (
            <div key={i} className="space-y-1">
              <div className={`h-16 rounded-lg flex items-center justify-center ${i < 3 ? 'bg-gray-200' : 'bg-gray-100 border-2 border-dashed border-gray-300'}`}>
                {i < 3 ? (
                  <Camera className="w-5 h-5 text-gray-400" />
                ) : (
                  <Clock className="w-5 h-5 text-gray-300" />
                )}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-gray-500 truncate">{p}</span>
                {i < 3 ? (
                  <CheckCircle className="w-3 h-3 text-green-500 shrink-0" />
                ) : (
                  <Clock className="w-3 h-3 text-gray-300 shrink-0" />
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* SOP Steps */}
      <div className="bg-white rounded-xl border border-gray-100 p-4 space-y-3">
        <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
          <CheckCircle className="w-3.5 h-3.5" /> SOP 进度 ({order.stepsDone}/{order.stepsTotal})
        </h4>
        <div className="space-y-2">
          {sopSteps.map((s, i) => (
            <div key={i} className="flex items-center gap-2 text-xs">
              <div className={`w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 ${i < order.stepsDone ? 'bg-green-500' : 'bg-gray-200'}`}>
                {i < order.stepsDone && <CheckCircle className="w-3 h-3 text-white" />}
              </div>
              <span className={i < order.stepsDone ? 'text-gray-700 font-bold' : 'text-gray-400'}>{s}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Vitals */}
      <div className="bg-white rounded-xl border border-gray-100 p-4 space-y-3">
        <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
          <Heart className="w-3.5 h-3.5" /> 生命体征
        </h4>
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-gray-500 flex items-center gap-1"><Thermometer className="w-3 h-3" /> 血压</span>
            <span className="font-bold text-amber-600">138/88 mmHg <span className="text-[10px] text-amber-500">偏高</span></span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-gray-500">血氧</span>
            <span className="font-bold text-green-600">97% <CheckCircle className="w-3 h-3 inline" /></span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-gray-500">心率</span>
            <span className="font-bold text-green-600">78 bpm <CheckCircle className="w-3 h-3 inline" /></span>
          </div>
        </div>
      </div>

      {/* Risk events */}
      <div className="bg-white rounded-xl border border-gray-100 p-4 space-y-3">
        <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5" /> 近期风险事件
        </h4>
        {incidents.length === 0 ? (
          <EmptyView text="暂无风险事件" />
        ) : incidents.map(event => (
          <div key={event.id} className="bg-gray-50 rounded-lg p-3">
            <div className="flex items-center gap-2 mb-1">
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                event.needSupport ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'
              }`}>
                {event.needSupport ? '待跟进' : '已处置'}
              </span>
              <span className="text-[10px] text-gray-400">{event.incidentTime?.slice(0, 10) || '—'}</span>
            </div>
            <p className="text-xs font-bold text-gray-700">{event.description || event.incidentType}</p>
            <p className="text-[10px] text-gray-400 mt-0.5">{event.actionsTaken || '暂无处理记录'}</p>
          </div>
        ))}
        <button
          onClick={onReport}
          className="w-full py-2 border border-red-200 text-red-600 rounded-lg text-xs font-bold hover:bg-red-50 transition-colors"
        >
          上报风险事件
        </button>
      </div>
    </div>
  );
};

// ─── In-Progress Cards ────────────────────────────────────────────────────────

const InProgressCard: React.FC<{
  order: InProgressOrder;
  selected: boolean;
  onSelect: () => void;
}> = ({ order, selected, onSelect }) => {
  const riskColor = RISK_COLORS[order.risk];
  const progressPct = Math.round((order.stepsDone / order.stepsTotal) * 100);

  return (
    <div
      onClick={onSelect}
      className={`bg-white rounded-xl border p-4 cursor-pointer transition-all ${selected ? 'border-blue-400 shadow-md' : 'border-gray-100 shadow-sm hover:border-gray-200'}`}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1 text-xs font-bold text-green-600">
            <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
            服务中
          </span>
          <span className="text-xs text-gray-400">{order.startTime}开始 → 预计{order.endTime}结束</span>
        </div>
        <span className="text-xs font-bold text-amber-600">{order.minutesLeft}分钟后结束</span>
      </div>

      <div className="flex items-center gap-2 mb-2">
        <span className="text-sm font-black text-gray-900">{order.client}</span>
        <span className={`text-xs font-bold ${riskColor}`}>{order.risk}色风险</span>
        {order.risk === '红' && <AlertTriangle className="w-3.5 h-3.5 text-red-500" />}
      </div>

      <div className="text-xs text-gray-500 mb-3">
        <span>照护师: <span className="font-bold text-gray-800">{order.caregiver}</span></span>
        <span className="mx-2">·</span>
        <span>到达: <span className="font-bold text-green-600">✓GPS核验(精度8m)</span></span>
        <span className="mx-2">·</span>
        <span>地址: 控江路123弄</span>
      </div>

      <div className="mb-2">
        <div className="flex items-center justify-between text-xs mb-1">
          <span className="text-gray-500">服务项目进度</span>
          <span className="font-bold text-gray-700">{order.stepsDone}/{order.stepsTotal}步骤</span>
        </div>
        <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
          <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${progressPct}%` }} />
        </div>
      </div>

      <div className="flex items-center gap-3 text-xs">
        <span className={`flex items-center gap-0.5 ${order.photoOk ? 'text-green-600' : 'text-gray-400'}`}>
          <Camera className="w-3 h-3" /> 到场照片{order.photoOk ? '✓' : '待'}
        </span>
        <span className={`flex items-center gap-0.5 ${order.audioOk ? 'text-green-600' : 'text-gray-400'}`}>
          <Mic className="w-3 h-3" /> 音频{order.audioOk ? '✓' : '待'}
        </span>
        <span className={`flex items-center gap-0.5 ${order.vitalsOk ? 'text-green-600' : 'text-amber-500'}`}>
          <Heart className="w-3 h-3" /> 生命体征{order.vitalsOk ? '✓' : '待记录'}
        </span>
      </div>

      <button className="mt-3 w-full flex items-center justify-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-800">
        查看详情 <ChevronRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

// ─── Main Component ───────────────────────────────────────────────────────────

const LtcFulfillmentPage: React.FC = () => {
  const [tab, setTab] = useState<FulfillTab>('实时状态');
  const [selectedOrder, setSelectedOrder] = useState<InProgressOrder>(IN_PROGRESS[2]);
  const [showIncidentModal, setShowIncidentModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [apiRecords, setApiRecords] = useState<LtcFulfillmentItem[]>([]);
  const [incidents, setIncidents] = useState<LtcIncidentItem[]>([]);
  const [recordsPage, setRecordsPage] = useState(1);
  const [recordsTotalPages, setRecordsTotalPages] = useState(0);
  const [recordsTotalElements, setRecordsTotalElements] = useState(0);
  const [incidentPage, setIncidentPage] = useState(1);
  const [incidentTotalPages, setIncidentTotalPages] = useState(0);
  const [incidentTotalElements, setIncidentTotalElements] = useState(0);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      getLtcFulfillmentPage({ page: recordsPage, size: 100 }),
      getLtcIncidentsPage({ page: incidentPage, size: 100 }),
    ])
      .then(([records, incidentItems]) => {
        setApiRecords(records.content ?? []);
        setIncidents(incidentItems.content ?? []);
        setRecordsTotalPages(records.totalPages ?? 0);
        setRecordsTotalElements(records.totalElements ?? 0);
        setIncidentTotalPages(incidentItems.totalPages ?? 0);
        setIncidentTotalElements(incidentItems.totalElements ?? 0);
      })
      .catch(() => {
        setApiRecords([]);
        setIncidents([]);
      })
      .finally(() => setLoading(false));
  }, [recordsPage, incidentPage]);

  const kpis = [
    { label: '当前服务中', value: `${IN_PROGRESS.length}单`, color: 'text-green-600', bg: 'bg-green-50', pulse: true },
    { label: '履约记录总数', value: `${recordsTotalElements || apiRecords.length}单`, color: 'text-blue-600', bg: 'bg-blue-50', pulse: false },
    { label: '当前页已完成', value: `${apiRecords.length}单`, color: 'text-gray-700', bg: 'bg-gray-50', pulse: false },
    { label: '待处理风险事件', value: `${incidentTotalElements || incidents.length}件`, color: 'text-red-600', bg: 'bg-red-50', pulse: false },
  ];

  if (loading) return <div className="p-8 text-center text-gray-400">加载中...</div>;

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div>
        <h2 className="text-xl font-black text-gray-900">履约监控</h2>
        <p className="text-sm text-gray-400 mt-0.5">实时服务状态、证据自动校验与风险事件追踪</p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-4 gap-4">
        {kpis.map(k => (
          <div key={k.label} className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
            <div className="flex items-center gap-2 mb-1">
              {k.pulse && <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />}
              <span className={`text-2xl font-black ${k.color}`}>{k.value}</span>
            </div>
            <p className="text-xs text-gray-400">{k.label}</p>
          </div>
        ))}
      </div>

      {/* Two-panel layout */}
      <div className="flex gap-5">

        {/* Left: Fulfillment board */}
        <div className="flex-1 space-y-4">
          {/* Tab switch */}
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
            <div className="flex border-b border-gray-100">
              {(['实时状态', '今日完成', '证据审核'] as FulfillTab[]).map(t => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={`flex-1 py-3 text-sm font-bold transition-colors ${tab === t ? 'text-blue-600 border-b-2 border-blue-600' : 'text-gray-500 hover:text-gray-700'}`}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="p-4">
              {/* 实时状态 tab */}
              {tab === '实时状态' && (
                <div className="space-y-3">
                  {IN_PROGRESS.map(o => (
                    <InProgressCard
                      key={o.id}
                      order={o}
                      selected={selectedOrder.id === o.id}
                      onSelect={() => setSelectedOrder(o)}
                    />
                  ))}
                </div>
              )}

              {/* 今日完成 tab */}
              {tab === '今日完成' && (
                <div className="overflow-hidden">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-gray-50">
                        {['订单号', '客户', '照护师', '开始/结束', '实际时长', '证据状态', '结算状态'].map(h => (
                          <th key={h} className="text-xs font-bold text-gray-400 uppercase tracking-wider px-3 py-2 text-left">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {apiRecords.map(o => {
                        const ecfg = EVIDENCE_CFG[o.status === 'pending' ? 'REVIEW' : 'PASS'];
                        return (
                          <tr key={o.id} className="hover:bg-gray-50">
                            <td className="px-3 py-2.5"><span className="font-mono text-[11px] text-blue-600 font-bold">{o.id}</span></td>
                            <td className="px-3 py-2.5 text-xs font-bold text-gray-800">{o.personaKey}</td>
                            <td className="px-3 py-2.5 text-xs text-gray-600">{o.caregiverName || '—'}</td>
                            <td className="px-3 py-2.5 text-xs text-gray-600">{o.serviceDate || '—'}</td>
                            <td className="px-3 py-2.5 text-xs text-gray-600">{o.durationHours ? `${o.durationHours}小时` : '—'}</td>
                            <td className="px-3 py-2.5">
                              <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${ecfg.cls}`}>{ecfg.label}</span>
                            </td>
                            <td className="px-3 py-2.5 text-xs text-gray-600">{o.status}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* 证据审核 tab */}
              {tab === '证据审核' && (
                <div className="overflow-hidden">
                  <table className="w-full">
                    <thead>
                      <tr className="bg-gray-50">
                        {['订单号', '证据类型', '问题描述', '等级', '创建时间', '操作'].map(h => (
                          <th key={h} className="text-xs font-bold text-gray-400 uppercase tracking-wider px-3 py-2 text-left">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {incidents.map((issue) => {
                        const ecfg = EVIDENCE_CFG[issue.needSupport ? 'REVIEW' : 'PASS'];
                        return (
                          <tr key={issue.id} className="hover:bg-gray-50">
                            <td className="px-3 py-3"><span className="font-mono text-[11px] text-blue-600 font-bold">{issue.id}</span></td>
                            <td className="px-3 py-3 text-xs font-bold text-gray-800">{issue.incidentType}</td>
                            <td className="px-3 py-3 text-xs text-gray-600">{issue.description || '—'}</td>
                            <td className="px-3 py-3">
                              <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${ecfg.cls}`}>{ecfg.label}</span>
                            </td>
                            <td className="px-3 py-3 text-xs text-gray-500">{issue.incidentTime || '—'}</td>
                            <td className="px-3 py-3">
                              <button className="px-2.5 py-1 text-[11px] font-bold text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-50">查看</button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            {tab === '今日完成' && (
              <Pagination
                page={recordsPage}
                totalPages={recordsTotalPages}
                totalElements={recordsTotalElements}
                onPageChange={setRecordsPage}
              />
            )}
            {tab === '证据审核' && (
              <Pagination
                page={incidentPage}
                totalPages={incidentTotalPages}
                totalElements={incidentTotalElements}
                onPageChange={setIncidentPage}
              />
            )}
          </div>
        </div>

        {/* Right: Evidence detail panel */}
        <div className="w-96 space-y-4">
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-black text-gray-900">证据详情</h3>
              <span className="font-mono text-[11px] text-blue-600">{selectedOrder.id}</span>
            </div>
            <div className="text-xs text-gray-500 mb-4 flex items-center gap-2">
              <span className="font-bold text-gray-800">{selectedOrder.client}</span>
              <span className={`font-bold ${RISK_COLORS[selectedOrder.risk]}`}>{selectedOrder.risk}色风险</span>
              <span>·</span>
              <span>{selectedOrder.caregiver}</span>
            </div>
            <EvidencePanel order={selectedOrder} incidents={incidents} onReport={() => setShowIncidentModal(true)} />
          </div>
        </div>
      </div>

      {/* Modals */}
      {showIncidentModal && <IncidentModal onClose={() => setShowIncidentModal(false)} />}
    </div>
  );
};

export default LtcFulfillmentPage;
