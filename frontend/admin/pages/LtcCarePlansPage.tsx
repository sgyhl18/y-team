import React, { useState, useEffect, useMemo } from 'react';
import {
  AlertTriangle, ChevronDown, ChevronUp, Plus, Edit2, Trash2,
  RefreshCw, Send, CheckCircle, X, Clock, FileText, Users, Zap
} from 'lucide-react';
import { getLtcCarePlansPage, LtcCarePlanItemType } from '../api';
import Pagination from '../components/Pagination';
import type { AdminPage } from '../App';

interface LtcCarePlansProps {
  onNavigate?: (page: AdminPage) => void;
}

// ─── Types ────────────────────────────────────────────────────────────────────

type PlanStatus = 'draft' | 'published' | 'active' | 'pending_review' | 'suspended';
type FreqType = '每次' | '每周' | '每月';
type BillTo = '长护基金' | '自费' | '医保统筹';
type Role = 'CARE' | 'NURSE' | 'PT' | 'FD' | 'CARE+FD';
type RiskColor = 'RED' | 'ORANGE' | 'YELLOW' | 'GREEN';
type ConfirmStatus = '待发送' | '已发送 · 待家属签署' | '已签署';
type FilterStatus = 'all' | PlanStatus;

interface PlanItem {
  id: string;
  module: string;
  isHeader: boolean;
  freqType: FreqType;
  freqValue: string;
  duration: number;
  role: Role;
  billTo: BillTo;
  needOrder: boolean;
  mandatory: boolean;
}

interface Client {
  id: string;
  name: string;
  gender: '男' | '女';
  age: number;
  level: string;
  risk: RiskColor;
  status: PlanStatus;
  planVersion: number;
  items: PlanItem[];
  sourceTaskId?: string;
  personaKey?: string;
  adlTotal?: number;
  disabilityLevel?: string;
  careLevel?: string;
  cogTotal?: number;
  assessedAt?: string;
  qcPassedAt?: string;
  virtualTeam?: {
    primaryCare: string;
    backupCare: string;
    nurse: string;
    ptot?: string;
    familyDoctor: string;
    confirmedAt: string;
  };
}

// ─── Role label map ──────────────────────────────────────────────────────────

const ROLE_LABEL: Record<string, string> = {
  CARE:      '照护师',
  NURSE:     '护士',
  PT:        '康复师(PT)',
  OT:        '作业治疗师(OT)',
  FD:        '家庭医生',
  'CARE+FD': '照护师+家庭医生',
};

// ─── Mock Data ─────────────────────────────────────────────────────────────

// ─── Plan Generation Engine ───────────────────────────────────────────────

interface PlanDraftInput {
  adlTotal: number;
  careLevel: string;
  cogTotal: number;
  riskFall?: boolean;
  riskPressure?: boolean;
  riskAspiration?: boolean;
}

function generatePlanItems(input: PlanDraftInput): PlanItem[] {
  const items: PlanItem[] = [];
  // R0: 基础模块（所有等级必有）
  items.push(
    { id: 'F01',  module: 'F01 基础生活照护',  isHeader: true,  freqType: '每次', freqValue: '-',  duration: 30, role: 'CARE',     billTo: '长护基金', needOrder: false, mandatory: true },
    { id: 'F01a', module: '翻身拍背',           isHeader: false, freqType: '每次', freqValue: '-',  duration: 20, role: 'CARE',     billTo: '长护基金', needOrder: false, mandatory: false },
    { id: 'F01b', module: '进食照护',           isHeader: false, freqType: '每次', freqValue: '-',  duration: 30, role: 'CARE',     billTo: '长护基金', needOrder: false, mandatory: false },
    { id: 'F01c', module: '口腔清洁',           isHeader: false, freqType: '每次', freqValue: '-',  duration: 15, role: 'CARE',     billTo: '长护基金', needOrder: false, mandatory: false },
    { id: 'F03',  module: 'F03 居家安全检查',   isHeader: true,  freqType: '每周', freqValue: '≥1', duration: 20, role: 'CARE',     billTo: '长护基金', needOrder: false, mandatory: true },
    { id: 'F04',  module: 'F04 生命体征监测',   isHeader: true,  freqType: '每周', freqValue: '≥1', duration: 15, role: 'NURSE',    billTo: '长护基金', needOrder: false, mandatory: true },
    { id: 'F05',  module: 'F05 药物核查',       isHeader: true,  freqType: '每月', freqValue: '1',  duration: 30, role: 'FD',       billTo: '长护基金', needOrder: false, mandatory: true },
  );
  // R1: L4 / 二级护理 以上强制模块
  if (input.careLevel === '二级护理' || input.careLevel === '三级护理') {
    items.push(
      { id: 'F13', module: 'F13 月度回顾', isHeader: true, freqType: '每月', freqValue: '1', duration: 60, role: 'CARE+FD', billTo: '长护基金', needOrder: false, mandatory: true },
    );
  }
  // R1: L5/L6 / 三级护理 强制模块
  if (input.careLevel === '三级护理') {
    items.push(
      { id: 'M21', module: 'M21 重症照护', isHeader: true, freqType: '每次', freqValue: '-', duration: 45, role: 'NURSE', billTo: '长护基金', needOrder: true, mandatory: true },
    );
  }
  // R2: 风险附加
  if (input.riskFall) {
    items.push({ id: 'R2a', module: 'R2 步态训练（跌倒风险）', isHeader: false, freqType: '每周', freqValue: '2', duration: 30, role: 'PT', billTo: '长护基金', needOrder: true, mandatory: false });
  }
  if (input.riskPressure) {
    items.push({ id: 'R2b', module: 'R2 压疮预防护理', isHeader: false, freqType: '每周', freqValue: '≥3', duration: 25, role: 'NURSE', billTo: '长护基金', needOrder: false, mandatory: false });
  }
  if (input.riskAspiration) {
    items.push({ id: 'R2c', module: 'R2 吞咽功能训练', isHeader: false, freqType: '每周', freqValue: '2', duration: 30, role: 'PT', billTo: '长护基金', needOrder: true, mandatory: false });
  }
  if (input.cogTotal <= 2) {
    items.push({ id: 'R2d', module: 'R2 认知功能训练', isHeader: false, freqType: '每周', freqValue: '2', duration: 30, role: 'PT', billTo: '长护基金', needOrder: true, mandatory: false });
  }
  return items;
}

const WANG_ITEMS: PlanItem[] = [
  { id: 'F01', module: 'F01 基础生活照护', isHeader: true, freqType: '每次', freqValue: '-', duration: 30, role: 'CARE', billTo: '长护基金', needOrder: false, mandatory: true },
  { id: 'F01a', module: '翻身拍背', isHeader: false, freqType: '每次', freqValue: '-', duration: 20, role: 'CARE', billTo: '长护基金', needOrder: false, mandatory: false },
  { id: 'F01b', module: '进食照护', isHeader: false, freqType: '每次', freqValue: '-', duration: 30, role: 'CARE', billTo: '长护基金', needOrder: false, mandatory: false },
  { id: 'F01c', module: '口腔清洁', isHeader: false, freqType: '每次', freqValue: '-', duration: 15, role: 'CARE', billTo: '长护基金', needOrder: false, mandatory: false },
  { id: 'F03', module: 'F03 居家安全检查', isHeader: true, freqType: '每周', freqValue: '≥1', duration: 20, role: 'CARE', billTo: '长护基金', needOrder: false, mandatory: true },
  { id: 'F04', module: 'F04 生命体征监测', isHeader: true, freqType: '每周', freqValue: '≥1', duration: 15, role: 'NURSE', billTo: '长护基金', needOrder: false, mandatory: true },
  { id: 'F04a', module: '血糖监测', isHeader: false, freqType: '每周', freqValue: '2', duration: 15, role: 'NURSE', billTo: '长护基金', needOrder: true, mandatory: false },
  { id: 'F05', module: 'F05 药物核查', isHeader: true, freqType: '每月', freqValue: '1', duration: 30, role: 'FD', billTo: '长护基金', needOrder: false, mandatory: true },
  { id: 'F13', module: 'F13 月度回顾', isHeader: true, freqType: '每月', freqValue: '1', duration: 60, role: 'CARE+FD', billTo: '长护基金', needOrder: false, mandatory: true },
];

const CLIENTS: Client[] = [
  {
    id: 'TASK-2024-0219', sourceTaskId: 'TASK-2024-0219',
    name: '陈大伟', gender: '男', age: 73,
    level: 'L3', risk: 'RED', status: 'draft', planVersion: 1,
    adlTotal: 35, disabilityLevel: '中度失能', careLevel: '二级护理',
    cogTotal: 4, assessedAt: '2025-06-01 14:30', qcPassedAt: '2025-06-01 15:00',
    items: WANG_ITEMS,
  },
  {
    id: 'TASK-2024-0386', sourceTaskId: 'TASK-2024-0386',
    name: '刘明珠', gender: '女', age: 85,
    level: 'L5/L6', risk: 'ORANGE', status: 'active', planVersion: 2,
    adlTotal: 18, disabilityLevel: '重度失能', careLevel: '三级护理',
    cogTotal: 2, assessedAt: '2025-05-15 10:00', qcPassedAt: '2025-05-15 11:30',
    items: [],
  },
  {
    id: 'TASK-2024-0427', sourceTaskId: 'TASK-2024-0427',
    name: '孙大明', gender: '男', age: 79,
    level: 'L4', risk: 'YELLOW', status: 'active', planVersion: 1,
    adlTotal: 28, disabilityLevel: '中度失能', careLevel: '二级护理',
    cogTotal: 5, assessedAt: '2025-04-20 09:00', qcPassedAt: '2025-04-20 10:15',
    items: [],
  },
  {
    id: 'TASK-2024-0498', sourceTaskId: 'TASK-2024-0498',
    name: '吴凤英', gender: '女', age: 81,
    level: 'L4', risk: 'ORANGE', status: 'pending_review', planVersion: 1,
    adlTotal: 30, disabilityLevel: '中度失能', careLevel: '二级护理',
    cogTotal: 3, assessedAt: '2025-04-10 14:00', qcPassedAt: '2025-04-10 15:00',
    items: [],
  },
  {
    id: 'TASK-2024-0356', sourceTaskId: 'TASK-2024-0356',
    name: '王建国', gender: '男', age: 75,
    level: 'L4', risk: 'RED', status: 'active', planVersion: 2,
    adlTotal: 25, disabilityLevel: '中度失能', careLevel: '二级护理',
    cogTotal: 4, assessedAt: '2025-03-01 10:00', qcPassedAt: '2025-03-01 11:00',
    items: WANG_ITEMS,
  },
  {
    id: 'TASK-2024-0892', sourceTaskId: 'TASK-2024-0892',
    name: '李秀英', gender: '女', age: 82,
    level: 'L5/L6', risk: 'ORANGE', status: 'suspended', planVersion: 1,
    adlTotal: 15, disabilityLevel: '重度失能', careLevel: '三级护理',
    cogTotal: 2, assessedAt: '2025-02-20 09:00', qcPassedAt: '2025-02-20 10:00',
    items: [],
  },
];

const SERVICE_LIBRARY = [
  { code: 'S001', name: '基础生活照护', defaultDuration: 30, role: 'CARE' as Role },
  { code: 'S002', name: '翻身拍背', defaultDuration: 20, role: 'CARE' as Role },
  { code: 'S003', name: '血糖监测', defaultDuration: 15, role: 'NURSE' as Role },
  { code: 'S004', name: '血压测量', defaultDuration: 10, role: 'NURSE' as Role },
  { code: 'S005', name: '步态训练', defaultDuration: 30, role: 'PT' as Role },
  { code: 'S006', name: '平衡训练', defaultDuration: 30, role: 'PT' as Role },
  { code: 'S007', name: '呼叫设备检查', defaultDuration: 15, role: 'CARE' as Role },
  { code: 'S008', name: '压疮预防护理', defaultDuration: 25, role: 'NURSE' as Role },
  { code: 'S009', name: '药物核查', defaultDuration: 30, role: 'FD' as Role },
  { code: 'S010', name: '月度回顾', defaultDuration: 60, role: 'CARE+FD' as Role },
];

// ─── Status Config ─────────────────────────────────────────────────────────

const STATUS_CFG: Record<PlanStatus, { label: string; cls: string }> = {
  draft:          { label: '草稿',     cls: 'bg-gray-100 text-gray-500' },
  published:      { label: '待组团队', cls: 'bg-blue-100 text-blue-700' },
  active:         { label: '生效中',   cls: 'bg-green-100 text-green-700' },
  pending_review: { label: '待复评',   cls: 'bg-amber-100 text-amber-700' },
  suspended:      { label: '已暂停',   cls: 'bg-red-100 text-red-600' },
};

const RISK_CFG: Record<RiskColor, { label: string; cls: string }> = {
  RED:    { label: '红色风险', cls: 'bg-red-100 text-red-700' },
  ORANGE: { label: '橙色风险', cls: 'bg-orange-100 text-orange-700' },
  YELLOW: { label: '黄色风险', cls: 'bg-yellow-100 text-yellow-700' },
  GREEN:  { label: '绿色风险', cls: 'bg-green-100 text-green-700' },
};

const ROLE_COLOR: Record<Role, string> = {
  CARE:     'bg-blue-50 text-blue-700',
  NURSE:    'bg-purple-50 text-purple-700',
  PT:       'bg-teal-50 text-teal-700',
  FD:       'bg-indigo-50 text-indigo-700',
  'CARE+FD':'bg-violet-50 text-violet-700',
};

// ─── Filter tab config ──────────────────────────────────────────────────────

const FILTER_TABS: { label: string; value: FilterStatus; count: number }[] = [
  { label: '全部',   value: 'all',           count: 6 },
  { label: '草稿',   value: 'draft',         count: 2 },
  { label: '待组团队', value: 'published',   count: 0 },
  { label: '生效中', value: 'active',        count: 2 },
  { label: '待复评', value: 'pending_review', count: 1 },
  { label: '已暂停', value: 'suspended',     count: 1 },
];

// ─── SVG Donut Chart ────────────────────────────────────────────────────────

interface DonutSlice { label: string; pct: number; color: string }

const DonutChart: React.FC<{ data: DonutSlice[]; size?: number; inner?: number; outer?: number }> = ({
  data, size = 112, inner = 30, outer = 50,
}) => {
  const cx = size / 2;
  const cy = size / 2;
  const total = data.reduce((s, d) => s + d.pct, 0) || 1;

  let cumAngle = -Math.PI / 2; // start at top

  const slices = data.map(d => {
    const angle = (d.pct / total) * 2 * Math.PI;
    const x1o = cx + outer * Math.cos(cumAngle);
    const y1o = cy + outer * Math.sin(cumAngle);
    const x1i = cx + inner * Math.cos(cumAngle);
    const y1i = cy + inner * Math.sin(cumAngle);
    cumAngle += angle;
    const x2o = cx + outer * Math.cos(cumAngle);
    const y2o = cy + outer * Math.sin(cumAngle);
    const x2i = cx + inner * Math.cos(cumAngle);
    const y2i = cy + inner * Math.sin(cumAngle);
    const large = angle > Math.PI ? 1 : 0;
    const path = [
      `M ${x1o} ${y1o}`,
      `A ${outer} ${outer} 0 ${large} 1 ${x2o} ${y2o}`,
      `L ${x2i} ${y2i}`,
      `A ${inner} ${inner} 0 ${large} 0 ${x1i} ${y1i}`,
      'Z',
    ].join(' ');
    return { path, color: d.color };
  });

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0">
      {slices.map((s, i) => (
        <path key={i} d={s.path} fill={s.color} stroke="white" strokeWidth="1.5" />
      ))}
    </svg>
  );
};

// ─── Component ─────────────────────────────────────────────────────────────

const LtcCarePlansPage: React.FC<LtcCarePlansProps> = ({ onNavigate }) => {
  const [clients, setClients] = useState<Client[]>(CLIENTS);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState('TASK-2024-0219');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [searchText, setSearchText] = useState('');
  const [constraintOpen, setConstraintOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [genBasisOpen, setGenBasisOpen] = useState(false);
  const [editModal, setEditModal] = useState<PlanItem | null>(null);
  const [addModal, setAddModal] = useState(false);
  const [addSearch, setAddSearch] = useState('');
  const [addSelected, setAddSelected] = useState<string | null>(null);
  const [addFreqType, setAddFreqType] = useState<FreqType>('每周');
  const [addFreqValue, setAddFreqValue] = useState('1');
  const [addDuration, setAddDuration] = useState(30);
  const [sentClientIds, setSentClientIds] = useState<Set<string>>(new Set());
  const [showPlanLetter, setShowPlanLetter] = useState(false);
  const [toast, setToast] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);

  // 读取评估页质控通过后写入的护理计划草稿
  useEffect(() => {
    try {
      const raw = localStorage.getItem('gryby_ltc_care_plan_draft');
      if (!raw) throw new Error('no draft'); // 用 throw 而不是 return，避免跳过后续团队结果读取
      const draft = JSON.parse(raw) as {
        sourceTaskId: string; clientName: string; clientGender: '男' | '女';
        clientAge: number; adlTotal: number; disabilityLevel: string;
        careLevel: string; cogTotal: number;
        riskFall?: boolean; riskPressure?: boolean; riskAspiration?: boolean;
        assessedAt: string; qcPassedAt: string; personaKey?: string;
      };
      setClients(prev => {
        if (prev.some(c => c.id === draft.sourceTaskId)) return prev;
        const levelMap: Record<string, string> = { '一级护理': 'L2/L3', '二级护理': 'L4', '三级护理': 'L5/L6' };
        const riskMap: Record<string, RiskColor> = { '一级护理': 'YELLOW', '二级护理': 'ORANGE', '三级护理': 'RED' };
        const generatedItems = generatePlanItems({
          adlTotal: draft.adlTotal,
          careLevel: draft.careLevel,
          cogTotal: draft.cogTotal,
          riskFall: draft.riskFall,
          riskPressure: draft.riskPressure,
          riskAspiration: draft.riskAspiration,
        });
        const newClient: Client = {
          id: draft.sourceTaskId,
          sourceTaskId: draft.sourceTaskId,
          name: draft.clientName,
          gender: draft.clientGender,
          age: draft.clientAge,
          level: levelMap[draft.careLevel] ?? 'L4',
          risk: riskMap[draft.careLevel] ?? 'ORANGE',
          status: 'draft',
          planVersion: 1,
          items: generatedItems,
          personaKey: draft.personaKey ?? '',
          adlTotal: draft.adlTotal,
          disabilityLevel: draft.disabilityLevel,
          careLevel: draft.careLevel,
          cogTotal: draft.cogTotal,
          assessedAt: draft.assessedAt,
          qcPassedAt: draft.qcPassedAt,
        };
        localStorage.removeItem('gryby_ltc_care_plan_draft');
        return [newClient, ...prev];
      });
      setSelectedId(draft.sourceTaskId);
    } catch { /* ignore */ }

    // 读取虚拟团队页确认后写入的团队配置
    try {
      const teamRaw = localStorage.getItem('gryby_ltc_team_result');
      if (teamRaw) {
        const teamResult = JSON.parse(teamRaw) as {
          clientId: string;
          primaryCare: string;
          backupCare: string;
          nurse: string;
          ptot?: string;
          familyDoctor: string;
          confirmedAt: string;
        };
        setClients(prev => prev.map(c =>
          c.id !== teamResult.clientId ? c : {
            ...c,
            // 如果还在 draft（页面重挂载后重置），恢复为 published；active 不降级
            status: c.status === 'draft' ? 'published' : c.status,
            virtualTeam: {
              primaryCare: teamResult.primaryCare,
              backupCare: teamResult.backupCare,
              nurse: teamResult.nurse,
              ptot: teamResult.ptot,
              familyDoctor: teamResult.familyDoctor,
              confirmedAt: teamResult.confirmedAt,
            },
          }
        ));
        setSelectedId(teamResult.clientId);
        localStorage.removeItem('gryby_ltc_team_result');
      }
    } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    setLoading(true);
    getLtcCarePlansPage({ page, size: 100 }).then(result => {
      const items = result.content ?? [];
      if (!items.length) return;
      const grouped = new Map<string, LtcCarePlanItemType[]>();
      for (const it of items) {
        const key = it.personaKey;
        if (!grouped.has(key)) grouped.set(key, []);
        grouped.get(key)!.push(it);
      }
      const mapped: Client[] = Array.from(grouped.entries()).map(([key, planItems]) => ({
        ...(CLIENTS.find(client => client.name === planItems[0].patientName) ?? {}),
        id: key,
        personaKey: key,
        name: planItems[0].patientName,
        gender: (CLIENTS.find(client => client.name === planItems[0].patientName)?.gender ?? '男') as '男' | '女',
        age: CLIENTS.find(client => client.name === planItems[0].patientName)?.age ?? 0,
        level: CLIENTS.find(client => client.name === planItems[0].patientName)?.level ?? '—',
        risk: CLIENTS.find(client => client.name === planItems[0].patientName)?.risk ?? 'GREEN' as RiskColor,
        status: CLIENTS.find(client => client.name === planItems[0].patientName)?.status ?? 'active' as PlanStatus,
        planVersion: CLIENTS.find(client => client.name === planItems[0].patientName)?.planVersion ?? 1,
        items: planItems.map(pi => ({
          id: pi.id,
          module: `${pi.serviceCode} ${pi.serviceName}`,
          isHeader: false,
          freqType: '每周' as FreqType,
          freqValue: pi.frequency || '—',
          duration: 30,
          role: (pi.responsibleRole || 'CARE') as Role,
          billTo: '长护基金' as BillTo,
          needOrder: false,
          mandatory: false,
        })),
      }));
      setTotalPages(Math.max(result.totalPages || 1, 1));
      setTotalElements(result.totalElements || mapped.length);
      setClients(prev => {
        const mappedIds = new Set(mapped.map(client => client.id));
        const dynamicOnly = prev.filter(client => !CLIENTS.some(base => base.id === client.id) && !mappedIds.has(client.id));
        return [...dynamicOnly, ...mapped];
      });
      setSelectedId(prev => {
        if (mapped.some(client => client.id === prev)) return prev;
        return mapped[0]?.id ?? prev;
      });
    }).catch(() => { /* keep CLIENTS */ }).finally(() => setLoading(false));
  }, [page]);

  const filteredClients = useMemo(() => {
    return clients.filter(c => {
      const matchStatus = filterStatus === 'all' || c.status === filterStatus;
      const matchSearch = searchText === '' || c.name.includes(searchText);
      return matchStatus && matchSearch;
    });
  }, [clients, filterStatus, searchText]);

  const client = clients.find(c => c.id === selectedId) ?? filteredClients[0] ?? clients[0];

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  };

  const handleDeleteItem = (id: string) => {
    setClients(prev => prev.map(c =>
      c.id !== selectedId ? c : { ...c, items: c.items.filter(i => i.id !== id) }
    ));
  };

  const handleSaveEdit = (item: PlanItem) => {
    setClients(prev => prev.map(c =>
      c.id !== selectedId ? c : { ...c, items: c.items.map(i => i.id === item.id ? item : i) }
    ));
    setEditModal(null);
    showToast('已保存服务项目');
  };

  const handleAddItem = () => {
    const svc = SERVICE_LIBRARY.find(s => s.code === addSelected);
    if (!svc) return;
    const newItem: PlanItem = {
      id: `custom-${Date.now()}`,
      module: svc.name,
      isHeader: false,
      freqType: addFreqType,
      freqValue: addFreqValue,
      duration: addDuration,
      role: svc.role,
      billTo: '长护基金',
      needOrder: false,
      mandatory: false,
    };
    setClients(prev => prev.map(c =>
      c.id !== selectedId ? c : { ...c, items: [...c.items, newItem] }
    ));
    setAddModal(false);
    setAddSelected(null);
    setAddSearch('');
    showToast('已添加服务项目');
  };

  const handlePublish = () => {
    setClients(prev => prev.map(c =>
      c.id !== selectedId ? c : { ...c, status: 'published' }
    ));
    showToast('护理计划已发布，请建立执行团队');
  };

  const handleBuildTeam = () => {
    const requiredRoles = Array.from(
      new Set(client.items.map(i => i.role).filter(Boolean))
    );
    const ctx = {
      clientId: client.id,
      clientName: client.name,
      careLevel: client.careLevel ?? '二级护理',
      requiredRoles,
    };
    try { localStorage.setItem('gryby_ltc_virtual_team_ctx', JSON.stringify(ctx)); } catch {}
    onNavigate?.('ltc-virtual-teams');
  };

  const handleRegenerate = () => {
    showToast('已重新生成 v2 计划（模拟）');
  };

  // Compute role breakdown for Wang Jianguo
  const roleTotals = client.items.reduce((acc, item) => {
    const key = item.role;
    acc[key] = (acc[key] || 0) + item.duration;
    return acc;
  }, {} as Record<string, number>);
  const totalMinutes = (Object.values(roleTotals) as number[]).reduce((s, v) => s + v, 0) || 1;

  // Fixed donut data per spec
  const donutData: DonutSlice[] = [
    { label: '照护师',   pct: 72, color: '#3b82f6' },
    { label: '护士',     pct: 18, color: '#10b981' },
    { label: '康复师',   pct: 8,  color: '#8b5cf6' },
    { label: '家庭医生', pct: 12, color: '#f59e0b' },
  ];

  const filteredLibrary = SERVICE_LIBRARY.filter(s =>
    s.name.includes(addSearch) || s.code.includes(addSearch)
  );

  const confirmSent = sentClientIds.has(selectedId);
  const confirmItems: { label: string; status: ConfirmStatus }[] = [
    { label: '方案确认书', status: confirmSent ? '已发送 · 待家属签署' : '待发送' },
    { label: '告知书',     status: confirmSent ? '已发送 · 待家属签署' : '待发送' },
    { label: '家属授权书', status: confirmSent ? '已发送 · 待家属签署' : '待发送' },
  ];

  if (loading) return <div className="p-8 text-center text-gray-400">加载中...</div>;

  return (
    <div className="p-6 space-y-5">
      {/* Toast */}
      {toast && (
        <div className="fixed top-6 right-6 z-50 bg-green-600 text-white px-4 py-2.5 rounded-xl text-sm font-bold shadow-lg">
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-gray-900">护理计划管理</h2>
          <p className="text-sm text-gray-400 mt-0.5">自动生成、可视化编辑、约束校验与家属确认</p>
        </div>
        <div className="flex items-center gap-2 text-xs text-gray-400">
          <FileText className="w-4 h-4" />
          <span>规则引擎版本 v2.1</span>
        </div>
      </div>

      <div className="flex gap-5 items-start">
        {/* ─── Left Sidebar: Client List ─────────────────────────────────── */}
        <div className="w-72 shrink-0 bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-100 space-y-2">
            <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">客户列表</p>
            {/* Search input */}
            <input
              value={searchText}
              onChange={e => setSearchText(e.target.value)}
              placeholder="搜索参保人..."
              className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {/* Status filter tabs */}
            <div className="flex flex-wrap gap-1">
              {FILTER_TABS.map(tab => (
                <button
                  key={tab.value}
                  onClick={() => setFilterStatus(tab.value)}
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold transition-colors ${
                    filterStatus === tab.value
                      ? 'bg-blue-600 text-white'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  {tab.label}({tab.count})
                </button>
              ))}
            </div>
          </div>
          <div className="divide-y divide-gray-50">
            {filteredClients.map(c => {
              const sc = STATUS_CFG[c.status];
              const isSelected = c.id === selectedId;
              return (
                <button
                  key={c.id}
                  onClick={() => setSelectedId(c.id)}
                  className={`w-full text-left px-4 py-3.5 transition-colors ${isSelected ? 'bg-blue-50 border-l-2 border-blue-500' : 'hover:bg-gray-50'}`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className={`font-bold text-sm ${isSelected ? 'text-blue-700' : 'text-gray-900'}`}>
                      {c.name}
                    </span>
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${sc.cls}`}>
                      {sc.label}{c.status === 'active' ? ` v${c.planVersion}` : ''}
                    </span>
                  </div>
                  <p className="text-xs text-gray-400">
                    {c.gender}{c.age}岁 · {c.level}
                  </p>
                </button>
              );
            })}
            {filteredClients.length === 0 && (
              <div className="px-4 py-8 text-center text-gray-300 text-sm">暂无匹配客户</div>
            )}
          </div>
          <div className="p-3 border-t border-gray-100">
            <Pagination
              currentPage={page}
              totalPages={totalPages}
              totalElements={totalElements || clients.length}
              pageSize={100}
              onPageChange={setPage}
            />
          </div>
        </div>

        {/* ─── Right Panel ──────────────────────────────────────────────── */}
        <div className="flex-1 space-y-4 min-w-0">
          {!client ? (
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-8 text-center text-sm text-gray-400">
              当前页暂无护理计划
            </div>
          ) : (
            <>
          {/* Plan Header Card */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base font-black text-gray-900">{client.name}</h3>
                  <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-purple-100 text-purple-700">{client.level}</span>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${RISK_CFG[client.risk].cls}`}>
                    {RISK_CFG[client.risk].label}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${STATUS_CFG[client.status].cls}`}>
                    v{client.planVersion} {client.status === 'draft' ? '草稿' : ''}
                  </span>
                </div>
                {client.sourceTaskId && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-xs text-gray-400">
                    <span className="flex items-center gap-1">
                      <FileText className="w-3.5 h-3.5" />
                      来源评估：{client.sourceTaskId}
                    </span>
                    {client.assessedAt && (
                      <span>评估日期：{client.assessedAt}</span>
                    )}
                    {client.adlTotal !== undefined && (
                      <span className="px-2 py-0.5 bg-gray-100 rounded-full text-gray-600 font-bold">
                        ADL {client.adlTotal}/100 · {client.disabilityLevel}
                      </span>
                    )}
                    {client.cogTotal !== undefined && (
                      <span className={`px-2 py-0.5 rounded-full font-bold ${
                        client.cogTotal >= 5 ? 'bg-green-100 text-green-700' :
                        client.cogTotal >= 3 ? 'bg-amber-100 text-amber-700' :
                        'bg-red-100 text-red-700'
                      }`}>
                        认知 {client.cogTotal}/6
                      </span>
                    )}
                  </div>
                )}
                <div className="flex items-center gap-4 text-xs text-gray-400">
                  <span>规则版本: v2.1</span>
                  <span>有效期: 2024-03-01 → 2026-03-01</span>
                </div>
              </div>
              {/* 状态驱动操作按钮 */}
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                {client.status === 'draft' && (
                  <>
                    <button
                      onClick={handleRegenerate}
                      className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 rounded-lg text-xs font-bold text-gray-600 hover:bg-gray-50 transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> 重新生成
                    </button>
                    <button
                      onClick={handlePublish}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 transition-colors"
                    >
                      <CheckCircle className="w-3.5 h-3.5" /> 发布计划
                    </button>
                  </>
                )}
                {client.status === 'published' && !client.virtualTeam && (
                  <button
                    onClick={handleBuildTeam}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-500 text-white rounded-lg text-xs font-bold hover:bg-orange-600 transition-colors"
                  >
                    <Users className="w-3.5 h-3.5" /> 建立执行团队 →
                  </button>
                )}
                {client.status === 'published' && client.virtualTeam && (
                  <>
                    <span className="flex items-center gap-1 text-xs text-green-600 font-bold px-2.5 py-1.5 bg-green-50 rounded-lg">
                      <CheckCircle className="w-3.5 h-3.5" /> 团队已配置
                    </span>
                    <button
                      onClick={() => setShowPlanLetter(true)}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 transition-colors"
                    >
                      <FileText className="w-3.5 h-3.5" /> 预览照护计划书
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
            </>
          )}

          {/* Generation Basis Collapsible */}
          {client.status === 'draft' && (
            <div className="bg-blue-50 border border-blue-100 rounded-xl overflow-hidden">
              <button
                onClick={() => setGenBasisOpen(!genBasisOpen)}
                className="w-full px-5 py-3 flex items-center justify-between hover:bg-blue-100 transition-colors text-left"
              >
                <div className="flex items-center gap-2 text-sm font-bold text-blue-700">
                  <span>{genBasisOpen ? '▼' : '▶'}</span>
                  <span>方案生成依据</span>
                  <span className="text-xs font-normal text-blue-500">（点击展开）</span>
                </div>
              </button>
              {genBasisOpen && (
                <div className="mt-3 space-y-2 text-xs text-gray-600 px-5 pb-4 border-t border-blue-100 pt-3">
                  <div className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 font-black flex items-center justify-center shrink-0 text-[10px]">R0</span>
                    <span>基础模板：居家 {client.level}（{client.careLevel ?? '二级护理'}）</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-full bg-green-100 text-green-700 font-black flex items-center justify-center shrink-0 text-[10px]">R1</span>
                    <span>
                      强制模块：F01基础照护 · F03居家安全 · F04生命体征 · F05药物核查
                      {(client.careLevel === '二级护理' || client.careLevel === '三级护理') && ' · F13月度回顾'}
                      {client.careLevel === '三级护理' && ' · M21重症照护'}
                    </span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-full bg-amber-100 text-amber-700 font-black flex items-center justify-center shrink-0 text-[10px]">R2</span>
                    <span>
                      风险附加：{
                        [
                          client.items.some(i => i.id === 'R2a') && '步态训练（跌倒风险）',
                          client.items.some(i => i.id === 'R2b') && '压疮预防护理',
                          client.items.some(i => i.id === 'R2c') && '吞咽功能训练',
                          client.items.some(i => i.id === 'R2d') && '认知功能训练',
                        ].filter(Boolean).join(' · ') || '无附加规则'
                      }
                    </span>
                  </div>
                  {client.cogTotal !== undefined && client.cogTotal <= 2 && (
                    <div className="px-3 py-1.5 bg-red-50 rounded-lg text-red-700 font-bold">
                      ⚠ 认知评估：{client.cogTotal}/6（中重度障碍）→ 已追加认知功能训练
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Constraint Banner */}
          {client.id === 'TASK-2024-0219' && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl overflow-hidden">
              <button
                onClick={() => setConstraintOpen(!constraintOpen)}
                className="w-full px-5 py-3 flex items-center justify-between hover:bg-amber-100 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  <span className="text-sm font-bold text-amber-700">2项软约束警告</span>
                  <span className="text-sm text-gray-400">·</span>
                  <CheckCircle className="w-4 h-4 text-green-500" />
                  <span className="text-sm font-bold text-green-700">0项硬约束违规</span>
                </div>
                <div className="flex items-center gap-1 text-xs text-amber-600 font-bold">
                  查看详情 {constraintOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </div>
              </button>
              {constraintOpen && (
                <div className="px-5 pb-4 space-y-2 border-t border-amber-100">
                  <div className="flex items-start gap-2 pt-3">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-500 mt-0.5 shrink-0" />
                    <p className="text-xs text-amber-700">建议：红色跌倒风险，缺少步态/平衡训练任务，建议添加 S005/S006</p>
                  </div>
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-500 mt-0.5 shrink-0" />
                    <p className="text-xs text-amber-700">建议：夜间无人陪伴，建议配置呼叫设备检查任务（S007）</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Plan Items Table */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="px-5 py-3 border-b border-gray-100 flex items-center justify-between">
              <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">服务项目清单</p>
              <span className="text-xs text-gray-400">{client.items.length} 项</span>
            </div>
            {/* Auto-generation note */}
            <div className="px-4 py-2 text-xs text-blue-600 bg-blue-50">
              以下服务清单由规则引擎自动生成，可进行调整（约束条件实时校验）
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-gray-50">
                  <tr className="text-left text-gray-400 font-bold uppercase tracking-wider">
                    <th className="px-4 py-2.5">服务模块</th>
                    <th className="px-3 py-2.5">频次类型</th>
                    <th className="px-3 py-2.5">频次</th>
                    <th className="px-3 py-2.5">时长(分)</th>
                    <th className="px-3 py-2.5">执行角色</th>
                    <th className="px-3 py-2.5">付费来源</th>
                    <th className="px-3 py-2.5">需医嘱</th>
                    <th className="px-3 py-2.5">强制</th>
                    <th className="px-3 py-2.5">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {client.items.map(item => (
                    <tr
                      key={item.id}
                      className={item.isHeader ? 'bg-gray-50' : 'hover:bg-gray-50'}
                    >
                      <td className="px-4 py-2.5">
                        <span className={`${item.isHeader ? 'font-bold text-gray-800' : 'text-gray-600 pl-3'}`}>
                          {item.module}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-gray-600">{item.freqType}</td>
                      <td className="px-3 py-2.5 text-gray-600">{item.freqValue}</td>
                      <td className="px-3 py-2.5 text-gray-600">{item.duration}</td>
                      <td className="px-3 py-2.5">
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${ROLE_COLOR[item.role]}`}>
                          {ROLE_LABEL[item.role] ?? item.role}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-gray-500">{item.billTo}</td>
                      <td className="px-3 py-2.5">
                        {item.needOrder
                          ? <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-orange-100 text-orange-700">需医嘱</span>
                          : <span className="text-gray-300">否</span>
                        }
                      </td>
                      <td className="px-3 py-2.5">
                        {item.mandatory
                          ? <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700">✓强制</span>
                          : <span className="text-gray-300">—</span>
                        }
                      </td>
                      <td className="px-3 py-2.5">
                        {item.mandatory ? (
                          <span className="text-gray-300 text-[10px]">—</span>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => setEditModal({ ...item })}
                              className="p-1 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors"
                            >
                              <Edit2 className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => handleDeleteItem(item.id)}
                              className="p-1 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                  {client.items.length === 0 && (
                    <tr>
                      <td colSpan={9} className="px-4 py-8 text-center text-gray-300 text-sm">暂无服务项目</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="px-5 py-3 border-t border-gray-100">
              <button
                onClick={() => setAddModal(true)}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> 添加服务项目
              </button>
            </div>
          </div>

          {/* Role Mix — SVG Donut Chart */}
          {client.id === 'TASK-2024-0219' && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
              <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4">角色分工比例</p>
              <div className="flex items-center gap-6">
                {/* Donut chart */}
                <DonutChart data={donutData} size={112} inner={30} outer={50} />
                {/* Legend */}
                <div className="space-y-2 flex-1">
                  {donutData.map(d => (
                    <div key={d.label} className="flex items-center gap-2 text-xs text-gray-700">
                      <div className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: d.color }} />
                      <span className="flex-1">{d.label}</span>
                      <span className="font-bold text-gray-800">{d.pct}%</span>
                    </div>
                  ))}
                </div>
              </div>
              <p className="mt-3 text-xs text-gray-400 border-t border-gray-100 pt-3">
                每周5次 · 每次60分 · 月合计约1200分钟
              </p>
            </div>
          )}

          {/* Version History */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            <button
              onClick={() => setHistoryOpen(!historyOpen)}
              className="w-full px-5 py-3 flex items-center justify-between hover:bg-gray-50 transition-colors"
            >
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-gray-400" />
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">计划版本历史</p>
              </div>
              {historyOpen ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
            </button>
            {historyOpen && (
              <div className="px-5 pb-4 border-t border-gray-100 space-y-2 pt-3">
                <div className="flex items-start gap-3">
                  <div className="flex flex-col items-center">
                    <div className="w-2 h-2 rounded-full bg-blue-500 mt-1" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-gray-700">v1 草稿（当前）</p>
                    <p className="text-[11px] text-gray-400">2024-03-01 · 由规则引擎 v2.1 自动生成 · 9项服务</p>
                    <p className="text-[11px] text-gray-400">变更：初始生成，基于L4评估结果，包含基础照护/安全监测/体征监测</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Family Confirmation */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-gray-400" />
                <p className="text-sm font-bold text-gray-700">家属确认文件</p>
              </div>
              {confirmSent ? (
                <span className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 text-amber-700 rounded-lg text-xs font-bold">
                  <CheckCircle className="w-3.5 h-3.5" /> 已发送 · 待家属签署
                </span>
              ) : client.status === 'published' && client.virtualTeam ? (
                <button
                  onClick={() => setShowPlanLetter(true)}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700 transition-colors"
                >
                  <Send className="w-3.5 h-3.5" /> 预览并发送方案确认书
                </button>
              ) : client.status === 'published' && !client.virtualTeam ? (
                <span className="flex items-center gap-1.5 px-3 py-1.5 bg-orange-50 text-orange-600 rounded-lg text-xs font-bold">
                  <Users className="w-3.5 h-3.5" /> 请先建立执行团队 ↑
                </span>
              ) : client.status === 'draft' ? (
                <span className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-50 text-gray-400 rounded-lg text-xs font-bold">
                  <Clock className="w-3.5 h-3.5" /> 请先发布护理计划 ↑
                </span>
              ) : null}
            </div>
            <div className="grid grid-cols-3 gap-3">
              {confirmItems.map(item => (
                <div key={item.label} className="border border-gray-100 rounded-xl p-4 text-center">
                  <p className="text-sm font-bold text-gray-700 mb-2">{item.label}</p>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                    item.status === '待发送' ? 'bg-gray-100 text-gray-400' :
                    item.status === '已发送 · 待家属签署' ? 'bg-amber-100 text-amber-700' :
                    'bg-green-100 text-green-700'
                  }`}>
                    {item.status}
                  </span>
                  {confirmSent && (
                    <p className="text-[10px] text-gray-400 mt-2">剩余 72:00:00</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ─── Plan Letter Modal ──────────────────────────────────────────── */}
      {showPlanLetter && (
        <PlanLetterModal
          client={client}
          onClose={() => setShowPlanLetter(false)}
          onSend={() => {
            setClients(prev => prev.map(c => {
              if (c.id !== selectedId) return c;
              // 写 localStorage 供参保人端感知
              try {
                const personaKey = c.personaKey || '';
                if (personaKey) {
                  localStorage.setItem(
                    `gryby_ltc_plan_sent_${personaKey}`,
                    JSON.stringify({ sentAt: new Date().toISOString(), clientName: c.name })
                  );
                }
              } catch {}
              return { ...c, status: 'active' };
            }));
            setSentClientIds(prev => new Set(prev).add(selectedId));
            setShowPlanLetter(false);
            showToast('照护计划书已发送至参保人APP，等待家属签署');
          }}
        />
      )}

      {/* ─── Edit Item Modal ────────────────────────────────────────────── */}
      {editModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-gray-900">编辑服务项目</h3>
              <button onClick={() => setEditModal(null)} className="p-1.5 hover:bg-gray-100 rounded-lg">
                <X className="w-4 h-4 text-gray-500" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <p className="text-xs font-bold text-gray-400 mb-1">项目名称</p>
                <p className="text-sm font-bold text-gray-800">{editModal.module}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-gray-500 block mb-1">频次类型</label>
                  <select
                    value={editModal.freqType}
                    onChange={e => setEditModal(prev => prev ? { ...prev, freqType: e.target.value as FreqType } : prev)}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                  >
                    {(['每次', '每周', '每月'] as FreqType[]).map(f => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-500 block mb-1">频次值</label>
                  <input
                    type="text"
                    value={editModal.freqValue}
                    onChange={e => setEditModal(prev => prev ? { ...prev, freqValue: e.target.value } : prev)}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-gray-500 block mb-1">时长（分钟）</label>
                  <input
                    type="number"
                    min={5}
                    value={editModal.duration}
                    onChange={e => setEditModal(prev => prev ? { ...prev, duration: Number(e.target.value) } : prev)}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                  />
                  {editModal.duration < 10 && (
                    <p className="text-xs text-red-500 mt-1">L4要求每周最低频次5次，时长不能低于10分钟</p>
                  )}
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-500 block mb-1">付费来源</label>
                  <select
                    value={editModal.billTo}
                    onChange={e => setEditModal(prev => prev ? { ...prev, billTo: e.target.value as BillTo } : prev)}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                  >
                    {(['长护基金', '自费', '医保统筹'] as BillTo[]).map(b => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setEditModal(null)}
                className="flex-1 py-2.5 border border-gray-200 rounded-xl text-sm font-bold text-gray-600 hover:bg-gray-50"
              >
                取消
              </button>
              <button
                onClick={() => handleSaveEdit(editModal)}
                className="flex-1 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700"
              >
                保存
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Add Item Modal ─────────────────────────────────────────────── */}
      {addModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-gray-900">添加服务项目</h3>
              <button onClick={() => setAddModal(false)} className="p-1.5 hover:bg-gray-100 rounded-lg">
                <X className="w-4 h-4 text-gray-500" />
              </button>
            </div>
            <input
              type="text"
              placeholder="搜索服务项目…"
              value={addSearch}
              onChange={e => setAddSearch(e.target.value)}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
            />
            <div className="space-y-1.5 max-h-52 overflow-y-auto">
              {filteredLibrary.map(svc => (
                <div
                  key={svc.code}
                  onClick={() => setAddSelected(svc.code)}
                  className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-colors ${addSelected === svc.code ? 'border-blue-400 bg-blue-50' : 'border-gray-100 hover:bg-gray-50'}`}
                >
                  <div>
                    <p className="text-sm font-bold text-gray-800">{svc.name}</p>
                    <p className="text-xs text-gray-400">{svc.code} · {ROLE_LABEL[svc.role] ?? svc.role} · 默认{svc.defaultDuration}分钟</p>
                  </div>
                  {addSelected === svc.code && <CheckCircle className="w-4 h-4 text-blue-600 shrink-0" />}
                </div>
              ))}
            </div>
            {addSelected && (
              <div className="grid grid-cols-3 gap-3 pt-1 border-t border-gray-100">
                <div>
                  <label className="text-xs font-bold text-gray-500 block mb-1">频次类型</label>
                  <select
                    value={addFreqType}
                    onChange={e => setAddFreqType(e.target.value as FreqType)}
                    className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                  >
                    {(['每次', '每周', '每月'] as FreqType[]).map(f => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-500 block mb-1">频次值</label>
                  <input
                    type="text"
                    value={addFreqValue}
                    onChange={e => setAddFreqValue(e.target.value)}
                    className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-500 block mb-1">时长(分)</label>
                  <input
                    type="number"
                    value={addDuration}
                    onChange={e => setAddDuration(Number(e.target.value))}
                    className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                  />
                </div>
              </div>
            )}
            <div className="flex gap-3">
              <button
                onClick={() => setAddModal(false)}
                className="flex-1 py-2.5 border border-gray-200 rounded-xl text-sm font-bold text-gray-600 hover:bg-gray-50"
              >
                取消
              </button>
              <button
                disabled={!addSelected}
                onClick={handleAddItem}
                className="flex-1 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 disabled:opacity-50"
              >
                添加
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ─── PlanLetterModal ──────────────────────────────────────────────────────────

interface PlanLetterProps {
  client: {
    name: string; gender: '男' | '女'; age: number;
    level: string; careLevel?: string; adlTotal?: number;
    disabilityLevel?: string; cogTotal?: number;
    assessedAt?: string; items: PlanItem[];
    virtualTeam?: {
      primaryCare: string; backupCare: string;
      nurse: string; ptot?: string; familyDoctor: string;
    };
  };
  onClose: () => void;
  onSend: () => void;
}

const PlanLetterModal: React.FC<PlanLetterProps> = ({ client, onClose, onSend }) => {
  const totalMinutes = client.items.reduce((s, i) => {
    const perWeek = i.freqType === '每周' ? (parseFloat(i.freqValue) || 1) : 0;
    const perMonth = i.freqType === '每月' ? (parseFloat(i.freqValue) || 1) : 0;
    return s + (perWeek * 4 + perMonth) * i.duration;
  }, 0);
  const totalHours = Math.round(totalMinutes / 60 * 10) / 10;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">

        {/* Sticky header */}
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between z-10">
          <h3 className="font-black text-gray-900">照护计划书预览</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Document body */}
        <div className="p-8 space-y-6">
          {/* Title */}
          <div className="text-center border-b-2 border-gray-900 pb-4">
            <p className="text-xs text-gray-500 mb-1">上海市</p>
            <h2 className="text-xl font-black text-gray-900 tracking-wider">杨浦区长护险居家照护计划书</h2>
            <p className="text-xs text-gray-500 mt-1">Long-term Care Insurance Home Care Plan</p>
          </div>

          {/* Client info */}
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="space-y-2">
              <div className="flex gap-2">
                <span className="text-gray-500 w-20 shrink-0">参保人姓名</span>
                <span className="font-bold text-gray-900">{client.name} {client.gender} {client.age}岁</span>
              </div>
              <div className="flex gap-2">
                <span className="text-gray-500 w-20 shrink-0">失能等级</span>
                <span className="font-bold text-gray-900">{client.level}（{client.disabilityLevel ?? '—'}）</span>
              </div>
              <div className="flex gap-2">
                <span className="text-gray-500 w-20 shrink-0">护理等级</span>
                <span className="font-bold text-gray-900">{client.careLevel ?? '—'}</span>
              </div>
              <div className="flex gap-2">
                <span className="text-gray-500 w-20 shrink-0">认知状态</span>
                <span className="font-bold text-gray-900">
                  {client.cogTotal !== undefined
                    ? client.cogTotal >= 5 ? '认知正常'
                      : client.cogTotal >= 3 ? '轻度认知障碍'
                      : '中重度认知障碍'
                    : '—'}
                  （{client.cogTotal ?? '—'}/6）
                </span>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex gap-2">
                <span className="text-gray-500 w-20 shrink-0">ADL评分</span>
                <span className="font-bold text-gray-900">{client.adlTotal ?? '—'}/100</span>
              </div>
              <div className="flex gap-2">
                <span className="text-gray-500 w-20 shrink-0">评估日期</span>
                <span className="font-bold text-gray-900">{client.assessedAt ?? '—'}</span>
              </div>
              <div className="flex gap-2">
                <span className="text-gray-500 w-20 shrink-0">计划有效期</span>
                <span className="font-bold text-gray-900">2年（自签署日起）</span>
              </div>
              <div className="flex gap-2">
                <span className="text-gray-500 w-20 shrink-0">月度合计</span>
                <span className="font-bold text-gray-900">{totalHours}小时</span>
              </div>
            </div>
          </div>

          {/* Service items table */}
          <div>
            <p className="text-sm font-bold text-gray-700 mb-2">服务项目清单</p>
            <table className="w-full text-xs border border-gray-200 rounded-lg overflow-hidden">
              <thead>
                <tr className="bg-gray-50">
                  {['服务模块', '频次', '时长(分)', '执行角色', '付费来源'].map(h => (
                    <th key={h} className="px-3 py-2 text-left font-bold text-gray-500 border-b border-gray-200">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {client.items.map((item, i) => (
                  <tr key={item.id} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}>
                    <td className="px-3 py-2 font-medium text-gray-800">{item.module}</td>
                    <td className="px-3 py-2 text-gray-600">
                      {item.freqValue === '-' ? '每次' : `${item.freqValue}次/${item.freqType.replace('每', '')}`}
                    </td>
                    <td className="px-3 py-2 text-gray-600">{item.duration}</td>
                    <td className="px-3 py-2 text-gray-600">{ROLE_LABEL[item.role] ?? item.role}</td>
                    <td className="px-3 py-2">
                      <span className="px-1.5 py-0.5 rounded bg-green-100 text-green-700 font-bold text-[10px]">
                        {item.billTo}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Execution team */}
          <div>
            <p className="text-sm font-bold text-gray-700 mb-2">执行团队分工</p>
            <div className="border border-gray-200 rounded-lg p-4 text-sm space-y-2">
              {client.virtualTeam ? (
                <>
                  <div className="flex gap-3">
                    <span className="text-gray-500 w-24 shrink-0">主责照护师</span>
                    <span className="font-bold text-gray-900">{client.virtualTeam.primaryCare}</span>
                  </div>
                  <div className="flex gap-3">
                    <span className="text-gray-500 w-24 shrink-0">备用照护师</span>
                    <span className="font-bold text-gray-900">{client.virtualTeam.backupCare}</span>
                  </div>
                  <div className="flex gap-3">
                    <span className="text-gray-500 w-24 shrink-0">责任护士</span>
                    <span className="font-bold text-gray-900">{client.virtualTeam.nurse}</span>
                  </div>
                  {client.virtualTeam.ptot && (
                    <div className="flex gap-3">
                      <span className="text-gray-500 w-24 shrink-0">康复治疗师</span>
                      <span className="font-bold text-gray-900">{client.virtualTeam.ptot}</span>
                    </div>
                  )}
                  <div className="flex gap-3">
                    <span className="text-gray-500 w-24 shrink-0">家庭医生</span>
                    <span className="font-bold text-gray-900">{client.virtualTeam.familyDoctor}</span>
                  </div>
                </>
              ) : (
                <p className="text-gray-400 text-xs">执行团队待配置</p>
              )}
            </div>
          </div>

          {/* Signature */}
          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-gray-200">
            {['参保人/家属签署', '经办机构盖章', '服务机构签署'].map(label => (
              <div key={label} className="text-center">
                <p className="text-xs text-gray-500 mb-6">{label}</p>
                <div className="border-b border-gray-400 w-full" />
                <p className="text-xs text-gray-400 mt-1">日期：___________</p>
              </div>
            ))}
          </div>

          {/* Footer */}
          <div className="bg-gray-50 rounded-lg p-3 text-center">
            <p className="text-xs text-gray-400">
              本计划依据2022版国家长护险服务项目目录生成，规则引擎版本v2.1
            </p>
          </div>
        </div>

        {/* Sticky action buttons */}
        <div className="sticky bottom-0 bg-white border-t border-gray-200 px-6 py-4 flex gap-3">
          <button
            onClick={onSend}
            className="flex-1 bg-blue-600 text-white rounded-lg px-4 py-2.5 text-sm font-bold hover:bg-blue-700 flex items-center justify-center gap-2"
          >
            <Send className="w-4 h-4" /> 发送至参保人APP确认
          </button>
          <button
            onClick={onClose}
            className="flex-1 border border-gray-200 text-gray-600 rounded-lg px-4 py-2.5 text-sm font-bold hover:bg-gray-50"
          >
            返回修改
          </button>
        </div>
      </div>
    </div>
  );
};

export default LtcCarePlansPage;
