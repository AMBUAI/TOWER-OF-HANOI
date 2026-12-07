import { useMemo, useState } from 'react'
import {
  DEFAULT_RINGS,
  MAX_RINGS,
  MIN_RINGS,
  PEG_INDICES,
  PEG_LABELS,
  clampRingCount,
  formatBigInt,
  minimumMoves,
  scientificBigInt,
  type PegIndex,
} from '../engine/hanoi.ts'
import type { GameConfig } from '../game/useHanoiGame.ts'
import { ringColor } from '../game/palette.ts'
import { PixelText } from './PixelText.tsx'
import { formatCount } from '../utils/format.ts'

const PRESETS = [1, 3, 5, 10, 20, 32, 64, 100]

export interface RingSelectProps {
  initial: GameConfig
  onStart: (config: GameConfig) => void
}

/** Miniature, non-interactive peek at the tower the chosen settings produce. */
function TowerPreview({ ringCount, startPeg, targetPeg }: { ringCount: number; startPeg: PegIndex; targetPeg: PegIndex }) {
  return (
    <div className="preview" aria-hidden="true">
      {PEG_INDICES.map((peg) => (
        <div key={peg} className={`preview__peg${peg === targetPeg ? ' preview__peg--target' : ''}`}>
          <div className="preview__flag">{peg === targetPeg ? 'TARGET' : ''}</div>
          <div className="preview__pole" />
          <div className="preview__stack">
            {peg === startPeg
              ? Array.from({ length: ringCount }, (_, index) => {
                  const size = ringCount - index
                  const ratio = ringCount > 1 ? (size - 1) / (ringCount - 1) : 0.5
                  return (
                    <span
                      key={size}
                      className="preview__ring"
                      style={{
                        width: `${34 + 66 * ratio}%`,
                        height: `${100 / ringCount}%`,
                        background: ringColor(size),
                      }}
                    />
                  )
                })
              : null}
          </div>
        </div>
      ))}
    </div>
  )
}

export function RingSelect({ initial, onStart }: RingSelectProps) {
  const [ringCount, setRingCount] = useState(() => clampRingCount(initial.ringCount))
  const [startPeg, setStartPeg] = useState<PegIndex>(initial.startPeg)
  const [targetPeg, setTargetPeg] = useState<PegIndex>(initial.targetPeg)
  const [draft, setDraft] = useState(() => String(clampRingCount(initial.ringCount)))
  const [invalid, setInvalid] = useState(false)

  const minimum = useMemo(() => minimumMoves(ringCount), [ringCount])
  const exact = formatBigInt(minimum)
  const compact = scientificBigInt(minimum)

  const commitRings = (value: number) => {
    const next = clampRingCount(value)
    setRingCount(next)
    setDraft(String(next))
    setInvalid(false)
  }

  const step = (delta: number) => commitRings(ringCount + delta)

  const onDraftChange = (raw: string) => {
    setDraft(raw)
    const parsed = Number(raw.trim())
    const valid = raw.trim() !== '' && Number.isFinite(parsed) && Number.isInteger(parsed) && parsed >= MIN_RINGS && parsed <= MAX_RINGS
    setInvalid(!valid)
    if (valid) setRingCount(parsed)
  }

  const onDraftBlur = () => {
    const parsed = Number(draft.trim())
    commitRings(Number.isFinite(parsed) && draft.trim() !== '' ? parsed : ringCount)
  }

  const chooseStart = (peg: PegIndex) => {
    setStartPeg(peg)
    if (targetPeg === peg) setTargetPeg(((peg + 1) % 3) as PegIndex)
  }

  const chooseTarget = (peg: PegIndex) => {
    setTargetPeg(peg)
    if (startPeg === peg) setStartPeg(((peg + 1) % 3) as PegIndex)
  }

  return (
    <div className="select">
      <div className="title-block">
        <PixelText className="title-block__logo" text="TOWER OF HANOI" scale={7} gap={1} color="#ffe066" shadowColor="#3d1d6b" />
        <p className="title-block__sub">
          <PixelText text="THINK. MOVE. CONQUER." scale={2} gap={1} color="#7ce7ff" shadowColor="#0c1c3a" />
        </p>
      </div>

      <div className="select__grid">
        <section className="panel" aria-labelledby="rings-heading">
          <h2 className="panel__head" id="rings-heading">
            <span className="panel__index">01</span> CHOOSE YOUR RINGS
          </h2>

          <div className="ringpick">
            <div className="ringpick__display">
              <span className="ringpick__value" aria-hidden="true">
                {formatCount(ringCount)}
              </span>
              <span className="ringpick__unit">{ringCount === 1 ? 'RING' : 'RINGS'}</span>
              <span className="sr-only" aria-live="polite">
                {ringCount} {ringCount === 1 ? 'ring' : 'rings'} selected
              </span>
            </div>

            <div className="ringpick__controls">
              <button type="button" className="stepper" onClick={() => step(-1)} disabled={ringCount <= MIN_RINGS} aria-label="One fewer ring">
                &minus;
              </button>
              <input
                type="number"
                className={`ringpick__input${invalid ? ' is-invalid' : ''}`}
                value={draft}
                min={MIN_RINGS}
                max={MAX_RINGS}
                step={1}
                inputMode="numeric"
                aria-label={`Ring count, between ${MIN_RINGS} and ${MAX_RINGS}`}
                aria-invalid={invalid}
                aria-describedby={invalid ? 'rings-error' : undefined}
                onChange={(event) => onDraftChange(event.target.value)}
                onBlur={onDraftBlur}
              />
              <button
                type="button"
                className="stepper"
                onClick={() => step(1)}
                disabled={ringCount >= MAX_RINGS}
                aria-label="One more ring"
              >
                +
              </button>
            </div>

            <input
              type="range"
              className="slider"
              min={MIN_RINGS}
              max={MAX_RINGS}
              step={1}
              value={ringCount}
              aria-label="Number of rings"
              onChange={(event) => commitRings(Number(event.target.value))}
            />

            <div className="presets">
              {PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className={`chip${preset === ringCount ? ' is-active' : ''}`}
                  aria-pressed={preset === ringCount}
                  onClick={() => commitRings(preset)}
                >
                  {preset}
                </button>
              ))}
            </div>

            <p className="hint" id="rings-error" role={invalid ? 'alert' : undefined}>
              {invalid ? `ENTER A WHOLE NUMBER FROM ${MIN_RINGS} TO ${MAX_RINGS}` : `SLIDE ANYWHERE FROM ${MIN_RINGS} TO ${MAX_RINGS}. DEFAULT ${DEFAULT_RINGS}.`}
            </p>
          </div>
        </section>

        <section className="panel" aria-labelledby="moves-heading">
          <h2 className="panel__head" id="moves-heading">
            <span className="panel__index">02</span> THEORY CHECK
          </h2>

          <div className="minmoves">
            <span className="minmoves__label">MINIMUM MOVES</span>
            <span className="minmoves__value">{exact}</span>
            <span className="minmoves__formula">
              2<sup>{ringCount}</sup> &minus; 1 {exact.length > 18 ? `\u2248 ${compact}` : `= ${exact}`}
            </span>
            <span className="minmoves__note">
              Every extra move you make is one you have to un-make. Solvers reach this number in {exact.length > 6 ? 'a very long' : 'exactly this many'} moves.
            </span>
          </div>

          <div className="preview-block">
            <span className="minmoves__label">LAYOUT PREVIEW</span>
            <TowerPreview ringCount={ringCount} startPeg={startPeg} targetPeg={targetPeg} />
          </div>
        </section>

        <section className="panel" aria-labelledby="setup-heading">
          <h2 className="panel__head" id="setup-heading">
            <span className="panel__index">03</span> PEG SETUP
          </h2>

          <div className="pegsetup">
            <div className="pegsetup__row">
              <span className="pegsetup__label" id="start-label">
                START PEG
              </span>
              <div className="seg" role="group" aria-labelledby="start-label">
                {PEG_INDICES.map((peg) => (
                  <button
                    key={peg}
                    type="button"
                    className={`seg__btn${startPeg === peg ? ' is-active' : ''}`}
                    aria-pressed={startPeg === peg}
                    onClick={() => chooseStart(peg)}
                  >
                    {PEG_LABELS[peg]}
                  </button>
                ))}
              </div>
            </div>

            <div className="pegsetup__row">
              <span className="pegsetup__label" id="target-label">
                DESTINATION PEG
              </span>
              <div className="seg" role="group" aria-labelledby="target-label">
                {PEG_INDICES.map((peg) => (
                  <button
                    key={peg}
                    type="button"
                    className={`seg__btn${targetPeg === peg ? ' is-active' : ''}`}
                    aria-pressed={targetPeg === peg}
                    disabled={peg === startPeg}
                    onClick={() => chooseTarget(peg)}
                  >
                    {PEG_LABELS[peg]}
                  </button>
                ))}
              </div>
            </div>

            <p className="hint">THE DESTINATION MUST DIFFER FROM THE START. IT IS LOCKED IN FOR THE WHOLE PUZZLE.</p>
          </div>

          <ul className="rules">
            <li>ONE RING MOVES AT A TIME.</li>
            <li>ONLY THE TOP RING OF A PEG CAN BE LIFTED.</li>
            <li>NEVER PLACE A BIGGER RING ON A SMALLER ONE.</li>
            <li>STACK THE WHOLE TOWER ON THE DESTINATION PEG.</li>
          </ul>

          <button type="button" className="btn btn--primary btn--start" onClick={() => onStart({ ringCount, startPeg, targetPeg })}>
            START GAME
          </button>

          <p className="hint hint--keys">
            MOUSE, TOUCH OR KEYBOARD: TAB TO A PEG AND PRESS ENTER &middot; 1/2/3 PICK A PEG &middot; DRAG TO THROW
          </p>
        </section>
      </div>

      <footer className="dev-footer">
        <p className="dev-tag">
          DEVELOPED BY <strong>PRAKALP STUDIOS</strong>
        </p>
      </footer>
    </div>
  )
}
