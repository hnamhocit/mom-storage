import type { ArchiveCategory, ArchiveItem } from '../db/types'
import { getContentTypeLabel } from '../data/archive-service'

export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[đĐ]/g, 'd')
    .replace(/\p{M}/gu, '')
    .toLocaleLowerCase('vi')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function searchArchiveItems(
  items: ArchiveItem[],
  query: string,
  categories: ArchiveCategory[] = [],
  sort: 'newest' | 'oldest' | 'modified' | 'title' = 'newest',
): ArchiveItem[] {
  const normalizedQuery = normalizeSearchText(query)
  if (!query.trim()) return [...items]
  if (!normalizedQuery) return []

  const categoryById = new Map(categories.map((category) => [category.id, category.name]))
  return items
    .map((item, index) => {
      const title = normalizeSearchText(item.title)
      const categoryName = item.categoryId === null ? 'chua phan loai' : categoryById.get(item.categoryId) ?? ''
      const searchableText = [
        item.description,
        item.markdown,
        item.url,
        item.author,
        getContentTypeLabel(item.type),
        categoryName,
      ].filter(Boolean).join(' ')
      const matchScore = title === normalizedQuery
        ? 0
        : title.includes(normalizedQuery)
          ? 1
          : normalizeSearchText(searchableText).includes(normalizedQuery) ? 2 : -1
      return { item, index, matchScore }
    })
    .filter((entry) => entry.matchScore >= 0)
    .sort((a, b) => {
      if (a.matchScore !== b.matchScore) return a.matchScore - b.matchScore
      if (sort === 'title') return a.item.title.localeCompare(b.item.title, 'vi', { sensitivity: 'base' }) || a.index - b.index
      if (sort === 'oldest') return a.item.createdAt - b.item.createdAt || a.index - b.index
      if (sort === 'modified') return b.item.updatedAt - a.item.updatedAt || a.index - b.index
      return b.item.createdAt - a.item.createdAt || a.index - b.index
    })
    .map(({ item }) => item)
}

export function searchCollections(categories: ArchiveCategory[], query: string): ArchiveCategory[] {
  const normalizedQuery = normalizeSearchText(query)
  if (!normalizedQuery) return []
  return categories
    .filter((category) => normalizeSearchText(category.name).includes(normalizedQuery))
    .sort((a, b) => a.name.localeCompare(b.name, 'vi', { sensitivity: 'base' }))
}
