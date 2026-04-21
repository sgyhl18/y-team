export type MainTab = 'overview' | 'health' | 'guarantee' | 'archive' | 'mine';
export type HealthSubTab = 'analysis' | 'monitor' | 'management';
export type AuthStep = 'scan' | 'activation' | 'success' | 'main';

export type InsuranceType = '职工医保' | '居民医保';

export type PersonaKey = 'li_main' | 'li_father' | 'li_mother' | 'li_wife' | 'li_child';

export type Page =
  | 'home'
  | 'rights-center'
  | 'blood-pressure'
  | 'blood-glucose'
  | 'appointment'
  | 'online-rx'
  | 'family-doctor'
  | 'care-confirm'
  | 'upload-report'
  | 'steps-detail'
  | 'manual-entry'
  | 'product-recommendation'
  | 'medical-policy'
  | 'my-policies'
  | 'share-card'
  | 'chronic-benefit'
  | 'ltc-apply'
  | 'family-manage'
  | 'inbody'
  | 'venue-map'
  | 'pharmacy-map'
  | 'annual-bill'
  | 'homevisit-confirm'
  | 'self-test'
  | 'chat'
  | 'followup-task'
  | 'referral-status'
  | 'medical-assistant'
  | 'weekly-report'
  | 'disease-pathway'
  | 'upgrade-progress'
  | 'policy-detail';

export interface MedicalRecord {
  id: string;
  date: string;
  type: 'outpatient' | 'inpatient' | 'pharmacy' | 'lab' | 'consultation' | 'care' | 'fever';
  title: string;
  description: string;
  costInfo?: string;
  amount?: {
    total: number;
    pool: number;
    account: number;
    cash: number;
  };
}

export interface Disease {
  id: string;
  system: string;
  name: string;
  details: string;
}
