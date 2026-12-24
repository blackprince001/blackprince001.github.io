import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TRAINING_STEPS, seededRandom } from "./settings";
import type { Network, Sum } from "./network";
import { ColourKey, SUMS, TimesGrid, describeMiss, isRight, whole } from "./TimesGrid";
import "./times-table.css";

type Phase = "ready" | "loading" | "learning" | "paused" | "done" | "failed";

const HIDDEN_COUNT = 15;
/** How long the training takes to watch. The network could finish much sooner. */
const SECONDS = 16;
/** Above 1, the show starts slowly, while each nudge still changes a lot. */
const EASE = 2.5;
const FRAME_BUDGET_MS = 12;
const STEPS_PER_READ = 4;
/** Sums from outside the table, each further away than the last. */
const QUESTIONS: Sum[] = [[11, 11], [12, 12], [15, 15], [20, 20]];

const stepsAt = (seconds: number) => Math.min(TRAINING_STEPS, Math.ceil(TRAINING_STEPS * (seconds / SECONDS) ** EASE));
const secondsAt = (steps: number) => SECONDS * (steps / TRAINING_STEPS) ** (1 / EASE);
const key = ([a, b]: Sum) => `${a}-${b}`;

function hideSquares(seed: number) {
  const random = seededRandom(seed);
  const pile = [...SUMS];
  for (let i = pile.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pile[i], pile[j]] = [pile[j], pile[i]];
  }
  return new Set(pile.slice(0, HIDDEN_COUNT).map(key));
}

const BIGGEST_ASK = 20;
const clampAsk = (value: string) => Math.min(BIGGEST_ASK, Math.max(0, Math.round(Number(value) || 0)));

function Tally({ label, count, of, unit = "" }: { label: string; count: number; of: number; unit?: string }) {
  return (
    <div className="tt-tally">
      <span>{label}</span>
      <span><b>{count.toLocaleString("en")}</b> of {of.toLocaleString("en")}{unit}</span>
      <span className="tt-bar" aria-hidden="true"><span style={{ transform: `scaleX(${count / of})` }} /></span>
    </div>
  );
}

/** Can be emptied while typing. The last number stays asked until there's a new one. */
function NumberBox({ name, value, onChange }: { name: string; value: number; onChange: (n: number) => void }) {
  const [emptied, setEmptied] = useState(false);
  return (
    <input
      type="number"
      inputMode="numeric"
      min={0}
      max={BIGGEST_ASK}
      aria-label={`${name}, up to ${BIGGEST_ASK}`}
      value={emptied ? "" : value}
      onChange={(event) => {
        setEmptied(event.target.value === "");
        if (event.target.value !== "") onChange(clampAsk(event.target.value));
      }}
      onBlur={() => setEmptied(false)}
    />
  );
}

export function LearningTable() {
  const [seed, setSeed] = useState(1);
  const [phase, setPhase] = useState<Phase>("ready");
  const [guesses, setGuesses] = useState<number[] | null>(null);
    const [rounds, setRounds] = useState(0);
  const [cell, setCell] = useState<Sum | null>(null);
  const [asked, setAsked] = useState<Sum | null>(null);
  const network = useRef<Network | null>(null);
  const progress = useRef(0);
  const latestLoad = useRef(0);
  const hidden = useMemo(() => hideSquares(seed), [seed]);

  const clear = useCallback(() => {
    latestLoad.current++;
    network.current?.dispose();
    network.current = null;
    progress.current = 0;
  }, []);
  useEffect(() => clear, [clear]);

  const reset = () => {
    clear();
    setPhase("ready");
    setGuesses(null);
    setAsked(null);
  };

  const start = async () => {
    reset();
    setPhase("loading");
    const load = latestLoad.current;
    try {
      const { createNetwork } = await import("./network");
      const created = await createNetwork(SUMS.filter((sum) => !hidden.has(key(sum))), seed);
      if (load !== latestLoad.current) return created.dispose();
      network.current = created;
      setPhase("learning");
    } catch {
      if (load === latestLoad.current) setPhase("failed");
    }
  };

  useEffect(() => {
    const net = network.current;
    if (phase !== "learning" || !net) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0, last = performance.now(), lastShown = -Infinity;
    let seconds = secondsAt(progress.current);

    const tick = (now: number) => {
      seconds += Math.min(0.05, (now - last) / 1000);
      last = now;
      const target = stepsAt(seconds);
      const stopBy = performance.now() + FRAME_BUDGET_MS;
      while (progress.current < target && performance.now() < stopBy) {
        const batch = Math.min(STEPS_PER_READ, target - progress.current);
        net.learn(batch);
        progress.current += batch;
      }
      // A slow phone falls behind, so slow the show down to match it.
      if (progress.current < target) seconds = secondsAt(progress.current);

      const done = progress.current >= TRAINING_STEPS;
      if (done || !calm || now - lastShown > 1000) {
        lastShown = now;
        setGuesses(net.guess(SUMS));
        setRounds(progress.current);
      }
      if (done) setPhase("done");
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [phase]);

  const guessOf = ([a, b]: Sum) => guesses?.[(a - 1) * 10 + b - 1];
  const rightIn = (wantHidden: boolean) =>
    guesses ? SUMS.filter((sum, i) => hidden.has(key(sum)) === wantHidden && isRight(guesses[i], sum)).length : 0;

  const square = (sum: Sum) => {
    const isHidden = hidden.has(key(sum));
    const guess = guessOf(sum);
    const [a, b] = sum;
    if (guess === undefined) {
      return isHidden
        ? { text: "?", description: "hidden from the network", hidden: true }
        : { text: String(a * b), description: `${a * b}, shown to the network` };
    }
    return {
      text: whole(guess),
      description: `guess ${whole(guess)}, ${describeMiss(guess - a * b)}${isHidden ? ", hidden from the network" : ""}`,
      miss: guess - a * b,
      hidden: isHidden,
    };
  };

  const describeCell = (sum: Sum) => {
    const guess = guessOf(sum);
    const name = `${sum[0]} × ${sum[1]}`;
    if (guess === undefined) return hidden.has(key(sum)) ? `${name} is hidden from it.` : `${name} is one it gets to study.`;
    return isRight(guess, sum) ? `${name}: it says ${whole(guess)}, which is right.` : `${name}: it says ${whole(guess)}. It's ${sum[0] * sum[1]}.`;
  };

  const shownRight = rightIn(false), hiddenRight = rightIn(true);
  const answer = asked && network.current ? network.current.guess([asked])[0] : null;
  const own = asked ?? [12, 12];
  const mainButton = {
    ready: { label: "Watch it learn", act: start },
    loading: { label: "Loading…", act: () => {} },
    learning: { label: "Pause", act: () => setPhase("paused") },
    paused: { label: "Carry on", act: () => setPhase("learning") },
    done: { label: "Watch again", act: start },
    failed: { label: "Try again", act: start },
  }[phase];
  const message = {
    ready: `It gets ${100 - HIDDEN_COUNT} answers to study. The ${HIDDEN_COUNT} question marks stay hidden from it.`,
    loading: "Getting the network ready.",
    learning: "Now every square shows its guess.",
    paused: "Now every square shows its guess.",
    done: `It worked out ${hiddenRight} of the ${HIDDEN_COUNT} answers it never saw. Now ask it something bigger.`,
    failed: "The network didn't load. Check your connection and try again.",
  }[phase];

  return (
    <div className="tt">
      <div className="tt-table tt-table--steps">
        <TimesGrid label="The multiplication table the network is learning" square={square} selected={cell} onSelect={setCell} />
        <ColourKey colours={guesses !== null} hidden />
        <p className="tt-detail">{cell && describeCell(cell)}</p>
      </div>

      <div className="tt-panel tt-panel--steps">
        <p className="tt-message" role="status">{message}</p>

        {guesses && (
          <div className="tt-tallies">
            <Tally label="Times through the table" count={rounds} of={TRAINING_STEPS} />
            <Tally label="Answers it studied" count={shownRight} of={100 - HIDDEN_COUNT} unit=" right" />
            <Tally label="Answers it never saw" count={hiddenRight} of={HIDDEN_COUNT} unit=" right" />
          </div>
        )}

        {phase === "done" && (
          <div className="tt-questions">
            <div className="tt-actions">
              {QUESTIONS.map((sum) => (
                <button key={key(sum)} type="button" className="tt-question" aria-pressed={asked !== null && key(asked) === key(sum)} onClick={() => setAsked(sum)}>
                  {sum[0]} × {sum[1]}
                </button>
              ))}
            </div>
            <div className="tt-own">
              <span>or your own</span>
              <NumberBox name="First number" value={own[0]} onChange={(n) => setAsked([n, own[1]])} />
              <span aria-hidden="true">×</span>
              <NumberBox name="Second number" value={own[1]} onChange={(n) => setAsked([own[0], n])} />
            </div>
            <p className="tt-answer" role="status">
              {asked && answer !== null && <>It says <b>{whole(answer)}</b>. The answer is <b>{asked[0] * asked[1]}</b>.</>}
            </p>
          </div>
        )}

        <div className="tt-actions">
          <button type="button" className={`component-button${phase === "done" ? " component-button--quiet" : ""}`} aria-disabled={phase === "loading"} onClick={mainButton.act}>{mainButton.label}</button>
          {(phase === "ready" || phase === "done") && (
            <button type="button" className="component-button component-button--quiet" onClick={() => { reset(); setSeed((s) => s + 1); }}>Hide different squares</button>
          )}
        </div>
      </div>
    </div>
  );
}
