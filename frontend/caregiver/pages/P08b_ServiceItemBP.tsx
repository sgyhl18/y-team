import React, { useEffect, useState } from 'react';
import { PageId } from '../types';
import {
  AlertTriangle, CheckCircle2, Activity, Clock,
  User, Shield, ChevronRight, Send, QrCode, Sparkles,
} from 'lucide-react';
import { ActionExecution, completeExecution, VisitRecord } from '../api';
import { EmptyView, LoadingView } from '../../shared/StateViews';
import { resolveCaregiverAiExplain } from '../ai';

interface Props {
  orderId: number | null;
  itemId: number | null;
  visitDetail?: VisitRecord | null;
  visitExecutions?: ActionExecution[];
  refreshExecutions?: () => Promise<void> | void;
  onNavigate: (page: PageId, params?: any) => void;
}

interface BpItem {
  id: number;
  name: string;
  category: string;
  requiredRole: string;
  duration: number;
  fromDoctor: string;
  doctorNote: string;
  clientName: string;
  clientAge: number | null;
  structuredType: string | null;
}

const BP_ABNORMALS = ['头晕', '头痛', '胸闷', '心悸', '视物模糊', '无不适'];

const ServiceItemBP: React.FC<Props> = ({
  orderId,
  itemId,
  visitDetail,
  visitExecutions = [],
  refreshExecutions,
  onNavigate,
}) => {
  const [item, setItem] = useState<BpItem | null>(null);
const [sbp, setSbp]         = useState('');
const [dbp, setDbp]         = useState('');
  const [glucose, setGlucose] = useState('');
  const [arm, setArm]         = useState<'左臂' | '右臂'>('左臂');
  const [posture, setPosture] = useState<'坐位' | '卧位'>('坐位');
  const [abnormals, setAbnormals] = useState<string[]>([]);
  const [note, setNote]       = useState('');
  const [scanned, setScanned] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [toast, setToast]     = useState('');

  useEffect(() => {
    if (!visitDetail) {
      return;
    }
    const action = (visitDetail.actions ?? []).find((a) => String(a.id) === itemId)
      ?? (visitDetail.actions ?? []).find((a) => /血糖/.test(a.actionName))
      ?? (visitDetail.actions ?? []).find((a) => a.structuredType === 'vitalBP')
      ?? (visitDetail.actions ?? []).find((a) => a.category === '指标监测');
    if (!action) return;
    setItem({
      id: action.id,
      name: action.actionName,
      category: action.category ?? '指标监测',
      requiredRole: '照护师',
      duration: action.duration ?? 10,
      fromDoctor: '张建国',
      doctorNote: '季度随访血压测量，目标：SBP＜140mmHg / DBP＜90mmHg',
      clientName: visitDetail.patientName ?? visitDetail.patientKey,
      clientAge: visitDetail.age ?? null,
      structuredType: action.structuredType ?? (/血糖/.test(action.actionName) ? 'vitalGlucose' : 'vitalBP'),
    });
  }, [itemId, visitDetail]);

  if (!item) {
    return visitDetail ? <EmptyView text="本次访问未配置血压测量项目" /> : <LoadingView />;
  }

  const monitorType = item.structuredType === 'vitalGlucose' || /血糖/.test(item.name) ? 'vitalGlucose' : 'vitalBP';
  const aiExplain = resolveCaregiverAiExplain(visitDetail, item.id, item.category, monitorType);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 2200); };

  const toggleAbnormal = (tag: string) => {
    if (tag === '无不适') { setAbnormals(['无不适']); return; }
    setAbnormals(prev => {
      const next = prev.filter(t => t !== '无不适');
      return next.includes(tag) ? next.filter(t => t !== tag) : [...next, tag];
    });
  };

  const handleScan = () => {
    setScanning(true);
    // 模拟扫码验证（1.5s 后返回成功）
    setTimeout(() => {
      setScanning(false);
      setScanned(true);
      showToast('扫码核验成功：王双控 · 血压测量');
    }, 1500);
  };

  const handleSubmit = () => {
    if (monitorType === 'vitalBP' && (!sbp || !dbp)) { showToast('请填写收缩压和舒张压'); return; }
    if (monitorType === 'vitalGlucose' && !glucose) { showToast('请填写血糖值'); return; }
    if (!scanned) { showToast('请先完成扫码核验'); return; }
    const execution = visitExecutions.find((entry) => entry.actionId === item.id);
    const finalize = async () => {
      if (execution && execution.status === 'started') {
        await completeExecution(execution.id, {
          structuredData: JSON.stringify({
            type: monitorType,
            payload: monitorType === 'vitalBP'
              ? { sbp: Number(sbp), dbp: Number(dbp), pulse: 72 }
              : { glucose: Number(glucose), unit: 'mmol/L' },
          }),
          evidenceJson: JSON.stringify([
            {
              type: 'reading',
              url: '',
              label: monitorType === 'vitalBP' ? `${sbp}/${dbp} mmHg` : `${glucose} mmol/L`,
              ts: new Date().toISOString(),
            },
          ]),
          note,
          durationSec: item.duration * 60,
        });
        await refreshExecutions?.();
      }
      setSubmitted(true);
    };
    void finalize();
    try {
      localStorage.setItem('gryby_bp_result_li_mother', JSON.stringify({
        sbp: Number(sbp), dbp: Number(dbp), glucose: Number(glucose), arm, posture, abnormals, note,
        recordedAt: new Date().toISOString(),
        recordedBy: item.requiredRole,
      }));
    } catch {}
  };

  if (submitted) {
    const sbpNum = Number(sbp);
    const dbpNum = Number(dbp);
    const controlled = sbpNum < 140 && dbpNum < 90;
    const glucoseNum = Number(glucose);
    const glucoseControlled = glucoseNum > 0 && glucoseNum <= 11.1;
    const monitoringOkay = monitorType === 'vitalBP' ? controlled : glucoseControlled;
    return (
      <div className="min-h-full bg-slate-50 pb-8">
        <div className="flex flex-col items-center justify-center flex-1 p-8 text-center">
          <div className={`w-20 h-20 rounded-full flex items-center justify-center mb-4 ${
            monitoringOkay ? 'bg-emerald-100' : 'bg-amber-100'
          }`}>
            {monitoringOkay
              ? <CheckCircle2 size={40} className="text-emerald-600" />
              : <AlertTriangle size={40} className="text-amber-600" />}
          </div>
          <h3 className="text-lg font-black text-slate-900 mb-1">{monitorType === 'vitalBP' ? '血压测量完成' : '血糖测量完成'}</h3>
          <p className={`text-3xl font-black mb-1 ${(monitorType === 'vitalBP' ? controlled : glucoseControlled) ? 'text-emerald-600' : 'text-amber-600'}`}>
            {monitorType === 'vitalBP' ? `${sbp}/${dbp} mmHg` : `${glucose} mmol/L`}
          </p>
          <p className={`text-sm font-bold mb-4 ${(monitorType === 'vitalBP' ? controlled : glucoseControlled) ? 'text-emerald-500' : 'text-amber-500'}`}>
            {monitorType === 'vitalBP'
              ? (controlled ? '达标（＜140/90）' : '未达标，建议复测并联系家医')
              : (glucoseControlled ? '当前血糖处于可接受范围' : '血糖偏高，建议补测并联系家医')}
          </p>
          <div className="w-full bg-white rounded-2xl border border-slate-100 p-4 text-left space-y-2 mb-6">
            <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mb-2">测量详情</p>
            {[
              { label: '测量部位', value: arm },
              { label: '测量体位', value: posture },
              { label: '伴随症状', value: abnormals.length > 0 ? abnormals.join('、') : '—' },
              { label: '备注', value: note || '—' },
            ].map(r => (
              <div key={r.label} className="flex justify-between text-xs">
                <span className="text-slate-400">{r.label}</span>
                <span className="text-slate-700 font-medium">{r.value}</span>
              </div>
            ))}
          </div>
          <button
            onClick={() => onNavigate(PageId.ORDER_DETAIL, { orderId: orderId ?? undefined })}
            className="w-full bg-slate-900 text-white py-3.5 rounded-2xl font-bold text-sm flex items-center justify-center gap-2"
          >
            返回订单 <ChevronRight size={16} />
          </button>
        </div>
        {toast && (
          <div className="fixed bottom-8 left-1/2 -translate-x-1/2 bg-slate-900/90 text-white text-xs font-bold px-4 py-2.5 rounded-full z-50 shadow-lg whitespace-nowrap">
            {toast}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="min-h-full bg-slate-50 pb-8">

      {/* 角色提示 */}
      <div className="mx-4 mt-4 bg-orange-50 border border-orange-200 rounded-2xl p-4">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 bg-orange-100 rounded-xl flex items-center justify-center shrink-0">
            <Shield size={16} className="text-orange-600" />
          </div>
          <div className="flex-1">
            <p className="text-xs font-black text-orange-800 mb-0.5">药师 · 指标监测服务</p>
            <p className="text-[10px] text-orange-700 leading-relaxed">
              来源：家医<strong>张建国</strong>下发 · HTN/DM季度随访
            </p>
          </div>
        </div>
      </div>

      {/* 服务项头部 */}
      <div className="mx-4 mt-3 bg-gradient-to-br from-orange-500 to-amber-600 rounded-2xl p-4">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
            <Activity size={20} className="text-white" />
          </div>
          <div>
            <p className="text-white font-black text-base">{item.name}</p>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-[9px] bg-white/20 text-white px-2 py-0.5 rounded-full font-bold">{item.category}</span>
              <span className="text-[9px] bg-white/20 text-white px-2 py-0.5 rounded-full font-bold flex items-center gap-1">
                <Clock size={9} /> {item.duration}分钟
              </span>
              <span className="text-[9px] bg-white/20 text-white px-2 py-0.5 rounded-full font-bold">{item.requiredRole}专属</span>
            </div>
          </div>
        </div>
        <p className="text-[10px] text-white/80 leading-relaxed">{item.doctorNote}</p>
      </div>

      {aiExplain && (
        <div className="mx-4 mt-3 bg-indigo-50 border border-indigo-100 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center gap-1.5 mb-2">
            <Sparkles className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
            <span className="text-[10px] font-black text-indigo-700 uppercase tracking-widest">AI说</span>
          </div>
          <p className="text-[11px] text-indigo-700 leading-relaxed">{aiExplain}</p>
        </div>
      )}

      {/* 患者信息 */}
      <div className="mx-4 mt-3 bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">患者信息</p>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-slate-100 rounded-full flex items-center justify-center">
            <User size={18} className="text-slate-400" />
          </div>
          <div>
            <p className="text-sm font-black text-slate-900">{item.clientName}</p>
            <p className="text-[10px] text-slate-400">{item.clientAge}岁 · 高血压 + 糖尿病</p>
          </div>
        </div>
      </div>

      {/* 扫码核验 */}
      <div className="mx-4 mt-3 bg-white rounded-2xl border border-slate-100 shadow-sm p-4">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">扫码核验</p>
        {scanned ? (
          <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">
            <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
            <div>
              <p className="text-xs font-black text-emerald-800">核验成功</p>
              <p className="text-[10px] text-emerald-600">{item.clientName} · {item.name} · 今日服务</p>
            </div>
          </div>
        ) : (
          <button
            onClick={handleScan}
            disabled={scanning}
            className="w-full flex items-center justify-center gap-2 bg-slate-900 text-white py-3.5 rounded-2xl font-bold text-sm"
          >
            {scanning
              ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              : <QrCode size={18} />
            }
            {scanning ? '扫码中…' : '点击模拟扫码核验'}
          </button>
        )}
      </div>

      {/* 指标录入 */}
      <div className="mx-4 mt-3 bg-white rounded-2xl border border-slate-100 shadow-sm p-4 space-y-4">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">测量记录</p>

        {monitorType === 'vitalBP' ? (
          <>
            <div className="flex gap-3">
              <div className="flex-1">
                <p className="text-[10px] text-slate-500 font-bold mb-1">收缩压 (SBP)</p>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    value={sbp}
                    onChange={e => setSbp(e.target.value)}
                    placeholder="0"
                    className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-lg font-black text-slate-900 text-center focus:outline-none focus:ring-2 focus:ring-orange-300"
                  />
                  <span className="text-[10px] text-slate-400 shrink-0">mmHg</span>
                </div>
              </div>
              <div className="flex items-end pb-2 text-slate-400 font-black">/</div>
              <div className="flex-1">
                <p className="text-[10px] text-slate-500 font-bold mb-1">舒张压 (DBP)</p>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    value={dbp}
                    onChange={e => setDbp(e.target.value)}
                    placeholder="0"
                    className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-lg font-black text-slate-900 text-center focus:outline-none focus:ring-2 focus:ring-orange-300"
                  />
                  <span className="text-[10px] text-slate-400 shrink-0">mmHg</span>
                </div>
              </div>
            </div>

            <div className="flex gap-3">
              <div className="flex-1">
                <p className="text-[10px] text-slate-500 font-bold mb-1">测量部位</p>
                <div className="flex gap-1.5">
                  {(['左臂', '右臂'] as const).map(a => (
                    <button key={a} onClick={() => setArm(a)}
                      className={`flex-1 py-2 rounded-xl text-[10px] font-bold transition-colors ${arm === a ? 'bg-orange-500 text-white' : 'bg-slate-100 text-slate-500'}`}>
                      {a}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex-1">
                <p className="text-[10px] text-slate-500 font-bold mb-1">测量体位</p>
                <div className="flex gap-1.5">
                  {(['坐位', '卧位'] as const).map(p => (
                    <button key={p} onClick={() => setPosture(p)}
                      className={`flex-1 py-2 rounded-xl text-[10px] font-bold transition-colors ${posture === p ? 'bg-orange-500 text-white' : 'bg-slate-100 text-slate-500'}`}>
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </>
        ) : (
          <div>
            <p className="text-[10px] text-slate-500 font-bold mb-1">血糖值</p>
            <div className="flex items-center gap-1">
              <input
                type="number"
                step="0.1"
                value={glucose}
                onChange={e => setGlucose(e.target.value)}
                placeholder="0.0"
                className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-lg font-black text-slate-900 text-center focus:outline-none focus:ring-2 focus:ring-orange-300"
              />
              <span className="text-[10px] text-slate-400 shrink-0">mmol/L</span>
            </div>
            <p className="text-[10px] text-slate-400 mt-2">建议同时记录餐前/餐后状态与异常感受。</p>
          </div>
        )}
      </div>

      {/* 伴随症状 */}
      <div className="mx-4 mt-3 bg-white rounded-2xl border border-slate-100 shadow-sm p-4 space-y-3">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">伴随症状</p>
        <div className="flex flex-wrap gap-2">
          {BP_ABNORMALS.map(tag => (
            <button
              key={tag}
              onClick={() => toggleAbnormal(tag)}
              className={`px-3 py-1.5 rounded-full text-[10px] font-bold transition-colors border ${
                abnormals.includes(tag)
                  ? 'bg-red-500 text-white border-red-500'
                  : 'bg-slate-50 text-slate-600 border-slate-200'
              }`}
            >
              {tag}
            </button>
          ))}
        </div>
      </div>

      {/* 备注 */}
      <div className="mx-4 mt-3 bg-white rounded-2xl border border-slate-100 shadow-sm p-4 space-y-2">
        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">备注（可选）</p>
        <textarea
          rows={2}
          value={note}
          onChange={e => setNote(e.target.value)}
          placeholder="如：左右臂差异>20mmHg，建议复测…"
          className="w-full border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 resize-none focus:outline-none focus:ring-2 focus:ring-orange-200"
        />
      </div>

      {/* 提交 */}
      <div className="mx-4 mt-4">
        <button
          onClick={handleSubmit}
          className="w-full bg-orange-500 text-white py-4 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-orange-100"
        >
          <Send size={16} /> {monitorType === 'vitalBP' ? '提交血压测量记录' : '提交血糖测量记录'}
        </button>
      </div>

      {toast && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 bg-slate-900/90 text-white text-xs font-bold px-4 py-2.5 rounded-full z-50 shadow-lg whitespace-nowrap pointer-events-none">
          {toast}
        </div>
      )}
    </div>
  );
};

export default ServiceItemBP;
