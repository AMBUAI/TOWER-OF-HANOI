import { useEffect, useRef } from 'react'
import { formatBigInt, scientificBigInt } from '../engine/hanoi.ts'
import { formatCount, formatTime } from '../utils/format.ts'
import { PixelText } from './PixelText.tsx'
import { Particles } from './Particles.tsx'

export interface VictoryScreenProps {
  ringCount: number
  moves: number
  elapsedMs: number
  minimumMoveCount: bigint
  reducedMotion: boolean
  onPlayAgain: () => void
  onChooseRings: () => void
}

export function VictoryScreen({
  ringCount,
  moves,
  elapsedMs,
  minimumMoveCount,
  reducedMotion,
  onPlayAgain,
  onChooseRings,
}: VictoryScreenProps) {
  const playAgainRef = useRef<HTMLButtonElement | null>(null)
  const exact = formatBigInt(minimumMoveCount)
  const perfect = BigInt(Math.trunc(moves)) === minimumMoveCount
  const extra = BigInt(Math.trunc(moves)) - minimumMoveCount

  useEffect(() => {
    playAgainRef.current?.focus()
  }, [])

  return (
    <div className="victory" role="dialog" aria-modal="true" aria-labelledby="victory-heading">
      <Particles disabled={reducedMotion} count={reducedMotion ? 0 : 96} />

      <div className="victory__panel">
        <h2 id="victory-heading" className="sr-only">
          Puzzle complete
        </h2>
        <PixelText className="victory__logo" text="PUZZLE COMPLETE!" scale={6} gap={1} color="#ffe066" shadowColor="#3d1d6b" />

        <p className={`victory__verdict${perfect ? ' is-perfect' : ''}`}>
          {perfect ? '\u2605 PERFECT SOLVE \u2605 MINIMUM MOVES MATCHED' : 'SOLVED \u2014 BUT NOT YET OPTIMAL'}
        </p>

        <dl className="victory__stats">
          <div className="victory__stat">
            <dt>RINGS SOLVED</dt>
            <dd>{formatCount(ringCount)}</dd>
          </div>
          <div className="victory__stat">
            <dt>TOTAL MOVES</dt>
            <dd>{formatCount(moves)}</dd>
          </div>
          <div className="victory__stat">
            <dt>ELAPSED TIME</dt>
            <dd>{formatTime(elapsedMs)}</dd>
          </div>
          <div className="victory__stat">
            <dt>THEORETICAL MINIMUM</dt>
            <dd title={exact}>{scientificBigInt(minimumMoveCount, 3)}</dd>
          </div>
        </dl>

        <p className="victory__exact" title={exact}>
          MINIMUM = <strong>{exact.length > 24 ? `${exact.slice(0, 12)}\u2026${exact.slice(-6)}` : exact}</strong> MOVES
          {perfect ? '' : ` \u00b7 YOU USED ${formatCount(moves)} (+${formatBigInt(extra)} EXTRA)`}
        </p>

        <div className="victory__actions">
          <button type="button" className="btn btn--primary" ref={playAgainRef} onClick={onPlayAgain}>
            PLAY AGAIN
          </button>
          <button type="button" className="btn btn--ghost" onClick={onChooseRings}>
            CHOOSE RINGS
          </button>
        </div>

        <p className="hint">NO SCORES ARE SAVED. CLOSE OR RELOAD AND EVERYTHING RESETS.</p>

        <p className="victory__dev">
          DEVELOPED BY <strong>PRAKALP STUDIOS</strong>
        </p>
      </div>
    </div>
  )
}
