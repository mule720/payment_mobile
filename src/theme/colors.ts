/**
 * AfriSwipe Design Tokens — v2
 * Near-void dark palette + clean light palette.
 * Import DARK / LIGHT, or use the themed helper from ThemeContext.
 */

export const DARK = {
  /* Backgrounds */
  bg:          '#07090F',   // near-void
  bg2:         '#0A0D18',
  card:        '#0E1220',
  card2:       '#131828',
  card3:       '#191F30',
  surface:     '#050710',

  /* Borders */
  border:      'rgba(255,255,255,0.07)',
  borderLight: 'rgba(255,255,255,0.04)',
  border2:     'rgba(255,255,255,0.10)',

  /* Accent — teal */
  accent:      '#00D9C0',
  accentDim:   'rgba(0,217,192,0.12)',
  accentBorder:'rgba(0,217,192,0.25)',
  accentDark:  '#00A896',

  /* Violet (gradient pair) */
  violet:      '#7C5CFA',
  violetDim:   'rgba(124,92,250,0.12)',
  violetBorder:'rgba(124,92,250,0.25)',

  /* Text */
  white:         '#F0F5FF',
  textSecondary: '#8B95B8',
  textMuted:     '#4A5270',
  dim:           '#2E3555',

  /* Semantic */
  green:      '#10D98A',
  greenDim:   'rgba(16,217,138,0.12)',
  greenBg:    'rgba(16,217,138,0.12)',
  yellow:     '#FFB830',
  yellowDim:  'rgba(255,184,48,0.12)',
  yellowBg:   'rgba(255,184,48,0.12)',
  red:        '#FF4D6A',
  redDim:     'rgba(255,77,106,0.12)',
  redBg:      'rgba(255,77,106,0.12)',
  orange:     '#F97316',
  orangeDim:  'rgba(249,115,22,0.12)',
  orangeBg:   'rgba(249,115,22,0.12)',
  blue:       '#4D9EFF',
  blueDim:    'rgba(77,158,255,0.12)',
  purple:     '#A78BFA',
  purpleDim:  'rgba(167,139,250,0.12)',
} as const;

export const LIGHT = {
  /* Backgrounds */
  bg:          '#F5FAFA',
  bg2:         '#FFFFFF',
  card:        '#FFFFFF',
  card2:       '#F0F7F7',
  card3:       '#E8F3F2',
  surface:     '#F8FCFC',

  /* Borders */
  border:      'rgba(0,0,0,0.08)',
  borderLight: 'rgba(0,0,0,0.04)',
  border2:     'rgba(0,0,0,0.12)',

  /* Accent — teal (same across modes) */
  accent:      '#00B8A8',
  accentDim:   'rgba(0,184,168,0.10)',
  accentBorder:'rgba(0,184,168,0.25)',
  accentDark:  '#009688',

  /* Violet */
  violet:      '#6D4EEA',
  violetDim:   'rgba(109,78,234,0.10)',
  violetBorder:'rgba(109,78,234,0.25)',

  /* Text */
  white:         '#0A0D18',      // foreground is dark on light bg
  textSecondary: '#4A5570',
  textMuted:     '#8592A8',
  dim:           '#C4CDD8',

  /* Semantic */
  green:      '#0DAE6D',
  greenDim:   'rgba(13,174,109,0.10)',
  greenBg:    'rgba(13,174,109,0.10)',
  yellow:     '#D97706',
  yellowDim:  'rgba(217,119,6,0.10)',
  yellowBg:   'rgba(217,119,6,0.10)',
  red:        '#DC2626',
  redDim:     'rgba(220,38,38,0.10)',
  redBg:      'rgba(220,38,38,0.10)',
  orange:     '#EA580C',
  orangeDim:  'rgba(234,88,12,0.10)',
  orangeBg:   'rgba(234,88,12,0.10)',
  blue:       '#2563EB',
  blueDim:    'rgba(37,99,235,0.10)',
  purple:     '#7C3AED',
  purpleDim:  'rgba(124,58,237,0.10)',
} as const;

/** Default export — dark palette (backwards compatibility) */
export const COLORS = DARK;

// Use a mapped type with string values so LIGHT can satisfy ThemeColors
export type ThemeColors = { readonly [K in keyof typeof DARK]: string };
export type ColorKey   = keyof ThemeColors;
