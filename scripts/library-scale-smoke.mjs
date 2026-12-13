import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

const baseUrl = process.env.BASE_URL ?? 'http://127.0.0.1:4173'
const outputDirectory = process.env.UI_REVIEW_DIR ?? '/tmp/mom-storage-library-review'
const widths = [320, 375, 390, 430, 1440]
const fixtureSizes = [0, 10, 54, 100, 500, 1000]
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ?? '/usr/bin/google-chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
})

await mkdir(outputDirectory, { recursive: true })

try {
  // This fresh browser context owns a separate IndexedDB origin and never touches the user's profile.
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.route('https://thumb.local/**', (route) => route.request().url().endsWith('/missing.png')
    ? route.abort()
    : route.fulfill({ status: 200, contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p7sAAAAASUVORK5CYII=', 'base64') }))
  await page.addInitScript(() => {
    if (localStorage.getItem('mom-storage-library-view') === null) localStorage.setItem('mom-storage-library-view', 'list')
  })

  await page.goto(baseUrl, { waitUntil: 'networkidle' })
  await page.getByRole('textbox', { name: 'Tìm trong thư viện' }).waitFor()

  const seedFixture = async (count) => page.evaluate(async (itemCount) => new Promise((resolve, reject) => {
    const request = indexedDB.open('kho-cua-me')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const database = request.result
      const categoryCount = itemCount >= 100 ? 8 : itemCount >= 54 ? 2 : itemCount > 0 ? 1 : 0
      const categoryNames = Array.from({ length: categoryCount }, (_, index) => index === 0 ? 'Món ăn' : index === 1 ? 'Gia đình' : `Ký ức ${index + 1}`)
      const transaction = database.transaction(['items', 'categories'], 'readwrite')
      const itemStore = transaction.objectStore('items')
      const categoryStore = transaction.objectStore('categories')
      itemStore.clear()
      categoryStore.clear()
      const categoryIds = []

      const addItems = () => {
        const types = ['youtube', 'drive', 'website', 'note']
        const baseTime = 1_700_000_000_000
        for (let index = 0; index < itemCount; index += 1) {
          const type = types[index % types.length]
          const uncategorized = itemCount >= 54 && index % 5 === 0
          const categoryId = uncategorized || categoryIds.length === 0 ? null : categoryIds[index % categoryIds.length]
          const title = index === 0 ? 'Nấu ăn' : index === 1 ? 'Nấu ăn cùng mẹ' : index === 2 ? 'Hoa lan trên ban công' : index === 3 ? 'Ghi chú có tiêu đề thật dài để kiểm tra cách ngắt dòng trên màn hình điện thoại hẹp' : type === 'note' ? `Ghi chú ${index}` : `Video gia đình ${index}`
          const thumbnailUrl = (type === 'youtube' || type === 'drive') && index % 2 === 0
            ? index === 8 ? 'https://thumb.local/missing.png' : `https://thumb.local/${index}.png`
            : null
          itemStore.add({
            type,
            title,
            description: index === 4 ? 'Thịt kho mẹ nấu vào ngày chủ nhật.' : '',
            url: index === 2 ? 'https://example.com/hoa-lan' : type === 'youtube' ? `https://youtu.be/video${index}` : type === 'drive' ? `https://drive.google.com/file/d/video${index}/view` : `https://example.com/muc-${index}`,
            normalizedUrl: `https://fixture.local/${index}`,
            providerId: `${type}-${index}`,
            thumbnailUrl,
            author: index === 5 ? 'Kênh gia đình chia sẻ những món ăn ngon và kỷ niệm dài' : type === 'youtube' ? 'Bếp nhà' : null,
            canonicalUrl: `https://fixture.local/${index}`,
            embedUrl: null,
            markdown: type === 'note' && index === 3 ? 'Mẹ nấu **thịt kho tàu** cho cả nhà.' : null,
            categoryId,
            favorite: index % 7 === 0,
            createdAt: baseTime + index,
            updatedAt: baseTime + index + (index % 3) * 1_000,
          })
        }
      }

      if (!categoryNames.length) addItems()
      else {
        let pending = categoryNames.length
        categoryNames.forEach((name, index) => {
          const categoryRequest = categoryStore.add({ name, normalizedName: name.toLocaleLowerCase('vi'), createdAt: 1_700_000_000_000, updatedAt: 1_700_000_000_000 })
          categoryRequest.onsuccess = () => {
            categoryIds[index] = categoryRequest.result
            pending -= 1
            if (pending === 0) addItems()
          }
          categoryRequest.onerror = () => reject(categoryRequest.error)
        })
      }

      transaction.oncomplete = () => {
        database.close()
        resolve(categoryIds)
      }
      transaction.onerror = () => reject(transaction.error)
      transaction.onabort = () => reject(transaction.error ?? new Error('Fixture transaction aborted'))
    }
  }), count)

  const visibleAddCount = async () => page.locator('button[aria-label="Thêm nội dung"], button:has-text("Thêm nội dung")').evaluateAll((nodes) => nodes.filter((node) => {
    const rect = node.getBoundingClientRect()
    return rect.width > 0 && rect.height > 0 && getComputedStyle(node).visibility !== 'hidden'
  }).length)
  const navButton = (label) => page.locator('nav[aria-label="Điều hướng chính"]:visible').last().getByRole('button', { name: label, exact: true })

  const assertNoHorizontalOverflow = async (width) => {
    const size = await page.evaluate(() => ({ viewport: window.innerWidth, document: document.documentElement.scrollWidth }))
    assert.ok(size.document <= size.viewport, `${width}px view overflowed horizontally: ${JSON.stringify(size)}`)
  }

  const assertMobileNavigation = async (width) => {
    const nav = page.locator('nav[aria-label="Điều hướng chính"]:visible').last()
    const before = await nav.locator('button').evaluateAll((nodes) => nodes.map((node) => {
      const rect = node.getBoundingClientRect()
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height }
    }))
    assert.equal(before.length, 4, `${width}px bottom navigation should show all destinations`)
    assert.ok(before.every((rect) => rect.width >= 44 && rect.height >= 44), `${width}px navigation targets should be at least 44px`)
    assert.equal(await nav.locator('button span').count(), 1, `${width}px bottom navigation should label only the active destination`)
    const initialLabelFits = await nav.locator('button[aria-current="page"] span').evaluate((label) => label.scrollWidth <= label.clientWidth)
    assert.ok(initialLabelFits, `${width}px active navigation label should not be visually clipped`)
    const collectionTab = nav.getByRole('button', { name: 'Bộ sưu tập' })
    await collectionTab.click()
    await page.waitForURL('**/collections/manage')
    const after = await nav.locator('button').evaluateAll((nodes) => nodes.map((node) => {
      const rect = node.getBoundingClientRect()
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height }
    }))
    assert.deepEqual(after, before, `${width}px bottom navigation targets must stay fixed while the active label changes`)
    assert.equal(await nav.locator('button span').count(), 1)
    const collectionLabelFits = await nav.locator('button[aria-current="page"] span').evaluate((label) => label.scrollWidth <= label.clientWidth)
    assert.ok(collectionLabelFits, `${width}px collection navigation label should not be visually clipped`)
    await nav.getByRole('button', { name: 'Thư viện' }).click()
    await page.waitForURL('**/')
    await page.getByRole('textbox', { name: 'Tìm trong thư viện' }).waitFor()
  }

  const readItems = () => page.evaluate(() => new Promise((resolve, reject) => {
    const request = indexedDB.open('kho-cua-me')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const database = request.result
      const transaction = database.transaction('items', 'readonly')
      const read = transaction.objectStore('items').getAll()
      read.onsuccess = () => { const value = read.result; database.close(); resolve(value) }
      read.onerror = () => reject(read.error)
    }
  }))

  const screenshots = []
  for (const count of fixtureSizes) {
    const categoryIds = await seedFixture(count)
    await page.evaluate(() => localStorage.setItem('mom-storage-library-view', 'list'))
    await page.goto(baseUrl, { waitUntil: 'networkidle' })
    await page.getByRole('textbox', { name: 'Tìm trong thư viện' }).waitFor()
    assert.equal(await page.getByRole('heading', { name: 'Thư viện', level: 1 }).count(), 0, 'Home should not duplicate the navigation label')
    assert.equal((await page.locator('article[data-testid^="library-item-"]').count()), Math.min(count, 5), 'Home should show at most five recent items')
    assert.ok(await page.locator('a[href^="/collections/"]').count() <= 4, 'Home should show at most four collections')
    assert.equal(await visibleAddCount(), 1, 'Home should expose exactly one visible add action')

    if (count === 0) {
      assert.equal(await page.locator('a[href^="/collections/"]').count(), 0, 'Empty fixture should not create synthetic collections')
      await navButton('Bộ sưu tập').click()
      await page.waitForURL('**/collections/manage')
      assert.equal(await page.getByRole('heading', { name: 'Chưa có bộ sưu tập' }).count(), 1)
      assert.equal(await page.getByRole('button', { name: 'Tạo bộ sưu tập' }).count(), 1, 'Collection manager should have one collection action')
      await page.getByRole('button', { name: 'Tạo bộ sưu tập' }).click()
      await page.getByRole('textbox', { name: 'Tên bộ sưu tập' }).fill('Món ăn mẹ thích')
      await page.getByRole('dialog').getByRole('button', { name: 'Tạo bộ sưu tập' }).click()
      await page.getByText('Món ăn mẹ thích').waitFor()
      continue
    }

    await page.getByRole('button', { name: 'Xem tất cả' }).first().click()
    await page.waitForURL('**/collections/manage')
    await assertNoHorizontalOverflow(390)
    const managerFab = page.getByRole('button', { name: 'Tạo bộ sưu tập' })
    const managerFabRect = await managerFab.boundingBox()
    assert.ok(managerFabRect && Math.abs(managerFabRect.width - 56) <= 1 && Math.abs(managerFabRect.height - 56) <= 1, 'Collection creation action should be a 56px floating button on mobile')
    await navButton('Thư viện').click()
    await page.waitForURL('**/')

    if (count === 10) {
      assert.equal(await page.locator('a[href^="/collections/"]').count(), 1, 'Single collection should use the full-width layout')
      const collectionLink = page.locator(`a[href="/collections/${categoryIds[0]}"]`)
      await collectionLink.click()
      await page.waitForURL(`**/collections/${categoryIds[0]}`)
      await page.getByRole('heading', { name: 'Món ăn', level: 1 }).waitFor()
      assert.equal(await page.getByText(/\d+ nội dung/).first().count(), 1, 'Collection page should show its actual item count')
      await page.goBack()
      await page.waitForURL('**/')
      await page.getByRole('textbox', { name: 'Tìm trong thư viện' }).waitFor()

      await page.getByRole('textbox', { name: 'Tìm trong thư viện' }).fill('nau an')
      const resultTitles = await page.locator('article[data-testid^="library-item-"] strong').allTextContents()
      assert.equal(resultTitles[0], 'Nấu ăn', 'Accent-insensitive search should rank exact title matches first')
      assert.equal(resultTitles[1], 'Nấu ăn cùng mẹ', 'Partial title matches should follow exact title matches')
    }

    if (count === 54) {
      await page.getByRole('textbox', { name: 'Tìm trong thư viện' }).fill('')
      await page.getByRole('button', { name: 'Xem tất cả' }).last().click()
      await page.waitForURL('**/library')
      await page.getByRole('button', { name: /Mở bộ lọc/ }).click()
      await page.getByRole('combobox', { name: 'Sắp xếp nội dung' }).click()
      await page.getByRole('option', { name: 'Tên A–Z' }).click()
      await page.getByRole('combobox', { name: 'Loại nội dung' }).click()
      await page.getByRole('option', { name: 'Ghi chú' }).click()
      await page.getByRole('button', { name: 'Đóng' }).click()
      await page.getByRole('button', { name: /Bộ lọc, 1 mục đang áp dụng/ }).waitFor()
      await page.getByRole('button', { name: /Bộ lọc, 1 mục đang áp dụng/ }).click()
      await page.getByRole('button', { name: 'Xóa bộ lọc' }).click()
      await page.getByRole('button', { name: 'Đóng' }).click()
      await navButton('Thư viện').click()
      await page.waitForURL('**/')
      await page.getByRole('textbox', { name: 'Tìm trong thư viện' }).fill('thit kho')
      await page.getByRole('button', { name: 'Mở Video gia đình 4' }).waitFor()

      await navButton('Thư viện').click()
      await page.waitForURL('**/')
      await page.getByRole('textbox', { name: 'Tìm trong thư viện' }).fill('')
      await page.getByRole('button', { name: 'Xem tất cả' }).last().click()
      await page.waitForURL('**/library')
      await page.getByRole('button', { name: 'Tùy chọn thư viện' }).click()
      await page.getByRole('menuitem', { name: 'Chọn nhiều' }).click()
      await page.getByRole('button', { name: 'Chọn tất cả (54)' }).click()
      await page.getByRole('button', { name: 'Chuyển bộ sưu tập' }).click()
      await page.getByRole('combobox', { name: 'Bộ sưu tập đích' }).click()
      await page.getByRole('option', { name: 'Gia đình' }).click()
      await page.getByRole('button', { name: 'Chuyển', exact: true }).click()
      await page.getByText('Đã chuyển 54 mục vào bộ sưu tập.').waitFor()
      let savedItems = await readItems()
      assert.equal(savedItems.length, 54)
      assert.ok(savedItems.every((item) => item.categoryId === categoryIds[1]), 'Bulk move should persist for every selected record')

      await page.getByRole('button', { name: 'Tùy chọn thư viện' }).click()
      await page.getByRole('menuitem', { name: 'Chọn nhiều' }).click()
      await page.getByRole('button', { name: 'Chọn tất cả (54)' }).click()
      await page.getByRole('button', { name: 'Thêm yêu thích' }).click()
      try {
        await page.getByText('Đã thêm 54 mục vào yêu thích.').waitFor({ timeout: 3_000 })
      } catch {
        const notice = await page.locator('.mantine-Notification-root').allTextContents()
        const favorites = (await readItems()).filter((item) => item.favorite).length
        throw new Error(`Bulk favorite result differed: notices=${JSON.stringify(notice)}, favoriteRecords=${favorites}`)
      }
      savedItems = await readItems()
      assert.ok(savedItems.every((item) => item.favorite), 'Bulk favorite action should persist after Dexie updates')

      await page.getByRole('button', { name: /Mở bộ lọc/ }).click()
      await page.getByRole('combobox', { name: 'Lọc theo loại nội dung' }).click()
      await page.getByRole('option', { name: 'Trang web' }).click()
      await page.getByRole('button', { name: 'Đóng' }).click()
      const websiteRows = await page.locator('article[data-testid^="library-item-"]').count()
      await page.getByRole('button', { name: 'Tùy chọn thư viện' }).click()
      await page.getByRole('menuitem', { name: 'Chọn nhiều' }).click()
      await page.getByRole('button', { name: `Chọn tất cả (${websiteRows})` }).click()
      await page.getByRole('button', { name: 'Xóa', exact: true }).click()
      await page.getByRole('dialog', { name: `Xóa ${websiteRows} mục đã chọn?` }).waitFor()
      await page.getByRole('dialog').getByRole('button', { name: `Xóa ${websiteRows} mục` }).click()
      await page.getByText(`Đã xóa ${websiteRows} mục khỏi thư viện.`).waitFor()
      savedItems = await readItems()
      assert.equal(savedItems.length, 54 - websiteRows, 'Bulk delete should remove only the filtered selected items')
    }

    if (count > 0) {
      await page.goto(`${baseUrl}/library`, { waitUntil: 'networkidle' })
      await page.getByRole('heading', { name: 'Tất cả nội dung' }).waitFor()
      const initialRowCount = await page.locator('article[data-testid^="library-item-"]').count()
      assert.equal(initialRowCount, Math.min(count, 40), `${count} records should mount in batches of at most 40 rows`)
      await page.getByText('Lưới', { exact: true }).click()
      await page.waitForFunction(() => localStorage.getItem('mom-storage-library-view') === 'grid')
      await page.reload({ waitUntil: 'networkidle' })
      await page.getByRole('heading', { name: 'Tất cả nội dung' }).waitFor()
      const first = await page.locator('article[data-testid^="library-item-"]').nth(0).boundingBox()
      const second = await page.locator('article[data-testid^="library-item-"]').nth(1).boundingBox()
      assert.ok(first && second && second.x > first.x && Math.abs(second.y - first.y) < 3, 'Grid preference should be restored after reload')
      await page.screenshot({ path: join(outputDirectory, `browse-grid-${count}.png`), fullPage: true, animations: 'disabled' })
      screenshots.push(`browse-grid-${count}.png`)

      await page.getByText('Danh sách', { exact: true }).click()
      await page.waitForFunction(() => localStorage.getItem('mom-storage-library-view') === 'list')
      const listRow = page.locator('article[data-testid^="library-item-"]').first()
      const thumbnail = listRow.getByTestId('library-item-thumbnail')
      const thumbnailBox = await thumbnail.boundingBox()
      if (thumbnailBox) assert.ok(Math.abs(thumbnailBox.width / thumbnailBox.height - 16 / 9) < 0.08, 'Media thumbnails should keep a 16:9 ratio')
      await assertNoHorizontalOverflow(390)
    }

    if (count === 1000) {
      await page.setViewportSize({ width: 390, height: 500 })
      await page.goto(baseUrl, { waitUntil: 'networkidle' })
      await page.getByRole('textbox', { name: 'Tìm trong thư viện' }).waitFor()
      const homeCollection = page.locator('a[href^="/collections/"]').first()
      await homeCollection.scrollIntoViewIfNeeded()
      const collectionPath = await homeCollection.getAttribute('href')
      const homeScroll = await page.evaluate(() => window.scrollY)
      await homeCollection.click()
      await page.waitForURL(`**${collectionPath}`)
      await page.goBack()
      await page.waitForURL('**/')
      await page.waitForTimeout(80)
      assert.ok(Math.abs(await page.evaluate(() => window.scrollY) - homeScroll) < 3, 'Browser back should restore the home browsing position')

      await page.goto(`${baseUrl}/library`, { waitUntil: 'networkidle' })
      await page.getByRole('heading', { name: 'Tất cả nội dung' }).waitFor()
      await page.evaluate(() => window.scrollTo(0, 500))
      const visibleNote = page.locator('article[data-testid^="library-item-"]').filter({ hasText: /Ghi chú/ }).first()
      await visibleNote.scrollIntoViewIfNeeded()
      const scrollBeforeNote = await page.evaluate(() => window.scrollY)
      await visibleNote.locator('button[aria-label^="Mở "]').click()
      await page.getByRole('textbox', { name: 'Tiêu đề ghi chú' }).waitFor()
      const typography = await page.evaluate(async () => {
        await document.fonts.ready
        const title = document.querySelector('textarea[aria-label="Tiêu đề ghi chú"]')
        const body = document.body
        return {
          headingFont: title ? getComputedStyle(title).fontFamily : '',
          bodyFont: getComputedStyle(body).fontFamily,
          loraLoaded: document.fonts.check('600 32px "Lora"', 'Nấu ăn'),
          bodyFontLoaded: document.fonts.check('400 16px "Be Vietnam Pro"', 'Thịt kho'),
          headingFontLoaded: document.fonts.check('600 20px "Geist Variable"', 'Bộ sưu tập'),
        }
      })
      assert.match(typography.headingFont, /Lora/i, 'Note title should use Lora')
      assert.match(typography.bodyFont, /Be Vietnam Pro/i, 'Body text should use Be Vietnam Pro')
      assert.ok(typography.loraLoaded && typography.bodyFontLoaded && typography.headingFontLoaded, `Vietnamese font families should load: ${JSON.stringify(typography)}`)
      await page.getByRole('button', { name: 'Quay lại thư viện' }).click()
      await page.waitForTimeout(80)
      assert.ok(Math.abs(await page.evaluate(() => window.scrollY) - scrollBeforeNote) < 3, 'Closing a note should restore the browsing position')

      await page.setViewportSize({ width: 390, height: 844 })
      for (const width of widths) {
        await page.setViewportSize({ width, height: width === 1440 ? 960 : 844 })
        if (width === 1440) {
          await page.goto(baseUrl, { waitUntil: 'networkidle' })
          await page.getByRole('textbox', { name: 'Tìm trong thư viện' }).waitFor()
          await assertNoHorizontalOverflow(width)
          await page.screenshot({ path: join(outputDirectory, 'home-desktop.png'), fullPage: true, animations: 'disabled' })
          screenshots.push('home-desktop.png')
          const desktopFonts = await page.evaluate(() => ({
            body: getComputedStyle(document.body).fontFamily,
            productTitle: getComputedStyle(document.querySelector('h1') ?? document.body).fontFamily,
          }))
          assert.match(desktopFonts.body, /Be Vietnam Pro/i)
        } else {
          await page.goto(baseUrl, { waitUntil: 'networkidle' })
          await page.getByRole('textbox', { name: 'Tìm trong thư viện' }).waitFor()
          await assertNoHorizontalOverflow(width)
          assert.equal(await visibleAddCount(), 1, `${width}px home should show exactly one add action`)
          await assertMobileNavigation(width)
          await page.screenshot({ path: join(outputDirectory, `home-${width}.png`), fullPage: true, animations: 'disabled' })
          screenshots.push(`home-${width}.png`)
        }
      }

      await page.setViewportSize({ width: 390, height: 844 })
      await page.goto(baseUrl, { waitUntil: 'networkidle' })
      await navButton('Cài đặt').click()
      await page.getByRole('heading', { name: 'Cài đặt', level: 1 }).waitFor()
      assert.equal(await visibleAddCount(), 0, 'Settings should not show an add action')
      const settingsButtons = await page.getByRole('button', { name: /^(Xuất dữ liệu|Nhập bản sao lưu)$/ }).evaluateAll((nodes) => nodes.map((node) => {
        const style = getComputedStyle(node)
        return { label: node.textContent.trim(), foreground: style.color, background: style.backgroundColor, height: node.getBoundingClientRect().height }
      }))
      assert.equal(settingsButtons.length, 2)
      assert.ok(settingsButtons.every((button) => button.height >= 44), 'Backup actions should remain comfortable touch targets')
      const contrastRatios = await page.evaluate((buttons) => {
        const luminance = (color) => {
          const values = color.match(/[\d.]+/g).slice(0, 3).map(Number)
          const channels = color.startsWith('color(srgb') ? values : values.map((value) => value / 255)
          const linear = channels.map((value) => value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
          return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
        }
        return buttons.map(({ foreground, background }) => {
          const [light, dark] = [luminance(foreground), luminance(background)].sort((a, b) => b - a)
          return (light + 0.05) / (dark + 0.05)
        })
      }, settingsButtons)
      assert.ok(contrastRatios.every((ratio) => ratio >= 4.5), `Settings button text contrast should be at least 4.5:1, got ${contrastRatios.join(', ')}`)
      await page.screenshot({ path: join(outputDirectory, 'settings-mobile.png'), fullPage: true, animations: 'disabled' })
      screenshots.push('settings-mobile.png')
    }
  }

  assert.deepEqual(errors, [], `Browser errors: ${errors.join('\n')}`)
  await context.close()
  console.log(JSON.stringify({ passed: true, fixtureSizes, viewportWidths: widths, screenshots, isolatedIndexedDb: true }, null, 2))
} finally {
  await browser.close()
}
