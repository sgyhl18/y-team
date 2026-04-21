# 参保人端"健康档案"Tab 实施计划（v1.1 审核修订版）

> **For Claude / Codex:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 将参保人端"记录 Tab"（3 个割裂的费用流水）改造为"档案 Tab"——一本按健康主题组织的、有因果关联的、嵌入下一步行动的个人健康故事书。

**Architecture:** 纯前端改造，不新增后端接口。复用现有 5 个 API（getMedicalRecords / getLtcRecords / getExamReports / getPatientReferrals / getHealthAnalysis），前端聚合分组+排序+关联匹配。新建 `ArchiveTab.tsx` 替代 `RecordsTab.tsx`，拆分子组件 `ArchiveStoryCard.tsx`（摘要卡）、`ArchiveChapter.tsx`（章节手风琴）、`ArchiveEventCard.tsx`（统一事件卡片）。

**Tech Stack:** React 19 + TypeScript + Tailwind CSS + Vite。无新依赖。

**设计文档:** `docs/plans/2026-04-16-archive-tab-design.md`（V1.0 Final，426 行）
**HTML 原型:** `docs/prototypes/archive-tab-prototype.html`

---

### ⚠️ V1 架构声明（审核修订 — 必须在代码顶部注释）

> **本方案为纯前端聚合架构，仅用于验证"档案交互价值"。不作为长期架构依据。**
> V2 必须上后端聚合层（`GET /health/{persona}/archive-events`），将分组/关联/统计逻辑迁移到后端。
> 前端在 V1 中承担了数据归一化、章节分组、关联推理、成本汇总——这些本应属于后端规则引擎/数据中台层。
> V1 适用范围：小规模 Pilot / 数据结构稳定 / 事件量 < 50。不适用于全市推广或医保局正式系统。

**请在 `ArchiveTab.tsx` 和 `useArchiveData.ts` 文件顶部加上此声明注释。**

---

### ⚠️ V1 已知限制（审核修订 — 必须文档化）

> 1. 章节分组基于 `persona → 预设疾病 → 科室映射`（硬编码），不基于 ICD 主诊断码。真实数据接入后需改为 `disease_queue.disease_code + ICD` 驱动分组。
> 2. 科室 ≠ 疾病（心内科可能是高血压/冠心病/心衰/房颤），V1 的科室匹配在真实数据下可能错归章节。
> 3. 关联提示为前端内存推测（标记"系统推测"），非后端确认关联，存在误关联风险。

---

**编码规范：**
1. Mock fallback 必须与真实接口返回结构完全一致
2. 事件卡片统一骨架，按事件类型字段映射填充
3. 关联提示在 `useArchiveData` hook 中预计算（不在 render 时计算），标记"系统推测"，每张卡片**最多显示 2 条**，按优先级排序
4. 不引入任何后端改动，不新增 API
5. `ArchiveEventCard` 是**纯展示组件**——不做任何计算，只读 `event.associations` 渲染
6. 每个 ArchiveEvent 必须有 `episodeKey` 字段（`${persona}-${department}-${YYYY-MM}`），关联匹配优先用 episodeKey

---

## Task 1: types.ts + App.tsx — Tab 改名

**Files:**
- Modify: `frontend/types.ts:1`
- Modify: `frontend/App.tsx:8,81,176`

**Step 1: 修改 types.ts**

```typescript
// frontend/types.ts line 1
// 改 'records' → 'archive'
export type MainTab = 'overview' | 'health' | 'guarantee' | 'archive' | 'mine';
```

**Step 2: 修改 App.tsx**

```typescript
// line 8: 改 import
import ArchiveTab from './components/ArchiveTab';

// line 81: 改 case
case 'archive': return '我的健康档案';

// line 176: 改渲染
{currentTab === 'archive' && <ArchiveTab persona={activePersona} onNavigatePage={setCurrentPage} />}
```

同时搜索 App.tsx 中所有 `'records'` 字符串（底部 tab 栏的 onClick / className / 图标），全部替换为 `'archive'`。底部 tab 标签文字从"记录"改为"档案"。

**Step 3: 创建空的 ArchiveTab.tsx**

```typescript
// frontend/components/ArchiveTab.tsx
import React from 'react';
import { PersonaKey, Page } from '../types';

interface ArchiveTabProps {
  persona: PersonaKey;
  onNavigatePage?: (page: Page) => void;
}

const ArchiveTab: React.FC<ArchiveTabProps> = ({ persona, onNavigatePage }) => {
  return (
    <div className="h-full bg-gray-50 flex flex-col items-center justify-center">
      <p className="text-lg font-black text-gray-400">档案 Tab 开发中</p>
      <p className="text-sm text-gray-300 mt-2">{persona}</p>
    </div>
  );
};

export default ArchiveTab;
```

**Step 4: 验证**

```bash
cd frontend && npx tsc --noEmit 2>&1 | grep -E "types.ts|App.tsx|ArchiveTab" | head -10
```

预期：无新增 TS 错误（`RecordsTab.tsx` 仍保留但不再被 import，后续 Task 删除）。

**Step 5: Commit**

```bash
git add frontend/types.ts frontend/App.tsx frontend/components/ArchiveTab.tsx
git commit -m "refactor: rename records tab to archive tab (skeleton)"
```

---

## Task 2: 数据聚合层 — useArchiveData hook

**Files:**
- Create: `frontend/components/archive/useArchiveData.ts`

**Step 1: 定义统一事件类型**

```typescript
// frontend/components/archive/useArchiveData.ts

import { useState, useEffect } from 'react';
import {
  getMedicalRecords, getLtcRecords, getExamReports,
  getPatientReferrals, ensurePersonaSession,
  MedicalRecordData, LtcRecordData, ExamReportData, ReferralData,
} from '../../api';
import { PersonaKey } from '../../types';

// 统一事件类型（六种事件归一化）
export type ArchiveEventType = 'outpatient' | 'inpatient' | 'chronic_special' | 'ltc' | 'exam' | 'referral' | 'caregap_closed';

export interface Association {
  ruleId: string;                  // R1-R9
  text: string;
  color: 'gray' | 'purple' | 'amber' | 'green' | 'blue' | 'red';
  confidence: 'inferred';          // V1 全部为系统推测
  priority: number;                // 数字越小越优先
}

export interface ArchiveEvent {
  id: string;
  type: ArchiveEventType;
  date: string;                    // ISO date for sorting
  title: string;
  description: string;             // L1 模板拼接
  costInfo?: string;
  amount?: { total: number; pool: number; account: number; cash: number };
  ltcAmount?: { fund: number; self: number };
  // 类型特有字段
  department?: string;
  hospitalName?: string;
  caregiverName?: string;
  serviceType?: string;
  abnormalCount?: number;
  examSource?: string;
  referralStatus?: string;
  referralLane?: string;
  referralNo?: string;
  // 数据来源标签
  dataSource: string;
  // 原始数据引用（关联匹配用）
  rawDiseaseCode?: string;
  rawDrugNames?: string[];
  rawDepartment?: string;
  // v1.1 审核修订：弱语义分组键
  episodeKey: string;              // ${persona}-${department|'general'}-${YYYY-MM}，关联匹配优先用此字段
  // v1.1 审核修订：关联提示预计算（在 hook 中算好，EventCard 纯展示）
  associations: Association[];     // 最多 2 条，按 priority 升序
}

// 章节定义
export interface ArchiveChapterData {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
  badge?: { text: string; color: string };
  events: ArchiveEvent[];
  chapterType: 'recent' | 'disease' | 'ltc' | 'exam' | 'general';
  // 长护周期摘要（仅 ltc 章节）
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
  error: string;
  summaryText: string;
  costSummary: { pool: number; personal: number; ltcFund: number };
  lastUpdated: string;
}
```

**Step 2: 数据加载 + 归一化**

在同一文件中继续：

```typescript
export function useArchiveData(persona: PersonaKey): UseArchiveDataResult {
  const [chapters, setChapters] = useState<ArchiveChapterData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [summaryText, setSummaryText] = useState('');
  const [costSummary, setCostSummary] = useState({ pool: 0, personal: 0, ltcFund: 0 });
  const [lastUpdated, setLastUpdated] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');

    Promise.all([
      getMedicalRecords(persona).catch(() => null),
      getLtcRecords(persona).catch(() => null),
      getExamReports(persona).catch(() => null),
      ensurePersonaSession(persona).then(() => getPatientReferrals(persona)).catch(() => []),
    ]).then(([medData, ltcData, examData, referrals]) => {
      // 归一化全部事件
      const allEvents: ArchiveEvent[] = [];

      // 门诊/住院
      if (medData?.records) {
        medData.records.forEach((r: MedicalRecordData) => {
          allEvents.push({
            id: `med-${r.id}`,
            type: r.visitType === 'inpatient' ? 'inpatient'
                : r.visitType === 'chronic_special' ? 'chronic_special'
                : 'outpatient',
            date: r.visitDate,
            title: `${r.department} · ${r.diagnosis}`,
            description: `${r.hospitalName}，${r.visitType === 'chronic_special' ? '门慢特结算' : r.visitType === 'inpatient' ? '住院结算' : '门诊统筹'}`,
            costInfo: r.visitType === 'chronic_special' ? '门慢特结算' : r.visitType === 'inpatient' ? '住院结算' : r.accountPaid > 0 && r.cashPaid === 0 ? '个账支付' : '门诊统筹',
            amount: { total: Number(r.totalCost), pool: Number(r.poolPaid), account: Number(r.accountPaid), cash: Number(r.cashPaid) },
            department: r.department,
            hospitalName: r.hospitalName,
            dataSource: '医保结算记录',
            rawDepartment: r.department,
            episodeKey: `${persona}-${r.department || 'general'}-${r.visitDate.substring(0, 7)}`,
            associations: [],  // 后续填充
          });
        });
      }

      // 长护
      if (ltcData?.records) {
        ltcData.records.forEach((r: LtcRecordData) => {
          allEvents.push({
            id: `ltc-${r.id}`,
            type: 'ltc',
            date: r.serviceDate,
            title: `${r.serviceType} · ${r.caregiverName}`,
            description: `服务项目：${r.serviceType} · 时长 1 小时`,
            serviceType: r.serviceType,
            caregiverName: r.caregiverName,
            ltcAmount: { fund: Number(r.fundPaid), self: Number(r.personalPaid) },
            dataSource: '长护服务记录',
            episodeKey: `${persona}-ltc-${r.serviceDate.substring(0, 7)}`,
            associations: [],
          });
        });
      }

      // 体检
      if (examData) {
        examData.forEach((r: ExamReportData) => {
          allEvents.push({
            id: `exam-${r.id}`,
            type: 'exam',
            date: r.examDate,
            title: `${r.source.includes('社区') ? '社区' : r.source.includes('学校') ? '学校' : '个人'}体检`,
            description: r.summary,
            abnormalCount: r.abnormalCount,
            examSource: r.source,
            dataSource: r.source,
            episodeKey: `${persona}-exam-${r.examDate.substring(0, 7)}`,
            associations: [],
          });
        });
      }

      // 转诊
      if (referrals) {
        referrals.forEach((r: ReferralData) => {
          const statusLabel: Record<string, string> = {
            pending: '待分流', routing: '分流中', scheduled: '已预约',
            in_progress: '就诊中', specialist_done: '专科完成', closed: '已闭环',
          };
          allEvents.push({
            id: `ref-${r.id}`,
            type: 'referral',
            date: r.createdAt.substring(0, 10),
            title: `转诊${r.targetDepartment ?? '专科'} → ${statusLabel[r.status] ?? r.status}`,
            description: `家医安排 → ${r.lane === 'RED' ? '红通' : r.lane === 'YELLOW' ? '黄色' : '绿色'}通道`,
            referralStatus: r.status,
            referralLane: r.lane ?? undefined,
            referralNo: r.referralNo,
            rawDepartment: r.targetDepartment ?? undefined,
            dataSource: '转诊中心',
            episodeKey: `${persona}-${r.targetDepartment || 'referral'}-${r.createdAt.substring(0, 7)}`,
            associations: [],
          });
        });
      }

      // 按日期倒序
      allEvents.sort((a, b) => b.date.localeCompare(a.date));

      // 分组成章节
      const built = buildChapters(allEvents, persona, ltcData);
      setChapters(built.chapters);
      setSummaryText(built.summaryText);
      setCostSummary(built.costSummary);
      setLastUpdated(new Date().toLocaleString('zh-CN'));
    }).catch(err => {
      setError(err?.message ?? '加载失败');
    }).finally(() => {
      setLoading(false);
    });
  }, [persona]);

  return { chapters, loading, error, summaryText, costSummary, lastUpdated };
}
```

**Step 3: 章节构建函数**

在同一文件中继续：

```typescript
function buildChapters(
  allEvents: ArchiveEvent[],
  persona: PersonaKey,
  ltcData: any,
): { chapters: ArchiveChapterData[]; summaryText: string; costSummary: { pool: number; personal: number; ltcFund: number } } {
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString().substring(0, 10);

  // ① 最近动态（最近 30 天，全类型混排）
  const recentEvents = allEvents.filter(e => e.date >= thirtyDaysAgo);
  const recentChapter: ArchiveChapterData = {
    id: 'recent',
    icon: '🕒',
    title: '最近动态',
    subtitle: `${recentEvents.length} 条近 30 天记录`,
    events: recentEvents,
    chapterType: 'recent',
  };

  // 分离各类型事件用于分组
  const medEvents = allEvents.filter(e => ['outpatient', 'inpatient', 'chronic_special'].includes(e.type));
  const ltcEvents = allEvents.filter(e => e.type === 'ltc');
  const examEvents = allEvents.filter(e => e.type === 'exam');
  const refEvents = allEvents.filter(e => e.type === 'referral');

  // ② 疾病章节（按 persona 的已知疾病生成）
  const diseaseChapters = buildDiseaseChapters(persona, medEvents, refEvents);

  // ③ 长护章节
  const ltcChapter = buildLtcChapter(ltcEvents, ltcData);

  // ④ 体检章节
  const examChapter: ArchiveChapterData = {
    id: 'exam',
    icon: '📋',
    title: '体检与筛查',
    subtitle: `${examEvents.length} 份报告`,
    badge: examEvents.some(e => (e.abnormalCount ?? 0) > 0)
      ? { text: `${examEvents.reduce((s, e) => s + (e.abnormalCount ?? 0), 0)} 项异常`, color: 'red' }
      : { text: '正常', color: 'green' },
    events: examEvents,
    chapterType: 'exam',
  };

  // ⑤ 日常就医（兜底：未被疾病章节吸收的门诊）
  // v1.1 审核修订：关联提示预计算（在返回前为每个事件算好 associations）
  // 注意：这里调 buildAssociations，import from './buildAssociations'
  // 每个事件最多 2 条关联，按优先级排序
  const allEventsFlat = [...allEvents]; // 完整事件列表用于 cross-matching
  allEvents.forEach(event => {
    event.associations = buildAssociations(event, allEventsFlat)
      .sort((a, b) => a.priority - b.priority)
      .slice(0, 2);
  });

  const assignedIds = new Set(diseaseChapters.flatMap(c => c.events.map(e => e.id)));
  const generalEvents = medEvents.filter(e => !assignedIds.has(e.id));
  const generalChapter: ArchiveChapterData | null = generalEvents.length > 0 ? {
    id: 'general',
    icon: '🏥',
    title: '日常就医',
    subtitle: `${generalEvents.length} 条记录`,
    events: generalEvents,
    chapterType: 'general',
  } : null;

  // 组装
  const chapters: ArchiveChapterData[] = [recentChapter];
  chapters.push(...diseaseChapters);
  if (ltcChapter) chapters.push(ltcChapter);
  chapters.push(examChapter);
  if (generalChapter) chapters.push(generalChapter);

  // 摘要文案
  const inpatientCount = medEvents.filter(e => e.type === 'inpatient').length;
  const outpatientCount = medEvents.filter(e => e.type !== 'inpatient').length;
  const summaryText = `近 6 个月${inpatientCount > 0 ? `经历 ${inpatientCount} 次住院、` : ''}${outpatientCount} 次门诊${ltcEvents.length > 0 ? `、${ltcEvents.length} 次长护上门` : ''}${refEvents.length > 0 ? `、${refEvents.length} 条转诊` : ''}。`;

  // 费用汇总
  const pool = medEvents.reduce((s, e) => s + (e.amount?.pool ?? 0), 0);
  const personal = medEvents.reduce((s, e) => s + (e.amount?.account ?? 0) + (e.amount?.cash ?? 0), 0);
  const ltcFund = ltcEvents.reduce((s, e) => s + (e.ltcAmount?.fund ?? 0), 0);

  return { chapters, summaryText, costSummary: { pool, personal, ltcFund } };
}

// 疾病章节构建（按 persona 已知病种）
function buildDiseaseChapters(
  persona: PersonaKey,
  medEvents: ArchiveEvent[],
  refEvents: ArchiveEvent[],
): ArchiveChapterData[] {
  // persona → 病种映射（来自 CLAUDE.md persona keys + disease_queue）
  const personaDiseases: Record<string, { code: string; icon: string; name: string; depts: string[] }[]> = {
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

  // v1.1 审核修订：事件归章优先级（冲突时高优先级类型优先决定归属）
  const TYPE_PRIORITY: Record<string, number> = {
    inpatient: 1, referral: 2, chronic_special: 3, outpatient: 4, exam: 5, ltc: 6, caregap_closed: 7,
  };

  const diseases = personaDiseases[persona] ?? [];
  const chapters: ArchiveChapterData[] = [];
  const assignedIds = new Set<string>();

  for (const disease of diseases) {
    const matched = [
      ...medEvents.filter(e => disease.depts.some(d => e.rawDepartment?.includes(d)) && !assignedIds.has(e.id)),
      ...refEvents.filter(e => disease.depts.some(d => e.rawDepartment?.includes(d)) && !assignedIds.has(e.id)),
    ]
    // v1.1: 先按事件类型优先级排序（住院 > 转诊 > 门慢特 > 门急诊），再按日期倒序
    .sort((a, b) => {
      const pA = TYPE_PRIORITY[a.type] ?? 99;
      const pB = TYPE_PRIORITY[b.type] ?? 99;
      if (pA !== pB) return pA - pB;
      return b.date.localeCompare(a.date);
    });

    matched.forEach(e => assignedIds.add(e.id));

    if (matched.length > 0) {
      const hasRecent = matched.some(e => {
        const d = new Date(e.date);
        return (Date.now() - d.getTime()) < 90 * 24 * 60 * 60 * 1000;
      });

      chapters.push({
        id: `disease-${disease.code}`,
        icon: disease.icon,
        title: disease.name,
        subtitle: `${matched.length} 条记录`,
        badge: hasRecent
          ? { text: '进展中', color: 'green' }
          : { text: '稳定', color: 'blue' },
        events: matched,
        chapterType: 'disease',
      });
    }
  }

  return chapters;
}

// 长护章节构建
function buildLtcChapter(ltcEvents: ArchiveEvent[], ltcData: any): ArchiveChapterData | null {
  if (ltcEvents.length === 0) return null;

  const fundTotal = ltcEvents.reduce((s, e) => s + (e.ltcAmount?.fund ?? 0), 0);
  const selfTotal = ltcEvents.reduce((s, e) => s + (e.ltcAmount?.self ?? 0), 0);

  const quota = ltcData?.quota as Record<string, number> | undefined;

  return {
    id: 'ltc',
    icon: '🏥',
    title: '长护服务全记录',
    subtitle: `本月 ${ltcEvents.length} 次 · 基金 ¥${fundTotal.toLocaleString()} · 自付 ¥${selfTotal.toLocaleString()}`,
    badge: quota?.remainingSessions != null
      ? { text: `剩余 ${quota.remainingSessions} 次`, color: 'purple' }
      : undefined,
    events: ltcEvents,
    chapterType: 'ltc',
    ltcCycleSummary: quota ? {
      cycleStart: '本月 1 日',
      cycleEnd: '本月末',
      totalSessions: quota.totalSessions ?? 0,
      usedSessions: quota.usedSessions ?? 0,
      remainingSessions: quota.remainingSessions ?? 0,
      fundTotal,
      selfTotal,
    } : undefined,
  };
}
```

**Step 4: 验证编译**

```bash
cd frontend && npx tsc --noEmit 2>&1 | grep "archive/useArchiveData" | head -5
```

预期：无错误。

**Step 5: Commit**

```bash
git add frontend/components/archive/useArchiveData.ts
git commit -m "feat(archive): add useArchiveData hook — 5-source aggregation + chapter grouping"
```

---

## Task 3: 关联提示引擎 — buildAssociations

**Files:**
- Create: `frontend/components/archive/buildAssociations.ts`

> **v1.1 审核修订要点**：
> 1. 每条关联返回 `ruleId` + `priority`（数字越小越优先）
> 2. 优先级排序：R9(1) > R5(2) > R1(3) > R6(4) > R8(5) > R3(6) > R2(7) > R7(8) > R4(9)
> 3. 调用方（useArchiveData hook）负责 `.sort(byPriority).slice(0, 2)` — 每张卡片最多 2 条
> 4. 关联匹配优先用 `episodeKey` 相同，fallback 到时间+科室匹配
> 5. `Association` 类型定义在 `useArchiveData.ts` 中（已在 Task 2 定义），本文件直接 import

**Step 1: 9 条规则实现**

```typescript
// frontend/components/archive/buildAssociations.ts

import { ArchiveEvent, Association } from './useArchiveData';

// 规则优先级：数字越小越优先
const RULE_PRIORITY: Record<string, number> = {
  R9: 1,  // 转诊→住院（最强因果）
  R5: 2,  // 住院→转诊
  R1: 3,  // 出院→取药
  R6: 4,  // 体检→专科
  R8: 5,  // 出院→家医/长护随访
  R3: 6,  // 转诊→门诊
  R2: 7,  // 住院→长护
  R7: 8,  // 门诊→续方
  R4: 9,  // CareGap关闭
};

// 为每个事件计算关联提示（调用方负责排序+截断）
export function buildAssociations(
  event: ArchiveEvent,
  allEvents: ArchiveEvent[],
): Association[] {
  const results: Association[] = [];

  // R1: 门诊取药 在 住院出院 30 天内 + 同科室
  if (['outpatient', 'chronic_special'].includes(event.type)) {
    const relatedInpatient = allEvents.find(e =>
      e.type === 'inpatient'
      && e.rawDepartment && event.rawDepartment
      && (e.rawDepartment === event.rawDepartment || event.title.includes('取药'))
      && daysBetween(e.date, event.date) >= 0
      && daysBetween(e.date, event.date) <= 30
      && e.id !== event.id
    );
    if (relatedInpatient) {
      results.push({
        ruleId: 'R1',
        text: `承接 ${formatShortDate(relatedInpatient.date)} 住院出院处方`,
        color: 'gray',
        confidence: 'inferred',
        priority: RULE_PRIORITY.R1,
      });
    }
  }

  // R2: 长护开始 在 住院出院 14 天内
  if (event.type === 'inpatient') {
    const ltcAfter = allEvents.filter(e =>
      e.type === 'ltc'
      && daysBetween(event.date, e.date) >= 0
      && daysBetween(event.date, e.date) <= 60
    );
    if (ltcAfter.length > 0) {
      results.push({
        ruleId: 'R2',
        text: `出院后启动长护上门服务（已执行 ${ltcAfter.length} 次）`,
        color: 'purple',
        confidence: 'inferred',
        priority: RULE_PRIORITY.R2,
      });
    }
  }

  // R3: 转诊 target_dept 和 门诊 dept 相同
  if (['outpatient', 'inpatient', 'chronic_special'].includes(event.type)) {
    const relatedRef = allEvents.find(e =>
      e.type === 'referral'
      && e.rawDepartment && event.rawDepartment
      && e.rawDepartment === event.rawDepartment
      && Math.abs(daysBetween(e.date, event.date)) <= 30
    );
    if (relatedRef) {
      results.push({
        ruleId: 'R3',
        text: `转诊就诊（${relatedRef.referralNo ?? ''}）`,
        color: 'amber',
        confidence: 'inferred',
        priority: RULE_PRIORITY.R3,
      });
    }
  }

  // R5: 住院后有转诊到同科室
  if (event.type === 'inpatient') {
    const relatedRef = allEvents.find(e =>
      e.type === 'referral'
      && e.rawDepartment && event.rawDepartment
      && e.rawDepartment === event.rawDepartment
      && daysBetween(event.date, e.date) >= -7
      && daysBetween(event.date, e.date) <= 30
    );
    if (relatedRef) {
      results.push({
        ruleId: 'R5',
        text: `住院期间发起转诊（${relatedRef.referralStatus === 'closed' ? '已闭环' : '进行中'}）`,
        color: 'amber',
        confidence: 'inferred',
        priority: RULE_PRIORITY.R5,
      });
    }
  }

  // R6: 异常体检后 30 天内同科室门诊
  if (event.type === 'exam' && (event.abnormalCount ?? 0) > 0) {
    const followupVisit = allEvents.find(e =>
      ['outpatient', 'chronic_special'].includes(e.type)
      && daysBetween(event.date, e.date) > 0
      && daysBetween(event.date, e.date) <= 30
    );
    if (followupVisit) {
      results.push({
        ruleId: 'R6',
        text: `因体检异常转入 ${followupVisit.rawDepartment ?? '专科'} 评估`,
        color: 'blue',
        confidence: 'inferred',
        priority: RULE_PRIORITY.R6,
      });
    }
  }

  // R8: 出院后 14 天内有长护（补充 R2 的反向）
  if (event.type === 'ltc') {
    const recentInpatient = allEvents.find(e =>
      e.type === 'inpatient'
      && daysBetween(e.date, event.date) >= 0
      && daysBetween(e.date, event.date) <= 14
    );
    if (recentInpatient) {
      results.push({
        ruleId: 'R8',
        text: `出院后已完成家医/长护接续`,
        color: 'green',
        confidence: 'inferred',
        priority: RULE_PRIORITY.R8,
      });
    }
  }

  // R9: 转诊后 30 天内住院
  if (event.type === 'referral') {
    const followupInpatient = allEvents.find(e =>
      e.type === 'inpatient'
      && e.rawDepartment && event.rawDepartment
      && e.rawDepartment === event.rawDepartment
      && daysBetween(event.date, e.date) > 0
      && daysBetween(event.date, e.date) <= 30
    );
    if (followupInpatient) {
      results.push({
        ruleId: 'R9',
        text: `转诊后完成住院治疗`,
        color: 'red',
        confidence: 'inferred',
        priority: RULE_PRIORITY.R9,
      });
    }
  }

  return results;
}

function daysBetween(dateA: string, dateB: string): number {
  const a = new Date(dateA).getTime();
  const b = new Date(dateB).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}
```

**Step 2: 验证编译**

```bash
cd frontend && npx tsc --noEmit 2>&1 | grep "buildAssociations" | head -5
```

**Step 3: Commit**

```bash
git add frontend/components/archive/buildAssociations.ts
git commit -m "feat(archive): add association engine — 9 rules for cross-event linking"
```

---

## Task 4: 子组件 — ArchiveEventCard

**Files:**
- Create: `frontend/components/archive/ArchiveEventCard.tsx`

**Step 1: 统一事件卡片组件**

此组件实现设计文档 3.1 的六段骨架。包含：
- 时间标签 + 类型标签
- 标题
- 描述（L1 模板）
- 费用行
- 关联提示
- 下一步行动条（A/B 两级）
- 数据来源标签

完整代码较长（~200 行 TSX），内容对照 HTML 原型的卡片样式实现。每种 `ArchiveEventType` 用不同圆点颜色和标签样式。

**关键样式约定**：
- 住院卡片：红色边框 `border-red-100 ring-1 ring-red-50`
- 门慢特：绿色圆点
- 门急诊：蓝色圆点
- 长护：紫色圆点，紧凑单行布局
- 体检：绿色圆点
- 转诊：琥珀色圆点 + 四段进度条
- CareGap：绿色浅底一行提示

**"下一步" A/B 两级**：
- A 级（强确定）：`referralStatus === 'scheduled'` → 蓝色按钮"查看详情"
- B 级（建议型）：`type === 'exam' && abnormalCount > 0` → 灰色链接"可去预约 →"
- 住院出院 ≤30 天无后续门诊 → 灰色链接"了解建议 →"

**Step 2: Commit**

```bash
git add frontend/components/archive/ArchiveEventCard.tsx
git commit -m "feat(archive): add ArchiveEventCard — unified 6-segment card skeleton"
```

---

## Task 5: 子组件 — ArchiveChapter + ArchiveStoryCard

**Files:**
- Create: `frontend/components/archive/ArchiveChapter.tsx`
- Create: `frontend/components/archive/ArchiveStoryCard.tsx`

**Step 1: ArchiveChapter（手风琴章节）**

可折叠章节组件，包含：
- 章节标题栏（图标 + 标题 + 副标题 + badge + 折叠箭头）
- 展开后显示事件列表（左侧时间轴圆点+连线）
- 长护章节特殊处理：展开时先显示周期头部摘要卡
- 默认状态由 `defaultOpen` prop 控制

**Step 2: ArchiveStoryCard（顶部故事摘要）**

深色渐变背景卡片，包含：
- "XX 的健康故事"标题
- 模板拼接的摘要文案
- 里程碑统计（X 个已完成 / Y 个待完成）
- 费用汇总三列（医保/个人/长护基金）

**Step 3: Commit**

```bash
git add frontend/components/archive/ArchiveChapter.tsx frontend/components/archive/ArchiveStoryCard.tsx
git commit -m "feat(archive): add ArchiveChapter accordion + ArchiveStoryCard summary"
```

---

## Task 6: 主组件 — ArchiveTab 完整实现

**Files:**
- Modify: `frontend/components/ArchiveTab.tsx`

**Step 1: 组装完整 ArchiveTab**

```typescript
// frontend/components/ArchiveTab.tsx
import React, { useState } from 'react';
import { PersonaKey, Page } from '../types';
import { useArchiveData } from './archive/useArchiveData';
import ArchiveStoryCard from './archive/ArchiveStoryCard';
import ArchiveChapter from './archive/ArchiveChapter';

interface ArchiveTabProps {
  persona: PersonaKey;
  onNavigatePage?: (page: Page) => void;
}

const PERSONA_NAME: Record<string, string> = {
  li_main: '李先生', li_father: '李大爷', li_mother: '王大妈',
  li_wife: '张女士', li_child: '孩子',
};

const ArchiveTab: React.FC<ArchiveTabProps> = ({ persona, onNavigatePage }) => {
  const { chapters, loading, error, summaryText, costSummary, lastUpdated } = useArchiveData(persona);
  const [showAssociations, setShowAssociations] = useState(true);

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center bg-gray-50">
        <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-gray-50">
      {/* Header */}
      <div className="bg-white px-5 pt-2 pb-4 shrink-0 border-b border-gray-100">
        <p className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em]">Health Archive</p>
        <h1 className="text-xl font-black text-gray-900 mt-1">我的健康档案</h1>
      </div>

      {/* Scrollable */}
      <div className="flex-1 overflow-y-auto px-4 pt-4 pb-28">
        {error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 mb-4">
            {error}
          </div>
        )}

        {/* Story Summary Card */}
        <ArchiveStoryCard
          personaName={PERSONA_NAME[persona] ?? persona}
          summaryText={summaryText}
          costSummary={costSummary}
          onNavigatePage={onNavigatePage}
        />

        {/* Chapters */}
        <div className="mt-5 space-y-3">
          {chapters.map((chapter, i) => (
            <ArchiveChapter
              key={chapter.id}
              chapter={chapter}
              defaultOpen={i === 0}
              showAssociations={showAssociations}
              allEvents={chapters.flatMap(c => c.events)}
              onNavigatePage={onNavigatePage}
            />
          ))}
        </div>

        {/* Footer: 更新时间 + 关联开关 */}
        <div className="mt-6 mb-4 flex items-center justify-between px-2">
          <p className="text-[10px] text-gray-400">最近更新：{lastUpdated}</p>
          <label className="flex items-center gap-2 text-[10px] text-gray-400">
            <span>关联提示</span>
            <input
              type="checkbox"
              checked={showAssociations}
              onChange={e => setShowAssociations(e.target.checked)}
              className="w-4 h-4 rounded"
            />
          </label>
        </div>
      </div>
    </div>
  );
};

export default ArchiveTab;
```

**Step 2: 删除旧 RecordsTab 的 import（App.tsx 已在 Task 1 改过）**

确认 `RecordsTab.tsx` 不再被任何文件 import。**不删除文件**（保留备份），只确保不被引用。

**Step 3: 验证**

```bash
cd frontend && npx tsc --noEmit 2>&1 | grep -E "ArchiveTab|RecordsTab|archive/" | head -10
npx vite build --mode shanghai 2>&1 | tail -5
```

预期：编译+构建通过。

**Step 4: Commit**

```bash
git add frontend/components/ArchiveTab.tsx frontend/components/archive/
git commit -m "feat(archive): complete ArchiveTab — story chapters + associations + trust enhancers"
```

---

## Task 7: 浏览器手测 + 修复

**Step 1: 启动开发服务器**

```bash
cd frontend && npm run dev:shanghai
```

**Step 2: 手测清单**

| # | 场景 | 预期 | 通过？ |
|---|---|---|---|
| 1 | 底部 tab 栏显示"档案"（书本图标）| 名称+图标已改 | |
| 2 | 李大爷：看到 5 个章节 | 最近动态+脑卒中+高血压+长护+体检 | |
| 3 | 李大爷：最近动态默认展开 | ✅ | |
| 4 | 李大爷：脑卒中章节展开后有住院红色卡片 | 红色边框高亮 | |
| 5 | 李大爷：长护章节有周期头部摘要 | 显示已执行/剩余次数 | |
| 6 | 王大妈：看到 4 个章节 | 最近动态+糖尿病+高血压+体检 | |
| 7 | 李先生：看到 3 个章节 | 最近动态+体检+日常就医 | |
| 8 | 关联提示显示"系统推测"标签 | 灰色虚线 | |
| 9 | 关联提示开关可关闭 | 切换后关联消失 | |
| 10 | 故事摘要卡费用数字正确 | 和原记录Tab一致 | |
| 11 | **v1.1** 异常：构造无任何记录的 persona | 只显示"最近动态"(0条)+"体检"(0条)，不崩溃 | |
| 12 | **v1.1** 异常：只有 1 条门诊记录的 persona | "最近动态"1条+"日常就医"1条，正常展示 | |
| 13 | **v1.1** 异常：科室为空的就诊记录 | 归入"日常就医"兜底章节，不报错 | |
| 14 | **v1.1** 性能：50 条事件渲染 | 展开"最近动态"时无明显卡顿（< 500ms）| |
| 15 | **v1.1** 关联仲裁：一个事件命中 3+ 条规则 | 只显示优先级最高的 2 条 | |
| 16 | **v1.1** 每张卡片显示数据来源标签 | "来自：医保结算记录"等 | |

**Step 3: 修复手测发现的问题**

根据手测结果修复样式/数据/逻辑问题。

**Step 4: Commit**

```bash
git add -A
git commit -m "fix(archive): post-test adjustments from browser smoke test"
```

---

## Task 8: 清理 + 最终提交

**Step 1: 确认 RecordsTab.tsx 无引用后删除**

```bash
grep -rn "RecordsTab" frontend/ --include="*.tsx" --include="*.ts"
```

预期：无结果。然后删除：

```bash
git rm frontend/components/RecordsTab.tsx
```

**Step 2: 最终构建验证**

```bash
cd frontend && npx tsc --noEmit && npx vite build --mode shanghai
```

**Step 3: Final Commit**

```bash
git add -A
git commit -m "feat(archive): archive tab complete — remove legacy RecordsTab"
```

**Step 4: Push**

```bash
git push && git push team main
```

---

## 文件改动清单

| 文件 | 动作 | 行数估算 |
|---|---|---|
| `frontend/types.ts` | 改 1 行 | ~1 |
| `frontend/App.tsx` | 改 3-5 行 | ~5 |
| `frontend/components/ArchiveTab.tsx` | 新建 | ~80 |
| `frontend/components/archive/useArchiveData.ts` | 新建 | ~300 |
| `frontend/components/archive/buildAssociations.ts` | 新建 | ~120 |
| `frontend/components/archive/ArchiveEventCard.tsx` | 新建 | ~250 |
| `frontend/components/archive/ArchiveChapter.tsx` | 新建 | ~150 |
| `frontend/components/archive/ArchiveStoryCard.tsx` | 新建 | ~80 |
| `frontend/components/RecordsTab.tsx` | 删除 | -381 |
| **净增** | | **~600 行** |

---

## 工作量估算（v1.1 修正）

| Task | 估算 | v1.1 修正说明 |
|---|---|---|
| Task 1: Tab 改名 | 15 分钟 | 不变 |
| Task 2: useArchiveData hook | 2.5 小时 | +episodeKey 生成 + associations 预计算 + 分组优先级 |
| Task 3: buildAssociations | 1.5 小时 | +ruleId/priority + 优先级排序逻辑 |
| Task 4: ArchiveEventCard | 2.5 小时 | 6 种类型样式 + 关联最多2条 + 数据来源标签 |
| Task 5: ArchiveChapter + StoryCard | 2 小时 | +长护周期摘要 |
| Task 6: ArchiveTab 组装 | 1 小时 | +关联开关 + 更新时间 |
| Task 7: 浏览器手测 + 修复 | 2.5 小时 | +6 条异常/性能/仲裁测试 |
| Task 8: 清理 + push | 15 分钟 | 不变 |
| **总计** | **~13 小时（2 个工作日）** | v1.0 估 10h → v1.1 修正 13h |
