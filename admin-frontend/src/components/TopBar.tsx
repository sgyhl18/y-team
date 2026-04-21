import React from 'react';
import { PageId } from './Sidebar';
import { Building2 } from 'lucide-react';

interface TopBarProps {
  page: PageId;
}

const PAGE_META: Record<PageId, { title: string; desc: string }> = {
  dashboard:        { title: '服务概览',  desc: '查看服务动作统计、完成率与趋势分析' },
  services:         { title: '服务清单',  desc: '管理待审核服务记录，执行医保支付核验' },
  doctors:          { title: '医生团队',  desc: '查看医生绩效指标与任务完成情况' },
  patients:         { title: '患者档案',  desc: '签约患者健康数据与保障评分概览' },
  rules:            { title: '服务规则',  desc: '配置各场景下推荐给参保人的服务卡片，支持社会证明与评分管理' },
  'med-contracts':  { title: '签约台账',  desc: '家庭医生签约记录管理，跟踪签约状态与有效签约率' },
  'med-chronic':    { title: '慢病名册',  desc: '高血压 / 糖尿病患者清单，血压血糖控制情况一览' },
  'med-workorders': { title: '医疗工单',  desc: '派单与履约管理，跟踪随访、转诊、教育等各类工单进度' },
  'med-caregap':    { title: 'Care Gap 看板', desc: '逾期预警与差距闭环管理，按 Gap 类型查看完成情况' },
  'med-monitoring': { title: '履约监控',  desc: '今日履约看板，实时跟踪团队服务完成进度' },
  'med-kpi':        { title: 'KPI 绩效',  desc: '团队与个人 KPI 统计，包含签约率、随访覆盖率、控制率等核心指标' },
  'med-rules':      { title: '医疗规则配置', desc: '管理 Care Gap 规则、KPI 口径与 SOP 配置' },
  'global-workspace':      { title: '跨项目工作台',     desc: '全局视角：各项目运营快照与预警汇总' },
  'project-mgmt':          { title: '项目管理中心',     desc: '创建/复制项目，管理项目成员与权限' },
  'overview':              { title: '项目概览',         desc: '综合驾驶舱：医保/卫健/保司多视角数据总览' },
  'member-list':           { title: '参保人列表',       desc: '所有参保人基础信息、风险等级与服务状态' },
  'member-profile':        { title: '健康档案详情',     desc: '参保人全维度连续性健康档案' },
  'member-family':         { title: '家庭单元管理',     desc: '家庭成员关联关系与联合保障分析' },
  'hgi-index':             { title: 'HGI 指数管理',    desc: 'H/G/I 三维度指数计算、趋势与干预建议' },
  'ltc-applications':      { title: '申请单管理',       desc: '长护保险申请受理、评估分派与状态跟踪' },
  'ltc-assessment':        { title: '评估管理',         desc: '失能评估任务分派、评估表单与审核复核' },
  'ltc-workorders':        { title: '服务工单',         desc: '长护服务工单派单、履约记录与质控' },
  'ltc-caregivers':        { title: '照护师管理',       desc: '照护师档案、认证等级、绩效与排班' },
  'ltc-compliance':        { title: '履约核验',         desc: 'GPS打卡、服务照片、签收确认核验' },
  'ltc-settlement':        { title: '结算与支付',       desc: '长护服务费用结算批次、审核与发放' },
  'ins-assessment':        { title: '参保人保障评估',   desc: '保障缺口分析与个性化保障建议' },
  'ins-products':          { title: '产品匹配推荐',     desc: '商业健康险产品库与智能匹配推荐' },
  'fin-budget':            { title: '预算管理',         desc: '门诊统筹/人头费/长护基金预算分配与执行监控' },
  'fin-costs':             { title: '费用台账',         desc: '各类医疗与照护费用明细记录与异常预警' },
  'fin-settlement':        { title: '结算批次',         desc: '服务结算批次管理与审核' },
  'fin-performance':       { title: '绩效发放',         desc: 'KPI联动绩效核算、申诉处理与发放记录' },
  'report-ops':            { title: '运营报表',         desc: '服务量、覆盖率、完成率等运营核心指标报表' },
  'report-quality':        { title: '质控报表',         desc: '质控抽检、规则命中、整改追踪报表' },
  'report-reconciliation': { title: '对账报表',         desc: '医保对账、保司对账与差异核查' },
  'rule-hgi':              { title: 'HGI 评分体系',    desc: 'H/G/I三维权重配置与评分规则管理' },
  'rule-population':       { title: '人群标签库',       desc: '标签定义、适用条件与覆盖人群统计' },
  'rule-tasks':            { title: '健康任务库',       desc: '任务定义、积分规则与完成率分析' },
  'rule-recommendations':  { title: '服务推荐规则',     desc: '场景化服务推荐规则配置与 A/B 测试' },
  'rule-medical':          { title: '医疗规则配置',     desc: 'Care Gap 规则、KPI 口径与 SOP 模板管理' },
  'rule-project':          { title: '项目参数配置',     desc: '城市/机构/网格划分、服务边界与阈值参数' },
  'platform-insurance':    { title: '保险产品库',       desc: '全平台保险产品基础信息维护' },
  'platform-service':      { title: '服务产品库',       desc: '全平台服务产品定义、定价与上下架管理' },
  'platform-hardware':     { title: '硬件设备管理',     desc: '智能设备型号、绑定状态与固件版本管理' },
  'platform-cities':       { title: '多城市配置',       desc: '城市/区县配置、项目模板与参数继承管理' },
  'platform-roles':        { title: '角色与权限',       desc: '全平台角色定义、权限矩阵与用户分配' },
  'gov-dashboard':         { title: '综合治理驾驶舱',   desc: '杨浦区健康保障档案系统综合治理驾驶舱，10KPI一眼掌握全局' },
};

const TopBar: React.FC<TopBarProps> = ({ page }) => {
  const meta = PAGE_META[page];
  const now = new Date();
  const dateStr = now.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });

  return (
    <div className="h-16 bg-white border-b border-gray-100 px-6 flex items-center justify-between shrink-0">
      <div>
        <h1 className="text-base font-black text-gray-900">{meta.title}</h1>
        <p className="text-[11px] text-gray-400">{meta.desc}</p>
      </div>
      <div className="flex items-center gap-3 text-xs text-gray-400">
        <div className="flex items-center gap-1.5">
          <Building2 className="w-3.5 h-3.5" />
          <span className="font-medium">杨浦区卫健医保监管中心</span>
        </div>
        <span className="text-gray-200">|</span>
        <span>{dateStr}</span>
      </div>
    </div>
  );
};

export default TopBar;
