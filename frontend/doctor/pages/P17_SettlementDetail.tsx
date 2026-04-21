import React, { useEffect, useState } from 'react';
import { PageId } from '../types';
import { formatYuan, getDoctorSettlement, type SettlementDetailResponse } from '../api';
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  MapPin,
  Mic,
  Camera,
  ArrowUpCircle,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { LoadingView, ErrorView, EmptyView } from '../../shared/StateViews';

interface SettlementDetailProps {
  recordId: number | null;
  onNavigate: (page: PageId, params?: any) => void;
}

const feeItemsFromDetail = (detail: SettlementDetailResponse | null) => {
  if (!detail) return [];
  const label = (() => {
    switch (detail.settlementType) {
      case '红级工单':
        return '红级任务处置费';
      case '黄级工单':
        return '黄级随访处置费';
      case '蓝级批量':
        return '蓝级批量推送费';
      case '签约服务费':
        return '签约服务费';
      case '质控绩效奖励':
        return '质控绩效奖励';
      default:
        return detail.settlementType;
    }
  })();
  return [{ name: label, amount: detail.amount, rejected: detail.status === 'REJECTED' }];
};

const statusMeta = (status: string) => {
  switch (status) {
    case 'SETTLED':
      return { label: '已结算', bg: 'bg-emerald-50', text: 'text-emerald-600', border: 'border-emerald-100', icon: <CheckCircle2 size={16} /> };
    case 'PENDING':
      return { label: '待结算', bg: 'bg-blue-50', text: 'text-blue-600', border: 'border-blue-100', icon: <Clock size={16} /> };
    case 'REVIEWING':
      return { label: '审核中', bg: 'bg-purple-50', text: 'text-purple-600', border: 'border-purple-100', icon: <Clock size={16} /> };
    default:
      return { label: '质控退回', bg: 'bg-red-50', text: 'text-red-600', border: 'border-red-100', icon: <AlertCircle size={16} /> };
  }
};

const SettlementDetail: React.FC<SettlementDetailProps> = ({ recordId, onNavigate }) => {
  const [detail, setDetail] = useState<SettlementDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [showAppeal, setShowAppeal] = useState(false);
  const [appealSent, setAppealSent] = useState(false);

  useEffect(() => {
    let active = true;

    if (recordId === null || recordId === undefined) {
      setDetail(null);
      setLoading(false);
      setError(false);
      return;
    }

    setLoading(true);
    setError(false);
    getDoctorSettlement(recordId)
      .then(res => { if (active) setDetail(res); })
      .catch(() => {
        if (active) {
          setDetail(null);
          setError(true);
        }
      });

    return () => { active = false; };
  }, [recordId]);

  if (loading) {
    return <LoadingView text="正在加载结算详情" />;
  }

  if (error) {
    return <ErrorView text="结算详情加载失败，请刷新重试" />;
  }

  if (!detail) {
    return <EmptyView text="暂无结算记录" />;
  }

  const record = detail;
  const feeItems = feeItemsFromDetail(detail);
  const statusColor = statusMeta(record.status);
  const qColor = record.qGrade === 'A' ? 'text-emerald-600'
    : record.qGrade === 'B' ? 'text-blue-600'
    : record.qGrade === 'C' ? 'text-amber-600' : 'text-red-600';

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-y-auto custom-scrollbar pb-28">
      <div className={`mx-4 mt-4 p-4 rounded-2xl border flex items-center gap-3 ${statusColor.bg} ${statusColor.border}`}>
        <div className={statusColor.text}>{statusColor.icon}</div>
        <div className="flex-1">
          <div className={`text-xs font-black ${statusColor.text}`}>{statusColor.label}</div>
          {record.settledDate && (
            <div className="text-[9px] text-slate-400 mt-0.5">结算日期：{record.settledDate}</div>
          )}
          {!record.settledDate && record.status === 'PENDING' && (
            <div className="text-[9px] text-slate-400 mt-0.5">审核中，预计3个工作日内完成</div>
          )}
        </div>
        <div className={`text-xl font-black ${record.status === 'REJECTED' ? 'text-slate-300 line-through' : statusColor.text}`}>
          {formatYuan(record.amount)}
        </div>
      </div>

      <div className="mx-4 mt-3 bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">任务概要</p>
        <div className="space-y-2.5">
          <Row label="任务编号" value={record.taskNo ?? '—'} mono />
          <Row label="任务类型" value={record.settlementType} />
          <Row label="服务居民" value={record.residentDesc} />
          <Row label="处置方式" value={record.processType ?? '—'} />
          <Row label="服务时间" value={record.serviceTime ?? '—'} />
          <Row label="完成时间" value={record.completedAt ?? '—'} />
        </div>
      </div>

      <div className="mx-4 mt-3 bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">收费明细</p>
        {feeItems.map((item, index) => (
          <div key={`${item.name}-${index}`} className="flex justify-between items-center py-2 border-b border-slate-50 last:border-0">
            <span className="text-xs font-bold text-slate-700">{item.name}</span>
            <span className={`text-sm font-black ${item.rejected ? 'text-slate-300 line-through' : 'text-slate-900'}`}>
              {formatYuan(item.amount)}
            </span>
          </div>
        ))}
        <div className="flex justify-between items-center mt-3 pt-3 border-t border-slate-100">
          <span className="text-xs font-black text-slate-900">合计</span>
          <span className={`text-lg font-black ${record.status === 'REJECTED' ? 'text-slate-300 line-through' : 'text-slate-900'}`}>
            {formatYuan(record.amount)}
          </span>
        </div>
      </div>

      <div className="mx-4 mt-3 bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">质控评分</p>
        <div className="flex items-center gap-4 mb-4">
          <div className={`w-16 h-16 rounded-2xl flex flex-col items-center justify-center border-2 ${
            record.qGrade === 'A' ? 'border-emerald-200 bg-emerald-50' :
            record.qGrade === 'B' ? 'border-blue-200 bg-blue-50' :
            record.qGrade === 'E' ? 'border-red-200 bg-red-50' : 'border-amber-200 bg-amber-50'
          }`}>
            <span className={`text-2xl font-black ${qColor}`}>{record.qScore ?? '—'}</span>
            <span className={`text-[9px] font-black ${qColor}`}>Q分</span>
          </div>
          <div>
            <div className={`text-lg font-black ${qColor}`}>
              {(record.qGrade ?? '—')}级 · {
                record.qGrade === 'A' ? '优秀' :
                record.qGrade === 'B' ? '良好' :
                record.qGrade === 'C' ? '合格' : '不合格'
              }
            </div>
            <div className="text-[10px] text-slate-400 mt-0.5">抽检率 {record.auditRate ?? '—'}</div>
            <div className={`text-[10px] font-bold mt-0.5 ${
              record.auditResult === '通过' ? 'text-emerald-600' :
              record.auditResult === '退回' ? 'text-red-600' : 'text-blue-600'
            }`}>
              质控结果：{record.auditResult ?? '待审核'}
              {record.auditAt && `  ${record.auditAt}`}
            </div>
          </div>
        </div>

        {record.rejectReason && (
          <div className="p-3 bg-red-50 rounded-xl border border-red-100">
            <div className="flex items-center gap-1.5 text-red-600 mb-1">
              <AlertCircle size={12} />
              <span className="text-[10px] font-black">退回原因</span>
            </div>
            <p className="text-[10px] text-red-500 leading-relaxed">{record.rejectReason}</p>
          </div>
        )}
      </div>

      <div className="mx-4 mt-3 bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">履约取证</p>
        <div className="grid grid-cols-3 gap-3">
          <EvidenceTile icon={<MapPin size={18} />} label="GPS定位" ok={record.evidence.gps} detail={record.evidence.gps ? '已校验' : '未采集'} color="emerald" />
          <EvidenceTile icon={<Camera size={18} />} label="现场照片" ok={record.evidence.photo > 0} detail={record.evidence.photo > 0 ? `${record.evidence.photo}张` : '未上传'} color="blue" />
          <EvidenceTile
            icon={<Mic size={18} />}
            label="通话录音"
            ok={record.evidence.audio > 0 && !record.evidence.audioIssue}
            warn={record.evidence.audioIssue}
            detail={record.evidence.audioIssue ? '时长不足' : record.evidence.audio > 0 ? '已上传' : '未上传'}
            color={record.evidence.audioIssue ? 'red' : 'purple'}
          />
        </div>
      </div>

      {record.status === 'REJECTED' && (
        <div className="mx-4 mt-3 bg-amber-50 border border-amber-100 p-4 rounded-2xl">
          <p className="text-[10px] font-black text-amber-700 mb-1">如何重新申请结算？</p>
          <ol className="text-[9px] text-amber-600 leading-relaxed space-y-1">
            <li>1. 重新上传符合要求的通话录音（时长≥10分钟）</li>
            <li>2. 点击下方「申诉此结算」提交申诉</li>
            <li>3. 质控组将在3个工作日内重新审核</li>
          </ol>
        </div>
      )}

      <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-[390px] bg-white border-t border-slate-100 p-4 space-y-2.5 z-50">
        {record.status === 'REJECTED' && !appealSent && (
          <button
            onClick={() => setShowAppeal(true)}
            className="w-full bg-red-600 text-white py-3.5 rounded-2xl font-bold text-sm shadow-lg shadow-red-100 flex items-center justify-center gap-2"
          >
            <ArrowUpCircle size={18} />
            申诉此结算
          </button>
        )}
        {appealSent && (
          <div className="w-full bg-emerald-50 border border-emerald-100 text-emerald-600 py-3 rounded-2xl text-xs font-bold text-center">
            ✓ 申诉已提交，质控组将在3个工作日内处理
          </div>
        )}
        <button
          onClick={() => onNavigate(PageId.PERFORMANCE_STATS)}
          className="w-full bg-slate-100 text-slate-600 py-3 rounded-2xl font-bold text-sm"
        >
          返回绩效统计
        </button>
      </div>

      <AnimatePresence>
        {showAppeal && (
          <>
            <div className="fixed inset-0 bg-black/40 z-[60]" onClick={() => setShowAppeal(false)} />
            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              className="fixed bottom-0 left-1/2 -translate-x-1/2 w-[390px] bg-white rounded-t-[2.5rem] p-6 z-[70]"
            >
              <div className="w-12 h-1.5 bg-slate-100 rounded-full mx-auto mb-5" />
              <h4 className="text-base font-black text-slate-900 mb-1">申诉结算</h4>
              <p className="text-[10px] text-slate-400 mb-4">请补充说明申诉原因，质控组将重新审核</p>
              <textarea
                className="w-full h-24 bg-slate-50 border border-slate-200 rounded-2xl p-3 text-xs text-slate-700 resize-none focus:outline-none focus:border-blue-300"
                placeholder="请描述申诉原因（如：已重新上传清晰录音...）"
              />
              <div className="mt-4 grid grid-cols-2 gap-3">
                <button onClick={() => setShowAppeal(false)} className="py-3.5 bg-slate-100 text-slate-600 rounded-2xl font-bold text-sm">
                  取消
                </button>
                <button
                  onClick={() => { setShowAppeal(false); setAppealSent(true); }}
                  className="py-3.5 bg-red-600 text-white rounded-2xl font-bold text-sm shadow-lg shadow-red-100"
                >
                  提交申诉
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

const Row = ({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) => (
  <div className="flex items-center justify-between">
    <span className="text-[10px] text-slate-400 font-bold">{label}</span>
    <span className={`text-[10px] font-bold text-slate-700 ${mono ? 'font-mono' : ''}`}>{value}</span>
  </div>
);

const EvidenceTile = ({
  icon,
  label,
  ok,
  warn = false,
  detail,
  color,
}: {
  icon: React.ReactNode;
  label: string;
  ok: boolean;
  warn?: boolean;
  detail: string;
  color: string;
}) => {
  const colorMap: Record<string, string> = {
    emerald: 'bg-emerald-50 text-emerald-600',
    blue: 'bg-blue-50 text-blue-600',
    purple: 'bg-purple-50 text-purple-600',
    red: 'bg-red-50 text-red-600',
  };
  return (
    <div className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border ${
      ok ? `${colorMap[color]} border-transparent` :
      warn ? 'bg-red-50 text-red-500 border-red-100' :
      'bg-slate-50 text-slate-300 border-slate-100'
    }`}>
      {icon}
      <span className="text-[9px] font-bold">{label}</span>
      <span className="text-[8px] font-bold opacity-70">{detail}</span>
    </div>
  );
};

export default SettlementDetail;
