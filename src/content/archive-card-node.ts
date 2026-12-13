import { $nodeSchema, $view } from '@milkdown/kit/utils'
import type { NodeViewConstructor } from '@milkdown/kit/prose/view'
import type { Node } from '@milkdown/kit/prose/model'
import type { EditorView } from '@milkdown/kit/prose/view'
import { parseContentUrl, contentTypeLabel } from './url'

export type ArchiveCardMode = 'bookmark' | 'embed'

export const archiveCardMenuEvent = 'kho-cua-me:archive-card-menu'

function safeRemoteUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null
  } catch {
    return null
  }
}

export const archiveCardSchema = $nodeSchema('archive_card', () => ({
  group: 'block',
  atom: true,
  selectable: true,
  draggable: true,
  attrs: {
    mode: { default: 'bookmark', validate: 'string' },
    url: { default: '', validate: 'string' },
    title: { default: '', validate: 'string' },
    author: { default: '', validate: 'string' },
    thumbnail: { default: '', validate: 'string' },
  },
  parseDOM: [{ tag: 'div[data-kho-archive-card]' }],
  toDOM: (node) => ['div', { 'data-kho-archive-card': 'true', 'data-url': node.attrs.url }],
  parseMarkdown: {
    match: ({ type, name }) => type === 'leafDirective' && name === 'archive-card',
    runner: (state, node, type) => {
      const attributes = 'attributes' in node && typeof node.attributes === 'object' && node.attributes ? node.attributes as Record<string, unknown> : {}
      const source = parseContentUrl(String(attributes.url ?? ''))
      if (!source) {
        state.addText(String(attributes.url ?? 'Liên kết không hỗ trợ'))
        return
      }
      state.addNode(type, {
        mode: attributes.mode === 'embed' && source.type !== 'website' ? 'embed' : 'bookmark',
        url: source.url,
        title: typeof attributes.title === 'string' ? attributes.title : source.fallbackTitle,
        author: typeof attributes.author === 'string' ? attributes.author : '',
        thumbnail: safeRemoteUrl(attributes.thumbnail) ?? source.thumbnailUrl ?? '',
      })
    },
  },
  toMarkdown: {
    match: (node) => node.type.name === 'archive_card',
    runner: (state, node) => {
      const source = parseContentUrl(String(node.attrs.url ?? ''))
      if (!source) {
        state.addNode('leafDirective', [], undefined, {
          name: 'archive-card',
          attributes: { mode: node.attrs.mode, url: node.attrs.url, title: node.attrs.title, author: node.attrs.author, thumbnail: node.attrs.thumbnail },
        })
        return
      }
      state.addNode('leafDirective', [], undefined, {
        name: 'archive-card',
        attributes: {
          mode: node.attrs.mode === 'embed' && source.type !== 'website' ? 'embed' : 'bookmark',
          url: source.url,
          title: String(node.attrs.title || source.fallbackTitle),
          author: String(node.attrs.author || ''),
          thumbnail: safeRemoteUrl(node.attrs.thumbnail) ?? source.thumbnailUrl ?? '',
        },
      })
    },
  },
}))

function makeArchiveCardView(node: Node, _view: EditorView, getPos: () => number | undefined) {
  let currentNode = node
  const dom = document.createElement('section')
  dom.className = 'archiveCardNode'
  dom.contentEditable = 'false'

  const openMenu = (event: Event) => {
    const position = getPos()
    if (position === undefined) return
    event.preventDefault()
    event.stopPropagation()
    dom.dispatchEvent(new CustomEvent(archiveCardMenuEvent, { bubbles: true, detail: { position } }))
  }

  const render = () => {
    dom.replaceChildren()
    const source = parseContentUrl(String(currentNode.attrs.url ?? ''))
    if (!source) {
      const fallback = document.createElement('p')
      fallback.textContent = String(currentNode.attrs.title || currentNode.attrs.url || 'Liên kết không hỗ trợ')
      dom.append(fallback)
      return
    }

    const title = String(currentNode.attrs.title || source.fallbackTitle)
    const mode: ArchiveCardMode = currentNode.attrs.mode === 'embed' && source.type !== 'website' ? 'embed' : 'bookmark'
    const imageUrl = safeRemoteUrl(currentNode.attrs.thumbnail) ?? source.thumbnailUrl
    const preview = document.createElement('div')
    preview.className = 'archiveCardNodePreview'
    if (imageUrl) {
      const image = document.createElement('img')
      image.src = imageUrl
      image.alt = ''
      image.loading = 'lazy'
      image.referrerPolicy = 'no-referrer'
      preview.append(image)
    } else {
      preview.classList.add('archiveCardNodePreviewFallback')
      preview.textContent = source.type === 'drive' ? 'Drive' : source.type === 'youtube' ? 'YouTube' : new URL(source.url).hostname
    }

    const body = document.createElement('div')
    body.className = 'archiveCardNodeBody'
    const provider = document.createElement('span')
    provider.className = 'archiveCardNodeProvider'
    provider.textContent = contentTypeLabel(source.type)
    const heading = document.createElement('strong')
    heading.textContent = title
    const author = document.createElement('span')
    author.className = 'archiveCardNodeAuthor'
    author.textContent = String(currentNode.attrs.author ?? '')
    body.append(provider, heading)
    if (author.textContent) body.append(author)

    const controls = document.createElement('div')
    controls.className = 'archiveCardNodeControls'
    const originalLink = document.createElement('a')
    originalLink.href = source.url
    originalLink.target = '_blank'
    originalLink.rel = 'noreferrer noopener'
    originalLink.textContent = 'Mở liên kết'
    controls.append(originalLink)
    if (source.type !== 'website') {
      const play = document.createElement('button')
      play.type = 'button'
      play.textContent = mode === 'embed' ? 'Phát trong ghi chú' : 'Phát video'
      play.setAttribute('aria-label', `Phát ${title} trong ghi chú`)
      play.addEventListener('mousedown', (event) => event.preventDefault())
      play.addEventListener('click', (event) => {
        event.preventDefault()
        event.stopPropagation()
        if (mode === 'embed') {
          const frame = document.createElement('iframe')
          frame.src = source.embedUrl ?? ''
          frame.title = title
          frame.loading = 'lazy'
          frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share'
          frame.allowFullscreen = true
          frame.referrerPolicy = 'strict-origin-when-cross-origin'
          preview.replaceChildren(frame)
          preview.classList.add('archiveCardNodePlayer')
        } else {
          window.open(source.url, '_blank', 'noopener,noreferrer')
        }
      })
      controls.append(play)
    }
    const options = document.createElement('button')
    options.type = 'button'
    options.textContent = 'Tùy chọn'
    options.setAttribute('aria-label', `Tùy chọn ${title}`)
    options.addEventListener('mousedown', (event) => event.preventDefault())
    options.addEventListener('click', openMenu)
    controls.append(options)
    dom.append(preview, body, controls)
  }

  render()
  return {
    dom,
    update(nextNode: Node) {
      if (nextNode.type !== currentNode.type) return false
      currentNode = nextNode
      render()
      return true
    },
    stopEvent(event: Event) {
      return event.target instanceof HTMLElement && Boolean(event.target.closest('button, a, iframe'))
    },
    ignoreMutation() { return true },
    selectNode() { dom.classList.add('archiveCardNodeSelected') },
    deselectNode() { dom.classList.remove('archiveCardNodeSelected') },
    destroy() { dom.replaceChildren() },
  }
}

export const archiveCardView = $view(archiveCardSchema.node, () => makeArchiveCardView as NodeViewConstructor)
