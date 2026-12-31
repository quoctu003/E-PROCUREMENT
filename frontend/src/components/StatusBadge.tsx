import React from 'react';
import { STATUS_CONFIG } from '../lib/format';

interface StatusBadgeProps {
  status: string;
  namespace?: 'default' | 'approval' | 'rfq';
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, namespace = 'default', className = '' }) => {
  const key = namespace === 'default' ? status : `${namespace}_${status}`;
  const cfg = STATUS_CONFIG[key] || STATUS_CONFIG[status] || {
    label: status,
    className: 'bg-[#F3F2EE] text-[#4A505C] border-[#DDDAD2]',
    dotClass: 'bg-[#767D8A]',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11.5px] font-semibold border whitespace-nowrap ${cfg.className} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${cfg.dotClass || 'bg-current'}`} />
      {cfg.label}
    </span>
  );
};
