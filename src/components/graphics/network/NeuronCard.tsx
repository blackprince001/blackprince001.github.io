import type { ReactNode } from "react";
import { BENDS, type Bend } from "./mlp";
import "./network.css";

const round = (n: number, places: number) => Number(n.toFixed(places));
/** Fixed decimals, with a real minus sign and never "−0.00". */
export const decimals = (n: number, places = 2) => (round(n, places) + 0).toFixed(places).replace("-", "−");

interface Props {
  title: string;
  /** Each wire coming in, like { label: "7 × 0.16", value: 1.15 }. */
  terms: { label: string; value: number }[];
  shift: number;
  bend: Bend;
  /** Where the result goes next. */
  children?: ReactNode;
}

const WIDTH = 168, HEIGHT = 96, PAD = 10;

/** One neuron's sum, line by line, and where it lands on the bend. */
export function NeuronCard({ title, terms, shift, bend, children }: Props) {
  // Add up the lines as they're shown, so the sum on screen always works out.
  const total = [...terms.map(({ value }) => value), shift].reduce((sum, value) => sum + round(value, 2), 0);
  const { at } = BENDS[bend];
  const reach = Math.max(3, Math.abs(total) * 1.15);
  const curve = Array.from({ length: 61 }, (_, i) => -reach + (i / 60) * reach * 2);
  const low = Math.min(...curve.map(at)), high = Math.max(...curve.map(at));
  const x = (n: number) => PAD + ((n + reach) / (reach * 2)) * (WIDTH - PAD * 2);
  const y = (n: number) => HEIGHT - PAD - ((n - low) / (high - low)) * (HEIGHT - PAD * 2);

  return (
    <div className="neuron-card">
      <h4 className="neuron-card__title">{title}</h4>
      <dl className="neuron-card__sum">
        {terms.map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{decimals(value)}</dd></div>)}
        <div><dt>its shift</dt><dd>{decimals(shift)}</dd></div>
        <div className="neuron-card__total"><dt>total</dt><dd>{decimals(total)}</dd></div>
      </dl>
      <div className="neuron-card__bend">
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} width={WIDTH} height={HEIGHT} aria-hidden="true">
          <path d={curve.map((n, i) => `${i ? "L" : "M"}${x(n).toFixed(1)} ${y(at(n)).toFixed(1)}`).join("")} />
          <circle cx={x(total)} cy={y(at(total))} r={7} />
        </svg>
        <p>the bend makes it <b>{decimals(at(total))}</b></p>
      </div>
      {children && <p className="neuron-card__next">{children}</p>}
    </div>
  );
}
