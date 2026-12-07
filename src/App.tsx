import { useCallback, useEffect, useRef, useState } from 'react'
import { PEG_LABELS, REJECTION_MESSAGES, topRing, type PegIndex, type Pegs } from './engine/hanoi.ts'
import { FLIGHT_MS, useHanoiGame, type GameConfig } from './game/useHanoiGame.ts'
import { closeAudio, playSfx } from './audio/sfx.ts'
import { usePrefersReducedMotion } from './hooks/useGameHooks.ts'
import { formatCount } from './utils/format.ts'
import { Starfield } from './components/Starfield.tsx'
import { Hud } from './components/Hud.tsx'
import { GameBoard } from './components/GameBoard.tsx'
import { RingSelect } from './components/RingSelect.tsx'
import { VictoryScreen } from './components/VictoryScreen.tsx'
import { Modal } from './components/Modal.tsx'

type ConfirmKind = 'restart' | 'exit'

const EMPTY_PEGS: Pegs = [[], [], []]

export default function App() {
  const {
    session,
    phase,
    lastConfig,
    minimumMoveCount,
    canUndo,
    start,
    restart,
    exitToSelect,
    tapPeg,
    dragRing,
    deselect,
    undo,
  } = useHanoiGame()

  const reducedMotion = usePrefersReducedMotion()
  const [soundOn, setSoundOn] = useState(true)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [confirm, setConfirm] = useState<ConfirmKind | null>(null)
  const [dismissedRejection, setDismissedRejection] = useState(0)
  const [victoryStamp, setVictoryStamp] = useState<number | null>(null)

  const rejection = session?.rejection ?? null
  const lastMoveSeq = session?.lastMove?.seq ?? 0
  const moves = session?.state.moves ?? 0
  const startedAt = session?.startedAt ?? null
  const inProgress = moves > 0 && phase === 'playing'

  // The pending message is derived from the rejection itself, so nothing has to
  // be copied into state — only the auto-dismissal is remembered.
  const toast =
    rejection && rejection.id !== dismissedRejection ? { id: rejection.id, text: REJECTION_MESSAGES[rejection.reason] } : null

  // Victory only takes over the screen once the last ring has finished flying.
  const showVictory = phase === 'won' && startedAt !== null && victoryStamp === startedAt

  // Sound cues are fired from effects that must not re-run when the mute state
  // changes, so the audio preference is mirrored into a ref.
  const soundRef = useRef(soundOn)
  useEffect(() => {
    soundRef.current = soundOn
  }, [soundOn])

  /* ----------------------------------------------------------------- audio */

  useEffect(() => {
    if (lastMoveSeq === 0) return
    playSfx('launch', soundRef.current)
  }, [lastMoveSeq])

  useEffect(() => {
    if (!rejection) return
    playSfx('invalid', soundRef.current)
    const timer = window.setTimeout(() => setDismissedRejection(rejection.id), 2800)
    return () => window.clearTimeout(timer)
  }, [rejection])

  useEffect(() => {
    if (phase !== 'won' || startedAt === null) return
    const timer = window.setTimeout(
      () => {
        setVictoryStamp(startedAt)
        playSfx('win', soundRef.current)
      },
      reducedMotion ? 0 : FLIGHT_MS + 140,
    )
    return () => window.clearTimeout(timer)
  }, [phase, startedAt, reducedMotion])

  /* --------------------------------------------------------------- actions */

  const handleStart = useCallback(
    (config: GameConfig) => {
      playSfx('button', soundOn)
      start(config)
    },
    [soundOn, start],
  )

  const handleRestart = useCallback(() => {
    playSfx('button', soundOn)
    setConfirm(null)
    restart()
  }, [restart, soundOn])

  const handleExit = useCallback(() => {
    playSfx('button', soundOn)
    setConfirm(null)
    exitToSelect()
  }, [exitToSelect, soundOn])

  const requestRestart = useCallback(() => {
    if (inProgress) setConfirm('restart')
    else handleRestart()
  }, [handleRestart, inProgress])

  const requestExit = useCallback(() => {
    if (inProgress) setConfirm('exit')
    else handleExit()
  }, [handleExit, inProgress])

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement))
    }
    document.addEventListener('fullscreenchange', onFullscreenChange)
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange)
  }, [])

  const toggleFullscreen = useCallback(() => {
    playSfx('button', soundRef.current)
    if (!document.fullscreenElement) {
      if (document.documentElement.requestFullscreen) {
        void document.documentElement.requestFullscreen().catch(() => {})
      }
    } else {
      if (document.exitFullscreen) {
        void document.exitFullscreen().catch(() => {})
      }
    }
  }, [])

  const toggleSound = useCallback(() => {
    const next = !soundOn
    setSoundOn(next)
    if (next) playSfx('button', true)
    else closeAudio()
  }, [soundOn])

  const handleUndo = useCallback(() => {
    if (!canUndo) return
    playSfx('undo', soundOn)
    undo()
  }, [canUndo, soundOn, undo])

  const handleTapPeg = useCallback(
    (peg: PegIndex) => {
      const liftsARing = Boolean(session && session.selectedPeg === null && topRing(session.state.pegs, peg) !== null)
      playSfx(liftsARing ? 'select' : 'button', soundOn)
      tapPeg(peg)
    },
    [session, soundOn, tapPeg],
  )

  /* -------------------------------------------------------------- keyboard */

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      if (confirm) return

      const key = event.key
      const lower = key.toLowerCase()

      if (lower === 'm') {
        toggleSound()
        return
      }
      if (lower === 'f') {
        toggleFullscreen()
        return
      }
      if (phase !== 'playing') return

      if (key === '1' || key === '2' || key === '3') {
        handleTapPeg((Number(key) - 1) as PegIndex)
      } else if (lower === 'u') {
        handleUndo()
      } else if (lower === 'r') {
        requestRestart()
      } else if (key === 'Escape') {
        if (session?.selectedPeg !== null) deselect()
        else requestExit()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    confirm,
    deselect,
    handleTapPeg,
    handleUndo,
    phase,
    requestExit,
    requestRestart,
    session?.selectedPeg,
    toggleFullscreen,
    toggleSound,
  ])

  /* ------------------------------------------------------------------ view */

  const selection = session?.selectedPeg ?? null

  return (
    <div className="app">
      <Starfield />
      <div className="crt" aria-hidden="true" />

      <div className="top-controls">
        <button
          type="button"
          className={`fullscreen-toggle${isFullscreen ? ' is-on' : ''}`}
          onClick={toggleFullscreen}
          aria-pressed={isFullscreen}
          title={isFullscreen ? 'Exit full screen — press F' : 'Full screen — press F'}
        >
          <span className="fullscreen-toggle__dot" aria-hidden="true" />
          {isFullscreen ? 'EXIT FULLSCREEN' : 'FULLSCREEN'}
        </button>

        <button
          type="button"
          className={`sound-toggle${soundOn ? ' is-on' : ''}`}
          onClick={toggleSound}
          aria-pressed={soundOn}
          title={soundOn ? 'Sound on — press M to mute' : 'Sound off — press M to unmute'}
        >
          <span className="sound-toggle__dot" aria-hidden="true" />
          {soundOn ? 'SOUND ON' : 'SOUND OFF'}
        </button>
      </div>

      <main className="app__main">
        {phase === 'select' ? (
          <RingSelect initial={lastConfig} onStart={handleStart} />
        ) : (
          <>
            <Hud
              ringCount={session?.config.ringCount ?? lastConfig.ringCount}
              moves={moves}
              startedAt={session?.startedAt ?? null}
              running={phase === 'playing'}
              finalElapsedMs={session?.finalElapsedMs ?? 0}
              minimumMoveCount={minimumMoveCount}
              startPeg={session?.config.startPeg ?? lastConfig.startPeg}
              targetPeg={session?.config.targetPeg ?? lastConfig.targetPeg}
              canUndo={canUndo}
              onUndo={handleUndo}
              onRestart={requestRestart}
              onChangeRings={requestExit}
            />

            <div className="feedback" aria-live="assertive">
              {toast ? (
                <p className="toast toast--error" role="alert">
                  <span className="toast__icon" aria-hidden="true">
                    !
                  </span>
                  {toast.text}
                </p>
              ) : (
                <p className="toast toast--idle">
                  {selection === null
                    ? 'TAP A PEG TO LIFT ITS TOP RING, THEN TAP ANOTHER PEG TO DROP IT \u00b7 DRAGGING WORKS TOO'
                    : `RING ON ${PEG_LABELS[selection]} LIFTED \u00b7 DROP IT ON A PEG MARKED DROP HERE`}
                </p>
              )}
            </div>

            <GameBoard
              ringCount={session?.config.ringCount ?? lastConfig.ringCount}
              pegs={session?.state.pegs ?? EMPTY_PEGS}
              targetPeg={session?.config.targetPeg ?? lastConfig.targetPeg}
              selectedPeg={selection}
              lastMove={session?.lastMove ?? null}
              rejection={rejection}
              reducedMotion={reducedMotion}
              onTapPeg={handleTapPeg}
              onDragRing={dragRing}
            />

            <footer className="statusbar">
              <span className="statusbar__item">
                TARGET <strong>{PEG_LABELS[session?.config.targetPeg ?? lastConfig.targetPeg]}</strong>
              </span>
              <span className="statusbar__item">
                RINGS <strong>{formatCount(session?.config.ringCount ?? lastConfig.ringCount)}</strong>
              </span>
              <span className="statusbar__item statusbar__dev">
                DEVELOPED BY <strong>PRAKALP STUDIOS</strong>
              </span>
              <span className="statusbar__item statusbar__item--dim">
                KEYS &middot; 1 2 3 LIFT/DROP PEG &middot; U UNDO &middot; R RESTART &middot; ESC BACK &middot; M SOUND &middot; F FULLSCREEN
              </span>
            </footer>
          </>
        )}
      </main>

      {confirm ? (
        <Modal
          title={confirm === 'restart' ? 'RESTART PUZZLE?' : 'QUIT TO RING SELECTION?'}
          message={
            <>
              <p>
                {confirm === 'restart'
                  ? `${formatCount(moves)} moves and the running clock will be discarded.`
                  : 'The current puzzle, move counter, timer and undo history will be discarded.'}
              </p>
              <p className="modal__note">Tower of Hanoi saves nothing — restarting is always a clean slate.</p>
            </>
          }
          confirmLabel={confirm === 'restart' ? 'RESTART' : 'QUIT'}
          onConfirm={confirm === 'restart' ? handleRestart : handleExit}
          onCancel={() => {
            playSfx('button', soundOn)
            setConfirm(null)
          }}
        />
      ) : null}

      {showVictory && session ? (
        <VictoryScreen
          ringCount={session.config.ringCount}
          moves={session.state.moves}
          elapsedMs={session.finalElapsedMs}
          minimumMoveCount={minimumMoveCount}
          reducedMotion={reducedMotion}
          onPlayAgain={handleRestart}
          onChooseRings={handleExit}
        />
      ) : null}
    </div>
  )
}
