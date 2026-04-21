import React, { useEffect, useState } from 'react';
import {
  BellRing,
  CalendarClock,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Heart,
  MapPin,
  Route,
  UserCheck,
} from 'lucide-react';
import { acknowledgeReferral, ensurePersonaSession, getPatientReferrals, ReferralData } from '../../api';

interface Props {
  onBack: () => void;
  persona: string;
}

/** 预约前的占位文案，避免展示虚假信息 */
const PLACEHOLDER = {
  hospital: '转诊中心匹配中',
  doctor: '待分配',
  dateTime: '等待转诊中心安排',
  address: '预约确认后显示',
  remark: '请耐心等待转诊中心安排，有进展会第一时间通知您',
};

const STATUS_LABEL: Record<string, string> = {
  pending: '待分流',
  routing: '分流中',
  processing: '接诊中',
  direct_booking: '绿色直约',
  triaging: '黄色分诊',
  fast_tracked: '快速通道',
  advice_requested: '专家建议中',
  advice_given: '已给建议',
  scheduled: '已预约',
  in_progress: '就诊中',
  specialist_done: '专科完成',
  referring_back: '下转接续',
  completed: '已完成',
  closed: '已闭环',
};

const STATUS_COLOR: Record<string, string> = {
  pending: 'bg-slate-50 text-slate-600 border-slate-200',
  routing: 'bg-sky-50 text-sky-600 border-sky-200',
  processing: 'bg-blue-50 text-blue-600 border-blue-200',
  direct_booking: 'bg-emerald-50 text-emerald-600 border-emerald-200',
  triaging: 'bg-amber-50 text-amber-600 border-amber-200',
  fast_tracked: 'bg-rose-50 text-rose-600 border-rose-200',
  advice_requested: 'bg-indigo-50 text-indigo-600 border-indigo-200',
  advice_given: 'bg-indigo-50 text-indigo-600 border-indigo-200',
  scheduled: 'bg-blue-50 text-blue-600 border-blue-200',
  in_progress: 'bg-cyan-50 text-cyan-600 border-cyan-200',
  specialist_done: 'bg-violet-50 text-violet-600 border-violet-200',
  referring_back: 'bg-orange-50 text-orange-600 border-orange-200',
  completed: 'bg-green-50 text-green-600 border-green-200',
  closed: 'bg-emerald-50 text-emerald-600 border-emerald-200',
};

const CONSULT_MODE_LABEL: Record<string, string> = {
  OFFLINE: '线下转诊',
  REMOTE: '远程会诊',
  ADVICE: '专家建议中',
};

const CONSULT_MODE_COLOR: Record<string, string> = {
  OFFLINE: 'bg-blue-50 text-blue-700 border-blue-200',
  REMOTE: 'bg-purple-50 text-purple-700 border-purple-200',
  ADVICE: 'bg-indigo-50 text-indigo-700 border-indigo-200',
};

const ReferralStatusPage: React.FC<Props> = ({ onBack, persona }) => {
  const [referrals, setReferrals] = useState<ReferralData[]>([]);
  const [toast, setToast] = useState('');
  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 2500); };

  const load = () => {
    ensurePersonaSession(persona)
      .then(() => getPatientReferrals(persona))
      .then(data => setReferrals(data))
      .catch(() => {});
  };

  useEffect(() => {
    load();
    const timer = setInterval(load, 30_000);
    return () => clearInterval(timer);
  }, [persona]);

  const ref = referrals.find(r => !['completed', 'closed'].includes(r.status)) ?? referrals[0] ?? null;
  const laneText = ref?.lane === 'RED' ? '红色快速通道'
    : ref?.lane === 'YELLOW' ? '黄色分诊通道'
    : ref?.lane === 'GREEN' ? '绿色直约通道'
    : '转诊中心处理中';
  const appointmentText = ref?.appointmentTime
    ? ref.appointmentTime.slice(0, 16).replace('T', ' ')
    : ref?.createdAt ? `已创建 · ${ref.createdAt.substring(0, 10)}` : PLACEHOLDER.dateTime;

  const handleAcknowledge = async () => {
    if (!ref) return;
    try {
      await acknowledgeReferral(ref.id, persona);
      showToast('已记录您已知悉下一步安排');
      load();
    } catch {
      showToast('记录失败，请稍后重试');
    }
  };

  return (
    <div className="h-full bg-gray-50 flex flex-col">
      <div className="bg-white px-4 py-3 flex items-center border-b border-gray-100 h-[64px] shrink-0">
        <button onClick={onBack} className="p-1 -ml-2">
          <ChevronLeft className="w-6 h-6 text-gray-700" />
        </button>
        <h1 className="text-base font-bold text-gray-900 flex-1 text-center pr-6">转诊进展</h1>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <div className="bg-blue-600 text-white p-5 rounded-2xl shadow-lg relative overflow-hidden">
          <div className="relative z-10">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-2 h-2 rounded-full bg-amber-300 animate-pulse" />
              <span className="text-[10px] font-black uppercase tracking-widest text-blue-200">家医转诊安排</span>
            </div>
            <p className="text-base font-black leading-snug">
              {ref?.status === 'closed' ? '您的转诊流程已完成闭环' : '转诊中心正在为您协调最合适的服务'}
            </p>
            <p className="text-[11px] text-blue-200 mt-1">{laneText}</p>
          </div>
        </div>

        {ref && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
            <div className="flex items-center gap-2">
              <Route className="w-4 h-4 text-blue-500" />
              <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">转诊中心状态</p>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-[9px] text-slate-400 font-bold mb-1">当前状态</p>
                <p className="text-xs font-black text-slate-900">{STATUS_LABEL[ref.status] ?? ref.status}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-[9px] text-slate-400 font-bold mb-1">目标科室</p>
                <p className="text-xs font-black text-slate-900">{ref.targetDepartment ?? ref.targetRole ?? '待匹配'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-[9px] text-slate-400 font-bold mb-1">协调备注</p>
                <p className="text-[10px] text-slate-600 leading-relaxed">{ref.coordinatorNote ?? '转诊中心正在核对资料与容量。'}</p>
              </div>
              <div className="bg-slate-50 rounded-xl p-3">
                <p className="text-[9px] text-slate-400 font-bold mb-1">患者确认</p>
                <p className="text-xs font-black text-slate-900">{ref.nextStepAcknowledged ? '已知悉' : '待确认'}</p>
              </div>
            </div>
            {ref.consultMode && (
              <div className={`mt-3 rounded-xl border px-3 py-2.5 flex items-center justify-between ${
                CONSULT_MODE_COLOR[ref.consultMode] ?? 'bg-slate-50 border-slate-200'
              }`}>
                <div>
                  <p className="text-[9px] font-bold opacity-70">会诊方式</p>
                  <p className="text-xs font-black mt-0.5">
                    {CONSULT_MODE_LABEL[ref.consultMode] ?? ref.consultMode}
                  </p>
                </div>
                {ref.lane === 'RED' && (
                  <span className="text-[9px] font-black px-2 py-1 rounded-full bg-rose-100 text-rose-700 border border-rose-200">
                    🔴 快速通道
                  </span>
                )}
                {ref.lane !== 'RED' && ref.consultSlaHours && (
                  <span className="text-[9px] text-slate-500">
                    响应 SLA ≤{ref.consultSlaHours}h
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="bg-gray-50 border-b border-gray-100 px-4 py-2.5 flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <CalendarClock className="w-3.5 h-3.5 text-gray-500" />
              <span className="text-[10px] font-black text-gray-500 uppercase tracking-widest">就诊预约详情</span>
            </div>
            <span className={`text-[9px] font-black px-2 py-0.5 rounded-full border ${
              ref ? (STATUS_COLOR[ref.status] ?? STATUS_COLOR.pending) : STATUS_COLOR.pending
            }`}>
              {ref ? (STATUS_LABEL[ref.status] ?? ref.status) : '等待中'}
            </span>
          </div>
          <div className="p-4 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-blue-50 rounded-xl p-3">
                <p className="text-[9px] text-blue-400 font-bold mb-1">就诊医院</p>
                <p className="text-xs font-black text-blue-900">
                  {ref?.targetInstitution ?? ref?.targetName ?? PLACEHOLDER.hospital}
                </p>
              </div>
              <div className="bg-purple-50 rounded-xl p-3">
                <p className="text-[9px] text-purple-400 font-bold mb-1">接诊医生</p>
                <p className="text-xs font-black text-purple-900">
                  {ref?.assignedSpecialistName ?? ref?.suggestedSpecialistName ?? ref?.targetRole ?? PLACEHOLDER.doctor}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 bg-amber-50 rounded-xl px-4 py-3">
              <Clock className="w-4 h-4 text-amber-500 shrink-0" />
              <div>
                <p className="text-[9px] text-amber-500 font-bold">预约时间</p>
                <p className="text-sm font-black text-amber-900">{appointmentText}</p>
              </div>
            </div>

            <div className="flex items-start gap-3 bg-gray-50 rounded-xl px-4 py-3">
              <MapPin className="w-4 h-4 text-gray-400 shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="text-[9px] text-gray-400 font-bold">就诊地址</p>
                <p className="text-xs font-bold text-gray-700">{ref?.appointmentLocation ?? PLACEHOLDER.address}</p>
              </div>
              <button
                onClick={() => showToast('地图功能即将开放')}
                className="text-[9px] text-blue-600 font-black bg-blue-50 px-2.5 py-1 rounded-lg shrink-0"
              >
                查看地图
              </button>
            </div>

            <div className="bg-orange-50 border border-orange-100 rounded-xl px-4 py-3">
              <p className="text-[9px] text-orange-500 font-bold mb-0.5">就诊须知</p>
              <p className="text-[10px] text-orange-800 leading-relaxed">
                {ref?.coordinatorNote ?? ref?.referralBackNote ?? PLACEHOLDER.remark}
              </p>
            </div>
          </div>
        </div>

        {ref?.specialistReportJson && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
            <div className="flex items-center gap-2">
              <BellRing className="w-4 h-4 text-violet-500" />
              <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest">专科摘要已回传</p>
            </div>
            <pre className="mt-3 whitespace-pre-wrap rounded-xl bg-slate-50 p-3 text-[10px] leading-5 text-slate-600">
              {ref.specialistReportJson}
            </pre>
          </div>
        )}

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 space-y-3">
          <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">就医流程</p>
          {[
            { icon: '📋', text: '携带医保卡和身份证前往挂号窗口，出示家医开具的转诊单' },
            { icon: '🏥', text: '按预约时间到对应服务线就诊，现场将由院内排班到具体专家' },
            { icon: '📄', text: '就诊结束后保留检查报告和处方单，家医团队会继续安排后续管理' },
          ].map((step, i) => (
            <div key={i} className="flex items-start gap-3">
              <span className="text-base shrink-0">{step.icon}</span>
              <p className="text-[10px] text-gray-600 leading-relaxed">{step.text}</p>
            </div>
          ))}
        </div>

        <div className="bg-gradient-to-r from-emerald-50 to-teal-50 rounded-2xl border border-emerald-100 p-4 flex gap-3">
          <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center shrink-0">
            <Heart className="w-5 h-5 text-emerald-600" />
          </div>
          <div>
            <p className="text-xs font-black text-emerald-900">家医团队会继续接续您</p>
            <p className="text-[10px] text-emerald-600 mt-0.5 leading-relaxed">
              专科摘要回传后，社区家医会结合转诊结果继续安排慢病管理、回访或下转接续，请留意后续通知。
            </p>
          </div>
        </div>

        <div className="space-y-2">
          {ref && !ref.nextStepAcknowledged && ['specialist_done', 'referring_back', 'closed'].includes(ref.status) && (
            <button
              onClick={handleAcknowledge}
              className="w-full py-3.5 bg-emerald-600 text-white rounded-xl font-bold text-sm shadow-lg shadow-emerald-100 flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
            >
              <CheckCircle2 className="w-4 h-4" /> 我已知悉下一步安排
            </button>
          )}
          <button
            onClick={() => showToast('已记录就诊完成，家医将尽快查阅并联系您')}
            className="w-full py-3.5 bg-blue-600 text-white rounded-xl font-bold text-sm shadow-lg shadow-blue-100 flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
          >
            <CheckCircle2 className="w-4 h-4" /> 就诊已完成，通知家医
          </button>
          <button
            onClick={() => showToast('请前往【上传报告】页面上传检查结果')}
            className="w-full py-3 bg-white border border-gray-200 text-gray-700 rounded-xl font-bold text-sm flex items-center justify-center gap-2 active:bg-gray-50 transition-colors"
          >
            <UserCheck className="w-4 h-4" /> 上传就诊报告给家医
          </button>
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-gray-900/90 text-white text-xs font-bold px-4 py-2.5 rounded-full z-50 shadow-lg whitespace-nowrap pointer-events-none">
          {toast}
        </div>
      )}
    </div>
  );
};

export default ReferralStatusPage;
