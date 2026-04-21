import React from 'react';
import {
  Users, CalendarCheck, LogOut, Activity,
  BookOpen, ShieldCheck, ClipboardList, Heart, MessageSquare,
  MapPin, Cpu, BarChart2, Target, Tags, ListTodo,
  Calculator, Database, UserCog, Lightbulb,
  FileText, AlertTriangle, GitBranch, UserCheck, Shield,
  Calendar, Eye, Settings, AlertCircle, Package, TrendingUp, Gift, ArrowUpCircle,
  Workflow, Zap,
} from 'lucide-react';
import { AdminPage } from '../App';
import { cityConfig } from '../city-configs';
import { DataLevelBadge, type DataLevel } from '../../shared/DataLevelBadge';

interface LayoutProps {
  currentPage: AdminPage;
  onNavigate: (page: AdminPage) => void;
  adminName: string;
  onLogout: () => void;
  children: React.ReactNode;
}

type NavGroup = {
  groupLabel?: string;
  items: { key: AdminPage; label: string; icon: React.FC<any> }[];
};

const NAV_GROUPS: NavGroup[] = [
  // ── 参保人中心 ──────────────────────────────────────────
  {
    groupLabel: '参保人中心',
    items: [
      { key: 'enrollees',         label: '参保人档案',  icon: Users },
      { key: 'appointments',      label: '预约管理',    icon: CalendarCheck },
      // [PILOT-HIDDEN] 试点隐藏：续保升级激励仍依赖模拟升级进度
    ],
  },
  // ── 家医服务中心（按业务流程排序）────────────────────────
  {
    groupLabel: '家医服务中心',
    items: [
      { key: 'doctor-teams',   label: '家医团队管理', icon: UserCog },
      { key: 'med-contracts',  label: '签约台账',     icon: FileText },
      // [PILOT-HIDDEN] 试点隐藏：慢病名册属于假数据/非核心展示
      { key: 'med-workorders', label: '医疗工单',     icon: ClipboardList },
      { key: 'health-tasks-admin', label: '健康任务实例', icon: ListTodo },
      { key: 'med-caregap',    label: 'Care Gap看板', icon: AlertCircle },
      // [PILOT-HIDDEN] 试点隐藏：静态消息推送页不进入正式试点
      { key: 'med-monitoring', label: '履约监控',     icon: BarChart2 },
      { key: 'med-kpi-stats',  label: 'KPI绩效',      icon: Target },
      { key: 'med-rules',      label: '医疗规则',     icon: Settings },
      { key: 'disease-queue',  label: '专病队列管理', icon: GitBranch },
      { key: 'pathway-enrollments', label: '路径入组实例', icon: Activity },
      { key: 'disease-milestone', label: '里程碑进展', icon: TrendingUp },
    ],
  },
  {
    groupLabel: '转诊与连续照护中心',
    items: [
      { key: 'referral-workqueue', label: '转诊工单', icon: ArrowUpCircle },
      { key: 'referral-services', label: '服务目录', icon: BookOpen },
      { key: 'referral-stats', label: '转诊统计', icon: BarChart2 },
    ],
  },
  // ── 长护服务中心（按业务流程排序）────────────────────────
  {
    groupLabel: '长护服务中心',
    items: [
      { key: 'ltc-caregivers',    label: '照护团队管理', icon: UserCog },
      { key: 'ltc-benefits',      label: '待遇管理',     icon: Shield },
      { key: 'ltc-applications',  label: '申请单管理',   icon: ClipboardList },
      { key: 'ltc-assessment',    label: '评估管理',     icon: UserCheck },
      { key: 'ltc-care-plans',    label: '护理计划',     icon: Heart },
      { key: 'ltc-virtual-teams', label: '虚拟团队',     icon: Users },
      { key: 'ltc-orders',        label: '履约订单派单', icon: Calendar },
      { key: 'ltc-fulfillment',   label: '履约监控',     icon: Activity },
      { key: 'ltc-review',        label: '质控审核',     icon: Eye },
      { key: 'ltc-kpi',           label: '绩效结算',     icon: BarChart2 },
    ],
  },
  /* [PILOT-HIDDEN] 试点隐藏：工伤康复服务中心整组不进入正式试点
  {
    groupLabel: '工伤康复服务中心',
    items: [
      { key: 'wc-case-manager'  as AdminPage, label: '个案经理工作台', icon: Star },
      { key: 'wc-archives'      as AdminPage, label: '工伤职工档案', icon: Users },
      { key: 'wc-applications'  as AdminPage, label: '申请受理管理', icon: ClipboardList },
      { key: 'wc-assessment'    as AdminPage, label: '评估管理',     icon: UserCheck },
      { key: 'wc-care-plans'    as AdminPage, label: '康复计划',     icon: Heart },
      { key: 'wc-virtual-teams' as AdminPage, label: '虚拟团队',     icon: Users },
      { key: 'wc-dispatch'      as AdminPage, label: '上门派单管理', icon: MapPin },
      { key: 'wc-fulfillment'   as AdminPage, label: '履约监控',     icon: Activity },
      { key: 'wc-review'        as AdminPage, label: '质控审核',     icon: Eye },
      { key: 'wc-kpi'           as AdminPage, label: 'KPI 看板',     icon: BarChart2 },
      { key: 'wc-benefits'      as AdminPage, label: '待遇管理',     icon: Shield },
    ],
  },
  */
  /* [PILOT-HIDDEN] 试点隐藏：工伤康复配置整组不进入正式试点
  {
    groupLabel: '工伤康复配置',
    items: [
      { key: 'wc-injury-paths'  as AdminPage, label: '病种路径库',   icon: GitBranch },
      { key: 'wc-sop-templates' as AdminPage, label: 'SOP 模板库',   icon: FileText },
      { key: 'wc-kpi-rules'     as AdminPage, label: 'KPI 规则配置', icon: Target },
    ],
  },
  */
  // ── 运营看板 ────────────────────────────────────────────
  {
    groupLabel: '运营看板',
    items: [
      // [PILOT-HIDDEN] 试点隐藏：控制台总览是非真实口径大屏
      // { key: 'dashboard',        label: '控制台总览',      icon: LayoutDashboard },
      { key: 'payment-ledger',   label: '人头费台账',      icon: Calculator },
      { key: 'capitation-risk',  label: '签约人头费风险调节', icon: Calculator },
      { key: 'benefit-grants',   label: '权益发放台账',    icon: Gift },
    ],
  },
  // ── 项目产品配置（城市实例专用）──────────────────────────
  {
    groupLabel: '项目产品配置',
    items: [
      { key: 'project-insurance',  label: '项目保险产品', icon: ShieldCheck },
      { key: 'project-services',   label: '项目服务包',   icon: Package },
      // [PILOT-HIDDEN] 试点隐藏：产品运营漏斗仍为 simulated 聚合
      // [PILOT-HIDDEN] 试点隐藏：健康任务价值仍为 simulated 聚合
      { key: 'insurance-rules',    label: '触达规则',     icon: Target },
      { key: 'audience-tags',      label: '人群标签库',   icon: Tags },
    ],
  },
  // ── 平台配置（全局库与规则）─────────────────────────────
  {
    groupLabel: '平台配置',
    items: [
      { key: 'insurance-products', label: '保险产品库',   icon: ShieldCheck },
      { key: 'service-rules',      label: '服务推荐规则', icon: Lightbulb },
      { key: 'pathway-tasks',      label: '健康任务库',   icon: ListTodo },
      { key: 'scoring',            label: 'HGI评估与激励', icon: BookOpen },
      { key: 'incentive-system',   label: '激励体系配置', icon: Gift },
    ],
  },
  {
    groupLabel: '长护配置',
    items: [
      { key: 'ltc-service-items',  label: '服务项目库',   icon: Database },
      { key: 'ltc-sop-templates',  label: 'SOP模板库',    icon: FileText },
      { key: 'ltc-risk-rules',     label: '风险规则库',   icon: AlertTriangle },
      { key: 'ltc-plan-templates', label: '照护方案规则', icon: GitBranch },
      { key: 'ltc-kpi-rules',      label: 'KPI规则配置',  icon: Target },
    ],
  },
  {
    groupLabel: '系统集成',
    items: [
      { key: 'data-integration', label: '数据接口台账', icon: Database },
      // [PILOT-HIDDEN] 试点隐藏：数据来源审计为静态演示页
      // { key: 'data-flow-audit',  label: '数据来源审计', icon: Network },
      // [PILOT-HIDDEN] 试点隐藏：设备管理为静态演示页
      // { key: 'device-manage',    label: '设备管理',     icon: Cpu },
      { key: 'city-config',      label: '多城市配置',   icon: MapPin },
    ],
  },
  // ── 引擎调试 ────────────────────────────────────────────
  {
    groupLabel: '引擎调试',
    items: [
      { key: 'pipeline-panorama' as AdminPage, label: '5引擎全景', icon: Cpu },
      { key: 'workflow-management' as AdminPage, label: 'Workflow 管理', icon: Workflow },
      { key: 'workflow-orchestrate' as AdminPage, label: 'Orchestrate 工具台', icon: Zap },
    ],
  },
];

const activeNav = (page: AdminPage): AdminPage => {
  if (page === 'patient-detail') return 'patients';
  if (page === 'enrollee-profile') return 'enrollees';
  return page;
};

const PAGE_LEVELS: Partial<Record<AdminPage, DataLevel>> = {
  dashboard: 'seed',
  'payment-ledger': 'seed',
  appointments: 'seed',
  'project-insurance': 'seed',
  'project-services': 'seed',
  'insurance-products': 'seed',
  'insurance-rules': 'seed',
  'audience-tags': 'seed',
  'pathway-tasks': 'seed',
  scoring: 'seed',
  'incentive-system': 'seed',
  'service-rules': 'seed',
  'ltc-service-items': 'seed',
  'ltc-sop-templates': 'seed',
  'ltc-risk-rules': 'seed',
  'ltc-plan-templates': 'seed',
  'ltc-kpi-rules': 'seed',
  'city-config': 'seed',
  'data-integration': 'seed',
  'pipeline-panorama': 'seed',
  'benefit-grants': 'seed',
  enrollees: 'real',
  'enrollee-profile': 'real',
  'disease-queue': 'seed',
  'doctor-teams': 'real',
  'ltc-caregivers': 'real',
  'ltc-applications': 'seed',
  'ltc-dispatch': 'real',
  'med-workorders': 'real',
  'med-contracts': 'real',
  'med-caregap': 'real',
  'med-monitoring': 'real',
  'med-kpi-stats': 'real',
  'med-rules': 'seed',
  'referral-workqueue': 'real',
  'referral-services': 'seed',
  'referral-stats': 'real',
  'ltc-benefits': 'real',
  'ltc-assessment': 'real',
  'ltc-care-plans': 'real',
  'ltc-virtual-teams': 'real',
  'ltc-orders': 'real',
  'ltc-fulfillment': 'real',
  'ltc-review': 'real',
  'ltc-kpi': 'real',
  'product-operations': 'simulated',
  'task-value-analysis': 'simulated',
  'capitation-risk': 'simulated',
  'renewal-incentive': 'simulated',
  'wc-case-manager': 'simulated',
  'wc-archives': 'simulated',
  'wc-worker-detail': 'simulated',
  'wc-applications': 'simulated',
  'wc-assessment': 'simulated',
  'wc-followup': 'simulated',
  'wc-dispatch': 'simulated',
  'wc-kpi': 'simulated',
  'wc-team': 'simulated',
  'wc-benefits': 'simulated',
  'wc-care-plans': 'simulated',
  'wc-virtual-teams': 'simulated',
  'wc-fulfillment': 'simulated',
  'wc-review': 'simulated',
  'wc-injury-paths': 'simulated',
  'wc-sop-templates': 'simulated',
  'wc-kpi-rules': 'simulated',
};

const Layout: React.FC<LayoutProps> = ({ currentPage, onNavigate, adminName, onLogout, children }) => {
  const cityName = import.meta.env.VITE_CITY_NAME as string | undefined;
  const pageLevel = PAGE_LEVELS[currentPage];
  return (
  <div className="flex h-screen bg-gray-100 overflow-hidden">
    {/* Sidebar */}
    <aside className="w-56 bg-slate-900 flex flex-col shrink-0">
      <div className="px-5 py-5 border-b border-slate-700">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-blue-500 rounded-lg flex items-center justify-center shrink-0">
            <Activity className="w-4 h-4 text-white" />
          </div>
          <div>
            <p className="text-white font-bold text-sm leading-tight">HGI 管理后台</p>
            <p className="text-slate-400 text-[10px]">健康保障指数平台</p>
            {cityName && (
              <div className="flex items-center gap-1 mt-1">
                <MapPin className="w-3 h-3 text-blue-400" />
                <span className="text-[10px] text-blue-400 font-medium">{cityConfig.bureauName}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-4 overflow-y-auto">
        {NAV_GROUPS.map((group, gi) => (
          <div key={gi}>
            {group.groupLabel && (
              <p className="px-3 mb-1 text-[9px] font-bold text-slate-500 uppercase tracking-widest">
                {group.groupLabel}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map(({ key, label, icon: Icon }) => (
                <button
                  key={key}
                  onClick={() => onNavigate(key)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left ${
                    activeNav(currentPage) === key
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {label}
                </button>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="px-4 py-4 border-t border-slate-700">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-slate-200 text-xs font-medium truncate">{adminName}</p>
            <p className="text-slate-500 text-[10px]">管理员</p>
          </div>
          <button
            onClick={onLogout}
            title="退出登录"
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-700 transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>

    {/* Main content */}
    <main className="relative flex-1 overflow-y-auto">
      {pageLevel && (
        <div className="sticky top-3 z-20 flex justify-end px-6 pointer-events-none">
          <div className="pointer-events-auto">
            <DataLevelBadge level={pageLevel} />
          </div>
        </div>
      )}
      {children}
    </main>
  </div>
  );
};

export default Layout;
