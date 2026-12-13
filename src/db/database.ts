import Dexie, { type Table } from 'dexie'
import type { AppPreferences, ArchiveCategory, ArchiveItem } from './types'

export class ArchiveDatabase extends Dexie {
  items!: Table<ArchiveItem, number>
  categories!: Table<ArchiveCategory, number>
  preferences!: Table<AppPreferences, 'main'>

  constructor(name = 'kho-cua-me') {
    super(name)
    this.version(1).stores({
      items: '++id, type, categoryId, favorite, createdAt, updatedAt, normalizedUrl, providerId',
      categories: '++id, &normalizedName, name, updatedAt',
      preferences: 'id',
    })
    this.version(2).stores({
      items: '++id, type, categoryId, favorite, createdAt, updatedAt, normalizedUrl, providerId',
      categories: '++id, &normalizedName, name, updatedAt',
      preferences: 'id',
    }).upgrade(async (transaction) => {
      await transaction.table('items').toCollection().modify((item: Record<string, unknown>) => {
        const type = item.type
        const providerId = typeof item.providerId === 'string' ? item.providerId : null
        item.author ??= null
        item.canonicalUrl ??= typeof item.url === 'string' ? item.url : null
        item.embedUrl ??= type === 'youtube' && providerId
          ? `https://www.youtube-nocookie.com/embed/${providerId}?playsinline=1&rel=0`
          : type === 'drive' && providerId
            ? `https://drive.google.com/file/d/${encodeURIComponent(providerId)}/preview`
            : null
      })
    })
  }
}

export const db = new ArchiveDatabase()

