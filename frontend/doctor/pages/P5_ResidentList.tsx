
import React, { useState, useMemo, useEffect } from 'react';
import { PageId } from '../types';
import {
  Search,
  Filter,
  ChevronRight,
  TrendingUp,
  Minus,
  X
} from 'lucide-react';
import { getDoctorResidentsPage, DoctorResident } from '../api';
import { LoadingView, ErrorView, EmptyView } from '../../shared/StateViews';

interface ResidentListProps {
  onNavigate: (page: PageId, params?: any) => void;
}

interface Resident {
  id: string;
  name: string;
  gender: string;
  age: number;
  risk: string;
  tags: string[];
  bp?: string;
  bg?: string;
  cost: string;
  annualCost: number;
  lastFollowup: string | null;
  hasAbnormal7d: boolean;
  // D-06: 红色预警分两类独立信号
  careGapOverdueCount: number;
  ltcHardTriggerCount: number;
}

const FALLBACK_RESIDENTS: Resident[] = [
  { id: 'r1', name: '王大爷', gender: '男', age: 72, risk: '红', tags: ['高血压', '独居'], bp: '165/98', cost: '¥1.2w', annualCost: 12000, lastFollowup: null, hasAbnormal7d: true, careGapOverdueCount: 2, ltcHardTriggerCount: 1 },
  { id: 'r2', name: '李阿姨', gender: '女', age: 65, risk: '黄', tags: ['糖尿病'], bg: '8.2', cost: '¥0.8w', annualCost: 8000, lastFollowup: '2024-02-10', hasAbnormal7d: false, careGapOverdueCount: 0, ltcHardTriggerCount: 0 },
  { id: 'r3', name: '赵先生', gender: '男', age: 45, risk: '蓝', tags: ['肥胖'], bp: '135/85', cost: '¥0.2w', annualCost: 2000, lastFollowup: '2024-02-20', hasAbnormal7d: false, careGapOverdueCount: 0, ltcHardTriggerCount: 0 },
  { id: 'li_mother', name: '王双控', gender: '女', age: 71, risk: '黄', tags: ['糖尿病', '高血压'], bg: '9.1', bp: '148/92', cost: '¥1.1w', annualCost: 11000, lastFollowup: '2026-01-15', hasAbnormal7d: false, careGapOverdueCount: 1, ltcHardTriggerCount: 0 },
];

function formatCost(n?: number): string {
  if (!n) return '¥0';
  if (n >= 10000) return `¥${(n / 10000).toFixed(1)}w`;
  return `¥${(n / 1000).toFixed(1)}k`;
}

function mapApiToResident(r: DoctorResident): Resident {
  return {
    id: r.personaKey,
    name: r.name,
    gender: r.gender,
    age: r.age,
    risk: r.riskColor,
    tags: r.tags,
    bp: r.latestBp,
    bg: r.latestBg,
    cost: formatCost(r.annualCost),
    annualCost: r.annualCost ?? 0,
    lastFollowup: r.lastFollowupDate ?? null,
    hasAbnormal7d: r.hasAbnormal7d ?? false,
    careGapOverdueCount: r.careGapOverdueCount ?? 0,
    ltcHardTriggerCount: r.ltcHardTriggerCount ?? 0,
  };
}

type FilterType = '全部' | '高风险未随访' | '近7天异常' | '年度自付高' | '需续签' | '长护评估';

const ResidentList: React.FC<ResidentListProps> = ({ onNavigate }) => {
  const [activeFilter, setActiveFilter] = useState<FilterType>('全部');
  const [searchText, setSearchText] = useState('');
  const [allResidents, setAllResidents] = useState<Resident[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [ltcTaskName, setLtcTaskName] = useState<string | null>(null);

  useEffect(() => {
    const firstPage = page === 1;
    if (firstPage) {
      setLoading(true);
      setError(false);
    } else {
      setLoadingMore(true);
    }

    getDoctorResidentsPage(page, 20, searchText || undefined)
      .then(data => {
        const mapped = (data.content ?? []).map(mapApiToResident);
        setAllResidents(prev => page === 1 ? mapped : [...prev, ...mapped]);
        setTotalPages(data.totalPages ?? 0);
      })
      .catch(() => {
        setError(true);
        if (page === 1) setAllResidents([]);
      })
      .finally(() => {
        setLoading(false);
        setLoadingMore(false);
      });

    // Check if there's a pending LTC assessment task in localStorage
    try {
      const raw = localStorage.getItem('gryby_ltc_assessment_task');
      if (raw) {
        const task = JSON.parse(raw);
        if (task?.applicantName) setLtcTaskName(task.applicantName);
      }
    } catch { /* ignore */ }
  }, [page, searchText]);

  useEffect(() => {
    setPage(1);
  }, [searchText]);

  const filteredResidents = useMemo(() => {
    return allResidents.filter(r => {
      // Search filter: name match
      const searchMatch = searchText === '' || r.name.includes(searchText);

      // Smart filter
      const filterMatch =
        activeFilter === '全部' ? true :
        activeFilter === '高风险未随访' ? (r.risk === '红' && r.lastFollowup === null) :
        activeFilter === '近7天异常' ? r.hasAbnormal7d :
        activeFilter === '年度自付高' ? r.annualCost >= 10000 :
        activeFilter === '需续签' ? r.age >= 70 :
        activeFilter === '长护评估' ? (ltcTaskName !== null && r.name === ltcTaskName) :
        true;

      return searchMatch && filterMatch;
    });
  }, [searchText, activeFilter, allResidents]);

  const filterBadges: Record<FilterType, number> = useMemo(() => ({
    '全部': allResidents.length,
    '高风险未随访': allResidents.filter(r => r.risk === '红' && r.lastFollowup === null).length,
    '近7天异常': allResidents.filter(r => r.hasAbnormal7d).length,
    '年度自付高': allResidents.filter(r => r.annualCost >= 10000).length,
    '需续签': allResidents.filter(r => r.age >= 70).length,
    '长护评估': ltcTaskName ? allResidents.filter(r => r.name === ltcTaskName).length : 0,
  }), [allResidents, ltcTaskName]);

  return (
    <div className="flex flex-col h-full bg-slate-50 pb-20">
      {/* 顶部搜索与筛选 */}
      <div className="bg-white p-4 border-b border-slate-100 shrink-0">
        <div className="flex items-center gap-3 mb-4">
          <div className="flex-1 bg-slate-100 rounded-xl px-3 py-2 flex items-center gap-2">
            <Search size={16} className="text-slate-400 shrink-0" />
            <input
              type="text"
              value={searchText}
              onChange={e => setSearchText(e.target.value)}
              placeholder="姓名搜索..."
              className="bg-transparent border-none text-xs w-full focus:outline-none text-slate-700 placeholder:text-slate-400"
            />
            {searchText !== '' && (
              <button onClick={() => setSearchText('')}>
                <X size={14} className="text-slate-400" />
              </button>
            )}
          </div>
          {/* D-18 修复:删除搜索框右侧无 onClick 的"添加按钮"。芹芹答案"更新搜索,根据人名搜",该按钮无功能且无意义 */}
        </div>

        <div className="flex gap-2 overflow-x-auto no-scrollbar">
          {(['全部', '高风险未随访', '近7天异常', '年度自付高', '需续签', '长护评估'] as FilterType[]).map(f => {
            const count = filterBadges[f];
            const isActive = activeFilter === f;
            return (
              <button
                key={f}
                onClick={() => setActiveFilter(f)}
                className={`px-3 py-1.5 rounded-full text-[10px] font-bold whitespace-nowrap transition-colors flex items-center gap-1 ${
                  isActive
                    ? f === '长护评估' ? 'bg-purple-600 text-white' : 'bg-blue-600 text-white'
                    : f === '长护评估' && filterBadges['长护评估'] > 0
                    ? 'bg-purple-50 text-purple-700 border border-purple-200'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                {f}
                {count > 0 && f !== '全部' && !isActive && (
                  <span className="bg-red-400 text-white px-1 rounded-full text-[8px] font-black">{count}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 居民列表 */}
      <div className="flex-1 overflow-y-auto p-4 custom-scrollbar">
        {loading ? (
          <LoadingView text="正在同步参保人档案" />
        ) : error ? (
          <ErrorView text="参保人档案加载失败，请刷新重试" />
        ) : <>
        {/* 搜索/筛选提示 */}
        {(searchText !== '' || activeFilter !== '全部') && (
          <p className="text-[10px] text-slate-400 font-bold mb-3">
            显示 {filteredResidents.length} / {allResidents.length} 名居民
            {activeFilter !== '全部' && ` · ${activeFilter}`}
          </p>
        )}

        {filteredResidents.length === 0 ? (
          <EmptyView text="暂无符合条件的参保人" />
        ) : (
          <div className="space-y-3">
            {filteredResidents.map(r => (
              <div
                key={r.id}
                onClick={() => onNavigate(PageId.RESIDENT_PROFILE, { residentId: r.id })}
                className="bg-white p-4 rounded-3xl border border-slate-100 shadow-sm active:scale-[0.98] transition-transform cursor-pointer"
              >
                <div className="flex justify-between items-start mb-3">
                  <div className="flex items-center gap-3">
                    <div className="relative">
                      <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 font-black text-lg">
                        {r.name[0]}
                      </div>
                      <div className={`absolute -bottom-1 -right-1 w-4 h-4 rounded-full border-2 border-white ${
                        r.risk === '红' ? 'bg-red-500' :
                        r.risk === '黄' ? 'bg-amber-500' : 'bg-blue-500'
                      }`} />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm font-black text-slate-900">{r.name}</span>
                        <span className="text-[10px] text-slate-400 font-bold">{r.gender} {r.age}岁</span>
                      </div>
                      <div className="flex gap-1 flex-wrap">
                        {r.tags.map(tag => (
                          <span key={tag} className="px-1.5 py-0.5 bg-slate-50 text-slate-500 text-[9px] font-bold rounded">
                            {tag}
                          </span>
                        ))}
                        {r.lastFollowup === null && r.risk === '红' && (
                          <span className="px-1.5 py-0.5 bg-red-50 text-red-500 text-[9px] font-bold rounded">未随访</span>
                        )}
                        {r.hasAbnormal7d && (
                          <span className="px-1.5 py-0.5 bg-amber-50 text-amber-600 text-[9px] font-bold rounded">近期异常</span>
                        )}
                        {/* D-06: CARE GAP 红点(逾期)与 LTC 硬触发(三角)独立展示 */}
                        {r.careGapOverdueCount > 0 && (
                          <span className="px-1.5 py-0.5 bg-red-50 text-red-600 text-[9px] font-bold rounded flex items-center gap-0.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-red-500 inline-block" />
                            随访逾期 {r.careGapOverdueCount}
                          </span>
                        )}
                        {r.ltcHardTriggerCount > 0 && (
                          <span className="px-1.5 py-0.5 bg-orange-50 text-orange-600 text-[9px] font-bold rounded flex items-center gap-0.5">
                            ⚠ 高护理风险 {r.ltcHardTriggerCount}
                          </span>
                        )}
                        {ltcTaskName && r.name === ltcTaskName && (
                          <span className="px-1.5 py-0.5 bg-purple-100 text-purple-700 text-[9px] font-bold rounded flex items-center gap-0.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-pulse inline-block" />
                            长护评估待上门
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-slate-400 font-bold mb-1">年度费用</div>
                    <div className="text-xs font-black text-slate-900">{r.cost}</div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-50">
                  <div className="flex items-center gap-4">
                    <div className="flex flex-col">
                      <span className="text-[9px] text-slate-400 font-bold uppercase">最新指标</span>
                      <div className="flex items-center gap-1">
                        <span className={`text-xs font-black ${r.risk === '红' ? 'text-red-500' : 'text-slate-700'}`}>
                          {r.bp || r.bg || '—'}
                        </span>
                        {r.risk === '红' ? <TrendingUp size={10} className="text-red-500" /> : <Minus size={10} className="text-slate-300" />}
                      </div>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[9px] text-slate-400 font-bold uppercase">上次随访</span>
                      <span className={`text-[10px] font-black ${r.lastFollowup === null ? 'text-red-500' : 'text-slate-600'}`}>
                        {r.lastFollowup === null ? '未随访' : r.lastFollowup.slice(5)}
                      </span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[9px] text-slate-400 font-bold uppercase">待办</span>
                      <span className="text-xs font-black text-blue-600">
                        {r.risk === '红' ? '02' : '01'}
                      </span>
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-slate-300" />
                </div>
              </div>
            ))}
            {page < totalPages && (
              <button
                onClick={() => {
                  setLoadingMore(true);
                  setPage(prev => prev + 1);
                }}
                disabled={loadingMore}
                className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs font-bold text-slate-600 shadow-sm disabled:opacity-50"
              >
                {loadingMore ? '加载中...' : '加载更多'}
              </button>
            )}
          </div>
        )}
        </>}
      </div>
    </div>
  );
};

export default ResidentList;
