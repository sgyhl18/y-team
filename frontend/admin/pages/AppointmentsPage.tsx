// frontend/admin/pages/AppointmentsPage.tsx
import React from 'react';
import { getAppointmentSummary, getAppointmentsEnrichedPage, updateAppointmentStatus } from '../api';
import Pagination from '../components/Pagination';
import {
  Calendar, List, Clock, ChevronLeft, ChevronRight, X, Check,
  AlertCircle, Zap, Search, Building2, User, Users, FileText,
} from 'lucide-react';

// ─── Types ───────────────────────────────────────────────────────────────────

type AppointmentType = 'OUTPATIENT' | 'REFERRAL' | 'FOLLOWUP' | 'CHECKUP';
type AppointmentStatusEx = 'CONFIRMED' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW';

interface AppointmentEnriched {
  id: number;
  appointmentNo: string;
  personaKey: string;
  patientName: string;
  appointmentType: AppointmentType;
  appointmentTypeName: string;
  hospitalName: string;
  department: string;
  appointmentDate: string;
  appointmentTime: string;
  status: AppointmentStatusEx;
  teamName: string | null;
  doctorName: string | null;
  linkedCareGapId: number | null;
  linkedCareGapCode: string | null;
  linkedCareGapName: string | null;
  resultJson: string | null;
  cancelReason: string | null;
  createdAt: string;
}

// ─── Meta ────────────────────────────────────────────────────────────────────

const TYPE_META: Record<AppointmentType, { label: string; bg: string; text: string; dot: string; border: string }> = {
  OUTPATIENT: { label:'挂号预约', bg:'bg-blue-100',   text:'text-blue-700',   dot:'bg-blue-500',   border:'border-blue-400' },
  REFERRAL:   { label:'专科转诊', bg:'bg-purple-100', text:'text-purple-700', dot:'bg-purple-500', border:'border-purple-400' },
  FOLLOWUP:   { label:'季度随访', bg:'bg-green-100',  text:'text-green-700',  dot:'bg-green-500',  border:'border-green-400' },
  CHECKUP:    { label:'年度体检', bg:'bg-orange-100', text:'text-orange-700', dot:'bg-orange-500', border:'border-orange-400' },
};

const STATUS_META: Record<AppointmentStatusEx, { label: string; bg: string; text: string }> = {
  CONFIRMED:  { label:'已确认', bg:'bg-blue-100',  text:'text-blue-700' },
  COMPLETED:  { label:'已完成', bg:'bg-green-100', text:'text-green-700' },
  CANCELLED:  { label:'已取消', bg:'bg-gray-100',  text:'text-gray-500' },
  NO_SHOW:    { label:'爽约',   bg:'bg-red-100',   text:'text-red-700' },
};

// ─── Mock Data ────────────────────────────────────────────────────────────────

const MOCK_DATA: AppointmentEnriched[] = [
  { id:101, appointmentNo:'YPU-20260220-031', personaKey:'li_father', patientName:'李长护', appointmentType:'OUTPATIENT', appointmentTypeName:'挂号预约', hospitalName:'上海市杨浦区中医医院', department:'慢病门诊', appointmentDate:'2026-02-20', appointmentTime:'09:00', status:'COMPLETED', teamName:'和平里家医团队', doctorName:'张医生', linkedCareGapId:null, linkedCareGapCode:null, linkedCareGapName:null, resultJson:'{"findings":"血压158/96，调整用药方案","bp_systolic":158,"bp_diastolic":96,"closeLinkedCareGap":false}', cancelReason:null, createdAt:'2026-02-18' },
  { id:102, appointmentNo:'YPU-20260225-044', personaKey:'li_mother', patientName:'李阿姨', appointmentType:'OUTPATIENT', appointmentTypeName:'挂号预约', hospitalName:'杨浦区中心医院', department:'心血管内科', appointmentDate:'2026-02-25', appointmentTime:'10:30', status:'COMPLETED', teamName:'和平里家医团队', doctorName:'张医生', linkedCareGapId:null, linkedCareGapCode:null, linkedCareGapName:null, resultJson:'{"findings":"心电图正常，血压控制稳定","closeLinkedCareGap":false}', cancelReason:null, createdAt:'2026-02-22' },
  { id:103, appointmentNo:'YPU-20260303-012', personaKey:'li_main', patientName:'李健', appointmentType:'OUTPATIENT', appointmentTypeName:'挂号预约', hospitalName:'上海市杨浦区中医医院', department:'全科', appointmentDate:'2026-03-03', appointmentTime:'14:00', status:'CONFIRMED', teamName:'大桥街道家医团队', doctorName:'陈医生', linkedCareGapId:null, linkedCareGapCode:null, linkedCareGapName:null, resultJson:null, cancelReason:null, createdAt:'2026-03-01' },
  { id:104, appointmentNo:'YPU-20260308-021', personaKey:'li_father', patientName:'李长护', appointmentType:'OUTPATIENT', appointmentTypeName:'挂号预约', hospitalName:'杨浦区中心医院', department:'内分泌科', appointmentDate:'2026-03-08', appointmentTime:'09:30', status:'CONFIRMED', teamName:'和平里家医团队', doctorName:'张医生', linkedCareGapId:null, linkedCareGapCode:null, linkedCareGapName:null, resultJson:null, cancelReason:null, createdAt:'2026-03-02' },
  { id:105, appointmentNo:'YPU-20260228-018', personaKey:'li_mother', patientName:'李阿姨', appointmentType:'OUTPATIENT', appointmentTypeName:'挂号预约', hospitalName:'上海市杨浦区中医医院', department:'慢病门诊', appointmentDate:'2026-02-28', appointmentTime:'10:00', status:'NO_SHOW', teamName:'和平里家医团队', doctorName:'张医生', linkedCareGapId:null, linkedCareGapCode:null, linkedCareGapName:null, resultJson:null, cancelReason:null, createdAt:'2026-02-25' },
  { id:201, appointmentNo:'YPU-20260218-055', personaKey:'li_father', patientName:'李长护', appointmentType:'REFERRAL', appointmentTypeName:'专科转诊', hospitalName:'上海市第六人民医院', department:'肾内科', appointmentDate:'2026-02-18', appointmentTime:'13:30', status:'COMPLETED', teamName:'和平里家医团队', doctorName:'张医生', linkedCareGapId:null, linkedCareGapCode:null, linkedCareGapName:null, resultJson:'{"findings":"肾功能轻度受损，建议每3月复查creatinine","docUploaded":true,"closeLinkedCareGap":false}', cancelReason:null, createdAt:'2026-02-15' },
  { id:202, appointmentNo:'YPU-20260307-033', personaKey:'li_father', patientName:'李长护', appointmentType:'REFERRAL', appointmentTypeName:'专科转诊', hospitalName:'复旦大学附属华山医院', department:'内分泌科', appointmentDate:'2026-03-07', appointmentTime:'08:30', status:'CONFIRMED', teamName:'和平里家医团队', doctorName:'张医生', linkedCareGapId:null, linkedCareGapCode:null, linkedCareGapName:null, resultJson:null, cancelReason:null, createdAt:'2026-03-01' },
  { id:203, appointmentNo:'YPU-20260315-041', personaKey:'li_mother', patientName:'李阿姨', appointmentType:'REFERRAL', appointmentTypeName:'专科转诊', hospitalName:'上海市第六人民医院', department:'心血管内科', appointmentDate:'2026-03-15', appointmentTime:'10:00', status:'CONFIRMED', teamName:'和平里家医团队', doctorName:'张医生', linkedCareGapId:null, linkedCareGapCode:null, linkedCareGapName:null, resultJson:null, cancelReason:null, createdAt:'2026-03-05' },
  { id:204, appointmentNo:'YPU-20260222-062', personaKey:'li_main', patientName:'李健', appointmentType:'REFERRAL', appointmentTypeName:'专科转诊', hospitalName:'杨浦区中心医院', department:'泌尿外科', appointmentDate:'2026-02-22', appointmentTime:'14:30', status:'CANCELLED', teamName:'大桥街道家医团队', doctorName:'陈医生', linkedCareGapId:null, linkedCareGapCode:null, linkedCareGapName:null, resultJson:null, cancelReason:'患者主动取消，自行就诊', createdAt:'2026-02-18' },
  { id:205, appointmentNo:'YPU-20260320-071', personaKey:'li_father', patientName:'李长护', appointmentType:'REFERRAL', appointmentTypeName:'专科转诊', hospitalName:'上海市第六人民医院', department:'眼科', appointmentDate:'2026-03-20', appointmentTime:'09:00', status:'CONFIRMED', teamName:'和平里家医团队', doctorName:'张医生', linkedCareGapId:11, linkedCareGapCode:'DM_FOOT_EXAM_ANNUAL', linkedCareGapName:'年度足部检查', resultJson:null, cancelReason:null, createdAt:'2026-03-10' },
  { id:301, appointmentNo:'YPU-20260221-008', personaKey:'li_father', patientName:'李长护', appointmentType:'FOLLOWUP', appointmentTypeName:'季度随访', hospitalName:'和平里社区卫生服务中心', department:'家医随访室', appointmentDate:'2026-02-21', appointmentTime:'09:00', status:'COMPLETED', teamName:'和平里家医团队', doctorName:'张医生', linkedCareGapId:2, linkedCareGapCode:'HTN_BP_MEAS_Q3', linkedCareGapName:'季度血压测量', resultJson:'{"bp_systolic":138,"bp_diastolic":84,"findings":"血压较上次改善，继续现有方案","closeLinkedCareGap":true}', cancelReason:null, createdAt:'2026-02-19' },
  { id:302, appointmentNo:'YPU-20260226-017', personaKey:'li_father', patientName:'李长护', appointmentType:'FOLLOWUP', appointmentTypeName:'季度随访', hospitalName:'和平里社区卫生服务中心', department:'家医随访室', appointmentDate:'2026-02-26', appointmentTime:'10:00', status:'COMPLETED', teamName:'和平里家医团队', doctorName:'张医生', linkedCareGapId:7, linkedCareGapCode:'DM_HBA1C_Q3', linkedCareGapName:'季度糖化血红蛋白检测', resultJson:'{"hba1c":7.4,"findings":"糖化略高，加强饮食管理","closeLinkedCareGap":true}', cancelReason:null, createdAt:'2026-02-24' },
  { id:303, appointmentNo:'YPU-20260310-022', personaKey:'li_mother', patientName:'李阿姨', appointmentType:'FOLLOWUP', appointmentTypeName:'季度随访', hospitalName:'和平里社区卫生服务中心', department:'家医随访室', appointmentDate:'2026-03-10', appointmentTime:'09:30', status:'CONFIRMED', teamName:'和平里家医团队', doctorName:'张医生', linkedCareGapId:9, linkedCareGapCode:'HTN_MED_ADHERENCE', linkedCareGapName:'降压药依从性评估', resultJson:null, cancelReason:null, createdAt:'2026-03-05' },
  { id:304, appointmentNo:'YPU-20260318-036', personaKey:'li_main', patientName:'李健', appointmentType:'FOLLOWUP', appointmentTypeName:'季度随访', hospitalName:'大桥街道社区卫生服务中心', department:'家医随访室', appointmentDate:'2026-03-18', appointmentTime:'14:00', status:'CONFIRMED', teamName:'大桥街道家医团队', doctorName:'陈医生', linkedCareGapId:8, linkedCareGapCode:'HTN_RENAL_MONITOR', linkedCareGapName:'肾功能监测', resultJson:null, cancelReason:null, createdAt:'2026-03-08' },
  { id:305, appointmentNo:'YPU-20260224-009', personaKey:'li_mother', patientName:'李阿姨', appointmentType:'FOLLOWUP', appointmentTypeName:'季度随访', hospitalName:'和平里社区卫生服务中心', department:'家医随访室', appointmentDate:'2026-02-24', appointmentTime:'10:00', status:'NO_SHOW', teamName:'和平里家医团队', doctorName:'张医生', linkedCareGapId:null, linkedCareGapCode:null, linkedCareGapName:null, resultJson:null, cancelReason:null, createdAt:'2026-02-21' },
  { id:306, appointmentNo:'YPU-20260325-044', personaKey:'li_father', patientName:'李长护', appointmentType:'FOLLOWUP', appointmentTypeName:'季度随访', hospitalName:'和平里社区卫生服务中心', department:'家医随访室', appointmentDate:'2026-03-25', appointmentTime:'09:00', status:'CONFIRMED', teamName:'和平里家医团队', doctorName:'张医生', linkedCareGapId:10, linkedCareGapCode:'DM_BLOOD_GLUCOSE_SELF', linkedCareGapName:'自我血糖监测指导', resultJson:null, cancelReason:null, createdAt:'2026-03-15' },
  { id:401, appointmentNo:'YPU-20260119-004', personaKey:'li_main', patientName:'李健', appointmentType:'CHECKUP', appointmentTypeName:'年度体检', hospitalName:'杨浦区中心医院', department:'体检中心', appointmentDate:'2026-01-19', appointmentTime:'08:00', status:'COMPLETED', teamName:'大桥街道家医团队', doctorName:'陈医生', linkedCareGapId:14, linkedCareGapCode:'HTN_CV_RISK_ANNUAL', linkedCareGapName:'年度心血管风险评估', resultJson:'{"findings":"年度体检完成，心血管风险中危，建议控制血压","ldl":3.1,"docUploaded":true,"closeLinkedCareGap":true}', cancelReason:null, createdAt:'2026-01-10' },
  { id:402, appointmentNo:'YPU-20260128-011', personaKey:'li_father', patientName:'李长护', appointmentType:'CHECKUP', appointmentTypeName:'年度体检', hospitalName:'杨浦区中心医院', department:'体检中心', appointmentDate:'2026-01-28', appointmentTime:'08:00', status:'COMPLETED', teamName:'和平里家医团队', doctorName:'张医生', linkedCareGapId:4, linkedCareGapCode:'DM_LIPID_ANNUAL', linkedCareGapName:'年度血脂检测', resultJson:'{"findings":"血脂偏高，LDL 4.2，建议他汀类药物","ldl":4.2,"docUploaded":true,"closeLinkedCareGap":true}', cancelReason:null, createdAt:'2026-01-20' },
  { id:403, appointmentNo:'YPU-20260412-018', personaKey:'li_mother', patientName:'李阿姨', appointmentType:'CHECKUP', appointmentTypeName:'年度体检', hospitalName:'杨浦区中心医院', department:'体检中心', appointmentDate:'2026-04-12', appointmentTime:'08:00', status:'CONFIRMED', teamName:'和平里家医团队', doctorName:'张医生', linkedCareGapId:null, linkedCareGapCode:null, linkedCareGapName:null, resultJson:null, cancelReason:null, createdAt:'2026-03-20' },
  { id:404, appointmentNo:'YPU-20260315-029', personaKey:'li_main', patientName:'李健', appointmentType:'CHECKUP', appointmentTypeName:'年度体检', hospitalName:'上海市杨浦区中医医院', department:'体检中心', appointmentDate:'2026-03-15', appointmentTime:'08:30', status:'CANCELLED', teamName:'大桥街道家医团队', doctorName:'陈医生', linkedCareGapId:null, linkedCareGapCode:null, linkedCareGapName:null, resultJson:null, cancelReason:'体检中心预约已满，改期至4月', createdAt:'2026-03-05' },
  { id:405, appointmentNo:'YPU-20260320-037', personaKey:'li_father', patientName:'李长护', appointmentType:'CHECKUP', appointmentTypeName:'年度体检', hospitalName:'杨浦区中心医院', department:'体检中心', appointmentDate:'2026-03-20', appointmentTime:'08:00', status:'CONFIRMED', teamName:'和平里家医团队', doctorName:'张医生', linkedCareGapId:15, linkedCareGapCode:'HTN_ECG_ANNUAL', linkedCareGapName:'年度心电图检查', resultJson:null, cancelReason:null, createdAt:'2026-03-10' },
  { id:406, appointmentNo:'YPU-20260405-052', personaKey:'li_main', patientName:'李健', appointmentType:'CHECKUP', appointmentTypeName:'年度体检', hospitalName:'杨浦区中心医院', department:'体检中心', appointmentDate:'2026-04-05', appointmentTime:'08:00', status:'CONFIRMED', teamName:'大桥街道家医团队', doctorName:'陈医生', linkedCareGapId:null, linkedCareGapCode:null, linkedCareGapName:null, resultJson:null, cancelReason:null, createdAt:'2026-03-25' },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function TypeBadge({ type }: { type: AppointmentType }) {
  const m = TYPE_META[type];
  return <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${m.bg} ${m.text}`}>{m.label}</span>;
}

function StatusBadge({ status }: { status: AppointmentStatusEx }) {
  const m = STATUS_META[status];
  return <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${m.bg} ${m.text}`}>{m.label}</span>;
}

function CareGapTag({ name }: { name: string }) {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-amber-50 text-amber-700 border border-amber-200">
      <Zap className="w-3 h-3" />
      {name.length > 10 ? name.slice(0, 10) + '…' : name}
    </span>
  );
}

function isToday(dateStr: string) {
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return dateStr === todayStr;
}

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month, 0).getDate();
}

function getFirstDayOfMonth(year: number, month: number) {
  return new Date(year, month - 1, 1).getDay();
}

// ─── Result Form ──────────────────────────────────────────────────────────────

interface ResultFormState {
  bp_systolic: string; bp_diastolic: string;
  hba1c: string; ldl: string;
  findings: string; closeGap: boolean;
}

function ResultForm({
  appt, onSubmit, onCancel,
}: {
  appt: AppointmentEnriched;
  onSubmit: (r: ResultFormState) => void;
  onCancel: () => void;
}) {
  const [form, setForm] = React.useState<ResultFormState>({
    bp_systolic:'', bp_diastolic:'', hba1c:'', ldl:'',
    findings:'', closeGap: !!appt.linkedCareGapId,
  });

  const code = appt.linkedCareGapCode || '';
  const showBP     = appt.appointmentType === 'FOLLOWUP' || code.includes('HTN_BP');
  const showHbA1c  = code.includes('HBA1C') || code.includes('DM_HBA1C');
  const showLDL    = code.includes('LIPID') || appt.appointmentType === 'CHECKUP';

  return (
    <div className="mt-4 p-4 bg-gray-50 rounded-xl border border-gray-200 space-y-3">
      <p className="text-sm font-semibold text-gray-700">填写就诊结果</p>

      {showBP && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-gray-500 mb-1 block">收缩压 (mmHg)</label>
            <input type="number" value={form.bp_systolic}
              onChange={e => setForm(f => ({...f, bp_systolic: e.target.value}))}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
              placeholder="如 130" />
          </div>
          <div>
            <label className="text-xs text-gray-500 mb-1 block">舒张压 (mmHg)</label>
            <input type="number" value={form.bp_diastolic}
              onChange={e => setForm(f => ({...f, bp_diastolic: e.target.value}))}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
              placeholder="如 82" />
          </div>
        </div>
      )}
      {showHbA1c && (
        <div>
          <label className="text-xs text-gray-500 mb-1 block">糖化血红蛋白 HbA1c (%)</label>
          <input type="number" step="0.1" value={form.hba1c}
            onChange={e => setForm(f => ({...f, hba1c: e.target.value}))}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
            placeholder="如 6.8" />
        </div>
      )}
      {showLDL && (
        <div>
          <label className="text-xs text-gray-500 mb-1 block">LDL 胆固醇 (mmol/L)</label>
          <input type="number" step="0.1" value={form.ldl}
            onChange={e => setForm(f => ({...f, ldl: e.target.value}))}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
            placeholder="如 3.1" />
        </div>
      )}

      <div>
        <label className="text-xs text-gray-500 mb-1 block">就诊备注</label>
        <textarea rows={3} value={form.findings}
          onChange={e => setForm(f => ({...f, findings: e.target.value}))}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300 resize-none"
          placeholder="记录本次就诊情况、医嘱等…" />
      </div>

      {appt.linkedCareGapId && (
        <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer select-none">
          <input type="checkbox" checked={form.closeGap}
            onChange={e => setForm(f => ({...f, closeGap: e.target.checked}))}
            className="w-4 h-4 rounded text-blue-600" />
          <Zap className="w-4 h-4 text-amber-500" />
          同时关闭关联 Care Gap「{appt.linkedCareGapName}」
        </label>
      )}

      <div className="flex gap-2 pt-1">
        <button onClick={() => onSubmit(form)}
          className="flex-1 bg-green-600 text-white text-sm py-2 rounded-lg hover:bg-green-700 font-medium">
          确认完成
        </button>
        <button onClick={onCancel}
          className="px-4 py-2 text-sm text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50">
          取消
        </button>
      </div>
    </div>
  );
}

// ─── Detail Drawer ────────────────────────────────────────────────────────────

function DetailDrawer({
  appt, onClose, onUpdateStatus,
}: {
  appt: AppointmentEnriched;
  onClose: () => void;
  onUpdateStatus: (id: number, status: AppointmentStatusEx, result?: ResultFormState) => void;
}) {
  const [showResultForm, setShowResultForm] = React.useState(false);
  const [showCancelInput, setShowCancelInput] = React.useState(false);
  const [cancelReason, setCancelReason] = React.useState('');

  let parsedResult: Record<string, unknown> | null = null;
  try { parsedResult = appt.resultJson ? JSON.parse(appt.resultJson) : null; } catch {}

  return (
    <>
      <div className="fixed inset-0 bg-black/20 z-40" onClick={onClose} />
      <div className="fixed right-0 top-0 bottom-0 w-[480px] bg-white shadow-2xl z-50 flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <TypeBadge type={appt.appointmentType} />
            <span className="text-xs text-gray-400">{appt.appointmentNo}</span>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded-lg">
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Basic Info */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <User className="w-5 h-5 text-gray-400" />
                <span className="text-lg font-bold text-gray-900">{appt.patientName}</span>
              </div>
              <StatusBadge status={appt.status} />
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="flex items-start gap-2 text-gray-600">
                <Building2 className="w-4 h-4 mt-0.5 text-gray-400 shrink-0" />
                <div>
                  <p className="font-medium text-gray-800">{appt.hospitalName}</p>
                  <p className="text-gray-500">{appt.department}</p>
                </div>
              </div>
              <div className="flex items-start gap-2 text-gray-600">
                <Calendar className="w-4 h-4 mt-0.5 text-gray-400 shrink-0" />
                <div>
                  <p className="font-medium text-gray-800">{appt.appointmentDate}</p>
                  <p className="text-gray-500">{appt.appointmentTime}</p>
                </div>
              </div>
            </div>
            {appt.teamName && (
              <div className="flex items-center gap-2 text-sm text-gray-500">
                <Users className="w-4 h-4 text-gray-400" />
                {appt.teamName} · {appt.doctorName}
              </div>
            )}
          </div>

          {/* Care Gap Link */}
          {appt.linkedCareGapId && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-amber-800">
                <Zap className="w-4 h-4" />
                关联 Care Gap
              </div>
              <p className="text-sm text-amber-700">{appt.linkedCareGapName}</p>
              <p className="text-xs text-amber-600 font-mono">{appt.linkedCareGapCode}</p>
              {appt.status === 'CONFIRMED' && (
                <p className="text-xs text-amber-600 mt-1">完成此次就诊并回填结果，可自动关闭该 Care Gap</p>
              )}
            </div>
          )}

          {/* Actions */}
          {appt.status === 'CONFIRMED' && !showResultForm && !showCancelInput && (
            <div className="flex gap-2">
              <button
                onClick={() => setShowResultForm(true)}
                className="flex-1 flex items-center justify-center gap-1.5 bg-green-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-green-700">
                <Check className="w-4 h-4" /> 标记完成
              </button>
              <button
                onClick={() => setShowCancelInput(true)}
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-600 hover:bg-gray-50">
                取消
              </button>
              <button
                onClick={() => onUpdateStatus(appt.id, 'NO_SHOW')}
                className="px-3 py-2 border border-red-200 rounded-lg text-sm text-red-600 hover:bg-red-50">
                爽约
              </button>
            </div>
          )}

          {appt.status === 'CANCELLED' && (
            <div className="space-y-2">
              {appt.cancelReason && (
                <div className="text-sm text-gray-500 bg-gray-50 rounded-lg p-3">
                  <span className="font-medium text-gray-600">取消原因：</span>{appt.cancelReason}
                </div>
              )}
              <button
                onClick={() => onUpdateStatus(appt.id, 'CONFIRMED')}
                className="w-full border border-blue-300 text-blue-600 py-2 rounded-lg text-sm hover:bg-blue-50">
                恢复预约
              </button>
            </div>
          )}

          {/* Cancel Input */}
          {showCancelInput && (
            <div className="space-y-3 p-4 bg-gray-50 rounded-xl border border-gray-200">
              <p className="text-sm font-medium text-gray-700">取消原因</p>
              <textarea rows={3} value={cancelReason} onChange={e => setCancelReason(e.target.value)}
                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-300"
                placeholder="请填写取消原因…" />
              <div className="flex gap-2">
                <button onClick={() => { onUpdateStatus(appt.id, 'CANCELLED'); setShowCancelInput(false); }}
                  className="flex-1 bg-red-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-red-700">
                  确认取消
                </button>
                <button onClick={() => setShowCancelInput(false)}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-600 hover:bg-gray-50">
                  返回
                </button>
              </div>
            </div>
          )}

          {/* Result Form */}
          {showResultForm && (
            <ResultForm
              appt={appt}
              onSubmit={r => { onUpdateStatus(appt.id, 'COMPLETED', r); setShowResultForm(false); }}
              onCancel={() => setShowResultForm(false)}
            />
          )}

          {/* Completed Result */}
          {appt.status === 'COMPLETED' && parsedResult && (
            <div className="bg-green-50 border border-green-200 rounded-xl p-4 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-green-800">
                <FileText className="w-4 h-4" />
                就诊结果
              </div>
              {parsedResult.bp_systolic && (
                <p className="text-sm text-green-700">血压：{String(parsedResult.bp_systolic)}/{String(parsedResult.bp_diastolic)} mmHg</p>
              )}
              {parsedResult.hba1c && (
                <p className="text-sm text-green-700">HbA1c：{String(parsedResult.hba1c)}%</p>
              )}
              {parsedResult.ldl && (
                <p className="text-sm text-green-700">LDL：{String(parsedResult.ldl)} mmol/L</p>
              )}
              {parsedResult.findings && (
                <p className="text-sm text-green-700 mt-1">{String(parsedResult.findings)}</p>
              )}
              {parsedResult.closeLinkedCareGap && (
                <div className="flex items-center gap-1.5 text-xs text-amber-600 mt-1">
                  <Zap className="w-3.5 h-3.5" />
                  已关闭关联 Care Gap
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

// ─── List View ────────────────────────────────────────────────────────────────

function ListView({
  items, onSelect, onQuickAction,
}: {
  items: AppointmentEnriched[];
  onSelect: (id: number) => void;
  onQuickAction: (id: number, status: AppointmentStatusEx) => void;
}) {
  if (items.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-16 text-center text-gray-400">
        <Calendar className="w-10 h-10 mx-auto mb-3 text-gray-200" />
        <p>暂无预约记录</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
      <table className="w-full text-sm">
        <thead className="bg-gray-50 border-b border-gray-100">
          <tr>
            {['就诊人', '类型', '医院 / 科室', '日期时间', '团队', '状态', 'Care Gap', '操作'].map(h => (
              <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wide">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {items.map(a => (
            <tr key={a.id} className="hover:bg-gray-50 cursor-pointer" onClick={() => onSelect(a.id)}>
              <td className="px-4 py-3">
                <p className="font-medium text-gray-900">{a.patientName}</p>
                <p className="text-xs text-gray-400">{a.appointmentNo}</p>
              </td>
              <td className="px-4 py-3"><TypeBadge type={a.appointmentType} /></td>
              <td className="px-4 py-3">
                <p className="text-gray-800 text-xs leading-5">{a.hospitalName.replace('上海市杨浦区', '')}</p>
                <p className="text-gray-400 text-xs">{a.department}</p>
              </td>
              <td className="px-4 py-3 whitespace-nowrap">
                {isToday(a.appointmentDate)
                  ? <span className="text-xs font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded mr-1">今日</span>
                  : null}
                <span className="text-gray-700">{a.appointmentDate}</span>
                <span className="text-gray-400 ml-1">{a.appointmentTime}</span>
              </td>
              <td className="px-4 py-3 text-xs text-gray-500">{a.teamName || '-'}</td>
              <td className="px-4 py-3"><StatusBadge status={a.status} /></td>
              <td className="px-4 py-3">
                {a.linkedCareGapName ? <CareGapTag name={a.linkedCareGapName} /> : <span className="text-gray-300">—</span>}
              </td>
              <td className="px-4 py-3" onClick={e => e.stopPropagation()}>
                {a.status === 'CONFIRMED' && (
                  <div className="flex gap-1">
                    <button onClick={() => onSelect(a.id)} className="text-xs text-green-600 hover:underline">完成</button>
                    <span className="text-gray-300">·</span>
                    <button onClick={() => onQuickAction(a.id, 'NO_SHOW')} className="text-xs text-red-500 hover:underline">爽约</button>
                  </div>
                )}
                {a.status === 'CANCELLED' && (
                  <button onClick={() => onQuickAction(a.id, 'CONFIRMED')} className="text-xs text-blue-600 hover:underline">恢复</button>
                )}
                {(a.status === 'COMPLETED' || a.status === 'NO_SHOW') && (
                  <button onClick={() => onSelect(a.id)} className="text-xs text-gray-400 hover:underline">查看</button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Calendar View ────────────────────────────────────────────────────────────

function CalendarView({
  allItems, onSelect, month, year, onMonthChange,
}: {
  allItems: AppointmentEnriched[];
  onSelect: (id: number) => void;
  month: number; year: number;
  onMonthChange: (y: number, m: number) => void;
}) {
  const [expandedDay, setExpandedDay] = React.useState<number | null>(null);
  const daysInMonth = getDaysInMonth(year, month);
  const firstDay = getFirstDayOfMonth(year, month);
  const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

  const byDay: Record<number, AppointmentEnriched[]> = {};
  for (let d = 1; d <= daysInMonth; d++) byDay[d] = [];
  allItems.forEach(a => {
    const [y2, m2, d2] = a.appointmentDate.split('-').map(Number);
    if (y2 === year && m2 === month) byDay[d2]?.push(a);
  });

  const now = new Date();
  const todayDay = (year === now.getFullYear() && month === now.getMonth() + 1) ? now.getDate() : -1;

  const prev = () => month === 1 ? onMonthChange(year - 1, 12) : onMonthChange(year, month - 1);
  const next = () => month === 12 ? onMonthChange(year + 1, 1) : onMonthChange(year, month + 1);

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
        {/* Month nav */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <button onClick={prev} className="p-1.5 hover:bg-gray-100 rounded-lg"><ChevronLeft className="w-5 h-5" /></button>
          <span className="font-semibold text-gray-800">{year}年{month}月</span>
          <button onClick={next} className="p-1.5 hover:bg-gray-100 rounded-lg"><ChevronRight className="w-5 h-5" /></button>
        </div>
        {/* Weekday headers */}
        <div className="grid grid-cols-7 border-b border-gray-100">
          {WEEKDAYS.map(w => (
            <div key={w} className="py-2 text-center text-xs font-medium text-gray-400">{w}</div>
          ))}
        </div>
        {/* Days grid */}
        <div className="grid grid-cols-7">
          {cells.map((day, i) => {
            if (!day) return <div key={`e${i}`} className="h-24 border-b border-r border-gray-50" />;
            const dayAppts = byDay[day] || [];
            const isToday2 = day === todayDay;
            const isExpanded = expandedDay === day;
            const typeSet = [...new Set(dayAppts.map(a => a.appointmentType))];
            return (
              <div
                key={day}
                onClick={() => setExpandedDay(isExpanded ? null : day)}
                className={`h-24 border-b border-r border-gray-50 p-1.5 cursor-pointer hover:bg-gray-50 transition-colors ${isExpanded ? 'bg-blue-50' : ''}`}>
                <div className={`w-6 h-6 flex items-center justify-center rounded-full text-xs font-medium mb-1 ${
                  isToday2 ? 'bg-blue-600 text-white' : 'text-gray-700'
                }`}>{day}</div>
                {dayAppts.length > 0 && (
                  <div className="space-y-0.5">
                    <div className="flex gap-0.5 flex-wrap">
                      {typeSet.slice(0, 4).map(t => (
                        <span key={t} className={`w-2 h-2 rounded-full ${TYPE_META[t].dot}`} />
                      ))}
                    </div>
                    <p className="text-xs text-gray-400">{dayAppts.length}个预约</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Expanded day list */}
      {expandedDay !== null && (byDay[expandedDay]?.length ?? 0) > 0 && (
        <div className="bg-white rounded-xl border border-blue-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 bg-blue-50 border-b border-blue-100 flex items-center justify-between">
            <span className="text-sm font-semibold text-blue-800">{year}年{month}月{expandedDay}日 共{byDay[expandedDay].length}个预约</span>
            <button onClick={() => setExpandedDay(null)} className="text-blue-400 hover:text-blue-600"><X className="w-4 h-4" /></button>
          </div>
          <div className="divide-y divide-gray-50">
            {byDay[expandedDay].map(a => (
              <div key={a.id} className="px-4 py-3 flex items-center justify-between hover:bg-gray-50 cursor-pointer" onClick={() => onSelect(a.id)}>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-gray-500 w-12">{a.appointmentTime}</span>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-gray-900">{a.patientName}</span>
                      <TypeBadge type={a.appointmentType} />
                    </div>
                    <p className="text-xs text-gray-400">{a.department}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {a.linkedCareGapName && <CareGapTag name={a.linkedCareGapName} />}
                  <StatusBadge status={a.status} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Timeline View ────────────────────────────────────────────────────────────

function TimelineView({
  allItems, onSelect,
}: {
  allItems: AppointmentEnriched[];
  onSelect: (id: number) => void;
}) {
  // Show 14 days centered around 2026-03-01
  const days: string[] = [];
  for (let i = 0; i < 14; i++) {
    const d = new Date(2026, 1, 24); // Feb 24 base
    d.setDate(d.getDate() + i);
    days.push(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`);
  }

  const byDate: Record<string, AppointmentEnriched[]> = {};
  days.forEach(d => { byDate[d] = []; });
  allItems.forEach(a => { if (byDate[a.appointmentDate]) byDate[a.appointmentDate].push(a); });

  const todayNow = new Date();
  const todayIsoStr = `${todayNow.getFullYear()}-${String(todayNow.getMonth() + 1).padStart(2, '0')}-${String(todayNow.getDate()).padStart(2, '0')}`;

  return (
    <div className="overflow-x-auto pb-4">
      <div className="flex gap-3 min-w-max">
        {days.map(day => {
          const appts = byDate[day].sort((a, b) => a.appointmentTime.localeCompare(b.appointmentTime));
          const [, m, d] = day.split('-');
          const isToday2 = day === todayIsoStr;
          return (
            <div key={day} className={`w-52 shrink-0 ${isToday2 ? 'opacity-100' : 'opacity-90'}`}>
              {/* Day header */}
              <div className={`text-center py-2 rounded-t-xl mb-2 ${isToday2 ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600'}`}>
                <p className="text-xs font-medium">{isToday2 ? '今天' : `${m}月${d}日`}</p>
                {isToday2 && <p className="text-xs opacity-75">{todayIsoStr}</p>}
              </div>

              {/* Appointment cards */}
              <div className="space-y-2">
                {appts.length === 0 ? (
                  <div className="h-20 border-2 border-dashed border-gray-100 rounded-xl flex items-center justify-center">
                    <p className="text-xs text-gray-300">无预约</p>
                  </div>
                ) : (
                  appts.map(a => {
                    const tm2 = TYPE_META[a.appointmentType];
                    const sm2 = STATUS_META[a.status];
                    return (
                      <div
                        key={a.id}
                        onClick={() => onSelect(a.id)}
                        className={`bg-white rounded-xl border-l-4 ${tm2.border} border border-gray-100 shadow-sm p-3 cursor-pointer hover:shadow-md transition-shadow`}>
                        <div className="flex items-center justify-between mb-1">
                          <span className={`text-xs font-medium ${tm2.text}`}>{a.appointmentTime}</span>
                          <span className={`text-xs px-1.5 py-0.5 rounded-full ${sm2.bg} ${sm2.text}`}>{sm2.label}</span>
                        </div>
                        <p className="text-sm font-semibold text-gray-900">{a.patientName}</p>
                        <p className="text-xs text-gray-400 mt-0.5">{a.appointmentTypeName}</p>
                        <p className="text-xs text-gray-400 truncate">{a.department}</p>
                        {a.linkedCareGapName && (
                          <div className="flex items-center gap-1 mt-1.5">
                            <Zap className="w-3 h-3 text-amber-500" />
                            <span className="text-xs text-amber-600 truncate">{a.linkedCareGapName}</span>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

const AppointmentsPage: React.FC = () => {
  const [appointments, setAppointments] = React.useState<AppointmentEnriched[]>([]);
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(0);
  const [totalElements, setTotalElements] = React.useState(0);
  const [dateRange, setDateRange] = React.useState<'30d' | 'all'>('30d');
  const [summary, setSummary] = React.useState({
    total: 0,
    confirmedCount: 0,
    completedCount: 0,
    cancelledCount: 0,
    dateRange: '30d',
  });
  const [activeType, setActiveType] = React.useState<AppointmentType | 'ALL'>('ALL');
  const [activeView, setActiveView] = React.useState<'list' | 'calendar' | 'timeline'>('list');
  const [statusFilter, setStatusFilter] = React.useState<AppointmentStatusEx | 'ALL'>('ALL');
  const [teamFilter, setTeamFilter] = React.useState('ALL');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [selectedId, setSelectedId] = React.useState<number | null>(null);
  const [calYear, setCalYear] = React.useState(2026);
  const [calMonth, setCalMonth] = React.useState(3);
  const [toast, setToast] = React.useState<{msg:string;type:'success'|'error'}|null>(null);

  React.useEffect(() => {
    Promise.all([
      getAppointmentsEnrichedPage({ page, size: 100, dateRange }),
      getAppointmentSummary(dateRange),
    ])
      .then(([paged, summaryData]) => {
        setAppointments((paged.content ?? []) as AppointmentEnriched[]);
        setTotalPages(paged.totalPages ?? 0);
        setTotalElements(paged.totalElements ?? 0);
        setSummary(summaryData);
      })
      .catch(() => {
        setAppointments([]);
        setTotalPages(0);
        setTotalElements(0);
      });
  }, [page, dateRange]);

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  // ── KPI ────────────────────────────────────────────────────────────────────
  const confirmed = summary.confirmedCount;
  const completed = summary.completedCount;
  const cancelled = summary.cancelledCount;
  const terminal = completed + cancelled;
  const completionRate = terminal > 0 ? Math.round(completed / terminal * 100) : 0;
  const noShows   = appointments.filter(a => a.status === 'NO_SHOW');
  const noShowRate     = summary.total > 0 ? Math.round(noShows.length / summary.total * 100) : 0;
  const pendingGapLink = appointments.filter(a => a.status === 'CONFIRMED' && a.linkedCareGapId !== null).length;

  // ── Filters ────────────────────────────────────────────────────────────────
  const teams = ['ALL', ...new Set(appointments.map(a => a.teamName).filter(Boolean) as string[])];

  const filtered = appointments.filter(a => {
    if (activeType !== 'ALL' && a.appointmentType !== activeType) return false;
    if (statusFilter !== 'ALL' && a.status !== statusFilter) return false;
    if (teamFilter !== 'ALL' && a.teamName !== teamFilter) return false;
    if (searchQuery && !a.patientName.includes(searchQuery) && !a.hospitalName.includes(searchQuery)) return false;
    return true;
  });

  const typeCounts = { ALL: appointments.length } as Record<string, number>;
  (['OUTPATIENT','REFERRAL','FOLLOWUP','CHECKUP'] as AppointmentType[]).forEach(t => {
    typeCounts[t] = appointments.filter(a => a.appointmentType === t).length;
  });

  // ── Update handlers ────────────────────────────────────────────────────────
  const handleUpdateStatus = (id: number, status: AppointmentStatusEx, result?: ResultFormState) => {
    // Persist to backend first
    updateAppointmentStatus(id, status).catch(() => {/* silent — optimistic update already applied */});

    setAppointments(prev => prev.map(a => {
      if (a.id !== id) return a;
      let resultJson = a.resultJson;
      if (result && status === 'COMPLETED') {
        resultJson = JSON.stringify({
          findings: result.findings,
          bp_systolic: result.bp_systolic ? Number(result.bp_systolic) : undefined,
          bp_diastolic: result.bp_diastolic ? Number(result.bp_diastolic) : undefined,
          hba1c: result.hba1c ? Number(result.hba1c) : undefined,
          ldl: result.ldl ? Number(result.ldl) : undefined,
          closeLinkedCareGap: result.closeGap,
        });
      }
      return { ...a, status, resultJson };
    }));
    setSelectedId(null);

    const msgs: Record<AppointmentStatusEx, string> = {
      COMPLETED: '预约已完成，结果已记录',
      CANCELLED: '预约已取消',
      NO_SHOW:   '已标记为爽约',
      CONFIRMED: '预约已恢复',
    };
    showToast(msgs[status] || '操作成功');
  };

  const selectedAppt = appointments.find(a => a.id === selectedId);

  const TYPES: Array<{ key: AppointmentType | 'ALL'; label: string }> = [
    { key:'ALL', label:'全部' },
    { key:'OUTPATIENT', label:'挂号预约' },
    { key:'REFERRAL',   label:'专科转诊' },
    { key:'FOLLOWUP',   label:'季度随访' },
    { key:'CHECKUP',    label:'年度体检' },
  ];

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">预约管理</h1>
        <p className="text-sm text-gray-500 mt-1">统一管理各类预约，追踪 Care Gap 闭环</p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-4 gap-4">
        <div className="bg-white rounded-xl p-5 border border-gray-100 shadow-sm">
          <p className="text-sm text-gray-500">{dateRange === '30d' ? '最近30天预约' : '全部预约'}</p>
          <p className="text-3xl font-bold text-gray-900 mt-1">{summary.total}</p>
          <p className="text-xs text-gray-400 mt-1">当前范围：{dateRange === '30d' ? '最近 30 天' : '全部'}</p>
        </div>
        <div className="bg-white rounded-xl p-5 border border-gray-100 shadow-sm">
          <p className="text-sm text-gray-500">完成率</p>
          <p className="text-3xl font-bold text-green-600 mt-1">{completionRate}%</p>
          <p className="text-xs text-gray-400 mt-1">{completed} / {terminal} 已完成</p>
        </div>
        <div className="bg-white rounded-xl p-5 border border-gray-100 shadow-sm">
          <p className="text-sm text-gray-500">爽约率</p>
          <p className={`text-3xl font-bold mt-1 ${noShowRate > 10 ? 'text-red-600' : 'text-gray-700'}`}>{noShowRate}%</p>
          <p className="text-xs text-gray-400 mt-1">{noShows.length} 次爽约</p>
        </div>
        <div className="bg-white rounded-xl p-5 border border-gray-100 shadow-sm">
          <p className="text-sm text-gray-500">待联动 Care Gap</p>
          <p className="text-3xl font-bold text-amber-600 mt-1">{pendingGapLink}</p>
          <p className="text-xs text-amber-500 mt-1">完成即可关闭缺口</p>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex items-center gap-3 flex-wrap">
        {/* Type Tabs */}
        <div className="flex bg-gray-100 rounded-lg p-1 gap-1">
          {TYPES.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setActiveType(key)}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                activeType === key
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              }`}>
              {label}
              <span className="ml-1 text-xs text-gray-400">({typeCounts[key] ?? 0})</span>
            </button>
          ))}
        </div>

        <div className="flex-1" />

        {/* View switcher */}
        <div className="flex border border-gray-200 rounded-lg overflow-hidden">
          {([['list','list'],['calendar','calendar'],['timeline','timeline']] as const).map(([v, _]) => {
            const Icon = v === 'list' ? List : v === 'calendar' ? Calendar : Clock;
            const labels: Record<string, string> = { list:'列表', calendar:'日历', timeline:'时间轴' };
            return (
              <button
                key={v}
                onClick={() => setActiveView(v)}
                className={`flex items-center gap-1.5 px-3 py-2 text-sm transition-colors ${
                  activeView === v ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-50'
                }`}>
                <Icon className="w-4 h-4" />
                {labels[v]}
              </button>
            );
          })}
        </div>

        {/* Filters (hidden on timeline) */}
        {activeView !== 'timeline' && (
          <>
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value as AppointmentStatusEx | 'ALL')}
              className="border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-300">
              <option value="ALL">所有状态</option>
              <option value="CONFIRMED">已确认</option>
              <option value="COMPLETED">已完成</option>
              <option value="CANCELLED">已取消</option>
              <option value="NO_SHOW">爽约</option>
            </select>
            <select value={teamFilter} onChange={e => setTeamFilter(e.target.value)}
              className="border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-300">
              {teams.map(t => <option key={t} value={t}>{t === 'ALL' ? '所有团队' : t}</option>)}
            </select>
            <select value={dateRange} onChange={e => { setDateRange(e.target.value as '30d' | 'all'); setPage(1); }}
              className="border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-300">
              <option value="30d">最近 30 天</option>
              <option value="all">全部</option>
            </select>
          </>
        )}

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
            placeholder="搜索居民/医院"
            className="pl-9 pr-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-300 w-44" />
        </div>
      </div>

      {/* Main Content */}
      {activeView === 'list' && (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
          <ListView
            items={filtered}
            onSelect={setSelectedId}
            onQuickAction={(id, status) => handleUpdateStatus(id, status)}
          />
          <Pagination
            page={page}
            totalPages={totalPages}
            totalElements={totalElements}
            onPageChange={setPage}
          />
        </div>
      )}
      {activeView === 'calendar' && (
        <CalendarView
          allItems={filtered}
          onSelect={setSelectedId}
          month={calMonth} year={calYear}
          onMonthChange={(y, m) => { setCalYear(y); setCalMonth(m); }}
        />
      )}
      {activeView === 'timeline' && (
        <TimelineView allItems={appointments} onSelect={setSelectedId} />
      )}

      {/* Detail Drawer */}
      {selectedAppt && (
        <DetailDrawer
          appt={selectedAppt}
          onClose={() => setSelectedId(null)}
          onUpdateStatus={handleUpdateStatus}
        />
      )}

      {/* Toast */}
      {toast && (
        <div className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg text-white text-sm font-medium ${
          toast.type === 'success' ? 'bg-green-600' : 'bg-red-600'
        }`}>
          {toast.type === 'success' ? <Check className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          {toast.msg}
        </div>
      )}
    </div>
  );
};

export default AppointmentsPage;
