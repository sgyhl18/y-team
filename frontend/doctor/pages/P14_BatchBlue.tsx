import React, { useEffect, useState } from 'react';
import { PageId } from '../types';
import {
  Send, CheckCircle2, Check, ChevronRight, ChevronLeft,
  Users, ClipboardList, Filter, MessageSquare, Rocket,
  AlertTriangle, ShieldCheck, ShieldAlert, ShieldX,
  Wifi, MessageCircle, Building2, Clock
} from 'lucide-react';
import { getDoctorResidents, postBatchNotify, type DoctorResident } from '../api';
import { LoadingView, ErrorView, EmptyView } from '../../shared/StateViews';

interface BatchBlueProps {
  onNavigate: (page: PageId, params?: any) => void;
}

// ─── Population Tags ───────────────────────────────────────────────────────
type TagCode = 'GEN' | 'ELD65' | 'HTN' | 'DM2' | 'COPD' | 'SMI' | 'TB' | 'MAT' | 'CHD06' | 'DIS';

interface PopTag {
  code: TagCode;
  name: string;
  count: number;
  color: string;
}

const POP_TAGS: PopTag[] = [
  { code: 'GEN',   name: '全人群',       count: 312, color: 'bg-slate-100 text-slate-700' },
  { code: 'ELD65', name: '65岁以上老年人', count: 87,  color: 'bg-amber-50 text-amber-700' },
  { code: 'HTN',   name: '高血压患者',    count: 64,  color: 'bg-red-50 text-red-700' },
  { code: 'DM2',   name: '2型糖尿病患者', count: 48,  color: 'bg-orange-50 text-orange-700' },
  { code: 'COPD',  name: '慢阻肺患者',    count: 21,  color: 'bg-sky-50 text-sky-700' },
  { code: 'SMI',   name: '严重精神障碍',  count: 9,   color: 'bg-purple-50 text-purple-700' },
  { code: 'TB',    name: '肺结核患者',    count: 5,   color: 'bg-teal-50 text-teal-700' },
  { code: 'MAT',   name: '孕产妇',        count: 14,  color: 'bg-pink-50 text-pink-700' },
  { code: 'CHD06', name: '0-6岁儿童',    count: 38,  color: 'bg-green-50 text-green-700' },
  { code: 'DIS',   name: '残疾人',        count: 16,  color: 'bg-indigo-50 text-indigo-700' },
];

// ─── Privacy Level ─────────────────────────────────────────────────────────
type PrivacyLevel = 'P0' | 'P1' | 'P2';

const PRIVACY_META: Record<PrivacyLevel, { label: string; desc: string; badge: string; icon: React.ReactNode }> = {
  P0: {
    label: 'P0 通用',
    desc: '不含病名/结果，适合短信',
    badge: 'bg-green-100 text-green-700',
    icon: <ShieldCheck size={11} />,
  },
  P1: {
    label: 'P1 泛化',
    desc: '可含"慢病随访"，不写具体诊断',
    badge: 'bg-amber-100 text-amber-700',
    icon: <ShieldAlert size={11} />,
  },
  P2: {
    label: 'P2 敏感',
    desc: '具体病名+指标，仅限App/微信授权',
    badge: 'bg-red-100 text-red-700',
    icon: <ShieldX size={11} />,
  },
};

// ─── Trigger Type ──────────────────────────────────────────────────────────
type TriggerType = 'TIME_DUE' | 'TIME_WINDOW' | 'EVENT' | 'THRESHOLD' | 'SCHEDULE';
const TRIGGER_LABELS: Record<TriggerType, string> = {
  TIME_DUE:     '到期型',
  TIME_WINDOW:  '窗口型',
  EVENT:        '事件型',
  THRESHOLD:    '阈值型',
  SCHEDULE:     '定期型',
};
const TRIGGER_BADGE: Record<TriggerType, string> = {
  TIME_DUE:     'bg-blue-50 text-blue-600',
  TIME_WINDOW:  'bg-violet-50 text-violet-600',
  EVENT:        'bg-amber-50 text-amber-700',
  THRESHOLD:    'bg-red-50 text-red-600',
  SCHEDULE:     'bg-green-50 text-green-700',
};

// ─── Rules ──────────────────────────────────────────────────────────────────
interface Rule {
  id: string;
  name: string;
  group: string;
  tags: TagCode[];
  privacy: PrivacyLevel;
  trigger: TriggerType;
  templateGroupId: string;
  templatePreview: string;
}

const RULES: Rule[] = [
  // A - 建档/签约
  { id: 'A1', name: '健康档案年度动态更新提醒', group: 'A', tags: ['GEN'], privacy: 'P1', trigger: 'TIME_DUE', templateGroupId: 'A1_ARCHIVE_UPDATE',
    templatePreview: '{{姓名}}{{称呼}}您好，这里是{{签约机构}}家庭医生{{家庭医生}}团队。系统提示您的健康档案年度更新即将到期/已到期。请于{{到期日期}}前来{{地点}}完成信息更新。预约/咨询：{{联系电话}}。' },
  { id: 'A2', name: '每月健康提醒/健康信息推送', group: 'A', tags: ['GEN'], privacy: 'P0', trigger: 'SCHEDULE', templateGroupId: 'A2_MONTHLY_NUDGE',
    templatePreview: '{{姓名}}{{称呼}}您好，{{签约机构}}家庭医生{{家庭医生}}提醒您：{{提醒事项}}。如需咨询可联系{{联系电话}}。退订/偏好设置：{{退订方式}}。' },
  // B - 老年人
  { id: 'B1', name: '老年人年度健康管理/体检提醒', group: 'B', tags: ['ELD65'], privacy: 'P1', trigger: 'TIME_DUE', templateGroupId: 'B1_ELD_CHECK',
    templatePreview: '{{姓名}}{{称呼}}您好，按照老年人健康管理安排，您今年的体检/健康评估即将到期。建议{{建议日期}}前到{{地点}}完成体检与健康指导。预约：{{联系电话}}。' },
  { id: 'B2', name: '80岁及以上年度上门随访提醒', group: 'B', tags: ['ELD65'], privacy: 'P1', trigger: 'TIME_DUE', templateGroupId: 'B2_80_HOME_VISIT',
    templatePreview: '{{姓名}}{{称呼}}您好，家庭医生团队拟为您安排年度上门健康随访（评估/用药与就诊指导）。请回复"1"确认时间或致电{{联系电话}}协商上门日期：{{建议日期}}。' },
  { id: 'B3', name: '居家失能老年人健康服务计划提醒', group: 'B', tags: ['ELD65'], privacy: 'P1', trigger: 'TIME_DUE', templateGroupId: 'B3_HOME_DISABLED_PLAN',
    templatePreview: '{{姓名}}{{称呼}}您好，已为您建立居家健康服务计划（含风险提示、随访与必要转介）。我们将于{{建议日期}}联系您/家属确认服务安排。如需提前咨询请联系{{联系电话}}。' },
  // C - 高血压
  { id: 'C1', name: '高血压季度随访提醒（≥4次/年）', group: 'C', tags: ['HTN'], privacy: 'P1', trigger: 'TIME_DUE', templateGroupId: 'C1_HTN_QTR_FU',
    templatePreview: '{{姓名}}{{称呼}}您好，家庭医生提醒您本季度慢病随访时间已到，请于{{到期日期}}前到{{地点}}随访或电话联系{{联系电话}}预约。' },
  { id: 'C2', name: '高血压年度健康检查提醒', group: 'C', tags: ['HTN'], privacy: 'P2', trigger: 'TIME_DUE', templateGroupId: 'C2_HTN_ANNUAL_EXAM',
    templatePreview: '{{姓名}}{{称呼}}您好，建议您安排年度健康检查（可与随访同日完成）。请空腹前来{{地点}}，携带用药清单/既往报告。预约：{{联系电话}}。' },
  { id: 'C3', name: '高血压控制不满意→2周内随访', group: 'C', tags: ['HTN'], privacy: 'P2', trigger: 'EVENT', templateGroupId: 'C3_HTN_2W_RECHECK',
    templatePreview: '{{姓名}}{{称呼}}您好，上次随访提示需要2周内复查/随访，请于{{到期日期}}前复测血压并反馈用药情况。如出现明显不适请及时就医。预约：{{联系电话}}。' },
  { id: 'C4', name: '血压危急阈值提醒（SBP≥180/DBP≥110）', group: 'C', tags: ['HTN'], privacy: 'P1', trigger: 'THRESHOLD', templateGroupId: 'C4_HTN_URGENT_BP',
    templatePreview: '{{姓名}}{{称呼}}您好，系统收到您近期血压偏高提示。若当前伴头痛/胸闷/气促/视物模糊等不适，请立即就近就医，必要时拨打120；同时可联系家庭医生{{联系电话}}。' },
  // D - 糖尿病
  { id: 'D1', name: '2型糖尿病季度随访提醒（≥4次/年）', group: 'D', tags: ['DM2'], privacy: 'P1', trigger: 'TIME_DUE', templateGroupId: 'D1_DM_QTR_FU',
    templatePreview: '{{姓名}}{{称呼}}您好，系统提示您本季度慢病随访时间已到，请于{{到期日期}}前到{{地点}}随访或电话联系{{联系电话}}预约。' },
  { id: 'D2', name: '糖尿病空腹血糖检测提醒（每年≥4次）', group: 'D', tags: ['DM2'], privacy: 'P2', trigger: 'TIME_DUE', templateGroupId: 'D2_FBG_TEST',
    templatePreview: '{{姓名}}{{称呼}}您好，建议您按季度完成空腹血糖检测并复核控制情况。请于{{建议日期}}早晨空腹到{{地点}}检测，结果将用于调整随访计划。咨询：{{联系电话}}。' },
  { id: 'D3', name: '血糖危急阈值提醒（FBG≥16.7或≤3.9）', group: 'D', tags: ['DM2'], privacy: 'P1', trigger: 'THRESHOLD', templateGroupId: 'D3_GLUCOSE_CRITICAL',
    templatePreview: '{{姓名}}{{称呼}}您好，系统收到您近期血糖异常提示。若伴心悸出汗/意识改变/呕吐腹痛等不适，请立即就近就医，必要时拨打120；同时联系家庭医生{{联系电话}}。' },
  // E - 慢阻肺
  { id: 'E1', name: '慢阻肺季度随访提醒（≥4次/年）', group: 'E', tags: ['COPD'], privacy: 'P1', trigger: 'TIME_DUE', templateGroupId: 'E1_COPD_QTR_FU',
    templatePreview: '{{姓名}}{{称呼}}您好，系统提示您本季度随访时间已到。请于{{到期日期}}前预约到{{地点}}完成随访评估与用药/吸入装置指导。咨询：{{联系电话}}。' },
  { id: 'E2', name: '慢阻肺年度检查+肺功能复测提醒', group: 'E', tags: ['COPD'], privacy: 'P2', trigger: 'TIME_DUE', templateGroupId: 'E2_COPD_ANNUAL_SPIRO',
    templatePreview: '{{姓名}}{{称呼}}您好，建议您安排年度健康检查与肺功能复测（如条件具备）。请联系{{联系电话}}预约检查时间。' },
  // F - 严重精神障碍
  { id: 'F1', name: '严重精神障碍季度随访提醒（≥4次/年）', group: 'F', tags: ['SMI'], privacy: 'P1', trigger: 'TIME_DUE', templateGroupId: 'F1_SMI_QTR_FU',
    templatePreview: '您好，这里是{{签约机构}}家庭医生团队。系统提示{{姓名}}需要按计划完成本季度健康随访，请联系{{联系电话}}预约。' },
  { id: 'F2', name: '精神障碍危险性升高→立即转诊+2周随访', group: 'F', tags: ['SMI'], privacy: 'P1', trigger: 'EVENT', templateGroupId: 'F2_SMI_HIGH_RISK',
    templatePreview: '您好，近期情况提示需要尽快到专科进一步评估/调整治疗。请立即联系{{联系电话}}获取就医协助；如发生伤人/自伤风险，请第一时间拨打120或联系公安协助。' },
  // G - 肺结核
  { id: 'G1', name: '肺结核可疑症状→推介检查+1周随访', group: 'G', tags: ['TB'], privacy: 'P1', trigger: 'EVENT', templateGroupId: 'G1_TB_SUSPECT_REF',
    templatePreview: '{{姓名}}{{称呼}}您好，建议您尽快到结核病定点机构进一步检查（我们可协助开具转诊/预约）。如已就诊请忽略；我们将在1周内电话随访了解就诊情况。咨询：{{联系电话}}。' },
  { id: 'G2', name: '肺结核接通知72小时内首次入户随访', group: 'G', tags: ['TB'], privacy: 'P1', trigger: 'TIME_WINDOW', templateGroupId: 'G2_TB_72H_HOME',
    templatePreview: '{{姓名}}{{称呼}}您好，按管理要求我们将于72小时内与您联系并安排首次入户随访（用药/复诊/防护指导等）。请保持电话畅通：{{联系电话}}。' },
  // H - 孕产妇
  { id: 'H1', name: '孕12周前建册/首诊提醒', group: 'H', tags: ['MAT'], privacy: 'P1', trigger: 'TIME_WINDOW', templateGroupId: 'H1_MAT_REGISTER',
    templatePreview: '{{姓名}}{{称呼}}您好，建议您在孕12周前完成建册/首次产检，便于系统随访与风险评估。请联系{{联系电话}}预约或咨询产检注意事项。' },
  { id: 'H2', name: '孕中期/晚期随访提醒', group: 'H', tags: ['MAT'], privacy: 'P1', trigger: 'TIME_WINDOW', templateGroupId: 'H2_MAT_2ND_TRIM',
    templatePreview: '{{姓名}}{{称呼}}您好，系统提示您需要完成本阶段产前随访/产检，请于{{到期日期}}前预约到{{地点}}。如有头痛眼花、腹痛出血等情况请立即就医。咨询：{{联系电话}}。' },
  { id: 'H3', name: '产后1周内访视提醒', group: 'H', tags: ['MAT'], privacy: 'P1', trigger: 'TIME_WINDOW', templateGroupId: 'H3_POSTPARTUM_1W',
    templatePreview: '{{姓名}}{{称呼}}您好，按规范我们将于产后1周内进行访视（母乳喂养/伤口与恶露/心理状态等指导）。请保持电话畅通，或联系{{联系电话}}预约具体时间。' },
  { id: 'H4', name: '产后42天复查提醒', group: 'H', tags: ['MAT'], privacy: 'P1', trigger: 'TIME_DUE', templateGroupId: 'H4_POSTPARTUM_42D',
    templatePreview: '{{姓名}}{{称呼}}您好，建议您按时完成产后42天复查，便于评估恢复情况与健康指导。请联系{{联系电话}}预约。' },
  { id: 'H5', name: '孕产妇重点人群每月健康提醒', group: 'H', tags: ['MAT'], privacy: 'P0', trigger: 'SCHEDULE', templateGroupId: 'KP1_KEYPOP_MONTHLY',
    templatePreview: '{{姓名}}{{称呼}}您好，{{签约机构}}家庭医生{{家庭医生}}提醒您：{{提醒事项}}。如需咨询可联系{{联系电话}}。退订/偏好设置：{{退订方式}}。' },
  // I - 儿童
  { id: 'I1', name: '新生儿出院后1周内家庭访视提醒', group: 'I', tags: ['CHD06'], privacy: 'P1', trigger: 'TIME_WINDOW', templateGroupId: 'I1_NEWBORN_HOME_VISIT',
    templatePreview: '监护人您好，{{儿童姓名}}出院后需要安排1周内家庭访视（喂养/黄疸/脐部/接种核对等）。请保持电话畅通或联系{{联系电话}}预约上门时间：{{建议日期}}。' },
  { id: 'I2', name: '儿童健康管理节点提醒（满月/3/6/8/12月龄等）', group: 'I', tags: ['CHD06'], privacy: 'P1', trigger: 'TIME_WINDOW', templateGroupId: 'I2_CHILD_NODE_CHECK',
    templatePreview: '监护人您好，{{儿童姓名}}即将到{{月龄节点}}健康检查时间（生长发育评估/体检/喂养与防病指导等）。请于{{到期日期}}前到{{地点}}完成检查，预约：{{联系电话}}。' },
  { id: 'I3', name: '4-6岁学龄前儿童年度健康管理提醒', group: 'I', tags: ['CHD06'], privacy: 'P1', trigger: 'TIME_DUE', templateGroupId: 'I3_PRESCHOOL_ANNUAL',
    templatePreview: '监护人您好，建议为{{儿童姓名}}安排本年度学龄前健康管理（体格检查、心理行为发育评估、视力筛查等）。请联系{{联系电话}}预约。' },
  { id: 'I4', name: '预防接种到期/补种提醒', group: 'I', tags: ['CHD06'], privacy: 'P1', trigger: 'EVENT', templateGroupId: 'I4_IMMUNIZATION_DUE',
    templatePreview: '监护人您好，{{儿童姓名}}有疫苗接种到期/补种提示，请于{{到期日期}}前到{{地点}}接种。接种前如有发热等情况可先电话咨询：{{联系电话}}。' },
  // J - 残疾人
  { id: 'J1', name: '残疾人康复需求筛查/功能评估提醒', group: 'J', tags: ['DIS'], privacy: 'P1', trigger: 'TIME_DUE', templateGroupId: 'J1_REHAB_ASSESS',
    templatePreview: '{{姓名}}{{称呼}}您好，为更好制定康复/功能维护计划，建议您安排一次康复（功能）评估。可于{{建议日期}}到{{地点}}完成，或联系{{联系电话}}预约。' },
  { id: 'J2', name: '残疾人每月健康提醒（12次/年）', group: 'J', tags: ['DIS'], privacy: 'P1', trigger: 'SCHEDULE', templateGroupId: 'J2_DIS_MONTHLY_NUDGE',
    templatePreview: '{{姓名}}{{称呼}}您好，{{签约机构}}家庭医生{{家庭医生}}提醒您：{{提醒事项}}。如需咨询可联系{{联系电话}}。' },
  { id: 'J3', name: '残疾人年度健康咨询/指导邀请', group: 'J', tags: ['DIS'], privacy: 'P1', trigger: 'TIME_DUE', templateGroupId: 'J3_DIS_ANNUAL_CONSULT',
    templatePreview: '{{姓名}}{{称呼}}您好，家庭医生团队建议您完成一次年度健康咨询/指导，以便优化日常照护与就医路径。请联系{{联系电话}}预约。' },
];

const GROUP_NAMES: Record<string, string> = {
  A: 'A 建档/签约', B: 'B 老年人健康管理', C: 'C 高血压',
  D: 'D 2型糖尿病', E: 'E 慢阻肺', F: 'F 严重精神障碍',
  G: 'G 肺结核', H: 'H 孕产妇', I: 'I 0-6岁儿童', J: 'J 残疾人',
};

// ─── Mock Residents ─────────────────────────────────────────────────────────
interface Resident {
  id: string;
  name: string;
  age: number;
  gender: '男' | '女';
  tags: TagCode[];
  lastFollowup: string;
  risk: '高' | '中' | '低';
  phone: string;
}

const ALL_RESIDENTS: Resident[] = [
  { id: 'r01', name: '王大爷', age: 74, gender: '男', tags: ['ELD65', 'HTN'], lastFollowup: '2025-11-10', risk: '高', phone: '138****1234' },
  { id: 'r02', name: '李阿姨', age: 68, gender: '女', tags: ['ELD65', 'DM2'], lastFollowup: '2025-12-03', risk: '中', phone: '137****5678' },
  { id: 'r03', name: '张先生', age: 55, gender: '男', tags: ['HTN', 'DM2'], lastFollowup: '2026-01-15', risk: '中', phone: '139****9012' },
  { id: 'r04', name: '孙奶奶', age: 81, gender: '女', tags: ['ELD65', 'HTN'], lastFollowup: '2025-10-28', risk: '高', phone: '136****3456' },
  { id: 'r05', name: '周大叔', age: 62, gender: '男', tags: ['DM2', 'COPD'], lastFollowup: '2026-01-02', risk: '中', phone: '135****7890' },
  { id: 'r06', name: '陈女士', age: 45, gender: '女', tags: ['HTN'], lastFollowup: '2026-02-01', risk: '低', phone: '134****2345' },
  { id: 'r07', name: '吴大妈', age: 71, gender: '女', tags: ['ELD65', 'COPD'], lastFollowup: '2025-12-20', risk: '中', phone: '133****6789' },
  { id: 'r08', name: '刘先生', age: 38, gender: '男', tags: ['SMI'], lastFollowup: '2025-11-30', risk: '高', phone: '132****0123' },
  { id: 'r09', name: '赵女士', age: 29, gender: '女', tags: ['MAT'], lastFollowup: '2026-01-25', risk: '低', phone: '131****4567' },
  { id: 'r10', name: '小明监护人', age: 32, gender: '男', tags: ['CHD06'], lastFollowup: '2026-01-10', risk: '低', phone: '130****8901' },
  { id: 'r11', name: '黄叔叔', age: 59, gender: '男', tags: ['TB'], lastFollowup: '2026-02-10', risk: '高', phone: '159****2222' },
  { id: 'r12', name: '梁女士', age: 44, gender: '女', tags: ['DIS'], lastFollowup: '2025-12-15', risk: '中', phone: '158****3333' },
  { id: 'r13', name: '蔡大爷', age: 76, gender: '男', tags: ['ELD65', 'DM2', 'HTN'], lastFollowup: '2025-09-20', risk: '高', phone: '157****4444' },
  { id: 'r14', name: '林阿姨', age: 66, gender: '女', tags: ['ELD65'], lastFollowup: '2025-11-05', risk: '低', phone: '156****5555' },
  { id: 'r15', name: '苏先生', age: 50, gender: '男', tags: ['GEN', 'HTN'], lastFollowup: '2026-01-20', risk: '低', phone: '155****6666' },
];

// TRANSITIONAL: 后端应返回 tagCodes[] 而非中文 populationCategory
// 当前映射基于 data.sql 种子的 populationCategory 值
function categoryToTags(cat: string): TagCode[] {
  if (!cat) return ['GEN'];
  const tags: TagCode[] = [];
  if (cat.includes('65岁') || cat.includes('老年') || cat.includes('老人')) tags.push('ELD65');
  if (cat.includes('高血压')) tags.push('HTN');
  if (cat.includes('糖尿病')) tags.push('DM2');
  if (cat.includes('慢阻肺')) tags.push('COPD');
  if (cat.includes('精神')) tags.push('SMI');
  if (cat.includes('结核')) tags.push('TB');
  if (cat.includes('孕产')) tags.push('MAT');
  if (cat.includes('儿童') || cat.includes('0-6')) tags.push('CHD06');
  if (cat.includes('残疾')) tags.push('DIS');
  if (cat.includes('长护')) tags.push('ELD65');
  return tags.length > 0 ? Array.from(new Set(tags)) : ['GEN'];
}

type Channel = 'APP' | 'SMS' | 'WX';
const CHANNEL_META: Record<Channel, { label: string; icon: React.ReactNode; note?: string }> = {
  APP: { label: '微信小程序', icon: <Wifi size={13} /> },
  WX:  { label: '企业微信',   icon: <Building2 size={13} /> },
  SMS: { label: '短信',       icon: <MessageCircle size={13} /> },
};

// ─── Highlight template variables ────────────────────────────────────────────
function HighlightedTemplate({ text }: { text: string }) {
  const parts = text.split(/({{[^}]+}})/g);
  return (
    <span className="leading-relaxed text-[11px] text-slate-600">
      {parts.map((p, i) =>
        p.startsWith('{{') ? (
          <span key={i} className="text-blue-600 font-bold bg-blue-50 px-0.5 rounded">{p}</span>
        ) : (
          <span key={i}>{p}</span>
        )
      )}
    </span>
  );
}

// ─── Privacy Badge ───────────────────────────────────────────────────────────
function PrivacyBadge({ level }: { level: PrivacyLevel }) {
  const m = PRIVACY_META[level];
  return (
    <span className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold ${m.badge}`}>
      {m.icon} {m.label}
    </span>
  );
}

// ─── Step indicators ─────────────────────────────────────────────────────────
const STEPS = ['人群', '规则', '居民', '消息', '发送'];
function Stepper({ current }: { current: number }) {
  return (
    <div className="flex items-center gap-0 w-full">
      {STEPS.map((s, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <React.Fragment key={i}>
            <div className="flex flex-col items-center shrink-0">
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-black transition-colors ${
                done ? 'bg-blue-600 text-white' : active ? 'bg-blue-600 text-white ring-2 ring-blue-200' : 'bg-slate-200 text-slate-400'
              }`}>
                {done ? <Check size={11} /> : i + 1}
              </div>
              <span className={`text-[9px] mt-0.5 font-bold ${active ? 'text-blue-600' : done ? 'text-blue-400' : 'text-slate-400'}`}>{s}</span>
            </div>
            {i < STEPS.length - 1 && (
              <div className={`flex-1 h-px mx-1 mb-3 transition-colors ${done ? 'bg-blue-500' : 'bg-slate-200'}`} />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

// ─── Step 1: Population Selection ────────────────────────────────────────────
function Step1({ selected, onToggle, tags }: { selected: TagCode[]; onToggle: (t: TagCode) => void; tags: PopTag[] }) {
  return (
    <div className="flex-1 overflow-y-auto p-4">
      <p className="text-[10px] text-slate-400 mb-3 font-medium">选择目标人群（可多选，"全人群"可单独选择）</p>
      <div className="grid grid-cols-2 gap-2">
        {tags.map(tag => {
          const active = selected.includes(tag.code);
          return (
            <button
              key={tag.code}
              onClick={() => onToggle(tag.code)}
              className={`flex items-center justify-between p-3 rounded-2xl border-2 transition-all text-left ${
                active
                  ? 'border-blue-500 bg-blue-50 shadow-md shadow-blue-50'
                  : 'border-slate-100 bg-white shadow-sm hover:border-blue-200'
              }`}
            >
              <div>
                <div className={`text-[10px] font-black px-1.5 py-0.5 rounded-md inline-block mb-1 ${tag.color}`}>{tag.code}</div>
                <div className="text-[11px] font-bold text-slate-800 leading-tight">{tag.name}</div>
              </div>
              <div className="text-right">
                <div className={`text-sm font-black ${active ? 'text-blue-600' : 'text-slate-400'}`}>{tag.count}</div>
                <div className="text-[9px] text-slate-400">人</div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ─── Step 2: Rule Selection ───────────────────────────────────────────────────
function Step2({ selectedTags, selectedRule, onSelect }: {
  selectedTags: TagCode[];
  selectedRule: Rule | null;
  onSelect: (r: Rule) => void;
}) {
  const visibleRules = selectedTags.includes('GEN')
    ? RULES
    : RULES.filter(r => r.tags.some(t => selectedTags.includes(t)));

  const groups = [...new Set(visibleRules.map(r => r.group))];

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4">
      {groups.length === 0 && (
        <div className="text-center text-slate-400 text-xs py-8">请先返回第1步选择人群</div>
      )}
      {groups.map(g => (
        <div key={g}>
          <div className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-2">{GROUP_NAMES[g]}</div>
          <div className="space-y-2">
            {visibleRules.filter(r => r.group === g).map(rule => {
              const active = selectedRule?.id === rule.id;
              return (
                <button
                  key={rule.id}
                  onClick={() => onSelect(rule)}
                  className={`w-full text-left p-3 rounded-2xl border-2 transition-all ${
                    active
                      ? 'border-blue-500 bg-blue-50 shadow-md shadow-blue-50'
                      : 'border-slate-100 bg-white shadow-sm hover:border-blue-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[9px] font-black bg-slate-800 text-white px-1.5 py-0.5 rounded">{rule.id}</span>
                      <PrivacyBadge level={rule.privacy} />
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${TRIGGER_BADGE[rule.trigger]}`}>
                        {TRIGGER_LABELS[rule.trigger]}
                      </span>
                    </div>
                    {active && <Check size={14} className="text-blue-600 shrink-0 mt-0.5" />}
                  </div>
                  <div className="text-[11px] font-bold text-slate-800">{rule.name}</div>
                  {active && (
                    <div className="mt-2 p-2 bg-white rounded-xl border border-blue-100">
                      <div className="text-[9px] text-blue-500 font-bold mb-1">默认模板预览</div>
                      <HighlightedTemplate text={rule.templatePreview} />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Step 3: Filter Residents ─────────────────────────────────────────────────
const RISK_BADGE: Record<string, string> = {
  高: 'bg-red-100 text-red-700',
  中: 'bg-amber-100 text-amber-700',
  低: 'bg-green-100 text-green-700',
};

function Step3({ selectedTags, selectedResidents, onToggle, onToggleAll, residents }: {
  selectedTags: TagCode[];
  selectedResidents: string[];
  onToggle: (id: string) => void;
  onToggleAll: (ids: string[]) => void;
  residents: Resident[];
}) {
  const matched = selectedTags.includes('GEN')
    ? residents
    : residents.filter(r => r.tags.some(t => selectedTags.includes(t)));

  const allSelected = matched.length > 0 && matched.every(r => selectedResidents.includes(r.id));

  return (
    <div className="flex-1 overflow-y-auto p-4">
      <div className="flex items-center justify-between mb-3">
        <button
          onClick={() => onToggleAll(matched.map(r => r.id))}
          className="flex items-center gap-1.5 text-[10px] font-bold text-blue-600"
        >
          <div className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-colors ${
            allSelected ? 'bg-blue-600 border-blue-600' : 'border-slate-300'
          }`}>
            {allSelected && <Check size={9} className="text-white" />}
          </div>
          全选 ({matched.length}人)
        </button>
        <span className="text-[10px] font-black text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">
          已选 {selectedResidents.filter(id => matched.find(r => r.id === id)).length} 人
        </span>
      </div>
      {matched.length === 0 && (
        <EmptyView text="当前人群下暂无匹配居民" />
      )}
      <div className="space-y-2">
        {matched.map(r => {
          const sel = selectedResidents.includes(r.id);
          return (
            <div
              key={r.id}
              onClick={() => onToggle(r.id)}
              className={`flex items-center gap-3 p-3 rounded-2xl border-2 cursor-pointer transition-all ${
                sel ? 'border-blue-500 bg-blue-50 shadow-sm' : 'border-slate-100 bg-white'
              }`}
            >
              <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                sel ? 'bg-blue-600 border-blue-600' : 'border-slate-200'
              }`}>
                {sel && <Check size={11} className="text-white" />}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-black text-slate-900">{r.name}</span>
                  <span className="text-[9px] text-slate-400">{r.age}岁·{r.gender}</span>
                  <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold ${RISK_BADGE[r.risk]}`}>{r.risk}风险</span>
                </div>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[9px] text-slate-400">末次随访 {r.lastFollowup}</span>
                  <span className="text-[9px] text-slate-400">{r.phone}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Step 4: Message Editing ──────────────────────────────────────────────────
function Step4({ rule, channel, onChannelChange, msgContent, onMsgChange, sendTime, onSendTimeChange, scheduledAt, onScheduledAtChange }: {
  rule: Rule | null;
  channel: Channel;
  onChannelChange: (c: Channel) => void;
  msgContent: string;
  onMsgChange: (s: string) => void;
  sendTime: 'now' | 'scheduled';
  onSendTimeChange: (v: 'now' | 'scheduled') => void;
  scheduledAt: string;
  onScheduledAtChange: (v: string) => void;
}) {
  const showPrivacyWarning = rule?.privacy === 'P2' && channel === 'SMS';

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-3">
      {/* Channel */}
      <div>
        <div className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-2">发送渠道</div>
        <div className="flex gap-2">
          {(Object.keys(CHANNEL_META) as Channel[]).map(ch => (
            <button
              key={ch}
              onClick={() => onChannelChange(ch)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl border-2 text-[11px] font-bold transition-all ${
                channel === ch ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-100 bg-white text-slate-500'
              }`}
            >
              {CHANNEL_META[ch].icon}
              {CHANNEL_META[ch].label}
            </button>
          ))}
        </div>
        {showPrivacyWarning && (
          <div className="mt-2 flex items-start gap-1.5 p-2.5 bg-red-50 border border-red-200 rounded-xl">
            <AlertTriangle size={13} className="text-red-500 shrink-0 mt-0.5" />
            <p className="text-[10px] text-red-700 font-medium">该规则为 P2 敏感级，包含具体病名与指标，不可通过短信发送。请切换至微信小程序或企业微信。</p>
          </div>
        )}
      </div>

      {/* Template text */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <div className="text-[10px] font-black text-slate-500 uppercase tracking-wider">消息内容</div>
          {rule && <PrivacyBadge level={rule.privacy} />}
        </div>
        <textarea
          value={msgContent}
          onChange={e => onMsgChange(e.target.value)}
          rows={5}
          className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-[11px] text-slate-700 focus:outline-none focus:border-blue-300 resize-none leading-relaxed"
          placeholder="消息内容将从规则模板自动填入，可在此二次编辑…"
        />
        <p className="text-[9px] text-slate-400 mt-1 flex justify-between">
          <span>模板变量将在发送时替换为居民实际信息</span>
          <span>{msgContent.length} 字</span>
        </p>
      </div>

      {/* Send time */}
      <div>
        <div className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-2">发送时间</div>
        <div className="flex gap-2 mb-2">
          {(['now', 'scheduled'] as const).map(opt => (
            <button
              key={opt}
              onClick={() => onSendTimeChange(opt)}
              className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl border-2 text-[11px] font-bold transition-all ${
                sendTime === opt ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-100 bg-white text-slate-500'
              }`}
            >
              {opt === 'now' ? <><Send size={12} />立即发送</> : <><Clock size={12} />定时发送</>}
            </button>
          ))}
        </div>
        {sendTime === 'scheduled' && (
          <input
            type="datetime-local"
            value={scheduledAt}
            onChange={e => onScheduledAtChange(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-[11px] text-slate-700 focus:outline-none focus:border-blue-300"
          />
        )}
      </div>
    </div>
  );
}

// ─── Step 5: Confirm & Send ───────────────────────────────────────────────────
function Step5({ rule, channel, recipientCount, msgContent, sendTime, scheduledAt }: {
  rule: Rule | null;
  channel: Channel;
  recipientCount: number;
  msgContent: string;
  sendTime: 'now' | 'scheduled';
  scheduledAt: string;
}) {
  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-3">
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100">
          <div className="text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">发送摘要</div>
        </div>
        <div className="divide-y divide-slate-100">
          {[
            { label: '规则编号', value: rule?.id ?? '-' },
            { label: '规则名称', value: rule?.name ?? '-' },
            { label: '模板组', value: rule?.templateGroupId ?? '-' },
            { label: '隐私等级', value: rule ? <PrivacyBadge level={rule.privacy} /> : '-' },
            { label: '发送渠道', value: CHANNEL_META[channel].label },
            { label: '发送对象', value: `${recipientCount} 位居民` },
            { label: '发送时间', value: sendTime === 'now' ? '立即发送' : scheduledAt || '待设置' },
          ].map(({ label, value }) => (
            <div key={label} className="flex items-center justify-between px-4 py-3">
              <span className="text-[10px] text-slate-400">{label}</span>
              <span className="text-[11px] font-bold text-slate-800">{value}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="bg-blue-50 border border-blue-100 rounded-2xl p-3">
        <div className="text-[9px] text-blue-500 font-bold mb-1">消息内容预览</div>
        <HighlightedTemplate text={msgContent || '（暂无内容）'} />
      </div>
      <div className="text-[9px] text-slate-400 text-center">确认后将批量下发提醒，并自动在医生工单中生成履约记录</div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
const BatchBlue: React.FC<BatchBlueProps> = ({ onNavigate }) => {
  const [step, setStep] = useState(0);
  const [selectedTags, setSelectedTags] = useState<TagCode[]>([]);
  const [selectedRule, setSelectedRule] = useState<Rule | null>(null);
  const [selectedResidents, setSelectedResidents] = useState<string[]>([]);
  const [channel, setChannel] = useState<Channel>('APP');
  const [msgContent, setMsgContent] = useState('');
  const [sendTime, setSendTime] = useState<'now' | 'scheduled'>('now');
  const [scheduledAt, setScheduledAt] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [apiResidents, setApiResidents] = useState<DoctorResident[] | null>(null);
  const [residentsLoading, setResidentsLoading] = useState(true);
  const [residentsError, setResidentsError] = useState(false);
  const [sendError, setSendError] = useState(false);

  useEffect(() => {
    setResidentsLoading(true);
    setResidentsError(false);
    getDoctorResidents()
      .then((data) => {
        setApiResidents(data ?? []);
      })
      .catch(() => {
        setApiResidents([]);
        setResidentsError(true);
      })
      .finally(() => setResidentsLoading(false));
  }, []);

  const displayResidents: Resident[] = apiResidents
    ? apiResidents.map((resident) => ({
        id: resident.personaKey,
        name: resident.name,
        age: resident.age ?? 0,
        gender: (resident.gender === '男' ? '男' : '女') as '男' | '女',
        tags: categoryToTags(resident.populationCategory ?? ''),
        lastFollowup: resident.lastFollowupDate ?? '',
        risk: (resident.riskColor === '红' ? '高' : resident.riskColor === '黄' ? '中' : '低') as '高' | '中' | '低',
        phone: '',
      }))
    : [];

  const dynamicPopTags: PopTag[] = POP_TAGS.map((tag) => ({
    ...tag,
    count: apiResidents
      ? (tag.code === 'GEN'
        ? displayResidents.length
        : displayResidents.filter((resident) => resident.tags.includes(tag.code)).length)
      : tag.count,
  }));

  const toggleTag = (t: TagCode) => {
    if (t === 'GEN') {
      setSelectedTags(prev => prev.includes('GEN') ? [] : ['GEN']);
    } else {
      setSelectedTags(prev =>
        prev.includes('GEN')
          ? [t]
          : prev.includes(t) ? prev.filter(x => x !== t) : [...prev, t]
      );
    }
    setSelectedRule(null);
    setSelectedResidents([]);
  };

  const handleSelectRule = (r: Rule) => {
    setSelectedRule(r);
    setMsgContent(r.templatePreview);
  };

  const toggleResident = (id: string) =>
    setSelectedResidents(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);

  const toggleAllResidents = (ids: string[]) =>
    setSelectedResidents(prev =>
      ids.every(id => prev.includes(id)) ? prev.filter(id => !ids.includes(id)) : [...new Set([...prev, ...ids])]
    );

  const canProceed = () => {
    if (step === 0) return selectedTags.length > 0;
    if (step === 1) return selectedRule !== null;
    if (step === 2) return selectedResidents.length > 0;
    if (step === 3) return msgContent.trim().length > 0 && !(selectedRule?.privacy === 'P2' && channel === 'SMS');
    return true;
  };

  const finalList = displayResidents.filter((resident) => selectedResidents.includes(resident.id));

  const handleSend = async () => {
    setSending(true);
    setSendError(false);
    try {
      const result = await postBatchNotify({
        residentKeys: finalList.map((resident) => resident.id),
        ruleId: selectedRule?.id ?? '',
        ruleName: selectedRule?.name ?? '',
        channel,
        templateContent: selectedRule?.templatePreview ?? '',
      });
      console.log('[HYBRID] Batch notify created:', result.created);
    } catch (error) {
      console.warn('[HYBRID] P14 BatchBlue send failed', error);
      setSendError(true);
      setSending(false);
      return;
    }
    setSending(false);
    setSent(true);
  };

  if (residentsLoading) {
    return <LoadingView text="正在加载批量推送居民数据" />;
  }

  if (residentsError) {
    return <ErrorView text="批量推送居民数据加载失败，请刷新重试" />;
  }

  if (sent) {
    return (
      <div className="fixed inset-0 bg-white z-[110] flex flex-col items-center justify-center p-8 text-center">
        <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mb-6">
          <CheckCircle2 size={40} />
        </div>
        <h3 className="text-xl font-black text-slate-900 mb-2">发送成功</h3>
        <p className="text-xs text-slate-400 mb-2">
          规则 <strong>{selectedRule?.id}</strong> · {CHANNEL_META[channel].label} · {selectedResidents.length} 位居民
        </p>
        <p className="text-[10px] text-slate-400 mb-8">履约记录已自动生成至工单系统，便于后续核查</p>
        <div className="w-full space-y-3 mb-8">
          <div className="flex justify-between p-4 bg-slate-50 rounded-2xl">
            <span className="text-xs text-slate-500">发送成功</span>
            <span className="text-xs font-black text-emerald-600">{selectedResidents.length}</span>
          </div>
          <div className="flex justify-between p-4 bg-slate-50 rounded-2xl opacity-50">
            <span className="text-xs text-slate-500">发送失败</span>
            <span className="text-xs font-black text-slate-900">0</span>
          </div>
          <div className="flex justify-between p-4 bg-slate-50 rounded-2xl opacity-50">
            <span className="text-xs text-slate-500">工单已生成</span>
            <span className="text-xs font-black text-blue-600">{selectedResidents.length}</span>
          </div>
        </div>
        <button
          onClick={() => onNavigate(PageId.WORKBENCH)}
          className="w-full bg-slate-900 text-white py-4 rounded-2xl font-bold text-sm"
        >
          返回工作台
        </button>
      </div>
    );
  }

  const STEP_ICONS = [<Users size={14} />, <ClipboardList size={14} />, <Filter size={14} />, <MessageSquare size={14} />, <Rocket size={14} />];

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-hidden">
      {/* Header */}
      <div className="bg-white border-b border-slate-100 px-4 pt-4 pb-3 shrink-0">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-black text-slate-900">批量健康提醒</h3>
          <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
            {STEP_ICONS[step]}
            {STEPS[step]}
          </span>
        </div>
        <Stepper current={step} />
      </div>

      {/* Step content */}
      {step === 0 && (
        <Step1 selected={selectedTags} onToggle={toggleTag} tags={dynamicPopTags} />
      )}
      {step === 1 && (
        <Step2
          selectedTags={selectedTags}
          selectedRule={selectedRule}
          onSelect={handleSelectRule}
        />
      )}
      {step === 2 && (
        <Step3
          selectedTags={selectedTags}
          selectedResidents={selectedResidents}
          onToggle={toggleResident}
          onToggleAll={toggleAllResidents}
          residents={displayResidents}
        />
      )}
      {step === 3 && (
        <Step4
          rule={selectedRule}
          channel={channel}
          onChannelChange={setChannel}
          msgContent={msgContent}
          onMsgChange={setMsgContent}
          sendTime={sendTime}
          onSendTimeChange={setSendTime}
          scheduledAt={scheduledAt}
          onScheduledAtChange={setScheduledAt}
        />
      )}
      {step === 4 && (
        <Step5
          rule={selectedRule}
          channel={channel}
          recipientCount={selectedResidents.length}
          msgContent={msgContent}
          sendTime={sendTime}
          scheduledAt={scheduledAt}
        />
      )}
      {sendError && (
        <div className="px-4 pb-0">
          <ErrorView text="批量推送发送失败，请重试" />
        </div>
      )}

      {/* Bottom Navigation */}
      <div className="bg-white border-t border-slate-100 px-4 pb-4 pt-3 shrink-0 flex gap-3">
        {step > 0 && (
          <button
            onClick={() => setStep(s => s - 1)}
            className="flex items-center gap-1.5 px-5 py-3.5 rounded-2xl border border-slate-200 text-slate-600 font-bold text-sm"
          >
            <ChevronLeft size={16} /> 上一步
          </button>
        )}
        {step < 4 ? (
          <button
            onClick={() => setStep(s => s + 1)}
            disabled={!canProceed()}
            className="flex-1 bg-blue-600 text-white py-3.5 rounded-2xl font-bold text-sm shadow-lg shadow-blue-100 flex items-center justify-center gap-2 disabled:bg-slate-200 disabled:shadow-none disabled:text-slate-400 transition-all"
          >
            下一步 <ChevronRight size={16} />
          </button>
        ) : (
          <button
            onClick={handleSend}
            disabled={sending}
            className="flex-1 bg-blue-600 text-white py-3.5 rounded-2xl font-bold text-sm shadow-lg shadow-blue-100 flex items-center justify-center gap-2 disabled:opacity-70 transition-all"
          >
            {sending
              ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              : <><Send size={16} /> 确认发送 · {selectedResidents.length} 人</>}
          </button>
        )}
      </div>
    </div>
  );
};

export default BatchBlue;
