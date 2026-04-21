/**
 * V1 纯前端聚合声明：
 * 本方案为纯前端聚合架构，仅用于验证“档案交互价值”，不作为长期架构依据。
 * V2 必须上后端聚合层（GET /health/{persona}/archive-events），将分组/关联/统计逻辑迁移到后端。
 * V1 适用范围：小规模 Pilot / 数据结构稳定 / 事件量 < 50。
 *
 * 已知限制：
 * 1. 章节分组基于 persona → 预设疾病 → 科室映射，不基于 ICD 主诊断码。
 * 2. 科室 ≠ 疾病，真实数据下可能出现章节误归。
 * 3. 关联提示为前端内存推测，统一标记“系统推测”。
 */
import { useEffect, useState } from 'react';
import {
  ensurePersonaSession,
  ExamReportData,
  getExamReports,
  getHealthAnalysis,
  HealthAnalysis,
  getLtcRecords,
  getMedicalRecords,
  getPatientReferrals,
  LtcRecordData,
  MedicalRecordData,
  ReferralData,
} from '../../api';
import { PersonaKey } from '../../types';
import { buildAssociations } from './buildAssociations';

export type ArchiveEventType =
  | 'outpatient'
  | 'inpatient'
  | 'chronic_special'
  | 'ltc'
  | 'exam'
  | 'referral'
  | 'caregap_closed';

export interface Association {
  ruleId: string;
  text: string;
  color: 'gray' | 'purple' | 'amber' | 'green' | 'blue' | 'red';
  confidence: 'inferred';
  priority: number;
}

export interface ArchiveEvent {
  id: string;
  type: ArchiveEventType;
  date: string;
  title: string;
  description: string;
  costInfo?: string;
  amount?: { total: number; pool: number; account: number; cash: number };
  ltcAmount?: { fund: number; self: number };
  department?: string;
  hospitalName?: string;
  caregiverName?: string;
  serviceType?: string;
  abnormalCount?: number;
  examSource?: string;
  referralStatus?: string;
  referralLane?: string;
  referralNo?: string;
  dataSource: string;
  rawDiseaseCode?: string;
  rawDrugNames?: string[];
  rawDepartment?: string;
  episodeKey: string;
  associations: Association[];
}

export interface ArchiveChapterData {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
  badge?: { text: string; color: string };
  events: ArchiveEvent[];
  chapterType: 'recent' | 'disease' | 'ltc' | 'exam' | 'general';
  ltcCycleSummary?: {
    cycleStart: string;
    cycleEnd: string;
    totalSessions: number;
    usedSessions: number;
    remainingSessions: number;
    fundTotal: number;
    selfTotal: number;
  };
}

export interface UseArchiveDataResult {
  chapters: ArchiveChapterData[];
  loading: boolean;
  loadingMore: boolean;
  error: string;
  hasMore: boolean;
  loadMore: () => void;
  summaryText: string;
  costSummary: { pool: number; personal: number; ltcFund: number };
  lastUpdated: string;
  storyStats: { completedCount: number; pendingCount: number };
}

const PERSONA_DISEASES: Record<string, { code: string; icon: string; name: string; depts: string[] }[]> = {
  li_father: [
    { code: 'V03', icon: '🧠', name: '脑卒中康复管理', depts: ['神经内科', '康复科'] },
    { code: 'V01', icon: '💊', name: '高血压日常管理', depts: ['心内科', '神经内科'] },
  ],
  li_mother: [
    { code: 'V02', icon: '💉', name: '糖尿病管理', depts: ['内分泌科'] },
    { code: 'V01', icon: '💊', name: '高血压日常管理', depts: ['心内科'] },
  ],
  li_main: [],
  li_wife: [],
  li_child: [],
};

const TYPE_PRIORITY: Record<string, number> = {
  inpatient: 1,
  referral: 2,
  chronic_special: 3,
  outpatient: 4,
  exam: 5,
  ltc: 6,
  caregap_closed: 7,
};

const REFERRAL_STATUS_LABEL: Record<string, string> = {
  pending: '待分流',
  routing: '分流中',
  direct_booking: '绿色直约',
  triaging: '黄色分诊',
  fast_tracked: '快速通道',
  advice_requested: '专家建议中',
  scheduled: '已预约',
  in_progress: '就诊中',
  specialist_done: '专科完成',
  closed: '已闭环',
};

const numberValue = (value: unknown): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const safeMonth = (iso: string | undefined | null): string => (iso ?? '').slice(0, 7) || 'unknown';
const ARCHIVE_PAGE_SIZE = 10;

export function useArchiveData(persona: PersonaKey): UseArchiveDataResult {
  const [chapters, setChapters] = useState<ArchiveChapterData[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [hasMore, setHasMore] = useState(false);
  const [summaryText, setSummaryText] = useState('');
  const [costSummary, setCostSummary] = useState({ pool: 0, personal: 0, ltcFund: 0 });
  const [lastUpdated, setLastUpdated] = useState('');
  const [storyStats, setStoryStats] = useState({ completedCount: 0, pendingCount: 0 });
  const [pages, setPages] = useState({ medical: 1, ltc: 1, exam: 1 });
  const [sourceHasMore, setSourceHasMore] = useState({ medical: false, ltc: false, exam: false });
  const [medicalRecords, setMedicalRecords] = useState<MedicalRecordData[]>([]);
  const [ltcRecords, setLtcRecords] = useState<LtcRecordData[]>([]);
  const [examRecords, setExamRecords] = useState<ExamReportData[]>([]);
  const [referrals, setReferrals] = useState<ReferralData[]>([]);
  const [healthAnalysis, setHealthAnalysis] = useState<HealthAnalysis | null>(null);
  const [ltcQuota, setLtcQuota] = useState<unknown>(null);

  useEffect(() => {
    setPages({ medical: 1, ltc: 1, exam: 1 });
    setSourceHasMore({ medical: false, ltc: false, exam: false });
    setMedicalRecords([]);
    setLtcRecords([]);
    setExamRecords([]);
    setReferrals([]);
    setHealthAnalysis(null);
    setLtcQuota(null);
    setHasMore(false);
  }, [persona]);

  useEffect(() => {
    let alive = true;
    const isInitialLoad = pages.medical === 1 && pages.ltc === 1 && pages.exam === 1;
    if (isInitialLoad) {
      setLoading(true);
    } else {
      setLoadingMore(true);
    }
    setError('');

    // session 失败不阻塞数据加载——用现有 token 继续尝试，mock fallback 兜底
    ensurePersonaSession(persona).catch(() => {}).then(() => Promise.all([
      getMedicalRecords(persona, pages.medical, ARCHIVE_PAGE_SIZE).catch(() => null),
      getLtcRecords(persona, pages.ltc, ARCHIVE_PAGE_SIZE).catch(() => null),
      getExamReports(persona, pages.exam, ARCHIVE_PAGE_SIZE).catch(() => null),
      getPatientReferrals(persona).catch(() => [] as ReferralData[]),
      getHealthAnalysis(persona).catch(() => null),
    ]))
      .then(([medData, ltcData, examData, referrals, healthAnalysis]) => {
        if (!alive) return;
        const allEvents: ArchiveEvent[] = [];

        // Mock fallback: 当后端无数据时用前端 mock 兜底（和旧 RecordsTab 保持一致）
        const mergedMedical = medData
          ? (pages.medical === 1 ? medData.records : dedupeById([...medicalRecords, ...medData.records]))
          : (pages.medical === 1 ? (MOCK_MEDICAL[persona] ?? []) : medicalRecords);
        const mergedLtc = ltcData
          ? (pages.ltc === 1 ? ltcData.records : dedupeById([...ltcRecords, ...ltcData.records]))
          : (pages.ltc === 1 ? (persona === 'li_father' ? MOCK_LTC : []) : ltcRecords);
        const mergedExam = examData
          ? (pages.exam === 1 ? examData.records : dedupeById([...examRecords, ...examData.records]))
          : (pages.exam === 1 ? (MOCK_EXAM[persona] ?? []) : examRecords);

        setMedicalRecords(mergedMedical);
        setLtcRecords(mergedLtc);
        setExamRecords(mergedExam);
        setReferrals(referrals ?? []);
        setHealthAnalysis(healthAnalysis);
        setLtcQuota(ltcData?.quota ?? null);

        const nextHasMore = {
          medical: Boolean(medData?.hasMore),
          ltc: Boolean(ltcData?.hasMore),
          exam: Boolean(examData?.hasMore),
        };
        setSourceHasMore(nextHasMore);
        setHasMore(nextHasMore.medical || nextHasMore.ltc || nextHasMore.exam);

        mergedMedical.forEach((record: MedicalRecordData) => {
          const type: ArchiveEventType = record.visitType === 'inpatient'
            ? 'inpatient'
            : record.visitType === 'chronic_special'
              ? 'chronic_special'
              : 'outpatient';
          const costInfo = record.visitType === 'chronic_special'
            ? '门慢特结算'
            : record.visitType === 'inpatient'
              ? '住院结算'
              : numberValue(record.accountPaid) > 0 && numberValue(record.cashPaid) === 0
                ? '个账支付'
                : '门诊统筹';
          allEvents.push({
            id: `med-${record.id}`,
            type,
            date: record.visitDate,
            title: `${record.department || '综合门诊'} · ${record.diagnosis || '未标注诊断'}`,
            description: `${record.hospitalName || '未知机构'}，${type === 'chronic_special' ? '门慢特结算' : type === 'inpatient' ? '住院结算' : '门诊统筹'}`,
            costInfo,
            amount: {
              total: numberValue(record.totalCost),
              pool: numberValue(record.poolPaid),
              account: numberValue(record.accountPaid),
              cash: numberValue(record.cashPaid),
            },
            department: record.department,
            hospitalName: record.hospitalName,
            dataSource: '医保结算记录',
            rawDepartment: record.department,
            episodeKey: `${persona}-${record.department || 'general'}-${safeMonth(record.visitDate)}`,
            associations: [],
          });
        });

        mergedLtc.forEach((record: LtcRecordData) => {
          allEvents.push({
            id: `ltc-${record.id}`,
            type: 'ltc',
            date: record.serviceDate,
            title: `${record.serviceType} · ${record.caregiverName}`,
            description: `服务项目：${record.serviceType} · 时长 ${numberValue(record.durationHours) || 1} 小时`,
            serviceType: record.serviceType,
            caregiverName: record.caregiverName,
            ltcAmount: {
              fund: numberValue(record.fundPaid),
              self: numberValue(record.personalPaid),
            },
            dataSource: '长护服务记录',
            episodeKey: `${persona}-ltc-${safeMonth(record.serviceDate)}`,
            associations: [],
          });
        });

        mergedExam.forEach((record: ExamReportData) => {
          allEvents.push({
            id: `exam-${record.id}`,
            type: 'exam',
            date: record.examDate,
            title: `${record.source.includes('社区') ? '社区' : record.source.includes('学校') ? '学校' : '个人'}体检`,
            description: record.summary,
            abnormalCount: numberValue(record.abnormalCount),
            examSource: record.source,
            dataSource: record.source,
            episodeKey: `${persona}-exam-${safeMonth(record.examDate)}`,
            associations: [],
          });
        });

        (referrals ?? []).forEach((record: ReferralData) => {
          const lane = record.lane === 'RED' ? '红通' : record.lane === 'YELLOW' ? '黄色' : record.lane === 'GREEN' ? '绿色' : '转诊';
          allEvents.push({
            id: `ref-${record.id}`,
            type: 'referral',
            date: (record.createdAt ?? '').substring(0, 10),
            title: `转诊${record.targetDepartment ?? '专科'} → ${REFERRAL_STATUS_LABEL[record.status] ?? record.status}`,
            description: `家医安排 → ${lane}通道`,
            referralStatus: record.status,
            referralLane: record.lane ?? undefined,
            referralNo: record.referralNo,
            rawDepartment: record.targetDepartment ?? undefined,
            dataSource: '转诊中心',
            episodeKey: `${persona}-${record.targetDepartment || 'referral'}-${safeMonth(record.createdAt)}`,
            associations: [],
          });
        });

        allEvents.sort((a, b) => b.date.localeCompare(a.date));
        allEvents.forEach(event => {
          event.associations = buildAssociations(event, allEvents)
            .sort((a, b) => a.priority - b.priority)
            .slice(0, 2);
        });

        const built = buildChapters(allEvents, persona, ltcData?.quota ?? ltcQuota, healthAnalysis?.diseases?.length ?? 0);
        setChapters(built.chapters);
        setSummaryText(built.summaryText);
        setCostSummary(built.costSummary);
        setStoryStats(built.storyStats);
        setLastUpdated(new Date().toLocaleString('zh-CN'));
      })
      .catch(err => {
        if (!alive) return;
        setError(err?.message ?? '加载失败');
      })
      .finally(() => {
        if (alive) {
          setLoading(false);
          setLoadingMore(false);
        }
      });

    return () => {
      alive = false;
    };
  }, [persona, pages.medical, pages.ltc, pages.exam]);

  const loadMore = () => {
    if (loadingMore || !hasMore) return;
    setPages(prev => ({
      medical: sourceHasMore.medical ? prev.medical + 1 : prev.medical,
      ltc: sourceHasMore.ltc ? prev.ltc + 1 : prev.ltc,
      exam: sourceHasMore.exam ? prev.exam + 1 : prev.exam,
    }));
  };

  return { chapters, loading, loadingMore, error, hasMore, loadMore, summaryText, costSummary, lastUpdated, storyStats };
}

function dedupeById<T extends { id: number }>(records: T[]): T[] {
  const seen = new Set<number>();
  return records.filter(record => {
    if (seen.has(record.id)) return false;
    seen.add(record.id);
    return true;
  });
}

function buildChapters(
  allEvents: ArchiveEvent[],
  persona: PersonaKey,
  ltcQuota: unknown,
  diseaseCount: number,
): {
  chapters: ArchiveChapterData[];
  summaryText: string;
  costSummary: { pool: number; personal: number; ltcFund: number };
  storyStats: { completedCount: number; pendingCount: number };
} {
  const now = Date.now();
  const thirtyDaysAgo = new Date(now - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const recentEvents = allEvents.filter(event => event.date >= thirtyDaysAgo);
  const recentChapter: ArchiveChapterData = {
    id: 'recent',
    icon: '🕒',
    title: '最近动态',
    subtitle: `${recentEvents.length} 条近 30 天记录`,
    events: recentEvents,
    chapterType: 'recent',
  };

  const medEvents = allEvents.filter(event => ['outpatient', 'inpatient', 'chronic_special'].includes(event.type));
  const ltcEvents = allEvents.filter(event => event.type === 'ltc');
  const examEvents = allEvents.filter(event => event.type === 'exam');
  const refEvents = allEvents.filter(event => event.type === 'referral');

  const diseaseResult = buildDiseaseChapters(persona, medEvents, refEvents);
  const ltcChapter = buildLtcChapter(ltcEvents, ltcQuota);
  const examAbnormalCount = examEvents.reduce((sum, event) => sum + (event.abnormalCount ?? 0), 0);
  const examChapter: ArchiveChapterData = {
    id: 'exam',
    icon: '📋',
    title: '体检与筛查',
    subtitle: `${examEvents.length} 份报告`,
    badge: examEvents.length === 0
      ? { text: '暂无报告', color: 'slate' }
      : examAbnormalCount > 0
        ? { text: `${examAbnormalCount} 项异常`, color: 'red' }
        : { text: '正常', color: 'green' },
    events: examEvents,
    chapterType: 'exam',
  };

  const generalEvents = medEvents.filter(event => !diseaseResult.assignedIds.has(event.id));
  const generalChapter: ArchiveChapterData | null = {
    id: 'general',
    icon: '🏥',
    title: '日常就医',
    subtitle: `${generalEvents.length} 条记录`,
    events: generalEvents,
    chapterType: 'general',
  };

  const chapters: ArchiveChapterData[] = [recentChapter, ...diseaseResult.chapters];
  if (ltcChapter) chapters.push(ltcChapter);
  chapters.push(examChapter);
  chapters.push(generalChapter);

  const inpatientCount = medEvents.filter(event => event.type === 'inpatient').length;
  const outpatientCount = medEvents.filter(event => event.type !== 'inpatient').length;
  const summaryText = `近 6 个月${diseaseCount > 0 ? `重点跟踪 ${diseaseCount} 类健康问题，` : ''}${inpatientCount > 0 ? `经历 ${inpatientCount} 次住院、` : ''}${outpatientCount} 次门诊${ltcEvents.length > 0 ? `、${ltcEvents.length} 次长护上门` : ''}${refEvents.length > 0 ? `、${refEvents.length} 条转诊` : ''}。`;
  const pool = medEvents.reduce((sum, event) => sum + (event.amount?.pool ?? 0), 0);
  const personal = medEvents.reduce((sum, event) => sum + (event.amount?.account ?? 0) + (event.amount?.cash ?? 0), 0);
  const ltcFund = ltcEvents.reduce((sum, event) => sum + (event.ltcAmount?.fund ?? 0), 0);
  const completedCount = allEvents.filter(event => event.type === 'referral' ? event.referralStatus === 'closed' : true).length;
  const pendingCount = refEvents.filter(event => event.referralStatus && !['closed', 'completed'].includes(event.referralStatus)).length
    + examEvents.filter(event => (event.abnormalCount ?? 0) > 0).length;

  return {
    chapters,
    summaryText,
    costSummary: { pool, personal, ltcFund },
    storyStats: { completedCount, pendingCount },
  };
}

function buildDiseaseChapters(
  persona: PersonaKey,
  medEvents: ArchiveEvent[],
  refEvents: ArchiveEvent[],
): { chapters: ArchiveChapterData[]; assignedIds: Set<string> } {
  const diseases = PERSONA_DISEASES[persona] ?? [];
  const chapters: ArchiveChapterData[] = [];
  const assignedIds = new Set<string>();

  diseases.forEach(disease => {
    const matched = [
      ...medEvents.filter(event => disease.depts.some(dept => event.rawDepartment?.includes(dept)) && !assignedIds.has(event.id)),
      ...refEvents.filter(event => disease.depts.some(dept => event.rawDepartment?.includes(dept)) && !assignedIds.has(event.id)),
    ].sort((a, b) => {
      const pA = TYPE_PRIORITY[a.type] ?? 99;
      const pB = TYPE_PRIORITY[b.type] ?? 99;
      if (pA !== pB) return pA - pB;
      return b.date.localeCompare(a.date);
    });

    matched.forEach(event => assignedIds.add(event.id));
    if (matched.length === 0) return;

    const hasRecent = matched.some(event => Date.now() - new Date(event.date).getTime() < 90 * 24 * 60 * 60 * 1000);
    chapters.push({
      id: `disease-${disease.code}`,
      icon: disease.icon,
      title: disease.name,
      subtitle: `${matched.length} 条记录`,
      badge: hasRecent ? { text: '进展中', color: 'green' } : { text: '稳定', color: 'blue' },
      events: matched,
      chapterType: 'disease',
    });
  });

  return { chapters, assignedIds };
}

function buildLtcChapter(
  ltcEvents: ArchiveEvent[],
  quota: unknown,
): ArchiveChapterData | null {
  if (ltcEvents.length === 0) return null;

  const fundTotal = ltcEvents.reduce((sum, event) => sum + (event.ltcAmount?.fund ?? 0), 0);
  const selfTotal = ltcEvents.reduce((sum, event) => sum + (event.ltcAmount?.self ?? 0), 0);
  const q = quota as { totalSessions?: number; usedSessions?: number; remainingSessions?: number } | null;

  return {
    id: 'ltc',
    icon: '🏥',
    title: '长护服务全记录',
    subtitle: `本周期 ${ltcEvents.length} 次 · 基金 ¥${fundTotal.toLocaleString()} · 自付 ¥${selfTotal.toLocaleString()}`,
    badge: q?.remainingSessions != null ? { text: `剩余 ${q.remainingSessions} 次`, color: 'purple' } : undefined,
    events: ltcEvents,
    chapterType: 'ltc',
    ltcCycleSummary: q ? {
      cycleStart: '本月 1 日',
      cycleEnd: '本月末',
      totalSessions: q.totalSessions ?? 0,
      usedSessions: q.usedSessions ?? 0,
      remainingSessions: q.remainingSessions ?? 0,
      fundTotal,
      selfTotal,
    } : ltcEvents.length > 0 ? {
      cycleStart: '本月 1 日',
      cycleEnd: '本月末',
      totalSessions: 5,
      usedSessions: ltcEvents.length,
      remainingSessions: Math.max(0, 5 - ltcEvents.length),
      fundTotal,
      selfTotal,
    } : undefined,
  };
}

// ── Mock fallback data（和旧 RecordsTab 一致，后端无数据时兜底）────

// Mock 日期用相对计算，保证"最近动态"30天窗口始终有内容
function recentDate(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().substring(0, 10);
}

const MOCK_MEDICAL: Record<string, MedicalRecordData[]> = {
  li_father: [
    { id: 1, visitDate: recentDate(4), visitType: 'chronic_special', department: '神经内科', diagnosis: '脑卒中后遗症门慢特取药', hospitalName: '社区卫生服务中心', totalCost: 520, poolPaid: 416, accountPaid: 0, cashPaid: 104 } as any,
    { id: 2, visitDate: recentDate(11), visitType: 'outpatient', department: '康复科', diagnosis: '康复科复诊评估（头部MRI复查）', hospitalName: '市第一人民医院', totalCost: 860, poolPaid: 688, accountPaid: 0, cashPaid: 172 } as any,
    { id: 3, visitDate: recentDate(19), visitType: 'chronic_special', department: '心血管内科', diagnosis: '高血压门慢特取药', hospitalName: '社区卫生服务中心', totalCost: 380, poolPaid: 304, accountPaid: 0, cashPaid: 76 } as any,
    { id: 4, visitDate: recentDate(60), visitType: 'inpatient', department: '康复科', diagnosis: '脑梗死恢复期康复住院7天', hospitalName: '市第一人民医院', totalCost: 8500, poolPaid: 6800, accountPaid: 1200, cashPaid: 500 } as any,
    { id: 9, visitDate: recentDate(75), visitType: 'chronic_special', department: '神经内科', diagnosis: '慢病复诊取药', hospitalName: '社区卫生服务中心', totalCost: 240, poolPaid: 168, accountPaid: 72, cashPaid: 0 } as any,
  ],
  li_mother: [
    { id: 5, visitDate: recentDate(6), visitType: 'chronic_special', department: '内分泌科', diagnosis: '2型糖尿病随访取药（二甲双胍+达格列净）', hospitalName: '社区卫生服务中心', totalCost: 420, poolPaid: 336, accountPaid: 0, cashPaid: 84 } as any,
    { id: 10, visitDate: recentDate(22), visitType: 'outpatient', department: '内分泌科', diagnosis: '糖尿病专科复诊（HbA1c复查）', hospitalName: '市第一人民医院', totalCost: 380, poolPaid: 304, accountPaid: 0, cashPaid: 76 } as any,
  ],
  li_main: [
    { id: 6, visitDate: recentDate(14), visitType: 'outpatient', department: '心血管内科', diagnosis: '高血压待查复诊', hospitalName: '市第一人民医院', totalCost: 320, poolPaid: 0, accountPaid: 320, cashPaid: 0 } as any,
  ],
  li_wife: [
    { id: 7, visitDate: recentDate(45), visitType: 'outpatient', department: '妇科', diagnosis: '年度TCT/HPV筛查', hospitalName: '市第一人民医院', totalCost: 450, poolPaid: 0, accountPaid: 450, cashPaid: 0 } as any,
  ],
  li_child: [
    { id: 8, visitDate: recentDate(35), visitType: 'outpatient', department: '眼科', diagnosis: '视力检查', hospitalName: '市第一人民医院', totalCost: 180, poolPaid: 0, accountPaid: 0, cashPaid: 180 } as any,
  ],
};

const MOCK_LTC: LtcRecordData[] = [
  { id: 1, serviceDate: recentDate(2), serviceType: '居家护理（康复训练）', caregiverName: '刘康复师', fundPaid: 81, personalPaid: 9, status: 'confirmed' } as any,
  { id: 2, serviceDate: recentDate(6), serviceType: '居家护理（基础生活照料）', caregiverName: '张护士', fundPaid: 81, personalPaid: 9, status: 'confirmed' } as any,
  { id: 3, serviceDate: recentDate(10), serviceType: '居家护理（医疗照护）', caregiverName: '李护工', fundPaid: 81, personalPaid: 9, status: 'confirmed' } as any,
  { id: 4, serviceDate: recentDate(16), serviceType: '居家护理（基础生活照料）', caregiverName: '张护士', fundPaid: 81, personalPaid: 9, status: 'confirmed' } as any,
];

const MOCK_EXAM: Record<string, ExamReportData[]> = {
  li_father: [{ id: 1, examDate: recentDate(27), source: '社区老年人体检', summary: '血压142/88（偏高），LDL 3.8（偏高），脑梗恢复期，建议复查血脂', abnormalCount: 2 } as any],
  li_mother: [{ id: 2, examDate: recentDate(50), source: '社区老年人体检', summary: '血糖偏高，HbA1c 8.2%，建议调整用药方案', abnormalCount: 2 } as any],
  li_main: [{ id: 3, examDate: recentDate(60), source: '个人上传', summary: '血脂/尿酸轻微偏高', abnormalCount: 2 } as any],
  li_wife: [{ id: 4, examDate: recentDate(45), source: '个人上传', summary: '各项指标基本正常', abnormalCount: 0 } as any],
  li_child: [{ id: 5, examDate: recentDate(90), source: '学校体检', summary: '左眼视力0.8，建议关注近视', abnormalCount: 1 } as any],
};
