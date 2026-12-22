# Flappy Birb

A Flappy Bird game that runs in your browser, written in TypeScript with [RxJS](https://rxjs.dev/).

### [▶ Play it now](https://hontonidesuka.github.io/FlappyBirdTS/)

[![The birb flying between two pipes](docs/screenshot.png)](https://hontonidesuka.github.io/FlappyBirdTS/)

## How to play

Press <kbd>Space</kbd>, click or tap the game to start, to flap and to play again.

- Fly through the gaps. Each pipe you pass scores a point.
- You have three lives. Hitting a pipe, the ground or the ceiling costs one.
- Get past all 20 pipes to win.
- When you play again, faded ghost birbs replay your previous runs.

## Run it on your computer

You need [Node.js](https://nodejs.org/) 22 or newer.

```bash
npm install
npm run dev
```

Then open the address that appears in the terminal.

| Command                  | What it does                             |
| ------------------------ | ---------------------------------------- |
| `npm run test:run`       | Runs the tests                           |
| `npm run build`          | Builds the game into `dist/`             |
| `npm run generate-pipes` | Replaces `public/map.csv` with a new map |
| `npm run format`         | Formats the code                         |

## Code

- `src/main.ts` connects player input and the game clock to the game state.
- `src/state.ts` holds the game rules.
- `src/view.ts` draws the game.
- `src/types.ts` holds the shared types and constants.

Every push to `main` is tested, built and published to GitHub Pages.
