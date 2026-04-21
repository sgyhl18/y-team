import React, { useState } from 'react';
import {
  Activity, CheckCircle, AlertTriangle, MapPin, Clock,
  Camera, Mic, Heart, Thermometer, X, ChevronRight
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

type FulfillTab = '实时状态' | '今日完成' | '证据审核';
type FulfillmentRisk = '高' | '中' | '低';
type EvidenceStatus = { gps: boolean; photos: number; audio: boolean; vitals: boolean };

interface WcServiceOrder {
  id: string;
  workerName: string;
  injuryType: string;
  assigneeName: string;
  assigneeRole: string;
  startTime: string;
  currentStep: string;
  totalSteps: number;
  currentStepNum: number;
  risk: FulfillmentRisk;
  evidence: EvidenceStatus;
}

interface CompletedOrder {
  id: string;
  workerName: string;
  assigneeName: string;
  duration: string;
  completedTime: string;
  risk: FulfillmentRisk;
  status: '待质控' | '质控通过' | '已结算';
}

interface EvidenceIssue {
  id: string;
  issueType: string;
  workerName: string;
  assigneeName: string;
  orderId: string;
}

// ─── Mock Data ────────────────────────────────────────────────────────────────

const IN_PROGRESS: WcServiceOrder[] = [
  {
    id: 'WO-2026-001', workerName: '张伟强', injuryType: 'SCI',
    assigneeName: '李康复师', assigneeRole: 'PT',
    startTime: '14:00', currentStep: '关节活动度训练', totalSteps: 6, currentStepNum: 2,
    risk: '低', evidence: { gps: true, photos: 2, audio: true, vitals: true },
  },
  {
    id: 'WO-2026-002', workerName: '刘建华', injuryType: 'HAND',
    assigneeName: '陈康复师', assigneeRole: 'OT',
    startTime: '13:30', currentStep: '精细运动训练', totalSteps: 5, currentStepNum: 3,
    risk: '高', evidence: { gps: true, photos: 1, audio: false, vitals: true },
  },
  {
    id: 'WO-2026-003', workerName: '陈志明', injuryType: 'TBI',
    assigneeName: '张护士', assigneeRole: 'NT',
    startTime: '14:30', currentStep: '认知功能评估', totalSteps: 6, currentStepNum: 1,
    risk: '中', evidence: { gps: true, photos: 0, audio: false, vitals: false },
  },
];

const COMPLETED_ORDERS: CompletedOrder[] = [
  { id: 'WO-2026-010', workerName: '王建国', assigneeName: '李康复师', duration: '85分钟', completedTime: '11:25', risk: '低', status: '质控通过' },
  { id: 'WO-2026-011', workerName: '赵明远', assigneeName: '张护士', duration: '60分钟', completedTime: '10:30', risk: '低', status: '已结算' },
  { id: 'WO-2026-012', workerName: '孙丽华', assigneeName: '陈康复师', duration: '90分钟', completedTime: '11:00', risk: '中', status: '待质控' },
  { id: 'WO-2026-013', workerName: '周大伟', assigneeName: '李康复师', duration: '75分钟', completedTime: '09:45', risk: '低', status: '质控通过' },
  { id: 'WO-2026-014', workerName: '吴小红', assigneeName: '张护士', duration: '55分钟', completedTime: '12:00', risk: '低', status: '已结算' },
];

const EVIDENCE_ISSUES: EvidenceIssue[] = [
  { id: 'EV-001', issueType: 'GPS偏移', workerName: '刘建华', assigneeName: '陈康复师', orderId: 'WO-2026-002' },
  { id: 'EV-002', issueType: '照片不足', workerName: '陈志明', assigneeName: '张护士', orderId: 'WO-2026-003' },
  { id: 'EV-003', issueType: '时长异常', workerName: '孙丽华', assigneeName: '陈康复师', orderId: 'WO-2026-012' },
  { id: 'EV-004', issueType: 'SOP跳步', workerName: '周大伟', assigneeName: '李康复师', orderId: 'WO-2026-013' },
];

const SOP_STEPS = [
  { name: '签到确认', done: true },
  { name: '生命体征采集', done: true },
  { name: '关节活动度评估', done: true },
  { name: '治疗操作执行', inProgress: true, done: false },
  { name: '效果评估记录', done: false },
  { name: '签退确认', done: false },
];

// ─── Config ───────────────────────────────────────────────────────────────────

const RISK_CFG: Record<FulfillmentRisk, { cls: string; bg: string }> = {
  '高': { cls: 'text-red-700', bg: 'bg-red-100' },
  '中': { cls: 'text-amber-700', bg: 'bg-amber-100' },
  '低': { cls: 'text-green-700', bg: 'bg-green-100' },
};

const STATUS_CFG: Record<string, string> = {
  '待质控': 'bg-amber-100 text-amber-700',
  '质控通过': 'bg-green-100 text-green-700',
  '已结算': 'bg-blue-100 text-blue-700',
};

const INJURY_CFG: Record<string, string> = {
  'SCI': 'bg-purple-100 text-purple-700',
  'HAND': 'bg-orange-100 text-orange-700',
  'TBI': 'bg-red-100 text-red-700',
};

const ISSUE_CFG: Record<string, string> = {
  'GPS偏移': 'bg-red-100 text-red-700',
  '照片不足': 'bg-amber-100 text-amber-700',
  '时长异常': 'bg-orange-100 text-orange-700',
  'SOP跳步': 'bg-purple-100 text-purple-700',
};

// ─── Evidence Panel (side drawer) ─────────────────────────────────────────────

const EvidencePanel: React.FC<{ order: WcServiceOrder; onClose: () => void }> = ({ order, onClose }) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex justify-end">
      <div className="w-[480px] bg-white h-full overflow-y-auto shadow-2xl">
        <div className="p-6 space-y-5">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-black text-gray-900">证据详情</h3>
              <p className="text-xs text-gray-400 mt-0.5">{order.id} · {order.workerName}</p>
            </div>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* GPS轨迹 */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" /> GPS轨迹
            </h4>
            <div className="bg-gray-100 rounded-xl h-[200px] flex items-center justify-center">
              <div className="text-center text-gray-400">
                <MapPin className="w-8 h-8 mx-auto mb-1 text-blue-400" />
                <p className="text-sm font-bold">GPS轨迹图</p>
                <p className="text-xs mt-1">121.4737°E, 31.2304°N</p>
              </div>
            </div>
          </div>

          {/* 照片记录 */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
              <Camera className="w-3.5 h-3.5" /> 照片记录
            </h4>
            <div className="flex gap-3">
              {[1, 2, 3].map(i => (
                <div key={i} className="w-20 h-20 bg-gray-100 rounded-lg flex items-center justify-center border border-gray-200">
                  <Camera className="w-5 h-5 text-gray-300" />
                </div>
              ))}
            </div>
          </div>

          {/* SOP执行步骤 */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
              <CheckCircle className="w-3.5 h-3.5" /> SOP执行步骤
            </h4>
            <div className="space-y-2">
              {SOP_STEPS.map((s, i) => (
                <div key={i} className="flex items-center gap-3 text-sm">
                  <div className={`w-5 h-5 rounded flex items-center justify-center flex-shrink-0 ${
                    s.done ? 'bg-green-500' : s.inProgress ? 'bg-blue-500 animate-pulse' : 'bg-gray-200'
                  }`}>
                    {s.done && <CheckCircle className="w-3.5 h-3.5 text-white" />}
                    {s.inProgress && <Activity className="w-3.5 h-3.5 text-white" />}
                  </div>
                  <span className={
                    s.done ? 'text-gray-700 font-bold' : s.inProgress ? 'text-blue-600 font-bold' : 'text-gray-400'
                  }>
                    {i + 1}. {s.name}
                    {s.done && ' ✓'}
                    {s.inProgress && ' (进行中)'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* 生命体征 */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
              <Heart className="w-3.5 h-3.5" /> 生命体征
            </h4>
            <div className="bg-gray-50 rounded-xl p-4 space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500 flex items-center gap-1"><Thermometer className="w-3.5 h-3.5" /> BP 血压</span>
                <span className="font-bold text-gray-800">128/82 mmHg</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500 flex items-center gap-1"><Heart className="w-3.5 h-3.5" /> HR 心率</span>
                <span className="font-bold text-gray-800">76 bpm</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-500 flex items-center gap-1"><Activity className="w-3.5 h-3.5" /> SpO2 血氧</span>
                <span className="font-bold text-green-600">98%</span>
              </div>
            </div>
          </div>

          {/* Close button */}
          <button
            onClick={onClose}
            className="w-full py-2.5 border border-gray-200 rounded-lg text-sm font-bold text-gray-600 hover:bg-gray-50 transition-colors"
          >
            关闭
          </button>
        </div>
      </div>
    </div>
  );
};

// ─── Risk Event Modal ─────────────────────────────────────────────────────────

const RiskEventModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-6">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl">
        <div className="p-6">
          <div className="flex items-center justify-between mb-5">
            <h3 className="font-black text-gray-900 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-red-500" /> 待处理风险事件
            </h3>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="bg-red-50 border border-red-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2">
              <span className="bg-red-100 text-red-700 px-2 py-0.5 rounded-full text-xs font-bold">紧急</span>
              <span className="text-xs text-gray-500">WO-2026-002</span>
            </div>
            <p className="text-sm font-bold text-gray-900">
              服务期间职工反映疼痛加剧，已暂停治疗
            </p>
            <div className="text-xs text-gray-500 space-y-1">
              <p>职工：刘建华（手外伤）</p>
              <p>执行人：陈康复师（OT）</p>
              <p>时间：2026-03-19 13:55</p>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-gray-50 rounded-b-2xl flex gap-3">
          <button onClick={onClose} className="flex-1 py-2.5 border border-gray-200 rounded-lg text-sm font-bold text-gray-600 hover:bg-gray-100">
            继续服务
          </button>
          <button onClick={onClose} className="flex-1 py-2.5 bg-red-600 text-white rounded-lg text-sm font-bold hover:bg-red-700">
            终止本次服务
          </button>
          <button onClick={onClose} className="flex-1 py-2.5 bg-amber-500 text-white rounded-lg text-sm font-bold hover:bg-amber-600">
            上报
          </button>
        </div>
      </div>
    </div>
  );
};

// ─── Review Modal ─────────────────────────────────────────────────────────────

const ReviewModal: React.FC<{ issue: EvidenceIssue; onClose: () => void }> = ({ issue, onClose }) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-6">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl">
        <div className="p-6">
          <div className="flex items-center justify-between mb-5">
            <h3 className="font-black text-gray-900">证据审核</h3>
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="space-y-3">
            <div className="text-sm">
              <span className="text-gray-500">工单号：</span>
              <span className="font-mono font-bold text-blue-600">{issue.orderId}</span>
            </div>
            <div className="text-sm">
              <span className="text-gray-500">问题类型：</span>
              <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${ISSUE_CFG[issue.issueType] || 'bg-gray-100 text-gray-700'}`}>{issue.issueType}</span>
            </div>
            <div className="text-sm">
              <span className="text-gray-500">职工：</span>
              <span className="font-bold text-gray-800">{issue.workerName}</span>
            </div>
            <div className="text-sm">
              <span className="text-gray-500">执行人：</span>
              <span className="font-bold text-gray-800">{issue.assigneeName}</span>
            </div>
          </div>
        </div>
        <div className="px-6 py-4 bg-gray-50 rounded-b-2xl flex gap-3">
          <button onClick={onClose} className="flex-1 py-2.5 bg-green-600 text-white rounded-lg text-sm font-bold hover:bg-green-700">
            通过
          </button>
          <button onClick={onClose} className="flex-1 py-2.5 bg-red-600 text-white rounded-lg text-sm font-bold hover:bg-red-700">
            驳回
          </button>
        </div>
      </div>
    </div>
  );
};

// ─── In-Progress Card ─────────────────────────────────────────────────────────

const InProgressCard: React.FC<{ order: WcServiceOrder; onDetail: () => void }> = ({ order, onDetail }) => {
  const riskCfg = RISK_CFG[order.risk];
  const injuryCls = INJURY_CFG[order.injuryType] || 'bg-gray-100 text-gray-700';
  const progressPct = Math.round((order.currentStepNum / order.totalSteps) * 100);
  const ev = order.evidence;

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-bold text-blue-600">{order.id}</span>
          <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${riskCfg.bg} ${riskCfg.cls}`}>
            {order.risk}风险
          </span>
        </div>
        <span className="text-xs text-gray-400 flex items-center gap-1">
          <Clock className="w-3 h-3" /> {order.startTime} 开始
        </span>
      </div>

      <div className="flex items-center gap-2 mb-2">
        <span className="text-sm font-black text-gray-900">{order.workerName}</span>
        <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${injuryCls}`}>{order.injuryType}</span>
      </div>

      <div className="text-xs text-gray-500 mb-3">
        执行人：<span className="font-bold text-gray-800">{order.assigneeName}</span>
        <span className="ml-1 px-1.5 py-0.5 bg-blue-100 text-blue-700 rounded text-[10px] font-bold">{order.assigneeRole}</span>
      </div>

      {/* SOP progress */}
      <div className="mb-3">
        <div className="flex items-center justify-between text-xs mb-1">
          <span className="text-gray-500">步骤 {order.currentStepNum}/{order.totalSteps}: {order.currentStep}</span>
          <span className="font-bold text-gray-700">{progressPct}%</span>
        </div>
        <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
          <div className="h-full bg-blue-500 rounded-full transition-all" style={{ width: `${progressPct}%` }} />
        </div>
      </div>

      {/* Evidence indicators */}
      <div className="flex items-center gap-3 text-xs mb-3">
        <span className={ev.gps ? 'text-green-600' : 'text-gray-400'}>
          GPS{ev.gps ? '✓' : '—'}
        </span>
        <span className={ev.photos > 0 ? 'text-green-600' : 'text-gray-400'}>
          照片({ev.photos})
        </span>
        <span className={ev.audio ? 'text-green-600' : 'text-gray-400'}>
          录音{ev.audio ? '✓' : '—'}
        </span>
        <span className={ev.vitals ? 'text-green-600' : 'text-gray-400'}>
          生命体征{ev.vitals ? '✓' : '—'}
        </span>
      </div>

      <button
        onClick={onDetail}
        className="w-full flex items-center justify-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-800 py-2 border border-blue-200 rounded-lg hover:bg-blue-50 transition-colors"
      >
        查看详情 <ChevronRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};

// ─── Main Component ───────────────────────────────────────────────────────────

const WcFulfillmentPage: React.FC = () => {
  const [tab, setTab] = useState<FulfillTab>('实时状态');
  const [evidenceOrder, setEvidenceOrder] = useState<WcServiceOrder | null>(null);
  const [showRiskModal, setShowRiskModal] = useState(false);
  const [reviewIssue, setReviewIssue] = useState<EvidenceIssue | null>(null);

  const kpis = [
    { label: '当前服务中', value: 3, color: 'text-blue-600', bg: 'bg-blue-50', icon: <Activity className="w-4 h-4" /> },
    { label: '今日待服务', value: 8, color: 'text-amber-600', bg: 'bg-amber-50', icon: <Clock className="w-4 h-4" /> },
    { label: '今日已完成', value: 12, color: 'text-green-600', bg: 'bg-green-50', icon: <CheckCircle className="w-4 h-4" /> },
    { label: '待处理风险事件', value: 1, color: 'text-red-600', bg: 'bg-red-50', icon: <AlertTriangle className="w-4 h-4" />, clickable: true },
  ];

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div>
        <h2 className="text-xl font-black text-gray-900">履约监控</h2>
        <p className="text-sm text-gray-400 mt-0.5">工伤康复上门服务实时状态、证据采集与风险事件追踪</p>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-4 gap-4">
        {kpis.map(k => (
          <div
            key={k.label}
            onClick={k.clickable ? () => setShowRiskModal(true) : undefined}
            className={`bg-white rounded-xl shadow-sm border border-gray-100 p-5 ${k.clickable ? 'cursor-pointer hover:border-red-200 hover:shadow-md transition-all' : ''}`}
          >
            <div className="flex items-center gap-2 mb-1">
              <span className={k.color}>{k.icon}</span>
              <span className={`text-2xl font-black ${k.color}`}>{k.value}</span>
            </div>
            <p className="text-xs text-gray-400">{k.label}</p>
          </div>
        ))}
      </div>

      {/* Tab navigation */}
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
          {/* Tab 1 - 实时状态 */}
          {tab === '实时状态' && (
            <div className="space-y-3">
              {IN_PROGRESS.map(o => (
                <InProgressCard key={o.id} order={o} onDetail={() => setEvidenceOrder(o)} />
              ))}
            </div>
          )}

          {/* Tab 2 - 今日完成 */}
          {tab === '今日完成' && (
            <div className="overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="bg-gray-50">
                    {['工单号', '职工', '执行人', '服务时长', '完成时间', '风险等级', '状态'].map(h => (
                      <th key={h} className="text-xs font-bold text-gray-400 uppercase tracking-wider px-3 py-2 text-left">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {COMPLETED_ORDERS.map(o => {
                    const riskCfg = RISK_CFG[o.risk];
                    const statusCls = STATUS_CFG[o.status] || 'bg-gray-100 text-gray-700';
                    return (
                      <tr key={o.id} className="hover:bg-gray-50">
                        <td className="px-3 py-2.5"><span className="font-mono text-[11px] text-blue-600 font-bold">{o.id}</span></td>
                        <td className="px-3 py-2.5 text-xs font-bold text-gray-800">{o.workerName}</td>
                        <td className="px-3 py-2.5 text-xs text-gray-600">{o.assigneeName}</td>
                        <td className="px-3 py-2.5 text-xs text-gray-600">{o.duration}</td>
                        <td className="px-3 py-2.5 text-xs text-gray-600">{o.completedTime}</td>
                        <td className="px-3 py-2.5">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${riskCfg.bg} ${riskCfg.cls}`}>{o.risk}</span>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${statusCls}`}>{o.status}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Tab 3 - 证据审核 */}
          {tab === '证据审核' && (
            <div className="space-y-3">
              {EVIDENCE_ISSUES.map(issue => (
                <div key={issue.id} className="bg-white rounded-xl border border-gray-100 p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${ISSUE_CFG[issue.issueType] || 'bg-gray-100 text-gray-700'}`}>
                        {issue.issueType}
                      </span>
                      <span className="font-mono text-xs text-blue-600 font-bold">{issue.orderId}</span>
                    </div>
                  </div>
                  <div className="text-xs text-gray-500 mb-3">
                    职工：<span className="font-bold text-gray-800">{issue.workerName}</span>
                    <span className="mx-2">·</span>
                    执行人：<span className="font-bold text-gray-800">{issue.assigneeName}</span>
                  </div>
                  <button
                    onClick={() => setReviewIssue(issue)}
                    className="px-4 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 transition-colors"
                  >
                    审核
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      {evidenceOrder && <EvidencePanel order={evidenceOrder} onClose={() => setEvidenceOrder(null)} />}
      {showRiskModal && <RiskEventModal onClose={() => setShowRiskModal(false)} />}
      {reviewIssue && <ReviewModal issue={reviewIssue} onClose={() => setReviewIssue(null)} />}
    </div>
  );
};

export default WcFulfillmentPage;
