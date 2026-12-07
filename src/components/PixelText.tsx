import type { ReactElement } from 'react'

/**
 * A hand-built 5x7 bitmap font rendered as SVG rects.
 *
 * Using a real bitmap font instead of a webfont keeps the arcade typography
 * pixel-exact, offline, and free of any external request.
 */
const FONT: Record<string, string> = {
  A: '.###./#...#/#...#/#####/#...#/#...#/#...#',
  B: '####./#...#/#...#/####./#...#/#...#/####.',
  C: '.###./#...#/#..../#..../#..../#...#/.###.',
  D: '####./#...#/#...#/#...#/#...#/#...#/####.',
  E: '#####/#..../#..../####./#..../#..../#####',
  F: '#####/#..../#..../####./#..../#..../#....',
  G: '.###./#...#/#..../#.###/#...#/#...#/.###.',
  H: '#...#/#...#/#...#/#####/#...#/#...#/#...#',
  I: '#####/..#../..#../..#../..#../..#../#####',
  J: '..###/...#./...#./...#./...#./#..#./.##..',
  K: '#...#/#..#./#.#../##.../#.#../#..#./#...#',
  L: '#..../#..../#..../#..../#..../#..../#####',
  M: '#...#/##.##/#.#.#/#...#/#...#/#...#/#...#',
  N: '#...#/##..#/#.#.#/#..##/#...#/#...#/#...#',
  O: '.###./#...#/#...#/#...#/#...#/#...#/.###.',
  P: '####./#...#/#...#/####./#..../#..../#....',
  Q: '.###./#...#/#...#/#...#/#.#.#/#..#./.##.#',
  R: '####./#...#/#...#/####./#.#../#..#./#...#',
  S: '.####/#..../#..../.###./....#/....#/####.',
  T: '#####/..#../..#../..#../..#../..#../..#..',
  U: '#...#/#...#/#...#/#...#/#...#/#...#/.###.',
  V: '#...#/#...#/#...#/#...#/#...#/.#.#./..#..',
  W: '#...#/#...#/#...#/#.#.#/#.#.#/##.##/#...#',
  X: '#...#/#...#/.#.#./..#../.#.#./#...#/#...#',
  Y: '#...#/#...#/.#.#./..#../..#../..#../..#..',
  Z: '#####/....#/...#./..#../.#.../#..../#####',
  '0': '.###./#...#/#..##/#.#.#/##..#/#...#/.###.',
  '1': '..#../.##../..#../..#../..#../..#../.###.',
  '2': '.###./#...#/....#/...#./..#../.#.../#####',
  '3': '####./....#/....#/.###./....#/....#/####.',
  '4': '#..#./#..#./#..#./#####/...#./...#./...#.',
  '5': '#####/#..../####./....#/....#/#...#/.###.',
  '6': '.###./#...#/#..../####./#...#/#...#/.###.',
  '7': '#####/....#/...#./..#../.#.../.#.../.#...',
  '8': '.###./#...#/#...#/.###./#...#/#...#/.###.',
  '9': '.###./#...#/#...#/.####/....#/#...#/.###.',
  ' ': '...../...../...../...../...../...../.....',
  '!': '..#../..#../..#../..#../..#../...../..#..',
  '?': '.###./#...#/....#/..##./..#../...../..#..',
  '.': '...../...../...../...../...../.##../.##..',
  ',': '...../...../...../...../.##../.##../.#...',
  ':': '...../.##../.##../...../.##../.##../.....',
  '-': '...../...../...../#####/...../...../.....',
  '+': '...../..#../..#../#####/..#../..#../.....',
  '/': '....#/....#/...#./..#../.#.../#..../#....',
  "'": '..#../..#../...../...../...../...../.....',
  '*': '...../#.#.#/.###./#####/.###./#.#.#/.....',
  '^': '..#../.###./#####/...../...../...../.....',
}

const GLYPH_WIDTH = 5
const GLYPH_HEIGHT = 7

function glyphFor(character: string): string[] {
  return (FONT[character] ?? FONT['?']).split('/')
}

export interface PixelTextProps {
  text: string
  /** Size of one bitmap pixel in CSS pixels. */
  scale?: number
  /** Blank bitmap columns between glyphs. */
  gap?: number
  color?: string
  shadowColor?: string | null
  className?: string
}

/**
 * Renders text as a crisp pixel-art SVG. Decorative by default is avoided: the
 * element always carries the plain-text equivalent for assistive tech.
 */
export function PixelText({ text, scale = 4, gap = 1, color = '#ffe066', shadowColor = '#1b1035', className }: PixelTextProps) {
  const characters = text.toUpperCase().split('')
  const offset = shadowColor ? 1 : 0
  const columns = characters.length * GLYPH_WIDTH + Math.max(0, characters.length - 1) * gap
  const rows = GLYPH_HEIGHT

  const glyphs = characters.map((character, index) => ({
    x: index * (GLYPH_WIDTH + gap),
    rows: glyphFor(character),
  }))

  const shapes: ReactElement[] = []
  for (const glyph of glyphs) {
    glyph.rows.forEach((row, y) => {
      for (let x = 0; x < GLYPH_WIDTH; x += 1) {
        if (row[x] === '#') {
          shapes.push(<rect key={`${glyph.x}-${y}-${x}`} x={glyph.x + x} y={y} width={1} height={1} />)
        }
      }
    })
  }

  const width = columns + offset

  return (
    <svg
      className={className}
      viewBox={`0 0 ${width} ${rows + offset}`}
      role="img"
      aria-label={text}
      focusable="false"
      shapeRendering="crispEdges"
      style={{ display: 'block', width: '100%', maxWidth: `${width * scale}px`, height: 'auto', overflow: 'visible' }}
    >
      {shadowColor ? (
        <g fill={shadowColor} transform={`translate(${offset} ${offset})`}>
          {shapes}
        </g>
      ) : null}
      <g fill={color}>{shapes}</g>
    </svg>
  )
}
