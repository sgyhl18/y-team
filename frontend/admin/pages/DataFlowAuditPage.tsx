import React, { useState, useMemo } from 'react';
import { AlertTriangle, CheckCircle, Clock, XCircle, ChevronDown, ChevronRight, Filter } from 'lucide-react';

// ─── Types ──────────────────────────────────────────────────────────────────

type SourceType =
  | 'insurance_bureau'   // 医保局接口
  | 'health_commission'  // 卫健委 / 医疗机构 HIS/LIS
  | 'member_input'       // 参保人 APP 录入
  | 'admin_import'       // 管理端批量导入 / 手动配置
  | 'internal'           // 系统内部自动产生
  | 'none';              // 尚无来源

type FieldStatus =
  | 'connected'  // 已接通，有真实数据流
  | 'partial'    // 部分接通（manual 补录 / 有结构无真实数据）
  | 'pending'    // 接口协议已有，待开发对接
  | 'missing';   // 完全缺失，尚无方案

type Priority = 'P0' | 'P1' | 'P2';

interface DataField {
  field: string;           // 字段中文名
  technicalKey?: string;   // API/DB 字段名
  sourceType: SourceType;
  sourceDetail: string;    // 具体接口 / 表 / 来源说明
  counterpart?: string;    // 对接方名称（外部机构）
  status: FieldStatus;
  notes?: string;
}

interface BusinessFlow {
  id: string;
  category: string;
  name: string;
  priority: Priority;
  impact: string;          // 若不解决，业务受到的影响
  fields: DataField[];
}

// ─── Data ────────────────────────────────────────────────────────────────────

const FLOWS: BusinessFlow[] = [
  // ══════════════════════════════════════════════════════════════════════════
  {
    id: 'hgi-score',
    category: 'HGI 评分引擎',
    name: 'HGI 评分计算',
    priority: 'P0',
    impact: 'HGI 分无法真实计算 → 产品推荐失效 → 保障缺口分析全部虚假 → 整个核心价值主张无法成立',
    fields: [
      // H 维度 - 疾病负担
      {
        field: '慢病 ICD 诊断编码',
        technicalKey: 'icd_code / disease_name',
        sourceType: 'insurance_bureau',
        sourceDetail: '医保局门慢特资格认定接口 / HIS 门诊诊断',
        counterpart: '医保局数据中心',
        status: 'partial',
        notes: '管理端有手动导入入口（MedChronicPage），但无实时推送；HIS 有一次性导出',
      },
      {
        field: '近 6 月住院次数 & 费用',
        technicalKey: 'admissions / ip_total_cost',
        sourceType: 'insurance_bureau',
        sourceDetail: '【5203】结算信息查询（按时间范围查该人员的结算记录，med_type=住院筛选）',
        counterpart: '医保局数据中心',
        status: 'connected',
        notes: 'V35+V36迁移后已接通真实益阳居民数据；resident_settlements 表已建并有100条居民结算记录，可按 med_type 筛选住院',
      },
      {
        field: '近 6 月门诊就诊频次',
        technicalKey: 'op_visits',
        sourceType: 'insurance_bureau',
        sourceDetail: '【5201】就诊信息查询（按时间范围查该人员在机构的就诊记录条数）',
        counterpart: '医保局数据中心',
        status: 'connected',
        notes: 'V35+V36迁移后已接通真实益阳居民数据；resident_settlements + resident_diagnoses 表可汇总门诊就诊频次',
      },
      {
        field: '处方药品编码 + 应服天数 (PDC 计算原材料)',
        technicalKey: 'drug_code / days_supply / fee_ocur_time',
        sourceType: 'insurance_bureau',
        sourceDetail: '【5205】人员慢特病用药记录查询（返回 hilist_code 药品编码、cnt 数量、pric 单价、fee_ocur_time 费用发生时间、list_type 目录类别）+ 【7204】电子处方下载（含配药天数 days_supply）',
        counterpart: '医保局数据中心',
        status: 'pending',
        notes: 'PDC（药物持有率）= 配药天数之和 / 观察期天数。接口已在 PDF 中确认（5205+7204），待申请接入权限并开发对接',
      },
      {
        field: '检验报告关键指标（HbA1c / BP 控制值）',
        technicalKey: 'last_hba1c / last_bp_sbp / last_bp_dbp',
        sourceType: 'health_commission',
        sourceDetail: '医院 LIS 检验报告接口 / 家医诊所系统',
        counterpart: '医疗机构 HIS/LIS 厂商',
        status: 'partial',
        notes: 'MedChronicPage 显示 HbA1c/BP，但来源是手动录入；无 LIS 推送',
      },
      // P 维度 - 保障完整性
      {
        field: '年度医保统筹基金支付额',
        technicalKey: 'ip_total_cost / op_total_cost (pool_paid 部分)',
        sourceType: 'insurance_bureau',
        sourceDetail: '【5206】人员累计信息查询（psn_no 入参，返回 cum_type_code 累计类别 + cum 累计值；区分门诊/住院/门慢特分项）',
        counterpart: '医保局数据中心',
        status: 'pending',
        notes: '接口已确认（5206），annual_stat_items 表结构已有，待接入后按 cum_type_code 拆分填入对应字段',
      },
      {
        field: '年度个人自付总额（门诊+住院+自费药）',
        technicalKey: 'oop_total / cash_paid_6m',
        sourceType: 'insurance_bureau',
        sourceDetail: '【5206】人员累计信息查询（cum_type_code 区分自付分项）+ 【5205】慢特病用药记录中 list_type=\'03丙类\' 的费用汇总',
        counterpart: '医保局数据中心',
        status: 'pending',
        notes: 'P 维度 OOP 压力评分的核心字段。接口已确认（5206），前端 HGI 卡片所有数字均为 mock',
      },
      {
        field: '个人账户余额',
        technicalKey: 'personal_account_balance',
        sourceType: 'insurance_bureau',
        sourceDetail: '【1101】人员基本信息获取（insuinfo 节点 balc 字段，每次查询实时返回）',
        counterpart: '医保局数据中心',
        status: 'connected',
        notes: 'V35+V36迁移后已接通真实益阳居民数据；acct_balance 字段已加入 health_profiles 表并通过 /admin/enrollees 接口暴露',
      },
      {
        field: '商保覆盖情况（险种 + 保额）',
        technicalKey: 'coverage_json',
        sourceType: 'internal',
        sourceDetail: '内部商保产品购买记录（insurance_products + member_policies）',
        counterpart: '无需外部对接',
        status: 'connected',
        notes: '已有，member_policies 表已建，前端 MyPoliciesPage 有数据',
      },
      // 行为维度
      {
        field: '随访完成记录',
        technicalKey: 'followup_completion_rate',
        sourceType: 'internal',
        sourceDetail: '内部随访系统（followup_records 表）',
        counterpart: '无需外部对接',
        status: 'partial',
        notes: '表已建，家医端随访有记录，但前端 H 维度评分仍用 mock 计算',
      },
      {
        field: '健康任务完成记录',
        technicalKey: 'task_completed / hgi_boost',
        sourceType: 'member_input',
        sourceDetail: '参保人 APP 任务打卡（健康任务库 pathway_health_tasks）',
        counterpart: '无需外部对接',
        status: 'partial',
        notes: '任务库有配置，前端有完成按钮，但完成状态未持久化入库',
      },
      {
        field: '体征自测数据（血压/血糖/步数）',
        technicalKey: 'vital_metric_type / value1 / value2',
        sourceType: 'member_input',
        sourceDetail: '参保人 APP 手动录入 / IoT 设备蓝牙同步',
        counterpart: '设备厂商（血压计/血糖仪）',
        status: 'partial',
        notes: '表结构存在，参保人端有录入入口，但 IoT 蓝牙同步和设备绑定管理未实现',
      },
    ],
  },

  // ══════════════════════════════════════════════════════════════════════════
  {
    id: 'enrollment-profile',
    category: '参保人建档',
    name: '参保资格核验与建档',
    priority: 'P0',
    impact: '无法确认参保人真实身份 → 无法完成签约 → 后续所有服务流程无法启动',
    fields: [
      {
        field: '姓名 / 性别 / 出生日期',
        technicalKey: 'name / gender / birth_date',
        sourceType: 'member_input',
        sourceDetail: '参保人 APP 注册录入（AuthFlow）',
        counterpart: '无需外部对接',
        status: 'connected',
        notes: '参保人自报，已入库',
      },
      {
        field: '身份证号（明文 + 脱敏展示）',
        technicalKey: 'insurance_id',
        sourceType: 'member_input',
        sourceDetail: '参保人 APP 注册录入',
        counterpart: '无需外部对接',
        status: 'connected',
        notes: '已有，管理端脱敏显示',
      },
      {
        field: '参保状态实时核验',
        technicalKey: 'psn_insu_stas / insuplc_admdvs',
        sourceType: 'insurance_bureau',
        sourceDetail: '【1101】人员基本信息获取（入参：mdtrt_cert_type + certno + psn_name；出参 insuinfo 节点：psn_insu_stas 参保状态、insuplc_admdvs 参保地医保区划）',
        counterpart: '医保局数据中心',
        status: 'pending',
        notes: '接口已确认（1101），调用方式：HTTP POST + AK/SK签名，请求头 _api_name=1101。目前参保类型靠自填，虚报无法识别',
      },
      {
        field: '参保类型（职工医保 / 居民医保）',
        technicalKey: 'insutype',
        sourceType: 'insurance_bureau',
        sourceDetail: '【1101】人员基本信息获取 → insuinfo[].insutype（字典表 insutype：310职工/390居民/...）',
        counterpart: '医保局数据中心',
        status: 'connected',
        notes: 'V35+V36迁移后已接通真实益阳居民数据；population_category 字段已加入 health_profiles，含参保类型（职工/居民/城乡）',
      },
      {
        field: '家庭成员关系（授权绑定）',
        technicalKey: 'relation / persona_key',
        sourceType: 'member_input',
        sourceDetail: '参保人 APP 家庭成员绑定（FamilyManagePage）',
        counterpart: '无需外部对接',
        status: 'partial',
        notes: '前端有绑定流程，但后端无家庭关系表；目前靠 persona_key 硬编码关联',
      },
      {
        field: '居住地址（街道 + 网格）',
        technicalKey: 'address / grid',
        sourceType: 'member_input',
        sourceDetail: '参保人 APP 录入 / 管理端手动修正 / CSV批量导入',
        counterpart: '无需外部对接',
        status: 'connected',
        notes: 'V35+V36迁移后已接通真实益阳居民数据；address + grid_code 字段已加入 health_profiles 并通过 /admin/enrollees 接口暴露',
      },
    ],
  },

  // ══════════════════════════════════════════════════════════════════════════
  {
    id: 'ltc-application',
    category: '长护险流程',
    name: '长护险申请与等级认定',
    priority: 'P0',
    impact: '长护用户无法进入服务体系 → 长护服务中心核心业务无法运营 → 照护师团队无派单',
    fields: [
      {
        field: '长护险参保资格',
        technicalKey: 'ltc_eligible / ltc_level',
        sourceType: 'insurance_bureau',
        sourceDetail: '医保局长护险资格查询接口（身份证入参，返回是否参加长护险、当前等级）',
        counterpart: '医保局数据中心（长护险管理部门）',
        status: 'pending',
        notes: '**P0 最关键断点**：目前 is_ltc_eligible 靠管理端手动勾选；无法自动识别长护险参保人',
      },
      {
        field: '长护险认定等级（1-6 级）',
        technicalKey: 'ltc_level_result',
        sourceType: 'insurance_bureau',
        sourceDetail: '医保局长护险等级认定结果推送接口 / CSV批量导入',
        counterpart: '医保局数据中心（长护险管理部门）',
        status: 'connected',
        notes: 'V35+V36迁移后已接通真实益阳居民数据；resident_ltc_details 表含 ltc_level 字段，通过 /caregiver/clients 接口暴露',
      },
      {
        field: '评估量表评分（Barthel/MMSE/疼痛量表）',
        technicalKey: 'ltc_assessment / score_domains',
        sourceType: 'admin_import',
        sourceDetail: '评估师在管理端 LtcAssessmentPage 现场录入',
        counterpart: '无需外部对接（内部录入）',
        status: 'connected',
        notes: '管理端已有评估录入页面，LtcRiskScoreDomains 配置已有',
      },
      {
        field: '权益发放标准（元/月/等级）',
        technicalKey: 'benefit_standard',
        sourceType: 'admin_import',
        sourceDetail: '管理端 LtcBenefitsPage 配置 / ltc_benefit_enrollments 表',
        counterpart: '无需外部对接（政策配置）',
        status: 'connected',
        notes: '管理端可配置，已接通',
      },
      {
        field: '个人自付比例（按等级）',
        technicalKey: 'personal_pay_ratio',
        sourceType: 'insurance_bureau',
        sourceDetail: '医保局长护险政策参数接口 / 城市级配置',
        counterpart: '医保局 / 城市项目配置',
        status: 'partial',
        notes: 'city_config 表有支付参数字段，但长护险个人自付比例未单独维护',
      },
      {
        field: '基金支付结算回执',
        technicalKey: 'fund_paid / settlement_ref',
        sourceType: 'insurance_bureau',
        sourceDetail: '医保局长护险基金支付结算接口',
        counterpart: '医保局数据中心（结算部门）',
        status: 'missing',
        notes: '**P0 断点**：LtcFulfillmentPage 显示基金支付金额全为 mock；实际结算回执无来源',
      },
    ],
  },

  // ══════════════════════════════════════════════════════════════════════════
  {
    id: 'ltc-service-delivery',
    category: '长护险流程',
    name: '照护服务派单与履约结算',
    priority: 'P0',
    impact: '照护服务无法完成医保结算 → 照护师薪酬无法发放 → 服务质量数据无法汇入 KPI',
    fields: [
      {
        field: '照护师基本信息（姓名/手机/所属机构/资质证书）',
        technicalKey: 'name / phone / org / specialties',
        sourceType: 'admin_import',
        sourceDetail: '管理端 LtcCaregiversPage 批量导入',
        counterpart: '照护服务机构（合作方）',
        status: 'partial',
        notes: '有导入入口，但照护师证书资质、培训记录无结构化字段',
      },
      {
        field: '护理计划（服务项目 + 频次 + 执行角色）',
        technicalKey: 'ltc_care_plan_items',
        sourceType: 'admin_import',
        sourceDetail: '管理端 LtcCarePlansPage 制定 + LtcServiceItems 配置库',
        counterpart: '无需外部对接',
        status: 'connected',
        notes: '护理计划已可制定，服务项目库配置已完善',
      },
      {
        field: 'GPS 打卡坐标（上门开始/结束）',
        technicalKey: 'checkin_lat / checkin_lng / checkout_lat / checkout_lng',
        sourceType: 'member_input',
        sourceDetail: '照护师 APP P04_CheckIn 页面调用浏览器 Geolocation API',
        counterpart: '无需外部对接',
        status: 'partial',
        notes: '前端 UI 有打卡流程，但坐标数据未持久化入库；后端无 GPS 记录表',
      },
      {
        field: '服务项目逐项完成记录（含照片/签名证据）',
        technicalKey: 'service_item_status / evidence_url',
        sourceType: 'member_input',
        sourceDetail: '照护师 APP P07/P08 生活照护/临床护理页面逐项打勾',
        counterpart: '无需外部对接',
        status: 'partial',
        notes: '前端有逐项记录 UI，但完成状态未向后端持久化；photo/签名上传能力未实现',
      },
      {
        field: '参保人服务签收确认',
        technicalKey: 'client_signature / confirm_at',
        sourceType: 'member_input',
        sourceDetail: '照护师 APP P09_CheckOut 获取参保人手写签名',
        counterpart: '无需外部对接',
        status: 'partial',
        notes: '前端有签收页面，但签名图片未上传；后端 service_records 无 signature 字段',
      },
      {
        field: '服务记录向医保局上报格式（XML/JSON 报文）',
        technicalKey: 'medinsure_report_xml',
        sourceType: 'none',
        sourceDetail: '**尚无来源**——需向医保局获取上报接口规范',
        counterpart: '医保局数据中心（长护险上报通道）',
        status: 'missing',
        notes: '**P0 最关键断点**：照护服务记录必须按医保局规定格式上报才能触发基金支付；规范文档未获取',
      },
      {
        field: '基金支付金额（按等级 + 服务时长计算）',
        technicalKey: 'fund_paid',
        sourceType: 'insurance_bureau',
        sourceDetail: '医保局长护险支付标准参数接口',
        counterpart: '医保局数据中心',
        status: 'missing',
        notes: '目前 fund_paid 为 mock 固定值；需从医保局获取支付标准参数后本地计算',
      },
    ],
  },

  // ══════════════════════════════════════════════════════════════════════════
  {
    id: 'gp-contract-chronic',
    category: '家医签约',
    name: '家医签约与慢病随访管理',
    priority: 'P1',
    impact: 'Care Gap 规则无真实数据驱动 → 医疗工单全为 mock → 家医团队绩效无法真实考核',
    fields: [
      {
        field: '家医团队成员信息（医生/药师/护士）',
        technicalKey: 'doctor_key / name / specialty / team',
        sourceType: 'admin_import',
        sourceDetail: '管理端 DoctorTeamsPage 手动录入',
        counterpart: '卫健委家医信息系统',
        status: 'partial',
        notes: '有录入入口，但药师/护士子表(V27)是新增的，尚无卫健委数据同步',
      },
      {
        field: '居民签约状态（是否在签 + 签约医生）',
        technicalKey: 'contract_status / doctor_name',
        sourceType: 'admin_import',
        sourceDetail: '管理端 MedContractsPage 导入 + CSV批量导入 + 卫健委家医签约系统',
        counterpart: '卫健委家医管理系统',
        status: 'connected',
        notes: 'V35+V36迁移后已接通真实益阳居民数据；team_name + doctor_name 字段已加入 health_profiles 并通过 /admin/enrollees 接口暴露',
      },
      {
        field: '随访计划（随访类型 + 时间窗口）',
        technicalKey: 'followup_type / window_from / window_to',
        sourceType: 'internal',
        sourceDetail: '内部随访系统（followup_records 表）',
        counterpart: '无需外部对接',
        status: 'connected',
        notes: '家医端有随访创建功能，已入库',
      },
      {
        field: '随访问卷答案（血压测量值 / 用药情况自述）',
        technicalKey: 'answers_json',
        sourceType: 'member_input',
        sourceDetail: '参保人 APP 随访问卷页 / 医生端电话随访录入',
        counterpart: '无需外部对接',
        status: 'partial',
        notes: '问卷结构有，但参保人端无问卷填写页面；家医端随访创建后无回答收集',
      },
      {
        field: '门诊处方记录（药品编码 + 数量 + 日期）',
        technicalKey: 'hilist_code / cnt / fee_ocur_time',
        sourceType: 'insurance_bureau',
        sourceDetail: '【5205】人员慢特病用药记录查询（psn_no + 时间范围入参，返回 hilist_code、cnt、fee_ocur_time 等）',
        counterpart: '医保局数据中心',
        status: 'pending',
        notes: '接口已确认（5205）；Care Gap "处方续药"类型依赖此数据，目前 Care Gap 实例全为 seed 数据',
      },
      {
        field: '专科转诊结果回流（转诊是否就诊 + 诊断）',
        technicalKey: 'referral_status / specialist_diagnosis',
        sourceType: 'health_commission',
        sourceDetail: '医院 HIS 门诊就诊记录接口 / 区域卫生信息平台',
        counterpart: '医疗机构 HIS',
        status: 'missing',
        notes: '参保人端 ReferralStatusPage 显示转诊进展，但数据全为 mock；无 HIS 回传',
      },
      {
        field: 'Care Gap 触发事件（逾期随访 / 检查未做 / 续药超期）',
        technicalKey: 'gap_code / due_date / status',
        sourceType: 'internal',
        sourceDetail: 'Care Gap 引擎自动评估（/admin/caregap/evaluate）',
        counterpart: '无需外部对接',
        status: 'partial',
        notes: '引擎规则已建，但评估输入数据（处方/检验）依赖上游断点，输出结果质量低',
      },
    ],
  },

  // ══════════════════════════════════════════════════════════════════════════
  {
    id: 'insurance-gap-analysis',
    category: '商保推荐',
    name: '商保保障缺口分析与产品推荐',
    priority: 'P1',
    impact: 'P 维度 OOP 压力评分失真 → 商保推荐命中率极低 → 商保转化漏斗数据无意义',
    fields: [
      {
        field: '年度个人自付累计（实时）',
        technicalKey: 'oop_total',
        sourceType: 'insurance_bureau',
        sourceDetail: '【5206】人员累计信息查询（cum_type_code 区分累计类别，含自付分项）',
        counterpart: '医保局数据中心',
        status: 'pending',
        notes: '接口已确认（5206）；推荐时机依赖自付累计接近门槛，目前前端 OverviewTab 数字为 seed 静态值',
      },
      {
        field: '门慢特历史自付费用明细（按药品/项目拆分）',
        technicalKey: 'op_oop / cash_paid (门慢特部分)',
        sourceType: 'insurance_bureau',
        sourceDetail: '【5205】人员慢特病用药记录查询（list_type=02乙类先自付 + 03丙类自费，逐条返回）',
        counterpart: '医保局数据中心',
        status: 'pending',
        notes: '接口已确认（5205）；list_type 字段区分甲/乙/丙类，可精确计算自付金额来源',
      },
      {
        field: '全量丙类/自费药品目录（参保人是否在用）',
        technicalKey: 'hilist_code / hilist_name / hilist_lv',
        sourceType: 'insurance_bureau',
        sourceDetail: '【1301】西药中成药目录下载（hilist_lv=\'03\'为丙类全量自费药目录；定期增量下载）+ 【5205】用药记录交叉比对识别该参保人实际使用的自费药',
        counterpart: '医保局数据中心',
        status: 'pending',
        notes: '接口已确认（1301+5205）。注意区分两类：①全量丙类目录（1301）—政府发布的自费药名单；②商保产品含特定药清单—各产品自行配置，需运营人员在管理端录入每个产品覆盖的药品编码清单',
      },
      {
        field: '商保赔付历史记录',
        technicalKey: 'claim_no / paid_amount / claim_type / diagnosis_icd / coverage_code',
        sourceType: 'internal',
        sourceDetail: '公司内部商保系统赔付记录（policy_no 保单号、claim_no 理赔单号、paid_amount 赔付金额、claim_type 01住院/02门诊/03特定药品、incident_date 出险日期、diagnosis_icd 诊断ICD、status 状态）',
        counterpart: '公司商保系统（内部 API 对接）',
        status: 'pending',
        notes: '已确认是公司自有数据，可内部对接。对接完成后 TaskValueAnalysisPage 赔付对比图、商保覆盖率计算均可使用真实数据',
      },
      {
        field: '商保产品覆盖规则（限额/责任范围）',
        technicalKey: 'coverage_json / max_coverage',
        sourceType: 'admin_import',
        sourceDetail: '管理端 InsuranceProductsPage 产品库配置',
        counterpart: '无需外部对接（内部配置）',
        status: 'connected',
        notes: '产品库已有，覆盖规则可配置',
      },
    ],
  },

  // ══════════════════════════════════════════════════════════════════════════
  {
    id: 'disease-pathway',
    category: '专病管理',
    name: '专病识别与管理路径执行',
    priority: 'P1',
    impact: '专病队列为空 → 里程碑无法推进 → 权益激励无法发放 → DiseasePathwayPage 无真实内容',
    fields: [
      {
        field: '专病入组识别（ICD 编码匹配）',
        technicalKey: 'disease_code / icd_codes (识别规则)',
        sourceType: 'insurance_bureau',
        sourceDetail: '医保局慢病 ICD 编码接口 + Care Gap 引擎规则匹配',
        counterpart: '医保局数据中心',
        status: 'pending',
        notes: '规则库已配（DiseaseQueuePage），但触发识别需要处方+ICD数据，依赖医保局接口断点',
      },
      {
        field: '里程碑完成证据（复诊记录 / 检验报告 / 任务打卡）',
        technicalKey: 'evidence_type / evidence_url / completed_at',
        sourceType: 'none',
        sourceDetail: '**尚无来源**——需明确谁来确认（参保人自录 or 医生确认 or 系统自动）',
        counterpart: '待定：参保人 APP + 医院 HIS + 内部随访系统',
        status: 'missing',
        notes: '**关键设计断点**：里程碑进展 (MilestoneTrackerPage) 全为 mock；证据录入入口尚未设计',
      },
      {
        field: '里程碑进展状态',
        technicalKey: 'milestone_status / step_completed',
        sourceType: 'internal',
        sourceDetail: '内部里程碑引擎（依赖上游证据录入）',
        counterpart: '无需外部对接',
        status: 'missing',
        notes: '后端写端点已加（POST /health/{key}/milestone-progress），但前端无录入入口',
      },
      {
        field: '权益发放记录（积分 / 现金 / 券）',
        technicalKey: 'benefit_code / granted_at / amount',
        sourceType: 'none',
        sourceDetail: '**尚无来源**——权益发放系统（积分账户 / 代金券系统）尚未建设',
        counterpart: '待定：积分系统 / 支付宝 / 微信支付',
        status: 'missing',
        notes: 'IncentiveSystemPage 有权益配置，但无实际发放执行机制；参保人端 RightsCenterPage 全为 mock',
      },
      {
        field: '复诊就诊记录（专病随访履约证明）',
        technicalKey: 'visit_date / hospital_name / diagnosis',
        sourceType: 'health_commission',
        sourceDetail: '医院 HIS 门诊就诊记录接口',
        counterpart: '医疗机构 HIS',
        status: 'missing',
        notes: '专病"复诊"里程碑需要 HIS 数据确认就诊；目前 visit_records 全为 seed 数据',
      },
    ],
  },

  // ══════════════════════════════════════════════════════════════════════════
  {
    id: 'health-task-incentive',
    category: '健康激励',
    name: '健康任务完成与积分激励',
    priority: 'P2',
    impact: '健康行为正向反馈链断裂 → 用户留存下降 → HGI 主动管理维度始终为低分',
    fields: [
      {
        field: '健康任务完成状态持久化',
        technicalKey: 'task_completed / completed_at',
        sourceType: 'member_input',
        sourceDetail: '参保人 APP 任务完成按钮（HealthTab / OverviewTab）',
        counterpart: '无需外部对接',
        status: 'partial',
        notes: '前端有完成按钮，但后端无 task_completion_logs 表；完成状态刷新后丢失',
      },
      {
        field: '积分账户余额',
        technicalKey: 'point_balance / total_earned / total_redeemed',
        sourceType: 'internal',
        sourceDetail: '内部 point_accounts 表（V28 迁移新建）→ GET /health/{key}/benefit-account',
        counterpart: '无需外部对接（内部建设）',
        status: 'partial',
        notes: '✅ Phase 1 已开发：point_accounts 表 + benefit_grants 表 + API 接口 + 管理端台账页面。Phase 2 再对接外部发放渠道',
      },
      {
        field: '步数数据（手机传感器 / 运动 APP）',
        technicalKey: 'step_count / measured_at',
        sourceType: 'member_input',
        sourceDetail: '手机健康 APP 授权（微信运动 / Apple Health）',
        counterpart: '微信 / Apple / 华为运动健康',
        status: 'partial',
        notes: 'StepsDetailPage 有授权门设计，但授权后的数据拉取 API 未对接',
      },
      {
        field: '设备测量数据自动同步（血压计 / 血糖仪）',
        technicalKey: 'device_sn / reading_value',
        sourceType: 'member_input',
        sourceDetail: 'IoT 设备蓝牙 SDK / 云平台 API',
        counterpart: '设备厂商（鱼跃/可孚/华为）',
        status: 'pending',
        notes: 'DeviceManagePage 有设备绑定管理，但蓝牙数据同步 SDK 未集成',
      },
      {
        field: '权益发放记录（里程碑/任务/签约/手动）',
        technicalKey: 'grant_no / source_type / grant_type / amount / status',
        sourceType: 'internal',
        sourceDetail: '内部 benefit_grants 表（V28 迁移新建）→ GET /health/{key}/benefit-grants + POST /admin/benefits/manual',
        counterpart: '无需外部对接（内部建设）',
        status: 'partial',
        notes: '✅ Phase 1 已开发：记录所有权益发放流水，管理端可手动补录。Phase 2 接入外部兑换渠道（微信支付/代金券）',
      },
      {
        field: '权益实际兑换（积分 → 现金/券/商品）',
        technicalKey: 'redemption_log',
        sourceType: 'none',
        sourceDetail: '**Phase 2 待建**——需对接外部兑换系统（微信企业付款 / 内部代金券系统）',
        counterpart: '待定：微信支付 / 支付宝 / 内部商城',
        status: 'missing',
        notes: 'Phase 1 只做发放记录，兑换路径在 Phase 2 建设',
      },
    ],
  },

  // ══════════════════════════════════════════════════════════════════════════
  {
    id: 'ltc-interface-requirements',
    category: '长护险流程',
    name: '长护险专项接口（需向医保局索取文档）',
    priority: 'P0',
    impact: '长护服务中心所有资格核验、服务记录上报、结算申请均依赖这批接口；没有它们长护险业务无法合规运营',
    fields: [
      {
        field: '长护险参保资格查询',
        technicalKey: 'ltci_psn_stas / longterm_eval_lv',
        sourceType: 'insurance_bureau',
        sourceDetail: '长护险专项接口（接口编号待医保局提供）—— 入参：身份证号；出参：是否参加长护险、当前认定等级、到期日',
        counterpart: '医保局数据中心（长护险管理部门）',
        status: 'missing',
        notes: '⚠ 国家医保局长护险接口为独立文档，未包含在定点医药机构接口规范中。已确认字典表中存在 ltci_psn_stas（长护险人员状态）字段，接口规范需单独索取',
      },
      {
        field: '长护险等级认定结果推送/查询',
        technicalKey: 'longterm_eval_lv / longterm_eval_rslt',
        sourceType: 'insurance_bureau',
        sourceDetail: '长护险专项接口——入参：申请流水号；出参：认定等级(longterm_eval_lv)、评估结论(longterm_eval_rslt)、生效日期',
        counterpart: '医保局数据中心（长护险管理部门）',
        status: 'missing',
        notes: '字典表已有 longterm_eval_lv（1-6级）和 longterm_eval_rslt 字典值，说明国家标准已定义，接口规范待索取',
      },
      {
        field: '长护险服务计划审批',
        technicalKey: 'longterm_plan_exe_stas',
        sourceType: 'insurance_bureau',
        sourceDetail: '长护险专项接口——提交护理计划由医保局审核，返回 longterm_plan_exe_stas 执行状态',
        counterpart: '医保局数据中心',
        status: 'missing',
        notes: '字典表已有 longterm_plan_exe_stas 字段，接口规范待索取',
      },
      {
        field: '照护服务记录上报（核心结算依据）',
        technicalKey: 'longterm_serv_type / serv_dura / nurscare_code / checkin_lat',
        sourceType: 'insurance_bureau',
        sourceDetail: '长护险服务记录上传接口——上报字段：服务日期、服务类型(longterm_serv_type)、照护师编码、服务时长、GPS坐标、参保人签收标志、基金应付金额',
        counterpart: '医保局数据中心（长护险管理部门）',
        status: 'missing',
        notes: '**最关键接口**：服务记录必须按医保局规定格式上报才能触发基金支付。字典表已有 longterm_serv_type（服务类型）字典，接口格式待索取',
      },
      {
        field: '长护险待遇结算申请',
        technicalKey: 'longterm_setl_stas / fund_pay',
        sourceType: 'insurance_bureau',
        sourceDetail: '长护险月度结算申请接口——按月汇总服务记录，申请基金支付，返回 longterm_setl_stas 结算状态和 fund_pay 到账金额',
        counterpart: '医保局数据中心（结算部门）',
        status: 'missing',
        notes: '字典表已有 longterm_setl_stas（结算状态）字典，接口规范待索取',
      },
      {
        field: '长护险照护师资质核验',
        technicalKey: 'nurscare_psn_type / nurscare_crtf_way',
        sourceType: 'insurance_bureau',
        sourceDetail: '长护险专项接口——核验照护师是否在医保系统完成注册，返回 nurscare_psn_type（护理人员类型）',
        counterpart: '医保局数据中心',
        status: 'missing',
        notes: '字典表已有 nurscare_psn_type、nurscare_crtf_way 等字典，接口规范待索取',
      },
    ],
  },
];

// ─── Source Type Config ───────────────────────────────────────────────────────

const SOURCE_CONFIG: Record<SourceType, { label: string; color: string; bg: string; dot: string }> = {
  insurance_bureau:   { label: '医保局接口',    color: 'text-blue-700',   bg: 'bg-blue-50',   dot: 'bg-blue-500' },
  health_commission:  { label: '卫健委/HIS',     color: 'text-purple-700', bg: 'bg-purple-50', dot: 'bg-purple-500' },
  member_input:       { label: '参保人录入',     color: 'text-green-700',  bg: 'bg-green-50',  dot: 'bg-green-500' },
  admin_import:       { label: '管理端导入',     color: 'text-orange-700', bg: 'bg-orange-50', dot: 'bg-orange-400' },
  internal:           { label: '系统内部',       color: 'text-gray-600',   bg: 'bg-gray-50',   dot: 'bg-gray-400' },
  none:               { label: '⚠ 尚无来源',    color: 'text-red-700',    bg: 'bg-red-50',    dot: 'bg-red-500' },
};

const STATUS_CONFIG: Record<FieldStatus, { label: string; icon: React.FC<any>; color: string }> = {
  connected: { label: '已接通', icon: CheckCircle,   color: 'text-green-600' },
  partial:   { label: '部分接通', icon: Clock,        color: 'text-yellow-600' },
  pending:   { label: '待对接', icon: Clock,         color: 'text-orange-500' },
  missing:   { label: '完全缺失', icon: XCircle,      color: 'text-red-600' },
};

const PRIORITY_COLOR: Record<Priority, string> = {
  P0: 'bg-red-100 text-red-700 ring-1 ring-red-300',
  P1: 'bg-orange-100 text-orange-700 ring-1 ring-orange-300',
  P2: 'bg-yellow-100 text-yellow-700 ring-1 ring-yellow-300',
};

// ─── Component ───────────────────────────────────────────────────────────────

const DataFlowAuditPage: React.FC = () => {
  const [expandedFlows, setExpandedFlows] = useState<Set<string>>(new Set(['hgi-score', 'ltc-application']));
  const [filterPriority, setFilterPriority] = useState<Priority | 'ALL'>('ALL');
  const [filterSource, setFilterSource] = useState<SourceType | 'ALL'>('ALL');
  const [filterStatus, setFilterStatus] = useState<FieldStatus | 'ALL'>('ALL');

  const toggleFlow = (id: string) => {
    setExpandedFlows(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const filteredFlows = useMemo(() => {
    return FLOWS.filter(flow => {
      if (filterPriority !== 'ALL' && flow.priority !== filterPriority) return false;
      if (filterSource !== 'ALL' && !flow.fields.some(f => f.sourceType === filterSource)) return false;
      if (filterStatus !== 'ALL' && !flow.fields.some(f => f.status === filterStatus)) return false;
      return true;
    });
  }, [filterPriority, filterSource, filterStatus]);

  // Summary stats
  const allFields = FLOWS.flatMap(f => f.fields);
  const stats = {
    total: allFields.length,
    connected: allFields.filter(f => f.status === 'connected').length,
    partial: allFields.filter(f => f.status === 'partial').length,
    pending: allFields.filter(f => f.status === 'pending').length,
    missing: allFields.filter(f => f.status === 'missing').length,
    p0Flows: FLOWS.filter(f => f.priority === 'P0').length,
    noSource: allFields.filter(f => f.sourceType === 'none').length,
  };

  const SelectFilter = <T extends string>({
    label, value, onChange, options,
  }: {
    label: string;
    value: T;
    onChange: (v: T) => void;
    options: { value: T; label: string }[];
  }) => (
    <div className="flex items-center gap-1.5">
      <span className="text-xs text-gray-500">{label}</span>
      <select
        value={value}
        onChange={e => onChange(e.target.value as T)}
        className="text-xs border border-gray-200 rounded-md px-2 py-1 bg-white focus:outline-none focus:ring-1 focus:ring-blue-300"
      >
        {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );

  return (
    <div className="p-6 max-w-full">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-xl font-bold text-gray-900">数据来源审计 · 业务流程视角</h1>
        <p className="text-sm text-gray-500 mt-1">
          按业务流程列出所需字段、当前数据来源及断点——作为与外部机构（医保局/HIS/医疗机构）对接的技术清单
        </p>
      </div>

      {/* ── 待补充材料提醒 ─────────────────────────────────── */}
      <div className="mb-6 grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* 材料 1：长护险接口文档 */}
        <div className="relative rounded-xl border-2 border-dashed border-orange-300 bg-orange-50 p-4">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-orange-100 flex items-center justify-center shrink-0 text-lg">📄</div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-bold text-orange-700 bg-orange-200 px-2 py-0.5 rounded-full">待补充 · P0</span>
                <span className="font-semibold text-sm text-orange-900">长护险专项接口文档</span>
              </div>
              <p className="text-xs text-orange-700 leading-relaxed mb-2">
                需向<strong>医保局长护险管理部门</strong>索取独立接口规范文档。
                当前通用规范（V1.1.26）中已定义长护险字典值，但接口编号和报文格式需单独申请。
              </p>
              <div className="text-xs text-orange-600 bg-orange-100 rounded-lg px-3 py-2 space-y-0.5">
                <div className="font-medium mb-1">收到文档后需补充到本页：</div>
                <div>• 长护险参保资格查询 → 接口编号 + 入参/出参字段</div>
                <div>• 等级认定结果查询/推送 → 接口编号 + longterm_eval_lv 字段格式</div>
                <div>• 服务记录上传 → 接口编号 + 上报报文字段（核心结算依据）</div>
                <div>• 月度结算申请 → 接口编号 + 支付回执字段</div>
              </div>
            </div>
          </div>
          <div className="absolute top-3 right-3 text-[10px] text-orange-400 font-mono">LTC-INTERFACE-SPEC</div>
        </div>

        {/* 材料 2：商保产品自费药清单 */}
        <div className="relative rounded-xl border-2 border-dashed border-purple-300 bg-purple-50 p-4">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-purple-100 flex items-center justify-center shrink-0 text-lg">💊</div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-xs font-bold text-purple-700 bg-purple-200 px-2 py-0.5 rounded-full">待补充 · P1</span>
                <span className="font-semibold text-sm text-purple-900">商保产品特定药品覆盖清单</span>
              </div>
              <p className="text-xs text-purple-700 leading-relaxed mb-2">
                各商保产品（扩展药品险等）覆盖的自费药品编码（hilist_code）清单。
                全量丙类目录已可从医保局 <strong>【1301】</strong> 接口获取；
                产品专属覆盖清单需由<strong>运营/产品团队</strong>提供，录入管理端产品配置。
              </p>
              <div className="text-xs text-purple-600 bg-purple-100 rounded-lg px-3 py-2 space-y-0.5">
                <div className="font-medium mb-1">收到材料后需在管理端录入：</div>
                <div>• 每个商保产品 → 覆盖的 hilist_code 药品编码列表</div>
                <div>• 字段：product_code + hilist_code + coverage_ratio + annual_limit</div>
                <div>• 入口：平台配置 → 保险产品库 → 各产品"药品覆盖"Tab</div>
                <div>• 录入后：保障缺口分析和商保推荐命中率将真实可用</div>
              </div>
            </div>
          </div>
          <div className="absolute top-3 right-3 text-[10px] text-purple-400 font-mono">DRUG-COVERAGE-LIST</div>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 mb-6">
        {[
          { label: '总字段数', value: stats.total, color: 'text-gray-900', bg: 'bg-white' },
          { label: '✅ 已接通', value: stats.connected, color: 'text-green-700', bg: 'bg-green-50' },
          { label: '🟡 部分接通', value: stats.partial, color: 'text-yellow-700', bg: 'bg-yellow-50' },
          { label: '🟠 待对接', value: stats.pending, color: 'text-orange-700', bg: 'bg-orange-50' },
          { label: '🔴 完全缺失', value: stats.missing, color: 'text-red-700', bg: 'bg-red-50' },
          { label: '⛔ 尚无来源', value: stats.noSource, color: 'text-red-800', bg: 'bg-red-100' },
          { label: 'P0 流程数', value: stats.p0Flows, color: 'text-red-700', bg: 'bg-red-50' },
        ].map(card => (
          <div key={card.label} className={`${card.bg} rounded-xl p-3 shadow-sm border border-white`}>
            <div className={`text-2xl font-bold ${card.color}`}>{card.value}</div>
            <div className="text-xs text-gray-500 mt-0.5">{card.label}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-4 mb-5 p-3 bg-white rounded-xl border border-gray-100 shadow-sm">
        <div className="flex items-center gap-1.5 text-gray-500">
          <Filter className="w-3.5 h-3.5" />
          <span className="text-xs font-medium">筛选</span>
        </div>
        <SelectFilter
          label="优先级"
          value={filterPriority}
          onChange={setFilterPriority}
          options={[
            { value: 'ALL', label: '全部' },
            { value: 'P0', label: 'P0 — 必须跑通' },
            { value: 'P1', label: 'P1 — 高优先级' },
            { value: 'P2', label: 'P2 — 体验增强' },
          ]}
        />
        <SelectFilter
          label="含来源类型"
          value={filterSource}
          onChange={setFilterSource}
          options={[
            { value: 'ALL', label: '全部' },
            { value: 'insurance_bureau', label: '医保局接口' },
            { value: 'health_commission', label: '卫健委/HIS' },
            { value: 'member_input', label: '参保人录入' },
            { value: 'admin_import', label: '管理端导入' },
            { value: 'internal', label: '系统内部' },
            { value: 'none', label: '⚠ 尚无来源' },
          ]}
        />
        <SelectFilter
          label="含对接状态"
          value={filterStatus}
          onChange={setFilterStatus}
          options={[
            { value: 'ALL', label: '全部' },
            { value: 'connected', label: '✅ 已接通' },
            { value: 'partial', label: '🟡 部分接通' },
            { value: 'pending', label: '🟠 待对接' },
            { value: 'missing', label: '🔴 完全缺失' },
          ]}
        />
        {(filterPriority !== 'ALL' || filterSource !== 'ALL' || filterStatus !== 'ALL') && (
          <button
            onClick={() => { setFilterPriority('ALL'); setFilterSource('ALL'); setFilterStatus('ALL'); }}
            className="text-xs text-blue-600 hover:underline"
          >
            清除筛选
          </button>
        )}
        <span className="ml-auto text-xs text-gray-400">共 {filteredFlows.length} 个流程</span>
      </div>

      {/* Interface Quick Reference Card */}
      <details className="mb-5 bg-blue-50 border border-blue-100 rounded-xl overflow-hidden">
        <summary className="px-4 py-3 cursor-pointer text-sm font-semibold text-blue-800 hover:bg-blue-100 transition-colors list-none flex items-center justify-between">
          <span>📋 医保局接口速查卡（来自：湖南省医疗保障信息平台接口规范 V1.1.26，全国通用）</span>
          <span className="text-xs font-normal text-blue-500">点击展开</span>
        </summary>
        <div className="px-4 pb-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-3">
            {/* 已确认可用接口 */}
            <div>
              <div className="text-xs font-bold text-blue-700 uppercase tracking-wide mb-2">✅ 已确认可用接口（定点医药机构规范）</div>
              <table className="w-full text-xs">
                <thead><tr className="text-blue-600 border-b border-blue-100"><th className="text-left py-1 font-medium w-16">接口号</th><th className="text-left py-1 font-medium">名称</th><th className="text-left py-1 font-medium">我们的用途</th></tr></thead>
                <tbody className="divide-y divide-blue-50">
                  {[
                    ['1101', '人员基本信息获取', '参保资格核验 + 险种类型 + 账户余额'],
                    ['1301', '西药中成药目录下载', '获取甲/乙/丙类药品目录（丙类=自费药）'],
                    ['1309', '门诊慢特病种目录', '慢病病种识别和 Care Gap 规则匹配'],
                    ['5201', '就诊信息查询', '近6月门诊频次（H维度稳定性评分）'],
                    ['5203', '结算信息查询', '近6月住院次数与费用'],
                    ['5205', '慢特病用药记录查询', 'PDC计算 + 自费药识别 + Care Gap触发'],
                    ['5206', '人员累计信息查询', '年度自付OOP累计（P维度压力评分）'],
                    ['5301', '慢特病备案查询', '确认参保人正式备案的慢病病种'],
                    ['7101-7211', '电子处方系列', '处方明细 + 配药天数（PDC计算原材料）'],
                  ].map(([no, name, usage]) => (
                    <tr key={no} className="hover:bg-blue-50/50">
                      <td className="py-1.5 pr-2 font-mono font-bold text-blue-700">{no}</td>
                      <td className="py-1.5 pr-2 text-gray-700">{name}</td>
                      <td className="py-1.5 text-gray-500">{usage}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* 长护险专项接口 + 对接方式 */}
            <div className="space-y-3">
              <div>
                <div className="text-xs font-bold text-orange-700 uppercase tracking-wide mb-2">⚠ 长护险专项接口（需单独索取文档）</div>
                <div className="bg-orange-50 rounded-lg p-3 text-xs text-orange-700 space-y-1">
                  <div>• 长护险参保资格查询（→ ltci_psn_stas）</div>
                  <div>• 长护险等级认定结果查询/推送（→ longterm_eval_lv）</div>
                  <div>• 照护服务记录上传（→ longterm_serv_type + 服务明细）</div>
                  <div>• 长护险月度结算申请（→ fund_pay 到账）</div>
                  <div>• 照护师资质核验（→ nurscare_psn_type）</div>
                  <div className="mt-2 font-medium">以上字典值已在通用规范中定义，接口规范需向医保局长护险管理部门单独申请</div>
                </div>
              </div>
              <div>
                <div className="text-xs font-bold text-gray-600 uppercase tracking-wide mb-2">📡 接入方式（通用）</div>
                <div className="bg-gray-50 rounded-lg p-3 text-xs text-gray-600 space-y-1">
                  <div>• 协议：HTTP POST，JSON报文</div>
                  <div>• 认证：AK/SK + HmacSHA1 签名（请求头 _api_signature）</div>
                  <div>• 报文头：_api_name=接口号，_api_timestamp（13位），_api_version</div>
                  <div>• 状态码：infcode=0 成功，infcode=-1 失败</div>
                  <div>• 地址：以医保局现场提供为准（各省IP不同）</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </details>

      {/* Legend */}
      <div className="flex flex-wrap gap-3 mb-5">
        <span className="text-xs text-gray-400 self-center">来源类型：</span>
        {(Object.entries(SOURCE_CONFIG) as [SourceType, typeof SOURCE_CONFIG[SourceType]][]).map(([key, cfg]) => (
          <span key={key} className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${cfg.bg} ${cfg.color}`}>
            <span className={`w-2 h-2 rounded-full ${cfg.dot}`} />
            {cfg.label}
          </span>
        ))}
      </div>

      {/* Flow Sections */}
      <div className="space-y-4">
        {filteredFlows.map(flow => {
          const isOpen = expandedFlows.has(flow.id);
          const missingCount = flow.fields.filter(f => f.status === 'missing').length;
          const noSourceCount = flow.fields.filter(f => f.sourceType === 'none').length;

          // Group fields by source type for the summary
          const bySource = flow.fields.reduce((acc, f) => {
            (acc[f.sourceType] = acc[f.sourceType] || []).push(f);
            return acc;
          }, {} as Record<SourceType, DataField[]>);

          return (
            <div key={flow.id} className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
              {/* Flow Header */}
              <button
                onClick={() => toggleFlow(flow.id)}
                className="w-full flex items-start gap-3 p-4 hover:bg-gray-50 transition-colors text-left"
              >
                <div className="mt-0.5">
                  {isOpen
                    ? <ChevronDown className="w-4 h-4 text-gray-400" />
                    : <ChevronRight className="w-4 h-4 text-gray-400" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className={`text-xs font-bold px-2 py-0.5 rounded-md ${PRIORITY_COLOR[flow.priority]}`}>
                      {flow.priority}
                    </span>
                    <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-md">{flow.category}</span>
                    <span className="font-semibold text-gray-900 text-sm">{flow.name}</span>
                  </div>
                  <p className="text-xs text-gray-500 leading-relaxed">{flow.impact}</p>
                  {/* Source type pills summary */}
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {(Object.entries(bySource) as [SourceType, DataField[]][]).map(([src, fields]) => {
                      const cfg = SOURCE_CONFIG[src];
                      return (
                        <span key={src} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs ${cfg.bg} ${cfg.color}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
                          {cfg.label} × {fields.length}
                        </span>
                      );
                    })}
                    {missingCount > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-red-100 text-red-700 font-medium">
                        <AlertTriangle className="w-3 h-3" />
                        {missingCount} 个字段完全缺失
                      </span>
                    )}
                    {noSourceCount > 0 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-red-200 text-red-800 font-bold">
                        ⛔ {noSourceCount} 个字段尚无任何来源
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-xs text-gray-400 shrink-0">{flow.fields.length} 字段</div>
              </button>

              {/* Field Table */}
              {isOpen && (
                <div className="border-t border-gray-100 overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="bg-gray-50 text-gray-500 uppercase tracking-wide">
                        <th className="text-left px-4 py-2.5 font-medium w-44">字段名称</th>
                        <th className="text-left px-4 py-2.5 font-medium w-40">技术字段 / API Key</th>
                        <th className="text-left px-4 py-2.5 font-medium w-28">来源类型</th>
                        <th className="text-left px-4 py-2.5 font-medium">具体来源 / 接口说明</th>
                        <th className="text-left px-4 py-2.5 font-medium w-32">对接方</th>
                        <th className="text-left px-4 py-2.5 font-medium w-24">状态</th>
                      </tr>
                    </thead>
                    <tbody>
                      {flow.fields.map((f, idx) => {
                        const srcCfg = SOURCE_CONFIG[f.sourceType];
                        const stCfg = STATUS_CONFIG[f.status];
                        const StatusIcon = stCfg.icon;
                        const isNoSource = f.sourceType === 'none';
                        return (
                          <tr
                            key={idx}
                            className={`border-t border-gray-50 ${isNoSource ? 'bg-red-50/50' : 'hover:bg-gray-50/50'}`}
                          >
                            <td className="px-4 py-2.5">
                              <span className={`font-medium ${isNoSource ? 'text-red-700' : 'text-gray-800'}`}>
                                {f.field}
                              </span>
                            </td>
                            <td className="px-4 py-2.5">
                              {f.technicalKey
                                ? <code className="text-[10px] bg-gray-100 px-1.5 py-0.5 rounded text-gray-600 font-mono">{f.technicalKey}</code>
                                : <span className="text-gray-300">—</span>}
                            </td>
                            <td className="px-4 py-2.5">
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${srcCfg.bg} ${srcCfg.color}`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${srcCfg.dot}`} />
                                {srcCfg.label}
                              </span>
                            </td>
                            <td className="px-4 py-2.5 text-gray-600 leading-relaxed max-w-xs">
                              {f.notes
                                ? <div>
                                    <div className={isNoSource ? 'font-semibold text-red-700' : ''}>{f.sourceDetail}</div>
                                    <div className={`mt-0.5 text-[10px] ${f.notes.startsWith('**') ? 'text-red-600 font-medium' : 'text-gray-400'}`}>
                                      {f.notes.replace(/\*\*/g, '')}
                                    </div>
                                  </div>
                                : f.sourceDetail}
                            </td>
                            <td className="px-4 py-2.5 text-gray-500">
                              {f.counterpart || <span className="text-gray-300">—</span>}
                            </td>
                            <td className="px-4 py-2.5">
                              <span className={`inline-flex items-center gap-1 ${stCfg.color} font-medium`}>
                                <StatusIcon className="w-3.5 h-3.5" />
                                {stCfg.label}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>

                  {/* Source breakdown footer */}
                  <div className="px-4 py-3 bg-gray-50/50 border-t border-gray-100">
                    <div className="text-[10px] text-gray-400 font-medium uppercase tracking-wide mb-1.5">本流程字段来源汇总</div>
                    <div className="grid grid-cols-2 gap-x-6 gap-y-1">
                      {(Object.entries(bySource) as [SourceType, DataField[]][]).map(([src, fields]) => {
                        const cfg = SOURCE_CONFIG[src];
                        return (
                          <div key={src} className={`text-[11px] ${cfg.color}`}>
                            <span className="font-medium">{cfg.label}：</span>
                            {fields.map(f => f.field).join('、')}
                          </div>
                        );
                      })}
                    </div>
                    {noSourceCount > 0 && (
                      <div className="mt-2 p-2 bg-red-100 rounded-lg">
                        <span className="text-xs font-bold text-red-700">⛔ 尚无来源字段（需立即确定解决方案）：</span>
                        <span className="text-xs text-red-600 ml-1">
                          {flow.fields.filter(f => f.sourceType === 'none').map(f => f.field).join('、')}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer note */}
      <div className="mt-8 p-4 bg-blue-50 rounded-xl border border-blue-100 text-xs text-blue-700">
        <strong>使用说明：</strong>
        本清单可直接作为与各方（医保局、HIS 厂商、医疗机构、商保公司）的对接需求清单。
        「对接方」列标注了需要签署数据共享协议的外部机构。
        「⛔ 尚无来源」的字段需在架构评审中首先确定解决方案，否则对应业务流程无法跑通。
      </div>
    </div>
  );
};

export default DataFlowAuditPage;
