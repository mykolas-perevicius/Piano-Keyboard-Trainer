// Renders the audio engine's own sound in the browser, faster than real time and
// without a speaker, and measures it. The built site keeps the engine to itself, so
// this takes the sources from Vite's development server.
import assert from 'node:assert/strict'
import { createServer } from 'vite'

export async function checkSound(browser, step) {
  const server = await createServer({ server: { port: 4174 }, logLevel: 'error' })
  await server.listen()
  const page = await browser.newPage()
  const url = `${server.resolvedUrls.local[0]}blank`
  await page.route(url, (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }))
  await page.goto(url)
  const render = (options) => page.evaluate(renderInPage, options)

  const chord = [36, 43, 48, 52, 55, 60, 64, 67, 72, 76]
  const ten = (velocity) => chord.map((midi, i) => ({ midi, velocity, at: i * 0.02, until: 4 }))

  await step('one piano note is as loud as the old sound, more or less', async () => {
    const one = { volume: 0.7, seconds: 1, notes: [{ midi: 60, velocity: 0.8, at: 0, until: 1 }] }
    const piano = await render({ ...one, sound: 'piano' })
    const soft = await render({ ...one, sound: 'triangle' })
    report('one note', { piano, soft })
    assert.ok(piano.peak > 0.15 && piano.peak < 0.7, `peak ${piano.peak}`)
    assert.ok(piano.loudness > soft.loudness * 0.25, `${piano.loudness} against ${soft.loudness}`)
  })

  await step('ten loud notes at full volume do not clip', async () => {
    const all = await render({ sound: 'piano', volume: 1, seconds: 5, notes: ten(1) })
    const usual = await render({ sound: 'piano', volume: 0.7, seconds: 5, notes: ten(0.8) })
    const soft = await render({ sound: 'triangle', volume: 1, seconds: 5, notes: ten(0.8).slice(3, 7) })
    report('ten notes', { all, usual, soft })
    for (const { peak } of [all, usual, soft]) assert.ok(peak < 1, `peak ${peak}`)
    assert.ok(usual.bentShare < 0.001, `${usual.bentShare} of the usual chord is rounded off`)
    assert.ok(all.bentShare < 0.02, `${all.bentShare} of the loudest chord is rounded off`)
  })

  await step('a harder strike is louder and brighter', async () => {
    const strike = (velocity) =>
      render({ sound: 'piano', volume: 0.7, seconds: 1, notes: [{ midi: 60, velocity, at: 0, until: 1 }] })
    const [gentle, hard] = [await strike(0.3), await strike(1)]
    report('velocity', { gentle, hard })
    assert.ok(hard.loudness > 1.8 * gentle.loudness)
    assert.ok(hard.brightness > 1.2 * gentle.brightness)
  })

  await step('letting go fades out without a click', async () => {
    for (const sound of ['piano', 'triangle']) {
      for (const midi of [40, 60, 76]) {
        // Struck again while it sounds, then let go
        const notes = [{ midi, velocity: 1, at: 0, until: 0.5 }, { midi, velocity: 1, at: 0.6, until: 1 }]
        const { steps, tail } = await render({ sound, volume: 0.7, seconds: 2, notes })
        for (const [time, before, after] of steps) {
          assert.ok(after <= before * 1.3 + 0.002, `${sound} ${midi}: a jump of ${after} at ${time}, ${before} before`)
        }
        assert.ok(tail < 0.0005, `${sound} ${midi}: ${tail} left`)
      }
    }
  })

  await step('ten notes under the pedal take little work', async () => {
    const { load } = await render({ sound: 'piano', volume: 0.7, seconds: 10, notes: ten(0.8) })
    const waves = await render({ sound: 'triangle', volume: 0.7, seconds: 10, notes: ten(0.8) })
    report('work', { piano: load, triangle: waves.load })
    assert.ok(load < 0.2, `${load} of the time`)
  })

  await page.close()
  await server.close()
}

function report(name, values) {
  const text = JSON.stringify(values, (key, value) =>
    key === 'steps' ? undefined : typeof value === 'number' ? Number(value.toPrecision(3)) : value
  )
  console.log(`::notice::sound: ${name}: ${text}`) // Shows on the run's page
}

async function renderInPage({ sound, volume, seconds, notes }) {
  const { AudioEngine } = await import('/src/audio/AudioEngine.ts')
  const rate = 44100
  const context = new OfflineAudioContext(1, seconds * rate, rate)
  const engine = new AudioEngine()
  engine.initialize(context)
  engine.setVolume(volume)
  engine.setSound(sound)

  const events = notes.flatMap(({ midi, velocity, at, until }) => [
    { at, run: () => engine.noteOn(midi, velocity) },
    { at: until, run: () => engine.noteOff(midi) },
  ])
  for (const time of new Set(events.map(({ at }) => at))) {
    const run = () => events.filter(({ at }) => at === time).forEach((event) => event.run())
    if (time === 0) run()
    else if (time < seconds) void context.suspend(time).then(() => (run(), context.resume()))
  }

  const startedAt = performance.now()
  const samples = (await context.startRendering()).getChannelData(0)
  const load = (performance.now() - startedAt) / 1000 / seconds

  let peak = 0
  let energy = 0
  let change = 0
  let bent = 0
  for (let i = 1; i < samples.length; i++) {
    const size = Math.abs(samples[i])
    peak = Math.max(peak, size)
    energy += size * size
    change += (samples[i] - samples[i - 1]) ** 2
    if (size > 0.7) bent++
  }

  // Largest step from one sample to the next, before and after each release
  const largestStep = (from, to) => {
    let largest = 0
    for (let i = Math.max(1, Math.round(from * rate)); i < to * rate; i++) {
      largest = Math.max(largest, Math.abs(samples[i] - samples[i - 1]))
    }
    return largest
  }
  const steps = notes
    .filter(({ until }) => until < seconds)
    .map(({ until }) => [until, largestStep(until - 0.05, until), largestStep(until, until + 0.05)])

  return {
    peak,
    loudness: Math.sqrt(energy / samples.length),
    brightness: Math.sqrt(change / energy),
    bentShare: bent / samples.length, // How much the soft clip had to do
    tail: samples.slice(-rate / 10).reduce((max, x) => Math.max(max, Math.abs(x)), 0),
    load,
    steps,
  }
}
