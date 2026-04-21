import React, { useState, useEffect } from 'react';
import { ArrowLeft, Share2, Download, ShieldCheck, Heart, Activity, Loader2 } from 'lucide-react';
import { PersonaKey } from '../../types';
import { getOverview } from '../../api';
import { personas } from '../Header';
import { cityConfig } from '../../shared/city-configs';

interface ShareCardPageProps {
  onBack: () => void;
  persona: PersonaKey;
}

const PERSONA_COLORS: Record<PersonaKey, string> = {
  li_main:   '#4f46e5',
  li_father: '#ef4444',
  li_mother: '#f59e0b',
  li_wife:   '#10b981',
  li_child:  '#3b82f6',
};

const ShareCardPage: React.FC<ShareCardPageProps> = ({ onBack, persona }) => {
  const [scores, setScores] = useState<{ hgi: number; h: number; p: number; label: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [shared, setShared] = useState(false);
  const [saved, setSaved]   = useState(false);

  const patient = personas[persona];
  const color   = PERSONA_COLORS[persona];

  useEffect(() => {
    setLoading(true);
    getOverview(persona)
      .then(data => setScores({ hgi: data.total, h: data.hScore, p: data.pScore, label: data.label }))
      .catch(() => setScores(null))
      .finally(() => setLoading(false));
  }, [persona]);

  const h = scores?.h ?? 0;
  const p = scores?.p ?? 0;
  const hColor = h >= 85 ? 'text-emerald-400' : h >= 70 ? 'text-blue-300' : 'text-orange-300';
  const pColor = p >= 80 ? 'text-emerald-400' : p >= 65 ? 'text-blue-300' : 'text-orange-300';

  const handleShare = () => {
    setShared(true);
    setTimeout(() => setShared(false), 2500);
  };

  const handleSave = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="min-h-full bg-gray-50 flex flex-col">
      {/* Header */}
      <div className="bg-white px-4 pt-safe-top pb-3 flex items-center gap-3 border-b border-gray-100 sticky top-0 z-10">
        <button onClick={onBack} className="p-1 -ml-1 text-gray-500">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="font-bold text-gray-900 text-base">分享健康名片</h1>
      </div>

      <div className="flex-1 px-4 py-6 flex flex-col items-center gap-6">
        {/* The shareable card */}
        <div
          id="share-card"
          className="w-full max-w-sm rounded-3xl overflow-hidden shadow-2xl"
          style={{ background: `linear-gradient(135deg, ${color}ee 0%, ${color}99 100%)` }}
        >
          {/* Top area */}
          <div className="px-6 pt-6 pb-4">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-white/20 rounded-xl flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4 text-white" />
                </div>
                <div>
                  <p className="text-white font-black text-xs leading-none">HGI 健康保障档案</p>
                  <p className="text-white/60 text-[9px] mt-0.5">{cityConfig.cityName}{cityConfig.sampleDistrict} · {new Date().getFullYear()}年度</p>
                </div>
              </div>
              <div className="bg-white/20 px-2.5 py-1 rounded-full">
                <p className="text-white font-bold text-[10px]">{scores?.label ?? '—'}</p>
              </div>
            </div>

            {/* Main score */}
            <div className="text-center mb-5">
              <p className="text-white/70 text-xs font-bold mb-1">健康保障综合评分</p>
              {loading ? (
                <div className="flex justify-center py-4"><Loader2 className="w-8 h-8 text-white/60 animate-spin" /></div>
              ) : (
                <p className="text-white font-black leading-none" style={{ fontSize: 72 }}>{scores?.hgi ?? '—'}</p>
              )}
              <p className="text-white/60 text-[11px] mt-1">{patient.name} · {patient.age}</p>
            </div>

            {/* H & P scores */}
            <div className="grid grid-cols-2 gap-3 mb-5">
              <div className="bg-white/20 rounded-2xl p-4 text-center">
                <div className="flex items-center justify-center gap-1 mb-1">
                  <Heart className="w-3 h-3 text-white/80" />
                  <span className="text-white/80 text-[10px] font-bold">健康分 H</span>
                </div>
                <p className={`text-3xl font-black ${hColor}`}>{loading ? '—' : h}</p>
              </div>
              <div className="bg-white/20 rounded-2xl p-4 text-center">
                <div className="flex items-center justify-center gap-1 mb-1">
                  <Activity className="w-3 h-3 text-white/80" />
                  <span className="text-white/80 text-[10px] font-bold">保障分 P</span>
                </div>
                <p className={`text-3xl font-black ${pColor}`}>{loading ? '—' : p}</p>
              </div>
            </div>
          </div>

          {/* Bottom bar */}
          <div className="bg-black/20 px-6 py-4">
            <div className="flex justify-between items-center">
              <div>
                <p className="text-white/60 text-[9px] font-bold uppercase tracking-widest">HGI = H × P × R(Risk)</p>
                <p className="text-white/90 text-[11px] font-bold mt-0.5">
                  综合健康照护与保障兑现评估体系
                </p>
              </div>
              <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
                <p className="text-white font-black text-xs">HGI</p>
              </div>
            </div>
          </div>
        </div>

        {/* Instructions */}
        <p className="text-[11px] text-gray-400 text-center leading-relaxed px-4">
          长按卡片可保存到相册，或点击下方按钮分享至微信好友/朋友圈
        </p>

        {/* Action buttons */}
        <div className="w-full max-w-sm space-y-3">
          <button
            onClick={handleShare}
            className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold text-sm shadow-lg shadow-indigo-100 active:scale-95 transition-transform flex items-center justify-center gap-2"
          >
            <Share2 className="w-4 h-4" />
            {shared ? '已复制分享链接' : '分享至微信'}
          </button>
          <button onClick={handleSave} className="w-full py-4 bg-white text-gray-700 rounded-2xl font-bold text-sm shadow-sm border border-gray-100 active:scale-95 transition-transform flex items-center justify-center gap-2">
            <Download className="w-4 h-4" />
            {saved ? '已保存到相册 ✓' : '保存图片到相册'}
          </button>
        </div>

        {/* Privacy note */}
        <p className="text-[10px] text-gray-300 text-center leading-relaxed">
          分享内容仅包含综合评分数据，不涉及个人诊断信息。
        </p>
      </div>
    </div>
  );
};

export default ShareCardPage;
