import { useEffect, useRef, useState } from 'react'
import { Button, Group, Paper, Text, Title } from '@mantine/core'
import { modals } from '@mantine/modals'
import { IconDownload, IconDeviceMobile, IconFileImport, IconShieldCheck } from '@tabler/icons-react'
import type { AppPreferences } from '../db/types'
import type { NoticeKind } from '../app/notify'
import { db } from '../db/database'
import { readAndReplaceBackup, saveBackupFile } from '../data/backup'
import styles from './SettingsPage.module.css'

interface SettingsPageProps {
  preferences?: AppPreferences
  onMessage: (message: string, kind?: NoticeKind) => void
}

function formatBytes(bytes?: number): string {
  if (bytes === undefined) return 'Chưa có thông tin'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatDate(timestamp: number | null | undefined): string {
  if (!timestamp) return 'Chưa sao lưu lần nào'
  return new Intl.DateTimeFormat('vi-VN', { dateStyle: 'long', timeStyle: 'short' }).format(timestamp)
}

export function SettingsPage({ preferences, onMessage }: SettingsPageProps) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [storage, setStorage] = useState<{ usage?: number; quota?: number; persistent?: boolean }>({})
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let active = true
    const readStorage = async () => {
      try {
        const estimate = await navigator.storage?.estimate()
        const persistent = await navigator.storage?.persisted?.()
        if (active) setStorage({ usage: estimate?.usage, quota: estimate?.quota, persistent })
      } catch {
        if (active) setStorage({})
      }
    }
    void readStorage()
    return () => { active = false }
  }, [])

  const exportData = async () => {
    setBusy(true)
    try {
      await saveBackupFile()
      onMessage('Đã tạo tệp sao lưu JSON.')
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      onMessage('Chưa tạo được tệp sao lưu. Hãy thử lại nhé.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const replaceData = async (file: File) => {
    setBusy(true)
    try {
      const result = await readAndReplaceBackup(file)
      onMessage(`Đã khôi phục ${result.itemCount} nội dung và ${result.categoryCount} danh mục.`)
    } catch (error) {
      onMessage(error instanceof Error ? error.message : 'Không đọc được tệp sao lưu.', 'error')
    } finally {
      setBusy(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  const importData = async (file?: File) => {
    if (!file) return
    const [itemCount, categoryCount] = await Promise.all([db.items.count(), db.categories.count()])
    if (itemCount || categoryCount) {
      modals.openConfirmModal({
        title: 'Thay dữ liệu hiện có?',
        children: <Text>Khôi phục sẽ thay toàn bộ nội dung và danh mục trên thiết bị này. Hãy xuất bản sao lưu hiện tại nếu mẹ muốn giữ lại.</Text>,
        labels: { confirm: 'Khôi phục dữ liệu', cancel: 'Giữ lại' },
        confirmProps: { color: 'red' },
        onConfirm: () => { void replaceData(file) },
        onCancel: () => { if (fileInput.current) fileInput.current.value = '' },
      })
      return
    }
    await replaceData(file)
  }

  const requestPersistence = async () => {
    if (!navigator.storage?.persist) {
      onMessage('Trình duyệt này chưa hỗ trợ yêu cầu giữ dữ liệu lâu dài.', 'info')
      return
    }
    const persisted = await navigator.storage.persist()
    setStorage((current) => ({ ...current, persistent: persisted }))
    onMessage(persisted ? 'Trình duyệt đã bật chế độ giữ dữ liệu lâu dài.' : 'Trình duyệt chưa cấp quyền giữ dữ liệu lâu dài. Hãy sao lưu thường xuyên.', persisted ? 'success' : 'info')
  }

  const percentUsed = storage.usage && storage.quota ? Math.min(100, (storage.usage / storage.quota) * 100) : 0

  return (
    <div className={styles.page}>
      <div className={styles.heading}><Title order={1}>Cài đặt</Title></div>

      <section className={styles.section} aria-labelledby="backup-title">
        <Title id="backup-title" order={2}>Sao lưu và khôi phục</Title>
        <Text className={styles.sectionText}>Tạo một tệp JSON để lưu ở ứng dụng Tệp, máy tính hoặc ổ đĩa riêng của gia đình.</Text>
        <Paper className={styles.backupPanel}>
          <div><strong>Bản sao lưu gần nhất</strong><span>{formatDate(preferences?.lastExportAt)}</span></div>
          <Group gap="sm" className={styles.backupActions}>
            <Button variant="filled" color="forest" className={styles.exportButton} leftSection={<IconDownload size={18} />} onClick={() => void exportData()} loading={busy}>Xuất dữ liệu</Button>
            <Button variant="light" color="forest" className={styles.importButton} leftSection={<IconFileImport size={18} />} onClick={() => fileInput.current?.click()} disabled={busy}>Nhập bản sao lưu</Button>
          </Group>
          <input ref={fileInput} type="file" accept="application/json,.json" className={styles.fileInput} aria-label="Chọn tệp sao lưu JSON" onChange={(event) => void importData(event.currentTarget.files?.[0])} />
        </Paper>
        <ul className={styles.instructions}>
          <li>Nên xuất bản sao lưu định kỳ và lưu ở nơi mẹ có thể tìm lại.</li>
          <li>Nhập bản sao lưu sẽ thay toàn bộ dữ liệu hiện có; ứng dụng sẽ hỏi xác nhận trước khi thay.</li>
          <li>Chỉ nhận bản sao lưu JSON của Kho của mẹ có phiên bản được hỗ trợ.</li>
        </ul>
      </section>

      <section className={styles.section} aria-labelledby="storage-title">
        <Title id="storage-title" order={2}>Dữ liệu trên thiết bị</Title>
        <Text className={styles.sectionText}>Nội dung được lưu trong IndexedDB của trình duyệt này. Dữ liệu không tự động sao lưu lên iCloud.</Text>
        <Paper className={styles.storagePanel}>
          <div className={styles.storageHeader}><span><IconShieldCheck size={19} /> Đang lưu cục bộ</span><span>{formatBytes(storage.usage)} / {formatBytes(storage.quota)}</span></div>
          <div className={styles.storageTrack} role="progressbar" aria-label="Dung lượng đã sử dụng" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(percentUsed)}><span style={{ width: `${percentUsed}%` }} /></div>
          <Text className={styles.storageStatus}>{storage.persistent ? 'Trình duyệt đã cấp chế độ lưu trữ lâu dài.' : 'Trình duyệt có thể xóa dữ liệu khi thiếu dung lượng hoặc người dùng xóa dữ liệu trang web.'}</Text>
          {!storage.persistent && <Button variant="subtle" color="forest" onClick={() => void requestPersistence()}>Yêu cầu giữ dữ liệu lâu dài</Button>}
        </Paper>
        <Text className={styles.warning}>Bộ nhớ trình duyệt không được bảo đảm là vĩnh viễn. Hãy giữ bản sao lưu bên ngoài thiết bị.</Text>
      </section>

      <section className={styles.section} aria-labelledby="install-title">
        <Title id="install-title" order={2}>Dùng trên iPhone</Title>
        <Paper className={styles.installPanel}>
          <span className={styles.installIcon}><IconDeviceMobile size={22} /></span>
          <div>
            <strong>Cài Kho của mẹ lên Màn hình chính</strong>
            <ol>
              <li>Mở trang này trong Safari.</li>
              <li>Chạm nút Chia sẻ ở thanh công cụ Safari.</li>
              <li>Chọn “Thêm vào Màn hình chính”, rồi chạm “Thêm”.</li>
            </ol>
            <Text>Sau khi mở từ biểu tượng, ứng dụng có thể dùng vỏ giao diện đã lưu để mở khi không có mạng. Video và thông tin mới từ trang web cần Internet.</Text>
          </div>
        </Paper>
      </section>

      <section className={styles.section} aria-labelledby="version-title">
        <Title id="version-title" order={2}>Ứng dụng</Title>
        <Paper className={styles.versionPanel}><span>Kho của mẹ</span><span>Phiên bản {import.meta.env.VITE_APP_VERSION}</span></Paper>
      </section>
    </div>
  )
}

