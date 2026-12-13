export type ContentType = 'youtube' | 'drive' | 'website' | 'note'

export interface ArchiveItem {
  id?: number
  type: ContentType
  title: string
  description: string
  url: string | null
  normalizedUrl: string | null
  providerId: string | null
  thumbnailUrl: string | null
  author: string | null
  canonicalUrl: string | null
  embedUrl: string | null
  markdown: string | null
  categoryId: number | null
  favorite: boolean
  createdAt: number
  updatedAt: number
}

export interface ArchiveCategory {
  id?: number
  name: string
  normalizedName: string
  createdAt: number
  updatedAt: number
}

export interface AppPreferences {
  id: 'main'
  lastExportAt: number | null
}

