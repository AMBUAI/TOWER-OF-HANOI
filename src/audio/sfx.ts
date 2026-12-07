/**
 * Tiny retro sound engine built on the Web Audio API — no audio files, no
 * external requests, no autoplay. The audio context is only created inside the
 * first `play()` call, which always happens after a user gesture.
 */

export type SfxName = 'button' | 'select' | 'launch' | 'drop' | 'invalid' | 'win' | 'undo'

interface Tone {
  /** Frequency in Hz. */
  readonly freq: number
  /** Duration in seconds. */
  readonly dur: number
  readonly type?: OscillatorType
  readonly gain?: number
  /** Offset from the start of the cue, in seconds. */
  readonly at?: number
  /** Optional glide target frequency. */
  readonly glideTo?: number
}

const CUES: Record<SfxName, readonly Tone[]> = {
  button: [{ freq: 700, dur: 0.05, type: 'square', gain: 0.14 }],
  select: [
    { freq: 880, dur: 0.05, type: 'square', gain: 0.14 },
    { freq: 1245, dur: 0.05, type: 'square', gain: 0.08, at: 0.05 },
  ],
  launch: [
    { freq: 320, dur: 0.1, type: 'triangle', gain: 0.18, glideTo: 720 },
    { freq: 960, dur: 0.06, type: 'square', gain: 0.07, at: 0.06 },
  ],
  drop: [
    { freq: 220, dur: 0.08, type: 'triangle', gain: 0.2, glideTo: 140 },
    { freq: 440, dur: 0.05, type: 'square', gain: 0.06, at: 0.01 },
  ],
  undo: [
    { freq: 620, dur: 0.06, type: 'square', gain: 0.12 },
    { freq: 420, dur: 0.08, type: 'square', gain: 0.12, at: 0.06 },
  ],
  invalid: [
    { freq: 200, dur: 0.11, type: 'sawtooth', gain: 0.12 },
    { freq: 130, dur: 0.16, type: 'sawtooth', gain: 0.12, at: 0.1 },
  ],
  win: [
    { freq: 523.25, dur: 0.14, type: 'square', gain: 0.13 },
    { freq: 659.25, dur: 0.14, type: 'square', gain: 0.13, at: 0.13 },
    { freq: 783.99, dur: 0.14, type: 'square', gain: 0.13, at: 0.26 },
    { freq: 1046.5, dur: 0.3, type: 'square', gain: 0.15, at: 0.39 },
    { freq: 1318.51, dur: 0.36, type: 'triangle', gain: 0.12, at: 0.52 },
    { freq: 1567.98, dur: 0.42, type: 'triangle', gain: 0.1, at: 0.6 },
  ],
}

let context: AudioContext | null = null

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  if (context) return context

  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null

  try {
    context = new Ctor()
  } catch {
    return null
  }
  return context
}

function playTone(ctx: AudioContext, tone: Tone, startAt: number) {
  const oscillator = ctx.createOscillator()
  const amp = ctx.createGain()

  oscillator.type = tone.type ?? 'square'
  oscillator.frequency.setValueAtTime(tone.freq, startAt)
  if (tone.glideTo) oscillator.frequency.exponentialRampToValueAtTime(Math.max(40, tone.glideTo), startAt + tone.dur)

  const peak = tone.gain ?? 0.12
  amp.gain.setValueAtTime(0.0001, startAt)
  amp.gain.exponentialRampToValueAtTime(peak, startAt + 0.008)
  amp.gain.exponentialRampToValueAtTime(0.0001, startAt + tone.dur)

  oscillator.connect(amp)
  amp.connect(ctx.destination)
  oscillator.start(startAt)
  oscillator.stop(startAt + tone.dur + 0.02)
}

/** Fires a cue. Safe to call when audio is unavailable or muted. */
export function playSfx(name: SfxName, enabled: boolean): void {
  if (!enabled) return

  const ctx = getContext()
  if (!ctx) return

  try {
    if (ctx.state === 'suspended') void ctx.resume()
    const start = ctx.currentTime + 0.01
    for (const tone of CUES[name]) playTone(ctx, tone, start + (tone.at ?? 0))
  } catch {
    /* audio is a nicety — never let it break the game */
  }
}

/** Releases the audio context (used when the sound toggle is switched off). */
export function closeAudio(): void {
  if (!context) return
  const ctx = context
  context = null
  try {
    void ctx.close()
  } catch {
    /* ignore */
  }
}
