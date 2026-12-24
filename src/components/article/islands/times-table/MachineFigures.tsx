import { useEffect, useState, type CSSProperties } from "react";
import type { Sum } from "./network";
import { ColourKey, SUMS, TimesGrid, describeMiss, isRight, whole } from "./TimesGrid";
import { Slider, useWidth } from "./parts";
import { FOUR_BASE, FOUR_NEURONS, PAIRS, PAIR_SHIFT, adds, fires, fourGuess } from "./recorded";

const tidy = (n: number) => (Math.abs(n) < 0.05 ? "0" : n.toFixed(1).replace(/\.0$/, "").replace("-", "−"));
const describe = (miss: number) => (tidy(miss) === "0" ? "spot on" : `${tidy(Math.abs(miss))} too ${miss > 0 ? "high" : "low"}`);

/** One machine with 7 wired in. */
export function Machine({ width, w }: { width: number; w: number }) {
  const input = 26, neuron = Math.round(width * 0.5), middle = 38;
  const guess = 7 * w;
  return (
    <div className="tt-machine" style={{ height: 76 }}>
      <svg width={width} height={76} aria-hidden="true"><line className="tt-wire" x1={input} y1={middle} x2={neuron} y2={middle} /></svg>
      <span className="tt-node" style={{ left: input, top: middle }}>7</span>
      <span className="tt-wire-label" style={{ left: (input + neuron) / 2, top: middle }}>× {tidy(w)}</span>
      <span className="tt-node tt-node--neuron" style={{ left: neuron, top: middle }}>{tidy(guess)}</span>
      <span className="tt-verdict" style={{ left: neuron + 48, top: middle }}>
        <b>answer 56</b>
        <span className={tidy(guess - 56) === "0" ? undefined : "tt-word--miss"}>{describe(guess - 56)}</span>
      </span>
    </div>
  );
}

const QUESTIONS = [8, 3];
const MARKS = [{ at: 3, name: "7 × 3" }, { at: 8, name: "7 × 8" }];

/** One machine, two questions. It can't tell them apart until its second number is plugged in. */
export function Wiring({ width }: { width: number }) {
  const [w, setW] = useState(8);
  const [wb, setWb] = useState<number | null>(null);
  const [learning, setLearning] = useState(false);
  const [b, setB] = useState(QUESTIONS[0]);
  const plugged = wb !== null;
  const guessFor = (n: number) => 7 * w + n * (wb ?? 0);

  useEffect(() => {
    if (!learning) return;
    const jump = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let first = w, second = 0, taken = 0, frame = 0;
    const tick = () => {
      for (let i = 0; i < (jump ? 400 : 1); i++) {
        const misses = QUESTIONS.map((n) => 7 * first + n * second - 7 * n);
        first -= 0.005 * misses.reduce((sum, miss) => sum + miss * 7, 0);
        second -= 0.005 * misses.reduce((sum, miss, k) => sum + miss * QUESTIONS[k], 0);
        taken++;
      }
      setW(first);
      setWb(second);
      if (taken < 240) frame = requestAnimationFrame(tick);
      else setLearning(false);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // Runs from wherever w was when the wire went in.
  }, [learning]);

  const flip = () => {
    setLearning(!plugged);
    setWb(plugged ? null : 0);
    if (plugged) setW(8);
  };

  const input = 26, neuron = Math.round(width * 0.55), top = 32, bottom = 104, middle = 68;
  const wireLabel = (y: number, value: number) => (
    <span className="tt-wire-label" style={{ left: (input + neuron) / 2, top: (y + middle) / 2 }}>× {tidy(value)}</span>
  );
  return (
    <>
      <div className="tt-machine" style={{ height: 136 }}>
        <svg width={width} height={136} aria-hidden="true">
          <line className="tt-wire" x1={input} y1={top} x2={neuron} y2={middle} />
          {plugged && <line className="tt-wire" x1={input} y1={bottom} x2={neuron} y2={middle} />}
        </svg>
        <span className="tt-node" style={{ left: input, top }}>7</span>
        {wireLabel(top, w)}
        <button type="button" className={`tt-node${plugged ? "" : " tt-node--loose"}`} style={{ left: input, top: bottom }} aria-label={`${plugged ? "Unplug" : "Plug in"} the ${b}`} onClick={flip}>{b}</button>
        {plugged ? wireLabel(bottom, wb) : <span className="tt-unseen" style={{ left: input + 36, top: bottom }}>not plugged in</span>}
        <span className="tt-node tt-node--neuron" style={{ left: neuron, top: middle }}>{tidy(guessFor(b))}</span>
        <span className="tt-verdict" style={{ left: neuron + 46, top: middle }}><b>its guess</b><span>for 7 × {b}</span></span>
      </div>
      <div className="tt-asks" role="group" aria-label="Which question to ask the machine">
        {QUESTIONS.map((n) => {
          const miss = guessFor(n) - 7 * n;
          return (
            <button key={n} type="button" className="tt-ask" aria-pressed={b === n} onClick={() => setB(n)}>
              <b>Ask it 7 × {n}</b>
              <span>should be {7 * n}</span>
              <span className={tidy(miss) === "0" ? undefined : "tt-word--miss"}>{describe(miss)}</span>
            </button>
          );
        })}
      </div>
      <div className="tt-swap">
        {plugged
          ? <p className="tt-rule" role="status">{learning ? "Learning, with both numbers going in…" : `7 × ${tidy(w)} + ${b} × ${tidy(wb)} = ${tidy(guessFor(b))}`}</p>
          : <Slider name="w" value={w} min={0} max={16} step={0.1} marks={MARKS} says={`7 times 8 is ${describe(guessFor(8) - 56)}, 7 times 3 is ${describe(guessFor(3) - 21)}`} onChange={setW}>w = {w.toFixed(1)}</Slider>}
      </div>
      <div className="tt-actions tt-actions--centre">
        <button type="button" className="component-button" onClick={flip}>{plugged ? "Unplug the second number" : "Plug in the second number"}</button>
      </div>
    </>
  );
}

type View = "all" | number[];
const NUMBERS = SUMS.slice(0, 10).map(([, b]) => b);

const ROW = 66;
const WATCHES = ["a + b", "a + b", "a − b", "a − b"];
const same = (x: View, y: number[]) => x !== "all" && x.length === y.length && x.every((n) => y.includes(n));

/** What a neuron does across the whole table, small enough to sit inside its circle. */
const PATTERNS = FOUR_NEURONS.map((_, i) => {
  const all = SUMS.map(([a, b]) => fires(i, a, b));
  const low = Math.min(...all), high = Math.max(...all);
  return (a: number, b: number) => (fires(i, a, b) - low) / (high - low);
});
const Pattern = ({ i }: { i: number }) => (
  <svg className="tt-pattern" viewBox="0 0 10 10" shapeRendering="crispEdges" aria-hidden="true">
    {NUMBERS.flatMap((a) => NUMBERS.map((b) => (
      <rect key={`${a}-${b}`} x={b - 1} y={a - 1} width={1.1} height={1.1} style={{ "--strength": PATTERNS[i](a, b).toFixed(3) } as CSSProperties} />
    )))}
  </svg>
);

/** Whatever is showing always adds up: the start, plus the wires in view, makes the number in the last circle. */
function Diagram({ view, off, sum: [a, b], start, total, onPick }: { view: View; off: number[]; sum: Sum; start: number; total: number; onPick: (i: number) => void }) {
  const [ref, width] = useWidth();
  const input = 26, neuron = Math.round(width * 0.42), out = width - 34;
  const height = ROW * 4;
  const yOf = (i: number) => ROW * (i + 0.5);
  const inputs = [{ name: "a", value: a, y: height * 0.32 }, { name: "b", value: b, y: height * 0.68 }];
  return (
    <div className="tt-machine" ref={ref} style={{ height }}>
      <svg width={width} height={height} aria-hidden="true">
        {FOUR_NEURONS.map((_, i) => {
          const quiet = off.includes(i) || (view !== "all" && !view.includes(i));
          return (
            <g key={i} className={quiet ? "tt-quiet" : undefined}>
              {inputs.map(({ name, y }) => <line key={name} className="tt-wire" x1={input} y1={y} x2={neuron} y2={yOf(i)} />)}
              <line className="tt-wire" x1={neuron} y1={yOf(i)} x2={out} y2={height / 2} />
            </g>
          );
        })}
      </svg>
      {inputs.map(({ name, value, y }) => <span key={name} className="tt-node" style={{ left: input, top: y }} aria-label={`${name} is ${value}`}>{value}</span>)}
      {FOUR_NEURONS.map((_, i) => (
        <button
          key={i}
          type="button"
          className="tt-node tt-node--pick"
          style={{ left: neuron, top: yOf(i) }}
          aria-pressed={view !== "all" && view.includes(i)}
          aria-label={`Neuron ${i + 1}, watches ${WATCHES[i]}${off.includes(i) ? ", switched off" : ""}`}
          data-off={off.includes(i)}
          onClick={() => onPick(i)}
        >
          <Pattern i={i} />
        </button>
      ))}
      {FOUR_NEURONS.map((_, i) => (view === "all" || view.includes(i)) && (
        <span key={i} className="tt-wire-label" style={{ left: neuron + (out - neuron) * 0.48, top: yOf(i) + (height / 2 - yOf(i)) * 0.48 }}>
          {off.includes(i) ? "off" : `${adds(i, a, b) >= 0 ? "+" : ""}${tidy(adds(i, a, b))}`}
        </span>
      ))}
      <span className="tt-node tt-node--neuron" style={{ left: out, top: height / 2 }}>{view === "all" ? whole(total) : tidy(total)}</span>
      {start !== 0 && <span className="tt-start" style={{ right: 0, top: height / 2 + 44 }}>starts at {tidy(start)}</span>}
    </div>
  );
}

/** A whole network small enough to click through. */
export function ClickNetwork() {
  const [view, setView] = useState<View>("all");
  const [off, setOff] = useState<number[]>([]);
  const [sum, setSum] = useState<Sum>([7, 8]);

  const isSum = same(view, PAIRS.sum), isDifference = same(view, PAIRS.difference);
  const start = view === "all" ? FOUR_BASE : isSum ? FOUR_BASE + PAIR_SHIFT : isDifference ? -PAIR_SHIFT : 0;
  const valueAt = ([a, b]: Sum) => (view === "all" ? fourGuess(a, b, off) : view.reduce((total, i) => total + adds(i, a, b), start));
  const values = SUMS.map(valueAt);
  const low = Math.min(...values), high = Math.max(...values);
  const right = SUMS.filter((s) => isRight(fourGuess(...s, off), s)).length;

  const square = (s: Sum) => {
    const value = valueAt(s);
    if (view === "all") {
      const miss = value - s[0] * s[1];
      return { text: whole(value), description: `guess ${whole(value)}, ${describeMiss(miss)}`, miss };
    }
    return { text: whole(value), description: `adds ${whole(value)}`, glow: (value - low) / (high - low) };
  };

  const single = view !== "all" && view.length === 1 ? view[0] : null;
  const message = view === "all"
    ? off.length
      ? <>With {off.length === 1 ? "that neuron" : `those ${off.length} neurons`} off, <b>{right}</b> of 100 right.</>
      : <>All four together get <b>{right}</b> of 100 right. Click a neuron to see what it does, or a square to change the two numbers.</>
    : isSum ? <>Together, this pair makes <b>(a + b)² ÷ 4</b>.</>
    : isDifference ? <>Together, this pair makes <b>−(a − b)² ÷ 4</b>.</>
    : single !== null && single < 2 ? <>This one watches <b>a + b</b>. Squares with the same total get almost the same number.</>
    : <>This one watches <b>a − b</b>. It only drops when the {single === 2 ? "second" : "first"} number is much the bigger one.</>;

  const allOff = view !== "all" && view.every((i) => off.includes(i));
  const flip = () => {
    if (view === "all") return setOff([]);
    setOff(allOff ? off.filter((i) => !view.includes(i)) : [...new Set([...off, ...view])]);
    setView("all");
  };

  return (
    <div className="tt tt--network">
      <div className="tt-panel">
        <Diagram view={view} off={off} sum={sum} start={start} total={valueAt(sum)} onPick={(i) => setView(same(view, [i]) ? "all" : [i])} />
        <div className="tt-actions" role="group" aria-label="Which neurons to look at">
          <button type="button" className="tt-question" aria-pressed={view === "all"} onClick={() => setView("all")}>all four</button>
          <button type="button" className="tt-question" aria-pressed={isSum} onClick={() => setView(PAIRS.sum)}>a + b pair</button>
          <button type="button" className="tt-question" aria-pressed={isDifference} onClick={() => setView(PAIRS.difference)}>a − b pair</button>
        </div>
        <p className="tt-message tt-message--short" role="status">{message}</p>
        <div className="tt-actions tt-actions--slot">
          {(view !== "all" || off.length > 0) && (
            <button type="button" className="component-button" onClick={flip}>
              {view === "all" ? "Switch everything back on" : allOff ? "Switch back on" : view.length > 1 ? "Switch the pair off" : "Switch it off"}
            </button>
          )}
        </div>
      </div>
      <div className="tt-table">
        <TimesGrid label={view === "all" ? "What the network guesses" : "What the chosen neurons add to each square"} square={square} selected={sum} onSelect={setSum} followPointer={false} />
        {view === "all" ? <ColourKey /> : <div className="tt-legend"><span className="tt-key">stronger blue, bigger number</span></div>}
      </div>
    </div>
  );
}
