import type { ContentType } from '../db/types'

export interface ParsedContentUrl {
  type: Exclude<ContentType, 'note'>
  url: string
  normalizedUrl: string
  providerId: string | null
  thumbnailUrl: string | null
  canonicalUrl: string
  embedUrl: string | null
  fallbackTitle: string
}

function asHttpUrl(value: string): URL | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  try {
    const candidate = /^[a-z][a-z\d+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
    const url = new URL(candidate)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url
  } catch {
    return null
  }
}

function getYouTubeId(url: URL): string | null {
  const host = url.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '')
  let id: string | null = null

  if (host === 'youtu.be') {
    id = url.pathname.split('/').filter(Boolean)[0] ?? null
  } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const segments = url.pathname.split('/').filter(Boolean)
    if (url.pathname === '/watch') id = url.searchParams.get('v')
    if (['shorts', 'live', 'embed', 'v'].includes(segments[0] ?? '')) id = segments[1] ?? null
  }

  return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null
}

function getDriveId(url: URL): string | null {
  const host = url.hostname.toLowerCase()
  if (host !== 'drive.google.com' && host !== 'docs.google.com') return null

  const segments = url.pathname.split('/').filter(Boolean)
  const fileSegment = segments.findIndex((segment) => segment === 'd')
  const id = fileSegment >= 0 ? segments[fileSegment + 1] : url.searchParams.get('id')
  return id && /^[A-Za-z0-9_-]{10,}$/.test(id) ? id : null
}

export function normalizeWebUrl(url: URL): string {
  const normalized = new URL(url.href)
  normalized.hash = ''
  normalized.hostname = normalized.hostname.toLowerCase().replace(/^www\./, '')
  for (const key of [...normalized.searchParams.keys()]) {
    if (/^(utm_.+|fbclid|gclid|mc_cid|mc_eid|ref_src)$/i.test(key)) normalized.searchParams.delete(key)
  }
  normalized.searchParams.sort()
  if (normalized.pathname.length > 1) normalized.pathname = normalized.pathname.replace(/\/+$/, '')
  return normalized.toString()
}

export function parseContentUrl(input: string): ParsedContentUrl | null {
  const parsed = asHttpUrl(input)
  if (!parsed) return null
  const youtubeId = getYouTubeId(parsed)
  const normalizedHost = parsed.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '')
  if (youtubeId) {
    return {
      type: 'youtube',
      url: parsed.href,
      normalizedUrl: `youtube:${youtubeId}`,
      providerId: youtubeId,
      thumbnailUrl: `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`,
      canonicalUrl: `https://www.youtube.com/watch?v=${youtubeId}`,
      embedUrl: youtubeEmbedUrl(youtubeId),
      fallbackTitle: 'Video YouTube',
    }
  }
  if (['youtube.com', 'youtube-nocookie.com', 'youtu.be'].includes(normalizedHost)) return null

  const driveId = getDriveId(parsed)
  if (driveId) {
    return {
      type: 'drive',
      url: parsed.href,
      normalizedUrl: `drive:${driveId}`,
      providerId: driveId,
      thumbnailUrl: null,
      canonicalUrl: `https://drive.google.com/file/d/${driveId}/view`,
      embedUrl: drivePreviewUrl(driveId),
      fallbackTitle: 'Video trên Google Drive',
    }
  }
  if (parsed.hostname === 'drive.google.com' || parsed.hostname === 'docs.google.com') return null

  return {
    type: 'website',
    url: parsed.href,
    normalizedUrl: normalizeWebUrl(parsed),
    providerId: null,
    thumbnailUrl: null,
    canonicalUrl: normalizeWebUrl(parsed),
    embedUrl: null,
    fallbackTitle: parsed.hostname.replace(/^www\./, ''),
  }
}

export function youtubeEmbedUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${videoId}?playsinline=1&rel=0`
}

export function drivePreviewUrl(fileId: string): string {
  return `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/preview`
}

export function contentTypeLabel(type: ContentType): string {
  switch (type) {
    case 'youtube': return 'YouTube'
    case 'drive': return 'Google Drive'
    case 'website': return 'Trang web'
    case 'note': return 'Ghi chú'
  }
}

