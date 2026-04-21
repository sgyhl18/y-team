import React, { useEffect, useMemo, useState } from 'react';
import {
  Search, X, ChevronRight, CheckCircle, Clock, AlertTriangle,
  Bell, Shield, Calendar, ArrowUpRight, Database, Cpu,
} from 'lucide-react';
import { getMilestoneTracker, type MilestoneTrackerRecord } from '../api';

// ─── Types ──────────────────────────────────────────────────────────────────

type MilestoneStatus = 'IN_PROGRESS' | 'NEAR_DEADLINE' | 'OVERDUE' | 'COMPLETED';
type SourceType = 'INSURANCE_DB' | 'PLATFORM_DB';
type EvidenceItemStatus = '已验收' | '待验收' | '缺失';
type Tier = 'QUEUE' | 'HIGH_RISK';

interface EvidenceItem {
  code: string;
  name: string;
  sourceType: SourceType;
  status: EvidenceItemStatus;
}

interface MilestonePatientRecord {
  id: number;
  name: string;
  personaKey: string;
  diseaseCode: string;
  diseaseName: string;
  diseaseColor: string;
  populationTag: string;
  tier: Tier;
  currentMilestoneId: string;
  currentMilestoneName: string;
  currentStepId: string;
  currentStepName: string;
  deadlineDays: number;
  enrolledDate: string;
  completedSteps: string[];
  evidenceStatus: EvidenceItem[];
  status: MilestoneStatus;
}

// ─── Disease filter config ─────────────────────────────────────────────────

const DISEASE_FILTERS = [
  { code: 'ALL', label: '全部' },
  { code: 'HTN', label: '高血压' },
  { code: 'DM', label: '糖尿病' },
  { code: 'CHD', label: '冠心病' },
  { code: 'COPD', label: '慢阻肺' },
  { code: 'STROKE', label: '脑卒中' },
  { code: 'HEALTHY', label: '健康成人' },
  { code: 'CHILDREN', label: '儿童' },
  { code: 'DEM', label: '认知障碍' },
  { code: 'HF', label: '心力衰竭' },
  { code: 'FX', label: '脆性骨折' },
  { code: 'CKD', label: '慢性肾脏病' },
  { code: 'SMI', label: '严重精神障碍' },
  { code: 'LUNG', label: '肺癌' },
  { code: 'CRC', label: '结直肠癌' },
  { code: 'GC', label: '胃癌' },
] as const;

const STATUS_FILTERS: { code: MilestoneStatus | 'ALL'; label: string }[] = [
  { code: 'ALL', label: '全部' },
  { code: 'IN_PROGRESS', label: '进行中' },
  { code: 'NEAR_DEADLINE', label: '即将超时' },
  { code: 'OVERDUE', label: '已超时' },
  { code: 'COMPLETED', label: '已完成' },
];

// ─── Mock patients ──────────────────────────────────────────────────────────

const MOCK_PATIENTS: MilestonePatientRecord[] = [
  // HTN x5
  {
    id: 1, name: '李阿姨', personaKey: 'li_mother', diseaseCode: 'HTN', diseaseName: '高血压', diseaseColor: 'red',
    populationTag: 'HN_HTN_G3_QUEUE', tier: 'QUEUE',
    currentMilestoneId: 'MS_HTN_02', currentMilestoneName: '30天规范用药', currentStepId: 'HTN_S03', currentStepName: '30天内出现降压药购药记录',
    deadlineDays: 12, enrolledDate: '2026-01-15', completedSteps: ['HTN_S01', 'HTN_S02'],
    evidenceStatus: [
      { code: 'EV_HTN_BASE_ASSESS', name: '首次评估', sourceType: 'PLATFORM_DB', status: '已验收' },
      { code: 'EV_HTN_DRUG_30D', name: '购药记录', sourceType: 'INSURANCE_DB', status: '待验收' },
    ],
    status: 'IN_PROGRESS',
  },
  {
    id: 2, name: '王建国', personaKey: 'wang_jg', diseaseCode: 'HTN', diseaseName: '高血压', diseaseColor: 'red',
    populationTag: 'HN_HTN_HIGH_RISK', tier: 'HIGH_RISK',
    currentMilestoneId: 'MS_HTN_01', currentMilestoneName: '入组评估与教育', currentStepId: 'HTN_S02', currentStepName: '完成高血压自我管理课程',
    deadlineDays: 3, enrolledDate: '2026-02-20', completedSteps: ['HTN_S01'],
    evidenceStatus: [
      { code: 'EV_HTN_BASE_ASSESS', name: '首次评估', sourceType: 'PLATFORM_DB', status: '已验收' },
      { code: 'EV_HTN_BP_MEASURE_7D', name: '7天血压打卡', sourceType: 'PLATFORM_DB', status: '缺失' },
    ],
    status: 'NEAR_DEADLINE',
  },
  {
    id: 3, name: '张德明', personaKey: 'zhang_dm', diseaseCode: 'HTN', diseaseName: '高血压', diseaseColor: 'red',
    populationTag: 'HN_HTN_G3_QUEUE', tier: 'QUEUE',
    currentMilestoneId: 'MS_HTN_03', currentMilestoneName: '90天关键检查补齐', currentStepId: 'HTN_S04', currentStepName: '90天内完成肾功能/电解质/血脂检查',
    deadlineDays: -5, enrolledDate: '2025-11-10', completedSteps: ['HTN_S01', 'HTN_S02', 'HTN_S03'],
    evidenceStatus: [
      { code: 'EV_HTN_LAB_BUNDLE_90D', name: '肾功能/血脂检查包', sourceType: 'INSURANCE_DB', status: '缺失' },
      { code: 'EV_HTN_FOLLOWUP_30D', name: '随访记录', sourceType: 'PLATFORM_DB', status: '待验收' },
    ],
    status: 'OVERDUE',
  },
  {
    id: 4, name: '周丽华', personaKey: 'zhou_lh', diseaseCode: 'HTN', diseaseName: '高血压', diseaseColor: 'red',
    populationTag: 'HN_HTN_G3_QUEUE', tier: 'QUEUE',
    currentMilestoneId: 'MS_HTN_03', currentMilestoneName: '90天关键检查补齐', currentStepId: 'HTN_S05', currentStepName: '90天内完成心电图检查',
    deadlineDays: 0, enrolledDate: '2025-12-01', completedSteps: ['HTN_S01', 'HTN_S02', 'HTN_S03', 'HTN_S04'],
    evidenceStatus: [
      { code: 'EV_HTN_ECG_90D', name: '心电图检查', sourceType: 'INSURANCE_DB', status: '已验收' },
      { code: 'EV_HTN_FOLLOWUP_30D', name: '随访记录', sourceType: 'PLATFORM_DB', status: '已验收' },
      { code: 'EV_HTN_LAB_BUNDLE_90D', name: '肾功能/血脂检查包', sourceType: 'INSURANCE_DB', status: '已验收' },
    ],
    status: 'COMPLETED',
  },
  {
    id: 5, name: '陈淑芬', personaKey: 'chen_sf', diseaseCode: 'HTN', diseaseName: '高血压', diseaseColor: 'red',
    populationTag: 'HN_HTN_HIGH_RISK', tier: 'HIGH_RISK',
    currentMilestoneId: 'MS_HTN_02', currentMilestoneName: '30天规范用药', currentStepId: 'HTN_S03', currentStepName: '30天内出现降压药购药记录',
    deadlineDays: -12, enrolledDate: '2026-01-05', completedSteps: ['HTN_S01', 'HTN_S02'],
    evidenceStatus: [
      { code: 'EV_HTN_DRUG_30D', name: '购药记录', sourceType: 'INSURANCE_DB', status: '缺失' },
    ],
    status: 'OVERDUE',
  },
  // DM x4
  {
    id: 6, name: '李长护', personaKey: 'li_father', diseaseCode: 'DM', diseaseName: '糖尿病', diseaseColor: 'orange',
    populationTag: 'HN_DM_COMP_QUEUE', tier: 'QUEUE',
    currentMilestoneId: 'MS_DM_02', currentMilestoneName: '90天用药与随访', currentStepId: 'DM_S03', currentStepName: '30天内出现降糖药购药记录',
    deadlineDays: 18, enrolledDate: '2026-02-01', completedSteps: ['DM_S01', 'DM_S02'],
    evidenceStatus: [
      { code: 'EV_DM_DRUG_SUPPLY_30D', name: '购药记录', sourceType: 'INSURANCE_DB', status: '待验收' },
      { code: 'EV_DM_BASE_ASSESS', name: '首次评估', sourceType: 'PLATFORM_DB', status: '已验收' },
    ],
    status: 'IN_PROGRESS',
  },
  {
    id: 7, name: '赵明远', personaKey: 'zhao_my', diseaseCode: 'DM', diseaseName: '糖尿病', diseaseColor: 'orange',
    populationTag: 'HN_DM_HIGH_RISK', tier: 'HIGH_RISK',
    currentMilestoneId: 'MS_DM_01', currentMilestoneName: '入组与首次评估', currentStepId: 'DM_S01', currentStepName: '完成首次评估',
    deadlineDays: 5, enrolledDate: '2026-02-25', completedSteps: [],
    evidenceStatus: [
      { code: 'EV_DM_BASE_ASSESS', name: '首次评估', sourceType: 'PLATFORM_DB', status: '缺失' },
    ],
    status: 'NEAR_DEADLINE',
  },
  {
    id: 8, name: '孙秀英', personaKey: 'sun_xy', diseaseCode: 'DM', diseaseName: '糖尿病', diseaseColor: 'orange',
    populationTag: 'HN_DM_COMP_QUEUE', tier: 'QUEUE',
    currentMilestoneId: 'MS_DM_03', currentMilestoneName: '180天关键检查补齐', currentStepId: 'DM_S04', currentStepName: '180天内完成糖化血红蛋白检测',
    deadlineDays: -3, enrolledDate: '2025-11-20', completedSteps: ['DM_S01', 'DM_S02', 'DM_S03'],
    evidenceStatus: [
      { code: 'EV_DM_HBA1C_180D', name: '糖化血红蛋白', sourceType: 'INSURANCE_DB', status: '缺失' },
      { code: 'EV_DM_EYE_180D', name: '眼底检查', sourceType: 'INSURANCE_DB', status: '待验收' },
    ],
    status: 'OVERDUE',
  },
  {
    id: 9, name: '钱慧芳', personaKey: 'qian_hf', diseaseCode: 'DM', diseaseName: '糖尿病', diseaseColor: 'orange',
    populationTag: 'HN_DM_COMP_QUEUE', tier: 'QUEUE',
    currentMilestoneId: 'MS_DM_03', currentMilestoneName: '180天关键检查补齐', currentStepId: 'DM_S05', currentStepName: '180天内完成肾功能+尿白蛋白筛查',
    deadlineDays: 0, enrolledDate: '2025-10-15', completedSteps: ['DM_S01', 'DM_S02', 'DM_S03', 'DM_S04', 'DM_S05'],
    evidenceStatus: [
      { code: 'EV_DM_HBA1C_180D', name: '糖化血红蛋白', sourceType: 'INSURANCE_DB', status: '已验收' },
      { code: 'EV_DM_EYE_180D', name: '眼底检查', sourceType: 'INSURANCE_DB', status: '已验收' },
      { code: 'EV_DM_RENAL_UACR_180D', name: '肾功能+尿白蛋白', sourceType: 'INSURANCE_DB', status: '已验收' },
    ],
    status: 'COMPLETED',
  },
  // CHD x2
  {
    id: 10, name: '马志强', personaKey: 'ma_zq', diseaseCode: 'CHD', diseaseName: '冠心病', diseaseColor: 'rose',
    populationTag: 'CHD_HIGH', tier: 'HIGH_RISK',
    currentMilestoneId: 'MS_CHD_01', currentMilestoneName: '入组基线评估与早期随访', currentStepId: 'CHD_S01', currentStepName: '完成基线评估问卷/建档',
    deadlineDays: 6, enrolledDate: '2026-02-22', completedSteps: [],
    evidenceStatus: [
      { code: 'EV_CHD_BASE_ASSESS', name: '基线评估完成', sourceType: 'PLATFORM_DB', status: '缺失' },
      { code: 'EV_CHD_FOLLOWUP_7D', name: '7天随访完成', sourceType: 'INSURANCE_DB', status: '缺失' },
    ],
    status: 'NEAR_DEADLINE',
  },
  {
    id: 11, name: '刘明珠', personaKey: 'liu_mz', diseaseCode: 'CHD', diseaseName: '冠心病', diseaseColor: 'rose',
    populationTag: 'CHD_QUEUE', tier: 'QUEUE',
    currentMilestoneId: 'MS_CHD_02', currentMilestoneName: '30天关键药不断档与随访', currentStepId: 'CHD_S03', currentStepName: '30天内出现关键药购药/处方记录',
    deadlineDays: 22, enrolledDate: '2026-02-10', completedSteps: ['CHD_S01', 'CHD_S02'],
    evidenceStatus: [
      { code: 'EV_CHD_KEY_DRUG_30D', name: '关键药购药记录', sourceType: 'INSURANCE_DB', status: '待验收' },
      { code: 'EV_CHD_FOLLOWUP_30D', name: '30天随访', sourceType: 'INSURANCE_DB', status: '待验收' },
    ],
    status: 'IN_PROGRESS',
  },
  // COPD x1
  {
    id: 12, name: '胡国平', personaKey: 'hu_gp', diseaseCode: 'COPD', diseaseName: '慢阻肺', diseaseColor: 'blue',
    populationTag: 'HN_COPD_QUEUE', tier: 'QUEUE',
    currentMilestoneId: 'MS_COPD_01', currentMilestoneName: '入组教育与评估', currentStepId: 'COPD_S02', currentStepName: '完成吸入装置教学课程',
    deadlineDays: 4, enrolledDate: '2026-02-18', completedSteps: ['COPD_S01'],
    evidenceStatus: [
      { code: 'EV_COPD_BASE_ASSESS', name: '首次评估', sourceType: 'PLATFORM_DB', status: '已验收' },
      { code: 'EV_COPD_INHALER_EDU', name: '吸入教学通过', sourceType: 'PLATFORM_DB', status: '缺失' },
    ],
    status: 'NEAR_DEADLINE',
  },
  // STROKE x1
  {
    id: 13, name: '吴永强', personaKey: 'wu_yq', diseaseCode: 'STROKE', diseaseName: '脑卒中', diseaseColor: 'purple',
    populationTag: 'HN_STROKE_HIGH_RISK', tier: 'HIGH_RISK',
    currentMilestoneId: 'MS_STROKE_02', currentMilestoneName: '30天康复训练起量', currentStepId: 'STR_S03', currentStepName: '30天内康复训练次数达标',
    deadlineDays: -8, enrolledDate: '2026-01-10', completedSteps: ['STR_S01', 'STR_S02'],
    evidenceStatus: [
      { code: 'EV_STR_REHAB_TRAIN_30D', name: '康复训练打卡', sourceType: 'PLATFORM_DB', status: '缺失' },
    ],
    status: 'OVERDUE',
  },
  // HEALTHY x1
  {
    id: 14, name: '李健', personaKey: 'li_main', diseaseCode: 'HEALTHY', diseaseName: '健康成人', diseaseColor: 'green',
    populationTag: 'HL_HEALTHY_STRICT', tier: 'QUEUE',
    currentMilestoneId: 'MS_HL_ONBOARD_30D', currentMilestoneName: '30天主动健康启动', currentStepId: 'HL_S02', currentStepName: '连续7天运动达标',
    deadlineDays: 8, enrolledDate: '2026-02-20', completedSteps: ['HL_S01'],
    evidenceStatus: [
      { code: 'EV_HL_ASSESS_SUBMIT', name: '健康自评', sourceType: 'PLATFORM_DB', status: '已验收' },
      { code: 'EV_HL_ACTIVITY_7D', name: '运动打卡', sourceType: 'PLATFORM_DB', status: '待验收' },
    ],
    status: 'IN_PROGRESS',
  },
  // CHILDREN x1
  {
    id: 15, name: '李小宝', personaKey: 'li_child', diseaseCode: 'CHILDREN', diseaseName: '儿童', diseaseColor: 'teal',
    populationTag: 'CH_0_6', tier: 'QUEUE',
    currentMilestoneId: 'MS_CH_WELLCHILD_AGE', currentMilestoneName: '当期儿保体检闭环', currentStepId: 'CH_S04', currentStepName: '完成当期儿保到检',
    deadlineDays: 15, enrolledDate: '2026-01-28', completedSteps: ['CH_S01', 'CH_S02', 'CH_S03'],
    evidenceStatus: [
      { code: 'EV_CH_WELLCHILD_DONE', name: '儿保到检', sourceType: 'INSURANCE_DB', status: '待验收' },
      { code: 'EV_CH_GUIDANCE_OK', name: '指导确认', sourceType: 'PLATFORM_DB', status: '缺失' },
    ],
    status: 'IN_PROGRESS',
  },
  // DEM x2
  {
    id: 16, name: '冯玉英', personaKey: 'feng_yy', diseaseCode: 'DEM', diseaseName: '认知障碍', diseaseColor: 'purple',
    populationTag: 'DEM_SCREEN_65P', tier: 'QUEUE',
    currentMilestoneId: 'MS_DEM_01', currentMilestoneName: '入组认知筛查与评估', currentStepId: 'DEM_S02', currentStepName: '完成MoCA/MMSE认知筛查',
    deadlineDays: 9, enrolledDate: '2026-02-15', completedSteps: ['DEM_S01'],
    evidenceStatus: [
      { code: 'EV_DEM_BASE_ASSESS', name: '基线评估完成', sourceType: 'PLATFORM_DB', status: '已验收' },
      { code: 'EV_DEM_MOCA_SCREEN', name: 'MoCA/MMSE筛查', sourceType: 'INSURANCE_DB', status: '待验收' },
    ],
    status: 'IN_PROGRESS',
  },
  {
    id: 17, name: '褚建文', personaKey: 'chu_jw', diseaseCode: 'DEM', diseaseName: '认知障碍', diseaseColor: 'purple',
    populationTag: 'DEM_HIGHCARE', tier: 'HIGH_RISK',
    currentMilestoneId: 'MS_DEM_02', currentMilestoneName: '30天照护计划制定', currentStepId: 'DEM_S03', currentStepName: '完成照护计划审核确认',
    deadlineDays: -4, enrolledDate: '2026-01-05', completedSteps: ['DEM_S01', 'DEM_S02'],
    evidenceStatus: [
      { code: 'EV_DEM_CARE_PLAN', name: '照护计划制定', sourceType: 'PLATFORM_DB', status: '缺失' },
    ],
    status: 'OVERDUE',
  },
  // HF x2
  {
    id: 18, name: '卫国强', personaKey: 'wei_gq', diseaseCode: 'HF', diseaseName: '心力衰竭', diseaseColor: 'rose',
    populationTag: 'HF_QUEUE', tier: 'QUEUE',
    currentMilestoneId: 'MS_HF_01', currentMilestoneName: '入组基线评估与生活方式教育', currentStepId: 'HF_S02', currentStepName: '完成自我监测教育课程',
    deadlineDays: 5, enrolledDate: '2026-02-22', completedSteps: ['HF_S01'],
    evidenceStatus: [
      { code: 'EV_HF_BASE_ASSESS', name: '基线评估完成', sourceType: 'PLATFORM_DB', status: '已验收' },
      { code: 'EV_HF_SELFCARE_EDU', name: '自我监测教育', sourceType: 'PLATFORM_DB', status: '缺失' },
    ],
    status: 'NEAR_DEADLINE',
  },
  {
    id: 19, name: '蒋淑华', personaKey: 'jiang_sh', diseaseCode: 'HF', diseaseName: '心力衰竭', diseaseColor: 'rose',
    populationTag: 'HF_HIGH', tier: 'HIGH_RISK',
    currentMilestoneId: 'MS_HF_02', currentMilestoneName: '30天规范用药与体重监测', currentStepId: 'HF_S03', currentStepName: '30天出现利尿剂/ACEI/ARB购药记录',
    deadlineDays: 14, enrolledDate: '2026-02-10', completedSteps: ['HF_S01', 'HF_S02'],
    evidenceStatus: [
      { code: 'EV_HF_DRUG_30D', name: '心衰关键药结算', sourceType: 'INSURANCE_DB', status: '待验收' },
      { code: 'EV_HF_WEIGHT_7D', name: '7天体重打卡', sourceType: 'PLATFORM_DB', status: '待验收' },
    ],
    status: 'IN_PROGRESS',
  },
  // FX x2
  {
    id: 20, name: '沈桂芳', personaKey: 'shen_gf', diseaseCode: 'FX', diseaseName: '脆性骨折', diseaseColor: 'amber',
    populationTag: 'FX_QUEUE', tier: 'QUEUE',
    currentMilestoneId: 'MS_FX_01', currentMilestoneName: '入组评估与抗骨质疏松治疗启动', currentStepId: 'FX_S01', currentStepName: '完成骨折风险与骨密度评估',
    deadlineDays: 3, enrolledDate: '2026-02-25', completedSteps: [],
    evidenceStatus: [
      { code: 'EV_FX_BASE_ASSESS', name: '基线评估', sourceType: 'PLATFORM_DB', status: '缺失' },
    ],
    status: 'NEAR_DEADLINE',
  },
  {
    id: 21, name: '韩永明', personaKey: 'han_ym', diseaseCode: 'FX', diseaseName: '脆性骨折', diseaseColor: 'amber',
    populationTag: 'FX_HIGH', tier: 'HIGH_RISK',
    currentMilestoneId: 'MS_FX_03', currentMilestoneName: '90天检查与康复评估', currentStepId: 'FX_S04', currentStepName: '90天内完成骨代谢生化指标检测',
    deadlineDays: -2, enrolledDate: '2025-12-10', completedSteps: ['FX_S01', 'FX_S02', 'FX_S03'],
    evidenceStatus: [
      { code: 'EV_FX_BONE_MARKER_90D', name: '骨代谢生化指标', sourceType: 'INSURANCE_DB', status: '缺失' },
    ],
    status: 'OVERDUE',
  },
  // CKD x2
  {
    id: 22, name: '杨秀梅', personaKey: 'yang_xm', diseaseCode: 'CKD', diseaseName: '慢性肾脏病', diseaseColor: 'cyan',
    populationTag: 'CKD_QUEUE', tier: 'QUEUE',
    currentMilestoneId: 'MS_CKD_01', currentMilestoneName: '入组评估与肾脏健康教育', currentStepId: 'CKD_S02', currentStepName: '完成肾脏健康生活方式教育课程',
    deadlineDays: 11, enrolledDate: '2026-02-18', completedSteps: ['CKD_S01'],
    evidenceStatus: [
      { code: 'EV_CKD_BASE_ASSESS', name: '基线评估完成', sourceType: 'PLATFORM_DB', status: '已验收' },
      { code: 'EV_CKD_EDU_DONE', name: '肾脏健康教育', sourceType: 'PLATFORM_DB', status: '待验收' },
    ],
    status: 'IN_PROGRESS',
  },
  {
    id: 23, name: '朱大海', personaKey: 'zhu_dh', diseaseCode: 'CKD', diseaseName: '慢性肾脏病', diseaseColor: 'cyan',
    populationTag: 'CKD_HIGH', tier: 'HIGH_RISK',
    currentMilestoneId: 'MS_CKD_02', currentMilestoneName: '90天关键检查', currentStepId: 'CKD_S03', currentStepName: '90天内完成肌酐/eGFR/尿白蛋白复查',
    deadlineDays: -7, enrolledDate: '2025-12-01', completedSteps: ['CKD_S01', 'CKD_S02'],
    evidenceStatus: [
      { code: 'EV_CKD_LABS_90D', name: '肌酐/eGFR/尿白蛋白', sourceType: 'INSURANCE_DB', status: '缺失' },
    ],
    status: 'OVERDUE',
  },
  // SMI x2
  {
    id: 24, name: '秦志远', personaKey: 'qin_zy', diseaseCode: 'SMI', diseaseName: '严重精神障碍', diseaseColor: 'violet',
    populationTag: 'SMI_QUEUE', tier: 'QUEUE',
    currentMilestoneId: 'MS_SMI_01', currentMilestoneName: '入组建档与规范治疗核实', currentStepId: 'SMI_S02', currentStepName: '核实精神科门诊规律就诊记录',
    deadlineDays: 7, enrolledDate: '2026-02-20', completedSteps: ['SMI_S01'],
    evidenceStatus: [
      { code: 'EV_SMI_BASE_ASSESS', name: '基线评估完成', sourceType: 'PLATFORM_DB', status: '已验收' },
      { code: 'EV_SMI_PSYCH_VISIT', name: '精神科规律就诊', sourceType: 'INSURANCE_DB', status: '待验收' },
    ],
    status: 'IN_PROGRESS',
  },
  {
    id: 25, name: '尤淑兰', personaKey: 'you_sl', diseaseCode: 'SMI', diseaseName: '严重精神障碍', diseaseColor: 'violet',
    populationTag: 'SMI_HIGH', tier: 'HIGH_RISK',
    currentMilestoneId: 'MS_SMI_03', currentMilestoneName: '90天社区随访', currentStepId: 'SMI_S04', currentStepName: '90天内完成2次及以上社区精神卫生随访',
    deadlineDays: -9, enrolledDate: '2025-12-15', completedSteps: ['SMI_S01', 'SMI_S02', 'SMI_S03'],
    evidenceStatus: [
      { code: 'EV_SMI_COMMUNITY_FOLLOWUP', name: '社区随访记录', sourceType: 'PLATFORM_DB', status: '缺失' },
    ],
    status: 'OVERDUE',
  },
  // LUNG x2
  {
    id: 26, name: '许国栋', personaKey: 'xu_gd', diseaseCode: 'LUNG', diseaseName: '肺癌', diseaseColor: 'slate',
    populationTag: 'LUNG_SCREEN_HIGH', tier: 'QUEUE',
    currentMilestoneId: 'MS_LUNG_01', currentMilestoneName: '入组基线评估与筛查完成', currentStepId: 'LUNG_S02', currentStepName: '完成低剂量CT肺部筛查',
    deadlineDays: 8, enrolledDate: '2026-02-15', completedSteps: ['LUNG_S01'],
    evidenceStatus: [
      { code: 'EV_LUNG_BASE_ASSESS', name: '基线评估完成', sourceType: 'PLATFORM_DB', status: '已验收' },
      { code: 'EV_LUNG_LDCT_DONE', name: '低剂量CT筛查', sourceType: 'INSURANCE_DB', status: '待验收' },
    ],
    status: 'IN_PROGRESS',
  },
  {
    id: 27, name: '何美华', personaKey: 'he_mh', diseaseCode: 'LUNG', diseaseName: '肺癌', diseaseColor: 'slate',
    populationTag: 'LUNG_POSTTX', tier: 'HIGH_RISK',
    currentMilestoneId: 'MS_LUNG_03', currentMilestoneName: '6月影像复查', currentStepId: 'LUNG_S04', currentStepName: '180天内完成胸部CT复查',
    deadlineDays: -3, enrolledDate: '2025-11-01', completedSteps: ['LUNG_S01', 'LUNG_S02', 'LUNG_S03'],
    evidenceStatus: [
      { code: 'EV_LUNG_CT_6M', name: '6月胸部CT复查', sourceType: 'INSURANCE_DB', status: '缺失' },
    ],
    status: 'OVERDUE',
  },
  // CRC x2
  {
    id: 28, name: '吕建民', personaKey: 'lv_jm', diseaseCode: 'CRC', diseaseName: '结直肠癌', diseaseColor: 'teal',
    populationTag: 'CRC_SCREEN_HIGH', tier: 'QUEUE',
    currentMilestoneId: 'MS_CRC_01', currentMilestoneName: '入组与结直肠癌筛查完成', currentStepId: 'CRC_S02', currentStepName: '完成肠镜或粪便DNA检测',
    deadlineDays: 13, enrolledDate: '2026-02-20', completedSteps: ['CRC_S01'],
    evidenceStatus: [
      { code: 'EV_CRC_BASE_ASSESS', name: '基线评估完成', sourceType: 'PLATFORM_DB', status: '已验收' },
      { code: 'EV_CRC_SCOPE_DONE', name: '肠镜/粪便DNA筛查', sourceType: 'INSURANCE_DB', status: '待验收' },
    ],
    status: 'IN_PROGRESS',
  },
  {
    id: 29, name: '施淑英', personaKey: 'shi_sy', diseaseCode: 'CRC', diseaseName: '结直肠癌', diseaseColor: 'teal',
    populationTag: 'CRC_POSTTX', tier: 'HIGH_RISK',
    currentMilestoneId: 'MS_CRC_03', currentMilestoneName: '6月肿瘤标志物与影像复查', currentStepId: 'CRC_S04', currentStepName: '180天内完成CEA+影像学复查',
    deadlineDays: -6, enrolledDate: '2025-11-15', completedSteps: ['CRC_S01', 'CRC_S02', 'CRC_S03'],
    evidenceStatus: [
      { code: 'EV_CRC_CEA_IMAGE_6M', name: 'CEA+影像复查', sourceType: 'INSURANCE_DB', status: '缺失' },
    ],
    status: 'OVERDUE',
  },
  // GC x2
  {
    id: 30, name: '丁文华', personaKey: 'ding_wh', diseaseCode: 'GC', diseaseName: '胃癌', diseaseColor: 'emerald',
    populationTag: 'GC_SCREEN_HIGH', tier: 'QUEUE',
    currentMilestoneId: 'MS_GC_01', currentMilestoneName: '入组与胃癌高风险筛查完成', currentStepId: 'GC_S02', currentStepName: '完成胃镜检查',
    deadlineDays: 10, enrolledDate: '2026-02-18', completedSteps: ['GC_S01'],
    evidenceStatus: [
      { code: 'EV_GC_BASE_ASSESS', name: '基线评估完成', sourceType: 'PLATFORM_DB', status: '已验收' },
      { code: 'EV_GC_GASTRO_DONE', name: '胃镜检查完成', sourceType: 'INSURANCE_DB', status: '待验收' },
    ],
    status: 'IN_PROGRESS',
  },
  {
    id: 31, name: '江淑贞', personaKey: 'jiang_sz', diseaseCode: 'GC', diseaseName: '胃癌', diseaseColor: 'emerald',
    populationTag: 'GC_POSTTX', tier: 'HIGH_RISK',
    currentMilestoneId: 'MS_GC_03', currentMilestoneName: '6月肿瘤标志物与影像复查', currentStepId: 'GC_S04', currentStepName: '180天内完成CEA/CA199+影像复查',
    deadlineDays: -11, enrolledDate: '2025-10-20', completedSteps: ['GC_S01', 'GC_S02', 'GC_S03'],
    evidenceStatus: [
      { code: 'EV_GC_MARKER_IMAGE_6M', name: 'CEA/CA199+影像复查', sourceType: 'INSURANCE_DB', status: '缺失' },
    ],
    status: 'OVERDUE',
  },
];

// ─── Full milestone data for drawer ────────────────────────────────────────

interface DrawerMilestone {
  milestoneId: string;
  name: string;
  steps: {
    stepId: string;
    name: string;
    deadlineDays: number;
    completedDate?: string;
    isCurrent: boolean;
    evidenceItems: EvidenceItem[];
  }[];
}

// Disease-specific milestone definitions (aligned with rulebook v2.0)
const DISEASE_MILESTONES: Record<string, (p: MilestonePatientRecord) => DrawerMilestone[]> = {
  HTN: (p) => [
    {
      milestoneId: 'MS_HTN_01',
      name: '入组与首次评估',
      steps: [
        {
          stepId: 'HTN_S01', name: '完成首次评估问卷', deadlineDays: 7,
          completedDate: p.completedSteps.includes('HTN_S01') ? p.enrolledDate : undefined,
          isCurrent: !p.completedSteps.includes('HTN_S01'),
          evidenceItems: [{ code: 'EV_HTN_BASE_ASSESS', name: '首次评估问卷提交', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('HTN_S01') ? '已验收' : '缺失' }],
        },
        {
          stepId: 'HTN_S02', name: '7天家庭血压测量打卡（≥5天）', deadlineDays: 7,
          completedDate: p.completedSteps.includes('HTN_S02') ? '2026-02-05' : undefined,
          isCurrent: p.completedSteps.includes('HTN_S01') && !p.completedSteps.includes('HTN_S02'),
          evidenceItems: [{ code: 'EV_HTN_BP_MEASURE_7D', name: '7天血压打卡', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('HTN_S02') ? '已验收' : '缺失' }],
        },
      ],
    },
    {
      milestoneId: 'MS_HTN_02',
      name: '30天随访与用药连续性',
      steps: [
        {
          stepId: 'HTN_S03', name: '30天内完成随访/问诊', deadlineDays: 30,
          completedDate: p.completedSteps.includes('HTN_S03') ? '2026-02-15' : undefined,
          isCurrent: p.completedSteps.includes('HTN_S02') && !p.completedSteps.includes('HTN_S03'),
          evidenceItems: [
            { code: 'EV_HTN_FOLLOWUP_30D', name: '30天随访记录', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('HTN_S03') ? '已验收' : '待验收' },
            { code: 'EV_HTN_DRUG_30D', name: '降压药购药/处方结算', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('HTN_S03') ? '已验收' : '待验收' },
          ],
        },
      ],
    },
    {
      milestoneId: 'MS_HTN_03',
      name: '90天关键检查补齐',
      steps: [
        {
          stepId: 'HTN_S04', name: '90天内完成肾功能/电解质/血脂检查', deadlineDays: 90,
          completedDate: p.completedSteps.includes('HTN_S04') ? '2026-03-01' : undefined,
          isCurrent: p.completedSteps.includes('HTN_S03') && !p.completedSteps.includes('HTN_S04'),
          evidenceItems: [{ code: 'EV_HTN_LAB_BUNDLE_90D', name: '肾功能/血脂检查包', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('HTN_S04') ? '已验收' : '缺失' }],
        },
        {
          stepId: 'HTN_S05', name: '90天内完成心电图检查', deadlineDays: 90,
          completedDate: p.completedSteps.includes('HTN_S05') ? '2026-03-05' : undefined,
          isCurrent: p.completedSteps.includes('HTN_S04') && !p.completedSteps.includes('HTN_S05'),
          evidenceItems: [{ code: 'EV_HTN_ECG_90D', name: '心电图检查', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('HTN_S05') ? '已验收' : '缺失' }],
        },
      ],
    },
  ],

  DM: (p) => [
    {
      milestoneId: 'MS_DM_01',
      name: '入组与首次评估',
      steps: [
        {
          stepId: 'DM_S01', name: '完成糖尿病首次评估问卷', deadlineDays: 7,
          completedDate: p.completedSteps.includes('DM_S01') ? p.enrolledDate : undefined,
          isCurrent: !p.completedSteps.includes('DM_S01'),
          evidenceItems: [{ code: 'EV_DM_BASE_ASSESS', name: '首次评估问卷提交', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('DM_S01') ? '已验收' : '缺失' }],
        },
        {
          stepId: 'DM_S02', name: '7天血糖记录打卡或完成教育课程', deadlineDays: 7,
          completedDate: p.completedSteps.includes('DM_S02') ? '2026-02-05' : undefined,
          isCurrent: p.completedSteps.includes('DM_S01') && !p.completedSteps.includes('DM_S02'),
          evidenceItems: [{ code: 'EV_DM_BG_RECORD_7D', name: '血糖记录/教育课程', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('DM_S02') ? '已验收' : '缺失' }],
        },
      ],
    },
    {
      milestoneId: 'MS_DM_02',
      name: '90天用药与随访',
      steps: [
        {
          stepId: 'DM_S03', name: '30天内出现降糖药/耗材购药记录', deadlineDays: 90,
          completedDate: p.completedSteps.includes('DM_S03') ? '2026-02-20' : undefined,
          isCurrent: p.completedSteps.includes('DM_S02') && !p.completedSteps.includes('DM_S03'),
          evidenceItems: [
            { code: 'EV_DM_DRUG_SUPPLY_30D', name: '降糖药/耗材结算', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('DM_S03') ? '已验收' : '待验收' },
            { code: 'EV_DM_FOLLOWUP_30D', name: '30天随访/问诊', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('DM_S03') ? '已验收' : '待验收' },
          ],
        },
      ],
    },
    {
      milestoneId: 'MS_DM_03',
      name: '180天关键检查补齐',
      steps: [
        {
          stepId: 'DM_S04', name: '180天内完成糖化血红蛋白检查', deadlineDays: 180,
          completedDate: p.completedSteps.includes('DM_S04') ? '2026-03-01' : undefined,
          isCurrent: p.completedSteps.includes('DM_S03') && !p.completedSteps.includes('DM_S04'),
          evidenceItems: [{ code: 'EV_DM_HBA1C_180D', name: '糖化血红蛋白', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('DM_S04') ? '已验收' : '缺失' }],
        },
        {
          stepId: 'DM_S05', name: '180天内完成肾功能+尿白蛋白筛查', deadlineDays: 180,
          completedDate: p.completedSteps.includes('DM_S05') ? '2026-03-05' : undefined,
          isCurrent: p.completedSteps.includes('DM_S04') && !p.completedSteps.includes('DM_S05'),
          evidenceItems: [{ code: 'EV_DM_RENAL_UACR_180D', name: '肾功能+尿白蛋白', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('DM_S05') ? '已验收' : '缺失' }],
        },
        {
          stepId: 'DM_S06', name: '180天内完成眼底检查', deadlineDays: 180,
          completedDate: p.completedSteps.includes('DM_S06') ? '2026-03-10' : undefined,
          isCurrent: p.completedSteps.includes('DM_S05') && !p.completedSteps.includes('DM_S06'),
          evidenceItems: [{ code: 'EV_DM_EYE_180D', name: '眼底检查', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('DM_S06') ? '已验收' : '缺失' }],
        },
      ],
    },
  ],

  CHD: (p) => {
    const isHigh = p.tier === 'HIGH_RISK';
    const milestones: DrawerMilestone[] = [
      {
        milestoneId: 'MS_CHD_01',
        name: '入组基线评估与早期随访',
        steps: [
          {
            stepId: 'CHD_S01', name: '完成基线评估问卷/建档', deadlineDays: 7,
            completedDate: p.completedSteps.includes('CHD_S01') ? p.enrolledDate : undefined,
            isCurrent: !p.completedSteps.includes('CHD_S01'),
            evidenceItems: [{ code: 'EV_CHD_BASE_ASSESS', name: '基线评估完成', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('CHD_S01') ? '已验收' : '缺失' }],
          },
          {
            stepId: 'CHD_S02', name: '7天内完成门诊复诊或线上问诊', deadlineDays: 7,
            completedDate: p.completedSteps.includes('CHD_S02') ? '2026-02-05' : undefined,
            isCurrent: p.completedSteps.includes('CHD_S01') && !p.completedSteps.includes('CHD_S02'),
            evidenceItems: [{ code: 'EV_CHD_FOLLOWUP_7D', name: '7天随访完成', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('CHD_S02') ? '已验收' : '缺失' }],
          },
        ],
      },
      {
        milestoneId: 'MS_CHD_02',
        name: '30天关键药不断档与随访',
        steps: [
          {
            stepId: 'CHD_S03', name: '30天内出现关键药购药/处方记录', deadlineDays: 30,
            completedDate: p.completedSteps.includes('CHD_S03') ? '2026-02-20' : undefined,
            isCurrent: p.completedSteps.includes('CHD_S02') && !p.completedSteps.includes('CHD_S03'),
            evidenceItems: [
              { code: 'EV_CHD_KEY_DRUG_30D', name: '关键药购药记录', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('CHD_S03') ? '已验收' : '待验收' },
              { code: 'EV_CHD_FOLLOWUP_30D', name: '30天随访', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('CHD_S03') ? '已验收' : '待验收' },
            ],
          },
        ],
      },
      {
        milestoneId: 'MS_CHD_03',
        name: '12周复查：血脂+肝酶/康复启动',
        steps: [
          {
            stepId: 'CHD_S04', name: '84天内完成血脂谱+肝酶复查', deadlineDays: 84,
            completedDate: p.completedSteps.includes('CHD_S04') ? '2026-03-01' : undefined,
            isCurrent: p.completedSteps.includes('CHD_S03') && !p.completedSteps.includes('CHD_S04'),
            evidenceItems: [{ code: 'EV_CHD_LIPID_LIVER_12W', name: '12周血脂谱+肝酶', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('CHD_S04') ? '已验收' : '缺失' }],
          },
        ],
      },
    ];
    if (isHigh) {
      milestones.push({
        milestoneId: 'MS_CHD_04',
        name: '高危特有：1-2月强化随访',
        steps: [
          {
            stepId: 'CHD_S05', name: '60天内完成强化随访（评估症状/依从性/副作用）', deadlineDays: 60,
            completedDate: p.completedSteps.includes('CHD_S05') ? '2026-03-05' : undefined,
            isCurrent: p.completedSteps.includes('CHD_S04') && !p.completedSteps.includes('CHD_S05'),
            evidenceItems: [{ code: 'EV_CHD_FOLLOWUP_60D', name: '60天随访', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('CHD_S05') ? '已验收' : '缺失' }],
          },
        ],
      });
    }
    milestones.push(
      {
        milestoneId: 'MS_CHD_05',
        name: '6月中期随访与实验室复查',
        steps: [
          {
            stepId: 'CHD_S06', name: '180天内完成随访/问诊+实验室复查', deadlineDays: 180,
            completedDate: p.completedSteps.includes('CHD_S06') ? '2026-04-01' : undefined,
            isCurrent: p.completedSteps.includes(isHigh ? 'CHD_S05' : 'CHD_S04') && !p.completedSteps.includes('CHD_S06'),
            evidenceItems: [
              { code: 'EV_CHD_FOLLOWUP_6M', name: '6月随访', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('CHD_S06') ? '已验收' : '缺失' },
              { code: 'EV_CHD_LABS_6M', name: '6月实验室', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('CHD_S06') ? '已验收' : '缺失' },
            ],
          },
        ],
      },
      {
        milestoneId: 'MS_CHD_06',
        name: '9月强化随访',
        steps: [
          {
            stepId: 'CHD_S07', name: '270天内完成随访（复查血脂/肝肾功能）', deadlineDays: 270,
            completedDate: p.completedSteps.includes('CHD_S07') ? '2026-07-01' : undefined,
            isCurrent: p.completedSteps.includes('CHD_S06') && !p.completedSteps.includes('CHD_S07'),
            evidenceItems: [{ code: 'EV_CHD_FOLLOWUP_9M', name: '9月随访', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('CHD_S07') ? '已验收' : '缺失' }],
          },
        ],
      },
      {
        milestoneId: 'MS_CHD_07',
        name: '12月年度复查与重分层',
        steps: [
          {
            stepId: 'CHD_S08', name: '365天内完成年度随访评估', deadlineDays: 365,
            completedDate: p.completedSteps.includes('CHD_S08') ? '2026-10-01' : undefined,
            isCurrent: p.completedSteps.includes('CHD_S07') && !p.completedSteps.includes('CHD_S08'),
            evidenceItems: [
              { code: 'EV_CHD_FOLLOWUP_12M', name: '12月随访', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('CHD_S08') ? '已验收' : '缺失' },
              { code: 'EV_CHD_LABS_12M', name: '12月实验室（含血脂/HbA1c/肝肾功能）', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('CHD_S08') ? '已验收' : '缺失' },
            ],
          },
        ],
      },
    );
    return milestones;
  },

  COPD: (p) => [
    {
      milestoneId: 'MS_COPD_01',
      name: '入组教育与评估',
      steps: [
        {
          stepId: 'COPD_S01', name: '完成慢阻肺首次评估', deadlineDays: 7,
          completedDate: p.completedSteps.includes('COPD_S01') ? p.enrolledDate : undefined,
          isCurrent: !p.completedSteps.includes('COPD_S01'),
          evidenceItems: [{ code: 'EV_COPD_BASE_ASSESS', name: '首次评估问卷提交', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('COPD_S01') ? '已验收' : '缺失' }],
        },
        {
          stepId: 'COPD_S02', name: '完成吸入装置教学课程+测验通过', deadlineDays: 7,
          completedDate: p.completedSteps.includes('COPD_S02') ? '2026-02-05' : undefined,
          isCurrent: p.completedSteps.includes('COPD_S01') && !p.completedSteps.includes('COPD_S02'),
          evidenceItems: [{ code: 'EV_COPD_INHALER_EDU', name: '吸入装置教学通过', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('COPD_S02') ? '已验收' : '缺失' }],
        },
      ],
    },
    {
      milestoneId: 'MS_COPD_02',
      name: '30天规范用药',
      steps: [
        {
          stepId: 'COPD_S03', name: '30天内出现吸入制剂购药/处方记录', deadlineDays: 30,
          completedDate: p.completedSteps.includes('COPD_S03') ? '2026-02-20' : undefined,
          isCurrent: p.completedSteps.includes('COPD_S02') && !p.completedSteps.includes('COPD_S03'),
          evidenceItems: [{ code: 'EV_COPD_INHALER_DRUG_30D', name: '吸入制剂购药结算', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('COPD_S03') ? '已验收' : '待验收' }],
        },
      ],
    },
    {
      milestoneId: 'MS_COPD_03',
      name: '90天检查与预防',
      steps: [
        {
          stepId: 'COPD_S04', name: '90天内完成肺功能检查', deadlineDays: 90,
          completedDate: p.completedSteps.includes('COPD_S04') ? '2026-03-01' : undefined,
          isCurrent: p.completedSteps.includes('COPD_S03') && !p.completedSteps.includes('COPD_S04'),
          evidenceItems: [{ code: 'EV_COPD_SPIRO_90D', name: '肺功能检查', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('COPD_S04') ? '已验收' : '缺失' }],
        },
        {
          stepId: 'COPD_S05', name: '365天内完成流感/肺炎球菌疫苗接种', deadlineDays: 365,
          completedDate: p.completedSteps.includes('COPD_S05') ? '2026-09-01' : undefined,
          isCurrent: p.completedSteps.includes('COPD_S04') && !p.completedSteps.includes('COPD_S05'),
          evidenceItems: [{ code: 'EV_COPD_VACCINE_365D', name: '流感/肺炎球菌疫苗', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('COPD_S05') ? '已验收' : '缺失' }],
        },
      ],
    },
  ],

  STROKE: (p) => [
    {
      milestoneId: 'MS_STROKE_01',
      name: '早期评估与建档',
      steps: [
        {
          stepId: 'STR_S01', name: '14天内完成康复评估/康复门诊', deadlineDays: 14,
          completedDate: p.completedSteps.includes('STR_S01') ? p.enrolledDate : undefined,
          isCurrent: !p.completedSteps.includes('STR_S01'),
          evidenceItems: [{ code: 'EV_STR_REHAB_ASSESS_14D', name: '康复评估记录', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('STR_S01') ? '已验收' : '缺失' }],
        },
        {
          stepId: 'STR_S02', name: '完成卒中二级预防与照护需求评估问卷', deadlineDays: 14,
          completedDate: p.completedSteps.includes('STR_S02') ? '2026-01-15' : undefined,
          isCurrent: p.completedSteps.includes('STR_S01') && !p.completedSteps.includes('STR_S02'),
          evidenceItems: [{ code: 'EV_STR_BASE_ASSESS', name: '卒中评估问卷提交', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('STR_S02') ? '已验收' : '缺失' }],
        },
      ],
    },
    {
      milestoneId: 'MS_STROKE_02',
      name: '30天康复训练起量',
      steps: [
        {
          stepId: 'STR_S03', name: '30天内康复训练次数达标', deadlineDays: 30,
          completedDate: p.completedSteps.includes('STR_S03') ? '2026-02-05' : undefined,
          isCurrent: p.completedSteps.includes('STR_S02') && !p.completedSteps.includes('STR_S03'),
          evidenceItems: [{ code: 'EV_STR_REHAB_TRAIN_30D', name: '康复训练打卡', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('STR_S03') ? '已验收' : '缺失' }],
        },
      ],
    },
    {
      milestoneId: 'MS_STROKE_03',
      name: '90天随访复盘与复发预警',
      steps: [
        {
          stepId: 'STR_S04', name: '30天内完成随访/问诊', deadlineDays: 90,
          completedDate: p.completedSteps.includes('STR_S04') ? '2026-02-20' : undefined,
          isCurrent: p.completedSteps.includes('STR_S03') && !p.completedSteps.includes('STR_S04'),
          evidenceItems: [{ code: 'EV_STR_FOLLOWUP_30D', name: '随访/问诊记录', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('STR_S04') ? '已验收' : '待验收' }],
        },
        {
          stepId: 'STR_S05', name: '90天内完成危险因素复盘记录', deadlineDays: 90,
          completedDate: p.completedSteps.includes('STR_S05') ? '2026-03-10' : undefined,
          isCurrent: p.completedSteps.includes('STR_S04') && !p.completedSteps.includes('STR_S05'),
          evidenceItems: [{ code: 'EV_STR_RISK_REVIEW_90D', name: '危险因素复盘', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('STR_S05') ? '已验收' : '缺失' }],
        },
      ],
    },
  ],

  HEALTHY: (p) => [
    {
      milestoneId: 'MS_HL_ONBOARD_30D',
      name: '30天主动健康启动',
      steps: [
        {
          stepId: 'HL_S01', name: '完成健康风险自评', deadlineDays: 30,
          completedDate: p.completedSteps.includes('HL_S01') ? p.enrolledDate : undefined,
          isCurrent: !p.completedSteps.includes('HL_S01'),
          evidenceItems: [{ code: 'EV_HL_ASSESS_SUBMIT', name: '风险自评提交', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('HL_S01') ? '已验收' : '缺失' }],
        },
        {
          stepId: 'HL_S02', name: '连续7天运动达标', deadlineDays: 30,
          completedDate: p.completedSteps.includes('HL_S02') ? '2026-02-28' : undefined,
          isCurrent: p.completedSteps.includes('HL_S01') && !p.completedSteps.includes('HL_S02'),
          evidenceItems: [{ code: 'EV_HL_ACTIVITY_7D', name: '连续7天运动打卡', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('HL_S02') ? '已验收' : '待验收' }],
        },
      ],
    },
    {
      milestoneId: 'MS_HL_SCREEN_ANNUAL',
      name: '年度体检与筛查完成',
      steps: [
        {
          stepId: 'HL_S03', name: '完成年度体检预约及到检', deadlineDays: 365,
          completedDate: p.completedSteps.includes('HL_S03') ? '2026-06-01' : undefined,
          isCurrent: p.completedSteps.includes('HL_S02') && !p.completedSteps.includes('HL_S03'),
          evidenceItems: [
            { code: 'EV_HL_EXAM_DONE', name: '年度体检到检', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('HL_S03') ? '已验收' : '缺失' },
            { code: 'EV_HL_REPORT_REVIEW', name: '报告解读完成', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('HL_S03') ? '已验收' : '缺失' },
          ],
        },
      ],
    },
  ],

  CHILDREN: (p) => [
    {
      milestoneId: 'MS_CH_ONBOARD_14D',
      name: '14天儿童建档与机构选择',
      steps: [
        {
          stepId: 'CH_S01', name: '完成儿童成员建档与监护授权', deadlineDays: 14,
          completedDate: p.completedSteps.includes('CH_S01') ? p.enrolledDate : undefined,
          isCurrent: !p.completedSteps.includes('CH_S01'),
          evidenceItems: [{ code: 'EV_CH_AUTH_OK', name: '建档/授权完成', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('CH_S01') ? '已验收' : '缺失' }],
        },
        {
          stepId: 'CH_S02', name: '完成儿保/疫苗机构预约', deadlineDays: 14,
          completedDate: p.completedSteps.includes('CH_S02') ? '2026-02-01' : undefined,
          isCurrent: p.completedSteps.includes('CH_S01') && !p.completedSteps.includes('CH_S02'),
          evidenceItems: [{ code: 'EV_CH_APPT_OK', name: '儿保/疫苗预约', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('CH_S02') ? '已验收' : '缺失' }],
        },
        {
          stepId: 'CH_S03', name: '领取儿保权益', deadlineDays: 14,
          completedDate: p.completedSteps.includes('CH_S03') ? '2026-02-03' : undefined,
          isCurrent: p.completedSteps.includes('CH_S02') && !p.completedSteps.includes('CH_S03'),
          evidenceItems: [{ code: 'EV_CH_COUPON_CLAIM', name: '儿保权益领取', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('CH_S03') ? '已验收' : '缺失' }],
        },
      ],
    },
    {
      milestoneId: 'MS_CH_WELLCHILD_AGE',
      name: '当期儿保体检闭环',
      steps: [
        {
          stepId: 'CH_S04', name: '完成当期儿保到检', deadlineDays: 30,
          completedDate: p.completedSteps.includes('CH_S04') ? '2026-03-01' : undefined,
          isCurrent: p.completedSteps.includes('CH_S03') && !p.completedSteps.includes('CH_S04'),
          evidenceItems: [{ code: 'EV_CH_WELLCHILD_DONE', name: '儿保到检完成', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('CH_S04') ? '已验收' : '待验收' }],
        },
        {
          stepId: 'CH_S05', name: '阅读并确认指导内容', deadlineDays: 30,
          completedDate: p.completedSteps.includes('CH_S05') ? '2026-03-03' : undefined,
          isCurrent: p.completedSteps.includes('CH_S04') && !p.completedSteps.includes('CH_S05'),
          evidenceItems: [{ code: 'EV_CH_GUIDANCE_OK', name: '指导确认完成', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('CH_S05') ? '已验收' : '缺失' }],
        },
      ],
    },
    {
      milestoneId: 'MS_CH_VACCINE_AGE',
      name: '当龄免疫规划完成',
      steps: [
        {
          stepId: 'CH_S06', name: '完成当龄应种疫苗', deadlineDays: 60,
          completedDate: p.completedSteps.includes('CH_S06') ? '2026-04-01' : undefined,
          isCurrent: p.completedSteps.includes('CH_S05') && !p.completedSteps.includes('CH_S06'),
          evidenceItems: [{ code: 'EV_CH_VACCINE_DONE', name: '当龄疫苗完成', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('CH_S06') ? '已验收' : '缺失' }],
        },
      ],
    },
  ],

  DEM: (p) => [
    {
      milestoneId: 'MS_DEM_01',
      name: '入组认知筛查与评估',
      steps: [
        {
          stepId: 'DEM_S01', name: '完成认知障碍基线评估问卷', deadlineDays: 7,
          completedDate: p.completedSteps.includes('DEM_S01') ? p.enrolledDate : undefined,
          isCurrent: !p.completedSteps.includes('DEM_S01'),
          evidenceItems: [{ code: 'EV_DEM_BASE_ASSESS', name: '基线评估完成', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('DEM_S01') ? '已验收' : '缺失' }],
        },
        {
          stepId: 'DEM_S02', name: '完成MoCA/MMSE认知筛查', deadlineDays: 14,
          completedDate: p.completedSteps.includes('DEM_S02') ? '2026-02-28' : undefined,
          isCurrent: p.completedSteps.includes('DEM_S01') && !p.completedSteps.includes('DEM_S02'),
          evidenceItems: [{ code: 'EV_DEM_MOCA_SCREEN', name: 'MoCA/MMSE筛查', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('DEM_S02') ? '已验收' : '待验收' }],
        },
      ],
    },
    {
      milestoneId: 'MS_DEM_02',
      name: '30天照护计划制定',
      steps: [
        {
          stepId: 'DEM_S03', name: '完成照护计划审核确认', deadlineDays: 30,
          completedDate: p.completedSteps.includes('DEM_S03') ? '2026-03-10' : undefined,
          isCurrent: p.completedSteps.includes('DEM_S02') && !p.completedSteps.includes('DEM_S03'),
          evidenceItems: [{ code: 'EV_DEM_CARE_PLAN', name: '照护计划制定', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('DEM_S03') ? '已验收' : '缺失' }],
        },
      ],
    },
    {
      milestoneId: 'MS_DEM_03',
      name: '90天非药物干预记录',
      steps: [
        {
          stepId: 'DEM_S04', name: '90天内完成认知训练课程（≥8次）', deadlineDays: 90,
          completedDate: p.completedSteps.includes('DEM_S04') ? '2026-04-01' : undefined,
          isCurrent: p.completedSteps.includes('DEM_S03') && !p.completedSteps.includes('DEM_S04'),
          evidenceItems: [{ code: 'EV_DEM_COG_TRAIN_90D', name: '认知训练打卡', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('DEM_S04') ? '已验收' : '缺失' }],
        },
      ],
    },
    {
      milestoneId: 'MS_DEM_04',
      name: '180天专科随访与药物调整',
      steps: [
        {
          stepId: 'DEM_S05', name: '180天内完成记忆门诊随访', deadlineDays: 180,
          completedDate: p.completedSteps.includes('DEM_S05') ? '2026-07-01' : undefined,
          isCurrent: p.completedSteps.includes('DEM_S04') && !p.completedSteps.includes('DEM_S05'),
          evidenceItems: [{ code: 'EV_DEM_FOLLOWUP_6M', name: '记忆门诊随访记录', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('DEM_S05') ? '已验收' : '缺失' }],
        },
      ],
    },
    {
      milestoneId: 'MS_DEM_05',
      name: '年度综合评估',
      steps: [
        {
          stepId: 'DEM_S06', name: '365天内完成年度认知功能评估', deadlineDays: 365,
          completedDate: p.completedSteps.includes('DEM_S06') ? '2026-10-01' : undefined,
          isCurrent: p.completedSteps.includes('DEM_S05') && !p.completedSteps.includes('DEM_S06'),
          evidenceItems: [
            { code: 'EV_DEM_ANNUAL_ASSESS', name: '年度认知评估', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('DEM_S06') ? '已验收' : '缺失' },
            { code: 'EV_DEM_ADL_ANNUAL', name: '日常生活能力评分', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('DEM_S06') ? '已验收' : '缺失' },
          ],
        },
      ],
    },
  ],

  HF: (p) => [
    {
      milestoneId: 'MS_HF_01',
      name: '入组基线评估与生活方式教育',
      steps: [
        {
          stepId: 'HF_S01', name: '完成心衰基线评估问卷（含NYHA分级）', deadlineDays: 7,
          completedDate: p.completedSteps.includes('HF_S01') ? p.enrolledDate : undefined,
          isCurrent: !p.completedSteps.includes('HF_S01'),
          evidenceItems: [{ code: 'EV_HF_BASE_ASSESS', name: '基线评估完成', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('HF_S01') ? '已验收' : '缺失' }],
        },
        {
          stepId: 'HF_S02', name: '完成自我监测教育课程（体重/症状）', deadlineDays: 7,
          completedDate: p.completedSteps.includes('HF_S02') ? '2026-02-28' : undefined,
          isCurrent: p.completedSteps.includes('HF_S01') && !p.completedSteps.includes('HF_S02'),
          evidenceItems: [{ code: 'EV_HF_SELFCARE_EDU', name: '自我监测教育', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('HF_S02') ? '已验收' : '缺失' }],
        },
      ],
    },
    {
      milestoneId: 'MS_HF_02',
      name: '30天规范用药与体重监测',
      steps: [
        {
          stepId: 'HF_S03', name: '30天出现利尿剂/ACEI/ARB/SGLT2i购药记录', deadlineDays: 30,
          completedDate: p.completedSteps.includes('HF_S03') ? '2026-03-10' : undefined,
          isCurrent: p.completedSteps.includes('HF_S02') && !p.completedSteps.includes('HF_S03'),
          evidenceItems: [
            { code: 'EV_HF_DRUG_30D', name: '心衰关键药结算', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('HF_S03') ? '已验收' : '待验收' },
            { code: 'EV_HF_WEIGHT_7D', name: '7天体重打卡', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('HF_S03') ? '已验收' : '待验收' },
          ],
        },
      ],
    },
    {
      milestoneId: 'MS_HF_03',
      name: '90天检查与随访',
      steps: [
        {
          stepId: 'HF_S04', name: '90天内完成BNP/NT-proBNP检测', deadlineDays: 90,
          completedDate: p.completedSteps.includes('HF_S04') ? '2026-04-01' : undefined,
          isCurrent: p.completedSteps.includes('HF_S03') && !p.completedSteps.includes('HF_S04'),
          evidenceItems: [{ code: 'EV_HF_BNP_90D', name: 'BNP/NT-proBNP检测', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('HF_S04') ? '已验收' : '缺失' }],
        },
        {
          stepId: 'HF_S05', name: '90天内完成心脏超声复查', deadlineDays: 90,
          completedDate: p.completedSteps.includes('HF_S05') ? '2026-04-05' : undefined,
          isCurrent: p.completedSteps.includes('HF_S04') && !p.completedSteps.includes('HF_S05'),
          evidenceItems: [{ code: 'EV_HF_ECHO_90D', name: '心脏超声复查', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('HF_S05') ? '已验收' : '缺失' }],
        },
      ],
    },
    {
      milestoneId: 'MS_HF_04',
      name: '6月专科随访与再住院预防',
      steps: [
        {
          stepId: 'HF_S06', name: '180天内完成心内科专科随访', deadlineDays: 180,
          completedDate: p.completedSteps.includes('HF_S06') ? '2026-07-01' : undefined,
          isCurrent: p.completedSteps.includes('HF_S05') && !p.completedSteps.includes('HF_S06'),
          evidenceItems: [{ code: 'EV_HF_SPECIALIST_6M', name: '6月专科随访', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('HF_S06') ? '已验收' : '缺失' }],
        },
      ],
    },
  ],

  FX: (p) => [
    {
      milestoneId: 'MS_FX_01',
      name: '入组评估与抗骨质疏松治疗启动',
      steps: [
        {
          stepId: 'FX_S01', name: '完成骨折风险与骨密度评估', deadlineDays: 14,
          completedDate: p.completedSteps.includes('FX_S01') ? p.enrolledDate : undefined,
          isCurrent: !p.completedSteps.includes('FX_S01'),
          evidenceItems: [{ code: 'EV_FX_BASE_ASSESS', name: '基线评估', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('FX_S01') ? '已验收' : '缺失' }],
        },
        {
          stepId: 'FX_S02', name: '30天内出现抗骨质疏松药物购药/处方', deadlineDays: 30,
          completedDate: p.completedSteps.includes('FX_S02') ? '2026-03-01' : undefined,
          isCurrent: p.completedSteps.includes('FX_S01') && !p.completedSteps.includes('FX_S02'),
          evidenceItems: [{ code: 'EV_FX_DRUG_30D', name: '抗骨质疏松药结算', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('FX_S02') ? '已验收' : '待验收' }],
        },
      ],
    },
    {
      milestoneId: 'MS_FX_02',
      name: '康复训练与防跌倒教育',
      steps: [
        {
          stepId: 'FX_S03', name: '完成防跌倒教育课程及居家评估', deadlineDays: 30,
          completedDate: p.completedSteps.includes('FX_S03') ? '2026-03-10' : undefined,
          isCurrent: p.completedSteps.includes('FX_S02') && !p.completedSteps.includes('FX_S03'),
          evidenceItems: [{ code: 'EV_FX_FALLPREV_EDU', name: '防跌倒教育完成', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('FX_S03') ? '已验收' : '缺失' }],
        },
      ],
    },
    {
      milestoneId: 'MS_FX_03',
      name: '90天检查与康复评估',
      steps: [
        {
          stepId: 'FX_S04', name: '90天内完成骨代谢生化指标检测', deadlineDays: 90,
          completedDate: p.completedSteps.includes('FX_S04') ? '2026-04-01' : undefined,
          isCurrent: p.completedSteps.includes('FX_S03') && !p.completedSteps.includes('FX_S04'),
          evidenceItems: [{ code: 'EV_FX_BONE_MARKER_90D', name: '骨代谢生化指标', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('FX_S04') ? '已验收' : '缺失' }],
        },
      ],
    },
    {
      milestoneId: 'MS_FX_04',
      name: '年度骨密度复查',
      steps: [
        {
          stepId: 'FX_S05', name: '365天内完成骨密度DXA复查', deadlineDays: 365,
          completedDate: p.completedSteps.includes('FX_S05') ? '2026-10-01' : undefined,
          isCurrent: p.completedSteps.includes('FX_S04') && !p.completedSteps.includes('FX_S05'),
          evidenceItems: [{ code: 'EV_FX_DXA_ANNUAL', name: '骨密度DXA复查', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('FX_S05') ? '已验收' : '缺失' }],
        },
      ],
    },
  ],

  CKD: (p) => [
    {
      milestoneId: 'MS_CKD_01',
      name: '入组评估与肾脏健康教育',
      steps: [
        {
          stepId: 'CKD_S01', name: '完成CKD基线评估问卷（分期/合并症）', deadlineDays: 7,
          completedDate: p.completedSteps.includes('CKD_S01') ? p.enrolledDate : undefined,
          isCurrent: !p.completedSteps.includes('CKD_S01'),
          evidenceItems: [{ code: 'EV_CKD_BASE_ASSESS', name: '基线评估完成', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('CKD_S01') ? '已验收' : '缺失' }],
        },
        {
          stepId: 'CKD_S02', name: '完成肾脏健康生活方式教育课程', deadlineDays: 14,
          completedDate: p.completedSteps.includes('CKD_S02') ? '2026-03-01' : undefined,
          isCurrent: p.completedSteps.includes('CKD_S01') && !p.completedSteps.includes('CKD_S02'),
          evidenceItems: [{ code: 'EV_CKD_EDU_DONE', name: '肾脏健康教育', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('CKD_S02') ? '已验收' : '缺失' }],
        },
      ],
    },
    {
      milestoneId: 'MS_CKD_02',
      name: '90天关键检查',
      steps: [
        {
          stepId: 'CKD_S03', name: '90天内完成肌酐/eGFR/尿白蛋白复查', deadlineDays: 90,
          completedDate: p.completedSteps.includes('CKD_S03') ? '2026-04-01' : undefined,
          isCurrent: p.completedSteps.includes('CKD_S02') && !p.completedSteps.includes('CKD_S03'),
          evidenceItems: [{ code: 'EV_CKD_LABS_90D', name: '肌酐/eGFR/尿白蛋白', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('CKD_S03') ? '已验收' : '缺失' }],
        },
      ],
    },
    {
      milestoneId: 'MS_CKD_03',
      name: '规范用药与血压/血糖达标',
      steps: [
        {
          stepId: 'CKD_S04', name: '30天出现肾脏保护用药结算记录', deadlineDays: 90,
          completedDate: p.completedSteps.includes('CKD_S04') ? '2026-04-10' : undefined,
          isCurrent: p.completedSteps.includes('CKD_S03') && !p.completedSteps.includes('CKD_S04'),
          evidenceItems: [{ code: 'EV_CKD_DRUG_90D', name: 'ACEI/ARB/SGLT2i结算', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('CKD_S04') ? '已验收' : '待验收' }],
        },
      ],
    },
    {
      milestoneId: 'MS_CKD_04',
      name: '6月专科随访',
      steps: [
        {
          stepId: 'CKD_S05', name: '180天内完成肾内科专科随访', deadlineDays: 180,
          completedDate: p.completedSteps.includes('CKD_S05') ? '2026-07-01' : undefined,
          isCurrent: p.completedSteps.includes('CKD_S04') && !p.completedSteps.includes('CKD_S05'),
          evidenceItems: [{ code: 'EV_CKD_SPECIALIST_6M', name: '6月肾内科随访', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('CKD_S05') ? '已验收' : '缺失' }],
        },
      ],
    },
  ],

  SMI: (p) => [
    {
      milestoneId: 'MS_SMI_01',
      name: '入组建档与规范治疗核实',
      steps: [
        {
          stepId: 'SMI_S01', name: '完成严重精神障碍基线评估与监护人信息采集', deadlineDays: 7,
          completedDate: p.completedSteps.includes('SMI_S01') ? p.enrolledDate : undefined,
          isCurrent: !p.completedSteps.includes('SMI_S01'),
          evidenceItems: [{ code: 'EV_SMI_BASE_ASSESS', name: '基线评估完成', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('SMI_S01') ? '已验收' : '缺失' }],
        },
        {
          stepId: 'SMI_S02', name: '核实精神科门诊规律就诊记录（30天内≥1次）', deadlineDays: 30,
          completedDate: p.completedSteps.includes('SMI_S02') ? '2026-03-01' : undefined,
          isCurrent: p.completedSteps.includes('SMI_S01') && !p.completedSteps.includes('SMI_S02'),
          evidenceItems: [{ code: 'EV_SMI_PSYCH_VISIT', name: '精神科规律就诊', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('SMI_S02') ? '已验收' : '待验收' }],
        },
      ],
    },
    {
      milestoneId: 'MS_SMI_02',
      name: '30天规范用药核实',
      steps: [
        {
          stepId: 'SMI_S03', name: '30天内出现抗精神病药物购药/处方结算', deadlineDays: 30,
          completedDate: p.completedSteps.includes('SMI_S03') ? '2026-03-10' : undefined,
          isCurrent: p.completedSteps.includes('SMI_S02') && !p.completedSteps.includes('SMI_S03'),
          evidenceItems: [{ code: 'EV_SMI_DRUG_30D', name: '抗精神病药结算', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('SMI_S03') ? '已验收' : '待验收' }],
        },
      ],
    },
    {
      milestoneId: 'MS_SMI_03',
      name: '90天社区随访',
      steps: [
        {
          stepId: 'SMI_S04', name: '90天内完成2次及以上社区精神卫生随访', deadlineDays: 90,
          completedDate: p.completedSteps.includes('SMI_S04') ? '2026-04-01' : undefined,
          isCurrent: p.completedSteps.includes('SMI_S03') && !p.completedSteps.includes('SMI_S04'),
          evidenceItems: [{ code: 'EV_SMI_COMMUNITY_FOLLOWUP', name: '社区随访记录', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('SMI_S04') ? '已验收' : '缺失' }],
        },
      ],
    },
    {
      milestoneId: 'MS_SMI_04',
      name: '180天稳定性评估',
      steps: [
        {
          stepId: 'SMI_S05', name: '180天内完成精神科专科随访+稳定性评估', deadlineDays: 180,
          completedDate: p.completedSteps.includes('SMI_S05') ? '2026-07-01' : undefined,
          isCurrent: p.completedSteps.includes('SMI_S04') && !p.completedSteps.includes('SMI_S05'),
          evidenceItems: [{ code: 'EV_SMI_STABILITY_6M', name: '稳定性评估记录', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('SMI_S05') ? '已验收' : '缺失' }],
        },
      ],
    },
  ],

  LUNG: (p) => [
    {
      milestoneId: 'MS_LUNG_01',
      name: '入组基线评估与筛查完成',
      steps: [
        {
          stepId: 'LUNG_S01', name: '完成肺癌风险基线评估问卷（吸烟史/职业暴露）', deadlineDays: 7,
          completedDate: p.completedSteps.includes('LUNG_S01') ? p.enrolledDate : undefined,
          isCurrent: !p.completedSteps.includes('LUNG_S01'),
          evidenceItems: [{ code: 'EV_LUNG_BASE_ASSESS', name: '基线评估完成', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('LUNG_S01') ? '已验收' : '缺失' }],
        },
        {
          stepId: 'LUNG_S02', name: '完成低剂量CT肺部筛查（LDCT）', deadlineDays: 30,
          completedDate: p.completedSteps.includes('LUNG_S02') ? '2026-03-10' : undefined,
          isCurrent: p.completedSteps.includes('LUNG_S01') && !p.completedSteps.includes('LUNG_S02'),
          evidenceItems: [{ code: 'EV_LUNG_LDCT_DONE', name: '低剂量CT筛查', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('LUNG_S02') ? '已验收' : '待验收' }],
        },
      ],
    },
    {
      milestoneId: 'MS_LUNG_02',
      name: '术后/治疗后1月随访',
      steps: [
        {
          stepId: 'LUNG_S03', name: '30天内完成肿瘤科/胸外科门诊随访', deadlineDays: 30,
          completedDate: p.completedSteps.includes('LUNG_S03') ? '2026-03-20' : undefined,
          isCurrent: p.completedSteps.includes('LUNG_S02') && !p.completedSteps.includes('LUNG_S03'),
          evidenceItems: [{ code: 'EV_LUNG_ONCO_FOLLOWUP_30D', name: '肿瘤科随访记录', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('LUNG_S03') ? '已验收' : '缺失' }],
        },
      ],
    },
    {
      milestoneId: 'MS_LUNG_03',
      name: '6月影像复查',
      steps: [
        {
          stepId: 'LUNG_S04', name: '180天内完成胸部CT复查', deadlineDays: 180,
          completedDate: p.completedSteps.includes('LUNG_S04') ? '2026-07-01' : undefined,
          isCurrent: p.completedSteps.includes('LUNG_S03') && !p.completedSteps.includes('LUNG_S04'),
          evidenceItems: [{ code: 'EV_LUNG_CT_6M', name: '6月胸部CT复查', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('LUNG_S04') ? '已验收' : '缺失' }],
        },
      ],
    },
    {
      milestoneId: 'MS_LUNG_04',
      name: '年度随访与影像评估',
      steps: [
        {
          stepId: 'LUNG_S05', name: '365天内完成年度CT+肿瘤标志物复查', deadlineDays: 365,
          completedDate: p.completedSteps.includes('LUNG_S05') ? '2026-11-01' : undefined,
          isCurrent: p.completedSteps.includes('LUNG_S04') && !p.completedSteps.includes('LUNG_S05'),
          evidenceItems: [
            { code: 'EV_LUNG_CT_ANNUAL', name: '年度胸部CT', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('LUNG_S05') ? '已验收' : '缺失' },
            { code: 'EV_LUNG_MARKER_ANNUAL', name: '肿瘤标志物年度复查', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('LUNG_S05') ? '已验收' : '缺失' },
          ],
        },
      ],
    },
  ],

  CRC: (p) => [
    {
      milestoneId: 'MS_CRC_01',
      name: '入组与结直肠癌筛查完成',
      steps: [
        {
          stepId: 'CRC_S01', name: '完成结直肠癌风险基线评估问卷', deadlineDays: 7,
          completedDate: p.completedSteps.includes('CRC_S01') ? p.enrolledDate : undefined,
          isCurrent: !p.completedSteps.includes('CRC_S01'),
          evidenceItems: [{ code: 'EV_CRC_BASE_ASSESS', name: '基线评估完成', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('CRC_S01') ? '已验收' : '缺失' }],
        },
        {
          stepId: 'CRC_S02', name: '完成肠镜检查或粪便DNA/FIT检测', deadlineDays: 45,
          completedDate: p.completedSteps.includes('CRC_S02') ? '2026-03-15' : undefined,
          isCurrent: p.completedSteps.includes('CRC_S01') && !p.completedSteps.includes('CRC_S02'),
          evidenceItems: [{ code: 'EV_CRC_SCOPE_DONE', name: '肠镜/粪便DNA筛查', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('CRC_S02') ? '已验收' : '待验收' }],
        },
      ],
    },
    {
      milestoneId: 'MS_CRC_02',
      name: '术后/治疗后1月随访',
      steps: [
        {
          stepId: 'CRC_S03', name: '30天内完成肿瘤科/外科门诊随访', deadlineDays: 30,
          completedDate: p.completedSteps.includes('CRC_S03') ? '2026-03-25' : undefined,
          isCurrent: p.completedSteps.includes('CRC_S02') && !p.completedSteps.includes('CRC_S03'),
          evidenceItems: [{ code: 'EV_CRC_ONCO_FOLLOWUP_30D', name: '肿瘤科随访记录', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('CRC_S03') ? '已验收' : '缺失' }],
        },
      ],
    },
    {
      milestoneId: 'MS_CRC_03',
      name: '6月肿瘤标志物与影像复查',
      steps: [
        {
          stepId: 'CRC_S04', name: '180天内完成CEA+腹部影像学复查', deadlineDays: 180,
          completedDate: p.completedSteps.includes('CRC_S04') ? '2026-07-01' : undefined,
          isCurrent: p.completedSteps.includes('CRC_S03') && !p.completedSteps.includes('CRC_S04'),
          evidenceItems: [{ code: 'EV_CRC_CEA_IMAGE_6M', name: 'CEA+影像复查', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('CRC_S04') ? '已验收' : '缺失' }],
        },
      ],
    },
    {
      milestoneId: 'MS_CRC_04',
      name: '年度肠镜复查',
      steps: [
        {
          stepId: 'CRC_S05', name: '365天内完成年度肠镜+肿瘤标志物', deadlineDays: 365,
          completedDate: p.completedSteps.includes('CRC_S05') ? '2026-11-01' : undefined,
          isCurrent: p.completedSteps.includes('CRC_S04') && !p.completedSteps.includes('CRC_S05'),
          evidenceItems: [
            { code: 'EV_CRC_SCOPE_ANNUAL', name: '年度肠镜', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('CRC_S05') ? '已验收' : '缺失' },
            { code: 'EV_CRC_MARKER_ANNUAL', name: '肿瘤标志物年度复查', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('CRC_S05') ? '已验收' : '缺失' },
          ],
        },
      ],
    },
  ],

  GC: (p) => [
    {
      milestoneId: 'MS_GC_01',
      name: '入组与胃癌高风险筛查完成',
      steps: [
        {
          stepId: 'GC_S01', name: '完成胃癌风险基线评估问卷（Hp感染史/家族史）', deadlineDays: 7,
          completedDate: p.completedSteps.includes('GC_S01') ? p.enrolledDate : undefined,
          isCurrent: !p.completedSteps.includes('GC_S01'),
          evidenceItems: [{ code: 'EV_GC_BASE_ASSESS', name: '基线评估完成', sourceType: 'PLATFORM_DB', status: p.completedSteps.includes('GC_S01') ? '已验收' : '缺失' }],
        },
        {
          stepId: 'GC_S02', name: '完成胃镜检查（高风险者）', deadlineDays: 45,
          completedDate: p.completedSteps.includes('GC_S02') ? '2026-03-15' : undefined,
          isCurrent: p.completedSteps.includes('GC_S01') && !p.completedSteps.includes('GC_S02'),
          evidenceItems: [{ code: 'EV_GC_GASTRO_DONE', name: '胃镜检查完成', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('GC_S02') ? '已验收' : '待验收' }],
        },
      ],
    },
    {
      milestoneId: 'MS_GC_02',
      name: '术后/治疗后1月随访',
      steps: [
        {
          stepId: 'GC_S03', name: '30天内完成肿瘤科/消化科门诊随访', deadlineDays: 30,
          completedDate: p.completedSteps.includes('GC_S03') ? '2026-03-25' : undefined,
          isCurrent: p.completedSteps.includes('GC_S02') && !p.completedSteps.includes('GC_S03'),
          evidenceItems: [{ code: 'EV_GC_ONCO_FOLLOWUP_30D', name: '肿瘤科随访记录', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('GC_S03') ? '已验收' : '缺失' }],
        },
      ],
    },
    {
      milestoneId: 'MS_GC_03',
      name: '6月肿瘤标志物与影像复查',
      steps: [
        {
          stepId: 'GC_S04', name: '180天内完成CEA/CA199+腹部影像复查', deadlineDays: 180,
          completedDate: p.completedSteps.includes('GC_S04') ? '2026-07-01' : undefined,
          isCurrent: p.completedSteps.includes('GC_S03') && !p.completedSteps.includes('GC_S04'),
          evidenceItems: [{ code: 'EV_GC_MARKER_IMAGE_6M', name: 'CEA/CA199+影像复查', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('GC_S04') ? '已验收' : '缺失' }],
        },
      ],
    },
    {
      milestoneId: 'MS_GC_04',
      name: '年度胃镜与肿瘤标志物复查',
      steps: [
        {
          stepId: 'GC_S05', name: '365天内完成年度胃镜+CEA/CA199', deadlineDays: 365,
          completedDate: p.completedSteps.includes('GC_S05') ? '2026-11-01' : undefined,
          isCurrent: p.completedSteps.includes('GC_S04') && !p.completedSteps.includes('GC_S05'),
          evidenceItems: [
            { code: 'EV_GC_GASTRO_ANNUAL', name: '年度胃镜', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('GC_S05') ? '已验收' : '缺失' },
            { code: 'EV_GC_MARKER_ANNUAL', name: '肿瘤标志物年度复查', sourceType: 'INSURANCE_DB', status: p.completedSteps.includes('GC_S05') ? '已验收' : '缺失' },
          ],
        },
      ],
    },
  ],
};

function getDrawerMilestones(patient: MilestonePatientRecord): DrawerMilestone[] {
  const builder = DISEASE_MILESTONES[patient.diseaseCode];
  if (builder) return builder(patient);
  // Fallback for unknown disease codes
  return [];
}

// ─── Color helpers ──────────────────────────────────────────────────────────

const DISEASE_COLOR_MAP: Record<string, { bg: string; text: string; border: string }> = {
  red: { bg: 'bg-red-100', text: 'text-red-700', border: 'border-red-200' },
  orange: { bg: 'bg-orange-100', text: 'text-orange-700', border: 'border-orange-200' },
  rose: { bg: 'bg-rose-100', text: 'text-rose-700', border: 'border-rose-200' },
  blue: { bg: 'bg-blue-100', text: 'text-blue-700', border: 'border-blue-200' },
  purple: { bg: 'bg-purple-100', text: 'text-purple-700', border: 'border-purple-200' },
  green: { bg: 'bg-green-100', text: 'text-green-700', border: 'border-green-200' },
  teal: { bg: 'bg-teal-100', text: 'text-teal-700', border: 'border-teal-200' },
  amber: { bg: 'bg-amber-100', text: 'text-amber-700', border: 'border-amber-200' },
  cyan: { bg: 'bg-cyan-100', text: 'text-cyan-700', border: 'border-cyan-200' },
  violet: { bg: 'bg-violet-100', text: 'text-violet-700', border: 'border-violet-200' },
  slate: { bg: 'bg-slate-100', text: 'text-slate-700', border: 'border-slate-200' },
  emerald: { bg: 'bg-emerald-100', text: 'text-emerald-700', border: 'border-emerald-200' },
};

const AVATAR_COLOR_MAP: Record<string, string> = {
  red: 'bg-red-500', orange: 'bg-orange-500', rose: 'bg-rose-500',
  blue: 'bg-blue-500', purple: 'bg-purple-500', green: 'bg-green-500', teal: 'bg-teal-500',
  amber: 'bg-amber-500', cyan: 'bg-cyan-500', violet: 'bg-violet-500',
  slate: 'bg-slate-500', emerald: 'bg-emerald-500',
};

const STATUS_CFG: Record<MilestoneStatus, { label: string; cls: string }> = {
  IN_PROGRESS: { label: '进行中', cls: 'bg-blue-100 text-blue-700' },
  NEAR_DEADLINE: { label: '即将超时', cls: 'bg-amber-100 text-amber-700' },
  OVERDUE: { label: '已超时', cls: 'bg-red-100 text-red-700' },
  COMPLETED: { label: '已完成', cls: 'bg-green-100 text-green-700' },
};

const EVIDENCE_STATUS_CLS: Record<EvidenceItemStatus, string> = {
  '已验收': 'bg-green-100 text-green-700',
  '待验收': 'bg-amber-100 text-amber-700',
  '缺失': 'bg-red-100 text-red-700',
};

const DISEASE_META_LOOKUP: Record<string, { name: string; color: string }> = {
  HTN: { name: '高血压', color: 'red' },
  DM: { name: '糖尿病', color: 'orange' },
  CHD: { name: '冠心病', color: 'rose' },
  COPD: { name: '慢阻肺', color: 'teal' },
  STROKE: { name: '脑卒中', color: 'blue' },
  HEALTHY: { name: '健康成人', color: 'green' },
  CHILDREN: { name: '儿童', color: 'amber' },
  DEM: { name: '认知障碍', color: 'purple' },
  HF: { name: '心力衰竭', color: 'violet' },
  FX: { name: '脆性骨折', color: 'cyan' },
  CKD: { name: '慢性肾脏病', color: 'slate' },
  SMI: { name: '严重精神障碍', color: 'purple' },
  LUNG: { name: '肺癌', color: 'emerald' },
  CRC: { name: '结直肠癌', color: 'amber' },
  GC: { name: '胃癌', color: 'rose' },
};

function convertApiToMock(record: MilestoneTrackerRecord): MilestonePatientRecord {
  const disease = DISEASE_META_LOOKUP[record.diseaseCode] ?? { name: record.diseaseCode, color: 'slate' };
  return {
    id: record.id,
    name: record.name,
    personaKey: record.personaKey,
    diseaseCode: record.diseaseCode,
    diseaseName: disease.name,
    diseaseColor: disease.color,
    populationTag: 'QUEUE',
    tier: 'QUEUE',
    currentMilestoneId: record.currentMilestoneId ?? 'MS_FALLBACK',
    currentMilestoneName: record.currentMilestoneName ?? '全部完成',
    currentStepId: record.currentStepId ?? 'DONE',
    currentStepName: record.currentStepName ?? '全部步骤完成',
    deadlineDays: record.deadlineDays,
    enrolledDate: record.enrolledDate,
    completedSteps: record.completedSteps,
    evidenceStatus: [],
    status: record.status,
  };
}

// ─── Component ──────────────────────────────────────────────────────────────

const MilestoneTrackerPage: React.FC = () => {
  const [activeDisease, setActiveDisease] = useState('ALL');
  const [activeStatus, setActiveStatus] = useState<MilestoneStatus | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<MilestonePatientRecord | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [apiPatients, setApiPatients] = useState<MilestonePatientRecord[]>([]);

  useEffect(() => {
    getMilestoneTracker(activeDisease, activeStatus)
      .then((data) => {
        setApiPatients(data.map(convertApiToMock));
      })
      .catch(() => {
        setApiPatients([]);
      });
  }, [activeDisease, activeStatus]);

  const displayPatients = apiPatients;

  // Filter
  const filtered = useMemo(() => {
    return displayPatients.filter(p => {
      if (activeDisease !== 'ALL' && p.diseaseCode !== activeDisease) return false;
      if (activeStatus !== 'ALL' && p.status !== activeStatus) return false;
      if (searchQuery && !p.name.includes(searchQuery)) return false;
      return true;
    });
  }, [activeDisease, activeStatus, searchQuery, displayPatients]);

  // Stats
  const stats = useMemo(() => {
    const all = displayPatients;
    return {
      inProgress: all.filter(p => p.status === 'IN_PROGRESS').length,
      nearDeadline: all.filter(p => p.status === 'NEAR_DEADLINE').length,
      overdue: all.filter(p => p.status === 'OVERDUE').length,
      completed: all.filter(p => p.status === 'COMPLETED').length,
    };
  }, [displayPatients]);

  const openDrawer = (p: MilestonePatientRecord) => {
    setSelectedPatient(p);
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    setTimeout(() => setSelectedPatient(null), 300);
  };

  return (
    <div className="p-6 space-y-5 relative">
      {/* Header */}
      <div>
        <h2 className="text-xl font-black text-gray-900">里程碑进展追踪</h2>
        <p className="text-sm text-gray-400 mt-0.5">专病管理患者实时进展监控</p>
      </div>

      {/* Filter bar */}
      <div className="space-y-3">
        {/* Disease pills */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold text-gray-400 mr-1">病种</span>
          {DISEASE_FILTERS.map(d => (
            <button
              key={d.code}
              onClick={() => setActiveDisease(d.code)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                activeDisease === d.code
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          {/* Status pills */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-gray-400 mr-1">状态</span>
            {STATUS_FILTERS.map(s => (
              <button
                key={s.code}
                onClick={() => setActiveStatus(s.code)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                  activeStatus === s.code
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
          {/* Search */}
          <div className="relative ml-auto">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400" />
            <input
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="搜索患者姓名"
              className="pl-8 pr-3 py-1.5 text-xs border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-400 w-48"
            />
          </div>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-4 gap-4">
        {[
          { label: '进行中', value: stats.inProgress, unit: '人', status: 'IN_PROGRESS' as MilestoneStatus, color: 'text-blue-600', bg: 'bg-blue-50', border: 'border-blue-100', ring: 'ring-blue-400' },
          { label: '即将超时', value: stats.nearDeadline, unit: '人', status: 'NEAR_DEADLINE' as MilestoneStatus, color: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-100', ring: 'ring-amber-400' },
          { label: '已超时', value: stats.overdue, unit: '人', status: 'OVERDUE' as MilestoneStatus, color: 'text-red-600', bg: 'bg-red-50', border: 'border-red-100', ring: 'ring-red-400' },
          { label: '本月完成', value: stats.completed, unit: '人', status: 'COMPLETED' as MilestoneStatus, color: 'text-green-600', bg: 'bg-green-50', border: 'border-green-100', ring: 'ring-green-400' },
        ].map(s => (
          <button
            key={s.label}
            onClick={() => setActiveStatus(activeStatus === s.status ? 'ALL' : s.status)}
            className={`${s.bg} rounded-xl border ${s.border} p-5 text-left w-full transition-all hover:opacity-80 ${activeStatus === s.status ? `ring-2 ${s.ring}` : ''}`}
          >
            <span className={`text-2xl font-black ${s.color}`}>{s.value}</span>
            <span className={`text-sm ${s.color} ml-1`}>{s.unit}</span>
            <p className="text-xs text-gray-400 mt-1">{s.label}</p>
          </button>
        ))}
      </div>

      {/* Patient list */}
      <div className="space-y-3">
        {filtered.length === 0 && (
          <div className="text-center py-12 text-gray-400 text-sm">暂无匹配患者</div>
        )}
        {filtered.map(p => {
          const dc = DISEASE_COLOR_MAP[p.diseaseColor] || DISEASE_COLOR_MAP.red;
          const ac = AVATAR_COLOR_MAP[p.diseaseColor] || 'bg-gray-500';
          const sc = STATUS_CFG[p.status];
          // milestone stepper: 3 nodes
          const totalSteps = p.completedSteps.length + 1 + 1; // completed + current + 1 upcoming
          const completedCount = p.completedSteps.length;

          return (
            <div
              key={p.id}
              className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 hover:border-gray-200 transition-colors"
            >
              <div className="flex items-start gap-4">
                {/* Left: avatar + name + badges */}
                <div className="flex items-center gap-3 min-w-[180px]">
                  <div className={`w-10 h-10 ${ac} rounded-full flex items-center justify-center text-white font-black text-sm shrink-0`}>
                    {p.name[0]}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-gray-900 text-sm">{p.name}</span>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${dc.bg} ${dc.text}`}>
                        {p.diseaseName}
                      </span>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        p.tier === 'HIGH_RISK' ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-600'
                      }`}>
                        {p.tier === 'HIGH_RISK' ? '高危' : '标准'}
                      </span>
                    </div>
                    <span className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-bold ${sc.cls}`}>
                      {sc.label}
                    </span>
                  </div>
                </div>

                {/* Center: milestone stepper + current step */}
                <div className="flex-1 min-w-0">
                  {/* Compact stepper */}
                  <div className="flex items-center gap-1 mb-2">
                    {Array.from({ length: Math.min(totalSteps, 5) }).map((_, i) => {
                      const isCompleted = i < completedCount;
                      const isCurrent = i === completedCount;
                      return (
                        <React.Fragment key={i}>
                          {i > 0 && (
                            <div className={`h-0.5 flex-1 max-w-[40px] ${isCompleted || isCurrent ? 'bg-blue-200' : 'bg-gray-200'}`} />
                          )}
                          <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                            isCompleted ? 'bg-green-500' :
                            isCurrent ? 'bg-blue-500' :
                            'bg-gray-200'
                          }`}>
                            {isCompleted ? (
                              <CheckCircle className="w-3 h-3 text-white" />
                            ) : isCurrent ? (
                              <span className="w-2 h-2 bg-white rounded-full animate-pulse" />
                            ) : (
                              <span className="w-2 h-2 bg-gray-400 rounded-full" />
                            )}
                          </div>
                        </React.Fragment>
                      );
                    })}
                  </div>
                  {/* Current step info */}
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-gray-500 truncate">{p.currentStepName}</span>
                    {p.status !== 'COMPLETED' && (
                      <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${
                        p.deadlineDays < 0 ? 'bg-red-100 text-red-700' :
                        p.deadlineDays <= 7 ? 'bg-amber-100 text-amber-700' :
                        'bg-blue-100 text-blue-700'
                      }`}>
                        {p.deadlineDays < 0 ? `超期${Math.abs(p.deadlineDays)}天` : `${p.deadlineDays}天剩余`}
                      </span>
                    )}
                    {p.status === 'COMPLETED' && (
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-green-100 text-green-700">
                        全部完成
                      </span>
                    )}
                  </div>
                </div>

                {/* Right: evidence mini-list + actions */}
                <div className="flex items-start gap-4 shrink-0">
                  {/* Evidence */}
                  <div className="space-y-1 min-w-[180px]">
                    {p.evidenceStatus.slice(0, 3).map(ev => (
                      <div key={ev.code} className="flex items-center gap-1.5 text-[10px]">
                        {ev.sourceType === 'INSURANCE_DB' ? (
                          <span className="px-1 py-0.5 rounded bg-blue-50 text-blue-600 font-bold">医保</span>
                        ) : (
                          <span className="px-1 py-0.5 rounded bg-violet-50 text-violet-600 font-bold">平台</span>
                        )}
                        <span className="text-gray-500 truncate">{ev.name}</span>
                        <span className={`px-1 py-0.5 rounded font-bold ml-auto ${EVIDENCE_STATUS_CLS[ev.status]}`}>
                          {ev.status}
                        </span>
                      </div>
                    ))}
                  </div>
                  {/* Actions */}
                  <div className="flex flex-col gap-1.5">
                    <button
                      onClick={() => openDrawer(p)}
                      className="px-3 py-1.5 text-[11px] font-bold text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-50 transition-colors flex items-center gap-1"
                    >
                      查看详情 <ChevronRight className="w-3 h-3" />
                    </button>
                    <button className="px-3 py-1.5 text-[11px] font-bold text-gray-500 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors flex items-center gap-1">
                      <Bell className="w-3 h-3" /> 推送提醒
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Drawer overlay */}
      {(drawerOpen || selectedPatient) && (
        <div
          className={`fixed inset-0 z-40 bg-black/30 transition-opacity duration-300 ${drawerOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
          onClick={closeDrawer}
        />
      )}

      {/* Detail drawer */}
      <div
        className={`fixed top-0 right-0 h-full w-[520px] z-50 bg-white shadow-2xl transform transition-transform duration-300 ease-in-out overflow-y-auto ${
          drawerOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {selectedPatient && (() => {
          const p = selectedPatient;
          const dc = DISEASE_COLOR_MAP[p.diseaseColor] || DISEASE_COLOR_MAP.red;
          const milestones = getDrawerMilestones(p);

          return (
            <div className="flex flex-col h-full">
              {/* Drawer header */}
              <div className="p-6 border-b border-gray-100 shrink-0">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-lg font-black text-gray-900">{p.name}</h3>
                  <button onClick={closeDrawer} className="text-gray-400 hover:text-gray-600">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`px-2 py-0.5 rounded text-xs font-bold ${dc.bg} ${dc.text}`}>{p.diseaseName}</span>
                  <span className={`px-2 py-0.5 rounded text-xs font-bold ${
                    p.tier === 'HIGH_RISK' ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-600'
                  }`}>
                    {p.tier === 'HIGH_RISK' ? '高危' : '标准'}
                  </span>
                  <span className="text-xs text-gray-400 flex items-center gap-1">
                    <Calendar className="w-3 h-3" /> 入组: {p.enrolledDate}
                  </span>
                </div>
              </div>

              {/* Drawer body */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {/* Full milestone stepper */}
                <div>
                  <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-4">里程碑进度</h4>
                  <div className="space-y-6">
                    {milestones.map((ms, mi) => (
                      <div key={ms.milestoneId}>
                        <div className="flex items-center gap-2 mb-3">
                          <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black ${
                            ms.steps.every(s => s.completedDate) ? 'bg-green-500 text-white' :
                            ms.steps.some(s => s.isCurrent) ? 'bg-blue-500 text-white' :
                            'bg-gray-200 text-gray-500'
                          }`}>
                            {mi + 1}
                          </div>
                          <span className="text-sm font-bold text-gray-900">{ms.name}</span>
                        </div>
                        <div className="ml-3 border-l-2 border-gray-100 pl-5 space-y-3">
                          {ms.steps.map(step => {
                            const isCompleted = !!step.completedDate;
                            const isCurrent = step.isCurrent;
                            return (
                              <div key={step.stepId} className={`rounded-lg p-3 ${
                                isCompleted ? 'bg-green-50 border border-green-100' :
                                isCurrent ? 'bg-blue-50 border border-blue-200' :
                                'bg-gray-50 border border-gray-100'
                              }`}>
                                <div className="flex items-start gap-2">
                                  <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                                    isCompleted ? 'bg-green-500' : isCurrent ? 'bg-blue-500' : 'bg-gray-300'
                                  }`}>
                                    {isCompleted ? (
                                      <CheckCircle className="w-3 h-3 text-white" />
                                    ) : isCurrent ? (
                                      <span className="w-2 h-2 bg-white rounded-full animate-pulse" />
                                    ) : (
                                      <Clock className="w-3 h-3 text-white" />
                                    )}
                                  </div>
                                  <div className="flex-1 min-w-0">
                                    <p className={`text-xs font-bold ${isCompleted ? 'text-green-700' : isCurrent ? 'text-blue-700' : 'text-gray-500'}`}>
                                      {step.name}
                                    </p>
                                    {isCompleted && (
                                      <p className="text-[10px] text-green-600 mt-0.5">
                                        完成于 {step.completedDate}
                                      </p>
                                    )}
                                    {isCurrent && p.status !== 'COMPLETED' && (
                                      <p className={`text-[10px] mt-0.5 font-bold ${
                                        p.deadlineDays < 0 ? 'text-red-600' : p.deadlineDays <= 7 ? 'text-amber-600' : 'text-blue-600'
                                      }`}>
                                        {p.deadlineDays < 0 ? `超期 ${Math.abs(p.deadlineDays)} 天` : `剩余 ${p.deadlineDays} 天`}
                                      </p>
                                    )}
                                    {/* Evidence for this step */}
                                    {isCurrent && step.evidenceItems.length > 0 && (
                                      <div className="mt-2 space-y-1">
                                        {step.evidenceItems.map(ev => (
                                          <div key={ev.code} className="flex items-center gap-1.5 text-[10px]">
                                            {ev.sourceType === 'INSURANCE_DB' ? (
                                              <Database className="w-3 h-3 text-blue-500" />
                                            ) : (
                                              <Cpu className="w-3 h-3 text-violet-500" />
                                            )}
                                            <span className="text-gray-500">{ev.name}</span>
                                            <span className={`px-1 py-0.5 rounded font-bold ${EVIDENCE_STATUS_CLS[ev.status]}`}>
                                              {ev.status}
                                            </span>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Evidence dual-track section */}
                <div>
                  <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">证据双轨验收</h4>
                  <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
                    <table className="w-full">
                      <thead>
                        <tr className="bg-gray-50">
                          <th className="text-[10px] font-bold text-gray-400 uppercase px-3 py-2 text-left">证据项</th>
                          <th className="text-[10px] font-bold text-gray-400 uppercase px-3 py-2 text-left">来源</th>
                          <th className="text-[10px] font-bold text-gray-400 uppercase px-3 py-2 text-left">状态</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50">
                        {p.evidenceStatus.map(ev => (
                          <tr key={ev.code}>
                            <td className="px-3 py-2 text-xs text-gray-700 font-medium">{ev.name}</td>
                            <td className="px-3 py-2">
                              {ev.sourceType === 'INSURANCE_DB' ? (
                                <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-600 text-[10px] font-bold">医保数据库</span>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded bg-violet-50 text-violet-600 text-[10px] font-bold">平台数据库</span>
                              )}
                            </td>
                            <td className="px-3 py-2">
                              <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${EVIDENCE_STATUS_CLS[ev.status]}`}>
                                {ev.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Drawer footer actions */}
              <div className="p-4 border-t border-gray-100 flex gap-3 shrink-0 bg-gray-50">
                <button className="flex-1 py-2.5 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 transition-colors flex items-center justify-center gap-1">
                  <CheckCircle className="w-3.5 h-3.5" /> 标记完成
                </button>
                <button className="flex-1 py-2.5 border border-gray-200 text-gray-600 rounded-lg text-xs font-bold hover:bg-gray-50 transition-colors flex items-center justify-center gap-1">
                  <Shield className="w-3.5 h-3.5" /> 豁免此步骤
                </button>
                <button className="flex-1 py-2.5 border border-red-200 text-red-600 rounded-lg text-xs font-bold hover:bg-red-50 transition-colors flex items-center justify-center gap-1">
                  <ArrowUpRight className="w-3.5 h-3.5" /> 升级为高危
                </button>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
};

export default MilestoneTrackerPage;
