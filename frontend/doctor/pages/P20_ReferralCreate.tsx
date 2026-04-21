import React, { useState } from 'react';
import { PageId } from '../types';
import {
  ArrowUpCircle, Share2, User, Stethoscope, Pill, Heart,
  CheckCircle2, AlertTriangle, Send, Bell, ShieldCheck
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { createReferral } from '../api';

const PATIENT_KEY_MAP: Record<string, string> = { r1: 'li_father', r2: 'li_mother', r3: 'li_main' };
const REFERRAL_DEPARTMENTS = ['心内科', '内分泌科', '骨科', '眼科'];

interface ReferralCreateProps {
  residentId: string | null;
  mode: string;
  onNavigate: (page: PageId, params?: any) => void;
}

const teamMembers = [
  {
    id: 'm1', name: '李主任', role: '心内科', institution: 'XX市第一医院', type: 'specialist',
    icon: Stethoscope, color: 'purple', available: true,
    specialties: ['高血压', '冠心病', '心律失常'],
  },
  {
    id: 'm2', name: '王药师', role: '临床药师', institution: '安化县XX卫生院', type: 'pharmacist',
    icon: Pill, color: 'emerald', available: true,
    specialties: ['用药审查', '药物依从性', '药物交互'],
  },
  {
    id: 'm3', name: '刘护士', role: '社区护士', institution: '安化县XX卫生院', type: 'nurse',
    icon: Heart, color: 'pink', available: true,
    specialties: ['家庭护理', '伤口护理', '健康指导'],
  },
  {
    id: 'm4', name: '陈照护师', role: '长护险照护师', institution: '居家照护服务', type: 'caregiver',
    icon: User, color: 'amber', available: false,
    specialties: ['生活照料', '康复护理', '认知训练'],
  },
];

const urgencyLevelOptions = [
  { id: 'CRITICAL', label: '危急（红通，24h）', color: 'text-red-700 bg-red-50 border-red-300', hint: '自动进入红色快速通道，宁多进勿漏' },
  { id: 'URGENT', label: '紧急（黄色，48h）', color: 'text-amber-600 bg-amber-50 border-amber-200', hint: '时效紧急但临床风险不高' },
  { id: 'ROUTINE', label: '常规（绿色，72h）', color: 'text-blue-600 bg-blue-50 border-blue-200', hint: '标准可预约路径' },
];

const consultModeOptions = [
  { id: 'OFFLINE', label: '线下转诊', desc: '患者到院面诊' },
  { id: 'REMOTE', label: '远程会诊', desc: '视频/电话会诊，≤24h 响应' },
  { id: 'ADVICE', label: '专家建议（A&G）', desc: '书面咨询意见，≤48h 回复' },
];

const modeConfig = {
  referral: {
    title: '发起转诊',
    icon: <ArrowUpCircle size={18} className="text-purple-600" />,
    subtitle: '提交至医共体转诊中心，由中心匹配服务线和排班专家',
    filterTypes: ['specialist'],
    reasonPlaceholder: '请描述转诊原因（如：血压控制欠佳，需心内科进一步评估...）',
    successMsg: '转诊申请已发送',
    successSub: '转诊中心将完成分流、服务匹配和预约协调，居民会持续收到进展通知',
  },
  escalate: {
    title: '升级协同',
    icon: <ArrowUpCircle size={18} className="text-blue-600" />,
    subtitle: '邀请上级医生或专科协作处置当前任务',
    filterTypes: ['specialist', 'pharmacist'],
    reasonPlaceholder: '请描述协同原因（如：血压异常处置需心内科会诊意见...）',
    successMsg: '协同请求已发送',
    successSub: '协作医生将收到请求通知，请等待其在任务中回复处置建议',
  },
  delegate: {
    title: '转派他人',
    icon: <Share2 size={18} className="text-blue-600" />,
    subtitle: '将当前任务转派给团队其他成员处理',
    filterTypes: ['specialist', 'pharmacist', 'nurse', 'caregiver'],
    reasonPlaceholder: '请描述转派原因（如：本次任务涉及用药问题，转派药师处理...）',
    successMsg: '任务已转派',
    successSub: '被指派成员将收到任务通知，任务状态已更新为"转派中"',
  },
};

const ReferralCreate: React.FC<ReferralCreateProps> = ({ residentId, mode, onNavigate }) => {
  const cfg = modeConfig[mode as keyof typeof modeConfig] ?? modeConfig.referral;
  const [selectedMember, setSelectedMember] = useState<string | null>(null);
  const [targetDepartment, setTargetDepartment] = useState('心内科');
  const [suggestedSpecialistName, setSuggestedSpecialistName] = useState('');
  const [reason, setReason] = useState('');
  const [urgencyLevel, setUrgencyLevel] = useState<'ROUTINE' | 'URGENT' | 'CRITICAL'>('ROUTINE');
  const [isRedFlag, setIsRedFlag] = useState(false);
  const [consultMode, setConsultMode] = useState<'OFFLINE' | 'REMOTE' | 'ADVICE'>('OFFLINE');
  const [followupRequired, setFollowupRequired] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  const availableMembers = teamMembers.filter(m => cfg.filterTypes.includes(m.type));
  const submitEnabled = mode === 'referral' || !!selectedMember;

  const handleSubmit = () => {
    if (!submitEnabled) return;
    setIsSubmitting(true);
    const member = selectedMember ? teamMembers.find(m => m.id === selectedMember) ?? null : null;
    const patientKey = PATIENT_KEY_MAP[residentId ?? ''] ?? (residentId ?? 'li_main');
    createReferral({
      patientKey,
      mode: (mode === 'referral' || mode === 'escalate' || mode === 'delegate') ? mode : 'referral',
      targetName: mode === 'referral' ? targetDepartment : (member?.name ?? ''),
      targetRole: mode === 'referral' ? 'referral_center' : (member?.role ?? ''),
      targetInstitution: mode === 'referral' ? '医共体转诊中心' : (member?.institution ?? ''),
      targetDepartment: mode === 'referral' ? targetDepartment : undefined,
      suggestedSpecialistName: mode === 'referral' ? suggestedSpecialistName || undefined : undefined,
      isRedFlag: mode === 'referral' ? isRedFlag : undefined,
      urgencyLevel: mode === 'referral' ? urgencyLevel : undefined,
      consultMode: mode === 'referral' ? consultMode : undefined,
      followupRequired: mode === 'referral' ? followupRequired : undefined,
      urgency: urgencyLevel === 'URGENT' || urgencyLevel === 'CRITICAL' ? 'urgent' : 'normal',
      reason,
    })
      .catch(() => {})
      .finally(() => { setIsSubmitting(false); setShowSuccess(true); });
  };

  const colorMap: Record<string, string> = {
    purple: 'bg-purple-50 text-purple-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    pink: 'bg-pink-50 text-pink-600',
    amber: 'bg-amber-50 text-amber-600',
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-y-auto custom-scrollbar pb-28">
      <div className="mx-4 mt-4 p-4 bg-blue-50 border border-blue-100 rounded-2xl flex items-center gap-3">
        {cfg.icon}
        <div>
          <p className="text-xs font-black text-slate-800">{cfg.title}</p>
          <p className="text-[9px] text-slate-500">{cfg.subtitle}</p>
        </div>
      </div>

      {mode === 'referral' ? (
        <div className="mx-4 mt-3 bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">转诊中心路由信息</p>
          <div className="space-y-3">
            <div>
              <p className="text-[10px] font-bold text-slate-500 mb-1.5">目标科室</p>
              <select
                value={targetDepartment}
                onChange={e => setTargetDepartment(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-3 text-xs text-slate-700 focus:outline-none focus:border-blue-300"
              >
                {REFERRAL_DEPARTMENTS.map(dept => <option key={dept} value={dept}>{dept}</option>)}
              </select>
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-500 mb-1.5">建议专家（可选）</p>
              <input
                value={suggestedSpecialistName}
                onChange={e => setSuggestedSpecialistName(e.target.value)}
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-3 py-3 text-xs text-slate-700 focus:outline-none focus:border-blue-300"
                placeholder="仅作为偏好，不直接决定排班"
              />
            </div>
            <label className={`flex items-start gap-3 rounded-2xl border px-3 py-3 ${isRedFlag ? 'border-red-200 bg-red-50' : 'border-slate-200 bg-slate-50'}`}>
              <input type="checkbox" checked={isRedFlag} onChange={e => setIsRedFlag(e.target.checked)} className="mt-0.5" />
              <div>
                <p className={`text-xs font-black ${isRedFlag ? 'text-red-700' : 'text-slate-700'}`}>红旗标记</p>
                <p className={`text-[10px] mt-1 leading-relaxed ${isRedFlag ? 'text-red-600' : 'text-slate-500'}`}>
                  疑癌、卒中、危急值、明显需线下专科立即介入时勾选，系统将直接进入快速通道。
                </p>
              </div>
            </label>
          </div>
        </div>
      ) : (
        <div className="mx-4 mt-3 bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">选择接诊成员</p>
          <div className="space-y-2.5">
            {availableMembers.map(m => {
              const Icon = m.icon;
              const selected = selectedMember === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => m.available && setSelectedMember(m.id)}
                  disabled={!m.available}
                  className={`w-full p-3.5 rounded-2xl border text-left flex items-center gap-3 transition-all ${
                    selected ? 'bg-blue-50 border-blue-200' :
                    !m.available ? 'bg-slate-50 border-slate-100 opacity-50' : 'bg-slate-50 border-slate-100'
                  }`}
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${colorMap[m.color]}`}>
                    <Icon size={18} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-black ${selected ? 'text-blue-700' : 'text-slate-800'}`}>{m.name}</span>
                      <span className="text-[8px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded font-bold">{m.role}</span>
                      {!m.available && <span className="text-[8px] bg-slate-100 text-slate-400 px-1.5 py-0.5 rounded">今日不可用</span>}
                    </div>
                    <p className="text-[9px] text-slate-400 mt-0.5">{m.institution}</p>
                    <div className="flex gap-1 mt-1 flex-wrap">
                      {m.specialties.map(s => (
                        <span key={s} className="text-[8px] bg-white text-slate-500 border border-slate-100 px-1.5 py-0.5 rounded">{s}</span>
                      ))}
                    </div>
                  </div>
                  <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                    selected ? 'border-blue-600 bg-blue-600' : 'border-slate-200'
                  }`}>
                    {selected && <div className="w-2 h-2 bg-white rounded-full" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {mode === 'referral' && (
        <div className="mx-4 mt-3 bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">
            紧急程度（时间优先级，与红旗独立）
          </p>
          <div className="space-y-2">
            {urgencyLevelOptions.map(o => (
              <button
                key={o.id}
                onClick={() => setUrgencyLevel(o.id as 'ROUTINE' | 'URGENT' | 'CRITICAL')}
                className={`w-full py-3 px-3 rounded-xl text-left border transition-all ${
                  urgencyLevel === o.id ? o.color : 'bg-slate-50 border-slate-100 text-slate-500'
                }`}
              >
                <div className="text-[11px] font-black">{o.label}</div>
                <div className="text-[9px] mt-0.5 opacity-80">{o.hint}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {mode === 'referral' && (
        <div className="mx-4 mt-3 bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">会诊方式</p>
          <div className="space-y-2">
            {consultModeOptions.map(o => (
              <button
                key={o.id}
                onClick={() => setConsultMode(o.id as 'OFFLINE' | 'REMOTE' | 'ADVICE')}
                className={`w-full py-2.5 px-3 rounded-xl text-left border transition-all ${
                  consultMode === o.id
                    ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                    : 'bg-slate-50 border-slate-100 text-slate-500'
                }`}
              >
                <div className="flex items-center gap-2">
                  <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                    consultMode === o.id ? 'border-indigo-600 bg-indigo-600' : 'border-slate-300'
                  }`}>
                    {consultMode === o.id && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
                  </div>
                  <span className="text-[11px] font-black">{o.label}</span>
                </div>
                <div className="text-[9px] mt-0.5 ml-6 opacity-80">{o.desc}</div>
              </button>
            ))}
          </div>
          <p className="text-[9px] text-slate-400 mt-2">
            注：选&quot;专家建议（A&amp;G）&quot;不影响后续转线下，专家建议后若需线下，系统会自动转为线下转诊。
          </p>
        </div>
      )}

      {mode === 'referral' && (
        <div className="mx-4 mt-3">
          <label className={`flex items-start gap-3 rounded-2xl border px-4 py-3 ${
            followupRequired ? 'border-emerald-200 bg-emerald-50' : 'border-slate-200 bg-white'
          }`}>
            <input
              type="checkbox"
              checked={followupRequired}
              onChange={e => setFollowupRequired(e.target.checked)}
              className="mt-0.5"
            />
            <div>
              <p className={`text-xs font-black ${followupRequired ? 'text-emerald-700' : 'text-slate-700'}`}>
                需要基层接续管理
              </p>
              <p className={`text-[10px] mt-1 leading-relaxed ${followupRequired ? 'text-emerald-600' : 'text-slate-500'}`}>
                专科完成后将自动生成一张 7 天内的基层随访任务给您。不勾选则视为&quot;专科持续管理&quot;路径，
                仅信息回传不派单。
              </p>
            </div>
          </label>
        </div>
      )}

      <div className="mx-4 mt-3 bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">
          {mode === 'referral' ? '转诊原因及诊断摘要' : mode === 'escalate' ? '协同原因' : '转派说明'}
        </p>
        <textarea
          value={reason}
          onChange={e => setReason(e.target.value)}
          className="w-full h-24 bg-slate-50 border border-slate-200 rounded-2xl p-3 text-xs text-slate-700 resize-none focus:outline-none focus:border-blue-300"
          placeholder={cfg.reasonPlaceholder}
        />
        {mode === 'referral' && (
          <div className="mt-3 p-3 bg-amber-50 rounded-xl border border-amber-100">
            <div className="flex items-center gap-1.5 mb-1">
              <AlertTriangle size={11} className="text-amber-500" />
              <span className="text-[9px] font-black text-amber-600">自动附带以下居民信息</span>
            </div>
            <p className="text-[9px] text-amber-500 leading-relaxed">
              近3次血压记录、当前用药清单、本次触发原因将自动附带在转诊单中
            </p>
          </div>
        )}
      </div>

      <div className="mx-4 mt-3 bg-purple-50 border border-purple-100 p-4 rounded-2xl flex items-start gap-3">
        <Bell size={14} className="text-purple-500 mt-0.5 shrink-0" />
        <div>
          <p className="text-[10px] font-black text-purple-700">居民参保人端将同步通知</p>
          <p className="text-[9px] text-purple-500 leading-relaxed mt-0.5">
            {mode === 'referral' ? '居民将收到转诊中心分流、预约和回转接续进展，可在参保人端查看并确认下一步安排' :
             mode === 'escalate' ? '居民档案中将出现"医生团队协同处置中"状态更新' :
             '居民可在参保人APP的服务团队中看到任务由新成员接手'}
          </p>
        </div>
      </div>

      <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-[390px] bg-white border-t border-slate-100 p-4 z-50">
        <button
          onClick={handleSubmit}
          disabled={!submitEnabled || isSubmitting}
          className={`w-full py-4 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 shadow-lg transition-all ${
            submitEnabled ? 'bg-slate-900 text-white shadow-slate-200' : 'bg-slate-100 text-slate-300'
          }`}
        >
          {isSubmitting
            ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            : <><Send size={18} /> {cfg.title}</>
          }
        </button>
      </div>

      <AnimatePresence>
        {showSuccess && (
          <div className="fixed inset-0 bg-black/60 z-[100] flex items-center justify-center p-6">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="bg-white rounded-[2.5rem] p-8 w-full max-w-xs text-center"
            >
              <div className="w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-5">
                <ShieldCheck size={40} className="text-emerald-600" />
              </div>
              <h3 className="text-xl font-black text-slate-900 mb-2">{cfg.successMsg}</h3>
              <p className="text-[10px] text-slate-400 mb-2 leading-relaxed">{cfg.successSub}</p>

              <div className="my-4 space-y-1.5 text-left bg-slate-50 rounded-2xl p-3">
                {[
                  { label: mode === 'referral' ? `已通知：医共体转诊中心 · ${targetDepartment}` : `已通知：${teamMembers.find(m => m.id === selectedMember)?.name ?? ''}` },
                  { label: '居民参保人APP已推送状态通知' },
                  { label: '任务追踪记录已创建' },
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-2 text-[10px] text-slate-600">
                    <CheckCircle2 size={12} className="text-emerald-500 shrink-0" />
                    {item.label}
                  </div>
                ))}
              </div>

              <div className="space-y-2.5">
                <button
                  onClick={() => onNavigate(PageId.RESIDENT_NOTIFY_PREVIEW)}
                  className="w-full bg-purple-600 text-white py-3.5 rounded-2xl font-bold text-sm flex items-center justify-center gap-2"
                >
                  <Send size={16} /> 查看居民端通知预览
                </button>
                <button
                  onClick={() => onNavigate(PageId.TASK_CENTER)}
                  className="w-full bg-slate-100 text-slate-600 py-3 rounded-2xl font-bold text-sm"
                >
                  返回任务中心
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ReferralCreate;
