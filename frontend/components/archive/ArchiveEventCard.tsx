import React from 'react';
import { ArrowRight, CalendarDays, ChevronRight, Coins, FileHeart, Link2, ShieldCheck } from 'lucide-react';
import { ArchiveEvent } from './useArchiveData';
import { Page } from '../../types';

interface ArchiveEventCardProps {
  event: ArchiveEvent;
  showAssociations: boolean;
  onNavigatePage?: (page: Page) => void;
}

const TYPE_THEME: Record<string, { dot: string; border: string; tag: string; label: string }> = {
  inpatient: { dot: 'bg-red-500', border: 'border-red-100 ring-1 ring-red-50', tag: 'bg-red-50 text-red-700', label: '住院' },
  chronic_special: { dot: 'bg-emerald-500', border: 'border-emerald-100', tag: 'bg-emerald-50 text-emerald-700', label: '门慢特' },
  outpatient: { dot: 'bg-blue-500', border: 'border-blue-100', tag: 'bg-blue-50 text-blue-700', label: '门诊' },
  ltc: { dot: 'bg-purple-500', border: 'border-purple-100', tag: 'bg-purple-50 text-purple-700', label: '长护' },
  exam: { dot: 'bg-green-500', border: 'border-green-100', tag: 'bg-green-50 text-green-700', label: '体检' },
  referral: { dot: 'bg-amber-500', border: 'border-amber-100', tag: 'bg-amber-50 text-amber-700', label: '转诊' },
  caregap_closed: { dot: 'bg-teal-500', border: 'border-teal-100', tag: 'bg-teal-50 text-teal-700', label: '闭环' },
};

const ASSOCIATION_TONE: Record<string, string> = {
  gray: 'border-slate-200 bg-slate-50 text-slate-600',
  purple: 'border-purple-200 bg-purple-50 text-purple-700',
  amber: 'border-amber-200 bg-amber-50 text-amber-700',
  green: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  blue: 'border-blue-200 bg-blue-50 text-blue-700',
  red: 'border-rose-200 bg-rose-50 text-rose-700',
};

const formatAmount = (amount?: number) => (amount ?? 0).toLocaleString();

const formatShort = (date: string) => {
  if (!date) return '--';
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return date;
  return `${parsed.getMonth() + 1}/${parsed.getDate()}`;
};

const ArchiveEventCard: React.FC<ArchiveEventCardProps> = ({ event, showAssociations, onNavigatePage }) => {
  const theme = TYPE_THEME[event.type] ?? TYPE_THEME.outpatient;

  const action = (() => {
    if (event.type === 'referral' && event.referralStatus === 'scheduled') {
      return {
        strong: true,
        text: '查看转诊详情',
        onClick: () => onNavigatePage?.('referral-status'),
      };
    }
    if (event.type === 'exam' && (event.abnormalCount ?? 0) > 0) {
      return {
        strong: false,
        text: '可去预约 →',
        onClick: () => onNavigatePage?.('appointment'),
      };
    }
    if (event.type === 'inpatient') {
      return {
        strong: false,
        text: '了解建议 →',
        onClick: () => onNavigatePage?.('family-doctor'),
      };
    }
    return null;
  })();

  return (
    <div className={`rounded-2xl border bg-white p-4 shadow-sm ${theme.border}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className={`w-2.5 h-2.5 rounded-full ${theme.dot}`} />
          <span className={`text-[10px] font-black px-2 py-1 rounded-full ${theme.tag}`}>{theme.label}</span>
          <span className="text-[10px] text-gray-400 font-bold">{formatShort(event.date)}</span>
        </div>
        <div className="flex items-center gap-1 text-[10px] text-gray-400">
          <CalendarDays className="w-3.5 h-3.5" />
          <span>{event.dataSource}</span>
        </div>
      </div>

      <div className="mt-3">
        <h4 className="text-sm font-black text-gray-900 leading-snug">{event.title}</h4>
        <p className="text-[11px] text-gray-500 leading-relaxed mt-1.5">{event.description}</p>
      </div>

      {(event.amount || event.ltcAmount || event.costInfo) && (
        <div className="mt-3 rounded-xl bg-slate-50 px-3 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[10px] text-slate-500 font-bold">
            <Coins className="w-3.5 h-3.5" />
            <span>{event.costInfo ?? (event.type === 'ltc' ? '长护待遇' : '费用信息')}</span>
          </div>
          <div className="text-right">
            {event.amount && (
              <p className="text-[11px] font-black text-slate-900">
                总额 ¥{formatAmount(event.amount.total)} / 统筹 ¥{formatAmount(event.amount.pool)}
              </p>
            )}
            {event.ltcAmount && (
              <p className="text-[11px] font-black text-slate-900">
                基金 ¥{formatAmount(event.ltcAmount.fund)} / 自付 ¥{formatAmount(event.ltcAmount.self)}
              </p>
            )}
          </div>
        </div>
      )}

      {showAssociations && event.associations.length > 0 && (
        <div className="mt-3 space-y-2">
          {event.associations.map(association => (
            <div
              key={`${event.id}-${association.ruleId}`}
              className={`rounded-xl border border-dashed px-3 py-2 ${ASSOCIATION_TONE[association.color] ?? ASSOCIATION_TONE.gray}`}
            >
              <div className="flex items-center gap-2">
                <Link2 className="w-3.5 h-3.5" />
                <span className="text-[9px] font-black tracking-wide">系统推测</span>
              </div>
              <p className="text-[10px] mt-1 leading-relaxed">{association.text}</p>
            </div>
          ))}
        </div>
      )}

      {event.type === 'referral' && (
        <div className="mt-3 rounded-xl bg-amber-50 px-3 py-2.5">
          <div className="flex items-center justify-between text-[10px] font-bold text-amber-700">
            <span>转诊进度</span>
            <span>{event.referralNo ?? '转诊单'}</span>
          </div>
          <div className="grid grid-cols-4 gap-1 mt-2">
            {['受理', '分流', '就诊', '闭环'].map((step, index) => {
              const active = event.referralStatus === 'closed' || index === 0 || (event.referralStatus !== 'pending' && index <= 1) || (['in_progress', 'specialist_done', 'closed'].includes(event.referralStatus ?? '') && index <= 2);
              return <div key={step} className={`h-1.5 rounded-full ${active ? 'bg-amber-400' : 'bg-amber-100'}`} />;
            })}
          </div>
        </div>
      )}

      {action && (
        <button
          onClick={action.onClick}
          className={`mt-3 w-full rounded-xl px-3 py-2.5 flex items-center justify-between text-sm font-bold ${
            action.strong ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'
          }`}
        >
          <span className="flex items-center gap-2">
            {action.strong ? <ShieldCheck className="w-4 h-4" /> : <FileHeart className="w-4 h-4" />}
            {action.text}
          </span>
          {action.strong ? <ChevronRight className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
        </button>
      )}

      <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-[10px] text-gray-400">
        <span>来自：{event.dataSource}</span>
        <span>{event.hospitalName ?? event.caregiverName ?? event.examSource ?? '已归档'}</span>
      </div>
    </div>
  );
};

export default ArchiveEventCard;
