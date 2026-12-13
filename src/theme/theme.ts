import { createTheme } from '@mantine/core'
import { colors, primaryPalette } from './colors'
import { fontSizes, lineHeights, motion, radii, shadows, spacing, spacingScale } from './tokens'

export const theme = createTheme({
  primaryColor: 'forest',
  primaryShade: 6,
  colors: { forest: primaryPalette },
  fontFamily: '"Be Vietnam Pro", sans-serif',
  fontFamilyMonospace: 'ui-monospace, SFMono-Regular, Consolas, monospace',
  fontSizes,
  lineHeights,
  spacing,
  radius: radii,
  defaultRadius: 'md',
  breakpoints: {
    xs: '30em',
    sm: '48em',
    md: '64em',
    lg: '75em',
    xl: '90em',
  },
  shadows,
  focusRing: 'auto',
  respectReducedMotion: true,
  cursorType: 'pointer',
  headings: {
    fontFamily: 'Geist, "Geist Variable", sans-serif',
    fontWeight: '600',
    textWrap: 'pretty',
    sizes: {
      h1: { fontSize: '28px', lineHeight: '1.3', fontWeight: '600' },
      h2: { fontSize: '24px', lineHeight: '1.35', fontWeight: '600' },
      h3: { fontSize: '20px', lineHeight: '1.4', fontWeight: '600' },
      h4: { fontSize: '18px', lineHeight: '1.4', fontWeight: '600' },
      h5: { fontSize: '17px', lineHeight: '1.5', fontWeight: '600' },
      h6: { fontSize: '16px', lineHeight: '1.5', fontWeight: '600' },
    },
  },
  other: {
    colors,
    spacingScale,
    motion,
  },
  components: {
    Button: {
      defaultProps: { radius: 'md', size: 'md', color: 'forest' },
      styles: {
        root: {
          minHeight: 48,
          paddingInline: 20,
          fontSize: 16,
          fontWeight: 600,
          transition: 'background-color 180ms ease, color 180ms ease, border-color 180ms ease',
        },
        label: { lineHeight: 1.35 },
      },
    },
    ActionIcon: {
      defaultProps: { radius: 'md', size: 44, variant: 'subtle', color: 'forest' },
      styles: { root: { minWidth: 44, minHeight: 44 } },
    },
    TextInput: {
      defaultProps: { radius: 'md', size: 'md' },
      styles: {
        input: { minHeight: 50, fontSize: 16, borderColor: colors.border },
        label: { marginBottom: 6, fontWeight: 600, color: colors.textPrimary },
      },
    },
    Textarea: {
      defaultProps: { radius: 'md', size: 'md', autosize: true, minRows: 3 },
      styles: {
        input: { minHeight: 100, fontSize: 16, lineHeight: 1.65, borderColor: colors.border },
        label: { marginBottom: 6, fontWeight: 600, color: colors.textPrimary },
      },
    },
    Select: {
      defaultProps: { radius: 'md', size: 'md', checkIconPosition: 'right' },
      styles: {
        input: { minHeight: 50, fontSize: 16, borderColor: colors.border },
        label: { marginBottom: 6, fontWeight: 600, color: colors.textPrimary },
        dropdown: { borderColor: colors.border },
      },
    },
    Modal: {
      defaultProps: { centered: true, radius: 'lg', closeButtonProps: { 'aria-label': 'Đóng' }, overlayProps: { backgroundOpacity: 0.32, blur: 1 } },
      styles: {
        content: { boxShadow: shadows.modal },
        title: { fontFamily: 'Geist, "Geist Variable", sans-serif', fontSize: 22, fontWeight: 600 },
      },
    },
    Drawer: {
      defaultProps: { position: 'bottom', radius: 'lg', closeButtonProps: { 'aria-label': 'Đóng' } },
      styles: { content: { boxShadow: shadows.modal }, title: { fontFamily: 'Geist, "Geist Variable", sans-serif', fontWeight: 600 } },
    },
    Menu: {
      defaultProps: { radius: 'md', shadow: 'menu', position: 'bottom-end' },
      styles: { dropdown: { padding: 6, borderColor: colors.border }, item: { minHeight: 44, borderRadius: 8 } },
    },
    Card: {
      defaultProps: { radius: 'lg', padding: 'lg', withBorder: false },
      styles: { root: { backgroundColor: colors.surface, border: `1px solid ${colors.border}` } },
    },
    Paper: {
      defaultProps: { radius: 'lg', p: 'lg' },
      styles: { root: { backgroundColor: colors.surface } },
    },
    Tabs: {
      defaultProps: { color: 'forest', variant: 'default', radius: 'md' },
      styles: { tab: { minHeight: 44, fontWeight: 600 }, list: { gap: 4 } },
    },
    Badge: {
      defaultProps: { radius: 'sm', variant: 'light', color: 'forest' },
      styles: { root: { minHeight: 28, paddingInline: 10, fontWeight: 600, textTransform: 'none' } },
    },
    Tooltip: {
      defaultProps: { color: 'dark', withArrow: true, openDelay: 300 },
    },
    Notification: {
      defaultProps: { radius: 'md', withCloseButton: true },
      styles: { root: { borderColor: colors.border, backgroundColor: colors.surface } },
    },
    Skeleton: {
      defaultProps: { animate: true, radius: 'md' },
    },
    Switch: {
      defaultProps: { color: 'forest', size: 'md' },
      styles: { track: { cursor: 'pointer' }, label: { fontWeight: 500 } },
    },
  },
})

