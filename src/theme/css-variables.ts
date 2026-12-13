import type { CSSVariablesResolver } from '@mantine/core'
import { radii, semanticColorMap, shadows, spacing, motion } from './tokens'

export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {
    ...semanticColorMap,
    '--motion-fast': motion.fast,
    '--motion-normal': motion.normal,
    '--motion-slow': motion.slow,
    '--shadow-menu': shadows.menu,
    '--shadow-modal': shadows.modal,
    '--shadow-floating': shadows.floating,
    ...Object.fromEntries(Object.entries(spacing).map(([key, value]) => [`--space-${key}`, value])),
    ...Object.fromEntries(Object.entries(radii).map(([key, value]) => [`--radius-${key}`, value])),
  },
  light: {},
  dark: {},
})

