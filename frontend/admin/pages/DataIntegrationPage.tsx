import React, { useState } from 'react';
import {
  Database, CheckCircle2, Clock, AlertTriangle, XCircle, Code2,
  ChevronDown, ChevronRight, Filter, ExternalLink
} from 'lucide-react';

// ─── Types ─────────────────────────────────────────────────────────────────

type Status = 'connected' | 'manual' | 'pending' | 'missing' | 'hardcoded';
type Priority = 'P0' | 'P1' | 'P2';

interface Item {
  name: string;
  purpose: string;
  method: string;
  status: Status;
  priority: Priority;
  responsible: string;
  note?: string;
}

interface Category {
  id: string;
  label: string;
  emoji: string;
  color: string;
  bgColor: string;
  items: Item[];
}

// ─── Data ───────────────────────────────────────────────────────────────────

const CATEGORIES: Category[] = [
  {
    id: 'insurance-bureau',
    label: '医保局数据接口',
    emoji: '🏛️',
    color: 'text-blue-700',
    bgColor: 'bg-blue-50 border-blue-200',
    items: [
      {
        name: '参保人基础信息',
        purpose: '参保人端档案建立、险种类型显示、门诊报销资格判断',
        method: '接口1101（人员基本信息获取，实时）',
        status: 'manual',
        priority: 'P0',
        responsible: '医保局 IT 部门',
        note: '当前为5条手动录入演示数据（li_main 等）；接口1101 输出含 psn_no、insutype（险种类型）、psn_type（人员类别）、acct_balc（个人账户余额）等；需以定点医疗机构身份接入医保局平台',
      },
      {
        name: '年度医保费用结算数据',
        purpose: 'H分-疾病负担维度、P分-自付费用测算、就医记录展示',
        method: '接口5203（结算信息查询）+ 接口5206（人员累计信息查询，实时）',
        status: 'manual',
        priority: 'P0',
        responsible: '医保局 IT 部门',
        note: '接口5206 按 psn_no+年月 返回各累计类别汇总值；接口5203 按 mdtrt_id 返回单次结算的五方费用拆解（medfee_sumamt / fund_pay_sumamt / acct_pay / cash_payamt / psn_pay）',
      },
      {
        name: '门诊就诊记录',
        purpose: 'H分-疾病负担维度、就医档案页面（就诊日期、医院、科室、诊断、费用）',
        method: '接口5201（就诊信息查询，med_type=门诊，实时）',
        status: 'pending',
        priority: 'P0',
        responsible: '医保局 IT 部门',
        note: '以 psn_no+时间段+med_type 查询；输出含 mdtrt_id、ipt_otp_no（门诊号）、begntime/endtime（就诊时间）、fixmedins_name（医院）、med_type；HIS 已通过接口4301（门急诊诊疗记录，定时/每天）上传至医保局，本系统直接查询即可',
      },
      {
        name: '住院记录',
        purpose: 'H分-疾病严重程度维度、就医记录档案（住院次数、诊断、手术、费用）',
        method: '接口5201（就诊信息查询，med_type=住院）+ 接口5203（结算信息查询，实时）',
        status: 'pending',
        priority: 'P0',
        responsible: '医保局 IT 部门',
        note: '接口5201 返回住院起止日期、入院科室、出院主诊断代码（dscg_maindiag_code/name）、住院天数（ipt_days）；接口5203 返回住院结算费用分项；HIS 通过接口4401（住院病案首页，定时/每天）上传',
      },
      {
        name: '慢病诊断记录（ICD-10）',
        purpose: 'H分五维计算核心数据，慢病标签、随访任务分配',
        method: '接口5202（诊断信息查询，实时）',
        status: 'pending',
        priority: 'P0',
        responsible: '医保局 IT 部门',
        note: '以 mdtrt_id+psn_no 查询该次就诊所有诊断；输出含 diag_code（ICD-10）、diag_name、diag_type（主/副诊断）、maindiag_flag、dise_dor_name（诊断医生）、diag_time；目前管理端手动录入仍作为过渡方案',
      },
      {
        name: '处方用药数据',
        purpose: 'H分-用药依从性维度（占H分25%权重）、医生端用药清单（P13）',
        method: '接口5205（人员慢特病用药记录查询，实时）',
        status: 'pending',
        priority: 'P0',
        responsible: '医保局 IT 部门',
        note: '以 psn_no+时间段查询；输出含处方/医嘱号（rx_drord_no）、药品名称、用量、费用；注意：接口5205 仅覆盖门诊慢特病用药，普通门诊及住院用药需另行评估是否有补充接口',
      },
      {
        name: '门慢特专项就诊费用',
        purpose: '门慢特费用单独统计、绩效测算中门慢特报销追踪',
        method: '接口5203（结算信息查询）+ 接口5204（费用明细查询，实时）',
        status: 'pending',
        priority: 'P1',
        responsible: '医保局 IT 部门',
        note: '接口5203 中 med_type 字段可区分"门诊慢特病"结算类型；接口5204 提供该次就诊的费用明细拆分（诊疗/药品/耗材分类）；与接口5201 联用可完整追踪门慢特就诊-结算-费用全链路',
      },
      {
        name: '门慢特资格名单',
        purpose: '工单审核参考（门慢特申请工单）、参保人端权益展示',
        method: '接口5301（人员慢特病备案查询，实时）',
        status: 'pending',
        priority: 'P0',
        responsible: '医保局 IT 部门',
        note: '以 psn_no 查询该人员当前有效的慢特病备案；输出含 opsp_dise_code（门慢门特病种目录代码）、opsp_dise_name、begndate/enddate（备案有效期）；目前工单审核无此核验，接入后可在工单审核环节自动校验资格',
      },
      {
        name: '长护险评级结果',
        purpose: '长护服务等级（L1–L6）判断、照护师上门服务派单、服务时长配额',
        method: 'API对接 / 半年度批量同步（长护险管理处单独接口）',
        status: 'manual',
        priority: 'P0',
        responsible: '医保局长护险管理处',
        note: '长护险评级不在本接口规范（V1.1.26）覆盖范围内，需与长护险管理处另行协商数据共享方式；现为演示数据，评级变更时需手动更新',
      },
      {
        name: '人头费预付年度参数',
        purpose: '预付测算台账（基础人头费≥85元/人/年、报销比例等）',
        method: '管理端手动配置',
        status: 'connected',
        priority: 'P0',
        responsible: '运营团队',
        note: '已上线参数配置页面，运营人员根据医保局年度文件手动更新，无需接口',
      },
      {
        name: '参保资格实时核验',
        purpose: '工单审核时验证参保人资格、预约挂号资格校验',
        method: '接口2001（人员待遇享受检查，实时）',
        status: 'pending',
        priority: 'P1',
        responsible: '医保局 IT 部门',
        note: '接口2001 以就诊凭证+险种类型查询，返回 trt_enjymnt_flag（待遇享受标志）和不享受原因；上线后可在工单审核和预约挂号环节自动调用',
      },
      {
        name: '个人医保账户余额',
        purpose: '参保人端费用分析、P分-保障余额评估',
        method: '接口1101（人员基本信息获取，acct_balc字段）',
        status: 'pending',
        priority: 'P1',
        responsible: '医保局 IT 部门',
        note: '接口1101 返回值中含 acct_balc（个人账户余额），虚账户地区必填；与参保人基础信息共享同一接口，可合并调用；演示中使用年度账单估算值',
      },
    ],
  },
  {
    id: 'his',
    label: '医院 HIS / LIS 系统',
    emoji: '🏥',
    color: 'text-green-700',
    bgColor: 'bg-green-50 border-green-200',
    items: [
      {
        name: '慢病诊断记录（管理端过渡）',
        purpose: 'H分五维计算核心数据，慢病标签、随访任务分配',
        method: '管理端手动录入（已上线，待迁移至接口5202）',
        status: 'connected',
        priority: 'P0',
        responsible: '运营/医务团队',
        note: '已上线管理端患者详情页，支持增删慢病诊断（ICD-10编码/严重程度/系统分类）；接口5202接入后应以医保局数据为准，管理端录入降级为纠错补录通道',
      },
      {
        name: '检验检查报告',
        purpose: '医生端化验报告页（P18）、体征分析、H分-稳定性维度',
        method: '接口4507/4508（临床检查/检验报告记录查询，定时）或直连 LIS 接口',
        status: 'manual',
        priority: 'P0',
        responsible: '医院 LIS/PACS 部门',
        note: '医保局接口4507（临床检查报告查询）/ 4508（临床检验报告查询）可从医保局侧获取已上传的检查检验结果；若需完整原始报告图像仍需直连医院 PACS/LIS；医生端已有化验报告查看页面，数据需同步接入',
      },
    ],
  },
  {
    id: 'internal',
    label: '家医服务体系内部数据',
    emoji: '👨‍⚕️',
    color: 'text-purple-700',
    bgColor: 'bg-purple-50 border-purple-200',
    items: [
      {
        name: '家庭医生团队信息',
        purpose: '医生端工作台展示、参保人端家医信息页、P22团队面板、医患消息',
        method: '管理端录入（已上线）',
        status: 'connected',
        priority: 'P0',
        responsible: '运营团队',
        note: '本次已新增家医团队管理页面，支持增删改查医生档案（姓名/职称/科室/擅长/服务区域）',
      },
      {
        name: '签约居民名单与医患绑定关系',
        purpose: '随访任务分配（doctor_key）、医生端患者队列、家庭医生签约展示',
        method: '管理端导入 / 签约系统接口',
        status: 'hardcoded',
        priority: 'P0',
        responsible: '运营团队',
        note: '当前通过 followup_tasks.doctor_key 隐式关联，缺独立签约关系表；真实场景需医患签约管理功能',
      },
      {
        name: '照护师团队信息',
        purpose: '照护师端登录身份识别、长护派单、服务记录归档',
        method: '管理端录入（待开发）',
        status: 'hardcoded',
        priority: 'P0',
        responsible: '运营团队',
        note: '当前固定1位演示照护师（cg_main），照护师档案管理页面待开发，结构与家医团队类似',
      },
      {
        name: '随访问卷模板库',
        purpose: '医生端发起随访（P19）、参保人端答题页、问卷答案回收分析',
        method: '代码内置（待迁移到管理端配置）',
        status: 'hardcoded',
        priority: 'P1',
        responsible: '运营/产品团队',
        note: '当前5个模板固定写死在代码中（高血压/糖尿病/冠心病/ADL/FRAX）；需迁移到管理端问卷模板库',
      },
      {
        name: '服务日历/医生可用时段',
        purpose: '预约挂号时段选择、上门服务日历规划',
        method: '管理端配置 / 排班系统接口',
        status: 'missing',
        priority: 'P1',
        responsible: '运营团队',
        note: '当前预约挂号无时段管理，患者可随意填写时间；需开发排班/可用时段管理',
      },
      {
        name: '签约合同记录',
        purpose: '家医签约有效期、签约包服务内容查询',
        method: '签约系统接口 / 管理端导入',
        status: 'missing',
        priority: 'P2',
        responsible: '运营团队',
        note: '目前无签约合同管理，参保人无法查看自己签约的家医服务包内容',
      },
    ],
  },
  {
    id: 'iot',
    label: '设备/IoT 数据',
    emoji: '📱',
    color: 'text-orange-700',
    bgColor: 'bg-orange-50 border-orange-200',
    items: [
      {
        name: '智能血压计数据',
        purpose: '血压趋势监测（参保人端）、H分-稳定性维度（血压达标率）',
        method: '参保人端手动录入（已上线）',
        status: 'manual',
        priority: 'P1',
        responsible: '参保人 / 设备厂商 SDK',
        note: '已支持手动录入；蓝牙/API对接可提升数据质量和采集频率',
      },
      {
        name: '血糖仪数据',
        purpose: '血糖趋势监测、H分-稳定性维度（血糖达标率）',
        method: '参保人端手动录入（已上线）',
        status: 'manual',
        priority: 'P1',
        responsible: '参保人 / 设备厂商 SDK',
        note: '同上',
      },
      {
        name: '体重秤/BMI',
        purpose: '体重管理、健康体检数据补充',
        method: '参保人端手动录入（已上线）',
        status: 'manual',
        priority: 'P2',
        responsible: '参保人',
        note: '',
      },
      {
        name: '手机步数数据',
        purpose: 'H分-主动参与度维度（运动达标）',
        method: '参保人端手动录入（已上线）',
        status: 'manual',
        priority: 'P1',
        responsible: '参保人 / 微信/支付宝健康数据 SDK',
        note: '接入微信运动/健康宝可实现自动同步',
      },
      {
        name: 'InBody 体成分仪',
        purpose: '精准身体成分评估（体脂率、肌肉量、内脏脂肪）',
        method: 'InBody API / 数据导出',
        status: 'pending',
        priority: 'P2',
        responsible: '设备厂商',
        note: '需在社区服务站部署 InBody 设备，已在参保人端预留入口',
      },
    ],
  },
  {
    id: 'product',
    label: '商保产品与规则配置',
    emoji: '🛡️',
    color: 'text-teal-700',
    bgColor: 'bg-teal-50 border-teal-200',
    items: [
      {
        name: '商保产品库（保障条款/保费/理赔规则）',
        purpose: '参保人端保障分析（P分）、商保推荐引擎',
        method: '管理端配置（已上线）',
        status: 'connected',
        priority: 'P0',
        responsible: '产品/运营团队',
        note: '已上线保险产品库管理，含保障责任条款、健康任务绑定、FAQ；当前4款演示产品',
      },
      {
        name: '保险触达规则配置',
        purpose: '事件触发推荐（如工单通过后推荐对应险种）',
        method: '管理端配置（已上线）',
        status: 'connected',
        priority: 'P1',
        responsible: '产品/运营团队',
        note: '触达规则配置已上线，但推送实际触发机制（消息通道）尚未对接',
      },
      {
        name: '人群标签规则库',
        purpose: '患者分层（L0–L5 + 特殊渠道），驱动个性化健康任务分配',
        method: '管理端配置（已上线）',
        status: 'connected',
        priority: 'P1',
        responsible: '产品/临床团队',
        note: '标签规则已支持ICD组合、化验阈值、就诊模式等多维度逻辑',
      },
      {
        name: '健康管理任务库',
        purpose: '参保人端健康任务展示，按层级（L0–L5）分配干预任务',
        method: '管理端配置（已上线）',
        status: 'connected',
        priority: 'P1',
        responsible: '临床/运营团队',
        note: '任务库已上线，支持按层级、服务等级（S1/S2/S3）分类管理',
      },
    ],
  },
  {
    id: 'account',
    label: '系统账号体系（待改造项）',
    emoji: '🔑',
    color: 'text-red-700',
    bgColor: 'bg-red-50 border-red-200',
    items: [
      {
        name: '参保人账号系统',
        purpose: '参保人端登录认证、家庭成员切换',
        method: '数据库 users 表 + 认证服务',
        status: 'hardcoded',
        priority: 'P0',
        responsible: '研发团队',
        note: '当前1个演示账号（13800138000/demo123）硬编码在 AuthService.java；上线前必须改造为数据库用户体系',
      },
      {
        name: '医护人员账号系统',
        purpose: '家庭医生/照护师登录认证、角色权限管理',
        method: '数据库 users 表 + 角色管理',
        status: 'hardcoded',
        priority: 'P0',
        responsible: '研发团队',
        note: '当前医生/照护师各1个硬编码演示账号；doctorKey() 方法永远返回 "doc_main"，多医生场景无法区分',
      },
      {
        name: '管理员账号与权限',
        purpose: '管理端登录、操作日志记录',
        method: '数据库 users 表 + RBAC 权限',
        status: 'hardcoded',
        priority: 'P0',
        responsible: '研发团队',
        note: '当前1个管理员账号硬编码；缺操作日志记录；多角色权限控制待实现',
      },
      {
        name: '家庭成员关联体系',
        purpose: '参保人端家庭成员切换（5位演示成员）',
        method: 'family_members 数据库表',
        status: 'hardcoded',
        priority: 'P1',
        responsible: '研发团队',
        note: '当前5位家庭成员数据固定写死；需改造为数据库关联，支持真实家庭成员绑定管理',
      },
      {
        name: '消息推送通道（短信/微信）',
        purpose: '随访任务提醒、工单审结通知、指标异常预警',
        method: '短信服务商接口 / 微信服务号接口',
        status: 'pending',
        priority: 'P1',
        responsible: '研发团队 + 运营团队',
        note: '管理端消息推送页面已支持模板配置和规则设置，但实际通道（短信API/企微）尚未对接',
      },
    ],
  },
];

// ─── Status Config ──────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<Status, { label: string; color: string; bgColor: string; icon: React.FC<any> }> = {
  connected: { label: '已接入', color: 'text-green-700', bgColor: 'bg-green-100', icon: CheckCircle2 },
  manual:    { label: '手动维护', color: 'text-blue-700', bgColor: 'bg-blue-100', icon: Database },
  pending:   { label: '接口待对接', color: 'text-amber-700', bgColor: 'bg-amber-100', icon: Clock },
  missing:   { label: '功能缺失', color: 'text-red-700', bgColor: 'bg-red-100', icon: XCircle },
  hardcoded: { label: '硬编码演示', color: 'text-purple-700', bgColor: 'bg-purple-100', icon: Code2 },
};

const PRIORITY_COLOR: Record<Priority, string> = {
  P0: 'bg-red-500 text-white',
  P1: 'bg-amber-500 text-white',
  P2: 'bg-gray-300 text-gray-700',
};

// ─── Component ──────────────────────────────────────────────────────────────

const DataIntegrationPage: React.FC = () => {
  const [expanded, setExpanded] = useState<Set<string>>(new Set(CATEGORIES.map(c => c.id)));
  const [filterStatus, setFilterStatus] = useState<Status | 'all'>('all');

  const toggle = (id: string) =>
    setExpanded(prev => { const s = new Set(prev); s.has(id) ? s.delete(id) : s.add(id); return s; });

  const allItems = CATEGORIES.flatMap(c => c.items);
  const counts: Record<Status, number> = {
    connected: allItems.filter(i => i.status === 'connected').length,
    manual:    allItems.filter(i => i.status === 'manual').length,
    pending:   allItems.filter(i => i.status === 'pending').length,
    missing:   allItems.filter(i => i.status === 'missing').length,
    hardcoded: allItems.filter(i => i.status === 'hardcoded').length,
  };

  const p0 = allItems.filter(i => i.priority === 'P0' && i.status !== 'connected').length;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl font-black text-gray-900">数据接口台账</h2>
        <p className="text-sm text-gray-400 mt-0.5">
          梳理所有服务流所需的数据字段——外部接口对接状态、内部数据导入情况及硬编码改造计划
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-5 gap-3">
        {(Object.keys(STATUS_CONFIG) as Status[]).map(s => {
          const cfg = STATUS_CONFIG[s];
          const Icon = cfg.icon;
          return (
            <button
              key={s}
              onClick={() => setFilterStatus(filterStatus === s ? 'all' : s)}
              className={`rounded-xl p-4 border-2 text-left transition-all ${
                filterStatus === s ? 'border-current shadow-md' : 'border-transparent'
              } ${cfg.bgColor}`}
            >
              <div className="flex items-center gap-2 mb-1">
                <Icon className={`w-4 h-4 ${cfg.color}`} />
                <span className={`text-2xl font-black ${cfg.color}`}>{counts[s]}</span>
              </div>
              <p className={`text-xs font-bold ${cfg.color}`}>{cfg.label}</p>
            </button>
          );
        })}
      </div>

      {p0 > 0 && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl px-4 py-3">
          <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
          <p className="text-sm text-red-700">
            <span className="font-black">{p0} 个 P0 项</span>
            目前未完全接入（接口待对接/硬编码/功能缺失），影响核心功能准确性，建议优先处理。
          </p>
        </div>
      )}

      {filterStatus !== 'all' && (
        <div className="flex items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-gray-400" />
          <span className="text-sm text-gray-500">当前筛选：</span>
          <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${STATUS_CONFIG[filterStatus].bgColor} ${STATUS_CONFIG[filterStatus].color}`}>
            {STATUS_CONFIG[filterStatus].label}
          </span>
          <button onClick={() => setFilterStatus('all')} className="text-xs text-gray-400 hover:text-gray-600 underline">清除筛选</button>
        </div>
      )}

      {/* Categories */}
      <div className="space-y-4">
        {CATEGORIES.map(cat => {
          const visibleItems = filterStatus === 'all'
            ? cat.items
            : cat.items.filter(i => i.status === filterStatus);
          if (visibleItems.length === 0) return null;

          const isOpen = expanded.has(cat.id);
          return (
            <div key={cat.id} className={`rounded-xl border-2 overflow-hidden ${cat.bgColor}`}>
              <button
                onClick={() => toggle(cat.id)}
                className="w-full flex items-center justify-between px-5 py-4 text-left"
              >
                <div className="flex items-center gap-3">
                  <span className="text-xl">{cat.emoji}</span>
                  <span className={`font-black text-base ${cat.color}`}>{cat.label}</span>
                  <span className="text-xs font-bold text-gray-400 bg-white px-2 py-0.5 rounded-full border border-gray-200">
                    {visibleItems.length} 项
                  </span>
                  <div className="flex gap-1">
                    {(['P0','P1','P2'] as Priority[]).map(p => {
                      const n = visibleItems.filter(i => i.priority === p).length;
                      return n > 0 ? (
                        <span key={p} className={`text-[10px] font-black px-1.5 py-0.5 rounded ${PRIORITY_COLOR[p]}`}>
                          {p} ×{n}
                        </span>
                      ) : null;
                    })}
                  </div>
                </div>
                {isOpen ? <ChevronDown className="w-4 h-4 text-gray-500" /> : <ChevronRight className="w-4 h-4 text-gray-500" />}
              </button>

              {isOpen && (
                <div className="bg-white border-t border-gray-200">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-gray-50 text-xs font-bold text-gray-500 border-b border-gray-100">
                        <th className="text-left px-5 py-2.5 w-[18%]">数据字段</th>
                        <th className="text-left px-4 py-2.5 w-[25%]">功能用途</th>
                        <th className="text-left px-4 py-2.5 w-[15%]">对接方式</th>
                        <th className="text-left px-4 py-2.5 w-[10%]">状态</th>
                        <th className="text-left px-4 py-2.5 w-[6%]">优先级</th>
                        <th className="text-left px-4 py-2.5 w-[10%]">责任方</th>
                        <th className="text-left px-4 py-2.5">备注</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleItems.map((item, idx) => {
                        const cfg = STATUS_CONFIG[item.status];
                        const Icon = cfg.icon;
                        return (
                          <tr key={idx} className={`border-b border-gray-50 hover:bg-gray-50 ${idx % 2 === 0 ? '' : 'bg-gray-50/30'}`}>
                            <td className="px-5 py-3">
                              <span className="font-bold text-gray-900">{item.name}</span>
                            </td>
                            <td className="px-4 py-3 text-gray-600 text-xs leading-relaxed">{item.purpose}</td>
                            <td className="px-4 py-3 text-gray-500 text-xs">{item.method}</td>
                            <td className="px-4 py-3">
                              <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-1 rounded-full ${cfg.bgColor} ${cfg.color}`}>
                                <Icon className="w-3 h-3" />{cfg.label}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <span className={`text-[11px] font-black px-2 py-1 rounded-full ${PRIORITY_COLOR[item.priority]}`}>
                                {item.priority}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-gray-500 text-xs">{item.responsible}</td>
                            <td className="px-4 py-3 text-gray-400 text-xs leading-relaxed">{item.note}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div className="bg-gray-50 rounded-xl border border-gray-100 p-4">
        <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">图例说明</p>
        <div className="grid grid-cols-5 gap-3">
          {(Object.keys(STATUS_CONFIG) as Status[]).map(s => {
            const cfg = STATUS_CONFIG[s];
            const Icon = cfg.icon;
            return (
              <div key={s} className="flex items-center gap-2">
                <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-1 rounded-full ${cfg.bgColor} ${cfg.color}`}>
                  <Icon className="w-3 h-3" />{cfg.label}
                </span>
              </div>
            );
          })}
        </div>
        <div className="flex items-center gap-4 mt-3">
          {(['P0','P1','P2'] as Priority[]).map(p => (
            <div key={p} className="flex items-center gap-1.5">
              <span className={`text-[11px] font-black px-2 py-0.5 rounded-full ${PRIORITY_COLOR[p]}`}>{p}</span>
              <span className="text-xs text-gray-500">
                {p === 'P0' ? '核心必须，影响准确性' : p === 'P1' ? '重要，影响完整体验' : '可延后，锦上添花'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default DataIntegrationPage;
