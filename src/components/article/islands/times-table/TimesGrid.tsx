import { useRef, type CSSProperties, type KeyboardEvent } from "react";
import type { Sum } from "./network";

const upTo = (last: number) => Array.from({ length: last }, (_, i) => i + 1);
export const NUMBERS = upTo(10);
export const SUMS: Sum[] = NUMBERS.flatMap((a) => NUMBERS.map((b) => [a, b] as const));
/** A miss this big, or bigger, gets the strongest colour. */
const FULL_COLOUR = 25;
/** Even a miss of 1 is clearly tinted, so plain grey always means right. */
const FAINTEST = 0.3;

/** How strongly to colour a miss, from 0 (right) to 1. */
export const strengthOf = (miss: number) =>
  Math.round(miss) === 0 ? 0 : FAINTEST + (1 - FAINTEST) * Math.min(1, Math.abs(miss) / FULL_COLOUR);

export const whole = (n: number) => String(Math.round(n)).replace("-", "−").replace(/^−0$/, "0");
export const isRight = (guess: number, [a, b]: Sum) => Math.round(guess) === a * b;

export function describeMiss(miss: number) {
  if (Math.round(miss) === 0) return "right";
  return `${whole(Math.abs(miss))} too ${miss > 0 ? "high" : "low"}`;
}

export interface Square {
  text: string;
  /** Read out after "7 times 8:". */
  description: string;
  miss?: number;
  /** Instead of a miss: how blue the square is, from 0 to 1. */
  glow?: number;
  hidden?: boolean;
}

interface Props {
  label: string;
  square: (sum: Sum) => Square;
  selected: Sum | null;
  onSelect: (sum: Sum) => void;
  /** Leave out where moving the mouse across the table shouldn't change anything. */
  followPointer?: boolean;
  /** Go past 10, with a line around the part it was taught. */
  last?: number;
}

export function TimesGrid({ label, square, selected, onSelect, followPointer = true, last = 10 }: Props) {
  const numbers = upTo(last);
  const [a, b] = selected ?? [0, 0];
  const [tabA, tabB] = selected ?? [1, 1];
  const grid = useRef<HTMLDivElement>(null);

  const move = (event: KeyboardEvent) => {
    const by = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[event.key];
    if (!by) return;
    event.preventDefault();
    const clamp = (n: number) => Math.min(last, Math.max(1, n));
    const next = [clamp(tabA + by[0]), clamp(tabB + by[1])] as const;
    onSelect(next);
    grid.current?.querySelector<HTMLElement>(`[data-cell="${next.join("-")}"]`)?.focus();
  };

  return (
    <div className="tt-grid" role="grid" aria-label={label} ref={grid} onKeyDown={move} style={{ "--columns": last + 1 } as CSSProperties}>
      <div className="tt-row" role="row">
        <span className="tt-head" role="columnheader" aria-label="a times b">×</span>
        {numbers.map((n) => <span key={n} className="tt-head" role="columnheader" data-on={n === b}>{n}</span>)}
      </div>
      {numbers.map((row) => (
        <div key={row} className="tt-row" role="row">
          <span className="tt-head" role="rowheader" data-on={row === a}>{row}</span>
          {numbers.map((col) => {
            const { text, description, miss = 0, glow, hidden = false } = square([row, col]);
            const active = row === a && col === b;
            const select = () => onSelect([row, col]);
            return (
              <span
                key={col}
                className="tt-cell"
                role="gridcell"
                tabIndex={row === tabA && col === tabB ? 0 : -1}
                data-cell={`${row}-${col}`}
                data-on={active}
                data-hidden={hidden}
                aria-selected={active}
                aria-label={`${row} times ${col}: ${description}`}
                data-glow={glow !== undefined}
                style={{ "--strength": (glow ?? strengthOf(miss)).toFixed(3) } as CSSProperties}
                onPointerEnter={followPointer ? select : undefined}
                onClick={select}
                onFocus={select}
              >
                {text}
              </span>
            );
          })}
        </div>
      ))}
      {last > 10 && <span className="tt-taught" aria-hidden="true" />}
    </div>
  );
}

export function ColourKey({ colours = true, hidden = false, taught = false }: { colours?: boolean; hidden?: boolean; taught?: boolean }) {
  return (
    <div className="tt-legend">
      {colours && [["way off", 25], ["close", 2], ["right", 0]].map(([name, miss]) => (
        <span key={name} className="tt-key">
          <span className="tt-swatch" style={{ "--strength": strengthOf(Number(miss)) } as CSSProperties} aria-hidden="true" />{name}
        </span>
      ))}
      {hidden && <span className="tt-key"><span className="tt-swatch" data-hidden="true" aria-hidden="true" />hidden from it</span>}
      {taught && <span className="tt-key"><span className="tt-swatch" data-taught="true" aria-hidden="true" />taught</span>}
    </div>
  );
}
