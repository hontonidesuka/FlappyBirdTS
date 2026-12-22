/** Entry point: connects player input and the game clock to the game state. */

import "@fontsource/press-start-2p/latin-400.css";
import "./style.css";

import {
    type Observable,
    distinctUntilChanged,
    filter,
    fromEvent,
    interval,
    map,
    merge,
    pairwise,
    scan,
    share,
    startWith,
    switchMap,
    tap,
} from "rxjs";
import { fromFetch } from "rxjs/fetch";
import { createPlayer, soundFor } from "./sound";
import {
    initialState,
    parseMap,
    press,
    tick,
    toggleGhosts,
    toggleSound,
} from "./state";
import { load, save } from "./storage";
import { Constants, type Action, type State } from "./types";
import { render, renderError } from "./view";

const key$ = (code: string): Observable<KeyboardEvent> =>
    fromEvent<KeyboardEvent>(document, "keydown").pipe(
        filter(e => e.code === code && !e.ctrlKey && !e.metaKey && !e.altKey),
    );

/** A setting that can be changed with its on-screen switch or with a key. */
const setting$ = (
    selector: string,
    code: string,
    action: Action,
): Observable<Action> => {
    const input = document.querySelector<HTMLInputElement>(selector)!;
    return merge(
        key$(code).pipe(filter(e => !e.repeat)),
        // Let go of the switch, so that the next Space flaps
        fromEvent(input, "change").pipe(tap(() => input.blur())),
    ).pipe(map(() => action));
};

export const state$ = (csvContents: string): Observable<State> => {
    const start: State = { ...initialState, ...load() };
    const seed = Math.floor(Math.random() * 2 ** 31);
    const advance = tick(parseMap(csvContents), seed);

    const space$ = key$("Space").pipe(
        // Space on a focused switch flips the switch, as on any other page
        filter(e => !(e.target instanceof HTMLInputElement)),
        tap(e => e.preventDefault()), // stop Space from scrolling the page
        filter(e => !e.repeat),
    );
    const pointer$ = fromEvent<PointerEvent>(
        document.querySelector("#svgCanvas")!,
        "pointerdown",
    );

    return merge(
        merge(space$, pointer$).pipe(map(() => press)),
        setting$("#ghostToggle", "KeyG", toggleGhosts),
        setting$("#soundToggle", "KeyM", toggleSound),
        interval(Constants.TICK_RATE_MS).pipe(map(() => advance)),
    ).pipe(
        scan((s, action) => action(s), start),
        startWith(start),
        share(),
    );
};

if (typeof window !== "undefined") {
    const game$ = fromFetch(`${import.meta.env.BASE_URL}map.csv`).pipe(
        switchMap(response => {
            if (!response.ok)
                throw new Error(`Couldn't load map: ${response.status}`);
            return response.text();
        }),
        switchMap(state$),
        share(),
    );
    const play = createPlayer();

    game$.subscribe({
        next: render,
        error: err => {
            console.error(err);
            renderError();
        },
    });
    game$.pipe(pairwise()).subscribe({
        next: ([before, after]) => play(soundFor(before, after)),
        error: () => {}, // already reported above
    });
    game$
        .pipe(
            distinctUntilChanged(
                (a, b) =>
                    a.best === b.best &&
                    a.showGhosts === b.showGhosts &&
                    a.soundOn === b.soundOn,
            ),
        )
        .subscribe({ next: save, error: () => {} });
}
