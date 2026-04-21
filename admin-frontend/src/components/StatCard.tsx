import React from 'react';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  label: string;
  value: string | number;
  sub?: string;
  icon: LucideIcon;
  color: 'blue' | 'green' | 'amber' | 'red' | 'indigo' | 'purple' | 'teal' | 'gray';
  trend?: 'up' | 'down' | 'neutral';
}

const COLOR_MAP = {
  blue:   { bg: 'bg-blue-50',   text: 'text-blue-600',   icon: 'bg-blue-100' },
  green:  { bg: 'bg-green-50',  text: 'text-green-600',  icon: 'bg-green-100' },
  amber:  { bg: 'bg-amber-50',  text: 'text-amber-600',  icon: 'bg-amber-100' },
  red:    { bg: 'bg-red-50',    text: 'text-red-600',    icon: 'bg-red-100' },
  indigo: { bg: 'bg-indigo-50', text: 'text-indigo-600', icon: 'bg-indigo-100' },
  purple: { bg: 'bg-purple-50', text: 'text-purple-600', icon: 'bg-purple-100' },
  teal:   { bg: 'bg-teal-50',   text: 'text-teal-600',   icon: 'bg-teal-100' },
  gray:   { bg: 'bg-gray-50',   text: 'text-gray-600',   icon: 'bg-gray-100' },
};

const StatCard: React.FC<StatCardProps> = ({ label, value, sub, icon: Icon, color }) => {
  const c = COLOR_MAP[color];
  return (
    <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 flex items-start gap-4">
      <div className={`w-11 h-11 ${c.icon} rounded-xl flex items-center justify-center shrink-0`}>
        <Icon className={`w-5 h-5 ${c.text}`} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium text-gray-400 mb-1">{label}</p>
        <p className={`text-2xl font-black ${c.text}`}>{value}</p>
        {sub && <p className="text-[11px] text-gray-400 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
};

export default StatCard;
