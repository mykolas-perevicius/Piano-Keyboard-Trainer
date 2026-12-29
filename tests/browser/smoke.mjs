// Plays the built site in a real browser, on a desktop and on a phone, and fails
// on page errors, sideways scrolling or a step that does not work. CI runs it
// after `npm run build` and an install of Playwright, which package.json leaves out.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

const DEVICES = {
  desktop: { viewport: { width: 1280, height: 900 } },
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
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
  const key = (midi) => page.locator(`[data-midi="${midi}"]`)
  const lit = (midi) => page.locator(`[data-midi="${midi}"][aria-pressed="true"]`).waitFor()
  const unlit = (midi) => page.locator(`[data-midi="${midi}"][aria-pressed="false"]`).waitFor()
  const target = (midi) => page.locator(`[data-midi="${midi}"][data-target="true"]`).waitFor()

  await step('enable sound', async () => {
    await page.goto(url)
    await page.getByRole('button', { name: 'Enable Sound' }).click()
    await key(60).waitFor()
  })

  await step('a computer key plays and lights its note', async () => {
    await page.keyboard.down('KeyC') // Third key of the bottom row, D3 on the C3 base
    await lit(50)
    await page.keyboard.up('KeyC')
    await unlit(50)
  })

  await step('Space sustains', async () => {
    await page.keyboard.down('Space')
    await page.keyboard.press('KeyC')
    await page.waitForTimeout(100)
    await lit(50)
    await page.keyboard.up('Space')
    await unlit(50)
  })

  await step('a lesson moves on while the correct note is held', async () => {
    await page.getByRole('button', { name: 'Start Practice' }).click()
    await target(60)
    await page.keyboard.down('KeyD') // C4
    await target(62)
    await page.waitForTimeout(500)
    await lit(60)
    await page.keyboard.up('KeyD')
    await unlit(60)
    await page.getByRole('button', { name: 'Stop', exact: true }).click()
  })

  if (device === 'desktop') {
    await step('the mouse holds a note, and a right click plays none', async () => {
      const box = await key(64).boundingBox()
      await page.mouse.move(box.x + box.width / 2, box.y + box.height - 10)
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
      const label = (midi) => key(midi).innerText()
      assert.match(await label(48), /Z/)
      await page.locator('#base-note').click()
      await page.getByRole('option', { name: 'C4' }).click()
      await page.waitForFunction(() => document.querySelector('[data-midi="60"]').innerText.includes('Z'))
      await page.keyboard.down('KeyZ')
      await lit(60)
      await page.keyboard.up('KeyZ')
      await unlit(60)
    })
  } else {
    const cdp = await page.context().newCDPSession(page)
    const touch = (type, midis) =>
      Promise.all(midis.map((midi) => key(midi).boundingBox())).then((boxes) =>
        cdp.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: boxes.map((box, id) => ({ x: box.x + box.width / 2, y: box.y + box.height - 10, id })),
        })
      )

    await step('touch plays a note', async () => {
      await touch('touchStart', [48])
      await lit(48)
      await touch('touchEnd', [])
      await unlit(48)
    })
  }
}
