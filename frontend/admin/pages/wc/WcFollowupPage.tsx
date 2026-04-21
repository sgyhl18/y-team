import React, { useState } from 'react';
import {
  WcFollowupOrder,
  WcFollowupType,
  WcFollowupStatus,
  WC_FOLLOWUP_ORDERS,
} from '../../wc-api';

const TABS: Array<WcFollowupType | '全部'> = ['黄金90天', '常态随访', '阶段复评', '全部'];

const STATUS_COLORS: Record<WcFollowupStatus, string> = {
  '待执行': 'bg-blue-100 text-blue-700',
  '进行中': 'bg-amber-100 text-amber-700',
  '已完成': 'bg-green-100 text-green-700',
  '逾期':   'bg-red-100 text-red-700',
};

const TYPE_COLORS: Record<WcFollowupType, string> = {
  '黄金90天': 'bg-yellow-100 text-yellow-700',
  '常态随访': 'bg-teal-100 text-teal-700',
  '阶段复评': 'bg-indigo-100 text-indigo-700',
};

const getMergeInfo = (order: WcFollowupOrder, allOrders: WcFollowupOrder[]) => {
  if (!order.canMergeWith) return null;
  const pair = allOrders.find(o => o.id === order.canMergeWith);
  if (!pair) return null;
  const diff = Math.abs(new Date(order.plannedDate).getTime() - new Date(pair.plannedDate).getTime());
  const days = diff / (1000 * 60 * 60 * 24);
  return days <= 7 ? order.mergeLabel : null;
};

interface ModalState {
  open: boolean;
  order: WcFollowupOrder | null;
}

const WcFollowupPage: React.FC = () => {
  const [tab, setTab] = useState<WcFollowupType | '全部'>('全部');
  const [orders, setOrders] = useState<WcFollowupOrder[]>([...WC_FOLLOWUP_ORDERS]);
  const [modal, setModal] = useState<ModalState>({ open: false, order: null });
  const [note, setNote] = useState('');
  const [followupMethod, setFollowupMethod] = useState<'电话' | '上门' | '视频' | null>(null);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [viewModal, setViewModal] = useState<WcFollowupOrder | null>(null);

  const filtered = tab === '全部' ? orders : orders.filter(o => o.type === tab);

  const openModal = (order: WcFollowupOrder) => {
    const ids = [order.id];
    if (order.canMergeWith) {
      const pair = orders.find(o => o.id === order.canMergeWith);
      if (pair && pair.status !== '已完成') ids.push(pair.id);
    }
    setCheckedIds(ids);
    setNote('');
    setFollowupMethod(null);
    setModal({ open: true, order });
  };

  const handleSubmit = () => {
    if (!note.trim() || !followupMethod) return;
    setOrders(prev =>
      prev.map(o =>
        checkedIds.includes(o.id)
          ? {
              ...o,
              status: '已完成' as WcFollowupStatus,
              followupMethod,
              completedAt: new Date().toISOString().slice(0, 10),
              completionNote: note.trim(),
            }
          : o
      )
    );
    const msg = `随访已完成，已关闭 ${checkedIds.length} 个节点`;
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
    setModal({ open: false, order: null });
  };

  const getCheckboxOrders = (): WcFollowupOrder[] => {
    if (!modal.order) return [];
    const result = [modal.order];
    if (modal.order.canMergeWith) {
      const pair = orders.find(o => o.id === modal.order!.canMergeWith);
      if (pair && pair.status !== '已完成') result.push(pair);
    }
    return result;
  };

  const toggleCheck = (id: string) => {
    setCheckedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <h2 className="text-xl font-black text-gray-900">随访工单管理</h2>
        <p className="text-sm text-gray-400 mt-0.5">工伤康复随访计划与执行跟踪</p>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-1 bg-gray-100 rounded-xl p-1">
        {TABS.map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={
              tab === t
                ? 'bg-white shadow-sm rounded-lg px-4 py-2 text-sm font-bold text-gray-900'
                : 'text-gray-500 px-4 py-2 text-sm font-medium hover:text-gray-700 rounded-lg'
            }
          >
            {t}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full text-sm text-left">
          <thead>
            <tr>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-4 text-left bg-gray-50">职工姓名</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-4 text-left bg-gray-50">随访类型</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-4 text-left bg-gray-50">计划节点</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-4 text-left bg-gray-50">计划日期</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-4 text-left bg-gray-50">负责人</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-4 text-left bg-gray-50">随访方式</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-4 text-left bg-gray-50">状态</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-4 text-left bg-gray-50">合并标志</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-4 text-left bg-gray-50">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtered.map(order => {
              const mergeInfo = getMergeInfo(order, orders);
              return (
                <tr key={order.id} className="hover:bg-gray-50">
                  <td className="py-3 px-4 text-sm text-gray-900 font-medium">{order.workerName}</td>
                  <td className="py-3 px-4">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${TYPE_COLORS[order.type]}`}>
                      {order.type}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-sm text-gray-700">{order.subLabel}</td>
                  <td className="py-3 px-4 text-sm text-gray-700">{order.plannedDate}</td>
                  <td className="py-3 px-4 text-sm text-gray-700">{order.assigneeName ?? '—'}</td>
                  <td className="py-3 px-4">
                    {order.followupMethod
                      ? <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-700">{order.followupMethod}</span>
                      : <span className="text-gray-300 text-xs">—</span>
                    }
                  </td>
                  <td className="py-3 px-4">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${STATUS_COLORS[order.status]}`}>
                      {order.status}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    {mergeInfo && (
                      <span className="bg-yellow-50 border border-yellow-200 text-yellow-700 text-xs font-bold px-2 py-0.5 rounded-full">
                        可合并 [{mergeInfo}]
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    {order.status === '已完成' ? (
                      <button
                        onClick={() => setViewModal(order)}
                        className="px-3 py-1.5 border border-gray-200 text-gray-600 rounded-lg text-xs font-bold hover:bg-gray-50"
                      >
                        查看记录
                      </button>
                    ) : (
                      <button
                        onClick={() => openModal(order)}
                        className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700"
                      >
                        完成随访
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Complete Modal */}
      {modal.open && modal.order && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md space-y-4">
            <h2 className="text-lg font-black text-gray-900 mb-4">完成随访</h2>

            <div>
              <label className="block text-sm text-gray-500 mb-1">随访方式</label>
              <div className="flex gap-2">
                {(['电话', '上门', '视频'] as const).map(m => (
                  <button
                    key={m}
                    onClick={() => setFollowupMethod(m)}
                    className={`px-4 py-2 rounded-lg text-sm font-bold transition ${
                      followupMethod === m
                        ? 'bg-blue-600 text-white'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm text-gray-500 mb-1">随访简要记录</label>
              <textarea
                value={note}
                onChange={e => setNote(e.target.value)}
                placeholder="请填写随访记录..."
                className="w-full h-28 border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-700 resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm text-gray-500 mb-2">可关闭节点列表</label>
              <div>
                {getCheckboxOrders().map(o => (
                  <label key={o.id} className="flex items-center gap-2.5 text-sm text-gray-700 py-2 border-b border-gray-50 last:border-0 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checkedIds.includes(o.id)}
                      onChange={() => toggleCheck(o.id)}
                      className="rounded border-gray-300"
                    />
                    {o.type} - {o.subLabel} ({o.plannedDate})
                  </label>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={() => setModal({ open: false, order: null })}
                className="px-3 py-1.5 border border-gray-200 text-gray-600 rounded-lg text-xs font-bold hover:bg-gray-50"
              >
                取消
              </button>
              <button
                onClick={handleSubmit}
                disabled={!note.trim() || !followupMethod}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                  !note.trim() || !followupMethod
                    ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                    : 'bg-blue-600 text-white hover:bg-blue-700'
                }`}
              >
                提交
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View Record Modal */}
      {viewModal && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md space-y-4">
            <h2 className="text-lg font-black text-gray-900 mb-4">随访记录详情</h2>

            <div className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">随访类型</span>
                <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${TYPE_COLORS[viewModal.type]}`}>{viewModal.type}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">计划节点</span>
                <span className="text-gray-900 font-medium">{viewModal.subLabel}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">计划日期</span>
                <span className="text-gray-900 font-medium">{viewModal.plannedDate}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">负责人</span>
                <span className="text-gray-900 font-medium">{viewModal.assigneeName ?? '—'}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">随访方式</span>
                {viewModal.followupMethod
                  ? <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-700">{viewModal.followupMethod}</span>
                  : <span className="text-gray-400">—</span>
                }
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">实际完成时间</span>
                <span className="text-gray-900 font-medium">{viewModal.completedAt ?? '—'}</span>
              </div>
              <div className="pt-2 border-t border-gray-100">
                <label className="block text-sm text-gray-500 mb-1">随访摘要</label>
                <p className="text-sm text-gray-700 bg-gray-50 rounded-lg p-3">{viewModal.completionNote || '暂无记录'}</p>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setViewModal(null)}
                className="px-3 py-1.5 border border-gray-200 text-gray-600 rounded-lg text-xs font-bold hover:bg-gray-50"
              >
                关闭
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed top-4 right-4 z-50 bg-green-600 text-white px-4 py-2.5 rounded-xl text-sm font-bold shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
};

export default WcFollowupPage;
