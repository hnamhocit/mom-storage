import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { parseContentUrl } from '../src/content/url'
import { db } from '../src/db/database'
import { createArchiveItem, createCategory, deleteArchiveItems, deleteCategoryKeepItems, DuplicateCategoryError, DuplicateContentError, moveItemsToCategory, setFavorite, setItemsFavorite, updateArchiveItem } from '../src/data/archive-service'

const videoUrl = 'https://youtu.be/abcdefghijk'
const source = parseContentUrl(videoUrl)!

function videoItem(categoryId: number | null = null) {
  return {
    type: 'youtube' as const,
    title: 'Bài hát mẹ thích',
    description: '',
    url: source.url,
    normalizedUrl: source.normalizedUrl,
    providerId: source.providerId,
    thumbnailUrl: source.thumbnailUrl,
    author: 'Bếp nhà',
    canonicalUrl: source.canonicalUrl,
    embedUrl: source.embedUrl,
    markdown: null,
    categoryId,
    favorite: false,
  }
}

describe('archive database operations', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  afterAll(() => db.close())

  it('prevents duplicate YouTube entries and URL edits', async () => {
    const firstId = await createArchiveItem(videoItem())
    await expect(createArchiveItem(videoItem())).rejects.toBeInstanceOf(DuplicateContentError)
    const other = parseContentUrl('https://youtu.be/zyxwvutsrqp')!
    const secondId = await createArchiveItem({ ...videoItem(), title: 'Khác', url: other.url, normalizedUrl: other.normalizedUrl, providerId: other.providerId, thumbnailUrl: other.thumbnailUrl })
    await expect(updateArchiveItem(secondId, { url: source.url, normalizedUrl: source.normalizedUrl, providerId: source.providerId })).rejects.toBeInstanceOf(DuplicateContentError)
    expect(await db.items.count()).toBe(2)
    expect(await db.items.get(firstId)).toBeTruthy()
    expect((await db.items.get(firstId))?.embedUrl).toContain('youtube-nocookie.com/embed/abcdefghijk')
  })

  it('keeps content when a category is deleted and removes the category assignment', async () => {
    const categoryId = await createCategory('Món ăn')
    await expect(createCategory('  MÓN ĂN  ')).rejects.toBeInstanceOf(DuplicateCategoryError)
    const itemId = await createArchiveItem(videoItem(categoryId))
    await deleteCategoryKeepItems(categoryId)
    const item = await db.items.get(itemId)
    expect(item).toBeTruthy()
    expect(item?.categoryId).toBeNull()
    expect(await db.categories.count()).toBe(0)
  })

  it('persists favorites and updates modification time', async () => {
    const id = await createArchiveItem(videoItem())
    const before = (await db.items.get(id))!.updatedAt
    await setFavorite(id, true)
    const updated = (await db.items.get(id))!
    expect(updated.favorite).toBe(true)
    expect(updated.updatedAt).toBeGreaterThanOrEqual(before)
  })

  it('moves, favorites, and deletes multiple items in bulk', async () => {
    const categoryId = await createCategory('Gia đình')
    const firstId = await createArchiveItem(videoItem())
    const other = parseContentUrl('https://youtu.be/zyxwvutsrqp')!
    const secondId = await createArchiveItem({ ...videoItem(), title: 'Video khác', url: other.url, normalizedUrl: other.normalizedUrl, providerId: other.providerId, thumbnailUrl: other.thumbnailUrl })

    await moveItemsToCategory([firstId, secondId, firstId], categoryId)
    await setItemsFavorite([firstId, secondId], true)
    expect((await db.items.get(firstId))?.categoryId).toBe(categoryId)
    expect((await db.items.get(firstId))?.favorite).toBe(true)
    expect((await db.items.get(secondId))?.favorite).toBe(true)

    await deleteArchiveItems([firstId, secondId])
    expect(await db.items.count()).toBe(0)
  })
})

