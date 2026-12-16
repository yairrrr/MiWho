import { test, expect, type Browser, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { translate, type MessageKey, type Values } from '../src/i18n/messages'

// One played-through Hebrew game per device; each screen is saved at the exact
// pixel size App Store Connect asks for.
const DEVICES = [
  { folder: 'iphone-6.9', viewport: { width: 440, height: 956 }, scale: 3, shots: ['home', 'topics', 'lobby', 'question', 'who', 'summary'] },
  { folder: 'ipad-13', viewport: { width: 1032, height: 1376 }, scale: 2, shots: ['home', 'topics', 'lobby', 'question'] },
] as const
const NAMES = ['דנה', 'עומר', 'נועה', 'יואב', 'מאיה', 'איתי']
const OUT = process.env.SHOTS_DIR ?? '../appstore/screenshots'
const t = (key: MessageKey, values?: Values) => translate('he', key, values)

async function open(browser: Browser, viewport: { width: number; height: number }, scale: number, url: string): Promise<Page> {
  const context = await browser.newContext({ viewport, deviceScaleFactor: scale, isMobile: true, hasTouch: true, locale: 'he-IL', reducedMotion: 'reduce' })
  const page = await context.newPage()
  await page.goto(url)
  await page.locator('#ui-language').selectOption('he')
  return page
}

async function answerCards(page: Page, seed: number) {
  await page.getByRole('button', { name: t('Let’s start') }).click()
  const done = page.getByRole('heading', { name: t('That’s all the cards!') })
  for (let card = 0; card < 60 && !(await done.isVisible()); card += 1) {
    const options = page.locator('.card-option, .scale-button')
    const count = await options.count()
    if (count > 0) await options.nth((seed + card) % count).click()
    else await page.getByRole('button', { name: t('Skip') }).click()
    await page.waitForTimeout(120)
  }
  await page.locator('.join-button').click()
}

for (const device of DEVICES) {
  test(`store screenshots: ${device.folder}`, async ({ browser, baseURL }) => {
    const dir = `${OUT}/${device.folder}`
    mkdirSync(dir, { recursive: true })
    const wanted = new Set<string>(device.shots)
    let index = 0
    const shoot = async (page: Page, name: string) => {
      if (!wanted.has(name)) return
      index += 1
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.waitForTimeout(500)
      await page.screenshot({ path: `${dir}/${String(index).padStart(2, '0')}-${name}.jpg`, type: 'jpeg', quality: 92 })
    }

    const host = await open(browser, device.viewport, device.scale, baseURL!)
    await shoot(host, 'home')
    await host.locator('.topic-button').click()
    await expect(host.locator('.topic-option').first()).toBeVisible()
    await shoot(host, 'topics')
    await host.locator('.topic-dialog .topic-clear').click()
    await host.locator('.host-button').click()
    const code = (await host.locator('.room-code').textContent())!.trim()

    const players: Page[] = []
    for (const [i, name] of NAMES.entries()) {
      const page = await open(browser, i === 0 ? device.viewport : { width: 440, height: 956 }, i === 0 ? device.scale : 1, `${baseURL}/?room=${code}`)
      await page.locator('#display-name').fill(name)
      await page.getByRole('button', { name: t('Join Room') }).click()
      await answerCards(page, i)
      await page.getByRole('button', { name: t('I’m ready') }).click()
      players.push(page)
    }
    const start = host.getByRole('button', { name: t('Start game'), exact: true })
    await expect(start).toBeEnabled({ timeout: 15_000 })
    await shoot(host, 'lobby')
    await start.click()

    await expect(host.locator('.timer-seconds')).toBeVisible({ timeout: 30_000 })
    for (const [i, page] of players.entries()) {
      const answers = page.getByRole('group', { name: t('Answers') }).getByRole('button')
      await expect(answers.first()).toBeEnabled()
      if (i === 0) await shoot(page, 'question')
      await answers.nth(i < 4 ? 0 : 1).click()
    }
    const leaderboard = host.getByRole('button', { name: t('Show leaderboard') })
    await expect(leaderboard).toBeVisible({ timeout: 30_000 })
    await shoot(host, 'who')
    for (let round = 0; round < 60; round += 1) {
      await leaderboard.click()
      const next = host.getByRole('button', { name: t('Next question') })
      const final = host.getByRole('button', { name: t('Show final results') })
      await expect(next.or(final)).toBeVisible()
      if (await final.isVisible()) { await final.click(); break }
      await next.click()
      for (const [i, page] of players.entries()) {
        const answers = page.getByRole('group', { name: t('Answers') }).getByRole('button')
        await expect(answers.first()).toBeEnabled()
        await answers.nth((i + round) % 2).click()
      }
      await expect(leaderboard).toBeVisible({ timeout: 30_000 })
    }
    await expect(host.getByRole('heading', { name: t('Final leaderboard') })).toBeVisible()
    await shoot(host, 'summary')
  })
}
