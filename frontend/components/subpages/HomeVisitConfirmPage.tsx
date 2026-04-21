import React, { useState, useEffect } from 'react';
import { ArrowLeft, CheckCircle, Clock, Heart, ThumbsUp, AlertCircle } from 'lucide-react';
import { PersonaKey } from '../../types';

interface HomeVisitRecord {
  id: number;
  visitDate: string;
  scheduledTime: string;
  status: string;
  patientConfirmed: boolean;
  patientConfirmTime: string | null;
  caregiverNote: string | null;
  executionJson: string | null;
}

interface HomeVisitConfirmPageProps {
  onBack: () => void;
  persona: PersonaKey;
}

const BASE_URL = (import.meta as any).env?.VITE_API_BASE_URL || 'http://localhost:8080';
const TOKEN_KEY = 'hgi_access_token';
const getToken = () => localStorage.getItem(TOKEN_KEY);

async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE_URL}/api/v1${path}`, {
    headers: { Authorization: `Bearer ${getToken()}` },
    signal: AbortSignal.timeout(5000),
  });
  const json = await res.json();
  if (json.code !== 200) throw new Error(json.msg || 'error');
  return json.data as T;
}

async function apiPost<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE_URL}/api/v1${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` },
    body: '{}',
    signal: AbortSignal.timeout(5000),
  });
  const json = await res.json();
  if (json.code !== 200) throw new Error(json.msg || 'error');
  return json.data as T;
}

const STATUS_LABEL: Record<string, { label: string; cls: string; icon: React.FC<any> }> = {
  scheduled:         { label: '待上门',   cls: 'bg-amber-100 text-amber-700',    icon: Clock },
  checked_in:        { label: '照护师已到', cls: 'bg-blue-100 text-blue-700',     icon: Heart },
  completed:         { label: '服务已完成', cls: 'bg-green-100 text-green-700',   icon: CheckCircle },
  patient_confirmed: { label: '已确认',   cls: 'bg-emerald-100 text-emerald-700', icon: CheckCircle },
};

const HomeVisitConfirmPage: React.FC<HomeVisitConfirmPageProps> = ({ onBack, persona }) => {
  const [records, setRecords] = useState<HomeVisitRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState<number | null>(null);

  useEffect(() => {
    apiGet<HomeVisitRecord[]>(`/homevisits/${persona}`)
      .then(setRecords)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [persona]);

  const handleConfirm = async (id: number) => {
    setConfirming(id);
    try {
      await apiPost<{ id: number; status: string }>(`/homevisits/${id}/confirm`);
      setRecords(prev => prev.map(r => r.id === id
        ? { ...r, status: 'patient_confirmed', patientConfirmed: true }
        : r
      ));
    } catch (err) {
      console.error(err);
    } finally {
      setConfirming(null);
    }
  };

  const parseExecution = (json: string | null) => {
    if (!json) return [];
    try {
      const parsed = JSON.parse(json);
      return parsed.actions ?? [];
    } catch { return []; }
  };

  return (
    <div className="min-h-full bg-gray-50 flex flex-col">
      <div className="bg-white px-4 pt-safe-top pb-3 flex items-center gap-3 border-b border-gray-100 sticky top-0 z-10">
        <button onClick={onBack} className="p-1 -ml-1 text-gray-500">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="font-bold text-gray-900 text-base">居家护理服务记录</h1>
      </div>

      <div className="flex-1 px-4 py-5 space-y-4 pb-24">
        {loading && [1, 2].map(i => (
          <div key={i} className="bg-white rounded-2xl border border-gray-100 h-20 animate-pulse" />
        ))}

        {!loading && records.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 gap-4 text-gray-400">
            <Heart className="w-12 h-12 opacity-20" />
            <p className="text-sm">暂无上门服务记录</p>
          </div>
        )}

        {records.map(record => {
          const st = STATUS_LABEL[record.status] ?? STATUS_LABEL.scheduled;
          const StIcon = st.icon;
          const actions = parseExecution(record.executionJson);
          const completedActions = actions.filter((a: any) => a.done).length;

          return (
            <div key={record.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
              <div className="px-4 py-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-black text-gray-900">{record.visitDate}</p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      预约时间：{record.scheduledTime ?? '--:--'}
                    </p>
                  </div>
                  <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full ${st.cls}`}>
                    <StIcon className="w-3 h-3" /> {st.label}
                  </span>
                </div>

                {actions.length > 0 && (
                  <div className="bg-gray-50 rounded-xl px-3 py-2.5">
                    <p className="text-[10px] font-bold text-gray-500 mb-1.5">
                      执行动作 — {completedActions}/{actions.length} 项完成
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {actions.map((a: any, i: number) => (
                        <span
                          key={i}
                          className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                            a.done ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-400'
                          }`}
                        >
                          {a.done ? '✓ ' : ''}{a.name}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {record.caregiverNote && (
                  <div className="bg-blue-50 rounded-xl px-3 py-2">
                    <p className="text-[10px] text-blue-500 font-bold mb-0.5">照护师备注</p>
                    <p className="text-xs text-blue-700">{record.caregiverNote}</p>
                  </div>
                )}

                {record.status === 'completed' && !record.patientConfirmed && (
                  <button
                    disabled={confirming === record.id}
                    onClick={() => handleConfirm(record.id)}
                    className="w-full py-3 bg-emerald-600 text-white rounded-xl font-bold text-sm flex items-center justify-center gap-2 active:scale-95 transition-transform disabled:opacity-60"
                  >
                    <ThumbsUp className="w-4 h-4" />
                    {confirming === record.id ? '确认中...' : '确认服务已完成'}
                  </button>
                )}

                {record.patientConfirmed && (
                  <div className="flex items-center gap-2 text-emerald-600 text-xs font-bold">
                    <CheckCircle className="w-4 h-4" />
                    您已确认本次服务完成
                    {record.patientConfirmTime && (
                      <span className="text-gray-400 font-normal ml-1">
                        {record.patientConfirmTime.replace('T', ' ').substring(0, 16)}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        <div className="bg-amber-50 border border-amber-100 rounded-2xl p-4">
          <div className="flex items-center gap-2 text-amber-700 mb-1">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <p className="text-xs font-bold">服务确认提示</p>
          </div>
          <p className="text-[11px] text-amber-600 leading-relaxed">
            请在照护师完成服务后的24小时内确认，确认后将自动更新您的长护险服务档案。如有疑问，请联系家庭照护管理员。
          </p>
        </div>
      </div>
    </div>
  );
};

export default HomeVisitConfirmPage;
