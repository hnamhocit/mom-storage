import { describe, expect, it } from 'vitest'
import { normalizeWebUrl, parseContentUrl } from '../src/content/url'

const videoId = 'abcdefghijk'

describe('parseContentUrl', () => {
  it.each([
    `https://www.youtube.com/watch?v=${videoId}`,
    `https://youtu.be/${videoId}`,
    `https://youtube.com/shorts/${videoId}`,
    `https://youtube.com/live/${videoId}`,
    `https://youtube.com/embed/${videoId}`,
  ])('recognizes a YouTube video: %s', (url) => {
    const parsed = parseContentUrl(url)
    expect(parsed?.type).toBe('youtube')
    expect(parsed?.providerId).toBe(videoId)
    expect(parsed?.thumbnailUrl).toBe(`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`)
  })

  it('rejects a YouTube URL with an invalid video id', () => {
    expect(parseContentUrl('https://youtube.com/watch?v=short')).toBeNull()
  })

  it('recognizes supported Google Drive file links without assuming public access', () => {
    const parsed = parseContentUrl('https://drive.google.com/file/d/1AbcdefghijklMNOP01234/view?usp=sharing')
    expect(parsed?.type).toBe('drive')
    expect(parsed?.providerId).toBe('1AbcdefghijklMNOP01234')
    expect(parsed?.url).toContain('drive.google.com')
    expect(parsed?.thumbnailUrl).toBeNull()
  })

  it('normalizes tracking parameters and accepts a host pasted without a scheme', () => {
    expect(normalizeWebUrl(new URL('https://www.example.com/a/?utm_source=mail&b=2&a=1#part'))).toBe('https://example.com/a?a=1&b=2')
    expect(parseContentUrl('example.com/recipe')?.url).toBe('https://example.com/recipe')
  })

  it('rejects unsafe URL schemes', () => {
    expect(parseContentUrl('javascript:alert(1)')).toBeNull()
  })
})

