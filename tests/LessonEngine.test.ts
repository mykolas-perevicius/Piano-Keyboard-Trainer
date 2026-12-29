import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  calculateAccuracy,
  generateSequence,
  getPerformanceRating,
  scoreNote,
  type LessonMode,
} from '../src/lessons/LessonEngine'

const sequence = (mode: LessonMode, repeatCount = 1) =>
  generateSequence({ scaleId: 'pentatonic_major', rootMidi: 60, mode, repeatCount })

test('ascending runs root to octave, and repeats', () => {
  assert.deepEqual(sequence('ascending'), [60, 62, 64, 67, 69, 72])
  assert.deepEqual(sequence('ascending', 2), [...sequence('ascending'), ...sequence('ascending')])
  assert.deepEqual(sequence('ascending', 0), [])
})

test('descending starts on the octave', () => {
  assert.deepEqual(sequence('descending'), [72, 69, 67, 64, 62, 60])
})

test('up and down plays the top note once', () => {
  assert.deepEqual(sequence('both'), [60, 62, 64, 67, 69, 72, 69, 67, 64, 62, 60])
})

test('random keeps the same notes', () => {
  assert.deepEqual(sequence('random').sort((a, b) => a - b), sequence('ascending'))
})

test('accuracy', () => {
  assert.equal(calculateAccuracy(0, 0), 100)
  assert.equal(calculateAccuracy(8, 0), 100)
  assert.equal(calculateAccuracy(2, 1), 67)
  assert.equal(calculateAccuracy(0, 3), 0)
})

test('rating thresholds', () => {
  assert.deepEqual([100, 95, 94, 85, 84, 70, 69, 50, 49, 0].map(getPerformanceRating), [
    'Perfect!', 'Perfect!', 'Excellent!', 'Excellent!', 'Good', 'Good',
    'Keep Practicing', 'Keep Practicing', 'Needs Work', 'Needs Work',
  ])
})

const start = (sequence: number[]) => ({
  sequence,
  currentIndex: 0,
  stats: { correct: 0, wrong: 0, streak: 0, bestStreak: 0 },
})

test('a clean run scores every note and ends the lesson', () => {
  const lesson = start([60, 62, 64])
  const results = lesson.sequence.map((midi) => {
    const result = scoreNote(lesson, midi)
    lesson.currentIndex = result.currentIndex
    lesson.stats = result.stats
    return [result.correct, result.next, result.done]
  })
  assert.deepEqual(results, [
    [true, 62, false],
    [true, 64, false],
    [true, null, true],
  ])
  assert.deepEqual(lesson.stats, { correct: 3, wrong: 0, streak: 3, bestStreak: 3 })
})

test('a wrong note keeps the target, ends the streak and keeps the best one', () => {
  const lesson = { ...start([60, 62, 64]), currentIndex: 2, stats: { correct: 2, wrong: 0, streak: 2, bestStreak: 2 } }
  const result = scoreNote(lesson, 65)
  assert.equal(result.correct, false)
  assert.equal(result.next, 64)
  assert.equal(result.currentIndex, 2)
  assert.deepEqual(result.stats, { correct: 2, wrong: 1, streak: 0, bestStreak: 2 })
  assert.deepEqual(lesson.stats, { correct: 2, wrong: 0, streak: 2, bestStreak: 2 })
})

test('advanceOnWrong moves on after a wrong note, also off the last one', () => {
  const first = scoreNote(start([60, 62]), 61, true)
  assert.deepEqual([first.correct, first.next, first.currentIndex, first.done], [false, 62, 1, false])
  const last = scoreNote({ ...start([60, 62]), currentIndex: 1 }, 61, true)
  assert.deepEqual([last.next, last.done, last.stats.wrong], [null, true, 1])
})

test('notes after the end are not scored', () => {
  const lesson = { ...start([60]), currentIndex: 1 }
  const result = scoreNote(lesson, 60)
  assert.equal(result.done, true)
  assert.deepEqual(result.stats, lesson.stats)
})
