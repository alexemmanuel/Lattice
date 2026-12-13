import React from 'react';
import { PortraitStyle } from '../types/quote';

interface AuthorPortraitProps {
  style: PortraitStyle;
  accentColor?: string;
  size?: 'xs' | 'sm' | 'md';
}

interface TraitConfig {
  skin: string;
  hair: string;
  outfit: string;
  bg: string;
  hairType: 'bald-sides' | 'wild' | 'short' | 'bun' | 'bob' | 'waves' | 'long' | 'hood' | 'cap' | 'crown-flowers' | 'diadem' | 'stovepipe' | 'scarf' | 'aviator' | 'turban';
  beard?: 'full' | 'goatee' | 'mustache' | 'long-beard' | 'none';
  glasses?: 'round' | 'wire' | 'none';
  collar?: 'ruff' | 'tie' | 'lace' | 'robe' | 'suit' | 'tunic';
}

const PORTRAITS: Record<PortraitStyle, TraitConfig> = {
  shakespeare: { skin: '#F5D0B5', hair: '#7C4A2D', outfit: '#881337', bg: '#FDF2F8', hairType: 'bald-sides', beard: 'goatee', collar: 'ruff' },
  einstein: { skin: '#F6D3B8', hair: '#E5E7EB', outfit: '#334155', bg: '#EFF6FF', hairType: 'wild', beard: 'mustache', collar: 'suit' },
  mlk: { skin: '#8D5524', hair: '#1C1917', outfit: '#1E3A8A', bg: '#EFF6FF', hairType: 'short', beard: 'mustache', collar: 'tie' },
  curie: { skin: '#F5D5C0', hair: '#785A40', outfit: '#155E75', bg: '#ECFEFF', hairType: 'bun', beard: 'none', collar: 'lace' },
  cleopatra: { skin: '#D4A373', hair: '#111827', outfit: '#B45309', bg: '#FEF3C7', hairType: 'diadem', beard: 'none', collar: 'tunic' },
  gandhi: { skin: '#B57C52', hair: '#D1D5DB', outfit: '#F3F4F6', bg: '#FFFBEB', hairType: 'bald-sides', beard: 'mustache', glasses: 'round', collar: 'robe' },
  kahlo: { skin: '#D9A077', hair: '#1C1917', outfit: '#DC2626', bg: '#FEF2F2', hairType: 'crown-flowers', beard: 'none', collar: 'lace' },
  socrates: { skin: '#E9C4A6', hair: '#D1D5DB', outfit: '#475569', bg: '#F8FAFC', hairType: 'bald-sides', beard: 'long-beard', collar: 'robe' },
  lovelace: { skin: '#F7D9C4', hair: '#3F271E', outfit: '#6D28D9', bg: '#F5F3FF', hairType: 'waves', beard: 'none', collar: 'lace' },
  mandela: { skin: '#7C4823', hair: '#E5E7EB', outfit: '#047857', bg: '#ECFDF5', hairType: 'short', beard: 'none', collar: 'tunic' },
  angelou: { skin: '#845029', hair: '#1F2937', outfit: '#7E22CE', bg: '#FAF5FF', hairType: 'scarf', beard: 'none', collar: 'tunic' },
  newton: { skin: '#F4D1B8', hair: '#A8A29E', outfit: '#0F766E', bg: '#F0FDFA', hairType: 'long', beard: 'none', collar: 'lace' },
  lincoln: { skin: '#F0C8AE', hair: '#292524', outfit: '#1F2937', bg: '#F3F4F6', hairType: 'stovepipe', beard: 'full', collar: 'tie' },
  austen: { skin: '#F7DAC4', hair: '#6D4C3D', outfit: '#BE185D', bg: '#FDF2F8', hairType: 'cap', beard: 'none', collar: 'lace' },
  davinci: { skin: '#EAC0A2', hair: '#E7E5E4', outfit: '#78350F', bg: '#FFFBEB', hairType: 'long', beard: 'long-beard', collar: 'robe' },
  earhart: { skin: '#F4CEB4', hair: '#925B34', outfit: '#9A3412', bg: '#FFF7ED', hairType: 'aviator', beard: 'none', collar: 'tunic' },
  confucius: { skin: '#E6BC98', hair: '#D6D3D1', outfit: '#B45309', bg: '#FEF3C7', hairType: 'cap', beard: 'long-beard', collar: 'robe' },
  tesla: { skin: '#F3D2BA', hair: '#1C1917', outfit: '#0369A1', bg: '#F0F9FF', hairType: 'short', beard: 'mustache', collar: 'tie' },
  tubman: { skin: '#784421', hair: '#1C1917', outfit: '#9A3412', bg: '#FFF7ED', hairType: 'scarf', beard: 'none', collar: 'tunic' },
  darwin: { skin: '#F1CCB0', hair: '#E5E7EB', outfit: '#166534', bg: '#F0FDF4', hairType: 'bald-sides', beard: 'long-beard', collar: 'suit' },
  aristotle: { skin: '#E5BD9E', hair: '#6B7280', outfit: '#334155', bg: '#F1F5F9', hairType: 'short', beard: 'full', collar: 'robe' },
  dickinson: { skin: '#F8DDD0', hair: '#6B3F29', outfit: '#0F766E', bg: '#F0FDFA', hairType: 'bun', beard: 'none', collar: 'lace' },
  galileo: { skin: '#EAC2A4', hair: '#D1D5DB', outfit: '#1E40AF', bg: '#EFF6FF', hairType: 'bald-sides', beard: 'full', collar: 'ruff' },
  keller: { skin: '#F6D7C1', hair: '#785032', outfit: '#0D9488', bg: '#F0FDFA', hairType: 'bun', beard: 'none', collar: 'lace' },
  whitman: { skin: '#F0C7AA', hair: '#E5E7EB', outfit: '#92400E', bg: '#FFFBEB', hairType: 'long', beard: 'long-beard', collar: 'tunic' },
  parks: { skin: '#8D5524', hair: '#292524', outfit: '#4338CA', bg: '#EEF2FF', hairType: 'bun', glasses: 'wire', beard: 'none', collar: 'lace' },
  turing: { skin: '#F5D3BA', hair: '#4B3621', outfit: '#1D4ED8', bg: '#EFF6FF', hairType: 'short', beard: 'none', collar: 'tie' },
  suntzu: { skin: '#E3B792', hair: '#374151', outfit: '#991B1B', bg: '#FEF2F2', hairType: 'cap', beard: 'long-beard', collar: 'robe' },
  twain: { skin: '#F2CCB0', hair: '#F3F4F6', outfit: '#F8FAFC', bg: '#F5F5F4', hairType: 'wild', beard: 'mustache', collar: 'tie' },
  archimedes: { skin: '#E4BC9C', hair: '#E5E7EB', outfit: '#0369A1', bg: '#F0F9FF', hairType: 'bald-sides', beard: 'long-beard', collar: 'robe' },
  roosevelt: { skin: '#F5D4BC', hair: '#785A44', outfit: '#1D4ED8', bg: '#EFF6FF', hairType: 'waves', beard: 'none', collar: 'lace' },
  tagore: { skin: '#C48B62', hair: '#F3F4F6', outfit: '#065F46', bg: '#ECFDF5', hairType: 'long', beard: 'long-beard', collar: 'robe' },
};

export const AuthorPortrait: React.FC<AuthorPortraitProps> = React.memo(({
  style,
  size = 'md',
}) => {
  const cfg = PORTRAITS[style] ?? PORTRAITS.einstein;
  const dimClass =
    size === 'xs'
      ? 'w-5 h-5 sm:w-7 sm:h-7'
      : size === 'sm'
        ? 'w-8 h-8 sm:w-9 sm:h-9'
        : 'w-10 h-10 sm:w-12 sm:h-12';

  return (
    <svg
      viewBox="0 0 64 64"
      className={`${dimClass} rounded-full border border-black/10 shrink-0 select-none`}
      aria-hidden="true"
    >
      <circle cx="32" cy="32" r="32" fill={cfg.bg} />

      {/* Back Hair for long/waves/scarf/hood */}
      {(cfg.hairType === 'long' || cfg.hairType === 'waves') && (
        <path d="M16 32 C16 14 48 14 48 32 L50 48 L14 48 Z" fill={cfg.hair} />
      )}
      {cfg.hairType === 'scarf' && (
        <path d="M15 30 C15 10 49 10 49 30 L50 52 L14 52 Z" fill={cfg.outfit} />
      )}
      {cfg.hairType === 'bun' && (
        <circle cx="32" cy="11" r="7" fill={cfg.hair} />
      )}

      {/* Shoulders & Outfit */}
      <path d="M10 64 C12 48 52 48 54 64 Z" fill={cfg.outfit} />

      {/* Collar Details */}
      {cfg.collar === 'ruff' && (
        <path d="M21 51 Q26 56 32 52 Q38 56 43 51" fill="none" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" />
      )}
      {cfg.collar === 'lace' && (
        <path d="M24 50 L32 56 L40 50 Z" fill="#FFFFFF" opacity="0.92" />
      )}
      {cfg.collar === 'tie' && (
        <>
          <path d="M26 50 L32 57 L38 50 Z" fill="#FFFFFF" />
          <path d="M30 55 L34 55 L33 63 L31 63 Z" fill="#111827" />
        </>
      )}

      {/* Neck & Face */}
      <rect x="27" y="42" width="10" height="10" rx="4" fill={cfg.skin} />
      <ellipse cx="32" cy="30" rx="13" ry="15" fill={cfg.skin} />

      {/* Eyes */}
      <circle cx="27" cy="29" r="1.7" fill="#1C1917" />
      <circle cx="37" cy="29" r="1.7" fill="#1C1917" />

      {/* Glasses */}
      {(cfg.glasses === 'round' || cfg.glasses === 'wire') && (
        <g fill="none" stroke="#1C1917" strokeWidth="1.2">
          <circle cx="27" cy="29" r="4" />
          <circle cx="37" cy="29" r="4" />
          <line x1="31" y1="29" x2="33" y2="29" />
        </g>
      )}

      {/* Mouth / Gentle expression */}
      <path d="M29 37 Q32 39 35 37" fill="none" stroke="#6B3F29" strokeWidth="1.3" strokeLinecap="round" />

      {/* Beards / Mustaches */}
      {cfg.beard === 'mustache' && (
        <path d="M26 35 Q32 32 38 35" fill="none" stroke={cfg.hair} strokeWidth="2.6" strokeLinecap="round" />
      )}
      {cfg.beard === 'goatee' && (
        <>
          <path d="M27 35 Q32 33 37 35" fill="none" stroke={cfg.hair} strokeWidth="2" strokeLinecap="round" />
          <path d="M28 41 L32 47 L36 41 Z" fill={cfg.hair} />
        </>
      )}
      {cfg.beard === 'full' && (
        <path d="M20 33 C20 46 44 46 44 33 L42 41 C37 46 27 46 22 41 Z" fill={cfg.hair} />
      )}
      {cfg.beard === 'long-beard' && (
        <path d="M21 33 C20 50 44 50 43 33 L39 51 Q32 56 25 51 Z" fill={cfg.hair} />
      )}

      {/* Top Hair / Headgear */}
      {cfg.hairType === 'short' && (
        <path d="M19 26 C19 14 45 14 45 26 C42 20 22 20 19 26 Z" fill={cfg.hair} />
      )}
      {cfg.hairType === 'wild' && (
        <path d="M16 28 C14 14 26 10 32 13 C38 10 50 14 48 28 C44 21 20 21 16 28 Z" fill={cfg.hair} />
      )}
      {cfg.hairType === 'bald-sides' && (
        <>
          <path d="M18 24 C17 28 17 33 20 35" fill="none" stroke={cfg.hair} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M46 24 C47 28 47 33 44 35" fill="none" stroke={cfg.hair} strokeWidth="3.5" strokeLinecap="round" />
        </>
      )}
      {(cfg.hairType === 'bun' || cfg.hairType === 'waves' || cfg.hairType === 'long') && (
        <path d="M19 26 C20 15 44 15 45 26 C39 20 25 20 19 26 Z" fill={cfg.hair} />
      )}
      {cfg.hairType === 'crown-flowers' && (
        <>
          <path d="M19 26 C20 16 44 16 45 26 C39 20 25 20 19 26 Z" fill={cfg.hair} />
          <path d="M26 26 L38 26" stroke="#1C1917" strokeWidth="1.6" />
          <circle cx="24" cy="16" r="3.2" fill="#EF4444" />
          <circle cx="32" cy="14" r="3.5" fill="#F59E0B" />
          <circle cx="40" cy="16" r="3.2" fill="#EC4899" />
        </>
      )}
      {cfg.hairType === 'diadem' && (
        <>
          <path d="M18 27 C19 14 45 14 46 27 Z" fill={cfg.hair} />
          <path d="M20 21 L44 21" stroke="#FBBF24" strokeWidth="2.8" strokeLinecap="round" />
          <polygon points="32,14 29,21 35,21" fill="#FBBF24" />
        </>
      )}
      {cfg.hairType === 'stovepipe' && (
        <>
          <rect x="21" y="4" width="22" height="16" rx="2" fill="#1F2937" />
          <rect x="16" y="18" width="32" height="3" rx="1.5" fill="#111827" />
        </>
      )}
      {cfg.hairType === 'cap' && (
        <path d="M19 21 C20 12 44 12 45 21 Z" fill={cfg.outfit} />
      )}
      {cfg.hairType === 'aviator' && (
        <>
          <path d="M18 26 C18 12 46 12 46 26 C41 20 23 20 18 26 Z" fill="#78350F" />
          <rect x="22" y="17" width="8" height="5" rx="2" fill="#93C5FD" stroke="#374151" strokeWidth="1.2" />
          <rect x="34" y="17" width="8" height="5" rx="2" fill="#93C5FD" stroke="#374151" strokeWidth="1.2" />
        </>
      )}
    </svg>
  );
});
