import React, { useState, useEffect } from 'react';
import {
  WcInjuryType, WcTeamRole, WcTeamMember,
  WC_INJURY_LABELS, WC_INJURY_COLORS, WC_TEAM_MEMBERS, WC_WORKERS,
} from '../../wc-api';

/* ── 团队状态 ──────────────────────────────────────────────────── */
type TeamStatus = 'pending' | 'active' | 'update';

const TEAM_STATUS_CFG: Record<TeamStatus, { label: string; cls: string }> = {
  pending: { label: '待配置', cls: 'bg-amber-100 text-amber-700' },
  active:  { label: '已激活', cls: 'bg-green-100 text-green-700' },
  update:  { label: '待更新', cls: 'bg-orange-100 text-orange-700' },
};

/* ── 左列：职工列表（from WC_WORKERS + teamStatus） ────────────── */
interface WorkerRow {
  key: string;
  name: string;
  injuryType: WcInjuryType;
  stage: string;
  teamStatus: TeamStatus;
}

const WORKER_LIST: WorkerRow[] = WC_WORKERS.map((w, i) => ({
  key: w.key,
  name: w.name,
  injuryType: w.injuryType,
  stage: w.stage,
  teamStatus: i === 0 ? 'active' : i === 2 ? 'pending' : i === 3 ? 'update' : 'active',
}));

/* ── 候选人扩展信息（内联，不改 wc-api.ts） ─────────────────────── */
interface MemberExtend {
  score: number;
  cert: string;
  monthlyOrders: number;
  availability: string;
}

const MEMBER_EXTEND: Record<string, MemberExtend> = {
  wt1: { score: 91, cert: '物理治疗师执照',     monthlyOrders: 22, availability: '周一/三/五全天' },
  wt2: { score: 87, cert: '注册护士执照',       monthlyOrders: 28, availability: '工作日AM' },
  wt3: { score: 83, cert: '照护师认证（3级）',  monthlyOrders: 35, availability: '全天可用' },
  wt5: { score: 88, cert: '注册护士执照',       monthlyOrders: 24, availability: '周二/四/六全天' },
};

/* ── 槽位定义 ──────────────────────────────────────────────────── */
type SlotKey = 'mainTherapist' | 'assistTherapist' | 'nurse' | 'caregiver' | 'supervisor';

const SLOT_DEFS: { key: SlotKey; label: string; color: string; avatarColor: string }[] = [
  { key: 'mainTherapist',   label: '主治疗师 (PT/OT)', color: 'bg-emerald-100 text-emerald-700', avatarColor: 'bg-emerald-500' },
  { key: 'assistTherapist', label: '辅助治疗师',       color: 'bg-teal-100 text-teal-700',       avatarColor: 'bg-teal-500' },
  { key: 'nurse',           label: '护士',             color: 'bg-blue-100 text-blue-700',       avatarColor: 'bg-blue-500' },
  { key: 'caregiver',       label: '照护师',           color: 'bg-green-100 text-green-700',     avatarColor: 'bg-green-500' },
  { key: 'supervisor',      label: '督导医师',         color: 'bg-amber-100 text-amber-700',     avatarColor: 'bg-amber-500' },
];

/* ── 角色颜色（候选卡片用） ────────────────────────────────────── */
const ROLE_COLORS: Record<WcTeamRole, string> = {
  '康复治疗师': 'bg-purple-100 text-purple-700',
  '护士': 'bg-blue-100 text-blue-700',
  '照护师': 'bg-green-100 text-green-700',
};

/* ── 可用性日历（参照 LtcVirtualTeamsPage CAL_ROWS/CAL_DAYS） ── */
const CAL_DAYS = ['M', 'T', 'W', 'Th', 'F', 'Sa', 'Su'];
const CAL_PERIODS = ['AM', 'PM'];

interface CalRow {
  label: string;
  color: string;
  slots: string[];
  conflict?: string;
}

function buildCalRows(slots: Record<SlotKey, WcTeamMember | null>): CalRow[] {
  const rows: CalRow[] = [];
  const m = slots.mainTherapist;
  if (m) {
    rows.push({ label: '主治疗', color: 'bg-emerald-400', slots: ['M-AM', 'W-AM', 'F-AM', 'M-PM', 'W-PM', 'F-PM'] });
  }
  const n = slots.nurse;
  if (n) {
    rows.push({ label: '护士', color: 'bg-blue-400', slots: ['M-AM', 'Th-AM'], conflict: 'T-AM' });
  }
  const c = slots.caregiver;
  if (c) {
    rows.push({ label: '照护师', color: 'bg-green-400', slots: ['M-AM', 'T-AM', 'W-AM', 'Th-AM', 'F-AM', 'M-PM', 'T-PM', 'W-PM', 'Th-PM', 'F-PM'] });
  }
  const s = slots.supervisor;
  if (s) {
    rows.push({ label: '督导', color: 'bg-amber-400', slots: ['W-PM'] });
  }
  return rows;
}

/* ── 主组件 ─────────────────────────────────────────────────────── */
export default function WcVirtualTeamsPage() {
  const [selectedWorker, setSelectedWorker] = useState<string | null>(null);
  const [fromPlan, setFromPlan] = useState(false);
  const [roleFilter, setRoleFilter] = useState<WcTeamRole | '全部'>('全部');
  const [slots, setSlots] = useState<Record<SlotKey, WcTeamMember | null>>({
    mainTherapist: null, assistTherapist: null, nurse: null, caregiver: null, supervisor: null,
  });
  const [toast, setToast] = useState('');
  const [teamConfirmed, setTeamConfirmed] = useState(false);

  // On mount: check localStorage for context from care plan
  useEffect(() => {
    const ctx = localStorage.getItem('gryby_wc_virtual_team_ctx');
    if (ctx) {
      setSelectedWorker(ctx);
      setFromPlan(true);
    }
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  };

  const filteredMembers = WC_TEAM_MEMBERS.filter(
    m => m.status === '在职' && (roleFilter === '全部' || m.role === roleFilter),
  );

  const assignedIds = Object.values(slots).filter(Boolean).map(s => s!.id);
  const filledCount = SLOT_DEFS.filter(s => slots[s.key] !== null).length;
  const healthPct = Math.round((filledCount / SLOT_DEFS.length) * 100);
  const healthBars = Math.round(healthPct / 10);

  const assignToSlot = (member: WcTeamMember, targetSlot: SlotKey) => {
    setSlots(prev => ({ ...prev, [targetSlot]: member }));
    const slotLabel = SLOT_DEFS.find(s => s.key === targetSlot)?.label ?? '';
    showToast(`已将 ${member.name} 设为${slotLabel}`);
  };

  const removeFromSlot = (slotKey: SlotKey) => {
    setSlots(prev => ({ ...prev, [slotKey]: null }));
  };

  const handleRecommend = () => {
    const therapists = WC_TEAM_MEMBERS.filter(m => m.role === '康复治疗师' && m.status === '在职');
    const nurses = WC_TEAM_MEMBERS.filter(m => m.role === '护士' && m.status === '在职');
    const caregivers = WC_TEAM_MEMBERS.filter(m => m.role === '照护师' && m.status === '在职');
    setSlots({
      mainTherapist: therapists[0] ?? null,
      assistTherapist: therapists[1] ?? null,
      nurse: nurses[0] ?? null,
      caregiver: caregivers[0] ?? null,
      supervisor: null,
    });
    showToast('已应用推荐配置');
  };

  const handleConfirm = () => {
    setTeamConfirmed(true);
    showToast('团队配置已确认 → 生成本月服务计划');
  };

  const calRows = buildCalRows(slots);
  const selectedW = WORKER_LIST.find(w => w.key === selectedWorker);

  const roleFilterTabs: (WcTeamRole | '全部')[] = ['全部', '康复治疗师', '护士', '照护师'];

  return (
    <div className="h-full flex flex-col overflow-hidden bg-gray-50 relative">
      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 bg-slate-900/90 text-white text-xs font-bold px-4 py-2.5 rounded-full whitespace-nowrap pointer-events-none">
          {toast}
        </div>
      )}

      {/* Banner from care plan */}
      {fromPlan && selectedWorker && (
        <div className="mx-4 mt-2 bg-blue-50 border border-blue-200 text-blue-700 text-xs px-3 py-2 rounded-xl font-bold shrink-0">
          来自康复计划配置 — 请为该职工配置执行团队
        </div>
      )}

      {/* Page Header */}
      <div className="px-4 pt-3 pb-2 shrink-0">
        <h2 className="text-lg font-black text-gray-900">康复虚拟团队</h2>
        <p className="text-xs text-gray-400 mt-0.5">人员配置 · 排班管理 · 团队协调</p>
      </div>

      {/* 3-Column Layout */}
      <div className="flex flex-1 min-h-0 gap-4 px-4 pb-4">

        {/* ── Column 1: 服务对象列表 ────────────────────────── */}
        <div className="w-56 shrink-0 flex flex-col">
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">待配置职工</p>
          <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5">
            {WORKER_LIST.map(w => {
              const isSelected = selectedWorker === w.key;
              return (
                <div
                  key={w.key}
                  onClick={() => { setSelectedWorker(w.key); setFromPlan(false); setTeamConfirmed(false); }}
                  className={`px-3 py-2.5 rounded-lg cursor-pointer border transition-all ${
                    isSelected ? 'bg-blue-50 border-blue-300' : 'bg-white border-gray-100 hover:bg-gray-50'
                  }`}
                >
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className="font-bold text-sm text-gray-900">{w.name}</span>
                    <span className={`text-[10px] font-bold px-1 py-0.5 rounded ${WC_INJURY_COLORS[w.injuryType]}`}>
                      {WC_INJURY_LABELS[w.injuryType]}
                    </span>
                  </div>
                  <p className="text-[10px] text-gray-400 mb-1">康复阶段: {w.stage}</p>
                  <div className="flex items-center justify-between">
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${TEAM_STATUS_CFG[w.teamStatus].cls}`}>
                      {TEAM_STATUS_CFG[w.teamStatus].label}
                    </span>
                    {isSelected && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-blue-600 text-white">
                        配置中
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── Column 2: 候选人员池 ─────────────────────────── */}
        <div className="flex-1 flex flex-col min-w-0">
          <div className="flex items-baseline justify-between mb-2">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">可选人员池</p>
            {selectedW && (
              <p className="text-xs text-gray-500">
                为 <span className="font-bold text-gray-800">{selectedW.name}</span> 配置团队
              </p>
            )}
          </div>

          {/* Role filter tabs */}
          <div className="flex gap-1 mb-3 bg-gray-100 rounded-lg p-1 shrink-0">
            {roleFilterTabs.map(tab => (
              <button
                key={tab}
                onClick={() => setRoleFilter(tab)}
                className={`flex-1 py-1.5 rounded-md text-xs font-bold transition-colors ${
                  roleFilter === tab ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* Candidate cards */}
          <div className="flex-1 overflow-y-auto space-y-3 pr-0.5">
            {filteredMembers.map(m => {
              const ext = MEMBER_EXTEND[m.id];
              const alreadyAssigned = assignedIds.includes(m.id);
              const ratio = m.activeOrders / 8;
              const barColor = ratio >= 0.75 ? 'bg-red-500' : ratio >= 0.5 ? 'bg-amber-500' : 'bg-green-500';

              return (
                <div
                  key={m.id}
                  className={`bg-white border rounded-xl p-4 ${alreadyAssigned ? 'border-blue-200 bg-blue-50/30' : 'border-gray-100'}`}
                >
                  {/* Header */}
                  <div className="flex items-start justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-gray-600 text-white flex items-center justify-center text-sm font-black shrink-0">
                        {m.name.slice(0, 1)}
                      </div>
                      <div>
                        <p className="font-bold text-sm text-gray-900">{m.name}</p>
                        <p className="text-[10px] text-gray-500">{ext?.cert ?? m.role}</p>
                      </div>
                    </div>
                    {ext && (
                      <div className="text-right">
                        <p className="text-[10px] text-gray-400">综合评分</p>
                        <p className="font-black text-base text-blue-600">{ext.score}</p>
                      </div>
                    )}
                  </div>

                  {/* Role badge */}
                  <div className="mb-1.5">
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${ROLE_COLORS[m.role]}`}>{m.role}</span>
                    <span className="text-[10px] text-gray-400 ml-2">{m.area}</span>
                  </div>

                  {/* Stats */}
                  <div className="flex items-center gap-3 text-[10px] text-gray-500 mb-1">
                    <span>本月: {ext?.monthlyOrders ?? m.activeOrders}单</span>
                    <span>在单: {m.activeOrders}/8</span>
                  </div>

                  {/* Workload bar */}
                  <div className="mb-1.5">
                    <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${barColor}`} style={{ width: `${ratio * 100}%` }} />
                    </div>
                  </div>

                  {/* Availability */}
                  {ext && (
                    <p className="text-[10px] text-gray-400 mb-2">可用时段: {ext.availability}</p>
                  )}

                  {alreadyAssigned && (
                    <p className="text-[10px] font-bold text-blue-600 mb-2">已加入团队</p>
                  )}

                  {/* Action buttons — role-specific */}
                  <div className="flex gap-2 justify-end flex-wrap">
                    {m.role === '康复治疗师' && (
                      <>
                        <button
                          onClick={() => assignToSlot(m, 'mainTherapist')}
                          disabled={alreadyAssigned}
                          className="px-2.5 py-1.5 bg-emerald-600 text-white rounded-lg text-[11px] font-bold hover:bg-emerald-700 disabled:bg-gray-300 transition-colors"
                        >
                          设为主治疗师
                        </button>
                        <button
                          onClick={() => assignToSlot(m, 'assistTherapist')}
                          disabled={alreadyAssigned}
                          className="px-2.5 py-1.5 bg-teal-600 text-white rounded-lg text-[11px] font-bold hover:bg-teal-700 disabled:bg-gray-300 transition-colors"
                        >
                          设为辅助
                        </button>
                      </>
                    )}
                    {m.role === '护士' && (
                      <button
                        onClick={() => assignToSlot(m, 'nurse')}
                        disabled={alreadyAssigned}
                        className="px-2.5 py-1.5 bg-blue-600 text-white rounded-lg text-[11px] font-bold hover:bg-blue-700 disabled:bg-gray-300 transition-colors"
                      >
                        添加为护士
                      </button>
                    )}
                    {m.role === '照护师' && (
                      <button
                        onClick={() => assignToSlot(m, 'caregiver')}
                        disabled={alreadyAssigned}
                        className="px-2.5 py-1.5 bg-green-600 text-white rounded-lg text-[11px] font-bold hover:bg-green-700 disabled:bg-gray-300 transition-colors"
                      >
                        添加为照护师
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {filteredMembers.length === 0 && (
              <div className="text-center text-gray-400 py-8 text-sm">无在职候选人员</div>
            )}
          </div>

          {/* One-click recommend */}
          <div className="mt-3 shrink-0">
            <button
              onClick={handleRecommend}
              className="w-full py-2 bg-amber-500 text-white rounded-lg text-sm font-bold hover:bg-amber-600 transition-colors"
            >
              一键推荐配置
            </button>
          </div>
        </div>

        {/* ── Column 3: 虚拟团队配置 + 日历 ──────────────────── */}
        <div className="w-72 shrink-0 flex flex-col">
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">当前团队配置</p>

          <div className="flex-1 overflow-y-auto space-y-3 pr-0.5">
            {/* Team slots */}
            <div className="bg-white border border-gray-100 rounded-xl overflow-hidden">
              <div className="divide-y divide-gray-50">
                {SLOT_DEFS.map(s => {
                  const member = slots[s.key];
                  return (
                    <div key={s.key} className="flex items-center gap-2 px-3 py-2.5">
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${s.color}`}
                        style={{ minWidth: '52px', textAlign: 'center' }}
                      >
                        {s.label.replace(' (PT/OT)', '')}
                      </span>
                      {member ? (
                        <>
                          <div className={`w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-black shrink-0 ${s.avatarColor}`}>
                            {member.name.slice(0, 1)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold text-gray-800 truncate">{member.name}</p>
                            <p className="text-[10px] text-green-600">在职</p>
                          </div>
                          <button
                            onClick={() => removeFromSlot(s.key)}
                            className="text-gray-300 hover:text-red-500 text-sm font-bold transition-colors"
                          >
                            &times;
                          </button>
                        </>
                      ) : (
                        <>
                          <div className="flex-1 text-[11px] text-gray-400 italic">+ 待分配</div>
                          <span className="text-[10px] text-gray-300 shrink-0">
                            {s.key === 'supervisor' ? '可选' : '必填'}
                          </span>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Team health bar */}
            <div className="bg-white border border-gray-100 rounded-xl px-3 py-3 space-y-2">
              <div className="flex items-center justify-between mb-1">
                <p className="text-xs font-bold text-gray-700">团队健康度</p>
                <span className="text-xs font-bold text-gray-600">{healthPct}%</span>
              </div>
              <div className="flex gap-0.5">
                {Array.from({ length: 10 }).map((_, i) => (
                  <div
                    key={i}
                    className={`h-2 flex-1 rounded-sm ${
                      i < healthBars
                        ? healthBars >= 8 ? 'bg-green-500' : healthBars >= 4 ? 'bg-amber-500' : 'bg-red-500'
                        : 'bg-gray-200'
                    }`}
                  />
                ))}
              </div>
              <div className="text-[10px] text-gray-500 mt-1">
                {filledCount}/{SLOT_DEFS.length} 槽位已分配
                {filledCount >= 4 && <span className="text-green-600 font-bold ml-1">可执行</span>}
              </div>
            </div>

            {/* Mini calendar — LTC pattern */}
            <div className="bg-white border border-gray-100 rounded-xl px-3 py-3">
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">本周可用性</p>
              {calRows.length > 0 ? (
                <>
                  {/* Day headers */}
                  <div className="flex gap-px mb-1">
                    <div className="w-10 shrink-0" />
                    {CAL_DAYS.map(d => (
                      <div key={d} className="w-8 text-center text-[10px] font-bold text-gray-400">{d}</div>
                    ))}
                  </div>
                  {/* Rows */}
                  {calRows.map(row => (
                    <div key={row.label} className="mb-1">
                      {CAL_PERIODS.map(period => (
                        <div key={period} className="flex gap-px mb-0.5">
                          {period === 'AM' ? (
                            <div className="w-10 shrink-0 flex items-center gap-1">
                              <div className={`w-2 h-2 rounded-full ${row.color} shrink-0`} />
                              <span className="text-[9px] text-gray-500 truncate">{row.label}</span>
                            </div>
                          ) : (
                            <div className="w-10 shrink-0" />
                          )}
                          {CAL_DAYS.map(day => {
                            const slotKey = `${day}-${period}`;
                            const hasSlot = row.slots.includes(slotKey);
                            const isConflict = row.conflict === slotKey;
                            return (
                              <div key={day} className="w-8 h-5 flex items-center justify-center">
                                {hasSlot ? (
                                  <div
                                    className={`w-7 h-4 rounded-sm ${isConflict ? 'bg-orange-400' : row.color} opacity-80`}
                                    title={isConflict ? '时间冲突' : '可用'}
                                  />
                                ) : isConflict ? (
                                  <div className="w-7 h-4 rounded-sm bg-orange-400 opacity-80" title="冲突" />
                                ) : (
                                  <div className="w-7 h-4" />
                                )}
                              </div>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  ))}
                  {/* Legend */}
                  <div className="flex items-center gap-2 mt-2 flex-wrap">
                    {calRows.map(r => (
                      <div key={r.label} className="flex items-center gap-1">
                        <div className={`w-2.5 h-2.5 rounded-sm ${r.color}`} />
                        <span className="text-[10px] text-gray-400">{r.label}</span>
                      </div>
                    ))}
                    <div className="flex items-center gap-1">
                      <div className="w-2.5 h-2.5 rounded-sm bg-orange-400" />
                      <span className="text-[10px] text-gray-400">冲突</span>
                    </div>
                  </div>
                </>
              ) : (
                <p className="text-[10px] text-gray-300 text-center py-4">分配团队成员后显示排班</p>
              )}
            </div>

            {/* Action buttons */}
            <div className="space-y-2 pb-2">
              <button
                onClick={handleConfirm}
                className="w-full py-2 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700 transition-colors"
              >
                确认团队配置 → 生成本月服务计划
              </button>
              {teamConfirmed && fromPlan && (
                <button
                  onClick={() => showToast('返回康复计划页')}
                  className="w-full py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 transition-colors"
                >
                  ← 返回康复计划
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
