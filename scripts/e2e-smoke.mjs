import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

const baseUrl = process.env.BASE_URL ?? 'http://127.0.0.1:4173'
const outputDirectory = process.env.UI_REVIEW_DIR ?? '/tmp/mom-storage-ui-review'
const widths = [320, 375, 390, 430]
const errors = []

await mkdir(outputDirectory, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ?? '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
})

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 960 }, acceptDownloads: true })
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  page.on('pageerror', (error) => errors.push(error.message))
  const nativeDialogs = []
  page.on('dialog', async (dialog) => { nativeDialogs.push(dialog.type()); await dialog.dismiss() })

  await page.route('https://www.youtube.com/oembed*', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ title: 'Bài hát mẹ thích', author_name: 'Kênh gia đình', thumbnail_url: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg' }),
  }))
  await page.route('https://i.ytimg.com/**', (route) => route.fulfill({
    status: 200,
    contentType: 'image/png',
    body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p7sAAAAASUVORK5CYII=', 'base64'),
  }))
  await page.route('https://www.youtube-nocookie.com/embed/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>Mock player</title>' }))
  await page.route('https://drive.google.com/file/d/**/preview', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>Mock Drive preview</title>' }))
  await page.route('https://example.org/**', (route) => route.abort())

  const assertNoHorizontalOverflow = async (width) => {
    const dimensions = await page.evaluate(() => ({ viewport: window.innerWidth, document: document.documentElement.scrollWidth }))
    assert.ok(dimensions.document <= dimensions.viewport, `${width}px wide view overflowed: ${JSON.stringify(dimensions)}`)
  }
  const screenshot = async (name) => page.screenshot({ path: join(outputDirectory, `${name}.png`), fullPage: true, animations: 'disabled' })
  const openAddChoice = async () => {
    await page.getByRole('button', { name: 'Thêm nội dung' }).click()
    await page.getByText('Mẹ muốn lưu điều gì?').waitFor()
  }
  const openLinkForm = async () => {
    await openAddChoice()
    await page.getByRole('button', { name: /Lưu đường dẫn/ }).click()
    await page.getByRole('textbox', { name: 'Liên kết' }).waitFor()
  }
  const saveLink = async (url, categoryName) => {
    await openLinkForm()
    await page.getByRole('textbox', { name: 'Liên kết' }).fill(url)
    if (url.includes('youtu.be')) await page.getByText('Bài hát mẹ thích').waitFor()
    if (categoryName) {
      const categorySelect = page.getByRole('combobox', { name: 'Bộ sưu tập' })
      await categorySelect.click()
      await page.getByRole('option', { name: categoryName }).click()
    }
    await page.getByRole('button', { name: 'Lưu vào kho' }).click()
  }
  const visibleNavigationCount = async () => page.getByRole('navigation', { name: 'Điều hướng chính' }).evaluateAll((nodes) => nodes.filter((node) => getComputedStyle(node).display !== 'none').length)
  const navButton = (label) => page.locator('nav[aria-label="Điều hướng chính"]:visible').last().getByRole('button', { name: label, exact: true })

  await page.goto(baseUrl, { waitUntil: 'networkidle' })
  await page.getByRole('textbox', { name: 'Tìm trong thư viện' }).waitFor()
  assert.equal(await page.getByRole('heading', { name: 'Thư viện', level: 1 }).count(), 0, 'Library home should not repeat the navigation heading')
  const visibleAddActionCount = async () => page.getByRole('button', { name: 'Thêm nội dung' }).evaluateAll((nodes) => nodes.filter((node) => {
    const rect = node.getBoundingClientRect()
    return rect.width > 0 && rect.height > 0 && getComputedStyle(node).visibility !== 'hidden'
  }).length)
  assert.equal(await visibleAddActionCount(), 1, 'Library should have exactly one visible add action')
  assert.equal(await visibleNavigationCount(), 1, 'Only one navigation pattern should be visible')
  await screenshot('01-library-desktop-empty')

  await openAddChoice()
  await screenshot('add-choice-desktop')
  await page.getByRole('button', { name: /Lưu đường dẫn/ }).click()
  await screenshot('add-link-desktop')
  await page.getByRole('dialog', { name: 'Lưu đường dẫn' }).getByRole('button', { name: 'Đóng' }).click()

  for (const width of widths) {
    await page.setViewportSize({ width, height: 844 })
    await page.waitForTimeout(80)
    await assertNoHorizontalOverflow(width)
    assert.equal(await visibleNavigationCount(), 1, `${width}px view should show exactly one navigation pattern`)
    assert.equal(await visibleAddActionCount(), 1, `${width}px library should have exactly one visible add action`)
    await screenshot(`library-empty-${width}`)
  }

  await page.setViewportSize({ width: 1440, height: 960 })
  for (const [label, heading] of [['Bộ sưu tập', 'Bộ sưu tập'], ['Yêu thích', 'Yêu thích'], ['Cài đặt', 'Cài đặt']]) {
    await page.getByRole('button', { name: label }).click()
    if (label === 'Yêu thích') {
      assert.equal(await page.getByRole('heading', { name: heading, level: 1 }).count(), 0, 'Favorites should not repeat the active navigation label')
    } else {
      await page.getByRole('heading', { name: heading, level: 1 }).waitFor()
    }
    await assertNoHorizontalOverflow(1440)
    await screenshot(`page-${label.toLowerCase().replaceAll(' ', '-')}-desktop`)
  }

  for (const width of widths) {
    await page.setViewportSize({ width, height: 844 })
    for (const [label, heading] of [['Bộ sưu tập', 'Bộ sưu tập'], ['Yêu thích', 'Yêu thích'], ['Cài đặt', 'Cài đặt']]) {
      await page.getByRole('button', { name: label }).click()
      if (label === 'Yêu thích') {
        assert.equal(await page.getByRole('heading', { name: heading, level: 1 }).count(), 0, 'Favorites should not repeat the active navigation label')
      } else {
        await page.getByRole('heading', { name: heading, level: 1 }).waitFor()
      }
      await assertNoHorizontalOverflow(width)
      assert.equal(await visibleNavigationCount(), 1, `${width}px ${heading} view should show one navigation pattern`)
    }
  }

  await page.setViewportSize({ width: 390, height: 844 })
  await navButton('Bộ sưu tập').click()
  await page.getByRole('heading', { name: 'Chưa có bộ sưu tập' }).waitFor()
  assert.equal(await page.getByRole('button', { name: 'Tạo bộ sưu tập' }).count(), 1, 'Collection empty state must not repeat the create action')
  await screenshot('categories-empty-mobile')
  await page.getByRole('button', { name: 'Tạo bộ sưu tập' }).click()
  await page.getByRole('textbox', { name: 'Tên bộ sưu tập' }).fill('Gia đình')
  await page.getByRole('dialog').getByRole('button', { name: 'Tạo bộ sưu tập' }).click()
  await page.getByText('Gia đình').waitFor()

  await navButton('Thư viện').click()
  await saveLink('https://youtu.be/dQw4w9WgXcQ', 'Gia đình')
  await page.getByRole('button', { name: 'Mở Bài hát mẹ thích' }).waitFor()
  assert.equal(await page.getByTestId('library-item-thumbnail').locator('img').count(), 1, 'YouTube row should show its generated thumbnail')
  await screenshot('youtube-card-mobile')

  await page.getByRole('button', { name: 'Mở Bài hát mẹ thích' }).click()
  await page.locator('iframe').waitFor()
  assert.match(await page.locator('iframe').getAttribute('src'), /youtube-nocookie\.com\/embed\/dQw4w9WgXcQ/)
  await screenshot('video-view-mobile')
  await page.getByRole('button', { name: 'Quay lại' }).click()

  await page.getByRole('button', { name: 'Tùy chọn Bài hát mẹ thích' }).click()
  await page.getByRole('menuitem', { name: 'Sửa nội dung' }).click()
  await page.getByRole('textbox', { name: 'Tên nội dung' }).fill('Bài hát mẹ và con')
  await page.getByRole('button', { name: 'Lưu thay đổi' }).click()
  await page.getByRole('button', { name: 'Mở Bài hát mẹ và con' }).waitFor()

  await openLinkForm()
  await page.getByRole('textbox', { name: 'Liên kết' }).fill('https://youtu.be/dQw4w9WgXcQ')
  await page.getByRole('button', { name: 'Lưu vào kho' }).click()
  await page.getByText('Liên kết này đã có trong kho.').waitFor()
  await page.getByRole('button', { name: 'Mở nội dung đã có' }).click()
  await page.locator('iframe').waitFor()
  await page.getByRole('button', { name: 'Quay lại' }).click()

  await saveLink('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view')
  await page.getByRole('button', { name: 'Mở Video trên Google Drive' }).waitFor()
  await page.getByRole('button', { name: 'Mở Video trên Google Drive' }).click()
  assert.match(await page.locator('iframe').getAttribute('src'), /drive\.google\.com\/file\/d\/1AbCdEfGhIjKlMnOpQrStUvWxYz\/preview/)
  await page.getByRole('button', { name: 'Quay lại' }).click()

  await saveLink('https://example.org/garden')
  await page.getByRole('button', { name: 'Mở example.org' }).waitFor()

  await openAddChoice()
  await page.getByRole('button', { name: /Viết ghi chú/ }).click()
  await page.getByRole('textbox', { name: 'Tiêu đề ghi chú' }).fill('Bữa cơm sum vầy')
  const editor = page.locator('.ProseMirror').first()
  await page.setViewportSize({ width: 1440, height: 900 })
  assert.equal(await page.getByRole('navigation', { name: 'Điều hướng chính' }).count(), 0, 'Note editor should hide application navigation')
  await assertNoHorizontalOverflow(1440)
  await screenshot('note-editor-desktop')
  for (const width of widths) {
    await page.setViewportSize({ width, height: 844 })
    await assertNoHorizontalOverflow(width)
    assert.equal(await page.getByRole('navigation', { name: 'Điều hướng chính' }).count(), 0, `${width}px note editor should hide application navigation`)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await editor.click()
  await editor.fill('Món gà kho mẹ nấu vào chủ nhật.')
  await page.getByRole('status').filter({ hasText: 'Đã lưu' }).waitFor()
  await editor.press('Control+A')
  await page.getByRole('button', { name: 'Kiểu đoạn văn' }).click()
  await page.getByRole('menuitem', { name: 'Tiêu đề 2' }).click()
  await editor.press('Control+A')
  await page.getByRole('toolbar', { name: 'Định dạng vùng chọn' }).waitFor()
  await page.getByRole('button', { name: 'Chữ đậm' }).last().click()
  await page.getByRole('status').filter({ hasText: 'Đã lưu' }).waitFor()
  await editor.press('Control+A')
  await page.getByRole('button', { name: 'Thêm liên kết vào vùng chọn' }).click()
  await page.getByRole('textbox', { name: 'Văn bản hiển thị' }).fill('Món gà kho')
  await page.getByRole('textbox', { name: 'Địa chỉ liên kết' }).fill('https://example.org/recipe')
  await page.getByRole('button', { name: 'Áp dụng' }).click()
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await editor.locator('a').waitFor()
  await editor.locator('a').click()
  await page.getByRole('button', { name: 'Chỉnh sửa' }).click()
  await page.getByRole('textbox', { name: 'Địa chỉ liên kết' }).fill('https://example.org/recipe-updated')
  await page.getByRole('button', { name: 'Áp dụng' }).click()
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await editor.locator('a').click()
  await page.getByRole('button', { name: 'Gỡ liên kết' }).click()
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  assert.equal(await editor.locator('a').count(), 0, 'Removing a link should keep its text and remove its mark')

  await editor.evaluate((element) => {
    const transfer = new DataTransfer()
    transfer.setData('text/plain', 'https://youtu.be/dQw4w9WgXcQ')
    element.dispatchEvent(new ClipboardEvent('paste', { clipboardData: transfer, bubbles: true, cancelable: true }))
  })
  await page.getByText('Chọn cách hiển thị').waitFor()
  await page.getByRole('button', { name: 'Thẻ xem trước' }).click()
  await page.locator('.archiveCardNode').waitFor()
  await page.getByRole('status').filter({ hasText: 'Đã lưu' }).waitFor()

  const storedMarkdown = await page.evaluate(async () => new Promise((resolve, reject) => {
    const request = indexedDB.open('kho-cua-me')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const transaction = request.result.transaction('items', 'readonly')
      const items = transaction.objectStore('items').getAll()
      items.onsuccess = () => resolve(items.result.find((item) => item.title === 'Bữa cơm sum vầy')?.markdown ?? '')
      items.onerror = () => reject(items.error)
    }
  }))
  assert.match(storedMarkdown, /archive-card/, 'Rich URL card should serialize into Markdown')
  assert.match(storedMarkdown, /youtu\.be\/dQw4w9WgXcQ/, 'Rich card Markdown should preserve its original URL')
  assert.doesNotMatch(storedMarkdown.replace(/::archive-card\{[^}]*\}/g, ''), /youtu\.be/, 'Smart paste should not also insert a raw URL next to its card')
  await screenshot('note-editor-mobile')
  await page.getByRole('button', { name: 'Quay lại thư viện' }).click()
  await page.getByRole('button', { name: 'Mở Bữa cơm sum vầy' }).waitFor()
  const noteCard = page.getByTestId(/library-item-/).filter({ hasText: 'Bữa cơm sum vầy' }).first()
  assert.equal(await noteCard.getByTestId('library-item-thumbnail').locator('img').count(), 0, 'Notes should not request a media thumbnail')
  await noteCard.getByText('Bài hát mẹ thích').waitFor()
  assert.equal(await noteCard.getByText(/::archive-card/).count(), 0, 'Note preview should show readable text instead of Markdown directives')
  await screenshot('note-card-mobile')
  await page.getByRole('button', { name: 'Mở Bữa cơm sum vầy' }).click()
  await page.locator('.archiveCardNode').waitFor()
  await page.getByRole('button', { name: 'Tùy chọn Bài hát mẹ thích' }).click()
  await page.getByRole('button', { name: 'Chuyển thành video nhúng' }).click()
  await page.getByRole('button', { name: /^Phát .* trong ghi chú$/ }).click()
  await page.locator('.archiveCardNode iframe').waitFor()
  await page.getByRole('button', { name: 'Quay lại thư viện' }).click()
  await page.getByRole('button', { name: 'Mở Bữa cơm sum vầy' }).click()
  await page.locator('.archiveCardNode').waitFor()
  await page.getByRole('button', { name: 'Tùy chọn Bài hát mẹ thích' }).click()
  await page.getByRole('button', { name: 'Chuyển thành thẻ xem trước' }).click()
  await page.getByRole('button', { name: 'Tùy chọn ghi chú' }).click()
  const markdownDownloadPromise = page.waitForEvent('download')
  await page.getByRole('menuitem', { name: 'Xuất Markdown' }).click()
  const markdownDownload = await markdownDownloadPromise
  const markdownFile = await markdownDownload.path()
  assert.ok(markdownFile)
  const exportedNote = await readFile(markdownFile, 'utf8')
  assert.match(exportedNote, /archive-card/)
  assert.match(exportedNote, /youtu\.be\/dQw4w9WgXcQ/)

  await page.getByRole('button', { name: 'Tùy chọn ghi chú' }).click()
  await page.getByRole('menuitem', { name: 'Đọc ghi chú' }).click()
  await page.getByTestId('note-reading-content').waitFor()
  assert.equal(await page.getByTestId('note-reading-content').locator('iframe').count(), 0, 'Markdown reader should not mount video iframes for a bookmark card')
  await page.getByTestId('note-reading-content').getByText('Bài hát mẹ thích').waitFor()
  await page.getByRole('button', { name: 'Tùy chọn ghi chú' }).click()
  await page.getByRole('menuitem', { name: 'Chỉnh sửa ghi chú' }).click()
  await page.locator('.ProseMirror').waitFor({ state: 'visible' })
  await page.getByRole('button', { name: 'Quay lại thư viện' }).click()

  await page.getByRole('button', { name: 'Tùy chọn Bài hát mẹ và con' }).click()
  await page.getByRole('menuitem', { name: 'Thêm vào yêu thích' }).click()
  await page.getByText('Đã thêm vào yêu thích.').waitFor()
  assert.equal(await page.locator('.mantine-Notifications-root[data-position="top-right"]').boundingBox().then((box) => box?.height), 0, 'Inactive notification roots must not block interactions')
  assert.equal(await page.locator('.mantine-Notification-closeButton').count(), 1, 'A visible notification should have exactly one close control')
  const notificationBox = await page.locator('.mantine-Notification-root').last().boundingBox()
  const addFabBox = await page.getByRole('button', { name: 'Thêm nội dung' }).boundingBox()
  assert.ok(notificationBox && addFabBox, 'Success notification and add FAB should be visible on the library')
  assert.ok(notificationBox.x + notificationBox.width <= addFabBox.x || notificationBox.y + notificationBox.height <= addFabBox.y || notificationBox.x >= addFabBox.x + addFabBox.width, 'Notifications should not cover the add FAB')
  await screenshot('notification-mobile')

  await navButton('Yêu thích').click()
  await page.waitForURL('**/favorites')
  await page.getByRole('button', { name: 'Mở Bài hát mẹ và con' }).waitFor()
  await navButton('Thư viện').click()
  await page.getByRole('textbox', { name: 'Tìm trong thư viện' }).fill('Bữa cơm')
  await page.getByRole('button', { name: 'Mở Bữa cơm sum vầy' }).waitFor()
  assert.equal(await page.getByRole('button', { name: 'Mở Bài hát mẹ và con' }).count(), 0, 'Search should filter saved content')
  await page.getByRole('textbox', { name: 'Tìm trong thư viện' }).fill('')

  await navButton('Bộ sưu tập').click()
  await page.getByRole('button', { name: /Gia đình 1 nội dung/ }).click()
  await page.getByRole('heading', { name: 'Gia đình', level: 1 }).waitFor()
  await page.getByRole('button', { name: 'Mở Bài hát mẹ và con' }).waitFor()
  await screenshot('category-filter-mobile')

  await navButton('Thư viện').click()
  await page.getByRole('button', { name: 'Xem tất cả' }).last().click()
  await page.getByRole('button', { name: /Mở bộ lọc/ }).click()
  await page.getByRole('combobox', { name: 'Sắp xếp nội dung' }).waitFor()
  await page.keyboard.press('Escape')
  await navButton('Bộ sưu tập').click()
  await navButton('Thư viện').click()
  await page.getByRole('button', { name: 'Tùy chọn example.org' }).click()
  await page.getByRole('menuitem', { name: 'Xóa khỏi kho' }).click()
  await page.getByRole('dialog', { name: 'Xóa nội dung này?' }).waitFor()
  await page.getByRole('dialog').getByRole('button', { name: 'Xóa' }).click()
  await page.getByRole('button', { name: 'Mở example.org' }).waitFor({ state: 'detached' })

  await navButton('Cài đặt').click()
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Xuất dữ liệu' }).click()
  const download = await downloadPromise
  const backupPath = await download.path()
  assert.ok(backupPath, 'Backup should be downloaded')
  const activeNoticeClose = page.locator('.mantine-Notification-closeButton')
  if (await activeNoticeClose.count()) await activeNoticeClose.first().click()
  await page.locator('input[type="file"]').setInputFiles(backupPath)
  await page.getByRole('dialog', { name: 'Thay dữ liệu hiện có?' }).waitFor()
  await page.getByRole('dialog').getByRole('button', { name: 'Khôi phục dữ liệu' }).click()
  await page.getByText(/Đã khôi phục/).waitFor()
  await navButton('Thư viện').click()
  await page.getByRole('button', { name: 'Mở Bữa cơm sum vầy' }).waitFor()
  await page.reload({ waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Mở Bữa cơm sum vầy' }).waitFor()
  await page.getByRole('button', { name: 'Mở Bài hát mẹ và con' }).waitFor()

  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Mở Bữa cơm sum vầy' }).waitFor()
  await page.getByRole('button', { name: 'Mở Bài hát mẹ và con' }).waitFor()
  await screenshot('offline-library-mobile')
  await context.setOffline(false)

  assert.deepEqual(nativeDialogs, [], `Native browser dialogs remain: ${nativeDialogs.join(', ')}`)

  await page.setViewportSize({ width: 1440, height: 960 })
  await page.goto(baseUrl, { waitUntil: 'networkidle' })
  await page.getByRole('textbox', { name: 'Tìm trong thư viện' }).waitFor()
  await assertNoHorizontalOverflow(1440)
  await screenshot('library-filled-desktop')

  assert.deepEqual(errors, [], `Browser errors: ${errors.join('\n')}`)
  await context.close()
  console.log(JSON.stringify({ passed: true, viewportWidths: widths, screenshots: outputDirectory, coverage: ['empty states', 'responsive navigation', 'categories', 'YouTube preview and playback', 'Drive fallback playback', 'website fallback', 'content-first note editing', 'Markdown heading and bold formatting', 'link insertion, edit and removal', 'rich URL card serialization and reload', 'Markdown export and read mode', 'lazy embedded media playback', 'note card text preview without thumbnail', 'search and favorites', 'duplicate handling', 'edit and delete', 'backup export and import', 'reload persistence', 'offline local content', 'no native browser dialogs'] }, null, 2))
} finally {
  await browser.close()
}
