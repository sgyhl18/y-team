import React, { useState, useEffect, useMemo } from 'react';
import { BookOpen, Database, Cpu, BarChart3, TrendingUp, AlertTriangle, ChevronDown, ChevronRight, Zap, Gift, Award, ListChecks } from 'lucide-react';
import {
  getPathwayTasks,
  PathwayHealthTask,
  getDiseaseRulebooks,
  getRewardStrategies,
  getBenefitItems,
  DiseaseRulebook,
  RewardStrategy,
  BenefitItem,
} from '../api';
import { cityConfig } from '../city-configs';
import { DataLevelBadge } from '../../shared/DataLevelBadge';
import { EmptyView, ErrorView, LoadingView, EMPTY_MESSAGES } from '../../shared/StateViews';

// ── Small layout helpers ──────────────────────────────────────────────────────

const Section: React.FC<{ title: string; icon: React.ReactNode; children: React.ReactNode }> = ({ title, icon, children }) => (
  <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
    <div className="px-5 py-3 border-b border-gray-100 flex items-center gap-2">
      <span className="text-blue-500">{icon}</span>
      <h3 className="font-black text-gray-800 text-sm">{title}</h3>
    </div>
    <div className="p-5">{children}</div>
  </div>
);

// ── H-score dimension table (v2, weights 30/20/25/15/10) ─────────────────────

const H_DIMS = [
  {
    dim: 'A. 并发症/共病情况',
    weight: '30%', range: '0–30',
    formula: 'A = 30 − min{30, 4×CCI + 5×并发症系统数}',
    signal: 'CCI共病指数（severe=6 / moderate=3 / mild=1）+ 受累系统分类数',
    data: 'chronic_diseases.severity + system_category',
  },
  {
    dim: 'B. 住院/急诊情况',
    weight: '20%', range: '0–20',
    formula: 'B = 20 − min{20, 8×住院次数 + 2×急诊次数 + 10×I(30天再入院)}',
    signal: '住院次数、急诊次数、30天再入院标志',
    data: 'annual_insurance_stats.admissions + medical_visit_records',
  },
  {
    dim: 'C. 管理依从性/预防筛查',
    weight: '25%', range: '0–25',
    formula: '慢病：门慢特就诊频率(PDC) + 规范复诊 + 关键检查；非慢病：年度体检 + 任务完成率',
    signal: '6个月内门慢特就诊次数（目标≥3次）；非慢病用年度体检代替',
    data: 'medical_visit_records(chronic_special) + physical_exam_reports + profile_tasks',
  },
  {
    dim: 'D. 疾病稳定性',
    weight: '15%', range: '0–15',
    formula: 'D = min{15, 3×无事件月数} − 5×I(近3个月治疗强度上调)',
    signal: '距上次住院月数（上限12月）；近3个月有住院则治疗强度上调',
    data: 'medical_visit_records(inpatient)',
  },
  {
    dim: 'E. 主动参与度',
    weight: '10%', range: '0–10',
    formula: '基础4分 + 任务完成率×4 + 步数达标奖励（8000+步→+2，5000+步→+1）',
    signal: '健康任务完成率 + 日均步数（近7天）',
    data: 'profile_tasks + vital_measurements(steps)',
  },
];

const GRADE_SCALE = [
  { range: '85 – 100', label: '照护优秀', color: 'bg-green-100 text-green-700',  desc: 'H≥80 且 P≥80，照护到位徽章点亮' },
  { range: '70 – 84',  label: '照护良好', color: 'bg-blue-100 text-blue-700',   desc: '健康保障状况基本到位，可持续改进' },
  { range: '60 – 69',  label: '需提升',   color: 'bg-amber-100 text-amber-700', desc: '存在可干预缺口，需关注依从性或保障' },
  { range: '0 – 59',   label: '需优先改善', color: 'bg-red-100 text-red-700',   desc: '健康/保障明显不足，建议优先干预' },
];

const RISK_STRAT = [
  { level: 'R0', crs: 'CRS ≤ 0.65', r: '1.03', desc: '无慢病，低 OOP 负担' },
  { level: 'R1', crs: '0.65 – 1.25', r: '1.00', desc: '轻度慢病或偶发医疗支出' },
  { level: 'R2', crs: '1.25 – 2.5',  r: '0.97', desc: '中度/多病共存，或中等 OOP' },
  { level: 'R3', crs: '> 2.5',       r: '0.94', desc: '重度慢病 + 高额目录外支出' },
];

// ── Tab 1: HGI 评分规则 ──────────────────────────────────────────────────────

const HgiRulesTab: React.FC = () => (
  <div className="space-y-5">

    {/* System Architecture */}
    <Section title="系统数据流架构" icon={<Database className="w-4 h-4" />}>
      <div className="font-mono text-xs text-gray-600 bg-gray-50 rounded-lg p-4 leading-7 whitespace-pre">
{`数据来源层                         计算层（4 服务）              输出层
────────────────────────────────   ──────────────────────────   ────────────────────────────
疾病诊断 / 就医记录              ─┐  HealthScoreService          ┌─ H 分 (0–100)
处方用药 / 体检检验              ─┤  RiskStratificationService  │    A. 并发症/共病   ×30%
保障信息 / 医保统计              ─┼─►CoverageScoreService     ──┤    B. 住院/急诊    ×20%
健康管理行为 / 任务              ─┤  HgiFusionService           │    C. 管理依从性   ×25%
annual_insurance_stats           ─┘                             │    D. 疾病稳定性   ×15%
                                                                 │    E. 主动参与度   ×10%
                                                                 │
                                                                 ├─ P 分 (0–100)  OOP曲线模型
                                                                 │    f: 灾难性自付风险
                                                                 │    g: 阈值内负担水平
                                                                 │    Q′: 保障兑现度
                                                                 │
                                                                 └─ HGI = round(100 × h × p × F × r(R))
                                                                        ↓
                                                                   hgi_scores（含 r/F/f/g/Q′ 溯源）`}
      </div>
    </Section>

    {/* Core Formula */}
    <Section title="核心公式（v2 乘积融合）" icon={<Cpu className="w-4 h-4" />}>
      <div className="space-y-4">
        <div className="bg-blue-50 border border-blue-100 rounded-xl px-6 py-5 text-center space-y-2">
          <p className="text-xl font-black text-blue-800 tracking-wide">HGI = round(100 × h × p × F × r(R))</p>
          <p className="text-xs text-blue-500">h = H/100 &nbsp;·&nbsp; p = P/100 &nbsp;·&nbsp; F = 保障稳妥系数 &nbsp;·&nbsp; r(R) = 风险微调系数</p>
        </div>

        <div className="bg-amber-50 border border-amber-100 rounded-lg px-4 py-3 flex items-start gap-2 text-xs text-amber-800">
          <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-500" />
          <div>
            <span className="font-bold">短板效应：</span>H 或 P 任一偏低都会显著拉低 HGI 总分。
            例如 H=80、P=40 → HGI ≈ round(100 × 0.80 × 0.40 × 1.0 × 1.0) = <strong>32</strong>，而非线性加权的 64。
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="bg-gray-50 rounded-xl p-4">
            <p className="text-xs font-black text-gray-500 uppercase mb-2">H 分（健康照护到位度）</p>
            <p className="text-xs text-gray-600 leading-7 font-mono">
              H = A + B + C + D + E<br />
              　A: 并发症/共病  (0–30)<br />
              　B: 住院/急诊   (0–20)<br />
              　C: 管理依从性  (0–25)<br />
              　D: 疾病稳定性  (0–15)<br />
              　E: 主动参与度  (0–10)<br />
              　H ∈ [0, 100]
            </p>
          </div>
          <div className="bg-gray-50 rounded-xl p-4 space-y-3">
            <div>
              <p className="text-xs font-black text-gray-500 uppercase mb-1">保障稳妥系数 F</p>
              <p className="text-xs text-gray-600 leading-5">
                灾难性支出概率 &gt;50% 时 F ≈ 0.75；<br />否则 F = 1.0
              </p>
            </div>
            <div>
              <p className="text-xs font-black text-gray-500 uppercase mb-1">风险微调系数 r(R)</p>
              <p className="text-xs text-gray-600 leading-5">
                按未来风险分层 R0–R3 微调：<br />
                R0≈1.03 / R1≈1.00 / R2≈0.97 / R3≈0.94
              </p>
            </div>
          </div>
        </div>
      </div>
    </Section>

    {/* H-score Dimensions */}
    <Section title="H 分维度详情（v2，权重 30/20/25/15/10）" icon={<BarChart3 className="w-4 h-4" />}>
      <table className="w-full text-xs">
        <thead>
          <tr className="text-left text-gray-400 font-bold uppercase tracking-wider border-b border-gray-100">
            <th className="pb-2 pr-3">维度</th>
            <th className="pb-2 pr-3">权重</th>
            <th className="pb-2 pr-3">分值范围</th>
            <th className="pb-2">依赖数据表</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {H_DIMS.map((d, i) => (
            <tr key={i} className="text-gray-700">
              <td className="py-2.5 pr-3 font-bold text-gray-800 whitespace-nowrap">{d.dim}</td>
              <td className="py-2.5 pr-3">
                <span className="bg-blue-50 text-blue-700 font-black px-2 py-0.5 rounded">{d.weight}</span>
              </td>
              <td className="py-2.5 pr-3 font-mono text-gray-500">{d.range}</td>
              <td className="py-2.5 font-mono text-gray-400 text-[10px]">{d.data}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-4 grid grid-cols-1 gap-3 text-xs text-gray-600">
        {H_DIMS.map((d, i) => (
          <div key={i} className="bg-gray-50 rounded-lg p-3">
            <p className="font-bold text-gray-700 mb-1">{d.dim} 算法</p>
            <p className="font-mono text-gray-500 leading-5">{d.formula}</p>
            <p className="text-gray-400 mt-1">信号：{d.signal}</p>
          </div>
        ))}
      </div>
    </Section>

    {/* Risk Stratification */}
    <Section title="未来风险分层 R（r(R) 微调系数）" icon={<AlertTriangle className="w-4 h-4" />}>
      <p className="text-xs text-gray-500 mb-3">
        CRS = RR（相对风险比） × L（年度损失估算）；四档分层对应不同微调系数。
      </p>
      <table className="w-full text-xs">
        <thead>
          <tr className="text-left text-gray-400 font-bold uppercase tracking-wider border-b border-gray-100">
            <th className="pb-2 pr-4">分层</th>
            <th className="pb-2 pr-4">CRS 阈值</th>
            <th className="pb-2 pr-4">r(R)</th>
            <th className="pb-2">典型特征</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {RISK_STRAT.map((r, i) => (
            <tr key={i} className="text-gray-700">
              <td className="py-2.5 pr-4 font-black text-blue-700">{r.level}</td>
              <td className="py-2.5 pr-4 font-mono text-gray-500">{r.crs}</td>
              <td className="py-2.5 pr-4">
                <span className={`font-black px-2 py-0.5 rounded ${parseFloat(r.r) > 1 ? 'bg-green-50 text-green-700' : parseFloat(r.r) < 1 ? 'bg-red-50 text-red-700' : 'bg-gray-100 text-gray-600'}`}>
                  {r.r}
                </span>
              </td>
              <td className="py-2.5 text-gray-400">{r.desc}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Section>

    {/* Grade Scale */}
    <Section title="评级标准（行动导向）" icon={<TrendingUp className="w-4 h-4" />}>
      <div className="grid grid-cols-4 gap-3">
        {GRADE_SCALE.map((g, i) => (
          <div key={i} className={`rounded-xl p-4 text-center ${g.color}`}>
            <p className="text-xl font-black mb-1">{g.label}</p>
            <p className="text-xs font-bold opacity-80 mb-2">{g.range} 分</p>
            <p className="text-[10px] opacity-70 leading-relaxed">{g.desc}</p>
          </div>
        ))}
      </div>
      <p className="text-xs text-gray-400 mt-3">
        徽章点亮条件：照护到位 H ≥ 80；保障稳妥 P ≥ 80（可配置）
      </p>
    </Section>

    {/* P-score OOP Model */}
    <Section title="P 分组成明细（OOP 曲线模型）" icon={<BarChart3 className="w-4 h-4" />}>
      <div className="space-y-4">
        <div className="bg-indigo-50 border border-indigo-100 rounded-lg px-4 py-3 text-xs text-indigo-800">
          <p className="font-black mb-1">灾难性阈值 π = 0.4 × 地区人均可支配收入（{cityConfig.cityName}约 ¥{cityConfig.oopCatastrophicThreshold.toLocaleString()}）</p>
          <p className="text-indigo-600">合理共付线 β = {(cityConfig.coPayRate * 100).toFixed(0)}%（可配置）</p>
        </div>

        <table className="w-full text-xs">
          <thead>
            <tr className="text-left text-gray-400 font-bold uppercase tracking-wider border-b border-gray-100">
              <th className="pb-2 pr-4">步骤</th>
              <th className="pb-2 pr-4">指标</th>
              <th className="pb-2">说明</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            <tr className="text-gray-700">
              <td className="py-2.5 pr-4 font-black text-gray-500">步骤1</td>
              <td className="py-2.5 pr-4 font-bold">编译 OOP 曲线</td>
              <td className="py-2.5 text-gray-500">将公共医保 + 商业保单责任转化为年度 OOP 分布曲线</td>
            </tr>
            <tr className="text-gray-700">
              <td className="py-2.5 pr-4 font-black text-gray-500">步骤2</td>
              <td className="py-2.5 pr-4 font-bold">灾难性风险 f</td>
              <td className="py-2.5 text-gray-500">f = P(OOP(X) &gt; π)；oop_above_pi / π 估算</td>
            </tr>
            <tr className="text-gray-700">
              <td className="py-2.5 pr-4 font-black text-gray-500">步骤3</td>
              <td className="py-2.5 pr-4 font-bold">阈值内负担 g</td>
              <td className="py-2.5 text-gray-500">g = E[min(OOP,π)] / π；与 β=12% 比较</td>
            </tr>
            <tr className="text-gray-700">
              <td className="py-2.5 pr-4 font-black text-gray-500">步骤4</td>
              <td className="py-2.5 pr-4 font-bold">保障兑现度 Q′</td>
              <td className="py-2.5 text-gray-500">Q′ = 0.8×OOP风险转移 + 0.1×理赔便捷 + 0.1×可持续性</td>
            </tr>
            <tr className="text-gray-700">
              <td className="py-2.5 pr-4 font-black text-gray-500">步骤5</td>
              <td className="py-2.5 pr-4 font-bold">P* 基准</td>
              <td className="py-2.5 text-gray-500">P* = 100 × (1 − 0.85×e′ − 0.15×b)；e/b 来自 f/g 与 Q′</td>
            </tr>
            <tr className="text-gray-700">
              <td className="py-2.5 pr-4 font-black text-gray-500">步骤6</td>
              <td className="py-2.5 pr-4 font-bold">P = round(P* × ζ)</td>
              <td className="py-2.5 text-gray-500">ζ=1.0（已参保）或 0.05（未参保）</td>
            </tr>
          </tbody>
        </table>

        <div className="bg-gray-50 rounded-lg p-3 text-xs text-gray-500 leading-5">
          <p className="font-bold text-gray-700 mb-1">商业保险纳入规则</p>
          <p>填报商业保单后，系统将保单责任纳入年度 OOP 模拟，重新计算 P 分与保障缺口。
          支持：百万医疗（院内 OOP 超1万部分）、沪惠保（目录外超1.5万部分）、
          新团险（统筹内+目录外合并）、企补常规（统筹内最高1万）。</p>
        </div>
      </div>
    </Section>

    {/* Recalculation & history */}
    <div className="bg-amber-50 border border-amber-100 rounded-xl px-5 py-4 text-xs text-amber-700 space-y-1">
      <p className="font-bold">重算触发机制 &amp; 历史留痕</p>
      <p>· 后台管理员可在「患者管理 → 编辑数据」页面手动录入/删除数据后点击「重新计算」</p>
      <p>· 每次重算产生新的 hgi_scores 记录，包含：时间戳、H/P/HGI、r(R)、F、π/β、f/g/Q′、H子项 A/B/C/D/E</p>
      <p>· 可在患者列表点击「重算」或「全部重算」批量更新所有成员分数</p>
    </div>
  </div>
);

// ── Tab 2: 任务激励规则 ──────────────────────────────────────────────────────

const TaskIncentiveTab: React.FC = () => {
  const [tasks, setTasks] = useState<PathwayHealthTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    getPathwayTasks()
      .then(setTasks)
      .catch(() => {
        setError(true);
        setTasks([]);
      })
      .finally(() => setLoading(false));
  }, []);

  const grouped = useMemo(() => {
    const map = new Map<string, { pathwayCode: string; pathwayLabel: string; tasks: PathwayHealthTask[] }>();
    tasks.forEach(t => {
      if (!map.has(t.pathwayCode)) {
        map.set(t.pathwayCode, { pathwayCode: t.pathwayCode, pathwayLabel: t.pathwayLabel, tasks: [] });
      }
      map.get(t.pathwayCode)!.tasks.push(t);
    });
    // sort tasks within each group by sortOrder
    map.forEach(g => g.tasks.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0)));
    return Array.from(map.values());
  }, [tasks]);

  const totalTasks = tasks.length;
  const withPoints = tasks.filter(t => (t.unlockPoints ?? 0) > 0).length;
  const totalPoints = tasks.reduce((s, t) => s + (t.unlockPoints ?? 0), 0);
  const maxPoints = tasks.reduce((m, t) => Math.max(m, t.unlockPoints ?? 0), 0);

  if (loading) {
    return <LoadingView text="正在加载任务/工单" />;
  }

  if (error) {
    return <ErrorView text="任务/工单加载失败，请刷新重试" />;
  }

  return (
    <div className="space-y-5">
      {/* stat cards */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: '总任务数', value: totalTasks, unit: '个', cls: 'bg-blue-50 text-blue-700 border-blue-200', icon: <ListChecks className="w-4 h-4" /> },
          { label: '有积分任务数', value: withPoints, unit: '个', cls: 'bg-amber-50 text-amber-700 border-amber-200', icon: <Zap className="w-4 h-4" /> },
          { label: '积分任务总分值', value: totalPoints, unit: '分', cls: 'bg-green-50 text-green-700 border-green-200', icon: <Award className="w-4 h-4" /> },
          { label: '最高单任务积分', value: maxPoints, unit: '分', cls: 'bg-purple-50 text-purple-700 border-purple-200', icon: <Gift className="w-4 h-4" /> },
        ].map(c => (
          <div key={c.label} className={`rounded-lg border px-4 py-3 ${c.cls}`}>
            <div className="flex items-center gap-1.5 mb-1 opacity-75">
              {c.icon}
              <p className="text-xs font-medium">{c.label}</p>
            </div>
            <p className="text-2xl font-black">{c.value}<span className="text-xs font-medium ml-0.5">{c.unit}</span></p>
          </div>
        ))}
      </div>

      {/* pathway groups */}
      {grouped.map(g => (
        <div key={g.pathwayCode} className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-100 flex items-center gap-3">
            <h4 className="font-black text-gray-800 text-sm">{g.pathwayLabel}</h4>
            <span className="px-2 py-0.5 bg-blue-50 text-blue-600 rounded font-mono text-xs">{g.pathwayCode}</span>
            <span className="text-xs text-gray-400 ml-auto">{g.tasks.length} 个任务</span>
          </div>
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                {['#', '任务名称', '类型', '频次', '积分奖励', '关联权益'].map(col => (
                  <th key={col} className="px-4 py-2.5 text-left text-xs font-bold text-gray-400 uppercase tracking-wider">{col}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {g.tasks.map((t, idx) => (
                <tr key={t.id ?? idx} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-2.5 text-gray-400 font-mono">{idx + 1}</td>
                  <td className="px-4 py-2.5 font-medium text-gray-900">{t.taskName}</td>
                  <td className="px-4 py-2.5 text-gray-500">{t.taskType ?? '--'}</td>
                  <td className="px-4 py-2.5 text-gray-500">{t.frequency ?? '--'}</td>
                  <td className="px-4 py-2.5">
                    {(t.unlockPoints ?? 0) > 0 ? (
                      <span className="inline-flex items-center gap-0.5 px-2 py-0.5 bg-orange-100 text-orange-700 rounded font-bold">
                        <Zap className="w-3 h-3" />+{t.unlockPoints}
                      </span>
                    ) : (
                      <span className="text-gray-300">--</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    {t.unlockBenefit ? (
                      <span className="text-gray-500 text-xs">{t.unlockBenefit}</span>
                    ) : (
                      <span className="text-gray-300">--</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}

      {grouped.length === 0 && (
        <EmptyView text={EMPTY_MESSAGES.admin.lists} />
      )}
    </div>
  );
};

// ── Tab 3: 里程碑激励规则 ────────────────────────────────────────────────────

const DISEASE_TABS: { code: string; label: string }[] = [
  { code: 'HTN_G3_comp', label: '高血压' },
  { code: 'DM_comp', label: '糖尿病' },
  { code: 'CHD_PCI_post', label: '冠心病' },
  { code: 'COPD', label: '慢阻肺' },
  { code: 'STROKE_rehab', label: '脑卒中' },
  { code: 'HEALTHY_ADULT', label: '健康成人' },
  { code: 'CHILDREN', label: '儿童' },
];

const MilestoneIncentiveTab: React.FC = () => {
  const [rulebooks, setRulebooks] = useState<DiseaseRulebook[]>([]);
  const [rewardStrategies, setRewardStrategies] = useState<RewardStrategy[]>([]);
  const [benefitItems, setBenefitItems] = useState<BenefitItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [diseaseIdx, setDiseaseIdx] = useState(0);
  const [expandedMs, setExpandedMs] = useState<Set<string>>(new Set());

  useEffect(() => {
    Promise.all([
      getDiseaseRulebooks(),
      getRewardStrategies(),
      getBenefitItems(),
    ]).then(([rb, rs, bi]) => {
      setRulebooks(rb);
      setRewardStrategies(rs);
      setBenefitItems(bi);
    }).catch(() => {
      setError(true);
      setRulebooks([]);
      setRewardStrategies([]);
      setBenefitItems([]);
    }).finally(() => setLoading(false));
  }, []);

  const currentBook = rulebooks.find(r => r.diseaseCode === DISEASE_TABS[diseaseIdx]?.code);

  const benefitNameMap = useMemo(() => {
    const m = new Map<string, string>();
    benefitItems.forEach(b => m.set(b.code, b.name));
    return m;
  }, [benefitItems]);

  const toggleMs = (msId: string) => {
    setExpandedMs(prev => {
      const next = new Set(prev);
      if (next.has(msId)) next.delete(msId);
      else next.add(msId);
      return next;
    });
  };

  if (loading) {
    return <LoadingView text="正在加载统计/图表" />;
  }

  if (error) {
    return <ErrorView text="统计/图表加载失败，请刷新重试" />;
  }

  return (
    <div className="space-y-5">
      {/* disease pill tabs */}
      <div className="flex gap-1 bg-gray-100 rounded-lg p-1 w-fit">
        {DISEASE_TABS.map((d, i) => (
          <button
            key={d.code}
            onClick={() => { setDiseaseIdx(i); setExpandedMs(new Set()); }}
            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
              diseaseIdx === i ? 'bg-white text-blue-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {d.label}
          </button>
        ))}
      </div>

      {!currentBook ? (
        <div className="text-center py-16 text-sm text-gray-400">该病种暂无里程碑数据</div>
      ) : currentBook.milestones.length === 0 ? (
        <div className="text-center py-16 text-sm text-gray-400">该病种暂无里程碑配置</div>
      ) : (
        <div className="space-y-2">
          {currentBook.milestones.map(ms => {
            const isOpen = expandedMs.has(ms.milestoneId);
            return (
              <div key={ms.milestoneId} className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                {/* accordion header */}
                <button
                  onClick={() => toggleMs(ms.milestoneId)}
                  className="w-full flex items-center gap-3 px-5 py-3.5 text-left hover:bg-gray-50 transition-colors"
                >
                  {isOpen
                    ? <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />
                    : <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
                  }
                  <span className="font-bold text-sm text-gray-800">{ms.name}</span>
                  <span className="px-2 py-0.5 bg-blue-50 text-blue-600 rounded font-mono text-[10px]">{ms.milestoneId}</span>
                  <span className="text-xs text-gray-400">{ms.steps.length} 步骤</span>
                  <span className="text-xs text-gray-400 ml-auto">时间窗口 {ms.timeWindowDays} 天</span>
                </button>

                {/* expanded steps */}
                {isOpen && (
                  <div className="border-t border-gray-100 px-5 py-4 space-y-3">
                    {ms.steps.map(step => {
                      // find matching reward strategies
                      const matchingStrategies = rewardStrategies.filter(
                        s => s.milestoneId === ms.milestoneId && s.stepId === step.stepId
                      );
                      return (
                        <div key={step.stepId} className="bg-gray-50 rounded-lg p-4">
                          <div className="flex items-center gap-3 mb-2">
                            <span className="px-2 py-0.5 bg-gray-200 text-gray-600 rounded font-mono text-[10px] font-bold">{step.stepId}</span>
                            <span className="text-sm font-medium text-gray-800">{step.taskName}</span>
                            <span className="text-xs text-gray-400">证据: {step.evidenceCode}</span>
                            <span className="text-xs text-gray-400 ml-auto">截止 {step.deadlineDays} 天</span>
                          </div>
                          {matchingStrategies.length > 0 ? (
                            <div className="space-y-1.5 mt-2">
                              {matchingStrategies.map(strat => (
                                <div key={strat.code} className="flex items-center gap-2 text-xs">
                                  <span className="px-1.5 py-0.5 bg-orange-100 text-orange-700 rounded font-bold">{strat.code}</span>
                                  <span className="text-gray-600">{strat.name}</span>
                                  <div className="flex gap-1 ml-auto">
                                    {strat.benefitCodes.map(bc => (
                                      <span key={bc} className="px-1.5 py-0.5 bg-purple-50 text-purple-700 rounded text-[10px] font-medium">
                                        {benefitNameMap.get(bc) ?? bc}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-xs text-gray-400 mt-1">暂无配置奖励</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ── Main Page ─────────────────────────────────────────────────────────────────

type TabKey = 'hgi-rules' | 'task-incentive' | 'milestone-incentive';

const TAB_CONFIG: { key: TabKey; label: string }[] = [
  { key: 'hgi-rules', label: 'HGI 评分规则' },
  { key: 'task-incentive', label: '任务激励规则' },
  { key: 'milestone-incentive', label: '里程碑激励规则' },
];

const ScoringPage: React.FC = () => {
  const [tab, setTab] = useState<TabKey>('hgi-rules');

  return (
    <div className="p-6 space-y-5 max-w-4xl">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2">
          <h2 className="text-xl font-black text-gray-900 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-blue-500" /> HGI评估和任务里程碑激励
          </h2>
          <DataLevelBadge level="seed" />
        </div>
        <p className="text-sm text-gray-400 mt-0.5">HGI评分逻辑、任务积分规则与里程碑权益配置总览</p>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 bg-gray-100 rounded-lg p-1 w-fit">
        {TAB_CONFIG.map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 rounded-md text-sm font-bold transition-colors ${
              tab === t.key ? 'bg-white text-blue-700 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {tab === 'hgi-rules' && <HgiRulesTab />}
      {tab === 'task-incentive' && <TaskIncentiveTab />}
      {tab === 'milestone-incentive' && <MilestoneIncentiveTab />}
    </div>
  );
};

export default ScoringPage;
