// The network behind the times-table post: two numbers in, one guess out, two layers of 32
// neurons between them. It trains in the reader's browser with jax-js.
import { init, jit, numpy as np, tree, valueAndGrad } from "@jax-js/jax";
import { applyUpdates, scaleByAdam, type OptState } from "@jax-js/optax";
import { TRAINING_STEPS, seededRandom } from "./settings";

export type Sum = readonly [a: number, b: number];

const NEURONS = 32;

/** Networks learn best from small numbers, so 1 to 10 becomes roughly −1 to 1. */
const shrink = (n: number) => n / 5 - 1.1;
const shrinkAnswer = (n: number) => n / 50 - 1;
const growAnswer = (n: number) => (n + 1) * 50;

// jax-js frees an array once it has been used. `.ref` keeps it alive for another use.
type Layer = { w: np.Array; b: np.Array };
type Weights = { first: Layer; second: Layer; last: Layer };

const layer = (x: np.Array, { w, b }: Layer) => np.dot(x, w).add(b);

function guess(weights: Weights, sums: np.Array) {
  const first = np.tanh(layer(sums, weights.first));
  const second = np.tanh(layer(first, weights.second));
  return layer(second, weights.last);
}

const howWrong = (weights: Weights, sums: np.Array, answers: np.Array) =>
  np.square(guess(weights, sums).sub(answers)).mean();

export async function createNetwork(shown: Sum[], seed: number) {
  await init("wasm");
  const random = seededRandom(seed);
  const newLayer = (inputs: number, outputs: number): Layer => ({
    w: np.array(Array.from({ length: inputs }, () =>
      Array.from({ length: outputs }, () => (random() * 2 - 1) * Math.sqrt(3 / inputs)))),
    b: np.zeros([outputs]),
  });

  const toInputs = (sums: Sum[]) => np.array(sums.map(([a, b]) => [shrink(a), shrink(b)]));
  const inputs = toInputs(shown);
  const answers = np.array(shown.map(([a, b]) => [shrinkAnswer(a * b)]));

  let weights: Weights = { first: newLayer(2, NEURONS), second: newLayer(NEURONS, NEURONS), last: newLayer(NEURONS, 1) };
  const adam = scaleByAdam();
  let memory = adam.init(tree.ref(weights));
  let step = 0;

  const nudge = jit((weights: Weights, memory: OptState, inputs: np.Array, answers: np.Array, size: np.Array) => {
    const [wrong, slopes] = valueAndGrad(howWrong)(tree.ref(weights), inputs, answers);
    const [directions, nextMemory] = adam.update(slopes, memory);
    const nudges = tree.map((d: np.Array) => d.mul(size.ref).neg(), directions) as Weights;
    size.dispose();
    return [applyUpdates(weights, nudges), nextMemory, wrong] as [Weights, OptState, np.Array];
  });

  return {
    /** Look at every shown sum, see how wrong the guesses are, and nudge every weight. */
    learn(steps: number) {
      for (let i = 0; i < steps; i++) {
        // Big nudges early, small careful ones at the end.
        const size = np.array(0.005 * (1 - 0.95 * Math.min(1, step / TRAINING_STEPS)));
        let wrong: np.Array;
        [weights, memory, wrong] = nudge(weights, memory, inputs.ref, answers.ref, size);
        // jax-js puts work off until a result is read. Skip this and every step is slower than the last.
        wrong.js();
        step++;
      }
    },
    guess(sums: Sum[]): number[] {
      const out = guess(tree.ref(weights), toInputs(sums)).js() as number[][];
      return out.map(([n]) => growAnswer(n));
    },
    dispose() {
      tree.dispose(weights);
      tree.dispose(memory);
      inputs.dispose();
      answers.dispose();
    },
  };
}

export type Network = Awaited<ReturnType<typeof createNetwork>>;
