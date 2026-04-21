import { useState } from 'react';
import {
  WC_WORKERS, WC_APPLICATIONS, WC_RISK_EVENTS, WC_CASE_CLOSURES,
  WC_CASE_MANAGER, WC_SERVICE_PACKAGES,
  type WcStage,
} from '../../wc-api';
import WcPipelineChart from './WcPipelineChart';
import WcTodoCenter from './WcTodoCenter';
import WcMyWorkers from './WcMyWorkers';
import WcRiskEventsPanel from './WcRiskEventsPanel';
import WcAiConsultPanel from './WcAiConsultPanel';
import WcStatsPanel from './WcStatsPanel';

type CmTab = 'todo' | 'workers' | 'risk' | 'ai' | 'stats';

const TAB_CONFIG: { key: CmTab; label: string; icon: string }[] = [
  { key: 'todo',    label: '待办中心',  icon: '⚡' },
  { key: 'workers', label: '我的职工',  icon: '👥' },
  { key: 'risk',    label: '风险事件',  icon: '⚠️' },
  { key: 'ai',      label: 'AI 咨询',  icon: '💬' },
  { key: 'stats',   label: '统计概览',  icon: '📊' },
];

interface WcCaseManagerPageProps {
  onNavigateToWorkerDetail?: (workerKey: string) => void;
}

export default function WcCaseManagerPage({ onNavigateToWorkerDetail }: WcCaseManagerPageProps) {
  const [activeTab, setActiveTab] = useState<CmTab>('todo');
  const [stageFilter, setStageFilter] = useState<WcStage | undefined>();

  const cm = WC_CASE_MANAGER;
  const todayTodoCount = WC_RISK_EVENTS.filter(e => e.status === '待处置').length
    + WC_APPLICATIONS.filter(a => a.status === '待受理').length
    + WC_SERVICE_PACKAGES.filter(p => p.status === '待激活').length;

  const activeRiskCount = WC_RISK_EVENTS.filter(e => e.status !== '已闭环').length;
  const executionRate = (() => {
    const pkgs = WC_SERVICE_PACKAGES.filter(p => p.status === '执行中');
    if (pkgs.length === 0) return 0;
    const total = pkgs.reduce((sum, p) => sum + p.items.reduce((s, i) => s + i.plannedTotal, 0), 0);
    const done = pkgs.reduce((sum, p) => sum + p.items.reduce((s, i) => s + i.completedCount, 0), 0);
    return total > 0 ? Math.round((done / total) * 100) : 0;
  })();

  const handleWorkerClick = (workerKey: string) => {
    if (onNavigateToWorkerDetail) {
      onNavigateToWorkerDetail(workerKey);
    }
  };

  const handleStageClick = (stage: WcStage) => {
    setStageFilter(stage);
    setActiveTab('workers');
  };

  const handleAlertClick = (stage: WcStage, _alertType: string) => {
    // 点击预警数字 → 切到职工列表并筛选该阶段
    setStageFilter(stage);
    setActiveTab('workers');
  };

  return (
    <div className="space-y-4">
      {/* ── 顶部信息栏 ── */}
      <div className="bg-gradient-to-r from-violet-600 to-purple-700 rounded-xl p-5 text-white">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold">个案经理工作台</h1>
            <p className="text-violet-200 text-sm mt-1">{cm.name} · 管理职工 {WC_WORKERS.length} 人</p>
          </div>
          <div className="flex gap-6 text-center">
            <div>
              <div className="text-2xl font-bold">{todayTodoCount}</div>
              <div className="text-xs text-violet-200">今日待办</div>
            </div>
            <div>
              <div className="text-2xl font-bold">{activeRiskCount}</div>
              <div className="text-xs text-violet-200">活跃风险</div>
            </div>
            <div>
              <div className="text-2xl font-bold">{executionRate}%</div>
              <div className="text-xs text-violet-200">服务包执行率</div>
            </div>
          </div>
        </div>
      </div>

      {/* ── 区域A：流水线图 ── */}
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-gray-700">全流程流水线</h2>
          {stageFilter && (
            <button
              onClick={() => { setStageFilter(undefined); setActiveTab('workers'); }}
              className="text-xs text-violet-600 hover:underline"
            >
              清除筛选
            </button>
          )}
        </div>
        <WcPipelineChart
          workers={WC_WORKERS}
          applications={WC_APPLICATIONS}
          riskEvents={WC_RISK_EVENTS}
          closures={WC_CASE_CLOSURES}
          onStageClick={handleStageClick}
          onAlertClick={handleAlertClick}
        />
      </div>

      {/* ── Tab 切换区 ── */}
      <div className="bg-white rounded-xl border border-gray-200">
        {/* Tab 头 */}
        <div className="flex border-b border-gray-200 px-4">
          {TAB_CONFIG.map(tab => (
            <button
              key={tab.key}
              onClick={() => { setActiveTab(tab.key); if (tab.key !== 'workers') setStageFilter(undefined); }}
              className={`px-4 py-3 text-sm font-medium border-b-2 transition-colors ${
                activeTab === tab.key
                  ? 'border-violet-600 text-violet-700'
                  : 'border-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              <span className="mr-1.5">{tab.icon}</span>
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab 内容 */}
        <div className="p-4">
          {activeTab === 'todo' && (
            <WcTodoCenter onWorkerClick={handleWorkerClick} />
          )}
          {activeTab === 'workers' && (
            <WcMyWorkers stageFilter={stageFilter} onWorkerClick={handleWorkerClick} />
          )}
          {activeTab === 'risk' && (
            <WcRiskEventsPanel onWorkerClick={handleWorkerClick} />
          )}
          {activeTab === 'ai' && (
            <WcAiConsultPanel />
          )}
          {activeTab === 'stats' && (
            <WcStatsPanel />
          )}
        </div>
      </div>
    </div>
  );
}
