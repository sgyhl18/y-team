import React, { useState, useEffect } from 'react';
import { Edit2, Save, X, CheckCircle } from 'lucide-react';
import { getLtcKpiRulesConfig, getLtcKpiSamplingPolicies, LtcKpiRuleConfig, LtcKpiSamplingPolicyConfig } from '../api';

// ---- Types ----------------------------------------------------------------

interface ScoringRule {
  id: string;
  name: string;
  score: number;
  description: string;
  enabled: boolean;
}

interface AdjustmentRule {
  id: string;
  name: string;
  delta: number; // positive = bonus, negative = deduction
  description: string;
  enabled: boolean;
}

interface SamplingPolicy {
  color: 'BLUE' | 'YELLOW' | 'RED';
  rate: number;
}

// ---- Mock Data ------------------------------------------------------------

const BASE_RULES_INIT: ScoringRule[] = [
  { id: 'b1', name: '完成并签收',       score: 60, description: '服务完成且客户电子签收确认',           enabled: true },
  { id: 'b2', name: '证据全部通过',     score: 20, description: '所有必要证据（照片/GPS/签名）均上传且审核通过', enabled: true },
  { id: 'b3', name: '准时到达',         score: 10, description: '实际到达时间在预约时间±10分钟内',       enabled: true },
  { id: 'b4', name: '客户好评/质控通过', score: 10, description: '客户主动好评或质控抽检通过',           enabled: true },
];

const DEDUCTION_RULES_INIT: AdjustmentRule[] = [
  { id: 'd1', name: '迟到 10–30 分钟',   delta: -5,  description: '实际到达比预约时间晚10至30分钟',  enabled: true },
  { id: 'd2', name: '迟到 >30 分钟',     delta: -10, description: '实际到达比预约时间晚超过30分钟', enabled: true },
  { id: 'd3', name: '证据缺失',          delta: -10, description: '有必要证据未上传或被标记为无效',  enabled: true },
  { id: 'd4', name: '质控 REJECT',       delta: -30, description: '质控审核员判定服务不合格',        enabled: true },
  { id: 'd5', name: '客户投诉',          delta: -20, description: '经核实的客户有效投诉',            enabled: true },
  { id: 'd6', name: 'SOP 步骤缺失',      delta: -10, description: '必要SOP步骤未完成或标记跳过',    enabled: true },
];

const BONUS_RULES_INIT: AdjustmentRule[] = [
  { id: 'bns1', name: 'RED级服务无异常完成', delta: +5, description: 'RED风险等级客户服务全部通过，无投诉/质控问题', enabled: true },
  { id: 'bns2', name: '主动上报不良事件',    delta: +3, description: '照护师主动上报服务过程中的风险或异常事件',  enabled: true },
];

const SAMPLING_INIT: SamplingPolicy[] = [
  { color: 'BLUE',   rate: 10 },
  { color: 'YELLOW', rate: 20 },
  { color: 'RED',    rate: 30 },
];

// ---- Shared helpers -------------------------------------------------------

const DeltaBadge: React.FC<{ delta: number }> = ({ delta }) => (
  <span className={`px-2 py-0.5 rounded-full text-xs font-black ${
    delta >= 0
      ? 'bg-green-100 text-green-700'
      : 'bg-red-100 text-red-700'
  }`}>
    {delta >= 0 ? `+${delta}` : delta}
  </span>
);

const COLOR_LABEL: Record<string, string> = {
  BLUE:   'bg-blue-100 text-blue-700',
  YELLOW: 'bg-amber-100 text-amber-700',
  RED:    'bg-red-100 text-red-700',
};

const COLOR_NAME: Record<string, string> = {
  BLUE:   '蓝色（低风险）',
  YELLOW: '黄色（中风险）',
  RED:    '红色（高风险）',
};

// ---- Section 1: Base Scoring Rules ----------------------------------------

const BaseRulesSection: React.FC = () => {
  const [rules, setRules] = useState<ScoringRule[]>(BASE_RULES_INIT);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editRules, setEditRules] = useState<ScoringRule[]>([]);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    getLtcKpiRulesConfig('BASE').then(items => {
      const mapped: ScoringRule[] = items.filter(it => it.ruleType === 'BASE').map(it => ({
        id: it.id,
        name: it.name,
        score: it.score,
        description: it.description || '',
        enabled: it.enabled,
      }));
      if (mapped.length && mapped.some(r => /[\u4e00-\u9fff]/.test(r.name))) setRules(mapped);
    }).catch(() => { /* keep BASE_RULES_INIT */ }).finally(() => setLoading(false));
  }, []);

  const startEdit = () => {
    setEditRules(rules.map(r => ({ ...r })));
    setEditing(true);
    setSaved(false);
  };

  const save = () => {
    setRules(editRules);
    setEditing(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const updateField = <K extends keyof ScoringRule>(id: string, key: K, val: ScoringRule[K]) =>
    setEditRules(prev => prev.map(r => r.id === id ? { ...r, [key]: val } : r));

  const display = editing ? editRules : rules;
  const total = display.reduce((s, r) => s + (r.enabled ? r.score : 0), 0);

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-black text-gray-900">基础评分规则</h3>
          <p className="text-xs text-gray-400 mt-0.5">每次服务完成后，依据以下规则累计基础分（满分 100）</p>
        </div>
        <div className="flex items-center gap-2">
          {saved && (
            <span className="flex items-center gap-1 text-xs text-green-600 font-bold">
              <CheckCircle className="w-3.5 h-3.5" />已保存
            </span>
          )}
          {editing ? (
            <>
              <button
                onClick={() => setEditing(false)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                <X className="w-3.5 h-3.5" />取消
              </button>
              <button
                onClick={save}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                <Save className="w-3.5 h-3.5" />保存
              </button>
            </>
          ) : (
            <button
              onClick={startEdit}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
            >
              <Edit2 className="w-3.5 h-3.5" />编辑
            </button>
          )}
        </div>
      </div>

      <table className="w-full">
        <thead>
          <tr className="bg-gray-50 border-b border-gray-100">
            {['规则项目', '分值', '说明', '启用'].map(col => (
              <th key={col} className="px-5 py-3 text-left text-xs font-bold text-gray-400 uppercase tracking-wider">
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {display.map(r => (
            <tr key={r.id} className={`hover:bg-gray-50 transition-colors ${!r.enabled ? 'opacity-50' : ''}`}>
              <td className="px-5 py-3 text-sm font-bold text-gray-900">{r.name}</td>
              <td className="px-5 py-3">
                {editing ? (
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={editRules.find(x => x.id === r.id)?.score ?? r.score}
                    onChange={e => updateField(r.id, 'score', Number(e.target.value))}
                    className="w-16 border border-gray-200 rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-xs font-black bg-green-100 text-green-700">+{r.score}</span>
                )}
              </td>
              <td className="px-5 py-3 text-sm text-gray-500">{r.description}</td>
              <td className="px-5 py-3">
                {editing ? (
                  <button
                    onClick={() => updateField(r.id, 'enabled', !editRules.find(x => x.id === r.id)?.enabled)}
                    className={`w-10 h-5 rounded-full transition-colors ${
                      editRules.find(x => x.id === r.id)?.enabled ? 'bg-blue-600' : 'bg-gray-200'
                    } flex items-center`}
                  >
                    <div className={`w-4 h-4 bg-white rounded-full shadow transition-transform ${
                      editRules.find(x => x.id === r.id)?.enabled ? 'translate-x-5' : 'translate-x-0.5'
                    }`} />
                  </button>
                ) : (
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${r.enabled ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-400'}`}>
                    {r.enabled ? '启用' : '禁用'}
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="px-5 py-3 bg-gray-50 border-t border-gray-100 flex justify-end">
        <span className="text-xs text-gray-500">
          当前启用规则满分合计：<span className="font-black text-gray-900">{total} 分</span>
        </span>
      </div>
    </div>
  );
};

// ---- Section 2: Deduction / Bonus Rules -----------------------------------

interface AdjTableProps {
  title: string;
  subtitle: string;
  rows: AdjustmentRule[];
  editing: boolean;
  onToggle: (id: string) => void;
  onChangeDelta: (id: string, val: number) => void;
}

const AdjTable: React.FC<AdjTableProps> = ({ title, subtitle, rows, editing, onToggle, onChangeDelta }) => (
  <div>
    <p className="text-xs font-bold text-gray-600 mb-2">{title} <span className="text-gray-400 font-normal ml-1">{subtitle}</span></p>
    <table className="w-full">
      <thead>
        <tr className="bg-gray-50">
          {['规则项目', '分值', '说明', '启用'].map(col => (
            <th key={col} className="px-4 py-2 text-left text-[10px] font-bold text-gray-400 uppercase tracking-wider">
              {col}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-gray-50">
        {rows.map(r => (
          <tr key={r.id} className={`hover:bg-gray-50 transition-colors ${!r.enabled ? 'opacity-50' : ''}`}>
            <td className="px-4 py-2.5 text-sm font-medium text-gray-800">{r.name}</td>
            <td className="px-4 py-2.5">
              {editing ? (
                <input
                  type="number"
                  value={r.delta}
                  onChange={e => onChangeDelta(r.id, Number(e.target.value))}
                  className="w-16 border border-gray-200 rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-blue-400"
                />
              ) : (
                <DeltaBadge delta={r.delta} />
              )}
            </td>
            <td className="px-4 py-2.5 text-xs text-gray-500">{r.description}</td>
            <td className="px-4 py-2.5">
              <button
                onClick={() => onToggle(r.id)}
                disabled={!editing}
                className={`w-9 h-4 rounded-full transition-colors ${r.enabled ? 'bg-blue-600' : 'bg-gray-200'} flex items-center ${editing ? 'cursor-pointer' : 'cursor-default'}`}
              >
                <div className={`w-3.5 h-3.5 bg-white rounded-full shadow transition-transform ${r.enabled ? 'translate-x-[20px]' : 'translate-x-px'}`} />
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const DeductionBonusSection: React.FC = () => {
  const [deductions, setDeductions] = useState<AdjustmentRule[]>(DEDUCTION_RULES_INIT);
  const [bonuses, setBonuses] = useState<AdjustmentRule[]>(BONUS_RULES_INIT);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editDed, setEditDed] = useState<AdjustmentRule[]>([]);
  const [editBns, setEditBns] = useState<AdjustmentRule[]>([]);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    getLtcKpiRulesConfig().then(items => {
      const dedItems: AdjustmentRule[] = items.filter(it => it.ruleType === 'DEDUCTION').map(it => ({
        id: it.id,
        name: it.name,
        delta: it.delta,
        description: it.description || '',
        enabled: it.enabled,
      }));
      const bnsItems: AdjustmentRule[] = items.filter(it => it.ruleType === 'BONUS').map(it => ({
        id: it.id,
        name: it.name,
        delta: it.delta,
        description: it.description || '',
        enabled: it.enabled,
      }));
      if (dedItems.length && dedItems.some(r => /[\u4e00-\u9fff]/.test(r.name))) setDeductions(dedItems);
      if (bnsItems.length && bnsItems.some(r => /[\u4e00-\u9fff]/.test(r.name))) setBonuses(bnsItems);
    }).catch(() => { /* keep defaults */ }).finally(() => setLoading(false));
  }, []);

  const startEdit = () => {
    setEditDed(deductions.map(r => ({ ...r })));
    setEditBns(bonuses.map(r => ({ ...r })));
    setEditing(true);
    setSaved(false);
  };

  const save = () => {
    setDeductions(editDed);
    setBonuses(editBns);
    setEditing(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const toggleDed = (id: string) =>
    setEditDed(prev => prev.map(r => r.id === id ? { ...r, enabled: !r.enabled } : r));
  const toggleBns = (id: string) =>
    setBonuses(prev => prev.map(r => r.id === id ? { ...r, enabled: !r.enabled } : r));
  const changeDed = (id: string, val: number) =>
    setEditDed(prev => prev.map(r => r.id === id ? { ...r, delta: val } : r));
  const changeBns = (id: string, val: number) =>
    setEditBns(prev => prev.map(r => r.id === id ? { ...r, delta: val } : r));

  const displayDed = editing ? editDed : deductions;
  const displayBns = editing ? editBns : bonuses;

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-black text-gray-900">扣分 / 加分规则</h3>
          <p className="text-xs text-gray-400 mt-0.5">在基础分基础上叠加扣分/加分，最终分值不低于 0 分</p>
        </div>
        <div className="flex items-center gap-2">
          {saved && (
            <span className="flex items-center gap-1 text-xs text-green-600 font-bold">
              <CheckCircle className="w-3.5 h-3.5" />已保存
            </span>
          )}
          {editing ? (
            <>
              <button
                onClick={() => setEditing(false)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                <X className="w-3.5 h-3.5" />取消
              </button>
              <button
                onClick={save}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                <Save className="w-3.5 h-3.5" />保存
              </button>
            </>
          ) : (
            <button
              onClick={startEdit}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
            >
              <Edit2 className="w-3.5 h-3.5" />编辑
            </button>
          )}
        </div>
      </div>

      <div className="px-5 py-5 space-y-5">
        <AdjTable
          title="扣分规则"
          subtitle="（以下情况从基础分中扣除）"
          rows={displayDed}
          editing={editing}
          onToggle={toggleDed}
          onChangeDelta={changeDed}
        />
        <div className="border-t border-gray-100 pt-5">
          <AdjTable
            title="加分规则"
            subtitle="（以下情况在基础分上额外加分）"
            rows={displayBns}
            editing={editing}
            onToggle={toggleBns}
            onChangeDelta={changeBns}
          />
        </div>
      </div>
    </div>
  );
};

// ---- Section 3: Sampling Policy -------------------------------------------

const SamplingPolicySection: React.FC = () => {
  const [policies, setPolicies] = useState<SamplingPolicy[]>(SAMPLING_INIT);
  const [loading, setLoading] = useState(true);
  const [byCredit, setByCredit] = useState(true);
  const [byPayer, setByPayer] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editPolicies, setEditPolicies] = useState<SamplingPolicy[]>([]);
  const [editCredit, setEditCredit] = useState(byCredit);
  const [editPayer, setEditPayer] = useState(byPayer);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    getLtcKpiSamplingPolicies().then(items => {
      const mapped: SamplingPolicy[] = items.map(it => ({
        color: it.color as 'BLUE' | 'YELLOW' | 'RED',
        rate: it.rate,
      }));
      if (mapped.length) {
        setPolicies(mapped);
        const first = items[0];
        if (first) {
          setByCredit(first.byCreditEnabled);
          setByPayer(first.byPayerEnabled);
        }
      }
    }).catch(() => { /* keep SAMPLING_INIT */ }).finally(() => setLoading(false));
  }, []);

  const startEdit = () => {
    setEditPolicies(policies.map(p => ({ ...p })));
    setEditCredit(byCredit);
    setEditPayer(byPayer);
    setEditing(true);
    setSaved(false);
  };

  const save = () => {
    setPolicies(editPolicies);
    setByCredit(editCredit);
    setByPayer(editPayer);
    setEditing(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const changeRate = (color: string, val: number) =>
    setEditPolicies(prev => prev.map(p => p.color === color ? { ...p, rate: val } : p));

  const display = editing ? editPolicies : policies;

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-black text-gray-900">抽检策略</h3>
          <p className="text-xs text-gray-400 mt-0.5">按风险颜色设定质控抽检比例，高风险客户获得更高比例的质控覆盖</p>
        </div>
        <div className="flex items-center gap-2">
          {saved && (
            <span className="flex items-center gap-1 text-xs text-green-600 font-bold">
              <CheckCircle className="w-3.5 h-3.5" />已保存
            </span>
          )}
          {editing ? (
            <>
              <button
                onClick={() => setEditing(false)}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                <X className="w-3.5 h-3.5" />取消
              </button>
              <button
                onClick={save}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                <Save className="w-3.5 h-3.5" />保存
              </button>
            </>
          ) : (
            <button
              onClick={startEdit}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-blue-600 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
            >
              <Edit2 className="w-3.5 h-3.5" />编辑
            </button>
          )}
        </div>
      </div>

      <div className="px-5 py-5 space-y-5">
        {/* Rate Table */}
        <div>
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50">
                {['风险颜色', '抽检比例', '说明'].map(col => (
                  <th key={col} className="px-4 py-2.5 text-left text-xs font-bold text-gray-400 uppercase tracking-wider">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {display.map(p => (
                <tr key={p.color} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-black ${COLOR_LABEL[p.color]}`}>
                      {COLOR_NAME[p.color] ?? p.color}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {editing ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={editPolicies.find(x => x.color === p.color)?.rate ?? p.rate}
                          onChange={e => changeRate(p.color, Number(e.target.value))}
                          className="w-16 border border-gray-200 rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <span className="text-sm text-gray-500">%</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <div className="w-32 h-2 bg-gray-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${p.color === 'RED' ? 'bg-red-400' : p.color === 'YELLOW' ? 'bg-amber-400' : 'bg-blue-400'}`}
                            style={{ width: `${p.rate}%` }}
                          />
                        </div>
                        <span className="text-sm font-black text-gray-900">{p.rate}%</span>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-500">
                    {p.color === 'BLUE' ? '低风险客户基础抽查，保障服务质量基线' :
                     p.color === 'YELLOW' ? '中风险客户加强抽查，重点关注证据合规性' :
                     '高风险客户高频抽查，全链路质控覆盖'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Additional toggles */}
        <div className="border-t border-gray-100 pt-4 space-y-3">
          <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">附加策略</p>
          {[
            { label: '按人员信用分抽检', sublabel: '信用分低于80分的照护师，无论客户风险颜色，额外提升10%抽检率', val: editing ? editCredit : byCredit, toggle: () => setEditCredit(v => !v) },
            { label: '按付费类型抽检',   sublabel: '长护基金项目抽检率额外+5%，确保基金使用合规性',              val: editing ? editPayer  : byPayer,  toggle: () => setEditPayer(v => !v) },
          ].map(({ label, sublabel, val, toggle }) => (
            <div key={label} className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm text-gray-800 font-medium">{label}</p>
                <p className="text-xs text-gray-400 mt-0.5">{sublabel}</p>
              </div>
              <button
                onClick={editing ? toggle : undefined}
                disabled={!editing}
                className={`w-11 h-6 rounded-full transition-colors shrink-0 ${val ? 'bg-blue-600' : 'bg-gray-200'} flex items-center ${editing ? 'cursor-pointer' : 'cursor-default'}`}
              >
                <div className={`w-5 h-5 bg-white rounded-full shadow transition-transform ${val ? 'translate-x-5' : 'translate-x-0.5'}`} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ---- Main Page ------------------------------------------------------------

const LtcKpiRulesPage: React.FC = () => (
  <div className="p-6 space-y-5">
    <div>
      <h2 className="text-xl font-black text-gray-900">KPI 规则配置</h2>
      <p className="text-sm text-gray-400 mt-0.5">配置照护师绩效评分规则、扣分/加分策略与质控抽检比例</p>
    </div>
    <BaseRulesSection />
    <DeductionBonusSection />
    <SamplingPolicySection />
  </div>
);

export default LtcKpiRulesPage;
