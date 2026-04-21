import React, { useState } from 'react';
import {
  WcDispatchOrder,
  WcDispatchAuthStatus,
  WcDispatchTrigger,
  WC_DISPATCH_ORDERS,
  WcTeamMember,
  WC_TEAM_MEMBERS,
  WcTeamRole,
} from '../../wc-api';

const TRIGGER_COLORS: Record<WcDispatchTrigger, string> = {
  '风险触发': 'bg-red-100 text-red-700',
  '关键期':   'bg-amber-100 text-amber-700',
  '计划内':   'bg-blue-100 text-blue-700',
};

const ROLE_COLORS: Record<WcTeamRole, string> = {
  '康复治疗师': 'bg-purple-100 text-purple-700',
  '护士':       'bg-blue-100 text-blue-700',
  '照护师':     'bg-green-100 text-green-700',
};

interface DispatchModalState {
  orderId: string;
  selectedMemberId: string | null;
  roleFilter: WcTeamRole | '全部';
  scheduledDate: string;
}

const WcDispatchPage: React.FC = () => {
  const [orders, setOrders] = useState<WcDispatchOrder[]>([...WC_DISPATCH_ORDERS]);
  const [expandedAuth, setExpandedAuth] = useState<string | null>(null);
  const [authBasisInputs, setAuthBasisInputs] = useState<Record<string, string>>({});
  const [authTypeInputs, setAuthTypeInputs] = useState<Record<string, string>>({});
  const [authNoInputs, setAuthNoInputs] = useState<Record<string, string>>({});
  const [dispatchModal, setDispatchModal] = useState<DispatchModalState | null>(null);

  // Column filters — WC025 skips 待授权 column
  const col1 = orders.filter(o => o.authStatus === '待授权' && o.serviceCode !== 'WC025');
  const col2 = orders.filter(o => o.authStatus === '已授权待派单');
  const col3 = orders.filter(o => o.authStatus === '已派单');

  const handleConfirmAuth = (orderId: string) => {
    const authType = authTypeInputs[orderId];
    const authNo = authNoInputs[orderId]?.trim();
    if (!authType || !authNo) return;
    const basis = authBasisInputs[orderId]?.trim() || '';
    const authCode = `AUTH-${String(Math.floor(1000 + Math.random() * 9000))}`;
    const expire = new Date();
    expire.setDate(expire.getDate() + 7);
    const authExpireDate = expire.toISOString().slice(0, 10);

    setOrders(prev =>
      prev.map(o =>
        o.id === orderId
          ? {
              ...o,
              authStatus: '已授权待派单' as WcDispatchAuthStatus,
              authSourceType: authType as WcDispatchOrder['authSourceType'],
              authNo,
              authCode,
              authExpireDate,
              authBasis: basis || undefined,
            }
          : o,
      ),
    );
    setExpandedAuth(null);
    setAuthBasisInputs(prev => { const next = { ...prev }; delete next[orderId]; return next; });
    setAuthTypeInputs(prev => { const next = { ...prev }; delete next[orderId]; return next; });
    setAuthNoInputs(prev => { const next = { ...prev }; delete next[orderId]; return next; });
  };

  const handleConfirmDispatch = () => {
    if (!dispatchModal || !dispatchModal.selectedMemberId || !dispatchModal.scheduledDate) return;
    const member = WC_TEAM_MEMBERS.find(m => m.id === dispatchModal.selectedMemberId);
    if (!member) return;

    setOrders(prev =>
      prev.map(o =>
        o.id === dispatchModal.orderId
          ? {
              ...o,
              authStatus: '已派单' as WcDispatchAuthStatus,
              assigneeName: member.name,
              assigneeRole: member.role,
              scheduledDate: dispatchModal.scheduledDate.replace('T', ' '),
            }
          : o,
      ),
    );
    setDispatchModal(null);
  };

  const filteredMembers = WC_TEAM_MEMBERS.filter(m => {
    if (m.status !== '在职') return false;
    if (dispatchModal && dispatchModal.roleFilter !== '全部') return m.role === dispatchModal.roleFilter;
    return true;
  });

  return (
    <div className="p-6 space-y-6">
      <div>
        <h2 className="text-xl font-black text-gray-900">上门派单管理</h2>
        <p className="text-sm text-gray-400 mt-0.5">工伤康复服务授权与派单</p>
      </div>

      <div className="grid grid-cols-3 gap-5">
        {/* Column 1: 待授权 */}
        <div className="space-y-3">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-black text-gray-700">待授权</h3>
            <span className="bg-gray-100 text-gray-500 text-xs font-bold px-2 py-0.5 rounded-full">{col1.length}</span>
          </div>
          {col1.map(o => (
            <div key={o.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 space-y-3">
              <div className="text-sm font-bold text-gray-900">{o.workerName}</div>
              <div>
                <span className="text-xs font-mono text-gray-500">{o.serviceCode}</span>
                <span className="text-sm text-gray-700 ml-2">{o.serviceName}</span>
              </div>
              <span className={`inline-block text-xs font-bold px-2 py-0.5 rounded-full ${TRIGGER_COLORS[o.trigger]}`}>
                {o.trigger}
              </span>
              {expandedAuth !== o.id && (
                <button
                  onClick={() => setExpandedAuth(o.id)}
                  className="block w-full mt-2 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700"
                >
                  确认授权
                </button>
              )}
              {expandedAuth === o.id && (
                <div className="bg-gray-50 rounded-xl border border-gray-100 p-4 mt-2 space-y-3">
                  {/* P5: 授权来源类型 */}
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">授权来源 <span className="text-red-500">*</span></label>
                    <div className="flex gap-2">
                      {(['工伤险授权', '医保授权', '自费自授'] as const).map(t => (
                        <button key={t}
                          onClick={() => setAuthTypeInputs(prev => ({ ...prev, [o.id]: t }))}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                            authTypeInputs[o.id] === t ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                          }`}
                        >{t}</button>
                      ))}
                    </div>
                  </div>
                  {/* P5: 授权单号 */}
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">授权单号 <span className="text-red-500">*</span></label>
                    <input
                      type="text"
                      value={authNoInputs[o.id] || ''}
                      onChange={e => setAuthNoInputs(prev => ({ ...prev, [o.id]: e.target.value }))}
                      placeholder="请输入工伤险/医保授权单号"
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  {/* 备注（原授权依据，改为可选） */}
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">备注（选填）</label>
                    <input
                      type="text"
                      value={authBasisInputs[o.id] || ''}
                      onChange={e => setAuthBasisInputs(prev => ({ ...prev, [o.id]: e.target.value }))}
                      placeholder="备注说明"
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleConfirmAuth(o.id)}
                      disabled={!authTypeInputs[o.id] || !authNoInputs[o.id]?.trim()}
                      className="px-3 py-1.5 bg-green-600 text-white rounded-lg text-xs font-bold hover:bg-green-700 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      确认授权
                    </button>
                    <button
                      onClick={() => setExpandedAuth(null)}
                      className="px-3 py-1.5 border border-gray-200 text-gray-600 rounded-lg text-xs font-bold hover:bg-gray-50"
                    >
                      取消
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
          {col1.length === 0 && <div className="text-xs text-gray-400 text-center py-4">暂无待授权工单</div>}
        </div>

        {/* Column 2: 已授权待派单 */}
        <div className="space-y-3">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-black text-gray-700">已授权待派单</h3>
            <span className="bg-gray-100 text-gray-500 text-xs font-bold px-2 py-0.5 rounded-full">{col2.length}</span>
          </div>
          {col2.map(o => (
            <div key={o.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 space-y-3">
              <div className="text-sm font-bold text-gray-900">{o.workerName}</div>
              <div>
                <span className="text-xs font-mono text-gray-500">{o.serviceCode}</span>
                <span className="text-sm text-gray-700 ml-2">{o.serviceName}</span>
              </div>
              {/* P11: WC025 免授权直通标签 */}
              {o.serviceCode === 'WC025' && (
                <span className="text-xs bg-green-50 text-green-700 border border-green-100 px-2 py-0.5 rounded font-bold">
                  免授权直通
                </span>
              )}
              <div className="flex items-center gap-2 flex-wrap">
                {/* P5: 展示 authSourceType + authNo */}
                {o.authSourceType && (
                  <span className="text-xs bg-blue-50 text-blue-700 px-2 py-0.5 rounded">{o.authSourceType}</span>
                )}
                {o.authNo && (
                  <span className="text-xs font-mono text-gray-500">{o.authNo}</span>
                )}
                {o.authCode && (
                  <span className="bg-green-50 text-green-700 text-xs font-mono font-bold px-2 py-0.5 rounded-full border border-green-100">
                    {o.authCode}
                  </span>
                )}
                {o.authExpireDate && (
                  <span className="text-xs text-gray-400">有效至 {o.authExpireDate}</span>
                )}
              </div>
              <button
                onClick={() =>
                  setDispatchModal({ orderId: o.id, selectedMemberId: null, roleFilter: '全部', scheduledDate: '' })
                }
                className="block w-full mt-2 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700"
              >
                派单
              </button>
            </div>
          ))}
          {col2.length === 0 && <div className="text-xs text-gray-400 text-center py-4">暂无待派单工单</div>}
        </div>

        {/* Column 3: 已派单 */}
        <div className="space-y-3">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-black text-gray-700">已派单</h3>
            <span className="bg-gray-100 text-gray-500 text-xs font-bold px-2 py-0.5 rounded-full">{col3.length}</span>
          </div>
          {col3.map(o => (
            <div key={o.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 space-y-3">
              <div className="text-sm font-bold text-gray-900">{o.workerName}</div>
              <div>
                <span className="text-xs font-mono text-gray-500">{o.serviceCode}</span>
                <span className="text-sm text-gray-700 ml-2">{o.serviceName}</span>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {o.assigneeName && o.assigneeRole && (
                  <>
                    <span className="text-sm font-bold text-gray-900">{o.assigneeName}</span>
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${ROLE_COLORS[o.assigneeRole as WcTeamRole] || 'bg-gray-100 text-gray-500'}`}>
                      {o.assigneeRole}
                    </span>
                  </>
                )}
              </div>
              {o.scheduledDate && (
                <div className="text-xs text-gray-400">预约: {o.scheduledDate}</div>
              )}
            </div>
          ))}
          {col3.length === 0 && <div className="text-xs text-gray-400 text-center py-4">暂无已派单工单</div>}
        </div>
      </div>

      {/* Dispatch Modal */}
      {dispatchModal && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50" onClick={() => setDispatchModal(null)}>
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md" onClick={e => e.stopPropagation()}>
            <h3 className="text-base font-black text-gray-900 mb-4">选择服务人员</h3>

            {/* Role filter */}
            <div className="flex gap-2 flex-wrap mb-4">
              {(['全部', '康复治疗师', '护士', '照护师'] as const).map(role => (
                <button
                  key={role}
                  onClick={() => setDispatchModal(prev => prev ? { ...prev, roleFilter: role, selectedMemberId: null } : null)}
                  className={
                    dispatchModal.roleFilter === role
                      ? 'bg-purple-600 text-white rounded-lg px-3 py-1.5 text-xs font-bold'
                      : 'border border-gray-200 text-gray-600 rounded-lg px-3 py-1.5 text-xs font-medium hover:bg-gray-50'
                  }
                >
                  {role}
                </button>
              ))}
            </div>

            {/* Members list — P6: 增加负载可视化 */}
            <div className="space-y-2 max-h-60 overflow-y-auto mb-4">
              {filteredMembers.map(m => {
                const loadRatio = Math.min(m.activeOrders / 8, 1);
                const loadColor = loadRatio < 0.5 ? 'bg-green-500' : loadRatio < 0.75 ? 'bg-amber-400' : 'bg-red-500';
                return (
                  <div
                    key={m.id}
                    onClick={() => setDispatchModal(prev => prev ? { ...prev, selectedMemberId: m.id } : null)}
                    className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                      dispatchModal.selectedMemberId === m.id
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-100 hover:border-blue-300 hover:bg-blue-50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-2 flex-1">
                        <span className="text-sm font-bold text-gray-900">{m.name}</span>
                        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${ROLE_COLORS[m.role]}`}>{m.role}</span>
                      </div>
                      <span className="text-xs text-gray-400">{m.area}</span>
                    </div>
                    <div className="mt-1.5">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                          <div className={`h-full ${loadColor} rounded-full`} style={{ width: `${loadRatio * 100}%` }} />
                        </div>
                        <span className="text-xs text-gray-400">{m.activeOrders}/8单</span>
                      </div>
                      {loadRatio >= 0.75 && (
                        <span className="text-xs text-red-500 font-bold">负荷较重</span>
                      )}
                    </div>
                  </div>
                );
              })}
              {filteredMembers.length === 0 && (
                <div className="text-xs text-gray-400 text-center py-4">无可用人员</div>
              )}
            </div>

            {/* Schedule time */}
            <div className="mb-4">
              <label className="block text-xs text-gray-500 mb-1">预约时间</label>
              <input
                type="datetime-local"
                value={dispatchModal.scheduledDate}
                onChange={e => setDispatchModal(prev => prev ? { ...prev, scheduledDate: e.target.value } : null)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-xs text-gray-400 mt-1">请与执行人确认时间后填写，冲突需手动协调</p>
            </div>

            {/* Actions */}
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setDispatchModal(null)}
                className="px-3 py-1.5 border border-gray-200 text-gray-600 rounded-lg text-xs font-bold hover:bg-gray-50"
              >
                取消
              </button>
              <button
                onClick={handleConfirmDispatch}
                disabled={!dispatchModal.selectedMemberId || !dispatchModal.scheduledDate}
                className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                确认派单
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WcDispatchPage;
