import type { ArchiveItem, ContentType } from '../db/types'
import { db } from '../db/database'

export type ArchiveItemInput = Omit<ArchiveItem, 'id' | 'createdAt' | 'updatedAt'>

export class DuplicateContentError extends Error {
  readonly existingId: number

  constructor(existingId: number) {
    super('Nội dung này đã có trong kho.')
    this.name = 'DuplicateContentError'
    this.existingId = existingId
  }
}

export class DuplicateCategoryError extends Error {
  constructor() {
    super('Đã có danh mục trùng tên.')
    this.name = 'DuplicateCategoryError'
  }
}

export function normalizeCategoryName(name: string): string {
  return name.trim().normalize('NFKC').toLocaleLowerCase('vi')
}

async function findDuplicate(item: ArchiveItemInput, exceptId?: number): Promise<ArchiveItem | undefined> {
  if (!item.normalizedUrl) return undefined
  const byNormalizedUrl = await db.items.where('normalizedUrl').equals(item.normalizedUrl).first()
  if (byNormalizedUrl && byNormalizedUrl.id !== exceptId) return byNormalizedUrl
  if (item.providerId) {
    const byProvider = await db.items.where('providerId').equals(item.providerId).first()
    if (byProvider && byProvider.id !== exceptId) return byProvider
  }
  return undefined
}

export async function createArchiveItem(input: ArchiveItemInput): Promise<number> {
  return db.transaction('rw', db.items, async () => {
    const duplicate = await findDuplicate(input)
    if (duplicate?.id) throw new DuplicateContentError(duplicate.id)
    const now = Date.now()
    return db.items.add({ ...input, createdAt: now, updatedAt: now })
  })
}

export async function updateArchiveItem(id: number, changes: Partial<ArchiveItemInput>): Promise<void> {
  return db.transaction('rw', db.items, async () => {
    const current = await db.items.get(id)
    if (!current) throw new Error('Không tìm thấy nội dung này.')
    const next = { ...current, ...changes }
    if (next.type !== 'note') {
      const duplicate = await findDuplicate(next, id)
      if (duplicate?.id) throw new DuplicateContentError(duplicate.id)
    }
    await db.items.update(id, { ...changes, updatedAt: Date.now() })
  })
}

export async function deleteArchiveItem(id: number): Promise<void> {
  await db.items.delete(id)
}

export async function setFavorite(id: number, favorite: boolean): Promise<void> {
  await db.items.update(id, { favorite, updatedAt: Date.now() })
}

export async function moveItemsToCategory(ids: number[], categoryId: number | null): Promise<void> {
  const uniqueIds = [...new Set(ids)]
  if (!uniqueIds.length) return
  const updatedAt = Date.now()
  await db.transaction('rw', db.items, async () => {
    await db.items.bulkUpdate(uniqueIds.map((key) => ({ key, changes: { categoryId, updatedAt } })))
  })
}

export async function setItemsFavorite(ids: number[], favorite: boolean): Promise<void> {
  const uniqueIds = [...new Set(ids)]
  if (!uniqueIds.length) return
  const updatedAt = Date.now()
  await db.transaction('rw', db.items, async () => {
    await db.items.bulkUpdate(uniqueIds.map((key) => ({ key, changes: { favorite, updatedAt } })))
  })
}

export async function deleteArchiveItems(ids: number[]): Promise<void> {
  const uniqueIds = [...new Set(ids)]
  if (!uniqueIds.length) return
  await db.transaction('rw', db.items, async () => {
    await db.items.bulkDelete(uniqueIds)
  })
}

export async function createCategory(name: string): Promise<number> {
  const normalizedName = normalizeCategoryName(name)
  if (!normalizedName) throw new Error('Nhập tên danh mục trước nhé.')
  const now = Date.now()
  try {
    return await db.categories.add({ name: name.trim(), normalizedName, createdAt: now, updatedAt: now })
  } catch (error) {
    if (error instanceof Error && error.name === 'ConstraintError') throw new DuplicateCategoryError()
    throw error
  }
}

export async function renameCategory(id: number, name: string): Promise<void> {
  const normalizedName = normalizeCategoryName(name)
  if (!normalizedName) throw new Error('Nhập tên danh mục trước nhé.')
  const existing = await db.categories.where('normalizedName').equals(normalizedName).first()
  if (existing && existing.id !== id) throw new DuplicateCategoryError()
  await db.categories.update(id, { name: name.trim(), normalizedName, updatedAt: Date.now() })
}

export async function deleteCategoryKeepItems(id: number): Promise<void> {
  await db.transaction('rw', db.items, db.categories, async () => {
    await db.items.where('categoryId').equals(id).modify({ categoryId: null, updatedAt: Date.now() })
    await db.categories.delete(id)
  })
}

export async function ensurePreferences() {
  const current = await db.preferences.get('main')
  if (current) return current
  const initial = { id: 'main' as const, lastExportAt: null }
  await db.preferences.put(initial)
  return initial
}

export async function updateLastExportAt(timestamp: number): Promise<void> {
  await db.preferences.put({ ...(await ensurePreferences()), lastExportAt: timestamp })
}

export function getContentTypeLabel(type: ContentType): string {
  if (type === 'youtube') return 'YouTube'
  if (type === 'drive') return 'Google Drive'
  if (type === 'website') return 'Trang web'
  return 'Ghi chú'
}

export function sortArchiveItems(items: ArchiveItem[], sort: 'newest' | 'oldest' | 'modified' | 'title'): ArchiveItem[] {
  return [...items].sort((a, b) => {
    if (sort === 'title') return a.title.localeCompare(b.title, 'vi', { sensitivity: 'base' })
    if (sort === 'modified') return b.updatedAt - a.updatedAt
    return sort === 'oldest' ? a.createdAt - b.createdAt : b.createdAt - a.createdAt
  })
}

