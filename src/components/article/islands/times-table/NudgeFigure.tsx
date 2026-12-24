import { useEffect, useRef, useState } from "react";
import "./times-table.css";

import { CURVE_FIGURES } from "./CurveFigures";
import { ClickNetwork, Machine, Wiring } from "./MachineFigures";
import { Surface } from "./SurfaceFigure";
import { EDGE, Slider, useWidth } from "./parts";

const STEP_SIZES = [{ name: "small", size: 0.003 }, { name: "bigger", size: 0.018 }, { name: "too big", size: 0.021 }];

/** The machine in these figures: it sees `A` and has one number of its own, w. */
const A = 7;
const MAX_W = 16;
const START_W = 2;

const guessFor = (w: number) => w * A;
const score = (w: number, answer: number) => (guessFor(w) - answer) ** 2;
/** How steep the score is at w. */
const slope = (w: number, answer: number) => 2 * (guessFor(w) - answer) * A;

/** Up to one decimal, and none when it isn't needed. */
const tidy = (n: number) => {
  const text = n.toFixed(1).replace(/\.0$/, "");
  return text === "-0" ? "0" : text;
};
const describe = (miss: number) => (tidy(miss) === "0" ? "spot on" : `${tidy(Math.abs(miss))} too ${miss > 0 ? "high" : "low"}`);

const xFor = (w: number, width: number) => EDGE + (w / MAX_W) * (width - EDGE * 2);
const anchorFor = (x: number, width: number) => (x < 40 ? "start" : x > width - 40 ? "end" : "middle");
const labelX = (x: number, width: number) => (x < 40 ? 0 : x > width - 40 ? width : x);

/** A guess and an answer on one line, with the miss between them. */
function GapLine({ w, b, width }: { w: number; b: number; width: number }) {
  const answer = A * b;
  const guess = guessFor(w);
  const miss = guess - answer;
  const from = xFor(w, width), to = xFor(b, width);
  const wide = Math.abs(from - to) > 150;
  return (
    <svg className="tt-svg" viewBox={`0 0 ${width} 84`} width={width} height={84} role="img" aria-label={`${A} times ${b}: guess ${tidy(guess)}, answer ${answer}, ${describe(miss)}`}>
      <line className="tt-axis" x1={EDGE} x2={width - EDGE} y1={42} y2={42} />
      <line className="tt-gap" x1={from} x2={to} y1={42} y2={42} />
      <line className="tt-answer-mark" x1={to} x2={to} y1={28} y2={56} />
      <circle className="tt-guess-dot" cx={from} cy={42} r={9} />
      <text className="tt-t tt-t--guess" x={labelX(from, width)} y={20} textAnchor={anchorFor(from, width)}>guess {tidy(guess)}</text>
      <text className="tt-t tt-t--answer" x={labelX(to, width)} y={76} textAnchor={anchorFor(to, width)}>answer {answer}</text>
      {wide && <text className="tt-t tt-t--miss" x={(from + to) / 2} y={66} textAnchor="middle">{describe(miss)}</text>}
    </svg>
  );
}

const WSlider = ({ w, onChange, says }: { w: number; onChange: (w: number) => void; says: string }) => (
  <Slider name="w" value={w} min={0} max={MAX_W} step={0.1} says={says} onChange={onChange}>w = {w.toFixed(1)}</Slider>
);

function OneNumber({ width }: { width: number }) {
  const [w, setW] = useState(START_W);
  return (
    <>
      <Machine width={width} w={w} />
      <GapLine w={w} b={8} width={width} />
      <WSlider w={w} onChange={setW} says={`Guess ${tidy(guessFor(w))}, ${describe(guessFor(w) - 56)}`} />
    </>
  );
}

function Valley({ width, chooseSize = false }: { width: number; chooseSize?: boolean }) {
  const answer = 56;
  const [w, setW] = useState(START_W);
  const [trail, setTrail] = useState<number[]>([]);
  const [size, setSize] = useState(chooseSize ? STEP_SIZES[1].size : STEP_SIZES[0].size);
  const [escaped, setEscaped] = useState(false);
  const goal = useRef(START_W);
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const height = 260, floor = height - 16, top = 24;
  const yFor = (at: number) => floor - (score(at, answer) / score(0, answer)) * (floor - top);
  const curve = Array.from({ length: 81 }, (_, i) => (i / 80) * MAX_W)
    .map((at, i) => `${i ? "L" : "M"}${xFor(at, width).toFixed(1)} ${yFor(at).toFixed(1)}`).join("");

  const moveTo = (next: number) => {
    cancelAnimationFrame(frame.current);
    goal.current = next;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setW(next);
    const from = w, began = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - began) / 260));
      setW(from + (next - from) * (1 - (1 - t) ** 3));
      if (t < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  };
  const step = () => {
    const from = goal.current;
    setTrail((places) => [...places, from]);
    const next = from - size * slope(from, answer);
    setEscaped(next < 0 || next > MAX_W);
    moveTo(Math.min(MAX_W, Math.max(0, next)));
  };
  const restart = () => {
    setTrail([]);
    setEscaped(false);
    moveTo(START_W);
  };
  const drag = (next: number) => {
    setEscaped(false);
    cancelAnimationFrame(frame.current);
    goal.current = next;
    setTrail([]);
    setW(next);
  };

  const x = xFor(w, width), y = yFor(w);
  const miss = guessFor(w) - answer;
  // The ground under the ball, drawn as a short straight piece.
  const rise = (yFor(w + 0.01) - yFor(w - 0.01)) / (xFor(w + 0.01, width) - xFor(w - 0.01, width));
  const reach = 46 / Math.hypot(1, rise);
  const settled = tidy(miss) === "0";
  // Square the miss as it's shown, so the sum on screen adds up.
  const shownMiss = Math.round(Math.abs(miss) * 10) / 10;
  const shownScore = shownMiss ** 2;

  return (
    <>
      {chooseSize && (
        <div className="tt-actions tt-actions--centre" role="group" aria-label="Step size">
          {STEP_SIZES.map((option) => (
            <button key={option.name} type="button" className="tt-question" aria-pressed={size === option.size} onClick={() => { setSize(option.size); restart(); }}>{option.name}</button>
          ))}
        </div>
      )}
      <p className="tt-rule" role={chooseSize ? "status" : undefined}>
        {escaped ? "It jumped right out of the valley." : <><b className="tt-word--guess">{tidy(guessFor(w))}</b> is <b className="tt-word--miss">{describe(miss)}</b>
        {!settled && <>, so the score is {tidy(shownMiss)} × {tidy(shownMiss)} = <b>{shownScore < 100 ? tidy(shownScore) : Math.round(shownScore).toLocaleString("en")}</b></>}</>}
      </p>
      <svg className="tt-svg" viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={`The score for every w makes a valley with its lowest point at 8. The machine is at ${tidy(w)}, with a score of ${Math.round(miss * miss)}.`}>
        <path className="tt-curve" d={curve} />
        <line className="tt-stem" x1={x} x2={x} y1={y} y2={floor} />
        {trail.map((at, i) => <circle key={i} className="tt-trail" cx={xFor(at, width)} cy={yFor(at)} r={4} />)}
        <line className="tt-ground" x1={x - reach} x2={x + reach} y1={y - reach * rise} y2={y + reach * rise} />
        <circle className="tt-guess-dot" cx={x} cy={y} r={10} />
      </svg>
      <WSlider w={w} onChange={drag} says={`Score ${Math.round(miss * miss)}`} />
      <div className="tt-actions tt-actions--centre">
        <button type="button" className="component-button" aria-disabled={escaped} onClick={() => { if (!escaped) step(); }}>Take a step</button>
        <button type="button" className="component-button component-button--quiet" onClick={restart}>Start again</button>
      </div>
    </>
  );
}

const FIGURES = {
  "one-number": OneNumber,
  valley: Valley,
  "step-size": ({ width }: { width: number }) => <Valley width={width} chooseSize />,
  wiring: Wiring,
  network: ClickNetwork,
  surface: Surface,
  ...CURVE_FIGURES,
};
export type NudgeFigureName = keyof typeof FIGURES;

export function NudgeFigure({ figure }: { figure: NudgeFigureName }) {
  const [ref, width] = useWidth();
  const Figure = FIGURES[figure];
  return <div className={figure === "network" ? "tt-full" : "tt-small"} ref={ref}><Figure width={width} /></div>;
}
