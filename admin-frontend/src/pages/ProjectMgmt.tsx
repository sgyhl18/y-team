import React from 'react';
import { FolderOpen, Plus, Copy, Archive } from 'lucide-react';

type ProjectStatus = 'ACTIVE' | 'SUSPENDED' | 'ARCHIVED';

const PROJECTS = [
  { id: 'p1', name: '上海杨浦HGI项目', city: '上海市杨浦区', startDate: '2025-01-01', contracted: 3842, status: 'ACTIVE' as ProjectStatus, memberCount: 24 },
  { id: 'p2', name: '上海浦东HGI项目', city: '上海市浦东新区', startDate: '2025-03-01', contracted: 5120, status: 'ACTIVE' as ProjectStatus, memberCount: 38 },
  { id: 'p3', name: '苏州工业园区HGI项目', city: '江苏省苏州市工业园区', startDate: '2024-06-01', contracted: 2890, status: 'ACTIVE' as ProjectStatus, memberCount: 18 },
];

const STATUS_MAP: Record<ProjectStatus, { label: string; className: string }> = {
  ACTIVE: { label: '运行中', className: 'bg-emerald-100 text-emerald-700' },
  SUSPENDED: { label: '已暂停', className: 'bg-amber-100 text-amber-700' },
  ARCHIVED: { label: '已归档', className: 'bg-gray-100 text-gray-500' },
};

const ProjectMgmt: React.FC = () => {
  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center">
            <FolderOpen className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900">项目管理中心</h1>
            <p className="text-sm text-gray-500">管理平台所有HGI项目</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2 rounded-xl transition-colors">
            <Plus className="w-4 h-4" />
            新建项目
          </button>
          <button className="flex items-center gap-1.5 border border-gray-200 hover:bg-gray-50 text-gray-700 text-sm font-medium px-4 py-2 rounded-xl transition-colors">
            从模板创建
          </button>
        </div>
      </div>

      {/* Table Card */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">项目名称</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">城市/区域</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">启动日期</th>
              <th className="text-right text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">签约规模</th>
              <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">项目状态</th>
              <th className="text-right text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">成员数</th>
              <th className="text-right text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3">操作</th>
            </tr>
          </thead>
          <tbody>
            {PROJECTS.map((project, idx) => {
              const badge = STATUS_MAP[project.status];
              return (
                <tr key={project.id} className={`border-b border-gray-50 hover:bg-blue-50/30 transition-colors ${idx % 2 === 1 ? 'bg-gray-50/30' : ''}`}>
                  <td className="px-5 py-3.5 font-medium text-gray-900">{project.name}</td>
                  <td className="px-5 py-3.5 text-gray-600">{project.city}</td>
                  <td className="px-5 py-3.5 text-gray-600">{project.startDate}</td>
                  <td className="px-5 py-3.5 text-right font-semibold text-gray-800">{project.contracted.toLocaleString()}人</td>
                  <td className="px-5 py-3.5">
                    <span className={`inline-block text-xs font-medium px-2.5 py-0.5 rounded-full ${badge.className}`}>{badge.label}</span>
                  </td>
                  <td className="px-5 py-3.5 text-right text-gray-600">{project.memberCount}人</td>
                  <td className="px-5 py-3.5 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium px-3 py-1 rounded-lg transition-colors">
                        进入
                      </button>
                      <button className="flex items-center gap-1 border border-gray-200 hover:bg-gray-50 text-gray-600 text-xs px-2.5 py-1 rounded-lg transition-colors">
                        <Copy className="w-3 h-3" />复制
                      </button>
                      <button
                        disabled
                        title="功能开发中"
                        className="flex items-center gap-1 cursor-not-allowed bg-gray-50 text-gray-300 text-xs px-2.5 py-1 rounded-lg border border-gray-100"
                      >
                        <Archive className="w-3 h-3" />归档
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ProjectMgmt;
