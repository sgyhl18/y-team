import React from 'react';
import { EyeOff } from 'lucide-react';

interface PilotHiddenPageProps {
  title: string;
  description?: string;
}

const PilotHiddenPage: React.FC<PilotHiddenPageProps> = ({ title, description }) => {
  return (
    <div className="p-8 h-full flex items-center justify-center">
      <div className="max-w-lg w-full bg-white border border-amber-200 rounded-2xl p-8 text-center shadow-sm">
        <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-amber-50 flex items-center justify-center">
          <EyeOff className="w-7 h-7 text-amber-600" />
        </div>
        <h2 className="text-lg font-black text-gray-900 mb-2">{title} 已在试点中隐藏</h2>
        <p className="text-sm text-gray-500 leading-relaxed">
          {description ?? '当前页面仍依赖模拟口径或未接真实链路。按试点规则，页面已从导航移除，避免误导运营或监管使用。'}
        </p>
      </div>
    </div>
  );
};

export default PilotHiddenPage;
