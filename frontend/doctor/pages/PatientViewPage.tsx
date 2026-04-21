import React, { useEffect, useState } from 'react';
import { ArrowLeft, Heart, Pill, AlertCircle } from 'lucide-react';
import { getPatient, PatientProfile } from '../api';

interface PatientViewPageProps {
  patientKey: string;
  onBack: () => void;
}

const SEV_CLS: Record<string, string> = {
  重度: 'bg-red-100 text-red-700',
  中度: 'bg-orange-100 text-orange-700',
  轻度: 'bg-yellow-100 text-yellow-700',
  稳定: 'bg-green-100 text-green-700',
};

const PatientViewPage: React.FC<PatientViewPageProps> = ({ patientKey, onBack }) => {
  const [profile, setProfile] = useState<PatientProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getPatient(patientKey)
      .then(setProfile)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [patientKey]);

  return (
    <div className="p-6 space-y-5">
      <div className="flex items-center gap-3">
        <button onClick={onBack} className="p-2 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
          <ArrowLeft className="w-4 h-4 text-gray-500" />
        </button>
        <div>
          <h2 className="text-xl font-black text-gray-900">患者档案</h2>
          <p className="text-sm text-gray-400">慢性病管理档案（只读）</p>
        </div>
      </div>

      {loading && (
        <div className="space-y-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="bg-white rounded-xl border border-gray-100 h-24 animate-pulse" />
          ))}
        </div>
      )}

      {!loading && profile && (
        <div className="space-y-4">
          {/* Profile card */}
          <div className="bg-gradient-to-br from-blue-600 to-indigo-700 text-white rounded-2xl p-5 shadow-lg">
            <p className="text-2xl font-black mb-1">{profile.name}</p>
            <p className="text-sm opacity-80">{profile.gender} · {profile.birthDate ?? '—'}</p>
            <div className="flex gap-3 mt-3">
              <span className="bg-white/20 text-white text-xs font-bold px-3 py-1 rounded-full">
                {profile.insuranceType}
              </span>
              {profile.phone && (
                <span className="bg-white/20 text-white text-xs font-bold px-3 py-1 rounded-full">
                  {profile.phone}
                </span>
              )}
            </div>
          </div>

          {/* Diseases */}
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 space-y-3">
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-2">
              <Heart className="w-3.5 h-3.5 text-red-400" /> 慢性病诊断
            </p>
            {profile.diseases.length === 0 && (
              <p className="text-sm text-gray-400">暂无慢性病记录</p>
            )}
            {profile.diseases.map((d, i) => (
              <div key={i} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
                <div>
                  <p className="text-sm font-bold text-gray-900">{d.diseaseName}</p>
                  {d.icdCode && <p className="text-[10px] text-gray-400">ICD-10: {d.icdCode}</p>}
                </div>
                {d.severity && (
                  <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full ${SEV_CLS[d.severity] ?? 'bg-gray-100 text-gray-600'}`}>
                    {d.severity}
                  </span>
                )}
              </div>
            ))}
          </div>

          <div className="bg-amber-50 border border-amber-100 rounded-xl p-4">
            <div className="flex items-center gap-2 text-amber-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <p className="text-xs font-bold">此页面为只读视图</p>
            </div>
            <p className="text-xs text-amber-600 mt-1 ml-6">如需修改患者信息，请联系系统管理员。</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default PatientViewPage;
