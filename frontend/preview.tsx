import React, { useState } from 'react';
import ReactDOM from 'react-dom/client';
import OverviewTabV2 from './components/OverviewTabV2';
import GuaranteeTabV2 from './components/GuaranteeTabV2';
import { PersonaKey } from './types';

const PERSONAS: { key: PersonaKey; label: string }[] = [
  { key: 'li_main',   label: '李健（主）' },
  { key: 'li_father', label: '李长护' },
  { key: 'li_mother', label: '王双控' },
  { key: 'li_wife',   label: '张安康' },
  { key: 'li_child',  label: '李小朋友' },
];

const COMPONENTS: { key: 'overview' | 'guarantee'; label: string; headerTitle: string; tabIndex: number }[] = [
  { key: 'overview',  label: '总览页 V2',   headerTitle: '健康保障总览', tabIndex: 0 },
  { key: 'guarantee', label: '保障页 V2',   headerTitle: '我的保障',     tabIndex: 2 },
];

const PreviewApp: React.FC = () => {
  const [persona, setPersona] = useState<PersonaKey>('li_main');
  const [activeComp, setActiveComp] = useState<'overview' | 'guarantee'>('overview');

  const comp = COMPONENTS.find(c => c.key === activeComp)!;

  return (
    <div className="min-h-screen bg-gray-200 flex flex-col items-center py-8 gap-4">

      {/* Component switcher */}
      <div className="flex gap-2">
        {COMPONENTS.map(c => (
          <button
            key={c.key}
            onClick={() => setActiveComp(c.key)}
            className={`px-4 py-1.5 rounded-full text-xs font-black border transition-all ${
              activeComp === c.key
                ? 'bg-gray-900 text-white border-gray-900'
                : 'bg-white text-gray-600 border-gray-300 hover:border-gray-500'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Persona switcher */}
      <div className="flex gap-2 flex-wrap justify-center">
        {PERSONAS.map(p => (
          <button
            key={p.key}
            onClick={() => setPersona(p.key)}
            className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
              persona === p.key
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-gray-600 border-gray-300 hover:border-blue-400'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Phone frame — transform 让 fixed 子元素相对此框定位 */}
      <div className="w-[390px] h-[844px] bg-white rounded-[40px] shadow-2xl overflow-hidden border-4 border-gray-800 relative" style={{ transform: 'translateZ(0)' }}>
        {/* Status bar */}
        <div className="h-11 bg-gray-900 flex items-center justify-between px-6">
          <span className="text-white text-xs font-bold">9:41</span>
          <div className="flex gap-1.5 items-center">
            <div className="w-4 h-2 border border-white/70 rounded-sm">
              <div className="w-3/4 h-full bg-white/70 rounded-sm" />
            </div>
          </div>
        </div>

        {/* Header */}
        <div className="bg-white px-4 py-3 flex items-center justify-between border-b border-gray-100">
          <span className="text-sm font-black text-gray-900">{comp.headerTitle}</span>
          <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center">
            <span className="text-xs font-bold text-blue-600">李</span>
          </div>
        </div>

        {/* Content - scrollable area */}
        <div className="overflow-y-auto" style={{ height: 'calc(844px - 44px - 52px - 64px)' }}>
          {activeComp === 'overview' && (
            <OverviewTabV2
              persona={persona}
              onNavigate={(tab, subTab) => console.log('navigate', tab, subTab)}
              onNavigatePage={(page) => console.log('page', page)}
            />
          )}
          {activeComp === 'guarantee' && (
            <GuaranteeTabV2
              persona={persona}
              onNavigatePage={(page) => console.log('page', page)}
              onNavigateHealth={(tab, subTab) => console.log('navigate', tab, subTab)}
            />
          )}
        </div>

        {/* Tab bar */}
        <div className="absolute bottom-0 left-0 right-0 h-16 bg-white border-t border-gray-100 flex items-center justify-around px-2">
          {['总览','健康','保障','档案','我的'].map((t, i) => (
            <div key={t} className={`flex flex-col items-center gap-0.5 ${i === comp.tabIndex ? 'text-blue-600' : 'text-gray-400'}`}>
              <div className="w-5 h-5 rounded opacity-40" style={{ background: 'currentColor' }} />
              <span className="text-[10px] font-bold">{t}</span>
            </div>
          ))}
        </div>
      </div>

      <p className="text-xs text-gray-500">预览版 · 确认后替换现有页面</p>
    </div>
  );
};

ReactDOM.createRoot(document.getElementById('root')!).render(<PreviewApp />);
