export const ZENQUA_TOKENS_VERSION = '1.2.0-phase1-rev2' as const;

export const ZENQUA_COLORS = {
  brand: {
    primary: '#0F766E',
    primaryHover: '#0B5D57',
    deep: '#123B3A',
    primarySoft: '#E1F2F0',
  },
  surface: {
    canvas: '#F5F8F6',
    elevated: '#FFFFFF',
    subtle: '#EBF2EE',
    sidebar: '#EDF3F0',
    scrim: 'rgba(20, 35, 33, 0.44)',
  },
  text: {
    primary: '#142321',
    secondary: '#4B5C58',
    muted: '#556662',
    inverse: '#FFFFFF',
  },
  border: {
    subtle: '#D4DFDA',
    strong: '#7A8C87',
    focus: '#0F766E',
  },
  status: {
    success: { fg: '#116B49', bg: '#E6F4EE', border: '#1A7F58' },
    warning: { fg: '#8A560B', bg: '#FDF3E1', border: '#A66A12' },
    danger: { fg: '#B33630', bg: '#FCEBEA', border: '#C2413B' },
    info: { fg: '#1F5693', bg: '#E8F1FA', border: '#2563A6' },
    neutral: { fg: '#475753', bg: '#E9EFEC', border: '#72847F' },
  },
  chart: {
    measured: '#0F766E',
    estimated: '#3B6E8C',
    subMeter: '#5C6B73',
    targetLine: '#123B3A',
    anomalyMarker: '#B33630',
    gridline: '#DDE6E1',
  },
  underwater: {
    shallow: '#22A3D4',
    midwater: '#1A85BC',
    seabedBase: '#13699E',
    inkPrimary: '#062433',
    inkSecondary: '#0F384A',
    ctaPrimary: '#0C4B5C',
    ctaPrimaryHover: '#083947',
    focusRing: '#073042',
  },
  liquidGlass: {
    uwNavSurface: 'rgba(242, 251, 255, 0.62)',
    uwHeroSurface: 'rgba(242, 251, 255, 0.58)',
    uwStatusSurface: 'rgba(242, 251, 255, 0.64)',
    uwButtonSurface: 'rgba(255, 255, 255, 0.66)',
    uwFallback: '#F2FBFF',
    uwBorder: 'rgba(255, 255, 255, 0.78)',
    lightSurface: 'rgba(255, 255, 255, 0.78)',
    lightFallback: '#FFFFFF',
    lightBorder: 'rgba(15, 118, 110, 0.22)',
  },
} as const;

export const ZENQUA_SHADER_BUDGET = {
  maxDpr: 1.5,
  targetFps: 30,
  autoPauseOnHiddenTab: true,
  autoPauseOffscreen: true,
} as const;

export type ZenQuaColorPalette = typeof ZENQUA_COLORS;
