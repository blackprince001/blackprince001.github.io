// Recorded from real training runs, so these figures don't have to train anything.

/** 1 to 10 becomes roughly −1 to 1 on the way in. */
export const shrink = (n: number) => n / 5 - 1.1;

/** Four neurons trained on all 100 squares. Each is [w for a, w for b, c, how much it counts]. */
export const FOUR_NEURONS = [
  [0.8211, 0.807, -1.6446, 0.9496],
  [-0.5978, -0.5877, 0.1631, -0.7777],
  [0.6955, -0.6931, 1.375, 0.6146],
  [-0.6935, 0.6724, 1.3619, 0.6403],
];
/** What the network says before any neuron adds to it. */
export const FOUR_BASE = 25.46;
/** The first two watch a + b, the last two a − b. */
export const PAIRS = { sum: [0, 1], difference: [2, 3] };
/** The a − b pair's average along the diagonal. Moving it to the other pair makes both easy to read. */
export const PAIR_SHIFT = 55.11;

/** How strongly one of the four fires, from −1 to 1. */
export const fires = (i: number, a: number, b: number) => {
  const [wa, wb, c] = FOUR_NEURONS[i];
  return Math.tanh(wa * shrink(a) + wb * shrink(b) + c);
};
export const adds = (i: number, a: number, b: number) => 50 * FOUR_NEURONS[i][3] * fires(i, a, b);
export const fourGuess = (a: number, b: number, off: number[] = []) =>
  FOUR_NEURONS.reduce((sum, _, i) => (off.includes(i) ? sum : sum + adds(i, a, b)), FOUR_BASE);

/** Tiny networks trained only on 1 × 1 … 10 × 10. Each neuron is [w, c, how much it counts]. */
export const SQUARE_FITS: { neurons: number[][]; base: number }[] = [
  { neurons: [[-0.814, 0.776, -2.301]], base: 1.096 },
  { neurons: [[-1.631, -0.216, -0.227], [0.994, -1.06, 1.977]], base: 1.11 },
  { neurons: [[-1.642, 0.875, -0.298], [1.395, 0.093, 0.494], [1.648, -1.746, 0.932]], base: 0.646 },
];

/** The same four neurons with a real square in place of the bend, trained on 85 of the 100 squares. */
const SQUARING_NEURONS = [
  [0.1881497, -0.9256121, 0.1895861, -0.2289068],
  [-0.3748071, 0.4479726, -0.6352379, -0.082488],
  [0.6408969, 0.9123205, 1.0408766, 0.2729887],
  [0.7469008, -0.2962737, -0.9752183, -0.1657017],
];
const SQUARING_BASE = -0.4916581;
export const squaringGuess = (a: number, b: number) =>
  50 * (1 + SQUARING_NEURONS.reduce((sum, [wa, wb, c, counts]) => sum + counts * (wa * shrink(a) + wb * shrink(b) + c) ** 2, SQUARING_BASE));
