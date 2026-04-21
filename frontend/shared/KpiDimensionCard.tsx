import React from 'react';
import { Award, CircleAlert, Trophy } from 'lucide-react';

export interface KpiDimensionItemView {
  metricCode: string;
  metricName: string;
  weight: number;
  rawRate: number | null;
  weightedScore: number;
  numerator: number | null;
  denominator: number | null;
  detail: string | null;
}

interface KpiDimensionCardProps {
  items: KpiDimensionItemView[];
  totalScore: number;
  activeWeight: number;
  tier: string;
  rank?: number | null;
  totalDoctors?: number | null;
  maturity?: string | null;
  mode: string;
}

type ParsedB3 = {
  evidenceRate: number | null;
  evidenceScore: number;
  satisfactionStatus: string;
  suspendedWeight: number;
};

type ParsedB5 = {
  bpControlRate: number | null;
  hba1cControlRate: number | null;
  readmitRate: number | null;
  enabledWeight: number;
  suspendedWeight: number;
  status: string;
};

const TIER_TONE: Record<string, string> = {
  A: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  B: 'bg-blue-50 text-blue-700 border-blue-200',
  C: 'bg-amber-50 text-amber-700 border-amber-200',
  D: 'bg-red-50 text-red-700 border-red-200',
};

const MATURITY_TONE: Record<string, string> = {
  HIGH: 'text-emerald-600',
  MEDIUM: 'text-amber-600',
  LOW: 'text-slate-400',
};

function pct(rate: number | null | undefined): string {
  if (rate == null) return '--';
  return `${Math.round(rate * 100)}%`;
}

function barWidth(rate: number | null | undefined): string {
  if (rate == null) return '0%';
  return `${Math.max(0, Math.min(100, rate * 100))}%`;
}

function parseJson<T>(detail: string | null, fallback: T): T {
  if (!detail) return fallback;
  try {
    return { ...fallback, ...JSON.parse(detail) };
  } catch {
    return fallback;
  }
}

function parseB3Detail(detail: string | null): ParsedB3 {
  return parseJson(detail, {
    evidenceRate: null,
    evidenceScore: 0,
    satisfactionStatus: 'SUSPENDED',
    suspendedWeight: 8,
  });
}

function parseB5Detail(detail: string | null): ParsedB5 {
  return parseJson(detail, {
    bpControlRate: null,
    hba1cControlRate: null,
    readmitRate: null,
    enabledWeight: 0,
    suspendedWeight: 10,
    status: 'SUSPENDED',
  });
}

function NormalMetricRow({ item }: { item: KpiDimensionItemView }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-sm font-black text-slate-900">{item.metricName}</div>
          <div className="mt-1 text-[11px] text-slate-400">{item.metricCode} · 权重 {item.weight}%</div>
        </div>
        <div className="text-right">
          <div className="text-lg font-black text-slate-900">{item.weightedScore.toFixed(1)}</div>
          <div className="text-[11px] text-slate-400">加权得分</div>
        </div>
      </div>
      <div className="mt-3 h-2 rounded-full bg-slate-100">
        <div className="h-2 rounded-full bg-blue-500" style={{ width: barWidth(item.rawRate) }} />
      </div>
      <div className="mt-2 flex items-center justify-between text-[11px]">
        <span className="font-bold text-slate-600">{pct(item.rawRate)}</span>
        <span className="text-slate-400">
          {item.numerator ?? '--'} / {item.denominator ?? '--'}
        </span>
      </div>
    </div>
  );
}

function B3MetricRow({ item }: { item: KpiDimensionItemView }) {
  const detail = parseB3Detail(item.detail);
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-sm font-black text-slate-900">{item.metricName}</div>
          <div className="mt-1 text-[11px] text-slate-400">{item.metricCode} · 权重 {item.weight}%</div>
        </div>
        <div className="text-right">
          <div className="text-lg font-black text-slate-900">{item.weightedScore.toFixed(1)}</div>
          <div className="text-[11px] text-slate-400">当前计分</div>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        <div>
          <div className="mb-1 flex items-center justify-between text-[11px]">
            <span className="font-bold text-slate-700">证据链合规 12%</span>
            <span className="text-slate-500">{pct(detail.evidenceRate)}</span>
          </div>
          <div className="h-2 rounded-full bg-slate-100">
            <div className="h-2 rounded-full bg-emerald-500" style={{ width: barWidth(detail.evidenceRate) }} />
          </div>
        </div>
        <div>
          <div className="mb-1 flex items-center justify-between text-[11px]">
            <span className="font-bold text-slate-400">满意度 8%</span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
              暂未启用
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-100" />
          <div className="mt-1 text-[11px] text-slate-400">评价系统未上线，当前挂起 {detail.suspendedWeight}% 权重</div>
        </div>
      </div>
    </div>
  );
}

function SubMetric({
  label,
  rate,
  emptyReason,
}: {
  label: string;
  rate: number | null;
  emptyReason: string;
}) {
  const empty = rate == null;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-[11px]">
        <span className={`font-bold ${empty ? 'text-slate-400' : 'text-slate-700'}`}>{label}</span>
        <span className={empty ? 'text-slate-400' : 'text-slate-500'}>
          {empty ? emptyReason : pct(rate)}
        </span>
      </div>
      <div className="h-2 rounded-full bg-slate-100">
        {!empty && <div className="h-2 rounded-full bg-blue-500" style={{ width: barWidth(rate) }} />}
      </div>
    </div>
  );
}

function B5MetricRow({ item }: { item: KpiDimensionItemView }) {
  const detail = parseB5Detail(item.detail);
  return (
    <div className="rounded-2xl border border-slate-100 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-sm font-black text-slate-900">{item.metricName}</div>
          <div className="mt-1 text-[11px] text-slate-400">{item.metricCode} · 权重 {item.weight}%</div>
        </div>
        <div className="text-right">
          <div className="text-lg font-black text-slate-900">{item.weightedScore.toFixed(1)}</div>
          <div className="text-[11px] text-slate-400">当前计分</div>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        <SubMetric label="血压达标 4%" rate={detail.bpControlRate} emptyReason="暂无数据（未接入检验系统）" />
        <SubMetric label="HbA1c 达标 3%" rate={detail.hba1cControlRate} emptyReason="暂无数据（未接入检验系统）" />
        <SubMetric label="再入院率 3%" rate={detail.readmitRate == null ? null : 1 - detail.readmitRate} emptyReason="暂无数据（未接入住院系统）" />
      </div>

      <div className="mt-3 text-[11px] text-slate-400">
        已启用权重 {detail.enabledWeight}% / 挂起权重 {detail.suspendedWeight}%
      </div>
    </div>
  );
}

export function KpiDimensionCard({
  items,
  totalScore,
  activeWeight,
  tier,
  rank,
  totalDoctors,
  maturity,
  mode,
}: KpiDimensionCardProps) {
  const tierTone = TIER_TONE[tier] ?? 'bg-slate-50 text-slate-700 border-slate-200';
  const rankingMature = activeWeight >= 80;

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-slate-100 bg-white p-5 shadow-sm">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-slate-400">KPI 总览</div>
            <div className="mt-2 flex items-end gap-2">
              <span className="text-4xl font-black text-slate-900">{totalScore.toFixed(1)}</span>
              <span className="pb-1 text-sm text-slate-400">分</span>
            </div>
          </div>
          <div className={`rounded-2xl border px-3 py-2 text-sm font-black ${tierTone}`}>{tier || '--'} 档</div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
          <div className="rounded-2xl bg-slate-50 p-3">
            <div className="text-[11px] text-slate-400">可用权重</div>
            <div className="mt-1 text-base font-black text-slate-900">{activeWeight}/100</div>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3">
            <div className="text-[11px] text-slate-400">模式</div>
            <div className="mt-1 text-base font-black text-slate-900">{mode}</div>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3">
            <div className="text-[11px] text-slate-400">排名</div>
            <div className={`mt-1 flex items-center gap-1 text-base font-black ${rankingMature ? 'text-slate-900' : 'text-slate-400'}`}>
              <Trophy className="h-4 w-4" />
              {rank && totalDoctors ? `#${rank}/${totalDoctors}` : '--'}
            </div>
          </div>
          <div className="rounded-2xl bg-slate-50 p-3">
            <div className="text-[11px] text-slate-400">口径成熟度</div>
            <div className={`mt-1 text-base font-black ${MATURITY_TONE[maturity ?? 'LOW'] ?? 'text-slate-400'}`}>
              {maturity ?? 'LOW'}
            </div>
          </div>
        </div>

        {!rankingMature && (
          <div className="mt-4 flex items-start gap-2 rounded-2xl border border-amber-100 bg-amber-50 p-3 text-[11px] text-amber-700">
            <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>当前可用权重低于 80，口径未成熟，不参与正式排名比较。</span>
          </div>
        )}
      </div>

      {items.map((item) => {
        if (item.metricCode === 'b3') return <B3MetricRow key={item.metricCode} item={item} />;
        if (item.metricCode === 'b5') return <B5MetricRow key={item.metricCode} item={item} />;
        return <NormalMetricRow key={item.metricCode} item={item} />;
      })}

      <div className="rounded-2xl border border-blue-100 bg-blue-50 p-4 text-[12px] text-blue-700">
        <div className="flex items-center gap-2 font-bold">
          <Award className="h-4 w-4" />
          口径说明
        </div>
        <div className="mt-2 space-y-1 text-[11px] text-blue-600">
          <div>当前为影子评估，不关联真实支付。</div>
          <div>总分已按可用权重折算到百分制；挂起项会明确标记为“暂未启用”或“暂无数据”。</div>
        </div>
      </div>
    </div>
  );
}

export default KpiDimensionCard;
