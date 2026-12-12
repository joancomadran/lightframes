import { expect, test } from '@playwright/test'

/** A saved session with no photo bytes: the continue card only needs the count. */
async function seedSession(page: import('@playwright/test').Page) {
  await page.evaluate(async () => {
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open('lightframes-session', 2)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains('session')) db.createObjectStore('session')
        if (!db.objectStoreNames.contains('files')) db.createObjectStore('files')
      }
      req.onerror = () => reject(req.error ?? new Error('open failed'))
      req.onsuccess = () => {
        const db = req.result
        const tx = db.transaction('session', 'readwrite')
        tx.objectStore('session').put(
          {
            photos: [
              {
                id: 'p1',
                name: 'harbor.jpg',
                path: 'harbor.jpg',
                fileName: 'harbor.jpg',
                fileType: 'image/jpeg',
                edits: {},
              },
              {
                id: 'p2',
                name: 'pier.jpg',
                path: 'pier.jpg',
                fileName: 'pier.jpg',
                fileType: 'image/jpeg',
                edits: {},
              },
            ],
            activeId: 'p1',
            selectedIds: ['p1'],
            updatedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
          },
          'current',
        )
        tx.oncomplete = () => {
          db.close()
          resolve()
        }
        tx.onerror = () => reject(tx.error ?? new Error('write failed'))
      }
    })
  })
}

test('a saved session offers continue before it loads', async ({ page }) => {
  await page.goto('/editor')
  await seedSession(page)
  await page.reload()
  const card = page.getByRole('region', { name: 'Continue where you left off' })
  await expect(card).toBeVisible()
  await expect(card.getByText('2 photos')).toBeVisible()
  await expect(card.getByRole('button', { name: 'Continue' })).toBeVisible()
  await expect(card.getByRole('button', { name: 'Start fresh' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Try a look' })).toHaveCount(0)

  await card.getByRole('button', { name: 'Start fresh' }).click()
  await expect(card).toHaveCount(0)
})

test('the guided strip hides while the photo tray is open', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'mobile-chromium', 'the photo tray is the phone dock')
  await page.goto('/editor')
  await page.getByRole('button', { name: 'Open sample photo Pagoda' }).click()
  const guide = page.getByRole('region', { name: 'Try a look' })
  await expect(guide).toBeVisible()
  await page.getByRole('button', { name: 'Show photos' }).click()
  await expect(guide).toBeHidden()
  await page.getByRole('button', { name: 'Hide photos' }).click()
  await expect(guide).toBeVisible()
})

test('the install card appears after two exports where the browser can prompt', async ({ page }, testInfo) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('lightframes:install-nudge')) {
      localStorage.setItem('lightframes:install-nudge', JSON.stringify({ exports: 2 }))
    }
  })
  await page.goto('/editor')
  const card = page.getByRole('region', { name: 'Add Lightframes to this device' })
  if (testInfo.project.name === 'mobile-chromium') {
    await expect(card).toBeVisible()
    await expect(card.getByText('Tap the Share button, then Add to Home Screen.')).toBeVisible()
  } else {
    await expect(card).toHaveCount(0)
    // The install listener mounts with the editor: an event fired before hydration is lost.
    await expect(page.getByRole('button', { name: 'Open photos' })).toBeVisible()
    await page.evaluate(() => {
      const event = new Event('beforeinstallprompt', { cancelable: true })
      Object.assign(event, {
        prompt: () => Promise.resolve(),
        userChoice: Promise.resolve({ outcome: 'dismissed' }),
      })
      window.dispatchEvent(event)
    })
    await expect(card).toBeVisible()
    await expect(card.getByRole('button', { name: 'Install' })).toBeVisible()
  }
  await card.getByRole('button', { name: 'Not now' }).click()
  await expect(card).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Open photos' })).toBeVisible()
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt', { cancelable: true })
    Object.assign(event, {
      prompt: () => Promise.resolve(),
      userChoice: Promise.resolve({ outcome: 'accepted' }),
    })
    window.dispatchEvent(event)
  })
  await expect(page.getByRole('region', { name: 'Add Lightframes to this device' })).toHaveCount(0)
})
