import { useMemo, useState } from 'react'
import { ActionIcon, Button, Checkbox, Drawer, Group, Menu, Modal, Popover, SegmentedControl, Select, Stack, Text, TextInput, Title } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { modals } from '@mantine/modals'
import { IconAdjustmentsHorizontal, IconArrowLeft, IconCheck, IconDots, IconGridDots, IconList, IconPlus, IconSearch, IconX } from '@tabler/icons-react'
import type { ArchiveCategory, ArchiveItem } from '../../db/types'
import { searchArchiveItems } from '../../content/library-search'
import { deleteArchiveItems, deleteCategoryKeepItems, moveItemsToCategory, renameCategory, setItemsFavorite, sortArchiveItems } from '../../data/archive-service'
import { LibraryItem } from './LibraryItem'
import styles from './LibraryBrowser.module.css'

type ViewMode = 'list' | 'grid'
type SortOrder = 'newest' | 'oldest' | 'modified' | 'title'
type TypeFilter = 'all' | 'video' | 'website' | 'note'
type Scope = 'all' | 'favorites' | 'collection'
type CollectionFilter = 'all' | 'uncategorized' | string

interface LibraryBrowserProps {
  items: ArchiveItem[]
  categories: ArchiveCategory[]
  scope: Scope
  collectionId?: number | 'uncategorized'
  initialQuery?: string
  viewMode: ViewMode
  onViewModeChange: (mode: ViewMode) => void
  onAdd: () => void
  onOpen: (item: ArchiveItem) => void
  onEdit: (item: ArchiveItem) => void
  onDelete: (item: ArchiveItem) => void
  onFavorite: (item: ArchiveItem) => void
  onMessage: (message: string, kind?: 'success' | 'error' | 'info') => void
  onGoHome: () => void
  onAfterDeleteCollection: () => void
}

const pageSize = 40

export function LibraryBrowser({ items, categories, scope, collectionId, initialQuery = '', viewMode, onViewModeChange, onAdd, onOpen, onEdit, onDelete, onFavorite, onMessage, onGoHome, onAfterDeleteCollection }: LibraryBrowserProps) {
  const isMobile = useMediaQuery('(max-width: 48em)')
  const [filterOpen, setFilterOpen] = useState(false)
  const [moveOpen, setMoveOpen] = useState(false)
  const [moveTarget, setMoveTarget] = useState('uncategorized')
  const [renameOpen, setRenameOpen] = useState(false)
  const [collectionName, setCollectionName] = useState('')
  const [query, setQuery] = useState(initialQuery)
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest')
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [collectionFilter, setCollectionFilter] = useState<CollectionFilter>('all')
  const [favoritesFilter, setFavoritesFilter] = useState(scope === 'favorites')
  const [selectionMode, setSelectionMode] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<number>>(() => new Set())
  const [visibleCount, setVisibleCount] = useState(pageSize)
  const [busy, setBusy] = useState(false)

  const selectedCollection = typeof collectionId === 'number' ? categories.find((category) => category.id === collectionId) : undefined
  const isUncategorized = scope === 'collection' && collectionId === 'uncategorized'
  const unknownCollection = scope === 'collection' && !isUncategorized && !selectedCollection
  const heading = scope === 'favorites'
    ? 'Yêu thích'
    : scope === 'collection'
      ? isUncategorized ? 'Chưa phân loại' : selectedCollection?.name ?? 'Không tìm thấy bộ sưu tập'
      : 'Tất cả nội dung'

  const scopedItems = useMemo(() => items.filter((item) => {
    if (scope === 'favorites' && !item.favorite) return false
    if (scope === 'collection') {
      if (isUncategorized && item.categoryId !== null) return false
      if (typeof collectionId === 'number' && item.categoryId !== collectionId) return false
    }
    return true
  }), [items, scope, collectionId, isUncategorized])
  const emptyFavoriteShelf = scope === 'favorites' && scopedItems.length === 0 && !query.trim()

  const filteredItems = useMemo(() => {
    let result = searchArchiveItems(scopedItems, query, categories, sortOrder)
    if (!query.trim()) result = sortArchiveItems(result, sortOrder)
    if (typeFilter === 'video') result = result.filter((item) => item.type === 'youtube' || item.type === 'drive')
    if (typeFilter === 'website') result = result.filter((item) => item.type === 'website')
    if (typeFilter === 'note') result = result.filter((item) => item.type === 'note')
    if (scope !== 'collection' && collectionFilter !== 'all') {
      result = result.filter((item) => collectionFilter === 'uncategorized' ? item.categoryId === null : item.categoryId === Number(collectionFilter))
    }
    if (scope !== 'favorites' && favoritesFilter) result = result.filter((item) => item.favorite)
    return result
  }, [scopedItems, query, categories, sortOrder, typeFilter, collectionFilter, favoritesFilter, scope])

  const activeFilterCount = Number(typeFilter !== 'all')
    + Number(scope !== 'collection' && collectionFilter !== 'all')
    + Number(scope !== 'favorites' && favoritesFilter)
  const selectedCount = selectedIds.size
  const visibleItems = filteredItems.slice(0, visibleCount)
  const allSelected = filteredItems.length > 0 && filteredItems.every((item) => item.id !== undefined && selectedIds.has(item.id))
  const searchLabel = scope === 'collection' ? `Tìm trong ${heading}` : scope === 'favorites' ? 'Tìm trong mục yêu thích' : 'Tìm trong thư viện'

  const clearSelectionForNewResults = () => {
    setSelectedIds(new Set())
    setSelectionMode(false)
  }

  const changeQuery = (value: string) => {
    setQuery(value)
    setVisibleCount(pageSize)
    clearSelectionForNewResults()
  }

  const changeTypeFilter = (value: TypeFilter) => {
    setTypeFilter(value)
    setVisibleCount(pageSize)
    clearSelectionForNewResults()
  }

  const changeCollectionFilter = (value: CollectionFilter) => {
    setCollectionFilter(value)
    setVisibleCount(pageSize)
    clearSelectionForNewResults()
  }

  const changeFavoritesFilter = (value: boolean) => {
    setFavoritesFilter(value)
    setVisibleCount(pageSize)
    clearSelectionForNewResults()
  }

  const changeSortOrder = (value: SortOrder) => {
    setSortOrder(value)
    setVisibleCount(pageSize)
  }

  const toggleSelected = (item: ArchiveItem) => {
    if (!item.id) return
    setSelectedIds((current) => {
      const next = new Set(current)
      if (next.has(item.id!)) next.delete(item.id!)
      else next.add(item.id!)
      return next
    })
  }

  const toggleAll = () => {
    if (allSelected) setSelectedIds(new Set())
    else setSelectedIds(new Set(filteredItems.flatMap((item) => item.id ? [item.id] : [])))
  }

  const startMove = (ids: number[]) => {
    setSelectedIds(new Set(ids))
    setSelectionMode(true)
    setMoveTarget('uncategorized')
    setMoveOpen(true)
  }

  const saveMove = async () => {
    const ids = [...selectedIds]
    const targetId = moveTarget === 'uncategorized' ? null : Number(moveTarget)
    setBusy(true)
    try {
      await moveItemsToCategory(ids, targetId)
      setMoveOpen(false)
      setSelectionMode(false)
      setSelectedIds(new Set())
      onMessage(targetId === null ? `Đã chuyển ${ids.length} mục vào Chưa phân loại.` : `Đã chuyển ${ids.length} mục vào bộ sưu tập.`)
    } catch {
      onMessage('Chưa chuyển được nội dung. Hãy thử lại.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const addSelectedToFavorites = async () => {
    const ids = [...selectedIds]
    setBusy(true)
    try {
      await setItemsFavorite(ids, true)
      setSelectionMode(false)
      setSelectedIds(new Set())
      onMessage(`Đã thêm ${ids.length} mục vào yêu thích.`)
    } catch {
      onMessage('Chưa thêm được vào yêu thích. Hãy thử lại.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const deleteSelected = () => {
    const ids = [...selectedIds]
    modals.openConfirmModal({
      title: `Xóa ${ids.length} mục đã chọn?`,
      children: <Text>Nội dung đã xóa không thể khôi phục nếu chưa có bản sao lưu.</Text>,
      labels: { confirm: `Xóa ${ids.length} mục`, cancel: 'Giữ lại' },
      confirmProps: { color: 'red' },
      onConfirm: () => {
        setBusy(true)
        void deleteArchiveItems(ids).then(() => {
          setSelectionMode(false)
          setSelectedIds(new Set())
          onMessage(`Đã xóa ${ids.length} mục khỏi thư viện.`)
        }).catch(() => onMessage('Chưa xóa được nội dung. Hãy thử lại.', 'error')).finally(() => setBusy(false))
      },
    })
  }

  const renameCurrentCollection = async () => {
    if (!selectedCollection?.id) return
    try {
      await renameCategory(selectedCollection.id, collectionName)
      setRenameOpen(false)
      onMessage('Đã đổi tên bộ sưu tập.')
    } catch (error) {
      onMessage(error instanceof Error ? error.message : 'Chưa đổi được tên bộ sưu tập.', 'error')
    }
  }

  const deleteCurrentCollection = () => {
    if (!selectedCollection?.id) return
    const count = scopedItems.length
    modals.openConfirmModal({
      title: 'Xóa bộ sưu tập này?',
      children: <Text>{count ? `${count} mục bên trong vẫn được giữ lại và chuyển vào Chưa phân loại.` : 'Bộ sưu tập trống sẽ bị xóa.'}</Text>,
      labels: { confirm: 'Xóa bộ sưu tập', cancel: 'Giữ lại' },
      confirmProps: { color: 'red' },
      onConfirm: () => {
        void deleteCategoryKeepItems(selectedCollection.id!).then(() => {
          onMessage('Đã xóa bộ sưu tập. Nội dung vẫn còn trong kho.')
          onAfterDeleteCollection()
        }).catch(() => onMessage('Chưa xóa được bộ sưu tập. Hãy thử lại.', 'error'))
      },
    })
  }

  const filterFields = <Stack gap="sm" className={styles.filterFields}>
    <Select
      label="Sắp xếp"
      aria-label="Sắp xếp nội dung"
      value={sortOrder}
      onChange={(value) => changeSortOrder((value as SortOrder) ?? 'newest')}
      data={[
        { value: 'newest', label: 'Mới lưu trước' },
        { value: 'oldest', label: 'Cũ trước' },
        { value: 'modified', label: 'Mới chỉnh sửa' },
        { value: 'title', label: 'Tên A–Z' },
      ]}
    />
    <Select
      label="Loại nội dung"
      aria-label="Lọc theo loại nội dung"
      value={typeFilter}
      onChange={(value) => changeTypeFilter((value as TypeFilter) ?? 'all')}
      data={[
        { value: 'all', label: 'Tất cả loại' },
        { value: 'video', label: 'Video' },
        { value: 'website', label: 'Trang web' },
        { value: 'note', label: 'Ghi chú' },
      ]}
    />
    {scope !== 'collection' && <Select
      label="Bộ sưu tập"
      aria-label="Lọc theo bộ sưu tập"
      value={collectionFilter}
      onChange={(value) => changeCollectionFilter((value as CollectionFilter) ?? 'all')}
      data={[
        { value: 'all', label: 'Mọi bộ sưu tập' },
        { value: 'uncategorized', label: 'Chưa phân loại' },
        ...categories.map((category) => ({ value: String(category.id), label: category.name })),
      ]}
    />}
    {scope !== 'favorites' && <Checkbox label="Chỉ mục yêu thích" checked={favoritesFilter} onChange={(event) => changeFavoritesFilter(event.currentTarget.checked)} />}
    {activeFilterCount > 0 && <Button variant="subtle" color="forest" onClick={() => { changeTypeFilter('all'); changeCollectionFilter('all'); changeFavoritesFilter(scope === 'favorites') }}>Xóa bộ lọc</Button>}
  </Stack>

  return (
    <section className={styles.browser} aria-labelledby={scope === 'favorites' ? undefined : 'browser-title'} aria-label={scope === 'favorites' ? 'Yêu thích' : undefined}>
      {emptyFavoriteShelf ? <div className={styles.emptyFavorites}>
        <Text role="status">Chưa có mục yêu thích</Text>
        <Button className={styles.emptyDesktopAdd} leftSection={<IconPlus size={18} />} onClick={onAdd}>Thêm nội dung</Button>
      </div> : <>
      <header className={`${styles.header} ${scope === 'favorites' ? styles.favoriteHeader : ''}`}>
        {scope !== 'favorites' && <div className={styles.titleBlock}>
          {scope === 'collection' && <ActionIcon variant="subtle" color="forest" aria-label="Quay lại thư viện" onClick={onGoHome}><IconArrowLeft size={20} /></ActionIcon>}
          <div>
            <Title id="browser-title" order={1}>{heading}</Title>
            {scope === 'collection' && !unknownCollection && <Text className={styles.itemCount}>{scopedItems.length} nội dung</Text>}
          </div>
        </div>}
        <Group gap="xs" wrap="nowrap">
          {scope === 'collection' && selectedCollection && <Menu position="bottom-end" shadow="menu" withinPortal>
            <Menu.Target><ActionIcon variant="subtle" color="forest" aria-label="Quản lý bộ sưu tập"><IconDots size={21} /></ActionIcon></Menu.Target>
            <Menu.Dropdown>
              <Menu.Item onClick={() => { setCollectionName(selectedCollection.name); setRenameOpen(true) }}>Đổi tên bộ sưu tập</Menu.Item>
              <Menu.Item color="red" onClick={deleteCurrentCollection}>Xóa bộ sưu tập</Menu.Item>
            </Menu.Dropdown>
          </Menu>}
          {filteredItems.length > 0 && <Menu position="bottom-end" shadow="menu" withinPortal>
            <Menu.Target><ActionIcon variant="subtle" color="forest" aria-label="Tùy chọn thư viện"><IconDots size={21} /></ActionIcon></Menu.Target>
            <Menu.Dropdown>
              <Menu.Item onClick={() => { setSelectionMode(true); setSelectedIds(new Set()) }}>Chọn nhiều</Menu.Item>
            </Menu.Dropdown>
          </Menu>}
          <Button className={styles.addButton} leftSection={<IconPlus size={18} />} onClick={onAdd}>Thêm nội dung</Button>
        </Group>
      </header>

      {unknownCollection ? <div className={styles.emptyState} role="status">
        <Title order={3}>Không tìm thấy bộ sưu tập</Title>
        <Button variant="light" color="forest" onClick={onGoHome}>Về thư viện</Button>
      </div> : <>
        <Group className={styles.searchControls} wrap="nowrap" gap="xs">
          <TextInput
            aria-label={searchLabel}
            placeholder="Tìm tên, nội dung, người đăng…"
            leftSection={<IconSearch size={18} />}
            rightSection={query ? <ActionIcon aria-label="Xóa nội dung tìm kiếm" variant="subtle" onClick={() => changeQuery('')}><IconX size={16} /></ActionIcon> : null}
            value={query}
            onChange={(event) => changeQuery(event.currentTarget.value)}
            className={styles.search}
          />
          {isMobile ? <>
            <ActionIcon variant="subtle" color={activeFilterCount ? 'forest' : 'gray'} aria-label={activeFilterCount ? `Bộ lọc, ${activeFilterCount} mục đang áp dụng` : 'Mở bộ lọc'} onClick={() => setFilterOpen(true)} className={styles.filterTrigger}>
              <IconAdjustmentsHorizontal size={20} />{activeFilterCount > 0 && <span className={styles.filterBadge}>{activeFilterCount}</span>}
            </ActionIcon>
            <Drawer opened={filterOpen} onClose={() => setFilterOpen(false)} title="Lọc và sắp xếp" position="bottom" size="auto" classNames={{ content: styles.filterDrawer, body: styles.filterDrawerBody }}>
              {filterFields}
            </Drawer>
          </> : <Popover opened={filterOpen} onChange={setFilterOpen} position="bottom-end" shadow="menu" withinPortal>
            <Popover.Target><ActionIcon variant="subtle" color={activeFilterCount ? 'forest' : 'gray'} aria-label={activeFilterCount ? `Bộ lọc, ${activeFilterCount} mục đang áp dụng` : 'Mở bộ lọc'} onClick={() => setFilterOpen((current) => !current)} className={styles.filterTrigger}>
              <IconAdjustmentsHorizontal size={20} />{activeFilterCount > 0 && <span className={styles.filterBadge}>{activeFilterCount}</span>}
            </ActionIcon></Popover.Target>
            <Popover.Dropdown className={styles.filterPopover}>{filterFields}</Popover.Dropdown>
          </Popover>}
        </Group>

        <Group className={styles.toolbar} justify={selectionMode ? 'space-between' : 'flex-end'} align="center" wrap="wrap">
          {selectionMode && <Group className={styles.selectionControls} gap="xs" wrap="wrap">
            <Text className={styles.selectedLabel}>{selectedCount} đã chọn</Text>
            <Button variant="subtle" color="forest" size="compact-sm" onClick={toggleAll} disabled={!filteredItems.length}>{allSelected ? 'Bỏ chọn tất cả' : `Chọn tất cả (${filteredItems.length})`}</Button>
            <Button variant="light" color="forest" size="compact-sm" onClick={() => startMove([...selectedIds])} disabled={!selectedCount}>Chuyển bộ sưu tập</Button>
            <Button variant="subtle" color="forest" size="compact-sm" onClick={() => void addSelectedToFavorites()} disabled={!selectedCount || busy}>Thêm yêu thích</Button>
            <Button variant="subtle" color="red" size="compact-sm" onClick={deleteSelected} disabled={!selectedCount || busy}>Xóa</Button>
            <Button variant="subtle" color="gray" size="compact-sm" onClick={() => { setSelectionMode(false); setSelectedIds(new Set()) }}>Xong</Button>
          </Group>}
          {!selectionMode && <SegmentedControl
            aria-label="Kiểu hiển thị"
            value={viewMode}
            onChange={(value) => onViewModeChange(value as ViewMode)}
            data={[
              { value: 'list', label: <span className={styles.viewLabel}><IconList size={17} />Danh sách</span> },
              { value: 'grid', label: <span className={styles.viewLabel}><IconGridDots size={17} />Lưới</span> },
            ]}
            className={styles.viewMode}
          />}
        </Group>

        {filteredItems.length ? <>
          {viewMode === 'list' ? <div className={styles.list}>
            {visibleItems.map((item) => <LibraryItem key={item.id} item={item} mode="list" selectionMode={selectionMode} selected={Boolean(item.id && selectedIds.has(item.id))} onSelect={toggleSelected} onOpen={onOpen} onEdit={onEdit} onDelete={onDelete} onFavorite={onFavorite} onMove={(selectedItem) => startMove(selectedItem.id ? [selectedItem.id] : [])} />)}
          </div> : <div className={styles.grid}>
            {visibleItems.map((item) => <LibraryItem key={item.id} item={item} mode="grid" selectionMode={selectionMode} selected={Boolean(item.id && selectedIds.has(item.id))} onSelect={toggleSelected} onOpen={onOpen} onEdit={onEdit} onDelete={onDelete} onFavorite={onFavorite} onMove={(selectedItem) => startMove(selectedItem.id ? [selectedItem.id] : [])} />)}
          </div>}
          {visibleCount < filteredItems.length && <div className={styles.loadMore}>
            <Text>{visibleCount} / {filteredItems.length} nội dung</Text>
            <Button variant="light" color="forest" onClick={() => setVisibleCount((count) => Math.min(count + pageSize, filteredItems.length))}>Xem thêm</Button>
          </div>}
        </> : <div className={styles.emptyState} role="status">
          <Title order={3}>{query || activeFilterCount ? 'Không tìm thấy nội dung' : scope === 'favorites' ? 'Chưa có mục yêu thích' : 'Chưa có nội dung'}</Title>
          <Text>{query || activeFilterCount ? 'Thử từ khóa khác hoặc xóa bộ lọc.' : scope === 'collection' ? 'Mục mẹ lưu vào đây sẽ xuất hiện trong bộ sưu tập này.' : 'Nội dung mẹ lưu sẽ xuất hiện ở đây.'}</Text>
          {query || activeFilterCount ? <Button variant="subtle" color="forest" onClick={() => { changeQuery(''); changeTypeFilter('all'); changeCollectionFilter('all'); changeFavoritesFilter(scope === 'favorites') }}>Xóa tìm kiếm và bộ lọc</Button> : null}
        </div>}
      </>}
      </>}

      <Drawer opened={moveOpen} onClose={() => setMoveOpen(false)} title={`Chuyển ${selectedCount} mục`} position="bottom" size="auto" classNames={{ content: styles.moveDrawer, body: styles.moveDrawerBody }}>
        <Stack gap="md">
          <Select
            label="Bộ sưu tập"
            aria-label="Bộ sưu tập đích"
            value={moveTarget}
            onChange={(value) => setMoveTarget(value ?? 'uncategorized')}
            data={[{ value: 'uncategorized', label: 'Chưa phân loại' }, ...categories.map((category) => ({ value: String(category.id), label: category.name }))]}
          />
          <Group justify="flex-end"><Button variant="subtle" color="forest" onClick={() => setMoveOpen(false)}>Hủy</Button><Button loading={busy} leftSection={<IconCheck size={17} />} onClick={() => void saveMove()}>Chuyển</Button></Group>
        </Stack>
      </Drawer>

      <Modal opened={renameOpen} onClose={() => setRenameOpen(false)} title="Đổi tên bộ sưu tập" size="sm">
        <Stack gap="md">
          <TextInput label="Tên bộ sưu tập" value={collectionName} onChange={(event) => setCollectionName(event.currentTarget.value)} />
          <Group justify="flex-end"><Button variant="subtle" color="forest" onClick={() => setRenameOpen(false)}>Hủy</Button><Button onClick={() => void renameCurrentCollection()}>Lưu tên mới</Button></Group>
        </Stack>
      </Modal>
    </section>
  )
}
