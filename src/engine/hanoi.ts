/**
 * Tower of Hanoi — pure rules engine.
 *
 * This module is intentionally free of any DOM / React / styling concerns so the
 * rules can be reasoned about (and tested) in isolation.
 *
 * Representation notes
 * --------------------
 * - A peg is a stack of ring sizes stored bottom-first: `[largest, ..., smallest]`.
 * - Ring size `1` is the smallest ring, ring size `ringCount` is the largest.
 * - Theoretical move counts grow past `Number.MAX_SAFE_INTEGER` for 54+ rings,
 *   so every theoretical count is computed with `BigInt` (never `Number`).
 * - No solution sequence is ever generated or cached: the state is the only
 *   thing that exists, and it is tiny (three number arrays).
 */

export type PegIndex = 0 | 1 | 2

export type Pegs = readonly [readonly number[], readonly number[], readonly number[]]

export interface GameState {
  /** Number of rings in play (1..100). */
  readonly ringCount: number
  /** The three pegs; every array is ordered bottom (index 0) to top. */
  readonly pegs: Pegs
  /** Legal moves performed so far. */
  readonly moves: number
}

export type MoveRejection = 'SAME_PEG' | 'EMPTY_SOURCE' | 'LARGER_ON_SMALLER'

export type MoveCheck = { readonly ok: true } | { readonly ok: false; readonly reason: MoveRejection }

export interface MoveRecord {
  readonly from: PegIndex
  readonly to: PegIndex
  /** Size of the ring that travelled. */
  readonly ring: number
}

export const PEG_INDICES: readonly PegIndex[] = [0, 1, 2]

export const PEG_LABELS: readonly string[] = ['LEFT', 'MID', 'RIGHT']

export const MIN_RINGS = 1
export const MAX_RINGS = 100
export const DEFAULT_RINGS = 10

export const REJECTION_MESSAGES: Record<MoveRejection, string> = {
  SAME_PEG: 'RING IS ALREADY ON THAT PEG',
  EMPTY_SOURCE: 'THAT PEG HAS NO RING TO MOVE',
  LARGER_ON_SMALLER: 'A BIGGER RING CANNOT SIT ON A SMALLER ONE',
}

/**
 * Coerces arbitrary input (slider, text field, keyboard) into a legal ring
 * count. Non-numeric input falls back to {@link DEFAULT_RINGS}; out-of-range
 * numbers are clamped into 1..100.
 */
export function clampRingCount(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_RINGS
  return Math.min(MAX_RINGS, Math.max(MIN_RINGS, Math.round(value)))
}

/** Builds the opening position: the whole tower stacked on `startPeg`. */
export function createGameState(ringCount: number, startPeg: PegIndex): GameState {
  const count = clampRingCount(ringCount)
  const tower: number[] = []
  for (let size = count; size >= 1; size -= 1) tower.push(size)

  const pegs: [number[], number[], number[]] = [[], [], []]
  pegs[startPeg] = tower

  return { ringCount: count, pegs, moves: 0 }
}

/** Size of the movable (top-most) ring on a peg, or `null` when the peg is empty. */
export function topRing(pegs: Pegs, peg: PegIndex): number | null {
  const stack = pegs[peg]
  return stack.length === 0 ? null : stack[stack.length - 1]
}

/** Applies the three rules: one ring at a time, top only, never bigger on smaller. */
export function canMove(pegs: Pegs, from: PegIndex, to: PegIndex): MoveCheck {
  if (from === to) return { ok: false, reason: 'SAME_PEG' }
  if (pegs[from].length === 0) return { ok: false, reason: 'EMPTY_SOURCE' }

  const moving = topRing(pegs, from) as number
  const target = topRing(pegs, to)
  if (target !== null && target < moving) return { ok: false, reason: 'LARGER_ON_SMALLER' }

  return { ok: true }
}

/**
 * Returns the next state for a legal move, or `null` when the move breaks a
 * rule. Never mutates the incoming state.
 */
export function applyMove(state: GameState, from: PegIndex, to: PegIndex): { state: GameState; record: MoveRecord } | null {
  const check = canMove(state.pegs, from, to)
  if (!check.ok) return null

  const pegs: [number[], number[], number[]] = [state.pegs[0].slice(), state.pegs[1].slice(), state.pegs[2].slice()]
  const ring = pegs[from].pop() as number
  pegs[to].push(ring)

  return { state: { ...state, pegs, moves: state.moves + 1 }, record: { from, to, ring } }
}

/** Victory is a full, correctly ordered tower on the designated destination peg. */
export function isSolved(state: GameState, targetPeg: PegIndex): boolean {
  const stack = state.pegs[targetPeg]
  if (stack.length !== state.ringCount) return false
  for (let i = 0; i < stack.length; i += 1) {
    if (stack[i] !== state.ringCount - i) return false
  }
  return true
}

/**
 * `2^n - 1`, the minimum number of moves needed to solve the puzzle.
 * Computed with BigInt so 64+ rings stay exact.
 */
export function minimumMoves(ringCount: number): bigint {
  const n = Math.trunc(ringCount)
  if (!Number.isFinite(n) || n <= 0) return 0n
  return (1n << BigInt(n)) - 1n
}

/** Groups a BigInt with thousands separators, e.g. `1267650600228229401496703205375n`. */
export function formatBigInt(value: bigint): string {
  const negative = value < 0n
  const digits = (negative ? -value : value).toString()
  let out = ''
  for (let i = 0; i < digits.length; i += 1) {
    if (i > 0 && (digits.length - i) % 3 === 0) out += ','
    out += digits[i]
  }
  return negative ? `-${out}` : out
}

/** Compact notation for very large counts, e.g. `1.26e+30`. */
export function scientificBigInt(value: bigint, digits = 2): string {
  const text = value.toString()
  if (text.length <= 9) return formatBigInt(value)
  return `${text[0]}.${text.slice(1, 1 + digits)}e+${text.length - 1}`
}
