/** Entry point: connects player input and the game clock to the game state. */

import "./style.css";

import {
    type Observable,
    filter,
    fromEvent,
    interval,
    map,
    merge,
    scan,
    startWith,
    switchMap,
    tap,
} from "rxjs";
import { fromFetch } from "rxjs/fetch";
import { initialState, parseMap, press, tick } from "./state";
import { Constants, type State } from "./types";
import { render, renderError } from "./view";

export const state$ = (csvContents: string): Observable<State> => {
    const advance = tick(parseMap(csvContents));

    const key$ = fromEvent<KeyboardEvent>(document, "keydown").pipe(
        filter(e => e.code === "Space"),
        tap(e => e.preventDefault()), // stop Space from scrolling the page
        filter(e => !e.repeat),
    );
    const pointer$ = fromEvent<PointerEvent>(
        document.querySelector("#svgCanvas")!,
        "pointerdown",
    );

    const press$ = merge(key$, pointer$).pipe(map(() => press));
    const tick$ = interval(Constants.TICK_RATE_MS).pipe(map(() => advance));

    return merge(press$, tick$).pipe(
        scan((s, action) => action(s), initialState),
        startWith(initialState),
    );
};

if (typeof window !== "undefined") {
    fromFetch(`${import.meta.env.BASE_URL}map.csv`)
        .pipe(
            switchMap(response => {
                if (!response.ok)
                    throw new Error(`Couldn't load map: ${response.status}`);
                return response.text();
            }),
            switchMap(state$),
        )
        .subscribe({
            next: render,
            error: err => {
                console.error(err);
                renderError();
            },
        });
}
