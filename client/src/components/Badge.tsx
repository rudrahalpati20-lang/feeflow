import React from 'react';

interface BadgeProps {
  status: string;
  size?: 'sm' | 'md';
}

export const StatusBadge: React.FC<BadgeProps> = ({ status, size = 'sm' }) => {
  const norm = status?.toUpperCase() || 'PENDING';

  let colorClasses = 'bg-slate-100 text-slate-700 border-slate-200';
  let dotColor = 'bg-slate-400';
  let label = norm;

  if (norm === 'PAID' || norm === 'SUCCESS' || norm === 'ACTIVE') {
    colorClasses = 'bg-emerald-50 text-emerald-700 border-emerald-200 ring-emerald-500/10';
    dotColor = 'bg-emerald-500';
    label = norm === 'PAID' ? 'Fully Paid' : norm === 'ACTIVE' ? 'Active' : 'Successful';
  } else if (norm === 'PARTIAL') {
    colorClasses = 'bg-amber-50 text-amber-700 border-amber-200 ring-amber-500/10';
    dotColor = 'bg-amber-500';
    label = 'Partial Paid';
  } else if (norm === 'OVERDUE') {
    colorClasses = 'bg-rose-50 text-rose-700 border-rose-200 ring-rose-500/10';
    dotColor = 'bg-rose-500 animate-pulse';
    label = 'Overdue';
  } else if (norm === 'PENDING') {
    colorClasses = 'bg-blue-50 text-blue-700 border-blue-200 ring-blue-500/10';
    dotColor = 'bg-blue-500';
    label = 'Pending';
  } else if (norm === 'SENT') {
    colorClasses = 'bg-purple-50 text-purple-700 border-purple-200';
    dotColor = 'bg-purple-500';
    label = 'Notice Sent';
  }

  const sizeClasses = size === 'sm' ? 'px-2.5 py-0.5 text-xs' : 'px-3 py-1 text-sm';

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium rounded-full border shadow-sm ${sizeClasses} ${colorClasses}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
      {label}
    </span>
  );
};
