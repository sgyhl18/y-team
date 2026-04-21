// frontend/admin/pages/LtcCaregiversPage.tsx
import React, { useState } from 'react';
import { UserCog, Star, X, CheckSquare, Square } from 'lucide-react';
import { getLtcCaregivers, createLtcCaregiver, LtcCaregiverItem } from '../api';
import { DataLevelBadge } from '../../shared/DataLevelBadge';
import { EMPTY_MESSAGES, EmptyView, ErrorView, LoadingView } from '../../shared/StateViews';

const ORG_OPTIONS = [
  '爱心护理院（杨浦）',
  '暖阳长护（虹口）',
  '福星护理中心',
  '其他',
];

const SPECIALTY_OPTIONS = [
  '生活照护', '失能老人护理', '康复护理', '压疮护理', '认知症照护',
  '老年护理', '基础护理', '心理支持', '临终关怀', '家庭氧疗',
  '口腔护理', '管饲护理', '导尿管护理', '康复训练协助', '记忆训练',
  '静脉留置针', '慢病辅助护理', '偏瘫护理', '体位转移', '清洁护理',
];

interface NewCaregiverForm {
  name: string;
  phone: string;
  org: string;
  specialties: string[];
  available: boolean;
  rating: number;
}

const EMPTY_FORM: NewCaregiverForm = {
  name: '',
  phone: '',
  org: '',
  specialties: [],
  available: true,
  rating: 4.5,
};

const LtcCaregiversPage: React.FC = () => {
  const [caregivers, setCaregivers] = React.useState<LtcCaregiverItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');
  const [selectedCaregiver, setSelectedCaregiver] = useState<LtcCaregiverItem | null>(null);
  const [toast, setToast] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [form, setForm] = useState<NewCaregiverForm>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<Partial<Record<keyof NewCaregiverForm, string>>>({});

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2000);
  };

  React.useEffect(() => {
    setLoading(true);
    setError('');
    getLtcCaregivers()
      .then(setCaregivers)
      .catch((e: any) => setError(e.message || '加载失败'))
      .finally(() => setLoading(false));
  }, []);

  const active = caregivers.filter(c => c.available);

  const toggleSpecialty = (s: string) => {
    setForm(prev => ({
      ...prev,
      specialties: prev.specialties.includes(s)
        ? prev.specialties.filter(x => x !== s)
        : [...prev.specialties, s],
    }));
  };

  const validateForm = (): boolean => {
    const errors: Partial<Record<keyof NewCaregiverForm, string>> = {};
    if (!form.name.trim()) errors.name = '请填写姓名';
    if (!form.phone.trim()) {
      errors.phone = '请填写联系电话';
    } else if (!/^1[3-9]\d{9}$/.test(form.phone.trim())) {
      errors.phone = '请输入有效的手机号码';
    }
    if (form.specialties.length === 0) errors.specialties = '请至少选择一项专长技能';
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = () => {
    if (!validateForm()) return;
    const newCaregiver: LtcCaregiverItem = {
      id: caregivers.length + 1,
      name: form.name.trim(),
      phone: form.phone.trim(),
      org: form.org || '其他',
      specialties: form.specialties,
      available: form.available,
      activeOrders: 0,
      rating: form.rating,
    };
    setCaregivers(prev => [...prev, newCaregiver]);
    setShowAddModal(false);
    setForm(EMPTY_FORM);
    setFormErrors({});
    showToast('照护师新增成功');
    createLtcCaregiver({
      name: newCaregiver.name,
      phone: newCaregiver.phone,
      org: newCaregiver.org,
      specialties: newCaregiver.specialties,
      available: newCaregiver.available,
      rating: newCaregiver.rating,
    }).catch(() => {/* optimistic update already applied */});
  };

  const handleCloseModal = () => {
    setShowAddModal(false);
    setForm(EMPTY_FORM);
    setFormErrors({});
  };

  return (
    <div className="p-8 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-gray-900">照护团队管理</h1>
            <DataLevelBadge level="real" />
          </div>
          <p className="text-sm text-gray-500 mt-1">管理照护师资质、分配和绩效</p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700"
        >
          + 新增照护师
        </button>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
          <p className="text-sm text-gray-500">在职照护师</p>
          <p className="text-3xl font-bold mt-1 text-green-600">{loading ? '...' : active.length}</p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
          <p className="text-sm text-gray-500">本月派单总数</p>
          <p className="text-3xl font-bold mt-1 text-blue-600">
            {loading ? '...' : caregivers.reduce((s, c) => s + c.activeOrders, 0)}
          </p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
          <p className="text-sm text-gray-500">平均评分</p>
          <p className="text-3xl font-bold mt-1 text-purple-600">
            {loading || caregivers.length === 0
              ? '...'
              : (caregivers.reduce((s, c) => s + c.rating, 0) / caregivers.length).toFixed(1)}
          </p>
        </div>
      </div>

      {loading ? (
        <LoadingView text="正在加载通用列表" />
      ) : error ? (
        <ErrorView text="通用列表加载失败，请刷新重试" />
      ) : caregivers.length === 0 ? (
        <EmptyView text={EMPTY_MESSAGES.admin.lists} />
      ) : (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                {['照护师', '联系电话', '所属机构', '当前派单数', '评分', '状态', '操作'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {caregivers.map(c => (
                <tr key={c.id} className="hover:bg-gray-50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center">
                        <UserCog className="w-4 h-4 text-emerald-600" />
                      </div>
                      <div>
                        <p className="font-medium text-gray-900">{c.name}</p>
                        <p className="text-xs text-gray-400">#{c.id}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-600">{c.phone || '-'}</td>
                  <td className="px-4 py-3 text-gray-600 text-xs">{c.org || '-'}</td>
                  <td className="px-4 py-3 text-gray-700">{c.activeOrders} 单</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <Star className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400" />
                      <span className="text-gray-700">{c.rating}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                      c.available ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
                    }`}>
                      {c.available ? '在职' : '休假'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => setSelectedCaregiver(c)}
                      className="text-blue-600 hover:underline text-xs"
                    >
                      查看详情
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Toast banner */}
      {toast && (
        <div className="fixed top-5 right-5 z-50 bg-blue-600 text-white px-5 py-3 rounded-xl shadow-lg text-sm font-semibold">
          {toast}
        </div>
      )}

      {/* Add caregiver modal */}
      {showAddModal && (
        <>
          <div className="fixed inset-0 bg-black/40 z-50" onClick={handleCloseModal} />
          <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
            <div
              className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 pointer-events-auto max-h-[90vh] flex flex-col"
              onClick={e => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
                <h3 className="text-lg font-bold text-gray-900">新增照护师</h3>
                <button onClick={handleCloseModal} className="text-gray-400 hover:text-gray-600">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Body */}
              <div className="overflow-y-auto px-6 py-5 space-y-5 flex-1">
                {/* 姓名 */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    姓名 <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="请输入照护师姓名"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  {formErrors.name && <p className="text-xs text-red-500 mt-1">{formErrors.name}</p>}
                </div>

                {/* 联系电话 */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    联系电话 <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={e => setForm(prev => ({ ...prev, phone: e.target.value }))}
                    placeholder="请输入手机号码"
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  {formErrors.phone && <p className="text-xs text-red-500 mt-1">{formErrors.phone}</p>}
                </div>

                {/* 所属机构 */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">所属机构</label>
                  <select
                    value={form.org}
                    onChange={e => setForm(prev => ({ ...prev, org: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                  >
                    <option value="">请选择机构</option>
                    {ORG_OPTIONS.map(o => (
                      <option key={o} value={o}>{o}</option>
                    ))}
                  </select>
                </div>

                {/* 专长技能 */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    专长技能 <span className="text-red-500">*</span>
                    <span className="text-xs text-gray-400 font-normal ml-1">（可多选）</span>
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {SPECIALTY_OPTIONS.map(s => {
                      const checked = form.specialties.includes(s);
                      return (
                        <button
                          key={s}
                          type="button"
                          onClick={() => toggleSpecialty(s)}
                          className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs border transition-colors text-left ${
                            checked
                              ? 'bg-blue-50 border-blue-300 text-blue-700'
                              : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
                          }`}
                        >
                          {checked
                            ? <CheckSquare className="w-3.5 h-3.5 shrink-0" />
                            : <Square className="w-3.5 h-3.5 shrink-0" />
                          }
                          {s}
                        </button>
                      );
                    })}
                  </div>
                  {formErrors.specialties && <p className="text-xs text-red-500 mt-1">{formErrors.specialties}</p>}
                </div>

                {/* 在岗状态 */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">在岗状态</label>
                  <div className="flex gap-4">
                    {[{ label: '在职', value: true }, { label: '休假', value: false }].map(opt => (
                      <label key={opt.label} className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                        <input
                          type="radio"
                          name="available"
                          checked={form.available === opt.value}
                          onChange={() => setForm(prev => ({ ...prev, available: opt.value }))}
                          className="accent-blue-600"
                        />
                        {opt.label}
                      </label>
                    ))}
                  </div>
                </div>

                {/* 初始评分 */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    初始评分
                    <span className="text-xs text-gray-400 font-normal ml-1">（1.0 – 5.0）</span>
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="number"
                      min={1.0}
                      max={5.0}
                      step={0.1}
                      value={form.rating}
                      onChange={e => setForm(prev => ({ ...prev, rating: parseFloat(e.target.value) || 4.5 }))}
                      className="w-28 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <div className="flex items-center gap-1 text-gray-600">
                      <Star className="w-4 h-4 text-yellow-400 fill-yellow-400" />
                      <span className="text-sm">{form.rating.toFixed(1)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="flex gap-3 px-6 py-4 border-t border-gray-100">
                <button
                  onClick={handleCloseModal}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 text-sm rounded-lg hover:bg-gray-50"
                >
                  取消
                </button>
                <button
                  onClick={handleSubmit}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 font-medium"
                >
                  提交登记
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Detail modal */}
      {selectedCaregiver && (
        <>
          <div
            className="fixed inset-0 bg-black/30 z-50"
            onClick={() => setSelectedCaregiver(null)}
          />
          <div className="fixed bottom-0 left-1/2 -translate-x-1/2 bg-white rounded-t-2xl p-6 z-50 w-full max-w-lg shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-gray-900">照护师详情</h3>
              <button
                onClick={() => setSelectedCaregiver(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">姓名</span>
                <span className="font-semibold text-gray-900">{selectedCaregiver.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">资质编号</span>
                <span className="font-mono text-gray-700">#{selectedCaregiver.id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">联系方式</span>
                <span className="text-gray-700">{selectedCaregiver.phone || '-'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">所属机构</span>
                <span className="text-gray-700">{selectedCaregiver.org || '-'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">专长</span>
                <span className="text-gray-700">{(selectedCaregiver.specialties ?? []).join('、')}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">在岗状态</span>
                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                  selectedCaregiver.available ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
                }`}>
                  {selectedCaregiver.available ? '在职' : '休假'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">当前派单数</span>
                <span className="text-gray-700">{selectedCaregiver.activeOrders} 单</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-500">评分</span>
                <span className="flex items-center gap-1 text-gray-700">
                  <Star className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400" />
                  {selectedCaregiver.rating}
                </span>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default LtcCaregiversPage;
