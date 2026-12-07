import React from 'react';

interface DHubLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showWordmark?: boolean;
  wordmark?: string;
  subtitle?: string;
  wrapSubtitle?: boolean;
  iconClassName?: string;
}

const SIZE_CLASSES: Record<NonNullable<DHubLogoProps['size']>, string> = {
  sm: 'w-8 h-8',
  md: 'w-10 h-10',
  lg: 'w-14 h-14',
  xl: 'w-20 h-20',
};

export const DHubLogo: React.FC<DHubLogoProps> = ({
  size = 'md',
  showWordmark = false,
  wordmark = 'D Hub Studios',
  subtitle,
  wrapSubtitle = false,
  iconClassName,
}) => {
  return (
    <div className="inline-flex items-center gap-2.5 sm:gap-3 min-w-0 max-w-full">
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={`${iconClassName ?? SIZE_CLASSES[size]} shrink-0`}
      >
        <rect
          width="64"
          height="64"
          rx="16"
          className="fill-slate-900"
        />
        <rect
          x="1.5"
          y="1.5"
          width="61"
          height="61"
          rx="14.5"
          className="stroke-slate-700/60"
          strokeWidth="1.5"
        />
        {/* Architectural D monogram */}
        <path
          d="M19 17.5H31.5C40.0604 17.5 46.5 23.6284 46.5 32C46.5 40.3716 40.0604 46.5 31.5 46.5H19V17.5Z"
          stroke="white"
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
        <path
          d="M27.5 26V38"
          stroke="white"
          strokeWidth="4"
          strokeLinecap="round"
        />
        {/* Hub accent node */}
        <circle cx="35.5" cy="32" r="3.5" fill="#2DD4BF" />
      </svg>

      {showWordmark && (
        <div className="min-w-0 flex-1">
          <span className="block text-sm sm:text-base font-bold tracking-tight text-slate-900 leading-tight whitespace-nowrap truncate">
            {wordmark}
          </span>
          {subtitle && (
            <span
              className={
                wrapSubtitle
                  ? 'block text-[11px] font-medium text-slate-500 leading-snug whitespace-normal break-words'
                  : 'block text-[11px] text-slate-500 truncate'
              }
            >
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
