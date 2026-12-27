import type { ReactNode } from "react";

export { useWidth } from "@/components/graphics/use-width";

/** Half a slider's handle. Drawings use it as their side margin, so they line up with the handle. */
export const EDGE = 14;

interface SliderProps {
  name: string;
  value: number;
  min: number;
  max: number;
  step: number;
  /** What the current position means, for screen readers. */
  says: string;
  onChange: (value: number) => void;
  children: ReactNode;
  /** Places worth aiming for, named above the bar. */
  marks?: { at: number; name: string }[];
}

export function Slider({ name, value, min, max, step, says, onChange, children, marks }: SliderProps) {
  const place = (n: number) => `calc(${EDGE}px + (100% - ${EDGE * 2}px) * ${((n - min) / (max - min)).toFixed(4)})`;
  const zero = Math.max(min, 0);
  return (
    <label className="tt-slider">
      {marks && <span className="tt-slider__names" aria-hidden="true">{marks.map((mark) => <span key={mark.at} style={{ left: place(mark.at) }}>{mark.name}</span>)}</span>}
      <span className="tt-slider__bar">
        <span className="tt-slider__fill" style={{ left: zero === min ? 0 : place(Math.min(zero, value)), right: `calc(100% - ${place(Math.max(zero, value))})` }} />
        {marks?.map((mark) => <span key={mark.at} className="tt-slider__mark" style={{ left: place(mark.at) }} />)}
        <span className="tt-slider__thumb" style={{ left: place(value) }} />
        <input type="range" min={min} max={max} step={step} value={value} aria-label={name} aria-valuetext={`${Math.round(value * 10) / 10}. ${says}`} onChange={(event) => onChange(Number(event.target.value))} />
      </span>
      <span className="tt-slider__text" aria-hidden="true">{children}</span>
    </label>
  );
}

/** One count, with a bar showing how far along it is. */
export function Tally({ label, count, of, unit = "" }: { label: string; count: number; of: number; unit?: string }) {
  return (
    <div className="tt-tally">
      <span>{label}</span>
      <span><b>{count.toLocaleString("en")}</b> of {of.toLocaleString("en")}{unit}</span>
      <span className="tt-bar" aria-hidden="true"><span style={{ transform: `scaleX(${count / of})` }} /></span>
    </div>
  );
}
