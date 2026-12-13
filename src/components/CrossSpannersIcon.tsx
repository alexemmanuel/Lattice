import React from 'react';

interface IconProps {
  className?: string;
}

/**
 * Crossed Spanners icon used for Hints, Insights, and Hint Sparks across all Lattice games.
 */
export const CrossSpannersIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {/* Spanner 1: top-left jaw to bottom-right jaw */}
      <path d="M5.2 3.4a3.2 3.2 0 0 1 3.7 4.4l7.3 7.3a3.2 3.2 0 0 1 4.4 3.7l-1.9-1.9-1.8 1.8 1.9 1.9a3.2 3.2 0 0 1-3.7-4.4l-7.3-7.3a3.2 3.2 0 0 1-4.4-3.7l1.9 1.9 1.8-1.8-1.9-1.9Z" />
      {/* Spanner 2: top-right jaw to bottom-left jaw */}
      <path d="M18.8 3.4a3.2 3.2 0 0 0-3.7 4.4l-2.3 2.3" />
      <path d="M10.1 12.8 7.8 15.1a3.2 3.2 0 0 0-4.4 3.7l1.9-1.9 1.8 1.8-1.9 1.9a3.2 3.2 0 0 0 3.7-4.4l2.3-2.3" />
      <path d="M18.8 3.4l-1.9 1.9 1.8 1.8 1.9-1.9" />
    </svg>
  );
};
