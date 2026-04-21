
export enum PageId {
  // A: Workbench
  WORKBENCH = 'WORKBENCH',
  BATCH_BLUE = 'BATCH_BLUE',
  
  // B: Tasks
  TASK_CENTER = 'TASK_CENTER',
  CARE_GAP_LIST = 'CARE_GAP_LIST',
  TASK_DETAIL = 'TASK_DETAIL',
  TASK_RED_PROCESS = 'TASK_RED_PROCESS',
  TASK_YELLOW_PROCESS = 'TASK_YELLOW_PROCESS',
  
  // C: Residents
  RESIDENT_LIST = 'RESIDENT_LIST',
  RESIDENT_PROFILE = 'RESIDENT_PROFILE',
  RESIDENT_TRENDS = 'RESIDENT_TRENDS',
  RESIDENT_COSTS = 'RESIDENT_COSTS',
  RESIDENT_MEDS = 'RESIDENT_MEDS',
  
  // D: Messages
  MESSAGE_LIST = 'MESSAGE_LIST',
  CHAT_WINDOW = 'CHAT_WINDOW',
  TASK_TRACKING = 'TASK_TRACKING',
  
  // E: Me
  ME_HOME = 'ME_HOME',
  PERFORMANCE_STATS = 'PERFORMANCE_STATS',
  SETTLEMENT_DETAIL = 'SETTLEMENT_DETAIL',

  // F: New pages (P0 + P2)
  LAB_REPORTS = 'LAB_REPORTS',
  FOLLOWUP_CREATE = 'FOLLOWUP_CREATE',
  REFERRAL_CREATE = 'REFERRAL_CREATE',
  RESIDENT_NOTIFY_PREVIEW = 'RESIDENT_NOTIFY_PREVIEW',
  TEAM_PANEL = 'TEAM_PANEL',
  TEAM_CARD = 'TEAM_CARD',

  // G: LTC Assessment
  LTC_ASSESSMENT = 'LTC_ASSESSMENT',

  // H: Workflow Plan Management (S5.2)
  WORKFLOW_MANAGEMENT = 'WORKFLOW_MANAGEMENT',
}

export type NavTab = '工作台' | '队列' | '消息' | '绩效' | '我的';

export type RiskLevel = '红' | '黄' | '蓝';

export type TaskStatus = 
  | '待处理' 
  | '处理中' 
  | '待居民配合' 
  | '待补证据' 
  | '待质控复核' 
  | '已完成' 
  | '已关闭';

export interface Resident {
  id: string;
  name: string;
  gender: '男' | '女';
  age: number;
  signStatus: '已签约' | '未签约';
  tags: string[];
  riskLevel: RiskLevel;
  latestMetrics: {
    bp?: string; // Blood Pressure
    bg?: string; // Blood Glucose
    date: string;
  };
  careGapOverdueCount?: number;
  ltcHardTriggerCount?: number;
  annualCost?: {
    total: number;
    selfPaid: number;
  };
}

export interface Task {
  id: string;
  residentId: string;
  residentName?: string; // 可选：用于列表显示患者姓名
  taskNo: string;
  type: RiskLevel;
  title: string;
  reason: string;
  deadline: string;
  status: TaskStatus;
  triggerSource: string;
  createdAt: string;
  isGapTask?: boolean;
  gapInstanceId?: number | null;
}

export interface Message {
  id: string;
  residentId: string;
  residentName: string;
  content: string;
  time: string;
  unreadCount: number;
  pendingTaskCount: number;
}
