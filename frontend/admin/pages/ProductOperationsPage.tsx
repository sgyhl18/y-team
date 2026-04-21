import React, { useEffect, useState, useCallback } from 'react';
import {
  TrendingUp, TrendingDown, ChevronDown, X, Eye, MousePointer,
  ShoppingCart, RefreshCw,
} from 'lucide-react';
import {
  LineChart, Line, ResponsiveContainer,
} from 'recharts';
import {
  getProductFunnel, getSourceAttribution, getTagConversionMatrix,
  getRevenueTrend, getFunnelResidents,
  ProductFunnelData, SourceAttribution, TagConversionCell,
  RevenueTrend, FunnelResident,
} from '../api';
import { DataLevelBadge, SimulatedDataBanner } from '../../shared/DataLevelBadge';
import { EmptyView, ErrorView, LoadingView, EMPTY_MESSAGES } from '../../shared/StateViews';

const PERIOD_OPTIONS = ['近7天', '近30天', '近90天'];
const PRODUCT_OPTIONS = ['全部产品', '百万医疗险', '惠民保', '新团险', '传统企补'];
const SOURCE_OPTIONS  = ['全部渠道', '任务达成', 'AI助手推荐', '直接访问', '消息推送'];

const FUNNEL_STEPS: Array<{
  key: keyof ProductFunnelData;
  rateKey: keyof ProductFunnelData;
  label: string;
  icon: React.ElementType;
  color: string;
  stageKey: string;
}> = [
  { key: 'exposureUV',   rateKey: 'exposureToBehavior',  label: '曝光UV',  icon: Eye,          color: '#6366f1', stageKey: 'exposure'   },
  { key: 'behaviorUV',   rateKey: 'behaviorToConversion', label: '行为UV',  icon: MousePointer, color: '#3b82f6', stageKey: 'behavior'   },
  { key: 'conversionUV', rateKey: 'conversionToRenewal',  label: '转化UV',  icon: ShoppingCart, color: '#10b981', stageKey: 'conversion' },
  { key: 'renewalUV',    rateKey: 'conversionToRenewal',  label: '续保UV',  icon: RefreshCw,    color: '#f59e0b', stageKey: 'renewal'    },
];

const RATE_THRESHOLDS: Record<string, number> = {
  exposureToBehavior: 40,
  behaviorToConversion: 10,
  conversionToRenewal: 35,
};

const KPI_DIMS = [
  {
    title: '曝光数据', color: 'indigo', sparkColor: '#6366f1',
    items: [
      { label: '评估页 PV',      key: 'exposureUV'          as keyof ProductFunnelData, suffix: '' },
      { label: '推荐产品曝光UV', key: 'behaviorUV'           as keyof ProductFunnelData, suffix: '' },
    ],
  },
  {
    title: '行为数据', color: 'blue', sparkColor: '#3b82f6',
    items: [
      { label: '产品点击率',  key: 'exposureToBehavior'   as keyof ProductFunnelData, suffix: '%' },
      { label: '行为→转化率', key: 'behaviorToConversion' as keyof ProductFunnelData, suffix: '%' },
    ],
  },
  {
    title: '转化数据', color: 'emerald', sparkColor: '#10b981',
    items: [
      { label: '投保成功率',   key: 'behaviorToConversion' as keyof ProductFunnelData, suffix: '%' },
      { label: '服务包购买率', key: 'conversionToRenewal'  as keyof ProductFunnelData, suffix: '%' },
    ],
  },
  {
    title: '续保/升级', color: 'amber', sparkColor: '#f59e0b',
    items: [
      { label: '续保率',  key: 'conversionToRenewal' as keyof ProductFunnelData, suffix: '%' },
      { label: '续保UV', key: 'renewalUV'            as keyof ProductFunnelData, suffix: '' },
    ],
  },
];

const makeSpark = (base: number) =>
  Array.from({ length: 7 }, () => ({ v: Math.round(base * (0.85 + Math.random() * 0.3)) }));

const colorMap: Record<string, string> = {
  indigo:  'text-indigo-600 bg-indigo-50',
  blue:    'text-blue-600 bg-blue-50',
  emerald: 'text-emerald-600 bg-emerald-50',
  amber:   'text-amber-600 bg-amber-50',
};

function Sparkline({ data, color }: { data: Array<{ v: number }>; color: string }) {
  return (
    <ResponsiveContainer width="100%" height={32}>
      <LineChart data={data} margin={{ top: 2, right: 2, left: 2, bottom: 2 }}>
        <Line type="monotone" dataKey="v" stroke={color} strokeWidth={1.5} dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

function ResidentDrawer({ stage, onClose }: { stage: string; onClose: () => void }) {
  const [residents, setResidents] = useState<FunnelResident[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getFunnelResidents(stage).then(data => { setResidents(data); setLoading(false); });
  }, [stage]);

  const STAGE_LABELS: Record<string, string> = {
    exposure: '曝光用户', behavior: '行为用户', conversion: '转化用户', renewal: '续保用户',
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative w-[420px] bg-white shadow-2xl flex flex-col h-full">
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <h2 className="font-black text-gray-900 text-sm">
            {STAGE_LABELS[stage] ?? stage} 明细
          </h2>
          <button onClick={onClose}><X className="w-5 h-5 text-gray-400" /></button>
        </div>
        {loading ? (
          <div className="flex-1 flex items-center justify-center text-sm text-gray-400">加载中…</div>
        ) : (
          <div className="flex-1 overflow-y-auto p-4 space-y-2">
            {residents.map(r => (
              <div key={r.id} className="bg-gray-50 rounded-xl px-4 py-3 text-sm">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-gray-900">{r.name}</span>
                  <span className="text-xs text-gray-400">HGI {r.hgiScore}</span>
                </div>
                <div className="flex flex-wrap gap-1 mb-1">
                  {r.tags.map(t => (
                    <span key={t} className="text-[10px] font-bold px-1.5 py-0.5 bg-blue-50 text-blue-600 rounded">{t}</span>
                  ))}
                </div>
                <p className="text-xs text-gray-500">{r.insuranceStatus} · {r.lastAction}</p>
                <p className="text-[10px] text-gray-400 mt-0.5">{r.lastActionTime}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

const ProductOperationsPage: React.FC = () => {
  const [period, setPeriod]   = useState(PERIOD_OPTIONS[1]);
  const [product, setProduct] = useState(PRODUCT_OPTIONS[0]);
  const [source, setSource]   = useState(SOURCE_OPTIONS[0]);
  const [funnel, setFunnel]   = useState<ProductFunnelData | null>(null);
  const [attribution, setAttribution] = useState<SourceAttribution[]>([]);
  const [tagMatrix, setTagMatrix]     = useState<TagConversionCell[]>([]);
  const [revenue, setRevenue]         = useState<RevenueTrend[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [drawerStage, setDrawerStage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const [f, a, t, r] = await Promise.all([
        getProductFunnel(period, product === PRODUCT_OPTIONS[0] ? undefined : product),
        getSourceAttribution(period, product === PRODUCT_OPTIONS[0] ? undefined : product),
        getTagConversionMatrix(),
        getRevenueTrend(6),
      ]);
      setFunnel(f.data ?? null);
      setAttribution(a.data ?? []);
      setTagMatrix(t.data ?? []);
      setRevenue(r.data ?? []);
    } catch {
      setError(true);
      setFunnel(null);
      setAttribution([]);
      setTagMatrix([]);
      setRevenue([]);
    } finally {
      setLoading(false);
    }
  }, [period, product, source]);

  useEffect(() => { load(); }, [load]);

  const uniqueTags     = [...new Set(tagMatrix.map(c => c.tag))] as string[];
  const uniqueProducts = [...new Set(tagMatrix.map(c => c.productName))] as string[];

  const getCell = (tag: string, prod: string) =>
    tagMatrix.find(c => c.tag === tag && c.productName === prod);

  const heatColor = (rate: number) => {
    const pct = Math.min(rate / 0.20, 1);
    const r = Math.round(239 - pct * 180);
    const g = Math.round(246 - pct * 160);
    return `rgb(${r},${g},255)`;
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header + Filters */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-black text-gray-900">产品运营漏斗</h1>
            <DataLevelBadge level="simulated" />
          </div>
          <p className="text-sm text-gray-400 mt-0.5">商业健康险触达 → 转化 → 续保 全链路分析</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {([
            [period, setPeriod, PERIOD_OPTIONS],
            [product, setProduct, PRODUCT_OPTIONS],
            [source, setSource, SOURCE_OPTIONS],
          ] as [string, React.Dispatch<React.SetStateAction<string>>, string[]][]).map(([val, setter, opts], i) => (
            <div key={i} className="relative">
              <select
                value={val}
                onChange={e => setter(e.target.value)}
                className="appearance-none border border-gray-200 rounded-lg pl-3 pr-7 py-1.5 text-xs font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-200 bg-white"
              >
                {opts.map(o => <option key={o} value={o}>{o}</option>)}
              </select>
              <ChevronDown className="absolute right-2 top-2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
            </div>
          ))}
        </div>
      </div>
      <SimulatedDataBanner />

      {loading ? (
        <LoadingView text="正在加载统计数据" />
      ) : error ? (
        <ErrorView text="统计数据加载失败，请刷新重试" />
      ) : !funnel ? (
        <EmptyView text={EMPTY_MESSAGES.admin.stats} />
      ) : (
        <>

      {/* Block 1: 三级漏斗 */}
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <h2 className="text-sm font-black text-gray-700 mb-4">三级漏斗转化视图</h2>
          <div className="flex items-center gap-2 overflow-x-auto">
            {FUNNEL_STEPS.map((step, idx) => {
              const val  = funnel[step.key] as number;
              const rate = idx < 3 ? (funnel[step.rateKey] as number) : null;
              const below = rate !== null && rate < (RATE_THRESHOLDS[step.rateKey as string] ?? 0);
              const Icon = step.icon;
              return (
                <React.Fragment key={step.key}>
                  <button
                    onClick={() => setDrawerStage(step.stageKey)}
                    className="flex-1 min-w-[130px] bg-gray-50 rounded-xl p-4 hover:shadow-md transition-shadow group text-left"
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-6 h-6 rounded-full flex items-center justify-center"
                           style={{ backgroundColor: step.color + '20' }}>
                        <Icon className="w-3.5 h-3.5" style={{ color: step.color }} />
                      </div>
                      <span className="text-xs font-bold text-gray-500">{step.label}</span>
                    </div>
                    <p className="text-2xl font-black text-gray-900 group-hover:text-blue-600 transition-colors">
                      {val.toLocaleString()}
                    </p>
                  </button>
                  {idx < 3 && (
                    <div className="flex flex-col items-center shrink-0 px-1">
                      <span className={`text-xs font-black ${below ? 'text-red-500' : 'text-gray-400'}`}>
                        {rate?.toFixed(1)}%
                      </span>
                      {below
                        ? <span className="text-[9px] font-bold text-red-400">⚠ 断点</span>
                        : <span className="text-gray-200 text-lg">→</span>}
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </div>
          <div className="mt-3 flex items-center gap-4 text-[10px] text-gray-400">
            <span>曝光→转化总转化率：<strong className="text-emerald-600">{((funnel.conversionUV / funnel.exposureUV) * 100).toFixed(2)}%</strong></span>
            <span>保费收入：<strong className="text-blue-600">¥{(funnel.premiumRevenue / 10000).toFixed(1)}万</strong></span>
            <span>服务收入：<strong className="text-purple-600">¥{(funnel.serviceRevenue / 10000).toFixed(1)}万</strong></span>
          </div>
        </div>

      {/* Block 2: 4维指标卡 */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {KPI_DIMS.map(dim => {
            const spark = makeSpark(funnel[dim.items[0].key] as number);
            return (
              <div key={dim.title} className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${colorMap[dim.color]}`}>
                  {dim.title}
                </span>
                <div className="mt-3 space-y-1.5">
                  {dim.items.map(item => (
                    <div key={item.label} className="flex items-center justify-between">
                      <span className="text-xs text-gray-500">{item.label}</span>
                      <span className="text-sm font-black text-gray-900">
                        {(funnel[item.key] as number).toLocaleString()}{item.suffix}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-2">
                  <Sparkline data={spark} color={dim.sparkColor} />
                </div>
              </div>
            );
          })}
        </div>
      </>
      )}

      {/* Block 3 + 4: 来源归因 + 收入趋势 */}
      {attribution.length > 0 && revenue.length > 0 && (
        <div className="grid grid-cols-2 gap-4">
          {/* 来源归因 */}
          <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
            <h2 className="text-sm font-black text-gray-700 mb-4">来源归因（曝光 vs 转化）</h2>
            <div className="space-y-3">
              {attribution.map(a => (
                <div key={a.source}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-gray-600 font-medium">{a.source}</span>
                    <span className="font-black text-indigo-600">{(a.conversionRate * 100).toFixed(1)}% 转化率</span>
                  </div>
                  <div className="relative h-5 bg-indigo-50 rounded-full overflow-hidden">
                    <div className="absolute inset-y-0 left-0 bg-indigo-200 rounded-full"
                         style={{ width: `${(a.exposureUV / 5000) * 100}%` }} />
                    <div className="absolute inset-y-0 left-0 bg-indigo-600 rounded-full"
                         style={{ width: `${(a.conversionUV / 5000) * 100}%` }} />
                    <span className="absolute right-2 top-0.5 text-[10px] font-bold text-gray-500">
                      {a.exposureUV.toLocaleString()} / {a.conversionUV}
                    </span>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-4 mt-3 text-[10px] text-gray-400">
              <span className="flex items-center gap-1"><span className="w-3 h-2 bg-indigo-200 rounded inline-block" /> 曝光UV</span>
              <span className="flex items-center gap-1"><span className="w-3 h-2 bg-indigo-600 rounded inline-block" /> 转化UV</span>
            </div>
          </div>

          {/* 收入趋势 */}
          <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
            <h2 className="text-sm font-black text-gray-700 mb-4">收入趋势（近6个月）</h2>
            <div className="space-y-2">
              {revenue.map(r => (
                <div key={r.month} className="flex items-center gap-3">
                  <span className="text-[10px] text-gray-400 w-14 shrink-0">{r.month.slice(5)}月</span>
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 bg-blue-100 rounded-full h-3 overflow-hidden">
                        <div className="h-full bg-blue-500 rounded-full"
                             style={{ width: `${(r.premiumRevenue / 150) * 100}%` }} />
                      </div>
                      <span className="text-[10px] font-bold text-blue-600 w-12 text-right">{r.premiumRevenue}万</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1 bg-purple-100 rounded-full h-3 overflow-hidden">
                        <div className="h-full bg-purple-400 rounded-full"
                             style={{ width: `${(r.serviceRevenue / 15) * 100}%` }} />
                      </div>
                      <span className="text-[10px] font-bold text-purple-600 w-12 text-right">{r.serviceRevenue}万</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-4 mt-3 text-[10px] text-gray-400">
              <span className="flex items-center gap-1"><span className="w-3 h-2 bg-blue-500 rounded inline-block" /> 保费收入</span>
              <span className="flex items-center gap-1"><span className="w-3 h-2 bg-purple-400 rounded inline-block" /> 服务收入</span>
            </div>
          </div>
        </div>
      )}

      {/* Block 5: 人群标签转化热力矩阵 */}
      {tagMatrix.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <h2 className="text-sm font-black text-gray-700 mb-1">人群标签 × 产品 转化率热力矩阵</h2>
          <p className="text-xs text-gray-400 mb-4">颜色越深 = 转化率越高；鼠标悬停查看详情</p>
          <div className="overflow-x-auto">
            <table className="text-xs border-separate border-spacing-1">
              <thead>
                <tr>
                  <th className="text-left text-gray-500 font-bold pr-4 pb-2">人群标签</th>
                  {uniqueProducts.map(p => (
                    <th key={p} className="text-center text-gray-500 font-bold px-2 pb-2 min-w-[90px]">{p}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {uniqueTags.map(tag => (
                  <tr key={tag}>
                    <td className="text-gray-700 font-medium pr-4 py-1 whitespace-nowrap">{tag}</td>
                    {uniqueProducts.map(prod => {
                      const cell = getCell(tag, prod);
                      return (
                        <td key={prod} className="text-center rounded-lg py-2 px-2 cursor-default"
                            style={{ backgroundColor: cell ? heatColor(cell.conversionRate) : '#f9fafb' }}
                            title={cell
                              ? `${tag} × ${prod}: ${(cell.conversionRate*100).toFixed(1)}% (n=${cell.sampleSize}, 环比${cell.change>0?'+':''}${cell.change}pp)`
                              : '暂无数据'}>
                          {cell
                            ? <span className="font-bold" style={{ color: cell.conversionRate > 0.12 ? '#1e3a8a' : '#374151' }}>
                                {(cell.conversionRate * 100).toFixed(1)}%
                              </span>
                            : <span className="text-gray-300">—</span>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[10px] text-gray-400 mt-2">
            深色背景 = 转化率高（≥15%深蓝）；鼠标悬停查看样本量和环比变化
          </p>
        </div>
      )}

      {drawerStage && <ResidentDrawer stage={drawerStage} onClose={() => setDrawerStage(null)} />}
    </div>
  );
};

export default ProductOperationsPage;
