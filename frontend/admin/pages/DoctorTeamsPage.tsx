import React, { useState, useEffect, useCallback } from 'react';
import {
  Users, Plus, Edit2, Trash2, Save, X, Phone, MapPin, Award,
  Pill, Stethoscope, Heart,
} from 'lucide-react';
import {
  getDoctors, createDoctor, updateDoctor, deleteDoctor, DoctorProfile,
  getPharmacists, createPharmacist, updatePharmacist, deletePharmacist, PharmacistProfile,
  getSupervisors, createSupervisor, updateSupervisor, deleteSupervisor, SupervisingDoctorProfile,
  getCareWorkers, createCareWorker, updateCareWorker, deleteCareWorker, CareWorkerProfile,
  getTeamCompositions, saveTeamComposition, deleteTeamComposition, TeamComposition,
} from '../api';
import { DataLevelBadge } from '../../shared/DataLevelBadge';
import { EMPTY_MESSAGES, EmptyView, ErrorView, LoadingView } from '../../shared/StateViews';

type MainTab = 'roster' | 'teams';
type RosterTab = 'doctors' | 'pharmacists' | 'supervisors' | 'careWorkers';

const ROSTER_TABS: Array<{ key: RosterTab; label: string; icon: React.ElementType; color: string }> = [
  { key: 'doctors',     label: '家庭医生', icon: Stethoscope, color: 'blue'    },
  { key: 'pharmacists', label: '药师',     icon: Pill,        color: 'purple'  },
  { key: 'supervisors', label: '上级医生', icon: Award,       color: 'indigo'  },
  { key: 'careWorkers', label: '护理员',   icon: Heart,       color: 'emerald' },
];

const colorCls = (c: string) => ({
  badge: `text-${c}-600 bg-${c}-50`,
  avatar: `bg-${c}-600`,
  ring:   `ring-${c}-200`,
});

/* ─── Generic Member Chip ────────────────────────────────────────────────── */
function MemberChip({ label, color, onRemove }: { label: string; color: string; onRemove?: () => void }) {
  return (
    <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full ${colorCls(color).badge}`}>
      {label}
      {onRemove && (
        <button onClick={onRemove} className="hover:opacity-70"><X className="w-3 h-3" /></button>
      )}
    </span>
  );
}

/* ─── Role Card ──────────────────────────────────────────────────────────── */
function RoleCard({
  name, subtitle, detail, phone, area, active, color, onEdit, onDelete,
}: {
  key?: React.Key;
  name: string; subtitle?: string; detail?: string; phone?: string;
  area?: string; active: boolean; color: string;
  onEdit: () => void; onDelete: () => void;
}) {
  const cls = colorCls(color);
  return (
    <div className={`bg-white rounded-xl border border-gray-100 p-4 shadow-sm relative ${!active ? 'opacity-60' : ''}`}>
      {!active && (
        <span className="absolute top-3 right-14 text-[10px] font-bold text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">已离职</span>
      )}
      <div className="flex items-start gap-3">
        <div className={`w-10 h-10 ${cls.avatar} rounded-xl flex items-center justify-center text-white font-black text-sm shrink-0`}>
          {name[0]}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-black text-gray-900 text-sm">{name}</p>
          {subtitle && <p className="text-xs text-gray-500">{subtitle}</p>}
          {detail && <p className="text-[11px] text-gray-400 mt-0.5">{detail}</p>}
        </div>
        <div className="flex gap-1 shrink-0">
          <button onClick={onEdit} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
            <Edit2 className="w-3.5 h-3.5" />
          </button>
          <button onClick={onDelete} className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      <div className="mt-3 pt-2 border-t border-gray-50 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-gray-400">
        {phone && <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{phone}</span>}
        {area  && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{area}</span>}
      </div>
    </div>
  );
}

/* ─── Modal ──────────────────────────────────────────────────────────────── */
function Modal({ title, onClose, onSave, saving, children }: {
  title: string; onClose: () => void; onSave: () => void;
  saving: boolean; children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-gray-100">
          <h3 className="text-sm font-black text-gray-900">{title}</h3>
          <button onClick={onClose} className="p-1.5 hover:bg-gray-100 rounded-lg">
            <X className="w-4 h-4 text-gray-500" />
          </button>
        </div>
        <div className="p-5 space-y-3">{children}</div>
        <div className="flex items-center gap-3 p-5 border-t border-gray-100">
          <button onClick={onSave} disabled={saving}
            className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700 disabled:opacity-60 transition-colors">
            <Save className="w-3.5 h-3.5" />{saving ? '保存中…' : '保存'}
          </button>
          <button onClick={onClose} className="px-4 py-2 bg-gray-100 text-gray-600 rounded-lg text-sm font-bold hover:bg-gray-200 transition-colors">
            取消
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-xs font-bold text-gray-500 block mb-1">{label}</label>
      {children}
    </div>
  );
}

function TextInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <input type="text" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
      className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400" />
  );
}

/* ─── Main Page ──────────────────────────────────────────────────────────── */
const DoctorTeamsPage: React.FC = () => {
  const [mainTab,   setMainTab]   = useState<MainTab>('roster');
  const [rosterTab, setRosterTab] = useState<RosterTab>('doctors');

  const [doctors,     setDoctors]     = useState<DoctorProfile[]>([]);
  const [pharmacists, setPharmacists] = useState<PharmacistProfile[]>([]);
  const [supervisors, setSupervisors] = useState<SupervisingDoctorProfile[]>([]);
  const [careWorkers, setCareWorkers] = useState<CareWorkerProfile[]>([]);
  const [teams,       setTeams]       = useState<TeamComposition[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [msg, setMsg] = useState('');
  const flash = (m: string) => { setMsg(m); setTimeout(() => setMsg(''), 2500); };

  // modal state
  const [modal, setModal] = useState<{
    type: RosterTab | 'team'; data: any; saving: boolean;
  } | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [d, p, s, c, t] = await Promise.all([
        getDoctors(), getPharmacists(), getSupervisors(), getCareWorkers(), getTeamCompositions(),
      ]);
      setDoctors(d);
      setPharmacists(p);
      setSupervisors(s);
      setCareWorkers(c);
      setTeams(t);
    } catch (e: any) {
      setError(e.message || '加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  const openCreate = (type: RosterTab | 'team') => {
    const defaults: Record<string, any> = {
      doctors:     { doctorKey: '', name: '', phone: '', department: '', title: '', specialty: '', serviceArea: '', bio: '', active: true },
      pharmacists: { pharmacistKey: '', name: '', phone: '', organization: '', licenseNo: '', specialty: '', active: true },
      supervisors: { supervisorKey: '', name: '', phone: '', hospital: '', department: '', title: '', consultDays: '', active: true },
      careWorkers: { careWorkerKey: '', name: '', phone: '', certification: '', serviceArea: '', specialSkills: '', active: true },
      team:        { teamKey: '', teamName: '', leadDoctorKey: '', pharmacistKeys: [], supervisorKeys: [], careWorkerKeys: [], coverageArea: '', description: '' },
    };
    setModal({ type, data: defaults[type], saving: false });
  };

  const openEdit = (type: RosterTab | 'team', item: any) => {
    setModal({ type, data: { ...item }, saving: false });
  };

  const setField = (key: string, val: any) =>
    setModal(m => m ? { ...m, data: { ...m.data, [key]: val } } : null);

  const handleSave = async () => {
    if (!modal) return;
    setModal(m => m ? { ...m, saving: true } : null);
    try {
      const d = modal.data;
      if (modal.type === 'doctors') {
        if (d.id) await updateDoctor(d.id, d); else await createDoctor(d);
      } else if (modal.type === 'pharmacists') {
        if (d.id) await updatePharmacist(d.id, d); else await createPharmacist(d);
      } else if (modal.type === 'supervisors') {
        if (d.id) await updateSupervisor(d.id, d); else await createSupervisor(d);
      } else if (modal.type === 'careWorkers') {
        if (d.id) await updateCareWorker(d.id, d); else await createCareWorker(d);
      } else if (modal.type === 'team') {
        const saved = await saveTeamComposition(d);
        setTeams(prev => d.id
          ? prev.map(t => t.id === d.id ? saved : t)
          : [saved, ...prev]);
        flash('已保存');
        setModal(null);
        return;
      }
      flash('已保存');
      setModal(null);
      loadAll();
    } catch (e: any) {
      flash(e.message || '保存失败');
      setModal(m => m ? { ...m, saving: false } : null);
    }
  };

  const handleDelete = async (type: RosterTab | 'team', item: any) => {
    if (!confirm(`确认删除 ${item.name ?? item.teamName}？`)) return;
    try {
      if (type === 'doctors')     await deleteDoctor(item.id);
      if (type === 'pharmacists') await deletePharmacist(item.id);
      if (type === 'supervisors') await deleteSupervisor(item.id);
      if (type === 'careWorkers') await deleteCareWorker(item.id);
      if (type === 'team')        await deleteTeamComposition(item.id);
      flash('已删除');
      loadAll();
    } catch { loadAll(); }
  };

  const activeLabel = mainTab === 'teams' ? '新建团队'
    : rosterTab === 'doctors' ? '添加家庭医生'
    : rosterTab === 'pharmacists' ? '添加药师'
    : rosterTab === 'supervisors' ? '添加上级医生'
    : '添加护理员';

  const handleAdd = () => openCreate(mainTab === 'teams' ? 'team' : rosterTab);

  // ── Lookup helpers ──────────────────────────────────────────────────────
  const doctorName = (key: string) => doctors.find(d => d.doctorKey === key)?.name ?? key;
  const pharmName  = (key: string) => pharmacists.find(p => p.pharmacistKey === key)?.name ?? key;
  const supName    = (key: string) => supervisors.find(s => s.supervisorKey === key)?.name ?? key;
  const cwName     = (key: string) => careWorkers.find(c => c.careWorkerKey === key)?.name ?? key;

  const toggleKey = (field: 'pharmacistKeys' | 'supervisorKeys' | 'careWorkerKeys', key: string) => {
    const cur: string[] = (modal?.data[field] as string[] | null) ?? [];
    const next = cur.includes(key) ? cur.filter(k => k !== key) : [...cur, key];
    setField(field, next);
  };

  return (
    <div className="p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-black text-gray-900">家医服务团队管理</h2>
            <DataLevelBadge level="real" />
          </div>
          <p className="text-sm text-gray-400 mt-0.5">管理各角色人员档案，并组建家医团队——数据同步至医生端工作台与参保人端团队名片</p>
        </div>
        <button onClick={handleAdd}
          className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-bold hover:bg-blue-700 transition-colors">
          <Plus className="w-4 h-4" /> {activeLabel}
        </button>
      </div>

      {msg && (
        <div className="bg-green-50 border border-green-200 text-green-700 text-sm font-bold px-4 py-2 rounded-lg">{msg}</div>
      )}

      {/* Stats bar */}
      {!loading && (
        <div className="grid grid-cols-5 gap-3">
          {[
            { label: '家庭医生', value: doctors.filter(d => d.active).length, color: 'text-blue-600' },
            { label: '药师',     value: pharmacists.filter(p => p.active).length, color: 'text-purple-600' },
            { label: '上级医生', value: supervisors.filter(s => s.active).length, color: 'text-indigo-600' },
            { label: '护理员',   value: careWorkers.filter(c => c.active).length, color: 'text-emerald-600' },
            { label: '已组建团队', value: teams.length, color: 'text-amber-600' },
          ].map(item => (
            <div key={item.label} className="bg-white rounded-xl border border-gray-100 p-3 text-center shadow-sm">
              <p className={`text-2xl font-black ${item.color}`}>{item.value}</p>
              <p className="text-[11px] text-gray-400 mt-0.5">{item.label}</p>
            </div>
          ))}
        </div>
      )}

      {/* Main tabs */}
      <div className="flex gap-0.5 bg-gray-100 p-1 rounded-xl w-fit">
        {([['roster', '人员档案'], ['teams', '团队组建']] as [MainTab, string][]).map(([key, label]) => (
          <button key={key} onClick={() => setMainTab(key)}
            className={`px-5 py-2 rounded-lg text-sm font-bold transition-colors ${mainTab === key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}>
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingView text="正在加载团队数据" />
      ) : error ? (
        <ErrorView text="团队数据加载失败，请刷新重试" />
      ) : mainTab === 'roster' ? (
        <>
          {(doctors.length + pharmacists.length + supervisors.length + careWorkers.length) === 0 ? (
            <EmptyView text={EMPTY_MESSAGES.admin.lists} />
          ) : (
          <>
          {/* Role sub-tabs */}
          <div className="flex gap-1 flex-wrap">
            {ROSTER_TABS.map(({ key, label, icon: Icon, color }) => (
              <button key={key} onClick={() => setRosterTab(key)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  rosterTab === key
                    ? `text-${color}-700 bg-${color}-50 border border-${color}-200`
                    : 'text-gray-500 bg-white border border-gray-100 hover:bg-gray-50'
                }`}>
                <Icon className="w-3.5 h-3.5" />{label}
              </button>
            ))}
          </div>

          {/* Doctor cards */}
          {rosterTab === 'doctors' && (
            doctors.length === 0 ? <EmptyState label="家庭医生" icon={Stethoscope} /> :
            <div className="grid grid-cols-2 gap-4">
              {doctors.map((d: DoctorProfile) => (
                <RoleCard key={d.id ?? d.doctorKey} name={d.name} subtitle={`${d.department} · ${d.title}`}
                  detail={d.specialty ? `擅长：${d.specialty}` : undefined}
                  phone={d.phone} area={d.serviceArea} active={d.active} color="blue"
                  onEdit={() => openEdit('doctors', d)} onDelete={() => { void handleDelete('doctors', d); }} />
              ))}
            </div>
          )}

          {/* Pharmacist cards */}
          {rosterTab === 'pharmacists' && (
            pharmacists.length === 0 ? <EmptyState label="药师" icon={Pill} /> :
            <div className="grid grid-cols-2 gap-4">
              {pharmacists.map((p: PharmacistProfile) => (
                <RoleCard key={p.id} name={p.name} subtitle={p.organization}
                  detail={p.specialty ? `专长：${p.specialty}` : undefined}
                  phone={p.phone} active={p.active} color="purple"
                  onEdit={() => openEdit('pharmacists', p)} onDelete={() => { void handleDelete('pharmacists', p); }} />
              ))}
            </div>
          )}

          {/* Supervisor cards */}
          {rosterTab === 'supervisors' && (
            supervisors.length === 0 ? <EmptyState label="上级医生" icon={Award} /> :
            <div className="grid grid-cols-2 gap-4">
              {supervisors.map((s: SupervisingDoctorProfile) => (
                <RoleCard key={s.id} name={s.name}
                  subtitle={`${s.hospital} · ${s.department} · ${s.title}`}
                  detail={s.consultDays ? `坐诊：${s.consultDays}` : undefined}
                  phone={s.phone} active={s.active} color="indigo"
                  onEdit={() => openEdit('supervisors', s)} onDelete={() => { void handleDelete('supervisors', s); }} />
              ))}
            </div>
          )}

          {/* CareWorker cards */}
          {rosterTab === 'careWorkers' && (
            careWorkers.length === 0 ? <EmptyState label="护理员" icon={Heart} /> :
            <div className="grid grid-cols-2 gap-4">
              {careWorkers.map((c: CareWorkerProfile) => (
                <RoleCard key={c.id} name={c.name}
                  subtitle={`${c.certification ?? '—'}`}
                  detail={c.specialSkills ? `技能：${c.specialSkills}` : undefined}
                  phone={c.phone} area={c.serviceArea} active={c.active} color="emerald"
                  onEdit={() => openEdit('careWorkers', c)} onDelete={() => { void handleDelete('careWorkers', c); }} />
              ))}
            </div>
          )}
          </>
          )}
        </>
      ) : (
        /* ── Teams tab ─────────────────────────────────────────────────── */
        teams.length === 0 ? <EmptyView text={EMPTY_MESSAGES.admin.lists} /> :
        <div className="space-y-4">
          {teams.map(team => {
            const lead = doctors.find(d => d.doctorKey === team.leadDoctorKey);
            return (
              <div key={team.id} className="bg-white rounded-xl border border-gray-100 p-5 shadow-sm">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="font-black text-gray-900">{team.teamName}</h3>
                    {team.coverageArea && (
                      <p className="text-xs text-gray-400 mt-0.5"><MapPin className="w-3 h-3 inline mr-0.5" />{team.coverageArea}</p>
                    )}
                    {team.description && (
                      <p className="text-xs text-gray-500 mt-1">{team.description}</p>
                    )}
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <button onClick={() => openEdit('team', team)} className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button onClick={() => handleDelete('team', team)} className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Team composition preview (mirrors patient-side team card) */}
                <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl p-4 border border-blue-100">
                  <p className="text-[10px] font-bold text-blue-400 uppercase tracking-widest mb-3">团队名片预览（参保人端/医生端）</p>
                  <div className="grid grid-cols-4 gap-3">
                    {/* Lead doctor */}
                    <div className="text-center">
                      <div className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center text-white font-black text-sm mx-auto mb-1">
                        {lead?.name[0] ?? '？'}
                      </div>
                      <p className="text-xs font-bold text-gray-800">{lead?.name ?? doctorName(team.leadDoctorKey)}</p>
                      <p className="text-[10px] text-blue-600 font-bold">团队长</p>
                      {lead?.title && <p className="text-[10px] text-gray-400">{lead.title}</p>}
                    </div>

                    {/* Pharmacists */}
                    {(team.pharmacistKeys ?? []).map(k => {
                      const ph = pharmacists.find(p => p.pharmacistKey === k);
                      return (
                        <div key={k} className="text-center">
                          <div className="w-10 h-10 bg-purple-600 rounded-full flex items-center justify-center text-white font-black text-sm mx-auto mb-1">
                            {pharmName(k)[0]}
                          </div>
                          <p className="text-xs font-bold text-gray-800">{pharmName(k)}</p>
                          <p className="text-[10px] text-purple-600 font-bold">药师</p>
                          {ph?.organization && <p className="text-[10px] text-gray-400 truncate" title={ph.organization}>{ph.organization.slice(0, 8)}</p>}
                        </div>
                      );
                    })}

                    {/* Supervisors */}
                    {(team.supervisorKeys ?? []).map(k => {
                      const sv = supervisors.find(s => s.supervisorKey === k);
                      return (
                        <div key={k} className="text-center">
                          <div className="w-10 h-10 bg-indigo-600 rounded-full flex items-center justify-center text-white font-black text-sm mx-auto mb-1">
                            {supName(k)[0]}
                          </div>
                          <p className="text-xs font-bold text-gray-800">{supName(k)}</p>
                          <p className="text-[10px] text-indigo-600 font-bold">上级医生</p>
                          {sv?.title && <p className="text-[10px] text-gray-400">{sv.title}</p>}
                        </div>
                      );
                    })}

                    {/* Care workers */}
                    {(team.careWorkerKeys ?? []).map(k => (
                      <div key={k} className="text-center">
                        <div className="w-10 h-10 bg-emerald-600 rounded-full flex items-center justify-center text-white font-black text-sm mx-auto mb-1">
                          {cwName(k)[0]}
                        </div>
                        <p className="text-xs font-bold text-gray-800">{cwName(k)}</p>
                        <p className="text-[10px] text-emerald-600 font-bold">护理员</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Modals ──────────────────────────────────────────────────────── */}
      {modal && modal.type === 'doctors' && (
        <Modal title={modal.data.id ? '编辑家庭医生' : '添加家庭医生'} onClose={() => setModal(null)} onSave={handleSave} saving={modal.saving}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="姓名 *"><TextInput value={modal.data.name} onChange={v => setField('name', v)} placeholder="张建国" /></Field>
            <Field label="医生编号 *"><TextInput value={modal.data.doctorKey} onChange={v => setField('doctorKey', v)} placeholder="doc_main" /></Field>
            <Field label="联系电话"><TextInput value={modal.data.phone ?? ''} onChange={v => setField('phone', v)} placeholder="13700137000" /></Field>
            <Field label="职称"><TextInput value={modal.data.title ?? ''} onChange={v => setField('title', v)} placeholder="主治医师" /></Field>
            <Field label="科室"><TextInput value={modal.data.department ?? ''} onChange={v => setField('department', v)} placeholder="全科医学科" /></Field>
            <Field label="擅长病种"><TextInput value={modal.data.specialty ?? ''} onChange={v => setField('specialty', v)} placeholder="高血压,糖尿病" /></Field>
            <Field label="服务区域"><TextInput value={modal.data.serviceArea ?? ''} onChange={v => setField('serviceArea', v)} placeholder="上海市杨浦区" /></Field>
          </div>
          <Field label="个人简介">
            <textarea value={modal.data.bio ?? ''} onChange={e => setField('bio', e.target.value)} rows={2}
              placeholder="执业背景、从业年限、专长方向…"
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 resize-none" />
          </Field>
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <input type="checkbox" checked={modal.data.active} onChange={e => setField('active', e.target.checked)} className="w-4 h-4" />
            在职
          </label>
        </Modal>
      )}

      {modal && modal.type === 'pharmacists' && (
        <Modal title={modal.data.id ? '编辑药师' : '添加药师'} onClose={() => setModal(null)} onSave={handleSave} saving={modal.saving}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="姓名 *"><TextInput value={modal.data.name} onChange={v => setField('name', v)} placeholder="王药师" /></Field>
            <Field label="药师编号 *"><TextInput value={modal.data.pharmacistKey} onChange={v => setField('pharmacistKey', v)} placeholder="ph_wang" /></Field>
            <Field label="联系电话"><TextInput value={modal.data.phone ?? ''} onChange={v => setField('phone', v)} placeholder="13800001001" /></Field>
            <Field label="执照编号"><TextInput value={modal.data.licenseNo ?? ''} onChange={v => setField('licenseNo', v)} placeholder="PH2023001" /></Field>
          </div>
          <Field label="所在药房/机构 *"><TextInput value={modal.data.organization} onChange={v => setField('organization', v)} placeholder="华氏大药房（延吉路）" /></Field>
          <Field label="专长方向"><TextInput value={modal.data.specialty ?? ''} onChange={v => setField('specialty', v)} placeholder="慢病用药指导" /></Field>
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <input type="checkbox" checked={modal.data.active} onChange={e => setField('active', e.target.checked)} className="w-4 h-4" />
            在职
          </label>
        </Modal>
      )}

      {modal && modal.type === 'supervisors' && (
        <Modal title={modal.data.id ? '编辑上级医生' : '添加上级医生'} onClose={() => setModal(null)} onSave={handleSave} saving={modal.saving}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="姓名 *"><TextInput value={modal.data.name} onChange={v => setField('name', v)} placeholder="李主任" /></Field>
            <Field label="编号 *"><TextInput value={modal.data.supervisorKey} onChange={v => setField('supervisorKey', v)} placeholder="sv_li" /></Field>
            <Field label="联系电话"><TextInput value={modal.data.phone ?? ''} onChange={v => setField('phone', v)} placeholder="13900002001" /></Field>
            <Field label="职称"><TextInput value={modal.data.title ?? ''} onChange={v => setField('title', v)} placeholder="主任医师" /></Field>
            <Field label="所在医院 *"><TextInput value={modal.data.hospital} onChange={v => setField('hospital', v)} placeholder="上海市第六人民医院" /></Field>
            <Field label="科室 *"><TextInput value={modal.data.department} onChange={v => setField('department', v)} placeholder="心血管内科" /></Field>
            <Field label="坐诊时间"><TextInput value={modal.data.consultDays ?? ''} onChange={v => setField('consultDays', v)} placeholder="周二、周四上午" /></Field>
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <input type="checkbox" checked={modal.data.active} onChange={e => setField('active', e.target.checked)} className="w-4 h-4" />
            在职
          </label>
        </Modal>
      )}

      {modal && modal.type === 'careWorkers' && (
        <Modal title={modal.data.id ? '编辑护理员' : '添加护理员'} onClose={() => setModal(null)} onSave={handleSave} saving={modal.saving}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="姓名 *"><TextInput value={modal.data.name} onChange={v => setField('name', v)} placeholder="陈照护师" /></Field>
            <Field label="编号 *"><TextInput value={modal.data.careWorkerKey} onChange={v => setField('careWorkerKey', v)} placeholder="cw_chen" /></Field>
            <Field label="联系电话"><TextInput value={modal.data.phone ?? ''} onChange={v => setField('phone', v)} placeholder="13700003001" /></Field>
            <Field label="资质认证"><TextInput value={modal.data.certification ?? ''} onChange={v => setField('certification', v)} placeholder="初级护理员" /></Field>
            <Field label="服务区域"><TextInput value={modal.data.serviceArea ?? ''} onChange={v => setField('serviceArea', v)} placeholder="杨浦区" /></Field>
            <Field label="特殊技能"><TextInput value={modal.data.specialSkills ?? ''} onChange={v => setField('specialSkills', v)} placeholder="失能老人日常照护" /></Field>
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <input type="checkbox" checked={modal.data.active} onChange={e => setField('active', e.target.checked)} className="w-4 h-4" />
            在职
          </label>
        </Modal>
      )}

      {modal && modal.type === 'team' && (
        <Modal title={modal.data.id ? '编辑团队' : '新建家医团队'} onClose={() => setModal(null)} onSave={handleSave} saving={modal.saving}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="团队名称 *"><TextInput value={modal.data.teamName} onChange={v => setField('teamName', v)} placeholder="杨浦-张医生家医团队" /></Field>
            <Field label="团队编号 *"><TextInput value={modal.data.teamKey} onChange={v => setField('teamKey', v)} placeholder="team_001" /></Field>
            <Field label="覆盖区域"><TextInput value={modal.data.coverageArea ?? ''} onChange={v => setField('coverageArea', v)} placeholder="杨浦区延吉社区" /></Field>
          </div>

          <Field label="团队长（家庭医生） *">
            <select value={modal.data.leadDoctorKey} onChange={e => setField('leadDoctorKey', e.target.value)}
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400">
              <option value="">— 请选择 —</option>
              {doctors.filter(d => d.active).map(d => (
                <option key={d.doctorKey} value={d.doctorKey}>{d.name} · {d.department}</option>
              ))}
            </select>
          </Field>

          <Field label="关联药师（可多选）">
            <div className="flex flex-wrap gap-2 p-2 border border-gray-200 rounded-lg min-h-[40px]">
              {pharmacists.filter(p => p.active).map(p => {
                const selected = ((modal.data.pharmacistKeys ?? []) as string[]).includes(p.pharmacistKey);
                return (
                  <button key={p.pharmacistKey} onClick={() => toggleKey('pharmacistKeys', p.pharmacistKey)}
                    className={`text-xs font-bold px-2 py-1 rounded-full border transition-colors ${
                      selected ? 'bg-purple-600 text-white border-purple-600' : 'bg-white text-gray-500 border-gray-200 hover:border-purple-300'
                    }`}>
                    {p.name}
                  </button>
                );
              })}
            </div>
          </Field>

          <Field label="关联上级医生（可多选）">
            <div className="flex flex-wrap gap-2 p-2 border border-gray-200 rounded-lg min-h-[40px]">
              {supervisors.filter(s => s.active).map(s => {
                const selected = ((modal.data.supervisorKeys ?? []) as string[]).includes(s.supervisorKey);
                return (
                  <button key={s.supervisorKey} onClick={() => toggleKey('supervisorKeys', s.supervisorKey)}
                    className={`text-xs font-bold px-2 py-1 rounded-full border transition-colors ${
                      selected ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-white text-gray-500 border-gray-200 hover:border-indigo-300'
                    }`}>
                    {s.name} · {s.title}
                  </button>
                );
              })}
            </div>
          </Field>

          <Field label="关联护理员（可多选）">
            <div className="flex flex-wrap gap-2 p-2 border border-gray-200 rounded-lg min-h-[40px]">
              {careWorkers.filter(c => c.active).map(c => {
                const selected = ((modal.data.careWorkerKeys ?? []) as string[]).includes(c.careWorkerKey);
                return (
                  <button key={c.careWorkerKey} onClick={() => toggleKey('careWorkerKeys', c.careWorkerKey)}
                    className={`text-xs font-bold px-2 py-1 rounded-full border transition-colors ${
                      selected ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-gray-500 border-gray-200 hover:border-emerald-300'
                    }`}>
                    {c.name}
                  </button>
                );
              })}
            </div>
          </Field>

          <Field label="团队简介">
            <textarea value={modal.data.description ?? ''} onChange={e => setField('description', e.target.value)} rows={2}
              placeholder="团队特色、服务人群、管理重点…"
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 resize-none" />
          </Field>
        </Modal>
      )}
    </div>
  );
};

function EmptyState({ label, icon: Icon }: { label: string; icon: React.ElementType }) {
  return (
    <div className="bg-white rounded-xl border border-dashed border-gray-200 p-12 text-center">
      <Icon className="w-10 h-10 text-gray-300 mx-auto mb-3" />
      <p className="text-gray-400 text-sm">暂无{label}档案，点击右上角按钮开始录入</p>
    </div>
  );
}

export default DoctorTeamsPage;
