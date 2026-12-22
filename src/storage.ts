/** Remembers the best score and settings in this browser. */

import type { Saved } from "./types";

const KEY = "flappy-birb";

export const load = (): Partial<Saved> => {
    try {
        const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}");
        return {
            ...(Number.isInteger(saved.best) && { best: saved.best }),
            ...(typeof saved.showGhosts === "boolean" && {
                showGhosts: saved.showGhosts,
            }),
            ...(typeof saved.soundOn === "boolean" && {
                soundOn: saved.soundOn,
            }),
        };
    } catch {
        return {}; // storage is blocked or unreadable, so start afresh
    }
};

export const save = ({ best, showGhosts, soundOn }: Saved): void => {
    try {
        localStorage.setItem(
            KEY,
            JSON.stringify({ best, showGhosts, soundOn }),
        );
    } catch {
        // The game still works when nothing can be saved
    }
};
