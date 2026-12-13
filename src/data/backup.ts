import type { AppPreferences, ArchiveCategory, ArchiveItem, ContentType } from '../db/types'
import { db } from '../db/database'
import { parseContentUrl } from '../content/url'
import { updateLastExportAt } from './archive-service'

export const BACKUP_FORMAT = 'kho-cua-me-backup'
export const BACKUP_VERSION = 1

export interface BackupDocument {
  format: typeof BACKUP_FORMAT
  version: typeof BACKUP_VERSION
  exportedAt: number
  items: ArchiveItem[]
  categories: ArchiveCategory[]
  preferences: AppPreferences
}

export interface ValidatedBackup extends BackupDocument {
  categories: ArchiveCategory[]
  items: ArchiveItem[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isTimestamp(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
}

const contentTypes = new Set<ContentType>(['youtube', 'drive', 'website', 'note'])

function validateCategory(value: unknown): value is ArchiveCategory {
  if (!isRecord(value)) return false
  return (value.id === undefined || (Number.isInteger(value.id) && Number(value.id) > 0))
    && typeof value.name === 'string'
    && value.name.trim().length > 0
    && value.name.length <= 80
    && typeof value.normalizedName === 'string'
    && value.normalizedName.length > 0
    && isTimestamp(value.createdAt)
    && isTimestamp(value.updatedAt)
}

function validateItem(value: unknown): value is ArchiveItem {
  if (!isRecord(value) || !contentTypes.has(value.type as ContentType)) return false
  if (value.id !== undefined && (!Number.isInteger(value.id) || Number(value.id) < 1)) return false
  if (typeof value.title !== 'string' || value.title.length > 300) return false
  if (typeof value.description !== 'string' || value.description.length > 10000) return false
  if (value.categoryId !== null && value.categoryId !== undefined && (!Number.isInteger(value.categoryId) || Number(value.categoryId) < 1)) return false
  if (typeof value.favorite !== 'boolean' || !isTimestamp(value.createdAt) || !isTimestamp(value.updatedAt)) return false

  if (value.type === 'note') {
    return value.url === null && value.normalizedUrl === null && value.providerId === null
      && value.thumbnailUrl === null
      && (value.author === undefined || value.author === null || typeof value.author === 'string')
      && (value.canonicalUrl === undefined || value.canonicalUrl === null)
      && (value.embedUrl === undefined || value.embedUrl === null)
      && (value.markdown === null || (typeof value.markdown === 'string' && value.markdown.length <= 2_000_000))
  }

  if (typeof value.url !== 'string' || typeof value.normalizedUrl !== 'string') return false
  const parsed = parseContentUrl(value.url)
  if (!parsed || parsed.type !== value.type || parsed.normalizedUrl !== value.normalizedUrl) return false
  if (value.providerId !== null && typeof value.providerId !== 'string') return false
  if (value.thumbnailUrl !== null && typeof value.thumbnailUrl !== 'string') return false
  if (value.author !== undefined && value.author !== null && typeof value.author !== 'string') return false
  if (value.canonicalUrl !== undefined && value.canonicalUrl !== null && typeof value.canonicalUrl !== 'string') return false
  if (value.embedUrl !== undefined && value.embedUrl !== null && typeof value.embedUrl !== 'string') return false
  return value.markdown === null || typeof value.markdown === 'string'
}

export function validateBackup(value: unknown): ValidatedBackup {
  if (!isRecord(value) || value.format !== BACKUP_FORMAT || value.version !== BACKUP_VERSION) {
    throw new Error('Tệp sao lưu không đúng định dạng hoặc chưa được hỗ trợ.')
  }
  if (!isTimestamp(value.exportedAt) || !Array.isArray(value.items) || !Array.isArray(value.categories) || !isRecord(value.preferences)) {
    throw new Error('Tệp sao lưu thiếu thông tin cần thiết.')
  }
  if (!value.categories.every(validateCategory) || !value.items.every(validateItem)) {
    throw new Error('Một số mục trong tệp sao lưu không hợp lệ.')
  }
  if (value.preferences.id !== 'main' || (value.preferences.lastExportAt !== null && !isTimestamp(value.preferences.lastExportAt))) {
    throw new Error('Thông tin cài đặt trong tệp sao lưu không hợp lệ.')
  }

  const categoryKeys = new Map<string, ArchiveCategory>()
  const categoryAliases = new Map<number, number>()
  for (const category of value.categories as ArchiveCategory[]) {
    const key = category.normalizedName.trim().normalize('NFKC').toLocaleLowerCase('vi')
    const existing = categoryKeys.get(key)
    if (!existing) categoryKeys.set(key, category)
    else if (category.id && existing.id) categoryAliases.set(category.id, existing.id)
  }
  const categories = [...categoryKeys.values()]

  const itemKeys = new Set<string>()
  const items = (value.items as ArchiveItem[]).map((item) => {
    if (item.type === 'note') {
      return { ...item, author: null, canonicalUrl: null, embedUrl: null }
    }
    const source = parseContentUrl(item.url ?? '')
    return {
      ...item,
      author: item.author ?? null,
      canonicalUrl: item.canonicalUrl ?? source?.canonicalUrl ?? item.url,
      embedUrl: item.embedUrl ?? source?.embedUrl ?? null,
      thumbnailUrl: item.thumbnailUrl ?? source?.thumbnailUrl ?? null,
      categoryId: item.categoryId === null ? null : categoryAliases.get(item.categoryId) ?? item.categoryId,
    }
  }).filter((item) => {
    const key = item.normalizedUrl
      ? `url:${item.normalizedUrl}`
      : `note:${item.id ?? ''}:${item.title.trim().normalize('NFKC').toLocaleLowerCase('vi')}:${item.markdown ?? ''}`
    if (itemKeys.has(key)) return false
    itemKeys.add(key)
    return true
  })

  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: value.exportedAt,
    items,
    categories,
    preferences: value.preferences as unknown as AppPreferences,
  }
}

export async function createBackup(): Promise<BackupDocument> {
  const [items, categories, preferences] = await Promise.all([
    db.items.toArray(),
    db.categories.toArray(),
    db.preferences.get('main'),
  ])
  const exportedAt = Date.now()
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt,
    items,
    categories,
    preferences: { id: 'main', lastExportAt: preferences?.lastExportAt ?? null },
  }
}

export async function saveBackupFile(): Promise<void> {
  const backup = await createBackup()
  const timestamp = new Date(backup.exportedAt).toISOString().slice(0, 10)
  const fileName = `kho-cua-me-sao-luu-${timestamp}.json`
  const file = new File([JSON.stringify(backup, null, 2)], fileName, { type: 'application/json' })
  const shareData = { title: 'Sao lưu Kho của mẹ', files: [file] }

  if (navigator.share && navigator.canShare?.(shareData)) {
    await navigator.share(shareData)
  } else {
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = fileName
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  await updateLastExportAt(backup.exportedAt)
}

export async function replaceWithBackup(backup: ValidatedBackup): Promise<void> {
  await db.transaction('rw', db.items, db.categories, db.preferences, async () => {
    await Promise.all([db.items.clear(), db.categories.clear(), db.preferences.clear()])
    await db.categories.bulkPut(backup.categories)
    await db.items.bulkPut(backup.items.map((item) => ({
      ...item,
      categoryId: item.categoryId && backup.categories.some((category) => category.id === item.categoryId) ? item.categoryId : null,
    })))
    await db.preferences.put(backup.preferences)
  })
}

export async function readAndReplaceBackup(file: File): Promise<{ itemCount: number; categoryCount: number }> {
  const parsed: unknown = JSON.parse(await file.text())
  const backup = validateBackup(parsed)
  await replaceWithBackup(backup)
  return { itemCount: backup.items.length, categoryCount: backup.categories.length }
}

