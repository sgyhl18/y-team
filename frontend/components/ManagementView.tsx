
import React, { useState, useRef } from 'react';
import { 
  Heart, 
  Stethoscope, 
  ClipboardList, 
  AlertCircle,
  CheckCircle2,
  Unlock,
  ChevronRight,
  ShieldCheck,
  Zap,
  Activity,
  User,
  ExternalLink,
  Info,
  Clock,
  PlusCircle,
  FileText,
  HelpCircle,
  X,
  Phone,
  MapPin,
  ChevronDown,
  ChevronUp,
  TrendingDown,
  ArrowRight
} from 'lucide-react';

interface Props {
  isPurchased: boolean;
  onPurchase: () => void;
}

const ManagementView: React.FC<Props> = ({ isPurchased, onPurchase }) => {
  // 弹窗状态管理
  const [showRiskPopup, setShowRiskPopup] = useState(false);
  const [showProductInfo, setShowProductInfo] = useState(false);
  const [showAssistPopup, setShowAssistPopup] = useState(false);
  const [showSuiYuePopup, setShowSuiYuePopup] = useState(false);
  const [showPDCPopup, setShowPDCPopup] = useState(false);
  const [showMaterialPopup, setShowMaterialPopup] = useState(false);
  
  // 权益详情弹窗状态
  const [showBenefitAPopup, setShowBenefitAPopup] = useState(false);
  const [showBenefitBPopup, setShowBenefitBPopup] = useState(false);
  const [showBenefitCPopup, setShowBenefitCPopup] = useState(false);
  
  // 交互状态
  const [expandBasis, setExpandBasis] = useState(true);
  const [highlightTask, setHighlightTask] = useState(false);
  const taskRef = useRef<HTMLDivElement>(null);

  // 滚动到任务并高亮
  const scrollToTask = () => {
    taskRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightTask(true);
    setTimeout(() => setHighlightTask(false), 2000);
  };

  // 1. 未购买页面逻辑 (Landing Page)
  const renderLanding = () => (
    <div className="flex flex-col gap-4 px-4 pb-32">
      <section className="bg-emerald-600 text-white rounded-2xl p-5 mt-2 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-40 h-40 bg-white/10 rounded-full -mr-20 -mt-20"></div>
        <div className="flex justify-between items-start relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-pink-100 border-2 border-white/50 flex items-center justify-center overflow-hidden">
              <User size={24} className="text-pink-500" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-lg">王双控</span>
                <span className="text-[10px] bg-emerald-700/50 px-2 py-0.5 rounded border border-white/20 font-medium">74岁 | 居民医保</span>
              </div>
              <p className="text-[10px] text-emerald-100 font-medium mt-1">系统已根据您的医保记录识别风险</p>
            </div>
          </div>
        </div>
        <div className="mt-6 flex gap-2 relative z-10">
          <button 
            onClick={() => setExpandBasis(!expandBasis)}
            className={`flex-1 py-2 rounded-lg text-[10px] font-bold shadow-sm transition-all ${expandBasis ? 'bg-white text-emerald-700' : 'bg-emerald-700/50 text-white'}`}
          >
            推荐理由
          </button>
          <button 
            onClick={() => setShowProductInfo(true)}
            className="flex-1 bg-emerald-700/50 py-2 rounded-lg text-[10px] font-bold active:scale-95 transition-all"
          >
            查看产品说明
          </button>
          <button 
            onClick={() => setShowAssistPopup(true)}
            className="flex-1 bg-emerald-700/50 py-2 rounded-lg text-[10px] font-bold active:scale-95 transition-all"
          >
            药店/客服协助
          </button>
        </div>
      </section>

      {/* 卡片：为什么向您推荐？ */}
      <section className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-50 bg-slate-50/30 flex items-center gap-2">
          <div className="w-1.5 h-6 bg-emerald-500 rounded-full"></div>
          <h2 className="font-bold text-slate-800 text-sm">为什么向您推荐这份保障？</h2>
        </div>
        <div className="p-5">
          <ul className="space-y-4">
            <li className="flex items-start gap-3">
              <div className="w-5 h-5 rounded-full bg-emerald-50 flex items-center justify-center flex-shrink-0 mt-0.5"><CheckCircle2 size={12} className="text-emerald-500" /></div>
              <p className="text-xs text-slate-600 leading-relaxed">根据您近12个月医保结算与就医记录，系统识别到“心脑梗住院个人支付风险”较突出</p>
            </li>
            <li className="flex items-start gap-3">
              <div className="w-5 h-5 rounded-full bg-emerald-50 flex items-center justify-center flex-shrink-0 mt-0.5"><CheckCircle2 size={12} className="text-emerald-500" /></div>
              <p className="text-xs text-slate-600 leading-relaxed">这份保障用于兜住住院场景下的个人支付风险；同时通过完成管理任务解锁激励，并为次年保障升级做准备</p>
            </li>
          </ul>
          {expandBasis && (
            <div className="mt-4 p-3 bg-slate-50 rounded-xl border border-slate-100 animate-in fade-in slide-in-from-top-1">
              <p className="text-[10px] text-slate-500 leading-relaxed">· 参考要素：相关诊断记录、费用结构、复诊随访规律等</p>
              <p className="text-[10px] text-slate-500 mt-1">· 数据来源：医保结算与处方购药记录（已授权）</p>
            </div>
          )}
        </div>
      </section>

      {/* 基础保障展示 */}
      <section className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-50 flex items-center gap-2">
          <ShieldCheck className="text-emerald-600" size={18} />
          <h2 className="font-bold text-slate-800 text-sm">基础保障：心脑梗住院 100% 兜底</h2>
        </div>
        <div className="p-5">
          <div className="space-y-4">
            <div className="flex justify-between items-center py-1.5 border-b border-slate-50">
              <span className="text-xs text-slate-500">给付比例</span>
              <span className="text-xs font-bold text-emerald-600">100%</span>
            </div>
            <div className="flex justify-between items-center py-1.5 border-b border-slate-50">
              <span className="text-xs text-slate-500">年度上限</span>
              <span className="text-xs font-bold text-slate-800">1,000,000 元</span>
            </div>
          </div>
          <button 
            onClick={() => setShowRiskPopup(true)}
            className="w-full mt-6 py-4 bg-emerald-50 text-emerald-700 text-xs font-bold rounded-xl border border-emerald-100 flex items-center justify-center gap-2"
          >
            看看一次心脑梗住院要花多少
            <ExternalLink size={14} />
          </button>
        </div>
      </section>

      {/* 任务与权益 */}
      <section className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-50">
          <h2 className="font-bold text-slate-800 text-sm flex items-center gap-2">
            <ClipboardList className="text-emerald-600" size={18} />
            越坚持管理，权益越多
          </h2>
          <p className="text-[10px] text-slate-400 font-medium mt-1">完成任务 → 直接解锁对应保障权益</p>
        </div>
        <div className="p-5 space-y-3">
          <div onClick={() => setShowBenefitAPopup(true)} className="p-4 bg-slate-50/50 rounded-xl border border-slate-100 flex justify-between items-center cursor-pointer active:bg-slate-100">
             <div className="flex gap-3 flex-1">
               <div className="w-10 h-10 bg-white rounded-lg border border-slate-100 flex items-center justify-center text-emerald-600 shrink-0"><Activity size={18}/></div>
               <div>
                  <h3 className="text-sm font-bold text-slate-800">三高指标定期检测并上传</h3>
                  <p className="text-[9px] text-slate-400 font-bold mt-0.5">每季度 · → 解锁：活力GO积分 + 药品折扣</p>
               </div>
             </div>
             <Info size={14} className="text-slate-300 shrink-0"/>
          </div>
          <div onClick={() => setShowBenefitBPopup(true)} className="p-4 bg-slate-50/50 rounded-xl border border-slate-100 flex justify-between items-center cursor-pointer active:bg-slate-100">
             <div className="flex gap-3 flex-1">
               <div className="w-10 h-10 bg-white rounded-lg border border-slate-100 flex items-center justify-center text-emerald-600 shrink-0"><FileText size={18}/></div>
               <div>
                  <h3 className="text-sm font-bold text-slate-800">用药依从性续方记录</h3>
                  <p className="text-[9px] text-slate-400 font-bold mt-0.5">每月 · → 解锁：互联网医院购药5折</p>
               </div>
             </div>
             <Info size={14} className="text-slate-300 shrink-0"/>
          </div>
          <div onClick={() => setShowBenefitCPopup(true)} className="p-4 bg-slate-50/50 rounded-xl border border-slate-100 flex justify-between items-center cursor-pointer active:bg-slate-100">
             <div className="flex gap-3 flex-1">
               <div className="w-10 h-10 bg-white rounded-lg border border-slate-100 flex items-center justify-center text-orange-500 shrink-0"><TrendingDown size={18}/></div>
               <div>
                  <h3 className="text-sm font-bold text-slate-800">运动达标(活力GO步数)</h3>
                  <p className="text-[9px] text-slate-400 font-bold mt-0.5">每周 · → 解锁：门诊绿通 + 就医陪诊</p>
               </div>
             </div>
             <Info size={14} className="text-slate-300 shrink-0"/>
          </div>
        </div>
      </section>

      {/* 底部按钮 */}
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 w-full max-w-md px-6 z-50">
        <button 
          onClick={onPurchase}
          className="w-full bg-emerald-600 text-white py-4 rounded-2xl font-bold shadow-2xl shadow-emerald-600/40 flex items-center justify-center gap-2"
        >
          加入保障方案 (去投保)
          <ChevronRight size={18} />
        </button>
      </div>
    </div>
  );

  // 2. 已购买页面逻辑 (Dashboard)
  const renderDashboard = () => (
    <div className="flex flex-col gap-4 px-4 pb-32">
      <section className="bg-emerald-600 text-white rounded-2xl p-5 mt-2 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-40 h-40 bg-white/10 rounded-full -mr-20 -mt-20"></div>
        <div className="flex justify-between items-start relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-pink-100 border-2 border-white/50 flex items-center justify-center overflow-hidden">
              <User size={24} className="text-pink-500" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-lg">王双控</span>
                <span className="text-[10px] bg-emerald-700 px-2 py-0.5 rounded border border-white/20 font-bold">保障中</span>
              </div>
              <p className="text-[10px] text-emerald-100 font-medium mt-1">2026年度周期已开始</p>
            </div>
          </div>
          <button onClick={() => setShowProductInfo(true)} className="p-2 bg-emerald-700/50 rounded-lg border border-white/20"><Info size={18} /></button>
        </div>
        <div className="mt-5 flex gap-2 relative z-10">
          <button className="flex-1 bg-white text-emerald-700 py-2.5 rounded-lg text-[10px] font-black shadow-sm">如何报销</button>
          <button onClick={scrollToTask} className="flex-1 bg-emerald-700/50 py-2.5 rounded-lg text-[10px] font-bold border border-white/10">查看任务进度</button>
        </div>
      </section>

      {/* 报销概况 */}
      <section className="bg-white rounded-2xl shadow-sm border border-slate-100 p-5">
        <div className="flex items-center gap-2 mb-4">
          <ShieldCheck className="text-emerald-600" size={18} />
          <h2 className="font-bold text-slate-800 text-sm">保障权益与使用</h2>
        </div>
        <div className="grid grid-cols-2 gap-3">
           <div className="bg-emerald-50/50 p-4 rounded-xl border border-emerald-100">
              <p className="text-[10px] text-emerald-600 font-bold mb-1">今年已理赔</p>
              <div className="text-xl font-black text-slate-900">¥ 2,450</div>
           </div>
           <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
              <p className="text-[10px] text-slate-500 font-bold mb-1">剩余额度</p>
              <div className="text-xl font-black text-slate-900">¥ 99.7<span className="text-xs font-normal">万</span></div>
           </div>
        </div>
        <button onClick={() => setShowMaterialPopup(true)} className="w-full mt-4 py-3 border border-slate-200 rounded-xl text-slate-500 text-[10px] font-bold">报销材料清单</button>
      </section>

      {/* 任务清单 */}
      <section ref={taskRef} className={`bg-white rounded-2xl shadow-sm border border-slate-100 p-5 transition-all duration-700 ${highlightTask ? 'ring-2 ring-emerald-500' : ''}`}>
        <div className="flex justify-between items-center mb-4">
          <h2 className="font-bold text-slate-800 text-sm flex items-center gap-2"><ClipboardList className="text-emerald-600" size={18} />我的任务清单</h2>
          <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-full">Q1 周期中</span>
        </div>
        <div className="space-y-3">
          {/* 任务1: 三高指标 - 本季度待完成 */}
          <div className="p-4 rounded-xl bg-emerald-50/30 border border-emerald-100">
             <div className="flex gap-3 mb-3">
               <div className="w-10 h-10 bg-white rounded-xl shadow-sm border border-emerald-100 flex items-center justify-center text-emerald-600"><Activity size={18}/></div>
               <div>
                 <h3 className="text-sm font-bold text-slate-800">三高指标检测并上传</h3>
                 <p className="text-[10px] text-slate-500">本季度尚未上传 · 解锁活力GO积分</p>
               </div>
             </div>
             <button className="w-full py-2 bg-emerald-600 text-white text-[10px] font-bold rounded-lg shadow-md shadow-emerald-200">去药店/社区卫生服务中心检测</button>
          </div>
          {/* 任务2: 用药依从 - 本月已完成 */}
          <div className="p-4 rounded-xl bg-slate-50/50 border border-slate-100">
             <div className="flex gap-3 items-center">
               <div className="w-10 h-10 bg-white rounded-xl shadow-sm border border-slate-100 flex items-center justify-center text-slate-400"><FileText size={18}/></div>
               <div className="flex-1">
                 <h3 className="text-sm font-bold text-slate-800">用药依从性续方记录</h3>
                 <p className="text-[10px] text-emerald-500 font-bold">本月已完成 ✓</p>
               </div>
               <span className="text-[9px] bg-emerald-100 text-emerald-600 font-black px-2 py-1 rounded-full">达标</span>
             </div>
          </div>
          {/* 任务3: 运动 - 本周进行中 */}
          <div className="p-4 rounded-xl bg-orange-50/30 border border-orange-100">
             <div className="flex gap-3 mb-3">
               <div className="w-10 h-10 bg-white rounded-xl shadow-sm border border-orange-100 flex items-center justify-center text-orange-500"><TrendingDown size={18}/></div>
               <div>
                 <h3 className="text-sm font-bold text-slate-800">运动达标(活力GO步数)</h3>
                 <p className="text-[10px] text-slate-500">本周进行中 · 4/7天 · 解锁门诊绿通</p>
               </div>
             </div>
             <div className="w-full h-1.5 bg-orange-100 rounded-full mb-2">
               <div className="w-[57%] h-full bg-orange-400 rounded-full" />
             </div>
          </div>
        </div>
      </section>

      {/* 年度达标进度 */}
      <section className="bg-slate-900 rounded-2xl p-6 text-white relative overflow-hidden mb-8">
        <h2 className="font-bold text-sm mb-6 flex items-center gap-2"><TrendingDown className="text-yellow-400" size={18} /> 年度达标进度与升级路径</h2>
        <div className="space-y-4">
           <div>
              <div className="flex justify-between items-end mb-2">
                 <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">本季度进度 (第 56/90 天)</span>
                 <span className="text-[10px] text-emerald-400 font-bold">62%</span>
              </div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                 <div className="w-[62%] h-full bg-emerald-500 rounded-full"></div>
              </div>
              <p className="text-[9px] text-slate-500 font-bold mt-1.5">还需 34 天 · 届时解锁90天激励包</p>
           </div>
           <div className="bg-white/5 border border-white/10 rounded-xl p-4 space-y-3">
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">满1年达标后 · 年度升级</p>
              <div className="space-y-2">
                {[
                  { label: '理赔直付', desc: '住院0垫付，出院直接结算' },
                  { label: '保额升级', desc: '100万 → 200万全病种' },
                  { label: '特药扩充', desc: '+创新药目录 +康复医疗5万' },
                ].map((item, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <div className="w-1 h-1 rounded-full bg-emerald-400 mt-2 shrink-0" />
                    <div>
                      <span className="text-[10px] text-emerald-400 font-black">{item.label}</span>
                      <span className="text-[10px] text-slate-400 font-medium ml-2">{item.desc}</span>
                    </div>
                  </div>
                ))}
              </div>
              <button onClick={() => setShowSuiYuePopup(true)} className="mt-1 text-[10px] text-slate-400 underline underline-offset-2">了解岁月长安如何叠加对冲门槛</button>
           </div>
        </div>
      </section>
    </div>
  );

  return (
    <div className="w-full">
      {isPurchased ? renderDashboard() : renderLanding()}

      {/* 全局渲染的弹窗组件 */}
      {showRiskPopup && (
        <div className="fixed inset-0 z-[140] flex items-center justify-center p-6">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setShowRiskPopup(false)}></div>
          <div className="bg-white w-full max-w-sm rounded-[32px] p-6 relative z-10 shadow-2xl animate-in zoom-in-95">
            <h3 className="text-xl font-bold text-slate-800 mb-1 text-center">心脑梗住院费用风险提示</h3>
            <p className="text-[11px] text-slate-500 mb-6 font-medium text-center">基于同类人群数据与您的医保费用结构推算</p>
            <div className="space-y-4 mb-6">
              <div className="p-5 bg-slate-50 rounded-[24px] border border-slate-100">
                <div className="text-xs font-bold text-slate-400 mb-4 flex items-center gap-2">
                  <Clock size={14} className="text-slate-300" /> 一次住院典型费用参考
                </div>
                <div className="flex justify-between items-center mb-3">
                  <span className="text-sm font-bold text-slate-700">典型住院总费用</span>
                  <span className="text-sm font-bold text-slate-900">¥ 4.5万 - 8.2万</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm font-bold text-rose-600">医保报销后个人支付</span>
                  <span className="text-sm font-black text-rose-600">¥ 1.2万 - 2.8万</span>
                </div>
              </div>
              <div className="bg-emerald-50 p-5 rounded-[24px] border border-emerald-100 flex gap-3">
                <ShieldCheck size={24} className="text-emerald-500 flex-shrink-0" />
                <p className="text-[11px] text-emerald-800 leading-relaxed font-bold">
                  若发生心脑梗住院，本产品对医保报销后剩余个人支付部分按 <span className="underline decoration-emerald-300">100% 兜底</span>，年度上限 100 万。
                </p>
              </div>
            </div>
            <button onClick={() => setShowRiskPopup(false)} className="w-full py-4.5 bg-slate-900 text-white rounded-2xl font-bold text-base">我知道了</button>
          </div>
        </div>
      )}

      {showBenefitAPopup && (
        <div className="fixed inset-0 z-[140] flex items-center justify-center p-6">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setShowBenefitAPopup(false)}></div>
          <div className="bg-white w-full max-w-sm rounded-[32px] p-6 relative z-10 shadow-2xl animate-in zoom-in-95">
            <h3 className="text-lg font-bold text-slate-800 mb-2 flex items-center gap-2"><Activity className="text-emerald-600" size={20} /> 三高指标检测任务</h3>
            <p className="text-[10px] text-emerald-600 font-bold bg-emerald-50 px-3 py-1.5 rounded-lg mb-5">每季度完成 → 解锁活力GO积分 + 药品折扣</p>
            <ul className="space-y-4 mb-8">
              <li className="flex gap-3 p-3 bg-slate-50 rounded-xl">
                <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center flex-shrink-0 text-xs font-bold">1</div>
                <div>
                  <p className="text-xs font-bold text-slate-800">血压/血糖/血脂检测并上传</p>
                  <p className="text-[10px] text-slate-500 mt-1 leading-relaxed">可在社区卫生服务中心或合作药店完成，拍照上传检测单即可。</p>
                </div>
              </li>
              <li className="flex gap-3 p-3 bg-slate-50 rounded-xl">
                <div className="w-6 h-6 rounded-full bg-orange-100 text-orange-500 flex items-center justify-center flex-shrink-0 text-xs font-bold">奖</div>
                <div>
                  <p className="text-xs font-bold text-slate-800">活力GO积分奖励（达标季）</p>
                  <p className="text-[10px] text-slate-500 mt-1 leading-relaxed">每季度指标上传后，系统自动发放活力GO积分，可抵扣保费或兑换礼品。</p>
                </div>
              </li>
              <li className="flex gap-3 p-3 bg-slate-50 rounded-xl">
                <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center flex-shrink-0 text-xs font-bold">折</div>
                <div>
                  <p className="text-xs font-bold text-slate-800">慢病药品折扣权益</p>
                  <p className="text-[10px] text-slate-500 mt-1 leading-relaxed">指标正常范围内持续上传，触发互联网医院购药折扣（最高5折，年上限2000元）。</p>
                </div>
              </li>
            </ul>
            <button onClick={() => setShowBenefitAPopup(false)} className="w-full py-4 bg-emerald-600 text-white rounded-2xl font-bold">我知道了</button>
          </div>
        </div>
      )}

      {showBenefitBPopup && (
        <div className="fixed inset-0 z-[140] flex items-center justify-center p-6">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setShowBenefitBPopup(false)}></div>
          <div className="bg-white w-full max-w-sm rounded-[32px] p-6 relative z-10 shadow-2xl animate-in zoom-in-95">
            <h3 className="text-lg font-bold text-slate-800 mb-2 flex items-center gap-2"><FileText className="text-emerald-600" size={20} /> 用药依从性续方任务</h3>
            <p className="text-[10px] text-emerald-600 font-bold bg-emerald-50 px-3 py-1.5 rounded-lg mb-5">每月完成 → 解锁互联网医院购药5折</p>
            <ul className="space-y-4 mb-8">
              <li className="flex gap-3 p-3 bg-slate-50 rounded-xl">
                <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center flex-shrink-0 text-xs font-bold">1</div>
                <div>
                  <p className="text-xs font-bold text-slate-800">持续续方记录（每月）</p>
                  <p className="text-[10px] text-slate-500 mt-1 leading-relaxed">在互联网医院或社区卫生服务中心按月续方，系统自动获取处方记录。</p>
                </div>
              </li>
              <li className="flex gap-3 p-3 bg-slate-50 rounded-xl">
                <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center flex-shrink-0 text-xs font-bold">折</div>
                <div>
                  <p className="text-xs font-bold text-slate-800">互联网医院购药5折优惠</p>
                  <p className="text-[10px] text-slate-500 mt-1 leading-relaxed">连续3个月记录后激活折扣权益，覆盖降压药、降糖药等常用慢病药，年上限 2,000 元。</p>
                </div>
              </li>
            </ul>
            <button onClick={() => setShowBenefitBPopup(false)} className="w-full py-4 bg-emerald-600 text-white rounded-2xl font-bold">我知道了</button>
          </div>
        </div>
      )}

      {showBenefitCPopup && (
        <div className="fixed inset-0 z-[140] flex items-center justify-center p-6">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setShowBenefitCPopup(false)}></div>
          <div className="bg-white w-full max-w-sm rounded-[32px] p-6 relative z-10 shadow-2xl animate-in zoom-in-95">
            <h3 className="text-lg font-bold text-slate-800 mb-2 flex items-center gap-2"><TrendingDown className="text-orange-500" size={20} /> 运动达标任务</h3>
            <p className="text-[10px] text-orange-500 font-bold bg-orange-50 px-3 py-1.5 rounded-lg mb-5">每周达标 → 解锁门诊绿通 + 就医陪诊</p>
            <ul className="space-y-4 mb-8">
              <li className="flex gap-3 p-3 bg-slate-50 rounded-xl">
                <div className="w-6 h-6 rounded-full bg-orange-100 text-orange-500 flex items-center justify-center flex-shrink-0 text-xs font-bold">步</div>
                <div>
                  <p className="text-xs font-bold text-slate-800">活力GO步数打卡</p>
                  <p className="text-[10px] text-slate-500 mt-1 leading-relaxed">绑定活力GO后每日步数自动同步，按周统计达标情况（周平均≥5000步视为达标）。</p>
                </div>
              </li>
              <li className="flex gap-3 p-3 bg-slate-50 rounded-xl">
                <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center flex-shrink-0 text-xs font-bold">绿</div>
                <div>
                  <p className="text-xs font-bold text-slate-800">门诊专家绿通（不限次）</p>
                  <p className="text-[10px] text-slate-500 mt-1 leading-relaxed">运动达标后激活三甲心内科/内分泌科专家号优先预约通道，平均缩短等待 7-14 天。</p>
                </div>
              </li>
              <li className="flex gap-3 p-3 bg-slate-50 rounded-xl">
                <div className="w-6 h-6 rounded-full bg-pink-100 text-pink-500 flex items-center justify-center flex-shrink-0 text-xs font-bold">陪</div>
                <div>
                  <p className="text-xs font-bold text-slate-800">就医陪诊（年1次）</p>
                  <p className="text-[10px] text-slate-500 mt-1 leading-relaxed">连续90天运动达标后解锁年度陪诊权益，专业人员全程陪同复诊与检查。</p>
                </div>
              </li>
            </ul>
            <button onClick={() => setShowBenefitCPopup(false)} className="w-full py-4 bg-emerald-600 text-white rounded-2xl font-bold">我知道了</button>
          </div>
        </div>
      )}

      {showProductInfo && (
        <div className="fixed inset-0 z-[140] flex items-center justify-center p-6">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setShowProductInfo(false)}></div>
          <div className="bg-white w-full max-w-sm rounded-[32px] p-6 relative z-10 shadow-2xl animate-in zoom-in-95">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-lg font-bold text-slate-800">产品路径说明</h3>
              <button onClick={() => setShowProductInfo(false)} className="text-slate-400"><X size={20}/></button>
            </div>
            <div className="space-y-5">
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-emerald-600 flex items-center gap-1"><Heart size={14} /> 基础保障（投保即生效）</h4>
                <p className="text-xs text-slate-600">急性心梗/脑梗住院 100% 兜底，保额 100 万，0 免赔额。</p>
              </div>
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-emerald-600 flex items-center gap-1"><Zap size={14} /> 健康任务（3项）</h4>
                <ul className="text-[10px] text-slate-500 space-y-1 pl-2">
                  <li>· 三高指标检测上传 (每季度) → 活力GO + 药品折扣</li>
                  <li>· 用药依从续方记录 (每月) → 互联网医院5折</li>
                  <li>· 运动达标 (每周) → 门诊绿通 + 陪诊</li>
                </ul>
              </div>
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-emerald-600 flex items-center gap-1"><ArrowRight size={14} /> 年度升级路径</h4>
                <p className="text-xs text-slate-600">满1年达标 → 理赔直付 + 保额200万 + 创新药目录扩充。</p>
              </div>
            </div>
            <button onClick={() => setShowProductInfo(false)} className="w-full mt-8 py-4 bg-emerald-600 text-white rounded-2xl font-bold">我知道了</button>
          </div>
        </div>
      )}

      {showAssistPopup && (
        <div className="fixed inset-0 z-[140] flex items-center justify-center p-6">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setShowAssistPopup(false)}></div>
          <div className="bg-white w-full max-w-sm rounded-[32px] p-6 relative z-10 shadow-2xl animate-in zoom-in-95">
            <h3 className="text-lg font-bold text-slate-800 mb-6 text-center">如何获得协助</h3>
            <div className="space-y-4 mb-8">
              <div className="flex gap-4 p-4 border border-slate-100 rounded-2xl bg-slate-50/50">
                <div className="w-10 h-10 bg-white shadow-sm rounded-xl flex items-center justify-center text-emerald-600 flex-shrink-0"><MapPin size={24} /></div>
                <div>
                  <h4 className="text-sm font-bold text-slate-800 mb-1">附近药店/健康点位</h4>
                  <p className="text-[10px] text-slate-500 leading-relaxed">支持免费血压测量、关键指标登记辅助。到店出示身份信息即可获得协助。</p>
                </div>
              </div>
              <div className="flex gap-4 p-4 border border-slate-100 rounded-2xl bg-slate-50/50">
                <div className="w-10 h-10 bg-white shadow-sm rounded-xl flex items-center justify-center text-blue-600 flex-shrink-0"><Phone size={24} /></div>
                <div>
                  <h4 className="text-sm font-bold text-slate-800 mb-1">专属健康顾问</h4>
                  <p className="text-[10px] text-slate-500 leading-relaxed">人工解答保障范围、任务达标判定、理赔报销的所有疑问。</p>
                </div>
              </div>
            </div>
            <button onClick={() => setShowAssistPopup(false)} className="w-full py-4 bg-slate-900 text-white rounded-2xl font-bold">知道了</button>
          </div>
        </div>
      )}

      {showSuiYuePopup && (
        <div className="fixed inset-0 z-[140] flex items-center justify-center p-8">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setShowSuiYuePopup(false)}></div>
          <div className="bg-white rounded-[28px] p-6 shadow-xl relative z-20 w-full max-w-xs animate-in zoom-in-95">
            <h4 className="font-bold text-slate-800 text-sm mb-4 flex items-center gap-2"><ShieldCheck className="text-emerald-600" size={18} /> 岁月长安减免逻辑</h4>
            <div className="space-y-3">
              <p className="text-xs text-slate-600 leading-relaxed">次年升级至全病种后，非心脑梗费用有 10 万门槛。若您有岁月长安保障，该门槛将由其抵减，实现“0 门槛”全病种报销。</p>
            </div>
            <button onClick={() => setShowSuiYuePopup(false)} className="w-full mt-6 py-3 bg-emerald-600 text-white rounded-xl text-xs font-bold">我知道了</button>
          </div>
        </div>
      )}

      {showMaterialPopup && (
        <div className="fixed inset-0 z-[140] flex items-center justify-center p-6">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setShowMaterialPopup(false)}></div>
          <div className="bg-white w-full max-w-sm rounded-[32px] p-6 relative z-10 shadow-2xl animate-in zoom-in-95">
            <h3 className="text-lg font-bold text-slate-800 mb-6 flex items-center gap-2"><PlusCircle size={20} className="text-emerald-600"/> 报销材料清单</h3>
            <ul className="space-y-4 mb-8 text-xs text-slate-600">
               <li>· 住院费用结算单/费用明细 (需加盖收费章)</li>
               <li>· 出院小结/诊断证明书 (含出入院日期与医嘱)</li>
               <li>· 身份证件与银行卡信息</li>
            </ul>
            <button onClick={() => setShowMaterialPopup(false)} className="w-full py-4 bg-emerald-600 text-white rounded-2xl font-bold">我知道了</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManagementView;
