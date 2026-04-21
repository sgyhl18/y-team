import React from 'react';
import { Star } from 'lucide-react';

interface SubFactor {
  name: string;
  weight: number;
}

interface Dimension {
  key: string;
  label: string;
  weight: number;
  color: string;
  bgColor: string;
  borderColor: string;
  barColor: string;
  factors: SubFactor[];
}

const DIMENSIONS: Dimension[] = [
  {
    key: 'H',
    label: '健康状态',
    weight: 40,
    color: 'text-emerald-700',
    bgColor: 'bg-emerald-50',
    borderColor: 'border-emerald-200',
    barColor: 'bg-emerald-500',
    factors: [
      { name: '慢病控制指标', weight: 30 },
      { name: '生命体征正常', weight: 20 },
      { name: '体重BMI', weight: 15 },
      { name: '睡眠质量', weight: 10 },
      { name: '心理健康', weight: 25 },
    ],
  },
  {
    key: 'G',
    label: '参与度',
    weight: 30,
    color: 'text-blue-700',
    bgColor: 'bg-blue-50',
    borderColor: 'border-blue-200',
    barColor: 'bg-blue-500',
    factors: [
      { name: 'APP使用频率', weight: 25 },
      { name: '任务完成率', weight: 35 },
      { name: '随访出勤', weight: 25 },
      { name: '健康教育参与', weight: 15 },
    ],
  },
  {
    key: 'I',
    label: '保险保障',
    weight: 30,
    color: 'text-purple-700',
    bgColor: 'bg-purple-50',
    borderColor: 'border-purple-200',
    barColor: 'bg-purple-500',
    factors: [
      { name: '基础医保覆盖', weight: 30 },
      { name: '商业险覆盖度', weight: 40 },
      { name: '保障缺口扣分', weight: 30 },
    ],
  },
];

const GRADES = [
  { label: 'A级', range: '≥85', desc: '优秀健康管理者', color: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
  { label: 'B级', range: '70–84', desc: '良好健康状态', color: 'bg-blue-100 text-blue-700 border-blue-200' },
  { label: 'C级', range: '55–69', desc: '需要关注与干预', color: 'bg-amber-100 text-amber-700 border-amber-200' },
  { label: 'D级', range: '<55', desc: '高风险，重点管理', color: 'bg-red-100 text-red-700 border-red-200' },
];

const RuleHgi: React.FC = () => {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-amber-50 rounded-xl flex items-center justify-center">
          <Star className="w-5 h-5 text-amber-500" />
        </div>
        <div>
          <h1 className="text-xl font-black text-gray-900">HGI 评分体系</h1>
          <p className="text-sm text-gray-500 mt-0.5">H健康 · G参与 · I保险</p>
        </div>
      </div>

      {/* Three dimension cards */}
      <div className="grid grid-cols-3 gap-4">
        {DIMENSIONS.map(dim => (
          <div
            key={dim.key}
            className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 space-y-4"
          >
            {/* Card header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className={`w-8 h-8 ${dim.bgColor} rounded-xl flex items-center justify-center`}>
                  <span className={`text-sm font-black ${dim.color}`}>{dim.key}</span>
                </div>
                <div>
                  <p className={`text-sm font-black ${dim.color}`}>{dim.key} 维度</p>
                  <p className="text-[11px] text-gray-400">{dim.label}</p>
                </div>
              </div>
              <span className={`text-[11px] font-bold px-2 py-1 rounded-lg border ${dim.bgColor} ${dim.color} ${dim.borderColor}`}>
                权重 {dim.weight}%
              </span>
            </div>

            {/* Sub-factor list */}
            <div className="space-y-2.5">
              {dim.factors.map(factor => (
                <div key={factor.name} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-600">{factor.name}</span>
                    <span className="text-[11px] font-bold text-gray-500">{factor.weight}%</span>
                  </div>
                  <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${dim.barColor} rounded-full`}
                      style={{ width: `${factor.weight}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Grade legend */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
        <p className="text-sm font-black text-gray-800 mb-4">等级说明</p>
        <div className="grid grid-cols-4 gap-3">
          {GRADES.map(g => (
            <div
              key={g.label}
              className={`rounded-xl border p-4 ${g.color}`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-sm font-black">{g.label}</span>
                <span className="text-[11px] font-bold opacity-80">{g.range}</span>
              </div>
              <p className="text-[11px] leading-snug opacity-90">{g.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default RuleHgi;
