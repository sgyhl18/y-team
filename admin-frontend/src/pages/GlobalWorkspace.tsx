import React from 'react';
import { Globe, AlertTriangle, Users, CheckSquare, DollarSign, ArrowRight } from 'lucide-react';

const PROJECTS = [
  { id: 'p1', name: '上海杨浦', year: '2025', contracted: 3842, completionRate: 83, budgetExecution: 80, alerts: 3, status: 'ACTIVE' as const },
  { id: 'p2', name: '上海浦东', year: '2025', contracted: 5120, completionRate: 78, budgetExecution: 72, alerts: 7, status: 'ACTIVE' as const },
  { id: 'p3', name: '苏州工业园', year: '2024', contracted: 2890, completionRate: 91, budgetExecution: 88, alerts: 1, status: 'ACTIVE' as const },
];

const GlobalWorkspace: React.FC = () => {
  const totalContracted = PROJECTS.reduce((s, p) => s + p.contracted, 0);
  const avgCompletion = Math.round(PROJECTS.reduce((s, p) => s + p.completionRate, 0) / PROJECTS.length);
  const totalAlerts = PROJECTS.reduce((s, p) => s + p.alerts, 0);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center">
          <Globe className="w-5 h-5 text-blue-600" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-900">跨项目工作台</h1>
          <p className="text-sm text-gray-500">全局视角 · 多项目汇总</p>
        </div>
      </div>

      {/* Project Cards Grid */}
      <div className="grid grid-cols-3 gap-5">
        {PROJECTS.map((project) => (
          <div key={project.id} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 flex flex-col gap-4">
            {/* Card Header */}
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-base font-bold text-gray-900">{project.name}</h2>
                <span className="text-xs text-gray-400">HGI · {project.year}</span>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full" />
                运行中
              </span>
            </div>

            {/* Metrics */}
            <div className="grid grid-cols-3 gap-2 text-center">
              <div>
                <div className="flex items-center justify-center gap-1 text-xs text-gray-400 mb-1">
                  <Users className="w-3 h-3" />签约人数
                </div>
                <div className="text-sm font-bold text-gray-800">{project.contracted.toLocaleString()}人</div>
              </div>
              <div>
                <div className="flex items-center justify-center gap-1 text-xs text-gray-400 mb-1">
                  <CheckSquare className="w-3 h-3" />工单完成率
                </div>
                <div className="text-sm font-bold text-gray-800">{project.completionRate}%</div>
              </div>
              <div>
                <div className="flex items-center justify-center gap-1 text-xs text-gray-400 mb-1">
                  <DollarSign className="w-3 h-3" />预算执行
                </div>
                <div className="text-sm font-bold text-gray-800">{project.budgetExecution}%</div>
              </div>
            </div>

            {/* Alert */}
            {project.alerts > 0 && (
              <div className="flex items-center gap-1.5 bg-amber-50 text-amber-700 text-xs px-3 py-1.5 rounded-xl">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>{project.alerts}个预警待处理</span>
              </div>
            )}

            {/* Action Button */}
            <button className="w-full flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium py-2 rounded-xl transition-colors">
              进入项目工作区
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Global Summary Bar */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">全局汇总</p>
        <div className="grid grid-cols-4 gap-4">
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-900">{PROJECTS.length}</div>
            <div className="text-xs text-gray-500 mt-0.5">项目总数</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-900">{totalContracted.toLocaleString()}</div>
            <div className="text-xs text-gray-500 mt-0.5">总签约人数</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-gray-900">{avgCompletion}%</div>
            <div className="text-xs text-gray-500 mt-0.5">平均完成率</div>
          </div>
          <div className="text-center">
            <div className={`text-2xl font-bold ${totalAlerts > 0 ? 'text-red-500' : 'text-gray-900'}`}>{totalAlerts}</div>
            <div className="text-xs text-gray-500 mt-0.5">总预警数</div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GlobalWorkspace;
