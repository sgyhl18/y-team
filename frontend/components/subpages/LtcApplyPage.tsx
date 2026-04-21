import React, { useState, useRef } from 'react';
import { ArrowLeft, Heart, CheckCircle, ChevronRight, ClipboardList, MapPin, Calendar, Phone, AlertCircle, Upload } from 'lucide-react';
import { PersonaKey } from '../../types';
import { submitWorkOrder } from '../../api';
import { cityConfig } from '../../shared/city-configs';

interface LtcApplyPageProps {
  onBack: () => void;
  persona: PersonaKey;
  onNavigatePage?: (page: string) => void;
}

const LTC_STATUS: Record<PersonaKey, 'eligible' | 'enrolled' | 'ineligible'> = {
  li_father: 'enrolled',
  li_mother: 'eligible',
  li_main:   'ineligible',
  li_wife:   'ineligible',
  li_child:  'ineligible',
};

const APPLY_STEPS = [
  { title: '提交申请', desc: '本人或代办人携材料前往街道事务受理中心，或拨打12333在线申请', icon: ClipboardList },
  { title: '能力评估', desc: '评估员上门开展日常生活能力评估（约 1–2 周）', icon: MapPin },
  { title: '等待审核（约 30 天）', desc: '通过后颁发照护等级证明（L1–L6）', icon: Calendar },
  { title: '选择服务机构', desc: '可选居家护理、日间照料或机构照料三类模式', icon: Heart },
];

const LtcApplyPage: React.FC<LtcApplyPageProps> = ({ onBack, persona, onNavigatePage }) => {
  const status = LTC_STATUS[persona];
  const [step, setStep] = useState<'overview' | 'checklist'>('overview');
  const [submitting, setSubmitting] = useState(false);
  const [orderNo, setOrderNo] = useState('');
  const [toast, setToast] = useState('');
  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 2500); };
  const [uploadedFiles, setUploadedFiles] = useState<Record<number, string>>({});
  const fileInputRefs = useRef<Record<number, HTMLInputElement | null>>({});

  if (status === 'ineligible') {
    return (
      <div className="min-h-full bg-gray-50 flex flex-col">
        <div className="bg-white px-4 pt-safe-top pb-3 flex items-center gap-3 border-b border-gray-100 sticky top-0 z-10">
          <button onClick={onBack} className="p-1 -ml-1 text-gray-500"><ArrowLeft className="w-5 h-5" /></button>
          <h1 className="font-bold text-gray-900 text-base">长护险申请</h1>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center px-8 gap-5 pb-20">
          <div className="w-16 h-16 bg-blue-50 rounded-full flex items-center justify-center">
            <AlertCircle className="w-8 h-8 text-blue-400" />
          </div>
          <div className="text-center">
            <p className="font-bold text-gray-900 text-base mb-1">暂不符合申请条件</p>
            <p className="text-sm text-gray-400 leading-relaxed">
              长护险申请需要参保人在连续缴费满一定年限，且存在因疾病或年龄导致的日常生活能力丧失情况。当前档案暂不符合申请条件。
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (status === 'enrolled') {
    return (
      <div className="min-h-full bg-gray-50 flex flex-col">
        <div className="bg-white px-4 pt-safe-top pb-3 flex items-center gap-3 border-b border-gray-100 sticky top-0 z-10">
          <button onClick={onBack} className="p-1 -ml-1 text-gray-500"><ArrowLeft className="w-5 h-5" /></button>
          <h1 className="font-bold text-gray-900 text-base">长护险待遇详情</h1>
        </div>
        <div className="flex-1 px-4 py-5 space-y-4 pb-24">
          {/* Status hero */}
          <div className="bg-gradient-to-br from-blue-600 to-indigo-700 text-white rounded-2xl p-5 shadow-lg">
            <div className="flex items-center gap-2 mb-3">
              <CheckCircle className="w-5 h-5 text-emerald-300" />
              <span className="text-sm font-bold opacity-90">长护险：已享受待遇</span>
            </div>
            <p className="text-2xl font-black mb-1">L5 / L6 重度失能</p>
            <p className="text-[11px] opacity-70">居家护理模式 · 每周不少于 7 次</p>
          </div>

          {/* Current service */}
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 space-y-3">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">本月服务概况</p>
            {[
              { label: '本月应服务次数', value: '28 次' },
              { label: '已完成次数', value: '22 次' },
              { label: '护理员姓名', value: '张梅花（华氏护理）' },
              { label: '每次时长', value: '约 60 分钟' },
              { label: '月度基金支付', value: '¥3,500' },
              { label: '个人负担', value: '¥280' },
            ].map((item, i) => (
              <div key={i} className="flex justify-between items-center py-1.5 border-b border-gray-50 last:border-0">
                <span className="text-sm text-gray-500">{item.label}</span>
                <span className="text-sm font-bold text-gray-900">{item.value}</span>
              </div>
            ))}
          </div>

          {/* Actions */}
          {[
            { label: '核对本月服务记录', sub: '逐条确认护理员上门情况', icon: ClipboardList, onClick: () => onNavigatePage ? onNavigatePage('care-confirm') : showToast('请前往护理服务确认页面') },
            { label: '联系护理员', sub: '张梅花 138-****-5678', icon: Phone, onClick: () => showToast('正在呼叫护理员张梅花...') },
            { label: '申请调整服务等级', sub: '如病情变化可申请重新评估', icon: Calendar, onClick: () => showToast('申请已登记，工作人员将在1个工作日内联系您') },
          ].map((item, i) => (
            <div key={i} onClick={item.onClick} className="bg-white rounded-2xl px-4 py-3.5 flex items-center gap-3 shadow-sm border border-gray-100 active:bg-gray-50 cursor-pointer">
              <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center shrink-0">
                <item.icon className="w-5 h-5 text-blue-600" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-bold text-gray-900">{item.label}</p>
                <p className="text-[11px] text-gray-400">{item.sub}</p>
              </div>
              <ChevronRight className="w-4 h-4 text-gray-300" />
            </div>
          ))}
        </div>
        {toast && (
          <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-gray-900/90 text-white text-xs font-bold px-4 py-2.5 rounded-full z-50 shadow-lg whitespace-nowrap pointer-events-none">
            {toast}
          </div>
        )}
      </div>
    );
  }

  // eligible — show application flow
  if (step === 'checklist') {
    return (
      <div className="min-h-full bg-gray-50 flex flex-col">
        <div className="bg-white px-4 pt-safe-top pb-3 flex items-center gap-3 border-b border-gray-100 sticky top-0 z-10">
          <button onClick={() => setStep('overview')} className="p-1 -ml-1 text-gray-500"><ArrowLeft className="w-5 h-5" /></button>
          <h1 className="font-bold text-gray-900 text-base">申请材料清单</h1>
        </div>
        <div className="flex-1 px-4 py-5 space-y-3 pb-24">
          {[
            { item: '本人身份证 + 医保卡（原件+复印件）', required: true },
            { item: '户口本或居住证', required: true },
            { item: '近半年内医院诊断证明（含病情评估）', required: true },
            { item: '填写完整的《长护险申请表》', required: true },
            { item: '代办人证件（如代办需要）', required: false },
          ].map((row, i) => (
            <div key={i} className="bg-white rounded-2xl px-4 py-3 flex items-start gap-3 shadow-sm border border-gray-100">
              <div className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${row.required ? 'border-indigo-400' : 'border-gray-200'}`}>
                {row.required && <div className="w-2.5 h-2.5 rounded-full bg-indigo-500" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-gray-800">{row.item}</p>
                <p className="text-[10px] text-gray-400">{row.required ? '必须提供' : '建议提供'}</p>
                {uploadedFiles[i] && (
                  <p className="text-[10px] font-bold text-emerald-600 mt-0.5 truncate">{uploadedFiles[i]}</p>
                )}
              </div>
              <div className="shrink-0 mt-0.5">
                <input
                  type="file"
                  accept=".pdf,.jpg,.png,.jpeg"
                  className="hidden"
                  ref={el => { fileInputRefs.current[i] = el; }}
                  onChange={e => {
                    const file = e.target.files?.[0];
                    if (file) setUploadedFiles(prev => ({ ...prev, [i]: file.name }));
                  }}
                />
                <button
                  onClick={() => fileInputRefs.current[i]?.click()}
                  className={`flex items-center gap-1 text-[10px] font-bold px-2.5 py-1.5 rounded-lg transition-colors ${
                    uploadedFiles[i]
                      ? 'bg-emerald-50 text-emerald-600'
                      : 'bg-indigo-50 text-indigo-600 active:bg-indigo-100'
                  }`}
                >
                  <Upload className="w-3 h-3" />
                  {uploadedFiles[i] ? '已上传' : '上传'}
                </button>
              </div>
            </div>
          ))}
          <div className="bg-amber-50 border border-amber-100 rounded-2xl p-4">
            <p className="text-[11px] text-amber-800 leading-relaxed">
              申请受理地点：{cityConfig.sampleDistrict}{cityConfig.sampleStreet}社区事务受理服务中心（周一至周五 09:00–17:00）<br />
              热线：12333 · 在线申请：随申办市民云 App
            </p>
          </div>
          {orderNo && (
            <div className="bg-indigo-50 border border-indigo-100 rounded-2xl px-4 py-3 text-center">
              <p className="text-xs text-indigo-600 font-bold">申请已提交</p>
              <p className="text-xs font-mono text-indigo-500 mt-0.5">工单号：{orderNo}</p>
            </div>
          )}
          <button
            disabled={submitting}
            onClick={async () => {
              if (orderNo) { onBack(); return; }
              setSubmitting(true);
              try {
                const res = await submitWorkOrder(persona, {
                  type: 'ltc',
                  title: '长期护理保险申请',
                });
                setOrderNo(res.orderNo);
                // 写 localStorage 供管理端感知
                try {
                  const appPayload = {
                    applicantName: persona === 'li_mother' ? '王双控' : persona,
                    applicantAge: persona === 'li_mother' ? 71 : 0,
                    mainDisability: persona === 'li_mother'
                      ? '2型糖尿病合并高血压，日常生活自理能力下降，需长护险评估'
                      : '申请人自述日常生活自理能力下降',
                    underlyingDiseases: persona === 'li_mother' ? ['2型糖尿病', '高血压'] : [],
                    applyDate: new Date().toISOString(),
                    status: 'pending',
                    personaKey: persona,
                  };
                  localStorage.setItem('gryby_ltc_application', JSON.stringify(appPayload));
                } catch {}
              } catch {
                onBack();
              } finally {
                setSubmitting(false);
              }
            }}
            className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold text-sm shadow-lg shadow-indigo-100 active:scale-95 transition-transform disabled:opacity-60"
          >
            {submitting ? '提交中...' : orderNo ? '返回' : '提交申请并了解流程'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-gray-50 flex flex-col">
      <div className="bg-white px-4 pt-safe-top pb-3 flex items-center gap-3 border-b border-gray-100 sticky top-0 z-10">
        <button onClick={onBack} className="p-1 -ml-1 text-gray-500"><ArrowLeft className="w-5 h-5" /></button>
        <h1 className="font-bold text-gray-900 text-base">长护险申请</h1>
      </div>
      <div className="flex-1 px-4 py-5 space-y-4 pb-24">
        {/* Hero */}
        <div className="bg-gradient-to-br from-purple-600 to-indigo-700 text-white rounded-2xl p-5 shadow-lg">
          <p className="text-[10px] font-bold opacity-70 uppercase tracking-widest mb-1">上海市长期护理保险</p>
          <p className="text-xl font-black mb-2">符合申请条件</p>
          <p className="text-[11px] opacity-80 leading-relaxed">
            根据档案评估，当前参保人存在日常能力障碍，符合长护险申请前提条件。通过后可获得居家护理、日间照料等专业服务，大幅减轻家庭照护负担。
          </p>
        </div>

        {/* Benefit preview */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 space-y-3">
          <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">预计可享受待遇</p>
          {[
            { label: '护理等级（预估）', value: 'L3–L4 中度失能' },
            { label: '每周服务次数', value: '3–5 次' },
            { label: '月度基金支付', value: '约 ¥1,500–2,500' },
            { label: '个人负担比例', value: '约 10–15%' },
          ].map((item, i) => (
            <div key={i} className="flex justify-between items-center py-1.5 border-b border-gray-50 last:border-0">
              <span className="text-sm text-gray-500">{item.label}</span>
              <span className="text-sm font-bold text-gray-900">{item.value}</span>
            </div>
          ))}
        </div>

        {/* Steps */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 space-y-4">
          <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">申请流程</p>
          {APPLY_STEPS.map((s, i) => (
            <div key={i} className="flex gap-3">
              <div className="flex flex-col items-center">
                <div className="w-8 h-8 bg-purple-50 rounded-xl flex items-center justify-center shrink-0">
                  <s.icon className="w-4 h-4 text-purple-600" />
                </div>
                {i < APPLY_STEPS.length - 1 && <div className="w-0.5 h-6 bg-purple-100 mt-1" />}
              </div>
              <div className="pb-3">
                <p className="text-sm font-bold text-gray-900">{s.title}</p>
                <p className="text-[11px] text-gray-400 mt-0.5 leading-relaxed">{s.desc}</p>
              </div>
            </div>
          ))}
        </div>

        <button
          onClick={() => setStep('checklist')}
          className="w-full py-4 bg-purple-600 text-white rounded-2xl font-bold text-sm shadow-lg shadow-purple-100 active:scale-95 transition-transform flex items-center justify-center gap-2"
        >
          <ClipboardList className="w-4 h-4" />
          查看申请材料清单
        </button>
      </div>
    </div>
  );
};

export default LtcApplyPage;
