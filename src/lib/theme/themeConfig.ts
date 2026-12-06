import type { CollegeDepartment } from '../../types/profile';

export interface DynamicCharacterOption {
  id: string;
  name: string;
  department: CollegeDepartment;
  gender: 'female' | 'male';
  auraColor: string; // Fixed per course, independent of user accent
  quote: string;
  imageUrl?: string;
  isPlaceholderAsset: boolean;
}

/**
 * 10 user-selectable Dynamic Theme characters across BSCS, BSEduc, BSBA, BSHM, Other
 * (1 female + 1 male per department). Selection is strictly user-controlled.
 */
export const DYNAMIC_CHARACTERS: DynamicCharacterOption[] = [
  {
    id: 'bscs-f',
    name: 'Sora (BSCS)',
    department: 'BSCS',
    gender: 'female',
    auraColor: '#7C3AED',
    quote: 'Clean logic, steady focus.',
    imageUrl: '/characters/bscs-f.jpg',
    isPlaceholderAsset: false,
  },
  {
    id: 'bscs-m',
    name: 'Ren (BSCS)',
    department: 'BSCS',
    gender: 'male',
    auraColor: '#7C3AED',
    quote: 'Discipline today, freedom tomorrow.',
    imageUrl: '/characters/bscs-m.jpg',
    isPlaceholderAsset: false,
  },
  {
    id: 'bseduc-f',
    name: 'Aoi (BSEduc)',
    department: 'BSEduc',
    gender: 'female',
    auraColor: '#2563EB',
    quote: 'Every lesson builds tomorrow.',
    imageUrl: '/characters/bseduc-f.jpg',
    isPlaceholderAsset: false,
  },
  {
    id: 'bseduc-m',
    name: 'Haru (BSEduc)',
    department: 'BSEduc',
    gender: 'male',
    auraColor: '#2563EB',
    quote: 'Teach with clarity and patience.',
    imageUrl: '/characters/bseduc-m.jpg',
    isPlaceholderAsset: false,
  },
  {
    id: 'bsba-f',
    name: 'Mina (BSBA)',
    department: 'BSBA',
    gender: 'female',
    auraColor: '#D97706',
    quote: 'Plan smart, execute consistently.',
    isPlaceholderAsset: true,
  },
  {
    id: 'bsba-m',
    name: 'Kaito (BSBA)',
    department: 'BSBA',
    gender: 'male',
    auraColor: '#D97706',
    quote: 'Strategy turns effort into results.',
    isPlaceholderAsset: true,
  },
  {
    id: 'bshm-f',
    name: 'Hana (BSHM)',
    department: 'BSHM',
    gender: 'female',
    auraColor: '#E11D48',
    quote: 'Warmth and precision in every detail.',
    imageUrl: '/characters/bshm-f.jpg',
    isPlaceholderAsset: false,
  },
  {
    id: 'bshm-m',
    name: 'Leo (BSHM)',
    department: 'BSHM',
    gender: 'male',
    auraColor: '#E11D48',
    quote: 'Excellence is a daily habit.',
    isPlaceholderAsset: true,
  },
  {
    id: 'other-f',
    name: 'Yuna (General)',
    department: 'Other',
    gender: 'female',
    auraColor: '#059669',
    quote: 'One step at a time.',
    isPlaceholderAsset: true,
  },
  {
    id: 'other-m',
    name: 'Kenji (General)',
    department: 'Other',
    gender: 'male',
    auraColor: '#059669',
    quote: 'Stay curious, keep moving.',
    isPlaceholderAsset: true,
  },
];

export const PRESET_ACCENT_COLORS = [
  { label: 'Royal Blue', hex: '#2563EB' },
  { label: 'Violet', hex: '#7C3AED' },
  { label: 'Emerald', hex: '#059669' },
  { label: 'Amber', hex: '#D97706' },
  { label: 'Rose', hex: '#E11D48' },
  { label: 'Teal', hex: '#0D9488' },
  { label: 'Slate', hex: '#334155' },
] as const;

export function normalizeHexColor(input: string): string | null {
  const trimmed = input.trim();
  const withHash = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
  if (/^#[0-9A-Fa-f]{6}$/.test(withHash)) {
    return withHash.toUpperCase();
  }
  return null;
}

export interface AccessibilityPreferences {
  largeText: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
}

const A11Y_STORAGE_KEY = 'schedmate_a11y_prefs_v1';

export function loadAccessibilityPrefs(): AccessibilityPreferences {
  try {
    const raw = localStorage.getItem(A11Y_STORAGE_KEY);
    if (!raw) return { largeText: false, highContrast: false, reducedMotion: false };
    const parsed = JSON.parse(raw) as Partial<AccessibilityPreferences>;
    return {
      largeText: Boolean(parsed.largeText),
      highContrast: Boolean(parsed.highContrast),
      reducedMotion: Boolean(parsed.reducedMotion),
    };
  } catch {
    return { largeText: false, highContrast: false, reducedMotion: false };
  }
}

export function saveAccessibilityPrefs(prefs: AccessibilityPreferences): void {
  try {
    localStorage.setItem(A11Y_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}
