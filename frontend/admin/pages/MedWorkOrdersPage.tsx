import React, { useEffect, useRef, useState } from 'react';
import {
  ClipboardList, Plus, X, ChevronRight, AlertTriangle,
  CheckCircle2, Clock, Ban, RefreshCw, Search,
  ChevronDown, User, Shield, Activity,
} from 'lucide-react';
import {
  getAdminClinicalSummary,
  getAdminWorkOrderSummary,
  getMedWorkOrdersPage,
  patchAdminWorkOrder,
  createAdminWorkOrder,
  MedWorkOrderItem,
} from '../api';
import Pagination from '../components/Pagination';

// ─── Label / Style Maps ───────────────────────────────────────────────────────

const TYPE_LABEL: Record<string, string> = {
  ARCHIVE: '建档', FOLLOWUP: '随访', EDU: '健康教育',
  REFERRAL: '转诊', RETURN: '回转', CAREGAP: 'Care Gap',
};

const TYPE_CLS: Record<string, string> = {
  ARCHIVE:  'bg-sky-100 text-sky-700',
  FOLLOWUP: 'bg-indigo-100 text-indigo-700',
  EDU:      'bg-teal-100 text-teal-700',
  REFERRAL: 'bg-orange-100 text-orange-700',
  RETURN:   'bg-violet-100 text-violet-700',
  CAREGAP:  'bg-rose-100 text-rose-700',
};

const STATUS_LABEL: Record<string, string> = {
  PENDING_ACCEPT: '待接单', IN_PROGRESS: '进行中', PENDING_QC: '待质控',
  DONE: '已完成', REJECTED: '已驳回', CLOSED: '已关闭',
};

const STATUS_CLS: Record<string, string> = {
  PENDING_ACCEPT: 'bg-amber-100 text-amber-700',
  IN_PROGRESS:    'bg-blue-100 text-blue-700',
  PENDING_QC:     'bg-purple-100 text-purple-700',
  DONE:           'bg-emerald-100 text-emerald-700',
  REJECTED:       'bg-red-100 text-red-700',
  CLOSED:         'bg-gray-100 text-gray-500',
};

const STEP_STATUSES = ['PENDING_ACCEPT', 'IN_PROGRESS', 'PENDING_QC', 'DONE'] as const;
type StepStatus = typeof STEP_STATUSES[number];

const STEP_LABELS: Record<StepStatus, string> = {
  PENDING_ACCEPT: '待接单',
  IN_PROGRESS:    '进行中',
  PENDING_QC:     '待质控',
  DONE:           '已完成',
};

type TabKey = '全部' | 'ARCHIVE' | 'FOLLOWUP' | 'EDU' | 'REFERRAL' | 'RETURN' | 'CAREGAP';

const TABS: { key: TabKey; label: string }[] = [
  { key: '全部',    label: '全部'       },
  { key: 'ARCHIVE',  label: '建档'      },
  { key: 'FOLLOWUP', label: '随访'      },
  { key: 'EDU',      label: '健康教育'  },
  { key: 'REFERRAL', label: '转诊'      },
  { key: 'RETURN',   label: '回转'      },
  { key: 'CAREGAP',  label: 'Care Gap'  },
];

const DOCTORS = ['张建国', '张医生', '李医生', '王医生'];

// ─── Source Badge ──────────────────────────────────────────────────────────────

type SourceType = 'MANUAL' | 'AI_AGENTIC' | 'CAREGAP' | 'SYSTEM';

const SOURCE_CONFIG: Record<SourceType, { label: string; cls: string }> = {
  MANUAL:     { label: '手动',  cls: 'bg-gray-100 text-gray-500' },
  AI_AGENTIC: { label: '⚡ AI', cls: 'bg-purple-100 text-purple-700' },
  CAREGAP:    { label: 'Gap',   cls: 'bg-orange-100 text-orange-700' },
  SYSTEM:     { label: '系统',  cls: 'bg-blue-100 text-blue-700' },
};

const SourceBadge: React.FC<{ source?: SourceType }> = ({ source }) => {
  if (!source) return null;
  const cfg = SOURCE_CONFIG[source];
  return (
    <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
};

// ─── Patient Clinical Mock Data ────────────────────────────────────────────────

interface PatientClinical {
  diagnoses: string[];
  currentMeds: string[];
  lastVisitDate: string | null;
  lastVisitDiagnosis: string | null;
  riskLevel: '低' | '中' | '高' | null;
  activeCareGaps: string[];
  assignedDoctor?: string;
  teamName?: string;
}
const RISK_CLS: Record<'高' | '中' | '低', string> = {
  高: 'bg-red-100 text-red-700',
  中: 'bg-orange-100 text-orange-700',
  低: 'bg-green-100 text-green-700',
};

// ─── Patient Background Card ───────────────────────────────────────────────────

const CAREGAP_NAME: Record<string, string> = {
  HTN_BP_MEAS_Q3:  '季度血压测量（HTN）',
  HTN_BP_MEAS_Q1:  '血压季度测量（Q1）',
  DM_HBA1C_Q3:     '季度糖化血红蛋白（DM）',
  DM_HBA1C_Q1:     '糖化血红蛋白检测（Q1）',
  DM_BP_CTRL:      '糖尿病血压控制目标',
  DM_FUNDUS_1Y:    '年度眼底检查（DM）',
  DM_FOOT_EXAM:    '糖尿病足部检查',
  DM_EYE_EXAM:     '眼底筛查',
  DM_RENAL_FUNC:   '肾功能筛查',
  HTN_LIFESTYLE:   '生活方式干预随访',
  HTN_ANTIHYP_ADHERE: '降压药依从性评估',
};

const PatientBackgroundCard: React.FC<{ order?: MedWorkOrderItem }> = ({ order }) => {
  const [clinical, setClinical] = useState<PatientClinical | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!order?.personaKey) {
      setClinical(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    getAdminClinicalSummary(order.personaKey)
      .then(data => {
        if (cancelled) return;
        setClinical({
          diagnoses: data.diagnoses ?? [],
          currentMeds: data.currentMeds ?? [],
          lastVisitDate: data.lastVisitDate ?? null,
          lastVisitDiagnosis: data.lastVisitDiagnosis ?? null,
          riskLevel: (data.riskLevel === '高' || data.riskLevel === '中' || data.riskLevel === '低') ? data.riskLevel : null,
          activeCareGaps: data.activeCareGaps ?? [],
          assignedDoctor: order.doctorName,
          teamName: order.teamName,
        });
      })
      .catch(() => {
        if (!cancelled) setClinical(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  }, [order?.personaKey, order?.doctorName, order?.teamName]);

  if (loading) {
    return (
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-center gap-3 text-sm text-gray-400">
        <Activity className="w-4 h-4 shrink-0" />
        正在加载临床摘要
      </div>
    );
  }

  if (!clinical) {
    return (
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-center gap-3 text-sm text-gray-400">
        <Activity className="w-4 h-4 shrink-0" />
        暂无临床记录
      </div>
    );
  }

  const careGapCodes = clinical.activeCareGaps.length > 0 ? clinical.activeCareGaps : (order?.careGapId ? [order.careGapId] : []);
  const assignedDoctor = clinical.assignedDoctor ?? order?.doctorName;
  const teamName = clinical.teamName ?? order?.teamName;

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
      {/* Title row */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <User className="w-4 h-4 text-slate-500" />
          <span className="text-sm font-black text-slate-700">患者背景</span>
        </div>
        {clinical.riskLevel ? (
          <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${RISK_CLS[clinical.riskLevel]}`}>
            {clinical.riskLevel}风险
          </span>
        ) : (
          <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-500">暂无风险等级</span>
        )}
      </div>

      {/* Diagnoses */}
      <div>
        <p className="text-xs text-gray-400 font-medium mb-1.5">主诊断</p>
        <div className="flex flex-wrap gap-1.5">
          {clinical.diagnoses.length > 0 ? clinical.diagnoses.map(d => (
            <span key={d} className="bg-blue-50 text-blue-700 text-xs px-2 py-0.5 rounded-full">
              {d}
            </span>
          )) : <span className="text-xs text-gray-400">暂无</span>}
        </div>
      </div>

      {/* Current meds */}
      <div>
        <p className="text-xs text-gray-400 font-medium mb-1">当前用药</p>
        <ul className="space-y-0.5">
          {clinical.currentMeds.length > 0 ? clinical.currentMeds.map(med => (
            <li key={med} className="text-xs text-gray-600 flex items-center gap-1.5">
              <span className="w-1 h-1 rounded-full bg-gray-400 shrink-0" />
              {med}
            </li>
          )) : <li className="text-xs text-gray-400">暂无</li>}
        </ul>
      </div>

      {/* Assigned doctor & team */}
      {(assignedDoctor || teamName) && (
        <div>
          <p className="text-xs text-gray-400 font-medium mb-0.5">签约团队 / 医生</p>
          <p className="text-xs text-gray-700">
            {teamName && <span className="font-medium">{teamName}</span>}
            {teamName && assignedDoctor && ' · '}
            {assignedDoctor && <span className="text-blue-700 font-bold">{assignedDoctor}</span>}
          </p>
        </div>
      )}

      {/* CARE GAP codes */}
      {careGapCodes.length > 0 && (
        <div>
          <p className="text-xs text-gray-400 font-medium mb-1.5">关联 CARE GAP</p>
          <div className="space-y-1">
            {careGapCodes.map(code => (
              <div key={code} className="flex items-center gap-2 bg-orange-50 border border-orange-100 rounded-lg px-2.5 py-1.5">
                <span className="text-[10px] font-mono text-orange-600 shrink-0">{code}</span>
                <span className="text-[10px] text-gray-500">{CAREGAP_NAME[code] ?? code}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Last visit */}
      <div>
        <p className="text-xs text-gray-400 font-medium mb-0.5">上次随访</p>
        <p className="text-xs text-gray-600">
          <span className="font-medium text-gray-700">{clinical.lastVisitDate ?? '暂无'}</span>
          {clinical.lastVisitDiagnosis && (
            <>
              &nbsp;·&nbsp;
              <span>{clinical.lastVisitDiagnosis}</span>
            </>
          )}
        </p>
      </div>
    </div>
  );
};

// ─── Work Order Content Card ───────────────────────────────────────────────────

const CheckItem: React.FC<{ text: string }> = ({ text }) => (
  <div className="flex items-start gap-2">
    <span className="text-gray-400 mt-px shrink-0">□</span>
    <span className="text-sm text-gray-700">{text}</span>
  </div>
);

const WorkOrderContentCard: React.FC<{ order: MedWorkOrderItem }> = ({ order }) => {
  const { woType, source, priority } = order;

  if (woType === 'FOLLOWUP') {
    const purpose =
      source === 'AI_AGENTIC' ? 'AI血压预警触发：近期血压均值偏高，需复核用药和生活方式' :
      source === 'CAREGAP'    ? 'Care Gap 触发：季度随访已逾期，需完成规定项目' :
      source === 'MANUAL'     ? '医生主动发起随访' :
                                '定期随访';
    return (
      <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 space-y-3">
        <p className="text-sm font-black text-blue-900">本次随访任务</p>
        <div>
          <p className="text-xs text-gray-400 font-medium mb-0.5">随访目的</p>
          <p className="text-sm text-gray-700">{purpose}</p>
        </div>
        <div className="space-y-1.5">
          <p className="text-xs text-gray-400 font-medium">任务清单</p>
          <CheckItem text="询问近期症状变化（头晕/头痛/胸闷等）" />
          <CheckItem text="测量血压并记录（目标<140/90mmHg）" />
          <CheckItem text="评估用药依从性（是否规律服药）" />
          <CheckItem text="营养与运动情况评估" />
          <CheckItem text="记录随访结论并更新档案" />
        </div>
        <p className="text-xs text-gray-400">预计时长：20-30分钟</p>
      </div>
    );
  }

  if (woType === 'REFERRAL') {
    return (
      <div className="bg-red-50 border border-red-100 rounded-xl p-4 space-y-3">
        <p className="text-sm font-black text-red-900">转诊事项</p>
        <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          <div>
            <p className="text-xs text-gray-400 font-medium">转诊类型</p>
            <p className="text-gray-800 mt-0.5">向上转诊</p>
          </div>
          <div>
            <p className="text-xs text-gray-400 font-medium">目标科室 / 机构</p>
            <p className="text-gray-800 mt-0.5">心内科 / 区级医院</p>
          </div>
        </div>
        <div>
          <p className="text-xs text-gray-400 font-medium mb-0.5">转诊原因</p>
          <p className="text-sm text-gray-700">血压控制不达标，建议专科评估降压方案</p>
        </div>
        <div className="space-y-1.5">
          <p className="text-xs text-gray-400 font-medium">随附材料清单</p>
          <CheckItem text="近3次血压测量记录" />
          <CheckItem text="当前用药处方" />
          <CheckItem text="诊断证明（需医生签字）" />
          <CheckItem text="转诊申请单（系统生成）" />
        </div>
        {priority === 'URGENT' && (
          <p className="text-xs text-red-600 font-bold">注意：加急工单建议3个工作日内完成</p>
        )}
      </div>
    );
  }

  if (woType === 'ARCHIVE') {
    return (
      <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 space-y-3">
        <p className="text-sm font-black text-blue-900">建档任务</p>
        <div>
          <p className="text-xs text-gray-400 font-medium mb-0.5">建档类型</p>
          <p className="text-sm text-gray-700">初次建档</p>
        </div>
        <div className="space-y-1.5">
          <p className="text-xs text-gray-400 font-medium">需采集信息</p>
          <CheckItem text="基本信息（身份证/联系方式/住址）" />
          <CheckItem text="慢病史（现患/既往病史）" />
          <CheckItem text="用药史（现用药物及剂量）" />
          <CheckItem text="家族史（心脑血管/糖尿病）" />
          <CheckItem text="过敏史" />
        </div>
        <div>
          <p className="text-xs text-gray-400 font-medium mb-0.5">必须材料</p>
          <p className="text-sm text-gray-700">身份证复印件、医保卡、近期检验报告（如有）</p>
        </div>
      </div>
    );
  }

  if (woType === 'EDU') {
    return (
      <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 space-y-3">
        <p className="text-sm font-black text-blue-900">健康教育方案</p>
        <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          <div>
            <p className="text-xs text-gray-400 font-medium">教育主题</p>
            <p className="text-gray-800 mt-0.5">慢病自我管理——高血压生活方式干预</p>
          </div>
          <div>
            <p className="text-xs text-gray-400 font-medium">教育形式</p>
            <p className="text-gray-800 mt-0.5">上门面对面宣教</p>
          </div>
        </div>
        <div className="space-y-1.5">
          <p className="text-xs text-gray-400 font-medium">核心要点</p>
          {[
            '低盐饮食（每日食盐<6g）',
            '规律有氧运动（每次≥30分钟，每周≥5次）',
            '戒烟限酒',
            '血压自测：早晚各1次，记录日志',
            '情绪与睡眠管理',
          ].map(point => (
            <div key={point} className="flex items-start gap-2">
              <span className="text-blue-400 mt-px shrink-0">•</span>
              <span className="text-sm text-gray-700">{point}</span>
            </div>
          ))}
        </div>
        <p className="text-xs text-gray-400">完成后：进行5题知识掌握度评测，记录得分</p>
      </div>
    );
  }

  if (woType === 'CAREGAP' || (woType === 'FOLLOWUP' && source === 'CAREGAP')) {
    // 判断是否为王双控的 HTN+DM 双病种随访
    const isWangDama = order.residentId === 'RM001' || order.residentId === 'li_mother';
    return (
      <div className="bg-orange-50 border border-orange-100 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-black text-orange-900">Care Gap 关闭任务</p>
          {order.doctorName && (
            <span className="text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full">
              指派：{order.doctorName}
            </span>
          )}
        </div>
        {isWangDama ? (
          <>
            <div className="space-y-2">
              <div className="bg-white border border-orange-200 rounded-lg px-3 py-2.5">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono text-[10px] text-orange-600 font-bold">HTN_BP_MEAS_Q3</span>
                  <span className="text-[10px] text-red-600 font-bold">逾期 · 2026-Q1</span>
                </div>
                <p className="text-xs text-gray-700 mb-1.5">高血压季度血压测量</p>
                <div className="space-y-1">
                  <CheckItem text="完成季度血压测量（目标SBP＜140 / DBP＜90）" />
                  <CheckItem text="测量结果上传至健康档案并签字" />
                </div>
              </div>
              <div className="bg-white border border-orange-200 rounded-lg px-3 py-2.5">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono text-[10px] text-orange-600 font-bold">DM_HBA1C_Q3</span>
                  <span className="text-[10px] text-red-600 font-bold">逾期 · 2026-Q1</span>
                </div>
                <p className="text-xs text-gray-700 mb-1.5">糖尿病季度糖化血红蛋白检测</p>
                <div className="space-y-1">
                  <CheckItem text="完成 HbA1c 检测（目标＜7.0%，当前9.2%）" />
                  <CheckItem text="检验报告上传，医生评估用药方案" />
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              <div>
                <p className="text-xs text-gray-400 font-medium">关联规则</p>
                <p className="text-gray-800 mt-0.5 font-mono text-xs">HTN_BP_MEAS_Q3</p>
                <p className="text-xs text-gray-500">高血压季度血压监测</p>
              </div>
              <div>
                <p className="text-xs text-gray-400 font-medium">当前周期 / 逾期</p>
                <p className="text-gray-800 mt-0.5">2026-Q1</p>
                <p className="text-xs text-red-600 font-bold">逾期 12 天</p>
              </div>
            </div>
            <div className="space-y-1.5">
              <p className="text-xs text-gray-400 font-medium">关闭条件（完成以下全部项）</p>
              <CheckItem text="本季度内完成至少1次血压测量（目标＜140/90）" />
              <CheckItem text="测量结果已上传至健康档案" />
              <CheckItem text="医生已审核并签字" />
            </div>
          </>
        )}
        <p className="text-xs text-orange-700 font-bold">未关闭后果：影响团队季度KPI评分（-2分/条）</p>
      </div>
    );
  }

  if (woType === 'RETURN') {
    return (
      <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 space-y-3">
        <p className="text-sm font-black text-blue-900">回转接续任务</p>
        <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
          <div>
            <p className="text-xs text-gray-400 font-medium">回转来源</p>
            <p className="text-gray-800 mt-0.5">上海市第一人民医院 · 心内科</p>
          </div>
          <div>
            <p className="text-xs text-gray-400 font-medium">专科新处方</p>
            <p className="text-gray-800 mt-0.5">缬沙坦80mg QD（新增）</p>
          </div>
        </div>
        <div>
          <p className="text-xs text-gray-400 font-medium mb-0.5">专科诊断结论</p>
          <p className="text-sm text-gray-700">高血压3级，建议加用ARB类降压药</p>
        </div>
        <div className="space-y-1.5">
          <p className="text-xs text-gray-400 font-medium">后续管理要点</p>
          <CheckItem text="确认患者已取到新处方药物" />
          <CheckItem text="告知服药注意事项（监测血压/肾功能）" />
          <CheckItem text="1个月后复查血压及肾功能" />
          <CheckItem text="更新患者用药档案" />
          <CheckItem text="3个月后评估降压效果" />
        </div>
      </div>
    );
  }

  return null;
};

// ─── Sub-components ───────────────────────────────────────────────────────────

const EvidenceBar: React.FC<{ value: number }> = ({ value }) => {
  const fillCls =
    value === 100 ? 'bg-emerald-400' :
    value > 0     ? 'bg-amber-400'   :
                    'bg-gray-200';
  return (
    <div className="flex items-center gap-2 min-w-[90px]">
      <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div className={`h-full rounded-full transition-all ${fillCls}`} style={{ width: `${value}%` }} />
      </div>
      <span className="text-xs text-gray-400 w-7 text-right">{value}%</span>
    </div>
  );
};

// ─── Toast ────────────────────────────────────────────────────────────────────

interface ToastMsg { id: number; text: string; ok: boolean }

const ToastContainer: React.FC<{ toasts: ToastMsg[] }> = ({ toasts }) => (
  <div className="fixed top-4 right-4 z-[200] flex flex-col gap-2 pointer-events-none">
    {toasts.map(t => (
      <div
        key={t.id}
        className={`flex items-center gap-2 px-4 py-2.5 rounded-lg shadow-lg text-sm font-medium
          ${t.ok ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'}`}
      >
        {t.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
        {t.text}
      </div>
    ))}
  </div>
);

function useToast() {
  const [toasts, setToasts] = useState<ToastMsg[]>([]);
  const counter = useRef(0);
  const show = (text: string, ok = true) => {
    const id = ++counter.current;
    setToasts(prev => [...prev, { id, text, ok }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3000);
  };
  return { toasts, show };
}

// ─── State Machine Stepper ────────────────────────────────────────────────────

const StatusStepper: React.FC<{ status: MedWorkOrderItem['status'] }> = ({ status }) => {
  const activeIdx = STEP_STATUSES.indexOf(status as StepStatus);
  const isTerminal = status === 'REJECTED' || status === 'CLOSED';
  return (
    <div className="flex items-center gap-0 my-4">
      {STEP_STATUSES.map((s, i) => {
        const done    = !isTerminal && activeIdx > i;
        const current = !isTerminal && activeIdx === i;
        const future  = isTerminal || activeIdx < i;
        return (
          <React.Fragment key={s}>
            <div className="flex flex-col items-center">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border-2
                  ${done    ? 'bg-emerald-500 border-emerald-500 text-white'  : ''}
                  ${current ? 'bg-blue-600 border-blue-600 text-white'        : ''}
                  ${future  ? 'bg-white border-gray-300 text-gray-400'        : ''}
                `}
              >
                {done ? <CheckCircle2 className="w-4 h-4" /> : i + 1}
              </div>
              <span className={`text-[10px] mt-1 font-medium whitespace-nowrap
                ${current ? 'text-blue-600' : done ? 'text-emerald-600' : 'text-gray-400'}`}>
                {STEP_LABELS[s]}
              </span>
            </div>
            {i < STEP_STATUSES.length - 1 && (
              <div className={`flex-1 h-0.5 mb-4 mx-1 ${done ? 'bg-emerald-400' : 'bg-gray-200'}`} />
            )}
          </React.Fragment>
        );
      })}
      {isTerminal && (
        <div className="ml-3 flex items-center gap-1.5">
          <Ban className="w-4 h-4 text-gray-400" />
          <span className="text-xs text-gray-500 font-bold">{STATUS_LABEL[status]}</span>
        </div>
      )}
    </div>
  );
};

// ─── Detail Drawer ────────────────────────────────────────────────────────────

interface DrawerProps {
  order: MedWorkOrderItem;
  onClose: () => void;
  onUpdate: (id: string, next: MedWorkOrderItem) => void;
  showToast: (text: string, ok?: boolean) => void;
}

const DetailDrawer: React.FC<DrawerProps> = ({ order, onClose, onUpdate, showToast }) => {
  const [assignDoctor, setAssignDoctor] = useState(DOCTORS[0]);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [acting, setActing] = useState(false);

  const act = async (_label: string, patch: Partial<MedWorkOrderItem>, msg: string) => {
    if (!order.backendId) {
      showToast('该工单缺少后端标识，无法更新', false);
      return;
    }
    try {
      setActing(true);
      const updated = await patchAdminWorkOrder(order.backendId, {
        status: patch.status ?? order.status,
        note: rejectReason || msg,
      });
      onUpdate(order.woId, {
        ...order,
        ...patch,
        status: updated.status as MedWorkOrderItem['status'],
      });
      showToast(msg, true);
    } catch (error: any) {
      showToast(error?.message || '工单更新失败', false);
    } finally {
      setActing(false);
    }
  };

  const isReadonly = ['DONE', 'CLOSED', 'REJECTED'].includes(order.status);

  return (
    <div className="fixed inset-0 z-[100] flex justify-end" onClick={onClose}>
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/30" />
      {/* Panel */}
      <div
        className="relative w-[480px] h-full bg-white shadow-2xl flex flex-col overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div>
            <h2 className="text-base font-black text-gray-900">工单详情</h2>
            <p className="text-xs text-gray-400 font-mono mt-0.5">{order.woId}</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 px-6 py-5 space-y-4">
          {/* State machine stepper */}
          <StatusStepper status={order.status} />

          {/* Patient background card with CARE GAP context */}
          <PatientBackgroundCard order={order} />

          {/* Basic info grid */}
          <div className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
            <div>
              <p className="text-xs text-gray-400 font-medium">居民</p>
              <p className="font-bold text-gray-900 mt-0.5">{order.residentName}</p>
              <p className="text-xs text-gray-400">{order.residentId}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400 font-medium">类型</p>
              <span className={`inline-block mt-0.5 text-xs px-2 py-0.5 rounded-full font-bold ${TYPE_CLS[order.woType] ?? 'bg-gray-100 text-gray-600'}`}>
                {TYPE_LABEL[order.woType] ?? order.woType}
              </span>
            </div>
            <div>
              <p className="text-xs text-gray-400 font-medium">团队 / 医生</p>
              <p className="text-gray-800 mt-0.5">{order.teamName}</p>
              <p className="text-xs text-gray-400">{order.doctorName}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400 font-medium">优先级</p>
              <p className={`mt-0.5 font-bold text-sm ${order.priority === 'URGENT' ? 'text-red-600' : 'text-gray-600'}`}>
                {order.priority === 'URGENT' ? '加急' : '常规'}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-400 font-medium">时间窗口</p>
              <p className="text-gray-800 mt-0.5 text-xs">{order.windowFrom} ~ {order.windowTo}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400 font-medium">证据完整度</p>
              <div className="mt-1.5"><EvidenceBar value={order.evidenceComplete} /></div>
            </div>
            <div>
              <p className="text-xs text-gray-400 font-medium">创建时间</p>
              <p className="text-gray-600 mt-0.5 text-xs">{order.createdAt}</p>
            </div>
            {/* Improvement 2: source field in drawer */}
            {order.source && (
              <div>
                <p className="text-xs text-gray-400 font-medium">工单来源</p>
                <div className="mt-1">
                  <SourceBadge source={order.source} />
                </div>
              </div>
            )}
            {order.careGapId && (
              <div>
                <p className="text-xs text-gray-400 font-medium">关联 Care Gap</p>
                <div className="flex flex-wrap gap-1 mt-1">
                  {order.careGapId.split(',').map(code => (
                    <span key={code} className="text-[10px] font-mono font-bold px-1.5 py-0.5 bg-orange-50 text-orange-700 border border-orange-100 rounded">
                      {code}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Improvement 4: Work order type-specific content card (below basic info) */}
          <WorkOrderContentCard order={order} />

          <hr className="border-gray-100" />

          {/* Action zone */}
          {!isReadonly && (
            <div className="space-y-4">
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">操作</p>

              {order.status === 'PENDING_ACCEPT' && (
                <div className="space-y-3">
                  <div>
                    <label className="text-xs text-gray-500 font-medium mb-1 block">指派医生</label>
                    <select
                      value={assignDoctor}
                      onChange={e => setAssignDoctor(e.target.value)}
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      {DOCTORS.map(d => <option key={d}>{d}</option>)}
                    </select>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => act('派单', { status: 'IN_PROGRESS', doctorName: assignDoctor }, `已派单给${assignDoctor}`)}
                      disabled={acting}
                      className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold py-2 rounded-lg transition-colors"
                    >
                      确认派单
                    </button>
                    <button
                      onClick={() => act('取消', { status: 'CLOSED' }, '工单已关闭')}
                      disabled={acting}
                      className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-bold py-2 rounded-lg transition-colors"
                    >
                      取消工单
                    </button>
                  </div>
                </div>
              )}

              {order.status === 'IN_PROGRESS' && (
                <div className="space-y-3">
                  <div>
                    <label className="text-xs text-gray-500 font-medium mb-1 block">改期（新时间窗截止）</label>
                    <input
                      type="datetime-local"
                      value={rescheduleDate}
                      onChange={e => setRescheduleDate(e.target.value)}
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => act('完成', { status: 'PENDING_QC' }, '已提交质控审核')}
                      disabled={acting}
                      className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold py-2 rounded-lg transition-colors"
                    >
                      标记完成
                    </button>
                    <button
                      onClick={() => {
                        if (!rescheduleDate) { showToast('请先选择改期时间', false); return; }
                        act('改期', { windowTo: rescheduleDate }, '已成功改期');
                      }}
                      disabled={acting}
                      className="flex-1 bg-amber-500 hover:bg-amber-600 text-white text-sm font-bold py-2 rounded-lg transition-colors"
                    >
                      确认改期
                    </button>
                    <button
                      onClick={() => act('取消', { status: 'CLOSED' }, '工单已关闭')}
                      disabled={acting}
                      className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm font-bold py-2 rounded-lg transition-colors"
                    >
                      取消
                    </button>
                  </div>
                </div>
              )}

              {order.status === 'PENDING_QC' && (
                <div className="space-y-3">
                  <div>
                    <label className="text-xs text-gray-500 font-medium mb-1 block">驳回原因（质控驳回时必填）</label>
                    <textarea
                      rows={3}
                      value={rejectReason}
                      onChange={e => setRejectReason(e.target.value)}
                      placeholder="请填写驳回原因…"
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => act('通过', { status: 'DONE' }, '质控通过，工单已完成')}
                      disabled={acting}
                      className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold py-2 rounded-lg transition-colors"
                    >
                      质控通过
                    </button>
                    <button
                      onClick={() => {
                        if (!rejectReason.trim()) { showToast('驳回原因不能为空', false); return; }
                        act('驳回', { status: 'REJECTED' }, '质控驳回，工单已退回');
                      }}
                      disabled={acting}
                      className="flex-1 bg-red-600 hover:bg-red-700 text-white text-sm font-bold py-2 rounded-lg transition-colors"
                    >
                      质控驳回
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {isReadonly && (
            <div className="flex items-center gap-2 text-sm text-gray-400 bg-gray-50 rounded-lg p-3">
              <Ban className="w-4 h-4 shrink-0" />
              <span>该工单已终态（{STATUS_LABEL[order.status]}），无可用操作</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ─── New Order Modal ──────────────────────────────────────────────────────────

interface NewOrderModalProps {
  onClose: () => void;
  onAdd: (item: MedWorkOrderItem) => void;
  showToast: (text: string, ok?: boolean) => void;
}

const NewOrderModal: React.FC<NewOrderModalProps> = ({ onClose, onAdd, showToast }) => {
  const [form, setForm] = useState({
    residentName: '', woType: 'FOLLOWUP' as MedWorkOrderItem['woType'],
    priority: 'ROUTINE' as MedWorkOrderItem['priority'],
    teamName: '家庭医生团队', doctorName: DOCTORS[0],
    windowFrom: '', windowTo: '',
  });

  const set = (k: keyof typeof form, v: string) => setForm(prev => ({ ...prev, [k]: v }));

  const submit = () => {
    if (!form.residentName.trim()) { showToast('居民姓名不能为空', false); return; }
    if (!form.windowFrom || !form.windowTo) { showToast('请填写时间窗口', false); return; }
    const newItem: MedWorkOrderItem = {
      woId: `WO-${Date.now()}`,
      woType: form.woType,
      residentName: form.residentName.trim(),
      residentId: `R${Math.floor(Math.random() * 90000) + 10000}`,
      teamName: form.teamName,
      doctorName: form.doctorName,
      priority: form.priority,
      windowFrom: form.windowFrom,
      windowTo: form.windowTo,
      status: 'PENDING_ACCEPT',
      evidenceComplete: 0,
      careGapId: null,
      createdAt: new Date().toISOString().slice(0, 10),
      source: 'MANUAL',
    };
    onAdd(newItem);
    showToast('工单创建成功');
    onClose();
    // Persist to backend — silent on failure (optimistic update already applied)
    createAdminWorkOrder({
      personaName: form.residentName.trim(),
      type: form.woType,
      title: `${form.woType} — ${form.residentName.trim()}`,
      assignedDoctor: form.doctorName,
      teamName: form.teamName,
      priority: form.priority,
      windowFrom: form.windowFrom,
      windowTo: form.windowTo,
    }).catch(() => {});
  };

  const inputCls = 'w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500';
  const labelCls = 'text-xs text-gray-500 font-medium mb-1 block';

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center" onClick={onClose}>
      <div className="absolute inset-0 bg-black/40" />
      <div
        className="relative bg-white rounded-2xl shadow-2xl w-[480px] max-h-[90vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-base font-black text-gray-900">新建工单</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          <div>
            <label className={labelCls}>居民姓名 *</label>
            <input type="text" value={form.residentName} onChange={e => set('residentName', e.target.value)}
              placeholder="请输入居民姓名" className={inputCls} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>工单类型</label>
              <select value={form.woType} onChange={e => set('woType', e.target.value as MedWorkOrderItem['woType'])} className={inputCls}>
                {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>优先级</label>
              <select value={form.priority} onChange={e => set('priority', e.target.value as MedWorkOrderItem['priority'])} className={inputCls}>
                <option value="ROUTINE">常规</option>
                <option value="URGENT">加急</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>负责团队</label>
              <input type="text" value={form.teamName} onChange={e => set('teamName', e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>负责医生</label>
              <select value={form.doctorName} onChange={e => set('doctorName', e.target.value)} className={inputCls}>
                {DOCTORS.map(d => <option key={d}>{d}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>窗口开始 *</label>
              <input type="date" value={form.windowFrom} onChange={e => set('windowFrom', e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>窗口截止 *</label>
              <input type="date" value={form.windowTo} onChange={e => set('windowTo', e.target.value)} className={inputCls} />
            </div>
          </div>
        </div>

        <div className="px-6 pb-5 flex gap-3">
          <button onClick={onClose} className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-2.5 rounded-xl text-sm transition-colors">
            取消
          </button>
          <button onClick={submit} className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 rounded-xl text-sm transition-colors">
            创建工单
          </button>
        </div>
      </div>
    </div>
  );
};

// ─── Main Page ────────────────────────────────────────────────────────────────

const MedWorkOrdersPage: React.FC = () => {
  const [orders, setOrders]         = useState<MedWorkOrderItem[]>([]);
  const [loading, setLoading]       = useState(true);
  const [page, setPage]             = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [dateRange, setDateRange] = useState<'90d' | 'all'>('90d');
  const [summary, setSummary] = useState({ total: 0, pendingCount: 0, inProgressCount: 0, closedCount: 0, dateRange: '90d' });
  const [tab, setTab]               = useState<TabKey>('全部');
  const [search, setSearch]         = useState('');
  const [selected, setSelected]     = useState<Set<string>>(new Set());
  const [drawerOrder, setDrawerOrder] = useState<MedWorkOrderItem | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [cardFilter, setCardFilter] = useState<'ALL' | 'PENDING_ACCEPT' | 'IN_PROGRESS' | 'URGENT' | null>(null);
  const { toasts, show: showToast } = useToast();

  useEffect(() => {
    Promise.all([
      getMedWorkOrdersPage(page, 100, dateRange),
      getAdminWorkOrderSummary(dateRange),
    ]).then(([paged, summaryData]) => {
      const data = paged.content ?? [];
      setTotalPages(paged.totalPages ?? 0);
      setTotalElements(paged.totalElements ?? 0);
      setSummary(summaryData);
      if (data.length > 0) {
        // Merge: keep any locally-injected orders (from localStorage) that aren't in the API response
        setOrders(prev => {
          const apiIds = new Set(data.map(o => o.woId));
          const localOnly = prev.filter(o => !apiIds.has(o.woId));
          return [...localOnly, ...data];
        });
      }
    }).catch(() => {
      setOrders([]);
      setTotalPages(0);
      setTotalElements(0);
    }).finally(() => setLoading(false));
  }, [page, dateRange]);

  // 读取管理端慢病页生成的随访工单，注入到工单列表顶部
  useEffect(() => {
    try {
      const raw = localStorage.getItem('gryby_followup_task');
      if (!raw) return;
      const ft = JSON.parse(raw);
      const newWO: MedWorkOrderItem = {
        woId: ft.id,
        woType: 'CAREGAP',            // ← 用 CAREGAP 类型触发王双控专属双病种任务卡
        residentName: ft.residentName,
        residentId: ft.residentId,   // 保留原始 residentId（RM001），用于查 PATIENT_CLINICAL
        teamName: ft.teamName,
        doctorName: ft.assignedDoctor ?? '张建国',
        priority: 'URGENT',
        windowFrom: new Date().toISOString().substring(0, 10),
        windowTo: new Date(Date.now() + 7 * 86400000).toISOString().substring(0, 10),
        status: 'PENDING_ACCEPT',
        evidenceComplete: 0,
        careGapId: ft.overdueGapCodes?.length
          ? ft.overdueGapCodes.join(',')
          : ft.activeGapCodes?.length
            ? ft.activeGapCodes.join(',')
            : null,
        createdAt: ft.createdAt,
        source: 'CAREGAP',
      };
      setOrders(prev => {
        if (prev.some(o => o.woId === ft.id)) return prev;
        return [newWO, ...prev];
      });
    } catch {}
  }, []);

  // ── Derived stats (Improvement 1: include AGENTIC_ORDERS counts) ──
  const totalAll   = summary.total;
  const pendingCnt = summary.pendingCount;
  const inProgCnt  = summary.inProgressCount;
  const urgentCnt  = orders.filter(o => o.priority === 'URGENT' && !['DONE','CLOSED','REJECTED'].includes(o.status)).length;

  // ── Filtering ──
  const filtered = orders.filter(o => {
    const matchTab    = tab === '全部' || o.woType === tab;
    const q           = search.trim().toLowerCase();
    const matchSearch = !q || o.residentName.includes(q) || o.woId.toLowerCase().includes(q) || o.doctorName.includes(q);
    const matchCard   =
      !cardFilter || cardFilter === 'ALL'
        ? true
        : cardFilter === 'PENDING_ACCEPT' ? o.status === 'PENDING_ACCEPT'
        : cardFilter === 'IN_PROGRESS'    ? o.status === 'IN_PROGRESS'
        : cardFilter === 'URGENT'         ? (o.priority === 'URGENT' && !['DONE','CLOSED','REJECTED'].includes(o.status))
        : true;
    return matchTab && matchSearch && matchCard;
  });

  // ── Mutations ──
  const updateOrder = (id: string, next: MedWorkOrderItem) => {
    setOrders(prev => prev.map(o => o.woId === id ? next : o));
    setDrawerOrder(prev => prev && prev.woId === id ? next : prev);
  };

  const addOrder = (item: MedWorkOrderItem) => setOrders(prev => [item, ...prev]);

  const batchCancel = () => {
    if (selected.size === 0) return;
    setOrders(prev => prev.map(o => selected.has(o.woId) ? { ...o, status: 'CLOSED' } : o));
    showToast(`已批量关闭 ${selected.size} 条工单`);
    setSelected(new Set());
  };

  const toggleSelect = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selected.size === filtered.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(filtered.map(o => o.woId)));
    }
  };

  if (loading) return (
    <div className="flex items-center justify-center h-40 text-sm text-gray-400">
      <RefreshCw className="w-4 h-4 mr-2 animate-spin" />加载中…
    </div>
  );

  return (
    <>
      <ToastContainer toasts={toasts} />

      {drawerOrder && (
        <DetailDrawer
          order={drawerOrder}
          onClose={() => setDrawerOrder(null)}
          onUpdate={updateOrder}
          showToast={showToast}
        />
      )}

      {showNewModal && (
        <NewOrderModal
          onClose={() => setShowNewModal(false)}
          onAdd={addOrder}
          showToast={showToast}
        />
      )}

      <div className="p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-black text-gray-900">医疗工单</h1>
            <p className="text-sm text-gray-500 mt-0.5">随访 · 转诊 · 建档 · 健康教育 · Care Gap 工单管理</p>
          </div>
          <button
            onClick={() => setShowNewModal(true)}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold px-4 py-2 rounded-lg transition-colors"
          >
            <Plus className="w-4 h-4" />新建工单
          </button>
        </div>

        {/* Stats cards — 可点击筛选 */}
        <div className="grid grid-cols-4 gap-4">
          {[
            { label: '全部工单',   value: totalAll,   cls: 'text-gray-900',  filterKey: 'ALL'           as const, icon: <ClipboardList className="w-5 h-5 text-gray-300" /> },
            { label: '待接单',     value: pendingCnt, cls: 'text-amber-600', filterKey: 'PENDING_ACCEPT' as const, icon: <Clock className="w-5 h-5 text-amber-200" /> },
            { label: '进行中',     value: inProgCnt,  cls: 'text-blue-600',  filterKey: 'IN_PROGRESS'    as const, icon: <RefreshCw className="w-5 h-5 text-blue-200" /> },
            { label: '加急未完成', value: urgentCnt,  cls: 'text-red-600',   filterKey: 'URGENT'         as const, icon: <AlertTriangle className="w-5 h-5 text-red-200" /> },
          ].map(card => {
            const isActive = cardFilter === card.filterKey || (card.filterKey === 'ALL' && !cardFilter);
            return (
              <button
                key={card.label}
                onClick={() => setCardFilter(prev => prev === card.filterKey ? null : card.filterKey)}
                className={`bg-white rounded-xl border p-5 shadow-sm flex items-center justify-between transition-all text-left
                  ${isActive && cardFilter ? 'border-blue-400 ring-2 ring-blue-100' : 'border-gray-100 hover:border-gray-300 hover:shadow'}`}
              >
                <div>
                  <p className={`text-2xl font-black ${card.cls}`}>{card.value}</p>
                  <p className="text-xs font-bold text-gray-400 mt-1">{card.label}</p>
                  {isActive && cardFilter && (
                    <p className="text-[10px] text-blue-500 font-medium mt-0.5">当前筛选</p>
                  )}
                </div>
                {card.icon}
              </button>
            );
          })}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-black text-slate-700">AI 智能预警</h3>
              <p className="text-xs text-slate-400 mt-1">即将上线，后续移入独立的 Agentic 工单能力。</p>
            </div>
            <span className="text-[10px] font-bold px-2 py-1 rounded-full bg-slate-100 text-slate-500">
              即将上线
            </span>
          </div>
        </div>

        {/* Table card */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
          {/* Toolbar */}
          <div className="px-5 pt-5 pb-4 flex flex-wrap gap-3 items-center border-b border-gray-100">
            {/* Type tabs */}
            <div className="flex gap-1 flex-wrap flex-1">
              {TABS.map(t => (
                <button
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                    tab === t.key
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {t.label}
                  {t.key !== '全部' && (
                    <span className="ml-1.5 text-xs opacity-70">
                      {orders.filter(o => o.woType === t.key).length}
                    </span>
                  )}
                </button>
              ))}
            </div>
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
              <input
                type="text"
                placeholder="搜索居民/工单/医生"
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 w-48"
              />
            </div>
            <select
              value={dateRange}
              onChange={e => { setDateRange(e.target.value as '90d' | 'all'); setPage(1); }}
              className="px-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="90d">最近 90 天</option>
              <option value="all">全部</option>
            </select>
            {/* Batch cancel */}
            {selected.size > 0 && (
              <button
                onClick={batchCancel}
                className="flex items-center gap-1.5 text-sm font-bold bg-red-50 text-red-600 hover:bg-red-100 px-3 py-1.5 rounded-lg transition-colors"
              >
                <Ban className="w-4 h-4" />批量取消（{selected.size}）
              </button>
            )}
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50">
                  <th className="px-4 py-3 text-left w-8">
                    <input
                      type="checkbox"
                      checked={filtered.length > 0 && selected.size === filtered.length}
                      onChange={toggleSelectAll}
                      className="rounded border-gray-300"
                    />
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500">工单ID</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500">居民</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500">团队 / 医生</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500">类型</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500">优先级</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500">时间窗口</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500">状态 / 来源</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500">证据完整度</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500">操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={10}>
                      <div className="flex items-center justify-center h-24 text-sm text-gray-400">暂无数据</div>
                    </td>
                  </tr>
                ) : filtered.map(o => (
                  <tr
                    key={o.woId}
                    className={`border-b border-gray-50 hover:bg-blue-50/30 transition-colors cursor-pointer ${
                      o.priority === 'URGENT' ? 'border-l-2 border-l-red-400' : ''
                    } ${selected.has(o.woId) ? 'bg-blue-50/40' : ''}`}
                    onClick={() => setDrawerOrder(o)}
                  >
                    <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selected.has(o.woId)}
                        onChange={() => toggleSelect(o.woId)}
                        className="rounded border-gray-300"
                      />
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-400 font-mono">{o.woId}</td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-gray-900">{o.residentName}</div>
                      <div className="text-xs text-gray-400">{o.residentId}</div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="text-gray-700">{o.teamName}</div>
                      <div className="text-gray-400">{o.doctorName}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${TYPE_CLS[o.woType] ?? 'bg-gray-100 text-gray-600'}`}>
                        {TYPE_LABEL[o.woType] ?? o.woType}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {o.priority === 'URGENT' ? (
                        <span className="flex items-center gap-1 text-xs text-red-600 font-bold">
                          <AlertTriangle className="w-3 h-3" />加急
                        </span>
                      ) : (
                        <span className="text-xs text-gray-400">常规</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500">
                      <div>{o.windowFrom}</div>
                      <div className="text-gray-400">至 {o.windowTo}</div>
                    </td>
                    {/* Improvement 2: status + source badge in table row */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${STATUS_CLS[o.status] ?? 'bg-gray-100 text-gray-500'}`}>
                          {STATUS_LABEL[o.status] ?? o.status}
                        </span>
                        <SourceBadge source={o.source} />
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <EvidenceBar value={o.evidenceComplete} />
                    </td>
                    <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                      <button
                        onClick={() => setDrawerOrder(o)}
                        className="flex items-center gap-0.5 text-xs text-blue-600 hover:text-blue-800 font-medium"
                      >
                        详情<ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {filtered.length > 0 && (
            <div className="px-5 py-3 border-t border-gray-100 text-xs text-gray-400">
              当前页 {filtered.length} 条 / 总计 {totalElements} 条{selected.size > 0 ? `，已选 ${selected.size} 条` : ''}
            </div>
          )}
          <Pagination
            page={page}
            totalPages={totalPages}
            totalElements={totalElements}
            onPageChange={setPage}
          />
        </div>
      </div>
    </>
  );
};

export default MedWorkOrdersPage;
