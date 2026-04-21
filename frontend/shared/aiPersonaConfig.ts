/**
 * AI Persona Configuration — Single Source of Truth
 *
 * To add a new persona/condition:
 *   1. Add entries to PATIENT_BP_AI, PATIENT_TASK_AI_EXPLAIN (参保人端)
 *   2. Add entry to DOCTOR_RESIDENT_RISK, DOCTOR_TASK_AI (医生端)
 *   3. Add entries to CAREGIVER_CLIENT_AI, CAREGIVER_SERVICE_PREFILL + update CAREGIVER_ORDER_CLIENT_MAP (照护师端)
 *
 * All three apps will automatically reflect the new data — no other files need changing.
 */

// ── Types ──────────────────────────────────────────────────────────────────────

export interface BpAiInsight {
  severity: 'normal' | 'warning' | 'alert';
  trend: 'stable' | 'rising' | 'falling';
  message: string;
  suggestion: string;
  actionLabel?: string;
  actionPage?: string;
}

export interface TaskAiExplain {
  blood_pressure?: string;
  blood_glucose?: string;
  medication?: string;
  followup?: string;
  exercise?: string;
  screening?: string;
  default: string;
}

export interface ResidentAiRisk {
  severity: 'normal' | 'warning' | 'alert';
  riskLabel: string;
  interpretation: string;
  recommendation: string;
  riskBullets: string[];
}

export interface TaskAiSummary {
  patientContext: string;
  urgencyReason: string;
  draftPlan: string;
  suggestedActions: string[];
}

export interface ClientAiAlert {
  hasAlert: boolean;
  severity: 'warning' | 'alert';
  message: string;
  referenceValue: string;
  checkPoints: string[];
}

export interface ClientAiItemExplain {
  [itemId: string]: string;
}

export interface ServicePrefill {
  clientName: string;
  summary: string;
  highlights: string[];
  followUpNeeded: boolean;
  followUpReason?: string;
}

// ── 参保人端 Config (keyed by PersonaKey) ────────────────────────────────────

export const PATIENT_BP_AI: Record<string, BpAiInsight> = {
  li_father: {
    severity: 'alert',
    trend: 'rising',
    message: '本周血压偏高5次，收缩压均值162mmHg，较上周上升8%',
    suggestion: '建议本周内完成家医复诊，检查用药依从性',
    actionLabel: '查看血压',
    actionPage: 'blood-pressure',
  },
  li_mother: {
    severity: 'warning',
    trend: 'stable',
    message: '血压控制在临界值附近，近7天均值138/88mmHg',
    suggestion: '继续保持低盐饮食，下周随访时告知医生',
  },
  li_main: {
    severity: 'normal',
    trend: 'stable',
    message: '血压控制良好，近7天均值118/76mmHg',
    suggestion: '保持现有生活习惯',
  },
  li_wife: {
    severity: 'normal',
    trend: 'stable',
    message: '血压正常范围',
    suggestion: '定期监测即可',
  },
  li_child: {
    severity: 'normal',
    trend: 'stable',
    message: '血压正常',
    suggestion: '保持健康生活习惯',
  },
  // 黄阿姨 — 慢阻肺（COPD）：监测血氧饱和度，呼吸功能替代血压作为核心指标
  huang_ayi: {
    severity: 'warning',
    trend: 'falling',
    message: '近3天血氧饱和度（SpO₂）均值93%，低于目标值95%，呼吸功能轻度下降',
    suggestion: '建议本周完成肺功能随访，评估是否需要家庭氧疗',
    actionLabel: '查看血氧记录',
    actionPage: 'blood-pressure',
  },
};

export const PATIENT_TASK_AI_EXPLAIN: Record<string, TaskAiExplain> = {
  li_father: {
    blood_pressure: '你本周收缩压均值162mmHg，连续5天偏高，属于3级高血压预警。完成这项血压监测任务，能帮助家医及时掌握你的控制情况，避免心脑血管急性事件风险。',
    medication:     '你近期氨氯地平漏服3次，用药依从性下降是血压升高的主因。按时记录用药情况，医生可在随访时精准调整你的降压方案。',
    followup:       '你上次随访已逾期12天，本次随访的重点是评估血压控制和用药方案。脑梗恢复期的血压管理直接影响复发风险，这次任务优先级高。',
    exercise:       '规律的低强度有氧运动（每日步行30分钟）可帮助收缩压下降5-8mmHg。结合你目前的高血压3级状态，坚持运动是非药物干预的重要一环。',
    screening:      '高血压长期控制不佳会导致心、脑、肾靶器官损害。定期完成这项检查，可以早期发现并发症，防止病情进展。',
    default:        '你目前血压持续偏高，每项管理任务都是控制风险的关键拼图。按时完成可提升综合健康评分，帮助家医更准确地评估你的健康状态。',
  },
  li_mother: {
    blood_pressure: '你的血压控制在临界值（138/88mmHg），结合2型糖尿病，血压稍高会加速肾脏和视网膜并发症。完成此任务有助于家医综合评估你的心血管风险。',
    blood_glucose:  '你近期空腹血糖>8.5mmol/L，连续偏高。坚持每日监测并记录，是医生评估你的二甲双胍剂量是否需要调整的核心依据。',
    medication:     '你目前同时服用降糖药和降压药，药物相互作用需要定期评估。按时完成用药记录，帮助家医监控你的整体用药安全。',
    followup:       '糖尿病和高血压并存，随访目标是综合控制：血糖<7.0mmol/L、血压<130/80mmHg。你的两个指标均未达标，这次随访尤为重要。',
    exercise:       '餐后步行30分钟可降低餐后血糖峰值约20%，对你的2型糖尿病管理有直接帮助，同时也有助于温和降压。',
    screening:      '糖尿病并发症（眼底、肾功能、神经病变）需要每年筛查。你上次筛查距今已超12个月，这项任务对防止并发症进展非常关键。',
    default:        '你同时管理高血压和糖尿病，每项任务都在帮助你综合控制这两个慢病。按时完成是防止并发症的最有效方式。',
  },
  li_main: {
    blood_pressure: '你目前血压118/76mmHg，控制良好。但你有心脑血管风险预警，定期监测是早期发现波动的最佳方式，保持记录习惯非常重要。',
    exercise:       '你当前处于亚健康状态，规律运动（每日≥7000步）是改善代谢健康的最高性价比干预。坚持步行可显著降低未来10年心脑血管风险。',
    followup:       '你目前尚无慢病诊断，但存在心脑血管和代谢风险。定期随访能帮助家医在风险变成疾病之前介入，是"治未病"的关键。',
    screening:      '你的年度健康筛查可以帮助早期发现血脂、血糖异常。亚健康状态下及早干预，远比慢病确诊后治疗更高效。',
    default:        '保持健康管理习惯，是维持你现有良好状态的核心。每项任务完成都为你的综合健康评分加分，同时建立你的健康档案基线。',
  },
  li_wife: {
    exercise:       '规律步行有助于维持你的体重和代谢健康，同时对女性特有的生殖系统健康也有正向影响。保持每日运动习惯，是你最重要的健康投资。',
    screening:      '女性宫颈癌和乳腺癌筛查是你这个年龄段最关键的预防性检查。早发现、早治疗的治愈率接近100%，不要因为"感觉没问题"而忽略。',
    followup:       '年度健康随访让家医全面评估你的整体状态，及时更新健康计划。保持健康不是"没问题就不去"，而是主动管理。',
    default:        '你目前健康状态良好，坚持完成这些管理任务，是维持健康优势、及早发现潜在风险的最佳方式。',
  },
  li_child: {
    screening:      '儿童视力发育关键期在6-12岁，错过干预窗口期可能导致弱视难以逆转。按时完成这项筛查，确保及时发现并矫正视力问题。',
    exercise:       '每日适量运动不仅促进骨骼和肌肉发育，还能改善睡眠质量和专注力。体育活动习惯的建立越早越好，受益终身。',
    followup:       '儿童生长发育随访帮助医生监测身高、体重、发育里程碑是否正常。每次记录都在构建你孩子完整的成长健康档案。',
    default:        '儿童时期的健康管理奠定一生的健康基础。完成这项任务，帮助家医全面了解孩子的健康状态，做出最合适的指导。',
  },
  // 黄阿姨 — 慢阻肺（COPD）
  huang_ayi: {
    exercise:       '慢阻肺患者推荐肺康复训练（呼吸操+低强度步行），而非高强度运动。每日步行15-20分钟，配合腹式呼吸练习，可提升运动耐量，减少急性加重次数。出现气短时立即休息。',
    medication:     '你的沙美特罗/氟替卡松吸入剂需每日定时使用，即使感觉良好也不能自行停用。吸入技术是否正确直接影响疗效，每次随访时请带吸入器给家医检查操作。',
    followup:       '慢阻肺是进展性疾病，定期随访评估肺功能（FEV1）是判断病情稳定还是加重的唯一可靠方式。你近期有一次急性加重，这次随访尤为重要。',
    screening:      '肺功能检查（肺量计法）是评估慢阻肺进展的金标准，建议每半年复查一次。及早发现FEV1下降可以及时调整治疗方案，延缓肺功能衰退。',
    blood_pressure: 'SpO₂（血氧饱和度）是你监测肺功能的核心指标。目标值≥95%，近期均值93%提示轻度低氧，按时完成监测有助于家医判断是否需要短期家庭氧疗。',
    default:        '慢阻肺的管理核心是"防止急性加重"——每次急性加重都会加速肺功能下降。坚持完成每项管理任务，是减少住院、维持生活质量最有效的方式。',
  },
};

// ── 医生端 Config (keyed by residentId) ──────────────────────────────────────

export const DOCTOR_RESIDENT_RISK: Record<string, ResidentAiRisk> = {
  r1: {
    severity: 'alert',
    riskLabel: '高风险',
    interpretation: '连续5天收缩压>160mmHg，高于3级高血压控制目标，结合独居状态，存在心脑血管事件风险',
    recommendation: '建议1周内随访，评估是否需要调整降压方案或转专科',
    riskBullets: [
      '近5天血压持续偏高，最高收缩压 168mmHg',
      '本月未按计划进行线下随访，已逾期12天',
      '用药依从性不足：氨氯地平漏服3次，近购药记录缺失',
    ],
  },
  r2: {
    severity: 'warning',
    riskLabel: '中等风险',
    interpretation: '空腹血糖近3天>8.5mmol/L，血糖控制不稳定，饮食日记显示碳水摄入增加',
    recommendation: '建议优化饮食管理，2周内复查空腹血糖，评估二甲双胍剂量',
    riskBullets: [
      '连续3天空腹血糖>8.5mmol/L，超出目标值',
      '饮食日记：近1周主食摄入量较控制目标超出约30%',
      '末次HbA1c 7.8%，距目标值(<7%)仍有差距',
    ],
  },
  r3: {
    severity: 'normal',
    riskLabel: '低风险',
    interpretation: '各项慢病指标控制平稳，血压、血糖均在目标范围内，无急性风险',
    recommendation: '保持现有管理方案，按季度随访即可',
    riskBullets: [
      '血压控制良好：近7天均值118/76mmHg',
      '血糖稳定：空腹血糖5.2-5.8mmol/L范围内',
      '用药依从性良好，无漏服记录',
    ],
  },
  r4: {
    severity: 'normal',
    riskLabel: '低风险',
    interpretation: '年度体检指标均正常，暂无慢病诊断，重点关注预防保健',
    recommendation: '完成年度宫颈癌筛查，保持健康生活方式',
    riskBullets: [
      '血压、血糖正常，无慢病记录',
      '年度体检已完成，本年度宫颈癌筛查待完成',
      'BMI 22.3，健康体重范围',
    ],
  },
  r5: {
    severity: 'warning',
    riskLabel: '中等风险',
    interpretation: '学龄期儿童，生长发育整体正常，重点关注视力和成长筛查的按期完成情况',
    recommendation: '建议按季度完成视力复查和成长档案更新，保持运动与营养均衡',
    riskBullets: [
      '儿童视力筛查任务需按期完成，避免错过弱视干预窗口',
      '身高体重发育需要持续记录，便于评估成长曲线',
      '规律运动与均衡饮食有助于巩固健康基线',
    ],
  },
  // r6 — 黄阿姨 — 慢阻肺（COPD，GOLD 2级）
  r6: {
    severity: 'warning',
    riskLabel: '中等风险',
    interpretation: '慢阻肺GOLD 2级（中度），FEV1/FVC=62%，近6个月急性加重1次，吸入器依从性差，仍在吸烟',
    recommendation: '建议4周内随访，核查吸入技术，启动戒烟干预，评估是否需要家庭氧疗',
    riskBullets: [
      '近6个月急性加重1次（住院4天），是肺功能快速下降的危险信号',
      '吸入器使用技术不正确，导致药物实际吸入量不足',
      '仍在吸烟（每日约5支），是慢阻肺进展最重要的可控危险因素',
    ],
  },
};

export const DOCTOR_TASK_AI: Record<string, TaskAiSummary> = {
  r1: {
    patientContext: '李长护，72岁，高血压3级，独居，近5天收缩压均值>162mmHg',
    urgencyReason: '用药依从性下降，氨氯地平漏服3次，本月随访逾期12天',
    draftPlan: `随访计划草稿：
1. 核实用药情况，询问漏服原因（副作用/遗忘/费用？）
2. 评估当前BP控制：目标<140/90，目前均值162/98
3. 考虑调整用药方案：增加缬沙坦20mg或转专科
4. 安排家访核查家庭用药环境
5. 下次随访时间：1周内`,
    suggestedActions: ['核实用药', '调整方案', '安排家访', '转专科会诊'],
  },
  r2: {
    patientContext: '王兰，65岁，糖尿病2型，近期血糖偏高',
    urgencyReason: '空腹血糖连续3天>8.5mmol/L，饮食日记显示近期碳水摄入增加',
    draftPlan: `随访计划草稿：
1. 回顾近期饮食日记，找出血糖升高原因
2. 评估二甲双胍剂量是否需要上调
3. 强化饮食宣教，重点控制主食摄入
4. 建议餐后步行≥30分钟
5. 下次随访：2周内`,
    suggestedActions: ['饮食评估', '调整用药', '运动宣教'],
  },
  r3: {
    patientContext: '李伟，45岁，亚健康，血压临界值，暂无慢病诊断',
    urgencyReason: '血压连续2周在130-138/85-90mmHg范围，已触发预防干预规则',
    draftPlan: `随访计划草稿：
1. 评估生活习惯：工作压力、睡眠质量、饮食结构
2. 测量诊室血压，排除白大衣高血压
3. 建议启动家庭血压监测，记录连续2周数据
4. 生活方式干预：限盐、增加有氧运动
5. 暂不启动药物治疗，3个月后复评`,
    suggestedActions: ['生活方式评估', '血压监测指导', '风险宣教'],
  },
  r4: {
    patientContext: '张梅，38岁，健康状态良好，年度筛查任务逾期',
    urgencyReason: '宫颈癌筛查已逾期6个月，系统自动触发提醒任务',
    draftPlan: `随访计划草稿：
1. 确认患者已知晓筛查逾期情况
2. 安排宫颈癌TCT筛查（社区卫生服务中心可完成）
3. 询问最近月经及生育计划，更新健康档案
4. 健康宣教：宫颈癌筛查重要性及频率建议
5. 预约：3-6个月内完成下次筛查`,
    suggestedActions: ['安排筛查', '档案更新', '健康宣教'],
  },
  r5: {
    patientContext: '李小明，10岁，儿童健康管理，需按期完成视力和成长筛查',
    urgencyReason: '年度视力筛查与成长档案更新均需按计划完成，确保及时发现发育异常',
    draftPlan: `随访计划草稿：
1. 确认近期视力筛查是否已完成，评估是否需要进一步复查
2. 查看身高体重曲线，判断生长发育是否偏离参考范围
3. 提醒家长按时更新成长档案和疫苗接种记录
4. 记录运动、睡眠和饮食情况，帮助观察整体发育状态
5. 预约下次成长随访，建议季度内完成`,
    suggestedActions: ['视力筛查', '成长档案更新', '家长宣教'],
  },
  // r6 — 黄阿姨 — 慢阻肺
  r6: {
    patientContext: '黄阿姨，67岁，慢阻肺GOLD 2级，FEV1/FVC=62%，现仍吸烟',
    urgencyReason: '近6个月急性加重1次，吸入器依从性差且技术不正确，SpO₂近3天均值93%',
    draftPlan: `随访计划草稿：
1. 核查吸入器使用技术（演示操作，纠正错误步骤）
2. 评估SpO₂：静息≥90%？活动后是否明显下降？
3. 启动戒烟干预：提供戒烟贴或伐尼克兰，转戒烟门诊
4. 评估是否需要家庭氧疗（静息SpO₂<88%或运动后<90%）
5. 安排肺康复训练转介，下次随访：4周内`,
    suggestedActions: ['吸入技术核查', '戒烟干预', '肺康复评估', '氧疗评估'],
  },
};

// taskId → residentId mapping（含新增居民）
export const DOCTOR_TASK_RESIDENT_MAP: Record<string, string> = {
  t1: 'r1',
  t2: 'r2',
  t3: 'r3',
  t4: 'r4',
  t5: 'r5',
  t6: 'r6',
};

// ── 照护师端 Config (keyed by clientId) ──────────────────────────────────────

export const CAREGIVER_CLIENT_AI: Record<string, { alert: ClientAiAlert; itemExplain: ClientAiItemExplain }> = {
  c1: { // 王奶奶 — 高血压
    alert: {
      hasAlert: true,
      severity: 'alert',
      message: '该客户近5天血压持续偏高，家医已发出关注预警',
      referenceValue: '目标值 < 140/90 mmHg，近期均值 162/98',
      checkPoints: [
        '翻身拍背前先测量血压，收缩压>180时暂停拍背并通知家医',
        '进食照护注意低盐饮食，记录进食量，询问是否按时服降压药',
        '口腔清洁过程中观察客户意识状态，如出现头晕立即平卧并呼叫',
      ],
    },
    itemExplain: {
      i1: '翻身拍背有助于预防高血压患者因长期卧床导致的坠积性肺炎。王奶奶血压偏高时，拍背力度应适当减轻（避免迷走反射），拍背后观察是否有头晕症状。',
      i2: '高血压患者饮食中钠盐摄入直接影响血压。本次进食照护需确认餐食低盐（<2g/餐），并询问王奶奶是否按时服用氨氯地平，记录回答供家医参考。',
      i3: '口腔感染可引发炎症反应，加重血压波动。为王奶奶做口腔清洁有助于预防肺炎等并发症，清洁过程中注意观察其面色及意识状态，血压高时头晕风险升高。',
    },
  },
  c2: { // 张大爷 — 糖尿病
    alert: {
      hasAlert: true,
      severity: 'warning',
      message: '该客户近一周血糖偏高，空腹血糖均值>9.2mmol/L，饮食控制需加强',
      referenceValue: '目标值 空腹<7.0mmol/L，餐后2h<10.0mmol/L',
      checkPoints: [
        '进食照护严格控制碳水摄入，主食不超过半碗，避免甜食',
        '记录今日三餐内容及大致摄入量，上传至照护记录',
        '观察有无低血糖症状（出汗、颤抖、意识模糊），如有立即进食15g糖并通知家医',
      ],
    },
    itemExplain: {
      i1: '糖尿病患者皮肤愈合能力下降，翻身时需仔细检查骶尾部和足跟皮肤有无破损。每次翻身记录皮肤状态，可帮助家医及早发现压疮前兆，避免感染风险。',
      i2: '饮食是张大爷血糖控制的核心变量。本次进食照护需严格执行低GI饮食方案：主食≤50g精米（或等量粗粮），避免果汁和甜点，记录摄入量供营养师评估。',
      i3: '糖尿病患者唾液腺功能下降，口腔自洁能力减弱，更易发生牙周病。牙周感染会加重胰岛素抵抗。张大爷需要更彻底的口腔清洁，注意牙龈有无红肿出血。',
    },
  },
  c3: { // 李阿姨 — 冠心病/心衰
    alert: {
      hasAlert: true,
      severity: 'warning',
      message: '该客户有冠心病史，近日主诉轻度呼吸困难，家医建议本次服务关注心功能状态',
      referenceValue: '心率目标：60-80次/分，SpO₂≥95%',
      checkPoints: [
        '服务前测量心率和血氧，心率>100或SpO₂<95%时立即通知家医',
        '所有体位转移动作放慢，避免体位性低血压，站起时扶稳等待30秒',
        '观察下肢水肿情况，如较昨日加重请记录并通知家医',
      ],
    },
    itemExplain: {
      i1: '心衰患者卧床时间长，翻身拍背能预防坠积性肺炎和下肢深静脉血栓。李阿姨体位改变时需特别缓慢，观察有无胸痛或呼吸困难加重，确保每个体位都稳定后再操作。',
      i2: '心衰患者需严格控制液体摄入量（通常<1500ml/天）。本次进食照护记录饮水量、汤类摄入，避免高钠食物（腌制品），防止液体潴留加重心脏负担。',
      i3: '心衰患者免疫功能下降，口腔细菌可通过血液引发感染性心内膜炎。为李阿姨做口腔清洁时动作需轻柔，避免用力引起迷走反射，注意观察心率变化。',
    },
  },
  // c4 — 刘工伤 — 手外伤工伤康复（黄金90天第30天）
  c4: {
    alert: {
      hasAlert: true,
      severity: 'warning',
      message: '黄金90天关键期（第30天），本阶段目标：手部主动ROM恢复≥健侧60%，握力≥20N',
      referenceValue: 'VAS≤3时正常训练；VAS 4-6减量训练；VAS≥7立即暂停并上报',
      checkPoints: [
        '训练前询问并记录VAS疼痛评分，VAS≥7需暂停当日训练并联系专案管理师',
        '关节活动训练中避免被动强迫牵拉，以主动活动为主，出现弹响或剧痛立即停止',
        '训练结束后观察手部有无红肿加剧或皮肤破损，有植皮区域需检查是否与衣物摩擦',
      ],
    },
    itemExplain: {
      r1: '手外伤术后上肢主动运动训练是恢复关节功能的核心。黄金90天是肌腱塑形关键期，主动训练能有效预防粘连。重点记录各关节ROM角度与上次对比，掌握恢复进度，发现停滞及时调整方案。',
      r2: '精细运动协调训练针对手部神经-肌肉重建，有助于重获日常生活能力（ADL）和职业功能。本次训练重点观察捏力与协调能力变化，与上次记录对比，评估是否可逐步增加阻力。',
    },
  },
};

export const CAREGIVER_SERVICE_PREFILL: Record<string, ServicePrefill> = {
  c1: {
    clientName: '王奶奶',
    summary: '完成生活照护服务，包括：翻身拍背（20min，皮肤完好）、进食照护（低盐饮食，摄入约80%）、口腔清洁（口腔黏膜正常）。服务全程监测血压：165/95mmHg，偏高，已记录。客户已确认今日按时服用氨氯地平，精神状态良好，无头晕头痛等不适。',
    highlights: [
      '血压测量值165/95mmHg，高于正常范围（目标<140/90），已记录并通知家医',
      '已确认今日按时服用降压药氨氯地平，漏服情况较上次改善',
      '进食以低盐为主，摄入量约80%，饮食依从性良好',
    ],
    followUpNeeded: true,
    followUpReason: '血压持续偏高（近5天均值162/98mmHg），建议家医1周内随访复核用药方案',
  },
  c2: {
    clientName: '张大爷',
    summary: '完成生活照护服务，包括：翻身拍背（20min，骶尾部皮肤完好）、进食照护（低GI饮食，严格控制主食50g）、口腔清洁（牙龈轻度红肿，已记录）。客户全程配合，精神状态可，无低血糖症状。',
    highlights: [
      '进食照护：主食约50g（粗粮），无甜食，饮水200ml，血糖管理依从性良好',
      '翻身检查：骶尾部及足跟皮肤完整，无发红或破损，糖尿病足风险低',
      '口腔清洁：发现牙龈轻度红肿，建议家医关注并安排口腔科会诊',
    ],
    followUpNeeded: true,
    followUpReason: '牙龈轻度红肿，糖尿病患者口腔感染风险高，建议家医安排口腔科会诊',
  },
  c3: {
    clientName: '李阿姨',
    summary: '完成生活照护服务，包括：翻身拍背（体位缓慢转换，全程观察）、进食照护（控液<500ml，低盐）、口腔清洁（动作轻柔，口腔情况良好）。服务前测量心率72次/分，SpO₂97%，全程无胸痛及呼吸困难加重。双下肢水肿程度与昨日相当。',
    highlights: [
      '心功能监测：心率72次/分、SpO₂97%，均在目标范围内，服务全程无心绞痛发作',
      '液体管理：本次进食液体摄入约400ml（含汤类），累计全日在<1500ml目标范围内',
      '双下肢水肿程度与昨日相当，无明显加重，建议继续观察',
    ],
    followUpNeeded: false,
  },
  // c4 — 刘工伤 — 手外伤工伤康复
  c4: {
    clientName: '刘工伤',
    summary: '完成工伤康复训练，包括：上肢主动运动训练（45min，各关节ROM较上次提升5-10°）、精细运动协调训练（30min，捏力测试较上次增加3N）。训练前VAS 3分，训练后VAS 4分，在可接受范围内。客户依从性良好，能完成全部训练组次，精神状态佳。',
    highlights: [
      '肩关节屈曲ROM：主动135°（较上次+8°），被动150°，恢复进度良好',
      '握力测试：本次22N，较上次+3N，已达黄金90天第30天阶段目标下限',
      'VAS训练后4分，较训练前+1分，属正常训练反应，建议训练后局部冷敷20分钟',
    ],
    followUpNeeded: true,
    followUpReason: '建议专案管理师下周评估是否增加抗阻训练强度，并确认患者家庭训练作业执行情况',
  },
};

// orderId → clientId mapping
export const CAREGIVER_ORDER_CLIENT_MAP: Record<string, string> = {
  o1: 'c1',
  o2: 'c2',
  o3: 'c3',
  o4: 'c4',
};

// 照护师端 SUGGESTED_ACTION_BLOCKS（用于医生端干预建议扩展，慢阻肺专项）
export const COPD_ACTION_BLOCKS: Record<string, string> = {
  '吸入技术核查': `\n\n【吸入技术核查】\n- 请患者演示吸入器使用全过程（摇匀→呼气→吸入→屏气10秒）\n- 常见错误：未充分呼气/吸气速度过快/未屏气\n- 记录步骤评分，提供书面图示操作卡\n- 错误步骤当场纠正，确认患者理解后再离开`,
  '戒烟干预': `\n\n【戒烟干预】\n- 评估戒烟意愿（1-10分）及既往尝试次数\n- 推荐一线药物：尼古丁贴片/伐尼克兰（处方）\n- 转介戒烟门诊（可电话或线上咨询）\n- 设定戒烟日期，1周内跟进`,
  '肺康复评估': `\n\n【肺康复评估】\n- 6分钟步行试验（6MWT）评估运动耐量\n- 询问日常活动受限程度（上楼/购物/穿衣是否气短）\n- 推荐肺康复项目：腹式呼吸操+低强度步行训练\n- 转介呼吸科或康复科进行正式肺康复方案制定`,
  '氧疗评估': `\n\n【氧疗评估】\n- 评估指征：静息SpO₂<88%或活动后<90%（持续测量）\n- 长期家庭氧疗目标：SpO₂≥90%，每日吸氧≥15小时\n- 告知家庭氧疗注意事项：禁烟/禁明火，定期更换鼻导管\n- 开具评估转介单至呼吸科`,
};
