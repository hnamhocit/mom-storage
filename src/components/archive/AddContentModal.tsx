import { useEffect, useRef, useState } from 'react'
import { ActionIcon, Button, Drawer, Modal, Paper, Select, Skeleton, Stack, Switch, Text, TextInput, Textarea } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { IconBrandYoutube, IconClipboard, IconDeviceFloppy, IconExternalLink, IconVideo, IconWorld } from '@tabler/icons-react'
import type { ArchiveCategory, ArchiveItem } from '../../db/types'
import type { ContentMetadata } from '../../content/metadata'
import { fetchContentMetadata } from '../../content/metadata'
import { parseContentUrl, contentTypeLabel } from '../../content/url'
import { createArchiveItem, DuplicateContentError, updateArchiveItem } from '../../data/archive-service'
import styles from './AddContentModal.module.css'

interface AddContentModalProps {
  opened: boolean
  categories: ArchiveCategory[]
  initialCategoryId?: number | null
  item?: ArchiveItem | null
  onClose: () => void
  onSaved: (message: string) => void
  onOpenExisting: (id: number) => void
}

function providerIcon(type: string) {
  if (type === 'youtube') return <IconBrandYoutube size={19} stroke={1.8} />
  if (type === 'drive') return <IconVideo size={19} stroke={1.8} />
  return <IconWorld size={19} stroke={1.8} />
}

export function AddContentModal({ opened, categories, initialCategoryId = null, item, onClose, onSaved, onOpenExisting }: AddContentModalProps) {
  const isMobile = useMediaQuery('(max-width: 48em)')
  const urlInput = useRef<HTMLInputElement>(null)
  const [url, setUrl] = useState(item?.url ?? '')
  const [title, setTitle] = useState(item?.title ?? '')
  const [description, setDescription] = useState(item?.description ?? '')
  const [categoryId, setCategoryId] = useState<string | null>(item?.categoryId ? String(item.categoryId) : initialCategoryId ? String(initialCategoryId) : null)
  const [favorite, setFavorite] = useState(item?.favorite ?? false)
  const [titleEditOpen, setTitleEditOpen] = useState(Boolean(item))
  const [metadata, setMetadata] = useState<{ key: string; loading: boolean; data: ContentMetadata }>({ key: '', loading: false, data: {} })
  const [error, setError] = useState('')
  const [duplicateId, setDuplicateId] = useState<number | null>(null)
  const [failedThumbnail, setFailedThumbnail] = useState<string | null>(null)
  const titleTouched = useRef(Boolean(item))
  const source = parseContentUrl(url)
  const sourceKey = source?.normalizedUrl ?? ''
  const currentMetadata = metadata.key === sourceKey ? metadata.data : {}
  const metadataLoading = Boolean(source && metadata.key === sourceKey && metadata.loading)
  const previewTitle = item
    ? title || source?.fallbackTitle || ''
    : titleEditOpen && title.trim()
      ? title.trim()
      : currentMetadata.title || source?.fallbackTitle || ''
  const previewThumbnail = currentMetadata.thumbnailUrl || source?.thumbnailUrl || null

  useEffect(() => {
    const activeSource = parseContentUrl(url)
    if (!opened || !activeSource) return
    const controller = new AbortController()
    const timeout = window.setTimeout(async () => {
      try {
        const data = await fetchContentMetadata(activeSource, controller.signal)
        if (!controller.signal.aborted) setMetadata({ key: activeSource.normalizedUrl, loading: false, data })
      } catch {
        if (!controller.signal.aborted) setMetadata({ key: activeSource.normalizedUrl, loading: false, data: {} })
      }
    }, 450)
    return () => {
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [opened, url])

  const updateUrl = (nextUrl: string) => {
    setUrl(nextUrl)
    setError('')
    setDuplicateId(null)
    const detected = parseContentUrl(nextUrl)
    setMetadata(detected ? { key: detected.normalizedUrl, loading: true, data: {} } : { key: '', loading: false, data: {} })
  }

  const pasteFromClipboard = async () => {
    try {
      const pasted = await navigator.clipboard.readText()
      if (pasted) updateUrl(pasted)
      else urlInput.current?.focus()
    } catch {
      urlInput.current?.focus()
      setError('Chạm giữ trong ô liên kết rồi chọn Dán.')
    }
  }

  const save = async () => {
    if (!source) {
      setError('Liên kết chưa đúng định dạng.')
      return
    }
    setError('')
    setDuplicateId(null)
    const finalTitle = title.trim() || currentMetadata.title || source.fallbackTitle
    const values = {
      type: source.type,
      title: finalTitle,
      description: description.trim() || currentMetadata.description || '',
      url: source.url,
      normalizedUrl: source.normalizedUrl,
      providerId: source.providerId,
      thumbnailUrl: currentMetadata.thumbnailUrl || source.thumbnailUrl,
      author: currentMetadata.author ?? item?.author ?? null,
      canonicalUrl: currentMetadata.canonicalUrl ?? source.canonicalUrl,
      embedUrl: source.embedUrl,
      markdown: null,
      categoryId: categoryId ? Number(categoryId) : null,
      favorite,
    } satisfies Omit<ArchiveItem, 'id' | 'createdAt' | 'updatedAt'>

    try {
      if (item?.id) {
        await updateArchiveItem(item.id, values)
        onSaved('Đã cập nhật nội dung.')
      } else {
        await createArchiveItem(values)
        onSaved('Đã lưu vào kho của mẹ.')
      }
      onClose()
    } catch (saveError) {
      if (saveError instanceof DuplicateContentError) {
        setError('Liên kết này đã có trong kho.')
        setDuplicateId(saveError.existingId)
      } else {
        setError('Chưa lưu được. Hãy thử lại nhé.')
      }
    }
  }

  const form = <Stack gap="md" className={styles.form}>
    <TextInput
      ref={urlInput}
      aria-label="Liên kết"
      placeholder="Dán liên kết YouTube, Drive hoặc trang web"
      value={url}
      onChange={(event) => updateUrl(event.currentTarget.value)}
      inputMode="url"
      autoComplete="url"
      rightSection={<ActionIcon variant="subtle" color="forest" aria-label="Dán từ bộ nhớ tạm" onClick={() => void pasteFromClipboard()}><IconClipboard size={18} /></ActionIcon>}
      rightSectionWidth={48}
      error={error && !source ? error : undefined}
      className={styles.urlInput}
    />

    {source && <Paper className={styles.preview}>
      <div className={styles.previewThumbnail}>
        {previewThumbnail && failedThumbnail !== previewThumbnail
          ? <img key={previewThumbnail} src={previewThumbnail} alt="" referrerPolicy="no-referrer" onError={() => setFailedThumbnail(previewThumbnail)} />
          : metadataLoading
            ? <Skeleton height="100%" />
            : <span className={styles.providerFallback}>{providerIcon(source.type)}</span>}
      </div>
      <div className={styles.previewCopy}>
        <div className={styles.providerLine}>{providerIcon(source.type)}<span>{contentTypeLabel(source.type)}</span>{currentMetadata.author && <span className={styles.author}>· {currentMetadata.author}</span>}</div>
        {metadataLoading && !currentMetadata.title ? <div className={styles.previewSkeleton}><Skeleton height={15} width="82%" /><Skeleton height={12} width="54%" /></div> : <strong>{previewTitle}</strong>}
        {!item && <Button variant="subtle" color="forest" className={styles.renameButton} onClick={() => setTitleEditOpen((current) => !current)}>{titleEditOpen ? 'Ẩn đổi tên' : 'Đổi tên'}</Button>}
      </div>
    </Paper>}

    {!item && titleEditOpen && source && <TextInput label="Tên hiển thị" placeholder={source.fallbackTitle} value={title} onChange={(event) => { titleTouched.current = true; setTitle(event.currentTarget.value) }} />}
    {item && <>
      <TextInput label="Tên nội dung" value={title} onChange={(event) => { titleTouched.current = true; setTitle(event.currentTarget.value) }} />
      <Textarea label="Mô tả" placeholder="Không bắt buộc" value={description} onChange={(event) => setDescription(event.currentTarget.value)} minRows={2} />
      <Switch label="Thêm vào yêu thích" checked={favorite} onChange={(event) => setFavorite(event.currentTarget.checked)} />
    </>}

    {source && <Select aria-label="Bộ sưu tập" placeholder="Chưa phân loại" clearable data={categories.map((category) => ({ value: String(category.id), label: category.name }))} value={categoryId} onChange={setCategoryId} />}
    {error && <Text className={styles.errorText} role="alert">{error}</Text>}
    {duplicateId && <Button variant="subtle" color="forest" leftSection={<IconExternalLink size={17} />} onClick={() => onOpenExisting(duplicateId)}>Mở nội dung đã có</Button>}
    <Button className={styles.saveButton} leftSection={<IconDeviceFloppy size={18} />} disabled={!source} onClick={() => void save()}>{item ? 'Lưu thay đổi' : 'Lưu vào kho'}</Button>
  </Stack>

  return isMobile
    ? <Drawer opened={opened} onClose={onClose} title={item ? 'Sửa nội dung' : 'Lưu đường dẫn'} position="bottom" size="auto" radius="lg" classNames={{ content: styles.sheet, body: styles.sheetBody, header: styles.sheetHeader }}>{form}</Drawer>
    : <Modal opened={opened} onClose={onClose} title={item ? 'Sửa nội dung' : 'Lưu đường dẫn'} size="md" classNames={{ content: styles.modalContent, body: styles.modalBody }}>{form}</Modal>
}

