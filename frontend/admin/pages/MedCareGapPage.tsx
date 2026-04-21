import React, { useEffect, useState, useCallback } from 'react';
import {
  AlertCircle, CheckCircle2, FileSearch, ShieldOff, X,
  ChevronDown, AlertTriangle, RefreshCw, Activity, TestTube,
  Target, Link, Eye, Calendar, Clock, Zap, BookOpen, Award,
  ArrowRight,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
} from 'recharts';
import {
  getCareGapEngineSummary, getCareGapEngineInstances,
  closeCareGapEngineInstance, exemptCareGapEngineInstance, addCareGapEvidence, dispatchCareGapInstance,
  waiveCareGapEngineInstance, checkCareGapOverdue, autoCloseCareGapInstances, reEvaluateCareGapTriggers,
  CareGapEngineSummary, CareGapEngineInstance, getDoctors, type DoctorProfile,
} from '../api';
import { DataLevelBadge } from '../../shared/DataLevelBadge';
import { EMPTY_MESSAGES, EmptyView, ErrorView, LoadingView } from '../../shared/StateViews';

// ─── Gap 类型体系 ──────────────────────────────────────────────────────────────

type GapType = 'PROCESS' | 'SCREENING' | 'OUTCOME' | 'CLOSURE';
type DiseaseCategory = 'HTN' | 'DM' | 'COMBO';

const GAP_TYPE_CFG: Record<GapType, {
  label: string; sublabel: string;
  bg: string; text: string; border: string; dot: string; dotHex: string;
  Icon: React.ElementType;
}> = {
  PROCESS:   { label: '过程型', sublabel: '应随访/用药/干预未做',  bg: 'bg-amber-50',  text: 'text-amber-700',  border: 'border-amber-200',  dot: 'bg-amber-400',  dotHex: '#fbbf24', Icon: Activity  },
  SCREENING: { label: '检查型', sublabel: '应完成检查/化验未做',    bg: 'bg-blue-50',   text: 'text-blue-700',   border: 'border-blue-200',   dot: 'bg-blue-400',   dotHex: '#60a5fa', Icon: TestTube  },
  OUTCOME:   { label: '结果型', sublabel: '应达到指标目标未达标',   bg: 'bg-red-50',    text: 'text-red-700',    border: 'border-red-200',    dot: 'bg-red-400',    dotHex: '#f87171', Icon: Target    },
  CLOSURE:   { label: '闭环型', sublabel: '转诊/教育后无回访记录',  bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200', dot: 'bg-purple-400', dotHex: '#c084fc', Icon: Link      },
};

const DISEASE_CFG: Record<DiseaseCategory, { label: string; textHex: string }> = {
  HTN:   { label: '高血压 HTN',     textHex: '#c2410c' },
  DM:    { label: '糖尿病 DM',      textHex: '#0369a1' },
  COMBO: { label: '联合管理 COMBO', textHex: '#6d28d9' },
};

function inferDisease(gapCode: string): DiseaseCategory {
  if (gapCode.startsWith('HTN_') || gapCode.startsWith('CG-HTN-')) return 'HTN';
  if (gapCode.startsWith('DM_')  || gapCode.startsWith('CG-DM-'))  return 'DM';
  return 'COMBO';
}

// Normalize legacy backend status values to the canonical status machine
function normalizeStatus(status: string): CareGapEngineInstance['status'] {
  if (status === 'normal')  return 'DUE';
  if (status === 'warning') return 'DUE';
  if (status === 'overdue') return 'OVERDUE';
  if (status === 'closed')  return 'CLOSED';
  return status as CareGapEngineInstance['status'];
}

const GAP_TYPE_MAP: Record<string, GapType> = {
  // ── V25 新格式 gapCode ──────────────────────────────────────────
  HTN_BP_CTRL:               'OUTCOME',
  HTN_BP_MEAS_Q3:            'PROCESS',
  HTN_MED_ADHERENCE:         'PROCESS',
  HTN_RENAL_MONITOR:         'SCREENING',
  HTN_CV_RISK_ANNUAL:        'SCREENING',
  HTN_ECG_ANNUAL:            'SCREENING',
  HTN_LIFESTYLE_Q6:          'PROCESS',
  HTN_URINE_Q6:              'SCREENING',
  HTN_CLOSURE_EDU_FOLLOWUP:  'CLOSURE',
  DM_HBA1C_CTRL:             'OUTCOME',
  DM_HBA1C_Q3:               'PROCESS',
  DM_LIPID_ANNUAL:           'SCREENING',
  DM_FUNDUS_ANNUAL:          'SCREENING',
  DM_BLOOD_GLUCOSE_SELF:     'PROCESS',
  DM_FOOT_EXAM_ANNUAL:       'SCREENING',
  DM_NEPHROPATHY_ANNUAL:     'SCREENING',
  DM_MED_ADHERENCE:          'PROCESS',
  DM_DIET_Q3:                'PROCESS',
  DM_WEIGHT_MONITOR:         'PROCESS',
  COMBO_FOLLOW_Q3:           'PROCESS',
  COMBO_ANNUAL_REVIEW:       'PROCESS',
  COMBO_RISK_STRATIFY_Q6:    'PROCESS',
  COMBO_BP_HBA1C_DUAL:       'OUTCOME',
  COMBO_CLOSURE_POST_REF:    'CLOSURE',
  // ── V25 真实数据库 gapCode（与 care_gap_defs 对齐）─────────────
  HTN_BP_MEAS_Q1:       'SCREENING',  // 年度血压综合评估
  HTN_ANTIHYP_REVIEW:   'PROCESS',
  HTN_ANTIHYP_ADHERE:   'PROCESS',
  HTN_LIFESTYLE:        'PROCESS',
  HTN_DIET_ASSESS:      'SCREENING',
  HTN_SMOKE_SCREEN:     'SCREENING',
  HTN_CARDIO_RISK:      'SCREENING',
  DM_HBA1C_Q1:          'SCREENING',  // 年度HbA1c综合评估
  DM_FPG_MEAS:          'PROCESS',
  DM_INSULIN_REVIEW:    'PROCESS',
  DM_MED_ADHERE:        'PROCESS',
  DM_FOOT_EXAM:         'SCREENING',  // V25 实际 gapCode（非 DM_FOOT_EXAM_ANNUAL）
  DM_EYE_EXAM:          'SCREENING',  // V25 实际 gapCode（非 DM_FUNDUS_ANNUAL）
  DM_RENAL_FUNC:        'SCREENING',
  DM_LDL_CTRL:          'OUTCOME',
  DM_BP_CTRL:           'OUTCOME',
  DM_DIET_COUNSEL:      'PROCESS',
  DM_EXERCISE:          'PROCESS',
  DM_EDU:               'CLOSURE',   // ← 数据库唯一闭环型 Gap
  COMBO_CHRONIC_MGMT:   'PROCESS',
  // ── V21 旧格式 gapCode（数据库实际存储格式）───────────────────
  'CG-HTN-01':  'PROCESS',    // 高血压季度随访逾期
  'CG-HTN-02':  'PROCESS',    // 血压自测记录不足
  'CG-HTN-03':  'OUTCOME',    // 血压达标评估待完成
  'CG-DM-01':   'SCREENING',  // 糖化血红蛋白检测缺失
  'CG-MED-01':  'PROCESS',    // 用药依从性低于阈值
  'CG-FU-01':   'PROCESS',    // 随访完成率低于目标
};

function inferGapType(gapCode: string): GapType {
  return GAP_TYPE_MAP[gapCode] ?? 'PROCESS';
}

// ─── Gap 机制详情 ──────────────────────────────────────────────────────────────

interface GapMechanism {
  description: string;
  schedule: string;
  closeCondition: string;
  autoAction: string;
  evidenceTypes: string[];
  kpiWeight: number;
}

const GAP_MECHANISM_MAP: Record<string, GapMechanism> = {
  // ── 结果型 OUTCOME ──────────────────────────────────────────────────────
  HTN_BP_CTRL: {
    description: '核心控制目标：高血压患者收缩压须 < 140 mmHg、舒张压 < 90 mmHg（糖尿病合并高血压患者更严格：< 130/80）。持续不达标会造成左心室肥厚、肾功能下降、脑卒中等靶器官损害，是高血压管理的"终点指标"。',
    schedule: '每 90 天滚动检查一次血压控制情况，超过截止日期 14 天未改善自动升级为逾期',
    closeCondition: '最近一次血压测量：收缩压 < 140 mmHg 且舒张压 < 90 mmHg（依据阈值配置 BP_CONTROL_DEFAULT）',
    autoAction: '逾期后自动创建「高血压随访工单 WO_FU_HTN」，触发家医主动干预',
    evidenceTypes: ['随访记录', '检验报告'],
    kpiWeight: 1.5,
  },
  DM_HBA1C_CTRL: {
    description: '核心控制目标：糖化血红蛋白 HbA1c < 7.0%（65岁以上老年患者放宽至 < 7.5%）。HbA1c 反映过去 2-3 个月平均血糖，持续超标显著增加糖尿病视网膜病变、肾病、周围神经病变的发生率。这是糖尿病管理的"终点指标"。',
    schedule: '每 90 天滚动检查一次达标情况，超过 14 天自动升级为逾期',
    closeCondition: '最近 HbA1c 检验值 < 7.0%（依据阈值配置 DM_HBA1C_STANDARD）',
    autoAction: '逾期后自动创建「糖尿病随访工单 WO_FU_DM」',
    evidenceTypes: ['检验报告', '随访记录'],
    kpiWeight: 1.5,
  },
  DM_LDL_CTRL: {
    description: '糖尿病患者 LDL 目标 < 1.8 mmol/L（合并 ASCVD 时更严格）。他汀类药物是否启用、剂量如何调整，必须基于年度血脂数据。LDL 未达标是糖尿病患者心肌梗死和脑卒中的独立危险因素，控制 LDL 与控制血糖同等重要。',
    schedule: '每 180 天滚动检查一次 LDL 达标情况，超过 21 天升级为逾期',
    closeCondition: '最近 LDL 检验值 < 1.8 mmol/L（依据阈值配置 DM_LDL_STANDARD）',
    autoAction: '逾期后自动创建「糖尿病随访工单 WO_FU_DM」',
    evidenceTypes: ['检验报告（血脂全套）'],
    kpiWeight: 1.2,
  },
  DM_BP_CTRL: {
    description: '糖尿病合并高血压患者血压控制更严格：目标 < 130/80 mmHg（比单纯高血压患者严格 10 mmHg）。两病共存时肾脏同时承受高糖和高压的双重损伤，严格血压控制可将糖尿病肾病进展速度降低 30-40%，是保护靶器官的关键指标。',
    schedule: '每 90 天滚动检查一次血压达标情况，超过 14 天升级为逾期',
    closeCondition: '最近一次血压测量：收缩压 < 130 mmHg 且舒张压 < 80 mmHg（依据阈值配置 BP_CONTROL_DM）',
    autoAction: '逾期后自动创建「糖尿病随访工单 WO_FU_DM」',
    evidenceTypes: ['随访记录', '血压记录'],
    kpiWeight: 1.2,
  },
  COMBO_BP_HBA1C_DUAL: {
    description: '双病共管核心目标：高血压+糖尿病患者同时达到血压 < 140/90 且 HbA1c < 7.0%。两病共存时心血管事件风险是单病的 2-4 倍，只控其一远远不够，必须双达标。',
    schedule: '每 90 天滚动检查，超过 14 天升级',
    closeCondition: '血压和 HbA1c 同时满足各自阈值（BP_CONTROL_DEFAULT + DM_HBA1C_STANDARD）',
    autoAction: '逾期后自动创建「综合随访工单 WO_FU_COMBO」',
    evidenceTypes: ['检验报告', '随访记录'],
    kpiWeight: 3.0,
  },
  // ── 检查型 SCREENING ────────────────────────────────────────────────────
  HTN_RENAL_MONITOR: {
    description: '高血压是慢性肾病（CKD）的第二大病因。肌酐升高 + eGFR 下降是肾损害早期信号。40岁以上患者每年检查一次，发现异常可在出现症状前 3-5 年介入，防止进入透析阶段（透析费用超 15 万/年）。',
    schedule: '日历年度周期，每年检查一次，逾期容忍 30 天',
    closeCondition: '检验系统（LIS）中存在当年肌酐检验结果',
    autoAction: '逾期后自动创建「肾功能检验工单 WO_LAB_RENAL」',
    evidenceTypes: ['检验报告'],
    kpiWeight: 0.8,
  },
  HTN_CV_RISK_ANNUAL: {
    description: '每年用 Framingham 评分或中国心血管病综合风险评估工具（China-PAR）对患者打分。评分决定他汀类药物使用策略：低危（< 5%）生活方式干预，中危（5-10%）考虑用药，高危（≥ 10%）必须用药，极高危直接强化治疗。',
    schedule: '日历年度周期，逾期容忍 30 天',
    closeCondition: '随访表单中 cv_risk_score 字段已填写（量表评分已完成并录入）',
    autoAction: '逾期后自动创建「心血管风险评估工单 WO_ASSESS_CV」',
    evidenceTypes: ['随访记录'],
    kpiWeight: 1.0,
  },
  HTN_ECG_ANNUAL: {
    description: '高血压长期损伤心肌可导致左心室肥厚（LVH），是心衰、心律失常的独立危险因素。50岁以上患者年度心电图可筛查 LVH 征象（Cornell 标准：SV3+RaVL > 28 mV）和房颤等严重并发症，指导是否需要超声心动图进一步检查。',
    schedule: '日历年度周期，逾期容忍 30 天',
    closeCondition: '患者档案中存在当年 ECG_REPORT 文件上传记录',
    autoAction: '逾期后自动创建「心电图检查工单 WO_LAB_ECG」',
    evidenceTypes: ['检查报告'],
    kpiWeight: 0.8,
  },
  HTN_URINE_Q6: {
    description: '尿微量白蛋白/肌酐比（UACR）是肾小球损伤的超早期指标，早于血肌酐升高出现。UACR ≥ 30 mg/g 提示肾损害，此阶段加用 ACEI/ARB 类降压药可显著延缓肾功能下降。每半年一次可动态追踪趋势。',
    schedule: '每 180 天滚动检测一次，逾期容忍 21 天',
    closeCondition: '检验系统（LIS）中存在当期尿蛋白/UACR 检验结果',
    autoAction: '逾期后自动创建「尿蛋白检验工单 WO_LAB_URINE」',
    evidenceTypes: ['检验报告'],
    kpiWeight: 0.8,
  },
  DM_LIPID_ANNUAL: {
    description: '糖尿病患者 LDL 目标 < 2.6 mmol/L；合并动脉粥样硬化性心血管疾病（ASCVD）时更严格：< 1.8 mmol/L。他汀类药物是否启用、剂量如何调整，必须基于年度血脂数据。检测空窗意味着用药决策依据缺失。',
    schedule: '日历年度周期，逾期容忍 30 天',
    closeCondition: '检验系统（LIS）中存在当年 ldl_cholesterol（低密度脂蛋白）检验结果',
    autoAction: '逾期后自动创建「血脂检验工单 WO_LAB_LIPID」',
    evidenceTypes: ['检验报告'],
    kpiWeight: 1.0,
  },
  DM_FOOT_EXAM_ANNUAL: {
    description: '糖尿病足是截肢的首要原因，病程 3 年以上患者年发生率约 2-3%。足部检查包含：10g 单尼龙丝感觉测试（周围神经病变筛查）、足背动脉触诊（血运评估）、皮肤溃疡检查。早期发现可通过综合干预将截肢率降低 85%。',
    schedule: '日历年度周期，逾期容忍 30 天',
    closeCondition: '患者档案中存在当年 FOOT_EXAM_REPORT 文件上传记录',
    autoAction: '逾期后自动创建「足部检查工单 WO_EXAM_FOOT」',
    evidenceTypes: ['检查报告'],
    kpiWeight: 1.0,
  },
  // ── 过程型 PROCESS ──────────────────────────────────────────────────────
  HTN_BP_MEAS_Q3: {
    description: '【过程管理缺口】结果指标（血压达标）的监测前提是"有数据"。没有测量记录 = 无法判断控制好坏。季度测量形成追踪链：Q1→Q2→Q3→Q4，任何一个季度的空白都会导致该季度管理盲区。对于独居老人，这可能意味着未被发现的急性高血压事件。',
    schedule: '每 90 天滚动触发一次测量要求，超期 14 天升级为逾期',
    closeCondition: '随访系统记录中存在 bp_sbp（收缩压数值）字段，表明测量已完成并录入',
    autoAction: '逾期后自动创建「高血压随访工单 WO_FU_HTN」，派单至责任家医',
    evidenceTypes: ['随访记录', '检验报告（家庭血压仪上传）'],
    kpiWeight: 1.0,
  },
  HTN_MED_ADHERENCE: {
    description: '【过程管理缺口】高血压患者 1 年内停药率高达 50%，主要原因是"感觉良好"或药物副作用。依从性评分通过标准化量表（Morisky 8 分量表）量化患者按时服药情况。评分 < 6 分预示停药风险，需家医干预：换药、减量、用药提醒工具。依从性管理直接决定血压控制的天花板。',
    schedule: '每 90 天滚动评估一次，与季度随访结合进行，超期 14 天升级',
    closeCondition: '随访表单中 med_adherence_score 字段已填写（Morisky 评分或等效量表已录入）',
    autoAction: '逾期后自动创建「高血压随访工单 WO_FU_HTN」',
    evidenceTypes: ['随访记录', '用药记录'],
    kpiWeight: 0.8,
  },
  DM_HBA1C_Q3: {
    description: '【过程管理缺口】HbA1c 达标（结果型 Gap）的前提是"有 HbA1c 数据"。季度检测要求不仅是监测，更是触发调药决策的时机：上次 7.5% → 本次 8.2%，意味着需要加药；8.2% → 6.8%，意味着可能减药防低血糖。季度空白 = 至少 3 个月的调药机会浪费。',
    schedule: '每 90 天滚动触发一次检测要求，超期 14 天升级为逾期',
    closeCondition: '检验系统（LIS）中存在当期 hba1c（糖化血红蛋白）检验结果',
    autoAction: '逾期后自动创建「HbA1c 检验工单 WO_LAB_HBA1C」',
    evidenceTypes: ['检验报告'],
    kpiWeight: 1.2,
  },
  DM_BLOOD_GLUCOSE_SELF: {
    description: '【过程管理缺口】使用胰岛素的糖尿病患者，自我血糖监测（SMBG）是调整胰岛素剂量的核心依据。家医每季度需评估：患者是否会正确操作血糖仪、是否了解目标血糖范围（空腹 4.4-7.0 mmol/L）、是否知道低血糖（< 3.9 mmol/L）的处置方法。监测能力不足 = 胰岛素剂量管理失控 = 低血糖或高血糖急诊风险。',
    schedule: '每 90 天滚动评估一次，针对使用胰岛素患者，超期 14 天升级',
    closeCondition: '随访表单中 self_monitoring_guidance_done 字段已填写（监测技能评估已完成）',
    autoAction: '逾期后自动创建「糖尿病患教工单 WO_EDU_DM」',
    evidenceTypes: ['随访记录'],
    kpiWeight: 0.8,
  },
  DM_WEIGHT_MONITOR: {
    description: '【过程管理缺口】对于 BMI ≥ 25 的糖尿病患者，体重每下降 5-10%，HbA1c 可改善约 0.5-1.0%，部分患者甚至可减少口服降糖药用量。季度体重记录追踪干预效果：若 3 个月体重无变化，需重新评估饮食方案；若体重异常增加，需排查胰岛素治疗引起的水钠潴留。',
    schedule: '每 90 天滚动记录一次，BMI ≥ 25 患者适用，超期 14 天升级',
    closeCondition: '随访记录中 weight_recorded 字段已填写（体重数值已录入）',
    autoAction: '逾期后自动创建「糖尿病随访工单 WO_FU_DM」',
    evidenceTypes: ['随访记录'],
    kpiWeight: 0.5,
  },
  COMBO_FOLLOW_Q3: {
    description: '【过程管理缺口】高血压+糖尿病双病患者若分开管理，极易出现"血压方案影响血糖，血糖方案影响血压"的盲区（如利尿剂升高血糖，β受体阻滞剂掩盖低血糖症状）。季度联合随访将两病纳入同一次评估，可识别用药相互作用风险，并给患者统一的管理建议，减少多科就诊的混乱。',
    schedule: '每 90 天滚动触发一次联合随访，超期 14 天升级',
    closeCondition: '综合随访工单（WO_FU_COMBO）状态已标记为完成',
    autoAction: '逾期后自动创建「综合随访工单 WO_FU_COMBO」',
    evidenceTypes: ['随访记录'],
    kpiWeight: 2.0,
  },
  COMBO_ANNUAL_REVIEW: {
    description: '【过程管理缺口】双病患者年度评估是一次全面"盘点"：血压是否达标、HbA1c 是否达标、肾功有无恶化（eGFR 趋势）、心血管风险是否上升（再做一次 Framingham 评分）、眼底有无视网膜病变新进展。年度评估结论决定下一年的治疗目标是否需要调整，是管理策略更新的核心节点。',
    schedule: '日历年度周期，超期 30 天升级',
    closeCondition: '随访表单中 annual_review_done 字段已填写（年度综合评估已完成录入）',
    autoAction: '逾期后自动创建「综合随访工单 WO_FU_COMBO」',
    evidenceTypes: ['随访记录', '检验报告', '检查报告'],
    kpiWeight: 2.5,
  },
  // ── 闭环型 CLOSURE ──────────────────────────────────────────────────────
  COMBO_CLOSURE_POST_REF: {
    description: '【闭环管理缺口】典型场景：李长护因心绞痛加重，家医张建国于2月10日开具转诊单至上级医院心内科。心内科完成诊查后给出调药建议，但若家医在 30 天内无回访——谁来确认李长护是否去了医院？是否执行了调药方案？是否有新的病情变化？转诊不是管理终点，回访才是。没有回访 = 管理链路在此断裂，患者成为"断线的风筝"。',
    schedule: '事件触发：转诊单创建 7 天后自动激活此 Gap，要求 30 天内完成转诊回访',
    closeCondition: '随访表单中 post_referral_followup_done 字段已填写，需记录：转诊结果、专科建议、患者依从情况',
    autoAction: '超期后自动创建「综合随访工单 WO_FU_COMBO」，并推送紧急通知至责任医生',
    evidenceTypes: ['随访记录', '专科回复单（上传）'],
    kpiWeight: 1.5,
  },
  DM_EDU: {
    description: '【闭环管理缺口】典型场景：王双控在季度随访时接受了家医关于"如何应对低血糖""胰岛素注射部位轮换""外出饮食控制"的自我管理教育。若家医在 30 天内不完成教育效果回访——谁来确认王双控真正掌握了这些技能？糖尿病自我管理教育（DSME）的研究表明，无跟进评估的教育干预在 4 周后技能保留率不足 40%。一次完整的教育闭环 = 教育 + 技能演练 + 效果评估；只教不评 = 教育资源浪费，且患者可能在不正确操作中积累误差（如注射部位纤维化）。',
    schedule: '每年至少完成一次糖尿病自我管理教育，教育完成后 30 天内必须进行效果评估回访',
    closeCondition: '随访表单中 dm_edu_date（教育完成日期）字段已填写，且教育效果评估记录已录入（技能测评得分 ≥ 80%）',
    autoAction: '逾期后自动创建「糖尿病患教工单 WO_EDU」，推送通知至责任家医：完成患者自我管理教育评估',
    evidenceTypes: ['随访记录（含技能测评）', '教育签到记录'],
    kpiWeight: 1.0,
  },
  HTN_CLOSURE_EDU_FOLLOWUP: {
    description: '【闭环管理缺口】典型场景：王双控参加了3月8日的社区血压管理健康教育课（"如何正确量血压"、"低盐饮食"、"按时服药的重要性"）。若家医在 21 天内不回访评估——谁来确认王双控真正理解并开始改变行为？研究表明，无跟进的健康教育效果衰减率超 70%（2周后几乎遗忘）。教育 + 回访 = 完整干预闭环；只教育不回访 = 资源浪费。',
    schedule: '事件触发：教育课程完成 14 天后激活此 Gap，要求 21 天内完成教育效果评估',
    closeCondition: '随访表单中 edu_followup_assessment_done 字段已填写，需记录患者知识测评得分和行为改变情况',
    autoAction: '超期后推送通知至责任家医："王双控的血压教育随访已超期，请及时跟进"',
    evidenceTypes: ['随访记录（含知识测评）'],
    kpiWeight: 0.8,
  },
  // ── V21 旧格式 gapCode（数据库实际存储）────────────────────────
  'CG-HTN-01': {
    description: '【过程管理缺口】高血压患者每季度至少完成一次门诊或电话随访，以评估血压控制情况、用药依从性和并发症新发症状。季度随访链断裂意味着至少 90 天的管理盲区——在此期间若出现血压骤升、靶器官损害加重，将完全错过早期干预窗口。对于 R3/R4 高风险患者，季度随访是防止急性心脑血管事件的重要防线。',
    schedule: '每 90 天滚动触发，超过截止日期自动升级为逾期',
    closeCondition: '随访系统中存在当季随访完成记录（门诊/电话随访均可），并记录血压测量值',
    autoAction: '逾期后自动创建「高血压季度随访工单 WO_FU_HTN」，派单至责任家医',
    evidenceTypes: ['随访记录', '门诊记录'],
    kpiWeight: 1.0,
  },
  'CG-HTN-02': {
    description: '【过程管理缺口】血压自测是高血压管理的基础——家庭血压值比诊室血压更能真实反映 24 小时血压控制情况，可消除"白大衣高血压"干扰。记录不足（连续 2 周少于 3 次）意味着：医生无法判断降压药是否有效；患者是否遗漏了早晨高峰血压（最危险的时间段）。推荐方案：每天早晨起床后 1 小时内、服药前测量，每周至少 5 天。',
    schedule: '每 90 天评估一次自测记录完整性，记录不足 12 次/月则触发预警',
    closeCondition: '患者在平台上传家庭血压记录，近 30 天内有效记录 ≥ 12 条',
    autoAction: '逾期后推送提醒通知，家医跟进患者血压自测习惯培养',
    evidenceTypes: ['家庭血压记录（上传）', '随访记录'],
    kpiWeight: 0.8,
  },
  'CG-HTN-03': {
    description: '核心控制目标：高血压患者血压是否达标（收缩压 < 140 mmHg、舒张压 < 90 mmHg）的综合评估。达标评估不是单次测量，而是结合近 3 个月血压趋势、用药方案、并发症风险综合判断。若持续未达标，需判断是"真性难治性高血压"（需联合用药）还是"依从性问题"（需换药或患者教育），评估结论直接决定下一步管理策略。',
    schedule: '每 90 天滚动评估一次血压达标情况，超过截止日期 14 天未完成评估升级为逾期',
    closeCondition: '随访记录中完成血压达标综合评估，填写评估结论（达标/未达标+原因分析）',
    autoAction: '逾期后自动创建「高血压综合评估工单 WO_FU_HTN」',
    evidenceTypes: ['随访记录', '血压趋势报告'],
    kpiWeight: 1.5,
  },
  'CG-DM-01': {
    description: '糖化血红蛋白（HbA1c）反映过去 2-3 个月的平均血糖水平，是糖尿病长期管理的"金标准"指标。HbA1c 检测缺失意味着：医生无法判断降糖方案是否有效；无法识别"隐性高血糖"（患者自测空腹血糖正常但餐后血糖持续偏高）；无法决策是否需要调整用药剂量或方案。每季度检测是防止漏判的最低要求。',
    schedule: '每季度（90 天）检测一次，超过截止日期 14 天触发预警',
    closeCondition: '检验系统（LIS）中存在当季 HbA1c 检验结果',
    autoAction: '逾期后自动创建「HbA1c 检验工单 WO_LAB_HBA1C」，推送检验中心召回通知',
    evidenceTypes: ['检验报告（HbA1c）'],
    kpiWeight: 1.2,
  },
  'CG-MED-01': {
    description: '【过程管理缺口】慢病用药依从性是决定治疗效果的关键因素——研究显示，高血压患者 1 年内停药率超 50%，糖尿病患者 6 个月内自行减量率超 30%。依从性低于阈值（评分 < 6/8，Morisky 量表）意味着药物浓度不稳定，血压/血糖波动加剧，实际控制效果远不如账面数据。需通过换药、简化方案、用药提醒工具等干预提升依从性。',
    schedule: '每 30 天评估一次依从性，连续 2 次低于阈值自动创建工单',
    closeCondition: '随访表单中依从性评分提升至 ≥ 6 分（Morisky），并记录干预措施',
    autoAction: '逾期后自动创建「用药管理工单 WO_MED_REVIEW」，责任家医跟进',
    evidenceTypes: ['随访记录（含用药依从性评分）', '用药记录'],
    kpiWeight: 1.0,
  },
  'CG-FU-01': {
    description: '【过程管理缺口】随访覆盖率是衡量家医团队管理能力的核心 KPI（目标 ≥ 85%）。低于目标值意味着签约患者中有超过 15% 在季度内未被有效联系。对于高风险患者（R3/R4），漏访可能导致：急性发作未被发现、用药变化未被记录、患者病情自行恶化。随访完成率下降需立即排查：是人力不足、患者拒访，还是系统分配问题。',
    schedule: '每月底统计随访覆盖率，连续 2 个月低于目标则触发工单',
    closeCondition: '当季随访覆盖率恢复至 ≥ 85%，随访记录完整上传',
    autoAction: '逾期后创建「团队随访改善工单」，推送至团队负责人，要求排查原因并制定补救计划',
    evidenceTypes: ['随访完成记录', '团队工作报告'],
    kpiWeight: 2.0,
  },
};

// ─── Status config ────────────────────────────────────────────────────────────

const STATUS_CFG: Record<string, { label: string; cls: string }> = {
  DUE:     { label: '待处理',  cls: 'bg-blue-100 text-blue-700' },
  OVERDUE: { label: '已逾期',  cls: 'bg-red-100 text-red-700' },
  CLOSED:  { label: '已关闭',  cls: 'bg-emerald-100 text-emerald-700' },
  EXEMPT:  { label: '已豁免',  cls: 'bg-slate-100 text-slate-500' },
  WAIVED:  { label: '已豁免',  cls: 'bg-slate-100 text-slate-500' },
  // Legacy backend values
  normal:  { label: '待处理',  cls: 'bg-blue-100 text-blue-700' },
  warning: { label: '预警',    cls: 'bg-amber-100 text-amber-700' },
  overdue: { label: '已逾期',  cls: 'bg-red-100 text-red-700' },
  closed:  { label: '已关闭',  cls: 'bg-emerald-100 text-emerald-700' },
};

type StatusFilter = '' | CareGapEngineInstance['status'];
type GapTypeFilter = '' | GapType;

const EXEMPT_REASONS = ['居民拒绝', '外出就医已完成', '住院期间免于', '医生评估不适用', '其他原因'];
const WAIVER_TYPES = [
  { value: 'TEMPORARY', label: '临时豁免' },
  { value: 'MEDICAL_EXCEPTION', label: '医学例外' },
  { value: 'PATIENT_DECLINED', label: '居民拒绝' },
  { value: 'OTHER', label: '其他' },
];
const EVIDENCE_TYPES = [
  { value: 'LAB_REPORT',        label: '检验报告' },
  { value: 'EXAM_REPORT',       label: '检查报告' },
  { value: 'FOLLOW_UP_RECORD',  label: '随访记录' },
  { value: 'MEDICATION_RECORD', label: '用药记录' },
  { value: 'OTHER',             label: '其他' },
];

// ─── Toast ────────────────────────────────────────────────────────────────────

interface ToastItem { id: number; msg: string; type: 'success' | 'error' }
let _toastId = 0;
function useToast() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const show = (msg: string, type: ToastItem['type'] = 'success') => {
    const id = ++_toastId;
    setToasts(prev => [...prev, { id, msg, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3000);
  };
  return { toasts, show };
}
function ToastStack({ toasts }: { toasts: ToastItem[] }) {
  return (
    <div className="fixed top-5 right-5 z-50 flex flex-col gap-2 pointer-events-none">
      {toasts.map(t => (
        <div key={t.id} className={`flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg text-sm font-medium text-white
            ${t.type === 'success' ? 'bg-emerald-600' : 'bg-red-600'}`}>
          {t.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          {t.msg}
        </div>
      ))}
    </div>
  );
}

// ─── Modal backdrop ───────────────────────────────────────────────────────────

function ModalBackdrop({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      {children}
    </div>
  );
}

// ─── Gap Type Card ─────────────────────────────────────────────────────────────

function GapTypeCard({ gapType, overdue, due, closed, active, onClick }: {
  gapType: GapType; overdue: number; due: number; closed: number; active: boolean; onClick: () => void;
}) {
  const cfg = GAP_TYPE_CFG[gapType];
  const Icon = cfg.Icon;
  return (
    <button onClick={onClick}
      className={`rounded-xl border p-4 text-left transition-all w-full ${cfg.bg} ${cfg.border}
        ${active ? 'ring-2 ring-offset-1 ring-current shadow-md' : 'hover:shadow-sm'}`}>
      <div className="flex items-center gap-2 mb-1.5">
        <Icon className={`w-4 h-4 ${cfg.text}`} />
        <span className={`text-sm font-black ${cfg.text}`}>{cfg.label}</span>
      </div>
      <p className="text-[10px] text-gray-500 mb-3">{cfg.sublabel}</p>
      <div className="flex gap-3">
        <div className="text-center">
          <p className="text-lg font-black text-red-600">{overdue}</p>
          <p className="text-[10px] text-gray-400">逾期</p>
        </div>
        <div className="text-center">
          <p className="text-lg font-black text-blue-600">{due}</p>
          <p className="text-[10px] text-gray-400">待处理</p>
        </div>
        <div className="text-center">
          <p className="text-lg font-black text-emerald-600">{closed}</p>
          <p className="text-[10px] text-gray-400">已关闭</p>
        </div>
      </div>
    </button>
  );
}

// ─── Detail Drawer ─────────────────────────────────────────────────────────────

function DetailDrawer({
  instance,
  onClose,
  onActionClose,
  onActionExempt,
  onActionEvidence,
}: {
  instance: CareGapEngineInstance;
  onClose: () => void;
  onActionClose: (inst: CareGapEngineInstance) => void;
  onActionExempt: (inst: CareGapEngineInstance) => void;
  onActionEvidence: (inst: CareGapEngineInstance) => void;
}) {
  const gt = inferGapType(instance.gapCode);
  const gtCfg = GAP_TYPE_CFG[gt] ?? GAP_TYPE_CFG['PROCESS'];
  const disease = DISEASE_CFG[inferDisease(instance.gapCode)] ?? DISEASE_CFG['HTN'];
  const normSt = normalizeStatus(instance.status);
  const st = STATUS_CFG[instance.status] ?? STATUS_CFG[normSt]
    ?? { label: instance.status, cls: 'bg-gray-100 text-gray-600' };
  const mech = GAP_MECHANISM_MAP[instance.gapCode] ?? null;
  const isActionable = normSt === 'DUE' || normSt === 'OVERDUE';
  const Icon = gtCfg.Icon;

  // Parse evidenceJson if exists
  let evidenceParsed: Record<string, string> | null = null;
  if (instance.evidenceJson) {
    try { evidenceParsed = JSON.parse(instance.evidenceJson); } catch { /* ignore */ }
  }

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 z-40 bg-black/20" onClick={onClose} />

      {/* Panel */}
      <div className="fixed right-0 top-0 h-full w-[460px] z-50 bg-white shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className={`px-6 py-4 border-b ${gtCfg.bg} ${gtCfg.border}`}>
          <div className="flex items-start justify-between">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1.5">
                <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full ${gtCfg.bg} ${gtCfg.text} border ${gtCfg.border}`}>
                  <Icon className="w-3.5 h-3.5" />
                  {gtCfg.label}型 CARE GAP
                </span>
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${st.cls}`}>{st.label}</span>
              </div>
              <h2 className="text-base font-black text-gray-900 leading-tight">{instance.gapName}</h2>
              <p className="text-xs font-mono text-gray-400 mt-0.5">{instance.gapCode}</p>
            </div>
            <button onClick={onClose} className="ml-3 p-1.5 rounded-lg hover:bg-white/60 transition-colors shrink-0">
              <X className="w-4 h-4 text-gray-500" />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">

          {/* Patient & timing */}
          <div className="bg-gray-50 rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-gray-200 flex items-center justify-center font-black text-gray-600 text-sm shrink-0">
                {instance.patientName.slice(0, 1)}
              </div>
              <div>
                <p className="font-black text-gray-900 text-sm">{instance.patientName}</p>
                <p className="text-xs text-gray-400">{instance.teamName ?? '—'} · 风险 {instance.riskLevel}</p>
              </div>
              <div className="ml-auto">
                <span style={{ color: disease.textHex }} className="text-xs font-bold">{disease.label}</span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-gray-200">
              <div className="flex items-center gap-2">
                <Calendar className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                <div>
                  <p className="text-[10px] text-gray-400">锚点日期（起算）</p>
                  <p className="text-xs font-semibold text-gray-700">{instance.anchorDate ?? '—'}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Clock className={`w-3.5 h-3.5 shrink-0 ${normSt === 'OVERDUE' ? 'text-red-500' : 'text-gray-400'}`} />
                <div>
                  <p className="text-[10px] text-gray-400">截止日期</p>
                  <p className={`text-xs font-semibold ${normSt === 'OVERDUE' ? 'text-red-600' : 'text-gray-700'}`}>
                    {instance.dueDate}
                    {normSt === 'OVERDUE' && <span className="ml-1 text-[10px] font-bold text-red-500">已逾期</span>}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Gap description */}
          {mech ? (
            <>
              <section>
                <div className="flex items-center gap-2 mb-2">
                  <BookOpen className="w-3.5 h-3.5 text-gray-400" />
                  <h3 className="text-xs font-black text-gray-600 uppercase tracking-wide">
                    {gt === 'CLOSURE' ? '缺口说明与典型场景' : '缺口说明'}
                  </h3>
                </div>
                {/* For CLOSURE type: split description at "典型场景：" prefix */}
                {gt === 'CLOSURE' ? (
                  <div className="space-y-2">
                    {mech.description.split('典型场景：').map((part, idx) =>
                      idx === 0 ? (
                        <p key="intro" className="text-sm text-gray-700 leading-relaxed bg-slate-50 rounded-lg px-4 py-3 border border-slate-100">
                          {part.replace('【闭环管理缺口】', '').trim()}
                        </p>
                      ) : (
                        <div key="scene" className={`rounded-lg px-4 py-3 border ${gtCfg.border} ${gtCfg.bg}`}>
                          <p className={`text-[10px] font-black uppercase tracking-wide mb-1.5 ${gtCfg.text}`}>典型场景</p>
                          <p className="text-sm leading-relaxed text-gray-700">{part}</p>
                        </div>
                      )
                    )}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {/* For PROCESS: show the bracket label separately */}
                    {mech.description.startsWith('【过程管理缺口】') && (
                      <p className={`text-[10px] font-black uppercase tracking-wide ${gtCfg.text}`}>
                        {gt === 'PROCESS' ? '为何需要此过程' : gt === 'SCREENING' ? '为何需要此筛查' : '达标意义'}
                      </p>
                    )}
                    <p className="text-sm text-gray-700 leading-relaxed bg-slate-50 rounded-lg px-4 py-3 border border-slate-100">
                      {mech.description.replace(/^【.+?】/, '').trim()}
                    </p>
                  </div>
                )}
              </section>

              <section>
                <div className="flex items-center gap-2 mb-2">
                  <RefreshCw className="w-3.5 h-3.5 text-gray-400" />
                  <h3 className="text-xs font-black text-gray-600 uppercase tracking-wide">检测机制</h3>
                </div>
                <div className="flex items-start gap-2 bg-blue-50 border border-blue-100 rounded-lg px-4 py-3">
                  <ArrowRight className="w-3.5 h-3.5 text-blue-500 mt-0.5 shrink-0" />
                  <p className="text-xs text-blue-800">{mech.schedule}</p>
                </div>
              </section>

              <section>
                <div className="flex items-center gap-2 mb-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-gray-400" />
                  <h3 className="text-xs font-black text-gray-600 uppercase tracking-wide">关闭条件</h3>
                </div>
                <div className="flex items-start gap-2 bg-emerald-50 border border-emerald-100 rounded-lg px-4 py-3">
                  <ArrowRight className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                  <p className="text-xs text-emerald-800">{mech.closeCondition}</p>
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  <span className="text-[10px] text-gray-400 mr-1">可接受证据：</span>
                  {mech.evidenceTypes.map(et => (
                    <span key={et} className="text-[10px] font-semibold px-2 py-0.5 bg-emerald-100 text-emerald-700 rounded-full">{et}</span>
                  ))}
                </div>
              </section>

              <section>
                <div className="flex items-center gap-2 mb-2">
                  <Zap className="w-3.5 h-3.5 text-gray-400" />
                  <h3 className="text-xs font-black text-gray-600 uppercase tracking-wide">逾期自动动作</h3>
                </div>
                <div className="flex items-start gap-2 bg-amber-50 border border-amber-100 rounded-lg px-4 py-3">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-500 mt-0.5 shrink-0" />
                  <p className="text-xs text-amber-800">{mech.autoAction}</p>
                </div>
              </section>

              <section>
                <div className="flex items-center gap-2 mb-2">
                  <Award className="w-3.5 h-3.5 text-gray-400" />
                  <h3 className="text-xs font-black text-gray-600 uppercase tracking-wide">KPI 贡献权重</h3>
                </div>
                <div className="flex items-center gap-3">
                  <div className="flex-1 bg-gray-100 rounded-full h-2">
                    <div
                      className={`h-2 rounded-full ${gtCfg.dot}`}
                      style={{ width: `${Math.min(100, (mech.kpiWeight / 3.0) * 100)}%` }}
                    />
                  </div>
                  <span className="text-sm font-black text-gray-700">{mech.kpiWeight}</span>
                  <span className="text-xs text-gray-400">/ 3.0</span>
                </div>
              </section>
            </>
          ) : (
            <p className="text-xs text-gray-400 italic">暂无机制说明</p>
          )}

          {/* Evidence / closure info */}
          {evidenceParsed && (
            <section>
              <div className="flex items-center gap-2 mb-2">
                <FileSearch className="w-3.5 h-3.5 text-emerald-500" />
                <h3 className="text-xs font-black text-emerald-600 uppercase tracking-wide">已有关闭记录</h3>
              </div>
              <div className="bg-emerald-50 border border-emerald-100 rounded-lg px-4 py-3 text-xs text-emerald-800 space-y-1">
                {Object.entries(evidenceParsed).map(([k, v]) => (
                  <div key={k}><span className="font-semibold">{k}：</span>{String(v)}</div>
                ))}
              </div>
            </section>
          )}

          {instance.exemptReason && (
            <section>
              <div className="flex items-center gap-2 mb-2">
                <ShieldOff className="w-3.5 h-3.5 text-slate-400" />
                <h3 className="text-xs font-black text-slate-500 uppercase tracking-wide">豁免原因</h3>
              </div>
              <p className="text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-lg px-4 py-3">{instance.exemptReason}</p>
            </section>
          )}
        </div>

        {/* Action footer */}
        {isActionable && (
          <div className="px-6 py-4 border-t border-gray-100 bg-gray-50">
            <p className="text-[10px] font-bold text-gray-400 mb-2 uppercase tracking-wide">操作此 Gap</p>
            <div className="flex gap-2">
              <button onClick={() => { onActionClose(instance); onClose(); }}
                className="flex-1 py-2 bg-emerald-600 text-white rounded-xl font-bold text-xs hover:bg-emerald-700 transition-colors">
                ✓ 关闭 Gap
              </button>
              <button onClick={() => { onActionEvidence(instance); onClose(); }}
                className="flex-1 py-2 bg-indigo-100 text-indigo-700 rounded-xl font-bold text-xs hover:bg-indigo-200 transition-colors">
                上传证据
              </button>
              <button onClick={() => { onActionExempt(instance); onClose(); }}
                className="px-3 py-2 bg-slate-100 text-slate-600 rounded-xl font-bold text-xs hover:bg-slate-200 transition-colors flex items-center gap-1">
                <ShieldOff className="w-3 h-3" />豁免
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

const MedCareGapPage: React.FC = () => {
  const [summary, setSummary]     = useState<CareGapEngineSummary | null>(null);
  const [instances, setInstances] = useState<CareGapEngineInstance[]>([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState('');

  const [statusFilter, setStatusFilter]     = useState<StatusFilter>('');
  const [gapTypeFilter, setGapTypeFilter]   = useState<GapTypeFilter>('');
  const [gapSearch, setGapSearch]           = useState('');
  const [patientSearch, setPatientSearch]   = useState('');
  const [chartGapFilter, setChartGapFilter] = useState<string | null>(null);
  const [activeTypeCard, setActiveTypeCard] = useState<GapType | null>(null);
  const [detailInst, setDetailInst]         = useState<CareGapEngineInstance | null>(null);

  const [closeModal, setCloseModal]   = useState<{ open: boolean; instance: CareGapEngineInstance | null }>({ open: false, instance: null });
  const [closeNote, setCloseNote]     = useState('');
  const [exemptModal, setExemptModal] = useState<{ open: boolean; instance: CareGapEngineInstance | null }>({ open: false, instance: null });
  const [exemptReason, setExemptReason] = useState(EXEMPT_REASONS[0]);
  const [waiverModal, setWaiverModal] = useState<{ open: boolean; instance: CareGapEngineInstance | null }>({ open: false, instance: null });
  const [waiverType, setWaiverType] = useState(WAIVER_TYPES[0].value);
  const [waiverReason, setWaiverReason] = useState('');
  const [waiverExpiryDate, setWaiverExpiryDate] = useState('');
  const [evidenceModal, setEvidenceModal] = useState<{ open: boolean; instance: CareGapEngineInstance | null }>({ open: false, instance: null });
  const [evidenceType, setEvidenceType] = useState(EVIDENCE_TYPES[0].value);
  const [evidenceUrl, setEvidenceUrl]   = useState('');
  const [dispatchModal, setDispatchModal] = useState<{ open: boolean; instance: CareGapEngineInstance | null }>({ open: false, instance: null });
  const [doctorOptions, setDoctorOptions] = useState<DoctorProfile[]>([]);
  const [selectedDoctorKey, setSelectedDoctorKey] = useState('');
  const [dispatching, setDispatching] = useState(false);
  const [bulkAction, setBulkAction] = useState<'' | 'auto-close' | 'check-overdue' | 're-evaluate'>('');

  const { toasts, show: showToast } = useToast();

  const reload = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [s, i] = await Promise.all([getCareGapEngineSummary(), getCareGapEngineInstances()]);
      setSummary(s);
      setInstances(i);
    } catch (e: any) {
      setError(e.message || '加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);

  // ── Gap type statistics ────────────────────────────────────────────────────

  const typeStats: Array<{ gapType: GapType; overdue: number; due: number; closed: number }> =
    (['PROCESS', 'SCREENING', 'OUTCOME', 'CLOSURE'] as GapType[]).map(gt => {
      const group = instances.filter(i => inferGapType(i.gapCode) === gt);
      return {
        gapType: gt,
        overdue: group.filter(i => normalizeStatus(i.status) === 'OVERDUE').length as number,
        due:     group.filter(i => normalizeStatus(i.status) === 'DUE').length as number,
        closed:  group.filter(i => normalizeStatus(i.status) === 'CLOSED').length as number,
      };
    });

  // ── Chart data ─────────────────────────────────────────────────────────────

  type ChartRow = {
    gapCode: string; name: string; category: DiseaseCategory; gapType: GapType;
    逾期: number; 待处理: number; 已关闭: number; _isSpacer?: boolean;
  };

  const GAP_SHORT_NAME: Record<string, string> = {
    HTN_BP_CTRL:               '血压达标',
    HTN_BP_MEAS_Q3:            '季度血压测量',
    HTN_MED_ADHERENCE:         '降压药依从',
    HTN_RENAL_MONITOR:         '肾功能监测',
    HTN_CV_RISK_ANNUAL:        '心血管风险评估',
    HTN_ECG_ANNUAL:            '年度心电图',
    HTN_URINE_Q6:              '尿蛋白检测',
    HTN_CLOSURE_EDU_FOLLOWUP:  '血压教育回访',
    DM_HBA1C_CTRL:             'HbA1c达标',
    DM_HBA1C_Q3:               '季度HbA1c',
    DM_LIPID_ANNUAL:           '年度血脂',
    DM_BLOOD_GLUCOSE_SELF:     '血糖自监',
    DM_FOOT_EXAM_ANNUAL:       '年度足检',
    DM_WEIGHT_MONITOR:         '体重管理',
    COMBO_FOLLOW_Q3:           '季度综合随访',
    COMBO_ANNUAL_REVIEW:       '年度综合评估',
    COMBO_CLOSURE_POST_REF:    '转诊后回访',
    // V25 真实 gapCode
    HTN_BP_MEAS_Q1:            '年度血压评估',
    HTN_ANTIHYP_REVIEW:        '降压方案审查',
    HTN_ANTIHYP_ADHERE:        '降压药依从',
    HTN_LIFESTYLE:             '生活方式宣教',
    HTN_DIET_ASSESS:           '饮食评估',
    HTN_SMOKE_SCREEN:          '吸烟筛查',
    HTN_CARDIO_RISK:           '心血管风险评估',
    DM_HBA1C_Q1:               '年度HbA1c评估',
    DM_FPG_MEAS:               '空腹血糖监测',
    DM_INSULIN_REVIEW:         '胰岛素方案复查',
    DM_MED_ADHERE:             '降糖药依从',
    DM_FOOT_EXAM:              '足部检查',
    DM_EYE_EXAM:               '眼底检查',
    DM_RENAL_FUNC:             '肾功能检测',
    DM_LDL_CTRL:               'LDL达标',
    DM_BP_CTRL:                '糖尿病血压达标',
    DM_DIET_COUNSEL:           '饮食宣教',
    DM_EXERCISE:               '运动处方',
    DM_EDU:                    '糖尿病自我管理教育',
    COMBO_CHRONIC_MGMT:        '高血压+糖尿病综合管理',
    // V21 旧格式
    'CG-HTN-01':  '季度随访',
    'CG-HTN-02':  '血压自测',
    'CG-HTN-03':  '血压达标评估',
    'CG-DM-01':   'HbA1c检测',
    'CG-MED-01':  '用药依从',
    'CG-FU-01':   '随访完成率',
  };

  const baseRows: ChartRow[] = (summary?.byGapCode ?? []).map(g => ({
    gapCode: g.gapCode,
    name: GAP_SHORT_NAME[g.gapCode] ?? g.gapName,
    category: inferDisease(g.gapCode),
    gapType: inferGapType(g.gapCode),
    逾期: g.overdue,
    待处理: Math.max(0, g.total - g.overdue - g.closed),
    已关闭: g.closed,
  }));

  const ORDER: DiseaseCategory[] = ['HTN', 'DM', 'COMBO'];
  const sorted = [...baseRows].sort((a, b) => ORDER.indexOf(a.category) - ORDER.indexOf(b.category));
  const chartData: ChartRow[] = [];
  let lastCat: DiseaseCategory | null = null;
  sorted.forEach(row => {
    if (lastCat !== null && lastCat !== row.category) {
      chartData.push({ gapCode: `spacer_${row.category}`, name: '', category: row.category, gapType: 'PROCESS', 逾期: 0, 待处理: 0, 已关闭: 0, _isSpacer: true });
    }
    chartData.push(row);
    lastCat = row.category;
  });

  // ── Filtered instances ─────────────────────────────────────────────────────

  const filteredInstances = instances.filter(i => {
    const normStatus  = normalizeStatus(i.status);
    const statusOk    = !statusFilter    || normStatus === statusFilter;
    const gapTypeOk   = !gapTypeFilter   || inferGapType(i.gapCode) === gapTypeFilter;
    const typeCardOk  = !activeTypeCard  || inferGapType(i.gapCode) === activeTypeCard;
    const gapOk       = !gapSearch       || i.gapCode.toLowerCase().includes(gapSearch.toLowerCase()) || i.gapName.includes(gapSearch);
    const chartGapOk  = !chartGapFilter  || i.gapCode === chartGapFilter;
    const patientOk   = !patientSearch   || i.patientName.includes(patientSearch);
    return statusOk && gapTypeOk && typeCardOk && gapOk && chartGapOk && patientOk;
  });

  // ── Action handlers ────────────────────────────────────────────────────────

  const handleClose = async () => {
    const inst = closeModal.instance;
    if (!inst) return;
    try { await closeCareGapEngineInstance(inst.id, closeNote); }
    catch { setInstances(prev => prev.map(i => i.id === inst.id ? { ...i, status: 'CLOSED' as const } : i)); }
    showToast(`已关闭 ${inst.patientName} 的 ${inst.gapName}`);
    setCloseModal({ open: false, instance: null }); setCloseNote('');
    await reload();
  };

  const handleExempt = async () => {
    const inst = exemptModal.instance;
    if (!inst) return;
    if (!exemptReason.trim()) { showToast('豁免原因不能为空', 'error'); return; }
    try { await exemptCareGapEngineInstance(inst.id, exemptReason); }
    catch { setInstances(prev => prev.map(i => i.id === inst.id ? { ...i, status: 'EXEMPT' as const, exemptReason } : i)); }
    showToast(`已豁免 ${inst.patientName} 的 ${inst.gapName}`);
    setExemptModal({ open: false, instance: null }); setExemptReason(EXEMPT_REASONS[0]);
    await reload();
  };

  const handleWaiver = async () => {
    const inst = waiverModal.instance;
    if (!inst) return;
    if (!waiverType.trim() || !waiverReason.trim()) {
      showToast('豁免类型和原因不能为空', 'error');
      return;
    }
    try {
      await waiveCareGapEngineInstance(inst.id, waiverType, waiverReason, waiverExpiryDate || undefined);
      showToast(`已豁免 ${inst.patientName} 的 ${inst.gapName}`);
      setWaiverModal({ open: false, instance: null });
      setWaiverType(WAIVER_TYPES[0].value);
      setWaiverReason('');
      setWaiverExpiryDate('');
      await reload();
    } catch (e: any) {
      showToast(e?.message || '豁免失败', 'error');
    }
  };

  const handleEvidence = async () => {
    const inst = evidenceModal.instance;
    if (!inst) return;
    if (!evidenceUrl.trim()) { showToast('证据 URL 不能为空', 'error'); return; }
    try { await addCareGapEvidence(inst.id, evidenceType, evidenceUrl); } catch { /* optimistic */ }
    showToast(`已上传证据（${evidenceType}）`);
    setEvidenceModal({ open: false, instance: null });
    setEvidenceType(EVIDENCE_TYPES[0].value); setEvidenceUrl('');
    await reload();
  };

  const openDispatchModal = async (inst: CareGapEngineInstance) => {
    try {
      const doctors = doctorOptions.length > 0 ? doctorOptions : await getDoctors();
      if (doctorOptions.length === 0) {
        setDoctorOptions(doctors);
      }
      setSelectedDoctorKey(doctors[0]?.doctorKey ?? '');
      setDispatchModal({ open: true, instance: inst });
    } catch (e: any) {
      showToast(e?.message || '医生列表加载失败', 'error');
    }
  };

  const handleDispatch = async () => {
    const inst = dispatchModal.instance;
    if (!inst) return;
    if (!selectedDoctorKey) {
      showToast('请先选择派发医生', 'error');
      return;
    }
    try {
      setDispatching(true);
      const result = await dispatchCareGapInstance(inst.id, { doctorKey: selectedDoctorKey });
      showToast(`已派发：随访#${result.followupTaskId}，患者任务#${result.profileTaskId}`);
      setDispatchModal({ open: false, instance: null });
      await reload();
    } catch (e: any) {
      showToast(e?.message || '派发失败', 'error');
    } finally {
      setDispatching(false);
    }
  };

  const runBulkAction = async (
    action: 'auto-close' | 'check-overdue' | 're-evaluate',
    confirmText: string,
  ) => {
    if (!window.confirm(confirmText)) return;
    setBulkAction(action);
    try {
      if (action === 'auto-close') {
        const result = await autoCloseCareGapInstances();
        showToast(result.closed > 0 ? `批量自动关闭完成，处理 ${result.closed} 条` : '当前无待自动关闭项');
      } else if (action === 'check-overdue') {
        const result = await checkCareGapOverdue();
        showToast(result.transitioned > 0 ? `逾期检查完成，处理 ${result.transitioned} 条` : '当前无待逾期转换项');
      } else {
        const result = await reEvaluateCareGapTriggers();
        showToast(result.promoted > 0 ? `重新评估完成，处理 ${result.promoted} 条` : '当前无待处理触发器');
      }
      await reload();
    } catch (e: any) {
      showToast(e?.message || '批处理失败', 'error');
    } finally {
      setBulkAction('');
    }
  };

  // ── Y-axis custom tick: dot RIGHT of text, no overlap ─────────────────────
  // Layout: [disease-group-label?] ... [gap-name-text][●dot]
  // text textAnchor="end" at x-18, dot at cx=x-6 → 12px gap between text end and dot

  const renderYTick = ({ x, y, payload }: { x: number; y: number; payload: { value: string; index: number } }) => {
    const row = chartData[payload.index];
    if (!row || row._isSpacer) return <g key={`spacer-${payload.index}`} />;

    const disease = DISEASE_CFG[row.category];
    const dotHex = GAP_TYPE_CFG[row.gapType].dotHex;

    const isFirstInGroup = payload.index === 0
      || chartData[payload.index - 1]?._isSpacer
      || chartData[payload.index - 1]?.category !== row.category;

    return (
      <g key={`tick-${row.gapCode}`}>
        {isFirstInGroup && (
          <text x={x - 195} y={y - 9} textAnchor="start" fontSize={10} fontWeight="700" fill={disease.textHex}>
            {disease.label}
          </text>
        )}
        {/* Gap name text — ends at x-18, leaving room for the dot */}
        <text x={x - 18} y={y + 4} textAnchor="end" fontSize={11} fill="#374151">
          {payload.value}
        </text>
        {/* Gap-type dot — at x-7, clearly separated from text */}
        <circle cx={x - 7} cy={y} r={4} fill={dotHex} />
      </g>
    );
  };

  // ──────────────────────────────────────────────────────────────────────────

  if (loading) return <LoadingView text="正在加载统计/图表" />;
  if (error) return <ErrorView text="统计/图表加载失败，请刷新重试" />;
  if (!summary && instances.length === 0) return <EmptyView text={EMPTY_MESSAGES.admin.stats} />;

  const totalFiltered = activeTypeCard
    ? instances.filter(i => inferGapType(i.gapCode) === activeTypeCard).length
    : null;

  return (
    <div className="p-6 space-y-5">
      <ToastStack toasts={toasts} />

      {/* Detail Drawer */}
      {detailInst && (
        <DetailDrawer
          instance={detailInst}
          onClose={() => setDetailInst(null)}
          onActionClose={inst => { setCloseModal({ open: true, instance: inst }); setCloseNote(''); }}
          onActionExempt={inst => {
            setWaiverModal({ open: true, instance: inst });
            setWaiverType(WAIVER_TYPES[0].value);
            setWaiverReason('');
            setWaiverExpiryDate('');
          }}
          onActionEvidence={inst => { setEvidenceModal({ open: true, instance: inst }); setEvidenceUrl(''); setEvidenceType(EVIDENCE_TYPES[0].value); }}
        />
      )}

      {/* ── Header ── */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-black text-gray-900">Care Gap 看板</h1>
            <DataLevelBadge level="real" />
          </div>
          <p className="text-sm text-gray-500 mt-0.5">医疗行为缺口监控 · 关闭率分析 · 工单驱动</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => runBulkAction('check-overdue', '确认执行逾期检查？系统将把到期未处理的实例转为逾期，并触发对应动作。')}
            disabled={bulkAction !== ''}
            className="flex items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-700 transition-colors hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {bulkAction === 'check-overdue' ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <AlertTriangle className="h-3.5 w-3.5" />}
            逾期检查
          </button>
          <button
            onClick={() => runBulkAction('auto-close', '确认执行批量自动关闭？系统会扫描已满足关闭条件的缺口实例并覆盖当期结果。')}
            disabled={bulkAction !== ''}
            className="flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 transition-colors hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {bulkAction === 'auto-close' ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
            批量自动关闭
          </button>
          <button
            onClick={() => runBulkAction('re-evaluate', '确认重新评估触发器？系统会重扫当前待处理实例，空结果会直接提示无待处理项。')}
            disabled={bulkAction !== ''}
            className="flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 transition-colors hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {bulkAction === 're-evaluate' ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Zap className="h-3.5 w-3.5" />}
            重新评估触发
          </button>
          <button onClick={reload}
            className="flex items-center gap-1.5 rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-bold text-gray-600 transition-colors hover:bg-gray-200">
            <RefreshCw className="w-3.5 h-3.5" /> 刷新
          </button>
        </div>
      </div>

      {/* ── Concept Banner ── */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl px-5 py-3">
        <p className="text-xs font-black text-slate-600 mb-1.5">什么是 CARE GAP？</p>
        <p className="text-xs text-slate-500 mb-3">
          CARE GAP 是"应当发生但未发生"的医疗行为缺口。系统自动识别每位参保人的缺口，生成工单驱动家医干预；<strong>一张工单可同时关闭多个 Gap</strong>。点击列表中的<strong>详情</strong>可查看每个 Gap 的完整运行机制。
        </p>
        <div className="grid grid-cols-4 gap-2">
          {(['PROCESS', 'SCREENING', 'OUTCOME', 'CLOSURE'] as GapType[]).map(gt => {
            const cfg = GAP_TYPE_CFG[gt]; const Icon = cfg.Icon;
            return (
              <div key={gt} className={`rounded-lg border ${cfg.bg} ${cfg.border} px-3 py-2 flex items-start gap-2`}>
                <Icon className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${cfg.text}`} />
                <div>
                  <p className={`text-xs font-bold ${cfg.text}`}>{cfg.label}型</p>
                  <p className="text-[10px] text-slate-500">{cfg.sublabel}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── KPI Row ── */}
      {summary && (
        <div className="grid grid-cols-4 gap-4">
          {[
            { label: '总 Gap 实例',  value: summary.total,           accent: 'text-slate-700',   sub: '当前周期' },
            { label: '待处理 DUE',   value: summary.due,             accent: 'text-blue-600',    sub: '需在期限内完成' },
            { label: '逾期 OVERDUE', value: summary.overdue,         accent: 'text-red-600',     sub: '需立即处理' },
            { label: '本月关闭率',   value: `${summary.closeRate}%`, accent: 'text-emerald-600', sub: '目标 ≥ 70%' },
          ].map(c => (
            <div key={c.label} className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
              <p className={`text-2xl font-black ${c.accent}`}>{c.value}</p>
              <p className="text-xs font-bold text-gray-500 mt-1">{c.label}</p>
              <p className="text-xs text-gray-400 mt-0.5">{c.sub}</p>
            </div>
          ))}
        </div>
      )}

      {/* ── Gap Type Cards + Chart ── */}
      <div className="grid grid-cols-[280px_1fr] gap-4 items-start">

        {/* Left: type cards */}
        <div className="space-y-2">
          <p className="text-xs font-black text-gray-500 mb-1 px-1">按 Gap 类型筛选</p>
          {typeStats.map(ts => (
            <GapTypeCard
              key={ts.gapType}
              gapType={ts.gapType}
              overdue={ts.overdue}
              due={ts.due}
              closed={ts.closed}
              active={activeTypeCard === ts.gapType}
              onClick={() => {
                setActiveTypeCard(prev => prev === ts.gapType ? null : ts.gapType);
                setGapTypeFilter(prev => (prev === ts.gapType ? '' : ts.gapType) as GapTypeFilter);
              }}
            />
          ))}
          {activeTypeCard && (
            <button onClick={() => { setActiveTypeCard(null); setGapTypeFilter(''); }}
              className="w-full text-xs text-gray-500 underline text-center py-1 hover:text-gray-700">
              清除筛选
            </button>
          )}
        </div>

        {/* Right: chart */}
        <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-1">
            <div>
              <h2 className="text-sm font-black text-gray-700">各 Gap 的实例分布</h2>
              <p className="text-xs text-gray-400">横轴 = 实例数量（个）；点击条形可筛选下方列表</p>
            </div>
            {chartGapFilter && (
              <span className="flex items-center gap-1 px-2 py-1 bg-blue-50 text-blue-700 text-xs font-semibold rounded-full">
                筛选：{chartGapFilter}
                <button onClick={() => setChartGapFilter(null)}><X className="w-3 h-3" /></button>
              </span>
            )}
          </div>

          {/* Legend — two rows: bar colors + gap type dots */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mb-3">
            <div className="flex items-center gap-3">
              {[
                { color: '#ef4444', label: '逾期' },
                { color: '#3b82f6', label: '待处理' },
                { color: '#10b981', label: '已关闭' },
              ].map(l => (
                <div key={l.label} className="flex items-center gap-1">
                  <div className="w-2.5 h-2.5 rounded-sm" style={{ background: l.color }} />
                  <span className="text-xs text-gray-500">{l.label}</span>
                </div>
              ))}
            </div>
            <div className="w-px h-3 bg-gray-200 mx-1" />
            <div className="flex items-center gap-3">
              {(['PROCESS', 'SCREENING', 'OUTCOME', 'CLOSURE'] as GapType[]).map(gt => (
                <div key={gt} className="flex items-center gap-1.5">
                  <div className={`w-2.5 h-2.5 rounded-full ${GAP_TYPE_CFG[gt].dot}`} />
                  <span className="text-xs text-gray-400">{GAP_TYPE_CFG[gt].label}</span>
                </div>
              ))}
              <span className="text-[10px] text-gray-300 ml-1">← Y轴右侧圆点</span>
            </div>
          </div>

          {chartData.filter(r => !r._isSpacer).length === 0 ? (
            <div className="flex items-center justify-center h-24 text-sm text-gray-400">暂无数据</div>
          ) : (
            <ResponsiveContainer width="100%" height={Math.max(300, chartData.length * 34 + 20)}>
              <BarChart
                layout="vertical"
                data={chartData}
                margin={{ top: 4, right: 40, left: 200, bottom: 4 }}
                onClick={(data: { activePayload?: Array<{ payload: ChartRow }> }) => {
                  const row = data?.activePayload?.[0]?.payload;
                  if (!row || row._isSpacer) return;
                  setChartGapFilter(prev => prev === row.gapCode ? null : row.gapCode);
                }}
                style={{ cursor: 'pointer' }}
              >
                <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false}
                  label={{ value: '实例数量（个）', position: 'insideBottomRight', offset: -8, fontSize: 10, fill: '#9ca3af' }} />
                <YAxis type="category" dataKey="name" tick={renderYTick as any} width={200} interval={0} />
                <Tooltip
                  formatter={(val: number, name: string) => [val, name]}
                  labelFormatter={(label: string) => {
                    const row = chartData.find(r => r.name === label);
                    return row ? `${DISEASE_CFG[row.category].label} · ${GAP_TYPE_CFG[row.gapType].label}型` : label;
                  }}
                />
                <Bar dataKey="逾期" fill="#ef4444" radius={[0, 3, 3, 0]} maxBarSize={16}>
                  {chartData.map((g, i) => (
                    <Cell key={i} fill={g._isSpacer ? 'transparent' : chartGapFilter === g.gapCode ? '#b91c1c' : '#ef4444'}
                      opacity={g._isSpacer ? 0 : (chartGapFilter && chartGapFilter !== g.gapCode ? 0.35 : 1)} />
                  ))}
                </Bar>
                <Bar dataKey="待处理" fill="#3b82f6" radius={[0, 3, 3, 0]} maxBarSize={16}>
                  {chartData.map((g, i) => (
                    <Cell key={i} fill={g._isSpacer ? 'transparent' : chartGapFilter === g.gapCode ? '#1d4ed8' : '#3b82f6'}
                      opacity={g._isSpacer ? 0 : (chartGapFilter && chartGapFilter !== g.gapCode ? 0.35 : 1)} />
                  ))}
                </Bar>
                <Bar dataKey="已关闭" fill="#10b981" radius={[0, 3, 3, 0]} maxBarSize={16}>
                  {chartData.map((g, i) => (
                    <Cell key={i} fill={g._isSpacer ? 'transparent' : chartGapFilter === g.gapCode ? '#047857' : '#10b981'}
                      opacity={g._isSpacer ? 0 : (chartGapFilter && chartGapFilter !== g.gapCode ? 0.35 : 1)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* ── Instance List ── */}
      <div className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-black text-gray-700">
            Gap 实例列表
            {activeTypeCard && (
              <span className={`ml-2 text-xs font-bold px-2 py-0.5 rounded-full ${GAP_TYPE_CFG[activeTypeCard].bg} ${GAP_TYPE_CFG[activeTypeCard].text}`}>
                {GAP_TYPE_CFG[activeTypeCard].label}
              </span>
            )}
            {totalFiltered !== null && (
              <span className="ml-2 text-xs text-gray-400 font-normal">共 {totalFiltered} 个</span>
            )}
          </h2>
          {chartGapFilter && (
            <span className="flex items-center gap-1 px-2 py-1 bg-blue-50 text-blue-700 text-xs font-semibold rounded-full">
              图表筛选：{chartGapFilter}
              <button onClick={() => setChartGapFilter(null)}><X className="w-3 h-3" /></button>
            </span>
          )}
        </div>

        {/* Filter toolbar */}
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <div className="relative">
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value as StatusFilter)}
              className="appearance-none border border-gray-200 rounded-lg pl-3 pr-8 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200">
              <option value="">全部状态</option>
              <option value="DUE">待处理 DUE</option>
              <option value="OVERDUE">逾期 OVERDUE</option>
              <option value="CLOSED">已关闭</option>
              <option value="EXEMPT">已豁免</option>
              <option value="WAIVED">已豁免</option>
            </select>
            <ChevronDown className="absolute right-2.5 top-2.5 w-4 h-4 text-gray-400 pointer-events-none" />
          </div>
          <div className="relative">
            <select value={gapTypeFilter}
              onChange={e => { setGapTypeFilter(e.target.value as GapTypeFilter); setActiveTypeCard(e.target.value as GapType || null); }}
              className="appearance-none border border-gray-200 rounded-lg pl-3 pr-8 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200">
              <option value="">全部类型</option>
              <option value="PROCESS">过程型</option>
              <option value="SCREENING">检查型</option>
              <option value="OUTCOME">结果型</option>
              <option value="CLOSURE">闭环型</option>
            </select>
            <ChevronDown className="absolute right-2.5 top-2.5 w-4 h-4 text-gray-400 pointer-events-none" />
          </div>
          <div className="relative">
            <FileSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input type="text" value={gapSearch} onChange={e => setGapSearch(e.target.value)}
              placeholder="搜索 Gap 代码或名称"
              className="pl-9 pr-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-200 w-48" />
            {gapSearch && (
              <button onClick={() => setGapSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="relative">
            <Eye className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input type="text" value={patientSearch} onChange={e => setPatientSearch(e.target.value)}
              placeholder="按患者姓名筛选"
              className="pl-9 pr-3 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-200 w-36" />
            {patientSearch && (
              <button onClick={() => setPatientSearch('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <span className="text-xs text-gray-400">共 {filteredInstances.length} 条</span>
          <button
            onClick={() => {
              try {
                const raw = localStorage.getItem('gryby_metric_result_li_mother');
                if (!raw) { showToast('未扫描到证据数据', 'error'); return; }
                const data = JSON.parse(raw);
                const codes: string[] = data.evidenceFor ?? [];
                if (codes.length === 0) { showToast('证据中无关联 Gap 代码', 'error'); return; }
                let closedCount = 0;
                setInstances(prev => prev.map(inst => {
                  if (codes.includes(inst.gapCode) && (normalizeStatus(inst.status) === 'OVERDUE' || normalizeStatus(inst.status) === 'DUE')) {
                    closedCount++;
                    return { ...inst, status: 'CLOSED' as const };
                  }
                  return inst;
                }));
                showToast(`已扫描到 ${codes.length} 条 CARE GAP 证据，${closedCount} 条状态已更新`);
              } catch {
                showToast('证据数据解析失败', 'error');
              }
            }}
            className="ml-auto flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            扫描证据
          </button>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100">
                <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 bg-gray-50">居民</th>
                <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 bg-gray-50">Gap 类型</th>
                <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 bg-gray-50">Gap 名称</th>
                <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 bg-gray-50">状态</th>
                <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 bg-gray-50">截止日期</th>
                <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 bg-gray-50">团队</th>
                <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 bg-gray-50">操作</th>
              </tr>
            </thead>
            <tbody>
              {filteredInstances.length === 0 ? (
                <tr><td colSpan={7}>
                  <div className="flex items-center justify-center h-20 text-sm text-gray-400">暂无数据</div>
                </td></tr>
              ) : filteredInstances.map(inst => {
                const normInstSt = normalizeStatus(inst.status);
                const st = STATUS_CFG[inst.status] ?? STATUS_CFG[normInstSt] ?? { label: inst.status, cls: 'bg-gray-100 text-gray-600' };
                const gt = inferGapType(inst.gapCode);
                const gtCfg = GAP_TYPE_CFG[gt];
                const isActionable = normInstSt === 'DUE' || normInstSt === 'OVERDUE';
                return (
                  <tr key={inst.id} className="border-b border-gray-50 hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-bold text-gray-900">{inst.patientName}</div>
                      <div className="text-xs text-gray-400 font-mono">{inst.personaKey}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full ${gtCfg.bg} ${gtCfg.text}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${gtCfg.dot} shrink-0`} />
                        {gtCfg.label}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-gray-700">{inst.gapName}</div>
                      <div className="text-[10px] font-mono text-gray-400 mt-0.5">{inst.gapCode}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${st.cls}`}>{st.label}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs font-semibold ${normInstSt === 'OVERDUE' ? 'text-red-600' : 'text-gray-600'}`}>
                        {inst.dueDate}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-600">{inst.teamName ?? '—'}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {/* Detail button — always visible */}
                        <button onClick={() => setDetailInst(inst)}
                          className="px-2 py-1 text-[10px] font-bold bg-gray-100 text-gray-600 rounded hover:bg-gray-200 flex items-center gap-0.5">
                          <Eye className="w-3 h-3" />详情
                        </button>
                        {isActionable && (
                          <>
                            <button onClick={() => { setCloseModal({ open: true, instance: inst }); setCloseNote(''); }}
                              className="px-2 py-1 text-[10px] font-bold bg-emerald-100 text-emerald-700 rounded hover:bg-emerald-200">
                              关闭
                            </button>
                            <button onClick={() => {
                              setWaiverModal({ open: true, instance: inst });
                              setWaiverType(WAIVER_TYPES[0].value);
                              setWaiverReason('');
                              setWaiverExpiryDate('');
                            }}
                              className="px-2 py-1 text-[10px] font-bold bg-slate-100 text-slate-600 rounded hover:bg-slate-200 flex items-center gap-0.5">
                              <ShieldOff className="w-3 h-3" />豁免
                            </button>
                            <button onClick={() => { setEvidenceModal({ open: true, instance: inst }); setEvidenceUrl(''); setEvidenceType(EVIDENCE_TYPES[0].value); }}
                              className="px-2 py-1 text-[10px] font-bold bg-indigo-100 text-indigo-700 rounded hover:bg-indigo-200">
                              证据
                            </button>
                            <button onClick={() => openDispatchModal(inst)}
                              className="px-2 py-1 text-[10px] font-bold bg-blue-100 text-blue-700 rounded hover:bg-blue-200">
                              派发
                            </button>
                          </>
                        )}
                        {!isActionable && (
                          <span className="text-xs text-gray-400">
                            {normInstSt === 'CLOSED' ? '已完成' : normInstSt === 'EXEMPT' ? `豁免` : '只读'}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Modal: Close ── */}
      {closeModal.open && closeModal.instance && (
        <ModalBackdrop onClose={() => setCloseModal({ open: false, instance: null })}>
          <div className="bg-white rounded-2xl shadow-2xl w-80 p-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-black text-gray-900">确认关闭</h3>
              <button onClick={() => setCloseModal({ open: false, instance: null })}><X className="w-5 h-5 text-gray-400 hover:text-gray-700" /></button>
            </div>
            <p className="text-sm text-gray-500 mb-3">
              居民：<span className="font-semibold text-gray-800">{closeModal.instance.patientName}</span>
              &nbsp;·&nbsp;<span className="text-gray-700">{closeModal.instance.gapName}</span>
            </p>
            <label className="block text-xs font-bold text-gray-500 mb-1">关闭备注（可选）</label>
            <textarea value={closeNote} onChange={e => setCloseNote(e.target.value)}
              placeholder="例如：已完成诊室血压测量，SBP 128 mmHg" rows={3}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-emerald-200 mb-4" />
            <div className="flex gap-3">
              <button onClick={handleClose} className="flex-1 py-2 bg-emerald-600 text-white rounded-xl font-bold text-sm hover:bg-emerald-700">确认关闭</button>
              <button onClick={() => setCloseModal({ open: false, instance: null })} className="flex-1 py-2 bg-slate-100 text-slate-600 rounded-xl font-bold text-sm hover:bg-slate-200">取消</button>
            </div>
          </div>
        </ModalBackdrop>
      )}

      {/* ── Modal: Exempt ── */}
      {exemptModal.open && exemptModal.instance && (
        <ModalBackdrop onClose={() => setExemptModal({ open: false, instance: null })}>
          <div className="bg-white rounded-2xl shadow-2xl w-80 p-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-black text-gray-900">豁免确认</h3>
              <button onClick={() => setExemptModal({ open: false, instance: null })}><X className="w-5 h-5 text-gray-400 hover:text-gray-700" /></button>
            </div>
            <p className="text-sm text-gray-500 mb-4">
              居民：<span className="font-semibold text-gray-800">{exemptModal.instance.patientName}</span>
              &nbsp;·&nbsp;<span className="text-gray-700">{exemptModal.instance.gapName}</span>
            </p>
            <label className="block text-xs font-bold text-gray-500 mb-1">豁免原因 <span className="text-red-500">*</span></label>
            <div className="relative mb-2">
              <select value={exemptReason} onChange={e => setExemptReason(e.target.value)}
                className="w-full appearance-none border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300 pr-8">
                {EXEMPT_REASONS.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
              <ChevronDown className="absolute right-2.5 top-2.5 w-4 h-4 text-gray-400 pointer-events-none" />
            </div>
            <div className="flex items-start gap-2 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2 mb-4">
              <AlertTriangle className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
              <p className="text-xs text-amber-700">豁免后标记为 EXEMPT，不再参与关闭率计算。</p>
            </div>
            <div className="flex gap-3">
              <button onClick={handleExempt} className="flex-1 py-2 bg-gray-700 text-white rounded-xl font-bold text-sm hover:bg-gray-900">确认豁免</button>
              <button onClick={() => setExemptModal({ open: false, instance: null })} className="flex-1 py-2 bg-slate-100 text-slate-600 rounded-xl font-bold text-sm hover:bg-slate-200">取消</button>
            </div>
          </div>
        </ModalBackdrop>
      )}

      {waiverModal.open && waiverModal.instance && (
        <ModalBackdrop onClose={() => setWaiverModal({ open: false, instance: null })}>
          <div className="w-96 rounded-2xl bg-white p-6 shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-black text-gray-900">豁免表单</h3>
              <button onClick={() => setWaiverModal({ open: false, instance: null })}><X className="w-5 h-5 text-gray-400 hover:text-gray-700" /></button>
            </div>
            <p className="mb-4 text-sm text-gray-500">
              居民：<span className="font-semibold text-gray-800">{waiverModal.instance.patientName}</span>
              &nbsp;·&nbsp;<span className="text-gray-700">{waiverModal.instance.gapName}</span>
            </p>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-gray-500">豁免类型 <span className="text-red-500">*</span></label>
                <div className="relative">
                  <select
                    value={waiverType}
                    onChange={e => setWaiverType(e.target.value)}
                    className="w-full appearance-none rounded-xl border border-gray-200 px-3 py-2 pr-8 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
                  >
                    {WAIVER_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-2.5 h-4 w-4 text-gray-400" />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-gray-500">豁免原因 <span className="text-red-500">*</span></label>
                <textarea
                  value={waiverReason}
                  onChange={e => setWaiverReason(e.target.value)}
                  rows={3}
                  placeholder="请填写本次豁免原因，用于审计留痕"
                  className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-gray-500">失效日期（可选）</label>
                <input
                  type="date"
                  value={waiverExpiryDate}
                  onChange={e => setWaiverExpiryDate(e.target.value)}
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
                />
              </div>
            </div>
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-100 bg-amber-50 px-3 py-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
              <p className="text-xs text-amber-700">豁免会将实例标记为 WAIVED，并从当前绩效口径中排除。</p>
            </div>
            <div className="mt-5 flex gap-3">
              <button onClick={handleWaiver} className="flex-1 rounded-xl bg-slate-800 py-2 text-sm font-bold text-white hover:bg-slate-900">确认豁免</button>
              <button onClick={() => setWaiverModal({ open: false, instance: null })} className="flex-1 rounded-xl bg-slate-100 py-2 text-sm font-bold text-slate-600 hover:bg-slate-200">取消</button>
            </div>
          </div>
        </ModalBackdrop>
      )}

      {/* ── Modal: Evidence ── */}
      {evidenceModal.open && evidenceModal.instance && (
        <ModalBackdrop onClose={() => setEvidenceModal({ open: false, instance: null })}>
          <div className="bg-white rounded-2xl shadow-2xl w-96 p-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-black text-gray-900">上传证据</h3>
              <button onClick={() => setEvidenceModal({ open: false, instance: null })}><X className="w-5 h-5 text-gray-400 hover:text-gray-700" /></button>
            </div>
            <p className="text-sm text-gray-500 mb-4">
              居民：<span className="font-semibold text-gray-800">{evidenceModal.instance.patientName}</span>
              &nbsp;·&nbsp;<span className="text-gray-700">{evidenceModal.instance.gapName}</span>
            </p>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">证据类型</label>
                <div className="relative">
                  <select value={evidenceType} onChange={e => setEvidenceType(e.target.value)}
                    className="w-full appearance-none border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300 pr-8">
                    {EVIDENCE_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                  <ChevronDown className="absolute right-2.5 top-2.5 w-4 h-4 text-gray-400 pointer-events-none" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 mb-1">
                  证据 URL / 记录编号 <span className="text-red-500">*</span>
                </label>
                <input type="text" value={evidenceUrl} onChange={e => setEvidenceUrl(e.target.value)}
                  placeholder="例如：LAB-2026-001 或报告链接"
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300" />
              </div>
            </div>
            <div className="flex gap-3 mt-5">
              <button onClick={handleEvidence} className="flex-1 py-2 bg-indigo-600 text-white rounded-xl font-bold text-sm hover:bg-indigo-700">确认上传</button>
              <button onClick={() => setEvidenceModal({ open: false, instance: null })} className="flex-1 py-2 bg-slate-100 text-slate-600 rounded-xl font-bold text-sm hover:bg-slate-200">取消</button>
            </div>
          </div>
        </ModalBackdrop>
      )}

      {dispatchModal.open && dispatchModal.instance && (
        <ModalBackdrop onClose={() => !dispatching && setDispatchModal({ open: false, instance: null })}>
          <div className="bg-white rounded-2xl shadow-2xl w-96 p-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-black text-gray-900">派发 Care Gap</h3>
              <button
                onClick={() => !dispatching && setDispatchModal({ open: false, instance: null })}
                disabled={dispatching}
              >
                <X className="w-5 h-5 text-gray-400 hover:text-gray-700" />
              </button>
            </div>
            <p className="text-sm text-gray-500 mb-4">
              居民：<span className="font-semibold text-gray-800">{dispatchModal.instance.patientName}</span>
              &nbsp;·&nbsp;<span className="text-gray-700">{dispatchModal.instance.gapName}</span>
            </p>
            <div>
              <label className="block text-xs font-bold text-gray-500 mb-1">
                派发医生 <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <select
                  value={selectedDoctorKey}
                  onChange={e => setSelectedDoctorKey(e.target.value)}
                  className="w-full appearance-none border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300 pr-8"
                >
                  <option value="">请选择医生</option>
                  {doctorOptions.map(doctor => (
                    <option key={doctor.doctorKey} value={doctor.doctorKey}>
                      {doctor.name} · {doctor.title}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-2.5 top-2.5 w-4 h-4 text-gray-400 pointer-events-none" />
              </div>
            </div>
            <div className="flex gap-3 mt-5">
              <button
                onClick={handleDispatch}
                disabled={dispatching || !selectedDoctorKey}
                className="flex-1 py-2 bg-blue-600 text-white rounded-xl font-bold text-sm hover:bg-blue-700 disabled:opacity-60"
              >
                {dispatching ? '派发中…' : '确认派发'}
              </button>
              <button
                onClick={() => setDispatchModal({ open: false, instance: null })}
                disabled={dispatching}
                className="flex-1 py-2 bg-slate-100 text-slate-600 rounded-xl font-bold text-sm hover:bg-slate-200 disabled:opacity-60"
              >
                取消
              </button>
            </div>
          </div>
        </ModalBackdrop>
      )}
    </div>
  );
};

export default MedCareGapPage;
