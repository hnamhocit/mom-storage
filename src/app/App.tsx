import { lazy, Suspense, useState } from 'react'
import { AppShell, Button, Text } from '@mantine/core'
import { modals } from '@mantine/modals'
import { useLiveQuery } from 'dexie-react-hooks'
import { IconBook2, IconCategory, IconCategoryFilled, IconHeart, IconHeartFilled, IconHome, IconHomeFilled, IconSettings, IconSettingsFilled } from '@tabler/icons-react'
import { BrandLogo } from '../components/brand/BrandLogo'
import { AddChoiceModal } from '../components/archive/AddChoiceModal'
import { AddContentModal } from '../components/archive/AddContentModal'
import { LibraryView } from '../components/archive/LibraryView'
import { MediaViewerPage } from '../components/archive/MediaViewerPage'
import { db } from '../db/database'
import type { ArchiveCategory, ArchiveItem } from '../db/types'
import { createArchiveItem, deleteArchiveItem, setFavorite } from '../data/archive-service'
import { CategoriesPage } from '../pages/CategoriesPage'
import { SettingsPage } from '../pages/SettingsPage'
import { PwaUpdatePrompt } from './PwaUpdatePrompt'
import { notify, type NoticeKind } from './notify'
import styles from './App.module.css'

const NoteEditorPage = lazy(() => import('../components/archive/NoteEditorPage').then((module) => ({ default: module.NoteEditorPage })))

type AppView = 'home' | 'categories' | 'favorites' | 'settings'

const navigation: Array<{ view: AppView; label: string; icon: typeof IconHome; activeIcon: typeof IconHome }> = [
  { view: 'home', label: 'Thư viện', icon: IconHome, activeIcon: IconHomeFilled },
  { view: 'categories', label: 'Danh mục', icon: IconCategory, activeIcon: IconCategoryFilled },
  { view: 'favorites', label: 'Yêu thích', icon: IconHeart, activeIcon: IconHeartFilled },
  { view: 'settings', label: 'Cài đặt', icon: IconSettings, activeIcon: IconSettingsFilled },
]

export function App() {
  const items = useLiveQuery(() => db.items.toArray(), [])
  const categories = useLiveQuery(() => db.categories.toArray(), [])
  const preferences = useLiveQuery(() => db.preferences.get('main'), [])
  const [activeView, setActiveView] = useState<AppView>('home')
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null)
  const [addChoiceOpened, setAddChoiceOpened] = useState(false)
  const [addOpened, setAddOpened] = useState(false)
  const [editingItem, setEditingItem] = useState<ArchiveItem | null>(null)
  const [noteItem, setNoteItem] = useState<ArchiveItem | null>(null)
  const [viewerItem, setViewerItem] = useState<ArchiveItem | null>(null)

  const allItems = items ?? []
  const allCategories = categories ?? []
  const showMessage = (message: string, kind: NoticeKind = 'success') => notify(message, kind)

  const navigate = (view: AppView) => {
    setActiveView(view)
    setNoteItem(null)
    setViewerItem(null)
    if (view !== 'home') setSelectedCategoryId(null)
  }

  const openItem = (item: ArchiveItem) => {
    if (item.type === 'note') {
      setNoteItem(item)
    } else if (item.type === 'website') {
      if (item.url) window.open(item.url, '_blank', 'noopener,noreferrer')
    } else {
      setViewerItem(item)
    }
  }

  const createNote = async () => {
    try {
      const id = await createArchiveItem({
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
        categoryId: null,
        favorite: false,
      })
      const item = await db.items.get(id)
      if (item) {
        navigate('home')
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
      children: <Text>“{item.title}” sẽ được xóa khỏi thư viện trên thiết bị này.</Text>,
      labels: { confirm: 'Xóa', cancel: 'Giữ lại' },
      confirmProps: { color: 'red' },
      onConfirm: () => {
        void deleteArchiveItem(item.id!).then(() => {
          if (noteItem?.id === item.id) setNoteItem(null)
          showMessage('Đã xóa nội dung khỏi thư viện.')
        }).catch(() => showMessage('Chưa xóa được nội dung. Hãy thử lại nhé.', 'error'))
      },
    })
  }

  const toggleItemFavorite = async (item: ArchiveItem) => {
    if (!item.id) return
    await setFavorite(item.id, !item.favorite)
    showMessage(item.favorite ? 'Đã bỏ khỏi yêu thích.' : 'Đã thêm vào yêu thích.')
  }

  const openExistingById = async (id: number) => {
    const existing = await db.items.get(id)
    setAddOpened(false)
    setEditingItem(null)
    if (existing) openItem(existing)
  }

  const detailOpen = Boolean(noteItem || viewerItem)
  const content = !items || !categories
    ? <div className={styles.loading}><span className={styles.loadingMark}><IconBook2 size={24} /></span><Text>Đang mở thư viện…</Text></div>
    : noteItem
      ? <Suspense fallback={<div className={styles.loading}><Text>Đang mở ghi chú…</Text></div>}>
          <NoteEditorPage
            key={noteItem.id ?? 'note'}
            item={noteItem}
            categories={allCategories}
            onClose={() => setNoteItem(null)}
            onDelete={removeItem}
          />
        </Suspense>
      : viewerItem
        ? <MediaViewerPage item={viewerItem} onClose={() => setViewerItem(null)} />
        : activeView === 'categories'
          ? <CategoriesPage
              categories={allCategories}
              items={allItems}
              onBrowse={(category: ArchiveCategory) => { setSelectedCategoryId(category.id ?? null); setActiveView('home') }}
              onMessage={showMessage}
            />
          : activeView === 'settings'
            ? <SettingsPage preferences={preferences} onMessage={showMessage} />
            : <LibraryView
                items={allItems}
                categories={allCategories}
                favoritesOnly={activeView === 'favorites'}
                selectedCategoryId={selectedCategoryId}
                onCategoryChange={setSelectedCategoryId}
                onAdd={() => setAddChoiceOpened(true)}
                onOpen={openItem}
                onEdit={(item) => item.type === 'note' ? setNoteItem(item) : setEditingItem(item)}
                onDelete={(item) => void removeItem(item)}
                onFavorite={(item) => void toggleItemFavorite(item)}
              />

  const navigationItems = navigation.map(({ view, label, icon: OutlineIcon, activeIcon: FilledIcon }) => {
    const active = activeView === view && !detailOpen
    const Icon = active ? FilledIcon : OutlineIcon
    return (
    <Button
      key={view}
      variant="subtle"
      color="forest"
      className={active ? styles.navActive : styles.navItem}
      aria-current={active ? 'page' : undefined}
      leftSection={<Icon size={18} stroke={1.8} />}
      onClick={() => navigate(view)}
    >
      {label}
    </Button>
  )})

  return (
    <>
    <AppShell
      className={`${styles.app} ${noteItem ? styles.noteMode : ''}`}
      header={{ height: 64, collapsed: Boolean(noteItem) }}
      padding={0}
      withBorder={false}
      transitionDuration={0}
    >
      {!noteItem && <AppShell.Header className={styles.header}>
        <div className={styles.headerInner}>
          <a href="/" className={styles.brand} aria-label="Kho của mẹ, Thư viện" onClick={(event) => { event.preventDefault(); navigate('home') }}>
            <BrandLogo compact />
          </a>
          <nav className={styles.desktopNav} aria-label="Điều hướng chính">{navigationItems}</nav>
        </div>
      </AppShell.Header>}

      <AppShell.Main className={styles.main}>
        <div className={`${styles.mainContent} ${noteItem ? styles.noteMainContent : ''}`}>{content}</div>
      </AppShell.Main>

      <PwaUpdatePrompt />
      <AddChoiceModal
        opened={addChoiceOpened}
        onClose={() => setAddChoiceOpened(false)}
        onSaveLink={() => { setAddChoiceOpened(false); setAddOpened(true) }}
        onWriteNote={() => { setAddChoiceOpened(false); void createNote() }}
      />
      {(addOpened || editingItem) && <AddContentModal
        key={editingItem?.id ?? 'new-content'}
        opened
        categories={allCategories}
        item={editingItem}
        onClose={() => { setAddOpened(false); setEditingItem(null) }}
        onSaved={showMessage}
        onOpenExisting={(id) => void openExistingById(id)}
      />}
    </AppShell>
    {!noteItem && <nav className={styles.bottomNav} aria-label="Điều hướng chính">
      {navigation.map(({ view, label, icon: OutlineIcon, activeIcon: FilledIcon }) => {
        const active = activeView === view && !detailOpen
        const Icon = active ? FilledIcon : OutlineIcon
        return <button key={view} type="button" className={active ? styles.bottomActive : ''} aria-current={active ? 'page' : undefined} onClick={() => navigate(view)}>
          <Icon size={20} stroke={1.8} /><span>{label}</span>
        </button>
      })}
    </nav>}
    </>
  )
}
