import React, { useEffect, useState } from 'react';
import { ArrowLeft, TrendingDown, TrendingUp, ChevronDown, ChevronUp, DollarSign, Share2, X, Download, AlertTriangle, ChevronRight } from 'lucide-react';
import { PersonaKey } from '../../types';
import { getAnnualBill, type AnnualBillData } from '../../api';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { cityConfig } from '../../shared/city-configs';

interface AnnualBillPageProps {
  onBack: () => void;
  persona: PersonaKey;
  onNavigateRecommendation?: () => void;
}

const ANNUAL_DATA: Record<PersonaKey, {
  year: number;
  totalCost: number;
  poolPaid: number;
  accountPaid: number;
  commercialPaid: number;
  cashPaid: number;
  visits: number;
  admissions: number;
}[]> = {
  li_main: [
    { year: 2024, totalCost: 12400, poolPaid: 7800, accountPaid: 2100, commercialPaid: 1200, cashPaid: 1300, visits: 8, admissions: 0 },
    { year: 2023, totalCost: 9800,  poolPaid: 6200, accountPaid: 1900, commercialPaid: 800, cashPaid: 900, visits: 6, admissions: 0 },
  ],
  li_father: [
    { year: 2024, totalCost: 86400, poolPaid: 52000, accountPaid: 5200, commercialPaid: 3500, cashPaid: 25700, visits: 42, admissions: 2 },
    { year: 2023, totalCost: 74200, poolPaid: 44000, accountPaid: 4800, commercialPaid: 1800, cashPaid: 23600, visits: 38, admissions: 3 },
  ],
  li_mother: [
    { year: 2024, totalCost: 22800, poolPaid: 13900, accountPaid: 3200, commercialPaid: 2800, cashPaid: 2900, visits: 24, admissions: 0 },
    { year: 2023, totalCost: 18600, poolPaid: 11200, accountPaid: 2900, commercialPaid: 1600, cashPaid: 2900, visits: 20, admissions: 0 },
  ],
  li_wife: [
    { year: 2024, totalCost: 4200, poolPaid: 2100, accountPaid: 1100, commercialPaid: 4200, cashPaid: 0, visits: 3, admissions: 0 },
    { year: 2023, totalCost: 3800, poolPaid: 1900, accountPaid: 1000, commercialPaid: 2000, cashPaid: 0, visits: 3, admissions: 0 },
  ],
  li_child: [
    { year: 2024, totalCost: 5600, poolPaid: 2800, accountPaid: 0, commercialPaid: 0, cashPaid: 2800, visits: 5, admissions: 0 },
    { year: 2023, totalCost: 4200, poolPaid: 2100, accountPaid: 0, commercialPaid: 0, cashPaid: 2100, visits: 4, admissions: 0 },
  ],
};

const MONTHLY_MOCK: Record<PersonaKey, { month: string; pool: number; account: number; commercial: number; cash: number }[]> = {
  li_main:   [1,2,3,4,5,6,7,8,9,10,11,12].map(m => ({ month: `${m}月`, pool: Math.round(400+Math.random()*400), account: Math.round(100+Math.random()*150), commercial: Math.round(50+Math.random()*150), cash: Math.round(30+Math.random()*150) })),
  li_father: [1,2,3,4,5,6,7,8,9,10,11,12].map(m => ({ month: `${m}月`, pool: Math.round(2500+Math.random()*3000), account: Math.round(300+Math.random()*300), commercial: Math.round(150+Math.random()*400), cash: Math.round(600+Math.random()*2200) })),
  li_mother: [1,2,3,4,5,6,7,8,9,10,11,12].map(m => ({ month: `${m}月`, pool: Math.round(800+Math.random()*600), account: Math.round(150+Math.random()*200), commercial: Math.round(120+Math.random()*350), cash: Math.round(80+Math.random()*250) })),
  li_wife:   [1,2,3,4,5,6,7,8,9,10,11,12].map(m => ({ month: `${m}月`, pool: Math.round(80+Math.random()*200), account: Math.round(50+Math.random()*100), commercial: Math.round(200+Math.random()*500), cash: 0 })),
  li_child:  [1,2,3,4,5,6,7,8,9,10,11,12].map(m => ({ month: `${m}月`, pool: Math.round(100+Math.random()*300), account: 0, commercial: 0, cash: Math.round(80+Math.random()*250) })),
};

const PERSONA_NAMES: Record<PersonaKey, string> = {
  li_main: '李健',
  li_father: '李长护',
  li_mother: '王双控',
  li_wife: '张安康',
  li_child: '李小朋友',
};

const fmt = (n: number) => `¥${n.toLocaleString()}`;

const AnnualBillPage: React.FC<AnnualBillPageProps> = ({ onBack, persona, onNavigateRecommendation }) => {
  const fallbackData = ANNUAL_DATA[persona] ?? [];
  const [apiBill, setApiBill] = useState<AnnualBillData | null>(null);
  const [yearIdx, setYearIdx] = useState(0);
  const [showMonthly, setShowMonthly] = useState(false);
  const [showShareCard, setShowShareCard] = useState(false);
  const [shareToast, setShareToast] = useState('');

  const showToast = (msg: string) => { setShareToast(msg); setTimeout(() => setShareToast(''), 2500); };

  useEffect(() => {
    getAnnualBill(persona, 2025)
      .then(setApiBill)
      .catch(() => {
        console.warn('[HYBRID fallback] AnnualBillPage using hardcoded data');
      });
  }, [persona]);

  const data = apiBill ? [apiBill, ...(fallbackData.slice(1))] : fallbackData;

  if (data.length === 0) {
    return (
      <div className="min-h-full bg-gray-50 flex flex-col">
        <div className="bg-white px-4 pt-safe-top pb-3 flex items-center gap-3 border-b border-gray-100 sticky top-0 z-10">
          <button onClick={onBack} className="p-1 -ml-1 text-gray-500"><ArrowLeft className="w-5 h-5" /></button>
          <h1 className="font-bold text-gray-900 text-base">年度账单</h1>
        </div>
        <div className="flex-1 flex items-center justify-center px-8">
          <p className="text-sm text-gray-400 text-center">暂无年度账单数据</p>
        </div>
      </div>
    );
  }

  const cur = data[yearIdx];
  const prev = data[yearIdx + 1];
  const costDelta = prev ? cur.totalCost - prev.totalCost : null;
  const cashRatio = Math.round((cur.cashPaid / cur.totalCost) * 100);
  const reimbursedRatio = Math.round(((cur.poolPaid + cur.accountPaid) / cur.totalCost) * 100);
  const monthlyData = MONTHLY_MOCK[persona] ?? [];
  const name = PERSONA_NAMES[persona];

  return (
    <div className="min-h-full bg-gray-50 flex flex-col">
      <div className="bg-white px-4 pt-safe-top pb-3 flex items-center gap-3 border-b border-gray-100 sticky top-0 z-10">
        <button onClick={onBack} className="p-1 -ml-1 text-gray-500"><ArrowLeft className="w-5 h-5" /></button>
        <h1 className="font-bold text-gray-900 text-base">年度账单</h1>
        <button
          onClick={() => setShowShareCard(true)}
          className="ml-auto flex items-center gap-1.5 text-xs font-bold text-indigo-600 bg-indigo-50 px-3 py-1.5 rounded-xl active:scale-95 transition-transform"
        >
          <Share2 className="w-3.5 h-3.5" /> 生成海报
        </button>
      </div>

      <div className="flex-1 px-4 py-5 space-y-4 pb-24">
        {/* Year selector */}
        <div className="flex gap-2">
          {data.map((d, i) => (
            <button
              key={d.year}
              onClick={() => setYearIdx(i)}
              className={`flex-1 py-2.5 rounded-xl text-sm font-bold border transition-all ${
                yearIdx === i ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm' : 'bg-white text-gray-500 border-gray-100'
              }`}
            >
              {d.year} 年
            </button>
          ))}
        </div>

        {/* Total cost hero */}
        <div className="bg-gradient-to-br from-slate-700 to-slate-900 text-white rounded-2xl p-5 shadow-lg">
          <p className="text-[10px] opacity-60 uppercase tracking-widest mb-1">{cur.year} 年度医疗总支出</p>
          <div className="flex items-end justify-between">
            <p className="text-4xl font-black">{fmt(cur.totalCost)}</p>
            {costDelta != null && (
              <div className={`flex items-center gap-1 text-sm font-bold ${costDelta > 0 ? 'text-red-300' : 'text-emerald-300'}`}>
                {costDelta > 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
                {costDelta > 0 ? '+' : ''}{fmt(costDelta)}
              </div>
            )}
          </div>
          <p className="text-white/50 text-xs mt-1">就诊 {cur.visits} 次 · 住院 {cur.admissions} 次</p>

          {/* Reimbursement highlight */}
          <div className="mt-3 pt-3 border-t border-white/10">
            <div className="flex items-center justify-between">
              <p className="text-[11px] text-white/60">医保已报销</p>
              <p className="text-lg font-black text-emerald-400">{fmt(cur.poolPaid + cur.accountPaid)}</p>
            </div>
            <div className="w-full h-1.5 bg-white/10 rounded-full mt-1.5 overflow-hidden">
              <div className="h-full bg-emerald-400 rounded-full" style={{ width: `${reimbursedRatio}%` }} />
            </div>
            <p className="text-[10px] text-white/40 mt-1">报销比例 {reimbursedRatio}%</p>
          </div>
        </div>

        {/* Breakdown cards */}
        <div className="grid grid-cols-2 gap-3">
          {[
            { label: '统筹基金', value: cur.poolPaid, color: 'bg-blue-50 text-blue-700', pct: Math.round((cur.poolPaid / cur.totalCost) * 100) },
            { label: '个人账户', value: cur.accountPaid, color: 'bg-purple-50 text-purple-700', pct: Math.round((cur.accountPaid / cur.totalCost) * 100) },
            { label: '商业保险', value: cur.commercialPaid, color: cur.commercialPaid > 0 ? 'bg-teal-50 text-teal-700' : 'bg-gray-50 text-gray-400', pct: Math.round((cur.commercialPaid / cur.totalCost) * 100) },
            { label: '个人现金', value: cur.cashPaid, color: cashRatio > 20 ? 'bg-orange-50 text-orange-700' : 'bg-gray-50 text-gray-700', pct: cashRatio },
          ].map((item, i) => (
            <div key={i} className={`${item.color} rounded-2xl p-3 shadow-sm border border-white`}>
              <p className="text-[9px] font-bold opacity-70 uppercase mb-1">{item.label}</p>
              <p className="text-base font-black leading-tight">{fmt(item.value)}</p>
              <p className="text-[10px] font-bold opacity-60 mt-0.5">{item.pct}%</p>
            </div>
          ))}
        </div>

        {/* Self-pay ratio alert with action */}
        {cashRatio > 20 && (
          <div className="bg-orange-50 border border-orange-100 rounded-2xl p-4">
            <div className="flex items-start gap-2 mb-2">
              <AlertTriangle className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-orange-800">个人自付比例偏高 ({cashRatio}%)</p>
                <p className="text-[11px] text-orange-700 leading-relaxed mt-0.5">
                  目录外自付支出 {fmt(cur.cashPaid)}，建议完善商业补充保险，降低后续大额自付风险。
                </p>
              </div>
            </div>
            <button
              onClick={onNavigateRecommendation}
              className="w-full py-2.5 bg-orange-500 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1 active:scale-95 transition-transform"
            >
              查看适合我的补充保障方案 <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Monthly chart toggle */}
        <button
          onClick={() => setShowMonthly(v => !v)}
          className="w-full bg-white rounded-2xl px-4 py-3 shadow-sm border border-gray-100 flex justify-between items-center"
        >
          <div className="flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-indigo-500" />
            <span className="text-sm font-bold text-gray-800">月度分布明细</span>
          </div>
          {showMonthly ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
        </button>

        {showMonthly && (
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyData} margin={{ top: 5, right: 5, bottom: 5, left: -20 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 9 }} axisLine={false} tickLine={false} interval={1} />
                  <YAxis tick={{ fontSize: 9 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(v: number, name: string) => [fmt(v), name]}
                    contentStyle={{ fontSize: 11, borderRadius: 8 }}
                  />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: '9px', fontWeight: 'bold' }} />
                  <Bar dataKey="pool" name="统筹基金" stackId="a" fill="#3b82f6" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="account" name="个人账户" stackId="a" fill="#8b5cf6" />
                  <Bar dataKey="commercial" name="商业保险" stackId="a" fill="#14b8a6" />
                  <Bar dataKey="cash" name="个人现金" stackId="a" fill="#f97316" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* YoY comparison */}
        {prev && (
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 space-y-2">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">同比 {prev.year} 年</p>
            {[
              { label: '总支出', cur: cur.totalCost, prev: prev.totalCost },
              { label: '个人现金', cur: cur.cashPaid, prev: prev.cashPaid },
              { label: '就诊次数', cur: cur.visits, prev: prev.visits, isCount: true },
            ].map((row, i) => {
              const diff = row.cur - row.prev;
              const pct = Math.round((Math.abs(diff) / row.prev) * 100);
              const isUp = diff > 0;
              return (
                <div key={i} className="flex justify-between items-center py-1.5 border-b border-gray-50 last:border-0">
                  <span className="text-sm text-gray-500">{row.label}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-gray-900">{row.isCount ? `${row.cur}次` : fmt(row.cur)}</span>
                    <span className={`text-[10px] font-bold flex items-center gap-0.5 ${isUp ? 'text-red-500' : 'text-emerald-600'}`}>
                      {isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                      {isUp ? '+' : '-'}{pct}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Share CTA */}
        <button
          onClick={() => setShowShareCard(true)}
          className="w-full bg-gradient-to-r from-indigo-600 to-blue-600 text-white rounded-2xl p-4 flex items-center gap-3 shadow-md active:scale-[0.98] transition-transform"
        >
          <Share2 className="w-5 h-5 text-white/80 shrink-0" />
          <div className="flex-1 text-left">
            <p className="text-sm font-black">生成我的年度账单海报</p>
            <p className="text-[10px] text-white/70">一键分享给家人，看看保障够不够</p>
          </div>
          <ChevronRight className="w-4 h-4 text-white/60 shrink-0" />
        </button>
      </div>

      {/* Share card modal */}
      {showShareCard && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-sm space-y-3">
            {/* The "poster" */}
            <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-3xl p-6 text-white relative overflow-hidden shadow-2xl">
              <div className="absolute top-0 right-0 w-48 h-48 bg-indigo-500/20 rounded-full -mr-20 -mt-20 blur-3xl" />
              <div className="absolute bottom-0 left-0 w-32 h-32 bg-blue-500/20 rounded-full -ml-10 -mb-10 blur-2xl" />

              <div className="relative z-10">
                {/* Header */}
                <div className="flex items-center gap-2 mb-5">
                  <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center font-black text-xs">H</div>
                  <div>
                    <p className="text-xs font-bold text-white/80">{cityConfig.bureauShortName}</p>
                    <p className="text-[9px] text-white/40">{cur.year} 年度医保账单</p>
                  </div>
                  <div className="ml-auto text-right">
                    <p className="text-[9px] text-white/40">{name}</p>
                  </div>
                </div>

                {/* Big number */}
                <p className="text-[10px] text-white/50 uppercase tracking-widest mb-1">年度医疗总支出</p>
                <p className="text-5xl font-black mb-4">{fmt(cur.totalCost)}</p>

                {/* Key insight */}
                <div className="bg-white/10 border border-white/10 rounded-2xl p-4 mb-4">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-[11px] text-white/60">医保帮我报销了</p>
                    <p className="text-2xl font-black text-emerald-400">{fmt(cur.poolPaid + cur.accountPaid)}</p>
                  </div>
                  <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-400 rounded-full" style={{ width: `${reimbursedRatio}%` }} />
                  </div>
                  <div className="flex justify-between mt-1.5">
                    <span className="text-[9px] text-white/30">0%</span>
                    <span className="text-[9px] text-emerald-400 font-bold">{reimbursedRatio}% 已报销</span>
                    <span className="text-[9px] text-white/30">100%</span>
                  </div>
                </div>

                {/* Stats row */}
                <div className="grid grid-cols-4 gap-2 mb-4">
                  {[
                    { label: '商保报销', value: fmt(cur.commercialPaid), sub: cur.commercialPaid > 0 ? `${Math.round((cur.commercialPaid / cur.totalCost) * 100)}%` : '--' },
                    { label: '个人自付', value: fmt(cur.cashPaid), sub: `${cashRatio}%` },
                    { label: '就诊次数', value: `${cur.visits}次`, sub: '全年' },
                    { label: '住院次数', value: `${cur.admissions}次`, sub: '全年' },
                  ].map((s, i) => (
                    <div key={i} className="bg-white/5 rounded-xl p-2 text-center">
                      <p className="text-[9px] text-white/40 mb-0.5">{s.label}</p>
                      <p className="text-sm font-black">{s.value}</p>
                      <p className="text-[9px] text-white/40">{s.sub}</p>
                    </div>
                  ))}
                </div>

                {/* Call to action copy */}
                {cashRatio > 20 ? (
                  <div className="bg-orange-500/20 border border-orange-500/30 rounded-xl p-3">
                    <p className="text-[11px] text-orange-200 font-bold">
                      ⚠️ 个人自付占 {cashRatio}%，还有 {fmt(cur.cashPaid)} 可能被补充险覆盖
                    </p>
                    <p className="text-[10px] text-orange-300/70 mt-0.5">你家的保障够吗？扫码查看</p>
                  </div>
                ) : (
                  <div className="bg-emerald-500/20 border border-emerald-500/30 rounded-xl p-3">
                    <p className="text-[11px] text-emerald-200 font-bold">
                      ✓ 报销比例 {reimbursedRatio}%，保障运转良好
                    </p>
                    <p className="text-[10px] text-emerald-300/70 mt-0.5">查看你家的健康保障档案</p>
                  </div>
                )}

                {/* Footer */}
                <div className="flex items-center justify-between mt-4 pt-3 border-t border-white/10">
                  <p className="text-[9px] text-white/30">数据来源：上海市医保局</p>
                  <div className="w-10 h-10 bg-white/10 rounded-lg flex items-center justify-center">
                    <p className="text-[8px] text-white/50">QR</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Action buttons */}
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => { showToast('海报已保存到相册'); setShowShareCard(false); }}
                className="py-3.5 bg-white text-gray-900 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 active:scale-95 transition-transform"
              >
                <Download className="w-4 h-4" /> 保存图片
              </button>
              <button
                onClick={() => { showToast('已复制分享链接'); setShowShareCard(false); }}
                className="py-3.5 bg-indigo-600 text-white rounded-2xl font-bold text-sm flex items-center justify-center gap-2 active:scale-95 transition-transform shadow-lg shadow-indigo-200"
              >
                <Share2 className="w-4 h-4" /> 分享给家人
              </button>
            </div>

            <button
              onClick={() => setShowShareCard(false)}
              className="w-full py-2 text-white/50 text-sm font-medium flex items-center justify-center gap-1"
            >
              <X className="w-4 h-4" /> 关闭
            </button>
          </div>
        </div>
      )}

      {shareToast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-gray-900/90 text-white text-xs font-bold px-4 py-2.5 rounded-full z-[60] shadow-lg whitespace-nowrap pointer-events-none">
          {shareToast}
        </div>
      )}
    </div>
  );
};

export default AnnualBillPage;
