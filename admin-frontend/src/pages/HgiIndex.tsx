import React, { useEffect, useState } from 'react';
import { getHgiIndex, HgiIndexRecord } from '../api';
import { Star, Heart, Users, Shield } from 'lucide-react';

const HGI_STYLE: Record<HgiIndexRecord['hgiLevel'], { text: string; bg: string; border: string }> = {
  A: { text: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-200' },
  B: { text: 'text-blue-700',    bg: 'bg-blue-50',    border: 'border-blue-200'    },
  C: { text: 'text-amber-700',   bg: 'bg-amber-50',   border: 'border-amber-200'   },
  D: { text: 'text-red-700',     bg: 'bg-red-50',     border: 'border-red-200'     },
};

interface MiniBarProps {
  score: number;
  barColor: string;
}

const MiniBar: React.FC<MiniBarProps> = ({ score, barColor }) => (
  <div className="flex items-center gap-2 min-w-[80px]">
    <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
      <div
        className={`h-full rounded-full ${barColor}`}
        style={{ width: `${Math.min(score, 100)}%` }}
      />
    </div>
    <span className="text-xs font-bold text-gray-700 w-6 text-right">{score}</span>
  </div>
);

const HgiIndex: React.FC = () => {
  const [records, setRecords] = useState<HgiIndexRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getHgiIndex().then(setRecords).finally(() => setLoading(false));
  }, []);

  const countByLevel = (level: HgiIndexRecord['hgiLevel']) =>
    records.filter(r => r.hgiLevel === level).length;

  const stats = [
    { label: 'A级人数',  val: countByLevel('A'), color: 'text-emerald-600', bg: 'bg-emerald-50' },
    { label: 'B级人数',  val: countByLevel('B'), color: 'text-blue-600',    bg: 'bg-blue-50'    },
    { label: 'C级人数',  val: countByLevel('C'), color: 'text-amber-600',   bg: 'bg-amber-50'   },
    { label: 'D级人数⚠', val: countByLevel('D'), color: 'text-red-600',     bg: 'bg-red-50'     },
  ];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div>
        <h1 className="text-lg font-black text-gray-900 flex items-center gap-2">
          <Star className="w-5 h-5 text-amber-400" /> HGI 指数管理
        </h1>
        <p className="text-xs text-gray-400 mt-0.5">Health-Governance-Insurance 综合指数 · 参保人全维度健康评级</p>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-4 gap-3">
        {stats.map(s => (
          <div key={s.label} className={`rounded-2xl p-4 shadow-sm border border-gray-100 text-center ${s.bg}`}>
            <p className={`text-2xl font-black ${s.color}`}>{s.val}</p>
            <p className="text-xs text-gray-500 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-40 text-sm text-gray-300">加载中...</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50 text-left">
                {['姓名', 'HGI总分', 'H分（健康）', 'G分（参与）', 'I分（保险）', '趋势', '更新日期'].map(h => (
                  <th key={h} className="px-4 py-3 text-xs font-black text-gray-500">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {records.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-sm text-gray-300">
                    暂无 HGI 指数数据
                  </td>
                </tr>
              )}
              {records.map((r, i) => {
                const ls = HGI_STYLE[r.hgiLevel];
                const TrendEl =
                  r.trend === 'UP'   ? <span className="text-emerald-600 font-black text-base">↑</span> :
                  r.trend === 'DOWN' ? <span className="text-red-600 font-black text-base">↓</span> :
                                       <span className="text-gray-400 font-black text-base">→</span>;
                const trendLabel =
                  r.trend === 'UP' ? '上升' : r.trend === 'DOWN' ? '下降' : '持平';

                return (
                  <tr key={r.memberId} className={`border-b border-gray-50 hover:bg-gray-50 transition-colors ${i % 2 === 1 ? 'bg-gray-50/30' : ''}`}>
                    {/* 姓名 */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-indigo-300 to-blue-400 flex items-center justify-center text-white text-xs font-black flex-shrink-0">
                          {r.memberName.slice(0, 1)}
                        </div>
                        <span className="font-bold text-gray-900">{r.memberName}</span>
                      </div>
                      <div className="text-[11px] text-gray-400 mt-0.5 pl-9">{r.memberId}</div>
                    </td>
                    {/* HGI总分 */}
                    <td className="px-4 py-3">
                      <span className={`text-base font-black px-3 py-1 rounded-xl border ${ls.bg} ${ls.text} ${ls.border}`}>
                        {r.hgiScore}
                        <span className="text-xs ml-1 opacity-70">{r.hgiLevel}级</span>
                      </span>
                    </td>
                    {/* H分 */}
                    <td className="px-4 py-3">
                      <MiniBar score={r.hScoreHealth} barColor="bg-emerald-400" />
                    </td>
                    {/* G分 */}
                    <td className="px-4 py-3">
                      <MiniBar score={r.gScoreEngagement} barColor="bg-blue-400" />
                    </td>
                    {/* I分 */}
                    <td className="px-4 py-3">
                      <MiniBar score={r.iScoreInsurance} barColor="bg-purple-400" />
                    </td>
                    {/* 趋势 */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        {TrendEl}
                        <span className="text-xs text-gray-500">{trendLabel}</span>
                      </div>
                    </td>
                    {/* 更新日期 */}
                    <td className="px-4 py-3">
                      <span className="text-xs text-gray-500">{r.lastUpdated}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Bottom card - 指数说明 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
        <h2 className="text-xs font-black text-gray-400 uppercase tracking-wider mb-4">指数说明</h2>
        <div className="grid grid-cols-3 gap-4">
          {/* H维度 */}
          <div className="bg-emerald-50 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-xl bg-emerald-100 flex items-center justify-center">
                <Heart className="w-4 h-4 text-emerald-600" />
              </div>
              <div>
                <p className="text-xs font-black text-emerald-800">H维度（健康状态）</p>
                <p className="text-[11px] text-emerald-600">权重 40%</p>
              </div>
            </div>
            <ul className="space-y-1">
              {['慢病诊断数与控制率', '体检完成率', '用药依从性', 'BMI / 血压 / 血糖达标', 'Care Gap 完成率'].map(item => (
                <li key={item} className="text-[11px] text-emerald-700 flex items-start gap-1">
                  <span className="text-emerald-400 mt-0.5">•</span>{item}
                </li>
              ))}
            </ul>
          </div>

          {/* G维度 */}
          <div className="bg-blue-50 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-xl bg-blue-100 flex items-center justify-center">
                <Users className="w-4 h-4 text-blue-600" />
              </div>
              <div>
                <p className="text-xs font-black text-blue-800">G维度（参与度）</p>
                <p className="text-[11px] text-blue-600">权重 30%</p>
              </div>
            </div>
            <ul className="space-y-1">
              {['APP月活跃天数', '健康任务完成率', '随访出席率', '健康宣教参与度', '家庭互动频次'].map(item => (
                <li key={item} className="text-[11px] text-blue-700 flex items-start gap-1">
                  <span className="text-blue-400 mt-0.5">•</span>{item}
                </li>
              ))}
            </ul>
          </div>

          {/* I维度 */}
          <div className="bg-purple-50 rounded-xl p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 rounded-xl bg-purple-100 flex items-center justify-center">
                <Shield className="w-4 h-4 text-purple-600" />
              </div>
              <div>
                <p className="text-xs font-black text-purple-800">I维度（保险保障）</p>
                <p className="text-[11px] text-purple-600">权重 30%</p>
              </div>
            </div>
            <ul className="space-y-1">
              {['签约状态与有效性', '保障产品覆盖数', '保障缺口评分', '理赔记录', '长护险申请状态'].map(item => (
                <li key={item} className="text-[11px] text-purple-700 flex items-start gap-1">
                  <span className="text-purple-400 mt-0.5">•</span>{item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HgiIndex;
