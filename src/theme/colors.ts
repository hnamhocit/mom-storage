export const colors = {
  primary: '#35634E',
  background: '#F7F5EF',
  surface: '#FFFFFF',
  surfaceSecondary: '#E6EDE4',
  accent: '#936A38',
  accentSoft: '#F1E7D5',
  textPrimary: '#26382D',
  textSecondary: '#626D64',
  border: '#E4E2D9',
  success: '#287A50',
  warning: '#98620B',
  danger: '#B83C3C',
} as const

/**
 * A ten-step green ramp anchored at the specified brand green (shade 6).
 * The lightest shades support quiet fills; the darkest shades retain readable
 * contrast for text and controls.
 */
export const primaryPalette = [
  '#F3F6F1',
  '#E6EDE4',
  '#CFDDD1',
  '#B4CABB',
  '#92B09E',
  '#6F927E',
  colors.primary,
  '#2D5543',
  '#244435',
  '#1B3328',
] as const

export const semanticColors = [
  { name: 'Nền', token: 'background', value: colors.background },
  { name: 'Bề mặt', token: 'surface', value: colors.surface },
  { name: 'Bề mặt phụ', token: 'surface-secondary', value: colors.surfaceSecondary },
  { name: 'Chữ chính', token: 'text-primary', value: colors.textPrimary },
  { name: 'Chữ phụ', token: 'text-secondary', value: colors.textSecondary },
  { name: 'Viền', token: 'border', value: colors.border },
  { name: 'Nhấn', token: 'accent', value: colors.accent },
  { name: 'Nền nhấn', token: 'accent-soft', value: colors.accentSoft },
  { name: 'Thành công', token: 'success', value: colors.success },
  { name: 'Cảnh báo', token: 'warning', value: colors.warning },
  { name: 'Lỗi', token: 'danger', value: colors.danger },
] as const

