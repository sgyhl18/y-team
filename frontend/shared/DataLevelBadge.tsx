import React from 'react';

export type DataLevel = 'real' | 'seed' | 'simulated';

const levelConfig: Record<DataLevel, { label: string; bg: string; text: string; border: string }> = {
  real: {
    label: '真实数据',
    bg: 'bg-emerald-50',
    text: 'text-emerald-600',
    border: 'border-emerald-200',
  },
  seed: {
    label: '试点数据',
    bg: 'bg-blue-50',
    text: 'text-blue-600',
    border: 'border-blue-200',
  },
  simulated: {
    label: '模拟数据',
    bg: 'bg-slate-100',
    text: 'text-slate-500',
    border: 'border-slate-200',
  },
};

export const isSeedMode = () => import.meta.env.VITE_DATA_MODE !== 'production';

export function DataLevelBadge({ level }: { level: DataLevel }) {
  if (!isSeedMode()) return null;
  const config = levelConfig[level];
  return (
    <span className={`inline-flex items-center px-2 py-0.5 text-[10px] font-bold border rounded-lg ${config.bg} ${config.text} ${config.border}`}>
      {config.label}
    </span>
  );
}

export function SimulatedDataBanner({ text = '模拟经营分析（非真实业务数据）' }: { text?: string }) {
  if (!isSeedMode()) return null;
  return (
    <div className="mx-4 mb-3 p-2 bg-slate-50 border border-slate-200 rounded-lg">
      <span className="text-xs text-slate-500 font-bold">{text}</span>
    </div>
  );
}
