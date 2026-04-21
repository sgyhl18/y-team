import React, { useState } from 'react';
import {
  MessageSquare, Bell, Clock, CheckCircle, ChevronRight, Edit2, Trash2,
  Plus, Search, Filter, Send, X
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

type TriggerEvent =
  | 'workorder_approved' | 'workorder_rejected' | 'ltc_dispatch'
  | 'appointment_confirmed' | 'score_drop' | 'task_reminder'
  | 'chronic_followup_due' | 'ltc_monthly_report';

interface SmsTemplate {
  id: string;
  name: string;
  content: string;
  variables: string[];
  usageCount: number;
  lastUsed: string;
}

interface TriggerRule {
  id: string;
  event: TriggerEvent;
  templateId: string;
  condition: string;
  enabled: boolean;
  firedCount: number;
}

interface PushLog {
  id: string;
  time: string;
  recipient: string;
  phone: string;
  templateName: string;
  content: string;
  status: 'success' | 'failed' | 'pending';
}

// ─── Mock Data ────────────────────────────────────────────────────────────────

const TEMPLATES: SmsTemplate[] = [
  {
    id: 't1', name: '工单通过告知',
    content: '【HGI健康档案】您的${applicationType}申请（工单号：${orderId}）已审核通过，请登录App查看详情。',
    variables: ['applicationType', 'orderId'],
    usageCount: 47, lastUsed: '2025-02-22',
  },
  {
    id: 't2', name: '工单驳回补件',
    content: '【HGI健康档案】您的${applicationType}申请因材料不完整被驳回，原因：${rejectReason}。请重新提交。',
    variables: ['applicationType', 'rejectReason'],
    usageCount: 12, lastUsed: '2025-02-18',
  },
  {
    id: 't3', name: '长护派单通知',
    content: '【HGI健康档案】${caregiverName}将于${scheduledTime}上门提供${serviceType}服务，如需更改请提前联系。',
    variables: ['caregiverName', 'scheduledTime', 'serviceType'],
    usageCount: 89, lastUsed: '2025-02-23',
  },
  {
    id: 't4', name: '慢病随访提醒',
    content: '【HGI健康档案】${patientName}，您已超过${daysSince}天未完成门慢特随访，建议本周到定点机构就诊，保持管理依从性。',
    variables: ['patientName', 'daysSince'],
    usageCount: 231, lastUsed: '2025-02-21',
  },
  {
    id: 't5', name: '预约确认通知',
    content: '【HGI健康档案】您已成功预约${hospitalName}${department}，就诊时间：${appointmentDate} ${appointmentTime}，请按时就诊。',
    variables: ['hospitalName', 'department', 'appointmentDate', 'appointmentTime'],
    usageCount: 156, lastUsed: '2025-02-24',
  },
];

const EVENT_LABELS: Record<TriggerEvent, string> = {
  workorder_approved: '工单审核通过',
  workorder_rejected: '工单审核驳回',
  ltc_dispatch: '长护工单派发',
  appointment_confirmed: '预约确认',
  score_drop: '评分下降',
  task_reminder: '任务待办提醒',
  chronic_followup_due: '慢病随访到期',
  ltc_monthly_report: '长护月度报告',
};

const RULES: TriggerRule[] = [
  { id: 'r1', event: 'workorder_approved', templateId: 't1', condition: '工单状态 → 已通过', enabled: true, firedCount: 47 },
  { id: 'r2', event: 'workorder_rejected', templateId: 't2', condition: '工单状态 → 已驳回', enabled: true, firedCount: 12 },
  { id: 'r3', event: 'ltc_dispatch', templateId: 't3', condition: '长护工单状态 → 已派单', enabled: true, firedCount: 89 },
  { id: 'r4', event: 'chronic_followup_due', templateId: 't4', condition: '距上次门慢特就诊 ≥ 60 天', enabled: true, firedCount: 231 },
  { id: 'r5', event: 'appointment_confirmed', templateId: 't5', condition: '预约状态 → 已确认', enabled: true, firedCount: 156 },
  { id: 'r6', event: 'score_drop', templateId: 't4', condition: 'HGI 综合分下降 ≥ 5 分', enabled: false, firedCount: 0 },
];

const PUSH_LOGS: PushLog[] = [
  { id: 'l1', time: '2025-02-24 09:15', recipient: '王双控', phone: '137-****-8821', templateName: '慢病随访提醒', content: '您已超过62天未完成门慢特随访...', status: 'success' },
  { id: 'l2', time: '2025-02-24 09:10', recipient: '李健', phone: '138-****-0000', templateName: '预约确认通知', content: '已成功预约杨浦区中心医院内科...', status: 'success' },
  { id: 'l3', time: '2025-02-23 14:26', recipient: '李长护（代）', phone: '---', templateName: '长护派单通知', content: '张梅花将于2025-02-24 10:00...', status: 'success' },
  { id: 'l4', time: '2025-02-22 16:12', recipient: '李长护（代）', phone: '---', templateName: '工单驳回补件', content: '高血压门慢特申请因材料不完整...', status: 'failed' },
  { id: 'l5', time: '2025-02-22 14:25', recipient: '王双控', phone: '137-****-8821', templateName: '工单通过告知', content: '2型糖尿病门慢特申请已通过...', status: 'success' },
];

type TabKey = 'templates' | 'rules' | 'history';

// ─── Component ────────────────────────────────────────────────────────────────

const MessagePushPage: React.FC = () => {
  const [tab, setTab] = useState<TabKey>('templates');
  const [rules, setRules] = useState<TriggerRule[]>(RULES);
  const [search, setSearch] = useState('');
  const [editTemplate, setEditTemplate] = useState<SmsTemplate | null>(null);

  const toggleRule = (id: string) => {
    setRules(prev => prev.map(r => r.id === id ? { ...r, enabled: !r.enabled } : r));
  };

  const filteredLogs = PUSH_LOGS.filter(l =>
    !search || l.recipient.includes(search) || l.templateName.includes(search)
  );

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-gray-900">消息推送配置</h2>
          <p className="text-sm text-gray-400 mt-0.5">短信模板 · 触发规则 · 推送历史</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-xs text-gray-400 bg-white border border-gray-100 rounded-lg px-3 py-1.5">
            今日已发送 <span className="font-bold text-gray-900 ml-1">23</span> 条
          </div>
          <div className="text-xs text-gray-400 bg-white border border-gray-100 rounded-lg px-3 py-1.5">
            本月累计 <span className="font-bold text-gray-900 ml-1">535</span> 条
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-white border border-gray-200 rounded-lg p-1 w-fit">
        {([
          { key: 'templates', label: '短信模板' },
          { key: 'rules',     label: '触发规则' },
          { key: 'history',   label: '推送历史' },
        ] as { key: TabKey; label: string }[]).map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-1.5 rounded-md text-sm font-bold transition-all ${tab === t.key ? 'bg-blue-600 text-white shadow-sm' : 'text-gray-500 hover:bg-gray-100'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Templates tab */}
      {tab === 'templates' && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700">
              <Plus className="w-4 h-4" /> 新建模板
            </button>
          </div>
          {TEMPLATES.map(tpl => (
            <div key={tpl.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2">
                    <MessageSquare className="w-4 h-4 text-blue-500" />
                    <p className="font-bold text-gray-900">{tpl.name}</p>
                    <span className="text-[10px] text-gray-400 font-mono">#{tpl.id}</span>
                  </div>
                  <p className="text-sm text-gray-600 leading-relaxed bg-gray-50 rounded-lg p-3 border border-gray-100">
                    {tpl.content}
                  </p>
                  <div className="flex items-center gap-4 mt-3">
                    <div className="flex flex-wrap gap-1.5">
                      {tpl.variables.map(v => (
                        <span key={v} className="text-[10px] bg-blue-50 text-blue-700 border border-blue-100 px-2 py-0.5 rounded-full font-mono">${`{${v}}`}</span>
                      ))}
                    </div>
                    <span className="text-xs text-gray-400 ml-auto">已发 {tpl.usageCount} 次 · 最近 {tpl.lastUsed}</span>
                  </div>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    onClick={() => setEditTemplate(tpl)}
                    className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Rules tab */}
      {tab === 'rules' && (
        <div className="space-y-3">
          <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 text-sm text-blue-700">
            触发规则控制哪些事件发生时自动发送短信通知。规则关闭后不影响历史记录，仅停止新触发。
          </div>
          {rules.map(rule => {
            const tpl = TEMPLATES.find(t => t.id === rule.templateId);
            return (
              <div key={rule.id} className={`bg-white rounded-xl border shadow-sm p-5 transition-opacity ${rule.enabled ? 'border-gray-100' : 'border-gray-100 opacity-60'}`}>
                <div className="flex items-center justify-between gap-4">
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Bell className="w-4 h-4 text-indigo-500" />
                      <p className="font-bold text-gray-900 text-sm">{EVENT_LABELS[rule.event]}</p>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                      <span className="bg-gray-100 rounded px-2 py-0.5 font-mono">{rule.condition}</span>
                      <ChevronRight className="w-3 h-3 text-gray-300" />
                      <span className="text-blue-600 font-bold">{tpl?.name ?? '-'}</span>
                    </div>
                    <p className="text-[10px] text-gray-400">已触发 <span className="font-bold text-gray-600">{rule.firedCount}</span> 次</p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      onClick={() => toggleRule(rule.id)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${rule.enabled ? 'bg-blue-600' : 'bg-gray-200'}`}
                    >
                      <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${rule.enabled ? 'translate-x-6' : 'translate-x-1'}`} />
                    </button>
                    <span className="text-xs text-gray-400 w-8">{rule.enabled ? '开启' : '关闭'}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* History tab */}
      {tab === 'history' && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex-1 flex items-center gap-2 bg-white border border-gray-200 rounded-lg px-3 py-2">
              <Search className="w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="搜索收件人或模板名称"
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="flex-1 text-sm outline-none text-gray-700 placeholder:text-gray-400"
              />
              {search && <button onClick={() => setSearch('')}><X className="w-4 h-4 text-gray-400" /></button>}
            </div>
            <button className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50">
              <Filter className="w-4 h-4" /> 筛选
            </button>
          </div>

          <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-bold text-gray-400 uppercase tracking-wider border-b border-gray-100 bg-gray-50">
                  <th className="px-5 py-3">时间</th>
                  <th className="px-5 py-3">收件人</th>
                  <th className="px-5 py-3">模板</th>
                  <th className="px-5 py-3">内容预览</th>
                  <th className="px-5 py-3">状态</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filteredLogs.map(log => (
                  <tr key={log.id} className="hover:bg-gray-50">
                    <td className="px-5 py-3 text-xs text-gray-500 whitespace-nowrap">{log.time}</td>
                    <td className="px-5 py-3">
                      <p className="font-medium text-gray-900">{log.recipient}</p>
                      <p className="text-xs text-gray-400">{log.phone}</p>
                    </td>
                    <td className="px-5 py-3 text-xs font-bold text-blue-600">{log.templateName}</td>
                    <td className="px-5 py-3 text-xs text-gray-500 max-w-xs truncate">{log.content}</td>
                    <td className="px-5 py-3">
                      <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        log.status === 'success' ? 'bg-green-100 text-green-700' :
                        log.status === 'failed'  ? 'bg-red-100 text-red-600' :
                        'bg-gray-100 text-gray-500'
                      }`}>
                        {log.status === 'success' ? <><CheckCircle className="w-3 h-3" /> 已送达</> :
                         log.status === 'failed'  ? <><X className="w-3 h-3" /> 失败</> :
                         <><Clock className="w-3 h-3" /> 发送中</>}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Edit template modal */}
      {editTemplate && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-gray-900">编辑短信模板</h3>
              <button onClick={() => setEditTemplate(null)}><X className="w-5 h-5 text-gray-400" /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1 block">模板名称</label>
                <input type="text" defaultValue={editTemplate.name} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400" />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1 block">短信内容</label>
                <textarea rows={4} defaultValue={editTemplate.content} className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-400" />
                <p className="text-[10px] text-gray-400 mt-1">使用 {'${变量名}'} 标记动态内容，变量将在发送时自动替换</p>
              </div>
            </div>
            <div className="flex gap-3">
              <button onClick={() => setEditTemplate(null)} className="flex-1 py-2.5 border border-gray-200 rounded-xl text-sm font-bold text-gray-600 hover:bg-gray-50">取消</button>
              <button onClick={() => setEditTemplate(null)} className="flex-1 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 flex items-center justify-center gap-1.5">
                <Send className="w-4 h-4" /> 保存
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MessagePushPage;
