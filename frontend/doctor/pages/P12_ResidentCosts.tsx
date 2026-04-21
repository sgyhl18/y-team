
import React, { useEffect, useState } from 'react';
import { PageId } from '../types';
import { getPatientCosts, PatientCostData } from '../api';
import { FileText } from 'lucide-react';
import { LoadingView, ErrorView, EmptyView } from '../../shared/StateViews';

interface ResidentCostsProps {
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

const ResidentCosts: React.FC<ResidentCostsProps> = ({ residentId, onNavigate }) => {
  const personaKey = PERSONA_MAP[residentId ?? ''] ?? residentId ?? 'li_father';
  const [costData, setCostData] = useState<PatientCostData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError(false);
    getPatientCosts(personaKey)
      .then(setCostData)
      .catch(() => {
        setCostData(null);
        setError(true);
      })
      .finally(() => setLoading(false));
  }, [personaKey]);

  if (loading) {
    return <LoadingView text="正在加载医保费用记录" />;
  }

  if (error) {
    return <ErrorView text="医保费用记录加载失败，请刷新重试" />;
  }

  const visits = costData?.visits?.length
    ? costData.visits.map(v => ({
        date: v.visitDate ?? '—',
        hospital: v.hospitalName ?? '未知机构',
        dept: v.department ?? (v.visitType ?? '门诊'),
        diagnosis: v.diagnosisName ?? '未记录',
      }))
    : [];

  if (!costData || visits.length === 0) {
    return <EmptyView text="暂无医保费用记录" />;
  }

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-y-auto custom-scrollbar pb-24">
      {/* D-24: 医疗支出(年度总览)按芹芹答案不展示，就医记录保留 */}

      {/* 就医记录 */}
      <div className="p-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-black text-slate-900">近3次就医记录</h3>
          <span className="text-[10px] text-blue-600 font-bold">查看全部</span>
        </div>

        <div className="space-y-3">
          {/* D-25 修复:卡片有 cursor-pointer + active:scale + ChevronRight 但没有 onClick,删除全部"看似可点"线索 */}
          {visits.map((item, i) => (
            <div key={i} className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
              <div className="flex justify-between items-start mb-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 bg-blue-50 text-blue-600 rounded-lg flex items-center justify-center">
                    <FileText size={16} />
                  </div>
                  <div>
                    <div className="text-xs font-black text-slate-800">{item.hospital}</div>
                    <div className="text-[9px] text-slate-400">{item.date} · {item.dept}</div>
                  </div>
                </div>
              </div>
              <div className="mt-3 pt-3 border-t border-slate-50">
                <span className="text-[10px] text-slate-500 font-bold">诊断：{item.diagnosis}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* D-24: 费用异常波动提示(医疗支出同比)按芹芹答案不展示 */}

      {/* 底部按钮 */}
      <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-[390px] bg-white border-t border-slate-100 p-4 z-50">
        <button 
          onClick={() => onNavigate(PageId.TASK_DETAIL, { taskId: 'new_cost' })}
          className="w-full bg-blue-600 text-white py-4 rounded-2xl font-bold text-sm shadow-lg shadow-blue-100 flex items-center justify-center gap-2"
        >
          基于费用风险生成保障提示
        </button>
      </div>
    </div>
  );
};

export default ResidentCosts;
