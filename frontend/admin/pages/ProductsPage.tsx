import React, { useEffect, useState } from 'react';
import { ShieldCheck, RefreshCw, Save, AlertTriangle, X } from 'lucide-react';
import { getCommercialProducts, updateCommercialProduct, CommercialProductItem } from '../api';

const TYPE_LABEL: Record<string, string> = {
  hospitalization_million: '百万医疗险',
  huimin:                  '惠民保',
  enterprise_new:          '新团险/沪职保',
  enterprise_sup:          '传统企补',
};

const pct = (v: number) => `${(v * 100).toFixed(0)}%`;

interface RowProps {
  product: CommercialProductItem;
  onSaved: (p: CommercialProductItem) => void;
}

const ProductRow: React.FC<RowProps> = ({ product, onSaved }) => {
  const [editing, setEditing] = useState(false);
  const [form, setForm]       = useState(product);
  const [saving, setSaving]   = useState(false);
  const [err, setErr]         = useState('');

  const handleSave = async () => {
    setSaving(true);
    setErr('');
    try {
      const r = await updateCommercialProduct(product.id, form);
      onSaved(r);
      setEditing(false);
    } catch (e: any) { setErr(e.message); }
    finally { setSaving(false); }
  };

  const F = (field: keyof CommercialProductItem, label: string, type = 'text') => (
    <div>
      <p className="text-[10px] text-gray-400 mb-0.5">{label}</p>
      <input
        type={type}
        step={type === 'number' ? '0.0001' : undefined}
        className="border border-gray-200 rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-blue-200 w-full bg-white"
        value={(form[field] as any) ?? ''}
        onChange={e => setForm(p => ({ ...p, [field]: type === 'number' ? +e.target.value : e.target.value }))}
      />
    </div>
  );

  return (
    <div className={`border rounded-xl overflow-hidden ${editing ? 'border-blue-200 shadow-sm' : 'border-gray-100'}`}>
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3 bg-gray-50 border-b border-gray-100">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-blue-500" />
          <p className="font-black text-gray-800 text-sm">{product.productName}</p>
          <span className="text-[10px] bg-blue-50 text-blue-700 px-2 py-0.5 rounded font-bold">
            {TYPE_LABEL[product.productType] ?? product.productType}
          </span>
        </div>
        <div className="flex gap-2">
          {editing ? (
            <>
              <button onClick={handleSave} disabled={saving}
                className="flex items-center gap-1 px-3 py-1 text-xs font-bold bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-60">
                {saving ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />} 保存
              </button>
              <button onClick={() => { setEditing(false); setForm(product); setErr(''); }}
                className="px-3 py-1 text-xs font-bold bg-white text-gray-600 rounded-lg border border-gray-200 hover:bg-gray-50 transition-colors">
                取消
              </button>
            </>
          ) : (
            <button onClick={() => setEditing(true)}
              className="px-3 py-1 text-xs font-bold text-gray-600 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
              编辑规则
            </button>
          )}
        </div>
      </div>

      {err && (
        <div className="mx-5 my-2 bg-red-50 border border-red-100 text-red-600 text-xs px-3 py-2 rounded-lg flex items-center gap-2">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> {err}
          <button onClick={() => setErr('')} className="ml-auto"><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      {/* Rule display / edit */}
      <div className="p-5">
        {editing ? (
          <div className="grid grid-cols-3 gap-4">
            {F('annualPremium', '年保费（元）', 'number')}
            {F('deductible', '起付线（元）', 'number')}
            {F('tierThreshold', '分段阈值（元，0=单段）', 'number')}
            {F('rateWithinTier', '阈值以内报销比例（0–1）', 'number')}
            {F('rateAboveTier', '阈值以上报销比例（0–1）', 'number')}
            {F('maxCoverage', '最高赔付上限（元，0=无上限）', 'number')}
            <div className="col-span-3">
              <p className="text-[10px] text-gray-400 mb-1.5 font-bold uppercase tracking-wider">覆盖范围</p>
              <div className="flex gap-5">
                {([['coversZizhi','覆盖自付（统筹内）'],['coversZifei','覆盖自费（目录外）'],['coversExtraDrug','覆盖药店外购']] as [keyof CommercialProductItem, string][])
                  .map(([k, l]) => (
                    <label key={k} className="flex items-center gap-1.5 text-xs text-gray-600 cursor-pointer">
                      <input type="checkbox" className="w-3.5 h-3.5 accent-blue-600"
                        checked={!!form[k]}
                        onChange={e => setForm(p => ({ ...p, [k]: e.target.checked }))}
                      />
                      {l}
                    </label>
                  ))}
              </div>
            </div>
            <div className="col-span-3">{F('description', '产品描述')}</div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-10 gap-y-2 text-xs text-gray-600">
            <div className="flex items-center justify-between border-b border-gray-50 pb-1.5">
              <span className="text-gray-400">年保费</span>
              <span className="font-bold text-gray-800">¥{product.annualPremium}</span>
            </div>
            <div className="flex items-center justify-between border-b border-gray-50 pb-1.5">
              <span className="text-gray-400">起付线</span>
              <span className="font-bold">¥{product.deductible.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between border-b border-gray-50 pb-1.5">
              <span className="text-gray-400">报销比例</span>
              <span className="font-bold">
                {product.tierThreshold > 0
                  ? `≤¥${product.tierThreshold.toLocaleString()} → ${pct(product.rateWithinTier)}; 超额 → ${pct(product.rateAboveTier)}`
                  : `${pct(product.rateAboveTier)}`
                }
              </span>
            </div>
            <div className="flex items-center justify-between border-b border-gray-50 pb-1.5">
              <span className="text-gray-400">最高赔付</span>
              <span className="font-bold">{product.maxCoverage ? `¥${product.maxCoverage.toLocaleString()}` : '无上限'}</span>
            </div>
            <div className="col-span-2 flex items-center justify-between border-b border-gray-50 pb-1.5">
              <span className="text-gray-400">覆盖范围</span>
              <div className="flex gap-1.5">
                {product.coversZizhi    && <span className="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded font-bold">自付</span>}
                {product.coversZifei    && <span className="text-[10px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded font-bold">自费</span>}
                {product.coversExtraDrug && <span className="text-[10px] bg-green-100 text-green-700 px-1.5 py-0.5 rounded font-bold">院外药</span>}
              </div>
            </div>
            {product.description && (
              <div className="col-span-2 text-gray-400 text-[11px] leading-relaxed">{product.description}</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

const ProductsPage: React.FC = () => {
  const [products, setProducts] = useState<CommercialProductItem[]>([]);
  const [loading, setLoading]   = useState(true);
  const [err, setErr]           = useState('');

  useEffect(() => {
    getCommercialProducts()
      .then(setProducts)
      .catch(e => setErr(e.message))
      .finally(() => setLoading(false));
  }, []);

  const handleSaved = (updated: CommercialProductItem) => {
    setProducts(p => p.map(x => x.id === updated.id ? updated : x));
  };

  return (
    <div className="p-6 space-y-5 max-w-4xl">
      <div>
        <h2 className="text-xl font-black text-gray-900 flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-blue-500" /> 商业保险产品配置
        </h2>
        <p className="text-sm text-gray-400 mt-0.5">管理四种典型商保产品的理赔规则，影响 HGI 保障覆盖模拟计算</p>
      </div>

      {err && (
        <div className="bg-red-50 border border-red-100 text-red-600 text-sm px-4 py-2.5 rounded-lg flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" /> {err}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1,2,3,4].map(i => <div key={i} className="h-32 bg-white rounded-xl animate-pulse border border-gray-100" />)}
        </div>
      ) : (
        <div className="space-y-4">
          {products.map(p => <ProductRow key={p.id} product={p} onSaved={handleSaved} />)}
        </div>
      )}

      <div className="bg-amber-50 border border-amber-100 rounded-xl px-5 py-4 text-xs text-amber-700 space-y-1">
        <p className="font-bold">覆盖计算规则说明</p>
        <p>· 百万医疗: covered = max(0, ip_oop + oop_above_pi - 起付线) × 报销比例</p>
        <p>· 惠民保:  covered = max(0, oop_above_pi - 起付线) × 报销比例</p>
        <p>· 新团险:  eligible = oop_within + oop_above + oy_oop - 起付线；分段累加</p>
        <p>· 传统企补: covered = min(max(0, oop_within - 起付线), 最高赔付)</p>
      </div>
    </div>
  );
};

export default ProductsPage;
