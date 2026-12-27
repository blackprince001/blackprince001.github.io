import { useEffect, useRef, useState } from "react";

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Anything that can learn a few rounds at a time. `createTrainer` makes one. */
interface Trainer {
  learn(rounds: number): void;
}

interface TrainingOptions<S> {
  /** The first run, so every reader opens on the same one. A number, or whatever `create` needs. */
  seed: S;
  rounds: number;
  /** How long a whole run takes to watch. */
  seconds?: number;
  /** 2 plays it twice as fast. */
  speed?: number;
}

/** Above 1, the show starts slowly, while each round still changes a lot. */
const EASE = 2.5;
const FRAME_BUDGET_MS = 12;

/** Play, pause and step a network through its training. */
export function useTraining<T extends Trainer, S = number>(create: (seed: S) => T, { seed, rounds, seconds = 16, speed = 1 }: TrainingOptions<S>) {
  const [trainer, setTrainer] = useState(() => create(seed));
  const [round, setRound] = useState(0);
  const [playing, setPlaying] = useState(false);
  const progress = useRef(0);

  useEffect(() => {
    if (!playing) return;
    let frame = 0, last = performance.now(), shown = -Infinity;
    const timeAt = (done: number) => seconds * (done / rounds) ** (1 / EASE);
    let time = timeAt(progress.current);
    const tick = (now: number) => {
      time += speed * Math.min(0.05, Math.max(0, now - last) / 1000);
      last = now;
      const target = Math.min(rounds, Math.ceil(rounds * (time / seconds) ** EASE));
      const stopBy = performance.now() + FRAME_BUDGET_MS;
      while (progress.current < target && performance.now() < stopBy) {
        const batch = Math.min(4, target - progress.current);
        trainer.learn(batch);
        progress.current += batch;
      }
      // A slow phone falls behind, so slow the show down to match it.
      if (progress.current < target) time = timeAt(progress.current);
      const done = progress.current >= rounds;
      if (done || !calm() || now - shown > 1000) {
        shown = now;
        setRound(progress.current);
      }
      if (done) setPlaying(false);
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, trainer, rounds, seconds, speed]);

  return {
    /** Changes in place as it learns. `round` is what tells React to draw it again. */
    trainer,
    round,
    playing,
    done: round >= rounds,
    play: () => setPlaying(true),
    pause: () => {
      setPlaying(false);
      setRound(progress.current);
    },
    step: () => {
      if (progress.current >= rounds) return;
      trainer.learn(1);
      setRound(++progress.current);
    },
    restart: (nextSeed: S) => {
      progress.current = 0;
      setPlaying(false);
      setRound(0);
      setTrainer(create(nextSeed));
    },
  };
}

/** Sends one signal across the network, for NetworkDiagram's `signal`. It's null when nothing is moving. */
export function useSignal(gaps: number, secondsPerGap = 1.4) {
  const [signal, setSignal] = useState<number | null>(null);
  const frame = useRef(0);
  const stop = () => {
    cancelAnimationFrame(frame.current);
    setSignal(null);
  };
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const send = () => {
    cancelAnimationFrame(frame.current);
    const began = performance.now(), jump = calm();
    const tick = (now: number) => {
      const at = Math.max(0, now - began) / 1000 / secondsPerGap;
      if (at >= gaps) return setSignal(null);
      // Without motion, each column still lights up in turn.
      setSignal(jump ? Math.floor(at) : Math.floor(at) + smooth(at % 1));
      frame.current = requestAnimationFrame(tick);
    };
    setSignal(0);
    frame.current = requestAnimationFrame(tick);
  };
  return { signal, send, stop };
}

const smooth = (t: number) => t * t * (3 - 2 * t);
