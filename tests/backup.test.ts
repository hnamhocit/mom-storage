import { describe, expect, it } from 'vitest'
import { BACKUP_FORMAT, BACKUP_VERSION, validateBackup } from '../src/data/backup'

const item = {
  id: 1,
  type: 'youtube',
  title: 'Video của mẹ',
  description: '',
  url: 'https://youtu.be/abcdefghijk',
  normalizedUrl: 'youtube:abcdefghijk',
  providerId: 'abcdefghijk',
  thumbnailUrl: 'https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg',
  author: 'Kênh của mẹ',
  canonicalUrl: 'https://www.youtube.com/watch?v=abcdefghijk',
  embedUrl: 'https://www.youtube-nocookie.com/embed/abcdefghijk?playsinline=1&rel=0',
  markdown: null,
  categoryId: null,
  favorite: true,
  createdAt: 100,
  updatedAt: 200,
}

function backup(items: unknown[] = [item]) {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: 300,
    items,
    categories: [{ id: 1, name: 'Nhạc', normalizedName: 'nhạc', createdAt: 100, updatedAt: 200 }],
    preferences: { id: 'main', lastExportAt: null },
  }
}

describe('backup validation', () => {
  it('accepts a valid backup and removes duplicate links', () => {
    const result = validateBackup(backup([item, { ...item, id: 2 }]))
    expect(result.items).toHaveLength(1)
    expect(result.categories).toHaveLength(1)
  })

  it('rejects unknown formats and unsafe or inconsistent links', () => {
    expect(() => validateBackup({ ...backup(), format: 'other' })).toThrow('không đúng định dạng')
    expect(() => validateBackup(backup([{ ...item, url: 'javascript:alert(1)' }]))).toThrow('không hợp lệ')
    expect(() => validateBackup(backup([{ ...item, normalizedUrl: 'youtube:someone-else' }]))).toThrow('không hợp lệ')
  })
})

