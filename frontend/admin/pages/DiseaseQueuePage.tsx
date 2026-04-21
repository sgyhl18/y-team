import React, { useEffect, useState, useMemo } from 'react';
import { ChevronDown, ChevronRight, Database, Cloud, Pencil, Save, X, Gift, Tag } from 'lucide-react';
import {
  getDiseaseRulebooks,
  getRewardStrategies,
  DiseaseRulebook,
  MilestoneTemplate,
  DiseaseQueueRule,
  IdentificationCondition,
  EvidenceRule,
  RewardStrategy,
  updateDiseaseQueueRule,
  saveMilestoneTemplate,
  saveEvidenceRule,
} from '../api';

// ─── Color map per disease ─────────────────────────────────────────────────────

const DISEASE_COLORS: Record<string, { bg: string; text: string; border: string; barBg: string; barFill: string; tab: string; tabActive: string }> = {
  red:     { bg: 'bg-red-50',     text: 'text-red-700',     border: 'border-red-200',     barBg: 'bg-red-100',     barFill: 'bg-red-500',     tab: 'text-red-600',     tabActive: 'bg-red-600 text-white' },
  orange:  { bg: 'bg-orange-50',  text: 'text-orange-700',  border: 'border-orange-200',  barBg: 'bg-orange-100',  barFill: 'bg-orange-500',  tab: 'text-orange-600',  tabActive: 'bg-orange-600 text-white' },
  rose:    { bg: 'bg-rose-50',    text: 'text-rose-700',    border: 'border-rose-200',    barBg: 'bg-rose-100',    barFill: 'bg-rose-500',    tab: 'text-rose-600',    tabActive: 'bg-rose-600 text-white' },
  blue:    { bg: 'bg-blue-50',    text: 'text-blue-700',    border: 'border-blue-200',    barBg: 'bg-blue-100',    barFill: 'bg-blue-500',    tab: 'text-blue-600',    tabActive: 'bg-blue-600 text-white' },
  purple:  { bg: 'bg-purple-50',  text: 'text-purple-700',  border: 'border-purple-200',  barBg: 'bg-purple-100',  barFill: 'bg-purple-500',  tab: 'text-purple-600',  tabActive: 'bg-purple-600 text-white' },
  green:   { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', barBg: 'bg-emerald-100', barFill: 'bg-emerald-500', tab: 'text-emerald-600', tabActive: 'bg-emerald-600 text-white' },
  teal:    { bg: 'bg-teal-50',    text: 'text-teal-700',    border: 'border-teal-200',    barBg: 'bg-teal-100',    barFill: 'bg-teal-500',    tab: 'text-teal-600',    tabActive: 'bg-teal-600 text-white' },
  amber:   { bg: 'bg-amber-50',   text: 'text-amber-700',   border: 'border-amber-200',   barBg: 'bg-amber-100',   barFill: 'bg-amber-500',   tab: 'text-amber-600',   tabActive: 'bg-amber-600 text-white' },
  cyan:    { bg: 'bg-cyan-50',    text: 'text-cyan-700',    border: 'border-cyan-200',    barBg: 'bg-cyan-100',    barFill: 'bg-cyan-500',    tab: 'text-cyan-600',    tabActive: 'bg-cyan-600 text-white' },
  violet:  { bg: 'bg-violet-50',  text: 'text-violet-700',  border: 'border-violet-200',  barBg: 'bg-violet-100',  barFill: 'bg-violet-500',  tab: 'text-violet-600',  tabActive: 'bg-violet-600 text-white' },
  slate:   { bg: 'bg-slate-50',   text: 'text-slate-700',   border: 'border-slate-200',   barBg: 'bg-slate-100',   barFill: 'bg-slate-500',   tab: 'text-slate-600',   tabActive: 'bg-slate-600 text-white' },
  emerald: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', barBg: 'bg-emerald-100', barFill: 'bg-emerald-500', tab: 'text-emerald-600', tabActive: 'bg-emerald-600 text-white' },
};

const shortName = (name: string) => {
  const m = name.match(/^(.{2,4})/);
  return m ? m[1] : name.slice(0, 4);
};

// ─── Condition Chip ────────────────────────────────────────────────────────────

const ConditionChip: React.FC<{ c: IdentificationCondition }> = ({ c }) => {
  const valStr = Array.isArray(c.value)
    ? c.value.join(', ')
    : c.value_set ?? String(c.value ?? '');
  const extra: string[] = [];
  if (c.min_count_12m) extra.push(`12月>=\u200B${c.min_count_12m}次`);
  if (c.within_days) extra.push(`${c.within_days}天内`);
  return (
    <div className="flex items-start gap-2 text-xs">
      <span className="shrink-0 px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded font-mono">{c.field}</span>
      <span className="shrink-0 px-1.5 py-0.5 bg-indigo-50 text-indigo-600 rounded font-semibold">{c.op}</span>
      <span className="text-gray-700 break-all">{valStr}</span>
      {extra.length > 0 && <span className="text-gray-400">{extra.join(' / ')}</span>}
    </div>
  );
}

// ─── Queue Rule Card ───────────────────────────────────────────────────────────

const QueueRuleCard: React.FC<{
  rule: DiseaseQueueRule;
  colors: typeof DISEASE_COLORS['red'];
  onSave: (ruleCode: string, targetCount: number) => void;
}> = ({ rule, colors, onSave }) => {
  const [editing, setEditing] = useState(false);
  const [editTarget, setEditTarget] = useState(rule.targetCount);
  const pct = rule.targetCount > 0 ? Math.round((rule.enrolledCount / rule.targetCount) * 100) : 0;
  const isAnyOf = !!rule.identificationRules.any_of;
  const rawConditions = rule.identificationRules.any_of ?? rule.identificationRules.all_of ?? [];
  // 兼容后端返回的 ICD 字符串数组格式(data-demo seed),归一化到 IdentificationCondition 结构。
  const conditions: IdentificationCondition[] = rawConditions.map((c: any) =>
    typeof c === 'string'
      ? { source: 'setl_diag_list_d', field: 'diag_code', op: 'contains_any' as const, value: c, label: `ICD: ${c}` }
      : c
  );
  const sources = new Set<string>();
  conditions.forEach(c => {
    if (['mdcs_fund_list_opsp_trt_d', 'setl_diag_list_d', 'setl_detl_d'].some(s => (c.source ?? '').includes(s))) {
      sources.add('INSURANCE_DB');
    } else {
      sources.add('PLATFORM_DB');
    }
  });

  const handleSave = () => {
    onSave(rule.code, editTarget);
    setEditing(false);
  };

  return (
    <div className={`rounded-xl border ${colors.border} ${colors.bg} p-4 flex-1 min-w-0`}>
      <div className="flex items-center gap-2 mb-2">
        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${rule.tier === 'QUEUE' ? 'bg-blue-100 text-blue-700' : 'bg-red-100 text-red-700'}`}>
          {rule.tier === 'QUEUE' ? '标准入队' : '高危重点'}
        </span>
        <span className="text-xs text-gray-400 font-mono">{rule.code}</span>
      </div>
      <h4 className={`text-sm font-bold ${colors.text} mb-1`}>{rule.name}</h4>
      {rule.parentAudienceTag && (
        <span className="inline-flex items-center gap-1 bg-indigo-50 text-indigo-700 text-[10px] px-2 py-0.5 rounded-full border border-indigo-200 mb-2">
          <Tag size={9} />
          {rule.parentAudienceTag}
        </span>
      )}

      {/* Logic label */}
      <div className="flex items-center gap-1.5 mb-2">
        <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${isAnyOf ? 'bg-amber-100 text-amber-700' : 'bg-sky-100 text-sky-700'}`}>
          {isAnyOf ? '满足任一' : '全部满足'}
        </span>
      </div>

      {/* Conditions */}
      <div className="space-y-1.5 mb-3">
        {conditions.map((c, i) => (
          <ConditionChip key={i} c={c} />
        ))}
      </div>

      {/* Progress with inline edit */}
      <div className="mb-2">
        <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
          {editing ? (
            <div className="flex items-center gap-1">
              <span>已入 {rule.enrolledCount} / 目标</span>
              <input
                type="number"
                value={editTarget}
                onChange={e => setEditTarget(parseInt(e.target.value) || 0)}
                className="w-16 px-1 py-0.5 border border-gray-300 rounded text-xs text-center"
                autoFocus
              />
              <button onClick={handleSave} className="p-0.5 text-green-600 hover:bg-green-50 rounded">
                <Save className="w-3.5 h-3.5" />
              </button>
              <button onClick={() => { setEditing(false); setEditTarget(rule.targetCount); }} className="p-0.5 text-gray-400 hover:bg-gray-100 rounded">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <span className="flex items-center gap-1">
              已入 {rule.enrolledCount} / 目标 {rule.targetCount}
              <button onClick={() => setEditing(true)} className="p-0.5 text-gray-400 hover:text-gray-600">
                <Pencil className="w-3 h-3" />
              </button>
            </span>
          )}
          <span className="font-bold">{pct}%</span>
        </div>
        <div className={`h-2 rounded-full ${colors.barBg}`}>
          <div className={`h-2 rounded-full ${colors.barFill} transition-all`} style={{ width: `${Math.min(pct, 100)}%` }} />
        </div>
      </div>

      {/* Source badges */}
      <div className="flex gap-1.5 mt-2">
        {sources.has('INSURANCE_DB') && (
          <span className="flex items-center gap-1 text-[10px] font-semibold bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
            <Database className="w-3 h-3" /> 医保结算库
          </span>
        )}
        {sources.has('PLATFORM_DB') && (
          <span className="flex items-center gap-1 text-[10px] font-semibold bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">
            <Cloud className="w-3 h-3" /> 平台数据库
          </span>
        )}
      </div>
    </div>
  );
}

// ─── Milestone Timeline ────────────────────────────────────────────────────────

function MilestoneTimeline({
  milestones,
  expandedMilestone,
  setExpandedMilestone,
  colors,
  stepStrategyMap,
}: {
  milestones: MilestoneTemplate[];
  expandedMilestone: string | null;
  setExpandedMilestone: (id: string | null) => void;
  colors: typeof DISEASE_COLORS['red'];
  stepStrategyMap: Map<string, RewardStrategy[]>;
}) {
  return (
    <div>
      {/* Horizontal stepper */}
      <div className="flex items-center gap-0 overflow-x-auto pb-2 mb-3">
        {milestones.map((ms, idx) => {
          const isExpanded = expandedMilestone === ms.milestoneId;
          return (
            <React.Fragment key={ms.milestoneId}>
              {idx > 0 && <div className="h-0.5 w-8 bg-gray-200 shrink-0" />}
              <button
                onClick={() => setExpandedMilestone(isExpanded ? null : ms.milestoneId)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border transition-all shrink-0 ${
                  isExpanded
                    ? `${colors.tabActive} border-transparent shadow-sm`
                    : `bg-white border-gray-200 hover:border-gray-300 text-gray-700`
                }`}
              >
                <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black ${
                  isExpanded ? 'bg-white/20 text-white' : `${colors.barBg} ${colors.text}`
                }`}>
                  {ms.milestoneId.split('_').pop()}
                </span>
                <div className="text-left">
                  <p className="text-xs font-bold leading-tight">{ms.name}</p>
                  <p className={`text-[10px] ${isExpanded ? 'text-white/70' : 'text-gray-400'}`}>
                    窗口{ms.timeWindowDays}天
                  </p>
                </div>
                {isExpanded ? <ChevronDown className="w-4 h-4 shrink-0" /> : <ChevronRight className="w-4 h-4 shrink-0" />}
              </button>
            </React.Fragment>
          );
        })}
      </div>

      {/* Expanded step list */}
      {milestones.filter(ms => ms.milestoneId === expandedMilestone).map(ms => (
        <div key={ms.milestoneId} className="bg-gray-50 rounded-xl border border-gray-100 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="px-4 py-2.5 text-left text-xs font-bold text-gray-500 bg-gray-50 w-20">步骤</th>
                <th className="px-4 py-2.5 text-left text-xs font-bold text-gray-500 bg-gray-50">任务名称</th>
                <th className="px-4 py-2.5 text-left text-xs font-bold text-gray-500 bg-gray-50 w-20">截止</th>
                <th className="px-4 py-2.5 text-left text-xs font-bold text-gray-500 bg-gray-50 w-24">证据来源</th>
                <th className="px-4 py-2.5 text-left text-xs font-bold text-gray-500 bg-gray-50">激励奖励</th>
              </tr>
            </thead>
            <tbody>
              {ms.steps.map((step, stepIdx) => {
                const evSource = step.evidenceCode.includes('DRUG') || step.evidenceCode.includes('LAB') || step.evidenceCode.includes('ECG')
                  || step.evidenceCode.includes('EYE') || step.evidenceCode.includes('LIPID') || step.evidenceCode.includes('COAG')
                  || step.evidenceCode.includes('LUNG') || step.evidenceCode.includes('CT') || step.evidenceCode.includes('MRI')
                  ? 'INSURANCE_DB' : 'PLATFORM_DB';
                const stepKey = `${ms.milestoneId}|${step.stepId}`;
                const stepStrategies = stepStrategyMap.get(stepKey) ?? [];
                return (
                  <tr key={step.stepId} className="border-b border-gray-100 hover:bg-white transition-colors">
                    <td className="px-4 py-2.5">
                      <span className="text-xs font-mono text-gray-600 bg-gray-100 px-1.5 py-0.5 rounded">第{stepIdx + 1}步</span>
                    </td>
                    <td className="px-4 py-2.5 text-gray-700 text-xs font-medium">{step.taskName}</td>
                    <td className="px-4 py-2.5">
                      <span className="text-xs font-semibold text-gray-600">{step.deadlineDays}天</span>
                    </td>
                    <td className="px-4 py-2.5">
                      <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                        evSource === 'INSURANCE_DB' ? 'bg-blue-100 text-blue-700' : 'bg-emerald-100 text-emerald-700'
                      }`}>
                        {evSource === 'INSURANCE_DB' ? <Database className="w-3 h-3" /> : <Cloud className="w-3 h-3" />}
                        {evSource === 'INSURANCE_DB' ? '医保' : '平台'}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      {stepStrategies.length > 0 ? (
                        <div className="flex flex-col gap-1">
                          {stepStrategies.map(s => (
                            <span
                              key={s.code}
                              className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full w-fit ${
                                s.populationTier === 'HIGH_RISK'
                                  ? 'bg-orange-100 text-orange-700'
                                  : 'bg-purple-100 text-purple-700'
                              }`}
                            >
                              <Gift className="w-3 h-3" />
                              {s.populationTier === 'HIGH_RISK' ? '高危：' : '标准：'}
                              {s.name}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-gray-300 text-xs">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}

// ─── Evidence Table ────────────────────────────────────────────────────────────

function EvidenceTable({ rules }: { rules: EvidenceRule[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-200">
            <th className="px-4 py-2.5 text-left text-xs font-bold text-gray-500 bg-gray-50">编码</th>
            <th className="px-4 py-2.5 text-left text-xs font-bold text-gray-500 bg-gray-50">名称</th>
            <th className="px-4 py-2.5 text-left text-xs font-bold text-gray-500 bg-gray-50">来源</th>
            <th className="px-4 py-2.5 text-left text-xs font-bold text-gray-500 bg-gray-50">数据表</th>
            <th className="px-4 py-2.5 text-left text-xs font-bold text-gray-500 bg-gray-50">匹配类型</th>
            <th className="px-4 py-2.5 text-left text-xs font-bold text-gray-500 bg-gray-50">匹配值</th>
            <th className="px-4 py-2.5 text-left text-xs font-bold text-gray-500 bg-gray-50 w-24">时间窗(天)</th>
          </tr>
        </thead>
        <tbody>
          {rules.map(ev => (
            <tr key={ev.code} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
              <td className="px-4 py-2.5">
                <span className="text-xs font-mono text-gray-600 bg-gray-100 px-1.5 py-0.5 rounded">{ev.code}</span>
              </td>
              <td className="px-4 py-2.5 text-gray-700 text-xs">{ev.name}</td>
              <td className="px-4 py-2.5">
                <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                  ev.sourceType === 'INSURANCE_DB' ? 'bg-blue-100 text-blue-700' : 'bg-emerald-100 text-emerald-700'
                }`}>
                  {ev.sourceType === 'INSURANCE_DB' ? <Database className="w-3 h-3" /> : <Cloud className="w-3 h-3" />}
                  {ev.sourceType === 'INSURANCE_DB' ? '医保结算库' : '平台数据库'}
                </span>
              </td>
              <td className="px-4 py-2.5 text-xs font-mono text-gray-500">{ev.sourceTable}</td>
              <td className="px-4 py-2.5">
                <span className="text-xs px-1.5 py-0.5 bg-violet-50 text-violet-700 rounded font-semibold">{ev.matchType}</span>
              </td>
              <td className="px-4 py-2.5 text-xs text-gray-600 max-w-[200px] truncate" title={ev.matchValue}>{ev.matchValue}</td>
              <td className="px-4 py-2.5 text-xs font-semibold text-gray-600">{ev.timeWindowDays}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Main Page ─────────────────────────────────────────────────────────────────

const DiseaseQueuePage: React.FC = () => {
  const [rulebooks, setRulebooks]   = useState<DiseaseRulebook[]>([]);
  const [strategies, setStrategies] = useState<RewardStrategy[]>([]);
  const [loading, setLoading]       = useState(true);
  const [activeTab, setActiveTab]   = useState(0);
  const [expandedMilestone, setExpandedMilestone] = useState<string | null>(null);

  // map: "milestoneId|stepId" → RewardStrategy[]
  const stepStrategyMap = useMemo(() => {
    const map = new Map<string, RewardStrategy[]>();
    strategies.forEach(s => {
      const key = `${s.milestoneId}|${s.stepId}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(s);
    });
    return map;
  }, [strategies]);

  useEffect(() => {
    getDiseaseRulebooks()
      .then(data => {
        setRulebooks(data);
        if (data.length > 0 && data[0].milestones.length > 0) {
          setExpandedMilestone(data[0].milestones[0].milestoneId);
        }
      })
      .finally(() => setLoading(false));

    getRewardStrategies()
      .catch(() => [])
      .then(setStrategies);
  }, []);

  const handleTabChange = (idx: number) => {
    setActiveTab(idx);
    const rb = rulebooks[idx];
    if (rb && rb.milestones.length > 0) {
      setExpandedMilestone(rb.milestones[0].milestoneId);
    } else {
      setExpandedMilestone(null);
    }
  };

  const handleSaveTargetCount = async (ruleCode: string, targetCount: number) => {
    await updateDiseaseQueueRule(ruleCode, { targetCount } as any);
    // Optimistically update local state
    setRulebooks(prev => prev.map(rb => ({
      ...rb,
      queueRules: rb.queueRules.map(q =>
        q.code === ruleCode ? { ...q, targetCount } : q
      ),
    })));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-40 text-sm text-gray-400">
        加载中...
      </div>
    );
  }

  if (rulebooks.length === 0) {
    return (
      <div className="p-6">
        <h1 className="text-xl font-black text-gray-900 mb-2">专病队列管理</h1>
        <div className="flex flex-col items-center justify-center py-16 text-gray-400">
          <p className="text-sm">暂无专病队列数据，请确认后端规则已配置</p>
        </div>
      </div>
    );
  }

  const current = rulebooks[activeTab];
  const colors = current ? (DISEASE_COLORS[current.color] ?? DISEASE_COLORS.blue) : DISEASE_COLORS.blue;

  return (
    <div className="p-6 space-y-6">
      {/* ── Header ── */}
      <div>
        <h1 className="text-xl font-black text-gray-900">专病队列管理</h1>
        <p className="text-sm text-gray-500 mt-0.5">7大病种人群识别规则 · 里程碑路径 · 验收证据</p>
      </div>

      {/* ── Top Summary Cards ── */}
      <div className="grid grid-cols-7 gap-3">
        {rulebooks.map((rb, idx) => {
          const c = DISEASE_COLORS[rb.color] ?? DISEASE_COLORS.blue;
          const totalEnrolled = rb.queueRules.reduce((s, q) => s + q.enrolledCount, 0);
          const totalTarget = rb.queueRules.reduce((s, q) => s + q.targetCount, 0);
          const pct = totalTarget > 0 ? Math.round((totalEnrolled / totalTarget) * 100) : 0;
          const isActive = idx === activeTab;
          return (
            <button
              key={rb.diseaseCode}
              onClick={() => handleTabChange(idx)}
              className={`rounded-xl border p-3 text-left transition-all ${
                isActive
                  ? `${c.bg} ${c.border} ring-2 ring-offset-1 ring-${rb.color === 'green' ? 'emerald' : rb.color}-400`
                  : 'bg-white border-gray-100 hover:border-gray-200'
              }`}
            >
              <p className={`text-xs font-black ${isActive ? c.text : 'text-gray-600'}`}>
                {shortName(rb.diseaseName)}
              </p>
              <p className="text-lg font-black text-gray-900 mt-1">{totalEnrolled}</p>
              <p className="text-[10px] text-gray-400">/ {totalTarget} 目标</p>
              <div className={`h-1.5 rounded-full mt-2 ${c.barBg}`}>
                <div className={`h-1.5 rounded-full ${c.barFill} transition-all`} style={{ width: `${Math.min(pct, 100)}%` }} />
              </div>
            </button>
          );
        })}
      </div>

      {/* ── Tab Bar ── */}
      <div className="flex gap-1 bg-gray-100 rounded-xl p-1">
        {rulebooks.map((rb, idx) => {
          const c = DISEASE_COLORS[rb.color] ?? DISEASE_COLORS.blue;
          const isActive = idx === activeTab;
          return (
            <button
              key={rb.diseaseCode}
              onClick={() => handleTabChange(idx)}
              className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all ${
                isActive ? c.tabActive : `text-gray-500 hover:text-gray-700 hover:bg-white`
              }`}
            >
              {rb.diseaseName.replace(/（含并发症）/, '').replace(/3级/, '')}
            </button>
          );
        })}
      </div>

      {current && (
        <>
          {/* ── Section A: Population Identification Rules ── */}
          <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
            <h2 className="text-sm font-black text-gray-700 mb-4">A. 人群识别规则</h2>
            <div className="flex gap-4">
              {current.queueRules.map(rule => (
                <QueueRuleCard key={rule.code} rule={rule} colors={colors} onSave={handleSaveTargetCount} />
              ))}
            </div>
          </div>

          {/* ── Section B: Milestone Path ── */}
          <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
            <h2 className="text-sm font-black text-gray-700 mb-4">B. 里程碑路径</h2>
            <MilestoneTimeline
              milestones={current.milestones}
              expandedMilestone={expandedMilestone}
              setExpandedMilestone={setExpandedMilestone}
              colors={colors}
              stepStrategyMap={stepStrategyMap}
            />
          </div>

          {/* ── Section C: Evidence Rules ── */}
          <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
            <h2 className="text-sm font-black text-gray-700 mb-4">C. 验收证据规则</h2>
            <EvidenceTable rules={current.evidenceRules} />
          </div>
        </>
      )}
    </div>
  );
};

export default DiseaseQueuePage;
