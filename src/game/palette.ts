/**
 * The ring palette: twelve vibrant 16-bit colours that cycle as the tower grows,
 * so a 10-ring puzzle reads as a colour ramp and a 100-ring puzzle as banding.
 */
export const RING_COLORS: readonly string[] = [
  '#ff4d6d',
  '#ff7a45',
  '#ffb703',
  '#ffe066',
  '#a3e635',
  '#3ddc97',
  '#22d3ee',
  '#4d8bff',
  '#7c5cff',
  '#c05cff',
  '#ff5cc8',
  '#ff9ecb',
]

export function ringColor(size: number): string {
  const index = (Math.max(1, Math.trunc(size)) - 1) % RING_COLORS.length
  return RING_COLORS[index]
}
