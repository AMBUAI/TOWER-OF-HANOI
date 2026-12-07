import { formatBigInt } from '../engine/hanoi.ts'

/** `MM:SS`, or `H:MM:SS` once the session passes an hour. */
export function formatTime(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000))
  const seconds = totalSeconds % 60
  const minutes = Math.floor(totalSeconds / 60) % 60
  const hours = Math.floor(totalSeconds / 3600)
  const pad = (value: number) => value.toString().padStart(2, '0')

  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`
}

/** Thousands-separated integer for counters that stay inside safe-integer range. */
export function formatCount(value: number): string {
  if (!Number.isFinite(value)) return '0'
  return formatBigInt(BigInt(Math.trunc(value)))
}

/** `1 key` / `3 keys` helper for labels. */
export function plural(count: number, singular: string, pluralForm = `${singular}S`): string {
  return count === 1 ? singular : pluralForm
}
