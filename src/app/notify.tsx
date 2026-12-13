import { IconAlertCircle, IconCircleCheck, IconInfoCircle } from '@tabler/icons-react'
import { notifications } from '@mantine/notifications'
import { colors } from '../theme/colors'

export type NoticeKind = 'success' | 'error' | 'info'

export function notify(message: string, kind: NoticeKind = 'success') {
  const config = kind === 'error'
    ? { title: 'Chưa hoàn tất', color: colors.danger, icon: <IconAlertCircle size={18} /> }
    : kind === 'info'
      ? { title: 'Thông tin', color: colors.primary, icon: <IconInfoCircle size={18} /> }
      : { title: 'Đã xong', color: colors.success, icon: <IconCircleCheck size={18} /> }

  notifications.clean()
  notifications.show({
    id: 'app-feedback',
    ...config,
    message,
    autoClose: 3400,
    withCloseButton: true,
  })
}

