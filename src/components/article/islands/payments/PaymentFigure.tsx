import { useEffect, useRef } from "react";
import { mountBooks, mountBreaker, mountDone, mountLate, mountLease, mountNetworks, mountPlug, mountQueue, mountRace, mountRelay, mountShop, mountTwice } from "./payment-figures.js";
import { mountStages } from "./stages-figure.js";
import "./payment-figures.css";

const MOUNTS = { stages: mountStages, twice: mountTwice, queue: mountQueue, lease: mountLease, plug: mountPlug, race: mountRace, books: mountBooks, done: mountDone, networks: mountNetworks, breaker: mountBreaker, relay: mountRelay, late: mountLate, shop: mountShop } as const;

export type PaymentFigureName = keyof typeof MOUNTS;

export function PaymentFigure({ figure }: { figure: PaymentFigureName }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    return MOUNTS[figure](ref.current);
  }, [figure]);
  return <div ref={ref} className="pay" />;
}
