import React, { useEffect, useState } from 'react';
import {
  ArrowLeft, ArrowRight, Plus, Download, ClipboardList, Activity,
  ShieldCheck, CheckSquare, DollarSign, FileText, AlertTriangle, Receipt,
  ChevronDown, ChevronUp, TrendingUp,
} from 'lucide-react';
import {
  getEnrolleeDetail,
  EnrolleeDetail,
} from '../api';
import { isProtagonist } from '../../shared/personaDict';
import AnonymousSampleNotice from '../components/AnonymousSampleNotice';

// ─── Props ────────────────────────────────────────────────────────────────────

interface Props {
  personaKey: string;
  onBack: () => void;
  onNavigate: (page: string) => void;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const EVENT_TYPE_CONFIG: Record<string, { label: string; color: string }> = {
  archive:      { label: '建档',      color: 'bg-gray-100 text-gray-600' },
  followup:     { label: '随访',      color: 'bg-blue-100 text-blue-700' },
  referral:     { label: '转诊',      color: 'bg-purple-100 text-purple-700' },
  admission:    { label: '入院',      color: 'bg-red-100 text-red-600' },
  discharge:    { label: '出院',      color: 'bg-green-100 text-green-700' },
  lab:          { label: '检验',      color: 'bg-cyan-100 text-cyan-700' },
  exam:         { label: '影像/检查', color: 'bg-sky-100 text-sky-700' },
  medication:   { label: '用药',      color: 'bg-orange-100 text-orange-700' },
  prescription: { label: '处方',      color: 'bg-amber-100 text-amber-700' },
  purchase:     { label: '购药',      color: 'bg-lime-100 text-lime-700' },
  satisfaction: { label: '满意度',   color: 'bg-pink-100 text-pink-700' },
  settlement:   { label: '结算',      color: 'bg-emerald-100 text-emerald-700' },
  offpath:      { label: '路径外',   color: 'bg-orange-100 text-orange-600' },
};

const EVENT_TYPE_TABS: [string, string][] = [
  ['all',          '全部'],
  ['archive',      '建档'],
  ['followup',     '随访'],
  ['referral',     '转诊'],
  ['admission',    '入院'],
  ['discharge',    '出院'],
  ['lab',          '检验'],
  ['exam',         '检查'],
  ['medication',   '用药'],
  ['prescription', '处方'],
  ['purchase',     '购药'],
  ['satisfaction', '满意度'],
  ['settlement',   '结算'],
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

const calcAge = (birthDate: string | null): string => {
  if (!birthDate) return '';
  return `${new Date().getFullYear() - new Date(birthDate).getFullYear()}岁`;
};

const displayText = (value: string | number | null | undefined): string =>
  value === null || value === undefined || value === '' ? '暂无数据' : String(value);

const formatCurrency = (value: number | null | undefined): string =>
  value === null || value === undefined ? '暂无数据' : `¥${value.toLocaleString()}`;

const formatPercent = (value: number | null | undefined): string =>
  value === null || value === undefined ? '暂无数据' : `${Math.round(value * 100)}%`;

// ─── Sub-components ───────────────────────────────────────────────────────────

const StatusChip: React.FC<{ label: string; value: string; color: string }> = ({ label, value, color }) => {
  const colorMap: Record<string, string> = {
    green:  'bg-green-50 text-green-700 border border-green-200',
    blue:   'bg-blue-50 text-blue-700 border border-blue-200',
    yellow: 'bg-yellow-50 text-yellow-700 border border-yellow-200',
    orange: 'bg-orange-50 text-orange-700 border border-orange-200',
    red:    'bg-red-50 text-red-700 border border-red-200',
    gray:   'bg-gray-100 text-gray-600 border border-gray-200',
  };
  return (
    <div className={`flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${colorMap[color] ?? colorMap['gray']}`}>
      <span className="text-[10px] opacity-60">{label}</span>
      <span>{value}</span>
    </div>
  );
};

const ActionBtn: React.FC<{ label: string; icon: React.ReactNode; onClick: () => void }> = ({ label, icon, onClick }) => (
  <button
    onClick={onClick}
    className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-600 hover:bg-gray-50 hover:text-gray-900 transition-colors"
  >
    {React.cloneElement(icon as React.ReactElement<{ className?: string }>, { className: 'w-3.5 h-3.5' })}
    {label}
  </button>
);

const ScoreCard: React.FC<{ label: string; value: number; color: string }> = ({ label, value, color }) => (
  <div className={`text-center px-4 py-3 rounded-xl ${color} min-w-16`}>
    <p className="text-[10px] font-bold opacity-80 mb-0.5">{label}</p>
    <p className="text-2xl font-black">{value}</p>
  </div>
);

const SectionCard: React.FC<{
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}> = ({ title, icon, children, className = '' }) => (
  <div className={`bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden ${className}`}>
    <div className="flex items-center gap-2 px-5 py-3.5 border-b border-gray-100 bg-gray-50/50">
      {React.cloneElement(icon as React.ReactElement<{ className?: string }>, { className: 'w-4 h-4 text-blue-500' })}
      <h2 className="text-sm font-bold text-gray-700">{title}</h2>
    </div>
    <div className="p-5">{children}</div>
  </div>
);

// ─── Actuarial Snapshot Card ──────────────────────────────────────────────────

const ACTUARIAL_MOCK = {
  exposureMonths: 18,
  earnedPremium: 32400,
  totalClaims: 7590,
  lossRatio: 23.4,
  taskCompletionRate: 78,
  renewalProbability: 85,
};

const ActuarialSnapshotCard: React.FC = () => {
  const [expanded, setExpanded] = useState(false);
  const d = ACTUARIAL_MOCK;

  const metrics: { label: string; value: string; accent: string }[] = [
    { label: '暴露月数',           value: `${d.exposureMonths}`,                    accent: 'text-slate-700' },
    { label: '已赚保费（元）',     value: `¥${d.earnedPremium.toLocaleString()}`,    accent: 'text-blue-700' },
    { label: '累计赔付（元）',     value: `¥${d.totalClaims.toLocaleString()}`,      accent: 'text-amber-700' },
    { label: '赔付率（%）',        value: `${d.lossRatio}%`,                         accent: d.lossRatio > 80 ? 'text-red-600' : 'text-emerald-700' },
    { label: '任务完成率（近90天%）', value: `${d.taskCompletionRate}%`,              accent: d.taskCompletionRate >= 70 ? 'text-blue-700' : 'text-amber-600' },
    { label: '续保概率（%）',      value: `${d.renewalProbability}%`,                accent: d.renewalProbability >= 70 ? 'text-emerald-700' : 'text-red-600' },
  ];

  return (
    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
      {/* Header — always visible, toggles expand */}
      <button
        onClick={() => setExpanded(prev => !prev)}
        className="w-full flex items-center justify-between px-5 py-3.5 border-b border-gray-100 bg-gray-50/50 hover:bg-gray-100/60 transition-colors"
      >
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-blue-500" />
          <h2 className="text-sm font-bold text-gray-700">精算快照</h2>
        </div>

        <div className="flex items-center gap-3">
          {/* Collapsed summary line */}
          {!expanded && (
            <span className="text-xs text-gray-500">
              赔付率 <span className="font-semibold text-gray-700">{d.lossRatio}%</span>
              <span className="mx-1.5 text-gray-300">&middot;</span>
              任务完成率 <span className="font-semibold text-gray-700">{d.taskCompletionRate}%</span>
              <span className="mx-1.5 text-gray-300">&middot;</span>
              续保概率 <span className="font-semibold text-gray-700">{d.renewalProbability}%</span>
            </span>
          )}
          {expanded ? (
            <ChevronUp className="w-4 h-4 text-gray-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-gray-400" />
          )}
        </div>
      </button>

      {/* Expanded body — 6 metric cards in a 3x2 grid */}
      {expanded && (
        <div className="p-5">
          <div className="grid grid-cols-3 gap-3">
            {metrics.map(m => (
              <div
                key={m.label}
                className="rounded-lg bg-slate-50 border border-slate-100 px-4 py-3 text-center"
              >
                <p className="text-[10px] font-semibold text-slate-400 mb-1">{m.label}</p>
                <p className={`text-xl font-black ${m.accent}`}>{m.value}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// ─── Main Component ───────────────────────────────────────────────────────────

const EnrolleeProfilePage: React.FC<Props> = ({ personaKey, onBack, onNavigate }) => {
  const [detail, setDetail] = useState<EnrolleeDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeStage, setActiveStage] = useState<number | null>(null);
  const [eventTypeFilter, setEventTypeFilter] = useState<string>('all');
  const [showSettlementHistory, setShowSettlementHistory] = useState(false);

  const protagonist = isProtagonist(personaKey);

  useEffect(() => {
    if (!protagonist) {
      setLoading(false);
      return;
    }
    setLoading(true);
    getEnrolleeDetail(personaKey).then(d => {
      setDetail(d);
      setLoading(false);
    });
  }, [personaKey, protagonist]);

  if (!protagonist) {
    return <AnonymousSampleNotice personaKey={personaKey} onBack={onBack} />;
  }

  if (loading || !detail) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-gray-400 text-sm">加载档案中…</div>
      </div>
    );
  }

  const {
    statusBar,
    card,
    hgi,
    journeyStages: stages,
    journeyEvents,
    tasks,
    budget,
    latestSettlement: settlement,
    riskAlerts,
    auth,
  } = detail;

  const visibleEvents = journeyEvents.filter(e => {
    const stageMatch = activeStage === null || e.stageId === activeStage;
    const typeMatch = eventTypeFilter === 'all' || e.eventType === eventTypeFilter;
    return stageMatch && typeMatch;
  });

  // ─── Status bar derived values ────────────────────────────────────────────

  const paymentLabel =
    statusBar.paymentStatus === 'clearable' ? '可清算' :
    statusBar.paymentStatus === 'pending'   ? '待清算' : '已阻断';
  const paymentColor =
    statusBar.paymentStatus === 'clearable' ? 'green' :
    statusBar.paymentStatus === 'pending'   ? 'yellow' : 'red';

  const serviceLabel =
    statusBar.serviceStatus === 'active'    ? '在管' :
    statusBar.serviceStatus === 'suspended' ? '暂停' : '已终止';
  const serviceColor = statusBar.serviceStatus === 'active' ? 'blue' : 'gray';

  const traceLabel =
    statusBar.traceStatus === 'pass'    ? 'PASS' :
    statusBar.traceStatus === 'warning' ? '预警' : '失败';
  const traceColor =
    statusBar.traceStatus === 'pass'    ? 'green' :
    statusBar.traceStatus === 'warning' ? 'yellow' : 'red';

  const regulatoryLabel =
    statusBar.regulatoryAlertCount > 0
      ? `⚠ 预警${statusBar.regulatoryAlertCount}`
      : '正常';
  const regulatoryColor = statusBar.regulatoryAlertCount > 0 ? 'orange' : 'green';

  const dataLabel =
    statusBar.dataQuality === 'green'  ? '绿灯' :
    statusBar.dataQuality === 'yellow' ? '黄灯' : '红灯';

  return (
    <div className="min-h-screen bg-gray-50">

      {/* ── Block 0: Sticky top status bar ──────────────────────────────────── */}
      <div className="sticky top-0 z-30 bg-white border-b border-gray-200 shadow-sm">
        <div className="flex items-center justify-between px-6 py-2.5">
          {/* Left: back + name */}
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="flex items-center gap-1.5 text-gray-500 hover:text-gray-800 text-sm"
            >
              <ArrowLeft className="w-4 h-4" />
              返回列表
            </button>
            <span className="text-gray-300">|</span>
            <span className="font-bold text-gray-800">{card.name}</span>
            <span className="text-gray-400 text-sm">{card.insuranceType}</span>
          </div>

          {/* Center: 5 status chips */}
          <div className="flex items-center gap-2">
            <StatusChip label="支付" value={paymentLabel}    color={paymentColor} />
            <StatusChip label="服务" value={serviceLabel}    color={serviceColor} />
            <StatusChip label="追溯" value={traceLabel}      color={traceColor} />
            <StatusChip label="监管" value={regulatoryLabel} color={regulatoryColor} />
            <StatusChip label="数据" value={dataLabel}       color={statusBar.dataQuality} />
          </div>

          {/* Right: action buttons */}
          <div className="flex items-center gap-2">
            <ActionBtn label="创建任务" icon={<Plus />}         onClick={() => alert('创建任务功能即将上线')} />
            <ActionBtn label="发起转诊" icon={<ArrowRight />}   onClick={() => onNavigate('med-workorders')} />
            <ActionBtn label="导出摘要" icon={<Download />}     onClick={() => alert('导出摘要功能即将上线')} />
            <ActionBtn label="查看工单" icon={<ClipboardList />} onClick={() => onNavigate('med-workorders')} />
          </div>
        </div>
      </div>

      {/* ── Two-column body ──────────────────────────────────────────────────── */}
      <div className="flex gap-6 px-6 py-6">

        {/* ── Left main content ─────────────────────────────────────────────── */}
        <div className="flex-1 min-w-0 space-y-5">

          {/* ── Block 1: Personal index card ───────────────────────────────── */}
          <SectionCard title="个人主索引卡" icon={<FileText />}>
            <div className="flex gap-6">
              {/* Avatar + basics */}
              <div className="flex items-start gap-4">
                <div className={`w-14 h-14 rounded-full flex items-center justify-center text-xl font-black text-white shrink-0 ${
                  card.gender === '女' ? 'bg-pink-400' : 'bg-blue-400'
                }`}>
                  {card.name.charAt(0)}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xl font-black text-gray-900">{card.name}</span>
                    <span className="text-gray-400 text-sm">
                      {card.gender}&nbsp;&nbsp;{calcAge(card.birthDate)}
                    </span>
                  </div>
                  <div className="text-xs text-gray-500 mt-1 space-y-0.5">
                    <div>
                      证件: <span className="font-mono text-gray-700">{card.idMasked}</span>
                      &nbsp;&nbsp;|&nbsp;&nbsp;MPI: <span className="font-mono text-blue-600">{card.mpi}</span>
                    </div>
                    <div>参保地: {displayText(card.insuranceRegion)}&nbsp;&nbsp;|&nbsp;&nbsp;险种: {card.insuranceType}</div>
                    <div>地址: {card.address}&nbsp;&nbsp;({card.communityGrid})</div>
                  </div>
                </div>
              </div>

              {/* Affiliation */}
              <div className="flex-1 border-l border-gray-100 pl-6 text-xs text-gray-600 space-y-1.5">
                {([
                  ['医共体',   card.medicalCommunity],
                  ['归属机构', card.primaryClinic],
                  ['家医团队', card.teamName],
                  ['责任医生', card.doctorName],
                ] as [string, string | null][]).map(([lbl, val]) => (
                  <div key={lbl} className="flex gap-2">
                    <span className="text-gray-400 w-16 shrink-0">{lbl}</span>
                    <span className="font-medium text-gray-800">{displayText(val)}</span>
                  </div>
                ))}
              </div>

              {/* Tags + meta */}
              <div className="border-l border-gray-100 pl-6 space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {card.tags.map(t => (
                    <span
                      key={t}
                      className="px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-100 rounded-full text-xs font-medium"
                    >
                      {t}
                    </span>
                  ))}
                  {card.isLtcEligible && (
                    <span className="px-2 py-0.5 bg-purple-50 text-purple-700 border border-purple-100 rounded-full text-xs font-bold">
                      长护
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-gray-400 space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-green-400 inline-block" />
                    身份一致性: OK
                  </div>
                  <div>数据更新: {card.lastUpdatedAt}</div>
                  {card.missingDataCount > 0 && (
                    <div className="text-amber-500">⚠ 缺 {card.missingDataCount} 项数据</div>
                  )}
                </div>
              </div>
            </div>
          </SectionCard>

          {/* ── Block 2: HGI overview ───────────────────────────────────────── */}
          <SectionCard title="健康保障总览（HGI）" icon={<Activity />}>
            <div className="flex gap-6 items-start">
              {/* Score cards */}
              <div className="flex gap-3 shrink-0">
                <ScoreCard label="HGI 综合" value={hgi.hgiScore} color="bg-blue-600 text-white" />
                <ScoreCard label="H 健康分" value={hgi.hScore}   color="bg-emerald-500 text-white" />
                <ScoreCard label="P 保障分" value={hgi.pScore}   color="bg-violet-500 text-white" />
                <div className="text-center px-4 py-3 rounded-xl bg-amber-50 border border-amber-200">
                  <p className="text-[10px] font-bold text-amber-600 mb-0.5">分层</p>
                  <p className="text-2xl font-black text-amber-700">{hgi.riskLevel}</p>
                </div>
              </div>

              {/* Trend sparkline */}
              <div className="flex-1 border-l border-gray-100 pl-6">
                <div className="text-xs text-gray-500 mb-2">
                  近4期趋势
                  <span className={`ml-2 text-xs font-bold ${
                    hgi.dataQuality === 'green'  ? 'text-green-600' :
                    hgi.dataQuality === 'yellow' ? 'text-amber-500' : 'text-red-500'
                  }`}>
                    {hgi.dataQuality === 'green' ? '🟢' : hgi.dataQuality === 'yellow' ? '🟡' : '🔴'}
                    &nbsp;数据充分度（缺 {hgi.missingItems} 项）
                  </span>
                </div>
                <div className="flex items-end gap-2 h-14">
                  {hgi.trend.map((v, i) => (
                    <div key={i} className="flex flex-col items-center gap-1">
                      <span className="text-xs font-bold text-gray-600">{v}</span>
                      <div
                        className="w-8 rounded-t bg-blue-300"
                        style={{ height: `${(v / 100) * 40}px` }}
                      />
                      <span className="text-[9px] text-gray-400">{hgi.trendLabels[i]}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Top drivers */}
              <div className="border-l border-gray-100 pl-6 min-w-64">
                <p className="text-xs font-semibold text-gray-500 mb-2">Top 驱动因素</p>
                <div className="space-y-2">
                  {hgi.topDrivers.map(d => (
                    <div key={d.rank} className="flex items-center gap-2 text-xs">
                      <span className="w-5 h-5 rounded-full bg-gray-100 text-gray-600 font-bold flex items-center justify-center text-[10px] shrink-0">
                        {d.rank}
                      </span>
                      <span className="text-gray-700 flex-1">{d.description}</span>
                      <span className="text-red-500 font-bold shrink-0">{d.impact}</span>
                    </div>
                  ))}
                </div>
                <div className="flex gap-3 mt-3">
                  <button onClick={() => alert('HGI 评分明细功能即将上线')} className="text-xs text-blue-600 hover:underline">查看明细→</button>
                  <button onClick={() => alert('口径说明文档功能即将上线')} className="text-xs text-blue-600 hover:underline">口径说明→</button>
                </div>
              </div>
            </div>
          </SectionCard>

          {/* ── Block 2.5: Actuarial snapshot ──────────────────────────────── */}
          <ActuarialSnapshotCard />

          {/* ── Block 3: Health journey ─────────────────────────────────────── */}
          <SectionCard title="健康医疗全旅程" icon={<Activity />}>
            {/* Stepper — click to filter by stage, click again to clear */}
            <div className="flex items-center gap-0 mb-4 flex-wrap">
              {stages.map((stage, idx) => (
                <React.Fragment key={stage.id}>
                  <button
                    onClick={() => setActiveStage(activeStage === stage.id ? null : stage.id)}
                    className={`flex flex-col items-center px-4 py-2 rounded-lg transition-all ${
                      activeStage === stage.id
                        ? 'bg-blue-600 text-white shadow-md'
                        : 'hover:bg-gray-100 text-gray-600'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <span className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center ${
                        activeStage === stage.id ? 'bg-white text-blue-600' : 'bg-gray-200 text-gray-600'
                      }`}>
                        {stage.id}
                      </span>
                      <span className="text-xs font-semibold whitespace-nowrap">{stage.name}</span>
                      {stage.hasAlert && <span className="text-orange-400 text-xs">⚠</span>}
                    </div>
                    <span className={`text-[10px] mt-0.5 ${activeStage === stage.id ? 'text-blue-200' : 'text-gray-400'}`}>
                      {stage.eventCount} 条
                    </span>
                  </button>
                  {idx < stages.length - 1 && (
                    <div className="w-6 h-px bg-gray-300 shrink-0" />
                  )}
                </React.Fragment>
              ))}
              {activeStage !== null && (
                <button
                  onClick={() => setActiveStage(null)}
                  className="ml-3 text-xs text-gray-400 hover:text-gray-600 underline"
                >
                  显示全部
                </button>
              )}
            </div>

            {/* Event type filter tabs */}
            <div className="flex gap-1 flex-wrap mb-3">
              {EVENT_TYPE_TABS.map(([type, label]) => (
                <button
                  key={type}
                  onClick={() => setEventTypeFilter(type)}
                  className={`px-2.5 py-1 rounded-full text-xs transition-colors ${
                    eventTypeFilter === type
                      ? 'bg-blue-100 text-blue-700 font-semibold'
                      : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Event table */}
            <div className="overflow-x-auto rounded-lg border border-gray-100">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100">
                    <th className="px-4 py-2 text-left text-[11px] font-semibold text-gray-400 w-20">日期</th>
                    <th className="px-2 py-2 text-left text-[11px] font-semibold text-gray-400 w-20">阶段</th>
                    <th className="px-2 py-2 text-left text-[11px] font-semibold text-gray-400 w-20">类型</th>
                    <th className="px-4 py-2 text-left text-[11px] font-semibold text-gray-400">内容摘要</th>
                    <th className="px-3 py-2 text-left text-[11px] font-semibold text-gray-400 w-32">机构</th>
                    <th className="px-3 py-2 text-left text-[11px] font-semibold text-gray-400 w-20">责任人</th>
                    <th className="px-2 py-2 text-left text-[11px] font-semibold text-gray-400 w-12">证据</th>
                    <th className="px-2 py-2 text-left text-[11px] font-semibold text-gray-400 w-20">操作</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleEvents.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-gray-400 text-xs">
                        暂无符合条件的事件
                      </td>
                    </tr>
                  ) : (
                    visibleEvents.map(evt => (
                      <tr
                        key={evt.id}
                        className={`border-b border-gray-100 hover:bg-gray-50 ${evt.isOffPath ? 'bg-orange-50/30' : ''}`}
                      >
                        {/* Date */}
                        <td className="px-4 py-2.5 text-xs text-gray-500 whitespace-nowrap w-20">
                          {evt.eventDate}
                        </td>

                        {/* Stage label */}
                        <td className="px-2 py-2.5 w-20">
                          <span className="px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded text-[10px]">
                            {evt.stageName}
                          </span>
                        </td>

                        {/* Type chip */}
                        <td className="px-2 py-2.5 w-20">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            EVENT_TYPE_CONFIG[evt.eventType]?.color ?? 'bg-gray-100 text-gray-600'
                          }`}>
                            {EVENT_TYPE_CONFIG[evt.eventType]?.label ?? evt.eventType}
                          </span>
                        </td>

                        {/* Summary */}
                        <td className="px-4 py-2.5 text-sm text-gray-800 max-w-xs">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span>{evt.summary}</span>
                            {evt.isOffPath && (
                              <span className="px-1.5 py-0.5 bg-orange-100 text-orange-600 rounded text-[10px] font-bold shrink-0">
                                路径外⚠
                              </span>
                            )}
                            {evt.ruleAlert && (
                              <span className="px-1.5 py-0.5 bg-red-100 text-red-600 rounded text-[10px] font-bold shrink-0">
                                {evt.ruleAlert}
                              </span>
                            )}
                          </div>
                          {(evt.icdCode || evt.catalogCode) && (
                            <div className="text-[10px] text-gray-400 mt-0.5">
                              {evt.icdCode && <span>ICD: {evt.icdCode}</span>}
                              {evt.catalogCode && (
                                <span className="ml-2">目录: {evt.catalogCode} {evt.catalogName}</span>
                              )}
                            </div>
                          )}
                        </td>

                        {/* Institution */}
                        <td className="px-3 py-2.5 text-xs text-gray-500 w-32">
                          {evt.institution ?? '—'}
                        </td>

                        {/* Responsible */}
                        <td className="px-3 py-2.5 text-xs text-gray-500 w-20">
                          {evt.responsible ?? '—'}
                        </td>

                        {/* Evidence */}
                        <td className="px-2 py-2.5 w-12">
                          {evt.hasEvidence ? (
                            <button
                              onClick={() => alert('证据预览功能即将上线')}
                              className="px-1.5 py-0.5 bg-blue-50 text-blue-600 border border-blue-200 rounded text-[10px] hover:bg-blue-100"
                            >
                              ▣
                            </button>
                          ) : (
                            <span className="text-gray-300 text-[10px]">—</span>
                          )}
                        </td>

                        {/* Linked actions */}
                        <td className="px-2 py-2.5 w-20">
                          {evt.linkedSettlement && (
                            <button
                              onClick={() => onNavigate('payment-ledger')}
                              className="text-[10px] text-emerald-600 hover:underline block"
                            >
                              →结算
                            </button>
                          )}
                          {evt.ruleAlert && (
                            <button
                              onClick={() => onNavigate('med-workorders')}
                              className="text-[10px] text-red-600 hover:underline block"
                            >
                              →风控
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </SectionCard>

          {/* ── Block 4: Tasks ──────────────────────────────────────────────── */}
          <SectionCard title="当前服务与任务" icon={<CheckSquare />}>
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm text-gray-500">
                待办 ({tasks.filter(t => t.status === 'pending').length})
              </span>
              <button onClick={() => alert('创建任务功能即将上线')} className="flex items-center gap-1 text-xs text-blue-600 hover:underline">
                <Plus className="w-3.5 h-3.5" /> 创建任务
              </button>
            </div>

            <div className="space-y-2">
              {tasks.map(task => (
                <div
                  key={task.id}
                  className={`flex items-start gap-3 p-3 rounded-xl border ${
                    task.priority === 'high'   ? 'border-red-200 bg-red-50/30' :
                    task.priority === 'medium' ? 'border-amber-200 bg-amber-50/30' :
                    'border-gray-200 bg-gray-50/30'
                  }`}
                >
                  {/* Priority badge */}
                  <span className={`mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                    task.priority === 'high'   ? 'bg-red-100 text-red-600' :
                    task.priority === 'medium' ? 'bg-amber-100 text-amber-600' :
                    'bg-gray-100 text-gray-500'
                  }`}>
                    {task.priority === 'high' ? '高' : task.priority === 'medium' ? '中' : '低'}
                  </span>

                  {/* Task content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-gray-800">{task.title}</span>
                      <span className="px-1.5 py-0.5 bg-gray-100 text-gray-500 rounded text-[10px]">
                        {task.stageName}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 mt-1 text-[11px] text-gray-400 flex-wrap">
                      <span>截止 <span className="text-gray-600 font-medium">{task.deadline}</span></span>
                      <span>负责人: {task.owner}</span>
                      <span className={`px-1 rounded ${
                        task.source === '规则'   ? 'bg-blue-50 text-blue-500' :
                        task.source === 'AI随访' ? 'bg-purple-50 text-purple-500' :
                        'bg-gray-50 text-gray-500'
                      }`}>
                        {task.source}
                      </span>
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div className="flex gap-1 shrink-0">
                    {(['领取', '指派', '完成', '备注'] as const).map(action => (
                      <button
                        key={action}
                        className="px-2 py-1 border border-gray-200 rounded text-xs text-gray-500 hover:bg-gray-100 hover:text-gray-800 transition-colors"
                      >
                        {action}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </SectionCard>

          {/* ── Block 5: Budget & Settlement ────────────────────────────────── */}
          <SectionCard title="保障与费用" icon={<DollarSign />}>
            <div className="grid grid-cols-2 gap-4 mb-4">
              {/* Budget card */}
              <div className="bg-blue-50 rounded-xl p-4 border border-blue-100">
                <p className="text-xs font-bold text-blue-700 mb-3">年度预算</p>
                <div className="space-y-1.5">
                  {([
                    ['年度预算',                                     formatCurrency(budget.annualBudget)],
                    [`已预付(${formatPercent(budget.prepaidRate)})`, formatCurrency(budget.prepaid)],
                    ['绩效保留',                                     formatCurrency(budget.performanceHold)],
                    ['已发生费用',                                   formatCurrency(budget.actualCost)],
                  ] as [string, string][]).map(([lbl, val]) => (
                    <div key={lbl} className="flex justify-between">
                      <span className="text-blue-600 text-xs">{lbl}</span>
                      <span className="font-bold text-blue-800 text-xs">{val}</span>
                    </div>
                  ))}
                  <div className="flex justify-between border-t border-blue-200 pt-1.5 mt-1.5">
                    <span className="text-blue-600 text-xs font-semibold">预计结余</span>
                    <span className={`font-black text-sm ${
                      budget.projectedBalance === null || budget.projectedBalance === undefined
                        ? 'text-gray-400'
                        : budget.projectedBalance >= 0 ? 'text-green-600' : 'text-red-500'
                    }`}>
                      {formatCurrency(budget.projectedBalance)}
                    </span>
                  </div>
                </div>
                {budget.deductionPoints.length > 0 && (
                  <div className="mt-2">
                    <button className="text-[10px] text-blue-500 hover:underline">
                      查看扣分点({budget.deductionPoints.length})→
                    </button>
                  </div>
                )}
              </div>

              {/* Settlement card */}
              <div className="bg-emerald-50 rounded-xl p-4 border border-emerald-100">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-bold text-emerald-700">最近结算单</p>
                  <span className="text-[10px] font-mono text-emerald-600">{settlement.settlementId}</span>
                </div>
                <div className="space-y-1.5">
                  {([
                    ['总费用',   `¥${settlement.totalCost.toLocaleString()}`],
                    ['医保支付', `¥${settlement.insurancePaid.toLocaleString()}`],
                    ['商保支付', `¥${settlement.commercialPaid.toLocaleString()}`],
                    ['个人自付', `¥${settlement.selfPay.toLocaleString()}`],
                    ['自费',     `¥${settlement.outOfPocket.toLocaleString()}`],
                  ] as [string, string][]).map(([lbl, val]) => (
                    <div key={lbl} className="flex justify-between">
                      <span className="text-emerald-600 text-xs">{lbl}</span>
                      <span className="font-bold text-emerald-800 text-xs">{val}</span>
                    </div>
                  ))}
                  <div className="flex items-center justify-between border-t border-emerald-200 pt-1.5 mt-1.5">
                    <span className="text-emerald-600 text-xs">状态</span>
                    <span className={`text-xs font-bold ${
                      settlement.status === 'ok'       ? 'text-green-600' :
                      settlement.status === 'reversed' ? 'text-red-500' : 'text-amber-500'
                    }`}>
                      {settlement.status === 'ok'       ? '✓ OK（无冲正）' :
                       settlement.status === 'reversed' ? '已冲正' : '待确认'}
                    </span>
                  </div>
                </div>
                <div className="flex gap-2 mt-3">
                  <button className="text-[10px] text-emerald-600 hover:underline">下载凭证</button>
                  <button
                    className="text-[10px] text-emerald-600 hover:underline"
                    onClick={() => setShowSettlementHistory(!showSettlementHistory)}
                  >
                    查看历史▼
                  </button>
                </div>
              </div>
            </div>

            {/* Settlement history (collapsible) */}
            {showSettlementHistory && (
              <div className="mb-4 p-3 bg-gray-50 rounded-xl border border-gray-200">
                <p className="text-xs text-gray-500">历史结算单（演示占位）</p>
              </div>
            )}

            {/* Fund flow */}
            <div className="bg-gray-50 rounded-xl p-3 border border-gray-200">
              <p className="text-xs font-semibold text-gray-500 mb-2">资金流（本次结算）</p>
              <div className="flex items-center gap-2 flex-wrap">
                {settlement.fundFlow.map((f, i) => (
                  <React.Fragment key={f.institution}>
                    <div className="text-center">
                      <div className="text-xs font-bold text-gray-700">{f.institution}</div>
                      <div className="text-sm font-black text-blue-600">¥{f.amount.toLocaleString()}</div>
                    </div>
                    {i < settlement.fundFlow.length - 1 && (
                      <ArrowRight className="w-4 h-4 text-gray-300 shrink-0" />
                    )}
                  </React.Fragment>
                ))}
              </div>
              <div className="text-[10px] text-gray-400 mt-2">
                对账状态: ✓ OK&nbsp;&nbsp;|&nbsp;&nbsp;冲正记录: 无
              </div>
            </div>
          </SectionCard>

          {/* ── Block 6: Auth & Contract ────────────────────────────────────── */}
          <SectionCard title="授权与签约" icon={<ShieldCheck />}>
            <div className="grid grid-cols-2 gap-6">
              {/* Contract info */}
              <div className="space-y-2">
                <div className="flex gap-3">
                  <span className="text-gray-400 w-20 shrink-0 text-xs">合同编号</span>
                  <span className="font-mono text-blue-600 text-xs">{displayText(auth.contractId)}</span>
                </div>
                <div className="flex gap-3">
                  <span className="text-gray-400 w-20 shrink-0 text-xs">合同状态</span>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                    auth.contractStatus === 'active'    ? 'bg-green-100 text-green-700' :
                    auth.contractStatus === 'suspended' ? 'bg-amber-100 text-amber-700' :
                    auth.contractStatus === 'expired'   ? 'bg-gray-100 text-gray-500' :
                    'bg-gray-100 text-gray-400'
                  }`}>
                    {auth.contractStatus === 'active'    ? '生效中' :
                     auth.contractStatus === 'suspended' ? '已暂停' :
                     auth.contractStatus === 'expired'   ? '已过期' : '暂无数据'}
                  </span>
                </div>
                <div className="flex gap-3">
                  <span className="text-gray-400 w-20 shrink-0 text-xs">服务包</span>
                  <span className="font-mono text-gray-700 text-xs">{displayText(auth.servicePackage)}</span>
                </div>
                <div className="flex gap-3">
                  <span className="text-gray-400 w-20 shrink-0 text-xs">人脸核身</span>
                  <span className={`text-xs font-semibold ${
                    auth.faceAuthPassed === true ? 'text-green-600' :
                    auth.faceAuthPassed === false ? 'text-red-500' : 'text-gray-400'
                  }`}>
                    {auth.faceAuthPassed === true ? `✓ 通过（${displayText(auth.faceAuthDate)}）` :
                     auth.faceAuthPassed === false ? '✗ 未通过' : '暂无数据'}
                  </span>
                </div>
              </div>

              {/* Auth matrix */}
              <div>
                <p className="text-xs font-semibold text-gray-500 mb-2">授权矩阵</p>
                <div className="space-y-1.5">
                  {auth.authorizations.map(a => (
                    <div key={a.type} className="flex items-center justify-between">
                      <span className="text-xs text-gray-600">{a.type}</span>
                      <div className="flex items-center gap-1.5">
                        <span className={`text-xs font-bold ${
                          a.status === 'granted' ? 'text-green-600' :
                          a.status === 'partial' ? 'text-amber-500' :
                          a.status === 'denied' ? 'text-red-500' : 'text-gray-400'
                        }`}>
                          {a.status === 'granted' ? '✓ 已授权' :
                           a.status === 'partial'  ? '⚠ 部分授权' :
                           a.status === 'denied'   ? '✗ 未授权' : '暂无数据'}
                        </span>
                        {a.note && <span className="text-[10px] text-gray-400">({a.note})</span>}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Document links */}
            <div className="flex gap-4 mt-4 pt-3 border-t border-gray-100">
              <button
                onClick={() => alert('知情同意书预览功能即将上线')}
                className="text-xs text-blue-600 hover:underline flex items-center gap-1"
              >
                <FileText className="w-3.5 h-3.5" /> 查看知情同意
              </button>
              <button
                onClick={() => alert('隐私授权书预览功能即将上线')}
                className="text-xs text-blue-600 hover:underline flex items-center gap-1"
              >
                <FileText className="w-3.5 h-3.5" /> 查看隐私授权
              </button>
            </div>
          </SectionCard>

        </div>

        {/* ── Right sticky sidebar ─────────────────────────────────────────── */}
        <div className="w-72 shrink-0">
          <div className="sticky top-16 space-y-4">

            {/* A. Budget summary */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
              <p className="text-xs font-bold text-gray-700 mb-3 flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5 text-blue-500" /> 预算摘要
              </p>
              <div className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span className="text-gray-400">年度预算</span>
                  <span className="font-bold">{formatCurrency(budget.annualBudget)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">已发生</span>
                  <span className="font-bold text-blue-600">{formatCurrency(budget.actualCost)}</span>
                </div>
                {/* Progress bar */}
                <div className="w-full bg-gray-100 rounded-full h-1.5 overflow-hidden mt-1">
                  <div
                    className={`h-full rounded-full ${
                      budget.actualCost !== null && budget.annualBudget && budget.actualCost / budget.annualBudget > 0.9
                        ? 'bg-red-400'
                        : 'bg-blue-400'
                    }`}
                    style={{
                      width: `${budget.actualCost !== null && budget.annualBudget
                        ? Math.min((budget.actualCost / budget.annualBudget) * 100, 100)
                        : 0}%`,
                    }}
                  />
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">预计结余</span>
                  <span className={`font-black ${
                    budget.projectedBalance === null || budget.projectedBalance === undefined
                      ? 'text-gray-400'
                      : budget.projectedBalance >= 0 ? 'text-green-600' : 'text-red-500'
                  }`}>
                    {formatCurrency(budget.projectedBalance)}
                  </span>
                </div>
              </div>
              <button className="text-[10px] text-blue-500 hover:underline mt-2 block">
                查看扣分点→
              </button>
            </div>

            {/* B. Settlement summary */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-4">
              <p className="text-xs font-bold text-gray-700 mb-3 flex items-center gap-1.5">
                <Receipt className="w-3.5 h-3.5 text-emerald-500" /> 结算摘要
              </p>
              <div className="space-y-1 text-xs">
                <div className="text-[10px] font-mono text-gray-400">{settlement.settlementId}</div>
                <div className="flex justify-between">
                  <span className="text-gray-400">总费用</span>
                  <span className="font-bold">¥{settlement.totalCost.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">医保</span>
                  <span className="text-blue-600 font-bold">¥{settlement.insurancePaid.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">个人自付</span>
                  <span className="text-amber-600 font-bold">¥{settlement.selfPay.toLocaleString()}</span>
                </div>
                <div className="flex items-center justify-between mt-1 pt-1 border-t border-gray-100">
                  <span className="text-gray-400">状态</span>
                  <span className="text-green-600 font-bold text-[10px]">✓ 无冲正</span>
                </div>
              </div>
              <div className="flex gap-2 mt-2">
                <button className="text-[10px] text-emerald-600 hover:underline">下载凭证</button>
                <button className="text-[10px] text-emerald-600 hover:underline">查看资金流</button>
              </div>
            </div>

            {/* C. Regulatory alerts */}
            {riskAlerts.length > 0 && (
              <div className="bg-orange-50 rounded-xl border border-orange-200 shadow-sm p-4">
                <p className="text-xs font-bold text-orange-700 mb-3 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  监管预警 ({riskAlerts.length})
                </p>
                <div className="space-y-3">
                  {riskAlerts.map(alert => (
                    <div key={alert.alertId} className="space-y-1 text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-orange-600 font-bold">{alert.ruleCode}</span>
                        <span className={`px-1 py-0.5 rounded text-[10px] font-bold ${
                          alert.level === 'critical' ? 'bg-red-100 text-red-600' : 'bg-orange-100 text-orange-600'
                        }`}>
                          {alert.level === 'critical' ? 'Critical' : 'Warning'}
                        </span>
                      </div>
                      <p className="text-orange-700 leading-relaxed">{alert.description}</p>
                      <div className="flex justify-between text-[10px] text-orange-500">
                        <span>处置: {alert.onHold ? 'Hold' : 'No Hold'}</span>
                        <span>SLA: {alert.slaDeadline}</span>
                      </div>
                      {alert.workOrderId && (
                        <button
                          className="text-[10px] text-orange-600 hover:underline"
                          onClick={() => onNavigate('med-workorders')}
                        >
                          查看工单 {alert.workOrderId} →
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>
        </div>

      </div>
    </div>
  );
};

export default EnrolleeProfilePage;
