import React, { useState } from 'react';
import { WC_APPLICATIONS, WcApplication, WcAppStatus, WC_WORKERS, WC_INJURY_LABELS, WC_INJURY_COLORS } from '../../wc-api';

const STATUS_TABS: WcAppStatus[] = ['待受理', '评估中', '已入组', '已驳回'];

const statusColor: Record<WcAppStatus, string> = {
  '待受理':   'bg-amber-100 text-amber-700',
  '待补材料': 'bg-orange-100 text-orange-700',
  '评估中':   'bg-blue-100 text-blue-700',
  '已入组':   'bg-green-100 text-green-700',
  '已驳回':   'bg-red-100 text-red-600',
  '已关闭':   'bg-gray-100 text-gray-500',
};

const tabBadgeColor: Record<WcAppStatus, string> = {
  '待受理':   'bg-amber-100 text-amber-700',
  '待补材料': 'bg-orange-100 text-orange-700',
  '评估中':   'bg-blue-100 text-blue-700',
  '已入组':   'bg-green-100 text-green-700',
  '已驳回':   'bg-red-100 text-red-700',
  '已关闭':   'bg-gray-100 text-gray-500',
};

const DeadlineBadge: React.FC<{ hours: number | null }> = ({ hours }) => {
  if (hours === null) return <span className="text-gray-400 text-xs">&mdash;</span>;
  const urgent = hours <= 24;
  return (
    <span className={`text-xs font-mono px-2 py-0.5 rounded-full ${urgent ? 'bg-red-100 text-red-700 animate-pulse' : 'bg-gray-100 text-gray-600'}`}>
      {hours}h 剩余{urgent ? ' ⚠️' : ''}
    </span>
  );
};

const WcApplicationsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<WcAppStatus | 'all'>('待受理');
  const [apps, setApps] = useState<WcApplication[]>(WC_APPLICATIONS);
  const [rejectModal, setRejectModal] = useState<{ id: string } | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [viewApp, setViewApp] = useState<WcApplication | null>(null);

  const handleAccept = (id: string) => {
    setApps(prev => prev.map(a => a.id === id ? { ...a, status: '评估中' as WcAppStatus, deadlineHours: null } : a));
  };
  const handleReject = (id: string, reason: string) => {
    setApps(prev => prev.map(a => a.id === id ? { ...a, status: '已驳回' as WcAppStatus, rejectReason: reason } : a));
    setRejectModal(null);
    setRejectReason('');
  };
  const handleSupplMaterial = (id: string) => {
    setApps(prev => prev.map(a => a.id === id ? { ...a, status: '待补材料' as WcAppStatus } : a));
  };
  const handleMaterialComplete = (id: string) => {
    setApps(prev => prev.map(a => a.id === id ? { ...a, status: '待受理' as WcAppStatus } : a));
  };

  const filtered = apps.filter(a => activeTab === 'all' || a.status === activeTab);

  const countByStatus = (s: WcAppStatus) => apps.filter(a => a.status === s).length;

  return (
    <div className="p-6 space-y-6">
      <div>
        <h2 className="text-xl font-black text-gray-900">申请受理管理</h2>
        <p className="text-sm text-gray-400 mt-0.5">工伤康复申请受理与审批</p>
      </div>

      {/* Status tabs */}
      <div className="flex gap-1 bg-gray-100 rounded-xl p-1">
        {STATUS_TABS.map(tab => {
          const active = activeTab === tab;
          return (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={active
                ? 'bg-white text-gray-900 shadow-sm rounded-lg px-4 py-2 text-sm font-bold'
                : 'text-gray-500 px-4 py-2 text-sm font-medium hover:text-gray-700 rounded-lg'
              }
            >
              {tab}
              <span className={`ml-1.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${tabBadgeColor[tab]}`}>{countByStatus(tab)}</span>
            </button>
          );
        })}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-4 text-left">申请编号</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-4 text-left">姓名</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-4 text-left">病种</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-4 text-left">工伤认定文号</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-4 text-left">申请日期</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-4 text-left">48h倒计时</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-4 text-left">当前状态</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-4 text-left">操作</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(app => (
              <tr key={app.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                <td className="py-3 px-4 text-sm text-gray-700 font-mono text-xs">{app.id}</td>
                <td className="py-3 px-4 text-sm text-gray-700">{app.name}</td>
                <td className="py-3 px-4">
                  {(() => {
                    const worker = WC_WORKERS.find(w => w.key === app.workerKey);
                    if (!worker) return <span className="text-gray-400">&mdash;</span>;
                    return (
                      <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${WC_INJURY_COLORS[worker.injuryType]}`}>
                        {WC_INJURY_LABELS[worker.injuryType]}
                      </span>
                    );
                  })()}
                </td>
                <td className="py-3 px-4 text-sm text-gray-700 font-mono text-xs">{app.certNo}</td>
                <td className="py-3 px-4 text-sm text-gray-700">{app.applyDate}</td>
                <td className="py-3 px-4"><DeadlineBadge hours={app.deadlineHours} /></td>
                <td className="py-3 px-4">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${statusColor[app.status]}`}>{app.status}</span>
                </td>
                <td className="py-3 px-4">
                  <div className="flex gap-2">
                    {app.status === '待受理' && (
                      <>
                        <button onClick={() => handleAccept(app.id)} className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700">受理</button>
                        <button onClick={() => setRejectModal({ id: app.id })} className="px-3 py-1.5 bg-red-600 text-white rounded-lg text-xs font-bold hover:bg-red-700">驳回</button>
                        <button onClick={() => handleSupplMaterial(app.id)} className="px-3 py-1.5 border border-gray-200 text-gray-600 rounded-lg text-xs font-bold hover:bg-gray-50">补材料</button>
                      </>
                    )}
                    {app.status === '待补材料' && (
                      <button onClick={() => handleMaterialComplete(app.id)} className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700">材料完整</button>
                    )}
                    {app.status === '评估中' && (
                      <button onClick={() => setRejectModal({ id: app.id })} className="px-3 py-1.5 bg-red-600 text-white rounded-lg text-xs font-bold hover:bg-red-700">驳回</button>
                    )}
                    {(app.status === '已入组' || app.status === '已驳回' || app.status === '已关闭') && (
                      <button onClick={() => setViewApp(app)} className="px-3 py-1.5 border border-gray-200 text-gray-600 rounded-lg text-xs font-bold hover:bg-gray-50">查看</button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={8} className="px-4 py-8 text-center text-gray-400">暂无数据</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {/* View detail modal */}
      {viewApp && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md">
            <h3 className="text-lg font-black text-gray-900 mb-4">
              {viewApp.status === '已入组' ? '受理详情' : viewApp.status === '已驳回' ? '驳回详情' : '关闭详情'}
            </h3>
            <div className="space-y-3">
              {viewApp.status === '已入组' && (
                <>
                  <div className="flex items-center justify-between py-2 border-b border-gray-50">
                    <span className="text-sm text-gray-400">受理时间</span>
                    <span className="text-sm font-medium text-gray-900">
                      {(() => { const d = new Date(viewApp.applyDate); d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10); })()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-gray-50">
                    <span className="text-sm text-gray-400">受理人</span>
                    <span className="text-sm font-medium text-gray-900">张审核员</span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-gray-50">
                    <span className="text-sm text-gray-400">入组日期</span>
                    <span className="text-sm font-medium text-gray-900">
                      {(() => { const d = new Date(viewApp.applyDate); d.setDate(d.getDate() + 2); return d.toISOString().slice(0, 10); })()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-gray-50">
                    <span className="text-sm text-gray-400">备注</span>
                    <span className="text-sm font-medium text-gray-900">材料齐全，符合工伤康复入组条件</span>
                  </div>
                </>
              )}
              {viewApp.status === '已驳回' && (
                <>
                  <div className="flex items-center justify-between py-2 border-b border-gray-50">
                    <span className="text-sm text-gray-400">驳回时间</span>
                    <span className="text-sm font-medium text-gray-900">
                      {(() => { const d = new Date(viewApp.applyDate); d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10); })()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-gray-50">
                    <span className="text-sm text-gray-400">驳回人</span>
                    <span className="text-sm font-medium text-gray-900">张审核员</span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-gray-50">
                    <span className="text-sm text-gray-400">驳回原因</span>
                    <span className="text-sm font-medium text-gray-900">{viewApp.rejectReason || '申请人主动撤回'}</span>
                  </div>
                </>
              )}
              {viewApp.status === '已关闭' && (
                <>
                  <div className="flex items-center justify-between py-2 border-b border-gray-50">
                    <span className="text-sm text-gray-400">关闭时间</span>
                    <span className="text-sm font-medium text-gray-900">
                      {(() => { const d = new Date(viewApp.applyDate); d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10); })()}
                    </span>
                  </div>
                  <div className="flex items-center justify-between py-2 border-b border-gray-50">
                    <span className="text-sm text-gray-400">关闭原因</span>
                    <span className="text-sm font-medium text-gray-900">康复周期结束，正常关闭</span>
                  </div>
                </>
              )}
            </div>
            <div className="flex justify-end mt-4">
              <button onClick={() => setViewApp(null)} className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg text-sm font-bold hover:bg-gray-200">关闭</button>
            </div>
          </div>
        </div>
      )}

      {/* Reject modal */}
      {rejectModal && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md">
            <h3 className="text-lg font-black text-gray-900 mb-4">驳回申请</h3>
            <textarea
              value={rejectReason}
              onChange={e => setRejectReason(e.target.value)}
              placeholder="请输入驳回原因（必填）"
              className="w-full h-28 border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-700 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
            />
            <div className="flex justify-end gap-3 mt-4">
              <button onClick={() => { setRejectModal(null); setRejectReason(''); }} className="px-3 py-1.5 border border-gray-200 text-gray-600 rounded-lg text-xs font-bold hover:bg-gray-50">取消</button>
              <button
                onClick={() => rejectReason.trim() && handleReject(rejectModal.id, rejectReason.trim())}
                disabled={!rejectReason.trim()}
                className="px-3 py-1.5 bg-red-600 text-white rounded-lg text-xs font-bold hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed"
              >确认驳回</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WcApplicationsPage;
