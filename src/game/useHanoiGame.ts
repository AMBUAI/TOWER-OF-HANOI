import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  applyMove,
  canMove,
  clampRingCount,
  createGameState,
  isSolved,
  minimumMoves,
  topRing,
  type GameState,
  type MoveRecord,
  type MoveRejection,
  type PegIndex,
} from '../engine/hanoi.ts'

/** How long the travelling-ring animation lasts (also drives input expectations). */
export const FLIGHT_MS = 220

/** Undo keeps a rolling window of in-memory snapshots — never persisted. */
const UNDO_LIMIT = 500

export type Phase = 'select' | 'playing' | 'won'

export interface GameConfig {
  readonly ringCount: number
  readonly startPeg: PegIndex
  readonly targetPeg: PegIndex
}

export interface Rejection {
  readonly id: number
  readonly reason: MoveRejection
  readonly peg: PegIndex
}

export interface LastMove extends MoveRecord {
  readonly seq: number
}

export interface Session {
  readonly config: GameConfig
  readonly state: GameState
  readonly phase: 'playing' | 'won'
  readonly undo: readonly GameState[]
  readonly lastMove: LastMove | null
  readonly rejection: Rejection | null
  readonly selectedPeg: PegIndex | null
  readonly startedAt: number
  readonly finalElapsedMs: number
}

export interface HanoiGame {
  readonly session: Session | null
  readonly phase: Phase
  readonly lastConfig: GameConfig
  readonly minimumMoveCount: bigint
  readonly canUndo: boolean
  readonly start: (config: GameConfig) => void
  readonly restart: () => void
  readonly exitToSelect: () => void
  readonly tapPeg: (peg: PegIndex) => void
  readonly dragRing: (from: PegIndex, to: PegIndex) => void
  readonly selectPeg: (peg: PegIndex) => void
  readonly deselect: () => void
  readonly undo: () => void
}

const DEFAULT_CONFIG: GameConfig = { ringCount: 10, startPeg: 0, targetPeg: 2 }

function normaliseConfig(config: GameConfig): GameConfig {
  const ringCount = clampRingCount(config.ringCount)
  const startPeg = config.startPeg
  const targetPeg = config.targetPeg === startPeg ? (((startPeg + 1) % 3) as PegIndex) : config.targetPeg
  return { ringCount, startPeg, targetPeg }
}

/**
 * Owns the whole playable session in volatile memory: position, move count,
 * timer origin, selection, undo window. Nothing is written to storage and
 * nothing survives a reload — which is exactly what the brief demands.
 */
export function useHanoiGame(): HanoiGame {
  const [session, setSession] = useState<Session | null>(null)
  const sessionRef = useRef<Session | null>(null)
  const rejectionSeq = useRef(0)
  const moveSeq = useRef(0)
  const [lastConfig, setLastConfig] = useState<GameConfig>(DEFAULT_CONFIG)

  // Keep the authoritative mirror in lock-step with the rendered value so input
  // handlers always read the freshest state, even inside the same tick.
  const commit = useCallback((next: Session | null) => {
    sessionRef.current = next
    setSession(next)
  }, [])

  useEffect(() => {
    sessionRef.current = session
  }, [session])

  const start = useCallback(
    (config: GameConfig) => {
      const normalised = normaliseConfig(config)
      moveSeq.current = 0
      setLastConfig(normalised)
      commit({
        config: normalised,
        state: createGameState(normalised.ringCount, normalised.startPeg),
        phase: 'playing',
        undo: [],
        lastMove: null,
        rejection: null,
        selectedPeg: null,
        startedAt: performance.now(),
        finalElapsedMs: 0,
      })
    },
    [commit],
  )

  const restart = useCallback(() => {
    const current = sessionRef.current
    if (!current) return
    start(current.config)
  }, [start])

  const exitToSelect = useCallback(() => {
    sessionRef.current = null
    setSession(null)
  }, [])

  const reject = useCallback(
    (current: Session, reason: MoveRejection, peg: PegIndex) => {
      rejectionSeq.current += 1
      commit({ ...current, rejection: { id: rejectionSeq.current, reason, peg } })
    },
    [commit],
  )

  const moveRings = useCallback(
    (from: PegIndex, to: PegIndex) => {
      const current = sessionRef.current
      if (!current || current.phase !== 'playing') return

      const result = applyMove(current.state, from, to)
      if (!result) {
        const check = canMove(current.state.pegs, from, to)
        reject(current, check.ok ? 'SAME_PEG' : check.reason, to)
        return
      }

      moveSeq.current += 1
      const won = isSolved(result.state, current.config.targetPeg)
      const now = performance.now()

      commit({
        ...current,
        state: result.state,
        phase: won ? 'won' : 'playing',
        undo: [...current.undo, current.state].slice(-UNDO_LIMIT),
        lastMove: { ...result.record, seq: moveSeq.current },
        rejection: null,
        selectedPeg: null,
        finalElapsedMs: won ? Math.round(now - current.startedAt) : current.finalElapsedMs,
      })
    },
    [commit, reject],
  )

  const selectPeg = useCallback(
    (peg: PegIndex) => {
      const current = sessionRef.current
      if (!current || current.phase !== 'playing' || current.selectedPeg === peg) return
      commit({ ...current, selectedPeg: peg, rejection: null })
    },
    [commit],
  )

  const deselect = useCallback(() => {
    const current = sessionRef.current
    if (!current || current.selectedPeg === null) return
    commit({ ...current, selectedPeg: null, rejection: null })
  }, [commit])

  /** Tap-to-move: pick up the top ring, then drop it on another peg. */
  const tapPeg = useCallback(
    (peg: PegIndex) => {
      const current = sessionRef.current
      if (!current || current.phase !== 'playing') return

      if (current.selectedPeg === null) {
        if (topRing(current.state.pegs, peg) === null) {
          reject(current, 'EMPTY_SOURCE', peg)
          return
        }
        commit({ ...current, selectedPeg: peg, rejection: null })
        return
      }

      if (current.selectedPeg === peg) {
        commit({ ...current, selectedPeg: null, rejection: null })
        return
      }

      moveRings(current.selectedPeg, peg)
    },
    [commit, moveRings, reject],
  )

  /** Drag-and-drop: the ring is already in hand, so we attempt the move directly. */
  const dragRing = useCallback(
    (from: PegIndex, to: PegIndex) => {
      if (from === to) return
      moveRings(from, to)
    },
    [moveRings],
  )

  const undo = useCallback(() => {
    const current = sessionRef.current
    if (!current || current.phase !== 'playing' || current.undo.length === 0) return
    const previous = current.undo[current.undo.length - 1]
    commit({
      ...current,
      state: previous,
      undo: current.undo.slice(0, -1),
      selectedPeg: null,
      rejection: null,
      lastMove: null,
    })
  }, [commit])

  const minimumMoveCount = useMemo(() => minimumMoves(session?.config.ringCount ?? lastConfig.ringCount), [session, lastConfig])

  return {
    session,
    phase: session ? session.phase : 'select',
    lastConfig: session?.config ?? lastConfig,
    minimumMoveCount,
    canUndo: Boolean(session && session.phase === 'playing' && session.undo.length > 0),
    start,
    restart,
    exitToSelect,
    tapPeg,
    dragRing,
    selectPeg,
    deselect,
    undo,
  }
}
