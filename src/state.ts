/** Game logic: functions from one state to the next, with no DOM access. */

import {
    Birb,
    Constants,
    Difficulty,
    Endless,
    Viewport,
    type Action,
    type Pipe,
    type State,
} from "./types";

export const initialState: State = {
    phase: "ready",
    pipes: [],
    birb: { y: Viewport.CANVAS_HEIGHT / 2 - Birb.HEIGHT / 2, vel: 0 },
    time: 0,
    lives: Constants.LIVES,
    score: 0,
    best: 0,
    newBest: false,
    lastHitPipe: -1,
    ticksSinceEnd: 0,
    hurtTicks: 0,
    path: [],
    ghosts: [],
    showGhosts: true,
    soundOn: true,
};

const clamp = (min: number, max: number, value: number): number =>
    Math.min(Math.max(value, min), max);

/** Speed of the pipes, as a multiple of the starting speed. */
export const speedAt = (score: number): number =>
    Math.min(1 + score * Difficulty.SPEED_PER_POINT, Difficulty.MAX_SPEED);

/** Narrows the gap of later pipes. */
const tighten = (pipe: Pipe): Pipe => ({
    ...pipe,
    gapHeight: Math.max(
        pipe.gapHeight *
            Math.max(
                1 - pipe.id * Difficulty.GAP_SHRINK_PER_PIPE,
                Difficulty.MIN_GAP_SCALE,
            ),
        Difficulty.MIN_GAP,
    ),
});

/** Parses the `gap_y,gap_height,time` map, whose units are relative to the canvas. */
export const parseMap = (csv: string): readonly Pipe[] =>
    csv
        .trim()
        .split("\n")
        .slice(1) // skip header
        .map((line, id) => {
            const [gapY, gapHeight, time] = line.split(",").map(Number);
            return tighten({
                id,
                x: Viewport.CANVAS_WIDTH,
                gapY: gapY * Viewport.CANVAS_HEIGHT,
                gapHeight: gapHeight * Viewport.CANVAS_HEIGHT * 1.5,
                entryTime: time * 1000,
            });
        });

/** A repeatable random number from 0 to 1 (the mulberry32 hash). */
const random = (seed: number): number => {
    const a = (seed + 0x6d2b79f5) | 0;
    const b = Math.imul(a ^ (a >>> 15), 1 | a);
    const c = (b + Math.imul(b ^ (b >>> 7), 61 | b)) ^ b;
    return ((c ^ (c >>> 14)) >>> 0) / 2 ** 32;
};

/**
 * Makes up the pipe that follows `previous`. The same seed always gives the
 * same pipes, so ghosts fly through the course that the player sees.
 */
const pipeAfter = (previous: Pipe | undefined, seed: number): Pipe => {
    const id = previous ? previous.id + 1 : 0;
    const shift = (random(seed + id * 2) * 2 - 1) * Endless.MAX_GAP_SHIFT;
    const extraHeight =
        random(seed + id * 2 + 1) *
        (Endless.MAX_GAP_HEIGHT - Endless.MIN_GAP_HEIGHT);
    return tighten({
        id,
        x: Viewport.CANVAS_WIDTH,
        gapY: clamp(
            Endless.MIN_GAP_Y,
            Endless.MAX_GAP_Y,
            (previous?.gapY ?? Viewport.CANVAS_HEIGHT / 2) + shift,
        ),
        gapHeight: Endless.MIN_GAP_HEIGHT + extraHeight,
        entryTime: (previous?.entryTime ?? 0) + Endless.PIPE_INTERVAL_MS,
    });
};

const hitsPipe = (birbY: number, pipe: Pipe): boolean => {
    const overlapsX =
        Birb.X + Birb.WIDTH > pipe.x && Birb.X < pipe.x + Constants.PIPE_WIDTH;
    const insideGap =
        birbY >= pipe.gapY - pipe.gapHeight / 2 &&
        birbY + Birb.HEIGHT <= pipe.gapY + pipe.gapHeight / 2;
    return overlapsX && !insideGap;
};

const isBehindBirb = (pipe: Pipe): boolean =>
    pipe.x + Constants.PIPE_WIDTH < Birb.X;

const flap = (s: State): State => ({
    ...s,
    birb: { ...s.birb, vel: Constants.JUMP_VELOCITY },
});

/** The game's main control: starts, flaps or restarts depending on the phase. */
export const press: Action = s => {
    if (s.phase === "playing") return flap(s);
    if (s.phase === "ready") return flap({ ...s, phase: "playing" });
    if (s.ticksSinceEnd < Constants.RESTART_DELAY_TICKS) return s;
    return flap({
        ...initialState,
        phase: "playing",
        ghosts: [...s.ghosts, s.path].slice(-Constants.MAX_GHOSTS),
        best: s.best,
        showGhosts: s.showGhosts,
        soundOn: s.soundOn,
    });
};

export const toggleGhosts: Action = s => ({ ...s, showGhosts: !s.showGhosts });

export const toggleSound: Action = s => ({ ...s, soundOn: !s.soundOn });

/** Bounces the birb away from whatever it hit and takes a life. */
const collide = (s: State, hitPipe: Pipe | undefined): State => {
    const speed = Math.random() * 5;
    const hitTop = hitPipe ? s.birb.y < hitPipe.gapY : s.birb.y <= 0;
    const bounce = speed + (hitPipe ? 2 : 10);
    const lives = s.lives - 1;

    return {
        ...s,
        lives,
        phase: lives === 0 ? "lost" : s.phase,
        birb: {
            y: clamp(10, Viewport.CANVAS_HEIGHT - Birb.HEIGHT - 10, s.birb.y),
            vel: hitTop ? bounce : -bounce,
        },
        lastHitPipe: hitPipe ? hitPipe.id : s.lastHitPipe,
        hurtTicks: Constants.HURT_TICKS,
    };
};

/** Advances the game by one time step. */
export const tick =
    (map: readonly Pipe[], seed: number): Action =>
    s => {
        if (s.phase === "ready") return s;
        const hurtTicks = Math.max(s.hurtTicks - 1, 0);
        if (s.phase === "lost")
            return { ...s, hurtTicks, ticksSinceEnd: s.ticksSinceEnd + 1 };

        const speed = speedAt(s.score);
        const time = s.time + Constants.TICK_RATE_MS * speed;

        // Pipes are far enough apart that the last one is always still on screen
        const lastPipe = s.pipes.at(-1);
        const nextPipe =
            map[lastPipe ? lastPipe.id + 1 : 0] ?? pipeAfter(lastPipe, seed);
        const entering = nextPipe.entryTime <= time ? [nextPipe] : [];
        const pipes = [...s.pipes, ...entering]
            .map(p => ({ ...p, x: p.x + Constants.PIPE_VELOCITY * speed }))
            .filter(p => p.x + Constants.PIPE_WIDTH > 0);

        const path = [...s.path, s.birb.y];
        const hitPipe = pipes.find(
            p => p.id !== s.lastHitPipe && hitsPipe(s.birb.y, p),
        );
        const hitBounds =
            s.birb.y <= 0 || s.birb.y + Birb.HEIGHT >= Viewport.CANVAS_HEIGHT;
        if (hitPipe || hitBounds) return collide({ ...s, path }, hitPipe);

        const wasAhead = (id: number): boolean =>
            s.pipes.some(p => p.id === id && !isBehindBirb(p));
        const passed = pipes.filter(p => isBehindBirb(p) && wasAhead(p.id));
        const score = s.score + passed.length;
        const vel = s.birb.vel + Constants.GRAVITY;

        return {
            ...s,
            pipes,
            time,
            path,
            hurtTicks,
            birb: {
                y: clamp(
                    0,
                    Viewport.CANVAS_HEIGHT - Birb.HEIGHT,
                    s.birb.y + vel,
                ),
                vel,
            },
            score,
            best: Math.max(s.best, score),
            newBest: s.newBest || score > s.best,
        };
    };
