import React, { useEffect, useState } from 'react';
import { MapPin, Settings, ChevronDown, ChevronUp, Save, Plus, Trash2, ToggleLeft, ToggleRight } from 'lucide-react';
import { getAdminCityConfigs, updateAdminCityConfig } from '../api';
import { EMPTY_MESSAGES, EmptyView, ErrorView, LoadingView } from '../../shared/StateViews';

// ─── Types ────────────────────────────────────────────────────────────────────

interface InsuranceParam {
  name: string;
  poolingRatio: number;   // 统筹报销比例 %
  accountRatio: number;   // 个账比例 %
  deductible: number;     // 起付线 ¥
  maxCap: number;         // 年度封顶 ¥
}

interface LtcParam {
  levels: string[];
  dailyBenefit: number;   // 日均给付 ¥
  agencyFee: number;      // 机构服务费 ¥/月
}

interface CityConfig {
  code: string;
  name: string;
  province: string;
  enabled: boolean;
  insurance: InsuranceParam[];
  ltc: LtcParam;
  chronicDiseases: string[];
  productCatalog: string[];
}

interface SyncLog {
  id: number;
  time: string;
  status: 'success' | 'failed' | 'pending';
  recordCount: number;
  duration: number;
}

// ─── Mock Data ────────────────────────────────────────────────────────────────

const CITIES: CityConfig[] = [
  {
    code: 'SH', name: '上海市（杨浦区）', province: '上海', enabled: true,
    insurance: [
      { name: '职工医保（在职）', poolingRatio: 85, accountRatio: 12, deductible: 1500, maxCap: 560000 },
      { name: '职工医保（退休）', poolingRatio: 90, accountRatio: 0,  deductible: 1500, maxCap: 560000 },
      { name: '居民医保',         poolingRatio: 70, accountRatio: 0,  deductible: 1500, maxCap: 300000 },
    ],
    ltc: { levels: ['L1', 'L2', 'L3', 'L4', 'L5', 'L6'], dailyBenefit: 65, agencyFee: 2600 },
    chronicDiseases: ['2型糖尿病', '高血压', '冠心病', '脑梗后遗症', '慢性阻塞性肺疾病', '恶性肿瘤'],
    productCatalog: ['华夏百万医疗险', '泰康健康守护', '平安e生保', '众安尊享e生'],
  },
  {
    code: 'BJ', name: '北京市', province: '北京', enabled: false,
    insurance: [
      { name: '职工医保（在职）', poolingRatio: 80, accountRatio: 10, deductible: 2000, maxCap: 500000 },
      { name: '职工医保（退休）', poolingRatio: 85, accountRatio: 0,  deductible: 2000, maxCap: 500000 },
      { name: '居民医保',         poolingRatio: 65, accountRatio: 0,  deductible: 2000, maxCap: 280000 },
    ],
    ltc: { levels: ['轻度', '中度', '重度'], dailyBenefit: 55, agencyFee: 2200 },
    chronicDiseases: ['2型糖尿病', '高血压', '冠心病', '慢性肾病', '精神疾病'],
    productCatalog: ['平安e生保', '人保健康险', '国寿大病险'],
  },
  {
    code: 'YY', name: '益阳市', province: '湖南', enabled: false,
    insurance: [
      { name: '城镇职工医保', poolingRatio: 75, accountRatio: 8,  deductible: 800, maxCap: 300000 },
      { name: '城乡居民医保', poolingRatio: 60, accountRatio: 0,  deductible: 800, maxCap: 200000 },
    ],
    ltc: { levels: ['一级', '二级', '三级'], dailyBenefit: 35, agencyFee: 1200 },
    chronicDiseases: ['2型糖尿病', '高血压', '冠心病'],
    productCatalog: ['众安尊享e生', '平安惠民保'],
  },
];

const MOCK_SYNC_LOGS: SyncLog[] = [
  { id: 1, time: '2026-03-01 02:00:13', status: 'success', recordCount: 1847, duration: 2340 },
  { id: 2, time: '2026-02-29 02:00:08', status: 'success', recordCount: 1832, duration: 2110 },
  { id: 3, time: '2026-02-28 02:00:21', status: 'failed',  recordCount: 0,    duration: 5000 },
  { id: 4, time: '2026-02-27 02:00:15', status: 'success', recordCount: 1819, duration: 1980 },
  { id: 5, time: '2026-02-26 02:00:09', status: 'success', recordCount: 1805, duration: 2050 },
];

// ─── Component ────────────────────────────────────────────────────────────────

const CityConfigPage: React.FC = () => {
  const [cities, setCities] = useState<CityConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [expandedCode, setExpandedCode] = useState<string>('SH');
  const [activeSection, setActiveSection] = useState<'insurance' | 'ltc' | 'diseases' | 'products' | 'sync'>('insurance');

  useEffect(() => {
    getAdminCityConfigs()
      .then((data) => {
        setCities(data);
        setExpandedCode(data[0]?.code ?? '');
        setError('');
      })
      .catch((err) => {
        setCities([]);
        setExpandedCode('');
        setError(err instanceof Error ? err.message : '城市配置加载失败');
      })
      .finally(() => setLoading(false));
  }, []);

  const toggleCity = (code: string) => {
    setCities(prev => prev.map(c => c.code === code ? { ...c, enabled: !c.enabled } : c));
  };

  const updateCity = (code: string, updater: (city: CityConfig) => CityConfig) => {
    setCities(prev => prev.map(city => city.code === code ? updater(city) : city));
  };

  const saveCity = async () => {
    if (!expandedCity) return;
    setSaving(true);
    try {
      const updated = await updateAdminCityConfig(expandedCity.code, expandedCity);
      setCities(prev => prev.map(city => city.code === updated.code ? updated : city));
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : '城市配置保存失败');
    } finally {
      setSaving(false);
    }
  };

  const expandedCity = cities.find(c => c.code === expandedCode);

  const SECTIONS = [
    { key: 'insurance' as const, label: '医保参数' },
    { key: 'ltc'       as const, label: '长护险' },
    { key: 'diseases'  as const, label: '门慢特病种' },
    { key: 'products'  as const, label: '商保目录' },
    { key: 'sync'      as const, label: '数据同步' },
  ];

  if (loading) {
    return <LoadingView title={EMPTY_MESSAGES.loading.title} message="正在加载城市参数配置..." />;
  }

  if (error) {
    return <ErrorView title={EMPTY_MESSAGES.error.title} message={error} />;
  }

  if (cities.length === 0) {
    return <EmptyView title={EMPTY_MESSAGES.empty.title} message="暂无城市配置数据" />;
  }

  return (
    <div className="p-6 space-y-5">
      <div>
        <h2 className="text-xl font-black text-gray-900">多城市参数配置</h2>
        <p className="text-sm text-gray-400 mt-0.5">管理各城市医保规则、长护险参数与商保产品目录</p>
      </div>

      {/* City cards */}
      <div className="space-y-3">
        {cities.map(city => {
          const isOpen = expandedCode === city.code;
          return (
            <div key={city.code} className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
              {/* Header row */}
              <div
                className="px-5 py-4 flex items-center gap-4 cursor-pointer hover:bg-gray-50"
                onClick={() => setExpandedCode(isOpen ? '' : city.code)}
              >
                <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center shrink-0">
                  <MapPin className="w-5 h-5 text-blue-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-gray-900">{city.name}</p>
                    <span className="text-[10px] font-mono text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">{city.code}</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${city.enabled ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-400'}`}>
                      {city.enabled ? '已上线' : '未上线'}
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {city.insurance.length} 种医保类型 · {city.ltc.levels.length} 个长护级别 · {city.chronicDiseases.length} 个门慢特病种
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    onClick={e => { e.stopPropagation(); toggleCity(city.code); }}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors ${city.enabled ? 'border-green-200 text-green-700 bg-green-50 hover:bg-green-100' : 'border-gray-200 text-gray-500 bg-white hover:bg-gray-50'}`}
                  >
                    {city.enabled ? <ToggleRight className="w-3.5 h-3.5" /> : <ToggleLeft className="w-3.5 h-3.5" />}
                    {city.enabled ? '停用' : '启用'}
                  </button>
                  {isOpen ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                </div>
              </div>

              {/* Expanded panel */}
              {isOpen && expandedCity && expandedCity.code === city.code && (
                <div className="border-t border-gray-100 bg-gray-50">
                  {/* Section tabs */}
                  <div className="flex gap-0 border-b border-gray-100 px-5 bg-white">
                    {SECTIONS.map(s => (
                      <button
                        key={s.key}
                        onClick={() => setActiveSection(s.key)}
                        className={`px-4 py-3 text-xs font-bold border-b-2 transition-colors ${activeSection === s.key ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-400 hover:text-gray-600'}`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>

                  <div className="p-5">
                    {/* Insurance params */}
                    {activeSection === 'insurance' && (
                      <div className="space-y-3">
                        {expandedCity.insurance.map((ins, i) => (
                          <div key={i} className="bg-white rounded-xl border border-gray-100 p-4">
                            <div className="flex items-center justify-between mb-3">
                              <p className="font-bold text-sm text-gray-900">{ins.name}</p>
                              <button className="text-gray-400 hover:text-red-500 p-1"><Trash2 className="w-3.5 h-3.5" /></button>
                            </div>
                            <div className="grid grid-cols-4 gap-3">
                              {[
                                { label: '统筹报销比例', field: 'poolingRatio' as const, value: ins.poolingRatio },
                                { label: '个账比例', field: 'accountRatio' as const, value: ins.accountRatio },
                                { label: '起付线', field: 'deductible' as const, value: ins.deductible },
                                { label: '年度封顶', field: 'maxCap' as const, value: ins.maxCap },
                              ].map(f => (
                                <div key={f.label} className="bg-gray-50 rounded-lg p-3">
                                  <p className="text-[10px] text-gray-400 mb-1">{f.label}</p>
                                  <input
                                    type="number"
                                    value={f.value}
                                    onChange={e => updateCity(city.code, current => ({
                                      ...current,
                                      insurance: current.insurance.map((item, idx) => idx === i
                                        ? { ...item, [f.field]: Number(e.target.value) }
                                        : item),
                                    }))}
                                    className="w-full bg-white border border-gray-200 rounded-lg px-2 py-1.5 text-sm font-bold text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-400"
                                  />
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                        <button className="flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 font-bold">
                          <Plus className="w-4 h-4" /> 新增医保类型
                        </button>
                      </div>
                    )}

                    {/* LTC params */}
                    {activeSection === 'ltc' && (
                      <div className="bg-white rounded-xl border border-gray-100 p-4 space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">日均给付金额 (¥)</label>
                            <input
                              type="number"
                              value={expandedCity.ltc.dailyBenefit}
                              onChange={e => updateCity(city.code, current => ({
                                ...current,
                                ltc: { ...current.ltc, dailyBenefit: Number(e.target.value) },
                              }))}
                              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                            />
                          </div>
                          <div>
                            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">机构服务费/月 (¥)</label>
                            <input
                              type="number"
                              value={expandedCity.ltc.agencyFee}
                              onChange={e => updateCity(city.code, current => ({
                                ...current,
                                ltc: { ...current.ltc, agencyFee: Number(e.target.value) },
                              }))}
                              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                            />
                          </div>
                        </div>
                        <div>
                          <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-2">长护险级别</label>
                          <div className="flex flex-wrap gap-2">
                            {expandedCity.ltc.levels.map(l => (
                              <div key={l} className="flex items-center gap-1 bg-purple-50 border border-purple-100 rounded-lg px-3 py-1.5">
                                <span className="text-sm font-bold text-purple-700">{l}</span>
                                <button className="text-purple-300 hover:text-purple-500"><Trash2 className="w-3 h-3" /></button>
                              </div>
                            ))}
                            <button className="flex items-center gap-1 border border-dashed border-gray-300 rounded-lg px-3 py-1.5 text-xs text-gray-400 hover:border-blue-400 hover:text-blue-500">
                              <Plus className="w-3 h-3" /> 新增级别
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Chronic diseases */}
                    {activeSection === 'diseases' && (
                      <div className="space-y-3">
                        <div className="flex flex-wrap gap-2">
                          {expandedCity.chronicDiseases.map(d => (
                            <div key={d} className="flex items-center gap-1 bg-white border border-gray-200 rounded-lg px-3 py-2">
                              <span className="text-sm text-gray-800">{d}</span>
                              <button className="text-gray-300 hover:text-red-400 ml-1"><Trash2 className="w-3 h-3" /></button>
                            </div>
                          ))}
                        </div>
                        <button className="flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 font-bold">
                          <Plus className="w-4 h-4" /> 新增病种
                        </button>
                      </div>
                    )}

                    {/* Product catalog */}
                    {activeSection === 'products' && (
                      <div className="space-y-2">
                        {expandedCity.productCatalog.map((p, i) => (
                          <div key={i} className="bg-white rounded-lg border border-gray-100 px-4 py-3 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className="w-2 h-2 bg-blue-400 rounded-full" />
                              <span className="text-sm text-gray-800">{p}</span>
                            </div>
                            <button className="text-gray-400 hover:text-red-500 p-1"><Trash2 className="w-3.5 h-3.5" /></button>
                          </div>
                        ))}
                        <button className="flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 font-bold">
                          <Plus className="w-4 h-4" /> 添加商保产品
                        </button>
                      </div>
                    )}

                    {activeSection === 'sync' && (
                      <div className="space-y-4">
                        {/* 同步配置 */}
                        <div className="bg-white rounded-xl border border-gray-100 p-4 space-y-3">
                          <p className="text-sm font-bold text-gray-700">同步配置</p>
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-1.5">中央控制台 API 地址</label>
                              <input
                                type="text"
                                defaultValue="https://central.hgi.com/api/sync"
                                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                              />
                            </div>
                            <div>
                              <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-1.5">同步频率</label>
                              <select className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400">
                                <option>每日凌晨 2:00</option>
                                <option>每日凌晨 3:00</option>
                                <option>每6小时</option>
                              </select>
                            </div>
                          </div>
                          <div>
                            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-1.5">API Key</label>
                            <div className="flex gap-2">
                              <input
                                type="password"
                                defaultValue="sk-hgi-sh-2026-xxxxxx"
                                className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
                              />
                              <button className="px-3 py-2 border border-gray-200 rounded-lg text-xs text-gray-500 hover:bg-gray-50">重置</button>
                            </div>
                          </div>
                        </div>

                        {/* 同步日志 */}
                        <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
                          <div className="px-4 py-3 border-b border-gray-100">
                            <p className="text-sm font-bold text-gray-700">最近同步记录</p>
                          </div>
                          <table className="w-full text-sm">
                            <thead className="bg-gray-50">
                              <tr>
                                {['时间', '状态', '推送记录数', '耗时'].map(h => (
                                  <th key={h} className="px-4 py-2.5 text-left text-xs font-bold text-gray-400">{h}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              <tr>
                                <td colSpan={4} className="px-4 py-6">
                                  <EmptyView title="暂无同步记录" message="同步日志后端尚未接入，本页不再显示假数据。" />
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {/* Save button */}
                    <div className="flex justify-end mt-5 pt-4 border-t border-gray-100">
                      {activeSection === 'sync' ? (
                        <button
                          disabled
                          className="flex items-center gap-1.5 px-5 py-2.5 bg-gray-100 text-gray-400 rounded-xl text-sm font-bold cursor-not-allowed"
                        >
                          <Save className="w-4 h-4" /> 保存（后端对接后生效）
                        </button>
                      ) : (
                        <button
                          onClick={saveCity}
                          disabled={saving}
                          className="flex items-center gap-1.5 px-5 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 disabled:opacity-60"
                        >
                          <Save className="w-4 h-4" /> 保存配置
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {/* Add city */}
        <button className="w-full py-4 border-2 border-dashed border-gray-200 rounded-xl text-sm text-gray-400 hover:border-blue-400 hover:text-blue-500 font-bold transition-colors flex items-center justify-center gap-2">
          <Plus className="w-4 h-4" /> 新增城市
        </button>
      </div>
    </div>
  );
};

export default CityConfigPage;
