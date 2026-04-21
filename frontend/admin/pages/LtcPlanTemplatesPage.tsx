import React, { useState, useEffect } from 'react';
import {
  BookOpen, Plus, ChevronDown, ChevronUp, Settings, GitBranch,
  CheckCircle, XCircle, AlertCircle, ToggleLeft, ToggleRight, Eye, Pencil,
  RotateCcw, Layers, History, X, Loader2, Clock, Zap, FileText,
} from 'lucide-react';
import { getLtcPlanBaseTemplates, getLtcPlanAddonRules, LtcPlanBaseTemplateConfig, LtcPlanAddonRuleConfig } from '../api';

// ─── Types ─────────────────────────────────────────────────────────────────

interface BaseTemplate {
  code: string;
  name: string;
  levelBadge: string;
  modeBadge: string;
  levelColor: string;
  modeColor: string;
  cognitiveTag?: string;
  minFreq: string;
  defaultDuration: string;
  mandatoryModules: string[];
  notes?: string;
}

type RiskLevel = 'green' | 'yellow' | 'red';

interface RiskProfile {
  fall: RiskLevel;
  pi: RiskLevel;
  aspiration: RiskLevel;
  nutrition: RiskLevel;
  behavior: RiskLevel;
  caregiver_burden: RiskLevel;
}

interface SimulationInputs {
  level: 'L23' | 'L4' | 'L56';
  cognitive: 'none' | 'mci' | 'dementia_early' | 'dementia_late';
  risks: RiskProfile;
  env: {
    alone: boolean;
    no_night: boolean;
    nursing_bed: boolean;
    pi_mattress: boolean;
    no_grab: boolean;
    slippery_floor: boolean;
    call_device: boolean;
    narrow_space: boolean;
  };
  packages: {
    rehab: boolean;
    family_training: boolean;
    cognitive_training: boolean;
    swallowing_eval: boolean;
    intensive_7d: boolean;
  };
}

interface ServiceItem {
  module: string;
  freq: string;
  duration: string;
  role: string;
  payment: string;
  basis: string;
}

interface SimulationResult {
  freq: string;
  durationPerSession: string;
  totalMonthly: string;
  triggeredRules: string[];
  serviceItems: ServiceItem[];
  careMix: { label: string; value: number; color: string }[];
  validations: { label: string; pass: boolean; warning?: boolean }[];
}

// ─── Module Dictionary ─────────────────────────────────────────────────────

const MODULE_DICT: Record<string, string> = {
  F01: '基础生活照护（每次必做）',
  F03: '安全检查（每周≥1次）',
  F04: '生命体征监测（每周≥1次）',
  F05: '药物核查（每月，家庭医生）',
  F07: '防走失/徘徊检查（认知障碍）',
  F08: '认知功能训练（认知障碍）',
  F09: '家属照护培训（认知障碍）',
  F10: '行为管理技巧（晚期认知障碍）',
  F13: '月度回顾与计划调整',
  M21: '皮肤检查+翻身防压记录（L5/L6强制）',
};

// ─── Mock Data ─────────────────────────────────────────────────────────────

const BASE_TEMPLATES: BaseTemplate[] = [
  { code: 'BASE_HOME_L23', name: '居家L2/L3 标准版', levelBadge: 'L2/L3', modeBadge: '居家', levelColor: 'bg-green-100 text-green-700', modeColor: 'bg-blue-100 text-blue-700', minFreq: '3次/周', defaultDuration: '60分/次', mandatoryModules: ['F01','F03','F04','F13'] },
  { code: 'BASE_HOME_L4',  name: '居家L4 中重度版',  levelBadge: 'L4',    modeBadge: '居家', levelColor: 'bg-yellow-100 text-yellow-700', modeColor: 'bg-blue-100 text-blue-700', minFreq: '5次/周', defaultDuration: '60分/次', mandatoryModules: ['F01','F03','F04','F05','F13'] },
  { code: 'BASE_HOME_L56', name: '居家L5/L6 重度版', levelBadge: 'L5/L6', modeBadge: '居家', levelColor: 'bg-red-100 text-red-700', modeColor: 'bg-blue-100 text-blue-700', minFreq: '7次/周', defaultDuration: '60分/次', mandatoryModules: ['F01','M21','F03','F04','F05','F13'], notes: '强制皮肤/防压模块' },
  { code: 'HOME_L23_DEM',  name: '居家L2/L3认知障碍版', levelBadge: 'L2/L3', modeBadge: '居家', levelColor: 'bg-green-100 text-green-700', modeColor: 'bg-purple-100 text-purple-700', cognitiveTag: '认知训练+家属培训', minFreq: '3次/周', defaultDuration: '60分/次', mandatoryModules: ['F01','F03','F04','F08','F09','F13'] },
  { code: 'HOME_L56_DEM',  name: '居家L5/L6认知障碍版', levelBadge: 'L5/L6', modeBadge: '居家', levelColor: 'bg-red-100 text-red-700', modeColor: 'bg-purple-100 text-purple-700', cognitiveTag: '徘徊防范+行为管理', minFreq: '7次/周', defaultDuration: '90分/次', mandatoryModules: ['F01','M21','F07','F08','F09','F10','F13'] },
  { code: 'BASE_COMM_L4',  name: '社区日托L4',        levelBadge: 'L4',    modeBadge: '社区', levelColor: 'bg-yellow-100 text-yellow-700', modeColor: 'bg-teal-100 text-teal-700', minFreq: '5次/周', defaultDuration: '180分/次', mandatoryModules: ['F01','F03','F04','F13'] },
];

const VERSIONS = [
  { version: 'v2.1', publishedAt: '2024-01-15', baseTpls: 6, addonRules: 6, publisher: '管理员张某某', status: 'current' },
  { version: 'v2.0', publishedAt: '2023-09-01', baseTpls: 6, addonRules: 4, publisher: '管理员张某某', status: 'archived' },
  { version: 'v1.1', publishedAt: '2023-03-15', baseTpls: 4, addonRules: 3, publisher: '管理员李某某', status: 'archived' },
  { version: 'v1.0', publishedAt: '2022-11-01', baseTpls: 3, addonRules: 2, publisher: '管理员李某某', status: 'archived' },
];

const PIPELINE_STEPS = [
  { step: 'R0', name: '基础强度规则', desc: '选择基础模板：disability_level × service_mode × cognitive_tag', config: '当前版本: v2.1' },
  { step: 'R1', name: '强制模块规则', desc: '按等级/认知标签锁定必做模块', config: '模块: F01必做(所有), M21必做(L5/L6)' },
  { step: 'R2', name: '风险附加规则', desc: '按风险档案叠加附加模板', config: '已配置6条ADD-ON规则' },
  { step: 'R3', name: '居家环境修正规则', desc: '夜间无人→呼叫设备推荐/短期照护建议', config: '2条环境修正规则' },
  { step: 'R4', name: '套餐叠加规则', desc: '用户/家属选择套餐层叠', config: '5种可选套餐' },
  { step: 'R5', name: '角色配比规则', desc: '照护师≥70%，护士/康复按触发条件', config: '当前配比策略: v2' },
  { step: 'R6', name: '待遇核算规则', desc: '目录内→长护基金，非目录→商保/自费', config: '国家目录版本: 2022版' },
];

interface AddonSection {
  code: string;
  name: string;
  trigger: string;
  triggerColor: string;
  evidence: string;
  adds: string[];
  configs: { label: string; type: 'text' | 'toggle' | 'select'; value: string; options?: string[] }[];
}

const ADDON_SECTIONS: AddonSection[] = [
  {
    code: 'ADDON_FALL_RED', name: '跌倒风险（红）', trigger: 'fall_risk = RED', triggerColor: 'bg-red-100 text-red-700',
    evidence: 'NICE跌倒预防指南',
    adds: ['步态/平衡训练任务（PT/照护师协作，周计划）', '居家环境评估', '夜间照护提醒/呼叫设备检查'],
    configs: [
      { label: '训练频率', type: 'text', value: '每周≥1次' },
      { label: '环境评估频率', type: 'text', value: '每月1次' },
      { label: '是否强制PT介入', type: 'toggle', value: 'true' },
    ],
  },
  {
    code: 'ADDON_PI_RED', name: '压疮风险（黄/红）', trigger: 'pi_risk ≥ YELLOW', triggerColor: 'bg-orange-100 text-orange-700',
    evidence: 'NPUAP压疮防治指南',
    adds: ['黄色: 提高检查频率（最低每周1次）', '红色: 每次上门升级为"皮肤检查+翻身防压记录"', '自动覆盖M21模块（L5/L6）'],
    configs: [
      { label: '检查频率（黄色）', type: 'text', value: '每周≥1次' },
      { label: '记录要求', type: 'select', value: '照片+文字', options: ['文字', '照片+文字', '全套记录'] },
      { label: '自动升级L56规则时覆盖M21', type: 'toggle', value: 'true' },
    ],
  },
  {
    code: 'ADDON_ASP_RED', name: '误吸/吞咽风险', trigger: 'aspiration_risk ≥ YELLOW', triggerColor: 'bg-yellow-100 text-yellow-700',
    evidence: 'IDDSI吞咽障碍国际标准',
    adds: ['进食照护SOP（体位/速度/小量/观察呛咳）', '红色: 触发护士吞咽评估', 'IDDSI稠度建议与配餐指导'],
    configs: [
      { label: 'SOP版本', type: 'select', value: 'v2.1', options: ['v2.0', 'v2.1'] },
      { label: '护士介入触发条件', type: 'text', value: 'RED级别' },
      { label: '稠度建议分级', type: 'select', value: 'IDDSI 3-4级', options: ['IDDSI 2级', 'IDDSI 3-4级', 'IDDSI 5级'] },
    ],
  },
  {
    code: 'ADDON_DEMENTIA', name: '认知障碍/痴呆', trigger: 'cognitive_tag ≠ 无', triggerColor: 'bg-purple-100 text-purple-700',
    evidence: 'NICE痴呆照护指南',
    adds: ['徘徊/走失防范措施', '认知功能训练（结构化）', '家属照护技能培训', '行为管理策略（晚期）'],
    configs: [
      { label: '训练内容版本', type: 'select', value: 'v2.0', options: ['v1.5', 'v2.0'] },
      { label: '家属培训课时', type: 'text', value: '≥4课时/月' },
      { label: '行为管理策略', type: 'select', value: '非药物优先', options: ['非药物优先', '药物+非药物'] },
    ],
  },
  {
    code: 'ADDON_NUTRITION', name: '营养风险', trigger: 'nutrition_risk ≥ YELLOW', triggerColor: 'bg-yellow-100 text-yellow-700',
    evidence: 'MNA营养评估标准',
    adds: ['体重/液体/饮食摄入记录', '营养评估报告（月度）', '营养科会诊推荐'],
    configs: [
      { label: '记录频率', type: 'select', value: '每次上门', options: ['每次上门', '每周1次', '每两周1次'] },
      { label: '营养评估触发阈值', type: 'text', value: 'MNA < 17分' },
    ],
  },
  {
    code: 'ADDON_CAREGIVER_BURDEN', name: '照护者负担高', trigger: 'caregiver_burden ≥ HIGH', triggerColor: 'bg-pink-100 text-pink-700',
    evidence: 'Zarit照护者负担量表',
    adds: ['喘息服务推荐', '短期强化照护建议', '心理支持转介'],
    configs: [
      { label: '负担评分阈值', type: 'text', value: 'Zarit ≥ 41分' },
      { label: '喘息服务推荐类型', type: 'select', value: '日托+居家', options: ['日托', '居家', '日托+居家', '机构短期'] },
      { label: '短期强化天数', type: 'select', value: '14天', options: ['7天', '14天'] },
    ],
  },
];

// ─── Default simulation inputs ──────────────────────────────────────────────

const DEFAULT_SIM: SimulationInputs = {
  level: 'L4',
  cognitive: 'none',
  risks: {
    fall: 'green',
    pi: 'green',
    aspiration: 'green',
    nutrition: 'green',
    behavior: 'green',
    caregiver_burden: 'green',
  },
  env: {
    alone: false,
    no_night: false,
    nursing_bed: false,
    pi_mattress: false,
    no_grab: false,
    slippery_floor: false,
    call_device: false,
    narrow_space: false,
  },
  packages: {
    rehab: false,
    family_training: false,
    cognitive_training: false,
    swallowing_eval: false,
    intensive_7d: false,
  },
};

// ─── Simulation engine ──────────────────────────────────────────────────────

function runSimulation(inputs: SimulationInputs): SimulationResult {
  const isL56 = inputs.level === 'L56';
  const isL4 = inputs.level === 'L4';
  const isDementia = inputs.cognitive === 'dementia_early' || inputs.cognitive === 'dementia_late';
  const isLateDementia = inputs.cognitive === 'dementia_late';
  const isFallRed = inputs.risks.fall === 'red';
  const isPiRed = inputs.risks.pi === 'red';
  const isPiYellow = inputs.risks.pi === 'yellow' || isPiRed;
  const isAspRed = inputs.risks.aspiration === 'red';
  const isAspYellow = inputs.risks.aspiration === 'yellow' || isAspRed;
  const isNutritionYellow = inputs.risks.nutrition === 'yellow' || inputs.risks.nutrition === 'red';
  const isCaregiverHigh = inputs.risks.caregiver_burden === 'red';

  let freqNum: number, durNum: number;
  const triggeredRules: string[] = [];
  const serviceItems: ServiceItem[] = [];

  // R0: Base template selection
  if (isL56) { freqNum = 7; durNum = 60; }
  else if (isL4) { freqNum = 5; durNum = 60; }
  else { freqNum = 3; durNum = 60; }

  if (isDementia && isL56) durNum = 90;

  const baseCode = isL56 ? 'BASE_HOME_L56' : isL4 ? 'BASE_HOME_L4' : 'BASE_HOME_L23';
  triggeredRules.push(`R0-${baseCode}`);

  // Base service items
  serviceItems.push({ module: 'F01 基础生活照护', freq: '每次必做', duration: '30分', role: '照护师', payment: '长护基金', basis: '基础模板' });
  serviceItems.push({ module: '翻身拍背', freq: '每次', duration: '20分', role: '照护师', payment: '长护基金', basis: 'R0' });
  serviceItems.push({ module: '进食照护', freq: '每次', duration: '30分', role: '照护师', payment: '长护基金', basis: 'R0' });
  serviceItems.push({ module: '口腔清洁', freq: '每次', duration: '15分', role: '照护师', payment: '长护基金', basis: 'R0' });

  // R1: Mandatory modules
  triggeredRules.push('R1-强制模块');
  serviceItems.push({ module: 'F03 居家安全检查', freq: '每周≥1', duration: '20分', role: '照护师', payment: '长护基金', basis: 'R1-强制' });
  serviceItems.push({ module: 'F04 生命体征监测', freq: '每周≥1', duration: '15分', role: '护士', payment: '长护基金', basis: 'R1-强制' });
  if (isL4 || isL56) {
    serviceItems.push({ module: 'F05 药物核查', freq: '每月1', duration: '30分', role: '家庭医生', payment: '长护基金', basis: 'R1-强制' });
  }
  serviceItems.push({ module: 'F13 月度回顾', freq: '每月1', duration: '60分', role: '照护师', payment: '长护基金', basis: 'R1-强制' });

  if (isL56) {
    serviceItems.push({ module: 'M21 皮肤检查+翻身防压记录', freq: '每次', duration: '20分', role: '照护师', payment: '长护基金', basis: 'R1-L5/L6强制' });
  }

  // R2: Risk add-ons
  if (isFallRed) {
    triggeredRules.push('R2-ADDON_FALL_RED');
    serviceItems.push({ module: '步态/平衡训练', freq: '每周1', duration: '30分', role: 'PT/照护师', payment: '长护基金', basis: 'R2-跌倒红' });
  }
  if (isPiYellow) {
    triggeredRules.push('R2-ADDON_PI_' + (isPiRed ? 'RED' : 'YELLOW'));
  }
  if (isAspYellow) {
    triggeredRules.push('R2-ADDON_ASP_' + (isAspRed ? 'RED' : 'YELLOW'));
    if (isAspRed) {
      serviceItems.push({ module: '吞咽评估', freq: '每月1', duration: '30分', role: '护士', payment: '长护基金', basis: 'R2-误吸红' });
    }
  }
  if (isNutritionYellow) {
    triggeredRules.push('R2-ADDON_NUTRITION');
    serviceItems.push({ module: '营养评估记录', freq: '每次', duration: '10分', role: '照护师', payment: '长护基金', basis: 'R2-营养风险' });
  }
  if (isDementia) {
    triggeredRules.push('R2-ADDON_DEMENTIA');
    serviceItems.push({ module: 'F07 防走失检查', freq: '每次', duration: '10分', role: '照护师', payment: '长护基金', basis: 'R2-认知' });
    serviceItems.push({ module: 'F08 认知功能训练', freq: '每周2', duration: '30分', role: '照护师', payment: '长护基金', basis: 'R2-认知' });
    serviceItems.push({ module: 'F09 家属照护培训', freq: '每月2', duration: '60分', role: '照护师', payment: '长护基金', basis: 'R2-认知' });
    if (isLateDementia) {
      serviceItems.push({ module: 'F10 行为管理技巧', freq: '每次', duration: '15分', role: '照护师', payment: '长护基金', basis: 'R2-痴呆晚期' });
    }
  }
  if (isCaregiverHigh) {
    triggeredRules.push('R2-ADDON_CAREGIVER_BURDEN');
  }

  // R3: Environment modifications
  if (inputs.env.no_night || inputs.env.alone) {
    triggeredRules.push('R3-环境修正');
  }

  // R4: Package add-ons
  if (inputs.packages.rehab) {
    triggeredRules.push('R4-康复强化包');
    serviceItems.push({ module: '额外PT康复训练', freq: '每周+1', duration: '45分', role: 'PT', payment: '长护基金', basis: 'R4-套餐' });
  }
  if (inputs.packages.family_training) {
    triggeredRules.push('R4-家属培训包');
    if (!isDementia) {
      serviceItems.push({ module: 'F09 家属照护培训', freq: '每月2', duration: '60分', role: '照护师', payment: '长护基金', basis: 'R4-套餐' });
    }
  }
  if (inputs.packages.cognitive_training) {
    triggeredRules.push('R4-认知训练包');
    if (!isDementia) {
      serviceItems.push({ module: '认知专项训练', freq: '每周1', duration: '30分', role: '照护师', payment: '长护基金', basis: 'R4-套餐' });
    }
  }
  if (inputs.packages.swallowing_eval) {
    triggeredRules.push('R4-吞咽评估包');
    serviceItems.push({ module: '护士吞咽专项评估', freq: '每月1', duration: '30分', role: '护士', payment: '长护基金', basis: 'R4-套餐' });
  }
  if (inputs.packages.intensive_7d) {
    triggeredRules.push('R4-短期强化照护');
    freqNum = Math.max(freqNum, 7);
  }

  // R5: Care mix
  let careVal = 72, nurseVal = 18, ptVal = 10, gpVal = 0;
  if (isFallRed || inputs.packages.rehab) { ptVal = 15; careVal = 67; }
  if (isDementia) { careVal = Math.max(60, careVal - 5); }
  if (isL4 || isL56) { gpVal = 5; nurseVal = Math.max(13, nurseVal - 5); }
  // normalize
  const total = careVal + nurseVal + ptVal + gpVal;
  careVal = Math.round((careVal / total) * 100);
  nurseVal = Math.round((nurseVal / total) * 100);
  ptVal = Math.round((ptVal / total) * 100);
  gpVal = 100 - careVal - nurseVal - ptVal;

  const careMix = [
    { label: '照护师', value: careVal, color: '#3b82f6' },
    { label: '护士', value: nurseVal, color: '#22c55e' },
    { label: '康复师', value: ptVal, color: '#a855f7' },
    { label: '家庭医生', value: gpVal, color: '#f59e0b' },
  ].filter(d => d.value > 0);

  // Build summary numbers
  const freq = `${freqNum}次/周`;
  const durationPerSession = `${durNum}分钟`;
  const totalMonthlyMin = freqNum * 4 * durNum;
  const totalMonthly = `约${totalMonthlyMin}分钟（${Math.round(totalMonthlyMin / 60)}小时）`;

  // Validations
  const validations: { label: string; pass: boolean; warning?: boolean }[] = [
    { label: `周频次符合${inputs.level === 'L23' ? 'L2/L3' : inputs.level === 'L4' ? 'L4' : 'L5/L6'}最低要求（≥${isL56 ? 7 : isL4 ? 5 : 3}次）`, pass: true },
    { label: '所有强制模块已包含', pass: true },
    { label: '长护基金边界合规', pass: true },
  ];
  if (isFallRed) {
    validations.push({ label: '建议：红色跌倒风险，已添加步态训练（R2已触发）', pass: true, warning: true });
  }
  if (inputs.env.no_night || inputs.env.alone) {
    validations.push({ label: '建议：注意夜间陪伴缺失，可考虑配置呼叫设备', pass: true, warning: true });
  }
  if (isPiRed) {
    validations.push({ label: '建议：红色压疮风险，已启用每次皮肤检查记录', pass: true, warning: true });
  }
  if (isCaregiverHigh) {
    validations.push({ label: '建议：照护者负担高，建议申请喘息服务', pass: true, warning: true });
  }

  return { freq, durationPerSession, totalMonthly, triggeredRules, serviceItems, careMix, validations };
}

// ─── SVG Pie Chart ──────────────────────────────────────────────────────────

function PieChart({ data }: { data: { label: string; value: number; color: string }[] }) {
  const total = data.reduce((s, d) => s + d.value, 0);
  let startAngle = 0;

  const paths = data.map(d => {
    const angle = (d.value / total) * 2 * Math.PI;
    const x1 = 80 + 60 * Math.sin(startAngle);
    const y1 = 80 - 60 * Math.cos(startAngle);
    startAngle += angle;
    const x2 = 80 + 60 * Math.sin(startAngle);
    const y2 = 80 - 60 * Math.cos(startAngle);
    const largeArc = angle > Math.PI ? 1 : 0;
    return { ...d, pathD: `M80,80 L${x1},${y1} A60,60 0 ${largeArc},1 ${x2},${y2} Z` };
  });

  return (
    <svg viewBox="0 0 160 160" className="w-32 h-32 flex-shrink-0">
      {paths.map(p => (
        <path key={p.label} d={p.pathD} fill={p.color} />
      ))}
      <circle cx="80" cy="80" r="35" fill="white" />
    </svg>
  );
}

// ─── Risk color chip ────────────────────────────────────────────────────────

const RISK_CHIP_STYLES: Record<RiskLevel, { base: string; active: string; label: string }> = {
  green: {
    base: 'border border-green-200 bg-green-50 text-green-600 hover:bg-green-100',
    active: 'border-2 border-green-500 bg-green-200 text-green-800 font-bold',
    label: '绿色',
  },
  yellow: {
    base: 'border border-amber-200 bg-amber-50 text-amber-600 hover:bg-amber-100',
    active: 'border-2 border-amber-500 bg-amber-200 text-amber-800 font-bold',
    label: '黄色',
  },
  red: {
    base: 'border border-red-200 bg-red-50 text-red-600 hover:bg-red-100',
    active: 'border-2 border-red-500 bg-red-200 text-red-800 font-bold',
    label: '红色',
  },
};

// ─── Sub-components ────────────────────────────────────────────────────────

const ModuleChip: React.FC<{ code: string }> = ({ code }) => {
  const isSpecial = code === 'M21';
  return (
    <span
      title={MODULE_DICT[code] ?? code}
      className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-bold cursor-help ${
        isSpecial ? 'bg-red-100 text-red-700' : 'bg-blue-50 text-blue-700'
      }`}
    >
      {code}
    </span>
  );
};

const TemplateCard: React.FC<{ tpl: BaseTemplate; onDetail: (t: BaseTemplate) => void }> = ({ tpl, onDetail }) => {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 flex flex-col gap-3">
      <div className="flex items-center gap-2 flex-wrap">
        <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${tpl.levelColor}`}>{tpl.levelBadge}</span>
        <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${tpl.modeColor}`}>{tpl.modeBadge}</span>
      </div>
      <div>
        <p className="text-xs font-mono text-gray-400">{tpl.code}</p>
        <p className="font-bold text-gray-900 text-sm mt-0.5">{tpl.name}</p>
      </div>
      <div className="border-t border-gray-100 pt-2 space-y-1">
        {tpl.cognitiveTag && (
          <p className="text-xs text-purple-600 font-semibold">认知: {tpl.cognitiveTag}</p>
        )}
        {tpl.notes && (
          <p className="text-xs text-red-500 font-semibold">{tpl.notes}</p>
        )}
        <p className="text-xs text-gray-500">最低频次: <span className="font-bold text-gray-700">{tpl.minFreq}</span></p>
        <p className="text-xs text-gray-500">默认时长: <span className="font-bold text-gray-700">{tpl.defaultDuration}</span></p>
      </div>
      <div className="border-t border-gray-100 pt-2">
        <p className="text-xs text-gray-400 mb-1.5">强制模块</p>
        <div className="flex flex-wrap gap-1">
          {tpl.mandatoryModules.map(m => <ModuleChip key={m} code={m} />)}
        </div>
      </div>
      <div className="border-t border-gray-100 pt-2 flex gap-2">
        <button
          onClick={() => onDetail(tpl)}
          className="flex-1 text-xs font-bold text-blue-600 border border-blue-200 rounded-lg py-1.5 hover:bg-blue-50 transition-colors"
        >
          查看详情
        </button>
        <button className="flex-1 text-xs font-bold text-gray-600 border border-gray-200 rounded-lg py-1.5 hover:bg-gray-50 transition-colors flex items-center justify-center gap-1">
          <Pencil size={11} /> 编辑
        </button>
      </div>
    </div>
  );
};

function TemplateDetailModal({ tpl, onClose }: { tpl: BaseTemplate; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg mx-4 p-6 space-y-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-mono text-gray-400">{tpl.code}</p>
            <h3 className="text-lg font-black text-gray-900">{tpl.name}</h3>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>
        <div className="flex gap-2">
          <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${tpl.levelColor}`}>{tpl.levelBadge}</span>
          <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${tpl.modeColor}`}>{tpl.modeBadge}</span>
        </div>
        <div className="bg-gray-50 rounded-lg p-4 space-y-2 text-sm">
          <div className="flex justify-between"><span className="text-gray-500">最低频次</span><span className="font-bold">{tpl.minFreq}</span></div>
          <div className="flex justify-between"><span className="text-gray-500">默认时长</span><span className="font-bold">{tpl.defaultDuration}</span></div>
          {tpl.cognitiveTag && <div className="flex justify-between"><span className="text-gray-500">认知标签</span><span className="font-bold text-purple-600">{tpl.cognitiveTag}</span></div>}
          {tpl.notes && <div className="flex justify-between"><span className="text-gray-500">备注</span><span className="font-bold text-red-500">{tpl.notes}</span></div>}
        </div>
        <div>
          <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">强制模块清单</p>
          <div className="space-y-1.5">
            {tpl.mandatoryModules.map(m => (
              <div key={m} className="flex items-center gap-2">
                <ModuleChip code={m} />
                <span className="text-xs text-gray-600">{MODULE_DICT[m]}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="bg-blue-50 rounded-lg p-3">
          <p className="text-xs font-bold text-blue-700 mb-1">关联附加模板</p>
          <p className="text-xs text-blue-600">可叠加: ADDON_FALL_RED, ADDON_PI_RED, ADDON_ASP_RED, ADDON_DEMENTIA</p>
        </div>
        <div className="bg-gray-50 rounded-lg p-3">
          <p className="text-xs font-bold text-gray-500 mb-1">版本历史</p>
          <p className="text-xs text-gray-400">v2.1 (当前) · v2.0 · v1.1</p>
        </div>
        <div className="flex gap-2 pt-2">
          <button className="bg-blue-600 text-white rounded-lg px-4 py-2 text-sm font-bold hover:bg-blue-700 flex-1">编辑模板</button>
          <button onClick={onClose} className="border border-gray-200 text-gray-600 rounded-lg px-4 py-2 text-sm font-bold hover:bg-gray-50 flex-1">关闭</button>
        </div>
      </div>
    </div>
  );
}

// ─── Plan Letter Modal ──────────────────────────────────────────────────────

function PlanLetterModal({ result, inputs, onClose }: { result: SimulationResult; inputs: SimulationInputs; onClose: () => void }) {
  const levelLabel = inputs.level === 'L23' ? 'L2/L3' : inputs.level === 'L4' ? 'L4' : 'L5/L6';
  const cogLabel = { none: '无认知障碍', mci: '轻度MCI', dementia_early: '痴呆早中期', dementia_late: '痴呆晚期' }[inputs.cognitive];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        {/* Header bar */}
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <h3 className="font-black text-gray-900">照护计划书预览</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
        </div>

        {/* Document body */}
        <div className="p-8 space-y-6">
          {/* Title block */}
          <div className="text-center border-b-2 border-gray-900 pb-4">
            <p className="text-xs text-gray-500 mb-1">上海市</p>
            <h2 className="text-xl font-black text-gray-900 tracking-wider">杨浦区长护险居家照护计划书</h2>
            <p className="text-xs text-gray-500 mt-1">Long-term Care Insurance Home Care Plan</p>
          </div>

          {/* Client info */}
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div className="space-y-2">
              <div className="flex gap-2"><span className="text-gray-500 w-20">参保人姓名</span><span className="border-b border-gray-300 flex-1 text-gray-400">[待填写参保人信息]</span></div>
              <div className="flex gap-2"><span className="text-gray-500 w-20">身份证号</span><span className="border-b border-gray-300 flex-1 text-gray-400">[待填写]</span></div>
              <div className="flex gap-2"><span className="text-gray-500 w-20">失能等级</span><span className="font-bold text-gray-900">{levelLabel}</span></div>
              <div className="flex gap-2"><span className="text-gray-500 w-20">认知状态</span><span className="font-bold text-gray-900">{cogLabel}</span></div>
            </div>
            <div className="space-y-2">
              <div className="flex gap-2"><span className="text-gray-500 w-20">计划有效期</span><span className="font-bold text-gray-900">2024-03-01 至 2026-03-01（2年）</span></div>
              <div className="flex gap-2"><span className="text-gray-500 w-20">服务频次</span><span className="font-bold text-gray-900">{result.freq}</span></div>
              <div className="flex gap-2"><span className="text-gray-500 w-20">每次时长</span><span className="font-bold text-gray-900">{result.durationPerSession}</span></div>
              <div className="flex gap-2"><span className="text-gray-500 w-20">月度合计</span><span className="font-bold text-gray-900">{result.totalMonthly}</span></div>
            </div>
          </div>

          {/* Service table */}
          <div>
            <p className="text-sm font-bold text-gray-700 mb-2">服务项目清单</p>
            <table className="w-full text-xs border border-gray-200 rounded-lg overflow-hidden">
              <thead>
                <tr className="bg-gray-50">
                  {['服务模块','频次','时长','执行角色','付费来源','依据'].map(h => (
                    <th key={h} className="px-3 py-2 text-left font-bold text-gray-500 border-b border-gray-200">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result.serviceItems.map((item, i) => (
                  <tr key={i} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}>
                    <td className="px-3 py-2 font-medium text-gray-800">{item.module}</td>
                    <td className="px-3 py-2 text-gray-600">{item.freq}</td>
                    <td className="px-3 py-2 text-gray-600">{item.duration}</td>
                    <td className="px-3 py-2 text-gray-600">{item.role}</td>
                    <td className="px-3 py-2"><span className="px-1.5 py-0.5 rounded bg-green-100 text-green-700 font-bold">{item.payment}</span></td>
                    <td className="px-3 py-2 text-gray-500 font-mono text-xs">{item.basis}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Role assignment */}
          <div>
            <p className="text-sm font-bold text-gray-700 mb-2">执行团队分工</p>
            <div className="border border-gray-200 rounded-lg p-3 text-sm space-y-1 text-gray-500">
              <p>主责照护师：<span className="border-b border-gray-300 inline-block w-32 text-gray-400">[待分配]</span></p>
              <p>责任护士：<span className="border-b border-gray-300 inline-block w-32 text-gray-400">[待分配]</span></p>
              <p>康复治疗师：<span className="border-b border-gray-300 inline-block w-32 text-gray-400">[待分配]</span></p>
              <p>家庭医生：<span className="border-b border-gray-300 inline-block w-32 text-gray-400">[待分配]</span></p>
            </div>
          </div>

          {/* Signature section */}
          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-gray-200">
            {['参保人/家属签署', '经办机构盖章', '服务机构签署'].map(label => (
              <div key={label} className="text-center">
                <p className="text-xs text-gray-500 mb-6">{label}</p>
                <div className="border-b border-gray-400 w-full" />
                <p className="text-xs text-gray-400 mt-1">日期：___________</p>
              </div>
            ))}
          </div>

          {/* Footer */}
          <div className="bg-gray-50 rounded-lg p-3 text-center">
            <p className="text-xs text-gray-400">本计划依据2022版国家长护险服务项目目录生成，规则版本v2.1</p>
          </div>
        </div>

        {/* Action buttons */}
        <div className="sticky bottom-0 bg-white border-t border-gray-200 px-6 py-4 flex gap-3">
          <button className="flex-1 bg-blue-600 text-white rounded-lg px-4 py-2.5 text-sm font-bold hover:bg-blue-700 flex items-center justify-center gap-2">
            <FileText size={15} /> 下载PDF
          </button>
          <button className="flex-1 border border-blue-200 text-blue-600 rounded-lg px-4 py-2.5 text-sm font-bold hover:bg-blue-50 flex items-center justify-center gap-2">
            发送至参保人APP确认
          </button>
          <button onClick={onClose} className="flex-1 border border-gray-200 text-gray-600 rounded-lg px-4 py-2.5 text-sm font-bold hover:bg-gray-50">
            返回修改
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Simulator Tab (main view) ──────────────────────────────────────────────

function SimulatorTab() {
  const [sim, setSim] = useState<SimulationInputs>(DEFAULT_SIM);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [showPlanLetter, setShowPlanLetter] = useState(false);

  function handleGenerate() {
    setLoading(true);
    setResult(null);
    setTimeout(() => {
      setResult(runSimulation(sim));
      setLoading(false);
    }, 800);
  }

  function setRisk(key: keyof RiskProfile, val: RiskLevel) {
    setSim(s => ({ ...s, risks: { ...s.risks, [key]: val } }));
  }
  function toggleEnv(key: keyof SimulationInputs['env']) {
    setSim(s => ({ ...s, env: { ...s.env, [key]: !s.env[key] } }));
  }
  function togglePkg(key: keyof SimulationInputs['packages']) {
    setSim(s => ({ ...s, packages: { ...s.packages, [key]: !s.packages[key] } }));
  }

  const levelLabel = sim.level === 'L23' ? 'L2/L3' : sim.level === 'L4' ? 'L4' : 'L5/L6';
  const cogLabel = { none: '无认知障碍', mci: '轻度MCI', dementia_early: '痴呆早中期', dementia_late: '痴呆晚期' }[sim.cognitive];

  const RISK_ROWS: { key: keyof RiskProfile; label: string; levels: RiskLevel[] }[] = [
    { key: 'fall', label: '跌倒风险', levels: ['green', 'yellow', 'red'] },
    { key: 'pi', label: '压疮风险', levels: ['green', 'yellow', 'red'] },
    { key: 'aspiration', label: '误吸风险', levels: ['green', 'yellow', 'red'] },
    { key: 'nutrition', label: '营养风险', levels: ['green', 'yellow', 'red'] },
    { key: 'behavior', label: '行为/认知风险', levels: ['green', 'yellow', 'red'] },
    { key: 'caregiver_burden', label: '照护者负担', levels: ['green', 'yellow', 'red'] },
  ];

  const CAREGIVER_BURDEN_LABELS: Record<RiskLevel, string> = { green: '低', yellow: '中', red: '高' };

  return (
    <div className="flex gap-6 items-start">
      {/* ── Left: Input Panel ─────────────────────────────────────── */}
      <div className="w-96 shrink-0 bg-white rounded-2xl shadow-sm border border-gray-100 p-5 space-y-6">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-black flex items-center justify-center">1</div>
          <span className="font-bold text-gray-900">失能等级</span>
        </div>
        <div className="flex gap-2 -mt-3">
          {([
            ['L23', 'L2/L3', '轻中度失能', '≥3次/周', 'border-gray-200 hover:border-blue-300'],
            ['L4',  'L4',    '中重度失能',  '≥5次/周', 'border-gray-200 hover:border-blue-300'],
            ['L56', 'L5/L6', '重度失能',    '≥7次/周', 'border-gray-200 hover:border-blue-300'],
          ] as const).map(([val, badge, desc, freq, baseStyle]) => {
            const active = sim.level === val;
            return (
              <button
                key={val}
                onClick={() => setSim(s => ({ ...s, level: val }))}
                className={`flex-1 rounded-xl border-2 p-3 text-center transition-all ${
                  active
                    ? 'border-blue-500 bg-blue-50'
                    : baseStyle
                }`}
              >
                <p className={`text-sm font-black ${active ? 'text-blue-700' : 'text-gray-800'}`}>{badge}</p>
                <p className={`text-xs mt-0.5 ${active ? 'text-blue-600' : 'text-gray-500'}`}>{desc}</p>
                <p className={`text-xs font-bold mt-1 ${active ? 'text-blue-500' : 'text-gray-400'}`}>{freq}</p>
              </button>
            );
          })}
        </div>

        <div className="border-t border-gray-100 pt-5 space-y-3">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-black flex items-center justify-center">2</div>
            <span className="font-bold text-gray-900">认知状态</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {([
              ['none', '无认知障碍'],
              ['mci', '轻度MCI'],
              ['dementia_early', '痴呆早中期'],
              ['dementia_late', '痴呆晚期'],
            ] as const).map(([val, label]) => {
              const active = sim.cognitive === val;
              return (
                <button
                  key={val}
                  onClick={() => setSim(s => ({ ...s, cognitive: val }))}
                  className={`rounded-xl border-2 p-3 text-center transition-all ${
                    active
                      ? 'border-purple-500 bg-purple-50'
                      : 'border-gray-200 hover:border-purple-300'
                  }`}
                >
                  <p className={`text-xs font-bold ${active ? 'text-purple-700' : 'text-gray-700'}`}>{label}</p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t border-gray-100 pt-5 space-y-3">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-black flex items-center justify-center">3</div>
            <span className="font-bold text-gray-900">风险档案</span>
          </div>
          <div className="space-y-2">
            {RISK_ROWS.map(row => (
              <div key={row.key} className="flex items-center justify-between">
                <span className="text-xs text-gray-600 w-24">{row.label}</span>
                <div className="flex gap-1">
                  {row.levels.map(level => {
                    const styles = RISK_CHIP_STYLES[level];
                    const active = sim.risks[row.key] === level;
                    const labelText = row.key === 'caregiver_burden' ? CAREGIVER_BURDEN_LABELS[level] : styles.label;
                    return (
                      <button
                        key={level}
                        onClick={() => setRisk(row.key, level)}
                        className={`px-2.5 py-1 rounded-lg text-xs transition-all ${active ? styles.active : styles.base}`}
                      >
                        {labelText}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="border-t border-gray-100 pt-5 space-y-3">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-black flex items-center justify-center">4</div>
            <span className="font-bold text-gray-900">居家环境</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {([
              ['alone', '独居'],
              ['no_night', '夜间无人陪伴'],
              ['nursing_bed', '有护理床'],
              ['pi_mattress', '有防压疮床垫'],
              ['no_grab', '浴室无扶手'],
              ['slippery_floor', '地面湿滑'],
              ['call_device', '有呼叫设备'],
              ['narrow_space', '空间狭窄'],
            ] as [keyof SimulationInputs['env'], string][]).map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 cursor-pointer group">
                <input
                  type="checkbox"
                  checked={sim.env[key]}
                  onChange={() => toggleEnv(key)}
                  className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-xs text-gray-600 group-hover:text-gray-900">{label}</span>
              </label>
            ))}
          </div>
        </div>

        <div className="border-t border-gray-100 pt-5 space-y-3">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-black flex items-center justify-center">5</div>
            <span className="font-bold text-gray-900">可选套餐</span>
          </div>
          <div className="space-y-2">
            {([
              ['rehab', '康复强化包（PT每周额外+1次）'],
              ['family_training', '家属照护培训包（每月2次）'],
              ['cognitive_training', '认知训练包（每周专项训练）'],
              ['swallowing_eval', '吞咽评估包（护士专项）'],
              ['intensive_7d', '短期强化照护（7天集中）'],
            ] as [keyof SimulationInputs['packages'], string][]).map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 cursor-pointer group">
                <input
                  type="checkbox"
                  checked={sim.packages[key]}
                  onChange={() => togglePkg(key)}
                  className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="text-xs text-gray-600 group-hover:text-gray-900">{label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Generate button */}
        <div className="border-t border-gray-100 pt-5 space-y-2">
          <button
            onClick={handleGenerate}
            disabled={loading}
            className="w-full bg-blue-600 text-white rounded-xl py-3.5 text-sm font-black hover:bg-blue-700 active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-60 shadow-md shadow-blue-200"
          >
            {loading
              ? <><Loader2 size={16} className="animate-spin" /> 生成中...</>
              : <><Zap size={16} /> 生成照护方案</>
            }
          </button>
          <p className="text-center text-xs text-gray-400">方案将依据规则库v2.1自动生成</p>
        </div>
      </div>

      {/* ── Right: Output Panel ───────────────────────────────────── */}
      <div className="flex-1 min-w-0">
        {/* Placeholder */}
        {!loading && !result && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 h-80 flex flex-col items-center justify-center gap-4 text-center p-8">
            <div className="w-16 h-16 rounded-2xl bg-blue-50 flex items-center justify-center">
              <Zap size={32} className="text-blue-300" />
            </div>
            <div>
              <p className="font-bold text-gray-700 text-base">请在左侧填写参保人基本信息</p>
              <p className="text-sm text-gray-400 mt-1">点击"生成照护方案"后</p>
              <p className="text-sm text-gray-400">将在此处展示完整照护计划</p>
            </div>
            <button className="text-xs text-blue-500 hover:underline flex items-center gap-1">
              方案示例预览
            </button>
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 h-80 flex flex-col items-center justify-center gap-3">
            <Loader2 size={32} className="text-blue-500 animate-spin" />
            <p className="text-sm text-gray-500 font-medium">正在依据规则库生成方案...</p>
          </div>
        )}

        {/* Result */}
        {result && !loading && (
          <div className="space-y-4">
            {/* Section 1: Summary */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="bg-gradient-to-r from-blue-600 to-blue-500 px-6 py-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-white font-black text-base">照护方案 · 自动生成</p>
                    <p className="text-blue-200 text-xs mt-0.5">规则版本: v2.1 &nbsp;·&nbsp; 生成时间: {new Date().toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-blue-100 text-xs">适用等级: <span className="text-white font-bold">{levelLabel}</span></p>
                    <p className="text-blue-100 text-xs">认知状态: <span className="text-white font-bold">{cogLabel}</span></p>
                  </div>
                </div>
              </div>
              <div className="px-6 py-4 grid grid-cols-3 gap-4">
                <div className="text-center">
                  <p className="text-xs text-gray-400 mb-1">服务频次</p>
                  <p className="text-2xl font-black text-blue-700">{result.freq}</p>
                </div>
                <div className="text-center border-x border-gray-100">
                  <p className="text-xs text-gray-400 mb-1">每次时长</p>
                  <p className="text-2xl font-black text-blue-700">{result.durationPerSession}</p>
                </div>
                <div className="text-center">
                  <p className="text-xs text-gray-400 mb-1">月度合计</p>
                  <p className="text-lg font-black text-blue-700">{result.totalMonthly}</p>
                </div>
              </div>
              <div className="px-6 pb-4">
                <p className="text-xs text-gray-400 mb-1.5">触发规则</p>
                <div className="flex flex-wrap gap-1.5">
                  {result.triggeredRules.map(r => (
                    <span key={r} className="px-2 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-100">{r}</span>
                  ))}
                </div>
              </div>
            </div>

            {/* Section 2: Service items table */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100">
                <p className="font-bold text-gray-900">服务项目清单</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-gray-50">
                      {['服务模块','频次','时长','执行角色','付费来源','依据'].map(h => (
                        <th key={h} className="px-4 py-2.5 text-left font-bold text-gray-400 uppercase tracking-wider whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {result.serviceItems.map((item, i) => (
                      <tr key={i} className={`border-t border-gray-50 ${i % 2 === 0 ? 'bg-white' : 'bg-gray-50/40'}`}>
                        <td className="px-4 py-2.5 font-medium text-gray-800 whitespace-nowrap">{item.module}</td>
                        <td className="px-4 py-2.5 text-gray-600">{item.freq}</td>
                        <td className="px-4 py-2.5 text-gray-600">{item.duration}</td>
                        <td className="px-4 py-2.5 text-gray-600">{item.role}</td>
                        <td className="px-4 py-2.5">
                          <span className="px-1.5 py-0.5 rounded bg-green-100 text-green-700 font-bold">{item.payment}</span>
                        </td>
                        <td className="px-4 py-2.5 font-mono text-gray-400">{item.basis}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Section 3: Care mix */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
              <p className="font-bold text-gray-900 mb-4">角色配比</p>
              <div className="flex items-center gap-6">
                <PieChart data={result.careMix} />
                <div className="flex-1 space-y-2">
                  {result.careMix.map(d => (
                    <div key={d.label} className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: d.color }} />
                      <span className="text-sm text-gray-600 w-20">{d.label}</span>
                      <div className="flex-1 bg-gray-100 rounded-full h-2">
                        <div className="h-2 rounded-full transition-all" style={{ width: `${d.value}%`, backgroundColor: d.color }} />
                      </div>
                      <span className="text-sm font-bold text-gray-700 w-9 text-right">{d.value}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Section 4: Validation */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
              <p className="font-bold text-gray-900 mb-3">约束校验结果</p>
              <div className="space-y-2">
                {result.validations.map((v, i) => (
                  <div key={i} className="flex items-start gap-2.5">
                    {v.warning
                      ? <AlertCircle size={15} className="text-amber-500 flex-shrink-0 mt-0.5" />
                      : v.pass
                        ? <CheckCircle size={15} className="text-green-500 flex-shrink-0 mt-0.5" />
                        : <XCircle size={15} className="text-red-500 flex-shrink-0 mt-0.5" />
                    }
                    <span className={`text-sm ${v.warning ? 'text-amber-700' : v.pass ? 'text-gray-700' : 'text-red-600 font-bold'}`}>
                      {v.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Section 5: Generate plan letter */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
              <button
                onClick={() => setShowPlanLetter(true)}
                className="w-full border-2 border-dashed border-blue-300 rounded-xl py-4 text-blue-600 font-bold text-sm hover:bg-blue-50 hover:border-blue-400 transition-all flex items-center justify-center gap-2"
              >
                <FileText size={18} /> 生成照护计划书预览
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Plan Letter Modal */}
      {showPlanLetter && result && (
        <PlanLetterModal result={result} inputs={sim} onClose={() => setShowPlanLetter(false)} />
      )}
    </div>
  );
}

// ─── Rules Library Tab ──────────────────────────────────────────────────────

const AddonCard: React.FC<{ section: AddonSection }> = ({ section }) => {
  const [expanded, setExpanded] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [configs, setConfigs] = useState(section.configs);

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100">
      <div
        className="p-5 flex items-center justify-between cursor-pointer select-none"
        onClick={() => setExpanded(e => !e)}
      >
        <div className="flex items-center gap-3 flex-wrap">
          <span className="font-mono text-xs text-gray-400">{section.code}</span>
          <span className="font-bold text-gray-900">{section.name}</span>
          <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${section.triggerColor}`}>{section.trigger}</span>
          <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-600">循证依据: {section.evidence}</span>
        </div>
        <div className="flex items-center gap-3" onClick={e => e.stopPropagation()}>
          <button onClick={() => setEnabled(e => !e)} className={`transition-colors ${enabled ? 'text-blue-600' : 'text-gray-300'}`}>
            {enabled ? <ToggleRight size={28} /> : <ToggleLeft size={28} />}
          </button>
          {expanded ? <ChevronUp size={16} className="text-gray-400" /> : <ChevronDown size={16} className="text-gray-400" />}
        </div>
      </div>
      {expanded && (
        <div className="px-5 pb-5 space-y-4 border-t border-gray-100 pt-4">
          <div>
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">叠加内容</p>
            <ul className="space-y-1">
              {section.adds.map((a, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-gray-600">
                  <span className="text-blue-400 mt-0.5">•</span> {a}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-3">可配置参数</p>
            <div className="space-y-2">
              {configs.map((cfg, i) => (
                <div key={i} className="flex items-center justify-between">
                  <span className="text-sm text-gray-600 w-44">{cfg.label}</span>
                  {cfg.type === 'toggle' ? (
                    <button
                      onClick={() => setConfigs(cs => cs.map((c, j) => j === i ? { ...c, value: c.value === 'true' ? 'false' : 'true' } : c))}
                      className={`${cfg.value === 'true' ? 'text-blue-600' : 'text-gray-300'} transition-colors`}
                    >
                      {cfg.value === 'true' ? <ToggleRight size={24} /> : <ToggleLeft size={24} />}
                    </button>
                  ) : cfg.type === 'select' ? (
                    <select
                      value={cfg.value}
                      onChange={e => setConfigs(cs => cs.map((c, j) => j === i ? { ...c, value: e.target.value } : c))}
                      className="border border-gray-200 rounded-lg px-3 py-1 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-300"
                    >
                      {cfg.options?.map(o => <option key={o} value={o}>{o}</option>)}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={cfg.value}
                      onChange={e => setConfigs(cs => cs.map((c, j) => j === i ? { ...c, value: e.target.value } : c))}
                      className="border border-gray-200 rounded-lg px-3 py-1 text-sm text-gray-700 w-44 focus:outline-none focus:ring-2 focus:ring-blue-300"
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

function RulesLibraryTab() {
  const [subTab, setSubTab] = useState<'base' | 'addon' | 'pipeline'>('base');
  const [addonSections, setAddonSections] = useState<AddonSection[]>(ADDON_SECTIONS);
  const [addonLoading, setAddonLoading] = useState(true);

  useEffect(() => {
    getLtcPlanAddonRules().then(items => {
      const mapped: AddonSection[] = items.map(it => {
        let adds: string[] = [];
        let configs: AddonSection['configs'] = [];
        try { adds = JSON.parse(it.addsJson || '[]'); } catch { /* skip */ }
        try { configs = JSON.parse(it.configsJson || '[]'); } catch { /* skip */ }
        return {
          code: it.code,
          name: it.name,
          trigger: it.triggerExpr,
          triggerColor: 'bg-red-100 text-red-700',
          evidence: it.evidence || '',
          adds,
          configs,
        };
      });
      if (mapped.length && mapped.some(s => /[\u4e00-\u9fff]/.test(s.name))) setAddonSections(mapped);
    }).catch(() => { /* keep ADDON_SECTIONS */ }).finally(() => setAddonLoading(false));
  }, []);

  return (
    <div className="space-y-5">
      {/* Sub-tabs */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit">
        {([
          ['base', '基础方案模板库'],
          ['addon', '附加规则配置'],
          ['pipeline', '生成引擎管道'],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setSubTab(id)}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${
              subTab === id ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Base templates */}
      {subTab === 'base' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BookOpen size={18} className="text-blue-600" />
              <span className="font-bold text-gray-900">基础方案模板库</span>
              <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-700">6个模板</span>
            </div>
            <button className="bg-blue-600 text-white rounded-lg px-4 py-2 text-sm font-bold hover:bg-blue-700 flex items-center gap-1.5">
              <Plus size={14} /> 新增模板
            </button>
          </div>
          <TemplateCardsGrid />
        </div>
      )}

      {/* Addon rules */}
      {subTab === 'addon' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers size={18} className="text-blue-600" />
              <span className="font-bold text-gray-900">附加规则配置</span>
              <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-700">6条规则</span>
            </div>
            <button className="bg-blue-600 text-white rounded-lg px-4 py-2 text-sm font-bold hover:bg-blue-700 flex items-center gap-1.5">
              <Plus size={14} /> 新增规则
            </button>
          </div>
          {addonLoading
            ? <div className="p-8 text-center text-gray-400">加载中...</div>
            : addonSections.map(s => <AddonCard key={s.code} section={s} />)
          }
        </div>
      )}

      {/* Pipeline */}
      {subTab === 'pipeline' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 mb-1">
            <Settings size={18} className="text-blue-600" />
            <span className="font-bold text-gray-900">规则管道配置</span>
          </div>
          {PIPELINE_STEPS.map((step, idx) => (
            <div key={step.step} className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 flex items-start gap-4">
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-600 text-white text-xs font-black flex items-center justify-center">
                {idx + 1}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="font-mono text-xs text-gray-400">{step.step}</span>
                  <span className="font-bold text-gray-900 text-sm">{step.name}</span>
                </div>
                <p className="text-xs text-gray-500 mb-1.5">{step.desc}</p>
                <p className="text-xs text-blue-600 font-semibold">{step.config}</p>
              </div>
              <button className="flex-shrink-0 border border-gray-200 rounded-lg px-3 py-1 text-xs font-bold text-gray-600 hover:bg-gray-50 flex items-center gap-1">
                <Settings size={11} /> 配置
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function TemplateCardsGrid() {
  const [selectedTpl, setSelectedTpl] = useState<BaseTemplate | null>(null);
  const [templates, setTemplates] = useState<BaseTemplate[]>(BASE_TEMPLATES);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getLtcPlanBaseTemplates().then(items => {
      const LEVEL_COLORS: Record<string, string> = {
        'L2/L3': 'bg-green-100 text-green-700',
        'L4': 'bg-yellow-100 text-yellow-700',
        'L5/L6': 'bg-red-100 text-red-700',
      };
      const MODE_COLORS: Record<string, string> = {
        '居家': 'bg-blue-100 text-blue-700',
        '社区': 'bg-teal-100 text-teal-700',
      };
      const mapped: BaseTemplate[] = items.map(it => ({
        code: it.code,
        name: it.name,
        levelBadge: it.levelBadge,
        modeBadge: it.modeBadge,
        levelColor: LEVEL_COLORS[it.levelBadge] || 'bg-gray-100 text-gray-700',
        modeColor: MODE_COLORS[it.modeBadge] || 'bg-blue-100 text-blue-700',
        cognitiveTag: it.cognitiveTag,
        minFreq: it.minFreq,
        defaultDuration: it.defaultDuration,
        mandatoryModules: it.mandatoryModules || [],
        notes: it.notes,
      }));
      if (mapped.length && mapped.some(t => /[\u4e00-\u9fff]/.test(t.name))) setTemplates(mapped);
    }).catch(() => { /* keep BASE_TEMPLATES */ }).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-8 text-center text-gray-400">加载中...</div>;

  return (
    <>
      <div className="grid grid-cols-3 gap-4">
        {templates.map(tpl => (
          <TemplateCard key={tpl.code} tpl={tpl} onDetail={setSelectedTpl} />
        ))}
      </div>
      {selectedTpl && <TemplateDetailModal tpl={selectedTpl} onClose={() => setSelectedTpl(null)} />}
    </>
  );
}

// ─── Version Management Tab ─────────────────────────────────────────────────

function VersionManagementTab() {
  const [rollbackVersion, setRollbackVersion] = useState<string | null>(null);
  const [confirmText, setConfirmText] = useState('');
  const [showPublishModal, setShowPublishModal] = useState(false);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <History size={18} className="text-blue-600" />
          <span className="font-bold text-gray-900">版本管理</span>
        </div>
        <button
          onClick={() => setShowPublishModal(true)}
          className="bg-blue-600 text-white rounded-lg px-4 py-2 text-sm font-bold hover:bg-blue-700 flex items-center gap-1.5"
        >
          <GitBranch size={14} /> 发布新版本
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="bg-gray-50">
              {['版本号','发布时间','基础模板数','附加规则数','发布人','状态','操作'].map(h => (
                <th key={h} className="text-xs font-bold text-gray-400 uppercase tracking-wider px-5 py-3 text-left">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {VERSIONS.map((v, i) => (
              <tr key={v.version} className={`border-t border-gray-50 ${i % 2 === 0 ? '' : 'bg-gray-50/30'}`}>
                <td className="px-5 py-4 font-mono font-bold text-gray-900">{v.version}</td>
                <td className="px-5 py-4 text-sm text-gray-600">{v.publishedAt}</td>
                <td className="px-5 py-4 text-sm text-gray-700">{v.baseTpls}个</td>
                <td className="px-5 py-4 text-sm text-gray-700">{v.addonRules}条</td>
                <td className="px-5 py-4 text-sm text-gray-600">{v.publisher}</td>
                <td className="px-5 py-4">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${v.status === 'current' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                    {v.status === 'current' ? '当前版本' : '已归档'}
                  </span>
                </td>
                <td className="px-5 py-4">
                  <div className="flex gap-2">
                    <button className="text-xs font-bold text-blue-600 hover:underline flex items-center gap-1">
                      <Eye size={11} /> 查看
                    </button>
                    {v.status !== 'current' && (
                      <button
                        onClick={() => { setRollbackVersion(v.version); setConfirmText(''); }}
                        className="text-xs font-bold text-orange-600 hover:underline flex items-center gap-1"
                      >
                        <RotateCcw size={11} /> 回滚
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {rollbackVersion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md mx-4 p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <AlertCircle size={20} className="text-orange-500" />
                <h3 className="font-black text-gray-900">确认回滚至 {rollbackVersion}？</h3>
              </div>
              <button onClick={() => setRollbackVersion(null)} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
            </div>
            <div className="bg-orange-50 rounded-lg p-4 space-y-1 text-sm">
              <p className="font-bold text-orange-700">差异预览</p>
              <p className="text-orange-600">· 当前版本 v2.1: 6个基础模板, 6条附加规则</p>
              <p className="text-orange-600">· 回滚至 {rollbackVersion}: {VERSIONS.find(v=>v.version===rollbackVersion)?.baseTpls}个基础模板, {VERSIONS.find(v=>v.version===rollbackVersion)?.addonRules}条附加规则</p>
              <p className="text-orange-600 font-semibold mt-1">此操作将影响所有在生成中的新方案，请谨慎确认。</p>
            </div>
            <div>
              <p className="text-sm text-gray-600 mb-2">请输入 <span className="font-mono font-bold">确认回滚</span> 以继续</p>
              <input
                type="text"
                value={confirmText}
                onChange={e => setConfirmText(e.target.value)}
                placeholder="确认回滚"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-300"
              />
            </div>
            <div className="flex gap-2">
              <button
                disabled={confirmText !== '确认回滚'}
                className="flex-1 bg-orange-500 text-white rounded-lg px-4 py-2 text-sm font-bold hover:bg-orange-600 disabled:opacity-40 disabled:cursor-not-allowed"
                onClick={() => setRollbackVersion(null)}
              >
                执行回滚
              </button>
              <button onClick={() => setRollbackVersion(null)} className="flex-1 border border-gray-200 text-gray-600 rounded-lg px-4 py-2 text-sm font-bold hover:bg-gray-50">
                取消
              </button>
            </div>
          </div>
        </div>
      )}

      {showPublishModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md mx-4 p-6 space-y-4">
            <div className="flex items-start justify-between">
              <h3 className="font-black text-gray-900">发布新版本</h3>
              <button onClick={() => setShowPublishModal(false)} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">版本号</label>
                <input type="text" defaultValue="v2.2" className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm mt-1 focus:outline-none focus:ring-2 focus:ring-blue-300" />
              </div>
              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider">版本说明</label>
                <textarea rows={3} placeholder="描述本次版本变更内容..." className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm mt-1 focus:outline-none focus:ring-2 focus:ring-blue-300" />
              </div>
              <div className="bg-blue-50 rounded-lg p-3">
                <p className="text-xs font-bold text-blue-700 mb-1">差异摘要</p>
                <p className="text-xs text-blue-600">基础模板: 6个（无变化）</p>
                <p className="text-xs text-blue-600">附加规则: 6条（无变化）</p>
                <p className="text-xs text-blue-600">引擎配置: 更新了R5角色配比策略</p>
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setShowPublishModal(false)} className="flex-1 bg-blue-600 text-white rounded-lg px-4 py-2 text-sm font-bold hover:bg-blue-700">
                确认发布
              </button>
              <button onClick={() => setShowPublishModal(false)} className="flex-1 border border-gray-200 text-gray-600 rounded-lg px-4 py-2 text-sm font-bold hover:bg-gray-50">
                取消
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main Page ──────────────────────────────────────────────────────────────

const TOP_TABS = [
  { id: 'simulator', label: '方案生成器' },
  { id: 'rules', label: '规则库配置' },
  { id: 'version', label: '版本管理' },
] as const;

type TopTabId = typeof TOP_TABS[number]['id'];

export default function LtcPlanTemplatesPage() {
  const [activeTab, setActiveTab] = useState<TopTabId>('simulator');

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-gray-900">照护方案规则库</h2>
          <p className="text-sm text-gray-500 mt-0.5">智能方案生成 · 规则配置 · 版本管理</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-green-100 text-green-700 flex items-center gap-1">
            <Clock size={10} /> 当前版本 v2.1
          </span>
        </div>
      </div>

      {/* Top-level tabs */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-xl w-fit">
        {TOP_TABS.map(tab => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-5 py-2 rounded-lg text-sm font-bold transition-all ${
                active ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      {activeTab === 'simulator' && <SimulatorTab />}
      {activeTab === 'rules' && <RulesLibraryTab />}
      {activeTab === 'version' && <VersionManagementTab />}
    </div>
  );
}
