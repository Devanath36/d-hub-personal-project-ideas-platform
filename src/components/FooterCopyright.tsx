import React from 'react';

interface FooterCopyrightProps {
  variant?: 'glass' | 'workspace' | 'dark' | 'plain';
  compact?: boolean;
  className?: string;
}

export const DHUB_BRAND_NAME = 'D Hub Studios';
export const DHUB_BRAND_CREDIT = 'A Nexora Labs Creation';
export const DHUB_TAGLINE = 'Plan. Build. Innovate.';
export const DHUB_INNOVATION_LINE = 'Innovation • Technology • Development';
export const DHUB_COPYRIGHT_TEXT = '© 2027 All Rights Reserved.';

export const FooterCopyright: React.FC<FooterCopyrightProps> = ({
  variant = 'workspace',
  compact = false,
  className = '',
}) => {
  const isDark = variant === 'dark';

  const outerStyles =
    variant === 'glass'
      ? compact
        ? 'relative z-10 w-full px-3 sm:px-6 pt-1 pb-3 sm:pt-2 sm:pb-5 flex justify-center shrink-0'
        : 'relative z-10 w-full px-4 sm:px-6 pt-2 pb-5 flex justify-center shrink-0'
      : variant === 'dark'
        ? 'relative z-10 w-full px-4 sm:px-6 pt-3 pb-5 flex justify-center shrink-0'
        : variant === 'plain'
          ? 'w-full px-4 sm:px-6 py-5 flex justify-center shrink-0'
          : 'w-full px-4 sm:px-6 lg:px-8 pt-4 pb-20 lg:pb-6 flex justify-center shrink-0';

  const cardStyles = isDark
    ? 'w-full max-w-sm sm:max-w-md mx-auto rounded-2xl border border-white/15 bg-white/5 backdrop-blur-md px-5 py-4 sm:px-7 sm:py-5 flex flex-col items-center text-center shadow-[0_8px_24px_rgba(0,0,0,0.2)]'
    : compact
      ? 'w-full max-w-sm sm:max-w-md mx-auto rounded-2xl border border-slate-200/85 bg-white/85 backdrop-blur-md px-4 py-2.5 sm:px-6 sm:py-3.5 flex flex-col items-center text-center shadow-[0_6px_24px_rgba(15,23,42,0.04)]'
      : 'w-full max-w-sm sm:max-w-md mx-auto rounded-2xl border border-slate-200/85 bg-white/85 backdrop-blur-md px-5 py-4 sm:px-7 sm:py-5 flex flex-col items-center text-center shadow-[0_6px_24px_rgba(15,23,42,0.04)]';

  return (
    <footer className={`${outerStyles} ${className}`.trim()}>
      <div className={cardStyles}>
        <p
          className={`${
            compact ? 'text-sm sm:text-base' : 'text-base sm:text-lg'
          } font-bold tracking-tight leading-snug ${
            isDark ? 'text-white' : 'text-slate-900'
          }`}
        >
          {DHUB_BRAND_NAME}
        </p>

        <p
          className={`${
            compact ? 'mt-0.5 text-[11px] sm:text-xs' : 'mt-0.5 text-xs sm:text-[13px]'
          } italic font-medium ${
            isDark ? 'text-slate-300' : 'text-slate-600'
          }`}
        >
          {DHUB_BRAND_CREDIT}
        </p>

        <p
          className={`${
            compact ? 'mt-1.5 sm:mt-2 text-xs sm:text-[13px]' : 'mt-2.5 text-xs sm:text-sm'
          } font-semibold tracking-wide ${
            isDark ? 'text-emerald-400' : 'text-emerald-700'
          }`}
        >
          {DHUB_TAGLINE}
        </p>

        <p
          className={`${
            compact ? 'mt-0.5 sm:mt-1 text-[10px] sm:text-[11px]' : 'mt-1 text-[11px] sm:text-xs'
          } font-medium tracking-wide ${
            isDark ? 'text-slate-300' : 'text-slate-500'
          }`}
        >
          {DHUB_INNOVATION_LINE}
        </p>

        <div
          aria-hidden="true"
          className={`${
            compact ? 'my-1.5 sm:my-2.5' : 'my-3'
          } h-px w-full max-w-[240px] mx-auto ${
            isDark ? 'bg-white/15' : 'bg-slate-200/90'
          }`}
        />

        <p
          className={`${
            compact ? 'text-[10px] sm:text-[11px]' : 'text-[11px] sm:text-xs'
          } font-medium leading-snug ${
            isDark ? 'text-slate-400' : 'text-slate-500'
          }`}
        >
          {DHUB_COPYRIGHT_TEXT}
        </p>
      </div>
    </footer>
  );
};
