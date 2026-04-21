import React, { useState } from 'react';
import { ArrowLeft, MapPin, Clock, ChevronRight, Trophy, Star } from 'lucide-react';
import { PersonaKey } from '../../types';
import { cityConfig } from '../../shared/city-configs';

interface VenuePageProps {
  onBack: () => void;
  persona: PersonaKey;
}

const TYPE_FILTERS = ['全部', '综合健身', '户外跑道', '健康检测', '专业健身房', '户外球场'];

const VenuePage: React.FC<VenuePageProps> = ({ onBack }) => {
  const [filter, setFilter] = useState('全部');
  const [sportsInsOnly, setSportsInsOnly] = useState(false);

  const venues = cityConfig.venues;
  const filtered = venues.filter(v =>
    (filter === '全部' || v.type === filter) &&
    (!sportsInsOnly || v.hasSportsInsurance)
  );

  return (
    <div className="min-h-full bg-gray-50 flex flex-col">
      <div className="bg-white px-4 pt-safe-top pb-3 flex items-center gap-3 border-b border-gray-100 sticky top-0 z-10">
        <button onClick={onBack} className="p-1 -ml-1 text-gray-500"><ArrowLeft className="w-5 h-5" /></button>
        <h1 className="font-bold text-gray-900 text-base">附近运动场馆</h1>
      </div>

      <div className="flex-1 flex flex-col">
        {/* Filters */}
        <div className="bg-white px-4 py-3 border-b border-gray-100 space-y-2 shrink-0">
          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            {TYPE_FILTERS.map(t => (
              <button
                key={t}
                onClick={() => setFilter(t)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition-all ${
                  filter === t ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-gray-50 text-gray-500 border-gray-100'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
          <button
            onClick={() => setSportsInsOnly(v => !v)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
              sportsInsOnly ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-gray-50 text-gray-500 border-gray-100'
            }`}
          >
            <Trophy className="w-3 h-3" />
            仅显示{cityConfig.sportsInsuranceName}认可场馆
          </button>
        </div>

        {/* Map placeholder */}
        <div className="bg-blue-50 h-36 flex items-center justify-center relative shrink-0">
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="text-center">
              <MapPin className="w-8 h-8 text-indigo-400 mx-auto mb-1" />
              <p className="text-xs text-gray-400">地图视图（接入高德后启用）</p>
              <p className="text-[10px] text-gray-300">当前定位：{cityConfig.sampleDistrict}{cityConfig.sampleStreet}</p>
            </div>
          </div>
          {/* Mock pins */}
          <div className="absolute left-1/4 top-1/3 w-5 h-5 bg-indigo-600 rounded-full flex items-center justify-center shadow">
            <div className="w-2 h-2 bg-white rounded-full" />
          </div>
          <div className="absolute left-1/2 top-1/2 w-5 h-5 bg-emerald-500 rounded-full flex items-center justify-center shadow">
            <div className="w-2 h-2 bg-white rounded-full" />
          </div>
          <div className="absolute right-1/4 top-1/3 w-5 h-5 bg-orange-500 rounded-full flex items-center justify-center shadow">
            <div className="w-2 h-2 bg-white rounded-full" />
          </div>
        </div>

        {/* Venue list */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 pb-24">
          {filtered.length === 0 && (
            <p className="text-center text-sm text-gray-400 py-8">暂无符合条件的场馆</p>
          )}
          {filtered.map(venue => (
            <div key={venue.id} className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 active:bg-gray-50">
              <div className="flex justify-between items-start mb-2">
                <div className="flex-1 min-w-0 pr-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-bold text-gray-900">{venue.name}</p>
                    {venue.hasSportsInsurance && (
                      <span className="text-[9px] font-bold bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                        <Trophy className="w-2.5 h-2.5" /> {cityConfig.sportsInsuranceName}
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-gray-400 mt-0.5">{venue.address}</p>
                </div>
                <div className="text-right shrink-0">
                  <div className="flex items-center gap-0.5">
                    <Star className="w-3 h-3 text-yellow-400 fill-yellow-400" />
                    <span className="text-xs font-bold text-gray-700">{venue.rating}</span>
                  </div>
                  <p className="text-[10px] text-indigo-600 font-bold mt-0.5">{venue.distance}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 mb-3">
                <div className="flex items-center gap-1 text-[10px] text-gray-400">
                  <Clock className="w-3 h-3" />
                  {venue.hours}
                </div>
                <div className="text-[10px] text-gray-600 font-bold">
                  {venue.price}
                </div>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex gap-1.5 flex-wrap">
                  {venue.tags.slice(0, 3).map(tag => (
                    <span key={tag} className="text-[9px] bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">{tag}</span>
                  ))}
                  {venue.tags.length > 3 && (
                    <span className="text-[9px] text-gray-400">+{venue.tags.length - 3}</span>
                  )}
                </div>
                <ChevronRight className="w-4 h-4 text-gray-300 shrink-0" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default VenuePage;
