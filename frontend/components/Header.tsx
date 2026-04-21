import React, { useState } from 'react';
import { MoreHorizontal, Check, Users } from 'lucide-react';
import { PersonaKey, InsuranceType } from '../types';

interface HeaderProps {
    title: string;
    activePersona: PersonaKey;
    onSwitchPersona: (key: PersonaKey) => void;
}

interface PersonaData {
  name: string;
  age: string;
  insurance: InsuranceType;
  role: string;
  status: string;
  avatar: string;
}

export const personas: Record<PersonaKey, PersonaData> = {
  li_main: { name: '李健', age: '45岁', insurance: '职工医保', role: '本人', status: '亚健康', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Felix' },
  li_father: { name: '李长护', age: '76岁', insurance: '职工医保', role: '父亲', status: '长护照护中', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Grumpy' },
  li_mother: { name: '王双控', age: '74岁', insurance: '居民医保', role: '母亲', status: '门慢特管理', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Mimi' },
  li_wife: { name: '张安康', age: '42岁', insurance: '职工医保', role: '妻子', status: '健康活力', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Aneka' },
  li_child: { name: '李小康', age: '10岁', insurance: '居民医保', role: '孩子', status: '视力风险', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Oliver' },
};

const Header: React.FC<HeaderProps> = ({ title, activePersona, onSwitchPersona }) => {
  const [showSwitch, setShowSwitch] = useState(false);
  const current = personas[activePersona];

  return (
    <div className="bg-white px-4 py-3 flex justify-between items-center sticky top-0 z-50 border-b border-gray-100 h-[64px]">
      <div className="flex items-center gap-2">
        <div className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center border border-gray-200 overflow-hidden shrink-0">
           <img src={current.avatar} alt="Avatar" className="w-full h-full object-cover" />
        </div>
        <div className="flex flex-col truncate max-w-[120px]">
            <span className="text-xs font-bold text-gray-900 truncate">{current.name}</span>
            <div className="flex items-center gap-1">
              <span className="text-[10px] text-gray-500 whitespace-nowrap">{current.age} · {current.insurance}</span>
            </div>
            {activePersona !== 'li_main' && (
              <span className="text-[8px] text-blue-500 font-bold">由李健代办</span>
            )}
        </div>
      </div>
      
      <h1 className="text-sm font-bold text-gray-800 absolute left-1/2 -translate-x-1/2 whitespace-nowrap">
        {title}
      </h1>

      <button onClick={() => setShowSwitch(true)} className="p-2 hover:bg-gray-50 rounded-full">
        <MoreHorizontal className="w-5 h-5 text-gray-600" />
      </button>

      {showSwitch && (
        <div 
          className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex items-end justify-center max-w-md mx-auto"
          onClick={() => setShowSwitch(false)}
        >
          <div 
            className="bg-white w-full rounded-t-2xl p-5 animate-in slide-in-from-bottom duration-300"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-lg text-gray-900 flex items-center gap-2">
                <Users className="w-5 h-5 text-blue-600" /> 切换展示成员视角
              </h3>
              <button onClick={() => setShowSwitch(false)} className="text-sm text-gray-400 font-bold">关闭</button>
            </div>
            <div className="space-y-3 max-h-[60vh] overflow-y-auto pb-4">
              {(Object.entries(personas) as [PersonaKey, any][]).map(([key, data]) => (
                <div 
                  key={key}
                  onClick={() => {
                    onSwitchPersona(key);
                    setShowSwitch(false);
                  }}
                  className={`flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer ${
                    activePersona === key ? 'border-blue-600 bg-blue-50' : 'border-gray-100 hover:bg-gray-50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-gray-200 border border-white overflow-hidden shrink-0">
                      <img src={data.avatar} alt={data.name} className="w-full h-full object-cover" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-gray-900 text-sm">{data.name}</span>
                        <span className="text-[10px] bg-gray-200 text-gray-600 px-1.5 py-0.5 rounded">{data.role}</span>
                      </div>
                      <span className="text-[10px] text-gray-500">{data.status} · {data.age}</span>
                    </div>
                  </div>
                  {activePersona === key && <Check className="w-5 h-5 text-blue-600" />}
                </div>
              ))}
            </div>
            <p className="text-[10px] text-gray-400 text-center mt-2 font-medium">切换视角后可查看该成员健康保障详情并代办任务</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default Header;