import { useMemo } from 'react'

const PARTICLE_COLORS = ['#ffe066', '#35e0ff', '#ff4fa3', '#a3e635', '#ffb703', '#ffffff']

/**
 * Deterministic 32-bit PRNG. Using a seeded generator instead of `Math.random`
 * keeps the burst pure, so it renders identically on every pass and never
 * disturbs React's rendering guarantees.
 */
function makeRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}

interface Particle {
  readonly id: number
  readonly left: number
  readonly size: number
  readonly color: string
  readonly drift: number
  readonly spin: number
  readonly delay: number
  readonly duration: number
}

export interface ParticlesProps {
  /** How many pixel sparks to launch. */
  count?: number
  /** Skip rendering entirely (reduced-motion). */
  disabled?: boolean
}

/** One-shot pixel confetti burst used by the victory screen. */
export function Particles({ count = 90, disabled = false }: ParticlesProps) {
  const particles = useMemo<Particle[]>(() => {
    if (disabled) return []
    const random = makeRandom(0x5eed + count)

    return Array.from({ length: count }, (_, index) => ({
      id: index,
      left: random() * 100,
      size: 3 + Math.floor(random() * 3) * 2,
      color: PARTICLE_COLORS[index % PARTICLE_COLORS.length],
      drift: (random() - 0.5) * 160,
      spin: (random() - 0.5) * 720,
      delay: random() * 0.9,
      duration: 1.6 + random() * 1.6,
    }))
  }, [count, disabled])

  if (particles.length === 0) return null

  return (
    <div className="particles" aria-hidden="true">
      {particles.map((particle) => (
        <span
          key={particle.id}
          className="particle"
          style={{
            left: `${particle.left}%`,
            width: `${particle.size}px`,
            height: `${particle.size}px`,
            background: particle.color,
            animationDelay: `${particle.delay}s`,
            animationDuration: `${particle.duration}s`,
            ['--drift' as string]: `${particle.drift}px`,
            ['--spin' as string]: `${particle.spin}deg`,
          }}
        />
      ))}
    </div>
  )
}
