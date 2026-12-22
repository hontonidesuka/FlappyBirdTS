/** Game logic: functions from one state to the next, with no DOM access. */

import {
    Birb,
    Constants,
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
    lastHitPipe: -1,
    pipesPassed: [],
    ticksSinceEnd: 0,
    path: [],
    ghosts: [],
};

/** Parses the `gap_y,gap_height,time` map, whose units are relative to the canvas. */
export const parseMap = (csv: string): readonly Pipe[] =>
    csv
        .trim()
        .split("\n")
        .slice(1) // skip header
        .map((line, id) => {
            const [gapY, gapHeight, time] = line.split(",").map(Number);
            return {
                id,
                x: Viewport.CANVAS_WIDTH,
                gapY: gapY * Viewport.CANVAS_HEIGHT,
                gapHeight: gapHeight * Viewport.CANVAS_HEIGHT * 1.5,
                entryTime: time * 1000,
            };
        });

const hitsPipe = (birbY: number, pipe: Pipe): boolean => {
    const overlapsX =
        Birb.X + Birb.WIDTH > pipe.x && Birb.X < pipe.x + Constants.PIPE_WIDTH;
    const insideGap =
        birbY >= pipe.gapY - pipe.gapHeight / 2 &&
        birbY + Birb.HEIGHT <= pipe.gapY + pipe.gapHeight / 2;
    return overlapsX && !insideGap;
};

const clamp = (min: number, max: number, value: number): number =>
    Math.min(Math.max(value, min), max);

const flap = (s: State): State => ({
    ...s,
    birb: { ...s.birb, vel: Constants.JUMP_VELOCITY },
});

/** The game's single control: starts, flaps or restarts depending on the phase. */
export const press: Action = s => {
    if (s.phase === "playing") return flap(s);
    if (s.phase === "ready") return flap({ ...s, phase: "playing" });
    if (s.ticksSinceEnd < Constants.RESTART_DELAY_TICKS) return s;
    return flap({
        ...initialState,
        phase: "playing",
        ghosts: [...s.ghosts, s.path].slice(-Constants.MAX_GHOSTS),
    });
};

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
    };
};

/** Advances the game by one time step. */
export const tick =
    (map: readonly Pipe[]): Action =>
    s => {
        if (s.phase === "ready") return s;
        if (s.phase !== "playing")
            return { ...s, ticksSinceEnd: s.ticksSinceEnd + 1 };

        const time = s.time + Constants.TICK_RATE_MS;
        const entering = map.filter(
            p => p.entryTime > s.time && p.entryTime <= time,
        );
        const pipes = [...s.pipes, ...entering]
            .map(p => ({ ...p, x: p.x + Constants.PIPE_VELOCITY }))
            .filter(p => p.x + Constants.PIPE_WIDTH > 0);

        if (pipes.length === 0 && map.every(p => p.entryTime <= time))
            return { ...s, pipes, time, phase: "won" };

        const path = [...s.path, s.birb.y];
        const hitPipe = pipes.find(
            p => p.id !== s.lastHitPipe && hitsPipe(s.birb.y, p),
        );
        const hitBounds =
            s.birb.y <= 0 || s.birb.y + Birb.HEIGHT >= Viewport.CANVAS_HEIGHT;
        if (hitPipe || hitBounds) return collide({ ...s, path }, hitPipe);

        const passed = pipes
            .filter(
                p =>
                    !s.pipesPassed.includes(p.id) &&
                    p.x + Constants.PIPE_WIDTH < Birb.X,
            )
            .map(p => p.id);
        const vel = s.birb.vel + Constants.GRAVITY;

        return {
            ...s,
            pipes,
            time,
            path,
            birb: {
                y: clamp(
                    0,
                    Viewport.CANVAS_HEIGHT - Birb.HEIGHT,
                    s.birb.y + vel,
                ),
                vel,
            },
            score: s.score + passed.length,
            pipesPassed: [...s.pipesPassed, ...passed],
        };
    };
