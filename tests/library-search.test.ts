import { describe, expect, it } from 'vitest'
import type { ArchiveCategory, ArchiveItem } from '../src/db/types'
import { normalizeSearchText, searchArchiveItems, searchCollections } from '../src/content/library-search'

const collection: ArchiveCategory = { id: 2, name: 'Món ăn', normalizedName: 'món ăn', createdAt: 1, updatedAt: 1 }

function item(values: Partial<ArchiveItem> & Pick<ArchiveItem, 'id' | 'title'>): ArchiveItem {
  return {
    type: 'youtube',
    description: '',
    url: 'https://youtube.com/watch?v=sample',
    normalizedUrl: 'https://youtube.com/watch?v=sample',
    providerId: 'sample',
    thumbnailUrl: null,
    author: null,
    canonicalUrl: null,
    embedUrl: null,
    markdown: null,
    categoryId: null,
    favorite: false,
    createdAt: 1,
    updatedAt: 1,
    ...values,
  }
}

describe('library search', () => {
  it('normalizes Vietnamese accents and đ/Đ', () => {
    expect(normalizeSearchText('Nấu ăn với Đỗ')).toBe('nau an voi do')
    expect(searchArchiveItems([item({ id: 1, title: 'Nấu ăn' })], 'nau an')).toHaveLength(1)
    expect(searchArchiveItems([item({ id: 1, title: 'Thịt kho' })], 'thit kho')).toHaveLength(1)
  })

  it('prioritizes exact and partial titles before matches in other fields', () => {
    const results = searchArchiveItems([
      item({ id: 1, title: 'Mẹ nấu món ăn', description: 'Bữa tối' }),
      item({ id: 2, title: 'Món ăn', description: 'Món ăn gia đình' }),
      item({ id: 3, title: 'Bữa tối', description: 'Món ăn mẹ thích' }),
    ], 'mon an')
    expect(results.map(({ id }) => id)).toEqual([2, 1, 3])
  })

  it('searches descriptions, Markdown, URLs, providers, authors, and collection names', () => {
    const source = item({ id: 1, title: 'Bữa tối', markdown: 'Thịt kho tàu', categoryId: collection.id!, author: 'Bếp Nhà Linh' })
    expect(searchArchiveItems([source], 'thit kho', [collection])).toHaveLength(1)
    expect(searchArchiveItems([source], 'youtube', [collection])).toHaveLength(1)
    expect(searchArchiveItems([source], 'bep nha', [collection])).toHaveLength(1)
    expect(searchArchiveItems([source], 'mon an', [collection])).toHaveLength(1)
    expect(searchArchiveItems([item({ ...source, url: 'https://example.com/hoa-lan' })], 'hoa lan')).toHaveLength(1)
  })

  it('finds collection names without creating synthetic collections', () => {
    expect(searchCollections([collection], 'mon an')).toEqual([collection])
    expect(searchCollections([collection], 'hoa lan')).toEqual([])
  })
})
