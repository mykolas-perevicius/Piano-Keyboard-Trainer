// Plays the built site in a real browser, on a desktop and on a phone, and fails
// on page errors, sideways scrolling or a step that does not work. CI runs it
// after `npm run build` and an install of Playwright, which package.json leaves out.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

const DEVICES = {
  desktop: { viewport: { width: 1280, height: 900 } },
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  'phone on its side': { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true },
}

const problems = []
const server = await preview({ preview: { port: 4173 } })
const url = server.resolvedUrls.local[0]
const browser = await chromium.launch()

for (const [device, options] of Object.entries(DEVICES)) {
  const context = await browser.newContext(options)
  context.setDefaultTimeout(5000)
  const page = await context.newPage()
  page.on('pageerror', (error) => problems.push(`${device}: page error: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`${device}: console error: ${message.text()}`)
  })

  const step = async (name, run) => {
    try {
      await run()
      const width = await page.evaluate(() => document.documentElement.scrollWidth)
      // Not innerWidth: a phone zooms out to show a page that is too wide
      assert.ok(width <= options.viewport.width + 1, `the page is ${width}px wide`)
      console.log(`${device}: ${name}: ok`)
    } catch (error) {
      problems.push(`${device}: ${name}: ${error.message.split('\n').slice(0, 4).join(' ')}`)
    }
  }
  await steps(page, step, device)
  await context.close()
}

await browser.close()
await server.close()
if (problems.length) {
  // Annotations, so that the reasons show on the run's page
  for (const problem of problems) console.log(`::error::${problem}`)
  process.exit(1)
}
console.log('Browser check passed.')

async function steps(page, step, device) {
  const isDesktop = device === 'desktop'
  const key = (midi) => page.locator(`[data-midi="${midi}"]`)
  const lit = (midi) => page.locator(`[data-midi="${midi}"][aria-pressed="true"]`).waitFor()
  const unlit = (midi) => page.locator(`[data-midi="${midi}"][aria-pressed="false"]`).waitFor()
  const target = (midi) => page.locator(`[data-midi="${midi}"][data-target="true"]`).waitFor()
  const range = (text) => page.getByTestId('piano-range').getByText(text, { exact: true }).waitFor()

  // A point near the bottom of a key, clear of the black ones
  const pointOn = async (midi) => {
    const box = await key(midi).boundingBox()
    assert.ok(box.y >= 0 && box.y + box.height <= page.viewportSize().height + 1, 'the keys are on the screen')
    return { x: box.x + box.width / 2, y: box.y + box.height - 10 }
  }

  // Real touches, several at a time, which Playwright's own touchscreen can't do
  const cdp = await page.context().newCDPSession(page)
  const touch = (type, points = []) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((point, id) => ({ ...point, id })) })

  // Holds one note at a time: a computer key, with C3 as the base, or a finger
  const codes = { 60: 'KeyD', 62: 'KeyG', 64: 'KeyJ' }
  const hold = async (midi) =>
    isDesktop ? page.keyboard.down(codes[midi]) : touch('touchStart', [await pointOn(midi)])
  const letGo = async (midi) => (isDesktop ? page.keyboard.up(codes[midi]) : touch('touchEnd'))

  await step('enable sound', async () => {
    await page.goto(url)
    await page.getByRole('button', { name: 'Enable Sound' }).click()
    await key(60).waitFor()
    await range({ desktop: 'C3–C6', phone: 'C4–C5' }[device] ?? 'C3–C5')
  })

  await step('a note is lit for as long as it is held', async () => {
    await hold(62)
    await lit(62)
    await page.waitForTimeout(400)
    await lit(62)
    await letGo(62)
    await unlit(62)
  })

  await step('a lesson moves on while the correct note is held', async () => {
    await page.getByRole('button', { name: 'Start Practice' }).click()
    await target(60)
    await hold(60)
    await target(62)
    await page.waitForTimeout(400)
    await lit(60)
    await letGo(60)
    await unlit(60)
    await hold(64) // Wrong
    await letGo(64)
    await target(62)
    await page.getByRole('button', { name: 'Stop', exact: true }).click()
  })

  await step('the octave buttons move the piano', async () => {
    const before = await page.getByTestId('piano-range').innerText()
    await page.getByRole('button', { name: 'Higher octave' }).click()
    await key(before.endsWith('C6') ? 96 : 84).waitFor()
    await page.getByRole('button', { name: 'Lower octave' }).click()
    await range(before)
  })

  if (isDesktop) {
    await step('Space sustains, also right after a click on a button', async () => {
      await page.getByRole('button', { name: 'Stop All' }).click()
      await page.keyboard.down('Space')
      await page.keyboard.press('KeyC') // D3
      await page.waitForTimeout(100)
      await lit(50)
      await page.keyboard.up('Space')
      await unlit(50)
    })

    await step('the mouse holds a note, and a right click plays none', async () => {
      const { x, y } = await pointOn(64)
      await page.mouse.move(x, y)
      await page.mouse.down({ button: 'right' })
      await page.waitForTimeout(100)
      await unlit(64)
      await page.mouse.up({ button: 'right' })
      await page.mouse.down()
      await lit(64)
      await page.mouse.up()
      await unlit(64)
    })

    await step('the base note moves the key labels', async () => {
      assert.match(await key(48).innerText(), /Z/)
      await page.locator('#base-note').click()
      await page.getByRole('option', { name: 'C4' }).click()
      await range('C4–C7')
      assert.match(await key(60).innerText(), /Z/)
      await page.keyboard.down('KeyZ')
      await lit(60)
      await page.keyboard.up('KeyZ')
      await unlit(60)
    })
    return
  }

  await step('several fingers play a chord', async () => {
    const points = await Promise.all([60, 64, 67].map(pointOn))
    await touch('touchStart', points)
    for (const midi of [60, 64, 67]) await lit(midi)
    await touch('touchEnd')
    for (const midi of [60, 64, 67]) await unlit(midi)
  })

  await step('a finger slides from key to key', async () => {
    await touch('touchStart', [await pointOn(60)])
    await touch('touchMove', [await pointOn(62)])
    await lit(62)
    await unlit(60)
    await touch('touchEnd')
    await unlit(62)
  })

  await step('the sustain button holds notes', async () => {
    const pedal = await page.getByRole('button', { name: 'Hold to sustain' }).boundingBox()
    const pedalPoint = { x: pedal.x + 20, y: pedal.y + 15 }
    await touch('touchStart', [pedalPoint])
    await touch('touchStart', [pedalPoint, await pointOn(60)])
    await lit(60)
    await touch('touchEnd', [pedalPoint])
    await page.waitForTimeout(100)
    await lit(60)
    await touch('touchEnd')
    await unlit(60)
  })

  const swipeUp = async ({ x, y }) => {
    const before = await page.evaluate(() => window.scrollY)
    await touch('touchStart', [{ x, y }])
    for (let moved = 20; moved <= 120; moved += 20) await touch('touchMove', [{ x, y: y - moved }])
    await touch('touchEnd')
    await page.waitForTimeout(500)
    const after = await page.evaluate(() => window.scrollY)
    await page.evaluate((top) => window.scrollTo(0, top), before)
    return after - before
  }

  await step('playing neither scrolls nor zooms the page', async () => {
    await page.evaluate(() => (document.body.style.paddingBottom = '1000px')) // Room to scroll
    assert.equal(await swipeUp(await pointOn(64)), 0)
    const point = await pointOn(64)
    for (let tap = 0; tap < 4; tap++) {
      await touch('touchStart', [point])
      await touch('touchEnd')
    }
    await page.waitForTimeout(400)
    assert.equal(await page.evaluate(() => window.visualViewport.scale), 1)
    // The same swipe next to the piano does scroll, so the one above means something
    const range = await page.getByTestId('piano-range').boundingBox()
    assert.ok((await swipeUp({ x: range.x + 20, y: range.y + 10 })) > 0, 'a swipe beside the keys scrolls')
  })

  await step('the piano fits the screen, with keys wide enough for a finger', async () => {
    const { x, width, height } = await key(60).boundingBox()
    assert.ok(width >= 37, `a white key is ${width}px wide`)
    assert.ok(x >= 0)
    assert.ok(height >= 140, `a white key is ${height}px high`)
    await page.locator('#base-note').waitFor({ state: 'hidden' }) // Only for a computer keyboard
  })
}
