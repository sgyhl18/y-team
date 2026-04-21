import React, { useState } from 'react';
import {
  WcWorker, getWcWorker,
  WC_INJURY_LABELS, WC_INJURY_COLORS,
  WC_SEVERITY_LABELS, WC_SEVERITY_COLORS,
  WC_INJURY_PATHS,
  type WcRiskLevel, type WcInjuryType,
} from '../../wc-api';

interface Props { workerKey: string; onBack: () => void; }

const RISK_DOTS: Record<WcRiskLevel, string> = {
  red: '🔴', yellow: '🟡', green: '🟢', blue: '🔵',
};

const TAB_KEYS = ['基本信息', '康复计划', '评估记录', '服务记录'] as const;
type TabKey = (typeof TAB_KEYS)[number];

/* ──────────────────── Shared Header ──────────────────── */

const Header: React.FC<{ worker: WcWorker; onBack: () => void }> = ({ worker, onBack }) => (
  <div className="mb-4">
    <button onClick={onBack} className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-900 transition-colors mb-4">← 返回列表</button>

    <div className="bg-white border-b border-gray-100 px-6 py-5">
      {/* name + badges */}
      <div className="flex items-center gap-3 flex-wrap mb-2">
        <h2 className="text-2xl font-black text-gray-900">{worker.name}</h2>
        <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${WC_INJURY_COLORS[worker.injuryType]}`}>
          {WC_INJURY_LABELS[worker.injuryType]}
        </span>
        <span className="text-xs text-gray-400">{worker.disabilityGrade}</span>
        <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${WC_SEVERITY_COLORS[worker.severity]}`}>
          {WC_SEVERITY_LABELS[worker.severity]}
        </span>
      </div>

      {/* risk tags */}
      {worker.risks.length > 0 && (
        <div className="flex items-center gap-3 mb-2 flex-wrap">
          {worker.risks.map((r, i) => (
            <span key={i} className="text-xs text-gray-500">{RISK_DOTS[r.level]} {r.label}</span>
          ))}
        </div>
      )}

      {/* PENDING banner */}
      {worker.severity === 'PENDING' && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-sm text-amber-800">
          待劳动能力鉴定，当前按出院后康复管理口径执行
        </div>
      )}

      {/* 照护候选 banner */}
      {worker.stage === '长护候选' && (
        <div className="bg-blue-50 border border-blue-200 rounded-xl px-5 py-4 flex items-center justify-between flex-wrap gap-2">
          <span className="text-sm text-blue-800">该职工已满足转入长期照护服务条件，请确认是否提交转介</span>
          <span className="flex gap-2">
            <button className="bg-blue-600 hover:bg-blue-700 text-white text-xs px-3 py-1 rounded">提交转介</button>
            <button className="bg-gray-200 hover:bg-gray-300 text-gray-700 text-xs px-3 py-1 rounded">暂不转介</button>
          </span>
        </div>
      )}
    </div>
  </div>
);

/* ──────────────────── Tab 1: 基本信息 ──────────────────── */

const Card: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 mb-4">
    <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wider mb-4">{title}</h3>
    {children}
  </div>
);

const Field: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="mb-2">
    <p className="text-xs text-gray-400 mb-0.5">{label}</p>
    <p className="text-sm font-medium text-gray-900">{value}</p>
  </div>
);

const TabBasicInfo: React.FC<{ worker: WcWorker }> = ({ worker }) => {
  const path = WC_INJURY_PATHS.find(p => p.injuryType === worker.injuryType);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Card 1 */}
      <Card title="工伤认定信息">
        <Field label="认定日期" value={worker.injuryDate} />
        <Field label="事故类型" value={worker.accidentType} />
        <Field label="用工单位" value={worker.employer} />
        <Field label="认定文号" value={worker.certNo} />
      </Card>

      {/* Card 2 */}
      <Card title="出院小结摘要">
        <Field label="出院诊断" value={worker.dischargeDiagnosis} />
        <Field label="出院日期" value={worker.dischargeDate} />
        <Field label="出院医院" value={worker.dischargeHospital} />
      </Card>

      {/* Card 3 */}
      {path && (
        <Card title="病种路径卡">
          <div className="mb-2">
            <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${WC_INJURY_COLORS[worker.injuryType]}`}>
              {WC_INJURY_LABELS[worker.injuryType]}
            </span>
          </div>
          <p className="text-sm text-gray-600 mb-3">{path.summary}</p>
          <div className="flex flex-wrap gap-2">
            {path.riskPoints.map(rp => (
              <span key={rp} className="text-xs bg-gray-50 border border-gray-100 text-gray-600 px-2 py-0.5 rounded">{rp}</span>
            ))}
          </div>
        </Card>
      )}

      {/* Card 4 */}
      <Card title="伤残等级与分层">
        <Field label="伤残等级" value={worker.disabilityGrade} />
        <div className="mb-2">
          <p className="text-xs text-gray-400 mb-0.5">严重度分层</p>
          <div className="mt-1">
            <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${WC_SEVERITY_COLORS[worker.severity]}`}>
              {WC_SEVERITY_LABELS[worker.severity]}
            </span>
          </div>
        </div>
        <Field label="分层来源" value={worker.severitySource} />
        <Field label="分层日期" value={worker.severityDate} />
        <Field label="下次复评日期" value={worker.nextReviewDate} />
      </Card>
    </div>
  );
};

/* ──────────────────── Tab 2: 康复计划 ──────────────────── */

interface TimelineNode {
  month: number;
  label: string;
  status: 'done' | 'active' | 'pending' | 'overdue';
}

function buildTimeline(worker: WcWorker): TimelineNode[] {
  const isActiveWorker = ['wc_zhang', 'wc_liu', 'wc_zhao'].includes(worker.key);
  const isWang = worker.key === 'wc_wang';

  return [
    { month: 1, label: '建档评估', status: 'done' },
    { month: 2, label: 'WC004 功能评估', status: 'done' },
    { month: 3, label: '阶段复评', status: isActiveWorker ? 'active' : 'pending' },
    { month: 6, label: '阶段复评', status: 'pending' },
    { month: 12, label: '末期评定', status: isWang ? 'overdue' : 'pending' },
  ];
}

const STATUS_ICON: Record<TimelineNode['status'], { icon: string; color: string }> = {
  done:    { icon: '✓', color: 'text-green-600' },
  active:  { icon: '→', color: 'text-blue-600' },
  pending: { icon: '○', color: 'text-gray-400' },
  overdue: { icon: '⚠️', color: 'text-red-500' },
};

const STATUS_LABEL: Record<TimelineNode['status'], string> = {
  done: '已完成', active: '进行中', pending: '待做', overdue: '逾期',
};

const WC_COMMON_SERVICES: { code: string; name: string; required: boolean }[] = [
  { code: 'WC001', name: '工伤康复建档', required: true },
  { code: 'WC002', name: '48h联系建档', required: true },
  { code: 'WC003', name: '康复宣教', required: false },
  { code: 'WC004', name: '功能评定', required: true },
  { code: 'WC005', name: '康复方案制定', required: true },
];

const RESPONSIBLE_MAP: Record<string, { name: string; role: string; phone: string }> = {
  wc_zhang: { name: '李康复师', role: '康复治疗师',   phone: '138-0001-0001' },
  wc_liu:   { name: '张护士',   role: '护士',         phone: '138-0001-0002' },
  wc_chen:  { name: '李康复师', role: '康复治疗师',   phone: '138-0001-0001' },
  wc_wang:  { name: '赵护士',   role: '护士',         phone: '138-0001-0005' },
  wc_zhao:  { name: '王照护师', role: '照护师',       phone: '138-0001-0003' },
};

const TabRehabPlan: React.FC<{ worker: WcWorker }> = ({ worker }) => {
  const timeline = buildTimeline(worker);
  const path = WC_INJURY_PATHS.find(p => p.injuryType === worker.injuryType);
  const startDate = worker.dischargeDate;
  const responsible = RESPONSIBLE_MAP[worker.key];

  return (
    <div>
      {/* 责任康复师 */}
      {responsible && (
        <Card title="责任康复师">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold text-sm">
              {responsible.name.slice(0,1)}
            </div>
            <div>
              <p className="text-sm font-bold text-gray-900">{responsible.name}</p>
              <p className="text-xs text-gray-400">{responsible.role} · {responsible.phone}</p>
            </div>
            <button className="ml-auto px-3 py-1.5 border border-gray-200 text-gray-600 rounded-lg text-xs font-bold hover:bg-gray-50">
              更换负责人
            </button>
          </div>
        </Card>
      )}

      {/* Timeline */}
      <Card title={`12月康复时间线（起始: ${startDate}）`}>
        <div className="flex items-start gap-0 overflow-x-auto pb-2">
          {timeline.map((node, i) => {
            const s = STATUS_ICON[node.status];
            return (
              <div key={i} className="flex flex-col items-center min-w-[100px]">
                <div className="flex items-center w-full">
                  {i > 0 && <div className="flex-1 h-px bg-gray-200" />}
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                    node.status === 'done' ? 'bg-green-100' :
                    node.status === 'active' ? 'bg-blue-100' :
                    node.status === 'overdue' ? 'bg-red-100' :
                    'bg-gray-100'
                  }`}>
                    <span className={s.color}>{s.icon}</span>
                  </div>
                  {i < timeline.length - 1 && <div className="flex-1 h-px bg-gray-200" />}
                </div>
                <span className="text-xs text-gray-400 mt-1">M{node.month}</span>
                <span className="text-xs text-gray-600 mt-0.5 text-center">{node.label}</span>
                <span className={`text-xs mt-0.5 ${s.color}`}>{STATUS_LABEL[node.status]}</span>
              </div>
            );
          })}
        </div>
      </Card>

      {/* 通用底座 */}
      <Card title="通用底座">
        <div className="space-y-2">
          {WC_COMMON_SERVICES.map(svc => (
            <div key={svc.code} className="flex items-center gap-2 text-sm">
              <span className="text-gray-400 font-mono">{svc.code}</span>
              <span className="text-gray-900">{svc.name}</span>
              {svc.required
                ? <span className="text-xs bg-red-50 border border-red-100 text-red-700 font-bold px-1.5 py-0.5 rounded">必经项</span>
                : <span className="text-xs bg-gray-50 border border-gray-100 text-gray-600 px-1.5 py-0.5 rounded">建议配置</span>
              }
            </div>
          ))}
        </div>
      </Card>

      {/* 病种特色服务 */}
      {path && path.specialtyServices.length > 0 && (
        <Card title="病种特色服务">
          <div className="space-y-2">
            {path.specialtyServices.map(code => (
              <div key={code} className="flex items-center gap-2 text-sm">
                <span className="text-gray-400 font-mono">{code}</span>
                <span className="text-gray-900">专项康复-{code}</span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};

/* ──────────────────── Tab 3: 评估记录 ──────────────────── */

interface AssessmentRow {
  code: string;
  name: string;
  dimension: string;
  baseline: string;
  latest: string;
  trend: '↑' | '↓' | '→';
  rawScore: string;
  assessDate: string;
  conclusion: string;
}

function getAssessmentRows(workerKey: string): AssessmentRow[] {
  switch (workerKey) {
    case 'wc_zhang':
      return [
        { code: 'WCAT01', name: 'Berg平衡量表', dimension: '平衡功能', baseline: '中', latest: '中', trend: '→', rawScore: '42分', assessDate: '2024-04-10', conclusion: '平衡功能中度受限，需持续训练' },
        { code: 'WCAT09', name: '改良Ashworth痉挛量表', dimension: '痉挛程度', baseline: '重', latest: '中', trend: '↑', rawScore: '2级', assessDate: '2024-04-10', conclusion: '痉挛程度有所改善，从重度转为中度' },
        { code: 'WCAT17', name: '压疮/皮肤风险评估', dimension: '皮肤状态', baseline: '高风险', latest: '高风险', trend: '→', rawScore: '16分', assessDate: '2024-04-10', conclusion: '压疮风险仍为高，需加强翻身护理' },
      ];
    case 'wc_liu':
      return [
        { code: 'WCAT01', name: 'Berg平衡量表', dimension: '平衡功能', baseline: '轻', latest: '正常', trend: '↑', rawScore: '52分', assessDate: '2024-07-15', conclusion: '平衡功能已恢复至正常水平' },
        { code: 'WCAT16', name: '握力测定', dimension: '手功能', baseline: '中', latest: '轻', trend: '↑', rawScore: '28kg', assessDate: '2024-07-15', conclusion: '握力改善，从中度障碍转为轻度' },
      ];
    default:
      return [
        { code: 'WCAT01', name: 'Berg平衡量表', dimension: '平衡功能', baseline: '中', latest: '中', trend: '→', rawScore: '40分', assessDate: '2024-05-01', conclusion: '平衡功能中度受限' },
        { code: 'WCAT04', name: 'Barthel指数（日常生活活动评定）', dimension: '日常生活', baseline: '中', latest: '轻', trend: '↑', rawScore: '72分', assessDate: '2024-05-01', conclusion: '日常生活能力有所改善' },
      ];
  }
}

const TREND_COLOR: Record<string, string> = { '↑': 'text-green-600 font-bold', '↓': 'text-red-500 font-bold', '→': 'text-gray-400' };

const TabAssessment: React.FC<{ worker: WcWorker }> = ({ worker }) => {
  const rows = getAssessmentRows(worker.key);
  const [expanded, setExpanded] = useState<number | null>(null);

  const nextAssess = worker.nextReviewDate.match(/^\d{4}/)
    ? (() => {
        const d = new Date(worker.nextReviewDate);
        d.setMonth(d.getMonth() + 3);
        return d.toISOString().slice(0, 10);
      })()
    : '待确定';

  const daysRemaining = nextAssess !== '待确定'
    ? Math.max(0, Math.round((new Date(nextAssess).getTime() - Date.now()) / 86400000))
    : null;

  return (
    <div>
      <Card title="下次阶段复评">
        <div className="flex items-center gap-4">
          <span className="text-sm font-medium text-gray-900">{nextAssess}</span>
          {daysRemaining !== null && (
            <span className="text-xs bg-gray-50 border border-gray-100 text-gray-600 px-2 py-0.5 rounded">
              剩余 {daysRemaining} 天
            </span>
          )}
        </div>
      </Card>

      <Card title="评估工具记录">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-gray-500 border-b border-gray-100">
                <th className="text-left py-2 pr-2">编码</th>
                <th className="text-left py-2 pr-2">量表</th>
                <th className="text-left py-2 pr-2">维度</th>
                <th className="text-left py-2 pr-2">基线</th>
                <th className="text-left py-2 pr-2">最新</th>
                <th className="text-left py-2">趋势</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <React.Fragment key={i}>
                  <tr
                    className="border-b border-gray-50 cursor-pointer hover:bg-gray-50"
                    onClick={() => setExpanded(expanded === i ? null : i)}
                  >
                    <td className="py-2 pr-2 text-gray-400 font-mono">{row.code}</td>
                    <td className="py-2 pr-2 text-gray-900">{row.name}</td>
                    <td className="py-2 pr-2 text-gray-600">{row.dimension}</td>
                    <td className="py-2 pr-2 text-gray-600">{row.baseline}</td>
                    <td className="py-2 pr-2 text-gray-900">{row.latest}</td>
                    <td className={`py-2 ${TREND_COLOR[row.trend]}`}>{row.trend}</td>
                  </tr>
                  {expanded === i && (
                    <tr>
                      <td colSpan={6} className="px-4 py-3 bg-gray-50 text-xs text-gray-500">
                        <div className="space-y-1">
                          <div>原始分值: {row.rawScore}</div>
                          <div>评估日期: {row.assessDate}</div>
                          <div>评估结论: {row.conclusion}</div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

/* ──────────────────── Tab 4: 服务记录 ──────────────────── */

interface ServiceRecord {
  icon: string;
  date: string;
  type: string;
  executor: string;
  summary: string;
  authNo?: string;
  checkInTime?: string;
  checkOutTime?: string;
  duration?: number;
  checkInStatus?: 'normal' | 'late' | 'no_checkin';
  hasPhoto?: boolean;
  serviceStatus?: '正常完成' | '职工拒访' | '异常中止';
}

function getServiceRecords(workerKey: string): ServiceRecord[] {
  switch (workerKey) {
    case 'wc_zhang':
      return [
        { icon: '📞', date: '2024-04-05', type: '黄金90天', executor: '李康复师', summary: '45天节点随访，痉挛控制改善，调整体位方案' },
        { icon: '🚗', date: '2024-03-20', type: '上门康复', executor: '康复治疗师', summary: '上门功能评定，更新康复方案', authNo: 'AUTH-2401',
          checkInTime: '09:32', checkOutTime: '11:05', duration: 93, checkInStatus: 'normal', hasPhoto: true, serviceStatus: '正常完成' },
        { icon: '📞', date: '2024-03-05', type: '黄金90天', executor: '李康复师', summary: '14天节点随访，评估出院后适应情况' },
      ];
    case 'wc_liu':
      return [
        { icon: '📞', date: '2024-07-15', type: '常态随访', executor: '张护士', summary: '2月随访，手功能恢复良好，握力持续改善' },
        { icon: '🚗', date: '2024-07-30', type: '上门康复', executor: '李康复师', summary: '手功能专项训练指导', authNo: 'AUTH-2402',
          checkInTime: '14:10', checkOutTime: '15:15', duration: 65, checkInStatus: 'late', hasPhoto: true, serviceStatus: '正常完成' },
      ];
    case 'wc_wang':
      return [
        { icon: '📞', date: '2024-10-15', type: '阶段复评', executor: '赵护士', summary: '12月末评随访，关节活动度达标' },
        { icon: '📞', date: '2024-08-01', type: '常态随访', executor: '赵护士', summary: '6月随访，骨折愈合良好' },
      ];
    case 'wc_zhao':
      return [
        { icon: '📞', date: '2024-06-01', type: '常态随访', executor: '王照护师', summary: '植物状态维护，生命体征平稳' },
        { icon: '📞', date: '2024-03-01', type: '常态随访', executor: '王照护师', summary: '季度随访，无明显变化' },
      ];
    default:
      return [
        { icon: '📞', date: '2024-10-01', type: '常态随访', executor: '张护士', summary: '常规随访记录' },
      ];
  }
}

const TabServiceRecords: React.FC<{ worker: WcWorker }> = ({ worker }) => {
  const records = getServiceRecords(worker.key);

  return (
    <Card title="服务记录">
      <div className="space-y-3">
        {records.map((rec, i) => (
          <div key={i} className="bg-white rounded-xl border border-gray-100 p-4">
            <div className="flex items-center gap-2 mb-1">
              <span>{rec.icon}</span>
              <span className="text-xs text-gray-400">{rec.date}</span>
              <span className="text-xs bg-gray-50 border border-gray-100 text-gray-600 px-1.5 py-0.5 rounded">{rec.type}</span>
              {rec.authNo && (
                <span className="text-xs bg-blue-50 border border-blue-100 text-blue-700 px-1.5 py-0.5 rounded">{rec.authNo}</span>
              )}
            </div>
            <div className="text-xs text-gray-400 mb-1">执行人: {rec.executor}</div>
            <div className="text-sm font-medium text-gray-900">{rec.summary}</div>
            {rec.checkInStatus && (
              <div className="mt-2 pt-2 border-t border-gray-50 flex items-center gap-3 flex-wrap">
                <span className={`flex items-center gap-1 text-xs font-bold ${rec.checkInStatus === 'normal' ? 'text-green-600' : rec.checkInStatus === 'late' ? 'text-amber-600' : 'text-red-600'}`}>
                  📍 {rec.checkInStatus === 'normal' ? '准时签到' : rec.checkInStatus === 'late' ? '迟到签到' : '未签到'}
                </span>
                {rec.checkInTime && (
                  <span className="text-xs text-gray-400">{rec.checkInTime} – {rec.checkOutTime}（{rec.duration}分钟）</span>
                )}
                <span className={`text-xs ${rec.hasPhoto ? 'text-blue-600' : 'text-gray-400'}`}>
                  {rec.hasPhoto ? '📷 有服务照片' : '无照片'}
                </span>
                {rec.serviceStatus && rec.serviceStatus !== '正常完成' && (
                  <span className="text-xs font-bold text-red-600">{rec.serviceStatus}</span>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </Card>
  );
};

/* ──────────────────── Main Component ──────────────────── */

const WcWorkerDetailPage: React.FC<Props> = ({ workerKey, onBack }) => {
  const [activeTab, setActiveTab] = useState<TabKey>('基本信息');
  const worker = getWcWorker(workerKey);

  if (!worker) {
    return (
      <div className="p-6 space-y-6">
        <button onClick={onBack} className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-900 transition-colors mb-4">← 返回列表</button>
        <div className="text-gray-400 text-sm">档案不存在</div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <Header worker={worker} onBack={onBack} />

      {/* Tabs */}
      <div className="flex gap-0 border-b border-gray-100 bg-white px-6">
        {TAB_KEYS.map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-5 py-3.5 text-sm font-medium transition-colors ${
              activeTab === tab
                ? 'border-b-2 border-blue-600 text-blue-600 font-bold'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === '基本信息' && <TabBasicInfo worker={worker} />}
      {activeTab === '康复计划' && <TabRehabPlan worker={worker} />}
      {activeTab === '评估记录' && <TabAssessment worker={worker} />}
      {activeTab === '服务记录' && <TabServiceRecords worker={worker} />}
    </div>
  );
};

export default WcWorkerDetailPage;
