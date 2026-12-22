import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { initialState, parseMap, press, tick } from "../src/state";
import { Birb, Constants, type Action, type State } from "../src/types";

const map = parseMap(
    readFileSync(new URL("../public/map.csv", import.meta.url), "utf8"),
);
const advance = tick(map);

const repeat = (n: number, action: Action, s: State): State =>
    Array.from({ length: n }).reduce<State>(action, s);

/** Runs until the game ends, with a player that decides when to flap. */
const play = (shouldFlap: (s: State) => boolean, start: State): State => {
    let s = start;
    for (let i = 0; i < 10_000 && s.phase === "playing"; i++)
        s = advance(shouldFlap(s) ? press(s) : s);
    return s;
};

/** Flaps whenever the birb sinks near the bottom of the next gap. */
const goodPlayer = (s: State): boolean => {
    const next = s.pipes.find(p => p.x + Constants.PIPE_WIDTH > Birb.X);
    const floor = next ? next.gapY + next.gapHeight / 2 : 230;
    return s.birb.y + Birb.HEIGHT + s.birb.vel > floor - 15;
};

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
        const end = play(() => false, press(initialState));
        expect(end.phase).toBe("lost");
        expect(end.lives).toBe(0);
    });

    it("can be won on the included map", () => {
        const end = play(goodPlayer, press(initialState));
        expect(end.phase).toBe("won");
        expect(end.score).toBe(map.length);
    });

    it("restarts after a short pause and replays the last run as a ghost", () => {
        const end = play(() => false, press(initialState));
        expect(press(end)).toBe(end);

        const again = press(
            repeat(Constants.RESTART_DELAY_TICKS, advance, end),
        );
        expect(again.phase).toBe("playing");
        expect(again.lives).toBe(Constants.LIVES);
        expect(again.score).toBe(0);
        expect(again.ghosts).toEqual([end.path]);
    });
});
