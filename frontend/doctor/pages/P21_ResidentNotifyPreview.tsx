import React, { useEffect, useState } from 'react';
import { PageId } from '../types';
import {
  Smartphone, CheckCircle2, Bell,
  Shield, Users, Send,
  Activity, Clock, ArrowRightLeft
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { getDoctorNotifications, type PushNotification } from '../api';
import { LoadingView, ErrorView, EmptyView } from '../../shared/StateViews';

interface ResidentNotifyPreviewProps {
  residentId: string | null;
  onNavigate: (page: PageId, params?: any) => void;
}

type ViewMode = 'doctor' | 'resident';
type NotifyType = 'followup' | 'task' | 'referral' | 'service';

const serviceFlow = [
  { date: '2024-02-26 15:12', actor: '张建国医生', action: '完成血压异常干预随访', status: 'done', color: 'blue' },
  { date: '2024-02-26 15:13', actor: '系统', action: '服务确认通知已推送至参保人APP', status: 'done', color: 'emerald' },
  { date: '待确认', actor: '王大爷', action: '确认本次服务', status: 'pending', color: 'amber' },
  { date: '完成后', actor: '系统', action: '生成绩效结算记录', status: 'future', color: 'slate' },
];

const ResidentNotifyPreview: React.FC<ResidentNotifyPreviewProps> = ({ residentId, onNavigate }) => {
  const [viewMode, setViewMode] = useState<ViewMode>('doctor');
  const [confirmedN1, setConfirmedN1] = useState(false);
  const [confirmedN2, setConfirmedN2] = useState(false);
  const [apiNotifications, setApiNotifications] = useState<PushNotification[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError(false);
    getDoctorNotifications()
      .then((data) => {
        if (data.length > 0) {
          setApiNotifications(data);
        } else {
          setApiNotifications([]);
        }
      })
      .catch(() => {
        setApiNotifications([]);
        setError(true);
      })
      .finally(() => setLoading(false));
  }, []);

  const displayNotifications = apiNotifications
    ? apiNotifications.map((notification) => ({
        id: notification.id.toString(),
        type: notification.type as NotifyType,
        title: notification.title,
        desc: notification.desc,
        time: notification.time,
        status: notification.status,
        detail: {
          service: notification.detail.templateName,
          doctor: '张建国 家庭医生',
          summary: notification.desc,
          suggestion: '',
          taskType: notification.detail.taskType,
          deadline: notification.detail.deadline,
          instruction: notification.desc,
        },
      }))
    : [];

  const totalCount = displayNotifications.length;
  const pendingCount = displayNotifications.filter((notification) => notification.status === 'pending').length;
  const confirmedCount = totalCount - pendingCount;

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-y-auto custom-scrollbar pb-24">
      {/* 视角切换 */}
      <div className="bg-white p-4 border-b border-slate-100 sticky top-0 z-10">
        <div className="flex bg-slate-100 p-1 rounded-xl">
          <button
            onClick={() => setViewMode('doctor')}
            className={`flex-1 py-2 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1.5 transition-all ${
              viewMode === 'doctor' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-400'
            }`}
          >
            <Users size={12} /> 家医视角
          </button>
          <button
            onClick={() => setViewMode('resident')}
            className={`flex-1 py-2 rounded-lg text-[10px] font-bold flex items-center justify-center gap-1.5 transition-all ${
              viewMode === 'resident' ? 'bg-white text-purple-600 shadow-sm' : 'text-slate-400'
            }`}
          >
            <Smartphone size={12} /> 居民端预览
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {viewMode === 'doctor' && (
          <motion.div
            key="doctor"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 10 }}
            className="p-4 space-y-4"
          >
            {loading ? (
              <LoadingView text="正在加载系统通知" />
            ) : error ? (
              <ErrorView text="系统通知加载失败，请刷新重试" />
            ) : displayNotifications.length === 0 ? (
              <EmptyView text="暂无系统通知" />
            ) : (
              <>
            {/* 推送状态概览 */}
            <div className="bg-blue-600 rounded-2xl p-5 text-white">
              <div className="flex items-center gap-2 mb-3">
                <Send size={16} />
                <span className="text-xs font-black">已推送至居民参保人端</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div>
                  <div className="text-xl font-black">{totalCount}</div>
                  <div className="text-[9px] text-blue-200">推送通知</div>
                </div>
                <div className="border-x border-white/20">
                  <div className="text-xl font-black text-amber-300">{pendingCount}</div>
                  <div className="text-[9px] text-blue-200">待居民确认</div>
                </div>
                <div>
                  <div className="text-xl font-black text-emerald-300">{confirmedCount}</div>
                  <div className="text-[9px] text-blue-200">已完成确认</div>
                </div>
              </div>
            </div>

            {/* 服务流时间轴 */}
            <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4">服务闭环状态</p>
              <div className="relative">
                <div className="absolute left-3 top-0 bottom-0 w-0.5 bg-slate-100" />
                <div className="space-y-4">
                  {serviceFlow.map((item, i) => (
                    <div key={i} className="flex gap-4 relative">
                      <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[8px] font-bold z-10 shrink-0 ${
                        item.status === 'done' ? `bg-${item.color}-500 text-white` :
                        item.status === 'pending' ? 'bg-amber-400 text-white animate-pulse' :
                        'bg-slate-100 text-slate-300'
                      }`}>
                        {item.status === 'done' ? '✓' : item.status === 'pending' ? '!' : '…'}
                      </div>
                      <div className="flex-1 pt-0.5">
                        <div className="text-[10px] font-black text-slate-800">{item.action}</div>
                        <div className="text-[9px] text-slate-400 mt-0.5">
                          {item.actor} · {item.date}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 推送明细 */}
            <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">推送详情（家医视角）</p>
              <div className="space-y-3">
                {displayNotifications.map(n => (
                  <div key={n.id} className={`p-3 rounded-xl border ${
                    n.status === 'pending' ? 'bg-amber-50 border-amber-100' : 'bg-emerald-50 border-emerald-100'
                  }`}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-black text-slate-800">{n.title}</span>
                      <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded ${
                        n.status === 'pending' ? 'bg-amber-100 text-amber-600' : 'bg-emerald-100 text-emerald-600'
                      }`}>
                        {n.status === 'pending' ? '待确认' : '已确认'}
                      </span>
                    </div>
                    <p className="text-[9px] text-slate-500">{n.desc}</p>
                    <p className="text-[8px] text-slate-400 mt-1">{n.time} · 已送达居民APP</p>
                  </div>
                ))}
              </div>
            </div>

            <button
              onClick={() => setViewMode('resident')}
              className="w-full py-3 bg-purple-50 border border-purple-200 text-purple-600 rounded-2xl text-xs font-bold flex items-center justify-center gap-2"
              >
                <Smartphone size={16} /> 切换至居民端预览视角
              </button>
              </>
            )}
          </motion.div>
        )}

        {viewMode === 'resident' && (
          <motion.div
            key="resident"
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            className="p-4"
          >
            {/* 说明横幅 */}
            <div className="flex items-center gap-2 px-3 py-2 bg-purple-50 rounded-xl border border-purple-100 mb-4">
              <Smartphone size={13} className="text-purple-500" />
              <span className="text-[9px] text-purple-600 font-bold">以下为王大爷在参保人APP中看到的界面效果（模拟预览）</span>
            </div>

            {/* 模拟手机界面 */}
            <div className="bg-white rounded-3xl border-2 border-slate-200 overflow-hidden shadow-xl">
              {/* 模拟状态栏 */}
              <div className="bg-gray-50 px-5 py-2 flex justify-between items-center">
                <span className="text-[10px] font-bold text-slate-600">9:41</span>
                <div className="flex gap-1 text-slate-400">
                  <span className="text-[9px]">●●●</span>
                </div>
              </div>

              {/* 模拟App Header */}
              <div className="bg-white px-4 py-3 border-b border-gray-100">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-black text-slate-900">健康管理</span>
                  <div className="relative">
                    <Bell size={18} className="text-slate-600" />
                    <div className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full flex items-center justify-center">
                      <span className="text-[8px] text-white font-black">3</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 待办任务区 */}
              <div className="p-4 bg-gray-50">
                <p className="text-[10px] font-black text-gray-500 uppercase tracking-wider mb-3">待办事项</p>

                {/* 服务确认卡 */}
                <div className={`bg-white rounded-2xl p-4 border mb-3 transition-all ${
                  confirmedN1 ? 'border-emerald-200' : 'border-amber-200'
                }`}>
                  <div className="flex items-start gap-3">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      confirmedN1 ? 'bg-emerald-100' : 'bg-amber-100'
                    }`}>
                      {confirmedN1 ? <CheckCircle2 size={18} className="text-emerald-600" /> : <Shield size={18} className="text-amber-600" />}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-[11px] font-black text-gray-900">
                          {confirmedN1 ? '服务已确认 ✓' : '服务待确认'}
                        </span>
                        <span className={`text-[8px] font-bold px-1 py-0.5 rounded ${
                          confirmedN1 ? 'bg-emerald-100 text-emerald-600' : 'bg-amber-100 text-amber-600'
                        }`}>
                          {confirmedN1 ? '已完成' : '需要您'}
                        </span>
                      </div>
                      <p className="text-[9px] text-gray-500">张建国医生完成了您的血压异常干预随访</p>
                      <p className="text-[9px] text-gray-400 mt-0.5">处置：减少食盐摄入，3天后复测血压</p>
                    </div>
                  </div>
                  {!confirmedN1 && (
                    <div className="grid grid-cols-2 gap-2 mt-3">
                      <button
                        onClick={() => onNavigate(PageId.CHAT_WINDOW)}
                        className="py-2 bg-gray-100 text-gray-500 rounded-xl text-[9px] font-bold active:scale-95 transition-transform"
                      >
                        有问题反馈
                      </button>
                      <button
                        onClick={() => setConfirmedN1(true)}
                        className="py-2 bg-emerald-500 text-white rounded-xl text-[9px] font-bold"
                      >
                        ✓ 确认服务
                      </button>
                    </div>
                  )}
                </div>

                {/* 健康任务卡 */}
                <div className={`bg-white rounded-2xl p-4 border mb-3 transition-all ${
                  confirmedN2 ? 'border-emerald-200' : 'border-blue-200'
                }`}>
                  <div className="flex items-start gap-3">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      confirmedN2 ? 'bg-emerald-100' : 'bg-blue-100'
                    }`}>
                      {confirmedN2 ? <CheckCircle2 size={18} className="text-emerald-600" /> : <Activity size={18} className="text-blue-600" />}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-[11px] font-black text-gray-900">
                          {confirmedN2 ? '血压已上传 ✓' : '健康任务待完成'}
                        </span>
                        <span className={`text-[8px] font-bold px-1 py-0.5 rounded flex items-center gap-0.5 ${
                          confirmedN2 ? 'bg-emerald-100 text-emerald-600' : 'bg-blue-100 text-blue-600'
                        }`}>
                          {confirmedN2 ? '已完成' : <><Clock size={8} /> 明日09:00</>}
                        </span>
                      </div>
                      <p className="text-[9px] text-gray-500">张建国医生要求您上传血压数值</p>
                    </div>
                  </div>
                  {!confirmedN2 && (
                    <button
                      onClick={() => setConfirmedN2(true)}
                      className="w-full mt-3 py-2 bg-blue-600 text-white rounded-xl text-[9px] font-bold"
                    >
                      去记录血压 →
                    </button>
                  )}
                </div>

                {/* 转诊进展 */}
                <div className="bg-white rounded-2xl p-4 border border-purple-200">
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-purple-100 flex items-center justify-center shrink-0">
                      <ArrowRightLeft size={18} className="text-purple-600" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-[11px] font-black text-gray-900">转诊进展</span>
                        <span className="text-[8px] font-bold bg-purple-100 text-purple-600 px-1 py-0.5 rounded">处理中</span>
                      </div>
                      <p className="text-[9px] text-gray-500">您的家庭医生正在为您联系心内科李主任</p>
                      <div className="mt-2 flex items-center gap-1.5 text-[8px] text-purple-500 font-bold">
                        <div className="w-1.5 h-1.5 bg-purple-400 rounded-full animate-pulse" />
                        预计3个工作日内回复
                      </div>
                    </div>
                  </div>
                </div>

                {/* 服务团队 */}
                <div className="mt-3 bg-white rounded-2xl p-4 border border-slate-100">
                  <p className="text-[9px] font-black text-gray-500 mb-3">我的服务团队</p>
                  {[
                    { name: '张建国', role: '家庭医生', color: 'bg-blue-100 text-blue-700' },
                    { name: '李主任', role: '协作·心内科', color: 'bg-purple-100 text-purple-700' },
                    { name: '陈照护师', role: '长护险照护', color: 'bg-amber-100 text-amber-700' },
                  ].map(m => (
                    <div key={m.name} className="flex items-center gap-2 py-1.5">
                      <div className={`w-7 h-7 rounded-lg text-[10px] font-black flex items-center justify-center ${m.color}`}>
                        {m.name[0]}
                      </div>
                      <div>
                        <p className="text-[9px] font-black text-gray-800">{m.name}</p>
                        <p className="text-[8px] text-gray-400">{m.role}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* 实时同步说明 */}
            {(confirmedN1 || confirmedN2) && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-3 p-3 bg-emerald-50 border border-emerald-100 rounded-2xl"
              >
                <div className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-emerald-500" />
                  <p className="text-[10px] text-emerald-700 font-bold">居民操作已实时同步至家医端</p>
                </div>
                <p className="text-[9px] text-emerald-500 mt-0.5">您的任务追踪页将收到确认通知，绩效结算流程已启动</p>
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* 底部返回 */}
      <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-[390px] bg-white border-t border-slate-100 p-4 z-50">
        <button
          onClick={() => onNavigate(PageId.TASK_CENTER)}
          className="w-full bg-slate-900 text-white py-3.5 rounded-2xl font-bold text-sm"
        >
          返回任务中心
        </button>
      </div>
    </div>
  );
};

export default ResidentNotifyPreview;
