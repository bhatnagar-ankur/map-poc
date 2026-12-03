// ─────────────────────────────────────────────────────────────────
//  EXA design tokens — derived from the Image #2 SaaS dashboard look.
//  One source of truth for colours, spacing, radius, shadows.
// ─────────────────────────────────────────────────────────────────

export const T = {
  // Brand / accent — monochrome black
  primary:      '#16181D',   // near-black brand accent
  primaryDark:  '#000000',
  primarySoft:  '#F0F1F3',   // neutral light surface for active tints
  ink:          '#0B0B0F',   // near-black (logo plate)

  // Surfaces
  bg:           '#F4F6FB',   // app background
  surface:      '#FFFFFF',
  surfaceAlt:   '#F7F9FD',
  navy:         '#1B3A6B',   // dark feature card

  // Text
  text1:        '#15192B',   // primary text
  text2:        '#5A6479',   // secondary
  text3:        '#9AA3B7',   // muted / captions

  // Lines
  border:       'rgba(17,24,39,0.08)',
  borderStrong: 'rgba(17,24,39,0.14)',

  // Status / utilization
  green:        '#16C098',   // healthy
  greenSoft:    '#E5F8F2',
  amber:        '#F5A524',   // warning
  amberSoft:    '#FEF3DD',
  red:          '#F2545B',   // >70% utilised
  redSoft:      '#FDE8E9',
  cyan:         '#16B5C5',   // build-in-progress
  purple:       '#8B5CF6',
  orange:       '#F97316',

  // Shadows
  shadowSm:     '0 1px 3px rgba(16,24,40,0.06)',
  shadowMd:     '0 6px 20px rgba(16,24,40,0.10)',
  shadowLg:     '0 16px 48px rgba(16,24,40,0.18)',
  shadowCard:   '0 2px 10px rgba(16,24,40,0.06)',

  // Radius
  rSm: 8,
  rMd: 12,
  rLg: 16,
  rXl: 20,
} as const;

// Utilization buckets → colour + label, shared by map + panels + legend.
export type UtilKey = 'build_in_progress' | 'high' | 'medium' | 'low';

export const UTIL: Record<UtilKey, { color: string; soft: string; label: string; short: string }> = {
  high:               { color: T.red,   soft: T.redSoft,   label: '>70% utilised', short: '>70% utilised' },
  medium:             { color: T.amber, soft: T.amberSoft, label: 'Warning · 30–70%',         short: 'Warning'  },
  low:                { color: T.green, soft: T.greenSoft,  label: 'Healthy · <30%',           short: 'Healthy'  },
  build_in_progress:  { color: T.cyan,  soft: '#E2F6F9',   label: 'Build in progress',        short: 'Build'    },
};

// Map a utilisation band to a coherent % (with stable per-feature variance so
// the headline number always agrees with the colour band). `seed` keeps each
// route/site visually distinct without random jitter between renders.
export function utilPct(key: string, seed?: string): number {
  const ranges: Record<string, [number, number]> = {
    high: [72, 95], medium: [35, 68], low: [8, 28], build_in_progress: [30, 55],
  };
  const [lo, hi] = ranges[key] ?? [40, 60];
  let h = 0;
  const s = seed ?? key;
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  const t = (Math.abs(h) % 1000) / 1000;
  return Math.round(lo + t * (hi - lo));
}

export const STATUS = {
  active:   { dot: T.green, soft: T.greenSoft, label: 'Active'   },
  warning:  { dot: T.amber, soft: T.amberSoft, label: 'Warning'  },
  alert:    { dot: T.red,   soft: T.redSoft,   label: 'Alert'    },
  inactive: { dot: T.text3, soft: '#EEF1F6',   label: 'Inactive' },
} as const;
