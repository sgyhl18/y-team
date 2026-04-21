import React from 'react';
import { Lock, Check, X } from 'lucide-react';

const ROLES = ['超级管理员', '项目管理员', '医疗运营', '长护运营', '财务专员', '只读用户'];
const MODULES = ['项目概览', '参保人档案', '医疗服务', '长护业务', '商业健康险', '财务结算', '数据报表', '规则配置', '平台配置'];
const PERMS: Record<string, Record<string, boolean>> = {
  '超级管理员': { '项目概览': true, '参保人档案': true, '医疗服务': true, '长护业务': true, '商业健康险': true, '财务结算': true, '数据报表': true, '规则配置': true, '平台配置': true },
  '项目管理员': { '项目概览': true, '参保人档案': true, '医疗服务': true, '长护业务': true, '商业健康险': true, '财务结算': true, '数据报表': true, '规则配置': true, '平台配置': false },
  '医疗运营':   { '项目概览': true, '参保人档案': true, '医疗服务': true, '长护业务': false, '商业健康险': false, '财务结算': false, '数据报表': true, '规则配置': false, '平台配置': false },
  '长护运营':   { '项目概览': true, '参保人档案': true, '医疗服务': false, '长护业务': true, '商业健康险': false, '财务结算': false, '数据报表': true, '规则配置': false, '平台配置': false },
  '财务专员':   { '项目概览': true, '参保人档案': false, '医疗服务': false, '长护业务': false, '商业健康险': false, '财务结算': true, '数据报表': true, '规则配置': false, '平台配置': false },
  '只读用户':   { '项目概览': true, '参保人档案': false, '医疗服务': false, '长护业务': false, '商业健康险': false, '财务结算': false, '数据报表': true, '规则配置': false, '平台配置': false },
};

const USER_COUNTS: Record<string, number> = {
  '超级管理员': 2,
  '项目管理员': 8,
  '医疗运营': 32,
  '长护运营': 18,
  '财务专员': 6,
  '只读用户': 15,
};

const PlatformRoles: React.FC = () => {
  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center">
          <Lock className="w-5 h-5 text-blue-600" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-gray-900">角色与权限</h1>
          <p className="text-sm text-gray-500">平台角色定义 · 模块访问权限矩阵</p>
        </div>
      </div>

      {/* Permission Matrix */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="px-5 py-3 border-b border-gray-100 bg-gray-50">
          <h2 className="text-sm font-semibold text-gray-700">权限矩阵</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-5 py-3 min-w-32">模块名称</th>
                {ROLES.map((role) => (
                  <th key={role} className="text-center text-xs font-semibold text-gray-600 px-4 py-3 min-w-24">
                    {role}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {MODULES.map((module, idx) => (
                <tr
                  key={module}
                  className={`border-b border-gray-50 hover:bg-blue-50/20 transition-colors ${idx % 2 === 1 ? 'bg-gray-50/30' : ''}`}
                >
                  <td className="px-5 py-3 font-medium text-gray-800">{module}</td>
                  {ROLES.map((role) => {
                    const hasPerm = PERMS[role]?.[module] ?? false;
                    return (
                      <td key={role} className="px-4 py-3 text-center">
                        {hasPerm
                          ? <Check className="w-4 h-4 text-emerald-600 font-black mx-auto" strokeWidth={3} />
                          : <X className="w-4 h-4 text-red-300 mx-auto" strokeWidth={2} />
                        }
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* User Count Per Role */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
        <h2 className="text-sm font-semibold text-gray-700 mb-4">各角色用户数</h2>
        <div className="grid grid-cols-6 gap-4">
          {ROLES.map((role) => {
            const count = USER_COUNTS[role] ?? 0;
            return (
              <div key={role} className="text-center p-3 bg-gray-50 rounded-xl">
                <div className="text-2xl font-bold text-gray-900">{count}</div>
                <div className="text-xs text-gray-500 mt-1 leading-tight">{role}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default PlatformRoles;
