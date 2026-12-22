/** Constants and types shared by the game logic, sounds and renderer. */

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
    /** How long the birb flickers after losing a life. */
    HURT_TICKS: 40,
} as const;

/** How the game gets harder with every pipe. */
export const Difficulty = {
    SPEED_PER_POINT: 0.02,
    MAX_SPEED: 1.6,
    GAP_SHRINK_PER_PIPE: 0.01,
    MIN_GAP_SCALE: 0.75,
    MIN_GAP: 110,
} as const;

/** The pipes that are made up once the map has run out. */
export const Endless = {
    PIPE_INTERVAL_MS: 2000,
    MIN_GAP_Y: 100,
    MAX_GAP_Y: 300,
    /** Neighbouring gaps stay close enough to reach at full speed. */
    MAX_GAP_SHIFT: 100,
    MIN_GAP_HEIGHT: 140,
    MAX_GAP_HEIGHT: 180,
} as const;

export type Pipe = Readonly<{
    id: number;
    x: number; // left edge
    gapY: number; // centre of the gap
    gapHeight: number;
    entryTime: number; // course time when the pipe enters the screen (in ms)
}>;

export type Birb = Readonly<{
    y: number; // top edge
    vel: number;
}>;

export type Phase = "ready" | "playing" | "lost";

/** What is remembered between visits. */
export type Saved = Readonly<{
    best: number;
    showGhosts: boolean;
    soundOn: boolean;
}>;

export type State = Saved &
    Readonly<{
        phase: Phase;
        pipes: readonly Pipe[];
        birb: Birb;
        /** Course time in ms. It runs faster as the game speeds up. */
        time: number;
        lives: number;
        score: number;
        /** Whether this run has beaten the best score. */
        newBest: boolean;
        lastHitPipe: number;
        ticksSinceEnd: number;
        /** Ticks left of the flicker shown after losing a life. */
        hurtTicks: number;
        /** Birb height at every tick of this run, replayed later as a ghost. */
        path: readonly number[];
        /** Paths of previous runs. */
        ghosts: readonly (readonly number[])[];
    }>;

/** An action transforms one state into the next. */
export type Action = (s: State) => State;
