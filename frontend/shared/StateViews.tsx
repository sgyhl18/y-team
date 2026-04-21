import React from 'react';
import { AlertTriangle, Inbox, Loader2 } from 'lucide-react';

export const EMPTY_MESSAGES = {
  patient: {
    health: '暂无健康数据',
    benefits: '暂无权益记录',
    coverage: '暂无保障信息',
    recommendations: '暂无推荐服务',
    milestones: '暂无健康里程碑',
    weeklyReport: '暂无本周健康报告',
  },
  doctor: {
    patients: '暂无患者数据',
    tasks: '暂无待办任务',
    performance: '暂无绩效数据',
  },
  caregiver: {
    carePlans: '暂无照护计划',
    serviceRecords: '暂无服务记录',
  },
  admin: {
    lists: '当前无数据（试点阶段）',
    stats: '暂无统计数据（试点阶段）',
    configs: '暂未配置',
  },
} as const;

export function LoadingView({ text = '加载中...' }: { text?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-gray-400">
      <Loader2 className="w-8 h-8 animate-spin mb-2" />
      <span className="text-sm">{text}</span>
    </div>
  );
}

export function ErrorView({ text = '数据加载失败，请刷新重试' }: { text?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-gray-400">
      <AlertTriangle className="w-8 h-8 mb-2 text-red-300" />
      <span className="text-sm">{text}</span>
    </div>
  );
}

export function EmptyView({ text = '暂无数据' }: { text?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-gray-400">
      <Inbox className="w-8 h-8 mb-2" />
      <span className="text-sm">{text}</span>
    </div>
  );
}

export function StateContainer({
  loading,
  error,
  empty,
  children,
  loadingText,
  errorText,
  emptyText,
}: {
  loading: boolean;
  error: boolean;
  empty: boolean;
  children: React.ReactNode;
  loadingText?: string;
  errorText?: string;
  emptyText?: string;
}) {
  if (loading) return <LoadingView text={loadingText} />;
  if (error) return <ErrorView text={errorText} />;
  if (empty) return <EmptyView text={emptyText} />;
  return <>{children}</>;
}
