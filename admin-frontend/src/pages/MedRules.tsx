import React, { useState, useCallback, useRef } from 'react';
import {
  Settings, Plus, FileText, CheckCircle, XCircle, AlertTriangle,
  X, Eye, Copy, RotateCcw, Send, Shield, Info, Clock,
  Activity, Zap, Download, ChevronDown, Edit2, Search,
} from 'lucide-react';

// ─── Types ───────────────────────────────────────────────────────────────────

type RuleCategory = 'CARE_GAP' | 'KPI' | 'SOP';
type RuleStatus = 'DRAFT' | 'ACTIVE' | 'INACTIVE';
type Frequency = 'monthly' | 'quarterly' | 'semi-annual' | 'annual';
type ScheduleBasis = 'last_closed' | 'contract_start';
type DueAction = 'none' | 'reminder' | 'workorder';
type OverdueAction = 'workorder' | 'escalate';
type DispatchStrategy = 'family_doctor' | 'team_nurse' | 'round_robin';

interface CloseCondition {
  id: string;
  source: 'form_field' | 'lab_item';
  fieldName: string;
  requireInPeriod: boolean;
}

interface MedRule {
  id: number;
  name: string;
  code: string;
  category: RuleCategory;
  status: RuleStatus;
  version: string;
  publishedAt: string | null;
  publishedBy: string | null;
  disease: 'HTN' | 'DM' | 'ALL';
  remark: string;
  effectiveFrom: string;
  effectiveTo: string;
  updatedAt: string;
  // Tab2: eligibility
  contractActiveRequired: boolean;
  applicableDiseases: ('HTN' | 'DM')[];
  ageMin: string;
  ageMax: string;
  riskLevels: string[];
  excludeDeceased: boolean;
  excludeRelocated: boolean;
  excludeRefused: boolean;
  excludeLostFollowup: boolean;
  excludeSuspended: boolean;
  // Tab3: schedule
  frequency: Frequency;
  specificMonth: string;
  scheduleBasis: ScheduleBasis;
  firstGapDays: string;
  remindDaysBefore: string;
  remindAction: DueAction;
  // Tab4: close condition
  dataSourceOrder: string[];
  closeConditions: CloseCondition[];
  requireAttachment: boolean;
  requireDoctorSign: boolean;
  requireTraceable: boolean;
  // Tab5: auto action
  dueAction: DueAction;
  dueWorkorderType: string;
  dueSlaResponseHours: string;
  dueSlaCompleteDays: string;
  overdueDelayDays: string;
  overdueAction: OverdueAction;
  overdueAutoUrgent: boolean;
  dispatchStrategy: DispatchStrategy;
  mergeWorkorders: boolean;
}

interface RuleVersion {
  ver: string;
  publishedAt: string;
  publishedBy: string;
  summary: string;
  status: RuleStatus;
}

interface ToastItem { id: number; msg: string; type: 'success' | 'warn' }

// ─── Constants ───────────────────────────────────────────────────────────────

const CATEGORY_MAP: Record<RuleCategory, { label: string; color: string; bg: string; dot: string }> = {
  CARE_GAP: { label: 'Care Gap', color: 'text-red-600',    bg: 'bg-red-50 border-red-200',       dot: 'bg-red-400'    },
  KPI:      { label: 'KPI 口径', color: 'text-blue-600',   bg: 'bg-blue-50 border-blue-200',     dot: 'bg-blue-400'   },
  SOP:      { label: '工单 SOP', color: 'text-purple-600', bg: 'bg-purple-50 border-purple-200', dot: 'bg-purple-400' },
};

const STATUS_CFG: Record<RuleStatus, { label: string; cls: string }> = {
  DRAFT:    { label: '草稿',   cls: 'bg-amber-100 text-amber-700 border-amber-200'   },
  ACTIVE:   { label: '生效中', cls: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
  INACTIVE: { label: '已停用', cls: 'bg-gray-100 text-gray-500 border-gray-200'      },
};

const FREQ_LABELS: Record<Frequency, string> = {
  monthly: '每月', quarterly: '每季度', 'semi-annual': '每半年', annual: '每年',
};

const DISEASE_LABELS: Record<'HTN' | 'DM' | 'ALL', string> = {
  HTN: 'HTN签约', DM: 'DM签约', ALL: '全部签约',
};

// ─── Mock Data ───────────────────────────────────────────────────────────────

const mkCond = (id: string, source: 'form_field' | 'lab_item', fieldName: string): CloseCondition => ({
  id, source, fieldName, requireInPeriod: true,
});

const BASE_RULE: Omit<MedRule, 'id' | 'name' | 'code' | 'status' | 'version' | 'publishedAt' | 'publishedBy' | 'disease' | 'updatedAt'> = {
  remark: '',
  effectiveFrom: '',
  effectiveTo: '',
  contractActiveRequired: true,
  applicableDiseases: ['HTN'],
  ageMin: '',
  ageMax: '',
  riskLevels: [],
  excludeDeceased: true,
  excludeRelocated: true,
  excludeRefused: true,
  excludeLostFollowup: false,
  excludeSuspended: false,
  frequency: 'quarterly',
  specificMonth: '',
  scheduleBasis: 'last_closed',
  firstGapDays: '30',
  remindDaysBefore: '7',
  remindAction: 'reminder',
  dataSourceOrder: ['LIS接口导入', '人工上传报告', '随访表单字段'],
  closeConditions: [],
  requireAttachment: false,
  requireDoctorSign: false,
  requireTraceable: true,
  dueAction: 'reminder',
  dueWorkorderType: 'CAREGAP',
  dueSlaResponseHours: '24',
  dueSlaCompleteDays: '7',
  overdueDelayDays: '0',
  overdueAction: 'workorder',
  overdueAutoUrgent: true,
  dispatchStrategy: 'family_doctor',
  mergeWorkorders: true,
};

const MOCK_RULES: MedRule[] = [
  {
    ...BASE_RULE,
    id: 1, name: 'HTN血压随访（季度）', code: 'HTN_BP_FOLLOWUP_Q',
    category: 'CARE_GAP', status: 'ACTIVE', version: 'v1.3',
    disease: 'HTN', updatedAt: '2026-02-10',
    publishedAt: '2026-02-10', publishedBy: '张管理员',
    applicableDiseases: ['HTN'],
    frequency: 'quarterly',
    closeConditions: [mkCond('c1', 'form_field', 'BP收缩压'), mkCond('c2', 'form_field', '随访记录完成')],
  },
  {
    ...BASE_RULE,
    id: 2, name: 'DM糖化血红蛋白检测（季度）', code: 'DM_HBA1C_Q',
    category: 'CARE_GAP', status: 'ACTIVE', version: 'v1.2',
    disease: 'DM', updatedAt: '2026-01-20',
    publishedAt: '2026-01-20', publishedBy: '李管理员',
    applicableDiseases: ['DM'],
    frequency: 'quarterly',
    closeConditions: [mkCond('c3', 'lab_item', 'HbA1c结果值')],
  },
  {
    ...BASE_RULE,
    id: 3, name: 'HTN眼底筛查（年度）', code: 'HTN_FUNDUS_A',
    category: 'CARE_GAP', status: 'ACTIVE', version: 'v1.1',
    disease: 'HTN', updatedAt: '2026-01-05',
    publishedAt: '2026-01-05', publishedBy: '张管理员',
    applicableDiseases: ['HTN'],
    frequency: 'annual',
    requireAttachment: true,
    closeConditions: [mkCond('c4', 'lab_item', '眼底检查报告')],
  },
  {
    ...BASE_RULE,
    id: 4, name: 'DM尿微量白蛋白（年度）', code: 'DM_MAU_A',
    category: 'CARE_GAP', status: 'ACTIVE', version: 'v1.0',
    disease: 'DM', updatedAt: '2026-01-05',
    publishedAt: '2026-01-05', publishedBy: '李管理员',
    applicableDiseases: ['DM'],
    frequency: 'annual',
    closeConditions: [mkCond('c5', 'lab_item', '尿微量白蛋白/肌酐比')],
  },
  {
    ...BASE_RULE,
    id: 5, name: 'DM血脂检测（半年）', code: 'DM_LIPID_S',
    category: 'CARE_GAP', status: 'ACTIVE', version: 'v1.0',
    disease: 'DM', updatedAt: '2025-12-01',
    publishedAt: '2025-12-01', publishedBy: '李管理员',
    applicableDiseases: ['DM'],
    frequency: 'semi-annual',
    closeConditions: [mkCond('c6', 'lab_item', '总胆固醇'), mkCond('c7', 'lab_item', 'LDL-C')],
  },
  {
    ...BASE_RULE,
    id: 6, name: 'HTN血钾检测（年度）', code: 'HTN_K_A',
    category: 'CARE_GAP', status: 'DRAFT', version: 'v2.0',
    disease: 'HTN', updatedAt: '2026-02-28',
    publishedAt: null, publishedBy: null,
    applicableDiseases: ['HTN'],
    frequency: 'annual',
    remark: '修订：新增对ACEI/ARB用药人群强制要求',
    closeConditions: [mkCond('c8', 'lab_item', '血钾浓度')],
  },
  {
    ...BASE_RULE,
    id: 7, name: 'HTN尿微量白蛋白（年度）', code: 'HTN_MAU_A',
    category: 'CARE_GAP', status: 'INACTIVE', version: 'v1.0',
    disease: 'HTN', updatedAt: '2025-06-01',
    publishedAt: '2025-06-01', publishedBy: '张管理员',
    applicableDiseases: ['HTN'],
    frequency: 'annual',
    closeConditions: [mkCond('c9', 'lab_item', '尿微量白蛋白')],
  },
  {
    ...BASE_RULE,
    id: 8, name: 'DM视网膜筛查（年度）', code: 'DM_RETINA_A',
    category: 'CARE_GAP', status: 'DRAFT', version: 'v1.0',
    disease: 'DM', updatedAt: '2026-03-01',
    publishedAt: null, publishedBy: null,
    applicableDiseases: ['DM'],
    frequency: 'annual',
    requireAttachment: true,
    closeConditions: [mkCond('c10', 'lab_item', '眼底照相报告')],
  },
];

const MOCK_KPI_RULES: MedRule[] = [
  {
    ...BASE_RULE,
    id: 11, name: '有效签约口径B', code: 'KPI_EFFECTIVE_CONTRACT_B',
    category: 'KPI', status: 'ACTIVE', version: 'v2.1',
    disease: 'ALL', updatedAt: '2026-01-10',
    publishedAt: '2026-01-10', publishedBy: '张管理员',
    applicableDiseases: ['HTN', 'DM'],
    closeConditions: [],
  },
  {
    ...BASE_RULE,
    id: 12, name: '慢病随访覆盖率口径', code: 'KPI_FOLLOWUP_COVERAGE',
    category: 'KPI', status: 'ACTIVE', version: 'v1.0',
    disease: 'ALL', updatedAt: '2025-12-15',
    publishedAt: '2025-12-15', publishedBy: '李管理员',
    applicableDiseases: ['HTN', 'DM'],
    closeConditions: [],
  },
];

const MOCK_SOP_RULES: MedRule[] = [
  {
    ...BASE_RULE,
    id: 21, name: '高血压随访SOP', code: 'SOP_HTN_FOLLOWUP',
    category: 'SOP', status: 'ACTIVE', version: 'v1.2',
    disease: 'HTN', updatedAt: '2026-01-20',
    publishedAt: '2026-01-20', publishedBy: '张管理员',
    applicableDiseases: ['HTN'],
    closeConditions: [],
  },
  {
    ...BASE_RULE,
    id: 22, name: '糖尿病档案建立SOP', code: 'SOP_DM_ARCHIVE',
    category: 'SOP', status: 'DRAFT', version: 'v1.0',
    disease: 'DM', updatedAt: '2026-02-15',
    publishedAt: null, publishedBy: null,
    applicableDiseases: ['DM'],
    closeConditions: [],
  },
];

const ALL_MOCK_RULES = [...MOCK_RULES, ...MOCK_KPI_RULES, ...MOCK_SOP_RULES];

const MOCK_VERSIONS_MAP: Record<number, RuleVersion[]> = {
  1: [
    { ver: 'v1.0', publishedAt: '2025-07-01', publishedBy: '张管理员', summary: '初始发布', status: 'INACTIVE' },
    { ver: 'v1.1', publishedAt: '2025-10-15', publishedBy: '张管理员', summary: '调整逾期阈值 14→21天', status: 'INACTIVE' },
    { ver: 'v1.2', publishedAt: '2026-01-05', publishedBy: '李管理员', summary: '新增排除失访人群条件', status: 'INACTIVE' },
    { ver: 'v1.3', publishedAt: '2026-02-10', publishedBy: '张管理员', summary: '新增BP收缩压字段校验', status: 'ACTIVE' },
  ],
  2: [
    { ver: 'v1.0', publishedAt: '2025-07-01', publishedBy: '李管理员', summary: '初始发布', status: 'INACTIVE' },
    { ver: 'v1.2', publishedAt: '2026-01-20', publishedBy: '李管理员', summary: '修改关闭条件为LIS接口优先', status: 'ACTIVE' },
  ],
};

function getVersions(id: number): RuleVersion[] {
  return MOCK_VERSIONS_MAP[id] ?? [
    { ver: 'v1.0', publishedAt: '2025-12-01', publishedBy: '系统', summary: '初始发布', status: 'ACTIVE' },
  ];
}

function makeDefaultRule(): MedRule {
  return {
    ...BASE_RULE,
    id: Date.now(),
    name: '',
    code: '',
    category: 'CARE_GAP',
    status: 'DRAFT',
    version: 'v1.0',
    publishedAt: null,
    publishedBy: null,
    disease: 'HTN',
    updatedAt: new Date().toISOString().slice(0, 10),
    closeConditions: [],
  };
}

// ─── Toast ────────────────────────────────────────────────────────────────────

let _toastId = 0;

const Toast: React.FC<{ items: ToastItem[]; onDone: (id: number) => void }> = ({ items, onDone }) => (
  <div className="fixed bottom-6 right-6 z-[400] flex flex-col gap-2 pointer-events-none">
    {items.map(t => (
      <div
        key={t.id}
        className={`flex items-center gap-2 px-4 py-3 rounded-2xl shadow-lg text-sm font-bold pointer-events-auto cursor-pointer
          ${t.type === 'success' ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-white'}`}
        onClick={() => onDone(t.id)}
      >
        {t.type === 'success'
          ? <CheckCircle className="w-4 h-4 shrink-0" />
          : <AlertTriangle className="w-4 h-4 shrink-0" />}
        {t.msg}
      </div>
    ))}
  </div>
);

// ─── ConfirmDialog ────────────────────────────────────────────────────────────

const ConfirmDialog: React.FC<{ msg: string; onOk: () => void; onCancel: () => void }> = ({ msg, onOk, onCancel }) => (
  <div className="fixed inset-0 z-[350] flex items-center justify-center bg-black/40 px-6">
    <div className="bg-white rounded-2xl shadow-2xl p-6 max-w-sm w-full">
      <div className="flex items-start gap-3 mb-4">
        <AlertTriangle className="w-5 h-5 text-amber-500 mt-0.5 shrink-0" />
        <p className="text-sm text-gray-700 leading-relaxed">{msg}</p>
      </div>
      <div className="flex gap-3 justify-end">
        <button onClick={onCancel} className="px-4 py-2 text-sm font-bold text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200">取消</button>
        <button onClick={onOk}     className="px-4 py-2 text-sm font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700">确认</button>
      </div>
    </div>
  </div>
);

// ─── StatusBadge ─────────────────────────────────────────────────────────────

const StatusBadge: React.FC<{ status: RuleStatus; size?: 'sm' | 'xs' }> = ({ status, size = 'xs' }) => {
  const c = STATUS_CFG[status];
  return (
    <span className={`inline-flex items-center font-bold border rounded-md
      ${size === 'xs' ? 'text-[10px] px-1.5 py-0.5' : 'text-xs px-2 py-1'} ${c.cls}`}>
      {c.label}
    </span>
  );
};

// ─── ValidateModal ────────────────────────────────────────────────────────────

const ValidateModal: React.FC<{ rules: MedRule[]; onClose: () => void }> = ({ rules, onClose }) => {
  const active = rules.filter(r => r.status === 'ACTIVE').length;
  const draft  = rules.filter(r => r.status === 'DRAFT').length;
  const noCondition = rules.filter(r => r.closeConditions.length === 0 && r.status !== 'INACTIVE');
  const checks = [
    { ok: true,              msg: `共 ${rules.length} 条规则加载完成` },
    { ok: active > 0,        msg: `生效中规则：${active} 条` },
    { ok: noCondition.length === 0, msg: noCondition.length === 0 ? '所有规则已配置关闭条件' : `${noCondition.length} 条规则未配置关闭条件` },
    { ok: draft === 0,       msg: draft === 0 ? '无未发布草稿' : `${draft} 条草稿待发布` },
    { ok: true,              msg: '规则编码无重复' },
  ];
  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/40 px-6">
      <div className="bg-white rounded-2xl shadow-2xl p-6 max-w-md w-full">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-black text-gray-900 flex items-center gap-2">
            <Shield className="w-5 h-5 text-blue-600" /> 规则校验报告
          </h3>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-gray-100">
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>
        <div className="space-y-2 mb-4">
          {checks.map((c, i) => (
            <div key={i} className={`flex items-center gap-3 p-3 rounded-xl ${c.ok ? 'bg-emerald-50' : 'bg-amber-50'}`}>
              {c.ok
                ? <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                : <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />}
              <span className={`text-sm font-bold ${c.ok ? 'text-emerald-800' : 'text-amber-800'}`}>{c.msg}</span>
            </div>
          ))}
        </div>
        {noCondition.length > 0 && (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-4">
            <p className="text-xs font-bold text-amber-700 mb-1">未配置关闭条件的规则：</p>
            {noCondition.map(r => (
              <p key={r.id} className="text-xs text-amber-600">{r.name} ({r.code})</p>
            ))}
          </div>
        )}
        <button onClick={onClose} className="w-full py-2.5 text-sm font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700">
          知道了
        </button>
      </div>
    </div>
  );
};

// ─── PublishModal ─────────────────────────────────────────────────────────────

const PublishModal: React.FC<{
  rule: MedRule;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ rule, onConfirm, onCancel }) => {
  const checks = [
    { ok: rule.name.trim() !== '',            msg: '必填字段完整' },
    { ok: rule.frequency !== null,            msg: '频次配置合法' },
    { ok: rule.dataSourceOrder.length > 0,    msg: '数据源优先级已配置' },
    { ok: rule.closeConditions.length > 0,    msg: '关闭条件至少1个' },
  ];
  const allOk = checks.every(c => c.ok);
  const hitCount = rule.applicableDiseases.includes('HTN') && rule.applicableDiseases.includes('DM') ? 287
    : rule.applicableDiseases.includes('HTN') ? 195
    : 134;
  const newGaps = Math.round(hitCount * (rule.frequency === 'quarterly' ? 4 : rule.frequency === 'annual' ? 1 : 2));
  const woPerMonth = Math.round(newGaps / 12);

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/40 px-6">
      <div className="bg-white rounded-2xl shadow-2xl p-6 max-w-md w-full">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-black text-gray-900 flex items-center gap-2">
            <Send className="w-5 h-5 text-blue-600" /> 发布前检查
          </h3>
          <button onClick={onCancel} className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-gray-100">
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>

        <div className="space-y-2 mb-4">
          {checks.map((c, i) => (
            <div key={i} className={`flex items-center gap-3 p-2.5 rounded-xl ${c.ok ? 'bg-emerald-50' : 'bg-red-50'}`}>
              {c.ok
                ? <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                : <XCircle className="w-4 h-4 text-red-500 shrink-0" />}
              <span className={`text-sm font-bold ${c.ok ? 'text-emerald-800' : 'text-red-700'}`}>{c.msg}</span>
            </div>
          ))}
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-4 space-y-2">
          <p className="text-xs font-black text-blue-800 mb-2 flex items-center gap-1.5">
            <Activity className="w-4 h-4" /> 影响范围预估
          </p>
          <div className="flex justify-between text-sm">
            <span className="text-blue-600">适用人群</span>
            <span className="font-bold text-blue-800">预计命中 <strong>{hitCount}</strong> 名签约居民</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-blue-600">新增 Gap 实例</span>
            <span className="font-bold text-blue-800">约 <strong>{newGaps}</strong> 个/年</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-blue-600">触发工单</span>
            <span className="font-bold text-blue-800">约 <strong>{woPerMonth}</strong> 个/月</span>
          </div>
        </div>

        {hitCount > 200 && (
          <div className="flex items-start gap-2 p-3 bg-amber-50 border border-amber-200 rounded-xl mb-4">
            <AlertTriangle className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
            <p className="text-xs text-amber-700">
              此版本发布将立即影响 <strong>{hitCount}</strong> 名居民，是否确认？
            </p>
          </div>
        )}

        <div className="flex gap-3">
          <button onClick={onCancel} className="flex-1 py-2.5 text-sm font-bold text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200">
            取消
          </button>
          <button
            disabled={!allOk}
            onClick={onConfirm}
            className={`flex-1 py-2.5 text-sm font-bold rounded-xl transition-colors
              ${allOk ? 'bg-blue-600 text-white hover:bg-blue-700' : 'bg-gray-100 text-gray-300 cursor-not-allowed'}`}
          >
            确认发布 {rule.version}
          </button>
        </div>
      </div>
    </div>
  );
};

// ─── HistoryModal ─────────────────────────────────────────────────────────────

const HistoryModal: React.FC<{
  rule: MedRule;
  onRollback: (ver: string) => void;
  onClose: () => void;
}> = ({ rule, onRollback, onClose }) => {
  const [confirmVer, setConfirmVer] = useState<string | null>(null);
  const versions = getVersions(rule.id);

  if (confirmVer) {
    return (
      <ConfirmDialog
        msg={`确认将规则回滚至 ${confirmVer}？此操作将覆盖当前生效配置，不可撤销。`}
        onOk={() => { onRollback(confirmVer); setConfirmVer(null); onClose(); }}
        onCancel={() => setConfirmVer(null)}
      />
    );
  }

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/40 px-6">
      <div className="bg-white rounded-2xl shadow-2xl p-6 max-w-md w-full max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between mb-4 shrink-0">
          <h3 className="text-base font-black text-gray-900 flex items-center gap-2">
            <Clock className="w-5 h-5 text-gray-500" /> 历史版本 — {rule.name}
          </h3>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-gray-100">
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 space-y-3 pr-1">
          {[...versions].reverse().map((v, idx) => {
            const isCurrent = idx === 0;
            return (
              <div key={v.ver}
                className={`p-4 rounded-2xl border ${isCurrent ? 'bg-emerald-50 border-emerald-200' : 'bg-gray-50 border-gray-100'}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-sm font-black text-gray-900">{v.ver}</span>
                      <StatusBadge status={v.status} />
                      {isCurrent && <span className="text-[10px] font-bold text-emerald-600 bg-emerald-100 px-1.5 py-0.5 rounded">当前版本</span>}
                    </div>
                    <p className="text-xs text-gray-500">{v.publishedAt} · {v.publishedBy}</p>
                    <p className="text-xs text-gray-600 mt-1">{v.summary}</p>
                  </div>
                  {!isCurrent && (
                    <button
                      onClick={() => setConfirmVer(v.ver)}
                      className="flex items-center gap-1 text-[11px] font-bold text-blue-600 hover:text-blue-800 whitespace-nowrap shrink-0"
                    >
                      <RotateCcw className="w-3 h-3" /> 回滚
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <button onClick={onClose} className="mt-4 w-full py-2.5 text-sm font-bold text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 shrink-0">
          关闭
        </button>
      </div>
    </div>
  );
};

// ─── ImpactModal ──────────────────────────────────────────────────────────────

const ImpactModal: React.FC<{ rule: MedRule; onClose: () => void }> = ({ rule, onClose }) => {
  const [team, setTeam] = useState('和平里家医团队');
  const [calculated, setCalculated] = useState(false);
  const hitCount = team === '和平里家医团队' ? 112 : team === '控江路家医团队' ? 98 : 77;
  const gaps = Math.round(hitCount * 4);
  const woMonth = Math.round(gaps / 12);
  const kpiImpact = '+3.2';

  return (
    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/40 px-6">
      <div className="bg-white rounded-2xl shadow-2xl p-6 max-w-sm w-full">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-black text-gray-900 flex items-center gap-2">
            <Eye className="w-4 h-4 text-blue-600" /> 影响范围预览
          </h3>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-gray-100">
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>

        <p className="text-xs text-gray-500 mb-2">规则：{rule.name}</p>

        <div className="mb-4">
          <label className="block text-xs font-bold text-gray-600 mb-1.5">选择团队</label>
          <select
            value={team}
            onChange={e => { setTeam(e.target.value); setCalculated(false); }}
            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
          >
            <option>和平里家医团队</option>
            <option>控江路家医团队</option>
            <option>大桥街道家医团队</option>
          </select>
        </div>

        <button
          onClick={() => setCalculated(true)}
          className="w-full py-2.5 text-sm font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700 mb-4"
        >
          计算影响范围
        </button>

        {calculated && (
          <div className="space-y-2 bg-blue-50 rounded-xl p-4">
            <div className="flex justify-between text-sm">
              <span className="text-blue-600">命中居民</span>
              <span className="font-black text-blue-800">{hitCount} 名</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-blue-600">新增Gap实例</span>
              <span className="font-black text-blue-800">{gaps} 个/年</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-blue-600">触发工单</span>
              <span className="font-black text-blue-800">{woMonth} 个/月</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-blue-600">对KPI影响</span>
              <span className="font-black text-emerald-700">{kpiImpact}%</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ─── RuleDrawer (edit panel) ──────────────────────────────────────────────────

type DrawerTab = 'basic' | 'eligibility' | 'schedule' | 'close' | 'action';

const DRAWER_TABS: { id: DrawerTab; label: string }[] = [
  { id: 'basic',       label: '基本信息' },
  { id: 'eligibility', label: '适用人群' },
  { id: 'schedule',    label: '频次与日期' },
  { id: 'close',       label: '关闭条件' },
  { id: 'action',      label: '自动触发' },
];

interface DrawerProps {
  rule: MedRule;
  onClose: () => void;
  onSave: (r: MedRule) => void;
  onPublish: (r: MedRule) => void;
  addToast: (msg: string, type?: 'success' | 'warn') => void;
}

const RuleDrawer: React.FC<DrawerProps> = ({ rule, onClose, onSave, onPublish, addToast }) => {
  const [tab, setTab] = useState<DrawerTab>('basic');
  const [form, setForm] = useState<MedRule>({ ...rule });
  const [showJson, setShowJson] = useState(false);
  const [jsonCopied, setJsonCopied] = useState(false);
  const jsonRef = useRef<HTMLPreElement>(null);

  const isReadonly = form.status === 'ACTIVE';

  const setF = <K extends keyof MedRule>(key: K, val: MedRule[K]) =>
    setForm(prev => ({ ...prev, [key]: val }));

  const toggleDisease = (d: 'HTN' | 'DM') =>
    setForm(prev => ({
      ...prev,
      applicableDiseases: prev.applicableDiseases.includes(d)
        ? prev.applicableDiseases.filter(x => x !== d)
        : [...prev.applicableDiseases, d],
    }));

  const addCloseCondition = () => {
    const newCond: CloseCondition = {
      id: `cc_${Date.now()}`,
      source: 'form_field',
      fieldName: '',
      requireInPeriod: true,
    };
    setF('closeConditions', [...form.closeConditions, newCond]);
  };

  const updateCond = (id: string, key: keyof CloseCondition, val: unknown) =>
    setF('closeConditions', form.closeConditions.map(c => c.id === id ? { ...c, [key]: val } : c));

  const removeCond = (id: string) =>
    setF('closeConditions', form.closeConditions.filter(c => c.id !== id));

  const moveDataSource = (from: number, to: number) => {
    const arr = [...form.dataSourceOrder];
    const [item] = arr.splice(from, 1);
    arr.splice(to, 0, item);
    setF('dataSourceOrder', arr);
  };

  const handleSave = () => {
    if (!form.name.trim()) { addToast('规则名称不能为空', 'warn'); setTab('basic'); return; }
    if (!form.code.trim()) { addToast('规则编码不能为空', 'warn'); setTab('basic'); return; }
    onSave({ ...form, updatedAt: new Date().toISOString().slice(0, 10) });
    addToast('规则已保存');
    onClose();
  };

  const handleSaveAsDraft = () => {
    const bumped = { ...form, status: 'DRAFT' as RuleStatus, version: bumpVersion(form.version), publishedAt: null, publishedBy: null };
    onSave(bumped);
    addToast('已另存为新草稿版本');
    onClose();
  };

  const handleReactivate = () => {
    const updated = { ...form, status: 'ACTIVE' as RuleStatus, updatedAt: new Date().toISOString().slice(0, 10) };
    onSave(updated);
    addToast('规则已重新启用');
    onClose();
  };

  const handleCopyJson = () => {
    navigator.clipboard.writeText(JSON.stringify(form, null, 2)).then(() => {
      setJsonCopied(true);
      setTimeout(() => setJsonCopied(false), 1500);
    });
  };

  const jsonStr = JSON.stringify(form, null, 2);

  // ── Tab renderers ──────────────────────────────────────────────────────────

  const renderBasic = () => (
    <div className="space-y-4">
      <div>
        <label className="block text-xs font-bold text-gray-600 mb-1.5">规则名称 <span className="text-red-500">*</span></label>
        <input
          value={form.name}
          readOnly={isReadonly}
          onChange={e => setF('name', e.target.value)}
          placeholder="请输入规则名称"
          className={inputCls(isReadonly)}
        />
      </div>
      <div>
        <label className="block text-xs font-bold text-gray-600 mb-1.5">
          规则编码 <span className="text-red-500">*</span>
          <span className="text-gray-400 font-normal ml-1">格式：XXX_YYY_Z</span>
        </label>
        <input
          value={form.code}
          readOnly={form.status !== 'DRAFT' || rule.code !== ''}
          onChange={e => setF('code', e.target.value)}
          placeholder="例：HTN_BP_FOLLOWUP_Q"
          className={inputCls(form.status !== 'DRAFT' || rule.code !== '')}
        />
        {form.status !== 'DRAFT' && <p className="text-[11px] text-gray-400 mt-1">规则编码发布后不可修改</p>}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-bold text-gray-600 mb-1.5">病种</label>
          <select
            value={form.disease}
            disabled={isReadonly}
            onChange={e => setF('disease', e.target.value as MedRule['disease'])}
            className={selectCls(isReadonly)}
          >
            <option value="HTN">高血压 (HTN)</option>
            <option value="DM">糖尿病 (DM)</option>
            <option value="ALL">全部慢病</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-bold text-gray-600 mb-1.5">规则类型</label>
          <div className={`${inputCls(true)} text-gray-400`}>{CATEGORY_MAP[form.category].label}</div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-bold text-gray-600 mb-1.5">状态</label>
          <div className="flex items-center h-10"><StatusBadge status={form.status} size="sm" /></div>
        </div>
        <div>
          <label className="block text-xs font-bold text-gray-600 mb-1.5">版本</label>
          <div className={`${inputCls(true)} text-gray-700 font-bold`}>{form.version}</div>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-bold text-gray-600 mb-1.5">生效开始日期</label>
          <input type="date" value={form.effectiveFrom} disabled={isReadonly}
            onChange={e => setF('effectiveFrom', e.target.value)}
            className={inputCls(isReadonly)} />
        </div>
        <div>
          <label className="block text-xs font-bold text-gray-600 mb-1.5">生效结束日期</label>
          <input type="date" value={form.effectiveTo} disabled={isReadonly}
            onChange={e => setF('effectiveTo', e.target.value)}
            className={inputCls(isReadonly)} />
        </div>
      </div>
      <div>
        <label className="block text-xs font-bold text-gray-600 mb-1.5">备注</label>
        <textarea
          value={form.remark}
          readOnly={isReadonly}
          onChange={e => setF('remark', e.target.value)}
          rows={3}
          placeholder="可填写本版本变更说明..."
          className={`${inputCls(isReadonly)} resize-none`}
        />
      </div>
    </div>
  );

  const renderEligibility = () => (
    <div className="space-y-5">
      <div>
        <label className="block text-xs font-bold text-gray-600 mb-2">签约状态要求</label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={form.contractActiveRequired}
            disabled={isReadonly}
            onChange={e => setF('contractActiveRequired', e.target.checked)}
            className="w-4 h-4 rounded accent-blue-600"
          />
          <span className="text-sm text-gray-700">必须为 ACTIVE 签约状态</span>
        </label>
      </div>
      <div>
        <label className="block text-xs font-bold text-gray-600 mb-2">适用慢病</label>
        <div className="flex gap-3">
          {(['HTN', 'DM'] as const).map(d => (
            <button
              key={d}
              disabled={isReadonly}
              onClick={() => toggleDisease(d)}
              className={`px-4 py-2 text-xs font-bold rounded-xl border transition-colors
                ${form.applicableDiseases.includes(d)
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'}`}
            >
              {d === 'HTN' ? '高血压 (HTN)' : '糖尿病 (DM)'}
            </button>
          ))}
        </div>
      </div>
      <div>
        <label className="block text-xs font-bold text-gray-600 mb-2">年龄范围（岁，留空不限）</label>
        <div className="flex items-center gap-3">
          <input type="number" min="0" max="120" disabled={isReadonly}
            value={form.ageMin} onChange={e => setF('ageMin', e.target.value)}
            placeholder="最小" className={`${inputCls(isReadonly)} w-24 text-center`} />
          <span className="text-gray-400">—</span>
          <input type="number" min="0" max="120" disabled={isReadonly}
            value={form.ageMax} onChange={e => setF('ageMax', e.target.value)}
            placeholder="最大" className={`${inputCls(isReadonly)} w-24 text-center`} />
        </div>
      </div>
      <div>
        <label className="block text-xs font-bold text-gray-600 mb-2">排除规则</label>
        <div className="space-y-2">
          {[
            { key: 'excludeDeceased',    label: '排除已死亡',  always: true },
            { key: 'excludeRelocated',   label: '排除已迁出',  always: true },
            { key: 'excludeRefused',     label: '排除主动拒访', always: true },
            { key: 'excludeLostFollowup',label: '排除已失访',  always: false },
            { key: 'excludeSuspended',   label: '排除暂停签约', always: false },
          ].map(({ key, label }) => (
            <label key={key} className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form[key as keyof MedRule] as boolean}
                disabled={isReadonly}
                onChange={e => setF(key as keyof MedRule, e.target.checked as never)}
                className="w-4 h-4 rounded accent-blue-600"
              />
              <span className="text-sm text-gray-700">{label}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );

  const renderSchedule = () => (
    <div className="space-y-5">
      <div>
        <label className="block text-xs font-bold text-gray-600 mb-2">检测频次</label>
        <div className="grid grid-cols-4 gap-2">
          {(['monthly', 'quarterly', 'semi-annual', 'annual'] as Frequency[]).map(f => (
            <button key={f} disabled={isReadonly}
              onClick={() => setF('frequency', f)}
              className={`py-2 text-xs font-bold rounded-xl border transition-colors
                ${form.frequency === f ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'}`}>
              {FREQ_LABELS[f]}
            </button>
          ))}
        </div>
      </div>
      {form.frequency === 'monthly' && (
        <div>
          <label className="block text-xs font-bold text-gray-600 mb-2">具体月份（第X月）</label>
          <input type="number" min="1" max="12" disabled={isReadonly}
            value={form.specificMonth} onChange={e => setF('specificMonth', e.target.value)}
            className={`${inputCls(isReadonly)} w-24`} />
        </div>
      )}
      <div>
        <label className="block text-xs font-bold text-gray-600 mb-2">应做日期计算基准</label>
        <div className="space-y-2">
          {[
            { v: 'last_closed', label: '基于"上次关闭日期 + 周期"（续签居民）' },
            { v: 'contract_start', label: '基于"签约生效日期 + 周期"（首次/新签居民）' },
          ].map(({ v, label }) => (
            <label key={v} className="flex items-center gap-2 cursor-pointer">
              <span className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0
                ${form.scheduleBasis === v ? 'border-blue-600 bg-blue-600' : 'border-gray-300'}`}>
                {form.scheduleBasis === v && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
              </span>
              <input type="radio" name="scheduleBasis" value={v} className="hidden" disabled={isReadonly}
                checked={form.scheduleBasis === v} onChange={() => setF('scheduleBasis', v as ScheduleBasis)} />
              <span className="text-sm text-gray-700">{label}</span>
            </label>
          ))}
        </div>
      </div>
      <div>
        <label className="block text-xs font-bold text-gray-600 mb-2">首次 Gap 基准（签约后第 X 天）</label>
        <div className="flex items-center gap-2">
          <input type="number" min="1" disabled={isReadonly}
            value={form.firstGapDays} onChange={e => setF('firstGapDays', e.target.value)}
            className={`${inputCls(isReadonly)} w-24 text-center`} />
          <span className="text-xs text-gray-400">天</span>
        </div>
      </div>
      <div>
        <label className="block text-xs font-bold text-gray-600 mb-2">提前提醒天数</label>
        <div className="flex items-center gap-2">
          <input type="number" min="0" disabled={isReadonly}
            value={form.remindDaysBefore} onChange={e => setF('remindDaysBefore', e.target.value)}
            className={`${inputCls(isReadonly)} w-24 text-center`} />
          <span className="text-xs text-gray-400">天</span>
        </div>
      </div>
      <div>
        <label className="block text-xs font-bold text-gray-600 mb-2">到期前提醒方式</label>
        <div className="space-y-2">
          {[
            { v: 'none', label: '不提醒' },
            { v: 'reminder', label: '仅创建提醒记录' },
            { v: 'workorder', label: '自动生成提醒工单' },
          ].map(({ v, label }) => (
            <label key={v} className="flex items-center gap-2 cursor-pointer">
              <span className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0
                ${form.remindAction === v ? 'border-blue-600 bg-blue-600' : 'border-gray-300'}`}>
                {form.remindAction === v && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
              </span>
              <input type="radio" name="remindAction" value={v} className="hidden" disabled={isReadonly}
                checked={form.remindAction === v} onChange={() => setF('remindAction', v as DueAction)} />
              <span className="text-sm text-gray-700">{label}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );

  const renderClose = () => (
    <div className="space-y-5">
      <div>
        <label className="block text-xs font-bold text-gray-600 mb-2">
          数据源优先级
          <span className="text-gray-400 font-normal ml-1">（点击上移/下移调整）</span>
        </label>
        <div className="space-y-2">
          {form.dataSourceOrder.map((src, idx) => (
            <div key={src} className="flex items-center gap-2 p-3 bg-gray-50 border border-gray-200 rounded-xl">
              <span className="w-5 h-5 flex items-center justify-center text-[11px] font-black text-gray-400 shrink-0">{idx + 1}</span>
              <span className="flex-1 text-sm text-gray-700">{src}</span>
              <div className="flex gap-1">
                <button disabled={idx === 0 || isReadonly}
                  onClick={() => moveDataSource(idx, idx - 1)}
                  className="w-6 h-6 flex items-center justify-center rounded hover:bg-gray-200 disabled:opacity-30">
                  <ChevronDown className="w-3 h-3 rotate-180" />
                </button>
                <button disabled={idx === form.dataSourceOrder.length - 1 || isReadonly}
                  onClick={() => moveDataSource(idx, idx + 1)}
                  className="w-6 h-6 flex items-center justify-center rounded hover:bg-gray-200 disabled:opacity-30">
                  <ChevronDown className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-bold text-gray-600">关闭判定条件（AND关系）</label>
          {!isReadonly && (
            <button onClick={addCloseCondition}
              className="flex items-center gap-1 text-xs font-bold text-blue-600 hover:text-blue-800">
              <Plus className="w-3.5 h-3.5" /> 添加条件
            </button>
          )}
        </div>
        {form.closeConditions.length === 0 && (
          <p className="text-xs text-gray-400 text-center py-4 bg-gray-50 rounded-xl">暂无条件，点击"添加条件"</p>
        )}
        <div className="space-y-3">
          {form.closeConditions.map((cond, i) => (
            <div key={cond.id} className="p-3 bg-blue-50 border border-blue-100 rounded-xl space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-black text-blue-700">条件 {i + 1}</span>
                {!isReadonly && (
                  <button onClick={() => removeCond(cond.id)} className="text-red-400 hover:text-red-600">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 mb-1">字段来源</label>
                  <select value={cond.source} disabled={isReadonly}
                    onChange={e => updateCond(cond.id, 'source', e.target.value)}
                    className={selectCls(isReadonly, 'text-xs')}>
                    <option value="form_field">随访表单字段</option>
                    <option value="lab_item">检验项目</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-gray-500 mb-1">字段名称</label>
                  <input value={cond.fieldName} readOnly={isReadonly}
                    onChange={e => updateCond(cond.id, 'fieldName', e.target.value)}
                    placeholder={cond.source === 'lab_item' ? 'HbA1c结果值' : 'BP收缩压'}
                    className={`${inputCls(isReadonly)} text-xs`} />
                </div>
              </div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={cond.requireInPeriod} disabled={isReadonly}
                  onChange={e => updateCond(cond.id, 'requireInPeriod', e.target.checked)}
                  className="w-3.5 h-3.5 rounded accent-blue-600" />
                <span className="text-xs text-gray-600">采样/记录日期必须在Gap应做周期内</span>
              </label>
            </div>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold text-gray-600 mb-2">证据要求</label>
        <div className="space-y-2">
          {[
            { key: 'requireAttachment', label: '必须有附件（报告/图片）' },
            { key: 'requireDoctorSign', label: '必须有医生数字签名' },
            { key: 'requireTraceable',  label: '记录来源可追溯' },
          ].map(({ key, label }) => (
            <label key={key} className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={form[key as keyof MedRule] as boolean} disabled={isReadonly}
                onChange={e => setF(key as keyof MedRule, e.target.checked as never)}
                className="w-4 h-4 rounded accent-blue-600" />
              <span className="text-sm text-gray-700">{label}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );

  const renderAction = () => (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-black text-gray-700 mb-3 flex items-center gap-1.5">
          <Clock className="w-4 h-4 text-blue-500" /> 到期时触发（due_date 到达）
        </p>
        <div className="pl-3 border-l-2 border-blue-100 space-y-3">
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-2">动作</label>
            <div className="space-y-1.5">
              {[
                { v: 'none', label: '不触发' },
                { v: 'reminder', label: '创建系统提醒' },
                { v: 'workorder', label: '自动生成工单' },
              ].map(({ v, label }) => (
                <label key={v} className="flex items-center gap-2 cursor-pointer">
                  <span className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0
                    ${form.dueAction === v ? 'border-blue-600 bg-blue-600' : 'border-gray-300'}`}>
                    {form.dueAction === v && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                  </span>
                  <input type="radio" name="dueAction" value={v} className="hidden" disabled={isReadonly}
                    checked={form.dueAction === v} onChange={() => setF('dueAction', v as DueAction)} />
                  <span className="text-sm text-gray-700">{label}</span>
                </label>
              ))}
            </div>
          </div>
          {form.dueAction === 'workorder' && (
            <div className="space-y-3 bg-blue-50 rounded-xl p-3">
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1.5">工单类型</label>
                <select value={form.dueWorkorderType} disabled={isReadonly}
                  onChange={e => setF('dueWorkorderType', e.target.value)}
                  className={selectCls(isReadonly)}>
                  <option value="CAREGAP">CAREGAP</option>
                  <option value="FOLLOWUP">FOLLOWUP</option>
                  <option value="EDU">EDU</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1.5">SLA响应（小时）</label>
                  <input type="number" min="1" disabled={isReadonly}
                    value={form.dueSlaResponseHours} onChange={e => setF('dueSlaResponseHours', e.target.value)}
                    className={`${inputCls(isReadonly)} text-center`} />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-600 mb-1.5">SLA完成（天）</label>
                  <input type="number" min="1" disabled={isReadonly}
                    value={form.dueSlaCompleteDays} onChange={e => setF('dueSlaCompleteDays', e.target.value)}
                    className={`${inputCls(isReadonly)} text-center`} />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div>
        <p className="text-xs font-black text-gray-700 mb-3 flex items-center gap-1.5">
          <AlertTriangle className="w-4 h-4 text-amber-500" /> 逾期时触发
        </p>
        <div className="pl-3 border-l-2 border-amber-100 space-y-3">
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1.5">逾期延迟触发天数（0=立即）</label>
            <div className="flex items-center gap-2">
              <input type="number" min="0" disabled={isReadonly}
                value={form.overdueDelayDays} onChange={e => setF('overdueDelayDays', e.target.value)}
                className={`${inputCls(isReadonly)} w-24 text-center`} />
              <span className="text-xs text-gray-400">天</span>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-2">逾期动作</label>
            <div className="space-y-1.5">
              {[
                { v: 'workorder', label: '自动生成工单' },
                { v: 'escalate', label: '升级催办' },
              ].map(({ v, label }) => (
                <label key={v} className="flex items-center gap-2 cursor-pointer">
                  <span className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0
                    ${form.overdueAction === v ? 'border-blue-600 bg-blue-600' : 'border-gray-300'}`}>
                    {form.overdueAction === v && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                  </span>
                  <input type="radio" name="overdueAction" value={v} className="hidden" disabled={isReadonly}
                    checked={form.overdueAction === v} onChange={() => setF('overdueAction', v as OverdueAction)} />
                  <span className="text-sm text-gray-700">{label}</span>
                </label>
              ))}
            </div>
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={form.overdueAutoUrgent} disabled={isReadonly}
              onChange={e => setF('overdueAutoUrgent', e.target.checked)}
              className="w-4 h-4 rounded accent-blue-600" />
            <span className="text-sm text-gray-700">逾期 &gt;30天自动升级为加急</span>
          </label>
        </div>
      </div>

      <div>
        <p className="text-xs font-black text-gray-700 mb-3 flex items-center gap-1.5">
          <Zap className="w-4 h-4 text-purple-500" /> 派单策略
        </p>
        <div className="pl-3 border-l-2 border-purple-100 space-y-3">
          <div>
            <label className="block text-xs font-bold text-gray-600 mb-1.5">派单方式</label>
            <select value={form.dispatchStrategy} disabled={isReadonly}
              onChange={e => setF('dispatchStrategy', e.target.value as DispatchStrategy)}
              className={selectCls(isReadonly)}>
              <option value="family_doctor">优先责任家医</option>
              <option value="team_nurse">优先团队护士</option>
              <option value="round_robin">平均分配</option>
            </select>
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={form.mergeWorkorders} disabled={isReadonly}
              onChange={e => setF('mergeWorkorders', e.target.checked)}
              className="w-4 h-4 rounded accent-blue-600" />
            <span className="text-sm text-gray-700">允许合并同居民的 HTN+DM 工单</span>
          </label>
        </div>
      </div>
    </div>
  );

  const renderTabContent = () => {
    switch (tab) {
      case 'basic':       return renderBasic();
      case 'eligibility': return renderEligibility();
      case 'schedule':    return renderSchedule();
      case 'close':       return renderClose();
      case 'action':      return renderAction();
    }
  };

  const renderFooter = () => {
    if (form.status === 'DRAFT') {
      return (
        <div className="flex gap-2">
          <button onClick={onClose} className="px-3 py-2.5 text-sm font-bold text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 shrink-0">取消</button>
          <button onClick={handleSave} className="px-3 py-2.5 text-sm font-bold text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200 shrink-0">保存草稿</button>
          <button onClick={() => onPublish(form)} className="flex-1 py-2.5 text-sm font-bold text-white bg-blue-600 rounded-xl hover:bg-blue-700 flex items-center justify-center gap-1.5">
            <Send className="w-4 h-4" /> 发布
          </button>
        </div>
      );
    }
    if (form.status === 'ACTIVE') {
      return (
        <div className="flex gap-2">
          <button onClick={onClose} className="px-3 py-2.5 text-sm font-bold text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 shrink-0">取消</button>
          <button onClick={handleSaveAsDraft} className="flex-1 py-2.5 text-sm font-bold text-blue-600 bg-blue-50 border border-blue-200 rounded-xl hover:bg-blue-100">
            另存为草稿（新版本）
          </button>
        </div>
      );
    }
    // INACTIVE
    return (
      <div className="flex gap-2">
        <button onClick={onClose} className="px-3 py-2.5 text-sm font-bold text-gray-600 bg-gray-100 rounded-xl hover:bg-gray-200 shrink-0">取消</button>
        <button onClick={handleReactivate} className="flex-1 py-2.5 text-sm font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl hover:bg-emerald-100">
          启用（恢复 ACTIVE）
        </button>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-start justify-end bg-black/40">
      <div className="w-full max-w-2xl h-full bg-white shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between px-6 py-4 border-b border-gray-100 shrink-0 bg-white">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-black text-gray-900 truncate">
                {rule.id === -1 ? '新建规则' : form.name || '规则配置'}
              </h2>
              <StatusBadge status={form.status} />
              <span className="text-xs font-bold text-gray-400">{form.version}</span>
            </div>
            {rule.id !== -1 && (
              <p className="text-[11px] text-gray-400 mt-0.5">{form.code}</p>
            )}
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-gray-100 shrink-0 ml-3">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Tab bar */}
        <div className="flex border-b border-gray-100 px-2 shrink-0 overflow-x-auto bg-white">
          {DRAWER_TABS.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)}
              className={`px-3 py-3 text-xs font-bold whitespace-nowrap border-b-2 transition-colors
                ${tab === t.id ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-400 hover:text-gray-600'}`}>
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {renderTabContent()}
        </div>

        {/* JSON toggle */}
        <div className="px-6 py-2 border-t border-gray-100 shrink-0">
          <button
            onClick={() => setShowJson(v => !v)}
            className="flex items-center gap-1.5 text-xs font-bold text-gray-400 hover:text-gray-600"
          >
            <Info className="w-3.5 h-3.5" />
            {showJson ? '收起' : '高级模式（JSON）'}
          </button>
          {showJson && (
            <div className="mt-2 rounded-xl overflow-hidden border border-gray-200">
              <div className="flex items-center justify-between px-3 py-2 bg-slate-800">
                <span className="text-[11px] font-bold text-slate-300">规则 JSON（只读）</span>
                <div className="flex gap-2">
                  <button onClick={handleCopyJson}
                    className="flex items-center gap-1 text-[11px] font-bold text-slate-300 hover:text-white">
                    <Copy className="w-3 h-3" /> {jsonCopied ? '已复制' : '复制'}
                  </button>
                </div>
              </div>
              <pre
                ref={jsonRef}
                className="text-[11px] font-mono text-emerald-300 bg-slate-800 p-3 overflow-auto max-h-48 leading-relaxed"
              >
                {jsonStr}
              </pre>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-100 shrink-0">
          {renderFooter()}
        </div>
      </div>
    </div>
  );
};

// ─── RuleRow ──────────────────────────────────────────────────────────────────

interface RowProps {
  rule: MedRule;
  onEdit: (r: MedRule) => void;
  onPublish: (r: MedRule) => void;
  onDeactivate: (r: MedRule) => void;
  onHistory: (r: MedRule) => void;
  onImpact: (r: MedRule) => void;
  onCopy: (r: MedRule) => void;
}

const RuleRow: React.FC<RowProps> = ({ rule, onEdit, onPublish, onDeactivate, onHistory, onImpact, onCopy }) => {
  const cat = CATEGORY_MAP[rule.category];
  const freqLabel = FREQ_LABELS[rule.frequency];
  const diseaseLabel = DISEASE_LABELS[rule.disease];

  return (
    <tr className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
      <td className="py-3 px-4">
        <StatusBadge status={rule.status} />
      </td>
      <td className="py-3 px-4">
        <button
          onClick={() => onEdit(rule)}
          className="text-sm font-black text-gray-900 hover:text-blue-600 text-left"
        >
          {rule.name}
        </button>
      </td>
      <td className="py-3 px-4">
        <code className="text-[11px] font-mono text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded">{rule.code}</code>
      </td>
      <td className="py-3 px-4">
        <span className={`text-[11px] font-bold px-2 py-0.5 rounded-lg border ${cat.bg} ${cat.color}`}>
          {diseaseLabel}
        </span>
      </td>
      <td className="py-3 px-4 text-xs text-gray-600">{freqLabel}</td>
      <td className="py-3 px-4 text-xs text-gray-600">
        {rule.closeConditions.length > 0
          ? rule.closeConditions.map(c => c.fieldName).filter(Boolean).join(' / ') || '已配置'
          : <span className="text-gray-300">未配置</span>}
      </td>
      <td className="py-3 px-4">
        <div className="flex items-center gap-1">
          <span className="text-xs font-bold text-gray-700">{rule.version}</span>
          {rule.publishedAt && (
            <span className="text-[10px] text-gray-400 hidden xl:inline">
              · {rule.publishedAt}
            </span>
          )}
        </div>
      </td>
      <td className="py-3 px-4">
        <div className="flex items-center gap-1">
          <button onClick={() => onEdit(rule)}
            className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-gray-200" title="编辑">
            <Edit2 className="w-3.5 h-3.5 text-gray-400" />
          </button>
          <button onClick={() => onCopy(rule)}
            className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-gray-200" title="复制">
            <Copy className="w-3.5 h-3.5 text-gray-400" />
          </button>
          {rule.status === 'DRAFT' && (
            <button onClick={() => onPublish(rule)}
              className="text-[11px] font-bold px-2 py-1 bg-blue-600 text-white rounded-lg hover:bg-blue-700">
              发布
            </button>
          )}
          {rule.status === 'ACTIVE' && (
            <>
              <button onClick={() => onImpact(rule)}
                className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-gray-200" title="预览影响">
                <Eye className="w-3.5 h-3.5 text-gray-400" />
              </button>
              <button onClick={() => onPublish(rule)}
                className="text-[11px] font-bold px-2 py-1 bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200">
                修订
              </button>
              <button onClick={() => onDeactivate(rule)}
                className="text-[11px] font-bold px-2 py-1 bg-amber-50 text-amber-700 rounded-lg hover:bg-amber-100">
                停用
              </button>
            </>
          )}
          {rule.status === 'INACTIVE' && (
            <>
              <button onClick={() => onHistory(rule)}
                className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-gray-200" title="历史版本">
                <Clock className="w-3.5 h-3.5 text-gray-400" />
              </button>
              <button onClick={() => onPublish(rule)}
                className="text-[11px] font-bold px-2 py-1 bg-emerald-50 text-emerald-700 rounded-lg hover:bg-emerald-100">
                启用
              </button>
            </>
          )}
        </div>
      </td>
    </tr>
  );
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function bumpVersion(v: string): string {
  const match = v.match(/^v(\d+)\.(\d+)$/);
  if (!match) return v + '.1';
  return `v${match[1]}.${Number(match[2]) + 1}`;
}

function inputCls(readOnly: boolean, extra = ''): string {
  return `w-full border rounded-xl px-3 py-2 text-sm focus:outline-none ${extra} ${
    readOnly
      ? 'border-gray-100 bg-gray-50 text-gray-400 cursor-default'
      : 'border-gray-200 focus:ring-2 focus:ring-blue-400'
  }`;
}

function selectCls(readOnly: boolean, extra = ''): string {
  return `w-full border rounded-xl px-3 py-2 text-sm focus:outline-none ${extra} ${
    readOnly
      ? 'border-gray-100 bg-gray-50 text-gray-400 cursor-default'
      : 'border-gray-200 focus:ring-2 focus:ring-blue-400'
  }`;
}

// ─── MedRules (main page) ─────────────────────────────────────────────────────

const MedRules: React.FC = () => {
  const [rules, setRules] = useState<MedRule[]>(ALL_MOCK_RULES);
  const [catTab, setCatTab] = useState<RuleCategory>('CARE_GAP');
  const [search, setSearch] = useState('');
  const [drawerRule, setDrawerRule] = useState<MedRule | null>(null);
  const [publishRule, setPublishRule] = useState<MedRule | null>(null);
  const [historyRule, setHistoryRule] = useState<MedRule | null>(null);
  const [impactRule, setImpactRule] = useState<MedRule | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<MedRule | null>(null);
  const [showValidate, setShowValidate] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const addToast = useCallback((msg: string, type: ToastItem['type'] = 'success') => {
    const id = ++_toastId;
    setToasts(t => [...t, { id, msg, type }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3200);
  }, []);

  const filtered = rules.filter(r => {
    const matchCat    = r.category === catTab;
    const matchSearch = !search || r.name.toLowerCase().includes(search.toLowerCase()) || r.code.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  const countByStatus = (cat: RuleCategory, s: RuleStatus) =>
    rules.filter(r => r.category === cat && r.status === s).length;

  const openNew = () => {
    const blank: MedRule = { ...makeDefaultRule(), category: catTab };
    setDrawerRule({ ...blank, id: -1 });
  };

  const handleSaveRule = (updated: MedRule) => {
    setRules(prev => {
      const idx = prev.findIndex(r => r.id === updated.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = updated;
        return next;
      }
      return [{ ...updated, id: Date.now() }, ...prev];
    });
  };

  const handlePublishRequest = (rule: MedRule) => {
    if (rule.status === 'INACTIVE') {
      // direct reactivate
      setRules(prev => prev.map(r => r.id === rule.id
        ? { ...r, status: 'ACTIVE', publishedAt: new Date().toISOString().slice(0, 10), publishedBy: '当前管理员' }
        : r));
      addToast(`规则「${rule.name}」已重新启用`);
      return;
    }
    if (rule.status === 'ACTIVE') {
      // create new draft
      const draft: MedRule = {
        ...rule,
        id: Date.now(),
        status: 'DRAFT',
        version: bumpVersion(rule.version),
        publishedAt: null,
        publishedBy: null,
        updatedAt: new Date().toISOString().slice(0, 10),
      };
      setRules(prev => [draft, ...prev]);
      addToast(`已创建新草稿版本 ${draft.version}`);
      setDrawerRule(draft);
      return;
    }
    // DRAFT → show publish modal
    setPublishRule(rule);
  };

  const handleConfirmPublish = () => {
    if (!publishRule) return;
    setRules(prev => prev.map(r => r.id === publishRule.id
      ? { ...r, status: 'ACTIVE', publishedAt: new Date().toISOString().slice(0, 10), publishedBy: '当前管理员' }
      : r));
    addToast(`规则「${publishRule.name}」已发布`);
    setPublishRule(null);
    setDrawerRule(null);
  };

  const handleDeactivate = () => {
    if (!deactivateTarget) return;
    setRules(prev => prev.map(r => r.id === deactivateTarget.id
      ? { ...r, status: 'INACTIVE', updatedAt: new Date().toISOString().slice(0, 10) }
      : r));
    addToast(`规则「${deactivateTarget.name}」已停用`, 'warn');
    setDeactivateTarget(null);
  };

  const handleCopy = (rule: MedRule) => {
    const copy: MedRule = {
      ...rule,
      id: Date.now(),
      name: `${rule.name}（副本）`,
      code: `${rule.code}_COPY`,
      status: 'DRAFT',
      version: 'v1.0',
      publishedAt: null,
      publishedBy: null,
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    setRules(prev => [copy, ...prev]);
    addToast(`已复制规则「${rule.name}」`);
  };

  const handleRollback = (ruleId: number, ver: string) => {
    addToast(`已回滚至版本 ${ver}`, 'warn');
    setHistoryRule(null);
  };

  const stats = { active: countByStatus(catTab, 'ACTIVE'), draft: countByStatus(catTab, 'DRAFT'), inactive: countByStatus(catTab, 'INACTIVE') };

  return (
    <div className="space-y-4">
      {/* Modals */}
      {showValidate && <ValidateModal rules={rules} onClose={() => setShowValidate(false)} />}
      {publishRule && (
        <PublishModal rule={publishRule} onConfirm={handleConfirmPublish} onCancel={() => setPublishRule(null)} />
      )}
      {deactivateTarget && (
        <ConfirmDialog
          msg={`停用后该规则将停止触发新的 Care Gap 计划。确认停用「${deactivateTarget.name}」？`}
          onOk={handleDeactivate}
          onCancel={() => setDeactivateTarget(null)}
        />
      )}
      {historyRule && (
        <HistoryModal
          rule={historyRule}
          onRollback={(ver) => handleRollback(historyRule.id, ver)}
          onClose={() => setHistoryRule(null)}
        />
      )}
      {impactRule && <ImpactModal rule={impactRule} onClose={() => setImpactRule(null)} />}
      {drawerRule && (
        <RuleDrawer
          rule={drawerRule}
          onClose={() => setDrawerRule(null)}
          onSave={handleSaveRule}
          onPublish={handlePublishRequest}
          addToast={addToast}
        />
      )}

      <Toast items={toasts} onDone={id => setToasts(t => t.filter(x => x.id !== id))} />

      {/* Page header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg font-black text-gray-900 flex items-center gap-2">
            <Settings className="w-5 h-5 text-slate-500" />
            医疗规则配置中心
          </h1>
          <p className="text-xs text-gray-400 mt-0.5">Care Gap 规则 · KPI 口径 · 工单 SOP</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowValidate(true)}
            className="flex items-center gap-1.5 text-xs font-bold px-3 py-2 bg-white text-gray-700 border border-gray-200 rounded-xl hover:bg-gray-50"
          >
            <Shield className="w-3.5 h-3.5" /> 校验全部规则
          </button>
          <button
            onClick={openNew}
            className="flex items-center gap-1.5 text-xs font-bold px-3 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700"
          >
            <Plus className="w-3.5 h-3.5" /> 新建规则
          </button>
        </div>
      </div>

      {/* Summary stat cards */}
      <div className="grid grid-cols-3 gap-3">
        {(Object.entries(CATEGORY_MAP) as [RuleCategory, typeof CATEGORY_MAP['CARE_GAP']][]).map(([k, v]) => {
          const total = rules.filter(r => r.category === k).length;
          const active = rules.filter(r => r.category === k && r.status === 'ACTIVE').length;
          return (
            <button
              key={k}
              onClick={() => setCatTab(k)}
              className={`text-left p-4 rounded-2xl border transition-all ${catTab === k ? 'bg-slate-800 border-slate-800' : 'bg-white border-gray-100 hover:border-gray-200 shadow-sm'}`}
            >
              <div className="flex items-center gap-2 mb-1">
                <span className={`w-2 h-2 rounded-full ${catTab === k ? 'bg-white' : v.dot}`} />
                <span className={`text-xs font-bold ${catTab === k ? 'text-slate-300' : v.color}`}>{v.label}</span>
              </div>
              <p className={`text-2xl font-black ${catTab === k ? 'text-white' : 'text-gray-900'}`}>{total}</p>
              <p className={`text-[11px] mt-0.5 ${catTab === k ? 'text-slate-400' : 'text-gray-400'}`}>{active} 条生效中</p>
            </button>
          );
        })}
      </div>

      {/* Category tab + status summary */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-300" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="搜索规则名称 / 编码..."
              className="pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-400 w-52"
            />
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs font-bold">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-400" /><span className="text-gray-600">生效中 {stats.active}</span>
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-amber-400" /><span className="text-gray-600">草稿 {stats.draft}</span>
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-gray-300" /><span className="text-gray-600">停用 {stats.inactive}</span>
          </span>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50">
                <th className="text-left text-[11px] font-black text-gray-500 py-3 px-4 w-20">状态</th>
                <th className="text-left text-[11px] font-black text-gray-500 py-3 px-4">规则名称</th>
                <th className="text-left text-[11px] font-black text-gray-500 py-3 px-4 w-36">规则编码</th>
                <th className="text-left text-[11px] font-black text-gray-500 py-3 px-4 w-24">适用人群</th>
                <th className="text-left text-[11px] font-black text-gray-500 py-3 px-4 w-20">频次</th>
                <th className="text-left text-[11px] font-black text-gray-500 py-3 px-4">关闭条件</th>
                <th className="text-left text-[11px] font-black text-gray-500 py-3 px-4 w-24">版本</th>
                <th className="text-left text-[11px] font-black text-gray-500 py-3 px-4 w-44">操作</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <div className="flex flex-col items-center justify-center py-12 text-gray-300 gap-2">
                      <FileText className="w-10 h-10 text-gray-200" />
                      <span className="text-sm">暂无规则{search ? '，尝试清除搜索' : ''}</span>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map(r => (
                  <RuleRow
                    key={r.id}
                    rule={r}
                    onEdit={setDrawerRule}
                    onPublish={handlePublishRequest}
                    onDeactivate={setDeactivateTarget}
                    onHistory={setHistoryRule}
                    onImpact={setImpactRule}
                    onCopy={handleCopy}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>
        {filtered.length > 0 && (
          <div className="px-4 py-3 border-t border-gray-100 flex items-center justify-between">
            <span className="text-xs text-gray-400">共 {filtered.length} 条规则</span>
            <div className="flex items-center gap-1 text-xs text-gray-400">
              <Download className="w-3.5 h-3.5" />
              <button className="hover:text-gray-600">导出规则列表</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default MedRules;
