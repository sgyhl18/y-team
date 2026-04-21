import React, { useState, useEffect } from 'react';
import { X, CheckCircle, FileText, AlertTriangle } from 'lucide-react';
import type { AdminPage } from '../App';

interface Props {
  onNavigate?: (page: AdminPage) => void;
}

// ─── Types ─────────────────────────────────────────────────────────────────────

type RoleTab = 'caregiver' | 'nurse' | 'ptot';
type TeamRole = 'primary' | 'backup' | 'nurse' | 'ptot' | 'supervisor';

// ─── Family Doctor Info ──────────────────────────────────────────────────────

const CLIENT_FAMILY_DOCTOR: Record<string, { name: string; institution: string; specialty: string }> = {
  'wjg': { name: '张建国', institution: '杨浦区XX社区卫生服务中心', specialty: '全科 · 慢病管理' },
  'lxy': { name: '张建国', institution: '杨浦区XX社区卫生服务中心', specialty: '全科 · 慢病管理' },
  'zdm': { name: '张建国', institution: '杨浦区XX社区卫生服务中心', specialty: '全科 · 慢病管理' },
  'zlh': { name: '张建国', institution: '杨浦区XX社区卫生服务中心', specialty: '全科 · 慢病管理' },
  'cdw': { name: '张建国', institution: '杨浦区XX社区卫生服务中心', specialty: '全科 · 慢病管理' },
  'TASK-2024-0219': { name: '张建国', institution: '杨浦区XX社区卫生服务中心', specialty: '全科 · 慢病管理' },
  'TASK-2024-0356': { name: '张建国', institution: '杨浦区XX社区卫生服务中心', specialty: '全科 · 慢病管理' },
  'TASK-2024-0386': { name: '张建国', institution: '杨浦区XX社区卫生服务中心', specialty: '全科 · 慢病管理' },
  'TASK-2024-0427': { name: '张建国', institution: '杨浦区XX社区卫生服务中心', specialty: '全科 · 慢病管理' },
  'TASK-2024-0498': { name: '张建国', institution: '杨浦区XX社区卫生服务中心', specialty: '全科 · 慢病管理' },
  'TASK-2024-0892': { name: '张建国', institution: '杨浦区XX社区卫生服务中心', specialty: '全科 · 慢病管理' },
};

interface Client {
  id: string;
  name: string;
  level: string;
  riskColor: 'red' | 'amber' | 'blue';
  planStatus: string;
  teamStatus: 'pending' | 'active' | 'update';
}

interface Candidate {
  id: string;
  initial: string;
  name: string;
  score: number;
  cert: string;
  org?: string;
  serviceArea?: string;
  continuityBonus: number;
  continuityNote?: string;
  distance: number;
  quality: number;
  monthlyOrders: number;
  availability: string;
  role: RoleTab;
  subRole?: 'pt' | 'ot';
  qualification?: string;
}

interface TeamSlot {
  role: TeamRole;
  label: string;
  candidateId: string | null;
  name: string;
  initial: string;
  status: 'online' | 'contract' | 'optional';
  statusLabel: string;
}

// ─── Mock Data ──────────────────────────────────────────────────────────────────

const CLIENTS: Client[] = [
  { id: 'wjg', name: '王建国', level: 'L4',    riskColor: 'red',   planStatus: '草稿',   teamStatus: 'pending' },
  { id: 'lxy', name: '李秀英', level: 'L5/L6', riskColor: 'red',   planStatus: '生效中', teamStatus: 'active'  },
  { id: 'zdm', name: '张德明', level: 'L2/L3', riskColor: 'blue',  planStatus: '生效中', teamStatus: 'active'  },
  { id: 'zlh', name: '周丽华', level: 'L4',    riskColor: 'amber', planStatus: '待复评', teamStatus: 'update'  },
  { id: 'cdw', name: '陈大伟', level: 'L3',    riskColor: 'amber', planStatus: '草稿',   teamStatus: 'pending' },
];

const CANDIDATES: Candidate[] = [
  {
    id: 'chm', initial: '陈', name: '陈慧敏', score: 94, role: 'caregiver',
    cert: '长护险照护师认证（3级）', org: 'XX照护服务机构',
    serviceArea: '杨浦区控江路/延吉路网格',
    continuityBonus: 15, continuityNote: '已服务王建国 8次',
    distance: 0.8, quality: 96, monthlyOrders: 42,
    availability: '周一/三/五AM，周二/四PM',
  },
  {
    id: 'wxy', initial: '王', name: '王小燕', score: 87, role: 'caregiver',
    cert: '长护险照护师认证（3级）',
    continuityBonus: 8,
    distance: 1.2, quality: 89, monthlyOrders: 38,
    availability: '全天可用',
  },
  {
    id: 'zxm', initial: '张', name: '张晓梅', score: 82, role: 'caregiver',
    cert: '社区养老服务证',
    continuityBonus: 0,
    distance: 2.1, quality: 82, monthlyOrders: 35,
    availability: '周一至五AM',
  },
  {
    id: 'lxyn', initial: '刘', name: '刘晓燕', score: 91, role: 'nurse',
    cert: '注册护士', qualification: '注册护士',
    continuityBonus: 0, distance: 1.0, quality: 95, monthlyOrders: 28,
    availability: '周一/三/四AM',
  },
  {
    id: 'lin', initial: '李', name: '李护士', score: 84, role: 'nurse',
    cert: '注册护士', qualification: '注册护士',
    continuityBonus: 0, distance: 1.8, quality: 88, monthlyOrders: 22,
    availability: '周二/五全天',
  },
  {
    id: 'zhaokf', initial: '赵', name: '赵康复', score: 88, role: 'ptot',
    cert: '物理治疗师', qualification: '物理治疗师', subRole: 'pt',
    continuityBonus: 0, distance: 1.5, quality: 90, monthlyOrders: 18,
    availability: '周三/五PM',
  },
];

const INITIAL_TEAM: TeamSlot[] = [
  { role: 'primary',    label: '主照护师',   candidateId: 'chm',  name: '陈慧敏', initial: '陈', status: 'online',   statusLabel: '在线' },
  { role: 'backup',     label: '备用照护师', candidateId: 'wxy',  name: '王小燕', initial: '王', status: 'online',   statusLabel: '在线' },
  { role: 'nurse',      label: '护士',       candidateId: 'lxyn', name: '刘晓燕', initial: '刘', status: 'online',   statusLabel: '在线' },
  { role: 'ptot',       label: 'PT/OT',      candidateId: null,   name: '',       initial: '',   status: 'optional', statusLabel: '可选' },
];

const ROLE_PILL_COLOR: Record<TeamRole, string> = {
  primary:    'bg-emerald-100 text-emerald-700',
  backup:     'bg-teal-100 text-teal-700',
  nurse:      'bg-blue-100 text-blue-700',
  ptot:       'bg-purple-100 text-purple-700',
  supervisor: 'bg-amber-100 text-amber-700',
};

const ROLE_AVATAR_COLOR: Record<TeamRole, string> = {
  primary:    'bg-emerald-500',
  backup:     'bg-teal-500',
  nurse:      'bg-blue-500',
  ptot:       'bg-purple-500',
  supervisor: 'bg-amber-500',
};

const RISK_BADGE: Record<string, string> = {
  red:   'bg-red-100 text-red-700',
  amber: 'bg-amber-100 text-amber-700',
  blue:  'bg-blue-100 text-blue-700',
};
const RISK_LABEL: Record<string, string> = {
  red: '红', amber: '黄', blue: '蓝',
};

const TEAM_STATUS_CFG: Record<string, { label: string; cls: string }> = {
  pending: { label: '待配置', cls: 'bg-amber-100 text-amber-700' },
  active:  { label: '已激活', cls: 'bg-green-100 text-green-700' },
  update:  { label: '待更新', cls: 'bg-orange-100 text-orange-700' },
};

// calendar data: which slots each role has
const CAL_ROWS = [
  { label: '照护师', color: 'bg-emerald-400', slots: ['M-AM','W-AM','F-AM','T-PM','Th-PM'] },
  { label: '护士',   color: 'bg-blue-400',    slots: ['M-AM','Th-AM'], conflict: 'T-AM' },
  { label: '督导',   color: 'bg-amber-400',   slots: ['W-PM'] },
];
const CAL_DAYS = ['M','T','W','Th','F','Sa','Su'];
const CAL_PERIODS = ['AM','PM'];

// ─── Component ──────────────────────────────────────────────────────────────────

const LtcVirtualTeamsPage: React.FC<Props> = ({ onNavigate }) => {
  const [selectedClientId, setSelectedClientId] = useState('wjg');
  const [searchQuery, setSearchQuery] = useState('');
  const [roleTab, setRoleTab] = useState<RoleTab>('caregiver');
  const [clients, setClients] = useState<Client[]>(CLIENTS);
  const [candidates, setCandidates] = useState<Candidate[]>(CANDIDATES);
  const [teamSlots, setTeamSlots] = useState<TeamSlot[]>(INITIAL_TEAM);
  const [loading, setLoading] = useState(true);
  const [teamConfirmed, setTeamConfirmed] = useState(false);
  const [orderDialog, setOrderDialog] = useState(false);
  const [toast, setToast] = useState('');
  const [fromCarePlan, setFromCarePlan] = useState<{ clientId: string; clientName: string } | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('gryby_ltc_virtual_team_ctx');
      if (raw) {
        const ctx = JSON.parse(raw) as {
          clientId: string; clientName: string;
          careLevel: string; requiredRoles: string[];
        };
        setFromCarePlan({ clientId: ctx.clientId, clientName: ctx.clientName });
        setClients(prev => {
          const exists = prev.find(c => c.id === ctx.clientId);
          if (exists) {
            setSelectedClientId(ctx.clientId);
            return prev;
          }
          const newClient: Client = {
            id: ctx.clientId,
            name: ctx.clientName,
            level: ctx.careLevel === '三级护理' ? 'L5/L6' : ctx.careLevel === '二级护理' ? 'L4' : 'L2/L3',
            riskColor: 'amber',
            planStatus: '已发布',
            teamStatus: 'pending',
          };
          setSelectedClientId(ctx.clientId);
          return [newClient, ...prev];
        });
        localStorage.removeItem('gryby_ltc_virtual_team_ctx');
      }
    } catch { /* ignore */ }
    setLoading(false);
  }, []);

  const selectedClient = clients.find(c => c.id === selectedClientId);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  };

  const filteredClients = clients.filter(c =>
    c.name.includes(searchQuery) || c.level.includes(searchQuery)
  );

  const visibleCandidates = candidates.filter(c => c.role === roleTab);

  // which candidateIds are already in team
  const assignedIds = teamSlots.map(s => s.candidateId).filter(Boolean) as string[];

  const handleSetRole = (candidate: Candidate, targetRole: 'primary' | 'backup') => {
    const roleLabel = targetRole === 'primary' ? '主照护师' : '备用照护师';
    setTeamSlots(prev => prev.map(slot => {
      if (slot.role === targetRole) {
        return {
          ...slot,
          candidateId: candidate.id,
          name: candidate.name,
          initial: candidate.initial,
          status: 'online',
          statusLabel: '在线',
        };
      }
      return slot;
    }));
    showToast(`已将 ${candidate.name} 设为${roleLabel}`);
  };

  const handleAddNurse = (candidate: Candidate) => {
    setTeamSlots(prev => prev.map(slot => {
      if (slot.role === 'nurse') {
        return {
          ...slot,
          candidateId: candidate.id,
          name: candidate.name,
          initial: candidate.initial,
          status: 'online',
          statusLabel: '在线',
        };
      }
      return slot;
    }));
    showToast(`已添加 ${candidate.name} 为护士`);
  };

  const handleAddPT = (candidate: Candidate) => {
    setTeamSlots(prev => prev.map(slot => {
      if (slot.role === 'ptot') {
        return {
          ...slot,
          candidateId: candidate.id,
          name: candidate.name,
          initial: candidate.initial,
          status: 'online',
          statusLabel: '在线',
        };
      }
      return slot;
    }));
    showToast(`已添加 ${candidate.name} 为PT/OT`);
  };

  const handleRemoveSlot = (role: TeamRole) => {
    if (role === 'supervisor') return;
    setTeamSlots(prev => prev.map(slot => {
      if (slot.role === role) {
        return { ...slot, candidateId: null, name: '', initial: '', status: 'optional', statusLabel: '可选' };
      }
      return slot;
    }));
  };

  const handleApplyRecommended = () => {
    // set top candidates for each role
    const topCare = candidates.find(c => c.role === 'caregiver');
    const topNurse = candidates.find(c => c.role === 'nurse');
    const topPtot = candidates.find(c => c.role === 'ptot');
    const secondCare = candidates.filter(c => c.role === 'caregiver')[1];

    setTeamSlots(prev => prev.map(slot => {
      if (slot.role === 'primary' && topCare) {
        return { ...slot, candidateId: topCare.id, name: topCare.name, initial: topCare.initial, status: 'online', statusLabel: '在线' };
      }
      if (slot.role === 'backup' && secondCare) {
        return { ...slot, candidateId: secondCare.id, name: secondCare.name, initial: secondCare.initial, status: 'online', statusLabel: '在线' };
      }
      if (slot.role === 'nurse' && topNurse) {
        return { ...slot, candidateId: topNurse.id, name: topNurse.name, initial: topNurse.initial, status: 'online', statusLabel: '在线' };
      }
      if (slot.role === 'ptot' && topPtot) {
        return { ...slot, candidateId: topPtot.id, name: topPtot.name, initial: topPtot.initial, status: 'online', statusLabel: '在线' };
      }
      return slot;
    }));
    showToast('已应用推荐配置');
  };

  const filledSlots = teamSlots.filter(s => s.candidateId !== null).length;
  const healthPct = Math.round((filledSlots / teamSlots.length) * 100);
  const healthBars = Math.round(healthPct / 10);

  if (loading) return <div className="p-8 text-center text-gray-400">加载中...</div>;

  return (
    <div className="p-4 flex flex-col" style={{ height: 'calc(100vh - 56px)' }}>
      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-slate-900/90 text-white text-xs font-bold px-4 py-2.5 rounded-full z-50 whitespace-nowrap pointer-events-none">
          {toast}
        </div>
      )}

      {/* Breadcrumb from care plan */}
      {fromCarePlan && (
        <div className="flex items-center gap-2 px-4 py-2 bg-indigo-50 border border-indigo-100 rounded-xl text-xs text-indigo-700 font-bold mb-2 shrink-0">
          <FileText className="w-3.5 h-3.5" />
          来自护理计划：{fromCarePlan.clientName} — 配置执行团队后点击「返回护理计划」
        </div>
      )}

      {/* Page Header */}
      <div className="mb-3 shrink-0">
        <h2 className="text-lg font-black text-gray-900">虚拟团队管理</h2>
        <p className="text-xs text-gray-400 mt-0.5">人员配置 · 冲突检测 · 团队协调</p>
      </div>

      {/* 3-Column Layout */}
      <div className="flex gap-4 flex-1 min-h-0">

        {/* ── Column 1: Client List ── */}
        <div className="w-56 shrink-0 flex flex-col">
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">待配置参保人</p>
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="搜索姓名..."
            className="w-full border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs mb-2 focus:outline-none focus:ring-2 focus:ring-blue-300"
          />
          <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5">
            {filteredClients.map(client => {
              const isSelected = client.id === selectedClientId;
              return (
                <div
                  key={client.id}
                  onClick={() => setSelectedClientId(client.id)}
                  className={`px-3 py-2.5 rounded-lg cursor-pointer border transition-all ${
                    isSelected
                      ? 'bg-blue-50 border-blue-300'
                      : 'bg-white border-gray-100 hover:bg-gray-50'
                  }`}
                >
                  {/* Name + Level + Risk */}
                  <div className="flex items-center gap-1.5 mb-1">
                    <span className="font-bold text-sm text-gray-900">{client.name}</span>
                    <span className="text-[10px] font-bold px-1 py-0.5 rounded bg-purple-100 text-purple-700">
                      {client.level}
                    </span>
                    <span className={`text-[10px] font-bold px-1 py-0.5 rounded ${RISK_BADGE[client.riskColor]}`}>
                      {RISK_LABEL[client.riskColor]}
                    </span>
                  </div>
                  {/* Plan status */}
                  <p className="text-[10px] text-gray-400 mb-1">护理计划: {client.planStatus}</p>
                  {/* Team status */}
                  <div className="flex items-center justify-between">
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${TEAM_STATUS_CFG[client.teamStatus].cls}`}>
                      {TEAM_STATUS_CFG[client.teamStatus].label}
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

        {/* ── Column 2: Candidate Pool ── */}
        <div className="flex-1 flex flex-col min-w-0">
          <div className="flex items-baseline justify-between mb-2">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">可选人员池</p>
            <p className="text-xs text-gray-500">
              为 <span className="font-bold text-gray-800">{selectedClient.name}</span> 配置团队
            </p>
          </div>

          {/* Sub-tabs */}
          <div className="flex gap-1 mb-3 bg-gray-100 rounded-lg p-1 shrink-0">
            {([
              { key: 'caregiver', label: '照护师' },
              { key: 'nurse',     label: '护士' },
              { key: 'ptot',      label: 'PT/OT' },
            ] as { key: RoleTab; label: string }[]).map(tab => (
              <button
                key={tab.key}
                onClick={() => setRoleTab(tab.key)}
                className={`flex-1 py-1.5 rounded-md text-xs font-bold transition-colors ${
                  roleTab === tab.key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* 签约家庭医生 */}
          {selectedClientId && CLIENT_FAMILY_DOCTOR[selectedClientId] && (
            <div className="mb-3 p-3 bg-blue-50 border border-blue-200 rounded-xl shrink-0">
              <p className="text-[10px] font-black text-blue-400 uppercase tracking-widest mb-1.5">签约家庭医生</p>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-blue-600 flex items-center justify-center text-white text-xs font-black shrink-0">
                  {CLIENT_FAMILY_DOCTOR[selectedClientId].name[0]}
                </div>
                <div>
                  <p className="text-sm font-black text-slate-900">{CLIENT_FAMILY_DOCTOR[selectedClientId].name} 医生</p>
                  <p className="text-[9px] text-slate-400">{CLIENT_FAMILY_DOCTOR[selectedClientId].institution}</p>
                  <p className="text-[9px] text-slate-500 font-bold">{CLIENT_FAMILY_DOCTOR[selectedClientId].specialty}</p>
                </div>
              </div>
            </div>
          )}

          {/* Candidate cards */}
          <div className="flex-1 overflow-y-auto space-y-3 pr-0.5">
            {visibleCandidates.map(c => {
              const alreadyAssigned = assignedIds.includes(c.id);
              return (
                <div
                  key={c.id}
                  className={`bg-white border rounded-xl p-4 ${alreadyAssigned ? 'border-blue-200 bg-blue-50/30' : 'border-gray-100'}`}
                >
                  {/* Header row */}
                  <div className="flex items-start justify-between mb-1.5">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-gray-600 text-white flex items-center justify-center text-sm font-black shrink-0">
                        {c.initial}
                      </div>
                      <div>
                        <p className="font-bold text-sm text-gray-900">{c.name}</p>
                        <p className="text-[10px] text-gray-500">{c.cert}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] text-gray-400">综合评分</p>
                      <p className="font-black text-base text-blue-600">{c.score}</p>
                    </div>
                  </div>

                  {/* Org / Area */}
                  {c.org && <p className="text-[10px] text-gray-400 mb-0.5">所属机构: {c.org}</p>}
                  {c.serviceArea && <p className="text-[10px] text-gray-400 mb-0.5">服务范围: {c.serviceArea}</p>}

                  {/* Continuity bonus */}
                  {c.continuityBonus > 0 ? (
                    <p className="text-[10px] text-green-700 font-bold mb-1">
                      连续服务加成: +{c.continuityBonus}
                      {c.continuityNote ? `（${c.continuityNote}）` : ''}
                    </p>
                  ) : (
                    <p className="text-[10px] text-gray-400 mb-1">连续服务加成: 0</p>
                  )}

                  {/* Stats row */}
                  <div className="flex items-center gap-3 text-[10px] text-gray-500 mb-1">
                    <span>距离: {c.distance}km</span>
                    <span>质控: {c.quality}分</span>
                    <span>本月: {c.monthlyOrders}单</span>
                  </div>

                  {/* Availability */}
                  {c.availability && (
                    <p className="text-[10px] text-gray-400 mb-2">可用时段: {c.availability}</p>
                  )}

                  {/* Already assigned indicator */}
                  {alreadyAssigned && (
                    <p className="text-[10px] font-bold text-blue-600 mb-2">已加入团队</p>
                  )}

                  {/* Action buttons */}
                  <div className="flex gap-2 justify-end">
                    {c.role === 'caregiver' && (
                      <>
                        <button
                          onClick={() => handleSetRole(c, 'primary')}
                          className="px-2.5 py-1.5 bg-emerald-600 text-white rounded-lg text-[11px] font-bold hover:bg-emerald-700 transition-colors"
                        >
                          设为主照护师
                        </button>
                        <button
                          onClick={() => handleSetRole(c, 'backup')}
                          className="px-2.5 py-1.5 bg-teal-600 text-white rounded-lg text-[11px] font-bold hover:bg-teal-700 transition-colors"
                        >
                          设为备用
                        </button>
                      </>
                    )}
                    {c.role === 'nurse' && (
                      <button
                        onClick={() => handleAddNurse(c)}
                        className="px-2.5 py-1.5 bg-blue-600 text-white rounded-lg text-[11px] font-bold hover:bg-blue-700 transition-colors"
                      >
                        添加为护士
                      </button>
                    )}
                    {c.role === 'ptot' && (
                      <button
                        onClick={() => handleAddPT(c)}
                        className="px-2.5 py-1.5 bg-purple-600 text-white rounded-lg text-[11px] font-bold hover:bg-purple-700 transition-colors"
                      >
                        添加为{c.subRole === 'pt' ? 'PT' : 'OT'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Apply recommended button */}
          <div className="mt-3 shrink-0">
            <button
              onClick={handleApplyRecommended}
              className="w-full py-2 bg-amber-500 text-white rounded-lg text-sm font-bold hover:bg-amber-600 transition-colors"
            >
              一键应用推荐配置
            </button>
          </div>
        </div>

        {/* ── Column 3: Current Team + Calendar ── */}
        <div className="w-72 shrink-0 flex flex-col">
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">当前团队配置</p>

          <div className="flex-1 overflow-y-auto space-y-3 pr-0.5">
            {/* Team slots */}
            <div className="bg-white border border-gray-100 rounded-xl overflow-hidden">
              <div className="divide-y divide-gray-50">
                {/* 签约家庭医生 row */}
                {selectedClientId && CLIENT_FAMILY_DOCTOR[selectedClientId] && (
                  <div className="flex items-center gap-2 px-3 py-2.5">
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 bg-amber-100 text-amber-700"
                      style={{ minWidth: '52px', textAlign: 'center' }}
                    >
                      家庭医生
                    </span>
                    <div className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-black shrink-0 bg-amber-500">
                      {CLIENT_FAMILY_DOCTOR[selectedClientId].name[0]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-gray-800 truncate">{CLIENT_FAMILY_DOCTOR[selectedClientId].name} 医生团队</p>
                      <p className="text-[10px] text-amber-600">签约</p>
                    </div>
                    <button
                      onClick={() => showToast('已打开张建国医生团队详情')}
                      className="text-[10px] font-bold text-amber-600 hover:text-amber-700 shrink-0"
                    >
                      查看
                    </button>
                  </div>
                )}
                {teamSlots.map(slot => (
                  <div key={slot.role} className="flex items-center gap-2 px-3 py-2.5">
                    {/* Role label */}
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${ROLE_PILL_COLOR[slot.role]}`}
                      style={{ minWidth: '52px', textAlign: 'center' }}
                    >
                      {slot.label}
                    </span>

                    {/* Member or empty slot */}
                    {slot.candidateId ? (
                      <>
                        <div className={`w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-black shrink-0 ${ROLE_AVATAR_COLOR[slot.role]}`}>
                          {slot.initial}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-gray-800 truncate">{slot.name}</p>
                          <p className={`text-[10px] ${slot.status === 'online' ? 'text-green-600' : slot.status === 'contract' ? 'text-amber-600' : 'text-gray-400'}`}>
                            {slot.status === 'online' ? '✓ 在线' : slot.status === 'contract' ? '签约' : slot.statusLabel}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button className="text-[10px] font-bold text-gray-400 hover:text-blue-600">更换</button>
                          <button
                            onClick={() => handleRemoveSlot(slot.role)}
                            className="text-gray-300 hover:text-red-500 transition-colors"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="flex-1 text-[11px] text-gray-400 italic">+ 添加康复师</div>
                        <span className="text-[10px] text-gray-300 shrink-0">可选</span>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Team health summary */}
            <div className="bg-white border border-gray-100 rounded-xl px-3 py-3 space-y-2">
              <div className="flex items-center justify-between mb-1">
                <p className="text-xs font-bold text-gray-700">团队健康度</p>
                <span className="text-xs font-bold text-gray-600">{healthPct}%</span>
              </div>
              {/* Bar */}
              <div className="flex gap-0.5 mb-2">
                {Array.from({ length: 10 }).map((_, i) => (
                  <div
                    key={i}
                    className={`h-2 flex-1 rounded-sm ${i < healthBars ? 'bg-blue-500' : 'bg-gray-200'}`}
                  />
                ))}
              </div>
              {/* Checks */}
              <div className="space-y-1 text-[11px]">
                <div className="flex items-center gap-1.5">
                  <CheckCircle className="w-3 h-3 text-green-500 shrink-0" />
                  <span className="text-gray-600">覆盖率: 全职角色均已分配</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <AlertTriangle className="w-3 h-3 text-amber-500 shrink-0" />
                  <span className="text-gray-600">时间冲突: 刘晓燕周二AM有其他订单</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <CheckCircle className="w-3 h-3 text-green-500 shrink-0" />
                  <span className="text-gray-600">连续性: 主照护师历史服务 ✓</span>
                </div>
              </div>
            </div>

            {/* Mini calendar */}
            <div className="bg-white border border-gray-100 rounded-xl px-3 py-3">
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">本周可用性</p>
              {/* Day headers */}
              <div className="flex gap-px mb-1">
                <div className="w-10 shrink-0" />
                {CAL_DAYS.map(d => (
                  <div key={d} className="w-8 text-center text-[10px] font-bold text-gray-400">{d}</div>
                ))}
              </div>
              {/* Rows */}
              {CAL_ROWS.map(row => (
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
                {CAL_ROWS.map(r => (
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
            </div>

            {/* Action buttons */}
            <div className="space-y-2 pb-2">
              <button
                onClick={() => {
                  setTeamConfirmed(true);
                  showToast('团队配置已确认');
                  if (fromCarePlan) {
                    const primarySlot = teamSlots.find(s => s.role === 'primary');
                    const backupSlot  = teamSlots.find(s => s.role === 'backup');
                    const nurseSlot   = teamSlots.find(s => s.role === 'nurse');
                    const ptotSlot    = teamSlots.find(s => s.role === 'ptot');
                    const result = {
                      clientId: fromCarePlan.clientId,
                      primaryCare:  primarySlot?.name ?? '待分配',
                      backupCare:   backupSlot?.name  ?? '待分配',
                      nurse:        nurseSlot?.name   ?? '待分配',
                      ptot:         ptotSlot?.name    ?? undefined,
                      familyDoctor: '张建国',
                      confirmedAt:  new Date().toLocaleString('zh-CN', { hour12: false }),
                    };
                    try { localStorage.setItem('gryby_ltc_team_result', JSON.stringify(result)); } catch {}
                  }
                }}
                className="w-full py-2 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700 transition-colors"
              >
                确认团队配置
              </button>
              {teamConfirmed && (
                <button
                  onClick={() => setOrderDialog(true)}
                  className="w-full py-2 bg-green-600 text-white rounded-lg text-sm font-bold hover:bg-green-700 transition-colors"
                >
                  生成本月服务订单
                </button>
              )}
              {teamConfirmed && fromCarePlan && (
                <button
                  onClick={() => onNavigate?.('ltc-care-plans')}
                  className="w-full py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 transition-colors"
                >
                  ← 完成，返回护理计划
                </button>
              )}
            </div>
          </div>
        </div>

      </div>{/* end 3-column */}

      {/* Generate Orders Dialog */}
      {orderDialog && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-gray-900">生成服务订单确认</h3>
              <button onClick={() => setOrderDialog(false)} className="p-1.5 hover:bg-gray-100 rounded-lg">
                <X className="w-4 h-4 text-gray-500" />
              </button>
            </div>
            <div className="bg-blue-50 border border-blue-100 rounded-xl px-4 py-4 space-y-2 text-sm text-blue-800">
              <p className="font-bold">将为 {selectedClient.name} 生成 2026年3月 服务订单</p>
              <div className="text-blue-600 space-y-1 text-xs">
                <p>· 共计 20 次服务</p>
                <p>· 生活照护 × 14次</p>
                <p>· 护士上门 × 4次</p>
                <p>· 月度回顾 × 2次</p>
              </div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setOrderDialog(false)}
                className="flex-1 py-2.5 border border-gray-200 rounded-xl text-sm font-bold text-gray-600 hover:bg-gray-50"
              >
                取消
              </button>
              <button
                onClick={() => { setOrderDialog(false); showToast('已生成 2026年3月 服务订单：共计20次'); }}
                className="flex-1 py-2.5 bg-green-600 text-white rounded-xl text-sm font-bold hover:bg-green-700"
              >
                确认生成
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LtcVirtualTeamsPage;
