/** Constants and types shared by the game logic and the renderer. */

export const Viewport = {
    CANVAS_WIDTH: 600,
    CANVAS_HEIGHT: 400,
} as const;

export const Birb = {
    WIDTH: 42,
    HEIGHT: 30,
    /** The birb never moves horizontally; the pipes move towards it. */
    X: Viewport.CANVAS_WIDTH * 0.3 - 42 / 2,
} as const;

export const Constants = {
    PIPE_WIDTH: 50,
    PIPE_VELOCITY: -2,
    TICK_RATE_MS: 25,
    GRAVITY: 0.8,
    JUMP_VELOCITY: -9,
    LIVES: 3,
    /** Only the most recent runs are replayed as ghosts. */
    MAX_GHOSTS: 5,
    /** Ignore input just after a game ends, so a late flap doesn't restart. */
    RESTART_DELAY_TICKS: 20,
} as const;

export type Pipe = Readonly<{
    id: number;
    x: number; // left edge
    gapY: number; // centre of the gap
    gapHeight: number;
    entryTime: number; // when the pipe enters the screen (in ms)
}>;

export type Birb = Readonly<{
    y: number; // top edge
    vel: number;
}>;

export type Phase = "ready" | "playing" | "won" | "lost";

export type State = Readonly<{
    phase: Phase;
    pipes: readonly Pipe[];
    birb: Birb;
    time: number;
    lives: number;
    score: number;
    lastHitPipe: number;
    pipesPassed: readonly number[];
    ticksSinceEnd: number;
    /** Birb height at every tick of this run, replayed later as a ghost. */
    path: readonly number[];
    /** Paths of previous runs. */
    ghosts: readonly (readonly number[])[];
}>;

/** An action transforms one state into the next. */
export type Action = (s: State) => State;
