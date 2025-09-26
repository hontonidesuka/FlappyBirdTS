/**
 * Inside this file you will use the classes and functions from rx.js
 * to add visuals to the svg element in index.html, animate them, and make them interactive.
 *
 * Study and complete the tasks in observable exercises first to get ideas.
 *
 * Course Notes showing Asteroids in FRP: https://tgdwyer.github.io/asteroids/
 *
 * You will be marked on your functional programming style
 * as well as the functionality that you implement.
 *
 * Document your code!
 */

import "./style.css";

import {
    Observable,
    Subscription,
    catchError,
    combineLatest,
    filter,
    fromEvent,
    interval,
    last,
    map,
    merge,
    reduce,
    ReplaySubject,
    withLatestFrom,
    scan,
    switchMap,
    take,
    takeWhile,
    share,
    tap,
    zipWith,
    startWith,
} from "rxjs";
import { fromFetch } from "rxjs/fetch";
import { Action } from "rxjs/internal/scheduler/Action";
import { E } from "vitest/dist/chunks/environment.d.cL3nLXbE.js";
import { _, G, M } from "vitest/dist/chunks/reporters.d.BFLkQcL6.js";

/** Utils */
/**
 * A simple immutable vector class (Workshop4)
 */

class Vec {
    constructor(
        public readonly x: number = 0,
        public readonly y: number = 0,
    ) {}
    add = (b: Vec) => new Vec(this.x + b.x, this.y + b.y);
    sub = (b: Vec) => this.add(b.scale(-1));
    len = () => Math.sqrt(this.x * this.x + this.y * this.y);
    scale = (s: number) => new Vec(this.x * s, this.y * s);
    ortho = () => new Vec(this.y, -this.x);
    rotate = (deg: number) =>
        (rad =>
            ((cos, sin, { x, y }) =>
                new Vec(x * cos - y * sin, x * sin + y * cos))(
                Math.cos(rad),
                Math.sin(rad),
                this,
            ))((Math.PI * deg) / 180);

    static unitVecInDirection = (deg: number) => new Vec(0, -1).rotate(deg);
    static Zero = new Vec();
}

function parseMap(csv: string): Pipe[] {
    const lines = csv.trim().split("\n"); // Skip header
    return lines.slice(1).map((line, i) => {
        const [gap_y, gap_height, time] = line.split(",").map(Number);
        return {
            ID: i,
            pos: Viewport.CANVAS_WIDTH, // Start at right edge
            vel: -2, // Move left
            gapY: gap_y * Viewport.CANVAS_HEIGHT,
            gapHeight: gap_height * Viewport.CANVAS_HEIGHT * 1.5,
            entryTime: time * 1000, // Convert to ms
            passed: false,
        };
    });
}

function bodiescollidedPipes(birb: Birb, pipe: Pipe): boolean {
    // Bird's bounding box
    const birbLeft = Viewport.CANVAS_WIDTH * 0.3 - Birb.WIDTH / 2;
    const birbRight = birbLeft + Birb.WIDTH;
    const birbTop = birb.pos.y;
    const birbBottom = birb.pos.y + Birb.HEIGHT;

    // Pipe's bounding box
    const pipeLeft = pipe.pos;
    const pipeRight = pipe.pos + Constants.PIPE_WIDTH;
    const gapTop = pipe.gapY - pipe.gapHeight / 2;
    const gapBottom = pipe.gapY + pipe.gapHeight / 2;

    // Check horizontal overlap
    const horizontalOverlap = birbRight > pipeLeft && birbLeft < pipeRight;

    // Check vertical collision (outside gap)
    const hitTopPipe = birbTop < gapTop;
    const hitBottomPipe = birbBottom > gapBottom;

    return horizontalOverlap && (hitTopPipe || hitBottomPipe);
}

/** Constants */

const Viewport = {
    CANVAS_WIDTH: 600,
    CANVAS_HEIGHT: 400,
} as const;

const Birb = {
    WIDTH: 42,
    HEIGHT: 30,
} as const;

const Constants = {
    PIPE_WIDTH: 50,
    TICK_RATE_MS: 25, // Might need to change this!
    Gravity: 0.8,
    JumpHeight: -9,
} as const;

type Pipe = Readonly<{
    ID: number; // Unique identifier for each pipe
    pos: number; // x position of the pipe
    vel: number; // horizontal velocity of the pipe
    gapY: number; // y position of the center of the gap
    gapHeight: number; // height of the gap
    entryTime: number; // time when the pipe enters the screen (in ms)
    passed: boolean; // whether the pipe has been passed by the birb
}>;

type Birb = Readonly<{
    pos: Vec; // y position of the birb
    vel: Vec; // vertical velocity of the birb
}>;

// User input
type Key = "Space";

// State processing
type State = Readonly<{
    pipes: Pipe[];
    birb: Birb;
    time: number;
    lives: number;
    gameEnd: boolean;
    lastHitPipe: number;
    score: number;
    pipesPassed: number[];
}>;

const initialState: State = {
    pipes: [],
    birb: {
        pos: new Vec(
            Viewport.CANVAS_WIDTH * 0.3 - Birb.WIDTH / 2,
            Viewport.CANVAS_HEIGHT / 2 - Birb.HEIGHT / 2,
        ),
        vel: Vec.Zero,
    },
    lives: 3,
    time: 0,
    gameEnd: false,
    lastHitPipe: -1,
    score: 0,
    pipesPassed: [],
};

const reduceState = (s: State, a: GameAction): State => a.apply(s);

/**
 * Actions
 */

interface GameAction {
    apply(s: State): State;
}

class Jump implements GameAction {
    apply = (s: State): State => ({
        ...s,
        birb: {
            ...s.birb,
            vel: new Vec(0, Constants.JumpHeight),
        },
    });
}

class Restart implements GameAction {
    apply = (_: State): State => {
        return initialState;
    };
}

/**
 * Updates the state by proceeding with one time step.
 *
 * @param s Current state
 * @returns Updated state
 */
const tick = (pipesFromMap: Pipe[]) => (s: State) => {
    if (s.gameEnd) return s;

    //update time
    const updatedTime = s.time + Constants.TICK_RATE_MS;

    // Get next pipe from map
    const nextPipe = pipesFromMap.filter(p => p.entryTime === updatedTime);

    // Update Pipe positions
    const movedPipes = [...s.pipes, ...nextPipe]
        .map(pipe => ({
            ...pipe,
            pos: pipe.pos + pipe.vel,
        }))
        .filter(pipe => pipe.pos + Constants.PIPE_WIDTH > 0);

    // Check if all pipes are gone (Game Ending)
    const allPipesGone =
        movedPipes.length === 0 &&
        pipesFromMap.every(p => p.entryTime <= updatedTime);

    if (allPipesGone || s.lives === 0) {
        return {
            ...s,
            pipes: [],
            gameEnd: true,
        };
    }

    // Update Bird Position
    let birbVel = s.birb.vel.add(new Vec(0, Constants.Gravity));
    let birbPos = s.birb.pos.add(birbVel);

    // Check Collisions with Pipes
    const collidedPipes = movedPipes.some(
        pipe => bodiescollidedPipes(s.birb, pipe) && pipe.ID !== s.lastHitPipe,
    );

    // Ground and Ceiling Collision
    const collidedBounds =
        s.birb.pos.y <= 0 ||
        s.birb.pos.y + Birb.HEIGHT >= Viewport.CANVAS_HEIGHT;

    // Check if passed a pipe (Score)
    const newlyPassedPipeIds = movedPipes
        .filter(
            pipe =>
                !s.pipesPassed.includes(pipe.ID) &&
                pipe.pos + Constants.PIPE_WIDTH <
                    Viewport.CANVAS_WIDTH * 0.3 - Birb.WIDTH / 2,
        )
        .map(pipe => pipe.ID);

    const newScore = s.score + newlyPassedPipeIds.length; //Update score

    // Collision Handling
    if (collidedPipes || collidedBounds) {
        const newLives = s.lives > 0 ? s.lives - 1 : 0; // Decrease lives

        // Identify hit pipe
        const hitPipe = movedPipes.find(pipe =>
            bodiescollidedPipes(s.birb, pipe),
        );

        // New Y position (prevent further collisions)
        let newY = Math.min(
            Math.max(s.birb.pos.y, 10),
            Viewport.CANVAS_HEIGHT - Birb.HEIGHT - 10,
        );

        let bounceVel = Vec.Zero;
        // If Hit Bounds
        if (collidedBounds) {
            s.birb.pos.y <= 0
                ? (bounceVel = new Vec(0, Math.random() * 5 + 10))
                : (bounceVel = new Vec(0, -(Math.random() * 5 + 10)));
        }
        // If Hit Pipe
        if (hitPipe) {
            s.birb.pos.y < hitPipe.gapY
                ? (bounceVel = new Vec(-5, Math.random() * 5 + 2))
                : (bounceVel = new Vec(-5, -(Math.random() * 5 + 2)));
        }

        // Otherwise, bounce
        return {
            ...s,
            lives: newLives,
            birb: {
                ...s.birb,
                pos: new Vec(
                    Viewport.CANVAS_WIDTH * 0.3 - Birb.WIDTH / 2,
                    newY,
                ),
                vel: bounceVel,
            },
            lastHitPipe: hitPipe ? hitPipe.ID : s.lastHitPipe,
        };
    }

    return {
        ...s,
        pipes: movedPipes,
        birb: {
            ...s.birb,
            pos: new Vec(
                s.birb.pos.x,
                Math.min(
                    Math.max(birbPos.y, 0),
                    Viewport.CANVAS_HEIGHT - Birb.HEIGHT,
                ),
            ),
            vel: birbVel,
        },
        time: updatedTime,
        score: newScore,
        pipesPassed: [...s.pipesPassed, ...newlyPassedPipeIds],
    };
};

// Rendering (side effects)

/**
 * Brings an SVG element to the foreground.
 * @param elem SVG element to bring to the foreground
 */
const bringToForeground = (elem: SVGElement): void => {
    elem.parentNode?.appendChild(elem);
};

/**
 * Displays a SVG element on the canvas. Brings to foreground.
 * @param elem SVG element to display
 */
const show = (elem: SVGElement): void => {
    elem.setAttribute("visibility", "visible");
    bringToForeground(elem);
};

/**
 * Hides a SVG element on the canvas.
 * @param elem SVG element to hide
 */
const hide = (elem: SVGElement): void => {
    elem.setAttribute("visibility", "hidden");
};

/**
 * Creates an SVG element with the given properties.
 *
 * See https://developer.mozilla.org/en-US/docs/Web/SVG/Element for valid
 * element names and properties.
 *
 * @param namespace Namespace of the SVG element
 * @param name SVGElement name
 * @param props Properties to set on the SVG element
 * @returns SVG element
 */
const createSvgElement = (
    namespace: string | null,
    name: string,
    props: Record<string, string> = {},
): SVGElement => {
    const elem = document.createElementNS(namespace, name) as SVGElement;
    Object.entries(props).forEach(([k, v]) => elem.setAttribute(k, v));
    return elem;
};

/** Ghost storage */
let allPreviousRuns: State[][] = [];

const render = (
    ghostPos$: Observable<Vec[]> | null = null,
): ((s: State) => void) => {
    // Canvas elements
    const gameOver = document.querySelector("#gameOver") as SVGElement;
    const container = document.querySelector("#main") as HTMLElement;

    // Text fields
    const livesText = document.querySelector("#livesText") as HTMLElement;
    const scoreText = document.querySelector("#scoreText") as HTMLElement;

    const svg = document.querySelector("#svgCanvas") as SVGSVGElement;

    svg.setAttribute(
        "viewBox",
        `0 0 ${Viewport.CANVAS_WIDTH} ${Viewport.CANVAS_HEIGHT}`,
    );

    // If ghost stream exists, subscribe and draw ghost every tick
    // Store latest ghost positions for this frame
    let latestGhostPos: Vec[] = [];

    if (ghostPos$) {
        ghostPos$.subscribe(posArr => {
            latestGhostPos = posArr;
        });
    }

    /**
     * Renders the current state to the canvas.
     *
     * In MVC terms, this updates the View using the Model.
     *
     * @param s Current state
     */
    return (s: State) => {
        while (svg.lastChild) svg.removeChild(svg.lastChild);

        if (latestGhostPos && !s.gameEnd) {
            latestGhostPos.forEach(pos => {
                if (pos) {
                    const ghostImg = createSvgElement(
                        svg.namespaceURI,
                        "image",
                        {
                            href: "assets/birb.png",
                            x: `${Viewport.CANVAS_WIDTH * 0.3 - Birb.WIDTH / 2}`,
                            y: `${pos.y}`,
                            width: `${Birb.WIDTH}`,
                            height: `${Birb.HEIGHT}`,
                            opacity: "0.4",
                        },
                    );
                    svg.appendChild(ghostImg);
                }
            });
        }

        // Add birb to the main grid canvas
        const birdImg = createSvgElement(svg.namespaceURI, "image", {
            href: "assets/birb.png",
            x: `${Viewport.CANVAS_WIDTH * 0.3 - Birb.WIDTH / 2}`,
            y: `${s.birb.pos.y}`,
            width: `${Birb.WIDTH}`,
            height: `${Birb.HEIGHT}`,
        });
        svg.appendChild(birdImg);

        // Update text fields
        livesText.innerText = `${s.lives}`;
        scoreText.innerText = `${s.score}`;

        s.pipes.forEach(pipe => {
            // Top pipe
            const pipeTop = createSvgElement(svg.namespaceURI, "rect", {
                x: `${pipe.pos}`,
                y: "0",
                width: `${Constants.PIPE_WIDTH}`,
                height: `${pipe.gapY - pipe.gapHeight / 2}`,
                fill: "green",
            });

            // Bottom pipe
            const pipeBottom = createSvgElement(svg.namespaceURI, "rect", {
                x: `${pipe.pos}`,
                y: `${pipe.gapY + pipe.gapHeight / 2}`,
                width: `${Constants.PIPE_WIDTH}`,
                height: `${Viewport.CANVAS_HEIGHT - (pipe.gapY + pipe.gapHeight / 2)}`,
                fill: "green",
            });

            svg.appendChild(pipeTop);
            svg.appendChild(pipeBottom);
        });

        if (s.gameEnd) {
            const gameOverImg = createSvgElement(svg.namespaceURI, "image", {
                href: "assets/gameover.png",
                x: `${Viewport.CANVAS_WIDTH / 2 - 150}`,
                y: `${Viewport.CANVAS_HEIGHT / 2 - 75}`,
                width: "300",
                height: "150",
            });
            svg.appendChild(gameOverImg);
        }
    };
};

export const state$ = (csvContents: string): Observable<State> => {
    const pipeMap = parseMap(csvContents);
    const Tick = tick(pipeMap);

    /** User input */
    const jump$ = fromEvent<KeyboardEvent>(document, "keydown").pipe(
        filter(e => e.code === "Space"),
        filter(e => !e.repeat),
        map(() => new Jump()),
    );

    const click$ = fromEvent<MouseEvent>(document, "mousedown").pipe(
        map(() => new Restart()),
    );

    const tick$ = interval(Constants.TICK_RATE_MS).pipe(
        map(() => ({ apply: Tick }) as GameAction),
    );

    const action$ = merge(jump$, tick$, click$);

    // Record each state into lastRunStates$
    return action$.pipe(
        scan((s: State, a: GameAction) => a.apply(s), initialState),
        share(),
    );
};

// The following simply runs your main function on window load.  Make sure to leave it in place.
// You should not need to change this, beware if you are.
if (typeof window !== "undefined") {
    // Use Vite's BASE_URL which is automatically set based on the config
    const csvUrl = `${import.meta.env.BASE_URL}map.csv`;
    console.log("Attempting to fetch CSV from:", csvUrl);
    console.log("BASE_URL:", import.meta.env.BASE_URL);

    // Get the file from URL
    const csv$ = fromFetch(csvUrl).pipe(
        tap(() => console.log("Starting CSV fetch...")),
        switchMap(response => {
            console.log("CSV fetch response:", response.status, response.ok);
            if (response.ok) {
                return response.text();
            } else {
                throw new Error(`Fetch error: ${response.status}`);
            }
        }),
        tap(content => console.log("CSV content loaded, length:", content.length)),
        catchError(err => {
            console.error("Error fetching the CSV file:", err);
            throw err;
        }),
    );

    // Observable: wait for first user click
    const click$ = fromEvent(document.body, "mousedown").pipe(take(1));

    csv$.pipe(
        tap(contents => console.log("CSV loaded successfully, starting game setup...")),
        switchMap(contents =>
            fromEvent(document.body, "mousedown").pipe(
                tap(() => console.log("Mouse click detected, initializing game...")),
                switchMap(() => {
                    console.log("Creating game state observable...");
                    let runStates: State[] = [];
                    const game$ = state$(contents).pipe(
                        tap(s => runStates.push(s)),
                        startWith(initialState),
                        share(),
                    );

                    // When game ends, save run for ghosts
                    game$
                        .pipe(
                            filter(s => s.gameEnd),
                            take(1),
                            tap(() => {
                                allPreviousRuns.push(runStates);
                            }),
                        )
                        .subscribe();

                    // Create ghost observables for all previous runs
                    const ghost$ =
                        allPreviousRuns.length > 0
                            ? combineLatest([
                                  ...allPreviousRuns.map(run =>
                                      interval(Constants.TICK_RATE_MS).pipe(
                                          map(i => run[i]),
                                          takeWhile(s => !!s),
                                          map(s => s.birb.pos),
                                      ),
                                  ),
                              ])
                            : null;

                    return game$.pipe(tap(render(ghost$)));
                }),
            ),
        ),
    ).subscribe({
        next: () => console.log("Game state updated"),
        error: (err) => console.error("Game subscription error:", err),
        complete: () => console.log("Game subscription completed")
    });
}
