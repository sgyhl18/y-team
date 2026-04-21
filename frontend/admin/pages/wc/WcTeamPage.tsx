import React, { useState } from 'react';
import { WC_TEAM_MEMBERS, WcTeamMember, WcTeamRole } from '../../wc-api';

interface LocalMember extends WcTeamMember {
  phone: string;
  email: string;
  joinDate: string;
}

const INITIAL_MEMBERS: LocalMember[] = [
  { ...WC_TEAM_MEMBERS[0], phone: '138-0001-0001', email: 'li.rehab@gryby.com', joinDate: '2023-03-01' },
  { ...WC_TEAM_MEMBERS[1], phone: '138-0001-0002', email: 'zhang.nurse@gryby.com', joinDate: '2023-05-15' },
  { ...WC_TEAM_MEMBERS[2], phone: '138-0001-0003', email: 'wang.care@gryby.com', joinDate: '2023-07-01' },
  { ...WC_TEAM_MEMBERS[3], phone: '138-0001-0004', email: 'chen.rehab@gryby.com', joinDate: '2024-01-10' },
  { ...WC_TEAM_MEMBERS[4], phone: '138-0001-0005', email: 'zhao.nurse@gryby.com', joinDate: '2024-03-20' },
];

const ROLE_COLORS: Record<WcTeamRole, string> = {
  '康复治疗师': 'bg-purple-100 text-purple-700',
  '护士':       'bg-blue-100 text-blue-700',
  '照护师':     'bg-green-100 text-green-700',
};

const ROLE_ICONS: Record<WcTeamRole, string> = {
  '康复治疗师': '\u{1F3CB}\uFE0F',
  '护士':       '\u{1F48A}',
  '照护师':     '\u{1F932}',
};

const ROLE_SERVICE_HINT: Record<WcTeamRole, string> = {
  '康复治疗师': '可接 WC020, WC026\u2013WC037 专项康复类',
  '护士':       '可接 WC021, WC029\u2013WC031 护理类',
  '照护师':     '可接 WC038\u2013WC043 照护辅助类',
};

const EMPTY_FORM = { name: '', role: '康复治疗师' as WcTeamRole, area: '', phone: '', email: '', joinDate: '' };

const WcTeamPage: React.FC = () => {
  const [members, setMembers] = useState<LocalMember[]>(INITIAL_MEMBERS);
  const [showAddModal, setShowAddModal] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [toast, setToast] = useState('');

  const roleCounts: Record<WcTeamRole, number> = { '康复治疗师': 0, '护士': 0, '照护师': 0 };
  let activeCount = 0;
  let leaveCount = 0;
  for (const m of members) {
    roleCounts[m.role]++;
    if (m.status === '在职') activeCount++;
    else leaveCount++;
  }

  const toggleStatus = (id: string) => {
    setMembers(prev => prev.map(m =>
      m.id === id ? { ...m, status: m.status === '在职' ? '休假' : '在职' } : m
    ));
  };

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2000);
  };

  const handleAdd = () => {
    if (!form.name || !form.area || !form.phone) return;
    const newMember: LocalMember = {
      id: `wt${members.length + 1}`,
      name: form.name,
      role: form.role,
      area: form.area,
      activeOrders: 0,
      status: '在职',
      phone: form.phone,
      email: form.email,
      joinDate: form.joinDate || new Date().toISOString().slice(0, 10),
    };
    setMembers(prev => [...prev, newMember]);
    setForm(EMPTY_FORM);
    setShowAddModal(false);
    showToast(`已添加成员：${newMember.name}`);
  };

  return (
    <div className="p-6 space-y-6">
      {/* Toast */}
      {toast && (
        <div className="fixed top-6 right-6 z-[60] bg-green-600 text-white px-4 py-2 rounded-lg shadow-lg text-sm font-bold">
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-gray-900">康复团队管理</h2>
          <p className="text-sm text-gray-400 mt-0.5">{members.length} 名团队成员</p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700"
        >
          + 新增成员
        </button>
      </div>

      {/* Summary stats */}
      <div className="grid grid-cols-5 gap-4">
        {(['康复治疗师', '护士', '照护师'] as WcTeamRole[]).map((role) => (
          <div key={role} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
            <p className="text-sm text-gray-400 mt-0.5">{role}</p>
            <p className="text-2xl font-black text-gray-900">{roleCounts[role]} <span className="text-sm font-normal text-gray-400">人</span></p>
          </div>
        ))}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
          <p className="text-sm text-gray-400 mt-0.5">在职</p>
          <p className="text-2xl font-black text-gray-900">{activeCount} <span className="text-sm font-normal text-gray-400">人</span></p>
        </div>
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
          <p className="text-sm text-gray-400 mt-0.5">休假</p>
          <p className="text-2xl font-black text-gray-900">{leaveCount} <span className="text-sm font-normal text-gray-400">人</span></p>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full">
          <thead>
            <tr>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-5 text-left bg-gray-50">姓名</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-5 text-left bg-gray-50">角色</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-5 text-left bg-gray-50">负责区域</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-5 text-left bg-gray-50">联系方式</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-5 text-left bg-gray-50">当前工单数</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-5 text-left bg-gray-50">入职日期</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-5 text-left bg-gray-50">状态</th>
              <th className="text-xs font-bold text-gray-400 uppercase tracking-wider py-3 px-5 text-left bg-gray-50">操作</th>
            </tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.id} className={m.status === '休假' ? 'border-b border-gray-50 opacity-60' : 'border-b border-gray-50'}>
                <td className="py-4 px-5 text-sm text-gray-700 font-medium">{m.name}</td>
                <td className="py-4 px-5 text-sm">
                  <span className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full ${ROLE_COLORS[m.role]}`}>
                    {ROLE_ICONS[m.role]} {m.role}
                  </span>
                  <span title={ROLE_SERVICE_HINT[m.role]} className="ml-1.5 text-gray-400 text-xs cursor-help">ℹ</span>
                </td>
                <td className="py-4 px-5 text-sm text-gray-700">{m.area}</td>
                <td className="py-4 px-5 text-sm text-gray-700">
                  <div>{m.phone}</div>
                  <div className="text-xs text-gray-400">{m.email}</div>
                </td>
                <td className="py-4 px-5 text-sm">
                  <span className="text-sm font-bold text-gray-900">{m.activeOrders}</span>
                  <span className="text-xs text-gray-400 ml-1">单</span>
                </td>
                <td className="py-4 px-5 text-sm text-gray-500">{m.joinDate}</td>
                <td className="py-4 px-5 text-sm">
                  {m.status === '在职' ? (
                    <span className="flex items-center gap-1.5 text-xs font-bold text-green-600">
                      <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                      在职
                    </span>
                  ) : (
                    <span className="flex items-center gap-1.5 text-xs font-bold text-gray-400">
                      <span className="w-1.5 h-1.5 rounded-full bg-gray-300" />
                      休假
                    </span>
                  )}
                </td>
                <td className="py-4 px-5 text-sm">
                  <button
                    onClick={() => toggleStatus(m.id)}
                    className={`px-2 py-1 rounded-lg text-xs font-bold ${
                      m.status === '在职'
                        ? 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                        : 'bg-green-50 text-green-700 hover:bg-green-100'
                    }`}
                  >
                    {m.status === '在职' ? '设为休假' : '恢复在职'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-md">
            <h3 className="text-lg font-bold text-gray-900 mb-4">新增团队成员</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">姓名 *</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="请输入姓名"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">角色 *</label>
                <select
                  value={form.role}
                  onChange={e => setForm(f => ({ ...f, role: e.target.value as WcTeamRole }))}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="康复治疗师">康复治疗师</option>
                  <option value="护士">护士</option>
                  <option value="照护师">照护师</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">负责区域 *</label>
                <input
                  type="text"
                  value={form.area}
                  onChange={e => setForm(f => ({ ...f, area: e.target.value }))}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="请输入负责区域"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">联系电话 *</label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="138-xxxx-xxxx"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">邮箱</label>
                <input
                  type="text"
                  value={form.email}
                  onChange={e => setForm(f => ({ ...f, email: e.target.value }))}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="name@gryby.com"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">入职日期</label>
                <input
                  type="date"
                  value={form.joinDate}
                  onChange={e => setForm(f => ({ ...f, joinDate: e.target.value }))}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => { setShowAddModal(false); setForm(EMPTY_FORM); }}
                className="px-4 py-2 text-sm text-gray-500 hover:text-gray-700"
              >
                取消
              </button>
              <button
                onClick={handleAdd}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700"
              >
                确认添加
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default WcTeamPage;
