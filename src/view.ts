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

const element = (id: string): Element => {
    const elem = document.getElementById(id);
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

const drawBirb = (y: number, opacity = 1): SVGElement =>
    createSvgElement("image", {
        href: asset("birb.png"),
        x: Birb.X,
        y,
        width: Birb.WIDTH,
        height: Birb.HEIGHT,
        opacity,
    });

const drawPipe = (pipe: Pipe): readonly SVGElement[] => {
    // A gap can reach past the canvas edge, so heights are kept from going negative
    const gapTop = Math.max(pipe.gapY - pipe.gapHeight / 2, 0);
    const gapBottom = Math.min(
        pipe.gapY + pipe.gapHeight / 2,
        Viewport.CANVAS_HEIGHT,
    );
    const shared = { x: pipe.x, width: Constants.PIPE_WIDTH };
    return [
        createSvgElement("rect", { ...shared, y: 0, height: gapTop }),
        createSvgElement("rect", {
            ...shared,
            y: gapBottom,
            height: Viewport.CANVAS_HEIGHT - gapBottom,
        }),
    ];
};

const messages: Readonly<Record<Phase, readonly [string, string]>> = {
    ready: ["Get ready!", "Press Space, click or tap to start"],
    playing: ["", ""],
    won: ["You made it!", "Press Space, click or tap to play again"],
    lost: ["", "Press Space, click or tap to try again"],
};

const showMessage = (title: string, hint: string): void => {
    element("messageTitle").textContent = title;
    element("messageHint").textContent = hint;
};

export const renderError = (): void =>
    showMessage("Couldn't load the game", "Refresh the page to try again");

export const render = (s: State): void => {
    const ghosts =
        s.phase === "playing"
            ? s.ghosts
                  .map(path => path[s.path.length])
                  .filter(y => y !== undefined)
            : [];

    element("scene").replaceChildren(
        ...s.pipes.flatMap(drawPipe),
        ...ghosts.map(y => drawBirb(y, 0.4)),
        drawBirb(s.birb.y),
    );

    const gameOver = element("gameOverImage");
    gameOver.setAttribute("href", asset("gameover.png"));
    gameOver.setAttribute(
        "visibility",
        s.phase === "lost" ? "visible" : "hidden",
    );

    showMessage(...messages[s.phase]);
    element("livesText").textContent = `${s.lives}`;
    element("scoreText").textContent = `${s.score}`;
};
