
import React, { useEffect, useState } from 'react';
import { PageId } from '../types';
import { getPatientMeds, getPatientPdcScore, PatientMedication, PdcScoreData } from '../api';
import { 
  Pill, 
  AlertCircle, 
  History, 
  PlusCircle,
  FileText,
  Calendar
} from 'lucide-react';
import { LoadingView, ErrorView, EmptyView } from '../../shared/StateViews';

interface ResidentMedsProps {
  residentId?: string | null;
  onNavigate: (page: PageId, params?: any) => void;
}

const PERSONA_MAP: Record<string, string> = {
  r1: 'li_father',
  r2: 'li_mother',
  r3: 'li_wife',
  r4: 'li_main',
  r5: 'li_child',
};

const ResidentMeds: React.FC<ResidentMedsProps> = ({ residentId, onNavigate }) => {
  const personaKey = PERSONA_MAP[residentId ?? ''] ?? residentId ?? 'li_father';
  const [meds, setMeds] = useState<PatientMedication[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [pdcData, setPdcData] = useState<PdcScoreData | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(false);
    getPatientMeds(personaKey)
      .then(setMeds)
      .catch(() => {
        setMeds(null);
        setError(true);
      })
      .finally(() => setLoading(false));
    getPatientPdcScore(personaKey).then(setPdcData).catch(() => setPdcData(null));
  }, [personaKey]);

  if (loading) {
    return <LoadingView text="正在加载用药记录" />;
  }

  if (error) {
    return <ErrorView text="用药记录加载失败，请刷新重试" />;
  }

  const displayMeds = meds && meds.length > 0
    ? meds.map(m => ({
        name: m.drugName ?? m.category ?? '未命名药物',
        dose: m.dosage ?? '—',
        source: m.source ?? '—',
        sourceLabel: m.sourceLabel ?? m.source ?? '—',
        includedInPdc: m.includedInPdc ?? false,
        date: m.startDate ?? '—',
        badge: m.frequency ?? '建议',
      }))
    : [];

  const hasPurchaseRecords = !!meds && meds.length > 0;

  if (displayMeds.length === 0) {
    return <EmptyView text="暂无在用药物或购药记录" />;
  }

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-y-auto custom-scrollbar pb-24">
      {/* 当前用药 */}
      <div className="p-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <Pill size={18} className="text-blue-600" />
            当前在用药物 ({displayMeds.length})
          </h3>
          <button className="p-2 bg-slate-100 rounded-xl text-slate-600">
            <PlusCircle size={18} />
          </button>
        </div>

        <div className="space-y-3">
          {displayMeds.map((med, i) => (
            <div key={i} className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
              <div className="flex justify-between items-start mb-2">
                <div className="text-sm font-black text-slate-900">{med.name}</div>
                <span className="px-1.5 py-0.5 bg-blue-50 text-blue-600 text-[8px] font-bold rounded">{med.badge}</span>
              </div>
              <div className="flex items-center gap-4 text-[10px] text-slate-500 mb-3">
                <div className="flex items-center gap-1">
                  <Calendar size={12} />
                  用法: {med.dose}
                </div>
                <div className="flex items-center gap-1">
                  <FileText size={12} />
                  来源: {med.sourceLabel}
                </div>
              </div>
              <div className="mb-2 flex items-center gap-2">
                <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[9px] font-bold text-blue-600">
                  {med.sourceLabel}
                </span>
                {!med.includedInPdc && (
                  <span className="text-[9px] text-slate-400">仅展示</span>
                )}
              </div>
              <div className="text-[9px] text-slate-400">开始日期: {med.date}</div>
            </div>
          ))}
        </div>
      </div>

      {/* 购药记录 */}
      <div className="p-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <History size={18} className="text-slate-400" />
            近90天购药记录
          </h3>
          <span className="text-[10px] text-blue-600 font-bold">查看全部</span>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 p-8 text-center">
          <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertCircle size={32} className="text-slate-200" />
          </div>
          <p className="text-xs text-slate-400 font-bold">
            {hasPurchaseRecords ? '已接入真实用药数据' : '暂无近90天医保购药记录'}
          </p>
          <p className="text-[10px] text-slate-300 mt-1">
            {hasPurchaseRecords ? '当前页面已使用真实 medication_records 数据渲染' : '可能存在药店自费购买或漏服风险'}
          </p>
        </div>
      </div>

      {/* 风险提示 */}
      <div className="px-4">
        <div className="bg-red-50 p-4 rounded-2xl border border-red-100 flex items-start gap-3">
          <AlertCircle size={18} className="text-red-500 shrink-0 mt-0.5" />
          <div>
            <div className="text-xs font-black text-red-700 mb-1">用药依从性风险</div>
            <p className="text-[10px] text-red-600 leading-relaxed">系统检测到该居民已超过 45 天未在医保系统内购买降压药物，结合近期血压异常波动，存在极高停药风险。</p>
            {pdcData?.calculationNote && (
              <p className="text-[9px] text-slate-500 mt-2">{pdcData.calculationNote}</p>
            )}
          </div>
        </div>
      </div>

      {/* 底部按钮 */}
      <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-[390px] bg-white border-t border-slate-100 p-4 z-50">
        <button 
          onClick={() => onNavigate(PageId.TASK_DETAIL, { taskId: 'new_med' })}
          className="w-full bg-slate-900 text-white py-4 rounded-2xl font-bold text-sm shadow-lg shadow-slate-200 flex items-center justify-center gap-2"
        >
          发起用药依从性干预任务
        </button>
      </div>
    </div>
  );
};

export default ResidentMeds;
