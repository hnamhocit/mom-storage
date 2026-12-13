import { useState } from 'react'
import type { ComponentPropsWithoutRef } from 'react'
import ReactMarkdown from 'react-markdown'
import type { Components } from 'react-markdown'
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize'
import remarkGfm from 'remark-gfm'
import remarkDirective from 'remark-directive'
import { parseContentUrl, contentTypeLabel } from '../../content/url'
import styles from './MarkdownContent.module.css'

interface ArchiveDirectiveNode {
  type: string
  name?: string
  attributes?: Record<string, string>
  data?: Record<string, unknown>
  children?: ArchiveDirectiveNode[]
}

function remarkArchiveCards() {
  return (tree: ArchiveDirectiveNode) => {
    const visit = (node: ArchiveDirectiveNode) => {
      if (node.type === 'leafDirective' && node.name === 'archive-card') {
        const attributes = node.attributes ?? {}
        node.data = {
          ...node.data,
          hName: 'archive-card',
          hProperties: {
            'data-url': attributes.url ?? '',
            'data-mode': attributes.mode === 'embed' ? 'embed' : 'bookmark',
            'data-title': attributes.title ?? '',
            'data-author': attributes.author ?? '',
            'data-thumbnail': attributes.thumbnail ?? '',
          },
        }
      }
      node.children?.forEach(visit)
    }
    visit(tree)
  }
}

const archiveSanitizeSchema = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames ?? []), 'archive-card'],
  attributes: {
    ...defaultSchema.attributes,
    'archive-card': ['data-url', 'data-mode', 'data-title', 'data-author', 'data-thumbnail'],
  },
}

type ArchiveCardProps = ComponentPropsWithoutRef<'div'> & {
  'data-url'?: string
  'data-mode'?: string
  'data-title'?: string
  'data-author'?: string
  'data-thumbnail'?: string
}

function ArchiveCard({ 'data-url': url = '', 'data-mode': mode = 'bookmark', 'data-title': titleOverride, 'data-author': author, 'data-thumbnail': thumbnail, ...props }: ArchiveCardProps) {
  const [playing, setPlaying] = useState(false)
  const source = parseContentUrl(url)
  if (!source) return <p className={styles.unsupportedCard}>{titleOverride || url || 'Liên kết không hỗ trợ'}</p>
  const title = titleOverride || source.fallbackTitle
  const thumbnailUrl = thumbnail && /^https?:\/\//i.test(thumbnail) ? thumbnail : source.thumbnailUrl
  const canEmbed = mode === 'embed' && source.type !== 'website' && Boolean(source.embedUrl)

  return <div className={styles.archiveCard} {...props}>
    {playing && canEmbed
      ? <div className={styles.archivePlayer}><iframe src={source.embedUrl ?? ''} title={title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen loading="lazy" referrerPolicy="strict-origin-when-cross-origin" /></div>
      : <div className={styles.archiveThumb}>{thumbnailUrl ? <img src={thumbnailUrl} alt="" loading="lazy" referrerPolicy="no-referrer" /> : <span>{contentTypeLabel(source.type)}</span>}</div>}
    <div className={styles.archiveCopy}>
      <span>{contentTypeLabel(source.type)}{author ? ` · ${author}` : ''}</span>
      <strong>{title}</strong>
      <a href={source.url} target="_blank" rel="noreferrer noopener">Mở liên kết gốc</a>
      {canEmbed && !playing && <button type="button" onClick={() => setPlaying(true)}>Phát trong ghi chú</button>}
    </div>
  </div>
}

function LazyImage({ src, alt = '', ...props }: ComponentPropsWithoutRef<'img'>) {
  if (!src) return null
  let safeSrc: string
  try {
    const url = new URL(src)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    safeSrc = url.href
  } catch {
    return null
  }
  return <img src={safeSrc} alt={alt} loading="lazy" decoding="async" {...props} />
}

export function MarkdownContent({ markdown }: { markdown: string }) {
  return (
    <div className={styles.markdownContent}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkDirective, remarkArchiveCards]}
        rehypePlugins={[[rehypeSanitize, archiveSanitizeSchema]]}
        components={{ 'archive-card': ArchiveCard as Components['div'], img: LazyImage } as Components}
      >
        {markdown}
      </ReactMarkdown>
    </div>
  )
}
