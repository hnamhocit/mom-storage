import { Button, Paper, Text } from '@mantine/core'
import { IconRefresh } from '@tabler/icons-react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import styles from './PwaUpdatePrompt.module.css'

export function PwaUpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({ immediate: true })

  if (!needRefresh) return null

  return <Paper className={styles.prompt} role="status">
    <Text>Có bản cập nhật mới. Mẹ có thể cập nhật khi sẵn sàng.</Text>
    <div>
      <Button size="compact-sm" leftSection={<IconRefresh size={16} />} onClick={() => void updateServiceWorker(true)}>Cập nhật</Button>
      <Button size="compact-sm" variant="subtle" color="forest" onClick={() => setNeedRefresh(false)}>Để sau</Button>
    </div>
  </Paper>
}

