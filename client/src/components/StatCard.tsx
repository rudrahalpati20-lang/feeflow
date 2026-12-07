import React from 'react';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  iconBgColor?: string;
  iconColor?: string;
  trend?: {
    value: string;
    isPositive?: boolean;
    label: string;
  };
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  iconBgColor = 'bg-slate-100',
  iconColor = 'text-slate-900',
  trend,
}) => {
  return (
    <div className="bg-[#FFFDF9] rounded-3xl border border-[#EAE1D3] p-5 shadow-soft hover:shadow-md transition-all">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#6E655D]">{title}</p>
          <h3 className="text-2xl font-extrabold text-[#181512] mt-1 tracking-tight">{value}</h3>
          {subtitle && <p className="text-xs text-[#857B70] mt-1">{subtitle}</p>}
        </div>
        <div className={`p-3 rounded-2xl ${iconBgColor} ${iconColor}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>

      {trend && (
        <div className="mt-4 pt-3 border-t border-[#F0E8DA] flex items-center gap-1.5 text-xs">
          <span
            className={`font-bold px-2.5 py-0.5 rounded-full ${
              trend.isPositive ? 'bg-[#DCFCE7] text-[#15803D]' : 'bg-[#FFE4E6] text-[#BE123C]'
            }`}
          >
            {trend.value}
          </span>
          <span className="text-[#6E655D]">{trend.label}</span>
        </div>
      )}
    </div>
  );
};
