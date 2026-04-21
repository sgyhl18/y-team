import React, { useState, useEffect } from 'react';
import {
  ShieldCheck, Plus, Trash2, Save, ChevronRight, ToggleLeft, ToggleRight,
  AlertCircle, Loader2, CheckSquare, Square, Star
} from 'lucide-react';
import {
  getInsuranceProducts,
  getAllInsuranceProducts,
  createInsuranceProduct,
  updateInsuranceProduct,
  deleteInsuranceProduct,
  addProductCoverage,
  deleteProductCoverage,
  addProductTask,
  deleteProductTask,
  addProductFaq,
  deleteProductFaq,
  getUpgradeGateConfig,
  ProductFullDto,
  InsuranceProduct,
  ProductCoverage,
  ProductHealthTask,
  ProductFaq,
} from '../api';
import { DataLevelBadge } from '../../shared/DataLevelBadge';
import { EmptyView, ErrorView, LoadingView, EMPTY_MESSAGES } from '../../shared/StateViews';

// ─── Constants ────────────────────────────────────────────────────────────────

const THEME_COLORS = [
  { value: 'blue',    label: '蓝色',   cls: 'bg-blue-500' },
  { value: 'emerald', label: '绿色',   cls: 'bg-emerald-500' },
  { value: 'orange',  label: '橙色',   cls: 'bg-orange-500' },
  { value: 'sky',     label: '天蓝',   cls: 'bg-sky-500' },
  { value: 'violet',  label: '紫色',   cls: 'bg-violet-500' },
];

const THEME_BORDER: Record<string, string> = {
  blue:    'border-l-blue-500',
  emerald: 'border-l-emerald-500',
  orange:  'border-l-orange-500',
  sky:     'border-l-sky-500',
  violet:  'border-l-violet-500',
};

const THEME_DOT: Record<string, string> = {
  blue:    'bg-blue-500',
  emerald: 'bg-emerald-500',
  orange:  'bg-orange-500',
  sky:     'bg-sky-500',
  violet:  'bg-violet-500',
};

type DetailTab = 'basic' | 'coverages' | 'tasks' | 'faqs' | 'upgrade';

// ─── Empty states ─────────────────────────────────────────────────────────────

const emptyProduct = (): InsuranceProduct => ({
  productCode: '',
  name: '',
  badge: '',
  themeColor: 'blue',
  priceLabel: '',
  priceMin: undefined,
  tagline: '',
  description: '',
  enabled: true,
  sortOrder: 0,
  insuranceCompany: '',
  ageRange: '',
  coveragePeriod: '',
  healthMgmtServices: '',
  rateTableJson: '',
  drugCatalogName: '',
  productType: 'SH_COMMERCIAL',
});

const emptyCoverage = (): ProductCoverage => ({
  name: '',
  amount: '',
  pct: '',
  isHighlight: false,
  sortOrder: 0,
  deductible: '',
  coverageNotes: '',
});

// ─── Rate Table Display ───────────────────────────────────────────────────────

interface RateBand { label: string; rate?: string; insured?: string; uninsured?: string; }
interface RateTier { tierName: string; bands: RateBand[]; }

const RateTableDisplay: React.FC<{ json?: string }> = ({ json }) => {
  if (!json) return <span className="text-gray-400 text-xs">—</span>;
  try {
    const data = JSON.parse(json);
    if (data.type === 'pending') return (
      <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">待定</span>
    );
    if (data.type === 'fixed') return (
      <div className="flex items-center gap-2">
        <span className="text-base font-bold text-emerald-600">{data.rate}</span>
        <span className="text-xs text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">固定费率</span>
      </div>
    );
    if (data.type === 'age_bands') return (
      <table className="w-full text-xs border-collapse">
        <thead>
          <tr className="bg-indigo-50">
            <th className="px-2 py-1.5 text-left text-indigo-600 font-semibold border border-indigo-100">投保年龄</th>
            <th className="px-2 py-1.5 text-right text-indigo-600 font-semibold border border-indigo-100">年费率</th>
          </tr>
        </thead>
        <tbody>
          {(data.bands as RateBand[]).map((band, i) => (
            <tr key={i} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
              <td className="px-2 py-1.5 border border-gray-200 text-gray-700">{band.label}</td>
              <td className="px-2 py-1.5 border border-gray-200 text-right font-semibold text-gray-900">{band.rate}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
    if (data.type === 'multi_tier') return (
      <div className="space-y-3">
        {(data.tiers as RateTier[]).map((tier, ti) => (
          <div key={ti}>
            <p className="text-xs font-bold text-gray-600 mb-1">{tier.tierName}</p>
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-indigo-50">
                  <th className="px-2 py-1 text-left text-indigo-600 font-semibold border border-indigo-100">年龄</th>
                  <th className="px-2 py-1 text-right text-indigo-600 font-semibold border border-indigo-100">医保参保</th>
                  <th className="px-2 py-1 text-right text-indigo-600 font-semibold border border-indigo-100">未参保</th>
                </tr>
              </thead>
              <tbody>
                {tier.bands.map((band, bi) => (
                  <tr key={bi} className={bi % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                    <td className="px-2 py-1 border border-gray-200 text-gray-700">{band.label}</td>
                    <td className="px-2 py-1 border border-gray-200 text-right font-semibold text-gray-900">{band.insured}</td>
                    <td className="px-2 py-1 border border-gray-200 text-right text-gray-700">{band.uninsured}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    );
    return <span className="text-xs text-gray-400">未知格式</span>;
  } catch {
    return <span className="text-xs text-red-400">JSON解析失败</span>;
  }
};

const emptyTask = (): ProductHealthTask => ({
  taskName: '',
  frequency: '',
  unlocksBenefit: '',
  sortOrder: 0,
});

const emptyFaq = (): ProductFaq => ({
  question: '',
  answer: '',
  sortOrder: 0,
});

// ─── Sub-components ───────────────────────────────────────────────────────────

interface LabelProps { children: React.ReactNode }
const Label: React.FC<LabelProps> = ({ children }) => (
  <label className="block text-xs font-semibold text-gray-600 mb-1">{children}</label>
);

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {}
const Input: React.FC<InputProps> = (props) => (
  <input
    {...props}
    className={`w-full border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-400 ${props.className ?? ''}`}
  />
);

interface TextAreaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {}
const TextArea: React.FC<TextAreaProps> = (props) => (
  <textarea
    {...props}
    className={`w-full border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-400 resize-none ${props.className ?? ''}`}
  />
);

// ─── Main Component ───────────────────────────────────────────────────────────

const InsuranceProductsPage: React.FC = () => {
  const [libraryTab, setLibraryTab] = useState<'project' | 'platform'>('project');
  const [products, setProducts]     = useState<ProductFullDto[]>([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<number | 'new' | null>(null);
  const [detailTab, setDetailTab]   = useState<DetailTab>('basic');
  const [saving, setSaving]         = useState(false);
  const [saveError, setSaveError]   = useState<string | null>(null);
  const [productTypeFilter, setProductTypeFilter] = useState<'all' | 'SH_COMMERCIAL' | 'BJ_COMMERCIAL' | 'HN_COMMERCIAL' | 'LEGACY'>('all');

  // Basic form state
  const [form, setForm] = useState<InsuranceProduct>(emptyProduct());

  // Sub-item add forms
  const [newCoverage, setNewCoverage] = useState<ProductCoverage>(emptyCoverage());
  const [newTask, setNewTask]         = useState<ProductHealthTask>(emptyTask());
  const [newFaq, setNewFaq]           = useState<ProductFaq>(emptyFaq());
  // Sub-item pending state (for operations before product is saved)
  const [subLoading, setSubLoading] = useState(false);

  // ── Load ──────────────────────────────────────────────────────────────────

  useEffect(() => {
    setLoading(true);
    setSelectedId(null);
    const loader = libraryTab === 'platform' ? getAllInsuranceProducts() : getInsuranceProducts();
    loader
      .then(data => setProducts(data))
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  }, [libraryTab]);

  // ── Derived selected product ──────────────────────────────────────────────

  const selectedProduct: ProductFullDto | null =
    selectedId === 'new' ? null
    : selectedId !== null ? (products.find(p => p.id === selectedId) ?? null)
    : null;

  // ── Handlers ──────────────────────────────────────────────────────────────

  const handleSelectProduct = (product: ProductFullDto) => {
    setSelectedId(product.id!);
    setDetailTab('basic');
    setSaveError(null);
    setForm({
      productCode:         product.productCode,
      name:                product.name,
      badge:               product.badge ?? '',
      themeColor:          product.themeColor ?? 'blue',
      priceLabel:          product.priceLabel ?? '',
      priceMin:            product.priceMin,
      tagline:             product.tagline ?? '',
      description:         product.description ?? '',
      enabled:             product.enabled ?? true,
      sortOrder:           product.sortOrder ?? 0,
      insuranceCompany:    product.insuranceCompany ?? '',
      ageRange:            product.ageRange ?? '',
      coveragePeriod:      product.coveragePeriod ?? '',
      healthMgmtServices:  product.healthMgmtServices ?? '',
      rateTableJson:       product.rateTableJson ?? '',
      drugCatalogName:     product.drugCatalogName ?? '',
      productType:         product.productType ?? 'SH_COMMERCIAL',
    });
  };

  const handleNewProduct = () => {
    setSelectedId('new');
    setDetailTab('basic');
    setSaveError(null);
    setForm(emptyProduct());
  };

  const handleSaveBasic = async () => {
    if (!form.productCode.trim() || !form.name.trim()) {
      setSaveError('产品编码和产品名称为必填项');
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      if (selectedId === 'new') {
        const created = await createInsuranceProduct(form);
        setProducts(prev => [...prev, created]);
        setSelectedId(created.id!);
      } else if (selectedId !== null) {
        const updated = await updateInsuranceProduct(selectedId, form);
        setProducts(prev => prev.map(p => p.id === selectedId ? updated : p));
      }
    } catch (err: any) {
      setSaveError(err.message ?? '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async (id: number) => {
    if (!window.confirm('确定删除该保险产品？')) return;
    try {
      await deleteInsuranceProduct(id);
      setProducts(prev => prev.filter(p => p.id !== id));
      if (selectedId === id) {
        setSelectedId(null);
      }
    } catch (err: any) {
      alert('删除失败: ' + err.message);
    }
  };

  const handleToggleEnabled = (product: ProductFullDto) => {
    const updated = { ...product, enabled: !product.enabled };
    updateInsuranceProduct(product.id!, updated)
      .then(res => setProducts(prev => prev.map(p => p.id === product.id ? res : p)))
      .catch(err => alert('操作失败: ' + err.message));
    // Optimistic
    setProducts(prev => prev.map(p => p.id === product.id ? { ...p, enabled: !p.enabled } : p));
    if (selectedId === product.id) {
      setForm(f => ({ ...f, enabled: !f.enabled }));
    }
  };

  // ── Coverage handlers ──────────────────────────────────────────────────────

  const handleAddCoverage = async () => {
    if (!newCoverage.name.trim() || selectedId === 'new' || selectedId === null) return;
    setSubLoading(true);
    try {
      const created = await addProductCoverage(selectedId, newCoverage);
      setProducts(prev => prev.map(p =>
        p.id === selectedId
          ? { ...p, coverages: [...(p.coverages ?? []), created] }
          : p
      ));
      setNewCoverage(emptyCoverage());
    } catch (err: any) {
      alert('添加失败: ' + err.message);
    } finally {
      setSubLoading(false);
    }
  };

  const handleDeleteCoverage = async (covId: number) => {
    if (selectedId === 'new' || selectedId === null) return;
    try {
      await deleteProductCoverage(selectedId, covId);
      setProducts(prev => prev.map(p =>
        p.id === selectedId
          ? { ...p, coverages: (p.coverages ?? []).filter(c => c.id !== covId) }
          : p
      ));
    } catch (err: any) {
      alert('删除失败: ' + err.message);
    }
  };

  // ── Task handlers ──────────────────────────────────────────────────────────

  const handleAddTask = async () => {
    if (!newTask.taskName.trim() || selectedId === 'new' || selectedId === null) return;
    setSubLoading(true);
    try {
      const created = await addProductTask(selectedId, newTask);
      setProducts(prev => prev.map(p =>
        p.id === selectedId
          ? { ...p, tasks: [...(p.tasks ?? []), created] }
          : p
      ));
      setNewTask(emptyTask());
    } catch (err: any) {
      alert('添加失败: ' + err.message);
    } finally {
      setSubLoading(false);
    }
  };

  const handleDeleteTask = async (taskId: number) => {
    if (selectedId === 'new' || selectedId === null) return;
    try {
      await deleteProductTask(selectedId, taskId);
      setProducts(prev => prev.map(p =>
        p.id === selectedId
          ? { ...p, tasks: (p.tasks ?? []).filter(t => t.id !== taskId) }
          : p
      ));
    } catch (err: any) {
      alert('删除失败: ' + err.message);
    }
  };

  // ── FAQ handlers ───────────────────────────────────────────────────────────

  const handleAddFaq = async () => {
    if (!newFaq.question.trim() || !newFaq.answer.trim() || selectedId === 'new' || selectedId === null) return;
    setSubLoading(true);
    try {
      const created = await addProductFaq(selectedId, newFaq);
      setProducts(prev => prev.map(p =>
        p.id === selectedId
          ? { ...p, faqs: [...(p.faqs ?? []), created] }
          : p
      ));
      setNewFaq(emptyFaq());
    } catch (err: any) {
      alert('添加失败: ' + err.message);
    } finally {
      setSubLoading(false);
    }
  };

  const handleDeleteFaq = async (faqId: number) => {
    if (selectedId === 'new' || selectedId === null) return;
    try {
      await deleteProductFaq(selectedId, faqId);
      setProducts(prev => prev.map(p =>
        p.id === selectedId
          ? { ...p, faqs: (p.faqs ?? []).filter(f => f.id !== faqId) }
          : p
      ));
    } catch (err: any) {
      alert('删除失败: ' + err.message);
    }
  };

  // ─── Render ───────────────────────────────────────────────────────────────

  const isNewMode = selectedId === 'new';
  const hasSelection = selectedId !== null;

  const filteredProducts = productTypeFilter === 'all'
    ? products
    : products.filter(p => p.productType === productTypeFilter);

  // Reset filter when switching library tabs (avoid showing 0-count filter)
  useEffect(() => { setProductTypeFilter('all'); }, [libraryTab]);

  const detailTabs: { key: DetailTab; label: string }[] = [
    { key: 'basic',     label: '基本信息' },
    { key: 'coverages', label: '保障责任' },
    { key: 'tasks',     label: '健康任务' },
    { key: 'faqs',      label: '常见问题' },
    { key: 'upgrade',   label: '续保升级达标' },
  ];

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-black text-gray-900">保险产品库</h2>
            <DataLevelBadge level="seed" />
          </div>
          <p className="text-sm text-gray-400 mt-0.5">管理保险产品基本信息、保障责任、健康任务与常见问题</p>
        </div>
        <div className="flex items-center gap-3">
          {/* Library tab: project vs platform */}
          <div className="flex bg-gray-100 rounded-lg p-0.5 gap-0.5">
            {([['project', '项目产品库'], ['platform', '平台产品库']] as const).map(([val, label]) => (
              <button
                key={val}
                onClick={() => setLibraryTab(val)}
                className={`text-xs px-3 py-1.5 rounded-md font-semibold transition-colors ${
                  libraryTab === val ? 'bg-white text-indigo-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            onClick={handleNewProduct}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 transition-colors"
          >
            <Plus className="w-4 h-4" /> 新增产品
          </button>
        </div>
      </div>

      {/* Error banner */}
      {/* Two-panel layout */}
      <div className="flex gap-5 items-start">

        {/* ── Left: product list ────────────────────────────────────────────── */}
        <div className="w-72 shrink-0 space-y-2">

          {/* Product type filter */}
          <div className="flex gap-1 flex-wrap">
            {(libraryTab === 'platform'
              ? (['all', 'SH_COMMERCIAL', 'BJ_COMMERCIAL', 'HN_COMMERCIAL', 'LEGACY'] as const)
              : (['all', 'SH_COMMERCIAL', 'BJ_COMMERCIAL', 'HN_COMMERCIAL', 'LEGACY'] as const)
            ).map(val => {
              const labels: Record<string, string> = {
                all: '全部',
                SH_COMMERCIAL: '上海',
                BJ_COMMERCIAL: '北京',
                HN_COMMERCIAL: '湖南',
                LEGACY: '旧版',
              };
              const count = val === 'all' ? products.length : products.filter(p => p.productType === val).length;
              if (count === 0 && val !== 'all') return null;
              return (
                <button
                  key={val}
                  onClick={() => setProductTypeFilter(val as any)}
                  className={`text-xs px-3 py-1 rounded-full font-semibold transition-colors ${
                    productTypeFilter === val
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white border border-gray-200 text-gray-500 hover:border-indigo-300'
                  }`}
                >
                  {labels[val]} ({count})
                </button>
              );
            })}
          </div>

          {loading ? (
            <LoadingView text="正在加载保障信息" />
          ) : error ? (
            <ErrorView text="保障信息加载失败，请刷新重试" />
          ) : filteredProducts.length === 0 ? (
            <EmptyView text={EMPTY_MESSAGES.admin.configs} />
          ) : (
            filteredProducts.map(product => {
              const borderCls = THEME_BORDER[product.themeColor ?? 'blue'] ?? 'border-l-gray-400';
              const dotCls    = THEME_DOT[product.themeColor ?? 'blue']    ?? 'bg-gray-400';
              const isActive  = selectedId === product.id;

              return (
                <div
                  key={product.id}
                  onClick={() => handleSelectProduct(product)}
                  className={`bg-white rounded-xl border-l-4 border border-gray-100 px-4 py-3 cursor-pointer transition-all ${borderCls} ${
                    isActive ? 'ring-2 ring-indigo-400 shadow-md' : 'hover:shadow-sm'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-gray-900 truncate">{product.name}</span>
                        {product.badge && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                            {product.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-gray-400 mt-0.5 font-mono">{product.productCode}</p>
                      <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                        {product.priceLabel && (
                          <span className="text-xs text-gray-500">{product.priceLabel}</span>
                        )}
                        {product.productType && (
                          <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                            product.productType === 'SH_COMMERCIAL' ? 'bg-blue-50 text-blue-600'
                            : product.productType === 'BJ_COMMERCIAL' ? 'bg-red-50 text-red-600'
                            : product.productType === 'HN_COMMERCIAL' ? 'bg-green-50 text-green-600'
                            : 'bg-gray-100 text-gray-400'
                          }`}>
                            {product.productType === 'SH_COMMERCIAL' ? '上海'
                              : product.productType === 'BJ_COMMERCIAL' ? '北京'
                              : product.productType === 'HN_COMMERCIAL' ? '湖南'
                              : '旧版'}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <button
                        onClick={e => { e.stopPropagation(); handleToggleEnabled(product); }}
                        className="text-gray-400 hover:text-indigo-600 transition-colors"
                        title={product.enabled ? '点击禁用' : '点击启用'}
                      >
                        {product.enabled
                          ? <ToggleRight className="w-5 h-5 text-indigo-500" />
                          : <ToggleLeft className="w-5 h-5" />
                        }
                      </button>
                      <button
                        onClick={e => { e.stopPropagation(); handleDeleteProduct(product.id!); }}
                        className="text-gray-300 hover:text-red-500 transition-colors"
                        title="删除产品"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between mt-2">
                    <div className="flex items-center gap-1">
                      <span className={`w-2 h-2 rounded-full ${dotCls}`} />
                      <span className="text-[10px] text-gray-400">
                        {product.enabled ? '已启用' : '已禁用'}
                      </span>
                    </div>
                    <ChevronRight className={`w-3.5 h-3.5 transition-colors ${isActive ? 'text-indigo-500' : 'text-gray-300'}`} />
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* ── Right: detail panel ───────────────────────────────────────────── */}
        {hasSelection ? (
          <div className="flex-1 bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
            {/* Panel header */}
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-gray-900 text-base">
                  {isNewMode ? '新增保险产品' : selectedProduct?.name ?? '编辑产品'}
                </h3>
                {!isNewMode && selectedProduct && (
                  <p className="text-xs text-gray-400 font-mono mt-0.5">{selectedProduct.productCode}</p>
                )}
              </div>
              <ShieldCheck className="w-5 h-5 text-indigo-400" />
            </div>

            {/* Detail tabs */}
            {!isNewMode && (
              <div className="flex gap-1 px-6 pt-4 border-b border-gray-100">
                {detailTabs.map(tab => (
                  <button
                    key={tab.key}
                    onClick={() => setDetailTab(tab.key)}
                    className={`px-4 py-2 text-xs font-bold rounded-t-lg border-b-2 transition-all -mb-px ${
                      detailTab === tab.key
                        ? 'border-indigo-500 text-indigo-600 bg-indigo-50'
                        : 'border-transparent text-gray-500 hover:text-gray-800'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}

            <div className="p-6 space-y-5">

              {/* ── Tab: basic ───────────────────────────────────────────────── */}
              {(isNewMode || detailTab === 'basic') && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>产品名称 *</Label>
                      <Input
                        value={form.name}
                        onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                        placeholder="如：沪动保"
                      />
                    </div>
                    <div>
                      <Label>产品编码 *</Label>
                      <Input
                        value={form.productCode}
                        onChange={e => setForm(f => ({ ...f, productCode: e.target.value }))}
                        placeholder="如：hudongbao"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>标签 (badge)</Label>
                      <Input
                        value={form.badge ?? ''}
                        onChange={e => setForm(f => ({ ...f, badge: e.target.value }))}
                        placeholder="如：推荐 / NEW"
                      />
                    </div>
                    <div>
                      <Label>主题色</Label>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        {THEME_COLORS.map(c => (
                          <button
                            key={c.value}
                            type="button"
                            onClick={() => setForm(f => ({ ...f, themeColor: c.value }))}
                            title={c.label}
                            className={`w-7 h-7 rounded-full ${c.cls} transition-all ${
                              form.themeColor === c.value ? 'ring-2 ring-offset-2 ring-gray-400 scale-110' : 'opacity-60 hover:opacity-100'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>价格标签 (price_label)</Label>
                      <Input
                        value={form.priceLabel ?? ''}
                        onChange={e => setForm(f => ({ ...f, priceLabel: e.target.value }))}
                        placeholder="如：最低 298 元/年"
                      />
                    </div>
                    <div>
                      <Label>最低价格 (元)</Label>
                      <Input
                        type="number"
                        value={form.priceMin ?? ''}
                        onChange={e => setForm(f => ({ ...f, priceMin: e.target.value ? Number(e.target.value) : undefined }))}
                        placeholder="如：298"
                      />
                    </div>
                  </div>

                  <div>
                    <Label>标语 (tagline)</Label>
                    <Input
                      value={form.tagline ?? ''}
                      onChange={e => setForm(f => ({ ...f, tagline: e.target.value }))}
                      placeholder="简短的宣传语"
                    />
                  </div>

                  <div>
                    <Label>描述 (description)</Label>
                    <TextArea
                      rows={3}
                      value={form.description ?? ''}
                      onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                      placeholder="产品详细描述"
                    />
                  </div>

                  {/* ── 上海项目扩展字段 ─────────────────────────────── */}
                  <div className="pt-2 border-t border-gray-100">
                    <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">承保信息</p>
                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <Label>承保公司</Label>
                        <Input
                          value={form.insuranceCompany ?? ''}
                          onChange={e => setForm(f => ({ ...f, insuranceCompany: e.target.value }))}
                          placeholder="如：平安健康险"
                        />
                      </div>
                      <div>
                        <Label>投保年龄</Label>
                        <Input
                          value={form.ageRange ?? ''}
                          onChange={e => setForm(f => ({ ...f, ageRange: e.target.value }))}
                          placeholder="如：18-75岁"
                        />
                      </div>
                      <div>
                        <Label>保障期限</Label>
                        <Input
                          value={form.coveragePeriod ?? ''}
                          onChange={e => setForm(f => ({ ...f, coveragePeriod: e.target.value }))}
                          placeholder="如：1年期"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <Label>健管服务</Label>
                    <TextArea
                      rows={2}
                      value={form.healthMgmtServices ?? ''}
                      onChange={e => setForm(f => ({ ...f, healthMgmtServices: e.target.value }))}
                      placeholder="如：专属就医绿通、检验报告智能解读"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>药品目录名称</Label>
                      <Input
                        value={form.drugCatalogName ?? ''}
                        onChange={e => setForm(f => ({ ...f, drugCatalogName: e.target.value }))}
                        placeholder="如：沪惠保药品目录 (87条)"
                      />
                    </div>
                    <div>
                      <Label>产品类型</Label>
                      <select
                        value={form.productType ?? 'SH_COMMERCIAL'}
                        onChange={e => setForm(f => ({ ...f, productType: e.target.value }))}
                        className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-indigo-400"
                      >
                        <option value="SH_COMMERCIAL">上海项目 (SH_COMMERCIAL)</option>
                        <option value="LEGACY">旧版 (LEGACY)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <Label>费率表 JSON</Label>
                    <TextArea
                      rows={4}
                      value={form.rateTableJson ?? ''}
                      onChange={e => setForm(f => ({ ...f, rateTableJson: e.target.value }))}
                      placeholder={'{"type":"fixed","rate":"129元"}'}
                      className="font-mono text-xs"
                    />
                    {form.rateTableJson && (
                      <div className="mt-2 p-3 bg-gray-50 rounded-lg border border-gray-200">
                        <p className="text-[10px] text-gray-400 uppercase tracking-wider mb-2">费率表预览</p>
                        <RateTableDisplay json={form.rateTableJson} />
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label>排序权重</Label>
                      <Input
                        type="number"
                        value={form.sortOrder ?? 0}
                        onChange={e => setForm(f => ({ ...f, sortOrder: Number(e.target.value) }))}
                      />
                    </div>
                    <div className="flex items-end pb-2">
                      <button
                        type="button"
                        onClick={() => setForm(f => ({ ...f, enabled: !f.enabled }))}
                        className="flex items-center gap-2 text-sm font-semibold text-gray-700"
                      >
                        {form.enabled
                          ? <ToggleRight className="w-6 h-6 text-indigo-500" />
                          : <ToggleLeft className="w-6 h-6 text-gray-400" />
                        }
                        {form.enabled ? '已启用' : '已禁用'}
                      </button>
                    </div>
                  </div>

                  {saveError && (
                    <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 rounded-lg px-3 py-2 text-sm">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{saveError}</span>
                    </div>
                  )}

                  <div className="flex justify-end pt-2">
                    <button
                      onClick={handleSaveBasic}
                      disabled={saving}
                      className="flex items-center gap-2 px-5 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                      {isNewMode ? '创建产品' : '保存基本信息'}
                    </button>
                  </div>
                </div>
              )}

              {/* ── Tab: coverages ────────────────────────────────────────────── */}
              {!isNewMode && detailTab === 'coverages' && selectedProduct && (
                <div className="space-y-4">
                  {/* Existing coverages */}
                  <div className="space-y-2">
                    {(selectedProduct.coverages ?? []).length === 0 ? (
                      <p className="text-sm text-gray-400 text-center py-6">暂无保障责任</p>
                    ) : (
                      (selectedProduct.coverages ?? []).map(cov => (
                        <div
                          key={cov.id}
                          className="bg-gray-50 rounded-xl px-4 py-3 border border-gray-100"
                        >
                          <div className="flex items-start gap-3">
                            <div className="flex-1 min-w-0 grid grid-cols-3 gap-3">
                              <div>
                                <p className="text-xs text-gray-400 mb-0.5">责任名称</p>
                                <p className="text-sm font-semibold text-gray-800 flex items-center gap-1">
                                  {cov.isHighlight && <Star className="w-3 h-3 text-amber-400 fill-amber-400" />}
                                  {cov.name}
                                </p>
                              </div>
                              <div>
                                <p className="text-xs text-gray-400 mb-0.5">保额</p>
                                <p className="text-sm text-gray-700">{cov.amount || '—'}</p>
                              </div>
                              <div>
                                <p className="text-xs text-gray-400 mb-0.5">赔付比例</p>
                                <p className="text-sm text-gray-700">{cov.pct || '—'}</p>
                              </div>
                            </div>
                            <button
                              onClick={() => handleDeleteCoverage(cov.id!)}
                              className="text-gray-300 hover:text-red-500 transition-colors shrink-0 mt-1"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                          {(cov.deductible || cov.coverageNotes) && (
                            <div className="grid grid-cols-2 gap-3 mt-2 pt-2 border-t border-gray-200">
                              {cov.deductible && (
                                <div>
                                  <p className="text-[10px] text-gray-400 mb-0.5">免赔额</p>
                                  <p className="text-xs text-orange-600 font-medium">{cov.deductible}</p>
                                </div>
                              )}
                              {cov.coverageNotes && (
                                <div className={cov.deductible ? '' : 'col-span-2'}>
                                  <p className="text-[10px] text-gray-400 mb-0.5">特别说明</p>
                                  <p className="text-xs text-gray-600">{cov.coverageNotes}</p>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>

                  {/* Add coverage form */}
                  <div className="border border-dashed border-indigo-200 rounded-xl p-4 bg-indigo-50/40 space-y-3">
                    <p className="text-xs font-bold text-indigo-600 uppercase tracking-wider">新增保障责任</p>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="col-span-3 sm:col-span-1">
                        <Label>责任名称 *</Label>
                        <Input
                          value={newCoverage.name}
                          onChange={e => setNewCoverage(c => ({ ...c, name: e.target.value }))}
                          placeholder="如：住院医疗"
                        />
                      </div>
                      <div>
                        <Label>保额</Label>
                        <Input
                          value={newCoverage.amount ?? ''}
                          onChange={e => setNewCoverage(c => ({ ...c, amount: e.target.value }))}
                          placeholder="如：100 万"
                        />
                      </div>
                      <div>
                        <Label>赔付比例</Label>
                        <Input
                          value={newCoverage.pct ?? ''}
                          onChange={e => setNewCoverage(c => ({ ...c, pct: e.target.value }))}
                          placeholder="如：80%"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label>免赔额</Label>
                        <Input
                          value={newCoverage.deductible ?? ''}
                          onChange={e => setNewCoverage(c => ({ ...c, deductible: e.target.value }))}
                          placeholder="如：¥1,500/年"
                        />
                      </div>
                      <div>
                        <Label>特别说明</Label>
                        <Input
                          value={newCoverage.coverageNotes ?? ''}
                          onChange={e => setNewCoverage(c => ({ ...c, coverageNotes: e.target.value }))}
                          placeholder="如：含特需门诊"
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => setNewCoverage(c => ({ ...c, isHighlight: !c.isHighlight }))}
                        className="flex items-center gap-1.5 text-sm text-gray-600"
                      >
                        {newCoverage.isHighlight
                          ? <CheckSquare className="w-4 h-4 text-indigo-500" />
                          : <Square className="w-4 h-4 text-gray-400" />
                        }
                        重点保障项
                      </button>
                      <button
                        onClick={handleAddCoverage}
                        disabled={subLoading || !newCoverage.name.trim()}
                        className="flex items-center gap-1.5 px-4 py-1.5 bg-indigo-600 text-white text-xs font-bold rounded-lg hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                      >
                        {subLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                        添加
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* ── Tab: tasks ────────────────────────────────────────────────── */}
              {!isNewMode && detailTab === 'tasks' && selectedProduct && (
                <div className="space-y-4">
                  {/* Existing tasks */}
                  <div className="space-y-2">
                    {(selectedProduct.tasks ?? []).length === 0 ? (
                      <p className="text-sm text-gray-400 text-center py-6">暂无健康任务</p>
                    ) : (
                      (selectedProduct.tasks ?? []).map(task => (
                        <div
                          key={task.id}
                          className="flex items-center gap-3 bg-gray-50 rounded-xl px-4 py-3 border border-gray-100"
                        >
                          <div className="flex-1 min-w-0 grid grid-cols-3 gap-3">
                            <div>
                              <p className="text-xs text-gray-400 mb-0.5">任务名称</p>
                              <p className="text-sm font-semibold text-gray-800">{task.taskName}</p>
                            </div>
                            <div>
                              <p className="text-xs text-gray-400 mb-0.5">频率</p>
                              <p className="text-sm text-gray-700">{task.frequency || '—'}</p>
                            </div>
                            <div>
                              <p className="text-xs text-gray-400 mb-0.5">解锁权益</p>
                              <p className="text-sm text-gray-700">{task.unlocksBenefit || '—'}</p>
                            </div>
                          </div>
                          <button
                            onClick={() => handleDeleteTask(task.id!)}
                            className="text-gray-300 hover:text-red-500 transition-colors shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Add task form */}
                  <div className="border border-dashed border-indigo-200 rounded-xl p-4 bg-indigo-50/40 space-y-3">
                    <p className="text-xs font-bold text-indigo-600 uppercase tracking-wider">新增健康任务</p>
                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <Label>任务名称 *</Label>
                        <Input
                          value={newTask.taskName}
                          onChange={e => setNewTask(t => ({ ...t, taskName: e.target.value }))}
                          placeholder="如：每日步数打卡"
                        />
                      </div>
                      <div>
                        <Label>频率</Label>
                        <Input
                          value={newTask.frequency ?? ''}
                          onChange={e => setNewTask(t => ({ ...t, frequency: e.target.value }))}
                          placeholder="如：每日"
                        />
                      </div>
                      <div>
                        <Label>解锁权益</Label>
                        <Input
                          value={newTask.unlocksBenefit ?? ''}
                          onChange={e => setNewTask(t => ({ ...t, unlocksBenefit: e.target.value }))}
                          placeholder="如：折扣优惠"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <button
                        onClick={handleAddTask}
                        disabled={subLoading || !newTask.taskName.trim()}
                        className="flex items-center gap-1.5 px-4 py-1.5 bg-indigo-600 text-white text-xs font-bold rounded-lg hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                      >
                        {subLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                        添加
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* ── Tab: faqs ─────────────────────────────────────────────────── */}
              {!isNewMode && detailTab === 'faqs' && selectedProduct && (
                <div className="space-y-4">
                  {/* Existing FAQs */}
                  <div className="space-y-2">
                    {(selectedProduct.faqs ?? []).length === 0 ? (
                      <p className="text-sm text-gray-400 text-center py-6">暂无常见问题</p>
                    ) : (
                      (selectedProduct.faqs ?? []).map(faq => (
                        <div
                          key={faq.id}
                          className="bg-gray-50 rounded-xl px-4 py-3 border border-gray-100 flex gap-3"
                        >
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-gray-800">{faq.question}</p>
                            <p className="text-xs text-gray-500 mt-1 leading-relaxed">{faq.answer}</p>
                          </div>
                          <button
                            onClick={() => handleDeleteFaq(faq.id!)}
                            className="text-gray-300 hover:text-red-500 transition-colors shrink-0 mt-0.5"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Add FAQ form */}
                  <div className="border border-dashed border-indigo-200 rounded-xl p-4 bg-indigo-50/40 space-y-3">
                    <p className="text-xs font-bold text-indigo-600 uppercase tracking-wider">新增常见问题</p>
                    <div>
                      <Label>问题 *</Label>
                      <Input
                        value={newFaq.question}
                        onChange={e => setNewFaq(f => ({ ...f, question: e.target.value }))}
                        placeholder="用户常见问题"
                      />
                    </div>
                    <div>
                      <Label>回答 *</Label>
                      <TextArea
                        rows={3}
                        value={newFaq.answer}
                        onChange={e => setNewFaq(f => ({ ...f, answer: e.target.value }))}
                        placeholder="详细解答"
                      />
                    </div>
                    <div className="flex justify-end">
                      <button
                        onClick={handleAddFaq}
                        disabled={subLoading || !newFaq.question.trim() || !newFaq.answer.trim()}
                        className="flex items-center gap-1.5 px-4 py-1.5 bg-indigo-600 text-white text-xs font-bold rounded-lg hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                      >
                        {subLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                        添加
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* ── Tab: upgrade ─────────────────────────────────────────────── */}
              {!isNewMode && detailTab === 'upgrade' && selectedProduct && (() => {
                const cfg = getUpgradeGateConfig(selectedProduct.productCode);
                if (!cfg) {
                  return (
                    <div className="flex flex-col items-center justify-center py-16 text-gray-400">
                      <ShieldCheck className="w-10 h-10 mb-3 opacity-20" />
                      <p className="text-sm font-semibold">该产品暂未配置续保升级达标规则</p>
                      <p className="text-xs mt-1">仅专病防治险、升级学平险/沪儿保、高端医疗险支持续保升级</p>
                    </div>
                  );
                }
                const GATE_STYLE: Record<string, { bg: string; border: string; badge: string; dot: string; label: string }> = {
                  HARD:  { bg: 'bg-red-50',    border: 'border-red-200',   badge: 'bg-red-100 text-red-700',    dot: 'bg-red-500',    label: '硬门控' },
                  SOFT:  { bg: 'bg-amber-50',  border: 'border-amber-200', badge: 'bg-amber-100 text-amber-700', dot: 'bg-amber-500',  label: '软指标' },
                  EXTRA: { bg: 'bg-green-50',  border: 'border-green-200', badge: 'bg-green-100 text-green-700', dot: 'bg-green-600',  label: '附加条件' },
                };
                return (
                  <div className="space-y-5">
                    {/* Header */}
                    <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4">
                      <p className="text-xs font-bold text-indigo-700 mb-1">适用人群</p>
                      <p className="text-sm text-indigo-800 font-semibold">{cfg.populationLabel}</p>
                      <p className="text-xs text-indigo-600 mt-2">
                        <span className="font-bold">升级目标：</span>{cfg.targetProductName}
                      </p>
                      <p className="text-[10px] text-indigo-500 mt-1.5 leading-relaxed">{cfg.policyTimingNote}</p>
                    </div>

                    {/* Logic note */}
                    <div className="flex items-center gap-2 text-xs text-gray-500 bg-gray-50 rounded-lg px-3 py-2">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 text-gray-400" />
                      <span>所有门控为 <strong>AND 串联逻辑</strong>——缺一不升级。硬门控无容错，软指标有一定容忍度。</span>
                    </div>

                    {/* Gate list */}
                    <div className="space-y-3">
                      {cfg.gates.map((gate, idx) => {
                        const s = GATE_STYLE[gate.gateType];
                        return (
                          <div key={idx} className={`rounded-xl border p-4 ${s.bg} ${s.border}`}>
                            <div className="flex items-start gap-3">
                              <span className={`mt-0.5 w-1.5 h-1.5 rounded-full shrink-0 ${s.dot}`} style={{ marginTop: 6 }} />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap mb-1">
                                  <span className="text-sm font-bold text-gray-800">{gate.label}</span>
                                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${s.badge}`}>{s.label}</span>
                                </div>
                                <p className="text-xs text-gray-600 leading-relaxed">{gate.description}</p>
                                <p className="text-[10px] text-gray-400 mt-1.5">
                                  <span className="font-semibold">数据来源：</span>{gate.dataSource}
                                </p>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Stats placeholder */}
                    <div className="border border-dashed border-gray-200 rounded-xl p-4 text-center text-gray-400">
                      <p className="text-xs font-semibold">历史达标率统计</p>
                      <p className="text-[10px] mt-1">待接入真实数据后展示（Mock 演示阶段暂空）</p>
                    </div>
                  </div>
                );
              })()}

            </div>
          </div>
        ) : (
          /* Empty detail state */
          <div className="flex-1 bg-white rounded-xl border border-gray-100 flex flex-col items-center justify-center py-24 text-gray-400">
            <ShieldCheck className="w-12 h-12 mb-4 opacity-20" />
            <p className="text-sm font-semibold">选择左侧产品进行编辑</p>
            <p className="text-xs mt-1">或点击右上角「新增产品」</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default InsuranceProductsPage;
