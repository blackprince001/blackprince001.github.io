import type { CSSProperties, ReactNode } from "react";
import { useWidth } from "../use-width";
import "./network.css";

export interface NetworkNode {
  /** Read out by screen readers, like "Neuron 2". */
  name: string;
  /** What's inside the circle: a number, a word, a Heatmap, an image. */
  face: ReactNode;
  /** A few words underneath. */
  note?: string;
}

export interface NetworkColumn {
  nodes: NetworkNode[];
  /** Width of each circle in pixels. */
  size?: number;
  /** Whether the reader can click these. */
  pickable?: boolean;
  /** Draws the circles in the answer's colour. */
  answer?: boolean;
}

export interface Place {
  column: number;
  node: number;
}

interface Props {
  label: string;
  /** From the inputs on the left to the answer on the right. */
  columns: NetworkColumn[];
  /** weights[gap][to][from], the same order as `net.layers`. Leave a gap out to draw no wires there. */
  weights: (number[][] | undefined)[];
  /** A weight this big, or bigger, gets the thickest wire. */
  strongest?: number;
  /** Everything not wired to this one fades back. */
  picked?: Place | null;
  onPick?: (place: Place) => void;
  /** How far a signal has got: 0 is the first column, 1.5 is halfway from the second to the third. */
  signal?: number | null;
  /** What a signal brings along each wire, usually the weight times the value it left with. Its sign colours the dot. */
  carries?: (gap: number, to: number, from: number) => number;
  /** Text to sit on a wire. */
  wireLabel?: (gap: number, to: number, from: number) => string | undefined;
}

const NODE = 60;
const GAP = 8;
const THINNEST = 1.5;
const THICKEST = 9;

/** Any network, drawn as circles and wires. A blue wire's number is above zero, a grey one's is below, and a thicker wire's is bigger. */
export function NetworkDiagram({ label, columns, weights, strongest = 1, picked = null, onPick, signal = null, carries, wireLabel }: Props) {
  const [ref, width] = useWidth();
  const sizes = columns.map(({ size = NODE }) => size);
  const height = Math.max(...columns.map(({ nodes }, c) => nodes.length * (sizes[c] + GAP)));
  // Wires get thinner once a column is too full for circles of the usual size.
  const room = Math.min(1, height / Math.max(...columns.map(({ nodes }) => nodes.length)) / NODE);

  const left = sizes[0] / 2, right = width - sizes[sizes.length - 1] / 2;
  const xOf = (c: number) => left + ((right - left) * c) / (columns.length - 1);
  const yOf = (c: number, n: number) => {
    const count = columns[c].nodes.length;
    // Short columns stay bunched around the middle, where their wires are easier to follow.
    const pitch = Math.min(height / count, sizes[c] * 1.8);
    return height / 2 + (n - (count - 1) / 2) * pitch;
  };

  const touches = (gap: number, to: number, from: number) =>
    !picked || (picked.column === gap + 1 && picked.node === to) || (picked.column === gap && picked.node === from);
  const wires = weights.flatMap((rows, gap) => (rows ?? []).flatMap((row, to) => row.map((weight, from) => ({
    key: `${gap}-${to}-${from}`,
    gap, to, from, weight,
    strength: Math.min(1, Math.abs(weight) / strongest),
    x1: xOf(gap), y1: yOf(gap, from), x2: xOf(gap + 1), y2: yOf(gap + 1, to),
  }))));
  const along = signal === null ? 0 : signal % 1;

  return (
    <div className="network" role="group" aria-label={label} ref={ref} style={{ height }}>
      <svg width={width} height={height} aria-hidden="true">
        {wires.map(({ key, gap, to, from, weight, strength, ...ends }) => (
          <line
            key={key}
            className="network-wire"
            data-minus={weight < 0}
            data-faded={!touches(gap, to, from)}
            strokeWidth={(room * (THINNEST + strength * (THICKEST - THINNEST))).toFixed(2)}
            {...ends}
          />
        ))}
        {along > 0 && wires.filter(({ gap }) => gap === Math.floor(signal!)).map(({ key, gap, to, from, weight, strength, x1, y1, x2, y2 }) => (
          <circle key={key} className="network-signal" data-minus={(carries?.(gap, to, from) ?? weight) < 0} r={room * (5 + strength * 4)} cx={x1 + (x2 - x1) * along} cy={y1 + (y2 - y1) * along} />
        ))}
      </svg>
      {wireLabel && wires.map(({ key, gap, to, from, x1, y1, x2, y2 }) => {
        const text = touches(gap, to, from) && wireLabel(gap, to, from);
        // Nearer the side with more circles, where the wires have spread out.
        const at = columns[gap].nodes.length > columns[gap + 1].nodes.length ? 0.45 : 0.55;
        return text && <span key={key} className="network-label" style={{ left: x1 + (x2 - x1) * at, top: y1 + (y2 - y1) * at }}>{text}</span>;
      })}
      {columns.flatMap(({ nodes }, column) => nodes.map(({ note }, node) => note && (
        <span key={`${column}-${node}`} className="network-note" style={{ left: xOf(column), top: yOf(column, node) + sizes[column] / 2 + 6 }}>{note}</span>
      )))}
      {columns.flatMap(({ nodes, pickable, answer }, column) => nodes.map(({ name, face }, node) => {
        const isPicked = picked?.column === column && picked.node === node;
        const shared = {
          className: "network-node",
          style: { left: xOf(column), top: yOf(column, node), "--size": `${sizes[column]}px` } as CSSProperties,
          "data-answer": answer,
          "data-waiting": signal !== null && column > signal,
        };
        return pickable
          ? <button key={`${column}-${node}`} type="button" {...shared} aria-label={name} aria-pressed={isPicked} onClick={() => onPick?.({ column, node })}>{face}</button>
          : <span key={`${column}-${node}`} {...shared}><span className="network-name">{name}: </span>{face}</span>;
      }))}
    </div>
  );
}
