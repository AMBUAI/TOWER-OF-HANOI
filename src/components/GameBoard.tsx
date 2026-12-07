import { memo, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { PEG_LABELS, canMove, topRing, type PegIndex, type Pegs } from '../engine/hanoi.ts'
import { computeGeometry, pegFromClientX } from '../game/geometry.ts'
import { FLIGHT_MS, type LastMove, type Rejection } from '../game/useHanoiGame.ts'
import { ringColor } from '../game/palette.ts'
import { useElementSize } from '../hooks/useGameHooks.ts'

export interface GameBoardProps {
  ringCount: number
  pegs: Pegs
  targetPeg: PegIndex
  selectedPeg: PegIndex | null
  lastMove: LastMove | null
  rejection: Rejection | null
  reducedMotion: boolean
  onTapPeg: (peg: PegIndex) => void
  onDragRing: (from: PegIndex, to: PegIndex) => void
}

interface Flight {
  readonly key: number
  readonly ring: number
  readonly toPeg: PegIndex
  readonly destIndex: number
  readonly left: number
  readonly top: number
  readonly dx: number
  readonly dy: number
  readonly width: number
  readonly height: number
}

interface DragState {
  readonly peg: PegIndex
  readonly pointerId: number
  readonly startX: number
  readonly startY: number
  moved: boolean
}

const DRAG_THRESHOLD = 8

/**
 * Renders the three pegs and every ring. Ring geometry is derived from the
 * measured board box, so 1 ring and 100 rings both fit without scrolling, and
 * DOM cost stays linear (three stacks of flat ring elements — no nesting).
 */
export const GameBoard = memo(function GameBoard({
  ringCount,
  pegs,
  targetPeg,
  selectedPeg,
  lastMove,
  rejection,
  reducedMotion,
  onTapPeg,
  onDragRing,
}: GameBoardProps) {
  const { ref, width, height } = useElementSize<HTMLDivElement>()
  const geometry = useMemo(() => computeGeometry(width, height, ringCount), [width, height, ringCount])

  const [flight, setFlight] = useState<Flight | null>(null)
  const [ghost, setGhost] = useState<{ peg: PegIndex; x: number; y: number } | null>(null)
  const dragRef = useRef<DragState | null>(null)
  const lastSeqRef = useRef(0)
  const pegRefs = useRef<Array<HTMLDivElement | null>>([null, null, null])

  /* ---------------------------------------------------------------- animation */

  useEffect(() => {
    if (!lastMove || reducedMotion || width === 0 || lastMove.seq === lastSeqRef.current) return
    lastSeqRef.current = lastMove.seq

    const { from, to, ring } = lastMove
    const ringHeight = geometry.ringHeight
    const ringWidth = geometry.ringWidth(ring)
    const sourceIndex = pegs[from].length
    const destIndex = pegs[to].length - 1
    const left = geometry.ringLeft(from, ring)
    const top = geometry.height - geometry.ringBottom(sourceIndex) - ringHeight
    const targetLeft = geometry.ringLeft(to, ring)
    const targetTop = geometry.height - geometry.ringBottom(destIndex) - ringHeight

    setFlight({
      key: lastMove.seq,
      ring,
      toPeg: to,
      destIndex,
      left,
      top,
      dx: targetLeft - left,
      dy: targetTop - top,
      width: ringWidth,
      height: ringHeight,
    })

    const timer = window.setTimeout(() => setFlight(null), FLIGHT_MS)
    return () => window.clearTimeout(timer)
  }, [lastMove, geometry, pegs, reducedMotion, width])

  // Nudge the rejected peg so an illegal move is felt, not just read.
  useEffect(() => {
    if (!rejection || reducedMotion) return
    const column = pegRefs.current[rejection.peg]
    const inner = column?.querySelector<HTMLElement>('.peg__inner')
    inner?.animate(
      [
        { transform: 'translateX(0)' },
        { transform: 'translateX(-6px)' },
        { transform: 'translateX(6px)' },
        { transform: 'translateX(-3px)' },
        { transform: 'translateX(0)' },
      ],
      { duration: 320, easing: 'steps(5, end)' },
    )
  }, [rejection, reducedMotion])

  /* --------------------------------------------------------------- gestures */

  const handlePointerDown = (peg: PegIndex) => (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = { peg, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, moved: false }
  }

  const handlePointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < DRAG_THRESHOLD) return

    const rect = ref.current?.getBoundingClientRect()
    if (!rect) return
    drag.moved = true
    setGhost({ peg: drag.peg, x: event.clientX - rect.left, y: event.clientY - rect.top })
  }

  const handlePointerUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current
    dragRef.current = null
    setGhost(null)
    if (!drag || drag.pointerId !== event.pointerId) return

    if (!drag.moved) {
      onTapPeg(drag.peg)
      return
    }

    const rect = ref.current?.getBoundingClientRect()
    if (!rect) return
    const target = pegFromClientX(event.clientX, rect, geometry)
    if (target === null || target === drag.peg) {
      if (topRing(pegs, drag.peg) === null) onTapPeg(drag.peg)
      return
    }
    onDragRing(drag.peg, target)
  }

  const handlePointerCancel = () => {
    dragRef.current = null
    setGhost(null)
  }

  /* ----------------------------------------------------------------- hints */

  const hints = useMemo(() => {
    if (selectedPeg === null) return null
    return [0, 1, 2].map((peg) => {
      if (peg === selectedPeg) return 'source' as const
      return canMove(pegs, selectedPeg, peg as PegIndex).ok ? ('valid' as const) : ('invalid' as const)
    })
  }, [selectedPeg, pegs])

  const draggingPeg = ghost ? ghost.peg : null
  const ghostRing = ghost ? topRing(pegs, ghost.peg) : null

  const columnStyle = (peg: PegIndex) => ({
    left: `${geometry.columnLeft(peg)}px`,
    width: `${geometry.colWidth}px`,
  })

  return (
    <div className="board-wrap">
      <div className="board" ref={ref}>
        {width > 0 ? (
          <>
            <div className="board__backdrop" aria-hidden="true" />

            {([0, 1, 2] as PegIndex[]).map((peg) => {
              const stack = pegs[peg]
              const state = hints ? hints[peg] : null
              const isDraggingSource = draggingPeg === peg
              const label = PEG_LABELS[peg]
              const top = topRing(pegs, peg)

              return (
                <div
                  key={peg}
                  ref={(element) => {
                    pegRefs.current[peg] = element
                  }}
                  className={[
                    'peg',
                    `peg--${peg}`,
                    peg === targetPeg ? 'peg--target' : '',
                    state === 'source' ? 'peg--source' : '',
                    state === 'valid' ? 'peg--valid' : '',
                    state === 'invalid' ? 'peg--invalid' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  style={columnStyle(peg)}
                >
                  <div className="peg__inner">
                    <div
                      className="peg__pole"
                      style={{ top: `${geometry.poleTop}px`, height: `${geometry.poleHeight}px` }}
                      aria-hidden="true"
                    />
                    <div className="peg__cap" style={{ top: `${geometry.poleTop - 7}px` }} aria-hidden="true" />

                    <div className="peg__rings" aria-hidden="true">
                      {stack.map((size, index) => {
                        const ringWidth = geometry.ringWidth(size)
                        const isTop = index === stack.length - 1
                        const isFlying = Boolean(flight && flight.toPeg === peg && flight.destIndex === index)
                        const isLifted = isDraggingSource && isTop

                        return (
                          <div
                            key={size}
                            className={[
                              'ring',
                              geometry.ringHeight < 8 ? 'ring--thin' : '',
                              state === 'invalid' && isTop ? 'ring--blocked' : '',
                              isFlying ? 'ring--flying' : '',
                              isLifted ? 'ring--lifted' : '',
                              selectedPeg === peg && isTop ? 'ring--armed' : '',
                            ]
                              .filter(Boolean)
                              .join(' ')}
                            style={{
                              left: `${(geometry.colWidth - ringWidth) / 2}px`,
                              bottom: `${geometry.ringBottom(index)}px`,
                              width: `${ringWidth}px`,
                              height: `${geometry.ringHeight}px`,
                              ['--ring-color' as string]: ringColor(size),
                            }}
                          />
                        )
                      })}
                    </div>

                    <div className="peg__label">
                      <span className="peg__label-name">{label}</span>
                      <span className="peg__tags">
                        {peg === targetPeg ? <span className="peg__label-tag">TARGET</span> : null}
                        {state === 'valid' ? <span className="peg__label-tag peg__label-tag--ok">DROP HERE</span> : null}
                        {state === 'invalid' ? <span className="peg__label-tag peg__label-tag--no">BLOCKED</span> : null}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="peg__hit"
                    aria-pressed={selectedPeg === peg}
                    aria-label={
                      `Peg ${peg + 1} of 3 (${label}). ` +
                      (top === null ? 'Empty.' : `${stack.length} ring${stack.length === 1 ? '' : 's'}, top ring size ${top}.`) +
                      (peg === targetPeg ? ' Destination peg.' : '') +
                      (selectedPeg === peg ? ' Selected.' : '')
                    }
                    title={`${label}${peg === targetPeg ? ' — destination' : ''}`}
                    onPointerDown={handlePointerDown(peg)}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerCancel}
                  />
                </div>
              )
            })}

            <div className="base" aria-hidden="true" style={{ height: `${geometry.baseHeight}px` }}>
              <div className="base__top" />
              <div className="base__body">
                {([0, 1, 2] as PegIndex[]).map((peg) => (
                  <span
                    key={peg}
                    className={`base__bolt${peg === targetPeg ? ' base__bolt--target' : ''}`}
                    style={{ left: `${geometry.columnLeft(peg) + geometry.colWidth / 2}px` }}
                  />
                ))}
              </div>
            </div>

            {flight ? (
              <div
                className="ring ring--flight"
                aria-hidden="true"
                style={{
                  left: `${flight.left}px`,
                  top: `${flight.top}px`,
                  width: `${flight.width}px`,
                  height: `${flight.height}px`,
                  ['--ring-color' as string]: ringColor(flight.ring),
                  ['--dx' as string]: `${flight.dx}px`,
                  ['--dy' as string]: `${flight.dy}px`,
                  animationDuration: `${FLIGHT_MS}ms`,
                }}
              />
            ) : null}

            {ghost && ghostRing !== null ? (
              <div
                className="ring ring--ghost"
                aria-hidden="true"
                style={{
                  left: `${ghost.x}px`,
                  top: `${ghost.y}px`,
                  width: `${geometry.ringWidth(ghostRing)}px`,
                  height: `${Math.max(8, geometry.ringHeight)}px`,
                  ['--ring-color' as string]: ringColor(ghostRing),
                }}
              />
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  )
})
