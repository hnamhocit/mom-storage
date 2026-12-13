import { useMemo, useState } from 'react'
import { ActionIcon, Button, Group, Menu, Select, Tabs, Text, TextInput, Title } from '@mantine/core'
import { IconAdjustmentsHorizontal, IconBook2, IconHeart, IconPlus, IconSearch, IconWorld, IconX } from '@tabler/icons-react'
import type { ArchiveCategory, ArchiveItem } from '../../db/types'
import { sortArchiveItems } from '../../data/archive-service'
import { ArchiveCard } from './ArchiveCard'
import styles from './LibraryView.module.css'

type TypeFilter = 'all' | 'video' | 'website' | 'note'
type SortOrder = 'newest' | 'oldest' | 'title'

const filters: Array<{ value: TypeFilter; label: string }> = [
  { value: 'all', label: 'Tất cả' },
  { value: 'video', label: 'Video' },
  { value: 'website', label: 'Trang web' },
  { value: 'note', label: 'Ghi chú' },
]

interface LibraryViewProps {
  items: ArchiveItem[]
  categories: ArchiveCategory[]
  favoritesOnly?: boolean
  selectedCategoryId: number | null
  onCategoryChange: (id: number | null) => void
  onAdd: () => void
  onOpen: (item: ArchiveItem) => void
  onEdit: (item: ArchiveItem) => void
  onDelete: (item: ArchiveItem) => void
  onFavorite: (item: ArchiveItem) => void
}

export function LibraryView({
  items,
  categories,
  favoritesOnly = false,
  selectedCategoryId,
  onCategoryChange,
  onAdd,
  onOpen,
  onEdit,
  onDelete,
  onFavorite,
}: LibraryViewProps) {
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest')
  const selectedCategory = categories.find((category) => category.id === selectedCategoryId)
  const searched = query.trim().toLocaleLowerCase('vi')
  const filteredItems = useMemo(() => {
    const filtered = items.filter((item) => {
      if (favoritesOnly && !item.favorite) return false
      if (selectedCategoryId !== null && item.categoryId !== selectedCategoryId) return false
      if (typeFilter === 'video' && item.type !== 'youtube' && item.type !== 'drive') return false
      if (typeFilter === 'website' && item.type !== 'website') return false
      if (typeFilter === 'note' && item.type !== 'note') return false
      if (searched) {
        const haystack = [item.title, item.description, item.url, item.markdown].filter(Boolean).join(' ').toLocaleLowerCase('vi')
        if (!haystack.includes(searched)) return false
      }
      return true
    })
    return sortArchiveItems(filtered, sortOrder)
  }, [items, favoritesOnly, selectedCategoryId, typeFilter, searched, sortOrder])

  const hasSearchFilters = Boolean(searched || typeFilter !== 'all')
  const isTrulyEmpty = !favoritesOnly && !selectedCategory && !hasSearchFilters && items.length === 0
  const emptyTitle = favoritesOnly
    ? (hasSearchFilters ? 'Không tìm thấy mục yêu thích' : 'Chưa có mục yêu thích')
    : selectedCategory && !hasSearchFilters
      ? 'Danh mục này chưa có nội dung'
      : hasSearchFilters || selectedCategory
        ? 'Không tìm thấy nội dung'
        : 'Thư viện còn trống'
  const emptyDescription = favoritesOnly
    ? (hasSearchFilters ? 'Thử từ khóa khác hoặc đổi bộ lọc.' : 'Nội dung bạn đánh dấu sẽ xuất hiện ở đây.')
    : selectedCategory && !hasSearchFilters
      ? 'Nội dung được xếp vào danh mục này sẽ xuất hiện ở đây.'
      : hasSearchFilters || selectedCategory
        ? 'Thử từ khóa khác hoặc đổi bộ lọc.'
        : 'Những video, trang web và ghi chú mẹ lưu sẽ xuất hiện ở đây.'
  const emptyIcon = favoritesOnly ? <IconHeart size={24} /> : selectedCategory ? <IconBook2 size={24} /> : hasSearchFilters ? <IconSearch size={24} /> : isTrulyEmpty ? <IconBook2 size={24} /> : <IconWorld size={24} />

  return (
    <section className={styles.library} aria-labelledby="library-title">
      <div className={styles.heading}>
        <Title id="library-title" order={1}>{favoritesOnly ? 'Yêu thích' : selectedCategory?.name ?? 'Thư viện'}</Title>
        {!favoritesOnly && <Button className={styles.addButton} leftSection={<IconPlus size={18} />} onClick={onAdd}>Thêm nội dung</Button>}
      </div>

      <Group className={styles.searchRow} gap="sm" wrap="nowrap" align="center">
        <TextInput
          aria-label={favoritesOnly ? 'Tìm trong mục yêu thích' : 'Tìm trong thư viện'}
          placeholder="Tìm tên hoặc nội dung"
          leftSection={<IconSearch size={19} stroke={1.8} />}
          rightSection={query ? <ActionIcon aria-label="Xóa nội dung tìm kiếm" variant="subtle" onClick={() => setQuery('')}><IconX size={17} /></ActionIcon> : null}
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
          className={styles.searchInput}
        />
        <Menu position="bottom-end" shadow="menu" closeOnItemClick={false} withinPortal>
          <Menu.Target>
            <Button variant="subtle" color="forest" leftSection={<IconAdjustmentsHorizontal size={19} />} className={styles.filterButton} aria-label="Mở bộ lọc và sắp xếp">
              Bộ lọc
            </Button>
          </Menu.Target>
          <Menu.Dropdown className={styles.filterMenu} onClick={(event) => event.stopPropagation()}>
            <Text className={styles.filterLabel}>Danh mục</Text>
            <Select
              aria-label="Lọc theo danh mục"
              placeholder="Mọi danh mục"
              clearable
              data={categories.map((category) => ({ value: String(category.id), label: category.name }))}
              value={selectedCategoryId ? String(selectedCategoryId) : null}
              onChange={(value) => onCategoryChange(value ? Number(value) : null)}
              className={styles.menuSelect}
            />
            <Text className={styles.filterLabel}>Sắp xếp</Text>
            <Select
              aria-label="Sắp xếp nội dung"
              value={sortOrder}
              onChange={(value) => setSortOrder((value as SortOrder) ?? 'newest')}
              data={[
                { value: 'newest', label: 'Mới lưu trước' },
                { value: 'oldest', label: 'Cũ trước' },
                { value: 'title', label: 'Tên A–Z' },
              ]}
              className={styles.menuSelect}
            />
          </Menu.Dropdown>
        </Menu>
      </Group>

      <Tabs value={typeFilter} onChange={(value) => setTypeFilter((value as TypeFilter | null) ?? 'all')} variant="default" className={styles.tabs}>
        <Tabs.List aria-label="Lọc theo loại nội dung" className={styles.tabList}>
          {filters.map((filter) => <Tabs.Tab key={filter.value} value={filter.value} className={styles.tab}>{filter.label}</Tabs.Tab>)}
        </Tabs.List>
      </Tabs>

      {filteredItems.length > 0 ? <div className={styles.grid}>
        {filteredItems.map((item) => <ArchiveCard
          key={item.id}
          item={item}
          category={categories.find((category) => category.id === item.categoryId)}
          onOpen={onOpen}
          onEdit={onEdit}
          onDelete={onDelete}
          onFavorite={onFavorite}
        />)}
      </div> : <div className={styles.emptyState} role="status">
        <span className={styles.emptyIcon}>{emptyIcon}</span>
        <Title order={3}>{emptyTitle}</Title>
        <Text>{emptyDescription}</Text>
      </div>}
    </section>
  )
}
