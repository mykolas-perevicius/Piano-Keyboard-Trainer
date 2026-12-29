// Plays the built site in a real browser, on a desktop and on a phone, and fails
// on page errors, sideways scrolling or a step that does not work. CI runs it
// after `npm run build` and an install of Playwright, which package.json leaves out.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { checkOffline } from './offline.mjs'
import { checkSound } from './sound.mjs'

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
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.addInitScript(fakeMidi)
  await steps(page, step, device, options)
  await context.close()
}

const stepsOf = (part) => async (name, run) => {
  try {
    await run()
    console.log(`${part}: ${name}: ok`)
  } catch (error) {
    problems.push(`${part}: ${name}: ${error.message.split('\n').slice(0, 4).join(' ')}`)
  }
}
await checkSound(browser, stepsOf('sound'))
await checkOffline(browser, stepsOf('offline'))

await browser.close()
await server.close()
if (problems.length) {
  // Annotations, so that the reasons show on the run's page
  for (const problem of problems) console.log(`::error::${problem}`)
  process.exit(1)
}
console.log('Browser check passed.')

// In the page: MIDI keyboards that the check can plug in and play. This browser has no
// real ones, and would ask for permission.
function fakeMidi() {
  const inputs = new Map()
  const access = { inputs, onstatechange: null }
  window.midi = {
    requests: 0,
    plugIn(id, name) {
      inputs.set(id, { id, name, state: 'connected', onmidimessage: null, open: async () => {} })
      access.onstatechange?.({})
    },
    unplug(id) {
      inputs.get(id).state = 'disconnected'
      inputs.delete(id)
      access.onstatechange?.({})
    },
    send: (id, ...bytes) => inputs.get(id).onmidimessage?.({ data: new Uint8Array(bytes) }),
  }
  Object.defineProperty(navigator, 'requestMIDIAccess', {
    configurable: true,
    value: async () => {
      window.midi.requests++
      return access
    },
  })
}

// Presses play and returns the keys that light up until the end, in order. Looking
// for each key in turn could miss a short note.
async function getReplayedNotes(page, name) {
  await page.evaluate(() => {
    window.litNotes = []
    window.litObserver = new MutationObserver((changes) => {
      for (const { target } of changes) {
        if (target.ariaPressed === 'true' && target.dataset.midi) window.litNotes.push(Number(target.dataset.midi))
      }
    })
    window.litObserver.observe(document.body, { subtree: true, attributeFilter: ['aria-pressed'] })
  })
  await page.getByRole('button', { name: `Play ${name}` }).click()
  await page.getByRole('button', { name: `Stop ${name}` }).waitFor()
  await page.getByRole('button', { name: `Play ${name}` }).waitFor()
  return page.evaluate(() => {
    window.litObserver.disconnect()
    return window.litNotes
  })
}

async function steps(page, step, device, options) {
  const isDesktop = device === 'desktop'
  const key = (midi) => page.locator(`[data-midi="${midi}"]`)
  const lit = (midi) => page.locator(`[data-midi="${midi}"][aria-pressed="true"]`).waitFor()
  const unlit = (midi) => page.locator(`[data-midi="${midi}"][aria-pressed="false"]`).waitFor()
  const target = (midi) => page.locator(`[data-midi="${midi}"][data-target="true"]`).waitFor()
  const range = (text) => page.getByTestId('piano-range').getByText(text, { exact: true }).waitFor()

  // For steps that follow one about something else on the page. Where the app itself
  // is to bring the piano into view, a step goes without.
  const showPiano = () => page.getByTestId('piano').evaluate((piano) => piano.scrollIntoView({ block: 'nearest' }))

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
  // Lifts one of the fingers put down by touchStart, by its place in that list
  const liftFinger = (id, point) =>
    cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [{ ...point, id }] })

  // Holds one note at a time: a computer key or a finger. With the base on C3 the
  // rows of the keyboard play upwards from it, key by key.
  const rows = ['KeyZ KeyX KeyC KeyV KeyB KeyN KeyM Comma Period Slash',
    'KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon',
    'KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO KeyP']
  const codes = Object.fromEntries(rows.join(' ').split(' ').map((code, i) => [48 + i, code]))
  const hold = async (midi) =>
    isDesktop ? page.keyboard.down(codes[midi]) : touch('touchStart', [await pointOn(midi)])
  const letGo = async (midi) => (isDesktop ? page.keyboard.up(codes[midi]) : touch('touchEnd'))

  const startRange = { desktop: 'C3–C6', phone: 'C4–C5' }[device] ?? 'C3–C5'
  await step('enable sound', async () => {
    await page.goto(url)
    await page.getByRole('button', { name: 'Enable Sound' }).click()
    await key(60).waitFor()
    await range(startRange)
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

  await step('a song waits for the right key', async () => {
    await page.getByRole('tab', { name: 'Play along' }).click()
    await page.locator('#tempo').click()
    await page.getByRole('option', { name: '150%' }).click()
    await page.getByRole('button', { name: 'Play along' }).click()
    await target(64)
    const lane = page.getByTestId('falling-notes').locator('div').first()
    const position = () => lane.evaluate((element) => element.style.transform)
    const start = await position()
    await page.waitForTimeout(2500) // The lead-in takes 1.1 s
    const waiting = await position()
    assert.notEqual(waiting, start, 'the notes fall')
    await page.waitForTimeout(300)
    assert.equal(await position(), waiting, 'the song waits')
    // It waits with the first note on top of its key
    const [noteBox, keyBox] = [await lane.locator('div').first().boundingBox(), await key(64).boundingBox()]
    assert.ok(Math.abs(noteBox.x - keyBox.x) < 1 && Math.abs(noteBox.y + noteBox.height - keyBox.y) < 6)
    await hold(62) // Wrong
    await letGo(62)
    await target(64)
    await page.getByRole('button', { name: 'Stop', exact: true }).click()
  })

  await step('a song can be played to the end for a score', async () => {
    await page.locator('#song').click()
    await page.getByRole('option', { name: 'Frère Jacques' }).click()
    await page.getByRole('button', { name: 'Play along' }).click()
    // Restart is below the piano on a phone, so the piano has to come back
    await page.getByTestId('song-progress').waitFor()
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await page.getByRole('button', { name: 'Restart' }).click()
    const count = 32
    for (let played = 0; played < count; played++) {
      await page.getByTestId('song-progress').getByText(`${played} / ${count}`, { exact: true }).waitFor()
      const midi = await page.locator('[data-target="true"]').getAttribute('data-midi')
      await hold(midi)
      await letGo(midi)
    }
    await page.getByText('Frère Jacques: done!').waitFor()
    await page.getByRole('img', { name: /of 3 stars/ }).first().waitFor()
    await page.getByRole('button', { name: 'Done' }).click()
    await page.getByText(/Your best: \d+%/).waitFor()
  })

  let link = null
  await step('a recording is kept, plays back on the keys and gives a link', async () => {
    await page.getByRole('button', { name: 'Record', exact: true }).click()
    if (isDesktop) {
      // Space is the pedal here, and does not press the button that was just clicked
      await page.keyboard.press('Space')
    }
    for (const midi of [60, 64, 62]) {
      await hold(midi)
      await page.waitForTimeout(400)
      await letGo(midi)
    }
    await page.getByRole('button', { name: 'Stop recording' }).click()
    await page.getByText(/^3 notes, 0:0\d$/).waitFor()
    assert.deepEqual(await getReplayedNotes(page, 'take 1'), [60, 64, 62])
    await unlit(62)

    await page.getByRole('button', { name: 'Share' }).click()
    await page.getByText('Link copied').waitFor()
    link = await page.evaluate(() => navigator.clipboard.readText())
    assert.match(link, /#take=[\w-]{14}$/) // 10 bytes for 3 notes
  })

  await step('a shared link plays for someone else', async () => {
    assert.ok(link, 'there is a link')
    const context = await browser.newContext(options)
    context.setDefaultTimeout(5000)
    const visitor = await context.newPage()
    visitor.on('pageerror', (error) => problems.push(`${device}: shared link: ${error.message}`))
    await visitor.goto(link)
    await visitor.getByText('Someone sent you a recording').waitFor()
    await visitor.getByRole('button', { name: 'Enable Sound' }).click()
    await visitor.getByText('Shared with you: 3 notes').waitFor()
    assert.deepEqual(await getReplayedNotes(visitor, 'shared recording'), [60, 64, 62])
    await visitor.getByRole('button', { name: 'Keep' }).click()
    await visitor.getByRole('button', { name: 'Play take 1' }).waitFor()
    assert.equal(new URL(visitor.url()).hash, '')

    // A broken link says so and leaves the rest alone
    await visitor.evaluate(() => (window.location.hash = '#take=AQA8<b>'))
    await visitor.getByText("can't be read").waitFor()
    await visitor.reload()
    await visitor.getByRole('button', { name: 'Enable Sound' }).click()
    await visitor.getByRole('button', { name: 'Play take 1' }).waitFor()
    await context.close()
  })

  await step('a take can be deleted', async () => {
    await page.getByRole('button', { name: 'Delete take 1' }).click()
    await page.getByRole('button', { name: 'Delete take 1' }).click()
    await page.getByRole('button', { name: 'Play take 1' }).waitFor({ state: 'detached' })
  })

  await step('a song can be listened to first', async () => {
    await page.getByRole('button', { name: 'Listen' }).click()
    await lit(60)
    await page.getByRole('button', { name: 'Stop', exact: true }).click()
    await unlit(60)
  })

  await step('a part of a song loops, and tells what was missed', async () => {
    await page.getByRole('switch', { name: 'Loop a part' }).click()
    await page.locator('#to-bar').click()
    await page.getByRole('option', { name: '1', exact: true }).click()
    await page.getByRole('button', { name: 'Play along' }).click()
    const progress = page.getByTestId('song-progress')
    for (const [i, midi] of [60, 62, 64, 60].entries()) {
      await progress.getByText(`${i} / 4`, { exact: true }).waitFor()
      if (midi === 64) {
        await hold(65) // Wrong
        await letGo(65)
      }
      await hold(midi)
      await letGo(midi)
    }
    await page.getByText(/^Round 1: \d+%$/).waitFor()
    assert.match(await page.getByTestId('missed-notes').innerText(), /E4\s+bar 1$/)
    await progress.getByText('0 / 4', { exact: true }).waitFor()
    await target(60)
    await page.getByRole('button', { name: 'Stop', exact: true }).click()
    await page.getByRole('switch', { name: 'Loop a part' }).click()
  })

  await step('a song that does not wait ends by itself, with the notes left out', async () => {
    await page.getByRole('switch', { name: 'Wait for the right key' }).click()
    await page.getByRole('button', { name: 'Play along' }).click()
    await target(60)
    await page.getByText('Frère Jacques: done!').waitFor({ timeout: 20_000 }) // 13 s at 150%
    await page.getByTestId('missed-notes').getByText('and 20 more').waitFor()
    await page.getByRole('button', { name: 'Practise bars 1 to 8' }).click()
    await page.getByText('Frère Jacques, bars 1 to 8').waitFor()
    await page.getByRole('button', { name: 'Stop', exact: true }).click()
    await page.getByRole('switch', { name: 'Loop a part', checked: true }).click()
    await page.getByRole('switch', { name: 'Wait for the right key', checked: false }).click()
  })

  await step('a MIDI keyboard plays, with its pedal, until it is unplugged', async () => {
    const send = (...bytes) => page.evaluate((message) => window.midi.send('keys', ...message), bytes)
    const status = page.getByRole('status', { name: 'MIDI keyboard' })
    assert.equal(await page.evaluate(() => window.midi.requests), 0, 'asked for MIDI before the click')
    await page.getByRole('button', { name: 'Connect MIDI keyboard' }).click()
    await status.getByText('Plug in your MIDI keyboard').waitFor()
    await page.evaluate(() => window.midi.plugIn('keys', 'Test Keys 88'))
    await status.getByText('Test Keys 88').waitFor()

    await send(0x90, 64, 100)
    await lit(64)
    await send(0xb0, 64, 127) // Pedal down
    await send(0x80, 64, 0)
    await page.waitForTimeout(100)
    await lit(64)
    await page.getByRole('button', { name: 'Hold to sustain', pressed: true }).waitFor()
    await send(0xb0, 64, 0)
    await unlit(64)

    // The piano on the screen follows to keys that it does not show
    await page.waitForTimeout(2100)
    await send(0x90, 21, 100)
    await lit(21)
    await send(0x90, 21, 0)
    await unlit(21)
    await page.waitForTimeout(2100)
    const top = isDesktop ? 84 : 72
    await send(0x90, top, 100)
    await lit(top)
    await range(startRange)

    await page.evaluate(() => window.midi.unplug('keys'))
    await unlit(top)
    await status.getByText('Plug in your MIDI keyboard').waitFor()
  })

  await step('a browser without MIDI says so', async () => {
    const context = await browser.newContext(options)
    context.setDefaultTimeout(5000)
    const visitor = await context.newPage()
    await visitor.addInitScript(() => {
      Object.defineProperty(navigator, 'requestMIDIAccess', { value: undefined })
    })
    await visitor.goto(url)
    await visitor.getByRole('button', { name: 'Enable Sound' }).click()
    await visitor.getByRole('button', { name: 'Connect MIDI keyboard' }).click()
    await visitor.getByText("This browser can't use MIDI keyboards").waitFor()
    assert.ok((await visitor.evaluate(() => document.documentElement.scrollWidth)) <= options.viewport.width + 1)
    await context.close()
  })

  await step('leaving the page lets go of the notes and stops what is playing', async () => {
    await page.getByRole('button', { name: 'Listen' }).click()
    await lit(60)
    await showPiano()
    await hold(69)
    await lit(69)
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true })
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await unlit(69)
    await unlit(60)
    await page.getByRole('button', { name: 'Listen' }).waitFor()
    await letGo(69)
    await page.evaluate(() => {
      delete document.hidden
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await hold(69)
    await lit(69)
    await page.evaluate(() => window.dispatchEvent(new Event('blur')))
    await unlit(69)
    await letGo(69)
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

    await step('tapping Space does not lift the sustain button', async () => {
      const pedal = await page.getByRole('button', { name: 'Hold to sustain' }).boundingBox()
      await page.mouse.move(pedal.x + 20, pedal.y + 15)
      await page.mouse.down()
      await page.keyboard.press('KeyC')
      await page.keyboard.press('Space')
      await page.waitForTimeout(100)
      await lit(50)
      await page.getByRole('button', { name: 'Hold to sustain', pressed: true }).waitFor()
      await page.mouse.up()
      await unlit(50)
      await page.getByRole('button', { name: 'Hold to sustain', pressed: false }).waitFor()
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

    await step('Space sustains after a click on a list or a switch, and works them after Tab', async () => {
      const sustains = async () => {
        await page.keyboard.down('Space')
        await page.keyboard.press('KeyC')
        await page.waitForTimeout(100)
        await lit(50)
        await page.keyboard.up('Space')
        await unlit(50)
      }
      await page.locator('#waveform').click()
      await page.getByRole('option', { name: 'Soft' }).click()
      await sustains()
      const notes = page.getByRole('switch', { name: 'Notes' })
      await notes.click()
      await sustains()
      await page.getByRole('switch', { name: 'Notes', checked: false }).waitFor()

      await notes.focus()
      await page.keyboard.press('Space')
      await page.getByRole('switch', { name: 'Notes', checked: true }).waitFor()
      await page.locator('#waveform').focus()
      await page.keyboard.press('Space')
      const focused = (name) => page.locator('[role="option"]:focus', { hasText: name }).waitFor()
      await focused('Soft')
      await page.keyboard.press('ArrowUp')
      await focused('Piano')
      await page.keyboard.press('Enter')
      await page.locator('#waveform').getByText('Piano').waitFor()
      assert.equal(await page.evaluate(() => document.activeElement.id), 'waveform')
      await page.evaluate(() => document.activeElement.blur())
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
    await showPiano()
    const points = await Promise.all([60, 64, 67].map(pointOn))
    await touch('touchStart', points)
    for (const midi of [60, 64, 67]) await lit(midi)
    await liftFinger(2, points[2])
    await unlit(67)
    await lit(64)
    await touch('touchEnd')
    for (const midi of [60, 64]) await unlit(midi)
  })

  await step('a touch that the phone takes over lets go of its note', async () => {
    await touch('touchStart', [await pointOn(64)])
    await lit(64)
    await touch('touchCancel')
    await unlit(64)
  })

  await step('a finger slides from key to key', async () => {
    await showPiano()
    await touch('touchStart', [await pointOn(60)])
    await touch('touchMove', [await pointOn(62)])
    await lit(62)
    await unlit(60)
    await touch('touchEnd')
    await unlit(62)
  })

  await step('the sustain button holds notes', async () => {
    await showPiano()
    const pedal = await page.getByRole('button', { name: 'Hold to sustain' }).boundingBox()
    const pedalPoint = { x: pedal.x + 20, y: pedal.y + 15 }
    await touch('touchStart', [pedalPoint])
    const keyPoint = await pointOn(60)
    await touch('touchStart', [pedalPoint, keyPoint])
    await lit(60)
    await liftFinger(1, keyPoint)
    await page.waitForTimeout(100)
    await lit(60)
    const pressed = page.getByRole('button', { name: 'Hold to sustain', pressed: true })
    await pressed.waitFor()
    await touch('touchEnd')
    await unlit(60)
    await pressed.waitFor({ state: 'detached' })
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

  if (device !== 'phone') return
  await step('everything also fits a very narrow phone', async () => {
    await page.setViewportSize({ width: 320, height: 640 })
    await page.getByRole('button', { name: 'Record', exact: true }).click()
    await hold(64)
    await letGo(64)
    await page.getByRole('button', { name: 'Stop recording' }).click()
    await page.getByRole('button', { name: 'Play along' }).click()
    await target(60)
    assert.ok((await page.evaluate(() => document.documentElement.scrollWidth)) <= 320, 'the page is too wide')
    const cutOff = await page.locator('button:visible').evaluateAll((buttons) =>
      buttons
        .filter((button) => {
          const { left, right } = button.getBoundingClientRect()
          return left < 0 || right > 320.5
        })
        .map((button) => button.ariaLabel ?? button.innerText)
    )
    assert.deepEqual(cutOff, [])
    await page.setViewportSize(options.viewport)
  })
}
