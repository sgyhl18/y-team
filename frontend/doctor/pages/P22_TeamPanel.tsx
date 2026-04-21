import React, { useEffect, useState } from 'react';
import { PageId } from '../types';
import {
  Stethoscope, Pill, Heart, User, Plus, MessageSquare,
  ClipboardList, Activity, TrendingUp,
  Users, CheckCircle2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { getDoctorTeam, type TeamInfo } from '../api';
import { LoadingView, ErrorView, EmptyView } from '../../shared/StateViews';

interface TeamPanelProps {
  onNavigate: (page: PageId, params?: any) => void;
}

const colorMap: Record<string, { bg: string; icon: string; light: string }> = {
  blue: { bg: 'bg-blue-600', icon: 'text-white', light: 'bg-blue-50 text-blue-600' },
  purple: { bg: 'bg-purple-100', icon: 'text-purple-600', light: 'bg-purple-50 text-purple-600' },
  emerald: { bg: 'bg-emerald-100', icon: 'text-emerald-600', light: 'bg-emerald-50 text-emerald-600' },
  amber: { bg: 'bg-amber-100', icon: 'text-amber-600', light: 'bg-amber-50 text-amber-600' },
  pink: { bg: 'bg-pink-100', icon: 'text-pink-600', light: 'bg-pink-50 text-pink-600' },
};

const TeamPanel: React.FC<TeamPanelProps> = ({ onNavigate }) => {
  const [showAddModal, setShowAddModal] = useState(false);
  const [apiTeam, setApiTeam] = useState<TeamInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError(false);
    getDoctorTeam()
      .then((data) => {
        if (data.members && data.members.length > 0) {
          setApiTeam(data);
        } else {
          setApiTeam(null);
        }
      })
      .catch(() => {
        setApiTeam(null);
        setError(true);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <LoadingView text="正在加载团队信息" />;
  }

  if (error) {
    return <ErrorView text="团队信息加载失败，请刷新重试" />;
  }

  if (!apiTeam || apiTeam.members.length === 0) {
    return <EmptyView text="暂无团队成员" />;
  }

  const displayMembers = apiTeam.members.map((member, index) => {
    const icon = member.role.includes('家庭医生')
      ? Stethoscope
      : member.role.includes('专科')
        ? Activity
        : member.role.includes('药')
          ? Pill
          : member.role.includes('照护')
            ? Heart
            : User;
    const color = ['blue', 'purple', 'emerald', 'amber', 'pink'][index % 5];
    return {
      id: member.id,
      name: member.name,
      role: member.role,
      type: member.type,
      institution: member.institution,
      specialty: member.specialty || '',
      icon,
      color,
      isMe: member.isMe,
    };
  });

  const teamSize = apiTeam.teamSize;

  return (
    <div className="min-h-full bg-slate-50 overflow-y-auto custom-scrollbar pb-20">
      {/* 团队概况 */}
      <div className="bg-white p-5 border-b border-slate-100">
        <div className="grid grid-cols-3 gap-3 mb-4">
          <StatCard label="团队成员" value={teamSize.toString()} icon={<Users size={16} className="text-blue-500" />} color="blue" />
          <StatCard label="今日在线" value="—" icon={<CheckCircle2 size={16} className="text-emerald-500" />} color="emerald" />
          <StatCard label="签约居民" value="—" icon={<Activity size={16} className="text-purple-500" />} color="purple" />
        </div>

        {/* 本月团队绩效 */}
        <div className="bg-slate-900 rounded-2xl p-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <TrendingUp size={14} className="text-blue-400" />
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">本月团队绩效</span>
                </div>
            <span className="text-[9px] text-slate-400 font-bold">待接入</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div>
              <div className="text-base font-black text-white">—<span className="text-[10px]">分</span></div>
              <div className="text-[8px] text-slate-500">综合评分</div>
                </div>
                <div className="border-x border-white/10">
              <div className="text-base font-black text-emerald-400">—<span className="text-[10px]">%</span></div>
              <div className="text-[8px] text-slate-500">闭环率</div>
                </div>
                <div>
              <div className="text-base font-black text-amber-400">—</div>
              <div className="text-[8px] text-slate-500">预估收益</div>
                </div>
              </div>
        </div>
      </div>

      {/* 成员列表 */}
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">成员列表</p>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1 text-[10px] font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full"
          >
            <Plus size={11} /> 申请新增成员
          </button>
        </div>

        {displayMembers.map(m => {
          const Icon = m.icon;
          const cc = colorMap[m.color];
          return (
            <div
              key={m.id}
              className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm"
            >
              <div className="flex items-start gap-3">
                <div className="relative shrink-0">
                  <div className={`w-12 h-12 rounded-2xl ${cc.bg} flex items-center justify-center`}>
                    <Icon size={20} className={cc.icon} />
                  </div>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-sm font-black text-slate-900">{m.name}</span>
                    {m.isMe && <span className="text-[8px] bg-blue-100 text-blue-600 px-1.5 py-0.5 rounded font-bold">本人</span>}
                    <span className="text-[8px] px-1.5 py-0.5 rounded font-bold bg-slate-100 text-slate-400">待接入</span>
                  </div>
                  <div className="text-[9px] text-slate-500 font-bold">{m.role} · {m.type}</div>
                  <div className="text-[9px] text-slate-400">{m.institution}</div>
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    {m.specialty.split(' · ').filter(Boolean).map(s => (
                      <span key={s} className={`text-[8px] px-1.5 py-0.5 rounded font-bold ${cc.light}`}>{s}</span>
                    ))}
                  </div>
                </div>
              </div>

              {/* 今日工作量 */}
              <div className="mt-3 pt-3 border-t border-slate-50 grid grid-cols-3 text-center">
                <div>
                  <div className="text-xs font-black text-slate-800">—</div>
                  <div className="text-[8px] text-slate-400 whitespace-nowrap">今日任务</div>
                </div>
                <div className="border-x border-slate-50">
                  <div className="text-xs font-black text-emerald-600">—</div>
                  <div className="text-[8px] text-slate-400 whitespace-nowrap">已完成</div>
                </div>
                <div>
                  <div className="text-xs font-black text-blue-600">—</div>
                  <div className="text-[8px] text-slate-400 whitespace-nowrap">协作范围</div>
                </div>
              </div>

              {/* 快捷操作 */}
              {!m.isMe && (
                <div className="mt-3 flex gap-2">
                  <button
                    onClick={() => onNavigate(PageId.MESSAGE_LIST)}
                    className="flex-1 py-2 bg-slate-50 border border-slate-100 rounded-xl text-[9px] font-bold text-slate-600 flex items-center justify-center gap-1"
                  >
                    <MessageSquare size={11} /> 发消息
                  </button>
                  <button
                    onClick={() => onNavigate(PageId.REFERRAL_CREATE, { mode: 'delegate' })}
                    className="flex-1 py-2 bg-blue-50 border border-blue-100 rounded-xl text-[9px] font-bold text-blue-600 flex items-center justify-center gap-1"
                  >
                    <ClipboardList size={11} /> 派任务
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 新增成员弹窗 */}
      <AnimatePresence>
        {showAddModal && (
          <>
            <div className="fixed inset-0 bg-black/40 z-[60]" onClick={() => setShowAddModal(false)} />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              className="fixed bottom-0 left-1/2 -translate-x-1/2 w-[390px] bg-white rounded-t-[2.5rem] p-6 z-[70]"
            >
              <div className="w-12 h-1.5 bg-slate-100 rounded-full mx-auto mb-5" />
              <h4 className="text-base font-black text-slate-900 mb-1">申请新增团队成员</h4>
              <p className="text-[10px] text-slate-400 mb-5">填写成员信息后，系统将向其发送加入邀请，经其确认后加入团队</p>

              <div className="space-y-3 mb-5">
                <div>
                  <label className="text-[10px] text-slate-400 font-bold mb-1 block">成员类型</label>
                  <select className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs text-slate-700 focus:outline-none">
                    <option>专科医生（转诊协作）</option>
                    <option>药师（药学服务）</option>
                    <option>长护险照护师</option>
                    <option>社区护士</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 font-bold mb-1 block">姓名 / 工号</label>
                  <input className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs text-slate-700 focus:outline-none" placeholder="输入成员姓名或工号搜索" />
                </div>
                <div>
                  <label className="text-[10px] text-slate-400 font-bold mb-1 block">所属机构</label>
                  <input className="w-full bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs text-slate-700 focus:outline-none" placeholder="输入医院/机构名称" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button onClick={() => setShowAddModal(false)} className="py-3.5 bg-slate-100 text-slate-600 rounded-2xl font-bold text-sm">取消</button>
                <button onClick={() => setShowAddModal(false)} className="py-3.5 bg-blue-600 text-white rounded-2xl font-bold text-sm shadow-lg shadow-blue-100">发送邀请</button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

const StatCard = ({ label, value, icon, color }: { label: string; value: string; icon: React.ReactNode; color: string }) => {
  const bg = color === 'blue' ? 'bg-blue-50' : color === 'emerald' ? 'bg-emerald-50' : 'bg-purple-50';
  return (
    <div className={`${bg} rounded-2xl p-3 text-center overflow-hidden`}>
      <div className="flex justify-center mb-1">{icon}</div>
      <div className="text-lg font-black text-slate-900 leading-tight">{value}</div>
      <div className="text-[9px] text-slate-500 font-bold leading-snug mt-0.5">{label}</div>
    </div>
  );
};

export default TeamPanel;
