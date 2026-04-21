/**
 * 综合治理驾驶舱 v3 — 杨浦区
 *
 * 界面三层：
 *   1. 核心指标 → 10KPI 一眼掌握全局
 *   2. 五维穿透分析 → 区域对比表(按维度列变化+排序) + 专题面板
 *   3. 异常机构清单 → 预警机构+异常摘要+建议处置
 */

import React, { useState, useRef, useEffect } from 'react';
import { MemoryRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell, ReferenceLine,
  AreaChart, Area, FunnelChart, Funnel, LabelList, Legend
} from 'recharts';
import {
  LayoutDashboard, Users, HeartPulse, Wallet, AlertTriangle,
  ChevronDown, TrendingUp, TrendingDown, Activity, AlertCircle,
  Shield, Target, Stethoscope, Building2, Info, Clock,
  ChevronRight, X, ArrowUpDown, FileDown, Send, MapPin
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  cn, OVERVIEW_METRICS, TASKS, REGION_DATA, FILTER_OPTIONS,
  HGI_DISTRIBUTION, RISK_TIER_DATA, CHRONIC_DISEASE_TOP, QUADRANT_DATA,
  SERVICE_STRUCTURE_DATA, FOLLOW_UP_TREND, WORKORDER_BY_TYPE, TEAM_PERFORMANCE,
  EXPENSE_TREND, EXPENSE_CATEGORY, PROTECTION_GAP, INSURANCE_UPTAKE,
  EVENT_TREND, QUALITY_METRICS, ALERTS,
  REGISTRATION_FUNNEL, FUNNEL_LOSS, CHANNEL_DATA, ACTIVE_TREND, TASK_COMPLETION,
  ABNORMAL_ORGS, ORG_COST_DATA, ORG_MONTHLY_COST,
  TaskItem, RegionData, AbnormalOrg
} from './GovDashboardConstants';
import {
  AreaProfile, OrgProfile, DiseaseSpecial, PopulationList,
  EventList, DirectiveDetail, WeeklyReport, ExportModal
} from './GovDashboardSubPages';

const PIE_COLORS = ['#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b'];

const DIMS = [
  { key: '人群', icon: <Users className="w-3.5 h-3.5" />, desc: '人群规模·风险分层·慢病分布', sort: '默认按 R3占比 降序（找高风险区域）' },
  { key: '服务', icon: <HeartPulse className="w-3.5 h-3.5" />, desc: '就诊结构·随访质量·团队绩效', sort: '默认按 随访完成率 升序（找短板）' },
  { key: '费用', icon: <Wallet className="w-3.5 h-3.5" />, desc: '费用趋势·保障缺口·多层次衔接', sort: '默认按 人均费用 降序' },
  { key: '事件', icon: <AlertTriangle className="w-3.5 h-3.5" />, desc: '预警趋势·质量安全·异常提示', sort: '默认按 待处理数 降序' },
  { key: '运营', icon: <Activity className="w-3.5 h-3.5" />, desc: '建档转化·用户活跃·任务完成', sort: '默认按 任务完成率 升序' },
];

// ═══════════════════════════════════════════════════════════════════════════

function GovDashboardInner() {
  return (
    <Routes>
      <Route path="/" element={<Dashboard />} />
      <Route path="/area/:areaId" element={<AreaProfile />} />
      <Route path="/org/:orgId" element={<OrgProfile />} />
      <Route path="/disease/:diseaseCode" element={<DiseaseSpecial />} />
      <Route path="/population-list" element={<PopulationList />} />
      <Route path="/event-list" element={<EventList />} />
      <Route path="/directive/:directiveId" element={<DirectiveDetail />} />
      <Route path="/report/weekly" element={<WeeklyReport />} />
    </Routes>
  );
}

export default function GovDashboard() {
  return (
    <MemoryRouter>
      <GovDashboardInner />
    </MemoryRouter>
  );
}

function Dashboard() {
  const navigate = useNavigate();
  const [dim, setDim] = useState('人群');
  const [todoOpen, setTodoOpen] = useState(false);
  const [perfExpand, setPerfExpand] = useState<string[]>(['质量']);
  const [exportOpen, setExportOpen] = useState(false);
  const [showAllOrgs, setShowAllOrgs] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-3 sticky top-0 z-50">
        <div className="flex items-center justify-between max-w-[1600px] mx-auto">
          <div className="flex items-center gap-3">
            <div className="bg-blue-600 p-2 rounded-lg"><LayoutDashboard className="text-white w-5 h-5" /></div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">健康保障档案系统｜综合治理驾驶舱</h1>
              <p className="text-[11px] text-slate-500 mt-0.5">
                上海市杨浦区｜更新时间：2026-02-28 10:00
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <FilterDropdown label="统计口径" value="当月（2026-02）" options={FILTER_OPTIONS.period} />
            <FilterDropdown label="对比口径" value="环比（较上月）" options={FILTER_OPTIONS.compare} />
            <div className="w-px h-6 bg-slate-200 mx-1" />
            <button onClick={() => setExportOpen(true)} className="flex items-center gap-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-[11px] font-bold text-slate-600 hover:bg-slate-50">
              <FileDown className="w-3.5 h-3.5" /> 导出
            </button>
            <button onClick={() => navigate('/report/weekly')} className="flex items-center gap-1 px-2.5 py-1.5 bg-blue-600 rounded-lg text-[11px] font-bold text-white hover:bg-blue-700">
              <Send className="w-3.5 h-3.5" /> 治理周报
            </button>
          </div>
        </div>
      </header>

      <main className="p-6 space-y-6 max-w-[1600px] mx-auto">

        {/* 口径提示 */}
        <div className="bg-blue-50 border border-blue-100 rounded-lg px-4 py-2 text-[11px] text-blue-700 flex items-center gap-2">
          <Info className="w-3.5 h-3.5 shrink-0" />
          当前统计口径：<b>2026年2月（当月）</b>｜对比口径：<b>环比（较上月）</b>｜数据范围：杨浦区全区｜对比表按各街道展示
        </div>

        {/* ─── 1. 核心指标 ───────────────────────────────────── */}
        <section>
          <h2 className="text-sm font-black text-slate-900 mb-3">核心指标总览</h2>
          <div className="grid grid-cols-5 gap-3 mb-3">
            {OVERVIEW_METRICS.slice(0, 5).map((m, i) => <MetricCard key={i} {...m} />)}
          </div>
          <div className="grid grid-cols-5 gap-3">
            {OVERVIEW_METRICS.slice(5).map((m, i) => <MetricCard key={i + 5} {...m} />)}
          </div>
        </section>

        {/* ─── 2. 五维穿透 ───────────────────────────────────── */}
        <section>
          {/* Dimension tabs */}
          <div className="flex gap-2 mb-3">
            {DIMS.map(d => (
              <button key={d.key} onClick={() => setDim(d.key)}
                className={cn("flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-medium transition-all border",
                  dim === d.key ? "bg-blue-600 text-white border-blue-600 shadow-sm" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                )}>
                {d.icon}
                <div className="text-left">
                  <div className="font-bold">{d.key}</div>
                  <div className={cn("text-[10px] mt-0.5", dim === d.key ? "text-blue-100" : "text-slate-400")}>{d.desc}</div>
                </div>
              </button>
            ))}
          </div>

          {/* sort hint */}
          <div className="text-[10px] text-slate-400 mb-3 flex items-center gap-1">
            <ArrowUpDown className="w-3 h-3" />
            {DIMS.find(d => d.key === dim)?.sort}
          </div>

          {/* Region table */}
          <div className="dashboard-card p-5 mb-6">
            <h3 className="text-sm font-bold text-slate-900 mb-4">各街道 · {dim}维度对比</h3>
            <RegionTable dimension={dim} />
          </div>

          {/* 4 panels */}
          <div className="grid grid-cols-2 gap-6">
            <DimensionPanels dimension={dim} perfExpand={perfExpand} setPerfExpand={setPerfExpand} />
          </div>
        </section>

        {/* ─── 3. 异常机构清单 ──────────────────────────── */}
        <section id="todo-section">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-black text-slate-900">异常机构清单</h2>
            <div className="flex items-center gap-4 text-[10px] text-slate-500">
              <span>截至 2026-02-28 10:00｜共 <b className="text-red-600">{ABNORMAL_ORGS.length}</b> 家机构触发预警</span>
              <button onClick={() => navigate('/event-list')} className="text-blue-600 font-bold hover:underline flex items-center gap-0.5">
                查看全部事件 <ChevronRight className="w-3 h-3" />
              </button>
            </div>
          </div>
          <div className="space-y-3">
            {(showAllOrgs ? ABNORMAL_ORGS : ABNORMAL_ORGS.slice(0, 2)).map(org => <AbnormalOrgCard key={org.id} org={org} />)}
          </div>
          {ABNORMAL_ORGS.length > 2 && (
            <button onClick={() => setShowAllOrgs(!showAllOrgs)}
              className="w-full mt-3 py-2.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors flex items-center justify-center gap-1">
              {showAllOrgs ? '收起' : `展开全部 ${ABNORMAL_ORGS.length} 家异常机构`}
              <ChevronDown className={cn("w-3.5 h-3.5 transition-transform", showAllOrgs && "rotate-180")} />
            </button>
          )}
        </section>
      </main>

      {/* 悬浮异常机构入口 */}
      <button onClick={() => document.getElementById('todo-section')?.scrollIntoView({ behavior: 'smooth' })}
        className="fixed bottom-6 right-6 z-50 bg-red-600 text-white rounded-full shadow-lg px-4 py-3 flex items-center gap-2 hover:bg-red-700 transition-colors">
        <AlertTriangle className="w-4 h-4" />
        <span className="text-xs font-bold">异常机构</span>
        <span className="bg-white text-red-600 text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center">{ABNORMAL_ORGS.length}</span>
      </button>

      {/* 导出弹窗 */}
      {exportOpen && <ExportModal onClose={() => setExportOpen(false)} />}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// Filter Dropdown
// ═══════════════════════════════════════════════════════════════════════════

function FilterDropdown({ label, value, options }: { label: string; value: string; options: string[] }) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(value);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen(!open)}
        className={cn("flex items-center gap-1.5 px-2.5 py-1.5 border rounded-lg transition-colors",
          open ? "bg-blue-50 border-blue-300" : "bg-slate-50 border-slate-200 hover:bg-slate-100")}>
        <span className="text-[10px] text-slate-500 font-medium">{label}:</span>
        <span className="text-[11px] text-slate-900 font-bold max-w-[100px] truncate">{selected}</span>
        <ChevronDown className={cn("w-3 h-3 text-slate-400 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="absolute top-full left-0 mt-1 w-52 bg-white rounded-lg shadow-lg border border-slate-200 py-1 z-50 max-h-64 overflow-y-auto">
          {options.map(opt => (
            <button key={opt} onClick={() => { setSelected(opt); setOpen(false); }}
              className={cn("w-full text-left px-3 py-2 text-xs hover:bg-blue-50 transition-colors",
                selected === opt ? "text-blue-600 font-bold bg-blue-50" : "text-slate-700")}>
              {opt}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// Metric Card (with tooltip)
// ═══════════════════════════════════════════════════════════════════════════

function MetricCard({ label, value, unit, trend, isUp, tooltip, good }: any) {
  const [showTip, setShowTip] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showTip) return;
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setShowTip(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [showTip]);

  return (
    <div ref={ref} className={cn(
      "relative group rounded-xl p-4 border-l-[3px] bg-white shadow-sm",
      good ? "border-l-emerald-500" : "border-l-red-500"
    )}>
      <div className="flex items-center gap-1 mb-1">
        <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{label}</span>
        <button onClick={(e) => { e.stopPropagation(); setShowTip(!showTip); }}
          className={cn("transition-colors cursor-pointer", showTip ? "text-blue-500" : "text-slate-300 hover:text-blue-500")}>
          <Info className="w-3 h-3" />
        </button>
      </div>
      <div className="flex items-baseline gap-1">
        <span className={cn("text-xl font-black tracking-tight", good ? "text-slate-900" : "text-red-600")}>{value}</span>
        <span className="text-xs text-slate-500 font-medium">{unit}</span>
      </div>
      <div className={cn("flex items-center gap-1 text-[10px] font-bold", good ? "text-emerald-500" : "text-red-500")}>
        {isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
        环比{isUp ? '+' : '-'}{trend}%
      </div>
      {showTip && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-slate-800 text-white text-[10px] px-3 py-2 rounded-lg z-20 leading-relaxed shadow-xl">
          {tooltip}
          <div className="absolute -top-1 left-6 w-2 h-2 bg-slate-800 rotate-45" />
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// Region Table
// ═══════════════════════════════════════════════════════════════════════════

function RegionTable({ dimension }: { dimension: string }) {
  const navigate = useNavigate();
  const sorted = [...REGION_DATA].sort((a, b) => {
    switch (dimension) {
      case '人群': return b.r3Pct - a.r3Pct;
      case '服务': return a.followupRate - b.followupRate;
      case '费用': return b.avgCostYear - a.avgCostYear;
      case '事件': return b.pendingCount - a.pendingCount;
      case '运营': return a.taskRate - b.taskRate;
      default: return 0;
    }
  });

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-xs">
        <thead>
          <tr className="border-b border-slate-200">
            <Th>#</Th><Th>街道</Th><Th>风险 ⓘ</Th>
            {dimension === '人群' && <><Th>HGI均分</Th><Th>HGI中位数</Th><Th>R3占比</Th><Th>R3占比环比</Th><Th>重点人群</Th><Th>重点人群环比</Th></>}
            {dimension === '服务' && <><Th>随访完成率</Th><Th>基层就诊占比</Th><Th>家医签约率</Th></>}
            {dimension === '费用' && <><Th>人均费用(万/年)</Th><Th>自付占比</Th><Th>高额费用人数</Th></>}
            {dimension === '事件' && <><Th>预警事件</Th><Th>待处理</Th><Th>处置率 ⓘ</Th></>}
            {dimension === '运营' && <><Th>建档覆盖率</Th><Th>月活跃用户</Th><Th>任务完成率</Th></>}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r, i) => (
            <tr key={r.name} onClick={() => navigate(`/area/${encodeURIComponent(r.name)}?dim=${dimension}`)} className="border-b border-slate-50 hover:bg-blue-50/30 cursor-pointer transition-colors">
              <Td><RankBadge rank={i + 1} /></Td>
              <Td><span className="font-bold text-blue-600 hover:underline">{r.name}</span></Td>
              <Td><RiskBadge level={r.riskLevel} /></Td>
              {dimension === '人群' && <>
                <Td><b>{r.hgi}</b></Td>
                <Td>{r.hgiMedian}</Td>
                <Td><span className="font-bold text-red-600">{r.r3Pct}%</span></Td>
                <Td><TrendLabel value={r.r3PctTrend} isUp={r.r3PctTrendUp} /></Td>
                <Td>{r.population.toLocaleString()}人</Td>
                <Td><TrendLabel value={r.popTrend} isUp={r.popTrendUp} /></Td>
              </>}
              {dimension === '服务' && <>
                <Td><Rate value={r.followupRate} good={r.followupRate >= 93} /></Td>
                <Td><Rate value={r.primaryRate} good={r.primaryRate >= 65} /></Td>
                <Td><Rate value={r.signingRate} good={r.signingRate >= 75} /></Td>
              </>}
              {dimension === '费用' && <>
                <Td><b>{r.avgCostYear}</b></Td>
                <Td><Rate value={r.selfPayPct} good={r.selfPayPct <= 15} /></Td>
                <Td><b>{r.highCostCount}</b></Td>
              </>}
              {dimension === '事件' && <>
                <Td><b>{r.alertCount}条</b></Td>
                <Td><span className={cn("font-bold", r.pendingCount > 3 ? "text-red-600" : "")}>{r.pendingCount}条</span></Td>
                <Td><Rate value={r.disposalRate} good={r.disposalRate >= 90} /></Td>
              </>}
              {dimension === '运营' && <>
                <Td><Rate value={r.coverageRate} good={r.coverageRate >= 80} /></Td>
                <Td><b>{r.mau.toLocaleString()}</b></Td>
                <Td><Rate value={r.taskRate} good={r.taskRate >= 80} /></Td>
              </>}
            </tr>
          ))}
        </tbody>
      </table>
      {dimension === '事件' && <div className="text-[9px] text-slate-400 mt-2">ⓘ 处置率=本月已关闭事件÷本月触发事件总数</div>}
      {dimension === '人群' && <div className="text-[9px] text-slate-400 mt-2">ⓘ 风险等级：R3占比≥15%=高（红）、10-15%=中（橙）、&lt;10%=低（绿）</div>}
    </div>
  );
}

function Th({ children }: { children: React.ReactNode }) {
  return <th className="text-left py-2 px-2.5 text-[10px] font-bold text-slate-400 uppercase tracking-wider whitespace-nowrap">{children}</th>;
}
function Td({ children }: { children: React.ReactNode }) {
  return <td className="py-2.5 px-2.5 text-slate-700">{children}</td>;
}
function RankBadge({ rank }: { rank: number }) {
  return <span className={cn("w-5 h-5 inline-flex items-center justify-center rounded text-[10px] font-bold",
    rank <= 3 ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-500")}>{rank}</span>;
}
function RiskBadge({ level }: { level: string }) {
  return <span className={cn("text-[9px] px-1.5 py-0.5 rounded font-bold text-white",
    level === 'high' ? "bg-red-500" : level === 'medium' ? "bg-orange-500" : "bg-emerald-500"
  )}>{level === 'high' ? '高' : level === 'medium' ? '中' : '低'}</span>;
}
function Rate({ value, good }: { value: number; good: boolean }) {
  return <span className={cn("font-bold", good ? "text-emerald-600" : "text-red-600")}>{value}%</span>;
}
function TrendLabel({ value, isUp }: { value: number; isUp: boolean }) {
  return (
    <span className={cn("flex items-center text-[10px] font-bold", isUp ? "text-red-500" : "text-emerald-500")}>
      {isUp ? <TrendingUp className="w-3 h-3 mr-0.5" /> : <TrendingDown className="w-3 h-3 mr-0.5" />}{value}%
    </span>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// Dimension Panels Router
// ═══════════════════════════════════════════════════════════════════════════

function DimensionPanels({ dimension, perfExpand, setPerfExpand }: { dimension: string; perfExpand: string[]; setPerfExpand: (v: string[]) => void }) {
  switch (dimension) {
    case '人群': return <PopulationPanels />;
    case '服务': return <ServicePanels perfExpand={perfExpand} setPerfExpand={setPerfExpand} />;
    case '费用': return <CostPanels />;
    case '事件': return <EventPanels />;
    case '运营': return <OperationPanels />;
    default: return null;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// 人群
// ═══════════════════════════════════════════════════════════════════════════

function PopulationPanels() {
  const navigate = useNavigate();
  return (<>
    {/* HGI: horizontal bar chart + mean/median */}
    <Panel title="HGI 评分分布">
      <div className="flex flex-col h-full gap-3">
        <div className="flex items-center gap-4">
          <div className="p-2.5 bg-blue-50 rounded-lg text-center flex-1">
            <div className="text-[9px] text-blue-500 font-bold">HGI 均值</div>
            <div className="text-xl font-black text-blue-700">74.8</div>
          </div>
          <div className="p-2.5 bg-slate-50 rounded-lg text-center flex-1">
            <div className="text-[9px] text-slate-500 font-bold">HGI 中位数</div>
            <div className="text-xl font-black text-slate-700">76.2</div>
          </div>
          <div className="p-2.5 bg-slate-50 rounded-lg text-center flex-1">
            <div className="text-[9px] text-slate-500 font-bold">建档总人数</div>
            <div className="text-xl font-black text-slate-700">18,260</div>
          </div>
        </div>
        <div className="flex-1">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={HGI_DISTRIBUTION} layout="vertical" margin={{ top: 5, right: 40, left: 0, bottom: 5 }}>
              <XAxis type="number" hide />
              <YAxis dataKey="grade" type="category" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} width={90} />
              <Tooltip formatter={(v: number) => [`${v.toLocaleString()}人`, '']} />
              <Bar dataKey="count" radius={[0, 6, 6, 0]} barSize={22}>
                {HGI_DISTRIBUTION.map((d, i) => <Cell key={i} fill={d.color} />)}
                <LabelList dataKey="pct" position="right" formatter={(v: number) => `${v}%`} style={{ fontSize: 10, fill: '#64748b', fontWeight: 700 }} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </Panel>

    {/* Risk tier */}
    <Panel title="风险分层 R0–R3">
      <div className="grid grid-cols-2 gap-4 h-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={RISK_TIER_DATA} margin={{ top: 15, right: 5, left: -25, bottom: 5 }}>
            <XAxis dataKey="tier" axisLine={false} tickLine={false} tick={{ fontSize: 9 }} />
            <YAxis hide />
            <Tooltip formatter={(v: number) => [`${v.toLocaleString()}人`, '']} />
            <Bar dataKey="count" radius={[3, 3, 0, 0]} barSize={28}>
              {RISK_TIER_DATA.map((d, i) => <Cell key={i} fill={d.color} />)}
              <LabelList dataKey="pct" position="top" formatter={(v: number) => `${v}%`} style={{ fontSize: 9, fill: '#64748b' }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        <div className="space-y-1.5 flex flex-col justify-center">
          <h4 className="text-[10px] font-bold text-slate-400 uppercase">慢病 Top5（含风险与费用）</h4>
          <div className="text-[9px] text-slate-400 flex gap-8 px-1.5">
            <span className="flex-1">病种</span><span className="w-10">人数</span><span className="w-10">R3占比</span><span className="w-12">人均(万)</span>
          </div>
          {CHRONIC_DISEASE_TOP.map((d, i) => (
            <div key={i} onClick={() => navigate(`/disease/${encodeURIComponent(d.name)}`)} className="flex items-center text-[10px] p-1.5 rounded bg-slate-50 gap-2 cursor-pointer hover:bg-blue-50 transition-colors">
              <span className="font-bold flex-1 text-blue-600 hover:underline">{d.name}</span>
              <span className="w-10 text-right">{d.count.toLocaleString()}</span>
              <span className={cn("w-10 text-right font-bold", d.r3Pct > 20 ? "text-red-600" : "text-slate-700")}>{d.r3Pct}%</span>
              <span className="w-12 text-right text-slate-600">{d.avgCost}</span>
            </div>
          ))}
        </div>
      </div>
    </Panel>

    {/* Quadrant matrix */}
    <div className="col-span-2 dashboard-card p-5">
      <h3 className="text-xs font-bold text-slate-700 mb-3">人群风险矩阵（风险×管理依从）</h3>
      <div className="grid grid-cols-4 gap-3">
        {QUADRANT_DATA.map((q, i) => (
          <div key={i} className="rounded-lg p-4 border" style={{ backgroundColor: q.color + '10', borderColor: q.color + '30' }}>
            <div className="text-[11px] font-bold text-slate-800 whitespace-pre-line leading-tight mb-2">{q.quadrant}</div>
            <div className="text-2xl font-black" style={{ color: q.color }}>{q.count.toLocaleString()}<span className="text-xs ml-1">人</span></div>
            <div className="text-[10px] text-slate-500 mt-1">占比 {q.pct}%</div>
            <div className="text-[10px] text-slate-500">主要病种：{q.topDisease}</div>
            <button onClick={() => navigate(`/population-list?quadrant=${encodeURIComponent(q.quadrant)}`)} className="mt-2 text-[10px] text-blue-600 font-bold flex items-center gap-0.5 hover:underline">
              查看清单 <ChevronRight className="w-3 h-3" />
            </button>
          </div>
        ))}
      </div>
      <div className="mt-3 text-[9px] text-slate-400 flex gap-4">
        <span>横轴：健康状态（H分，含合并症/住院/稳定性）</span>
        <span>纵轴：管理依从（随访完成+用药覆盖+任务完成综合）</span>
        <span>颜色：<span className="text-red-500">■</span>异常/必须处理 <span className="text-orange-500">■</span>关注/临界 <span className="text-emerald-500">■</span>正常/达标</span>
      </div>
    </div>
  </>);
}

// ═══════════════════════════════════════════════════════════════════════════
// 服务
// ═══════════════════════════════════════════════════════════════════════════

function ServicePanels({ perfExpand, setPerfExpand }: { perfExpand: string[]; setPerfExpand: (v: string[]) => void }) {
  const navigate = useNavigate();
  const toggleGroup = (g: string) => setPerfExpand(perfExpand.includes(g) ? perfExpand.filter(x => x !== g) : [...perfExpand, g]);

  return (<>
    {/* 就诊结构 */}
    <Panel title="就诊结构（绝对量+占比）">
      <div className="grid grid-cols-2 gap-4 h-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={SERVICE_STRUCTURE_DATA} layout="vertical" margin={{ left: -10 }}>
            <XAxis type="number" hide />
            <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fontSize: 11 }} />
            <Tooltip />
            <Legend verticalAlign="top" height={24} iconSize={10} wrapperStyle={{ fontSize: 10 }} />
            <Bar dataKey="outpatient" name="门诊(万人次)" stackId="a" fill="#3b82f6" barSize={16} />
            <Bar dataKey="inpatient" name="住院(万人次)" stackId="a" fill="#93c5fd" radius={[0, 4, 4, 0]} barSize={16} />
          </BarChart>
        </ResponsiveContainer>
        <div className="space-y-2">
          <div className="p-3 bg-blue-50 rounded-lg">
            <div className="text-[10px] text-blue-500 font-bold">基层就诊占比</div>
            <div className="text-2xl font-black text-blue-700">66.4%</div>
            <div className="text-[10px] text-blue-400">目标≥65%  <b className="text-emerald-600">达标</b>｜社区门诊42万 + 住院0.3万</div>
          </div>
          <div className="p-3 bg-slate-50 rounded-lg">
            <div className="text-[10px] text-slate-500 font-bold">家医签约率</div>
            <div className="text-2xl font-black text-slate-800">76.2%</div>
            <div className="text-[10px] text-slate-400">签约 13,926人 / 建档 18,260人</div>
          </div>
        </div>
      </div>
    </Panel>

    {/* 随访 + 工单 */}
    <Panel title="随访完成率 & 工单效率">
      <div className="grid grid-cols-2 gap-4 h-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={FOLLOW_UP_TREND}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
            <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
            <YAxis domain={[88, 98]} axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
            <Tooltip />
            <ReferenceLine y={95} stroke="#3b82f6" strokeDasharray="4 4" label={{ value: '目标95%', position: 'right', fill: '#3b82f6', fontSize: 9 }} />
            <ReferenceLine y={90} stroke="#ef4444" strokeDasharray="4 4" label={{ value: '红线90%', position: 'right', fill: '#ef4444', fontSize: 9 }} />
            <Line type="monotone" dataKey="rate" name="完成率%" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} />
          </LineChart>
        </ResponsiveContainer>
        <div className="space-y-1 flex flex-col justify-center">
          <div className="text-[9px] text-slate-400 flex px-1.5 font-bold">
            <span className="flex-1">工单类型</span><span className="w-10 text-right">数量</span><span className="w-12 text-right">均耗时</span><span className="w-12 text-right">标准时效</span>
          </div>
          {WORKORDER_BY_TYPE.map((d, i) => (
            <div key={i} className="flex items-center text-[10px] p-1.5 rounded bg-slate-50">
              <span className="font-bold flex-1">{d.type}</span>
              <span className="w-10 text-right">{d.count}</span>
              <span className={cn("w-12 text-right font-bold", d.avgHours > d.slaHours ? "text-red-500" : "text-emerald-600")}>{d.avgHours}h</span>
              <span className="w-12 text-right text-slate-400">{d.slaHours}h</span>
            </div>
          ))}
        </div>
      </div>
    </Panel>

    {/* 绩效大表 */}
    <div className="col-span-2 dashboard-card p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <div className="p-1.5 bg-blue-50 text-blue-600 rounded-md"><Stethoscope className="w-4 h-4" /></div>
          家医 / 社区卫生中心 · 绩效评价
        </h3>
        <button className="text-[10px] text-blue-600 font-bold hover:underline flex items-center gap-1"
          onClick={() => alert('质量评分(满分100)\n\n长护闭环率(40分)：评估参与率≥85%、护理计划创建率≥90%、月随访完成率≥85%、再评估响应率≥90%\n\n风险管理(25分)：跌倒/压疮发生率<2%、高风险响应率≥95%、可预防住院率<8%\n\n费用合理性(20分)：预算偏差<5%、不合理用药率<3%\n\n居民满意度(15分)：评分≥4.5/5、投诉关闭率100%')}>
          <Info className="w-3 h-3" /> 评分规则
        </button>
      </div>

      {/* Group toggles */}
      <div className="flex gap-2 mb-3">
        {['质量', '履约', '效率', '成本'].map(g => (
          <button key={g} onClick={() => toggleGroup(g)}
            className={cn("px-3 py-1 rounded-full text-[10px] font-bold border transition-all",
              perfExpand.includes(g) ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-500 border-slate-200 hover:bg-slate-50"
            )}>
            {g}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-slate-200">
              <Th>#</Th><Th>机构</Th>
              {perfExpand.includes('质量') && <><Th>质量分</Th><Th>等级</Th><Th>满意度</Th></>}
              {perfExpand.includes('履约') && <><Th>闭环率</Th><Th>长护闭环</Th><Th>高风险响应</Th></>}
              {perfExpand.includes('效率') && <><Th>完成任务</Th><Th>逾期任务</Th><Th>均响应</Th></>}
              {perfExpand.includes('成本') && <><Th>费用偏差 ⓘ</Th></>}
            </tr>
          </thead>
          <tbody>
            {TEAM_PERFORMANCE.map((t, i) => (
              <tr key={i} onClick={() => navigate(`/org/${encodeURIComponent(t.name)}`)} className="border-b border-slate-50 hover:bg-blue-50/30 transition-colors cursor-pointer">
                <Td><RankBadge rank={i + 1} /></Td>
                <Td><span className="font-bold whitespace-nowrap text-blue-600 hover:underline">{t.name}</span></Td>
                {perfExpand.includes('质量') && <>
                  <Td><span className={cn("font-black text-sm", t.score >= 90 ? "text-emerald-600" : t.score >= 80 ? "text-blue-600" : "text-orange-600")}>{t.score}</span></Td>
                  <Td><span className={cn("px-1.5 py-0.5 rounded text-[10px] font-bold text-white",
                    t.level.startsWith('A') ? "bg-emerald-500" : t.level.startsWith('B') ? "bg-blue-500" : "bg-orange-500")}>{t.level}</span></Td>
                  <Td>{t.satisfaction}/5</Td>
                </>}
                {perfExpand.includes('履约') && <>
                  <Td><b>{t.closure}%</b></Td>
                  <Td><b>{t.ltcClosure}%</b></Td>
                  <Td><Rate value={t.riskResponse} good={t.riskResponse >= 95} /></Td>
                </>}
                {perfExpand.includes('效率') && <>
                  <Td>{t.completedTasks}</Td>
                  <Td><span className={cn("font-bold", t.overdueTasks > 20 ? "text-red-600" : "")}>{t.overdueTasks}</span></Td>
                  <Td>{t.avgResponseH}h</Td>
                </>}
                {perfExpand.includes('成本') && <>
                  <Td><span className={cn("font-bold", t.costDeviation <= 0 ? "text-emerald-600" : "text-red-600")}>
                    {t.costDeviation > 0 ? '+' : ''}{t.costDeviation}%</span></Td>
                </>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-2 text-[9px] text-slate-400 flex gap-4">
        <span>等级: A≥90 · B≥80 · C≥70 · D&lt;70</span>
        <span>ⓘ 费用偏差=本机构同类人群次均费用相对全区同层级均值的偏离</span>
      </div>
    </div>
  </>);
}

// ═══════════════════════════════════════════════════════════════════════════
// 机构费用结构表（可展开月度明细）
// ═══════════════════════════════════════════════════════════════════════════

function OrgCostTable() {
  const [expandedOrg, setExpandedOrg] = useState<string | null>(null);
  return (
    <div className="col-span-2 dashboard-card p-5">
      <h3 className="text-sm font-bold text-slate-900 mb-4">各医药机构费用结构</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-slate-200">
              <Th>#</Th><Th>机构名称</Th><Th>机构类型</Th><Th>总费用(万)</Th><Th>基金拨付(万)</Th><Th>个人自付(万)</Th><Th>长护基金(万)</Th><Th>照护费用(万)</Th><Th>费用环比</Th>
            </tr>
          </thead>
          <tbody>
            {ORG_COST_DATA.map((o, i) => (
              <React.Fragment key={i}>
                <tr
                  onClick={() => setExpandedOrg(expandedOrg === o.name ? null : o.name)}
                  className={cn(
                    "border-b border-slate-50 hover:bg-blue-50/30 cursor-pointer transition-colors",
                    expandedOrg === o.name && "bg-blue-50/40"
                  )}
                >
                  <Td><RankBadge rank={i + 1} /></Td>
                  <Td>
                    <span className="font-bold text-blue-600 hover:underline flex items-center gap-1">
                      <ChevronRight className={cn("w-3 h-3 transition-transform", expandedOrg === o.name && "rotate-90")} />
                      {o.name}
                    </span>
                  </Td>
                  <Td><span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-bold">{o.type}</span></Td>
                  <Td><b>{o.totalCost.toLocaleString()}</b></Td>
                  <Td>{o.fundPay.toLocaleString()}</Td>
                  <Td>{o.selfPay.toLocaleString()}</Td>
                  <Td>{o.ltcFund > 0 ? o.ltcFund.toLocaleString() : <span className="text-slate-300">—</span>}</Td>
                  <Td>{o.nursingCost > 0 ? o.nursingCost.toLocaleString() : <span className="text-slate-300">—</span>}</Td>
                  <Td><span className={cn("font-bold", o.costTrend > 15 ? "text-red-600" : o.costTrend > 5 ? "text-amber-600" : "text-emerald-600")}>
                    {o.trendUp ? '+' : '-'}{o.costTrend}%
                  </span></Td>
                </tr>
                {expandedOrg === o.name && ORG_MONTHLY_COST[o.name] && (
                  <tr>
                    <td colSpan={9} className="p-0">
                      <div className="bg-slate-50/80 border-y border-slate-100 px-6 py-3">
                        <div className="text-[11px] font-bold text-slate-700 mb-2">📊 {o.name} — 近6月费用明细（万元）</div>
                        <table className="w-full text-[11px]">
                          <thead>
                            <tr className="text-slate-500">
                              <th className="text-left py-1 font-semibold w-16">月份</th>
                              <th className="text-right py-1 font-semibold">总费用</th>
                              <th className="text-right py-1 font-semibold">基金拨付</th>
                              <th className="text-right py-1 font-semibold">个人自付</th>
                              {o.ltcFund > 0 && <th className="text-right py-1 font-semibold">长护基金</th>}
                              {o.nursingCost > 0 && <th className="text-right py-1 font-semibold">照护费用</th>}
                              <th className="text-right py-1 font-semibold">环比变化</th>
                            </tr>
                          </thead>
                          <tbody>
                            {ORG_MONTHLY_COST[o.name].map((m, mi) => {
                              const prev = mi > 0 ? ORG_MONTHLY_COST[o.name][mi - 1].totalCost : null;
                              const change = prev ? ((m.totalCost - prev) / prev * 100) : null;
                              return (
                                <tr key={mi} className="border-t border-slate-100/80">
                                  <td className="py-1.5 font-bold text-slate-700">{m.month}</td>
                                  <td className="text-right font-black text-slate-900">{m.totalCost.toLocaleString()}</td>
                                  <td className="text-right text-slate-600">{m.fundPay.toLocaleString()}</td>
                                  <td className="text-right text-slate-600">{m.selfPay.toLocaleString()}</td>
                                  {o.ltcFund > 0 && <td className="text-right text-slate-600">{m.ltcFund > 0 ? m.ltcFund.toLocaleString() : '—'}</td>}
                                  {o.nursingCost > 0 && <td className="text-right text-slate-600">{m.nursingCost > 0 ? m.nursingCost.toLocaleString() : '—'}</td>}
                                  <td className="text-right">
                                    {change !== null ? (
                                      <span className={cn("font-bold", change > 10 ? "text-red-600" : change > 0 ? "text-amber-600" : "text-emerald-600")}>
                                        {change > 0 ? '+' : ''}{change.toFixed(1)}%
                                      </span>
                                    ) : <span className="text-slate-300">—</span>}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-2 text-[9px] text-slate-400 flex gap-4">
        <span>费用单位: 万元（当月）</span>
        <span>点击机构行可展开查看近6月费用明细</span>
        <span className="text-red-500">环比&gt;15% 标红预警</span>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// 费用
// ═══════════════════════════════════════════════════════════════════════════

function CostPanels() {
  const navigate = useNavigate();
  return (<>
    {/* 费用趋势 + 费用结构 合并为一行两列 */}
    <div className="col-span-2 dashboard-card p-5">
      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-2">
          <h3 className="text-xs font-bold text-slate-700 mb-3">医疗费用趋势（近6月）</h3>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={EXPENSE_TREND} margin={{ top: 5, right: 20, left: -20, bottom: 5 }}>
                <defs>
                  <linearGradient id="gT" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} /><stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Legend verticalAlign="top" height={24} iconSize={10} wrapperStyle={{ fontSize: 10 }} />
                <Area type="monotone" dataKey="total" name="总费用(亿)" stroke="#3b82f6" fillOpacity={1} fill="url(#gT)" />
                <Line type="monotone" dataKey="fund" name="基金(亿)" stroke="#8b5cf6" strokeWidth={1.5} dot={false} />
                <Line type="monotone" dataKey="personal" name="个人自付(亿)" stroke="#ef4444" strokeWidth={1.5} dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div>
          <h3 className="text-xs font-bold text-slate-700 mb-3">费用结构</h3>
          <div className="h-[160px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={EXPENSE_CATEGORY} cx="50%" cy="50%" innerRadius={35} outerRadius={60} paddingAngle={4} dataKey="value">
                  {EXPENSE_CATEGORY.map((_, i) => <Cell key={i} fill={PIE_COLORS[i]} />)}
                </Pie>
                <Tooltip formatter={(v: number) => [`${v}%`, '']} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-1.5 mt-2">
            {EXPENSE_CATEGORY.map((d, i) => (
              <div key={i} className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: PIE_COLORS[i] }} />
                <span className="text-[10px] text-slate-600 flex-1">{d.name}</span>
                <span className="text-[10px] font-black">{d.value}%</span>
              </div>
            ))}
            <div className="pt-1.5 border-t border-slate-100 text-[9px] text-slate-400">
              注：长护险为独立基金，未纳入医疗费用总额
            </div>
          </div>
        </div>
      </div>
    </div>

    <Panel title="可负担性风险与保障缺口">
      <div className="space-y-2.5">
        <div className="text-[10px] text-slate-500">
          P-Score&lt;70 人群 <b className="text-red-600">5,022人（27.5%）</b>，建议引导多层次保障衔接（含救助、补充保障、健康管理）
        </div>
        {PROTECTION_GAP.map((d, i) => (
          <div key={i} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
            <div className="flex items-center justify-between mb-1">
              <div>
                <span className="text-[11px] font-bold text-slate-700">{d.type}</span>
                <span className="text-[9px] text-slate-400 ml-1.5">阈值：{d.desc}</span>
              </div>
              <span className="text-[11px] font-black text-red-600">{d.count.toLocaleString()}人</span>
            </div>
            <div className="h-2 bg-slate-200 rounded-full overflow-hidden mb-1">
              <div className="h-full bg-red-400 rounded-full" style={{ width: `${d.pct * 4}%` }} />
            </div>
            <div className="flex justify-between text-[9px] text-slate-400">
              <span>已有补充保障覆盖 <b className="text-emerald-600">{d.covered}</b>人</span>
              <span>待衔接 <b className="text-red-600">{d.uncovered}</b>人</span>
            </div>
          </div>
        ))}
      </div>
    </Panel>

    <Panel title="多层次保障衔接">
      <div className="space-y-2">
        <div className="text-[10px] text-slate-400">建档人群商业保险持有情况 + 缺口人群覆盖状况</div>
        {INSURANCE_UPTAKE.map((d, i) => (
          <div key={i} className="p-2 rounded-lg bg-slate-50 border border-slate-100">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-bold text-slate-700">{d.product}</span>
              <span className="text-[11px] font-black text-blue-600">{d.enrolled.toLocaleString()}人 ({d.pct}%)</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                <div className="h-full bg-blue-500 rounded-full" style={{ width: `${d.pct * 2}%` }} />
              </div>
              <span className="text-[10px] text-slate-400">均价¥{d.premium}</span>
            </div>
          </div>
        ))}
        <div className="p-2.5 bg-orange-50 border border-orange-100 rounded-lg text-[10px] text-orange-700 flex items-start gap-2">
          <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          缺口人群中仍有 <b>1,903人</b> 未持有任何补充保障，建议优先关注深度缺口+封顶缺口重叠人群
        </div>
      </div>
    </Panel>

    {/* 机构费用结构表 */}
    <OrgCostTable />
  </>);
}

// ═══════════════════════════════════════════════════════════════════════════
// 事件
// ═══════════════════════════════════════════════════════════════════════════

function EventPanels() {
  const navigate = useNavigate();
  return (<>
    <Panel title="预警事件趋势">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={EVENT_TREND} margin={{ top: 5, right: 10, left: -25, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
          <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
          <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
          <Tooltip />
          <Legend verticalAlign="top" height={24} iconSize={10} wrapperStyle={{ fontSize: 10 }} />
          <Bar dataKey="institutional" name="机构异常" fill="#ef4444" barSize={10} radius={[2, 2, 0, 0]} />
          <Bar dataKey="cost" name="费用异常" fill="#f97316" barSize={10} radius={[2, 2, 0, 0]} />
          <Bar dataKey="followup" name="随访逾期" fill="#eab308" barSize={10} radius={[2, 2, 0, 0]} />
          <Bar dataKey="quality" name="质量事件" fill="#8b5cf6" barSize={10} radius={[2, 2, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </Panel>

    <Panel title="质量安全指标（未达标优先）">
      <div className="space-y-2">
        {QUALITY_METRICS.map((m, i) => (
          <div key={i} className={cn("flex items-center justify-between p-2 rounded-lg",
            m.good ? "bg-slate-50" : "bg-red-50 border border-red-100")}>
            <span className="text-[11px] font-bold text-slate-700 flex-1">{m.name}</span>
            <span className={cn("text-[11px] font-black w-14 text-right", m.good ? "text-emerald-600" : "text-red-600")}>
              {m.value}{m.unit}
            </span>
            <span className="text-[10px] text-slate-400 w-16 text-right">目标{m.target}{m.unit}</span>
            {!m.good && <span className="text-[10px] font-bold text-red-600 w-14 text-right">差{m.gap}{m.unit}</span>}
            {m.good && <span className="text-[10px] font-bold text-emerald-600 w-14 text-right">达标</span>}
          </div>
        ))}
        <div className="text-[9px] text-slate-400">质量事件含：跌倒、压疮、误吸、不良用药反应等</div>
      </div>
    </Panel>

    {/* 异常提示（解释型） */}
    <div className="col-span-2 dashboard-card p-5">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-xs font-bold text-slate-700">重点异常提示（解释型，可执行事项见"异常机构清单"）</h3>
        <button onClick={() => navigate('/event-list')} className="text-[10px] text-blue-600 font-bold hover:underline flex items-center gap-0.5">
          查看全部事件 <ChevronRight className="w-3 h-3" />
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {ALERTS.map((row, i) => (
          <div key={i} onClick={() => navigate('/event-list')} className={cn(
            "p-3 rounded-lg border text-[11px] flex items-start gap-2 cursor-pointer hover:shadow-sm transition-shadow",
            row.type === 'danger' ? "bg-red-50 border-red-100" :
            row.type === 'warning' ? "bg-orange-50 border-orange-100" : "bg-blue-50 border-blue-100"
          )}>
            <AlertCircle className={cn("w-3.5 h-3.5 mt-0.5 shrink-0",
              row.type === 'danger' ? "text-red-500" : row.type === 'warning' ? "text-orange-500" : "text-blue-500"
            )} />
            <div className="flex-1">
              <span className={cn(
                row.type === 'danger' ? "text-red-700" : row.type === 'warning' ? "text-orange-700" : "text-blue-700"
              )}>{row.text}</span>
              <div className="flex gap-3 mt-1 text-[9px] text-slate-400">
                <span><Clock className="w-2.5 h-2.5 inline mr-0.5" />{row.time}</span>
                <span>阈值：{row.threshold}</span>
                <span>→{row.dept}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  </>);
}

// ═══════════════════════════════════════════════════════════════════════════
// 运营
// ═══════════════════════════════════════════════════════════════════════════

function OperationPanels() {
  return (<>
    <Panel title="建档→评分→任务→闭环（近30天新增）">
      <div className="grid grid-cols-2 gap-4 h-full">
        <ResponsiveContainer width="100%" height="100%">
          <FunnelChart>
            <Tooltip formatter={(v: number) => [`${v.toLocaleString()}人`, '']} />
            <Funnel dataKey="value" data={REGISTRATION_FUNNEL} isAnimationActive>
              <LabelList position="right" fill="#64748b" stroke="none" dataKey="name" fontSize={10} />
            </Funnel>
          </FunnelChart>
        </ResponsiveContainer>
        <div className="space-y-1.5">
          <h4 className="text-[10px] font-bold text-slate-400 uppercase">主要流失原因 & 改进动作</h4>
          {FUNNEL_LOSS.map((d, i) => (
            <div key={i} className="p-2 rounded bg-slate-50 text-[10px]">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700">{d.step}</span>
                <span className="text-red-600 font-bold">流失 {d.loss.toLocaleString()}</span>
              </div>
              <div className="text-slate-500 mt-0.5">原因：{d.reason}</div>
              <div className="text-blue-600 font-bold mt-0.5">→ {d.action}</div>
            </div>
          ))}
        </div>
      </div>
    </Panel>

    <Panel title="注册渠道（含占比）">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={CHANNEL_DATA} margin={{ top: 15, right: 20, left: -20, bottom: 5 }}>
          <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 9 }} />
          <YAxis hide />
          <Tooltip formatter={(v: number, name: string, props: any) => [`${v.toLocaleString()}人 (${props.payload.pct}%)`, '']} />
          <Bar dataKey="value" fill="#3b82f6" radius={[3, 3, 0, 0]} barSize={24}>
            <LabelList dataKey="pct" position="top" formatter={(v: number) => `${v}%`} style={{ fontSize: 9, fill: '#64748b' }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </Panel>

    <Panel title="用户活跃度（含活跃率）">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={ACTIVE_TREND} margin={{ top: 5, right: 20, left: -20, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
          <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
          <YAxis yAxisId="left" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
          <YAxis yAxisId="right" orientation="right" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} unit="%" />
          <Tooltip />
          <Legend verticalAlign="top" height={24} iconSize={10} wrapperStyle={{ fontSize: 10 }} />
          <Line yAxisId="left" type="monotone" dataKey="mau" name="月活跃用户" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} />
          <Line yAxisId="left" type="monotone" dataKey="dau" name="日活跃用户" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} />
          <Line yAxisId="right" type="monotone" dataKey="activeRate" name="活跃率%" stroke="#f59e0b" strokeWidth={1.5} strokeDasharray="4 4" dot={{ r: 2 }} />
        </LineChart>
      </ResponsiveContainer>
    </Panel>

    <Panel title="健康任务完成率（含责任主体）">
      <div className="space-y-2">
        {TASK_COMPLETION.map((d, i) => (
          <div key={i} className="p-2 rounded-lg bg-slate-50">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-bold text-slate-700">{d.name}</span>
              <span className={cn("text-[11px] font-black",
                d.rate >= 85 ? "text-emerald-600" : d.rate >= 70 ? "text-amber-600" : "text-red-600"
              )}>{d.rate}%</span>
            </div>
            <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
              <div className={cn("h-full rounded-full",
                d.rate >= 85 ? "bg-emerald-400" : d.rate >= 70 ? "bg-amber-400" : "bg-red-400"
              )} style={{ width: `${d.rate}%` }} />
            </div>
            <div className="flex justify-between text-[9px] text-slate-400 mt-1">
              <span>完成{d.completed.toLocaleString()} / 总{d.total.toLocaleString()}</span>
              <span className="text-slate-500">推动方：{d.driver}</span>
            </div>
          </div>
        ))}
        <div className="p-2.5 bg-orange-50 border border-orange-100 rounded-lg text-[10px] text-orange-700 flex items-start gap-2">
          <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          体检报告上传完成率65.7%低于70%预警线，建议加强居民端推送引导
        </div>
      </div>
    </Panel>
  </>);
}

// ═══════════════════════════════════════════════════════════════════════════
// Shared
// ═══════════════════════════════════════════════════════════════════════════

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="dashboard-card p-5 flex flex-col h-[340px]">
      <h3 className="text-xs font-bold text-slate-700 mb-3">{title}</h3>
      <div className="flex-1 overflow-hidden">{children}</div>
    </div>
  );
}

function AbnormalOrgCard({ org }: { org: AbnormalOrg }) {
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(false);
  const highCount = org.anomalies.filter(a => a.severity === 'high').length;

  return (
    <div className="dashboard-card p-4 hover:shadow-md transition-shadow">
      {/* 头部：一行展示机构信息 + 异常标签 + 操作按钮 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center shrink-0",
            highCount > 0 ? "bg-red-50 text-red-500" : "bg-amber-50 text-amber-500")}>
            <Building2 className="w-4 h-4" />
          </div>
          <div className="flex items-center gap-2 flex-wrap min-w-0">
            <span className="text-xs font-black text-slate-900">{org.name}</span>
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 font-bold">{org.type}</span>
            {org.anomalies.map((a, i) => (
              <span key={i} className={cn("text-[9px] px-1.5 py-0.5 rounded font-bold",
                a.severity === 'high' ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"
              )}>{a.category}</span>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 ml-3">
          <span className="text-[10px] text-slate-400">{org.responseDept}</span>
          <button onClick={() => setExpanded(!expanded)}
            className="text-[10px] text-blue-600 font-bold hover:underline flex items-center gap-0.5">
            {expanded ? '收起' : '详情'} <ChevronDown className={cn("w-3 h-3 transition-transform", expanded && "rotate-180")} />
          </button>
          <button onClick={() => navigate(`/org/${encodeURIComponent(org.name)}`)}
            className="px-2.5 py-1.5 rounded-lg text-[10px] font-bold border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors">
            机构画像
          </button>
          <button onClick={() => navigate(`/directive/new?object=${encodeURIComponent(org.name)}&type=audit`)}
            className="px-2.5 py-1.5 rounded-lg text-[10px] font-bold border border-blue-600 text-blue-600 hover:bg-blue-600 hover:text-white transition-colors">
            下发核查指令
          </button>
        </div>
      </div>

      {/* 展开详情 */}
      {expanded && (
        <div className="mt-3 pt-3 border-t border-slate-100">
          {/* 异常项 */}
          <div className="grid grid-cols-2 gap-2 mb-3">
            {org.anomalies.map((a, i) => (
              <div key={i} className={cn("p-2.5 rounded-lg border text-[11px]",
                a.severity === 'high' ? "bg-red-50 border-red-100" : "bg-amber-50 border-amber-100")}>
                <div className="flex items-center gap-1.5 mb-0.5">
                  <AlertCircle className={cn("w-3 h-3 shrink-0", a.severity === 'high' ? "text-red-500" : "text-amber-500")} />
                  <span className={cn("font-bold", a.severity === 'high' ? "text-red-700" : "text-amber-700")}>{a.category}</span>
                  <span className="text-[9px] text-slate-400 ml-auto">阈值: {a.threshold}</span>
                </div>
                <div className="text-slate-600">{a.detail}</div>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="p-2.5 bg-slate-50 rounded-lg">
              <div className="text-[9px] font-bold text-slate-400 uppercase mb-1">异常总结</div>
              <div className="text-[11px] text-slate-700 leading-relaxed">{org.summary}</div>
            </div>
            <div className="p-2.5 bg-blue-50 border border-blue-100 rounded-lg">
              <div className="text-[9px] font-bold text-blue-500 uppercase mb-1">建议处置</div>
              <div className="text-[11px] text-blue-700 leading-relaxed">{org.suggestedAction}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
