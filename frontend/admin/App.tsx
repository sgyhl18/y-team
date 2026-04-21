import React, { useState } from 'react';
import LoginPage from './pages/LoginPage';
import Layout from './components/Layout';
import DashboardPage from './pages/DashboardPage';
import PatientsPage from './pages/PatientsPage';
import AppointmentsPage from './pages/AppointmentsPage';
import PatientDetailPage from './pages/PatientDetailPage';
import ScoringPage from './pages/ScoringPage';
import ProductsPage from './pages/ProductsPage';
import WorkOrderPage from './pages/WorkOrderPage';
import LtcDispatchPage from './pages/LtcDispatchPage';
import MessagePushPage from './pages/MessagePushPage';
import CityConfigPage from './pages/CityConfigPage';
import DeviceManagePage from './pages/DeviceManagePage';
import InsuranceProductsPage from './pages/InsuranceProductsPage';
import InsuranceRulesPage from './pages/InsuranceRulesPage';
import AudienceTagsPage from './pages/AudienceTagsPage';
import PathwayTasksPage from './pages/PathwayTasksPage';
import ServiceDashboardPage from './pages/ServiceDashboardPage';
import PaymentLedgerPage from './pages/PaymentLedgerPage';
import CapitationRiskPage from './pages/CapitationRiskPage';
import DoctorTeamsPage from './pages/DoctorTeamsPage';
import DataIntegrationPage from './pages/DataIntegrationPage';
import DataFlowAuditPage from './pages/DataFlowAuditPage';
import ServiceRulesPage from './pages/ServiceRulesPage';
import LtcServiceItemsPage from './pages/LtcServiceItemsPage';
import LtcSopTemplatesPage from './pages/LtcSopTemplatesPage';
import LtcRiskRulesPage from './pages/LtcRiskRulesPage';
import LtcPlanTemplatesPage from './pages/LtcPlanTemplatesPage';
import LtcKpiRulesPage from './pages/LtcKpiRulesPage';
import LtcApplicationsPage from './pages/LtcApplicationsPage';
import LtcAssessmentPage from './pages/LtcAssessmentPage';
import LtcBenefitsPage from './pages/LtcBenefitsPage';
import LtcCarePlansPage from './pages/LtcCarePlansPage';
import LtcVirtualTeamsPage from './pages/LtcVirtualTeamsPage';
import LtcOrdersPage from './pages/LtcOrdersPage';
import LtcFulfillmentPage from './pages/LtcFulfillmentPage';
import LtcReviewPage from './pages/LtcReviewPage';
import LtcKpiPage from './pages/LtcKpiPage';
import MedContractsPage  from './pages/MedContractsPage';
import MedChronicPage    from './pages/MedChronicPage';
import MedWorkOrdersPage from './pages/MedWorkOrdersPage';
import MedCareGapPage    from './pages/MedCareGapPage';
import MedMonitoringPage from './pages/MedMonitoringPage';
import MedKpiStatsPage   from './pages/MedKpiStatsPage';
import MedRulesPage      from './pages/MedRulesPage';
import ReferralWorkQueuePage from './pages/ReferralWorkQueuePage';
import ServiceDirectoryPage from './pages/ServiceDirectoryPage';
import ReferralStatsPage from './pages/ReferralStatsPage';
import { getAdminToken, clearAdminToken } from './api';
// 工伤康复服务中心 — 完全隔离，不导入 api.ts
import WcArchivesPage      from './pages/wc/WcArchivesPage';
import WcWorkerDetailPage  from './pages/wc/WcWorkerDetailPage';
import WcApplicationsPage  from './pages/wc/WcApplicationsPage';
import WcAssessmentPage    from './pages/wc/WcAssessmentPage';
import WcFollowupPage      from './pages/wc/WcFollowupPage';
import WcDispatchPage      from './pages/wc/WcDispatchPage';
import WcKpiPage           from './pages/wc/WcKpiPage';
import WcTeamPage          from './pages/wc/WcTeamPage';
import WcInjuryPathsPage   from './pages/wc/WcInjuryPathsPage';
import WcSopTemplatesPage  from './pages/wc/WcSopTemplatesPage';
import WcKpiRulesPage      from './pages/wc/WcKpiRulesPage';
import WcCarePlansPage     from './pages/wc/WcCarePlansPage';
import WcVirtualTeamsPage  from './pages/wc/WcVirtualTeamsPage';
import WcFulfillmentPage   from './pages/wc/WcFulfillmentPage';
import WcReviewPage        from './pages/wc/WcReviewPage';
import WcBenefitsPage      from './pages/wc/WcBenefitsPage';
import WcCaseManagerPage   from './pages/wc/WcCaseManagerPage';
import EnrolleesPage from './pages/EnrolleesPage';
import EnrolleeProfilePage from './pages/EnrolleeProfilePage';
import LtcCaregiversPage from './pages/LtcCaregiversPage';
import ProjectServicesPage from './pages/ProjectServicesPage';
import ProductOperationsPage  from './pages/ProductOperationsPage';
import TaskValueAnalysisPage  from './pages/TaskValueAnalysisPage';
import DiseaseQueuePage       from './pages/DiseaseQueuePage';
import IncentiveSystemPage    from './pages/IncentiveSystemPage';
import MilestoneTrackerPage   from './pages/MilestoneTrackerPage';
import BenefitGrantsPage      from './pages/BenefitGrantsPage';
import CentralLayout, { CentralPage } from './components/CentralLayout';
import ProjectOverviewPage from './pages/central/ProjectOverviewPage';
import CrossCityDashboardPage from './pages/central/CrossCityDashboardPage';
import OperationalDrilldownPage from './pages/central/OperationalDrilldownPage';
import CityManagementPage from './pages/central/CityManagementPage';
import RenewalIncentivePage from './pages/RenewalIncentivePage';
import PipelinePanoramaPage from './pages/PipelinePanoramaPage';
import WorkflowManagementPage from './pages/WorkflowManagementPage';
import OrchestrateToolboxPage from './pages/OrchestrateToolboxPage';
import AdminHealthTaskPage from './pages/AdminHealthTaskPage';
import AdminPathwayEnrollmentPage from './pages/AdminPathwayEnrollmentPage';
import PilotHiddenPage from './components/PilotHiddenPage';

export type AdminPage =
  | 'dashboard' | 'patients' | 'appointments' | 'scoring' | 'products' | 'patient-detail'
  | 'workorder' | 'ltc-dispatch' | 'message-push'
  | 'city-config' | 'device-manage'
  | 'insurance-products' | 'insurance-rules' | 'audience-tags' | 'pathway-tasks'
  | 'service-dashboard' | 'payment-ledger'
  | 'doctor-teams' | 'data-integration'
  | 'service-rules'
  | 'ltc-service-items' | 'ltc-sop-templates' | 'ltc-risk-rules' | 'ltc-plan-templates' | 'ltc-kpi-rules'
  | 'ltc-applications' | 'ltc-assessment' | 'ltc-benefits' | 'ltc-care-plans' | 'ltc-virtual-teams'
  | 'ltc-orders' | 'ltc-fulfillment' | 'ltc-review' | 'ltc-kpi'
  // 医疗服务管理中心
  | 'med-contracts' | 'med-chronic' | 'med-workorders'
  | 'med-caregap' | 'med-monitoring' | 'med-kpi-stats' | 'med-rules'
  | 'referral-workqueue' | 'referral-services' | 'referral-stats'
  | 'enrollees' | 'enrollee-profile'
  // 新增
  | 'project-insurance' | 'project-services' | 'ltc-caregivers'
  | 'product-operations' | 'task-value-analysis'
  | 'disease-queue'
  | 'disease-milestone'
  | 'incentive-system'
  | 'benefit-grants'
  | 'data-flow-audit'
  | 'capitation-risk'
  // 工伤康复服务中心
  | 'wc-case-manager'
  | 'wc-archives' | 'wc-worker-detail' | 'wc-applications'
  | 'wc-assessment' | 'wc-followup' | 'wc-dispatch'
  | 'wc-kpi' | 'wc-team'
  | 'wc-benefits' | 'wc-care-plans' | 'wc-virtual-teams'
  | 'wc-fulfillment' | 'wc-review'
  // 工伤康复配置
  | 'wc-injury-paths' | 'wc-sop-templates' | 'wc-kpi-rules'
  // 续保升级激励
  | 'renewal-incentive'
  // 引擎调试
  | 'pipeline-panorama'
  // Workflow Plan 管理(S5.3)
  | 'workflow-management'
  // Workflow Orchestrate 工具台(S5.4)
  | 'workflow-orchestrate'
  // S5 补缺 A · profile_tasks 实例管理
  | 'health-tasks-admin'
  // S5 补缺 B · pathway_enrollment 实例管理
  | 'pathway-enrollments';

const AdminApp: React.FC = () => {
  const [isLoggedIn, setIsLoggedIn]   = useState(!!getAdminToken());
  const [currentPage, setCurrentPage] = useState<AdminPage>('dashboard');
  const [adminName, setAdminName]     = useState('管理员');
  const [detailKey, setDetailKey]     = useState<string>('');
  const [selectedEnrollee, setSelectedEnrollee] = useState<string>('li_mother');
  const [wcDetailKey, setWcDetailKey] = useState<string>('');
  const isCentralMode = import.meta.env.VITE_MODE === 'central';
  const [centralPage, setCentralPage] = useState<CentralPage>('central-overview');

  if (!isLoggedIn) {
    return <LoginPage onLogin={(name) => { setAdminName(name); setIsLoggedIn(true); }} />;
  }

  if (isCentralMode) {
    const renderCentralPage = () => {
      switch (centralPage) {
        case 'central-overview':    return <PilotHiddenPage title="项目总览" description="跨城市项目总览仍依赖模拟聚合口径，已从试点导航中移除。" />;
        case 'central-kpi':         return <CrossCityDashboardPage />;
        case 'central-operational': return <PilotHiddenPage title="运营摘要" description="跨城市运营摘要仍依赖模拟聚合口径，已从试点导航中移除。" />;
        case 'central-cities':      return <PilotHiddenPage title="城市项目管理" description="跨城市项目管理仍依赖模拟聚合口径，已从试点导航中移除。" />;
        case 'central-settings':    return <div className="p-8 text-gray-400 text-sm">系统设置（开发中）</div>;
        default:                    return <div className="p-8 text-gray-400 text-sm">页面不存在</div>;
      }
    };
    return (
      <CentralLayout
        currentPage={centralPage}
        onNavigate={setCentralPage}
        onLogout={() => { clearAdminToken(); setIsLoggedIn(false); }}
      >
        {renderCentralPage()}
      </CentralLayout>
    );
  }

  const handleLogout = () => {
    clearAdminToken();
    setIsLoggedIn(false);
  };

  const goToDetail = (key: string) => {
    setDetailKey(key);
    setCurrentPage('patient-detail');
  };

  const renderPage = () => {
    switch (currentPage) {
      case 'dashboard':      return <DashboardPage onNavigate={setCurrentPage} />;
      case 'enrollees':
        return (
          <EnrolleesPage
            onSelect={(key) => { setSelectedEnrollee(key); setCurrentPage('enrollee-profile'); }}
          />
        );
      case 'enrollee-profile':
        return (
          <EnrolleeProfilePage
            personaKey={selectedEnrollee}
            onBack={() => setCurrentPage('enrollees')}
            onNavigate={setCurrentPage}
          />
        );
      case 'patients':       return <PatientsPage onSelectPatient={goToDetail} />;
      case 'appointments':   return <AppointmentsPage />;
      case 'scoring':        return <ScoringPage />;
      case 'products':       return <ProductsPage />;
      case 'patient-detail': return (
        <PatientDetailPage
          personaKey={detailKey}
          onBack={() => setCurrentPage('patients')}
        />
      );
      case 'workorder':      return <WorkOrderPage />;
      case 'ltc-dispatch':   return <LtcDispatchPage />;
      case 'message-push':   return <MessagePushPage />;
      case 'city-config':         return <CityConfigPage />;
      case 'device-manage':       return <DeviceManagePage />;
      case 'insurance-products':  return <InsuranceProductsPage />;
      case 'insurance-rules':     return <InsuranceRulesPage />;
      case 'audience-tags':       return <AudienceTagsPage />;
      case 'pathway-tasks':       return <PathwayTasksPage />;
      case 'service-dashboard':   return <ServiceDashboardPage />;
      case 'payment-ledger':      return <PaymentLedgerPage />;
      case 'capitation-risk':     return <CapitationRiskPage />;
      case 'doctor-teams':        return <DoctorTeamsPage />;
      case 'data-integration':    return <DataIntegrationPage />;
      case 'data-flow-audit':     return <DataFlowAuditPage />;
      case 'service-rules':       return <ServiceRulesPage />;
      case 'ltc-service-items':   return <LtcServiceItemsPage />;
      case 'ltc-sop-templates':   return <LtcSopTemplatesPage />;
      case 'ltc-risk-rules':      return <LtcRiskRulesPage />;
      case 'ltc-plan-templates':  return <LtcPlanTemplatesPage />;
      case 'ltc-kpi-rules':       return <LtcKpiRulesPage />;
      case 'ltc-applications':    return <LtcApplicationsPage onNavigate={setCurrentPage} />;
      case 'ltc-assessment':      return <LtcAssessmentPage onNavigate={setCurrentPage} />;
      case 'ltc-benefits':        return <LtcBenefitsPage />;
      case 'ltc-care-plans':      return <LtcCarePlansPage onNavigate={setCurrentPage} />;
      case 'ltc-virtual-teams':   return <LtcVirtualTeamsPage onNavigate={setCurrentPage} />;
      case 'ltc-orders':          return <LtcOrdersPage />;
      case 'ltc-fulfillment':     return <LtcFulfillmentPage />;
      case 'ltc-review':          return <LtcReviewPage />;
      case 'ltc-kpi':             return <LtcKpiPage />;
      // 医疗服务管理中心
      case 'med-contracts':   return <MedContractsPage />;
      case 'med-chronic':     return <MedChronicPage />;
      case 'med-workorders':  return <MedWorkOrdersPage />;
      case 'med-caregap':     return <MedCareGapPage />;
      case 'med-monitoring':  return <MedMonitoringPage />;
      case 'med-kpi-stats':   return <MedKpiStatsPage />;
      case 'med-rules':       return <MedRulesPage />;
      case 'referral-workqueue': return <ReferralWorkQueuePage />;
      case 'referral-services': return <ServiceDirectoryPage />;
      case 'referral-stats': return <ReferralStatsPage />;
      // 项目产品配置
      case 'project-insurance':   return <ProductsPage />;
      case 'project-services':    return <ProjectServicesPage />;
      case 'product-operations':  return <PilotHiddenPage title="产品运营漏斗" description="当前页仍依赖 simulated 聚合口径，已从试点导航中移除。" />;
      case 'task-value-analysis': return <PilotHiddenPage title="健康任务价值分析" description="当前页仍依赖 simulated 聚合口径，已从试点导航中移除。" />;
      // 专病队列管理
      case 'disease-queue':       return <DiseaseQueuePage />;
      // 里程碑进展
      case 'disease-milestone':   return <MilestoneTrackerPage />;
      // 激励体系
      case 'incentive-system':    return <IncentiveSystemPage />;
      // 权益发放台账
      case 'benefit-grants':      return <BenefitGrantsPage />;
      // 长护服务中心
      case 'ltc-caregivers':      return <LtcCaregiversPage />;
      // 工伤康复服务中心
      case 'wc-case-manager':
        return <WcCaseManagerPage onNavigateToWorkerDetail={(key) => { setWcDetailKey(key); setCurrentPage('wc-worker-detail'); }} />;
      case 'wc-archives':
        return <WcArchivesPage onSelect={(key) => { setWcDetailKey(key); setCurrentPage('wc-worker-detail'); }} />;
      case 'wc-worker-detail':
        return <WcWorkerDetailPage workerKey={wcDetailKey} onBack={() => setCurrentPage('wc-archives')} />;
      case 'wc-applications':   return <WcApplicationsPage />;
      case 'wc-assessment':     return <WcAssessmentPage />;
      case 'wc-followup':       return <WcFollowupPage />;
      case 'wc-dispatch':       return <WcDispatchPage />;
      case 'wc-kpi':            return <WcKpiPage />;
      case 'wc-team':           return <WcTeamPage />;
      case 'wc-benefits':       return <WcBenefitsPage />;
      case 'wc-care-plans':     return <WcCarePlansPage />;
      case 'wc-virtual-teams':  return <WcVirtualTeamsPage />;
      case 'wc-fulfillment':    return <WcFulfillmentPage />;
      case 'wc-review':         return <WcReviewPage />;
      // 工伤康复配置
      case 'wc-injury-paths':   return <WcInjuryPathsPage />;
      case 'wc-sop-templates':  return <WcSopTemplatesPage />;
      case 'wc-kpi-rules':      return <WcKpiRulesPage />;
      // 续保升级激励
      case 'renewal-incentive': return <PilotHiddenPage title="续保升级激励" description="升级进度与推荐规则尚未真实接入，页面已从试点导航中移除。" />;
      // 引擎调试
      case 'pipeline-panorama': return <PipelinePanoramaPage />;
      // Workflow Plan 管理(S5.3)
      case 'workflow-management': return <WorkflowManagementPage />;
      // Workflow Orchestrate 工具台(S5.4)
      case 'workflow-orchestrate': return <OrchestrateToolboxPage />;
      // S5 补缺 A · profile_tasks 实例管理
      case 'health-tasks-admin': return <AdminHealthTaskPage />;
      // S5 补缺 B · pathway_enrollment 实例管理
      case 'pathway-enrollments': return <AdminPathwayEnrollmentPage />;
    }
  };

  return (
    <Layout
      currentPage={currentPage}
      onNavigate={setCurrentPage}
      adminName={adminName}
      onLogout={handleLogout}
    >
      {renderPage()}
    </Layout>
  );
};

export default AdminApp;
