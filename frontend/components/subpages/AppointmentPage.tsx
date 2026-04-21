
import React, { useState } from 'react';
import { ChevronLeft, User, CheckCircle2, ChevronDown } from 'lucide-react';
import { PersonaKey } from '../../types';
import { personas } from '../Header';
import { createAppointment, AppointmentData } from '../../api';
import { cityConfig } from '../../shared/city-configs';

interface Props {
  onBack: () => void;
  activePersona?: PersonaKey;
}

const HOSPITALS = cityConfig.appointmentHospitals;

const DEPTS = ['慢病门诊', '心血管内科', '内分泌科', '儿科', '康复科'];
const TIMES = ['09:00', '10:00', '11:00', '14:00', '15:00', '16:00', '17:00'];

// Generate the next 7 available appointment dates starting from tomorrow
function getAvailableDates(): { label: string; value: string }[] {
  const dates: { label: string; value: string }[] = [];
  const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  for (let i = 1; i <= 7; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const value = d.toISOString().substring(0, 10);
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const wd = weekdays[d.getDay()];
    dates.push({ label: `${mm}/${dd} ${wd}`, value });
  }
  return dates;
}
const AVAILABLE_DATES = getAvailableDates();

const AppointmentPage: React.FC<Props> = ({ onBack, activePersona = 'li_main' }) => {
  const [result, setResult] = useState<AppointmentData | null>(null);
  const [selectedPatient, setSelectedPatient] = useState<PersonaKey>(activePersona);
  const [showPatientPicker, setShowPatientPicker] = useState(false);
  const [selectedHospital, setSelectedHospital] = useState(HOSPITALS[0]);
  const [selectedDept, setSelectedDept] = useState('慢病门诊');
  const [selectedDate, setSelectedDate] = useState(AVAILABLE_DATES[0].value);
  const [selectedTime, setSelectedTime] = useState('09:00');
  const [submitting, setSubmitting] = useState(false);
  const [errMsg, setErrMsg] = useState('');

  const patient = personas[selectedPatient];

  const handleConfirm = async () => {
    setSubmitting(true);
    setErrMsg('');
    try {
      const data = await createAppointment(selectedPatient, {
        hospitalName: selectedHospital,
        department: selectedDept,
        appointmentDate: selectedDate,
        appointmentTime: selectedTime,
        patientName: patient.name,
      });
      setResult(data);
    } catch {
      setErrMsg('预约失败，请重试');
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <div className="h-full bg-white flex flex-col items-center justify-center p-8 text-center animate-in zoom-in duration-300">
        <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mb-6">
          <CheckCircle2 className="w-10 h-10 text-green-600" />
        </div>
        <h2 className="text-2xl font-black text-gray-900 mb-2">预约成功</h2>
        <div className="bg-gray-50 p-5 rounded-2xl w-full text-left space-y-3 mb-8 border border-gray-100">
          <div className="flex justify-between items-center"><span className="text-[10px] text-gray-400 font-bold uppercase">就诊人</span><span className="text-sm font-black text-gray-900">{result.patientName} {selectedPatient !== 'li_main' && '(代办)'}</span></div>
          <div className="flex justify-between items-center"><span className="text-[10px] text-gray-400 font-bold uppercase">科室</span><span className="text-sm font-black text-gray-900">{result.department}</span></div>
          <div className="flex justify-between items-center"><span className="text-[10px] text-gray-400 font-bold uppercase">时间</span><span className="text-sm font-black text-gray-900">{result.appointmentDate} {result.appointmentTime}</span></div>
          <div className="flex justify-between items-center"><span className="text-[10px] text-gray-400 font-bold uppercase">地点</span><span className="text-sm font-black text-gray-900">{result.hospitalName}</span></div>
          <div className="flex justify-between items-center pt-2 border-t border-gray-100"><span className="text-[10px] text-gray-400 font-bold uppercase">预约号</span><span className="text-sm font-mono font-black text-blue-600">{result.appointmentNo}</span></div>
        </div>
        <p className="text-gray-400 text-[10px] font-bold px-4 leading-relaxed mb-8">
          请携带本人身份证或医保电子凭证，提前 15 分钟到分诊台签到。
        </p>
        <button onClick={onBack} className="w-full py-4 bg-blue-600 text-white rounded-xl font-black shadow-xl shadow-blue-100">返回首页</button>
      </div>
    );
  }

  return (
    <div className="h-full bg-gray-50 flex flex-col">
      <div className="bg-white px-4 py-3 flex items-center border-b border-gray-100 h-[64px] shrink-0 sticky top-0 z-20">
        <button onClick={onBack} className="p-1 -ml-2"><ChevronLeft className="w-6 h-6 text-gray-700" /></button>
        <h1 className="text-base font-bold text-gray-900 flex-1 text-center pr-6">预约挂号</h1>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* Patient Picker */}
        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 cursor-pointer" onClick={() => setShowPatientPicker(true)}>
          <label className="text-[10px] text-gray-400 font-bold mb-2 block uppercase tracking-widest">就诊人</label>
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gray-100 overflow-hidden"><img src={patient.avatar} alt="P" className="w-full h-full" /></div>
              <div>
                <span className="text-sm font-black text-gray-900">{patient.name}</span>
                <p className="text-[10px] text-gray-500">{patient.insurance} · {patient.age}</p>
              </div>
            </div>
            <ChevronDown className="w-4 h-4 text-gray-300" />
          </div>
        </div>

        {/* Agency Notice */}
        {selectedPatient !== 'li_main' && (
          <div className="bg-blue-50 p-3 rounded-lg flex items-center gap-2 border border-blue-100">
            <User className="w-3.5 h-3.5 text-blue-600" />
            <span className="text-[10px] text-blue-800 font-bold">由 李健 为其代办预约</span>
          </div>
        )}

        {/* Hospital & Dept */}
        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 space-y-4">
          <div>
            <label className="text-[10px] text-gray-400 font-bold mb-2 block uppercase tracking-widest">就诊医院</label>
            <select
              value={selectedHospital}
              onChange={e => setSelectedHospital(e.target.value)}
              className="w-full p-2.5 bg-gray-50 rounded-lg text-xs font-black border-r-[12px] border-transparent outline outline-1 outline-gray-100"
            >
              {HOSPITALS.map(h => <option key={h}>{h}</option>)}
            </select>
          </div>
          <div>
            <label className="text-[10px] text-gray-400 font-bold mb-2 block uppercase tracking-widest">选择科室</label>
            <div className="flex flex-wrap gap-2">
              {DEPTS.map(d => (
                <button key={d} onClick={() => setSelectedDept(d)} className={`px-3 py-1.5 rounded-lg text-[10px] font-black ${d === selectedDept ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-500'}`}>{d}</button>
              ))}
            </div>
          </div>
        </div>

        {/* Date Picker */}
        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
          <label className="text-[10px] text-gray-400 font-bold mb-3 block uppercase tracking-widest">选择就诊日期</label>
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {AVAILABLE_DATES.map(d => (
              <button
                key={d.value}
                onClick={() => setSelectedDate(d.value)}
                className={`flex-shrink-0 flex flex-col items-center px-3 py-2 rounded-lg border text-[10px] font-bold transition-all ${d.value === selectedDate ? 'bg-blue-600 text-white border-blue-600 shadow-md' : 'bg-white border-gray-100 text-gray-600'}`}
              >
                <span>{d.label.split(' ')[0]}</span>
                <span className="mt-0.5">{d.label.split(' ')[1]}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Time Picker */}
        <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100">
          <label className="text-[10px] text-gray-400 font-bold mb-3 block uppercase tracking-widest">选择就诊时间</label>
          <div className="grid grid-cols-4 gap-2">
            {TIMES.map(t => (
              <button key={t} onClick={() => setSelectedTime(t)} className={`py-2 text-[10px] font-black rounded-lg border ${t === selectedTime ? 'bg-blue-600 text-white border-blue-600 shadow-md shadow-blue-100' : 'bg-white border-gray-100 text-gray-500'}`}>{t}</button>
            ))}
          </div>
        </div>
      </div>

      <div className="p-4 bg-white border-t border-gray-100">
        {errMsg && <p className="text-xs text-red-500 font-bold text-center mb-2">{errMsg}</p>}
        <button
          onClick={handleConfirm}
          disabled={submitting}
          className="w-full py-4 bg-blue-600 text-white rounded-xl font-black shadow-xl shadow-blue-100 active:scale-[0.98] transition-transform disabled:opacity-60"
        >
          {submitting ? '预约中…' : '确认预约'}
        </button>
      </div>

      {/* Patient Picker Modal */}
      {showPatientPicker && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end justify-center max-w-md mx-auto" onClick={() => setShowPatientPicker(false)}>
          <div className="bg-white w-full rounded-t-2xl p-5 animate-in slide-in-from-bottom" onClick={e => e.stopPropagation()}>
            <h3 className="font-black text-sm text-gray-400 uppercase mb-4 tracking-widest">选择就诊人</h3>
            <div className="space-y-3 pb-8">
              {(Object.entries(personas) as [PersonaKey, any][]).map(([key, data]) => (
                <div key={key} onClick={() => { setSelectedPatient(key); setShowPatientPicker(false); }} className={`flex items-center gap-3 p-3 rounded-xl border transition-all ${selectedPatient === key ? 'bg-blue-50 border-blue-200' : 'bg-gray-50 border-gray-100 opacity-60'}`}>
                  <img src={data.avatar} alt="A" className="w-10 h-10 rounded-full" />
                  <div>
                    <p className="text-sm font-black text-gray-900">{data.name}</p>
                    <p className="text-[10px] text-gray-500">{data.role} · {data.insurance}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AppointmentPage;
