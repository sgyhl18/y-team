// frontend/admin/pages/PaymentLedgerPage.tsx
import React from 'react';
import {
  DollarSign, Settings, RefreshCw, Save, TrendingUp, Users, Calculator,
  AlertCircle, Plus, ChevronDown, ChevronUp, Zap, Target, X, Check,
  BarChart2, FileText,
} from 'lucide-react';
import { getPaymentForecast, savePaymentParams, PaymentForecast, PaymentParams } from '../api';
import { EmptyView } from '../../shared/StateViews';

// ─── Types ───────────────────────────────────────────────────────────────────

interface CapitationRule {
  id: number; year: number; regionKey: string; regionName: string;
  baseCapitationFee: number; publicHealthFee: number; prepayRatio: number;
  opdReimburseRate: number; specialReimburseRate: number;
  performanceWeights: { followup: number; homeVisit: number; serviceConfirm: number; workOrder: number };
  status: 'ACTIVE' | 'DRAFT' | 'ARCHIVED'; effectiveDate: string; createdAt: string;
}

interface CareGapPerf {
  gapCode: string; gapName: string; gapType: string; diseaseCategory: string;
  kpiContribution: number; instanceCount: number; closedCount: number;
}

// ─── Mock Data ────────────────────────────────────────────────────────────────

const MOCK_RULES: CapitationRule[] = [
  { id:1, year:2024, regionKey:'YP', regionName:'杨浦区', baseCapitationFee:1050, publicHealthFee:70, prepayRatio:0.9, opdReimburseRate:0.65, specialReimburseRate:0.55, performanceWeights:{followup:40,homeVisit:25,serviceConfirm:15,workOrder:20}, status:'ARCHIVED', effectiveDate:'2024-01-01', createdAt:'2023-11-20' },
  { id:2, year:2025, regionKey:'YP', regionName:'杨浦区', baseCapitationFee:1120, publicHealthFee:75, prepayRatio:0.9, opdReimburseRate:0.68, specialReimburseRate:0.58, performanceWeights:{followup:38,homeVisit:25,serviceConfirm:17,workOrder:20}, status:'ARCHIVED', effectiveDate:'2025-01-01', createdAt:'2024-11-15' },
  { id:3, year:2026, regionKey:'YP', regionName:'杨浦区', baseCapitationFee:1200, publicHealthFee:80, prepayRatio:0.9, opdReimburseRate:0.70, specialReimburseRate:0.60, performanceWeights:{followup:35,homeVisit:25,serviceConfirm:20,workOrder:20}, status:'ACTIVE',   effectiveDate:'2026-01-01', createdAt:'2025-11-10' },
];

const MOCK_CAREGAP_PERF: CareGapPerf[] = [
  { gapCode:'HTN_BP_CTRL',          gapName:'血压达标管理',           gapType:'OUTCOME',   diseaseCategory:'HTN',   kpiContribution:1.5, instanceCount:2,  closedCount:1 },
  { gapCode:'HTN_BP_MEAS_Q3',       gapName:'季度血压测量',           gapType:'PROCESS',   diseaseCategory:'HTN',   kpiContribution:1.0, instanceCount:1,  closedCount:1 },
  { gapCode:'HTN_MED_ADHERENCE',    gapName:'降压药依从性评估',       gapType:'PROCESS',   diseaseCategory:'HTN',   kpiContribution:0.8, instanceCount:1,  closedCount:0 },
  { gapCode:'HTN_RENAL_MONITOR',    gapName:'肾功能监测',             gapType:'SCREENING', diseaseCategory:'HTN',   kpiContribution:0.8, instanceCount:1,  closedCount:0 },
  { gapCode:'HTN_CV_RISK_ANNUAL',   gapName:'年度心血管风险评估',     gapType:'SCREENING', diseaseCategory:'HTN',   kpiContribution:1.0, instanceCount:1,  closedCount:1 },
  { gapCode:'HTN_ECG_ANNUAL',       gapName:'年度心电图检查',         gapType:'SCREENING', diseaseCategory:'HTN',   kpiContribution:0.8, instanceCount:1,  closedCount:1 },
  { gapCode:'HTN_LIFESTYLE_Q6',     gapName:'半年生活方式干预',       gapType:'PROCESS',   diseaseCategory:'HTN',   kpiContribution:0.6, instanceCount:0,  closedCount:0 },
  { gapCode:'HTN_URINE_Q6',         gapName:'半年尿蛋白检测',         gapType:'SCREENING', diseaseCategory:'HTN',   kpiContribution:0.8, instanceCount:1,  closedCount:0 },
  { gapCode:'DM_HBA1C_CTRL',        gapName:'糖化血红蛋白达标',       gapType:'OUTCOME',   diseaseCategory:'DM',    kpiContribution:1.5, instanceCount:1,  closedCount:0 },
  { gapCode:'DM_HBA1C_Q3',          gapName:'季度糖化血红蛋白检测',   gapType:'PROCESS',   diseaseCategory:'DM',    kpiContribution:1.2, instanceCount:1,  closedCount:0 },
  { gapCode:'DM_LIPID_ANNUAL',      gapName:'年度血脂检测',           gapType:'SCREENING', diseaseCategory:'DM',    kpiContribution:1.0, instanceCount:1,  closedCount:1 },
  { gapCode:'DM_BLOOD_GLUCOSE_SELF',gapName:'自我血糖监测指导',       gapType:'PROCESS',   diseaseCategory:'DM',    kpiContribution:0.8, instanceCount:1,  closedCount:0 },
  { gapCode:'DM_FOOT_EXAM_ANNUAL',  gapName:'年度足部检查',           gapType:'SCREENING', diseaseCategory:'DM',    kpiContribution:1.0, instanceCount:1,  closedCount:0 },
  { gapCode:'DM_FUNDUS_ANNUAL',     gapName:'年度眼底检查',           gapType:'SCREENING', diseaseCategory:'DM',    kpiContribution:1.0, instanceCount:0,  closedCount:0 },
  { gapCode:'DM_MED_ADHERENCE',     gapName:'降糖药依从性评估',       gapType:'PROCESS',   diseaseCategory:'DM',    kpiContribution:0.8, instanceCount:0,  closedCount:0 },
  { gapCode:'DM_WEIGHT_MONITOR',    gapName:'体重与BMI管理',          gapType:'PROCESS',   diseaseCategory:'DM',    kpiContribution:0.5, instanceCount:1,  closedCount:0 },
  { gapCode:'COMBO_FOLLOW_Q3',      gapName:'季度综合随访（HTN+DM）', gapType:'PROCESS',   diseaseCategory:'COMBO', kpiContribution:2.0, instanceCount:1,  closedCount:0 },
  { gapCode:'COMBO_ANNUAL_REVIEW',  gapName:'年度综合评估（HTN+DM）', gapType:'PROCESS',   diseaseCategory:'COMBO', kpiContribution:2.5, instanceCount:1,  closedCount:0 },
  { gapCode:'COMBO_RISK_STRATIFY_Q6',gapName:'半年风险分层更新',      gapType:'PROCESS',   diseaseCategory:'COMBO', kpiContribution:1.2, instanceCount:0,  closedCount:0 },
  { gapCode:'COMBO_BP_HBA1C_DUAL',  gapName:'血压+糖化双达标管理',   gapType:'OUTCOME',   diseaseCategory:'COMBO', kpiContribution:3.0, instanceCount:0,  closedCount:0 },
];

const SVC_MOCK = { followupRate:72.0, visitRate:83.7, confirmRate:84.0, workorderRate:91.0 };

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmt(n: number, digits = 0) {
  return n.toLocaleString('zh-CN', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

function StatusBadge({ status }: { status: CapitationRule['status'] }) {
  const m = { ACTIVE:{ bg:'bg-green-100', text:'text-green-700', label:'生效中' }, DRAFT:{ bg:'bg-yellow-100', text:'text-yellow-700', label:'草稿' }, ARCHIVED:{ bg:'bg-gray-100', text:'text-gray-500', label:'已归档' } };
  const s = m[status];
  return <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${s.bg} ${s.text}`}>{s.label}</span>;
}

// ─── Rule Drawer ──────────────────────────────────────────────────────────────

function RuleDrawer({ rule, onClose, onSave }: { rule: Partial<CapitationRule> | null; onClose: () => void; onSave: (r: CapitationRule) => void }) {
  const [form, setForm] = React.useState<Partial<CapitationRule>>(rule ?? { year: 2027, regionKey:'YP', regionName:'杨浦区', baseCapitationFee:1250, publicHealthFee:85, prepayRatio:0.9, opdReimburseRate:0.70, specialReimburseRate:0.60, performanceWeights:{followup:35,homeVisit:25,serviceConfirm:20,workOrder:20}, status:'DRAFT' });
  const w = form.performanceWeights ?? { followup:35, homeVisit:25, serviceConfirm:20, workOrder:20 };
  const wTotal = w.followup + w.homeVisit + w.serviceConfirm + w.workOrder;

  const set = (k: keyof CapitationRule, v: unknown) => setForm(f => ({ ...f, [k]: v }));
  const setW = (k: keyof typeof w, v: number) => setForm(f => ({ ...f, performanceWeights: { ...w, [k]: v } }));

  return (
    <>
      <div className="fixed inset-0 bg-black/20 z-40" onClick={onClose} />
      <div className="fixed right-0 top-0 bottom-0 w-[480px] bg-white shadow-2xl z-50 flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h3 className="font-bold text-gray-900">{rule?.id ? '编辑规则' : '新建年度规则'}</h3>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-lg"><X className="w-5 h-5 text-gray-500" /></button>
        </div>
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-gray-500 mb-1 block">年份</label>
              <select value={form.year} onChange={e => set('year', Number(e.target.value))} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300">
                {[2024,2025,2026,2027,2028].map(y => <option key={y} value={y}>{y}年</option>)}
              </select>
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">区域</label>
              <select value={form.regionKey} onChange={e => set('regionKey', e.target.value)} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300">
                <option value="YP">杨浦区</option>
                <option value="HK">虹口区</option>
                <option value="BS">宝山区</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-gray-500 mb-1 block">基础人头费（¥/人/年）</label>
              <input type="number" value={form.baseCapitationFee} onChange={e => set('baseCapitationFee', Number(e.target.value))} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300" />
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">公卫补助（¥/人/年）</label>
              <input type="number" value={form.publicHealthFee} onChange={e => set('publicHealthFee', Number(e.target.value))} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-gray-500 mb-1 block">门诊报销率（%）</label>
              <input type="number" step="1" min="0" max="100" value={Math.round((form.opdReimburseRate ?? 0.7) * 100)} onChange={e => set('opdReimburseRate', Number(e.target.value) / 100)} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300" />
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">特病报销率（%）</label>
              <input type="number" step="1" min="0" max="100" value={Math.round((form.specialReimburseRate ?? 0.6) * 100)} onChange={e => set('specialReimburseRate', Number(e.target.value) / 100)} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300" />
            </div>
          </div>
          <div>
            <label className="text-xs text-gray-500 mb-1 block">预付比例：{Math.round((form.prepayRatio ?? 0.9) * 100)}%</label>
            <input type="range" min="70" max="95" step="5" value={Math.round((form.prepayRatio ?? 0.9) * 100)} onChange={e => set('prepayRatio', Number(e.target.value) / 100)} className="w-full" />
            <div className="flex justify-between text-xs text-gray-400 mt-0.5"><span>70%</span><span>95%</span></div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs text-gray-500">绩效权重分配</label>
              <span className={`text-xs font-medium ${wTotal === 100 ? 'text-green-600' : 'text-red-600'}`}>合计：{wTotal}%{wTotal !== 100 ? ' ≠ 100%' : ' ✓'}</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {([['followup','随访完成率'],['homeVisit','上门履约率'],['serviceConfirm','服务确认率'],['workOrder','工单完成率']] as const).map(([k, label]) => (
                <div key={k}>
                  <label className="text-xs text-gray-500 mb-1 block">{label} (%)</label>
                  <input type="number" min="0" max="100" value={w[k]} onChange={e => setW(k, Number(e.target.value))} className={`w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 ${wTotal === 100 ? 'border-gray-300 focus:ring-blue-300' : 'border-red-300 focus:ring-red-300'}`} />
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs text-gray-500 mb-1 block">状态</label>
            <select value={form.status} onChange={e => set('status', e.target.value as CapitationRule['status'])} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300">
              <option value="DRAFT">草稿</option>
              <option value="ACTIVE">生效中</option>
              <option value="ARCHIVED">已归档</option>
            </select>
          </div>
        </div>
        <div className="p-4 border-t border-gray-100">
          <button disabled={wTotal !== 100} onClick={() => onSave({ ...form, id: rule?.id ?? Date.now(), effectiveDate: `${form.year}-01-01`, createdAt: new Date().toISOString().slice(0,10) } as CapitationRule)}
            className={`w-full py-2.5 rounded-lg text-sm font-medium flex items-center justify-center gap-2 ${wTotal === 100 ? 'bg-blue-600 text-white hover:bg-blue-700' : 'bg-gray-200 text-gray-400 cursor-not-allowed'}`}>
            <Save className="w-4 h-4" /> 保存规则
          </button>
        </div>
      </div>
    </>
  );
}

// ─── Tab1: 资金概览 ───────────────────────────────────────────────────────────

function Tab1Overview({ forecast, onRefresh }: { forecast: PaymentForecast; onRefresh: () => void }) {
  const [editingParams, setEditingParams] = React.useState(false);
  const [paramForm, setParamForm] = React.useState({ ...forecast.params });
  const [saving, setSaving] = React.useState(false);

  const months = ['1月','2月','3月','4月','5月','6月','7月','8月','9月','10月','11月','12月'];

  const handleSave = async () => {
    setSaving(true);
    await savePaymentParams(paramForm).catch(() => {});
    setSaving(false);
    setEditingParams(false);
  };

  const kb = forecast.kpiBreakdown;
  const kpiRows = [
    { label:'随访完成率', rate: kb.followupRate,  weight: kb.followupWeight,  score: kb.followupRate * kb.followupWeight },
    { label:'上门履约率', rate: kb.visitRate,     weight: kb.visitWeight,     score: kb.visitRate * kb.visitWeight },
    { label:'服务确认率', rate: kb.confirmRate,   weight: kb.confirmWeight,   score: kb.confirmRate * kb.confirmWeight },
    { label:'工单完成率', rate: kb.workorderRate, weight: kb.workorderWeight, score: kb.workorderRate * kb.workorderWeight },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div><h2 className="text-lg font-bold text-gray-800">{forecast.year} 年度资金概览</h2><p className="text-xs text-gray-400">参保人数：{fmt(forecast.enrolledCount)} 人</p></div>
        <div className="flex gap-2">
          <button onClick={() => setEditingParams(true)} className="flex items-center gap-1.5 px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-600 hover:bg-gray-50"><Settings className="w-4 h-4" /> 调整参数</button>
          <button onClick={onRefresh} className="flex items-center gap-1.5 px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-600 hover:bg-gray-50"><RefreshCw className="w-4 h-4" /> 刷新</button>
        </div>
      </div>

      {/* Fund Pool Cards */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label:'年度人头费资金池', val: forecast.totalFundPool,    icon: DollarSign,  color:'text-blue-600',   sub:'人头费 + 公卫补助' },
          { label:'90% 预付池',       val: forecast.prepayPool,       icon: TrendingUp,  color:'text-green-600',  sub:'按月等额预付' },
          { label:'10% 绩效池',       val: forecast.performancePool,  icon: Target,      color:'text-purple-600', sub:'年底绩效结算' },
          { label:'公卫补助池',       val: forecast.publicHealthPool, icon: Users,       color:'text-orange-600', sub:'公卫专项补助' },
        ].map(({ label, val, icon: Icon, color, sub }) => (
          <div key={label} className="bg-white rounded-xl p-5 border border-gray-100 shadow-sm">
            <div className="flex items-center gap-2 mb-2"><Icon className={`w-4 h-4 ${color}`} /><p className="text-xs text-gray-500">{label}</p></div>
            <p className={`text-2xl font-bold ${color}`}>¥ {fmt(val)}</p>
            <p className="text-xs text-gray-400 mt-1">{sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-6">
        {/* Prepay Progress */}
        <div className="bg-white rounded-xl p-5 border border-gray-100 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">预付进度</h3>
          <div className="mb-4">
            <div className="flex justify-between text-xs text-gray-500 mb-1"><span>已预付 ¥{fmt(forecast.paidToDate)}</span><span>{forecast.prepayProgress.toFixed(1)}%</span></div>
            <div className="h-2 bg-gray-100 rounded-full"><div className="h-2 bg-blue-500 rounded-full" style={{ width: `${forecast.prepayProgress}%` }} /></div>
          </div>
          <div className="grid grid-cols-6 gap-1">
            {months.map((m, i) => {
              const idx = i + 1;
              const isPaid = idx < forecast.currentMonth;
              const isCurrent = idx === forecast.currentMonth;
              return (
                <div key={m} className={`rounded-lg p-1.5 text-center text-xs ${isPaid ? 'bg-blue-500 text-white' : isCurrent ? 'bg-blue-100 text-blue-700 border border-blue-300' : 'bg-gray-50 text-gray-400'}`}>
                  <p className="font-medium">{m}</p>
                  {isPaid && <p className="text-[10px] opacity-80">¥{Math.round(forecast.monthlyPrepay/1000)}k</p>}
                  {isCurrent && <p className="text-[10px]">当月</p>}
                </div>
              );
            })}
          </div>
        </div>

        {/* KPI Forecast */}
        <div className="bg-white rounded-xl p-5 border border-gray-100 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-700 mb-1">绩效系数预测</h3>
          <div className="flex items-end gap-2 mb-4">
            <span className="text-4xl font-black text-purple-600">{forecast.kpiScoreEstimate.toFixed(2)}</span>
            <span className="text-sm text-gray-400 mb-1">预计绩效回款 ¥{fmt(forecast.performanceForecast)}</span>
          </div>
          <div className="space-y-2">
            {kpiRows.map(r => (
              <div key={r.label} className="flex items-center gap-2 text-xs">
                <span className="w-20 text-gray-500 shrink-0">{r.label}</span>
                <div className="flex-1 h-1.5 bg-gray-100 rounded-full">
                  <div className="h-1.5 bg-purple-400 rounded-full" style={{ width: `${r.rate * 100}%` }} />
                </div>
                <span className="w-10 text-right text-gray-600">{(r.rate * 100).toFixed(0)}%</span>
                <span className="text-gray-400">x{(r.weight * 100).toFixed(0)}%</span>
                <span className="w-12 text-right font-medium text-purple-600">{r.score.toFixed(3)}</span>
              </div>
            ))}
          </div>
          <div className="mt-3 pt-3 border-t border-gray-100 flex justify-between text-xs">
            <span className="text-gray-500">可追回绩效</span>
            <span className="font-bold text-green-600">¥{fmt(forecast.recoverableAmount)}</span>
          </div>
        </div>
      </div>

      {/* Params */}
      <div className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
        <h3 className="text-xs font-semibold text-gray-500 uppercase mb-3">当年政策参数</h3>
        <div className="grid grid-cols-5 gap-4">
          {[
            { label:'基础人头费', val:`¥${forecast.params.baseCapitationFee}/人/年` },
            { label:'公卫补助', val:`¥${forecast.params.publicHealthFee}/人/年` },
            { label:'预付比例', val:`${(forecast.params.prepayRatio*100).toFixed(0)}%` },
            { label:'门诊报销率', val:`${(forecast.params.opdReimburseRate*100).toFixed(0)}%` },
            { label:'特病报销率', val:`${(forecast.params.specialReimburseRate*100).toFixed(0)}%` },
          ].map(p => (
            <div key={p.label} className="text-center p-3 bg-gray-50 rounded-xl">
              <p className="text-xs text-gray-400 mb-1">{p.label}</p>
              <p className="font-bold text-gray-800">{p.val}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Param Edit Drawer */}
      {editingParams && (
        <>
          <div className="fixed inset-0 bg-black/20 z-40" onClick={() => setEditingParams(false)} />
          <div className="fixed right-0 top-0 bottom-0 w-96 bg-white shadow-2xl z-50 flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h3 className="font-bold text-gray-900">调整年度参数</h3>
              <button onClick={() => setEditingParams(false)} className="p-1 hover:bg-gray-100 rounded-lg"><X className="w-5 h-5 text-gray-500" /></button>
            </div>
            <div className="flex-1 p-6 space-y-4">
              {([['基础人头费(¥/人)','baseCapitationFee'],['公卫补助(¥/人)','publicHealthFee']] as [string, keyof PaymentParams][]).map(([label, key]) => (
                <div key={key}>
                  <label className="text-xs text-gray-500 mb-1 block">{label}</label>
                  <input type="number" value={paramForm[key] as number} onChange={e => setParamForm(f => ({...f,[key]:Number(e.target.value)}))} className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300" />
                </div>
              ))}
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-700 flex gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                修改参数将影响当年度所有资金测算，请谨慎操作。
              </div>
            </div>
            <div className="p-4 border-t border-gray-100">
              <button onClick={handleSave} disabled={saving} className="w-full bg-blue-600 text-white py-2.5 rounded-lg text-sm font-medium flex items-center justify-center gap-2 hover:bg-blue-700">
                {saving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {saving ? '保存中…' : '确认保存'}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ─── Tab2: 年度规则录入 ───────────────────────────────────────────────────────

function Tab2Rules() {
  return (
    <EmptyView text="年度规则列表后端尚未提供" />
  );
}

// ─── Tab3: 绩效系数配置 ───────────────────────────────────────────────────────

function Tab3Performance() {
  return (
    <EmptyView text="绩效系数配置后端尚未提供" />
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

const PaymentLedgerPage: React.FC = () => {
  const [activeTab, setActiveTab] = React.useState<'overview' | 'rules' | 'performance'>('overview');
  const [forecast, setForecast] = React.useState<PaymentForecast | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    getPaymentForecast()
      .then(setForecast)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const tabs = [
    { key: 'overview'     as const, label: '资金概览',   icon: DollarSign },
    { key: 'rules'        as const, label: '年度规则录入', icon: FileText },
    { key: 'performance'  as const, label: '绩效系数配置', icon: Target },
  ];

  if (loading) {
    return (
      <div className="p-8 space-y-4 max-w-6xl mx-auto">
        {[1,2,3].map(i => <div key={i} className="h-32 bg-gray-100 rounded-xl animate-pulse" />)}
      </div>
    );
  }

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">人头费台账</h1>
        <p className="text-sm text-gray-500 mt-1">管理年度人头费规则、资金测算与绩效系数联动配置</p>
      </div>

      {/* Tab Bar */}
      <div className="flex gap-1 bg-gray-100 rounded-xl p-1">
        {tabs.map(({ key, label, icon: Icon }) => (
          <button key={key} onClick={() => setActiveTab(key)}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-colors ${
              activeTab === key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}>
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && forecast && (
        <Tab1Overview forecast={forecast} onRefresh={() => getPaymentForecast().then(setForecast)} />
      )}
      {activeTab === 'rules' && <Tab2Rules />}
      {activeTab === 'performance' && <Tab3Performance />}
    </div>
  );
};

export default PaymentLedgerPage;
