
import React from 'react';
import { ChevronLeft, Info, BookOpen, ShieldCheck, HeartPulse } from 'lucide-react';
import { PersonaKey } from '../../types';
import { cityConfig } from '../../shared/city-configs';

interface Props {
  onBack: () => void;
  persona: PersonaKey;
}

// 各城市医保政策文案（门诊统筹、住院统筹、安全网提醒）
const CITY_POLICY = {
  shanghai: {
    employeeType:  '上海市职工基本医疗保险',
    residentType:  '上海市居民基本医疗保险',
    outpatientEmployee: '一级医疗机构不设起付线，报销比例约70%；二级/三级设有起付线，需使用个人账户或现金支付。',
    outpatientResident: '基层医疗机构报销比例约70%，年度封顶线较低（约400-600元）。',
    inpatientEmployee:  '起付线随医院等级调整（一级100元起）。政策范围内费用报销比例最高可达90%（退休人员更高）。',
    inpatientResident:  '起付标准较高，报销比例通常在50%-75%之间，建议配置大病保险。',
    safetyEmployee:     '创新药械、高端耗材及再住院高额自付',
    safetyResident:     '居民医保的高起付线与低报销比',
    familyAccount:      '职工医保个人账户余额，可授权给父母、配偶、子女使用，支付其参加居民医保的费用或医疗自付部分。',
  },
  beijing: {
    employeeType:  '北京市城镇职工基本医疗保险',
    residentType:  '北京市城乡居民基本医疗保险',
    outpatientEmployee: '社区卫生服务中心起付线50元，报销比例90%；三级医院起付线100元，报销比例70%（退休人员报销更高）。',
    outpatientResident: '基层医疗机构报销比例约50%-60%，三级医院起付线300元，封顶线约3,000元/年。',
    inpatientEmployee:  '三级医院起付线1,300元，政策范围内报销比例85%（退休人员90%）；一级医院起付线200元。',
    inpatientResident:  '三级医院起付线1,300元，报销比例约65%-75%；建议配置补充商业险覆盖自付缺口。',
    safetyEmployee:     '创新药、特需门诊及进口耗材高额自付',
    safetyResident:     '居民医保起付线高、报销比例有限，高额住院风险较大',
    familyAccount:      '北京职工医保个人账户可用于本人及家庭成员在定点医疗机构的医疗费用支付，支持家庭共济使用。',
  },
  yiyang: {
    employeeType:  '益阳市职工基本医疗保险',
    residentType:  '益阳市城乡居民基本医疗保险',
    outpatientEmployee: '基层医疗机构门诊起付线较低，报销比例约75%；县级以上医院设有起付线，报销比例约60%-70%。',
    outpatientResident: '乡镇/社区卫生院报销比例约60%，年度封顶线约300-500元；建议首诊在基层以提高报销比例。',
    inpatientEmployee:  '县级医院起付线400元，报销比例约85%；省级三甲医院起付线1,500元，报销比例约75%。',
    inpatientResident:  '县级医院起付线300元，报销比例约75%；三级医院起付线较高，报销比例约65%，建议配置大病商业险。',
    safetyEmployee:     '转外就医及跨省自费、创新药械自付',
    safetyResident:     '城乡居民医保报销比例相对有限，大病及转院自付比例较高',
    familyAccount:      '益阳市职工医保个人账户余额可用于支付家庭成员在定点医院的门诊及住院个人自付部分，同步支持居民医保参保缴费。',
  },
};

const MedicalPolicyPage: React.FC<Props> = ({ onBack, persona }) => {
  const isFather = persona === 'li_father';
  const isMother = persona === 'li_mother';
  const isEmployee = persona === 'li_main' || persona === 'li_father' || persona === 'li_wife';
  const cityCode = cityConfig.cityCode as keyof typeof CITY_POLICY;
  const policy = CITY_POLICY[cityCode] ?? CITY_POLICY.shanghai;

  return (
    <div className="h-full bg-gray-50 flex flex-col">
      <div className="bg-white px-4 py-3 flex items-center border-b border-gray-100 h-[64px] shrink-0 sticky top-0 z-20">
        <button onClick={onBack} className="p-1 -ml-2"><ChevronLeft className="w-6 h-6 text-gray-700" /></button>
        <h1 className="text-base font-bold text-gray-900 flex-1 text-center pr-6">医保政策解读</h1>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {/* Policy Notice */}
        <div className="bg-blue-50 p-4 rounded-xl flex gap-3 border border-blue-100">
           <Info className="w-5 h-5 text-blue-600 shrink-0" />
           <div>
              <p className="text-xs font-bold text-blue-900">当前视角适用：{isEmployee ? policy.employeeType : policy.residentType}</p>
              <p className="text-[10px] text-blue-800/70 mt-1">{`数据基于${cityConfig.sampleDistrict}最新政策口径计算，仅供参考。`}</p>
           </div>
        </div>

        {/* 1. Outpatient/Inpatient */}
        <section>
           <h3 className="font-bold text-gray-800 text-xs mb-3 flex items-center gap-2">
             <BookOpen className="w-4 h-4 text-blue-600" /> 基础结算政策
           </h3>
           <div className="bg-white rounded-xl border border-gray-100 divide-y divide-gray-50 overflow-hidden shadow-sm">
              <div className="p-4">
                 <h4 className="text-sm font-black text-gray-900 mb-1">普通门诊统筹</h4>
                 <p className="text-[11px] text-gray-500 leading-relaxed">
                   {isEmployee ? policy.outpatientEmployee : policy.outpatientResident}
                 </p>
              </div>
              <div className="p-4">
                 <h4 className="text-sm font-black text-gray-900 mb-1">住院统筹</h4>
                 <p className="text-[11px] text-gray-500 leading-relaxed">
                   {isEmployee ? policy.inpatientEmployee : policy.inpatientResident}
                 </p>
              </div>
           </div>
        </section>

        {/* 2. Special Incremental Policies */}
        <section>
           <h3 className="font-bold text-gray-800 text-xs mb-3 flex items-center gap-2">
             <ShieldCheck className="w-4 h-4 text-emerald-600" /> 增量保障政策
           </h3>
           <div className="space-y-3">
              {(isFather || isMother) && (
                <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
                   <div className="flex justify-between items-center mb-2">
                      <h4 className="text-sm font-black text-gray-900">门诊慢特病 (门慢特)</h4>
                      <span className="bg-orange-100 text-orange-600 text-[9px] font-black px-2 py-0.5 rounded">待遇中</span>
                   </div>
                   <p className="text-[11px] text-gray-500 leading-relaxed">
                     针对高血压、糖尿病等长期病，门诊开药可享受住院级的报销待遇。系统检测到您已完成备案，正享受相关待遇。
                   </p>
                </div>
              )}

              {isFather && (
                <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
                   <div className="flex justify-between items-center mb-2">
                      <h4 className="text-sm font-black text-gray-900">长期护理保险 (长护险)</h4>
                      <span className="bg-purple-100 text-purple-600 text-[9px] font-black px-2 py-0.5 rounded">待遇中</span>
                   </div>
                   <p className="text-[11px] text-gray-500 leading-relaxed">
                     为失能人员提供居家或机构照护服务费用补偿。目前李长护已通过评估，可享{cityConfig.ltcPolicyLabel}定额服务包。
                   </p>
                </div>
              )}

              <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
                 <div className="flex justify-between items-center mb-2">
                    <h4 className="text-sm font-black text-gray-900">个人账户家庭共济</h4>
                 </div>
                 <p className="text-[11px] text-gray-500 leading-relaxed">
                   {policy.familyAccount}
                 </p>
              </div>
           </div>
        </section>

        {/* 3. Safety Net */}
        <section className="bg-indigo-600 p-5 rounded-2xl text-white shadow-xl relative overflow-hidden">
           <div className="absolute top-0 right-0 p-4 opacity-10"><HeartPulse className="w-16 h-16" /></div>
           <h4 className="text-sm font-black mb-2 flex items-center gap-2">
             保障安全网提醒
           </h4>
           <p className="text-[11px] opacity-80 leading-relaxed">
             医保是基础。对于{isEmployee ? policy.safetyEmployee : policy.safetyResident}，建议配合"闭环管理任务"获取更优的补充商业保险权益。
           </p>
        </section>
      </div>
      
      <div className="p-4 pb-8">
         <button onClick={onBack} className="w-full py-3 bg-gray-900 text-white rounded-xl font-bold text-sm">已阅读并理解</button>
      </div>
    </div>
  );
};

export default MedicalPolicyPage;
