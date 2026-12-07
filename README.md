# Tower of Hanoi — Think. Move. Conquer.

A retro 16-bit arcade take on the classic logic puzzle, developed by **PRAKALP STUDIOS**.
Pick 1–100 rings, choose the start and destination pegs, then solve it by tap, drag, or keyboard.
The app runs as a standard web application with full screen support.

## Features

- Developed by **PRAKALP STUDIOS**
- 1–100 rings with exact `2ⁿ − 1` minimum-move maths (BigInt, so 100 rings stay precise)
- Tap-to-move, drag-and-drop, and keyboard controls (`1` `2` `3`, `U`, `R`, `Esc`, `M`, `F`)
- Full screen button and toggle shortcut (`F`)
- Sound effects toggle (`M`)
- Undo, restart confirmation, live timer, illegal-move feedback, victory screen
- Procedural pixel art, bitmap SVG lettering and Web Audio sound effects — **no external assets or requests**
- Responsive from small phones to wide desktops, reduced-motion aware
- Nothing is persisted: every reload is a fresh session

## Stack

React 19 · TypeScript · Vite 8 · Oxlint · Vitest · plain CSS

## Getting started

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

| Command           | What it does                                      |
| ----------------- | ------------------------------------------------- |
| `npm run dev`     | Development server with hot reload                |
| `npm run build`   | Type-check and create the production `dist/`      |
| `npm run preview` | Serve the production build locally                 |
| `npm test`        | Run the unit and DOM test suites                   |
| `npm run lint`    | Lint the source with Oxlint                        |

## Deploying

`npm run build` produces a **self-contained static website** in `dist/`. Upload that folder to any static host (Netlify, Vercel, Cloudflare Pages, GitHub Pages, `nginx`, etc.). No environment variables or server routes are needed.

- Subfolder hosting works as-is thanks to relative URLs (`base: './'`).

## Project structure

```text
public/
  icons/                 Website icons & favicons
  favicon.svg            Original vector favicon
src/
  components/            UI: board, HUD, selection, modals, victory, pixel text
  engine/                Pure puzzle rules, tested in isolation
  game/                  Session hook, geometry and ring palette
  hooks/                 Resize, reduced-motion and timer hooks
  audio/                 Web Audio sound effects (no audio files)
  styles/                Theme, selection, game and victory CSS
  main.tsx               React entry point
```

## Testing

```bash
npm test
```

The suites cover the rules engine, the full DOM flow (selection → gameplay → victory → restart), 100-ring rendering, and the guarantee that no browser storage or cookies are ever written.
