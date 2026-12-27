import { useEffect, useRef, useState } from "react";

/** The space a figure has been given, kept up to date as the page changes. */
export function useSize(first = { width: 608, height: 456 }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(first);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([{ contentRect }]) => {
      const width = Math.round(contentRect.width), height = Math.round(contentRect.height);
      setSize((old) => (old.width === width && old.height === height ? old : { width, height }));
    });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, size] as const;
}

/** Only the width, for figures that choose their own height. */
export function useWidth() {
  const [ref, { width }] = useSize();
  return [ref, width] as const;
}
