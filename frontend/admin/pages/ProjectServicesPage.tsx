import React, { useState } from 'react';
import {
  Plus, Search, X, Edit2, Package, Star, Shield, Clock, Users, CheckCircle, XCircle, Trash2
} from 'lucide-react';

// ---- Types ----------------------------------------------------------------

type ServiceCategory = '陪诊陪护' | '健康咨询' | '上门护理' | '康复理疗' | '心理咨询' | '其他';
type PriceType = 'fixed' | 'tiered' | 'custom';

interface ServicePackage {
  id: string;
  code: string;
  name: string;
  category: ServiceCategory;
  priceType: PriceType;
  basePrice: number;
  description: string;
  features: string[];
  rating: number;
  monthlyUsers: number;
  badges: string[];
  enabled: boolean;
  sortOrder: number;
}

// ---- Mock Data ------------------------------------------------------------

const INITIAL_PACKAGES: ServicePackage[] = [
  {
    id: '1',
    code: 'SVC_ESCORT_BASIC',
    name: '基础陪诊服务',
    category: '陪诊陪护',
    priceType: 'fixed',
    basePrice: 298,
    description: '全程陪同，协助挂号、候诊、取药',
    features: ['全程陪同', '协助挂号', '候诊陪护', '取药代办'],
    rating: 4.8,
    monthlyUsers: 89,
    badges: ['最受欢迎', '持证上岗'],
    enabled: true,
    sortOrder: 1,
  },
  {
    id: '2',
    code: 'SVC_ESCORT_PREMIUM',
    name: '深度陪护服务',
    category: '陪诊陪护',
    priceType: 'fixed',
    basePrice: 498,
    description: '专业护理人员，含病情沟通与家属反馈',
    features: ['专业护理人员', '病情沟通', '家属反馈', '医嘱解读'],
    rating: 4.9,
    monthlyUsers: 56,
    badges: ['专业首选', '持证上岗'],
    enabled: true,
    sortOrder: 2,
  },
  {
    id: '3',
    code: 'SVC_CONSULT_ONLINE',
    name: '在线健康咨询',
    category: '健康咨询',
    priceType: 'fixed',
    basePrice: 99,
    description: '专业医生在线解答健康问题',
    features: ['专业医生', '24小时响应', '无限次咨询', '健康档案'],
    rating: 4.7,
    monthlyUsers: 234,
    badges: ['高性价比'],
    enabled: true,
    sortOrder: 3,
  },
  {
    id: '4',
    code: 'SVC_HOME_NURSING',
    name: '上门护理服务',
    category: '上门护理',
    priceType: 'tiered',
    basePrice: 380,
    description: '专业护士上门提供护理服务',
    features: ['持证护士', '上门服务', '专业设备', '服务报告'],
    rating: 4.9,
    monthlyUsers: 45,
    badges: ['专业认证', '7天退款'],
    enabled: true,
    sortOrder: 4,
  },
  {
    id: '5',
    code: 'SVC_REHAB_PHYSIO',
    name: '康复理疗服务',
    category: '康复理疗',
    priceType: 'tiered',
    basePrice: 450,
    description: '专业康复师提供理疗服务',
    features: ['康复师', '个性化方案', '进度跟踪', '效果评估'],
    rating: 4.8,
    monthlyUsers: 32,
    badges: ['专业认证'],
    enabled: true,
    sortOrder: 5,
  },
];

// ---- Sub-components -------------------------------------------------------

const CATEGORY_COLORS: Record<ServiceCategory, string> = {
  '陪诊陪护': 'bg-purple-500',
  '健康咨询': 'bg-blue-500',
  '上门护理': 'bg-emerald-500',
  '康复理疗': 'bg-orange-500',
  '心理咨询': 'bg-pink-500',
  '其他': 'bg-gray-400',
};

const PRICE_TYPE_LABELS: Record<PriceType, string> = {
  fixed: '固定价格',
  tiered: '分级定价',
  custom: '自定义',
};

const BoolIcon: React.FC<{ value: boolean }> = ({ value }) =>
  value
    ? <CheckCircle className="w-4 h-4 text-emerald-500" />
    : <XCircle className="w-4 h-4 text-gray-300" />;

// ---- Package Form Modal ---------------------------------------------------

interface PackageFormModalProps {
  initialPackage?: ServicePackage;
  onSave: (pkg: ServicePackage) => void;
  onClose: () => void;
}

const ALL_CATEGORIES: ServiceCategory[] = ['陪诊陪护', '健康咨询', '上门护理', '康复理疗', '心理咨询', '其他'];
const ALL_PRICE_TYPES: PriceType[] = ['fixed', 'tiered', 'custom'];

const PackageFormModal: React.FC<PackageFormModalProps> = ({ initialPackage, onSave, onClose }) => {
  const isEdit = !!initialPackage;
  const [form, setForm] = useState<ServicePackage>(
    initialPackage || {
      id: Date.now().toString(),
      code: '',
      name: '',
      category: '陪诊陪护',
      priceType: 'fixed',
      basePrice: 0,
      description: '',
      features: [],
      rating: 4.5,
      monthlyUsers: 0,
      badges: [],
      enabled: true,
      sortOrder: 0,
    }
  );

  const [featureInput, setFeatureInput] = useState('');
  const [badgeInput, setBadgeInput] = useState('');

  const addFeature = () => {
    const f = featureInput.trim();
    if (f && !form.features.includes(f)) {
      setForm(prev => ({ ...prev, features: [...prev.features, f] }));
      setFeatureInput('');
    }
  };

  const removeFeature = (f: string) => {
    setForm(prev => ({ ...prev, features: prev.features.filter(x => x !== f) }));
  };

  const addBadge = () => {
    const b = badgeInput.trim();
    if (b && !form.badges.includes(b)) {
      setForm(prev => ({ ...prev, badges: [...prev.badges, b] }));
      setBadgeInput('');
    }
  };

  const removeBadge = (b: string) => {
    setForm(prev => ({ ...prev, badges: prev.badges.filter(x => x !== b) }));
  };

  const handleSave = () => {
    if (!form.code.trim() || !form.name.trim()) return;
    onSave(form);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl mx-4 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between shrink-0">
          <h3 className="text-base font-black text-gray-900">
            {isEdit ? `编辑服务包 · ${initialPackage.code}` : '新增服务包'}
          </h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Content */}
        <div className="px-6 py-5 space-y-4 overflow-y-auto flex-1">
          {/* Code + Name */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wide">服务编码 *</label>
              <input
                className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                placeholder="SVC_XXX_XXX"
                value={form.code}
                onChange={e => setForm(f => ({ ...f, code: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wide">服务名称 *</label>
              <input
                className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="服务包名称"
                value={form.name}
                onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              />
            </div>
          </div>

          {/* Category + Price Type */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wide">服务类别</label>
              <select
                className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={form.category}
                onChange={e => setForm(f => ({ ...f, category: e.target.value as ServiceCategory }))}
              >
                {ALL_CATEGORIES.map(c => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wide">定价类型</label>
              <select
                className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={form.priceType}
                onChange={e => setForm(f => ({ ...f, priceType: e.target.value as PriceType }))}
              >
                {ALL_PRICE_TYPES.map(p => <option key={p} value={p}>{PRICE_TYPE_LABELS[p]}</option>)}
              </select>
            </div>
          </div>

          {/* Base Price */}
          <div>
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wide">基础价格（元）</label>
            <input
              type="number"
              min={0}
              className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={form.basePrice}
              onChange={e => setForm(f => ({ ...f, basePrice: Number(e.target.value) }))}
            />
          </div>

          {/* Description */}
          <div>
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wide">服务描述</label>
            <textarea
              rows={2}
              className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              placeholder="简要描述该服务包的内容..."
              value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
            />
          </div>

          {/* Features */}
          <div>
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wide">服务特性</label>
            <div className="mt-1 flex gap-2">
              <input
                className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="输入特性后回车添加..."
                value={featureInput}
                onChange={e => setFeatureInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addFeature(); } }}
              />
              <button onClick={addFeature}
                className="px-3 py-2 bg-gray-100 rounded-lg text-xs font-bold text-gray-600 hover:bg-gray-200 transition-colors">
                添加
              </button>
            </div>
            {form.features.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {form.features.map(f => (
                  <span key={f} className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 text-blue-700 rounded-full text-xs font-bold">
                    {f}
                    <button onClick={() => removeFeature(f)} className="hover:text-red-500 transition-colors">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Badges */}
          <div>
            <label className="text-xs font-bold text-gray-500 uppercase tracking-wide">服务标签</label>
            <div className="mt-1 flex gap-2">
              <input
                className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="输入标签后回车添加..."
                value={badgeInput}
                onChange={e => setBadgeInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addBadge(); } }}
              />
              <button onClick={addBadge}
                className="px-3 py-2 bg-gray-100 rounded-lg text-xs font-bold text-gray-600 hover:bg-gray-200 transition-colors">
                添加
              </button>
            </div>
            {form.badges.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {form.badges.map(b => (
                  <span key={b} className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-50 text-purple-700 rounded-full text-xs font-bold">
                    {b}
                    <button onClick={() => removeBadge(b)} className="hover:text-red-500 transition-colors">
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Rating + Monthly Users */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wide">评分（1-5）</label>
              <input
                type="number"
                min={1}
                max={5}
                step={0.1}
                className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={form.rating}
                onChange={e => setForm(f => ({ ...f, rating: Number(e.target.value) }))}
              />
            </div>
            <div>
              <label className="text-xs font-bold text-gray-500 uppercase tracking-wide">本月使用人数</label>
              <input
                type="number"
                min={0}
                className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={form.monthlyUsers}
                onChange={e => setForm(f => ({ ...f, monthlyUsers: Number(e.target.value) }))}
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between shrink-0">
          <p className="text-xs text-gray-400">* 表示必填项</p>
          <div className="flex gap-3">
            <button onClick={onClose}
              className="px-4 py-2 text-sm font-bold text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors">
              取消
            </button>
            <button onClick={handleSave}
              disabled={!form.code.trim() || !form.name.trim()}
              className="px-4 py-2 text-sm font-bold bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
              {isEdit ? '保存修改' : '添加服务包'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ---- Main Page ------------------------------------------------------------

const CATEGORIES_ALL = ['全部', '陪诊陪护', '健康咨询', '上门护理', '康复理疗', '心理咨询', '其他'] as const;

const ProjectServicesPage: React.FC = () => {
  const [packages, setPackages] = useState<ServicePackage[]>(INITIAL_PACKAGES);
  const [categoryFilter, setCategoryFilter] = useState<string>('全部');
  const [search, setSearch] = useState('');
  const [showNewModal, setShowNewModal] = useState(false);
  const [editingPackage, setEditingPackage] = useState<ServicePackage | null>(null);

  const filtered = packages.filter(pkg => {
    if (categoryFilter !== '全部' && pkg.category !== categoryFilter) return false;
    if (search && !pkg.name.includes(search) && !pkg.code.includes(search)) return false;
    return true;
  });

  const handleAddPackage = (pkg: ServicePackage) => {
    setPackages(prev => [...prev, pkg]);
    setShowNewModal(false);
  };

  const handleEditPackage = (pkg: ServicePackage) => {
    setPackages(prev => prev.map(p => p.id === pkg.id ? pkg : p));
    setEditingPackage(null);
  };

  const handleDeletePackage = (id: string) => {
    if (confirm('确定要删除这个服务包吗？')) {
      setPackages(prev => prev.filter(p => p.id !== id));
    }
  };

  const stats = [
    { label: '服务包总数', value: String(packages.length), sub: `已启用 ${packages.filter(p => p.enabled).length} 个`, badge: null },
    { label: '本月总使用', value: String(packages.reduce((sum, p) => sum + p.monthlyUsers, 0)), sub: '较上月 +12%', badge: 'green' },
    { label: '平均评分', value: (packages.reduce((sum, p) => sum + p.rating, 0) / packages.length).toFixed(1), sub: '用户满意度', badge: null },
    { label: '待上线', value: String(packages.filter(p => !p.enabled).length), sub: '草稿服务包', badge: packages.filter(p => !p.enabled).length > 0 ? 'amber' : null },
  ];

  return (
    <div className="p-6 space-y-5">
      {/* Page Header */}
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-xl font-black text-gray-900">项目服务包</h2>
          <p className="text-sm text-gray-400 mt-0.5">配置本城市项目启用的服务包及参数</p>
        </div>
        <button
          onClick={() => setShowNewModal(true)}
          className="flex items-center gap-2 bg-blue-600 text-white rounded-lg px-4 py-2 text-sm font-bold hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          新增服务包
        </button>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-4 gap-4">
        {stats.map(({ label, value, sub, badge }) => (
          <div key={label} className="bg-white rounded-xl shadow-sm border border-gray-100 px-5 py-4">
            <p className="text-xs text-gray-400 font-medium">{label}</p>
            <div className="flex items-center gap-2 mt-1">
              <p className="text-2xl font-black text-gray-900">{value}</p>
              {badge === 'green' && (
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-green-100 text-green-700">增长</span>
              )}
              {badge === 'amber' && (
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-700">待处理</span>
              )}
            </div>
            <p className="text-xs text-gray-400 mt-0.5">{sub}</p>
          </div>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 px-5 py-4">
        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            {CATEGORIES_ALL.map(c => (
              <button key={c} onClick={() => setCategoryFilter(c)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${categoryFilter === c ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}>
                {c}
              </button>
            ))}
          </div>

          <div className="ml-auto flex items-center gap-2 border border-gray-200 rounded-lg px-3 py-2">
            <Search className="w-4 h-4 text-gray-400" />
            <input
              className="text-sm outline-none w-40 placeholder:text-gray-400"
              placeholder="搜索服务包..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              {['服务编码', '服务名称', '类别', '定价', '评分', '本月使用', '状态', '操作'].map(col => (
                <th key={col} className="px-4 py-3 text-left text-xs font-bold text-gray-400 uppercase tracking-wider whitespace-nowrap">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {filtered.map(pkg => (
              <tr key={pkg.id} className="hover:bg-gray-50 transition-colors">
                <td className="px-4 py-3">
                  <span className="font-mono text-xs text-gray-500">{pkg.code}</span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full shrink-0 ${CATEGORY_COLORS[pkg.category]}`} />
                    <div>
                      <p className="text-sm font-medium text-gray-900">{pkg.name}</p>
                      {pkg.badges.length > 0 && (
                        <div className="flex gap-1 mt-0.5">
                          {pkg.badges.map(b => (
                            <span key={b} className="px-1.5 py-0.5 bg-purple-50 text-purple-600 rounded text-[10px] font-bold">{b}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span className="text-xs text-gray-600">{pkg.category}</span>
                </td>
                <td className="px-4 py-3">
                  <div>
                    <p className="text-sm font-bold text-gray-900">¥{pkg.basePrice}</p>
                    <p className="text-[10px] text-gray-400">{PRICE_TYPE_LABELS[pkg.priceType]}</p>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    <span className="text-sm font-bold text-gray-700">{pkg.rating}</span>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1 text-sm text-gray-700">
                    <Users className="w-3.5 h-3.5 text-gray-400" />
                    {pkg.monthlyUsers}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <BoolIcon value={pkg.enabled} />
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setEditingPackage(pkg)}
                      className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 font-medium transition-colors"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      编辑
                    </button>
                    <button
                      onClick={() => handleDeletePackage(pkg.id)}
                      className="flex items-center gap-1 text-xs text-red-500 hover:text-red-700 font-medium transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      删除
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <div className="py-16 text-center">
            <Package className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-400 text-sm">未找到匹配的服务包</p>
          </div>
        )}
      </div>

      {/* New Package Modal */}
      {showNewModal && (
        <PackageFormModal onSave={handleAddPackage} onClose={() => setShowNewModal(false)} />
      )}

      {/* Edit Package Modal */}
      {editingPackage && (
        <PackageFormModal initialPackage={editingPackage} onSave={handleEditPackage} onClose={() => setEditingPackage(null)} />
      )}
    </div>
  );
};

export default ProjectServicesPage;
