import React, { useEffect, useState, useCallback } from 'react';
import { ChevronDown, X, FlaskConical, TrendingDown, TrendingUp, Minus } from 'lucide-react';
import {
  ScatterChart, Scatter, XAxis, YAxis, ZAxis, Tooltip,
  ResponsiveContainer, Legend, ReferenceLine,
} from 'recharts';
import {
  getTaskCompletionScatter, getTaskClaimsComparison, getTaskCombinationEffects,
  TaskCompletionScatter, TaskClaimsComparison, TaskCombinationEffect,
} from '../api';
import { DataLevelBadge, SimulatedDataBanner } from '../../shared/DataLevelBadge';
import { EmptyView, ErrorView, LoadingView, EMPTY_MESSAGES } from '../../shared/StateViews';

const GROUP_OPTIONS  = ['全体', 'HTN慢病组', 'DM慢病组', 'COMBO组'];
const WINDOW_OPTIONS = ['最近1年', '最近2年'];

const GROUP_COLORS: Record<string, string> = {
  HTN: '#f43f5e', DM: '#3b82f6', COMBO: '#8b5cf6',
};

const ScatterTooltip = ({ active, payload }: { active?: boolean; payload?: Array<{ payload: TaskCompletionScatter }> }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload;
  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-lg px-3 py-2 text-xs">
      <p className="font-bold text-gray-800">{d.label}</p>
      <p className="text-gray-500">任务完成率: <strong>{(d.completionRate * 100).toFixed(0)}%</strong></p>
      <p className="text-gray-500">升级转化率: <strong>{(d.upgradeRate * 100).toFixed(0)}%</strong></p>
    </div>
  );
};

const TaskValueAnalysisPage: React.FC = () => {
  const [group,  setGroup]  = useState(GROUP_OPTIONS[0]);
  const [timeWindow, setTimeWindow] = useState(WINDOW_OPTIONS[0]);
  const [scatter,    setScatter]    = useState<TaskCompletionScatter[]>([]);
  const [claims,     setClaims]     = useState<TaskClaimsComparison[]>([]);
  const [combos,     setCombos]     = useState<TaskCombinationEffect[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState(false);
  const [selectedTask, setSelectedTask] = useState<TaskClaimsComparison | null>(null);
  const [participantPct, setParticipantPct] = useState(25);
  const [doctorPct,      setDoctorPct]      = useState(50);

  // Pricing drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [expName, setExpName]       = useState('');
  const [expGroup, setExpGroup]     = useState<'random' | 'city' | 'disease'>('random');
  const [expWindow, setExpWindow]   = useState<'30' | '60' | '90' | '180'>('90');
  const [expControl, setExpControl] = useState('普通任务组');

  const platformPct = 100 - participantPct - doctorPct;

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    const groupParam = group === GROUP_OPTIONS[0] ? undefined
      : group.replace('慢病组', '').replace('组', '');
    try {
      const [s, c, co] = await Promise.all([
        getTaskCompletionScatter(groupParam),
        getTaskClaimsComparison(groupParam),
        getTaskCombinationEffects(),
      ]);
      setScatter(s.data ?? []);
      setClaims(c.data ?? []);
      setCombos(co.data ?? []);
      setSelectedTask((c.data ?? [])[1] ?? (c.data ?? [])[0] ?? null);
    } catch {
      setError(true);
      setScatter([]);
      setClaims([]);
      setCombos([]);
      setSelectedTask(null);
    } finally {
      setLoading(false);
    }
  }, [group, timeWindow]);

  useEffect(() => { load(); }, [load]);

  const r2 = (() => {
    if (scatter.length < 2) return 0;
    const n  = scatter.length;
    const sx  = scatter.reduce((a, d) => a + d.completionRate, 0);
    const sy  = scatter.reduce((a, d) => a + d.upgradeRate, 0);
    const sxy = scatter.reduce((a, d) => a + d.completionRate * d.upgradeRate, 0);
    const sxx = scatter.reduce((a, d) => a + d.completionRate ** 2, 0);
    const slope = (n * sxy - sx * sy) / (n * sxx - sx ** 2);
    const intercept = (sy - slope * sx) / n;
    const ssRes = scatter.reduce((a, d) => a + (d.upgradeRate - (slope * d.completionRate + intercept)) ** 2, 0);
    const ssTot = scatter.reduce((a, d) => a + (d.upgradeRate - sy / n) ** 2, 0);
    return ssTot ? 1 - ssRes / ssTot : 0;
  })();

  const high = scatter.filter(d => d.completionRate >= 0.8);
  const low  = scatter.filter(d => d.completionRate < 0.4);
  const highAvg = high.length ? high.reduce((a, d) => a + d.upgradeRate, 0) / high.length : 0;
  const lowAvg  = low.length  ? low.reduce((a, d) => a + d.upgradeRate, 0)  / low.length  : 0;

  const calcIncentive = (task: TaskClaimsComparison | null) => {
    if (!task) return { base: 0, saving: 0, count: 0, total: 0, participant: 0, doctor: 0, platform: 0 };
    const base   = 3200;
    const saving = Math.round(base * task.reduction / 100);
    const count  = task.sampleCompleted;
    const total  = saving * count;
    return {
      base, saving, count, total,
      participant: Math.round(saving * participantPct / 100),
      doctor:      Math.round(saving * doctorPct      / 100),
      platform:    Math.round(saving * platformPct    / 100),
    };
  };
  const incentive = calcIncentive(selectedTask);

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-black text-gray-900">健康任务价值分析</h1>
            <DataLevelBadge level="simulated" />
          </div>
          <p className="text-sm text-gray-400 mt-0.5">任务完成度 → 产品升级 / 理赔控费 双维价值量化</p>
        </div>
        <div className="flex items-center gap-2">
          {([
            [group, setGroup, GROUP_OPTIONS],
            [timeWindow, setTimeWindow, WINDOW_OPTIONS],
          ] as [string, React.Dispatch<React.SetStateAction<string>>, string[]][]).map(([val, setter, opts], i) => (
            <div key={i} className="relative">
              <select value={val} onChange={e => setter(e.target.value)}
                className="appearance-none border border-gray-200 rounded-lg pl-3 pr-7 py-1.5 text-xs font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-200 bg-white">
                {opts.map(o => <option key={o}>{o}</option>)}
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
      ) : scatter.length === 0 && claims.length === 0 && combos.length === 0 ? (
        <EmptyView text={EMPTY_MESSAGES.admin.stats} />
      ) : (
        <>

      {/* Two-column layout: left 60% + right 40% */}
      <div className="flex gap-6">
        {/* ===== LEFT COLUMN (original content) ===== */}
        <div className="w-[60%] space-y-6 shrink-0">

          {/* Block 6: 散点图 */}
          <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
            <div className="flex items-start justify-between mb-2">
              <div>
                <h2 className="text-sm font-black text-gray-700">任务完成度 × 续保/升级转化相关性</h2>
                <p className="text-xs text-gray-400 mt-0.5">圆圈大小 = 人群规模；颜色 = 疾病分组</p>
              </div>
              <span className="text-xs bg-blue-50 text-blue-700 font-bold px-2 py-1 rounded-full">
                R² = {r2.toFixed(2)}（相关性）
              </span>
            </div>

            <ResponsiveContainer width="100%" height={260}>
              <ScatterChart margin={{ top: 8, right: 16, bottom: 20, left: 0 }}>
                <XAxis dataKey="completionRate" type="number" domain={[0, 1]} name="任务完成率"
                  tickFormatter={(v: number) => `${(v * 100).toFixed(0)}%`}
                  tick={{ fontSize: 10 }}
                  label={{ value: '任务完成率', position: 'insideBottom', offset: -10, fontSize: 11 }} />
                <YAxis dataKey="upgradeRate" type="number" domain={[0, 0.55]} name="升级转化率"
                  tickFormatter={(v: number) => `${(v * 100).toFixed(0)}%`}
                  tick={{ fontSize: 10 }}
                  label={{ value: '升级转化率', angle: -90, position: 'insideLeft', fontSize: 11 }} />
                <ZAxis dataKey="size" range={[60, 400]} name="人数" />
                <Tooltip content={<ScatterTooltip />} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <ReferenceLine x={0.8} stroke="#d1fae5" strokeDasharray="4 4"
                  label={{ value: '完成率80%', position: 'top', fontSize: 9, fill: '#10b981' }} />
                {(['HTN', 'DM', 'COMBO'] as const).map(g => (
                  <Scatter
                    key={g} name={g} data={scatter.filter(d => d.group === g)}
                    fill={GROUP_COLORS[g]} fillOpacity={0.75}
                  />
                ))}
              </ScatterChart>
            </ResponsiveContainer>

            {highAvg > 0 && lowAvg > 0 && (
              <div className="mt-3 bg-emerald-50 border border-emerald-100 rounded-xl px-4 py-3 text-sm text-emerald-800">
                任务完成率 &ge; 80% 的参保人，次年升级转化率为{' '}
                <strong>{(highAvg * 100).toFixed(1)}%</strong>，是完成率 &lt;40% 人群的{' '}
                <strong>{lowAvg > 0 ? (highAvg / lowAvg).toFixed(1) : '—'} 倍</strong>（{(lowAvg * 100).toFixed(1)}%）
              </div>
            )}
          </div>

          {/* Block 7a: 任务完成对比分析 */}
          <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
            <h2 className="text-sm font-black text-gray-700 mb-1">同类人群：健康任务完成 vs 未完成 理赔率对比</h2>
            <p className="text-xs text-gray-400 mb-4">点击某行任务 → 下方计算器自动联动</p>
            <div className="space-y-2">
              {claims.map(task => {
                const isSelected = selectedTask?.taskCode === task.taskCode;
                const stars = task.reduction >= 6.5 ? '⭐⭐' : task.reduction >= 5 ? '⭐' : '';
                return (
                  <button
                    key={task.taskCode}
                    onClick={() => setSelectedTask(task)}
                    className={`w-full text-left rounded-xl px-4 py-3 border transition-all ${
                      isSelected ? 'border-blue-300 bg-blue-50' : 'border-gray-100 bg-gray-50 hover:bg-gray-100'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-bold text-gray-800">{task.taskName} {stars}</span>
                      <span className={`text-sm font-black ${task.reduction >= 5 ? 'text-emerald-600' : 'text-gray-600'}`}>
                        △{task.reduction.toFixed(1)}pp
                      </span>
                    </div>
                    <div className="flex items-center gap-4">
                      <div className="flex-1">
                        <div className="flex items-center justify-between text-xs mb-0.5">
                          <span className="text-emerald-600 font-medium">完成组</span>
                          <span className="font-bold text-emerald-700">{task.completedClaimsRate}%</span>
                        </div>
                        <div className="h-2 bg-emerald-100 rounded-full overflow-hidden">
                          <div className="h-full bg-emerald-500 rounded-full"
                               style={{ width: `${(task.completedClaimsRate / 25) * 100}%` }} />
                        </div>
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between text-xs mb-0.5">
                          <span className="text-red-400 font-medium">未完成组</span>
                          <span className="font-bold text-red-600">{task.notCompletedClaimsRate}%</span>
                        </div>
                        <div className="h-2 bg-red-100 rounded-full overflow-hidden">
                          <div className="h-full bg-red-400 rounded-full"
                               style={{ width: `${(task.notCompletedClaimsRate / 25) * 100}%` }} />
                        </div>
                      </div>
                      <div className="text-right text-[10px] text-gray-400 shrink-0">
                        n={task.sampleCompleted.toLocaleString()} / {task.sampleNotCompleted.toLocaleString()}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Block 7b: 价值量化计算器 */}
          {selectedTask && (
            <div className="bg-white rounded-xl border border-blue-100 p-5 shadow-sm">
              <h2 className="text-sm font-black text-gray-700 mb-1">
                价值量化计算器 — <span className="text-blue-600">{selectedTask.taskName}</span>
              </h2>
              <p className="text-xs text-gray-400 mb-4">基于同类人群理赔数据自动计算节省估算及激励分配建议</p>
              <div className="grid grid-cols-2 gap-4 mb-5">
                <div className="bg-gray-50 rounded-xl p-4 space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-500">同类人群基准理赔费</span>
                    <span className="font-bold">¥{incentive.base}/人/年</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">任务完成组理赔节省</span>
                    <span className="font-black text-emerald-600">△¥{incentive.saving}/人/年（{selectedTask.reduction}%↓）</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">完成任务人数</span>
                    <span className="font-bold">{incentive.count.toLocaleString()} 人</span>
                  </div>
                  <div className="border-t border-gray-200 pt-2 flex justify-between">
                    <span className="text-gray-700 font-bold">年度总节省估算</span>
                    <span className="font-black text-blue-600">¥{(incentive.total / 10000).toFixed(1)} 万</span>
                  </div>
                </div>
                <div className="bg-blue-50 rounded-xl p-4 space-y-3">
                  <p className="text-xs font-bold text-blue-700 mb-2">激励分配比例（拖动调整，总和锁定100%）</p>
                  {[
                    { label: '参保人健康激励', pct: participantPct, isSlider: true, color: 'emerald', val: incentive.participant, isParticipant: true },
                    { label: '家庭医生绩效',   pct: doctorPct,      isSlider: true, color: 'blue',    val: incentive.doctor, isParticipant: false },
                    { label: '平台/险企留存',  pct: platformPct,    isSlider: false, color: 'gray',   val: incentive.platform, isParticipant: false },
                  ].map(item => (
                    <div key={item.label}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-gray-600">{item.label}</span>
                        <span className="font-bold text-gray-800">{item.pct}% → ¥{item.val}/人/年</span>
                      </div>
                      {item.isSlider ? (
                        <input type="range" min={5} max={70} step={5}
                          value={item.pct}
                          onChange={e => {
                            const v = Number(e.target.value);
                            if (item.isParticipant) {
                              if (v + doctorPct <= 90) setParticipantPct(v);
                            } else {
                              if (participantPct + v <= 90) setDoctorPct(v);
                            }
                          }}
                          className="w-full h-1.5 rounded-full appearance-none bg-gray-200 accent-blue-500"
                        />
                      ) : (
                        <div className="h-1.5 bg-gray-200 rounded-full">
                          <div className="h-full bg-gray-400 rounded-full" style={{ width: `${platformPct}%` }} />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => alert('跳转至健康分激励规则配置（InsuranceRulesPage）')}
                  className="flex-1 py-2.5 bg-emerald-600 text-white rounded-xl font-bold text-sm hover:bg-emerald-700 transition-colors"
                >
                  推送至健康分激励规则
                </button>
                <button
                  onClick={() => alert('跳转至 KPI 绩效结算页（med-kpi-stats）')}
                  className="flex-1 py-2.5 bg-blue-600 text-white rounded-xl font-bold text-sm hover:bg-blue-700 transition-colors"
                >
                  推送至 KPI 绩效结算
                </button>
              </div>
              <p className="text-[10px] text-gray-400 mt-2 text-center">
                当前为预览推算，实际分配需通过对应配置页完成规则保存
              </p>
            </div>
          )}

          {/* Block 7c: 任务组合效应矩阵 */}
          <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
            <h2 className="text-sm font-black text-gray-700 mb-1">任务组合效应矩阵</h2>
            <p className="text-xs text-gray-400 mb-4">双任务叠加效果通常 &ne; 单任务之和，存在协同放大效应</p>
            <div className="space-y-2">
              {combos.map((combo, i) => (
                <div key={i} className="flex items-center gap-4">
                  <span className="text-xs text-gray-600 w-52 shrink-0">{combo.combo}</span>
                  <div className="flex-1 bg-gray-100 rounded-full h-5 overflow-hidden">
                    <div
                      className="h-full rounded-full flex items-center justify-end pr-2 transition-all"
                      style={{
                        width: `${(combo.reduction / 20) * 100}%`,
                        backgroundColor: combo.reduction >= 15 ? '#059669'
                          : combo.reduction >= 10 ? '#3b82f6'
                          : combo.reduction >= 5  ? '#60a5fa'
                          : '#d1d5db',
                      }}
                    >
                      {combo.reduction > 0 && (
                        <span className="text-[10px] font-black text-white">
                          {combo.reduction.toFixed(1)}%↓
                        </span>
                      )}
                    </div>
                  </div>
                  <span className="text-[10px] text-gray-400 shrink-0">n={combo.sampleSize}</span>
                </div>
              ))}
            </div>
            <p className="text-xs text-gray-500 mt-3 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
              「血压随访 + 用药依从」双任务完成组，理赔降幅 18.3%，约为各单任务降幅之和的 1.4 倍，体现任务间协同控费效应
            </p>
          </div>

        </div>{/* END LEFT COLUMN */}

        {/* ===== RIGHT COLUMN: 定价推演 ===== */}
        <div className="w-[40%] space-y-5">
          <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm sticky top-6">
            <h2 className="text-base font-black text-gray-900 mb-4 flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-blue-600" />
              定价推演
            </h2>

            {/* Rate Tier Cards */}
            <div className="space-y-3 mb-6">
              {/* Tier 1: High completion */}
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                    完成率 &ge; 85%
                  </span>
                  <span className="text-xs font-black text-emerald-600 flex items-center gap-1">
                    <TrendingDown className="w-3.5 h-3.5" /> 赔付 -12.3%
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">续保折扣 <strong className="text-emerald-700">9折</strong></span>
                  <span className="text-gray-500">预估 <strong className="text-gray-800">2,340</strong> 人</span>
                </div>
              </div>

              {/* Tier 2: Mid completion */}
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-gray-600 bg-gray-200 px-2 py-0.5 rounded-full">
                    完成率 50-84%
                  </span>
                  <span className="text-xs font-black text-gray-500 flex items-center gap-1">
                    <Minus className="w-3.5 h-3.5" /> 赔付持平
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">维持现价</span>
                  <span className="text-gray-500">预估 <strong className="text-gray-800">3,891</strong> 人</span>
                </div>
              </div>

              {/* Tier 3: Low completion */}
              <div className="rounded-xl border border-red-200 bg-red-50 p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-red-600 bg-red-100 px-2 py-0.5 rounded-full">
                    完成率 &lt; 50%
                  </span>
                  <span className="text-xs font-black text-red-600 flex items-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5" /> 赔付 +8.1%
                  </span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">费率上浮 <strong className="text-red-600">+5%</strong></span>
                  <span className="text-gray-500">预估 <strong className="text-gray-800">1,203</strong> 人</span>
                </div>
              </div>
            </div>

            {/* Simulation Summary */}
            <div className="bg-blue-50 rounded-xl border border-blue-100 p-4 mb-5">
              <h3 className="text-xs font-bold text-blue-700 mb-3">模拟汇总</h3>
              <div className="grid grid-cols-3 gap-3">
                <div className="text-center">
                  <p className="text-[10px] text-gray-500 mb-1">整体续保率变化</p>
                  <p className="text-lg font-black text-emerald-600">+3.2%</p>
                </div>
                <div className="text-center">
                  <p className="text-[10px] text-gray-500 mb-1">整体赔付变化</p>
                  <p className="text-lg font-black text-emerald-600">-8.1%</p>
                </div>
                <div className="text-center">
                  <p className="text-[10px] text-gray-500 mb-1">预计额外贡献利润</p>
                  <p className="text-lg font-black text-emerald-600">+142万</p>
                </div>
              </div>
            </div>

            {/* Configure Experiment Button */}
            <button
              onClick={() => setDrawerOpen(true)}
              className="w-full py-2.5 bg-blue-600 text-white rounded-xl font-bold text-sm hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
            >
              <FlaskConical className="w-4 h-4" />
              配置实验方案
            </button>
          </div>
        </div>{/* END RIGHT COLUMN */}

      </div>{/* END two-column layout */}
      </>
      )}

      {/* Experiment Config Drawer Overlay */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/30" onClick={() => setDrawerOpen(false)} />
          <div className="relative w-[420px] bg-white h-full shadow-2xl flex flex-col animate-slide-in-right">
            {/* Drawer Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h3 className="text-base font-black text-gray-900">配置实验方案</h3>
              <button onClick={() => setDrawerOpen(false)} className="p-1 hover:bg-gray-100 rounded-lg transition-colors">
                <X className="w-5 h-5 text-gray-400" />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
              {/* Experiment Name */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">实验名称</label>
                <input
                  type="text"
                  value={expName}
                  onChange={e => setExpName(e.target.value)}
                  placeholder="例：高完成率续保折扣A/B测试"
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-300"
                />
              </div>

              {/* Group Method */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-2">分组方式</label>
                <div className="space-y-2">
                  {([
                    ['random',  '随机分流'],
                    ['city',    '按城市'],
                    ['disease', '按病种'],
                  ] as const).map(([val, label]) => (
                    <label key={val} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border cursor-pointer transition-all ${
                      expGroup === val ? 'border-blue-300 bg-blue-50' : 'border-gray-100 bg-gray-50 hover:bg-gray-100'
                    }`}>
                      <input type="radio" name="expGroup" value={val} checked={expGroup === val}
                        onChange={() => setExpGroup(val)}
                        className="accent-blue-600" />
                      <span className="text-sm text-gray-700">{label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Observation Window */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-2">观察窗口</label>
                <div className="grid grid-cols-4 gap-2">
                  {(['30', '60', '90', '180'] as const).map(d => (
                    <button key={d}
                      onClick={() => setExpWindow(d)}
                      className={`py-2 rounded-xl text-sm font-medium border transition-all ${
                        expWindow === d
                          ? 'border-blue-300 bg-blue-50 text-blue-700 font-bold'
                          : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
                      }`}
                    >
                      {d}天
                    </button>
                  ))}
                </div>
              </div>

              {/* Control Group */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">对照组</label>
                <div className="relative">
                  <select
                    value={expControl}
                    onChange={e => setExpControl(e.target.value)}
                    className="w-full appearance-none border border-gray-200 rounded-xl px-3 py-2.5 pr-8 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-300 bg-white"
                  >
                    <option>普通任务组</option>
                    <option>强化随访组</option>
                    <option>无干预组</option>
                  </select>
                  <ChevronDown className="absolute right-3 top-3 w-4 h-4 text-gray-400 pointer-events-none" />
                </div>
              </div>
            </div>

            {/* Drawer Footer */}
            <div className="px-6 py-4 border-t border-gray-100">
              <button
                onClick={() => {
                  alert(`实验方案已保存\n名称：${expName || '（未命名）'}\n分组：${expGroup}\n窗口：${expWindow}天\n对照组：${expControl}`);
                  setDrawerOpen(false);
                }}
                className="w-full py-2.5 bg-blue-600 text-white rounded-xl font-bold text-sm hover:bg-blue-700 transition-colors"
              >
                保存实验方案
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TaskValueAnalysisPage;
