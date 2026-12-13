import { colors } from './colors'

export const spacingScale = [4, 8, 12, 16, 20, 24, 32, 40, 48, 64] as const

export const spacing = {
  xs: '4px',
  sm: '8px',
  md: '12px',
  lg: '16px',
  xl: '20px',
  '2xl': '24px',
  '3xl': '32px',
  '4xl': '40px',
  '5xl': '48px',
  '6xl': '64px',
} as const

export const radii = {
  xs: '6px',
  sm: '8px',
  md: '12px',
  lg: '16px',
  xl: '24px',
} as const

export const fontSizes = {
  xs: '14px',
  sm: '16px',
  md: '17px',
  lg: '20px',
  xl: '24px',
  '2xl': '28px',
  '3xl': '32px',
} as const

export const lineHeights = {
  xs: '1.35',
  sm: '1.45',
  md: '1.7',
  lg: '1.45',
  xl: '1.35',
} as const

export const motion = {
  fast: '120ms',
  normal: '180ms',
  slow: '240ms',
} as const

export const shadows = {
  menu: '0 10px 28px rgb(38 56 45 / 10%)',
  modal: '0 18px 48px rgb(38 56 45 / 14%)',
  floating: '0 4px 14px rgb(38 56 45 / 10%)',
} as const

export const semanticColorMap = {
  '--color-primary': colors.primary,
  '--color-background': colors.background,
  '--color-surface': colors.surface,
  '--color-surface-secondary': colors.surfaceSecondary,
  '--color-accent': colors.accent,
  '--color-accent-soft': colors.accentSoft,
  '--color-text-primary': colors.textPrimary,
  '--color-text-secondary': colors.textSecondary,
  '--color-border': colors.border,
  '--color-success': colors.success,
  '--color-warning': colors.warning,
  '--color-danger': colors.danger,
} as const

