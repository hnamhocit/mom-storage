import { useState } from 'react'
import { ActionIcon, Checkbox, Image, Menu, Text, UnstyledButton } from '@mantine/core'
import { IconBook2, IconBookmark, IconDots, IconEdit, IconFolder, IconHeart, IconHeartFilled, IconPlayerPlay, IconTrash, IconVideo } from '@tabler/icons-react'
import type { ArchiveItem } from '../../db/types'
import { getContentTypeLabel } from '../../data/archive-service'
import { markdownExcerpt } from '../../content/markdown-excerpt'
import styles from './LibraryItem.module.css'

interface LibraryItemProps {
  item: ArchiveItem
  mode: 'list' | 'grid'
  selectionMode: boolean
  selected: boolean
  onSelect: (item: ArchiveItem) => void
  onOpen: (item: ArchiveItem) => void
  onEdit: (item: ArchiveItem) => void
  onDelete: (item: ArchiveItem) => void
  onFavorite: (item: ArchiveItem) => void
  onMove: (item: ArchiveItem) => void
}

function itemIcon(item: ArchiveItem) {
  if (item.type === 'youtube') return <IconVideo size={21} stroke={1.7} />
  if (item.type === 'drive') return <IconPlayerPlay size={21} stroke={1.7} />
  if (item.type === 'website') return <IconBookmark size={21} stroke={1.7} />
  return <IconBook2 size={21} stroke={1.7} />
}

export function LibraryItem({ item, mode, selectionMode, selected, onSelect, onOpen, onEdit, onDelete, onFavorite, onMove }: LibraryItemProps) {
  const [failedThumbnailUrl, setFailedThumbnailUrl] = useState<string | null>(null)

  const preview = item.type === 'note' ? item.description || markdownExcerpt(item.markdown ?? '') : ''
  const thumbnail = item.type !== 'note' && item.thumbnailUrl && item.thumbnailUrl !== failedThumbnailUrl
  const open = () => selectionMode ? onSelect(item) : onOpen(item)
  const image = <span data-testid="library-item-thumbnail" className={`${styles.thumbnail} ${!thumbnail ? styles.thumbnailEmpty : ''}`} aria-hidden="true">
    {thumbnail
      ? <Image src={item.thumbnailUrl} alt="" fit="cover" h="100%" w="100%" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailedThumbnailUrl(item.thumbnailUrl)} />
      : <span className={styles.thumbnailIcon}>{itemIcon(item)}</span>}
  </span>

  return (
    <article data-testid={`library-item-${item.id}`} className={`${styles.item} ${mode === 'grid' ? styles.tile : styles.row} ${selectionMode ? styles.selecting : ''}`} data-selected={selected || undefined}>
      {selectionMode && <Checkbox
        aria-label={`Chọn ${item.title}`}
        checked={selected}
        onChange={() => onSelect(item)}
        className={styles.checkbox}
      />}
      <UnstyledButton className={styles.openButton} onClick={open} aria-label={selectionMode ? `Chọn ${item.title}` : `Mở ${item.title}`}>
        {image}
        <span className={styles.copy}>
          <strong className={styles.title}>{item.title}</strong>
          <span className={styles.source}>
            <span>{getContentTypeLabel(item.type)}{item.author ? ` · ${item.author}` : ''}</span>
          </span>
          {preview && <Text className={styles.preview} lineClamp={mode === 'grid' ? 2 : 1}>{preview}</Text>}
          {item.favorite && <span className={styles.favorite}><IconHeartFilled size={14} /> Yêu thích</span>}
        </span>
      </UnstyledButton>
      {!selectionMode && <Menu position="bottom-end" shadow="menu" withinPortal>
        <Menu.Target>
          <ActionIcon className={styles.menuButton} aria-label={`Tùy chọn ${item.title}`} variant="subtle"><IconDots size={20} /></ActionIcon>
        </Menu.Target>
        <Menu.Dropdown>
          <Menu.Item leftSection={item.favorite ? <IconHeartFilled size={17} /> : <IconHeart size={17} />} onClick={() => onFavorite(item)}>{item.favorite ? 'Bỏ yêu thích' : 'Thêm vào yêu thích'}</Menu.Item>
          <Menu.Item leftSection={<IconFolder size={17} />} onClick={() => onMove(item)}>Chuyển bộ sưu tập</Menu.Item>
          {item.type !== 'note' && <Menu.Item leftSection={<IconEdit size={17} />} onClick={() => onEdit(item)}>Sửa nội dung</Menu.Item>}
          {item.url && <Menu.Item leftSection={<IconBookmark size={17} />} component="a" href={item.url} target="_blank" rel="noreferrer">Mở liên kết gốc</Menu.Item>}
          <Menu.Item color="red" leftSection={<IconTrash size={17} />} onClick={() => onDelete(item)}>Xóa khỏi kho</Menu.Item>
        </Menu.Dropdown>
      </Menu>}
    </article>
  )
}
