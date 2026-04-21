import React, { useState, useEffect } from 'react';
import {
  WcInjuryType,
  WcSeverity,
  WC_INJURY_LABELS,
  WC_INJURY_COLORS,
  WC_SEVERITY_LABELS,
  WC_SEVERITY_COLORS,
  WC_TEAM_MEMBERS,
} from '../../wc-api';

/* ── WCAT 工具名称映射 ──────────────────────────────────────────────────────── */
const WCAT_NAMES: Record<string, string> = {
  WCAT01: 'Berg平衡量表',
  WCAT02: '认知筛查MoCA',
  WCAT03: '吞咽评估',
  WCAT04: 'Barthel指数（日常生活活动评定）',
  WCAT05: '注意力测试',
  WCAT06: '情绪状态评估',
  WCAT07: '感觉功能评定',
  WCAT08: '徒手肌力检查（MMT）',
  WCAT09: '改良Ashworth痉挛量表',
  WCAT10: '关节活动度ROM测量',
  WCAT11: '肌力徒手检查MMT',
  WCAT12: '膀胱功能评定',
  WCAT13: '感觉神经传导评估',
  WCAT14: '假肢适配评估',
  WCAT15: '精细运动评定',
  WCAT16: '握力测定',
  WCAT17: '压疮/皮肤评估',
  WCAT18: '家属照护能力评估',
  WCAT19: '复工准备度评估',
  WCAT20: '神经电生理检查',
  WCAT21: '功能生活评定',
};

/* ── 核心必配工具 ───────────────────────────────────────────────────────────── */
const CORE_TOOLS = ['WCAT01', 'WCAT04', 'WCAT08', 'WCAT17'];

/* ── 病种默认工具 ───────────────────────────────────────────────────────────── */
const DISEASE_DEFAULT_TOOLS: Record<WcInjuryType, string[]> = {
  TBI:               ['WCAT02', 'WCAT03', 'WCAT05', 'WCAT06'],
  PVS:               ['WCAT03', 'WCAT21'],
  SCI:               ['WCAT09', 'WCAT12', 'WCAT07'],
  PNI:               ['WCAT13', 'WCAT20'],
  FRACTURE:          ['WCAT10', 'WCAT11'],
  AMPUTATION:        ['WCAT10', 'WCAT14'],
  HAND:              ['WCAT13', 'WCAT15', 'WCAT16'],
  JOINT_SOFT_TISSUE: ['WCAT10', 'WCAT11', 'WCAT13'],
  BURN:              ['WCAT16', 'WCAT21'],
};

/* ── 评估工单类型 ───────────────────────────────────────────────────────────── */
type AssessmentStatus = '待评估' | '评估中' | '报告已出' | '阶段复评';

interface AssessmentOrder {
  id: string;
  workerKey: string;
  workerName: string;
  injuryType: WcInjuryType;
  severity: WcSeverity;
  status: AssessmentStatus;
  daysRemaining: number | null;
  assessmentDate?: string;
  assigneeName?: string;
  selectedTools?: string[];
}

const INITIAL_ORDERS: AssessmentOrder[] = [
  { id: 'WCAT-001', workerKey: 'wc_chen',  workerName: '陈大国', injuryType: 'TBI',      severity: 'PENDING', status: '待评估',  daysRemaining: 3 },
  { id: 'WCAT-002', workerKey: 'wc_zhang', workerName: '张建军', injuryType: 'SCI',      severity: 'HEAVY',   status: '评估中',  daysRemaining: null },
  { id: 'WCAT-003', workerKey: 'wc_liu',   workerName: '刘芳',   injuryType: 'HAND',     severity: 'LIGHT',   status: '报告已出', daysRemaining: 1, assessmentDate: '2024-07-25' },
  { id: 'WCAT-004', workerKey: 'wc_wang',  workerName: '王秀梅', injuryType: 'FRACTURE', severity: 'LIGHT',   status: '阶段复评', daysRemaining: null },
  { id: 'WCAT-005', workerKey: 'wc_zhao',  workerName: '赵明',   injuryType: 'PVS',      severity: 'HEAVY',   status: '报告已出', daysRemaining: 2, assessmentDate: '2024-07-20' },
];

const STATUS_TABS: AssessmentStatus[] = ['待评估', '评估中', '报告已出', '阶段复评'];

const statusColor: Record<AssessmentStatus, string> = {
  '待评估':  'bg-amber-100 text-amber-700',
  '评估中':  'bg-blue-100 text-blue-700',
  '报告已出': 'bg-purple-100 text-purple-700',
  '阶段复评': 'bg-indigo-100 text-indigo-700',
};

/* ── 组件 ───────────────────────────────────────────────────────────────────── */
const WcAssessmentPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AssessmentStatus>('待评估');
  const [orders, setOrders] = useState<AssessmentOrder[]>(INITIAL_ORDERS);
  const [modalOrder, setModalOrder] = useState<AssessmentOrder | null>(null);
  const [selectedTools, setSelectedTools] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<string | null>(null);
  const [assigneeId, setAssigneeId] = useState('');
  const [viewOrder, setViewOrder] = useState<AssessmentOrder | null>(null);

  const filtered = orders.filter(o => o.status === activeTab);

  /* ── 打开评估面板 ─────────────────────────────────────────────────────────── */
  const openPanel = (order: AssessmentOrder) => {
    const locked = getLockedTools(order.severity);
    const diseaseDefaults = DISEASE_DEFAULT_TOOLS[order.injuryType] ?? [];
    setSelectedTools(new Set([...locked, ...diseaseDefaults]));
    setAssigneeId('');
    setModalOrder(order);
  };

  /* ── 提交 ─────────────────────────────────────────────────────────────────── */
  const handleSubmit = () => {
    if (!modalOrder || !assigneeId) return;
    const member = WC_TEAM_MEMBERS.find(m => m.id === assigneeId);
    const memberName = member?.name ?? '';
    const toolList = Array.from(selectedTools);
    setOrders(prev =>
      prev.map(o =>
        o.id === modalOrder.id
          ? { ...o, status: '评估中' as AssessmentStatus, daysRemaining: null, assigneeName: memberName, selectedTools: toolList }
          : o,
      ),
    );
    setModalOrder(null);
    setAssigneeId('');
    setToast(`评估方案已提交，已指派 ${memberName} 执行`);
  };

  /* ── Toast 自动关闭 ───────────────────────────────────────────────────────── */
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <div className="p-6 space-y-6">
      {/* 标题 */}
      <div>
        <h2 className="text-xl font-black text-gray-900">评估管理</h2>
        <p className="text-sm text-gray-400 mt-0.5">工伤康复评估工单管理</p>
      </div>

      {/* Tab 栏 */}
      <div className="flex gap-1 bg-gray-100 rounded-xl p-1">
        {STATUS_TABS.map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-sm transition rounded-lg ${
              activeTab === tab
                ? 'bg-white text-gray-900 shadow-sm font-bold'
                : 'text-gray-500 font-medium hover:text-gray-700'
            }`}
          >
            {tab}
            <span className="ml-1.5 text-xs opacity-70">
              ({orders.filter(o => o.status === tab).length})
            </span>
          </button>
        ))}
      </div>

      {/* 列表 */}
      <div className="space-y-3">
        {filtered.length === 0 && (
          <p className="text-gray-400 text-sm py-8 text-center">暂无工单</p>
        )}
        {filtered.map(order => (
          <div
            key={order.id}
            className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 flex items-center justify-between"
          >
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <span className="text-gray-900 font-medium">{order.workerName}</span>
              <span className={`px-2 py-0.5 rounded text-xs ${WC_INJURY_COLORS[order.injuryType]}`}>
                {WC_INJURY_LABELS[order.injuryType]}
              </span>
              <span className={`px-2 py-0.5 rounded text-xs ${WC_SEVERITY_COLORS[order.severity]}`}>
                {WC_SEVERITY_LABELS[order.severity]}
              </span>
              <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${statusColor[order.status]}`}>
                {order.status}
              </span>
              {order.assigneeName && order.status === '评估中' && (
                <span className="text-gray-400 text-xs">执行人: {order.assigneeName}</span>
              )}
              {order.assessmentDate && (
                <span className="text-gray-400 text-xs">评估日期: {order.assessmentDate}</span>
              )}
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {/* 倒计时 badge */}
              {order.status === '待评估' && order.daysRemaining != null && (
                <span
                  className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                    order.daysRemaining <= 2
                      ? 'bg-red-50 text-red-700'
                      : 'bg-blue-50 text-blue-700'
                  }`}
                >
                  {order.daysRemaining}日 剩余
                </span>
              )}
              {order.status === '报告已出' && order.daysRemaining != null && (
                <span
                  className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                    order.daysRemaining <= 1
                      ? 'bg-red-50 text-red-700'
                      : 'bg-blue-50 text-blue-700'
                  }`}
                >
                  {order.daysRemaining}工作日
                </span>
              )}

              {/* 操作按钮 */}
              {order.status === '待评估' ? (
                <button
                  onClick={() => openPanel(order)}
                  className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 transition"
                >
                  开始评估
                </button>
              ) : (
                <button
                  onClick={() => setViewOrder(order)}
                  className="px-3 py-1.5 border border-gray-200 text-gray-600 rounded-lg text-xs font-bold hover:bg-gray-50 transition"
                >
                  查看评估
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* ── 评估面板 Modal ────────────────────────────────────────────────────── */}
      {modalOrder && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50">
          <div
            className="absolute inset-0"
            onClick={() => setModalOrder(null)}
          />
          <div className="relative bg-white rounded-2xl shadow-2xl p-6 w-full max-w-lg max-h-[85vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-center gap-3 mb-5">
              <h2 className="text-lg font-black text-gray-900">{modalOrder.workerName}</h2>
              <span className={`px-2 py-0.5 rounded text-xs ${WC_INJURY_COLORS[modalOrder.injuryType]}`}>
                {WC_INJURY_LABELS[modalOrder.injuryType]}
              </span>
              <span className={`px-2 py-0.5 rounded text-xs ${WC_SEVERITY_COLORS[modalOrder.severity]}`}>
                {WC_SEVERITY_LABELS[modalOrder.severity]}
              </span>
            </div>

            {/* 频次调整 banner (张建军) */}
            {modalOrder.workerKey === 'wc_zhang' && (
              <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 mb-4 flex items-start gap-2 text-sm text-amber-800">
                &#9888;&#65039; 建议调整计划 -- 风险等级升级（压疮风险：低→高）
              </div>
            )}

            {/* 核心必配工具 */}
            <div className="mb-5">
              <h3 className="text-sm font-bold text-gray-700 mb-3">核心必配工具</h3>
              <div className="space-y-1.5">
                {getLockedTools(modalOrder.severity).map(code => (
                  <div key={code} className="flex items-center gap-3 py-2 opacity-70">
                    <input type="checkbox" checked disabled className="w-4 h-4 text-gray-400" />
                    <span className="text-xs font-mono text-gray-500 w-14">{code}</span>
                    <span className="text-sm text-gray-700">{WCAT_NAMES[code] ?? code}</span>
                    <span className="text-xs text-gray-400 ml-auto flex items-center gap-1">&#128274; 核心必配</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="border-t border-gray-100 my-4" />

            {/* 病种推荐工具 */}
            <div className="mb-6">
              <h3 className="text-sm font-bold text-gray-700 mb-3">病种推荐工具</h3>
              <div className="space-y-1.5">
                {(DISEASE_DEFAULT_TOOLS[modalOrder.injuryType] ?? []).map(code => {
                  const locked = getLockedTools(modalOrder.severity);
                  if (locked.includes(code)) return null;
                  const checked = selectedTools.has(code);
                  return (
                    <label key={code} className="flex items-center gap-3 py-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          setSelectedTools(prev => {
                            const next = new Set(prev);
                            if (next.has(code)) next.delete(code);
                            else next.add(code);
                            return next;
                          });
                        }}
                        className="w-4 h-4 accent-blue-600"
                      />
                      <span className="text-xs font-mono text-gray-500 w-14">{code}</span>
                      <span className="text-sm text-gray-700">{WCAT_NAMES[code] ?? code}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* 指派执行人 */}
            <div className="mb-4">
              <label className="block text-xs text-gray-500 mb-1">指派执行人 <span className="text-red-500">*</span></label>
              <select
                value={assigneeId}
                onChange={e => setAssigneeId(e.target.value)}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">请选择执行评估的康复师</option>
                {WC_TEAM_MEMBERS.filter(m => m.status === '在职').map(m => (
                  <option key={m.id} value={m.id}>{m.name}（{m.role}·{m.activeOrders}单）</option>
                ))}
              </select>
            </div>

            {/* 底部按钮 */}
            <div className="flex justify-end gap-2 pt-4 border-t border-gray-100">
              <button
                onClick={() => setModalOrder(null)}
                className="px-3 py-1.5 border border-gray-200 text-gray-600 rounded-lg text-xs font-bold hover:bg-gray-50 transition"
              >
                取消
              </button>
              <button
                onClick={handleSubmit}
                disabled={!assigneeId}
                className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                提交评估方案
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── 查看评估详情 Modal ─────────────────────────────────────────────────── */}
      {viewOrder && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50">
          <div className="absolute inset-0" onClick={() => setViewOrder(null)} />
          <div className="relative bg-white rounded-2xl shadow-2xl p-6 w-full max-w-lg max-h-[85vh] overflow-y-auto">
            <h2 className="text-lg font-black text-gray-900 mb-4">评估方案详情</h2>

            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-2">
                <span className="text-gray-500 w-16 shrink-0">职工</span>
                <span className="text-gray-900 font-medium">{viewOrder.workerName}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-gray-500 w-16 shrink-0">病种</span>
                <span className={`px-2 py-0.5 rounded text-xs ${WC_INJURY_COLORS[viewOrder.injuryType]}`}>
                  {WC_INJURY_LABELS[viewOrder.injuryType]}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-gray-500 w-16 shrink-0">严重度</span>
                <span className={`px-2 py-0.5 rounded text-xs ${WC_SEVERITY_COLORS[viewOrder.severity]}`}>
                  {WC_SEVERITY_LABELS[viewOrder.severity]}
                </span>
              </div>
              {viewOrder.assigneeName && (
                <div className="flex items-center gap-2">
                  <span className="text-gray-500 w-16 shrink-0">执行人</span>
                  <span className="text-gray-900">{viewOrder.assigneeName}</span>
                </div>
              )}
              {viewOrder.assessmentDate && (
                <div className="flex items-center gap-2">
                  <span className="text-gray-500 w-16 shrink-0">评估日期</span>
                  <span className="text-gray-900">{viewOrder.assessmentDate}</span>
                </div>
              )}
            </div>

            <div className="border-t border-gray-100 my-4" />

            {/* 工具列表 */}
            {viewOrder.selectedTools && viewOrder.selectedTools.length > 0 ? (
              <>
                <h3 className="text-sm font-bold text-gray-700 mb-3">已选评估工具</h3>
                <div className="mb-3">
                  <p className="text-xs text-gray-400 mb-1.5">核心工具</p>
                  <div className="space-y-1">
                    {viewOrder.selectedTools.filter(c => getLockedTools(viewOrder.severity).includes(c)).map(code => (
                      <div key={code} className="flex items-center gap-2 text-sm py-1">
                        <span className="font-mono text-xs text-gray-500 w-14">{code}</span>
                        <span className="text-gray-700">{WCAT_NAMES[code] ?? code}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-xs text-gray-400 mb-1.5">病种工具</p>
                  <div className="space-y-1">
                    {viewOrder.selectedTools.filter(c => !getLockedTools(viewOrder.severity).includes(c)).map(code => (
                      <div key={code} className="flex items-center gap-2 text-sm py-1">
                        <span className="font-mono text-xs text-gray-500 w-14">{code}</span>
                        <span className="text-gray-700">{WCAT_NAMES[code] ?? code}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <>
                <h3 className="text-sm font-bold text-gray-700 mb-3">评估工具</h3>
                <div className="mb-3">
                  <p className="text-xs text-gray-400 mb-1.5">核心工具</p>
                  <div className="space-y-1">
                    {getLockedTools(viewOrder.severity).map(code => (
                      <div key={code} className="flex items-center gap-2 text-sm py-1">
                        <span className="font-mono text-xs text-gray-500 w-14">{code}</span>
                        <span className="text-gray-700">{WCAT_NAMES[code] ?? code}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-xs text-gray-400 mb-1.5">病种推荐工具</p>
                  <div className="space-y-1">
                    {(DISEASE_DEFAULT_TOOLS[viewOrder.injuryType] ?? []).filter(c => !getLockedTools(viewOrder.severity).includes(c)).map(code => (
                      <div key={code} className="flex items-center gap-2 text-sm py-1">
                        <span className="font-mono text-xs text-gray-500 w-14">{code}</span>
                        <span className="text-gray-700">{WCAT_NAMES[code] ?? code}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            <div className="flex justify-end pt-4 border-t border-gray-100 mt-4">
              <button
                onClick={() => setViewOrder(null)}
                className="px-3 py-1.5 border border-gray-200 text-gray-600 rounded-lg text-xs font-bold hover:bg-gray-50 transition"
              >
                关闭
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Toast ─────────────────────────────────────────────────────────────── */}
      {toast && (
        <div className="fixed top-4 right-4 z-50 bg-green-600 text-white px-4 py-2.5 rounded-xl text-sm font-bold shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
};

/* ── 辅助：获取锁定工具列表 ──────────────────────────────────────────────────── */
function getLockedTools(severity: WcSeverity): string[] {
  return severity === 'HEAVY' ? [...CORE_TOOLS, 'WCAT18'] : [...CORE_TOOLS];
}

export default WcAssessmentPage;
