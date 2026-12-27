import { PlayButton } from "@/components/ui/controls";
import { useEffect, useState } from "react";
import type { Sum } from "./network";
import { ColourKey, SUMS, TimesGrid, describeMiss, isRight, whole } from "./TimesGrid";
import "./times-table.css";

type Weights = { w1: number; w2: number; c: number };

const START: Weights = { w1: 1, w2: 1, c: 0 };
const STEP_SIZE = 0.005;
const TOTAL_STEPS = 6000;
const STEPS_PER_FRAME = 20;

const guessFor = (w: Weights, [a, b]: Sum) => w.w1 * a + w.w2 * b + w.c;

/** One step downhill on the average score over all 100 squares. */
function learn(w: Weights): Weights {
  let g1 = 0, g2 = 0, gc = 0;
  for (const sum of SUMS) {
    const [a, b] = sum;
    const miss = guessFor(w, sum) - a * b;
    g1 += miss * a;
    g2 += miss * b;
    gc += miss;
  }
  const scale = (2 * STEP_SIZE) / SUMS.length;
  return { w1: w.w1 - scale * g1, w2: w.w2 - scale * g2, c: w.c - scale * gc };
}

export function LinearTable() {
  const [weights, setWeights] = useState(START);
  const [phase, setPhase] = useState<"ready" | "learning" | "done">("ready");
  const [cell, setCell] = useState<Sum | null>(null);

  useEffect(() => {
    if (phase !== "learning") return;
    const jump = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let current = START, taken = 0, frame = 0;
    const tick = () => {
      const batch = jump ? TOTAL_STEPS : STEPS_PER_FRAME;
      for (let i = 0; i < batch; i++) current = learn(current);
      taken += batch;
      setWeights(current);
      if (taken < TOTAL_STEPS) frame = requestAnimationFrame(tick);
      else setPhase("done");
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [phase]);

  const right = SUMS.filter((sum) => isRight(guessFor(weights, sum), sum)).length;
  const averageMiss = SUMS.reduce((total, sum) => total + Math.abs(guessFor(weights, sum) - sum[0] * sum[1]), 0) / SUMS.length;
  const [a, b] = cell ?? [0, 0];

  const square = (sum: Sum) => {
    const guess = guessFor(weights, sum);
    const miss = guess - sum[0] * sum[1];
    return { text: whole(guess), description: `guess ${whole(guess)}, ${describeMiss(miss)}`, miss };
  };

  return (
    <div className="tt-small tt-small--table">
      <p className="tt-rule">
        <b className="tt-word--guess">guess</b> = {weights.w1.toFixed(1)} × a + {weights.w2.toFixed(1)} × b {weights.c < -0.05 ? "−" : "+"} {Math.abs(weights.c).toFixed(1)}
      </p>
      <TimesGrid label="The multiplication table as this machine sees it" square={square} selected={cell} onSelect={setCell} />
      <ColourKey />
      <p className="tt-score"><b>{right}</b> of 100 right, and off by <b className="tt-word--miss">{averageMiss.toFixed(1)}</b> on average.</p>
      <p className="tt-detail">{cell && `${a} × ${b}: it says ${whole(guessFor(weights, cell))}, ${describeMiss(guessFor(weights, cell) - a * b)}.`}</p>
      <div className="tt-actions tt-actions--centre">
        <PlayButton
          shows={phase === "done" ? "replay" : "play"}
          label={phase === "ready" ? "Let it learn" : phase === "learning" ? "Learning…" : "Start again"}
          showLabel
          busy={phase === "learning"}
          onClick={() => {
            if (phase === "ready") setPhase("learning");
            if (phase === "done") { setWeights(START); setPhase("ready"); setCell(null); }
          }}
        />
      </div>
    </div>
  );
}
