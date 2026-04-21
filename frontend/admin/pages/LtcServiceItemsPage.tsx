import React, { useState, useEffect } from 'react';
import {
  Plus, Search, X, FileText, Edit2, Clock,
  CheckCircle, XCircle, Trash2,
} from 'lucide-react';
import { getLtcServiceItemsConfig, LtcServiceItemConfig } from '../api';
import { EmptyView } from '../../shared/StateViews';

// ---- Types ----------------------------------------------------------------

type Category = '生活照护' | '临床护理' | '康复' | '其他';
type Role = 'CARE' | 'NURSE' | 'PT' | 'OT';
type Payer = '长护基金' | '商保' | '自费';

interface EvidenceReqs {
  photo: boolean;
  gps: boolean;
  audio: boolean;
  signature: boolean;
}

interface ServiceItem {
  id: string;
  code: string;
  name: string;
  category: Category;
  roles: Role[];
  minDuration: number;
  payer: Payer;
  needOrder: boolean;
  needConsent: boolean;
  version: 'v1' | 'v2';
  status: '发布' | '草稿';
  description?: string;
  sopSteps?: { description: string; mandatory: boolean; evidenceType: string }[];
  evidenceReqs?: EvidenceReqs;
  riskTags?: string[];
}

interface SopStep {
  stepNo: number;
  description: string;
  mandatory: boolean;
  evidenceType: string;
}

// ---- Mock Data ------------------------------------------------------------

const INITIAL_ITEMS: ServiceItem[] = [
  // 生活照护类 (20 items)
  { id: '1',  code: 'S001', name: '翻身拍背',              category: '生活照护', roles: ['CARE'],  minDuration: 20, payer: '长护基金', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '2',  code: 'S002', name: '进食照护',              category: '生活照护', roles: ['CARE'],  minDuration: 30, payer: '长护基金', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '3',  code: 'S003', name: '口腔清洁',              category: '生活照护', roles: ['CARE'],  minDuration: 15, payer: '长护基金', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '4',  code: 'S004', name: '床上擦浴',              category: '生活照护', roles: ['CARE'],  minDuration: 40, payer: '长护基金', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '5',  code: 'S005', name: '压疮预防与护理',        category: '生活照护', roles: ['CARE'],  minDuration: 30, payer: '长护基金', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '6',  code: 'S006', name: '排泄照护(尿布/尿管辅助)', category: '生活照护', roles: ['CARE'], minDuration: 20, payer: '长护基金', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '7',  code: 'S007', name: '体位转移(轮椅/床)',     category: '生活照护', roles: ['CARE'],  minDuration: 25, payer: '长护基金', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '8',  code: 'S008', name: '协助洗头',              category: '生活照护', roles: ['CARE'],  minDuration: 30, payer: '长护基金', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '9',  code: 'S009', name: '温水足浴',              category: '生活照护', roles: ['CARE'],  minDuration: 20, payer: '长护基金', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '10', code: 'S010', name: '协助沐浴',              category: '生活照护', roles: ['CARE'],  minDuration: 45, payer: '长护基金', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '11', code: 'S011', name: '穿脱衣物',              category: '生活照护', roles: ['CARE'],  minDuration: 15, payer: '长护基金', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '12', code: 'S012', name: '安全如厕辅助',          category: '生活照护', roles: ['CARE'],  minDuration: 15, payer: '长护基金', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '13', code: 'S013', name: '居室清洁整理',          category: '生活照护', roles: ['CARE'],  minDuration: 30, payer: '长护基金', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '14', code: 'S014', name: '洗涤衣物',              category: '生活照护', roles: ['CARE'],  minDuration: 30, payer: '长护基金', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '15', code: 'S015', name: '整理床单位',            category: '生活照护', roles: ['CARE'],  minDuration: 20, payer: '长护基金', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '16', code: 'S016', name: '代购日常生活用品',      category: '生活照护', roles: ['CARE'],  minDuration: 30, payer: '长护基金', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '17', code: 'S017', name: '陪同就医',              category: '生活照护', roles: ['CARE'],  minDuration: 60, payer: '长护基金', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '18', code: 'S018', name: '安全巡视',              category: '生活照护', roles: ['CARE'],  minDuration: 15, payer: '长护基金', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '19', code: 'S019', name: '认知训练',              category: '生活照护', roles: ['CARE'],  minDuration: 30, payer: '自费',    needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '20', code: 'S020', name: '家属照护技能培训',      category: '生活照护', roles: ['CARE'],  minDuration: 60, payer: '自费',    needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  // 临床护理类 (16 items)
  { id: '21', code: 'S021', name: '生命体征监测',          category: '临床护理', roles: ['NURSE'], minDuration: 15, payer: '长护基金', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '22', code: 'S022', name: '血糖监测',              category: '临床护理', roles: ['NURSE'], minDuration: 15, payer: '长护基金', needOrder: true,  needConsent: false, version: 'v2', status: '发布' },
  { id: '23', code: 'S023', name: '压疮换药',              category: '临床护理', roles: ['NURSE'], minDuration: 30, payer: '长护基金', needOrder: true,  needConsent: true,  version: 'v2', status: '发布' },
  { id: '24', code: 'S024', name: '导尿管护理',            category: '临床护理', roles: ['NURSE'], minDuration: 20, payer: '长护基金', needOrder: true,  needConsent: true,  version: 'v2', status: '发布' },
  { id: '25', code: 'S025', name: '鼻饲管护理',            category: '临床护理', roles: ['NURSE'], minDuration: 25, payer: '长护基金', needOrder: true,  needConsent: true,  version: 'v2', status: '发布' },
  { id: '26', code: 'S026', name: '气管造瘘护理',          category: '临床护理', roles: ['NURSE'], minDuration: 30, payer: '长护基金', needOrder: true,  needConsent: true,  version: 'v2', status: '发布' },
  { id: '27', code: 'S027', name: '留置针维护',            category: '临床护理', roles: ['NURSE'], minDuration: 20, payer: '长护基金', needOrder: true,  needConsent: true,  version: 'v2', status: '发布' },
  { id: '28', code: 'S028', name: '肠造瘘护理',            category: '临床护理', roles: ['NURSE'], minDuration: 25, payer: '长护基金', needOrder: true,  needConsent: true,  version: 'v2', status: '发布' },
  { id: '29', code: 'S029', name: '灌肠',                  category: '临床护理', roles: ['NURSE'], minDuration: 30, payer: '长护基金', needOrder: true,  needConsent: true,  version: 'v2', status: '发布' },
  { id: '30', code: 'S030', name: '吸痰',                  category: '临床护理', roles: ['NURSE'], minDuration: 20, payer: '长护基金', needOrder: true,  needConsent: true,  version: 'v2', status: '发布' },
  { id: '31', code: 'S031', name: '肌肉注射',              category: '临床护理', roles: ['NURSE'], minDuration: 15, payer: '长护基金', needOrder: true,  needConsent: true,  version: 'v2', status: '发布' },
  { id: '32', code: 'S032', name: '皮下注射',              category: '临床护理', roles: ['NURSE'], minDuration: 15, payer: '长护基金', needOrder: true,  needConsent: true,  version: 'v2', status: '发布' },
  { id: '33', code: 'S033', name: '静脉采血',              category: '临床护理', roles: ['NURSE'], minDuration: 15, payer: '长护基金', needOrder: true,  needConsent: true,  version: 'v2', status: '发布' },
  { id: '34', code: 'S034', name: '换药(伤口护理)',        category: '临床护理', roles: ['NURSE'], minDuration: 25, payer: '长护基金', needOrder: true,  needConsent: true,  version: 'v2', status: '发布' },
  { id: '35', code: 'S035', name: '物理降温',              category: '临床护理', roles: ['NURSE'], minDuration: 20, payer: '长护基金', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '36', code: 'S036', name: '吞咽功能评估',          category: '临床护理', roles: ['NURSE'], minDuration: 30, payer: '长护基金', needOrder: true,  needConsent: false, version: 'v2', status: '发布' },
  // ── 商保服务项（S037–S058）──────────────────────────────────────────────
  { id: '37', code: 'S037', name: '医护风险评估建档',         category: '其他',     roles: ['NURSE'],             minDuration: 30, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '38', code: 'S038', name: '线上医护随访',             category: '其他',     roles: ['NURSE'],             minDuration: 30, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '39', code: 'S039', name: '护理关键操作教学',         category: '其他',     roles: ['NURSE'],             minDuration: 45, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '40', code: 'S040', name: '互联网康复评估与指导',     category: '康复',     roles: ['PT'],                minDuration: 30, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '41', code: 'S041', name: '互联网药物管理',           category: '其他',     roles: ['NURSE'],             minDuration: 20, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '42', code: 'S042', name: '喘息照护扩容(小时包)',     category: '生活照护', roles: ['CARE'],              minDuration: 60, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '43', code: 'S043', name: '基础医疗护理(上门)',       category: '临床护理', roles: ['NURSE'],             minDuration: 30, payer: '商保', needOrder: true,  needConsent: true,  version: 'v2', status: '发布' },
  { id: '44', code: 'S044', name: '个性化康复方案+上门指导', category: '康复',     roles: ['PT', 'OT'],          minDuration: 60, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '45', code: 'S045', name: '慢病基础管理(线上)',       category: '其他',     roles: ['NURSE'],             minDuration: 20, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '46', code: 'S046', name: '互联网开药+免费邮寄',     category: '其他',     roles: ['NURSE'],             minDuration: 15, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '47', code: 'S047', name: '康复设备租赁',             category: '其他',     roles: ['PT'],                minDuration: 60, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '48', code: 'S048', name: 'MDT远程多学科会诊',       category: '其他',     roles: ['NURSE', 'PT', 'OT'], minDuration: 60, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '49', code: 'S049', name: '24小时医康养团队服务',     category: '其他',     roles: ['NURSE'],             minDuration: 15, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '50', code: 'S050', name: '绿色转诊优先',             category: '其他',     roles: ['NURSE'],             minDuration: 15, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '51', code: 'S051', name: '24小时居家护士',           category: '临床护理', roles: ['NURSE'],             minDuration: 60, payer: '商保', needOrder: true,  needConsent: true,  version: 'v2', status: '发布' },
  { id: '52', code: 'S052', name: '康复工程与辅具',           category: '其他',     roles: ['OT'],                minDuration: 60, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '53', code: 'S053', name: '上门肢体康复',             category: '康复',     roles: ['PT'],                minDuration: 45, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '54', code: 'S054', name: '线上认知训练(商保)',       category: '其他',     roles: ['OT'],                minDuration: 30, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '55', code: 'S055', name: '上门生活能力训练',         category: '康复',     roles: ['OT'],                minDuration: 45, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '56', code: 'S056', name: '慢病精细化管理(线上)',     category: '其他',     roles: ['NURSE'],             minDuration: 30, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '57', code: 'S057', name: '康复复评与方案更新',       category: '其他',     roles: ['PT', 'OT'],          minDuration: 45, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
  { id: '58', code: 'S058', name: '康复工程定制服务',         category: '其他',     roles: ['OT'],                minDuration: 60, payer: '商保', needOrder: false, needConsent: false, version: 'v2', status: '发布' },
];

const SOP_MOCK: Record<string, SopStep[]> = {
  'S001': [
    { stepNo: 1, description: '评估患者意识状态及翻身禁忌', mandatory: true,  evidenceType: '照片' },
    { stepNo: 2, description: '协助患者侧卧，调整体位至30°', mandatory: true,  evidenceType: '照片' },
    { stepNo: 3, description: '拍背手法：空掌自下而上，持续2分钟',  mandatory: true,  evidenceType: '无' },
    { stepNo: 4, description: '检查受压皮肤，记录异常', mandatory: false, evidenceType: '照片' },
    { stepNo: 5, description: '记录完成时间并签收', mandatory: true,  evidenceType: 'GPS+签名' },
  ],
  'S005': [
    { stepNo: 1, description: '核对医嘱及知情同意书', mandatory: true,  evidenceType: '照片' },
    { stepNo: 2, description: '准备换药包，检查有效期', mandatory: true,  evidenceType: '照片' },
    { stepNo: 3, description: '评估创面Pushkin分级', mandatory: true,  evidenceType: '照片' },
    { stepNo: 4, description: '清洁创面，按医嘱上药', mandatory: true,  evidenceType: '照片' },
    { stepNo: 5, description: '覆盖敷料并固定', mandatory: true,  evidenceType: '照片' },
    { stepNo: 6, description: '记录创面尺寸及分级变化', mandatory: true,  evidenceType: '照片' },
    { stepNo: 7, description: '整理用物并签收', mandatory: true,  evidenceType: 'GPS+签名' },
  ],
};

const DEFAULT_STEPS: SopStep[] = [
  { stepNo: 1, description: '评估患者状态', mandatory: true,  evidenceType: '照片' },
  { stepNo: 2, description: '执行操作', mandatory: true,  evidenceType: '无' },
  { stepNo: 3, description: '记录并签收', mandatory: true,  evidenceType: 'GPS+签名' },
];

// ---- Sub-components -------------------------------------------------------

const CATEGORY_DOT: Record<Category, string> = {
  '生活照护': 'bg-green-500',
  '临床护理': 'bg-blue-500',
  '康复':     'bg-purple-500',
  '其他':     'bg-gray-400',
};

const ROLE_COLORS: Record<Role, string> = {
  CARE:  'bg-green-100 text-green-700',
  NURSE: 'bg-blue-100 text-blue-700',
  PT:    'bg-purple-100 text-purple-700',
  OT:    'bg-orange-100 text-orange-700',
};

const ROLE_LABELS: Record<Role, string> = {
  CARE:  '照护师',
  NURSE: '护士',
  PT:    '康复师(PT)',
  OT:    '作业治疗师(OT)',
};

const PAYER_COLORS: Record<Payer, string> = {
  '长护基金': 'bg-blue-50 text-blue-600',
  '商保':     'bg-indigo-50 text-indigo-600',
  '自费':     'bg-gray-100 text-gray-600',
};

const BoolIcon: React.FC<{ value: boolean }> = ({ value }) =>
  value
    ? <CheckCircle className="w-4 h-4 text-emerald-500" />
    : <XCircle className="w-4 h-4 text-gray-300" />;

// ---- Side Panel -----------------------------------------------------------

interface SidePanelProps {
  item: ServiceItem;
  onClose: () => void;
}

const SidePanel: React.FC<SidePanelProps> = ({ item, onClose }) => {
  const steps = item.sopSteps?.map((s, i) => ({ stepNo: i + 1, ...s })) ?? SOP_MOCK[item.code] ?? DEFAULT_STEPS;
  const evReqs = item.evidenceReqs ?? { photo: true, gps: true, audio: false, signature: item.needConsent };
  const riskTags = item.riskTags ?? (item.category === '临床护理' ? ['感染风险', '操作意外', '医嘱违规'] : ['跌倒风险', '坠床风险']);

  return (
    <div className="fixed inset-0 z-40 flex">
      <div className="flex-1 bg-black/30" onClick={onClose} />
      <div className="w-[480px] bg-white h-full overflow-y-auto shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-6 py-5 border-b border-gray-100 flex items-start justify-between">
          <div>
            <p className="text-xs font-mono text-gray-400">{item.code}</p>
            <h3 className="text-lg font-black text-gray-900 mt-0.5">{item.name}</h3>
            <div className="flex items-center gap-2 mt-1">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-bold bg-green-100 text-green-700">
                {item.version} · {item.status}
              </span>
              <span className="text-xs text-gray-400">{item.category}</span>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-6 flex-1">
          {/* Basic Info */}
          <div>
            <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">基本信息</p>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: '必要角色', value: item.roles.map(r => ROLE_LABELS[r] ?? r).join('、') },
                { label: '最短时长', value: `${item.minDuration} 分钟` },
                { label: '付费来源', value: item.payer },
                { label: '需医嘱',   value: item.needOrder ? '是' : '否' },
                { label: '需知情同意', value: item.needConsent ? '是' : '否' },
              ].map(({ label, value }) => (
                <div key={label} className="bg-gray-50 rounded-lg px-3 py-2.5">
                  <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wide">{label}</p>
                  <p className="text-sm font-bold text-gray-800 mt-0.5">{value}</p>
                </div>
              ))}
            </div>
            {item.description && (
              <p className="mt-3 text-xs text-gray-500 bg-gray-50 rounded-lg px-3 py-2.5">{item.description}</p>
            )}
          </div>

          {/* SOP Steps */}
          <div>
            <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">SOP 操作步骤</p>
            <div className="space-y-2">
              {steps.map((step) => (
                <div key={step.stepNo} className="flex gap-3 items-start bg-gray-50 rounded-lg p-3">
                  <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 text-xs font-black flex items-center justify-center shrink-0">
                    {step.stepNo}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-gray-800 font-medium">
                      {step.mandatory && <span className="text-red-500 mr-1">*</span>}
                      {step.description}
                    </p>
                    <p className="text-[10px] text-gray-400 mt-0.5">证据要求: {step.evidenceType}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Evidence Requirements */}
          <div>
            <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">证据要求</p>
            <div className="space-y-2">
              {([
                { label: '照片上传', key: 'photo' as const },
                { label: 'GPS 定位', key: 'gps' as const },
                { label: '音频记录', key: 'audio' as const },
                { label: '客户签名', key: 'signature' as const },
              ]).map(({ label, key }) => (
                <div key={label} className="flex items-center justify-between py-1.5 border-b border-gray-50 last:border-0">
                  <span className="text-sm text-gray-700">{label}</span>
                  <div className={`w-9 h-5 rounded-full transition-colors ${evReqs[key] ? 'bg-blue-600' : 'bg-gray-200'} flex items-center`}>
                    <div className={`w-4 h-4 bg-white rounded-full shadow transition-transform ${evReqs[key] ? 'translate-x-4' : 'translate-x-0.5'}`} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Risk Tags */}
          <div>
            <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">关联风险标签</p>
            <div className="flex flex-wrap gap-2">
              {riskTags.map(tag => (
                <span key={tag} className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                  item.category === '临床护理' ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-600'
                }`}>{tag}</span>
              ))}
            </div>
          </div>

          {/* Version History */}
          <div>
            <p className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">版本历史</p>
            <div className="space-y-3">
              {[
                { ver: 'v2', date: '2025-12-01', note: '更新SOP步骤，增加证据要求', author: '运营管理员' },
                { ver: 'v1', date: '2025-06-15', note: '初始版本发布', author: '系统管理员' },
              ].map(({ ver, date, note, author }) => (
                <div key={ver} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <div className="w-2 h-2 rounded-full bg-blue-500 mt-1.5 shrink-0" />
                    <div className="w-px flex-1 bg-gray-200 mt-1" />
                  </div>
                  <div className="pb-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-blue-600">{ver}</span>
                      <span className="text-xs text-gray-400">{date} · {author}</span>
                    </div>
                    <p className="text-xs text-gray-600 mt-0.5">{note}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ---- Item Form Modal (new & edit) -----------------------------------------

interface ItemFormModalProps {
  initialItem?: ServiceItem;
  onSave: (item: ServiceItem) => void;
  onClose: () => void;
}

const ALL_ROLES: Role[] = ['CARE', 'NURSE', 'PT', 'OT'];
const ALL_CATEGORIES: Category[] = ['生活照护', '临床护理', '康复', '其他'];
const ALL_PAYERS: Payer[] = ['长护基金', '商保', '自费'];
const EVIDENCE_TYPES = ['照片', 'GPS+签名', '无'];
const PRESET_RISK_TAGS = ['跌倒风险', '坠床风险', '感染风险', '操作意外', '医嘱违规', '皮肤损伤'];

type FormState = {
  code: string;
  name: string;
  category: Category;
  roles: Role[];
  minDuration: number;
  payer: Payer;
  needOrder: boolean;
  needConsent: boolean;
  description: string;
  sopSteps: { description: string; mandatory: boolean; evidenceType: string }[];
  evidenceReqs: EvidenceReqs;
  riskTags: string[];
};

const defaultForm = (): FormState => ({
  code: '', name: '', category: '生活照护', roles: [], minDuration: 30,
  payer: '长护基金', needOrder: false, needConsent: false, description: '',
  sopSteps: [
    { description: '评估患者状态', mandatory: true, evidenceType: '照片' },
    { description: '执行操作', mandatory: true, evidenceType: '无' },
    { description: '记录并签收', mandatory: true, evidenceType: 'GPS+签名' },
  ],
  evidenceReqs: { photo: true, gps: true, audio: false, signature: false },
  riskTags: [],
});

const itemToForm = (item: ServiceItem): FormState => ({
  code: item.code,
  name: item.name,
  category: item.category,
  roles: [...item.roles],
  minDuration: item.minDuration,
  payer: item.payer,
  needOrder: item.needOrder,
  needConsent: item.needConsent,
  description: item.description ?? '',
  sopSteps: item.sopSteps
    ? item.sopSteps.map(s => ({ ...s }))
    : (SOP_MOCK[item.code] ?? DEFAULT_STEPS).map(s => ({ description: s.description, mandatory: s.mandatory, evidenceType: s.evidenceType })),
  evidenceReqs: item.evidenceReqs ?? { photo: true, gps: true, audio: false, signature: item.needConsent },
  riskTags: item.riskTags ?? (item.category === '临床护理' ? ['感染风险', '操作意外'] : ['跌倒风险', '坠床风险']),
});

const ItemFormModal: React.FC<ItemFormModalProps> = ({ initialItem, onSave, onClose }) => {
  const isEdit = !!initialItem;
  const [form, setForm] = useState<FormState>(() => initialItem ? itemToForm(initialItem) : defaultForm());
  const [tagInput, setTagInput] = useState('');
  const [activeSection, setActiveSection] = useState<'basic' | 'sop' | 'evidence' | 'tags'>('basic');

  const toggleRole = (r: Role) =>
    setForm(f => ({ ...f, roles: f.roles.includes(r) ? f.roles.filter(x => x !== r) : [...f.roles, r] }));

  const updateStep = (idx: number, field: keyof FormState['sopSteps'][0], value: string | boolean) =>
    setForm(f => { const s = [...f.sopSteps]; s[idx] = { ...s[idx], [field]: value }; return { ...f, sopSteps: s }; });

  const addStep = () =>
    setForm(f => ({ ...f, sopSteps: [...f.sopSteps, { description: '', mandatory: true, evidenceType: '照片' }] }));

  const removeStep = (idx: number) =>
    setForm(f => ({ ...f, sopSteps: f.sopSteps.filter((_, i) => i !== idx) }));

  const toggleEvReq = (key: keyof EvidenceReqs) =>
    setForm(f => ({ ...f, evidenceReqs: { ...f.evidenceReqs, [key]: !f.evidenceReqs[key] } }));

  const addTag = (tag: string) => {
    const t = tag.trim();
    if (t && !form.riskTags.includes(t)) setForm(f => ({ ...f, riskTags: [...f.riskTags, t] }));
    setTagInput('');
  };

  const removeTag = (tag: string) =>
    setForm(f => ({ ...f, riskTags: f.riskTags.filter(t => t !== tag) }));

  const handleSave = (asDraft: boolean) => {
    if (!form.code.trim() || !form.name.trim()) return;
    const item: ServiceItem = {
      id: initialItem?.id ?? Date.now().toString(),
      code: form.code.trim(),
      name: form.name.trim(),
      category: form.category,
      roles: form.roles,
      minDuration: form.minDuration,
      payer: form.payer,
      needOrder: form.needOrder,
      needConsent: form.needConsent,
      version: initialItem?.version ?? 'v2',
      status: asDraft ? '草稿' : '发布',
      description: form.description || undefined,
      sopSteps: form.sopSteps.filter(s => s.description.trim()),
      evidenceReqs: form.evidenceReqs,
      riskTags: form.riskTags.length ? form.riskTags : undefined,
    };
    onSave(item);
  };

  const SECTIONS = [
    { key: 'basic' as const, label: '基本信息' },
    { key: 'sop' as const, label: 'SOP步骤' },
    { key: 'evidence' as const, label: '证据要求' },
    { key: 'tags' as const, label: '风险标签' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl mx-4 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between shrink-0">
          <h3 className="text-base font-black text-gray-900">
            {isEdit ? `编辑服务项目 · ${initialItem.code}` : '新增服务项目'}
          </h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="flex border-b border-gray-100 shrink-0 px-6">
          {SECTIONS.map(s => (
            <button
              key={s.key}
              onClick={() => setActiveSection(s.key)}
              className={`py-3 px-4 text-xs font-bold border-b-2 transition-colors ${
                activeSection === s.key ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-400 hover:text-gray-600'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="px-6 py-5 space-y-4 overflow-y-auto flex-1">

          {/* ── Basic Info ── */}
          {activeSection === 'basic' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wide">项目编码 *</label>
                  <input
                    className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                    placeholder="S037"
                    value={form.code}
                    onChange={e => setForm(f => ({ ...f, code: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wide">项目名称 *</label>
                  <input
                    className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="服务项目名称"
                    value={form.name}
                    onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wide">服务类别</label>
                <div className="mt-2 flex gap-2 flex-wrap">
                  {ALL_CATEGORIES.map(c => (
                    <button key={c} onClick={() => setForm(f => ({ ...f, category: c }))}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${form.category === c ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wide">必要角色（可多选）</label>
                <div className="mt-2 flex gap-2">
                  {ALL_ROLES.map(r => (
                    <button key={r} onClick={() => toggleRole(r)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${form.roles.includes(r) ? ROLE_COLORS[r] : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}>
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wide">最短时长（分钟）</label>
                  <input type="number" min={5}
                    className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    value={form.minDuration}
                    onChange={e => setForm(f => ({ ...f, minDuration: Number(e.target.value) }))}
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wide">付费来源</label>
                  <select className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    value={form.payer} onChange={e => setForm(f => ({ ...f, payer: e.target.value as Payer }))}>
                    {ALL_PAYERS.map(p => <option key={p}>{p}</option>)}
                  </select>
                </div>
              </div>

              <div className="flex gap-6">
                {([
                  { label: '需医嘱', key: 'needOrder' as const },
                  { label: '需知情同意', key: 'needConsent' as const },
                ] as const).map(({ label, key }) => (
                  <div key={key} className="flex items-center gap-3">
                    <span className="text-sm text-gray-700">{label}</span>
                    <button onClick={() => setForm(f => ({ ...f, [key]: !f[key] }))}
                      className={`w-10 h-5 rounded-full transition-colors ${form[key] ? 'bg-blue-600' : 'bg-gray-200'} flex items-center`}>
                      <div className={`w-4 h-4 bg-white rounded-full shadow transition-transform ${form[key] ? 'translate-x-5' : 'translate-x-0.5'}`} />
                    </button>
                  </div>
                ))}
              </div>

              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wide">项目说明</label>
                <textarea rows={3}
                  className="mt-1 w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                  placeholder="描述该服务项目的目的和适用场景..."
                  value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                />
              </div>
            </>
          )}

          {/* ── SOP Steps ── */}
          {activeSection === 'sop' && (
            <div className="space-y-3">
              <p className="text-xs text-gray-400">定义照护师执行该服务项目的标准操作步骤（带 * 为必要步骤）</p>
              {form.sopSteps.map((step, idx) => (
                <div key={idx} className="flex items-start gap-3 bg-gray-50 rounded-xl p-3">
                  <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 text-xs font-black flex items-center justify-center shrink-0 mt-2">{idx + 1}</div>
                  <div className="flex-1 space-y-2">
                    <input
                      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                      placeholder="步骤描述..."
                      value={step.description}
                      onChange={e => updateStep(idx, 'description', e.target.value)}
                    />
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-gray-500">必要步骤</span>
                        <button onClick={() => updateStep(idx, 'mandatory', !step.mandatory)}
                          className={`w-8 h-4 rounded-full transition-colors ${step.mandatory ? 'bg-blue-600' : 'bg-gray-200'} flex items-center`}>
                          <div className={`w-3 h-3 bg-white rounded-full shadow transition-transform ${step.mandatory ? 'translate-x-4' : 'translate-x-0.5'}`} />
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-gray-500">证据类型</span>
                        <select
                          className="border border-gray-200 rounded px-2 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 bg-white"
                          value={step.evidenceType}
                          onChange={e => updateStep(idx, 'evidenceType', e.target.value)}
                        >
                          {EVIDENCE_TYPES.map(t => <option key={t}>{t}</option>)}
                        </select>
                      </div>
                    </div>
                  </div>
                  <button onClick={() => removeStep(idx)} className="p-1 text-gray-300 hover:text-red-400 transition-colors mt-1.5">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
              <button onClick={addStep}
                className="flex items-center gap-2 text-blue-600 text-sm font-bold hover:text-blue-800 transition-colors py-1">
                <Plus className="w-4 h-4" />添加步骤
              </button>
            </div>
          )}

          {/* ── Evidence Requirements ── */}
          {activeSection === 'evidence' && (
            <div className="space-y-4">
              <p className="text-xs text-gray-400">设置执行该服务项目时需要采集的证据类型</p>
              <div className="bg-white rounded-xl border border-gray-100 divide-y divide-gray-50">
                {([
                  { label: '照片上传', key: 'photo' as const, desc: '执行过程或结果照片' },
                  { label: 'GPS 定位',  key: 'gps' as const,   desc: '服务地点GPS坐标记录' },
                  { label: '音频记录',  key: 'audio' as const,  desc: '服务过程语音存档' },
                  { label: '客户签名',  key: 'signature' as const, desc: '服务完成后客户或家属签名' },
                ]).map(({ label, key, desc }) => (
                  <div key={key} className="flex items-center justify-between px-4 py-3.5">
                    <div>
                      <p className="text-sm font-medium text-gray-700">{label}</p>
                      <p className="text-xs text-gray-400 mt-0.5">{desc}</p>
                    </div>
                    <button onClick={() => toggleEvReq(key)}
                      className={`w-11 h-6 rounded-full transition-colors ${form.evidenceReqs[key] ? 'bg-blue-600' : 'bg-gray-200'} flex items-center`}>
                      <div className={`w-5 h-5 bg-white rounded-full shadow transition-transform ${form.evidenceReqs[key] ? 'translate-x-5' : 'translate-x-0.5'}`} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── Risk Tags ── */}
          {activeSection === 'tags' && (
            <div className="space-y-4">
              <p className="text-xs text-gray-400">关联该服务项目的潜在风险标签，用于风险预警和质控</p>

              {/* Preset tags */}
              <div>
                <p className="text-xs font-bold text-gray-500 mb-2">快速选择</p>
                <div className="flex flex-wrap gap-2">
                  {PRESET_RISK_TAGS.map(tag => {
                    const selected = form.riskTags.includes(tag);
                    return (
                      <button key={tag}
                        onClick={() => selected ? removeTag(tag) : addTag(tag)}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors border ${
                          selected ? 'bg-red-100 text-red-700 border-red-200' : 'bg-gray-50 text-gray-500 border-gray-200 hover:border-gray-300'
                        }`}>
                        {selected ? '✓ ' : ''}{tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom tag input */}
              <div>
                <p className="text-xs font-bold text-gray-500 mb-2">自定义标签</p>
                <div className="flex gap-2">
                  <input
                    className="flex-1 border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="输入标签后回车添加..."
                    value={tagInput}
                    onChange={e => setTagInput(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addTag(tagInput); } }}
                  />
                  <button onClick={() => addTag(tagInput)}
                    className="px-3 py-2 bg-gray-100 rounded-lg text-xs font-bold text-gray-600 hover:bg-gray-200 transition-colors">
                    添加
                  </button>
                </div>
              </div>

              {/* Selected tags */}
              {form.riskTags.length > 0 && (
                <div>
                  <p className="text-xs font-bold text-gray-500 mb-2">已关联标签</p>
                  <div className="flex flex-wrap gap-2">
                    {form.riskTags.map(tag => (
                      <span key={tag} className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 text-red-700 rounded-full text-xs font-bold">
                        {tag}
                        <button onClick={() => removeTag(tag)} className="hover:text-red-900 transition-colors">
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-gray-100 flex items-center justify-between shrink-0">
          <p className="text-xs text-gray-400">* 表示必填项</p>
          <div className="flex gap-3">
            <button onClick={onClose}
              className="px-4 py-2 text-sm font-bold text-gray-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors">
              取消
            </button>
            <button onClick={() => handleSave(true)}
              disabled={!form.code.trim() || !form.name.trim()}
              className="px-4 py-2 text-sm font-bold text-gray-600 bg-gray-50 border border-gray-200 rounded-lg hover:bg-gray-100 transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
              保存草稿
            </button>
            <button onClick={() => handleSave(false)}
              disabled={!form.code.trim() || !form.name.trim()}
              className="px-4 py-2 text-sm font-bold bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
              {isEdit ? '保存修改' : '发布上线'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ---- Main Page ------------------------------------------------------------

const CATEGORIES_ALL = ['全部', '生活照护', '临床护理', '康复', '其他'] as const;
const PAYERS_ALL = ['全部', '长护基金', '商保', '自费'] as const;

const LtcServiceItemsPage: React.FC = () => {
  const [activeMainTab, setActiveMainTab] = useState<'items' | 'packages'>('items');
  const [items, setItems] = useState<ServiceItem[]>(INITIAL_ITEMS);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<string>('全部');
  const [payerFilter, setPayerFilter] = useState<string>('全部');
  const [search, setSearch] = useState('');
  const [selectedItem, setSelectedItem] = useState<ServiceItem | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [editingItem, setEditingItem] = useState<ServiceItem | null>(null);

  useEffect(() => {
    getLtcServiceItemsConfig().then(apiItems => {
      const mapped: ServiceItem[] = apiItems.map(it => ({
        id: it.id,
        code: it.code,
        name: it.name,
        category: (it.category as Category) || '生活照护',
        roles: (it.roles || []) as Role[],
        minDuration: it.minDuration,
        payer: (it.payer as Payer) || '长护基金',
        needOrder: it.needOrder,
        needConsent: it.needConsent,
        version: (it.version as 'v1' | 'v2') || 'v2',
        status: (it.status === '发布' || it.status === '草稿') ? it.status : '发布',
      }));
      // Only use backend data if it has a full dataset (≥20 items with Chinese names)
      // Backend currently seeds only 10 English-name placeholder items
      const hasChineseNames = mapped.some(it => /[\u4e00-\u9fff]/.test(it.name));
      if (mapped.length >= 20 && hasChineseNames) setItems(mapped);
    }).catch(() => { /* keep INITIAL_ITEMS */ }).finally(() => setLoading(false));
  }, []);

  const filtered = items.filter(item => {
    if (categoryFilter !== '全部' && item.category !== categoryFilter) return false;
    if (payerFilter !== '全部' && item.payer !== payerFilter) return false;
    if (search && !item.name.includes(search) && !item.code.includes(search)) return false;
    return true;
  });

  const handleAddItem = (item: ServiceItem) => {
    setItems(prev => [...prev, item]);
    setShowNewModal(false);
  };

  const handleEditItem = (item: ServiceItem) => {
    setItems(prev => prev.map(i => i.id === item.id ? item : i));
    setEditingItem(null);
  };

  const draftCount = items.filter(i => i.status === '草稿').length;

  const stats = [
    { label: '服务项目总数', value: String(items.length), sub: `生活照护${items.filter(i => i.category === '生活照护').length}项 + 临床护理${items.filter(i => i.category === '临床护理').length}项`, badge: null },
    { label: '已发布版本',   value: 'v2.1',                sub: '上次更新 2025-12-01',           badge: 'green' },
    { label: '本月新增',     value: String(Math.max(0, items.length - 36)), sub: '较上月新增',   badge: null },
    { label: '待审核',       value: String(draftCount),   sub: '草稿项目待发布',                 badge: draftCount > 0 ? 'amber' : null },
  ];

  if (loading) return <div className="p-8 text-center text-gray-400">加载中...</div>;

  const CarePackagesPanel = () => (
    <EmptyView title="暂无服务包数据" message="服务包后端尚未提供，本区域不再展示假数据。" />
  );

  return (
    <div className="p-6 space-y-5">
      {/* Page Header */}
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-xl font-black text-gray-900">服务项目库</h2>
          <p className="text-sm text-gray-400 mt-0.5">管理长护险服务目录、SOP绑定与版本控制</p>
        </div>
        {activeMainTab === 'items' && (
          <button
            onClick={() => setShowNewModal(true)}
            className="flex items-center gap-2 bg-blue-600 text-white rounded-lg px-4 py-2 text-sm font-bold hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            新增项目
          </button>
        )}
      </div>

      {/* Main Tab 切换 */}
      <div className="flex gap-1 bg-gray-100 rounded-xl p-1 w-fit">
        {(['items', 'packages'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveMainTab(tab)}
            className={`px-5 py-2 rounded-lg text-sm font-bold transition-colors ${
              activeMainTab === tab ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {tab === 'items' ? '服务项目' : '商保服务包'}
          </button>
        ))}
      </div>

      {activeMainTab === 'packages' ? <CarePackagesPanel /> : (
      <div className="space-y-5">
      {/* Stats Row */}
      <div className="grid grid-cols-4 gap-4">
        {stats.map(({ label, value, sub, badge }) => (
          <div key={label} className="bg-white rounded-xl shadow-sm border border-gray-100 px-5 py-4">
            <p className="text-xs text-gray-400 font-medium">{label}</p>
            <div className="flex items-center gap-2 mt-1">
              <p className="text-2xl font-black text-gray-900">{value}</p>
              {badge === 'green' && (
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-green-100 text-green-700">最新</span>
              )}
              {badge === 'amber' && (
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-700">待处理</span>
              )}
            </div>
            <p className="text-xs text-gray-400 mt-0.5">{sub}</p>
          </div>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 px-5 py-4">
        <div className="flex items-center gap-4 flex-wrap">
          <div className="flex items-center gap-1.5 flex-wrap">
            {CATEGORIES_ALL.map(c => (
              <button key={c} onClick={() => setCategoryFilter(c)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${categoryFilter === c ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}>
                {c}
              </button>
            ))}
          </div>

          <div className="w-px h-6 bg-gray-200" />

          <div className="flex items-center gap-1.5 flex-wrap">
            {PAYERS_ALL.map(p => (
              <button key={p} onClick={() => setPayerFilter(p)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${payerFilter === p ? 'bg-indigo-600 text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}>
                {p}
              </button>
            ))}
          </div>

          <div className="ml-auto flex items-center gap-2 border border-gray-200 rounded-lg px-3 py-2">
            <Search className="w-4 h-4 text-gray-400" />
            <input
              className="text-sm outline-none w-40 placeholder:text-gray-400"
              placeholder="搜索项目编号/名称"
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="bg-gray-50 border-b border-gray-100">
              {['项目编号', '项目名称', '必要角色', '时长', '付费来源', '需医嘱', '需同意', '版本', '状态', '操作'].map(col => (
                <th key={col} className="px-4 py-3 text-left text-xs font-bold text-gray-400 uppercase tracking-wider whitespace-nowrap">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {filtered.map(item => (
              <tr key={item.id} className="hover:bg-gray-50 transition-colors">
                <td className="px-4 py-3">
                  <span className="font-mono text-xs text-gray-500">{item.code}</span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full shrink-0 ${CATEGORY_DOT[item.category]}`} />
                    <span className="text-sm font-medium text-gray-900">{item.name}</span>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-1 flex-wrap">
                    {item.roles.map(r => (
                      <span key={r} className={`px-1.5 py-0.5 rounded text-[10px] font-black ${ROLE_COLORS[r]}`}>{ROLE_LABELS[r] ?? r}</span>
                    ))}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1 text-sm text-gray-700">
                    <Clock className="w-3.5 h-3.5 text-gray-400" />
                    {item.minDuration}min
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${PAYER_COLORS[item.payer]}`}>
                    {item.payer}
                  </span>
                </td>
                <td className="px-4 py-3"><BoolIcon value={item.needOrder} /></td>
                <td className="px-4 py-3"><BoolIcon value={item.needConsent} /></td>
                <td className="px-4 py-3">
                  <span className="text-xs font-bold text-gray-500">{item.version}</span>
                </td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                    item.status === '发布' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                  }`}>
                    {item.status}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setSelectedItem(item)}
                      className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 font-medium transition-colors"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      查看SOP
                    </button>
                    <button
                      onClick={() => setEditingItem(item)}
                      className="flex items-center gap-1 text-xs text-gray-500 hover:text-blue-600 font-medium transition-colors"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      编辑
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filtered.length === 0 && (
          <div className="py-16 text-center">
            <p className="text-gray-400 text-sm">未找到匹配的服务项目</p>
          </div>
        )}
      </div>

      {/* Side Panel */}
      {selectedItem && (
        <SidePanel item={selectedItem} onClose={() => setSelectedItem(null)} />
      )}

      {/* New Item Modal */}
      {showNewModal && (
        <ItemFormModal onSave={handleAddItem} onClose={() => setShowNewModal(false)} />
      )}

      {/* Edit Item Modal */}
      {editingItem && (
        <ItemFormModal initialItem={editingItem} onSave={handleEditItem} onClose={() => setEditingItem(null)} />
      )}
      </div>
      )}
    </div>
  );
};

export default LtcServiceItemsPage;
