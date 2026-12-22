/** Sound effects, made with the Web Audio API so there are no files to load. */

import { Constants, type State } from "./types";

type Note = Readonly<{
    wave: OscillatorType;
    from: number; // Hz
    to: number; // Hz
    start: number; // seconds from now
    length: number; // seconds
    volume: number;
}>;

const flapSound: readonly Note[] = [
    {
        wave: "triangle",
        from: 320,
        to: 620,
        start: 0,
        length: 0.1,
        volume: 0.2,
    },
];
const pointSound: readonly Note[] = [
    {
        wave: "square",
        from: 988,
        to: 988,
        start: 0,
        length: 0.08,
        volume: 0.06,
    },
    {
        wave: "square",
        from: 1319,
        to: 1319,
        start: 0.08,
        length: 0.2,
        volume: 0.06,
    },
];
const hitSound: readonly Note[] = [
    {
        wave: "sawtooth",
        from: 280,
        to: 60,
        start: 0,
        length: 0.22,
        volume: 0.16,
    },
];
const gameOverSound: readonly Note[] = [
    ...hitSound,
    {
        wave: "square",
        from: 392,
        to: 370,
        start: 0.25,
        length: 0.16,
        volume: 0.07,
    },
    {
        wave: "square",
        from: 311,
        to: 294,
        start: 0.43,
        length: 0.16,
        volume: 0.07,
    },
    {
        wave: "square",
        from: 247,
        to: 165,
        start: 0.61,
        length: 0.4,
        volume: 0.07,
    },
];

/** Which sound the change from one state to the next makes, if any. */
export const soundFor = (before: State, after: State): readonly Note[] => {
    if (!after.soundOn) return [];
    if (after.lives < before.lives)
        return after.phase === "lost" ? gameOverSound : hitSound;
    if (after.score > before.score) return pointSound;
    const flapped =
        after.birb !== before.birb &&
        after.birb.vel === Constants.JUMP_VELOCITY;
    return flapped ? flapSound : [];
};

const playNote =
    (audio: AudioContext) =>
    ({ wave, from, to, start, length, volume }: Note): void => {
        const begin = audio.currentTime + start;
        const end = begin + length;
        const oscillator = audio.createOscillator();
        const gain = audio.createGain();
        oscillator.type = wave;
        oscillator.frequency.setValueAtTime(from, begin);
        oscillator.frequency.exponentialRampToValueAtTime(to, end);
        gain.gain.setValueAtTime(volume, begin);
        gain.gain.exponentialRampToValueAtTime(0.001, end);
        oscillator.connect(gain).connect(audio.destination);
        oscillator.start(begin);
        oscillator.stop(end);
    };

/** Creates the player on first use, since browsers only allow sound after input. */
export const createPlayer = (): ((notes: readonly Note[]) => void) => {
    let audio: AudioContext | undefined;
    return notes => {
        if (notes.length === 0 || !("AudioContext" in window)) return;
        audio ??= new AudioContext();
        if (audio.state === "suspended") void audio.resume();
        notes.forEach(playNote(audio));
    };
};
