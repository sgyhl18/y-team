import React, { useState } from 'react';
import { SlidersHorizontal, ChevronRight, ChevronDown } from 'lucide-react';

// ── Section 2: Street data ────────────────────────────────────────────────────

interface Community {
  name: string;
}

interface Street {
  name: string;
  communities: Community[];
}

const STREETS: Street[] = [
  {
    name: '定海路街道',
    communities: [{ name: '定海社区' }, { name: '江浦社区' }, { name: '平凉社区' }],
  },
  {
    name: '平凉路街道',
    communities: [{ name: '新江湾城社区' }, { name: '控江社区' }],
  },
  {
    name: '殷行街道',
    communities: [{ name: '殷行社区' }, { name: '江湾社区' }],
  },
  {
    name: '延吉新村街道',
    communities: [{ name: '延吉社区' }, { name: '五角场社区' }],
  },
  {
    name: '控江路街道',
    communities: [{ name: '和平里社区' }, { name: '大桥社区' }],
  },
];

// ── Section 4: Threshold params ───────────────────────────────────────────────

interface ThresholdParam {
  name: string;
  value: string;
  desc: string;
}

const THRESHOLDS: ThresholdParam[] = [
  { name: 'Care Gap 逾期天数阈值', value: '14天', desc: '超过此天数标记为逾期' },
  { name: 'SLA 加急工单时限', value: '24小时', desc: '加急申请必须在此时间内受理' },
  { name: 'HGI 低分预警阈值', value: '50分', desc: '低于此分触发主动干预' },
  { name: '照护师最大在办工单数', value: '5单', desc: '超过此数暂停派单' },
];

// ── Main component ────────────────────────────────────────────────────────────

const RuleProject: React.FC = () => {
  const [expandedStreets, setExpandedStreets] = useState<Set<string>>(new Set());

  const toggleStreet = (name: string) => {
    setExpandedStreets(prev => {
      const next = new Set(prev);
      next.has(name) ? next.delete(name) : next.add(name);
      return next;
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-gray-100 rounded-xl flex items-center justify-center">
          <SlidersHorizontal className="w-5 h-5 text-gray-600" />
        </div>
        <div>
          <h1 className="text-xl font-black text-gray-900">项目参数配置</h1>
          <p className="text-sm text-gray-500 mt-0.5">管理项目基础参数、网格划分与运营阈值</p>
        </div>
      </div>

      {/* Section 1: 基础参数 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
        <p className="text-sm font-black text-gray-800 mb-4">基础参数</p>
        <div className="grid grid-cols-2 gap-x-8 gap-y-3">
          {[
            { label: '项目名称', value: '杨浦区HGI健康管理项目2025', isWide: true },
            { label: '所在城市', value: '上海市杨浦区' },
            { label: '启动日期', value: '2025-01-01' },
            { label: '项目状态', value: null, badge: '运行中' },
            { label: '签约规模目标', value: '5,000人' },
            { label: '负责机构', value: '杨浦区卫生健康委员会' },
          ].map((item, i) => (
            <div key={i} className="flex items-start gap-3">
              <span className="text-xs text-gray-400 w-24 flex-shrink-0 pt-0.5">{item.label}</span>
              {item.badge ? (
                <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-700">
                  {item.badge}
                </span>
              ) : (
                <span className="text-sm font-bold text-gray-800">{item.value}</span>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Section 2: 网格划分 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
        <p className="text-sm font-black text-gray-800 mb-4">网格划分</p>
        <div className="space-y-2">
          {STREETS.map(street => {
            const expanded = expandedStreets.has(street.name);
            return (
              <div key={street.name} className="border border-gray-100 rounded-xl overflow-hidden">
                <button
                  onClick={() => toggleStreet(street.name)}
                  className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    {expanded
                      ? <ChevronDown className="w-4 h-4 text-gray-400" />
                      : <ChevronRight className="w-4 h-4 text-gray-400" />
                    }
                    <span className="text-sm font-bold text-gray-800">{street.name}</span>
                    <span className="text-[11px] text-gray-400">{street.communities.length}社区</span>
                  </div>
                </button>
                {expanded && (
                  <div className="px-4 pb-3 flex flex-wrap gap-2">
                    {street.communities.map(c => (
                      <span
                        key={c.name}
                        className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-blue-50 text-blue-600"
                      >
                        {c.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Section 3: 服务边界 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
        <p className="text-sm font-black text-gray-800 mb-4">服务边界</p>
        <div className="grid grid-cols-2 gap-6">
          <div>
            <p className="text-xs text-gray-400 mb-1">服务人群范围</p>
            <p className="text-sm font-bold text-gray-800">杨浦区签约家医参保人及其家庭成员</p>
          </div>
          <div>
            <p className="text-xs text-gray-400 mb-1">地理范围</p>
            <p className="text-sm font-bold text-gray-800">上海市杨浦区行政辖区内5个街道</p>
          </div>
        </div>
      </div>

      {/* Section 4: 阈值参数 */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100">
          <p className="text-sm font-black text-gray-800">阈值参数</p>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              <th className="px-4 py-2.5 text-left text-[10px] font-black text-gray-400 uppercase tracking-wider">参数名</th>
              <th className="px-4 py-2.5 text-left text-[10px] font-black text-gray-400 uppercase tracking-wider">当前值</th>
              <th className="px-4 py-2.5 text-left text-[10px] font-black text-gray-400 uppercase tracking-wider">说明</th>
              <th className="px-4 py-2.5 text-right text-[10px] font-black text-gray-400 uppercase tracking-wider">操作</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {THRESHOLDS.map(param => (
              <tr key={param.name} className="hover:bg-gray-50 transition-colors">
                <td className="px-4 py-3 font-bold text-gray-800">{param.name}</td>
                <td className="px-4 py-3">
                  <span className="text-sm font-black text-blue-700">{param.value}</span>
                </td>
                <td className="px-4 py-3 text-xs text-gray-500">{param.desc}</td>
                <td className="px-4 py-3 text-right">
                  <button
                    disabled
                    title="功能开发中"
                    className="px-3 py-1.5 rounded-lg border border-gray-200 text-[11px] font-bold text-gray-300 cursor-not-allowed"
                  >
                    编辑
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default RuleProject;
