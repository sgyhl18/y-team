import React, { useState, useEffect } from 'react';
import { ArrowLeft, CheckCircle, Circle, MapPin, Clock, Heart, ClipboardList, Send } from 'lucide-react';
import { getVisitDetail, checkIn, completeVisit, VisitRecord, VisitAction } from '../api';

interface VisitDetailPageProps {
  visitId: number;
  onBack: () => void;
}

interface ActionState {
  done: boolean;
  note: string;
}

const VisitDetailPage: React.FC<VisitDetailPageProps> = ({ visitId, onBack }) => {
  const [visit, setVisit] = useState<VisitRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionStates, setActionStates] = useState<Record<number, ActionState>>({});
  const [cgNote, setCgNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    getVisitDetail(visitId)
      .then(v => {
        setVisit(v);
        // Pre-populate action states
        const states: Record<number, ActionState> = {};
        v.actions?.forEach(a => { states[a.id] = { done: false, note: '' }; });
        setActionStates(states);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [visitId]);

  const handleCheckIn = async () => {
    if (!visit) return;
    setSubmitting(true);
    try {
      await checkIn(visit.id);
      setVisit(v => v ? { ...v, status: 'checked_in' } : v);
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleComplete = async () => {
    if (!visit) return;
    const executionJson = JSON.stringify({
      actions: visit.actions?.map(a => ({
        id: a.id,
        name: a.actionName,
        done: actionStates[a.id]?.done ?? false,
        note: actionStates[a.id]?.note ?? '',
      })) ?? [],
    });
    setSubmitting(true);
    try {
      await completeVisit(visit.id, executionJson, cgNote);
      setVisit(v => v ? { ...v, status: 'completed' } : v);
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="px-4 py-5 space-y-4">
        <div className="h-8 bg-gray-200 rounded-lg animate-pulse" />
        {[1, 2, 3].map(i => <div key={i} className="bg-white rounded-2xl border border-gray-100 h-16 animate-pulse" />)}
      </div>
    );
  }

  if (!visit) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-3 text-gray-400">
        <p className="text-sm">服务记录不存在</p>
        <button onClick={onBack} className="text-xs text-blue-600">返回</button>
      </div>
    );
  }

  const isCompleted = visit.status === 'completed' || visit.status === 'patient_confirmed';

  return (
    <div className="px-4 py-4 space-y-4 pb-8">
      {/* Header */}
      <div className="flex items-center gap-3">
        <button onClick={onBack} className="p-2 bg-white border border-gray-100 rounded-xl shadow-sm">
          <ArrowLeft className="w-4 h-4 text-gray-500" />
        </button>
        <div>
          <h2 className="text-base font-black text-gray-900">服务详情</h2>
          <p className="text-xs text-gray-400">{visit.visitDate} {visit.scheduledTime ?? ''}</p>
        </div>
      </div>

      {/* Patient card */}
      <div className="bg-gradient-to-br from-green-600 to-teal-700 text-white rounded-2xl p-4 shadow-lg">
        <div className="flex items-center gap-2 mb-1">
          <Heart className="w-4 h-4 text-green-200" />
          <span className="text-xs opacity-80">长护险居家护理</span>
          {visit.ltcLevel && <span className="text-xs bg-white/20 px-2 py-0.5 rounded-full font-bold">{visit.ltcLevel}</span>}
        </div>
        <p className="text-xl font-black">{visit.patientName ?? visit.patientKey}</p>
        {visit.serviceType && <p className="text-xs opacity-70 mt-0.5">{visit.serviceType}</p>}
        {visit.frequency && <p className="text-xs opacity-60">{visit.frequency}</p>}
      </div>

      {/* Status + check-in */}
      {visit.status === 'scheduled' && (
        <button
          disabled={submitting}
          onClick={handleCheckIn}
          className="w-full py-3.5 bg-blue-600 text-white rounded-2xl font-bold text-sm shadow-sm hover:bg-blue-700 disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
        >
          <MapPin className="w-4 h-4" />
          {submitting ? '签到中...' : '到达现场 — 签到'}
        </button>
      )}

      {isCompleted && (
        <div className="flex items-center gap-2 bg-green-50 border border-green-100 rounded-2xl px-4 py-3">
          <CheckCircle className="w-5 h-5 text-green-500 shrink-0" />
          <p className="text-sm font-bold text-green-700">
            {visit.status === 'patient_confirmed' ? '服务已完成，参保人已确认' : '服务已完成'}
          </p>
        </div>
      )}

      {/* Action checklist */}
      {visit.actions && visit.actions.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-50">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-2">
              <ClipboardList className="w-3.5 h-3.5" /> 照护动作清单
            </p>
          </div>
          <div className="divide-y divide-gray-50">
            {visit.actions.map((action) => {
              const state = actionStates[action.id] ?? { done: false, note: '' };
              return (
                <div key={action.id} className="px-4 py-3">
                  <div className="flex items-start gap-3">
                    <button
                      disabled={isCompleted}
                      onClick={() => setActionStates(prev => ({
                        ...prev,
                        [action.id]: { ...prev[action.id], done: !prev[action.id]?.done },
                      }))}
                      className={`mt-0.5 shrink-0 ${isCompleted ? 'opacity-50' : ''}`}
                    >
                      {state.done
                        ? <CheckCircle className="w-5 h-5 text-green-500" />
                        : <Circle className="w-5 h-5 text-gray-300" />}
                    </button>
                    <div className="flex-1">
                      <p className={`text-sm font-bold ${state.done ? 'text-gray-400 line-through' : 'text-gray-900'}`}>
                        {action.actionName}
                      </p>
                      {action.description && (
                        <p className="text-[11px] text-gray-400 mt-0.5">{action.description}</p>
                      )}
                      {!isCompleted && (
                        <input
                          type="text"
                          placeholder="执行备注（选填）"
                          value={state.note}
                          onChange={e => setActionStates(prev => ({
                            ...prev,
                            [action.id]: { ...prev[action.id], note: e.target.value },
                          }))}
                          className="mt-1.5 w-full text-xs border border-gray-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-1 focus:ring-green-400"
                        />
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Complete button */}
      {(visit.status === 'checked_in') && (
        <div className="space-y-3">
          <textarea
            value={cgNote}
            onChange={e => setCgNote(e.target.value)}
            placeholder="服务总结备注（选填）"
            rows={2}
            className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-green-400 bg-white"
          />
          <button
            disabled={submitting}
            onClick={handleComplete}
            className="w-full py-4 bg-green-600 text-white rounded-2xl font-bold text-sm shadow-lg shadow-green-100 active:scale-95 transition-transform disabled:opacity-60 flex items-center justify-center gap-2"
          >
            <Send className="w-4 h-4" />
            {submitting ? '提交中...' : '提交服务完成记录'}
          </button>
        </div>
      )}
    </div>
  );
};

export default VisitDetailPage;
