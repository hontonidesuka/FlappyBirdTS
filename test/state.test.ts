import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { soundFor } from "../src/sound";
import {
    initialState,
    parseMap,
    press,
    speedAt,
    tick,
    toggleGhosts,
    toggleSound,
} from "../src/state";
import {
    Birb,
    Constants,
    Difficulty,
    type Action,
    type State,
} from "../src/types";

const map = parseMap(
    readFileSync(new URL("../public/map.csv", import.meta.url), "utf8"),
);
const advance = tick(map, 1);

const repeat = (n: number, action: Action, s: State): State =>
    Array.from({ length: n }).reduce<State>(action, s);

/** Runs until the game ends or reaches a score, flapping when told to. */
const play = (
    shouldFlap: (s: State) => boolean,
    start: State,
    { step = advance, until = Infinity } = {},
): State => {
    let s = start;
    while (s.phase === "playing" && s.score < until)
        s = step(shouldFlap(s) ? press(s) : s);
    return s;
};

/** Flaps whenever the birb sinks near the bottom of the next gap. */
const goodPlayer = (s: State): boolean => {
    const next = s.pipes.find(p => p.x + Constants.PIPE_WIDTH > Birb.X);
    const floor = next ? next.gapY + next.gapHeight / 2 : 230;
    return s.birb.y + Birb.HEIGHT + s.birb.vel > floor - 15;
};
const neverFlaps = () => false;

const lose = (s: State): State => play(neverFlaps, s);
const restart = (s: State): State =>
    press(repeat(Constants.RESTART_DELAY_TICKS, advance, s));

describe("game", () => {
    it("reads every pipe from the map", () => {
        expect(map).toHaveLength(20);
        expect(map.every(p => Number.isFinite(p.gapY + p.entryTime))).toBe(
            true,
        );
    });

    it("waits for the player before starting", () => {
        expect(repeat(100, advance, initialState)).toEqual(initialState);
        expect(press(initialState).phase).toBe("playing");
    });

    it("flaps up and then falls", () => {
        const flapped = advance(press(initialState));
        expect(flapped.birb.y).toBeLessThan(initialState.birb.y);
        expect(repeat(25, advance, flapped).birb.y).toBeGreaterThan(
            flapped.birb.y,
        );
    });

    it("is lost after three hits", () => {
        const end = lose(press(initialState));
        expect(end.phase).toBe("lost");
        expect(end.lives).toBe(0);
    });

    it("restarts after a short pause and replays the last run as a ghost", () => {
        const end = lose(press(initialState));
        expect(press(end)).toBe(end);

        const again = restart(end);
        expect(again.phase).toBe("playing");
        expect(again.lives).toBe(Constants.LIVES);
        expect(again.score).toBe(0);
        expect(again.ghosts).toEqual([end.path]);
    });

    it("flickers for a while after losing a life", () => {
        let s = press(initialState);
        while (s.lives === Constants.LIVES) s = advance(s);
        expect(s.hurtTicks).toBe(Constants.HURT_TICKS);

        const end = lose(s);
        expect(repeat(Constants.HURT_TICKS, advance, end).hurtTicks).toBe(0);
    });
});

describe("endless mode", () => {
    it.each([1, 2, 3, 4, 5])(
        "carries on past the map and stays playable at full speed (seed %i)",
        seed => {
            const s = play(goodPlayer, press(initialState), {
                step: tick(map, seed),
                until: 100,
            });
            expect(s.score).toBe(100);
        },
    );

    it("gives the same pipes for the same seed", () => {
        const pipes = (seed: number) =>
            play(goodPlayer, press(initialState), {
                step: tick(map, seed),
                until: 30,
            }).pipes;
        expect(pipes(1)).toEqual(pipes(1));
        expect(pipes(1)).not.toEqual(pipes(2));
    });

    it("speeds up and tightens the gaps, up to a limit", () => {
        expect(speedAt(0)).toBe(1);
        expect(speedAt(10)).toBeGreaterThan(speedAt(5));
        expect(speedAt(1000)).toBe(Difficulty.MAX_SPEED);

        const s = play(goodPlayer, press(initialState), { until: 60 });
        s.pipes.forEach(p => {
            expect(p.gapHeight).toBeGreaterThanOrEqual(Difficulty.MIN_GAP);
            expect(p.gapHeight).toBeLessThan(140);
        });
    });

    it("keeps the best score", () => {
        const first = lose(play(goodPlayer, press(initialState), { until: 5 }));
        expect(first.best).toBe(first.score);
        expect(first.newBest).toBe(true);

        const second = lose(restart(first));
        expect(second.best).toBe(first.best);
        expect(second.newBest).toBe(false);
    });
});

describe("settings and sound", () => {
    it("remembers the switches when the game restarts", () => {
        const start = toggleSound(toggleGhosts(press(initialState)));
        const again = restart(lose(start));
        expect(again.showGhosts).toBe(false);
        expect(again.soundOn).toBe(false);
    });

    it("makes a sound for flaps, points and hits unless muted", () => {
        const playing = press(initialState);
        const point = { ...playing, score: 1 };
        const hit = { ...playing, lives: 2 };
        const sounds = [
            soundFor(initialState, playing),
            soundFor(playing, point),
            soundFor(playing, hit),
        ];
        expect(new Set(sounds).size).toBe(3);
        sounds.forEach(notes => expect(notes).not.toHaveLength(0));

        expect(soundFor(playing, advance(playing))).toHaveLength(0);
        expect(soundFor(playing, toggleSound(hit))).toHaveLength(0);
    });
});
