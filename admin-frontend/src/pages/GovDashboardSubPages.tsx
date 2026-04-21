/**
 * 子页面集合 — 沿用 3004 视觉风格
 * 包括：区域画像、机构画像、病种专题、人群清单、事件清单、指令详情、治理周报
 */
import React, { useState, useMemo } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import {
  ChevronLeft, MapPin, Hospital, Phone, Search, Filter,
  Download, User, MessageSquare, ClipboardList, ChevronDown,
  AlertTriangle, Eye, X, FileDown, Send, TrendingUp,
  AlertCircle, CheckCircle2, ArrowRight, Activity, Users as UsersIcon,
  FileText, Upload, Info
} from 'lucide-react';
import { cn, REGION_DATA, OVERVIEW_METRICS, TASKS } from './GovDashboardConstants';

// ═══════════════════════════════════════════════════════════════════════════
// 通用小组件
// ═══════════════════════════════════════════════════════════════════════════

function PageHeader({ title, breadcrumbs }: { title: string; breadcrumbs?: { label: string; to?: string }[] }) {
  const navigate = useNavigate();
  return (
    <div className="mb-4">
      {breadcrumbs && (
        <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mb-2">
          {breadcrumbs.map((b, i) => (
            <React.Fragment key={i}>
              {i > 0 && <span>/</span>}
              {b.to ? (
                <button onClick={() => navigate(b.to!)} className="hover:text-blue-600 transition-colors">{b.label}</button>
              ) : (
                <span className="text-slate-700 font-bold">{b.label}</span>
              )}
            </React.Fragment>
          ))}
        </div>
      )}
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-black text-slate-900">{title}</h1>
        <button onClick={() => navigate(-1)}
          className="flex items-center gap-1 text-xs text-slate-500 hover:text-blue-600 transition-colors px-3 py-1.5 rounded-lg border border-slate-200 bg-white">
          <ChevronLeft className="w-3.5 h-3.5" /> 返回
        </button>
      </div>
    </div>
  );
}

function StatCard({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="dashboard-card p-4">
      <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">{label}</div>
      <div className="flex items-baseline gap-0.5">
        <span className="text-xl font-black text-slate-900">{value}</span>
        {unit && <span className="text-xs text-slate-500">{unit}</span>}
      </div>
    </div>
  );
}

function Badge({ children, type = 'neutral' }: { children: React.ReactNode; type?: 'success' | 'warning' | 'error' | 'info' | 'neutral' }) {
  const styles = {
    success: "bg-emerald-50 text-emerald-700",
    warning: "bg-amber-50 text-amber-700",
    error: "bg-red-50 text-red-700",
    info: "bg-blue-50 text-blue-700",
    neutral: "bg-slate-50 text-slate-600",
  };
  return <span className={cn("inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold", styles[type])}>{children}</span>;
}

function Btn({ children, variant = 'primary', className = '', ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'text' }) {
  const styles = {
    primary: "bg-blue-600 text-white hover:bg-blue-700",
    secondary: "border border-blue-600 text-blue-600 bg-white hover:bg-blue-50",
    text: "text-blue-600 hover:underline bg-transparent p-0 h-auto",
  };
  return (
    <button className={cn("inline-flex items-center justify-center rounded-lg font-bold text-xs px-3 py-2 transition-colors", styles[variant], className)} {...props}>
      {children}
    </button>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// 区域画像
// ═══════════════════════════════════════════════════════════════════════════

export function AreaProfile() {
  const { areaId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const area = REGION_DATA.find(r => r.name === decodeURIComponent(areaId || '')) || REGION_DATA[0];
  const dim = searchParams.get('dim') || '人群';
  const [activeDim, setActiveDim] = useState(dim);

  // 每个维度展示的核心指标（不重复）
  const dimKpis: Record<string, { label: string; value: string; unit?: string }[]> = {
    '人群': [
      { label: 'HGI均分', value: `${area.hgi}` }, { label: 'HGI中位数', value: `${area.hgiMedian}` },
      { label: 'R3占比', value: `${area.r3Pct}%` }, { label: '重点人群', value: area.population.toLocaleString(), unit: '人' },
    ],
    '服务': [
      { label: '随访完成率', value: `${area.followupRate}%` }, { label: '家医签约率', value: `${area.signingRate}%` },
      { label: '基层就诊占比', value: `${area.primaryRate}%` }, { label: '处置率', value: `${area.disposalRate}%` },
    ],
    '费用': [
      { label: '人均费用', value: `${area.avgCostYear}`, unit: '万/年' }, { label: '自付占比', value: `${area.selfPayPct}%` },
      { label: '高额费用人数', value: `${area.highCostCount}`, unit: '人' }, { label: '风险等级', value: area.riskLevel === 'high' ? '高' : area.riskLevel === 'medium' ? '中' : '低' },
    ],
    '事件': [
      { label: '预警事件', value: `${area.alertCount}`, unit: '条' }, { label: '待处理', value: `${area.pendingCount}`, unit: '条' },
      { label: '处置率', value: `${area.disposalRate}%` }, { label: '风险等级', value: area.riskLevel === 'high' ? '高' : area.riskLevel === 'medium' ? '中' : '低' },
    ],
    '运营': [
      { label: '建档覆盖率', value: `${area.coverageRate}%` }, { label: '月活跃用户', value: area.mau.toLocaleString() },
      { label: '任务完成率', value: `${area.taskRate}%` }, { label: '家医签约率', value: `${area.signingRate}%` },
    ],
  };

  // 维度对应的详情面板内容
  const dimPanelContent: Record<string, React.ReactNode> = {
    '人群': (
      <div className="grid grid-cols-2 gap-6">
        <div className="dashboard-card p-5">
          <h3 className="text-xs font-bold text-slate-700 mb-3">风险分层分布</h3>
          <div className="space-y-2">
            {[
              { tier: 'R0 健康', count: Math.round(area.population * 0.39), pct: 39.0, color: '#22c55e' },
              { tier: 'R1 低风险', count: Math.round(area.population * 0.295), pct: 29.5, color: '#eab308' },
              { tier: 'R2 中风险', count: Math.round(area.population * 0.208), pct: 20.8, color: '#f97316' },
              { tier: 'R3 高风险', count: Math.round(area.population * 0.107), pct: 10.7, color: '#ef4444' },
            ].map((t, i) => (
              <div key={i} className="flex items-center gap-3 p-2 bg-slate-50 rounded-lg">
                <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: t.color }} />
                <span className="text-[11px] font-bold text-slate-700 flex-1">{t.tier}</span>
                <span className="text-[11px] font-black">{t.count.toLocaleString()}人</span>
                <span className="text-[10px] text-slate-400 w-12 text-right">{t.pct}%</span>
              </div>
            ))}
          </div>
        </div>
        <div className="dashboard-card p-5">
          <h3 className="text-xs font-bold text-slate-700 mb-3">慢病人群分布</h3>
          <div className="space-y-2">
            {[
              { name: '高血压', count: Math.round(area.population * 0.28), r3Pct: 14.2 },
              { name: '糖尿病', count: Math.round(area.population * 0.17), r3Pct: 18.6 },
              { name: '冠心病', count: Math.round(area.population * 0.12), r3Pct: 22.4 },
              { name: '慢阻肺', count: Math.round(area.population * 0.07), r3Pct: 16.8 },
            ].map((d, i) => (
              <div key={i} className="flex items-center gap-2 p-2 bg-slate-50 rounded-lg text-[11px] cursor-pointer hover:bg-blue-50"
                onClick={() => navigate(`/disease/${encodeURIComponent(d.name)}`)}>
                <span className="font-bold flex-1">{d.name}</span>
                <span>{d.count.toLocaleString()}人</span>
                <span className={cn("font-bold", d.r3Pct > 20 ? "text-red-600" : "text-slate-700")}>R3:{d.r3Pct}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    '服务': (
      <div className="grid grid-cols-2 gap-6">
        <div className="dashboard-card p-5">
          <h3 className="text-xs font-bold text-slate-700 mb-3">服务指标达标情况</h3>
          <div className="space-y-3">
            {[
              { label: '随访完成率', value: area.followupRate, target: 95 },
              { label: '家医签约率', value: area.signingRate, target: 75 },
              { label: '基层就诊占比', value: area.primaryRate, target: 65 },
              { label: '事件处置率', value: area.disposalRate, target: 90 },
            ].map((m, i) => (
              <div key={i} className="p-3 bg-slate-50 rounded-lg">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] font-bold text-slate-700">{m.label}</span>
                  <span className={cn("text-sm font-black", m.value >= m.target ? "text-emerald-600" : "text-red-600")}>{m.value}%</span>
                </div>
                <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                  <div className={cn("h-full rounded-full", m.value >= m.target ? "bg-emerald-400" : "bg-red-400")} style={{ width: `${Math.min(m.value, 100)}%` }} />
                </div>
                <div className="text-[9px] text-slate-400 mt-1 text-right">目标 {m.target}%　{m.value >= m.target ? '达标' : `差${(m.target - m.value).toFixed(1)}%`}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="dashboard-card p-5">
          <h3 className="text-xs font-bold text-slate-700 mb-3">区域内机构绩效排名</h3>
          <div className="space-y-2">
            {[`${area.name}社区中心`, `${area.name}分中心`, `${area.name}服务站`].map((org, i) => (
              <div key={org} className="p-3 bg-slate-50 rounded-lg flex items-center justify-between cursor-pointer hover:bg-blue-50"
                onClick={() => navigate(`/org/${encodeURIComponent(org)}`)}>
                <div className="flex items-center gap-2">
                  <span className={cn("w-5 h-5 inline-flex items-center justify-center rounded text-[10px] font-bold",
                    i === 0 ? "bg-blue-600 text-white" : "bg-slate-200 text-slate-500")}>{i + 1}</span>
                  <span className="text-xs font-bold text-slate-800">{org}</span>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
              </div>
            ))}
          </div>
        </div>
      </div>
    ),
    '费用': (
      <div className="grid grid-cols-2 gap-6">
        <div className="dashboard-card p-5">
          <h3 className="text-xs font-bold text-slate-700 mb-3">费用构成</h3>
          <div className="h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={[{name:'基金支付',value:65},{name:'个人自付',value:18},{name:'个人账户',value:10},{name:'其他',value:7}]}
                  innerRadius={50} outerRadius={75} paddingAngle={4} dataKey="value" label={({name, value}: any) => `${name} ${value}%`}>
                  {['#3b82f6','#ef4444','#f59e0b','#8b5cf6'].map((c,i)=><Cell key={i} fill={c}/>)}
                </Pie>
                <Tooltip formatter={(v: number) => [`${v}%`, '']} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="dashboard-card p-5">
          <h3 className="text-xs font-bold text-slate-700 mb-3">高额自付人群</h3>
          <div className="space-y-3">
            <div className="p-3 bg-red-50 rounded-lg border border-red-100">
              <div className="text-[10px] text-red-500 font-bold">高额自付人数</div>
              <div className="text-2xl font-black text-red-600">{area.highCostCount}<span className="text-xs ml-1">人</span></div>
              <div className="text-[10px] text-red-400 mt-1">年度自付超灾难性阈值(12,800元)</div>
            </div>
            <div className="p-3 bg-slate-50 rounded-lg">
              <div className="text-[10px] text-slate-500 font-bold">自付占比</div>
              <div className={cn("text-2xl font-black", area.selfPayPct > 15 ? "text-red-600" : "text-emerald-600")}>{area.selfPayPct}%</div>
              <div className="text-[10px] text-slate-400 mt-1">预警线 15%</div>
            </div>
          </div>
        </div>
      </div>
    ),
    '事件': (
      <div className="dashboard-card p-5">
        <h3 className="text-xs font-bold text-slate-700 mb-3">区域预警事件</h3>
        <div className="space-y-2">
          {[
            { title: '费用环比增长预警', level: 'high', detail: `${area.name}辖区机构费用环比超15%`, time: '2026-02-28 08:30' },
            { title: '随访逾期率预警', level: area.followupRate < 93 ? 'high' : 'medium', detail: `随访完成率${area.followupRate}%`, time: '2026-02-27 16:00' },
            { title: '待处理事件堆积', level: area.pendingCount > 3 ? 'high' : 'medium', detail: `当前待处理${area.pendingCount}条`, time: '2026-02-28 09:00' },
          ].map((e, i) => (
            <div key={i} className={cn("p-3 rounded-lg border flex items-start gap-2 cursor-pointer hover:shadow-sm",
              e.level === 'high' ? "bg-red-50 border-red-100" : "bg-amber-50 border-amber-100"
            )} onClick={() => navigate('/event-list')}>
              <AlertTriangle className={cn("w-3.5 h-3.5 mt-0.5 shrink-0", e.level === 'high' ? "text-red-500" : "text-amber-500")} />
              <div className="flex-1">
                <div className="text-xs font-bold text-slate-800">{e.title}</div>
                <div className="text-[10px] text-slate-500 mt-0.5">{e.detail}</div>
                <div className="text-[9px] text-slate-400 mt-1">{e.time}</div>
              </div>
            </div>
          ))}
        </div>
        <Btn variant="secondary" className="w-full mt-4" onClick={() => navigate(`/event-list?area=${area.name}`)}>查看全部事件</Btn>
      </div>
    ),
    '运营': (
      <div className="grid grid-cols-2 gap-6">
        <div className="dashboard-card p-5">
          <h3 className="text-xs font-bold text-slate-700 mb-3">运营指标</h3>
          <div className="space-y-3">
            {[
              { label: '建档覆盖率', value: area.coverageRate, target: 80, good: area.coverageRate >= 80 },
              { label: '任务完成率', value: area.taskRate, target: 80, good: area.taskRate >= 80 },
            ].map((m, i) => (
              <div key={i} className="p-3 bg-slate-50 rounded-lg">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] font-bold text-slate-700">{m.label}</span>
                  <span className={cn("text-lg font-black", m.good ? "text-emerald-600" : "text-red-600")}>{m.value}%</span>
                </div>
                <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden">
                  <div className={cn("h-full rounded-full", m.good ? "bg-emerald-400" : "bg-red-400")} style={{ width: `${Math.min(m.value, 100)}%` }} />
                </div>
                <div className="text-[9px] text-slate-400 mt-1">目标 {m.target}%</div>
              </div>
            ))}
          </div>
        </div>
        <div className="dashboard-card p-5">
          <h3 className="text-xs font-bold text-slate-700 mb-3">用户活跃概况</h3>
          <div className="space-y-3">
            <div className="p-3 bg-blue-50 rounded-lg">
              <div className="text-[10px] text-blue-500 font-bold">月活跃用户</div>
              <div className="text-2xl font-black text-blue-700">{area.mau.toLocaleString()}</div>
            </div>
            <Btn variant="secondary" className="w-full" onClick={() => navigate(`/population-list?area=${area.name}`)}>查看人群清单</Btn>
          </div>
        </div>
      </div>
    ),
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-[1600px] mx-auto p-6 space-y-6">
        <PageHeader
          title={`区域画像 · ${area.name}`}
          breadcrumbs={[{ label: '综合治理驾驶舱', to: '/' }, { label: '区域画像' }, { label: area.name }]}
        />

        {/* 维度切换 */}
        <div className="flex gap-2">
          {['人群', '服务', '费用', '事件', '运营'].map(d => (
            <button key={d} onClick={() => setActiveDim(d)}
              className={cn("px-4 py-2 rounded-lg text-xs font-bold border transition-all",
                activeDim === d ? "bg-blue-600 text-white border-blue-600" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              )}>{d}</button>
          ))}
        </div>

        {/* 维度核心KPI */}
        <div className="grid grid-cols-4 gap-3">
          {dimKpis[activeDim]?.map((k, i) => <StatCard key={i} label={k.label} value={k.value} unit={k.unit} />)}
        </div>

        <div className="grid grid-cols-4 gap-6">
          <div className="col-span-3">
            {/* 维度差异化详情 */}
            {dimPanelContent[activeDim]}
          </div>

          <div className="space-y-6">
            <div className="dashboard-card p-5">
              <h3 className="text-sm font-bold text-slate-900 mb-3">区域概况</h3>
              <div className="space-y-2">
                <div className="p-3 bg-blue-50 rounded-lg">
                  <div className="text-[10px] text-blue-500 font-bold">HGI 均分</div>
                  <div className="text-xl font-black text-blue-700">{area.hgi}</div>
                  <div className="text-[10px] text-blue-400">中位数 {area.hgiMedian}</div>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg">
                  <div className="text-[10px] text-slate-500 font-bold">风险等级</div>
                  <div className={cn("text-xl font-black", area.riskLevel === 'high' ? "text-red-600" : area.riskLevel === 'medium' ? "text-orange-600" : "text-emerald-600")}>
                    {area.riskLevel === 'high' ? '高风险' : area.riskLevel === 'medium' ? '中风险' : '低风险'}
                  </div>
                </div>
              </div>
            </div>

            <div className="dashboard-card p-5">
              <h3 className="text-sm font-bold text-slate-900 mb-3">快捷操作</h3>
              <div className="space-y-2">
                <Btn variant="secondary" className="w-full" onClick={() => navigate(`/event-list?area=${area.name}`)}>查看区域事件</Btn>
                <Btn variant="secondary" className="w-full" onClick={() => navigate(`/population-list?area=${area.name}`)}>查看人群清单</Btn>
              </div>
            </div>

            <div className="dashboard-card p-5">
              <h3 className="text-sm font-bold text-slate-900 mb-3">区域内机构</h3>
              <div className="space-y-2">
                {[`${area.name}社区中心`, `${area.name}分中心`, `${area.name}服务站`].map(org => (
                  <div key={org} className="p-3 bg-slate-50 rounded-lg cursor-pointer hover:bg-blue-50" onClick={() => navigate(`/org/${encodeURIComponent(org)}`)}>
                    <span className="text-xs font-bold text-slate-800">{org}</span>
                    <div className="text-[10px] text-blue-600 font-bold mt-0.5 flex items-center gap-0.5">机构画像 <ArrowRight className="w-3 h-3" /></div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// 机构画像
// ═══════════════════════════════════════════════════════════════════════════

export function OrgProfile() {
  const { orgId } = useParams();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('overview');
  const name = decodeURIComponent(orgId || '');

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-[1600px] mx-auto p-6 space-y-6">
        {/* Hero */}
        <div className="dashboard-card bg-gradient-to-r from-blue-600 to-blue-700 p-6 text-white border-none">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-white/20 rounded-xl flex items-center justify-center">
                <Hospital className="w-7 h-7 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-black">{name}</h1>
                <div className="flex items-center gap-4 text-xs opacity-80 mt-1">
                  <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />杨浦区</span>
                  <span className="flex items-center gap-1"><Phone className="w-3 h-3" />021-6543XXXX</span>
                  <span className="bg-white/20 px-2 py-0.5 rounded-full text-[10px]">社区卫生服务中心</span>
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => navigate(-1)} className="px-3 py-2 rounded-lg text-xs font-bold bg-white/10 border border-white/20 hover:bg-white/20">返回</button>
              <button onClick={() => navigate(`/directive/new?object=${encodeURIComponent(name)}&type=rectify`)} className="px-3 py-2 rounded-lg text-xs font-bold bg-white text-blue-600 hover:bg-white/90">下发整改指令</button>
            </div>
          </div>
        </div>

        {/* KPI */}
        <div className="grid grid-cols-8 gap-3">
          {[
            { l: '质量评分', v: '94.2', u: '分' }, { l: '等级', v: '优秀' },
            { l: '随访完成率', v: '96.4%' }, { l: '长护闭环率', v: '92.1%' },
            { l: '高风险响应', v: '98.5%' }, { l: '费用偏差', v: '+2.4%' },
            { l: '逾期任务', v: '3', u: '个' }, { l: '均响应时长', v: '1.2', u: 'h' },
          ].map((s, i) => <StatCard key={i} label={s.l} value={s.v} unit={s.u} />)}
        </div>

        {/* Tabs */}
        <div className="flex gap-2 border-b border-slate-200 pb-0">
          {[
            { id: 'overview', label: '运行概览', icon: Activity },
            { id: 'people', label: '人群结构', icon: UsersIcon },
            { id: 'events', label: '异常与事件', icon: AlertCircle },
            { id: 'directives', label: '指令与工单', icon: ClipboardList },
          ].map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
              className={cn("flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold border-b-2 transition-all -mb-[1px]",
                activeTab === tab.id ? "border-blue-600 text-blue-600" : "border-transparent text-slate-500 hover:text-slate-700"
              )}>
              <tab.icon className="w-3.5 h-3.5" />{tab.label}
            </button>
          ))}
        </div>

        <div className="min-h-[400px]">
          {activeTab === 'overview' && (
            <div className="grid grid-cols-2 gap-6">
              <div className="dashboard-card p-5">
                <h3 className="text-xs font-bold text-slate-700 mb-3">业务趋势</h3>
                <div className="h-[200px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={[{m:'9月',v:91},{m:'10月',v:92},{m:'11月',v:93},{m:'12月',v:94},{m:'1月',v:95},{m:'2月',v:96}]}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="m" axisLine={false} tickLine={false} tick={{fontSize:10}} />
                      <YAxis domain={[88,100]} axisLine={false} tickLine={false} tick={{fontSize:10}} />
                      <Tooltip />
                      <Line type="monotone" dataKey="v" stroke="#3b82f6" strokeWidth={2} dot={{r:3}} name="随访完成率%" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
              <div className="dashboard-card p-5">
                <h3 className="text-xs font-bold text-slate-700 mb-3">服务结构</h3>
                <div className="h-[200px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={[{name:'门诊',value:65},{name:'住院',value:15},{name:'长护',value:12},{name:'其他',value:8}]}
                        innerRadius={50} outerRadius={75} paddingAngle={4} dataKey="value">
                        {['#3b82f6','#8b5cf6','#10b981','#f59e0b'].map((c,i)=><Cell key={i} fill={c}/>)}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}
          {activeTab === 'events' && (
            <div className="dashboard-card p-5 space-y-3">
              <h3 className="text-xs font-bold text-slate-700 mb-3">预警事件列表</h3>
              {[1,2,3].map(i => (
                <div key={i} className="p-3 border border-slate-100 rounded-lg flex items-center justify-between hover:bg-blue-50/30 cursor-pointer"
                  onClick={() => navigate('/event-list')}>
                  <div className="flex items-center gap-2">
                    <Badge type="error">异常</Badge>
                    <span className="text-xs font-bold text-slate-800">医疗费用环比异常上涨</span>
                  </div>
                  <span className="text-[10px] text-slate-400">2026-02-28 10:00</span>
                </div>
              ))}
            </div>
          )}
          {activeTab === 'people' && (
            <div className="dashboard-card p-5">
              <h3 className="text-xs font-bold text-slate-700 mb-3">管辖人群概况</h3>
              <div className="grid grid-cols-4 gap-3 mb-4">
                {[{l:'R0',v:'420',c:'bg-emerald-50 text-emerald-700'},{l:'R1',v:'360',c:'bg-blue-50 text-blue-700'},
                  {l:'R2',v:'180',c:'bg-amber-50 text-amber-700'},{l:'R3',v:'80',c:'bg-red-50 text-red-700'}].map(r=>
                  <div key={r.l} className={cn("p-3 rounded-lg text-center",r.c)}>
                    <div className="text-[10px] font-bold">{r.l}</div>
                    <div className="text-lg font-black">{r.v}人</div>
                  </div>
                )}
              </div>
              <Btn variant="secondary" className="w-full" onClick={() => navigate(`/population-list?org=${encodeURIComponent(name)}`)}>查看完整人群清单</Btn>
            </div>
          )}
          {activeTab === 'directives' && (
            <div className="dashboard-card p-5 space-y-3">
              <h3 className="text-xs font-bold text-slate-700 mb-3">指令记录</h3>
              {[{id:'DIR10234',t:'费用核查',s:'处理中'},{id:'DIR10189',t:'随访整改',s:'已关闭'}].map(d=>
                <div key={d.id} className="p-3 border border-slate-100 rounded-lg flex items-center justify-between hover:bg-blue-50/30 cursor-pointer"
                  onClick={()=>navigate(`/directive/${d.id}`)}>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-800">{d.id} - {d.t}</span>
                    <Badge type={d.s==='处理中'?'info':'success'}>{d.s}</Badge>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// 病种专题
// ═══════════════════════════════════════════════════════════════════════════

export function DiseaseSpecial() {
  const { diseaseCode } = useParams();
  const navigate = useNavigate();
  const name = decodeURIComponent(diseaseCode || '');

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-[1600px] mx-auto p-6 space-y-6">
        <PageHeader
          title={`${name} 专题分析`}
          breadcrumbs={[{ label: '综合治理驾驶舱', to: '/' }, { label: '病种专题' }, { label: name }]}
        />

        <div className="grid grid-cols-4 gap-3">
          <StatCard label="患者人数" value="8,420" unit="人" />
          <StatCard label="R3占比" value="17.2%" />
          <StatCard label="人均费用" value="0.86" unit="万" />
          <StatCard label="自付占比" value="14.8%" />
        </div>

        <div className="grid grid-cols-2 gap-6">
          <div className="dashboard-card p-5">
            <h3 className="text-xs font-bold text-slate-700 mb-3">随访与依从</h3>
            <div className="h-[180px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={[{m:'9月',v:88},{m:'10月',v:90},{m:'11月',v:89},{m:'12月',v:91},{m:'1月',v:92},{m:'2月',v:93}]}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="m" axisLine={false} tickLine={false} tick={{fontSize:10}} />
                  <YAxis domain={[85,95]} axisLine={false} tickLine={false} tick={{fontSize:10}} />
                  <Tooltip />
                  <Line type="monotone" dataKey="v" stroke="#3b82f6" strokeWidth={2} dot={{r:3}} name="随访完成率%" />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-3 p-3 bg-slate-50 rounded-lg">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-600 font-bold">用药覆盖天数比例 (PDC)</span>
                <span className="font-black text-blue-600">78.4%</span>
              </div>
              <div className="h-1.5 bg-slate-200 rounded-full overflow-hidden mt-1.5">
                <div className="h-full bg-blue-500 rounded-full" style={{ width: '78.4%' }} />
              </div>
            </div>
          </div>

          <div className="dashboard-card p-5">
            <h3 className="text-xs font-bold text-slate-700 mb-3">费用结构</h3>
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={[{name:'门诊',value:45},{name:'住院',value:30},{name:'药品',value:15},{name:'长护',value:10}]}
                    innerRadius={45} outerRadius={70} paddingAngle={4} dataKey="value"
                    label={({name, value}: any) => `${name} ${value}%`}>
                    {['#3b82f6','#8b5cf6','#f59e0b','#10b981'].map((c,i)=><Cell key={i} fill={c}/>)}
                  </Pie>
                  <Tooltip formatter={(v: number) => [`${v}%`, '']} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex gap-4 justify-center mt-2">
              {[{name:'门诊',color:'#3b82f6'},{name:'住院',color:'#8b5cf6'},{name:'药品',color:'#f59e0b'},{name:'长护',color:'#10b981'}].map(d =>
                <div key={d.name} className="flex items-center gap-1.5 text-[10px]">
                  <div className="w-2.5 h-2.5 rounded-full" style={{backgroundColor:d.color}} />
                  <span className="text-slate-600">{d.name}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Action card */}
        <div className="dashboard-card p-5 bg-blue-50 border-blue-200">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">患者清单入口</h3>
              <p className="text-[11px] text-slate-500 mt-1">当前筛选条件下共有 8,420 名患者，其中 1,448 名为高风险 R3 人群。</p>
            </div>
            <Btn variant="primary" onClick={() => navigate(`/population-list?disease=${encodeURIComponent(name)}`)}>查看患者清单</Btn>
          </div>
        </div>

        {/* Tasks */}
        <div className="dashboard-card p-5">
          <h3 className="text-xs font-bold text-slate-700 mb-3">健康任务方案</h3>
          <div className="space-y-3">
            {[
              { name: '血压每日监测', freq: '1次/天', trigger: 'R2及以上人群', score: '+5' },
              { name: '季度并发症筛查', freq: '1次/季', trigger: '全量人群', score: '+15' },
              { name: '用药依从性随访', freq: '1次/月', trigger: 'PDC<80%人群', score: '+10' },
            ].map(task => (
              <div key={task.name} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
                <div>
                  <div className="text-xs font-bold text-slate-800">{task.name}</div>
                  <div className="flex gap-4 text-[10px] text-slate-500 mt-0.5">
                    <span>频次: {task.freq}</span>
                    <span>触发: {task.trigger}</span>
                  </div>
                </div>
                <span className="text-xs font-black text-emerald-600">提升评分 {task.score}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// 人群清单
// ═══════════════════════════════════════════════════════════════════════════

export function PopulationList() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const linkageFilters = useMemo(() => {
    const filters: string[] = [];
    searchParams.forEach((val, key) => { filters.push(`${key}=${val}`); });
    return filters;
  }, [searchParams]);

  const mockData = [
    { id: 'P001', name: '张*华', age: 68, risk: 'R3', score: 58.4, costRisk: '高', selfPay: '2.8万', org: '控江医院', follow: '逾期' },
    { id: 'P002', name: '李*明', age: 72, risk: 'R3', score: 62.1, costRisk: '中', selfPay: '1.2万', org: '五角场中心', follow: '正常' },
    { id: 'P003', name: '王*芬', age: 65, risk: 'R2', score: 74.5, costRisk: '低', selfPay: '0.6万', org: '控江中心', follow: '正常' },
    { id: 'P004', name: '赵*强', age: 59, risk: 'R1', score: 82.8, costRisk: '低', selfPay: '0.3万', org: '四平中心', follow: '正常' },
    { id: 'P005', name: '孙*玲', age: 78, risk: 'R3', score: 54.2, costRisk: '高', selfPay: '3.4万', org: '控江医院', follow: '逾期' },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-[1600px] mx-auto p-6 space-y-6">
        <div className="flex items-center justify-between">
          <PageHeader title="人群清单" breadcrumbs={[{ label: '综合治理驾驶舱', to: '/' }, { label: '人群清单' }]} />
          <Btn variant="primary" onClick={() => alert('已导出清单')}>
            <Download className="w-3.5 h-3.5 mr-1" /> 导出清单
          </Btn>
        </div>

        {linkageFilters.length > 0 && (
          <div className="bg-blue-50 border border-blue-100 rounded-lg px-4 py-2 text-[11px] text-blue-700 flex items-center gap-2">
            <Filter className="w-3 h-3" />来自联动筛选：{linkageFilters.join(' ｜ ')}
          </div>
        )}

        <div className="dashboard-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
                <input type="text" placeholder="搜索姓名/ID..." className="pl-8 pr-3 py-1.5 w-[200px] border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-500" />
              </div>
              <Btn variant="secondary">高级筛选 <ChevronDown className="w-3 h-3 ml-1" /></Btn>
            </div>
            {selectedIds.length > 0 && (
              <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-lg">
                <span className="text-[10px] text-slate-500">已选 {selectedIds.length} 人</span>
                <Btn variant="primary">批量下发任务</Btn>
                <Btn variant="secondary">批量通知</Btn>
              </div>
            )}
          </div>

          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200">
                <th className="py-2 px-2 text-left"><input type="checkbox" onChange={(e) => setSelectedIds(e.target.checked ? mockData.map(d => d.id) : [])} /></th>
                <th className="py-2 px-2 text-left text-[10px] font-bold text-slate-400">姓名</th>
                <th className="py-2 px-2 text-left text-[10px] font-bold text-slate-400">年龄</th>
                <th className="py-2 px-2 text-left text-[10px] font-bold text-slate-400">风险</th>
                <th className="py-2 px-2 text-left text-[10px] font-bold text-slate-400">HGI</th>
                <th className="py-2 px-2 text-left text-[10px] font-bold text-slate-400">费用风险</th>
                <th className="py-2 px-2 text-left text-[10px] font-bold text-slate-400">近12月自付</th>
                <th className="py-2 px-2 text-left text-[10px] font-bold text-slate-400">机构</th>
                <th className="py-2 px-2 text-left text-[10px] font-bold text-slate-400">随访</th>
                <th className="py-2 px-2 text-right text-[10px] font-bold text-slate-400">操作</th>
              </tr>
            </thead>
            <tbody>
              {mockData.map(p => (
                <tr key={p.id} className="border-b border-slate-50 hover:bg-blue-50/30">
                  <td className="py-2.5 px-2"><input type="checkbox" checked={selectedIds.includes(p.id)} onChange={(e) => setSelectedIds(prev => e.target.checked ? [...prev, p.id] : prev.filter(id => id !== p.id))} /></td>
                  <td className="py-2.5 px-2"><div><span className="font-bold">{p.name}</span><div className="text-[9px] text-slate-400">{p.id}</div></div></td>
                  <td className="py-2.5 px-2">{p.age}</td>
                  <td className="py-2.5 px-2"><Badge type={p.risk === 'R3' ? 'error' : p.risk === 'R2' ? 'warning' : 'success'}>{p.risk}</Badge></td>
                  <td className="py-2.5 px-2 font-bold">{p.score}</td>
                  <td className="py-2.5 px-2"><Badge type={p.costRisk === '高' ? 'error' : p.costRisk === '中' ? 'warning' : 'success'}>{p.costRisk}</Badge></td>
                  <td className="py-2.5 px-2 text-red-600 font-bold">{p.selfPay}</td>
                  <td className="py-2.5 px-2">{p.org}</td>
                  <td className="py-2.5 px-2"><Badge type={p.follow === '逾期' ? 'error' : 'success'}>{p.follow}</Badge></td>
                  <td className="py-2.5 px-2 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button className="p-1 text-slate-400 hover:text-blue-600 rounded" title="查看档案"><User className="w-3.5 h-3.5" /></button>
                      <button className="p-1 text-slate-400 hover:text-blue-600 rounded" title="通知"><MessageSquare className="w-3.5 h-3.5" /></button>
                      <button className="p-1 text-slate-400 hover:text-blue-600 rounded" title="任务"><ClipboardList className="w-3.5 h-3.5" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// 事件清单
// ═══════════════════════════════════════════════════════════════════════════

export function EventList() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<any>(null);

  const linkageFilters = useMemo(() => {
    const filters: string[] = [];
    searchParams.forEach((val, key) => { filters.push(`${key}=${val}`); });
    return filters;
  }, [searchParams]);

  const mockEvents = [
    { id: 'E001', title: '医疗费用环比异常上涨', level: 'error', object: '控江医院', threshold: '>15%', time: '2026-02-28 09:00', dept: '医保科', status: 'pending' },
    { id: 'E002', title: '随访逾期率连续上涨', level: 'warning', object: '五角场中心', threshold: '>10%', time: '2026-02-28 08:30', dept: '社管中心', status: 'processing' },
    { id: 'E003', title: '高额自付人数激增', level: 'error', object: '四平路街道', threshold: '+50人', time: '2026-02-27 16:00', dept: '社保中心', status: 'pending' },
    { id: 'E004', title: '30天再入院率超标', level: 'error', object: '心衰人群', threshold: '>12%', time: '2026-02-27 14:00', dept: '医务科', status: 'closed' },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-[1600px] mx-auto p-6 space-y-6">
        <PageHeader title="事件清单" breadcrumbs={[{ label: '综合治理驾驶舱', to: '/' }, { label: '事件清单' }]} />

        {linkageFilters.length > 0 && (
          <div className="bg-blue-50 border border-blue-100 rounded-lg px-4 py-2 text-[11px] text-blue-700 flex items-center gap-2">
            <Filter className="w-3 h-3" />来自联动筛选：{linkageFilters.join(' ｜ ')}
          </div>
        )}

        <div className="dashboard-card p-5">
          <div className="flex items-center gap-3 mb-4">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input type="text" placeholder="搜索事件..." className="pl-8 pr-3 py-1.5 w-[200px] border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-500" />
            </div>
            <select className="py-1.5 px-2 border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-500">
              <option>全部状态</option><option>待处理</option><option>处理中</option><option>已关闭</option>
            </select>
            <select className="py-1.5 px-2 border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-500">
              <option>全部类型</option><option>机构异常</option><option>费用异常</option><option>随访逾期</option><option>质量事件</option>
            </select>
          </div>

          <div className="space-y-2">
            {mockEvents.map(event => (
              <div key={event.id} className="p-4 border border-slate-100 rounded-xl flex items-center justify-between hover:border-blue-300 transition-all">
                <div className="flex items-center gap-3">
                  <div className={cn("w-9 h-9 rounded-full flex items-center justify-center",
                    event.level === 'error' ? "bg-red-50 text-red-500" : "bg-amber-50 text-amber-500")}>
                    <AlertTriangle className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900">{event.title}</span>
                      <Badge type={event.level === 'error' ? 'error' : 'warning'}>{event.level === 'error' ? '高' : '中'}</Badge>
                      <Badge type={event.status === 'pending' ? 'error' : event.status === 'processing' ? 'info' : 'success'}>
                        {event.status === 'pending' ? '待处理' : event.status === 'processing' ? '处理中' : '已关闭'}
                      </Badge>
                    </div>
                    <div className="flex gap-3 text-[10px] text-slate-400 mt-1">
                      <span>对象: {event.object}</span>
                      <span>阈值: {event.threshold}</span>
                      <span>{event.time}</span>
                      <span>→{event.dept}</span>
                    </div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Btn variant="secondary" onClick={() => { setSelectedEvent(event); setDrawerOpen(true); }}>
                    <Eye className="w-3 h-3 mr-1" />详情
                  </Btn>
                  {event.status !== 'closed' && (
                    <Btn variant="primary" onClick={() => navigate(`/directive/new?object=${encodeURIComponent(event.object)}&type=audit`)}>
                      <ClipboardList className="w-3 h-3 mr-1" />下发指令
                    </Btn>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Drawer */}
        {drawerOpen && (
          <div className="fixed inset-0 z-[110]">
            <div className="absolute inset-0 bg-black/30" onClick={() => setDrawerOpen(false)} />
            <div className="absolute top-0 right-0 h-full w-[480px] bg-white shadow-2xl p-6 overflow-y-auto">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-sm font-black text-slate-900">事件详情</h2>
                <button onClick={() => setDrawerOpen(false)}><X className="w-5 h-5 text-slate-400" /></button>
              </div>
              {selectedEvent && (
                <div className="space-y-6">
                  <div className="p-4 bg-slate-50 rounded-xl space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">{selectedEvent.title}</span>
                      <Badge type={selectedEvent.level as any}>{selectedEvent.level}</Badge>
                    </div>
                    <div className="h-[120px] bg-white rounded border border-slate-200 flex items-center justify-center text-[11px] text-slate-400">事件趋势小图占位</div>
                  </div>
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold text-slate-700">关联资源</h3>
                    <div className="grid grid-cols-2 gap-3">
                      <button onClick={() => { setDrawerOpen(false); navigate('/population-list'); }}
                        className="p-3 border border-slate-200 rounded-xl text-left hover:border-blue-300">
                        <div className="text-[10px] text-slate-400">关联人群</div>
                        <div className="text-sm font-black mt-0.5">1,240 人</div>
                      </button>
                      <button className="p-3 border border-slate-200 rounded-xl text-left hover:border-blue-300">
                        <div className="text-[10px] text-slate-400">关联工单</div>
                        <div className="text-sm font-black mt-0.5">3 单</div>
                      </button>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <h3 className="text-xs font-bold text-slate-700">处置记录</h3>
                    <div className="space-y-4 relative before:absolute before:left-[6px] before:top-2 before:bottom-2 before:w-[1px] before:bg-slate-200">
                      {[{ time: '2026-02-28 10:00', text: '系统自动触发预警' },{ time: '2026-02-28 10:05', text: '管理员已查看事件' }].map((log, idx) => (
                        <div key={idx} className="pl-5 relative">
                          <div className="absolute left-0 top-1 w-[13px] h-[13px] rounded-full bg-white border-2 border-blue-500" />
                          <div className="text-[10px] text-slate-400">{log.time}</div>
                          <div className="text-xs text-slate-700">{log.text}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// 指令详情
// ═══════════════════════════════════════════════════════════════════════════

export function DirectiveDetail() {
  const { directiveId } = useParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState('processing');
  const isNew = directiveId === 'new';
  const [searchParams] = useSearchParams();
  const [requirement, setRequirement] = useState('');
  const [directiveType, setDirectiveType] = useState(searchParams.get('type') || 'audit');
  const object = searchParams.get('object') || '';

  if (isNew) {
    // New directive form
    return (
      <div className="min-h-screen bg-slate-50">
        <div className="max-w-[800px] mx-auto p-6 space-y-6">
          <PageHeader title="下发指令" breadcrumbs={[{ label: '综合治理驾驶舱', to: '/' }, { label: '下发指令' }]} />

          <div className="dashboard-card p-6 space-y-6">
            <div className="grid grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700">指令类型</label>
                <div className="flex gap-2">
                  {[{ id: 'audit', label: '监管核查' }, { id: 'rectify', label: '服务整改' }, { id: 'operation', label: '运营触达' }].map(opt => (
                    <button key={opt.id} onClick={() => setDirectiveType(opt.id)}
                      className={cn("flex-1 py-2 rounded-lg text-xs font-bold border transition-all",
                        directiveType === opt.id ? "bg-blue-50 border-blue-500 text-blue-600" : "bg-white border-slate-200 text-slate-500")}>
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700">对象</label>
                <div className="py-2 px-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-800">{object || '未指定'}</div>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700">牵头部门</label>
                <select className="w-full py-2 px-3 border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-500">
                  <option>医保科</option><option>社保中心</option><option>社管中心</option><option>慢病办</option><option>医务科</option><option>长护办</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700">截止时间</label>
                <input type="date" className="w-full py-2 px-3 border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-500" defaultValue="2026-03-07" />
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700">具体要求</label>
              <textarea className="w-full h-[120px] p-3 border border-slate-200 rounded-lg text-xs outline-none focus:border-blue-500 resize-none"
                placeholder="请详细描述指令要求，至少30字..."
                value={requirement} onChange={e => setRequirement(e.target.value)} />
              <div className="text-[10px] text-slate-400 text-right">{requirement.length}/500</div>
            </div>
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700">附件</label>
              <div className="border-2 border-dashed border-slate-200 rounded-lg p-6 flex flex-col items-center text-slate-400 hover:border-blue-400 hover:bg-blue-50/30 cursor-pointer transition-all">
                <Upload className="w-6 h-6 mb-1.5" />
                <span className="text-xs">点击或拖拽文件上传</span>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <Btn variant="secondary" onClick={() => navigate(-1)}>取消</Btn>
              <Btn variant="primary" onClick={() => {
                if (requirement.length < 30) { alert('具体要求至少输入30字'); return; }
                const id = 'DIR' + Math.floor(Math.random() * 100000);
                navigate(`/directive/${id}`, { replace: true });
              }}>确认下发</Btn>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Existing directive detail
  const logs = [
    { time: '2026-02-28 10:00', action: '下发指令', user: '系统管理员', desc: '指令已下发至医保科' },
    { time: '2026-02-28 10:30', action: '指令受理', user: '医保科-张科长', desc: '已受理，正在进行数据核查' },
    { time: '2026-02-28 14:00', action: '提交进展', user: '医保科-张科长', desc: '已完成初步核查，发现3处异常，正在约谈机构' },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-[1600px] mx-auto p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-black text-slate-900">指令单：{directiveId}</h1>
            <Badge type={status === 'processing' ? 'info' : 'success'}>{status === 'processing' ? '处理中' : '已关闭'}</Badge>
          </div>
          <button onClick={() => navigate(-1)} className="flex items-center gap-1 text-xs text-slate-500 hover:text-blue-600 px-3 py-1.5 rounded-lg border border-slate-200 bg-white">
            <ChevronLeft className="w-3.5 h-3.5" /> 返回
          </button>
        </div>

        <div className="grid grid-cols-3 gap-6">
          <div className="col-span-2 space-y-6">
            <div className="dashboard-card p-5">
              <h3 className="text-xs font-bold text-slate-700 mb-4">指令内容</h3>
              <div className="grid grid-cols-3 gap-4 mb-4">
                {[{ l: '对象', v: '控江医院' }, { l: '牵头部门', v: '医保科' }, { l: '截止时间', v: '2026-03-07' }].map(item => (
                  <div key={item.l}>
                    <div className="text-[10px] text-slate-400">{item.l}</div>
                    <div className="text-xs font-bold text-slate-800 mt-0.5">{item.v}</div>
                  </div>
                ))}
              </div>
              <div className="p-4 bg-slate-50 rounded-lg">
                <div className="text-[10px] font-bold text-slate-400 mb-1">具体要求</div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  针对控江医院近期医疗费用环比上涨 16.8% 的异常情况，请医保科牵头进行专项核查。核查重点包括：门诊大病处方合规性、高额耗材使用情况以及是否存在分解住院等行为。请于 7 个工作日内提交核查报告及整改建议。
                </p>
              </div>
            </div>

            <div className="dashboard-card p-5">
              <h3 className="text-xs font-bold text-slate-700 mb-4">处置进度</h3>
              <div className="space-y-5 relative before:absolute before:left-[10px] before:top-2 before:bottom-2 before:w-[2px] before:bg-slate-200">
                {logs.map((log, idx) => (
                  <div key={idx} className="pl-8 relative">
                    <div className="absolute left-0 top-1 w-[22px] h-[22px] rounded-full bg-white border-2 border-blue-500 flex items-center justify-center">
                      <div className="w-2 h-2 rounded-full bg-blue-500" />
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-800">{log.action}</span>
                      <span className="text-[10px] text-slate-400">{log.time}</span>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-0.5">操作人：{log.user}</div>
                    <div className="text-xs text-slate-700 mt-1.5 p-3 bg-slate-50 rounded-lg">{log.desc}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-6">
            <div className="dashboard-card p-5">
              <h3 className="text-xs font-bold text-slate-700 mb-3">结果指标变化</h3>
              <div className="space-y-3">
                {[
                  { l: '费用偏差', from: '+16.8%', to: '+12.4%', trend: 'down' },
                  { l: '随访完成率', from: '89.4%', to: '91.2%', trend: 'up' },
                  { l: '逾期工单', from: '14', to: '8', trend: 'down' },
                ].map(m => (
                  <div key={m.l} className="p-3 bg-slate-50 rounded-lg">
                    <div className="text-[10px] text-slate-400">{m.l}</div>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-xs text-slate-500">{m.from}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-300" />
                      <span className={cn("text-sm font-black", m.trend === 'up' ? "text-emerald-600" : "text-red-600")}>{m.to}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="dashboard-card p-5">
              <h3 className="text-xs font-bold text-slate-700 mb-3">关联系统同步</h3>
              <div className="space-y-2">
                {[{ l: '已同步到居民端', v: true }, { l: '已同步到家医端', v: true }].map(s => (
                  <div key={s.l} className="flex items-center justify-between text-xs">
                    <span className="text-slate-500">{s.l}</span>
                    <Badge type="success">是</Badge>
                  </div>
                ))}
                <div className="text-[9px] text-slate-400 italic mt-2">
                  * 指令下发后，相关任务已自动推送至对应的家医团队工作台及居民健康档案。
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Btn variant="primary" className="w-full" onClick={() => setStatus('closed')}>关闭指令</Btn>
              <Btn variant="secondary" className="w-full">申请复核</Btn>
              <Btn variant="secondary" className="w-full">提交进展</Btn>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// 治理周报
// ═══════════════════════════════════════════════════════════════════════════

export function WeeklyReport() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-slate-50 py-6">
      <div className="max-w-[1000px] mx-auto bg-white rounded-xl shadow-lg p-8 space-y-8">
        <div className="flex items-center justify-between border-b border-slate-200 pb-6">
          <div>
            <h1 className="text-2xl font-black text-slate-900">治理周报</h1>
            <p className="text-xs text-slate-500 mt-1">统计周期：2026-02-22 至 2026-02-28</p>
          </div>
          <div className="flex gap-2">
            <Btn variant="secondary" onClick={() => { alert('PDF已生成'); }}>
              <FileDown className="w-3.5 h-3.5 mr-1" /> 导出PDF
            </Btn>
            <Btn variant="primary">
              <Send className="w-3.5 h-3.5 mr-1" /> 发送领导阅示
            </Btn>
          </div>
        </div>

        {/* KPI */}
        <section className="space-y-4">
          <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-blue-600" /> 核心指标摘要
          </h2>
          <div className="grid grid-cols-5 gap-3">
            {OVERVIEW_METRICS.slice(0, 5).map((m, i) => (
              <div key={i} className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                <div className="text-[10px] text-slate-500 font-bold">{m.label}</div>
                <div className="text-lg font-black text-slate-900 mt-1">{m.value}{m.unit}</div>
                <div className={cn("text-[10px] font-bold mt-0.5", m.isUp ? "text-red-500" : "text-emerald-500")}>
                  {m.isUp ? '↑' : '↓'} {m.trend}%
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Conclusions */}
        <section className="space-y-4">
          <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" /> 五维度治理结论
          </h2>
          <div className="grid grid-cols-2 gap-6">
            {[
              { title: '人群维度', points: ['R3高风险人群规模趋于稳定', '健康保障指数平均分提升0.8分', '糖尿病人群管理依从性显著提高'] },
              { title: '费用维度', points: ['全区医疗总费用环比下降1.2%', '个人自付占比控制在15%以内', '高额费用预警响应速度提升20%'] },
              { title: '服务维度', points: ['基层就诊占比达66.4%，超目标值', '随访按期完成率保持在93%以上', '家医签约服务满意度持续向好'] },
              { title: '事件维度', points: ['本周共处置预警事件26条', '重大质量安全事件零发生', '指令闭环率达到94.2%'] },
            ].map(dim => (
              <div key={dim.title}>
                <h3 className="text-xs font-bold text-slate-800 mb-2">{dim.title}</h3>
                <ul className="space-y-1">
                  {dim.points.map((p, i) => (
                    <li key={i} className="text-[11px] text-slate-600 flex items-start gap-2">
                      <span className="mt-1.5 w-1 h-1 rounded-full bg-blue-500 shrink-0" />{p}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* Directives */}
        <section className="space-y-4">
          <h2 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-500" /> 本周重点指令与完成情况
          </h2>
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left border-b border-slate-200 text-slate-400">
                <th className="pb-2 text-[10px] font-bold">指令内容</th>
                <th className="pb-2 text-[10px] font-bold">对象</th>
                <th className="pb-2 text-[10px] font-bold">状态</th>
                <th className="pb-2 text-[10px] font-bold">效果</th>
              </tr>
            </thead>
            <tbody>
              {[
                { t: '费用异常核查', obj: '控江医院', s: '已关闭', e: '费用偏差-4.2%' },
                { t: '随访整改指令', obj: '五角场中心', s: '处理中', e: '完成率+2.1%' },
                { t: '高额自付专项', obj: '全区', s: '已关闭', e: '覆盖124人' },
              ].map((item, idx) => (
                <tr key={idx} className="border-b border-slate-50">
                  <td className="py-2.5 font-bold text-slate-800">{item.t}</td>
                  <td className="py-2.5 text-slate-600">{item.obj}</td>
                  <td className="py-2.5"><Badge type={item.s === '已关闭' ? 'success' : 'info'}>{item.s}</Badge></td>
                  <td className="py-2.5 text-emerald-600 font-bold">{item.e}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Suggestions */}
        <section className="p-6 bg-blue-50 rounded-xl border border-blue-100">
          <h2 className="text-sm font-black text-blue-700 mb-3">下周行动建议</h2>
          <ul className="list-disc list-inside space-y-1.5 text-xs text-slate-700">
            <li>持续关注控江医院费用波动，建议启动第二轮结构复核。</li>
            <li>针对大桥街道建档覆盖下降问题，建议下派专项督导组。</li>
            <li>利用"运营触达"功能，针对 R2 人群开展春季慢病管理专项推送。</li>
          </ul>
        </section>

        <div className="flex justify-center pt-4">
          <Btn variant="secondary" onClick={() => navigate('/')}>返回驾驶舱</Btn>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// 导出弹窗
// ═══════════════════════════════════════════════════════════════════════════

export function ExportModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-[100]">
      <div className="bg-white rounded-xl w-full max-w-[480px] shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-black text-slate-900">导出报表</h2>
          <button onClick={onClose}><X className="w-5 h-5 text-slate-400" /></button>
        </div>
        <div className="p-6 space-y-5">
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700">导出范围</label>
            <div className="flex gap-4">
              <label className="flex items-center gap-2 text-xs cursor-pointer"><input type="radio" name="range" defaultChecked />当前筛选</label>
              <label className="flex items-center gap-2 text-xs cursor-pointer"><input type="radio" name="range" />全区</label>
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700">导出内容</label>
            <div className="grid grid-cols-2 gap-2">
              {['核心指标', '当前维度图表', '待办列表', '指令处置记录'].map(item => (
                <label key={item} className="flex items-center gap-2 text-xs cursor-pointer"><input type="checkbox" defaultChecked />{item}</label>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700">导出格式</label>
            <div className="flex gap-3">
              <button className="flex-1 border border-slate-200 rounded-lg p-3 flex items-center justify-center gap-2 hover:border-blue-400 hover:bg-blue-50 transition-all">
                <FileText className="w-4 h-4 text-red-500" /><span className="text-xs font-bold">PDF</span>
              </button>
              <button className="flex-1 border border-slate-200 rounded-lg p-3 flex items-center justify-center gap-2 hover:border-blue-400 hover:bg-blue-50 transition-all">
                <FileText className="w-4 h-4 text-emerald-500" /><span className="text-xs font-bold">Excel</span>
              </button>
            </div>
          </div>
        </div>
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end gap-3">
          <Btn variant="secondary" onClick={onClose}>取消</Btn>
          <Btn variant="primary" onClick={() => { alert('报表已生成'); onClose(); }}>确认导出</Btn>
        </div>
      </div>
    </div>
  );
}
