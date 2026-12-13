import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ActionIcon, Affix, AppShell, Button, Drawer, Group, Select, Stack, Text } from '@mantine/core'
import { modals } from '@mantine/modals'
import { useLiveQuery } from 'dexie-react-hooks'
import { IconBook2, IconFolder, IconFolderFilled, IconHeart, IconHeartFilled, IconHome, IconHomeFilled, IconPlus, IconSettings, IconSettingsFilled } from '@tabler/icons-react'
import { BrandLogo } from '../components/brand/BrandLogo'
import { AddChoiceModal } from '../components/archive/AddChoiceModal'
import { AddContentModal } from '../components/archive/AddContentModal'
import { LibraryBrowser } from '../components/archive/LibraryBrowser'
import { LibraryHome } from '../components/archive/LibraryHome'
import { MediaViewerPage } from '../components/archive/MediaViewerPage'
import { db } from '../db/database'
import type { ArchiveCategory, ArchiveItem } from '../db/types'
import { deleteArchiveItem, moveItemsToCategory, setFavorite } from '../data/archive-service'
import { CategoriesPage } from '../pages/CategoriesPage'
import { SettingsPage } from '../pages/SettingsPage'
import { libraryRoutePath, resolveLibraryRoute, type LibraryRoute } from './library-navigation'
import { PwaUpdatePrompt } from './PwaUpdatePrompt'
import { notify, type NoticeKind } from './notify'
import styles from './App.module.css'

const NoteEditorPage = lazy(() => import('../components/archive/NoteEditorPage').then((module) => ({ default: module.NoteEditorPage })))

type ViewMode = 'list' | 'grid'
type AppNav = 'home' | 'collections' | 'favorites' | 'settings'

const navigation: Array<{ view: AppNav; label: string; icon: typeof IconHome; activeIcon: typeof IconHome }> = [
  { view: 'home', label: 'Thư viện', icon: IconHome, activeIcon: IconHomeFilled },
  { view: 'collections', label: 'Bộ sưu tập', icon: IconFolder, activeIcon: IconFolderFilled },
  { view: 'favorites', label: 'Yêu thích', icon: IconHeart, activeIcon: IconHeartFilled },
  { view: 'settings', label: 'Cài đặt', icon: IconSettings, activeIcon: IconSettingsFilled },
]

function readViewMode(): ViewMode {
  try {
    return localStorage.getItem('mom-storage-library-view') === 'grid' ? 'grid' : 'list'
  } catch {
    return 'list'
  }
}

function activeNavigation(route: LibraryRoute): AppNav {
  if (route.type === 'manage-collections') return 'collections'
  if (route.type === 'favorites') return 'favorites'
  if (route.type === 'settings') return 'settings'
  return 'home'
}

export function App() {
  const items = useLiveQuery(() => db.items.toArray(), [])
  const categories = useLiveQuery(() => db.categories.toArray(), [])
  const preferences = useLiveQuery(() => db.preferences.get('main'), [])
  const [route, setRoute] = useState<LibraryRoute>(() => resolveLibraryRoute(window.location.pathname))
  const [viewMode, setViewMode] = useState<ViewMode>(readViewMode)
  const [addChoiceOpened, setAddChoiceOpened] = useState(false)
  const [addOpened, setAddOpened] = useState(false)
  const [editingItem, setEditingItem] = useState<ArchiveItem | null>(null)
  const [noteItem, setNoteItem] = useState<ArchiveItem | null>(null)
  const [viewerItem, setViewerItem] = useState<ArchiveItem | null>(null)
  const [quickMoveItem, setQuickMoveItem] = useState<ArchiveItem | null>(null)
  const [quickMoveTarget, setQuickMoveTarget] = useState('uncategorized')
  const scrollPositions = useRef(new Map<string, number>())
  const returnScroll = useRef(0)

  const allItems = items ?? []
  const allCategories = categories ?? []
  const showMessage = (message: string, kind: NoticeKind = 'success') => notify(message, kind)
  const hasDetail = Boolean(noteItem || viewerItem)
  const selectedCollectionId = route.type === 'collection' && typeof route.collectionId === 'number' ? route.collectionId : null
  const showLibraryActions = !hasDetail && ['home', 'browse', 'collection', 'favorites'].includes(route.type)
  const showCollectionAction = !hasDetail && route.type === 'manage-collections'
  const reserveFabSpace = showLibraryActions || showCollectionAction

  useEffect(() => {
    try {
      localStorage.setItem('mom-storage-library-view', viewMode)
    } catch {
      // Keep the in-memory preference when storage is unavailable.
    }
  }, [viewMode])

  useEffect(() => {
    const previousMode = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    const savePosition = () => scrollPositions.current.set(`${window.location.pathname}${window.location.search}`, window.scrollY)
    const handlePopState = () => {
      const nextRoute = resolveLibraryRoute(window.location.pathname)
      setRoute(nextRoute)
      requestAnimationFrame(() => window.scrollTo(0, scrollPositions.current.get(`${window.location.pathname}${window.location.search}`) ?? 0))
    }
    window.addEventListener('scroll', savePosition, { passive: true })
    window.addEventListener('popstate', handlePopState)
    return () => {
      window.history.scrollRestoration = previousMode
      window.removeEventListener('scroll', savePosition)
      window.removeEventListener('popstate', handlePopState)
    }
  }, [])

  const navigate = (nextRoute: LibraryRoute, query?: string) => {
    scrollPositions.current.set(`${window.location.pathname}${window.location.search}`, window.scrollY)
    const path = libraryRoutePath(nextRoute)
    const target = query ? `${path}?q=${encodeURIComponent(query)}` : path
    window.history.pushState({}, '', target)
    setRoute(nextRoute)
    requestAnimationFrame(() => window.scrollTo(0, 0))
  }

  const goHome = () => navigate({ type: 'home' })
  const openItem = (item: ArchiveItem) => {
    if (item.type === 'note') {
      returnScroll.current = window.scrollY
      setNoteItem(item)
    } else if (item.type === 'website') {
      if (item.url) window.open(item.url, '_blank', 'noopener,noreferrer')
    } else {
      returnScroll.current = window.scrollY
      setViewerItem(item)
    }
  }

  const closeDetail = () => {
    setNoteItem(null)
    setViewerItem(null)
    requestAnimationFrame(() => window.scrollTo(0, returnScroll.current))
  }

  const createNote = async () => {
    const initialCategoryId = route.type === 'collection' && typeof route.collectionId === 'number' ? route.collectionId : null
    try {
      const now = Date.now()
      const id = await db.items.add({
        type: 'note',
        title: 'Ghi chú mới',
        description: '',
        url: null,
        normalizedUrl: null,
        providerId: null,
        thumbnailUrl: null,
        author: null,
        canonicalUrl: null,
        embedUrl: null,
        markdown: '',
        categoryId: initialCategoryId,
        favorite: false,
        createdAt: now,
        updatedAt: now,
      })
      const item = await db.items.get(id)
      if (item) {
        returnScroll.current = window.scrollY
        setNoteItem(item)
      }
    } catch {
      showMessage('Chưa tạo được ghi chú. Hãy thử lại nhé.', 'error')
    }
  }

  const removeItem = async (item: ArchiveItem) => {
    if (!item.id) return
    modals.openConfirmModal({
      title: 'Xóa nội dung này?',
      children: <Text>“{item.title}” sẽ bị xóa khỏi thư viện trên thiết bị này.</Text>,
      labels: { confirm: 'Xóa', cancel: 'Giữ lại' },
      confirmProps: { color: 'red' },
      onConfirm: () => {
        void deleteArchiveItem(item.id!).then(() => {
          if (noteItem?.id === item.id) closeDetail()
          showMessage('Đã xóa nội dung khỏi thư viện.')
        }).catch(() => showMessage('Chưa xóa được nội dung. Hãy thử lại nhé.', 'error'))
      },
    })
  }

  const toggleItemFavorite = async (item: ArchiveItem) => {
    if (!item.id) return
    try {
      await setFavorite(item.id, !item.favorite)
      showMessage(item.favorite ? 'Đã bỏ khỏi yêu thích.' : 'Đã thêm vào yêu thích.')
    } catch {
      showMessage('Chưa cập nhật được mục yêu thích. Hãy thử lại.', 'error')
    }
  }

  const openExistingById = async (id: number) => {
    const existing = await db.items.get(id)
    setAddOpened(false)
    setEditingItem(null)
    if (existing) openItem(existing)
  }

  const openAdd = () => setAddChoiceOpened(true)
  const openBrowseAll = (query?: string) => navigate({ type: 'browse' }, query)
  const openCollection = (collectionId: number | 'uncategorized') => navigate({ type: 'collection', collectionId })

  const navigationView = activeNavigation(route)
  const navigationItems = navigation.map(({ view, label, icon: OutlineIcon, activeIcon: FilledIcon }) => {
    const active = navigationView === view && !hasDetail
    const Icon = active ? FilledIcon : OutlineIcon
    const target: LibraryRoute = view === 'home'
      ? { type: 'home' }
      : view === 'collections'
        ? { type: 'manage-collections' }
        : view === 'favorites'
          ? { type: 'favorites' }
          : { type: 'settings' }
    return <Button
      key={view}
      variant="subtle"
      color="forest"
      className={active ? styles.navActive : styles.navItem}
      aria-current={active ? 'page' : undefined}
      leftSection={<Icon size={18} stroke={1.8} />}
      onClick={() => navigate(target)}
    >{label}</Button>
  })

  const content = !items || !categories
    ? <div className={styles.loading}><span className={styles.loadingMark}><IconBook2 size={24} /></span><Text>Đang mở thư viện…</Text></div>
    : noteItem
      ? <Suspense fallback={<div className={styles.loading}><Text>Đang mở ghi chú…</Text></div>}>
          <NoteEditorPage key={noteItem.id ?? 'note'} item={noteItem} categories={allCategories} onClose={closeDetail} onDelete={removeItem} />
        </Suspense>
      : viewerItem
        ? <MediaViewerPage item={viewerItem} onClose={closeDetail} />
        : route.type === 'manage-collections'
          ? <CategoriesPage categories={allCategories} items={allItems} onBrowse={(category: ArchiveCategory) => openCollection(category.id!)} onMessage={showMessage} />
          : route.type === 'settings'
            ? <SettingsPage preferences={preferences} onMessage={showMessage} />
            : route.type === 'home'
              ? <LibraryHome
                  items={allItems}
                  categories={allCategories}
                  onAdd={openAdd}
                  onBrowseAll={openBrowseAll}
                  onBrowseCollections={() => navigate({ type: 'manage-collections' })}
                  onOpenCollection={openCollection}
                  onOpen={openItem}
                  onEdit={(item) => setEditingItem(item)}
                  onDelete={(item) => void removeItem(item)}
                  onFavorite={(item) => void toggleItemFavorite(item)}
                  onMove={(item) => { setQuickMoveItem(item); setQuickMoveTarget(item.categoryId ? String(item.categoryId) : 'uncategorized') }}
                />
              : <LibraryBrowser
                  key={`${route.type}-${route.type === 'collection' ? route.collectionId : ''}`}
                  items={allItems}
                  categories={allCategories}
                  scope={route.type === 'collection' ? 'collection' : route.type === 'favorites' ? 'favorites' : 'all'}
                  collectionId={route.type === 'collection' ? route.collectionId : undefined}
                  initialQuery={route.type === 'browse' ? new URLSearchParams(window.location.search).get('q') ?? '' : ''}
                  viewMode={viewMode}
                  onViewModeChange={setViewMode}
                  onAdd={openAdd}
                  onOpen={openItem}
                  onEdit={(item) => setEditingItem(item)}
                  onDelete={(item) => void removeItem(item)}
                  onFavorite={(item) => void toggleItemFavorite(item)}
                  onMessage={showMessage}
                  onGoHome={goHome}
                  onAfterDeleteCollection={goHome}
                />

  const quickMove = async () => {
    if (!quickMoveItem?.id) return
    try {
      await moveItemsToCategory([quickMoveItem.id], quickMoveTarget === 'uncategorized' ? null : Number(quickMoveTarget))
      showMessage(quickMoveTarget === 'uncategorized' ? 'Đã chuyển vào Chưa phân loại.' : 'Đã chuyển vào bộ sưu tập.')
      setQuickMoveItem(null)
    } catch {
      showMessage('Chưa chuyển được nội dung. Hãy thử lại.', 'error')
    }
  }

  return <>
    <AppShell
      className={`${styles.app} ${noteItem ? styles.noteMode : ''}`}
      header={{ height: 64, collapsed: Boolean(noteItem) }}
      padding={0}
      withBorder={false}
      transitionDuration={0}
    >
      {!noteItem && <AppShell.Header className={styles.header}>
        <div className={styles.headerInner}>
          <a href="/" className={styles.brand} aria-label="Kho của mẹ, Thư viện" onClick={(event) => { event.preventDefault(); goHome() }}>
            <BrandLogo compact />
          </a>
          <nav className={styles.desktopNav} aria-label="Điều hướng chính">{navigationItems}</nav>
        </div>
      </AppShell.Header>}
      <AppShell.Main className={styles.main}>
        <div className={`${styles.mainContent} ${noteItem ? styles.noteMainContent : ''} ${reserveFabSpace ? styles.fabContent : ''}`}>{content}</div>
      </AppShell.Main>
      <PwaUpdatePrompt />
      {showLibraryActions && <Affix className={styles.mobileFab} position={{ bottom: 76, right: 20 }}>
        <ActionIcon size={56} radius="xl" variant="filled" color="forest" aria-label="Thêm nội dung" onClick={openAdd}>
          <IconPlus size={24} stroke={2} />
        </ActionIcon>
      </Affix>}
      <AddChoiceModal
        opened={addChoiceOpened}
        onClose={() => setAddChoiceOpened(false)}
        onSaveLink={() => { setAddChoiceOpened(false); setAddOpened(true) }}
        onWriteNote={() => { setAddChoiceOpened(false); void createNote() }}
      />
      {(addOpened || editingItem) && <AddContentModal
        key={editingItem?.id ?? selectedCollectionId ?? 'new-content'}
        opened
        categories={allCategories}
        initialCategoryId={selectedCollectionId}
        item={editingItem}
        onClose={() => { setAddOpened(false); setEditingItem(null) }}
        onSaved={showMessage}
        onOpenExisting={openExistingById}
      />}
      <Drawer opened={Boolean(quickMoveItem)} onClose={() => setQuickMoveItem(null)} title="Chuyển bộ sưu tập" position="bottom" size="auto">
        <Stack gap="md">
          <Select
            label="Bộ sưu tập"
            aria-label="Bộ sưu tập đích"
            value={quickMoveTarget}
            onChange={(value) => setQuickMoveTarget(value ?? 'uncategorized')}
            data={[{ value: 'uncategorized', label: 'Chưa phân loại' }, ...allCategories.map((category) => ({ value: String(category.id), label: category.name }))]}
          />
          <Group justify="flex-end"><Button variant="subtle" color="forest" onClick={() => setQuickMoveItem(null)}>Hủy</Button><Button onClick={() => void quickMove()}>Chuyển</Button></Group>
        </Stack>
      </Drawer>
    </AppShell>
    {!noteItem && <nav className={styles.bottomNav} aria-label="Điều hướng chính">
      {navigation.map(({ view, label, icon: OutlineIcon, activeIcon: FilledIcon }) => {
        const active = navigationView === view && !hasDetail
        const Icon = active ? FilledIcon : OutlineIcon
        const target: LibraryRoute = view === 'home'
          ? { type: 'home' }
          : view === 'collections'
            ? { type: 'manage-collections' }
            : view === 'favorites'
              ? { type: 'favorites' }
              : { type: 'settings' }
        return <button key={view} type="button" className={active ? styles.bottomActive : ''} aria-label={label} title={label} aria-current={active ? 'page' : undefined} onClick={() => navigate(target)}>
          <Icon size={23} stroke={1.8} />{active && <span>{label}</span>}
        </button>
      })}
    </nav>}
  </>
}
