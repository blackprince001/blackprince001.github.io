import { useMemo, useState } from "react";
import { Dices, StepForward } from "lucide-react";
import { IconButton, PlayButton, Stat, Stepper } from "@/components/ui/controls";
import { Heatmap } from "@/components/graphics/network/Heatmap";
import { NetworkDiagram } from "@/components/graphics/network/NetworkDiagram";
import { NeuronCard, decimals } from "@/components/graphics/network/NeuronCard";
import { createNet, createTrainer, run } from "@/components/graphics/network/mlp";
import { useSignal, useTraining } from "@/components/graphics/network/use-training";
import type { Sum } from "./network";
import { shrink } from "./recorded";
import { ColourKey, NUMBERS, SUMS, TimesGrid, describeMiss, isRight, whole } from "./TimesGrid";
import "./times-table.css";

const ROUNDS = 12000;
/** A run that ends with every square right, and the stripes easy to see. */
const FIRST_SEED = 27;
/** The network answers in small numbers. This many times bigger, plus this much, is a real answer. */
const SCALE = 50;

const SPEEDS = [{ value: 0.4, name: "Slow" }, { value: 1, name: "Medium" }, { value: 3, name: "Fast" }];

const INPUTS = SUMS.map((sum) => sum.map(shrink));
const ANSWERS = SUMS.map(([a, b]) => [(a * b) / SCALE - 1]);
const create = (seed: number) =>
  createTrainer(createNet([2, 4, 1], "tanh", seed), { inputs: INPUTS, answers: ANSWERS, rate: 0.05, rounds: ROUNDS });

/** One neuron across the whole table, stretched so its smallest is 0 and its biggest is 1. */
function patternOf(values: number[]) {
  const low = Math.min(...values), high = Math.max(...values);
  return NUMBERS.map((_, row) => values.slice(row * 10, row * 10 + 10).map((value) => (value - low) / (high - low || 1)));
}

/** The post's four-neuron network, learning from scratch, with everything inside it on show. */
export function LiveNetwork() {
  const [speed, setSpeed] = useState(1);
  const { trainer, round, playing, done, play, pause, step, restart } = useTraining(create, { seed: FIRST_SEED, rounds: ROUNDS, speed });
  const { signal, send, stop } = useSignal(2);
  const [sum, setSum] = useState<Sum>([7, 8]);
  const [open, setOpen] = useState<number | null>(null);
  const [first, last] = trainer.net.layers;

  // `round` stands in for the network's numbers, which change in place.
  const { guesses, patterns } = useMemo(() => {
    const passes = INPUTS.map((input) => run(trainer.net, input));
    return {
      guesses: passes.map(({ output }) => (output[0] + 1) * SCALE),
      patterns: first.shifts.map((_, i) => patternOf(passes.map(({ values }) => values[1][i]))),
    };
  }, [trainer, round]);

  const [a, b] = sum;
  const fires = run(trainer.net, sum.map(shrink)).values[1];
  const start = (last.shifts[0] + 1) * SCALE;
  const adds = fires.map((value, i) => value * last.weights[0][i] * SCALE);
  const guess = guesses[SUMS.findIndex(([x, y]) => x === a && y === b)];
  const right = SUMS.filter((s, i) => isRight(guesses[i], s)).length;
  const onSum = first.weights.filter(([wa, wb]) => wa * wb > 0).length;
  const travelling = signal !== null;

  const message = travelling
    ? signal < 1 ? <>{a} and {b} go to all four neurons, each on its own wire.</> : <>Each neuron sends on one number. Blue dots add to the guess, and grey ones take away.</>
    : playing ? <>Watch the stripes turn as the orange fades.</>
    : round === 0 ? <>Its 17 numbers are random, so its guesses are too. Press play to watch it learn.</>
    : done ? onSum === 2
      ? <>Two neurons ended up watching <b>a + b</b>, and two watching <b>a − b</b>. Click one to see its sum.</>
      : <>This start settled on a different arrangement. Click a neuron to see its sum.</>
    : <>Click a neuron to see its sum.</>;

  const choose = (next: Sum) => { stop(); setSum(next); };
  const follow = () => { pause(); setOpen(null); send(); };
  const learn = () => { stop(); play(); };
  const shuffle = () => { stop(); restart(Math.floor(Math.random() * 2 ** 31)); };

  return (
    <div className="tt tt--live">
      <div className="tt-panel">
        <NetworkDiagram
          label="The network: two numbers in, four neurons, one guess out"
          columns={[
            { size: 52, nodes: [{ name: "a", face: a }, { name: "b", face: b }] },
            { pickable: true, nodes: patterns.map((rows, i) => ({ name: `Neuron ${i + 1}`, face: <Heatmap rows={rows} /> })) },
            { size: 68, answer: true, nodes: [{ name: "Its guess", face: whole(guess), note: playing ? undefined : `starts at ${decimals(start, 1)}` }] },
          ]}
          weights={[first.weights, last.weights]}
          picked={open === null ? null : { column: 1, node: open }}
          onPick={({ node }) => { stop(); setOpen(open === node ? null : node); }}
          signal={signal}
          carries={(gap, to, from) => (gap === 0 ? sum[from] * first.weights[to][from] : adds[from])}
          wireLabel={(gap, _, from) => {
            if (gap === 0 || playing || (travelling && signal < 1)) return;
            return `${adds[from] >= 0 ? "+" : ""}${decimals(adds[from], 1)}`;
          }}
        />
        <div className="tt-actions">
          <PlayButton
            shows={playing ? "pause" : done ? "replay" : "play"}
            label={playing ? "Pause" : done ? "Watch a new random start" : round ? "Carry on" : "Watch it learn"}
            onClick={playing ? pause : done ? () => { shuffle(); play(); } : learn}
          />
          <IconButton label="One round" off={playing || done} onClick={() => { stop(); step(); }}><StepForward aria-hidden="true" /></IconButton>
          <IconButton label="New random start" off={playing} onClick={shuffle}><Dices aria-hidden="true" /></IconButton>
          <Stepper label="Speed" options={SPEEDS} value={speed} onChange={setSpeed} />
          <button type="button" className="component-button component-button--quiet" onClick={follow}>Follow {a} × {b}</button>
        </div>
        <div className="tt-inside">
          {open === null
            ? <p className="tt-message" role="status">{message}</p>
            : (
              <NeuronCard
                title={`Neuron ${open + 1}, given ${a} and ${b}`}
                bend={trainer.net.bend}
                // The network sees 1 to 10 shrunk to about −1 to 1. Undo that here, so the lines use the real numbers.
                terms={sum.map((n, i) => ({ label: `${n} × ${decimals(first.weights[open][i] / 5, 3)}`, value: (n * first.weights[open][i]) / 5 }))}
                shift={first.shifts[open] - 1.1 * (first.weights[open][0] + first.weights[open][1])}
              >
                Its wire to the guess multiplies that by {decimals(last.weights[0][open] * SCALE, 1)}, so it {adds[open] < 0 ? "takes away" : "adds"} <b>{decimals(Math.abs(adds[open]), 1)}</b>.
              </NeuronCard>
            )}
        </div>
      </div>
      <div className="tt-table">
        <TimesGrid
          label="What the network guesses"
          square={(s) => {
            const value = guesses[(s[0] - 1) * 10 + s[1] - 1], miss = value - s[0] * s[1];
            return { text: whole(value), description: `guess ${whole(value)}, ${describeMiss(miss)}`, miss };
          }}
          selected={sum}
          onSelect={choose}
          followPointer={false}
        />
        <ColourKey />
        <div className="control-stats tt-stats">
          <Stat label="Times through the table" count={round} of={ROUNDS} />
          <Stat label="Squares right" count={right} of={100} />
        </div>
      </div>
    </div>
  );
}
