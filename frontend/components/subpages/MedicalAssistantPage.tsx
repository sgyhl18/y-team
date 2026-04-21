import React, { useState, useRef, useEffect } from 'react';
import {
  ChevronLeft, Paperclip, Send, AlertTriangle, CheckCircle,
  Building2, Clock, Stethoscope, Bot, Zap,
  Star, Calendar, Shield, ChevronRight, Loader,
} from 'lucide-react';
import { PersonaKey, Page, MainTab, HealthSubTab } from '../../types';
import { analyzeReport, ReportAnalysis, sendChatMessage } from '../../api';
import { cityConfig } from '../../shared/city-configs';

// ── Props ─────────────────────────────────────────────────────────────────────

interface Props {
  onBack: () => void;
  persona: PersonaKey;
  onNavigatePage: (page: Page) => void;
  onNavigateTab: (tab: MainTab, subTab?: HealthSubTab) => void;
  onSwitchPersona: (key: PersonaKey) => void;
}

// (Intent routing handled by Claude Tool Use on the backend)

const PERSONA_DISPLAY: Record<PersonaKey, string> = {
  li_main:   '李健',
  li_father: '李长护',
  li_mother: '王双控',
  li_wife:   '张安康',
  li_child:  '李小朋友',
};

// 快捷操作入口
const QUICK_CHIPS = [
  { label: '预约挂号',  emoji: '🗓️', command: '帮我预约挂号' },
  { label: '线上续方',  emoji: '💊', command: '我需要线上续方' },
  { label: '我的健康分', emoji: '📊', command: '看看我的健康分' },
  { label: '保障分析',  emoji: '🛡️', command: '查看我的保障分' },
  { label: '附近场馆',  emoji: '🏃', command: '附近有哪些沪动保运动场馆' },
  { label: '年度账单',  emoji: '💰', command: '查看年度医保账单' },
  { label: '上传报告',  emoji: '📄', command: '上传报告' },
  { label: '联系家医',  emoji: '👨‍⚕️', command: '联系我的家庭医生' },
];

// ── Message types ─────────────────────────────────────────────────────────────

type Severity = 'low' | 'medium' | 'high';

type MsgContent =
  | { kind: 'text'; text: string }
  | { kind: 'chips' }
  | { kind: 'file'; name: string }
  | { kind: 'hgi-card'; personaName: string; hScore: number; pScore: number; total: number; label: string }
  | { kind: 'report'; title: string; findings: string[]; severity: Severity; summary: string }
  | { kind: 'recommendations'; dept: string; items: Array<{ hospital: string; dept: string; doctor: string; available: string }> }
  | { kind: 'actions'; prompt: string; msgId: string; items: Array<{ label: string; actionKey: string; variant: 'primary' | 'secondary' }> }
  | { kind: 'booking-confirm'; hospital: string; dept: string; doctor: string; time: string }
  | { kind: 'service-link' }
  | { kind: 'sync-notice' };

interface ChatMsg { id: string; from: 'ai' | 'user'; time: string; content: MsgContent; }

const ts = () => { const d = new Date(); return `${d.getHours().toString().padStart(2,'0')}:${d.getMinutes().toString().padStart(2,'0')}`; };
const uid = () => Math.random().toString(36).slice(2, 9);
const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

const WELCOME: ChatMsg[] = [
  {
    id: 'welcome', from: 'ai', time: ts(),
    content: { kind: 'text', text: '您好！我是 GRYBY 健康助手 👋\n\n您可以直接告诉我您想做什么，我来帮您操作；也可以上传医疗报告，我为您进行 AI 解读。\n\n以下是常用功能，点击即可快速启动：' },
  },
  { id: 'chips', from: 'ai', time: ts(), content: { kind: 'chips' } },
];

function getRecommendations(dept: string) {
  const [h1, h2] = [...cityConfig.sampleHospitals].sort(() => Math.random() - 0.5);
  return [
    { hospital: h1, dept, doctor: `${dept}主任医师`,   available: '明天 09:00' },
    { hospital: h2, dept, doctor: `${dept}副主任医师`, available: '后天 14:00' },
  ];
}

const ACCEPT = '.pdf,.jpg,.jpeg,.png,.gif,.webp,.heic';

// ── ServiceLinkCard (interactive, in-chat booking) ────────────────────────────

const SERVICE_TIERS = [
  { id: 'basic',   name: '基础陪诊', price: 298, desc: '全程陪同，协助挂号、候诊、取药', badge: '最受欢迎' },
  { id: 'premium', name: '深度陪护', price: 498, desc: '专业护理人员，含病情沟通与家属反馈', badge: '专业首选' },
];

const SERVICE_SLOTS = ['明天上午 9:00', '明天下午 14:00', '后天上午 9:00', '后天下午 14:00'];

const ServiceLinkCard: React.FC = () => {
  const [selectedTier, setSelectedTier] = useState<string>('basic');
  const [selectedSlot, setSelectedSlot] = useState<string>('');
  const [booking, setBooking] = useState(false);
  const [booked, setBooked] = useState(false);

  const tier = SERVICE_TIERS.find(t => t.id === selectedTier)!;

  const handleBook = async () => {
    if (!selectedSlot || booking || booked) return;
    setBooking(true);
    await new Promise(r => setTimeout(r, 1400));
    setBooking(false);
    setBooked(true);
  };

  if (booked) {
    return (
      <div className="bg-gradient-to-br from-purple-600 to-indigo-700 rounded-2xl rounded-bl-sm p-4 max-w-[280px] shadow-md">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-8 h-8 bg-white/20 rounded-full flex items-center justify-center">
            <CheckCircle className="w-4 h-4 text-white" />
          </div>
          <div>
            <p className="font-black text-white text-sm">预订成功！</p>
            <p className="text-[10px] text-white/60">专员将在24小时内与您联系</p>
          </div>
        </div>
        <div className="bg-white/10 border border-white/20 rounded-xl p-3 space-y-1.5">
          <div className="flex justify-between">
            <span className="text-[11px] text-white/60">服务</span>
            <span className="text-[11px] font-bold text-white">{tier.name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[11px] text-white/60">时间</span>
            <span className="text-[11px] font-bold text-white">{selectedSlot}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[11px] text-white/60">费用</span>
            <span className="text-[11px] font-bold text-emerald-300">¥{tier.price}</span>
          </div>
        </div>
        <p className="text-[10px] text-white/50 mt-3 text-center">✓ 支持7天无理由退款</p>
      </div>
    );
  }

  return (
    <div className="bg-gradient-to-br from-purple-50 to-indigo-50 border border-purple-200 rounded-2xl rounded-bl-sm p-4 max-w-[280px] shadow-sm">
      {/* Header */}
      <div className="flex items-start justify-between mb-2">
        <div>
          <p className="font-black text-purple-800 text-sm">专业陪诊陪护服务</p>
          <div className="flex items-center gap-1 mt-0.5">
            <div className="flex">
              {[1,2,3,4,5].map(i => (
                <Star key={i} className={`w-3 h-3 ${i <= 4 ? 'fill-amber-400 text-amber-400' : 'fill-amber-200 text-amber-200'}`} />
              ))}
            </div>
            <span className="text-[10px] font-bold text-amber-600">4.8</span>
            <span className="text-[10px] text-gray-400">· 89人本月使用</span>
          </div>
        </div>
        <div className="bg-purple-100 rounded-lg px-2 py-1">
          <p className="text-[9px] font-bold text-purple-600">持证上岗</p>
        </div>
      </div>

      {/* Tier selector */}
      <div className="space-y-2 mb-3">
        {SERVICE_TIERS.map(t => (
          <button
            key={t.id}
            onClick={() => setSelectedTier(t.id)}
            className={`w-full text-left rounded-xl border transition-all p-2.5 ${
              selectedTier === t.id
                ? 'border-purple-500 bg-white shadow-sm ring-1 ring-purple-400'
                : 'border-purple-100 bg-white/60'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                  selectedTier === t.id ? 'border-purple-600 bg-purple-600' : 'border-gray-300'
                }`}>
                  {selectedTier === t.id && <div className="w-1.5 h-1.5 bg-white rounded-full" />}
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-black text-gray-900">{t.name}</p>
                    <span className="text-[8px] bg-purple-100 text-purple-600 font-bold px-1.5 py-0.5 rounded-full">{t.badge}</span>
                  </div>
                  <p className="text-[10px] text-gray-500 leading-snug mt-0.5">{t.desc}</p>
                </div>
              </div>
              <p className="text-sm font-black text-purple-700 ml-2 shrink-0">¥{t.price}</p>
            </div>
          </button>
        ))}
      </div>

      {/* Time slot selector */}
      <div className="mb-3">
        <div className="flex items-center gap-1 mb-1.5">
          <Calendar className="w-3 h-3 text-purple-500" />
          <p className="text-[10px] font-bold text-purple-700">选择服务时间</p>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {SERVICE_SLOTS.map(slot => (
            <button
              key={slot}
              onClick={() => setSelectedSlot(slot)}
              className={`py-1.5 px-2 rounded-lg text-[10px] font-bold transition-all border ${
                selectedSlot === slot
                  ? 'bg-purple-600 text-white border-purple-600'
                  : 'bg-white text-gray-600 border-gray-200 active:bg-purple-50'
              }`}
            >
              {slot}
            </button>
          ))}
        </div>
        {!selectedSlot && (
          <p className="text-[9px] text-orange-500 font-medium mt-1">请选择服务时间</p>
        )}
      </div>

      {/* Book CTA */}
      <button
        onClick={handleBook}
        disabled={!selectedSlot || booking}
        className={`w-full py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all ${
          !selectedSlot
            ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
            : booking
            ? 'bg-purple-400 text-white'
            : 'bg-purple-600 text-white active:bg-purple-700 shadow-sm'
        }`}
      >
        {booking ? (
          <><Loader className="w-3.5 h-3.5 animate-spin" /> 处理中…</>
        ) : (
          <>¥{tier.price} · 立即预订 <ChevronRight className="w-3.5 h-3.5" /></>
        )}
      </button>

      {/* Trust strip */}
      <div className="flex items-center justify-center gap-2 mt-2.5">
        {['持证上岗', '7天退款', '24h响应'].map(t => (
          <div key={t} className="flex items-center gap-0.5">
            <Shield className="w-2.5 h-2.5 text-purple-400" />
            <span className="text-[9px] text-gray-400 font-medium">{t}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

// ── Component ─────────────────────────────────────────────────────────────────

const MedicalAssistantPage: React.FC<Props> = ({
  onBack, persona, onNavigatePage, onNavigateTab, onSwitchPersona,
}) => {
  const [messages, setMessages]        = useState<ChatMsg[]>(WELCOME);
  const [isTyping, setIsTyping]        = useState(false);
  const [resolvedActions, setResolved] = useState<Set<string>>(new Set());
  const [inputText, setInputText]      = useState('');
  const [busy, setBusy]                = useState(false);
  const [lastAnalysis, setLastAnalysis]= useState<ReportAnalysis | null>(null);
  const bottomRef    = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const currentPersonaRef = useRef<PersonaKey>(persona);

  // Keep ref in sync
  useEffect(() => { currentPersonaRef.current = persona; }, [persona]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, isTyping]);

  const push = (msg: Omit<ChatMsg, 'id' | 'time'>) => {
    const full: ChatMsg = { id: uid(), time: ts(), ...msg };
    setMessages(prev => [...prev, full]);
    return full.id;
  };
  const pushAi = async (content: MsgContent, ms = 0) => { await wait(ms); return push({ from: 'ai', content }); };

  // ── AI chat via Claude Tool Use ───────────────────────────────────────────

  const handleTextMessage = async (text: string) => {
    if (busy || !text.trim()) return;
    setInputText('');
    push({ from: 'user', content: { kind: 'text', text } });
    setBusy(true);
    setIsTyping(true);

    try {
      const response = await sendChatMessage(text, currentPersonaRef.current);
      setIsTyping(false);

      // Switch persona if Claude detected a family member
      if (response.switchPersona && response.switchPersona !== currentPersonaRef.current) {
        const personaName = PERSONA_DISPLAY[response.switchPersona as PersonaKey] ?? response.switchPersona;
        await pushAi({ kind: 'text', text: `好的，为您切换到「${personaName}」的视角 ✅` });
        onSwitchPersona(response.switchPersona as PersonaKey);
        currentPersonaRef.current = response.switchPersona as PersonaKey;
        await wait(400);
      }

      // Show Claude's reply
      if (response.reply) {
        await pushAi({ kind: 'text', text: response.reply });
      }

      // Navigate after showing the reply
      if (response.navigatePage || response.navigateTab) {
        await wait(1200);
        if (response.navigatePage) {
          onNavigatePage(response.navigatePage as Page);
        } else if (response.navigateTab) {
          onNavigateTab(response.navigateTab as MainTab);
        }
      }
    } catch (err: any) {
      setIsTyping(false);
      const errMsg = err?.message?.includes('503')
        ? 'AI助手当前未启用，已切换为人工/模板保底模式，请联系管理员确认配置。'
        : '抱歉，遇到了网络问题，请稍后重试 😔';
      await pushAi({ kind: 'text', text: errMsg });
    }

    setBusy(false);
  };

  // ── File upload + AI analysis ─────────────────────────────────────────────

  const handleFileSelected = async (file: File) => {
    if (busy) return;
    setBusy(true);
    push({ from: 'user', content: { kind: 'file', name: file.name } });
    setIsTyping(true);
    await wait(800);
    setIsTyping(false);
    await pushAi({ kind: 'text', text: `已收到「${file.name}」，正在进行 AI 解读…\n\n（通常需要 10–30 秒）` });
    setIsTyping(true);

    try {
      const analysis = await analyzeReport(file);
      setLastAnalysis(analysis);
      setIsTyping(false);

      await pushAi({
        kind: 'report',
        title: `${file.name.replace(/\.[^/.]+$/, '')} AI解读报告`,
        findings: analysis.findings,
        severity: analysis.severity,
        summary: analysis.summary,
      }, 300);

      const recIntro = analysis.severity === 'high'
        ? `⚠️ 发现需要重点关注的异常，建议您尽快前往${analysis.recommendedDept}就诊：`
        : `根据报告，为您推荐以下${analysis.recommendedDept}医生：`;
      await pushAi({ kind: 'text', text: recIntro }, 600);
      await pushAi({ kind: 'recommendations', dept: analysis.recommendedDept, items: getRecommendations(analysis.recommendedDept) }, 400);

      const bookMsgId = uid();
      await wait(700);
      setMessages(prev => [...prev, {
        id: bookMsgId, from: 'ai', time: ts(),
        content: {
          kind: 'actions',
          prompt: '需要我帮您预约吗？',
          msgId: bookMsgId,
          items: [
            { label: '帮我预约第一家', actionKey: `book:0:${bookMsgId}`, variant: 'primary' },
            { label: '暂不预约',       actionKey: `skip-book:${bookMsgId}`, variant: 'secondary' },
          ],
        },
      }]);
    } catch (err: any) {
      setIsTyping(false);
      await pushAi({
        kind: 'text',
        text: err?.message?.includes('503')
          ? '报告 AI 解读当前未启用，请联系管理员确认配置。'
          : `抱歉，报告解读遇到问题 😔\n\n${err.message || '请检查网络或稍后重试'}`,
      }, 300);
    }
    setBusy(false);
  };

  // ── Action buttons ────────────────────────────────────────────────────────

  const handleAction = async (actionKey: string, msgId: string) => {
    if (busy || resolvedActions.has(msgId)) return;
    setResolved(prev => new Set(prev).add(msgId));
    setBusy(true);
    const [action, ...rest] = actionKey.split(':');

    if (action === 'book') {
      const recs = lastAnalysis ? getRecommendations(lastAnalysis.recommendedDept) : [];
      const rec = recs[parseInt(rest[0])] ?? recs[0];
      push({ from: 'user', content: { kind: 'text', text: '帮我预约第一家' } });
      setIsTyping(true);
      await wait(1300);
      setIsTyping(false);
      await pushAi({ kind: 'booking-confirm', hospital: rec.hospital, dept: rec.dept, doctor: rec.doctor, time: rec.available });
      if (lastAnalysis?.severity === 'high') await pushAi({ kind: 'sync-notice' }, 600);
      const cId = uid();
      await wait(700);
      setMessages(prev => [...prev, {
        id: cId, from: 'ai', time: ts(),
        content: { kind: 'actions', prompt: '是否需要专业陪诊服务？', msgId: cId,
          items: [
            { label: '了解陪诊服务', actionKey: `companion:${cId}`, variant: 'primary' },
            { label: '不需要，谢谢', actionKey: `skip-companion:${cId}`, variant: 'secondary' },
          ],
        },
      }]);
    } else if (action === 'skip-book') {
      push({ from: 'user', content: { kind: 'text', text: '暂时不需要，谢谢' } });
      await pushAi({ kind: 'text', text: '好的！随时告诉我 😊 是否了解一下陪诊陪护服务？' }, 800);
      const cId = uid();
      await wait(400);
      setMessages(prev => [...prev, {
        id: cId, from: 'ai', time: ts(),
        content: { kind: 'actions', prompt: '', msgId: cId,
          items: [
            { label: '了解陪诊服务', actionKey: `companion:${cId}`, variant: 'primary' },
            { label: '不需要了',     actionKey: `skip-companion:${cId}`, variant: 'secondary' },
          ],
        },
      }]);
    } else if (action === 'companion') {
      push({ from: 'user', content: { kind: 'text', text: '了解陪诊服务' } });
      setIsTyping(true); await wait(1000); setIsTyping(false);
      await pushAi({ kind: 'service-link' });
      await pushAi({ kind: 'text', text: '支持微信支付，下单后24小时内安排专员联系。还有其他问题吗？' }, 500);
    } else if (action === 'skip-companion') {
      push({ from: 'user', content: { kind: 'text', text: '不需要了，谢谢' } });
      await pushAi({ kind: 'text', text: '祝您就诊顺利！有任何问题随时告诉我 💪' }, 800);
    }
    setBusy(false);
  };

  // ── Render helpers ────────────────────────────────────────────────────────

  const sev = (s: Severity) =>
    s === 'high'   ? 'text-red-600 bg-red-50 border-red-200'
    : s === 'medium' ? 'text-orange-600 bg-orange-50 border-orange-200'
    : 'text-blue-600 bg-blue-50 border-blue-200';

  const sevLabel = (s: Severity) =>
    s === 'high' ? '⚠️ 需要立即关注' : s === 'medium' ? '📌 建议尽快就诊' : '✅ 整体尚可';

  const fileIcon = (n: string) => {
    const e = n.split('.').pop()?.toLowerCase();
    return e === 'pdf' ? '📄' : ['jpg','jpeg','png','heic','gif','webp'].includes(e ?? '') ? '🖼️' : '📎';
  };

  const renderContent = (content: MsgContent, from: 'ai' | 'user') => {
    switch (content.kind) {

      case 'text':
        return (
          <div className={`px-3.5 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-line ${
            from === 'user'
              ? 'bg-blue-600 text-white rounded-br-sm'
              : 'bg-white text-gray-800 rounded-bl-sm border border-gray-100 shadow-sm'
          }`}>
            {content.text}
          </div>
        );

      case 'chips':
        return (
          <div className="flex flex-wrap gap-2 max-w-[300px]">
            {QUICK_CHIPS.map(chip => (
              <button
                key={chip.label}
                onClick={() => handleTextMessage(chip.command)}
                disabled={busy}
                className="flex items-center gap-1 bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700 active:scale-95 transition-all shadow-sm disabled:opacity-40"
              >
                <span>{chip.emoji}</span>
                <span>{chip.label}</span>
              </button>
            ))}
          </div>
        );

      case 'file':
        return (
          <div className="flex items-center gap-2.5 bg-white border border-blue-200 rounded-2xl rounded-br-sm px-3.5 py-2.5 shadow-sm max-w-[220px]">
            <span className="text-2xl shrink-0">{fileIcon(content.name)}</span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-gray-800 truncate">{content.name}</p>
              <p className="text-[10px] text-blue-500 mt-0.5">已发送 · AI 解读中</p>
            </div>
          </div>
        );

      case 'hgi-card':
        return (
          <div className="bg-gradient-to-br from-slate-50 to-slate-100 border border-slate-200 rounded-2xl rounded-bl-sm p-4 max-w-[280px] shadow-sm">
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-2">
              {content.personaName} 健康保障指数
            </p>
            <div className="flex items-end gap-2 mb-3">
              <span className="text-5xl font-black text-slate-800">{content.total}</span>
              <span className="text-xs bg-slate-800 text-white px-2 py-0.5 rounded mb-1 font-bold">{content.label}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-white rounded-xl p-2.5 border border-slate-100">
                <p className="text-[10px] text-blue-500 font-bold mb-0.5">健康分</p>
                <p className="text-2xl font-black text-blue-700">{content.hScore}</p>
              </div>
              <div className="bg-white rounded-xl p-2.5 border border-slate-100">
                <p className="text-[10px] text-indigo-500 font-bold mb-0.5">保障分</p>
                <p className="text-2xl font-black text-indigo-700">{content.pScore}</p>
              </div>
            </div>
            <div className="flex gap-2 mt-3">
              <button
                onClick={() => onNavigateTab('health')}
                className="flex-1 text-[11px] font-bold py-1.5 rounded-lg bg-blue-600 text-white"
              >
                健康详情
              </button>
              <button
                onClick={() => onNavigateTab('guarantee')}
                className="flex-1 text-[11px] font-bold py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700"
              >
                保障分析
              </button>
            </div>
          </div>
        );

      case 'report':
        return (
          <div className={`rounded-2xl rounded-bl-sm border p-4 shadow-sm max-w-[300px] ${sev(content.severity)}`}>
            <div className="flex items-center gap-2 mb-2">
              <Stethoscope className="w-4 h-4 shrink-0" />
              <p className="font-bold text-sm leading-tight">{content.title}</p>
            </div>
            <p className="text-[11px] mb-3 leading-relaxed opacity-80">{content.summary}</p>
            <ul className="space-y-1.5 mb-3">
              {content.findings.map((f, i) => (
                <li key={i} className="text-[11px] leading-relaxed flex gap-1.5">
                  <span className="shrink-0 mt-0.5">•</span><span>{f}</span>
                </li>
              ))}
            </ul>
            <div className={`text-[10px] font-bold px-2 py-1 rounded-lg inline-block border ${sev(content.severity)}`}>
              {sevLabel(content.severity)}
            </div>
          </div>
        );

      case 'recommendations':
        return (
          <div className="space-y-2 max-w-[300px]">
            {content.items.map((rec, i) => (
              <div key={i} className="bg-white rounded-xl border border-gray-100 shadow-sm p-3">
                <div className="flex items-start gap-2">
                  <div className="w-7 h-7 bg-blue-100 rounded-lg flex items-center justify-center shrink-0 mt-0.5">
                    <Building2 className="w-3.5 h-3.5 text-blue-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-gray-900 text-xs">{rec.hospital}</p>
                    <p className="text-[11px] text-gray-500 mt-0.5">{rec.dept} · {rec.doctor}</p>
                    <div className="flex items-center gap-1 mt-1.5">
                      <Clock className="w-3 h-3 text-green-500" />
                      <span className="text-[11px] text-green-600 font-medium">{rec.available}</span>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        );

      case 'actions':
        return (
          <div className="max-w-[280px]">
            {content.prompt && (
              <div className="bg-white border border-gray-100 shadow-sm rounded-2xl rounded-bl-sm px-3.5 py-2.5 mb-2.5 text-sm text-gray-800 leading-relaxed">
                {content.prompt}
              </div>
            )}
            <div className="flex gap-2 flex-wrap">
              {content.items.map(btn => {
                const resolved = resolvedActions.has(content.msgId);
                return (
                  <button
                    key={btn.actionKey}
                    onClick={() => !resolved && handleAction(btn.actionKey, content.msgId)}
                    disabled={resolved}
                    className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                      resolved
                        ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                        : btn.variant === 'primary'
                          ? 'bg-blue-600 text-white active:bg-blue-700 shadow-sm'
                          : 'bg-white border border-gray-200 text-gray-600 active:bg-gray-50'
                    }`}
                  >
                    {btn.label}
                  </button>
                );
              })}
            </div>
          </div>
        );

      case 'booking-confirm':
        return (
          <div className="bg-green-50 border border-green-200 rounded-2xl rounded-bl-sm p-4 max-w-[280px] shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <CheckCircle className="w-4 h-4 text-green-600 shrink-0" />
              <p className="font-bold text-green-700 text-sm">预约已确认！</p>
            </div>
            <div className="space-y-1 text-xs text-gray-700">
              <p><span className="text-gray-400">医院：</span>{content.hospital}</p>
              <p><span className="text-gray-400">科室：</span>{content.dept}</p>
              <p><span className="text-gray-400">医生：</span>{content.doctor}</p>
              <p><span className="text-gray-400">时间：</span>{content.time}</p>
            </div>
            <p className="text-[10px] text-green-600 mt-2 font-medium">就诊提醒已加入日程 ✓</p>
          </div>
        );

      case 'service-link':
        return <ServiceLinkCard />;

      case 'sync-notice':
        return (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl rounded-bl-sm px-3.5 py-2.5 max-w-[280px] shadow-sm">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <p className="text-[11px] text-amber-700 leading-relaxed">
                <span className="font-bold">已同步至家庭医生。</span>
                检测到重要异常，系统已通知家庭医生并创建随访任务。
              </p>
            </div>
          </div>
        );

      default: return null;
    }
  };

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="h-full bg-gray-50 flex flex-col">
      {/* Header */}
      <div className="bg-white px-4 py-3 flex items-center border-b border-gray-100 h-[64px] shrink-0">
        <button onClick={onBack} className="p-1 -ml-2">
          <ChevronLeft className="w-6 h-6 text-gray-700" />
        </button>
        <div className="flex-1 text-center pr-6">
          <div className="flex items-center justify-center gap-1.5">
            <Zap className="w-4 h-4 text-blue-600" />
            <p className="text-sm font-bold text-gray-900">GRYBY 健康助手</p>
          </div>
          <p className="text-[10px] text-green-500 font-medium">● AI 对话助手</p>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        <p className="text-center text-[10px] text-gray-400 mb-2">今天</p>
        {messages.map(msg => (
          <div key={msg.id} className={`flex ${msg.from === 'user' ? 'justify-end' : 'justify-start'} gap-2`}>
            {msg.from === 'ai' && (
              <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center shrink-0 mt-0.5">
                <Bot className="w-4 h-4 text-white" />
              </div>
            )}
            <div className={`max-w-[85%] flex flex-col ${msg.from === 'user' ? 'items-end' : 'items-start'}`}>
              {renderContent(msg.content, msg.from)}
              <span className="text-[9px] text-gray-400 mt-1 px-1">{msg.time}</span>
            </div>
          </div>
        ))}
        {isTyping && (
          <div className="flex justify-start gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center shrink-0 mt-0.5">
              <Bot className="w-4 h-4 text-white" />
            </div>
            <div className="bg-white rounded-2xl rounded-bl-sm border border-gray-100 shadow-sm px-4 py-3 flex gap-1 items-center">
              <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
              <span className="w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPT}
        className="hidden"
        onChange={e => {
          const file = e.target.files?.[0];
          if (file) handleFileSelected(file);
          e.target.value = '';
        }}
      />

      {/* Input bar */}
      <div className="bg-white border-t border-gray-100 px-3 py-2.5 flex gap-2 items-center shrink-0">
        <button
          onClick={() => !busy && fileInputRef.current?.click()}
          disabled={busy}
          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
            busy ? 'bg-gray-100 text-gray-300' : 'bg-gray-100 text-gray-500 active:bg-blue-100 active:text-blue-600'
          }`}
          title="上传报告"
        >
          <Paperclip className="w-4 h-4" />
        </button>
        <input
          type="text"
          value={inputText}
          onChange={e => setInputText(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleTextMessage(inputText)}
          placeholder="输入任何问题，或说「帮我挂号」「看健康分」…"
          className="flex-1 bg-gray-100 rounded-xl px-4 py-2.5 text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none"
        />
        <button
          onClick={() => handleTextMessage(inputText)}
          disabled={!inputText.trim() || busy}
          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
            inputText.trim() && !busy ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-400'
          }`}
        >
          <Send className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export default MedicalAssistantPage;
