import React from 'react';

interface ScoreGaugeProps {
  score: number;
  label: string;
  subLabel: string;
  type: 'H' | 'P';
  onClick?: () => void;
}

const ScoreGauge: React.FC<ScoreGaugeProps> = ({ score, label, subLabel, type, onClick }) => {
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const progress = score / 100;
  const dashoffset = circumference * (1 - progress);

  let colorClass = 'text-green-500';
  let bgColorClass = 'bg-green-50';
  if (score < 60) {
    colorClass = 'text-red-500';
    bgColorClass = 'bg-red-50';
  } else if (score < 80) {
    colorClass = 'text-yellow-500';
    bgColorClass = 'bg-yellow-50';
  }

  return (
    <div 
      className={`flex flex-col items-center p-3 rounded-xl ${bgColorClass} cursor-pointer transition-transform active:scale-95`}
      onClick={onClick}
    >
      <div className="relative w-24 h-24 mb-2">
        <svg className="w-full h-full transform -rotate-90" viewBox="0 0 80 80">
          {/* Background Circle */}
          <circle
            cx="40"
            cy="40"
            r={radius}
            stroke="currentColor"
            strokeWidth="8"
            fill="transparent"
            className="text-gray-200"
          />
          {/* Progress Circle */}
          <circle
            cx="40"
            cy="40"
            r={radius}
            stroke="currentColor"
            strokeWidth="8"
            fill="transparent"
            strokeDasharray={circumference}
            strokeDashoffset={dashoffset}
            strokeLinecap="round"
            className={`${colorClass} transition-all duration-1000 ease-out`}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center flex-col">
          <span className={`text-2xl font-bold ${colorClass}`}>
            {type} {score}
          </span>
        </div>
      </div>
      <div className="text-center">
        <div className="text-xs text-gray-500 font-medium mb-1">{label}</div>
        <div className={`text-xs font-bold ${colorClass}`}>{subLabel}</div>
      </div>
    </div>
  );
};

export default ScoreGauge;