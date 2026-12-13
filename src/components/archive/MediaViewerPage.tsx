import { Button, Text, Title } from '@mantine/core'
import { IconArrowLeft, IconExternalLink } from '@tabler/icons-react'
import type { ArchiveItem } from '../../db/types'
import { drivePreviewUrl, youtubeEmbedUrl, contentTypeLabel } from '../../content/url'
import styles from './MediaViewerPage.module.css'

export function MediaViewerPage({ item, onClose }: { item: ArchiveItem; onClose: () => void }) {
  if (item.type === 'note' || item.type === 'website') return null
  const videoSource = item.type === 'youtube' && item.providerId
    ? item.embedUrl || youtubeEmbedUrl(item.providerId)
    : item.type === 'drive' && item.providerId
      ? item.embedUrl || drivePreviewUrl(item.providerId)
      : null

  return (
    <section className={styles.page} aria-labelledby="media-title">
      <Button variant="subtle" color="forest" leftSection={<IconArrowLeft size={18} />} className={styles.backButton} onClick={onClose}>Quay lại</Button>
      <div className={styles.heading}>
        <div>
          <Text className={styles.sourceLabel}>{contentTypeLabel(item.type)}</Text>
          <Title id="media-title" order={1}>{item.title}</Title>
        </div>
        {item.url && <Button component="a" href={item.url} target="_blank" rel="noreferrer" rightSection={<IconExternalLink size={17} />} variant="light" color="forest">Mở liên kết gốc</Button>}
      </div>
      {videoSource && <div className={styles.playerFrame}>
        <iframe
          src={videoSource}
          title={item.title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          loading="eager"
        />
      </div>}
      {item.type === 'drive' && <Text className={styles.driveNote}>Nếu video không phát, có thể tài khoản này chưa được cấp quyền xem. Mở liên kết gốc để kiểm tra quyền riêng tư.</Text>}
      {item.description && <Text className={styles.description}>{item.description}</Text>}
    </section>
  )
}
