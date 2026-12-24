import { useRef, useState, type PointerEvent } from "react";
import { Slider } from "./parts";
import { fourGuess, squaringGuess } from "./recorded";

const CELLS = 14;
const TILT = (28 * Math.PI) / 180;
const HEIGHT = 0.62;
const steps = Array.from({ length: CELLS }, (_, i) => i);
const wrap = (degrees: number) => ((((degrees + 180) % 360) + 360) % 360) - 180;

/** The table with every square raised to its answer, and a network's version of it. */
export function Surface({ width }: { width: number }) {
  const [far, setFar] = useState(10);
  const [turn, setTurn] = useState(-68);
  const [squares, setSquares] = useState(false);
  const grabbed = useRef<{ x: number; turn: number } | null>(null);

  const scale = Math.min(330, (width - 24) / 1.42);
  const height = Math.round(scale * 1.36);
  const yaw = (turn * Math.PI) / 180;
  const real = (a: number, b: number) => a * b;
  const network = squares ? squaringGuess : fourGuess;

  const project = (a: number, b: number, answer: number) => {
    const u = (a - 1) / (far - 1) - 0.5, v = (b - 1) / (far - 1) - 0.5;
    const up = (answer / (far * far)) * HEIGHT;
    const across = u * Math.cos(yaw) - v * Math.sin(yaw);
    const near = u * Math.sin(yaw) + v * Math.cos(yaw);
    return {
      x: width / 2 + across * scale,
      y: height * 0.68 + (near * Math.sin(TILT) - up * Math.cos(TILT)) * scale,
      depth: near * Math.cos(TILT) + up * Math.sin(TILT),
    };
  };
  const at = (i: number) => 1 + ((far - 1) * i) / CELLS;
  const sheet = (name: string, answer: (a: number, b: number) => number, bias: number) =>
    steps.flatMap((i) => steps.map((j) => {
      const corners = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([p, q]) => project(at(p), at(q), answer(at(p), at(q))));
      return {
        key: `${name}${i}-${j}`,
        name,
        depth: corners.reduce((sum, corner) => sum + corner.depth, 0) / 4 + bias,
        points: corners.map(({ x, y }) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" "),
      };
    }));
  // Furthest first, so nearer squares cover the ones behind them.
  const tiles = [...sheet("real", real, 0), ...sheet("network", network, 0.004)].sort((p, q) => p.depth - q.depth);

  const line = (points: [number, number][]) => points.map(([a, b]) => { const { x, y } = project(a, b, a * b); return `${x.toFixed(1)},${y.toFixed(1)}`; }).join(" ");
  const walk = (to: (t: number) => [number, number]) => line(Array.from({ length: 41 }, (_, i) => to(i / 40)));
  const corner = project(far, far, far * far), start = project(1, 1, 1);

  const grab = (event: PointerEvent<SVGSVGElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    grabbed.current = { x: event.clientX, turn };
  };
  const drag = (event: PointerEvent<SVGSVGElement>) => {
    if (grabbed.current) setTurn(Math.round(wrap(grabbed.current.turn - (event.clientX - grabbed.current.x) * 0.5)));
  };
  const letGo = () => { grabbed.current = null; };

  const says = Math.round(network(far, far));
  return (
    <>
      <div className="tt-actions tt-actions--centre" role="group" aria-label="What the neurons are made of">
        <button type="button" className="tt-question" aria-pressed={!squares} onClick={() => setSquares(false)}>neurons that bend</button>
        <button type="button" className="tt-question" aria-pressed={squares} onClick={() => setSquares(true)}>neurons that square</button>
      </div>
      <p className="tt-rule">{far} × {far} = <b>{(far * far).toLocaleString("en")}</b>, <b className="tt-word--guess">network</b> says <b className="tt-word--guess">{says.toLocaleString("en")}</b></p>
      <svg className="tt-svg tt-surface" viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={`Two sheets over the multiplication table out to ${far} times ${far}. At the far corner the real one is ${far * far} high and the network's is ${says}.`} onPointerDown={grab} onPointerMove={drag} onPointerUp={letGo} onPointerCancel={letGo}>
        {tiles.map((tile) => <polygon key={tile.key} className={`tt-tile tt-tile--${tile.name}`} points={tile.points} />)}
        <polyline className="tt-line tt-line--answer" points={walk((t) => [1 + (far - 1) * t, 1 + (far - 1) * t])} />
        <polyline className="tt-line tt-line--answer" points={walk((t) => [1 + (far - 1) * t, far - (far - 1) * t])} />
        {far > 10 && <polygon className="tt-patch" points={line([[1, 1], [10, 1], [10, 10], [1, 10]])} />}
        <text className="tt-t tt-t--answer" x={corner.x} y={corner.y - 14} textAnchor="middle">{far} × {far}</text>
        <text className="tt-t tt-t--answer" x={start.x} y={start.y + 24} textAnchor="middle">1 × 1</text>
      </svg>
      <div className="tt-legend tt-legend--tight">
        <span className="tt-key"><i className="tt-swatch tt-swatch--real" />the real answers</span>
        <span className="tt-key"><i className="tt-swatch tt-swatch--network" />the network</span>
        <span className="tt-key"><i className="tt-swatch tt-swatch--patch" />the table it studied</span>
      </div>
      <Slider name="How far out" value={far} min={10} max={40} step={1} says={`${far} times ${far} is ${far * far}, the network says ${says}`} onChange={setFar}>out to {far} × {far}</Slider>
      <Slider name="Turn it" value={turn} min={-180} max={180} step={1} says="degrees" onChange={setTurn}>turn it</Slider>
    </>
  );
}
