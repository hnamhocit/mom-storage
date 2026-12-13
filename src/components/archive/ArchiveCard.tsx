import { useState } from 'react'
import { ActionIcon, Card, Menu, Text, Title, Tooltip } from '@mantine/core'
import { IconBook2, IconBookmark, IconDotsVertical, IconEdit, IconHeart, IconHeartFilled, IconPlayerPlay, IconTrash, IconVideo } from '@tabler/icons-react'
import type { ArchiveCategory, ArchiveItem } from '../../db/types'
import { getContentTypeLabel } from '../../data/archive-service'
import { markdownExcerpt } from '../../content/markdown-excerpt'
import styles from './ArchiveCard.module.css'

interface ArchiveCardProps {
  item: ArchiveItem
  category?: ArchiveCategory
  onOpen: (item: ArchiveItem) => void
  onEdit: (item: ArchiveItem) => void
  onDelete: (item: ArchiveItem) => void
  onFavorite: (item: ArchiveItem) => void
}

function fallbackIcon(item: ArchiveItem) {
  if (item.type === 'youtube') return <IconVideo size={28} stroke={1.6} />
  if (item.type === 'drive') return <IconPlayerPlay size={28} stroke={1.6} />
  if (item.type === 'website') return <IconBookmark size={28} stroke={1.6} />
  return <IconBook2 size={28} stroke={1.6} />
}

function dateLabel(timestamp: number): string {
  return new Intl.DateTimeFormat('vi-VN', { day: 'numeric', month: 'short' }).format(timestamp)
}

export function ArchiveCard({ item, category, onOpen, onEdit, onDelete, onFavorite }: ArchiveCardProps) {
  const [imageFailed, setImageFailed] = useState(false)
  const preview = item.type === 'note'
    ? item.description || markdownExcerpt(item.markdown ?? '')
    : item.description

  return (
    <Card className={styles.card}>
      <button className={styles.cardOpen} type="button" onClick={() => onOpen(item)} aria-label={`Mở ${item.title}`}>
        {item.type !== 'note' && <span className={styles.thumbnail}>
          {item.thumbnailUrl && !imageFailed
            ? <img src={item.thumbnailUrl} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setImageFailed(true)} />
            : <span className={styles.thumbnailFallback}>{fallbackIcon(item)}</span>}
          {item.type === 'youtube' && <span className={styles.playOverlay} aria-hidden="true"><IconPlayerPlay size={17} fill="currentColor" /></span>}
        </span>}
        <span className={`${styles.cardText} ${item.type === 'note' ? styles.noteText : ''}`}>
          <span className={styles.sourceLine}>{getContentTypeLabel(item.type)}{category ? ` · ${category.name}` : ''}</span>
          <Title order={3} className={styles.cardTitle}>{item.title}</Title>
          {preview && <Text className={`${styles.preview} ${item.type === 'note' ? styles.notePreview : ''}`}>{preview}</Text>}
        </span>
      </button>
      <div className={styles.cardFooter}>
        <span className={styles.date}>{dateLabel(item.createdAt)}</span>
        <div className={styles.actions}>
          <Tooltip label={item.favorite ? 'Bỏ yêu thích' : 'Thêm vào yêu thích'}>
            <ActionIcon aria-label={item.favorite ? 'Bỏ yêu thích' : 'Thêm vào yêu thích'} color={item.favorite ? 'orange' : 'forest'} variant="subtle" onClick={() => onFavorite(item)}>
              {item.favorite ? <IconHeartFilled size={19} /> : <IconHeart size={19} stroke={1.8} />}
            </ActionIcon>
          </Tooltip>
          <Menu position="bottom-end" shadow="menu">
            <Menu.Target><ActionIcon aria-label={`Thêm lựa chọn cho ${item.title}`} variant="subtle"><IconDotsVertical size={19} /></ActionIcon></Menu.Target>
            <Menu.Dropdown>
              <Menu.Item leftSection={<IconEdit size={17} />} onClick={() => onEdit(item)}>Sửa nội dung</Menu.Item>
              {item.url && <Menu.Item leftSection={<IconBookmark size={17} />} component="a" href={item.url} target="_blank" rel="noreferrer">Mở liên kết gốc</Menu.Item>}
              <Menu.Item color="red" leftSection={<IconTrash size={17} />} onClick={() => onDelete(item)}>Xóa khỏi kho</Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </div>
      </div>
    </Card>
  )
}

