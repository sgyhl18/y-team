// frontend/admin/pages/CapitationRiskPage.tsx
import React, { useState } from 'react';
import {
  Settings, Calculator, FileText, RefreshCw, Info, ChevronDown,
  CreditCard, Award, AlertTriangle, CheckCircle2, TrendingUp, TrendingDown,
} from 'lucide-react';
import {
  CAP_BASE_RATES, CAP_AGE_WEIGHTS, CAP_HOSP_WEIGHTS, CAP_DX_WEIGHTS,
  CAP_LTC_WEIGHTS, CAP_NORM_PARAMS, CAP_CARE_COORD_PARAMS,
  CAP_DEFAULT_TEAM_GROUPS, CAP_MONTHLY_RECORDS,
  CAP_SHARING_TIERS, CAP_LOSS_CORRIDOR, CAP_SAVING_CAP_PCT,
  CAP_KPI_DIMENSIONS, CAP_KPI_GRADES,
  CapGroupKey, CapTeamGroup, CapCareCoordParams, CapKpiGrade,
} from '../api';

// ── helpers ──────────────────────────────────────────────────────────────────

function fmt(n: number, digits = 0) {
  return n.toLocaleString('zh-CN', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

const GROUP_COLORS: Record<CapGroupKey, { bg: string; text: string; border: string }> = {
  EMP_HR:  { bg: 'bg-blue-50',   text: 'text-blue-700',   border: 'border-blue-200' },
  RES_HR:  { bg: 'bg-teal-50',   text: 'text-teal-700',   border: 'border-teal-200' },
  EMP_LTC: { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200' },
  RES_LTC: { bg: 'bg-rose-50',   text: 'text-rose-700',   border: 'border-rose-200' },
};

// ── Tab 1: 参数配置 ────────────────────────────────────────────────────────────

function Tab1Config({ onCareCoordChange, careCoordParams }: {
  onCareCoordChange: (p: CapCareCoordParams) => void;
  careCoordParams: CapCareCoordParams;
}) {
  const normParams = CAP_NORM_PARAMS;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-gray-900">参数配置</h2>
        <p className="text-sm text-gray-500 mt-0.5">人头费基础费率、风险权重映射表及协调管理费参数配置</p>
      </div>

      {/* Section A: BaseRate 4-quadrant */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
          <Settings className="w-4 h-4 text-blue-500" />
          基础费率（元/人/月）
        </h3>
        <div className="grid grid-cols-2 gap-4">
          {CAP_BASE_RATES.map(r => {
            const c = GROUP_COLORS[r.groupKey];
            return (
              <div key={r.groupKey} className={`rounded-xl border p-4 ${c.bg} ${c.border}`}>
                <p className={`text-xs font-medium mb-1 ${c.text}`}>{r.label}</p>
                <p className={`text-3xl font-black ${c.text}`}>¥{fmt(r.baseRate)}</p>
                <p className="text-xs text-gray-500 mt-1">元/人/月</p>
              </div>
            );
          })}
        </div>
        <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-lg flex gap-2">
          <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <p className="text-xs text-amber-700">基础费率由区医保局年度预算文件确定，如需修改请联系系统管理员更新配置。</p>
        </div>
      </div>

      {/* Section B: Risk factor tables (4 tables in 2x2 grid) */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-4">风险权重映射表</h3>
        <div className="grid grid-cols-2 gap-6">
          {/* w_age */}
          <div>
            <p className="text-xs font-semibold text-gray-600 mb-2">年龄权重 (w_age)</p>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left py-1 font-medium text-gray-500">年龄区间</th>
                  <th className="text-right py-1 font-medium text-gray-500">权重值</th>
                </tr>
              </thead>
              <tbody>
                {CAP_AGE_WEIGHTS.map(w => (
                  <tr key={w.ageRange} className="border-b border-gray-50">
                    <td className="py-1.5 text-gray-700">{w.ageRange}</td>
                    <td className="py-1.5 text-right font-mono font-semibold text-blue-700">{w.weight.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* w_hosp */}
          <div>
            <p className="text-xs font-semibold text-gray-600 mb-2">住院次数权重 (w_hosp)</p>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left py-1 font-medium text-gray-500">住院次数</th>
                  <th className="text-right py-1 font-medium text-gray-500">权重值</th>
                </tr>
              </thead>
              <tbody>
                {CAP_HOSP_WEIGHTS.map(w => (
                  <tr key={w.hospTimes} className="border-b border-gray-50">
                    <td className="py-1.5 text-gray-700">{w.hospTimes}</td>
                    <td className="py-1.5 text-right font-mono font-semibold text-teal-700">{w.weight.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* w_dx */}
          <div>
            <p className="text-xs font-semibold text-gray-600 mb-2">病种命中权重 (w_dx)</p>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left py-1 font-medium text-gray-500">命中病种数</th>
                  <th className="text-right py-1 font-medium text-gray-500">权重值</th>
                </tr>
              </thead>
              <tbody>
                {CAP_DX_WEIGHTS.map(w => (
                  <tr key={w.dxCount} className="border-b border-gray-50">
                    <td className="py-1.5 text-gray-700">{w.dxCount}</td>
                    <td className="py-1.5 text-right font-mono font-semibold text-purple-700">{w.weight.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* w_ltc */}
          <div>
            <p className="text-xs font-semibold text-gray-600 mb-2">
              长护等级权重 (w_ltc)
              <span className="text-gray-400 font-normal ml-1">仅长护分组适用</span>
            </p>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-left py-1 font-medium text-gray-500">长护等级</th>
                  <th className="text-right py-1 font-medium text-gray-500">权重值</th>
                </tr>
              </thead>
              <tbody>
                {CAP_LTC_WEIGHTS.map(w => (
                  <tr key={w.ltcLevel} className="border-b border-gray-50">
                    <td className="py-1.5 text-gray-700">{w.ltcLevel}</td>
                    <td className="py-1.5 text-right font-mono font-semibold text-rose-700">{w.weight.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Section C: Normalization params (read-only, batch-calculated) */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-gray-700">区级标准化基准值（批量计算，只读）</h3>
          <span className="text-xs text-gray-400 flex items-center gap-1">
            <RefreshCw className="w-3 h-3" />
            上次更新：{normParams[0]?.updatedAt}
          </span>
        </div>
        <div className="grid grid-cols-4 gap-3">
          {normParams.map(n => {
            const c = GROUP_COLORS[n.groupKey];
            const label = CAP_BASE_RATES.find(r => r.groupKey === n.groupKey)?.label ?? n.groupKey;
            return (
              <div key={n.groupKey} className={`rounded-xl border p-3 text-center ${c.bg} ${c.border}`}>
                <p className="text-xs text-gray-500 mb-1">{label}</p>
                <p className={`text-xl font-black font-mono ${c.text}`}>{n.avgRawWeight.toFixed(2)}</p>
                <p className="text-[10px] text-gray-400 mt-0.5">均值原始权重</p>
              </div>
            );
          })}
        </div>
        <div className="mt-3 p-3 bg-gray-50 border border-gray-200 rounded-lg flex gap-2">
          <Info className="w-4 h-4 text-gray-400 shrink-0 mt-0.5" />
          <p className="text-xs text-gray-500">
            标准化基准值 = 该分组全区签约人平均原始风险权重（RawWeight = w_age × w_hosp × w_dx × w_ltc）。
            系统每月1日自动重跑批量计算，不可手动修改。
          </p>
        </div>
      </div>

      {/* Section D: CareCoordFee params (editable) */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-4">协调管理费参数（可配置）</h3>
        <div className="grid grid-cols-2 gap-4">
          {([
            ['固定团队费', 'fixedTeamFee', '元/月', '团队每月固定行政协调费用'],
            ['高危管理费', 'feePerHR',    '元/人/月', '高危签约人每月管理费'],
            ['长护管理费', 'feePerLTC',   '元/人/月', '长护签约人每月管理费'],
            ['任务激励费', 'feePerTask',  '元/任务',  '每完成一项有效健康任务的奖励'],
          ] as [string, keyof CapCareCoordParams, string, string][]).map(([label, key, unit, desc]) => (
            <div key={key} className="space-y-1">
              <label htmlFor={`care-coord-${key}`} className="text-xs text-gray-500">{label}</label>
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-400">¥</span>
                <input
                  id={`care-coord-${key}`}
                  type="number"
                  min="0"
                  value={careCoordParams[key]}
                  onChange={e => onCareCoordChange({ ...careCoordParams, [key]: Math.max(0, Number(e.target.value)) })}
                  className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono font-semibold focus:outline-none focus:ring-2 focus:ring-blue-300"
                />
                <span className="text-xs text-gray-400 whitespace-nowrap">{unit}</span>
              </div>
              <p className="text-[10px] text-gray-400">{desc}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-700">
          <p className="font-medium mb-1">协调管理费计算公式</p>
          <code className="block font-mono text-[11px] leading-relaxed">
            CareCoordFee = FixedTeamFee + feePerHR × N_HR + feePerLTC × N_LTC + feePerTask × N_task
          </code>
          <code className="block font-mono text-[11px] mt-1">
            N_task = N_HR×0.6 + N_LTC×1.0 + N_total×0.1 + N_LTC×0.05
          </code>
        </div>
      </div>
    </div>
  );
}

// ── Budget calculation pure functions ────────────────────────────────────────

function calcRawWeight(g: CapTeamGroup): number {
  const base = CAP_BASE_RATES.find(r => r.groupKey === g.groupKey);
  const isLtc = base?.isLtc ?? false;
  return g.avgAgeWeight * g.avgHospWeight * g.avgDxWeight * (isLtc ? g.avgLtcWeight : 1);
}

function calcRiskWeight(g: CapTeamGroup): number {
  const raw = calcRawWeight(g);
  const norm = CAP_NORM_PARAMS.find(n => n.groupKey === g.groupKey)?.avgRawWeight ?? 1;
  return raw / norm;
}

function calcSubBudget(g: CapTeamGroup): number {
  const baseRate = CAP_BASE_RATES.find(r => r.groupKey === g.groupKey)?.baseRate ?? 0;
  return baseRate * g.count * calcRiskWeight(g);
}

function calcCareCoordFee(groups: CapTeamGroup[], params: CapCareCoordParams): number {
  const nHR    = groups.filter(g => g.groupKey === 'EMP_HR' || g.groupKey === 'RES_HR').reduce((s, g) => s + g.count, 0);
  const nLTC   = groups.filter(g => g.groupKey === 'EMP_LTC' || g.groupKey === 'RES_LTC').reduce((s, g) => s + g.count, 0);
  const nTotal = groups.reduce((s, g) => s + g.count, 0);
  const nTask  = nHR * 0.6 + nLTC * 1.0 + nTotal * 0.1 + nLTC * 0.05;
  return params.fixedTeamFee + params.feePerHR * nHR + params.feePerLTC * nLTC + params.feePerTask * nTask;
}

const AGE_OPTIONS  = CAP_AGE_WEIGHTS.map(w => ({ label: w.ageRange, value: w.weight }));
const HOSP_OPTIONS = CAP_HOSP_WEIGHTS.map(w => ({ label: w.hospTimes, value: w.weight }));
const DX_OPTIONS   = CAP_DX_WEIGHTS.map(w => ({ label: w.dxCount, value: w.weight }));
const LTC_OPTIONS  = CAP_LTC_WEIGHTS.map(w => ({ label: w.ltcLevel, value: w.weight }));

function WeightSelect({ id, options, value, onChange }: {
  id: string;
  options: { label: string; value: number }[];
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <select
      id={id}
      value={value}
      onChange={e => onChange(Number(e.target.value))}
      className="w-full border border-gray-200 rounded-lg px-2 py-1.5 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-300 bg-white"
    >
      {options.map(o => (
        <option key={o.label} value={o.value}>{o.label} ({o.value.toFixed(2)})</option>
      ))}
    </select>
  );
}

// ── Tab 2: 预算测算 ────────────────────────────────────────────────────────────

function Tab2Calculator({ careCoordParams, groups, onGroupsChange }: {
  careCoordParams: CapCareCoordParams;
  groups: CapTeamGroup[];
  onGroupsChange: (groups: CapTeamGroup[]) => void;
}) {
  const updateGroup = (key: CapGroupKey, patch: Partial<CapTeamGroup>) => {
    onGroupsChange(groups.map(g => g.groupKey === key ? { ...g, ...patch } : g));
  };

  const careCoord   = calcCareCoordFee(groups, careCoordParams);
  const totalBudget = groups.reduce((s, g) => s + calcSubBudget(g), 0) + careCoord;
  const nHR         = groups.filter(g => g.groupKey === 'EMP_HR' || g.groupKey === 'RES_HR').reduce((s, g) => s + g.count, 0);
  const nLTC        = groups.filter(g => g.groupKey === 'EMP_LTC' || g.groupKey === 'RES_LTC').reduce((s, g) => s + g.count, 0);
  const nTotal      = groups.reduce((s, g) => s + g.count, 0);
  const nTask       = nHR * 0.6 + nLTC * 1.0 + nTotal * 0.1 + nLTC * 0.05;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-gray-900">预算测算</h2>
        <p className="text-sm text-gray-500 mt-0.5">
          输入各分组人数及风险因子均值，实时计算团队月度预算
        </p>
      </div>

      {/* Group Input Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-100">
            <tr>
              {['分组', '人数', 'w_age 均值', 'w_hosp 均值', 'w_dx 均值', 'w_ltc 均值', '原始权重', '风险权重', '分组预算'].map(h => (
                <th key={h} className="px-3 py-3 text-left text-xs font-semibold text-gray-500 uppercase whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {groups.map(g => {
              const base  = CAP_BASE_RATES.find(r => r.groupKey === g.groupKey);
              const isLtc = base?.isLtc ?? false;
              const c     = GROUP_COLORS[g.groupKey];
              const rawW  = calcRawWeight(g);
              const riskW = calcRiskWeight(g);
              const sub   = calcSubBudget(g);

              return (
                <tr key={g.groupKey} className="hover:bg-gray-50">
                  <td className="px-3 py-3">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${c.bg} ${c.text}`}>
                      {g.label}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min="0"
                      value={g.count}
                      onChange={e => updateGroup(g.groupKey, { count: Math.max(0, Number(e.target.value)) })}
                      className="w-20 border border-gray-200 rounded-lg px-2 py-1.5 text-sm font-mono text-center focus:outline-none focus:ring-2 focus:ring-blue-300"
                    />
                  </td>
                  <td className="px-3 py-2">
                    <WeightSelect
                      id={`age-${g.groupKey}`}
                      options={AGE_OPTIONS}
                      value={g.avgAgeWeight}
                      onChange={v => updateGroup(g.groupKey, { avgAgeWeight: v })}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <WeightSelect
                      id={`hosp-${g.groupKey}`}
                      options={HOSP_OPTIONS}
                      value={g.avgHospWeight}
                      onChange={v => updateGroup(g.groupKey, { avgHospWeight: v })}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <WeightSelect
                      id={`dx-${g.groupKey}`}
                      options={DX_OPTIONS}
                      value={g.avgDxWeight}
                      onChange={v => updateGroup(g.groupKey, { avgDxWeight: v })}
                    />
                  </td>
                  <td className="px-3 py-2">
                    {isLtc ? (
                      <WeightSelect
                        id={`ltc-${g.groupKey}`}
                        options={LTC_OPTIONS}
                        value={g.avgLtcWeight}
                        onChange={v => updateGroup(g.groupKey, { avgLtcWeight: v })}
                      />
                    ) : (
                      <span className="text-xs text-gray-300 px-2">—</span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-xs text-gray-600">{rawW.toFixed(3)}</td>
                  <td className="px-3 py-3 text-right font-mono text-xs font-semibold text-blue-700">{riskW.toFixed(3)}</td>
                  <td className="px-3 py-3 text-right font-semibold text-gray-900">¥{fmt(Math.round(sub))}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Budget Breakdown */}
      <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl border border-blue-200 p-6">
        <h3 className="text-sm font-semibold text-blue-900 mb-4 flex items-center gap-2">
          <Calculator className="w-4 h-4" />
          月度预算汇总
        </h3>
        <div className="space-y-2 mb-4">
          {groups.map(g => {
            const c   = GROUP_COLORS[g.groupKey];
            const sub = calcSubBudget(g);
            const br  = CAP_BASE_RATES.find(r => r.groupKey === g.groupKey)?.baseRate ?? 0;
            return (
              <div key={g.groupKey} className="flex items-center justify-between text-sm">
                <span className={`flex items-center gap-2 ${c.text}`}>
                  <span className={`w-2 h-2 rounded-full ${c.bg} border ${c.border}`} />
                  {g.label}（{g.count}人 × ¥{br}/月 × RW {calcRiskWeight(g).toFixed(3)}）
                </span>
                <span className="font-semibold text-gray-800">¥{fmt(Math.round(sub))}</span>
              </div>
            );
          })}
          <div className="flex items-center justify-between text-sm border-t border-blue-200 pt-2 mt-2">
            <span className="text-gray-600">
              协调管理费（固定¥{fmt(careCoordParams.fixedTeamFee)} + HR{nHR}人×¥{careCoordParams.feePerHR} + LTC{nLTC}人×¥{careCoordParams.feePerLTC} + {nTask.toFixed(1)}任务×¥{careCoordParams.feePerTask}）
            </span>
            <span className="font-semibold text-amber-700">¥{fmt(Math.round(careCoord))}</span>
          </div>
          <div className="flex items-center justify-between text-base font-black border-t border-blue-300 pt-3 mt-2">
            <span className="text-blue-900">月度预算总额</span>
            <span className="text-blue-700 text-2xl">¥{fmt(Math.round(totalBudget))}</span>
          </div>
        </div>
        <div className="bg-white rounded-lg p-3 border border-blue-200 text-xs text-gray-600 font-mono leading-relaxed">
          Budget = Σ(BaseRate × Count × RiskWeight) + CareCoordFee<br />
          RiskWeight_i = (w_age × w_hosp × w_dx × w_ltc) / AvgRawWeight[group]
        </div>
      </div>
    </div>
  );
}

// ── Tab 3: 月度台账 ────────────────────────────────────────────────────────────

function Tab3Ledger() {
  const records = CAP_MONTHLY_RECORDS;
  const [expandedId, setExpandedId] = useState<number | null>(null);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-gray-900">月度台账</h2>
        <p className="text-sm text-gray-500 mt-0.5">各月预算总额及 90% 预付 / 10% 绩效留存拆分，含分组明细</p>
      </div>

      {/* Summary cards from latest record */}
      {records.length > 0 && (() => {
        const latest = records[records.length - 1];
        return (
          <div className="grid grid-cols-4 gap-4">
            {latest.groups.map(grp => {
              const base = CAP_BASE_RATES.find(r => r.groupKey === grp.groupKey);
              const c = GROUP_COLORS[grp.groupKey];
              return (
                <div key={grp.groupKey} className={`rounded-xl border p-4 ${c.bg} ${c.border}`}>
                  <p className="text-xs text-gray-500 mb-1">{base?.label ?? grp.groupKey}</p>
                  <p className={`text-xl font-black ${c.text}`}>¥{fmt(Math.round(grp.subBudget))}</p>
                  <p className="text-xs text-gray-500 mt-1">{grp.count}人 · RW {grp.riskWeight.toFixed(2)}</p>
                </div>
              );
            })}
          </div>
        );
      })()}

      {/* Records table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-100">
            <tr>
              <th className="px-3 py-3 text-left text-xs font-semibold text-gray-500 uppercase w-8" />
              <th className="px-3 py-3 text-left text-xs font-semibold text-gray-500 uppercase">年月</th>
              <th className="px-3 py-3 text-left text-xs font-semibold text-gray-500 uppercase">团队</th>
              <th className="px-3 py-3 text-right text-xs font-semibold text-gray-500 uppercase">月度预算</th>
              <th className="px-3 py-3 text-right text-xs font-semibold text-green-600 uppercase">预付（90%）</th>
              <th className="px-3 py-3 text-right text-xs font-semibold text-amber-600 uppercase">绩效留存（10%）</th>
              <th className="px-3 py-3 text-right text-xs font-semibold text-gray-500 uppercase">实际发生</th>
              <th className="px-3 py-3 text-right text-xs font-semibold text-gray-500 uppercase">节余/超支</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {records.map(rec => {
              const isExpanded = expandedId === rec.id;
              const saving = rec.savingOrLoss;
              return (
                <React.Fragment key={rec.id}>
                  <tr
                    className="hover:bg-gray-50 cursor-pointer"
                    onClick={() => setExpandedId(isExpanded ? null : rec.id)}
                  >
                    <td className="px-3 py-3 text-gray-400">
                      <ChevronDown className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                    </td>
                    <td className="px-3 py-3 font-semibold text-gray-800">{rec.yearMonth}</td>
                    <td className="px-3 py-3 text-gray-600">{rec.teamName}</td>
                    <td className="px-3 py-3 text-right font-bold text-gray-900">¥{fmt(Math.round(rec.totalBudget))}</td>
                    <td className="px-3 py-3 text-right font-mono text-green-700">¥{fmt(Math.round(rec.prepaidAmount))}</td>
                    <td className="px-3 py-3 text-right font-mono text-amber-700">¥{fmt(Math.round(rec.retainedAmount))}</td>
                    <td className="px-3 py-3 text-right font-mono text-gray-600">
                      {rec.actualCost != null ? `¥${fmt(rec.actualCost)}` : <span className="text-gray-300">—</span>}
                    </td>
                    <td className="px-3 py-3 text-right font-semibold">
                      {saving != null ? (
                        <span className={`flex items-center justify-end gap-1 ${saving >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                          {saving >= 0
                            ? <TrendingUp className="w-3 h-3" />
                            : <TrendingDown className="w-3 h-3" />}
                          ¥{fmt(Math.abs(saving))}
                        </span>
                      ) : <span className="text-gray-300">—</span>}
                    </td>
                  </tr>
                  {isExpanded && (
                    <tr>
                      <td colSpan={8} className="bg-gray-50 px-8 pb-3 pt-1">
                        <div className="grid grid-cols-4 gap-2">
                          {rec.groups.map(grp => {
                            const base = CAP_BASE_RATES.find(r => r.groupKey === grp.groupKey);
                            const c = GROUP_COLORS[grp.groupKey];
                            return (
                              <div key={grp.groupKey} className={`rounded-lg border px-3 py-2 text-xs ${c.bg} ${c.border}`}>
                                <p className={`font-semibold mb-1 ${c.text}`}>{base?.label}</p>
                                <p className="text-gray-500">{grp.count} 人</p>
                                <p className="text-gray-500">风险权重 {grp.riskWeight.toFixed(3)}</p>
                                <p className={`font-bold mt-1 ${c.text}`}>¥{fmt(Math.round(grp.subBudget))}</p>
                              </div>
                            );
                          })}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Tab 4: 拨付与清算 ──────────────────────────────────────────────────────────

function Tab4Settlement() {
  const latestRecord = CAP_MONTHLY_RECORDS[CAP_MONTHLY_RECORDS.length - 1];
  const [simBudget, setSimBudget]     = useState(646162);
  const [simActual, setSimActual]     = useState(600000);
  const [simGrade, setSimGrade]       = useState<CapKpiGrade['grade']>('B');

  const saving      = simBudget - simActual;
  const savingRatio = saving / simBudget;
  const isOverrun   = saving < 0;

  // 节余分享计算
  const gradeInfo = CAP_KPI_GRADES.find(g => g.grade === simGrade)!;
  let teamGet = 0;
  if (!isOverrun) {
    let remaining = saving;
    for (const tier of CAP_SHARING_TIERS) {
      const tierMin = tier.minRatio * simBudget;
      const tierMax = tier.maxRatio === Infinity ? Infinity : tier.maxRatio * simBudget;
      const inTier  = Math.min(remaining, tierMax - tierMin);
      if (inTier <= 0) break;
      teamGet  += inTier * (gradeInfo.savingSharePct / 100);
      remaining -= inTier;
    }
    teamGet = Math.min(teamGet, simBudget * CAP_SAVING_CAP_PCT / 100); // 封顶
  }

  // 超支共担
  const overrun          = isOverrun ? Math.abs(saving) : 0;
  const teamMaxLoss      = simBudget * CAP_LOSS_CORRIDOR.teamMaxLossPct / 100;
  const teamActualShare  = isOverrun
    ? Math.min(overrun * (gradeInfo.lossSharePct / 100), teamMaxLoss)
    : 0;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-gray-900">拨付与清算</h2>
        <p className="text-sm text-gray-500 mt-0.5">月度预付机制、节余分享风险走廊、超支共担止损规则</p>
      </div>

      {/* Section A: 月度拨付机制 */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
          <CreditCard className="w-4 h-4 text-blue-500" />
          月度拨付机制
        </h3>
        <div className="grid grid-cols-2 gap-4 mb-4">
          <div className="rounded-xl border border-green-200 bg-green-50 p-4">
            <p className="text-xs font-medium text-green-700 mb-1">月度预付（当月拨付）</p>
            <p className="text-3xl font-black text-green-700">90%</p>
            <p className="text-xs text-gray-500 mt-1">按月拨付至签约社区医院，用于日常运营</p>
            {latestRecord && (
              <p className="text-sm font-semibold text-green-600 mt-2">
                最新月：¥{fmt(latestRecord.prepaidAmount)}
              </p>
            )}
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
            <p className="text-xs font-medium text-amber-700 mb-1">绩效留存（年终/季度清算）</p>
            <p className="text-3xl font-black text-amber-700">10%</p>
            <p className="text-xs text-gray-500 mt-1">年终或季度清算，按绩效评分决定发放比例</p>
            {latestRecord && (
              <p className="text-sm font-semibold text-amber-600 mt-2">
                最新月：¥{fmt(latestRecord.retainedAmount)}
              </p>
            )}
          </div>
        </div>
        <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg flex gap-2">
          <Info className="w-4 h-4 text-gray-400 shrink-0 mt-0.5" />
          <p className="text-xs text-gray-500">
            10% 留存在年度绩效考核通过后发放；若未通过合规硬门槛（Gate 1），留存额为零，不享受节余分成，并触发稽核整改。
          </p>
        </div>
      </div>

      {/* Section B: 风险走廊 */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-4">年度清算风险走廊</h3>

        {/* 节余分享三段 */}
        <p className="text-xs font-semibold text-gray-600 mb-3">节余分享规则（Saving = Budget − ActualCost &gt; 0）</p>
        <div className="space-y-2 mb-4">
          {CAP_SHARING_TIERS.map((tier, i) => (
            <div key={i} className="flex items-center gap-3">
              <div className="w-36 text-xs text-gray-600 shrink-0">{tier.label}</div>
              <div className="flex-1 bg-gray-100 rounded-full h-3 overflow-hidden">
                <div
                  className="h-3 rounded-full bg-green-400"
                  style={{ width: `${tier.teamSharePct}%` }}
                />
              </div>
              <div className="text-sm font-bold text-green-700 w-12 text-right">{tier.teamSharePct}%</div>
              <div className="text-xs text-gray-400 w-16">团队可留</div>
            </div>
          ))}
        </div>
        <div className="p-2 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-700 mb-4">
          封顶：团队可留用节余 ≤ 年度预算总额的 <strong>{CAP_SAVING_CAP_PCT}%</strong>，防止过度控费/少服务。
        </div>

        {/* 超支共担 */}
        <p className="text-xs font-semibold text-gray-600 mb-3">超支共担与止损规则（Loss = ActualCost − Budget &gt; 0）</p>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs">
            <p className="font-semibold text-red-700 mb-1">团队止损线</p>
            <p className="text-gray-600">社区医院年度最大承担额</p>
            <p className="text-lg font-black text-red-600 mt-1">≤ Budget × {CAP_LOSS_CORRIDOR.teamMaxLossPct}%</p>
            <p className="text-gray-400 mt-1">超出部分由医保基金兜底</p>
          </div>
          <div className="rounded-lg border border-orange-200 bg-orange-50 p-3 text-xs">
            <p className="font-semibold text-orange-700 mb-1">单人止损</p>
            <p className="text-gray-600">个案超出阈值不计入共担</p>
            <p className="text-sm font-bold text-orange-600 mt-1">{CAP_LOSS_CORRIDOR.individualStopLossLabel}</p>
            <p className="text-gray-400 mt-1">超阈值部分单独核算</p>
          </div>
        </div>
      </div>

      {/* Section C: 节余/超支模拟器 */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
          <Calculator className="w-4 h-4 text-blue-500" />
          节余 / 超支模拟器
        </h3>
        <div className="grid grid-cols-3 gap-4 mb-5">
          <div>
            <label className="text-xs text-gray-500 block mb-1">年度预算总额（元）</label>
            <input
              type="number" value={simBudget} min={0}
              onChange={e => setSimBudget(Math.max(0, Number(e.target.value)))}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-300"
            />
          </div>
          <div>
            <label className="text-xs text-gray-500 block mb-1">实际发生成本（元）</label>
            <input
              type="number" value={simActual} min={0}
              onChange={e => setSimActual(Math.max(0, Number(e.target.value)))}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-300"
            />
          </div>
          <div>
            <label className="text-xs text-gray-500 block mb-1">绩效等级</label>
            <select
              value={simGrade}
              onChange={e => setSimGrade(e.target.value as CapKpiGrade['grade'])}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
            >
              {CAP_KPI_GRADES.map(g => (
                <option key={g.grade} value={g.grade}>{g.grade}级（{g.label}，{g.scoreRange}分）</option>
              ))}
            </select>
          </div>
        </div>

        <div className={`rounded-xl border p-4 ${isOverrun ? 'bg-red-50 border-red-200' : 'bg-green-50 border-green-200'}`}>
          <div className="grid grid-cols-4 gap-4 text-center">
            <div>
              <p className="text-xs text-gray-500 mb-1">{isOverrun ? '超支金额' : '节余金额'}</p>
              <p className={`text-xl font-black ${isOverrun ? 'text-red-600' : 'text-green-600'}`}>
                ¥{fmt(Math.abs(saving))}
              </p>
              <p className="text-xs text-gray-400 mt-0.5">占预算 {Math.abs(savingRatio * 100).toFixed(1)}%</p>
            </div>
            <div>
              <p className="text-xs text-gray-500 mb-1">10%留存发放</p>
              <p className="text-xl font-black text-amber-700">
                ¥{fmt(Math.round(simBudget * 0.1 * gradeInfo.retentionPct / 100))}
              </p>
              <p className="text-xs text-gray-400 mt-0.5">{gradeInfo.retentionPct}% 发放</p>
            </div>
            {!isOverrun ? (
              <div>
                <p className="text-xs text-gray-500 mb-1">节余分成（团队获得）</p>
                <p className="text-xl font-black text-green-700">¥{fmt(Math.round(teamGet))}</p>
                <p className="text-xs text-gray-400 mt-0.5">按走廊规则 × {gradeInfo.savingSharePct}%</p>
              </div>
            ) : (
              <div>
                <p className="text-xs text-gray-500 mb-1">超支共担（团队承担）</p>
                <p className="text-xl font-black text-red-600">¥{fmt(Math.round(teamActualShare))}</p>
                <p className="text-xs text-gray-400 mt-0.5">共担比 {gradeInfo.lossSharePct}%，止损封顶</p>
              </div>
            )}
            <div>
              <p className="text-xs text-gray-500 mb-1">团队年度净收益</p>
              <p className={`text-xl font-black ${isOverrun ? 'text-red-600' : 'text-blue-700'}`}>
                ¥{fmt(Math.round(
                  simBudget * 0.1 * gradeInfo.retentionPct / 100
                  + (isOverrun ? -teamActualShare : teamGet)
                ))}
              </p>
              <p className="text-xs text-gray-400 mt-0.5">留存 + {isOverrun ? '共担' : '节余'}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Tab 5: 绩效考核 ────────────────────────────────────────────────────────────

const KPI_DIM_COLORS: Record<string, { bg: string; text: string; border: string; bar: string }> = {
  A: { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200', bar: 'bg-purple-400' },
  B: { bg: 'bg-rose-50',   text: 'text-rose-700',   border: 'border-rose-200',   bar: 'bg-rose-400'   },
  C: { bg: 'bg-blue-50',   text: 'text-blue-700',   border: 'border-blue-200',   bar: 'bg-blue-400'   },
  D: { bg: 'bg-emerald-50',text: 'text-emerald-700',border: 'border-emerald-200',bar: 'bg-emerald-400'},
};

function Tab5KPI() {
  const latestRecord    = CAP_MONTHLY_RECORDS[CAP_MONTHLY_RECORDS.length - 1];
  const retainedLatest  = latestRecord?.retainedAmount ?? 0;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-gray-900">绩效考核</h2>
        <p className="text-sm text-gray-500 mt-0.5">两道闸门 · 100分综合评分 · 等级与拨付比例映射</p>
      </div>

      {/* Section A: 两道闸门 */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
          <Award className="w-4 h-4 text-amber-500" />
          两道闸门机制
        </h3>
        <div className="grid grid-cols-2 gap-4">
          <div className="rounded-xl border border-orange-200 bg-orange-50 p-4">
            <div className="flex items-center gap-2 mb-2">
              <AlertTriangle className="w-5 h-5 text-orange-500" />
              <p className="text-sm font-bold text-orange-700">Gate 1 — 合规硬门槛（必过）</p>
            </div>
            <p className="text-xs text-gray-600 mb-3">未通过则直接判定为不合格，后续评分无效：</p>
            <ul className="space-y-1.5 text-xs text-gray-700">
              <li className="flex items-start gap-1.5"><span className="text-red-400 shrink-0 mt-0.5">✕</span>10% 绩效留存全额扣除（发放 0%）</li>
              <li className="flex items-start gap-1.5"><span className="text-red-400 shrink-0 mt-0.5">✕</span>不享受任何节余分成</li>
              <li className="flex items-start gap-1.5"><span className="text-red-400 shrink-0 mt-0.5">✕</span>触发医保局稽核与整改通知</li>
              <li className="flex items-start gap-1.5"><span className="text-red-400 shrink-0 mt-0.5">✕</span>超支共担比例提升至最高档 30%</li>
            </ul>
          </div>
          <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle2 className="w-5 h-5 text-blue-500" />
              <p className="text-sm font-bold text-blue-700">Gate 2 — 综合评分（100分制）</p>
            </div>
            <p className="text-xs text-gray-600 mb-3">通过 Gate 1 后进入评分，4个维度加权求和：</p>
            <div className="space-y-1.5">
              {CAP_KPI_DIMENSIONS.map(d => {
                const c = KPI_DIM_COLORS[d.key];
                return (
                  <div key={d.key} className="flex items-center gap-2">
                    <span className={`text-xs font-bold w-5 ${c.text}`}>{d.key}</span>
                    <div className="flex-1 bg-white rounded-full h-2 border border-gray-200 overflow-hidden">
                      <div className={`h-2 rounded-full ${c.bar}`} style={{ width: `${d.weight}%` }} />
                    </div>
                    <span className="text-xs font-semibold text-gray-700 w-8 text-right">{d.weight}%</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Section B: 评分维度详情 */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-4">评分维度详情</h3>
        <div className="grid grid-cols-2 gap-4">
          {CAP_KPI_DIMENSIONS.map(d => {
            const c = KPI_DIM_COLORS[d.key];
            return (
              <div key={d.key} className={`rounded-xl border p-4 ${c.bg} ${c.border}`}>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className={`text-lg font-black ${c.text}`}>{d.key}</span>
                    <p className={`text-xs font-semibold ${c.text}`}>{d.label}</p>
                  </div>
                  <span className={`text-2xl font-black ${c.text}`}>{d.weight}%</span>
                </div>
                <ul className="space-y-1">
                  {d.indicators.map(ind => (
                    <li key={ind} className="flex items-center gap-1.5 text-xs text-gray-600">
                      <span className={`w-1.5 h-1.5 rounded-full ${c.bar} shrink-0`} />
                      {ind}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </div>

      {/* Section C: 绩效等级与拨付映射 */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5">
        <h3 className="text-sm font-semibold text-gray-700 mb-4">绩效等级与拨付比例映射</h3>
        <div className="overflow-hidden rounded-xl border border-gray-200">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                {['等级', '评分区间', '10%留存发放', '节余分成比例', '超支共担比例',
                  `当前月留存可领（最新月¥${fmt(retainedLatest)}）`].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {CAP_KPI_GRADES.map(g => {
                const bgMap: Record<string, string> = { A: 'bg-purple-50', B: 'bg-blue-50', C: 'bg-gray-50', D: 'bg-red-50' };
                const textMap: Record<string, string> = { A: 'text-purple-700', B: 'text-blue-700', C: 'text-gray-700', D: 'text-red-600' };
                const payout = Math.round(retainedLatest * g.retentionPct / 100);
                return (
                  <tr key={g.grade} className={bgMap[g.grade]}>
                    <td className="px-4 py-3">
                      <span className={`font-black text-lg ${textMap[g.grade]}`}>{g.grade}</span>
                      <span className="text-xs text-gray-500 ml-1">{g.label}</span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-gray-700">{g.scoreRange}</td>
                    <td className="px-4 py-3">
                      <span className={`font-bold ${g.retentionPct === 100 ? 'text-green-600' : g.retentionPct === 0 ? 'text-red-500' : 'text-amber-600'}`}>
                        {g.retentionPct}%
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-green-700">{g.savingSharePct}%</td>
                    <td className="px-4 py-3 font-semibold text-red-600">{g.lossSharePct}%</td>
                    <td className="px-4 py-3 font-bold text-gray-800">
                      {g.retentionPct === 0
                        ? <span className="text-red-400">¥0（不合格）</span>
                        : `¥${fmt(payout)}`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────

const CapitationRiskPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'config' | 'calc' | 'ledger' | 'settlement' | 'kpi'>('config');
  const [careCoordParams, setCareCoordParams] = useState(CAP_CARE_COORD_PARAMS);
  const [groups, setGroups] = useState<CapTeamGroup[]>(CAP_DEFAULT_TEAM_GROUPS);

  const tabs = [
    { key: 'config'     as const, label: '参数配置',   icon: Settings },
    { key: 'calc'       as const, label: '预算测算',   icon: Calculator },
    { key: 'ledger'     as const, label: '月度台账',   icon: FileText },
    { key: 'settlement' as const, label: '拨付与清算', icon: CreditCard },
    { key: 'kpi'        as const, label: '绩效考核',   icon: Award },
  ];

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">签约人头费风险调节</h1>
        <p className="text-sm text-gray-500 mt-1">
          上海专属·门诊+长护签约人头费风险调节模型（4分组 × 4因子风险权重）
        </p>
      </div>

      {/* Tab Bar */}
      <div className="flex gap-1 bg-gray-100 rounded-xl p-1">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setActiveTab(key)}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-colors ${
              activeTab === key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'config' && (
        <Tab1Config careCoordParams={careCoordParams} onCareCoordChange={setCareCoordParams} />
      )}
      {activeTab === 'calc' && <Tab2Calculator careCoordParams={careCoordParams} groups={groups} onGroupsChange={setGroups} />}
      {activeTab === 'ledger' && <Tab3Ledger />}
      {activeTab === 'settlement' && <Tab4Settlement />}
      {activeTab === 'kpi' && <Tab5KPI />}
    </div>
  );
};

export default CapitationRiskPage;
