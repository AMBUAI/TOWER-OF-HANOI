import { MAX_RINGS, type PegIndex } from '../engine/hanoi.ts'

/**
 * Every number the board needs is derived from the measured box plus the ring
 * count. Nothing is hard-coded in CSS, so 1 ring and 100 rings both fit exactly
 * and stay crisp at any viewport size.
 */
export interface BoardGeometry {
  readonly width: number
  readonly height: number
  readonly padX: number
  readonly gap: number
  readonly colWidth: number
  readonly baseHeight: number
  readonly baseTop: number
  readonly poleTop: number
  readonly poleHeight: number
  readonly pegInnerHeight: number
  readonly ringHeight: number
  readonly ringMaxWidth: number
  readonly ringMinWidth: number
  readonly columnLeft: (peg: PegIndex) => number
  /** Ring width for a given ring size (1 = smallest, ringCount = largest). */
  readonly ringWidth: (size: number) => number
  /** Distance from the bottom of the board to the bottom of the n-th ring. */
  readonly ringBottom: (indexFromBottom: number) => number
  readonly ringLeft: (peg: PegIndex, size: number) => number
}

export const BOARD_PAD_X = 12
export const BOARD_GAP = 10
export const BASE_HEIGHT = 22
export const TOP_RESERVE = 34
export const RING_HEIGHT_MIN = 3
export const RING_HEIGHT_MAX = 20
const RING_WIDTH_MIN_RATIO = 0.34
const RING_WIDTH_SPAN_RATIO = 0.86

export function computeGeometry(width: number, height: number, ringCount: number): BoardGeometry {
  const safeWidth = Math.max(180, width)
  const safeHeight = Math.max(220, height)
  const rings = Math.min(MAX_RINGS, Math.max(1, Math.trunc(ringCount) || 1))

  const colWidth = (safeWidth - BOARD_PAD_X * 2 - BOARD_GAP * 2) / 3
  const baseTop = safeHeight - BASE_HEIGHT
  const poleTop = TOP_RESERVE
  const available = Math.max(80, baseTop - poleTop)

  const ringHeight = Math.min(RING_HEIGHT_MAX, Math.max(RING_HEIGHT_MIN, available / rings))
  const pegInnerHeight = ringHeight * rings

  const ringMaxWidth = Math.max(24, colWidth * RING_WIDTH_SPAN_RATIO)
  const ringMinWidth = Math.max(12, ringMaxWidth * RING_WIDTH_MIN_RATIO)

  const columnLeft = (peg: PegIndex) => BOARD_PAD_X + peg * (colWidth + BOARD_GAP)

  const ringWidth = (size: number) => {
    if (rings <= 1) return ringMaxWidth * 0.62
    const ratio = (Math.min(rings, Math.max(1, size)) - 1) / (rings - 1)
    return ringMinWidth + (ringMaxWidth - ringMinWidth) * ratio
  }

  const ringBottom = (indexFromBottom: number) => BASE_HEIGHT + indexFromBottom * ringHeight

  const ringLeft = (peg: PegIndex, size: number) => columnLeft(peg) + (colWidth - ringWidth(size)) / 2

  return {
    width: safeWidth,
    height: safeHeight,
    padX: BOARD_PAD_X,
    gap: BOARD_GAP,
    colWidth,
    baseHeight: BASE_HEIGHT,
    baseTop,
    poleTop,
    poleHeight: available,
    pegInnerHeight,
    ringHeight,
    ringMaxWidth,
    ringMinWidth,
    columnLeft,
    ringWidth,
    ringBottom,
    ringLeft,
  }
}

/** Maps a pointer position to a peg, with a tolerance band around the board. */
export function pegFromClientX(clientX: number, boardRect: DOMRect, geometry: BoardGeometry, tolerance = 60): PegIndex | null {
  const x = clientX - boardRect.left
  if (x < -tolerance || x > geometry.width + tolerance) return null

  const step = geometry.colWidth + geometry.gap
  const raw = Math.floor((x - geometry.padX + geometry.gap / 2) / step)
  return Math.min(2, Math.max(0, raw)) as PegIndex
}
