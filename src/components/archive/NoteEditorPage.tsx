import { useCallback, useEffect, useRef, useState } from 'react'
import { ActionIcon, Drawer, Menu, Select, Text, Textarea, Tooltip } from '@mantine/core'
import { IconArrowLeft, IconBook2, IconCheck, IconCopy, IconDots, IconDownload, IconEdit, IconHeart, IconHeartFilled, IconTrash } from '@tabler/icons-react'
import type { ArchiveCategory, ArchiveItem } from '../../db/types'
import { updateArchiveItem } from '../../data/archive-service'
import { markdownExcerpt } from '../../content/markdown-excerpt'
import { notify } from '../../app/notify'
import { MarkdownEditor, type MarkdownEditorHandle } from './MarkdownEditor'
import { MarkdownContent } from './MarkdownContent'
import styles from './NoteEditorPage.module.css'

interface NoteEditorPageProps {
  item: ArchiveItem
  categories: ArchiveCategory[]
  onClose: () => void
  onDelete: (item: ArchiveItem) => void | Promise<void>
}

type NoteDraft = { title: string; markdown: string; categoryId: number | null; favorite: boolean }

function descriptionFromMarkdown(markdown: string): string {
  return markdownExcerpt(markdown).slice(0, 280)
}

function fileBaseName(title: string) {
  return (title.trim() || 'ghi-chu').normalize('NFKC').replace(/[^\p{L}\p{N}-]+/gu, '-').replace(/^-|-$/g, '').toLowerCase() || 'ghi-chu'
}

export function NoteEditorPage({ item, categories, onClose, onDelete }: NoteEditorPageProps) {
  const [draft, setDraft] = useState<NoteDraft>(() => ({ title: item.title || '', markdown: item.markdown ?? '', categoryId: item.categoryId, favorite: item.favorite }))
  const [modifiedAt, setModifiedAt] = useState(item.updatedAt)
  const draftRef = useRef(draft)
  const revisionRef = useRef(0)
  const persistedRevisionRef = useRef(0)
  const saveErrorRef = useRef(false)
  const writesRef = useRef<Promise<void>>(Promise.resolve())
  const timerRef = useRef<number | null>(null)
  const markdownEditorRef = useRef<MarkdownEditorHandle>(null)
  const [saveState, setSaveState] = useState<'saved' | 'saving' | 'error'>('saved')
  const [categoryOpen, setCategoryOpen] = useState(false)
  const [reading, setReading] = useState(false)

  const persist = useCallback((revision = revisionRef.current) => {
    if (!item.id || revision <= persistedRevisionRef.current) return writesRef.current
    const snapshot = { ...draftRef.current }
    const markdownDescription = descriptionFromMarkdown(snapshot.markdown)
    const description = markdownDescription || item.description || ''
    setSaveState('saving')
    saveErrorRef.current = false
    writesRef.current = writesRef.current.catch(() => undefined).then(async () => {
      await updateArchiveItem(item.id!, {
        title: snapshot.title.trim() || 'Ghi chú mới',
        description,
        categoryId: snapshot.categoryId,
        favorite: snapshot.favorite,
        markdown: snapshot.markdown,
      })
      setModifiedAt(Date.now())
      saveErrorRef.current = false
      persistedRevisionRef.current = Math.max(persistedRevisionRef.current, revision)
      if (revisionRef.current <= persistedRevisionRef.current) setSaveState('saved')
    }).catch(() => {
      saveErrorRef.current = true
      if (revisionRef.current <= revision) setSaveState('error')
    })
    return writesRef.current
  }, [item.description, item.id])

  const scheduleSave = useCallback((next: NoteDraft) => {
    draftRef.current = next
    setDraft(next)
    revisionRef.current += 1
    setSaveState('saving')
    if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null
      void persist(revisionRef.current)
    }, 450)
  }, [persist])

  const flush = useCallback(async () => {
    markdownEditorRef.current?.flush()
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
    if (revisionRef.current > persistedRevisionRef.current) await persist(revisionRef.current)
    await writesRef.current
    return !saveErrorRef.current
  }, [persist])

  useEffect(() => () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current)
  }, [])

  useEffect(() => {
    const flushPending = () => {
      markdownEditorRef.current?.flush()
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
        timerRef.current = null
        void persist(revisionRef.current)
      }
    }
    window.addEventListener('pagehide', flushPending)
    return () => window.removeEventListener('pagehide', flushPending)
  }, [persist])

  const close = async () => {
    const saved = await flush()
    if (!saved) {
      notify('Chưa lưu được thay đổi. Hãy thử lại trước khi rời ghi chú.', 'error')
      return
    }
    onClose()
  }

  const toggleFavorite = () => scheduleSave({ ...draftRef.current, favorite: !draftRef.current.favorite })
  const changeCategory = (value: string | null) => {
    scheduleSave({ ...draftRef.current, categoryId: value ? Number(value) : null })
    setCategoryOpen(false)
  }

  const copyNote = async () => {
    await flush()
    const content = `# ${draftRef.current.title.trim() || 'Ghi chú mới'}\n\n${draftRef.current.markdown}`
    try { await navigator.clipboard.writeText(content); notify('Đã sao chép ghi chú.', 'success') }
    catch { notify('Chưa sao chép được ghi chú.', 'error') }
  }

  const exportMarkdown = async () => {
    await flush()
    const content = `# ${draftRef.current.title.trim() || 'Ghi chú mới'}\n\n${draftRef.current.markdown}`
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url; link.download = `${fileBaseName(draftRef.current.title)}.md`; link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const deleteNote = async () => {
    if (!await flush()) {
      notify('Chưa lưu được thay đổi. Hãy thử lại trước khi xóa ghi chú.', 'error')
      return
    }
    await onDelete(item)
  }

  const toggleReading = async () => {
    if (!reading && !await flush()) {
      notify('Chưa lưu được thay đổi. Hãy thử lại trước khi chuyển chế độ đọc.', 'error')
      return
    }
    setReading((current) => !current)
  }

  const modifiedLabel = new Intl.DateTimeFormat('vi-VN', { day: 'numeric', month: 'long', year: 'numeric' }).format(modifiedAt)

  return <section className={styles.page} aria-label="Trình soạn ghi chú">
    <header className={styles.header}>
      <Tooltip label="Quay lại thư viện"><ActionIcon variant="subtle" color="forest" size="lg" aria-label="Quay lại thư viện" onClick={() => void close()}><IconArrowLeft size={20} /></ActionIcon></Tooltip>
      <Text className={styles.saveStatus} role="status" aria-live="polite">
        {saveState === 'saving' ? 'Đang lưu…' : saveState === 'error' ? 'Chưa lưu được' : <><IconCheck size={15} aria-hidden="true" /> Đã lưu</>}
      </Text>
      <Menu position="bottom-end" shadow="menu" withinPortal>
        <Menu.Target><ActionIcon variant="subtle" color="forest" size="lg" aria-label="Tùy chọn ghi chú"><IconDots size={21} /></ActionIcon></Menu.Target>
        <Menu.Dropdown>
          <Menu.Item leftSection={reading ? <IconEdit size={17} /> : <IconBook2 size={17} />} onClick={() => void toggleReading()}>{reading ? 'Chỉnh sửa ghi chú' : 'Đọc ghi chú'}</Menu.Item>
          <Menu.Divider />
          <Menu.Item leftSection={draft.favorite ? <IconHeartFilled size={17} /> : <IconHeart size={17} />} onClick={toggleFavorite}>{draft.favorite ? 'Bỏ khỏi yêu thích' : 'Thêm vào yêu thích'}</Menu.Item>
          <Menu.Item leftSection={<IconCheck size={17} />} onClick={() => setCategoryOpen(true)}>Chuyển danh mục</Menu.Item>
          <Menu.Item leftSection={<IconCopy size={17} />} onClick={() => void copyNote()}>Sao chép ghi chú</Menu.Item>
          <Menu.Item leftSection={<IconDownload size={17} />} onClick={() => void exportMarkdown()}>Xuất Markdown</Menu.Item>
          <Menu.Divider />
          <Menu.Item color="red" leftSection={<IconTrash size={17} />} onClick={() => void deleteNote()}>Xóa ghi chú</Menu.Item>
        </Menu.Dropdown>
      </Menu>
    </header>

    <article className={styles.document}>
      {reading
        ? <h1 className={styles.readTitle}>{draft.title.trim() || 'Ghi chú mới'}</h1>
        : <Textarea
            aria-label="Tiêu đề ghi chú"
            placeholder="Ghi chú mới"
            value={draft.title}
            autosize
            minRows={1}
            maxRows={4}
            variant="unstyled"
            classNames={{ root: styles.titleField, input: styles.titleInput }}
            onChange={(event) => scheduleSave({ ...draftRef.current, title: event.currentTarget.value })}
          />}
      <Text className={styles.modified}>{modifiedLabel}</Text>
      {reading && <div className={styles.readingContent} data-testid="note-reading-content" aria-label="Nội dung ghi chú">{draft.markdown.trim() ? <MarkdownContent markdown={draft.markdown} /> : <Text c="dimmed">Ghi chú này chưa có nội dung.</Text>}</div>}
      <div className={`${styles.editorSlot} ${reading ? styles.editorHidden : ''}`} aria-hidden={reading}>
        <MarkdownEditor ref={markdownEditorRef} value={draft.markdown} onDirty={() => setSaveState('saving')} onChange={(markdown) => scheduleSave({ ...draftRef.current, markdown })} />
      </div>
    </article>

    <Drawer opened={categoryOpen} onClose={() => setCategoryOpen(false)} position="bottom" size="auto" title="Chuyển danh mục" classNames={{ content: styles.categorySheet, body: styles.categoryBody }}>
      <Select
        aria-label="Danh mục ghi chú"
        placeholder="Chưa phân loại"
        data={categories.map((category) => ({ value: String(category.id), label: category.name }))}
        value={draft.categoryId ? String(draft.categoryId) : null}
        clearable
        searchable
        onChange={changeCategory}
        comboboxProps={{ withinPortal: true }}
      />
    </Drawer>
  </section>
}
