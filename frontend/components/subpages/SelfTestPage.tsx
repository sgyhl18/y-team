import React, { useState, useMemo, useEffect } from 'react';
import { ChevronLeft, ChevronRight, CheckCircle, AlertTriangle, XCircle, RotateCcw, Heart, Brain, Activity, Shield, Eye, Ruler, Thermometer, UserCheck } from 'lucide-react';
import { PersonaKey } from '../../types';

// ─── Types ────────────────────────────────────────────────────────────────────

interface Props {
  onBack: () => void;
  testKey: string;
  persona: PersonaKey;
}

interface Option {
  label: string;
  value: number;
}

interface Question {
  id: number;
  text: string;
  options: Option[];
  hint?: string;
}

interface ResultLevel {
  label: string;
  color: 'green' | 'yellow' | 'red';
  title: string;
  text: string;
  actions: string[];
}

interface TestConfig {
  key: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  questions: Question[];
  calcScore: (answers: Record<number, number>) => number;
  interpret: (score: number, answers?: Record<number, number>) => ResultLevel;
  scoreDisplay?: (score: number) => string;
  note?: string;
}

// ─── Color helpers ────────────────────────────────────────────────────────────

const levelStyles = {
  green:  { bg: 'bg-emerald-50',  border: 'border-emerald-200',  text: 'text-emerald-800',  badge: 'bg-emerald-100 text-emerald-700',  icon: <CheckCircle className="w-5 h-5 text-emerald-500 shrink-0" /> },
  yellow: { bg: 'bg-amber-50',    border: 'border-amber-200',    text: 'text-amber-800',    badge: 'bg-amber-100 text-amber-700',      icon: <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" /> },
  red:    { bg: 'bg-red-50',      border: 'border-red-200',      text: 'text-red-800',      badge: 'bg-red-100 text-red-700',          icon: <XCircle className="w-5 h-5 text-red-500 shrink-0" /> },
};

// ─── Test Configs ─────────────────────────────────────────────────────────────

const ALL_TESTS: TestConfig[] = [

  // ──────────────────────────────────────────────────────────
  // 1. 心血管风险评估（China-PAR 简化版）
  // ──────────────────────────────────────────────────────────
  {
    key: '心血管风险评估',
    title: '心血管风险评估',
    subtitle: '评估未来10年心血管病（冠心病/脑卒中）发病风险',
    icon: <Heart className="w-5 h-5" />,
    note: '本评估基于 China-PAR 模型（《社区人群心血管病风险筛查技术规范》），适用于20岁以上、无明确心血管病史的成年人。',
    questions: [
      { id: 1,  text: '您的性别是？', options: [{ label: '男', value: 1 }, { label: '女', value: 2 }] },
      { id: 2,  text: '您的年龄（岁）？', options: [{ label: '20–34岁', value: 1 }, { label: '35–44岁', value: 2 }, { label: '45–54岁', value: 3 }, { label: '55–64岁', value: 4 }, { label: '65岁及以上', value: 5 }] },
      { id: 3,  text: '居住地区（以长江为界）？', options: [{ label: '南方（长江以南）', value: 0 }, { label: '北方（长江以北）', value: 1 }] },
      { id: 4,  text: '居住城乡？', options: [{ label: '城市', value: 0 }, { label: '农村', value: 1 }] },
      { id: 5,  text: '收缩压（高压）水平？', options: [{ label: '<120 mmHg（正常）', value: 0 }, { label: '120–139 mmHg', value: 1 }, { label: '140–159 mmHg', value: 2 }, { label: '≥160 mmHg', value: 3 }], hint: '如近期有测量结果可参考' },
      { id: 6,  text: '近2周是否服用降压药？', options: [{ label: '否', value: 0 }, { label: '是', value: 1 }] },
      { id: 7,  text: '总胆固醇（TC）水平？', options: [{ label: '不清楚/未检测', value: 0 }, { label: '<5.2 mmol/L（正常）', value: 0 }, { label: '5.2–6.2 mmol/L（边界高）', value: 1 }, { label: '>6.2 mmol/L（偏高）', value: 2 }], hint: '参考近期血脂报告' },
      { id: 8,  text: '高密度脂蛋白（HDL-C）水平？', options: [{ label: '不清楚/未检测', value: 0 }, { label: '≥1.0 mmol/L（正常/理想）', value: 0 }, { label: '<1.0 mmol/L（偏低）', value: 1 }], hint: '偏低是心血管风险因素' },
      { id: 9,  text: '腰围？', options: [{ label: '男<85cm / 女<80cm（正常）', value: 0 }, { label: '男85–90cm / 女80–85cm', value: 1 }, { label: '男>90cm / 女>85cm（腹型肥胖）', value: 2 }] },
      { id: 10, text: '是否有糖尿病？', options: [{ label: '否', value: 0 }, { label: '是（确诊或空腹血糖≥7.0）', value: 1 }] },
      { id: 11, text: '目前是否吸烟？', options: [{ label: '不吸烟/已戒≥6个月', value: 0 }, { label: '是（包括电子烟）', value: 1 }] },
      { id: 12, text: '父母或兄弟姐妹中是否有人患过心肌梗死或脑卒中？', options: [{ label: '否/不清楚', value: 0 }, { label: '是', value: 1 }] },
    ],
    calcScore: (ans) => {
      // Simplified risk scoring based on key risk factors
      let score = 0;
      const age = ans[2] ?? 1;
      const sbp = ans[5] ?? 0;
      const onMeds = ans[6] ?? 0;
      const tc = ans[7] ?? 0;
      const hdl = ans[8] ?? 0;
      const waist = ans[9] ?? 0;
      const dm = ans[10] ?? 0;
      const smoke = ans[11] ?? 0;
      const family = ans[12] ?? 0;
      const north = ans[3] ?? 0;

      // Age weighting
      score += [0, 0, 2, 5, 8, 12][age] ?? 0;
      // Blood pressure (doubled if on meds = treated hypertension)
      score += sbp * (onMeds ? 2 : 1.5);
      // Cholesterol
      score += tc * 2;
      // Low HDL
      score += hdl * 2;
      // Waist
      score += waist * 1.5;
      // Diabetes
      score += dm * 3;
      // Smoking
      score += smoke * 2;
      // Family history
      score += family * 3;
      // Region
      score += north * 1;

      return Math.min(Math.round(score), 100);
    },
    interpret: (score) => {
      if (score < 15) return {
        label: '低危', color: 'green',
        title: '低危：10年心血管病发病风险较低',
        text: '您目前属于低危，未来10年发生心血管病的概率相对较低，但仍建议保持健康生活方式并定期复评。',
        actions: ['控制体重与腰围，规律运动（每周≥150分钟中等强度）', '均衡饮食、戒烟限酒、监测血压与血脂', '20–34岁每3–5年评估一次；≥35岁且无危险因素每2–3年一次'],
      };
      if (score < 30) return {
        label: '中危', color: 'yellow',
        title: '中危：建议尽快纠正可改变的危险因素',
        text: '您目前属于中危，建议尽快识别并纠正可改变的危险因素（如吸烟、血压、血脂、腰围等），并按医嘱进一步评估是否需要药物干预。',
        actions: ['尽快到医疗机构完成血压、血脂、血糖综合检查', '生活方式强化干预（饮食控盐<5g/天、减少油腻）', '≥35岁且存在危险因素者建议每1–2年复评一次'],
      };
      return {
        label: '高危', color: 'red',
        title: '高危：建议尽快到医疗机构进行综合评估',
        text: '您目前属于高危，建议尽快到医疗机构进行血压、血脂、血糖及其他危险因素综合干预与管理。',
        actions: ['尽快联系家庭医生或心内科进行综合评估', '如出现胸痛、呼吸困难、偏瘫/言语不清等，立即就医', '高危患者建议每1年复评一次'],
      };
    },
    scoreDisplay: (s) => `风险积分 ${s}`,
  },

  // ──────────────────────────────────────────────────────────
  // 2. 生活方式健康度自评（20题）
  // ──────────────────────────────────────────────────────────
  {
    key: '生活方式健康度自评',
    title: '生活方式健康度自评',
    subtitle: '饮食、运动、睡眠、烟酒、体重综合评估（20题）',
    icon: <UserCheck className="w-5 h-5" />,
    note: '基于《中国居民膳食指南》、WHO身体活动指南、CDC睡眠建议等权威标准。每题0/2分制，总分换算为0–100分。',
    questions: [
      // 饮食 8题
      { id: 1,  text: '每天蔬菜摄入次数？', options: [{ label: '少于2次/天', value: 0 }, { label: '2次/天', value: 1 }, { label: '3次及以上/天', value: 2 }] },
      { id: 2,  text: '每天水果摄入次数？', options: [{ label: '0次', value: 0 }, { label: '1次', value: 1 }, { label: '2次及以上', value: 2 }] },
      { id: 3,  text: '全谷物/杂豆主食（如糙米、燕麦、红豆）摄入频率？', options: [{ label: '几乎不吃', value: 0 }, { label: '每周1–3天', value: 1 }, { label: '每周4天及以上', value: 2 }] },
      { id: 4,  text: '优质蛋白（鱼/禽/蛋/奶/豆制品）摄入？', options: [{ label: '明显不足', value: 0 }, { label: '基本够', value: 1 }, { label: '均衡且不过量', value: 2 }] },
      { id: 5,  text: '含糖饮料（奶茶/甜咖啡/果汁等）饮用频率？', options: [{ label: '5次及以上/周', value: 0 }, { label: '1–4次/周', value: 1 }, { label: '0次（几乎不喝）', value: 2 }] },
      { id: 6,  text: '外卖/油炸/高盐高油零食摄入频率？', options: [{ label: '5次及以上/周', value: 0 }, { label: '1–4次/周', value: 1 }, { label: '0次（几乎不吃）', value: 2 }] },
      { id: 7,  text: '日常饮食口味与用盐习惯？', options: [{ label: '口味偏咸/经常加盐', value: 0 }, { label: '偶尔控制', value: 1 }, { label: '长期清淡、主动控盐', value: 2 }], hint: '参考标准：每日食盐<5克' },
      { id: 8,  text: '控油控糖习惯？', options: [{ label: '经常重油/甜食多', value: 0 }, { label: '偶尔控制', value: 1 }, { label: '长期坚持控制', value: 2 }], hint: '参考标准：烹调油25–30g/天，添加糖<50g/天' },
      // 运动 6题
      { id: 9,  text: '每周中等强度运动（快走/慢跑/骑车等）累计时长？', options: [{ label: '少于60分钟', value: 0 }, { label: '60–149分钟', value: 1 }, { label: '150分钟及以上', value: 2 }], hint: 'WHO建议成人每周至少150分钟中等强度运动' },
      { id: 10, text: '每周力量训练（举重/自重/瑜伽等）天数？', options: [{ label: '0天', value: 0 }, { label: '1天', value: 1 }, { label: '2天及以上', value: 2 }] },
      { id: 11, text: '平均每天久坐总时长？', options: [{ label: '10小时及以上', value: 0 }, { label: '7–9小时', value: 1 }, { label: '6小时及以下', value: 2 }] },
      { id: 12, text: '久坐期间是否有规律起身活动的习惯？', options: [{ label: '几乎不休息', value: 0 }, { label: '偶尔起身', value: 1 }, { label: '每小时活动2–5分钟', value: 2 }] },
      { id: 13, text: '日常步行/通勤活跃程度？', options: [{ label: '几乎不走路', value: 0 }, { label: '一般', value: 1 }, { label: '较活跃', value: 2 }] },
      { id: 14, text: '运动/体力活动的规律性？', options: [{ label: '常年不规律', value: 0 }, { label: '时有中断', value: 1 }, { label: '每周基本固定', value: 2 }] },
      // 睡眠 2题
      { id: 15, text: '每天平均睡眠时长？', options: [{ label: '少于6小时', value: 0 }, { label: '6–6.9小时', value: 1 }, { label: '7小时及以上', value: 2 }], hint: 'CDC建议成人每天≥7小时' },
      { id: 16, text: '睡眠质量（主观感受）？', options: [{ label: '经常入睡困难/夜醒多', value: 0 }, { label: '偶尔有睡眠问题', value: 1 }, { label: '大多数时候良好', value: 2 }] },
      // 烟酒 2题
      { id: 17, text: '烟草使用情况？', options: [{ label: '当前吸烟/电子烟', value: 0 }, { label: '已戒但不足6个月', value: 1 }, { label: '不吸烟/已戒≥6个月', value: 2 }] },
      { id: 18, text: '饮酒频率？', options: [{ label: '每周≥3次或常大量饮酒', value: 0 }, { label: '偶尔少量', value: 1 }, { label: '不饮酒', value: 2 }] },
      // 体重 2题
      { id: 19, text: '当前BMI（体重指数）？', options: [{ label: '≥28（肥胖）', value: 0 }, { label: '24–27.9（超重）', value: 1 }, { label: '18.5–23.9（正常）', value: 2 }], hint: 'BMI = 体重(kg) ÷ 身高²(m²)' },
      { id: 20, text: '腰围？（腹型肥胖阈值：男≥90cm，女≥85cm）', options: [{ label: '明显超过阈值', value: 0 }, { label: '接近阈值', value: 1 }, { label: '明显低于阈值', value: 2 }] },
    ],
    calcScore: (ans) => {
      const total = Object.values(ans).reduce((s, v) => s + v, 0);
      return Math.round((total / 40) * 100);
    },
    scoreDisplay: (s) => `综合得分 ${s}/100`,
    interpret: (score) => {
      if (score >= 80) return {
        label: '优秀', color: 'green',
        title: '生活方式优秀（80–100分）',
        text: '您的整体生活方式非常健康！各维度均保持良好，继续坚持并定期复测以监测变化。',
        actions: ['保持当前饮食、运动和睡眠习惯', '每年复评一次，关注变化趋势'],
      };
      if (score >= 60) return {
        label: '良好', color: 'green',
        title: '总体良好（60–79分）',
        text: '您的生活方式整体良好，但仍有提升空间。建议针对低分维度进行优化。',
        actions: ['优先改善得分最低的1–2个维度', '制定4周小目标，逐步建立新习惯', '3个月后复测评估进展'],
      };
      if (score >= 40) return {
        label: '需改善', color: 'yellow',
        title: '需要改善（40–59分）',
        text: '您在多个维度存在改善空间，建议制定针对性计划并坚持执行。',
        actions: ['与家庭医生讨论个性化健康改善方案', '重点关注：运动不足、饮食不均衡或睡眠问题', '建议每月跟踪一次关键指标'],
      };
      return {
        label: '高风险', color: 'red',
        title: '高风险生活方式（<40分）',
        text: '当前生活方式存在多项高风险因素，建议尽快寻求健康管理支持。',
        actions: ['尽快联系家庭医生或健康管理师进行综合评估', '重点改善：烟酒、久坐、高油盐饮食', '建议每2周与健康管理师跟进一次'],
      };
    },
  },

  // ──────────────────────────────────────────────────────────
  // 3. 认知功能自测（AD8框架，8题）
  // ──────────────────────────────────────────────────────────
  {
    key: '认知功能自测(AD8)',
    title: '认知功能自测（AD8）',
    subtitle: '评估近期记忆与认知变化，早期识别认知障碍风险',
    icon: <Brain className="w-5 h-5" />,
    note: '以下问题询问的是近年来您（或被评估者）与过去相比是否出现了变化，由知情人（配偶、子女或同住者）填写更准确。',
    questions: [
      { id: 1, text: '判断力/做决定的能力是否下降（如上当受骗、决策困难）？', options: [{ label: '没有变化', value: 0 }, { label: '有变化', value: 1 }] },
      { id: 2, text: '对爱好或日常活动的兴趣是否明显减少？', options: [{ label: '没有变化', value: 0 }, { label: '有变化', value: 1 }] },
      { id: 3, text: '是否反复讲述同一件事或反复问同一个问题？', options: [{ label: '没有变化', value: 0 }, { label: '有变化', value: 1 }] },
      { id: 4, text: '学习使用新工具、设备或电器是否更困难（如手机新功能、遥控器等）？', options: [{ label: '没有变化', value: 0 }, { label: '有变化', value: 1 }] },
      { id: 5, text: '对月份、年份、日期等时间定向是否更容易弄错？', options: [{ label: '没有变化', value: 0 }, { label: '有变化', value: 1 }] },
      { id: 6, text: '处理复杂财务（如账单、药费核对等）是否更困难？', options: [{ label: '没有变化', value: 0 }, { label: '有变化', value: 1 }] },
      { id: 7, text: '是否更难记住约会、服药时间或重要事项？', options: [{ label: '没有变化', value: 0 }, { label: '有变化', value: 1 }] },
      { id: 8, text: '日常思考或记忆问题是否持续影响生活质量或独立性？', options: [{ label: '没有变化', value: 0 }, { label: '有变化', value: 1 }] },
    ],
    calcScore: (ans) => Object.values(ans).reduce((s, v) => s + v, 0),
    scoreDisplay: (s) => `变化项数 ${s}/8`,
    interpret: (score) => {
      if (score <= 1) return {
        label: '正常范围', color: 'green',
        title: '认知功能正常范围（0–1项）',
        text: '目前认知功能在正常范围内，建议保持活跃的社交和脑力活动以维护认知健康。',
        actions: ['保持规律运动和社交活动', '培养阅读、益智游戏等认知训练习惯', '每1–2年复测一次'],
      };
      return {
        label: '需关注', color: 'red',
        title: '提示认知变化风险（≥2项）',
        text: `发现${score}项认知变化，提示可能存在认知障碍风险，建议尽快进行进一步专业评估。`,
        actions: ['尽快联系家庭医生或神经科进行专业认知评估（如MMSE/MoCA）', '如家中老人出现此类变化，建议由专科医生进行系统评估', '注意：AD8为筛查工具，不能单独作为诊断依据'],
      };
    },
  },

  // ──────────────────────────────────────────────────────────
  // 4. 老年人跌倒风险自评（CDC STEADI，12题）
  // ──────────────────────────────────────────────────────────
  {
    key: '老年人跌倒风险自评',
    title: '老年人跌倒风险自评',
    subtitle: '居家环境与平衡力测试（CDC STEADI工具包）',
    icon: <Activity className="w-5 h-5" />,
    note: '基于美国疾控中心（CDC）STEADI工具包"Stay Independent"12题自评。回答"是"按权重计分；总分≥4分提示有跌倒风险。',
    questions: [
      { id: 1,  text: '过去一年我有过跌倒（无论受伤与否）', options: [{ label: '否', value: 0 }, { label: '是', value: 2 }] },
      { id: 2,  text: '我正在使用或被建议使用拐杖/助行器', options: [{ label: '否', value: 0 }, { label: '是', value: 2 }] },
      { id: 3,  text: '我走路时有时会觉得不稳', options: [{ label: '否', value: 0 }, { label: '是', value: 1 }] },
      { id: 4,  text: '在家走路我会扶着家具或墙壁', options: [{ label: '否', value: 0 }, { label: '是', value: 1 }] },
      { id: 5,  text: '我担心自己会跌倒', options: [{ label: '否', value: 0 }, { label: '是', value: 1 }] },
      { id: 6,  text: '从椅子站起来我需要用手撑着', options: [{ label: '否', value: 0 }, { label: '是', value: 1 }] },
      { id: 7,  text: '上台阶或跨路沿时我觉得有些吃力', options: [{ label: '否', value: 0 }, { label: '是', value: 1 }] },
      { id: 8,  text: '我经常憋不住、需要急着去厕所', options: [{ label: '否', value: 0 }, { label: '是', value: 1 }] },
      { id: 9,  text: '我脚底感觉变差或有麻木感', options: [{ label: '否', value: 0 }, { label: '是', value: 1 }] },
      { id: 10, text: '我服用的某些药物会让我头晕或比平时更嗜睡', options: [{ label: '否', value: 0 }, { label: '是', value: 1 }] },
      { id: 11, text: '我服用助眠药或情绪类药物（镇静剂/抗焦虑药等）', options: [{ label: '否', value: 0 }, { label: '是', value: 1 }] },
      { id: 12, text: '我经常觉得情绪低落或抑郁', options: [{ label: '否', value: 0 }, { label: '是', value: 1 }] },
    ],
    calcScore: (ans) => Object.values(ans).reduce((s, v) => s + v, 0),
    scoreDisplay: (s) => `风险总分 ${s}分`,
    interpret: (score, answers) => {
      // Also check Q1 for past fall history
      const hasFall = (answers?.[1] ?? 0) >= 2;
      if (score < 4 && !hasFall) return {
        label: '低风险', color: 'green',
        title: '目前跌倒风险较低（总分<4）',
        text: '当前跌倒风险较低，但建议持续关注居家安全和日常平衡能力。',
        actions: ['保持规律运动（特别是下肢力量和平衡训练）', '检查家中地毯、浴室防滑等居家安全隐患', '每1–2年复评一次'],
      };
      return {
        label: '有风险', color: score >= 7 ? 'red' : 'yellow',
        title: `提示跌倒风险（总分 ${score}${hasFall ? '，且过去一年有跌倒史' : ''}）`,
        text: '评估提示您有跌倒风险，建议进一步评估视力、药物、体位性低血压、步态与平衡，并采取干预措施。',
        actions: ['联系家庭医生评估跌倒相关用药（降压药/镇静类等）', '居家改造：浴室安装扶手，去除地面障碍物和地毯', '参加太极拳/平衡训练等老年人跌倒预防项目', '检查视力，必要时更换眼镜'],
      };
    },
  },

  // ──────────────────────────────────────────────────────────
  // 5. 低血糖风险识别（12题）
  // ──────────────────────────────────────────────────────────
  {
    key: '低血糖风险识别',
    title: '低血糖风险识别',
    subtitle: '糖尿病用药期安全自查（12题）',
    icon: <Thermometer className="w-5 h-5" />,
    note: '基于ADA《糖尿病诊疗标准2025》和IHSG低血糖分级标准（Level 1/2/3）。高危项计2分，一般项计1分。',
    questions: [
      // 高危项 (2分)
      { id: 1,  text: '目前使用胰岛素（任何注射方案）', options: [{ label: '否', value: 0 }, { label: '是', value: 2 }] },
      { id: 2,  text: '目前使用磺脲类或格列奈类等"易致低血糖"口服药', options: [{ label: '否', value: 0 }, { label: '是', value: 2 }], hint: '如格列本脲、格列美脲、瑞格列奈等' },
      { id: 3,  text: '过去3个月发生过需要他人帮助的严重低血糖（Level 3）', options: [{ label: '否', value: 0 }, { label: '是', value: 2 }] },
      { id: 4,  text: '过去3个月出现过血糖<3.0 mmol/L（Level 2低血糖）', options: [{ label: '否', value: 0 }, { label: '是', value: 2 }] },
      { id: 5,  text: '低血糖来临时没有明显症状（如心慌、出汗等），感知变迟钝', options: [{ label: '否', value: 0 }, { label: '是', value: 2 }] },
      { id: 6,  text: '医生提示有明显肾功能减退或透析', options: [{ label: '否', value: 0 }, { label: '是', value: 2 }] },
      // 一般项 (1分)
      { id: 7,  text: '年龄≥65岁', options: [{ label: '否', value: 0 }, { label: '是', value: 1 }] },
      { id: 8,  text: '经常漏餐或饮食不规律（尤其经常不吃早餐）', options: [{ label: '否', value: 0 }, { label: '是', value: 1 }] },
      { id: 9,  text: '近2周调整过降糖药剂量，或运动量明显增加', options: [{ label: '否', value: 0 }, { label: '是', value: 1 }] },
      { id: 10, text: '近3个月出现过血糖≤3.9 mmol/L（Level 1低血糖）', options: [{ label: '否', value: 0 }, { label: '是', value: 1 }] },
      { id: 11, text: '近期有饮酒行为（尤其是空腹饮酒）', options: [{ label: '否', value: 0 }, { label: '是', value: 1 }] },
      { id: 12, text: '独居或夜间无人照看（低血糖时无法获得帮助）', options: [{ label: '否', value: 0 }, { label: '是', value: 1 }] },
    ],
    calcScore: (ans) => Object.values(ans).reduce((s, v) => s + v, 0),
    scoreDisplay: (s) => `风险积分 ${s}分`,
    interpret: (score) => {
      if (score <= 2) return {
        label: '低风险', color: 'green',
        title: '低血糖风险较低（0–2分）',
        text: '目前低血糖风险较低，但用药期间仍需保持规律饮食，随身携带快速糖（如葡萄糖片/含糖饮料）。',
        actions: ['保持规律三餐，避免长时间空腹', '随身携带葡萄糖片或含糖食品', '每3–6个月与医生复查血糖管理方案'],
      };
      if (score <= 5) return {
        label: '中风险', color: 'yellow',
        title: '中度低血糖风险（3–5分），需加强监测',
        text: '存在中等程度低血糖风险，建议强化血糖监测频率，并与医生讨论用药方案优化。',
        actions: ['加强血糖自我监测（特别是餐前和睡前）', '与医生讨论是否调整降糖方案以降低低血糖风险', '低血糖急救教育：15克快速糖法则，15分钟后复测'],
      };
      return {
        label: '高风险', color: 'red',
        title: '高低血糖风险（≥6分），需尽快与医生讨论',
        text: `积分${score}分，提示高低血糖风险。若出现血糖<3.0 mmol/L或严重低血糖，建议立即就医。`,
        actions: ['尽快与主治医生讨论方案优化（可能需要调整胰岛素或口服药）', '佩戴医疗手环或告知家属低血糖处理方法', '考虑持续血糖监测（CGM）设备以实时预警', '如发生严重低血糖（Level 3），需立即就医评估'],
      };
    },
  },

  // ──────────────────────────────────────────────────────────
  // 6. 女性健康专项筛查
  // ──────────────────────────────────────────────────────────
  {
    key: '女性健康专项筛查',
    title: '女性健康专项筛查',
    subtitle: '两癌预防（乳腺/宫颈）与健康周期提醒',
    icon: <Heart className="w-5 h-5" />,
    note: '基于USPSTF 2024乳腺癌筛查指南、USPSTF 2018宫颈癌筛查指南及ACOG月经周期健康建议。本评估为筛查提醒，不构成医疗诊断。',
    questions: [
      { id: 1,  text: '您的年龄？', options: [{ label: '21岁以下', value: 0 }, { label: '21–29岁', value: 1 }, { label: '30–39岁', value: 2 }, { label: '40–65岁', value: 3 }, { label: '65岁以上', value: 4 }] },
      { id: 2,  text: '是否已绝经？', options: [{ label: '否（月经正常）', value: 0 }, { label: '是', value: 1 }] },
      { id: 3,  text: '最近一次乳腺影像检查（钼靶/超声）？', options: [{ label: '1年内', value: 0 }, { label: '1–2年内', value: 1 }, { label: '2年以上/从未', value: 2 }] },
      { id: 4,  text: '是否有乳腺红旗症状（肿块/血性溢液/皮肤橘皮样改变/腋窝肿块）？', options: [{ label: '无', value: 0 }, { label: '有', value: 2 }] },
      { id: 5,  text: '是否属于乳腺癌高风险（一级亲属乳腺癌史/BRCA变异/青少年胸部放疗史）？', options: [{ label: '否', value: 0 }, { label: '是', value: 2 }] },
      { id: 6,  text: '最近一次宫颈筛查（TCT/Pap/HPV检测）？', options: [{ label: '3年内', value: 0 }, { label: '3–5年内', value: 1 }, { label: '5年以上/从未', value: 2 }] },
      { id: 7,  text: '是否免疫抑制/HIV阳性/器官移植等高危状态？', options: [{ label: '否', value: 0 }, { label: '是', value: 2 }] },
      { id: 8,  text: '近6个月月经周期规律？（已绝经者选"不适用"）', options: [{ label: '规律（21–34天）', value: 0 }, { label: '偶有不规律', value: 1 }, { label: '明显不规律或停经>45天', value: 2 }, { label: '不适用（已绝经）', value: 0 }] },
      { id: 9,  text: '是否有经间期出血或同房后出血？', options: [{ label: '无', value: 0 }, { label: '有', value: 2 }] },
      { id: 10, text: '痛经程度？', options: [{ label: '无/轻微', value: 0 }, { label: '中度（影响日常但可忍受）', value: 1 }, { label: '重度（影响工作学习，需止痛药）', value: 2 }] },
    ],
    calcScore: (ans) => Object.values(ans).reduce((s, v) => s + v, 0),
    scoreDisplay: (s) => `关注项积分 ${s}`,
    interpret: (score, answers) => {
      const hasRedFlag = (answers?.[4] ?? 0) >= 2 || (answers?.[9] ?? 0) >= 2;
      const overdueCervical = (answers?.[6] ?? 0) >= 2;
      const overdueMammo = (answers?.[3] ?? 0) >= 2;

      if (hasRedFlag) return {
        label: '需尽快就医', color: 'red',
        title: '存在需要尽快评估的症状',
        text: '发现乳腺红旗症状或异常出血，建议尽快到医院进行专科评估，不要等待下次常规筛查。',
        actions: ['尽快预约乳腺科或妇科门诊（不要拖延）', '记录症状出现时间和变化，就诊时详细描述', '如有乳房肿块，建议2周内就诊'],
      };
      if (score <= 3) return {
        label: '筛查及时', color: 'green',
        title: '筛查状态较好，继续按计划维护',
        text: '您的妇科筛查和症状监测状态良好，继续按推荐频率进行筛查。',
        actions: [
          '乳腺癌筛查：40–74岁平均风险女性建议每2年一次钼靶检查（USPSTF 2024）',
          '宫颈筛查：21–29岁每3年Pap；30–65岁可选Pap每3年或HPV联合每5年',
          '关注月经周期，如出现异常及时就医',
        ],
      };
      return {
        label: '建议补充筛查', color: 'yellow',
        title: `筛查有待完善（积分 ${score}）`,
        text: `${overdueMammo ? '乳腺影像检查已超期；' : ''}${overdueCervical ? '宫颈筛查已超期；' : ''}建议尽快补充相应筛查。`,
        actions: [
          overdueMammo ? '尽快预约乳腺钼靶检查（已超过建议间隔）' : '继续保持乳腺筛查节奏',
          overdueCervical ? '尽快预约宫颈HPV/Pap筛查（已超过建议间隔）' : '继续保持宫颈筛查节奏',
          '月经异常（周期紊乱/经量大/痛经加重）建议妇科评估',
        ],
      };
    },
  },

  // ──────────────────────────────────────────────────────────
  // 7. 压力与心理健康测评（10题）
  // ──────────────────────────────────────────────────────────
  {
    key: '压力与心理健康测评',
    title: '压力与心理健康测评',
    subtitle: '职场与家庭平衡状态评估（近2周频率）',
    icon: <Brain className="w-5 h-5" />,
    note: '基于WHO《工作场所心理健康指南（2022）》。请根据最近2周的实际感受选择频率。总分0–30分。',
    questions: [
      { id: 1,  text: '我感到工作/家庭事务压得喘不过气', options: [{ label: '从不', value: 0 }, { label: '偶尔', value: 1 }, { label: '经常', value: 2 }, { label: '几乎每天', value: 3 }] },
      { id: 2,  text: '我很难在下班/结束家务后真正放松休息', options: [{ label: '从不', value: 0 }, { label: '偶尔', value: 1 }, { label: '经常', value: 2 }, { label: '几乎每天', value: 3 }] },
      { id: 3,  text: '我经常因为琐事烦躁或易怒', options: [{ label: '从不', value: 0 }, { label: '偶尔', value: 1 }, { label: '经常', value: 2 }, { label: '几乎每天', value: 3 }] },
      { id: 4,  text: '我难以集中注意力或效率明显下降', options: [{ label: '从不', value: 0 }, { label: '偶尔', value: 1 }, { label: '经常', value: 2 }, { label: '几乎每天', value: 3 }] },
      { id: 5,  text: '我对以前感兴趣的事情提不起劲', options: [{ label: '从不', value: 0 }, { label: '偶尔', value: 1 }, { label: '经常', value: 2 }, { label: '几乎每天', value: 3 }] },
      { id: 6,  text: '我经常感到紧张、担心或坐立不安', options: [{ label: '从不', value: 0 }, { label: '偶尔', value: 1 }, { label: '经常', value: 2 }, { label: '几乎每天', value: 3 }] },
      { id: 7,  text: '我出现睡眠问题（入睡困难/早醒/睡不踏实）', options: [{ label: '从不', value: 0 }, { label: '偶尔', value: 1 }, { label: '经常', value: 2 }, { label: '几乎每天', value: 3 }] },
      { id: 8,  text: '我出现与压力相关的身体症状（心悸/头痛/肩颈紧/胃不适等）', options: [{ label: '从不', value: 0 }, { label: '偶尔', value: 1 }, { label: '经常', value: 2 }, { label: '几乎每天', value: 3 }] },
      { id: 9,  text: '我在家庭/亲密关系中沟通冲突增加', options: [{ label: '从不', value: 0 }, { label: '偶尔', value: 1 }, { label: '经常', value: 2 }, { label: '几乎每天', value: 3 }] },
      { id: 10, text: '我缺少可依靠的支持（同事/家人/朋友），遇到问题多是自己扛', options: [{ label: '从不', value: 0 }, { label: '偶尔', value: 1 }, { label: '经常', value: 2 }, { label: '几乎每天', value: 3 }] },
    ],
    calcScore: (ans) => Object.values(ans).reduce((s, v) => s + v, 0),
    scoreDisplay: (s) => `压力总分 ${s}/30`,
    interpret: (score) => {
      if (score <= 6) return {
        label: '压力可控', color: 'green',
        title: '压力处于可控范围（0–6分）',
        text: '当前压力水平较低，整体心理状态良好。继续保持健康的生活方式和社交支持。',
        actions: ['保持规律运动和充足睡眠', '定期与朋友/家人沟通，维护社会支持网络', '每季度复测以监测变化'],
      };
      if (score <= 14) return {
        label: '轻度压力', color: 'yellow',
        title: '轻度压力状态（7–14分）',
        text: '存在一定程度的压力，建议关注睡眠质量、适当运动，并设置工作与生活的边界。',
        actions: ['每天预留15–30分钟放松时间（冥想/散步/兴趣爱好）', '建立明确的下班"断联"习惯', '与信任的人分享感受，减少孤独扛压'],
      };
      if (score <= 22) return {
        label: '中度压力', color: 'yellow',
        title: '中度压力（15–22分），建议结构化干预',
        text: '中度压力水平，建议制定结构化减压计划，必要时寻求心理咨询。',
        actions: ['制定每日"压力管理三件事"：规律运动、充足睡眠、社交支持', '考虑预约心理咨询（EAP/心理援助热线）', '如伴有明显身体症状，建议同时就诊排查器质性原因'],
      };
      return {
        label: '重度压力', color: 'red',
        title: '重度压力（23–30分），建议尽快专业评估',
        text: '当前压力水平较高，建议尽快寻求专业心理健康支持，避免长期高压导致更严重的健康问题。',
        actions: ['尽快预约心理咨询师或精神科评估', '告知家人或信任的人您目前的状态，寻求支持', '如有安全顾虑（如伤害自己的念头），请立即拨打心理援助热线（如北京：010-82951332）'],
      };
    },
  },

  // ──────────────────────────────────────────────────────────
  // 8. 近视防控问卷（12题）
  // ──────────────────────────────────────────────────────────
  {
    key: '近视防控问卷',
    title: '近视防控问卷',
    subtitle: '评估日常用眼卫生习惯与近视风险',
    icon: <Eye className="w-5 h-5" />,
    note: '基于《儿童青少年近视防控公共卫生综合干预技术指南》和教育部相关政策。分数越高代表近视风险越高（0–24分）。',
    questions: [
      { id: 1,  text: '父母是否近视？', options: [{ label: '双方均无近视', value: 0 }, { label: '一方近视', value: 1 }, { label: '双方均近视', value: 2 }] },
      { id: 2,  text: '既往是否被验光提示视力下降或近视？', options: [{ label: '从未', value: 0 }, { label: '有，但未干预', value: 1 }, { label: '有，已规范矫正随访', value: 0 }] },
      { id: 3,  text: '每天户外活动时间？', options: [{ label: '2小时及以上', value: 0 }, { label: '1–<2小时', value: 1 }, { label: '少于1小时', value: 2 }] },
      { id: 4,  text: '每次连续近距离用眼（读写/屏幕）不休息的时长？', options: [{ label: '20分钟及以下', value: 0 }, { label: '21–40分钟', value: 1 }, { label: '超过40分钟', value: 2 }] },
      { id: 5,  text: '每天电子屏幕总时长（手机/平板/电脑，不含学习用途）？', options: [{ label: '1小时以下', value: 0 }, { label: '1–2小时', value: 1 }, { label: '超过2小时', value: 2 }] },
      { id: 6,  text: '读写姿势？', options: [{ label: '基本保持坐姿端正，头不歪', value: 0 }, { label: '偶尔趴着/歪头', value: 1 }, { label: '经常趴着/躺着/歪头读写', value: 2 }] },
      { id: 7,  text: '阅读时眼睛距书本/屏幕的距离？', options: [{ label: '基本保持30cm以上', value: 0 }, { label: '偶尔很近', value: 1 }, { label: '经常很近（<30cm）', value: 2 }] },
      { id: 8,  text: '日常用眼的光照环境？', options: [{ label: '基本在明亮均匀的光线下', value: 0 }, { label: '偶尔在昏暗/强反光处', value: 1 }, { label: '经常在昏暗/反光/逆光处', value: 2 }] },
      { id: 9,  text: '每天睡眠时间（含午睡）？', options: [{ label: '充足规律（小学生9–10h/中学生8–9h）', value: 0 }, { label: '稍不足', value: 1 }, { label: '明显不足', value: 2 }] },
      { id: 10, text: '是否坚持视力检查（验光）？', options: [{ label: '每学期或每年规律检查', value: 0 }, { label: '偶尔检查', value: 1 }, { label: '从不检查', value: 2 }] },
      { id: 11, text: '是否有眯眼、揉眼、频繁眨眼或看远处模糊的表现？', options: [{ label: '无', value: 0 }, { label: '偶尔', value: 1 }, { label: '经常', value: 2 }] },
      { id: 12, text: '用眼后是否有眼疲劳、头痛等不适？', options: [{ label: '基本无', value: 0 }, { label: '偶尔', value: 1 }, { label: '经常', value: 2 }] },
    ],
    calcScore: (ans) => Object.values(ans).reduce((s, v) => s + v, 0),
    scoreDisplay: (s) => `风险积分 ${s}/24`,
    interpret: (score) => {
      if (score <= 6) return {
        label: '低风险', color: 'green',
        title: '近视风险较低（0–6分）',
        text: '当前用眼习惯较好，近视风险较低。继续保持良好习惯，定期验光监测。',
        actions: ['每天坚持2小时以上户外活动', '每学期进行一次视力检查（验光）', '继续保持正确读写姿势和充足睡眠'],
      };
      if (score <= 14) return {
        label: '中风险', color: 'yellow',
        title: '中度近视风险（7–14分）',
        text: '存在一定近视风险，建议加强户外活动、控制近距离用眼时间，并尽快安排视力检查。',
        actions: ['增加户外活动至每天≥2小时，自然光下活动有保护效果', '近距离用眼遵循"20-20-20法则"（20分钟后看20英尺外20秒）', '尽快到眼科/视光中心进行验光检查，评估当前视力状况'],
      };
      return {
        label: '高风险', color: 'red',
        title: '高近视风险（≥15分），建议尽快视光评估',
        text: '存在多项近视风险因素，建议尽快进行专业视光或眼科评估，必要时进行近视防控干预。',
        actions: ['尽快预约眼科或视光中心进行散瞳验光', '如已近视，评估是否需要角膜塑形镜（OK镜）等防控措施', '立即减少屏幕时间，增加户外活动', '改善读写环境：充足照明、保持距离、端正姿势'],
      };
    },
  },

  // ──────────────────────────────────────────────────────────
  // 9. 儿童生长发育评估
  // ──────────────────────────────────────────────────────────
  {
    key: '儿童生长发育评估',
    title: '儿童生长发育评估',
    subtitle: '对照WHO儿童生长标准，评估身高体重发育情况',
    icon: <Ruler className="w-5 h-5" />,
    note: '基于WHO儿童生长标准（0–5岁）和WHO生长参考（5–19岁）。请输入最近一次的准确测量数据，系统将自动计算BMI并评估发育状况。',
    questions: [
      { id: 1, text: '儿童性别？', options: [{ label: '男', value: 1 }, { label: '女', value: 2 }] },
      { id: 2, text: '年龄段？', options: [{ label: '0–2岁（婴幼儿）', value: 1 }, { label: '3–6岁（学龄前）', value: 2 }, { label: '7–12岁（小学）', value: 3 }, { label: '13–18岁（中学）', value: 4 }] },
      { id: 3, text: '是否早产（孕周<37周）？', options: [{ label: '否（足月）', value: 0 }, { label: '是（早产）', value: 1 }] },
      { id: 4, text: '最近测量身高结果？', options: [
        { label: '明显低于同龄同性别-2SD（偏矮/生长迟缓）', value: 3 },
        { label: '低于-1SD（偏矮，需关注）', value: 2 },
        { label: '在-1SD至+1SD之间（正常范围）', value: 0 },
        { label: '超过+1SD（偏高）', value: 0 },
      ], hint: '可参考最近学校体检报告或医院测量结果，与同年龄同性别儿童比较' },
      { id: 5, text: '最近测量体重/BMI结果？', options: [
        { label: '偏瘦（BMI低于-2SD或明显过轻）', value: 2 },
        { label: '正常（BMI在-2SD至+1SD之间）', value: 0 },
        { label: '超重（BMI超过+1SD）', value: 2 },
        { label: '肥胖（BMI超过+2SD）', value: 3 },
      ], hint: 'WHO标准：5–19岁超重>+1SD，肥胖>+2SD（约等同19岁BMI 25/30）' },
      { id: 6, text: '近6个月身高增长情况？', options: [
        { label: '正常增长（小学生约每年4–6cm）', value: 0 },
        { label: '增长较慢（每年<4cm，学龄期）', value: 2 },
        { label: '不清楚/未测量', value: 1 },
      ] },
      { id: 7, text: '饮食情况？', options: [
        { label: '均衡（蔬果/蛋白质/主食均有）', value: 0 },
        { label: '偏食明显（不爱吃蔬菜/肉类等）', value: 1 },
        { label: '严重偏食或进食困难', value: 2 },
      ] },
      { id: 8, text: '有无影响生长的疾病史？（如先天性心脏病、内分泌疾病、慢性肾病等）', options: [
        { label: '无', value: 0 },
        { label: '有（已在治疗中）', value: 1 },
        { label: '有（尚未评估）', value: 2 },
      ] },
    ],
    calcScore: (ans) => Object.values(ans).reduce((s, v) => s + v, 0),
    scoreDisplay: (s) => `关注项积分 ${s}`,
    interpret: (score, answers) => {
      const heightIssue = (answers?.[4] ?? 0) >= 2;
      const weightIssue = (answers?.[5] ?? 0) >= 2;
      const diseaseUneval = (answers?.[8] ?? 0) >= 2;

      if (diseaseUneval) return {
        label: '需就医评估', color: 'red',
        title: '存在影响生长的疾病需尽快评估',
        text: '发现可能影响生长发育的疾病史尚未评估，建议尽快到儿科或相关专科进行系统评估。',
        actions: ['尽快到儿科/内分泌科进行系统检查（包括甲状腺、生长激素等）', '带上历次体检记录和生长数据，方便医生评估趋势'],
      };
      if (score <= 3) return {
        label: '发育良好', color: 'green',
        title: '生长发育状况良好',
        text: '孩子目前的生长发育指标在正常范围内，继续保持均衡营养和规律运动。',
        actions: ['每半年测量一次身高体重并记录', '保证充足睡眠（小学生9–10小时/天）', '鼓励户外运动，有助于骨骼发育和近视预防'],
      };
      return {
        label: '需关注', color: heightIssue || weightIssue ? 'red' : 'yellow',
        title: `生长发育需要关注（积分 ${score}）`,
        text: `${heightIssue ? '身高偏低需评估；' : ''}${weightIssue ? 'BMI异常（偏瘦或超重/肥胖）需干预；' : ''}建议到儿科或营养科进行评估。`,
        actions: [
          heightIssue ? '尽快到儿科内分泌科评估是否存在生长迟缓原因（需排除内分泌因素）' : '继续定期监测身高增长速率',
          weightIssue ? '到儿童营养科或儿科评估饮食和运动方案，制定健康体重管理计划' : '保持当前健康体重',
          '每半年定期体检，追踪生长曲线趋势',
        ],
      };
    },
  },

  // ──────────────────────────────────────────────────────────
  // 10. 龋齿风险自测（12题）
  // ──────────────────────────────────────────────────────────
  {
    key: '龋齿风险自测评估',
    title: '龋齿风险自测评估',
    subtitle: '儿童口腔健康基础状况评估',
    icon: <Shield className="w-5 h-5" />,
    note: '基于美国儿童牙科学会（AAPD）龋风险评估框架和ADA龋风险评估工具。高危项2分，一般项1分，保护因素-1分（最低0分）。',
    questions: [
      { id: 1,  text: '过去12个月是否出现过新龋洞或补牙？', options: [{ label: '否', value: 0 }, { label: '是', value: 2 }] },
      { id: 2,  text: '口内是否可见黑点/洞，或牙面明显脱矿白斑？', options: [{ label: '否/不确定', value: 0 }, { label: '是', value: 2 }] },
      { id: 3,  text: '含糖零食/甜饮（包括奶茶、果汁）每天频次？', options: [{ label: '0次', value: 0 }, { label: '1–2次', value: 1 }, { label: '3次及以上', value: 2 }] },
      { id: 4,  text: '每天刷牙次数？（建议早晚各一次，共2次）', options: [{ label: '每天2次，使用含氟牙膏', value: 0 }, { label: '每天1次，或有时忘记', value: 1 }, { label: '不规律，经常不刷', value: 2 }] },
      { id: 5,  text: '每天是否使用牙线或冲牙器清洁牙缝？', options: [{ label: '每天使用', value: 0 }, { label: '偶尔使用', value: 1 }, { label: '从不使用', value: 2 }] },
      { id: 6,  text: '最近一次口腔检查（牙科）？', options: [{ label: '6个月内', value: 0 }, { label: '6–12个月', value: 1 }, { label: '1年以上/从未', value: 2 }] },
      { id: 7,  text: '饮用水是否为加氟自来水？（大多数城市自来水已加氟）', options: [{ label: '是（城市自来水）', value: -1 }, { label: '不清楚', value: 0 }, { label: '否（井水/纯净水为主）', value: 1 }] },
      { id: 8,  text: '是否有窝沟封闭（磨牙保护涂层）？（6–12岁乳牙/恒牙适用）', options: [{ label: '已做窝沟封闭', value: -1 }, { label: '不清楚', value: 0 }, { label: '未做/不适合年龄', value: 0 }] },
      { id: 9,  text: '口腔环境（唾液量）？', options: [{ label: '正常', value: 0 }, { label: '口干（唾液明显减少）', value: 1 }] },
      { id: 10, text: '是否有口呼吸习惯？（长期口呼吸会使口腔更干燥、龋风险升高）', options: [{ label: '否', value: 0 }, { label: '是/经常', value: 1 }] },
      { id: 11, text: '睡前是否进食或喝甜饮料？', options: [{ label: '从不', value: 0 }, { label: '偶尔', value: 1 }, { label: '经常', value: 2 }] },
      { id: 12, text: '父母/家长的口腔健康状况？（口腔细菌可通过共用餐具传播）', options: [{ label: '良好（无多个龋齿）', value: 0 }, { label: '有较多龋齿/牙周问题', value: 1 }] },
    ],
    calcScore: (ans) => Math.max(0, Object.values(ans).reduce((s, v) => s + v, 0)),
    scoreDisplay: (s) => `龋齿风险积分 ${s}`,
    interpret: (score) => {
      if (score <= 4) return {
        label: '低风险', color: 'green',
        title: '龋齿风险较低',
        text: '当前口腔卫生习惯较好，龋齿风险较低。继续保持规律刷牙、控制甜食，定期口腔检查。',
        actions: ['保持每天早晚各刷牙一次，使用含氟牙膏', '每6个月到牙科进行常规检查和洁牙', '控制甜食/甜饮频次，避免睡前进食'],
      };
      if (score <= 9) return {
        label: '中风险', color: 'yellow',
        title: '中度龋齿风险（5–9分）',
        text: '存在一定龋齿风险，建议改善口腔卫生习惯并尽快到牙科检查。',
        actions: ['尽快预约牙科进行口腔检查，评估是否需要补牙或窝沟封闭', '减少含糖零食和甜饮摄入频次（每天≤2次）', '开始使用牙线或冲牙器清洁牙缝', '如孩子6–12岁，建议咨询窝沟封闭的可行性'],
      };
      return {
        label: '高风险', color: 'red',
        title: '高龋齿风险（≥10分），建议尽快牙科干预',
        text: '存在多项龋齿高危因素，建议尽快进行牙科综合评估和干预，避免进一步龋坏。',
        actions: ['尽快（1–2周内）预约牙科进行全口检查和必要的治疗', '如已有龋洞，越早治疗代价越小（小洞比大洞好治）', '加强口腔健康教育，建立规律刷牙习惯（特别是睡前）', '减少睡前进食，必要时漱口或刷牙后再睡'],
      };
    },
  },
];

// ─── Main Component ───────────────────────────────────────────────────────────

const SelfTestPage: React.FC<Props> = ({ onBack, testKey, persona: _persona }) => {
  const config = useMemo(
    () => ALL_TESTS.find(t => t.key === testKey) ?? ALL_TESTS[0],
    [testKey]
  );

  const [currentQ, setCurrentQ] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);

  // Reset state whenever testKey changes
  useEffect(() => {
    setCurrentQ(0);
    setSelectedIdx({});
    setSubmitted(false);
  }, [testKey]);

  const totalQuestions = config.questions.length;
  const q = config.questions[currentQ];
  const isLastQ = currentQ === totalQuestions - 1;
  const currentAnswered = q !== undefined && selectedIdx[q.id] !== undefined;

  const numericAnswers = useMemo((): Record<number, number> => {
    const result: Record<number, number> = {};
    config.questions.forEach(question => {
      const idx = selectedIdx[question.id];
      if (idx !== undefined) {
        result[question.id] = question.options[idx].value;
      }
    });
    return result;
  }, [selectedIdx, config]);

  const score = useMemo(
    () => submitted ? config.calcScore(numericAnswers) : 0,
    [submitted, numericAnswers, config]
  );

  const result = useMemo(
    () => submitted ? config.interpret(score, numericAnswers) : null,
    [submitted, score, numericAnswers, config]
  );

  const handleSelect = (optIdx: number) => {
    setSelectedIdx(prev => ({ ...prev, [q.id]: optIdx }));
  };

  const handleNext = () => {
    if (!currentAnswered) return;
    if (isLastQ) {
      setSubmitted(true);
    } else {
      setCurrentQ(prev => prev + 1);
    }
  };

  const handlePrev = () => {
    if (currentQ > 0) setCurrentQ(prev => prev - 1);
  };

  const handleReset = () => {
    setCurrentQ(0);
    setSelectedIdx({});
    setSubmitted(false);
  };

  const handleBack = () => {
    if (submitted) { onBack(); return; }
    if (currentQ === 0) { onBack(); return; }
    handlePrev();
  };

  const styles = result ? levelStyles[result.color] : levelStyles.green;
  const progressPct = submitted ? 100 : ((currentQ + (currentAnswered ? 1 : 0)) / totalQuestions) * 100;

  return (
    <div className="min-h-full bg-gray-50 flex flex-col">

      {/* Header */}
      <div className="bg-white px-4 pt-safe-top pb-3 flex items-center gap-3 border-b border-gray-100 sticky top-0 z-20">
        <button onClick={handleBack} className="p-1 -ml-1 text-gray-500">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <div className="flex-1">
          <h1 className="font-bold text-gray-900 text-base leading-tight">{config.title}</h1>
          <p className="text-[10px] text-gray-400 mt-0.5">
            {submitted ? '评估完成' : `第 ${currentQ + 1} / ${totalQuestions} 题`}
          </p>
        </div>
        {submitted && (
          <button
            onClick={handleReset}
            className="flex items-center gap-1 text-[11px] text-gray-400 font-medium px-2 py-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            重测
          </button>
        )}
      </div>

      {/* Thin progress bar directly under header */}
      <div className="h-1 bg-gray-100 shrink-0">
        <div
          className="h-full bg-blue-500 transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-5 space-y-4 pb-10">

        {/* ── SUBMITTED: result + review ── */}
        {submitted && result && (
          <>
            {/* Result card */}
            <div className={`rounded-2xl p-4 border ${styles.bg} ${styles.border}`}>
              <div className="flex items-start gap-3 mb-3">
                {styles.icon}
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`text-xs font-black px-2 py-0.5 rounded-full ${styles.badge}`}>
                      {result.label}
                    </span>
                    {config.scoreDisplay && (
                      <span className={`text-[10px] font-bold ${styles.text} opacity-70`}>
                        {config.scoreDisplay(score)}
                      </span>
                    )}
                  </div>
                  <p className={`text-sm font-bold ${styles.text} leading-snug`}>{result.title}</p>
                </div>
              </div>
              <p className={`text-[12px] ${styles.text} leading-relaxed mb-3`}>{result.text}</p>
              <div className={`border-t ${styles.border} pt-3 space-y-2`}>
                <p className={`text-[10px] font-black ${styles.text} uppercase tracking-wider`}>建议行动</p>
                {result.actions.map((action, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <ChevronRight className={`w-3 h-3 mt-0.5 shrink-0 ${styles.text}`} />
                    <p className={`text-[11px] ${styles.text} leading-relaxed`}>{action}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Answer review */}
            <div className="space-y-2">
              <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider pl-1">作答记录</p>
              {config.questions.map((qItem, qIdx) => {
                const optIdx = selectedIdx[qItem.id];
                const selectedLabel = optIdx !== undefined ? qItem.options[optIdx].label : '—';
                return (
                  <div key={qItem.id} className="bg-white rounded-xl p-3 border border-gray-100 shadow-sm">
                    <p className="text-[10px] text-gray-400 mb-1">Q{qIdx + 1}. {qItem.text}</p>
                    <p className="text-xs font-bold text-gray-800">{selectedLabel}</p>
                  </div>
                );
              })}
            </div>

            {config.note && (
              <p className="text-[10px] text-gray-400 text-center leading-relaxed px-2 pb-2">
                {config.note}
              </p>
            )}
          </>
        )}

        {/* ── ANSWERING: one question at a time ── */}
        {!submitted && q && (
          <>
            {/* Note shown only on first question */}
            {currentQ === 0 && config.note && (
              <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 text-[10px] text-blue-700 leading-relaxed">
                {config.note}
              </div>
            )}

            {/* Question card */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 space-y-4">
              <div className="flex items-start gap-3">
                <span className={`w-7 h-7 text-xs font-black rounded-full flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                  currentAnswered ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-400'
                }`}>
                  {currentQ + 1}
                </span>
                <div className="flex-1">
                  <p className="text-sm font-bold text-gray-900 leading-snug">{q.text}</p>
                  {q.hint && (
                    <p className="text-[10px] text-gray-400 mt-1.5 leading-relaxed">{q.hint}</p>
                  )}
                </div>
              </div>

              <div className="space-y-2.5">
                {q.options.map((opt, optIdx) => (
                  <button
                    key={`${q.id}-${optIdx}`}
                    onClick={() => handleSelect(optIdx)}
                    className={`w-full text-left px-4 py-3 rounded-xl border text-sm transition-all ${
                      selectedIdx[q.id] === optIdx
                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm font-semibold'
                        : 'bg-gray-50 text-gray-700 border-gray-100 active:bg-gray-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Navigation buttons */}
            <div className="flex gap-3 pt-1">
              {currentQ > 0 && (
                <button
                  onClick={handlePrev}
                  className="flex-1 py-3.5 bg-white border border-gray-200 text-gray-600 rounded-2xl font-bold text-sm flex items-center justify-center gap-1.5 active:bg-gray-50 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                  上一题
                </button>
              )}
              <button
                onClick={handleNext}
                disabled={!currentAnswered}
                className={`py-3.5 bg-blue-600 text-white rounded-2xl font-bold text-sm flex items-center justify-center gap-1.5 shadow-lg shadow-blue-100 active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                  currentQ > 0 ? 'flex-1' : 'w-full'
                }`}
              >
                {isLastQ ? '查看结果' : '下一题'}
                {!isLastQ && <ChevronRight className="w-4 h-4" />}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default SelfTestPage;
