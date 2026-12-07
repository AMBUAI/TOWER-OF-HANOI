import { PEG_LABELS, type PegIndex } from '../engine/hanoi.ts'
import { scientificBigInt } from '../engine/hanoi.ts'
import { formatCount, formatTime } from '../utils/format.ts'
import { useElapsed } from '../hooks/useGameHooks.ts'

export interface HudProps {
  ringCount: number
  moves: number
  startedAt: number | null
  running: boolean
  finalElapsedMs: number
  minimumMoveCount: bigint
  startPeg: PegIndex
  targetPeg: PegIndex
  canUndo: boolean
  onUndo: () => void
  onRestart: () => void
  onChangeRings: () => void
}

function Stat({ label, value, hint, wide }: { label: string; value: string; hint?: string; wide?: boolean }) {
  return (
    <div className={`stat${wide ? ' stat--wide' : ''}`}>
      <span className="stat__label">{label}</span>
      <span className="stat__value" title={hint ?? value}>
        {value}
      </span>
    </div>
  )
}

export function Hud({
  ringCount,
  moves,
  startedAt,
  running,
  finalElapsedMs,
  minimumMoveCount,
  startPeg,
  targetPeg,
  canUndo,
  onUndo,
  onRestart,
  onChangeRings,
}: HudProps) {
  const elapsed = useElapsed(startedAt, running, finalElapsedMs)
  const exactMinimum = minimumMoveCount.toString()
  const compact = scientificBigInt(minimumMoveCount)

  return (
    <header className="hud">
      <div className="hud__title">
        <span className="hud__logo">TOWER OF HANOI</span>
        <span className="hud__route">
          {PEG_LABELS[startPeg]} <span className="hud__arrow">&gt;</span> {PEG_LABELS[targetPeg]}
        </span>
      </div>

      <div className="hud__stats">
        <Stat label="RINGS" value={formatCount(ringCount)} />
        <Stat label="MOVES" value={formatCount(moves)} />
        <Stat label="TIME" value={formatTime(elapsed)} />
        <Stat label="MIN MOVES" value={compact} hint={exactMinimum} wide />
      </div>

      <div className="hud__actions">
        <button type="button" className="btn btn--sm" onClick={onUndo} disabled={!canUndo} title="Undo last move (U)">
          UNDO
        </button>
        <button type="button" className="btn btn--sm" onClick={onRestart} title="Restart puzzle (R)">
          RESTART
        </button>
        <button type="button" className="btn btn--sm btn--ghost" onClick={onChangeRings} title="Back to ring selection (Esc)">
          RINGS
        </button>
      </div>
    </header>
  )
}
