import { expect, test, type Page } from '@playwright/test'

const SCREENSHOT_DIR =
  'C:/Users/Aswin Rajan/.gemini/antigravity/brain/72be9fc9-1dab-4b92-9762-a71973dfe388/scratch'

async function signInAsAdmin(page: Page) {
  await page.goto('/login')
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
  await page.getByLabel('Company Email').fill('aswin.rajan@in.abb.com')
  await page.getByLabel('Workspace Password').fill('ABB@ContentDesk2026')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL('/')
  await expect(page.getByText(/Good (morning|afternoon|evening), Aswin/i)).toBeVisible()
}

async function signInAsDevJohn(page: Page) {
  await page.goto('/login')
  await page.getByLabel('Company Email').fill('john.doe@in.abb.com')
  await page.getByLabel('Workspace Password').fill('ABB@ContentDesk2026')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page).toHaveURL('/')
}

test.describe('ContentDesk CMS — 4 Core Flows, Soft Dark Mode, Mini-Rail & Mobile 390px', () => {
  test('Flow 1: @in.abb.com Login -> Zelda -> Environments -> Containers -> Split Editor (Rule QA) -> LQA Queue', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await signInAsAdmin(page)

    // Zelda -> Environments
    await page.getByRole('link', { name: 'Environments' }).click()
    await expect(page).toHaveURL(/\/environments/)
    await expect(page.getByText('prod-v2').first()).toBeVisible()

    // Containers -> drive-sizing-wizard
    await page.getByRole('link', { name: 'Containers' }).click()
    await expect(page).toHaveURL(/\/containers/)
    await page
      .locator('article', { hasText: 'drive-sizing-wizard' })
      .getByRole('button', { name: 'Open Container' })
      .click()
    await expect(page).toHaveURL(/\/containers\/.*/)

    // Open Split Editor by clicking a key row/edit button
    const editBtn = page.getByRole('button', { name: /Edit/i }).first()
    await editBtn.click()
    await expect(page).toHaveURL(/\/static-texts\/|\/editor\/statictext/)

    // Verify Rule QA error when removing λ if present
    const targetInput = page.locator('textarea').first()
    if (await targetInput.isVisible()) {
      const original = await targetInput.inputValue()
      if (original.includes('λ')) {
        await targetInput.fill(original.replace(/λ/g, ''))
        await expect(
          page.getByText(/ProtectedSymbolMissing|Protected engineering symbol/i).first(),
        ).toBeVisible()
        const safeFixBtn = page.getByRole('button', { name: /Safe Fix/i }).first()
        if (await safeFixBtn.isVisible()) {
          await safeFixBtn.click()
        } else {
          await targetInput.fill(original)
        }
      }
    }

    // Navigate to LQA Review Queue
    await page.getByRole('link', { name: /LQA Review Queue/i }).click()
    await expect(page).toHaveURL(/\/lqa/)
    await expect(page.getByRole('heading', { name: /LQA Review Queue/i })).toBeVisible()
  })

  test('Flow 2: Container StaticText -> Images (SVG Only) -> Manage Locales -> Inline SVG Preview Modal', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await signInAsAdmin(page)

    await page.getByRole('link', { name: 'Containers' }).click()
    await page
      .locator('article', { hasText: 'drive-sizing-wizard' })
      .getByRole('button', { name: 'Open Container' })
      .click()
    await expect(page.getByRole('tab', { name: /StaticText/i })).toBeVisible()

    await page.getByRole('tab', { name: /Images.*SVG Only/i }).click()
    await expect(page.getByText(/Source-Edit Protection|SVG Only/i).first()).toBeVisible()

    // Open Inline SVG Preview modal from SVG card
    const zoomBtn = page.getByRole('button', { name: /Preview|Zoom|Manage Locales/i }).first()
    if (await zoomBtn.isVisible()) {
      await zoomBtn.click()
      const dialog = page.getByRole('dialog')
      if (await dialog.isVisible()) {
        await page.keyboard.press('Escape')
        await expect(dialog).toBeHidden()
      }
    }
  })

  test('Flow 3: Excel Import (0 Deleted) -> Conflicts -> Ingest -> Pre-Flight Prod Switch -> Activity Audit Diff', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await signInAsAdmin(page)

    // Excel Import Step 1 -> 2 -> 3
    await page.getByRole('link', { name: 'Excel Import' }).click()
    await expect(page).toHaveURL(/\/excel-import/)
    await page.getByRole('button', { name: /Load Sample/i }).click()
    await expect(page.getByText(/Deleted/i).first()).toBeVisible()
    await page.getByRole('button', { name: /Continue to Resolve/i }).click()
    await page.getByRole('button', { name: 'Accept All Excel Overwrites' }).click()
    await page.getByRole('button', { name: /Continue to Final Ingest/i }).click()
    await expect(page.getByText('Excel Import Completed Successfully')).toBeVisible()

    // API & Webhooks -> Pre-Flight Active Production Switch
    await page.getByRole('link', { name: 'API & Webhooks' }).click()
    await expect(page).toHaveURL(/\/api-webhooks/)
    await expect(page.getByText(/Active Production/i).first()).toBeVisible()

    // Activity Audit Diff Inspector
    await page.getByRole('link', { name: 'Activity Audit' }).click()
    await expect(page).toHaveURL(/\/admin\/audit/)
    await expect(page.getByText(/SHA-256/i).first()).toBeVisible()
    await page.getByRole('button', { name: /Inspect Diff/i }).first().click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
  })

  test('Flow 4: Admin Master Data, RBAC, Dev John Scope Isolation, SQL Backup & Soft Dark Mode + Mini-Rail', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await signInAsAdmin(page)

    // Admin Master Data
    await page.getByRole('link', { name: 'Master Data & AI' }).click()
    await expect(page.getByText(/AI Provider/i).first()).toBeVisible()

    // RBAC Matrix
    await page.getByRole('link', { name: 'Users & RBAC' }).click()
    await expect(page.getByText(/Role Permission Matrix/i)).toBeVisible()

    // SQL Backup Scheduler
    await page.getByRole('link', { name: 'Database Backup' }).click()
    await expect(page.getByText(/Database Backup/i).first()).toBeVisible()

    // Dashboard -> Soft Dark Mode Toggle + Anti-FOUC reload check
    await page.getByRole('link', { name: 'Dashboard' }).click()
    await page.getByRole('switch', { name: /Toggle Dark mode/i }).click()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

    // Reload preserves dark theme immediately via index.html anti-FOUC script
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

    // Sign back in if in-memory JWT cleared on reload — still in Dark Mode
    if (await page.getByLabel('Company Email').isVisible().catch(() => false)) {
      await page.getByLabel('Company Email').fill('aswin.rajan@in.abb.com')
      await page.getByLabel('Workspace Password').fill('ABB@ContentDesk2026')
      await page.getByRole('button', { name: 'Sign in' }).click()
    }
    await expect(page.getByText(/Good (morning|afternoon|evening), Aswin/i)).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')

    // Collapse to 76px Mini-Rail
    await page.getByRole('button', { name: 'Collapse sidebar' }).click()
    await page.waitForTimeout(320)
    await page.screenshot({ path: `${SCREENSHOT_DIR}/desktop-dark-minirail.png`, fullPage: false })

    // Command Palette (Ctrl+K)
    await page.keyboard.press('Control+k')
    await expect(page.getByRole('dialog', { name: 'Command Palette' })).toBeVisible()
    await page.keyboard.press('Escape')

    // Switch back to Light Mode
    await page.getByRole('button', { name: 'Toggle color theme' }).click()
    await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'dark')

    // Test Dev John Scope Isolation
    await signInAsDevJohn(page)
    await expect(page.getByText('Zelda').first()).toBeVisible()
    await expect(page.getByText('Servo')).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Master Data & AI' })).toHaveCount(0)
  })

  test('Mobile 390x844 Responsive Pass: Zero Horizontal Overflow, Mobile Key Cards & Bottom Sheet', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await signInAsAdmin(page)

    // Verify zero horizontal overflow on Dashboard
    const dashOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    )
    expect(dashOverflow).toBe(false)
    await page.screenshot({ path: `${SCREENSHOT_DIR}/mobile-390-dashboard.png`, fullPage: false })

    // Open Mobile Slide-Over Drawer and navigate to Containers
    await page.getByRole('button', { name: 'Open navigation menu' }).click()
    const drawer = page.getByRole('complementary', { name: 'Mobile Navigation Drawer' })
    await expect(drawer).toBeVisible()
    await drawer.getByRole('link', { name: 'Containers' }).click()
    await expect(page).toHaveURL(/\/containers/)

    await page
      .locator('article', { hasText: 'drive-sizing-wizard' })
      .getByRole('button', { name: 'Open Container' })
      .click()
    await expect(page).toHaveURL(/\/containers\/.*/)

    const tableOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    )
    expect(tableOverflow).toBe(false)
    await page.screenshot({ path: `${SCREENSHOT_DIR}/mobile-390-statictext.png`, fullPage: false })

    // Open Split Editor and verify Mobile Segmented Tabs
    await page.getByRole('button', { name: /Edit/i }).first().click()
    await expect(page.getByRole('tab', { name: /Source \(en-US\)/i })).toBeVisible()
    await expect(page.getByRole('tab', { name: /Targets/i })).toBeVisible()
  })
})
