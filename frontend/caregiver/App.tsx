import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { PageId, NavTab } from './types';
import { ActionExecution, caregiverLogin, getVisitDetail, getVisitExecutions, VisitRecord } from './api';
import { Heart, AlertCircle } from 'lucide-react';
import PhoneFrame from './components/PhoneFrame';

import TodayTab from './pages/P01_TodayTab';
import OrderList from './pages/P02_OrderList';
import OrderDetail from './pages/P03_OrderDetail';
import CheckIn from './pages/P04_CheckIn';
import ClientVerify from './pages/P05_ClientVerify';
import ServiceControl from './pages/P06_ServiceControl';
import ServiceItemLife from './pages/P07_ServiceItemLife';
import ServiceItemClinical from './pages/P08_ServiceItemClinical';
import ServiceItemBP from './pages/P08b_ServiceItemBP';
import ServiceItemRehab from './pages/P08c_ServiceItemRehab';
import CheckOut from './pages/P09_CheckOut';
import OrderComplete from './pages/P10_OrderComplete';
import IncidentReport from './pages/P11_IncidentReport';
import ClientList from './pages/P12_ClientList';
import ClientProfile from './pages/P13_ClientProfile';
import MeHome from './pages/P14_MeHome';
import Performance from './pages/P15_Performance';

const App: React.FC = () => {
  const [currentPage, setCurrentPage] = useState<PageId>(PageId.TODAY);
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
  const [visitDetail, setVisitDetail] = useState<VisitRecord | null>(null);
  const [visitExecutions, setVisitExecutions] = useState<ActionExecution[]>([]);
  const [loadedVisitOrderId, setLoadedVisitOrderId] = useState<number | null>(null);

  // Login state
  const [loggedIn, setLoggedIn] = useState<boolean>(false);
  const [phone, setPhone] = useState('13600136000');
  const [password, setPassword] = useState('care123');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);
  const [caregiverRole, setCaregiverRole] = useState<'护理员' | '药师' | '康复治疗师'>('护理员');

  // API connection indicator
  const [apiConnected, setApiConnected] = useState<boolean | null>(null);

  // Auto-connect attempt on mount — only auto-login if API is reachable
  useEffect(() => {
    caregiverLogin('13600136000', 'care123')
      .then(() => {
        setApiConnected(true);
        setLoggedIn(true);
        localStorage.setItem('gryby_caregiver_role', '护理员');
      })
      .catch(() => {
        // Demo mode: show login form so user can select role
        setApiConnected(false);
      });
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    setLoginError('');
    try {
      await caregiverLogin(phone, password);
      setApiConnected(true);
    } catch {
      // Demo mode: accept any credentials
      setApiConnected(false);
    } finally {
      setLoggedIn(true);
      localStorage.setItem('gryby_caregiver_role', caregiverRole);
      setLoggingIn(false);
    }
  };

  const navigateTo = (
    page: PageId,
    params?: { orderId?: number; clientId?: string; itemId?: number }
  ) => {
    if (params?.orderId !== undefined) setSelectedOrderId(params.orderId);
    if (params?.clientId !== undefined) setSelectedClientId(params.clientId);
    if (params?.itemId !== undefined) setSelectedItemId(params.itemId);
    setCurrentPage(page);
  };

  const loadVisitData = useCallback(async (orderId: number) => {
    try {
      const [detail, executions] = await Promise.all([
        getVisitDetail(orderId),
        getVisitExecutions(orderId),
      ]);
      setVisitDetail(detail);
      setVisitExecutions(executions);
      setLoadedVisitOrderId(orderId);
    } catch {
      setVisitDetail(null);
      setVisitExecutions([]);
      setLoadedVisitOrderId(orderId);
    }
  }, []);

  const refreshExecutions = useCallback(async () => {
    if (!selectedOrderId) return;
    try {
      setVisitExecutions(await getVisitExecutions(selectedOrderId));
    } catch {
      setVisitExecutions([]);
    }
  }, [selectedOrderId]);

  useEffect(() => {
    const serviceFlowPages = new Set<PageId>([
      PageId.SERVICE,
      PageId.SERVICE_CONTROL,
      PageId.SERVICE_ITEM_LIFE,
      PageId.SERVICE_ITEM_CLINICAL,
      PageId.SERVICE_ITEM_BP,
      PageId.SERVICE_ITEM_REHAB,
      PageId.CHECK_OUT,
      PageId.ORDER_COMPLETE,
    ]);
    if (!selectedOrderId || !serviceFlowPages.has(currentPage)) return;
    if (loadedVisitOrderId === selectedOrderId) return;
    void loadVisitData(selectedOrderId);
  }, [currentPage, selectedOrderId, loadedVisitOrderId, loadVisitData]);

  const renderPage = () => {
    switch (currentPage) {
      case PageId.TODAY:
        return <TodayTab onNavigate={navigateTo} />;
      case PageId.ORDER_LIST:
        return <OrderList onNavigate={navigateTo} />;
      case PageId.ORDER_DETAIL:
        return <OrderDetail onNavigate={navigateTo} orderId={selectedOrderId} />;
      case PageId.CHECK_IN:
        return <CheckIn onNavigate={navigateTo} orderId={selectedOrderId} />;
      case PageId.CLIENT_VERIFY:
        return <ClientVerify onNavigate={navigateTo} orderId={selectedOrderId} />;
      case PageId.TRANSFER_REQUEST:
        return <OrderDetail onNavigate={navigateTo} orderId={selectedOrderId} />;
      case PageId.SERVICE:
        return <ServiceControl onNavigate={navigateTo} orderId={selectedOrderId} visitDetail={visitDetail} visitExecutions={visitExecutions} refreshExecutions={refreshExecutions} />;
      case PageId.SERVICE_CONTROL:
        return <ServiceControl onNavigate={navigateTo} orderId={selectedOrderId} visitDetail={visitDetail} visitExecutions={visitExecutions} refreshExecutions={refreshExecutions} />;
      case PageId.SERVICE_ITEM_LIFE:
        return <ServiceItemLife onNavigate={navigateTo} orderId={selectedOrderId} itemId={selectedItemId} visitDetail={visitDetail} visitExecutions={visitExecutions} refreshExecutions={refreshExecutions} />;
      case PageId.SERVICE_ITEM_CLINICAL:
        return <ServiceItemClinical onNavigate={navigateTo} orderId={selectedOrderId} itemId={selectedItemId} visitDetail={visitDetail} visitExecutions={visitExecutions} refreshExecutions={refreshExecutions} />;
      case PageId.SERVICE_ITEM_BP:
        return <ServiceItemBP onNavigate={navigateTo} orderId={selectedOrderId} itemId={selectedItemId} visitDetail={visitDetail} visitExecutions={visitExecutions} refreshExecutions={refreshExecutions} />;
      case PageId.SERVICE_ITEM_REHAB:
        return <ServiceItemRehab onNavigate={navigateTo} orderId={selectedOrderId} itemId={selectedItemId} visitDetail={visitDetail} visitExecutions={visitExecutions} refreshExecutions={refreshExecutions} />;
      case PageId.CHECK_OUT:
        return <CheckOut onNavigate={navigateTo} orderId={selectedOrderId} visitDetail={visitDetail} visitExecutions={visitExecutions} />;
      case PageId.ORDER_COMPLETE:
        return <OrderComplete onNavigate={navigateTo} orderId={selectedOrderId} visitDetail={visitDetail} visitExecutions={visitExecutions} />;
      case PageId.INCIDENT_REPORT:
        return <IncidentReport onNavigate={navigateTo} orderId={selectedOrderId} />;
      case PageId.ADD_SERVICE:
        return <OrderList onNavigate={navigateTo} />;
      case PageId.CLIENT_LIST:
        return <ClientList onNavigate={navigateTo} />;
      case PageId.CLIENT_PROFILE:
        return <ClientProfile onNavigate={navigateTo} clientId={selectedClientId} />;
      case PageId.ME_HOME:
        return <MeHome onNavigate={navigateTo} />;
      case PageId.PERFORMANCE:
        return <Performance onNavigate={navigateTo} />;
      case PageId.CERT_CENTER:
        return <MeHome onNavigate={navigateTo} />;
      default:
        return <TodayTab onNavigate={navigateTo} />;
    }
  };

  const activeTab = useMemo<NavTab>(() => {
    const pageToTab: Partial<Record<PageId, NavTab>> = {
      [PageId.TODAY]:              '今日',
      [PageId.INCIDENT_REPORT]:    '今日',
      [PageId.ORDER_LIST]:         '订单',
      [PageId.ORDER_DETAIL]:       '订单',
      [PageId.CHECK_IN]:           '订单',
      [PageId.CLIENT_VERIFY]:      '订单',
      [PageId.TRANSFER_REQUEST]:   '订单',
      [PageId.ADD_SERVICE]:        '订单',
      [PageId.SERVICE]:            '服务',
      [PageId.SERVICE_CONTROL]:    '服务',
      [PageId.SERVICE_ITEM_LIFE]:  '服务',
      [PageId.SERVICE_ITEM_CLINICAL]: '服务',
      [PageId.SERVICE_ITEM_BP]: '服务',
      [PageId.SERVICE_ITEM_REHAB]: '服务',
      [PageId.CHECK_OUT]:          '服务',
      [PageId.ORDER_COMPLETE]:     '服务',
      [PageId.CLIENT_LIST]:        '客户',
      [PageId.CLIENT_PROFILE]:     '客户',
      [PageId.ME_HOME]:            '我的',
      [PageId.PERFORMANCE]:        '我的',
      [PageId.CERT_CENTER]:        '我的',
    };
    return pageToTab[currentPage] || '今日';
  }, [currentPage]);

  const backMap: Partial<Record<PageId, PageId>> = {
    [PageId.ORDER_DETAIL]:         PageId.ORDER_LIST,
    [PageId.CHECK_IN]:             PageId.ORDER_DETAIL,
    [PageId.CLIENT_VERIFY]:        PageId.CHECK_IN,
    [PageId.TRANSFER_REQUEST]:     PageId.ORDER_DETAIL,
    [PageId.SERVICE_CONTROL]:      PageId.ORDER_DETAIL,
    [PageId.SERVICE_ITEM_LIFE]:    PageId.SERVICE_CONTROL,
    [PageId.SERVICE_ITEM_CLINICAL]:PageId.SERVICE_CONTROL,
    [PageId.SERVICE_ITEM_BP]:      PageId.SERVICE_CONTROL,
    [PageId.SERVICE_ITEM_REHAB]:   PageId.SERVICE_CONTROL,
    [PageId.CHECK_OUT]:            PageId.SERVICE_CONTROL,
    [PageId.ORDER_COMPLETE]:       PageId.TODAY,
    [PageId.INCIDENT_REPORT]:      PageId.TODAY,
    [PageId.ADD_SERVICE]:          PageId.ORDER_LIST,
    [PageId.CLIENT_PROFILE]:       PageId.CLIENT_LIST,
    [PageId.PERFORMANCE]:          PageId.ME_HOME,
    [PageId.CERT_CENTER]:          PageId.ME_HOME,
  };

  // Show login form while auto-login attempt is still in progress (null state)
  // Once resolved (success or demo-mode failure), loggedIn will be true
  if (!loggedIn && apiConnected === null) {
    // Still attempting auto-login — show a minimal loading indicator
    return (
      <div className="min-h-screen flex items-center justify-center bg-emerald-50">
        <div className="text-emerald-600 text-sm font-medium">正在连接...</div>
      </div>
    );
  }

  if (!loggedIn) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-emerald-50">
        <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 bg-emerald-600 rounded-xl flex items-center justify-center">
              <Heart className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="font-black text-gray-900 text-lg">照护师服务端</h1>
              <p className="text-xs text-gray-400">HGI Health — Caregiver Portal</p>
            </div>
          </div>
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-600 mb-1">手机号</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-600 mb-1">密码</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
              />
            </div>
            {/* 角色选择 */}
            <div className="">
              <label className="block text-xs font-bold text-gray-600 mb-1">我的角色</label>
              <div className="grid grid-cols-3 gap-2">
                {(['护理员', '药师', '康复治疗师'] as const).map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => setCaregiverRole(role)}
                    className={`py-2.5 rounded-xl text-sm font-bold border transition-colors ${
                      caregiverRole === role
                        ? 'bg-emerald-50 border-emerald-400 text-emerald-700'
                        : 'bg-white border-slate-200 text-slate-500'
                    }`}
                  >
                    {role}
                  </button>
                ))}
              </div>
            </div>
            {loginError && (
              <div className="flex items-center gap-2 text-red-600 text-xs bg-red-50 rounded-lg px-3 py-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {loginError}
              </div>
            )}
            <button
              type="submit"
              disabled={loggingIn}
              className="w-full py-3 bg-emerald-600 text-white rounded-xl font-bold text-sm hover:bg-emerald-700 disabled:opacity-60 transition-colors"
            >
              {loggingIn ? '登录中...' : '登录'}
            </button>
          </form>
          <p className="text-center text-xs text-gray-400 mt-4">
            演示账号：13600136000 / care123
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-white flex justify-center relative">
      {apiConnected !== null && (
        <div
          className={`fixed top-2 right-4 z-[999] text-[10px] px-2 py-0.5 rounded-full font-bold opacity-80 ${
            apiConnected
              ? 'bg-green-100 text-green-700'
              : 'bg-gray-100 text-gray-500'
          }`}
        >
          {apiConnected ? '● API 已连接' : '○ 演示模式'}
        </div>
      )}
      <PhoneFrame
        currentPage={currentPage}
        activeTab={activeTab}
        onAvatarClick={() => navigateTo(PageId.ME_HOME)}
        onTabChange={(tab) => {
          const tabMap: Record<NavTab, PageId> = {
            '今日': PageId.TODAY,
            '订单': PageId.ORDER_LIST,
            '服务': selectedOrderId ? PageId.SERVICE : PageId.ORDER_LIST,
            '客户': PageId.CLIENT_LIST,
            '我的': PageId.ME_HOME,
          };
          navigateTo(tabMap[tab]);
        }}
        onBack={() => {
          const prevPage = backMap[currentPage];
          if (prevPage) navigateTo(prevPage);
        }}
      >
        {renderPage()}
      </PhoneFrame>
    </div>
  );
};

export default App;
