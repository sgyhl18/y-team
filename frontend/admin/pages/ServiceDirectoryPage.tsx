import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Clock3, Hospital, Plus, Save, Search, Stethoscope } from 'lucide-react';
import {
  createReferralCenterService,
  fetchServiceDirectory,
  ReferralCenterServiceItem,
  updateReferralCenterService,
} from '../api';

const EMPTY_FORM: Partial<ReferralCenterServiceItem> = {
  serviceCode: '',
  serviceName: '',
  department: '',
  hospitalName: '',
  hospitalLevel: '三甲',
  inclusionCriteria: '',
  exclusionCriteria: '',
  prerequisiteExams: '',
  reportSlaHours: 48,
  maxDailySlots: 8,
  specialistPoolJson: '[]',
  scheduleJson: '{}',
  acceptanceRulesVersion: 'v1',
  slotReleaseRule: '{}',
  capacityBreachPolicy: '{}',
};

const ServiceDirectoryPage: React.FC = () => {
  const [items, setItems] = useState<ReferralCenterServiceItem[]>([]);
  const [selected, setSelected] = useState<ReferralCenterServiceItem | null>(null);
  const [query, setQuery] = useState('');
  const [form, setForm] = useState<Partial<ReferralCenterServiceItem>>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const loadData = async () => {
    const data = await fetchServiceDirectory();
    setItems(data);
    if (!selected && data.length > 0) {
      setSelected(data[0]);
      setForm(data[0]);
    }
  };

  useEffect(() => {
    loadData().catch(() => {});
  }, []);

  useEffect(() => {
    if (selected) {
      setForm(selected);
    }
  }, [selected]);

  const filtered = useMemo(() => {
    const key = query.trim().toLowerCase();
    if (!key) return items;
    return items.filter(item =>
      `${item.serviceCode} ${item.serviceName} ${item.department} ${item.hospitalName ?? ''}`.toLowerCase().includes(key),
    );
  }, [items, query]);

  const save = async () => {
    setSaving(true);
    setMessage('');
    try {
      const payload = {
        ...form,
        reportSlaHours: Number(form.reportSlaHours ?? 48),
        maxDailySlots: Number(form.maxDailySlots ?? 0),
      };
      const next = selected?.id
        ? await updateReferralCenterService(selected.id, payload)
        : await createReferralCenterService(payload);
      setMessage(selected?.id ? '已更新服务目录' : '已新增服务目录');
      await loadData();
      setSelected(next);
    } catch (err: any) {
      setMessage(err?.message ?? '保存失败');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <p className="text-xs font-black uppercase tracking-[0.25em] text-slate-400">Directory of Services</p>
        <h1 className="mt-2 text-2xl font-black text-slate-900">服务目录管理</h1>
        <p className="mt-1 text-sm text-slate-500">目录是一级路由对象，先匹配服务，再排班到具体专家。</p>
      </div>

      {message && (
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 shadow-sm">
          {message}
        </div>
      )}

      <div className="grid grid-cols-[360px_minmax(0,1fr)] gap-5">
        <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2">
            <Search className="h-4 w-4 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full bg-transparent text-sm outline-none"
              placeholder="搜索服务编码 / 名称 / 科室"
            />
          </div>
          <button
            onClick={() => { setSelected(null); setForm(EMPTY_FORM); }}
            className="mt-3 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-3 py-2 text-sm font-bold text-white"
          >
            <Plus className="h-4 w-4" />
            新增服务
          </button>
          <div className="mt-4 space-y-3">
            {filtered.map(item => (
              <button
                key={item.id}
                onClick={() => setSelected(item)}
                className={`w-full rounded-2xl border p-4 text-left transition ${selected?.id === item.id ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-slate-50 text-slate-800'}`}
              >
                <p className="text-xs font-mono opacity-70">{item.serviceCode}</p>
                <p className="mt-1 text-sm font-black">{item.serviceName}</p>
                <p className="mt-1 text-xs opacity-80">{item.department} · {item.hospitalName}</p>
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="grid grid-cols-2 gap-4">
            <label className="text-sm">
              <span className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-400">服务编码</span>
              <input value={form.serviceCode ?? ''} onChange={(e) => setForm({ ...form, serviceCode: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
            </label>
            <label className="text-sm">
              <span className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-400">服务名称</span>
              <input value={form.serviceName ?? ''} onChange={(e) => setForm({ ...form, serviceName: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
            </label>
            <label className="text-sm">
              <span className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-400">目标科室</span>
              <input value={form.department ?? ''} onChange={(e) => setForm({ ...form, department: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
            </label>
            <label className="text-sm">
              <span className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-400">所属医院</span>
              <input value={form.hospitalName ?? ''} onChange={(e) => setForm({ ...form, hospitalName: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2" />
            </label>
          </div>

          <div className="mt-6 grid grid-cols-4 gap-4">
            <MetricCard icon={<Hospital className="h-4 w-4 text-blue-500" />} label="医院等级" value={form.hospitalLevel ?? '未填'} />
            <MetricCard icon={<Clock3 className="h-4 w-4 text-amber-500" />} label="报告SLA" value={`${form.reportSlaHours ?? 48}h`} />
            <MetricCard icon={<Stethoscope className="h-4 w-4 text-emerald-500" />} label="每日号源" value={`${form.maxDailySlots ?? 0}`} />
            <MetricCard icon={<BookOpen className="h-4 w-4 text-violet-500" />} label="规则版本" value={form.acceptanceRulesVersion ?? 'v1'} />
          </div>

          <div className="mt-6 grid grid-cols-2 gap-4">
            <Textarea label="纳入范围" value={form.inclusionCriteria ?? ''} onChange={(value) => setForm({ ...form, inclusionCriteria: value })} />
            <Textarea label="排除条件" value={form.exclusionCriteria ?? ''} onChange={(value) => setForm({ ...form, exclusionCriteria: value })} />
            <Textarea label="前置检查" value={form.prerequisiteExams ?? ''} onChange={(value) => setForm({ ...form, prerequisiteExams: value })} />
            <Textarea label="专家池 JSON" value={form.specialistPoolJson ?? ''} onChange={(value) => setForm({ ...form, specialistPoolJson: value })} />
            <Textarea label="排班 JSON" value={form.scheduleJson ?? ''} onChange={(value) => setForm({ ...form, scheduleJson: value })} />
            <Textarea label="容量溢出策略 JSON" value={form.capacityBreachPolicy ?? ''} onChange={(value) => setForm({ ...form, capacityBreachPolicy: value })} />
          </div>

          <div className="mt-6 flex justify-end">
            <button
              onClick={save}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white"
            >
              <Save className="h-4 w-4" />
              {selected?.id ? '保存修改' : '创建服务'}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};

const MetricCard: React.FC<{ icon: React.ReactNode; label: string; value: string }> = ({ icon, label, value }) => (
  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
    <div className="flex items-center gap-2 text-sm font-black text-slate-700">
      {icon}
      {label}
    </div>
    <p className="mt-2 text-xl font-black text-slate-900">{value}</p>
  </div>
);

const Textarea: React.FC<{ label: string; value: string; onChange: (value: string) => void }> = ({ label, value, onChange }) => (
  <label className="text-sm">
    <span className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-400">{label}</span>
    <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={5} className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs" />
  </label>
);

export default ServiceDirectoryPage;
