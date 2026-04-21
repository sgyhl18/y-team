
import React, { useState, useEffect } from 'react';
import TabBar from './components/TabBar';
import Header from './components/Header';
import OverviewTabV2 from './components/OverviewTabV2';
import HealthTab from './components/HealthTab';
import GuaranteeTabV2 from './components/GuaranteeTabV2';
import ArchiveTab from './components/ArchiveTab';
import MineTab from './components/MineTab';
import AuthFlow from './components/AuthFlow';
import BloodPressurePage from './components/subpages/BloodPressurePage';
import BloodGlucosePage from './components/subpages/BloodGlucosePage';
import AppointmentPage from './components/subpages/AppointmentPage';
import OnlineRxPage from './components/subpages/OnlineRxPage';
import RightsCenterPage from './components/subpages/RightsCenterPage';
import FamilyDoctorPage from './components/subpages/FamilyDoctorPage';
import CareConfirmationPage from './components/subpages/CareConfirmationPage';
import UploadReportPage from './components/subpages/UploadReportPage';
import ProductRecommendationPage from './components/subpages/ProductRecommendationPage';
import MedicalPolicyPage from './components/subpages/MedicalPolicyPage';
import MyPoliciesPage from './components/subpages/MyPoliciesPage';
import StepsDetailPage from './components/subpages/StepsDetailPage';
import ManualEntryPage from './components/subpages/ManualEntryPage';
import ShareCardPage from './components/subpages/ShareCardPage';
import ChronicBenefitPage from './components/subpages/ChronicBenefitPage';
import LtcApplyPage from './components/subpages/LtcApplyPage';
import FamilyManagePage from './components/subpages/FamilyManagePage';
import InbodyPage from './components/subpages/InbodyPage';
import VenuePage from './components/subpages/VenuePage';
import PharmacyPage from './components/subpages/PharmacyPage';
import AnnualBillPage from './components/subpages/AnnualBillPage';
import HomeVisitConfirmPage from './components/subpages/HomeVisitConfirmPage';
import SelfTestPage from './components/subpages/SelfTestPage';
import PatientChatPage from './components/subpages/PatientChatPage';
import FollowupTaskPage from './components/subpages/FollowupTaskPage';
import ReferralStatusPage from './components/subpages/ReferralStatusPage';
import MedicalAssistantPage from './components/subpages/MedicalAssistantPage';
import WeeklyReportPage from './components/subpages/WeeklyReportPage';
import DiseasePathwayPage from './components/subpages/DiseasePathwayPage';
import { initDemoSession } from './api';
import { DataLevelBadge, type DataLevel } from './shared/DataLevelBadge';

import { MainTab, HealthSubTab, AuthStep, Page, PersonaKey } from './types';

const PilotUpgradeNotice = () => (
  <div className="min-h-full flex items-center justify-center py-12 text-gray-400 text-sm">
    功能升级中，敬请期待
  </div>
);

const App: React.FC = () => {
  const [authStep, setAuthStep] = useState<AuthStep>('scan');
  const [currentTab, setCurrentTab] = useState<MainTab>('overview');
  const [currentPage, setCurrentPage] = useState<Page>('home');
  const [activeHealthSubTab, setActiveHealthSubTab] = useState<HealthSubTab>('analysis');
  const [apiConnected, setApiConnected] = useState<boolean | null>(null);

  // Global Persona State
  const [activePersona, setActivePersona] = useState<PersonaKey>('li_main');
  const [selfTestKey, setSelfTestKey] = useState<string>('');
  const [, setActivePolicyCode] = useState<string>('');

  // Initialize backend API session on startup
  useEffect(() => {
    initDemoSession().then(setApiConnected);
  }, []);

  const handleNavigate = (tab: MainTab, subTab?: HealthSubTab) => {
    setCurrentTab(tab);
    if (subTab) {
      setActiveHealthSubTab(subTab);
    }
    setCurrentPage('home');
  };

  const getTitle = () => {
    switch(currentTab) {
      case 'overview': return '健康保障总览';
      case 'health': return '健康评估与管理';
      case 'guarantee': return '保障评估';
      case 'archive': return '我的健康档案';
      case 'mine': return '个人中心';
      default: return 'HGI';
    }
  }

  const currentDataLevel = (): DataLevel | null => {
    if (currentPage === 'home') {
      return currentTab === 'mine' ? 'seed' : 'real';
    }
    if (['my-policies', 'weekly-report', 'disease-pathway', 'rights-center'].includes(currentPage)) {
      return null;
    }
    if (['upgrade-progress', 'policy-detail'].includes(currentPage)) {
      return 'simulated';
    }
    if (['chronic-benefit'].includes(currentPage)) {
      return 'seed';
    }
    return 'real';
  };

  const renderContent = () => {
    if (authStep !== 'main') {
      return <AuthFlow onComplete={() => setAuthStep('main')} />;
    }

    if (currentPage !== 'home') {
       switch(currentPage) {
         case 'blood-pressure': return <BloodPressurePage onBack={() => setCurrentPage('home')} persona={activePersona} />;
         case 'blood-glucose': return <BloodGlucosePage onBack={() => setCurrentPage('home')} persona={activePersona} />;
         case 'appointment': return <AppointmentPage onBack={() => setCurrentPage('home')} activePersona={activePersona} />;
         case 'online-rx': return <OnlineRxPage onBack={() => setCurrentPage('home')} persona={activePersona} />;
         case 'rights-center': return <RightsCenterPage onBack={() => setCurrentPage('home')} persona={activePersona} onNavigateToTask={(task) => { setCurrentPage('home'); if(task === 'bp') setCurrentPage('blood-pressure'); else setCurrentPage('appointment'); }} onNavigateToGuarantee={() => { setCurrentPage('home'); setCurrentTab('guarantee'); }} />;
         case 'family-doctor': return <FamilyDoctorPage onBack={() => setCurrentPage('home')} onNavigatePage={setCurrentPage} persona={activePersona} />;
         case 'care-confirm': return <CareConfirmationPage onBack={() => setCurrentPage('home')} persona={activePersona} />;
         case 'upload-report': return <UploadReportPage onBack={() => setCurrentPage('home')} persona={activePersona} />;
         case 'product-recommendation': return <ProductRecommendationPage onBack={() => setCurrentPage('home')} persona={activePersona} onNavigateManagement={() => handleNavigate('health', 'management')} onNavigatePolicy={() => setCurrentPage('medical-policy')} />;
         case 'medical-policy': return <MedicalPolicyPage onBack={() => setCurrentPage('home')} persona={activePersona} />;
         case 'my-policies': return <MyPoliciesPage onBack={() => setCurrentPage('home')} persona={activePersona} onNavigateRecommendation={() => setCurrentPage('product-recommendation')} onNavigateUpgradeProgress={() => setCurrentPage('upgrade-progress')} onNavigatePolicyDetail={(code) => { setActivePolicyCode(code); setCurrentPage('policy-detail'); }} />;
         case 'upgrade-progress':
           // [PILOT-HIDDEN] 试点隐藏：升级进度页面暂不开放
           return <PilotUpgradeNotice />;
         case 'policy-detail':
           // [PILOT-HIDDEN] 试点隐藏：保单详情页面暂不开放
           return <PilotUpgradeNotice />;
         case 'steps-detail': return <StepsDetailPage onBack={() => setCurrentPage('home')} persona={activePersona} />;
         case 'manual-entry': return <ManualEntryPage onBack={() => setCurrentPage('home')} persona={activePersona} />;
         case 'share-card': return <ShareCardPage onBack={() => setCurrentPage('home')} persona={activePersona} />;
         case 'chronic-benefit': return <ChronicBenefitPage onBack={() => setCurrentPage('home')} persona={activePersona} />;
         case 'ltc-apply': return <LtcApplyPage onBack={() => setCurrentPage('home')} persona={activePersona} onNavigatePage={setCurrentPage} />;
         case 'family-manage': return <FamilyManagePage onBack={() => setCurrentPage('home')} persona={activePersona} onSwitchPersona={setActivePersona} />;
         case 'inbody': return <InbodyPage onBack={() => setCurrentPage('home')} persona={activePersona} onNavigatePage={setCurrentPage} />;
         case 'venue-map': return <VenuePage onBack={() => setCurrentPage('home')} persona={activePersona} />;
         case 'pharmacy-map': return <PharmacyPage onBack={() => setCurrentPage('home')} />;
         case 'self-test': return <SelfTestPage onBack={() => setCurrentPage('home')} testKey={selfTestKey} persona={activePersona} />;
         case 'annual-bill': return <AnnualBillPage onBack={() => setCurrentPage('home')} persona={activePersona} />;
         case 'homevisit-confirm': return <HomeVisitConfirmPage onBack={() => setCurrentPage('home')} persona={activePersona} />;
         case 'chat': return <PatientChatPage onBack={() => setCurrentPage('family-doctor')} persona={activePersona} />;
         case 'followup-task': return <FollowupTaskPage onBack={() => setCurrentPage('home')} persona={activePersona} />;
         case 'referral-status': return <ReferralStatusPage onBack={() => setCurrentPage('home')} persona={activePersona} />;
         case 'medical-assistant': return (
           <MedicalAssistantPage
             onBack={() => setCurrentPage('home')}
             persona={activePersona}
             onNavigatePage={setCurrentPage}
             onNavigateTab={handleNavigate}
             onSwitchPersona={setActivePersona}
           />
         );
         case 'weekly-report': return (
           <WeeklyReportPage
             onBack={() => setCurrentPage('home')}
             persona={activePersona}
             onNavigatePage={setCurrentPage}
             onNavigateTab={handleNavigate}
           />
         );
         case 'disease-pathway': return <DiseasePathwayPage onBack={() => setCurrentPage('home')} personaKey={activePersona} />;
         default: return null;
       }
    }

    return (
      <>
        <Header 
          title={getTitle()} 
          activePersona={activePersona} 
          onSwitchPersona={setActivePersona} 
        />

        <main className="flex-1 overflow-y-auto no-scrollbar">
          {currentTab === 'overview' && <OverviewTabV2 persona={activePersona} onNavigate={handleNavigate} onNavigatePage={setCurrentPage} />}
          {currentTab === 'health' && <HealthTab persona={activePersona} initialSubTab={activeHealthSubTab} onSubTabChange={setActiveHealthSubTab} onNavigatePage={setCurrentPage} onNavigateSelfTest={(key) => { setSelfTestKey(key); setCurrentPage('self-test'); }} />}
          {currentTab === 'guarantee' && <GuaranteeTabV2 persona={activePersona} onNavigatePage={setCurrentPage} onNavigateHealth={handleNavigate} />}
          {currentTab === 'archive' && <ArchiveTab persona={activePersona} onNavigatePage={setCurrentPage} />}
          {currentTab === 'mine' && <MineTab persona={activePersona} onSwitchPersona={setActivePersona} onNavigatePage={setCurrentPage} onNavigatePolicyDetail={(code) => { setActivePolicyCode(code); setCurrentPage('policy-detail'); }} />}
        </main>

        <TabBar activeTab={currentTab} onTabChange={setCurrentTab} />
      </>
    );
  };

  return (
    <div className="min-h-screen w-full flex justify-center bg-gray-100">
      <div className="w-full max-w-md h-[100dvh] bg-gray-50 shadow-2xl overflow-hidden flex flex-col relative font-sans will-change-transform">
        {/* API connection status badge */}
        {apiConnected !== null && (
          <div className={`absolute top-1 right-2 z-50 text-[10px] px-2 py-0.5 rounded-full font-medium opacity-80 ${
            apiConnected ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
          }`}>
            {apiConnected ? '● API 已连接' : '○ 演示模式'}
          </div>
        )}
        {currentDataLevel() && (
          <div className="absolute top-8 right-2 z-50">
            <DataLevelBadge level={currentDataLevel() as DataLevel} />
          </div>
        )}
        {renderContent()}
      </div>
    </div>
  );
};

export default App;
