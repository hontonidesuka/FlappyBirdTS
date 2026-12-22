# Flappy Birb

A Flappy Bird game that runs in your browser, written in TypeScript with [RxJS](https://rxjs.dev/).

### [▶ Play it now](https://hontonidesuka.github.io/FlappyBirdTS/)

[![The birb flying past pipes at sunset, with three hearts and a score of 11](docs/screenshot.png)](https://hontonidesuka.github.io/FlappyBirdTS/)

## How to play

Press <kbd>Space</kbd>, click or tap the game to start, to flap and to play again.

- Fly through the gaps. Each pipe you pass scores a point, and the pipes never stop coming.
- The pipes get faster and the gaps get tighter as you go.
- You have three lives, shown as hearts. Hitting a pipe, the ground or the ceiling costs one, and the birb flickers.
- The sky changes every ten points, from day to sunset, night and sunrise.
- When you play again, faded ghost birbs replay your previous runs.
- Your best score is saved in your browser.

Use the switches below the game to turn sound and ghosts on or off, or press <kbd>M</kbd> for sound and <kbd>G</kbd> for ghosts.

## Run it on your computer

You need [Node.js](https://nodejs.org/) 22 or newer.

```bash
npm install
npm run dev
```

Then open the address that appears in the terminal.

| Command                  | What it does                                   |
| ------------------------ | ---------------------------------------------- |
| `npm run test:run`       | Runs the tests                                 |
| `npm run build`          | Builds the game into `dist/`                   |
| `npm run generate-pipes` | Replaces the opening pipes in `public/map.csv` |
| `npm run format`         | Formats the code                               |

## Code

- `src/main.ts` connects player input and the game clock to the game state.
- `src/state.ts` holds the game rules.
- `src/view.ts` draws the game.
- `src/sound.ts` makes the sound effects.
- `src/storage.ts` saves the best score and settings.
- `src/types.ts` holds the shared types and constants.

Every push to `main` is tested, built and published to GitHub Pages.
