import React, { useState, useEffect } from 'react';
import {
  Target, Plus, Trash2, Pencil, ToggleLeft, ToggleRight,
  AlertCircle, Loader2, X, CheckSquare, Square, Save, Tag, ChevronDown, ChevronUp
} from 'lucide-react';
import {
  getAudienceRules,
  createAudienceRule,
  updateAudienceRule,
  deleteAudienceRule,
  toggleAudienceRule,
  getInsuranceProducts,
  getAudienceTags,
  createAudienceTag,
  deleteAudienceTag,
  AudienceRule,
  AudienceTag,
  InsuranceProduct,
} from '../api';
import { DataLevelBadge } from '../../shared/DataLevelBadge';
import { EmptyView, ErrorView, LoadingView, EMPTY_MESSAGES } from '../../shared/StateViews';

// ─── Types ────────────────────────────────────────────────────────────────────

interface ConditionsShape {
  ageMin?: number;
  ageMax?: number;
  gender?: string;
  insuranceType?: string;
  tags?: string[];
}

interface FormState {
  ruleName: string;
  description: string;
  ageMin: string;
  ageMax: string;
  gender: string;
  insuranceType: string;
  tags: string[];
  productCodes: string[];
  priority: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const INSURANCE_TYPES = [
  { value: '',         label: '不限' },
  { value: 'employee', label: '职工医保' },
  { value: 'resident', label: '居民医保' },
];

const GENDER_OPTIONS = [
  { value: '',       label: '不限' },
  { value: 'male',   label: '男' },
  { value: 'female', label: '女' },
];

const FALLBACK_PRODUCT_CODES = ['A1', 'A2', 'A3', 'A4', 'hudongbao', 'xintuanxian'];

const CATEGORY_ORDER = ['健康状态', '慢性病', '重症', '特殊状态', '年龄段'];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function parseConditions(json?: string): ConditionsShape {
  if (!json) return {};
  try { return JSON.parse(json) as ConditionsShape; }
  catch { return {}; }
}

function buildConditionsJson(form: FormState): string {
  const conds: ConditionsShape = {};
  if (form.ageMin !== '') conds.ageMin = Number(form.ageMin);
  if (form.ageMax !== '') conds.ageMax = Number(form.ageMax);
  if (form.gender) conds.gender = form.gender;
  if (form.insuranceType) conds.insuranceType = form.insuranceType;
  if (form.tags.length > 0) conds.tags = form.tags;
  return JSON.stringify(conds);
}

function emptyForm(): FormState {
  return {
    ruleName: '', description: '', ageMin: '', ageMax: '',
    gender: '', insuranceType: '', tags: [], productCodes: [], priority: '0',
  };
}

function ruleToForm(rule: AudienceRule, allTags: AudienceTag[]): FormState {
  const conds = parseConditions(rule.conditionsJson);
  return {
    ruleName:      rule.ruleName,
    description:   rule.description ?? '',
    ageMin:        conds.ageMin != null ? String(conds.ageMin) : '',
    ageMax:        conds.ageMax != null ? String(conds.ageMax) : '',
    gender:        conds.gender ?? '',
    insuranceType: conds.insuranceType ?? '',
    tags:          conds.tags ?? [],
    productCodes:  rule.productCodes ? rule.productCodes.split(',').map(s => s.trim()).filter(Boolean) : [],
    priority:      rule.priority != null ? String(rule.priority) : '0',
  };
}

function groupTagsByCategory(tags: AudienceTag[]): Record<string, AudienceTag[]> {
  const grouped: Record<string, AudienceTag[]> = {};
  for (const tag of tags) {
    const cat = tag.category ?? '其他';
    if (!grouped[cat]) grouped[cat] = [];
    grouped[cat].push(tag);
  }
  return grouped;
}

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

// ─── Condition Badges ─────────────────────────────────────────────────────────

const ConditionBadges: React.FC<{ conditionsJson?: string; allTags: AudienceTag[] }> = ({ conditionsJson, allTags }) => {
  const conds = parseConditions(conditionsJson);
  const badges: { label: string; cls: string }[] = [];

  if (conds.ageMin != null || conds.ageMax != null) {
    const ageLabel = conds.ageMin != null && conds.ageMax != null
      ? `${conds.ageMin}–${conds.ageMax}岁`
      : conds.ageMin != null ? `≥${conds.ageMin}岁` : `≤${conds.ageMax}岁`;
    badges.push({ label: ageLabel, cls: 'bg-sky-100 text-sky-700' });
  }

  if (conds.gender) {
    badges.push({
      label: conds.gender === 'male' ? '男' : '女',
      cls: conds.gender === 'male' ? 'bg-blue-100 text-blue-700' : 'bg-pink-100 text-pink-700',
    });
  }

  if (conds.insuranceType) {
    const found = INSURANCE_TYPES.find(t => t.value === conds.insuranceType);
    badges.push({ label: found?.label ?? conds.insuranceType, cls: 'bg-violet-100 text-violet-700' });
  }

  if (conds.tags && conds.tags.length > 0) {
    conds.tags.forEach(tag => {
      const found = allTags.find(t => t.value === tag);
      badges.push({ label: found?.label ?? tag, cls: 'bg-emerald-100 text-emerald-700' });
    });
  }

  if (badges.length === 0) return <span className="text-xs text-gray-400">无条件（全量触达）</span>;

  return (
    <div className="flex flex-wrap gap-1">
      {badges.map((b, i) => (
        <span key={i} className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${b.cls}`}>{b.label}</span>
      ))}
    </div>
  );
};

// ─── Product Code Badges ──────────────────────────────────────────────────────

const ProductCodeBadges: React.FC<{ productCodes?: string }> = ({ productCodes }) => {
  if (!productCodes) return <span className="text-xs text-gray-400">—</span>;
  const codes = productCodes.split(',').map(s => s.trim()).filter(Boolean);
  if (codes.length === 0) return <span className="text-xs text-gray-400">—</span>;
  const COLOR_CYCLE = [
    'bg-indigo-100 text-indigo-700', 'bg-teal-100 text-teal-700',
    'bg-orange-100 text-orange-700', 'bg-pink-100 text-pink-700',
    'bg-amber-100 text-amber-700',   'bg-cyan-100 text-cyan-700',
  ];
  return (
    <div className="flex flex-wrap gap-1">
      {codes.map((code, i) => (
        <span key={code} className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${COLOR_CYCLE[i % COLOR_CYCLE.length]}`}>
          {code}
        </span>
      ))}
    </div>
  );
};

// ─── Tag Manager Panel ────────────────────────────────────────────────────────

interface TagManagerProps {
  tags: AudienceTag[];
  onTagsChange: (tags: AudienceTag[]) => void;
}

const TagManager: React.FC<TagManagerProps> = ({ tags, onTagsChange }) => {
  const [expanded, setExpanded]   = useState(false);
  const [newLabel, setNewLabel]   = useState('');
  const [newValue, setNewValue]   = useState('');
  const [newCat, setNewCat]       = useState('');
  const [saving, setSaving]       = useState(false);
  const [errMsg, setErrMsg]       = useState<string | null>(null);

  const grouped = groupTagsByCategory(tags);
  const orderedCats = [
    ...CATEGORY_ORDER.filter(c => grouped[c]),
    ...Object.keys(grouped).filter(c => !CATEGORY_ORDER.includes(c)),
  ];

  const handleAdd = async () => {
    if (!newLabel.trim() || !newValue.trim()) { setErrMsg('标签名称和标签值均为必填'); return; }
    setSaving(true); setErrMsg(null);
    try {
      const created = await createAudienceTag({
        value: newValue.trim(),
        label: newLabel.trim(),
        category: newCat.trim() || undefined,
        sortOrder: tags.length + 1,
      });
      onTagsChange([...tags, created]);
      setNewLabel(''); setNewValue(''); setNewCat('');
    } catch (e: any) {
      setErrMsg(e.message ?? '创建失败');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (tag: AudienceTag) => {
    if (!window.confirm(`确定删除标签「${tag.label}」？已使用该标签的规则不受影响。`)) return;
    try {
      await deleteAudienceTag(tag.id!);
      onTagsChange(tags.filter(t => t.id !== tag.id));
    } catch (e: any) {
      alert('删除失败: ' + e.message);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
      <button
        onClick={() => setExpanded(v => !v)}
        className="w-full flex items-center justify-between px-5 py-4 hover:bg-gray-50 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Tag className="w-4 h-4 text-indigo-500" />
          <span className="text-sm font-bold text-gray-800">人群标签库管理</span>
          <span className="text-xs text-gray-400 bg-gray-100 rounded-full px-2 py-0.5">{tags.length} 个标签</span>
        </div>
        {expanded ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
      </button>

      {expanded && (
        <div className="px-5 pb-5 space-y-4 border-t border-gray-100">

          {/* Existing tags by category */}
          <div className="space-y-3 pt-4">
            {orderedCats.map(cat => (
              <div key={cat}>
                <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">{cat}</p>
                <div className="flex flex-wrap gap-1.5">
                  {grouped[cat].map(tag => (
                    <div
                      key={tag.id}
                      className="flex items-center gap-1 bg-indigo-50 border border-indigo-100 rounded-full px-2.5 py-1 group"
                    >
                      <span className="text-xs font-semibold text-indigo-700">{tag.label}</span>
                      <span className="text-[10px] text-indigo-400 font-mono">({tag.value})</span>
                      <button
                        onClick={() => handleDelete(tag)}
                        className="ml-1 text-indigo-300 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
                        title="删除标签"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Add new tag */}
          <div className="border border-dashed border-indigo-200 rounded-xl p-4 bg-indigo-50/40 space-y-3">
            <p className="text-xs font-bold text-indigo-600 uppercase tracking-wider">新建人群标签</p>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Label>标签名称 *</Label>
                <Input
                  value={newLabel}
                  onChange={e => setNewLabel(e.target.value)}
                  placeholder="如：骨质疏松"
                />
              </div>
              <div>
                <Label>标签值（英文/拼音）*</Label>
                <Input
                  value={newValue}
                  onChange={e => setNewValue(e.target.value)}
                  placeholder="如：osteoporosis"
                />
              </div>
              <div>
                <Label>分类（可选）</Label>
                <Input
                  value={newCat}
                  onChange={e => setNewCat(e.target.value)}
                  placeholder="如：慢性病"
                  list="tag-cat-list"
                />
                <datalist id="tag-cat-list">
                  {CATEGORY_ORDER.map(c => <option key={c} value={c} />)}
                </datalist>
              </div>
            </div>
            {errMsg && (
              <div className="flex items-center gap-1.5 text-red-600 text-xs">
                <AlertCircle className="w-3.5 h-3.5" />{errMsg}
              </div>
            )}
            <div className="flex justify-end">
              <button
                onClick={handleAdd}
                disabled={saving || !newLabel.trim() || !newValue.trim()}
                className="flex items-center gap-1.5 px-4 py-1.5 bg-indigo-600 text-white text-xs font-bold rounded-lg hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                创建标签
              </button>
            </div>
          </div>

        </div>
      )}
    </div>
  );
};

// ─── Main Component ───────────────────────────────────────────────────────────

const InsuranceRulesPage: React.FC = () => {
  const [rules, setRules]               = useState<AudienceRule[]>([]);
  const [loading, setLoading]           = useState(true);
  const [error, setError]               = useState<string | null>(null);
  const [modalOpen, setModalOpen]       = useState(false);
  const [editingRule, setEditingRule]   = useState<AudienceRule | null>(null);
  const [form, setForm]                 = useState<FormState>(emptyForm());
  const [saving, setSaving]             = useState(false);
  const [saveError, setSaveError]       = useState<string | null>(null);
  const [availableProducts, setAvailableProducts] = useState<string[]>(FALLBACK_PRODUCT_CODES);
  const [allTags, setAllTags]           = useState<AudienceTag[]>([]);

  // ── Load ──────────────────────────────────────────────────────────────────

  useEffect(() => {
    Promise.all([
      getAudienceRules(),
      getInsuranceProducts().catch(() => [] as InsuranceProduct[]),
      getAudienceTags().catch(() => [] as AudienceTag[]),
    ])
      .then(([rulesData, productsData, tagsData]) => {
        setRules(rulesData);
        if (productsData.length > 0) {
          setAvailableProducts(productsData.map(p => p.productCode).filter(Boolean));
        }
        setAllTags(tagsData);
      })
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  // ── Modal helpers ─────────────────────────────────────────────────────────

  const openNewModal = () => {
    setEditingRule(null);
    setForm(emptyForm());
    setSaveError(null);
    setModalOpen(true);
  };

  const openEditModal = (rule: AudienceRule) => {
    setEditingRule(rule);
    setForm(ruleToForm(rule, allTags));
    setSaveError(null);
    setModalOpen(true);
  };

  const closeModal = () => { setModalOpen(false); setEditingRule(null); setSaveError(null); };

  // ── Handlers ──────────────────────────────────────────────────────────────

  const handleToggleTag = (tag: string) => {
    setForm(f => ({
      ...f,
      tags: f.tags.includes(tag) ? f.tags.filter(t => t !== tag) : [...f.tags, tag],
    }));
  };

  const handleToggleProduct = (code: string) => {
    setForm(f => ({
      ...f,
      productCodes: f.productCodes.includes(code)
        ? f.productCodes.filter(c => c !== code)
        : [...f.productCodes, code],
    }));
  };

  const handleSave = async () => {
    if (!form.ruleName.trim()) { setSaveError('规则名称为必填项'); return; }
    setSaving(true); setSaveError(null);

    const payload: AudienceRule = {
      ruleName:       form.ruleName.trim(),
      description:    form.description.trim() || undefined,
      conditionsJson: buildConditionsJson(form),
      productCodes:   form.productCodes.join(',') || undefined,
      priority:       form.priority !== '' ? Number(form.priority) : 0,
      enabled:        editingRule?.enabled ?? true,
    };

    try {
      if (editingRule?.id != null) {
        const updated = await updateAudienceRule(editingRule.id, payload);
        setRules(prev => prev.map(r => r.id === editingRule.id ? updated : r));
      } else {
        const created = await createAudienceRule(payload);
        setRules(prev => [...prev, created]);
      }
      closeModal();
    } catch (err: any) {
      setSaveError(err.message ?? '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (rule: AudienceRule) => {
    if (!window.confirm(`确定删除规则「${rule.ruleName}」？`)) return;
    try {
      await deleteAudienceRule(rule.id!);
      setRules(prev => prev.filter(r => r.id !== rule.id));
    } catch (err: any) {
      alert('删除失败: ' + err.message);
    }
  };

  const handleToggleEnabled = (rule: AudienceRule) => {
    setRules(prev => prev.map(r => r.id === rule.id ? { ...r, enabled: !r.enabled } : r));
    toggleAudienceRule(rule.id!)
      .then(updated => setRules(prev => prev.map(r => r.id === rule.id ? updated : r)))
      .catch(err => {
        setRules(prev => prev.map(r => r.id === rule.id ? { ...r, enabled: rule.enabled } : r));
        alert('操作失败: ' + err.message);
      });
  };

  const sortedRules = [...rules].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));

  // Tags grouped for the modal
  const tagGrouped = groupTagsByCategory(allTags);
  const tagOrderedCats = [
    ...CATEGORY_ORDER.filter(c => tagGrouped[c]),
    ...Object.keys(tagGrouped).filter(c => !CATEGORY_ORDER.includes(c)),
  ];

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-black text-gray-900">触达规则配置</h2>
            <DataLevelBadge level="seed" />
          </div>
          <p className="text-sm text-gray-400 mt-0.5">基于人群画像，配置保险产品的个性化触达规则</p>
        </div>
        <button
          onClick={openNewModal}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 transition-colors"
        >
          <Plus className="w-4 h-4" /> 新增规则
        </button>
      </div>

      {/* Rules table */}
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        {loading ? (
          <LoadingView text="正在加载配置规则" />
        ) : error ? (
          <ErrorView text="配置规则加载失败，请刷新重试" />
        ) : sortedRules.length === 0 ? (
          <EmptyView text={EMPTY_MESSAGES.admin.configs} />
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50">
                <th className="text-left px-5 py-3 text-xs font-bold text-gray-500 w-16">优先级</th>
                <th className="text-left px-5 py-3 text-xs font-bold text-gray-500">规则名称</th>
                <th className="text-left px-5 py-3 text-xs font-bold text-gray-500">适用条件</th>
                <th className="text-left px-5 py-3 text-xs font-bold text-gray-500">触达产品</th>
                <th className="text-left px-5 py-3 text-xs font-bold text-gray-500 w-20">状态</th>
                <th className="text-left px-5 py-3 text-xs font-bold text-gray-500 w-28">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {sortedRules.map(rule => (
                <tr key={rule.id} className="hover:bg-gray-50/60 transition-colors">
                  <td className="px-5 py-4">
                    <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 text-xs font-black">
                      {rule.priority ?? 0}
                    </span>
                  </td>
                  <td className="px-5 py-4 min-w-0">
                    <p className="font-semibold text-gray-900 truncate">{rule.ruleName}</p>
                    {rule.description && (
                      <p className="text-xs text-gray-400 mt-0.5 truncate max-w-[180px]">{rule.description}</p>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <ConditionBadges conditionsJson={rule.conditionsJson} allTags={allTags} />
                  </td>
                  <td className="px-5 py-4">
                    <ProductCodeBadges productCodes={rule.productCodes} />
                  </td>
                  <td className="px-5 py-4">
                    <button
                      onClick={() => handleToggleEnabled(rule)}
                      className="flex items-center gap-1.5 text-xs font-semibold"
                    >
                      {rule.enabled
                        ? <ToggleRight className="w-5 h-5 text-indigo-500" />
                        : <ToggleLeft className="w-5 h-5 text-gray-400" />
                      }
                      <span className={rule.enabled ? 'text-indigo-600' : 'text-gray-400'}>
                        {rule.enabled ? '启用' : '禁用'}
                      </span>
                    </button>
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => openEditModal(rule)}
                        className="text-gray-400 hover:text-indigo-600 transition-colors p-1 rounded hover:bg-indigo-50"
                        title="编辑"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(rule)}
                        className="text-gray-400 hover:text-red-500 transition-colors p-1 rounded hover:bg-red-50"
                        title="删除"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Tag Manager */}
      {!loading && (
        <TagManager tags={allTags} onTagsChange={setAllTags} />
      )}

      {/* ── Modal ──────────────────────────────────────────────────────────── */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={closeModal}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
            onClick={e => e.stopPropagation()}
          >
            {/* Modal header */}
            <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 sticky top-0 bg-white rounded-t-2xl z-10">
              <div>
                <h3 className="font-bold text-gray-900 text-base">
                  {editingRule ? '编辑触达规则' : '新增触达规则'}
                </h3>
                <p className="text-xs text-gray-400 mt-0.5">配置人群条件与对应推荐产品</p>
              </div>
              <button onClick={closeModal} className="text-gray-400 hover:text-gray-600 p-2 rounded-lg hover:bg-gray-100 transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-6 py-5 space-y-5">

              {/* Basic info */}
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2 sm:col-span-1">
                  <Label>规则名称 *</Label>
                  <Input
                    value={form.ruleName}
                    onChange={e => setForm(f => ({ ...f, ruleName: e.target.value }))}
                    placeholder="如：老年慢病专属推荐"
                  />
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <Label>优先级（数字越大越优先）</Label>
                  <Input
                    type="number"
                    value={form.priority}
                    onChange={e => setForm(f => ({ ...f, priority: e.target.value }))}
                  />
                </div>
                <div className="col-span-2">
                  <Label>规则描述</Label>
                  <Input
                    value={form.description}
                    onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                    placeholder="简要描述此规则的用途"
                  />
                </div>
              </div>

              {/* Conditions */}
              <div className="border border-gray-100 rounded-xl p-4 space-y-4 bg-gray-50">
                <p className="text-xs font-bold text-gray-600 uppercase tracking-wider">触达条件</p>

                {/* Age */}
                <div>
                  <Label>年龄范围</Label>
                  <div className="flex items-center gap-3">
                    <Input
                      type="number"
                      value={form.ageMin}
                      onChange={e => setForm(f => ({ ...f, ageMin: e.target.value }))}
                      placeholder="最小年龄"
                      className="w-32"
                    />
                    <span className="text-gray-400 text-sm shrink-0">至</span>
                    <Input
                      type="number"
                      value={form.ageMax}
                      onChange={e => setForm(f => ({ ...f, ageMax: e.target.value }))}
                      placeholder="最大年龄"
                      className="w-32"
                    />
                    <span className="text-gray-400 text-sm shrink-0">岁（留空不限）</span>
                  </div>
                </div>

                {/* Gender */}
                <div>
                  <Label>性别</Label>
                  <div className="flex items-center gap-2">
                    {GENDER_OPTIONS.map(g => (
                      <button
                        key={g.value}
                        type="button"
                        onClick={() => setForm(f => ({ ...f, gender: g.value }))}
                        className={`px-4 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                          form.gender === g.value
                            ? g.value === 'male'
                              ? 'bg-blue-600 text-white border-blue-600'
                              : g.value === 'female'
                              ? 'bg-pink-500 text-white border-pink-500'
                              : 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white text-gray-600 border-gray-200 hover:border-indigo-300'
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Insurance type */}
                <div>
                  <Label>参保类型</Label>
                  <div className="flex items-center gap-2 flex-wrap">
                    {INSURANCE_TYPES.map(t => (
                      <button
                        key={t.value}
                        type="button"
                        onClick={() => setForm(f => ({ ...f, insuranceType: t.value }))}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                          form.insuranceType === t.value
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white text-gray-600 border-gray-200 hover:border-indigo-300'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Tags grouped by category */}
                <div>
                  <Label>人群标签（可多选）</Label>
                  {tagOrderedCats.length === 0 ? (
                    <p className="text-xs text-gray-400">暂无标签，请在下方「人群标签库管理」中创建</p>
                  ) : (
                    <div className="space-y-2">
                      {tagOrderedCats.map(cat => (
                        <div key={cat}>
                          <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-1">{cat}</p>
                          <div className="flex flex-wrap gap-1.5">
                            {tagGrouped[cat].map(tag => {
                              const checked = form.tags.includes(tag.value);
                              return (
                                <button
                                  key={tag.value}
                                  type="button"
                                  onClick={() => handleToggleTag(tag.value)}
                                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                                    checked
                                      ? 'bg-emerald-600 text-white border-emerald-600'
                                      : 'bg-white text-gray-600 border-gray-200 hover:border-emerald-300'
                                  }`}
                                >
                                  {checked
                                    ? <CheckSquare className="w-3.5 h-3.5" />
                                    : <Square className="w-3.5 h-3.5 text-gray-400" />
                                  }
                                  {tag.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Conditions preview */}
                {(form.ageMin || form.ageMax || form.gender || form.insuranceType || form.tags.length > 0) && (
                  <div className="pt-1">
                    <p className="text-[10px] text-gray-400 mb-1.5">条件预览</p>
                    <ConditionBadges conditionsJson={buildConditionsJson(form)} allTags={allTags} />
                  </div>
                )}
              </div>

              {/* Product codes */}
              <div className="border border-gray-100 rounded-xl p-4 space-y-3 bg-gray-50">
                <p className="text-xs font-bold text-gray-600 uppercase tracking-wider">触达产品</p>
                <div className="flex flex-wrap gap-2">
                  {availableProducts.map((code, i) => {
                    const checked = form.productCodes.includes(code);
                    const COLOR_CYCLE = [
                      'bg-indigo-50 text-indigo-700 border-indigo-200',
                      'bg-teal-50 text-teal-700 border-teal-200',
                      'bg-orange-50 text-orange-700 border-orange-200',
                      'bg-pink-50 text-pink-700 border-pink-200',
                      'bg-amber-50 text-amber-700 border-amber-200',
                      'bg-cyan-50 text-cyan-700 border-cyan-200',
                    ];
                    const checkedCls = [
                      'bg-indigo-600 text-white border-indigo-600',
                      'bg-teal-600 text-white border-teal-600',
                      'bg-orange-600 text-white border-orange-600',
                      'bg-pink-600 text-white border-pink-600',
                      'bg-amber-600 text-white border-amber-600',
                      'bg-cyan-600 text-white border-cyan-600',
                    ];
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() => handleToggleProduct(code)}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                          checked ? checkedCls[i % checkedCls.length] : COLOR_CYCLE[i % COLOR_CYCLE.length]
                        }`}
                      >
                        {checked ? <CheckSquare className="w-3.5 h-3.5" /> : <Square className="w-3.5 h-3.5" />}
                        {code}
                      </button>
                    );
                  })}
                </div>
                {form.productCodes.length > 0 && (
                  <p className="text-[10px] text-gray-400">已选：{form.productCodes.join(', ')}</p>
                )}
              </div>

              {saveError && (
                <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 rounded-lg px-3 py-2 text-sm">
                  <AlertCircle className="w-4 h-4 shrink-0" /><span>{saveError}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  onClick={closeModal}
                  className="px-4 py-2 border border-gray-200 rounded-lg text-sm font-bold text-gray-600 hover:bg-gray-50 transition-colors"
                >
                  取消
                </button>
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="flex items-center gap-2 px-5 py-2 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {editingRule ? '保存修改' : '创建规则'}
                </button>
              </div>

            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default InsuranceRulesPage;
