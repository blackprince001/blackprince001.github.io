import type { ReactNode } from "react";
import { Minus, Pause, Play, Plus, RotateCcw } from "lucide-react";

// The controls every figure on the site is worked with. Their styles are in global.css, under
// "Figure controls", so a figure without React can use the same class names.

interface PlayProps {
  /** What pressing it does now. "replay" is for a run that has finished. */
  shows: "play" | "pause" | "replay";
  /** Always read out, and also shown on hover. */
  label: string;
  /** Writes the label beside the button, for the first time a reader meets it. */
  showLabel?: boolean;
  busy?: boolean;
  onClick: () => void;
}

/** The one main action in a figure that runs. */
export function PlayButton({ shows, label, showLabel = false, busy = false, onClick }: PlayProps) {
  const Icon = { play: Play, pause: Pause, replay: RotateCcw }[shows];
  return (
    <button type="button" className="control-play" aria-label={label} title={showLabel ? undefined : label} aria-disabled={busy} data-shows={shows} onClick={() => { if (!busy) onClick(); }}>
      <span className="control-play__face"><Icon aria-hidden="true" /></span>
      {showLabel && <span>{label}</span>}
    </button>
  );
}

/** A smaller round button for what sits beside play, like one step or start again. */
export function IconButton({ label, onClick, off = false, children }: { label: string; onClick: () => void; off?: boolean; children: ReactNode }) {
  return <button type="button" className="control-icon" aria-label={label} aria-disabled={off} title={label} onClick={() => { if (!off) onClick(); }}>{children}</button>;
}

interface TrayProps<T> {
  /** What's being chosen, for screen readers. */
  label: string;
  options: { value: T; name: ReactNode; says?: string }[];
  /** Null when nothing has been chosen yet. */
  value: T | null;
  onChange: (value: T) => void;
}

/** Pick one of a few, all in view. */
export function Tray<T extends string | number | boolean>({ label, options, value, onChange }: TrayProps<T>) {
  return (
    <div className="control-tray" role="group" aria-label={label}>
      {options.map((option) => (
        <button key={String(option.value)} type="button" aria-pressed={option.value === value} aria-label={option.says} onClick={() => onChange(option.value)}>{option.name}</button>
      ))}
    </div>
  );
}

interface StepperProps<T> {
  label: string;
  /** In order, from least to most. */
  options: { value: T; name: string }[];
  value: T;
  onChange: (value: T) => void;
  /** Turn off where its place on the page already says what it's for. It's still read out. */
  showLabel?: boolean;
}

/** Go up or down through a short list, one at a time. */
export function Stepper<T extends string | number>({ label, options, value, onChange, showLabel = true }: StepperProps<T>) {
  const at = options.findIndex((option) => option.value === value);
  const move = (by: number) => { const next = options[at + by]; if (next) onChange(next.value); };
  return (
    <div className="control-stepper" role="group" aria-label={label}>
      {showLabel && <span className="control-stepper__label" aria-hidden="true">{label}</span>}
      <button type="button" aria-label={`${label}: less`} aria-disabled={at <= 0} onClick={() => move(-1)}><Minus aria-hidden="true" /></button>
      <output className="control-stepper__value">
        {options[at].name}
        {/* Every option takes up room, so the buttons don't move as the word changes. */}
        {options.map(({ name }) => <span key={name} aria-hidden="true">{name}</span>)}
      </output>
      <button type="button" aria-label={`${label}: more`} aria-disabled={at >= options.length - 1} onClick={() => move(1)}><Plus aria-hidden="true" /></button>
    </div>
  );
}

/** One count that matters, big enough to watch from the corner of your eye. */
export function Stat({ label, count, of }: { label: string; count: number; of: number }) {
  return (
    <div className="control-stat">
      <span className="control-stat__label">{label}</span>
      <span><b>{count.toLocaleString("en")}</b> of {of.toLocaleString("en")}</span>
      <span className="control-stat__bar" aria-hidden="true"><span style={{ transform: `scaleX(${count / of})` }} /></span>
    </div>
  );
}
