import { useId, useState } from "react";
import { EDGE, Slider } from "./parts";
import { FOUR_NEURONS, PAIRS, SQUARE_FITS, fires, fourGuess, shrink } from "./recorded";

type Point = [x: number, y: number];
interface FigureProps { width: number }

const one = (n: number) => n.toFixed(1).replace(/\.0$/, "").replace("-", "−");
const path = (points: Point[]) => points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
const range = (from: number, to: number, steps: number) => Array.from({ length: steps + 1 }, (_, i) => from + ((to - from) * i) / steps);

/** Turns values into places on a drawing. */
function plot(width: number, top: number, bottom: number, [x0, x1]: Point, [y0, y1]: Point, side = EDGE) {
  return {
    x: (v: number) => side + ((v - x0) / (x1 - x0)) * (width - side * 2),
    y: (v: number) => bottom - ((v - y0) / (y1 - y0)) * (bottom - top),
  };
}

const Ticks = ({ at, x, y }: { at: number[]; x: (v: number) => number; y: number }) => (
  <>{at.map((n) => <text key={n} className="tt-t tt-t--tick" x={x(n)} y={y} textAnchor="middle">{n}</text>)}</>
);

/** One row of the table: the real answers tilt with the row, the machine's guesses can't. */
function RowLines({ width }: FigureProps) {
  const [a, setA] = useState(2);
  const { x, y } = plot(width, 24, 206, [1, 10], [-25, 105], 24);
  const columns = range(1, 10, 9);
  const guess = (b: number) => 5.5 * a + 5.5 * b - 30.25;
  const real = (b: number) => a * b;
  const realIsHigher = real(10) >= guess(10);
  return (
    <>
      <p className="tt-rule">Row {a}: the answers go up in {a}s, the <b className="tt-word--guess">guesses</b> in 5.5s</p>
      <svg className="tt-svg" viewBox={`0 0 ${width} 234`} width={width} height={234} role="img" aria-label={`Row ${a} of the table. Real answers run from ${a} to ${a * 10}. The machine's guesses run from ${one(guess(1))} to ${one(guess(10))}.`}>
        {columns.map((b) => <line key={b} className="tt-gap tt-gap--thin" x1={x(b)} x2={x(b)} y1={y(real(b))} y2={y(guess(b))} />)}
        <path className="tt-line tt-line--answer" d={path(columns.map((b) => [x(b), y(real(b))]))} />
        <path className="tt-line tt-line--guess" d={path(columns.map((b) => [x(b), y(guess(b))]))} />
        {columns.map((b) => <circle key={b} className="tt-answer-dot" cx={x(b)} cy={y(real(b))} r={4} />)}
        <text className="tt-t tt-t--answer" x={width} y={y(real(10)) + (realIsHigher ? -12 : 22)} textAnchor="end">answers</text>
        <text className="tt-t tt-t--guess" x={width} y={y(guess(10)) + (realIsHigher ? 22 : -12)} textAnchor="end">guesses</text>
        <Ticks at={columns} x={x} y={230} />
      </svg>
      <Slider name="Row" value={a} min={1} max={10} step={1} says={`Answers go up in ${a}s`} onChange={setA}>row {a}</Slider>
    </>
  );
}

/** A straight machine, and the same machine with a bend. */
function OneNeuron({ width }: FigureProps) {
  const [w, setW] = useState(1);
  const [c, setC] = useState(0);
  const clip = useId();
  const { x, y } = plot(width, 10, 210, [-3, 3], [-2, 2]);
  const inputs = range(-3, 3, 120);
  const sign = c < 0 ? "−" : "+";
  return (
    <>
      <p className="tt-rule"><b className="tt-word--guess">bend</b>( {one(w)} × input {sign} {one(Math.abs(c))} )</p>
      <svg className="tt-svg" viewBox={`0 0 ${width} 220`} width={width} height={220} role="img" aria-label="A straight line, and the same line bent so that it goes flat at 1 and at minus 1">
        <clipPath id={clip}><rect x={0} y={0} width={width} height={220} /></clipPath>
        {[1, -1].map((limit) => <line key={limit} className="tt-axis tt-axis--limit" x1={EDGE} x2={width - EDGE} y1={y(limit)} y2={y(limit)} />)}
        <g clipPath={`url(#${clip})`}>
          <path className="tt-line tt-line--faint" d={path(inputs.map((v) => [x(v), y(w * v + c)]))} />
          <path className="tt-line tt-line--guess" d={path(inputs.map((v) => [x(v), y(Math.tanh(w * v + c))]))} />
        </g>
        <text className="tt-t tt-t--tick" x={EDGE} y={y(1) - 7}>never above 1</text>
        <text className="tt-t tt-t--tick" x={width - EDGE} y={y(-1) + 18} textAnchor="end">never below −1</text>
      </svg>
      <Slider name="w, how steep it is" value={w} min={-3} max={3} step={0.1} says="How steep the neuron is" onChange={setW}>w = {one(w)}, how steep</Slider>
      <Slider name="c, where the bend sits" value={c} min={-3} max={3} step={0.1} says="Where the bend sits" onChange={setC}>c = {one(c)}, where it sits</Slider>
    </>
  );
}

/** Neurons added together to follow 1, 4, 9 … 100. */
function Bends({ width }: FigureProps) {
  const [count, setCount] = useState(0);
  const { x, y } = plot(width, 16, 262, [1, 10], [-12, 102], 24);
  const fit = count ? SQUARE_FITS[count - 1] : null;
  const guess = (n: number) => fit
    ? (fit.neurons.reduce((sum, [w, c, counts]) => sum + counts * Math.tanh(w * shrink(n) + c), fit.base) + 1) * 50
    : 11 * n - 22;
  const numbers = range(1, 10, 9);
  const averageMiss = numbers.reduce((sum, n) => sum + Math.abs(guess(n) - n * n), 0) / 10;
  return (
    <>
      <div className="tt-actions tt-actions--centre" role="group" aria-label="How many neurons">
        {["no neurons", "1", "2", "3"].map((name, n) => (
          <button key={name} type="button" className="tt-question" aria-pressed={count === n} aria-label={n ? `${n} neuron${n > 1 ? "s" : ""}` : name} onClick={() => setCount(n)}>{name}</button>
        ))}
      </div>
      <p className="tt-rule" role="status">{count ? `${count} neuron${count > 1 ? "s" : ""}` : "A straight line"}, off by <b className="tt-word--miss">{averageMiss < 1 ? averageMiss.toFixed(2) : averageMiss.toFixed(1)}</b> on average</p>
      <svg className="tt-svg" viewBox={`0 0 ${width} 290`} width={width} height={290} role="img" aria-label="The square numbers from 1 to 100, and the line that tries to follow them">
        {numbers.map((n) => <line key={n} className="tt-gap tt-gap--thin" x1={x(n)} x2={x(n)} y1={y(n * n)} y2={y(guess(n))} />)}
        <path className="tt-line tt-line--guess" d={path(range(1, 10, 90).map((n) => [x(n), y(guess(n))]))} />
        {numbers.map((n) => <circle key={n} className="tt-answer-dot" cx={x(n)} cy={y(n * n)} r={4} />)}
        <Ticks at={numbers} x={x} y={286} />
      </svg>
    </>
  );
}

/** The four-neuron network followed far outside the table, with its neurons underneath. */
function Outside({ width }: FigureProps) {
  const [n, setN] = useState(10);
  const clip = useId();
  const tall = 250;
  const { x, y } = plot(width, 14, tall, [1, 40], [0, 420]);
  const small = plot(width, 306, 390, [1, 40], [-1, 1]);
  const numbers = range(1, 40, 39);
  const guess = fourGuess(n, n);
  return (
    <>
      <p className="tt-rule">{n} × {n}: it says <b className="tt-word--guess">{Math.round(guess)}</b>, the answer is <b>{(n * n).toLocaleString("en")}</b></p>
      <svg className="tt-svg" viewBox={`0 0 ${width} 416`} width={width} height={416} role="img" aria-label={`At ${n} times ${n} the network says ${Math.round(guess)} and the answer is ${n * n}.`}>
        <clipPath id={clip}><rect x={0} y={0} width={width} height={tall} /></clipPath>
        <rect className="tt-inside" x={x(1)} width={x(10) - x(1)} y={0} height={398} rx={6} />
        <text className="tt-t tt-t--tick" x={(x(1) + x(10)) / 2} y={20} textAnchor="middle">the table</text>
        <g clipPath={`url(#${clip})`}>
          <line className="tt-gap tt-gap--thin" x1={x(n)} x2={x(n)} y1={y(n * n)} y2={y(guess)} />
          <path className="tt-line tt-line--answer" d={path(range(1, 40, 160).map((v) => [x(v), y(v * v)]))} />
          <path className="tt-line tt-line--guess" d={path(numbers.map((v) => [x(v), y(fourGuess(v, v))]))} />
          <circle className="tt-answer-dot" cx={x(n)} cy={y(n * n)} r={5} />
          <circle className="tt-guess-dot" cx={x(n)} cy={y(guess)} r={8} />
        </g>
        <text className="tt-t tt-t--answer" x={x(20.5) + 12} y={26}>answers</text>
        <text className="tt-t tt-t--guess" x={width - EDGE} y={y(fourGuess(40, 40)) + 24} textAnchor="end">guesses</text>
        <text className="tt-t tt-t--tick" x={width - EDGE} y={292} textAnchor="end">its four neurons</text>
        {FOUR_NEURONS.map((_, i) => (
          <path key={i} className={`tt-line tt-line--neuron${PAIRS.sum.includes(i) ? "" : " tt-line--difference"}`} d={path(range(1, 40, 156).map((v) => [small.x(v), small.y(fires(i, v, v))]))} />
        ))}
        <line className="tt-marker" x1={x(n)} x2={x(n)} y1={300} y2={396} />
        <Ticks at={[1, 10, 20, 30, 40]} x={x} y={414} />
      </svg>
      <Slider name="n times n" value={n} min={1} max={40} step={1} says={`It says ${Math.round(guess)}, the answer is ${n * n}`} onChange={setN}>{n} × {n}</Slider>
    </>
  );
}

export const CURVE_FIGURES = { "row-lines": RowLines, "one-neuron": OneNeuron, bends: Bends, outside: Outside };
