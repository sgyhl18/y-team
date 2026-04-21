import React, { useState, useEffect } from 'react';
import { Edit2, Save, X, AlertTriangle, CheckCircle } from 'lucide-react';
import { getLtcRiskHardTriggers, getLtcRiskScoreDomains, getLtcRiskThreshold, LtcRiskHardTriggerConfig, LtcRiskScoreDomainConfig } from '../api';

// ---- Types ----------------------------------------------------------------

interface HardTrigger {
  id: string;
  condition: string;
  triggerColor: 'RED';
  validityDays: number;
  enabled: boolean;
}

interface ScoreFactor {
  name: string;
  weight: number;
  description: string;
}

interface ScoreDomain {
  id: string;
  label: string;
  key: string;
  maxScore: number;
  factors: ScoreFactor[];
}

interface ThresholdConfig {
  redMin: number;
  yellowMin: number;
  yellowMax: number;
}

interface OverrideRecord {
  id: string;
  operator: string;
  clientName: string;
  originalColor: 'BLUE' | 'YELLOW';
  overrideColor: 'RED' | 'YELLOW';
  reasonCode: string;
  expiryDatetime: string;
  status: 'active' | 'expired';
}

// ---- Mock Data ------------------------------------------------------------

const HARD_TRIGGERS: HardTrigger[] = [
  { id: 'ht1', condition: '30天内跌倒致骨折/颅脑损伤/急诊就医',   triggerColor: 'RED', validityDays: 14, enabled: true },
  { id: 'ht2', condition: '90天内误吸性肺炎/严重呛咳住院史',       triggerColor: 'RED', validityDays: 14, enabled: true },
  { id: 'ht3', condition: 'III期及以上压疮或评估后快速恶化',        triggerColor: 'RED', validityDays: 30, enabled: true },
  { id: 'ht4', condition: '生命体征/慢病严重不稳定（血糖<3.9或>22.2、血压<80/50或>200/120）', triggerColor: 'RED', validityDays: 7,  enabled: true },
  { id: 'ht5', condition: '独居+严重ADL依赖（Barthel≤20）+无可靠照护者', triggerColor: 'RED', validityDays: 30, enabled: true },
];

const SCORE_DOMAINS: ScoreDomain[] = [
  {
    id: 'd1', label: '跌倒风险', key: 'fall_score', maxScore: 6,
    factors: [
      { name: '近期跌倒史', weight: 3, description: '30天内有跌倒记录' },
      { name: '步态不稳', weight: 2, description: 'TUG测试>20秒或需辅具' },
      { name: '多重用药', weight: 1, description: '同时使用≥5种药物' },
    ],
  },
  {
    id: 'd2', label: '误吸风险', key: 'asp_score', maxScore: 6,
    factors: [
      { name: '吞咽障碍诊断', weight: 3, description: '经评估有吞咽功能障碍' },
      { name: '意识水平下降', weight: 2, description: 'GCS评分<14' },
      { name: '卧床体位', weight: 1, description: '无法维持半卧位' },
    ],
  },
  {
    id: 'd3', label: '压疮风险', key: 'pu_score', maxScore: 6,
    factors: [
      { name: 'Braden评分低', weight: 3, description: 'Braden总分≤12' },
      { name: '皮肤完整性', weight: 2, description: '现有I期压疮或皮肤破损' },
      { name: '营养状态差', weight: 1, description: 'BMI<18.5或白蛋白<35g/L' },
    ],
  },
  {
    id: 'd4', label: '临床不稳定', key: 'clinical_score', maxScore: 6,
    factors: [
      { name: '住院病史', weight: 3, description: '90天内住院≥2次' },
      { name: '生命体征波动', weight: 2, description: '最近14天有异常生命体征记录' },
      { name: '急性疾病事件', weight: 1, description: '近期有急性感染/创伤' },
    ],
  },
  {
    id: 'd5', label: '导管风险', key: 'tube_score', maxScore: 4,
    factors: [
      { name: '尿管留置', weight: 2, description: '当前有留置导尿管' },
      { name: '鼻饲管', weight: 1, description: '当前留置鼻饲管' },
      { name: '其他导管', weight: 1, description: '中心静脉/引流管等' },
    ],
  },
  {
    id: 'd6', label: '行为/认知', key: 'bh_score', maxScore: 4,
    factors: [
      { name: 'MMSE认知障碍', weight: 2, description: 'MMSE<24分' },
      { name: '精神行为症状', weight: 2, description: '有游走/攻击/拒绝照护行为' },
    ],
  },
];

const OVERRIDE_LOG: OverrideRecord[] = [
  { id: 'ov1', operator: '李护士长',   clientName: '王建国（A2345）', originalColor: 'YELLOW', overrideColor: 'RED',    reasonCode: '急诊出院-压疮恶化',     expiryDatetime: '2026-03-15 08:00', status: 'active' },
  { id: 'ov2', operator: '张评估师',   clientName: '陈美华（A1122）', originalColor: 'BLUE',   overrideColor: 'YELLOW', reasonCode: '家属反馈夜间跌倒风险高', expiryDatetime: '2026-02-28 23:59', status: 'expired' },
  { id: 'ov3', operator: '刘主任',     clientName: '周志强（A3311）', originalColor: 'YELLOW', overrideColor: 'RED',    reasonCode: '血糖控制极差需加强',     expiryDatetime: '2026-03-07 08:00', status: 'active' },
];

// ---- Color Display Maps ---------------------------------------------------

const COLOR_LABELS_SHORT: Record<string, string> = {
  RED:    '红色',
  YELLOW: '黄色',
  BLUE:   '蓝色',
};

// ---- Color Badge ----------------------------------------------------------

const COLOR_BADGE: Record<string, string> = {
  RED:    'bg-red-100 text-red-700',
  YELLOW: 'bg-amber-100 text-amber-700',
  BLUE:   'bg-blue-100 text-blue-700',
};

const ColorBadge: React.FC<{ color: string }> = ({ color }) => (
  <span className={`px-2 py-0.5 rounded-full text-xs font-black ${COLOR_BADGE[color] ?? 'bg-gray-100 text-gray-500'}`}>
    {COLOR_LABELS_SHORT[color] ?? color}
  </span>
);

// ---- Section 1: Hard Triggers ---------------------------------------------

const HardTriggersSection: React.FC = () => {
  const [triggers, setTriggers] = useState<HardTrigger[]>(HARD_TRIGGERS);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDays, setEditDays] = useState<number>(0);

  useEffect(() => {
    getLtcRiskHardTriggers().then(items => {
      const mapped: HardTrigger[] = items.map(it => ({
        id: it.id,
        condition: it.conditionText,
        triggerColor: 'RED' as const,
        validityDays: it.validityDays,
        enabled: it.enabled,
      }));
      const hasChinese = (s: string) => /[\u4e00-\u9fff]/.test(s);
      if (mapped.length && mapped.some(t => hasChinese(t.condition))) setTriggers(mapped);
    }).catch(() => { /* keep HARD_TRIGGERS */ }).finally(() => setLoading(false));
  }, []);

  const startEdit = (t: HardTrigger) => {
    setEditingId(t.id);
    setEditDays(t.validityDays);
  };

  const saveEdit = (id: string) => {
    setTriggers(prev => prev.map(t => t.id === id ? { ...t, validityDays: editDays } : t));
    setEditingId(null);
  };

  const toggleEnabled = (id: string) =>
    setTriggers(prev => prev.map(t => t.id === id ? { ...t, enabled: !t.enabled } : t));

  if (loading) return <div className="p-8 text-center text-gray-400">加载中...</div>;

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-100">
        <h3 className="text-sm font-black text-gray-900">硬触发条件</h3>
        <p className="text-xs text-gray-400 mt-0.5">满足任一条件时，立即强制将风险等级设为红色，并锁定有效期内不降级</p>
      </div>
      <table className="w-full">
        <thead>
          <tr className="bg-gray-50 border-b border-gray-100">
            {['触发条件', '触发颜色', '有效期（天）', '启用', '操作'].map(col => (
              <th key={col} className="px-5 py-3 text-left text-xs font-bold text-gray-400 uppercase tracking-wider">
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {triggers.map(t => (
            <tr key={t.id} className="hover:bg-gray-50 transition-colors">
              <td className="px-5 py-3">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />
                  <span className="text-sm text-gray-800">{t.condition}</span>
                </div>
              </td>
              <td className="px-5 py-3"><ColorBadge color={t.triggerColor} /></td>
              <td className="px-5 py-3">
                {editingId === t.id ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={90}
                      value={editDays}
                      onChange={e => setEditDays(Number(e.target.value))}
                      className="w-16 border border-gray-200 rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <button onClick={() => saveEdit(t.id)} className="p-1 rounded hover:bg-green-50 text-green-600 transition-colors">
                      <Save className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => setEditingId(null)} className="p-1 rounded hover:bg-gray-100 text-gray-400 transition-colors">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <span className="text-sm font-bold text-gray-700">{t.validityDays} 天</span>
                )}
              </td>
              <td className="px-5 py-3">
                <button
                  onClick={() => toggleEnabled(t.id)}
                  className={`w-10 h-5 rounded-full transition-colors ${t.enabled ? 'bg-blue-600' : 'bg-gray-200'} flex items-center`}
                >
                  <div className={`w-4 h-4 bg-white rounded-full shadow transition-transform ${t.enabled ? 'translate-x-5' : 'translate-x-0.5'}`} />
                </button>
              </td>
              <td className="px-5 py-3">
                {editingId !== t.id && (
                  <button
                    onClick={() => startEdit(t)}
                    className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 font-medium"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    编辑
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

// ---- Section 2: Scoring Model ---------------------------------------------

const ScoringModelSection: React.FC = () => {
  const [domains, setDomains] = useState<ScoreDomain[]>(SCORE_DOMAINS);
  const [loading, setLoading] = useState(true);
  const [thresholds, setThresholds] = useState<ThresholdConfig>({ redMin: 12, yellowMin: 6, yellowMax: 11 });
  const [editingThreshold, setEditingThreshold] = useState(false);
  const [editT, setEditT] = useState<ThresholdConfig>({ ...thresholds });
  const [expandedId, setExpandedId] = useState<string | null>('d1');

  useEffect(() => {
    Promise.all([getLtcRiskScoreDomains(), getLtcRiskThreshold()]).then(([domainsData, thresholdData]) => {
      const mapped: ScoreDomain[] = domainsData.map(d => {
        let factors: ScoreFactor[] = [];
        try {
          factors = JSON.parse(d.factorsJson || '[]');
        } catch { /* invalid JSON */ }
        return {
          id: d.id,
          label: d.label,
          key: d.domainKey,
          maxScore: d.maxScore,
          factors,
        };
      });
      const hasChinese = (s: string) => /[\u4e00-\u9fff]/.test(s);
      if (mapped.length && mapped.some(d => hasChinese(d.label))) {
        setDomains(mapped);
        setExpandedId(mapped[0].id);
      }
      if (thresholdData) {
        setThresholds(thresholdData);
        setEditT(thresholdData);
      }
    }).catch(() => { /* keep defaults */ }).finally(() => setLoading(false));
  }, []);

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-100 flex items-start justify-between">
        <div>
          <h3 className="text-sm font-black text-gray-900">积分模型配置</h3>
          <p className="text-xs text-gray-400 mt-0.5">6个风险维度评分，各维度满分之和决定最终风险颜色</p>
        </div>
        <div className="flex items-center gap-3">
          {/* Threshold display / edit */}
          {editingThreshold ? (
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500">红色≥</span>
              <input
                type="number"
                className="w-12 border border-gray-200 rounded px-1.5 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={editT.redMin}
                onChange={e => setEditT(p => ({ ...p, redMin: Number(e.target.value) }))}
              />
              <span className="text-xs text-gray-500">黄色</span>
              <input
                type="number"
                className="w-12 border border-gray-200 rounded px-1.5 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={editT.yellowMin}
                onChange={e => setEditT(p => ({ ...p, yellowMin: Number(e.target.value) }))}
              />
              <span className="text-xs text-gray-400">–</span>
              <input
                type="number"
                className="w-12 border border-gray-200 rounded px-1.5 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                value={editT.yellowMax}
                onChange={e => setEditT(p => ({ ...p, yellowMax: Number(e.target.value) }))}
              />
              <button
                onClick={() => { setThresholds(editT); setEditingThreshold(false); }}
                className="p-1 rounded hover:bg-green-50 text-green-600"
              >
                <Save className="w-3.5 h-3.5" />
              </button>
              <button onClick={() => setEditingThreshold(false)} className="p-1 rounded hover:bg-gray-100 text-gray-400">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className="flex items-center gap-1 px-2 py-1 bg-red-50 rounded-lg text-xs font-bold text-red-600">
                红色 ≥ {thresholds.redMin}
              </span>
              <span className="flex items-center gap-1 px-2 py-1 bg-amber-50 rounded-lg text-xs font-bold text-amber-600">
                黄色 {thresholds.yellowMin}–{thresholds.yellowMax}
              </span>
              <span className="flex items-center gap-1 px-2 py-1 bg-blue-50 rounded-lg text-xs font-bold text-blue-600">
                蓝色 0–{thresholds.yellowMin - 1}
              </span>
              <button
                onClick={() => { setEditT({ ...thresholds }); setEditingThreshold(true); }}
                className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 font-medium"
              >
                <Edit2 className="w-3 h-3" />
                编辑阈值
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="divide-y divide-gray-50">
        {domains.map(domain => (
          <div key={domain.id}>
            <button
              className="w-full px-5 py-3 flex items-center justify-between hover:bg-gray-50 transition-colors"
              onClick={() => setExpandedId(expandedId === domain.id ? null : domain.id)}
            >
              <div className="flex items-center gap-3">
                <span className="text-sm font-bold text-gray-900">{domain.label}</span>
                <span className="text-xs text-gray-400 font-mono">{domain.key}</span>
                <span className="px-2 py-0.5 bg-gray-100 rounded text-xs font-bold text-gray-500">
                  满分 {domain.maxScore}
                </span>
              </div>
              <span className="text-xs text-gray-400">{expandedId === domain.id ? '收起' : '展开'}</span>
            </button>

            {expandedId === domain.id && (
              <div className="px-5 pb-4">
                <table className="w-full">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="px-3 py-2 text-left text-[10px] font-bold text-gray-400 uppercase tracking-wider rounded-l">因子名称</th>
                      <th className="px-3 py-2 text-left text-[10px] font-bold text-gray-400 uppercase tracking-wider">权重分值</th>
                      <th className="px-3 py-2 text-left text-[10px] font-bold text-gray-400 uppercase tracking-wider rounded-r">触发条件描述</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {domain.factors.map((f, i) => (
                      <tr key={i}>
                        <td className="px-3 py-2 text-sm font-medium text-gray-800">{f.name}</td>
                        <td className="px-3 py-2">
                          <span className="px-2 py-0.5 bg-blue-50 text-blue-700 text-xs font-black rounded">+{f.weight}</span>
                        </td>
                        <td className="px-3 py-2 text-xs text-gray-500">{f.description}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

// ---- Section 3: Manual Override Log ---------------------------------------

const OverrideLogSection: React.FC = () => {
  const records = OVERRIDE_LOG;

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
      <div className="px-5 py-4 border-b border-gray-100">
        <h3 className="text-sm font-black text-gray-900">人工干预记录</h3>
        <p className="text-xs text-gray-400 mt-0.5">由操作员手动覆盖系统风险颜色的审计日志，有效期过后自动回落</p>
      </div>
      <table className="w-full">
        <thead>
          <tr className="bg-gray-50 border-b border-gray-100">
            {['操作员', '客户', '颜色变更', '原因代码', '有效期至', '状态'].map(col => (
              <th key={col} className="px-5 py-3 text-left text-xs font-bold text-gray-400 uppercase tracking-wider">
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {records.map(r => (
            <tr key={r.id} className="hover:bg-gray-50 transition-colors">
              <td className="px-5 py-3 text-sm text-gray-800 font-medium">{r.operator}</td>
              <td className="px-5 py-3 text-sm text-gray-700">{r.clientName}</td>
              <td className="px-5 py-3">
                <div className="flex items-center gap-1.5">
                  <ColorBadge color={r.originalColor} />
                  <span className="text-gray-400 text-xs">→</span>
                  <ColorBadge color={r.overrideColor} />
                </div>
              </td>
              <td className="px-5 py-3 text-sm text-gray-600">{r.reasonCode}</td>
              <td className="px-5 py-3 text-sm text-gray-500 font-mono text-xs">{r.expiryDatetime}</td>
              <td className="px-5 py-3">
                <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                  r.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-400'
                }`}>
                  {r.status === 'active' ? '有效' : '已过期'}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

// ---- Main Page ------------------------------------------------------------

const LtcRiskRulesPage: React.FC = () => (
  <div className="p-6 space-y-5">
    <div>
      <h2 className="text-xl font-black text-gray-900">风险规则库</h2>
      <p className="text-sm text-gray-400 mt-0.5">配置长护险风险评估的硬触发条件、积分模型与人工干预策略</p>
    </div>
    <HardTriggersSection />
    <ScoringModelSection />
    <OverrideLogSection />
  </div>
);

export default LtcRiskRulesPage;
