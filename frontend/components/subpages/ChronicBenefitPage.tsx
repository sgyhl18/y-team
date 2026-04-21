import React, { useState, useRef } from 'react';
import { ArrowLeft, CheckCircle, ChevronRight, AlertCircle, ClipboardList, MapPin, Calendar, FileText, Upload } from 'lucide-react';
import { PersonaKey } from '../../types';
import { submitWorkOrder } from '../../api';
import { cityConfig } from '../../shared/city-configs';

interface ChronicBenefitPageProps {
  onBack: () => void;
  persona: PersonaKey;
}

const CHRONIC_DISEASES_MOCK: Record<PersonaKey, { name: string; icd: string; enrolled: boolean }[]> = {
  li_main:   [],
  li_wife:   [],
  li_child:  [],
  li_father: [
    { name: '脑卒中后遗症', icd: 'I63', enrolled: true },
    { name: '原发性高血压', icd: 'I10', enrolled: false },
  ],
  li_mother: [
    { name: '2型糖尿病', icd: 'E11', enrolled: true },
    { name: '原发性高血压', icd: 'I10', enrolled: false },
  ],
};

const STEPS = [
  { title: '到签约社区卫生中心', desc: '携带身份证、医保卡及病历本（近6个月）', icon: MapPin },
  { title: '申请慢性病专病备案', desc: '由家庭医生确认诊断并填写备案表', icon: ClipboardList },
  { title: '等待审核（约5个工作日）', desc: '审核通过后短信通知，医保卡自动开通待遇', icon: Calendar },
  { title: '享受门慢特就诊待遇', desc: '每次就诊报销比例提升至85%（职工）/ 70%（居民）', icon: CheckCircle },
];

const ChronicBenefitPage: React.FC<ChronicBenefitPageProps> = ({ onBack, persona }) => {
  const diseases = CHRONIC_DISEASES_MOCK[persona] ?? [];
  const [step, setStep] = useState<'overview' | 'checklist' | 'done'>('overview');
  const [submitting, setSubmitting] = useState(false);
  const [orderNo, setOrderNo] = useState('');
  const [uploadedFiles, setUploadedFiles] = useState<Record<number, string>>({});
  const fileInputRefs = useRef<Record<number, HTMLInputElement | null>>({});

  if (diseases.length === 0) {
    return (
      <div className="min-h-full bg-gray-50 flex flex-col">
        <div className="bg-white px-4 pt-safe-top pb-3 flex items-center gap-3 border-b border-gray-100 sticky top-0 z-10">
          <button onClick={onBack} className="p-1 -ml-1 text-gray-500"><ArrowLeft className="w-5 h-5" /></button>
          <h1 className="font-bold text-gray-900 text-base">门慢特待遇申请</h1>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center px-8 gap-5 pb-20">
          <div className="w-16 h-16 bg-green-50 rounded-full flex items-center justify-center">
            <CheckCircle className="w-8 h-8 text-green-500" />
          </div>
          <div className="text-center">
            <p className="font-bold text-gray-900 text-base mb-1">暂无慢性病诊断</p>
            <p className="text-sm text-gray-400 leading-relaxed">
              当前档案中未检测到慢性病诊断记录，门慢特待遇申请适用于高血压、糖尿病等纳入管理的慢性病患者。
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (step === 'done') {
    return (
      <div className="min-h-full bg-gray-50 flex flex-col">
        <div className="bg-white px-4 pt-safe-top pb-3 flex items-center gap-3 border-b border-gray-100 sticky top-0 z-10">
          <button onClick={onBack} className="p-1 -ml-1 text-gray-500"><ArrowLeft className="w-5 h-5" /></button>
          <h1 className="font-bold text-gray-900 text-base">门慢特待遇申请</h1>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center px-8 gap-6 pb-20">
          <div className="w-20 h-20 bg-emerald-50 rounded-full flex items-center justify-center">
            <CheckCircle className="w-10 h-10 text-emerald-500" />
          </div>
          <div className="text-center">
            <p className="font-bold text-gray-900 text-lg mb-2">申请已提交</p>
            {orderNo && (
              <p className="text-xs font-mono text-indigo-600 bg-indigo-50 rounded-lg px-3 py-1.5 mb-2">
                工单号：{orderNo}
              </p>
            )}
            <p className="text-sm text-gray-400 leading-relaxed">
              请携带以下材料前往签约社区卫生服务中心。审核通过后系统将自动更新保障状态并调整 P 分。
            </p>
          </div>
          <div className="w-full bg-white rounded-2xl p-4 shadow-sm border border-gray-100 space-y-2">
            {['身份证 + 医保卡（原件）', '近6个月内的慢性病相关病历/检验报告', '签约家庭医生联系方式（可选）'].map((item, i) => (
              <div key={i} className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                <p className="text-sm text-gray-700">{item}</p>
              </div>
            ))}
          </div>
          <button onClick={() => setStep('overview')} className="w-full py-4 bg-gray-100 text-gray-700 rounded-2xl font-bold text-sm">
            返回
          </button>
        </div>
      </div>
    );
  }

  if (step === 'checklist') {
    return (
      <div className="min-h-full bg-gray-50 flex flex-col">
        <div className="bg-white px-4 pt-safe-top pb-3 flex items-center gap-3 border-b border-gray-100 sticky top-0 z-10">
          <button onClick={() => setStep('overview')} className="p-1 -ml-1 text-gray-500"><ArrowLeft className="w-5 h-5" /></button>
          <h1 className="font-bold text-gray-900 text-base">准备申请材料</h1>
        </div>
        <div className="flex-1 px-4 py-5 space-y-4 pb-24">
          <p className="text-sm text-gray-500 leading-relaxed">请确认以下材料已准备齐全，然后前往社区卫生服务中心办理。</p>
          <div className="space-y-3">
            {[
              { label: '身份证原件', required: true },
              { label: '医保卡原件', required: true },
              { label: '近6个月门诊/住院病历（含慢性病诊断）', required: true },
              { label: '相关检验报告（血糖/血压记录等）', required: false },
              { label: '已签约家庭医生信息', required: false },
            ].map((item, i) => (
              <div key={i} className="bg-white rounded-xl px-4 py-3 flex items-center gap-3 shadow-sm border border-gray-100">
                <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${item.required ? 'border-indigo-400' : 'border-gray-200'}`}>
                  {item.required && <div className="w-2.5 h-2.5 rounded-full bg-indigo-500" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-gray-800">{item.label}</p>
                  <p className="text-[10px] text-gray-400">{item.required ? '必须提供' : '建议提供（加快审核）'}</p>
                  {uploadedFiles[i] && (
                    <p className="text-[10px] font-bold text-emerald-600 mt-0.5 truncate">{uploadedFiles[i]}</p>
                  )}
                </div>
                <div className="shrink-0">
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
          </div>
          <button
            disabled={submitting}
            onClick={async () => {
              const unenrolled = diseases.filter(d => !d.enrolled);
              const title = unenrolled.length > 0
                ? `${unenrolled[0].name}门慢特备案申请`
                : '门慢特备案申请';
              setSubmitting(true);
              try {
                const res = await submitWorkOrder(persona, { type: 'chronic', title });
                setOrderNo(res.orderNo);
              } catch {
                setOrderNo('');
              } finally {
                setSubmitting(false);
                setStep('done');
              }
            }}
            className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold text-sm shadow-lg shadow-indigo-100 active:scale-95 transition-transform disabled:opacity-60"
          >
            {submitting ? '提交中...' : '确认已准备完成'}
          </button>
        </div>
      </div>
    );
  }

  const unenrolled = diseases.filter(d => !d.enrolled);

  return (
    <div className="min-h-full bg-gray-50 flex flex-col">
      <div className="bg-white px-4 pt-safe-top pb-3 flex items-center gap-3 border-b border-gray-100 sticky top-0 z-10">
        <button onClick={onBack} className="p-1 -ml-1 text-gray-500"><ArrowLeft className="w-5 h-5" /></button>
        <h1 className="font-bold text-gray-900 text-base">门慢特待遇申请</h1>
      </div>

      <div className="flex-1 px-4 py-5 space-y-4 pb-24">
        {/* Benefit intro card */}
        <div className="bg-gradient-to-br from-indigo-600 to-blue-700 text-white rounded-2xl p-5 shadow-lg">
          <p className="text-[10px] font-bold opacity-70 uppercase tracking-widest mb-1">门诊慢特病待遇</p>
          <p className="text-xl font-black mb-2">提升报销比例，减少自费压力</p>
          <p className="text-[11px] opacity-80 leading-relaxed">
            纳入门慢特管理后，相关慢性病就诊费用可参照住院标准报销，职工医保报销比例可达 85%，居民医保可达 70%。
          </p>
        </div>

        {/* Disease status */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 space-y-3">
          <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">慢性病档案状态</p>
          {diseases.map((d, i) => (
            <div key={i} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
              <div>
                <p className="text-sm font-bold text-gray-900">{d.name}</p>
                <p className="text-[10px] text-gray-400">ICD-10: {d.icd}</p>
              </div>
              {d.enrolled ? (
                <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full">
                  <CheckCircle className="w-3 h-3" /> 已备案
                </span>
              ) : (
                <span className="flex items-center gap-1 text-[10px] font-bold text-orange-600 bg-orange-50 px-2.5 py-1 rounded-full">
                  <AlertCircle className="w-3 h-3" /> 未备案
                </span>
              )}
            </div>
          ))}
        </div>

        {/* Call to action if has unenrolled */}
        {unenrolled.length > 0 && (
          <div className="bg-amber-50 border border-amber-100 rounded-2xl p-4">
            <p className="text-sm font-bold text-amber-800 mb-1">
              {unenrolled.map(d => d.name).join('、')} 尚未完成门慢特备案
            </p>
            <p className="text-[11px] text-amber-700 leading-relaxed">
              备案后每次就诊可减少约 30–40% 自付费用，全年预估可节省 ¥2,000–6,000。
            </p>
          </div>
        )}

        {/* Apply steps */}
        <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 space-y-4">
          <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">办理流程（线下）</p>
          {STEPS.map((s, i) => (
            <div key={i} className="flex gap-3">
              <div className="flex flex-col items-center">
                <div className="w-8 h-8 bg-indigo-50 rounded-xl flex items-center justify-center shrink-0">
                  <s.icon className="w-4 h-4 text-indigo-600" />
                </div>
                {i < STEPS.length - 1 && <div className="w-0.5 h-6 bg-indigo-100 mt-1" />}
              </div>
              <div className="pb-3">
                <p className="text-sm font-bold text-gray-900">{s.title}</p>
                <p className="text-[11px] text-gray-400 mt-0.5 leading-relaxed">{s.desc}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Document preparation button */}
        <button
          onClick={() => setStep('checklist')}
          className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold text-sm shadow-lg shadow-indigo-100 active:scale-95 transition-transform flex items-center justify-center gap-2"
        >
          <FileText className="w-4 h-4" />
          查看申请材料清单
        </button>

        {/* Nearest clinic */}
        <div className="bg-white rounded-2xl overflow-hidden shadow-sm border border-gray-100">
          <div className="px-4 py-3 border-b border-gray-50">
            <p className="text-xs font-bold text-gray-700 flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-indigo-500" />
              就近社区卫生服务中心
            </p>
          </div>
          <div className="px-4 py-3 flex justify-between items-center">
            <div>
              <p className="text-sm font-bold text-gray-900">{cityConfig.communityHealthCenterShort}</p>
              <p className="text-[11px] text-gray-400 mt-0.5">周一至周五 08:00–17:00 · 距您 0.8 km</p>
            </div>
            <ChevronRight className="w-4 h-4 text-gray-300" />
          </div>
        </div>
      </div>
    </div>
  );
};

export default ChronicBenefitPage;
