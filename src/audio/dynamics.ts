/*
 * What keeps many notes at once from distorting
 */

/**
 * Turns down loud chords, gently. Quiet notes come out a little louder than they
 * went in, since a compressor makes up for what it takes away.
 */
export function createLimiter(context: BaseAudioContext): DynamicsCompressorNode {
  const limiter = context.createDynamicsCompressor()
  limiter.threshold.value = -20
  limiter.knee.value = 12
  limiter.ratio.value = 6
  limiter.attack.value = 0.003
  limiter.release.value = 0.2
  return limiter
}

const LOUDEST_INPUT = 4
const BEND_FROM = 0.7

/** Same as the input up to 0.7, and from there on ever closer to 1 without reaching it */
export function bend(level: number): number {
  const size = Math.abs(level)
  if (size <= BEND_FROM) return level
  const room = 1 - BEND_FROM
  return Math.sign(level) * (BEND_FROM + room * Math.tanh((size - BEND_FROM) / room))
}

/**
 * The last stop before the speaker: rounds off peaks that would be cut off flat,
 * which sounds harsh. Returns the way in and the way out.
 */
export function createSoftClip(context: BaseAudioContext): { input: GainNode; output: WaveShaperNode } {
  // A shaper takes nothing above 1, so scale down first
  const input = context.createGain()
  input.gain.value = 1 / LOUDEST_INPUT
  const output = context.createWaveShaper()
  output.curve = Float32Array.from({ length: 4097 }, (_, i) => bend((i / 2048 - 1) * LOUDEST_INPUT))
  input.connect(output)
  return { input, output }
}
