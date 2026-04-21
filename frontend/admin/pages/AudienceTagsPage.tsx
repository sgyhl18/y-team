import React, { useEffect, useState } from 'react';
import {
  getAudienceTags, AudienceTag,
  AudienceTagType, DiseaseSystem, DiseaseSeverity,
} from '../api';
import { ChevronDown, ChevronRight, Activity, Filter } from 'lucide-react';
import { DataLevelBadge } from '../../shared/DataLevelBadge';
import { EMPTY_MESSAGES, EmptyView, ErrorView, LoadingView } from '../../shared/StateViews';

// ── 常量 ────────────────────────────────────────────────────────────────────
const TAG_TYPE_LABELS: Record<AudienceTagType, string> = {
  LAYER: 'L层级',
  DISEASE: '疾病维度',
  DEMOGRAPHIC: '人口特征',
};
const TAG_TYPE_COLORS: Record<AudienceTagType, string> = {
  LAYER: 'bg-blue-100 text-blue-700',
  DISEASE: 'bg-green-100 text-green-700',
  DEMOGRAPHIC: 'bg-purple-100 text-purple-700',
};

const SEVERITY_LABELS: Record<DiseaseSeverity, string> = {
  SCREEN: '筛查期',
  STABLE: '稳定期',
  UNSTABLE: '不稳定',
  COMP: '并发症',
  SEVERE: '重症',
  POSTTX: '治疗后',
  REHAB: '康复期',
};
const SEVERITY_COLORS: Record<DiseaseSeverity, string> = {
  SCREEN: 'bg-teal-50 text-teal-700 border-teal-200',
  STABLE: 'bg-green-50 text-green-700 border-green-200',
  UNSTABLE: 'bg-yellow-50 text-yellow-700 border-yellow-200',
  COMP: 'bg-orange-50 text-orange-700 border-orange-200',
  SEVERE: 'bg-red-50 text-red-700 border-red-200',
  POSTTX: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  REHAB: 'bg-violet-50 text-violet-700 border-violet-200',
};

const DISEASE_SYSTEMS: DiseaseSystem[] = [
  '心血管代谢', '肿瘤', '肾脏泌尿', '呼吸系统', '神经精神', '骨骼运动', '免疫炎症', '精神心理', '健康人群', '特殊通道',
];
const DISEASE_SYSTEM_COLORS: Record<DiseaseSystem, string> = {
  '心血管代谢': 'bg-red-50 text-red-700',
  '肿瘤': 'bg-purple-50 text-purple-700',
  '肾脏泌尿': 'bg-cyan-50 text-cyan-700',
  '呼吸系统': 'bg-sky-50 text-sky-700',
  '神经精神': 'bg-indigo-50 text-indigo-700',
  '骨骼运动': 'bg-amber-50 text-amber-700',
  '免疫炎症': 'bg-orange-50 text-orange-700',
  '精神心理': 'bg-violet-50 text-violet-700',
  '健康人群': 'bg-green-50 text-green-700',
  '特殊通道': 'bg-slate-50 text-slate-700',
};

const ALL_SEVERITIES: DiseaseSeverity[] = ['SCREEN', 'STABLE', 'UNSTABLE', 'COMP', 'SEVERE', 'POSTTX', 'REHAB'];

// ── 识别规则展示 ─────────────────────────────────────────────────────────────
const RuleDetail: React.FC<{ tag: AudienceTag }> = ({ tag }) => {
  const rules = tag.identificationRules;
  if (!rules) return <p className="text-xs text-gray-400">暂无识别规则</p>;
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <span className="text-xs font-medium text-gray-500 w-16 flex-shrink-0">识别逻辑</span>
        <code className="text-xs bg-gray-100 px-2 py-0.5 rounded font-mono text-gray-700">{rules.logic}</code>
      </div>
      {rules.icdCodes && rules.icdCodes.length > 0 && (
        <div className="flex gap-2">
          <span className="text-xs font-medium text-gray-500 w-16 flex-shrink-0">ICD 诊断</span>
          <div className="flex flex-wrap gap-1">
            {rules.icdCodes.map(c => (
              <code key={c} className="text-xs bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded font-mono border border-blue-100">{c}</code>
            ))}
          </div>
        </div>
      )}
      {rules.drugCodes && rules.drugCodes.length > 0 && (
        <div className="flex gap-2">
          <span className="text-xs font-medium text-gray-500 w-16 flex-shrink-0">药品 ATC</span>
          <div className="flex flex-wrap gap-1">
            {rules.drugCodes.map(c => (
              <code key={c} className="text-xs bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded font-mono border border-emerald-100">{c}</code>
            ))}
          </div>
        </div>
      )}
      {rules.labRules && rules.labRules.length > 0 && (
        <div className="flex gap-2">
          <span className="text-xs font-medium text-gray-500 w-16 flex-shrink-0">检验规则</span>
          <div className="space-y-0.5">
            {rules.labRules.map((lr, i) => (
              <div key={i} className="text-xs text-gray-600">
                <span className="font-medium text-gray-700">{lr.name}</span>
                {' '}{lr.operator} {lr.value}{lr.value2 ? `–${lr.value2}` : ''}{lr.unit ? ` ${lr.unit}` : ''}
              </div>
            ))}
          </div>
        </div>
      )}
      {rules.pdcThreshold !== undefined && (
        <div className="flex gap-2">
          <span className="text-xs font-medium text-gray-500 w-16 flex-shrink-0">PDC 阈值</span>
          <span className="text-xs text-gray-600">{rules.pdcThreshold}%</span>
        </div>
      )}
      {rules.visitRule && (
        <div className="flex gap-2">
          <span className="text-xs font-medium text-gray-500 w-16 flex-shrink-0">就诊规则</span>
          <span className="text-xs text-gray-600">{rules.visitRule}</span>
        </div>
      )}
      {rules.exclusions && (
        <div className="flex gap-2">
          <span className="text-xs font-medium text-orange-600 w-16 flex-shrink-0">排除条件</span>
          <span className="text-xs text-orange-700">{rules.exclusions}</span>
        </div>
      )}
      {(rules.minAge !== undefined || rules.maxAge !== undefined) && (
        <div className="flex gap-2">
          <span className="text-xs font-medium text-gray-500 w-16 flex-shrink-0">年龄范围</span>
          <span className="text-xs text-gray-600">{rules.minAge ?? 0}–{rules.maxAge ?? '∞'} 岁</span>
        </div>
      )}
    </div>
  );
};

// ── 单张卡片 ─────────────────────────────────────────────────────────────────
const TagCard: React.FC<{ tag: AudienceTag }> = ({ tag }) => {
  const [open, setOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<'rules' | 'queues' | 'comorbid'>('rules');

  return (
    <div className={`bg-white rounded-xl border transition-all duration-200 ${open ? 'border-blue-300 shadow-md' : 'border-gray-200 hover:border-blue-200 hover:shadow-sm'}`}>
      <button className="w-full text-left p-4" onClick={() => setOpen(o => !o)}>
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
              {tag.tagType && (
                <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${TAG_TYPE_COLORS[tag.tagType]}`}>
                  {TAG_TYPE_LABELS[tag.tagType]}
                </span>
              )}
              {tag.diseaseSystem && (
                <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${DISEASE_SYSTEM_COLORS[tag.diseaseSystem as DiseaseSystem]}`}>
                  {tag.diseaseSystem}
                </span>
              )}
              {tag.severity && (
                <span className={`text-[10px] px-1.5 py-0.5 rounded border ${SEVERITY_COLORS[tag.severity]}`}>
                  {SEVERITY_LABELS[tag.severity]}
                </span>
              )}
            </div>
            <p className="font-medium text-sm text-gray-800 leading-snug">{tag.label}</p>
            <code className="text-[10px] text-gray-400 font-mono">{tag.value}</code>
          </div>
          <div className="flex-shrink-0 mt-1">
            {open ? <ChevronDown size={14} className="text-gray-400" /> : <ChevronRight size={14} className="text-gray-400" />}
          </div>
        </div>
        {tag.definition && (
          <p className="text-xs text-gray-500 mt-2 line-clamp-2">{tag.definition}</p>
        )}
        {tag.relatedQueueCodes && tag.relatedQueueCodes.length > 0 && (
          <div className="flex items-center gap-1 mt-2 flex-wrap">
            <span className="text-[10px] text-gray-400">关联队列:</span>
            {tag.relatedQueueCodes.slice(0, 2).map(c => (
              <code key={c} className="text-[10px] bg-blue-50 text-blue-600 px-1.5 py-0.5 rounded font-mono">{c}</code>
            ))}
            {tag.relatedQueueCodes.length > 2 && (
              <span className="text-[10px] text-gray-400">+{tag.relatedQueueCodes.length - 2}</span>
            )}
          </div>
        )}
      </button>

      {open && (
        <div className="border-t border-gray-100 px-4 pb-4">
          <div className="flex gap-1 mt-3 mb-3">
            {(['rules', 'queues', 'comorbid'] as const).map(s => (
              <button
                key={s}
                onClick={() => setActiveSection(s)}
                className={`text-xs px-3 py-1 rounded-full transition-colors ${activeSection === s ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
              >
                {s === 'rules' ? '识别规则' : s === 'queues' ? '关联队列' : '共病参考'}
              </button>
            ))}
          </div>
          {activeSection === 'rules' && <RuleDetail tag={tag} />}
          {activeSection === 'queues' && (
            <div>
              {tag.relatedQueueCodes && tag.relatedQueueCodes.length > 0 ? (
                <div className="space-y-1.5">
                  {tag.relatedQueueCodes.map(c => (
                    <div key={c} className="flex items-center gap-2 bg-blue-50 rounded-lg px-3 py-2">
                      <Activity size={12} className="text-blue-500 flex-shrink-0" />
                      <code className="text-xs text-blue-700 font-mono">{c}</code>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-gray-400">该标签暂无直接关联的专病队列</p>
              )}
            </div>
          )}
          {activeSection === 'comorbid' && (
            <p className="text-xs text-gray-400">
              {tag.tagType === 'LAYER'
                ? 'L层级标签为汇总层，多病共存由DISEASE标签组合体现，一人可同时持有多个DISEASE标签'
                : '可与其他DISEASE标签并存（多病共存）；L层级由最高风险DISEASE标签决定'}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

// ── 主页面 ───────────────────────────────────────────────────────────────────
const AudienceTagsPage: React.FC = () => {
  const [tags, setTags]             = useState<AudienceTag[]>([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState('');
  const [axisFilter, setAxisFilter] = useState<AudienceTagType | 'ALL'>('ALL');
  const [sysFilter, setSysFilter]   = useState<DiseaseSystem | 'ALL'>('ALL');
  const [sevFilter, setSevFilter]   = useState<DiseaseSeverity | 'ALL'>('ALL');

  useEffect(() => {
    setLoading(true);
    setError('');
    getAudienceTags()
      .then(setTags)
      .catch((e: any) => setError(e.message || '加载失败'))
      .finally(() => setLoading(false));
  }, []);

  const filtered = tags.filter(t => {
    if (axisFilter !== 'ALL' && t.tagType !== axisFilter) return false;
    if (sysFilter !== 'ALL' && t.diseaseSystem !== sysFilter) return false;
    if (sevFilter !== 'ALL' && t.severity !== sevFilter) return false;
    return true;
  });

  if (loading) return <LoadingView text="正在加载规则配置" />;
  if (error) return <ErrorView text="规则配置加载失败，请刷新重试" />;

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-gray-900">人群标签库</h1>
            <DataLevelBadge level="real" />
          </div>
          <p className="text-sm text-gray-500 mt-0.5">两轴标签体系：L层级（汇总风险层）× 疾病维度（专病管理分层）</p>
        </div>
        <div className="flex gap-3 text-sm text-gray-500">
          <span>共 <b className="text-gray-900">{tags.length}</b> 个标签</span>
          <span>|</span>
          <span>L层级 <b className="text-blue-600">{tags.filter(t => t.tagType === 'LAYER').length}</b></span>
          <span>疾病维度 <b className="text-green-600">{tags.filter(t => t.tagType === 'DISEASE').length}</b></span>
        </div>
      </div>

      {tags.length === 0 ? (
        <EmptyView text={EMPTY_MESSAGES.admin.configs} />
      ) : (
      <>
      {/* Axis Tab Row */}
      <div className="flex gap-2 mb-4 flex-wrap">
        {(['ALL', 'LAYER', 'DISEASE', 'DEMOGRAPHIC'] as const).map(a => (
          <button
            key={a}
            onClick={() => {
              setAxisFilter(a);
              if (a !== 'DISEASE' && a !== 'ALL') { setSysFilter('ALL'); setSevFilter('ALL'); }
            }}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${axisFilter === a ? 'bg-blue-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:border-blue-300'}`}
          >
            {a === 'ALL' ? `全部标签 (${tags.length})` : TAG_TYPE_LABELS[a]}
          </button>
        ))}
      </div>

      {/* Disease System + Severity Filters */}
      {(axisFilter === 'DISEASE' || axisFilter === 'ALL') && (
        <div className="bg-gray-50 rounded-xl p-4 mb-6 space-y-3">
          <div className="flex items-start gap-2 flex-wrap">
            <Filter size={13} className="text-gray-400 flex-shrink-0 mt-1" />
            <span className="text-xs font-medium text-gray-500 w-14 mt-1 flex-shrink-0">疾病系统</span>
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => setSysFilter('ALL')}
                className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${sysFilter === 'ALL' ? 'bg-gray-700 text-white border-gray-700' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'}`}
              >全部</button>
              {DISEASE_SYSTEMS.filter(s => tags.some(t => t.diseaseSystem === s)).map(s => (
                <button
                  key={s}
                  onClick={() => setSysFilter(s === sysFilter ? 'ALL' : s)}
                  className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${sysFilter === s ? 'bg-gray-700 text-white border-gray-700' : `${DISEASE_SYSTEM_COLORS[s]} border-transparent hover:border-current`}`}
                >{s}</button>
              ))}
            </div>
          </div>
          <div className="flex items-start gap-2 flex-wrap">
            <span className="text-xs font-medium text-gray-500 w-14 mt-1 ml-[21px] flex-shrink-0">严重程度</span>
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => setSevFilter('ALL')}
                className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${sevFilter === 'ALL' ? 'bg-gray-700 text-white border-gray-700' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'}`}
              >全部</button>
              {ALL_SEVERITIES.filter(s => tags.some(t => t.severity === s)).map(s => (
                <button
                  key={s}
                  onClick={() => setSevFilter(s === sevFilter ? 'ALL' : s)}
                  className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${sevFilter === s ? 'bg-gray-700 text-white border-gray-700' : `${SEVERITY_COLORS[s]}`}`}
                >{SEVERITY_LABELS[s]}</button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Result count */}
      {(sysFilter !== 'ALL' || sevFilter !== 'ALL' || axisFilter !== 'ALL') && (
        <p className="text-xs text-gray-500 mb-3">显示 {filtered.length} / {tags.length} 个标签</p>
      )}

      {/* Card Grid */}
      {filtered.length === 0 ? (
        <EmptyView text={EMPTY_MESSAGES.admin.configs} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(tag => <TagCard key={tag.id ?? tag.value} tag={tag} />)}
        </div>
      )}
      </>
      )}
    </div>
  );
};

export default AudienceTagsPage;
