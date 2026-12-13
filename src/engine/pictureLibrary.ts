import { PictureTemplate } from '../types/game';

/**
 * Rich, harmonious mosaic palette:
 * Uppercase = foreground subject colors
 * Lowercase = soft full-bleed canvas backdrop colors so every completed box paints the scene
 */
export const MOSAIC_COLORS: Record<string, string> = {
  // Foreground vibrant glazes
  R: '#E11D48', // Ruby Red
  O: '#EA580C', // Warm Coral
  Y: '#F59E0B', // Sunny Gold
  G: '#10B981', // Meadow Green
  D: '#047857', // Pine Green
  T: '#0D9488', // Ocean Teal
  B: '#2563EB', // Royal Cobalt
  C: '#38BDF8', // Sky Blue
  N: '#1E3A8A', // Deep Navy
  P: '#7C3AED', // Plum Violet
  K: '#334155', // Charcoal Slate
  W: '#D97706', // Amber Ochre
  M: '#92400E', // Warm Wood Brown
  H: '#FDE047', // Bright Lemon

  // Soft canvas backdrops
  s: '#E0F2FE', // Pale Sky
  c: '#FEF3C7', // Warm Cream
  n: '#1E293B', // Night Sky
  m: '#DCFCE7', // Soft Meadow
  p: '#FCE7F3', // Soft Blush
  w: '#CFFAFE', // Shallow Water
  l: '#F1F5F9', // Cool Mist
};

export const PICTURE_LIBRARY: PictureTemplate[] = [
  // ================= TIER 1: WARM-UP (4x4 = 16 BOXES · A to P or 1 to 16) =================
  {
    id: 'sunrise-4',
    name: 'Golden Sunrise',
    category: 'Sky',
    tier: 1,
    size: 4,
    clue: 'Warm morning sun rising above blue waves',
    art: [
      'sYYs',
      'YYYY',
      'CCCC',
      'BBBB',
    ],
  },
  {
    id: 'house-4',
    name: 'Sunny Home',
    category: 'Home',
    tier: 1,
    size: 4,
    clue: 'A coral roof sitting on a green lawn',
    art: [
      'sOOs',
      'OOOO',
      'sYMs',
      'GGGG',
    ],
  },
  {
    id: 'boat-4',
    name: 'Day Sailer',
    category: 'Travel',
    tier: 1,
    size: 4,
    clue: 'A bright sail gliding over calm water',
    art: [
      'sYss',
      'sYYs',
      'OOOO',
      'BBBB',
    ],
  },
  {
    id: 'tulip-4',
    name: 'Spring Bloom',
    category: 'Nature',
    tier: 1,
    size: 4,
    clue: 'A crimson flower growing in sunlight',
    art: [
      'cRRc',
      'RRRR',
      'cGGc',
      'GGGG',
    ],
  },
  {
    id: 'gem-4',
    name: 'Blue Diamond',
    category: 'Treasure',
    tier: 1,
    size: 4,
    clue: 'A sparkling jewel set on pale cream',
    art: [
      'cCCc',
      'CBBc',
      'cBBC',
      'cNNc',
    ],
  },
  {
    id: 'crown-4',
    name: 'Mini Crown',
    category: 'Award',
    tier: 1,
    size: 4,
    clue: 'A golden crest for a daily winner',
    art: [
      'lYll',
      'YRYR',
      'YYYY',
      'NNNN',
    ],
  },
  {
    id: 'moon-4',
    name: 'Night Moon',
    category: 'Sky',
    tier: 1,
    size: 4,
    clue: 'A glowing crescent in the midnight sky',
    art: [
      'nYYn',
      'nYnn',
      'nYnn',
      'nYYn',
    ],
  },
  {
    id: 'flag-4',
    name: 'Beach Sunset',
    category: 'Nature',
    tier: 1,
    size: 4,
    clue: 'Warm dusk colors melting into the sea',
    art: [
      'PPPP',
      'OOOO',
      'YYYY',
      'BBBB',
    ],
  },

  // ================= TIER 2: CLASSIC (5x5 = 25 BOXES · A to Y or 1 to 25) =================
  {
    id: 'heart-5',
    name: 'Ruby Heart',
    category: 'Symbol',
    tier: 2,
    size: 5,
    clue: 'A timeless symbol of warmth on blush cream',
    art: [
      'pRpRp',
      'RRRRR',
      'RRRRR',
      'pRRRp',
      'ppRpp',
    ],
  },
  {
    id: 'sailboat-5',
    name: 'Little Sailboat',
    category: 'Travel',
    tier: 2,
    size: 5,
    clue: 'Catching the breeze across bright blue water',
    art: [
      'ssOss',
      'ssYYs',
      'sYYYs',
      'NNNNN',
      'CCCCC',
    ],
  },
  {
    id: 'cottage-5',
    name: 'Cozy Cottage',
    category: 'Home',
    tier: 2,
    size: 5,
    clue: 'A red roof and doorway under clear skies',
    art: [
      'ssOss',
      'sOOOs',
      'OOOOO',
      'sYMYY',
      'GGMGG',
    ],
  },
  {
    id: 'crown-5',
    name: 'Royal Crown',
    category: 'Treasure',
    tier: 2,
    size: 5,
    clue: 'Three golden peaks with ruby jewels',
    art: [
      'nnnnn',
      'YnYnY',
      'YYYYY',
      'YRYRY',
      'YYYYY',
    ],
  },
  {
    id: 'diamond-5',
    name: 'Sapphire Gem',
    category: 'Treasure',
    tier: 2,
    size: 5,
    clue: 'Faceted blue crystal catching the light',
    art: [
      'ccCcc',
      'cCBCc',
      'CBBBC',
      'cBBBc',
      'ccNcc',
    ],
  },
  {
    id: 'tree-5',
    name: 'Forest Pine',
    category: 'Nature',
    tier: 2,
    size: 5,
    clue: 'Tall evergreen standing in a sunny field',
    art: [
      'ssGss',
      'sGGGs',
      'GGGGG',
      'sDDDs',
      'mmMmm',
    ],
  },
  {
    id: 'mug-5',
    name: 'Morning Coffee',
    category: 'Everyday',
    tier: 2,
    size: 5,
    clue: 'A steaming cup to start the day',
    art: [
      'ccllc',
      'OOOOc',
      'OOcOO',
      'OOOOO',
      'OOOOc',
    ],
  },
  {
    id: 'lantern-5',
    name: 'Glow Lantern',
    category: 'Light',
    tier: 2,
    size: 5,
    clue: 'Shining warmly against the evening sky',
    art: [
      'nnKnn',
      'nOYOn',
      'OYYYO',
      'nOYOn',
      'nnKnn',
    ],
  },

  // ================= TIER 3: MASTER (6x6 = 36 BOXES · 1 to 36) =================
  {
    id: 'butterfly-6',
    name: 'Monarch Butterfly',
    category: 'Nature',
    tier: 3,
    size: 6,
    clue: 'Bright symmetrical wings gliding over a meadow',
    art: [
      'OOssOO',
      'OYKKYO',
      'OOYKOO',
      'sOKKOs',
      'OOssOO',
      'mmmmmm',
    ],
  },
  {
    id: 'cat-6',
    name: 'Curious Cat',
    category: 'Animal',
    tier: 3,
    size: 6,
    clue: 'Pointed orange ears and bright eyes',
    art: [
      'OccccO',
      'OOccOO',
      'OOOOOO',
      'OKOOOK',
      'cOOOOc',
      'ccOOcc',
    ],
  },
  {
    id: 'rocket-6',
    name: 'Space Rocket',
    category: 'Space',
    tier: 3,
    size: 6,
    clue: 'Blasting off into a starry dark sky',
    art: [
      'nnRRnn',
      'nRRRRn',
      'nBCCBn',
      'nBBBBn',
      'BBOOBB',
      'nnYYnn',
    ],
  },
  {
    id: 'lighthouse-6',
    name: 'Coastal Beacon',
    category: 'Travel',
    tier: 3,
    size: 6,
    clue: 'Striped tower shining light over dark waves',
    art: [
      'sHYYHs',
      'ssYYss',
      'ssRRss',
      'ssllss',
      'sRRRRs',
      'NNNNNN',
    ],
  },
  {
    id: 'trophy-6',
    name: 'Champion Cup',
    category: 'Award',
    tier: 3,
    size: 6,
    clue: 'A gleaming gold trophy lifted high',
    art: [
      'YYYYYY',
      'YYYYYY',
      'cYYYYc',
      'ccYYcc',
      'ccWWcc',
      'cWWWWc',
    ],
  },
  {
    id: 'umbrella-6',
    name: 'Rain Umbrella',
    category: 'Weather',
    tier: 3,
    size: 6,
    clue: 'A bright blue canopy on a rainy afternoon',
    art: [
      'llBBll',
      'lBCCBl',
      'BBBBBB',
      'llKKll',
      'llKlll',
      'llKKll',
    ],
  },
  {
    id: 'fish-6',
    name: 'Coral Reef Fish',
    category: 'Ocean',
    tier: 3,
    size: 6,
    clue: 'A bright orange swimmer darting through teal water',
    art: [
      'wwwwww',
      'OwwOOw',
      'OOOOOO',
      'OOOOOK',
      'OwwOOw',
      'CCCCCC',
    ],
  },
  {
    id: 'owl-6',
    name: 'Midnight Owl',
    category: 'Animal',
    tier: 3,
    size: 6,
    clue: 'Golden eyes watching from a dark branch',
    art: [
      'nMnnMn',
      'nMMMMn',
      'nYMMYn',
      'nMWWMn',
      'nnMMnn',
      'nYYYYn',
    ],
  },
];
