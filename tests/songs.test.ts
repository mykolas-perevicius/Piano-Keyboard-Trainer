import assert from 'node:assert/strict'
import { test } from 'node:test'
import { midiToNoteName } from '../src/audio/midi'
import { keyMapper } from '../src/input/KeyMapper'
import { getNoteRange, getPianoView } from '../src/lib/pianoLayout'
import { getBar, getBarCount, getBarsOf, getPartNotes, getSong, parseMelody, SONGS } from '../src/songs/songs'

test('a melody is read with lengths, sharps, rests and bar lines', () => {
  assert.deepEqual(parseMelody(' C4 D#4:.5 | -:1.5 G3:2 '), [
    { midi: 60, start: 0, beats: 1 },
    { midi: 63, start: 1, beats: 0.5 },
    { midi: 55, start: 3, beats: 2 },
  ])
})

test('a typo in a melody is an error, not a missing note', () => {
  for (const text of ['H4', 'C', 'C4:', 'C4:0', 'c4', '-4']) {
    assert.throws(() => parseMelody(text), /Not a note/, text)
  }
})

test('a bar line in the wrong place is an error', () => {
  assert.equal(parseMelody('G4 | C4 D4 E4:2 | F4:2', 4, 1).length, 5)
  assert.throws(() => parseMelody('C4 D4 E4 | F4', 4), /Not a full bar/)
  assert.throws(() => parseMelody('G4 | C4 D4 E4 F4 |', 4), /Not a full bar/)
})

test('bars are counted from the first full one', () => {
  assert.deepEqual(SONGS.map(getBarCount), [16, 12, 8, 8])
  assert.equal(getBar(getSong('ode-to-joy'), 3.5), 1)
  assert.equal(getBar(getSong('ode-to-joy'), 4), 2)
  assert.deepEqual([0, 0.5, 1, 3.5, 4].map((beat) => getBar(getSong('fur-elise'), beat)), [1, 1, 1, 1, 2])
})

test('a part of a song has the notes of its bars', () => {
  const play = (id: Parameters<typeof getSong>[0], from: number, to: number) =>
    getPartNotes(getSong(id), { from, to }).map(({ midi }) => midiToNoteName(midi)).join(' ')
  assert.equal(play('twinkle', 2, 3), 'A4 A4 G4 F4 F4 E4 E4')
  assert.equal(play('fur-elise', 1, 1), 'E5 D#5 E5 D#5 E5 B4 D5 C5') // With the upbeat
  for (const song of SONGS) {
    assert.deepEqual(getPartNotes(song, { from: 1, to: getBarCount(song) }), song.notes)
    for (let bar = 1; bar <= getBarCount(song); bar++) assert.ok(getPartNotes(song, { from: bar, to: bar }).length > 0)
  }
  const song = getSong('twinkle')
  assert.deepEqual(getBarsOf(song, [song.notes[9], song.notes[4]]), { from: 2, to: 3 })
})

test('every song fills whole bars', () => {
  const bars = { 'ode-to-joy': [16, 4], twinkle: [12, 4], 'frere-jacques': [8, 4] } as const
  for (const [id, [count, beats]] of Object.entries(bars)) {
    const last = getSong(id as keyof typeof bars).notes.at(-1)!
    assert.equal(last.start + last.beats, count * beats, id)
  }
  // Für Elise: an upbeat of one eighth note, then 7 bars of three and the last A
  const last = getSong('fur-elise').notes.at(-1)!
  assert.equal(last.start, 1 + 7 * 3)
})

test('the melodies start as they should', () => {
  const start = (id: Parameters<typeof getSong>[0]) =>
    getSong(id).notes.slice(0, 9).map(({ midi }) => midiToNoteName(midi)).join(' ')
  assert.equal(start('ode-to-joy'), 'E4 E4 F4 G4 G4 F4 E4 D4 C4')
  assert.equal(start('twinkle'), 'C4 C4 G4 G4 A4 A4 G4 F4 F4')
  assert.equal(start('frere-jacques'), 'C4 D4 E4 C4 C4 D4 E4 C4 E4')
  assert.equal(start('fur-elise'), 'E5 D#5 E5 D#5 E5 B4 D5 C5 A4')
})

test('every song is playable on the default keys and fits a phone at once', () => {
  keyMapper.setBaseMidi(48)
  for (const { id, notes } of SONGS) {
    const midis = notes.map(({ midi }) => midi)
    assert.ok(midis.every((midi) => keyMapper.isPlayable(midi)), id)
    const range = getNoteRange(midis)!
    for (const width of [344, 358]) { // 360 and 390 px wide phones
      const view = getPianoView({ width, baseMidi: 48, octaveShift: 0, range })
      assert.ok(view.low <= range.low && view.high >= range.high, `${id} on ${width}px`)
    }
  }
})
