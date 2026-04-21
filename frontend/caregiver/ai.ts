import { CAREGIVER_CLIENT_AI } from '../shared/aiPersonaConfig';
import { VisitRecord } from './api';

const PERSONA_CLIENT_MAP: Record<string, keyof typeof CAREGIVER_CLIENT_AI> = {
  li_father: 'c1',
  li_mother: 'c2',
  li_main: 'c3',
  li_child: 'c4',
};

export function resolveCaregiverAiExplain(
  visitDetail: VisitRecord | null | undefined,
  itemId: number | null | undefined,
  category?: string | null,
  structuredType?: string | null
): string | null {
  if (!visitDetail) return null;
  const clientId =
    PERSONA_CLIENT_MAP[visitDetail.patientKey] ??
    (structuredType === 'rehab' || category === '康复' ? 'c4' : 'c1');
  const config = CAREGIVER_CLIENT_AI[clientId];
  if (!config) return null;

  const exact = itemId != null ? config.itemExplain[String(itemId)] : undefined;
  if (exact) return exact;

  if (structuredType === 'rehab' || category === '康复') {
    return config.itemExplain.r1 ?? config.itemExplain.r2 ?? null;
  }
  if (structuredType === 'vitalBP' || category === '指标监测') {
    return config.alert.message;
  }
  if (category === '临床护理') {
    return config.alert.checkPoints[0] ?? config.alert.message;
  }
  return config.itemExplain.i1 ?? config.itemExplain.i2 ?? config.itemExplain.i3 ?? config.alert.message;
}
