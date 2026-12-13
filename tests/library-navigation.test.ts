import { describe, expect, it } from 'vitest'
import { libraryRoutePath, resolveLibraryRoute } from '../src/app/library-navigation'

describe('library routes', () => {
  it('resolves direct collection and uncategorized routes', () => {
    expect(resolveLibraryRoute('/collections/24')).toEqual({ type: 'collection', collectionId: 24 })
    expect(resolveLibraryRoute('/collections/uncategorized')).toEqual({ type: 'collection', collectionId: 'uncategorized' })
    expect(resolveLibraryRoute('/library')).toEqual({ type: 'browse' })
  })

  it('builds paths for collection navigation', () => {
    expect(libraryRoutePath({ type: 'collection', collectionId: 24 })).toBe('/collections/24')
    expect(libraryRoutePath({ type: 'collection', collectionId: 'uncategorized' })).toBe('/collections/uncategorized')
  })
})
