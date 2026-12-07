import React from 'react';

interface BadgeProps {
  status: string;
  size?: 'sm' | 'md';
}

export const StatusBadge: React.FC<BadgeProps> = ({ status, size = 'sm' }) => {
  const norm = status?.toUpperCase() || 'PENDING';

  let colorClasses = 'bg-[#F3ECE1] text-[#575049] border-[#EAE1D3]';
  let dotColor = 'bg-[#9A9086]';
  let label = norm;

  if (norm === 'PAID' || norm === 'SUCCESS' || norm === 'ACTIVE') {
    colorClasses = 'bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]';
    dotColor = 'bg-[#22C55E]';
    label = norm === 'PAID' ? 'Fully Paid' : norm === 'ACTIVE' ? 'Active' : 'Successful';
  } else if (norm === 'PARTIAL') {
    colorClasses = 'bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]';
    dotColor = 'bg-[#F59E0B]';
    label = 'Partial Paid';
  } else if (norm === 'OVERDUE') {
    colorClasses = 'bg-[#FFE4E6] text-[#BE123C] border-[#FECDD3]';
    dotColor = 'bg-[#F43F5E] animate-pulse';
    label = 'Overdue';
  } else if (norm === 'PENDING') {
    colorClasses = 'bg-[#E0F2FE] text-[#0369A1] border-[#BAE6FD]';
    dotColor = 'bg-[#0EA5E9]';
    label = 'Pending';
  } else if (norm === 'SENT') {
    colorClasses = 'bg-[#EDE9FE] text-[#6D28D9] border-[#DDD6FE]';
    dotColor = 'bg-[#8B5CF6]';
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
