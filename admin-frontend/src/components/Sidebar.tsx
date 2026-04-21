import React, { useState } from 'react';
import {
  LayoutDashboard, Users, UserSquare2, ClipboardCheck, ListChecks,
  ShieldCheck, FileText, Activity, ClipboardList, AlertCircle,
  BarChart2, Settings, Globe, FolderOpen, HeartPulse, Handshake,
  Wallet, BarChart, SlidersHorizontal, ChevronDown, ChevronRight,
  Shield, Cpu, MapPin, Lock, BookOpen, Tags, CheckSquare,
  Star, Package, Stethoscope,
} from 'lucide-react';

export type PageId =
  // ── Global ───────────────────────────────────────────────────────────────
  | 'global-workspace' | 'project-mgmt'
  // ── A: 项目概览 ───────────────────────────────────────────────────────────
  | 'overview'
  // ── B: 参保人档案中心 ────────────────────────────────────────────────────
  | 'member-list' | 'member-profile' | 'member-family' | 'hgi-index'
  // ── C: 医疗服务管理中心（已有）──────────────────────────────────────────
  | 'med-contracts' | 'med-chronic' | 'med-workorders'
  | 'med-caregap' | 'med-monitoring' | 'med-kpi' | 'med-rules'
  // ── D: 长护业务管理中心 ──────────────────────────────────────────────────
  | 'ltc-applications' | 'ltc-assessment' | 'ltc-workorders'
  | 'ltc-caregivers' | 'ltc-compliance' | 'ltc-settlement'
  // ── E: 商业健康险服务中心 ────────────────────────────────────────────────
  | 'ins-assessment' | 'ins-products'
  // ── F: 财务与结算中心 ────────────────────────────────────────────────────
  | 'fin-budget' | 'fin-costs' | 'fin-settlement' | 'fin-performance'
  // ── G: 数据与报表 ────────────────────────────────────────────────────────
  | 'report-ops' | 'report-quality' | 'report-reconciliation'
  // ── H: 项目规则配置 ──────────────────────────────────────────────────────
  | 'rule-hgi' | 'rule-population' | 'rule-tasks'
  | 'rule-recommendations' | 'rule-medical' | 'rule-project'
  // ── Platform（超管）─────────────────────────────────────────────────────
  | 'platform-insurance' | 'platform-service' | 'platform-hardware'
  | 'platform-cities' | 'platform-roles'
  // ── 综合治理驾驶舱 ───────────────────────────────────────────────────────
  | 'gov-dashboard'
  // ── 旧页面（保留兼容）───────────────────────────────────────────────────
  | 'dashboard' | 'services' | 'doctors' | 'patients' | 'rules';

interface SidebarProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  apiConnected: boolean | null;
}

interface NavItem {
  id: PageId;
  label: string;
  icon: React.ElementType;
}

interface SectionProps {
  title: string;
  badge?: string;
  badgeColor?: string;
  items: NavItem[];
  activePage: PageId;
  onNavigate: (p: PageId) => void;
  defaultOpen?: boolean;
}

const NavBtn: React.FC<{ item: NavItem; active: boolean; onNavigate: (p: PageId) => void }> = ({ item, active, onNavigate }) => (
  <button
    onClick={() => onNavigate(item.id)}
    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left transition-all ${
      active ? 'bg-blue-600 text-white' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
    }`}
  >
    <item.icon className="w-3.5 h-3.5 shrink-0" />
    <span className="text-[11px] font-bold leading-none">{item.label}</span>
  </button>
);

const Section: React.FC<SectionProps> = ({ title, badge, badgeColor = 'bg-blue-500', items, activePage, onNavigate, defaultOpen = false }) => {
  const isActiveSection = items.some(i => i.id === activePage);
  const [open, setOpen] = useState(defaultOpen || isActiveSection);

  return (
    <div className="space-y-0.5">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-800/50 transition-all group"
      >
        {open ? <ChevronDown className="w-3 h-3 text-slate-500 shrink-0" /> : <ChevronRight className="w-3 h-3 text-slate-500 shrink-0" />}
        <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest flex-1 text-left group-hover:text-slate-400">{title}</span>
        {badge && <span className={`text-[8px] font-black px-1.5 py-0.5 rounded-full text-white ${badgeColor}`}>{badge}</span>}
      </button>
      {open && (
        <div className="space-y-0.5 pl-1">
          {items.map(item => <NavBtn key={item.id} item={item} active={activePage === item.id} onNavigate={onNavigate} />)}
        </div>
      )}
    </div>
  );
};

const MOCK_PROJECTS = [
  { id: 'p1', name: '上海杨浦', year: 'HGI·2025' },
  { id: 'p2', name: '上海浦东', year: 'HGI·2025' },
  { id: 'p3', name: '苏州工业园', year: 'HGI·2024' },
];

const Sidebar: React.FC<SidebarProps> = ({ activePage, onNavigate, apiConnected }) => {
  const [currentProject, setCurrentProject] = useState(MOCK_PROJECTS[0]);
  const [projectOpen, setProjectOpen] = useState(false);

  return (
    <div className="w-56 h-screen bg-slate-900 flex flex-col shrink-0 overflow-y-auto relative">
      {/* Logo + Project switcher */}
      <div className="px-4 py-4 border-b border-slate-700 shrink-0">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-7 h-7 bg-blue-500 rounded-lg flex items-center justify-center shrink-0">
            <ShieldCheck className="w-3.5 h-3.5 text-white" />
          </div>
          <div>
            <p className="text-white font-black text-xs leading-none">HGI 管理平台</p>
            <p className="text-slate-500 text-[9px] mt-0.5">v3.0 · 上海</p>
          </div>
        </div>
        {/* Project switcher */}
        <div className="relative">
          <button
            onClick={() => setProjectOpen(o => !o)}
            className="w-full flex items-center justify-between px-2.5 py-2 bg-slate-800 rounded-xl hover:bg-slate-700 transition-all"
          >
            <div className="text-left">
              <p className="text-white text-[11px] font-black leading-none">{currentProject.name}</p>
              <p className="text-slate-400 text-[9px] mt-0.5">{currentProject.year}</p>
            </div>
            <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${projectOpen ? 'rotate-180' : ''}`} />
          </button>
          {projectOpen && (
            <div className="absolute top-full left-0 right-0 mt-1 bg-slate-800 rounded-xl border border-slate-700 shadow-xl z-50 overflow-hidden">
              {MOCK_PROJECTS.map(p => (
                <button key={p.id} onClick={() => { setCurrentProject(p); setProjectOpen(false); }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 hover:bg-slate-700 transition-all ${p.id === currentProject.id ? 'bg-blue-600/20' : ''}`}>
                  <div className="text-left">
                    <p className={`text-[11px] font-bold ${p.id === currentProject.id ? 'text-blue-400' : 'text-slate-300'}`}>{p.name}</p>
                    <p className="text-slate-500 text-[9px]">{p.year}</p>
                  </div>
                  {p.id === currentProject.id && <div className="w-1.5 h-1.5 rounded-full bg-blue-400" />}
                </button>
              ))}
              <div className="border-t border-slate-700 px-3 py-2">
                <button onClick={() => { onNavigate('project-mgmt'); setProjectOpen(false); }}
                  className="text-[10px] text-slate-400 hover:text-blue-400 font-bold">
                  + 管理所有项目
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 px-2.5 py-3 space-y-3">
        <Section
          title="全局"
          items={[
            { id: 'global-workspace', label: '跨项目工作台', icon: Globe },
            { id: 'project-mgmt',     label: '项目管理中心', icon: FolderOpen },
          ]}
          activePage={activePage} onNavigate={onNavigate} defaultOpen
        />

        <Section
          title="A · 项目概览"
          badge="驾驶舱" badgeColor="bg-indigo-500"
          items={[{ id: 'overview', label: '综合驾驶舱', icon: LayoutDashboard }]}
          activePage={activePage} onNavigate={onNavigate} defaultOpen
        />

        <Section
          title="综合治理驾驶舱"
          badge="NEW"
          badgeColor="bg-emerald-500"
          items={[{ id: 'gov-dashboard', label: '综合治理驾驶舱', icon: LayoutDashboard }]}
          activePage={activePage}
          onNavigate={onNavigate}
          defaultOpen={true}
        />

        <Section
          title="B · 参保人档案"
          items={[
            { id: 'member-list',    label: '参保人列表',   icon: Users },
            { id: 'member-profile', label: '健康档案详情', icon: UserSquare2 },
            { id: 'member-family',  label: '家庭单元管理', icon: Handshake },
            { id: 'hgi-index',      label: 'HGI 指数管理', icon: Star },
          ]}
          activePage={activePage} onNavigate={onNavigate}
        />

        <Section
          title="C · 医疗服务管理"
          badge="已上线" badgeColor="bg-emerald-600"
          items={[
            { id: 'med-contracts',  label: '签约台账',   icon: FileText },
            { id: 'med-chronic',    label: '慢病名册',   icon: Activity },
            { id: 'med-workorders', label: '医疗工单',   icon: ClipboardList },
            { id: 'med-caregap',    label: 'Care Gap',   icon: AlertCircle },
            { id: 'med-monitoring', label: '履约监控',   icon: BarChart2 },
            { id: 'med-kpi',        label: 'KPI 绩效',   icon: BarChart },
            { id: 'med-rules',      label: '医疗规则',   icon: Settings },
          ]}
          activePage={activePage} onNavigate={onNavigate}
        />

        <Section
          title="D · 长护业务管理"
          items={[
            { id: 'ltc-applications', label: '申请单管理', icon: ClipboardCheck },
            { id: 'ltc-assessment',   label: '评估管理',   icon: Stethoscope },
            { id: 'ltc-workorders',   label: '服务工单',   icon: ClipboardList },
            { id: 'ltc-caregivers',   label: '照护师管理', icon: HeartPulse },
            { id: 'ltc-compliance',   label: '履约核验',   icon: CheckSquare },
            { id: 'ltc-settlement',   label: '结算与支付', icon: Wallet },
          ]}
          activePage={activePage} onNavigate={onNavigate}
        />

        <Section
          title="E · 商业健康险服务"
          items={[
            { id: 'ins-assessment', label: '参保人保障评估', icon: Shield },
            { id: 'ins-products',   label: '产品匹配推荐',   icon: Package },
          ]}
          activePage={activePage} onNavigate={onNavigate}
        />

        <Section
          title="F · 财务与结算"
          items={[
            { id: 'fin-budget',      label: '预算管理', icon: Wallet },
            { id: 'fin-costs',       label: '费用台账', icon: BarChart2 },
            { id: 'fin-settlement',  label: '结算批次', icon: ClipboardCheck },
            { id: 'fin-performance', label: '绩效发放', icon: Star },
          ]}
          activePage={activePage} onNavigate={onNavigate}
        />

        <Section
          title="G · 数据与报表"
          items={[
            { id: 'report-ops',           label: '运营报表', icon: BarChart },
            { id: 'report-quality',        label: '质控报表', icon: CheckSquare },
            { id: 'report-reconciliation', label: '对账报表', icon: FileText },
          ]}
          activePage={activePage} onNavigate={onNavigate}
        />

        <Section
          title="H · 项目规则配置"
          items={[
            { id: 'rule-hgi',             label: 'HGI 评分体系',  icon: Star },
            { id: 'rule-population',      label: '人群标签库',    icon: Tags },
            { id: 'rule-tasks',           label: '健康任务库',    icon: CheckSquare },
            { id: 'rule-recommendations', label: '服务推荐规则',  icon: BookOpen },
            { id: 'rule-medical',         label: '医疗规则配置',  icon: Settings },
            { id: 'rule-project',         label: '项目参数配置',  icon: SlidersHorizontal },
          ]}
          activePage={activePage} onNavigate={onNavigate}
        />

        <Section
          title="平台基础配置"
          badge="超管" badgeColor="bg-slate-600"
          items={[
            { id: 'platform-insurance', label: '保险产品库',   icon: Shield },
            { id: 'platform-service',   label: '服务产品库',   icon: Package },
            { id: 'platform-hardware',  label: '硬件设备管理', icon: Cpu },
            { id: 'platform-cities',    label: '多城市配置',   icon: MapPin },
            { id: 'platform-roles',     label: '角色与权限',   icon: Lock },
          ]}
          activePage={activePage} onNavigate={onNavigate}
        />
      </nav>

      {/* Footer */}
      <div className="px-4 py-3 border-t border-slate-700 shrink-0">
        <div className={`flex items-center gap-1.5 text-[10px] font-bold ${apiConnected ? 'text-emerald-400' : 'text-slate-500'}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${apiConnected ? 'bg-emerald-400' : 'bg-slate-500'}`} />
          {apiConnected === null ? '连接中...' : apiConnected ? 'API 已连接' : '演示模式'}
        </div>
      </div>
    </div>
  );
};

export default Sidebar;
