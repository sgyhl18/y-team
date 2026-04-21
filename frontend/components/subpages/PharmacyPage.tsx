import React, { useState } from 'react';
import { ArrowLeft, MapPin, Clock, ChevronRight, Star, Search, Pill, X, Phone } from 'lucide-react';
import { cityConfig, CityPharmacy } from '../../shared/city-configs';

interface PharmacyPageProps {
  onBack: () => void;
}

const SERVICE_FILTERS = ['全部', '医保结算', '慢病管理', '健康检测', '处方药'];

const PharmacyPage: React.FC<PharmacyPageProps> = ({ onBack }) => {
  const [filter, setFilter] = useState('全部');
  const [search, setSearch] = useState('');
  const [selectedPharmacy, setSelectedPharmacy] = useState<CityPharmacy | null>(null);

  const filtered = cityConfig.pharmacies.filter(p => {
    const matchesFilter = filter === '全部' || p.services.includes(filter);
    const matchesSearch = !search || p.name.includes(search) || p.address.includes(search);
    return matchesFilter && matchesSearch;
  });

  return (
    <div className="min-h-full bg-gray-50 flex flex-col">
      <div className="bg-white px-4 pt-safe-top pb-3 flex items-center gap-3 border-b border-gray-100 sticky top-0 z-10">
        <button onClick={onBack} className="p-1 -ml-1 text-gray-500"><ArrowLeft className="w-5 h-5" /></button>
        <h1 className="font-bold text-gray-900 text-base">附近药店网络</h1>
      </div>

      <div className="flex-1 flex flex-col">
        {/* Search + filters */}
        <div className="bg-white px-4 py-3 border-b border-gray-100 space-y-2 shrink-0">
          <div className="flex items-center gap-2 bg-gray-50 rounded-xl px-3 py-2 border border-gray-100">
            <Search className="w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="搜索药店名称或地址"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="flex-1 bg-transparent text-sm outline-none text-gray-700 placeholder:text-gray-400"
            />
          </div>
          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            {SERVICE_FILTERS.map(f => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition-all ${
                  filter === f ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-gray-50 text-gray-500 border-gray-100'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        {/* Map placeholder */}
        <div className="bg-green-50 h-32 flex items-center justify-center relative shrink-0">
          <div className="text-center">
            <MapPin className="w-7 h-7 text-green-500 mx-auto mb-1" />
            <p className="text-xs text-gray-400">地图视图（接入高德后启用）</p>
          </div>
          {cityConfig.pharmacies.map((p, i) => (
            <div
              key={p.id}
              className="absolute w-5 h-5 bg-green-600 rounded-full flex items-center justify-center shadow"
              style={{ left: `${15 + i * 20}%`, top: `${20 + (i % 2) * 35}%` }}
            >
              <Pill className="w-2.5 h-2.5 text-white" />
            </div>
          ))}
        </div>

        {/* Pharmacy list */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 pb-24">
          {filtered.length === 0 && (
            <p className="text-center text-sm text-gray-400 py-8">未找到匹配药店</p>
          )}
          {filtered.map(ph => (
            <div key={ph.id} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 active:bg-gray-50">
              <div className="flex justify-between items-start mb-2">
                <div className="flex-1 min-w-0 pr-3">
                  <p className="text-sm font-bold text-gray-900">{ph.name}</p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <MapPin className="w-3 h-3 text-gray-300" />
                    <p className="text-[10px] text-gray-400">{ph.address}</p>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="flex items-center gap-0.5">
                    <Star className="w-3 h-3 text-yellow-400 fill-yellow-400" />
                    <span className="text-xs font-bold text-gray-700">{ph.rating}</span>
                  </div>
                  <p className="text-[10px] text-indigo-600 font-bold mt-0.5">{ph.distance}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 mb-3">
                <div className="flex items-center gap-1 text-[10px] text-gray-400">
                  <Clock className="w-3 h-3" />
                  {ph.hours}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 mb-2">
                {ph.tags.map(tag => (
                  <span key={tag} className="text-[9px] bg-green-50 text-green-700 border border-green-100 px-2 py-0.5 rounded-full font-bold">{tag}</span>
                ))}
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-gray-50">
                <p className="text-[10px] text-gray-400">{ph.phone}</p>
                <button onClick={() => setSelectedPharmacy(ph)} className="text-[10px] font-bold text-indigo-600 bg-indigo-50 px-3 py-1 rounded-lg flex items-center gap-1 active:opacity-70">
                  查看详情 <ChevronRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
      {/* Pharmacy detail bottom sheet */}
      {selectedPharmacy && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-end justify-center" onClick={() => setSelectedPharmacy(null)}>
          <div className="bg-white w-full max-w-md rounded-t-3xl p-6 space-y-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-gray-900">{selectedPharmacy.name}</h3>
              <button onClick={() => setSelectedPharmacy(null)}>
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>
            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-2 text-gray-500">
                <MapPin className="w-4 h-4 text-indigo-400 shrink-0" />
                <span>{selectedPharmacy.address} · {selectedPharmacy.distance}</span>
              </div>
              <div className="flex items-center gap-2 text-gray-500">
                <Clock className="w-4 h-4 text-indigo-400 shrink-0" />
                <span>营业时间：{selectedPharmacy.hours}</span>
              </div>
              <div className="flex items-center gap-2 text-gray-500">
                <Phone className="w-4 h-4 text-indigo-400 shrink-0" />
                <span>{selectedPharmacy.phone}</span>
              </div>
            </div>
            <div>
              <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">可提供服务</p>
              <div className="flex flex-wrap gap-2">
                {selectedPharmacy.services.map(s => (
                  <span key={s} className="text-xs bg-indigo-50 text-indigo-700 border border-indigo-100 px-3 py-1 rounded-full font-bold">{s}</span>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {selectedPharmacy.tags.map(tag => (
                <span key={tag} className="text-[10px] bg-green-50 text-green-700 border border-green-100 px-2 py-0.5 rounded-full font-bold">{tag}</span>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <Star className="w-4 h-4 text-yellow-400 fill-yellow-400" />
              <span className="text-sm font-bold text-gray-700">{selectedPharmacy.rating} 分</span>
              <span className="text-xs text-gray-400 ml-1">用户评分</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PharmacyPage;
