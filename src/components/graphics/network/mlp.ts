// A small neural network in plain numbers, for figures that open it up while it learns.
// Nothing here knows what the numbers mean. Scale inputs and answers to roughly −1 to 1 first.

export interface Layer {
  /** weights[to][from] */
  weights: number[][];
  shifts: number[];
}

/** Each bend, and how steep it is, given what went in (x) and what came out (y). */
export const BENDS = {
  tanh: { at: Math.tanh, slope: (_x: number, y: number) => 1 - y * y },
  sigmoid: { at: (x: number) => 1 / (1 + Math.exp(-x)), slope: (_x: number, y: number) => y * (1 - y) },
  relu: { at: (x: number) => Math.max(0, x), slope: (x: number) => (x > 0 ? 1 : 0) },
};
export type Bend = keyof typeof BENDS;

/** The last layer is left straight, so the network can answer with any number. */
export interface Net {
  layers: Layer[];
  bend: Bend;
}

/** The same seed always gives the same numbers, so a run can be repeated. */
export function seededRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** `sizes` runs from inputs to outputs: [2, 4, 1] is two numbers in, four neurons, one number out. */
export function createNet(sizes: number[], bend: Bend, seed: number): Net {
  const random = seededRandom(seed);
  const layers = sizes.slice(1).map((size, l) => ({
    weights: Array.from({ length: size }, () => Array.from({ length: sizes[l] }, () => (random() * 2 - 1) * Math.sqrt(3 / sizes[l]))),
    shifts: Array<number>(size).fill(0),
  }));
  return { layers, bend };
}

/** Everything that happens on the way through. `values[0]` is the input and the last entry is the answer. */
export function run({ layers, bend }: Net, input: number[]) {
  const values = [input], totals: number[][] = [];
  layers.forEach(({ weights, shifts }, l) => {
    const from = values[l];
    const total = weights.map((row, to) => row.reduce((sum, w, i) => sum + w * from[i], shifts[to]));
    totals.push(total);
    values.push(l === layers.length - 1 ? total : total.map(BENDS[bend].at));
  });
  return { totals, values, output: values[values.length - 1] };
}

export interface TrainerOptions {
  inputs: number[][];
  answers: number[][];
  /** Size of the first steps. They fade to about a fiftieth of this by the last round. */
  rate: number;
  rounds: number;
}

/** Steps `net` downhill, in place. The score is the average squared miss, and Adam sizes the steps. */
export function createTrainer(net: Net, { inputs, answers, rate, rounds }: TrainerOptions) {
  // Every number in the network, as one list of rows. A slope and Adam's two memories sit beside each.
  const rows = net.layers.flatMap(({ weights, shifts }) => [...weights, shifts]);
  const blank = () => rows.map((row) => row.map(() => 0));
  const drift = blank(), spread = blank();
  const share = 2 / (inputs.length * answers[0].length);
  let round = 0;

  const slopes = () => {
    const all = blank();
    inputs.forEach((input, k) => {
      const { totals, values, output } = run(net, input);
      let blame = output.map((guess, i) => share * (guess - answers[k][i]));
      let end = rows.length;
      for (let l = net.layers.length - 1; l >= 0; l--) {
        const { weights } = net.layers[l];
        const start = end - weights.length - 1;
        blame.forEach((b, to) => {
          values[l].forEach((value, from) => { all[start + to][from] += b * value; });
          all[end - 1][to] += b;
        });
        if (l > 0) {
          const { slope } = BENDS[net.bend];
          blame = values[l].map((y, from) => slope(totals[l - 1][from], y) * blame.reduce((sum, b, to) => sum + b * weights[to][from], 0));
        }
        end = start;
      }
    });
    return all;
  };

  return {
    net,
    slopes,
    /** One round looks at every example once and moves every number once. */
    learn(times: number) {
      for (let n = 0; n < times; n++) {
        // Fading beats a steady rate here: bigger steps late on make the guesses jump about.
        const size = rate * Math.exp(-4 * Math.min(1, round / rounds));
        round++;
        const all = slopes();
        rows.forEach((row, r) => row.forEach((_, i) => {
          const slope = all[r][i];
          drift[r][i] = 0.9 * drift[r][i] + 0.1 * slope;
          spread[r][i] = 0.999 * spread[r][i] + 0.001 * slope * slope;
          row[i] -= (size * (drift[r][i] / (1 - 0.9 ** round))) / (Math.sqrt(spread[r][i] / (1 - 0.999 ** round)) + 1e-8);
        }));
      }
    },
  };
}
