/**
 * Purely decorative retro backdrop: tiled pixel stars, a faint grid and an
 * atmospheric horizon glow. All CSS — no images, no canvas, no requests.
 */
export function Starfield() {
  return (
    <div className="starfield" aria-hidden="true">
      <div className="starfield__grid" />
      <div className="starfield__stars starfield__stars--far" />
      <div className="starfield__stars starfield__stars--near" />
      <div className="starfield__glow" />
      <div className="starfield__vignette" />
    </div>
  )
}
