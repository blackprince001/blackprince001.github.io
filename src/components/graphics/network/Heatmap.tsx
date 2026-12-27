import { useEffect, useRef, useState } from "react";
import "./network.css";

/** A grid of numbers from −1 to 1 as a small picture. Above zero is blue and below is grey, like the wires. */
export function Heatmap({ rows }: { rows: number[][] }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const scheme = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setDark(scheme.matches);
    update();
    scheme.addEventListener("change", update);
    return () => scheme.removeEventListener("change", update);
  }, []);

  // A canvas, because a picture's worth of weights is far too many elements to redraw while it learns.
  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!canvas.current || !context) return;
    const style = getComputedStyle(canvas.current);
    const plus = style.getPropertyValue("--network-plus"), minus = style.getPropertyValue("--network-minus");
    context.clearRect(0, 0, canvas.current.width, canvas.current.height);
    rows.forEach((row, y) => row.forEach((value, x) => {
      context.globalAlpha = Math.min(1, Math.abs(value));
      context.fillStyle = value < 0 ? minus : plus;
      context.fillRect(x, y, 1, 1);
    }));
  }, [rows, dark]);

  return <canvas ref={canvas} className="network-heatmap" width={rows[0].length} height={rows.length} aria-hidden="true" />;
}
