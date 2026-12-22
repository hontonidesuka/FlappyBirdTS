/** Rendering: the only module that changes the page. */

import {
    Birb,
    Constants,
    Viewport,
    type Phase,
    type Pipe,
    type State,
} from "./types";

const asset = (name: string): string => `${import.meta.env.BASE_URL}${name}`;

const element = (id: string): HTMLElement | SVGElement => {
    const elem = document.querySelector<HTMLElement | SVGElement>(`#${id}`);
    if (!elem) throw new Error(`Missing #${id} in index.html`);
    return elem;
};

const createSvgElement = (
    name: string,
    props: Record<string, string | number>,
): SVGElement => {
    const elem = document.createElementNS(
        "http://www.w3.org/2000/svg",
        name,
    ) as SVGElement;
    Object.entries(props).forEach(([k, v]) => elem.setAttribute(k, `${v}`));
    return elem;
};

/** True on the "off" half of a flicker. */
const flickersOff = (hurtTicks: number): boolean => hurtTicks % 8 >= 4;

const drawBirb = (y: number, vel = 0, opacity = 1): SVGElement => {
    const tilt = Math.min(Math.max(vel * 3, -25), 50);
    const centre = `${Birb.X + Birb.WIDTH / 2} ${y + Birb.HEIGHT / 2}`;
    return createSvgElement("image", {
        href: asset("birb.png"),
        x: Birb.X,
        y,
        width: Birb.WIDTH,
        height: Birb.HEIGHT,
        opacity,
        transform: `rotate(${tilt} ${centre})`,
    });
};

/** Draws one pipe with a wider lip at the end that faces the gap. */
const drawPipePart = (
    x: number,
    top: number,
    bottom: number,
    lipAtTop: boolean,
): readonly SVGElement[] => {
    const lip = 20;
    const inset = 3;
    if (bottom <= top) return [];
    return [
        createSvgElement("rect", {
            class: "pipe",
            x: x + inset,
            y: top,
            width: Constants.PIPE_WIDTH - inset * 2,
            height: bottom - top,
        }),
        createSvgElement("rect", {
            class: "pipe",
            x,
            y: lipAtTop ? top : bottom - lip,
            width: Constants.PIPE_WIDTH,
            height: lip,
        }),
    ];
};

const drawPipe = ({ x, gapY, gapHeight }: Pipe): readonly SVGElement[] => [
    ...drawPipePart(x, 0, gapY - gapHeight / 2, false),
    ...drawPipePart(x, gapY + gapHeight / 2, Viewport.CANVAS_HEIGHT, true),
];

/** A 9 by 8 pixel-art heart, one row per string. */
const heartPixels = [
    ".##...##.",
    "####.####",
    "#########",
    "#########",
    ".#######.",
    "..#####..",
    "...###...",
    "....#....",
];
const heartPath = heartPixels
    .flatMap((row, y) =>
        [...row.matchAll(/#+/g)].map(
            run => `M${run.index} ${y}h${run[0].length}v1h-${run[0].length}z`,
        ),
    )
    .join("");

/** One heart per life. The heart that was just lost flickers with the birb. */
const drawHearts = (s: State): readonly SVGElement[] =>
    Array.from({ length: Constants.LIVES }, (_, i) => {
        const flashing = i === s.lives && flickersOff(s.hurtTicks);
        const full = i < s.lives || flashing;
        return createSvgElement("path", {
            class: full ? "heart" : "heart lost",
            d: heartPath,
            transform: `translate(${16 + i * 38} 18) scale(3.4)`,
        });
    });

type Message = Readonly<{
    title?: string;
    score?: string;
    best?: string;
    hint?: string;
}>;

const showMessage = ({ title, score, best, hint }: Message): void => {
    element("messageTitle").textContent = title ?? "";
    element("messageScore").textContent = score ?? "";
    element("messageBest").textContent = best ?? "";
    element("messageHint").textContent = hint ?? "";
};

const setVisible = (id: string, visible: boolean): void =>
    element(id).setAttribute("visibility", visible ? "visible" : "hidden");

const setSwitch = (id: string, on: boolean): void => {
    (element(id) as HTMLInputElement).checked = on;
};

const messageFor = (s: State): Message => {
    const messages: Readonly<Record<Phase, Message>> = {
        ready: {
            title: "Get ready",
            best: s.best > 0 ? `Best ${s.best}` : "",
            hint: "Tap or press Space",
        },
        playing: {},
        lost: {
            score: `Score ${s.score}`,
            best: s.newBest ? "New best!" : `Best ${s.best}`,
            hint: "Tap to try again",
        },
    };
    return messages[s.phase];
};

const skies = ["day", "sunset", "night", "sunrise"] as const;

/** The sky moves on to its next colour every ten points. */
const skyFor = (score: number): string =>
    skies[Math.floor(score / 10) % skies.length];

export const renderError = (): void => {
    showMessage({ title: "Oh no!", hint: "Refresh to try again" });
};

export const render = (s: State): void => {
    const ghosts =
        s.phase === "playing" && s.showGhosts
            ? s.ghosts
                  .map(path => path[s.path.length])
                  .filter(y => y !== undefined)
            : [];
    const birbOpacity = flickersOff(s.hurtTicks) ? 0.15 : 1;

    element("scene").replaceChildren(
        ...s.pipes.flatMap(drawPipe),
        ...ghosts.map(y => drawBirb(y, 0, 0.4)),
        drawBirb(s.birb.y, s.birb.vel, birbOpacity),
    );
    element("sky").setAttribute("class", skyFor(s.score));
    element("svgCanvas").style.backgroundPositionX = `${-s.time * 0.015}px`;

    element("hearts").replaceChildren(...drawHearts(s));
    element("scoreText").textContent = `${s.score}`;
    element("bestText").textContent = `Best ${s.best}`;
    setVisible("scoreText", s.phase === "playing");
    setVisible("bestText", s.phase === "playing" && s.best > 0);

    setVisible("message", s.phase !== "playing");
    setVisible("gameOverImage", s.phase === "lost");
    setVisible("panel", s.phase === "lost");
    element("message").setAttribute("class", s.phase);
    element("gameOverImage").setAttribute("href", asset("gameover.png"));
    showMessage(messageFor(s));

    setSwitch("ghostToggle", s.showGhosts);
    setSwitch("soundToggle", s.soundOn);
    const status = `Lives: ${s.lives}. Score: ${s.score}.`;
    if (element("status").textContent !== status)
        element("status").textContent = status;
};
