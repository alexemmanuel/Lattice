import React from 'react';

interface ThemeIconProps {
  isDark: boolean;
  className?: string;
}

/**
 * Single unified contrast icon for toggling Light and Dark themes across all pages.
 */
export const ThemeIcon: React.FC<ThemeIconProps> = ({ isDark, className = 'w-4 h-4' }) => {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`${className} transition-transform duration-200 ${isDark ? 'rotate-180' : 'rotate-0'}`}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3a9 9 0 0 1 0 18Z" fill="currentColor" stroke="none" />
    </svg>
  );
};
