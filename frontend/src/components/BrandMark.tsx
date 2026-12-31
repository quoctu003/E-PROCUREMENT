import React from 'react';

interface BrandMarkProps {
  size?: 'sm' | 'md';
  subtitle?: string;
  inverted?: boolean;
}

export const BrandMark: React.FC<BrandMarkProps> = ({ size = 'md', subtitle, inverted = false }) => {
  const dim = size === 'sm' ? 'w-8 h-8' : 'w-9 h-9';
  return (
    <div className="flex items-center gap-2.5">
      <svg className={`${dim} shrink-0`} viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <rect width="36" height="36" rx="7" fill={inverted ? '#1B56A8' : '#0F2537'} />
        <path d="M9.5 11H13.1L17.9 23.2L22.7 11H26.3L19.6 26.5H16.2L9.5 11Z" fill="#FFFFFF" />
        <rect x="24" y="23" width="4" height="3.5" rx="0.8" fill={inverted ? '#93C5FD' : '#3B82F6'} />
      </svg>
      <div className="leading-tight">
        <span
          className={`font-bold tracking-tight text-[15.5px] block ${
            inverted ? 'text-white' : 'text-[#0F2537]'
          }`}
        >
          VietProcure
        </span>
        {subtitle && (
          <span
            className={`text-[11px] font-medium block mt-0.5 ${
              inverted ? 'text-slate-300' : 'text-[#5A6778]'
            }`}
          >
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
};
