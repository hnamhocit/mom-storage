import type { ParsedContentUrl } from './url'

export interface ContentMetadata {
  title?: string
  description?: string
  thumbnailUrl?: string
  author?: string
  canonicalUrl?: string
}

async function fetchWithTimeout(url: string, staleSignal?: AbortSignal, timeoutMs = 5000): Promise<Response> {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs)
  const cancel = () => controller.abort(staleSignal?.reason)
  staleSignal?.addEventListener('abort', cancel, { once: true })
  if (staleSignal?.aborted) cancel()
  try {
    return await fetch(url, { signal: controller.signal, credentials: 'omit', mode: 'cors' })
  } finally {
    window.clearTimeout(timeout)
    staleSignal?.removeEventListener('abort', cancel)
  }
}

function safeRemoteUrl(value: string | null): string | undefined {
  if (!value) return undefined
  try {
    const url = new URL(value, window.location.origin)
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : undefined
  } catch {
    return undefined
  }
}

export async function fetchContentMetadata(source: ParsedContentUrl, signal?: AbortSignal): Promise<ContentMetadata> {
  if (source.type === 'drive') return {}
  try {
    if (source.type === 'youtube') {
      const response = await fetchWithTimeout(`https://www.youtube.com/oembed?url=${encodeURIComponent(source.url)}&format=json`, signal)
      if (!response.ok) return {}
      const data: unknown = await response.json()
      if (typeof data !== 'object' || data === null) return {}
      const record = data as Record<string, unknown>
      return {
        title: typeof record.title === 'string' ? record.title : undefined,
        author: typeof record.author_name === 'string' ? record.author_name : undefined,
        thumbnailUrl: safeRemoteUrl(typeof record.thumbnail_url === 'string' ? record.thumbnail_url : null) ?? source.thumbnailUrl ?? undefined,
        canonicalUrl: source.canonicalUrl,
      }
    }

    const response = await fetchWithTimeout(source.url, signal)
    if (!response.ok) return {}
    const html = await response.text()
    const document = new DOMParser().parseFromString(html, 'text/html')
    const meta = (property: string) => document.querySelector(`meta[property="${property}"], meta[name="${property}"]`)?.getAttribute('content')?.trim()
    const canonical = safeRemoteUrl(document.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? null)
    return {
      title: meta('og:title') || meta('twitter:title') || document.title.trim() || undefined,
      description: meta('og:description') || meta('description') || undefined,
      thumbnailUrl: safeRemoteUrl(meta('og:image') || meta('twitter:image') || null),
      author: meta('author') || meta('article:author') || meta('twitter:creator') || meta('og:site_name') || undefined,
      canonicalUrl: canonical,
    }
  } catch {
    // Many sites do not allow browser-side metadata requests. The saved link
    // remains valid and can always be given a title by hand.
    return {}
  }
}

