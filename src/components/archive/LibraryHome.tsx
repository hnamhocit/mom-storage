import { useMemo, useState, type MouseEvent } from 'react'
import { ActionIcon, Button, Group, SimpleGrid, Text, TextInput, Title, UnstyledButton } from '@mantine/core'
import { IconFolderOpen, IconPlus, IconSearch, IconX } from '@tabler/icons-react'
import type { ArchiveCategory, ArchiveItem } from '../../db/types'
import { normalizeSearchText, searchArchiveItems, searchCollections } from '../../content/library-search'
import { LibraryItem } from './LibraryItem'
import styles from './LibraryHome.module.css'

interface LibraryHomeProps {
  items: ArchiveItem[]
  categories: ArchiveCategory[]
  onAdd: () => void
  onBrowseAll: (query?: string) => void
  onBrowseCollections: () => void
  onOpenCollection: (collectionId: number | 'uncategorized') => void
  onOpen: (item: ArchiveItem) => void
  onEdit: (item: ArchiveItem) => void
  onDelete: (item: ArchiveItem) => void
  onFavorite: (item: ArchiveItem) => void
  onMove: (item: ArchiveItem) => void
}

export function LibraryHome({ items, categories, onAdd, onBrowseAll, onBrowseCollections, onOpenCollection, onOpen, onEdit, onDelete, onFavorite, onMove }: LibraryHomeProps) {
  const [query, setQuery] = useState('')
  const searched = query.trim()
  const collectionCounts = useMemo(() => {
    const counts = new Map<number, number>()
    let unclassified = 0
    for (const item of items) {
      if (item.categoryId === null) unclassified += 1
      else counts.set(item.categoryId, (counts.get(item.categoryId) ?? 0) + 1)
    }
    return { counts, unclassified }
  }, [items])
  const recentItems = useMemo(() => [...items].sort((a, b) => b.createdAt - a.createdAt).slice(0, 5), [items])
  const searchResults = useMemo(() => searchArchiveItems(items, searched, categories), [items, searched, categories])
  const matchingCollections = useMemo(() => searchCollections(categories, searched), [categories, searched])
  const unclassifiedMatches = Boolean(searched)
    && collectionCounts.unclassified > 0
    && normalizeSearchText('Chưa phân loại').includes(normalizeSearchText(searched))

  const collectionTiles = categories
    .map((category) => ({ category, count: collectionCounts.counts.get(category.id ?? -1) ?? 0 }))
    .sort((a, b) => a.category.name.localeCompare(b.category.name, 'vi', { sensitivity: 'base' }))
  const homeCollections = [
    ...collectionTiles.map(({ category, count }) => ({ id: category.id!, name: category.name, count })),
    ...(collectionCounts.unclassified > 0 ? [{ id: 'uncategorized' as const, name: 'Chưa phân loại', count: collectionCounts.unclassified }] : []),
  ].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'vi', { sensitivity: 'base' }))
  const displayedCollections = homeCollections.slice(0, 4)

  const openCollection = (collectionId: number | 'uncategorized') => (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onOpenCollection(collectionId)
  }
  const collectionHref = (id: number | 'uncategorized') => `/collections/${id}`

  return (
    <section className={styles.home} aria-label="Thư viện">
      <div className={styles.searchRow}>
        <TextInput
          aria-label="Tìm trong thư viện"
          placeholder="Tìm trong kho…"
          leftSection={<IconSearch size={19} stroke={1.8} />}
          rightSection={searched ? <ActionIcon aria-label="Xóa nội dung tìm kiếm" variant="subtle" onClick={() => setQuery('')}><IconX size={17} /></ActionIcon> : null}
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
          className={styles.search}
        />
        <Button className={styles.desktopAdd} leftSection={<IconPlus size={18} />} onClick={onAdd}>Thêm nội dung</Button>
      </div>

      {searched ? <div className={styles.searchResults}>
        <Title order={2}>Kết quả tìm kiếm</Title>
        {matchingCollections.length > 0 || unclassifiedMatches ? <section className={styles.searchGroup} aria-label="Bộ sưu tập phù hợp">
          <Text className={styles.sectionLabel}>Bộ sưu tập</Text>
          <SimpleGrid cols={matchingCollections.length + Number(unclassifiedMatches) === 1 ? 1 : 2} spacing="xs">
            {matchingCollections.map((category) => <CollectionTile
              key={category.id}
              name={category.name}
              count={collectionCounts.counts.get(category.id ?? -1) ?? 0}
              href={collectionHref(category.id!)}
              onClick={openCollection(category.id!)}
            />)}
            {unclassifiedMatches && <CollectionTile
              name="Chưa phân loại"
              count={collectionCounts.unclassified}
              href={collectionHref('uncategorized')}
              onClick={openCollection('uncategorized')}
            />}
          </SimpleGrid>
        </section> : null}
        <section className={styles.searchGroup} aria-label="Nội dung phù hợp">
          <Text className={styles.sectionLabel}>Nội dung {searchResults.length > 0 ? `(${searchResults.length})` : ''}</Text>
          {searchResults.length > 0 ? <div className={styles.recentList}>
            {searchResults.slice(0, 5).map((item) => <LibraryItem
              key={item.id}
              item={item}
              mode="list"
              selectionMode={false}
              selected={false}
              onSelect={() => undefined}
              onOpen={onOpen}
              onEdit={onEdit}
              onDelete={onDelete}
              onFavorite={onFavorite}
              onMove={onMove}
            />)}
          </div> : <Text className={styles.noResults}>Không tìm thấy nội dung phù hợp.</Text>}
          {searchResults.length > 5 && <Button className={styles.allResults} variant="light" color="forest" onClick={() => onBrowseAll(searched)}>Xem tất cả kết quả</Button>}
        </section>
      </div> : <>
        <section className={styles.collections} aria-labelledby="collections-title">
          <Group className={styles.sectionHeading} justify="space-between" align="center">
            <Title id="collections-title" order={2}>Bộ sưu tập</Title>
            <Button variant="subtle" color="forest" size="compact-sm" onClick={onBrowseCollections}>Xem tất cả</Button>
          </Group>
          {displayedCollections.length ? <SimpleGrid cols={displayedCollections.length === 1 ? 1 : 2} spacing="xs">
            {displayedCollections.map((collection) => <CollectionTile
              key={collection.id}
              name={collection.name}
              count={collection.count}
              href={collectionHref(collection.id)}
              onClick={openCollection(collection.id)}
            />)}
          </SimpleGrid> : <Text className={styles.noCollections}>Bộ sưu tập mẹ tạo sẽ xuất hiện ở đây.</Text>}
        </section>

        <section className={styles.recent} aria-labelledby="recent-title">
          <Group className={styles.sectionHeading} justify="space-between" align="center">
            <Title id="recent-title" order={2}>Mới lưu</Title>
            <Button variant="subtle" color="forest" size="compact-sm" onClick={() => onBrowseAll()}>Xem tất cả</Button>
          </Group>
          {recentItems.length > 0 ? <div className={styles.recentList}>
            {recentItems.map((item) => <LibraryItem
              key={item.id}
              item={item}
              mode="list"
              selectionMode={false}
              selected={false}
              onSelect={() => undefined}
              onOpen={onOpen}
              onEdit={onEdit}
              onDelete={onDelete}
              onFavorite={onFavorite}
              onMove={onMove}
            />)}
          </div> : <Text className={styles.noResults}>Mục mẹ lưu sẽ xuất hiện ở đây.</Text>}
        </section>
      </>}
    </section>
  )
}

function CollectionTile({ name, count, href, onClick }: { name: string; count: number; href: string; onClick: (event: MouseEvent<HTMLAnchorElement>) => void }) {
  return <UnstyledButton component="a" href={href} onClick={onClick} className={styles.collectionTile} aria-label={`${name}, ${count} nội dung`}>
    <IconFolderOpen className={styles.collectionIcon} size={22} stroke={1.8} aria-hidden="true" />
    <span className={styles.collectionCopy}><strong>{name}</strong><small>{count} nội dung</small></span>
  </UnstyledButton>
}
