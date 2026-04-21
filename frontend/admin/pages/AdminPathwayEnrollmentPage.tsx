import React, { useCallback, useEffect, useState } from 'react';
import { GitBranch, RefreshCw, Filter } from 'lucide-react';
import {
  getAdminPathwayEnrollments,
  type AdminPathwayEnrollmentDto,
  type AdminPathwayEnrollmentQuery,
} from '../api';
import { LoadingView, ErrorView, EmptyView } from '../../shared/StateViews';
import { isProtagonist, personaName } from '../../shared/personaDict';

const STATUS_OPTIONS = ['ACTIVE', 'EXITED', 'SUSPENDED'];

const PATHWAY_NAME_MAP: Record<string, string> = {
  PW_DM: '糖尿病路径',
  PW_HTN: '高血压路径',
  PW_CVD: '心血管路径',
  PW_CHD: '冠心病路径',
  PW_STROKE: '脑卒中路径',
  PW_CANCER: '肿瘤路径',
  PW_LTC: '长护路径',
  PW_ELDERLY: '老年综合路径',
};

const STAGE_NAME_MAP: Record<string, string> = {
  ASSESSMENT: '评估期',
  INITIATION: '启动期',
  ACTIVE: '执行期',
  MAINTENANCE: '维持期',
  STABLE: '稳定期',
  REVIEW: '复核期',
  EXIT: '退出',
};

function statusChipCls(s: string): string {
  switch (s) {
    case 'ACTIVE':
      return 'bg-blue-50 text-blue-600 border border-blue-100';
    case 'EXITED':
      return 'bg-gray-50 text-gray-500 border border-gray-100';
    case 'SUSPENDED':
      return 'bg-amber-50 text-amber-600 border border-amber-100';
    default:
      return 'bg-gray-50 text-gray-500 border border-gray-100';
  }
}

function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

const AdminPathwayEnrollmentPage: React.FC = () => {
  const [items, setItems] = useState<AdminPathwayEnrollmentDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [query, setQuery] = useState<AdminPathwayEnrollmentQuery>({ page: 1, size: 20 });
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const load = useCallback(async (q: AdminPathwayEnrollmentQuery) => {
    setLoading(true);
    try {
      const pd = await getAdminPathwayEnrollments(q);
      setItems(pd.content ?? []);
      setTotalPages(pd.totalPages ?? 0);
      setTotalElements(pd.totalElements ?? 0);
      setError(null);
    } catch (e: any) {
      setError(e?.message ?? '加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load({ ...query, page });
  }, [load, query, page]);

  const updateQuery = (patch: Partial<AdminPathwayEnrollmentQuery>) => {
    setQuery((prev) => ({ ...prev, ...patch }));
    setPage(1);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <GitBranch className="w-5 h-5 text-indigo-600" />
            专病路径入组实例管理
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            pathway_enrollment 全量视图 · 共 {totalElements} 条 · 规则配置在"专病队列管理"菜单
          </p>
          <p className="text-[11px] text-gray-400 mt-0.5">
            说明:同一参保人可同时入组多条慢病路径(如高血压+糖尿病+冠心病),每条路径独占一行非重复数据
          </p>
        </div>
        <button
          onClick={() => load({ ...query, page })}
          className="flex items-center gap-2 bg-gray-100 hover:bg-gray-200 px-3 py-2 rounded-lg text-sm text-gray-700"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          刷新
        </button>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 p-4 mb-4">
        <div className="flex items-center gap-2 mb-3">
          <Filter className="w-4 h-4 text-gray-500" />
          <span className="text-xs font-bold text-gray-700">筛选</span>
        </div>
        <div className="grid grid-cols-4 gap-3">
          <input
            type="text"
            placeholder="personaKey"
            value={query.personaKey ?? ''}
            onChange={(e) => updateQuery({ personaKey: e.target.value || undefined })}
            className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="pathwayCode (比如 PW_DM)"
            value={query.pathwayCode ?? ''}
            onChange={(e) => updateQuery({ pathwayCode: e.target.value || undefined })}
            className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
          />
          <select
            value={query.status ?? ''}
            onChange={(e) => updateQuery({ status: e.target.value || undefined })}
            className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
          >
            <option value="">状态(全部)</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <input
            type="text"
            placeholder="当前阶段 currentStageCode"
            value={query.currentStageCode ?? ''}
            onChange={(e) => updateQuery({ currentStageCode: e.target.value || undefined })}
            className="border border-gray-200 rounded-lg px-3 py-2 text-sm"
          />
        </div>
      </div>

      {loading && items.length === 0 ? (
        <LoadingView text="加载中..." />
      ) : error ? (
        <ErrorView text={error} />
      ) : items.length === 0 ? (
        <EmptyView text="无匹配的入组实例" />
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="text-left px-3 py-3 text-xs font-bold text-gray-600">路径</th>
                <th className="text-left px-3 py-3 text-xs font-bold text-gray-600">参保人</th>
                <th className="text-left px-3 py-3 text-xs font-bold text-gray-600">当前阶段</th>
                <th className="text-left px-3 py-3 text-xs font-bold text-gray-600">状态</th>
                <th className="text-left px-3 py-3 text-xs font-bold text-gray-600">阶段变更</th>
                <th className="text-left px-3 py-3 text-xs font-bold text-gray-600">最近评估</th>
                <th className="text-left px-3 py-3 text-xs font-bold text-gray-600">入组时间</th>
                <th className="text-right px-3 py-3 text-xs font-bold text-gray-600">详情</th>
              </tr>
            </thead>
            <tbody>
              {items.map((e) => {
                const isExpanded = expandedId === e.id;
                return (
                  <React.Fragment key={e.id}>
                    <tr className="border-b border-gray-100 hover:bg-gray-50/60">
                      <td className="px-3 py-2.5">
                        <div className="text-sm font-bold text-gray-900">
                          {PATHWAY_NAME_MAP[e.pathwayCode] ?? e.pathwayCode}
                        </div>
                        <div className="text-[10px] text-gray-400 font-mono">
                          #{e.id} · {e.pathwayCode}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-xs">
                        {isProtagonist(e.personaKey) ? (
                          <>
                            <span className="text-sm text-gray-800 font-bold">{personaName(e.personaKey, e.personaKey)}</span>
                            <div className="text-[10px] text-gray-400 font-mono">{e.personaKey}</div>
                          </>
                        ) : (
                          <>
                            <span className="font-mono text-gray-500">{e.personaKey}</span>
                            <span className="ml-1.5 text-[10px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded">匿名</span>
                          </>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-xs">
                        <div className="text-gray-800 font-bold">
                          {STAGE_NAME_MAP[e.currentStageCode] ?? e.currentStageCode}
                        </div>
                        <div className="text-[10px] text-gray-400 font-mono">{e.currentStageCode}</div>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${statusChipCls(e.status)}`}>
                          {e.status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-xs text-gray-600 text-center">
                        {e.stageChangeCount ?? 0}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-gray-500">{formatDateTime(e.lastEvaluatedAt)}</td>
                      <td className="px-3 py-2.5 text-xs text-gray-500">{formatDateTime(e.enrolledAt)}</td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          onClick={() => setExpandedId(isExpanded ? null : e.id)}
                          className="text-xs bg-indigo-50 hover:bg-indigo-100 text-indigo-600 font-bold px-2.5 py-1 rounded-md"
                        >
                          {isExpanded ? '收起' : '展开'}
                        </button>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-gray-50/40 border-b border-gray-100">
                        <td colSpan={8} className="px-4 py-3">
                          <div className="grid grid-cols-2 gap-4 text-xs">
                            <InfoRow label="最近阶段变更" value={formatDateTime(e.lastStageChangeAt)} />
                            <InfoRow label="退出原因" value={e.exitReason ?? '—'} />
                            <InfoRow label="退出时间" value={formatDateTime(e.exitedAt)} />
                            <div>
                              <div className="text-[10px] text-gray-500 uppercase tracking-wider font-bold mb-1">
                                入组 reason JSON
                              </div>
                              <pre className="bg-white border border-gray-200 rounded p-2 text-[10px] font-mono text-gray-600 whitespace-pre-wrap break-all max-h-32 overflow-y-auto">
                                {e.entryReasonJson ?? '—'}
                              </pre>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>

          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 bg-gray-50 border-t border-gray-100">
              <span className="text-xs text-gray-500">
                第 {page} / {totalPages} 页 · 共 {totalElements} 条
              </span>
              <div className="flex gap-2">
                <button
                  disabled={page === 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="text-xs px-3 py-1.5 bg-white border border-gray-200 rounded-md disabled:opacity-40 hover:bg-gray-50"
                >
                  上一页
                </button>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="text-xs px-3 py-1.5 bg-white border border-gray-200 rounded-md disabled:opacity-40 hover:bg-gray-50"
                >
                  下一页
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default AdminPathwayEnrollmentPage;

const InfoRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div>
    <div className="text-[10px] text-gray-500 uppercase tracking-wider font-bold">{label}</div>
    <div className="text-sm text-gray-800">{value}</div>
  </div>
);
