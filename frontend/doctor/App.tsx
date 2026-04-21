
import React, { useState, useMemo, useEffect } from 'react';
import { PageId, NavTab, Resident, Task } from './types';
import { ApiTask, DoctorResident, doctorLogin, dueDateToTime, getDoctorResidents, getDoctorTasks, mapTaskStatus } from './api';
import PhoneFrame from './components/PhoneFrame';
import ResidentInfoBar from './components/ResidentInfoBar';

import Workbench from './pages/P1_Workbench';
import TaskCenter from './pages/P2_TaskCenter';
import TaskDetail from './pages/P3_TaskDetail';
import TaskRedProcess from './pages/P4_TaskRedProcess';
import ResidentList from './pages/P5_ResidentList';
import ResidentProfile from './pages/P6_ResidentProfile';
import MessageList from './pages/P7_MessageList';
import MeHome from './pages/P8_MeHome';
import PerformanceStats from './pages/P9_PerformanceStats';
import ChatWindow from './pages/P10_ChatWindow';
import IndicatorTrends from './pages/P11_IndicatorTrends';
import ResidentCosts from './pages/P12_ResidentCosts';
import ResidentMeds from './pages/P13_ResidentMeds';
import BatchBlue from './pages/P14_BatchBlue';
import TaskTracking from './pages/P15_TaskTracking';
import TaskYellowProcess from './pages/P16_TaskYellowProcess';
import SettlementDetail from './pages/P17_SettlementDetail';
import LabReports from './pages/P18_LabReports';
import FollowupCreate from './pages/P19_FollowupCreate';
import ReferralCreate from './pages/P20_ReferralCreate';
import ResidentNotifyPreview from './pages/P21_ResidentNotifyPreview';
import TeamPanel from './pages/P22_TeamPanel';
import TeamCard from './pages/P23_TeamCard';
import CareGapList from './pages/P24_CareGapList';
import WorkflowManagement from './pages/P25_WorkflowManagement';
import LtcAssessment from './pages/P_LtcAssessment';

function mapResident(r: DoctorResident): Resident {
  return {
    id: r.personaKey,
    name: r.name,
    gender: r.gender,
    age: r.age,
    signStatus: '已签约',
    tags: r.tags,
    riskLevel: r.riskColor,
    latestMetrics: {
      ...(r.latestBp ? { bp: r.latestBp } : {}),
      ...(r.latestBg ? { bg: r.latestBg } : {}),
      date: r.lastFollowupDate ?? '—',
    },
    annualCost: {
      total: r.annualCost ?? 0,
      selfPaid: 0,
    },
  };
}

function mapApiTask(t: ApiTask): Task {
  return {
    id: String(t.id),
    residentId: t.patientKey,
    residentName: t.patientName ?? t.patientKey,
    taskNo: t.taskNo ?? ('T' + String(t.id).padStart(3, '0')),
    type: (t.taskType as Task['type']) ?? '黄',
    title: t.templateName ?? `${t.diseaseName}随访`,
    reason: t.reason ?? t.diseaseName,
    deadline: dueDateToTime(t.dueDate),
    status: mapTaskStatus(t.status) as Task['status'],
    triggerSource: t.triggerSource ?? '定期计划',
    createdAt: t.createdAt,
    isGapTask: t.isGapTask,
    gapInstanceId: t.gapInstanceId ?? null,
  };
}

const App: React.FC = () => {
  const [currentPage, setCurrentPage] = useState<PageId>(PageId.WORKBENCH);
  const [selectedResidentId, setSelectedResidentId] = useState<string | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [selectedRecordId, setSelectedRecordId] = useState<number | null>(null);
  const [referralMode, setReferralMode] = useState<string>('referral');
  const [referralOrigin, setReferralOrigin] = useState<PageId | null>(null);
  const [taskDetailOrigin, setTaskDetailOrigin] = useState<PageId | null>(null);
  const [pageOrigins, setPageOrigins] = useState<Partial<Record<PageId, PageId>>>({});
  const [taskCenterFilter, setTaskCenterFilter] = useState<{ residentId: string; name: string } | null>(null);
  const [apiConnected, setApiConnected] = useState<boolean | null>(null);
  const [residents, setResidents] = useState<Resident[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);

  useEffect(() => {
    doctorLogin().then(async connected => {
      setApiConnected(connected);
      if (!connected) return;
      try {
        const [residentData, taskData] = await Promise.all([
          getDoctorResidents(),
          getDoctorTasks(),
        ]);
        setResidents(residentData.map(mapResident));
        setTasks(taskData.map(mapApiTask));
      } catch {
        setResidents([]);
        setTasks([]);
      }
    });
  }, []);

  useEffect(() => {
    // Read incident reports from caregiver app
    const raw = localStorage.getItem('gryby_pending_incidents');
    if (raw) {
      try {
        const incidents = JSON.parse(raw);
        if (Array.isArray(incidents) && incidents.length > 0) {
          const newTasks: Task[] = incidents.map((inc, index) => ({
            id: inc.id,
            residentId: 'r1',
            taskNo: `INC-${Date.now()}-${index}`,
            type: '红' as const,
            title: `[异常上报] ${inc.clientName} - ${inc.symptom}`,
            reason: `照护师 ${inc.reportedBy} 上报：${inc.symptom}（${inc.severity === 'urgent' ? '危急' : '警告'}）`,
            deadline: '1小时内',
            status: '待处理' as const,
            triggerSource: 'INCIDENT_REPORT',
            createdAt: inc.timestamp,
          }));
          setTasks((prev) => [...newTasks, ...prev]);
          localStorage.removeItem('gryby_pending_incidents'); // clear after reading
        }
      } catch {
        // malformed data, ignore
      }
    }

    // Read LTC assessment task dispatched from admin
    const ltcRaw = localStorage.getItem('gryby_ltc_assessment_task');
    if (ltcRaw) {
      try {
        const ltcTask = JSON.parse(ltcRaw);
        const newLtcTask: Task = {
          id: ltcTask.id,
          residentId: 'r1',
          taskNo: `LTC-${Date.now()}`,
          type: '黄' as const,
          title: `[长护评估] ${ltcTask.applicantName}`,
          reason: `管理端派单，失能描述：${ltcTask.mainDisability}`,
          deadline: '3个工作日内',
          status: '待处理' as const,
          triggerSource: 'LTC_ASSESSMENT',
          createdAt: ltcTask.dispatchedAt,
        };
        setTasks(prev => {
          const exists = prev.some(t => t.id === ltcTask.id);
          return exists ? prev : [newLtcTask, ...prev];
        });
      } catch {
        // malformed data, ignore
      }
      // Do NOT remove the key — assessment page needs it
    }

    // 读取慢病随访工单（管理端 MedChronicPage 生成随访工单时写入）
    const fuRaw = localStorage.getItem('gryby_followup_task');
    if (fuRaw) {
      try {
        const ft = JSON.parse(fuRaw);
        const newFollowupTask: Task = {
          id: ft.id,
          residentId: ft.residentId === 'RM001' ? 'li_mother' : ft.residentId,
          residentName: ft.residentName,          // ← 保留真实姓名供 TaskCenter 列表显示
          taskNo: `FU-${ft.id.slice(-6)}`,
          type: '黄' as const,
          title: `[慢病随访] ${ft.residentName} — ${ft.chronicTags?.join('+') ?? '慢病'}季度随访`,
          reason: `HbA1c ${ft.lastHba1c}%（未达标），${ft.gapOverdueCount}个Care Gap逾期，需电话随访评估`,
          deadline: '48小时内',
          status: '待处理' as const,
          triggerSource: 'CAREGAP_FOLLOWUP',
          createdAt: ft.createdAt,
        };
        setTasks(prev => {
          if (prev.some(t => t.id === ft.id)) return prev;
          return [newFollowupTask, ...prev];
        });
      } catch {
        // malformed data, ignore
      }
    }
  }, []);

  const currentResident = useMemo(() => 
    residents.find(r => r.id === selectedResidentId) || null
  , [selectedResidentId, residents]);

  // 导航处理
  const navigateTo = (page: PageId, params?: any) => {
    if (params?.residentId) setSelectedResidentId(params.residentId);
    if (params?.taskId) {
      setSelectedTaskId(params.taskId);
      const task = tasks.find(t => t.id === params.taskId);
      if (task) {
        setSelectedResidentId(task.residentId);
        // LTC assessment tasks go directly to assessment page
        if (page === PageId.TASK_DETAIL && task.triggerSource === 'LTC_ASSESSMENT') {
          setCurrentPage(PageId.LTC_ASSESSMENT);
          return;
        }
        // 慢病随访任务 → 直接进入随访创建页
        if (page === PageId.TASK_DETAIL && task.triggerSource === 'CAREGAP_FOLLOWUP') {
          setCurrentPage(PageId.FOLLOWUP_CREATE);
          return;
        }
      }
    }
    if (params?.chatId) {
      setSelectedChatId(params.chatId);
      setSelectedResidentId(params.chatId);
    }
    if (params?.recordId !== undefined) setSelectedRecordId(Number(params.recordId));
    if (params?.mode) setReferralMode(params.mode);
    if (page === PageId.REFERRAL_CREATE) setReferralOrigin(currentPage);
    if (page === PageId.TASK_DETAIL && currentPage !== PageId.TASK_RED_PROCESS && currentPage !== PageId.TASK_YELLOW_PROCESS) {
      setTaskDetailOrigin(currentPage);
    }
    if (
      page === PageId.FOLLOWUP_CREATE ||
      page === PageId.TASK_TRACKING ||
      page === PageId.TEAM_PANEL ||
      page === PageId.BATCH_BLUE
    ) {
      setPageOrigins((prev) => ({ ...prev, [page]: currentPage }));
    }
    if (page === PageId.TASK_CENTER) {
      setTaskCenterFilter(params?.residentFilter ?? null);
    }
    setCurrentPage(page);
  };

  const renderPage = () => {
    switch (currentPage) {
      case PageId.WORKBENCH: return <Workbench onNavigate={navigateTo} />;
      case PageId.BATCH_BLUE: return <BatchBlue onNavigate={navigateTo} />;
      case PageId.TASK_CENTER: return <TaskCenter onNavigate={navigateTo} tasks={tasks} residentFilter={taskCenterFilter} onClearFilter={() => setTaskCenterFilter(null)} />;
      case PageId.CARE_GAP_LIST: return <CareGapList onNavigate={navigateTo} />;
      case PageId.TASK_DETAIL: return <TaskDetail taskId={selectedTaskId} onNavigate={navigateTo} />;
      case PageId.TASK_RED_PROCESS: return <TaskRedProcess taskId={selectedTaskId} onNavigate={navigateTo} />;
      case PageId.TASK_YELLOW_PROCESS: return <TaskYellowProcess taskId={selectedTaskId} onNavigate={navigateTo} />;
      case PageId.RESIDENT_LIST: return <ResidentList onNavigate={navigateTo} />;
      case PageId.RESIDENT_PROFILE: return <ResidentProfile residentId={selectedResidentId} onNavigate={navigateTo} />;
      case PageId.RESIDENT_TRENDS: return <IndicatorTrends residentId={selectedResidentId} onNavigate={navigateTo} />;
      case PageId.RESIDENT_COSTS: return <ResidentCosts residentId={selectedResidentId} onNavigate={navigateTo} />;
      case PageId.RESIDENT_MEDS: return <ResidentMeds residentId={selectedResidentId} onNavigate={navigateTo} />;
      case PageId.MESSAGE_LIST: return <MessageList onNavigate={navigateTo} />;
      case PageId.CHAT_WINDOW: return <ChatWindow residentId={selectedResidentId} onNavigate={navigateTo} />;
      case PageId.TASK_TRACKING: return <TaskTracking onNavigate={navigateTo} />;
      case PageId.ME_HOME: return <MeHome onNavigate={navigateTo} />;
      case PageId.PERFORMANCE_STATS: return <PerformanceStats onNavigate={navigateTo} />;
      case PageId.SETTLEMENT_DETAIL: return <SettlementDetail recordId={selectedRecordId} onNavigate={navigateTo} />;
      case PageId.LAB_REPORTS: return <LabReports residentId={selectedResidentId} onNavigate={navigateTo} />;
      case PageId.FOLLOWUP_CREATE: return <FollowupCreate residentId={selectedResidentId} onNavigate={navigateTo} />;
      case PageId.REFERRAL_CREATE: return <ReferralCreate residentId={selectedResidentId} mode={referralMode} onNavigate={navigateTo} />;
      case PageId.RESIDENT_NOTIFY_PREVIEW: return <ResidentNotifyPreview residentId={selectedResidentId} onNavigate={navigateTo} />;
      case PageId.TEAM_PANEL: return <TeamPanel onNavigate={navigateTo} />;
      case PageId.TEAM_CARD: return <TeamCard onNavigate={navigateTo} />;
      case PageId.LTC_ASSESSMENT: return <LtcAssessment onNavigate={navigateTo} />;
      case PageId.WORKFLOW_MANAGEMENT: return <WorkflowManagement onNavigate={navigateTo} />;
      default: return <Workbench onNavigate={navigateTo} />;
    }
  };

  const activeTab = useMemo(() => {
    const pageToTab: Partial<Record<PageId, NavTab>> = {
      [PageId.WORKBENCH]: '工作台',
      [PageId.BATCH_BLUE]: '工作台',
      [PageId.TASK_CENTER]: '工作台', // Sub-page of Workbench
      [PageId.CARE_GAP_LIST]: '工作台',
      [PageId.TASK_DETAIL]: '工作台',
      [PageId.TASK_RED_PROCESS]: '工作台',
      [PageId.TASK_YELLOW_PROCESS]: '工作台',
      [PageId.RESIDENT_LIST]: '队列',
      [PageId.RESIDENT_PROFILE]: '队列',
      [PageId.RESIDENT_TRENDS]: '队列',
      [PageId.RESIDENT_COSTS]: '队列',
      [PageId.RESIDENT_MEDS]: '队列',
      [PageId.MESSAGE_LIST]: '消息',
      [PageId.CHAT_WINDOW]: '消息',
      [PageId.TASK_TRACKING]: '消息',
      [PageId.PERFORMANCE_STATS]: '绩效',
      [PageId.SETTLEMENT_DETAIL]: '绩效',
      [PageId.ME_HOME]: '我的',
      [PageId.LAB_REPORTS]: '队列',
      [PageId.FOLLOWUP_CREATE]: '队列',
      [PageId.REFERRAL_CREATE]: '工作台',
      [PageId.RESIDENT_NOTIFY_PREVIEW]: '工作台',
      [PageId.TEAM_PANEL]: '我的',
      [PageId.TEAM_CARD]: '我的',
      [PageId.LTC_ASSESSMENT]: '工作台',
      [PageId.WORKFLOW_MANAGEMENT]: '工作台',
    };
    return pageToTab[currentPage] || '工作台';
  }, [currentPage]);

  const showResidentBar = useMemo(() => {
    const residentContextPages = [
      PageId.TASK_DETAIL,
      PageId.TASK_RED_PROCESS,
      PageId.TASK_YELLOW_PROCESS,
      PageId.RESIDENT_PROFILE,
      PageId.RESIDENT_TRENDS,
      PageId.RESIDENT_COSTS,
      PageId.RESIDENT_MEDS,
      PageId.CHAT_WINDOW
    ];
    return residentContextPages.includes(currentPage) && currentResident !== null;
  }, [currentPage, currentResident]);

  return (
    <div className="min-h-screen w-full bg-white flex justify-center relative">
      {apiConnected !== null && (
        <div className={`fixed top-2 right-4 z-[999] text-[10px] px-2 py-0.5 rounded-full font-bold opacity-80 ${
          apiConnected ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
        }`}>
          {apiConnected ? '● API 已连接' : '○ 演示模式'}
        </div>
      )}
      <PhoneFrame
        currentPage={currentPage}
        activeTab={activeTab}
        onAvatarClick={() => navigateTo(PageId.TEAM_PANEL)}
        onTabChange={(tab) => {
          const tabMap: Record<NavTab, PageId> = {
            '工作台': PageId.WORKBENCH,
            '队列': PageId.RESIDENT_LIST,
            '消息': PageId.MESSAGE_LIST,
            '绩效': PageId.PERFORMANCE_STATS,
            '我的': PageId.ME_HOME
          };
          navigateTo(tabMap[tab]);
        }}
        onBack={() => {
          // Back logic
          const backMap: Partial<Record<PageId, PageId>> = {
            [PageId.BATCH_BLUE]: pageOrigins[PageId.BATCH_BLUE] ?? PageId.WORKBENCH,
            [PageId.TASK_CENTER]: PageId.WORKBENCH,
            [PageId.CARE_GAP_LIST]: PageId.TASK_CENTER,
            [PageId.TASK_DETAIL]: taskDetailOrigin ?? PageId.TASK_CENTER,
            [PageId.TASK_RED_PROCESS]: PageId.TASK_DETAIL,
            [PageId.TASK_YELLOW_PROCESS]: PageId.TASK_DETAIL,
            [PageId.RESIDENT_PROFILE]: PageId.RESIDENT_LIST,
            [PageId.RESIDENT_TRENDS]: PageId.RESIDENT_PROFILE,
            [PageId.RESIDENT_COSTS]: PageId.RESIDENT_PROFILE,
            [PageId.RESIDENT_MEDS]: PageId.RESIDENT_PROFILE,
            [PageId.CHAT_WINDOW]: PageId.MESSAGE_LIST,
            [PageId.TASK_TRACKING]: pageOrigins[PageId.TASK_TRACKING] ?? PageId.MESSAGE_LIST,
            [PageId.PERFORMANCE_STATS]: PageId.ME_HOME,
            [PageId.SETTLEMENT_DETAIL]: PageId.PERFORMANCE_STATS,
            [PageId.LAB_REPORTS]: PageId.RESIDENT_PROFILE,
            [PageId.FOLLOWUP_CREATE]: pageOrigins[PageId.FOLLOWUP_CREATE] ?? PageId.TASK_CENTER,
            [PageId.REFERRAL_CREATE]: referralOrigin ?? PageId.RESIDENT_PROFILE,
            [PageId.RESIDENT_NOTIFY_PREVIEW]: PageId.TASK_CENTER,
            [PageId.TEAM_PANEL]: pageOrigins[PageId.TEAM_PANEL] ?? PageId.ME_HOME,
            [PageId.TEAM_CARD]: PageId.ME_HOME,
            [PageId.LTC_ASSESSMENT]: PageId.TASK_CENTER,
          };
          const prevPage = backMap[currentPage];
          if (prevPage) navigateTo(prevPage);
        }}
      >
        {showResidentBar && (
          <ResidentInfoBar 
            resident={currentResident} 
            onNavigate={navigateTo}
            onBack={() => {
              const backMap: Partial<Record<PageId, PageId>> = {
                [PageId.TASK_DETAIL]: taskDetailOrigin ?? PageId.TASK_CENTER,
                [PageId.RESIDENT_PROFILE]: PageId.RESIDENT_LIST,
                [PageId.CHAT_WINDOW]: PageId.MESSAGE_LIST,
              };
              const prevPage = backMap[currentPage];
              if (prevPage) navigateTo(prevPage);
            }}
          />
        )}
        {renderPage()}
      </PhoneFrame>
    </div>
  );
};

export default App;
