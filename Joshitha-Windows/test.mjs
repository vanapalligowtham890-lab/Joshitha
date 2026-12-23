import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { chromium, firefox, webkit } from 'playwright'

// Exercise the actual downloadable page with no dev server or external assets.
const url = new URL('./Joshitha.html', import.meta.url).href
for (const entry of ['../Joshitha.html', '../index.html']) {
  assert.ok(
    readFileSync(new URL(entry, import.meta.url)).equals(readFileSync(new URL(url))),
    entry + ' needs a rebuild'
  )
}
const sizes = [
  [280, 600],
  [320, 568],
  [390, 844],
  [430, 932],
  [844, 390],
  [568, 320],
  [480, 520],
  [540, 540],
  [640, 700],
  [1024, 1024],
  [768, 1024],
  [1024, 768],
  [1366, 768],
  [1920, 1080],
  [2560, 1080],
]
const control = (page, name) => page.getByRole('button', { name, exact: true })
const state = (page, name) => page.locator(`canvas[data-state="${name}"]`).waitFor()
const music = (page, playing) =>
  Promise.all([
    control(page, playing ? 'Mute music' : 'Play music').waitFor(),
    page.waitForFunction((on) => {
      const audio = document.querySelector('audio')
      return on
        ? !audio.paused && !audio.muted && audio.volume > 0.01 && audio.currentTime > 0
        : audio.paused || audio.muted
    }, playing),
  ])

async function checkLayout(page) {
  const { width, height } = page.viewportSize()
  const label = `${width}×${height}`
  await page.evaluate(() => document.fonts.ready)
  // The input changes state immediately. Check pixels after the next paint.
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
  )
  await page.waitForFunction(() => {
    const canvas = document.querySelector('canvas[data-state]')
    return Math.abs(canvas.width / canvas.height - innerWidth / innerHeight) < 0.02
  })
  const { problems, fingerprint } = await page.evaluate(() => {
    const problems = []
    const root = document.documentElement
    if (root.scrollWidth > innerWidth || root.scrollHeight > innerHeight) problems.push('page overflow')
    const canvas = document.querySelector('canvas[data-state]')
    if (!canvas.getAttribute('aria-label')) problems.push('missing canvas label')
    const sample = document.createElement('canvas')
    const ctx = sample.getContext('2d')
    ctx.drawImage(canvas, 0, 0, 64, 40)
    const data = ctx.getImageData(0, 0, 64, 40).data
    const light = []
    for (let i = 0; i < data.length; i += 4) {
      light.push((data[i + 3] * (data[i] + data[i + 1] + data[i + 2])) / 765)
    }
    if (Math.max(...light) - Math.min(...light) < 10) problems.push('blank canvas')
    if (canvas.dataset.state === 'portrait') {
      const text = document.querySelector('.verse').getBoundingClientRect()
      const controls = document.querySelector('.controls').getBoundingClientRect()
      if (controls.top - text.bottom < 4) problems.push('caption too close to controls')
      if (text.left < 0 || text.right > innerWidth) problems.push('caption clipped')
    }
    for (const button of document.querySelectorAll('button')) {
      const box = button.getBoundingClientRect()
      if (!box.width || getComputedStyle(button).visibility === 'hidden') continue
      const label = button.getAttribute('aria-label') || button.innerText
      if (box.left < -1 || box.right > innerWidth + 1 || box.top < -1 || box.bottom > innerHeight + 1) {
        problems.push(`${label} outside viewport`)
      }
      const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
      if (!button.contains(hit)) problems.push(`${label} obscured`)
    }
    return { problems, fingerprint: light.reduce((h, v) => (h * 31 + Math.round(v)) | 0, 0) }
  })
  assert.deepEqual(problems, [], `${label} ${problems.join(', ')}`)
  return fingerprint
}

async function testPage(browser, reduced, errors) {
  const page = await browser.newPage({
    viewport: reduced ? { width: 390, height: 844 } : { width: 1366, height: 768 },
    hasTouch: reduced,
    deviceScaleFactor: reduced ? 2 : 1,
    reducedMotion: reduced ? 'reduce' : 'no-preference',
  })
  page.setDefaultTimeout(12000)
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text().slice(0, 300))
  })
  page.on('request', (request) => {
    if (/^https?:/.test(request.url())) errors.push(`external dependency ${request.url()}`)
  })
  await page.goto(url)
  const press = (key) => page.keyboard.press(key)
  const click = (name) => control(page, name).click()
  if (reduced) {
    await page.locator('canvas[data-state="portrait"]').waitFor({ timeout: 3000 })
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height })
      const portrait = await checkLayout(page)
      await page.touchscreen.tap(width * 0.32, height / 2)
      await state(page, 'zoom')
      assert.notEqual(
        await checkLayout(page),
        portrait,
        `Zoom did not change the image at ${width}x${height}`
      )
      await page.touchscreen.tap(width * 0.32, height / 2)
      await state(page, 'portrait')
    }
  } else {
    await state(page, 'intro')
    await click('Pause animation')
    await click('Resume animation')
    await state(page, 'portrait') // Let the full reveal finish once.
    await checkLayout(page)
    await page.mouse.click(930, 384)
    await state(page, 'zoom')
    await page.waitForTimeout(1100)
    const zoomed = await checkLayout(page)
    await page.mouse.move(662, 320)
    await page.waitForTimeout(250)
    assert.notEqual(await checkLayout(page), zoomed, 'The close-up should animate')
    await click('Pause animation')
    const frozen = await checkLayout(page)
    await page.waitForTimeout(180)
    assert.equal(await checkLayout(page), frozen, 'Pause should freeze the canvas')
    await click('Resume animation')
    await page.setViewportSize({ width: 375, height: 812 })
    await checkLayout(page)
    await press('Escape')
    await state(page, 'portrait')
    await press('z')
    await state(page, 'zoom')
    await click('Zoom out')
    await state(page, 'portrait')
    await click('Zoom in')
    await state(page, 'zoom')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await state(page, 'portrait')
    await control(page, 'Pause animation').waitFor({ state: 'hidden' })
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await control(page, 'Pause animation').waitFor()
    await click('Replay')
    await state(page, 'intro')
    await click('Skip intro')
    await state(page, 'portrait')

    // Playwright's Windows WebKit may report AAC support but never load metadata.
    const { supported, ready } = await page.locator('audio').evaluate((a) => {
      const type = (a.currentSrc || a.src).match(/^data:([^;,]+)/)?.[1]
      return { supported: !type || !!a.canPlayType(type), ready: a.readyState > 0 }
    })
    const windowsWebKit = process.platform === 'win32' && browser.browserType() === webkit
    const supportsMusic = supported && !(windowsWebKit && !ready)
    if (!supportsMusic) console.log('Skipped playback: this engine cannot decode the embedded audio')
    if (supportsMusic) {
      if (await control(page, 'Play music').isVisible()) await click('Play music')
      await music(page, true)
      await press('m')
      await music(page, false)
    }
    await press('r')
    await state(page, 'intro')
    await click('Skip intro')
    await state(page, 'portrait')
    if (supportsMusic) {
      await music(page, false)
      await click('Play music')
      await music(page, true)
      await click('Mute music')
      await music(page, false)
    }
  }
  await page.close()
  assert.deepEqual(errors, [])
}

for (const engine of [chromium, firefox, webkit]) {
  const browser = await engine.launch()
  const errors = []
  try {
    console.log(`Testing ${engine.name()} ${browser.version()}`)
    await testPage(browser, false, errors)
    await testPage(browser, true, errors)
    console.log(`Passed controls, full reveal and ${sizes.length} reduced-motion viewport checks`)
  } catch (error) {
    if (errors.length) console.error(errors)
    throw error
  } finally {
    await browser.close()
  }
}
