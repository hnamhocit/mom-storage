import { useState } from 'react'
import { ActionIcon, Affix, Button, Group, Menu, Modal, Stack, Text, TextInput, Title } from '@mantine/core'
import { modals } from '@mantine/modals'
import { IconBook2, IconChevronRight, IconDotsVertical, IconEdit, IconPlus, IconTrash } from '@tabler/icons-react'
import type { ArchiveCategory, ArchiveItem } from '../db/types'
import { createCategory, deleteCategoryKeepItems, DuplicateCategoryError, renameCategory } from '../data/archive-service'
import styles from './CategoriesPage.module.css'

interface CategoriesPageProps {
  categories: ArchiveCategory[]
  items: ArchiveItem[]
  onBrowse: (category: ArchiveCategory) => void
  onMessage: (message: string) => void
}

export function CategoriesPage({ categories, items, onBrowse, onMessage }: CategoriesPageProps) {
  const [opened, setOpened] = useState(false)
  const [editing, setEditing] = useState<ArchiveCategory | null>(null)
  const [name, setName] = useState('')
  const [error, setError] = useState('')

  const openCreate = () => {
    setEditing(null)
    setName('')
    setError('')
    setOpened(true)
  }

  const saveCategory = async () => {
    try {
      if (editing?.id) {
        await renameCategory(editing.id, name)
        onMessage('Đã đổi tên bộ sưu tập.')
      } else {
        await createCategory(name)
        onMessage('Đã tạo bộ sưu tập.')
      }
      setOpened(false)
    } catch (saveError) {
      setError(saveError instanceof DuplicateCategoryError ? 'Bộ sưu tập này đã có rồi.' : saveError instanceof Error ? saveError.message : 'Chưa lưu được bộ sưu tập.')
    }
  }

  const deleteCategory = (category: ArchiveCategory) => {
    const count = items.filter((item) => item.categoryId === category.id).length
    const message = count
      ? `Xóa danh mục “${category.name}”? ${count} mục bên trong sẽ vẫn được giữ lại, chỉ bỏ liên kết danh mục.`
      : `Xóa danh mục “${category.name}”?`
    modals.openConfirmModal({
      title: 'Xóa bộ sưu tập này?',
      children: <Text>{message}</Text>,
      labels: { confirm: 'Xóa bộ sưu tập', cancel: 'Giữ lại' },
      confirmProps: { color: 'red' },
      onConfirm: () => {
        if (!category.id) return
        void deleteCategoryKeepItems(category.id).then(() => onMessage('Đã xóa bộ sưu tập. Nội dung vẫn còn trong kho.')).catch(() => onMessage('Chưa xóa được bộ sưu tập. Hãy thử lại.'))
      },
    })
  }

  const ordered = [...categories].sort((a, b) => a.name.localeCompare(b.name, 'vi', { sensitivity: 'base' }))

  return (
    <div className={styles.page}>
      <div className={styles.heading}>
        <Title order={1}>Bộ sưu tập</Title>
        <Button className={styles.desktopCreate} leftSection={<IconPlus size={18} />} onClick={openCreate}>Tạo bộ sưu tập</Button>
      </div>
      {ordered.length ? <Stack gap="sm">
        {ordered.map((category) => {
          const count = items.filter((item) => item.categoryId === category.id).length
          return <div key={category.id} className={styles.categoryRow}>
            <button type="button" className={styles.browseButton} onClick={() => onBrowse(category)}>
              <span className={styles.categoryIcon}><IconBook2 size={21} stroke={1.8} /></span>
              <span className={styles.categoryCopy}><strong>{category.name}</strong><small>{count} nội dung</small></span>
              <IconChevronRight size={19} className={styles.chevron} />
            </button>
            <div className={styles.rowActions}>
              <Menu position="bottom-end" shadow="menu" withinPortal>
                <Menu.Target><ActionIcon aria-label={`Thao tác với danh mục ${category.name}`} variant="subtle"><IconDotsVertical size={19} /></ActionIcon></Menu.Target>
                <Menu.Dropdown>
                  <Menu.Item leftSection={<IconEdit size={17} />} onClick={() => { setEditing(category); setName(category.name); setError(''); setOpened(true) }}>Đổi tên</Menu.Item>
                  <Menu.Item color="red" leftSection={<IconTrash size={17} />} onClick={() => void deleteCategory(category)}>Xóa bộ sưu tập</Menu.Item>
                </Menu.Dropdown>
              </Menu>
            </div>
          </div>
        })}
      </Stack> : <div className={styles.emptyState}>
        <span><IconBook2 size={24} /></span>
        <Title order={3}>Chưa có bộ sưu tập</Title>
        <Text>Bộ sưu tập mẹ tạo sẽ xuất hiện ở đây.</Text>
      </div>}

      <Affix className={styles.mobileFab} position={{ bottom: 76, right: 20 }}>
        <ActionIcon size={56} radius="xl" variant="filled" color="forest" aria-label="Tạo bộ sưu tập" onClick={openCreate}>
          <IconPlus size={24} stroke={2} />
        </ActionIcon>
      </Affix>

      <Modal opened={opened} onClose={() => setOpened(false)} title={editing ? 'Đổi tên bộ sưu tập' : 'Tạo bộ sưu tập'} size="sm">
        <Stack gap="md">
          <TextInput label="Tên bộ sưu tập" placeholder="Ví dụ: Món ăn mẹ thích" value={name} onChange={(event) => setName(event.currentTarget.value)} onKeyDown={(event) => { if (event.key === 'Enter') void saveCategory() }} error={error || undefined} autoFocus />
          <Group justify="flex-end"><Button variant="subtle" color="forest" onClick={() => setOpened(false)}>Hủy</Button><Button onClick={() => void saveCategory()}>{editing ? 'Lưu tên mới' : 'Tạo bộ sưu tập'}</Button></Group>
        </Stack>
      </Modal>
    </div>
  )
}

