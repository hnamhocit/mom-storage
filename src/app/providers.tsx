import type { PropsWithChildren } from 'react'
import { MantineProvider } from '@mantine/core'
import { Notifications } from '@mantine/notifications'
import { ModalsProvider } from '@mantine/modals'
import { cssVariablesResolver } from '../theme/css-variables'
import { theme } from '../theme/theme'
import styles from './notifications.module.css'

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <MantineProvider
      theme={theme}
      cssVariablesResolver={cssVariablesResolver}
      forceColorScheme="light"
      defaultColorScheme="light"
    >
      <ModalsProvider labels={{ confirm: 'Xóa', cancel: 'Hủy' }} modalProps={{ centered: true, closeButtonProps: { 'aria-label': 'Đóng' } }}>
        {children}
        <Notifications position="bottom-center" autoClose={3400} limit={1} withAutoCloseProgress={false} allowDragDismiss={false} allowScrollDismiss={false} classNames={{ root: styles.root }} />
      </ModalsProvider>
    </MantineProvider>
  )
}

