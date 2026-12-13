import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState, type FormEvent } from 'react'
import { ActionIcon, Button, Drawer, Group, Menu, Modal, Paper, Popover, Skeleton, Stack, Text, TextInput, Tooltip } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import {
  IconArrowBackUp, IconArrowForwardUp, IconBlockquote, IconBold, IconBookmark, IconChecklist,
  IconDots, IconExternalLink, IconHeading, IconSeparatorHorizontal, IconItalic, IconLink,
  IconList, IconListNumbers, IconPhoto, IconPlayerPlay, IconStrikethrough, IconTable, IconTextSize, IconUnlink,
} from '@tabler/icons-react'
import { Editor, commandsCtx, defaultValueCtx, editorViewCtx, rootCtx } from '@milkdown/kit/core'
import { $remark } from '@milkdown/kit/utils'
import { TextSelection, type Selection } from '@milkdown/kit/prose/state'
import type { EditorView } from '@milkdown/kit/prose/view'
import { undoDepth, redoDepth } from '@milkdown/kit/prose/history'
import {
  commonmark, findLink, headingSchema, imageSchema, insertHrCommand, insertImageCommand, linkSchema, removeLinkCommand,
  setBlockTypeCommand, toggleBlockquoteCommand, toggleBulletListCommand, toggleEmphasisCommand, toggleOrderedListCommand, toggleStrongCommand,
} from '@milkdown/kit/preset/commonmark'
import { gfm, getGfmFormat, insertTableCommand, toggleStrikethroughCommand, toggleTaskListCommand } from '@milkdown/kit/preset/gfm'
import { history, redoCommand, undoCommand } from '@milkdown/kit/plugin/history'
import { listener, listenerCtx, type StateUpdatedListener } from '@milkdown/kit/plugin/listener'
import remarkDirective from 'remark-directive'
import { fetchContentMetadata } from '../../content/metadata'
import { parseContentUrl, type ParsedContentUrl } from '../../content/url'
import { archiveCardMenuEvent, archiveCardSchema, archiveCardView, type ArchiveCardMode } from '../../content/archive-card-node'
import { notify } from '../../app/notify'
import styles from './MarkdownEditor.module.css'

const archiveDirective = $remark('archiveCardDirective', () => remarkDirective)
const lazyImageSchema = imageSchema.extendSchema((previous) => (ctx) => {
  const schema = previous(ctx)
  const toDOM = schema.toDOM
  return {
    ...schema,
    toDOM: (node) => {
      const output = toDOM?.(node)
      if (!Array.isArray(output) || output[0] !== 'img') return output ?? ['img']
      const attributes = typeof output[1] === 'object' && output[1] !== null && !Array.isArray(output[1])
        ? output[1] as Record<string, unknown>
        : {}
      return ['img', { ...attributes, loading: 'lazy', decoding: 'async' }, ...output.slice(2)]
    },
  }
})
type FormatState = { strong: boolean; emphasis: boolean; strikethrough: boolean; blockquote: boolean; list: 'bullet' | 'ordered' | 'task' | null; headingLevel: number | null }
type PendingSource = { source: ParsedContentUrl; title: string; author: string; thumbnailUrl: string | null; loading: boolean }
type Panel = 'link-edit' | 'link-actions' | 'pasted-url' | 'archive-card' | null
type LinkAtSelection = { href: string; from: number; to: number }
type CardDetails = Record<string, unknown> & { url: string }

function httpUrl(value: string): string | null {
  const input = value.trim()
  if (!input) return null
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(input) ? input : `https://${input}`)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null
  } catch { return null }
}

function safeLink(value: string): string | null {
  const input = value.trim()
  if (/^mailto:/i.test(input)) return input
  return httpUrl(input)
}

function providerName(source: ParsedContentUrl) {
  if (source.type === 'youtube') return 'YouTube'
  if (source.type === 'drive') return 'Google Drive'
  return new URL(source.url).hostname
}

export interface MarkdownEditorHandle { flush: () => void }

export const MarkdownEditor = forwardRef<MarkdownEditorHandle, { value: string; onChange: (markdown: string) => void; onDirty?: () => void }>(function MarkdownEditor({ value, onChange, onDirty }, ref) {
  const isMobile = useMediaQuery('(max-width: 48em)')
  const rootRef = useRef<HTMLDivElement>(null)
  const editorRef = useRef<Editor | null>(null)
  const initialValueRef = useRef(value)
  const selectionRef = useRef<Selection | null>(null)
  const linkRef = useRef<LinkAtSelection | null>(null)
  const linkButtonRef = useRef<HTMLButtonElement>(null)
  const onChangeRef = useRef(onChange)
  const onDirtyRef = useRef(onDirty)
  const [format, setFormat] = useState<FormatState>({ strong: false, emphasis: false, strikethrough: false, blockquote: false, list: null, headingLevel: null })
  const [selectionPosition, setSelectionPosition] = useState<{ left: number; top: number } | null>(null)
  const [undo, setUndo] = useState(0)
  const [redo, setRedo] = useState(0)
  const [panel, setPanel] = useState<Panel>(null)
  const [linkText, setLinkText] = useState('')
  const [linkUrl, setLinkUrl] = useState('')
  const [linkError, setLinkError] = useState('')
  const [linkInfo, setLinkInfo] = useState<LinkAtSelection | null>(null)
  const [pending, setPending] = useState<PendingSource | null>(null)
  const [cardPosition, setCardPosition] = useState<number | null>(null)
  const [cardDetails, setCardDetails] = useState<CardDetails | null>(null)
  const [imageOpen, setImageOpen] = useState(false)
  const [imageUrl, setImageUrl] = useState('')
  const [imageAlt, setImageAlt] = useState('')
  const [imageError, setImageError] = useState('')

  useEffect(() => { onChangeRef.current = onChange; onDirtyRef.current = onDirty }, [onChange, onDirty])
  useImperativeHandle(ref, () => ({
    flush: () => editorRef.current?.action((ctx) => ctx.get(listenerCtx).flush()),
  }), [])

  const updateFloatingPosition = useCallback((view: EditorView) => {
    const root = rootRef.current
    const domSelection = window.getSelection()
    if (!root || !domSelection || domSelection.isCollapsed || !domSelection.anchorNode || !domSelection.focusNode ||
      !root.contains(domSelection.anchorNode) || !root.contains(domSelection.focusNode)) {
      setSelectionPosition(null)
      return
    }
    try {
      const anchor = view.posAtDOM(domSelection.anchorNode, domSelection.anchorOffset)
      const focus = view.posAtDOM(domSelection.focusNode, domSelection.focusOffset)
      const from = Math.min(anchor, focus)
      const to = Math.max(anchor, focus)
      if (from === to) { setSelectionPosition(null); return }
      const selection = TextSelection.create(view.state.doc, from, to)
      if (!view.state.selection.eq(selection)) view.dispatch(view.state.tr.setSelection(selection))
      selectionRef.current = selection
      const range = domSelection.getRangeAt(0)
      const rect = range.getBoundingClientRect()
      if (!rect.width && !rect.height) { setSelectionPosition(null); return }
      const viewport = window.visualViewport
      const width = Math.min(216, (viewport?.width ?? window.innerWidth) - 16)
      const left = Math.max(8, Math.min(rect.left + rect.width / 2 - width / 2, (viewport?.width ?? window.innerWidth) - width - 8))
      const top = Math.max((viewport?.offsetTop ?? 0) + 8, rect.top - 54)
      setSelectionPosition({ left, top })
    } catch {
      setSelectionPosition(null)
    }
  }, [])

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const editor = Editor.make()
      .config((ctx) => { ctx.set(rootCtx, root); ctx.set(defaultValueCtx, initialValueRef.current) })
      .use(commonmark).use(lazyImageSchema).use(gfm).use(history).use(listener).use(archiveDirective).use(archiveCardSchema).use(archiveCardView)
      .config((ctx) => {
        const listeners = ctx.get(listenerCtx)
        const updateState: StateUpdatedListener = (context, state, previousState) => {
          selectionRef.current = state.selection
          if (!state.doc.eq(previousState.doc)) onDirtyRef.current?.()
          const active = getGfmFormat(context, state)
          setFormat({ strong: active.strong, emphasis: active.emphasis, strikethrough: active.strikethrough, blockquote: active.blockquote, list: active.list, headingLevel: active.headingLevel })
          setUndo(undoDepth(state)); setRedo(redoDepth(state))
          updateFloatingPosition(context.get(editorViewCtx))
        }
        listeners.markdownUpdated((_context, markdown) => onChangeRef.current(markdown))
        listeners.stateUpdated(updateState)
        listeners.mounted((context) => {
          const state = context.get(editorViewCtx).state
          updateState(context, state, state)
        })
      })
    editorRef.current = editor
    void editor.create()
    return () => { editorRef.current = null; void editor.destroy() }
    // The editor instance belongs to this note. Changing Markdown on each keystroke must not remount it.
  }, [updateFloatingPosition])

  useEffect(() => {
    const reposition = () => editorRef.current?.action((ctx) => updateFloatingPosition(ctx.get(editorViewCtx)))
    document.addEventListener('selectionchange', reposition)
    window.addEventListener('scroll', reposition, true)
    window.addEventListener('resize', reposition)
    window.visualViewport?.addEventListener('scroll', reposition)
    window.visualViewport?.addEventListener('resize', reposition)
    return () => {
      document.removeEventListener('selectionchange', reposition)
      window.removeEventListener('scroll', reposition, true)
      window.removeEventListener('resize', reposition)
      window.visualViewport?.removeEventListener('scroll', reposition)
      window.visualViewport?.removeEventListener('resize', reposition)
    }
  }, [updateFloatingPosition])

  const pendingSource = pending?.source
  const pendingLoading = pending?.loading ?? false
  useEffect(() => {
    if (!pendingSource || !pendingLoading) return
    const controller = new AbortController()
    const timeout = window.setTimeout(async () => {
      try {
        const metadata = await fetchContentMetadata(pendingSource, controller.signal)
        if (!controller.signal.aborted) setPending((current) => current?.source.normalizedUrl === pendingSource.normalizedUrl ? {
          ...current, title: metadata.title || current.source.fallbackTitle, author: metadata.author || '', thumbnailUrl: metadata.thumbnailUrl || current.source.thumbnailUrl, loading: false,
        } : current)
      } catch {
        if (!controller.signal.aborted) setPending((current) => current?.source.normalizedUrl === pendingSource.normalizedUrl ? { ...current, loading: false } : current)
      }
    }, 300)
    return () => { window.clearTimeout(timeout); controller.abort() }
  }, [pendingSource, pendingLoading])

  const focusEditor = () => requestAnimationFrame(() => editorRef.current?.action((ctx) => ctx.get(editorViewCtx).focus()))
  const restoreSelection = () => editorRef.current?.action((ctx) => {
    const view = ctx.get(editorViewCtx)
    const saved = selectionRef.current
    if (saved && saved.$from.doc === view.state.doc && saved.$to.doc === view.state.doc) view.dispatch(view.state.tr.setSelection(saved))
    view.focus()
  })
  const command = (name: 'bold' | 'italic' | 'strike' | 'bullet' | 'ordered' | 'task' | 'quote' | 'paragraph' | 'h1' | 'h2' | 'h3' | 'undo' | 'redo' | 'hr' | 'table') => {
    restoreSelection()
    editorRef.current?.action((ctx) => {
      const commands = ctx.get(commandsCtx)
      if (name === 'bold') commands.call(toggleStrongCommand.key)
      else if (name === 'italic') commands.call(toggleEmphasisCommand.key)
      else if (name === 'strike') commands.call(toggleStrikethroughCommand.key)
      else if (name === 'bullet') commands.call(toggleBulletListCommand.key)
      else if (name === 'ordered') commands.call(toggleOrderedListCommand.key)
      else if (name === 'task') commands.call(toggleTaskListCommand.key)
      else if (name === 'quote') commands.call(toggleBlockquoteCommand.key)
      else if (name === 'undo') commands.call(undoCommand.key)
      else if (name === 'redo') commands.call(redoCommand.key)
      else if (name === 'hr') commands.call(insertHrCommand.key)
      else if (name === 'table') commands.call(insertTableCommand.key, { row: 3, col: 2 })
      else if (name === 'paragraph') commands.call(setBlockTypeCommand.key, { nodeType: ctx.get(editorViewCtx).state.schema.nodes.paragraph })
      else commands.call(setBlockTypeCommand.key, { nodeType: headingSchema.type(ctx), attrs: { level: Number(name.slice(1)) } })
    })
    focusEditor()
  }

  const openLinkPanel = () => editorRef.current?.action((ctx) => {
    const view = ctx.get(editorViewCtx)
    const state = view.state
    const selected = selectionRef.current?.$from.doc === state.doc ? selectionRef.current : state.selection
    const found = findLink(state, linkSchema.type(ctx))
    const active = found && (selected.empty ? selected.from >= found.from && selected.from <= found.to : selected.from <= found.to && selected.to >= found.from) ? found : null
    const from = active?.from ?? selected.from
    const to = active?.to ?? selected.to
    const text = state.doc.textBetween(from, to, ' ')
    if (active) {
      const selection = TextSelection.create(state.doc, active.from, active.to)
      selectionRef.current = selection
      view.dispatch(state.tr.setSelection(selection))
      linkRef.current = { href: active.href, from: active.from, to: active.to }
      setLinkInfo(linkRef.current)
      setPanel('link-actions'); setLinkText(text); setLinkUrl(active.href)
    } else {
      selectionRef.current = selected; linkRef.current = null
      setLinkInfo(null)
      setPanel('link-edit'); setLinkText(text); setLinkUrl('')
    }
    setLinkError('')
  })

  const closePanel = () => { setPanel(null); setLinkError('') }

  const onRootClick = useCallback((event: MouseEvent) => {
    const target = event.target
    if (!(target instanceof Element) || target.closest('.archiveCardNode')) return
    const anchor = target.closest('a[href]')
    if (!anchor || !rootRef.current?.contains(anchor)) return
    event.preventDefault()
    editorRef.current?.action((ctx) => {
      const view = ctx.get(editorViewCtx)
      try {
        const from = view.posAtDOM(anchor, 0)
        const to = view.posAtDOM(anchor, anchor.childNodes.length)
        if (to > from) {
          const selection = TextSelection.create(view.state.doc, from, to)
          view.dispatch(view.state.tr.setSelection(selection)); selectionRef.current = selection
          linkRef.current = { href: anchor.getAttribute('href') ?? '', from, to }
        }
      } catch { /* The DOM position may be outside the current text selection. */ }
      const link = linkRef.current
      if (!link) return
      setLinkInfo(link)
      setLinkText(view.state.doc.textBetween(link.from, link.to, ' ')); setLinkUrl(link.href); setLinkError(''); setPanel('link-actions')
    })
  }, [])

  const onRootPaste = useCallback((event: ClipboardEvent) => {
    const text = event.clipboardData?.getData('text/plain')?.trim()
    if (!text || text.includes('\n')) return
    const source = parseContentUrl(text)
    if (!source) return
    event.preventDefault()
    editorRef.current?.action((ctx) => { selectionRef.current = ctx.get(editorViewCtx).state.selection })
    setPending({ source, title: source.fallbackTitle, author: '', thumbnailUrl: source.thumbnailUrl, loading: true })
    setPanel('pasted-url')
  }, [])

  const onCardMenu = useCallback((event: Event) => {
    const position = (event as CustomEvent<{ position: number }>).detail.position
    setCardPosition(position)
    const details = editorRef.current?.action((ctx) => {
      const node = ctx.get(editorViewCtx).state.doc.nodeAt(position)
      return node?.type === archiveCardSchema.node.type(ctx) ? node.attrs as CardDetails : null
    })
    setCardDetails(details ?? null)
    setPanel('archive-card')
  }, [])

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    root.addEventListener('click', onRootClick); root.addEventListener('paste', onRootPaste, true); root.addEventListener(archiveCardMenuEvent, onCardMenu)
    return () => { root.removeEventListener('click', onRootClick); root.removeEventListener('paste', onRootPaste, true); root.removeEventListener(archiveCardMenuEvent, onCardMenu) }
  }, [onRootClick, onRootPaste, onCardMenu])

  const saveLink = () => {
    const href = safeLink(linkUrl)
    if (!href) { setLinkError('Nhập một liên kết web hợp lệ.'); return }
    editorRef.current?.action((ctx) => {
      const view = ctx.get(editorViewCtx)
      const state = view.state
      let selection = selectionRef.current?.$from.doc === state.doc ? selectionRef.current : state.selection
      const oldLink = findLink(state, linkSchema.type(ctx))
      if (oldLink && (selection.empty || selection.from <= oldLink.to && selection.to >= oldLink.from)) selection = TextSelection.create(state.doc, oldLink.from, oldLink.to)
      const display = linkText.trim() || (!selection.empty ? state.doc.textBetween(selection.from, selection.to, ' ') : href)
      const from = selection.from
      const to = selection.to
      let tr = state.tr.insertText(display, from, to)
      const mark = linkSchema.type(ctx).create({ href })
      tr = tr.removeMark(from, from + display.length, linkSchema.type(ctx)).addMark(from, from + display.length, mark)
      const nextSelection = TextSelection.create(tr.doc, from + display.length)
      view.dispatch(tr.setSelection(nextSelection)); selectionRef.current = nextSelection
      linkRef.current = { href, from, to: from + display.length }
      setLinkInfo(linkRef.current)
    })
    setSelectionPosition(null); closePanel(); focusEditor()
  }

  const removeLink = () => {
    editorRef.current?.action((ctx) => {
      const view = ctx.get(editorViewCtx)
      const saved = selectionRef.current
      if (saved && saved.$from.doc === view.state.doc && saved.$to.doc === view.state.doc) view.dispatch(view.state.tr.setSelection(saved))
      ctx.get(commandsCtx).call(removeLinkCommand.key)
      const position = Math.min(view.state.selection.to, view.state.doc.content.size - 1)
      const cursor = TextSelection.create(view.state.doc, Math.max(1, position))
      view.dispatch(view.state.tr.setSelection(cursor)); selectionRef.current = cursor
    })
    linkRef.current = null; setLinkInfo(null); setSelectionPosition(null); closePanel(); focusEditor()
  }

  const insertImage = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const src = httpUrl(imageUrl)
    if (!src) { setImageError('Nhập địa chỉ ảnh bắt đầu bằng https:// hoặc http://.'); return }
    restoreSelection()
    editorRef.current?.action((ctx) => ctx.get(commandsCtx).call(insertImageCommand.key, { src, alt: imageAlt.trim(), title: imageAlt.trim() }))
    setImageOpen(false); setImageUrl(''); setImageAlt(''); setImageError(''); focusEditor()
  }

  const insertInline = (source: ParsedContentUrl, title: string) => editorRef.current?.action((ctx) => {
    const view = ctx.get(editorViewCtx); const state = view.state
    const saved = selectionRef.current?.$from.doc === state.doc ? selectionRef.current : state.selection
    const from = saved.from; const to = saved.to
    const display = title.trim() || source.url
    const mark = linkSchema.type(ctx).create({ href: source.url })
    let tr = state.tr.insertText(display, from, to)
    tr = tr.addMark(from, from + display.length, mark)
    const next = TextSelection.create(tr.doc, from + display.length)
    view.dispatch(tr.setSelection(next)); selectionRef.current = next
  })

  const insertCard = (source: ParsedContentUrl, mode: ArchiveCardMode, metadata?: PendingSource) => editorRef.current?.action((ctx) => {
    const view = ctx.get(editorViewCtx); const state = view.state
    const selection = selectionRef.current?.$from.doc === state.doc ? selectionRef.current : state.selection
    const card = archiveCardSchema.node.type(ctx).create({
      mode: mode === 'embed' && source.type !== 'website' ? 'embed' : 'bookmark', url: source.url,
      title: metadata?.title || source.fallbackTitle, author: metadata?.author || '', thumbnail: metadata?.thumbnailUrl || source.thumbnailUrl || '',
    })
    const parent = selection.$from.parent
    let tr = state.tr
    let position = selection.from
    if (parent.type.name === 'paragraph' && (parent.textContent.trim() === source.url || parent.textContent.trim() === source.canonicalUrl)) {
      position = selection.$from.before(); tr = tr.replaceWith(position, selection.$from.after(), card)
    } else if (parent.type.name === 'paragraph' && !selection.empty && selection.from === selection.$from.start() && selection.to === selection.$from.end()) {
      position = selection.$from.before(); tr = tr.replaceWith(position, selection.$from.after(), card)
    } else {
      const resolved = state.doc.resolve(selection.from)
      position = resolved.depth ? resolved.after(resolved.depth) : selection.from
      tr = tr.insert(position, card)
    }
    view.dispatch(tr.scrollIntoView()); selectionRef.current = view.state.selection
  })

  const applyPending = (mode: 'inline' | ArchiveCardMode) => {
    if (!pending) return
    if (mode === 'inline') insertInline(pending.source, pending.title)
    else insertCard(pending.source, mode, pending)
    setPending(null); closePanel(); focusEditor()
  }

  const card = cardDetails
  const cardSource = typeof card?.url === 'string' ? parseContentUrl(card.url) : null
  const setCardMode = (mode: ArchiveCardMode) => {
    if (cardPosition === null || !cardSource) return
    editorRef.current?.action((ctx) => {
      const view = ctx.get(editorViewCtx); const node = view.state.doc.nodeAt(cardPosition)
      if (node?.type === archiveCardSchema.node.type(ctx)) {
        view.dispatch(view.state.tr.setNodeMarkup(cardPosition, undefined, { ...node.attrs, mode }).scrollIntoView())
        setCardDetails({ ...node.attrs, mode } as unknown as CardDetails)
      }
    })
    closePanel(); focusEditor()
  }
  const removeCard = (asLink: boolean) => {
    if (cardPosition === null || !cardSource) return
    editorRef.current?.action((ctx) => {
      const view = ctx.get(editorViewCtx); const node = view.state.doc.nodeAt(cardPosition)
      if (!node) return
      const replacement = asLink ? view.state.schema.nodes.paragraph.create(null, view.state.schema.text(String(card?.title || cardSource.fallbackTitle), [linkSchema.type(ctx).create({ href: cardSource.url })])) : null
      const tr = replacement ? view.state.tr.replaceWith(cardPosition, cardPosition + node.nodeSize, replacement) : view.state.tr.delete(cardPosition, cardPosition + node.nodeSize)
      view.dispatch(tr.scrollIntoView())
    })
    closePanel(); focusEditor()
  }

  const copyLink = async (url: string) => {
    try { await navigator.clipboard.writeText(url); notify('Đã sao chép liên kết.', 'success') }
    catch { notify('Chưa sao chép được liên kết.', 'error') }
  }

  const panelContent = panel === 'pasted-url' && pending
    ? <Stack gap="sm" className={styles.panelContent}>
        <Text fw={600}>Chọn cách hiển thị</Text>
        <div className={styles.pastePreview}><span>{providerName(pending.source)}</span><strong>{pending.loading ? <Skeleton height={16} width="75%" /> : pending.title}</strong>{pending.author && <small>{pending.author}</small>}</div>
        <Button variant="subtle" color="forest" leftSection={<IconLink size={18} />} onClick={() => applyPending('inline')}>Liên kết trong dòng</Button>
        <Button variant="subtle" color="forest" leftSection={<IconBookmark size={18} />} onClick={() => applyPending('bookmark')}>Thẻ xem trước</Button>
        {pending.source.type !== 'website' && <Button variant="subtle" color="forest" leftSection={<IconPlayerPlay size={18} />} onClick={() => applyPending('embed')}>Video nhúng</Button>}
        <Text size="sm" c="dimmed">Liên kết gốc luôn được giữ trong ghi chú.</Text>
      </Stack>
    : panel === 'link-edit'
      ? <form onSubmit={(event) => { event.preventDefault(); saveLink() }}><Stack gap="sm" className={styles.panelContent}>
          <Text fw={600}>{linkInfo ? 'Chỉnh sửa liên kết' : 'Thêm liên kết'}</Text>
          <TextInput label="Văn bản hiển thị" value={linkText} onChange={(event) => setLinkText(event.currentTarget.value)} autoComplete="off" />
          <TextInput label="Địa chỉ liên kết" value={linkUrl} onChange={(event) => setLinkUrl(event.currentTarget.value)} inputMode="url" autoComplete="url" error={linkError || undefined} />
          <Group justify="flex-end" gap="xs"><Button type="button" variant="subtle" color="forest" onClick={closePanel}>Hủy</Button><Button type="submit">Áp dụng</Button></Group>
        </Stack></form>
      : panel === 'link-actions' && linkInfo
        ? <Stack gap="xs" className={styles.panelContent}>
            <Text fw={600}>Liên kết</Text><Text size="sm" c="dimmed" className={styles.urlText}>{linkInfo.href}</Text>
            <Group gap="xs" wrap="wrap">
              <Button component="a" href={linkInfo.href} target="_blank" rel="noreferrer noopener" size="compact-sm" variant="light" rightSection={<IconExternalLink size={15} />}>Mở liên kết</Button>
              <Button size="compact-sm" variant="subtle" onClick={() => { setLinkUrl(linkInfo.href); setPanel('link-edit') }}>Chỉnh sửa</Button>
              <Button size="compact-sm" variant="subtle" onClick={() => void copyLink(linkInfo.href)}>Sao chép</Button>
              <Button size="compact-sm" variant="subtle" color="red" leftSection={<IconUnlink size={15} />} onClick={removeLink}>Gỡ liên kết</Button>
            </Group>
            {parseContentUrl(linkInfo.href) && <Button size="compact-sm" variant="light" color="forest" leftSection={<IconBookmark size={15} />} onClick={() => {
              const source = parseContentUrl(linkInfo.href)
              if (!source) return
              setPending({ source, title: linkText || source.fallbackTitle, author: '', thumbnailUrl: source.thumbnailUrl, loading: true })
              setPanel('pasted-url')
            }}>Thành thẻ xem trước</Button>}
          </Stack>
        : panel === 'archive-card' && card && cardSource
          ? <Stack gap="xs" className={styles.panelContent}>
              <Text fw={600}>{String(card.title || providerName(cardSource))}</Text>
              {cardSource.type !== 'website' && <Button size="compact-sm" variant="subtle" onClick={() => setCardMode(card.mode === 'embed' ? 'bookmark' : 'embed')}>{card.mode === 'embed' ? 'Chuyển thành thẻ xem trước' : 'Chuyển thành video nhúng'}</Button>}
              <Button component="a" href={cardSource.url} target="_blank" rel="noreferrer noopener" size="compact-sm" variant="subtle">Mở liên kết gốc</Button>
              <Button size="compact-sm" variant="subtle" onClick={() => void copyLink(cardSource.url)}>Sao chép liên kết</Button>
              <Button size="compact-sm" variant="subtle" onClick={() => removeCard(true)}>Chuyển thành liên kết trong dòng</Button>
              <Button size="compact-sm" variant="subtle" color="red" onClick={() => removeCard(false)}>Xóa khỏi ghi chú</Button>
            </Stack>
          : null

  const linkButton = <Tooltip label="Liên kết"><ActionIcon ref={linkButtonRef} variant={panel?.startsWith('link') || panel === 'archive-card' || panel === 'pasted-url' ? 'light' : 'subtle'} color="forest" aria-label="Thêm hoặc sửa liên kết" aria-pressed={Boolean(panel?.startsWith('link'))} onMouseDown={(event) => event.preventDefault()} onClick={() => panel ? closePanel() : openLinkPanel()}><IconLink size={19} /></ActionIcon></Tooltip>
  const imageForm = <form onSubmit={insertImage}><Stack gap="sm"><TextInput label="Địa chỉ ảnh" placeholder="https://…" value={imageUrl} onChange={(event) => setImageUrl(event.currentTarget.value)} inputMode="url" autoComplete="url" error={imageError || undefined} /><TextInput label="Mô tả ảnh" placeholder="Không bắt buộc" value={imageAlt} onChange={(event) => setImageAlt(event.currentTarget.value)} /><Group justify="flex-end"><Button type="button" variant="subtle" color="forest" onClick={() => setImageOpen(false)}>Hủy</Button><Button type="submit">Thêm ảnh</Button></Group></Stack></form>

  return <div className={styles.editorShell}>
    <Group className={styles.toolbar} gap={2} wrap="nowrap" role="toolbar" aria-label="Định dạng ghi chú">
      <Menu position="bottom-start" shadow="menu" withinPortal><Menu.Target><ActionIcon variant={format.headingLevel ? 'light' : 'subtle'} color="forest" aria-label="Kiểu đoạn văn" onMouseDown={(event) => event.preventDefault()}><IconHeading size={19} /><span className={styles.headingLevel}>{format.headingLevel ? `H${format.headingLevel}` : '¶'}</span></ActionIcon></Menu.Target><Menu.Dropdown>
        <Menu.Item leftSection={<IconTextSize size={17} />} onMouseDown={(event) => event.preventDefault()} onClick={() => command('paragraph')}>Đoạn văn</Menu.Item>
        <Menu.Item onMouseDown={(event) => event.preventDefault()} onClick={() => command('h1')}>Tiêu đề 1</Menu.Item><Menu.Item onMouseDown={(event) => event.preventDefault()} onClick={() => command('h2')}>Tiêu đề 2</Menu.Item><Menu.Item onMouseDown={(event) => event.preventDefault()} onClick={() => command('h3')}>Tiêu đề 3</Menu.Item>
      </Menu.Dropdown></Menu>
      <Tooltip label="Chữ đậm"><ActionIcon variant={format.strong ? 'light' : 'subtle'} color="forest" aria-label="Chữ đậm" aria-pressed={format.strong} onMouseDown={(event) => event.preventDefault()} onClick={() => command('bold')}><IconBold size={19} /></ActionIcon></Tooltip>
      <Tooltip label="Chữ nghiêng"><ActionIcon variant={format.emphasis ? 'light' : 'subtle'} color="forest" aria-label="Chữ nghiêng" aria-pressed={format.emphasis} onMouseDown={(event) => event.preventDefault()} onClick={() => command('italic')}><IconItalic size={19} /></ActionIcon></Tooltip>
      <Tooltip label="Gạch ngang"><ActionIcon variant={format.strikethrough ? 'light' : 'subtle'} color="forest" aria-label="Gạch ngang" aria-pressed={format.strikethrough} onMouseDown={(event) => event.preventDefault()} onClick={() => command('strike')}><IconStrikethrough size={19} /></ActionIcon></Tooltip>
      <Tooltip label="Danh sách"><ActionIcon variant={format.list === 'bullet' ? 'light' : 'subtle'} color="forest" aria-label="Danh sách" aria-pressed={format.list === 'bullet'} onMouseDown={(event) => event.preventDefault()} onClick={() => command('bullet')}><IconList size={19} /></ActionIcon></Tooltip>
      <Tooltip label="Việc cần làm"><ActionIcon variant={format.list === 'task' ? 'light' : 'subtle'} color="forest" aria-label="Danh sách việc cần làm" aria-pressed={format.list === 'task'} onMouseDown={(event) => event.preventDefault()} onClick={() => command('task')}><IconChecklist size={19} /></ActionIcon></Tooltip>
      {isMobile ? linkButton : <Popover opened={panel !== null} onChange={(opened) => { if (!opened) closePanel() }} position="bottom-start" offset={8} withinPortal shadow="menu" trapFocus={false} returnFocus={false}><Popover.Target>{linkButton}</Popover.Target><Popover.Dropdown className={styles.popover}>{panelContent}</Popover.Dropdown></Popover>}
      <span className={styles.toolbarDivider} aria-hidden="true" />
      <Menu position="bottom-end" shadow="menu" withinPortal><Menu.Target><ActionIcon variant="subtle" color="forest" aria-label="Thêm định dạng" onMouseDown={(event) => event.preventDefault()}><IconDots size={20} /></ActionIcon></Menu.Target><Menu.Dropdown>
        <Menu.Item leftSection={<IconListNumbers size={17} />} onMouseDown={(event) => event.preventDefault()} onClick={() => command('ordered')}>Danh sách có số</Menu.Item>
        <Menu.Item leftSection={<IconBlockquote size={17} />} onMouseDown={(event) => event.preventDefault()} onClick={() => command('quote')}>Trích dẫn</Menu.Item>
        <Menu.Item leftSection={<IconPhoto size={17} />} onMouseDown={(event) => event.preventDefault()} onClick={() => { setImageUrl(''); setImageAlt(''); setImageOpen(true) }}>Thêm ảnh</Menu.Item>
        <Menu.Item leftSection={<IconSeparatorHorizontal size={17} />} onMouseDown={(event) => event.preventDefault()} onClick={() => command('hr')}>Đường kẻ ngang</Menu.Item>
        <Menu.Item leftSection={<IconTable size={17} />} onMouseDown={(event) => event.preventDefault()} onClick={() => command('table')}>Bảng 2 cột</Menu.Item>
        <Menu.Divider /><Menu.Item leftSection={<IconArrowBackUp size={17} />} disabled={!undo} onMouseDown={(event) => event.preventDefault()} onClick={() => command('undo')}>Hoàn tác</Menu.Item><Menu.Item leftSection={<IconArrowForwardUp size={17} />} disabled={!redo} onMouseDown={(event) => event.preventDefault()} onClick={() => command('redo')}>Làm lại</Menu.Item>
      </Menu.Dropdown></Menu>
    </Group>
    <div className={styles.editorRoot} ref={rootRef} aria-label="Nội dung ghi chú" />
    {selectionPosition && panel === null && <Paper className={styles.selectionToolbar} style={{ left: selectionPosition.left, top: selectionPosition.top }} role="toolbar" aria-label="Định dạng vùng chọn" onMouseDown={(event) => event.preventDefault()}>
      <Tooltip label="Chữ đậm"><ActionIcon size="md" variant={format.strong ? 'light' : 'subtle'} color="forest" aria-label="Chữ đậm" aria-pressed={format.strong} onClick={() => command('bold')}><IconBold size={17} /></ActionIcon></Tooltip>
      <Tooltip label="Chữ nghiêng"><ActionIcon size="md" variant={format.emphasis ? 'light' : 'subtle'} color="forest" aria-label="Chữ nghiêng" aria-pressed={format.emphasis} onClick={() => command('italic')}><IconItalic size={17} /></ActionIcon></Tooltip>
      <Tooltip label="Gạch ngang"><ActionIcon size="md" variant={format.strikethrough ? 'light' : 'subtle'} color="forest" aria-label="Gạch ngang" aria-pressed={format.strikethrough} onClick={() => command('strike')}><IconStrikethrough size={17} /></ActionIcon></Tooltip>
      <Tooltip label="Liên kết"><ActionIcon size="md" variant="subtle" color="forest" aria-label="Thêm liên kết vào vùng chọn" onClick={openLinkPanel}><IconLink size={17} /></ActionIcon></Tooltip>
    </Paper>}
    {isMobile && <Drawer opened={panel !== null} onClose={closePanel} position="bottom" size="auto" title={panel === 'pasted-url' ? 'Lưu liên kết trong ghi chú' : panel === 'archive-card' ? 'Tùy chọn nội dung' : panel === 'link-actions' ? 'Liên kết' : 'Chỉnh sửa liên kết'} classNames={{ content: styles.sheet, body: styles.sheetBody }}>{panelContent}</Drawer>}
    {imageOpen && (isMobile ? <Drawer opened onClose={() => setImageOpen(false)} position="bottom" size="auto" title="Thêm ảnh" classNames={{ content: styles.sheet, body: styles.sheetBody }}>{imageForm}</Drawer> : <Modal opened onClose={() => setImageOpen(false)} title="Thêm ảnh" size="sm">{imageForm}</Modal>)}
  </div>
})
