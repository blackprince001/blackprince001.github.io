// What the small networks are taught: 1 × 1 up to 10 × 10, in numbers small enough to learn from.
import { shrink } from "./recorded";
import { NUMBERS, SUMS } from "./TimesGrid";

/** The network answers in small numbers. This many times bigger, plus this much, is a real answer. */
export const SCALE = 50;
export const toAnswer = (output: number) => (output + 1) * SCALE;

export const INPUTS = SUMS.map((sum) => sum.map(shrink));
export const ANSWERS = SUMS.map(([a, b]) => [(a * b) / SCALE - 1]);

/** One neuron across the whole table, stretched so its smallest is 0 and its biggest is 1. */
export function patternOf(values: number[]) {
  const low = Math.min(...values), high = Math.max(...values);
  return NUMBERS.map((_, row) => values.slice(row * 10, row * 10 + 10).map((value) => (value - low) / (high - low || 1)));
}
