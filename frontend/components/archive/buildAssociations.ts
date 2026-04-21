import type { ArchiveEvent, Association } from './useArchiveData';

const RULE_PRIORITY: Record<string, number> = {
  R9: 1,
  R5: 2,
  R1: 3,
  R6: 4,
  R8: 5,
  R3: 6,
  R2: 7,
  R7: 8,
  R4: 9,
};

export function buildAssociations(event: ArchiveEvent, allEvents: ArchiveEvent[]): Association[] {
  const results: Association[] = [];

  if (['outpatient', 'chronic_special'].includes(event.type)) {
    const relatedInpatient = allEvents.find(candidate =>
      candidate.type === 'inpatient'
      && sameEpisodeOrNearbyDepartment(candidate, event)
      && daysBetween(candidate.date, event.date) >= 0
      && daysBetween(candidate.date, event.date) <= 30
      && candidate.id !== event.id);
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

  if (event.type === 'inpatient') {
    const ltcAfter = allEvents.filter(candidate =>
      candidate.type === 'ltc'
      && daysBetween(event.date, candidate.date) >= 0
      && daysBetween(event.date, candidate.date) <= 60);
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

  if (['outpatient', 'inpatient', 'chronic_special'].includes(event.type)) {
    const relatedRef = allEvents.find(candidate =>
      candidate.type === 'referral'
      && sameEpisodeOrNearbyDepartment(candidate, event)
      && Math.abs(daysBetween(candidate.date, event.date)) <= 30);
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

  if (event.type === 'inpatient') {
    const relatedRef = allEvents.find(candidate =>
      candidate.type === 'referral'
      && sameEpisodeOrNearbyDepartment(candidate, event)
      && daysBetween(event.date, candidate.date) >= -7
      && daysBetween(event.date, candidate.date) <= 30);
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

  if (event.type === 'exam' && (event.abnormalCount ?? 0) > 0) {
    const followupVisit = allEvents.find(candidate =>
      ['outpatient', 'chronic_special'].includes(candidate.type)
      && daysBetween(event.date, candidate.date) > 0
      && daysBetween(event.date, candidate.date) <= 30);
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

  if (event.type === 'ltc') {
    const recentInpatient = allEvents.find(candidate =>
      candidate.type === 'inpatient'
      && daysBetween(candidate.date, event.date) >= 0
      && daysBetween(candidate.date, event.date) <= 14);
    if (recentInpatient) {
      results.push({
        ruleId: 'R8',
        text: '出院后已完成家医/长护接续',
        color: 'green',
        confidence: 'inferred',
        priority: RULE_PRIORITY.R8,
      });
    }
  }

  if (event.type === 'referral') {
    const followupInpatient = allEvents.find(candidate =>
      candidate.type === 'inpatient'
      && sameEpisodeOrNearbyDepartment(candidate, event)
      && daysBetween(event.date, candidate.date) > 0
      && daysBetween(event.date, candidate.date) <= 30);
    if (followupInpatient) {
      results.push({
        ruleId: 'R9',
        text: '转诊后完成住院治疗',
        color: 'red',
        confidence: 'inferred',
        priority: RULE_PRIORITY.R9,
      });
    }
  }

  // R4: CareGap 关闭和同期门诊关联
  if (event.type === 'caregap_closed') {
    const nearbyVisit = allEvents.find(candidate =>
      ['outpatient', 'chronic_special'].includes(candidate.type)
      && Math.abs(daysBetween(event.date, candidate.date)) <= 3
      && candidate.id !== event.id);
    if (nearbyVisit) {
      results.push({
        ruleId: 'R4',
        text: `本次就诊关闭了 CareGap`,
        color: 'green',
        confidence: 'inferred',
        priority: RULE_PRIORITY.R4,
      });
    }
  }

  // R7: 门诊后 7 天内同科室续方
  if (['outpatient', 'chronic_special'].includes(event.type)) {
    const followupRefill = allEvents.find(candidate =>
      ['outpatient', 'chronic_special'].includes(candidate.type)
      && candidate.id !== event.id
      && sameEpisodeOrNearbyDepartment(candidate, event)
      && daysBetween(event.date, candidate.date) > 0
      && daysBetween(event.date, candidate.date) <= 7);
    if (followupRefill) {
      results.push({
        ruleId: 'R7',
        text: `本次就诊后已续方`,
        color: 'green',
        confidence: 'inferred',
        priority: RULE_PRIORITY.R7,
      });
    }
  }

  return dedupeByText(results);
}

function sameEpisodeOrNearbyDepartment(a: ArchiveEvent, b: ArchiveEvent): boolean {
  if (a.episodeKey === b.episodeKey) return true;
  if (a.rawDepartment && b.rawDepartment && a.rawDepartment === b.rawDepartment) return true;
  return false;
}

function dedupeByText(results: Association[]): Association[] {
  const seen = new Set<string>();
  return results.filter(item => {
    if (seen.has(item.text)) return false;
    seen.add(item.text);
    return true;
  });
}

function daysBetween(dateA: string, dateB: string): number {
  const a = new Date(dateA).getTime();
  const b = new Date(dateB).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  return `${date.getMonth() + 1}/${date.getDate()}`;
}
