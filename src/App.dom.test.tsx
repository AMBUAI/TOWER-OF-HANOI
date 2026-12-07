// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App.tsx'

/**
 * End-to-end coverage of the real components: ring selection, starting a puzzle,
 * tap-to-move, illegal-move handling, undo, victory, 100-ring rendering, and the
 * guarantee that no browser storage is ever written.
 */

/* --------------------------------------------------------------- jsdom shims */

const BOARD_RECT = { x: 0, y: 0, left: 0, top: 0, right: 900, bottom: 520, width: 900, height: 520 }

beforeAll(() => {
  // React only relaxes its act() warnings when this flag is set.
  ;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

  // jsdom has no layout engine. The board derives every dimension from a measured
  // box, so it needs a plausible rectangle to lay itself out.
  HTMLElement.prototype.getBoundingClientRect = function getBoundingClientRect() {
    return { ...BOARD_RECT, toJSON: () => ({ ...BOARD_RECT }) } as DOMRect
  }

  // ResizeObserver, pointer capture and Web Animations are all absent in jsdom.
  ;(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }

  Element.prototype.setPointerCapture = function setPointerCapture() {}
  Element.prototype.releasePointerCapture = function releasePointerCapture() {}
  Element.prototype.hasPointerCapture = function hasPointerCapture() {
    return false
  }
  Element.prototype.animate = function animate() {
    return { cancel() {}, finished: Promise.resolve() } as unknown as Animation
  }
})

/* -------------------------------------------------------------------- harness */

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.restoreAllMocks()
})

function render() {
  act(() => root.render(<App />))
}

const query = <T extends Element>(selector: string): T | null => container.querySelector<T>(selector)

function buttonByText(label: string): HTMLButtonElement {
  const match = [...container.querySelectorAll('button')].find((element) => element.textContent?.trim() === label)
  if (!match) throw new Error(`no button labelled "${label}"`)
  return match
}

/** Confirmation dialogs reuse the HUD labels, so scope those lookups. */
function modalButton(label: string): HTMLButtonElement {
  const modal = query('.modal')
  if (!modal) throw new Error('no confirmation dialog is open')
  const match = [...modal.querySelectorAll('button')].find((element) => element.textContent?.trim() === label)
  if (!match) throw new Error(`no dialog button labelled "${label}"`)
  return match
}

function click(element: Element) {
  act(() => {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  })
}

function stat(label: string): string {
  const found = [...container.querySelectorAll('.stat')].find(
    (element) => element.querySelector('.stat__label')?.textContent?.trim() === label,
  )
  return found?.querySelector('.stat__value')?.textContent?.trim() ?? ''
}

const minimumShown = () => query('.minmoves__value')?.textContent?.trim() ?? ''

function setInputValue(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  act(() => {
    setter?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

function pegButtons(): HTMLButtonElement[] {
  return [...container.querySelectorAll<HTMLButtonElement>('.peg__hit')]
}

function firePointer(element: Element, type: 'pointerdown' | 'pointerup') {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: 0, clientX: 0, clientY: 0 })
  Object.defineProperty(event, 'pointerId', { value: 1 })
  Object.defineProperty(event, 'pointerType', { value: 'touch' })
  element.dispatchEvent(event)
}

/** A fingertip tap: press and release on the same peg without moving. */
function tapPeg(index: number) {
  const target = pegButtons()[index]
  if (!target) throw new Error(`peg ${index} is not rendered`)
  act(() => {
    firePointer(target, 'pointerdown')
    firePointer(target, 'pointerup')
  })
}

function play(route: ReadonlyArray<readonly [number, number]>) {
  for (const [from, to] of route) {
    tapPeg(from)
    tapPeg(to)
  }
}

/** The textbook solution for three rings, LEFT -> RIGHT via MID. */
const THREE_RING_SOLUTION: ReadonlyArray<readonly [number, number]> = [
  [0, 2],
  [0, 1],
  [2, 1],
  [0, 2],
  [1, 0],
  [1, 2],
  [0, 2],
]

function startPuzzle(rings: number) {
  render()
  const input = query<HTMLInputElement>('.ringpick__input')
  if (!input) throw new Error('the ring count field is missing')
  setInputValue(input, String(rings))
  click(buttonByText('START GAME'))
}

/* ------------------------------------------------------------------ selection */

describe('ring selection', () => {
  it('opens on a fresh launch with 10 rings and the exact minimum of 1,023', () => {
    render()

    expect(query('.select')).not.toBeNull()
    expect(query('svg[aria-label="TOWER OF HANOI"]')).not.toBeNull()
    expect(query('svg[aria-label="THINK. MOVE. CONQUER."]')).not.toBeNull()
    expect(query('.ringpick__value')?.textContent?.trim()).toBe('10')
    expect(minimumShown()).toBe('1,023')
    expect(buttonByText('START GAME')).toBeTruthy()
    expect(buttonByText('FULLSCREEN')).toBeTruthy()
    expect(query('.dev-tag')?.textContent).toContain('PRAKALP STUDIOS')
  })

  it('exposes every integer from 1 to 100 on the slider', () => {
    render()
    const slider = query<HTMLInputElement>('.slider')!
    expect(slider.min).toBe('1')
    expect(slider.max).toBe('100')
    expect(slider.step).toBe('1')
  })

  it('recomputes the minimum immediately as the slider moves', () => {
    render()
    const slider = query<HTMLInputElement>('.slider')!

    for (const [rings, expected] of [
      ['1', '1'],
      ['5', '31'],
      ['64', '18,446,744,073,709,551,615'],
    ] as const) {
      setInputValue(slider, rings)
      expect(query('.ringpick__value')?.textContent?.trim()).toBe(rings)
      expect(minimumShown()).toBe(expected)
    }
  })

  it('shows the exact 100-ring minimum with separators', () => {
    render()
    const slider = query<HTMLInputElement>('.slider')!
    setInputValue(slider, '100')

    expect(query('.ringpick__value')?.textContent?.trim()).toBe('100')
    expect(minimumShown()).toBe('1,267,650,600,228,229,401,496,703,205,375')
  })

  it('never accepts a ring count outside 1..100', () => {
    render()
    const input = query<HTMLInputElement>('.ringpick__input')!

    setInputValue(input, '250')
    expect(query('.ringpick__input')?.classList.contains('is-invalid')).toBe(true)
    expect(query('[role="alert"]')).not.toBeNull()
    expect(minimumShown()).toBe('1,023')

    setInputValue(input, '0')
    expect(query('.ringpick__input')?.classList.contains('is-invalid')).toBe(true)

    setInputValue(input, '42')
    expect(query('.ringpick__input')?.classList.contains('is-invalid')).toBe(false)
    expect(minimumShown()).toBe('4,398,046,511,103')
  })

  it('keeps the destination peg different from the start peg', () => {
    render()
    const [startGroup, targetGroup] = [...container.querySelectorAll('.seg')]
    const segBtn = (group: Element, index: number) => group.querySelectorAll<HTMLButtonElement>('.seg__btn')[index]

    // LEFT is the default start, so it cannot be picked as the destination.
    expect(segBtn(startGroup, 0).classList.contains('is-active')).toBe(true)
    expect(segBtn(targetGroup, 0).disabled).toBe(true)

    // Pick MID as the destination: it activates, LEFT stays the start.
    click(segBtn(targetGroup, 1))
    expect(segBtn(targetGroup, 1).classList.contains('is-active')).toBe(true)
    expect(segBtn(targetGroup, 2).classList.contains('is-active')).toBe(false)
    expect(segBtn(startGroup, 0).classList.contains('is-active')).toBe(true)

    // Trying to make MID the start must push the destination out of the way.
    click(segBtn(startGroup, 1))
    expect(segBtn(startGroup, 1).classList.contains('is-active')).toBe(true)
    expect(segBtn(targetGroup, 1).classList.contains('is-active')).toBe(false)
    expect(segBtn(targetGroup, 1).disabled).toBe(true)
  })
})

/* --------------------------------------------------------------- gameplay */

describe('playing a puzzle', () => {
  it('starts the puzzle and announces the destination peg', () => {
    startPuzzle(3)

    expect(query('.select')).toBeNull()
    expect(query('.board')).not.toBeNull()
    expect(pegButtons()).toHaveLength(3)
    expect(query('.peg--target .peg__label-name')?.textContent?.trim()).toBe('RIGHT')
    expect(stat('RINGS')).toBe('3')
    expect(stat('MOVES')).toBe('0')
    expect(stat('MIN MOVES')).toBe('7')
    expect(query('.peg__rings .ring')).not.toBeNull()
  })

  it('lifts a ring with one tap and drops it with a second, counting a single move', () => {
    startPuzzle(3)
    const ringsOnLeft = () => container.querySelectorAll('.peg--0 .ring').length

    expect(ringsOnLeft()).toBe(3)

    tapPeg(0)
    expect(container.querySelector('.peg--0')?.classList.contains('peg--source')).toBe(true)
    expect(container.querySelector('.peg--2')?.classList.contains('peg--valid')).toBe(true)
    expect(stat('MOVES')).toBe('0')

    tapPeg(2)
    expect(stat('MOVES')).toBe('1')
    expect(ringsOnLeft()).toBe(2)
    expect(container.querySelectorAll('.peg--2 .ring')).toHaveLength(1)
  })

  it('refuses an illegal move without changing the puzzle', () => {
    startPuzzle(3)

    play([[0, 2]])
    expect(stat('MOVES')).toBe('1')

    // Ring 3 is bigger than the ring already sitting on RIGHT, so this must fail.
    tapPeg(0)
    expect(container.querySelector('.peg--2')?.classList.contains('peg--invalid')).toBe(true)
    tapPeg(2)

    expect(stat('MOVES')).toBe('1')
    expect(container.querySelector('.peg--2 .ring')).not.toBeNull()
    expect(query('.toast--error')?.textContent).toContain('BIGGER RING')
    expect(container.querySelectorAll('.peg--0 .ring')).toHaveLength(2)
  })

  it('refuses to lift from an empty peg', () => {
    startPuzzle(2)
    tapPeg(1)
    expect(query('.toast--error')?.textContent).toContain('NO RING TO MOVE')
    expect(stat('MOVES')).toBe('0')
  })

  it('undoes the last legal move', () => {
    startPuzzle(3)
    play([
      [0, 2],
      [0, 1],
    ])
    expect(stat('MOVES')).toBe('2')

    click(buttonByText('UNDO'))
    expect(stat('MOVES')).toBe('1')
    expect(container.querySelectorAll('.peg--1 .ring')).toHaveLength(0)

    click(buttonByText('UNDO'))
    expect(stat('MOVES')).toBe('0')
    expect(container.querySelectorAll('.peg--0 .ring')).toHaveLength(3)
    expect(buttonByText('UNDO').disabled).toBe(true)
  })

  it('supports the keyboard: number keys lift and drop a ring', () => {
    startPuzzle(2)

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '1', bubbles: true }))
      window.dispatchEvent(new KeyboardEvent('keydown', { key: '3', bubbles: true }))
    })

    expect(stat('MOVES')).toBe('1')
  })

  it('asks before restarting once a move has been made', () => {
    startPuzzle(3)
    play([[0, 2]])

    click(buttonByText('RESTART'))
    const dialog = query('[role="alertdialog"]')
    expect(dialog).not.toBeNull()
    expect(dialog?.textContent).toContain('RESTART PUZZLE?')

    click(modalButton('CANCEL'))
    expect(query('[role="alertdialog"]')).toBeNull()
    expect(stat('MOVES')).toBe('1')

    click(buttonByText('RESTART'))
    click(modalButton('RESTART'))
    expect(query('[role="alertdialog"]')).toBeNull()
    expect(stat('MOVES')).toBe('0')
  })

  it('resets the session when the player returns to ring selection', () => {
    startPuzzle(3)
    play([[0, 2]])

    click(buttonByText('RINGS'))
    click(modalButton('QUIT'))
    expect(query('.select')).not.toBeNull()
    expect(query('.board')).toBeNull()
  })
})

/* ------------------------------------------------------------------ victory */

describe('victory', () => {
  it('completes a 3-ring puzzle in 7 moves and celebrates a perfect solve', async () => {
    startPuzzle(3)
    play(THREE_RING_SOLUTION)

    expect(stat('MOVES')).toBe('7')
    // The board is solved before the result card flies in.
    expect(container.querySelectorAll('.peg--2 .ring')).toHaveLength(3)
    expect(query('.victory')).toBeNull()

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 500))
    })

    const victory = query('.victory')
    expect(victory).not.toBeNull()
    expect(victory?.querySelector('svg[aria-label="PUZZLE COMPLETE!"]')).not.toBeNull()
    expect(victory?.querySelector('.victory__verdict')?.classList.contains('is-perfect')).toBe(true)
    expect(victory?.querySelector('.victory__verdict')?.textContent).toContain('PERFECT SOLVE')
    expect(victory?.textContent).toContain('7')
    expect(victory?.textContent).toContain('NO SCORES ARE SAVED')
  })

  it('does not claim a perfect solve when extra moves were spent', async () => {
    startPuzzle(2)

    // Two rings need 3 moves. This route dawdles: ring 1 goes to MID, ring 2 to
    // RIGHT, then ring 1 wanders back and forth before finally landing — 5 moves.
    play([
      [0, 1],
      [0, 2],
      [1, 0],
      [0, 1],
      [1, 2],
    ])

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 500))
    })

    expect(stat('MOVES')).toBe('5')
    const verdict = query('.victory__verdict')
    expect(verdict?.classList.contains('is-perfect')).toBe(false)
    expect(verdict?.textContent).toContain('NOT YET OPTIMAL')
    expect(query('.victory__exact')?.textContent).toContain('+2 EXTRA')
  })

  it('offers PLAY AGAIN and CHOOSE RINGS from the result card', async () => {
    startPuzzle(1)
    play([[0, 2]])

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 500))
    })

    click(buttonByText('PLAY AGAIN'))
    expect(query('.victory')).toBeNull()
    expect(stat('MOVES')).toBe('0')

    click(buttonByText('RINGS'))
    expect(query('.select')).not.toBeNull()
  })
})

/* -------------------------------------------------------------- 100 rings */

describe('100 rings', () => {
  it('renders every ring and stays responsive', () => {
    const started = performance.now()
    startPuzzle(100)
    const elapsed = performance.now() - started

    expect(container.querySelectorAll('.peg--0 .ring')).toHaveLength(100)
    expect(container.querySelectorAll('.peg__rings .ring')).toHaveLength(100)
    expect(stat('RINGS')).toBe('100')
    // 2^100 - 1, far beyond Number.MAX_SAFE_INTEGER, shown compactly in the HUD.
    expect(stat('MIN MOVES')).toBe('1.26e+30')
    expect(elapsed).toBeLessThan(3000)
  })

  it('still allows a legal move with 100 rings on the board', () => {
    startPuzzle(100)
    play([[0, 2]])
    expect(stat('MOVES')).toBe('1')
    expect(container.querySelectorAll('.peg--0 .ring')).toHaveLength(99)
    expect(container.querySelectorAll('.peg--2 .ring')).toHaveLength(1)
  })
})

/* ------------------------------------------------------- no persistence */

describe('no persistent gameplay state', () => {
  it('never writes to browser storage during a whole session', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem')
    expect(window.localStorage.length).toBe(0)
    expect(window.sessionStorage.length).toBe(0)
    expect(document.cookie).toBe('')

    startPuzzle(3)
    play([[0, 2], [0, 1], [2, 1]])
    click(buttonByText('UNDO'))
    click(buttonByText('RESTART'))
    click(modalButton('RESTART'))

    play([[0, 2], [0, 1], [2, 1]])

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50))
    })

    expect(setItem).not.toHaveBeenCalled()
    expect(window.localStorage.length).toBe(0)
    expect(window.sessionStorage.length).toBe(0)
    expect(document.cookie).toBe('')
  })
})
