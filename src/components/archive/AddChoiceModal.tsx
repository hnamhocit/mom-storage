import { Button, Drawer, Modal, Stack, Text } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { IconBook2, IconBookmarkPlus } from '@tabler/icons-react'
import styles from './AddChoiceModal.module.css'

interface AddChoiceModalProps {
  opened: boolean
  onClose: () => void
  onSaveLink: () => void
  onWriteNote: () => void
}

export function AddChoiceModal({ opened, onClose, onSaveLink, onWriteNote }: AddChoiceModalProps) {
  const isMobile = useMediaQuery('(max-width: 48em)')
  const content = <Stack gap="sm" className={styles.choices}>
    <Button className={styles.choice} classNames={{ label: styles.choiceLabel }} styles={{ root: { minHeight: 68 } }} justify="flex-start" variant="subtle" color="forest" leftSection={<IconBookmarkPlus size={21} />} onClick={onSaveLink}>
      <span className={styles.choiceCopy}><strong>Lưu đường dẫn</strong><small>YouTube, Google Drive hoặc trang web</small></span>
    </Button>
    <Button className={styles.choice} classNames={{ label: styles.choiceLabel }} styles={{ root: { minHeight: 68 } }} justify="flex-start" variant="subtle" color="forest" leftSection={<IconBook2 size={21} />} onClick={onWriteNote}>
      <span className={styles.choiceCopy}><strong>Viết ghi chú</strong><small>Mở trình soạn thảo ghi chú</small></span>
    </Button>
  </Stack>
  return isMobile
    ? <Drawer opened={opened} onClose={onClose} title="Thêm vào kho" position="bottom" size="auto" radius="lg" classNames={{ content: styles.sheet, body: styles.sheetBody }}><Text className={styles.prompt}>Mẹ muốn lưu điều gì?</Text>{content}</Drawer>
    : <Modal opened={opened} onClose={onClose} title="Thêm vào kho" size="sm"><Text className={styles.prompt}>Mẹ muốn lưu điều gì?</Text>{content}</Modal>
}

