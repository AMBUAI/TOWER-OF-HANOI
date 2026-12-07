import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  DEFAULT_RINGS,
  MAX_RINGS,
  MIN_RINGS,
  applyMove,
  canMove,
  clampRingCount,
  createGameState,
  formatBigInt,
  isSolved,
  minimumMoves,
  scientificBigInt,
  topRing,
  type GameState,
  type PegIndex,
} from './hanoi.ts'

/* ----------------------------------------------------------------- select */

describe('clampRingCount', () => {
  it('never lets a value escape the 1..100 range', () => {
    const probes = [
      -1e9, -1, 0, 0.4, 1, 2, 50, 99, 100, 101, 1e9, 100.4, 100.6,
      Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY,
    ]

    for (const probe of probes) {
      const result = clampRingCount(probe)
      expect(Number.isInteger(result)).toBe(true)
      expect(result).toBeGreaterThanOrEqual(MIN_RINGS)
      expect(result).toBeLessThanOrEqual(MAX_RINGS)
    }
  })

  it('falls back to the default for non-finite input and rounds fractions', () => {
    expect(clampRingCount(Number.NaN)).toBe(DEFAULT_RINGS)
    expect(clampRingCount(Number.POSITIVE_INFINITY)).toBe(DEFAULT_RINGS)
    expect(clampRingCount(7.4)).toBe(7)
    expect(clampRingCount(7.6)).toBe(8)
  })

  it('accepts every single integer from 1 to 100 unchanged', () => {
    for (let rings = MIN_RINGS; rings <= MAX_RINGS; rings += 1) {
      expect(clampRingCount(rings)).toBe(rings)
    }
  })
})

/* ------------------------------------------------------------ minimum moves */

describe('minimumMoves (2^n - 1 with BigInt)', () => {
  it('matches the classic reference values', () => {
    expect(minimumMoves(1)).toBe(1n)
    expect(minimumMoves(2)).toBe(3n)
    expect(minimumMoves(3)).toBe(7n)
    expect(minimumMoves(5)).toBe(31n)
    expect(minimumMoves(10)).toBe(1_023n)
    expect(minimumMoves(32)).toBe(4_294_967_295n)
  })

  it('stays exact past Number.MAX_SAFE_INTEGER', () => {
    expect(minimumMoves(64)).toBe(18_446_744_073_709_551_615n)
    expect(minimumMoves(64)).toBe((1n << 64n) - 1n)
    expect(BigInt(Number(minimumMoves(64)))).not.toBe(minimumMoves(64))
  })

  it('stays exact at the maximum ring count', () => {
    expect(minimumMoves(100)).toBe(1_267_650_600_228_229_401_496_703_205_375n)
    expect(minimumMoves(100)).toBe((1n << 100n) - 1n)
  })

  it('guards against nonsense ring counts', () => {
    expect(minimumMoves(0)).toBe(0n)
    expect(minimumMoves(-5)).toBe(0n)
  })
})

describe('number formatting', () => {
  it('groups with thousands separators', () => {
    expect(formatBigInt(0n)).toBe('0')
    expect(formatBigInt(1n)).toBe('1')
    expect(formatBigInt(1_023n)).toBe('1,023')
    expect(formatBigInt(18_446_744_073_709_551_615n)).toBe('18,446,744,073,709,551,615')
    expect(formatBigInt(1_267_650_600_228_229_401_496_703_205_375n)).toBe(
      '1,267,650,600,228,229,401,496,703,205,375',
    )
    expect(formatBigInt(-1_000n)).toBe('-1,000')
  })

  it('switches to scientific notation only when the number is unwieldy', () => {
    expect(scientificBigInt(1_023n)).toBe('1,023')
    expect(scientificBigInt(999_999_999n)).toBe('999,999,999')
    expect(scientificBigInt(minimumMoves(100))).toBe('1.26e+30')
  })
})

/* ------------------------------------------------------------ initial state */

describe('createGameState', () => {
  it('stacks the tower largest at the bottom, smallest on top', () => {
    const state = createGameState(5, 0)
    expect(state.pegs[0]).toEqual([5, 4, 3, 2, 1])
    expect(state.pegs[1]).toEqual([])
    expect(state.pegs[2]).toEqual([])
    expect(topRing(state.pegs, 0)).toBe(1)
    expect(state.moves).toBe(0)
  })

  it('honours any starting peg and clamps the ring count', () => {
    expect(createGameState(3, 2).pegs[2]).toEqual([3, 2, 1])
    expect(createGameState(3, 1).pegs[1]).toEqual([3, 2, 1])
    expect(createGameState(500, 0).ringCount).toBe(MAX_RINGS)
    expect(createGameState(500, 0).pegs[0].length).toBe(MAX_RINGS)
    expect(createGameState(0, 0).pegs[0]).toEqual([1])
  })

  it('stays cheap at 100 rings', () => {
    const started = performance.now()
    const state = createGameState(100, 0)
    const elapsed = performance.now() - started
    expect(state.pegs[0].length).toBe(100)
    expect(state.pegs[0][0]).toBe(100)
    expect(state.pegs[0][99]).toBe(1)
    expect(elapsed).toBeLessThan(250)
  })
})

/* ------------------------------------------------------------ move legality */

describe('canMove / topRing', () => {
  it('rejects moving a ring onto itself', () => {
    const state = createGameState(3, 0)
    expect(canMove(state.pegs, 1, 1)).toEqual({ ok: false, reason: 'SAME_PEG' })
  })

  it('rejects lifting from an empty peg', () => {
    const state = createGameState(3, 0)
    expect(canMove(state.pegs, 2, 1)).toEqual({ ok: false, reason: 'EMPTY_SOURCE' })
  })

  it('rejects a bigger ring landing on a smaller one', () => {
    const state = createGameState(3, 0)
    const first = applyMove(state, 0, 1)
    expect(first).not.toBeNull()
    // Ring 2 now rests on the peg holding ring 1, so ring 3 cannot follow.
    expect(canMove(first!.state.pegs, 0, 1)).toEqual({ ok: false, reason: 'LARGER_ON_SMALLER' })
    expect(applyMove(first!.state, 0, 1)).toBeNull()
  })

  it('allows the top ring onto an empty peg or a larger ring', () => {
    const state = createGameState(3, 0)
    expect(canMove(state.pegs, 0, 2)).toEqual({ ok: true })
    expect(canMove(state.pegs, 0, 1)).toEqual({ ok: true })
  })

  it('reports null for empty pegs', () => {
    const state = createGameState(1, 0)
    expect(topRing(state.pegs, 1)).toBeNull()
    expect(topRing(state.pegs, 0)).toBe(1)
  })
})

describe('applyMove', () => {
  it('never mutates the state it is given', () => {
    const state = createGameState(3, 0)
    const snapshot = JSON.stringify(state)
    const result = applyMove(state, 0, 2)
    expect(result).not.toBeNull()
    expect(JSON.stringify(state)).toBe(snapshot)
    expect(state.pegs[0]).toEqual([3, 2, 1])
    expect(state.moves).toBe(0)
  })

  it('counts exactly one move per legal transfer', () => {
    let state = createGameState(3, 0)
    const route: ReadonlyArray<readonly [PegIndex, PegIndex]> = [
      [0, 2],
      [0, 1],
      [2, 1],
    ]

    route.forEach(([from, to], step) => {
      const result = applyMove(state, from, to)
      expect(result).not.toBeNull()
      state = result!.state
      expect(state.moves).toBe(step + 1)
    })

    expect(state.pegs[1]).toEqual([2, 1])
    expect(state.pegs[0]).toEqual([3])
  })

  it('returns null and leaves state untouched for an illegal move', () => {
    const state = createGameState(3, 0)
    expect(applyMove(state, 1, 2)).toBeNull()
    expect(state.moves).toBe(0)
    expect(state.pegs[0]).toEqual([3, 2, 1])
  })

  it('records which ring travelled and where', () => {
    const state = createGameState(4, 0)
    const result = applyMove(state, 0, 1)
    expect(result!.record).toEqual({ from: 0, to: 1, ring: 1 })
    expect(result!.state.pegs[1]).toEqual([1])
    expect(result!.state.pegs[0]).toEqual([4, 3, 2])
  })
})

/* ------------------------------------------------------------ win detection */

describe('isSolved', () => {
  it('is false at the start and for partially moved towers', () => {
    const state = createGameState(3, 0)
    expect(isSolved(state, 2)).toBe(false)
    const partial = applyMove(state, 0, 2)!.state
    expect(isSolved(partial, 2)).toBe(false)
  })

  it('is true only when the whole ordered tower sits on the target peg', () => {
    const state: GameState = { ringCount: 3, pegs: [[], [], [3, 2, 1]], moves: 7 }
    expect(isSolved(state, 2)).toBe(true)
    expect(isSolved(state, 0)).toBe(false)
    expect(isSolved(state, 1)).toBe(false)
  })

  it('rejects a full stack in the wrong order', () => {
    const scrambled: GameState = { ringCount: 3, pegs: [[], [], [1, 3, 2]], moves: 3 }
    expect(isSolved(scrambled, 2)).toBe(false)
  })

  it('rejects a partial tower of the right order', () => {
    const short: GameState = { ringCount: 3, pegs: [[], [3], [2, 1]], moves: 2 }
    expect(isSolved(short, 2)).toBe(false)
  })
})

/* ------------------------------------------------------------ playthroughs */

/** Applies the textbook optimal strategy, one legal move at a time. */
function solveOptimally(state: GameState, count: number, from: PegIndex, to: PegIndex, via: PegIndex): GameState {
  if (count === 0) return state
  const afterTop = solveOptimally(state, count - 1, from, via, to)
  const moved = applyMove(afterTop, from, to)
  if (!moved) throw new Error(`the optimal solver produced an illegal move: ${from} -> ${to}`)
  return solveOptimally(moved.state, count - 1, via, to, from)
}

describe('a full playthrough', () => {
  for (const rings of [1, 2, 3, 4, 7]) {
    it(`solves ${rings} ring${rings === 1 ? '' : 's'} in exactly 2^n - 1 moves`, () => {
      const state = solveOptimally(createGameState(rings, 0), rings, 0, 2, 1)
      expect(isSolved(state, 2)).toBe(true)
      expect(BigInt(state.moves)).toBe(minimumMoves(rings))
      expect(state.pegs[0]).toEqual([])
      expect(state.pegs[1]).toEqual([])
    })
  }

  it('solves the MID -> LEFT route just as well', () => {
    const state = solveOptimally(createGameState(4, 1), 4, 1, 0, 2)
    expect(isSolved(state, 0)).toBe(true)
    expect(state.moves).toBe(15)
  })

  it('only reports victory on the final move of an optimal solve', () => {
    const flags: boolean[] = []

    const walk = (state: GameState, count: number, from: PegIndex, to: PegIndex, via: PegIndex): GameState => {
      if (count === 0) return state
      const afterTop = walk(state, count - 1, from, via, to)
      const moved = applyMove(afterTop, from, to)!
      flags.push(isSolved(moved.state, 2))
      return walk(moved.state, count - 1, via, to, from)
    }

    const final = walk(createGameState(5, 0), 5, 0, 2, 1)
    expect(flags.length).toBe(31)
    expect(flags.slice(0, -1)).toEqual(new Array(30).fill(false))
    expect(flags[flags.length - 1]).toBe(true)
    expect(final.moves).toBe(31)
  })
})

/* -------------------------------------------------- no persistence, ever */

const FORBIDDEN = ['local' + 'Storage', 'session' + 'Storage', 'indexed' + 'DB', 'document.' + 'cookie']

function collectSourceFiles(directory: string): string[] {
  const found: string[] = []
  for (const entry of readdirSync(directory)) {
    const full = join(directory, entry)
    if (statSync(full).isDirectory()) {
      found.push(...collectSourceFiles(full))
      continue
    }
    if (/\.(ts|tsx|css|html)$/.test(entry) && !entry.includes('.test.')) found.push(full)
  }
  return found
}

describe('no persistent gameplay state', () => {
  it('never touches any browser storage API anywhere in the source', () => {
    const sourceRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
    const files = collectSourceFiles(sourceRoot)

    expect(files.length).toBeGreaterThan(10)

    const offenders: string[] = []
    for (const file of files) {
      const contents = readFileSync(file, 'utf8')
      for (const needle of FORBIDDEN) {
        if (contents.includes(needle)) offenders.push(`${file} -> ${needle}`)
      }
    }

    expect(offenders).toEqual([])
  })
})
