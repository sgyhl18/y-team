import React, { useState, useEffect } from 'react';
import { PageId } from './components/Sidebar';
import Sidebar from './components/Sidebar';
import TopBar from './components/TopBar';
import Dashboard from './pages/Dashboard';
import ServiceList from './pages/ServiceList';
import DoctorTeam from './pages/DoctorTeam';
import PatientList from './pages/PatientList';
import ServiceRulesPage from './pages/ServiceRulesPage';
import MedContracts  from './pages/MedContracts';
import MedChronic    from './pages/MedChronic';
import MedWorkOrders from './pages/MedWorkOrders';
import MedCareGap    from './pages/MedCareGap';
import MedMonitoring from './pages/MedMonitoring';
import MedKPI        from './pages/MedKPI';
import MedRules      from './pages/MedRules';
import Overview         from './pages/Overview';
import MemberList       from './pages/MemberList';
import MemberProfile    from './pages/MemberProfile';
import MemberFamily     from './pages/MemberFamily';
import HgiIndex         from './pages/HgiIndex';
import LtcApplications  from './pages/LtcApplications';
import LtcAssessment    from './pages/LtcAssessment';
import LtcWorkOrders    from './pages/LtcWorkOrders';
import LtcCaregivers    from './pages/LtcCaregivers';
import LtcCompliance    from './pages/LtcCompliance';
import LtcSettlement    from './pages/LtcSettlement';
import InsAssessment    from './pages/InsAssessment';
import InsProducts      from './pages/InsProducts';
import FinBudget        from './pages/FinBudget';
import FinCosts         from './pages/FinCosts';
import FinSettlement    from './pages/FinSettlement';
import FinPerformance   from './pages/FinPerformance';
import ReportOps        from './pages/ReportOps';
import ReportQuality    from './pages/ReportQuality';
import ReportReconciliation from './pages/ReportReconciliation';
import RuleHgi          from './pages/RuleHgi';
import RulePopulation   from './pages/RulePopulation';
import RuleTasks        from './pages/RuleTasks';
import RuleRecommendations from './pages/RuleRecommendations';
import RuleProject      from './pages/RuleProject';
import GlobalWorkspace  from './pages/GlobalWorkspace';
import ProjectMgmt      from './pages/ProjectMgmt';
import PlatformInsurance from './pages/PlatformInsurance';
import PlatformService  from './pages/PlatformService';
import PlatformHardware from './pages/PlatformHardware';
import PlatformCities   from './pages/PlatformCities';
import PlatformRoles    from './pages/PlatformRoles';
import GovDashboard    from './pages/GovDashboard';
import { adminLogin } from './api';

const App: React.FC = () => {
  const [page, setPage] = useState<PageId>('dashboard');
  const [apiConnected, setApiConnected] = useState<boolean | null>(null);

  useEffect(() => {
    adminLogin().then(ok => setApiConnected(ok));
  }, []);

  return (
    <div className="flex h-screen bg-gray-100 overflow-hidden">
      <Sidebar activePage={page} onNavigate={setPage} apiConnected={apiConnected} />
      <div className="flex-1 flex flex-col overflow-hidden">
        <TopBar page={page} />
        <main className="flex-1 overflow-y-auto p-6">
          {page === 'dashboard' && <Dashboard />}
          {page === 'services'  && <ServiceList />}
          {page === 'doctors'   && <DoctorTeam />}
          {page === 'patients'  && <PatientList />}
          {page === 'rules'     && <ServiceRulesPage />}
          {page === 'med-contracts'  && <MedContracts />}
          {page === 'med-chronic'    && <MedChronic />}
          {page === 'med-workorders' && <MedWorkOrders />}
          {page === 'med-caregap'    && <MedCareGap />}
          {page === 'med-monitoring' && <MedMonitoring />}
          {page === 'med-kpi'        && <MedKPI />}
          {page === 'med-rules'      && <MedRules />}
          {page === 'global-workspace'      && <GlobalWorkspace />}
          {page === 'project-mgmt'          && <ProjectMgmt />}
          {page === 'overview'              && <Overview />}
          {page === 'member-list'           && <MemberList />}
          {page === 'member-profile'        && <MemberProfile />}
          {page === 'member-family'         && <MemberFamily />}
          {page === 'hgi-index'             && <HgiIndex />}
          {page === 'ltc-applications'      && <LtcApplications />}
          {page === 'ltc-assessment'        && <LtcAssessment />}
          {page === 'ltc-workorders'        && <LtcWorkOrders />}
          {page === 'ltc-caregivers'        && <LtcCaregivers />}
          {page === 'ltc-compliance'        && <LtcCompliance />}
          {page === 'ltc-settlement'        && <LtcSettlement />}
          {page === 'ins-assessment'        && <InsAssessment />}
          {page === 'ins-products'          && <InsProducts />}
          {page === 'fin-budget'            && <FinBudget />}
          {page === 'fin-costs'             && <FinCosts />}
          {page === 'fin-settlement'        && <FinSettlement />}
          {page === 'fin-performance'       && <FinPerformance />}
          {page === 'report-ops'            && <ReportOps />}
          {page === 'report-quality'        && <ReportQuality />}
          {page === 'report-reconciliation' && <ReportReconciliation />}
          {page === 'rule-hgi'              && <RuleHgi />}
          {page === 'rule-population'       && <RulePopulation />}
          {page === 'rule-tasks'            && <RuleTasks />}
          {page === 'rule-recommendations'  && <RuleRecommendations />}
          {page === 'rule-medical'          && <MedRules />}
          {page === 'rule-project'          && <RuleProject />}
          {page === 'platform-insurance'    && <PlatformInsurance />}
          {page === 'platform-service'      && <PlatformService />}
          {page === 'platform-hardware'     && <PlatformHardware />}
          {page === 'platform-cities'       && <PlatformCities />}
          {page === 'platform-roles'        && <PlatformRoles />}
          {page === 'gov-dashboard'         && <GovDashboard />}
        </main>
      </div>
    </div>
  );
};

export default App;
